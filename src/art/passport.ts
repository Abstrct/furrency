// Six hand-cut souvenir dies. Sketches, color impressions and foil prints
// share their silhouettes. No fonts or raster assets are needed on the page.
import type { ChiefLook } from '../game/chief';
import type { StopId } from '../game/passport';
import { drawChief, chiefPalette } from './chief';
import { studio, type Studio } from './pair-scenes';

type Ink=CanvasRenderingContext2D;
type Level=0|1|2;
const navy='#191637',cream='#fff9df',lemon='#ffdf48',mint='#61f7dc',berry='#ff507d';
const dies:Record<StopId,{rim:string;label:string;top:string;base:string;foil:string;slant:number}>={
  friends:{
    rim:'M150 20Q182 6 204 32Q236 30 245 62Q276 71 272 105Q296 132 275 157Q292 193 264 207Q267 239 235 249Q223 280 186 273Q148 295 118 273Q81 283 66 250Q32 241 36 209Q5 192 24 156Q4 127 28 106Q23 73 56 62Q64 28 97 32Q119 7 150 20Z',
    label:'PALS',top:'#be176c',base:'#ff998d',foil:'#ff608b',slant:-.05,
  },
  lantern:{
    rim:'M89 18H211L277 84V208L209 277H91L23 209V83Z',
    label:'GLOW',top:'#332477',base:'#d9539e',foil:'#ff8735',slant:.015,
  },
  cup:{
    rim:'M25 259V122C25 -13 275 -13 275 122V259Q275 278 255 278H45Q25 278 25 259Z',
    label:'CUP',top:'#65249c',base:'#df7fff',foil:'#9d6dff',slant:-.07,
  },
  curling:{
    rim:'M139 20Q150 14 161 20L274 82Q287 89 282 104L249 245Q247 261 232 264L154 282Q150 284 145 282L68 264Q52 261 50 246L18 104Q13 89 27 82Z',
    label:'ICE',top:'#153177',base:'#37dceb',foil:'#31d4ff',slant:-.055,
  },
  masquerade:{
    rim:'M82 45Q150 -14 218 45H282V106Q247 143 282 182V260H222Q150 303 78 260H18V182Q53 143 18 106V45Z',
    label:'SHOW',top:'#71103f',base:'#f34666',foil:'#f13963',slant:.035,
  },
  practice:{
    rim:'M150 15Q195 47 274 49V141Q274 242 150 285Q26 242 26 141V49Q105 47 150 15Z',
    label:'SPAR',top:'#144662',base:'#45dfb4',foil:'#19ba97',slant:-.035,
  },
};

// Lettering cut directly into the plate. 22 × 32 with open counters.
const blocks:Record<string,string>={
  A:'M0 32L6 0H16L22 32M4 20H18',
  C:'M22 3Q0 -8 0 16Q0 40 22 29',
  E:'M22 0H0V32H22M0 15H17',
  G:'M21 3Q0 -8 0 16Q0 39 22 30V18H14',
  H:'M0 0V32M22 0V32M0 15H22',
  I:'M0 0H20M10 0V32M0 32H20',
  L:'M0 0V32H19',
  O:'M11 0Q0 0 0 16T11 32Q22 32 22 16T11 0Z',
  P:'M0 32V0H11Q22 0 22 9T11 18H0',
  R:'M0 32V0H11Q22 0 22 9T11 18H0M11 18L22 32',
  S:'M21 2C-2 -6 -7 13 10 15C31 18 21 38 0 30',
  U:'M0 0V21Q0 32 11 32T22 21V0',
  W:'M-1 0L3 32H7L11 14L16 32H20L24 0',
};

function label(b:Studio,word:string,sketch:boolean,foil:boolean,tone:string) {
  const {at,shape,c,line,oval}=b;
  const pen=sketch?'#536680':navy;
  const edge=sketch?'#fcf3dc':foil?navy:cream;
  const face='M-106 -29Q-92 -34 0 -34Q92 -34 106 -29L99 0L106 29Q32 34 0 34Q-32 34 -106 29L-99 0Z';
  shape(face,foil?b.gradient(-26,33,'#fffcc2',lemon,'#ff9e26'):pen,12,pen);
  line(face,foil?cream:edge,5);
  if(!sketch)line('M-90 23Q-11 30 90 23',foil?'#e78226':tone,3);
  const step=word.length===3?42:37;
  for(let i=0;i<word.length;i++)at((i-(word.length-1)/2)*step,0,1,0,()=>{
    c.transform(1,0,-.095,1,-11,-16);
    line(blocks[word[i]],edge,8.5);
  });
  for(const d of [-1,1])oval(86*d,0,5,5,foil?navy:sketch?'#d4dedc':tone);
}

