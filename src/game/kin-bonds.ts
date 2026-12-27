/* All keepsakes belong to one Chief and one actual Kin. No guest namespace,
 * network calls or wallet data. Other screens only need kinName(). */
import { beastName } from '../lore';
import { kinLine, kinMemory, recallDeeds, type BondCue, type KinCue, type KinMemory } from './personality';

export const pins = [
  { label:'Bare', need:0, line:'Back to my natural fluff!' },
  { label:'Heart', need:1, line:'Now everyone knows who my favourite Chief is.' },
  { label:'Daisy', need:3, line:'I’m a whole flower bed on legs!' },
  { label:'Moon', need:7, line:'My own little night-light. I’ll sleep so well.' },
  { label:'Comet', need:12, line:'Make a wish! Quick, before I zoom away!' },
] as const;

export const distinctions = [
  { deed:'my first call', title:'Answered the call', mark:'call', tale:'I heard you calling. So I packed my best socks.' },
  { deed:'our last pounce', title:'Pounced', mark:'pounce', tale:'Did you see how long I stayed in the air?' },
  { deed:'guard duty', title:'Stood guard', mark:'guard', tale:'I stood so still a bird tried to nest on me.' },
  { deed:'our last leap', title:'Leapt zones', mark:'leap', tale:'I left my stomach back in the other zone.' },
  { deed:'going undercover', title:'Went undercover', mark:'hide', tale:'I went looking for myself. No luck.' },
  { deed:'our last dig', title:'Dug underground', mark:'dig', tale:'I heard something digging back. End of story.' },
  { deed:'our last forge', title:'Worked the forge', mark:'forge', tale:'That clang meant lunch. Union rules.' },
  { deed:'finding our Den', title:'Found our Den', mark:'den', tale:'Remember that first hill? I picked it for the sunrise.' },
  { deed:'leading our prowl', title:'Led the pack', mark:'prowl', tale:'I went first. You couldn’t see my knees wobbling.' },
  { deed:'bringing the pack home', title:'Led us home', mark:'king', tale:'I counted every tail twice. Then I remembered mine.' },
] as const;

export function deedStory(type:number, mark:typeof distinctions[number]) {
  if (mark.mark==='pounce') {
    if (type===1) return 'That roar was pure courage. Ignore the squeak.';
    if (type===5) return 'I was nowhere near that pounce, officer.';
    if (type===8) return 'I missed the daisies by a whisker!';
    if (type===9) return 'A pounce, a glance, a chance… Please forget that.';
  }
  return mark.tale;
}

export interface KinBond extends KinMemory {
  nickname: string;
  pin: number;
  // Latest confirmed height per kind of deed. Never imply a payout or a win.
  marks: number[];
}

const prefix = 'furrency.kin.v1.';
const keyOf = (player:string, id:string) => /^1-[1-9]\d{0,17}$/.test(player) && /^5-[1-9]\d{0,17}$/.test(id) ?
  prefix + player + '.' + id : '';
const session = new Map<string,KinBond>();
const cache = new Map<string,KinBond>();

/** Normalize ordinary names without silently truncating one or admitting
 * control, bidi, markup or invisible characters. Blank resets the name. */
