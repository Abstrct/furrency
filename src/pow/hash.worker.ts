/* One hashing thread. Searches nonces for one challenge at a time and reports each proof that scores
 * lower than the best so far, plus a hash count a few times a second. */
import { bumpNonce, digestHex, hashNonce, makeJob, nonceOf, type HashJob } from './sha';

/** `below`: only proofs scoring under this (high and low 32 bits) are worth telling. */
type In = { type: 'start'; taskId: string; challenge: string; hi: number; lo: number; below: [number, number] } | { type: 'stop' };

let job: HashJob | null = null;
let taskId = '';
let token = 0;
const out = new Int32Array(8);

const yieldNow = () => new Promise<void>((r) => setTimeout(r, 0));

self.onmessage = (e: MessageEvent<In>) => {
  const m = e.data;
  token++;
  if (m.type === 'stop') { job = null; return; }
  job = makeJob(m.challenge, m.hi, m.lo);
  taskId = m.taskId;
  void run(token, m.below[0], m.below[1]);
};

async function run(my: number, hi: number, lo: number) {
  let count = 0;
  let lastReport = performance.now();
  while (my === token && job) {
    const j = job;
    for (let i = 0; i < 40000; i++) {
      hashNonce(j, out);
      const h = out[0] >>> 0;
      if (h < hi || (h === hi && (out[1] >>> 0) < lo)) {
        hi = h; lo = out[1] >>> 0;
        (self as unknown as Worker).postMessage({ type: 'found', taskId, nonce: nonceOf(j).toString(), hash: digestHex(out) });
      }
      bumpNonce(j);
    }
    count += 40000;
    const now = performance.now();
    if (now - lastReport > 250) {
      (self as unknown as Worker).postMessage({ type: 'progress', taskId, hashes: count, ms: now - lastReport });
      count = 0;
      lastReport = now;
      await yieldNow();
    }
  }
}
