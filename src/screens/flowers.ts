import type { Ctx, Screen } from './types';
import { h } from '../core/dom';
import { audio } from '../core/audio';
import { playCovered, watchPlayFocus } from '../core/play-focus';
import { kinIcon } from '../ui/portrait';
import { glyph } from '../ui/glyphs';
import { beastName } from '../lore';
import { flowerArt, florist, pot } from '../art/flowers';
import { BLOOMS, FlowerShop, SHIFT_MS, COZY_ORDERS, flowerBest, saveFlowerBest, type FlowerMode } from '../game/flowers';
import './flowers.css';
import { errand } from './errand';

// Six little errands. Follow the flowers to find out who they were all for.
const guests: [number, string][] = [
  [9, 'One bouquet. Anonymously. Tuck this poem in.'],
  [3, 'Delivery! I need a bunch that can take a corner.'],
  [5, 'Three warrants. Zero vases. Make it work.'],
  [14, 'The tunnel asked for flowers. No questions.'],
  [15, 'A bouquet for the hardest worker in town.'],
  [1, 'They’re all for Boar. Shh! Sign mine “Fearless”.'],
  [11, 'My rock and I are celebrating ten tides!'],
  [7, 'Think these will survive a lightning round?'],
  [8, 'One for everyone who helped my garden grow.'],
  [4, 'A flower for every overdue library book.'],
];
export function flowers(ctx: Ctx): Screen {
  const task = errand(ctx,'flowers');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const back = h('a', { class: 'fl-back', href: '#/arcade' }, glyph('back', 18), 'ARCADE');
  const record = h('span', { class: 'fl-best' });
  const pauseBtn = h('button', { type: 'button', class: 'fl-pause', 'aria-label': 'Pause shift', onclick: pause }, glyph('pause', 20));
  const content = h('div', { class: 'fl-content' });
  const page = h('div', { class: 'fl-page' }, h('div', { class: 'fl-nav' }, back, record, pauseBtn), content);
  const el = h('div', { class: 'screen flowers' }, page);
  const boar = florist();
  let game: FlowerShop | null = null;
  let timer = 0;
  const next = h('div', { class: 'fl-order' });
  const guest = h('div', { class: 'fl-guest' });
  const note = h('div', { class: 'fl-note', role: 'status', 'aria-atomic': 'true' });
  const time = h('b');
  const score = h('b');
  const combo = h('b');
  const strip = h('div', { class: 'fl-strip' }, h('i'));
  const numbers = h('div', { class: 'fl-numbers' }, h('span', null, time), h('span', null, 'SCORE', score), h('span', null, 'COMBO', combo));
  const cells = Array.from({ length: 9 }, (_, j) =>
    h('button', { class: 'fl-cell', type: 'button', 'aria-keyshortcuts': String(j + 1), onclick: () => pluck(j) },
      pot(), h('span'), h('kbd', null, String(j + 1))));
  const garden = h('div', { class: 'fl-garden', role: 'group', 'aria-label': 'Garden. Pick a pot with the number or arrow keys.' }, ...cells);
  const stall = h('section', { class: 'fl-stall', tabIndex: -1, 'aria-label': 'Flower shop orders' }, numbers, strip, guest, next, note);

  function action(text: string, fn: () => void, color = 'yellow') {
    return h('button', { type: 'button', class: 'cbtn ' + color, onclick: fn }, text);
  }

  function sign(kind: 'welcome' | 'pause' | 'gift' | 'end', best = false, sky = false) {
    clearInterval(timer);
    pauseBtn.hidden = true;
    content.className = 'fl-content fl-lobby';
    record.textContent = 'RUSH BEST  ' + flowerBest();
    const panel = h('section', { class: 'fl-menu' });
    const buttons = h('div', { class: 'fl-buttons' });
    let portrait = boar;
    if (kind === 'welcome') {
      panel.append(h('small', null, 'BOULDER BOAR’S FLOWER SHOP'),
        h('h1', null, 'BOAR’S ', h('br'), 'BOUQUET'),
        h('p', null, task ? '“I heard a bee reading my mail. Check the first bouquet!”' : '“I can lift a mountain. That first daisy took practice.”'),
        h('div', { class: 'fl-example', 'aria-hidden': 'true' }, flowerArt(0), glyph('go', 22), flowerArt(1), glyph('go', 22), flowerArt(2)),
        h('p', { class: 'fl-help' }, 'Match the order from left to right. Pick pots ', matchMedia('(pointer: fine)').matches ? 'by click or keys 1–9.' : 'with a tap.', ' Perfect orders boost your combo.'));
      buttons.append(action('RUSH · 60s', () => start('rush')), action('COZY · NO TIMER', () => start('cozy'), 'cyan'));
    } else if (kind === 'gift' && game) {
      portrait = h('div', { class:'fl-family', 'aria-label':'Six friends waiting with bouquets' },
        ...guests.slice(0,COZY_ORDERS).map(([id], i) => h('div', null,
          kinIcon(id,154,{crown:id===1,still:true}), flowerArt(game!.keepsakes[i]))));
      panel.append(h('small', null, 'SIX SECRET ADMIRERS'),
        h('h1', null, 'FOR BOAR!'),
        h('p', null, '“Quick! Tie a ribbon and give him our flowers before he spots us.”'));
      function give(sky: boolean) {
        audio.coin();
        sign('end',false,sky);
      }
      buttons.append(action('ROSE BOW',()=>give(false),'pink'),action('SKY BOW',()=>give(true),'cyan'));
    } else if (game) {
      const g = game;
      const active = kind === 'pause';
      const delivered = !active && g.mode === 'cozy' && g.served === COZY_ORDERS;
      if (delivered) {
        portrait = florist(g.keepsakes, sky);
        portrait.classList.add('fl-present');
        content.classList.add('fl-thanks');
        portrait.removeAttribute('aria-hidden');
        portrait.setAttribute('role','img');
        portrait.setAttribute('aria-label', 'Boar holding your ' + (sky ? 'sky' : 'rose') + ' bow and six flowers. ' +
          g.keepsakes.map(b => BLOOMS[b]).join(', '));
      }
      panel.append(h('small', null, active ? 'TAKE YOUR TIME' : best ? 'NEW RUSH BEST!' : 'SHOP CLOSED'),
        h('h1', null, active ? 'TEA BREAK' : delivered ? 'FOR ME?!' : g.score + ' PTS'),
        h('p', null, active ? '“I’ll look after the flowers.”' : g.served >= COZY_ORDERS ?
          '“All those flowers were for me? I’ll press one from each bunch. Forever.”' :
          '“I tucked a petal behind my ear to remember today.”'),
        h('div', { class: 'fl-results' }, h('span', null, h('b', null, g.served), 'Bouquets'),
          h('span', null, h('b', null, g.perfect), 'Perfect'), h('span', null, h('b', null, g.score), 'Score')),
        h('p', { class: 'fl-help' }, active ? 'Pick the next flower on the ticket. A miss resets your combo.' :
          delivered ? 'Boar kept the last flower from each of your six bouquets.' : 'A perfect order raises your multiplier up to ×5.'));
      buttons.append(action(active ? 'RESUME' : 'PLAY AGAIN', () => active ? resume() : start(g.mode)),
        action(active ? 'END SHIFT' : 'MODES', () => active ? finish() : sign('welcome'), 'paper'));
    }
    panel.append(buttons);
    content.replaceChildren(portrait, panel);
    if (kind !== 'welcome' && !playCovered()) buttons.querySelector('button')?.focus({ preventScroll: true });
  }

  function start(mode: FlowerMode) {
    game = new FlowerShop(mode, performance.now());
    audio.pop();
    showShop();
  }
  function resume() {
    game?.resume(performance.now());
    showShop();
  }
  function showShop() {
    if (!game) return;
    content.className = 'fl-content fl-open';
    content.replaceChildren(stall, garden);
    pauseBtn.hidden = false;
    record.textContent = 'BOAR’S BOUQUET';
    time.parentElement!.replaceChildren(game.mode === 'rush' ? 'TIME' : 'ORDER', time);
    strip.hidden = game.mode !== 'rush';
    ticket(game);
    update(game);
    clock();
    clearInterval(timer);
    timer = window.setInterval(clock, 100);
    stall.focus({ preventScroll: true });
  }
  function pause() {
    if (game?.phase !== 'open') return;
    game.pause(performance.now());
    if (game.remaining === 0) finish(); else sign('pause');
  }
  function finish() {
    if (!game) return;
    game.phase = 'closed';
    sign(game.mode === 'cozy' && game.served === COZY_ORDERS ? 'gift' : 'end',
      game.mode === 'rush' && saveFlowerBest(game.score));
  }
  function clock() {
    const g = game;
    if (!g || g.phase !== 'open') return;
    g.tick(performance.now());
    if (!g.remaining) { finish(); return; }
    const text = g.mode === 'rush' ? Math.ceil(g.remaining / 1000) + 's' : (g.served + 1) + '/' + COZY_ORDERS;
    if (text !== time.textContent) time.textContent = text;
    if (g.mode === 'rush') (strip.firstChild as HTMLElement).style.transform = 'scaleX(' + g.remaining / SHIFT_MS + ')';
    numbers.classList.toggle('fl-urgent', g.remaining <= 10000);
  }

  function ticket(g: FlowerShop) {
    const [type, line] = guests[g.served % guests.length];
    guest.replaceChildren(kinIcon(type, 130, { crown: type === 1, seedFrom: 'shop' }),
      h('div', null, h('strong', null, beastName(type)), h('p', null, line)));
    next.replaceChildren(...g.order.map((type) => h('span', { 'aria-hidden': 'true' }, flowerArt(type))));
    next.setAttribute('aria-label', 'Order, left to right. ' + g.order.map((b) => BLOOMS[b]).join(', '));
    next.setAttribute('role', 'img');
  }

  function update(g: FlowerShop, status = '') {
    score.textContent = String(g.score);
    combo.textContent = '×' + g.combo;
    for (const [i, child] of [...next.children].entries()) child.className = i === g.cursor ? 'wanted' : i < g.cursor ? 'picked' : '';
    cells.forEach((cell, j) => {
      const id = g.garden[j];
      if (cell.dataset.bloom === String(id)) return;
      cell.dataset.bloom = String(id);
      cell.setAttribute('aria-label', (j + 1) + ', ' + BLOOMS[id]);
      cell.children[1].replaceChildren(flowerArt(id));
    });
    note.classList.toggle('fl-miss', status === 'Try again');
    note.replaceChildren(h('span', null, status || 'Pick in order'), h('b', null, 'Next · ' + BLOOMS[g.order[g.cursor]]));
  }

  function pluck(j: number) {
    const g = game;
    if (!g || g.phase !== 'open' || playCovered()) return;
    const before = g.score, stem = g.order[g.cursor], target = next.children[g.cursor];
    const result = g.pick(j, performance.now());
    if (result === 'ignore') { if (!g.remaining) finish(); return; }
    const cell = cells[j];
    if (result === 'miss') {
      audio.click();
      update(g, 'Try again');
      if (!reduced.matches) cell.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], 220);
      return;
    }
    const served = result === 'bouquet';
    if (served) task?.advance();
    if (!reduced.matches) {
      const a = cell.getBoundingClientRect(), b = target.getBoundingClientRect();
      const sprite = h('div', { class: 'fl-flight', style: { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px' } }, flowerArt(stem));
      el.append(sprite);
      const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
      const fly = sprite.animate([{ transform: 'scale(.7)' }, { transform: 'translate(' + dx * .45 + 'px,' + (dy * .55 - 48) + 'px) scale(.95) rotate(36deg)' },
        { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.2) rotate(90deg)', opacity: .3 }], { duration: 290, easing: 'ease-out' });
      fly.onfinish = () => sprite.remove();
      cell.children[1].animate([{ transform: 'scale(.25)' }, { transform: 'scale(1.1)' }, { transform: 'none' }], 280);
      if (served) score.animate([{ transform: 'scale(1.4)', color: '#fff' }, { transform: 'none' }], 420);
    }
    audio.bell(served ? 830 : 420 + stem * 67, .09, served ? .54 : .19);
    if (g.mode === 'cozy' && g.served === COZY_ORDERS) { finish(); return; }
    if (served) ticket(g);
    update(g, served ? 'Bouquet! +' + (g.score - before) : '+' + (g.score - before));
    if (served) clock();
  }

  const keydown = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !game || playCovered()) return;
    // The shell uses these keys to change screens. During a shift they
    // belong to the pots, including the repeats we deliberately discard.
    if (game.phase !== 'closed' && /^[1-9]$/.test(e.key)) {
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat && game.phase === 'open') pluck(Number(e.key) - 1);
      return;
    }
    if (e.repeat) return;
    if (e.key === 'Escape' || e.key.toLowerCase() === 'p') {
      if (game.phase === 'open') pause(); else if (game.phase === 'paused') resume();
      return;
    }
    if (game.phase !== 'open') return;
    const dir = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key);
    if (dir === -1) return;
    e.preventDefault();
    const i = cells.findIndex((c) => c === document.activeElement);
    cells[i < 0 ? 0 : (i + [-1, 1, -3, 3][dir] + 9) % 9].focus({ preventScroll: true });
  };
  const stopWatching = watchPlayFocus(pause);
  window.addEventListener('keydown', keydown, true);
  sign('welcome');
  return { el:task?.wrap(el)??el, title: 'Boar’s Bouquet', leave() {
    task?.leave();
    clearInterval(timer);
    stopWatching();
    window.removeEventListener('keydown', keydown, true);
  } };
}
