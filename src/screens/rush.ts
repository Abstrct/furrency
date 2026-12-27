import './rush.css';
import { errand } from './errand';
import { h } from '../core/dom';
import { glyph } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { audio } from '../core/audio';
import { playCovered, watchPlayFocus } from '../core/play-focus';
import { mountStage, type StageCtl, type Scene } from '../art/stage';
import { Fx } from '../art/fx';
import { drawKin } from '../art/totem';
import { INK, letter, paint, shape, spikes } from '../art/ink';
import { DURATION, LANES, Rush } from '../game/rush';
import type { Ctx, Screen } from './types';

const KEY = 'furrency.rush.best';
const face = (r: number) => [[0, -r], [r * .75, -r * .2], [0, r], [-r * .75, -r * .2]] as const;
function prize(c: CanvasRenderingContext2D, x: number, y: number, r: number, gold: boolean) {
  const diamond = face(r);
  const [a,b,d,e] = diamond;
  c.save(); c.translate(x, y);
  c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 6;
  c.beginPath(); for (const v of diamond) c.lineTo(v[0], v[1]);
  c.closePath(); c.stroke();
  for (const [v, w, color] of [[a,b, gold ? '#fff690' : '#ffb5fa'], [b,d, gold ? '#f88b00' : '#b21baf'],
    [d,e, gold ? '#ffd621' : '#ff3cbe'], [e,a, '#fffaf0']] as const) {
    c.fillStyle = color; c.beginPath(); c.moveTo(0, 0); c.lineTo(v[0], v[1]); c.lineTo(w[0], w[1]); c.fill();
  }
  c.restore();
}

