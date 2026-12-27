/** An illustrated book spread, printed at twice its design resolution.
 * All travel details come from the supplied snapshot. Only the local
 * character name, species and collection labels get typeset. */
import type { ChiefLook } from '../game/chief';
import type { Passport, Stamp } from '../game/passport';
import { studio, type Studio } from './pair-scenes';
import { drawHolder, drawStamp } from './passport';
import { drawFerry, drawWhale } from './ferry';

const ink='#141b35',paper='#fff8df',gold='#ffdb49',bright='#fff7a7',coral='#fd4a68',sea='#0d555a';
const turn=Math.PI*2;
type Paint=string|CanvasGradient;

function letter(b:Studio,words:string,x:number,y:number,font:string,w:number,paint:Paint,
  edge=0,pen=ink,spacing=1) {
  const {c}=b;
  c.save();
  c.font=font+', sans-serif';
  c.textBaseline='alphabetic';c.textAlign='center';
  if('letterSpacing' in c)c.letterSpacing=spacing+'px';
  const m=c.measureText(words),base=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5;
  c.translate(x,y);
  c.scale(Math.min(1,w/Math.max(1,m.width,m.actualBoundingBoxLeft+m.actualBoundingBoxRight)),1);
  if(edge) {
    c.strokeStyle=pen;c.lineWidth=edge;c.strokeText(words,0,base);
  }
  c.fillStyle=paint;c.fillText(words,0,base);
  c.restore();
}

function heading(b:Studio,words:string,size:number,span:number,foil=false) {
  const line=size*.15;
  const face=size+'px Comic';
  letter(b,words,0,line*.55,face,span,foil?'#ec5f28':'#0285a2',line*1.35);
  letter(b,words,0,0,face,span,b.gradient(-size*.33,size*.35,
    ...foil?[paper,bright,gold,'#ff9b24']:[paper,paper,'#91fff2']),line*.76);
}

function cloud(b:Studio,x:number,y:number,z:number,edge:string) {
  b.at(x,y,z,0,()=>{
    b.shape('M-93 3Q-84 -11 -70 -9Q-72 -29 -49 -24Q-36 -60 -7 -42C19 -82 58 -45 49 -18Q70 -26 74 -6L98 4Q43 18 23 8Q-6 28 -44 9Q-65 15 -93 3Z',
      b.gradient(-52,11,paper,'#fffaf4',edge));
    b.line('M-80 13H-57M-24 19H38M61 11H80',paper,3);
    b.shape('M-11 -33Q10 -64 37 -41Q6 -48 -11 -33Z','#fff');
  });
}

function starCompass(b:Studio,x:number,y:number,z:number,metal:string,line:string) {
  const {at,c,shape,oval}=b;
  at(x,y,z,0,()=>{
    oval(0,0,35,35,'',2,line);oval(0,0,30,30,'',1,line);
    for(let j=0;j<8;j++){
      c.rotate(turn/8);
      const l=j%2?50:36;
      shape('M-11 -8L0 -'+l+'L11 -8Z',metal,2,line);
      shape('M0 -'+l+'L11 -8H0Z',line);
    }
    oval(0,0,13,13,metal,2,line);
    oval(0,0,5,5,line);
  });
}

function burst(b:Studio,x:number,y:number,z:number) {
  const {c,line,at,oval,spark}=b;
  at(x,y,z,.26,()=>{
    for(let i=0;i<16;i++) {
      c.rotate(turn/16);
      const color=i%3?gold:paper;
      line(i%2?'M0 -8L4 -27':'M2 -16L5 -34',color,3);
      oval(6,-42,2,2,color);
    }
    spark(0,0,11);
  });
}

