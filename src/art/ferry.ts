/* Cloud Ferry. Separate plates keep all idle art static. The host screen
 * moves the painted ferry without redrawing the landscape or its traffic. */
import { studio, type Studio, gold, plum, rose, vanilla } from './pair-scenes';
import { drawBeast } from './beast';
import { drawTrophy, moonberry } from './cup-prize';
import { halo } from './paper-lantern';

type Ink=CanvasRenderingContext2D;
export type Port='nook'|'studio'|'lantern'|'cup'|'arcade'|'practice'|'den';
export type Point={x:number;y:number};
export type Keepsakes={pal:number;lantern:boolean;trophy:boolean};

const orange='#ff9227', mint='#42efcf', ice='#b8fcff', cream='#ffffdc';
const loop:Port[]=['studio','lantern','cup','arcade','practice','den','nook'];

function puff(b:Studio,x:number,y:number,s:number,opacity:number) {
  const {at,c,shape,line,gradient,oval}=b;
  at(x,y,s,0,()=>{
    c.globalAlpha*=opacity;
    shape('M-231 42Q-196 18 -176 21Q-177 -9 -140 -8Q-136 -48 -84 -40C-63 -128 78 -116 74 -32Q119 -37 131 -7Q179 -22 184 21Q209 23 226 32Q131 33 115 49Q55 63 2 54Q-49 74 -101 49Z',gradient(-95,66,'#fffef6','#fffbef','#bfeaff','#aca9fb'));
    shape('M-192 38Q-165 20 -113 26Q-111 9 -84 14Q-59 18 -49 5Q-9 23 19 5Q45 36 81 21Q104 7 134 28Q139 35 183 29Q128 39 109 49Q45 40 32 51Q2 69 -82 48Z','#acd4ff');
    shape('M-66 -52Q5 -127 58 -53Q-2 -69 -28 -42Z','#fff');
    line('M-210 43H-246M145 43H227M-62 65H-133','#f2feff',7);
    oval(114,-42,17,12,'#fffeea');
    oval(-95,-70,12,8,'#e3f8ff');
  });
}

function distant(b:Studio,x:number,y:number,s:number) {
  const {at,box,shape,line,c,gradient}=b;
  at(x,y,s,0,()=>{
    c.globalAlpha*=.72;
    shape('M-124 12L-92 35L-60 42L-47 78L-22 63L-4 112L14 98L35 48L60 68L73 32L88 46L137 2Z',gradient(18,114,'#4276ba','#5774ce','#8eccec'));
    shape('M-120 8L-64 30L-40 42L-25 83L-54 62L-63 44L-103 37ZM27 15L44 38L3 99L9 31ZM69 23L99 18L77 37Z','#87b5ef');
    shape('M-130 6L-90 -11L-61 -37L-43 -18L-19 -73L-8 -58L1 -91L47 -25L61 -42L82 -16L139 7L76 26L0 13Z','#47a9ca');
    shape('M-61 -37L-44 -24L-48 -10L-78 -8ZM2 -90L-4 -47L-35 -10L-24 -41ZM60 -41L65 -19L43 -9Z','#98f3dd');
    // Distant blue roofs sit below tiny windsocks.
    for(const [xx,yy,sc] of [[-76,-12,.64],[-35,-13,.88],[41,-14,.81],[96,-8,.55]]) {
      at(xx,yy,sc,0,()=>{
        box(-22,-24,44,45,2,'#9edfeb');
        shape('M-30 -23L-3 -55L34 -23Z','#4b7ec1');
        line('M4 -56V-81','#8dcfe6',4);
        shape('M4 -80L29 -73L5 -67Z','#fff3c9');
        box(-4,-12,10,26,5,'#4189c4');
      });
    }
    shape('M-124 5Q-45 -4 -25 7Q90 -5 131 4L96 16L5 12L-43 19Z','#b0ffce');
    shape('M-27 8L-10 6Q-20 64 -10 182L-46 181Q-26 106 -27 8Z',gradient(9,185,'#faffff','#89eaff','#d5ffff00'));
    line('M-15 12L-22 79M-41 56L-57 133M99 -1L174 -7','#eafffd',5);
  });
}

function flightPath(b:Studio,stops:Record<Port,Point>,unit:number) {
  const {c}=b;
  const path=new Path2D();
  path.moveTo(stops.studio.x,stops.studio.y);
  for(let i=0;i<loop.length;i++){
    const a=stops[loop[i]],z=stops[loop[(i+1)%loop.length]];
    const bow=loop[i]==='den'?.25:loop[i]==='nook'?.13:.17;
    path.quadraticCurveTo((a.x+z.x)*.5+(z.y-a.y)*bow,(a.y+z.y)*.5-(z.x-a.x)*bow,z.x,z.y);
  }
  path.closePath();
  c.strokeStyle='#3154924d';c.lineWidth=12*unit;c.stroke(path);
  c.strokeStyle='#1665a0ad';c.lineWidth=6.7*unit;c.stroke(path);
  c.setLineDash([6*unit,10*unit]);c.strokeStyle='#fff6bd';c.lineWidth=4*unit;c.stroke(path);
  c.setLineDash([]);
}

