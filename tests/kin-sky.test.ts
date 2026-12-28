import assert from 'node:assert/strict';
import echo from '../src/game/kin-games/bat';
import orbit from '../src/game/kin-games/bear';
import patrol from '../src/game/kin-games/hog';
import { randomFor, type GameFactory, type Round } from '../src/game/kin-games/play';

type Input='keys'|'touch'|'pad';
const fixtures=[echo,orbit,patrol];
const step=1/60;

function start(factory:GameFactory,day=44,reduced=false) {
  const cues:string[]=[];
  const type=factory===echo?6:factory===orbit?2:10;
  const game=factory({random:randomFor(day,type),kin:()=>{},sound:s=>cues.push(s),poem:[],reduced});
  assert(game.hint.length<=46&&game.say.length<=65&&game.buttons.length<=4);
  assert(game.buttons.every(s=>s.length<=(game.buttons.length===4?5:8)));
  assert.equal(game.score,0);
  return {game,cues};
}

function advance(game:Round,until:()=>boolean) {
  let frames=0;
  while(!until()&&!game.done&&frames<3600){
    game.tick(step);frames++;
    assert(game.say.length<=65&&Number.isSafeInteger(game.score)&&game.score>=0);
  }
  assert(until(),'Round or cue timed out: '+game.say);
  return frames;
}

function tap(game:Round,mode:Input,i:number,keys:string[],point=[200,180]) {
  if(mode==='pad'){game.button(i,true);game.button(i,false);}
  if(mode==='keys'){game.key!(keys[i],true);game.key!(keys[i],false);}
  if(mode==='touch'){
    const p={x:point[0],y:point[1]};
    game.pointer!('down',p);game.pointer!('move',p);game.pointer!('up',p);
  }
}

function idle(factory:GameFactory){
  const {game,cues}=start(factory);
  game.button(0,false);game.key!('ArrowRight',false);
  game.pointer!('move',{x:10,y:300});game.pointer!('cancel',{x:10,y:300});
  assert.deepEqual(cues,[]);
  const time=advance(game,()=>game.done)*step;
  assert(time>=20&&time<=60);
  assert(game.result&&game.result.length<=38);
  assert.equal(game.score,0);
  assert(cues.length&&cues.every(s=>s==='miss'));
  const result=[game.say,game.result,game.score,cues.length];
  game.button(1,true);game.key!('ArrowLeft',true);game.pointer!('down',{x:50,y:290});game.tick(step);
  assert.deepEqual([game.say,game.result,game.score,cues.length],result);
}
fixtures.forEach(idle);

const batKeys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
function duet(g:Round,mode:Input,reverse:boolean){
  const shape=g.say.startsWith('Zig')?0:1,dir=g.say.includes('left')?2:3;
  for(const i of reverse?[dir,shape]:[shape,dir])tap(g,mode,i,batKeys,[56+96*i,291]);
}
function echoes(mode:Input,day:number,reduced:boolean) {
  const {game:g,cues}=start(echo,day,reduced);
  let frames=0;
  for(let i=0;i<12;i++) {
    assert.match(g.say,/^(Zig|Wave) to the (left|right)/);
    duet(g,mode,i%2===1);
    const earned=g.score;
    assert.equal(cues.at(-1),'great');
    g.button(0,true);g.button(2,true);
    assert.equal(g.score,earned,'One squeak only pays once');
    frames+=advance(g,()=>g.done||g.say.includes('Tap a shape'));
  }
  assert(g.done&&frames*step>=20);
  assert.equal(g.score,1650);
  assert.equal(g.result,'12 of 12 echoes · Best run 12');
}
{
  const {game:g,cues}=start(echo);
  g.button(g.say.startsWith('Zig')?1:0,true);g.button(3,true);
  assert.equal(g.score,0);assert.equal(cues.at(-1),'miss');
  advance(g,()=>g.say.includes('Tap a shape'));
  for(let i=0;i<110;i++)g.tick(step);
  duet(g,'touch',true);
  assert.equal(g.score,70,'Slower echo is still good, with no streak carried');
}

