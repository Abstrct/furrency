/* An evening at the floating lookout. Drawn once per cast or scene
 * change. The breathing fireflies are separate, composited by CSS. */
import { drawKinNow } from './totem';
import { drawGlyph } from '../ui/glyphs';
import { drawPin } from '../ui/kin-pins';
import { lore } from '../lore';

export type Cast={type:number; friend?:number; night:boolean; rival:boolean; stars:number; pin:number};
export function hearth(c:CanvasRenderingContext2D,w:number,h:number,v:Cast) {
  const ink='#201337', cream='#fff5be';
  const s=Math.min(w/720,h/420);
  c.save();c.lineJoin='round';c.lineCap='round';
  function wash(y:number,h:number,...stops:string[]) {
    const g=c.createLinearGradient(0,y,0,y+h);
    stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));return g;
  }
  function stamp(x:number,y:number,k:number,fn:()=>void,r=0){
    c.save();c.translate(x,y);c.rotate(r);c.scale(k,k);fn();c.restore();
  }
  function paint(p:Path2D,fill:string|CanvasGradient,line=0,color=ink) {
    if(fill){c.fillStyle=fill;c.fill(p);}
    if(line){c.lineWidth=line;c.strokeStyle=color;c.stroke(p);}
  }
  const path=(d:string,fill:string|CanvasGradient,line=0,color=ink)=>paint(new Path2D(d),fill,line,color);
  function spot(x:number,y:number,rx:number,ry:number,fill:string,line=0){
    const p=new Path2D();p.ellipse(x,y,rx,ry,0,0,2*Math.PI);paint(p,fill,line);
  }
  const glow=(x:number,y:number,size:number,color:string)=>{
    const halo=c.createRadialGradient(x,y,0,x,y,size);
    halo.addColorStop(0,color);halo.addColorStop(1,color.slice(0,7)+'00');
    c.fillStyle=halo;c.fillRect(x-size,y-size,2*size,2*size);
  };
  const star=(x:number,y:number,r:number)=>stamp(x,y,r,()=>{
    path('M0 -18 Q2 -3 13 0 Q2 3 0 18 Q-2 3 -13 0 Q-2 -3 0 -18Z',cream);
  });
  const sky=v.night?['#161341','#36357e','#677bc1','#e1a2ce','#f6cf9e']:v.rival?
    ['#260f47','#75245c','#ec5671','#ffba67','#ffe092']:['#2d2066','#924b9a','#fc8992','#ffbf80','#fff2b8'];
  c.fillStyle=wash(0,h,...sky);c.fillRect(0,0,w,h);
  const x=w*.54,y=h*.27;
  glow(x,y,s*255,v.night?'#a3ecff90':'#ffdd8890');
  spot(x,y,68*s,68*s,cream);
  if(v.night) spot(x+24*s,y-23*s,65*s,65*s,'#494d94');
  for(let i=0;i<45;i++){
    star(w*((i*29)%47)/47,h*(.05+((i*17)%47)/97),s*(.14+i%6*.076));
  }
  for(let i=0;i<9;i++)stamp((i-.3)*w/7,h*(.36+.12*Math.cos(i*2)),s*(.8+i%3*.31),()=>{
    path('M-117 14Q-113 3 -63 4Q-48 -34 -22 -22Q10 -71 45 -21Q86 -25 90 0L158 10L76 15Z','#fff5e336');
    path('M-136 21H38L-60 29Z','#ffced83b');
  });
  for(let i=0;i<6;i++)stamp((i+.19)*w/5.3,h*(.46+.09*Math.sin(i*4)),s*(i%3*.28+.41),()=>{
    path('M-80 -6L-44 31L-28 33L-4 64L19 33L33 37L90 -6ZM-46 0V-46L-31 -69L-14 -46V0M7 0V-26L30 -48L54 -24V0','#563865aa');
    spot(0,-4,83,12,'#493071cc');
    path('M-20 -2L-22 79L-12 45L-7 100L-3 -4Z','#ffefe788');
    for(let j=0;j<3;j++)spot(j*33-34,-20-j%2*12,4,6,cream);
  });
  const ground=h*.79;
  for(let i=0;i<15;i++)stamp(w*i/14,ground+8*s,s*(.4+(i%4)*.19),()=>{
    path('M-130 0H118Q99 -63 66 -49Q24 -128 -32 -75Q-109 -102 -130 0Z','#3b2354');
    path('M-81 -41Q-56 -34 -44 -55M5 -62Q28 -44 39 -62','',5,'#745079');
  });
  c.fillStyle=wash(ground,h-ground,'#c86d66','#592d54','#271439');c.fillRect(0,ground,w,h-ground);
  for(let i=0;i<4;i++) {
    const line=ground+(h-ground)*i*i/16;
    c.fillStyle='#240f38bb';c.fillRect(0,line,w,4*s);
    c.fillStyle='#ffc38099';c.fillRect(0,line+5*s,w,2*s);
  }
  for(let i=0;i<26;i++)spot(w*(i*17%29)/29,ground+(h-ground)*(i*13%31)/31,s*(i%3*17+6),s*1.3,'#ffc89755');
  // A string of paw lanterns, each lit keepsake adds a golden light.
  const strand=(t:number)=>h*(.014+.092*Math.sin(t*Math.PI));
  const cord=new Path2D();cord.moveTo(0,0);
  for(let i=0;i<=40;i++)cord.lineTo(w*i/40,strand(i/40));
  paint(cord,'',5*s);
  for(let i=0;i<9;i++){
    const u=(i+.5)/9;
    stamp(w*u,strand(u),s*(.73+.12*(i%3)),()=>{
      const lit=i<v.stars;
      const color=lit?'#ffeb5d':i%2?'#ff7e93':'#65f1f6';
      path('M0 0V16M0 56V72','',4);
      spot(0,34,19,24,color,4);
      path('M-12 12H12M-12 56H12','',7);
      drawGlyph(c,lit?'star':'paw',0,34,21,ink,2.5);
      glow(0,31,54,lit?'#ffc640aa':'#fffccf48');
    },.12*Math.sin(i*7));
  }
  const friend=v.friend;
  function kin(type:number,x:number,k:number,enemy:boolean,pin=0) {
    const size=s*k*(lore(type).look.wings ? .78 : 1);
    const y=ground+16*s;
    spot(x,y+3*s,size*.71,16*s,'#180e31bb');
    drawKinNow(c,type,x,y,size,{still:true,t:0,seed:type*37,enemy,crown:type===1,lunge:enemy?-.28:.18});
    if(pin)drawPin(c,pin,x-size*.21,y-size*.13,size*.29);
  }
  if(friend)kin(friend,w*.75,v.rival?155:122,v.rival);
  kin(v.type,w*(friend ? .27 : .4),v.rival?155:174,false,v.pin);
  // Copper kettle and two mugs on a tree stump.
  stamp(w*(friend ? .51 : .71),ground+65*s,s,()=>{
    spot(0,10,105,22,'#21133890');
    path('M-94 -28L-89 6Q0 42 89 6L94 -28Z','#844256',6);
    spot(0,-29,94,18,'#ffba6f',6);
    spot(0,-29,76,11,'#cc715f');
    for(const side of [-1,1])stamp(side*52,-31,.85,()=>{
      c.scale(side,1);
      path('M16 -27Q46 -37 37 -15Q34 -6 19 -8','',7);
      path('M-22 -36H22L19 -4Q0 6 -19 -4Z',side===1?'#ff7492':'#67eaff',5);
      spot(0,-36,22,6,cream,4);spot(0,-35,16,4,'#6b394b');
      drawGlyph(c,'paw',0,-17,20,ink,2.4);
      path('M-5 -45Q10 -62 -3 -71Q-16 -80 -2 -94','',6,'#ffecd298');
    });
    path('M-18 -72Q-27 -119 0 -119Q27 -119 18 -72M25 -47Q35 -54 43 -78L56 -81','',8);
    spot(0,-68,34,30,'#d8543c',6);
    path('M-23 -86Q-25 -69 -12 -68','',7,'#ffba5a');
    spot(0,-96,25,7,'#ffba5a',5);
    spot(0,-107,8,7,'#ffd759',4);
  });
  if(v.rival)stamp(w*.5,h*.43,s,()=>{
    path('M-42 -20L-22 -21L-17 -45L4 -32L27 -51L26 -20L51 -8L30 11L41 36L14 35L-6 56L-14 29L-44 32L-31 5L-57 -3Z','#ffe450',6);
    c.fillStyle=ink;c.font='italic 900 34px sans-serif';c.textAlign='center';c.fillText('VS',-2,11);
  },-.15);
  c.restore();
}
