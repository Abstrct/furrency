/* Painted flats, velvet curtains and paper props for a tiny touring troupe.
 * The set and player share a 1000-unit stage, centered at x=0. The camera
 * reveals more of the wings on wide screens, never stretching the Chief. */
import { drawChief } from './chief';
import type { ChiefLook } from '../game/chief';
import { drawBeast } from './beast';
import { stillInk } from './ink';
import { studio, type Studio, gold, rose, plum, vanilla } from './pair-scenes';
import { halo } from './paper-lantern';

type Ink=CanvasRenderingContext2D;
const cocoa='#321537', dark='#160d29', amber='#f09627', lemon='#fff69a', pearl='#fffbef';
const aqua='#53f6ee', teal='#1388a2';
const colors=[
  ['#932766','#ff7354','#ffce6f','#fed74f'],
  ['#222171','#405cd6','#68bae6','#72f7ff'],
  ['#237ed4','#64dbe3','#ffe796','#baffff'],
  ['#391252','#bf388c','#ffb69e','#ff728f'],
  ['#141131','#392088','#6f42bb','#2af7cc'],
  ['#0e1049','#382c9f','#f47295','#ffc338'],
];
const featured=[1,3,11,9,14,2];

function stage(c:Ink,w:number,h:number,drawing:(b:Studio,half:number,u:number)=>void) {
  if(w<=0||h<=0)return;
  const crop=new Path2D();crop.rect(0,0,w,h);
  c.save(); c.clip(crop);
  c.translate(w/2,0); c.scale(h/1000,h/1000);
  c.lineJoin=c.lineCap='round';
  drawing(studio(c),500*w/h,Math.min(1,w/(1.57*h)));
  c.restore();
}
function wings(b:Studio,fn:(side:number)=>void) {
  for(const side of [-1,1]){
    b.c.save();b.c.scale(side,1);fn(side);b.c.restore();
  }
}
function cloud(b:Studio,x:number,y:number,s:number,top:string,shade:string) {
  const {at,shape,oval,gradient,line}=b;
  at(x,y,s,0,()=>{
    shape('M-203 33Q-166 28 -156 -1Q-144 -29 -97 -20Q-65 -98 -9 -67Q56 -92 66 -37Q103 -47 121 -8Q159 -12 181 33Q126 32 48 45Q-21 69 -113 48Z',gradient(-65,49,top,shade));
    shape('M-148 3Q-129 -30 -101 -9Q-64 -80 -15 -58Q38 -82 57 -37Q25 -42 4 -31Q-68 -50 -76 -3Q-107 -7 -111 3Z',top);
    line('M-135 49H-207M29 64H96M114 44H205',shade,7);
    oval(110,-39,18,12,top);
  });
}
function letter(b:Studio,x:number,y:number,s:number,angle:number,winged=false) {
  const {at,line,shape,box,heart}=b;
  at(x,y,s,angle,()=>{
    if(winged) wings(b,()=>{
      shape('M69 -21C105 -9 118 -31 144 -61Q174 -31 138 -11Q147 10 119 16Q120 31 82 26Z',pearl,7);
      line('M121 -12L93 4M129 8L108 19','#73b4c8',6);
    });
    box(-85,-54,170,108,10,'#fff1cd',9);
    line('M-80 43L-13 1H13L80 43','#c78078',6);
    shape('M-85 -44L0 16L85 -44Q86 -54 79 -54H-77Q-85 -54 -85 -44Z',pearl,7);
    heart(0,5,26,.04);
  });
}
function moon(b:Studio,x:number,y:number,size:number) {
  b.at(x,y,size/100,0,()=>{
    halo(b.c,0,0,252,'#f7cc69');
    b.shape('M26 -99C-65 -18 11 56 95 21Q61 129 -46 86C-146 37 -94 -111 26 -99Z',b.gradient(-98,83,pearl,lemon,gold),6,'#ffb459');
    b.oval(-43,39,12,11,'#e99736'); b.oval(-21,56,7,7,'#fdb03e');
    b.star(51,-26,32,.24,pearl,'#ffb239');
  });
}

function palace(b:Studio,m:number,u:number) {
  const {at,box,shape,line,oval,star,gradient,c}=b;
  halo(c,-m*.55,323,266,'#fff49e');
  oval(-m*.55,323,96,96,'#fff8cb');
  cloud(b,-m*.4,395,1.47,'#ffd693','#ec827c');
  cloud(b,m*.54,291,1.12,'#ffe4a9','#fc8274');
  for(let i=0;i<10;i++){
    const x=m*(i/4.5-1),y=427+(i*73)%134;
    at(x,y,.9+i%3*.37,0,()=>{
      shape('M-70 0L-21 -16L0 -114L38 -29L75 0V359H-70Z','#993969');
      shape('M-11 -75L-9 -96L2 -122L31 -75L10 -89L2 -81Z','#ffe09b');
      for(let j=0;j<3;j++)box(-35+27*j,3,14,37,6,'#ffe09d');
    });
  }
  wings(b,side=>{
    at(m*.62,side<0?472:422,u,0,()=>{
      line('M0 7V-326',cocoa,10);
      shape('M0 -319Q71 -337 109 -300Q57 -309 0 -268Z',rose,7);
      box(-95,-40,190,473,20,gradient(-30,348,'#ffe3ac','#da6f67','#6c2b67'),9);
      box(-66,14,131,193,61,'#923763',8);
      box(-47,35,94,166,43,gradient(29,190,lemon,amber),7);
      line('M0 42V193M-43 125H43',cocoa,9);
      for(let i=0;i<3;i++)box(-89,-1+94*i,21,28,6,'#ffcc84');
      shape('M-118 -31Q-34 -118 0 -268Q25 -133 117 -34L125 -11H-128Z',gradient(-261,-13,'#45437f','#312369'),10);
      line('M-85 -36H82M-61 -84H57M-40 -135H35',gold,9);
      shape('M-24 -149L-2 -222L-6 -146L-41 -79Z','#8cb5eb');
      star(0,-260,23,0);
      box(-117,-25,234,31,7,'#ffb13b',8);
    });
    at(m*.79,517,u,0,()=>{
      shape('M-78 -47H77V261L0 324L-78 264Z','#9e124b',9);
      line('M-56 -32V246L0 295L56 245V-32',gold,7);
      star(0,108,43,.08,gold);
    });
  });
}

