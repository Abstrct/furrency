// Six winter ponds. Everything that can be struck is painted in the same
// 600-unit frame as the simulation. The skaters live on separate badges.
import type { ChiefLook } from '../game/chief';
import { drawChief, chiefPalette } from './chief';
import { studio, type Studio, plum, vanilla, gold, rose } from './pair-scenes';
import { halo } from './paper-lantern';
import { RINKS, START, STAR_R, COMET_R, type Flight, type Point } from '../game/curling';

type Context = CanvasRenderingContext2D;
type Pose = 'ready'|'throw'|'cheer'|'miss';
export type IceState = {
  index: number;
  lit: readonly number[];
  preview?: Flight;
  flight?: Flight;
  frame: number;
  time: number;
  won: boolean;
  reduced: boolean;
};
const blue='#122243', pearl='#fffaf1', ice='#93feff', mint='#26dedf', berry='#ff427a';
const turn=2*Math.PI;
const cos=Math.cos,sin=Math.sin;

// The two scarves distinguish the players even if they chose the same look.
// Keep worn clothes, headgear, markings and left/right eyes on the skater.
export function drawSkater(c:Context,look:ChiefLook,side:0|1,pose:Pose,time:number):void {
  const b=studio(c),{at,line,shape,oval,gradient,spark,star}=b;
  const pink=side===1, lead=pink?-1:1;
  const pale=pink?'#ffbed4':ice, scarf=pink?berry:mint, deep=pink?'#ab2169':'#13589e';
  const yay=pose==='cheer', miss=pose==='miss', go=pose==='throw';
  const phase=time*(go?9:yay?11:4), wave=sin(phase), up=yay?Math.abs(wave)*6:wave*1.7;
  const {fur}=chiefPalette(look);
  c.save();
  const badge=new Path2D();badge.rect(0,0,160,160);c.clip(badge);
  c.lineCap=c.lineJoin='round';
  oval(80,85,72,71,gradient(11,155,pearl,pale,scarf),5);
  oval(80,85,67,66,gradient(17,153,deep,scarf,vanilla),3,blue);
  for(let i=0;i<13;i++)at(80,85,1,i*turn/13,()=>shape('M-10 -64L0 -16L5 -64Z','#ffffff3d'));
  if(yay)halo(c,80,78,72,'#fff9b7');
  // A striped knit scarf trails behind the turn.
  at(80-24*lead,123,1,-lead*(.12+wave*.09),()=>{
    c.scale(lead,1);
    shape('M12 1Q-25 8 -32 -23L-51 -16L-38 -1L-56 4Q-22 20 5 13Z',scarf,4);
    line('M-25 -7L-35 6M-15 -1L-22 12',vanilla,4);
  });
  const actor:ChiefLook={...look,pose:yay?'Paws up':go?'Wave':miss?'Shy':'Proud',
    mood:yay?'Joy':go?'Grin':miss?'Amazed':look.mood};
  at(80+(go?8:0)*lead,78-up+(miss?8:0),1,(go?.14:miss?-.12:.035*wave)*lead,()=>{
    if(go)c.scale(lead,1);
    drawChief(c,actor,0,0,149,time);
  });
  at(80,133+wave,1,0,()=>{
    shape('M-49 -13Q0 1 49 -13L43 9Q-1 23 -44 9Z',gradient(-10,13,scarf,deep),4);
    line('M-33 -6L-35 10M-24 -4L-27 12M24 -4L27 12M33 -6L35 10',pale,5);
    star(0,2,13,-.1,gold);
  });
  if(pose==='ready')for(const d of [-1,1]){
    at(80+d*48,133+d*wave,1,-.18*d,()=>{
      oval(0,0,15,13,fur,4);
      oval(0,4,11,8,vanilla);
      line('M-4 7V11M4 7V11',plum,2);
    });
  }
  if(miss){
    at(80+61*lead,42+4*wave,.9,-.29*lead,()=>{
      shape('M0 -16Q22 10 1 12Q-16 9 0 -16Z',ice,3);
      spark(2,3,6,pearl);
    });
  } else if(go) {
    for(let i=0;i<3;i++)at(80-60*lead,65+i*15,1,.08,()=>{
      c.scale(lead,1);line('M-12 5L12 -3',plum,6);line('M-12 5L12 -3',pearl,3);
    });
  } else {
    star(80-53*lead,33+wave*3,yay?17:12,-.3, gold);
    if(yay)star(80+55*lead,46-wave*4,14,.35,gold);
    spark(80+47*lead,19+wave*3,10,pale);
  }
  c.restore();
}

const skies=[
  // zenith, deep ice, shallows, leading edge
  ['#281864','#17529a','#37c7e5','#6de8ff'],
  ['#103653','#066775','#31e4c6','#81f1c4'],
  ['#4b215e','#682a78','#ff8298','#ffb0aa'],
  ['#251d6b','#39258c','#9b77ee','#e191fe'],
  ['#561d7c','#8a3974','#e777c1','#7decdc'],
  ['#09215a','#0c4194','#527bd8','#ffbe46'],
];

function mountain(b:Studio,x:number,y:number,z:number,paint:string,cap:string) {
  b.at(x,y,z,0,()=>{
    b.shape('M-104 0L-39 -58L-26 -53L1 -101L34 -48L52 -64L113 0Z',paint);
    b.shape('M-40 -38L1 -101L27 -60L6 -64L-11 -42L-16 -55Z',cap);
    b.shape('M1 -101L60 0L94 0L13 -76Z','#0811474a');
  });
}

