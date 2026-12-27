/** Lantern Night is local. There is no clock, wallet, reward or postcard input. */
import { homeKey } from './home';

const stops = ['delivery', 'flowers', 'lunch', 'rush', 'mole'] as const;
export type StopId = typeof stops[number];
export type Lantern = { shape: number; color: number; mark: number };
export type Festival = { invited: StopId[]; lantern: Lantern; stars: number[] };

const scope = (player?: string | null) => 'furrency.lantern.v1.' + homeKey(player) + '.';
const pending = new Map<string, Map<string, string>>();
const seen = new Map<string, string>();
const listeners = new Set<(key: string) => void>();
export const sessionFestival = (player?: string | null) => pending.has(scope(player));

// Invitations are permanent, as is each earned tier in a practice chapter.
// Separate slots keep even interleaved writes from erasing another tab's win.
// A single starter record carries all guest progress across the first handoff.
function slots(key: string) {
  const edits = pending.get(key);
  let blocked = false;
  const get = (name: string) => {
    const slot = key + name;
    // Keep the last readable progress visible if access is revoked mid-game.
    if (!blocked) {
      try {
        const text = localStorage.getItem(slot);
        if (text === null) seen.delete(slot);
        else seen.set(slot, text);
      } catch { blocked = true; }
    }
    if (name === 'starter' && seen.has(slot)) return seen.get(slot)!;
    return edits?.get(name) ?? seen.get(slot) ?? null;
  };
  const starter = get('starter');
  let seed: Record<string, unknown> = {};
  if (starter) {
    try {
      const parsed = JSON.parse(starter);
      if (parsed && typeof parsed === 'object') seed = parsed;
    } catch { /* The other slots are still readable. */ }
  }
  const data: Record<string, string> = {};
  function take(name: string, allowed: RegExp) {
    const fresh = get(name), old = seed[name];
    if (fresh && allowed.test(fresh)) data[name] = fresh;
    else if (typeof old === 'string' && allowed.test(old)) data[name] = old;
  }
  take('design', /^[0-2][0-5][0-4]$/);
  for (const id of stops) take(id, /^[1-5]$/);
  // Objective bits for a single winning run: win, unhurt, within par.
  // A 2-star result without a breakdown is recorded as unknown (0).
  for (let i = 0; i < 3; i++) {
    take(i + '.1', /^1$/);
    take(i + '.2', /^[035]$/);
    take(i + '.3', /^7$/);
  }
  return { data, exists: starter !== null || Object.keys(data).length > 0 };
}

function write(key: string, edit?: [string, string]) {
  const edits = pending.get(key) ?? new Map<string, string>();
  if (edit) edits.set(...edit);
  if (!edits.size) return;
  pending.set(key, edits);
  for (const [slot, text] of edits) {
    try {
      // If reads are blocked, leave unknown saves alone. Retrying the
      // handoff must never replace an existing Paw's starter record.
      const previous = localStorage.getItem(key + slot);
      if (slot !== 'starter' || previous === null) {
        localStorage.setItem(key + slot, text);
        seen.set(key + slot, text);
      }
      edits.delete(slot);
    }
    catch { /* Retry this scope's unsaved changes on the next edit. */ }
  }
  if (!edits.size) pending.delete(key);
  for (const notify of [...listeners]) {
    try { notify(key); } catch { /* A view cannot interrupt a saved game. */ }
  }
}

function best(data: Record<string, string>, chapter: number) {
  return [3, 2, 1].find(n => data[chapter + '.' + n] !== undefined) ?? 0;
}

export function readFestival(player?: string | null): Festival {
  const { data } = slots(scope(player));
  const [shape, color, mark] = (data.design ?? '000').split('').map(Number);
  return {
    invited: stops.filter(id => data[id]).sort((a, b) => +data[a] - +data[b]),
    lantern: { shape, color, mark },
    stars: [0, 1, 2].map(i => best(data, i)),
  };
}

export function isInvited(id: StopId, player?: string | null): boolean {
  return stops.includes(id) && readFestival(player).invited.includes(id);
}

export function invite(id: StopId, player?: string | null): boolean {
  if (!stops.includes(id)) return false;
  const key = scope(player), invited = readFestival(player).invited;
  write(key, invited.includes(id) ? undefined : [id, String(invited.length + 1)]);
  return true;
}

const choice = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max;
export function saveLantern(lantern: Lantern, player?: string | null): boolean {
  if (!lantern || !choice(lantern.shape, 2) || !choice(lantern.color, 5) || !choice(lantern.mark, 4)) return false;
  write(scope(player), ['design', '' + lantern.shape + lantern.color + lantern.mark]);
  return true;
}

/** Chapters are zero-based. Always keep objectives from one real run together. */
export function bestGoals(chapter: number, player?: string | null): number {
  if (!choice(chapter, 2)) return 0;
  const { data } = slots(scope(player));
  return Number(data[chapter + '.' + best(data, chapter)] ?? 0);
}

export function saveStars(chapter: number, stars: number, player?: string | null, mask?: number): boolean {
  if (!choice(chapter, 2) || !choice(stars, 3)) return false;
  const goals = mask ?? [0, 1, 0, 7][stars];
  if (![[0], [1], [0, 3, 5], [7]][stars].includes(goals)) return false;
  const key = scope(player), { data } = slots(key);
  const slot = chapter + '.' + stars;
  const better = stars > best(data, chapter) || (data[slot] === '0' && goals !== 0);
  write(key, better ? [slot, String(goals)] : undefined);
  return true;
}

export function welcomeFestival(player: string): void {
  if (homeKey(player) === 'guest') return;
  const key = scope(player);
  if (slots(key).exists) return;
  const guest = slots(scope());
  if (guest.exists) write(key, ['starter', JSON.stringify(guest.data)]);
}

export function watchFestival(player: string | null | undefined, changed: () => void): () => void {
  const key = scope(player);
  const notify = (owner: string) => { if (key === owner) changed(); };
  const storage = (event: StorageEvent) => {
    if (event.key !== null && !event.key.startsWith(key)) return;
    try { if (event.storageArea && event.storageArea !== localStorage) return; }
    catch { return; }
    changed();
  };
  listeners.add(notify);
  if (typeof window !== 'undefined') window.addEventListener('storage', storage);
  return () => {
    listeners.delete(notify);
    if (typeof window !== 'undefined') window.removeEventListener('storage', storage);
  };
}
