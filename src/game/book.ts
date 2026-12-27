/* The player’s own scrapbook. Nothing in a page is used for game state.
 * Keep public outcomes only, never addresses, messages, proofs or rival IDs. */
import { wallet } from '../wallet/wallet';
import { txq, type TxJob } from '../wallet/queue';
import { msgName } from '../wallet/encode';
import { creditOf } from '../pow/work';
import { raidResult } from './raid-result';
import { safeEach } from '../core/util';
import { rememberEncounters, theft, type Encounter } from './encounters';

export interface Memory {
  kind: 'den' | 'raid' | 'dig' | 'forge';
  height: number;
  seized: number;
  /** A Kin whose attack landed on this trip, if the receipt is still here. */
  kin?: number;
}
type Owner = { index: number; address: string; playerId?: string };
type Receipt = Pick<TxJob, 'account' | 'signer' | 'playerId' | 'status' | 'height' | 'msgs' | 'events'>;
type Row = Record<string, unknown>;
const record = (x: unknown): x is Row => !!x && typeof x === 'object' && !Array.isArray(x);
const detail = (x: unknown, key: string) => record(x) ? (key in x ? record(x[key]) ? x[key] : null : x) : null;
const player = (s: unknown): s is string => typeof s === 'string' && /^1-[1-9]\d*$/.test(s);
const objectId = (s: unknown): s is string => typeof s === 'string' && /^\d+-[1-9]\d*$/.test(s);
const positive = (x: unknown): x is number => typeof x === 'number' && Number.isSafeInteger(x) && x > 0;

function own(j: Receipt, a: Owner) {
  return j.status === 'success' && positive(j.height) && player(a.playerId) && j.playerId === a.playerId &&
    j.account === a.index && !!a.address && j.signer === a.address && Array.isArray(j.msgs) && j.msgs.length === 1 &&
    typeof j.msgs[0]?.typeUrl === 'string' && record(j.msgs[0].value) && j.msgs[0].value.creator === a.address;
}

// A narrator only gets credited for a pounce if we have both the departure
// and a matching attack on the victim. Queue order is not chronological.
function raidKin(history: readonly Receipt[], a: Owner, height: number, fleet: string, planet: string, victim: string) {
  if (!victim) return;
  let departure = 0, attack = 0, kin: number | undefined, destination: unknown;
  for (const j of history) {
    if (!own(j, a) || !j.height || j.height > height) continue;
    const m = j.msgs[0];
    if (msgName(m.typeUrl) === 'MsgFleetMove' && m.value.fleetId === fleet && j.height > departure) {
      departure = j.height;
      destination = m.value.destinationLocationId;
    }
    if (msgName(m.typeUrl) !== 'MsgStructAttack' || j.height < attack || !Array.isArray(j.events)) continue;
    for (const e of j.events) {
      if (e?.type !== 'EventAttack') continue;
      const d = detail(e.data, 'eventAttackDetail');
      if (!d || d.attackerPlayerId !== a.playerId || !Array.isArray(d.eventAttackShotDetail) ||
          !d.eventAttackShotDetail.some((s) => s?.targetPlayerId === victim)) continue;
      const type = Number(d.attackerStructTypeId);
      if (positive(type) && type <= 13) { kin = type; attack = j.height; }
    }
  }
  return departure && attack >= departure && (!planet || planet === destination) ? kin : undefined;
}

/** Only confirmed jobs for this account are eligible. A local guest, a
 * borrowed signer or an unrelated event on the live feed earns no issue. */
export function memoryOf(j: Receipt, a: Owner, history: readonly Receipt[] = []): Memory | null {
  if (!own(j, a) || !j.height || !j.playerId) return null;
  const height = j.height, playerId = j.playerId;
  const msg = j.msgs[0], name = msgName(msg.typeUrl);
  if (name === 'MsgPlanetExplore' && msg.value.playerId === playerId) return { kind: 'den', height, seized: 0 };
  if (!Array.isArray(j.events) || !j.events.every((e) => typeof e?.type === 'string')) return null;
  if (name === 'MsgStructOreMinerComplete' || name === 'MsgStructOreRefineryComplete') {
    const c = creditOf(j.events);
    if (!c?.paid || !positive(c.step) || c.step !== c.required) return null;
    return { kind: name === 'MsgStructOreMinerComplete' ? 'dig' : 'forge', height, seized: 0 };
  }
  const fleet = msg.value.fleetId;
  if (name !== 'MsgPlanetRaidComplete' || !objectId(fleet)) return null;
  let victim = '', planet = '';
  for (const e of j.events) {
    if (e.type === 'EventOreTheft') {
      const d = detail(e.data, 'eventOreTheftDetail');
      if (!d || d.thiefPlayerId !== playerId || !player(d.victimPlayerId) || (victim && victim !== d.victimPlayerId)) return null;
      victim = d.victimPlayerId;
    }
    if (e.type === 'EventRaid') {
      const d = detail(e.data, 'eventRaidDetail');
      if (!d || d.fleetId !== fleet || !objectId(d.planetId) || (planet && planet !== d.planetId) ||
        !['raidSuccessful', '3', 3].includes(d.status as string | number)) return null;
      planet = d.planetId;
    }
  }
  // A successful visit to an empty den may carry no theft event at all.
  if (!victim && !planet) return null;
  const result = victim ? raidResult(j.events, playerId, victim, fleet, planet) : { seized: 0 };
  if (!result) return null;
  const kin = raidKin(history, a, height, fleet, planet, victim);
  return { kind: 'raid', height, seized: result.seized, ...(kin ? { kin } : {}) };
}