function express(b:Studio,m:number,u:number) {
  const {c,at,line,shape,gradient,oval,spark}=b;
  halo(c,-m*.54,372,273,'#91f9ff');
  for(let i=0;i<12;i++){
    const y=(i*103)%534;
    at((i*197)%(m*2)-m,98+y,1,-.21,()=>{
      shape('M-134 -3L207 -17L68 3L-284 14Z','#c8ffff48');
      line('M-180 26L-23 16','#dffbff4d',4);
    });
  }
  wings(b,side=>{
    at(.59*m,side<0?214:311,u,.13,()=>{
      shape('M-46 -86L73 -83L12 61L82 45L-37 253L-8 110L-96 124Z',lemon,18,'#a1eaff');
      shape('M-43 -80L69 -76L0 68L66 56L-24 210L6 91L-86 112Z',gradient(-63,166,'#ffef73','#ffc335'));
      spark(-25,181,35);
    });
    cloud(b,m*.57,178,u*1.7,'#b6dfff','#5863ca');
    cloud(b,m*.92,392,u*1.39,'#8fc5fa','#517cd2');
  });
  for(let i=0;i<7;i++)cloud(b,(i/3-1)*m,623+i%3*41,1.6,'#f5ffff','#8eaef8');
  at(-m*.56,405,u,-.32,()=>{
    for(let i=0;i<4;i++)line('M-114 '+(i*30-54)+'h-134',i%2?lemon:ice,9);
    letter(b,0,0,1,0,true);
    oval(-99,-31,7,7,pearl);
  });
  letter(b,m*.59,470,.73*u,.28,true);
  letter(b,m*.77,570,.47*u,.47);
}
const ice='#a2faff';
function wave(b:Studio,y:number,m:number,s:number,fill:string,crest:string) {
  const {at,shape,line,oval}=b;
  for(let i=0;i<Math.ceil(m*2/(205*s))+2;i++) {
    at(i*s*205-m-144,y+(i%2)*12,s,0,()=>{
      shape('M-120 45Q-73 45 -53 -7C-2 -107 98 -100 111 -32Q66 -42 76 -8Q82 17 121 12V218H-120Z',fill);
      shape('M-63 20Q-20 -101 71 -66Q104 -54 107 -30C24 -49 79 19 37 19Q16 16 32 -9Q-3 41 -10 8Q-9 -4 3 -16Z',crest);
      line('M-61 46Q-23 9 -17 36Q-10 59 22 33',crest,6);
      oval(29,-99,8,11,crest);
      oval(68,-85,6,8,crest);
    });
  }
}
function sea(b:Studio,m:number,u:number) {
  const {at,c,oval,line,shape,box,gradient}=b;
  halo(c,.42*m,326,294,'#fff597');
  oval(.42*m,326,99,99,'#fffbea');
  cloud(b,.5*m,404,1.29,'#fff9dc','#9dc8f4');
  cloud(b,-.39*m,191,.94,'#ffe9c3','#b8def2');
  box(-m,495,2*m,410,0,gradient(489,768,'#22bed1','#174294'));
  at(-.609*m,459,u,0,()=>{
    shape('M-202 82L-143 16L-94 30L-6 -23L89 18L164 91Z','#453e83');
    const tower=shape('M-64 31L-43 -179H46L71 29Z',vanilla,9);
    c.save();c.clip(tower);
    line('M-83 -67L76 -136M-84 44L67 -42','#e33e48',42);
    c.restore();
    box(-39,-244,78,67,8,gold,10);
    shape('M-65 -244L0 -299L61 -244Z',rose,8);
    box(-63,-184,126,19,4,plum);
    shape('M-113 -176L302 -267L314 -173Z','#fffac987');
    oval(0,-213,17,23,pearl);
  });
  for(let i=0;i<3;i++) at(-.39*m+i*67,277-i%2*48,u,.2,()=>{
    line('M-31 -12Q-16 -17 0 4Q17 -14 31 -9',plum,7);
  });
  at(.57*m,368,u,.12,()=>{
    line('M0 -137V172',plum,14);
    shape('M-5 -125Q-5 -134 106 -95L0 -64Z',rose,7);
    shape('M-6 -68L-14 125L-162 118Z',vanilla,8);
    shape('M11 -70L37 113L145 123Z',gold,8);
    shape('M-159 141H168L108 217H-98Z','#b56349',9);
    line('M-122 164L123 164',gold,10);
    oval(34,190,12,13,ice,5);
  });
  wave(b,537,m,1.18,'#266ec9','#a2fff1');
  wave(b,646,m,1.52,'#11679f','#ecfff2');
}

