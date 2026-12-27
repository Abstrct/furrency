// The pair's winter keepsake, composed at double size for printing.
// Use the winning rink itself as the ice inside a beveled crystal shield.
import type { ChiefLook } from '../game/chief';
import { RINKS } from '../game/curling';
import { drawSkater, makeIce } from './curling';
import { studio, type Studio, gold, rose, vanilla } from './pair-scenes';
import { halo } from './paper-lantern';

const ink='#121538', cream='#fffbed', frost='#91ffff', apricot='#ff9950';
const turn=2*Math.PI;

function text(b:Studio,words:string,x:number,y:number,font:string,span:number,fill:string|CanvasGradient,depth=0) {
  const {c}=b;
  c.save();
  c.font=font;c.textAlign='center';c.textBaseline='alphabetic';
  if('letterSpacing' in c)c.letterSpacing='1.6px';
  const m=c.measureText(words);
  c.translate(x,y);
  c.scale(Math.min(1,span/Math.max(1,m.width,m.actualBoundingBoxLeft+m.actualBoundingBoxRight)),1);
  const base=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5;
  if(depth) {
    c.strokeStyle=ink;c.lineWidth=depth*1.8;
    c.strokeText(words,0,base+depth*.65);
    c.strokeText(words,0,base);
    c.fillStyle='#da3974';
    c.fillText(words,0,base+depth*.6);
    c.lineWidth=depth*.66;c.strokeText(words,0,base);
  }
  c.fillStyle=fill;c.fillText(words,0,base);
  c.restore();
}

function snow(b:Studio,x:number,y:number,z:number,color:string) {
  b.at(x,y,z,.13,()=>{
    for(let j=0;j<6;j++) {
      b.c.rotate(turn/6);
      b.line('M0 0V-14M-5 -11L0 -7L5 -11',color,2);
    }
  });
}

function fireworks(b:Studio,x:number,y:number,z:number,color:string) {
  const {at,oval,line,spark,c}=b;
  halo(c,x,y,110*z,color);
  at(x,y,z,-.26,()=>{
    for(let i=0;i<24;i++) {
      c.rotate(turn/24);
      const tint=i%3===0?cream:i%2?color:gold;
      if(i%2) {
        line('M0 -18Q2 -40 8 -61',tint,3);
        oval(13,-77,2.7,2.7,tint);
      }else{
        line('M3 -36Q5 -67 14 -83',tint,4.5);
        line('M6 -39L8 -61',cream,1.6);
        if(i%4)spark(21,-98,9,tint);
        else oval(17,-97,4,4,tint);
      }
    }
    spark(0,0,22,cream);
  });
}

function dusk(b:Studio,index:number) {
  const {c,at,gradient,shape,box,spark,oval,line}=b;
  const [night,sunset,aurora]=[
    ['#17215f','#3776d6','#56fff3'],['#102259','#00899e','#81ffc4'],
    ['#37185d','#bd4a8b','#ffac7a'],['#251956','#754ac2','#f088fe'],
    ['#371866','#c63f8a','#ff8798'],['#10225c','#3346cd','#ffbe63'],
  ][index];
  box(0,0,1200,800,0,gradient(0,630,night,sunset,'#ffb992'));
  // Aurora, long pointed rays, and a shower of confetti.
  shape('M-42 74C301 451 702 -165 1278 268C795 -12 420 499 -42 228Z',
    gradient(60,285,aurora+'00',aurora+'33',aurora+'a2'));
  shape('M-40 39Q286 289 641 -106Q327 369 -40 121Z',gradient(0,210,'#89fff000','#a5f7ff76'));
  at(600,364,1,0,()=>{
    for(let i=0;i<36;i++){
      c.rotate(turn/36);
      shape('M-52 -802L0 -92L27 -802Z',i%2?'#fff7c114':'#95e3ff16');
    }
  });
  for(let i=0;i<144;i++){
    const x=(i*349+48)%1197,y=(i*i*167+39*i+90)%636;
    if(i%9===0)spark(x,y,4+i%8);
    else oval(x,y,1+i%3,1+i%3,i%4?'#ffffffae':frost);
  }
  fireworks(b,132,131,1.08,frost);
  fireworks(b,1048,110,.89,'#ff96ae');
  fireworks(b,294,145,.5,'#ff919c');
  fireworks(b,931,158,.58,frost);
  for(let i=0;i<72;i++){
    const x=(i*173+18)%1182,y=(i*i*157+97*i+63)%624;
    at(x,y,.7+i%3*.23,i*1.74,()=>box(-3,-6,6,12,1,[rose,aurora,gold,frost][i%4],1.5,ink));
  }
  // Mountains spill into a reflective frozen lake.
  for(let i=0;i<11;i++)at(i*136-58,554,1.28+(i*67%87)/100,0,()=>{
    shape('M-138 0L-32 -91L-24 -80L0 -138L46 -75L59 -87L134 0Z',night);
    shape('M-42 -52L0 -138L35 -89L11 -94L-4 -75L-15 -80Z M28 -47L59 -87L95 -43L62 -59L51 -52L53 -64Z','#b0e7ff');
    shape('M0 -138L7 -31L36 0H89Z','#7cd9ff45');
  });
  box(0,544,1200,256,0,gradient(544,800,'#c6f9ff','#4baada','#244795',night));
  shape('M0 549Q237 554 321 757L382 774Q330 623 0 549ZM1200 567Q965 536 825 703Q985 594 1200 567Z','#6de4ff');
  for(let i=0;i<77;i++){
    const x=(i*41)%1202,y=556+(i*179)%240;
    oval(x,y,4+(i%14)*4,i%2+1,'#bcffff59');
  }
  line('M-64 689C119 550 513 759 271 802M1261 618C987 630 767 752 969 806','#ffffff99',5);
  line('M-52 733C146 600 346 720 232 804M1270 631C1002 638 865 748 993 807','#cbefff98',2);
  for(const [x,y,z] of [[58,248,1.3],[280,71,.71],[897,65,.84],[1143,213,1.04],[38,467,.72],[1144,477,.9]])snow(b,x,y,z,cream);
}

