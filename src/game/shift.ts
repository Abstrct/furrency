/* Read-only daily report. The work window owns progress. Only a successful
 * completion with an explicit production event can say a reward landed. */
import { productionCredit, stepsShown, type RigView } from '../pow/work';
import type { TxJob } from '../wallet/queue';

export interface ShiftTarget {
  playerId: string;
  planetId: string;
  structId: string;
  kind: RigView['kind'];
}
type RecordJob = Pick<TxJob, 'playerId' | 'signer' | 'msgs' | 'status' | 'height' | 'events' | 'unknown'>;
export interface ShiftReceipt {
  height: number;
  step: number;
  required: number;
  paid: boolean;
  /** The window's exclusive end in Unix seconds, never the time a tab heard about it. */
  deadline: number;
}
export interface Shift extends ShiftTarget {
  state: 'offline' | 'missing' | 'stale' | 'blocked' | 'ready' | 'active' | 'credited' | 'complete' | 'paid';
  height: number;
  done: number;
  required: number;
  /** Remember an accepted step across a failed refresh, even if no receipt was delivered. */
  credited: boolean;
  next: number | null;
  deadline: number;
  restarted: boolean;
  receipt: ShiftReceipt | null;
}

const DAY = 86400;
const positive = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n > 0;
const row = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const integer = (n: unknown) => typeof n === 'string' && /^\d+$/.test(n) ? Number(n) : n;
const instant = (n: unknown): n is number => positive(n) && n <= 8.64e12;
const same = (a: ShiftTarget, b: ShiftTarget) => a.playerId === b.playerId && a.planetId === b.planetId &&
  a.structId === b.structId && a.kind === b.kind;

// The queue also holds other Chiefs' work, including work signed by a linked
// field key. Bind the player and Kin to the actual message and its one signer.
function receiptOf(j: RecordJob, target: ShiftTarget): ShiftReceipt | null {
  if (j?.status !== 'success' || j.unknown || j.playerId !== target.playerId || !positive(j.height) ||
      !Array.isArray(j.msgs) || j.msgs.length !== 1 || !Array.isArray(j.events) || typeof j.signer !== 'string' || !j.signer) return null;
  const msg = j.msgs[0];
  const name = target.kind === 'mine' ? 'MsgStructOreMinerComplete' : 'MsgStructOreRefineryComplete';
  if ((msg?.typeUrl !== '/structs.structs.' + name && msg?.typeUrl !== name) ||
      msg.value?.structId !== target.structId || msg.value.creator !== j.signer) return null;

  const result = productionCredit(j.events, target);
  if (!result || !row(result.window)) return null;
  const day = integer(result.window.day), end = integer(result.window.deadline);
  const deadline = end === undefined && positive(day) ? (day + 1) * DAY : end;
  if (!instant(deadline) || (day !== undefined && (!positive(day) || (day + 1) * DAY !== deadline))) return null;
  return { height: j.height, ...result.credit, deadline };
}

/** nowMs is the running estimate of world time in milliseconds, or 0 when disconnected.
 * Pass the previous report to guard against regressive reads and keep a verified receipt
 * if the bounded queue is pruned during the session. Never keep one across a profile change. */
export function shiftOf(target: ShiftTarget, rig: RigView | null | undefined, jobs: readonly RecordJob[],
  nowMs: number, previous?: Shift | null): Shift {
  const last = previous && same(previous, target) ? previous : null;
  const blank: Shift = { ...target, state: 'missing', height: 0, done: 0, required: 0, credited: false,
    next: null, deadline: 0, restarted: false, receipt: null };
  const unavailable = (state: 'missing' | 'stale' | 'offline'): Shift => ({
    ...(last || blank), state, next: null,
    receipt: last && nowMs < last.deadline * 1000 ? last.receipt : null,
  });
  if (!Number.isFinite(nowMs) || nowMs <= 0) return unavailable('offline');
  if (!rig) return unavailable('missing');
  const { height, deadline, required, progress, solvedToday, nextStep, online, job } = rig;
  if (!target.playerId || !target.planetId || !target.structId || rig.structId !== target.structId ||
      (rig.playerId !== undefined && rig.playerId !== target.playerId) ||
      rig.planetId !== target.planetId || rig.kind !== target.kind || !instant(deadline) ||
      nowMs < (deadline - DAY) * 1000 || nowMs >= deadline * 1000 ||
      !positive(height) || !positive(required) || !Number.isSafeInteger(progress) || progress < 0 || progress > required ||
      typeof online !== 'boolean' || typeof solvedToday !== 'boolean' || typeof rig.activation !== 'string' ||
      (!solvedToday && (nextStep !== progress + 1 || nextStep > required)) ||
      (job && (job.step !== nextStep || !online || solvedToday)) ||
      (last && (height < last.height || deadline < last.deadline || (deadline > last.deadline && height === last.height)))) {
    return unavailable('stale');
  }

  const today = last?.deadline === deadline ? last : null;
  let receipt = today?.receipt ?? null;
  let prior = last && last.deadline < deadline ? last.receipt : null;
  // Receipt order in the queue is unrelated to block order. A late receipt
  // from another day must never supply today's credit or payment.
  for (const j of jobs) {
    const r = receiptOf(j, target);
    if (!r || r.deadline > deadline) continue;
    if (r.deadline < deadline) {
      if (!prior || r.deadline > prior.deadline) prior = r;
      continue;
    }
    if (receipt && (r.step !== receipt.step || r.required !== receipt.required || r.paid !== receipt.paid))
      return unavailable('stale');
    if (!receipt || r.height > receipt.height) receipt = r;
  }

  // A paid run returns to progress zero immediately. A full bar alone is
  // never enough evidence to use the word "paid".
  const shown = stepsShown(rig);
  if (receipt && (receipt.required !== required ||
      (solvedToday ? receipt.step !== shown : receipt.height <= height || receipt.step !== nextStep))) return unavailable('stale');
  const done = receipt?.step ?? shown;
  const credited = solvedToday || !!receipt;
  if (today && (today.required !== required || done < today.done ||
      (today.credited && (!credited || done !== today.done))))
    return unavailable('stale');

  const state = credited ? receipt?.paid ? 'paid' : done === required ? 'complete' : 'credited'
    : online ? 'active' : rig.activation ? 'blocked' : 'ready';
  // Only call it a restart when an observed partial run actually went back
  // to its first step. A long absence or a prior payout proves no such thing.
  const reset = !!last && last.deadline < deadline && last.done > 0 && last.done < last.required &&
    !(prior && prior.deadline >= last.deadline && prior.step === prior.required);
  const missed = !!prior && prior.deadline + DAY < deadline && prior.step < prior.required;
  const restarted = (credited ? done === 1 && done < required : done === 0) && (today?.restarted || reset || missed);
  return { ...target, state, height, done, required, credited,
    next: credited ? null : nextStep, deadline, restarted, receipt };
}

/** Use the actual window end for both clocks, including local daylight-saving changes. */
export function resetTime(deadline: number, timeZone?: string): string {
  if (!instant(deadline)) return '';
  const date = new Date(deadline * 1000);
  const utc = date.toISOString().slice(11, 16) + ' UTC';
  try {
    const local = new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: 'numeric',
      hour: 'numeric', minute: '2-digit' }).format(date);
    return local + ' · ' + utc;
  } catch { return utc; }
}