function blossom(b:Studio,x:number,y:number,s:number,angle:number,pale:boolean) {
  const {at,shape,line,gradient}=b;
  at(x,y,s,angle,()=>{
    shape('M-34 -8L-99 -24Q-93 27 -45 39L-53 70Q-4 69 9 49Q76 68 89 -13L44 -11Z','#358d73',8);
    line('M-72 2L-34 26M28 24L65 5','#98da73',6);
    shape('M-53 -2Q-57 -44 -21 -43Q8 -71 30 -41Q69 -41 61 2Q62 33 30 38Q-4 67 -29 36Q-60 38 -53 -2Z',gradient(-49,47,pale?'#ffe3cd':'#ff8cb9',pale?'#ff8396':'#e62364','#9d1f56'),8,'#621733');
    line('M-42 11Q-43 -18 -2 -26C37 -39 52 6 15 21Q-11 26 -13 -2Q-2 -23 17 -6L5 2M-7 25Q-35 27 -31 1',pale?'#ae2b5f':'#8e1641',7);
    line('M-11 -34Q8 -49 25 -32',vanilla,6);
  });
}
function ballroom(b:Studio,m:number,u:number) {
  const {c,at,shape,line,oval,heart,spark}=b;
  moon(b,-m*.47,253,88*u);
  for(let i=0;i<17;i++){
    const x=i*m/8-m;
    oval(x,632+(i*53)%67,140,121+i%5*23,i%2?'#50255f':'#31716d');
  }
  wings(b,side=>{
    at(m*.61,570,u,0,()=>{
      const arch='M-190 211V-157Q-195 -353 10 -351Q176 -350 176 -137V227';
      line(arch,plum,45);line(arch,'#3e905d',31);
      for(let j=0;j<9;j++){
        const a=j*Math.PI/8;
        blossom(b,Math.cos(a)*177,-158-Math.sin(a)*186,.68+j%2*.19,a*.4,(j+side)%3===0);
      }
      for(let j=0;j<5;j++)blossom(b,153-(j%2)*31,j*79-93,.72+j%3*.24,.4*j,j%2===0);
      line('M-184 -163Q-20 -86 180 -167',plum,7);
      for(let j=0;j<7;j++){
        const x=j*47-142,y=-125-(j-3)**2*2;
        halo(c,x,y,48,'#ffcf46');
        oval(x,y,12,13,lemon,4);
      }
      heart(0,-233,53,.04,'#ffd53f');
    });
    for(let i=0;i<4;i++){
      blossom(b,m*(.37+i*.15),625+i%2*41,u*(1.1+i%2*.53),i*.7,i%2===0);
    }
  });
  at(-m*.545,454,u,-.24,()=>{
    shape('M-105 -20L-64 162H66L118 -22Z','#5be6c0',10);
    letter(b,0,2,1.14,.03);
    for(let j=0;j<3;j++)blossom(b,(j-1)*67,88-j%2*22,.71+j%2*.23,j,j===1);
  });
  for(let i=0;i<16;i++){
    const x=(i%2?1:-1)*m*(.36+(i*367%45)*.01);
    at(x,141+(i*197%522),u,i,()=>{
      shape('M-9 -16Q14 -20 21 -5Q6 15 -9 16Q-24 2 -9 -16Z',i%3?rose:'#ffa5c4');
    });
    if(i%3===0)spark(x+18,133+(i*197%522),13,lemon);
  }
}
function cavern(b:Studio,m:number,u:number) {
  const {at,shape,box,line,oval,c,spark,gradient}=b;
  wings(b,side=>{
    at(m*.56,537,u,0,()=>{
      const tunnel='M-141 99V-61Q-146 -245 16 -245Q156 -241 156 -77V121';
      shape(tunnel+'Z','#120b30',60,'#351835');
      line(tunnel,'#965064',31);line(tunnel,'#f2a46b',5);
      for(let i=0;i<4;i++){
        box(i<2?-176:126,-104+116*(i%2),63,28,6,'#659ccf',6);
      }
      for(const d of [-1,1])oval(d*36,-91,11,21,'#ffe36b');
      line('M-75 -213L79 -212M-151 -25L-118 -25',cocoa,10);
      halo(c,110,-11,94,'#ffae2f');
    });
    halo(c,.62*m,548,321,side===1?'#eb5ded':'#51fafe');
    for(let j=0;j<6;j++){
      const v=.31+.098*j;
      const color=side===1?'#e9a3ff':ice;
      at(m*v,659+(j%3)*32,u*(.8+(j*13)%5*.18),.23*(j-2),()=>{
        shape('M-49 -13L-61 -98L-13 -214L48 -156L60 -29L9 17Z',gradient(-208,-2,color,side===1?'#af54ff':'#33c8fc','#3931af'),9);
        shape('M-54 -95L-14 -202L-14 -100L-39 -59Z',pearl);
        shape('M-5 -192L41 -154L3 -108L6 -36L-18 -120Z',side===1?'#fbdeff':'#85ffe8');
        line('M-15 -80L-11 -26',color,7);
        spark(17,-159,25);
      });
    }
    at(m*.62,83,u,0,()=>{
      line('M4 -125L4 153',plum,14);
      halo(c,0,183,164,'#ffda65');
      box(-41,129,82,111,14,gradient(131,234,'#ff9140','#fff9b1'),11);
      line('M-50 134H49M-50 235H48',cocoa,18);
      line('M-24 157V213',pearl,8);
    });
  });
  for(let i=0;i<17;i++){
    const x=(i/8-1)*m;
    at(x,77,.9+(i*17)%7*.11,.09,()=>{
      shape('M-72 -77L-52 28L-17 149L6 98L19 63L67 74L90 -85Z',i%2?'#4a2377':'#211341');
      shape('M-49 -5L-16 139L-12 44Z','#80499f');
    });
  }
}
function heavens(b:Studio,m:number,u:number) {
  const {at,c,line,shape,spark,star,box,oval}=b;
  moon(b,.57*m,256,119*u);
  at(-.52*m,258,u,-.35,()=>{
    shape('M-44 -21L355 -5Q191 14 49 17Z','#65e1fa');
    line('M31 18L294 8',lemon,8);
    star(0,0,53,-.18);
  });
  wings(b,side=>{
    at(.46*m,485,1,0,()=>{
      for(let j=0;j<4;j++){
        c.beginPath(); c.arc(0,0,(193+j*26)*u,0,Math.PI*2);
        c.strokeStyle='#f295d655';c.lineWidth=j===1?8:3;c.stroke();
      }
      for(let j=0;j<12;j++) at(0,0,u,j*Math.PI/6,()=>{
        if(j%3===0)star(0,245,23,.25,lemon);
        else spark(0,245,13);
      });
    });
    for(let j=0;j<7;j++){
      const x=m*(j*.148+.08),y=499+(j*71)%167;
      at(x,y,u,0,()=>{
        const color=side===1?'#4b2980':'#352573';
        box(-54,0,104,304,6,color);
        shape('M-68 2Q-24 -16 4 -123L58 4Z',color);
        oval(5,-115,6,6,gold);
        for(let k=0;k<3;k++)box(-30+28*k,16,14,43,6,k%2?gold:vanilla);
      });
    }
    cloud(b,m*.61,675,1.3,'#f0a6da','#955dde');
  });
  for(let i=0;i<38;i++){
    const x=(i%2?1:-1)*m*(.17+(i*43%67)*.01),y=135+(i*187)%415;
    if(i%5===0)star(x,y,13+i%8,i*.2,i%2?lemon:ice);
    else spark(x,y,7+i%11);
  }
}
const sets=[palace,express,sea,ballroom,cavern,heavens];