/** The herald and scrapbook agree on what a confirmed trip actually earned.
 * A queue success with no matching receipt can arrive before the details. */
export function raidNotice(j:Receipt, owner:Owner|null) {
  const page=owner && memoryOf(j,owner);
  if (page?.kind!=='raid') return {text:'RAID UPDATED · CHECK PROWL',confirmed:false};
  const n=page.seized;
  return {text:n ? 'SNATCH! +'+n+(n===1?' SHARD':' SHARDS') : 'RAID WON · EMPTY DEN',confirmed:true};
}

/** Keep every raid and the first known receipt for each milestone. Replaying
 * an old queue or receiving the same settlement in another tab is harmless. */
export function mergeBook(entries: readonly unknown[]): Memory[] {
  const pages = new Map<string, Memory>();
  for (const entry of entries) {
    if (!record(entry) || !positive(entry.height)) continue;
    const { kind, height, seized, kin } = entry;
    if (kind === 'raid') {
      if (!(seized === 0 || positive(seized))) continue;
      const key = 'raid-' + height;
      const before = pages.get(key);
      const fighter = positive(kin) && kin <= 13 ? kin : before?.kin;
      pages.set(key, { kind, height, seized, ...(fighter ? { kin: fighter } : {}) });
    } else if (kind === 'dig' || kind === 'forge' || kind === 'den') {
      if ((pages.get(kind)?.height ?? Infinity) > height) pages.set(kind, { kind, height, seized: 0 });
    }
  }
  return [...pages.values()].sort((a, b) => b.height - a.height || a.kind.localeCompare(b.kind));
}

const prefix = 'furrency.book.v1.';
const cached = new Map<string, Memory[]>();
const listeners = new Set<() => void>();
const notify = () => safeEach(listeners, (f) => f());
export function onBookChange(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }

function saved(id: string): unknown[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(prefix + id) || '[]');
    if (Array.isArray(parsed)) return parsed;
  } catch { /* Private browsing or an unreadable entry. */ }
  return [];
}

export function readBook(playerId: string | null = wallet.active?.playerId ?? null): Memory[] {
  if (!player(playerId)) return [];
  let rows = cached.get(playerId);
  if (!rows) { rows = mergeBook(saved(playerId)); cached.set(playerId, rows); }
  return rows.slice();
}

function collect(jobs: readonly TxJob[]) {
  const accounts = wallet.accounts;
  for (const a of accounts) {
    const id = a.playerId;
    if (!player(id)) continue;
    const results:Encounter[]=[];
    const additions:Memory[]=[];
    for(const job of jobs) {
      const page=memoryOf(job,a,txq.jobs);
      if(!page)continue;
      additions.push(page);
      if(page.kind==='raid' && page.seized) {
        const loss=theft(job.events?.find(e=>e.type==='EventOreTheft')?.data);
        if(loss?.thief===id) results.push({rival:loss.victim,height:page.height,kind:'won',shards:page.seized});
      }
    }
    rememberEncounters(id,results);
    if (!additions.length) continue;
    const old = readBook(id);
    const rows = mergeBook([...old, ...saved(id), ...additions]);
    const json = JSON.stringify(rows);
    if (json === JSON.stringify(old)) continue;
    cached.set(id, rows);
    try { localStorage.setItem(prefix + id, json); } catch { /* The pages still work this visit. */ }
    notify();
  }
}

let started = false;
export function startBook(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  const catchUp = () => collect(txq.jobs);
  txq.onSettled((job) => { if (job.status === 'success') collect([job]); });
  wallet.onChange(catchUp);
  window.addEventListener('storage', (e) => {
    if (e.key === null) cached.clear();
    else if (e.key.startsWith(prefix)) cached.delete(e.key.slice(prefix.length));
    else return;
    notify();
  });
  catchUp();
}
