/* A local photo booth. The captions are curated, and posing for a sticker never
 * changes the saved Chief. Each die-cut PNG starts from the same vector puppet. */
import './stickers.css';
import type { Ctx, Screen } from './types';
import { h } from '../core/dom';
import { audio } from '../core/audio';
import { glyph, drawGlyph, type GlyphName } from '../ui/glyphs';
import { wallet } from '../wallet/wallet';
import { ctx2d } from '../art/ink';
import { drawChief } from '../art/chief';
import { readChief, type ChiefLook } from '../game/chief';

type Frame = [ChiefLook['mood'], ChiefLook['pose'], GlyphName, string, string, string];
const pack: Frame[] = [
  ['Smile', 'Wave', 'star', '#ffe248', 'HIGH PAW!', 'OH, HEY!'],
  ['Joy', 'Paws up', 'pounce', '#ff9954', 'YESSS!', 'WE DID IT!'],
  ['Wink', 'Tilt', 'fur', '#ff86b7', 'GOT YOU!', 'ON MY WAY'],
  ['Grumpy', 'Proud', 'glow', '#ff7779', 'NOPE!', 'NOT TODAY'],
  ['Dream', 'Tilt', 'nap', '#83e8ff', 'Z Z Z…', 'FIVE MORE'],
  ['Blep', 'Shy', 'dig', '#b3ff84', 'BLEP!', 'MY BAD'],
  ['Amazed', 'Shy', 'warn', '#ffce61', 'WAIT, WHAT?', 'OH NO!'],
  ['Smile', 'Shy', 'fur', '#ff93ba', 'BEST BUDS', 'BIG HUG'],
  ['Grin', 'Proud', 'king', '#ffe248', 'NAILED IT!', 'TOO EASY'],
  ['Wink', 'Wave', 'play', '#5bedff', 'LET’S GO!', 'BACK SOON'],
  ['Grin', 'Paws up', 'howl', '#cdacff', 'AWOOO!', 'MORE SNACKS'],
  ['Amazed', 'Tilt', 'shard', '#7ce6fa', 'SHINY!', 'MINE?'],
];
const canvas = (size: number) => h('canvas', { width: size, height: size });
const line = '#201637';

function sticker(target: HTMLCanvasElement, base: ChiefLook, index: number, words: string) {
  const [mood, pose, icon, color] = pack[index];
  const n = target.width;
  const art = canvas(n), ink = ctx2d(art);
  ink.scale(n / 512, n / 512);
  ink.lineJoin = ink.lineCap = 'round';
  const look = { ...base, mood, pose };
  if (index === 7) look.pupil = 'Hearts';
  if (index === 11) look.pupil = 'Spark';
  drawChief(ink, look, 256, words ? 227 : 256, words ? 445 : 470);
  // Draw oversized filled marks with ink edges, including the little echoes.
  for (const [x, y, size, turn] of [[403, 90, 92, .24], [95, 120, 64, -.3], [55, 179, 34, -.6]]) {
    ink.save(); ink.translate(x, y); ink.rotate(turn);
    drawGlyph(ink, icon, 0, 0, size, line, 5);
    drawGlyph(ink, icon, 0, 0, size, color, 2.6);
    ink.restore();
  }
  if (words) {
    ink.save(); ink.translate(255, 418); ink.rotate(-.064);
    ink.textAlign = 'center'; ink.textBaseline = 'middle'; ink.font = '99px Comic, Signs, sans-serif';
    ink.lineWidth = 24; ink.strokeStyle = line; ink.strokeText(words, 2, 9, 421); ink.strokeText(words, 0, 0, 421);
    ink.fillStyle = '#dd365a'; ink.fillText(words, 0, 6, 421);
    ink.fillStyle = color; ink.fillText(words, 0, 0, 421); ink.restore();
  }
  const out = ctx2d(target);
  out.clearRect(0, 0, n, n);
  // Expand the alpha silhouette, then paint the white vinyl edge underneath.
  out.save();
  for (let a = 0; a < 16; a++) {
    const theta = a * Math.PI / 8;
    out.drawImage(art, Math.cos(theta) * n * .019, Math.sin(theta) * n * .019);
  }
  out.globalCompositeOperation = 'source-in'; out.fillStyle = 'white'; out.fillRect(0, 0, n, n);
  out.restore(); out.drawImage(art, 0, 0);
  art.width = art.height = 1;
}

