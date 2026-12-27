/* A moving ink stamp for each fighter. The same artwork flies across the
 * practice ring and live arena. All distances derive from the visible board. */
import { INK, PAPER, FONT_BOOM, letter } from './ink';

type Pen = CanvasRenderingContext2D;
export type Spot = { x:number; y:number; s:number };
type Stamp = [hot:string,cold:string,shape:string,inlay:string,gleam:string];
const stamps:Record<number,Stamp> = {
  // Sun Lion's flaring paw
  1:['#ffdc3f','#ff4c28','M-4 -26L2 -17L14 -23L13 -14L25 -13L19 -6L28 1L19 6L24 16L12 14L13 24L3 18L-5 25L-8 15L-28 17L-18 5L-40 -1L-18 -6L-29 -20L-9 -16Z',
    'M-10 10Q-18 4 -6 -2Q2 -13 9 0Q19 14 4 10Q0 7 -10 10Z M-9 -10a3 4 0 1 0 0 .1 M3 -12a3 4 0 1 0 0 .1 M14 -6a3 4 0 1 0 0 .1','M-6 3L-1 -1'],
  // Star Bear's meteor
  2:['#fff584','#fc892b','M0 -27L9 -10L28 -6L14 7L18 26L0 16L-19 26L-15 7L-28 -6L-9 -10Z',
    'M1 -17L6 -5L20 -3L10 6L13 18L0 11L-13 18L-9 6L-18 -3L-5 -5Z','M-13 -4L-5 -6L-2 -12'],
  // Comet Fox's triple brush
  3:['#ff993b','#e63168','M-39 4L-20 -2L-25 -20Q-8 -11 2 -20Q20 -26 27 0Q19 21 -2 18L-30 23L-19 9Z',
    'M-21 3L2 -8L0 0L16 -4L2 8L-8 8L-4 3Z','M7 -14Q16 -12 19 -4'],
  // Void Owl's eclipse
  4:['#d2b1ff','#7052ef','M-8 -26Q28 -23 23 5Q15 30 -15 22Q10 4 -8 -26Z',
    'M-12 -12L-8 -4L0 0L-8 4L-12 12L-15 4L-23 0L-15 -4Z','M6 -16Q14 -12 15 -6'],
  // Gust Ferret's twister
  5:['#9bffff','#299ae3','M-33 -6Q-3 -7 2 -15Q13 -26 24 -13Q34 1 17 12Q4 24 -29 19L-9 11L-38 9L-16 1Z',
    'M-17 -1L5 -8Q20 -9 13 4L4 6L10 -2ZM-8 12Q11 12 17 6L12 14Z','M12 -15Q20 -14 20 -6'],
  // Shade Bat's night wings
  6:['#fa83ff','#643ddb','M0 -6Q13 -23 32 -20Q19 -17 24 5Q13 1 10 15Q3 10 0 22Q-5 10 -12 15Q-14 1 -24 5Q-19 -17 -32 -20Q-10 -22 0 -6Z',
    'M-11 -11L-2 -4L7 -11L10 0L0 9L-10 0Z','M-5 -2L-4 -1M4 -1L5 -2'],
  // Storm Hare's fork
  7:['#edff79','#ff9e26','M-21 -16L8 -24L3 -9L31 -12L-11 24L-6 8L-28 10L-12 -5Z',
    'M-13 4L6 -9L2 0L16 -5L-4 11L-2 2Z','M-11 -13L-1 -16'],
  // Boulder Boar's chunk of mountain
  8:['#ffbf79','#a2444f','M-20 -15L-4 -24L16 -18L25 -2L17 15L-1 22L-19 15L-26 0Z',
    'M-19 -9L-5 -19L9 -16L-3 -4ZM-17 -4L-2 1L-2 14L-15 9Z','M-12 -11L-5 -15L2 -13'],
  // Iron Rhino's lance
  9:['#a1eeff','#5d71bf','M-26 -18L-6 -10L-1 -21L32 -4L-17 20L-14 7L-32 8L-20 -2Z',
    'M-12 1L-1 -12L19 -5Z','M-1 -11L12 -6'],
  // Thorn Hog's barbs
  10:['#ffde54','#ef4976','M-28 -16L25 -24L-6 -8L32 -6L-22 17L-9 4L-30 1L-6 -10Z M0 11L28 9L-14 26Z',
    'M-15 -2L15 -5L-7 2Z','M-17 -15L4 -18'],
  // Tide Otter's beach pebble in a wave
  11:['#67fcdf','#136bdc','M-25 18Q-7 16 -11 -1Q-10 -27 9 -22Q25 -21 27 -2Q11 -11 17 3Q22 19 3 21Z',
    'M-2 10Q-11 1 0 -6Q12 -9 13 4Q12 14 -2 10Z','M2 -16Q9 -19 15 -14'],
  // Fang Walrus's twin tusks
  12:['#fff2ba','#fcc264','M-26 -24Q1 -26 26 -8Q-7 -15 -21 -1ZM-16 3Q0 15 27 3Q7 25 -18 25Z',
    'M-20 -15L3 -15L-17 -9ZM-11 14L8 15L-10 20Z','M-18 -19L-8 -18'],
  // Deep Mink's diving fish
  13:['#79d4ff','#8f51e7','M-15 1Q-7 -17 5 -12L-3 -21Q12 -23 16 -11Q25 -9 29 0Q14 19 -12 9L-33 20L-26 5L-34 -12Z',
    'M-6 4Q9 9 22 1L9 10ZM12 -5a3 3 0 1 0 0 .1','M-6 -4L2 -8'],
};
const paths = new Map<string,Path2D>();
function plate(d:string) {
  let p=paths.get(d);
  if(!p) { p=new Path2D(d); paths.set(d,p); }
  return p;
}
const spark= 'M0 -16Q2 -2 11 0Q2 2 0 16Q-2 2 -11 0Q-2 -2 0 -16Z';
const guard= 'M0 -29L22 -18L20 3Q14 19 0 28Q-16 18 -20 3L-22 -18Z';
const flare='M0 -25L5 -10L18 -18L12 -5L25 -2L11 4L20 18L5 11L0 24L-5 10L-19 18L-11 4L-25 -2L-12 -5L-18 -18L-5 -10Z';
const fallback:Stamp=['#fff68c','#fb4b64',flare,spark,'M-6 -6L-2 -12'];
const ink=(c:Pen,d:string,fill:string,line=0)=>{
  c.fillStyle=fill;c.fill(plate(d));
  if(line){c.strokeStyle=INK;c.lineWidth=line;c.stroke(plate(d));}
};

