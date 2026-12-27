/* Proofs since ledger v0.24.0 (x/structs/types/timed_work.go, production_work.go). The chain hands
 * out a 32-byte challenge per job; a proof is
 *
 *     sha256(challenge ‖ nonce as 8 big-endian bytes)      sent as 64 hex digits + a decimal nonce
 *
 * and its score, the digest's first 8 bytes as an unsigned integer, must be at most the job's limit
 * ⌊(2⁶⁴−1)/work⌋. Two kinds of job:
 *   timed   builds and raids. The bits asked for fall with age, 256 − max{k : rangeᵏ ≤ age²⁵²}, never
 *           below 4, and nothing is taken while more than 31 are asked (the opening gate).
 *   daily   digging and forging. A fixed amount of work per step, one step per UTC day, by a deadline.
 * Scores and limits are exact 64-bit integers: never Numbers. */
import { sha256 } from '@noble/hashes/sha2.js';

const MAX64 = (1n << 64n) - 1n;
export const PROOF_VERSION = 1;
/** Timed proofs are refused while they would need more bits than this. */
export const OPENING_BITS = 31;
const FLOOR_BITS = 4;

/** The highest score `work` accepts (0 when nothing is accepted). */
export const limitFor = (work: bigint): bigint => (work > 0n ? MAX64 / work : 0n);
/** A timed proof this good passes the moment its gate opens: there is no use hashing on. */
export const GATE_LIMIT = limitFor(1n << BigInt(OPENING_BITS));

/** Bits a timed job asks for `age` blocks after its opening (256: it can't be priced yet). */
export function requiredBits(age: number, range: number): number {
  if (age < 2 || range < 2) return 256;
  if (age >= range) return FLOOR_BITS;
  const a = BigInt(age) ** 252n, r = BigInt(range);
  let lo = 0, hi = 252;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (r ** BigInt(mid) <= a) lo = mid; else hi = mid;
  }
  return 256 - lo;
}

/** The score limit of a timed job for a proof included at `height`; 0 while its gate is shut. */
export function timedLimit(start: number, height: number, range: number): bigint {
  const bits = start > 0 ? requiredBits(height - start, range) : 256;
  return bits <= OPENING_BITS ? limitFor(1n << BigInt(bits)) : 0n;
}

/** Blocks after the opening until a timed job asks for `bits` or fewer (an estimate; the chain's own
 * firstLegalHeight says when the gate opens). */
export const ageForBits = (bits: number, range: number) => (range < 2 ? Infinity : bits <= FLOOR_BITS ? range : Math.ceil(Math.pow(range, (256 - bits) / 252)));

/** What a displayed ward is worth to a raid: the first 200 above the base count three quarters. */
export function raidRange(shield: number): number {
  if (shield < 25) return 0;
  const band = Math.min(shield - 25, 200);
  return shield - band + Math.floor((band * 75) / 100);
}

export const scoreOf = (hash: string): bigint => BigInt('0x' + hash.slice(0, 16));
/** Leading zero bits of a score. */
export const bitsOf = (score: bigint): number => (score === 0n ? 64 : 64 - score.toString(2).length);

export const hexOf = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
export const fromHex = (h: string) => Uint8Array.from(h.match(/../g) || [], (b) => parseInt(b, 16));
/** A protobuf-JSON bytes field (base64) as hex. */
export const b64Hex = (s: string) => hexOf(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));

/** The proof of `nonce` for a challenge (hex), as the chain computes it. */
export function proofFor(challenge: string, nonce: bigint): string {
  const m = new Uint8Array(40);
  m.set(fromHex(challenge), 0);
  new DataView(m.buffer).setBigUint64(32, nonce);
  return hexOf(sha256(m));
}

/* ── What the chain says is owed (its JSON, read once and kept exact) ──── */

export interface RawWork { category: string; objectId: string; planetId: string; status: string; proofVersion: number; challenge: string | null; height: string; startHeight: string; firstLegalHeight: string; workRange: string }
export interface RawWindow { chainId: string; version: number; height: string; day: string; deadline: string; work: string; limit: string }
export interface RawProduction {
  playerId: string; structId: string; planetId: string; kind: number; required: number; progress: number; nextStep: number; solvedToday: boolean; online: boolean;
  attempt: string; job: { step: number; startHeight: string; challenge: string; version: number } | null; activationBlocker: string; submissionBlocker: string; firstLegalHeight: string;
}