function fir(b:Studio,x:number,y:number,z:number,color:string,cap:string) {
  const {at,shape}=b;
  at(x,y,z,0,()=>{
    shape('M-6 5V-13H-39L-21 -34H-33L-14 -58H-24L0 -98L25 -58H14L35 -34H21L41 -13H6V5Z',color);
    shape('M-24 -58L0 -98L25 -58L8 -69L-1 -59L-9 -68Z M-33 -34L-18 -55L0 -46L16 -55L35 -34L9 -43L0 -35L-16 -41Z M-39 -13L-22 -33L2 -21L17 -27L24 -31L41 -13L12 -21L0 -12L-15 -22Z',cap);
  });
}

function drift(b:Studio,x:number,y:number,z:number,fill:string) {
  b.at(x,y,z,0,()=>{
    b.shape('M-104 22Q-87 -19 -59 -6Q-47 -30 -29 -26Q-11 -75 32 -51Q54 -40 54 -18Q91 -13 102 22Z',fill);
    b.shape('M-32 -23Q-11 -75 32 -51Q54 -40 54 -18Q23 -66 -32 -23Z M-62 -3Q-47 -30 -29 -26Z','#fffbe3b3');
  });
}

// The ice and its reflection are a single still painting. Only one pond
// lives in memory at a time. Moving between rinks replaces that painting.
export function makeIce() {
  const layer=document.createElement('canvas');
  let cached=-1,revealed=false;
  function paint(c:Context,state:IceState) {
    const {index}=state;
    const px=Math.max(400,Math.min(1344,c.canvas.width));
    if(index!==cached||layer.width!==px||(revealed&&!state.won)){
      layer.width=layer.height=px;
      const under=layer.getContext('2d')!;
      under.scale(px/600,px/600);
      under.lineCap=under.lineJoin='round';
      pond(studio(under),index);
      cached=index;
      revealed=false;
    }
    // The win can happen mid-glide. Paint the once-only surprise into the
    // existing layer so those last moving frames stay as cheap as the first.
    if(state.won&&!revealed) {
      reveal(studio(layer.getContext('2d')!),index);
      revealed=true;
    }
    c.save();
    const bounds=new Path2D(); bounds.rect(0,0,600,600);c.clip(bounds);
    c.drawImage(layer,0,0,600,600);
    c.lineCap=c.lineJoin='round';
    action(studio(c),state);
    c.restore();
  }
  function dispose(){layer.width=layer.height=0;cached=-1;revealed=false}
  return {paint,dispose};
}
const dusk=['#ed9dc0','#4acebd','#ff758a','#bd77f2','#ffabad','#3b78ce'];
function moon(b:Studio,x:number,y:number,r:number,crescent=false) {
  const {at,c,gradient,shape,oval}=b;
  at(x,y,r/50,0,()=>{
    halo(c,0,0,130,'#fff5b8');
    const fill=gradient(-48,44,pearl,'#fff3b7','#ffc890');
    if(crescent)shape('M16 -49C-14 -24 -3 36 49 17C19 69 -60 48 -49 -12Q-41 -57 16 -49Z',fill);
    else oval(0,0,50,50,fill);
    for(const [u,v,z] of [[-23,21,7],[-32,8,4],[-12,12,3]])oval(u,v,z,z,'#ef738559');
  });
}

function kite(b:Studio,x:number,y:number,z:number,a:number) {
  const {at,line,shape,oval}=b;
  at(x,y,z,a,()=>{
    line('M0 42C-88 85 92 115 -10 178','#ffd284',4);
    for(const [u,v] of [[-22,70],[16,106],[23,148]]){
      at(u,v,.8,-.21,()=>shape('M-16 -8L16 8V-8L-16 8Z',rose,3,blue));
    }
    shape('M-39 -12L0 -45L39 -12L0 47Z','#fff2ab',5,blue);
    shape('M0 -45L39 -12H0ZM0 47L-39 -12H0Z','#ff477f');
    line('M0 -42V44M-35 -12H35','#864780',2);
    oval(0,-12,7,7,ice,3,blue);
  });
}

function vixen(b:Studio) {
  const {at,line,shape,oval,gradient}=b;
  at(468,92,.71,.08,()=>{
    shape('M-64 7Q-113 -43 -134 13Q-157 41 -177 16Q-140 81 -81 48L-35 8Z','#ef6956',6,blue);
    shape('M-133 16Q-166 38 -174 19Q-146 58 -120 53L-133 39L-110 30Z',vanilla);
    shape('M-65 -71L-4 -31L54 -81L48 -16L70 15Q-7 89 -81 18L-58 0Z',gradient(-50,35,'#f79553','#db415e'),7,blue);
    shape('M-56 -53L-26 -28L-49 -15Z M45 -62L38 -21L20 -34Z','#923454');
    shape('M-69 17Q-30 4 -8 23Q15 0 58 13Q-10 74 -69 17Z',vanilla);
    line('M-41 -2Q-29 11 -22 1M6 1Q19 13 28 -6',blue,5);
    oval(-8,19,8,5,blue);
  });
}

