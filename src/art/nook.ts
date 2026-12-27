import { drawChief } from './chief';
import { drawKin } from './totem';
import { drawGlyph } from '../ui/glyphs';
import { layer, type Scene, type Hit } from './stage';
import { catchScore, flight, throwTime, type Flight } from '../game/catch';
import type { ChiefLook } from '../game/chief';
import { shift, type Prop, type Room } from '../game/home';

import { decor, drawProp } from './keepsakes';
import type { Lantern } from '../game/lantern';
import { drawLantern } from './paper-lantern';

type Ink = CanvasRenderingContext2D;
const loft = new Image();
loft.src = import.meta.env.BASE_URL + 'nook.webp';
const colors = [['#184360','#208c9d','#68e0dc'], ['#742944','#d55070','#ffb48e'], ['#ae522c','#ee943b','#ffe989'], ['#3e2454','#7445b1','#c6abe8']];
const dark = '#24152c';

function oval(c: Ink, x: number, y: number, rx: number, ry: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill();
}
function sparkle(c: Ink, x: number, y: number, r: number, color: string) {
  c.fillStyle = color; c.beginPath();
  for (let p = 0; p < 8; p++) {
    const a = p * Math.PI / 4, radius = p % 2 ? r * .27 : r;
    c.lineTo(x + radius * Math.sin(a), y + radius * Math.cos(a));
  }
  c.closePath(); c.fill();
}

function backdrop(c: Ink, w: number, h: number, room: Room) {
  const iw = Math.max(w, h * 1.5), ih = iw / 1.5;
  if (loft.naturalWidth) c.drawImage(loft, (w - iw) / 2, (h - ih) * .63, iw, ih);
  else { c.fillStyle = '#573c76'; c.fillRect(0, 0, w, h); }
  // Switch the light without swapping out the art on low-memory devices.
  if (room.light) {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, room.light === 1 ? '#c8426599' : '#130e51d9');
    g.addColorStop(.62, room.light === 1 ? '#ff8c393b' : '#202064ad');
    g.addColorStop(1, room.light === 1 ? '#49204688' : '#260f4eaf');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  const rug = colors[room.rug];
  if (!rug) return;
  c.save(); c.translate(w / 2, h * .79);
  const r = Math.min(w * .397, h * .64);
  c.scale(r / 100, h * .00149);
  oval(c, 0, 10, 102, 102, '#3e123866');
  oval(c, 0, 5, 101, 102, dark);
  oval(c, 0, 1, 101, 102, rug[0]);
  for (const [radius, color] of [[99, rug[2]], [97, rug[1]], [88, rug[2]], [85, rug[0]], [82, rug[1]]] as const)
    oval(c, 0, 0, radius, radius, color);
  for (let i = 0; i < 60; i++) {
    const a = i * Math.PI / 30;
    sparkle(c, 92 * Math.cos(a), 92 * Math.sin(a), 3.6, rug[2]);
  }
  c.globalAlpha = .34;
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    sparkle(c, 67 * Math.cos(a), 67 * Math.sin(a), 8, rug[2]);
  }
  drawGlyph(c, 'prowl', 0, 0, 83, rug[2], 2);
  c.restore();
}

type Throw = { age: number; round: number; ball: Flight };
export class Loft implements Scene {
  private layers = new Map<string, HTMLCanvasElement>();
  private still = matchMedia('(prefers-reduced-motion: reduce)');
  private boxes: { index: number; x: number; y: number; r: number }[] = [];
  private hop = 0;
  private react = 0;
  private width = 0;
  private height = 0;
  private joy = true;
  private impulse = -1;
  selected = -1;
  editing = false;
  resting = false;
  playing = false;
  paradeLight?: Lantern;
  paused = false;
  shot: Throw | null = null;
  throwEnded = () => {};
  press = (_id: string) => {};
  constructor(public room: Room, public look: ChiefLook) {}