/** A build or a raid. Only `waiting` and `eligible` carry a challenge to work on. */
export interface TimedView { height: number; objectId: string; planetId: string; status: string; challenge: string; start: number; range: number; firstLegal: number }
/** A mole's or a badger's day. */
export interface RigView {
  height: number; playerId?: string; structId: string; planetId: string; kind: 'mine' | 'refine';
  /** Steps a payout takes, and those credited so far in the run. */
  required: number; progress: number; nextStep: number;
  solvedToday: boolean; online: boolean; attempt: string;
  /** Why it can't be woken, or its proof can't be sent ('' when it can). */
  activation: string; submission: string;
  /** Unix seconds: the UTC day ends here (exclusive). */
  deadline: number;
  job: { challenge: string; step: number; start: number; firstLegal: number; limit: bigint } | null;
}

const CHALLENGE = /^[0-9a-f]{64}$/;

export function timedView(w: RawWork): TimedView {
  const challenge = w.challenge ? b64Hex(w.challenge) : '';
  const open = (w.status === 'waiting' || w.status === 'eligible') && w.proofVersion === PROOF_VERSION && CHALLENGE.test(challenge);
  return {
    height: Number(w.height), objectId: w.objectId, planetId: w.planetId, status: w.status, challenge: open ? challenge : '',
    start: Number(w.startHeight), range: Number(w.workRange), firstLegal: Number(w.firstLegalHeight),
  };
}

export function rigView(window: RawWindow, p: RawProduction): RigView {
  const challenge = p.job?.challenge ? b64Hex(p.job.challenge) : '';
  const live = !!p.job && p.online && !p.solvedToday && window.version === PROOF_VERSION && p.job.version === PROOF_VERSION && CHALLENGE.test(challenge) && p.submissionBlocker !== 'invalid_challenge';
  return {
    height: Number(window.height), playerId: p.playerId, structId: p.structId, planetId: p.planetId, kind: p.kind === 1 ? 'mine' : 'refine',
    required: p.required, progress: p.progress, nextStep: p.nextStep, solvedToday: p.solvedToday, online: p.online, attempt: p.attempt,
    activation: p.activationBlocker, submission: p.submissionBlocker, deadline: Number(window.deadline),
    job: live ? { challenge, step: p.job!.step, start: Number(p.job!.startHeight), firstLegal: Number(p.firstLegalHeight), limit: BigInt(window.limit) } : null,
  };
}

type ProductionEvents = readonly { type: string; data: unknown }[] | undefined;
type Credit = { step: number; required: number; paid: boolean };
type CreditTarget = Pick<RigView, 'structId' | 'planetId' | 'playerId' | 'kind'>;
const row = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const positive = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;

/** Count only explicit production credits. Older receipts lack the window used by
 * the daily report, but can still tell a complete story in the book. */
export function productionCredit(events: ProductionEvents, target?: CreditTarget): { credit: Credit; window: unknown } | null {
  if (!Array.isArray(events)) return null;
  let found = null;
  for (const e of events) {
    if (e?.type !== 'EventProduction' || !row(e.data)) continue;
    // The queue usually unwraps the event's single field. Accept the envelope too.
    const r = 'action' in e.data ? e.data : e.data.production;
    if (!row(r) || r.action !== 'credited') continue;
    if (found || !row(r.production)) return null;
    const p = r.production, step = r.creditedStep, required = p.required;
    if (!positive(step) || !positive(required) || step > required ||
        (r.payout !== undefined && typeof r.payout !== 'boolean') || (r.payout && step !== required)) return null;
    if (target) {
      for (const source of [p, r]) {
        if ((source.structId !== undefined && source.structId !== target.structId) ||
            (source.playerId !== undefined && source.playerId !== target.playerId) ||
            (source.planetId !== undefined && source.planetId !== target.planetId) ||
            (source.kind !== undefined && source.kind !== (target.kind === 'mine' ? 1 : 2))) return null;
      }
    }
    found = { credit: { step, required, paid: r.payout === true }, window: r.window };
  }
  return found;
}

/** What a landed dig or forge earned, when the event was available. */
export function creditOf(events: ProductionEvents): Credit | null {
  return productionCredit(events)?.credit ?? null;
}

/** Steps to show for a rig: a run that paid out today reads full until the day turns, though the
 * chain has already set its count back to zero. */
export const stepsShown = (r: Pick<RigView, 'solvedToday' | 'progress' | 'required'>) => (r.solvedToday && r.progress === 0 ? r.required : r.progress);
