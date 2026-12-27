/** A private record for each Chief. No stored names, addresses, orders or
 * invitations. Rival IDs only open a new scout report, never a live order. */
import type { RaidEnding } from './raid-result';

export type Result = RaidEnding['kind'] | 'stolen' | 'held' | 'withdrew';
export interface Encounter { rival:string; height:number; kind:Result; shards:number }
const player=(x:unknown):x is string=>typeof x==='string' && /^1-[1-9]\d{0,17}$/.test(x);
const keyOf=(playerId:string)=>'furrency.encounters.v1.'+playerId;
const fallback=new Map<string,Encounter[]>();
const kinds:Result[]=['won','defeat','retreat','stolen','held','withdrew'];
const valid=(n:unknown):n is number=>typeof n==='number' && Number.isSafeInteger(n) && n>=0;

export function mergeEncounters(id:string,rows:readonly unknown[]):Encounter[] {
  if(!player(id))return [];
  const log=new Map<string,Encounter>();
  for(const row of rows) {
    if(!row || typeof row!=='object')continue;
    const {rival,height,kind,shards}=row as Encounter;
    if(!player(rival) || rival===id || !valid(height) || !height || !valid(shards) ||
      !kinds.includes(kind) || (kind==='stolen' ? !shards : kind!=='won' && shards!==0))continue;
    const key=[rival,height,kind].join('/');
    log.set(key,{rival,height,kind,shards});
  }
  return [...log.values()].sort((a,b)=>b.height-a.height).slice(0,60);
}

export function encounters(id:string):Encounter[] {
  if(!player(id)) return [];
  let saved:unknown;
  try {saved=JSON.parse(localStorage.getItem(keyOf(id))||'[]');} catch { /* session only */ }
  return mergeEncounters(id,[...Array.isArray(saved)?saved.slice(0,60):[],...fallback.get(id)??[]]);
}

export function rememberEncounters(id:string,rows:Encounter[]) {
  if(!player(id) || !rows.length)return;
  const before=encounters(id);
  const next=mergeEncounters(id,[...before,...rows]);
  const raw=JSON.stringify(next);
  if(raw===JSON.stringify(before))return;
  try {localStorage.setItem(keyOf(id),raw);fallback.delete(id);}
  catch {fallback.set(id,next);}
}

export function rememberTrip(id:string,rival:string,end:RaidEnding) {
  rememberEncounters(id,[{rival,height:end.height,kind:end.kind,shards:end.kind==='won'?end.seized:0}]);
}

type Fields=Record<string,unknown>;
const fields=(x:unknown):Fields=>x && typeof x==='object'?x as Fields:{};
export function theft(data:unknown) {
  const raw=fields(data), d='eventOreTheftDetail' in raw?fields(raw.eventOreTheftDetail):raw;
  const thief=d.thiefPlayerId, victim=d.victimPlayerId;
  const shards=typeof d.amount==='string' && /^\d+$/.test(d.amount)?Number(d.amount):d.amount;
  return player(thief) && player(victim) && thief!==victim && valid(shards) && shards
    ? {thief,victim,shards} : null;
}

/** A defender can win or watch a retreat even when no shards move.
 * Never derive a Chief from the numeric suffix of a fleet ID. */
export function defense(data:unknown,planet:string,fleet:string) {
  const raw=fields(data), d='eventRaidDetail' in raw?fields(raw.eventRaidDetail):raw;
  if(!planet || d.planetId!==planet || !fleet || d.fleetId!==fleet)return;
  switch(d.status) {
    case 'attackerDefeated':case 1:case '1':return 'held';
    case 'attackerRetreated':case 5:case '5':return 'withdrew';
    case 'initiated':case 0:case '0':return 'arrived';
  }
}

export function tally(rows:readonly Encounter[]) {
  let wins=0, losses=0, gained=0, taken=0;
  for(const e of rows){
    if(e.kind==='won' || e.kind==='held') { wins++;gained+=e.shards; }
    if(e.kind==='defeat' || e.kind==='stolen') { losses++;taken+=e.shards; }
  }
  return {wins,losses,gained,taken};
}