// A tentative choice can still be changed in the same group. The cue must
// offer that correction before the other half commits the answer.
for(const wrong of [0,2]) {
  const {game:g,cues}=start(echo,4);
  assert.match(g.say,/Wave to the right/);
  tap(g,'touch',wrong,batKeys,[53+wrong*96,273]);
  assert.match(g.say,wrong===0?/Switch to Wave/:/Switch to Right/);
  assert.equal(g.score,0);
  if(wrong===0)g.key!('W',true);else g.button(3,true);
  assert.match(g.say,/matched/);
  g.key!(wrong===0?'ArrowRight':'w',true);
  assert.equal(g.score,100);assert.equal(cues.at(-1),'great');
}
// Exact half time is still a quick response on every refresh rate.
for(const fps of [60,90,120,240,300]){
  const half=Math.round(fps*2.4);
  for(const [frames,score] of [[half,100],[half+1,70],[half*2,0]]) {
    const {game:g,cues}=start(echo,4);
    for(let f=0;f<frames;f++)g.tick(1/fps);
    g.key!('w',true);g.button(3,true);
    assert.equal(g.score,score,`${frames} frames at ${fps} Hz`);
    assert.equal(cues.at(-1),score===100?'great':score?'good':'miss');
  }
}

const bearKeys=['ArrowLeft','ArrowUp','ArrowDown','ArrowRight'];
const lanes=[[47,180],[200,34],[200,326],[353,180]];
function hush(mode:Input,day:number,reduced:boolean) {
  const {game:g,cues}=start(orbit,day,reduced);
  let at=-.47,frames=0;
  for(let i=0;i<20;i++){
    // Reach the dotted center of the interception ring.
    const target=at+47/(35+1.62*i);
    while(frames*step<target){g.tick(step);frames++;}
    const side=g.buttons.findIndex(d=>g.say.startsWith('Pulse '+d+' '));
    assert(side>=0,g.say);
    tap(g,mode,side,bearKeys,lanes[side]);
    assert.equal(cues.at(-1),'great');
    at+=2.25-i*.056;
  }
  advance(g,()=>g.done);
  assert.equal(g.score,3125);
  assert.equal(g.result,'20 of 20 hushed · 20 perfect');
}
{
  const {game:g}=start(orbit);
  g.key!(' ',true);
  assert.equal(g.score,0,'Early pulse waits for contact');
  for(let i=0;i<13;i++)g.tick(step);
  assert.equal(g.score,85);
  g.key!(' ',true);assert.equal(g.score,85,'No repeated reward during cooldown');
  const {game:wrong,cues}=start(orbit);
  const side=wrong.buttons.findIndex(d=>wrong.say.startsWith('Pulse '+d+' '));
  wrong.button((side+1)%4,true);wrong.button(side,true);
  advance(wrong,()=>cues.includes('miss'));assert.equal(wrong.score,0);
}
{
  const {game:g,cues}=start(orbit);
  for(let i=0;i<54;i++)g.tick(step);
  for(const point of [[35,28],[370,334]])tap(g,'touch',0,bearKeys,point);
  assert.deepEqual(cues,[],'Scoreboard taps must not use the pulse cooldown');
  g.key!(' ',true);
  assert.equal(g.score,135);
}
// Fire just before contact. The 250ms pulse can end between frames even
// though the rock entered the ring while it was active.
for(const fps of [60,90,120,144,165,240]){
  for(const lead of [.249,.251]){
    const {game:g}=start(orbit,99);
    let time=0;
    const tickTo=(target:number)=>{
      while(time<target){
        const dt=Math.min(1/fps,target-time);
        g.tick(dt);time+=dt;
      }
    };
    tickTo(.9);g.key!(' ',true);
    tickTo(1.78+21/36.62-lead);
    const side=g.buttons.findIndex(d=>g.say.startsWith('Pulse '+d+' '));
    assert(side>=0);
    g.button(side,true);
    tickTo(2.6);
    assert.equal(g.score,135+(lead<.25?90:0),lead+'s lead at '+fps+' Hz');
  }
}
{
  const {game:g}=start(orbit);
  let at=-.47,time=0;
  for(let i=0;i<20;i++){
    while(time<at){g.tick(step);time+=step;}
    assert.match(g.say,/^Pulse /,'Call the direction at spawn even after a late miss');
    at+=2.25-i*.056;
  }
  advance(g,()=>g.done);
  assert.equal(g.score,0);
  assert.doesNotMatch(g.say,/next one/);
}

