/* A chart of the clans. A sun opens its dens, a numbered world opens a smaller orbit.
 * Only the visible level is painted, even when a single sun has thousands of dens. */
import { INK, PAPER, FONT_BOOM, FONT_UI, ctx2d, halftone, shade, tint, spikes, shape } from '../art/ink';
import { Fx } from '../art/fx';
import { layer, type Hit, type Scene } from '../art/stage';
import { drawGlyph } from '../ui/glyphs';
import { short } from '../lore';

export interface HuntDen { id: string; name: string; clan: string; ore: number; nap: number; mine: boolean }
export interface HuntClan { id: string; name: string; color: string }
type C = CanvasRenderingContext2D;
type Point = { x: number; y: number };
type World = Point & {
  id: string; r: number; color: string; n: number; treasure: number;
  sun?: HuntClan; den?: HuntDen; children?: World[];
};
const TAU = Math.PI * 2;
const GOLD = '#FFCD41', CORAL = '#FF5977', ICE = '#65E8FD';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const circle = (c: C, x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };
function glow(c: C, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color + 'A0'); g.addColorStop(0.44, color + '30'); g.addColorStop(1, color + '00');
  c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
}

/** Printed sky, drawn once per size. Small white stars sit behind every interactive object. */
function space(c: C, w: number, h: number) {
  const g = c.createLinearGradient(0, 0, w * 0.72, h);
  g.addColorStop(0, '#122960'); g.addColorStop(0.5, '#080F2D'); g.addColorStop(1, '#20154A');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  const s = Math.min(w, h);
  glow(c, w * .86, h * .12, s * .72, '#14599F');
  glow(c, w * .21, h * .78, s * .8, '#521F8D');
  const dots = halftone(c, INK, 5, 1.2, .29);
  if (dots) { c.fillStyle = dots; c.fillRect(0, 0, w, h); }
  let seed = 571;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  c.save();
  for (let i = 0; i < 210 + Math.min(1300, w * h / 840); i++) {
    const x = rand() * w, y = rand() * h, r = rand();
    c.globalAlpha = .09 + r * .47; c.fillStyle = i % 4 ? '#D2E7FF' : ICE;
    if (i % 36 === 0) c.fill(shape(spikes(x, y, 1, 2 + 5 * r, 4), true, 0));
    else c.fillRect(x, y, .5 + r, .5 + r);
  }
  c.restore();
  // The edge of a ringed moon, well outside the chart.
  const radius = s * .41;
  c.save(); c.translate(-radius * .28, h + radius * .71);
  glow(c, 0, 0, radius * 1.6, '#B350FC');
  circle(c, 0, 0, radius); c.fillStyle = '#0B1536'; c.fill(); c.clip();
  c.strokeStyle = '#964CDB'; c.lineWidth = radius * .1; c.stroke();
  c.lineWidth = radius * .02; c.strokeStyle = '#FFAECA'; c.stroke();
  c.strokeStyle = '#392472'; c.lineWidth = radius * .085;
  for (let i = 0; i < 4; i++) {
    c.beginPath(); c.ellipse(0, -radius * (.58 - .12 * i), radius, radius * .08, .35, 0, TAU); c.stroke();
  }
  c.restore();
  for (let i = 0; i < 3; i++) {
    c.beginPath(); c.ellipse(-radius * .28, h + radius * .71, radius * (1.86 + i * .08), radius * .19, -.51, Math.PI, TAU);
    c.strokeStyle = i === 1 ? '#7E6BDD' : '#BE90FF'; c.lineWidth = radius * [.009, .023, .005][i]; c.stroke();
  }
  // Curved survey grid and streaks on the far side of the sky.
  c.strokeStyle = '#7AA7FF1E'; c.lineWidth = 1;
  for (let i = 1; i <= 6; i++) {
    c.beginPath(); c.ellipse(w / 2, h / 2, w * i / 9, h * i / 9, 0, 0, TAU); c.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const x = w * (.66 + .36 * rand()), y = h * (.04 + .47 * rand());
    const trail = c.createLinearGradient(x, y, x + s * .31, y - s * .13);
    trail.addColorStop(0, '#79DBFF96'); trail.addColorStop(1, '#497AFF00');
    c.fillStyle = trail; c.beginPath(); c.moveTo(x, y); c.lineTo(x + s * .31, y - s * .13); c.lineTo(x + 3, y); c.fill();
  }
}

