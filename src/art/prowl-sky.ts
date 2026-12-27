/* The flying islands on the scout's folding map. The path is a proposal.
 * No combat stats, rewards or simulated damage on this canvas. */
import { drawKinNow } from './totem';
import { drawGlyph } from '../ui/glyphs';
import { lore } from '../lore';

export type Crossing = {
  actor?:number; asleep:boolean; king:boolean; escort?:number; rival?:number; guard?:number;
  treasure:boolean; blocked:boolean;
};
const outline='#211036';
const cream='#fff6cf';

export function drawCrossing(c:CanvasRenderingContext2D,w:number,h:number,v:Crossing) {
  paintSky(c,w,h,!!v.rival,v);
}

/** The preview and the arena share the horizon. During a fight the live
 * fighters replace both illustration groups on the foreground islands. */
export function paintSky(c:CanvasRenderingContext2D,w:number,h:number,hot:boolean,v?:Crossing) {
  const size=Math.min(w/2.1,h);
  const scale=size/400;
  const x1=w*.234,x2=w*.766,y=h*.55;
  function spot(x:number,y:number,s:number,draw:()=>void) {
    c.save();c.translate(x,y);c.scale(s,s);draw();c.restore();
  }
  function paint(path:Path2D,color:string|CanvasGradient,lw=0,stroke=outline) {
    if(color){ c.fillStyle=color;c.fill(path); }
    if(lw) { c.lineWidth=lw;c.strokeStyle=stroke;c.stroke(path); }
  }
  function oval(x:number,y:number,rx:number,ry:number,color:string,lw=0) {
    const p=new Path2D();p.ellipse(x,y,rx,ry,0,0,Math.PI*2);paint(p,color,lw);
  }
  const shape=(d:string,color:string|CanvasGradient,lw=0,stroke?:string)=>paint(new Path2D(d),color,lw,stroke);
  function wash(from:number,to:number,...colors:string[]) {
    const fill=c.createLinearGradient(0,from,0,to);
    colors.forEach((color,i)=>fill.addColorStop(i/(colors.length-1),color));return fill;
  }
  c.save();
  c.lineJoin='round';c.lineCap='round';
  const sky=hot?['#352863','#9e458e','#ff7771','#ffb56b','#6e4790']:['#17235d','#375cc3','#48ccee','#f8deaa','#8370c1'];
  c.fillStyle=wash(0,h,...sky);c.fillRect(0,0,w,h);
  // Sun through a halo of printing dots and spokes.
  const r=size*.233;
  const halo=c.createRadialGradient(w/2,y-r*.27,0,w/2,y-r*.27,size*.88);
  halo.addColorStop(0,cream);halo.addColorStop(.3,'#ffc05288');halo.addColorStop(1,'#ffad5000');
  c.fillStyle=halo;c.fillRect(0,0,w,h);
  spot(w/2,y-r*.27,scale,()=>{
    for(let i=0;i<26;i++){
      c.rotate(Math.PI/13);
      shape('M0 0 L-52 1210 L80 1210Z','#fff1c318');
    }
    oval(0,0,88,88,'#ffffe1aa');
    oval(0,0,81,81,'#fffbd2');
  });
  for(let row=0;row<8;row++)for(let i=0;i<26;i++)
    oval((i+(row%2)/2)*w/25,row*size/32,(8-row)*.34*scale,(8-row)*.34*scale,'#1a10402a');
  const spark=(x:number,y:number,s:number)=>spot(x,y,s,()=>shape('M0 -16 Q2 -2 11 0 Q2 2 0 16 Q-2 2 -11 0 Q-2 -2 0 -16Z',cream));
  for(let i=0;i<18;i++)spark(((i*71+13)%101)*w/100,((i*47+1)%41)*h/100,scale*(.3+(i%4)*.18));
  const cloud=(x:number,y:number,s:number,fill:string)=>spot(x,y,s,()=>{
    shape('M-130 24Q-134 3 -85 -1Q-85 -43 -38 -34 Q-4 -95 49 -33 Q78 -33 90 1 Q141 3 133 24Z',fill);
    shape('M-96 27H165L42 37H-64Z',fill);
  });
  for(let i=0;i<8;i++)cloud((i+.2)*w/7,h*(.33+.25*Math.cos(3.7*i)),scale*(.4+i%3*.22),'#fffae24d');
  // Tiny distant islands with a lookout, trees, lights and waterfalls.
  for(let i=0;i<5;i++) spot((i+.15)*w/4.3,h*(.61+(i%3)*.055),scale*(.59+i%2*.3),()=>{
    shape('M-63 0H59L22 43L6 41L-6 63L-29 33L-48 29Z','#734688a0');
    shape('M-36 -5L-26 -34L-12 -5M-8 -3V-39L6 -65L21 -39V-3M17 -6L35 -42L53 -6','#714a8dbb');
    oval(0,-4,63,9,'#72549aba');
    shape('M-39 -5H-20L-18 106L-27 128L-30 52L-38 122Z','#ffebcf8a');
    oval(4,-31,4,7,'#fff5bd');
  });
  for(let i=0;i<10;i++)cloud(w*(i+.04)/9,h*(.85+.12*Math.sin(i*4)),scale*(.81+i%3*.36),'#fff5d795');
  if(!v) { c.restore();return; }
  function island(left:boolean) {
    const trim=left?'#53edff':'#ff6581';
    const ground=left?'#58cdd2':'#ec6499';
    const s=left?1:-1;
    c.save();c.scale(s,1);
    shape('M-171 -7L-145 48L-123 48L-114 88L-90 94L-80 126L-26 133L11 167L62 103L84 106L115 59L138 53L161 1Z',
      wash(0,138,'#713374','#332354','#180f35'),8);
    shape('M-121 28L-110 74L-73 96L-50 45L-30 101L6 127L-1 58L88 39L125 34L87 88L58 77L15 136L-8 80L-46 116L-69 88L-83 111L-109 63Z','#915887');
    shape('M-120 18Q-106 28 -83 24L-87 99L-96 74L-101 154L-111 98Z','#77effc',4);
    shape('M-115 29L-106 32L-104 104Z',cream);
    oval(0,1,172,50,ground,9);
    oval(0,-7,169,45,trim,5);
    oval(0,-8,151,36,left?'#a8f4c4':'#ffc490');
    oval(0,-6,105,22,'#4712314a');
    // The flag on the home side of each field makes ownership legible.
    shape('M-134 -21L-153 -133','',8);
    shape('M-151 -125L-206 -122L-182 -102L-203 -81L-145 -84Z',trim,6);
    drawGlyph(c,left?'paw':'den',-166,-105,23,outline,2.6);
    for(let i=0;i<6;i++) {
      const x=i%2?-138+i*4:113+i*4;
      spot(x,10-i%2*8,.85+i*.04,()=>{
        shape('M-16 11Q-35 -12 -11 -13 Q-14 -39 8 -27 Q19 -29 16 -12 Q35 -5 14 12Z',i%2?'#4e9b8c':'#6772b2',4);
        oval(0,-6,5,6,cream);
      });
    }
    c.restore();
  }
  const ground=y+size*.125;
  spot(x1,ground,scale,()=>island(true));
  spot(x2,ground,scale,()=>island(false));
  function jewel(x:number,y:number,s:number,r:number) {
    spot(x,y,s,()=>{
      c.rotate(r);
      shape('M-38 -22L-20 -48H22L40 -22L0 44Z','#fc3e80',6);
      shape('M-30 -21L-16 -44L12 -44L-10 -21Z','#fff0eb');
      shape('M-30 -16H-9L0 33Z','#ffabbf');
      shape('M33 -17H18L1 36Z','#9d265e');
      shape('M-10 -18L14 -18L5 -38Z','#ffb6b7');
    });
  }
  const fighter=(type:number,x:number,enemy:boolean,s:number,king:boolean,asleep=false)=>{
    const height=(lore(type).look.wings ? .32 : .424)*size*s;
    drawKinNow(c,type,x,ground-height*.06,height,{crown:king,asleep,enemy,still:true,seed:type*15+6,t:0});
  };
  if(v.actor) {
    fighter(v.actor,x1-(v.escort ? .055*size : 0),false,1,v.king,v.asleep);
    if(v.escort) fighter(v.escort,x1+.15*size,false,.62,false);
  }
  if(v.rival) {
    fighter(v.rival,x2+(v.guard ? .055*size : 0),true,.98,true);
    if(v.guard)fighter(v.guard,x2-.15*size,true,.62,false);
  } else spot(x2,ground,scale,()=>{
    // An open hoard or an empty nest. A missing report gets a closed chest.
    if(!v.blocked) {
      shape('M-78 -66L-93 -137Q0 -185 93 -137L78 -66Z','#bd5262',9);
      shape('M-66 -66L-76 -124Q0 -163 76 -124L66 -66Z','#481936',5);
      if(v.treasure){
        jewel(-48,-90,.87,-.41);jewel(47,-88,.96,.52);jewel(-1,-132,1.28,.11);
        spark(47,-170,1.4);spark(-60,-126,1.2);
      }
    } else shape('M-85 -62L-87 -80Q-90 -140 0 -140Q88 -140 87 -80L85 -62Z','#f1794b',8);
    shape('M-86 -70H86L74 -5Q-2 14 -74 -5Z','#903254',9);
    shape('M-88 -76H88V-54H-88Z M-69 -53H-51L-49 -7H-66Z M51 -53H69L66 -7H49Z','#ffbb38',5);
    shape('M-24 -68H24V-31L0 -18L-24 -31Z','#ffd93c',6);
    drawGlyph(c,'paw',0,-45,27,outline,2.5);
  });
  // The arc is interrupted by a sign. The open route never aims at a totem.
  const line=new Path2D();
  line.moveTo(x1+size*.2,y);line.quadraticCurveTo(w*.5,y-size*.25,x2-size*.2,y);
  c.save();c.setLineDash([scale*8,scale*19]);paint(line,'',10*scale,outline);paint(line,'',4*scale,cream);c.restore();
  spot(w/2,y-size*.125,scale,()=>{
    const stamp=hot?'#ff6284':v.blocked?'#d1c6fa':'#ffe542';
    oval(0,4,40,40,outline);oval(0,0,40,40,stamp,7);
    drawGlyph(c,v.blocked?'wait':hot?'guard':'prowl',0,0,49,outline,2.6);
  });
  c.restore();
}