const hogKeys=['ArrowLeft',' ','ArrowRight'];
{
  const {game:g,cues}=start(patrol);
  const i=g.buttons.findIndex(s=>g.say.includes(s));
  tap(g,'touch',i,hogKeys,[70+i*130,18]);
  assert.equal(g.score,0,'The score and streak panel is not a target');
  assert.deepEqual(cues,[]);
  tap(g,'touch',(i+1)%3,hogKeys,[70+(i+1)%3*130,161]);
  assert(g.say.includes(g.buttons[i]),'A kite mistake must still identify the live storm');
  for(let f=0;f<210;f++)g.tick(step);
  tap(g,'pad',i,hogKeys);
  assert.equal(g.score,90,'A broken kite must not shorten the deadline');
}
for(const mode of ['touch','keys','pad'] as const){
  const {game:g}=start(patrol,44,mode==='touch');
  let frames=0,double=false;
  for(let wave=0;wave<14;wave++){
    const targets=g.buttons.map((s,i)=>g.say.includes(s)?i:-1).filter(i=>i>=0);
    assert(targets.length>0,g.say);
    for(const [n,i] of targets.entries()){
      const before=g.score;
      if(n && !double){
        // Wait past halfway in the first two-storm wave. The second storm
        // still has its full flight, even if the first was hit immediately.
        const span=2.74-wave*.095;
        const t=Math.ceil(.86*span/step);
        for(let f=0;f<t;f++)g.tick(step);
        frames+=t;double=true;
        assert(g.say.includes(g.buttons[i]));
        tap(g,mode,i,hogKeys,[70+i*130,225]);
        assert(g.score-before>=90 && g.score-before<=115);
      }else tap(g,mode,i,hogKeys,[70+i*130,99]);
    }
    assert.match(g.say,/Hold fire/);
    const remaining=advance(g,()=>g.done||g.say.startsWith('Pop '));
    if(!wave)assert(remaining*step<1.6,'No four-second lull after the teaching shot');
    frames+=remaining;
  }
  assert(double && g.done);
  assert.match(g.result,/0 slips/);
  assert(frames*step>=20 && frames*step<26);
}
function watch(mode:Input,day:number,reduced:boolean){
  const {game:g}=start(patrol,day,reduced);
  let score=0,pops=0;
  for(let wave=0;wave<14;wave++){
    const targets=g.buttons.map((s,i)=>g.say.includes(s)?i:-1).filter(i=>i>=0);
    assert(targets.length===1||targets.length===2);
    for(const i of targets) {
      tap(g,mode,i,hogKeys,[70+130*i,97]);
      score+=120+5*Math.min(5,pops++);
      g.button(i,true);
      assert.equal(g.score,score,'Only one shot on a storm');
    }
    score+=50;
    advance(g,()=>g.done||g.say.startsWith('Pop '));
    assert.equal(g.score,score,'Gold line pays the clean wave bonus once');
  }
  assert(g.done);
  assert.equal(g.result,pops+'/'+pops+' popped · 0 slips');
  return g.score;
}
{
  const {game:g,cues}=start(patrol);
  const i=g.buttons.findIndex(s=>g.say.includes(s));
  for(let j=0;j<125;j++)g.tick(step);
  g.button(i,true);assert.equal(g.score,90,'A late shot loses the quick bonus');
  g.button((i+1)%3,true);assert.equal(g.score,0,'Kite penalty floors at zero');
  assert.equal(cues.at(-1),'miss');
  advance(g,()=>g.say.startsWith('Pop '));
  assert.equal(g.score,0,'A broken kite spoils a clean wave');
}
for(const game of fixtures) {
  const first=Array.from({length:12},(_,d)=>start(game,d).game.say);
  assert(new Set(first).size>1);
  assert.deepEqual(first,first.map((_,d)=>start(game,d,true).game.say));
}
for(const day of [0,44,20000,20814]){
  let reference=0;
  for(const mode of ['touch','pad','keys'] as const){
    echoes(mode,day,mode==='touch');hush(mode,day,mode==='keys');
    const score=watch(mode,day,mode==='pad');
    if(reference)assert.equal(score,reference);
    reference=score;
  }
}
console.log('Kin sky games passed · 36 perfect runs, mute cues, combo breaks, timing, day parity and idle finishes');
