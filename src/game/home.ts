/** A pocket of purely local play. No address, signing data, balance or network order belongs here. */
export function homeKey(playerId?: string | null) {
  return playerId && /^1-\d{1,18}$/.test(playerId) ? playerId : 'guest';
}

export const KIN = [8, 5, 1, 3, 9, 11, 2, 4, 6, 7, 10, 12, 13, 14, 15] as const;
export const NOOK_NAMES = ['Cloudberry Loft', 'Whisker Heights', 'Foxglove Hollow', 'Moonbeam Roost', 'Tumbletuft Inn', 'The Purring Pines', 'Badger Breakroom', 'Ferret HQ'] as const;
export const RUGS = ['Sea glass', 'Rose jam', 'Honeycomb', 'Night bloom', 'Bare floor'] as const;
export const LIGHTS = ['Sunny', 'Dusk', 'Moonlit'] as const;
export const PROPS = ['Daisies', 'Mushrooms', 'Lantern', 'Pillow', 'Fern', 'Books', 'Teapot', 'Crystals', 'Yarn', 'Fish bowl', 'Cupcake', 'Guitar', 'Rainbow', 'Snow globe', 'Pumpkin', 'Shooting star'] as const;
export const MAX_PROPS = 12;
export type Prop = { kind: number; x: number; y: number; flip: boolean; size: number };
export interface Room {
  title: number;
  companion: number;
  rug: number;
  light: number;
  items: Prop[];
}
export interface Home extends Room {
  /** Friendships are cosmetic and never decay. */
  hearts: number[];
  ribbons: number[];
  pastimes: number;
  record: number;
  stamps: string[];
  /** The first game together and who unwrapped each keepsake. */
  firstToss?: { kin: number; score: number };
  hosts: Record<string,number>;
}
export function newHome(): Home {
  return {
    title: 0, companion: 8, rug: 0, light: 0,
    items: [[4, 13, 66], [2, 86, 66], [5, 12, 84], [0, 84, 88]].map(([kind, x, y]) => ({ kind, x, y, flip: false, size: 1 })),
    hearts: Array(16).fill(0), ribbons: [], pastimes: 0, record: 0, stamps: [], hosts: {}, firstToss: undefined,
  };
}

const valid = (v: unknown, high: number, low = 0): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= low && v <= high;
const int = (v: unknown, max: number) => valid(v, max) ? v : 0;
function readProp(item: Prop | null): Prop | null {
  if (!item || !valid(item.kind, PROPS.length - 1) || !valid(item.size, 2) ||
    !valid(item.x, 92, 8) || !valid(item.y, 94, 52) || typeof item.flip !== 'boolean') return null;
  const { kind, size, x, y, flip } = item;
  return { kind, size, x, y, flip };
}

// Postcards must be completely valid. Never try to repair an incoming link.
export function roomFrom(v: unknown): Room | null {
  if (!v || typeof v !== 'object') return null;
  const a = v as Room;
  if (!valid(a.title, NOOK_NAMES.length - 1) || !valid(a.companion, 15, 1) ||
    !valid(a.light, LIGHTS.length - 1) || !valid(a.rug, RUGS.length - 1) ||
    !Array.isArray(a.items) || a.items.length > MAX_PROPS) return null;
  const items: Prop[] = [];
  for (const item of a.items) {
    const prop = readProp(item);
    if (!prop) return null;
    items.push(prop);
  }
  return { title: a.title, companion: a.companion, light: a.light, rug: a.rug, items };
}
export function normalizeHome(value: unknown): Home {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return newHome();
  const raw = value as Home;
  // A corrupt local decoration or setting must not cost the guest their
  // friendships, comic book or other keepsakes. Keep a deliberate empty room.
  const items: Prop[] = [];
  if (Array.isArray(raw.items)) {
    for (const item of raw.items) {
      const prop = readProp(item);
      if (prop) items.push(prop);
      if (items.length === MAX_PROPS) break;
    }
  }
  return {
    title: int(raw.title, NOOK_NAMES.length - 1), rug: int(raw.rug, RUGS.length - 1),
    light: int(raw.light, LIGHTS.length - 1), companion: valid(raw.companion, 15, 1) ? raw.companion : 8,
    items: items.length || (Array.isArray(raw.items) && raw.items.length === 0) ? items : newHome().items,
    ribbons: Array.isArray(raw.ribbons) ? [...new Set(raw.ribbons.filter(id => valid(id, 15, 1)))] : [],
    hearts: Array.from({ length: 16 }, (_, i) => Array.isArray(raw.hearts) ? int(raw.hearts[i], 9999) : 0),
    pastimes: int(raw.pastimes, 99999), record: int(raw.record, 15),
    firstToss: valid(raw.firstToss?.kin, 15, 1) && valid(raw.firstToss?.score, 15)
      ? { kin: raw.firstToss.kin, score: raw.firstToss.score } : undefined,
    hosts: Object.fromEntries(seasons.filter(f => valid(raw.hosts?.[f.id], 15, 1)).map(f => [f.id,raw.hosts[f.id]])),
    stamps: Array.isArray(raw.stamps) ? [...new Set(raw.stamps.filter(k => seasons.some(s => s.id === k)))] : [],
  };
}