function bells(b:Studio,x:number,y:number,z:number) {
  const {at,c,shape,oval,line,gradient}=b;
  at(x,y,z,0,()=>{
    halo(c,-3,6,90,'#ffca62');
    for(const side of [-1,1])at(side*25,-6,1,-.27*side,()=>{
      oval(0,41,12,11,'#f2662c',5,plum);
      shape('M-33 32Q-21 17 -20 -8C-14 -48 21 -33 21 -1Q20 11 33 32Q3 46 -33 32Z',
        gradient(-20,37,'#ffea9f','#ea7b35',gold),5);
      line('M-22 17Q0 23 22 17','#fff2bf',4);
      shape('M-15 7L-7 -18V8Z',pearl);
    });
    shape('M-3 -35Q-59 -74 -37 -30Q-30 -23 0 -33Q39 -14 45 -30Q56 -75 -3 -35Z',berry,5);
    oval(0,-31,10,10,rose,4);
  });
}

function moth(b:Studio,x:number,y:number,z:number,r:number) {
  const {c,at,shape,oval,line,gradient}=b;
  at(x,y,z,r,()=>{
    halo(c,0,0,83,'#91deef');
    for(const side of [-1,1])at(0,0,1,0,()=>{
      c.scale(side,1);
      shape('M0 -10C28 -61 60 -23 47 -48Q57 5 24 6Q46 38 9 56Q29 34 4 26Z',
        gradient(-40,35,pearl,'#6ad8fe','#a374ff'),4,'#302368');
      line('M8 -6Q21 -17 47 -23M7 -7Q2 -29 20 -31','#6c59ba',3);
      oval(32,-11,8,8,'#8f5ae4',4,vanilla);
      oval(15,15,5,6,'#fa90d7');
    });
    oval(0,7,6,24,'#fff9bb',4,'#352572');
  });
}

function sweet(b:Studio,x:number,y:number,z:number,r:number) {
  const {c,at,line,oval,shape}=b;
  at(x,y,z,r,()=>{
    line('M0 20V151',blue,14);
    line('M0 20V151',vanilla,7);
    c.clip(oval(0,0,34,34,vanilla,8,plum));
    for(let i=0;i<6;i++)at(0,0,1,i*turn/6,()=>shape('M0 0Q-14 -21 -1 -38L22 -34Q-5 -17 0 0Z','#f22b72'));
    line('M-22 -11Q-14 -25 2 -25',pearl,6);
  });
}

function tower(b:Studio,x:number,y:number,z:number,index:number) {
  const {at,shape,line,box,gradient}=b;
  const castle=index===5, candy=index===4;
  at(x,y,z,0,()=>{
    if(castle) {
      shape('M-36 2V-84L-26 -83L0 -156L18 -87L34 -95L30 2Z',gradient(-157,14,'#68f1ff','#2562ba','#271f61'),5,blue);
      shape('M-28 -81L0 -156L6 -117L-14 -78V-19Z M11 -37L31 -92L22 -7Z','#94dcfa');
      line('M1 -65V-25',gold,7);
    } else {
      box(-29,-76,57,78,4,gradient(-70,14,candy?'#ff9c7a':'#91285d','#431657'),4,blue);
      shape('M-41 -61L-3 -118L39 -62Z',candy?rose:'#552255',5,blue);
      shape('M-45 -55L-4 -127L41 -58L11 -83L-3 -79L-14 -90Z','#e6dbff');
      for(const dx of [-19,5])box(dx,-45,14,21,7,'#ffbd7a');
      if(candy)for(const dx of [-1,1])line(`M${dx*27} -49V-4`,pearl,5);
    }
  });
}

function flake(b:Studio,x:number,y:number,z:number,color:string) {
  for(let i=0;i<6;i++)b.at(x,y,z,i*turn/6,()=>
    b.line('M0 0V-38M-9 -31L0 -22L9 -31',color,4));
}

function horizon(b:Studio,index:number) {
  const {c,box,shape,line,at,oval,spark,gradient}=b;
  const [high,deep,water,rim]=skies[index];
  box(0,0,600,600,0,gradient(0,600,high,deep,deep,water));
  box(0,0,600,125,0,gradient(-6,130,high,deep,dusk[index]));
  if(index===1||index===5){
    shape('M-15 19Q62 -59 254 4T633 -41L616 65Q488 43 405 74T-22 62Z',
      gradient(1,96,'#97ffcf00','#50ffbf91','#349aff00'));
    shape('M-12 92Q186 -21 411 51Q540 -35 665 21L571 -47H-12Z',
      gradient(-16,74,'#72e1ff00','#a784ff6b','#60f2ff29'));
  }
  for(let i=0;i<65;i++){
    const x=(i*97)%597,y=(i*i*19)%118;
    if(i%10===0)spark(x,y,6,vanilla);
    else oval(x,y,1+i%2,1+i%2,'#fff9e692');
  }
  moon(b,index===1||index===2?169:index===3?437:475,index===3?67:60,index===3?41:30,index===3);
  for(let i=0;i<8;i++){
    mountain(b,i*94-29,125,.38+.55*(1+cos(i*7.9))*.5,deep,rim);
  }
  switch(index) {
    case 0:
      for(let i=0;i<5;i++)drift(b,130*i+29,110,1.07-(i%3)*.17,i%2?'#82bafb':'#87a6f7');
      kite(b,95,59,.85,-.3);
      kite(b,200,68,.51,.32);
      line('M329 58L391 34M359 61L381 53',vanilla,3);
      spark(336,57,9,pearl);
      break;
    case 1:
      for(let i=0;i<19;i++)fir(b,36*i,133,.55+.41*cos(i),blue,'#80d4d5');
      vixen(b);break;
    case 2:
    case 4:
    case 5:
      for(let i=0;i<12;i++)tower(b,i*57+11,128,.35+.42*(1+cos(i*1.75))*.5,index);
      if(index===2){
        line('M5 17Q138 90 327 10Q482 78 599 13',plum,4);
        for(let i=0;i<16;i++){
          const x=i*38+16,y=(x<=327?15:9)+37*sin(Math.PI*(x<=327?x/327:(x-327)/272));
          oval(x,y,4,6,[ice,vanilla,gold,rose][i%4]);
        }
        bells(b,85,83,.79);bells(b,477,74,.74);
      }else if(index===4){
        sweet(b,86,62,.97,.23);sweet(b,145,81,.59,-.34);sweet(b,516,60,1,-.07);
      }else for(const x of [75,174,412,478])tower(b,x,126,x%2?.79:.64,index);
      break;
    default:
      moth(b,164,63,1.04,-.28);moth(b,378,70,.58,.25);
      for(let i=0;i<14;i++) {
        at(48*i,130,.8+.29*cos(i),.44*sin(i),()=>{
          shape('M0 0Q-45 -28 3 -62Q38 -28 0 0Z','#602199',3,blue);
          line('M0 0L2 -43','#9984fb',4);
        });
      }
  }
  for(let i=0;i<10;i++)drift(b,66*i,129,.35+.21*cos(i*1.7),rim);
  box(0,120,600,31,0,gradient(120,152,rim,deep));
  box(0,151,600,69,0,gradient(151,220,deep,deep+'00'));
  c.save();
  c.translate(0,244); c.scale(1,-1); c.globalAlpha=.26;
  c.drawImage(c.canvas,0,0,c.canvas.width,c.canvas.height/5,0,0,600,120);
  c.restore();
  box(0,120,600,133,0,gradient(120,252,deep+'00',deep+'96',deep));
  for(let i=0;i<29;i++){
    box(i*115%680-87,122+i*i%79,45+i*17%133,1+i%3,1,i%3?'#bcf5ff43':deep+'72');
  }
}

