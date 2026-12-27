/* A souvenir tableau above the receipt, or inside the practice ring. The
 * three puzzles have their own punch lines. Only live loot contains shards. */
import { drawChief } from './chief';
import type { ChiefLook } from '../game/chief';
import { drawKinNow } from './totem';
import { studio, type Studio, plum, vanilla, rose, gold } from './pair-scenes';
import { halo } from './paper-lantern';
import { lore } from '../lore';

type Pen = CanvasRenderingContext2D;
export type DefenseArt='held'|'withdrew'|'stolen';
export type Spoils = {look: ChiefLook; pal:number} & (
  { kind:'practice'; chapter:number; stars:number } |
  { kind:DefenseArt } |
  { kind:'loot'|'empty'|'retreat'|'defeat'; seized:number }
);
const snow='#fffbe7';
const turquoise='#80f6ef';

/** After the last defender falls, the porch stays lit. The little Den
 * is part of the cached scenery, not a fighter or a claim indicator. */
export function waitingDen(c:Pen,x:number,y:number,size:number) {
  const {at,shape,oval,line,box,gradient,spark,heart}=studio(c);
  c.save();c.lineJoin=c.lineCap='round';
  at(x,y,size/320,0,()=>{
    halo(c,0,13,168,'#fff1c4');
    shape('M-143 52L-68 112L-41 107L-13 144L24 105L51 119L139 52Z',
      gradient(50,145,'#805296','#2a2148'),9);
    shape('M-95 77L-13 138L-43 80L32 89L12 130L81 81Z','#522d70');
    oval(0,47,143,34,turquoise,9);
    oval(0,44,130,23,'#2388ad');
    shape('M-100 41V-35L-25 -82H29L102 -33V42Q26 68 -100 41Z',
      gradient(-61,48,'#ffca81','#fb7b50'),8);
    box(53,-105,33,70,5,'#d65d60',7);
    box(47,-112,44,19,4,'#ffc288',7);
    for(const [dx,dy,r] of [[74,-128,8],[89,-144,10],[111,-143,6]])oval(dx,dy,r,r,snow);
    shape('M-127 -31Q-92 -48 -66 -105L-45 -72Q-12 -105 23 -77L57 -107L77 -67Q99 -40 126 -33L116 -4L76 -22L67 -12Q-1 -53 -64 -12L-78 -21L-120 -9Z',
      gradient(-97,-4,turquoise,'#0093bb','#335bae'),9);
    line('M-97 -42L-75 -61M-38 -66Q-10 -83 12 -71M47 -74L54 -82',snow,6);
    shape('M-37 56V15A37 37 0 0 1 37 15V56Z','#653256',8);
    shape('M-26 53V19A26 26 0 0 1 26 19V53Z',gradient(-2,55,'#f77046',gold,snow));
    for(const side of [-1,1]) {
      oval(side*70,13,16,16,gold,6);
      at(side*70,13,1,0,()=>line('M-14 0H14M0 -14V14',plum,4));
      spark(side*132,-58,14,snow);
    }
    heart(0,-56,21,-.1,rose);
    shape('M-27 53H28L53 68H-50Z','#ffe5a0');
    halo(c,0,28,64,'#fff2b2');
  });
  c.restore();
}

function jewel(b:Studio) {
  const {shape,line,spark,gradient}=b;
  shape('M0 -82L53 -27L37 34L-2 82L-49 36L-60 -28Z',gradient(-70,72,'#ffdfed','#ff4576','#8a1559'),9);
  shape('M0 -82L-22 -23L-60 -28ZM-22 -23L18 -32L-2 82Z','#ffe9e0');
  shape('M-22 -23L-49 36L-2 82Z','#ff749e');
  shape('M18 -32L37 34L-2 82Z','#b11262');
  line('M-60 -28L-22 -23L18 -32L53 -27M-22 -23L-2 82L18 -32L0 -82','#ffadc6',4);
  spark(-29,-26,21,snow);spark(38,-32,12,snow);
}

