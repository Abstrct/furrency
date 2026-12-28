/** Cloud Patrol. One shot per lane in each wave. A quill can only hit
 * the object in its own lane. The gold line is the last safe moment. */
import { box, ink, label, oval, path, shine, sky, type C } from './paint';
import type { GameFactory, Round } from './play';

const count=14;
const names=['Left','Mid','Right'];
const honey='#ffda53',cream='#fff7dc',jade='#65ffdc',rose='#ff779f';
const laneX=(i:number)=>70+i*130;
const puff='M-63 15 Q-69 -8 -43 -6 C-44 -28 -22 -39 -5 -24 C8 -43 36 -29 34 -7 Q56 -15 64 8 L59 17Z';
const bolt='M-5 -14 H12 L2 0 H11 L-8 23 -4 7 -14 7Z';
const dart='M0 -25 L15 6 5 3 0 16 -5 3 -15 6Z';

function harbor(c:C,t:number) {
  sky(c,'#32b7e7','#ffedb0');
  oval(c,279,148,91,91,'#ffffcc4f');oval(c,279,148,67,67,'#fff4bc');
  for(let i=0;i<9;i++) {
    c.save();c.translate(279,148);c.rotate(i*.7);
    path(c,'M-5 70 L5 70 22 345 -23 345Z','#fff9c52e');
    c.restore();
  }
  // Puffy stacks flank a tiny floating lighthouse.
  for(let i=0;i<5;i++) {
    c.save();c.translate(-20+i*118+7*Math.sin(t*.4+i),58+(i%3)*23);c.scale(.86,.58);
    path(c,puff,'#ffffffa0');c.restore();
  }
  c.save();c.translate(47,190);
  path(c,'M-38 -2 L-23 24 -13 14 1 37 30 17 40 -3Z','#4784aa',2,'#396189');
  oval(c,0,-4,40,9,'#87ddd9',2,'#427fa2');
  path(c,'M-8 -9 L-5 -40 H7 L12 -7Z',cream,2,'#446187');
  path(c,'M-6 -32 L9 -26 11 -17 -7 -23Z','#ed7873');
  box(c,-8,-48,16,10,1,honey,2,'#446187');path(c,'M-13 -48 L0 -57 14 -48Z','#e34a62',2,'#446187');
  c.restore();
  for(let i=0;i<8;i++) {
    c.save();c.translate((i%4)*137+9*Math.cos(t*.4+i),219+(i%2)*15+Math.floor(i/4)*49);
    c.scale(1.6,1.28);
    path(c,puff,i<4?'#fff8de':'#b0edf9',2,i<4?'#b1dbe9':'#6ebddc');
    c.restore();
  }
  for(const x of [135,265]) {
    c.save();c.setLineDash([6,8]);c.strokeStyle='#28558377';c.lineWidth=3;
    c.beginPath();c.moveTo(x,48);c.lineTo(x,273);c.stroke();c.restore();
  }
}

function balloon(c:C,t:number) {
  c.save();c.rotate(.08*Math.sin(3*t));
  path(c,'M0 27 C14 34 -11 43 8 50','',3,ink);
  path(c,'M-9 34 L-2 22 5 23 11 34Z','#8251c7',3);
  path(c,'M0 29 C-22 29 -39 6 -33 -17 C-30 -39 0 -47 20 -35 C50 -17 30 27 0 29Z','#4b2a93',4);
  path(c,'M-27 -22 Q-14 -47 14 -34 C41 -23 26 7 -2 11 Q-39 7 -27 -22Z','#8469de');
  path(c,'M-26 -19 Q-18 -33 -8 -30','',5,'#e0ceff');
  path(c,'M-26 -13 L-9 -7 C-16 5 -25 1 -26 -13Z M26 -13 L9 -7 C16 5 25 1 26 -13Z','#ffeff4',3);
  path(c,'M-26 -14 L-9 -7 M26 -14 L9 -7','',4,ink);
  c.save();c.translate(-1,1);path(c,bolt,honey,2.8);c.restore();
  path(c,'M-43 -24 L-50 -18 -44 -14 -49 -8 M43 -24 L50 -18 44 -14 49 -8','',3,ink);
  c.restore();
}

