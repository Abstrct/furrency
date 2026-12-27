/* The proof-of-work engine. Finds every proof your empire owes the ledger — beasts being built, a
 * raid to finish, today's step of digging and of forging — hashes them on a pool of Web Workers, and
 * submits each proof the moment the chain will accept it.
 *
 * What is owed is the chain's to say (since ledger v0.24.0): each job is read from its own query, with
 * the challenge to hash, its range or limit, and its deadline (work.ts). A job is known by its
 * challenge: a proof is kept while the challenge stands, whatever its target does meanwhile, and
 * dropped the moment the chain hands out another.
 *
 * A build's or raid's target falls with age and nothing is taken before its gate opens, so the engine
 * starts a little early, keeps the best proof, and sends it once the limit for the *next* block admits
 * it. A dig or forge asks for a fixed amount of work, one step a UTC day. Workers go to the tasks
 * closest to finishing; a WebGPU device, when there is one (gpu.ts), takes one of its own. */
import { live } from '../chain/live';
import { empire, type OwnedStruct } from '../game/empire';
import { txq, type TxJob } from '../wallet/queue';
import { wallet } from '../wallet/wallet';
import { ageForBits, bitsOf, GATE_LIMIT, limitFor, proofFor, requiredBits, scoreOf, timedLimit, type RigView, type TimedView } from './work';
import { FIRST_BOUND, GpuHasher, halves } from './gpu';
import { safeEach } from '../core/util';
import { leader } from '../core/leader';
import { lcd, num } from '../chain/lcd';
import { beastName } from '../lore';

export type TaskKind = 'build' | 'mine' | 'refine' | 'raid';
export type TaskStatus = 'idle' | 'hashing' | 'submitting' | 'done' | 'failed';

export interface PowTask {
  id: string;
  kind: TaskKind;
  objectId: string;        // struct (build/mine/refine) or fleet (raid)
  planetId?: string;
  /** What is hashed, and so what this job is: 32 bytes, hex. */
  challenge: string;
  blockStart: number;
  /** The first block a proof may be in. */
  firstLegal: number;
  /** Builds and raids: the range their target falls over. 0 for a daily step. */
  range: number;
  /** A daily step: its fixed limit, the unix second its day ends, and which step of how many. */
  limit: bigint; deadline: number; step: number; steps: number;
  account: number;
  playerId: string;
  label: string;
  best: { score: bigint; nonce: string; hash: string } | null;
  hashes: number;
  rate: number;            // hashes / s, smoothed
  workers: number;
  status: TaskStatus;
  jobId?: string;
  error?: string;
  /** No auto-submit before this height (after a refusal), nor until the job was read again past `refusedAt`. */
  holdUntil?: number;
  refusedAt?: number;
  refusals: number;
  /** Why a ripe proof is not being sent yet (prowlers overhead, nothing left to dig). */
  waits?: string;
  createdAt: number;
  doneAt?: number;
  /** Its proof landed: this job is finished, not merely out of sight. */
  landed?: boolean;
}

type Fn = () => void;
const SETTINGS = 'furrency.chant';
const PROOFS = 'furrency.howl.proofs';
/** A timed task is hashed once it asks for this many bits or fewer: a little before its gate (31). */
const START_BITS = 40;
/** Blocks a reading of a job stands before it is asked for again: a raid's ward can change under it. */
const FRESH: Record<string, number> = { build: 40, raid: 6, rig: 40 };
const COMPLETES: Record<TaskKind, string> = { build: 'MsgStructBuildComplete', mine: 'MsgStructOreMinerComplete', refine: 'MsgStructOreRefineryComplete', raid: 'MsgPlanetRaidComplete' };

interface Reading { stamp: string; view: TimedView | RigView | null; readAt: number; busy: boolean; tries: number; tryAt: number; stale: boolean }

export type PowEngineKind = 'auto' | 'cpu' | 'gpu';
interface PowSettings { enabled: boolean; threads: number; autoSubmit: boolean; engine: PowEngineKind; signers?: Record<string, number> }
/** The GPU lane: `available` once a WebGPU device is up; `error` says why it isn't. */
export interface GpuState { available: boolean; adapter: string; rate: number; task: string | null; error?: string }

