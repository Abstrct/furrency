import { strict as assert } from 'node:assert';
import badger from '../src/game/kin-games/badger';
import rhino from '../src/game/kin-games/rhino';
import { randomFor, type GameOptions, type Round } from '../src/game/kin-games/play';

const options=(day=100,reduced=false):GameOptions=>({
  random:randomFor(day,9), reduced, poem:['Moon','June','Tea','Me'], sound(){}, kin(){},
});
function advance(g:Round,secs:number,fps=60) {
  for(let i=0;i<Math.round(secs*fps);i++)g.tick(1/fps);
}
function holdFor(g:Round,secs:number,fps:number) {
  // Include the partial frame so every input lands at the same instant.
  for(let t=0;t<secs-1e-10;t+=1/fps)g.tick(Math.min(1/fps,secs-t));
}
const rates=[60,90,120,144,165,240];
function compact(g:Round) {
  assert(g.say.length<=65 && g.result.length<=38 && g.hint.length<=46);
  assert(g.buttons.length<=4 && g.buttons.every(b=>b.length<=(g.buttons.length===4?5:8)));
}

// Aiming the indicated heart, rather than guessing a hidden release time,
// must deliver every load in both directions at slow and fast frame rates.
function deliver(day:number,load:number,fps:number,reduced=false) {
  const g=rhino(options(day,reduced));
  const positions=[g.target];
  compact(g);
  for(let i=0;i<5;i++) {
    const from=g.x;
    if(i===0)g.pointer('down',{x:(load-.5)*400/3,y:280});
    else g.button(load-1,true);
    assert.equal(g.load,load);
    const key=g.direction===1?'ArrowRight':'ArrowLeft';
    if(i%2===1)g.pointer('down',{x:g.target,y:220});
    else g.key(key,true);
    for(let j=0;j<fps*4 && !g.ready;j++)g.tick(1/fps);
    assert(g.ready); compact(g);
    const predicted=g.stop;
    if(i%2===1)g.pointer('up',{x:from,y:220});
    else g.key(key,false);
    advance(g,1.5,fps);
    assert(Math.abs(g.x-predicted)<.001);
    assert.equal(g.score,(i+1)*[0,1,3,9][load]);
    assert.equal(g.sent,(i+1)*load);
    compact(g);
    if(i===0){
      assert.equal(g.stage,'poem');
      const t=g.left;
      advance(g,60,fps);
      assert.equal(g.left,t);
      assert(!g.done);
      g.key(' ',true);
    }
    assert.equal(g.stage,'pack');
    assert(g.x<200 ? g.target>200 : g.target<200);
    positions.push(g.target);
  }
  advance(g,41,fps);
  compact(g);
  assert(g.done);
  const score=g.score;
  g.button(1,true);g.key('ArrowRight',true); advance(g,5,fps);
  assert.equal(g.score,score);
  return positions;
}
for(let day=1;day<=24;day++) {
  const regular=deliver(day,1,60);
  assert.deepEqual(regular,deliver(day,2,120,true));
  assert.deepEqual(regular,deliver(day,3,90));
}
assert.notDeepEqual(deliver(10,1,60),deliver(11,1,60));

// Same load and hold duration, same heart position. A 3-pack held for
// 830 ms on this route used to make the green zone at 60 Hz but miss at 144 Hz.
for(const load of [1,2,3])for(const hold of [.09,.31,.83,.85,1.12]){
  let stop:number|undefined;
  for(const fps of rates){
    const g=rhino(options(1));
    g.button(load-1,true);g.key('ArrowRight',true);
    holdFor(g,hold,fps);
    g.key('ArrowRight',false);
    stop??=g.stop;
    assert(Math.abs(stop-g.stop)<1e-6,'Stopping heart drift at '+fps+' Hz');
    if(load===3 && (hold===.83 || hold===.85))assert.equal(g.ready,hold===.85);
  }
}
{
  const g=rhino(options());
  // The second thumb may already be steering when the bag finger lifts.
  g.pointer('down',{x:65,y:294});g.button(2,true);
  g.pointer('up',{x:65,y:294});
  assert.equal(g.drive,1);
  g.button(2,false);advance(g,.5);
  const start=g.x;
  for(const x of [33,340]){
    g.pointer('down',{x,y:29});g.pointer('up',{x,y:29});
    advance(g,.5);
  }
  assert.equal(g.x,start,'Scoreboard taps nudged the scooter');
  g.pointer('down',{x:60,y:250});
  g.key('ArrowRight',true);g.pointer('cancel',{x:60,y:250});
  assert.equal(g.drive,1);
  g.key('ArrowRight',false);assert.equal(g.drive,0);
}

