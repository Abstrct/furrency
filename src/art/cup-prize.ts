import { dyes, type ChiefLook } from '../game/chief';
import { shade, tint } from './ink';
import { plum, studio, type Studio } from './pair-scenes';

const amber='#c65517', light='#fff9a2', gold='#ffcd20';

// A moonberry has a pale crescent where an ordinary berry would have a blossom.
export function moonberry(b:Studio, x:number, y:number, r:number, tiny=false) {
  const {at,shape,oval,line,spark,gradient}=b;
  at(x,y,r/40,-.12,()=>{
    shape('M0 -29Q-34 -29 -47 -52Q-16 -60 0 -40Q22 -65 50 -48Q36 -27 0 -29Z','#2addb4',tiny?9:6);
    if(!tiny) line('M1 -34L28 -46M-8 -36L-27 -44','#baff9a',3);
    oval(0,0,41,40,gradient(-40,36,'#72dfff','#8860fe','#531eb4','#291051'),tiny?9:6);
    if (!tiny) {
      shape('M-35 -13Q-33 -37 7 -36Q-20 -34 -25 -11Z','#b3f7ff');
      line('M1 32Q25 30 33 11','#c26bff',4);
      oval(-26,9,3,3,'#d59eff');
    }
    shape('M9 -24C-8 -11 0 11 19 9C8 30 -24 18 -20 -5Q-15 -27 9 -24Z',light);
    spark(20,-14,12,'#fff');
  });
}

// The 400-unit die keeps handles, glints, stem and plinth inside one square.
// Use the full silhouette with fewer engravings in the owner's tiny room.
export function drawTrophy(c:CanvasRenderingContext2D,x:number,y:number,size:number,look?:ChiefLook) {
  const b=studio(c);
  const {at,oval,shape,line,box,star,spark,gradient}=b;
  const tiny=size<105, w=tiny?11:7;
  const ribbon=look?dyes[look.dye]:'#fc3581';
  c.save(); c.translate(x,y); c.scale(size/400,size/400);
  c.lineJoin='round'; c.lineCap='round';
  const metal=c.createLinearGradient(-113,0,113,0);
  for(const [t,tone] of [[0,amber],[.13,'#ffb817'],[.28,light],[.4,'#ffce13'],[.72,'#ff9a0d'],[.87,'#fff87f'],[1,'#e47a11']] as const)
    metal.addColorStop(t,tone);

  // Double crescent handles.
  for (const dir of [1,-1]) {
    c.save(); c.scale(dir,1);
    shape('M74 28C156 48 190 -3 144 -81C225 -48 200 73 86 78L72 58Z',gradient(-72,69,light,gold,'#ff9614',amber),w);
    if(!tiny) {
      line('M167 -54C202 -6 175 44 121 59',light,7);
      line('M133 45Q149 38 156 30',amber,4);
    }
    star(147,-83,16,.18,'#ffe38a');
    c.restore();
  }

  // A polished foot and a cut stem.
  box(-104,148,208,39,10,'#442041',w);
  if(!tiny) {
    line('M-87 174H87','#b56a66',5);
    box(-66,155,132,23,6,metal,4);
    line('M-53 162H30',light,4);
  }
  shape('M-94 152V134Q-42 125 -30 102L-24 67H24L30 102Q42 125 94 134V152Z',metal,w);
  box(-98,137,196,15,6,gradient(137,152,light,gold,amber),w*.71);
  oval(0,99,38,13,metal,w*.8);
  if(!tiny) {
    line('M-21 104L-34 124M-51 142H0',light,5);
    oval(0,166,10,9,ribbon,3);
  }

  // Swirls of berry ice cream under a hat of vanilla frosting.
  if(!tiny) {
    at(68,-91,.96,.47,()=>{
      box(-14,-70,28,126,5,'#ffdf8b',6);
      for(let i=0;i<5;i++) line('M-10 '+(-48+i*20)+'l20 -13','#ad473a',9);
    });
  }
  const sundae=shape('M-107 6C-132 -31 -113 -58 -86 -61C-98 -96 -63 -106 -50 -102Q-45 -131 -7 -129Q54 -139 58 -95C97 -96 98 -70 91 -59Q137 -55 105 4Z',gradient(-125,-7,'#fffef1','#ffeec1','#ffa0a6','#f54780'),w);
  c.save(); c.clip(sundae);
  shape('M-103 -53C-61 -37 -53 -89 6 -69Q66 -64 86 -89Q116 -56 68 -36C41 -25 -13 -57 -65 -31Z','#fff8cf');
  shape('M-79 -92Q-38 -75 -8 -99Q24 -111 52 -98Q21 -83 13 -83Q-38 -66 -79 -92Z','#e485a0');
  if(!tiny) {
    line('M-87 -63Q-74 -52 -52 -57M-40 -95L-18 -104','#fff',8);
    for(const [dx,dy] of [[-66,-57],[26,-57],[-17,-33],[53,-75],[-41,-99]]){
      at(dx,dy,1,dx,()=>line('M-5 0H5','#a03873',5));
    }
  }
  c.restore();
  moonberry(b,-9,-140,36,tiny);

  // Sunlit bowl. Highlights follow the taper of the metal.
  shape('M-123 -15Q-110 70 -33 89Q0 101 33 89Q110 70 123 -15Z',metal,w);
  shape('M-108 9Q-70 72 -27 68L26 71Q76 64 107 17Q90 67 27 86Q0 96 -34 84Q-95 62 -108 9Z',amber);
  shape('M-108 1L-58 9L-28 72L-59 56Z',light);
  box(-130,-26,260,35,17,gradient(-25,12,light,gold,'#ff920a'),w);
  if(!tiny) {
    line('M-113 -17H-32M42 -17H85','#fffdd6',6);
    line('M55 58Q84 44 91 28','#fff8a4',6);
    shape('M-111 -49Q-93 -54 -82 -35V-11C-82 3 -101 3 -101 -12V-29L-113 -31Z','#ff79ae',4);
    line('M-96 -36V-25','#fffbcf',4);
  }
  // The Chief's wardrobe colors carry into both the sash and the jewel.
  for(const dir of [1,-1]) {
    c.save(); c.scale(dir,1);
    shape('M13 28L66 32Q79 62 102 87L73 81L59 100L32 60Z',ribbon,w*.85);
    if(!tiny) line('M47 51L61 80',shade(ribbon,.33),7);
    c.restore();
  }
  oval(0,35,45,44,metal,w*.88);
  oval(0,35,33,32,gradient(3,64,tint(ribbon,.62),ribbon,shade(ribbon,.5)),tiny?5:3);
  star(0,32,20,0,light,plum);
  for (const [px,py,r] of [[-133,-108,28],[140,51,19],[-90,113,16],[67,-154,11]]) {
    if(!tiny||r>18) spark(px,py,r,light);
  }
  if(!tiny) {
    spark(-88,26,20,'#fff');
    spark(56,140,12,'#fff');
    spark(28,-153,12,'#fff');
  }
  c.restore();
}
