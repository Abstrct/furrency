/* Midnight at the floating bakery. Shapes use the same ink and sugar colors
 * as the café. Everything below is drawn once per size or celebration state. */
import { asSpecies, defaultChief, type ChiefLook } from '../game/chief';
import { drawChief } from './chief';
import { studio, gold, plum, rose, vanilla, type Studio } from './pair-scenes';
import { halo } from './paper-lantern';
import { drawTrophy, moonberry } from './cup-prize';
export { drawTrophy } from './cup-prize';

type Ink=CanvasRenderingContext2D;
const cream='#fff8d9', caramel='#e18b45', cocoa='#59233c', mint='#43e4ce';

function cloud(b:Studio,x:number,y:number,scale:number) {
  b.at(x,y,scale,0,()=>{
    b.shape('M-195 4Q-182 -19 -142 -23C-146 -67 -83 -91 -62 -55C-50 -126 34 -128 45 -62C91 -98 155 -48 145 -19Q191 -18 201 8Q94 27 -195 4Z',b.gradient(-110,20,'#fff0db','#ffa8ce','#9966bf'));
    b.shape('M-170 5Q-104 -1 -90 -16Q-70 -50 -28 -32Q-12 -53 18 -37Q58 -40 72 -4Q142 -12 176 6Q44 29 -170 5Z','#8c60b7');
  });
}

function sky(b:Studio,h:number,won:boolean) {
  const {at,c,box,oval,spark,shape,line,gradient}=b;
  const horizon=h*.74;
  box(0,0,1200,h,0,gradient(0,horizon,'#121646','#392979','#9b49bd','#f66d96','#ffc476'));
  shape('M-10 223Q311 -38 572 153Q336 45 -10 269ZM1198 128C1069 117 930 221 804 133Q911 168 991 133Q1128 87 1198 110Z','#be82fa36');
  for(let i=0;i<105;i++) {
    const x=(i*479+27)%1200, y=11+(i*37+i*i*21)%(horizon*.73);
    if(i%8===3) spark(x,y,5+i%10);
    else oval(x,y,1.1+i%3,1.1+i%3,i%4?'#ffdfc08e':'#ffe9ac');
  }
  // A slim moon and a flurry of firework petals.
  at(790,h*.166,Math.min(.88,h/834),-.3,()=>{
    halo(c,0,0,145,'#ffdf9e');
    shape('M11 -61C-15 -21 20 30 62 11C46 91 -72 67 -63 -10Q-57 -65 11 -61Z',gradient(-50,55,vanilla,'#fff079','#fca63c'),4,'#ffedbf');
    oval(-36,14,10,11,'#f29e49a3'); oval(-21,32,5,5,'#ee933fa5');
    spark(35,-19,24,gold);spark(65,-32,9);
  });
  if(won) for(const [x,y,s] of [[197,h*.128,1],[1023,h*.25,.77],[733,h*.09,.66]]) {
    at(x,y,s,.4,()=>{
      for(let j=0;j<20;j++) {
        c.rotate(Math.PI/10);
        line(j%2?'M0 32L0 58':'M0 43Q6 62 10 95',j%2?mint:'#ffd956',5);
        spark(j%2?0:9,j%2?82:114,6);
      }
    });
  }
  // A distant skyline on floating islands.
  for(let i=0;i<11;i++) {
    const x=i*129-33, y=h*(.49+i%3*.052);
    at(x,y,.89-(i%4)*.085,.05*(i%2),()=>{
      oval(0,0,71,15,'#5d3884');
      shape('M-60 6L-31 24L-27 16L-6 48L12 25L26 32L64 6Z','#473574');
      shape('M-36 -5V-49L-7 -88L14 -34V-57L20 -93L33 -60V0Z','#543878');
      box(-24,-43,9,17,4,'#f9ad83');box(-9,-46,9,16,4,gold);
    });
  }
  for(let i=0;i<7;i++) cloud(b,i*224-40,horizon-8-(i%3)*29,1+(i%3)*.27);
}

