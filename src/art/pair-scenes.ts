/* A 1200 × 800 illustration. The far sky, middle distance and foreground
 * props all share the camera transform, including in a print-size export. */
import { drawLantern, halo } from './paper-lantern';
import { shade, tint } from './ink';

export const plum = '#241332', vanilla = '#fff5dc', gold = '#ffda46', rose = '#ff517b';
type Fill = string | CanvasGradient;

export function studio(c:CanvasRenderingContext2D) {
  function paint(p:Path2D, color:Fill, weight=0, pen=plum) {
    if (color) { c.fillStyle=color; c.fill(p); }
    if (weight) { c.lineWidth=weight; c.strokeStyle=pen; c.stroke(p); }
    return p;
  }
  const shape=(d:string,color:Fill,weight=0,pen=plum)=>paint(new Path2D(d),color,weight,pen);
  const line=(d:string,color:string,weight:number)=>shape(d,'',weight,color);
  function oval(x:number,y:number,w:number,h:number,color:Fill,weight=0,pen=plum) {
    const p=new Path2D(); p.ellipse(x,y,w,h,0,0,2*Math.PI);
    return paint(p,color,weight,pen);
  }
  function box(x:number,y:number,w:number,h:number,r:number,color:Fill,weight=0,pen=plum) {
    const p=new Path2D(); p.roundRect(x,y,w,h,r);
    return paint(p,color,weight,pen);
  }
  function gradient(y:number,end:number,...colors:string[]) {
    const g=c.createLinearGradient(0,y,0,end);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function at(x:number,y:number,scale:number,r:number,draw:()=>void) {
    c.save(); c.translate(x,y); c.rotate(r); c.scale(scale,scale); draw(); c.restore();
  }
  function mirror(draw:(side:number)=>void) {
    for (const dir of [1,-1]) {
      c.save(); if(dir===-1) { c.translate(1200,0); c.scale(-1,1); }
      draw(dir); c.restore();
    }
  }
  const spark=(x:number,y:number,r:number,color=vanilla)=>at(x,y,r/20,0,()=>
    shape('M0 -21Q2 -3 17 0Q2 3 0 21Q-2 3 -17 0Q-2 -3 0 -21Z',color));
  const star=(x:number,y:number,r:number,angle=0,color:Fill=gold,pen=plum)=>at(x,y,r/25,angle,()=>{
    shape('M0 -26L9 -10L27 -7L14 6L17 24L0 16L-17 24L-14 6L-27 -7L-9 -10Z',color,4,pen);
    line('M-13 -3L-6 -4L-1 -13',vanilla,3);
  });
  const heart=(x:number,y:number,r:number,angle=0,color:Fill=rose)=>at(x,y,r/26,angle,()=>{
    shape('M0 -12C15 -36 51 -8 0 25C-51 -8 -15 -36 0 -12Z',color,4);
    line('M-17 -5Q-16 -12 -10 -11',vanilla,4);
  });
  return {c,shape,line,oval,box,gradient,at,mirror,spark,star,heart};
}
export type Studio = ReturnType<typeof studio>;

function moon(b:Studio,x:number,y:number,r:number) {
  const {c,at,shape,oval,gradient,star}=b;
  halo(c,x,y,r*2.65,'#fffaaa');
  at(x,y,r/63,-.17,()=>{
    shape('M20 -61C-20 -17 6 33 61 12C53 72 -31 82 -57 29C-80 -21 -35 -76 20 -61Z',gradient(-58,65,'#fffbe7','#fff4ad','#ffbd65'),3,'#ffedb4');
    oval(-39,18,10,12,'#ffb35a6a'); oval(-31,33,4,4,'#ffb35a89');
    star(32,-24,15,.3,'#ffed94','#ffbc76');
  });
}

function festival(b:Studio) {
  const {c,at,mirror,shape,line,box,oval,spark,gradient}=b;
  box(0,0,1200,800,0,gradient(0,543,'#150d4c','#572a90','#db569f','#ffac79'));
  shape('M0 26C150 222 293 44 471 106C200 21 115 220 0 0ZM1200 87Q965 9 801 140Q966 27 1200 126Z','#ec62ff28');
  for(let i=0;i<109;i++) {
    const x=(i*457)%1200,y=25+(i*i*17)%310;
    if(i%8===0) spark(x,y,4+i%11);
    else oval(x,y,1+i%3,1+i%3,i%4?'#fff2d39a':'#ffc093');
  }
  moon(b,610,102,58);
  mirror(side=>{
    at(318,75,side===1?1:.77,side*.24,()=>{
      for(let i=0;i<18;i++) {
        c.rotate(Math.PI/9);
        const color=i%2?'#ffd860':'#ff8f95';
        line(i%2?'M0 -18Q0 -44 8 -76':'M2 -25L0 -48',color,3);
        oval(10,-91,3,3,vanilla);
      }
    });
    // Roofs disappear into the valley below the lantern rail.
    shape('M0 288Q110 230 224 377L397 345Q500 409 601 385V540H0Z','#56215c');
    for(let i=0;i<12;i++) {
      at(22+i*52,310+(i*43%73)+i*8,1+i%3*.14,0,()=>{
        box(-30,-9,60,149,3,'#381851');
        shape('M-47 0L-31 -8L-9 -36L0 -55L8 -37L31 -8L47 0L19 -4H-19Z','#311345');
        line('M-38 -5L-26 -11L-10 -32','#853573',4);
        for (let j=0;j<3;j++) box(-21+16*j,8,9,22,4,j===2?'#ffce62':'#fa886d');
      });
    }
    line('M-16 37Q192 145 433 -18',plum,8);
    line('M-10 40Q192 148 433 -15','#feaf71',2);
    for(const [x,y,w,shapeId,mark] of [[63,67,109,0,0],[157,81,82,2,1],[232,73,58,1,3],[359,24,39,0,2]]) {
      line('M'+x+' '+y+'v55',plum,4);
      drawLantern(c,{shape:shapeId,color:side===1?mark%3:(mark+1)%4,mark},x,y+24+w*.46,w);
    }
    for(let i=0;i<16;i++) {
      const x=24+(i*53)%575,y=225+(i*109)%258;
      halo(c,x,y,28,'#ff994a'); oval(x,y,5,8,'#ffeb89');
    }
  });
  for (let j=0;j<11;j++) box(18+j*112,473,43,97,8,'#692242',5);
  box(-5,430,1210,53,10,'#411a42',6);
  line('M0 438H1200','#eb627a',8);
  box(0,515,1200,320,0,gradient(515,806,'#e68462','#a53c58','#572352'));
  for(let i=0;i<5;i++) {
    const y=515+i*42+i*i*6;
    box(0,y,1200,6,0,'#551938');
    box(0,y+6,1200,5,0,'#ffc88470');
    for(let j=0;j<6;j++) box((i*97+j*263)%1200,y+17+j*3,50+6*j,4,3,'#56204544');
  }
}

function cloud(b:Studio,x:number,y:number,s:number) {
  b.at(x,y,s,0,()=>{
    b.shape('M-129 22Q-132 -25 -84 -17C-96 -75 -31 -92 1 -61C36 -92 99 -67 91 -32Q135 -38 135 22Z','#fefff3');
    b.shape('M-129 22Q-125 -11 -90 -6Q-80 18 -49 4C-32 -28 21 -22 20 -4Q52 -17 79 -9Q117 -42 135 22Z','#c3eeff');
    b.oval(7,22,128,12,'#c3eeff');
  });
}

function daisy(b:Studio,x:number,y:number,s:number) {
  b.at(x,y,s,0,()=>{
    for (let i=0;i<7;i++) {
      b.c.rotate(Math.PI*2/7);
      b.oval(0,-12,6.8,10,vanilla,1.7,'#ae6a66');
    }
    b.oval(0,0,9,9,'#ffa629',2,'#9e543d');
    b.oval(-2,-3,4,3,'#ffea69');
  });
}

function picnic(b:Studio) {
  const {c,at,shape,line,oval,gradient,box,mirror,spark}=b;
  box(0,0,1200,800,0,gradient(0,475,'#107cda','#3bcff6','#bff9ea'));
  at(603,94,1,0,()=>{
    for(let i=0;i<24;i++) {
      c.rotate(Math.PI/12);
      shape('M0 0L-43 -534L29 -533Z','#fffadc22');
    }
    halo(c,0,0,178,'#ffffba'); oval(0,0,55,55,'#ffffd3',6,'#ffe866');
  });
  for(const [x,y,s] of [[76,153,1.35],[378,302,1.74],[821,199,1.03],[1161,185,1.94],[579,447,3.3]]) cloud(b,x,y,s);
  for(let i=0;i<15;i++) {
    const x=(i*283)%1200;
    at(x,347+i*101%116,.83+i%3*.28,0,()=>{
      shape('M-210 134Q-120 28 -34 -49Q-3 -74 31 -50L149 147Z',i%3?'#69b9d9':'#699fcb');
      shape('M-76 -9Q-47 -44 -20 -57Q0 -68 21 -57L52 -22L15 -28L0 -16L-23 -34Z','#b5f4eb');
    });
  }
  shape('M-20 369Q154 474 594 429Q1122 340 1220 393V613H-20Z','#449e79');
  shape('M0 372Q110 403 416 492Q753 385 1200 417V650H0Z','#8bc856');
  for(let i=0;i<38;i++){
    const x=(i*293)%1200, y=461+i*67%107;
    oval(x,y,56,35,i%3?'#75b548':'#d9e552');
    if(i%2) daisy(b,x,y-22,.7);
  }
  mirror(side=>{
    const flags=side===1?['#ff5675','#f5ba30','#2ec1be']:['#fcad2a','#9764ff','#fc558b'];
    line('M-20 39Q244 138 478 -16',plum,6);
    for(let i=0;i<7;i++) {
      const t=(i+.52)/7;
      at(-20+528*t-30*t*t,39+198*t-253*t*t,1,Math.atan((198-506*t)/510),()=>{
        shape('M-32 0H32L2 63Z',flags[i%3],4);
        line('M-26 6H26','#fffbc5',4); spark(0,23,10);
      });
    }
    // A patchwork kite and its loop of ribbon.
    at(61,217+side*17,1,side*.21,()=>{
      line('M0 67C-60 105 63 142 -9 196','#384d75',4);
      shape('M0 -58L47 -11L0 70L-47 -11Z',gold,5);
      shape('M-44 -11L0 -55V-11L0 65L44 -11Z','#ff6d71');
      line('M-45 -11H45M0 -55V63','#763962',3);
      for(const [a,v] of [[-9,92],[8,143],[2,181]]) at(a,v,.74,v*.03,()=>shape('M-21 -11L0 -4L21 -11V11L0 4L-21 11Z',rose,3));
    });
  });
  // Two bands of translucent dye make a gingham cloth in perspective.
  box(0,522,1200,290,0,'#fff0d9',5,'#8a663c');
  for(let i=-6;i<7;i++) {
    const x=557+i*110;
    shape('M'+x+' 522h54L'+(x+59+i*32)+' 811h-74Z','#ff535798');
  }
  for(let i=0;i<4;i++) box(0,540+i*81,1200,34+i*4,0,'#f5345688');
  line('M0 523H1200',vanilla,9);
}

function berry(b:Studio,x:number,y:number,s:number,color='#874bc4') {
  b.at(x,y,s,0,()=>{
    b.oval(0,0,18,19,color,3.5);
    b.shape('M-3 -12L-20 -22L-9 -22L-4 -32L1 -23L12 -26L5 -14Z','#4ece90',3);
    b.oval(-7,-4,5,6,'#fff7df'); b.oval(8,6,3,2,'#ffafdc');
  });
}

function cafe(b:Studio) {
  const {c,box,shape,line,gradient,mirror,at,spark}=b;
  box(0,0,1200,800,0,'#be5766');
  for(let y=0;y<10;y++) for(let x=0;x<11;x++) {
    box(-65*(y%2)+x*126,y*57,119,51,11,(x+y)%2?'#ee8b73':'#ffac89');
  }
  // Polished arch and the sky outside the café.
  box(143,15,914,680,296,'#542449',11);
  box(165,33,870,650,286,'#ffbf65',5);
  const pane=box(180,49,840,618,271,gradient(45,500,'#391565','#6950b6','#ff8eba'),7);
  c.save(); c.clip(pane);
  for(let i=0;i<61;i++) spark(183+(i*419)%850,73+i*107%384,3+i%8);
  moon(b,600,150,39);
  line('M397 21V577M803 21V577M90 208H1110','#52244d',26);
  line('M391 21V577M797 21V577M90 202H1110','#ed956b',6);
  shape('M50 343L468 -40H559L86 410ZM901 314L1189 4V66Z','#fff8ed21');
  c.restore();
  mirror(side=>{
    for(let i=0;i<3;i++) {
      const y=219+i*118;
      for(let j=0;j<2;j++) at(42+j*81,y,.85,0,()=>{
        box(-39,-74,78,70,15,'#ffe1a6',6);
        box(-45,-90,90,20,6,i%2?'#68d1bf':'#eb4c62',6);
        berry(b,0,-35,.92,(i+j+side+1)%2?'#7c58cb':'#e93768');
      });
      box(-36,y-4,236,20,9,'#973c59',6);
      line('M0 '+y+'h190','#ffc077',6);
    }
    line('M153 23C99 69 152 165 35 169C80 203 88 239 58 286','#1e4e4a',7);
    for(const [x,y,r] of [[97,145,1.8],[39,172,1.1],[83,93,-1],[61,220,-1],[58,276,2]]) {
      at(x,y,1,r,()=>{
        shape('M0 0Q-21 -39 24 -53Q33 -15 0 0Z','#35ab85',4);
        line('M1 -6L17 -36','#95e579',4);
      });
    }
  });
  for(let i=0;i<11;i++) {
    at((i+.5)*1200/11,0,1,0,()=>{
      shape('M-55 -12H55V65C51 120 -54 120 -55 65Z',i%2?'#fff4ce':'#ed4066',5);
      shape('M-50 57Q0 83 50 57Q52 101 0 102Q-52 101 -50 57',i%2?'#ffc28d':'#b52a59');
      line('M-36 6V43',i%2?'#fff':'#ffa4a3',10);
    });
  }
  box(-5,508,1210,309,0,gradient(509,800,'#ffdda0','#efa46c','#b85a62'),8);
  box(-5,516,1210,39,0,'#ffffc1');
  for(let i=0;i<18;i++) box((i*199)%1200,578+(i*127)%229,105,5,3,'#fff3c178');
}

export function background(b:Studio,scene:number) {
  if(scene===1) picnic(b);
  else if(scene===2) cafe(b);
  else festival(b);
}

// On an unlettered portrait, set out something special between the pals.
export function centerpiece(b:Studio,scene:number) {
  const {c,box,oval,shape,line,at,mirror,spark,heart}=b;
  oval(600,702,254,37,'#48144047');
  if (scene===0) {
    oval(600,674,227,43,'#622649',7);
    oval(600,667,217,36,'#ffb954',6);
    oval(600,663,194,28,'#963b4d');
    drawLantern(c,{shape:1,color:3,mark:1},456,622,108);
    drawLantern(c,{shape:2,color:5,mark:0},744,621,112);
    drawLantern(c,{shape:0,color:1,mark:2},600,593,176);
  } else if (scene===1) {
    oval(600,671,222,55,'#00aba4',7);
    oval(600,667,205,43,'#fff4d0',5);
    for(let i=0;i<3;i++) {
      at(485+110*i,653-i%2*25,1,i===1?-.08:.06,()=>{
        box(-55,-35,115,53,19,'#e68a43',6);
        box(-48,-38,106,44,17,'#fbc066');
        line('M-63 -41Q-43 -19 -16 -41Q8 -56 29 -38Q59 -27 61 -44',plum,21);
        line('M-63 -41Q-43 -19 -16 -41Q8 -56 29 -38Q59 -27 61 -44','#9cdf3b',11);
        shape('M-58 -55Q-60 -98 -8 -99Q44 -104 58 -54Z','#ffa033',6);
        line('M-33 -77L-29 -81M-15 -75L-12 -71M15 -81L20 -83M31 -68L36 -65',vanilla,5);
      });
    }
    berry(b,568,685,1.15,rose); berry(b,632,692,.95);
  } else {
    mirror(side=>{
      oval(483,681,113,29,'#fffbd1',6);
      line('M424 599C344 553 353 657 431 643',plum,27);
      line('M424 599C344 553 353 657 431 643',vanilla,15);
      shape('M397 574Q411 680 472 684H507Q566 678 571 574Z',side===1?'#45d4c5':'#ff7693',7);
      oval(484,574,88,22,'#fdebcb',6); oval(484,577,73,14,'#653147');
      shape('M425 576Q407 557 451 546Q426 531 474 525Q467 504 449 495Q547 505 518 540Q578 557 552 574Q490 595 425 576Z',vanilla,5);
      line('M451 549Q477 554 494 546M478 527Q490 529 502 521','#ffb891',5);
      berry(b,513,527,1.1); berry(b,545,549,.74,rose);
      heart(485,632,24,.14,vanilla);
    });
    spark(598,539,24); spark(612,574,12);
  }
}

export function corners(b:Studio,scene:number,lettered:boolean) {
  const {at,oval,spark,mirror}=b;
  mirror(side=>{
    if(scene===1) {
      daisy(b,58,735,1.35); daisy(b,276,731,.93);
      berry(b,309,748,.86,rose);
    } else if (scene===2) {
      if(!lettered) at(278,718,1,side*.2,()=>{
        for(let j=0;j<2;j++) {
          const color=j?'#8a62dc':'#ff507d';
          oval(0,-39*j,53,24,shade(color,.2),5);
          oval(0,-39*j-8,56,15,vanilla,4);
          oval(0,-39*j-17,53,22,color,5);
          oval(-10,-39*j-27,17,5,tint(color,.52));
        }
      });
      berry(b,62,718,1.2);
    } else {
      spark(63,648,21,gold); spark(247,739,23);
      spark(253,720,11,gold); spark(68,404,25);
    }
  });
}