export function drawSea(c:Ink,w:number,h:number,stops:Record<Port,Point>):void {
  if(w<=0||h<=0)return;
  const b=studio(c);
  const {at,box,gradient,line,shape,spark,oval}=b;
  const unit=Math.min(w,h)/1000, width=w/unit, height=h/unit;
  const crop=new Path2D();crop.rect(0,0,w,h);
  c.save(); c.clip(crop);
  c.lineJoin=c.lineCap='round';
  at(0,0,unit,0,()=>{
    box(0,0,width,height,0,gradient(0,height,'#3665d2','#4eacfc','#62d9fe','#a7eeff','#52bff7','#3355b9'));
    // A pocket of sun above the distant peaks.
    at(.313*width,height*.342,1,0,()=>{
      const light=c.createRadialGradient(0,0,22,0,0,965);
      light.addColorStop(0,'#fffdf333');light.addColorStop(.7,'#ffefa00e');light.addColorStop(1,'#fffcd600');
      for(let i=0;i<20;i++){
        c.rotate(Math.PI/10);
        shape('M-1 -6L-180 -1900L225 -1900Z',light);
      }
      halo(c,0,0,290,'#fffccd');
      halo(c,0,0,120,'#fffecc');
      oval(0,0,73,73,'#f9ffff2a');
      oval(0,0,52,52,'#fffde2b0');
      line('M-131 11H-28M-19 22H80','#fffdee91',6);
    });
    // A faint prismatic arc hangs between the farther waterfalls.
    at(.46*width,.675*height,1,0,()=>{
      const r=.355*width;
      c.scale(1,.49*height/r);
      for(let i=0;i<4;i++){
        const band=new Path2D();band.arc(0,0,r-19*i,Math.PI,Math.PI*2);
        c.lineWidth=18;c.strokeStyle=['#ff86b92e','#fffa8226','#b0ffbe2c','#bba1ff24'][i];c.stroke(band);
      }
    });
    // Thin bands at the horizon and little fragments of drifting land.
    for(let i=0;i<11;i++){
      const x=(i*353)%width;
      at(x,height*(.28+((i*49)%36)*.012),.33+(i%5)*.12,-.055,()=>{
        shape('M-205 -3Q-92 -3 -45 -20Q-12 -43 11 -22Q31 -31 62 -8L218 0L14 7Z','#e6f9ff89');
      });
    }
    distant(b,width*.615,height*.32,.48);
    distant(b,width*.307,height*.63,.31);
    distant(b,width*.065,height*.697,1.19);
    distant(b,width*.927,height*.645,.74);
    distant(b,width*.43,height*.86,.54);
    for(let i=0;i<37;i++){
      const x=((i+1)*587)%width,y=(i*233)%height;
      if(i%5===1) spark(x,y,8+i%12,'#fffadc');
      else oval(x,y,i%3+1,i%3+1,'#fffdea');
    }
    // Open sky in the middle for a curious cloud whale.
    puff(b,-12,height*.054,1,.88); puff(b,width*.365,-22,.73,.62);
    puff(b,width,height*.045,1.17,.83); puff(b,width*.13,height*.255,.54,.68);
    puff(b,width*.696,height*.336,.39,.73); puff(b,width*.99,height*.336,.94,.93);
    puff(b,width*.319,height*.534,.42,.68); puff(b,width*.66,height*.608,.62,.82);
    puff(b,width*.05,height*.798,.91,.82); puff(b,width*.9,height*.811,.48,.69);
    at(.89*width,.11*height,1,-.14,()=>{
      shape('M-920 12Q-311 -75 136 74Q-310 -45 -920 12Z','#f8fdff36');
      shape('M-661 -9Q-315 -73 94 24Q-323 -50 -661 -9Z','#e5f3ff73');
    });
    // Depth comes from flying in front of some clouds and between others.
    for(let i=0;i<4;i++){
      at(width*(.599+i*.031),height*(.425-(i%3)*.019),.58-i*.07,.11-i*.11,()=>{
        shape('M-22 -7Q-2 -7 0 4Q6 -13 26 -10Q8 -3 1 15L-5 15Q-10 0 -22 -7Z','#3b6abe');
      });
    }
    // The lower cloud sea catches a second, cooler light.
    puff(b,width*.48,height*.963,1.17,.94);
    puff(b,width*.024,height*.987,1.48,.84);
    puff(b,width*.986,height*.976,1.46,.87);
    // One continuous bank prevents seams on extra-wide maps.
    at(0,height,1,0,()=>{
      c.scale(width/1200,1);
      const ridge='M-18 -33Q41 -109 116 -50Q162 -52 184 -29Q238 -44 281 -6Q331 -54 417 -37Q446 -98 541 -42Q590 -74 656 -20Q695 -26 751 -13Q783 -55 875 -36Q978 -80 1013 -48Q1054 -93 1116 -67Q1176 -121 1218 -75';
      shape(ridge+'V61H-18Z',gradient(-77,48,'#deefff','#8ad4ff','#7070d6'),8,'#e5faff');
      shape('M0 -21Q71 -56 114 -28Q147 -33 156 -17Q279 15 370 -7Q487 -74 551 -19L597 9H0ZM980 3Q1029 -15 1088 -11Q1125 -61 1181 -29L1200 -44V12Z','#8189db61');
      spark(104,-76,15,'#ffe3a3');spark(1151,-115,17,cream);
    });
  });
  flightPath(b,stops,Math.max(.67,2.5*unit));
  c.restore();
}

// Every isolated plate is centered at x=0, and framed from y=0 to y=290.
// The last 40 units are reserved for rock roots beneath the UI labels.
function plate(c:Ink,w:number,h:number,paint:(b:Studio)=>void) {
  if(w<=0||h<=0)return;
  const s=Math.min(w/420,h/290);
  c.save(); c.lineCap=c.lineJoin='round';
  c.translate(w*.5,(h-290*s)*.5);c.scale(s,s);
  paint(studio(c));
  c.restore();
}

function mirrored(b:Studio,paint:(side:number)=>void){
  for(const side of [-1,1]){
    b.c.save();b.c.scale(side,1);paint(side);b.c.restore();
  }
}

