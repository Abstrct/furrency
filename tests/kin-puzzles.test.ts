import assert from 'node:assert/strict';
import { randomFor, type GameOptions, type Point, type Round } from '../src/game/kin-games/play.ts';
import hare, { circuits } from '../src/game/kin-games/hare.ts';
import owl, { aisle, libraries, seal, threatened } from '../src/game/kin-games/owl.ts';
import otter, { tidePools } from '../src/game/kin-games/otter.ts';

const options=(day:number,id:number,sounds:string[]=[]):GameOptions=>({
  random:randomFor(day,id),reduced:false,poem:[],kin:()=>{},sound:cue=>sounds.push(cue),
});
function check(g:Round){
  assert(Number.isSafeInteger(g.score)&&g.score>=0);
  assert(g.buttons.length<=4&&g.buttons.every(s=>s.length<=(g.buttons.length===4?5:8)));
  assert(g.say.length<=65&&g.hint.length<=46&&g.result.length<=38,g.say);
  if(g.done)assert(g.result.length);
}
function frames(g:Round,count:number){
  for(let i=0;i<count;i++)g.tick(1/60);
  check(g);
}
function frozen(g:Round){
  assert(g.done);
  const before=[g.score,g.say,g.result];
  g.button(0,true);g.pointer?.('down',{x:0,y:0});g.key?.(' ',true);frames(g,10);
  assert.deepEqual([g.score,g.say,g.result],before);
}
function near(i:number,w:number,n:number) {
  return [i-1,i-w,i+w,i+1].filter(j=>j>=0&&j<n&&Math.abs(i%w-j%w)<2);
}

// A simple path has no retraced ribbon. Verify that even the last bonus
// star is reachable before the lamp, on every sampled daily board.
const tile=(i:number)=>({x:50+i%6*60,y:89+Math.floor(i/6)*56});
function solveRibbon(b:string[]) {
  const route=[b.indexOf('S')];
  const find=(i:number,stars:number):boolean=>{
    if(b[i]==='G')return stars===3;
    for(const j of near(i,6,b.length))if(!route.includes(j)&&b[j]!=='~'){
      route.push(j);
      if(find(j,stars+Number(b[j]==='*')))return true;
      route.pop();
    }
    return false;
  };
  assert(find(route[0],0),'Unreachable stars: '+b.join(''));
  return route;
}
for(let day=1;day<=200;day++){
  const boards=circuits(randomFor(day,7));
  assert.deepEqual(circuits(randomFor(day,7)),boards);
  assert.equal(boards.length,5);
  for(const [n,b] of boards.entries()){
    assert.equal(b.filter(t=>t==='~').length,n+5);
    assert.equal(b.filter(t=>t==='*').length,3);
    solveRibbon(b);
  }
}
for(const play of ['drag','keys','buttons']){
  const g=hare(options(31,7));
  for(const b of circuits(randomFor(31,7))){
    const route=solveRibbon(b);
    if(play==='drag')g.pointer!('down',tile(route[0]));
    for(let i=1;i<route.length;i++){
      const d=[-1,-6,6,1].indexOf(route[i]-route[i-1]);
      assert(d>=0);
      if(play==='keys')g.key!(['ArrowLeft','ArrowUp','ArrowDown','ArrowRight'][d],true);
      else if(play==='buttons')g.button(d,true);
      else g.pointer!('move',tile(route[i]));
      frames(g,6);
    }
    if(play==='drag')g.pointer!('up',tile(route.at(-1)!));
    frames(g,50);
  }
  frozen(g);
  assert.equal(g.score,1000);
  assert.match(g.result,/5 lamps.*15 stars/);
}
{
  const sounds:string[]=[];
  const g=hare(options(4,7,sounds)), [b]=circuits(randomFor(4,7));
  const start=b.indexOf('S'),end=b.indexOf('G');
  g.pointer!('down',tile(start));
  g.pointer!('move',tile(b.indexOf('~')));
  assert(sounds.includes('miss'));
  g.pointer!('move',tile(end));
  assert.equal(g.score,0);
  frames(g,25);
  // A single swipe can skip dry tiles but never a collision.
  g.pointer!('down',tile(start));
  g.pointer!('move',tile(end));
  assert.equal(g.score,100);
  frames(g,3000);frozen(g);
  assert.equal(g.result,'1 lamp lit · 0 stars');
}
{
  const g=hare(options(21,7)), [b]=circuits(randomFor(21,7));
  const start=b.indexOf('S'),end=b.indexOf('G'),mid=start+2*Math.sign(end-start);
  const side=b[mid-12]==='*'?-12:12;
  g.pointer!('down',tile(start+side));
  g.pointer!('move',tile(mid+side));
  g.key!(' ',true);
  g.pointer!('move',tile(mid+side));
  g.pointer!('move',tile(mid));
  g.pointer!('up',tile(end));
  assert.equal(g.score,150,'Undo and reconnect cannot duplicate a star');
  assert.match(g.say,/1 star and a dry run/);
  frames(g,3000);
  assert.equal(g.result,'1 lamp lit · 1 star');
}
// A tap on the ribbon cuts back along the *laid* path. A straight line
// from 29 to 17 crosses puddle 23. The original bend via 28 and 22 does not.
{
  const cues:string[]=[],g=hare(options(1,7,cues));
  for(const i of [17,16,22,28,29,17]){
    g.pointer!('down',tile(i));g.pointer!('up',tile(i));
  }
  assert.match(g.say,/rewind/);
  assert.deepEqual(cues,[]);
  g.pointer!('down',tile(12));assert.equal(g.score,125);
}
{
  const cues:string[]=[],g=hare(options(1,7,cues));
  g.pointer!('down',tile(17));
  g.pointer!('move',{x:tile(23).x,y:tile(23).y-25});
  assert(!cues.length,'A graze on a corner is not a splash');
  g.pointer!('move',tile(29));
  assert.deepEqual(cues,['miss'],'A fast drag to a fresh tile cannot skip a puddle');
}
for(const mode of ['keys','buttons']){
  const cues:string[]=[],g=hare(options(1,7,cues));
  const input=(i:number,on:boolean)=>mode==='buttons'?g.button(i,on):
    g.key!(['ArrowLeft','ArrowUp','ArrowDown','ArrowRight'][i],on);
  const hold=(i:number,n:number)=>{input(i,true);frames(g,n);input(i,false);};
  hold(1,40); // 17 → 11 → 5. Stay on the border until release.
  hold(0,23); // 5 → 4 → 3. Release on the first star.
  frames(g,45);
  assert.deepEqual(cues,['zap']);
  hold(2,90); // 3 → 9 → 15. Stop before the water at 21.
  assert.match(g.say,/Puddle ahead/);
  assert(!cues.includes('miss'));
  hold(0,120); // Cross the lamp. The held direction must not restart.
  assert.equal(g.score,150);
  assert.match(g.say,/Another lamp/);
  assert(!cues.includes('miss'));
}
{
  const cues:string[]=[],g=hare(options(1,7,cues));
  g.pointer!('down',tile(5));g.pointer!('up',tile(3));
  g.key!(' ',true);frames(g,60);g.key!(' ',false);
  assert.match(g.say,/rewind/);
  g.key!('ArrowDown',true);frames(g,2);
  assert.deepEqual(cues,['zap','miss'],'A fresh press can still enter a puddle');
}
console.log('Ribbon Relay · 1,000 solved courses, drag, held directions, bent undo, puddle and timeout');

