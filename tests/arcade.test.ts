import assert from 'node:assert/strict';
import { dailySeed, Cavern, replay, Lunch, FOOD } from '../src/game/arcade';
import { dailyBest, saveRun } from '../src/game/daily';
import { postcard, unpack } from '../src/game/postcards';
import { newHome } from '../src/game/home';
import { defaultChief } from '../src/game/chief';
import { standings } from '../src/game/daily';

assert.equal(dailySeed(new Date('1970-01-02T02:00:00Z')),1);
for (let seed=1; seed<800;seed++) {
  const run=new Cavern(seed);
  assert.deepEqual(run.rows,new Cavern(seed).rows);
  assert.equal(run.step(4),null);
  while (!run.ended) {
    const to = run.depth%4 === 3 ? run.rows[run.depth].findIndex((b,i)=>b==='air' && i>=2 && i<=4) : 3;
    assert(run.step(to-run.position));
  }
  assert(run.won);
  assert.equal(replay('mole.'+seed+'.'+run.path)?.points,run.points);
  assert.equal(run.step(0),null);
}
for (const bad of ['mole.2.D','mole.4.LLLL','mole.12344.X','mole.0.'+'D'.repeat(37),'mole.0.DD?']) assert.equal(replay(bad),null);
const stack=new Lunch();
for (let i=1;i<FOOD.length;i++) {
  stack.tick(Math.PI/2/(1.85+i*.15));
  assert(stack.drop());
  assert(!stack.drop());
  assert.equal(stack.tick(.2),null);
  assert.equal(stack.tick(.1),'perfect');
}
assert.equal(stack.points,1250);
assert.equal(stack.ended,true);
assert.equal(stack.drop(),false);
const bad=new Lunch();
for (let i=0;i<3;i++){ assert(bad.drop()); assert.equal(bad.tick(.3),'miss'); }
assert(bad.ended && !bad.finished);
console.log('arcade: 799 solvable caves, challenge replays, stack scoring and misses passed');

const store = new Map<string,string>();
Object.defineProperty(globalThis, 'localStorage', { configurable:true, value:{getItem:(k:string)=>store.get(k),setItem:(k:string,v:string)=>store.set(k,v)} });
const today = new Cavern(21000);
while(!today.ended)today.step(0);
saveRun(today, 21000);
const record = dailyBest(21000)!;
assert.equal(record.points, today.points);
assert(!dailyBest(21001));
const old = new Cavern(20999);
while (!old.ended) old.step(0);
saveRun(old,21000);
assert.equal(dailyBest(21000)!.seed,21000);
const card=postcard(newHome(),defaultChief,3,record.code);
assert.equal(unpack(card)?.run,record.code);
assert(!unpack(card+'~extra'));
assert(!unpack(card+'X'));
console.log('arcade: daily reset, personal ghost and postcard challenge passed');

const row = {look:'boar',name:'Pal',code:record.code};
const leaderboard = standings([row,row, {...row,look:'bear',code:'mole.20999.'+old.path}, {...row,look:'fox',code:'invalid'}],21000);
assert.deepEqual(leaderboard,[{name:'Pal',points:record.points,code:record.code}]);
assert.deepEqual(standings([row],21001),[]);
console.log('arcade: private daily board excludes duplicates, stale runs and invalid moves');