/** The crest of a guarded Den, a departing trail or an open lock.
 * One emblem for both the landscape and the small receipt. */
export function defenseRelic(b:Studio,kind:DefenseArt) {
  const {shape,line,oval,at,gradient,box,spark}=b;
  if(kind==='stolen'){
    // The bolt is still swinging as the shard takes flight.
    at(-14,-24,.96,.19,()=>{
      for(const [color,width] of [[plum,44],['#a4d9ff',27],[snow,7]] as const)
        line('M-48 -9V-62C-48 -125 49 -125 49 -65',color,width);
      box(-76,-24,152,106,16,gradient(-30,66,'#fff088','#eea432','#9d3947'),9);
      line('M-58 2Q-59 -6 -46 -6H-28',snow,6);
      oval(0,13,19,20,plum);
      shape('M-9 20L-18 60H18L9 20Z',plum);
      line('M-67 -69L-89 -83M-78 -47L-102 -49M-68 -92L-75 -113',vanilla,6);
    });
    line('M-53 -151L-8 -167M-49 -187L11 -202M2 -136L33 -146','#b9e9ff',7);
    at(65,-172,.62,.56,()=>jewel(b));
  }else if(kind==='held'){
    halo(b.c,0,-58,154,'#fff7ae');
    shape('M0 -203Q55 -163 108 -165L99 -45Q88 23 0 68Q-86 23 -99 -45L-108 -165Q-50 -163 0 -203Z',
      gradient(-200,65,'#fffbad',gold,'#ff7b32'),10);
    shape('M0 -177Q41 -145 85 -144L78 -53Q74 -1 0 43Q-74 -1 -78 -53L-85 -144Q-44 -145 0 -177Z',
      gradient(-159,32,'#41d8cb','#00749d','#29347b'),7);
    shape('M0 -173Q41 -141 82 -140L75 -53Q71 -4 0 39Z','#07246545');
    shape('M-44 -45Q-48 -58 -27 -73L-11 -89Q0 -98 11 -89L27 -73Q48 -58 44 -45Q38 -24 0 -34Q-38 -24 -44 -45Z',vanilla,5);
    for(const d of [-1,1]){
      oval(d*19,-116,14,19,vanilla,5);
      oval(d*50,-91,12,16,vanilla,5);
    }
    spark(-83,-147,24,snow);spark(79,-20,18,snow);
  }else {
    // The rival's pennant disappears over the hill.
    at(-29,-40,1,.17,()=>{
      line('M-49 68V-142',plum,21);line('M-49 68V-142',gold,10);
      shape('M-47 -127C14 -161 53 -76 130 -117L106 -64L134 -20C62 9 0 -62 -47 -23Z',
        gradient(-135,1,'#fffcdd',snow,'#87eafa'),8);
      oval(-49,-148,15,15,gold,7);
      for(const x of [2,38])at(x,-78,1,.22,()=>line('M-12 -20L10 0L-12 20','#284698',12));
    });
    shape('M-108 42Q-95 -12 -42 -2Q17 -52 53 1Q100 1 111 42Q2 96 -108 42Z',
      gradient(-2,56,snow,'#a1e4ff'),8);
    line('M-120 -95H-78M-99 -70H-61M-27 32H43',snow,8);
  }
}
function chest(b:Studio,n:number){
  const {at,oval,shape,box,line,gradient,spark}=b;
  at(0,-23,1,.07,()=>{
    box(-96,-25,192,49,15,'#af5520',8);
    box(-87,-18,174,33,12,'#4a2136',6,gold);
  });
  box(-93,-14,186,81,12,gradient(-15,66,'#c36b24','#762341'),9);
  for(const x of [-64,64]) box(x-11,-16,22,80,4,gold,6);
  box(-99,-19,198,24,8,'#ffbe39',8);
  box(-22,-13,44,38,9,'#ffe88e',6);
  shape('M-4 1L4 1L7 17H-7Z',plum);
  oval(0,1,9,8,plum);line('M-89 -12H-34M35 -12H73',snow,4);
  if(n) {
    halo(b.c,0,-103,162,'#fff5a3');
    if(n>=3)at(64,-79,.51,.53,()=>jewel(b));
    if(n>=2)at(-65,-83,.58,-.4,()=>jewel(b));
    at(0,-132,1,.1,()=>jewel(b));
    for(const side of [-1,1]) spark(side*82,-153,22,snow);
  } else {
    // The one thing the rival left behind is very much alive.
    b.c.setLineDash([6,12]);
    line('M35 -34C80 -71 -42 -73 0 -110',vanilla,5);
    b.c.setLineDash([]);
    at(0,-142,1.18,.17,()=>{
      for(const flip of [-1,1]) {
        b.c.save();b.c.scale(flip,1);
        shape('M4 -5C36 -70 81 -35 48 0Q77 37 13 25L0 16Z',vanilla,6);
        shape('M47 -34Q62 -20 47 -6L27 -6Z','#e89fec');
        oval(40,11,7,6,'#853aba');b.c.restore();
      }
      oval(0,4,14,27,'#ffa3cf',5);
      line('M-5 -13L-15 -33M5 -13L15 -33',plum,4);
      oval(-8,0,4,5,plum);oval(8,0,4,5,plum);
    });
  }
}