function bakery(b:Studio,x:number,y:number,scale:number) {
  const {at,shape,line,oval,box,gradient,spark,star}=b;
  at(x,y,scale,0,()=>{
    // Cutaway of a floating sponge cake, complete with a jam seam.
    shape('M-128 -2Q-100 65 0 104Q98 71 130 -3Z','#683b76',6);
    shape('M-110 -4L-62 47L-55 31L-17 83L-10 55L8 62L57 39L112 -4Z','#ab6f9c');
    box(-132,-9,265,44,20,caramel,6);
    line('M-123 10H125','#be3766',9);
    oval(0,-7,145,24,'#f8c384',6);
    shape('M-143 -10Q-123 -28 -84 -14Q-32 -32 -7 -17Q71 -23 89 -12Q122 -20 142 -7C155 15 125 15 110 8Q72 29 55 6C43 22 26 21 14 18Q4 46 -12 19Q-65 27 -73 10C-98 23 -139 12 -143 -10Z',cream,5);
    box(-92,-97,184,87,12,'#cd6671',7);
    box(-32,-87,64,84,20,'#562140',6);
    box(-23,-75,46,64,19,gradient(-75,-8,'#ef715b','#fff871'),4);
    line('M-18 -29L12 -64M-6 -19L11 -37','#fff8ae',5);
    for(const side of [-1,1]) {
      box(side*65-14,-69,28,46,14,'#ffde71',5);
      line('M'+(side*65-14)+' -46h28',cocoa,5);
    }
    shape('M-104 -89Q-92 -163 4 -180Q95 -162 104 -87Z','#bf4364',6);
    shape('M-91 -121Q-42 -167 3 -165Q74 -159 88 -120Q67 -102 46 -123Q29 -91 5 -117Q-14 -94 -42 -122Q-69 -88 -91 -121Z',cream,5);
    for(let i=0;i<7;i++) {
      box(-105+i*30,-106,30,29,13,i%2?'#fff4ac':'#ff5a75',4);
    }
    star(-2,-174,27,.12,gold);
    for(const [px,py] of [[-91,-10],[106,-46],[-116,42],[94,60]]) spark(px,py,13);
  });
}

// The eaves are made of chocolate, with piping around the upper lip.
function eaves(b:Studio) {
  const {mirror,shape,line,box,oval,spark}=b;
  mirror(()=>{
    line('M-12 24Q363 88 491 -33',plum,7);
    for(let i=0;i<10;i++) {
      const t=i*.095,x=-12+750*t-247*t*t,y=24+128*t-185*t*t;
      box(x-3,y,6,23,3,cocoa); oval(x,y+27,9,13,i%3?'#ffee98':mint,4);
      spark(x,y+24,8);
    }
    shape('M0 0H266Q126 21 0 180Z','#6e2343',6);
    shape('M-8 -5H257Q242 19 200 20Q202 56 150 43Q130 89 100 80Q103 116 63 118Q70 154 36 150Q29 201 -11 200Z','#ff96b0',7);
    shape('M-7 -3H198Q178 26 133 24Q123 66 89 60Q72 94 45 93Q39 132 -4 145Z',cream);
    for(let j=0;j<6;j++) line('M'+(12+j*24)+' '+(103-j*18)+'l10 4',j%2?'#ef4366':'#18aba9',6);
  });
}

