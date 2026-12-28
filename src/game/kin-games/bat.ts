/** Echo Chamber. Two parts of a squeak, in either order. The echo
 * hangs in the air for the entire response window, even on mute. */
import { box, ink, label, oval, path, shine, sky, type C } from './paint';
import type { GameFactory, Round } from './play';

const cyan='#60f6ff', yellow='#ffdf57', cream='#fff7d5', rose='#ff8abe';
const green='#80ffba',coral='#ff697f';
const pads=['Zig','Wave','Left','Right'];
const rounds=12;
const cheers=[
  'Spot on! Even my ears are smiling.',
  'The stalactites are tapping along.',
  'I hear my cousins cheering!',
  'Even the crystals caught that one.',
  'I think the moon just winked at us.',
];
const zig='M-90 0 L-75 -30 -45 30 -15 -30 15 30 45 -30 75 30 90 0';
const wave='M-90 0 C-78 -42 -57 -42 -45 0 S-12 42 0 0 33 -42 45 0 78 42 90 0';
const arrow='M-28 -10 H-6 V-26 L28 0 -6 26 V10 H-28Z';

function cave(c:C,t:number) {
  sky(c,'#241248','#695ac1');
  const halo=c.createRadialGradient(200,68,16,200,68,153);
  halo.addColorStop(0,'#f4ebff');halo.addColorStop(.42,'#a6a2ff');halo.addColorStop(1,'#634dcb00');
  oval(c,200,68,158,158,halo);
  for(let i=0;i<34;i++){
    const x=i*79%400,y=(i*43+14)%223;
    if(i%4===0)shine(c,x,y,6+1.3*Math.sin(t*3+i),cream);
    else oval(c,x,y,1.4,1.4,'#ffe2feaa');
  }
  for(const side of [0,1]) {
    c.save();
    if(side){c.translate(400,0);c.scale(-1,1);}
    path(c,'M0 0 H116 L102 74 84 39 66 100 60 67 26 143 0 172Z','#382060');
    path(c,'M0 0 H133 L124 37 114 14 101 28 94 17 54 48 27 108 16 74 0 133Z',ink);
    path(c,'M0 360 V160 L26 217 53 197 69 233 97 225 141 264 200 274 V360Z','#1f133f',3);
    for(let j=0;j<4;j++) {
      c.save();c.translate(5+j*27,252);c.rotate(.09+j*.11);
      const r=1-j*.17;c.scale(r,r);
      path(c,'M-20 0 L-16 -55 0 -85 18 -54 19 0Z',j%2?'#a04af1':'#346ccf',4);
      path(c,'M0 -85 L0 -56 -16 -55Z',cream);
      path(c,'M0 -85 L18 -54 0 -56Z',j%2?rose:cyan);
      path(c,'M-16 -55 L0 -56 7 -7Z',j%2?'#c879ff':'#65bcff');
      c.restore();
    }
    // Distant little silhouettes in the cave.
    for(let j=0;j<2;j++){
      c.save();c.translate(53+41*j,83+25*j+Math.sin(t*2+j)*3);c.scale(1-j*.3,1-j*.3);
      path(c,'M0 -3 Q9 -13 18 -8 Q10 -7 11 -1 Q3 -3 0 4 Q-4 -3 -11 -1 Q-10 -7 -18 -8 Q-9 -13 0 -3Z',ink);
      c.restore();
    }
    c.restore();
  }
}

