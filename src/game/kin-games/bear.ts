/** Hush Orbit. The pulse guards one compass point for a fraction of a
 * second. The art follows that choice, never the other way around. */
import { box, ink, label, oval, path, shine, sky, type C } from './paint';
import type { GameFactory, Round } from './play';

const dirs=['Left','Up','Down','Right'];
const pi=Math.PI,angles=[pi,-pi/2,pi/2,0];
const gold='#ffde66',cyan='#57fcff',white='#fff9d2',pink='#ff75ae';
const inside=87,outside=139,center=113,shots=20,pulseTime=.25;
const flare='M-17 11 Q-27 -3 -18 -20 L-11 -14 Q-5 -31 8 -39 L5 -20 16 -26 Q26 -8 16 11Z';

function nursery(c:C,t:number){
  c.save();c.translate(-200,-180);sky(c,'#141241','#491f70');c.restore();
  const skyGlow=c.createRadialGradient(0,0,25,0,0,209);
  skyGlow.addColorStop(0,'#4aa2fb');skyGlow.addColorStop(.5,'#225aaa');skyGlow.addColorStop(1,'#0f115400');
  oval(c,0,0,210,210,skyGlow);
  // The Milky Way runs between two banks of velvety clouds.
  path(c,'M-200 61 Q-74 69 49 -50 T200 -133 V-87 Q60 -55 -13 40 T-200 130Z','#a889ff1e');
  for(let i=0;i<48;i++){
    const x=(i*101+43)%398-199,y=(i*57+9)%349-171;
    const r=i%4===0?1.9:1;
    if(i%7===0)shine(c,x,y,6.8+1.6*Math.sin(t*2.3+i),white);
    else oval(c,x,y,r,r,i%2?'#ffb4df':'#ade8ff');
  }
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    path(c,'M-210 92 Q-168 78 -154 105 Q-120 93 -112 131 Q-68 123 -62 161 Q-26 155 -14 190 H-210Z','#7660bd',4,ink);
    path(c,'M-210 102 Q-168 86 -154 115 Q-119 106 -121 142 Q-67 137 -71 172 Q-40 165 -26 190 H-210Z','#322364');
    path(c,'M-210 124 Q-158 107 -155 143 Q-102 126 -104 164 Q-67 152 -56 190 H-210Z','#1b1543',3);
    c.restore();
  }
  c.save();c.translate(146,-110);c.rotate(-.46);
  oval(c,0,0,19,19,'#d981ff',3);path(c,'M-19 0 Q1 6 18 -4 Q15 18 -1 18 Q-15 17 -19 0Z','#a250cb');
  path(c,'M-20 -4 C-69 8 62 8 20 -4','',8,ink);
  path(c,'M-20 -4 C-69 8 62 8 20 -4','',4,gold);oval(c,-4,-12,6,3,white);
  c.restore();
}

function sleepyMoon(c:C,t:number,startled:boolean) {
  c.save();c.rotate(Math.sin(t*2)*.038);
  oval(c,1,5,49,49,ink);
  oval(c,0,0,49,49,'#f39356',4);
  oval(c,-2,-4,45,43,gold);
  oval(c,-6,-7,41,37,'#fff4a4');
  for(const [x,y,r] of [[-31,-14,7],[16,30,5],[27,25,3],[-23,26,4],[31,-10,5]]) {
    oval(c,x,y,r,r*.77,'#efaa51');
    oval(c,x-.5,y-1,r*.79,r*.59,'#f9ce65');
  }
  for(const sign of [-1,1]) {
    c.save();c.scale(sign,1);
    oval(c,23,10,9,5,'#ff9879');
    if(startled){
      oval(c,14,-3,5,8,ink);oval(c,16,-6,2,2,'#fff');
    }else path(c,'M8 -1 Q15 7 22 -1 L26 0','',4,ink);
    c.restore();
  }
  if(startled)oval(c,0,12,4,6,ink);
  else path(c,'M-6 11 Q0 16 5 11','',3,ink);
  // A long striped sleeping cap, complete with a glow-in-the-dark pom.
  path(c,'M-37 -26 Q-24 -65 21 -59 Q57 -54 60 -27 Q47 -39 39 -24Z','#9278f8',4);
  path(c,'M-24 -39 Q-12 -51 -5 -51 L-10 -33 -29 -30ZM9 -56 L22 -55 25 -31 10 -31Z','#6350bc');
  path(c,'M-39 -29 Q-4 -43 39 -30 Q50 -18 34 -14 Q-4 -25 -35 -13 Q-47 -17 -39 -29Z','#dbfaff',4);
  path(c,'M-34 -24 Q0 -34 34 -24','',4,'#fff');
  oval(c,58,-23,9,9,'#fff5db',3);
  shine(c,57,-25,7,'white');
  c.restore();
}

