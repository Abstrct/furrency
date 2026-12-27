import { drawGlyph } from '../ui/glyphs';
import type { Lantern } from '../game/lantern';

export const swatches = [
  ['Persimmon','#ff5159','#ffe478'],['Buttercup','#fd9c23','#fff58d'],['Orchid','#aa50f9','#ff9fe7'],
  ['Lagoon','#137ee8','#70fbf4'],['Mint','#15b78a','#c6ff86'],['Rose','#fb398e','#ffc1bd'],
] as const;
export const shapes = ['Round','Diamond','Honeycomb'] as const;
export const seals = [['star','Star'],['nap','Moon'],['fur','Heart'],['tide','Waves'],['sky','Cloud']] as const;
const paper = [
  'M-24 -40 C-58 -29 -58 28 -23 39 H23 C58 28 58 -29 24 -40Z',
  'M-18 -40 L-50 -8 L-20 39 H20 L50 -8 L18 -40Z',
  'M-23 -40 H23 L42 -26 V23 L22 39 H-22 L-42 23 V-26Z',
];
const outline = '#231335';
type Ink = CanvasRenderingContext2D;

export function halo(c:Ink, x:number, y:number, r:number, color:string) {
  if (!(r>0)) return;
  const glow = c.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,color+'af'); glow.addColorStop(.46,color+'50'); glow.addColorStop(1,color+'00');
  c.fillStyle = glow; c.fillRect(x-r,y-r,r*2,r*2);
}

export function drawLantern(c: Ink, l: Lantern, x:number, y:number, width:number, lit = true, glowRadius = 108) {
  const [,edge,core] = swatches[l.color];
  c.save(); c.translate(x,y); c.scale(width/100,width/100);
  if (lit) halo(c,0,0,glowRadius,core);
  c.lineWidth = 5; c.strokeStyle = outline; c.lineJoin = 'round';
  const body = new Path2D(paper[l.shape]);
  c.save(); c.clip(body);
  const tint = c.createRadialGradient(-5,-5,1,0,0,51);
  tint.addColorStop(0, lit?'#fffbe5':'#aea1da'); tint.addColorStop(.56,lit?core:'#7863ab'); tint.addColorStop(1,lit?edge:'#4b4676');
  c.fillStyle=tint; c.fillRect(-55,-45,110,90);
  c.strokeStyle = outline+'52'; c.lineWidth=2;
  for (let i=-3;i<=3;i++) {
    c.beginPath(); c.moveTo(-55,i*11-4); c.quadraticCurveTo(0,i*11+8,55,i*11-4); c.stroke();
  }
  c.strokeStyle='#fff7d770'; c.lineWidth=4;
  c.stroke(new Path2D('M-18 -38Q-46 0 -18 38M18 -38Q46 0 18 38'));
  c.fillStyle = lit?'#fff2b9':'#ae9dcc';
  c.beginPath(); c.arc(0,0,22,0,Math.PI*2); c.fill();
  drawGlyph(c,seals[l.mark][0],0,0,33,outline,2.9);
  c.restore(); c.stroke(body);
  for(const top of [-46,36]) {
    c.fillStyle='#ffc337'; c.beginPath(); c.roundRect(-23,top,46,10,5); c.fill(); c.stroke();
  }
  c.fillStyle=edge;
  c.fill(new Path2D('M-5 46L-10 64L0 61L10 64L5 46Z'));
  c.stroke(new Path2D('M-5 46L-10 64L0 61L10 64L5 46Z'));
  c.restore();
}