function pad(c:C,i:number,state:'idle'|'picked'|'hit'|'miss') {
  const selected=state!=='idle', miss=state==='miss';
  const tint=state==='hit'?green:miss?coral:i<2?rose:cyan;
  const face=state==='picked'?yellow:state==='idle'?'#503678':tint;
  c.save();c.translate(53+i*93+(i>=2?15:0),290+(selected?4:0));
  box(c,-43,-35,86,84,14,ink);
  box(c,-43,-39,86,81,14,selected?tint:'#332353',4);
  box(c,-39,-35,78,70,10,face,2,selected?cream:'#9177b8');
  c.save();c.translate(0,-11);
  if(i<2) {
    c.scale(.345,.45);
    const d=i?wave:zig;
    path(c,d,'',23,ink);path(c,d,'',13,selected?cream:tint);
  } else {
    c.scale(i===2?-.81:.81,.66);
    path(c,arrow,selected?cream:tint,5);
  }
  c.restore();
  label(c,pads[i].toUpperCase(),0,18,21,selected?ink:cream,selected?0:3,71);
  if(selected){
    c.save();c.translate(31,-31);
    oval(c,0,0,12,12,ink,2,miss?coral:green);
    path(c,miss?'M-5 -5L5 5M5 -5L-5 5':'M-6 0L-1 5L7 -5','',4,miss?coral:green);
    c.restore();
  }
  c.restore();
}

