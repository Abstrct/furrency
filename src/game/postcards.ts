/** A visit is a frozen, read-only postcard. Its fragment contains a closed vocabulary of art choices.
 * No remote assets, names typed by the player, account IDs, instructions or private game state. */
import { replay } from './arcade';
import { normalizeChief, publicLook, type ChiefLook } from './chief';
import { homeKey, roomFrom, type Room } from './home';

export const WISHES = ['Come visit!', 'I love your Nook!', 'Sending snacks!', 'See you at the arcade!', 'High paw!', 'Happy Molemas!'];
export interface Card { room: Room; look: ChiefLook; wish: number; run?: string }
function word(x: unknown) { return typeof x === 'number' && Number.isInteger(x); }
function encode(s: string) {
  const bytes = new TextEncoder().encode(s);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function postcard(room: Room, look: ChiefLook, wish = 0, run?: string): string {
  const v = roomFrom(room);
  if (!v) throw Error('Invalid room');
  const art = v.items.map(i => [i.kind, i.x, i.y, i.size, Number(i.flip)]);
  const code = encode(JSON.stringify([1, publicLook(look), v.title, v.companion, v.rug, v.light, art, wish]));
  return run && replay(run) ? code + '~' + run : code;
}
export function unpack(token: string): Card | null {
  if (typeof token !== 'string' || token.length > 2100) return null;
  const [code,run,...rest] = token.split('~');
  if (rest.length || (run !== undefined && !replay(run))) return null;
  if (!/^[\w-]{16,2048}$/.test(code)) return null;
  try {
    const raw = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(raw, c => c.charCodeAt(0))));
    if (!Array.isArray(data) || data.length !== 8 || data[0] !== 1 || !Array.isArray(data[6])) return null;
    const [, skin, title, companion, rug, light, art, wish] = data;
    if (!word(wish) || wish < 0 || wish >= WISHES.length || !skin || typeof skin !== 'object') return null;
    const items = art.map((tuple: unknown) => {
      if (!Array.isArray(tuple) || tuple.length !== 5 || ![0, 1].includes(tuple[4])) return null;
      const [kind, x, y, size, flip] = tuple;
      return { kind, x, y, size, flip: !!flip };
    });
    const room = roomFrom({ title, companion, rug, light, items });
    if (!room) return null;
    const look = normalizeChief(skin);
    // Round trip to drop foreign properties, disguised payloads and noncanonical links.
    if (postcard(room, look, wish) !== code) return null;
    return run ? { room, look, wish, run } : { room, look, wish };
  } catch { return null; }
}

const CAPACITY = 24;
export const shelfKey = (id?: string | null) => 'furrency.shelf.v1.' + homeKey(id);
interface Edits { before: string[]; after: string[] }
const unsaved = new Map<string, Edits>();
export const pinsSessionOnly = (id?: string | null) => unsaved.has(shelfKey(id));

function validPins(raw: string | null): string[] {
  if (!raw) return [];
  const cards = new Set<string>();
  try {
    const data: unknown = JSON.parse(raw);
    if (Array.isArray(data)) for (const code of data) {
      if (typeof code === 'string' && !cards.has(code) && unpack(code)) cards.add(code);
      if (cards.size === CAPACITY) break;
    }
  } catch { /* Ignore an unreadable shelf. */ }
  return [...cards];
}

function loadShelf(key: string) {
  const pending = unsaved.get(key);
  let raw: string | null;
  try { raw = localStorage.getItem(key); }
  catch { return { exists: !!pending, readable: false, before: pending?.before ?? [], cards: pending?.after ?? [] }; }
  const before = validPins(raw);
  let cards = before;
  if (pending) {
    // Keep edits made during a quota error alongside another tab's new pins.
    const removed = pending.before.filter(c => !pending.after.includes(c));
    // An unpin can shift every card up without promoting any of them.
    // Find just the prefix that was added or moved to the top.
    let prefix = pending.after.length, last = pending.before.length;
    while (prefix > 0) {
      const index = pending.before.indexOf(pending.after[prefix - 1]);
      if (index < 0 || index >= last) break;
      last = index;
      prefix--;
    }
    const pinned = pending.after.slice(0, prefix);
    cards = [...new Set([...pinned, ...before.filter(c => !removed.includes(c))])].slice(0, CAPACITY);
  }
  return { exists: raw !== null || !!pending, readable: true, before, cards };
}

function writeShelf(key: string, snapshot: ReturnType<typeof loadShelf>, cards: string[]) {
  if (snapshot.readable) {
    try { localStorage.setItem(key, JSON.stringify(cards)); unsaved.delete(key); return; }
    catch { /* Keep playing in this tab. */ }
  }
  unsaved.set(key, { before: snapshot.before, after: cards });
}

export function savedCards(id?: string | null): string[] {
  return loadShelf(shelfKey(id)).cards.slice();
}
export function starCard(code: string, id: string | null | undefined, keep: boolean) {
  if (!unpack(code)) return false;
  const key = shelfKey(id), snapshot = loadShelf(key);
  const list = snapshot.cards.filter(c => c !== code);
  if (keep && list.length >= CAPACITY) return false;
  if (keep) list.unshift(code);
  writeShelf(key, snapshot, list);
  return true;
}

/** A new Paw may bring the guest's pinned visits. An existing shelf always wins. */
export function welcomeCards(id: string) {
  if (homeKey(id) === 'guest') return;
  const key = shelfKey(id), snapshot = loadShelf(key);
  if (snapshot.exists) return;
  const cards = savedCards();
  if (cards.length) writeShelf(key, snapshot, cards);
}
