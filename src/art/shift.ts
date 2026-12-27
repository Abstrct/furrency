/* A day at the forge. The owner report gets an uncounted cover illustration.
 * Rehearsal sends its story state directly. Neither mode reads a ledger. */
import { drawGlyph } from '../ui/glyphs';
import { studio, type Studio, plum, vanilla, gold } from './pair-scenes';
import { halo } from './paper-lantern';

export type ShiftArt = {
  beat:'wake'|'badger'|'dig'|'outing'|'guard'|'stolen'|'forge'|'finale';
  mole?:boolean;
  badger?:boolean;
  away?:boolean;
  step?:number;
  total?:number;
};

type Beat = ShiftArt['beat']|'cover';
const apricot='#ff8a20', ice='#7effef', steel='#637493', ink='#150d26';
const plumFur='#654368', cheek='#ff9dc9';

function sky(b:Studio,h:number,beat:Beat,away:boolean) {
  const {c,box,shape,oval,spark,gradient,line,at}=b;
  const night=beat==='wake'||beat==='badger';
  const horizon=h*.74;
  const sunY=h*(night?.24:.36);
  box(0,0,1200,h,0,gradient(0,horizon,night?'#152452':away?'#59104b':'#7344a2',night?'#674499':'#ff8c6a',night?'#fe92a9':'#ffe692'));
  for(let i=0;i<32;i++) {
    const x=290+(i*107)%620,y=(i*43)%(.39*h);
    if (i%4===1) spark(x,y,6+i%9);
    else oval(x,y,3,3,'#ffdf93');
  }
  if (night) {
    halo(c,600,sunY,191,'#f1b5ff');
    at(600,sunY,Math.min(1,h/640),-.14,()=>{
      shape('M14 -65C-22 -19 14 24 61 10Q40 83 -27 59C-96 30 -62 -71 14 -65Z',vanilla);
      spark(30,-26,21,gold);
    });
  } else {
    at(600,sunY,1,0,()=>{
      for(let i=0;i<22;i++) {
        c.rotate(Math.PI/11);
        shape('M-2 -44L-21 -630H42L1 -43Z',away?'#ff376642':'#ffeb9d49');
      }
    });
    halo(c,600,sunY,300,away?'#ff4157':'#ffec71');
    if(beat!=='cover') oval(600,sunY,84,84,away?'#ff8b6b':'#fff2a5');
  }
  for(let j=0;j<9;j++) {
    at(206+108*j,horizon-h*((j*11)%4)*.035,.95+j%3*.18,0,()=>{
      shape('M-113 0L-45 -77L-30 -70L3 -133L62 -65L82 -82L152 0Z',night?'#604589':'#cc657d');
      shape('M-31 -70L3 -133L48 -84L24 -87L19 -75L5 -93L-4 -80L-12 -84Z',night?'#aa79ce':'#ffd2a2');
    });
  }
  shape('M365 '+horizon+'q110 -106 270 -63q134 -72 263 -31v840H365Z',night?'#432855':'#973b65');
  // Little airborne embers, deliberately away from the center reward.
  for(let i=0;i<14;i++){
    const x=364+(i*119)%472,y=(i*93)%(h*.7);
    line('M'+x+' '+y+'l5 -8',i%2?'#fff69d':'#ffba62',5);
  }
}

function rock(b:Studio,x:number,y:number,s:number,hot=false) {
  b.at(x,y,s,0,()=>{
    b.shape('M-50 14L-45 -14L-7 -37L32 -31L51 4L28 26L-23 31Z',hot?'#a44e51':'#5c466a',5);
    b.shape('M-44 -13L-7 -33L29 -28L11 -8L-19 1Z',hot?'#eb8d61':'#af80a5');
    b.shape('M12 -6L30 -27L46 5L28 21L17 8Z','#341939');
  });
}