function sheet(look: ChiefLook, caption: (index: number) => string, repeat: number | null) {
  // A4 at 300 pixels per inch. Reuse a single stamp surface to limit mobile memory.
  const page = canvas(2480); page.height = 3508;
  const c = ctx2d(page);
  c.fillStyle = '#fff'; c.fillRect(0, 0, page.width, page.height);
  const stamp = canvas(736);
  for (let i = 0; i < pack.length; i++) {
    if (repeat === null || !i) sticker(stamp, look, repeat ?? i, caption(repeat ?? i));
    c.drawImage(stamp, 112 + (i % 3) * 760, 210 + Math.floor(i / 3) * 782);
  }
  stamp.width = stamp.height = 1;
  c.fillStyle = line; c.font = '68px Signs, sans-serif';
  c.fillText('FURRENCY', 136, 176);
  c.textAlign = 'right'; c.font = '900 39px Nunito, sans-serif';
  c.fillText(look.name.toUpperCase() + '   /   STICKER CLUB', 2344, 173);
  c.lineWidth = 2; c.strokeStyle = '#b6b1c7'; c.setLineDash([12, 12]);
  c.beginPath();
  for (let i = 0; i < 5; i++) { c.moveTo(100, 199 + i * 782); c.lineTo(2380, 199 + i * 782); }
  for (let i = 0; i < 4; i++) { c.moveTo(100 + i * 760, 199); c.lineTo(100 + i * 760, 3327); }
  c.stroke();
  return page;
}