// A tiny pennant above the outer edge of each floating island.
function island(b:Studio,x:number,y:number,z:number,foil:boolean) {
  const {at,shape,oval,line,box,gradient}=b;
  at(x,y,z,0,()=>{
    shape('M-87 -4Q-54 -47 -45 -37L-26 -85L-11 -64L15 -118L52 -42L63 -53L86 1Z',foil?'#824481':'#2387aa');
    shape('M-28 -84L-38 -56L-25 -65L-22 -50L-12 -63ZM-6 -72L15 -118L33 -82L22 -87L11 -69L8 -78Z',paper);
    shape('M-95 0L-72 37L-60 33L-29 77L-4 58L17 98L41 49L69 51L95 0Z',gradient(0,93,'#4b3583','#9160c0','#ab94fe'));
    shape('M-63 14L-40 32L-27 67ZM10 17L18 72L31 44L30 22ZM48 20L56 42L81 8Z','#34244c');
    oval(0,0,96,22,foil?'#f59f49':'#31dbaf');
    oval(0,-6,94,20,foil?'#fff294':'#affb87');
    for(const [dx,dy,r] of [[-41,-14,.86],[52,-10,.7],[8,-5,1.2]]){
      at(dx,dy,r,0,()=>{
        box(-19,-31,38,34,3,'#fff0b7',2,ink);
        box(-5,-14,11,15,4,'#412040');
        line('M-13 -15V-12M12 -15V-12','#256889',5);
        line('M0 -55V-80',ink,3);
        shape('M0 -80L24 -75L0 -67Z',foil?gold:coral,2,ink);
        shape('M-27 -29L0 -61L28 -29Z',foil?'#ff5e52':'#ef4779',3,ink);
        line('M-17 -32L0 -52',paper,3);
      });
    }
    shape('M-42 6L-20 8Q-21 66 -13 134H-55Q-37 46 -42 6Z',gradient(6,134,'#fffde3','#9beaf9','#8de3ff00'));
    line('M-32 15L-33 58M-43 45L-46 79','#f1ffff',3);
  });
}

function holder(b:Studio,look:ChiefLook,book:Passport) {
  const {at,c,shape,box,spark,oval,line,star,gradient}=b;
  const full=book.earned===6,foil=book.gold===6;
  // The jade book jacket opens onto an archipelago.
  box(7,7,478,786,29,gradient(16,779,'#06383b','#29a794','#063640'),7,ink);
  box(14,15,454,767,25,gradient(24,776,'#185c56','#157572','#052f45','#073b40'),4,'#031f38');
  const window=box(33,35,404,725,21,'');
  c.save();c.clip(window);
  box(30,40,418,724,2,gradient(70,666,foil?'#482063':'#073a49',foil?'#704aa0':'#097d96',
    foil?'#ffa248':'#52dcd4',foil?'#ffbf78':'#e5fbce',sea,'#08333a'));
  at(231,354,1,0,()=>{
    for(let i=0;i<26;i++){
      c.rotate(turn/26);
      shape('M0 -45L-12 -342L26 -359Z','#fff9df16');
    }
  });
  for(let i=0;i<101;i++){
    const x=34+(i*263)%394,y=48+(i*i*79)%541;
    if(i%7===0)spark(x,y,6+i%6,bright);
    else oval(x,y,1+i%2,1+i%2,'#ffeb988c');
  }
  island(b,48,415,.72,foil);island(b,415,364,.65,foil);
  const edge=foil?'#ffb577':'#58badd';
  for(const [x,y,z] of [[53,253,.79],[426,190,.67],[113,463,1.33],[420,426,.92],[341,488,.62]])cloud(b,x,y,z,edge);
  if(full) {
    burst(b,91,213,.98);burst(b,373,248,1.17);
    for(let i=0;i<25;i++)at(i%2?364+(i*13)%62:52+(i*7)%50,149+(i*43)%289,1,i,()=>
      box(-3,-7,6,14,2,[coral,paper,gold][i%3],1,ink));
  }
  c.restore();
  box(29,29,410,736,24,'',4,gold);
  box(36,37,397,721,20,'',1.5,'#fff7b3');
  c.save();c.setLineDash([4,9]);box(21,23,428,750,24,'',2,'#b8a666');c.restore();
  for(const [x,y] of [[48,50],[417,50],[48,743],[417,743]])starCompass(b,x,y,.46,gold,ink);
  // Pilot wings and a rolled ribbon bearing the Chief's chosen name.
  for(const d of [1,-1])at(233,70,1,0,()=>{
    c.scale(d,1);
    shape('M-96 -5L-161 -20Q-156 -6 -146 -4Q-144 9 -115 9L-99 13Z',gold,3,ink);
    line('M-140 -4L-111 4',bright,3);
  });
  letter(b,'CLOUD FERRY',233,68,'900 35px Signs',184,paper,0,ink,2.6);
  at(233,131,1,-.045,()=>{
    heading(b,'PASSPORT',92,342,true);
    spark(-159,-23,15);spark(143,25,12);
  });
  at(50,171,1.21,0,()=>drawHolder(c,look,book.gold));
  at(232,558,1,-.035,()=>{
    shape('M-137 -26L-199 -14L-173 23L-198 57L-129 49L-113 22H126L140 52L200 51L173 21L196 -18L117 -23Z','#b7194e',6,ink);
    const silk='M-162 -40Q-30 -52 159 -39L153 40Q-31 29 -155 40Z';
    shape(silk,gradient(-43,40,'#ff9a73',coral,'#ad1d57'),7,ink);
    line('M-151 -33Q-29 -44 148 -32M-144 32Q0 23 143 32','#ffe892',3);
    letter(b,look.name.toUpperCase(),0,-4,'69px Comic',267,paper,6);
    spark(-150,-35,11);spark(153,30,12);
  });
  letter(b,look.species.toUpperCase(),233,632,'900 34px Signs',337,paper,0,ink,1.7);
  line('M69 665H210M255 665H398','#e5ad61',2);
  star(232,665,13,.06,gold);
  letter(b,book.earned+'/6 STAMPS',153,705,'900 35px Titles',157,paper);
  spark(253,706,12,bright);
  letter(b,book.gold+' GOLD',331,705,'900 35px Titles',127,gold);
}