function workshop(b:Studio,h:number,hot:boolean) {
  const {c,at,shape,line,box,oval,gradient,mirror}=b;
  const y=h*.43;
  // A cyan mine on the left, brick firing chamber on the right.
  box(0,0,352,h,0,gradient(0,h,'#10123f','#254b78','#2d183a'));
  for(let i=0;i<12;i++) {
    const x=(i*83)%320;
    at(x,i%3===0?y:0,1+.3*(i%3),.15,()=>{
      shape('M-57 -2L-19 126L7 173L58 72L60 -3Z',i%3?'#242143':'#122043');
      shape('M-53 0L-23 103L5 153L-6 58Z','#304a76');
    });
  }
  for(let i=0;i<8;i++) {
    at(i*43,y+103,1,-.5+i*.14,()=>{
      shape('M-35 66L-29 -49L0 -116L31 -50L33 73Z',gradient(-100,53,'#35edff','#1763a7','#282957'),5);
      shape('M-26 -46L0 -107L-10 -45L-16 58Z',ice);
    });
  }
  box(846,0,355,h,0,'#331533');
  for(let j=0;j<h/68;j++) for(let i=0;i<4;i++) {
    box(847+i*110+(j%2)*-47,j*68,103,59,12,(j+i)%2?'#8b3547':'#ad4850');
  }
  box(880,y-108,311,554,151,'#37182e',15);
  box(901,y-86,269,553,135,gradient(y-90,y+214,'#6f203b',hot?'#fa4333':'#8a3645',hot?gold:'#bd674c'),9);
  for(let j=0;j<7;j++) {
    at(940+j*29,y+170,.65+j%3*.19,.13,()=>{
      shape('M-36 28Q-61 -14 -32 -109Q-24 -58 0 -72Q28 -106 9 -188Q80 -93 35 5Z',hot?'#ffb328':'#ac5144');
    });
  }
  mirror(side=>{
    const glow=side===1?'#48dfff':'#ff941f';
    halo(c,80,y,239,glow);
    at(309,y,1,-.14,()=>{
      box(-32,-h,67,h*2,6,'#6c3750',9);
      box(8,-h,15,2*h,0,'#d98563');
      for(let i=0;i<3;i++) box(-41,(i-1)*197,84,38,9,steel,8);
    });
    shape('M-10 0H447L371 26L364 46L289 52L260 44L233 54L-10 99Z','#35213f',9);
    line('M-9 80L247 32L284 38L358 23',side===1?'#6e5d87':'#ae5455',9);
    for(let i=0;i<3;i++) {
      box(48+i*72,0,27,10+i*18,6,plum);
      oval(62+i*72,23+i*18,13,16,glow,4);
    }
  });
}

function eyes(b:Studio,mole:boolean,awake:boolean,shock:boolean,grin:boolean) {
  const {line,oval,at,shape,spark}=b;
  for(const side of [-1,1]) {
    at(53*side,-10,1,0,()=>{
      if(!awake||grin) {
        const lid=grin?'M-23 6Q0 -21 24 4':'M-21 0Q1 19 22 -2';
        line(lid,vanilla,15); line(lid,ink,9);
        if(grin) spark(24,-16,10,gold);
      } else {
        const inner=(side>0)===mole;
        oval(0,0,31,33,'#fffdf0',7);
        const x=mole?6:-6, r=shock?15:25;
        oval(x,1,r,r+3,ink);
        oval(x,3,r*.81,r*.91,inner?'#ff9f15':'#f4cf40');
        oval(x,0,r*.53,r*.75,plum);
        if (inner) oval(x,0,r*.37,r*.38,vanilla);
        oval(x-10,-12,9,9,'#fff'); oval(x+9,11,5,4,'#fff');
        shape('M-19 19Q-2 33 18 20Q3 31 -19 19',vanilla);
        if(shock) line('M-14 -47Q0 -60 15 -46',plum,6);
      }
      oval(side*30,39,17,8,'#ff7f92a8');
    });
  }
}

function mouth(b:Studio,awake:boolean,shock:boolean,mole:boolean) {
  const {oval,line,shape}=b;
  if(shock||!awake) oval(0,57,shock?13:8,shock?15:6,plum);
  else {
    shape('M-29 43Q1 54 30 43Q17 81 -4 76Q-22 74 -29 43Z','#4b1936',6);
    shape('M-15 65Q2 57 16 65Q0 83 -15 65Z','#ff7392');
    if(mole) shape('M-13 49H6L4 60H-10Z','#fff',3);
    else shape('M-20 48L-9 50L-16 59ZM10 50L20 47L16 58Z',vanilla,3);
  }
  if(mole) {
    shape('M-36 16Q-26 -6 16 3Q41 3 36 24Q29 46 0 46Q-34 44 -36 16Z',cheek,7);
    line('M-22 17Q-16 9 -7 12','#ffe6fd',6);
    oval(-8,32,5,5,'#9d4166'); oval(10,31,5,5,'#9d4166');
  } else {
    shape('M-21 17Q-10 9 16 13Q31 18 0 36Q-23 28 -21 17Z',ink,4);
    line('M-10 19L2 17','#aa9db5',5);
    line('M0 29V43',ink,5);
  }
}