export function stickers(_ctx: Ctx): Screen {
  let id = wallet.active?.playerId, look = readChief(id);
  let selected = 0, alternate = false, words = true, repeat = false;
  const caption = (i: number) => words ? pack[i][alternate ? 5 : 4] : '';
  const el = h('section', { class: 'screen sticker-room' });
  const preview = canvas(960), status = h('span', { class: 'sr', role: 'status' });
  preview.setAttribute('role', 'img');
  const tabs = h('div', { class: 'st-tiles', role: 'group', 'aria-label': 'Sticker expressions' });
  const samples = pack.map(([mood, pose], i) => {
    const sample = canvas(216);
    const b = h('button', { type: 'button', class: 'st-tile', onclick: () => {
      if (selected === i) return;
      selected = i; audio.click(); refresh();
    }, 'aria-label': mood + ' · ' + pose }, sample);
    tabs.append(b);
    return sample;
  });
  tabs.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const cols = getComputedStyle(tabs).gridTemplateColumns.split(' ').length;
    const target: Record<string, number> = {
      ArrowRight: selected + 1, ArrowLeft: selected - 1, ArrowDown: selected + cols,
      ArrowUp: selected - cols, Home: 0, End: pack.length - 1,
    };
    if (!Object.hasOwn(target, e.key)) return;
    e.preventDefault();
    const tile = samples[Math.max(0, Math.min(pack.length - 1, target[e.key]))].parentElement!;
    tile.focus(); tile.click();
  });
  let start: PointerEvent | null = null;
  preview.onpointerdown = e => {
    if (e.isPrimary) { start = e; preview.setPointerCapture(e.pointerId); }
  };
  preview.onpointercancel = () => { start = null; };
  preview.onpointerup = e => {
    if (!start || e.pointerId !== start.pointerId) return;
    const x = e.clientX - start.clientX, y = e.clientY - start.clientY;
    start = null;
    if (Math.abs(x) < 42 || Math.abs(y) > Math.abs(x) * .7) return;
    const tile = samples[(selected + pack.length - Math.sign(x)) % pack.length].parentElement!;
    tile.click(); tile.scrollIntoView({ block: 'nearest' });
  };
  const button = (text: string, icon: GlyphName, click: () => void, cls = '') =>
    h('button', { type: 'button', class: 'st-button ' + cls, onclick: click }, glyph(icon, 18), text);
  const first = button('Classic', 'star', () => { alternate = false; words = true; refresh(true); });
  const other = button('Remix', 'snatch', () => { alternate = true; words = true; refresh(true); });
  const quiet = button('No words', 'hide', () => { words = false; refresh(true); });
  const single = button('Save PNG', 'out', () => download(preview, 'sticker'), 'st-yellow');
  const sheetButton = button('Print sheet', 'book', openSheet);
  const dialog = h('dialog', { class: 'st-sheet', 'aria-label': 'Sticker sheet' });
  const title = h('strong');
  const note = h('small', { class: 'st-note' }, 'Transparent PNG · 960 × 960');
  el.append(h('div', { class: 'st-stage' },
    h('header', null,
      h('h1', null, 'Sticker ', h('em', null, 'Studio')),
      h('a', { href: '#/chief' }, glyph('shirt', 19), 'Edit Chief'),
      h('a', { href: '#/nook' }, glyph('nook', 19), 'Nook')),
    h('div', { class: 'st-body' },
      h('section', { class: 'st-left', 'aria-label': 'Selected sticker' },
        h('div', { class: 'st-photo' }, preview), h('div', { class: 'st-actions' }, single, sheetButton), note),
      h('section', { class: 'st-tray' },
        h('h2', null, title, h('small', null, '12 stickers')),
        h('div', { class: 'st-modes', role: 'group', 'aria-label': 'Comic captions' }, first, other, quiet),
        h('div', { class: 'st-scroll scrolls' }, tabs)))),
    status, dialog);

  function refresh(all = false) {
    title.textContent = look.name + '’s pack';
    first.setAttribute('aria-pressed', String(words && !alternate));
    other.setAttribute('aria-pressed', String(words && alternate));
    quiet.setAttribute('aria-pressed', String(!words));
    samples.forEach((sample, i) => {
      const b = sample.parentElement!;
      b.tabIndex = i === selected ? 0 : -1;
      b.setAttribute('aria-pressed', String(i === selected));
      b.setAttribute('aria-label', caption(i) || pack[i][0] + ' · ' + pack[i][1]);
      if (all) sticker(sample, look, i, caption(i));
    });
    sticker(preview, look, selected, caption(selected));
    const label = [look.name, pack[selected][0], pack[selected][1], caption(selected)].join(' ');
    preview.setAttribute('aria-label', label); status.textContent = label;
  }

  function download(target: HTMLCanvasElement, kind: string) {
    const filename = 'furrency-' + look.name.toLowerCase() + '-' + kind + '.png';
    target.toBlob(blob => {
      if (!blob) { note.textContent = 'PNG unavailable on this device'; return; }
      const url = URL.createObjectURL(blob);
      h('a', { download: filename, href: url }).click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    }, 'image/png');
  }
  function openSheet() {
    const mix = button('Whole pack', 'pack', () => { repeat = false; paint(); });
    const one = button('12 copies', 'copy', () => { repeat = true; paint(); });
    const close = button('Close', 'close', () => dialog.close());
    let paper: HTMLCanvasElement;
    function paint() {
      mix.setAttribute('aria-pressed', String(!repeat)); one.setAttribute('aria-pressed', String(repeat));
      if (paper) paper.width = paper.height = 1;
      const next = sheet(look, caption, repeat ? selected : null);
      next.setAttribute('aria-label', repeat ? '12 copies of this sticker' : 'All stickers');
      if (paper) paper.replaceWith(next);
      paper = next;
    }
    paint();
    dialog.replaceChildren(h('div', { class: 'st-modes' }, mix, one, close), paper!,
      h('small', null, 'A4 · 2480 × 3508 · Fit to page when printing'),
      h('div', { class: 'st-actions' },
        button('Print', 'book', () => window.print(), 'st-yellow'),
        button('Save sheet', 'out', () => download(paper, 'sheet'))));
    dialog.showModal();
  }
  dialog.onclose = () => { dialog.replaceChildren(); };
  const off = wallet.onChange(() => {
    if (wallet.active?.playerId === id) return;
    id = wallet.active?.playerId; look = readChief(id); dialog.close(); refresh(true);
  });
  refresh(true);
  void document.fonts.load('99px Comic').then(() => { if (el.isConnected) refresh(true); });
  return { el, title: 'Sticker Studio', leave() { off(); dialog.close(); } };
}
