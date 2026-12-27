/* A print plate in 960 × 1200 design units. Everything on the plate is
 * derived from the look, including the inks. No screen captures or profile data. */
import { drawChief, chiefPalette } from './chief';
import type { ChiefLook } from '../game/chief';

type C = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
export type SheetStyle = 'Daybreak' | 'Midnight';
const ink = '#19152f', paper = '#fff8e3', gold = '#ffdb44', pink = '#ff5475', blue = '#66f1ee';
const circle = Math.PI * 2;

function fill(c:C, path:string|Path2D, paint:Paint, width=0, edge=ink) {
  const p = typeof path === 'string' ? new Path2D(path) : path;
  c.fillStyle=paint; c.fill(p);
  if (width) { c.strokeStyle=edge; c.lineWidth=width; c.stroke(p); }
  return p;
}
function dot(c:C, x:number, y:number, r:number, color:Paint, h=r, stroke=0) {
  const p = new Path2D();
  p.ellipse(x,y,r,h,0,0,circle);
  fill(c,p,color,stroke);
}
function wash(c:C, y:number, length:number, ...colors:string[]) {
  const grad=c.createLinearGradient(0,y,0,y+length);
  colors.forEach((color,i)=>grad.addColorStop(i/(colors.length-1),color));
  return grad;
}
function label(c:C, text:string, x:number, y:number, font:string, paint:Paint, max:number, border=0) {
  c.font=font; c.textAlign='center'; c.textBaseline='middle';
  if (border) { c.lineWidth=border; c.strokeStyle=ink; c.strokeText(text,x,y,max); }
  c.fillStyle=paint; c.fillText(text,x,y,max);
}
function star(c:C, x:number, y:number, r:number, color:string, tilt=0) {
  c.save(); c.translate(x,y); c.rotate(tilt); c.scale(r,r);
  fill(c,'M0 -1 Q.11 -.11 .78 0 Q.11 .1 0 1 Q-.12 .1 -.78 0 Q-.12 -.11 0 -1',color);
  c.restore();
}
function rays(c:C, x:number, y:number, radius:number, count:number, color:string) {
  const p=new Path2D();
  for(let i=0;i<count;i++){
    const a=circle*i/count, b=a+circle/count*.31;
    p.moveTo(x,y); p.lineTo(x+Math.cos(a)*radius,y+Math.sin(a)*radius);
    p.lineTo(x+Math.cos(b)*radius,y+Math.sin(b)*radius); p.closePath();
  }
  fill(c,p,color);
}
function tone(c:C, x:number, y:number, w:number, h:number, step:number, color:string) {
  const p=new Path2D();
  for(let j=0;j<h/step;j++){
    const r=step*.29*(1-j*step/h);
    for(let i=0;i<w/step;i++){
      const px=x+(i+j%2*.5)*step, py=y+j*step;
      p.moveTo(px+r,py); p.arc(px,py,r,0,circle);
    }
  }
  fill(c,p,color);
}

// Cloud banks have an illuminated top edge and a separate shadow plane.
function cloud(c:C, x:number, y:number, scale:number, night:boolean) {
  c.save(); c.translate(x,y); c.scale(scale,Math.abs(scale));
  fill(c,'M-157 1 Q-144 -9 -118 -11 Q-113 -37 -78 -34 Q-64 -86 -21 -59 Q24 -120 62 -60 Q102 -68 107 -31 Q141 -34 145 -6 L178 2 Q21 15 -157 1',
    night?'#948bdf':'#fff9ca');
  fill(c,'M-151 1 Q-105 -4 -88 -17 Q-70 -42 -45 -27 Q-35 -65 -1 -51 Q35 -82 50 -37 Q106 -38 114 -15 Q143 -17 148 -4 L179 2 Q24 15 -151 1',
    night?'#564aa7':'#ffcb8e');
  fill(c,'M-104 5 Q-72 0 -34 -2 Q-30 -26 -4 -24 Q31 -39 40 -19 Q72 -20 79 -6 L151 4 Z',night?'#403379':'#fd9990');
  c.restore();
}