function kite(c:C,t:number,warm:boolean) {
  c.save();c.rotate(.14*Math.cos(t*2));
  path(c,'M0 25 Q-20 43 11 55','',3.2,ink);
  path(c,'M-9 42 L-20 36 -20 47 -9 42 1 48 1 36Z','#f45289',2.5);
  path(c,'M0 -39 L35 -6 0 34 -35 -6Z',warm?'#ff926e':'#40d5c2',4);
  path(c,'M0 -35 V-6 H31Z M-31 -6 H0 V29Z',warm?'#ffde75':'#b0ffee');
  path(c,'M-25 -7 L0 -31 25 -7','',3,cream);
  for(const s of [-1,1]){
    oval(c,s*12,-8,3.5,5,ink);oval(c,s*12+1,-10,1,1,cream);
    oval(c,s*16,1,5,2.7,'#ff6685');
  }
  path(c,'M-7 -1 Q0 3 7 -1 Q0 17 -7 -1Z',ink);
  path(c,'M-3 4 Q0 2 3 4 Q0 8 -3 4Z',rose);
  shine(c,33,-24,9,cream);
  c.restore();
}

function deck(c:C,kick:number[]) {
  box(c,-8,274,416,18,5,'#cf4f54',4);box(c,-8,295,416,72,8,'#643258',4);
  for(let i=0;i<14;i++){
    c.save();c.translate(i*31,276);
    path(c,'M4 0 H20 L12 14 H-4Z',honey);c.restore();
  }
  box(c,-5,293,410,11,3,'#feae4a',3);
  for(let i=0;i<3;i++){
    c.save();c.translate(laneX(i),310);
    if(i!==1) {
      c.save();c.translate(0,7*kick[i]);
      box(c,-23,-40,46,55,9,'#3b4590',4);
      box(c,-17,-38,11,37,3,'#798cdb');
      box(c,-32,-42,64,17,6,'#b15a48',4);box(c,-29,-40,58,8,4,honey);
      c.restore();
    }
    box(c,-56,-3,112,64,12,'#a34146',4);
    box(c,-55,-5,110,53,10,'#ff9e47',4);
    box(c,-49,1,98,37,7,'#3c224b',3);
    for(const side of [-1,1])oval(c,41*side,19,3.4,3.4,honey,1.8);
    c.restore();
  }
}