function footlights(b:Studio,m:number,act:number) {
  const {c,at,box,line,oval,shape,gradient}=b;
  box(-m,696,2*m,321,0,gradient(699,960,'#873d52','#dc7350','#602040','#24132e'),9);
  for(let j=0;j<24;j++)line('M'+(j/11-1)*m+' 705l'+(j-11)*33+' 242','#4e214797',5);
  for(const y of [734,807,898])line('M-'+m+' '+y+'h'+m*2,'#4e21456c',6);
  const r=Math.min(585,m*.86);
  oval(0,804,r,91,'#732045',10);
  oval(0,791,r,83,colors[act][3],7);
  oval(0,792,r*.96,74,gradient(713,870,'#ce315a','#ff8f56','#c5274f'),5);
  box(-m,895,m*2,130,0,gradient(891,997,'#9c264b','#401839','#24112c'),8);
  box(-m,891,2*m,19,0,amber,8);
  const count=Math.round(m/103);
  for(let i=-count;i<=count;i++){
    const x=i*106;
    at(x,892,1,0,()=>{
      shape('M-36 10L-27 -25H27L36 10Z',plum,5);
      halo(c,0,-10,64,'#ffaf36');
      oval(0,-18,22,17,lemon,6,'#9d493a');
      oval(-6,-23,11,8,'#fff');
    });
  }
  // The orchestra pit is deliberately low enough to make room for dialogue.
  for(let j=0;j<12;j++){
    const x=(j/10.8-1)*m;
    at(x,j%2?982:1009,.83+j%3*.22,.05*j-.33,()=>{
      const shade=j%2?'#35102f':dark;
      if(j%3===0){
        oval(-35,-45,16,66,shade);
        oval(34,-41,16,62,shade);
      }else if(j%3===1){
        shape('M-55 -7L-67 -81L-8 -46L44 -81L62 -22Z',shade);
      }else{
        oval(-51,-48,27,27,shade);oval(45,-47,27,27,shade);
      }
      oval(0,0,76,57,shade);
      if(j%2){
        box(62,-82,14,98,7,plum,6);
        box(62,-79,14,63,6,j%3?gold:aqua,4);
      }
    });
  }
}

function curtains(b:Studio,m:number,u:number,act:number) {
  const {c,line,at,box,oval,shape,star,gradient}=b;
  const drape=act===4||act===5?['#38124c','#76208c','#d346aa']:['#511338','#b61441','#f5414a'];
  // Side drops and a rope that actually gathers the folds.
  wings(b,()=>{
    at(m,0,u,0,()=>{
      c.scale(1,1/u);
      const velvet=c.createLinearGradient(-224,0,0,0);
      velvet.addColorStop(0,drape[0]);velvet.addColorStop(.42,drape[1]);velvet.addColorStop(1,drape[2]);
      shape('M-260 -20Q-206 267 -71 438Q-132 612 -147 800Q-109 863 -77 838Q-29 879 16 831V-20Z',velvet,12);
      shape('M-214 14Q-182 257 -65 413Q-127 206 -134 78ZM-86 483Q-116 729 -67 806L-67 694Z',drape[0]);
      shape('M-89 133Q-37 392 10 427V-28ZM-39 506Q-12 744 -39 818Q-85 753 -39 506Z',drape[0]);
      line('M-196 206Q-146 348 -78 412M-77 480Q-119 625 -123 735',drape[2],12);
      line('M-247 21Q-202 271 -80 421M-79 463Q-138 633 -143 786Q-116 842 -79 823Q-27 868 12 809',gold,8);
      shape('M-95 387L14 428V479L-105 439Z',gradient(387,462,'#ffed83','#eda522','#ac4e27'),9);
      line('M-64 414Q-103 436 -99 510',plum,20);line('M-64 414Q-103 436 -99 510',gold,10);
      shape('M-110 493L-135 558L-71 555L-85 492Z',amber,9);
      oval(-99,490,21,20,gold,7);
      line('M-106 517L-113 541M-96 516L-92 543',lemon,6);
    });
    at(m,0,m/800,0,()=>{
      c.scale(1,800/m);
      shape('M-816 -24H17V62Q-168 237 -384 129Q-631 138 -816 -24Z',drape[0],10);
      shape('M-786 -7H15V53Q-134 170 -398 108Q-644 109 -786 -7Z',gradient(-6,134,drape[1],drape[2],drape[0]),6);
      line('M-765 16Q-618 132 -386 125Q-135 205 -4 74',amber,14);
      line('M-780 7Q-596 127 -381 116Q-149 198 -1 61',lemon,5);
      shape('M-613 -12Q-537 64 -400 78Q-242 129 -57 -16Q-290 59 -438 -10Z',drape[0]);
      shape('M-377 -5Q-291 31 -138 11Q-287 92 -377 -5Z',drape[1]);
      for(let j=0;j<8;j++){
        const x=-58-j*43,y=120+33*Math.sin(j*.425);
        oval(x,y,9,11,gold,4);
      }
    });
    at(m*.792,118,u,.55,()=>{
      shape('M-33 -103H32V-60L52 -5Q0 16 -52 -5L-31 -61Z',plum,9);
      box(-35,-70,70,13,5,'#686081');
      oval(0,0,55,19,gold,9);
      halo(c,0,0,130,'#fff29a');
      oval(0,0,40,10,pearl);
    });
  });
  at(0,1,Math.min(1,u+.17),0,()=>{
    shape('M-108 -12H108Q100 24 58 23Q39 58 0 67Q-38 58 -59 23Q-100 24 -108 -12Z',amber,7);
    star(0,12,47,0,lemon);
  });
}

