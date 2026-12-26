/* Local play for visitors and signed-in Chiefs. Each account keeps its own dressing room.
 * Edits take effect immediately in the Nook, while slots are explicit, reusable snapshots. */
import './chief.css';
import type { Ctx, Screen } from './types';
import { h } from '../core/dom';
import { audio } from '../core/audio';
import { glyph, type GlyphName } from '../ui/glyphs';
import { wallet } from '../wallet/wallet';
import { ctx2d } from '../art/ink';
import { drawChief, drawChiefCard, scenes } from '../art/chief';
import {
  asSpecies, chiefName, choices, coats, defaultChief, dyes, MAX_LOOKS, randomChief, readChief,
  readLooks, saveChief, saveLooks, sessionOnly, species, type ChiefLook,
} from '../game/chief';

const featured = ['Red panda', 'Fox', 'Axolotl', 'Wolf', 'Cat', 'Luna moth', 'Dragon', 'Rabbit',
  'Jackalope', 'Lynx', 'Fruit bat', 'Highland cow', 'Quokka', 'Shark', 'Husky', 'Otter'];
const all = [...featured, ...[...species.keys()].filter(n => !featured.includes(n)).sort()];
const families = [...new Set([...species.values()].map(s => s.family))].sort();
const tabs: [string, GlyphName][] = [
  ['Species', 'kin'], ['Coat', 'star'], ['Traits', 'king'], ['Closet', 'ward'], ['Mood', 'fur'], ['Looks', 'book'],
];
const sections: Record<string, [keyof typeof choices, string][]> = {
  Coat: [['coat', 'Fur color'], ['pattern', 'Markings'], ['eyes', 'Eye color'], ['pupil', 'Pupils']],
  Traits: [['ears', 'Ears'], ['tail', 'Tail'], ['horns', 'Horns'], ['wings', 'Wings']],
  Closet: [['dye', 'Fabric color'], ['outfit', 'Outfit'], ['hat', 'Headwear']],
  Mood: [['mood', 'Expression'], ['pose', 'Pose'], ['scene', 'Backdrop']],
};
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f-]/g, '');
const same = (a: ChiefLook, b: ChiefLook) => JSON.stringify(a) === JSON.stringify(b);
const button = (label: string, icon: GlyphName, action: () => void, cls = '', compact = false) =>
  h('button', { class: 'ch-button ' + cls, type: 'button', title: label, 'aria-label': label, onclick: action },
    glyph(icon, 20), !compact && h('span', null, label));

function picture(canvas: HTMLCanvasElement, look: ChiefLook, t = 0) {
  const context = ctx2d(canvas);
  context.clearRect(0, 0, canvas.width, canvas.height);
  drawChief(context, look, canvas.width / 2, canvas.height / 2, canvas.width, t);
}
function portrait(look: ChiefLook) {
  const canvas = h('canvas', { width: 176, height: 176, 'aria-hidden': 'true' });
  picture(canvas, look);
  return canvas;
}