function bankside(b:Studio,index:number) {
  const {c,at,shape,gradient,line,oval}=b;
  const [,deep,,rim]=skies[index];
  for(const side of [1,-1])at(side===1?0:600,0,1,0,()=>{
    c.scale(side,1);
    shape('M3 172L49 245L39 278L52 309L27 342L65 410L50 497L238 590H-10Z',
      gradient(168,600,deep+'00',rim+'5c',rim+'ce'));
    switch(index){
      case 0:
        drift(b,37,569,1.4,'#87cde4');drift(b,171,606,.74,'#c7e8fe');
        line('M2 475Q98 506 133 428C157 374 81 435 137 435',ice+'82',4);
        if(side>0)kite(b,107,490,.97,.23);
        else kite(b,65,512,.76,-.33);
        break;
      case 1:
        for(let i=0;i<6;i++)fir(b,35+i*30,592,1.47-.19*i,'#054461','#aff7ec');
        shape('M0 525Q27 538 65 534L204 600H0Z',gradient(540,600,'#e9ffe4','#50d7d0'));
        break;
      case 2:
        for(let i=0;i<5;i++)fir(b,18+i*31,618,1.38-.21*i,'#511b5b','#ffb6c5');
        bells(b,104,523,.98);
        break;
      case 3:
        for(let i=0;i<5;i++)at(46+i*25,617,1,.19*i,()=>{
          shape('M-8 2Q-56 -54 8 -107Q31 -88 11 -6Z',gradient(-144,0,'#e48bff','#9148ba','#371765'),3,blue);
          line('M-3 -3L5 -79','#d9c0ff',3);
        });
        moth(b,90,464,1,.1*side);
        break;
      case 4:
        at(55,550,1,.35,()=>{
          const cane='M27 71V-65C26 -127 -55 -97 -39 -47';
          line(cane,blue,32);line(cane,vanilla,24);
          c.lineCap='butt';c.setLineDash([14,15]);line(cane,berry,24);c.setLineDash([]);
        });
        for(let i=0;i<5;i++)oval(12+i*40,603-i%2*5,39,45-i*3,[rose,ice,gold][i%3],5,plum);
        break;
      case 5:
        for(let i=0;i<6;i++){
          at(27+i*24,594,1.15-i*.1,.31*sin(i*3+1),()=>tower(b,0,0,.55+.45*sin(i*1.5+.2),5));
        }
        flake(b,54,413,.65,ice+'90');
    }
  });
  shape('M-14 594Q131 544 210 578T381 576Q512 552 615 575L620 620H-12Z',gradient(555,618,'#d6f6ff',rim,deep),3,blue);
}

function rails(b:Studio,index:number) {
  const {at,box,line,shape,oval,gradient}=b;
  const rim=skies[index][3];
  box(4,4,592,592,19,'',19,blue);
  box(11,11,578,578,14,'',4,rim);
  box(16,16,568,568,10,'',2,blue+'6e');
  for(let i=0;i<4;i++)at(300,300,1,i*Math.PI/2,()=>{
    box(-279,-300,558,9,3,gradient(-300,-291,blue,rim,pearl));
    for(let j=-3;j<=3;j++){
      at(79*j,-296,1,0,()=>{
        box(-35,-4,70,11,4,j%2?deepBlue(index):blue,2,blue);
        line('M-24 -1H24',j%2?pearl:rim,5);
        line('M-25 15H23',rim+'8a',2);
        if(!j){
          shape('M-22 -5L0 16L22 -5Z',blue,2);
          shape('M-12 -2L0 10L12 -2Z',rim);
        }
      });
    }
    shape('M-300 -300H-260L-265 -284L-282 -266L-300 -260Z',gradient(-300,-265,rim,deepBlue(index)),4,blue);
    oval(-285,-285,8,8,pearl,3,blue);
    oval(-285,-285,4,4,rim);
    line('M-267 -290L-288 -267',blue,3);
  });
}
const deepBlue=(i:number)=>skies[i][1];