export function scenery(c:Ink,w:number,h:number,act:number):void {
  stage(c,w,h,(b,m,u)=>{
    const {at,box,oval,shape,spark,gradient}=b;
    const [high,mid,low]=colors[act];
    box(-m-2,-2,2*m+4,1004,0,gradient(0,690,high,mid,low));
    for(let i=0;i<48;i++){
      const x=((i*313)%2000/1000-1)*m,y=112+(i*47)%531;
      if(i%5===0)spark(x,y,7+i%19);
      else oval(x,y,i%3+2,i%3+2,'#fff6b889');
    }
    sets[act](b,m,u);
    footlights(b,m,act);
    // Two broad cones mix above a warmer ellipse on the boards.
    wings(b,()=>{
      at(m*.792,118,1,0,()=>{
        const edge=m*.792;
        const beam=gradient(-8,676,'#fffdf78a','#ffe68d40','#fff2a715');
        shape('M-47 -12L55 2L'+(313-edge)+' 691Q'+(-edge)+' 769 '+(-edge-274)+' 676Z',beam);
      });
    });
    halo(c,0,486,444,'#ffcc78');
    oval(0,782,Math.min(414,m*.63),67,'#fff79e54');
    for(let i=0;i<30;i++){
      const x=(i%2?-1:1)*m*(.13+i*97%58/100),y=160+(i*29)%570;
      if(i%6===3)spark(x,y,14);
      else oval(x,y,3,4,'#fffdbfa8');
    }
    curtains(b,m,u,act);
  });
}

function firework(b:Studio,x:number,y:number,size:number,color:string,phase:number){
  const {at,c,line,oval,spark,star}=b;
  at(x,y,size/150,phase,()=>{
    halo(c,0,0,219,color);
    for(let j=0;j<22;j++){
      c.rotate(Math.PI/11);
      const end=101+(j*53)%58;
      line('M0 35Q-2 '+(end*.6)+' 9 '+(end-18),j%3?color:pearl,j%3?7:5);
      if(j%4)oval(11,end,6,6,j%2?vanilla:color);
      else spark(14,end,22,j%2?color:pearl);
    }
    star(0,0,39,0,lemon,'#f79120');
  });
}

function hatchling(b:Studio,smile:boolean) {
  const {at,c,shape,oval,line,spark,gradient}=b;
  halo(c,0,0,190,'#fff168');
  shape('M-23 -75Q-3 -114 21 -75L37 -38L76 -30Q119 -25 88 9L62 33L68 74Q65 108 26 84L1 66L-40 86Q-83 109 -66 63L-58 28L-91 -7Q-114 -27 -79 -37L-37 -39Z',gradient(-90,79,lemon,gold,amber),10);
  line('M-73 -20L-27 -27L-8 -67',pearl,9);
  for(const x of [-31,31]){
    at(x,0,1,0,()=>{
      if(smile) line('M-12 3Q0 -19 14 3',dark,9);
      else {
        oval(0,1,11,17,dark);oval(-4,-7,5,5,pearl);
      }
      oval(x*.45,24,13,8,'#ff6e72');
    });
  }
  if(smile) shape('M-17 13Q0 21 18 13Q12 52 -7 38Z',rose,6);
  else oval(0,26,8,9,cocoa);
  shape('M-4 66Q-54 29 -51 71Q-45 95 -4 72Q45 99 50 73Q57 24 -4 66Z',rose,8);
  oval(0,68,12,12,'#ff9ca6',6);spark(73,-36,27,pearl);
}

