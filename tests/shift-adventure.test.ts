import assert from 'node:assert/strict';
import { DAY, creditedToday, layRail, letters, mailDay, mailRoute, trace, validTrack } from '../src/game/shift-adventure';
import { punchGold, punchMail, readMail, saveTrack, sessionMail, shelfOf } from '../src/game/shift-shelf';
import type { Shift } from '../src/game/shift';

const today=20_810, deadline=(today+1)*DAY;
assert.equal(mailDay(deadline*1000-1),today);
assert.equal(mailDay(deadline*1000),today+1);
for(const time of [NaN,Infinity,-1,0]) assert.equal(mailDay(time),0);

const recipients=new Set();
const seenRoutes=new Set<string>();
let max=0;
for(let day=today;day<today+3653;day++) {
  const r=mailRoute(day);
  assert.deepEqual(mailRoute(day),r);
  if(day<today+7)recipients.add(letters[r.post].kin);
  seenRoutes.add(r.start.join());
  assert.equal(r.path[0]%4,0);
  assert.equal(r.path.at(-1)!%4,3);
  assert.equal(new Set(r.path).size,r.path.length);
  assert(validTrack(r,r.start) && validTrack(r,r.solved));
  assert(!trace(r,r.start).delivered);
  assert.deepEqual(trace(r,r.solved),{lit:r.path,delivered:true});
  let t=r.start;
  for(let i=0;i<12;i++) {
    const next=layRail(r,t,i);
    assert(validTrack(r,next));
    assert.notEqual(next[i],t[i]);
  }
  for(let i=0;i<12 && !trace(r,t).delivered;i++) {
    t=layRail(r,t);
    max=Math.max(max,i+1);
  }
  assert(trace(r,t).delivered);
  assert.equal(layRail(r,t,0),t);
}
assert.equal(recipients.size,7);
assert(seenRoutes.size>3500);
console.log('Sky Mail · ten years of solvable starts, distinct weekly recipients, up to '+max+' hints');

const r=mailRoute(today);
for(const bad of [null,[],Array(12),'3131',r.solved.slice(1),r.solved.map(()=>7),r.solved.map(()=>5)])
  assert.equal(validTrack(r,bad),false);
const player='1-11',other='1-22',planet='2-11';
const valid:Shift={playerId:player,planetId:planet,structId:'5-14',kind:'mine',height:123,
  done:1,required:3,state:'credited',credited:true,next:null,deadline,restarted:false,receipt:null};
const sessions=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:(key:string)=>sessions.get(key),setItem:(key:string,val:string)=>sessions.set(key,val),
}});
assert(!punchMail(player,planet,today,[valid]),'a step alone is not a delivery');
assert.equal(sessions.size,0);
saveTrack(player,r,r.solved);
assert.notDeepEqual(readMail(other,r).track,r.solved);
for(const invalid of [
  {...valid,playerId:other},{...valid,planetId:'2-22'},{...valid,deadline:deadline-DAY},
  {...valid,deadline:deadline+DAY},{...valid,credited:false},
  ...(['ready','active','stale','offline','missing','blocked'] as const).map(state=>({...valid,state})),
]) {
  assert(!creditedToday(player,planet,today,[invalid]));
  assert(!punchMail(player,planet,today,[invalid]));
}
assert(!punchMail(player,planet,today,[]));
assert(punchMail(player,planet,today,[valid]));
assert(!punchMail(player,planet,today,[valid]),'only one punch per day');
assert(!punchMail(other,planet,today,[valid]));
assert.equal(readMail(player,r).tickets[r.post],today);
assert(!creditedToday(player,planet,today,[]),'a souvenir cannot replace a fresh live reading');
assert(!trace(mailRoute(today+1),readMail(player,mailRoute(today+1)).track).delivered);
for(let d=1;d<8;d++) {
  const next=mailRoute(today+d);
  saveTrack(player,next,next.solved);
  assert(punchMail(player,planet,today+d,[{...valid,kind:'refine',deadline:deadline+d*DAY}]));
}
const complete=readMail(player,mailRoute(today+7));
assert.equal(complete.tickets.filter(Boolean).length,7);
assert.equal(complete.tickets[r.post],today+7);
assert(!punchGold(other,today,0));
assert(punchGold(player,today+7,123));
assert(!punchGold(player,today+7,123));
assert(!punchGold(player,today+7,789));
assert.equal(readMail(player,mailRoute(today+8)).gold,123);
assert(!readMail(other,r).gold);
assert(!punchGold('',today,123));
assert.equal(sessions.size,1);
assert.deepEqual(shelfOf(r,{tickets:[today+7,-1,0,Infinity,NaN],gold:-1}),shelfOf(r));
sessions.set([...sessions.keys()][0],'{');
assert.deepEqual(readMail(player,r),shelfOf(r));
Object.defineProperty(globalThis,'localStorage',{configurable:true,get:()=>{throw Error('denied');}});
saveTrack(other,r,r.solved);
assert(punchMail(other,planet,today,[{...valid,playerId:other}]));
assert(sessionMail(other));
assert.equal(readMail(other,r).tickets[r.post],today);
assert.notEqual(readMail(player,r).tickets[r.post],today);
console.log('Sky Mail · real-day stamps, two Chiefs, rollover, paid souvenir, bad saves and temporary mode passed');