function trophy(b:Studio,index:number) {
  const {at,c,shape,line,spark}=b;
  const rim='M300 17C536 17 583 41 583 278Q583 486 300 572Q17 486 17 278C17 41 64 17 300 17Z';
  halo(c,600,364,380,'#bffbff');
  at(600,361,.77,0,()=>{
    c.translate(-300,-300);
    at(0,12,1,0,()=>line(rim,ink,52));
    line(rim,ink,50);
    line(rim,'#ff9844',38);
    line(rim,'#ffed86',32);
    line(rim,cream,22);
    line(rim,ink,13);
    const ice=makeIce();
    c.save();c.clip(new Path2D(rim));
    try {
      ice.paint(c,{index,lit:RINKS[index].stars.map((_,i)=>i),won:true,time:0,reduced:true,frame:0});
    } finally {
      c.restore();
      ice.dispose();
    }
    shape('M29 196Q34 66 129 48L187 41Q63 76 29 196ZM551 360Q512 446 456 451Q504 439 551 360Z','#fffef561');
    for(const [x,y,r] of [[66,62,24],[24,152,11],[514,45,22],[584,256,24],[105,474,15],[463,506,21]])spark(x,y,r,cream);
  });
}

function signature(b:Studio,look:ChiefLook,side:0|1) {
  const {c,gradient,shape,line,box,at,spark}=b;
  const x=side===0?205:995,d=side===0?1:-1;
  const edge=side===0?frost:'#ffb3cb',band=side===0?'#21dada':'#ff588a';
  const shadow=side===0?'#125c9a':'#a72b69';
  // Their matching names and scarf colors travel with the portraits.
  at(x,355,2.3,.07*d,()=>{
    c.translate(-80,-80);
    drawSkater(c,look,side,'ready',.51);
  });
  at(x,558,1,-.055*d,()=>{
    shape('M-130 -14L-174 -26L-165 4L-188 32L-135 43L-117 21H116L140 43L187 31L163 4L175 -26L125 -13Z',shadow,7,ink);
    line('M-163 -6L-154 9L-164 28M162 -8L153 8L163 26',edge,6);
    box(-137,-44,274,107,24,ink,8,ink);
    box(-131,-43,262,70,16,gradient(-43,21,edge,band),6,ink);
    line('M-119 -26Q-117 -34 -107 -34H105',cream,3.5);
    text(b,look.name.toUpperCase(),0,-7,'61px Comic',217,ink);
    text(b,look.species.toUpperCase(),0,43,'900 28px Signs',241,cream);
    spark(-134,-34,13);spark(130,20,9);
  });
}

function header(b:Studio) {
  const {at,gradient,line,shape,spark}=b;
  at(600,82,1,-.023,()=>{
    for(const d of [1,-1])at(0,0,1,0,()=>{
      b.c.scale(d,1);
      shape('M-248 16L-348 -4L-332 21L-348 30L-262 45Z',frost,7,ink);
      line('M-331 8L-278 18',cream,5);
      line('M-307 29L-265 35','#177cbf',5);
    });
    shape('M-86 49L-55 -23L-16 -38L-32 63Z',ink);
    text(b,'STAR',-173,0,'124px Comic',218,gradient(-44,46,cream,'#fff8bd',gold,apricot),14);
    text(b,'CURLING',115,0,'124px Comic',310,gradient(-44,46,cream,cream,'#9effff'),14);
    spark(-282,-36,16);spark(235,49,10);spark(272,-36,15);
  });
}

// Each earned medal has one delighted little face.
function medal(b:Studio,x:number,y:number,z:number,angle:number) {
  const {at,oval,line,gradient,star,spark,shape}=b;
  at(x,y,z,angle,()=>{
    oval(0,4,46,45,'#fa7141',6,ink);
    oval(0,0,46,45,gradient(-46,36,'#fffdd3',gold,apricot),5,ink);
    oval(0,0,35,34,'#ef8746',4,vanilla);
    star(0,0,31,.05,'#fff180','#bd4d31');
    line('M-14 0Q-10 -7 -6 0M6 0Q10 -7 14 0',ink,4);
    shape('M-6 6Q0 19 6 6Z',rose,3,ink);
    spark(-34,-30,16);spark(38,15,10);
  });
}

