import type { TxJob } from '../wallet/queue';
import { waitLabel } from './arrival';
import type { PlayerState } from './empire';

type Kind = 'trip'|'attack'|'guard'|'leap'|'claim';
export type RaidOrders = Partial<Record<Kind|'blocking',TxJob>>;
type Device = { unlocked?:boolean; leader?:boolean; paused?:boolean };

export function tripDestination(job:TxJob):string {
  const id=job.msgs.find(m=>m.typeUrl.endsWith('MsgFleetMove'))?.value.destinationLocationId;
  return typeof id==='string'?id:'';
}

function kind(typeUrl:string):Kind | undefined {
  switch (typeUrl.split('.').pop()) {
    case 'MsgPlanetRaidComplete': return 'claim';
    case 'MsgFleetMove': return 'trip';
    case 'MsgStructAttack': return 'attack';
    case 'MsgStructDefenseSet': case 'MsgStructDefenseClear': return 'guard';
    case 'MsgStructMove': return 'leap';
  }
}

// A late lookup can settle at an *earlier* height than the current screen.
// Wait for a read after the lookup too. Neither elapsed time nor the arrival
// of an unrelated block proves a particular pack has been read.
function stale(job:TxJob,p:PlayerState) {
  return (!!job.height && (!p.readHeight || job.height>p.readHeight)) ||
    (!!p.readAt && p.readAt<job.updatedAt);
}

/** Read the full queue, including failed jobs still being looked up. An
 * unresolved attack can still land after its attacker disappears from a read. */
export function raidOrders(jobs:readonly TxJob[],p:PlayerState,foe?:PlayerState|null):RaidOrders {
  const out:RaidOrders={};
  for (const j of jobs) {
    if (j.playerId!==p.playerId || !j.unknown && (j.status==='failed' || j.status==='cancelled')) continue;
    for (const {typeUrl,value} of j.msgs) {
      const k=kind(typeUrl);
      if (!k || (value.fleetId && value.fleetId!==p.fleetId)) continue;
      if (j.status==='success' && !j.unknown && !stale(j,p)) {
        // An in-flight read may have the receipt's height but still show
        // the previous location. A subsequent report can also reflect a
        // later return, so don't bind today's pack to a historic destination.
        const behind=k==='trip' && !!j.height && j.height===p.readHeight && !!p.fleet?.locationId &&
          !!value.destinationLocationId && p.fleet.locationId!==value.destinationLocationId;
        const waitingOnFoe=k==='attack' && foe && stale(j,foe) &&
          Array.isArray(value.targetStructId) && value.targetStructId.some(id=>foe.structs.has(id));
        if (!behind && !waitingOnFoe) continue;
      }
      const prior=out[k];
      if (!prior || (!prior.unknown && (j.unknown || j.updatedAt>=prior.updatedAt))) out[k]=j;
    }
  }
  out.blocking=out.claim ?? out.trip ?? out.attack ?? out.guard ?? out.leap;
  return out;
}

/** Success here means the receipt exists. raidOrders drops it from the
 * blocking set once the pack and, for a pounce, its rival have caught up. */
export function raidStage(job:TxJob) {
  if (job.unknown) return 'unknown';
  switch (job.status) {
    case 'queued': case 'waiting': return 'queued';
    case 'pending': return 'receipt';
    case 'success': return 'update';
    case 'signing': case 'failed': case 'cancelled': return job.status;
  }
}

export function raidWaitLabel(job:TxJob,device:Device={}):string {
  switch (raidStage(job)) {
    case 'unknown': return 'UNCONFIRMED';
    case 'signing': return 'PAW SIGNING';
    case 'receipt': return 'SENT';
    case 'update': return 'UPDATING';
    case 'failed': return 'FAILED';
    case 'cancelled': return 'CANCELLED';
    case 'queued': {
      if (device.unlocked===false) return 'PAW LOCKED';
      if (device.leader===false) return 'OTHER TAB';
      if (device.paused) return 'PAUSED';
      const label=waitLabel(job.waitReason);
      return label==='IN LINE'?'QUEUED':label;
    }
  }
}

/** Only public wait categories go to the HUD. A refusal can contain raw
 * service details. An unknown outcome is never a reason to retry. */
export function raidWaitText(job:TxJob,device:Device={}):string {
  switch (raidWaitLabel(job,device)) {
    case 'UNCONFIRMED': return 'This order may have landed. We’ll keep checking. Don’t send it twice.';
    case 'PAW LOCKED': case 'UNLOCK PAW': return 'Unlock your Paw to send the waiting order.';
    case 'CHECK PAW': return 'Check which Paw holds the waiting order.';
    case 'OTHER TAB': return 'Another tab handles the queue. Keep that Paw open.';
    case 'PAUSED': return 'The queue is paused. Resume it to send this order.';
    case 'PAW SIGNING': return 'Your Paw is signing. Keep this tab open.';
    case 'SENT': return 'Order sent. Wait for its receipt before your next move.';
    case 'UPDATING': return 'Order confirmed. Check the report again for the updated pack.';
    case 'FAILED': return 'Order failed. Check the report before choosing a new move.';
    case 'CANCELLED': return 'Order cancelled. Check the report before choosing again.';
    case 'OTHER MOVE FIRST': return 'An earlier move must finish first.';
    case 'WAITING FOR LINK': return 'Waiting for the link to return. Leave this order in the queue.';
    case 'NEXT BEAT': return 'Waiting for the next beat before sending.';
    case 'RETRYING': return 'The queue will try again. Don’t send a second order.';
    default: return waitLabel(job.waitReason).startsWith('PULSE ') ?
      'Your order is waiting for Pulse. Your pack gains one per beat.' :
      'Order queued. Keep your Paw open until it sends.';
  }
}
