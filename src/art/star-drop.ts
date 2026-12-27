/* The Wishing Shaft. The controller owns the clock, rail positions and
 * judgments. In particular, a miss never steers the star toward a pad. */
import { drawKinNow } from './totem';

export type DropRow = { x:number; grade?:'perfect'|'good'|'miss' };
type Grade = DropRow['grade'];
type C = CanvasRenderingContext2D;
type Color = string | CanvasGradient;
const ink='#100d29', milk='#fff9d9', sun='#ffdb3e', ice='#57f9ef', coral='#ff6576';
const tau=2*Math.PI;
const level=(i:number)=>65+58*i;
const outlines=new Map<string,Path2D>();
function shape(c:C, d:string, fill:Color, width=0, pen=ink) {
  let p=outlines.get(d);
  if (!p) { p=new Path2D(d); outlines.set(d,p); }
  if (fill) { c.fillStyle=fill; c.fill(p); }
  if (width) { c.lineWidth=width; c.strokeStyle=pen; c.stroke(p); }
}
function oval(c:C,x:number,y:number,w:number,h:number,color:Color,width=0,pen=ink) {
  c.beginPath(); c.ellipse(x,y,w,h,0,0,tau);
  if (color) { c.fillStyle=color; c.fill(); }
  if (width) { c.lineWidth=width; c.strokeStyle=pen; c.stroke(); }
}
function glow(c:C,x:number,y:number,r:number,light:string) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,light);g.addColorStop(1,light.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function shine(c:C,x:number,y:number,r:number,color:string) {
  c.save(); c.translate(x,y); c.scale(r,r);
  shape(c,'M0 -1 Q.09 -.1 .76 0 Q.09 .08 0 1 Q-.09 .09 -.76 0 Q-.09 -.1 0 -1',color);
  c.restore();
}

// Three mineral seams descend from blue tourmaline to rose quartz.
const gems=[
  ['#1bdfe8','#1085c5','#3df5eb','#2364ad','#beffff'],
  ['#bb74fc','#7238cf','#db79ff','#5235ad','#ffe1fd'],
  ['#ff578b','#c42473','#ff899a','#8f2668','#ffe4b4'],
];
function geode(c:C,x:number,y:number,r:number,tone:number,angle:number) {
  const [light,base,tip,dark,edge]=gems[tone];
  glow(c,x,y-12*r,41*r,light+'73');
  for (const [shift,height,tilt] of [[-8,.64,-.53],[9,.53,.66],[0,1,0]]) {
    c.save();c.translate(x+shift*r,y);c.rotate(tilt+angle);c.scale(r*height,r*height);
    shape(c,'M-8 -2 L-8 -25 L-2 -38 L7 -26 L8 -3 L1 1Z',base,2.4);
    shape(c,'M-7 -25 L-2 -36 L1 -23 L-2 -17 L-7 -13Z',tip);
    shape(c,'M1 -23 L-2 -36 L6 -26Z',edge);
    shape(c,'M1 -23 L6 -26 L7 -4 L2 -1Z',dark);
    shape(c,'M-6 -19 L0 -24 L0 -15 L-6 -9Z',light);
    shape(c,'M-6 -25L-3 -31 M-6 -22L-6 -19','',1.8,edge);
    c.restore();
  }
}
function shelf(c:C,y:number,i:number) {
  // The two halves leave the entire playable drop lane unobstructed.
  for (const side of [1,-1]) {
    c.save(); c.translate(side===1?0:400,y); c.scale(side,1);
    shape(c,'M-4 -2 L12 -5 H139 L149 -3 L157 3 L150 13 L132 14 L119 20 L106 15 H82 L76 25 L61 20 L42 22 L34 32 L16 27 L-4 35Z','#191637',2.6);
    shape(c,'M-4 0 L152 1 L148 8 L136 12 L111 10 L101 14 L76 11 L72 18 L40 14 L31 24 L9 18 L-4 22Z','#393367');
    shape(c,'M-4 0 L16 -5 H138 L153 1 L137 5 L91 4 L86 2 L72 6 L-4 7Z','#5c548b');
    shape(c,'M-4 7 L38 6 L30 19 L20 10 L1 15Z M82 5 L107 5 L101 12 L88 10Z','#464079');
    shape(c,'M49 -3 L42 6 L47 10 M116 -2 L122 3 L119 9','',2,'#191738');
    shape(c,'M7 -4H43 M57 -3H79 M122 -3H136 L144 -1','',2,i<2?'#7b9cd0':'#9277bb');
    if ((i+side+2)%3===0) {
      shape(c,'M44 10 Q75 27 95 13 Q106 9 107 22 L105 28','',3.3,'#131634');
      shape(c,'M44 10 Q75 27 95 13 Q106 9 107 22 L105 28','',1.4,'#39a69f');
      shape(c,'M105 24Q112 16 119 21Q115 28 105 24 M74 17Q78 25 67 28Q66 20 74 17Z','#47d5ae',1.6);
    }
    for (let k=0;k<11;k++) {
      const x=6+(k*127+i*21+side*11+70)%125;
      oval(c,x,7+(k*41+i)%6,1+k%3,.9,k%3?'#221b47':'#6f6599');
    }
    const tone=Math.min(2,Math.floor((i+(side===1 ? 0:1))/2));
    geode(c,8,0,.72+(i%2)*.23,tone,.21);
    if ((side===1 ? i : i+1)%2) geode(c,41,-4,.43,tone,-.22);
    else {
      // Tiny luminous mushrooms rooted at the lip.
      for (const [x,h] of [[35,12],[47,7]]) {
        c.fillStyle='#9871ba'; c.fillRect(x-1.5,-h-3,3,h);
        oval(c,x,-h-3,h*.61,h*.39,'#fe7a9a',1.6);
        oval(c,x-2,-h-4,1.5,1.1,milk);
      }
    }
    c.restore();
  }
}

function cavern(c:C) {
  c.save(); c.lineJoin='round'; c.lineCap='round';
  const depth=c.createLinearGradient(0,0,0,360);
  depth.addColorStop(0,'#122044'); depth.addColorStop(.33,'#185079');
  depth.addColorStop(.7,'#4c3180'); depth.addColorStop(1,'#a33d82');
  c.fillStyle=depth;c.fillRect(0,0,400,360);
  glow(c,80,83,128,'#0fbac290');glow(c,339,263,132,'#a252ec90');
  for (const side of [1,-1]) {
    c.save(); c.translate(side===1?0:400,0); c.scale(side,1);
    shape(c,'M0 0 H177 L144 27 L140 52 L132 32 L119 47 L111 98 L89 43 L80 69 L60 49 L0 81Z','#10193ecc');
    shape(c,'M0 0 H148 L121 10 L96 12 L84 37 L72 18 L36 27 L29 56 L0 33Z','#171331');
    shape(c,'M0 360 V97 L25 63 L26 139 L61 103 L67 139 L90 82 L116 222 L130 176 L139 248 L156 236 L171 360Z','#181b4b85');
    shape(c,'M0 360 V175 L25 133 L56 276 L81 247 L91 297 L104 255 L125 326 L147 295 L160 360Z','#271b54b3');
    for(let i=0;i<6;i++) {
      c.save(); c.translate(46+(i*83+side*7)%83,94+i*49);c.rotate(.22-i%3*.27);
      shape(c,'M-8 0 L-7 -19 L0 -34 L8 -18 L9 0Z','#65bdff26');
      shape(c,'M0 -34 L8 -18 L9 0 L-2 0Z','#17163c70');
      c.restore();
    }
    c.restore();
  }
  for (let i=0;i<172;i++) {
    const x=(i*153+14)%400,y=(i*i*7+31*i+7)%358;
    oval(c,x,y,.5+i%3*.34,.5+i%3*.34,i%4?'#ccedff54':'#ffbf837f');
  }
  // A pool recedes behind the last ledge.
  shape(c,'M0 334 Q113 324 181 333 Q257 327 400 331 V360 H0Z','#2e3876');
  for(let i=0;i<25;i++) {
    c.fillStyle=i%3?'#4bb8db70':'#fda9e595';
    c.fillRect((i*109)%363,332+(i*13)%28,5+i%6*4,1.5);
  }
  for (const side of [1,-1]) {
    c.save();c.translate(side===1?0:400,0); c.scale(side,1);
    shape(c,'M-4 298 L22 290 L26 311 L54 319 L71 334 L98 331 L108 348 L142 351 L157 363 H-4Z','#141030',3);
    geode(c,66,351,1.12,side===1?1:2,.21);
    geode(c,101,362,.71,0,.32);
    geode(c,20,345,1.13,side===1?2:1,.13);
    shape(c,'M-3 327 L24 339 L42 328 L51 344 L78 353 L90 348 L116 361 H-3Z','#242053',2.5);
    shape(c,'M-3 335 L24 339 L13 350 L0 352Z M34 339 L42 331 L49 345 L64 355Z','#564887');
    c.restore();
  }
  for(let i=0;i<5;i++)shelf(c,level(i),i);
  // One small work light opposite the Mole's helmet.
  shape(c,'M-2 3Q56 33 123 -2M62 14V24','',3.2);
  shape(c,'M-2 2Q56 31 123 -3','',1.2,'#7c6382');
  glow(c,62,33,32,'#ffa82cbe');
  shape(c,'M55 28H69L67 40H57Z',sun,2.2);
  shape(c,'M52 28L58 22H66L72 28Z M56 40H68V43H56Z','#cf704c',2);
  oval(c,62,34,3.4,4.4,milk);
  shape(c,'M59 25H64','',1.6,'#ffce6c');
  // Mole watches from a timber balcony cut into the upper wall.
  c.save();c.translate(331,0);
  glow(c,0,29,57,'#ffb34c8c');
  drawKinNow(c,14,0,47,40,{t:0,seed:14,still:true});
  shape(c,'M-31 42 L32 41 L28 48 L-28 49Z','#b96348',2);
  shape(c,'M-25 44H-12 M-8 44H14','',1.6,'#ffc067');
  oval(c,-20,42,5.6,3.8,'#ff99ae',2);oval(c,20,42,5.6,3.8,'#ff99ae',2);
  c.restore();
  // A dim opening around the plumb line separates it from the shelves.
  const shaft=c.createLinearGradient(150,0,250,0);
  shaft.addColorStop(0,'#11173300');shaft.addColorStop(.5,'#11132cb8');shaft.addColorStop(1,'#11173300');
  c.fillStyle=shaft;c.fillRect(150,0,100,334);
  c.restore();
}

let plate:HTMLCanvasElement|undefined;
function background(c:C) {
  if (typeof document==='undefined') return cavern(c);
  const m=c.getTransform();
  const scale=Math.min(3,Math.max(1,Math.ceil(Math.hypot(m.a,m.b))));
  if (!plate || plate.width<scale*400) {
    const layer=document.createElement('canvas');
    layer.width=400*scale; layer.height=360*scale;
    const back=layer.getContext('2d');
    if (!back) return cavern(c);
    back.scale(scale,scale); cavern(back); plate=layer;
  }
  c.drawImage(plate,0,0,400,360);
}

function guide(c:C,y:number,dx:number,clock:number) {
  c.save();c.translate(200,y);
  const aligned=Math.abs(dx)<=42, center=Math.abs(dx)<=14;
  const light=center?sun:aligned?ice:milk;
  // The dashed plumb line is fixed. Only the pad moves. Insets at 14 and
  // the four corners at 42 are in exactly the same units as the controller.
  c.fillStyle=aligned?'#48fff532':'#60fff51a';c.fillRect(-42,-17,84,34);
  c.fillStyle=center?'#fff17064':'#ffdb3e36';c.fillRect(-14,-17,28,34);
  shape(c,'M-42 -9V-17H-34 M42 -9V-17H34 M-42 9V17H-34 M42 9V17H34','',2.5,ice);
  shape(c,'M-14 -13V-17H-10 M14 -13V-17H10 M-14 13V17H-10 M14 13V17H10','',2.5,sun);
  c.translate(0,2*Math.sin(clock*6));
  shape(c,'M-5 36L0 30L5 36Z',light,1.6);
  c.restore();
}

function pad(c:C,x:number,y:number,active:boolean,grade:Grade,squash:number) {
  c.save();c.translate(x,y);
  const perfect=grade==='perfect', miss=grade==='miss', good=grade==='good';
  const trim=perfect?sun:miss?coral:good?ice:active?'#6efff3':'#8ba6db';
  const base=perfect?'#eb6825':miss?'#952b62':good?'#097d96':active?'#087aab':'#3a396e';
  if (grade) c.scale(1,.76);
  // Spring and mounting shoe.
  c.save();c.translate(0,26);c.scale(1,1-squash*.3);
  const coil='M-13 -16L11 -12L-11 -7L10 -3';
  shape(c,coil,'',6,ink);shape(c,coil,'',2.5,active?milk:'#aaa4d9');
  shape(c,'M-14 -2H14L17 2H-17Z',base,2);
  c.restore();
  c.translate(0,squash*4);
  if (active) {
    const offset=Math.abs(200-x);
    if (offset<=42) {
      oval(c,0,0,46,14,'',2.2,offset<=14?sun:'#f0ffff');
      oval(c,0,0,49,17,'',2,offset<=14?'#ffdc4866':'#97ffff5e');
    }
  }
  shape(c,'M-42 0V5C-40 16 40 16 42 5V0Z',base,2.5);
  if (!grade) shape(c,'M-35 3V8 M35 3V8 M-21 6V11 M21 6V11','',2,trim);
  oval(c,0,0,42,9.5,trim,2.7);
  oval(c,0,0,35,6,active?'#0086a5':base,1.6);
  if (!grade) {
    oval(c,0,0,14,6.5,active?sun:'#baa7df',1.7);
    oval(c,0,-1,7,3,active?'#fff9be':'#e0d6f8');
    if (active) {
      shape(c,'M-29 -2L-23 0L-29 2Z M29 -2L23 0L29 2Z',milk);
      shape(c,'M-34 -4Q-22 -8 -10 -7','',1.7,'#fff');
    }
  } else {
    oval(c,0,0,15,11,ink,2,trim);
    if (perfect) shape(c,'M0 -9L3 -3L10 -3L5 1L6 8L0 5L-6 8L-5 1L-10 -3L-3 -3Z',sun);
    else shape(c,miss?'M-5 -5L5 5M-5 5L5 -5':'M-6 0L-2 5L7 -5','',3.8,trim);
  }
  c.restore();
}

function flare(c:C,x:number,y:number,grade:Grade,u:number) {
  c.save();c.translate(x,y);
  const color=grade==='miss'?coral:grade==='perfect'?sun:ice;
  c.globalAlpha*=1-u*u;
  const r=16+34*Math.sqrt(u);
  if (grade==='miss') {
    for (const d of [-1,1]) {
      c.save();c.scale(d,1);c.translate(r*.65,-r*.47);
      shape(c,'M0 0L3 -9L7 -4L13 -12','',3.5,coral);
      c.restore();
    }
  } else {
    oval(c,0,0,r,r*.46,'',3*(1-u),color);
    for(let i=0;i<10;i++) {
      const a=(i+.5)*tau/10;
      const dx=Math.cos(a)*r*1.23,dy=Math.sin(a)*r*.76;
      if (i%2 && grade==='perfect') shine(c,dx,dy,9-i%3,milk);
      else oval(c,dx,dy,3,3,i%2?milk:color);
    }
  }
  c.restore();
}

function wish(c:C,y:number,clock:number,grade:Grade,squash:number,falling:boolean) {
  c.save(); c.translate(200,y);
  const miss=grade==='miss', happy=grade==='perfect'||grade==='good';
  glow(c,0,0,33,miss?'#ff7477cb':'#ffca228c');
  c.save(); c.scale(1,falling?1.25:.72);
  shape(c,'M-10 -4 Q-13 -15 -8 -30L-5 -19L-1 -40L4 -20L9 -30L11 -4Z','#ff9335b5');
  shape(c,'M-6 -4L-4 -23L-1 -17L2 -30L7 -5Z','#fff0a6');
  for (let i=0;i<4;i++) {
    const t=(clock*1.3+i*.25)%1;
    shine(c,(i%2?1:-1)*(11+5*t),-10-24*t,4.5*(1-t),milk);
  }
  c.restore();
  c.rotate(Math.sin(clock*4)*.075);
  c.scale(1+squash*.19,1-squash*.29);
  const outline='M-3 -15Q0 -22 3 -15L7 -8L16 -7Q22 -6 17 0L12 5L13 13Q14 20 7 16L0 12L-7 16Q-14 20 -13 13L-12 5L-17 0Q-22 -6 -16 -7L-7 -8Z';
  shape(c,outline,'#ff8a18',4);
  shape(c,'M-3 -15Q0 -22 3 -15L7 -8L16 -7Q22 -6 17 0L11 4L11 13L0 8L-10 13L-11 2L-17 0Q-22 -6 -16 -7L-7 -8Z','#ffe947');
  shape(c,'M-15 -4L-6 -5L-1 -14','',2.6,'#fffdd9');
  for(const d of [-1,1]) {
    oval(c,9*d,4,2.7,1.8,'#ff8057');
    if (happy || Math.sin(clock*3.7)>.991) {
      c.save();c.translate(5*d,0);shape(c,'M-2 1Q0 -3 2 1','',2.1);c.restore();
    } else {
      oval(c,5*d,.5,2.2,3.3,ink);
      oval(c,5*d-.4,-.7,.85,1.1,'#fff');
    }
  }
  if (miss) oval(c,0,5,1.8,2.2,ink);
  else shape(c,'M-2.6 4Q0 8 2.6 4','',1.8);
  c.restore();
}

/** Draw in a 400 × 360 coordinate system. One cached plate plus the
 * movable pieces. Aiming and every landing share the same vertical path. */
export function drawStarDrop(ctx:C,rows:readonly DropRow[],active:number,phase:number,clock:number,reduce:boolean):void {
  const c=ctx,t=reduce?0:clock, y=level(active);
  const current=rows[active], done=active>=5;
  const grade=phase<0 ? undefined : current?.grade;
  const u=phase<0?0:reduce?1:phase;
  const hit=u>=.48, bump=hit && grade!=='miss' ? Math.sin(Math.PI*Math.min(1,(u-.48)*6)) : 0;
  c.save(); c.lineCap=c.lineJoin='round';
  c.beginPath(); c.rect(0,0,400,360); c.clip();
  background(c);
  for(let i=0;i<12;i++) {
    const x=12+(i*79)%386;
    shine(c,x,24+(i*121)%315,3.4+2.4*Math.sin(2*t+i*5),i%2?'#fff8c8':'#9ffbff');
  }
  c.save(); c.setLineDash([4,6]); c.lineWidth=2;
  c.strokeStyle='#fff7c08e'; c.beginPath(); c.moveTo(200,4); c.lineTo(200,328); c.stroke(); c.restore();
  if (current && !hit) guide(c,y,current.x-200,t);
  for (let i=0;i<rows.length;i++) {
    const row=rows[i];
    pad(c,row.x,level(i),i===active && !hit,i===active&&!hit?undefined:row.grade,i===active?bump:0);
  }
  // Settle at the next row's hover position. The rebound stays entirely
  // vertical, so even a late catch never moves the next timing target.
  const travel=Math.max(0,(u-.48)/.52);
  const rebound=grade && grade!=='miss' ? Math.sin(travel*Math.PI)*19 : 0;
  const hover=reduce?0:Math.sin(t*3)*1.5;
  const starY=done?333+hover:!hit?y-33+19*(u/.48)**2+hover*(1-u/.48):
    y-14+39*travel-rebound+hover*travel;
  if (current && hit && grade && !reduce && travel<1) flare(c,grade==='miss'?current.x:200,y,grade,travel);
  wish(c,starY,t,done?'good':hit?grade:undefined,bump,!reduce && phase>=0 && !hit);
  c.restore();
}
