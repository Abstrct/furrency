/* Gust Ferret's Extremely Legal Delivery Service. An entirely local flight. */
import './delivery.css';
import { errand } from './errand';
import type { Ctx, Screen } from './types';
import { h } from '../core/dom';
import { audio } from '../core/audio';
import { playCovered, watchPlayFocus } from '../core/play-focus';
import { glyph } from '../ui/glyphs';
import { drawChief } from '../art/chief';
import { defaultChief, asSpecies } from '../game/chief';
import { ctx2d, letter, mix } from '../art/ink';
import { layer, mountStage, type Scene, type StageCtl } from '../art/stage';
import { Delivery, deliveryBest, FLIGHT, HOOP, recordDelivery, STORM, type Stop } from '../game/delivery';

type C = CanvasRenderingContext2D;
const ink = '#241536', white = '#fff7dc', yellow = '#ffdc3e', red = '#ed3858';
const paths = new Map<string, Path2D>();
function shape(c: C, d: string, color: string, width = 0, line = ink) {
  let path = paths.get(d);
  if (!path) { path = new Path2D(d); paths.set(d, path); }
  if (color) { c.fillStyle = color; c.fill(path); }
  if (width) { c.lineWidth = width; c.strokeStyle = line; c.stroke(path); }
}
function oval(c: C, x: number, y: number, w: number, h: number, color: string, width = 0, line = ink) {
  c.beginPath(); c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  if (color) { c.fillStyle = color; c.fill(); }
  if (width) { c.strokeStyle = line; c.lineWidth = width; c.stroke(); }
}
const place = (c: C, x: number, y: number, scale: number) => {
  c.save(); c.translate(x, y); c.scale(scale, scale); c.lineJoin = c.lineCap = 'round';
};
function parcel(c: C, x: number, y: number, s: number, tilt = 0) {
  place(c, x, y, s); c.rotate(tilt);
  shape(c, 'M-12 -9L8 -12L14 -6V10L-8 13L-13 8Z', '#ffa440', 2.3);
  shape(c, 'M-12 -9L8 -12L14 -6L-8 -3Z', '#fff393', 1.6);
  shape(c, 'M-9 -3L-8 13L-13 8L-12 -9Z', '#bc5033', 1.2);
  shape(c, 'M-4 -10L0 -11L6 -5V11L2 12V-4Z', red);
  shape(c, 'M-12 -2L-9 2L14 -1V3L-9 6L-13 2Z', red);
  c.restore();
}
// Cache the layers of Gust that do not flutter. At play size a single draw is enough.
function pilot() {
  const art = h('canvas', { width: 800, height: 640 });
  const c = ctx2d(art);
  place(c, 400, 350, 4);
  shape(c, 'M-31 -3L-45 -28L-66 -29L-60 11Z', '#fb4953', 3);
  shape(c, 'M-66 -30L-44 -29L-42 -24L-65 -24Z', white, 2);
  parcel(c, -45, -9, 1.12, -.19);
  // Cream ferret, dark mask, bright pink eyes and aviator glasses.
  drawChief(c, { ...asSpecies(defaultChief, 'Ferret'), eyes: 'Soda', outfit: 'Bandana',
    dye: 'Cherry', pose: 'Proud', tail: 'None', mood: 'Grin' }, 6, -25, 137);
  shape(c, 'M-89 -9L88 -3Q78 28 33 32L-50 27L-94 13L-74 9Z', yellow, 4);
  shape(c, 'M-82 5L86 -3L81 6L-74 12Z', white);
  shape(c, 'M-81 7L85 0L81 6L-73 14Z', red);
  shape(c, 'M-72 14L-30 21H43Q59 20 78 8Q57 34 23 29L-47 25Z', '#e57b2a');
  shape(c, 'M48 -9Q81 -16 89 2Q77 21 51 27Q62 11 48 -9Z', red, 4);
  shape(c, 'M57 -6Q72 -9 83 -3L80 1L60 -1Z', '#ffa690');
  shape(c, 'M-91 -9L-69 -10L-55 8L-74 9Z', red, 3);
  shape(c, 'M-83 -5L-72 -5L-66 3L-77 5Z', white);
  shape(c, 'M8 8Q26 8 29 16L-10 49L-82 43L-94 32L-50 34Z', yellow, 4);
  shape(c, 'M-89 34L-69 34L-60 43L-81 42Z', red, 2);
  shape(c, 'M-46 35L2 12L21 12L-25 36Z', '#fff3a3');
  shape(c, 'M-79 41L-10 43L25 15L-10 49Z', '#f97729');
  shape(c, 'M-34 30L-17 33L-30 40L-48 37Z', white, 1.8);
  shape(c, 'M-48 37L-29 37L-17 33', '', 1.6);
  oval(c, 33, 20, 5, 5, '#945335', 1.8); oval(c, 35, 18, 1.6, 1.6, white);
  c.restore();
  return art;
}
function courier(c: C, sprite: HTMLCanvasElement, x: number, y: number, s: number, tilt: number, t: number) {
  place(c, x, y, s); c.rotate(tilt);
  c.save(); c.rotate(.041 * Math.sin(t * 9));
  shape(c, 'M-31 -17Q-56 -3 -79 -20Q-98 -31 -110 -18L-104 -28L-119 -36Q-89 -45 -73 -33Q-54 -19 -31 -38Z', red, 3.5);
  shape(c, 'M-73 -25Q-95 -36 -105 -30Q-93 -41 -73 -32Z', '#ffafb0');
  c.restore();
  c.drawImage(sprite, -100, -87.5, 200, 160);
  const spin = Math.sin(t * 36 + .8);
  oval(c, 88, 2, 5, 38, '#ffffff54', 1.5, '#ffffff9c');
  oval(c, 88, 2, 3, 37 * Math.abs(spin), '#ffeea4', 1.2);
  oval(c, 88, 2, 8, 7, '#fba343', 3);
  c.restore();
}

