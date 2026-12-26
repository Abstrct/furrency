/* The GPU engine: WebGPU SHA-256 proof-of-work, ~100× a CPU thread.
 *
 * A proof hashes one 64-byte block (sha.ts): the challenge, the nonce's high half and its low half.
 * An epoch fixes the high half, so rounds 0..8 are the same for all of it and the CPU runs them;
 * each GPU thread owns one `row` of PER_ROW low halves and tries them in turn. An epoch is 2³² nonces.
 *
 * Each dispatch reports hits scoring under the task's best: per count of leading zero bits z, one
 * index that hit exactly z (slot z+1; slot 0 holds the max). Any index found in a slot is therefore a
 * real hit, with no read-modify-write race. Every proof is re-hashed on the CPU with @noble/hashes
 * before it is believed; a mismatch switches the engine off. */
import { FIRST_ROUND, IV, K, hashNonce, makeJob, type HashJob } from './sha';
import { bitsOf, proofFor, scoreOf } from './work';

/* ── CPU side: precompute, reference, decoding (pure; checked in tests/pow.test.ts) ── */

export const PER_ROW = 256;
export const ROWS_PER_EPOCH = 2 ** 32 / PER_ROW;
const MAX_ROWS = 2 ** 20;
const SLOTS = 66;

/** What one GPU thread computes for try `k` of `row`, by the CPU: the digest's 8 words. */
export function kernelRef(job: HashJob, row: number, k: number): Int32Array {
  const out = new Int32Array(8);
  const w = job.w.slice(); w[9] = row * PER_ROW + k;
  hashNonce({ w, pre: job.pre }, out);
  return out;
}

/** Leading zero bits of a digest's first 64. */
export const zerosOf = (d: ArrayLike<number>): number => (d[0] === 0 ? 32 + Math.clz32(d[1]) : Math.clz32(d[0]));

export const gpuNonce = (job: HashJob, row: number, k: number): bigint => (BigInt(job.w[8] >>> 0) << 32n) | BigInt(row * PER_ROW + k);

/** Best hit in a readback: [max+1, then idx+1 for z = 0..64]. */
export function decodeSlots(a: Uint32Array): { zeros: number; index: number } | null {
  const top = a[0];
  if (!top || top >= SLOTS || !a[top]) return null;
  return { zeros: top - 1, index: a[top] - 1 };
}

/** A score bound as the shader takes it: high and low 32 bits. */
export const halves = (score: bigint): [number, number] => [Number(score >> 32n), Number(score & 0xffffffffn)];
/** With no proof yet, only hits under this are told (16 zero bits: every job asks for more, or finds it at once). */
export const FIRST_BOUND = 1n << 48n;

/* ── The shader ───────────────────────────────────────────────────────────────────────── */

const XYZW = 'xyzw';
const u = (n: number) => `0x${(n >>> 0).toString(16)}u`;