const turf:Record<Port,readonly [string,string,string]>={
  nook:['#ddff7e','#56cc4f','#118468'],
  studio:['#ffe7fa','#ff99be','#c74096'],
  lantern:['#ffce65','#de635c','#833873'],
  cup:['#fffce8','#ffbadc','#bd4470'],
  arcade:['#98ffed','#28cac9','#5733ae'],
  practice:['#fff390','#d49744','#ac4b2a'],
  den:['#ccffe6','#3fc68f','#1e5874'],
};

function ledge(b:Studio,id:Port) {
  const {shape,oval,gradient,line,at}=b;
  const [shine,rim,shadow]=turf[id];
  const profile={nook:.94,studio:.74,lantern:.82,cup:.8,arcade:.8,practice:.89,den:1}[id];
  b.c.save();
  b.c.translate(0,197*(1-profile));b.c.scale(id==='practice'||id==='lantern'?-1:1,profile);
  shape('M-173 175L169 174L152 215L111 225L86 253L70 244L30 264L13 256L-13 284L-37 260L-62 269L-78 239L-112 236L-140 220L-154 226Z',gradient(178,280,'#64436e','#412b5e','#292044'),10);
  shape('M-153 192L-92 219L-79 237L-121 228ZM-62 221L-44 231L-35 251L-53 255ZM15 224L37 233L-12 274L-16 257ZM100 209L143 209L97 230Z','#9575a6');
  shape('M-25 211L18 208L-12 258ZM49 220L113 203L91 237L77 226L37 250Z','#27193b');
  b.c.restore();
  shape('M-185 168Q-123 112 41 139Q155 130 184 169Q197 201 136 208Q107 229 79 216Q4 246 -33 226Q-82 244 -134 211Q-195 204 -185 168Z',shadow,10);
  oval(0,174,185,39,gradient(135,218,shine,rim),6);
  line('M-170 174Q-149 151 -82 149M158 161Q182 171 168 176',shine,7);
  if(id==='cup') {
    // An entire slice of the arena sits on a flying layer cake.
    shape('M-141 193L-112 242Q-5 278 122 236L142 193Z','#a7534c',6);
    line('M-122 223Q0 255 123 219','#fd9dae',14);
    shape('M-166 175Q0 198 159 177Q145 215 99 199Q95 232 69 215Q52 199 38 214Q6 245 -12 225Q-27 204 -55 216Q-133 223 -166 175Z','#fffadd',6);
  }
  if(id==='den'||id==='nook') {
    at(id==='den'?-92:81,198,1,0,()=>{
      shape('M-17 4Q-1 -7 18 0Q13 23 27 74L-26 74Q-12 28 -17 4Z',gradient(0,77,'#bfffff','#47d4ff','#61adff00'));
      line('M-3 7L-9 49M9 23L13 54','#e7feff',6);
    });
  }
}

// The edges of each dock tell you what’s above, even at postage-stamp size.
function trim(b:Studio,id:Port){
  const {c,line,box,shape,oval,at,gradient,spark}=b;
  if(id==='nook'){
    for(let i=0;i<4;i++){
      at(-141+i*31,199+(i%2)*6,1,-.22,()=>{
        line('M0 -8Q7 15 -2 31',plum,13);
        line('M0 -8Q7 15 -2 31','#4cbe4c',6);
        shape('M0 23L-12 10Q-34 14 -17 26ZM2 29Q26 4 26 27Q18 42 2 29Z','#65cd52',5);
        oval(1,-7,11,11,i%2?rose:vanilla,5);
      });
    }
    at(112,207,.8,0,()=>{
      shape('M-12 7L-2 52L19 37L26 12Z','#5fd88e',6);
      line('M-7 13L-2 29','#aaff86',5);
    });
  }else if(id==='studio'){
    mirrored(b,()=>{
      shape('M116 189Q103 227 50 212L45 188Q72 196 116 189Z',rose,5);
      shape('M111 196Q130 210 123 249L137 240L164 252L149 202Z','#d54984',7);
      shape('M104 190Q68 154 65 207L100 198Q146 218 141 175Z',gradient(178,218,'#fff0ed','#ff606c'),7);
      oval(105,195,12,14,gold,5);
      spark(72,185,15);
    });
    for(let i=-2;i<=2;i++) oval(24*i,213-i*i*2,8,8,vanilla,4);
  }else if(id==='lantern'){
    line('M-152 180Q-6 244 149 177',plum,10);
    line('M-152 180Q-6 244 149 177',gold,5);
    for(let i=-2;i<=2;i++){
      at(i*57,217-i*i*6,1,-.13*i,()=>{
        box(-10,-23,20,46,3,plum);
        oval(0,0,16,17,i===0?'#ffa615':'#f34c35',6);
        oval(-1,0,7,12,'#fff294');
        halo(c,0,0,27,'#ffca3d');
      });
    }
  }else if(id==='arcade'){
    const colors=[rose,mint,gold];
    for(let i=-2;i<=2;i++){
      const y=225-7*Math.abs(i);
      box(i*38-17,y,34,i%2?27:34,3,'#6040a3',6);
      box(i*38-11,y+9,20,5,3,'#9471e1');
    }
    for(let i=0;i<10;i++) {
      const x=i*30-135, y=202-Math.abs(i-4.5)*3;
      box(x-11,y,23,18,4,colors[i%3],5);
      line('M'+(x-6)+' '+(y+6)+'h9',vanilla,3);
    }
    box(-30,198,60,33,6,'#512282',7);
    box(-18,208,36,10,4,mint);
  }else if(id==='practice'){
    line('M-153 194Q15 243 157 195','#69273a',13);
    line('M-153 194Q15 243 157 195','#ffbb48',5);
    for(let i=-2;i<=2;i++){
      at(61*i,218-i*i*5,1,-.12*i,()=>{
        shape('M-19 -5H19L0 34Z',i%2?gold:rose,7);
        oval(0,-5,7,7,cream,4);
      });
    }
  }else if(id==='den'){
    // Crystals are mirrored on the Den vault below the gate.
    at(66,200,.84,.2,()=>{
      shape('M-29 0L-18 59L0 86L25 49L29 -3Z','#4383ce',8);
      shape('M-19 11L-6 54L1 70L-6 4Z','#c3fbff');
      shape('M-2 5L8 60L23 9Z',mint);
      spark(16,13,19);
    });
    line('M-49 199H47M-31 213H38M-18 227H24','#b9bfea',7);
  }
}

