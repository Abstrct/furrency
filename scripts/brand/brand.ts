/* Share card and icons. Render through scripts/brand/render.mjs against Vite. */
import '../../src/fonts.css';
import { setBoil } from '../../src/art/ink';
import { drawKinNow } from '../../src/art/totem';

const params = new URLSearchParams(location.search);
const share = params.get('mode') === 'og';
const canvas = document.getElementById('c') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const w = canvas.width = share ? 1200 : Number(params.get('size') || 512);
const h = canvas.height = share ? 630 : w;

async function asset(path: string) {
  const img = new Image();
  img.src = '/' + path;
  await img.decode();
  return img;
}

async function card() {
  const [pack, word] = await Promise.all([asset('sun-pack.webp'), asset('furrency.svg'), document.fonts.load('50px Comic')]);
  const sky = ctx.createLinearGradient(0,0,0,h);
  sky.addColorStop(0, '#141344');
  sky.addColorStop(.8, '#342079');
  sky.addColorStop(1, '#171440');
  ctx.drawImage(pack, 116, 0, 1120, h);
  const fade = ctx.createLinearGradient(116, 0, 392, 0);
  fade.addColorStop(0, 'transparent');
  fade.addColorStop(1, 'white');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.translate(33, 209);
  ctx.rotate(-.045);
  ctx.drawImage(word, 0, 0, 508, 158);
  ctx.font = '50px Comic';
  ctx.letterSpacing = '3px';
  ctx.textAlign = 'center';
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#10092c';
  ctx.fillStyle = '#fff9e8';
  ctx.strokeText('BE THE ALPHA', 247, 202);
  ctx.fillText('BE THE ALPHA', 247, 202);
  ctx.restore();
}

function icon() {
  ctx.fillStyle = '#221854';
  ctx.fillRect(0, 0, w, h);
  setBoil(0, 0);
  // Keep ink width proportional at every icon size.
  ctx.scale(w/512, h/512);
  drawKinNow(ctx, 1, 256, 470, 300, { crown:true, t:0, seed:1, still:true });
}

if (share) await card();
else icon();
document.title = 'ready';
