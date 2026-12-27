import type { ChiefLook } from '../game/chief';
import type { Festival, StopId } from '../game/lantern';
import { errands } from '../game/invitations';
import { drawChief } from './chief';
import { drawKin, drawKinNow } from './totem';
import { mix, shade, tint } from './ink';
import { drawGlyph } from '../ui/glyphs';
import { drawLantern, halo } from './paper-lantern';

type Ink = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const ink='#251636', gold='#ffce55', cream='#fff4c3';
const colors=['#f64c63','#4f9df9','#8852da','#fc8d35','#f24c98'];
const stone=['#6c538f','#a16782','#805895','#955071','#6e5080'];
const choose = (i:number) => ((Math.sin(i*392.4+17)*91234)%1+1)%1;
function brush(c:Ink) {
  function paint(p:Path2D,color:Paint,weight=4,line=ink) {
    if(color) { c.fillStyle=color; c.fill(p); }
    if(weight>0) { c.lineWidth=weight; c.strokeStyle=line; c.stroke(p); }
  }
  function path(d:string,color:Paint,weight=4,line=ink) { paint(new Path2D(d),color,weight,line); }
  function oval(x:number,y:number,w:number,h:number,color:Paint,weight=0,line=ink) {
    const p=new Path2D(); p.ellipse(x,y,w,h,0,0,Math.PI*2); paint(p,color,weight,line);
  }
  function box(x:number,y:number,w:number,h:number,r:number,color:Paint,weight=4) {
    const p=new Path2D(); p.roundRect(x,y,w,h,r); paint(p,color,weight);
  }
  return {path,oval,box};
}
function sky(c:Ink,w:number,h:number,night:number) {
  const {oval} = brush(c);
  const g = c.createLinearGradient(0,0,0,h);
  g.addColorStop(0, mix('#412879','#0b1037',night));
  g.addColorStop(.37, mix('#ab5499','#322678',night));
  g.addColorStop(.72, mix('#ff9966','#7153af',night));
  g.addColorStop(1, mix('#f25d75','#252465',night));
  c.fillStyle=g; c.fillRect(0,0,w,h);
  const u=Math.min(w,h*1.16);
  // The moon rises as the invitations go out.
  const mx=w*.80, my=h*(.155-night*.042), r=u*.061;
  halo(c,mx,my,r*3.2,'#ffe595');
  oval(mx,my,r,r,'#fff5c5',r*.07,'#ffc37d');
  oval(mx+r*.28,my-r*.39,r*.16,r*.16,'#f9de9c');
  oval(mx+r*.48,my+r*.13,r*.1,r*.1,'#f9de9c');
  for(let i=0;i<85+night*100;i++) {
    const x=choose(i)*w,y=choose(i+201)*h*.88;
    const s=choose(i+87)*u*.0045;
    if(i%8===0) drawGlyph(c,'star',x,y,s*6,cream,2.2);
    else oval(x,y,s,s,i%2?'#fff8b8d0':'#fff9f9bc');
  }
  // Distant inhabited stacks, clouds and warm windows.
  for(let i=0;i<28;i++) {
    const x=i*w/26-w*.035, base=h*(.72+.24*choose(i+31)), height=h*(.09+.29*choose(i+6)), size=w*(.028+choose(i+9)*.039);
    c.fillStyle=mix('#994672','#35295e',night);
    c.beginPath(); c.moveTo(x-size,base);c.lineTo(x-size*.46,base-height*.88);
    c.lineTo(x,base-height);c.lineTo(x+size*.6,base-height*.91);c.lineTo(x+size,base);c.fill();
    for(let j=0;j<3;j++) {
      const xx=x+size*(j-1)*.25, yy=base-height*.88;
      c.fillRect(xx,yy-u*.03,Math.max(2,u*.011),u*.042);
      if(i%5<=night*5) oval(xx+u*.005,yy-u*.018,u*.002,u*.006,gold);
    }
  }
  for(let row=0;row<3;row++) {
    const a=['#ffa58a','#ee7a8c','#834886'][row], b=['#7768b7','#513890','#251957'][row];
    const color=mix(a,b,night);
    const clouds=Array.from({length:19},(_,i)=>({x:i*w/17, y:h*(.72+.135*row+choose(i+43*row)*.099),s:w*(.054+.053*choose(i+row+133))}));
    for(const hi of [true,false]) {
      for(const {x,y,s} of clouds) {
        oval(x,y+(hi?0:u*.013),s,s*.7,hi?tint(color,.33):color);
        if(!hi) { c.fillStyle=color; c.fillRect(x-s,y+u*.013,s*2,h-y); }
      }
    }
  }
  const vignette=c.createRadialGradient(w*.5,h*.45,u*.23,w*.5,h*.45,Math.hypot(w,h)*.6);
  vignette.addColorStop(0,'#1c0c3d00'); vignette.addColorStop(1,'#1c0c3d75');
  c.fillStyle=vignette; c.fillRect(0,0,w,h);
}
function island(c:Ink,i:number,lit:boolean) {
  const {path,oval,box}=brush(c);
  const rock=stone[i%5];
  path('M-103 -7L-84 32L-65 34L-43 68L-30 54L-16 78L18 68L29 84L46 43L69 48L100 -4Z',shade(rock,.52),5);
  path('M-97 0L-67 14L-43 62L-42 11L-14 10L-19 62L10 47L12 8L44 11L31 69L52 22L73 34L97 -4Z',rock,0);
  path('M-75 9L-52 42L-58 12ZM-8 20L-4 47L5 18ZM34 14L41 19L34 38Z',tint(rock,.19),0);
  oval(0,-5,104,27,lit?'#79b053':'#548a70',5);
  oval(0,-10,95,17,lit?'#d2ec68':'#92ca7c');
  oval(0,-7,77,15,'#5937547a');
  for(const side of [-1,1]) {
    c.save(); c.scale(side,1);
    for(let k=0;k<4;k++) {
      const x=61+k*10, y=2+Math.sin(i*5+k*2)*3;
      const green=k%2?'#227877':'#37a677';
      oval(x,y,10,9,green,2);
      oval(x-1,y-4,6,4,'#9de865');
      if(k%2) { oval(x-2,y-6,4,4,'#fff4bf'); oval(x-2,y-6,2,2,'#ff6547'); }
    }
    path('M69 11Q74 42 54 55Q63 36 57 22Q49 25 47 39L43 13Z','#218977',3);
    box(70,43,7,12,3,'#6c4585',2);
    c.restore();
  }
}
function structure(c:Ink,id:StopId,accent:string,lit:boolean) {
  const {path,box,oval}=brush(c);
  const windowColor=lit?'#ffef92':'#58448c';
  function pane(x:number,y:number) {
    box(x-12,y-15,24,30,8,windowColor);
    path('M'+x+' '+(y-15)+'v30m-12 -15h24','',3);
    if(lit) halo(c,x,y,24,'#ffd76d');
  }
  function roof(x:number,y:number,size:number,color:string) {
    c.save(); c.translate(x,y); c.scale(size,size);
    path('M-75 -2Q-49 -9 -25 -49Q0 -58 25 -49Q49 -9 75 -2L66 11L0 4L-65 11Z',shade(color,.34),5);
    path('M-73 -3Q-44 -13 -24 -52Q-3 -57 23 -52Q46 -13 73 -3Q1 7 -73 -3Z',color,4);
    path('M-48 -20Q-18 -15 48 -20M-36 -35Q-12 -31 36 -35','',3,shade(color,.34));
    path('M-19 -49L-39 -6M19 -49L39 -6','',4,tint(color,.52));
    box(-33,-61,66,12,6,gold,4);
    c.restore();
  }
  function crystal(x:number,y:number,s:number) {
    c.save(); c.translate(x,y); c.scale(s,s);
    path('M-23 -15L0 -55L25 -14L10 1H-12Z','#8658ee',4);
    path('M0 -52L8 -10L23 -15L9 -1Z','#32ffff',0);
    path('M-21 -14L0 -52L-5 -12Z','#e6ffff',0);
    c.restore();
  }
  if(id==='mole') {
    path('M-86 0L-82 -39L-63 -72L-40 -61L-25 -99L13 -108L44 -91L57 -58L74 -65L88 -26L80 1Z','#68558b',6);
    path('M-78 -40L-62 -68L-44 -52L-51 -28L-66 -46L-74 -19ZM-29 -86L11 -104L42 -90L18 -67ZM45 -48L68 -60L85 -28L71 -24Z','#a689ac',0);
    crystal(-38,-73,.97); crystal(-61,-59,.55); crystal(25,-93,.67);
    box(-49,-60,100,65,6,'#281832',5);
    for(const x of [-48,38]) box(x,-59,16,62,2,'#ce6e46',4);
    box(-59,-70,119,21,4,'#f8a555',5);
    for(const x of [-48,49]) oval(x,-60,4,4,ink);
    path('M-42 15L-13 -30M42 15L13 -30','',6,'#ffd485');
    box(-33,-40,66,30,8,'#617dbc');
    box(-37,-46,74,12,4,'#79adcc');
    for(const x of [-19,19]) oval(x,-8,8,8,'#443368',3);
    crystal(0,-43,.56); crystal(-15,-39,.38);
  } else if(id==='flowers') {
    for(const x of [-61,56]) {
      box(x,-79,8,74,3,cream);
      oval(x+3,-3,16,16,'#ad603b',4); oval(x+3,-3,8,8,gold,3);
    }
    box(-68,-43,136,34,5,'#ee9576');
    path('M-58 -24H59M-47 -36V-15M44 -36V-15','',3,'#924a50');
    for(let i=0;i<11;i++) {
      const x=i*11-55, y=-41-17*(i%2)-7*choose(i+300);
      oval(x,y,16,14,'#279076',3);
      const col=[gold,'#ff70bb',cream,'#c5b5ff'][i%4];
      for(let j=0;j<5;j++) oval(x+8*Math.cos(1.257*j),y+8*Math.sin(1.257*j),6.5,6.5,col);
      oval(x,y,6,6,'#ff9339',2);
    }
    box(-76,-107,152,31,8,cream);
    for(let i=0;i<7;i++) {
      const x=-77+i*22;
      path('M'+x+' -92l14 -28h18l-10 28v7q-11 16 -22 0Z',i%2?cream:accent,3);
    }
    box(-66,-126,136,12,6,'#ffb954');
    oval(-3,-134,17,17,cream,4); drawGlyph(c,'sun',-3,-134,26,'#ee5535',3);
  } else if(id==='rush') {
    box(-43,-65,86,65,7,'#668de0',5);
    pane(-20,-34); pane(20,-34);
    roof(0,-60,.91,accent);
    crystal(0,-109,1.06);
    crystal(-56,-1,.76); crystal(54,-1,.96);
  } else {
    const mail=id==='delivery';
    box(-59,-65,118,66,7,'#ffd58d',5);
    box(-62,-12,124,14,5,'#dd7752',4);
    box(-14,-42,28,44,10,'#8a455c',4);
    oval(7,-19,3.5,3.5,gold);
    pane(-37,-33); pane(37,-33);
    if(!mail) box(29,-120,22,51,3,'#b55248',4);
    roof(0,-64,1.13,accent);
    if(mail) {
      box(-40,-115,80,48,5,cream,5);
      path('M-38 -111L0 -80L38 -111M-37 -69L-14 -92M37 -69L14 -92','',4);
      oval(0,-84,8,8,accent,3);
      path('M0 -134V-172L46 -160L0 -146',accent,4);
    } else {
      for(const x of [-48,-43,-32]) oval(-x,-122-(x+48)*2,9,9,'#ffefc9ad');
      oval(-7,-99,47,27,'#fb963d',5); oval(-8,-105,39,17,'#ffda73');
      path('M-32 -103Q-30 -113 -23 -118M-13 -96Q-13 -108 -3 -115M8 -96Q9 -105 17 -109','',6,'#bd582d');
    }
  }
  // Freestanding lantern post lights up when the envelope reaches its guest.
  const side = id==='mole'||id==='rush' ? -1 : 1;
  const x=74*side;
  box(x-4,-78,8,72,2,'#935363',3);
  box(x-14,-79,28,7,2,gold,3);
  drawLantern(c,{shape:0,color:1,mark:0},x+10*side,-53,37,lit);
}