class PowEngine {
  tasks = new Map<string, PowTask>();
  private workers: { w: Worker; task: string | null }[] = [];
  private listeners = new Set<Fn>();
  private emitTimer = 0;
  settings: PowSettings;
  totalHashes = 0;
  rate = 0;
  private rateWindow: { t: number; n: number }[] = [];
  gpu: GpuState = { available: false, adapter: '', rate: 0, task: null };
  private gpuHasher: GpuHasher | null = null;
  private gpuOpening = false;

  constructor() {
    const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
    this.settings = { enabled: true, threads: Math.max(1, Math.min(8, Math.floor(cores / 2))), autoSubmit: true, engine: 'auto' };
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem(SETTINGS) || '{}')); } catch { /* defaults */ }
    if (typeof window === 'undefined') return;
    try { this.helping = new Map(JSON.parse(localStorage.getItem('furrency.chant.help') || '[]')); } catch { /* none */ }
    for (const pid of this.helping.keys()) empire.watch(pid);
    empire.onChange(() => this.discover());
    // forgotten or replaced in any tab: every tab hears it, and its chants for that soulstone stop
    wallet.onForget(() => this.resetForVault());
    leader.onChange(() => this.schedule());
    live.onBlock(() => { this.tick(); });
    txq.onSettled((j) => {
      for (const t of this.tasks.values()) {
        if (t.jobId !== j.id) continue;
        if (j.status === 'success') { t.status = 'done'; t.landed = true; t.doneAt = Date.now(); this.release(t.id); }
        else {
          // Keep the proof: it is good for as long as its challenge stands. Before it goes again the job
          // is read afresh, from a block past this refusal, and the wait doubles (1 to 20 blocks). That
          // holds for a send whose fate is unknown too: had it landed, the fresh reading has no such job.
          t.status = 'idle'; t.error = j.error; t.jobId = undefined;
          t.refusedAt = Math.max(live.height, j.height ?? 0);
          t.holdUntil = t.refusedAt + Math.min(20, 2 ** t.refusals++);
        }
        const r = this.book.get(bookKey(t));
        if (r) r.stale = true;
        this.discover();
      }
    });
    setInterval(() => this.sampleRate(), 1000);
  }

  onChange(f: Fn) { this.listeners.add(f); f(); return () => this.listeners.delete(f); }
  private emit() {
    if (this.emitTimer) return;
    this.emitTimer = window.setTimeout(() => { this.emitTimer = 0; safeEach(this.listeners, (f) => f()); }, 120);
  }

  save(patch: Partial<PowSettings>) {
    Object.assign(this.settings, patch);
    try { localStorage.setItem(SETTINGS, JSON.stringify(this.settings)); } catch { /* ignore */ }
    if (patch.threads != null) { for (const x of this.workers) x.w.terminate(); this.workers = []; }
    this.schedule();
    this.emit();
  }

  /** The highest score a proof may have if it is included in the next block (0: none is taken yet). */
  limitNow(t: PowTask, height = live.height): bigint {
    if (!height || height + 1 < t.firstLegal) return 0n;
    return t.range ? timedLimit(t.blockStart, height + 1, t.range) : t.limit;
  }
  /** Leading zero bits the next block asks for. */
  bitsNow(t: PowTask, height = live.height): number {
    return !t.range ? bitsOf(t.limit) : height ? requiredBits(height + 1 - t.blockStart, t.range) : 256;
  }
  /** Whether the proof in hand will do as it is: nothing better would land any sooner. */
  enough(t: PowTask): boolean { return !!t.best && (t.best.score <= this.limitNow(t) || t.best.score <= (t.range ? GATE_LIMIT : t.limit)); }

  /** Blocks from now until a timed task asks for `bits` (0 for a daily step: its work never changes). */
  blocksUntil(t: PowTask, bits: number): number {
    if (!t.range) return Math.max(0, t.firstLegal - (live.height + 1));
    return Math.max(0, t.firstLegal - (live.height + 1), t.blockStart + ageForBits(bits, t.range) - (live.height + 1));
  }
  /** Hashes a proof takes on average: a daily step's fixed work, or what `bits` ask. */
  workOf(t: PowTask, bits: number): number { return t.range ? 2 ** bits : Number(limitFor(t.limit)); }

  get active() { return [...this.tasks.values()].filter((t) => t.status !== 'done'); }

  /* ── Discovery: what does the empire owe? ─────────────────────────── */

  /** Guildmates whose proofs this browser grinds (player id → our signing account). The chain
   * accepts a proof from anyone the owner granted the matching Hash permission. */
  helping = new Map<string, number>();

  help(playerId: string, signer: number) {
    const fresh = !this.helping.has(playerId);
    this.helping.set(playerId, signer);
    this.saveHelping();
    if (fresh) empire.watch(playerId);
    this.discover();
  }
  stopHelping(playerId: string) {
    this.helping.delete(playerId);
    this.saveHelping();
    empire.unwatch(playerId);
    this.discover();
  }
  /** Sign one player's proofs with another key (a linked field key with the Hash permissions). */
  setSigner(playerId: string, account: number | null) {
    const m = { ...(this.settings.signers || {}) };
    if (account == null) delete m[playerId]; else m[playerId] = account;
    // Tasks already found keep their signer: let them be found again with the new one.
    for (const [id, t] of this.tasks) if (t.playerId === playerId && t.status !== 'submitting') { this.release(id); this.tasks.delete(id); }
    this.save({ signers: m });
    this.discover();
  }
  /** The soulstone was forgotten or replaced (in this tab or another): its chants stop here, unsung and
   * unspoken, and every per-vault setting (crew, signers) goes, since they name accounts of a phrase that is gone. */
  resetForVault() {
    for (const id of this.tasks.keys()) this.release(id);
    this.tasks.clear();
    this.book.clear();
    const crew = [...this.helping.keys()];
    this.helping.clear();
    this.saveHelping();
    for (const pid of crew) empire.unwatch(pid);
    this.save({ signers: {} });
    this.discover();
  }
  private saveHelping() { try { localStorage.setItem('furrency.chant.help', JSON.stringify([...this.helping])); } catch { /* ignore */ } }

  /** What the chain last said of each job, by "build:5-1", "raid:9-2", "rig:5-3". */
  private book = new Map<string, Reading>();
  /** A mole's or badger's day as the chain tells it, or null while unread. */
  rig(structId: string): RigView | null { return (this.book.get(`rig:${structId}`)?.view as RigView | null | undefined) ?? null; }
  /** A cached reading can be useful to the scheduler while it retries.
   * Never turn a failed or overdue reading into a Wake prompt. */
  currentRig(structId: string): RigView | null {
    const reading = this.book.get(`rig:${structId}`);
    if (reading && (reading.stale || reading.tries > 0 || live.height - reading.readAt > FRESH.rig)) return null;
    return this.rig(structId);
  }

  /** The reading of a job, asked for again when `stamp` (what we know of it from elsewhere) changes,
   * when it has stood long enough, and after a refusal. A failed read leaves the last one standing. */
  private read(key: string, stamp: string, ask: () => Promise<TimedView | RigView>): Reading['view'] {
    let r = this.book.get(key);
    if (!r) this.book.set(key, r = { stamp: '', view: null, readAt: 0, busy: false, tries: 0, tryAt: 0, stale: true });
    const old = r.stale || r.stamp !== stamp || live.height - r.readAt >= FRESH[key.split(':')[0]];
    if (old && !r.busy && live.height && Date.now() >= r.tryAt) {
      const e = r;
      e.busy = true; e.stale = false;
      ask().then((v) => {
        e.tries = 0; e.stamp = stamp; e.readAt = Math.max(live.height, v.height);
        // an answer from an older block than the one in hand says nothing new
        if (!e.view || v.height >= e.view.height) e.view = v;
      }, (err) => {
        e.stale = true; e.tryAt = Date.now() + Math.min(30_000, 2000 * 2 ** e.tries++);
        console.warn('[pow] could not read', key, (err as Error).message);
      }).finally(() => { e.busy = false; if (this.book.get(key) === e) this.discover(); });
    }
    return r.view;
  }

  discover() {
    const seen = new Set<string>(), asked = new Set<string>();
    for (const p of empire.players.values()) {
      // a warden whose soulstone was just forgotten lingers in the empire a moment: it owes us nothing now
      if (p.account >= 0 && !wallet.byPlayer(p.playerId)) continue;
      const signer = p.account < 0 ? this.helping.get(p.playerId) : this.settings.signers?.[p.playerId] ?? p.account;
      if (signer == null) continue;
      const ask = (key: string, stamp: string, f: () => Promise<TimedView | RigView>) => { asked.add(key); return this.read(key, stamp, f); };
      const add = (t: Pick<PowTask, 'kind' | 'objectId' | 'planetId' | 'challenge' | 'blockStart' | 'firstLegal' | 'range' | 'label' | 'waits'> & Partial<PowTask>) => {
        const id = `${t.kind}:${t.objectId}:${t.challenge.slice(0, 16)}`;
        seen.add(id);
        const have = this.tasks.get(id);
        // the job stands: only what may move under it is taken up
        if (have) { if (have.status === 'done' && !have.landed) { have.status = 'idle'; have.doneAt = undefined; } have.range = t.range; have.firstLegal = t.firstLegal; have.waits = t.waits; if (t.limit) { have.limit = t.limit; have.deadline = t.deadline!; } return; }
        const fresh: PowTask = {
          limit: 0n, deadline: 0, step: 0, steps: 0, best: recall(t.challenge), hashes: 0, rate: 0, workers: 0, status: 'idle', refusals: 0, createdAt: Date.now(),
          ...t, id, account: signer, playerId: p.playerId, label: p.account < 0 ? `${p.name}: ${t.label}` : t.label,
        };
        // a proof already on its way (sent before a reload) is watched, never sent beside itself
        const flying = sending(fresh);
        if (flying) { fresh.jobId = flying.id; fresh.status = 'submitting'; }
        this.tasks.set(id, fresh);
      };
      for (const s of p.structs.values()) {
        if (!s.type || s.destroyed) continue;
        if (s.materialized && !s.built) {
          const v = ask(`build:${s.id}`, String(s.blockStartBuild), () => lcd.buildWork(s.id)) as TimedView | null;
          if (v?.challenge) add({ kind: 'build', objectId: s.id, planetId: undefined, challenge: v.challenge, blockStart: v.start, firstLegal: v.firstLegal, range: v.range, label: `HOWL · CALL · ${beastName(s.typeId)}`, waits: undefined });
        } else if (s.built && isRig(s) && s.locationId === p.planetId) {
          const stamp = [s.online, p.ore > 0, num(p.planet?.gridAttributes?.ore) > 0, p.planet?.Planet.locationListStart].join();
          const v = ask(`rig:${s.id}`, stamp, () => lcd.production(s.id)) as RigView | null;
          // the day a job was started for is over once a block says so: its proof is worth nothing now
          if (v?.job && live.chainTime < v.deadline * 1000) add({
            kind: v.kind, objectId: s.id, planetId: v.planetId, challenge: v.job.challenge, blockStart: v.job.start, firstLegal: v.job.firstLegal, range: 0,
            limit: v.job.limit, deadline: v.deadline, step: v.job.step, steps: v.required,
            label: `HOWL · ${v.kind === 'mine' ? 'DIG' : 'FORGE'} ${v.job.step}/${v.required}`,
            waits: v.submission === 'under_raid' ? 'UNDER PROWL' : v.submission === 'no_ore' ? (v.kind === 'mine' ? 'DEN EMPTY' : 'NO SHARD') : undefined,
          });
        }
      }
      // a raid: our fleet away over another's planet. The job opens once it is first in the sky and the
      // defender's command ship is down; until then the chain calls it queued or closed, and it is not ours.
      const ta = p.target?.planetAttributes;
      if (p.target && p.fleet?.status === 'away') {
        const v = ask(`raid:${p.fleetId}`, [p.target.Planet.id, ta?.blockStartRaid, ta?.planetaryShield, p.target.Planet.locationListStart].join(), () => lcd.raidWork(p.fleetId)) as TimedView | null;
        if (v?.challenge) add({ kind: 'raid', objectId: p.fleetId, planetId: v.planetId, challenge: v.challenge, blockStart: v.start, firstLegal: v.firstLegal, range: v.range, label: 'HOWL · SNATCH', waits: undefined });
      }
    }
    for (const [k, r] of this.book) if (!asked.has(k) && !r.busy) this.book.delete(k);
    // A task whose condition went away (built, day over, raid closed, another challenge) retires.
    for (const [id, t] of this.tasks) {
      if (!seen.has(id) && t.status !== 'submitting') {
        if (t.status !== 'done') { t.status = 'done'; t.doneAt = t.doneAt ?? Date.now(); }
        this.release(id);
        if (Date.now() - (t.doneAt || 0) > 10 * 60_000) this.tasks.delete(id);
      }
    }
    this.sendRipe();
    this.schedule();
    this.emit();
  }

  /* ── Each block: submit what's ready, re-plan the workers ─────────── */

  private tick() {
    // The day turns with the chain's clock and no event says so: moles and badgers fall asleep, their
    // draw goes, and a new step opens. Once a block is past a deadline, what hung on it is read again.
    let turned = false;
    for (const r of this.book.values()) if (r.view && 'deadline' in r.view && live.chainTime >= r.view.deadline * 1000) { r.stale = true; turned = true; }
    if (turned) void empire.refresh();
    this.discover();
  }

  private sendRipe() {
    if (!leader.isLeader || !this.settings.autoSubmit) return;
    for (const t of this.tasks.values()) {
      if (this.ripe(t)) { this.submit(t); continue; }
      // refused: keep asking until the job is read from a later block
      const r = t.refusedAt != null && t.status !== 'done' && t.status !== 'submitting' ? this.book.get(bookKey(t)) : undefined;
      if (r?.view && r.view.height <= t.refusedAt!) r.stale = true;
    }
  }
  /** Whether the proof in hand can go into the next block. */
  private ripe(t: PowTask): boolean {
    if ((t.status !== 'idle' && t.status !== 'hashing') || !t.best || t.waits) return false;
    if (t.best.score > this.limitNow(t)) return false;
    if (t.deadline && live.now() >= t.deadline * 1000) return false;
    if (t.holdUntil && live.height < t.holdUntil) return false;
    return t.refusedAt == null || (this.book.get(bookKey(t))?.view?.height ?? 0) > t.refusedAt;
  }

  submit(t: PowTask) {
    if (!t.best || !wallet.account(t.account)) return;
    const value: Record<string, unknown> = t.kind === 'raid'
      ? { fleetId: t.objectId, proof: t.best.hash, nonce: t.best.nonce }
      : { structId: t.objectId, proof: t.best.hash, nonce: t.best.nonce };
    try {
      // one attempt: a refused proof goes again from here, against a fresh reading of its job
      const job = txq.enqueue({ typeUrl: `/structs.structs.${COMPLETES[t.kind]}`, value }, { account: t.account, playerId: t.playerId, source: 'pow', label: t.label, front: true, maxAttempts: 1 });
      t.jobId = job.id;
      t.status = 'submitting';
      this.release(t.id);
    } catch (e) {
      t.error = (e as Error).message;
    }
    this.emit();
  }

  /** Point the worker pool at the most promising tasks. */
  private schedule() {
    // Only the signing tab hashes, and only while its vault is open: a locked vault grinds nothing.
    const active = this.settings.enabled && leader.isLeader;
    const gpuOn = active && this.settings.engine !== 'cpu';
    if (gpuOn) this.openGpu();
    const g = gpuOn ? this.gpuHasher : null;
    const want = active && !(g && this.settings.engine === 'gpu') ? this.settings.threads : 0;
    const height = live.height;
    const candidates = [...this.tasks.values()]
      .filter((t) => (t.status === 'idle' || t.status === 'hashing') && height > 0)
      .filter((t) => wallet.account(t.account))
      .filter((t) => !this.enough(t))
      .map((t) => ({ t, req: this.bitsNow(t, height) }))
      .filter(({ req }) => req <= START_BITS)
      // a raid is a race against its owner: first. Then whatever is nearest done.
      .sort((a, b) => Number(b.t.kind === 'raid') - Number(a.t.kind === 'raid') || a.req - b.req || a.t.createdAt - b.t.createdAt);
    // Fewer hands than tasks: a raid keeps its place, the rest take turns every 20 s, so a forge never
    // starves behind a dig (or the other way round).
    if (candidates.length > Math.max(1, this.settings.threads)) {
      const close = candidates.filter((c) => c.t.kind === 'raid');
      const rest = candidates.filter((c) => !close.includes(c));
      const turn = rest.length ? Math.floor(Date.now() / 20_000) % rest.length : 0;
      candidates.splice(0, candidates.length, ...close, ...rest.slice(turn), ...rest.slice(0, turn));
    }
    // The GPU takes the hardest task it can expect to crack within a minute (else the first),
    // leaving the CPU threads the rest; with a single task they share it.
    let gpuTask: string | null = null;
    if (g && candidates.length) {
      const reach = Math.log2(Math.max(1e6, g.rate || 5e8) * 60);
      gpuTask = (candidates.filter((c) => c.req <= reach).pop() ?? candidates[0]).t.id;
      if (candidates.length > 1) candidates.splice(candidates.findIndex((c) => c.t.id === gpuTask), 1);
    }
    if (g) {
      if (gpuTask) { const t = this.tasks.get(gpuTask)!; g.run(t.id, t.challenge, t.best?.score ?? FIRST_BOUND); } else g.stop();
      this.gpu.task = g.task;
    } else if (this.gpuHasher) { this.gpuHasher.stop(); this.gpu.task = null; this.gpu.rate = 0; }
    // Spread threads: each candidate gets ⌊want/n⌋, the closest get the remainder.
    const plan = new Map<string, number>();
    if (candidates.length && want) {
      const n = Math.min(candidates.length, want);
      for (let i = 0; i < want; i++) { const id = candidates[i % n].t.id; plan.set(id, (plan.get(id) || 0) + 1); }
    }
    // Grow or shrink the pool.
    while (this.workers.length < want) this.workers.push({ w: this.spawn(), task: null });
    while (this.workers.length > want) this.workers.pop()!.w.terminate();
    // Keep workers already on a planned task; reassign the rest.
    const have = new Map<string, number>();
    for (const x of this.workers) if (x.task && plan.has(x.task) && (have.get(x.task) || 0) < plan.get(x.task)!) have.set(x.task, (have.get(x.task) || 0) + 1); else if (x.task) { x.w.postMessage({ type: 'stop' }); x.task = null; }
    for (const x of this.workers) {
      if (x.task) continue;
      const next = [...plan].find(([id, k]) => (have.get(id) || 0) < k);
      if (!next) break;
      const t = this.tasks.get(next[0])!;
      have.set(t.id, (have.get(t.id) || 0) + 1);
      x.task = t.id;
      x.w.postMessage({ type: 'start', taskId: t.id, challenge: t.challenge, hi: Math.floor(Math.random() * 2 ** 32), lo: 0, below: halves(t.best?.score ?? FIRST_BOUND) });
    }
    for (const t of this.tasks.values()) {
      t.workers = this.workers.filter((x) => x.task === t.id).length;
      const busy = t.workers > 0 || this.gpu.task === t.id;
      if (t.status === 'idle' && busy) t.status = 'hashing';
      if (t.status === 'hashing' && !busy) t.status = 'idle';
    }
  }

  private release(id: string) {
    for (const x of this.workers) if (x.task === id) { x.w.postMessage({ type: 'stop' }); x.task = null; }
    if (this.gpuHasher && this.gpu.task === id) { this.gpuHasher.stop(); this.gpu.task = null; this.gpu.rate = 0; }
  }

  /** Bring up the GPU lane once; without WebGPU this quietly leaves the CPU pool in charge. */
  private openGpu() {
    if (this.gpuHasher || this.gpuOpening || this.gpu.error) return;
    this.gpuOpening = true;
    void GpuHasher.open().then((g) => {
      this.gpuOpening = false;
      if (!g) { this.gpu.error = 'WebGPU unavailable'; this.emit(); return; }
      this.gpuHasher = g;
      Object.assign(this.gpu, { available: true, adapter: g.adapter });
      g.onProgress = (taskId, n, ms) => {
        this.gpu.rate = g.rate;
        this.progress(taskId, n);
        const t = this.tasks.get(taskId);
        if (t && !t.workers) t.rate = n / (ms / 1000);   // with CPU threads too, their reports add the GPU's rate
        this.emit();
      };
      g.onFound = (f) => {
        const t = this.tasks.get(f.taskId);
        if (!t) return;
        this.found(t, f.nonce, f.hash);
      };
      g.onFail = (why) => {
        this.gpuHasher = null;
        Object.assign(this.gpu, { available: false, rate: 0, task: null, error: why });
        this.schedule();
        this.emit();
      };
      this.schedule();
      this.emit();
    });
  }

  private progress(taskId: string, n: number) {
    const t = this.tasks.get(taskId);
    if (t) t.hashes += n;
    this.totalHashes += n;
    this.rateWindow.push({ t: performance.now(), n });
  }

  private found(t: PowTask, nonce: string, hash: string) {
    const score = scoreOf(hash);
    if (t.best && score >= t.best.score) return;
    t.best = { score, nonce, hash };
    if (t.status !== 'submitting' && this.enough(t)) {
      // it will do: keep it through a reload, send it if it can go now, and move the hands on
      remember(t.challenge, nonce);
      this.release(t.id);
      this.sendRipe();
      this.schedule();
    }
    this.emit();
  }

  private spawn(): Worker {
    const w = new Worker(new URL('./hash.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent) => {
      const m = e.data as { type: string; taskId: string; nonce?: string; hash?: string; hashes?: number; ms?: number };
      const t = this.tasks.get(m.taskId);
      if (!t) return;
      if (m.type === 'progress') {
        this.progress(t.id, m.hashes!);
        const r = m.hashes! / (m.ms! / 1000) * t.workers + (this.gpu.task === t.id ? this.gpu.rate : 0);
        t.rate = t.rate ? t.rate * 0.8 + r * 0.2 : r;
        this.emit();
      } else if (m.type === 'found') this.found(t, m.nonce!, m.hash!);
    };
    w.onerror = (e) => { console.error('[pow] worker', e.message); };
    return w;
  }

  private sampleRate() {
    const now = performance.now();
    this.rateWindow = this.rateWindow.filter((x) => now - x.t < 4000);
    const n = this.rateWindow.reduce((s, x) => s + x.n, 0);
    this.rate = this.rateWindow.length ? n / 4 : 0;
  }
}