function moleHead(b:Studio,awake:boolean,shock:boolean,grin:boolean) {
  const {oval,shape,line,box,gradient,spark,c}=b;
  oval(0,-4,133,104,plumFur,10,ink);
  shape('M-119 20Q-76 27 -51 15Q-10 -9 31 2Q66 17 117 17Q117 79 19 94Q-101 97 -119 20Z','#ffe5cc');
  shape('M-109 36Q-10 109 107 44Q61 94 3 95Q-76 92 -109 36Z','#c799af');
  for(const side of [-1,1]) {
    c.save(); c.scale(side,1);
    line('M94 43L151 31M94 51L146 64',plum,6);
    oval(65,48,4,4,plumFur); oval(79,53,3,3,plumFur);
    c.restore();
  }
  eyes(b,true,awake,shock,grin);
  mouth(b,awake,shock,true);
  // Wide amber hard hat and a little headlamp.
  shape('M-121 -67Q-112 -157 -10 -159Q86 -168 119 -72Z',gradient(-159,-62,'#fff55b','#ffb909','#ed6719'),9,ink);
  shape('M-83 -83Q-73 -131 -25 -139L-38 -113Z','#fff899');
  box(-23,-170,46,77,12,'#ffd92a',7);
  box(-141,-78,282,28,14,apricot,8,ink);
  line('M-120 -68H-51M56 -68H110',vanilla,6);
  oval(0,-95,44,43,'#4d456d',8,ink);
  oval(0,-95,32,31,awake?'#ffee57':'#7080ac',6,ink);
  if(awake) {
    halo(c,0,-95,91,'#ffe96a');
    oval(0,-95,23,23,'#fffef2'); spark(24,-119,24);
  } else line('M-11 -103L0 -112','#cfdeff',7);
}

function badgerHead(b:Studio,awake:boolean,shock:boolean,grin:boolean) {
  const {c,shape,oval,line,at,spark}=b;
  for (const side of [-1,1]) {
    oval(91*side,-93,39,42,'#7a7696',9,ink);
    oval(91*side,-89,24,25,plum,4);
    oval(91*side,-86,15,16,'#d37e97');
  }
  const face=shape('M-113 -31Q-112 -93 -46 -114L-58 -139L-17 -126L-4 -154L18 -125L52 -142L48 -112Q111 -93 113 -37L138 -50L119 -6L147 -14L120 14L140 23L101 53L114 52Q74 89 0 103Q-51 97 -108 59L-98 56L-144 24L-123 17L-147 -13L-116 -4L-135 -47Z','#72758a',9,ink);
  c.save(); c.clip(face);
  shape('M-40 -156H39L18 -66L27 4Q79 26 128 12L23 138H-138L-149 26Q-100 30 -25 3L-19 -64Z',vanilla);
  for (const side of [-1,1]) {
    c.save(); c.scale(side,1);
    shape('M14 -30Q60 -88 109 -52L98 -43L129 -47Q98 19 110 39L79 26L65 50L55 39L45 45L19 28Z','#282139');
    shape('M88 51L133 25L90 66L58 72Z','#beb4c4');
    c.restore();
  }
  c.restore();
  eyes(b,false,awake,shock,grin);
  mouth(b,awake,shock,false);
  line('M-110 -80Q0 -57 110 -80',plum,22);
  line('M-109 -79Q1 -58 111 -78','#a84d52',11);
  for(const side of [-1,1]) {
    at(43*side,-81,1,side*-.14,()=>{
      oval(0,0,43,36,'#ec8222',8,ink);
      oval(0,0,32,26,awake?'#f73c34':'#775774',6,ink);
      line('M-17 2L-7 -11M-5 10L8 -6',awake?'#ffe682':'#b5abce',7);
      if(awake) spark(25,-21,12);
    });
  }
}