function trunk(b:Studio,act:number,win:boolean,bow:boolean) {
  const {c,at,shape,box,line,oval,star,spark,gradient,heart}=b;
  // The wardrobe grew legs. It gets a new part in each scene.
  if(act===1)wings(b,()=>{
    shape('M91 -73Q137 -87 154 -130Q175 -89 148 -58Q160 -34 103 -19Z',vanilla,10);
  });
  if(act===2){
    line('M-79 -46V-239',plum,10);
    shape('M-67 -221L84 -102L-60 -99Z',vanilla,10);
    line('M-55 -196L44 -119',rose,13);
  }
  for(const side of [-1,1]){
    if(act===2)continue;
    at(side*67,61+(win?-6*side:0),1,-(win?.57:.23)*side,()=>{
      box(-12,-34,24,56,11,cocoa);
      shape('M-27 4Q3 -12 26 10L33 28H-38Z','#f84b57',8);
      line('M-30 25H29',gold,8);
    });
  }
  const ajar=act>=3||bow;
  at(0,ajar?-93:-42,1,ajar?-.16:0,()=>{
    shape('M-116 -4Q-130 -86 -78 -91H74Q123 -96 117 -4Z',gradient(-93,-6,'#ee9d51','#9c3c37'),10);
    for(const side of [-1,1])box(76*side-15,-91,30,86,6,gold,7);
    box(-36,-108,72,22,9,plum);
    box(-116,-24,233,26,6,ajar?'#6d1937':gold,8);
  });
  if(act===0)at(-23,ajar?-221:-169,.9,-.3,()=>{
    shape('M-87 -48L-33 -21L2 -79L37 -14L79 -57L67 43Q2 69 -63 43Z',gradient(-45,48,lemon,gold,amber),9);
    shape('M-23 4L0 -22L22 7L0 30Z',rose,6);
    line('M-59 31Q2 49 59 28',pearl,6);
  });
  if(ajar) {
    shape('M-123 -79L-114 -40H116L119 -124Q0 -80 -123 -80Z',dark,8);
    halo(c,-4,-74,137,'#ffbd51');
  }
  if(act===3) {
    at(15,-153,1,.16,()=>{
      letter(b,0,0,.89,0);
      blossom(b,-69,34,.73,-.29,false);
      blossom(b,65,47,.6,.41,true);
    });
    heart(101,-202,29,.27);
  }else if(act===4){
    shape('M-44 -61L-93 -198L-21 -124L8 -237L43 -125L100 -188L52 -59Z',gradient(-212,-55,'#fff66e','#ffda49','#ffe26026'));
    line('M94 -27L145 -76M105 10L175 4M-125 -4L-158 -38',pearl,12);
    spark(0,-133,32);spark(83,-146,23);
  }else if(act===5){
    at(13,win?-207:-144,win?1.19:.89,win?.19:-.09,()=>hatchling(b,win));
  }else if(bow&&!win){
    // A single sock salutes a missed cue.
    at(17,-122,.9,.17,()=>{
      shape('M-31 61V-64Q-4 -102 53 -99Q109 -70 64 -48L32 -36L35 55Z',vanilla,9);
      line('M-23 -17H23M-22 6H25',rose,12);
    });
  }
  box(-117,-53,234,104,12,gradient(-50,52,'#e0854e','#8c3640'),10);
  line('M-105 26H108','#752e42',6);
  for(const x of [-82,82]){
    box(x-14,-58,28,110,7,gradient(-54,47,lemon,gold,amber),7);
    oval(x,32,6,6,cocoa);
  }
  box(-129,-70,257,28,6,gold,9);
  box(-24,-74,48,59,10,amber,7);
  if(win) star(0,-46,17,.07,pearl);
  else shape('M-7 -54Q-3 -66 7 -56L5 -48L9 -33H-9L-4 -49Z',plum);
  for(const x of [-44,44]){
    if(win) at(x,-12,1,0,()=>line('M-9 7Q0 -12 11 7',plum,8));
    else {
      oval(x,-9,10,14,dark);
      oval(x-3,-15,4,4,pearl);
    }
    oval(x*1.05,14,12,6,'#fd8699');
  }
  line(bow&&!win?'M-17 19Q0 5 15 20':'M-17 8Q0 28 17 8',plum,7);
  if(act===1)letter(b,87,-82,.44,.18);
  if(act===2) {
    shape('M-156 21Q-98 61 -31 52Q93 67 147 23L103 86H-94Z',teal,9);
    line('M-126 51Q12 109 124 51',ice,9);
  }
}

function costar(b:Studio,act:number,win:boolean) {
  const {c,at,shape,box,star,oval,heart,line}=b;
  const pal=featured[act];
  stillInk(()=>drawBeast(c,pal,0,21,act===5?209:179,{t:0,seed:pal,still:true}));
  if(act===0){
    line('M-98 -163L-148 -200M-121 -109L-181 -105M-111 -138L-166 -162',lemon,11);
    oval(98,-136,13,21,ice,6);
  }else if(act===1){
    letter(b,-3,8,.7,.13);
    for(let i=0;i<3;i++)line('M-109 '+(-22-i*38)+'h-45',ice,8);
  }else if(act===2){
    shape('M-92 6Q-55 -57 12 -59Q91 -61 99 2Q7 39 -92 6Z','#899ac3',11);
    line('M-46 -29Q-17 -43 14 -41',pearl,8);
    oval(-80,0,22,21,'#ba7246',7);oval(82,0,22,21,'#ba7246',7);
  }else if(act===3){
    for(const x of [-57,57])oval(x,-56,20,11,'#ff869d');
    blossom(b,69,13,.87,.23,false);heart(108,-170,27,.16);
  }else if(act===4){
    at(-102,-42,.83,-.41,()=>{
      box(-16,-145,32,183,10,'#b66b33',9);
      shape('M-99 -88Q-14 -190 93 -117Q-13 -144 -99 -88Z','#bedbef',10);
      box(-19,-155,41,40,9,'#aaafc8',7);
    });
  }else{
    shape('M-7 -2Q-89 -52 -59 19Q-50 44 -5 11Q59 57 64 14Q70 -54 -7 -2Z',rose,9);
    oval(0,9,16,16,gold,6);
    heart(-102,-175,35,-.21);
  }
  if(win){star(113,-118,27,.25);star(-102,-70,19,-.3);}
}