function bridge(c:Ink,x:number,y:number,tx:number,ty:number,lit:boolean) {
  const {oval}=brush(c);
  const len=Math.hypot(tx-x,ty-y);
  c.save(); c.translate(x,y); c.rotate(Math.atan2(ty-y,tx-x));
  const width=Math.min(len*.08,13);
  for (const sign of [-1,1]) {
    c.fillStyle=ink; c.fillRect(0,width*(sign-.23),len,width*.46);
  }
  for(let i=1;i<18;i++) {
    const step=len/18;
    c.fillStyle=i%2?'#9e5f57':'#d9855c'; c.fillRect(step*i,-width,step*.86,width*2);
    c.fillStyle='#ffcf8c'; c.fillRect(step*i,-width,step*.3,width*2);
    if (i%3===0) {
      const x=step*i, y=(i%2?1:-1)*width;
      if(lit) halo(c,x,y,width*2,gold);
      oval(x,y,width*.53,width*.53,lit?'#fff5a4':'#85a5d0',width*.25);
    }
  }
  c.restore();
}
export interface Village {
  look:ChiefLook;
  companion:number;
  festival:Festival;
}

export function village(c:Ink,w:number,h:number,state:Village) {
  const {festival:{invited,lantern},look,companion}=state;
  const scale=Math.min(w*.286,h*.279)/210;
  c.save(); c.lineCap='round'; c.lineJoin='round';
  sky(c,w,h,invited.length/5);
  const cx=w*.5,cy=h*.561;
  errands.forEach(({x,y,id})=>bridge(c,cx,cy,x*w,y*h,invited.includes(id)));
  const {oval}=brush(c);
  errands.forEach(({x,y,id},i)=>{
    const lit=invited.includes(id);
    c.save(); c.translate(x*w,y*h); c.scale(scale,scale);
    if (lit) halo(c,0,-45,161,'#ffe588');
    island(c,i,lit);
    structure(c,id,colors[i],lit);
    c.restore();
  });
  c.translate(cx,cy); c.scale(scale*1.11,scale*1.11);
  island(c,3,true);
  oval(0,-5,80,18,'#ff9869',4); oval(0,-8,75,13,'#ffed97');
  drawChief(c,look,-30,-57,116);
  drawKinNow(c,companion,42,1,55,{t:0,seed:7,still:true,crown:companion===1});
  drawLantern(c,lantern,46,-91,52);
  c.restore();
}