function podium(b:Studio,title:string,n:number) {
  const {c,shape,line,spark,gradient,at}=b;
  at(600,710,1,0,()=>{
    for(const d of [1,-1])at(0,0,1,0,()=>{
      c.scale(d,1);
      shape('M-161 -13L-285 -45L-359 -56L-324 -11L-374 25Q-312 32 -234 69L-153 35Z','#ba2662',9,ink);
      shape('M-230 -20L-234 69L-178 31Z','#781953',7,ink);
      line('M-320 -42L-296 -10L-325 19M-289 -32L-273 -10L-297 28','#ffba83',8);
    });
    const banner='M-254 -39Q-15 -84 254 -39L237 62Q0 21 -237 62Z';
    shape(banner,gradient(-68,63,'#ff8796','#f53b71','#b42162'),10,ink);
    line('M-239 -29Q-9 -70 239 -29M-225 49Q0 10 225 49','#ffdf89',5);
    text(b,title.toUpperCase().replaceAll(' ','  '),0,-3,'79px Comic',406,cream,7);
    spark(-242,-32,17);spark(237,39,21);
  });
  for(const d of [1,-1])at(600-d*(n-1)*51,621,n===3?.84:1,0,()=>{
    c.scale(d,1);
    shape('M-22 15Q-92 18 -116 -60Q-69 -46 -67 -16Q-69 -43 -34 -60L-23 13Z',gold,6,ink);
    shape('M-17 19Q-66 40 -108 -9Q-77 -15 -62 -1Q-77 -17 -66 -52Q-31 -29 -17 19Z',apricot,6,ink);
    line('M-98 -43L-79 -28M-60 -31L-56 -18M-86 0L-71 5',vanilla,5);
    spark(-121,-32,11);
  });
  for(let i=0;i<n;i++){
    const offset=i-(n-1)/2;
    medal(b,600+103*offset,618+5*Math.abs(offset),1-.1*Math.abs(offset),.24*offset);
  }
}

// The pink comet and its blue partner skate in from the corners.
function comets(b:Studio) {
  const {c,at,oval,shape,line,gradient,spark}=b;
  for(const d of [1,-1])at(d===1?0:1200,0,1,0,()=>{
    c.scale(d,1);
    const ice=d===1,tail=ice?'#1d64cc':'#bd1563',bright=ice?frost:'#ff9cb3';
    const main=ice?'#20dbe5':rose;
    const path='M-36 653Q88 630 131 694L140 751Q75 740 19 704L47 699Q29 679 -36 653Z';
    oval(155,771,67,8,'#10164275');
    shape(path,gradient(649,744,main,tail),5,ink);
    shape('M-11 651Q95 646 134 706Q55 663 65 694Q33 662 -11 651Z',bright);
    line('M-2 696Q11 714 43 725M55 731L66 735',cream,4);
    spark(49,669,11);spark(102,754,9);
    at(154,712,1,-.28,()=>{
      oval(0,3,53,53,ink,6,ink);
      oval(0,0,46,46,gradient(-50,43,bright,main,tail),6,cream);
      line('M-32 -26Q-21 -39 3 -39',cream,7);
      oval(-19,11,10,5,bright);oval(34,11,8,5,bright);
      if(ice) {
        oval(-8,-4,7,10,ink);
        oval(-10,-7,3,4,cream);
        line('M27 -12L19 -4L28 0',ink,6);
      }else line('M-16 -3Q-9 -16 -2 -3M16 -3Q22 -15 28 -3',ink,7);
      shape('M-4 10Q10 15 22 9Q8 39 -4 10Z',ink,5,ink);
      oval(8,18,6,3,rose);
      spark(-36,-32,14);
      spark(42,18,12);
    });
    for(let i=0;i<10;i++){
      const x=85-i*10,y=734+Math.sin(i*3.75)*16;
      oval(x,y,3+i%5,3+i%5,i%2?cream:bright);
    }
    snow(b,58,762,1.25,cream);
    spark(208,748,11);
  });
}

export function curlingPrint(index:number,team:readonly [ChiefLook,ChiefLook],rating:number):HTMLCanvasElement {
  if(!Number.isInteger(index)||!RINKS[index]||![1,2,3].includes(rating))throw new RangeError('A winning rink is required');
  const out=document.createElement('canvas');
  out.width=2400;out.height=1600;
  const c=out.getContext('2d')!,b=studio(c);
  c.scale(2,2);c.lineJoin=c.lineCap='round';
  dusk(b,index);
  trophy(b,index);
  signature(b,team[0],0);
  signature(b,team[1],1);
  header(b);
  comets(b);
  podium(b,RINKS[index].title,rating);
  return out;
}
