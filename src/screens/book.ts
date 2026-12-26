import './book.css';
import { h, toast } from '../core/dom';
import type { Ctx, Screen } from './types';
import { glyph } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { audio } from '../core/audio';
import { wallet } from '../wallet/wallet';
import { beastName } from '../lore';
import { onBookChange, readBook } from '../game/book';
import { shelfIndex, type Section } from '../game/book-shelf';
import { readChief } from '../game/chief';
import { readHome, watchHome } from '../game/home';
import { decor } from '../art/keepsakes';
import { drawComic, issuesFor, PAGE_W, PANELS, panelScript, printFonts, type Issue } from '../art/comic';

function shareAvailable() {
  try { return !!navigator.canShare?.({ files: [new File([''], 'comic.png', { type: 'image/png' })] }); }
  catch { return false; }
}

const PAGE_SIZE = 12;
const number = (n: number) => String(n).padStart(2, '0');
const arrow = (back: boolean, word: string, action: () => void) =>
  h('button', { type: 'button', class: 'book-arrow', 'aria-label': (back ? 'Previous ' : 'Next ') + word, onclick: action }, glyph(back ? 'back' : 'go'));

export function book(ctx: Ctx): Screen {
  const active = () => wallet.active?.playerId ?? null;
  let id = active(), look = readChief(id), issues: Issue[] = [], matches: Issue[] = [];
  let current: Issue, find: ReturnType<typeof shelfIndex<Issue>>;
  let requested = ctx.param, frame = 0, ready = false, left = false;
  let section: Section = 'all', first = 0, revision = 0, png: Blob | null = null;
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const page = h('button', { class: 'book-page', type: 'button', onclick: () => zoom(0), disabled: true }, canvas);
  const title = h('span', { class: 'sr', 'aria-live': 'polite' });
  const openShelf = h('button', { class: 'book-open', type: 'button', 'aria-controls': 'book-shelf', 'aria-expanded': 'false',
    onclick: () => browse(!el.classList.contains('browse')) }, glyph('book', 18), 'SHELF');
  const nav = h('header', { class: 'book-nav' },
    h('a', { href: '#/nook' }, glyph('back', 17), 'NOOK'), h('h1', null, 'COMICS'),
    h('a', { href: '#/chief', class: 'book-chief' }, glyph('kin', 18), 'CHIEF'), openShelf);
  const progress = h('span', { class: 'book-counter' });
  const control = h('div', { class: 'book-step' }, arrow(true, 'comic', () => turn(-1)), progress, arrow(false, 'comic', () => turn(1)));
  const save = h('button', { class: 'cbtn small yellow', type: 'button', disabled: true, 'aria-label': 'Save PNG', onclick: download }, 'SAVE', h('span', null, 'PNG'));
  const share = h('button', { class: 'cbtn small pink', type: 'button', disabled: true, hidden: !shareAvailable(), onclick: shareFile, 'aria-label': 'Share PNG' }, glyph('out', 17), h('span', null, 'SHARE'));
  const read = h('button', { class: 'cbtn small cyan', type: 'button', disabled: true, onclick: () => zoom(0), 'aria-label': 'Read panel by panel' }, glyph('expand', 17), 'READ');
  const actions = h('div', { class: 'book-actions' }, control, read, save, share);
  const list = h('div', { class: 'book-list', role: 'group', 'aria-label': 'Choose a comic' });
  const count = h('span', { role: 'status' });
  const message = h('p', { class: 'book-message', role: 'status', hidden: true });
  const search = h('input', { type: 'search', class: 'book-search', placeholder: 'Title, pal or raid number', maxLength: 64,
    'aria-label': 'Find a comic by title, pal or raid number', autocomplete: 'off', enterKeyHint: 'search', oninput: () => filter() });
  const tabs = h('div', { class: 'book-tabs', role: 'group', 'aria-label': 'Comic collections' });
  for (const [name, key] of [['All','all'], ['Pals','pals'], ['Raids','raids']] as const) {
    tabs.append(h('button', { type: 'button', 'data-section': key, onclick: () => {
      section = key; search.value = ''; filter();
    } }, key === 'all' ? null : glyph(key === 'pals' ? 'ribbon' : 'prowl', 17), name));
  }
  const prevSet = arrow(true, '12 comics', () => showSet(first - PAGE_SIZE));
  const nextSet = arrow(false, '12 comics', () => showSet(first + PAGE_SIZE));
  const range = h('span');
  const pager = h('div', { class: 'book-step book-pager' }, prevSet, range, nextSet);
  const ribbon = h('b');
  const hint = h('p', { class: 'book-hint' }, 'Play catch, open a gift or help a pal in your Nook for a new comic.');
  const shelf = h('aside', { class: 'book-shelf', id: 'book-shelf', 'aria-label': 'My shelf' },
    h('h2', null, glyph('book', 19), 'MY SHELF', count), tabs, search, list, pager, hint,
    h('a', { class: 'book-favors', href: '#/nook' }, glyph('ribbon', 24), h('span', null, 'Nook favors', ribbon), glyph('go', 17)));
  const pane = h('section', { class: 'book-pane', 'aria-label': 'Comic page' }, title, message, page, actions);

  // Native modal keeps keyboard focus and touch scrolling inside the reader.
  const detail = h('canvas', { 'aria-hidden': 'true' });
  const dialogue = h('p', { 'aria-live': 'polite' });
  const panelNo = h('b');
  const back = arrow(true, 'panel', () => zoom(frame - 1));
  const next = arrow(false, 'panel', () => zoom(frame + 1));
  const close = h('button', { class: 'book-arrow', type: 'button', 'aria-label': 'Close reader', onclick: () => modal.close() }, glyph('close', 20));
  const modal = h('dialog', { class: 'book-zoom', 'aria-label': 'Comic reader' },
    h('div', { class: 'book-zoom-top' }, panelNo, close), detail, dialogue,
    h('div', { class: 'book-zoom-step' }, back, h('button', { class: 'cbtn small yellow', type: 'button', onclick: () => modal.close() }, 'FULL PAGE'), next));
  const el = h('div', { class: 'screen scrolls book-reader' }, h('div', { class: 'book-spread' }, nav, pane, shelf), modal);

  function zoom(to: number) {
    if (!ready) return;
    frame = (to + PANELS.length) % PANELS.length;
    const [x, y, w, ht] = PANELS[frame], k = canvas.width / PAGE_W;
    detail.width = Math.round(w * k); detail.height = Math.round(ht * k);
    detail.getContext('2d')?.drawImage(canvas, x * k, y * k, w * k, ht * k, 0, 0, detail.width, detail.height);
    panelNo.textContent = current.title + '  ·  ' + (frame + 1) + ' / ' + PANELS.length;
    dialogue.textContent = panelScript(current, look)[frame];
    if (!modal.open) { modal.showModal(); next.focus(); }
    modal.scrollTop = 0;
  }

  // Prepare just this issue in advance. Share and download both run in
  // the original tap, even on browsers that expire user activation quickly.
  const filename = () => 'furrency-' + current.key + '.png';
  async function shareFile() {
    if (!png) return;
    try {
      await navigator.share({ title: 'Furrency • ' + current.title, files: [new File([png], filename(), { type: 'image/png' })] });
    } catch (e) {
      if (!(e instanceof Error && e.name === 'AbortError')) toast('Try Save PNG instead.', 'warn');
    }
  }
  function download() {
    if (!ready) return;
    try {
      const url = png ? URL.createObjectURL(png) : canvas.toDataURL('image/png');
      if (url === 'data:,') throw new Error('Empty page');
      const link = h('a', { download: filename(), href: url });
      document.body.append(link); link.click(); link.remove();
      if (png) window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch { toast('Couldn’t make a PNG. Try again.', 'warn'); }
  }

  function browse(open: boolean) {
    el.classList.toggle('browse', open);
    openShelf.setAttribute('aria-expanded', String(open));
    openShelf.replaceChildren(glyph(open ? 'back' : 'book', 18), open ? 'PAGE' : 'SHELF');
    el.scrollTop = 0;
    if (open) reveal();
    else openShelf.focus({ preventScroll: true });
  }

  function turn(by: number) {
    const pages = matches.includes(current) ? matches : issues;
    choose(pages[(pages.indexOf(current) + by + pages.length) % pages.length]);
  }

  function choose(issue: Issue) {
    if (current !== issue) audio.pop();
    current = issue; requested = current.key;
    history.replaceState(history.state, '', '#/book/' + requested);
    const pos = matches.indexOf(issue);
    if (pos >= 0 && (pos < first || pos >= first + PAGE_SIZE)) showSet(pos);
    else reveal();
    if (el.classList.contains('browse')) browse(false);
    paint();
    el.scrollTop = 0;
  }

  function filter(keep = false) {
    matches = find(section, search.value);
    shelf.dataset.collection = section;
    hint.hidden = section === 'raids' || !!search.value || issues.length > 3;
    count.textContent = matches.length === issues.length ? String(issues.length) : matches.length + ' / ' + issues.length;
    for (const tab of tabs.querySelectorAll('button')) tab.setAttribute('aria-pressed', String(tab.dataset.section === section));
    const pos = keep ? matches.indexOf(current) : 0;
    showSet(Math.max(pos, 0));
    counter();
  }

  function counter() {
    const pages = matches.includes(current) ? matches : issues;
    progress.textContent = number(pages.indexOf(current) + 1) + ' / ' + number(pages.length);
    for (const arrow of control.querySelectorAll('button')) arrow.disabled = pages.length < 2;
  }

  // Only the visible dozen get portrait canvases. Browse through batches
  // without turning the page or losing your place in the search box.
  function showSet(start: number) {
    first = start - start % PAGE_SIZE;
    list.replaceChildren(...matches.slice(first, first + PAGE_SIZE).map(s => {
      const note = s.memory ? '#' + s.memory.height.toLocaleString('en-US') + (s.memory.kind === 'raid' ? s.memory.seized ? ' · +' + s.memory.seized : ' · EMPTY' : '') :
        s.key.startsWith('favor-') ? beastName(s.kin) : s.stamp;
      const stripe = s.memory ? 'var(--cyan)' : s.key === 'meet' || s.key.startsWith('favor-') ? 'var(--yellow)' : '#ff91b1';
      return h('button', { class: 'book-spine', type: 'button', style: { '--spine': stripe }, onclick: () => choose(s) },
        h('span', { class: 'book-sticker' }, kinIcon(s.lead || s.kin, 56, { still: true, crown: (s.lead || s.kin) === 1 })),
        h('span', null, h('small', null, note), h('strong', null, s.title)), glyph('go', 16));
    }));
    if (!matches.length) {
      const empty = !search.value.trim() && section === 'raids';
      list.append(h('div', { class: 'book-empty' },
        h('p', null, empty ? 'Your first winning raid gets a comic here.' : 'No matching comics.'),
        empty ? h('a', { href: '#/hunt' }, 'Scout a rival', glyph('go', 16)) :
          h('button', { type: 'button', onclick: () => { search.value = ''; section = 'all'; filter(true); search.focus(); } }, 'Clear search')));
    }
    list.scrollTop = 0;
    pager.hidden = matches.length <= PAGE_SIZE;
    prevSet.disabled = first === 0; nextSet.disabled = first + PAGE_SIZE >= matches.length;
    range.textContent = (first + 1) + '–' + Math.min(first + PAGE_SIZE, matches.length);
    reveal();
  }

  function reveal() {
    list.querySelectorAll('.book-spine').forEach((b, i) => b.setAttribute('aria-pressed', String(matches[first + i] === current)));
    const selected = list.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (selected && list.scrollHeight > list.clientHeight) selected.scrollIntoView({ block: 'nearest' });
  }

  function paint() {
    counter();
    const description = current.stamp + ' • ' + current.title;
    title.textContent = description + '. ' + current.caption + '. ' + panelScript(current, look).join(' ');
    page.setAttribute('aria-label', 'Read ' + description + ' panel by panel');
    message.hidden = !requested || current.key === requested;
    if (!message.hidden) message.textContent = requested?.startsWith('favor-') ? 'Earn that ribbon in your Nook to read its comic.' : 'That issue isn’t on this shelf. Here’s ' + current.title + '.';
    if (!ready) return;
    const version = ++revision;
    png = null;
    share.disabled = true;
    drawComic(canvas, current, look);
    page.disabled = read.disabled = save.disabled = false;
    try {
      canvas.toBlob(blob => {
        if (left || revision !== version) return;
        png = blob;
        share.disabled = !blob;
        if (!blob) share.hidden = true;
      }, 'image/png');
    } catch { share.hidden = true; /* Save PNG can still use the canvas directly. */ }
    if (modal.open) zoom(frame);
  }

  function refresh() {
    if (left) return;
    if (active() !== id) {
      stopHome(); id = active(); stopHome = watchHome(id, refresh);
      requested = undefined; modal.close(); search.value = ''; section = 'all';
    } else if (!requested) requested = current?.key;
    look = readChief(id);
    const home = readHome(id);
    ribbon.textContent = home.ribbons.length + '/15 ribbon stories';
    issues = issuesFor(look, home, readBook(id));
    find = shelfIndex(issues);
    current = issues.find(s => s.key === requested) ?? issues[0];
    filter(true);
    paint();
  }

  // Swipe the page horizontally, letting the browser handle vertical scrolling.
  const swipe = (target: HTMLElement, action: (by: number) => void) => {
    let start: { x: number; y: number; id: number } | null = null;
    let swiped = false;
    target.addEventListener('pointerdown', e => {
      start = e.isPrimary ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
      swiped = false;
    });
    target.addEventListener('pointercancel', () => { start = null; });
    target.addEventListener('pointerup', e => {
      if (!start || start.id !== e.pointerId) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      start = null;
      if (Math.abs(dx) < 45 || Math.abs(dy) >= Math.abs(dx)) return;
      swiped = true;
      action(dx < 0 ? 1 : -1);
    });
    target.addEventListener('click', e => { if (swiped && e.detail) e.stopImmediatePropagation(); }, true);
  };
  swipe(page, turn);
  swipe(detail, by => zoom(frame + by));
  const key = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || e.isComposing || document.querySelector('.veil')) return;
    if (e.target === search) {
      if (e.key === 'Enter' && matches.length) { e.preventDefault(); choose(matches[0]); page.focus({ preventScroll: true }); }
      if (e.key === 'Escape' && !search.value) { e.preventDefault(); search.blur(); }
      return;
    }
    if (el.classList.contains('browse') && openShelf.offsetWidth) {
      if (e.key === 'Escape') { e.preventDefault(); browse(false); }
      return;
    }
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    if (modal.open) zoom(frame + by); else turn(by);
  };
  document.addEventListener('keydown', key);
  let stopHome = watchHome(id, refresh);
  const off = [onBookChange(refresh), wallet.onChange(refresh)];
  refresh();
  const printing = Promise.allSettled([printFonts(), decor.decode?.()]);
  // A slow or unavailable optional sprite must never strand the reader.
  const fallback = window.setTimeout(() => { if (!left) { ready = true; paint(); } }, 1250);
  void printing.then(() => {
    clearTimeout(fallback);
    if (!left) { ready = true; paint(); }
  });
  return { el, title: 'COMICS', enter: reveal, leave() {
    left = true; clearTimeout(fallback); stopHome(); modal.close(); document.removeEventListener('keydown', key); off.forEach(f => f());
  } };
}