/** Cache the expensive corona, etched surface and ring art once per palette. */
function sprite(color: string, sun: boolean, ring: boolean) {
  const image = document.createElement('canvas');
  image.width = image.height = sun ? 384 : 192;
  const c = ctx2d(image);
  c.scale(image.width / 240, image.height / 240); c.translate(120, 120);
  glow(c, 0, 0, 120, color);
  if (sun) {
    c.lineJoin = 'round';
    const rays = 7 + parseInt(color.slice(3, 5), 16) % 7;
    for (const [r, a, col] of [[89, .25, shade(color)], [77, 0, color]] as const) {
      const flame = shape(spikes(0, 0, 49, r, rays, a), true, 0);
      c.fillStyle = col; c.fill(flame); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(flame);
    }
  }
  circle(c, 0, 0, 50); c.fillStyle = shade(color, .52); c.fill(); c.strokeStyle = INK; c.lineWidth = 7; c.stroke();
  c.save(); c.clip();
  c.fillStyle = halftone(c, INK, 4, 1.6, .42) || INK; c.fillRect(-52, -52, 104, 104);
  circle(c, -11, -13, 53); c.fillStyle = color; c.fill();
  if (sun) {
    circle(c, -5, -5, 42); c.fillStyle = tint(color, .68); c.fill();
    drawGlyph(c, 'sun', -3, -4, 58, INK, 3);
  } else {
    c.save(); c.rotate(-.33); c.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const x = i % 2 ? 7 : -43;
      c.strokeStyle = i % 2 ? shade(color, .22) : tint(color, .42);
      c.lineWidth = 6 + i * 2; c.beginPath(); c.moveTo(x, -28 + i * 16); c.lineTo(x + 40, -28 + i * 16); c.stroke();
    }
    c.restore();
  }
  c.beginPath(); c.arc(0, 0, 44, 3.53, 4.32); c.strokeStyle = PAPER; c.lineWidth = 5; c.lineCap = 'round'; c.stroke(); c.restore();
  if (ring) {
    c.beginPath(); c.ellipse(0, 0, 82, 16, -.41, -.76, Math.PI + .77);
    c.strokeStyle = INK; c.lineWidth = 13; c.stroke(); c.strokeStyle = tint(color, .55); c.lineWidth = 6; c.stroke();
  }
  return image;
}

// At most two orbital bands at a time. A numbered moon represents a contiguous group
// of real dens. Splitting again at closer zoom keeps both drawing and picking bounded.
function orbit(i: number, n: number) {
  const first = n > 8 ? Math.ceil(n / 3) : 0;
  const inner = i < first;
  const count = inner ? first : n - first, j = inner ? i : i - first;
  const a = (j + .17) / count * TAU + (inner ? .15 : -.92);
  const r = !first ? .68 : inner ? .447 : .84;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}

export class HuntScene implements Scene {
  onPick: (id: string | null) => void = () => {};
  onClan: (id: string) => void = () => {};
  selected: string | null = null;
  hovered: string | null = null;
  fx = new Fx();
  private layers = new Map<string, HTMLCanvasElement>();
  private sprites = new Map<string, HTMLCanvasElement>();
  private nodes = new Map<string, World>();
  private roots: World[] = [];
  private cam = { x: 0, y: 0, z: 1 };
  private goal = { ...this.cam };
  private width = 0;
  private middle = 0;
  private scale = 1;
  private aspect = 1;
  private maxZoom = 4;
  private focusId: string | null = null;
  private home: World | undefined;
  private field = '';
  private sunColor = GOLD;