// The courier at the counter keeps his flying goggles under the pastry toque.
const ferret:ChiefLook={
  ...asSpecies(defaultChief,'Ferret'),eyes:'Soda',dye:'Cherry',outfit:'Sailor',
  pose:'Proud',hat:'Goggles',mood:'Grin',tail:'Curled',
};
function baker(b:Studio,x:number,y:number,scale:number,won:boolean) {
  const {c,at,line,shape,box,oval,gradient,star}=b;
  at(x,y,scale,-.045,()=>{
    at(-2,-164,.94,-.065,()=>{
      shape('M-80 1Q-107 -28 -103 -64C-153 -90 -112 -150 -62 -132C-49 -189 25 -193 47 -145C99 -168 145 -110 106 -70Q101 -31 78 -3Z',gradient(-153,0,'#ffffff','#fffae6','#d2cdea'),9);
      shape('M-96 -84Q-64 -53 -75 -105Q-57 -47 -12 -54Q33 -58 85 -100Q65 -47 50 -45L-90 -13Z','#f1e1d9');
      line('M-100 -65Q-73 -42 -77 -26M-47 -68L-35 -26M80 -70Q48 -46 49 -19M7 -73L1 -34','#a1849e',7);
      shape('M-90 -25Q-18 -51 91 -28L84 3Q-6 -10 -80 6Z',vanilla,7);
      star(1,-40,22,.12,gold);
    });
    drawChief(c,won?{...ferret,mood:'Joy',pose:'Paws up'}:ferret,0,0,494);
    // Catchlight on the whisk. A little frosting still clings to it.
    at(won?-158:-121,won?99:169,1,won?-.18:-.37,()=>{
      box(-14,-89,28,won?43:60,10,'#ef496d',6);
      box(-19,-94,38,21,8,gold,5);
      const whisk='M0 -95C-114 -261 105 -269 0 -95ZM0 -95Q-36 -237 0 -210Q36 -237 0 -95Z';
      line(whisk,plum,12);line(whisk,'#dbedff',5);
      shape('M-33 -183Q-50 -209 -13 -220Q-4 -238 -27 -250Q44 -247 36 -188Q29 -148 16 -177Q-8 -196 -12 -169Q-20 -144 -33 -183Z',cream,6);
      line('M-13 -211Q28 -215 30 -199','#ff97b3',7);
    });
    for(const dir of [-1,1]) {
      oval(dir*31,178,6,6,gold,3);
      oval(dir*31,199,6,6,gold,3);
    }
  });
}

function table(b:Studio,top:number,h:number) {
  const {box,gradient,shape,mirror,line,oval,at}=b;
  box(0,top,1200,h-top,0,gradient(top,h,'#ffdf94','#efa269','#b34f5b'),7);
  line('M0 '+(top+12)+'H1200',vanilla,8);
  for(let i=0;i<19;i++) {
    box((i*317)%1200,top+19+(i*31)%(h-top-20),68,5,3,'#9d393a41');
  }
  mirror(side=>{
    at(42,h-17,.9,.1,()=>{
      oval(48,-12,186,45,'#56203b6b');
      oval(35,-25,179,46,'#8d3553',7);
      oval(35,-34,182,43,'#f8f1cd',7);
      for(let j=0;j<3;j++) {
        const tone=(side===1?['#ff5572','#48d8bb','#ad77ff']:['#fbad31','#ff82b0','#63ded5'])[j];
        at(32,-60-j*41,1,[.08,-.12,.09][j],()=>{
          box(-74,-29,148,51,24,tone,6);
          box(-76,-9,152,17,8,cream,5);
          line('M-41 -18H-10','#ffffffaf',7);
        });
      }
      shape('M120 -24L129 -56L196 -60L200 -26Q165 -13 120 -24Z',caramel,5);
      oval(162,-59,42,19,cream,5);
      moonberry(b,144,-71,24);moonberry(b,180,-76,22);
    });
  });
}

function podium(b:Studio,y:number) {
  const {at,shape,oval,line,gradient,mirror}=b;
  at(600,y,1,0,()=>{
    oval(0,26,318,47,'#60213b75');
    shape('M-278 -9V29Q0 107 278 29V-9Z',gradient(-8,66,'#792a4b','#501739'),8);
    line('M-258 22Q0 86 258 22','#ffc55a',7);
    oval(0,-11,278,49,'#ffcb45',8);
    oval(0,-12,255,40,'#b83362',5);
    oval(0,-7,171,24,'#661447');
  });
  mirror(()=>{
    for(let i=0;i<4;i++) b.oval(383+i*56,y+36+i*5,5,5,vanilla);
  });
}