// A fragment of the floating village, with little sails pointing into the wind.
function island(c:C, x:number, y:number, s:number, night:boolean) {
  const wall=night?'#56417d':'#eb7b5b', edge=night?'#302658':'#924667';
  c.save(); c.translate(x,y); c.scale(s,Math.abs(s));
  fill(c,'M-84 0 L-55 -18 L-5 -30 L68 -19 L99 -4 L81 4 L65 28 L51 25 L38 59 L30 53 L6 92 L-8 61 L-14 70 L-32 48 L-41 53 L-60 13Z',edge);
  fill(c,'M-80 0 L-33 -12 L63 -9 L16 7 L-9 43 L-27 6Z M-29 14 L-9 46 L-17 56Z M29 7 L52 4 L29 43 Z',wall);
  fill(c,'M-91 -5 Q-52 -35 -33 -28 Q-7 -51 12 -28 Q43 -35 67 -20 L99 -4 L55 -6 L40 1 L4 -4 L-43 3Z',night?'#7777ca':'#ffc15c');
  function house(dx:number,dy:number,h:number) {
    c.save(); c.translate(dx,dy); c.scale(h,h);
    fill(c,'M-14 -6 V-66 H14 V-6Z',wall,3,edge);
    fill(c,'M-14 -58 L-5 -60 V-10 H-14 Z',night?'#a5689c':'#ffe281');
    fill(c,'M-24 -56 L-8 -79 L0 -103 L7 -81 L24 -56 L10 -58 L2 -53Z',edge);
    fill(c,'M-19 -60 L-4 -79 L-1 -70 L-5 -60Z',night?'#a17be5':'#ff9061');
    fill(c,'M-3 -46 Q0 -54 4 -46 V-36 H-3Z M-3 -27 Q0 -34 4 -27 V-17 H-3Z',gold);
    c.restore();
  }
  house(33,-13,.66); house(-5,-20,1.19); house(-31,-16,.55);
  fill(c,'M-7 -139 V-165 H-4 Q12 -181 38 -163 L20 -161 L32 -150 Q7 -158 -4 -151 V-139Z',night?gold:pink);
  for(const n of [-57,-47,48,62,75]) {
    c.save(); c.translate(n,-10); c.scale(1,1.7-Math.abs(n)/76);
    fill(c,'M-9 0 L-3 -13 H-8 L0 -43 L9 -15 H5 L12 -1Z',edge);
    c.restore();
  }
  fill(c,'M-63 -1 L-28 4 L-26 34 L-34 19 L-39 40 L-52 16Z M5 4 L15 5 L11 41Z',edge);
  c.restore();
}

function sky(c:C, night:boolean) {
  c.fillStyle=night?wash(c,25,845,'#100f39','#3c297c','#4776be','#ca76b9','#ffaf94'):
    wash(c,25,850,'#2089df','#43d5ef','#ffeab2','#ffb078','#fb7774');
  c.fillRect(0,0,960,920);
  const glow=c.createRadialGradient(354,563,34,354,563,500);
  glow.addColorStop(.22,night?'#cdffff':'#fffef1'); glow.addColorStop(1,'#fffac100');
  c.fillStyle=glow; c.fillRect(0,0,960,880);
  rays(c,349,530,900,28,night?'#ddd8ff12':'#fffcca38');
  tone(c,30,31,910,245,12,night?'#ac93ff45':'#103edb45');
  // Stars and long, tapering comet trails.
  if (night) {
    for(let i=0;i<95;i++) dot(c,35+(i*3217)%893,47+(i*617)%724,1+i%3*.6,'#ffeebc');
    fill(c,'M918 16 L621 264 L645 256Z M756 15 L480 193 L501 186Z M259 106 L0 356 L13 325Z','#86ddff8c');
    fill(c,'M918 16 L621 264 L639 254Z M260 106 L0 356 L20 330Z',paper);
  }
  cloud(c,30,371,1.17,night); cloud(c,609,349,-.68,night); cloud(c,948,445,-1.31,night);
  const halo=c.createRadialGradient(348,555,120,348,555,289);
  halo.addColorStop(0,night?'#aeffff':'#fffce0');
  halo.addColorStop(1,night?'#5cd7fa99':'#fff373c4');
  dot(c,348,555,287,halo);
  c.strokeStyle=night?'#91f2ff88':'#fff6aa'; c.lineWidth=3;
  c.beginPath(); c.arc(348,555,296,0,circle); c.stroke();
  cloud(c,74,705,-1.1,night); cloud(c,535,673,1.3,night);
  island(c,74,589,.72,night); island(c,592,380,-.45,night);
  island(c,610,708,-.8,night); island(c,26,760,1.2,night);
  cloud(c,422,834,-1.4,night); cloud(c,105,877,1.39,night); cloud(c,688,881,-1.05,night);
  fill(c,'M0 788Q51 762 65 806 Q103 803 104 835 Q190 797 236 844 Q281 849 368 842 Q455 815 502 842 Q545 809 615 819 Q659 759 734 786 L951 834 V924 H0Z',
    night?'#403b89':'#fff5c5');
  for(const [x,y,r] of [[66,274,24],[623,220,17],[88,420,32],[141,357,15],[557,277,13],[584,317,27],[631,536,27],[94,729,18],[584,722,24]]) {
    star(c,x,y,r,paper,.18); star(c,x+r*.73,y+r*.78,r*.32,gold,.1);
  }
}

