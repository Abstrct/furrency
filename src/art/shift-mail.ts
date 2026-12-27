/* One little freight train, seven pieces of very precious cargo.
 * All the scenery stays in local game space. No shared names or photos. */
import { letters } from '../game/shift-adventure';
import { drawGlyph } from '../ui/glyphs';
import { studio, plum, gold, vanilla, rose, type Studio } from './pair-scenes';
import { drawKinNow } from './totem';
import { halo } from './paper-lantern';

const cyan='#62f5fa', sea='#16acbd', blue='#2d61a1', red='#e23255';
const skies = [
  ['#19639a','#50dfde','#ffeea0'], ['#260e60','#ac54d0','#ffc2cd'],
  ['#57254c','#ef4a76','#ffd290'], ['#e13665','#ff8c4f','#fffab4'],
  ['#191454','#4d75eb','#55f5fe'], ['#132158','#565bd6','#ffa787'],
  ['#782072','#fc6446','#ffc24b'],
];

function parcel(b:Studio,cargo:typeof letters[number]['cargo']) {
  const {c,at,box,oval,line,shape,gradient,star,spark}=b;
  switch (cargo) {
    case 'Daisy':
      line('M0 88Q-11 52 3 -17',plum,24);
      line('M0 88Q-11 52 3 -17','#61d270',11);
      shape('M-4 72Q-54 73 -62 39Q-14 26 -4 72M-4 56Q20 16 54 30Q44 63 -4 56','#84ec72',7);
      at(0,-27,1,.2,()=>{
        for (let j=0;j<9;j++) {c.rotate(Math.PI*2/9);oval(0,-42,18,34,vanilla,5);}
        oval(0,0,32,32,gold,6);oval(-7,-9,12,6,vanilla);
      });
      break;
    case 'Letter':
      box(-96,-62,192,126,10,vanilla,8);
      shape('M-91 52L0 -10L91 52','#ffd394',5);
      shape('M-94 -53L-4 9Q0 12 4 9L94 -53','#ffecb9',6);
      b.heart(0,9,32,-.14);
      break;
    case 'Cake':
      box(-77,-21,154,107,20,'#ffa445',8);
      box(-74,18,148,26,7,rose,4);
      for (const x of [-45,0,45]) {
        box(x-8,-67,16,40,4,cyan,5);
        at(x,-77,.6,0,()=>shape('M-2 -31Q-30 1 -8 17Q23 27 11 -4Z',gold,7));
      }
      shape('M-81 -15C-82 -45 79 -45 82 -15V4Q69 33 48 2Q19 8 17 0Q-7 36 -24 2Q-42 16 -54 2Q-73 24 -80 4Z',vanilla,7);
      oval(-39,-19,8,8,red);oval(16,-23,7,7,red);oval(64,-10,6,6,red);
      break;
    case 'Crown':
      shape('M-98 -61L-44 -11L0 -87L46 -11L98 -61L74 61H-73Z',gradient(-82,30,'#fffe9f',gold,'#ff7737'),8);
      box(-79,43,158,34,12,gold,7);
      star(0,2,27,0,rose);
      for(const x of [-98,0,98]) oval(x,x?-61:-87,14,14,gold,6);
      break;
    case 'Pearl':
      shape('M0 73Q-121 36 -96 -36Q-82 -69 -53 -52Q-36 -101 0 -68Q39 -101 53 -52Q102 -69 99 -9Q122 32 0 73Z','#ff6594',7);
      oval(0,-8,58,58,gradient(-63,54,vanilla,'#a7f9ff','#6c85ea'),7);
      oval(-18,-27,15,12,'#fff');spark(35,-50,27);
      shape('M-91 23Q-5 76 91 23Q73 91 0 90Q-74 91 -91 23Z','#ff9dc1',7);
      break;
    case 'Spoon':
      at(0,3,1,.53,()=>{
        box(-13,-32,26,126,13,'#80bad8',7);
        oval(0,-53,42,56,gradient(-108,2,vanilla,cyan,'#697adb'),8);
        oval(3,-51,28,44,'#6d90be');
        line('M-19 -58Q-16 -80 3 -85',vanilla,9);spark(25,-88,19);
      });break;
    case 'Clock':
      line('M-58 72L-33 26M58 72L33 26',plum,17);
      oval(-55,-60,41,31,rose,7);oval(55,-60,41,31,rose,7);
      oval(0,0,78,78,red,7);oval(0,0,62,62,vanilla,5);
      line('M0 -49V-43M49 0H43M0 49V43M-49 0H-43M-20 -29L0 0L26 11',plum,8);
      oval(0,0,10,10,rose,4);
  }
}