function confetti(b:Studio,h:number) {
  const colors=[gold,rose,mint,'#af86ff',cream];
  for(let j=0;j<39;j++) {
    const x=(j*307+48)%1200;
    const y=j%3===0?(j*117)%(.2*h):h-(j*71)%(.22*h);
    if(x>438&&x<762) continue;
    b.at(x,y,1,j*1.27,()=>{
      b.box(-8,-16,16,32,4,colors[j%5],3);
      b.line('M-3 -9V-3','#fffdbe',4);
    });
  }
}

/** Wide phone layouts bring the counter forward, keeping the characters round. */
export function drawCupPoster(c:Ink,w:number,h:number,won:boolean,look:ChiefLook) {
  if(!(w>0&&h>0)) return;
  c.save(); c.beginPath(); c.rect(0,0,w,h); c.clip();
  c.scale(w/1200,w/1200); c.lineCap=c.lineJoin='round';
  const b=studio(c), height=1200*h/w, u=Math.min(.905,height/755);
  const counter=height*.748, foot=height*.872;
  sky(b,height,won);
  eaves(b);
  bakery(b,415,height*.247,.66*u);
  bakery(b,1111,height*.22,.51*u);
  // Dedicated backlight for the gold silhouette.
  b.at(600,height*.512,1,0,()=>{
    for(let i=0;i<27;i++) {
      c.rotate(2*Math.PI/27);
      b.shape('M-4 -90L-18 -640H24L4 -90Z',won?'#fff79150':'#ffbaf431');
    }
    halo(c,0,0,362,won?'#ffe577':'#ff99d3');
  });
  table(b,counter,height);
  b.oval(257,counter+10,182,24,'#a746485f');
  b.oval(966,counter+10,184,24,'#9b40485f');
  const cy=counter-203*u;
  baker(b,233,cy,u,won);
  b.at(967,cy,u,won?-.1:.055,()=>{
    if(won||look.pose!=='Wave') c.scale(-1,1);
    drawChief(c,won?{...look,mood:'Grin',pose:'Paws up'}:look,0,0,508);
  });
  podium(b,foot);
  const size=Math.min(521,height*.826);
  drawTrophy(c,600,foot-size*.481,size,won?look:undefined);
  for(const [x,y,r] of [[483,.37,18],[742,.32,23],[424,.76,19],[775,.716,19],[674,.136,14]]) b.spark(x,y*height,r);
  if(won) confetti(b,height);
  c.restore();
}

/** The crescent seal sits over the center aisle at (50%, 18%). The two
 * packs stand at x = 24% and x = 76%, lit from the opposite wings. */
