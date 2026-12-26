import type { Ctx, Screen } from './types';
import { h, toast } from '../core/dom';
import { audio } from '../core/audio';
import { glyph, type GlyphName } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { wallet } from '../wallet/wallet';
import { mountStage } from '../art/stage';
import { keepsake } from '../art/keepsakes';
import { Loft } from '../art/nook';
import { chiefName, readChief } from '../game/chief';
import { readBook } from '../game/book';
import { kinLine } from '../game/personality';
import { replay } from '../game/arcade';
import { dailyBest, standings } from '../game/daily';
import { catchScore } from '../game/catch';
import { KIN, LIGHTS, MAX_PROPS, NOOK_NAMES, PROPS, RUGS, bondName, festival, giveHeart, place, readHome, replaceHome, watchHome, roomFrom, saveHome, shift, type Room } from '../game/home';
import { postcard, savedCards, starCard, unpack, WISHES } from '../game/postcards';
import { beastName } from '../lore';
import './nook.css';

type Tab = 'home' | 'pals' | 'decor' | 'post';
const link = (url: string, icon: GlyphName, label: string, cls = '') =>
  h('a', { href: url, class: 'nk-btn ' + cls }, glyph(icon, 20), label);
function button(icon: GlyphName, text: string, action: () => void, cls = '', label = text) {
  return h('button', { type: 'button', class: 'nk-btn ' + cls, 'aria-label': label, title: label, onclick: action }, glyph(icon, 20), text);
}
const pick = (title: string, index: number, options: readonly string[], change: (n: number) => void) =>
  h('label', { class: 'nk-field' }, title, h('select', { onchange: (e: Event) => change((e.currentTarget as HTMLSelectElement).selectedIndex) },
    ...options.map((name, i) => h('option', { selected: i === index }, name))));