function tool(b:Studio,mole:boolean,lift:number) {
  const {c,at,box,shape,line,oval}=b;
  const x=mole?-143:143;
  at(x,112-lift*65,1,(mole?-1:1)*(.29-lift*.17),()=>{
    c.save();
    if(mole) c.scale(.765,1);
    box(-16,-136,32,202,12,'#bd6d3e',7,ink);
    line('M-6 -107V-42','#ffcc75',6);
    if(mole) {
      shape('M-107 -99Q-8 -189 98 -116Q-15 -137 -107 -99Z','#a9ddee',9,ink);
      shape('M-19 -163H25L21 -101H-16Z',steel,7);
      line('M-69 -128L-33 -139',vanilla,4);
    } else {
      box(-62,-163,121,77,11,'#525071',8,ink);
      for(const side of [-1,1]) box(45*side-15,-179,30,104,8,'#acc4d3',8,ink);
      line('M-21 -152H21','#b2aff1',6);
      drawGlyph(c,'forge',0,-119,48,'#ffbb43',2.7);
    }
    c.restore();
    oval(0,8,42,36,mole?cheek:'#ba6652',8,ink);
    line('M-23 -14L-21 -4M-6 -21L-4 -10','#864263',5);
  });
}

function worker(b:Studio,mole:boolean,x:number,y:number,s:number,awake:boolean,beat:Beat,step:number) {
  const {c,at,line,oval,shape,box,spark}=b;
  const side=mole?-1:1;
  const working=(mole&&beat==='dig')||(!mole&&beat==='forge');
  const shock=beat==='stolen'||(!mole&&beat==='badger');
  const grin=beat==='finale'&&(mole||step%2===1);
  const swing=working?step%2:beat==='finale'?1:0;
  const angle=awake?side*(working?-.13+swing*.25:shock?.16:-.065):-.24*side;
  at(x,y,s,0,()=>{
    if(!awake) c.globalAlpha*=.86;
    shape('M-134 172C-143 81 -87 39 -17 44Q127 27 140 163L81 200L-62 196Z',mole?plumFur:'#53516c',9,ink);
    if(mole) {
      shape('M-96 69L70 50L82 115L12 152L-61 124L-93 146Z','#30dccb',8);
      line('M-43 113L4 132L48 108',ice,6);
    } else {
      shape('M-87 59L-41 105L50 99L83 54L116 73L79 120L91 185H-93L-73 116L-114 78Z','#b55c49',8);
      box(-61,111,120,54,17,'#703039',5);
      oval(-49,124,6,6,gold);oval(47,124,6,6,gold);
      drawGlyph(c,'forge',0,135,50,gold,3);
    }
    if(awake) tool(b,mole,swing);
    at(0,(awake?0:32)-swing*13,1,angle,()=>{
      if(mole) moleHead(b,awake,shock,grin);
      else badgerHead(b,awake,shock,grin);
    });
    if(!awake) {
      at(137*side,-72,1,side*.24,()=>{
        oval(0,0,37,35,'#cfffff5e',5,'#befaff');
        line('M-20 -9Q-16 -22 0 -23',vanilla,6);
        oval(21,-48,12,12,'#eeffff79',3,vanilla);
      });
    }
    if(shock&&awake) {
      at(110*side,-42,1,.14,()=>shape('M0 -38C1 -26 43 17 8 27C-35 34 -9 -11 0 -38Z',ice,6));
    }
    // The nearer glove reaches towards the workbench.
    at(-104*side,126-swing*16,1,-.21*side,()=>{
      oval(0,0,49,34,mole?cheek:'#b87150',8,ink);
      if(mole) for(let i=0;i<3;i++) {
        const px=i*26-25;
        at(px,22,1,-.04,()=>shape('M-13 -5L0 31L12 -5Q0 -15 -13 -5Z',vanilla,5));
      }
      else line('M-9 -18V-3M13 -21L16 -6','#833947',6);
    });
    if(beat==='finale'){ spark(139,-95,23); spark(-121,-124,18,gold); }
  });
}

