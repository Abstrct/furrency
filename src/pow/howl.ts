/* Howl progress in player terms: how long until a task lands, and how far along it is by time —
 * shared by the den and the Howl drawer so they always agree. */
import { pow, type PowTask } from './pow';
import { bitsOf } from './work';
import { live } from '../chain/live';
import { fmtSeconds } from '../lore';

/** The estimate last shown per task, so a reading taken in a busy moment (a stalled tab, bunched blocks,
 * a dip in hash rate) can't throw "~5M" to "~4H" and back: the shown wait counts down by itself, and
 * a new reading may raise it at most ×2 (a lower reading is taken as it is). */
const told = new Map<string, { s: number; at: number }>();
/** Seconds until the task can land (a cautious hash rate when the engine is idle), or null. */
export function howlSeconds(task: PowTask | undefined): number | null {
  // before the first block the height is unknown and nothing can be timed: no estimate beats a wild one
  if (!task || !live.height) return null;
  const raw = estimate(task);
  const now = Date.now(), prev = told.get(task.id);
  // a new reading at most once a second (this is asked many times a frame); in between it just counts down
  if (prev && raw > 0 && now - prev.at < 1000) return Math.max(1, prev.s - (now - prev.at) / 1000);
  let s = raw;
  if (prev && raw > 0) {
    // a drop is news (the target fell, a proof turned up) and is taken at once; a rise may be a busy moment, so at most ×2
    const expected = Math.max(1, prev.s - (now - prev.at) / 1000);
    s = Math.min(expected * 2, raw);
  }
  if (told.size > 64) { const open = new Set(pow.active.map((t) => t.id)); for (const id of told.keys()) if (!open.has(id)) told.delete(id); }
  told.set(task.id, { s, at: now });
  return s;
}
/** A loose estimate of eligibility while the current device works.
 * Do not count down through a hold, retry, expiry or pending confirmation. */
export function pendingHowlEta(task: PowTask | undefined) {
  if (!task || !pow.settings.enabled || !pow.settings.autoSubmit || task.refusedAt != null ||
      task.holdUntil || task.waits || (task.status !== 'idle' && task.status !== 'hashing')) return '';
  const seconds = howlSeconds(task);
  if (seconds == null || !Number.isFinite(seconds) || seconds < 3 ||
      (task.deadline && live.now()/1000 + seconds >= task.deadline)) return '';
  return '~' + fmtSeconds(seconds);
}

/** The earliest moment the target meets what this browser can find. */
function estimate(task: PowTask): number {
  const block = live.steadyBlockTime || live.blockTime;
  const rate = Math.max(pow.rate, (pow.settings.threads || 1) * 1.5e6);
  if (task.best && task.best.score <= pow.limitNow(task)) return 0;
  // a proof in hand lands when the target comes down to it
  const held = task.best && pow.enough(task) ? pow.blocksUntil(task, bitsOf(task.best.score)) * block : Infinity;
  if (!task.range) return Math.min(held, pow.blocksUntil(task, 0) * block + pow.workOf(task, 0) / rate);
  let best = held;
  for (let bits = 4; bits <= 31; bits++) best = Math.min(best, Math.max(pow.blocksUntil(task, bits) * block, pow.workOf(task, bits) / rate));
  return best;
}
/** Highest fraction shown per task: the estimate of what is left can rise (the measured hash rate
 * comes in lower than assumed, or luck runs long), but a bar that slides back reads as broken. */
const shown = new Map<string, number>();
/** 0..1 by time: what has passed against what is left. Never moves back. */
export function howlProgress(task: PowTask | undefined): number {
  if (!task) return 0;
  const left = howlSeconds(task);
  const past = Math.max(0, (live.height - task.blockStart) * (live.steadyBlockTime || live.blockTime));
  const now = left == null ? 0.05 : Math.min(0.99, Math.max(0.03, past / (past + left)));
  const frac = Math.max(now, shown.get(task.id) ?? 0);
  if (shown.size > 64) { const open = new Set(pow.active.map((t) => t.id)); for (const id of shown.keys()) if (!open.has(id)) shown.delete(id); }
  shown.set(task.id, frac);
  return frac;
}
// with howling switched off nothing is being worked on: say so, instead of a countdown that can't finish
export const howlEtaWord = (task: PowTask | undefined) => { if (task && !pow.settings.enabled) return 'HOWL OFF'; if (task?.waits) return ''; const e = howlSeconds(task); return e == null ? '' : e < 3 ? 'NOW' : `~${fmtSeconds(e)}`; };