const storeKey = (playerId?: string | null) => 'furrency.nook.v1.' + homeKey(playerId);
// Keep edit history out of room snapshots, postcards and JSON. A tab can
// save before the browser delivers another tab's storage event.
const basedOn = new WeakMap<Home, { key: string; before: Home }>();
const memory = new Map<string, { saved: Home; edited: Home }>();
export const homeSessionOnly = (playerId?:string|null) => memory.has(storeKey(playerId));
const welcomes = new Set<(key: string) => void>();

function sameProp(a: Prop, b: Prop) {
  return a.kind === b.kind && a.x === b.x && a.y === b.y && a.size === b.size && a.flip === b.flip;
}

// Decorations have no public ids. Match unchanged props first so removing
// one flower doesn't inadvertently move a second flower to its old spot.
function matchItems(before: Prop[], items: Prop[]) {
  const added = new Set(items);
  const matched = before.map(old => {
    const item = items.find(item => added.has(item) && sameProp(item, old));
    if (item) added.delete(item);
    return item;
  });
  before.forEach((old, i) => {
    if (matched[i]) return;
    const item = [...added].find(p => p.kind === old.kind);
    if (item) { matched[i] = item; added.delete(item); }
  });
  return { matched, added };
}

function mergeItems(before: Prop[], edited: Prop[], latest: Prop[]): Prop[] {
  const unchanged = (items: Prop[]) => items.length === before.length && items.every((p, i) => sameProp(p, before[i]));
  if (unchanged(edited)) return latest;
  if (unchanged(latest)) return edited;
  const local = matchItems(before, edited), other = matchItems(before, latest);
  const result: Prop[] = [];
  before.forEach((old, i) => {
    const here = local.matched[i], there = other.matched[i];
    if (!here || !there) return; // a deletion wins over an in-flight drag
    const moved = here.x !== old.x || here.y !== old.y;
    result.push({
      kind: old.kind, x: moved ? here.x : there.x, y: moved ? here.y : there.y,
      size: here.size !== old.size ? here.size : there.size,
      flip: here.flip !== old.flip ? here.flip : there.flip,
    });
  });
  result.push(...other.added);
  for (const item of local.added) {
    if (result.length === MAX_PROPS) break;
    if ([...other.added].some(p => sameProp(p, item))) continue;
    // Two tabs can pick the same empty spot. Keep both in reach.
    if (result.some(p => p.x === item.x && p.y === item.y)) {
      const { x, y } = place(item.kind, result);
      result.push({ ...item, x, y });
    } else result.push(item);
  }
  return result;
}

/** Rebase only this tab's edits. Hearts and completed games are increments,
 * the best score never drops and the first saved comic keeps its original cast. */
function mergeHome(before: Home, edited: Home, latest: Home): Home {
  const result: Home = {
    ...latest,
    items: mergeItems(before.items, edited.items, latest.items),
    hearts: latest.hearts.map((n, i) => Math.min(9999, n + Math.max(0, edited.hearts[i] - before.hearts[i]))),
    pastimes: Math.min(99999, latest.pastimes + Math.max(0, edited.pastimes - before.pastimes)),
    record: Math.max(latest.record, edited.record),
    ribbons: [...new Set([...latest.ribbons, ...edited.ribbons])],
    firstToss: latest.firstToss ?? edited.firstToss,
    stamps: [...new Set([...latest.stamps, ...edited.stamps])].slice(0, 60),
    hosts: { ...edited.hosts, ...latest.hosts },
  };
  for (const field of ['title', 'companion', 'rug', 'light'] as const) {
    if (edited[field] !== before[field]) result[field] = edited[field];
  }
  return result;
}

function load(key: string, fallback?: Home) {
  const pending = memory.get(key);
  let raw: string | null = null;
  let readable = false;
  let saved = newHome();
  try {
    raw = localStorage.getItem(key);
    readable = true;
    if (raw) saved = normalizeHome(JSON.parse(raw));
  } catch { saved = pending?.saved ?? fallback ?? saved; }
  const latest = pending ? mergeHome(pending.saved, pending.edited, saved) : saved;
  return { exists: raw !== null || !!pending, readable, latest, saved };
}

export function readHome(playerId?: string | null): Home {
  const key = storeKey(playerId);
  const before = load(key).latest;
  const home = normalizeHome(before);
  basedOn.set(home, { key, before });
  return home;
}

/** Keep the scene's existing object and rebase it on a new read, e.g. on
 * switching chief or accepting an update from another tab. */
export function replaceHome(home: Home, next: Home) {
  const base = basedOn.get(next);
  if (base) basedOn.set(home, base);
  else basedOn.delete(home);
  Object.assign(home, normalizeHome(next));
}