  pet(happy = true) { this.joy = happy; this.hop = 1; this.react = 1; }
  pop(index: number) { this.impulse = index; this.hop = 1; }
  toss(round: number) { this.shot = { age: 0, round, ball: flight(0, round, this.still.matches) }; }
  pick(hit: Hit | null) {
    if (this.playing) { this.press('ball'); return; }
    if (!this.editing && hit) this.press(hit.id);
  }
  at(x: number, y: number) {
    for (let i = this.boxes.length - 1; i >= 0; i--) {
      const b = this.boxes[i];
      if (Math.hypot(x - b.x, y - b.y) < b.r) return b.index;
    }
    return -1;
  }
  move(prop: Prop, dx: number, dy: number) {
    shift(prop, prop.x + dx * 100 / this.width, prop.y + dy * 100 / this.height);
  }

  draw(c: Ink, w: number, h: number, t: number, dt: number, hits: Hit[]) {
    this.width = w; this.height = h;
    if (this.shot && !this.paused) {
      const s = this.shot;
      s.age += dt;
      s.ball = flight(s.age, s.round, this.still.matches);
      if (s.ball.t >= 1) this.throwEnded();
    }
    this.hop = Math.max(0, this.hop - dt * 2.3);
    this.react = Math.max(0, this.react - dt * .82);
    this.paint(c, w, h, t, hits);
  }
  private paint(c: Ink, w: number, h: number, t: number, hits: Hit[], photo = false) {
    const { room, look } = this;
    const unit = Math.min(w, h * 1.48), still = this.still.matches || photo;
    const base = .805 * h;
    const lamp = !this.playing && this.paradeLight;
    const xLight=w*.155, yLight=h*.35, lampSize=unit*.119;
    function background(dc:Ink) {
      backdrop(dc,w,h,room);
      if (!lamp) return;
      dc.save();
      dc.strokeStyle=dark; dc.lineWidth=Math.max(1.7,lampSize*.045);
      dc.beginPath(); dc.moveTo(xLight,0); dc.lineTo(xLight,yLight-lampSize*.4); dc.stroke();
      drawLantern(dc,lamp,xLight,yLight,lampSize);
      dc.restore();
    }
    if (photo) background(c);
    else layer(c, this.layers, 'room', w, h, background,
      [room.light,room.rug,loft.naturalWidth,lamp && [lamp.shape,lamp.color,lamp.mark]].join());
    if (lamp && !photo) hits.push({id:'lantern',x:xLight,y:yLight,r:Math.max(22,lampSize*.6)});
    for (let i = 0; i < 25; i++) {
      const x = (.16 + ((i * .16237 + .025 * Math.cos(t * .45 + i)) % .68)) * w;
      const y = (.06 + ((i * .1317 + .03 * Math.sin(t * .7 + i)) % .44)) * h;
      const size = unit * .005 * Math.max(.15, Math.cos(i * 39 + t * 1.4));
      sparkle(c, x, y, size, i % 2 ? '#fff7b2' : '#fff');
    }
    const order = room.items.map((_, i) => i).sort((i, j) => room.items[i].y - room.items[j].y);
    if (!photo) this.boxes.length = 0;
    const jump = still ? 0 : Math.sin(this.hop * Math.PI);
    const prop = (index: number) => {
      const item = room.items[index], x = w * item.x / 100;
      const size = unit * [.094, .143, .189][item.size], y = h * item.y / 100;
      const selected = !photo && this.editing && index === this.selected;
      oval(c, x, y - size * .025, size * .43, size * .096, '#2e162561');
      if (selected) {
        c.save(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.setLineDash([6, 4]);
        c.beginPath(); c.arc(x, y - size * .5, size * .62, 0, Math.PI * 2); c.stroke(); c.restore();
      }
      if (item.kind === 2 || item.kind === 7) {
        const light = c.createRadialGradient(x, y-size*.45, 0, x, y-size*.45, size*.97);
        light.addColorStop(0, item.kind === 2 ? '#fff892e0' : '#e899ffcb'); light.addColorStop(1, '#ffe55a00');
        c.fillStyle = light; c.fillRect(x-size, y-size*1.5, size*2, size*2);
      }
      drawProp(c, item.kind, x, y - (this.impulse === index ? jump * size * .23 : 0), size, item.flip);
      if (!photo) {
        this.boxes.push({ index, x, y: y-size*.5, r: Math.max(21,size*.58) });
        hits.push({ id: 'item-' + index, x, y: y-size*.5, r: Math.max(21, size*.5), cursor: this.editing ? 'grab' : 'pointer' });
      }
    };
    for (const i of order) if (room.items[i].y <= 81) prop(i);
    const cx = w * .36, kx = w * .66;
    const size = unit * .355, ks = unit * .192;
    oval(c, cx, base, size * .385, size * .068, '#20143377');
    oval(c, kx, base, ks * .7, ks * .12, '#20143377');
    // The chief sits on a cushion. Leave the guest's character art intact.
    oval(c, cx, base-size*.028, size*.398, size*.091, dark);
    oval(c, cx, base-size*.031, size*.386, size*.078, '#c84574');
    oval(c, cx, base-size*.054, size*.382, size*.06, '#ff97a4');
    const bob = still ? 0 : Math.sin(t*2)*size*.007;
    drawChief(c, look, cx, base - size * .49 + bob, size, t);
    const foot = base - (this.react ? jump * ks * .23 : 0);
    drawKin(c, room.companion, kx, foot, ks, { seed: 15 + room.companion * 3, t, still, crown: room.companion === 1, asleep: this.resting });
    hits.push({ id: 'chief', x: cx, y: base-size*.5, r: size*.43 }, { id: 'friend', x: kx, y: foot-ks*.6, r: ks*.75 });
    for (const i of order) if (room.items[i].y > 81) prop(i);
    if (photo) return;
    if (this.react > 0 && !still) {
      c.save(); c.globalAlpha = Math.min(1, this.react * 3);
      const y = foot - ks * (1.42 + (1-this.react)*.57);
      for (let i = -1; i <= 1; i++) drawGlyph(c, this.joy ? 'fur' : 'wait', kx + ks * i * .29, y + Math.abs(i)*ks*.16, ks*.25, '#fff1a2', 3);
      c.restore();
    }
    if (this.shot) {
      const { round, ball } = this.shot;
      const target = flight(.78 * throwTime(round, still), round, still);
      const rr = Math.max(24, unit * .07), tx = target.x*w, ty = target.y*h;
      const ready = catchScore(ball.t,still) > 0;
      for (let i=1; i<10; i++) {
        const time = i * .07;
        if (time < ball.t) continue;
        const dot = flight(time * throwTime(round,still),round,still);
        oval(c,w*dot.x,h*dot.y,4,4,dark);
        oval(c,w*dot.x,h*dot.y,2.5,2.5,'#fff7d1');
      }
      oval(c,tx,ty,rr,rr,ready ? '#6dfa85d9' : '#28123377');
      c.lineWidth = 8; c.strokeStyle = dark; c.beginPath(); c.arc(tx,ty,rr,0,Math.PI*2); c.stroke();
      c.lineWidth = 4; c.strokeStyle = ready ? '#77ff7a' : '#fff'; c.stroke();
      if (ready) {
        oval(c,tx,ty-rr,15,15,dark);
        drawGlyph(c,'done',tx,ty-rr,21,'#77ff7a',4);
      }
      drawProp(c,8,w*ball.x,h*ball.y + rr*.62,rr * 1.25);
      hits.push({id:'ball', x:tx, y:ty, r:rr});
    }
  }

  async photo() {
    await Promise.all([loft.decode(), decor.decode()]);
    const canvas = document.createElement('canvas');
    canvas.width = 1536; canvas.height = 1024;
    this.paint(canvas.getContext('2d')!, 1536, 1024, 0, [], true);
    return canvas;
  }
}
