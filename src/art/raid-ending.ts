// A panel from Sun Lion’s field journal. No badges or counters here — the
// receipt beside the art is the only thing that says what actually happened.
import { drawBeast } from './beast';
import { stillInk } from './ink';
import { halo } from './paper-lantern';
import { studio, type Studio, plum, gold, rose, vanilla } from './pair-scenes';
import { defenseRelic, type DefenseArt } from './raid-spoils';
import { KING_TYPE, lore } from '../lore';

export type EndingArt='loot'|'empty'|'retreat'|'defeat';
const skies={
  loot:['#380d6f','#bb2586','#ff9948'],
  empty:['#2441a8','#00adcb','#9fe372'],
  retreat:['#613b9d','#fc8166','#ffde6e'],
  defeat:['#222450','#5050a8','#a08cbb'],
  held:['#123557','#0ca7a9','#8bf789'],
  withdrew:['#381b86','#2b7ad1','#b4b4ff'],
  stolen:['#251949','#694487','#e1657b'],
};
const ice='#9efcff';

function crystal(b:Studio) {
  const {c,shape,star,line,spark,gradient}=b;
  halo(c,0,-3,144,'#fff9a0');
  shape('M0 -88L59 -34L39 42L-3 78L-59 26L-61 -26Z',gradient(-93,70,'#ffe6ee',rose,'#b00a68'),10);
  shape('M0 -88L-22 -27L-61 -26Z M-22 -27L19 -35L-3 78Z','#fff0dc');
  shape('M0 -88L19 -35L59 -34Z M-22 -27L-3 78L-59 26Z','#ee3461');
  shape('M19 -35L39 42L-3 78Z','#8a1169');
  line('M-61 -26L-22 -27L19 -35L59 -34M-3 78L19 -35L0 -88L-22 -27L-3 78','#ffafc9',4);
  star(-50,-57,24,-.19); spark(53,-28,32,'#fffdf9');
}

function emptyBox(b:Studio) {
  const {c,at,shape,box,oval,line,gradient}=b;
  at(0,-30,1,.12,()=>{
    box(-73,-31,146,56,20,gradient(-48,2,'#eb8e41','#751e45'),10);
    box(-63,-19,126,42,14,'#2c1238',7,gold);
  });
  box(-76,-2,153,78,9,gradient(-9,75,'#e0763f','#72193c'),10);
  for(const x of [-46,46])box(x-10,3,20,72,4,gold,6);
  box(-85,-11,168,22,7,gold,8);
  box(-18,-14,37,51,9,'#fff08a',6);
  oval(0,11,7,11,plum);
  // A moth is the only thing in the chest.
  c.setLineDash([4,15]);line('M22 -25Q41 -72 -22 -83Q-59 -90 -19 -123',vanilla,6); c.setLineDash([]);
  at(20,-153,.92,.35,()=>{
    shape('M-5 -8Q-49 -61 -44 -8Q-40 18 -25 9Q-38 34 -9 21L3 6Q41 35 32 8Q65 -15 38 -35Q28 -40 5 -9Z',vanilla,7);
    line('M-7 -11L-17 -35M4 -10L9 -42',plum,5);
    oval(0,0,10,18,'#cc69fd',6);
    oval(-5,-7,3,4,plum);oval(6,-7,3,4,plum);
  });
}

function wayHome(b:Studio) {
  const {shape,box,line,oval,gradient}=b;
  box(-15,-53,30,169,5,gradient(-43,114,'#ffb85b','#b6423f'),8);
  shape('M-97 -8L-28 -72V-43H75L65 37H-28V63Z',gradient(-63,67,vanilla,gold,'#ff772d'),10);
  line('M-76 -6L-41 -36',vanilla,7);
  shape('M-13 -8L18 -33L49 -8H42V21H-7V-8Z',plum);
  oval(16,9,9,10,rose);
}

function brokenCrown(b:Studio) {
  const {shape,oval,line,gradient}=b;
  shape('M-81 -42L-37 -12L0 -74L16 -45L39 -21L75 -53L67 33Q0 65 -67 36Z',
    gradient(-59,44,'#fffaaa','#ffa826','#b75334'),9);
  line('M2 -64L-13 -23L4 -12L-24 14L7 44',plum,9);
  line('M-51 23L-38 28M21 30L54 18',vanilla,6);
  oval(38,0,12,15,rose,7);
}

function guardShield(b:Studio,kin:number) {
  const {c,shape,gradient,spark}=b;
  const shield='M0 -66L64 -48L61 6Q56 53 0 73Q-57 52 -62 6L-65 -48Z';
  shape(shield,gradient(-56,75,'#aaffef','#01bfce','#115395'),10);
  c.save();
  c.clip(new Path2D(shield));
  stillInk(()=>drawBeast(c,kin,0,58,lore(kin).look.wings?77:88,{seed:kin,t:0,still:true}));
  c.restore();
  spark(58,-46,22);
}