export function saveHome(home: Home, playerId?: string | null) {
  const key = storeKey(playerId), base = basedOn.get(home);
  if (base && base.key !== key) return false;
  const { latest, saved, readable } = load(key, base?.before);
  const edited = normalizeHome(home);
  const next = base ? mergeHome(base.before, edited, latest) : edited;
  basedOn.set(home, { key, before: next });
  Object.assign(home, normalizeHome(next));
  // Never replace a room we could not read. Keep this tab's edits until
  // a later successful save can merge them with the existing room.
  if (readable) {
    try { localStorage.setItem(key, JSON.stringify(next)); memory.delete(key); return true; }
    catch { /* Storage quota may be full. */ }
  }
  memory.set(key, { saved, edited: next });
  return false;
}

/** Subscribe after an initial read. Re-read instead of trusting an event's
 * possibly stale payload. Ordinary saves already update their caller in place. */
export function watchHome(playerId: string | null | undefined, f: (home: Home) => void) {
  const key = storeKey(playerId);
  const welcome = (changed: string) => { if (key === changed) f(readHome(playerId)); };
  const storage = (e: StorageEvent) => {
    if (e.key !== null && e.key !== key) return;
    try { if (e.storageArea && e.storageArea !== localStorage) return; }
    catch { return; }
    if (e.key === null || e.newValue === null) memory.delete(key);
    f(readHome(playerId));
  };
  welcomes.add(welcome);
  if (typeof window !== 'undefined') window.addEventListener('storage', storage);
  return () => {
    welcomes.delete(welcome);
    if (typeof window !== 'undefined') window.removeEventListener('storage', storage);
  };
}

/** On the first successful signup carry the visitor's decor to this device's new Chief only. */
export function welcomeHome(playerId: string) {
  if (homeKey(playerId) === 'guest') return;
  const key = storeKey(playerId);
  if (load(key).exists) return;
  const guest = load(storeKey());
  if (!guest.exists) return;
  saveHome(normalizeHome(guest.latest), playerId);
  // The new chief may have been announced to mounted screens just before
  // this handoff. Browsers only dispatch 'storage' to other documents.
  for (const notify of welcomes) {
    try { notify(key); } catch { /* A view can never interfere with signup. */ }
  }
}

export type Festival = { id: string; name: string; gift: number; line: string };
export const seasons: readonly Festival[] = [
  { id: 'nap', name: 'The Long Nap', gift: 3, line: 'The official pillow inspection is underway.' },
  { id: 'poems', name: 'Rhino’s Love Letters', gift: 0, line: 'Roses are red. My rhymes are classified.' },
  { id: 'sprout', name: 'First Sprouts', gift: 4, line: 'One tiny fern for the first breath of spring.' },
  { id: 'incident', name: 'The Ferret Incident', gift: 9, line: 'We found the fish. Still looking for the pond.' },
  { id: 'bloom', name: 'Boar in Bloom', gift: 0, line: 'Every flower deserves a bodyguard.' },
  { id: 'pride', name: 'Pride of the Pack', gift: 12, line: 'Every color. Every coat. Everyone belongs.' },
  { id: 'break', name: 'Badger’s Day Off', gift: 6, line: 'No overtime. Just one more cup.' },
  { id: 'sky', name: 'Starfall', gift: 15, line: 'Catch a falling star before it catches you.' },
  { id: 'shedding', name: 'The Great Shedding', gift: 8, line: 'We have enough fluff to knit another moon.' },
  { id: 'spooks', name: 'Moonlit Mischief', gift: 14, line: 'The pumpkin winked first.' },
  { id: 'tales', name: 'Tales by Lamplight', gift: 2, line: 'One more chapter before bed.' },
  { id: 'molemas', name: 'Molemas', gift: 13, line: 'A parcel from the tunnels. No return address.' },
];
export const festival = (date = new Date()): Festival => seasons[date.getUTCMonth()] || seasons[0];

export function giveHeart(h: Home, amount = 1) {
  const id = h.companion;
  h.hearts[id] = Math.min(9999, h.hearts[id] + amount);
}
export const bondName = (n: number) => n >= 50 ? 'Soulmates' : n >= 20 ? 'Best buds' : n >= 7 ? 'Sidekicks' : n ? 'Pals' : 'Just met';
/** Keep newcomers on the floor or the sill, out of the way of the two faces. */
export function place(kind: number, items: readonly Prop[]): Prop {
  const spots = [[23,91],[76,93],[50,93],[86,79],[15,76],[36,94],[63,94],
    [9,61],[90,61],[22,65],[79,65],[91,93],[9,93]];
  let x = 50, y = 94, space = -1;
  for (const [px,py] of spots) {
    const distance = Math.min(13, ...items.map(p => Math.hypot(px-p.x, (py-p.y)*.78) - p.size*1.4));
    if (distance > space) { space = distance; x = px; y = py; }
  }
  return { kind, x, y, size:1, flip:false };
}
export function shift(prop: Prop, x: number, y: number) {
  if (Number.isFinite(x) && Number.isFinite(y)) {
    prop.x = Math.round(Math.min(92, Math.max(8, x)));
    prop.y = Math.round(Math.min(94, Math.max(52, y)));
  }
}