function ground(b:Studio,h:number,floor:number,s:number,hot:boolean) {
  const {c,at,box,shape,oval,line,gradient}=b;
  box(0,floor,1200,h-floor,0,gradient(floor,h,'#743952','#341933','#190e24'));
  for(let i=0;i<20;i++) {
    const x=62*i,y=floor+53+(i*31)%71;
    rock(b,x,y,.73+i%3*.18,hot&&i>9);
  }
  // Cutaway seams are mostly below the crop on wide cards.
  if(h-floor>120) {
    at(0,floor,1,0,()=>{
      shape('M-5 88L223 155L325 151L453 171L648 119L755 153L924 112L1040 102L1215 44V430H-5Z','#2c1331');
      line('M-5 126L201 187L299 169L458 201L612 147L801 196L963 139L1104 109L1220 64','#954d61',8);
      for(let i=0;i<25;i++) {
        const x=(i*211)%1200,y=181+(i*73)%146;
        oval(x,y,5+i%4*6,6,i%3===0?'#bf644f':'#632f4e');
      }
      for(let i=0;i<4;i++) {
        at(102+i*315,237+i%2*56,.76+i%2*.22,.3-i%2*.72,()=>{
          shape('M-57 38L-93 -10L-62 -58L-29 -24L-2 -82L22 -99L56 -34L34 21L87 -32L98 31L64 61Z','#52285a',8,ink);
          shape('M-26 -19L19 -93L-2 7L-23 32ZM23 -80L49 -32L22 13L3 29Z',i<2?'#34788b':'#af4d4a');
          shape('M-87 -10L-61 -52L-36 -23L-47 18L-62 -11L-61 -42ZM49 26L85 -28L68 17L85 15Z',i<2?'#439dba':'#de7057');
          halo(c,0,-20,152,i<2?'#16d8e8':'#fa8216');
          line('M-17 -22L12 -74',i<2?'#76f3ff':'#f29c56',6);
        });
      }
    });
  }
  at(0,floor,s,0,()=>{
    box(-12,-6,1200/s+24,67,6,'#89454c',9);
    box(-12,-7,1200/s+24,22,3,'#ffc271',6);
    for(let i=0;i<1200/(s*128);i++) {
      box(i*128+8,24,110,23,8,'#5b2e40');
      oval(i*128+24,36,7,7,'#fec287',3);
    }
  });
  halo(c,600,floor,s*211,hot?'#ff9b44':'#d95fba');
}

function gem(b:Studio,x:number,y:number,s:number,r:number) {
  const {c,shape,line,gradient,at,spark}=b;
  at(x,y,s,r,()=>{
    halo(c,0,0,188,'#ff82e7');
    shape('M0 -113L77 -29L0 111L-77 -29Z','#ce174f',17,ink);
    shape('M0 -113L77 -29L0 111L-77 -29Z',gradient(-102,106,'#ff51b8','#fa1756','#ab1465'),5,'#ffecb0');
    shape('M-72 -29L-23 -32L-1 -105Z','#ffb0dc');
    shape('M1 -105L27 -32L69 -31Z','#f82b62');
    shape('M0 -109L24 -28L0 94L-23 -28Z',gradient(-83,86,'#fff6ff','#ff7595','#d31860'));
    shape('M-70 -26L-24 -27L0 99Z','#ff388d');
    line('M-71 -29L68 -29M-26 -29L0 97M1 -106L-26 -29','#ffe9ce',5);
    spark(-39,-48,36,'#fff'); spark(35,27,22,vanilla);
  });
}

function coin(b:Studio) {
  const {c,oval,at,box,spark,gradient}=b;
  halo(c,0,0,237,'#fff476');
  oval(0,5,103,103,apricot,12,ink);
  oval(0,-5,101,101,gradient(-110,65,'#fffcdc',gold,'#f9a11d'),7);
  for(let j=0;j<24;j++) at(0,-5,1,Math.PI*j/12,()=>box(-5,80,10,13,4,'#f38b19'));
  oval(0,-5,75,75,gradient(-87,63,'#fa8e0e',gold,'#fff798'),7,'#b04914');
  drawGlyph(c,'alpha',-3,2,146,'#78222c',3.9);
  drawGlyph(c,'alpha',-3,-2,146,'#fffce3',2.2);
  spark(-65,-77,36,'#fff'); spark(94,33,28);
}