function launch(b:Studio) {
  const {at,oval,shape,line}=b;
  at(START.x,START.y,1,0,()=>{
    oval(0,2,47,47,'#10275e6b',3,'#e5fbffb3');
    oval(0,0,36,36,'#10305da3',3,'#ecffff9a');
    for(const d of [-1,1]){
      at(60*d,0,1,0,()=>{
        b.c.scale(d,1);
        shape('M7 -12L-6 0L7 12L-15 0Z',pearl,3,blue);
        line('M35 0H15',ice,4);
      });
    }
  });
}

function bumper(b:Studio,p:Point & {r:number},blink=false) {
  const {at,oval,line,shape,gradient}=b;
  at(p.x,p.y,p.r/40,0,()=>{
    if(!blink) {
      oval(0,9,43,42,'#04183f77');
      oval(-2,9,38,40,'#453688',5,blue);
      oval(0,7,41,36,'',4,ice);
    }
    oval(0,0,39,39,gradient(-38,37,'#ffa7ac','#ff427c','#bc1766'),5,blue);
    for(let i=0;i<6;i++)at(0,0,1,i*turn/6,()=>{
      shape('M-12 -34L-4 -36L2 -26L-6 -25Z',pearl);
      shape('M-4 -36L6 -35L10 -25L1 -26Z','#ffcc65');
    });
    oval(0,0,25,25,gradient(-25,25,'#275883','#17133d'),4,blue);
    line('M-25 -2Q-22 -26 1 -25','#fff1c6',3);
    if(blink) {
      line('M-14 -2Q-9 -10 -4 -2M5 -2Q9 -10 14 -2',pearl,5);
      oval(0,9,6,6,rose);
    }else{
      oval(-9,-2,3,7,ice);
      oval(9,-2,3,7,ice);
      line('M-5 9Q0 14 5 9',ice,3);
    }
  });
}

function pond(b:Studio,index:number) {
  const {at,c,box,gradient,shape,line,oval,spark}=b;
  horizon(b,index);
  bankside(b,index);
  // Snow under the ice, skate grooves and bands reflected in the surface.
  const [,deep,,rim]=skies[index];
  box(0,0,600,600,0,gradient(0,600,'#14164b36','#0a1a3724','#071b454f','#10113725'));
  shape('M-14 165L453 9H560L-20 237Z M-24 264L468 103L65 264Z M515 541L620 466L630 510Z','#d9feff16');
  shape('M-12 425L619 179V219Z M-6 460L614 231V240Z M179 586L439 416L319 527Z','#f3fffd14');
  for(let i=0;i<80;i++){
    const x=(59*i+32)%599,y=119+((53*i+9*i*i)%460);
    at(x,y,1,.88*sin(i*41)-.33,()=>{
      line('M-31 -4L42 -1',i%4?pearl+'19':deep+'55',1);
      if(i%4===0)line('M-13 -1L27 0',ice+'47',1);
    });
  }
  for(let i=0;i<105;i++){
    const x=15+(i*41)%569,y=25+(i*i*87)%559;
    oval(x,y,i%3+1,i%3+1,'#e4fcff45');
    if(i%17===0)spark(x,y,8,'#ffe9cadf');
  }
  for(const d of [-1,1])at(d===1?0:600,0,1,0,()=>{
    c.scale(d,1);
    shape('M0 139L53 214L43 246L71 277L48 331L67 382L14 504L-51 490Z',rim+'16');
    line('M-4 305L66 277L126 300L155 292M64 278L75 265M65 277L46 327',pearl+'5b',1.7);
    line('M8 421L123 403L111 365L174 401M123 403L99 446L122 451',pearl+'36',2);
  });
  launch(b);
  for(const p of RINKS[index].bumpers)bumper(b,p);
  rails(b,index);
}

function connect(b:Studio,state:IceState) {
  const {stars}=RINKS[state.index], {lit}=state;
  const cold=new Path2D(),hot=new Path2D();
  for(let i=1;i<stars.length;i++){
    const p=lit.includes(i-1)&&lit.includes(i)?hot:cold;
    p.moveTo(stars[i-1].x,stars[i-1].y);
    p.lineTo(stars[i].x,stars[i].y);
  }
  const stroke=(p:Path2D,color:string,width:number)=>{
    b.c.strokeStyle=color;b.c.lineWidth=width;b.c.stroke(p);
  };
  stroke(cold,'#0e295f67',6);
  stroke(cold,'#a1fcff94',2.75);
  stroke(hot,'#ff9f404d',14);
  stroke(hot,'#e97b21',7);
  stroke(hot,'#fff293',4.5);
  stroke(hot,pearl,1.7);
}

function arrow(b:Studio,p:Point,dir:number,size:number) {
  b.at(p.x,p.y,size,dir,()=>{
    b.shape('M-11 -9L12 0L-11 9L-7 0Z',ice,4,blue);
  });
}
const direction=(a:Point,b:Point)=>Math.atan2(b.y-a.y,b.x-a.x);
const clamp=(n:number,max=1)=>Math.min(max,Math.max(0,n));