// Exhaust the legal decision tree, including turns that trap Owl. Verify
// moves against the visible frontier and calculate a winning input trace.
type Hall=ReturnType<typeof libraries>[number];
function solveHall(hall:Hall) {
  let best:number[]=[],highest=-1,fails=0;
  function visit(s:Hall,line:number[]){
    const path=aisle(s.tiles);
    if(!path.length){fails++;return;}
    assert.equal(s.tiles[path[0]],'O');
    assert.equal(s.tiles[path.at(-1)!],'B');
    assert(path.slice(1).every((i,k)=>near(path[k],5,25).includes(i)&&'.SB'.includes(s.tiles[i])));
    const danger=threatened(s.tiles);
    if(!s.waves||!danger.length){
      const score=100+5*[...s.tiles].filter(t=>t==='S'||t==='.').length;
      if(score>highest){highest=score;best=line;}
      return;
    }
    for(const i of danger) {
      const next=seal(s,i);
      assert.equal(next.waves,s.waves-1);
      assert.equal(next.tiles[i],'S');
      for(const j of danger)if(i!==j)assert.equal(next.tiles[j],'G');
      visit(next,[...line,i]);
    }
  }
  visit(hall,[]);
  assert(highest>0&&best.length&&fails>0,hall.tiles);
  return {best,highest};
}
const solved=new Map<string,ReturnType<typeof solveHall>>();
for(let day=0;day<200;day++){
  const halls=libraries(randomFor(day,4));
  assert.deepEqual(halls,libraries(randomFor(day,4)));
  assert.equal(halls.length,5);
  for(const hall of halls){
    assert.equal(seal(hall,-1),hall);
    if(!solved.has(hall.tiles))solved.set(hall.tiles,solveHall(hall));
  }
}
assert(solved.size>=30);
// On either orientation, the teaching cursor must never point at a tile
// that immediately cuts the book off. The alternatives remain playable.
for(let day=0;day<24;day++){
  const cues:string[]=[];
  const g=owl(options(day,4,cues));
  g.button(1,true);frames(g,2);
  assert.equal(g.buttons[1],'SEAL');
  assert.deepEqual(cues,['zap']);
}
{
  const cues:string[]=[];
  const g=owl(options(7,4,cues));
  const touch=(x:number,y:number)=>g.pointer!('down',{x,y});
  touch(86,80);assert.match(g.say,/spread/);
  touch(200,80);assert.match(g.say,/book/);
  touch(200,304);assert.match(g.say,/trail/);
  assert.deepEqual(cues,[]);
  touch(110,80); // 33px left of the mark, just outside its grid cell.
  assert.deepEqual(cues,['zap']);
  touch(86,192);frames(g,70);
  assert.equal(g.score,0);
  assert.equal(g.buttons[0],'NEXT');
  assert.match(g.say,/cut me off/);
  g.button(0,true);
  assert.match(g.say,/clear for now/,'Do not tell players to choose a nonexistent path threat');
}
{
  const sounds:string[]=[],g=owl(options(0,4,sounds));
  const tap=(x:number,y:number)=>g.pointer!('down',{x,y});
  // Book three, wave two has adjacent red marks on 16, 17 and 22.
  for(const line of [[15],[13,18],[15]]){
    for(const i of line)tap(86+i%5*57,80+Math.floor(i/5)*56);
    if(g.buttons[0]==='NEXT')g.button(0,true);
  }
  const before=sounds.length;
  for(const [x,y] of [[171.5,248],[200,276]]){
    tap(x,y);
    assert.match(g.say,/Two marks/);
    assert.equal(g.buttons[1],'SEAL');
    assert.equal(sounds.length,before,'An ambiguous tap cannot spend a wave');
  }
  g.key!('ArrowRight',true);
  assert.match(g.say,/my path/);
  tap(165,248);
  assert.equal(g.buttons[0],'NEXT','A deliberate tap on the first badge still seals it');
}
for(const input of ['tap','keys','buttons']) {
  const g=owl(options(8,4));
  frames(g,4000);assert(!g.done);
  let score=0;
  for(let hall of libraries(randomFor(8,4))){
    const {best,highest}=solved.get(hall.tiles)!;
    for(const i of best){
      if(input==='tap')g.pointer!('down',{x:86+i%5*57,y:80+Math.floor(i/5)*56});
      else {
        const times=threatened(hall.tiles).indexOf(i);
        for(let n=0;n<times;n++){
          if(input==='keys')g.key!('ArrowRight',true);
          else g.button(2,true);
        }
        if(input==='keys')g.key!(' ',true);else g.button(1,true);
      }
      hall=seal(hall,i);
      frames(g,30);
    }
    score+=highest;assert.equal(g.score,score);
    assert.match(g.buttons[0],/NEXT|FINISH/);
    if(input==='keys')g.key!(' ',true);else g.button(0,true);
  }
  frozen(g);assert.match(g.result,/5 of 5/);
}
console.log('Midnight Library · '+solved.size+' board variants exhausted, equivalent best scores by tap, keyboard and buttons');