function cloud(c: C, x: number, y: number, size: number, base: string, shade: string) {
  place(c, x, y, size);
  shape(c, 'M-123 17Q-106 -2 -79 1C-85 -21 -55 -35 -40 -23C-24 -84 47 -69 42 -17Q66 -33 75 -7Q99 -16 112 11L132 17Q0 36 -123 17', base);
  shape(c, 'M-124 17Q-63 10 -32 12Q-22 -2 6 4Q38 -7 50 9Q90 5 132 17Q0 36 -124 17', shade);
  c.restore();
}
function island(c: C, x: number, y: number, s: number, i: number, served = false) {
  const roof = [red, '#7754d7', '#007c98', '#ef7738'][i % 4];
  place(c, x, y, s);
  shape(c, 'M-58 4L-37 45L-31 39L-5 75L16 54L22 61L53 11L64 1Z', '#50377d', 3);
  shape(c, 'M-49 7L-35 30L-30 23L-15 53L-12 33L7 52L34 9Z', '#9267ac');
  shape(c, 'M-55 4Q-58 28 -26 14Q-15 34 0 21Q22 34 30 12Q53 24 60 6L70 1Q0 -20 -55 4Z', '#259675', 3);
  oval(c, 0, 0, 68, 11, '#abea75', 3);
  for (const k of [-44, 44]) {
    place(c, k, -7, k < 0 ? .95 : .7);
    shape(c, 'M-4 3V-22H4V3Z', '#a67456', 2.6);
    shape(c, 'M-18 -9L-10 -24L-14 -22L0 -55L14 -22L10 -24L18 -9Q0 -1 -18 -9Z', '#228387', 3);
    shape(c, 'M-15 -12L0 -47L-4 -18L-1 -19L-9 -10Z', '#56cf7c');
    c.restore();
  }
  shape(c, 'M-25 -2V-36L0 -62L25 -35V-2Z', '#fff4d2', 3);
  shape(c, 'M0 -52L22 -34V-4H11Z', '#ffbe8a');
  shape(c, 'M-33 -32L0 -70L34 -33L27 -27L0 -54L-28 -26Z', roof, 3);
  shape(c, 'M-8 -2V-24Q0 -34 8 -24V-2Z', served ? '#ffee63' : roof, 2.8);
  oval(c, 0, -38, 5, 5, served ? yellow : '#8efaff', 2);
  oval(c, -17, -17, 5, 6, '#ffea81', 2); oval(c, 17, -17, 5, 6, '#ffea81', 2);
  if (served) shape(c, 'M0 -81C-27 -94 -10 -109 0 -99C10 -109 27 -94 0 -81Z', red, 3);
  c.restore();
}
function sky(c: C, store: Map<string, HTMLCanvasElement>, w: number, h: number, elapsed: number, progress: number) {
  const u = Math.min(w, h), dusk = Math.max(0, (progress - .42) / .58);
  // A single cached gradient and a moving tint avoid regenerating the mountains each frame.
  layer(c, store, 'sky', w, h, g => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#4257bf'); grad.addColorStop(.31, '#43c3fe'); grad.addColorStop(.62, '#a1f8f5');
    grad.addColorStop(.86, '#ffdbac'); grad.addColorStop(1, '#ffc0c4');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    const sx = w * .79, sy = h * .26;
    g.save(); g.translate(sx, sy); g.scale(u, u); g.fillStyle = '#fffad117';
    for (let i = 0; i < 23; i++) { g.rotate(Math.PI * 2 / 23); shape(g, 'M0 0L-.13 6H.33Z', '#fffadb19'); }
    g.restore();
    for (const [r, col] of [[.21, '#fff2de27'], [.155, '#fffadc50'], [.113, '#fff7c3']] as const) oval(g, sx, sy, r * u, r * u, col);
    for (let i = -1; i * u * .39 < w + u; i++) {
      place(g, i * u * .39, h, u * (.0035 + (i % 3) * .00045));
      shape(g, 'M-89 0L-61 -48L-52 -42L-2 -103L22 -74L36 -88L99 0Z', '#a59acb');
      shape(g, 'M-2 -103L-6 -65L18 -35L4 -24L32 0H-61Z', '#d0b1d0');
      shape(g, 'M-2 -103L18 -78L3 -84L-4 -79L-7 -87L-28 -72Z', '#ffe5da');
      g.restore();
    }
  });
  if (dusk > 0) { c.fillStyle = 'rgba(125,33,134,' + dusk * .55 + ')'; c.fillRect(0, 0, w, h); }
  const whiteCloud = mix('#fffef0', '#ffc0aa', dusk), lavender = mix('#cadeff', '#c38bcb', dusk);
  for (let j = 0; j < 8; j++) {
    const x = w * ((j * .34 + 20 - elapsed * (.019 + (j % 3) * .015)) % 1.5 - .25);
    const y = (.18 + ((j * 39) % 66) * .01) * h;
    cloud(c, x, y, (.00065 + j % 3 * .00043) * u, whiteCloud, lavender);
  }
  for (let i = 0; i < 3; i++) {
    const x = w * ((i * .48 + 18.7 - elapsed * .065) % 1.44 - .22);
    c.save(); c.globalAlpha = .52; island(c, x, (.68 + (i % 3) * .085) * h, u * .0011, i); c.restore();
  }
  for (let j = 0; j <= 5; j++) cloud(c,
    ((j * .4 + 12 - elapsed * .11) % 2.4 - .6) * w, h * (.98 + Math.sin(j) * .058),
    Math.max(w * .0022, u * .0024), whiteCloud, lavender);
}