function comfort(b:Studio,retreat:boolean){
  const {at,shape,oval,line,gradient,heart}=b;
  if(retreat){
    oval(0,-14,83,83,gold,10);
    oval(0,-14,65,65,gradient(-66,50,'#168ccb','#2451aa'),7);
    at(0,-14,1,-.58,()=>{
      shape('M0 -63L18 0L0 63L-18 0Z',vanilla,7);
      shape('M0 -56L15 0H-15Z',rose);
      oval(0,0,9,9,gold,4);
    });
    line('M-64 -41Q-50 -69 -25 -78',snow,6);
    return;
  }
  // A blanket and two straws for a long night.
  oval(0,49,113,27,'#443365',8);oval(0,41,107,22,'#af9bfa',6);
  line('M-37 -30L-58 -120L-103 -139M37 -30L58 -120L103 -139',plum,19);
  line('M-37 -30L-58 -120L-103 -139M37 -30L58 -120L103 -139',turquoise,9);
  oval(79,-11,33,27,'',15);oval(79,-11,33,27,'',7,rose);
  shape('M-76 -59H76Q78 25 35 41H-35Q-78 25 -76 -59Z',gradient(-56,40,'#ffbe66',rose),9);
  oval(0,-59,75,16,'#fff1ba',8);oval(0,-56,56,9,'#76402e');
  heart(0,-1,27,-.07,vanilla);heart(-15,-160,22,-.28,rose);heart(17,-194,15,.35,vanilla);
  line('M-58 -32L-54 -18',snow,6);
}

