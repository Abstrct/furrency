import { captions, type Portrait, type Sitter } from '../game/pairs';
import { coats, dyes, type ChiefLook } from '../game/chief';
import { drawChief } from './chief';
import { drawBeast } from './beast';
import { shade, stillInk, tint } from './ink';
import { halo } from './paper-lantern';
import { background, centerpiece, corners, gold, plum, rose, studio, vanilla, type Studio } from './pair-scenes';

export type Partner = Sitter;

// The expressions belong to the left and right parts of the drawing.
// A reply reverses roles and the swap flag, keeping the composition identical.
type Gesture = [ChiefLook['mood'],ChiefLook['pose'],number];
const gestures:[Gesture,Gesture][] = [
  [['Wink','Proud',-.07], ['Grin','Proud',-.07]],
  [['Joy','Tilt',.08], ['Blep','Wave',-.11]],
  [['Dream','Shy',.19], ['Smile','Shy',.15]],
  [['Grin','Paws up',-.1], ['Wink','Paws up',-.11]],
];

function sitter(b:Studio,look:ChiefLook,pose:number,side:number) {
  const [mood,hands,lean] = gestures[pose][side===1?0:1];
  const x=pose===0?334:pose===3?358:372;
  const cy=pose===2?339:327;
  b.oval(x,543,190,24,'#29143d44');
  b.oval(x,539,127,14,'#29143d6b');
  b.at(x,cy,1,lean,()=>{
    drawChief(b.c,{...look,mood,pose:hands},0,0,502,0,pose===0);
  });
}

// Offset the wrists against the two shoulders, then join both paws at x = 600.
function highPaw(b:Studio,look:ChiefLook) {
  const {shape,line,oval,at,spark}=b;
  const color=look.outfit==='Fluff'?coats[look.coat][0]:dyes[look.dye];
  shape('M436 441Q474 444 502 385L559 393Q534 472 485 489Q439 505 424 476Z',color,9);
  shape('M440 478Q497 479 530 400L550 402Q521 475 479 487Q456 492 440 478Z',shade(color,.28));
  line('M451 453Q480 450 496 421',tint(color,.52),9);
  shape('M480 410Q485 388 503 375L562 402L552 434Q518 431 480 410Z',vanilla,8);
  line('M491 404L543 424',color,8);
  // Two raised palms, foreshortened, with four distinct toe pads.
  shape('M485 361C469 323 489 298 508 307C502 279 527 265 544 286C548 255 579 253 582 289C602 276 608 305 596 329C613 367 583 421 540 414Q488 408 485 361Z',vanilla,9);
  shape('M491 367Q534 415 590 364Q584 402 546 407Q503 406 491 367Z','#eebaaa');
  for(const [x,y,r] of [[494,332,-.23],[526,307,-.14],[564,292,.12],[588,311,.23]]) {
    at(x,y,1,r,()=>{
      oval(0,0,10,15,rose,2.5,'#be3863');
      oval(-2,-6,4,5,'#ffcee1');
    });
  }
  shape('M511 365C505 349 525 349 531 338C544 318 568 322 569 341C580 363 564 386 547 374C531 369 518 383 511 365Z',rose,4,'#b5325f');
  spark(544,341,8,'#ffcccf');
}

function reaction(b:Studio,pose:number) {
  const {c,at,mirror,spark,line,star,heart,shape,oval}=b;
  if(pose===0) {
    halo(c,600,288,166,'#ffdf67');
    at(600,290,.89,0,()=>{
      shape('M0 -117L13 -55L45 -80L37 -42L92 -67L59 -13L108 -3L64 13L85 38L31 33L0 68L-35 21L-88 40L-61 4L-112 -23L-56 -36L-81 -73L-29 -47L-44 -90L-13 -65Z',gold,7);
      shape('M0 -93L8 -28L55 -45L26 -11L72 6L12 15L0 39L-31 8L-67 15L-30 -19L-39 -42L-8 -28Z',vanilla);
    });
    mirror(()=>{
      line('M527 209L511 194M550 199L539 172',plum,12);
      line('M527 209L511 194M550 199L539 172',vanilla,6);
    });
  } else if(pose===1) {
    for(const [x,y,s,a] of [[575,186,.8,-.41],[632,224,1,.34],[585,266,.53,-.25]]) {
      at(x,y,s,a,()=>{
        shape('M-15 27Q-36 1 -6 -28Q14 -52 29 -50Q29 -31 25 -10Q19 28 -15 27Z','#60ecff',7);
        oval(7,-13,5,10,vanilla);
      });
    }
    mirror(()=>{ star(70,342,21,.35); spark(92,314,11); });
  } else if(pose===2) {
    halo(c,600,263,126,'#ffb6a9');
    heart(603,246,48,-.14); heart(650,191,21,.28,'#ffafc8'); heart(545,194,15,-.41,gold);
    spark(560,282,17); spark(647,287,12);
    mirror(()=>{
      line('M102 387L122 375M106 415L128 405',plum,11);
      line('M102 387L122 375M106 415L128 405','#ff93b5',5);
    });
  } else {
    star(600,246,52,.12);
    star(551,185,17,-.32,vanilla);
    spark(655,202,24);
    mirror(()=>{
      star(90,437,23,.25);
      spark(69,393,21);
    });
  }
}

