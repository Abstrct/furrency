import { AIR, DEPTH, FOOD, LANDING_FACTOR, PERFECT_WINDOW, WIDTH, type Block, type Cavern, type Lunch } from '../game/arcade';
import { INK, letter, ctx2d } from './ink';
import { drawGlyph } from '../ui/glyphs';
import { drawKin } from './totem';
import { layer, type Hit } from './stage';

type C = CanvasRenderingContext2D;
const tileColors: Record<Block, string> = { clay:'#663b59', stone:'#464067', air:'#087f98', ruby:'#9e2265', gold:'#a3531a', fossil:'#5c478e' };
function box(c:C, x:number,y:number,w:number,h:number,r:number|number[],fill:string,lw=0,ink=INK) {
  c.beginPath(); c.roundRect(x,y,w,h,r); c.fillStyle=fill; c.fill();
  if (lw) { c.lineWidth=lw; c.strokeStyle=ink; c.stroke(); }
}
function oval(c:C, x:number,y:number,w:number,h:number,fill:string,lw=0) {
  c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2); c.fillStyle=fill; c.fill();
  if (lw) { c.lineWidth=lw; c.strokeStyle=INK; c.stroke(); }
}
function block(c:C, b:Block) {
  const color=tileColors[b];
  box(c,-48,-48,96,96,14,color,3);
  box(c,-42,-42,84,12,6,'#ffffff22'); box(c,-42,28,84,15,6,'#1f092447');
  if (b==='air') {
    oval(c,0,0,34,34,'#66f7ef',5); oval(c,0,3,27,27,'#0e9abf');
    oval(c,-12,-16,11,5,'#fff'); oval(c,14,11,5,5,'#75ebff');
    letter(c,'+5',0,4,34,'#fff',{outline:5,shadow:'none'});
  } else if (b==='clay') {
    for (let i=0;i<7;i++) oval(c, -32 + (i*41)%65, -25+(i*37)%54, i%3+3, i%3+2,i%2?'#cc876e':'#452642');
  } else if (b==='stone') {
    c.fillStyle='#9592af'; c.beginPath();
    c.moveTo(-35,16); c.lineTo(-17,-29); c.lineTo(13,-34); c.lineTo(35,8); c.lineTo(23,30); c.lineTo(-22,30); c.closePath(); c.fill();
    c.strokeStyle=INK; c.lineWidth=5; c.stroke();
    box(c,-15,-20,23,6,3,'#dad9ee');
    letter(c,'−3',0,7,31,'white',{outline:5,shadow:'none'});
  } else if (b==='fossil') {
    c.beginPath();
    for(let i=0;i<85;i++) c.lineTo(.39*i*Math.cos(i/6),.39*i*Math.sin(i/6));
    c.lineCap='round'; c.lineWidth=17; c.strokeStyle=INK; c.stroke();
    c.lineWidth=10; c.strokeStyle='#ffe5ba'; c.stroke();
    oval(c,24,-20,8,8,'white');
  } else if (b==='gold') {
    // Three stacked ingots keep gold distinct from the ruby in grayscale.
    for (const [x,y] of [[-20,12],[20,12],[0,-13]]) {
      c.beginPath(); c.moveTo(x-17,y+12); c.lineTo(x-11,y-12);
      c.lineTo(x+11,y-12); c.lineTo(x+17,y+12); c.closePath();
      c.fillStyle='#ffb009'; c.fill(); c.strokeStyle=INK; c.lineWidth=5; c.lineJoin='round'; c.stroke();
      box(c,x-10,y-8,20,7,3,'#fff8a0'); box(c,x-13,y+5,26,4,2,'#ea6606');
    }
    drawGlyph(c,'star',26,-20,23,'#fff8aa',3);
  } else {
    const shades=['#ffe9ff','#ff77c3','#ae0053','#ff2286'];
    const vertices=[[0,-39],[31,-6],[0,36],[-31,-6],[0,-39]];
    c.beginPath(); for(const [x,y] of vertices)c.lineTo(x,y); c.lineWidth=9; c.lineJoin='round'; c.strokeStyle=INK; c.stroke();
    shades.forEach((col,i)=>{ c.beginPath(); c.moveTo(-6,-6); c.lineTo(vertices[i][0],vertices[i][1]); c.lineTo(vertices[i+1][0],vertices[i+1][1]); c.fillStyle=col; c.fill(); });
    oval(c,-10,-15,6,6,'#fff');
  }
}