  set(dens: HuntDen[], clans: Map<string, HuntClan>, scope: string | null) {
    const systems = new Map<string, HuntDen[]>();
    for (const d of dens) {
      if (!systems.has(d.clan)) systems.set(d.clan, []);
      systems.get(d.clan)!.push(d);
    }
    this.nodes.clear(); this.roots = []; this.home = undefined; this.maxZoom = 4;
    const local = scope || (systems.size === 1 ? dens[0].clan : '');
    this.sunColor = clans.get(local)?.color || GOLD;
    // Two charts don't share a coordinate system. Start the new one in frame even
    // if the old one was hundreds of times closer, or hidden under the roster.
    if (this.field !== local) { this.frame(); this.cam = { ...this.goal }; this.field = local; }
    const add = (node: World) => { this.nodes.set(node.id, node); return node; };
    // A close-up travels with the same chief as the readings change.
    const moons = (list: HuntDen[], x: number, y: number, r: number): World[] => {
      const n = Math.min(18, list.length);
      return Array.from({ length: n }, (_, i) => {
        const p = orbit(i, n), xx = x + r * p.x, yy = y + r * p.y;
        const rr = r * (n > 8 ? .154 : .25);
        const from = Math.floor(i * list.length / n), to = Math.floor((i + 1) * list.length / n);
        if (to === from + 1) {
          const d = list[from];
          this.maxZoom = Math.max(this.maxZoom, .48 / rr);
          const item = add({ id: d.id, den: d, x: xx, y: yy, r: rr, n: 1, color: d.mine ? GOLD : d.ore ? CORAL : ICE, treasure: +!!d.ore });
          if (d.mine) this.home = item;
          return item;
        }
        const children = moons(list.slice(from, to), xx, yy, rr);
        const treasure = children.reduce((s, item) => s + item.treasure, 0);
        return add({ id: 'group:' + rr + ':' + list[from].id, x: xx, y: yy, r: rr, n: to - from, color: treasure ? CORAL : ICE, treasure, children });
      });
    };
    if (local && systems.has(local)) {
      this.roots = moons(systems.get(local)!, 0, 0, 1);
    } else {
      const groups = [...systems].sort(([a], [b]) => Number(a.slice(2)) - Number(b.slice(2)));
      this.roots = groups.map(([id, list], i) => {
        const sun = clans.get(id)!;
        const pos = groups.length > 2 ? orbit(i, groups.length) : { x: i ? .47 : -.47, y: 0 };
        return add({ id: 'sun:' + id, sun, color: sun.color, ...pos, r: groups.length <= 8 ? .25 : Math.min(.19, 3 / groups.length), n: list.length, treasure: list.filter((d) => d.ore).length });
      });
    }
    if (this.focusId && this.nodes.has(this.focusId)) this.focus(this.focusId);
    else if (this.focusId) this.frame();
  }

  frame() { this.focusId = null; this.goal = { x: 0, y: 0, z: 1 }; }
  focus(id: string) {
    const d = this.nodes.get(id);
    if (!d) return;
    this.focusId = id;
    this.goal = { x: d.x, y: d.y, z: Math.max(1, (d.den ? .31 : 1) / d.r) };
  }

  private icon(c: C, x: number, y: number, radius: number, color: string, sun: boolean, ring: boolean) {
    const key = color + +sun + +ring;
    let image = this.sprites.get(key);
    if (!image) { image = sprite(color, sun, ring); this.sprites.set(key, image); }
    const size = radius * 2.4;
    c.drawImage(image, x - size, y - size, 2 * size, 2 * size);
  }