export function spotlight(c:Ink,w:number,h:number,act:number,look:ChiefLook,stars:number,bow:boolean):void {
  stage(c,w,h,(b,m,u)=>{
    const {oval,at,star,spark,box}=b;
    const win=bow&&stars>=2;
    const x=Math.min(m*.72,m*.54+87);
    if(win) {
      if(act===5){
        firework(b,-m*.604,244,u*177,rose,.07);
        firework(b,m*.617,369,u*215,gold,-.12);
        firework(b,-m*.499,478,u*152,aqua,-.36);
      }
      for(let i=0;i<(act===5?99:46);i++){
        const px=(i%2?1:-1)*m*(.15+((i*71)%69)*.01),y=109+(i*89)%684;
        at(px,y,u,i*1.62,()=>{
          const color=[gold,rose,ice,vanilla,aqua][i%5];
          if(i%7===0)star(0,0,17,.1,color);
          else box(-6,-17,12,34,3,color,3);
        });
      }
    }
    oval(0,814,Math.min(357,m*.52),44,'#41142f80');
    for(const side of [-1,1])oval(x*side,819,136*u,23*u,'#40102f7a');
    const swing=act===1?-.22:act===4?.23:-.1;
    at(-x,783,u,swing,()=>costar(b,act,win));
    at(x,744-u*(win?34:0),u,act===2?-.09:win?.15:.08,()=>trunk(b,act,win,bow));
    drawChief(c,look,0,490,Math.min(842,1.56*m));
    if(win) {
      wings(b,()=>{
        spark(m*.378,378,32,vanilla);
        star(m*.43,605,33,.31,lemon);
      });
    }
  });
}

// A souvenir playbill. The curtain call sits inside a lit arch and the
// detachable ticket carries the act, performer and earned stars.
function mask(b:Studio,happy:boolean) {
  const {shape,line,gradient,star}=b;
  shape('M-73 -58Q0 -24 73 -58Q73 38 34 77Q-3 110 -39 76Q-72 45 -73 -58Z',
    gradient(-51,79,happy?lemon:ice,happy?gold:'#8578f9',happy?amber:'#5650b9'),10);
  line('M-54 -30Q-16 -19 3 -22',pearl,7);
  wings(b,()=>shape('M14 13Q28 -18 55 -8Q34 19 14 13Z',dark));
  if(happy)shape('M-38 28Q-2 47 42 26Q5 105 -38 28Z',cocoa);
  else line('M-26 59Q2 25 28 59',cocoa,13);
  star(1,-6,13,-.1,pearl);
}
function lettering(b:Studio,words:string,font:string,fill:string|CanvasGradient,x:number,y:number,limit:number,outline=0) {
  const {c}=b;
  c.save();c.translate(x,y);
  c.font=font;c.textAlign='center';c.textBaseline='middle';
  if('letterSpacing' in c)c.letterSpacing='1.4px';
  c.scale(Math.min(1,limit/Math.max(1,c.measureText(words).width)),1);
  if(outline) {
    c.strokeStyle=dark;c.lineWidth=outline;
    c.strokeText(words,0,outline*.47);
    c.fillStyle='#ec5e48';c.fillText(words,0,outline*.43);
    c.lineWidth=outline*.45;c.strokeText(words,0,0);
  }
  c.fillStyle=fill;c.fillText(words,0,0);
  c.restore();
}

function marquee(b:Studio) {
  const {at,line,shape,oval,star,spark,gradient}=b;
  // Gold marquee, harlequin masks, and pearl running lights.
  at(900,0,1,0,()=>{
    wings(b,side=>{
      for(let i=0;i<14;i++){
        oval(874,175+i*59,8,9,i%2?lemon:pearl,3);
      }
      shape('M627 92L844 41L817 130L846 204L589 153Z',rose,10);
      line('M654 118L803 80M688 139L807 168',gold,8);
      for(let i=0;i<3;i++)star(639+i*62,100-i*7,i===1?25:18,.19,lemon);
      spark(838,59,36,vanilla);
      at(749,133,.89,-.27,()=>mask(b,side<0));
    });
    shape('M-626 37Q-12 -15 621 36L672 103L624 171Q0 124 -624 171L-674 97Z',gradient(11,171,'#73215d','#341345','#541547'),13);
    line('M-596 37Q0 -4 596 37M-603 153Q0 113 603 153',gold,7);
    star(-612,99,31,-.22);star(611,99,31,.19);
    lettering(b,'MIDNIGHT MASQUERADE','122px Comic, Signs, sans-serif',gradient(-45,44,pearl,'#ffea87',gold),0,86,1100,17);
  });
}