function tree(b:Studio,x:number,y:number,s:number,pink=false){
  const {at,shape,line,oval}=b;
  at(x,y,s,0,()=>{
    line('M-1 7V-57',plum,17);
    shape('M-4 -123Q44 -119 39 -79Q72 -36 31 -29Q20 -13 -2 -28Q-55 -14 -52 -59Q-58 -79 -33 -91Q-37 -121 -4 -123Z',pink?'#cc386f':'#207a56',9);
    shape('M-2 -117Q38 -113 31 -78Q27 -46 2 -63Q-50 -36 -36 -78Q-28 -86 -23 -99Q-21 -118 -2 -117Z',pink?'#ff9baa':'#85dd4c');
    oval(-11,-94,11,9,pink?'#ffefd1':'#d6ff86');
  });
}

function nook(b:Studio,pal:number) {
  const {at,c,shape,line,box,oval,heart,gradient}=b;
  tree(b,-153,166,.88);
  tree(b,116,151,.94,true);
  tree(b,161,170,.75);
  at(-46,0,1,0,()=>{
    box(-76,41,35,85,3,'#ab4e35',9);
    box(-84,32,50,25,5,'#e47b46',8);
    // Round timber loft with the big sky window from the Nook.
    shape('M-100 99L-14 39L100 89L93 175Q-5 195 -94 173Z',gradient(94,181,vanilla,'#f7ac65'),9);
    shape('M-85 111L-33 77L70 113L77 138L-85 128Z','#ec9554');
    box(-22,94,79,92,38,'#85413e',9);
    box(-10,104,55,76,26,gradient(104,177,'#298ded','#98faff','#e6ffed'),6);
    line('M18 106V169M-10 142H44','#fff8cc',6);
    shape('M-9 146L35 109L41 124L-5 159Z','#ffffff9c');
    line('M-32 183H59M-38 194H55',plum,12);
    line('M-32 181H52M-38 193H55','#dbab62',6);
    box(-75,117,35,40,17,'#ffdb67',8);
    line('M-58 122V152','#c3643a',6);
    shape('M-125 97Q-95 86 -49 31Q-33 11 0 19Q60 28 92 74L123 88Q110 133 58 109Q36 100 13 92Q-50 87 -71 107Q-112 124 -125 97Z',gradient(21,122,'#ffae2f','#f54833','#ab233c'),10);
    line('M-93 94Q-28 60 59 84M-68 69Q-22 45 56 61','#ffd672',7);
    line('M-20 35Q-52 68 -52 91M42 53L70 93','#bd3834',6);
    line('M-107 100Q-91 93 -84 87M-71 56L-57 42M68 63L83 79','#fff080',6);
    oval(1,67,35,33,'#ffe27e',8);heart(0,68,21,-.07);
    shape('M-81 49Q-98 15 -47 18L-45 43Z','#63c044',6);
    oval(-71,26,15,13,'#fa6872',5);
    line('M-90 149H-82M-86 125H-81M-83 168H-61','#be753b',5);
  });
  // A returning visitor sees the actual pal living here.
  oval(74,184,74,16,'#28603985');
  drawBeast(c,pal,72,191,108,{t:0,seed:9,still:true});
  for(let i=0;i<6;i++){
    const x=128+i*9;
    oval(x,183-(i%3)*6,6,7,i%3?vanilla:'#ff7182',3);
  }
  heart(150,56,24,.28);
}

function studioIsland(b:Studio) {
  const {at,box,oval,line,shape,gradient,spark,star}=b;
  tree(b,146,160,.91,true);tree(b,-137,167,.7,true);
  // The atelier grows out of a giant instant camera.
  at(-32,0,1,0,()=>{
    box(-106,34,64,69,11,'#ec479a',10);
    box(7,26,74,41,9,'#c3e4ff',10);
    box(-119,61,245,119,21,gradient(58,170,'#fff8dc','#ffc2f4','#e75eb6'),10);
    box(-103,124,214,39,6,'#9d428a',6);
    box(-92,75,54,25,7,'#fff8ec',6);
    box(19,34,51,17,6,'#faffff');
    line('M57 10V4M83 15L94 7M30 13L20 6',vanilla,6);
    for(let i=0;i<3;i++) box(-100+17*i,113,15,35,3,[rose,gold,mint][i],3);
    oval(21,121,59,59,'#a5f9ff',10);
    oval(20,121,43,43,'#313562',7);
    oval(22,123,30,30,gradient(98,147,'#266fae','#46cdea'),6);
    shape('M-1 134L30 95Q47 103 50 117L13 145Z','#e5ffff84');
    oval(10,108,14,13,'#fff');
    spark(43,141,20);
    line('M-102 98V80M-89 169H-44','#fffaff',6);
    star(-77,36,31,-.19,'#fff61f');
    line('M-105 19L-117 9M-40 24L-24 11',vanilla,8);
  });
  at(108,111,1,.14,()=>{
    line('M-12 76H19M0 -72V76',plum,11);
    oval(0,-72,12,12,orange,6);
    shape('M-67 -34L-28 -61L-13 -65Q0 -38 16 -65L34 -57L67 -34L47 -6L29 -18L24 13Q45 31 59 60Q9 84 -60 61L-29 11L-31 -15L-49 -6Z',gradient(-48,68,'#b0feff','#47dcd4','#1484c5'),9);
    line('M-41 50Q1 63 42 49',vanilla,7);
    line('M-19 17L-30 41M2 14V52M22 21L33 44','#2288aa',5);
    box(-30,-3,58,19,4,rose,5);
    shape('M1 9L-26 -12L-37 16L0 11L30 23L31 -9Z','#ff656b',6);
    oval(0,8,9,9,gold,5);
  });
  spark(160,58,26);spark(-168,68,15);
}