function seal(c:C, style:SheetStyle) {
  const night=style==='Midnight';
  c.save(); c.translate(805,113); c.rotate(.095);
  dot(c,0,5,75,ink); dot(c,0,0,74,paper,74,5);
  dot(c,0,0,66,night?'#433587':'#ff9260',66,3);
  if(night){
    fill(c,'M-8 -55 A46 46 0 1 0 45 2 Q-25 10 -8 -55',gold,4);
    star(c,23,-24,20,paper); star(c,40,-36,7,blue); star(c,-47,-16,5,paper);
  } else {
    rays(c,0,0,64,14,gold); dot(c,0,0,38,gold,38,4);
    dot(c,0,0,28,'#ffe983');
  }
  fill(c,'M-64 12 Q-50 -10 -33 8 Q-8 -7 5 18 Q27 -9 41 8 Q57 -4 65 11 L40 40 H-32Z',paper,3);
  fill(c,'M-93 22 L-64 23 V17 H64 V23 H93 L80 42 L95 58 H-93 L-79 42Z',ink,3);
  label(c,style.toUpperCase(),0,39,'27px Signs, sans-serif',night?blue:gold,147);
  c.restore();
}

function masthead(c:C, l:ChiefLook, style:SheetStyle) {
  fill(c,'M18 27 H438 L412 79 H18Z M451 27 H470 L446 79 H425Z M483 27 H492 L468 79 H456Z',ink);
  label(c,'FURRENCY',147,54,'40px Comic, sans-serif',gold,186);
  star(c,247,52,13,pink,.15);
  label(c,'CHARACTER SHEET',335,54,'21px Signs, sans-serif',paper,143);
  seal(c,style);
  c.save(); c.translate(344,146); c.rotate(-.052);
  const name=l.name.toUpperCase(), font='123px Comic, sans-serif';
  label(c,name,5,12,font,ink,572,19);
  label(c,name,3,8,font,pink,572,14);
  label(c,name,0,0,font,wash(c,-46,97,'#fffdeb','#ffed7b','#ffbb1e'),572,12);
  const ribbon=l.species.toUpperCase();
  c.font='34px Signs, sans-serif';
  const w=Math.min(240,Math.max(125,c.measureText(ribbon).width/2+58));
  c.translate(0,79);
  for(const side of [-1,1]){
    c.save(); c.scale(side,1); c.translate(w,0);
    fill(c,'M-22 -9 L58 -8 L40 10 L53 32 L-22 28Z','#e35168',5);
    fill(c,'M1 19 L-21 28 L-21 19Z','#992952',4); c.restore();
  }
  fill(c,'M'+(-w)+' -23 H'+w+' V23 H'+(-w)+' Z',paper,5);
  label(c,ribbon,0,-1,'34px Signs, sans-serif',ink,w*2-70);
  for(const side of [-1,1]) star(c,side*(w-22),0,13,pink);
  c.restore();
}

const samples = [
  ['Amazed','Shy','#36d5fc'], ['Joy','Paws up','#ffda3a'], ['Blep','Tilt','#ff829a'], ['Wink','Wave','#7be597'],
  ['Grumpy','Proud','#ab9aff'],
] as const;
function frames(c:C, l:ChiefLook) {
  // The hero and the three snapshots never repeat a mood or a gesture.
  samples.filter(([mood,pose])=>mood!==l.mood && pose!==l.pose).slice(0,3).forEach(([mood,pose,bg],i)=>{
    c.save(); c.translate(i===1?779:792,315+i*215); c.rotate(i===1?-.046:.046);
    const frame=new Path2D('M-111 -99 H111 V81 L95 97 H-111Z');
    c.save(); c.translate(3,6); fill(c,frame,ink,7); c.restore();
    fill(c,frame,paper,5);
    c.save(); c.scale(.924,.913); c.clip(frame);
    fill(c,frame,bg,4);
    rays(c,0,21,210,19,'#ffffcd60');
    tone(c,-111,-98,240,220,10,'#48113538');
    c.restore();
    drawChief(c,{...l,mood,pose},0,-6,185);
    c.translate(0,83); c.rotate(-.05);
    fill(c,'M-90 -14 H56 L43 18 H-99Z',ink,3);
    label(c,mood.toUpperCase(),-22,2,'26px Comic, sans-serif',paper,114);
    if (mood==='Joy') fill(c,'M66 20 Q36 0 52 -10 Q66 -19 70 -9 Q81 -20 91 -8 Q100 4 66 20',pink,4);
    else if (mood==='Amazed') label(c,'!?',70,0,'44px Comic, sans-serif',gold,46,6);
    else if (mood==='Grumpy') {
      c.translate(70,0); c.rotate(.18);
      for(let n=0;n<4;n++){
        fill(c,'M-25 -4 Q-7 -5 -6 -24 L-4 -23 L-2 -2 L-24 -1 Z',pink,3);
        c.rotate(Math.PI/2);
      }
    } else {
      star(c,69,0,32,ink,.16);
      star(c,69,0,23,mood==='Wink'?gold:blue,.16);
    }
    c.restore();
  });
}