/** Diggers and forgers: they come awake for one step of work a day. */
export const isRig = (s: OwnedStruct) => !!s.type && ((!!s.type.planetaryMining && s.type.planetaryMining !== 'noPlanetaryMining') || (!!s.type.planetaryRefinery && s.type.planetaryRefinery !== 'noPlanetaryRefinery'));

const bookKey = (t: PowTask) => `${t.kind === 'mine' || t.kind === 'refine' ? 'rig' : t.kind}:${t.objectId}`;

/** A completion for this job already in the queue. */
function sending(t: PowTask): TxJob | undefined {
  return txq.active.find((j) => j.msgs.some((m) => m.typeUrl.endsWith(COMPLETES[t.kind]) && (m.value.structId ?? m.value.fleetId) === t.objectId));
}

/* Proofs good enough to send, by challenge, so one waiting out a blockade survives a reload. The hash is
 * worked out again when recalled: only a nonce that still proves its challenge comes back. */
function recall(challenge: string): PowTask['best'] {
  try {
    const nonce = (JSON.parse(localStorage.getItem(PROOFS) || '{}') as Record<string, string>)[challenge];
    if (!nonce) return null;
    const hash = proofFor(challenge, BigInt(nonce));
    return { score: scoreOf(hash), nonce, hash };
  } catch { return null; }
}
function remember(challenge: string, nonce: string) {
  try {
    const all = Object.entries(JSON.parse(localStorage.getItem(PROOFS) || '{}') as Record<string, string>).filter(([c]) => c !== challenge);
    localStorage.setItem(PROOFS, JSON.stringify(Object.fromEntries([...all.slice(-23), [challenge, nonce]])));
  } catch { /* this visit only */ }
}

export const pow = new PowEngine();