function crown(b:Studio,x:number,y:number,z:number) {
  const {at,shape,oval,line,gradient,spark}=b;
  at(x,y,z,.23,()=>{
    const metal=gradient(-33,29,'#fffbe1',lemon,'#ff9d28');
    shape('M-40 25L-55 -21L-24 -7L0 -39L23 -6L54 -21L40 25Z',metal,8,navy);
    line('M-33 14H33','#fff9a9',5);
    shape('M0 -17L11 -4L0 9L-11 -4Z',berry,4,navy);
    for(const [dx,dy] of [[-55,-22],[0,-39],[54,-22]])oval(dx,dy,7,7,lemon,5,navy);
    spark(-46,-16,13);
  });
}

function palette(sketch:boolean) {
  // Four pencil values keep small expressions readable on ivory paper.
  const light='#fff9e8',halftone='#d0dcdb',mid='#a9bccc',pencil='#4f617a';
  const value=(color:string,shade=halftone)=>sketch?shade:color;
  return {
    sketch,pen:value(navy,pencil),white:value(cream,light),sun:value(lemon,light),
    orange:value('#ff942a'),blue:value('#30d8e7'),cyan:value(mint,light),
    red:value(berry,mid),purple:value('#7f50ec',mid),shadow:value('#ad2b62',mid),
    pink:value('#ff9eaf',mid),shine:value('#ffffff',light),
  };
}
type Paint=ReturnType<typeof palette>;

function friends(b:Studio,p:Paint) {
  const {at,shape,line,oval}=b;
  const {pen,white,blue,orange,red,shadow,shine,pink}=p;
  // A small fox and bear squeezing into one ribbon.
  at(197,124,.98,.11,()=>{
    for(const d of [-1,1]) {
      oval(42*d,-37,23,23,white,7,pen);
      oval(42*d,-37,12,12,pink);
    }
    oval(0,4,61,55,white,7,pen);
    shape('M-3 -32Q18 -65 57 -29Q73 4 45 23Q15 31 0 9Z',blue);
    oval(12,23,25,18,white);
    line('M-22 4Q-12 -12 -3 3M19 3Q31 -11 41 2',pen,8);
    oval(42,16,9,6,pink);
    oval(10,13,9,6,pen);
    line('M2 26Q12 35 21 23',pen,5);
  });
  at(101,122,1,-.14,()=>{
    shape('M-54 7L-48 -62L-16 -41Q4 -46 22 -39L59 -64L50 7L67 13L53 22L66 29Q41 57 0 60Q-49 47 -64 20L-50 17L-67 7Z',orange,7,pen);
    shape('M-51 13Q-18 7 0 32Q14 10 52 15L38 20L52 28Q28 48 1 56Q-29 48 -53 20L-39 22Z',white);
    shape('M-41 -46L-25 -35L-41 -19ZM45 -46L30 -32L43 -21Z',shadow);
    oval(-26,-2,10,14,pen);
    oval(-29,-8,4,5,shine);
    line('M14 -1Q25 -14 34 0',pen,8);
    oval(-32,15,10,5,pink);oval(32,15,10,5,pink);
    shape('M-10 14Q0 9 10 14Q0 30 -10 14Z',pen);
    line('M-9 25Q1 38 11 26',pen,5);
  });
  shape('M105 185Q135 155 150 174Q181 151 195 184L176 185L185 210H115L125 186Z',shadow,6,pen);
  shape('M150 165C121 129 85 165 150 196C218 164 176 132 150 165Z',red,7,pen);
  line('M126 168Q125 161 133 161',white,5);
}