/** A static stamp, shared by the score receipt and the route viewer. */
export function blockStamp(kind:Block) {
  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = 80;
  stamp.setAttribute('aria-hidden', 'true');
  const c = ctx2d(stamp);
  c.translate(40,40); c.scale(.8,.8);
  block(c,kind);
  return stamp;
}

/** The index of the tunnel row stays fixed during a tap. The Mole springs across the top. */
export function cave(c:C,w:number,h:number,t:number,game:Cavern,shadow:number[],hits:Hit[],cache:Map<string, HTMLCanvasElement>,x:number) {
  const cell=Math.min(w/(WIDTH+.14),h/4.32), mid=(i:number)=> w/2+(i-3)*cell;
  const row=cell*1.8;
  c.fillStyle='#17112f'; c.fillRect(0,0,w,h);
  for (let i=game.depth;i<DEPTH && row+(i-game.depth-.5)*cell<h;i++) {
    const y=row+(i-game.depth)*cell;
    game.rows[i].forEach((b,j)=>{
      const selectable=i===game.depth && Math.abs(j-game.position)<=1;
      c.save(); c.translate(mid(j)-.5*cell,y-.5*cell);
      layer(c,cache,b,cell,cell,cc=>{ cc.translate(cell/2,cell/2); cc.scale(cell/100,cell/100); block(cc,b); });
      if (selectable) {
        const danger=game.preview(j-game.position)?.endsRun;
        box(c,1,1,cell-2,cell-2,cell*.13,'#ffe24615',3,danger?'#ff4a58':'#ffda3e');
        c.save();
        c.translate(cell*.205,cell*.795);
        oval(c,0,0,cell*.187,cell*.187,INK);
        if (danger) drawGlyph(c,'warn',0,0,cell*.31,'#fff',3);
        else {
          c.rotate((game.position-j)*Math.PI/4);
          c.scale(cell/100,cell/100);
          c.beginPath(); c.moveTo(0,-10); c.lineTo(0,10);
          c.moveTo(-8,2); c.lineTo(0,10); c.lineTo(8,2);
          c.lineCap=c.lineJoin='round'; c.lineWidth=4; c.strokeStyle='#ffe375'; c.stroke();
        }
        c.restore();
        hits.push({x:mid(j),y,r:cell*.62,id:String(j-game.position)});
      }
      if (j===shadow[i]) oval(c,cell*.81,cell*.2,cell*.115,cell*.115,'#e4dcff',2);
      c.restore();
    });
  }
  const bottom=row+(DEPTH-game.depth-.5)*cell;
  if (bottom<h) {
    box(c,0,bottom,w,h-bottom,0,'#382267');
    letter(c,'THE BOTTOM!',w*.5,bottom+.6*cell,cell*.55,'#ffda3e');
  }
  const mx=mid(x);
  oval(c,mx,cell*1.26,cell*.53,cell*.085,'#060518');
  drawKin(c,14,mx,cell*1.28,cell*.81,{t,seed:4});
  for (let i=0;i<AIR;i++) box(c,w*.025+i*w*.095,2,w*.088,cell*.105,2,i>=game.air?'#524672':game.air<4?'#ff535f':'#65fff4');
}