function anvil(b:Studio,hot:boolean) {
  const {shape,box,c,line,gradient}=b;
  shape('M-113 9L-76 27Q-39 70 -93 87L-103 110H101L92 86Q36 71 78 26L122 11Z','#394060',10,ink);
  shape('M-75 37L-45 46L-43 79L-83 88Q-59 63 -75 37Z',steel);
  box(-104,89,205,23,6,steel,8,ink);
  shape('M-135 6H124Q88 41 50 42H-94Z','#25314a',7);
  box(-137,-10,274,34,9,gradient(-9,25,'#fff1bb',hot?'#ffac38':'#cfcded',hot?'#d75725':steel),9,ink);
  line('M-120 1H112',hot?'#fff697':vanilla,6);
  drawGlyph(c,'alpha',0,58,72,hot?gold:'#b5b8de',3);
}

function snatch(b:Studio) {
  const {at,line,shape,oval}=b;
  line('M-53 -40L-45 -109M37 -49L39 -73M85 -86L87 -174','#fff',9);
  at(18,-224,1,.2,()=>{
    shape('M-63 -547H67L54 -97Q95 -75 81 -28L96 6L72 -4Q25 45 -39 9L-87 12L-71 -26Q-103 -57 -61 -93Z','#171129',10);
    for(let j=0;j<3;j++) {
      const y=-109-49*j;
      line('M-48 '+y+'l41 17l62 -9','#5f3b70',20);
    }
    gem(b,0,16,.69,.1);
    for(const dir of [-1,1]) at(dir*54,9,1,dir*.42,()=>{
      oval(0,-9,28,42,'#54395f',8);
      line('M-12 -27V-14M6 -29V-16','#c28291',5);
    });
  });
}

function stage(b:Studio,beat:Beat,p:number) {
  const {c,at,shape,spark,oval,star,gradient,line}=b;
  if(beat==='dig'||beat==='wake'||beat==='badger') {
    shape('M-157 54L-122 -33L-63 -83L14 -98L91 -65L164 25L153 95L118 120L19 135L-86 126L-142 92Z',gradient(-99,139,'#af5477','#50264f'),8);
    gem(b,0,-9-p*104,.84,-.12);
    // Mole really did find a spoon on day one.
    if(beat==='dig'&&p<.5) at(88,-150,1,.29,()=>{
      b.box(-11,-11,22,141,9,'#93c1c7',6);
      oval(0,-12,29,42,'#f8fffd',7);
      oval(3,-7,20,27,'#7bb8d3');
      line('M-10 -8L-3 -21',vanilla,6); spark(-20,-36,20);
    });
    // The shard stays lodged until the actual payout turn.
    at(0,-11-20*(1-p),1,0,()=>{
      for(let i=0;i<5;i++) rock(b,-107+i*54,(i%2)*15-2,1.12-i%2*.22);
      shape('M-132 32L-49 24L-8 29L48 20L131 28L119 91L77 144H-81L-131 116Z',gradient(18,144,'#7f4b63','#412038'));
      line('M-37 23L-14 45L-26 54L10 97M-14 45L21 43L44 26',ink,7);
      rock(b,-81,87,.85);
      rock(b,68,93,.96);
      rock(b,0,126,.53);
    });
    for(let i=0;i<p*9;i++) {
      const x=(i%2?1:-1)*(74+i*3),y=-62-(i*59*p)%95;
      if(i%2) rock(b,x,y,.22+(i%3)*.06);
      else oval(x,y,7,9,'#ffc484');
    }
    return;
  }
  if(beat==='forge') {
    halo(c,0,-48,243,'#ff6b1e');
    for(let i=0;i<7;i++) {
      const size=.47+p*.28+.32*Math.sin(Math.PI*i/6)+(i%2)*.12;
      at(i*29-87,0,size,-.08+i*.045,()=>{
        shape('M-31 -5Q-68 -39 -31 -171Q-21 -83 8 -121Q30 -155 15 -221Q60 -138 47 -17Z','#ff4a21',5,'#761836');
        shape('M-21 0Q-40 -36 -19 -87L-8 -56Q21 -65 30 -125Q40 -95 29 0Z',gold);
      });
    }
  }
  anvil(b,beat!=='stolen'&&beat!=='outing'&&beat!=='guard');
  if(beat==='stolen') {
    snatch(b);
    return;
  }
  if(beat==='finale') {
    at(0,-145,1,-.1,()=>coin(b));
    for (const d of [-1,1]) star(d*118,-210,24,d*.25);
  } else gem(b,0,-135,1,beat==='cover'?.06:0);
  for(let j=0;j<(beat==='forge'?6+p*15:5);j++) {
    const x=(j%2?1:-1)*(79+j*43%68),y=-18-(j*79)%212;
    spark(x,y,j%3===0?17:10,j%2?gold:vanilla);
  }
}