  draw(c: C, w: number, h: number, t: number, dt: number, hits: Hit[]) {
    // The map bar and legend float over the sky. Fit all interactive orbits between them.
    const top = h > 545 ? 56 : 48, bottom = h > 545 ? 60 : h > 320 ? 39 : 12;
    this.width = w; this.middle = (h + top - bottom) / 2;
    const size = Math.max(60, Math.min(w, h - top - bottom));
    this.scale = size * .47;
    this.aspect = Math.min(w / size, 2.35);
    const k = reduced.matches ? 1 : 1 - Math.exp(-dt * 10);
    // Keep the subject in view as a flight zooms several orbits deep.
    const zoom = this.cam.z * Math.pow(this.goal.z / this.cam.z, k);
    const drift = Math.min(1, this.cam.z / zoom) * (1 - k);
    this.cam.x = this.goal.x + (this.cam.x - this.goal.x) * drift;
    this.cam.y = this.goal.y + (this.cam.y - this.goal.y) * drift;
    this.cam.z = zoom;
    if (reduced.matches) t = 0;
    layer(c, this.layers, 'sky', w, h, (bg) => space(bg, w, h));
    for (let i = 0; i < 11; i++) {
      c.globalAlpha = .43 + .33 * Math.sin(i + t * 1.73);
      drawGlyph(c, 'star', (i * .382 + .07) % 1 * w, (i * .586 + .09) % 1 * h, 6 + i % 7, PAPER, 1.6);
    }
    c.globalAlpha = 1;
    const scale = this.cam.z * this.scale, aspect = this.aspect;
    const screen = (p: Point) => ({ x: w / 2 + (p.x - this.cam.x) * scale * aspect, y: this.middle + (p.y - this.cam.y) * scale });
    const showPath = () => {
      const mark = this.selected && this.nodes.get(this.selected);
      if (!this.home || !mark || this.home === mark) return;
      const a = screen(this.home), b = screen(mark);
      c.save(); c.strokeStyle = GOLD; c.lineWidth = 2; c.setLineDash([6, 7]); c.lineDashOffset = -t * 22;
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.restore();
    };
    const orbitLines = (x: number, y: number, r: number, n: number) => {
      if (r > 3 * Math.max(w, h) || n <= 2) return;
      c.strokeStyle = '#9FCEFF52'; c.lineWidth = 1.25;
      for (const f of n > 8 ? [.447, .84] : [.68]) {
        c.beginPath(); c.ellipse(x, y, r * f * aspect, r * f, 0, 0, TAU); c.stroke();
      }
    };
    const center = screen({ x: 0, y: 0 });
    orbitLines(center.x, center.y, scale, this.roots.length);
    if (this.field && this.roots.length) {
      this.icon(c, center.x, center.y, Math.min(58, scale * .13), this.sunColor, true, false);
    }
    showPath();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const draw = (node: World) => {
      const { x, y } = screen(node), r = scale * node.r;
      if (x < -r * aspect - 60 || x > w + r * aspect + 60 || y < -r - 60 || y > h + r + 60) return;
      if (node.children && (r > Math.min(126, this.scale * .84) || (this.focusId && r > this.scale * .73))) {
        orbitLines(x, y, r, node.children.length);
        for (const child of node.children) draw(child);
        return;
      }
      const { sun, den, color, id } = node;
      const active = this.selected === id || this.hovered === id;
      const radius = Math.max(8, Math.min(sun ? 46 : 34, r * (sun ? .43 : .57))) * (active ? 1.12 : 1);
      const cy = y - (den || sun ? radius * .35 : 0);
      this.icon(c, x, cy, radius, color, !!sun, !den && !sun);
      if (x >= 0 && x <= w && cy >= 0 && cy <= h) hits.push({ id, x, y: cy, r: Math.max(22, radius * (sun ? 1.92 : 1.35)), cursor: den ? 'pointer' : 'zoom-in' });
      if (active) {
        c.save(); c.translate(x, cy); c.rotate(t * .64);
        c.strokeStyle = PAPER; c.lineWidth = 3; c.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          c.rotate(Math.PI / 2); c.beginPath(); c.arc(0, 0, radius * (sun ? 1.95 : 1.34), 0, .6); c.stroke();
        }
        c.restore();
      }
      if (den) {
        const icon = den.mine ? 'home' : den.ore ? 'shard' : den.nap > 600 ? 'wait' : 'den';
        drawGlyph(c, icon, x - 1, cy - 1, radius * 1.15, INK, 2.8);
      } else if (!sun) {
        c.font = `${Math.max(12, Math.round(radius * .89))}px ${FONT_BOOM}`;
        const number = short(node.n);
        c.lineWidth = 3; c.strokeStyle = color; c.strokeText(number, x, cy - 1);
        c.fillStyle = INK; c.fillText(number, x, cy - 1);
      }
      if (node.treasure) {
        c.globalAlpha = .71 + Math.sin(t * 2.5 + node.x * 45) * .27;
        drawGlyph(c, 'star', x + radius * .84, cy - radius * .85, Math.min(19, radius * .81), PAPER, 2.7); c.globalAlpha = 1;
      }
      if (!sun && !den) return;
      const title = sun ? sun.name : den!.mine ? 'YOU' : den!.name;
      if (!active && !den?.mine && (r < (sun ? 19 : 38) || x < 0 || x > w)) return;
      const font = Math.max(12, Math.min(20, r * .35));
      c.font = `${font}px ${FONT_BOOM}`;
      const limit = active ? Math.min(w * .7, 230) : Math.min(188, r * 1.9 * aspect);
      let label = title;
      if (c.measureText(label).width > limit) {
        let length = Math.floor(title.length * limit / c.measureText(title).width);
        while (length > 1 && c.measureText(title.slice(0, length) + '…').width > limit) length--;
        label = title.slice(0, length) + '…';
      }
      const tw = c.measureText(label).width + 10;
      const tx = Math.max(tw / 2 + 2, Math.min(w - tw / 2 - 2, x));
      const ty = cy + radius * (sun ? 1.5 : 1.2) + font * .62;
      if (ty > h - bottom || ty < top - 4) return;
      c.fillStyle = active ? PAPER : '#060C21EA'; c.fillRect(tx - tw / 2, ty - font * .6, tw, font * 1.24);
      c.fillStyle = active ? INK : den?.mine ? GOLD : PAPER; c.fillText(label, tx, ty);
      if (sun && r > 22) {
        const size = Math.max(10, font * .68);
        c.font = `800 ${size}px ${FONT_UI}`; c.strokeStyle = '#080F2D'; c.lineWidth = 3;
        const n = short(node.n) + (font < 15 ? '' : node.n === 1 ? ' DEN' : ' DENS');
        c.strokeText(n, tx, ty + font); c.fillStyle = '#B8DAFF'; c.fillText(n, tx, ty + font);
      }
    };
    this.roots.forEach(draw);
    this.fx.draw(c, dt);
  }

  pick(hit: Hit | null) {
    const node = hit && this.nodes.get(hit.id);
    if (node?.sun) this.onClan(node.sun.id);
    else if (node?.children) this.focus(node.id);
    else this.onPick(node?.den?.id ?? null);
  }
  hover(hit: Hit | null) { this.hovered = hit?.id ?? null; }
  drag(dx: number, dy: number) {
    this.focusId = null;
    this.goal = { x: this.cam.x - dx / (this.scale * this.cam.z * this.aspect), y: this.cam.y - dy / (this.scale * this.cam.z), z: this.cam.z };
    this.cam = { ...this.goal };
  }
  wheel(dy: number, x: number, y: number) { this.zoom(Math.exp(-dy * .0017), x, y); }
  zoomBy(f: number, x?: number, y?: number) {
    this.zoom(f, x ?? this.width / 2, y ?? this.middle);
    // A pinch is continuous. Consume the whole move before the next finger event.
    if (x != null) this.cam = { ...this.goal };
  }
  private zoom(f: number, x: number, y: number) {
    this.focusId = null;
    const z = Math.max(1, Math.min(this.maxZoom, this.goal.z * f));
    if (z === 1) { this.frame(); return; }
    const k = (1 / this.goal.z - 1 / z) / this.scale;
    this.goal.x += (x - this.width / 2) * k / this.aspect;
    this.goal.y += (y - this.middle) * k;
    this.goal.z = z;
  }
}