function lantern(b:Studio,p:Paint) {
  const {at,shape,oval,line,spark,gradient}=b;
  const {pen,white,sun,orange,red,blue,pink,sketch}=p;
  shape('M90 60C56 94 81 117 110 106C89 136 43 115 50 84Q56 57 90 60Z',sun,6,pen);
  for(const x of [57,236]){
    const y=x===57?168:126;
    line('M'+x+' '+(y-44)+'V'+y,white,4);
    at(x,y,.61,0,()=>{
      shape('M0 -32L26 -7L0 26L-26 -7Z',blue,7,pen);
      line('M0 27V48',sun,6);
    });
  }
  at(149,127,1,.06,()=>{
    oval(0,-57,16,21,sun,6,pen);
    shape('M-9 44L-17 83L0 77L17 83L9 44Z',red,6,pen);
    shape('M-32 -49C-86 -32 -86 31 -32 49H32C86 31 86 -32 32 -49Z',
      sketch?white:gradient(-49,49,red,orange,sun,orange,red),8,pen);
    line('M-18 -41Q-53 0 -18 41M18 -41Q53 0 18 41',pink,5);
    line('M-52 -20Q0 -27 52 -20M-52 22Q0 29 52 22',p.shadow,4);
    for(const y of [-52,52])at(0,y,1,0,()=>shape('M-32 -7H32V7H-32Z',sun,6,pen));
    oval(-40,8,9,5,red);oval(40,8,9,5,red);
    line('M-36 -5Q-27 9 -17 -4M17 -4Q27 9 36 -5',pen,8);
    line('M-7 8Q0 17 7 8',pen,5);
    spark(-49,-24,14,white);
  });
  spark(220,165,16,sun);
}

function sundae(b:Studio,p:Paint) {
  const {at,c,shape,line,oval,spark}=b;
  const {sun,orange,pen,blue,white,purple,pink}=p;
  for(const d of [1,-1])at(150,133,1,0,()=>{
    c.scale(d,1);
    shape('M41 9Q92 9 74 -34C121 -11 92 37 44 30Z',sun,7,pen);
  });
  shape('M136 151H164L168 180L197 191V213H103V191L132 180Z',orange,7,pen);
  line('M145 170V182L127 193',sun,6);
  shape('M90 124C77 105 93 94 108 91Q100 72 128 71Q133 46 171 67Q198 66 194 89Q226 101 208 126Z',white,7,pen);
  shape('M94 110Q111 111 114 99Q135 111 157 98T206 100L206 121H93Z',pink);
  shape('M89 122H211Q201 176 150 173Q99 176 89 122Z',sun,7,pen);
  shape('M86 112H214V127H86Z',orange,6,pen);
  line('M99 118H152',white,4);
  oval(132,145,6,7,pen);oval(168,145,6,7,pen);
  line('M144 152Q150 159 156 152',pen,5);
  shape('M145 53Q112 61 105 39Q130 33 145 53Q164 29 185 38Q179 58 145 53Z',blue,5,pen);
  oval(147,69,27,26,purple,6,pen);
  shape('M153 53Q133 62 160 77C136 98 118 54 153 53Z',white);
  spark(169,58,11,white);
}

function comet(b:Studio,p:Paint) {
  const {shape,line,oval,at,c,spark}=b;
  const {red,sun,orange,white,blue,pen,pink}=p;
  // A tiny star compass cut through the trail.
  at(195,76,1,.21,()=>{
    for(let i=0;i<6;i++){
      c.rotate(Math.PI/3);
      line('M0 0V-29M-9 -23L0 -13L9 -23',white,5);
    }
  });
  shape('M125 183Q76 133 79 71L109 95L129 50L150 92L159 76L187 116Z',orange,7,pen);
  shape('M137 162L96 101L121 112L131 73L168 122Z',sun);
  shape('M136 139L127 103L156 132Z',white);
  at(166,145,1,-.15,()=>{
    oval(0,0,56,56,white,8,pen);
    oval(0,0,44,44,red,5,pen);
    line('M-29 -21Q-25 -32 -7 -35',white,6);
    line('M-29 -1Q-21 -16 -10 -1M9 -1Q20 -15 29 -1',pen,8);
    oval(-29,13,8,5,pink);oval(29,13,8,5,pink);
    shape('M-16 9Q0 14 16 9Q0 39 -16 9Z',pen,5,pen);
    oval(0,20,7,4,pink);
    spark(42,25,16,white);
  });
  line('M68 135L89 164M57 156L69 172',white,6);
  spark(230,113,13,blue);
}

function mask(b:Studio,p:Paint) {
  const {at,c,shape,line,oval,spark}=b;
  const {purple,red,sun,pen,blue,white,pink}=p;
  for(const d of [1,-1])at(150,142,1,0,()=>{
    c.scale(d,1);
    shape('M4 -10Q-6 -79 49 -87Q70 -48 4 -10Z',blue,7,pen);
    line('M7 -16L41 -72',white,5);
    shape('M23 -23Q34 -60 91 -68Q91 -28 53 -14Z',red,6,pen);
    line('M44 -29L78 -55',sun,6);
    line('M77 -11L105 38',pen,9);
    oval(106,39,9,10,sun,5,pen);
  });
  shape('M150 128Q112 91 47 100C54 166 74 210 150 184C221 211 251 164 253 100Q181 93 150 128Z',purple,8,pen);
  for(const d of [1,-1])at(150,147,1,0,()=>{
    c.scale(d,1);
    shape('M21 15Q43 -25 83 -20Q64 25 21 15Z',white,6,pen);
    line('M28 -18L63 -33L53 -22L76 -28',pink,5);
    oval(54,29,9,5,red);
  });
  shape('M150 88L169 117L150 148L131 117Z',sun,6,pen);
  line('M140 165Q150 180 160 165',pen,6);
  spark(162,98,13,white);
}