export function poster(canvas:HTMLCanvasElement,act:number,look:ChiefLook,stars:number,title:string):void {
  const c=canvas.getContext('2d')!;
  const b=studio(c),{at,box,shape,oval,star,spark,gradient}=b;
  c.save();c.scale(canvas.width/1800,canvas.height/1200);
  c.lineJoin=c.lineCap='round';
  box(0,0,1800,1200,0,dark);
  box(14,14,1772,1172,38,'#591944',7,gold);
  box(36,45,1728,1090,14,dark,7,amber);
  at(46,122,1,0,()=>{
    scenery(c,1708,934,act);
    spotlight(c,1708,934,act,look,stars,true);
  });
  marquee(b);

  // The ticket cuts into the orchestra pit, below the actor's hands.
  box(51,970,1698,198,27,gradient(966,1175,pearl,'#ffecbd','#ffc785'),11);
  box(65,984,1670,170,18,'',5,'#b46449');
  for(const x of [343,1292]){
    for(let i=0;i<10;i++)box(x-3,985+i*18,6,11,3,'#bd7954');
    oval(x,969,17,14,dark);
    oval(x,1167,17,15,dark);
  }
  at(200,1060,1,-.095,()=>{
    shape('M-78 -48L-116 85L-65 69L-34 96L-2 -26L40 101L66 73L122 86L68 -44Z',rose,8);
    oval(0,0,98,98,amber,9);
    oval(0,0,81,81,'#491441',7,lemon);
    lettering(b,'ACT','33px Titles, sans-serif',vanilla,0,-41,76);
    lettering(b,String(act+1).padStart(2,'0'),'100px Comic, Signs, sans-serif',gold,0,22,111);
    spark(-84,-66,31);spark(78,68,23);
  });
  lettering(b,title.toUpperCase(),'112px Comic, Signs, sans-serif',plum,815,1040,856);
  lettering(b,('Starring '+look.name+'  ·  '+look.species).toUpperCase(),'47px Signs, sans-serif','#822843',815,1115,837);
  for(let i=0;i<3;i++) {
    const earned=i<stars;
    star(1503+(i-1)*112,1035+(i===1?-14:6),i===1?68:52,(i-1)*.18,earned?gold:'#f4c79d',earned?plum:'#b27259');
    if(earned)spark(1527+(i-1)*112,1025+(i===1?-30:-3),14,pearl);
  }
  lettering(b,stars+' OF 3 STARS','43px Titles, sans-serif',plum,1503,1119,340);
  c.restore();
}

// Each ticket keeps the costume from that act, including its own face paint.
type Credit={look:ChiefLook;stars:number;title:string};
function ticket(b:Studio,act:number,{look,stars,title}:Credit,foil:boolean) {
  const {c,box,at,oval,star,gradient,spark}=b;
  box(-268,9,542,405,16,'#140926ab');
  box(-270,0,540,405,16,gradient(0,402,pearl,foil?gold:vanilla,pearl,'#ffdaa5'),8,dark);
  at(-262,8,1,0,()=>{
    scenery(c,524,310,act);
    spotlight(c,524,310,act,look,stars,true);
  });
  box(-262,315,524,6,0,foil?gold:cocoa);
  for(const x of [-164,103]){
    for(let j=0;j<6;j++)box(x-2,328+j*12,4,7,2,'#b76645');
    oval(x,404,9,10,dark);
  }
  oval(-216,362,35,35,cocoa,5,amber);
  lettering(b,String(act+1).padStart(2,'0'),'44px Comic, Signs, sans-serif',gold,-216,362,54);
  lettering(b,title.toUpperCase(),'43px Comic, Signs, sans-serif',plum,-31,347,239);
  lettering(b,(look.name+' · '+look.species).toUpperCase(),'23px Signs, sans-serif','#922148',-31,382,234);
  for(let i=0;i<3;i++){
    const won=i<stars;
    star(183+(i-1)*43,i===1?351:365,i===1?29:21,(i-1)*.15,won?gold:'#f3c9a6',won?plum:'#a96346');
  }
  if(foil){spark(-239,335,16);spark(212,340,17)}
}

export function album(canvas:HTMLCanvasElement,shows:readonly Credit[]):void {
  const c=canvas.getContext('2d')!;
  const b=studio(c),{at,shape,box,star,spark,gradient,oval}=b;
  const total=shows.reduce((n,s)=>n+s.stars,0);
  const foil=total===18;
  c.save();c.scale(canvas.width/1800,canvas.height/1200);
  c.lineJoin=c.lineCap='round';
  box(0,0,1800,1200,0,dark);
  const frame=foil?gradient(0,1200,lemon,rose,'#9651f6',ice,lemon,amber):gold;
  box(10,10,1780,1180,42,frame);
  box(18,18,1764,1164,34,gradient(0,1186,'#591943',foil?'#0a5475':'#361751','#591944'));
  box(43,41,1714,1118,17,'',5,foil?ice:gold);
  marquee(b);
  shows.slice(0,6).forEach((show,i)=>{
    const col=i%3-1;
    at(900+col*562,i<3?186:607,1,col*.009,()=>ticket(b,i,show,foil));
  });
  at(900,1098,1,0,()=>{
    wings(b,()=>{
      shape('M562 -34L835 -62L790 1L835 64L574 37Z',rose,10);
      star(734,0,32,-.2);spark(783,-23,15);
    });
    box(-661,-60,1322,122,48,foil?gradient(-60,60,pearl,gold,amber):plum,10);
    box(-647,-48,1294,98,39,'',4,foil?cocoa:gold);
    const color=foil?plum:vanilla;
    lettering(b,'CAST ALBUM','87px Comic, Signs, sans-serif',color,-352,2,498);
    lettering(b,total+' / 18 STARS','87px Comic, Signs, sans-serif',color,361,2,498);
    if(foil) {
      // Scalloped holographic seal behind the happy baby star.
      for(let i=0;i<24;i++)at(0,0,1,i*Math.PI/12,()=>oval(0,70,13,20,[aqua,rose,gold,pearl][i%4]));
      oval(0,0,75,75,gradient(-72,72,aqua,'#7747d9','#ff5c8f'),6,gold);
      wings(b,()=>{spark(96,-38,28);spark(114,31,18,lemon)});
    }
    at(0,0,foil?.71:.77,-.12,()=>hatchling(b,foil));
  });
  c.restore();
}