function rock(c:C,t:number,angle:number,r:number,active:boolean) {
  const x=Math.cos(angle)*r,y=Math.sin(angle)*r;
  c.save();c.translate(x,y);
  if(active){
    const perfect=Math.abs(r-center)<=9;
    oval(c,0,0,26,26,perfect?'#ffd45366':'#58f8ff3b',perfect?4:2,perfect?gold:cyan);
    if(perfect)for(const dx of [-1,1])shine(c,dx*24,-12,7,white);
  }
  c.save();c.rotate(angle+pi/2);c.scale(1,.94+.08*Math.cos(t*17));
  path(c,flare,'#ff4565',4);path(c,'M-14 0 Q-9 -10 -12 -16 L-5 -10 4 -29 8 -12 14 -17 13 0Z',gold);
  c.restore();
  oval(c,0,0,19,19,'#f04a49',3.4);
  path(c,'M-16 -3 C-9 -22 10 -21 16 -5 Q3 2 -16 -3Z','#ffa04a');
  path(c,'M-12 -6 L-5 -2 M12 -6 L5 -2','',3.5,ink);
  oval(c,-7,0,3,3.4,ink);oval(c,7,0,3,3.4,ink);
  path(c,'M-6 11 Q0 4 6 11','',2.6,ink);
  c.restore();
}

function orbit(c:C,t:number,light:number) {
  oval(c,0,0,outside,outside,'#107da2a8',3,cyan);
  oval(c,0,0,inside,inside,'#231c61',3,'#96fcff');
  c.save();c.rotate(t*.06);c.setLineDash([3,8]);
  oval(c,0,0,center,center,'',2,'#8cefff99');c.restore();
  for(let i=0;i<4;i++){
    c.save();c.rotate(angles[i]);
    // Wide docks give the player a place to tap before a rock arrives.
    const color=i===light?gold:cyan;
    path(c,'M85 -18 Q108 -35 137 -24 V24 Q108 35 85 18 Q91 0 85 -18Z',
      i===light?'#ffe258b0':'#00e4ff39',2,color);
    path(c,'M101 -10 L113 0 101 10 M113 -10 L125 0 113 10','',5,ink);
    path(c,'M101 -10 L113 0 101 10 M113 -10 L125 0 113 10','',2.5,color);
    c.restore();
  }
}