function stamp(c: C, x: number, y: number, r: number, express: boolean, t: number) {
  const color = express ? '#ff719b' : yellow;
  place(c, x, y, r / 50);
  oval(c, 0, 0, 28, 50, '#fffda426', 17, ink);
  oval(c, 0, 0, 28, 50, '', 11, express ? red : '#f08a11');
  oval(c, -1, -1, 27, 49, '', 8, color);
  shape(c, 'M-27 -16Q-24 -39 -9 -47M16 37L21 30', '', 4, white);
  shape(c, 'M23 -50L26 -41L34 -38L26 -36L23 -27L20 -36L12 -38L20 -41Z', white);
  c.rotate(.12 * Math.sin(t * 5));
  shape(c, 'M-17 -12H17V12H-17Z', white, 3.5);
  shape(c, 'M-16 -11L0 2L16 -11Z', color, 3);
  oval(c, 0, 2, 4, 4, red, 1.8);
  c.restore();
  if (express) letter(c, '×2', x, y - r * .57, Math.max(16, r * .45), white, { outline: 2, shadow: 'none' });
}
function storm(c: C, x: number, y: number, s: number) {
  place(c, x, y, s / 42);
  shape(c, 'M-32 20C-63 19 -61 -14 -38 -14Q-29 -48 1 -31Q32 -43 40 -11C63 -7 58 19 38 20Z', '#6b5496', 5);
  shape(c, 'M-48 4Q-32 11 -15 3Q-2 14 8 4Q31 14 48 1Q49 16 31 17H-34Q-46 16 -48 4', '#443160');
  shape(c, 'M-21 -16L-7 -8L-12 -3L-20 -6ZM21 -16L7 -8L12 -3L20 -6Z', '#ff804b', 2.7);
  shape(c, 'M0 6L14 5L7 19H17L-8 45L-4 26H-15Z', '#ff6755', 4);
  c.restore();
}