export function chief(_ctx: Ctx): Screen {
  let id = wallet.active?.playerId;
  let look = readChief(id), saved = readLooks(id), tab = 'Species';
  const past: ChiefLook[] = [], future: ChiefLook[] = [];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = motion.matches, frame = 0, lastFrame = 0;
  const el = h('section', { class: 'screen chief-studio' });
  const live = h('span', { class: 'sr', role: 'status' });
  const note = h('div', { class: 'ch-note', role: 'status', hidden: true });
  let timer = 0;
  function say(text: string) {
    note.textContent = text; note.hidden = false;
    clearTimeout(timer); timer = window.setTimeout(() => { note.hidden = true; }, 3000);
  }
  const canvas = h('canvas', { class: 'ch-portrait', width: 540, height: 540, role: 'img' });
  const nickname = h('select', { 'aria-label': 'Chief nickname', onchange: () => edit({ ...look, name: nickname.value as ChiefLook['name'] }) },
    ...choices.name.map(value => h('option', { value }, value)));
  const speciesName = h('strong');
  const flag = h('small');
  const undo = button('Undo', 'undo', () => history(past, future), '', true);
  const redo = button('Redo', 'undo', () => history(future, past), 'ch-redo', true);
  const pause = button('Pause animation', 'pause', () => { paused = !paused; play(); }, 'ch-pause', true);
  const preview = h('section', { class: 'ch-preview', 'aria-label': 'Current look' },
    h('div', { class: 'ch-sky' }, h('div', { class: 'ch-stars' }, ...[0, 1, 2, 3, 4].map(() => glyph('star', 24))),
      canvas, h('div', { class: 'ch-time' }, undo, redo), pause, note),
    h('div', { class: 'ch-caption' },
      h('label', { class: 'ch-name' }, nickname, glyph('go', 18)), speciesName));
  const toolbar = h('div', { class: 'ch-toolbar' },
    button('Randomize', 'dice', () => edit(randomChief()), 'ch-random'),
    button('Save look', 'fur', store, 'ch-save'),
    button('Export', 'out', openExport));
  const list = h('div', { class: 'ch-edit scrolls', 'aria-label': 'Look options' });
  const nav = h('nav', { class: 'ch-tabs', 'aria-label': 'Edit chief' },
    ...tabs.map(([label, icon]) => button(label, icon, () => {
      if (label === tab) return;
      tab = label; audio.click(); showSection();
    })));
  const dialog = h('dialog', { class: 'ch-export', 'aria-label': 'Export chief' });
  const shell = h('div', { class: 'ch-stage' },
    h('header', { class: 'ch-head' },
      h('h1', null, 'MY ', h('em', null, 'CHIEF')), flag,
      h('a', { href: '#/stickers' }, glyph('star', 18), 'Stickers'),
      h('a', { href: '#/nook' }, glyph('home', 18), 'Nook'),
      h('a', { href: '#/book' }, glyph('book', 18), 'Comics')),
    h('div', { class: 'ch-layout' },
      h('div', { class: 'ch-left' }, preview, toolbar),
      h('section', { class: 'ch-right', 'aria-label': 'Customize your Chief' }, nav, list)));
  el.append(shell, live, dialog);

  function tick(now: number) {
    if (now - lastFrame >= 46) { picture(canvas, look, now / 1000); lastFrame = now; }
    frame = requestAnimationFrame(tick);
  }
  function play() {
    cancelAnimationFrame(frame);
    const label = paused ? 'Play animation' : 'Pause animation';
    pause.title = label; pause.setAttribute('aria-label', label); pause.replaceChildren(glyph(paused ? 'play' : 'pause', 18));
    picture(canvas, look);
    if (!paused && !document.hidden && !dialog.open) frame = requestAnimationFrame(tick);
  }
  const watchMotion = () => { paused = motion.matches; play(); };
  const size = new ResizeObserver(() => {
    const pixels = Math.min(1180, Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 2)));
    if (pixels && canvas.width !== pixels) { canvas.width = canvas.height = pixels; picture(canvas, look); }
  });
  function sync() {
    nickname.value = look.name; speciesName.textContent = look.species;
    flag.textContent = sessionOnly(id) ? 'This session only' : id ? 'Saved on this device' : 'Guest · saved here';
    undo.disabled = !past.length; redo.disabled = !future.length;
    const color = scenes[look.scene];
    color.forEach((value, i) => preview.style.setProperty('--sky' + i, value));
    const label = [chiefName(look), look.coat, look.pattern, look.eyes + ' eyes', look.outfit, look.mood, look.pose].join(', ');
    canvas.setAttribute('aria-label', label);
    live.textContent = label;
    picture(canvas, look);
    for (const btn of list.querySelectorAll<HTMLButtonElement>('[data-part]')) {
      const part = btn.dataset.part as keyof ChiefLook, val = btn.value;
      btn.setAttribute('aria-pressed', String(look[part] === val));
      const pic = btn.querySelector('canvas');
      if (pic && part !== 'species') picture(pic, { ...look, [part]: val });
    }
    for (const heading of list.querySelectorAll<HTMLElement>('[data-reading]')) {
      heading.textContent = look[heading.dataset.reading as keyof ChiefLook];
    }
    list.querySelectorAll('[data-slot]').forEach((slot, i) => slot.setAttribute('aria-pressed', String(same(saved[i], look))));
  }
  function apply(next: ChiefLook) {
    look = next; saveChief(look, id); audio.pop(); sync();
  }
  function history(from: ChiefLook[], to: ChiefLook[]) {
    const next = from.pop(); if (!next) return;
    to.push(look); apply(next);
  }
  function edit(next: ChiefLook) {
    if (same(look, next)) return;
    if (past.length >= 60) past.shift();
    past.push(look); future.length = 0; apply(next);
  }

  // Only draw the next batch when requested. Species previews stay in their natural
  // colors, so the whole catalogue is usable even when the current look is highly styled.
  let query = '', family = '';
  function bestiary() {
    const search = h('input', { type: 'search', placeholder: 'Find a species', value: query,
      'aria-label': 'Find a species', autocomplete: 'off', maxLength: 50, oninput: () => { query = search.value; results(); } });
    const filter = h('select', { 'aria-label': 'Species family', onchange: () => { family = filter.value; results(); } },
      h('option', { value: '' }, 'All groups'), ...families.map(n => h('option', { value: n }, n)));
    filter.value = family;
    const count = h('span', { role: 'status' });
    const grid = h('div', { class: 'ch-grid ch-species' });
    const foot = h('div', { class: 'ch-more' });
    function results() {
      const find = fold(query.trim());
      const names = all.filter(n => (!family || species.get(n)?.family === family) && fold(n).includes(find));
      count.textContent = names.length + ' available';
      grid.replaceChildren(); foot.replaceChildren(); list.scrollTop = 0;
      const next = () => {
        const start = grid.childElementCount;
        for (const n of names.slice(start, start + 16)) {
          const self = asSpecies(defaultChief, n);
          grid.append(h('button', { type: 'button', class: 'ch-choice', value: n, 'data-part': 'species',
            'aria-pressed': String(look.species === n), onclick: () => edit(asSpecies(look, n)) },
            portrait({ ...self, hat: 'None', pose: 'Proud', outfit: 'Fluff' }), h('span', null, n)));
        }
        if (start) grid.querySelectorAll('button')[start]?.focus({ preventScroll: true });
        if (grid.childElementCount >= names.length) foot.replaceChildren();
      };
      if (names.length) {
        foot.append(button('More species', 'call', next));
        next();
      } else foot.append(h('p', null, 'No matches.'), button('Show all', 'snatch', () => {
        family = filter.value = ''; query = search.value = ''; results(); search.focus();
      }));
    }
    list.append(h('div', { class: 'ch-filter' }, h('label', null, glyph('hunt', 20), search), filter),
      h('h2', null, 'Species', count), grid, foot);
    results();
  }

  function parts(part: keyof typeof choices, title: string) {
    const palette = part === 'coat' || part === 'dye' || part === 'eyes' || part === 'scene';
    const values = choices[part];
    const grid = h('div', { class: palette ? 'ch-swatches' : 'ch-grid', role: 'group', 'aria-label': title });
    for (const value of values) {
      const btn = h('button', { type: 'button', class: palette ? 'ch-swatch' : 'ch-choice',
        value, 'data-part': part, title: value, 'aria-label': title + ' · ' + value,
        onclick: () => edit({ ...look, [part]: value }) });
      if (palette) {
        const paint = part === 'coat' ? coats[value as ChiefLook['coat']]
          : part === 'scene' ? scenes[value as ChiefLook['scene']] : null;
        const color = paint ? 'linear-gradient(140deg, ' + paint.join(', ') + ')' : dyes[value as ChiefLook['dye']];
        btn.append(h('i', { style: { background: color } }, glyph('done', 18)));
      } else {
        btn.append(h('canvas', { width: 164, height: 164, 'aria-hidden': 'true' }), h('span', null, value));
      }
      grid.append(btn);
    }
    list.append(h('h2', null, title, h('span', { 'data-reading': part })), grid);
  }

  function store() {
    if (saved.some(s => same(s, look))) { say('Already in Looks'); return; }
    if (saved.length >= MAX_LOOKS) { tab = 'Looks'; showSection(); say('Remove a look to make room'); return; }
    saved.unshift(look);
    const ok = saveLooks(saved, id);
    if (tab === 'Looks') showSection();
    say(ok ? 'Saved to Looks' : 'Look saved for this session'); audio.pop();
  }
  function presets() {
    list.append(h('h2', null, 'Saved looks', h('span', null, saved.length + ' / ' + MAX_LOOKS)));
    if (!saved.length) {
      list.append(h('div', { class: 'ch-empty' }, glyph('fur', 36),
        h('h3', null, 'Keep a favorite'), h('p', null, 'Choose Save look to keep this outfit, pose and species on this device.')));
      return;
    }
    const grid = h('div', { class: 'ch-grid' });
    saved.forEach((s, i) => {
      const remove = button('Remove ' + chiefName(s), 'close', () => {
        if (!remove.classList.contains('ch-confirm')) {
          remove.classList.add('ch-confirm'); remove.textContent = 'Remove?'; remove.setAttribute('aria-label', 'Confirm removal'); return;
        }
        saved.splice(i, 1);
        const ok = saveLooks(saved, id);
        showSection(); say(ok ? 'Look removed' : 'Removed for this session');
        (list.querySelectorAll<HTMLButtonElement>('[data-slot]')[Math.min(i, saved.length - 1)] || nav.querySelector<HTMLButtonElement>('[aria-pressed=true]'))?.focus();
      }, 'ch-remove', true);
      remove.onblur = () => { remove.classList.remove('ch-confirm'); remove.replaceChildren(glyph('close', 18)); remove.setAttribute('aria-label', remove.title); };
      grid.append(h('div', { class: 'ch-slot' },
        h('button', { class: 'ch-choice', type: 'button', 'data-slot': i, 'aria-label': 'Wear ' + chiefName(s),
          onclick: () => edit(s) }, portrait(s), h('span', null, chiefName(s))), remove));
    });
    list.append(grid);
  }
  function showSection() {
    nav.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.title === tab)));
    list.replaceChildren(); list.scrollTop = 0;
    if (tab === 'Species') bestiary();
    else if (tab === 'Looks') presets();
    else for (const [part, label] of sections[tab]) parts(part, label);
    sync();
  }

  function openExport() {
    let transparent = false;
    const art = h('canvas', { role: 'img', 'aria-label': chiefName(look) });
    const card = button('Profile card', 'book', () => paint(false));
    const cutout = button('Transparent', 'kin', () => paint(true));
    const download = button('Download PNG', 'out', () => {
      art.toBlob(blob => {
        if (!blob) { status.textContent = 'Could not create the PNG.'; return; }
        const url = URL.createObjectURL(blob);
        const link = h('a', { href: url, download: 'furrency-' + look.name.toLowerCase() + (transparent ? '-avatar' : '-card') + '.png' });
        link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      }, 'image/png');
    }, 'ch-save');
    const status = h('small', { role: 'status' });
    function paint(clear: boolean) {
      transparent = clear;
      card.setAttribute('aria-pressed', String(!clear)); cutout.setAttribute('aria-pressed', String(clear));
      art.width = clear ? 1024 : 900; art.height = clear ? 1024 : 1080;
      art.classList.toggle('transparent', clear);
      if (clear) picture(art, look); else drawChiefCard(ctx2d(art), look);
      status.textContent = art.width + ' × ' + art.height + ' px';
    }
    dialog.replaceChildren(h('div', { class: 'ch-export-head' }, h('h2', null, 'EXPORT'),
      button('Close', 'close', () => dialog.close(), '', true)), h('div', { class: 'ch-mode' }, card, cutout), art, status, download,
      h('a', { class: 'ch-stickers', href: '#/stickers', onclick: () => dialog.close() }, glyph('star', 16), 'Make stickers'));
    dialog.showModal(); play(); paint(false);
    void document.fonts.ready.then(() => { if (dialog.open && art.isConnected && !transparent) paint(false); });
  }

  function switchChief() {
    if (wallet.active?.playerId === id) return;
    id = wallet.active?.playerId;
    look = readChief(id); saved = readLooks(id); past.length = future.length = 0;
    dialog.close(); note.hidden = true; showSection();
  }
  const off = wallet.onChange(switchChief);
  dialog.addEventListener('close', play);
  document.addEventListener('visibilitychange', play);
  motion.addEventListener('change', watchMotion);
  showSection();
  return {
    el, title: 'MY CHIEF', enter() { size.observe(canvas); play(); },
    leave() {
      off(); size.disconnect(); clearTimeout(timer); cancelAnimationFrame(frame);
      motion.removeEventListener('change', watchMotion); document.removeEventListener('visibilitychange', play);
      dialog.removeEventListener('close', play); dialog.close();
    },
  };
}
