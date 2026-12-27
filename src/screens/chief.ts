/* Local play for visitors and signed-in Chiefs. Each account keeps its own dressing room.
 * Edits take effect immediately in the Nook, while slots are explicit, reusable snapshots. */
import './chief.css';
import type { Ctx, Screen } from './types';
import { h } from '../core/dom';
import { audio } from '../core/audio';
import { glyph, type GlyphName } from '../ui/glyphs';
import { wallet } from '../wallet/wallet';
import { ctx2d } from '../art/ink';
import { drawChief, scenes } from '../art/chief';
import { colorTray, sample, swatch } from './chief-colors';
import { printShop } from './chief-print';
import './chief-studio.css';
import {
  asSpecies, borrowLook, chiefName, choices, defaultChief, lookGroups, MAX_LOOKS,
  parts as lookParts, partTitles, readChief, readLocks, readLooks, saveChief, saveLocks, saveLooks,
  sessionOnly, shuffleChief, species, type ChiefLook, type LookGroup,
} from '../game/chief';

const featured = ['Red panda', 'Fox', 'Axolotl', 'Wolf', 'Cat', 'Luna moth', 'Dragon', 'Rabbit',
  'Jackalope', 'Lynx', 'Fruit bat', 'Highland cow', 'Quokka', 'Shark', 'Husky', 'Otter'];