function spar(b:Studio,p:Paint) {
  const {at,c,shape,line,oval}=b;
  const {orange,sun,red,white,pen,blue,pink}=p;
  // A very determined Sun Lion in a practice headband.
  shape('M66 114L48 70L104 82L97 56L133 71L156 41L176 69L216 51L205 83L254 78L231 113L258 131L229 149L244 180L195 181L176 220L146 201L118 220L97 185L56 176L73 155L42 130Z',orange,8,pen);
  for(const x of [93,207]) {
    oval(x,102,28,27,sun,7,pen);
    oval(x,104,15,15,pink);
  }
  oval(150,140,73,64,sun,7,pen);
  shape('M83 106Q150 84 218 106L214 126Q153 107 85 126Z',red,6,pen);
  shape('M201 98L250 78L241 105L256 117L209 124Z',red,6,pen);
  shape('M150 92L167 107L150 122L133 107Z',white,5,pen);
  shape('M87 157Q121 151 150 169Q176 151 212 157Q186 199 150 200Q107 192 87 157Z',white);
  for(const d of [1,-1])at(150,141,1,0,()=>{
    c.scale(d,1);
    oval(32,1,12,15,pen);
    oval(32,4,6,8,blue);
    line('M15 -10L45 -18',pen,8);
  });
  shape('M136 150Q151 145 164 150L150 164Z',pen,4,pen);
  shape('M129 166Q150 172 171 166Q151 201 129 166Z',red,6,pen);
  shape('M132 167L139 179L145 169ZM155 169L162 179L168 167Z',white);
}

const scenes:Record<StopId,(b:Studio,p:Paint)=>void>={
  friends,lantern,cup:sundae,curling:comet,masquerade:mask,practice:spar,
};

export function drawStamp(c:Ink,id:StopId,level:Level):void {
  const b=studio(c),{at,shape,line,spark,gradient}=b;
  const f=dies[id],sketch=level===0,foil=level===2,p=palette(sketch);
  c.save(); c.translate(5,5); c.scale(29/30,29/30);
  c.lineJoin=c.lineCap='round';
  if(!sketch){
    at(0,5,1,0,()=>line(f.rim,navy,21));
    line(f.rim,navy,21);
    line(f.rim,foil?lemon:cream,13);
  }else{
    c.save();
    c.setLineDash([8,11]);
    line(f.rim,p.pen,14);
    c.restore();
  }
  const die=shape(f.rim,sketch?'#f6f2e6':gradient(37,249,f.top,f.base),5,p.pen);
  c.save();
  c.clip(die);
  at(150,147,1,0,()=>{
    if(sketch){
      for(let i=0;i<19;i++)at(15*i-142,0,1,.55,()=>line('M0 -180V180','#9aabb733',3));
    }else{
      for(let i=0;i<16;i++) {
        c.rotate(Math.PI/8);
        shape('M0 -22L-8 -170L23 -170Z','#ffebcd30');
      }
    }
  });
  line(f.rim,sketch?'#92a2ad':foil?'#ff9720':f.foil,16);
  c.setLineDash([1,17]);
  line(f.rim,p.white,11);
  c.restore();
  for(const [x,y,s] of [[68,87,13],[115,49,8],[222,88,13],[222,179,14],[73,181,10],[192,51,9]])spark(x,y,s,sketch?p.pink:p.sun);
  scenes[id](b,p);
  at(150,230,1,f.slant,()=>label(b,f.label,sketch,foil,f.foil));
  if(foil){
    crown(b,223,52,.96);
    b.star(41,195,19,-.27,lemon,navy);
    b.star(260,206,15,.36,lemon,navy);
    spark(35,110,17);spark(264,177,13);
  }
  c.restore();
}

const skies:Record<ChiefLook['scene'],string[]>={
  Lagoon:['#205eb8','#73ecff','#fff8c7'],
  Sorbet:['#ae287c','#ff8c7c','#fff497'],
  Honey:['#ffa414','#ffe469','#fff6a3'],
  Mint:['#136299','#2fe6c8','#ffffbb'],
  Cosmos:['#20165d','#6744ba','#e87bb6'],
  Sakura:['#b62881','#ff98bc','#ffdbc1'],
};

