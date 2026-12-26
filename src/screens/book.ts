import './book.css';
import { h, toast } from '../core/dom';
import type { Ctx, Screen } from './types';
import { glyph } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { audio } from '../core/audio';
import { wallet } from '../wallet/wallet';
import { onBookChange, readBook } from '../game/book';
import { readChief } from '../game/chief';
import { readHome } from '../game/home';
import { decor } from '../art/keepsakes';
import { drawComic, issuesFor, PAGE_W, PANELS, panelScript, printFonts, type Issue } from '../art/comic';

function shareAvailable() {
  try { return !!navigator.canShare?.({ files: [new File([''], 'comic.png', { type: 'image/png' })] }); }
  catch { return false; }
}

const number = (n: number) => String(n).padStart(2, '0');
const arrow = (back: boolean, word: string, action: () => void) =>
  h('button', { type: 'button', class: 'book-arrow', 'aria-label': (back ? 'Previous ' : 'Next ') + word, onclick: action }, glyph(back ? 'back' : 'go'));

export function book(ctx: Ctx): Screen {
  const active = () => wallet.active?.playerId ?? null;
  let id = active(), look = readChief(id), issues: Issue[] = [];
  let requested = ctx.param, index = 0, frame = 0, ready = false, left = false;
  const now = () => issues[index];
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  const page = h('button', { class: 'book-page', type: 'button', onclick: () => zoom(0), disabled: true }, canvas);
  const title = h('span', { class: 'sr', 'aria-live': 'polite' });
  const headline = h('h1', null, 'COMICS');
  const nav = h('header', { class: 'book-nav' },
    h('a', { href: '#/nook' }, glyph('back', 17), 'NOOK'), headline, h('a', { href: '#/chief' }, glyph('kin', 18), 'CHIEF'));
  const progress = h('span', { class: 'book-counter' });
  const control = h('div', { class: 'book-step' }, arrow(true, 'comic', () => turn(-1)), progress, arrow(false, 'comic', () => turn(1)));
  const save = h('button', { class: 'cbtn small yellow', type: 'button', disabled: true, onclick: () => exportPage(false) }, 'SAVE PNG');
  const share = h('button', { class: 'cbtn small pink', type: 'button', disabled: true, hidden: !shareAvailable(), onclick: () => exportPage(true) }, glyph('out', 16), 'SHARE');
  const read = h('button', { class: 'cbtn small cyan', type: 'button', disabled: true, onclick: () => zoom(0), 'aria-label': 'Read panel by panel' }, glyph('expand', 17), 'READ');
  const actions = h('div', { class: 'book-actions' }, control, read, save, share);
  const list = h('div', { class: 'book-list', role: 'group', 'aria-label': 'Choose a comic' });
  const count = h('span');
  const message = h('p', { class: 'book-message', role: 'status', hidden: true });
  const shelf = h('aside', { class: 'book-shelf' }, h('h2', null, glyph('book', 19), 'MY SHELF', count), list,
    h('p', null, 'Play catch or open a monthly gift in your Nook for a story. Your first den, dig, forge and winning raids get comics too. ',
      h('a', { href: '#/hunt' }, 'Scout a rival', glyph('go', 14))));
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
    panelNo.textContent = now().title + '  ·  ' + (frame + 1) + ' / ' + PANELS.length;
    dialogue.textContent = panelScript(now(), look)[frame];
    if (!modal.open) { modal.showModal(); next.focus(); }
    modal.scrollTop = 0;
  }

  function exportPage(sharing: boolean) {
    if (!ready) return;
    const story = now();
    const filename = 'furrency-' + story.key + '.png';
    canvas.toBlob(async blob => {
      if (left || now() !== story) return;
      if (!blob) { toast('Couldn’t make a PNG.', 'warn'); return; }
      if (sharing) {
        try {
          await navigator.share({ title: 'Furrency • ' + story.title, files: [new File([blob], filename, { type: 'image/png' })] });
        } catch (e) {
          if (!(e instanceof Error && e.name === 'AbortError')) toast('Try Save PNG instead.', 'warn');
        }
        return;
      }
      const link = h('a', { download: filename, href: URL.createObjectURL(blob) });
      document.body.append(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    }, 'image/png');
  }

  function turn(by: number) { choose((index + by + issues.length) % issues.length); }
  function choose(to: number) {
    if (to !== index) audio.pop();
    index = to; requested = now().key;
    // Keep reload and deep links in sync without remounting this screen.
    history.replaceState(history.state, '', '#/book/' + requested);
    paint();
    el.scrollTop = 0;
  }

  let first = -1;
  function paint() {
    const current = now();
    const start = index - index % 12;
    if (start !== first) {
      first = start;
      list.replaceChildren(...issues.slice(first, first + 12).map((s, i) => {
        const note = s.memory ? s.stamp + ' · #' + s.memory.height.toLocaleString('en-US') : s.stamp;
        const stripe = s.memory ? 'var(--cyan)' : s.key === 'meet' ? 'var(--yellow)' : '#ff91b1';
        return h('button', { class: 'book-spine', type: 'button', style: { '--spine': stripe }, onclick: () => choose(start + i) },
          h('span', { class: 'book-sticker' }, kinIcon(s.lead || s.kin, 56, { still: true, crown: (s.lead || s.kin) === 1 })),
          h('span', null, h('small', null, note), h('strong', null, s.title)), glyph('go', 16));
      }));
      list.scrollTop = 0;
      if (issues.length > 12) {
        const prevSet = arrow(true, '12 comics', () => choose(start - 12));
        const nextSet = arrow(false, '12 comics', () => choose(start + 12));
        prevSet.disabled = start === 0; nextSet.disabled = start + 12 >= issues.length;
        list.append(h('div', { class: 'book-step' }, prevSet, (start + 1) + '–' + Math.min(start + 12, issues.length), nextSet));
      }
    }
    list.querySelectorAll('.book-spine').forEach((b, i) => b.setAttribute('aria-pressed', String(i === index - first)));
    const selected = list.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (selected && list.scrollHeight > list.clientHeight) selected.scrollIntoView({ block: 'nearest' });
    count.textContent = String(issues.length);
    progress.textContent = number(index + 1) + ' / ' + number(issues.length);
    const description = current.stamp + ' • ' + current.title;
    title.textContent = description + '. ' + current.caption + '. ' + panelScript(current, look).join(' ');
    page.setAttribute('aria-label', 'Read ' + description + ' panel by panel');
    message.hidden = !requested || current.key === requested;
    if (!message.hidden) message.textContent = 'That issue isn’t on this shelf. Here’s ' + current.title + '.';
    if (!ready) return;
    drawComic(canvas, current, look);
    page.disabled = read.disabled = save.disabled = share.disabled = false;
    if (modal.open) zoom(frame);
  }

  function refresh() {
    if (left) return;
    if (active() !== id) { id = active(); requested = undefined; modal.close(); }
    else if (!requested) requested = now()?.key;
    look = readChief(id);
    issues = issuesFor(look, readHome(id), readBook(id));
    index = Math.max(0, issues.findIndex(s => s.key === requested));
    first = -1;
    paint();
  }

  // Swipe the page horizontally, letting the browser handle vertical scrolling.
  let down: {x: number; y: number} | null = null;
  const swipe = (target: HTMLElement, action: (by: number) => void) => {
    let swiped = false;
    target.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; swiped = false; });
    target.addEventListener('pointercancel', () => { down = null; });
    target.addEventListener('pointerup', e => {
      if (!down) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      down = null;
      if (Math.abs(dx) < 45 || Math.abs(dy) >= Math.abs(dx)) return;
      swiped = true;
      action(dx < 0 ? 1 : -1);
    });
    target.addEventListener('click', e => { if (swiped && e.detail) e.stopImmediatePropagation(); }, true);
  };
  swipe(page, turn);
  swipe(detail, by => zoom(frame + by));
  const key = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || document.querySelector('.veil')) return;
    const by = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    if (modal.open) zoom(frame + by); else turn(by);
  };
  document.addEventListener('keydown', key);
  const off = [onBookChange(refresh), wallet.onChange(refresh)];
  refresh();
  void Promise.all([printFonts(), decor.decode().catch(() => {})]).then(() => { if (!left) { ready = true; paint(); } });
  return { el, title: 'COMICS', leave() {
    left = true; modal.close(); document.removeEventListener('keydown', key); off.forEach(f => f());
  } };
}