function lanternVillage(b:Studio,lit:boolean) {
  const {c,at,box,shape,oval,line,star,spark,gradient,heart}=b;
  // A pocket of dusk persists above the village in broad daylight.
  shape('M-155 160C-207 56 -68 0 -32 33C68 -21 164 31 156 156Z',gradient(17,160,'#472091','#ba3f98','#ff9149'),7);
  shape('M32 21Q-5 92 70 67C37 125 -47 55 32 21Z',cream);
  for(let j=0;j<11;j++) spark((j*97)%234-111,39+j*23%57,5+j%4,gold);
  for(const x of [-144,75,142]){
    at(x,158,x===75?.86:.68,0,()=>{
      box(-40,-46,82,69,6,'#713066',8);
      shape('M-55 -35Q-16 -46 -1 -88Q17 -51 55 -35Q47 -18 -4 -23Q-44 -20 -55 -35Z','#1d488b',8);
      box(-17,-22,38,42,8,'#ff9d17',6);
      line('M1 -16V17',plum,6);
    });
  }
  at(-51,0,.98,0,()=>{
    box(-68,89,144,95,9,'#c45145',8);
    box(-55,78,111,62,5,'#ec7663',7);
    box(-32,123,63,61,22,gold,7);
    line('M1 139V181',plum,7);
    function eaves(y:number,s:number) {
      at(0,y,s,0,()=>{
        shape('M-112 -14C-61 6 -23 -20 0 -56C22 -14 58 0 112 -16Q93 23 58 21H-59Q-103 14 -112 -14Z',gradient(-45,11,'#217ccd','#353a8b'),9);
        line('M-23 -13L-36 -2M-6 -22L-12 -7M19 -12L32 0','#5ccfff',5);
        line('M-84 2Q-60 17 -25 9H60L90 1',gold,6);
      });
    }
    eaves(70,.71);eaves(111,.99);
    line('M-33 178H32M-43 188H39',plum,8);
    line('M-29 173H25M-40 184H35','#ffd48c',5);
    oval(0,19,12,13,gold,6);
  });
  for(const x of [-144,-97,3,137]) {
    const y=x===-144?99:x===137?68:120;
    line('M'+x+' '+y+'v34',plum,6);
    at(x,y+37,1,0,()=>{
      oval(0,0,20,25,'#fa553f',7);
      halo(c,0,1,52,'#ffa823');
      oval(0,0,9,16,'#fff273');
    });
  }
  if(lit){
    at(83,112,1,0,()=>{
      halo(c,0,0,105,'#ffe932');
      box(-7,33,13,50,6,gold,6);
      box(-31,-69,62,135,5,'#8f3c37',10);
      shape('M-39 -52H38Q89 2 38 52H-39Q-85 0 -39 -52Z',gradient(-56,63,'#ff7341','#fff13c','#ff7523'),9);
      star(0,1,31,.05,vanilla,'#ab4116');
      spark(55,-45,26);spark(-47,42,18);
    });
    for(let j=0;j<9;j++) at(119,38,1,j*.698,()=>line('M0 -16L1 -30',j%2?vanilla:gold,7));
  }else{
    at(82,116,1,-.19,()=>{
      shape('M14 1C49 -9 61 -56 96 -59Q112 -37 82 -21Q110 -20 93 -1Q104 20 63 20Z',vanilla,8);
      box(-57,-37,124,79,9,vanilla,9);
      line('M-53 -25L4 11L61 -21',plum,7);
      heart(4,7,21,.12,rose);
      line('M-72 23H-106M-78 3H-95',vanilla,7);
    });
  }
}

