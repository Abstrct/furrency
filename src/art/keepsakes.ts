type Ink = CanvasRenderingContext2D;
export const decor = new Image();
decor.src = import.meta.env.BASE_URL + 'keepsakes.webp';

// The sprites are tightly packed. The left edge of the star pillow falls slightly
// farther left than the right edge of the teapot above it.
const cols = [[0,314,624,927,1254],[0,315,614,948,1254],[0,304,626,931,1254],[0,326,613,926,1254]];
const rows = [0,313,622,941,1254];
export function drawProp(c: Ink, kind: number, x: number, y: number, size: number, flip = false) {
  if (!decor.naturalWidth) return;
  const row = Math.floor(kind / 4), col = kind % 4;
  const a = cols[row][col], b = rows[row], w = cols[row][col+1]-a, h = rows[row+1]-b;
  c.save();
  c.translate(x, y);
  c.scale((flip ? -1 : 1) * size / 314, size / 314);
  c.drawImage(decor, a, b, w, h, -w/2, -h, w, h);
  c.restore();
}

export function keepsake(kind: number, size: number) {
  const icon = document.createElement('canvas');
  icon.width = icon.height = size * 2;
  icon.style.width = icon.style.height = size + 'px';
  icon.setAttribute('aria-hidden', 'true');
  const draw = () => drawProp(icon.getContext('2d')!, kind, size, size * 1.96, size * 1.9);
  if (decor.naturalWidth) draw();
  else decor.addEventListener('load', draw, { once: true });
  return icon;
}