function badge(c:Pen,type:number) {
  const [hot,cold,shape,inlay,light]=stamps[type] || fallback;
  ink(c,shape,cold,4);
  ink(c,inlay,hot,1.5);
  c.strokeStyle=PAPER;c.lineWidth=3.4;c.stroke(plate(light));
}

/** Leading cast arrive in a puff of stars. No jump through an adjacent
 * target, even on tightly packed boards. k = 0..1. */
export function entrance(c:Pen,p:Spot,type:number,k:number) {
  if(k<0 || k>=1 || p.s<21)return;
  const [hot,cold]=stamps[type] || fallback;
  c.save();
  c.translate(p.x,p.y);
  c.lineCap='round';c.lineJoin='round';c.globalAlpha*=1-k*k;
  const rad=p.s*(.55+k*.5);
  c.strokeStyle=hot;c.lineWidth=rad*.055;
  c.beginPath();c.arc(0,0,rad*.94,1.3+k,6+k);c.stroke();
  for(let i=0;i<7;i++) {
    const a=i*Math.PI*2/7+k*.9;
    c.save();
    c.translate(Math.cos(a)*rad,Math.sin(a)*rad);
    const scale=rad*(i%2?.008:.012);
    c.scale(scale,scale);
    ink(c,spark,i%2?hot:PAPER);
    c.restore();
  }
  c.translate(-rad*.7,-rad*.47);
  c.scale(rad*.013,rad*.013);
  c.fillStyle=cold;c.beginPath();c.arc(0,0,24,0,Math.PI*2);c.fill();
  badge(c,type);c.restore();
}

/** A streak follows the same path whichever side is firing. Misses peel
 * away before the mark, never flashing a hit on someone who dodged. */
