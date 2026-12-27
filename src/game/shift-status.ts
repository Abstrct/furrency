import { denQueue } from './arrival';
import type { TxJob } from '../wallet/queue';
import type { PlayerState } from './empire';

/** A successful order can precede the read that reflects it. The shorter
 * active queue alone also misses orders still being looked up after a timeout. */
export function outstanding(jobs: readonly TxJob[], playerId: string, kind: 'call'|'wake'|'claim', subject: string|number, height: number) {
  return jobs.find(j => j.playerId === playerId &&
    (j.unknown || ['waiting','queued','signing','pending'].includes(j.status) ||
      (j.status === 'success' && j.height && j.height > height)) &&
    j.msgs.some(({typeUrl,value}) => kind === 'call'
      ? typeUrl.endsWith('MsgStructBuildInitiate') && Number(value.structTypeId) === subject
      : value.structId === subject && (kind === 'wake' ? typeUrl.endsWith('MsgStructActivate') :
        /MsgStruct(OreMiner|OreRefinery|Build)Complete$/.test(typeUrl))));
}

/** Never round an unfinished day up to another hour. */
export function dayLeft(seconds:number) {
  if (seconds <= 0) return 'RESETTING';
  if (seconds < 60) return '<1M LEFT';
  const minutes = Math.floor(seconds / 60), hours = Math.floor(minutes/60);
  return [hours ? hours+'H' : '', minutes%60 ? minutes%60+'M' : '', 'LEFT'].filter(Boolean).join(' ');
}

export interface Notice {
  title: string;
  help: string;
  action?: 'howl' | 'unlock' | 'read';
}

export function orderNotice(job: TxJob): Notice {
  if (job.unknown) return {title:'UNCONFIRMED', help:'This move may have landed. I’ll keep checking. Don’t send it again.', action:'read'};
  if (job.status === 'success') return {title:'MOVE CONFIRMED', help:'Waiting for the Den to catch up.', action:'read'};
  if (job.status === 'pending') return {title:'SENT', help:'Waiting for the world to confirm. You can come back to check.'};
  return {title:denQueue(job),help:job.status === 'signing' ? 'Keep this tab open while your Paw signs.' :
    'The move hasn’t left yet. Keep your Paw unlocked and the working tab open.'};
}

export interface DeviceWork {
  unlocked: boolean;
  leader: boolean;
  enabled: boolean;
  autoSubmit: boolean;
  sending: boolean;
  working: boolean;
  finished: boolean;
  ready: boolean;
  blocked: boolean;
  /** Time to an eligible beat, never a promise of arrival or payout. */
  estimate?: string;
  calling?: boolean;
}

/** Wording shared by the two workers. Being enabled alone proves nothing
 * about which tab is working, or whether a finished Howl can be sent. */
export function workNotice(d: DeviceWork): Notice {
  if (d.sending) return {title:'SENDING',help:'Keep this tab open until your move is sent.'};
  if (!d.unlocked) return {title:'PAW LOCKED',help:'Unlock your Paw to work in this tab.',action:'unlock'};
  if (!d.leader) return {title:'ANOTHER TAB',help:'Keep the tab with your working Paw open. This one is just watching.'};
  const notice = (title:string, help:string):Notice => ({title,help,action:'howl'});
  if (d.blocked) return notice('CLAIM ON HOLD','The Den must clear the hold before this move can land.');
  if (d.finished) {
    if (!d.autoSubmit) return notice('READY · AUTO CLAIM OFF','Your Howl is finished. Review auto claim to send it when the window opens.');
    if (!d.ready) {
      const eta = d.enabled && d.estimate ? ' · '+d.estimate : '';
      return notice('WAITING TO SEND'+eta,d.calling ?
        'Call solved! Keep this tab open until the next allowed beat. I’ll join once confirmed.' :
        'Your Howl is finished. Keep this tab open for the next allowed beat.');
    }
    return notice('READY TO SEND','Keep this tab open. Auto claim will send your finished Howl.');
  }
  if (!d.enabled) return notice('HOWL PAUSED','This device is resting. Turn Howl on to keep working.');
  const callTime = d.calling && d.autoSubmit && d.estimate ? ' · '+d.estimate : '';
  if (d.working) return notice('HOWLING HERE'+callTime,d.autoSubmit ?
    'Closing this tab stops the work here. Stay until the move is sent.' :
    'Stay in this tab. Auto claim is off, so the result will wait for you.');
  return notice('WAITING TO HOWL'+callTime,callTime ?
    'Keep this tab open. You can play Sky Mail while I travel.' :
    'Keep this tab open. Your device waits for a turn or an easier beat.');
}

/** Keep small shortages visible even if the compact HUD rounds them off. */
export function glowGap(p: Pick<PlayerState,'load'|'structsLoad'|'capacity'|'connectionCapacity'>, extra: number) {
  const use = p.load + p.structsLoad, have = p.capacity + p.connectionCapacity;
  const short = use + BigInt(extra) - have;
  if (short <= 0n) return '';
  const show = (v: bigint) => (Number(v) / 1000).toLocaleString('en-US', {maximumFractionDigits:3});
  return 'Using ' + show(use) + ' of ' + show(have) + ' Glow. ' + (extra ? 'I need ' + show(BigInt(extra)) + ' more. ' : '') +
    'Short by ' + show(short) + '.';
}
