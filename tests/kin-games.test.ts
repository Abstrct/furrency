import assert from 'node:assert/strict';
import { kinGames } from '../src/game/kin-games/catalogue';
import { keepPoem, readPoem, verses } from '../src/game/kin-games/poem';
import { gameDay, recordBook } from '../src/game/kin-games/records';
import { dropRecord } from '../src/game/star-drop';

const saved=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:(key:string)=>saved.get(key)??null,
  setItem:(key:string,value:string)=>saved.set(key,value),
}});
const paw='1-101',other='1-102',poet='5-201';
const activities=Object.keys(kinGames).map(Number);
assert.deepEqual(activities,[2,4,6,7,9,10,11,14,15]);
assert.equal(new Set(activities.map(i=>kinGames[i]!.title)).size,9);
const draft=readPoem(paw,poet);
assert.equal(draft.length,4);
for(const a of verses[0].words)for(const b of verses[1].words){
  keepPoem(paw,poet,[a,b]);
  assert.deepEqual(readPoem(paw,poet),[verses[0].first,verses[0].second+a+'.',verses[1].first,verses[1].second+b+'.']);
}
keepPoem(paw,poet,['ink']);
assert.equal(readPoem(paw,poet)[3],'I wrote this poem with berry drink.');
assert.deepEqual(readPoem(paw,'5-202'),draft);
assert.deepEqual(readPoem(other,poet),draft);
saved.set('furrency.poem.v1.'+other+'.'+poet,'21');
assert.equal(readPoem(other,poet)[3],'I wrote this poem with a wink.');

saved.set('furrency.star-drop.v1.'+paw,JSON.stringify({day:100,today:400,best:550,attempts:2}));
for(const type of activities.filter(i=>i!==14)){
  const records=recordBook('kin-game.'+type);
  assert.equal(records.read(paw,100).attempts,0);
  assert.equal(records.finish(paw,100,0).record.attempts,1);
  assert.equal(records.finish(paw,100,type).record.today,type);
  assert.equal(records.finish(paw,100,0).record.best,type);
  assert.equal(records.read(other,100).best,0);
  assert.deepEqual(records.read(paw,101),{day:101,best:type,today:0,attempts:0});
  assert.throws(()=>records.finish(paw,101,NaN));
}
assert.equal(dropRecord(paw,100).best,550);
// A previous day's challenge can stay paused while a different tab finishes
// the new challenge. A late score counts toward the lifetime record only.
const rollover=recordBook('kin-game.7'),late='1-202',lateKey='furrency.kin-game.7.v1.'+late;
rollover.finish(late,100,25);
saved.set(lateKey,JSON.stringify({day:101,best:60,today:35,attempts:3}));
rollover.finish(late,100,70);
assert.deepEqual(rollover.read(late,101),{day:101,best:70,today:35,attempts:3});
assert.deepEqual(JSON.parse(saved.get(lateKey)!),rollover.read(late,101));
rollover.finish(late,100,10);
assert.deepEqual(rollover.finish(late,101,50).record,{day:101,best:70,today:50,attempts:4});
// A clock corrected back to UTC must not strand the following day's scores.
const today=gameDay();
saved.set(lateKey,JSON.stringify({day:today+30,best:80,today:65,attempts:4}));
assert.deepEqual(rollover.finish(late,today,35).record,{day:today,best:80,today:35,attempts:1});
// A late same-day write with the same count cannot lower a known best.
saved.set(lateKey,JSON.stringify({day:today,best:50,today:20,attempts:1}));
assert.deepEqual(rollover.read(late,today),{day:today,best:80,today:35,attempts:1});
Object.defineProperty(globalThis,'localStorage',{get(){throw Error('locked');}});
const letters=recordBook('kin-game.9');
assert.equal(letters.finish(paw,101,30).saved,false);
assert.equal(letters.read(paw,101).today,30);
keepPoem(other,poet,['light','ink']);
assert.equal(readPoem(other,poet)[1],'I guard your dreams with all my light.');
console.log('Kin games · nine activities, all rhyme pairs, separate records, existing Star Drop scores and blocked storage passed.');
