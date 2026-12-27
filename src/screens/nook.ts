import type { Ctx, Screen } from './types';
import { h, toast } from '../core/dom';
import { audio } from '../core/audio';
import { playCovered, watchPlayFocus } from '../core/play-focus';
import { glyph, type GlyphName } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { wallet } from '../wallet/wallet';
import { mountStage } from '../art/stage';
import { keepsake } from '../art/keepsakes';
import { Loft } from '../art/nook';
import { chiefName, readChief } from '../game/chief';
import { readBook } from '../game/book';
import { readFestival, watchFestival } from '../game/lantern';
import { hasCup, sessionCup, watchCup } from '../game/cup-storage';
import { kinLine } from '../game/personality';
import { replay } from '../game/arcade';
import { dailyBest, latestRun, standings } from '../game/daily';
import { catchFeedback, catchScore } from '../game/catch';
import { choicesFor, favors, nextPal, offer } from '../game/favors';
import { KIN, LIGHTS, MAX_PROPS, NOOK_NAMES, PROPS, RUGS, bondName, festival, giveHeart, homeSessionOnly, place, readHome, replaceHome, watchHome, roomFrom, saveHome, shift, type Room } from '../game/home';
import { guestSessionOnly, rememberGuest } from './gate-progress';
import { postcard, savedCards, shelfKey, pinsSessionOnly, starCard, unpack, WISHES } from '../game/postcards';
import { beastName } from '../lore';
import { closeButton, openPhoto } from './souvenir';
import './nook.css';