export function nook(ctx: Ctx): Screen {
  const visitor = ctx.route === '#/visit';
  const code = ctx.param ?? '', card = visitor ? unpack(code) : null;
  if (visitor && !card) return {
    el: h('section', { class: 'screen nook-missing' }, glyph('letter', 72), h('h1', null, 'Lost in the mail'),
      h('p', null, 'This postcard is incomplete or from another edition.'), link('#/nook', 'nook', 'My Nook', 'gold')),
    title: 'Postcard', leave() {},
  };
  let player = wallet.active?.playerId;
  const home = readHome(player), room = card?.room ?? home;
  const mine = readChief(player), look = card?.look ?? mine;
  const scene = new Loft(room, look);
  const picture = h('canvas', { class: 'stage', 'aria-label': 'Your treehouse. Use the controls beside it to pet your pal or arrange keepsakes.' });
  const placeName = h('b', null, NOOK_NAMES[room.title]);
  const caption = h('div', { class: 'nk-caption' }, h('small', null, card ? 'VISITING' : 'MY NOOK'), placeName);
  const photoBtn = button('camera', '', () => void photo(), 'photo', 'Save a photo');
  const tag = h('div', { class: 'nk-tag' }, caption, photoBtn);
  const bubble = h('p', { class: 'nk-bubble', role: 'status' });
  const sky = h('div', { class: 'nk-view' }, picture, tag, bubble);
  const tabs = h('nav', { class: 'nk-tabs', 'aria-label': 'Nook options' });
  const panel = h('section', { class: 'nk-content scrolls', 'aria-label': 'Nook activities' });
  const el = h('div', { class: 'screen nook' }, sky, h('aside', { class: 'nk-page' }, tabs, panel));
  const stage = mountStage(picture, scene, 'nook');
  let event = festival();
  const sentRun = !visitor && ctx.param?.startsWith('post.') ? ctx.param.slice(5) : undefined;
  let attachment = replay(sentRun) ? sentRun : undefined;
  const theirRun = replay(card?.run);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let tab: Tab = attachment ? 'post' : 'home', wish = attachment ? 3 : card ? 1 : 0, gone = false, warned = false;
  let line = kinLine(room.companion, 'greet', home.hearts[room.companion]);
  let drag: { id: number; x: number; y: number; index: number; start: Room } | undefined;
  let round = 0, score = 0, last = '';
  const undo: Room[] = [];
  let pending = false;
  function refreshRoom() {
    if (gone || drag || scene.playing || !pending) return;
    pending = false;
    const previous = home.companion;
    replaceHome(home, readHome(player));
    if (visitor) return;
    scene.selected = -1;
    undo.length = 0;
    petCount = home.hearts[room.companion];
    if (previous !== room.companion) line = kinLine(room.companion, 'greet', petCount);
  }
  function changed() {
    pending = true;
    if (!drag && !scene.playing) render();
  }
  let unwatch = watchHome(player, changed);

  function persist() {
    if (visitor || player !== wallet.active?.playerId) return;
    if (!saveHome(home, player) && !warned) {
      toast('NOOK SAVED FOR THIS VISIT ONLY', 'warn', 5500);
      warned = true;
    }
  }
  function speak(text: string) {
    bubble.textContent = text;
    bubble.hidden = tab !== 'home' || scene.playing;
  }
  function pet() {
    scene.resting = false;
    scene.pet();
    if (!visitor) { giveHeart(home); persist(); }
    line = kinLine(room.companion, 'pet', ++petCount);
    audio.bell(740, .08, .42);
    render();
  }
  let petCount = home.hearts[room.companion];
  const tabButtons = new Map<Tab, HTMLButtonElement>();
  const labels: [Tab, GlyphName, string][] = [['home', 'nook', 'Hang out'], ['pals','pack','Pals'], ['decor','decor','Decor'], ['post','letter','Post']];
  for (const [key, icon, label] of labels) {
    if (card && (key === 'decor' || key === 'pals')) continue;
    const b = button(icon, label, () => switchTab(key));
    tabButtons.set(key, b); tabs.append(b);
  }
  if (card) tabs.append(link('#/nook', 'home', 'My Nook'));
  function switchTab(key: Tab) {
    drag = undefined;
    scene.editing = key === 'decor';
    scene.playing = false; scene.shot = null;
    if (key !== 'decor') scene.selected = -1;
    tab = key; panel.scrollTop = 0; render();
    audio.click();
  }

  async function photo() {
    photoBtn.disabled = true;
    try {
      const canvas = await scene.photo();
      canvas.toBlob(blob => {
        if (gone) return;
        photoBtn.disabled = false;
        if (!blob) { toast('PHOTO UNAVAILABLE', 'warn'); return; }
        const url = URL.createObjectURL(blob);
        h('a', { href: url, download: 'Furrency-' + NOOK_NAMES[room.title].replaceAll(' ', '-') + '.png' }).click();
        setTimeout(() => URL.revokeObjectURL(url), 20000);
      });
    } catch { photoBtn.disabled = false; toast('ART STILL ARRIVING · TRY AGAIN', 'warn'); }
  }
  function makeCard() {
    // A reply always pictures your own Nook.
    const url = new URL(location.href);
    url.search = '';
    url.hash = '#/visit/' + postcard(home, mine, wish, attachment);
    return url.href;
  }
  async function copy() {
    const url = makeCard();
    try {
      await navigator.clipboard.writeText(url);
      if (url === makeCard()) {
        const status = panel.querySelector('.nk-copy-status');
        if (status) status.textContent = 'Invite link copied!';
      }
    }
    catch {
      const field = h('input', { value: url, readOnly: true, 'aria-label': 'Postcard link', class: 'nk-url' });
      panel.querySelector('.nk-url')?.remove();
      panel.querySelector('.nk-letter')?.append(field); field.focus(); field.select();
    }
  }
  function pin() {
    const saved = savedCards(player).includes(code);
    if (!starCard(code, player, !saved)) { toast('NO SPACE · REMOVE AN OLD CARD', 'warn'); return; }
    audio.pop(); render();
  }

  function post() {
    const run = attachment ?? (replay(sentRun) ? sentRun : dailyBest()?.code);
    const runInfo = replay(run);
    panel.append(h('h2', null, card ? 'Send a reply' : 'Postcards'),
      h('div', { class: 'nk-letter' },
        h('p', null, 'Share a snapshot of your Chief, pal and decor. Anyone with the link can visit.'),
        pick('Greeting', wish, WISHES, n => { wish = n; render(); }),
        runInfo ? h('label', { class: 'nk-run' },
          h('input', { type: 'checkbox', checked: !!attachment, onchange: () => { attachment = attachment ? undefined : run; render(); } }),
          'Include cave challenge · ' + runInfo.points + ' pts') : null,
        button('copy', 'Copy invite link', copy, 'gold'), h('small', { class: 'nk-copy-status', role: 'status' })));
    const cards = savedCards(player).map(token => ({ token, saved: unpack(token)! }));
    const entries = cards.flatMap(({saved}) => saved.run ? [{
      look: JSON.stringify(saved.look), name: chiefName(saved.look), code: saved.run,
    }] : []);
    const today = dailyBest();
    if (today) entries.push({look:'me', name:'My best', code:today.code});
    const scores = standings(entries);
    if (scores.some(row => row.name !== 'My best')) {
      panel.append(h('h3', null, 'Today’s cave'),
        h('p', { class:'nk-note' }, 'Best run per pinned look on this device. Tap a score to race it.'),
        h('div', { class:'nk-races' }, scores.map(({name, points, code}) =>
          h('a',{href:'#/arcade/'+(name==='My best'?'mole.me':code)},
            glyph('dig',17), h('span',null,name), h('b',null,points), glyph('play',16)))));
    }
    panel.append(h('h3', null, 'Pinned visits'));
    if (!cards.length) panel.append(h('p', { class: 'nk-note' }, 'Open a friend’s postcard and pin it here to visit again.'));
    for (const {token,saved} of cards) {
      panel.append(h('div', { class: 'nk-saved' },
        h('a', { href: '#/visit/' + token }, kinIcon(saved.room.companion, 44, { still: true }),
          h('span', null, chiefName(saved.look), h('small', null, NOOK_NAMES[saved.room.title]))),
        button('close', '', () => { starCard(token, player, false); render(); }, '', 'Remove ' + chiefName(saved.look))));
    }
    panel.append(h('p', { class: 'nk-note' }, 'A postcard is a picture of a room at one moment. It can’t prove who made it or change your game.'));
  }

  function finishShot(points: number) {
    if (!scene.shot) return;
    scene.shot = null;
    round++; score += points;
    if (points) { audio.bell(380 + points * 155, .12, .6); scene.pet(); }
    else { audio.thud(); scene.pet(false); }
    last = ['So close!', 'Got it!', 'Nice catch!', 'Perfect!'][points] + (points ? '  +' + points : '');
    if (round === 5 && !visitor) {
      home.firstToss ??= { kin: home.companion, score };
      home.pastimes = Math.min(99999, home.pastimes + 1);
      home.record = Math.max(home.record, score);
      giveHeart(home, 1 + Math.floor(score / 5)); persist();
      line = kinLine(room.companion, score > 6 ? 'win' : 'play', home.pastimes);
    }
    render();
  }
  scene.throwEnded = () => finishShot(0);
  function play() {
    if (scene.shot) { finishShot(catchScore(scene.shot.ball.t, reduced.matches)); return; }
    if (!scene.playing || round === 5) { round = 0; score = 0; last = ''; }
    scene.playing = true; scene.resting = false; scene.toss(round);
    audio.pop(); render();
  }
  function catchPanel() {
    const finished = round === 5;
    const debut = finished && !visitor && home.pastimes === 1;
    panel.append(h('div', { class: 'nk-play' + (finished ? ' complete' : '') + (debut ? ' debut' : '') },
      h('h2', null, finished ? score >= 12 ? 'Pawfect!' : 'Good game!' : 'Yarn toss'),
      h('strong', null, score + ' / 15'),
      h('p', { role: 'status' }, scene.shot ? 'Tap when the yarn reaches the green ring.' : last),
      h('div', { class: 'nk-tally' }, Array.from({ length: 5 }, (_, i) => h('i', { class: i < round ? 'past' : i === round && scene.shot ? 'now' : '' }))),
      button('prowl', scene.shot ? 'Catch!' : finished ? 'Play again' : 'Toss again', play, 'gold nk-catch'),
      h('small', null, finished && !visitor ? 'Best ' + home.record + ' / 15 · ' + kinLine(room.companion, score > 6 ? 'win' : 'play', round) : finished ? kinLine(room.companion, score > 6 ? 'win' : 'play', round) : 'Tap the room or press Space'),
      debut ? link('#/book/toss', 'book', 'Your new comic', 'cyan') : null,
      button('back', finished ? 'Done' : 'Leave game', () => switchTab('home'), 'text')));
  }

  function remember(before: Room) {
    undo.push(before);
    if (undo.length > 30) undo.shift();
  }
  function edit(change: () => void) {
    remember(roomFrom(room)!);
    change(); persist(); render(); audio.click();
  }
  function add(kind: number) {
    if (room.items.length >= MAX_PROPS) { toast('ROOM FULL · PUT SOMETHING AWAY', 'warn'); return; }
    edit(() => {
      room.items.push(place(kind, room.items)); scene.selected = room.items.length - 1;
      scene.pop(scene.selected);
    });
  }
  function arrangement() {
    const index = scene.selected, item = room.items[index];
    const goBack = button('undo', '', () => {
      const previous = undo.pop();
      if (previous) { Object.assign(room, previous, { companion: room.companion }); scene.selected = -1; persist(); render(); }
    }, '', 'Undo decor change');
    goBack.disabled = !undo.length;
    const label = item ? PROPS[item.kind] : 'Decorate';
    panel.append(h('div', { class: 'nk-line' }, h('h2', null, label), h('small', null, room.items.length + '/' + MAX_PROPS), goBack));
    if (item) {
      const properties = h('div', { class: 'nk-actions' },
        button('expand', ['Small','Medium','Large'][item.size], () => edit(() => { item.size = (item.size + 1) % 3; }), '', 'Change size'),
        button('mirror', 'Flip', () => edit(() => { item.flip = !item.flip; })),
        button('release', 'Remove', () => edit(() => { room.items.splice(index, 1); scene.selected = -1; }), 'rose'));
      panel.append(properties);
    }
    panel.append(h('p', { class: 'nk-note' }, item ? 'Drag it, tap a spot or use the arrow keys.' : 'Choose a keepsake, then drag it around your Nook.'));
    const things = h('div', { class: 'nk-grid' });
    PROPS.forEach((name,i) => things.append(h('button', {
      type: 'button', title: 'Place ' + name, 'aria-label': 'Place ' + name, onclick: () => add(i),
    }, keepsake(i, 59))));
    panel.append(things,
      h('div', { class: 'nk-line' },
        pick('Rug', room.rug, RUGS, v => edit(() => { room.rug = v; })),
        pick('Light', room.light, LIGHTS, v => edit(() => { room.light = v; }))),
      pick('Name', room.title, NOOK_NAMES, v => edit(() => { room.title = v; })));
    if (room.items.length) panel.append(h('h3', null, 'In your room'),
      h('div', { class: 'nk-inventory' }, ...room.items.map((it, n) => h('button', {
        'aria-pressed': String(n === index), type: 'button', onclick: () => { scene.selected = n; render(); panel.scrollTop = 0; },
      }, PROPS[it.kind]))));
  }

  function pals() {
    panel.append(h('h2', null, 'Pick a pal'), h('p', { class: 'nk-note' }, 'All 15 Kin can visit. Your pack in battle stays the same.'));
    const grid = h('div', { class: 'nk-grid buddies' });
    for (const id of KIN) {
      const hearts = home.hearts[id];
      grid.append(h('button', { type: 'button', 'aria-pressed': String(room.companion === id),
        onclick: () => {
          room.companion = id; petCount = hearts; scene.resting = false;
          line = kinLine(id, 'greet', hearts); scene.pet(); persist(); switchTab('home');
        } },
        kinIcon(id, 68, { crown: id === 1, still: true }),
        h('b', null, beastName(id)), h('small', null, glyph('fur', 12, '#ff92b1'), String(hearts))));
    }
    panel.append(grid);
  }
  function redeem() {
    if (event.id !== festival().id) { render(); return; }
    if (!home.stamps.includes(event.id)) {
      if (room.items.length >= MAX_PROPS) { switchTab('decor'); toast('MAKE ROOM FOR A GIFT', 'warn'); return; }
      home.hosts[event.id] = room.companion;
      home.stamps.push(event.id); add(event.gift); scene.selected = -1;
      line = event.line; render(); audio.coin();
    }
  }
  function hangout() {
    const hearts = home.hearts[room.companion];
    panel.append(h('div', { class: 'nk-pal' },
      kinIcon(room.companion, 68, { crown: room.companion === 1, still: true }),
      h('div', null, h('small', null, card ? 'HOSTED BY ' + chiefName(look) : bondName(hearts)),
        h('h2', null, beastName(room.companion))),
      card ? null : h('strong', { 'aria-label': hearts + (hearts === 1 ? " heart" : " hearts") }, glyph('fur', 18), String(hearts))));
    panel.append(h('div', { class: 'nk-actions' },
      button('fur', 'Pet', pet, 'rose'),
      button('prowl', 'Play catch', play, 'gold'),
      button(scene.resting ? 'wake' : 'nap', scene.resting ? 'Wake' : 'Nap', () => {
        scene.resting = !scene.resting;
        line = kinLine(room.companion, scene.resting ? 'rest' : 'greet', ++petCount);
        render(); audio.click();
      })));
    if (card) {
      panel.append(h('div', { class: 'nk-letter' },
        h('h3', null, WISHES[card.wish]),
        h('p', null, 'You’re visiting a saved postcard. Play here without changing either room.'),
        theirRun ? link('#/arcade/' + card.run, 'dig', 'Beat ' + theirRun.points + ' points', 'cyan') : null,
        button('star', savedCards(player).includes(code) ? 'Unpin' : 'Pin this visit', pin),
        button('letter', 'Reply with my Nook', () => switchTab('post'), 'gold')));
      return;
    }
    const today = dailyBest();
    const count = readBook(player).length + home.stamps.length + Number(!!home.firstToss);
    if (!home.pastimes) {
      panel.append(h('div', { class: 'nk-welcome' }, keepsake(8, 45),
        h('div', null, h('b', null, 'Your first story'),
          h('p', null, 'Play five tosses to make a comic with ' + beastName(room.companion) + '. Every score counts!'))));
    }
    panel.append(
      h('div', { class: 'nk-path' },
        h('a', { href: '#/chief' }, glyph('shirt', 25, 'var(--cyan)'), h('span', null, 'Dress up', h('small', null, chiefName(look))), glyph('go', 17)),
        h('a', { href: '#/book' }, glyph('book', 25, 'var(--yellow)'), h('span', null, 'Comic book',
          h('small', null, count ? count === 1 ? '1 memory' : count + ' memories' : 'Meet your pal')), glyph('go', 17))),
      h('div', { class: 'nk-festival' }, keepsake(event.gift, 70),
        h('div', null, h('small', null, 'THIS MONTH'), h('h3', null, event.name), h('p', null, event.line)),
        home.stamps.includes(event.id) ? link('#/book/gift-' + event.id, 'book', 'Read', 'gold') : button('call', 'Open', redeem, 'gold', 'Open gift')),
      home.pastimes ? h('a', { class:'nk-daily', href: today ? '#/arcade/mole.me' : '#/arcade/mole' },
        kinIcon(14, 46, {still:true}), h('span',null,'Daily cave',h('small',null,today ? 'Race my best · '+today.points+' pts' : 'Mole dug a new tunnel!')), glyph('go',18)) : '',
      h('div', { class: 'nk-actions nk-end' }, link('#/arcade','arcade','Arcade'),
        player ? link('#/den','den','Go to Den','cyan') : button('paw','Join a clan', () => ctx.pact(), 'cyan')),
      h('p', { class: 'nk-note fine' }, 'Decor and friendships stay on this device. ' + (player ? 'Your Den holds your live pack.' : 'Join to lead a pack on the live map.')));
  }
  function render() {
    if (gone) return;
    refreshRoom();
    event = festival();
    const focus = document.activeElement;
    const idx = panel.contains(focus) ? [...panel.querySelectorAll('button,select,input,a')].indexOf(focus!) : -1;
    const top = scene.playing ? 0 : panel.scrollTop;
    tabs.hidden = scene.playing;
    el.classList.toggle('tossing', scene.playing);
    placeName.textContent = NOOK_NAMES[room.title];
    for (const [key, b] of tabButtons) b.setAttribute('aria-pressed', String(key === tab));
    panel.replaceChildren();
    speak(line);
    if (scene.playing) catchPanel();
    else if (tab === 'home') hangout();
    else if (tab === 'decor') arrangement();
    else if (tab === 'pals') pals();
    else post();
    panel.scrollTop = top;
    if (scene.playing) panel.querySelector<HTMLButtonElement>('.nk-catch')?.focus({ preventScroll: true });
    else if (idx !== -1) panel.querySelectorAll<HTMLElement>('button,select,input,a')[idx]?.focus({ preventScroll: true });
  }

  scene.press = id => {
    if (scene.playing) { play(); return; }
    if (id === 'chief' && !visitor) { ctx.go('#/chief'); return; }
    if (id.startsWith('item-')) {
      const index = Number(id.slice(5));
      scene.pop(index); audio.pop();
      const kind = room.items[index]?.kind;
      if (kind === 3) { scene.resting = true; line = kinLine(room.companion, 'rest', ++petCount); }
      else if (kind === 8) { switchTab('home'); play(); return; }
      else if (kind === 5 && !visitor) { ctx.go('#/book'); return; }
      else if (kind === 2 && !visitor) { room.light = (room.light + 1) % 3; persist(); }
      else if (kind !== undefined) line = propLine[kind];
      speak(line); return;
    }
    if (tab !== 'home') switchTab('home');
    pet();
  };
  const point = (e: PointerEvent) => {
    const r = picture.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
  };
  picture.addEventListener('pointerdown', e => {
    if (!scene.editing || e.button !== 0 || drag) return;
    const { x,y } = point(e);
    drag = { id: e.pointerId, x, y, index: scene.at(x,y), start: roomFrom(room)! };
    if (drag.index >= 0) scene.selected = drag.index;
  });
  picture.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId || drag.index < 0) return;
    const { x,y } = point(e);
    const item = room.items[drag.index], from = drag.start.items[drag.index];
    if (!item || !from) return;
    item.x = from.x; item.y = from.y;
    scene.move(item, x-drag.x, y-drag.y);
  });
  picture.addEventListener('pointerup', e => {
    if (drag?.id !== e.pointerId) return;
    const { x,y,w,h } = point(e), selected = room.items[scene.selected];
    if (drag.index === -1 && selected && y > h * .42) shift(selected, x/w*100, y/h*100+7);
    const old = drag.start.items[scene.selected];
    if (selected && old && (old.x !== selected.x || old.y !== selected.y)) { remember(drag.start); persist(); }
    drag = undefined; render(); panel.scrollTop = 0;
  });
  picture.addEventListener('pointercancel', () => {
    if (drag) { Object.assign(room, drag.start); drag = undefined; render(); }
  });
  function keys(e: KeyboardEvent) {
    if (document.querySelector('.veil') || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement)?.closest('input,select')) return;
    if (e.code === 'Space' && scene.playing && (!(e.target instanceof HTMLButtonElement) || e.target.classList.contains('nk-catch'))) { e.preventDefault(); if (!e.repeat) play(); }
    if (e.key === 'Escape') switchTab('home');
    const item = room.items[scene.selected];
    if (scene.editing && item && !drag && e.key.startsWith('Arrow')) {
      e.preventDefault();
      edit(() => shift(item, item.x + (e.key === 'ArrowRight' ? 2 : e.key === 'ArrowLeft' ? -2 : 0),
        item.y + (e.key === 'ArrowDown' ? 2 : e.key === 'ArrowUp' ? -2 : 0)));
    }
  }
  document.addEventListener('keydown', keys);
  const off = wallet.onChange(() => {
    if (gone || player === wallet.active?.playerId) return;
    player = wallet.active?.playerId;
    // The Pact may still be open. Swap the local room in place without closing it.
    unwatch();
    pending = false;
    replaceHome(home, readHome(player));
    unwatch = watchHome(player, changed);
    Object.assign(mine, readChief(player));
    undo.length = 0;
    round = score = 0;
    last = '';
    attachment = undefined;
    warned = scene.resting = false;
    petCount = home.hearts[room.companion];
    line = kinLine(room.companion, 'greet', petCount);
    switchTab('home');
  });
  render();
  return { el, title: card ? 'VISITING' : 'NOOK', leave() { gone = true; off(); unwatch(); stage.dispose(); document.removeEventListener('keydown', keys); } };
}

const propLine = [
  'Fresh from Boar’s secret garden.', 'That one squeaks if you poke it.', 'Who needs a sunset switch?', 'Just five more minutes.',
  'Rhino reads it poetry. It’s growing.', 'Another story?', 'Badger’s on a tea break.', 'They hum in perfect harmony.',
  'Catch!', 'Ferret swears it came with the water.', 'I called dibs on the strawberry.', 'I only know one chord. It’s loud.',
  'Every color of the pack!', 'Tiny weather in a tiny world.', 'He winked at me again.', 'Quick, make a wish!',
];
