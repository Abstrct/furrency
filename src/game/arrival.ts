import type { Enlistment } from './enlist';
import type { TxJob } from '../wallet/queue';

type Seek = Pick<TxJob, 'playerId' | 'status' | 'waitReason' | 'unknown'>;

/** An automatic first Roam needs a confirmed empty Den slot. A missing or
 * incomplete read falls back to the Den's refresh and manual confirmation. */
export function needsFirstDen(playerId: string, player?: { id: string; planetId?: string }) {
  return !!playerId && player?.id === playerId && player.planetId === '';
}

/** Each message names the next actor. Progress never depends on a timer,
 * a toast or the continued presence of the dialog that started the join. */
export type Arrival = {
  stage: 'clan' | 'den';
  owner: 'YOUR PAW' | 'YOUR CLAN' | 'WORLD' | 'QUEUE' | 'YOUR MOVE';
  title: string;
  detail: string;
  action?: 'unlock' | 'join' | 'roam' | 'read';
};

export function arrival(input: {
  playerId?: string;
  locked: boolean;
  disconnected: boolean;
  join: Enlistment | null;
  den: { planetId: string } | null;
  seek?: Seek;
}): Arrival | null {
  const { playerId, locked, disconnected, join, den } = input;
  const seek = input.seek?.playerId === playerId ? input.seek : undefined;
  if (den?.planetId) return null;
  const stage = playerId ? 'den' : 'clan';
  if (locked) return { stage, owner: 'YOUR MOVE', title: 'PAW LOCKED', action: 'unlock',
    detail: 'Unlock this Paw to check your progress and resume any waiting requests.' };
  if (!playerId) {
    if (!join || join.status === 'done') return null;
    if (join.status === 'failed') {
      const declined = /refused you|hall can.t be reached/i.test(join.error || '');
      return { stage, owner: 'YOUR MOVE', title: declined ? 'CLAN UNAVAILABLE' : 'JOIN UNCONFIRMED', action: 'join',
        detail: declined ? 'Your Paw is here. Try again or change your name or clan.' :
          'Keep this Paw. The request may still land. Trying again checks for your Chief before asking the same clan.' };
    }
    switch (join.steps.at(-1)) {
      case 'OTHER TAB': return { stage, owner: 'WORLD', title: 'JOIN IN ANOTHER TAB',
        detail: 'That tab is handling the request. This one checks for your Chief. Keep the first tab open.' };
      case 'ASK CLAN': return { stage, owner: 'YOUR CLAN', title: 'REQUEST SENT',
        detail: 'Your Paw signed. The clan is answering. Stay in this tab or play a practice raid here.' };
      case 'CLAN BUSY': return { stage, owner: 'YOUR CLAN', title: 'CLAN BUSY',
        detail: 'The clan asked us to wait. We’ll send the same request again automatically.' };
      case 'WAIT CLAN': return { stage, owner: 'WORLD', title: 'WAITING FOR CHIEF',
        detail: 'Your Paw signed. We’re checking every few beats for your Chief. Keep this tab open.' };
      default: return { stage, owner: 'YOUR PAW', title: 'CHECKING YOUR PAW',
        detail: 'Looking for an existing Chief before asking the clan. Keep this tab open.' };
    }
  }
  if (seek?.unknown) return { stage, owner: 'WORLD', title: 'DEN UNCONFIRMED', action: 'read',
    detail: 'Your Roam may have landed. Check your Den before sending another request.' };
  if (seek && ['waiting', 'queued'].includes(seek.status)) return { stage, owner: 'QUEUE',
    title: 'ROAM · ' + waitLabel(seek.waitReason),
    detail: 'Your first Den request is in line. Leave this tab open while the queue works.' };
  if (seek?.status === 'signing') return { stage, owner: 'YOUR PAW', title: 'SIGNING ROAM',
    detail: 'Your Chief is in the clan. Your Paw is signing the request for a Den.' };
  if (seek?.status === 'pending') return { stage, owner: 'WORLD', title: 'ROAM SENT',
    detail: 'Your Paw signed. The world needs a few beats to confirm your Den.' };
  if (seek?.status === 'success') return { stage, owner: 'WORLD', title: 'ROAM CONFIRMED', action: 'read',
    detail: 'Your request landed. Waiting for the Den to appear. Checking again only reads your map.' };
  if (join?.status === 'running') return { stage, owner: 'WORLD', title: 'CHIEF FOUND',
    detail: 'Checking for a Den. If you need one, your Paw will sign a Roam request.' };
  if (!den) return { stage, owner: 'WORLD', title: disconnected ? 'LINK DOWN' : 'READING DEN', action: 'read',
    detail: disconnected ? 'Waiting for a connection. Practice works here while you wait.' :
      'Looking for your Den and pack. Checking again only reads your map.' };
  return { stage, owner: 'YOUR MOVE', title: seek ? 'ROAM STOPPED' : 'FIND YOUR DEN', action: 'roam',
    detail: 'You’re in the clan. Choose Roam to sign a request for your first Den.' };
}

/** A queued call or wake is different from a Kin that's already building.
 * Use only a known wait category. Network errors can contain private context. */
export function denQueue(job: Pick<TxJob, 'status' | 'waitReason'>) {
  if (job.status === 'signing') return 'PAW SIGNING';
  if (job.status === 'pending') return 'SENT · WAIT FOR A BEAT';
  if (job.status === 'queued' || job.status === 'waiting') {
    const reason = waitLabel(job.waitReason);
    return reason === 'IN LINE' ? 'QUEUED' : reason.startsWith('PULSE ') ? reason + ' · +1 PER BEAT' : reason;
  }
  return '';
}

/** Keep raw queue reasons and remote error strings out of the HUD. */
export function waitLabel(reason?: string) {
  const text = reason || '';
  const pulse = /^charging (\d+)\/(\d+)$/.exec(text);
  if (pulse) return 'PULSE ' + pulse[1] + '/' + pulse[2];
  if (/not in this soulstone/i.test(text)) return 'CHECK PAW';
  if (/locked|sealed/i.test(text)) return 'UNLOCK PAW';
  if (/behind another action|previous action landing|^signing$/.test(text)) return 'OTHER MOVE FIRST';
  if (text === 'next bell') return 'NEXT BEAT';
  if (/network|timed? out|ECONN|fetch|unavailable/i.test(text)) return 'WAITING FOR LINK';
  return text ? 'RETRYING' : 'IN LINE';
}