function mascot(b:Studio,pal:number,side:number) {
  const {c,at,oval,shape,line,star,heart}=b;
  const color=side===1?'#25dbdd':'#ff5381';
  const large=pal===6||pal===4;
  const radius=large?151:122;
  oval(183,689,radius,38,'#2d0d3566');
  oval(183,681,radius-3,32,shade(color,.42),6);
  oval(183,671,radius-3,32,color,6);
  oval(183,669,radius-17,24,vanilla,4);
  // Leave the forge and the mine at work. Both pals keep their own gear.
  at(183,pal===14?648:670,1,side===1?.046:-.08,()=>{
    drawBeast(c,pal,0,0,large?127:151,{still:true,t:0,seed:side===1?11:21,crown:pal===1});
  });
  // Star and heart rosettes identify matching pals even in monochrome.
  at(172,695,1,side===1?.09:-.12,()=>{
    shape('M-19 -14L-45 34L-21 32L-10 46L2 13L18 43L29 29L49 31L20 -15Z',color,5);
    oval(0,0,33,33,color,5);
    line('M-25 0Q-19 -27 4 -25',vanilla,4);
    if(side===1) star(0,0,19,.06);
    else heart(0,1,21,0,'#ffe6ef');
  });
}

function caption(b:Studio,words:string) {
  const {c,at,shape,line,mirror,spark,gradient}=b;
  mirror(()=>{
    shape('M329 624L266 630L297 676L275 726L384 715L393 667Z','#f45156',8);
    line('M288 643L311 673L297 707','#ffbe76',5);
    shape('M318 683L384 716L393 659Z','#862848',7);
  });
  at(0,8,1,0,()=>shape('M305 588Q600 539 895 588L880 688Q600 651 320 688Z','#391639',8));
  shape('M305 588Q600 539 895 588L880 688Q600 651 320 688Z',gradient(568,687,'#fff273','#ffd234','#ffa734'),8);
  line('M321 598Q600 551 879 598','#fff6c2',6);
  line('M331 676Q600 642 869 676','#f17829',5);
  c.save(); c.translate(600,621); c.rotate(-.025);
  c.font='76px Comic, Signs, sans-serif';
  c.textAlign='center';
  c.textBaseline='middle';
  if('letterSpacing' in c) c.letterSpacing='2px';
  const scale=Math.min(1,481/Math.max(1,c.measureText(words).width));
  c.scale(scale,1);
  c.strokeStyle='#fff3b0'; c.lineWidth=7;
  c.strokeText(words,0,1);
  c.fillStyle=plum; c.fillText(words,0,0);
  c.restore();
  mirror(()=>{spark(341,628,17,plum);spark(324,570,15);});
}

/** Paint directly into the requested resolution. No shared sprite cache,
 * inferred user text or time-dependent layers in a printed picture. */
export function drawPair(c:CanvasRenderingContext2D,w:number,h:number,host:Partner,guest:Partner,style:Portrait) {
  const left=style.swap?guest:host,right=style.swap?host:guest;
  const {pose,backdrop}=style;
  c.save();
  c.scale(w/1200,h/800);
  c.lineJoin='round'; c.lineCap='round';
  const b=studio(c);
  b.box(0,0,1200,800,0,plum);
  b.box(6,6,1188,788,35,vanilla,4);
  c.save(); c.clip(b.box(19,19,1162,762,24,plum));
  background(b,backdrop);
  const partner=(side:number)=>side===1?left:right;
  b.mirror(side=>sitter(b,partner(side).look,pose,side));
  reaction(b,pose);
  if(pose===0) {
    b.mirror(side=>highPaw(b,partner(side).look));
    b.spark(600,283,27); b.spark(600,380,16);
  }
  stillInk(()=>b.mirror(side=>mascot(b,partner(side).pal,side)));
  corners(b,backdrop,!!style.caption);
  if(style.caption) caption(b,captions[style.caption]);
  else centerpiece(b,backdrop);
  c.restore();
  b.box(19,19,1162,762,24,'',6);
  c.restore();
}