export function rush(ctx: Ctx): Screen {
  const task = errand(ctx,'rush');
  const canvas = h('canvas', { class: 'stage', 'aria-label': 'Catch the gems on the gold line. Tap a lane or use left and right.' });
  const score = h('b'), remaining = h('b'), mult = h('b');
  const pause = h('button', { type: 'button', class: 'ibtn', 'aria-label': 'Pause', onclick: () => freeze() }, glyph('pause', 21));
  const hud = h('div', { class: 'rush-hud', hidden: true },
    h('span', null, 'SCORE', score), h('span', null, 'COMBO', mult), h('span', null, 'TIME', remaining), pause);
  const overlay = h('div', { class: 'rush-menu' });
  const meter = h('div', { class:'rush-chain', hidden:true }, ...Array.from({length:4},()=>h('i')));
  const chain = h('span', {class:'rush-chain-label', hidden:true});
  const board = h('div', { class: 'rush-board' }, canvas, hud, meter, chain, overlay);
  const el = h('div', { class: 'screen rush' }, board);
  let game = new Rush(), fx = new Fx();
  let stage: StageCtl | null = null, best = 0, fox = 2;
  try {
    const n = Number(localStorage.getItem(KEY));
    if (Number.isSafeInteger(n) && n > 0 && n < 10000) best = n;
  } catch { /* memory only */ }
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function comboMeter() {
    const full = game.multiplier === 4;
    const bonus = game.streak > 0 && game.streak % 4 === 0;
    const lit = full ? 4 : game.streak % 4;
    [...meter.children].forEach((dot,i) => dot.classList.toggle('lit', i < lit));
    meter.classList.toggle('max',full);
    chain.hidden = game.streak < 2;
    chain.textContent = (full ? 'MAX · ' : bonus ? '×' + game.multiplier + ' · ' : '') + game.streak + ' in a row';
    chain.classList.toggle('max',full);
    if (bonus && !motion.matches) chain.animate([{scale:'.83'},{scale:'1.12'},{scale:'1'}],300);
  }
  const scene: Scene = {
    draw(c, w, hh, t, dt) {
      const floor = hh - Math.min(88, hh * .19);
      const lane = w / LANES;
      const at = (i: number) => (i + .5) * lane;
      const size = Math.min(lane * .78, hh * .14, 92);
      const radius = Math.min(lane * .29, hh * .043, 27);
      game.tick(dt, (hit, pts, wave) => {
        const x = at(game.lane);
        if (hit === 'catch') {
          task?.advance();
          audio.bell(620 + Math.min(game.streak, 14) * 55, .11, .28);
          if (wave.gold || game.streak === 12) audio.coin();
          if (!motion.matches) fx.sparks(x, floor, game.streak % 4 === 0 ? 20 : 8, '#ffe64f', 190);
        } else if (hit === 'ouch') {
          audio.thud(); if (!motion.matches) stage?.shake(7, 200);
        }
        comboMeter();
        if (hit !== 'miss' && !motion.matches) fx.word(pts > 0 ? '+' + pts : 'OW!', x, floor - size, '#fff', radius * 1.3, pts > 0 ? '#5b32ca' : '#db1e53');
      });
      if (game.over) { finish(); return; }
      if (score.textContent !== String(game.score)) score.textContent = String(game.score);
      const seconds = String(Math.ceil(DURATION - game.time));
      if (remaining.textContent !== seconds) remaining.textContent = seconds;
      const combo = '×' + game.multiplier;
      if (mult.textContent !== combo) mult.textContent = combo;
      c.fillStyle = '#141233'; c.fillRect(0,0,w,hh);
      for (let i = 0; i < LANES; i++) {
        c.fillStyle = game.lane === i ? ['','#45358a','#5b3da4','#952f80','#835022'][game.multiplier] : i % 2 ? '#24214b' : '#1d1943';
        c.fillRect(i*lane+1, 0, lane-2, hh);
        letter(c, '◆', at(i), hh - 18, 16, game.lane === i ? '#ffdf3d' : '#8981c4', { shadow: 'none' });
      }
      c.fillStyle = '#ffda3e'; c.fillRect(0, floor-2, w, 4);
      for (const v of game.waves) {
        const y = 44 + (floor - 44) * (game.time - v.born) / (v.due - v.born);
        for (const n of v.thorns) {
          paint(c, shape(spikes(at(n), y, radius*.64, radius*1.12, 8, motion.matches ? 0 : t), true, 0), '#f4494e', { lw: 3 });
          letter(c, '×', at(n), y, radius*1.25, '#fff', { shadow: 'none', outline: 2 });
        }
        prize(c, at(v.lane), y, radius * (v.gold ? 1.17 : 1), v.gold);
      }
      fox += (game.lane - fox) * (motion.matches ? 1 : 1 - Math.exp(-dt * 32));
      drawKin(c, 3, at(fox), floor + size * .64, size, { t, seed: 4, still:motion.matches, crown:game.multiplier===4 });
      fx.draw(c, dt);
    },
  };
  function start() {
    if (game.over) { game = new Rush(); fx = new Fx(); fox = 2; }
    overlay.hidden = true; hud.hidden = meter.hidden = canvas.hidden = false;
    comboMeter();
    stage = mountStage(canvas, scene, 'rush');
    pause.focus({ preventScroll: true });
    audio.pop();
  }
  function freeze() {
    if (!stage) return;
    stage.dispose(); stage = null; menu('pause');
  }
  function finish() {
    stage?.dispose(); stage = null;
    const record = game.score > best;
    if (record) {
      best = game.score;
      try { localStorage.setItem(KEY, String(best)); } catch { /* memory only */ }
      audio.howl(.05);
    } else audio.pop();
    menu(record ? 'record' : 'done');
  }
  function menu(mode: 'start' | 'pause' | 'done' | 'record') {
    overlay.hidden = false; hud.hidden = meter.hidden = chain.hidden = canvas.hidden = true;
    const done = mode === 'done' || mode === 'record';
    const go = h('button', { type: 'button', class: 'cbtn yellow big', onclick: start }, glyph('play', 23), done ? 'PLAY AGAIN' : mode === 'pause' ? 'RESUME' : 'START');
    overlay.replaceChildren(h('section', null,
      h('div', { class: 'rush-kicker' }, glyph(task?'shard':'arcade', 24), task?'LANTERN NIGHT':'SOLO ARCADE'),
      kinIcon(3, 126, { crown:game.perfect }), h('h1', null, game.perfect ? 'PERFECT RUN!' : mode === 'record' ? 'NEW BEST!' : done ? 'TIME’S UP!' : mode === 'pause' ? 'PAUSED' : 'SHARD RUSH'),
      done ? h('p', { role: 'status' }, h('b', null, game.score + ' POINTS'), ' · ' + game.caught + ' caught · ' + game.longest + ' in a row')
        : h('p', null, task?'Catch four gems to mend Fox’s seal. Dodge thorns. Misses won’t erase your catches.':'Catch gems with Comet Fox for 30 seconds. Dodge the red thorns. Every four catches in a row boosts your combo.'),
      done ? null : h('p', { class: 'rush-in' }, 'Tap a lane, drag or use ← →'),
      go, h('small', null, 'Best ' + best + ' · Arcade points stay on this device.'),
      h('a', { href: '#/arcade' }, glyph('back', 17), 'Arcade')));
    if (mode !== 'start' && !playCovered()) go.focus({ preventScroll: true });
  }
  function steer(e: PointerEvent) {
    if (!stage || !e.isPrimary) return;
    const r = canvas.getBoundingClientRect();
    game.steer(Math.floor((e.clientX - r.left) * LANES / r.width));
  }
  canvas.onpointerdown = steer;
  canvas.onpointermove = (e) => { if (e.buttons) steer(e); };
  function keys(e: KeyboardEvent) {
    if (e.defaultPrevented || playCovered() || e.metaKey || e.ctrlKey || e.altKey || (e.repeat && e.key==='Escape')) return;
    if (e.key === 'Escape' && !stage) { ctx.go('#/arcade'); return; }
    if (!stage) return;
    if (e.key === 'Escape' || e.key === 'p') freeze();
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault(); game.steer(game.lane + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  }
  // Pause even when the browser throttles the game before the next frame.
  const stopWatching = watchPlayFocus(freeze);
  document.addEventListener('keydown', keys);
  menu('start');
  return { el:task?.wrap(el)??el, title: 'SHARD RUSH', leave() {
    task?.leave();
    stage?.dispose(); stopWatching();
    document.removeEventListener('keydown', keys);
  } };
}