export function tidyName(value: unknown) {
  if (typeof value !== 'string' || /\p{Default_Ignorable_Code_Point}/u.test(value) || /[^\p{L}\p{M}\p{Nd} ’'\-]/u.test(value)) return null;
  const name = value.normalize('NFC').trim().replace(/ +/g, ' ');
  if (!name) return '';
  return [...name].length <= 14 && /^[\p{L}\p{Nd}][\p{L}\p{M}\p{Nd} ’'\-]*$/u.test(name) ? name : null;
}

const validHeight = (height: unknown) => typeof height === 'number' && Number.isSafeInteger(height) && height > 0 ? height : 0;
export function unpackBond(data?:unknown): KinBond {
  const source = data as Partial<KinBond> | null, memory = kinMemory(data);
  memory.pet = Math.min(9999,memory.pet);
  memory.play = Math.min(9999,memory.play);
  const marks = distinctions.map(({deed},i) => Math.max(
    memory.deed === deed ? memory.height : 0,
    Array.isArray(source?.marks) ? validHeight(source.marks[i]) : 0));
  const pin = source?.pin;
  return { ...memory, marks, nickname:tidyName(source?.nickname) || '',
    pin:typeof pin==='number' && Number.isInteger(pin) && pins[pin]?.need <= memory.pet + memory.play ? pin : 0 };
}

function merge(earlier:KinBond, latest:KinBond) {
  if (earlier.height > latest.height) { latest.deed=earlier.deed; latest.height=earlier.height; }
  latest.pet=Math.max(earlier.pet,latest.pet);
  latest.play=Math.max(earlier.play,latest.play);
  latest.marks=latest.marks.map((n,i)=>Math.max(n,earlier.marks[i]));
  return latest;
}

function stored(key:string) {
  try {
    const value = localStorage.getItem(key) ?? localStorage.getItem('furrency.den.memory.v1.'+key.slice(prefix.length));
    if (value) return unpackBond(JSON.parse(value));
  } catch { return unpackBond(cache.get(key)); }
  return unpackBond();
}

function read(key:string, fresh=false) {
  if (!key) return unpackBond();
  const previous = cache.get(key);
  if (previous && !fresh) return previous;
  const disk = stored(key);
  const pending = session.get(key);
  const data = pending ? merge(disk,unpackBond(pending)) : previous ? merge(previous,disk) : disk;
  cache.set(key,data);
  return data;
}

export function readBond(player:string,id:string) {
  const b = read(keyOf(player,id));
  return {...b, marks:b.marks.slice()};
}

/** Pass the current owner only for private UI. Never use in shared art,
 * URLs, receipts or the public side of a match. */
export function kinName(playerId:string,id:string,typeId:number):string {
  return read(keyOf(playerId,id)).nickname || beastName(typeId);
}

export function temporaryBond(player:string,id:string) {
  const key = keyOf(player,id);
  return !key || session.has(key);
}

function write(key:string,b:KinBond) {
  cache.set(key,b);
  try {
    localStorage.setItem(key,JSON.stringify(b));
    session.delete(key);
  } catch { session.set(key,b); }
}

export function renameKin(player:string,id:string,value:string) {
  const key = keyOf(player,id), nickname = tidyName(value);
  if (!key || nickname===null) return false;
  write(key,{...read(key,true),nickname});
  return true;
}

export function dressKin(player:string,id:string,pin:number) {
  const key = keyOf(player,id);
  if (!key || !Number.isInteger(pin) || !pins[pin]) return false;
  const b=read(key,true);
  if (pins[pin].need > b.pet+b.play) return false;
  write(key,{...b,pin});
  return true;
}

export function careFor(player:string,id:string,cue:BondCue) {
  const key=keyOf(player,id);
  if (!key || (cue!=='pet' && cue!=='play')) return;
  const previous=read(key,true), b={...previous};
  b[cue]=Math.min(9999,b[cue]+1);
  // Start with a single heart. Any further choice, even Bare, is theirs.
  if (!previous.pet && !previous.play) b.pin=1;
  write(key,b);
  return readBond(player,id);
}

type Receipt = Parameters<typeof recallDeeds>[0] & {unknown?:unknown};

/** Reuse the actor checks in personality.ts. Record distinct confirmed
 * achievements even when a fresh read supplies them out of order. */
export function collectDeeds(player:string, jobs:readonly Receipt[], own:(id:string)=>boolean) {
  const changed = new Set<string>();
  const seen = new Map<string,KinBond>();
  for (const j of jobs) {
    if (j.unknown || j.status !== 'success' || j.playerId!==player || !validHeight(j.height) || !Array.isArray(j.msgs)) continue;
    for (const msg of j.msgs) {
      if (typeof msg?.typeUrl!=='string' || !msg.value) continue;
      const fact=kinMemory();
      const [id]=recallDeeds({...j,msgs:[msg]},player,actor => own(actor) ? fact : null);
      if (!id) continue;
      const key=keyOf(player,id), index=distinctions.findIndex(d=>d.deed===fact.deed);
      if (!key || index<0) continue;
      let b=seen.get(id);
      if (!b) { b=unpackBond(read(key,true)); seen.set(id,b); }
      if (b.marks[index]>=fact.height) continue;
      b.marks[index]=fact.height;
      if (b.height<fact.height) { b.height=fact.height; b.deed=fact.deed; }
      changed.add(id);
    }
  }
  for (const id of changed) write(keyOf(player,id),seen.get(id)!);
  return changed;
}

export function watchBonds(player:string, changed:(id:string)=>void) {
  const base=prefix+player+'.';
  const update=(e:StorageEvent)=>{
    if (e.key && !e.key.startsWith(base)) return;
    const id=e.key?.slice(base.length) || '';
    if (!id || keyOf(player,id)) changed(id);
  };
  window.addEventListener('storage', update);
  return ()=>window.removeEventListener('storage',update);
}

// Other private views also use kinName(). Drop stale snapshots outside the Den.
if (typeof window !== 'undefined') window.addEventListener('storage', e=>{
  if (e.key===null) cache.clear();
  else if (e.key.startsWith(prefix)) cache.delete(e.key);
});

const quirks = [
  ['STARGAZER','I counted every star. Then one winked.','Can we play on the moon next?','Just a little closer to the stars…'],
  ['COLLECTOR','I found you a really good pebble.','My pebble wants a turn, too.','Safe in my pocket. Right next to my pebble.'],
  ['SWEET TOOTH','I saved you half my cake. Minus a bite.','Is there a snack break at half time?','You smell a little like pancakes.'],
  ['DAYDREAMER','I was a cloud just now. A big puffy one.','Aim for the fluffy cloud!','I’m floating. Keep doing that.'],
  ['TINKERER','I made you a hat! It used to be a cup.','I gave that ball extra bounce. Look out!','Careful. That’s my thinking spot.'],
  ['GARDENER','There’s a tiny garden behind my ear.','Quick, catch it before it hits the roses!','That’s it. You found the four-leaf clover.'],
] as const;

/** Neighbouring Kin of the same species have different little habits. */
export function quirkOf(id:string) {
  let seed=0;
  for (const ch of id) seed=(seed*31+ch.charCodeAt(0))>>>0;
  return quirks[seed%quirks.length];
}
export function friendLine(id:string,type:number,cue:KinCue,count:number) {
  const i=cue==='greet'?1:cue==='play'?2:cue==='pet'?3:0;
  if (i && count%3===2) return quirkOf(id)[i];
  return kinLine(type,cue,count);
}