const bear:GameFactory=({kin,random,reduced,sound})=>{
  let next=-.47,last=-1;
  const eggs=Array.from({length:shots},(_,i)=>{
    const n=Math.floor(random()*(last<0?4:3));
    const side=last<0?n:n>=last?n+1:n;
    const at=next;
    next+=2.25-i*.056;
    last=side;
    const speed=35+i*1.62;
    return {side,at,speed,entry:at+(160-outside)/speed,
      cue:'Pulse '+dirs[side]+' on the dotted line! The blue ring still counts.'};
  });
  let time=0,index=0,streak=0,hits=0,perfect=0;
  let face=eggs[0].side,angle=angles[face],fired=-1,until=-1,feedback='',value=0;
  let hitLane=0,hitRadius=0,finished=false,wake=-1;
  const radius=()=>160-(time-eggs[index].at)*eggs[index].speed;
  const cue=()=>eggs[index].cue;
  function resolve(ok:boolean){
    const r=radius(),clean=ok&&Math.abs(r-center)<=9;
    hitLane=eggs[index].side;hitRadius=r;
    streak=ok?streak+1:0;
    value=ok?(clean?135:85)+Math.min(streak-1,5)*5:0;
    game.score+=value;
    feedback=ok?(clean?'HUSH! +':'+')+value:'BONK!';
    until=time+.68;
    if(ok){hits++;if(clean)perfect++;game.say=clean?'Right on the dotted line. Sweet dreams!':'A little quieter up here already.';}
    else {wake=time+.72;game.say=index===shots-1?'Oof! What a loud last bonk.':'Oof! Catch the next one in the blue ring.';}
    sound(ok?clean?'great':'good':'miss');
    if(index===shots-1)finished=true;
    else index++;
  }
  function pulse(side:number) {
    if(game.done||finished||side<0||side>3||time-fired<.38)return;
    face=side;fired=time;
    if(reduced)angle=angles[face];
    if(eggs[index].side===face&&radius()<=outside){resolve(true);return;}
    sound('zap');
    game.say=cue();
  }
  const game:Round={
    score:0,say:cue(),result:'',done:false,buttons:[...dirs],hint:'Arrows pulse · Space repeats · Tap a lane',
    button(i,down){if(down)pulse(i);},
    key(key,down){
      if(down)pulse(key===' '?face:dirs.findIndex(d=>key==='Arrow'+d));
    },
    pointer(kind,p){
      if(kind!=='down')return;
      const x=p.x-200,y=p.y-180;
      // The counters sit over the corners of the up and down lanes.
      if((x<=-100 && y<=-138)||(x>=111 && y>=137))return;
      pulse(x*x+y*y<900?face:Math.abs(x)>Math.abs(y)?x>0?3:0:y>0?2:1);
    },
    tick(dt){
      if(game.done)return;
      time+=dt;
      const diff=angles[face]-angle;
      angle+=Math.atan2(Math.sin(diff),Math.cos(diff))*Math.min(1,dt*20);
      if(finished){
        if(time>=until){
          game.done=true;game.result=hits+' of '+shots+' hushed · '+perfect+' perfect';
          game.say=hits===shots?'Twenty soft snores! You tucked the whole sky in.':
            hits?'The moon’s going back to sleep. I’ll keep watch!':'Try pulsing as a fireball reaches the blue ring.';
        }
        return;
      }
      const egg=eggs[index],r=radius();
      if(r<inside)resolve(false);
      // A pulse may intercept between two frames and expire before the
      // next paint. Judge contact at ring entry, across all refresh rates.
      else if(time>=egg.entry && fired+pulseTime>=egg.entry && face===egg.side)resolve(true);
      // Even after a late miss, call the next lane by the time it appears.
      else if(time>=egg.at || (time>=until&&time>=egg.at-.36))game.say=cue();
    },
    draw(c){
      const t=reduced?0:time;
      c.save();c.translate(200,180);c.lineJoin=c.lineCap='round';
      nursery(c,t);orbit(c,t,time-fired<pulseTime?face:-1);
      sleepyMoon(c,t,wake>time);
      box(c,-192,-171,91,32,13,ink,2,'#988cfb');
      const number=finished||time>=eggs[index].at?index+1:index;
      label(c,number+' / '+shots,-146,-155,21,white,0,78);
      box(c,112,138,79,32,13,ink,2,'#8971d6');
      label(c,'RUN '+streak,151,154,20,gold,0,69);
      if(wake<time)label(c,'Zzz',-144,110+Math.sin(t*2)*3,24,'#d2dcff',4,60);
      // The selected side charges, then shatters the meteor on contact.
      if(time-fired<.31) {
        c.save();c.rotate(angles[face]);
        const u=reduced?1:(time-fired)/.31;
        c.globalAlpha=reduced?.55:1-u*.75;
        for(let i=0;i<2;i++) {
          c.lineWidth=4;c.strokeStyle=i?gold:white;
          c.beginPath();c.arc(0,0,76+u*60-i*13,-.33,.33);c.stroke();
        }
        c.restore();
      }
      c.save();c.translate(Math.cos(angle)*69,Math.sin(angle)*69);
      oval(c,0,3,29,29,'#323b88',4);
      oval(c,0,0,28,28,'#8bcfff',3,'#fffce2');
      kin(c,2,0,22,45,t,Math.cos(angle)>0);
      path(c,'M-25 -8 Q-20 -21 -7 -24','',3,'#ffffffaa');
      c.restore();
      if(!finished&&time>=eggs[index].at) {
        const r=radius();
        rock(c,t,angles[eggs[index].side],r,r<=outside);
      }
      if(until>time) {
        const a=angles[hitLane],u=reduced?.42:1-(until-time)/.68;
        const x=Math.cos(a)*hitRadius,y=Math.sin(a)*hitRadius;
        for(let i=0;i<7;i++) {
          const d=i*pi*2/7+t*.5;
          shine(c,x+Math.cos(d)*(19+u*23),y+Math.sin(d)*(19+u*23),9-6*u,value?gold:pink);
        }
        const horizontal=hitLane===0||hitLane===3;
        label(c,feedback,x,horizontal?y-29:y,24,value?gold:pink,5,108);
      }
      c.restore();
    },
  };
  return game;
};
export default bear;