function train(b:Studio,index:number,distance:number) {
  const {c,at,shape,box,oval,line,star,gradient}=b;
  // The winged boiler, lantern and mail basket share two coupled wheels.
  line('M-262 2H-69M-302 37H-117M-242 80H-100',vanilla,8);
  shape('M-84 -1Q-201 -67 -247 -14Q-234 56 -72 61Z',vanilla,8);
  line('M-222 6L-91 31M-181 33L-130 41','#85b5ef',7);
  box(-106,-16,219,111,29,gradient(-14,90,cyan,sea,blue),9);
  box(-133,72,292,24,9,'#e15548',9);
  box(72,-5,97,91,25,'#df3362',8);
  box(96,-83,48,83,7,'#614274',8);
  box(78,-93,83,31,11,gold,7);
  oval(167,35,25,35,gold,7);oval(173,29,12,18,vanilla);
  box(-132,-32,258,36,10,gold,8);
  for (const x of [-64,89]) {
    at(x,90,1,.34+distance/37,()=>{
      oval(0,0,37,37,red,8);
      for(let j=0;j<5;j++){c.rotate(Math.PI*2/5);line('M0 0V-25',gold,7);}
      oval(0,0,11,11,vanilla,5);
    });
  }
  line('M-67 88H89',plum,14);line('M-67 88H89',gold,6);
  star(-19,40,28,.2);
  for(const x of [-89,48]) oval(x,28,8,8,vanilla,3);
  at(-34,-88,.81,-.11,()=>parcel(b,letters[index].cargo));
  for(const [x,y,s] of [[121,-122,17],[101,-147,24],[53,-169,29]]) {
    oval(x,y,s,s*.73,'#fff8dbcb',4,'#eadffd');
  }
}

function badge(b:Studio) {
  const {c,at,box,oval,gradient,spark}=b;
  for (const side of [-1,1]) at(0,0,1,0,()=>{
    c.scale(side,1);
    for(let j=0;j<3;j++) at(143,-46+j*41,1,-.28+j*.12,()=>{
      box(-66,-26,199-j*32,55,26,vanilla,8); box(-50,8,155-j*29,12,6,'#a0dcfd');
    });
  });
  oval(0,10,135,135,'#d85228',10);
  oval(0,0,135,135,gradient(-123,108,vanilla,gold,'#ff7d35'),9);
  oval(0,0,106,106,'#fb892d',6,'#ce4f25');oval(0,0,91,91,gold,6,vanilla);
  drawGlyph(c,'alpha',0,0,142,plum,2.5);spark(-85,-80,47,'white');spark(108,44,27);
}

export function drawMail(c:CanvasRenderingContext2D,w:number,h:number,index:number,arrived:boolean,golden:boolean,t=1) {
  c.save();
  // On a short phone the gold pass unfolds into a spread. The crew
  // gathers beneath the medal in the illustrated half of the book.
  const tall=golden && w/h<2;
  const height=tall ? 1200*h/w : 380;
  const sun=tall ? height*.33 : 115;
  c.scale(w/1200,h/height);c.lineJoin='round';c.lineCap='round';
  const b=studio(c),{box,at,oval,spark,line,shape,gradient}=b;
  const sky=skies[golden?3:index];
  box(0,0,1200,height,0,gradient(0,height-40,...sky));
  for(let i=0;i<59;i++) {
    const x=i*509%1200,y=(i*203+15)%(height-100);
    if(i%6===0) spark(x,y,10+i%17); else oval(x,y,2+i%5,2+i%5,'#fff8e5b0');
  }
  halo(c,615,sun,236,'#fff8aa');
  oval(615,sun,82,82,'#fff6a6');
  for(let i=0;i<13;i++) {
    at(-50+i*110,height-72,.75+i%4*.21,0,()=>{
      shape('M-111 20L-15 -115Q0 -134 15 -115L108 21Z','#63518f');
      shape('M-35 -85L0 -129L38 -83L16 -87L0 -73L-10 -87Z','#f1d5ff');
    });
  }
  for(let i=0;i<9;i++) {
    const x=(i*487)%1200, y=height-(i%2?46:15);
    oval(x,y,142,80,vanilla);oval(x+91,y-28,80,80,vanilla);
  }
  if (tall) {
    at(600,sun,Math.min(2.1,height/560),-.11,()=>badge(b));
    drawKinNow(c,14,239,height-24,301,{t:1,seed:11,still:true});
    drawKinNow(c,15,949,height-24,301,{t:2,seed:33,still:true});
    at(600,height-169,1.7,0,()=>parcel(b,'Cake'));
  } else if (golden) {
    drawKinNow(c,14,201,370,236,{t:1,seed:11,still:true});
    drawKinNow(c,15,985,370,236,{t:2,seed:33,still:true});
    at(600,181,1,-.11,()=>badge(b));
  } else {
    const travel=arrived?268*(1-(1-t)**2):0;
    line('M-10 345H1210',plum,41);line('M-10 336H1210',sea,21);line('M-10 332H1210',cyan,8);
    for(let i=0;i<24;i++) oval(18+i*52,347,5,5,gold);
    at(350+travel,204,.97,0,()=>train(b,index,travel));
    const pal=letters[index].kin;
    drawKinNow(c,pal,976,336,pal===1?189:208,{t:1,seed:100+index,still:true,crown:pal===1});
    box(776,313,463,85,14,'#552452',8);
    box(757,301,465,34,12,'#f6703b',7);
    for(let i=0;i<6;i++) oval(803+69*i,318,6,6,gold,3);
    if(arrived && t>.4) b.heart(805,87,36*Math.min(1,(t-.4)*3),-.14);
  }
  if (arrived||golden) for(let j=0;j<34;j++) {
    const x=j*379%1200, y=j*191%(height-22);
    if (tall ? y>height-385 || Math.abs(x-600)<281 : y>60 && ((golden&&Math.abs(x-600)<151) || x>821)) continue;
    at(x,y-385*(1-t),1,j*.45+(1-t)*5,()=>box(-5,-10,10,20,3,[gold,cyan,rose,vanilla][j%4],3));
  }
  c.restore();
}
