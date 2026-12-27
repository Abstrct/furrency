import { choices, defaultChief, species, type ChiefLook } from './chief';
import { replay, RINKS, type Shot } from './curling';
import { iceShots, iceSlots, storeIce } from './icebox-storage';
export { carryIce, iceDraft, temporaryIce, watchIce } from './icebox-storage';

export type Skate = {index:number; shots:Shot[]; skaters:[ChiefLook] | [ChiefLook,ChiefLook]};
export type Draft = {index:number; shots:Shot[]; pass:boolean};
export type Icebox = {best:number[]; draft:Draft|null};

// s1 uses the roster and curated choices in their original order. Append
// new entries or version the dictionary before reordering either list.
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const roster=[...species.keys()];
const fields=['coat','pattern','ears','tail','horns','wings','eyes','pupil','outfit',
  'dye','hat','mood','pose','name','scene','rightEye','marking','tailDye'] as const;

function card(look:ChiefLook):string {
  if(!look || typeof look!=='object') return '';
  const id=roster.indexOf(look.species);
  if(id<0 || id>=4096) return '';
  let text=alphabet[Math.floor(id/64)]+alphabet[id%64];
  for(const field of fields) {
    const n=(choices[field] as readonly string[]).indexOf(look[field]);
    if(n<0 || n>=64) return '';
    text+=alphabet[n];
  }
  return text;
}

function fromCard(text:string):ChiefLook|null {
  const species=roster[alphabet.indexOf(text[0])*64+alphabet.indexOf(text[1])];
  if(!species) return null;
  const look={...defaultChief,species};
  for(const [i,field] of fields.entries()) {
    const value=choices[field][alphabet.indexOf(text[i+2])];
    if(value===undefined) return null;
    Object.assign(look,{[field]:value});
  }
  return look;
}

function pack(shots:Shot[]) {
  let text='';
  for(const {angle,power} of shots) text+=String((angle+75)*5+power-1).padStart(3,'0');
  return text;
}

/** Only the first skater is known for an opening invite. Subsequent handoffs
 * include both appearances. No serialized game state, names or profile IDs. */
export function iceLink(run:Skate):string {
  if(!run || !replay(run.index,run.shots) || !run.shots.length || !Array.isArray(run.skaters)) return '';
  const pair=run.shots.length>1;
  if(run.skaters.length!==(pair?2:1)) return '';
  const first=card(run.skaters[0]), second=run.skaters[1] && card(run.skaters[1]);
  if(!first || (pair && !second)) return '';
  return 's1.'+run.index+run.shots.length+'.'+first+'.'+(second?second+'.':'')+pack(run.shots);
}

export function openIce(token?:string):Skate|null {
  if(typeof token!=='string' || token.length>60) return null;
  const m=/^s1\.([0-5])([1-4])\.([\w-]{20})(?:\.([\w-]{20}))?\.(\d{3,12})$/.exec(token);
  if(!m) return null;
  const first=fromCard(m[3]), second=m[4] && fromCard(m[4]), shots=iceShots(m[5]);
  if(!first || !shots || shots.length!==+m[2] || (m[4] && !second)) return null;
  const run:Skate={index:+m[1],shots,skaters:second?[first,second]:[first]};
  return iceLink(run)===token ? run : null;
}

// Only replay proof of a clear earns a rating. A save notifies local views
// immediately. Reuse the same verified answer for unchanged throws instead
// of simulating all six rinks again on every subscriber's read.
const verified:{text:string; rating:number}[]=[];
function stars(index:number,text:string|undefined) {
  if(!text) return 0;
  if(verified[index]?.text===text) return verified[index].rating;
  const shots=iceShots(text);
  const rating=shots ? replay(index,shots)?.rating ?? 0 : 0;
  verified[index]={text,rating};
  return rating;
}
const validWin=(index:number,text:string)=>stars(index,text)>0;

export function readIce(player?:string|null):Icebox {
  const slots=iceSlots(player,validWin);
  const best=RINKS.map((_,index)=>stars(index,slots[index]));
  const raw=slots.draft, shots=raw && iceShots(raw.slice(2));
  if(shots) {
    const index=+raw[0], round=replay(index,shots);
    if(round && !round.ended) return {best,draft:{index,shots,pass:raw[1]==='1'}};
  }
  return {best,draft:null};
}

/** Only rounds started locally earn stars or replace a draft. */
export function saveIce(run:Draft,player?:string|null):Icebox {
  const box=readIce(player);
  if(!run || typeof run.pass!=='boolean' || 'skaters' in run) return box;
  const round=replay(run.index,run.shots);
  if(!round) return box;
  const text=pack(run.shots);
  const changes:Record<string,string>={draft:round.ended?'':String(run.index)+Number(run.pass)+text};
  if(round.rating>box.best[run.index]) changes[run.index]=text;
  storeIce(player,changes);
  return readIce(player);
}
