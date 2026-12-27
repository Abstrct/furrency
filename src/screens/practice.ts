import './practice.css';
import type { Ctx, Screen } from './types';
import { h, keepFocus } from '../core/dom';
import { glyph } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { drawLantern } from '../art/paper-lantern';
import { audio } from '../core/audio';
import { beastName } from '../lore';
import { inRealm } from '../game/war';
import { wallet } from '../wallet/wallet';
import { enlisting } from '../game/enlist';
import { bestGoals, readFestival, saveStars, sessionFestival, watchFestival } from '../game/lantern';
import { scoutPath } from '../game/scout-path';
import { practiceInk } from './practice-ink';
import { capers, goals, nextGoal, phase, practiceHowl, practiceStrike, preview, recovery, rehearse, stars, type Rehearsal } from '../game/practice';

type Turn = { board: Rehearsal; striker: number; mark: number };
const fresh = (chapter: number): Turn => ({ board: rehearse(chapter), striker: 0, mark: 0 });

export function practice(ctx: Ctx): Screen {
  const route = scoutPath(ctx.param);
  const el = h('div', { class: 'screen scrolls drill' + (route.village ? ' drill-parade' : ctx.param === 'den' ? ' drill-den' : '') });
  const stage = h('div', { class: 'drill-stage' });
  const status = h('p', { class: 'sr', role: 'status' });
  const guide = h('dialog', { class: 'drill-goals', 'aria-label': 'Star guide' });
  el.append(stage, status, guide);
  const stack: Turn[] = [];
  const owner = () => wallet.active?.playerId ?? null;
  let player = owner(), festival = readFestival(player), mask = bestGoals(0, player);
  let unlocked=wallet.unlocked;
  let recording = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const art=practiceInk(reduced);
  // Keep only the portraits from the current turn. The shared portrait loop
  // can release detached canvases and a changed pose gets a fresh painting.
  let portraits = new Map<string,HTMLCanvasElement>();
  let turn = fresh(0);
  let timer = 0;

  const intro = (chapter: number) => route.village ? capers[chapter].parade : capers[chapter].story;
  function refreshBest() {
    if (recording) return;
    festival = readFestival(player);
    mask = bestGoals(turn.board.chapter, player);
    if (!timer) paint();
    if (guide.open) guidePage();
  }
  let stopScores = watchFestival(player, refreshBest);
  let joining = ctx.param === 'den' && enlisting.running ? enlisting.current : null;
  function changePlayer() {
    const lockChanged=wallet.unlocked!==unlocked;
    unlocked=wallet.unlocked;
    if (owner() === player) {
      if(lockChanged && !timer && phase(turn.board)==='won')paint();
      return;
    }
    // A guest may be halfway through practice when their first Chief
    // appears. Keep this turn only for the exact join they started with.
    const sameJoin = !player && owner() && joining && joining === enlisting.current && joining.index === wallet.active?.index;
    joining = null;
    if (!sameJoin) {
      clearTimeout(timer); timer = 0;
      stage.classList.remove('drill-impact');
      stack.length = 0; turn = fresh(0);
      guide.close(); status.textContent = '';
    }
    stopScores(); player = owner(); stopScores = watchFestival(player, refreshBest);
    refreshBest();
  }
  const stopPlayer = wallet.onChange(changePlayer);

  // Hang the player's own parade lantern over the practice ring.
  const lantern = h('canvas', { class: 'drill-lantern', width: 180, height: 190, 'aria-hidden': 'true' });
  function hangLantern() {
    const { lantern: design } = festival;
    const stamp = JSON.stringify(design);
    if (lantern.dataset.design !== stamp) {
      const c = lantern.getContext('2d')!;
      c.clearRect(0, 0, 180, 190);
      c.fillStyle = '#1b1128'; c.fillRect(87, 0, 6, 45);
      drawLantern(c, design, 90, 92, 120);
      lantern.dataset.design = stamp;
    }
    return lantern;
  }

  function guidePage() {
    const { chapter, pulse } = turn.board, { par, title, guard } = capers[chapter];
    const note = (bit: number, name: string, hint: string) => h('li', { class: mask & bit ? 'achieved' : '' },
      h('strong', null, mask & bit ? '★ ' : '☆ ', name), h('span', null, hint));
    guide.replaceChildren(h('h2', null, title), h('b', null, 'BEST RUN · ', festival.stars[chapter], ' / 3'),
      h('ul', null,
        note(1, 'Win the raid', 'Fell the rival king, then Howl.'),
        note(2, 'Keep all your HP', guard === 8 ? 'Aim at Boar directly. Use Shade Bat against the king.' :
          guard ? 'Star Bear cracks Rhino’s armor from a safe distance.' : 'Shade Bat can hit the king without taking a counter.'),
        note(4, 'Spend at most ' + par + ' Pulse', 'You’ve used ' + pulse + '. Finish the king with Sun Lion to save two Pulse.')),
      h('p', null, 'Earn all three in one run. ', sessionFestival(player) ? 'Stars are saved in this tab only.' : 'Stars stay on this device.'),
      h('button', { type: 'button', class: 'cbtn yellow', onclick: () => guide.close() }, 'GOT IT'));
    if (!guide.open) guide.showModal();
  }
  function start(chapter: number) {
    if (timer) return;
    stack.length = 0; turn = fresh(chapter);
    mask = bestGoals(chapter, player);
    audio.pop(); paint(true);
    status.textContent = intro(chapter);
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
    if (phase(board) === 'lost') {
      const old = stack.pop(), move = old && recovery(old.board);
      if (!old || !move) { start(board.chapter); return; }
      turn = { board: old.board, striker: move.striker, mark: move.mark };
      audio.click(); paint();
      status.textContent = 'Rewound. ' + beastName(old.board.ours[move.striker].typeId) + ' is ready to pounce.';
      return;
    }
    const howl = phase(board) === 'open';
    const after = howl ? practiceHowl(board) : practiceStrike(board, striker, mark);
    if (after === board) return;
    const f = preview(board, striker, mark);
    const word = howl ? 'AWOOO!' : f?.guard ? 'BLOCK!' : f?.cracks ? 'CRACK!' : f?.fell ? 'K.O.!' : 'POW!';
    if (howl) {
      // The last tap completes practice even if the player heads straight
      // back to the village before the celebratory animation ends.
      if (owner() !== player) { changePlayer(); return; }
      recording = true;
      try { saveStars(after.chapter, stars(after), player, goals(after)); } finally { recording = false; }
      festival = readFestival(player); mask = bestGoals(after.chapter, player);
      audio.howl();
    } else audio.pow();
    stage.classList.add('drill-impact');
    stage.classList.toggle('drill-counter',!!f?.backMax);
    stage.classList.toggle('drill-howl',howl);
    // Only draw a return streak when the character shown actually answers.
    // A guard may be standing in for a different countering King.
    art.play({howl,block:!!f?.guard,back:!!f?.backMax,finish:!!f?.fell,
      returnFrom:f && f.back.length===1 && f.back[0].by===f.hitsOn ? f.hitsOn.typeId : 0});
    stage.querySelector('.drill-vs')!.textContent = word;
    timer = window.setTimeout(() => {
      timer = 0;
      stage.classList.remove('drill-impact');
      if (owner() !== player) { changePlayer(); return; }
      stack.push(turn);
      turn = { board: after, striker, mark: after.rivals[mark].health ? mark : 0 };
      paint();
      const report = howl ? 'Practice raid complete. ' + stars(after) + ' stars.' :
        f ? beastName(f.hitsOn.typeId) + ' takes ' + f.dmg.max + '. You take ' + f.backMax + '.' : '';
      status.textContent = report + ' ' + stage.querySelector('.drill-tip')?.textContent;
    }, reduced.matches ? 20 : 420);
  }

  function paint(arrive=false) { keepFocus(stage, ()=>fill(arrive)); }
  function fill(arrive:boolean) {
    const visible = new Map<string,HTMLCanvasElement>();
    function face(id: string, type: number, size: number, pose: Parameters<typeof kinIcon>[2]) {
      const key = JSON.stringify([id,type,size,pose,reduced.matches]);
      const icon = portraits.get(key) ?? kinIcon(type,size,pose);
      visible.set(key,icon);
      return icon;
    }
    const { board: b, striker, mark } = turn;
    const best = festival.stars;
    const chapter = b.chapter, story = capers[chapter], state = phase(b);
    const f = preview(b, striker, mark);
    const fighting = state === 'fight', won = state === 'won', open = state === 'open';
    const hit = f?.hitsOn || b.rivals[mark];
    const preLoss = state === 'lost' && stack.at(-1)?.board;
    const recover = preLoss && recovery(preLoss);
    const tip = won ? (sessionFestival(player) ? 'Stars kept in this tab. ' : '') + story.ending
      : open ? 'Their king is down! In a live raid, hold the sky while your pack howls to snatch.'
      : recover ? 'Rewind and try ' + beastName(b.ours[recover.striker].typeId) + ' against ' + beastName(b.rivals[recover.mark].typeId) + '.'
      : state === 'lost' ? 'Your king fell. Restart and watch for a counter.'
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
            audio.click(); paint(true);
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
    const final = won && chapter === capers.length - 1;
    const cta = won ? 'NEXT RAID' : open ? 'HOWL' : fighting ? 'POUNCE' : recover ? 'REWIND' : 'RETRY';
    const result = won ? '★'.repeat(stars(b)) + '☆'.repeat(3 - stars(b)) : open ? 'SKY CLEAR' : 'KING DOWN';
    const ring=h('section',{class:won?'drill-ring drill-prize':'drill-ring',
      'aria-label':won?'Practice win · '+stars(b)+' stars':'Practice clash'});
    if(!won)ring.append(fighter(false),h('b',{class:'drill-vs'},headline),fighter(true));
    if(route.village && !won)ring.append(hangLantern());
    stage.replaceChildren(
      h('div', { class: 'drill-top' },
        h('span', null, glyph('prowl', 19), 'PRACTICE', h('b', null, 'NO ORDERS')),
        h('nav', { 'aria-label': 'Pick a practice raid' }, ...capers.map((s, i) => h('button', {
          type: 'button', 'data-key': 'case-' + i, 'aria-label': s.title + ' • ' + best[i] + ' stars',
          'aria-pressed': String(i === chapter), onclick: () => start(i),
        }, best[i] ? '★' + best[i] : '0' + (i + 1)))),
        h('div', { class: 'drill-links' },
          route.village ? h('a', { href: '#/lantern' }, 'VILLAGE') :
            ctx.param === 'den' ? h('a', { href: '#/den', 'aria-label': 'Return to your Den' }, 'DEN') : null,
          h('a', { href: route.link('hunt'), 'aria-label': route.target ? 'Back to scout report' : 'Go to Hunt' },
            route.target ? 'REPORT' : won ? 'SCOUT' : 'HUNT', glyph('go', 17)))),
      h('header', null, h('h1', null, story.title.toUpperCase()), h('p', null, intro(chapter))),
      ring,
      h('div', { class: 'drill-sides' }, squad(true), squad(false)),
      h('div', { class: 'drill-box' },
        h('p', { class: 'drill-tip' }, tip),
        h('div', { class: 'drill-row' },
          h('button', { class: 'drill-undo', type: 'button', disabled: !stack.length, onclick: undo }, glyph('undo', 19), 'UNDO'),
          f ? h('span', { class: 'drill-odds' }, h('b', null, 'DMG ', f.dmg.max),
            h('b', null, f.backMax ? 'BACK −' + f.backMax : 'NO COUNTER'),
            h('b', null, glyph('pulse', 16), f.arm.charge, ' PULSE')) : h('b', { class: 'drill-result' }, result),
          final ? h('a', { class:'cbtn yellow drill-act drill-cup', 'data-key':'advance', href:'#/cup',
            'aria-label':'Moonberry Cup · Six solo duels' }, glyph('king',24), 'MOONBERRY CUP') :
          h('button', { class: 'cbtn yellow drill-act', 'data-key': 'advance', type: 'button', onclick: advance, disabled: fighting && !f },
            glyph(open ? 'howl' : fighting ? 'pounce' : 'go', 23), cta))),
      h('footer', null, h('button', { type: 'button', class: 'drill-goal', 'aria-haspopup': 'dialog', onclick: guidePage },
        h('b', null, '★ ', best[chapter] === 3 ? '' : 'NEXT · ', nextGoal(best[chapter], mask, story.par)), glyph('go', 14)),
        h('span', null, 'PULSE ', b.pulse, '/', story.par),
        h('button', { type: 'button', onclick: () => start(chapter) }, 'RESTART')));
    portraits = visible;
    art.mount(ring,{chapter,player,locked:!!player && !unlocked,
      ours:b.ours[striker].typeId,theirs:hit.typeId,stars:won?stars(b):0},arrive);
  }
  paint(true);
  return { el, title: 'PRACTICE', leave() { clearTimeout(timer); art.leave(); stopScores(); stopPlayer(); guide.close(); } };
}
