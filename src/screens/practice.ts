import './practice.css';
import type { Ctx, Screen } from './types';
import { h, keepFocus } from '../core/dom';
import { glyph } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { audio } from '../core/audio';
import { beastName } from '../lore';
import { inRealm } from '../game/war';
import { capers, phase, practiceHowl, practiceStrike, preview, rehearse, stars, type Rehearsal } from '../game/practice';

type Turn = { board: Rehearsal; striker: number; mark: number };
const fresh = (chapter: number): Turn => ({ board: rehearse(chapter), striker: 0, mark: 0 });

export function practice(_ctx: Ctx): Screen {
  const el = h('div', { class: 'screen scrolls drill' });
  const stage = h('div', { class: 'drill-stage' });
  const status = h('p', { class: 'sr', role: 'status' });
  el.append(stage, status);
  const stack: Turn[] = [];
  const best = capers.map(() => 0);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Keep only the portraits from the current turn. The shared portrait loop
  // can release detached canvases and a changed pose gets a fresh painting.
  let portraits = new Map<string,HTMLCanvasElement>();
  let turn = fresh(0);
  let timer = 0;

  function start(chapter: number) {
    if (timer) return;
    stack.length = 0; turn = fresh(chapter);
    audio.pop(); paint();
    status.textContent = capers[chapter].story;
    el.scrollTop = 0;
  }
  function undo() {
    if (timer) return;
    const old = stack.pop();
    if (old) { turn = old; audio.click(); paint(); status.textContent = 'Turn undone.'; }
  }
  function advance() {
    if (timer) return;
    const { board, striker, mark } = turn;
    if (phase(board) === 'won') { start((board.chapter + 1) % capers.length); return; }
    if (phase(board) === 'lost') { start(board.chapter); return; }
    const howl = phase(board) === 'open';
    const after = howl ? practiceHowl(board) : practiceStrike(board, striker, mark);
    if (after === board) return;
    const f = preview(board, striker, mark);
    const word = howl ? 'AWOOO!' : f?.guard ? 'BLOCK!' : f?.cracks ? 'CRACK!' : f?.fell ? 'K.O.!' : 'POW!';
    if (howl) audio.howl(); else audio.pow();
    stage.classList.add('drill-impact');
    stage.querySelector('.drill-vs')!.textContent = word;
    timer = window.setTimeout(() => {
      timer = 0;
      stage.classList.remove('drill-impact');
      stack.push(turn);
      turn = { board: after, striker, mark: after.rivals[mark].health ? mark : 0 };
      best[after.chapter] = Math.max(best[after.chapter], stars(after));
      paint();
      const report = howl ? 'Practice raid complete. ' + stars(after) + ' stars.' :
        f ? beastName(f.hitsOn.typeId) + ' takes ' + f.dmg.max + '. You take ' + f.backMax + '.' : '';
      status.textContent = report + ' ' + stage.querySelector('.drill-tip')?.textContent;
    }, reduced.matches ? 20 : 420);
  }

  function paint() { keepFocus(stage, fill); }
  function fill() {
    const visible = new Map<string,HTMLCanvasElement>();
    function face(id: string, type: number, size: number, pose: Parameters<typeof kinIcon>[2]) {
      const key = JSON.stringify([id,type,size,pose,reduced.matches]);
      const icon = portraits.get(key) ?? kinIcon(type,size,pose);
      visible.set(key,icon);
      return icon;
    }
    const { board: b, striker, mark } = turn;
    const chapter = b.chapter, story = capers[chapter], state = phase(b);
    const f = preview(b, striker, mark);
    const fighting = state === 'fight', won = state === 'won', open = state === 'open';
    const hit = f?.hitsOn || b.rivals[mark];
    const tip = won ? story.ending
      : open ? 'Their king is down! In a live raid, hold the sky while your pack howls to snatch.'
      : state === 'lost' ? 'Your king fell to a counterattack. Undo a move and try a ranged hit.'
      : f?.lost ? 'Your king will fall. Switch attackers before you pounce.'
      : f?.guard ? beastName(f.guard.typeId) + ' takes the hit. ' + (f.backMax ? 'Aim at the guard to avoid the king’s counter.' : 'Your Kin is safely out of counter range.')
      : f?.stone ? 'Armor softens this hit. Star Bear can pierce it from above.'
      : f?.cracks ? 'Star Bear punches through armor. The guard can’t reach you in Star.'
      : f?.backMax ? 'Fell their king, then howl! Try ' + beastName(story.guest) + ' to avoid a counter.'
      : f?.fellMark && f.hitsOn.id === 'rival' ? 'Finish with your king to spend less Pulse. A fallen king can’t hit back.'
      : 'Free hit! Drop their king, then howl to snatch.';
    function squad(ours: boolean) {
      const units = ours ? b.ours : b.rivals;
      return h('div', { class: 'drill-squad', role: 'group', 'aria-label': ours ? 'Your striker' : 'Your target' },
        ...units.map((u, i) => h('button', {
          type: 'button', class: 'drill-pick', disabled: !u.health || !fighting, 'data-key': u.id,
          'aria-pressed': String(i === (ours ? striker : mark)),
          onclick: () => {
            if (timer) return;
            turn = ours ? { ...turn, striker: i } : { ...turn, mark: i };
            audio.click(); paint();
            status.textContent = stage.querySelector('.drill-tip')!.textContent!;
          },
        }, face(u.id, u.typeId, 58, { still: true, crown: i === 0, enemy: !ours }),
        h('span', null, h('strong', null, beastName(u.typeId)),
          h('small', null, !u.health ? 'OUT' : (ours ? inRealm(u.ambit) : i ? 'GUARD' : 'KING') + ' · ' + u.health + ' HP')))));
    }
    const fighter = (enemy: boolean) => {
      const u = enemy ? hit : b.ours[striker];
      const max = u.type!.maxHealth;
      const dmg = enemy ? f?.dmg.max || 0 : f?.backMax || 0;
      return h('div', { class: 'drill-fighter' + (!u.health ? ' down' : '') },
        h('div', { class: 'drill-hearts', 'aria-label': u.health + ' of ' + max + ' health' },
          ...Array.from({length: max}, (_, i) => h('i', { class: i >= u.health ? 'gone' : i >= u.health - dmg ? 'risk' : '' }, '♥'))),
        face('ring-'+u.id, u.typeId, Math.min(284,Math.ceil(window.innerWidth*.46)),
          { enemy, crown: u.typeId === 1, asleep: !u.health, wide: true }),
        h('strong', null, enemy && f?.guard ? 'GUARD BLOCKS' : beastName(u.typeId)));
    };
    const headline = fighting ? 'VS' : open ? 'K.O.!' : won ? 'WIN!' : 'OUCH!';
    const cta = won ? chapter === capers.length - 1 ? 'PLAY AGAIN' : 'NEXT RAID' : open ? 'HOWL' : fighting ? 'POUNCE' : 'RETRY';
    const result = won ? '★'.repeat(stars(b)) + '☆'.repeat(3 - stars(b)) : open ? 'SKY CLEAR' : 'KING DOWN';
    stage.replaceChildren(
      h('div', { class: 'drill-top' },
        h('span', null, glyph('prowl', 19), 'PRACTICE', h('b', null, 'NO ORDERS')),
        h('nav', { 'aria-label': 'Pick a practice raid' }, ...capers.map((s, i) => h('button', {
          type: 'button', 'data-key': 'case-' + i, 'aria-label': s.title + ' • ' + best[i] + ' stars',
          'aria-pressed': String(i === chapter), onclick: () => start(i),
        }, best[i] ? '★' + best[i] : '0' + (i + 1)))),
        h('a', { href: '#/hunt' }, won ? 'SCOUT' : 'HUNT', glyph('go', 17))),
      h('header', null, h('h1', null, story.title.toUpperCase()), h('p', null, story.story)),
      h('section', { class: 'drill-ring', 'aria-label': 'Practice clash' },
        fighter(false), h('b', { class: 'drill-vs' }, headline), fighter(true)),
      h('div', { class: 'drill-sides' }, squad(true), squad(false)),
      h('div', { class: 'drill-box' },
        h('p', { class: 'drill-tip' }, tip),
        h('div', { class: 'drill-row' },
          h('button', { class: 'drill-undo', type: 'button', disabled: !stack.length, onclick: undo }, glyph('undo', 19), 'UNDO'),
          f ? h('span', { class: 'drill-odds' }, h('b', null, 'DMG ', f.dmg.max),
            h('b', null, f.backMax ? 'BACK −' + f.backMax : 'NO COUNTER'),
            h('b', null, glyph('pulse', 16), f.arm.charge, ' PULSE')) : h('b', { class: 'drill-result' }, result),
          h('button', { class: 'cbtn yellow drill-act', 'data-key': 'advance', type: 'button', onclick: advance, disabled: fighting && !f },
            glyph(open ? 'howl' : fighting ? 'pounce' : 'go', 23), cta))),
      h('footer', null, h('span', null, '★ WIN'), h('span', null, '★ UNHURT'), h('span', null, '★ PULSE ', b.pulse, ' / ', story.par),
        h('button', { type: 'button', onclick: () => start(chapter) }, 'RESTART')));
    portraits = visible;
  }
  paint();
  return { el, title: 'PRACTICE', leave() { clearTimeout(timer); } };
}