export function shaderSource(): string {
  // Which schedule words move with the low half (word 9)? The rest are the same for a whole dispatch.
  const dep = new Array<boolean>(64).fill(false);
  dep[FIRST_ROUND] = true;
  for (let j = 16; j < 64; j++) dep[j] = dep[j - 2] || dep[j - 7] || dep[j - 15] || dep[j - 16];
  const word = (i: number) => (i < 9 ? `let w${i} = P[${2 + (i >> 2)}].${XYZW[i & 3]};` : i === 10 ? 'let w10 = 0x80000000u;' : i === 15 ? 'let w15 = 320u;' : i < 16 ? `let w${i} = 0u;`
    : `let w${i} = g1(w${i - 2}) + w${i - 7} + g0(w${i - 15}) + w${i - 16};`);
  const round = (i: number) => `t1 = h + S1(e) + ch(e, f, g) + ${u(K[i])} + w${i}; t2 = S0(a) + mj(a, b, c); h = g; g = f; f = e; e = d + t1; d = c; c = b; b = a; a = t1 + t2;`;
  const outer: string[] = [], inner: string[] = [];
  for (let i = 0; i < 64; i++) {
    if (i === FIRST_ROUND) inner.push(`let w${i} = first + k;`);
    else (dep[i] ? inner : outer).push(word(i));
  }
  for (let i = FIRST_ROUND; i < 64; i++) inner.push(round(i));
  return /* wgsl */ `
@group(0) @binding(0) var<uniform> P: array<vec4<u32>, 6>;   // pre(2) w0..w8(3) ctl(first row, rows, bound high, bound low)
@group(0) @binding(1) var<storage, read_write> best: array<atomic<u32>, ${SLOTS}>;

fn rotr(x: u32, n: u32) -> u32 { return (x >> n) | (x << (32u - n)); }
fn S0(x: u32) -> u32 { return rotr(x, 2u) ^ rotr(x, 13u) ^ rotr(x, 22u); }
fn S1(x: u32) -> u32 { return rotr(x, 6u) ^ rotr(x, 11u) ^ rotr(x, 25u); }
fn g0(x: u32) -> u32 { return rotr(x, 7u) ^ rotr(x, 18u) ^ (x >> 3u); }
fn g1(x: u32) -> u32 { return rotr(x, 17u) ^ rotr(x, 19u) ^ (x >> 10u); }
fn ch(x: u32, y: u32, z: u32) -> u32 { return (x & y) ^ (~x & z); }
fn mj(x: u32, y: u32, z: u32) -> u32 { return (x & y) ^ (x & z) ^ (y & z); }

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let ctl = P[5];
  let t = gid.x;
  if (t >= ctl.y) { return; }
  let first = (ctl.x + t) * ${PER_ROW}u;
  ${outer.join('\n  ')}
  let A = P[0].x; let B = P[0].y; let C = P[0].z; let D = P[0].w;
  let E = P[1].x; let F = P[1].y; let G = P[1].z; let H = P[1].w;
  var t1: u32; var t2: u32;
  for (var k = 0u; k < ${PER_ROW}u; k++) {
    var a = A; var b = B; var c = C; var d = D; var e = E; var f = F; var g = G; var h = H;
    ${inner.join('\n    ')}
    let h0 = ${u(IV[0])} + a;
    let h1 = ${u(IV[1])} + b;
    if (h0 < ctl.z || (h0 == ctl.z && h1 < ctl.w)) {
      var z = countLeadingZeros(h0);
      if (h0 == 0u) { z = 32u + countLeadingZeros(h1); }
      atomicMax(&best[0], z + 1u);
      atomicStore(&best[z + 1u], t * ${PER_ROW}u + k + 1u);
    }
  }
}`;
}

/* ── The engine ───────────────────────────────────────────────────────────────────────── */

export interface GpuFound { taskId: string; nonce: string; hash: string }

interface Task { id: string; challenge: string; job: HashJob; row: number; bound: bigint }
interface Slot { uni: GPUBuffer; res: GPUBuffer; read: GPUBuffer; bind: GPUBindGroup }
interface Flight { slot: Slot; task: Task; job: HashJob; base: number; rows: number; done: Promise<Uint32Array> }

const TARGET_MS = 40;
const MIN_ROWS = 16;
// Usage flags (lib.dom has the types but not the GPUBufferUsage constants).
const MAP_READ = 1, COPY_SRC = 4, COPY_DST = 8, UNIFORM = 64, STORAGE = 128, COMPUTE = 4;

export class GpuHasher {
  adapter = '';
  rate = 0;              // hashes / s, smoothed
  task: string | null = null;
  error = '';
  onFound: (f: GpuFound) => void = () => {};
  onProgress: (taskId: string, hashes: number, ms: number) => void = () => {};
  onFail: (why: string) => void = () => {};

  private pipe: Promise<GPUComputePipeline> | null = null;
  private layout: GPUBindGroupLayout;
  private slots: Slot[];
  private cur: Task | null = null;
  private rows = 256;
  private spinning = false;
  private dead = false;
  private acc = { n: 0, t: 0 };

  private constructor(private device: GPUDevice, adapter: string) {
    this.adapter = adapter;
    this.layout = device.createBindGroupLayout({ entries: [
      { binding: 0, visibility: COMPUTE, buffer: { type: 'uniform' } },
      { binding: 1, visibility: COMPUTE, buffer: { type: 'storage' } },
    ] });
    this.slots = [0, 1].map(() => {
      const uni = device.createBuffer({ size: 96, usage: UNIFORM | COPY_DST });
      const res = device.createBuffer({ size: SLOTS * 4, usage: STORAGE | COPY_SRC | COPY_DST });
      const read = device.createBuffer({ size: SLOTS * 4, usage: MAP_READ | COPY_DST });
      const bind = device.createBindGroup({ layout: this.layout, entries: [{ binding: 0, resource: { buffer: uni } }, { binding: 1, resource: { buffer: res } }] });
      return { uni, res, read, bind };
    });
    device.lost.then((info) => { if (!this.dead) this.fail(`device lost: ${info.message || info.reason}`); });
    device.addEventListener('uncapturederror', (e) => this.fail(`webgpu: ${(e as GPUUncapturedErrorEvent).error.message}`));
  }