function punchline(b:Studio,chapter:number) {
  const {at,shape,line,oval,heart,gradient}=b;
  if(!chapter) {
    oval(0,37,121,27,'#9c64cb',8);
    oval(0,28,121,22,turquoise,7);
    shape('M-100 -42H99L78 22Q-11 43 -79 22Z','#98295d',8);
    shape('M-100 -43Q0 -134 99 -42Q103 -5 77 -23Q52 -2 29 -18Q4 9 -23 -17Q-44 3 -67 -15Q-102 -6 -100 -43Z',gradient(-77,-12,'#ffea94','#f48332'),8);
    line('M-61 -43L-25 -68M-17 -35L22 -68M35 -34L58 -56','#a55028',7);
    at(0,-82,.96,-.15,()=>{
      shape('M-61 -58L-30 -36L-6 -76L19 -40L60 -63L43 -5Q-4 9 -48 -5Z',gold,8);
      line('M-46 -16Q-27 -23 -20 -10L-13 7Q-2 17 1 -11Q34 -21 45 -9','#943675',11);
    });
    for(const x of [-68,0,68])oval(x,-19,12,11,'#8050ce',5);
  } else if(chapter===1) {
    line('M0 -42L6 42',plum,23);line('M0 -42L6 42','#79e687',12);
    shape('M3 26Q-85 38 -82 -23Q-29 -31 3 26ZM5 28Q16 -35 92 -23Q76 22 5 28Z','#85f696',7);
    at(0,-77,1,.11,()=>{
      for(let i=0;i<9;i++)at(0,0,1,i*Math.PI*2/9,()=>oval(0,-47,24,45,snow,6));
      oval(0,0,38,38,gold,8);oval(-11,-4,4,7,plum);oval(11,-4,4,7,plum);
      line('M-8 12Q0 19 8 12',plum,4);
    });
  } else {
    at(0,-26,1,-.13,()=>{
      shape('M-88 -39L0 -105L88 -39V62H-88Z','#ed946a',8);
      shape('M-69 9V-107H51L68 -89V7Z',snow,7);
      line('M-46 -79H29M-46 -60H49M-46 -42H13','#885096',6);
      shape('M-88 -39L-5 9L88 -39V62H-88Z','#ffadc5',8);
      line('M-83 56L0 6L82 56',plum,6);
      heart(0,9,32,.06,rose);
    });
    heart(44,-165,20,.4);heart(-23,-172,28,-.18);
  }
}

/** The backdrop and cast are one cached cel. Only tiny pieces of paper and
 * highlights change between frames. Artwork fits both a phone and a banner. */
