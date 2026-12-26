/** A visit is a frozen, read-only postcard. Its fragment contains a closed vocabulary of art choices.
 * No remote assets, names typed by the player, account IDs, instructions or private game state. */
import { replay } from './arcade';
import { normalizeChief, type ChiefLook } from './chief';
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
  const code = encode(JSON.stringify([1, normalizeChief(look), v.title, v.companion, v.rug, v.light, art, wish]));
  return run && replay(run) ? code + '~' + run : code;
}
export function unpack(token: string): Card | null {
  if (token.length > 2100) return null;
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

const shelf = (id?: string | null) => 'furrency.shelf.v1.' + homeKey(id);
export function savedCards(id?: string | null): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(shelf(id)) || '[]');
    return Array.isArray(v) ? v.slice(0, 24).filter(c => typeof c === 'string' && unpack(c)) : [];
  } catch { return []; }
}
export function starCard(code: string, id: string | null | undefined, keep: boolean) {
  if (!unpack(code)) return false;
  const list = savedCards(id).filter(c => c !== code);
  if (keep && list.length >= 24) return false;
  if (keep) list.unshift(code);
  try { localStorage.setItem(shelf(id), JSON.stringify(list)); return true; } catch { return false; }
}

/** A new Paw may bring the guest's pinned visits. An existing shelf always wins. */
export function welcomeCards(id: string) {
  if (homeKey(id) === 'guest') return;
  try {
    if (localStorage.getItem(shelf(id)) !== null) return;
    const cards = savedCards();
    if (cards.length) localStorage.setItem(shelf(id), JSON.stringify(cards));
  } catch { /* Optional local pins. */ }
}