export function shoot(c:Pen,a:Spot,b:Spot,type:number,k:number,miss=false) {
  if(k<0 || k>1)return;
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
  if(d<1)return;
  const [hot,cold]=stamps[type] || fallback;
  const s=Math.min(56,Math.max(14,(a.s+b.s)*.24),d*.38);
  const rise=Math.min(s*.95,d*.18),dir=dx<0?-1:1;
  const arc=(v:number)=>Math.sin(Math.PI*v)*rise+(miss?Math.min(d*.34,b.s)*v*v:0);
  const ease=k*(1.32-.32*k),trail=Math.max(0,ease-.52);
  c.save();c.lineJoin='round';c.lineCap='round';
  c.translate(a.x,a.y);c.rotate(Math.atan2(dy,dx));
  for(let i=0;i<3;i++){
    const offset=i===0?0:(i===1?-.31:.27)*s;
    c.beginPath();
    for(let n=0;n<=6;n++){
      const v=trail+(ease-trail)*(n/6);
      c.lineTo(d*v,-dir*arc(v)+offset);
    }
    c.strokeStyle=i?hot:INK;c.lineWidth=i?s*.075:s*.5;c.stroke();
    if(!i){c.strokeStyle=cold;c.lineWidth=s*.36;c.stroke();c.strokeStyle=hot;c.lineWidth=s*.16;c.stroke();}
  }
  c.translate(d*ease,-dir*arc(ease));
  c.rotate(Math.atan2(-dir*(arc(ease+.03)-arc(ease)),d*.03));
  c.scale(s/43,s/43);
  if(type===2 || type===8)c.rotate(k*3);
  badge(c,type);
  c.restore();
}

/** One tapered fan of ink on a finishing contact. It dims at the edges
 * instead of flashing the screen or hiding silhouettes at the center. */
export function knockout(c:Pen,w:number,h:number,p:Spot,k:number) {
  if(k<0||k>=1||h<60)return;
  c.save();c.translate(p.x,p.y);c.globalAlpha*=Math.sin(Math.PI*Math.sqrt(k))*.7;
  const reach=Math.max(w,h)*1.5;
  const gap=Math.min(h*.42,Math.max(32,p.s*.76));
  c.rotate(k*.19);
  c.beginPath();
  for(let i=0;i<46;i++) {
    c.rotate(Math.PI/23);
    c.moveTo(gap*(1+.65*(i%4)+.85*k),0);
    c.lineTo(reach,reach*(i%2?.04:.013));c.lineTo(reach,-reach*.017);c.closePath();
  }
  c.fillStyle='#180a45';c.fill();
  c.rotate(-.026);c.globalAlpha*=.66;
  for(let i=0;i<13;i++){
    c.rotate(Math.PI*2/13);
    c.beginPath();c.moveTo(gap*(1.5+k),0);
    c.lineTo(reach,reach*.015);c.lineTo(reach,-reach*.022);c.closePath();
    c.fillStyle=i%2?'#ffdd72':PAPER;c.fill();
  }
  c.restore();
}

/** Contact accents. A back or burst can land after a fighter has already
 * fallen, so these are drawn independently of the portrait. */
export function impact(c:Pen,p:Spot,type:number,k:number,blocked=false,finish=false) {
  if(k<0||k>1)return;
  const [hot,cold]=stamps[type] || fallback;
  const r=Math.max(30,Math.min(128,p.s*(finish?1.32:.94)));
  const rad=r*(.45+.83*Math.sqrt(k));
  c.save();c.translate(p.x,p.y);c.lineJoin='round';c.lineCap='round';
  c.globalAlpha*=1-k*k;
  for(let i=0;i<12;i++) {
    c.save();c.rotate(i*Math.PI/6+.23);
    c.translate(rad*(i%3?.84:1.16),0);
    c.scale(r/56,r/56);
    if(i%3)ink(c,'M-14 -2L16 0L-9 4Z',i%2?hot:PAPER,1.5);
    else { c.rotate(-k);ink(c,spark,hot,1.5); }
    c.restore();
  }
  c.scale(rad/28,rad/28);
  if(blocked){
    ink(c,guard,'#3edcffcc',2.3);
    c.strokeStyle=PAPER;c.lineWidth=3.3;c.stroke(plate('M-11 -2L-3 7L11 -9'));
  } else {
    c.globalAlpha*=1-k;
    ink(c,flare,cold,2.3);
    c.scale(.72,.72);ink(c,flare,hot);
    c.rotate(-.6);
    ink(c,'M-36 -13L26 -12L-29 -7ZM-27 -4L35 -3L-19 2ZM-31 7L23 7L-22 13Z',PAPER,1.8);
  }
  c.restore();
}

/** Bounded lettering, including the longer evasion names. */
export function caption(c:Pen,text:string,x:number,y:number,size:number,w:number,color:string,still=false) {
  c.font=size+'px '+FONT_BOOM;
  const width=c.measureText(text).width+size*.35;
  size*=Math.min(1,.85*w/Math.max(1,width));
  const pad=Math.min(w*.48,width*.5+5);
  letter(c,text,Math.max(pad,Math.min(w-pad,x)),y,size,color,{rot:still?0:-.078,outline:Math.max(2,size*.09)});
}