const all = [...featured, ...[...species.keys()].filter(n => !featured.includes(n)).sort()];
const families = [...new Set([...species.values()].map(s => s.family))].sort();
const tabs: [string, GlyphName][] = [
  ['Species', 'kin'], ['Colors', 'decor'], ['Traits', 'king'], ['Closet', 'ward'], ['Mood', 'fur'], ['Looks', 'book'],
];
const sections: Record<string, [keyof typeof choices, string][]> = {
  Traits: [['ears', 'Ears'], ['tail', 'Tail'], ['horns', 'Horns'], ['wings', 'Wings']],
  Closet: [['dye', 'Fabric color'], ['outfit', 'Outfit'], ['hat', 'Headwear']],
  Mood: [['mood', 'Expression'], ['pose', 'Pose'], ['scene', 'Backdrop']],
};
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f-]/g, '');
const same = (a: ChiefLook, b: ChiefLook) => lookParts.every(key => a[key] === b[key]);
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
  let pinned = look;
  let locks = readLocks(id), group: LookGroup = 'Full look';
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
  const lock = button('Randomizer locks', 'lock', openLocks, 'ch-locks');
  lock.setAttribute('aria-haspopup', 'dialog');
  const random = button('Randomize', 'dice', shuffle, 'ch-random');
  const compare = button('Compare', 'mirror', openCompare, 'ch-compare');
  compare.setAttribute('aria-haspopup','dialog');
  const preview = h('section', { class: 'ch-preview', 'aria-label': 'Current look' },
    h('div', { class: 'ch-sky' }, h('div', { class: 'ch-stars' }, ...[0, 1, 2, 3, 4].map(() => glyph('star', 24))),
      canvas, h('div', { class: 'ch-time' }, undo, redo), lock, pause, compare),
    h('div', { class: 'ch-caption' },
      h('label', { class: 'ch-name' }, nickname, glyph('go', 18)), speciesName),note);
  const toolbar = h('div', { class: 'ch-toolbar' },
    random,
    button('Save look', 'fur', store, 'ch-save'),
    button('Export', 'out', openExport));
  const list = h('div', { class: 'ch-edit scrolls', 'aria-label': 'Look options', role: 'region' });
  const nav = h('nav', { class: 'ch-tabs', 'aria-label': 'Edit chief' },
    ...tabs.map(([label, icon]) => button(label, icon, () => {
      if (label === tab) return;
      tab = label; audio.click(); showSection();
    })));
  const colors = colorTray(()=>look, edit, showSection, list, parts);
  const dialog = h('dialog', { class: 'ch-export', 'aria-label': 'Export chief' });
  const shell = h('div', { class: 'ch-stage' },
    h('header', { class: 'ch-head' },
      h('h1', null, 'MY ', h('em', null, 'CHIEF')), flag,
      h('span',{class:'ch-keys'},'[ ] Tabs  ·  S Save  ·  C Compare  ·  E Export'),
      h('a', { href: '#/masquerade', class: 'ch-show' }, glyph('play', 17), 'Masquerade'),
      h('a', { href: '#/stickers' }, glyph('star', 18), 'Stickers'),
      h('a', { href: '#/nook' }, glyph('home', 18), 'Nook'),
      h('a', { href: '#/book' }, glyph('book', 18), 'Comics')),
    h('div', { class: 'ch-layout' },
      h('div', { class: 'ch-left' }, preview, toolbar),
      h('section', { class: 'ch-right', 'aria-label': 'Customize your Chief' }, nav, colors.nav, list)));
  el.append(shell, live, dialog);

  // The live portrait is the only animated canvas. Freeze it behind other
  // rooms and sheets, including the ferry, as well as in background tabs.
  const covered=()=>document.hidden || !!document.querySelector('dialog[open],.veil,.more-menu:not([hidden]),.howl:not([hidden])');
  function tick(now: number) {
    if (now - lastFrame >= 46) { picture(canvas, look, now / 1000); lastFrame = now; }
    frame = requestAnimationFrame(tick);
  }
  function play() {
    cancelAnimationFrame(frame);
    const label = paused ? 'Play animation' : 'Pause animation';
    pause.title = label; pause.setAttribute('aria-label', label); pause.replaceChildren(glyph(paused ? 'play' : 'pause', 18));
    if (covered()) return;
    picture(canvas, look);
    if (!paused) frame = requestAnimationFrame(tick);
  }
  const overlays=new MutationObserver(play);
  const watchMotion = () => { paused = motion.matches; play(); };
  const size = new ResizeObserver(() => {
    const side = Math.min(canvas.clientHeight, canvas.clientWidth);
    const pixels = side && Math.min(1180, Math.max(300, Math.round(side * 2)));
    if (pixels && canvas.width !== pixels) { canvas.width = canvas.height = pixels; picture(canvas, look); }
  });
  function storageFlag() {
    const temporary=sessionOnly(id);
    flag.textContent = temporary ? 'This session only' : id ? 'Saved on this device' : 'Guest · saved here';
    flag.classList.toggle('temporary',temporary);
  }
  function syncLocks() {
    storageFlag();
    lock.querySelector('span')!.textContent = locks.size ? String(locks.size) : 'Locks';
    lock.classList.toggle('active', !!locks.size);
    lock.setAttribute('aria-label', 'Randomizer locks · ' + locks.size + ' locked');
    random.disabled = locks.size === lookParts.length;
  }
  const samples=new WeakMap<HTMLCanvasElement,ChiefLook>();
  function sync() {
    nickname.value = look.name; speciesName.textContent = look.species;
    undo.disabled = !past.length; redo.disabled = !future.length;
    syncLocks();
    const color = scenes[look.scene];
    color.forEach((value, i) => preview.style.setProperty('--sky' + i, value));
    const eyes = look.rightEye==='Match' ? look.eyes+' eyes' : look.eyes+' left eye, '+look.rightEye+' right eye';
    const label = [chiefName(look),look.coat,look.marking+' '+look.pattern,eyes,look.tailDye+' '+look.tail,look.outfit,look.mood,look.pose].join(', ');
    canvas.setAttribute('aria-label', label);
    live.textContent = label;
    picture(canvas, look);
    for (const btn of list.querySelectorAll<HTMLButtonElement>('[data-part]')) {
      const part = btn.dataset.part as keyof ChiefLook, val = btn.value;
      btn.setAttribute('aria-pressed', String(look[part] === val));
      const pic = btn.querySelector('canvas');
      if (pic && part !== 'species') {
        const option = { ...look, [part]: val };
        const last=samples.get(pic);
        if (last && same(last,option)) continue;
        samples.set(pic,option);
        if (part==='pattern'||part==='pupil') sample(pic,option,part);
        else picture(pic,option);
      }
    }
    for (const heading of list.querySelectorAll<HTMLElement>('[data-reading]')) {
      heading.textContent = look[heading.dataset.reading as keyof ChiefLook];
    }
    colors.sync(tab==='Colors');
    list.querySelectorAll('[data-slot]').forEach((slot, i) => {
      const adjusted = borrowLook(look, saved[i], group);
      slot.setAttribute('aria-label', group === 'Full look' ? 'Wear ' + chiefName(saved[i]) : 'Use ' + group.toLowerCase() + ' from ' + chiefName(saved[i]));
      slot.setAttribute('aria-pressed', String(same(adjusted, look)));
      picture(slot.querySelector('canvas')!, adjusted);
    });
    for (const grid of list.querySelectorAll('.ch-grid, .ch-swatches')) tabStop(grid);
  }
  // One stop per group keeps subsequent controls reachable past hundreds of portraits.
  function tabStop(grid: Element) {
    const items = grid.querySelectorAll<HTMLButtonElement>(':scope > button');
    const current = grid.querySelector(':scope > button:focus') || grid.querySelector(':scope > button[aria-pressed=true]') || items[0];
    for (const item of items) item.tabIndex = item === current ? 0 : -1;
  }
  function navigate(e: KeyboardEvent) {
    if (dialog.open || document.querySelector('.veil, dialog[open]')) return;
    if (e.key==='Escape' && list.contains(e.target as Node)) {
      if (e.target instanceof HTMLInputElement && e.target.value) return;
      e.preventDefault(); nav.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus(); return;
    }
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) history(future, past); else history(past, future);
      return;
    }
    if (e.altKey || e.metaKey || e.ctrlKey || e.isComposing || e.defaultPrevented) return;
    // These shortcuts belong to the focused studio. Keep 1–6 available
    // for world travel, and never run an editor command while typing.
    const key=e.key.toLowerCase();
    if (key==='[' || key===']') {
      e.preventDefault();
      const index=tabs.findIndex(([name])=>name===tab);
      const next=nav.querySelectorAll('button')[(index+(key==='['?-1:1)+tabs.length)%tabs.length];
      next.focus(); next.click(); return;
    }
    if (!e.repeat && ['s','c','e'].includes(key)) {
      e.preventDefault();
      if (key==='s') store();
      else if (key==='c') openCompare();
      else openExport();
      return;
    }
    if (!(e.target instanceof HTMLButtonElement)) return;
    if (e.key==='ArrowDown' && e.target.parentElement===nav) {
      const first=tab==='Colors'?colors.nav.querySelector<HTMLButtonElement>('[aria-pressed=true]'):
        list.querySelector<HTMLElement>('input,select,button:not([tabindex="-1"])');
      if(first) { e.preventDefault(); first.focus(); }
      return;
    }
    const grid = e.target.parentElement;
    if (!grid?.matches('.ch-grid, .ch-swatches, .ch-tabs, .ch-colors, .ch-sides')) return;
    const items = [...grid.querySelectorAll<HTMLButtonElement>(':scope > button')];
    const index = items.indexOf(e.target), col = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const movement: Record<string, number> = {
      ArrowRight: index + 1, ArrowLeft: index - 1, ArrowDown: index + col, ArrowUp: index - col, Home: 0, End: items.length - 1,
    };
    if (!Object.hasOwn(movement, e.key)) return;
    e.preventDefault();
    const next = items[Math.max(0, Math.min(items.length - 1, movement[e.key]))];
    next.focus(); next.scrollIntoView({ block: 'nearest' });
    if (grid.matches('.ch-grid, .ch-swatches')) tabStop(grid);
  }
  el.addEventListener('keydown', navigate);
  undo.setAttribute('aria-keyshortcuts', 'Control+Z Meta+Z');
  redo.setAttribute('aria-keyshortcuts', 'Control+Shift+Z Meta+Shift+Z');
  toolbar.querySelector('[title="Save look"]')!.setAttribute('aria-keyshortcuts','S');
  toolbar.querySelector('[title=Export]')!.setAttribute('aria-keyshortcuts','E');
  compare.setAttribute('aria-keyshortcuts','C');
  function shuffle() {
    edit(shuffleChief(look, locks));
  }
  function openLocks() {
    const grid = h('div', { class: 'ch-lock-grid' });
    const all = button('Lock all', 'lock', () => { locks = new Set(lookParts); update(); });
    const clear = button('Clear', 'close', () => { locks.clear(); update(); });
    const spin = button('Randomize', 'dice', () => { shuffle(); dialog.close(); }, 'ch-random');
    function update() {
      grid.querySelectorAll('button').forEach((btn, i) => btn.setAttribute('aria-pressed', String(locks.has(lookParts[i]))));
      spin.disabled = all.disabled = locks.size === lookParts.length;
      clear.disabled = !locks.size;
      saveLocks(locks, id); syncLocks();
    }
    for (const part of lookParts) {
      grid.append(h('button', { type: 'button', 'aria-pressed': String(locks.has(part)), onclick: () => {
        if (locks.has(part)) locks.delete(part); else locks.add(part);
        audio.click(); update();
      } }, glyph('lock', 16), h('span', null, partTitles[part], h('b', null, look[part]))));
    }
    dialog.setAttribute('aria-label', 'Randomizer locks');
    dialog.replaceChildren(h('div', { class: 'ch-export-head' }, h('h2', null, 'RANDOMIZER LOCKS'),
      button('Done', 'done', () => dialog.close())), h('p', null, 'Keep these parts when you randomize. You can still edit them by hand.'),
    grid, h('div', { class: 'ch-lock-row' }, all, clear, spin));
    spin.disabled = all.disabled = locks.size === lookParts.length;
    clear.disabled = !locks.size;
    dialog.showModal(); dialog.scrollTop=0; play();
  }
  function apply(next: ChiefLook) {
    note.hidden=true;
    look = next; saveChief(look, id); audio.pop(); sync();
  }
  function history(from: ChiefLook[], to: ChiefLook[]) {
    const next = from.pop(); if (!next) return;
    const focus=document.activeElement;
    to.push(look); apply(next);
    if (focus===undo && undo.disabled) redo.focus({preventScroll:true});
    if (focus===redo && redo.disabled) undo.focus({preventScroll:true});
  }
  function edit(next: ChiefLook) {
    if (same(look, next)) return;
    if (past.length >= 60) past.shift();
    past.push(look); future.length = 0; apply(next);
  }

  // Only draw the next batch when requested. Species previews stay in their natural
  // colors, so the whole catalogue is usable even when the current look is highly styled.
  let query = '', family = '';
  const speciesPreviews = new IntersectionObserver(entries=>{
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting || !target.isConnected) continue;
      speciesPreviews.unobserve(target);
      const name=(target as HTMLButtonElement).value;
      picture(target.querySelector('canvas')!,{...asSpecies(defaultChief,name),hat:'None',pose:'Proud',outfit:'Fluff'});
    }
  },{root:list,rootMargin:'72px 0px'});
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
      speciesPreviews.disconnect();
      const find = fold(query.trim());
      const names = all.filter(n => (!family || species.get(n)?.family === family) && fold(n).includes(find));
      count.textContent = names.length + ' available';
      grid.replaceChildren(); foot.replaceChildren(); list.scrollTop = 0;
      const next = () => {
        const start = grid.childElementCount;
        for (const n of names.slice(start, start + 16)) {
          const tile=h('button', { type: 'button', class: 'ch-choice', value: n, 'data-part': 'species',
            'aria-pressed': String(look.species === n), onclick: () => edit(asSpecies(look, n)) },
            h('canvas',{width:176,height:176,'aria-hidden':'true'}), h('span', null, n));
          grid.append(tile);
          speciesPreviews.observe(tile);
        }
        if (start) grid.querySelectorAll('button')[start]?.focus();
        tabStop(grid);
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

  function parts(part: keyof typeof choices, title: string, values:readonly string[]=choices[part]) {
    const palette = ['coat','dye','eyes','rightEye','scene','marking','tailDye'].includes(part);
    const grid = h('div', { class: palette ? 'ch-swatches' : 'ch-grid', role: 'group', 'aria-label': title });
    for (const value of values) {
      const btn = h('button', { type: 'button', class: palette ? 'ch-swatch' : 'ch-choice',
        value, 'data-part': part, title: value, 'aria-label': title + ' · ' + value,
        onclick: () => edit({ ...look, [part]: value }) });
      if (palette) {
        btn.append(...swatch(part,value));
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
    const ok = saveLooks(saved, id); storageFlag();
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
    const picker = h('select', { 'aria-label': 'Use from saved looks', onchange: () => {
      group = picker.value as LookGroup;
      sync();
    } }, ...Object.keys(lookGroups).map(name => h('option', { value: name }, name)));
    picker.value = group;
    list.append(h('label', { class: 'ch-borrow' }, 'Apply from each look', picker));
    const grid = h('div', { class: 'ch-grid' });
    saved.forEach((s, i) => {
      const remove = button('Remove ' + chiefName(s), 'close', () => {
        if (!remove.classList.contains('ch-confirm')) {
          remove.classList.add('ch-confirm'); remove.textContent = 'Remove?'; remove.setAttribute('aria-label', 'Confirm removal'); return;
        }
        saved.splice(i, 1);
        const ok = saveLooks(saved, id); storageFlag();
        showSection(); say(ok ? 'Look removed' : 'Removed for this session');
        (list.querySelectorAll<HTMLButtonElement>('[data-slot]')[Math.min(i, saved.length - 1)] || nav.querySelector<HTMLButtonElement>('[aria-pressed=true]'))?.focus();
      }, 'ch-remove', true);
      remove.onblur = () => { remove.classList.remove('ch-confirm'); remove.replaceChildren(glyph('close', 18)); remove.setAttribute('aria-label', remove.title); };
      grid.append(h('div', { class: 'ch-slot' },
        h('button', { class: 'ch-choice', type: 'button', 'data-slot': i, 'aria-label': 'Wear ' + chiefName(s),
          onclick: () => edit(borrowLook(look, s, group)) }, portrait(s), h('span', null, chiefName(s))), remove));
    });
    list.append(grid);
  }
  function showSection() {
    note.hidden=true;
    speciesPreviews.disconnect();
    nav.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.title === tab)));
    list.replaceChildren(); list.scrollTop = 0;
    if (tab === 'Species') bestiary();
    else if (tab === 'Colors') colors.build();
    else if (tab === 'Looks') presets();
    else for (const [part, label] of sections[tab]) parts(part, label);
    sync();
  }

  function openCompare() {
    const portraitCard=(style:ChiefLook,title:string)=>{
      const canvas=h('canvas',{width:700,height:700,role:'img','aria-label':chiefName(style)});
      picture(canvas,style);
      const [a,b,c]=scenes[style.scene];
      return h('section',null,h('h3',null,title),
        h('div',{style:{background:'radial-gradient('+a+', '+b+', '+c+')'}},canvas),
        h('strong',null,chiefName(style)),
        h('small',null,style.coat+' · '+style.pattern));
    };
    const wear=button('Wear pinned','undo',()=>{edit(pinned);dialog.close();},'ch-wear');
    const pin=button('Pin current','mirror',()=>{pinned=look;dialog.close();say('Pinned for this visit');},'ch-pin ch-save');
    const equal=same(look,pinned);
    wear.disabled=pin.disabled=equal;
    dialog.setAttribute('aria-label','Compare looks');
    dialog.replaceChildren(h('div',{class:'ch-export-head'},h('h2',null,'Compare'),
      button('Close','close',()=>dialog.close(),'',true)),
      h('div',{class:'ch-pair'},portraitCard(pinned,'Pinned'),portraitCard(look,'Current')),
      h('p',null,equal?'This look is pinned. Change something and come back to compare.':
        'Pin a look to compare while you edit. It stays here until you leave My Chief.'),
      h('div',{class:'ch-mode'},wear,pin));
    dialog.showModal(); dialog.scrollTop=0; play();
  }

  function openExport() {
    printShop(dialog,look); play();
  }

  function switchChief() {
    if (wallet.active?.playerId === id) return;
    id = wallet.active?.playerId;
    look = readChief(id); saved = readLooks(id); locks = readLocks(id); group = 'Full look'; past.length = future.length = 0;
    pinned=look; colors.reset(); dialog.close(); dialog.replaceChildren(); note.hidden = true; showSection();
  }
  const off = wallet.onChange(switchChief);
  dialog.addEventListener('close', play);
  document.addEventListener('visibilitychange', play);
  motion.addEventListener('change', watchMotion);
  showSection();
  return {
    el, title: 'MY CHIEF', enter() {
      size.observe(canvas);
      overlays.observe(document.body,{childList:true});
      for (const drawer of document.querySelectorAll('.more-menu,.howl')) {
        overlays.observe(drawer,{attributes:true,attributeFilter:['hidden']});
      }
      play();
    },
    leave() {
      off(); overlays.disconnect(); speciesPreviews.disconnect(); size.disconnect(); clearTimeout(timer); cancelAnimationFrame(frame);
      motion.removeEventListener('change', watchMotion); document.removeEventListener('visibilitychange', play);
      dialog.removeEventListener('close', play); dialog.close();
    },
  };
}