export function drawArena(c:Ink,w:number,h:number) {
  if(!(w>0&&h>0)) return;
  c.save(); c.beginPath(); c.rect(0,0,w,h); c.clip();
  c.lineJoin=c.lineCap='round';
  c.scale(w/1200,w/1200);
  const b=studio(c), {at,oval,line,shape,gradient,box,mirror,spark}=b;
  const height=1200*h/w, wall=.58*height;
  box(0,0,1200,height,0,gradient(0,wall,'#160f40','#492f7c','#df709a'));
  for(let i=0;i<89;i++) {
    const x=i*401%1200,y=i*173%(wall*.79);
    spark(x,y,2+i%6,'#ffec9f7a');
  }
  for(let i=0;i<7;i++) cloud(b,i*205,wall-10-(i%3)*25,.92+i%2*.38);
  mirror(side=>{
    const trim=side===1?'#47cfe3':'#f87dab';
    const fabric=side===1?'#166390':'#8c315f';
    halo(c,278,wall*.35,414,trim);
    // Pillars and a garland of soft amber bulbs frame the battlefield.
    for(const x of [14,168,334,495]) {
      box(x-23,-28,46,wall+60,5,'#47234d',6);
      box(x-11,0,18,wall,2,'#935274');
      box(x-5,0,5,wall,1,'#d6968e');
      for(let j=0;j<3;j++) box(x-29,wall-112+j*51,58,21,5,'#aa6074',4);
    }
    shape('M-5 6H537L530 136Q441 72 386 160Q319 81 241 166Q142 97 85 183Q41 126 -5 150Z','#43244f',8);
    line('M0 85Q259 207 524 45','#281735',11);
    for(let i=0;i<17;i++) {
      const t=(i+.25)/17,x=t*521,y=85+244*t-284*t*t;
      oval(x,y+6,7,8,'#ffd892',3);
      if(i%2===0) spark(x,y+5,8,cream);
    }
    shape('M-10 -10H541Q375 140 8 83Z',fabric,8);
    line('M-9 54Q276 146 510 9',trim,6);
    shape('M-21 -10H154Q81 130 54 224Q35 311 -20 403Z',fabric,7);
    line('M101 -20Q54 167 -4 198',trim,8);
    const accents=side===1?'#39d5ce':'#f46ca3';
    box(-5,wall-80,613,106,7,'#442449',7);
    box(-5,wall-78,613,8,0,'#d9916a');
    for(let i=0;i<19;i++) {
      box(3+32*i,wall-59,15,35,6,i%4===0?accents:'#faac6b');
    }
    box(-5,wall-17,613,21,0,'#8d4769',6);
  });

  // Raised doorway behind the judging stand.
  at(600,.189*height,Math.min(1,height/700),0,()=>{
    box(-92,-100,184,421,86,'#41224c',7);
    box(-79,-87,158,410,74,'#bd756a',5);
    box(-68,-76,136,398,64,'#35204a',5);
    line('M-9 -20V180M9 -20V180','#57255c',9);
    oval(0,0,78,79,'#2f183d',7);
    oval(0,0,67,67,'#391e43',5,'#ffbe56');
    shape('M2 -51C-27 -10 8 35 50 7Q38 64 -16 46C-69 26 -54 -40 2 -51Z',gradient(-47,44,vanilla,gold,'#f1863a'),4);
    spark(21,-19,23,'#ffdf65'); spark(42,-34,9,cream);
  });
  // Carved diamond tiles. The middle strip carries the live action lettering.
  box(0,wall,1200,height-wall,0,gradient(wall,height,'#6e3b65','#3d2052','#20173e'));
  for(let j=0;j<7;j++) {
    const y=wall+(height-wall)*(j/6)**1.45;
    box(0,y,1200,4,0,'#e3a98f42');
  }
  at(600,wall,1,0,()=>{
    for(let j=-6;j<=6;j++) {
      line('M'+(j*106)+' 0L'+(j*233)+' '+(height-wall),'#f3c6b642',5);
    }
  });
  mirror(side=>{
    const color=side===1?'#103f68':'#631e57';
    const glow=side===1?'#48c8df':'#ff7593';
    oval(264,height*.805,275,height*.078,color,6,'#2a173e');
    oval(264,height*.79,274,height*.074,'',5,glow);
    const fade=c.createRadialGradient(272,height*.482,67,285,height*.44,430);
    fade.addColorStop(0,'#1e1036d0'); fade.addColorStop(.66,'#26153870'); fade.addColorStop(1,'#23143800');
    box(-5,0,1210,height,0,fade);
  });
  c.save(); c.translate(0,wall); c.scale(1,(height-wall)/300);
  shape('M543 0H657L706 300H494Z','#63214b',6);
  line('M550 8L511 300M650 8L689 300','#c67959',5);
  for(let i=0;i<5;i++) {
    const s=20+i*4;
    at(600,40+i*54,s/30,0,()=>shape('M-26 0L0 -15L26 0L0 15Z','',3,'#cf618271'));
  }
  c.restore();
  const fog=c.createLinearGradient(0,0,0,height);
  fog.addColorStop(0,'#1e102c0a'); fog.addColorStop(.41,'#180d3370');
  fog.addColorStop(.67,'#17093266'); fog.addColorStop(1,'#140c341a');
  box(0,0,1200,height,0,fog);
  mirror(()=>{
    at(0,height,1,0,()=>{
      shape('M0 -96Q38 -92 44 -43Q94 -49 126 0H0Z','#291637',7);
      moonberry(b,39,-41,29,true);
      moonberry(b,90,-21,19,true);
      spark(93,-66,12,gold);
    });
  });
  c.restore();
}