type Tab = 'home' | 'pals' | 'decor' | 'post';
// Keep a place in Hang out for one trip. Never save an invite, replay or visitor URL.
let bookmark: { owner?: string; top: number; link: string; keyboard: boolean } | undefined;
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
  const back = !visitor && !ctx.param && bookmark?.owner === wallet.active?.playerId ? bookmark : undefined;
  bookmark = undefined;
  const code = ctx.param ?? '', card = visitor ? unpack(code) : null;
  if (visitor && !card) return {
    el: h('section', { class: 'screen nook-missing' }, glyph('letter', 72), h('h1', null, 'Lost in the mail'),
      h('p', null, 'This postcard is incomplete or from another edition.'), link('#/nook', 'nook', 'My Nook', 'gold'),
      link('#/pairs/sample','camera','Try a sample photo')),
    title: 'Postcard', leave() {},
  };
  let player = wallet.active?.playerId;
  const home = readHome(player), room = card?.room ?? home;
  const mine = readChief(player), look = card?.look ?? mine;
  const scene = new Loft(room, look);
  let night=updateLantern();
  function updateLantern() {
    const night=readFestival(player);
    scene.paradeLight=!visitor && night.invited.length===5 ? night.lantern : undefined;
    return night;
  }
  function nightChanged() {
    night=updateLantern();
    if(!visitor && !scene.playing && !drag && tab==='home' && !favorOpen) render();
  }
  let unwatchNight=watchFestival(player,nightChanged);
  const picture = h('canvas', { class: 'stage', 'aria-label': 'Your treehouse. Use the controls beside it to pet your pal or arrange keepsakes.' });
  const placeName = h('b', null, NOOK_NAMES[room.title]);
  const scope=h('small',{role:'status'});
  const caption = h('div', { class: 'nk-caption' }, scope, placeName);
  const photoBtn = button('camera', '', () => void photo(), 'photo', 'Save a photo');
  const tag = h('div', { class: 'nk-tag' }, caption, photoBtn);
  const bubble = h('p', { class: 'nk-bubble', role: 'status' });
  const sky = h('div', { class: 'nk-view' }, picture, tag, bubble);
  const prize = h('div',{class:'nk-cup-prize', role:'img', hidden:true});
  const cup = h('a',{class:'nk-cup', href:'#/cup'});
  if (!visitor) sky.append(prize);
  const tabs = h('nav', { class: 'nk-tabs', 'aria-label': 'Nook options' });
  const panel = h('section', { class: 'nk-content scrolls', 'aria-label': 'Nook activities' });
  const el = h('div', { class: 'screen nook' }, sky, h('aside', { class: 'nk-page' }, tabs, panel));
  const desk = h('dialog',{ class:'nk-proof', 'aria-label':'Preview' });
  desk.onclose = () => { if (!desk.open) desk.replaceChildren(); };
  desk.onclick = e => { if (e.target === desk) desk.close(); };
  el.append(desk);
  let previewId = 0;
  const stage = mountStage(picture, scene, 'nook');
  let event = festival();
  const sentRun = !visitor && ctx.param?.startsWith('post.') ? ctx.param.slice(5) : undefined;
  let attachment = replay(sentRun) ? sentRun : undefined;
  const theirRun = replay(card?.run);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let tab: Tab = attachment || (!visitor && ctx.param==='post') ? 'post' : 'home', wish = attachment ? 3 : card ? 1 : 0, gone = false;
  let line = kinLine(room.companion, 'greet', home.hearts[room.companion]);
  let drag: { id: number; x: number; y: number; index: number; start: Room } | undefined;
  let round = 0, score = 0, last = '';
  const undo: Room[] = [];
  const redo: Room[] = [];
  let favorOpen = !visitor && ctx.param === 'favor', hint = false;
  scene.playing = !visitor && ctx.param === 'catch';
  let findCard = '', removed = '';
  let pending = false;
  // Keep the prize outside the furniture list and all public postcards.
  // Only a local run can trigger a replay check and a trophy illustration.
  let cupRevision = 0;
  function cupChanged() {
    const revision = ++cupRevision, owner = player;
    prize.hidden = true;
    prize.replaceChildren();
    prize.removeAttribute('aria-label');
    if (visitor) return;
    function describe(note: string, value: string) {
      cup.replaceChildren(glyph('king',27),h('span',null,'Moonberry Cup',
        h('small',null,note,sessionCup(owner)?' · This tab only':'')),h('b',null,value),glyph('go',16));
    }
    if (!hasCup(owner)) { describe('Six solo duels for a trophy','0/6'); return; }
    describe('Return to the tournament','');
    const stale = () => gone || revision !== cupRevision || owner !== wallet.active?.playerId;
    requestAnimationFrame(async () => {
      if (stale()) return;
      try {
        const { cupStanding } = await import('../game/cup-shelf');
        if (stale()) return;
        const { won, medals, resume, next, improve } = cupStanding(owner);
        const task = resume !== undefined ? 'Resume duel ' + (resume+1)
          : next >= 0 ? 'Try duel ' + (next+1)
          : improve >= 0 ? 'Improve duel ' + (improve+1) : 'Take a photo';
        describe(won===6 ? mine.name + ' won! ' + task : task, won===6 ? '★ '+medals+'/18' : won+'/6');
        if (won !== 6) return;
        const { drawTrophy } = await import('../art/cup-prize');
        if (stale()) return;
        const picture = h('canvas',{width:288,height:288});
        drawTrophy(picture.getContext('2d')!,144,144,270,mine);
        prize.setAttribute('aria-label',mine.name+'’s Moonberry Cup trophy');
        prize.replaceChildren(picture,h('b',null,mine.name));
        prize.hidden = false;
      } catch { /* An unavailable optional chapter must not interrupt a visit. */ }
    });
  }
  let unwatchCup = watchCup(player,cupChanged);
  cupChanged();
  function refreshRoom() {
    if (gone || drag || scene.playing || !pending) return;
    pending = false;
    const previous = home.companion;
    replaceHome(home, readHome(player));
    if (visitor) return;
    scene.selected = -1;
    undo.length = redo.length = 0;
    petCount = home.hearts[room.companion];
    if (previous !== room.companion) {
      favorOpen = hint = false;
      line = kinLine(room.companion, 'greet', petCount);
    }
  }
  function changed() {
    pending = true;
    if (!drag && !scene.playing) render();
  }
  let unwatch = watchHome(player, changed);
  function shelfChanged(event: StorageEvent) {
    if (event.key !== null && event.key !== shelfKey(player)) return;
    if (tab === 'post' || (visitor && !scene.playing)) render();
  }
  window.addEventListener('storage', shelfChanged);

  function storageLabel() {
    const limited = !visitor && (homeSessionOnly(player) || (!player && guestSessionOnly()));
    const text=visitor?'VISITING':limited?'THIS TAB ONLY':'MY NOOK';
    if(scope.textContent!==text) scope.textContent=text;
    scope.classList.toggle('nk-unsaved',limited);
  }
  function persist() {
    if (visitor || player !== wallet.active?.playerId) return;
    if (saveHome(home,player) && !player && guestSessionOnly()) rememberGuest();
    storageLabel();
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
  else tabs.append(h('a', { class:'nk-btn nk-explore', href:'#/ferry', 'aria-label':'Explore the islands on the Cloud Ferry' },
    glyph('roam',22), 'Explore'));
  function switchTab(key: Tab) {
    if (!visitor && (location.hash === '#/nook/catch' || location.hash === '#/nook/favor')) {
      history.replaceState(history.state, '', '#/nook');
    }
    drag = undefined;
    favorOpen = hint = false;
    scene.editing = key === 'decor';
    scene.playing = scene.paused = false; scene.shot = null;
    if (key !== 'decor') scene.selected = -1;
    tab = key; panel.scrollTop = 0; render();
    audio.click();
  }

  async function photo(invite = false) {
    if (desk.open || photoBtn.disabled) return;
    const ticket = ++previewId;
    pauseThrow();
    photoBtn.disabled = true;
    try {
      const link = invite ? makeCard() : '';
      const view = invite ? unpack(link.split('#/visit/')[1]) : null;
      if (invite && !view) throw Error('Card unavailable');
      const source = view ? new Loft(view.room,view.look) : scene;
      const [canvas] = await Promise.all([source.photo(), document.fonts.ready]);
      if (gone || ticket !== previewId) return;
      desk.setAttribute('aria-label', invite ? 'Postcard preview' : 'Photo booth');
      if (!view) {
        openPhoto(desk,canvas,{title:room.title, companion:room.companion});
        return;
      }
      canvas.setAttribute('role','img');
      canvas.setAttribute('aria-label',chiefName(view.look)+' with '+beastName(view.room.companion));
      const run = replay(view.run);
      const note = h('small', { class:'nk-copy-status', role:'status' });
      desk.replaceChildren(h('div',{class:'nk-proof-art'},canvas),
        h('div',{class:'nk-proof-tools'},
          h('header',null,h('h2',null,'Your postcard'),closeButton(desk)),
          h('div',{class:'nk-preview'}, h('p',null,WISHES[view.wish]),
            h('b',null,NOOK_NAMES[view.room.title]), h('span',null,chiefName(view.look)+' & '+beastName(view.room.companion)),
            run ? h('span',null,'Cave challenge · '+run.points+' pts') : null),
          button('copy','Copy invite link',()=>void copy(link,desk),'gold'),note));
      desk.showModal();
    } catch { if (!gone) toast('ART STILL ARRIVING · TRY AGAIN', 'warn'); }
    finally { if (ticket === previewId) photoBtn.disabled = false; }
  }
  function makeCard() {
    // A reply always pictures your own Nook.
    const url = new URL(location.href);
    url.search = '';
    url.hash = '#/visit/' + postcard(home, mine, wish, attachment);
    return url.href;
  }
  async function copy(url = makeCard(), target: HTMLElement = panel) {
    try {
      await navigator.clipboard.writeText(url);
      if (target === desk || url === makeCard()) {
        const status = target.querySelector('.nk-copy-status');
        if (status) status.textContent = 'Invite link copied!';
      }
    }
    catch {
      const field = h('input', { value: url, readOnly: true, 'aria-label': 'Postcard link', class: 'nk-url' });
      target.querySelector('.nk-url')?.remove();
      target.querySelector('.nk-letter, .nk-proof-tools')?.append(field); field.focus(); field.select();
    }
  }
  function pin() {
    const saved = savedCards(player).includes(code);
    if (!starCard(code, player, !saved)) { pinError(); return; }
    if (pinsSessionOnly(player)) toast('PIN CHANGES SAVED FOR THIS VISIT ONLY','warn');
    audio.pop(); render();
  }
  function pinError() {
    toast(savedCards(player).length >= 24 ? 'SHELF FULL · REMOVE A CARD FIRST' : 'PINS UNAVAILABLE · CHECK BROWSER STORAGE', 'warn');
  }

  function pinned(cards: {token:string; saved:NonNullable<ReturnType<typeof unpack>>}[]) {
    const grid = h('div', {class:'nk-pins'});
    panel.append(h('h3', null, 'Pinned visits' + (cards.length ? ' · '+cards.length+'/24' : '')));
    if (pinsSessionOnly(player)) panel.append(h('small',{role:'status'},'Pin changes are saved for this visit only.'));
    function update() {
      const terms = findCard.toLowerCase().trim().split(/\s+/);
      const rows = cards.filter(({saved:s}) => {
        const words = [chiefName(s.look), beastName(s.room.companion), NOOK_NAMES[s.room.title], WISHES[s.wish], s.run ? 'cave' : ''].join(' ').toLowerCase();
        return terms.every(term => words.includes(term));
      });
      grid.replaceChildren();
      if (!rows.length) grid.append(h('p', {class:'nk-note', role:'status'},
        cards.length ? 'No matches. Try a pal or a Nook name.' : 'Pin a friend’s postcard when you visit. Their photo button will appear here.'));
      for (const {token,saved} of rows) {
        const name = chiefName(saved.look);
        grid.append(h('div', { class: 'nk-saved' },
          h('a', { href: '#/visit/' + token }, kinIcon(saved.room.companion, 44, { still: true }),
            h('span', null, name, h('small', null, NOOK_NAMES[saved.room.title]), h('small', null, beastName(saved.room.companion)))),
          h('a',{href:'#/pairs/'+token, class:'nk-btn nk-duo', 'aria-label':'Pose with '+name,title:'Pose with '+name},glyph('camera',20)),
          token === cards[0].token ? null : button('star','',() => {
            if (!starCard(token,player,true)) { pinError(); return; }
            findCard = ''; render(); audio.pop();
            panel.querySelector('.nk-pins')?.scrollIntoView({block:'start'});
          }, '', 'Move ' + name + ' to top'),
          button('close', '', () => {
            if (!starCard(token, player, false)) { pinError(); return; }
            removed = token; render();
          }, '', 'Remove ' + name)));
      }
    }
    if (cards.length > 1 || findCard) {
      const field = h('input',{class:'nk-url',type:'search',placeholder:'Search Chief, pal or room',value:findCard, 'aria-label':'Search pinned visits'});
      field.oninput = () => { findCard = field.value; update(); };
      panel.append(field);
    }
    if (removed) panel.append(button('undo','Undo unpin',() => {
      if (!starCard(removed,player,true)) { pinError(); return; }
      removed = findCard = ''; render();
    }));
    panel.append(grid); update();
  }

  function post() {
    const today = dailyBest(), latest = latestRun();
    const runs = [...new Set([today?.code, latest?.code, sentRun, attachment].filter((c):c is string => !!c && !!replay(c)))];
    const choices = ['No challenge', ...runs.map(c => {
      const label = c === today?.code ? 'Today’s best' : c === latest?.code ? 'Last run' : 'Selected run';
      return label + ' · ' + replay(c)!.points + ' pts';
    })];
    panel.append(h('h2', null, card ? 'Send a reply' : 'Postcards'),
      h('div', { class: 'nk-letter' },
        h('p', null, 'Share a snapshot of your Chief, pal and decor. Anyone with the link can visit.'),
        pick('Greeting', wish, WISHES, n => { wish = n; render(); }),
        runs.length ? pick('Cave challenge', runs.indexOf(attachment ?? '')+1, choices, n => { attachment = runs[n-1]; render(); }) : null,
        h('div',{ class:'nk-actions' }, button('expand', 'Preview', () => void photo(true)),
          button('copy', 'Copy invite link', () => void copy(), 'gold')), h('small', { class: 'nk-copy-status', role: 'status' })));
    const cards = savedCards(player).map(token => ({ token, saved: unpack(token)! }));
    panel.append(card ? link('#/pairs/'+code,'camera','Pose with '+card.look.name,'cyan') :
      h('a',{class:'nk-sample',href:'#/pairs/sample'},glyph('camera',28),
        h('span',null,'Photo for two',h('small',null,'Try it with Miso, a sample Chief, or make a photo invite.')),glyph('go',17)));
    const entries = cards.flatMap(({saved}) => saved.run ? [{
      look: JSON.stringify(saved.look), name: chiefName(saved.look), code: saved.run,
    }] : []);
    if (today) entries.push({look:'me', name:'My best', code:today.code});
    const scores = standings(entries);
    if (scores.some(row => row.name !== 'My best')) {
      panel.append(h('h3', null, 'Today’s cave'),
        h('p', { class:'nk-note' }, 'Best run per pinned look on this device. Tap a score to race it.'),
        h('div', { class:'nk-races' }, scores.map(({name, points, code}) =>
          h('a',{href:'#/arcade/'+(name==='My best'?'mole.me':code)},
            glyph('dig',17), h('span',null,name), h('b',null,points), glyph('play',16)))));
    }
    pinned(cards);
    if(!visitor) panel.append(link('#/curling','star','Team up in Star Curling','cyan'));
    panel.append(h('p', { class: 'nk-note' }, 'A postcard is a picture of a room at one moment. It can’t prove who made it or change your game.'));
  }

  function finishShot() {
    if (!scene.shot) return;
    const timing = scene.shot.ball.t;
    const points = catchScore(timing, reduced.matches);
    scene.shot = null;
    round++; score += points;
    if (points) { audio.bell(380 + points * 155, .12, .6); scene.pet(); }
    else { audio.thud(); scene.pet(false); }
    last = catchFeedback(timing, reduced.matches);
    if (round === 5 && !visitor) {
      home.firstToss ??= { kin: home.companion, score };
      home.pastimes = Math.min(99999, home.pastimes + 1);
      home.record = Math.max(home.record, score);
      giveHeart(home, 1 + Math.floor(score / 5)); persist();
      line = kinLine(room.companion, score > 6 ? 'win' : 'play', home.pastimes);
    }
    render();
  }
  scene.throwEnded = finishShot;
  function pauseThrow() {
    if (!scene.shot || scene.paused) return;
    scene.paused = true;
    render();
  }
  const stopWatching = watchPlayFocus(pauseThrow);
  function play() {
    if (playCovered()) return;
    if (scene.paused) { scene.paused = false; render(); return; }
    if (scene.shot) { finishShot(); return; }
    if (!scene.playing || round === 5) { round = 0; score = 0; last = ''; }
    scene.playing = true; scene.resting = false; scene.toss(round);
    audio.pop(); render();
  }
  function catchPanel() {
    const finished = round === 5;
    const ready = !round && !scene.shot;
    const debut = finished && !visitor && home.pastimes === 1;
    panel.append(h('div', { class: 'nk-play' + (finished ? ' complete' : '') + (debut ? ' debut' : '') },
      h('h2', null, finished ? score >= 12 ? 'Pawfect!' : 'Good game!' : 'Yarn toss'),
      h('strong', null, score + ' / 15'),
      h('p', { role: 'status' }, ready ? 'Toss the yarn. Catch it in the ring!' : scene.paused ? 'Throw paused. Your yarn is right where you left it.' : scene.shot ? 'Tap when the yarn reaches the ring.' : last),
      h('div', { class: 'nk-tally' }, Array.from({ length: 5 }, (_, i) => h('i', { class: i < round ? 'past' : i === round && scene.shot ? 'now' : '' }))),
      button(ready || scene.paused ? 'play' : 'prowl', ready ? 'Toss yarn' : scene.paused ? 'Resume throw' : scene.shot ? 'Catch!' : finished ? 'Play again' : 'Toss again', play, 'gold nk-catch'),
      h('small', null, finished && !visitor ? 'Best ' + home.record + ' / 15 · ' + kinLine(room.companion, score > 6 ? 'win' : 'play', round) : finished ? kinLine(room.companion, score > 6 ? 'win' : 'play', round) : 'Tap the room or press Space'),
      debut ? link('#/book/toss', 'book', 'Your new comic', 'cyan') : null,
      finished && card ? link('#/pairs/'+code,'camera','Pose with '+card.look.name,'cyan') : null,
      button('back', finished ? 'Done' : 'Leave game', () => switchTab('home'), 'text')));
  }

  function remember(before: Room) {
    redo.length = 0;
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
  function travel(from: Room[], to: Room[]) {
    if (drag) return;
    const state = from.pop();
    if (!state) return;
    to.push(roomFrom(room)!);
    Object.assign(room, state, { companion: room.companion });
    scene.selected = -1;
    persist(); render(); audio.click();
  }
  function arrangement() {
    const index = scene.selected, item = room.items[index];
    const goBack = button('undo', '', () => travel(undo,redo), 'history', 'Undo decor change');
    const forward = button('redo', '', () => travel(redo,undo), 'history', 'Redo decor change');
    goBack.disabled = !undo.length;
    forward.disabled = !redo.length;
    const label = item ? PROPS[item.kind] : 'Decorate';
    panel.append(h('div', { class: 'nk-line nk-dec-head' }, h('h2', null, label), h('small', null, room.items.length + '/' + MAX_PROPS), goBack, forward));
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

  function choosePal(id: number) {
    room.companion = id; petCount = home.hearts[id]; scene.resting = false;
    line = kinLine(id, 'greet', petCount); scene.pet(); persist(); switchTab('home');
  }
  function startFavor() {
    if (visitor) return;
    favorOpen = true; hint = false; scene.resting = false;
    panel.scrollTop = 0; render(); audio.pop();
    panel.querySelector<HTMLElement>('button')?.focus({ preventScroll:true });
  }
  function giveProp(kind: number) {
    if (!favorOpen || visitor || home.ribbons.includes(room.companion)) return;
    if (!offer(home, kind)) {
      hint = true; audio.click(); render(); return;
    }
    line = favors[room.companion].thanks;
    scene.pet(); persist(); audio.coin(); render();
    panel.scrollTop = 0;
    panel.querySelector<HTMLElement>('button')?.focus({preventScroll:true});
  }
  function favorPanel() {
    const id = room.companion, wish = favors[id];
    const earned = home.ribbons.includes(id);
    const next = nextPal(home);
    speak(earned ? wish.thanks : wish.ask);
    const exit = button('back','Hang out',() => switchTab('home'),'text');
    if (earned) {
      panel.append(h('div',{class:'nk-award'},
        h('div',{class:'nk-medal'},keepsake(wish.prop,74)),
        h('div',{role:'status'},h('small',null,'FRIENDSHIP RIBBON · '+home.ribbons.length+'/15'),
          h('h2',null,wish.title),h('p',null,beastName(id)))),
        h('div',{class:'nk-actions nk-follow'}, exit, link('#/book/favor-'+id,'book','Comic','cyan'),
          next ? button('go','Next favor',() => {
          choosePal(next); startFavor();
        },'gold') : button('ribbon','All ribbons',() => switchTab('pals'),'gold')));
      return;
    }
    panel.append(h('div',{class:'nk-wish'},
      h('h3',null,'A little favor'),
      h('p',{role:'status'},hint ? wish.hint : 'Pick a gift for ' + beastName(id)),
      h('div',{class:'nk-choices'},choicesFor(id).map(kind =>
        h('button',{type:'button','aria-label':'Offer '+PROPS[kind],onclick:() => giveProp(kind)},
          keepsake(kind,78), h('b',null,PROPS[kind])))),
      h('div',{class:'nk-actions'},exit,
        button('star','Hint',() => { hint = true; render(); },'text'))));
  }
  function pals() {
    panel.append(h('div',{class:'nk-line'}, h('h2', null, 'Pick a pal'),
      h('span',{class:'nk-rank'},glyph('ribbon',20),home.ribbons.length+'/15')),
      h('p', { class: 'nk-note' }, 'Help each pal with a favor to collect their ribbon. Your battle pack stays the same.'));
    const grid = h('div', { class: 'nk-grid buddies' });
    for (const id of KIN) {
      const hearts = home.hearts[id];
      const ribbon = home.ribbons.includes(id);
      grid.append(h('button', { type: 'button', 'aria-pressed': String(room.companion === id), onclick: () => choosePal(id) },
        ribbon ? h('span',{class:'nk-pin',title:favors[id].title,'aria-label':favors[id].title+' ribbon'},glyph('ribbon',23)) : null,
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
      panel.append(link('#/pairs/'+code,'camera','Pose with '+card.look.name,'cyan'),
        h('div', { class: 'nk-letter' },
        h('h3', null, WISHES[card.wish]),
        h('p', null, 'You’re visiting a saved postcard. Play here without changing either room.'),
        theirRun ? link('#/arcade/' + card.run, 'dig', 'Beat ' + theirRun.points + ' points', 'cyan') : null,
        button('star', savedCards(player).includes(code) ? 'Unpin' : 'Pin this visit', pin),
        button('letter', 'Reply with my Nook', () => switchTab('post'), 'gold')));
      return;
    }
    const today = dailyBest();
    const count = readBook(player).length + home.stamps.length + home.ribbons.length + Number(!!home.firstToss);
    panel.append(h('a',{class:'nk-passport',href:'#/passport'},
      glyph('roam',26),h('span',null,'Passport',h('small',null,'Collect stamps from six stops')),glyph('go',17)),
      h('a',{class:'nk-night',href:'#/lantern'},
      glyph('star',27),h('span',null,'Lantern Night',
        h('small',null,night.invited.length===5?'Light the sky with your pals':'Invite five friends to the parade')),
      h('b',null,night.invited.length+'/5'),glyph('go',16)),cup);
    if (!home.pastimes) {
      panel.append(h('div', { class: 'nk-welcome' }, keepsake(8, 45),
        h('div', null, h('b', null, 'Your first story'),
          h('p', null, 'Play five tosses to make a comic with ' + beastName(room.companion) + '. Every score counts!'))));
    }
    const earned = home.ribbons.includes(room.companion);
    panel.append(
      h('button', {class:'nk-favor', type:'button', onclick:startFavor},
        glyph('ribbon', 27), h('span',null,earned ? favors[room.companion].title : 'A little favor',
          h('small',null,earned ? 'View your friendship ribbon' : 'Pick a present for your pal')),
        h('b',null,home.ribbons.length+'/15'), glyph('go',16)),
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
    tabs.hidden = scene.playing || favorOpen;
    el.classList.toggle('tossing', scene.playing);
    el.classList.toggle('wishing', favorOpen);
    sky.classList.toggle('nk-hangout', !scene.playing && !favorOpen && tab==='home');
    placeName.textContent = NOOK_NAMES[room.title];
    storageLabel();
    for (const [key, b] of tabButtons) b.setAttribute('aria-pressed', String(key === tab));
    panel.replaceChildren();
    speak(line);
    if (scene.playing) catchPanel();
    else if (favorOpen) favorPanel();
    else if (tab === 'home') hangout();
    else if (tab === 'decor') arrangement();
    else if (tab === 'pals') pals();
    else post();
    panel.scrollTop = top;
    if (scene.playing && !playCovered()) panel.querySelector<HTMLButtonElement>('.nk-catch')?.focus({ preventScroll: true });
    else if (idx !== -1 && !playCovered()) panel.querySelectorAll<HTMLElement>('button,select,input,a')[idx]?.focus({ preventScroll: true });
  }

  scene.press = id => {
    if (scene.playing) { play(); return; }
    if (favorOpen) {
      if (id.startsWith('item-')) {
        const prop = room.items[Number(id.slice(5))];
        if (prop) giveProp(prop.kind);
      }
      return;
    }
    if (id === 'lantern' && !visitor) { ctx.go('#/lantern'); return; }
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
    if (e.defaultPrevented || playCovered() || e.altKey || (e.target as HTMLElement)?.closest('input,select,textarea,[contenteditable]')) return;
    if (e.ctrlKey || e.metaKey) {
      if (scene.editing && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) travel(redo,undo); else travel(undo,redo);
      }
      return;
    }
    if (e.code === 'Space' && scene.playing && (!(e.target instanceof HTMLButtonElement) || e.target.classList.contains('nk-catch'))) { e.preventDefault(); if (!e.repeat) play(); }
    if (e.key === 'Escape') switchTab('home');
    const item = room.items[scene.selected];
    if (scene.editing && item && !drag && e.key.startsWith('Arrow')) {
      e.preventDefault();
      edit(() => shift(item, item.x + (e.key === 'ArrowRight' ? 2 : e.key === 'ArrowLeft' ? -2 : 0),
        item.y + (e.key === 'ArrowDown' ? 2 : e.key === 'ArrowUp' ? -2 : 0)));
    }
  }
  document.addEventListener('keydown', keys, true);
  const off = wallet.onChange(() => {
    if (gone || player === wallet.active?.playerId) return;
    previewId++; desk.close(); photoBtn.disabled = false;
    player = wallet.active?.playerId;
    // The Pact may still be open. Swap the local room in place without closing it.
    unwatch();
    unwatchNight(); night=updateLantern(); unwatchNight=watchFestival(player,nightChanged);
    pending = false;
    replaceHome(home, readHome(player));
    unwatch = watchHome(player, changed);
    Object.assign(mine, readChief(player));
    unwatchCup(); unwatchCup = watchCup(player,cupChanged); cupChanged();
    undo.length = redo.length = 0;
    round = score = 0;
    last = '';
    attachment = undefined;
    findCard = removed = '';
    scene.resting = false;
    petCount = home.hearts[room.companion];
    line = kinLine(room.companion, 'greet', petCount);
    switchTab('home');
  });
  render();
  return { el, title: card ? 'VISITING' : 'NOOK', enter() {
    if (!back) return;
    panel.scrollTop = back.top;
    const target = el.querySelector<HTMLAnchorElement>('a[href="'+back.link+'"]');
    if (target) requestAnimationFrame(() => {
      if (gone || back.owner !== player || document.activeElement !== panel) return;
      if (panel.contains(target)) target.scrollIntoView({block:'nearest',behavior:'instant'});
      if (back.keyboard) target.focus({preventScroll:true});
    });
  }, leave() {
    if (!visitor && tab === 'home' && !scene.playing && !favorOpen &&
        ['#/ferry','#/lantern','#/cup','#/arcade','#/chief','#/book','#/passport'].includes(location.hash)) {
      bookmark = { owner:player, top:panel.scrollTop, link:location.hash, keyboard:!!document.activeElement?.matches('a:focus-visible') };
    }
    gone = true; desk.close(); off(); unwatch(); unwatchNight(); unwatchCup(); stopWatching(); stage.dispose();
    window.removeEventListener('storage',shelfChanged);
    document.removeEventListener('keydown', keys, true);
  } };
}

const propLine = [
  'Fresh from Boar’s secret garden.', 'That one squeaks if you poke it.', 'Who needs a sunset switch?', 'Just five more minutes.',
  'Rhino reads it poetry. It’s growing.', 'Another story?', 'Badger’s on a tea break.', 'They hum in perfect harmony.',
  'Catch!', 'Ferret swears it came with the water.', 'I called dibs on the strawberry.', 'I only know one chord. It’s loud.',
  'Every color of the pack!', 'Tiny weather in a tiny world.', 'He winked at me again.', 'Quick, make a wish!',
];