export const paradeDuration = 4.7;
// Frame the Chief, moon and player's lantern even at the final still.
const skyline = [
  [.052,.26,.046], [.152,.105,.069], [.234,.25,.038], [.105,.42,.08],
  [.345,.208,.033], [.31,.342,.063], [.22,.522,.04], [.05,.58,.027],
  [.445,.3,.045], [.263,.07,.047], [.71,.163,.034], [.82,.316,.045],
  [.753,.445,.07], [.936,.173,.056], [.952,.365,.032], [.887,.534,.06],
];

// Keep a single backdrop and six small paper cutouts for the brief animation.
// The final frame, poster and reduced-motion view are painted at native detail.
export function paradeArt(w:number,h:number,design:Festival['lantern']) {
  const backdrop=document.createElement('canvas');
  backdrop.width=w; backdrop.height=h;
  sky(backdrop.getContext('2d')!,w,h,1);
  const lights=Array.from({length:6},(_,color)=>{
    const c=document.createElement('canvas');
    c.width=c.height=256;
    drawLantern(c.getContext('2d')!,{...design,color},128,128,116);
    return c;
  });
  return {backdrop,lights,design};
}

/** The same illustration is staged for the live parade and a wide souvenir. */
export function procession(c:Ink,w:number,h:number,state:Village,seconds=paradeDuration,art?:ReturnType<typeof paradeArt>) {
  const u=Math.min(w,h*1.28), {look,companion,festival}=state;
  const portrait=art ? drawKin : drawKinNow;
  const {path,oval}=brush(c);
  c.save(); c.lineCap='round'; c.lineJoin='round';
  if(art) c.drawImage(art.backdrop,0,0);
  else sky(c,w,h,1);
  const remaining=paradeDuration-seconds;
  for(let i=0;i<skyline.length;i++) {
    const [left,top,width]=skyline[i];
    const s=u*width;
    const y=h*(top+remaining*(.051+.032*choose(i))), x=w*left;
    const r=s*128/116;
    if(art) c.drawImage(art.lights[i%6],x-r,y-r,2*r,2*r);
    else drawLantern(c,{...festival.lantern,color:i%6},x,y,s);
  }
  for(const sign of [-1,1]) {
    c.save(); c.translate(w/2,h*.725); c.scale(sign*u*.00165,u*.00165);
    path('M-42 0Q-118 -12 -215 18L-241 96H0V0Z','#396377',5);
    path('M-90 2L-215 22L-218 30L-86 10Z',gold,2);
    c.restore();
  }
  c.save(); c.translate(w*.5,h*.726); c.scale(u*.0039,u*.0039);
  island(c,1,true); c.restore();
  const feet=h*.73;
  const hop=Math.sin(seconds*7)*u*.006*Math.min(1,(paradeDuration-seconds)*2);
  const size=.253*u;
  drawChief(c,look,w*.44,feet-size*.52+hop,size,0);
  portrait(c,companion,w*.615,feet,.119*u,{t:0,seed:2,still:true,crown:true});
  const flight=Math.min(1,seconds/4);
  drawLantern(c,festival.lantern,w*.61,h*(.42-.17*flight),u*.15);
  // A curved balcony follows the line of the five small guests.
  c.save(); c.translate(w*.5,h*.867+u*.026); c.scale(u/1000,u/1000);
  path('M-428 -38Q0 33 428 -38L402 21Q0 104 -402 21Z','#992e5b',6);
  path('M-428 -38Q0 33 428 -38L405 -60Q0 5 -405 -60Z','#ffd283',5);
  path('M-415 -9Q0 65 415 -9L409 5Q0 80 -409 5Z','#ff9952',5);
  for(let i=-5;i<=5;i++) {
    const x=i*73;
    oval(x,35-.000224*x*x,9,9,'#fff1a6',4);
  }
  c.restore();
  for(let i=0;i<5;i++) {
    const id=festival.invited[i];
    const guest=errands.find(e=>e.id===id)?.guest;
    if(!guest) continue;
    const progress=Math.min(1,Math.max(0,(seconds-i*.56)/.9));
    if(!progress) continue;
    const x=w*.5+(i-2)*u*.161+(i%2?-1:1)*w*.65*(1-progress)**2;
    const y=h*.867+u*(.018*Math.cos((i-2)*1.55)-.04*Math.abs(Math.sin(progress*Math.PI*3)));
    oval(x,y,u*.066,u*.013,'#2414327c');
    // If the host has the crown, Owl marches in their place.
    portrait(c,guest===companion?4:guest,x,y,u*.096,{t:0,seed:i+3,still:true});
  }
  c.restore();
}