function bakery(b:Studio,won:boolean) {
  const {c,at,shape,oval,line,box,gradient,star,spark}=b;
  for(const side of [-1,1]){
    at(119*side,147,.91,side*.28,()=>{
      box(-26,-110,52,147,12,'#f3aa49',9);
      for(let j=0;j<4;j++) {
      line('M-20 '+(j*29-76)+'l41 -15','#bc5c30',8);
      line('M-20 '+(j*29-90)+'l41 15','#ffdea0',5);
    }
      line('M20 -91V3','#fff3ac',6);
      oval(0,-104,30,12,'#92402b',7);
    });
  }
  if(won){
    halo(c,0,103,151,'#ffe154');
    for(let i=0;i<9;i++) at(0,115,1,Math.PI*i/9+Math.PI/2,()=>{
      shape('M-18 3L0 -127L18 3Z','#ffec6e');
    });
    drawTrophy(c,0,107,213);
    star(147,64,28,.16);star(-151,63,27,-.12);
    spark(-72,69,21);spark(80,47,25);
  }else{
    // The open-air sundae arena, before Ferret awards the Cup.
    shape('M-138 120Q-131 202 -11 192Q118 205 137 119Z',gradient(125,195,'#7435aa','#3e1f75'),10);
    line('M-113 155Q1 194 115 155',gold,10);
    shape('M-134 127Q-146 90 -107 77Q-86 42 -42 61Q-26 28 25 31Q80 21 93 64Q148 68 133 126Z',gradient(44,138,'#fff6b8','#ffc5dd','#ef4790'),9);
    shape('M-125 97Q-113 68 -84 70Q-63 46 -33 60Q-9 28 21 39Q64 23 87 66Q117 65 127 85Q94 75 82 104Q65 128 55 94Q49 76 16 87Q-19 72 -46 108Q-65 111 -67 93Q-82 72 -125 97Z',vanilla,6);
    oval(0,125,143,25,'#6c2d51',9);
    oval(0,119,123,18,vanilla,5);
    for(let k=-3;k<=3;k++){
      const y=119-2*k*k;
      oval(k*31,y,6,5,k%2?'#e64583':'#3fc9e3');
    }
    moonberry(b,5,71,50,true);
    star(-3,161,31,.1);
  }
  at(-143,146,.7,0,()=>moonberry(b,0,0,47,true));
  at(144,144,.68,0,()=>moonberry(b,0,0,47,true));
}

function arcade(b:Studio) {
  const {at,shape,oval,line,box,gradient,spark,star}=b;
  shape('M-134 168L-194 108L-131 114L-165 48L-64 124L-95 103L6 76L88 107L165 38L144 99L194 78L156 175Z','#ffdf1d',8);
  at(-11,0,.99,0,()=>{
    // A coin-op cabinet with an oversized joystick, launch buttons and a ship.
    shape('M-99 21H78L112 40L101 136L127 149L119 188L82 194L-111 186L-113 154L-92 122L-105 55Z',gradient(16,191,'#b454ff','#6838bf','#3e2074'),10);
    box(-111,24,198,133,19,'#ff4072',9);
    box(-93,40,162,103,10,gradient(39,145,'#2c206b','#2a76dd'),8);
    box(-109,150,211,44,9,'#ff7560',9);
    line('M-64 161L-77 114',plum,14);
    oval(-77,114,21,21,rose,7);oval(-84,108,7,6,vanilla);
    for(let i=0;i<2;i++) oval(i*43+14,165,17,11,i?mint:gold,6);
    line('M-80 85L-64 65M-33 61L-40 74M57 94L46 113','#34cbff',4);
    shape('M-17 50L34 121L-14 107L-51 122Z',vanilla,6);
    shape('M-15 85L8 128L-23 116L-33 125Z',rose,5);
    spark(40,66,13,ice); spark(-59,73,10,ice);
    for(let i=0;i<3;i++) box(-83+i*46,10,36,25,7,[mint,gold,rose][i],6);
  });
  // The most portable prizes from Lunch Break, Deep and Flowers.
  at(-141,139,.93,-.21,()=>{
    box(-49,13,99,22,11,'#fdb052',8);
    box(-55,-5,109,22,11,'#84454a',8);
    shape('M-55 -9H51L17 12L-7 -4L-39 6Z',gold,6);
    shape('M-53 -14Q-30 -28 -8 -12Q15 -31 52 -12L38 1L-52 -1Z','#89ed4b',5);
    shape('M-48 -14Q-43 -57 4 -56Q47 -56 50 -14Z',orange,7);
    line('M-21 -34L-14 -40M7 -31L17 -34',vanilla,6);
  });
  at(129,135,1,.27,()=>{
    shape('M1 -62L40 -16L1 61L-49 -15Z','#fc2777',9);
    line('M-42 -15L32 -15M0 -47L-13 -16L4 42','#ffb8ee',7);
    spark(25,-27,17);
  });
  at(107,53,1,.21,()=>{
    for(let i=0;i<6;i++)at(0,0,1,Math.PI*i/3,()=>oval(0,-24,16,21,vanilla,5));
    oval(0,0,16,16,gold,7);
  });
  star(-157,49,26,.28,gold);
}

function training(b:Studio) {
  const {at,shape,box,oval,line,gradient}=b;
  // Camp tent. The swords are wooden, the target is stuffed.
  shape('M-176 166Q-121 138 -71 39L110 44L167 159L109 173L-82 167Z',gradient(44,180,'#ffeead','#edab49'),10);
  shape('M-71 40L-120 160L-34 166Z','#b25936',7);
  line('M-71 64L-136 165M-65 56L-36 172',vanilla,8);
  line('M-72 74L-72 12',plum,9);
  shape('M-72 17Q-107 28 -159 16Q-126 44 -169 64Q-122 68 -72 51Z',rose,8);
  shape('M-124 35L-111 27L-103 34L-90 28L-93 46L-115 48Z',gold,4);
  line('M98 110L147 155M126 131L170 181',plum,5);
  line('M-130 140L-108 125M107 144L123 143',orange,7);
  for(let i=0;i<2;i++) {
    at(-97,125,.97,i?.75:-.76,()=>{
      box(-9,18,18,58,5,'#77405a',8);
      shape('M-15 40V-58L0 -82L17 -57V40Z','#fcbd55',8);
      line('M0 -53V-5',vanilla,5);
      box(-36,24,72,16,6,'#c56d2c',7);
    });
  }
  at(51,108,1,.13,()=>{
    line('M-17 -11L-48 84M18 1L49 80',plum,18);
    oval(-12,-2,79,78,'#b86936',9);
    oval(0,0,77,78,'#fff5cf',9);
    oval(0,0,56,56,'#e93351',5);
    oval(0,0,37,37,vanilla);
    oval(0,0,21,21,'#e32752');
    line('M-59 -19Q-45 -57 -10 -62M34 46Q44 39 51 26','#ffb166',6);
    line('M0 0L102 -91',plum,15);
    line('M5 -5L101 -91',gold,6);
    shape('M59 -55L65 -83L109 -104L104 -78L127 -67L82 -43Z',mint,7);
    line('M68 -53L105 -79',plum,6);
  });
}