function aim(b:Studio,f:Flight) {
  const {points,banks}=f,{c,oval}=b;
  if(points.length<2)return;
  const lane=new Path2D();
  lane.moveTo(points[0].x,points[0].y);
  for(const p of points)lane.lineTo(p.x,p.y);
  c.save();
  c.lineWidth=5;c.strokeStyle='#1218397a';c.stroke(lane);
  c.setLineDash([.1,20]);
  c.lineWidth=11;c.strokeStyle=blue;c.stroke(lane);
  c.lineWidth=6.5;c.strokeStyle=pearl;c.stroke(lane);
  c.restore();
  const d=direction(points[0],points[1]);
  arrow(b,{x:START.x+cos(d)*37,y:START.y+sin(d)*37},d,1.15);
  const stop=points[points.length-1];
  for(const [n,i] of banks.entries()){
    const p=points[i],next=points[banks[n+1]]??stop;
    oval(p.x,p.y,9,9,ice,4,blue);
    if(Math.hypot(next.x-p.x,next.y-p.y)>51) {
      const a=direction(p,next);
      arrow(b,{x:p.x+cos(a)*27,y:p.y+sin(a)*27},a,1.04);
    }
  }
  oval(stop.x,stop.y,12,12,'#102559b0',8,blue);
  oval(stop.x,stop.y,12,12,'',4,pearl);
  oval(stop.x,stop.y,4,4,pearl);
}

// A closed-eye star waits to be found. A star with its own light smiles.
// The four ticks are advance notice of contact, never an early award.
function light(b:Studio,p:Point,lit:boolean,aimed:boolean,pop:number,t:number) {
  const {at,c,shape,line,oval,spark,gradient}=b;
  if(lit)halo(c,p.x,p.y,47+pop*11,'#ffb846');
  at(p.x,p.y,STAR_R/15*(1+pop*.47),0,()=>{
    oval(0,3,19,19,'#14113d5c');
    if(aimed) {
      for(let i=0;i<4;i++)at(0,0,1,Math.PI*(.25+i*.5),()=>{
        shape('M-8 -34L0 -23L8 -34Z',ice,3,blue);
      });
    }
    if(lit) {
      for(let i=0;i<6;i++)at(0,0,1,i*turn/6+.27,()=>line('M0 -22V-27','#ffde53',3));
      spark(18,-15,6+1.3*sin(t*5),pearl);
    }
    const path='M-3 -16Q0 -22 3 -16L7 -8L16 -6Q21 -5 17 0L11 6L13 15Q13 20 8 17L0 13L-8 17Q-14 20 -13 14L-11 6L-17 0Q-22 -6 -15 -6L-7 -8Z';
    shape(path,lit?gold:'#19245b',9,blue);
    shape(path,lit?gradient(-16,16,'#fffec1',gold,'#ffa12c'):gradient(-18,17,'#4864c8','#302d7d','#1f1e55'),4,lit?'#fff8ae':ice);
    if(lit){
      line('M-8 -1Q-5 -6 -3 -1M4 -1Q6 -6 9 -1',blue,2.8);
      shape('M-5 2Q0 4 5 2Q0 13 -5 2Z','#6b2341',1.6,blue);
      oval(8,4,2.5,1.5,rose);oval(-8,4,2.5,1.5,rose);
    } else {
      line('M-8 -1Q-5 3 -2 -1M2 -1Q5 3 8 -1',pearl,2.7);
      oval(0,6,1.9,1.9,ice);
    }
  });
}

function stream(b:Studio,points:Point[],frame:number) {
  const {c,spark,oval}=b;
  if(!frame)return;
  const start=Math.max(0,frame-25);
  // Taper each piece along the actual route. Round joins keep the tail
  // intact even on a sharp bank or two very close impacts.
  c.save();
  for(const [width,paint] of [[29,'#ec167c51'],[16,'#ff357b'],[10,'#ffad37'],[5,'#fff7bf']] as const) {
    c.strokeStyle=paint;
    for(let i=start;i<frame;i+=4) {
      c.lineWidth=Math.max(1,width*(i+3-start)/(frame-start+2));
      c.beginPath();c.moveTo(points[i].x,points[i].y);
      for(let j=i+1;j<=Math.min(i+4,frame);j++)c.lineTo(points[j].x,points[j].y);
      c.stroke();
    }
  }
  for(let i=start;i<frame;i++) {
    if(i%3===1)continue;
    const d=direction(points[i],points[i+1])+Math.PI*.5;
    const offset=(i%2?1:-1)*(8+19*clamp((frame-i)/17)*(.4+.6*cos(i*3.7)));
    const x=points[i].x+cos(d)*offset,y=points[i].y+sin(d)*offset;
    if(i%4===0)spark(x,y,5,vanilla);
    else oval(x,y,2,2,i%5?gold:berry);
  }
  c.restore();
}