function colors(c:C, l:ChiefLook) {
  const p=chiefPalette(l);
  const swatches=[
    ['COAT',l.coat,p.fur],
    ...(l.pattern==='Plain'?[]:[['MARKINGS',l.marking,p.marking]]),
    ...(l.tail==='None'?[]:[['TAIL',l.tailDye,p.tail]]),
    ['LEFT EYE',l.eyes,p.leftEye],['RIGHT EYE',l.rightEye==='Match'?l.eyes:l.rightEye,p.rightEye],
    l.outfit==='Fluff'?['TRIM','Cream',p.fabric]:['FABRIC',l.dye,p.fabric],
  ];
  fill(c,'M21 866 H938 V1182 H21Z',paper,7);
  fill(c,'M28 848 H324 L298 903 H28Z M338 848 H350 L324 903 H312Z',ink);
  label(c,'COLOR KEY',165,875,'42px Comic, sans-serif',gold,220);
  const traits=[l.pattern,l.outfit,l.hat==='None'?'':l.hat,l.tail==='None'?'':l.tail+' tail'].filter(Boolean);
  label(c,traits.map(v=>v.toUpperCase()).join('  •  '),630,894,'25px Signs, sans-serif',ink,528);
  const width=844/swatches.length;
  swatches.forEach(([part,name,color],i)=>{
    const x=58+(i+.5)*width;
    label(c,part,x,949,'23px Titles, sans-serif',ink,width-12);
    c.save(); c.translate(x,1006); c.rotate(-.06);
    // A solid field in the middle, large enough to sample with an eyedropper.
    fill(c,'M-52 -26 L41 -31 L36 -26 L55 -27 L47 -18 L56 -17 L51 -7 L55 2 L50 11 L55 22 L36 24 L41 28 L-47 31 L-43 26 L-56 27 L-51 18 L-57 15 L-50 7 L-54 -6 L-50 -16Z',ink,5);
    fill(c,'M-53 -30 L41 -36 L36 -31 L55 -32 L47 -23 L56 -22 L51 -12 L55 -3 L50 6 L55 17 L36 19 L41 23 L-47 26 L-43 21 L-56 22 L-51 13 L-57 10 L-50 2 L-54 -11 L-50 -21Z',color,4);
    fill(c,'M-47 -25 L28 -30 L20 -26 L-31 -22 L-46 -16 Z','#ffffff63');
    c.restore();
    label(c,name,x,1061,'27px Signs, sans-serif',ink,width-8);
    label(c,color.toUpperCase(),x,1093,'900 18px Nunito, sans-serif','#45405b',width-9);
  });
  for(const side of [-1,1]){
    c.save(); c.translate(480,1135); c.scale(side,1);
    fill(c,'M35 -2 H380 L400 3 H35Z M388 -2 H415 L420 3 H407Z',ink);
    star(c,24,0,9,pink,.1); c.restore();
  }
  dot(c,480,1138,8,ink,6);
  for(const dx of [-9,0,9]) dot(c,480+dx,dx===0?1127:1130,3.4,ink,4);
}

export function drawSheet(canvas:HTMLCanvasElement, look:ChiefLook, style:SheetStyle):void {
  const c=canvas.getContext('2d');
  if(!c || !canvas.width || !canvas.height) return;
  c.save();
  c.setTransform(canvas.width/960,0,0,canvas.height/1200,0,0);
  c.lineJoin='round'; c.lineCap='round';
  const night=style==='Midnight';
  c.fillStyle=night?'#aaa5fc':paper; c.fillRect(0,0,960,1200);
  const frame=fill(c,'M45 25 H915 L935 45 V1155 L915 1175 H45 L25 1155 V45Z',ink,10);
  c.save(); c.clip(frame);
  sky(c,night);
  dot(c,345,809,207,night?'#29214b99':'#b4547499',28);
  drawChief(c,look,345,554,590);
  masthead(c,look,style);
  frames(c,look);
  colors(c,look);
  c.restore();
  c.strokeStyle=ink; c.lineWidth=9; c.stroke(frame);
  c.restore();
}