function keep(b:Studio) {
  const {at,shape,line,box,oval,gradient}=b;
  for(const side of [-1,1]){
    at(117*side,157,1,0,()=>{
      box(-42,-60,83,88,6,gradient(-60,28,'#eaf8f2','#77a9dd'),9);
      box(-11,-39,22,42,10,'#233770',6);
      shape('M-57 -58Q-24 -81 0 -141Q21 -81 56 -58Q1 -34 -57 -58Z',gradient(-131,-48,'#5bf1fc','#0978e0','#3837aa'),9);
      oval(0,-135,9,9,gold,6);
      line('M-31 -70L-4 -108',ice,7);
      box(-40,-60,79,14,4,'#ffb819',6);
      line('M-27 5L-21 5M18 -21H31M-27 -27H-21M13 8H24','#5771a6',6);
      line('M0 -33V-11',gold,9);
    });
    at(167*side,117,1,0,()=>{
      shape('M-15 1H15V47L0 38L-15 50Z','#ef456c',6);
      line('M-24 0H23',plum,8);
      shape('M0 7L7 18L0 27L-8 18Z',gold);
    });
  }
  box(-90,77,180,102,5,'#86acdc',10);
  shape('M-87 84H82V115L61 137L6 99L-51 165L-87 148Z','#5471af');
  for(let i=0;i<5;i++) box(i*37-89,63,30,39,5,'#c4ebfa',7);
  shape('M-53 186V120Q0 63 53 120V187Z',gradient(100,191,'#232358','#5142b4'),8);
  for(let i=0;i<3;i++) line('M'+(i*24-24)+' 121V149','#89a9db',8);
  line('M-49 183V122Q0 72 47 122V183',vanilla,8);
  shape('M-84 16L-37 39L-4 9L37 39L82 16L64 86Q1 114 -64 86Z',gradient(11,91,'#fff280','#ffac13','#ed6814'),10);
  line('M-57 70Q0 90 54 70',gold,8);
  shape('M0 27L20 53L0 78L-20 53Z',rose,7);
  oval(-5,47,5,6,vanilla);
  shape('M-34 181Q0 155 37 181Z','#8373d3');
  line('M-61 189L63 189',plum,12);
  for(const side of [-1,1]) at(67*side,153,1,0,()=>{
    box(-6,-8,12,31,3,'#804158',5);
    shape('M-11 -31Q-16 -14 1 -45Q26 -10 10 -6Q-14 8 -11 -31Z',orange,5);
    oval(2,-20,6,9,gold);
  });
}

export function drawIsland(c:Ink,w:number,h:number,id:Port,opts:Keepsakes):void {
  plate(c,w,h,b=>{
    ledge(b,id);
    switch(id) {
      case 'nook':nook(b,opts.pal);break;
      case 'studio':studioIsland(b);break;
      case 'lantern':lanternVillage(b,opts.lantern);break;
      case 'cup':bakery(b,opts.trophy);break;
      case 'arcade':arcade(b);break;
      case 'practice':training(b);break;
      case 'den':keep(b);break;
    }
    trim(b,id);
  });
}

/** Fox has changed out of the scarf and into a little pilot's hat.
 * The bow faces right; the entire plate can be mirrored for the return trip. */
export function drawFerry(c:Ink,w:number,h:number):void {
  plate(c,w,h,b=>{
    const {at,line,oval,shape,star,spark,gradient}=b;
    // Two plumes off the twin screws.
    line('M-195 175H-93M-172 214H-136M-146 236H-84',vanilla,11);
    at(-139,181,1,-.14,()=>{
      shape('M-4 47C-51 21 -49 -72 -24 -71Q12 -72 1 -17Q31 39 -4 47Z',mint,10);
      oval(1,-4,21,22,orange,7);
    });
    // The orange tail curls behind the pilot.
    shape('M-28 191Q-159 207 -126 72Q-97 102 -62 96Q11 86 -28 191Z',orange,10);
    shape('M-121 84L-99 100L-118 110L-98 114L-114 133Q-127 112 -121 84Z',cream);
    at(19,102,1,-.07,()=>{
      mirrored(b,()=>{
        shape('M35 -44Q77 -95 96 -86Q105 -28 74 5L36 -17Z','#ff7912',10);
        shape('M58 -31L82 -64L79 -12Z',plum);
      });
      shape('M-81 -4Q-77 -52 0 -55Q62 -58 83 -10L103 -15L90 15L107 13Q73 73 0 78Q-59 74 -104 19L-86 16L-102 -9Z',gradient(-46,43,'#ffbc20','#ff7f19','#de4b11'),10);
      shape('M-91 10L-70 13L-81 -2L-24 18L4 7L34 15L84 -5L73 13L94 12Q63 68 8 72Q-49 71 -91 10Z',vanilla);
      mirrored(b,side=>{
        shape('M17 0Q45 -28 73 -9L62 -7L79 1Q59 36 20 23Z','#742445');
        if(side<0){
          line('M26 13Q39 -9 56 8',ice,11);
        }else{
          oval(38,4,22,24,plum);
          oval(38,5,17,18,'#0ae2fa');
          oval(39,3,8,12,plum);
          oval(34,-4,7,7,'#fff');
        }
        line('M70 29L107 18M73 36L101 40',plum,5);
        oval(46,33,13,6,'#ff82a1');
      });
      shape('M-14 39Q3 46 29 34Q25 62 8 62Q-5 63 -14 39Z',rose,6);
      shape('M-10 20Q5 15 25 20Q12 47 -10 20Z',plum,6);
      // Peaked captain's cap with the ferry insignia.
      shape('M-55 -45Q-85 -72 -44 -87Q-16 -100 30 -89Q82 -78 53 -46Z',vanilla,9);
      shape('M-53 -49Q0 -66 60 -50L81 -37Q30 -16 -52 -24Z','#2967aa',8);
      line('M-44 -35H43',gold,7);
      star(-1,-58,23,.09);
    });
    // Hull, engine fin, compass star, brass portholes and wing.
    shape('M-139 129Q-77 162 25 163Q140 165 186 121Q199 210 91 258Q21 279 -101 245L-153 172Z',gradient(149,267,'#fb3b4b','#fc9037','#b23b1e'),12);
    shape('M-124 196Q61 241 178 164Q134 265 -5 264Q-95 265 -124 196Z','#1c598f',5);
    line('M-141 148Q37 210 181 138',plum,21);
    line('M-141 148Q37 210 181 138',gold,11);
    at(-102,188,1,.08,()=>{
      shape('M54 -12Q-27 -12 -88 -57Q-98 -37 -77 -13Q-96 3 -69 20Q-69 58 15 36Z',vanilla,9);
      line('M-65 -6L-4 10M-52 18L-15 25','#7ec9ec',6);
    });
    for(let i=0;i<2;i++){
      oval(16+52*i,218-i*6,19,19,gold,7);
      oval(16+52*i,218-i*6,10,10,'#2a70ab');
    }
    star(-43,200,42,-.18);
    spark(140,98,23);spark(102,227,18);
  });
}