  /** A hasher on the best GPU, or null where WebGPU isn't there (never throws). A software
   *  fallback adapter (SwiftShader) would only steal cores from the CPU workers, so it's
   *  refused unless `allowFallback` (the browser check page uses it). */
  static async open(opts: { allowFallback?: boolean } = {}): Promise<GpuHasher | null> {
    try {
      const gpu = (typeof navigator !== 'undefined' && navigator.gpu) || null;
      if (!gpu) return null;
      const ad = await gpu.requestAdapter({ powerPreference: 'high-performance' });
      if (!ad) return null;
      const fallback = (ad.info as { isFallbackAdapter?: boolean } | undefined)?.isFallbackAdapter || (ad as { isFallbackAdapter?: boolean }).isFallbackAdapter;
      if (fallback && !opts.allowFallback) return null;
      const dev = await ad.requestDevice();
      const i = ad.info;
      const name = [i?.vendor, i?.architecture, i?.device || i?.description].filter(Boolean).join(' ') || 'WebGPU';
      const h = new GpuHasher(dev, name);
      if (!(await h.selfTest())) { h.fail('self-test: GPU hashes disagree with the CPU'); return null; }
      return h.dead ? null : h;
    } catch (e) {
      console.info('[pow] no GPU engine:', (e as Error).message);
      return null;
    }
  }

  /** Grind `challenge` for proofs scoring under `bound` (switches immediately). */
  run(taskId: string, challenge: string, bound: bigint) {
    if (this.dead) return;
    if (this.cur?.id === taskId) { if (bound < this.cur.bound) this.cur.bound = bound; return; }
    this.cur = { id: taskId, challenge, job: makeJob(challenge, Math.random() * 2 ** 32), row: 0, bound };
    this.task = taskId;
    this.acc = { n: 0, t: performance.now() };
    void this.pipeline();
    if (!this.spinning) { this.spinning = true; void this.spin(); }
  }

  stop() { this.cur = null; this.task = null; }

  destroy() {
    this.stop();
    this.dead = true;
    this.device.destroy();
  }

  private pipeline(): Promise<GPUComputePipeline> {
    if (!this.pipe) {
      this.pipe = this.device.createComputePipelineAsync({
        layout: this.device.createPipelineLayout({ bindGroupLayouts: [this.layout] }),
        compute: { module: this.device.createShaderModule({ code: shaderSource() }), entryPoint: 'main' },
      });
      this.pipe.catch((e) => this.fail(`shader: ${(e as Error).message}`));
    }
    return this.pipe;
  }

  /* Two dispatches in flight: the GPU never waits on a readback, and a task switch lands
   * within one dispatch (~40 ms). Results for a task that's no longer current are dropped. */
  private async spin() {
    const flights: Flight[] = [];
    let lastDone = 0, measured = false;
    let win = { n: 0, t: 0 };
    try {
      while (!this.dead && (this.cur || flights.length)) {
        while (this.cur && flights.length < 2 && !this.dead) {
          const free = this.slots.find((s) => !flights.some((f) => f.slot === s))!;
          const f = await this.dispatch(free, this.cur);
          if (!f) break;
          if (!flights.length) { lastDone = performance.now(); win = { n: 0, t: lastDone }; }
          flights.push(f);
        }
        const f = flights.shift();
        if (!f) continue;     // the task switched mid-dispatch: go again with the new one
        let a: Uint32Array;
        try { a = await f.done; } catch (e) { this.fail(`readback: ${(e as Error).message}`); break; }
        const now = performance.now();
        const gap = now - lastDone;
        lastDone = now;
        const hashes = f.rows * PER_ROW;
        // Size dispatches to TARGET_MS from throughput over half-second windows (completions
        // can land in the same tick, so single gaps lie); before the first window, ramp up.
        win.n += hashes;
        if (now - win.t >= 500) {
          const perMs = win.n / (now - win.t);
          this.rate = measured ? this.rate * 0.7 + perMs * 300 : perMs * 1000;
          this.rows = Math.round(Math.min(MAX_ROWS, Math.max(MIN_ROWS, (perMs * TARGET_MS) / PER_ROW)));
          win = { n: 0, t: now };
          measured = true;
        } else if (!measured && gap < TARGET_MS / 2) this.rows = Math.min(MAX_ROWS, this.rows * 2);
        if (f.task !== this.cur) continue;
        this.acc.n += hashes;
        if (now - this.acc.t > 250) { this.onProgress(f.task.id, this.acc.n, now - this.acc.t); this.acc = { n: 0, t: now }; }
        const hit = decodeSlots(a);
        if (hit) this.report(f, hit.zeros, hit.index);
      }
    } finally {
      this.spinning = false;   // synchronous with the exit, so run() can never miss a stopped loop
    }
  }

