/* The howl's hasher: SHA-256 of 40 bytes, a 32-byte challenge and a 64-bit nonce (see work.ts). It
 * fits one block, so the words are
 *     w0..w7 challenge   w8 nonce high   w9 nonce low   w10 0x80000000   w15 320 (the bit length)
 * and rounds 0..8 don't change while only the low half counts up: they are run once per high half.
 * Plain SHA-256 otherwise; checked against @noble/hashes in the tests. */
import { fromHex } from './work';

export const K = new Int32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
export const IV = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
/** The first round the counting low half feeds. */
export const FIRST_ROUND = 9;

const W = new Int32Array(64);

export interface HashJob {
  w: Int32Array;       // the block's 16 words
  pre: Int32Array;     // a..h after rounds 0..8
}

/** SHA-256 rounds [from, to) on state `st` (a..h) with schedule `w`, in place. */
export function rounds(st: Int32Array, w: ArrayLike<number>, from: number, to: number) {
  let a = st[0], b = st[1], c = st[2], d = st[3], e = st[4], f = st[5], g = st[6], h = st[7];
  for (let i = from; i < to; i++) {
    const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
    const t1 = (h + S1 + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
    const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
    const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
  }
  st[0] = a; st[1] = b; st[2] = c; st[3] = d; st[4] = e; st[5] = f; st[6] = g; st[7] = h;
}

/** A job for `challenge` (hex), its nonce at (hi, lo). */
export function makeJob(challenge: string, hi = 0, lo = 0): HashJob {
  const c = new DataView(fromHex(challenge).buffer);
  const w = new Int32Array(16);
  for (let i = 0; i < 8; i++) w[i] = c.getInt32(i * 4);
  w[10] = 0x80000000 | 0;
  w[15] = 320;
  const job: HashJob = { w, pre: new Int32Array(8) };
  setNonce(job, hi, lo);
  return job;
}

export function setNonce(job: HashJob, hi: number, lo: number) {
  job.w[8] = hi | 0; job.w[9] = lo | 0;
  job.pre.set(IV);
  rounds(job.pre, job.w, 0, FIRST_ROUND);
}

/** Adds one to the 64-bit nonce. */
export function bumpNonce(job: HashJob) {
  job.w[9] = (job.w[9] + 1) | 0;
  if (job.w[9] === 0) setNonce(job, job.w[8] + 1, 0);
}

export const nonceOf = (job: HashJob): bigint => (BigInt(job.w[8] >>> 0) << 32n) | BigInt(job.w[9] >>> 0);

/** Hash the job's current nonce into `out` (8 words: the first two are the score). */
export function hashNonce(job: HashJob, out: Int32Array) {
  W.set(job.w);
  for (let i = 16; i < 64; i++) {
    const x = W[i - 15], y = W[i - 2];
    const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
    const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
    W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
  }
  out.set(job.pre);
  rounds(out, W, FIRST_ROUND, 64);
  for (let i = 0; i < 8; i++) out[i] = (out[i] + IV[i]) | 0;
}

export function digestHex(st: Int32Array): string {
  let s = '';
  for (let i = 0; i < 8; i++) s += (st[i] >>> 0).toString(16).padStart(8, '0');
  return s;
}