/** A sleeping cloud calf. It unfolds its fins and blows a star fountain
 * once found. No timers, randomness or progress state in the renderer. */
export function drawWhale(c:Ink,w:number,h:number,found:boolean):void {
  plate(c,w,h,b=>{
    const {at,oval,line,shape,spark,star,heart,gradient}=b;
    if(found) {
      halo(c,3,160,204,'#fffdaf');
      const jet='M30 92Q10 10 -55 34M34 103Q27 43 93 30M30 101L13 31';
      line(jet,'#3051a6',16);line(jet,ice,8);
      star(82,34,28,.22);star(-62,38,32,-.16);
      spark(-101,25,18);spark(127,75,14);
      heart(7,31,26,.06);
    }
    at(0,found?174:150,1,found?-.08:.075,()=>{
      // The calf's near tail and long far fluke.
      shape('M-106 -1Q-139 -35 -176 -50Q-193 -69 -182 -101Q-146 -90 -136 -62Q-114 -100 -79 -93Q-80 -55 -120 -43L-92 5Z',gradient(-99,-14,'#a1f4ff','#2e6fe1'),10);
      shape('M-167 -83Q-136 -46 -146 -56Q-171 -60 -167 -83ZM-123 -54Q-109 -85 -91 -81Q-104 -52 -123 -54Z',ice);
      shape('M-32 -48Q9 -115 91 -100Q171 -95 182 -26Q201 55 100 82Q12 112 -80 62Q-130 36 -145 -39L-120 -51Q-104 -8 -32 -48Z',gradient(-98,85,'#b4f9ff','#4288fa','#4e50c0'),10);
      shape('M-63 -29Q-45 -48 -73 -62Q-42 -75 -20 -54L-48 -37Z','#6389ff',7);
      shape('M-111 4Q-72 45 5 35Q103 6 173 0Q168 61 84 80Q-43 109 -111 4Z',gradient(16,75,'#fffde9','#bfefff'));
      line('M70 51Q79 66 92 71M108 42L126 57','#66bdcc',7);
      shape('M-23 -64Q18 -112 89 -92Q27 -79 -23 -64Z',ice);
      for(let i=0;i<6;i++) oval(-94+i*20,4-(i*21)%41,7,6,i%2?ice:'#a7eaff');
      star(-28,-17,22,-.21,vanilla,'#325aa4');
      // Large bright eyes against the ivory belly and cloud-soft fins.
      for(const x of [41,135]) {
        if(found){
          oval(x,-9,21,24,plum);
          oval(x-5,-17,8,8,'#fff');
          oval(x+8,-2,4,4,ice);
        }else{
          at(x,0,1,0,()=>{
            line('M-17 -9Q0 10 18 -9',vanilla,15);
            line('M-17 -9Q0 10 18 -9',plum,9);
          });
        }
        oval(x+(x<60?-16:13),18,17,9,'#ff88bc');
      }
      if(found){
        shape('M66 11Q92 28 113 11Q105 55 90 51Q72 51 66 11Z','#f25986',7);
        spark(-71,-69,17); spark(145,-77,18);
      }else oval(91,25,11,10,plum);
      at(-19,37,1,found?.4:-.14,()=>{
        shape('M13 4C-16 53 -86 81 -98 24Q-104 -11 -47 -13Z',gradient(-15,53,'#98fbff','#4377e8'),9);
        line('M-78 14Q-62 7 -50 10','#d7fbff',7);
      });
    });
    if(found){
      star(-153,204,24,-.19);spark(-107,249,17);spark(126,252,18);
    }else{
      // An unlettered snore and the cloud that doubles as a blanket.
      oval(77,99,28,27,'#fffdf575',5,ice);
      oval(41,50,16,16,'#f6ffff74',5,vanilla);
      line('M86 81L95 90',vanilla,6);
      puff(b,-26,228,.74,1);
      puff(b,87,243,.43,1);
    }
  });
}