function ingredient(c:C,kind:string,x:number,y:number,w:number,u:number) {
  c.save(); c.translate(x,y); c.scale(w/200,u/20);
  if(kind==='Toast'||kind==='Bun') {
    const top=kind==='Bun';
    box(c,-99,top?-42:-11,198,top?54:24,top?[70,70,14,14]:12,'#df732b',5);
    box(c,-91,top?-36:-7,182,top?34:13,top?30:6,'#ffbf55');
    for(let i=0;i<12;i++) oval(c,i*13-72,top?-12-(i*17%21):0,3,2,'#ffeb9f');
  } else if (kind==='Lettuce') {
    for(let i=0;i<7;i++) oval(c,i*30-90,Math.sin(i*2)*3,22,13,'#7ecb39',4);
    box(c,-96,-9,194,14,7,'#8dd935'); box(c,-74,-8,140,4,2,'#e6ff8c');
  } else if (kind==='Cheddar') {
    box(c,-107,-10,214,18,6,'#ffac04',4);
    for(const px of [-86,-63,42,81]) box(c,px,0,15,Math.abs(px)%18+11,7,'#ffac04',3);
    box(c,-102,-5,205,13,6,'#ffb914'); box(c,-99,-7,192,5,2,'#fff182');
  } else if (kind==='Egg') {
    oval(c,0,0,107,13,'#fffdee',4); oval(c,-25,-7,23,12,'#ffac00',3); oval(c,-30,-12,8,3,'#fff4b0');
  } else {
    const [color,light,n]=kind==='Tomato'?['#ea3039','#ff8f4b',2] as const:kind==='Pickles'?['#58af56','#c7fb66',4] as const:['#b5715f','#fdd6b0',3] as const;
    for(let i=0;i<n;i++) {
      const px=-100+(i+.5)*200/n;
      box(c,px-102/n,-11,205/n,22,11,color,4);
      box(c,px-80/n,-8,150/n,6,3,light);
    }
  }
  c.restore();
}

export function kitchen(c:C,w:number,h:number,t:number,g:Lunch,cache:Map<string,HTMLCanvasElement>) {
  const u=h/21, base=h-u*1.7;
  layer(c,cache,'kitchen',w,h,cc=>{
    const bg=cc.createLinearGradient(0,0,0,h);
    bg.addColorStop(0,'#542454'); bg.addColorStop(.65,'#fc8041'); bg.addColorStop(1,'#ffc651');
    cc.fillStyle=bg; cc.fillRect(0,0,w,h);
    for(let i=0;i<14;i++) for(let j=-1;j<6;j++)
      box(cc,w*(j+(i%2)*.5)*.202,i*h*.073,w*.197,h*.068,6,'#290b283b');
    box(cc,0,base-u*.6,w,h,0,'#723339',6);
    for(let i=0;i<4;i++) box(cc,0,base+u*i*.56,w,u*.065,1,'#df8755');
    oval(cc,w*.5,base+u*.78,w*.36,u*.74,'#b980be',4); oval(cc,w*.5,base+.49*u,w*.35,u*.58,'#fff4dd',4);
  });
  drawKin(c,15,w*.16,base-u*.58,Math.min(w*.32,h*.41),{t,seed:10});
  const target=base-g.layers.length*u;
  if(!g.ended) {
    const x=(g.falling?.x??g.moving)*w;
    const limit=g.top.width*LANDING_FACTOR;
    const inRange=Math.abs(x/w-g.top.x)<=limit;
    const y=u*3.1+(target-u*3.1)*Math.pow((g.falling?.elapsed??0)/.27,2);
    c.save(); c.setLineDash([6,5]); c.beginPath(); c.moveTo(x,y); c.lineTo(x,target); c.lineWidth=3;
    c.strokeStyle=inRange?'#c9ff8d':'#ffd8cb'; c.stroke(); c.restore();
    const barY=target-u*.33;
    box(c,w*(g.top.x-limit),barY-3,w*limit*2,6,3,'#ffedce',2);
    box(c,w*(g.top.x-PERFECT_WINDOW),barY-6,w*PERFECT_WINDOW*2,12,5,'#abff44',2);
    if (g.last?.missed && !g.falling) {
      const marker = g.last.x*w;
      drawGlyph(c,'close',marker,barY,16,INK,8);
      drawGlyph(c,'close',marker,barY,16,'#fff',4);
    }
    ingredient(c,FOOD[g.layers.length],x,y,g.top.width*w,u);
  }
  g.layers.forEach((v,i)=>ingredient(c,v.ingredient,v.x*w,base-i*u,v.width*w,u));
}