const bat:GameFactory=({random,reduced,sound,kin})=>{
  // Nothing depends on how often a frame is painted or a cue is heard.
  const calls:number[]=[];
  for(let i=0;i<rounds;i++) {
    const n=Math.floor(random()*4);
    calls.push(calls.at(-1)===n?(n+1+Math.floor(random()*3))%4:n);
  }
  let turn=0,age=0,time=0,shape=-1,direction=-1,streak=0,best=0,hits=0;
  let until=0,flash=0,word='',won=false;
  const form=()=>calls[turn]%2;
  const heading=()=>2+(calls[turn]>>1);
  const cue=()=>pads[form()]+' to the '+pads[heading()].toLowerCase();
  const span=()=>turn===0?4.8:3.36-.146*turn;
  function ask(){game.say=cue()+'! Tap a shape and arrow. Gold time adds 30!';}
  // A call exactly at the halfway mark should pay the same on every display.
  const quick=()=>age<=span()*.5+1e-8;
  function resolve(ok:boolean) {
    won=ok;
    streak=ok?streak+1:0;
    best=Math.max(best,streak);
    if(ok){
      const points=(quick()?100:70)+Math.min(5,streak-1)*10;
      hits++;game.score+=points;
      word=(quick()?'SNAP! +':'ECHO! +')+points;
      game.say=(streak>1?streak+' in a row! ':'')+cheers[(streak-1)%cheers.length];
      sound(quick()?'great':'good');
    }else{
      word=shape<0||direction<0?'TIME UP!':'MISSED!';
      game.say=cue()+' was the pair. Look for the green checks.';
      sound('miss');
    }
    flash=age;until=Math.max(age+.83,1.74);
  }
  function prompt(){
    if(shape<0 && direction<0)return 'Use the four pads below. One shape and one arrow!';
    if(shape>=0&&shape!==form())return 'Switch to '+pads[form()]+' before choosing an arrow!';
    if(direction>=0&&direction!==heading())return 'Switch to '+pads[heading()]+' before choosing a shape!';
    return shape<0?'Arrow matched! Tap '+pads[form()]+' to finish.':
      'Shape matched! Tap '+pads[heading()]+' to finish.';
  }
  function choose(i:number){
    if(game.done||until||i<0||i>3)return;
    if(i<2)shape=i;else direction=i;
    if(shape>=0&&direction>=0)resolve(shape===form()&&direction===heading());
    else {
      game.say=prompt();
      sound('tap');
    }
  }
  const game:Round={
    score:0,say:'',result:'',done:false,buttons:[...pads],hint:'Z or ↑ Zig · W or ↓ Wave · ← Left · → Right',
    button(i,down){if(down)choose(i);},
    key(key,down){
      if(!down)return;
      const i=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(key);
      choose(key.toLowerCase()==='z'?0:key.toLowerCase()==='w'?1:i);
    },
    pointer(kind,p){
      if(kind!=='down'||game.done||until||p.x<0||p.x>400)return;
      if(p.y<242){game.say=prompt();return;}
      if(p.y<=360)choose(Math.min(3,Math.floor(p.x/100)));
    },
    tick(dt){
      if(game.done)return;
      age+=dt;time+=dt;
      if(!until&&age+1e-8>=span())resolve(false);
      if(!until||age+1e-8<until)return;
      if(turn===rounds-1){
        game.done=true;game.result=hits+' of '+rounds+' echoes · Best run '+best;
        game.say=hits===rounds?'All twelve! Not a single squeak out of place.':
          hits?'That last echo will go all the way to the moon.':'Try one pink shape and one blue arrow on each call.';
        return;
      }
      turn++;age=until=0;shape=direction=-1;won=false;ask();
    },
    draw(c){
      const t=reduced?0:time,delta=reduced?1:age-flash;
      c.save();c.lineCap=c.lineJoin='round';cave(c,t);
      for(const side of [-1,1]){
        for(let j=0;j<3;j++){
          const spread=j*12+(reduced?0:3*Math.sin(t*4-j));
          c.save();c.translate(200+side*(53+spread),70);c.scale(side,1);
          path(c,'M0 -14 Q16 0 0 14','',6,ink);path(c,'M0 -14 Q16 0 0 14','',3,j%2?cyan:cream);
          c.restore();
        }
      }
      box(c,9,10,91,32,15,ink,2,'#8f67e7');box(c,300,10,91,32,15,ink,2,'#8f67e7');
      label(c,(turn+1)+' / '+rounds,54,26,23,cream,0,77);
      label(c,'RUN '+streak,345,26,21,yellow,0,77);
      kin(c,6,200,112+Math.sin(t*3)*2,82+(won?4*Math.max(0,1-delta*4):0),t);
      const rim=until?(won?green:coral):cyan;
      box(c,18,123,364,111,21,'#201130',5);
      box(c,18,117,364,110,21,'#111435',4,rim);
      c.save();c.translate(200,167);
      path(c,'M-160 0 H160 M0 -33 V33 M-60 -33 V33 M60 -33 V33 M-120 -33 V33 M120 -33 V33 M-147 -19 H147 M-147 19 H147','',1,'#394479');
      const d=form()?wave:zig;
      path(c,d,'',17,'#bc34fa3d');path(c,d,'',10,'#e34aff');path(c,d,'',5,'#ffe0fd');
      const sign=heading()===2?-1:1;
      c.translate(sign*(130+3*Math.sin(t*6)),0);c.scale(sign,1);
      path(c,arrow,cyan,5);path(c,'M-23 -6 H-2 V-17 L17 -1 -2 -5 V-1 H-23Z',cream);
      c.restore();
      const left=Math.max(0,1-age/span());
      if(!until){
        box(c,39,210,322,8,4,'#544684');
        box(c,39,210,322*left,8,4,quick()?yellow:left<.24?coral:cyan);
        // Bolt sits at the end of the fast window, not at the time limit.
        c.save();c.translate(200,214);
        path(c,'M1 -10H9L3 -2H8L-5 10L-2 2H-8Z',quick()?yellow:cream,2.6);
        c.restore();
      }
      else {
        box(c,95,200,210,36,14,rim,4);
        label(c,word,200,219,25,ink,0,193);
        label(c,turn===rounds-1?'END':'NEXT',54,214,19,cream,3,51);
        c.beginPath();c.arc(348,212,11,0,Math.PI*2);c.strokeStyle='#4a3973';c.lineWidth=5;c.stroke();
        c.beginPath();c.arc(348,212,11,-Math.PI/2,Math.PI*(2*(age-flash)/(until-flash)-.5));
        c.strokeStyle=rim;c.stroke();
        if(won)for(let i=0;i<8;i++){
          if(i===2)continue;
          const a=i*Math.PI/4;
          shine(c,200+Math.cos(a)*149,167+Math.sin(a)*58,6+Math.max(0,1-delta*2)*7,yellow);
        }
      }
      for(let i=0;i<4;i++) {
        const picked=i===shape||i===direction,correct=i===form()||i===heading();
        pad(c,i,until&&correct?'hit':!picked?'idle':correct?'picked':'miss');
      }
      c.restore();
    },
  };
  ask();return game;
};
export default bat;
