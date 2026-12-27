/* Only the route in progress, dates of local stamps, and the height of the
 * first commemorated forge. No orders, Paw material, or player-written names. */
import { creditedToday, letters, mailRoute, trace, validTrack, type Route } from './shift-adventure';
import type { Shift } from './shift';

interface Shelf { day:number; track:number[]; tickets:number[]; gold:number }
type Stored = Partial<Shelf>;
const key = (id:string) => 'furrency.sky-mail.v1.'+id;
const memory = new Map<string,Shelf>();
const chief = (id:string) => /^1-[1-9]\d{0,17}$/.test(id);
const positive = (n: unknown): n is number => typeof n==='number' && Number.isSafeInteger(n) && n>0;

export function shelfOf(r:Route, raw?:Stored|null):Shelf {
  const tickets = letters.map((_,i)=>{
    const d = Array.isArray(raw?.tickets) ? raw.tickets[i] : null;
    return positive(d) && d<=r.day && d%letters.length===i ? d : 0;
  });
  const track = raw?.day===r.day && validTrack(r,raw.track) ? raw.track : r.start;
  return {day:r.day, track:track.slice(), tickets, gold:positive(raw?.gold) ? raw.gold : 0};
}
export function readMail(player:string, r:Route) {
  if (!chief(player)) return shelfOf(r);
  let data:Stored|undefined = memory.get(player);
  if (!data) {
    try { data=JSON.parse(localStorage.getItem(key(player))||'null'); } catch { /* unopened or unavailable */ }
  }
  return shelfOf(r,data);
}
export function sessionMail(player:string) { return memory.has(player); }

function save(player:string,s:Shelf) {
  if (!chief(player) || !positive(s.day)) return;
  try { localStorage.setItem(key(player),JSON.stringify(s)); memory.delete(player); }
  catch { memory.set(player,s); }
}
export function saveTrack(player:string, r:Route, track:number[]) {
  if (!validTrack(r,track)) return;
  const s=readMail(player,r);
  if (!trace(r,s.track).delivered) save(player,{...s,track:track.slice()});
}
export function punchMail(player:string, planet:string, day:number, shifts:readonly Shift[]) {
  if (!chief(player) || !positive(day) || !creditedToday(player,planet,day,shifts)) return false;
  const r=mailRoute(day), s=readMail(player,r);
  if (!trace(r,s.track).delivered || s.tickets[r.post]===day) return false;
  s.tickets[r.post]=day;
  save(player,s);
  return true;
}

/** The gold pass is a local souvenir. Never use it as proof of Alpha. */
export function punchGold(player:string,day:number,height:number) {
  if (!chief(player) || !positive(day) || !positive(height)) return false;
  const s=readMail(player,mailRoute(day));
  if (s.gold && s.gold<=height) return false;
  save(player,{...s,gold:height});
  return true;
}
export function watchMail(player:string,changed:()=>void) {
  const on=(e:StorageEvent)=>{ if(!e.key || e.key===key(player)) changed(); };
  window.addEventListener('storage',on);
  return ()=>window.removeEventListener('storage',on);
}