type Mode = 'ready' | 'flight' | 'paused' | 'result';
export function delivery(ctx: Ctx): Screen {
  const task = errand(ctx,'delivery');
  const canvas = h('canvas', { class: 'stage', tabIndex: 0, 'aria-label': 'Fly through the mail hoops. Tap, drag, or use up and down. P to pause.' });
  const score = h('b'), time = h('b'), combo = h('b'), mail = h('b');
  const pause = h('button', { class: 'ibtn', type: 'button', 'aria-label': 'Pause', onclick: freeze }, glyph('pause', 22));
  const hud = h('div', { class: 'dl-hud', hidden: true },
    ...[['Score', score], ['Mail', mail], ['Combo', combo], ['Time', time]].map(([label, value]) => h('span', null, label, value)), pause);
  const menu = h('div', { class: 'dl-menu' });
  const tip = h('div', { class:'dl-tip', role:'status', hidden:true });
  const el = h('div', { class: 'screen delivery' }, canvas, hud, tip, menu);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const cache = new Map<string, HTMLCanvasElement>(), sprite = pilot();
  const keys = new Set<string>();
  let game = new Delivery(), mode: Mode = 'ready', stage: StageCtl | undefined, newBest = false;
  let wake = 0, lastW = 0, lastH = 0;
  const value = (box: HTMLElement, next: string) => { if (box.textContent !== next) box.textContent = next; };
  const hit = (drop: Stop) => {
    if (drop.result === 'zap') { audio.thud(); stage?.shake(7, 200); }
    if (drop.points && drop.points > 0) {
      task?.advance();
      if (drop.priority) audio.coin();
      else audio.bell(610 + (game.streak % 8) * 58, .14, .19);
    }
  };
  const scene: Scene = {
    draw(c, w, h, t, dt) {
      const reduced = motion.matches;
      if (mode !== 'flight') {
        if (w === lastW && h === lastH && (reduced || wake > t)) return;
        lastW = w; lastH = h; wake = t + .041;
        const narrow = w < 460 || (w < 660 && h > 505);
        sky(c, cache, w, h, t * .43, mode === 'result' ? 1 : 0);
        const unit = Math.min(w, h);
        island(c, w * (narrow ? .88 : .84), h * (narrow ? .32 : .78), unit * .0022, 1, true);
        const hero = Math.min(w * (narrow ? .0034 : .00242), h * (narrow ? .00212 : .0043));
        const x = w * (narrow ? .52 : .73), y = h * (narrow ? .219 : .49);
        courier(c, sprite, x, y + Math.sin(t * 2) * hero * 2, hero, -.13 + Math.sin(t * 1.75) * .03, t);
        parcel(c, x - hero * 90, y + hero * 64, hero * .9, .3 + Math.sin(t * 2) * .07);
        if (!narrow) parcel(c, x - hero * 58, y + hero * 86, hero * .62, -.28);
        return;
      }
      const dir = Number(keys.has('ArrowDown') || keys.has('s')) - Number(keys.has('ArrowUp') || keys.has('w'));
      game.tick(dt, dir, hit);
      if (game.over) { newBest = recordDelivery(game.score); enterMenu('result'); return; }
      value(score, String(game.score)); value(mail, String(game.delivered)); value(combo, '×' + game.multiplier);
      value(time, String(Math.ceil(FLIGHT - game.time)));
      const guide = game.guidance;
      value(tip, guide);
      if (tip.hidden === !!guide) tip.hidden = !guide;
      const now = game.time, travel = w * .297, x = .235 * w, height = h * .515;
      const py = (v: number) => h * .217 + height * v;
      const y = py(game.y), unit = Math.min(w * .00124, h * .00146, 1.5);
      sky(c, cache, w, h, reduced ? 0 : now, now / FLIGHT);
      const active = game.route[game.next];
      if (active) {
        if (guide) {
          const line = py(active.y), span = height * HOOP;
          c.save();
          c.fillStyle = '#fff29f38';
          c.fillRect(0,line-span,w,2*span);
          c.lineWidth = 2; c.strokeStyle = '#39143e99'; c.setLineDash([10,7]);
          c.beginPath(); c.moveTo(0,line); c.lineTo(w,line); c.stroke();
          c.restore();
        }
        c.save(); c.setLineDash([6, 10]); c.strokeStyle = '#1d14537a';
        c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (active.due - now) * travel, py(active.y)); c.stroke(); c.restore();
      }
      for (let i = Math.max(0, game.next - 3); i < Math.min(game.next + 4, game.route.length); i++) {
        const stop = game.route[i], age = now - stop.due, sx = x - age * travel, sy = py(stop.y);
        const cottage = sx + travel * .55, floor = .929 * h, post = Math.min(w * .00114, h * .00192, 1.6);
        if (sx > w + 120 || cottage < -100) continue;
        const landed = age > .55 && !!stop.points && stop.points > 0;
        island(c, cottage, floor, post, i, landed);
        if (!stop.result) {
          if (stop.storm !== null) storm(c, sx, py(stop.storm), height * STORM);
          stamp(c, sx, sy, height * HOOP, stop.priority, t);
        } else if (age < .65 && stop.points && stop.points > 0) {
          const a = Math.min(1, age / .55);
          parcel(c, x, sy + (floor - 45 * post - sy) * a * a, post * 1.1 + .21, a * 4);
          if (!reduced) {
            c.save(); c.globalAlpha = Math.max(0, 1 - a);
            oval(c, x, sy, (1 + a) * 42 * unit, (1 + a) * 42 * unit, '', 6 * unit, white); c.restore();
          }
        }
      }
      const tilt = reduced ? 0 : Math.max(-.46, Math.min(.46, (game.target - game.y) * 1.82));
      courier(c, sprite, x, y, unit, tilt, t);
      if (game.next) {
        const last = game.route[game.next - 1], age = now - last.due;
        if (age < .73) {
          const label = last.result === 'zap' ? 'ZAP! ' + last.points : last.result === 'miss' ? 'MISSED!' :
            (last.result === 'perfect' ? 'PERFECT! +' : 'MAIL! +') + last.points;
          c.save(); c.globalAlpha = Math.min(1, (.73 - age) * 6);
          const up = py(last.y) + (last.y < .34 ? .154 : -.124) * h;
          letter(c, label, Math.max(.25 * w, 83), up, Math.max(18, 29 * unit), last.points! > 0 ? yellow : white, { outline: 2.4, rot: -.06 });
          c.restore();
        }
      }
    },
  };
  function begin() {
    if (mode === 'result') game = new Delivery();
    keys.clear(); mode = 'flight'; menu.hidden = true; hud.hidden = false;
    canvas.focus({ preventScroll: true }); audio.pop();
  }
  function freeze() { if (mode === 'flight') enterMenu('paused'); }
  function enterMenu(state: Mode) {
    mode = state; keys.clear(); lastW = 0; wake = 0;
    const done = state === 'result', ready = state === 'ready';
    tip.hidden = hud.hidden = true; menu.hidden = false;
    const go = h('button', { type: 'button', class: 'cbtn yellow big', onclick: begin }, glyph('play', 25),
      done ? 'FLY AGAIN' : ready ? 'TAKE OFF' : 'RESUME');
    const label = ready ? 'Extremely Legal' : done ? (newBest ? 'New best!' : 'Route complete!') : 'Paused';
    menu.replaceChildren(h('a', { class: 'dl-back', href: '#/arcade' }, glyph('back', 19), 'Arcade'),
      h('div', { class: 'dl-best' }, glyph('king', 21), 'Best ' + deliveryBest()),
      h('section', null, h('div', { class: 'dl-title' },
        h('b', null, 'Gust Ferret’s'), h('h1', null, label),
        h('strong', null, done ? game.score + ' points' : 'Delivery Service')),
      h('div', { class: 'dl-info' },
        done ? h('p', { role: 'status' }, game.delivered + ' of ' + game.route.length + ' parcels delivered. ' + game.perfect + ' perfect drops. Best streak of ' + game.longest + '.')
          : h('p', null, task?'Ferret’s lost letter is in the mailbag! Fly through one hoop to deliver it.':'Fly through mail hoops to drop parcels. Aim for the center and dodge storm clouds.'),
        h('small', null, done ? 'Arcade points stay on this device.' : 'Tap or drag to steer  ·  ↑ ↓ or W S'),
        go)));
    if (!ready && !playCovered()) go.focus({ preventScroll: true });
  }
  function steer(e: PointerEvent) {
    if (mode !== 'flight' || !e.isPrimary || (e.type === 'pointerdown' && playCovered())) return;
    const r = canvas.getBoundingClientRect();
    if (e.type === 'pointerdown') canvas.setPointerCapture(e.pointerId);
    game.steer(((e.clientY - r.top) / r.height - .217) / .515);
  }
  canvas.onpointerdown = steer;
  canvas.onpointermove = e => { if (e.buttons) steer(e); };
  function keyboard(e: KeyboardEvent) {
    if (e.defaultPrevented || playCovered() || e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (e.type === 'keyup') { keys.delete(key); return; }
    if (mode !== 'flight') {
      if (key === 'Escape') ctx.go('#/arcade');
      if (!e.repeat && (key === 'p' || (key === ' ' && e.target === canvas))) { e.preventDefault(); begin(); }
      return;
    }
    if (key === 'Escape' || key === 'p' || (key === ' ' && e.target === canvas)) {
      e.preventDefault(); if (!e.repeat) freeze(); return;
    }
    if (!['ArrowUp', 'ArrowDown', 'w', 's'].includes(key)) return;
    e.preventDefault();
    if (!keys.has(key)) game.aim(game.y + (key === 'ArrowUp' || key === 'w' ? -.055 : .055));
    keys.add(key);
  }
  const stopWatching = watchPlayFocus(freeze);
  document.addEventListener('keydown', keyboard); document.addEventListener('keyup', keyboard);
  enterMenu('ready');
  return {
    el:task?.wrap(el)??el, title: 'EXTREMELY LEGAL DELIVERY SERVICE', enter() { stage = mountStage(canvas, scene, 'delivery'); },
    leave() {
      stage?.dispose(); stopWatching(); task?.leave();
      document.removeEventListener('keydown', keyboard); document.removeEventListener('keyup', keyboard);
    },
  };
}
