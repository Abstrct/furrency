import assert from 'node:assert/strict';
import { dropRecord, finishDrop, land, padX, starRun, STEPS, tally } from '../src/game/star-drop.ts';

assert.deepEqual(starRun(100),starRun(100));
assert.notDeepEqual(starRun(100),starRun(101));
for(let day=1;day<400;day++) {
  const pads=starRun(day);
  assert.equal(pads.length,STEPS);
  for(const pad of pads) {
    assert.equal(land(padX(pad,0)),'miss');
    const center=(Math.PI/2-pad.offset)/pad.speed;
    assert(center>.25 && center<1);
    assert.equal(land(padX(pad,center)),'perfect');
    for(let t=0;t<5;t+=.05)assert(Math.abs(padX(pad,t)-200)<=132);
  }
}
assert.deepEqual([157,158,185,186,214,215,242,243].map(land),
  ['miss','good','good','perfect','perfect','good','good','miss']);
assert.deepEqual(tally(['good','perfect','miss','good','perfect']),{score:320,streak:2,caught:4});
const perfect=Array(STEPS).fill('perfect');
assert.equal(tally(perfect).score,600);
const data=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:(k:string)=>data.get(k)??'bad json',setItem:(k:string,v:string)=>data.set(k,v)
}});
assert.throws(()=>finishDrop('1-1',1,['miss']));
assert.equal(data.size,0);
assert.equal(finishDrop('1-1',1,perfect).saved,true);
assert.equal(finishDrop('1-1',1,Array(5).fill('miss')).record.today,600);
assert.equal(dropRecord('1-1',1).attempts,2);
assert.deepEqual(dropRecord('1-1',2),{day:2,today:0,attempts:0,best:600});
assert.equal(dropRecord('1-2',1).best,0);
// A five-catch round begun yesterday can improve the lifetime record but
// must not take a turn or set a target on the current cave.
finishDrop('1-3',102,Array(5).fill('good'));
finishDrop('1-3',101,perfect);
assert.deepEqual(dropRecord('1-3',102),{day:102,best:600,today:350,attempts:1});
Object.defineProperty(globalThis,'localStorage',{get(){throw new Error('blocked')}});
assert.equal(finishDrop('1-2',1,perfect).saved,false);
assert.equal(dropRecord('1-2',1).best,600);
console.log('Star Drop · daily layouts, accuracy, combos, records, Paw isolation and blocked storage passed');
