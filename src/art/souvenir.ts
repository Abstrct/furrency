/** Render only the room image and public storybook labels. The preview is the
 * exact bitmap saved to disk, with no DOM screenshots or account metadata. */
import { drawGlyph } from '../ui/glyphs';
import { NOOK_NAMES } from '../game/home';
import { beastName } from '../lore';

export const frames = ['Clean', 'Postcard', 'Comic'] as const;
type Frame = typeof frames[number];
type C = CanvasRenderingContext2D;

function label(c: C, words: string, x: number, y: number, size: number, color: string, max: number) {
  c.textBaseline = 'middle';
  c.font = size+'px Comic, Impact, sans-serif';
  c.lineJoin = 'round';
  c.lineWidth = size * .14;
  c.strokeStyle = '#211231'; c.strokeText(words,x,y,max);
  c.fillStyle = color; c.fillText(words,x,y,max);
}

export function compose(target: HTMLCanvasElement, source: HTMLCanvasElement, frame: Frame, close: boolean,
    room: { title: number; companion: number }) {
  const mail = frame === 'Postcard', comic = frame === 'Comic';
  const x = mail ? 50 : comic ? 30 : 0;
  const w = target.width = source.width + x*2;
  const h = target.height = source.height + (mail ? 208 : x*2);
  const c = target.getContext('2d')!;
  if (mail) {
    c.fillStyle = '#fff4d9'; c.fillRect(0,0,w,h);
    for (let i=-h; i<w; i+=88) {
      c.fillStyle = (Math.round((i+h)/88) % 2) ? '#e84266' : '#2285ae';
      c.beginPath(); c.moveTo(i,h); c.lineTo(i+48,h); c.lineTo(i+48+h,0); c.lineTo(i+h,0); c.fill();
    }
    c.fillStyle = '#fff4d9'; c.fillRect(19,19,w-38,h-38);
    c.fillStyle = '#23142b'; c.fillRect(x-5,x-5,source.width+10,source.height+10);
  }
  if (comic) {
    c.fillStyle = '#201331'; c.fillRect(0,0,w,h);
    c.strokeStyle = '#ffe24f'; c.lineWidth = 7; c.strokeRect(12,12,w-24,h-24);
  }
  const scale = close ? .74 : 1;
  const dx = source.width * (1-scale) * .5, dy = source.height * (1-scale) * .77;
  c.drawImage(source, dx,dy,source.width*scale,source.height*scale, x,x,source.width,source.height);
  if (mail) {
    c.save();
    c.translate(158, h-95); c.rotate(-.1);
    c.fillStyle = '#ff697e'; c.strokeStyle = '#221330'; c.lineWidth = 7;
    c.beginPath(); c.arc(0,0,85,0,Math.PI*2); c.fill(); c.stroke();
    c.setLineDash([5,7]); c.strokeStyle = '#fff6ba'; c.lineWidth = 5;
    c.beginPath(); c.arc(0,0,72,0,Math.PI*2); c.stroke(); c.setLineDash([]);
    drawGlyph(c,'paw',0,0,94,'#fff5db',3.5);
    c.restore();
    c.fillStyle = '#713954'; c.font = '36px Signs, sans-serif'; c.fillText('GREETINGS FROM',278,h-92);
    label(c, NOOK_NAMES[room.title], 278,h-55,67,'#ffe26c',830);
    c.textAlign = 'right';
    label(c,'Furrency',w-62,h-74,90,'#ffb9da',390);
  } else if (comic) {
    c.save(); c.translate(273,165); c.rotate(-.15);
    c.beginPath();
    for (let i=0; i<32; i++) {
      const a = Math.PI*i/16, r = i%2 ? .76 : 1;
      c.lineTo(287*r*Math.cos(a),164*r*Math.sin(a));
    }
    c.closePath(); c.fillStyle = '#ffe43f'; c.fill(); c.strokeStyle = '#210f2b'; c.lineWidth = 10; c.stroke();
    c.textAlign = 'center';
    label(c, 'High paw!', 0,0,96,'#ff5285',368);
    c.restore(); c.textAlign = 'right';
    label(c, beastName(room.companion) + ' & ME', w-68, h-93,93,'#fff8e7',1050);
  }
}