export function souvenir(c:Pen,w:number,h:number,v:Spoils) {
  const b=studio(c);
  const {at,oval,gradient,shape,line,spark,star,heart}=b;
  const win=v.kind==='loot'||v.kind==='practice'||v.kind==='held';
  const rainy=v.kind==='defeat'||v.kind==='stolen';
  c.save();c.lineJoin='round';c.lineCap='round';
  c.fillStyle=rainy?gradient(0,h,'#171532','#514b9a','#a680ab'):
    win?gradient(0,h,'#30134a','#983583','#ff7259','#ffca4f'):gradient(0,h,'#1b194f','#3b6cd3','#7ce9ec');
  c.fillRect(0,0,w,h);
  const unit=Math.min(w/820,h/404);
  if(unit<.12){c.restore();return;}
  const center=h*.5+Math.max(0,h-404*unit)*.15;
  halo(c,w/2,center,400*unit,win?'#fff3ad':'#ffc7c5');
  c.save();
  c.translate(w/2,center);c.scale(unit,unit);
  const edge=w/2/unit;
  const floor=center/unit;
  if(!rainy){
    for(let i=0;i<24;i++)at(0,0,1,i*Math.PI/12,()=>shape('M0 0L-440 -4400L74 -4400Z','#fff39121'));
  } else {
    oval(0,-55,112,112,'#ffe5d2');
    oval(-29,-77,100,94,'#6f62af');
  }
  for(let i=0;i<56;i++) {
    const x=((i*159)%61/30-1)*edge,y=((i*91)%53/26-1)*floor;
    if(rainy) at(x,y,1,0,()=>line('M-7 16L3 -9','#c3deff99',3));
    else if(i%3) spark(x,y,3+i%12);
    else at(x,y,1,(i+1)/4,()=>shape('M-9 -10L10 -16L4 9L-5 10Z',i%2?turquoise:gold,2));
  }
  const clouds=(x:number,y:number,r:number,fill:string)=>at(x,y,r,0,()=>{
    shape('M-220 25Q-205 -40 -118 -35Q-88 -146 7 -74Q73 -164 135 -60Q206 -72 221 16Z',fill);
  });
  for(let i=0;i<12;i++) clouds((i/5-1.1)*edge,147+38*Math.sin(i*5),Math.max(1,edge/850),'#ffe3d27a');
  if(win) for(const side of [-1,1]) {
    at(side*(376+(edge-390)*.3),-101,1,side<0?.5:0,()=>{
      for(let i=0;i<13;i++) at(0,0,1,i*Math.PI*2/13,()=>{
        line('M0 31L0 53',i%2?gold:turquoise,6);
        spark(0,73,8,snow);
      });
    });
  }
  // A floating dais, with tapered rock and waterfalls visible on tall screens.
  if(h-center>unit*215){
    shape('M-445 187L-276 291L-181 269L-36 384L27 282L147 337L173 265L255 279L454 183Z',
      gradient(197,376,'#693a7b','#231536'),8);
    shape('M-261 263L-37 382L-103 243L-86 221M31 260L142 334L165 240M-377 213L-279 277L-305 215Z','#a36283');
    for(const side of [-1,1]){
      at(side*227,202,1,side*.07,()=>{
        shape('M-24 0H24L17 161L6 126L0 206L-12 83L-17 153Z',gradient(20,195,'#acfaff','#53d4ed35'));
        line('M-12 17V71M13 29V99',vanilla,4);
      });
      clouds(side*407,322,.93,'#ffe4e5d9');
    }
  }
  oval(0,180,478,53,plum,10);oval(0,161,478,53,win?'#f79a34':'#867cee',9);
  oval(0,148,470,48,win?'#ffde72':'#b8ddff',6);
  oval(0,145,337,34,'#48184c77');
  // Chief and packmate face each other across the prize.
  const look:ChiefLook={...v.look,pose:rainy?'Shy':win?'Paws up':'Wave',
    mood:rainy?'Dream':win?'Joy':v.kind==='empty'?'Amazed':'Smile'};
  at(-216,10,1,win?-.11:.11,()=>drawChief(c,look,0,0,353));
  const wing=!!lore(v.pal).look.wings;
  at(wing?191:210,135,1,win?.09:-.1,()=>{
    drawKinNow(c,v.pal,0,0,wing?175:204,{t:0,still:true,seed:v.pal*13,asleep:rainy,crown:v.pal===1&&!rainy});
  });
  if(!rainy){
    heart(-337,-125,18,-.26);heart(315,-127,20,.36);
  }
  at(0,102,1,0,()=>{
    if(v.kind==='practice')punchline(b,v.chapter);
    else if(v.kind==='defeat'||v.kind==='retreat')comfort(b,!rainy);
    else if('seized' in v)chest(b,v.seized);
    else defenseRelic(b,v.kind);
  });
  if(v.kind==='practice') {
    for(let i=0;i<v.stars;i++) {
      const lane=i-(v.stars-1)*.5;
      star(lane*64,-146+12*Math.abs(lane),lane===0?37:31,lane*.2,gold);
    }
  }
  for(const d of [-1,1]) {
    if(!rainy) star(d*365,76,18,d*.24,win?gold:vanilla);
    clouds(d*466,230,1.13,'#fadddd');clouds(d*347,243,.91,'#fff5d9');
  }
  c.restore();c.restore();
}

export function celebrate(c:Pen,w:number,h:number,time:number) {
  const u=Math.min(w/820,h/404);
  if(u<.12)return;
  c.save();
  c.translate(w*.5,h*.5);
  c.scale(u,u);
  const edge=w*.5/u;
  for(let i=0;i<34;i++){
    const t=(time*(.46+.027*(i%5))+i*.618)%1;
    const x=(i%2?1:-1)*(87+(edge-130)*((i*81)%37)/37)+Math.sin(t*7+i)*27;
    const y=-208+425*t;
    c.save();c.translate(x,y);c.rotate(i+t*5);
    c.fillStyle=i%3?i%2?gold:turquoise:snow;c.globalAlpha=Math.sin(t*Math.PI)*.95;
    c.fillRect(-4,-7,9,15*Math.cos(i+t*8));c.restore();
  }
  c.restore();
}