type Burst={x:number;y:number;age:number;ok:boolean;text:string};
const hog:GameFactory=({kin,random,reduced,sound})=>{
  // Each mask has at least one storm and one safe kite. No third
  // outcome depends on timing or on an animation consuming randomness.
  const sets=[1,2,4,3,5,6];
  const waves:{mask:number;drift:number[]}[]=[];
  for(let i=0;i<count;i++) {
    const n=i<3?3:6;
    let k=Math.floor(random()*n);
    if(sets[k]===waves.at(-1)?.mask)k=(k+1)%n;
    waves.push({mask:sets[k],drift:names.map(()=>random()*6.28)});
  }
  let round=0,time=0,age=0,gone=0,cleared=0,misses=0,combo=0,popped=0,total=0;
  let clean=false,coast=1;
  const bursts:(Burst|null)[]=[null,null,null];
  const storm=(lane:number)=>(waves[round].mask&(1<<lane))!==0;
  const span=()=>round===0?3.65:2.74-round*.095;
  const progress=()=>Math.min(1,age/span());
  const coords=(i:number)=>{
    const phase=waves[round].drift[i],u=progress();
    return {x:laneX(i)+(reduced?0:Math.sin(time*2.5+phase)*13),
      y:246*u+(1-u)*(97+12*Math.cos(phase))};
  };
  const remaining=()=>names.filter((_,i)=>storm(i)&&!(gone&(1<<i)));
  function prompt(){
    const lanes=remaining().join(' and ');
    game.say='Pop '+lanes+'! '+(round===0?'Purple balloons only. Spare the smiling kites.':
      round===1?'Fast hits earn 30 extra before halfway.':'Let the smiling kites through.');
  }
  function fire(i:number){
    if(game.done||cleared||i<0||i>2||(gone&(1<<i)))return;
    const ok=storm(i);
    gone|=1<<i;
    const fast=progress()<=.5;
    const points=ok?(fast?120:90)+5*Math.min(5,combo):-Math.min(120,game.score);
    game.score+=points;
    bursts[i]={...coords(i),age:0,ok,text:ok?'+'+points:points?'KITE! '+points:'OOPS!'};
    if(ok){popped++;combo++;sound(fast?'great':'good');}
    else {misses++;combo=0;sound('miss');}
    const left=remaining();
    if(!ok){
      game.say=left.length?'Kite hit! Pop '+left.join(' and ')+' before the stripe.':'Kite hit! Spare the smiles for a clean wave.';
    }else if(!left.length){
      // Only speed up the flight home once every storm has been popped.
      // All targets keep their full deadline and their original fast window.
      coast=Math.max(1,(span()-age)/Math.max(.66,1.12-age));
      game.say=gone===waves[round].mask?'Hold fire for +50! Let the kites land.':'Hold fire. The last balloon is gone!';
    }else prompt();
  }
  const game:Round={
    score:0,result:'',say:'',done:false,buttons:[...names],
    hint:'← Left · Space or ↑ Mid · → Right',
    key(key,down){
      if(!down)return;
      fire(key==='ArrowLeft'?0:key==='ArrowRight'?2:[' ','ArrowUp','ArrowDown'].includes(key)?1:-1);
    },
    button(i,down){if(down)fire(i);},
    pointer(kind,p){
      if(kind==='down' && p.y>=44 && p.y<=360 && p.x>=0 && p.x<=400)
        fire(p.x<135?0:p.x<265?1:2);
    },
    tick(dt){
      if(game.done)return;
      time+=dt;age+=dt*coast;
      for(let i=0;i<3;i++){
        const b=bursts[i];
        if(b&&(b.age+=dt)>.58)bursts[i]=null;
      }
      if(cleared) {
        if(age<cleared)return;
        if(round===count-1) {
          game.done=true;game.result=popped+'/'+total+' popped · '+misses+' slip'+(misses===1?'':'s');return;
        }
        round++;age=gone=cleared=0;clean=false;bursts.fill(null);prompt();return;
      }
      if(age<span())return;
      coast=1;cleared=age+.39;
      let escaped=false;
      for(let i=0;i<3;i++){
        if(!storm(i))continue;
        total++;
        if(gone&(1<<i))continue;
        missed(i);escaped=true;
      }
      if(escaped){game.say='A storm slipped through! Pop it before the stripe.';sound('miss');}
      else if(gone===waves[round].mask){
        clean=true;game.score+=50;game.say='Clear skies! +50 for a clean wave.';sound('good');
      }
    },
    draw(c){
      c.save();c.lineCap=c.lineJoin='round';
      const t=reduced?0:time;
      harbor(c,t);
      box(c,9,9,115,32,14,ink,2,honey);
      label(c,'WAVE '+(round+1)+' / '+count,66,25,19,cream,0,99);
      box(c,275,9,116,32,14,ink,2,jade);
      label(c,'STREAK '+combo,333,25,20,jade,0,99);
      const aim=(gone&waves[round].mask)!==waves[round].mask;
      const quick=progress()<=.5;
      box(c,130,9,140,32,14,ink);
      box(c,134,13,132*(1-progress()),24,11,!aim?jade:quick?honey:rose);
      label(c,!aim?'HOLD FIRE':quick?'FAST +30':'LAST CALL!',200,25,19,cream,4,120);
      for(let i=0;i<3;i++){
        if(gone&(1<<i))continue;
        const pos=coords(i);
        c.save();c.translate(pos.x,pos.y);
        if(cleared&&!reduced)c.translate(0,Math.max(0,.39+age-cleared)*169);
        if(storm(i))balloon(c,t+i);else kite(c,t+i,(round+i)%2===0);
        c.restore();
      }
      const kick=bursts.map(b=>!reduced&&b?Math.max(0,1-b.age*6):0);
      deck(c,kick);
      kin(c,10,200,345+kick[1]*4,68,t);
      for(const i of [0,2])label(c,names[i].toUpperCase(),laneX(i),330,20,cream,2,66);
      for(let i=0;i<3;i++) {
        const b=bursts[i];if(!b)continue;
        const col=b.ok?honey:rose;
        const u=reduced?.36:b.age/.58;
        if(u<.42){
          c.save();c.translate(laneX(i),272);
          const h=Math.max(0,272-b.y-10);
          c.scale(1,h/100);
          path(c,'M0 0 L-4 -100 H4Z',cream,3,ink);c.restore();
          c.save();c.translate(b.x,b.y+11);c.scale(.75,.75);path(c,dart,col,3);c.restore();
        }
        c.save();c.globalAlpha=1-u*u;
        for(let j=0;j<9;j++){
          const a=j*Math.PI*2/9+t*1.7,r=21+33*u;
          shine(c,b.x+Math.cos(a)*r,b.y+Math.sin(a)*r,10-u*7,j%2?col:cream);
        }
        label(c,b.text,b.x,b.y-16*u,26,col,5,105);c.restore();
      }
      if(clean)label(c,'CLEAR! +50',200,136,32,honey,5,212);
      c.restore();
    },
  };
  function missed(i:number){
    misses++;combo=0;gone|=1<<i;
    bursts[i]={...coords(i),ok:false,text:'BOOM!',age:0};
  }
  prompt();return game;
};
export default hog;