function parchment(b:Studio,foil:boolean) {
  const {c,box,gradient,at,shape,line,oval}=b;
  // Several cream leaves, with stripes on the uppermost edge.
  box(450,8,741,785,19,ink,6,ink);
  for(let i=2;i>=0;i--) {
    box(453,17+5*i,725+i*3,754+3*i,12,gradient(15,784,'#e1ac65','#fff2c9','#edbe82'),2,ink);
  }
  const leaf=box(454,16,719,753,12,gradient(14,763,'#fff4ce','#fffdeb','#fff3cf','#ffefc6'));
  c.save();c.clip(leaf);
  for(let i=-16;i<21;i++)at(454+i*42,14,1,0,()=>{
    shape('M0 0H22L-325 757H-347Z',foil?i%2?'#b86138':'#e3a032':i%2?'#1d929d':'#ee5561');
  });
  box(462,28,700,730,6,gradient(28,756,'#ffe6ae','#fff8dc','#fff4d3','#ffecbe'),2,'#ce835d');
  // A faint map under the ink impressions. It remains visible even in a new book.
  const inside=box(463,29,698,728,6,'');
  c.save();c.clip(inside);
  for(let i=0;i<16;i++){
    line('M'+(486+i*46)+' 29V759','#9952311a',1);
    line('M464 '+(53+i*46)+'H1164','#9952311a',1);
  }
  for(const [x,y,z,r] of [[527,266,1.3,.14],[976,221,2.16,-.08],[760,494,1.8,.22],[1095,570,1.2,-.31]]){
    at(x,y,z,r,()=>{
      const shore='M-113 -21Q-94 -72 -41 -69L-25 -87Q6 -100 44 -52Q101 -64 100 -12Q143 3 98 48L40 45Q-9 104 -46 61Q-85 63 -83 36Q-146 1 -113 -21Z';
      line(shore,'#5a999212',12);
      shape(shore,'#ffa82916',1.5,'#b1783926');
      line('M-49 -33L-29 -51L-16 -42L3 -64L20 -42M-2 -51L3 -64L11 -53','#ae734429',2.5);
    });
  }
  starCompass(b,699,373,.98,'#b07d3714','#a55b2925');
  starCompass(b,922,365,1.23,'#b07d3714','#a55b2925');
  starCompass(b,540,498,1.6,'#b07d3714','#a55b2925');
  for(let i=0;i<56;i++){
    oval(475+(i*157)%673,35+(i*61)%675,1+i%3,.9+i%3,i%3?'#1b9c9d40':'#c7503538');
  }
  const route='M459 160Q520 94 609 166T823 182Q941 240 1025 175C1138 119 1185 340 1076 382Q1040 407 1030 459Q993 527 880 469C729 365 750 465 600 463Q458 460 545 620L537 668';
  c.setLineDash([7,9]);line(route,'#207a8060',4);c.setLineDash([]);
  c.restore();
  c.restore();
}

function impression(b:Studio,s:Stamp,i:number) {
  const {at,c,line}=b;
  const x=588+(i%3)*221,y=213+Math.floor(i/3)*253;
  const turn=[-.084,.03,.08,.058,-.045,.09][i];
  const pen=s.level===0?'#555b71':s.level===2?'#8d411b':'#096061';
  at(x,y,.66,turn,()=>{
    c.translate(-150,-150);
    drawStamp(c,s.id,s.level);
  });
  letter(b,s.title.toUpperCase(),x,y+111,'900 29px Titles',201,ink,4,paper,.5);
  letter(b,s.count+'/'+s.total+' '+s.unit.toUpperCase(),x,y+139,'900 24px Signs',193,pen,4,paper,1.2);
  if(s.level) {
    at(x-79,y-52,.84,-.2,()=>{
      for(let j=0;j<3;j++)at(0,j*7,1,0,()=>{
        line('M-37 -2Q-29 5 -20 0T-3 0T14 0',s.level===2?'#ae551e96':'#32376080',3);
      });
    });
  }
}