function comet(b:Studio,p:Point,d:number,mode:'ready'|'go'|'bounce'|'happy'|'whoops') {
  const {at,c,shape,line,oval,gradient,spark}=b;
  halo(c,p.x,p.y,48,'#ff855d');
  at(p.x,p.y,COMET_R/14,0,()=>{
    const ready=mode==='ready';
    if(ready||mode==='go'||mode==='bounce')at(0,0,1,d+Math.PI/2,()=>{
      shape(ready?'M-13 3Q-13 21 -23 25L-11 23Q-10 34 5 46Q4 31 16 30Q10 26 12 19L21 16L12 -3Z':
        'M-12 -1L-16 23L-9 18L0 39L8 21L16 27L12 0Z',
      gradient(5,40,'#ffaa33','#ff397a','#dc295c'),ready?4:0,blue);
      shape('M-10 7L1 34L11 5Z',gold);
      shape('M-9 7L0 24L9 4Z',pearl);
    });
    oval(0,1,17.5,17.5,blue,2,blue);
    oval(0,0,14.5,14.5,gradient(-15,13,'#ffbd81','#ff4577','#de1459'),3,pearl);
    line('M-10 -7Q-8 -11 -3 -11',pearl,2.5);
    if(mode==='happy'||mode==='bounce') {
      line('M-9 -1Q-6 -7 -3 -1M3 -1Q6 -7 9 -1',plum,3.4);
      shape('M-5 2Q0 4 5 2Q2 14 -5 2Z',plum,1.4);
    }else{
      const offset=ready?cos(d)*2:0;
      for(const side of [-1,1]){
        const x=side*6+offset;
        oval(x,-2,3.3,4.5,blue);
        oval(x-1,-4,1.3,1.4,pearl);
      }
      if(mode==='whoops')oval(0,6,2.3,3.5,blue);
      else line('M-4 4Q0 10 4 4',blue,2.4);
    }
    if(ready)spark(-15,-10,6,pearl);
  });
}

function impact(b:Studio,p:Point,f:number,hit:boolean) {
  if(!(f>=0&&f<1))return;
  const {c,at,oval,line,star,spark}=b;
  const pop=1-(1-f)**3, size=13+pop*(hit?55:36);
  c.save();
  c.globalAlpha*=1-f;
  oval(p.x,p.y,size,size,'',hit?6:4,hit?'#ffcf54':ice);
  for(let i=0;i<(hit?10:7);i++) {
    const a=turn*i/(hit?10:7)+.27;
    const dist=size*(i%2?1.15:.78);
    const x=p.x+cos(a)*dist,y=p.y+sin(a)*dist+f*f*11;
    if(!hit)at(x,y,1,a,()=>line('M-5 0H8',i%2?ice:pearl,4));
    else if(i%2===0)spark(x,y,10,pearl);
    else star(x,y,8,a+f*2,i%3?gold:rose);
  }
  c.restore();
}

function rejoice(b:Studio,time:number) {
  const {at,star,box,spark}=b;
  for(let i=0;i<59;i++){
    const x=15+(i*73)%568+5*sin(i*.51+time*3);
    const y=16+((i*87+time*(28+4*(i%3)))%562);
    if(x>125&&x<475&&y>115&&y<466)continue;
    if(i%9===0)spark(x,y,11,pearl);
    else if(i%6===0)star(x,y,8,i+time*.59,gold);
    else at(x,y,1,i*3.89+time*2,()=>box(-3,-6,6,12,2,[rose,ice,gold][i%3],1.5));
  }
}

function action(b:Studio,s:IceState) {
  const {flight:f,preview,reduced,won}=s;
  const {stars,bumpers}=RINKS[s.index];
  const t=reduced?0:s.time;
  const frame=f?clamp(Math.round(s.frame),f.points.length-1):0;
  const age=(i:number)=>f?(frame-i)*f.duration/Math.max(1,f.points.length-1):Infinity;
  connect(b,s);
  if(!won&&!f&&preview)aim(b,preview);
  let mode:Parameters<typeof comet>[3]=won?'happy':f?'go':'ready';
  if(f){
    stream(b,f.points,frame);
    if(!reduced)for(const i of f.banks){
      const elapsed=age(i);
      if(elapsed<0||elapsed>280)continue;
      const at=f.points[i];
      if(!at)continue;
      mode='bounce';
      impact(b,at,elapsed/280,false);
      for(const q of bumpers){
        if(Math.hypot(at.x-q.x,at.y-q.y)<q.r+COMET_R+10)bumper(b,q,true);
      }
    }
  }
  for(const [i,p] of stars.entries()){
    const lit=s.lit.includes(i);
    const at=f?.hits.find(h=>h.star===i)?.at;
    const dt=reduced||at==null?-1:age(at);
    const aimed=!f&&!won&&!lit&&!!preview?.hits.some(h=>h.star===i);
    const pop=dt>=0&&dt<=365?sin(Math.PI*dt/365):0;
    if(pop) {
      mode='happy';
      impact(b,p,dt/365,true);
    }
    light(b,p,lit,aimed,pop,t);
    if(!lit&&f?.near?.star===i&&frame>=f.near.at&&age(f.near.at)<440) {
      mode='whoops';
      const drop=reduced?0:Math.min(7,age(f.near.at)/55);
      b.at(p.x+20,p.y-26+drop,.85,.22,()=>
        b.shape('M0 -11Q16 9 1 11Q-13 7 0 -11Z',ice,3,blue));
    }
  }
  const p=f?.points[frame]??START;
  let d=-Math.PI/2;
  if(f&&frame>0)d=direction(f.points[frame-1],p);
  else if(preview?.points[1])d=direction(START,preview.points[1]);
  if(won)rejoice(b,t);
  if(won&&!f){
    b.at(START.x,START.y,1.27,0,()=>{
      comet(b,{x:0,y:0},d,'happy');
      b.at(-4,-19,1,-.19,()=>{
        b.shape('M-13 5L-17 -9L-6 -4L0 -14L6 -4L16 -9L13 5Z',gold,3,blue);
        b.oval(0,-3,2.7,3,rose,1,blue);
        b.spark(-13,-8,6,pearl);
      });
      b.spark(23,-13,7,pearl);
    });
  }else comet(b,p,d,mode);
}