  private async dispatch(slot: Slot, task: Task): Promise<Flight | null> {
    const pipe = await this.pipeline().catch(() => null);
    if (!pipe || this.dead || task !== this.cur) return null;
    const job = task.job, base = task.row;
    const rows = Math.min(this.rows, ROWS_PER_EPOCH - base);
    const done = this.launch(slot, pipe, job, base, rows, task.bound);
    task.row += rows;
    if (task.row >= ROWS_PER_EPOCH) {
      task.job = makeJob(task.challenge, task.job.w[8] + 1);
      task.row = 0;
    }
    return { slot, task, job, base, rows, done };
  }

  /** One dispatch over rows [base, base+rows) of `job`; resolves to the readback slots. */
  private launch(slot: Slot, pipe: GPUComputePipeline, job: HashJob, base: number, rows: number, bound: bigint): Promise<Uint32Array> {
    const u = new Uint32Array(24);
    u.set(job.pre, 0); u.set(job.w.subarray(0, 9), 8);
    u.set([base, rows, ...halves(bound)], 20);
    this.device.queue.writeBuffer(slot.uni, 0, u);
    const enc = this.device.createCommandEncoder();
    enc.clearBuffer(slot.res);
    const pass = enc.beginComputePass();
    pass.setPipeline(pipe);
    pass.setBindGroup(0, slot.bind);
    pass.dispatchWorkgroups(Math.ceil(rows / 64));
    pass.end();
    enc.copyBufferToBuffer(slot.res, 0, slot.read, 0, SLOTS * 4);
    this.device.queue.submit([enc.finish()]);
    return slot.read.mapAsync(1).then(() => {
      const a = new Uint32Array(slot.read.getMappedRange()).slice();
      slot.read.unmap();
      return a;
    });
  }

  /** A small dispatch checked against the CPU before the engine is trusted: the max must match a full
   *  CPU search of the same nonces (so no thread skipped work or ran past its bound), and every
   *  slot's nonce must hash to exactly its count of zero bits. */
  private async selfTest(): Promise<boolean> {
    const challenge = 'c38d81bccb89948cfa9edb848d8dfdaa45aba95c7781c2aacac638293c9d5abd', job = makeJob(challenge, 4242), rows = 20;
    const a = await this.launch(this.slots[0], await this.pipeline(), job, 0, rows, (1n << 64n) - 1n);
    let max = 0;
    for (let r = 0; r < rows; r++) for (let k = 0; k < PER_ROW; k++) max = Math.max(max, zerosOf(kernelRef(job, r, k)));
    if (a[0] !== max + 1) return false;
    for (let z = 0; z <= 64; z++) {
      if (!a[z + 1]) continue;
      const i = a[z + 1] - 1;
      if (z > max || i >= rows * PER_ROW || bitsOf(scoreOf(proofFor(challenge, gpuNonce(job, Math.floor(i / PER_ROW), i % PER_ROW)))) !== z) return false;
    }
    return true;
  }

  /** Re-hash on the CPU before believing anything the GPU says. */
  private report(f: Flight, zeros: number, index: number) {
    const row = f.base + Math.floor(index / PER_ROW), k = index % PER_ROW;
    if (row - f.base >= f.rows) { this.fail(`index ${index} outside dispatch of ${f.rows} rows`); return; }
    const nonce = gpuNonce(f.job, row, k);
    const hash = proofFor(f.task.challenge, nonce), score = scoreOf(hash);
    if (bitsOf(score) !== zeros) { this.fail(`proof mismatch: GPU claimed ${zeros} bits, CPU got ${hash} for nonce ${nonce}`); return; }
    // a dispatch already in flight when the bound fell can still tell of a worse one
    if (score >= f.task.bound) return;
    f.task.bound = score;
    this.onFound({ taskId: f.task.id, nonce: nonce.toString(), hash });
  }

  private fail(why: string) {
    if (this.dead) return;
    console.warn('[pow] GPU engine disabled:', why);
    this.error = why;
    this.dead = true;
    this.cur = null; this.task = null; this.rate = 0;
    try { this.device.destroy(); } catch { /* already gone */ }
    this.onFail(why);
  }
}