// Even the smallest late-game green window admits a human reaction.
{
  const g=rhino(options(29));
  for(let leg=0;leg<11;leg++){
    g.button(2,true);
    g.button(g.direction===1?2:0,true);
    for(let f=0;f<180&&!g.ready;f++)g.tick(1/60);
    advance(g,.15);
    assert(g.ready);
    g.key(' ',true);
    advance(g,1.25);
    assert.equal(g.score,9*(leg+1));
    if(g.stage==='poem')g.key(' ',true);
  }
}

// Missing the box only drops one letter. Waiting at a curb must not keep
// charging the same mistake. A short correction rescues the remaining mail.
{
  const g=rhino(options());
  g.button(2,true);g.button(2,true);advance(g,6);g.button(2,false);
  assert.equal(g.score,0);assert.equal(g.load,2);
  assert.equal(g.x,365);assert(g.skid<=0);
  g.key('ArrowLeft',true);
  for(let i=0;i<150 && !g.ready;i++)g.tick(1/60);
  assert(g.ready);
  g.key(' ',true);
  advance(g,2);
  assert.equal(g.score,3);assert.equal(g.stage,'poem');
  g.button(0,true);
  assert.equal(g.stage,'pack');
}
{
  const g=rhino(options());
  g.key(' ',true);g.pointer('down',{x:375,y:250});
  advance(g,.25);g.pointer('cancel',{x:0,y:0});
  advance(g,2);
  assert.equal(g.drive,0);assert.equal(g.score,0);assert.equal(g.v,0);
  advance(g,39);assert(g.done);assert.equal(g.sent,0);
}
// Tap and release can both arrive between two animation frames. A quick
// nudge should move the cart in the requested direction on every surface.
for(let load=1;load<=3;load++){
  const g=rhino(options());
  g.button(load-1,true);
  const start=g.x;
  g.pointer('down',{x:138,y:272});g.pointer('up',{x:138,y:272});
  assert.equal(g.stop,start-8,'the left side always goes left');
  advance(g,.5);
  g.key('ArrowRight',true);g.key('ArrowRight',false);
  advance(g,.5);assert(Math.abs(g.x-start)<.001);
  g.button(2,true);g.button(2,false);advance(g,.5);
  assert(Math.abs(g.x-start-8)<.001);
}
// Late brake recovers a missed release without changing the normal coast.
{
  const g=rhino(options());
  g.button(2,true);g.key('ArrowRight',true);
  for(let f=0;f<150&&!g.tooFar;f++)g.tick(1/60);
  assert(g.tooFar);assert(!g.ready);
  g.key(' ',true);g.key('ArrowRight',false);
  assert(g.ready);
  const spot=g.stop;
  advance(g,1);
  assert.equal(g.score,9);
  assert(Math.abs(g.x-spot)<.001);
}