// When the very last star wakes, the reflected figures take shape in the
// pond. Leave the actual stars on top, exactly at their scoring coordinates.
function reveal(b:Studio,index:number) {
  const {c,shape,line,at,oval,spark,gradient}=b;
  const fire=gradient(116,430,'#ffe687','#ff9042','#ec425a');
  const light='#fff8bc';
  const edges=(fn:()=>void)=>{
    for(const d of [1,-1])at(d===1?0:600,0,1,0,()=>{
      c.scale(d,1);fn();
    });
  };
  c.save();
  c.globalAlpha=.78;
  halo(c,300,288,227,'#fff296');
  switch(index) {
    case 0:
      line('M391 331C316 381 202 291 241 232C252 211 299 227 300 350Q301 430 300 467',light,5);
      shape('M317 98L447 207L391 331L282 211Z',fire,6,light);
      shape('M317 98L363 210L282 211Z M363 210L447 207L391 331Z','#fff3b9');
      line('M317 98L391 331M282 211L447 207',light,5);
      // The kite's long ribbon wraps round a gust of wind.
      shape('M299 346C165 232 169 346 82 285C109 315 97 333 67 326C207 420 163 277 299 346Z',rose,4,light);
      for(const [x,y,r] of [[189,309,-.16],[301,399,.16],[256,259,.05]]){
        at(x,y,1,r,()=>{
          shape('M-25 -13L25 13V-13L-25 13Z',rose,4,light);
          oval(0,0,7,7,gold,3,light);
        });
      }
      line('M110 198Q164 156 203 192Q232 236 181 212M394 420Q455 387 489 396M135 267L231 166',light,4);
      break;
    case 1:
      shape('M126 165L300 240L474 165L540 303L300 430L60 303Z',fire,6,light);
      edges(()=>{
        shape('M141 198L112 274L229 241Z','#a02f61',4,light);
        shape('M68 305Q221 268 300 369V427Z',vanilla);
        line('M158 292Q189 326 228 290',blue,10);
        oval(177,315,17,8,rose);
        line('M141 330L69 352M153 345L118 372',light,5);
      });
      shape('M262 350Q300 337 338 350Q301 396 262 350Z',blue);
      line('M271 374Q280 392 300 373Q318 392 329 374',blue,6);
      break;
    case 2:
      edges(()=>{
        oval(184,398,28,31,'#e96a2f',5,light);
        shape('M78 394Q131 330 142 210Q191 118 240 176Q288 201 269 270Q249 364 279 431Z',
          gradient(173,431,'#ffe9a1','#ffa625','#d34854'),6,light);
        shape('M104 364L264 395L279 430L78 394Z',gold,5,light);
        line('M159 310Q177 216 193 202M141 350L238 370',light,9);
        oval(196,292,12,12,light);
        shape('M300 285Q230 186 192 223Q155 276 300 285Q224 309 233 365L262 338L280 361Z',berry,4,light);
      });
      break;
    case 3:
      edges(()=>{
        shape('M300 412C199 451 109 405 118 340Q33 298 90 121Q148 158 300 230Z',
          gradient(120,410,'#fff4a3','#ff8298','#b452d2','#8290fc'),6,light);
        shape('M93 125L300 230L200 193Z M118 340L300 293L162 337Z',vanilla);
        line('M128 215Q184 146 235 225M145 367Q181 425 212 370M137 293L299 266M137 321L298 276',light,6);
        oval(190,359,24,20,'#84088b',6,light);
        oval(192,356,8,8,light);
        line('M300 230Q228 126 259 131Q277 141 248 154',light,4);
      });
      oval(300,306,25,84,gradient(221,398,light,gold,'#ee7354'),6,light);
      break;
    case 4: {
      const syrup='M299 96Q470 53 489 178Q527 334 410 314L213 247C22 178 66 477 300 453';
      line(syrup,light,68);line(syrup,rose,58);
      c.save();c.setLineDash([37,39]);c.lineCap='butt';
      line(syrup,vanilla,54);c.restore();
      line(syrup,'#ffe2ce79',19);
      for(const [x,y,s] of [[299,96,1],[300,453,1.2]])at(x,y,s,-.19,()=>{
        shape('M-39 -25L-80 -38L-65 3L-81 31L-36 19H36L81 31L66 1L83 -35L36 -26Z',berry,4,light);
        oval(0,0,44,44,vanilla,5,light);
        for(let i=0;i<7;i++)at(0,0,1,i*turn/7,()=>shape('M2 0Q-14 -28 1 -40L17 -36Q-5 -17 2 0Z',rose));
      });
      break;
    }
    case 5:
      shape('M64 134L216 248L300 47L384 248L536 134L490 352Q300 425 110 352Z',fire,6,light);
      shape('M115 348Q300 413 485 348L468 399Q300 453 132 399Z',gold,5,light);
      edges(()=>{
        shape('M64 134L216 248L110 352Z M300 47L300 291L216 248Z','#fff1a9');
        line('M140 296Q165 292 170 272M239 255L264 228',light,6);
      });
      shape('M300 378L264 402L300 424L336 402Z',rose,5,light);
      break;
  }
  c.restore();
  for(let i=0;i<12;i++){
    const a=i*turn/12;
    spark(300+247*cos(a),285+215*sin(a),i%2?7:11,pearl);
  }
  for(const p of RINKS[index].bumpers)bumper(b,p,true);
}
