/** Local Cup storage shared by the title, first-Paw handoff and tournament.
 * Only the tournament evaluates the moves. A saved string is never proof of a win. */
import { homeKey } from './home';

export type Cup = { best: string[]; resume: { index: number; moves: string } | null };
const keyOf = (player?: string | null) => 'furrency.cup.v1.' + homeKey(player);
const pending = new Map<string, Cup[]>();
const seen = new Map<string, Cup[]>();
const listeners = new Set<(key: string) => void>();
export const sessionCup = (player?: string | null) => pending.has(keyOf(player));
export const cupIndex = (index: number) => Number.isInteger(index) && index >= 0 && index < 6;
export const cupMoves = (moves: unknown): moves is string => typeof moves === 'string' && /^[0-3]{0,8}$/.test(moves);

function decode(data: unknown): Cup {
  const raw = data as Partial<Cup> | null;
  const best = Array.from({ length: 6 }, (_, index) => {
    const moves = Array.isArray(raw?.best) && raw.best[index];
    return cupMoves(moves) ? moves : '';
  });
  const r = raw?.resume;
  const resume = r && cupIndex(r.index) && cupMoves(r.moves) ? { index:r.index, moves:r.moves } : null;
  return { best, resume };
}
const started = (entry: Cup) => !!entry.resume || entry.best.some(Boolean);

export function cupRecords(player?: string | null): Cup[] {
  const key = keyOf(player);
  let disk: Cup[];
  try {
    const text = localStorage.getItem(key);
    try {
      const raw = text && JSON.parse(text);
      // A transfer during a quota error can contain two competing records.
      // Keep both intact until the next tournament save compares the runs.
      disk = (Array.isArray(raw) ? raw.slice(0, 2) : [raw]).map(decode).filter(started);
    } catch { disk = []; }
    if (disk.length) seen.set(key, disk);
    else seen.delete(key);
  } catch { disk = seen.get(key) ?? []; }
  const edits = pending.get(key);
  return edits ? [...edits, ...disk] : disk;
}

export const hasCup = (player?: string | null) => cupRecords(player).length > 0;

export function storeCup(records: Cup[], player?: string | null) {
  const key = keyOf(player);
  try {
    localStorage.getItem(key); // Never overwrite a save we can't read.
    localStorage.setItem(key, JSON.stringify(records.length === 1 ? records[0] : records));
    seen.set(key, records);
    pending.delete(key);
  } catch { pending.set(key, records); }
  for (const f of [...listeners]) {
    try { f(key); } catch { /* UI changes do not interrupt the handoff. */ }
  }
}

export function welcomeCup(player: string) {
  if (homeKey(player) === 'guest' || hasCup(player)) return;
  const guest = cupRecords();
  if (guest.length) storeCup(guest, player);
}

export function watchCup(player: string | null | undefined, callback: () => void) {
  const key = keyOf(player);
  const local = (changed: string) => { if (key === changed) callback(); };
  const storage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== key) return;
    try { if (event.storageArea && event.storageArea !== localStorage) return; }
    catch { return; }
    callback();
  };
  listeners.add(local);
  if (typeof window !== 'undefined') window.addEventListener('storage', storage);
  return () => {
    listeners.delete(local);
    if (typeof window !== 'undefined') window.removeEventListener('storage', storage);
  };
}