// An independent sweep through dry points uses just the published board and
// real pointer inputs. Every clam has room for a brush to pass around it.
type Pool=ReturnType<typeof tidePools>[number];
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
function sweep(pool:Pool,g:Round) {
  const free=new Set(pool.sand);
  const links=new Map(pool.sand.map(a=>[a,pool.sand.filter(b=>a!==b&&dist(a,b)===22)]));
  let at={x:42,y:313},cursor=pool.sand.find(p=>p.x===46&&p.y===302)!;
  let ticks=0;
  function glide(p:Point){
    const count=Math.ceil(dist(at,p)*60/265);
    ticks+=count;
    g.pointer!('down',p);g.pointer!('up',p);
    frames(g,count);
    for(const item of free)if(dist(item,p)<=38)free.delete(item);
    at=p;
  }
  function reach(t:Pool['sand'][number]){
    const routes=new Map([[cursor,[cursor]]]);
    for(const [p,line] of routes){
      if(p===t){
        for(const pt of line.slice(1))glide(pt);
        cursor=p;
        return;
      }
      for(const q of links.get(p)!)if(!routes.has(q))routes.set(q,[...line,q]);
    }
    assert.fail('Unreachable corner of pool');
  }
  glide(cursor);
  for(const [i,row] of [10,7,4,1].entries()){
    const run=pool.sand.filter(p=>p.y===82+22*row);
    if(i%2)run.reverse();
    for(const p of run)reach(p);
  }
  while(free.size)reach([...free].sort((a,b)=>dist(at,a)-dist(at,b))[0]);
  return ticks;
}
for(const day of [3,4,40,121]){
  const sounds:string[]=[];
  const g=otter(options(day,11,sounds));
  const tide=tidePools(randomFor(day,11));
  assert.deepEqual(tide,tidePools(randomFor(day,11)));
  for(const [i,pool] of tide.entries()){
    assert.equal(pool.clams.length,i+2);
    const ticks=sweep(pool,g);
    assert(ticks<=[16,14,12][i]*60,day+' / '+i+' exceeds par, '+ticks+' frames');
    assert.equal(g.score,120*(i+1));
    assert(!sounds.includes('miss'));
    frames(g,82);
  }
  assert.match(g.result,/3 swept clean · 0 clams woke/);frozen(g);
}
// The same finger stroke must clean the same sand, including a tile grazed
// between frames or as the rock first leaves its starting patch.
for(const [x,y,tiles,woken] of [[58,305,10,0],[64,85,40,0],[180,204,29,1],[370,85,56,2]]){
  const expected=Math.floor(100*tiles/190)-5*woken;
  for(const fps of [60,90,120,240]){
    const sounds:string[]=[],g=otter(options(7,11,sounds));
    g.pointer!('down',{x,y});g.pointer!('up',{x,y});
    for(let i=0;i<2*fps;i++)g.tick(1/fps);
    assert.equal(g.score,expected,'Swipe toward '+[x,y]+' at '+fps+' Hz');
    assert.equal(sounds.filter(s=>s==='miss').length,woken);
  }
}
// A fast right-angle drag passes the clam at (134,236) on two safe
// segments. Replacing the corner with a diagonal would wake it.
for(const fps of [60,90,120]){
  const cues:string[]=[],g=otter(options(7,11,cues));
  const a={x:42,y:313},b={x:182,y:313},c={x:182,y:192};
  g.pointer!('down',a);g.pointer!('move',b);g.pointer!('up',c);
  assert.equal(g.score,0,'Queued samples cannot move before a tick');
  for(let i=0;i<fps;i++)g.tick(1/fps);
  assert(!cues.includes('miss'));
  const tapped=otter(options(7,11));
  for(const p of [b,c]){
    tapped.pointer!('down',p);tapped.pointer!('up',p);
    frames(tapped,40);
  }
  assert.equal(g.score,tapped.score);
  g.pointer!('down',{x:134,y:236});
  frames(g,30);assert(cues.includes('miss'));
}
{
  const cues:string[]=[],g=otter(options(7,11,cues));
  const start={x:42,y:313},danger={x:134,y:236};
  g.pointer!('down',start);g.pointer!('up',start);frames(g,1);
  assert(g.score>0,'A tap on the rock should scrub its own patch');
  const before=g.score;
  g.pointer!('down',danger);g.pointer!('cancel',danger);
  frames(g,60);assert.equal(g.score,before);
  g.pointer!('down',danger);g.pointer!('up',danger);
  g.pointer!('down',{x:300,y:313});g.pointer!('up',{x:300,y:313});
  frames(g,75);
  assert(g.score>before);assert(!cues.includes('miss'),'A fresh tap must cancel the earlier route');
}
{
  const sounds:string[]=[];
  const g=otter(options(6,11,sounds)), [first]=tidePools(randomFor(6,11));
  const clam=first.clams[0];
  g.pointer!('down',clam);g.pointer!('up',clam);frames(g,180);
  const oldScore=g.score,oldSounds=sounds.length;
  assert(oldScore>0&&sounds.includes('miss'));
  for(let i=0;i<20;i++)g.pointer!('down',clam);
  frames(g,20);
  assert.equal(g.score,oldScore);assert.equal(sounds.length,oldSounds);
}
{
  const g=otter(options(19,11)),keys=otter(options(19,11));
  for(let i=0;i<100;i++)g.button(3,true);
  assert.equal(g.score,0);
  keys.key!('ArrowRight',true);
  frames(g,90);frames(keys,90);
  g.button(3,false);keys.key!('ArrowRight',false);
  assert(g.score>0);assert.equal(g.score,keys.score);
  const blank=otter(options(5,11));frames(blank,3000);frozen(blank);
  assert.equal(blank.score,0);
}
console.log('Tide Pool Polish · full quiet clears, clams, frame-rate caps, keyboard, timeout and no free points');
