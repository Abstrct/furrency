import assert from 'node:assert/strict';
import { AIR, BLOCKS, dailySeed, Cavern, inspectRun, replay, Lunch, FOOD } from '../src/game/arcade';
import { dailyBest, latestRun, saveRun, standings } from '../src/game/daily';
import { postcard, unpack } from '../src/game/postcards';
import { newHome } from '../src/game/home';
import { defaultChief } from '../src/game/chief';

assert.equal(dailySeed(new Date('1970-01-02T02:00:00Z')),1);
for (let seed=1; seed<800;seed++) {
  const run=new Cavern(seed);
  assert.deepEqual(run.rows,new Cavern(seed).rows);
  assert.equal(run.step(4),null);
  while (!run.ended) {
    const to = run.depth%4 === 3 ? run.rows[run.depth].findIndex((b,i)=>b==='air' && i>=2 && i<=4) : 3;
    const dig=run.preview(to-run.position)!;
    const before=run.points;
    assert(run.step(to-run.position));
    assert(!dig.endsRun);
    assert.equal(run.points-before,BLOCKS[dig.kind].points+dig.bonus);
    assert.equal(run.air,dig.air);
  }
  assert(run.won);
  assert.equal(replay('mole.'+seed+'.'+run.path)?.points,run.points);
  const review=inspectRun('mole.'+seed+'.'+run.path)!;
  assert.deepEqual(review.moves,run.moves);
  const {items,loot,bottom,reserve}=review.breakdown();
  assert.equal(loot+bottom+reserve,run.points);
  assert.equal(bottom,250);
  assert.equal(reserve,run.air*20);
  assert.equal(items.reduce((n,item)=>n+item.count,0),run.depth);
  assert.equal(run.step(0),null);
}
const legacy=inspectRun('mole.1.DDDDDDDDD')!;
assert.equal(legacy.points,130);
assert.deepEqual(legacy.breakdown(),{loot:130,bottom:0,reserve:0,items:[
  {kind:'clay',count:7,points:35},{kind:'ruby',count:1,points:65},{kind:'gold',count:1,points:30},
]});
assert.equal(legacy.moves.at(-1)?.endsRun,true);
assert.equal(legacy.preview(0),null);
const edge=new Cavern();
edge.rows[0][3]='air';
assert.equal(edge.preview(0)?.refill,0);
edge.air=AIR-1;
assert.equal(edge.preview(0)?.refill,1);
edge.position=0;
assert.equal(edge.preview(-1),null);
edge.position=3;
while(edge.depth<35){
  edge.rows[edge.depth][3]='air';
  edge.step(0);
}
edge.air=1;
edge.rows[35][3]='stone';
assert.equal(edge.preview(0)?.endsRun,false);
assert.equal(edge.preview(0)?.bonus,250);
edge.step(0);
assert(edge.won&&edge.air===0);
console.log('arcade: predicted air and points, old links, route details and final-step bonuses passed');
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
for (const secondLayer of [false,true]) {
  for(const returning of [false,true]) {
    for (const [offset,timing,missed,close] of [
      [.27,'early',true,true],[.06,'early',false,true],[0,'perfect',false,false],
      [-.11,'late',false,false],[-.24,'late',true,true],[-.285,'late',true,false],
    ] as const) {
      const lunch=new Lunch();
      if(secondLayer) {lunch.tick(Math.PI/4);lunch.drop();lunch.tick(.3);}
      const phase=Math.acos(offset/.285)+(returning?Math.PI:0);
      lunch.tick(phase/(1.85+lunch.layers.length*.15));
      assert(lunch.drop());
      lunch.tick(.3);
      // At the exact far end of a swing the direction has already changed.
      assert.equal(lunch.last?.timing,offset===-.285?'early':timing);
      assert.equal(lunch.last?.close,close);
      assert.equal(lunch.last?.missed,missed);
    }
  }
}
console.log('arcade: early/late guidance works on both swing directions and alternating layers');
console.log('arcade: 799 solvable caves, challenge replays, stack scoring and misses passed');

const store = new Map<string,string>();
Object.defineProperty(globalThis, 'localStorage', { configurable:true, value:{getItem:(k:string)=>store.get(k),setItem:(k:string,v:string)=>store.set(k,v)} });
const today = new Cavern(21000);
while(!today.ended)today.step(0);
saveRun(today, 21000);
const record = dailyBest(21000)!;
assert.equal(latestRun()?.code,record.code);
assert.equal(record.points, today.points);
assert(!dailyBest(21001));
const old = new Cavern(20999);
while (!old.ended) old.step(0);
saveRun(old,21000);
assert.equal(latestRun()?.seed,20999);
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

const stronger=new Cavern(21000);
while(!stronger.ended) {
  const to=stronger.depth%4===3?stronger.rows[stronger.depth].findIndex((b,i)=>b==='air'&&i>=2&&i<=4):3;
  stronger.step(to-stronger.position);
}
saveRun(stronger,21000);
saveRun(today,21000);
saveRun(new Cavern(21000),21000);
assert.equal(latestRun()?.code,record.code);
assert.equal(dailyBest(21000)?.points,stronger.points);
assert.equal(unpack(postcard(newHome(),defaultChief,3,latestRun()?.code))?.run,record.code);
store.set('furrency.daily.mole.v1.latest','mole.21000.D');
assert.equal(latestRun(),null);
Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('blocked');}});
saveRun(stronger,21000);
saveRun(today,21000);
assert.equal(latestRun()?.code,record.code);
assert.equal(dailyBest(21000)?.points,stronger.points);
console.log('arcade: latest lower score remains shareable and blocked storage falls back to memory');