function flight(b:Studio,full:boolean,foil:boolean) {
  const {at,c,shape,box,gradient,line,spark}=b;
  // The ferry and its companion return through a different sky for a completed book.
  const haze=foil?'#f7915c':full?'#9675e6':'#60c6db';
  const edge=foil?'#f8b457':full?'#cc98f7':'#8ee4ef';
  c.save();c.clip(box(463,604,699,153,6,''));
  box(461,622,704,140,0,gradient(622,752,haze+'00',haze+'ac',haze));
  shape('M449 752Q553 634 758 732Q931 619 1173 717V761H448Z',foil?'#db6e4a':'#3ea5cd');
  island(b,674,708,.48,foil);island(b,972,720,.63,foil);
  for(const [x,y,z] of [[482,717,.79],[620,739,.89],[997,759,1.22],[1141,713,.8],[719,748,1.4],[872,742,1.46]])cloud(b,x,y,z,edge);
  if(full){
    burst(b,733,672,.82);burst(b,920,658,.74);
    for(let i=0;i<36;i++)at(482+(i*91)%672,632+(i*29)%118,1,i*2.7,()=>box(-2,-5,4,10,1,[gold,coral,paper][i%3],1,ink));
  }
  line('M975 733Q1014 715 1052 722M1000 743Q1042 725 1069 729',paper,4);
  at(482,635,1,-.035,()=>drawWhale(c,186,128,full));
  at(969,641,1,-.085,()=>drawFerry(c,182,126));
  at(818,707,1,-.035,()=>{
    heading(b,'FURRENCY',62,230,foil);
    spark(-114,-22,10);spark(96,23,10);
  });
  c.restore();
}

function crest(b:Studio,full:boolean,foil:boolean) {
  const {at,c,shape,gradient,line,spark,star}=b;
  at(818,75,1,0,()=>{
    for(const d of [-1,1])at(0,0,1,0,()=>{
      c.scale(d,1);
      shape('M-151 -11L-244 -35L-221 3L-251 33L-149 27Z',full?coral:sea,5,ink);
      line('M-226 -19L-212 4L-228 23',gold,4);
      star(-202,3,13,.11,gold,ink);
      if(foil) {
        shape('M-218 -11Q-260 -47 -307 -26Q-303 0 -276 -3Q-289 24 -251 17Z',gold,5,ink);
        line('M-291 -19L-257 -14M-268 -3L-253 -5',paper,5);
        spark(-285,-30,14);
      } else starCompass(b,-280,0,.7,full?gold:paper,full?'#c25042':'#16818c');
    });
    const banner='M-180 -31Q0 -44 180 -31L174 32Q0 24 -174 32Z';
    shape(banner,foil?gradient(-33,31,paper,gold,'#ffa52f'):full?gradient(-33,31,'#fb755d','#be224e','#991343'):
      gradient(-33,31,'#1b998a',sea,'#013c4d'),6,ink);
    line('M-172 -24Q0 -37 172 -24M-166 26Q0 17 166 26',foil?paper:gold,2.5);
    letter(b,foil?'ALL SIX IN GOLD!':full?'ALL SIX STAMPED!':'THE CLOUD ROUTE',0,-3,'48px Comic',315,foil?ink:paper,0,ink,1.9);
    spark(-171,-27,12);spark(163,26,12);
  });
}

function binding(b:Studio) {
  const {box,line,oval,at,gradient,c}=b;
  const fold=c.createLinearGradient(430,0,499,0);
  fold.addColorStop(0,'#17072d00');fold.addColorStop(.42,'#17072d8a');fold.addColorStop(1,'#17072d00');
  box(430,15,69,762,4,fold);
  for(const y of [91,242,394,546,701]){
    at(453,y,1,0,()=>{
      for(const d of [-1,1]){
        oval(d*24,1,13,14,'#a76232',3,ink);
        oval(d*24,1,9,10,ink);
      }
      box(-29,-7,58,18,7,gradient(-8,10,'#ffb549','#ffffcf',gold,'#b44d1f'),3,ink);
      line('M-17 -3H-5',paper,3);
    });
  }
}

export function passportPrint(look:ChiefLook,book:Passport):HTMLCanvasElement {
  const out=document.createElement('canvas');
  out.width=2400;out.height=1600;
  const c=out.getContext('2d')!,b=studio(c);
  c.scale(2,2);
  c.lineJoin=c.lineCap='round';
  c.fillStyle=ink;c.fillRect(0,0,1200,800);
  const full=book.earned===6,foil=book.gold===6;
  holder(b,look,book);
  parchment(b,foil);
  flight(b,full,foil);
  crest(b,full,foil);
  for(const [i,s] of book.stamps.entries())impression(b,s,i);
  binding(b);
  return out;
}
