import type { PlayerState } from './empire';

export type Friend={id:string;type:number};
export interface Checkpoint {
  at:number; height:number; kin:Friend[]; ore:number; alpha:string|null;
}
export interface ReturnLetter {
  from:number; at:number; height:number; ore:number; alpha:string|null;
  arrived:Friend[]; missing:Friend[];
}
const count=(n:unknown):n is number=>Number.isSafeInteger(n) && Number(n)>=0;
const time=(n:unknown):n is number=>count(n) && n>0;
const amount=(s:unknown):s is string=>typeof s==='string' && /^-?\d{1,50}$/.test(s);
const validId=(s:unknown)=>typeof s==='string' && /^5-[1-9]\d{0,17}$/.test(s);
function friends(raw:unknown) {
  if(!Array.isArray(raw) || raw.length>100)return null;
  const people:Friend[]=[];
  const seen=new Set<string>();
  for(const f of raw){
    if(!validId(f?.id) || !time(f.type) || f.type>1000 || seen.has(f.id))return null;
    people.push({id:f.id,type:f.type});seen.add(f.id);
  }
  return people;
}

// A failed read of a fleet or a single occupied slot is not a loss.
export function checkpoint(p:PlayerState,at:number):Checkpoint|null {
  const {planet,fleet}=p;
  if(!p.planetId || !p.fleetId || planet?.Planet.id!==p.planetId || planet.Planet.owner!==p.playerId ||
     !fleet || fleet.id && fleet.id!==p.fleetId || fleet.owner && fleet.owner!==p.playerId ||
     !time(p.readHeight) || !time(p.readAt) || at-p.readAt>120000 || !count(p.ore))return null;
  for (const site of [planet.Planet,fleet]) {
    for (const slots of [site.land,site.air,site.space,site.water]) {
      if(slots?.some(id=>id && !p.structs.get(id)?.type))return null;
    }
  }
  if(fleet.commandStruct && !p.structs.get(fleet.commandStruct)?.type)return null;
  const living=[...p.structs.values()].filter(s=>s.built && !s.destroyed);
  const kin=friends(living.map(s=>({id:s.id,type:s.typeId})));
  if(!kin)return null;
  return {at,height:p.readHeight,kin,ore:p.ore,alpha:p.retained==null?null:(p.alpha+p.retained).toString()};
}

export function letterFrom(before:unknown,now:Checkpoint):ReturnLetter|null {
  const old=before as Partial<Checkpoint>|null;
  const was=friends(old?.kin);
  if(!old || !was || !time(old.at) || old.at>=now.at || !time(old.height) || old.height>now.height || !count(old.ore))return null;
  const diff=(a:Friend[],b:Friend[])=>a.filter(f=>!b.some(g=>g.id===f.id));
  const arrived=diff(now.kin,was),missing=diff(was,now.kin);
  const ore=now.ore-old.ore;
  const alpha=amount(now.alpha)&&amount(old.alpha)?(BigInt(now.alpha)-BigInt(old.alpha)).toString():null;
  if(now.at-old.at < 120_000 && (!arrived.length && !missing.length && !ore && (!alpha || alpha==='0')))return null;
  return {from:old.at,at:now.at,height:now.height,ore,alpha,arrived,missing};
}

const prefix='furrency.homecoming.v1.';
const session=new Map<string,unknown>();
function read(id:string,part:string):unknown {
  const key=prefix+part+'.'+id;
  if(session.has(key))return session.get(key);
  try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}
}
function save(id:string,part:string,x:unknown) {
  const key=prefix+part+'.'+id;
  try{localStorage.setItem(key,JSON.stringify(x));session.delete(key);}
  catch{session.set(key,x);}
}
export function readLetter(id:string) {
  const v=read(id,'mail') as Partial<ReturnLetter>|null;
  const arrived=friends(v?.arrived),missing=friends(v?.missing);
  if(!v || !arrived || !missing || !time(v.from) || !time(v.at) || v.from>=v.at ||
     !time(v.height) || !Number.isSafeInteger(v.ore) || !(v.alpha===null || amount(v.alpha)))return null;
  return {from:v.from,at:v.at,height:v.height,ore:v.ore!,alpha:v.alpha,arrived,missing};
}

export function hasNewMail(id:string) {
  const letter=readLetter(id);
  return !!letter && read(id,'opened')!==letter.at;
}
export function openMail(id:string,at:number) {
  if(readLetter(id)?.at===at)save(id,'opened',at);
}

export function saveVisit(id:string,now:Checkpoint,returning:boolean) {
  const before=read(id,'last') as Partial<Checkpoint>|null;
  if(before && time(before.at) && before.at>now.at)return null;
  const letter=returning?letterFrom(before,now):null;
  if(letter)save(id,'mail',letter);
  save(id,'last',now);
  return letter;
}


export type Keepsake=Friend & {height:number; lit:boolean};
export function lights(id:string):Keepsake[] {
  const rows=read(id,'lights');
  if(!Array.isArray(rows))return [];
  return rows.slice(0,24).filter(r=>validId(r?.id) && time(r.type) && r.type<=15 && time(r.height))
    .map(({id,type,height,lit})=>({id,type,height,lit:lit===true}));
}

/** Save only a confirmed fall belonging to this pack. A missing slot,
 * a release or a sale is never a reason to light a memorial. */
export function rememberFall(p:PlayerState,unit:string,height:number){
  const kin=p.structs.get(unit);
  if(!kin || !validId(unit) || !time(height) || kin.typeId>15)return false;
  const before=lights(p.playerId);
  if(before.some(r=>r.id===unit))return false;
  save(p.playerId,'lights',[{id:unit,type:kin.typeId,height,lit:false},...before].slice(0,24));
  return true;
}

export function lightStar(player:string,unit:string) {
  const rows=lights(player);
  const kin=rows.find(f=>f.id===unit);
  if(!kin || kin.lit)return false;
  kin.lit=true;
  save(player,'lights',rows);
  return true;
}