// The special never changes under a regular. Every day teaches the easy
// blends first, then adds longer ones and pays a memory bonus per cup.
function trolley(day:number, reduced=false){
  return badger({...options(day,reduced),random:randomFor(day,15)});
}
function shift(day:number,wait:boolean){
  const g=trolley(day,wait);
  const favorites=new Map<number,number[]>();
  let score=0,bonus=0;
  let reply='';
  const route:number[]=[];
  for(let n=0;n<14;n++){
    const v=g.visitor;
    assert.notEqual(v.kin,route.at(-1));
    route.push(v.kin);
    compact(g);
    assert.equal(g.mystery>0,favorites.has(v.kin));
    if(favorites.has(v.kin)){
      assert.deepEqual(v.order,favorites.get(v.kin));
      if(wait){
        advance(g,2);
        assert.equal(g.mystery,0);
      }else bonus++;
    }
    favorites.set(v.kin,v.order);
    assert(v.order.length<=4);
    if(n<5)assert.equal(v.order.length,2);
    for(const i of v.order) {
      assert(i>=0&&i<3);
      if(n%2)g.pointer('down',{x:(i+.5)*400/3,y:284});
      else g.button(i,true);
      compact(g);
      advance(g,.1);
    }
    score+=v.order.length;
    assert.equal(g.score,score+bonus*2);
    assert.equal(g.cups,n+1);assert.equal(g.remembered,bonus);
    if(g.bonus)reply=g.say;
    // Don't spill the next order if someone taps during a toast.
    g.button(0,true);
    assert.equal(g.spill,0);
    advance(g,.8);
    assert.equal(g.serving,0);
  }
  assert.equal(favorites.size,7);
  assert.equal(Math.max(...[...favorites.values()].map(row=>row.length)),4);
  assert(!g.done);
  advance(g,43);compact(g);
  assert(g.done);
  if(wait)assert.match(g.say,/\+2/);
  else assert.equal(g.say,reply,'The last remembered guest gets the final word');
  for(const i of g.visitor.order)g.button(i,true);
  assert.equal(g.cups,14);
  return route;
}
for(let day=0;day<24;day++)assert.deepEqual(shift(day,false),shift(day,true));
assert.notDeepEqual(shift(70,false),shift(71,false));
{
  const g=trolley(1);
  const pourKey=(i:number)=>{
    for(let n=0;g.selected!==i && n<3;n++)g.key('ArrowRight',true);
    assert.equal(g.selected,i);
    g.key(' ',true);g.key(' ',false);
  };
  g.pointer('down',{x:250,y:140});
  assert.equal(g.steps,0);
  pourKey(g.visitor.order[0]);
  assert.equal(g.steps,1);
  pourKey((g.visitor.order[1]+1)%3);
  assert(g.spill>0);assert.equal(g.steps,0);
  pourKey(g.visitor.order[0]);assert.equal(g.steps,1);assert.equal(g.spill,0);
  pourKey(g.visitor.order[1]);advance(g,1);
  for(const i of g.visitor.order)pourKey(i);
  advance(g,1);
  assert.equal(g.cups,2);assert.equal(g.score,4);
  assert(g.mystery>0);
  pourKey(g.visitor.order[0]);
  assert(g.bonus);
  pourKey((g.visitor.order[1]+1)%3);
  advance(g,.6);
  assert(!g.bonus);assert.equal(g.mystery,0);
  for(const i of g.visitor.order)pourKey(i);
  assert.equal(g.cups,3);assert.equal(g.score,6);assert.equal(g.remembered,0);
}
{
  const g=trolley(10);
  for(let i=0;i<2;i++){
    for(const pot of g.visitor.order)g.button(pot,true);
    advance(g,1);
  }
  assert(g.mystery>0);
  g.pointer('down',{x:200,y:85});
  assert.equal(g.selected,g.visitor.order[0]);
  assert.equal(g.mystery,0);assert.equal(g.steps,0);
  for(const pot of g.visitor.order)g.button(pot,true);
  assert.equal(g.selected,-1);
  assert.equal(g.score,6);assert.equal(g.remembered,0);
}
function returningGuest(fps:number) {
  const g=trolley(4);
  for(let cup=0;cup<2;cup++){
    for(const i of g.visitor.order)g.button(i,true);
    advance(g,.86,fps);
    assert.equal(g.serving,0);
  }
  assert.equal(g.score,4);
  assert.deepEqual(g.visitor.order,[1,0]);
  assert.equal(g.mystery,1.85);
  return g;
}
{
  const g=returningGuest(100);
  // A tap on the visible mint beside "?" cannot spend the memory bonus.
  g.pointer('down',{x:229,y:84});
  assert(g.mystery>0);assert.equal(g.selected,-1);assert.equal(g.steps,0);
  g.button(1,true);g.key('h',true);
  assert.equal(g.selected,0);
  g.key('Enter',true);
  assert.equal(g.score,8);assert.equal(g.remembered,1);
  assert(g.streams[1]>0&&g.streams[0]>0,'Both quick pours are visible');
  advance(g,.26,100);
  assert.deepEqual(g.streams,[0,0,0]);
}
for(const hint of ['h','H','?']){
  const g=returningGuest(100);
  g.key(hint,true);
  assert.equal(g.mystery,0);assert.equal(g.selected,1);assert.equal(g.steps,0);
  g.key('Enter',true);g.button(0,true);
  assert.equal(g.score,6);assert.equal(g.remembered,0);
}
for(const fps of [100,200])for(const early of [0,1]){
  const g=returningGuest(fps);
  advance(g,1.85-early/fps,fps);
  for(const i of g.visitor.order)g.button(i,true);
  assert.equal(g.remembered,early);
}
// The toast ends between animation frames. Time left in that frame
// belongs to the returning guest's recall clock.
for(const fps of rates)for(const early of [0,.001]){
  const g=trolley(4);
  for(let i=0;i<2;i++){
    for(const k of g.visitor.order)g.button(k,true);
    holdFor(g,i===0?1:.86+1.85-early,fps);
  }
  for(const k of g.visitor.order)g.button(k,true);
  assert.equal(g.remembered,early?1:0,'Recall deadline at '+fps+' Hz');
}
for(const fps of [60,90,120])for(const g of [rhino(options()),trolley(42)]) {
  advance(g,g.left,fps);
  assert(g.done); assert.equal(g.score,0);
}
console.log('Kin post and tea — daily routes, coasting, letter and spill recovery, recall and timing pass');