// A flying pastry and the King’s crest make the guard choice visible
// without putting a shield over a shard that’s still exposed.
function overhead(b:Studio,beat:Beat,h:number) {
  const {c,at,shape,line,oval,gradient,spark}=b;
  if (beat==='outing') at(665,h*.10,Math.min(1.3,h/681),-.13,()=>{
    line('M-162 -6H-99M-229 22H-116',gold,9);
    line('M-118 32H-52M-175 10H-47',vanilla,6);
    shape('M-62 3L-44 39H49L66 2Z','#8bc4ee',8);
    shape('M-38 16L-27 33H18L27 16Z',vanilla);
    shape('M-67 3Q-55 -35 -14 -31Q42 -48 65 5Z',gradient(-35,5,gold,'#fe802b'),8);
    line('M-33 -12L-17 -25M-2 -11L10 -26M21 -9L33 -21','#a84431',8);
    for(let i=0;i<7;i++) oval(21*i-63,6,15,13,'#ffcf4b',5);
    line('M-8 -37Q-17 -57 10 -63',plum,6);
    oval(-9,-37,17,14,'#ff3d5b',6);
    oval(-15,-41,5,4,vanilla);spark(54,-31,18);
  });
  if (beat==='guard') at(600,h*.1,Math.min(1.2,h/783),0,()=>{
    halo(c,0,0,124,'#94eafe');
    shape('M-57 -36Q-20 -37 0 -55Q21 -37 57 -36Q66 30 0 66Q-67 29 -57 -36Z',gradient(-50,51,'#16bdba','#176a9b'),8);
    shape('M-38 -20L-14 -7L0 -32L14 -7L38 -20L24 19H-24Z',gold,6);
    line('M-13 10H11',vanilla,6);
    spark(-71,-31,18); spark(68,16,22);
  });
}

/** One static drawing per day change. Fit the two faces and the reward
 * together, extending the cutaway ground on taller rehearsal panels. */
export function drawShift(c:CanvasRenderingContext2D,w:number,h:number,state?:ShiftArt):void {
  if(w<=0||h<=0) return;
  const b=studio(c),beat=state?.beat??'cover';
  const step=state?.step??0, progress=Math.min(1,step/Math.max(1,state?.total??3));
  const mole=state?.mole??(beat!=='wake'&&beat!=='badger');
  const badger=state?.badger??(beat==='badger'||beat==='forge'||beat==='finale'||beat==='cover');
  const hot=beat==='cover'||beat==='forge'||beat==='finale';
  const height=1200*h/w, scale=Math.min(1.17,height/410);
  const cy=height*.48-Math.max(0,height-560)*.07;
  const floor=cy+148*scale;
  c.save();
  c.beginPath(); c.rect(0,0,w,h); c.clip();
  c.lineCap=c.lineJoin='round'; c.scale(w/1200,w/1200);
  sky(b,height,beat,state?.away??(beat==='stolen'));
  workshop(b,height,hot);
  overhead(b,beat,height);
  worker(b,true,296,cy,scale,mole,beat,step);
  worker(b,false,904,cy,scale,badger,beat,step);
  ground(b,height,floor,scale,hot);
  b.at(600,floor-32*scale,scale,0,()=>stage(b,beat,progress));
  if(beat==='finale') {
    for(let i=0;i<53;i++){
      const x=(i*149)%1200,y=(i*81)%height;
      if(y>cy-120*scale&&y<cy+129*scale&&x>101&&x<1099) continue;
      b.at(x,y,1,i*.67,()=>b.box(-5,-13,11,27,3,[ice,cheek,gold,vanilla][i%4],3));
    }
  }
  c.restore();
}