function paint(c:CanvasRenderingContext2D,kind:EndingArt|DefenseArt,kin:number,guard?:number) {
  const b=studio(c),{at,shape,box,line,oval,gradient,spark,star}=b;
  const loss=kind==='defeat'||kind==='stolen', exit=kind==='retreat', win=kind==='loot';
  c.lineJoin=c.lineCap='round';
  box(0,0,360,360,0,gradient(0,360,...skies[kind]));
  if(!loss){
    for(let i=0;i<12;i++)at(198,197,1,i*Math.PI/6,()=>shape('M0 -12L-69 -342L9 -342Z','#fff5bd36'));
    halo(c,180,204,210,'#ffef96');
  }
  if(exit||loss) {
    oval(278,95,67,67,loss?'#ded8ff':'#ffed8d');
    line('M179 131H327M258 157H389M221 114H268',loss?'#7773b9':'#fff0ca',9);
    shape('M-30 225L151 115L203 177L260 142L311 186L371 130V375H-30Z',loss?'#312864':'#c14453');
    shape('M-30 214L62 255L221 175L254 220L361 154V375H-30Z',loss?'#140f39':'#672260');
  }
  for(let i=0;i<22;i++) {
    const x=13+(31*i)%352,y=11+(i*131)%335;
    at(x,y,1,loss?.31:i*1.36,()=>{
      if(loss)line('M0 -15V15','#cbccffb3',4);
      else if(exit)oval(0,0,4,4,vanilla);
      else if(i%5) box(-5,-13,11,23,3,[rose,ice,gold,vanilla][i%4],3);
      else star(0,0,15,-.2);
    });
  }
  if(kind==='held'||kind==='stolen'||kind==='withdrew') {
    oval(184,322,132,19,'#130d497a');
    const theft=kind==='stolen';
    at(184,theft?263:242,theft?1.04:1.16,kind==='withdrew'?.09:-.13,()=>defenseRelic(b,kind));
    return;
  }
  const angle=win?-.11:exit?.08:loss?-.12:-.03;
  const lion=kin===KING_TYPE;
  at(144,326,1,angle,()=>{
    stillInk(()=>drawBeast(c,kin,0,0,lion?219:lore(kin).look.wings?178:202,
      {seed:kin,t:0,crown:lion&&!loss,still:true,hp:loss?.1:1}));
    // His grin gives way to a determined little frown in the rain.
    if(loss){
      shape('M-46 -115Q-26 -102 1 -111Q26 -101 44 -118Q43 -77 14 -62L0 -50L-19 -62Q-38 -70 -46 -115Z',vanilla,5);
      line('M-23 -81Q-2 -99 23 -86',plum,7);
      shape('M7 -89L19 -86L12 -75Z','#fffdf7',3);
      shape('M51 -139Q75 -104 54 -102Q34 -106 51 -139Z',ice,5);
    }
    if(loss)at(21,-187,1,.35,()=>{
      box(-35,-13,70,27,12,'#ffebbc',6);
      box(-13,-12,26,24,2,'#e09c7f');
      oval(-21,0,3,4,plum);oval(21,0,3,4,plum);
    });
  });
  shape('M-14 286Q103 307 190 301T377 297V375H-14Z',gradient(296,355,loss?'#5c4d9e':exit?'#ab3359':'#552496','#211536'),7);
  if(!loss){
    star(38,44,18,-.14);spark(67,31,17);
    spark(23,246,28);spark(289,51,24);spark(66,269,15);
  }
  if(win)at(274,236,.99,.35,()=>crystal(b));
  if(win && guard)at(284,72,.88,.16,()=>guardShield(b,guard));
  if(exit)at(263,231,.94,.12,()=>wayHome(b));
  if(loss)at(246,297,1.08,-.16,()=>brokenCrown(b));
  if(kind==='empty')at(261,263,.96,.09,()=>emptyBox(b));
  if(!lion){
    star(51,307,29,-.28);spark(172,326,18);
    line('M84 310H139M87 325H115',vanilla,6);
  }else if(!loss){
    for(const x of [59,176])at(x,306,.9,x===59?.22:-.25,()=>{
      oval(0,0,39,32,'#ffcc64',8);
      oval(0,7,35,19,vanilla);
      line('M-11 9V24M11 9V24',plum,5);
    });
  } else {
    line('M33 335H128M15 312H68M176 352H244',ice,6);
    for(const x of [31,85,324])line(`M${x} 231l-14 45`,'#88aeff',6);
  }
}

// stable() paints the UI into detached elements every block. Draw a panel
// only when it's actually mounted, and give identical panels the same key.
export function fieldPanel(kind:EndingArt|DefenseArt,kin=KING_TYPE,guard?:number) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=360;
  canvas.dataset.sig='ending-'+kind+'-'+kin+(guard?'-guard-'+guard:'');
  canvas.setAttribute('aria-hidden','true');
  queueMicrotask(()=>{
    if(canvas.isConnected)paint(canvas.getContext('2d')!,kind,kin,guard);
  });
  return canvas;
}