// A baby cloud whale, just big enough to sneak aboard in a jacket pocket.
function calf(b:Studio) {
  const {at,shape,spark,oval,line,gradient}=b;
  at(244,233,.79,-.22,()=>{
    shape('M45 2Q74 -9 50 -37Q42 -30 45 -22Q28 -33 14 -25Q22 -10 43 -9L32 -3Z','#42c7f9',6,navy);
    shape('M-55 -2Q-53 -32 -19 -34Q7 -36 20 -12Q32 2 49 -12C54 30 -4 40 -35 30Q-59 23 -55 -2Z',gradient(-33,33,'#92ffff','#5682fe','#343baa'),6,navy);
    shape('M-52 10Q-13 23 36 10Q24 32 -22 30Q-48 28 -52 10Z',cream);
    oval(-35,-5,6,7,navy);oval(-7,-3,6,7,navy);
    oval(-36,-7,2,2,cream);oval(-8,-5,2,2,cream);
    oval(-43,5,6,4,berry);oval(-1,7,6,4,berry);
    line('M-27 3Q-22 10 -17 4',navy,4);
    shape('M6 13Q30 3 32 24Q26 37 6 13Z',mint,5,navy);
    line('M-29 -36Q-37 -49 -46 -42M-26 -36Q-24 -53 -13 -48',mint,5);
    spark(31,-15,9,cream);
  });
}

export function drawHolder(c:Ink,look:ChiefLook,count:number):void {
  const b=studio(c),{at,shape,line,oval,spark,gradient}=b;
  const {fabric}=chiefPalette(look);
  c.save();
  c.lineCap=c.lineJoin='round';
  oval(150,153,133,133,gradient(28,282,'#fffdb7','#ffb330','#fffbbb'),7,navy);
  const inner=oval(150,152,118,118,gradient(35,270,...skies[look.scene]),5,navy);
  c.save();c.clip(inner);
  at(150,150,1,0,()=>{
    for(let i=0;i<16;i++){
      c.rotate(Math.PI/8);
      shape('M-12 -116L0 -15L13 -116Z','#ffffe131');
    }
  });
  for(const [x,y,z] of [[67,96,.68],[176,84,1.25],[35,166,1.4],[249,150,1]])at(x,y,z,0,()=>{
    shape('M-55 0Q-48 -15 -30 -11Q-20 -39 2 -23Q26 -50 32 -16Q57 -19 61 0Z','#fff9eebe');
    line('M-49 8H35',cream,4);
  });
  for(const [x,y] of [[61,94],[215,71],[258,142],[179,40],[73,173]])spark(x,y,7,cream);
  c.restore();
  at(150,153,1,0,()=>{
    for(let i=0;i<12;i++) {
      c.rotate(Math.PI/6);
      oval(0,126,4,4,navy);
      oval(0,124,3,3,cream);
    }
  });
  drawChief(c,look,150,142,256,.33);
  at(62,231,.74,.23,()=>{
    shape('M-32 -17L-63 -27L-56 -14L-68 -15L-59 -2L-68 -2Q-57 18 -30 15Z',cream,6,navy);
    shape('M-41 -27H37V25H-41Z',cream,6,navy);
    line('M-38 22L-4 -4L34 22','#e4a557',4);
    line('M-39 -25L-2 4L34 -25',navy,5);
    b.heart(-2,4,15,0,berry);
  });
  shape('M77 228Q150 278 223 228L213 250L228 259Q150 306 72 259L86 250Z',fabric,6,navy);
  calf(b);
  for(let i=0;i<6;i++){
    const dx=(i-2.5)*20;
    at(150+dx,267-dx*dx*.004,.77,dx*-.007,()=>{
      if(i<count)b.star(0,0,13,0,lemon,navy);
      else oval(0,0,7,7,navy,3,cream);
    });
  }
  if(count===6){
    if(look.hat!=='Crown')crown(b,58,51,.74);
    else {
      at(53,59,1,-.19,()=>{
        shape('M9 12Q-13 14 -34 -11L-21 -10L-26 -27Q15 -24 15 1Z',lemon,5,navy);
        line('M-17 -16L1 -5',cream,4);
        b.star(11,7,16,.06,lemon,navy);
      });
    }
  }
  spark(35,90,14);spark(262,111,19);
  line('M24 200L15 180M263 82L269 94',cream,6);
  c.restore();
}
