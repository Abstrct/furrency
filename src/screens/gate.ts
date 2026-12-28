/* The Gate. No continuous canvas and no full roster download on the title screen. */
import { beastName, worldLabel } from '../lore';
import { h, svg, stable } from '../core/dom';
import type { Ctx, Screen } from './types';
import { glyph, type GlyphName } from '../ui/glyphs';
import { live } from '../chain/live';
import { wallet } from '../wallet/wallet';
import { audio } from '../core/audio';
import { grass } from '../grass/grass';
import { roster } from '../net/roster';
import { soundControls } from '../ui/audio-controls';
import { drawLantern } from '../art/paper-lantern';
import { openPact } from '../ui/pact';
import { gateProgress } from './gate-progress';
import { enlisting } from '../game/enlist';
import './gate.css';

const NEWS: Record<string, [GlyphName, string]> = {
  EventAttack: ['pounce', 'pounced on a rival!'], EventOreMine: ['dig', 'dug up a shard!'],
  EventAlphaRefine: ['forge', 'forged Alpha!'], EventOreTheft: ['snatch', 'snatched shards!'],
  EventRaid: ['prowl', 'went on the prowl.'], EventHashSuccess: ['howl', 'let out a howl!'],
  EventPlanet: ['den', 'found a den!'], EventPlayer: ['paw', 'joined the fray!'],
  struct_attack: ['pounce', 'pounced on a rival!'], raid_status: ['prowl', 'finished a prowl!'],
  fleet_arrive: ['prowl', 'arrived at a den.'], mined: ['dig', 'dug up a shard!'],
  refined: ['forge', 'forged Alpha!'], seized: ['snatch', 'snatched shards!'],
  infused: ['feed', 'fed a clan sun.'], struct_block_build_start: ['call', 'called new kin!'],
  player_consensus: ['paw', 'joined the fray!'],
};
const tips = [
  'Wake your Dig Mole three days in a row to unearth a shard.',
  'Shards can be stolen. Forge them into Alpha to keep them safe.',
  'Your Sun Lion leads the pack. Going on the prowl leaves your den exposed.',
  'Feed Alpha to a clan sun for more Glow to power your kin.',
  'Scout a rival den in Hunt before sending your pack.',
];

export function gate(ctx: Ctx): Screen {
  const status = h('span', { class: 'gate-status' });
  const height = h('b');
  const beat = h('span', { class: 'gate-beat', hidden: true }, glyph('pulse', 20), 'BEAT ', height);
  const what = h('p');
  const guide = h('dialog', { class: 'gate-guide', 'aria-labelledby': 'gate-guide-title' },
    h('div', null, h('h2', { id:'gate-guide-title' }, 'Playing solo'),
      h('button', { type:'button', 'aria-label':'Close', onclick:() => guide.close() }, glyph('close', 22))),
    what,
    h('p', null, 'Your Nook, Lantern Night, practice and the Arcade are solo games. Solo scores stay on this device.'),
    h('nav', null, h('a', { href:'#/nook' }, glyph('nook',21), 'My Nook'),
      h('a', { href:'#/lantern' }, glyph('star',21), 'Lantern Night')),
    h('small', null, 'For next time, open More in your Nook while online. Choose Offline play if available, then reopen once the files are saved.'));
  guide.addEventListener('click', e => { if (e.target === guide) guide.close(); });
  const info = h('button', { type:'button', class: 'gate-info', 'aria-haspopup':'dialog', onclick:() => guide.showModal() },
    status, beat, h('b', { 'aria-hidden':'true' }, '?'));
  const fullscreen = h('button', { class: 'ibtn', type: 'button', onclick: async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { fullscreen.hidden = true; }
  } });
  function fit() {
    const active = !!document.fullscreenElement;
    fullscreen.title = active ? 'Exit full screen' : 'Full screen';
    fullscreen.setAttribute('aria-label', fullscreen.title);
    fullscreen.replaceChildren(glyph(active ? 'shrink' : 'expand', 20));
  }
  document.addEventListener('fullscreenchange', fit);
  fit();
  const tools = h('nav', { class: 'gate-tools', 'aria-label': 'Game options' },
    soundControls().el, document.fullscreenEnabled ? fullscreen : null);
  const hero = h('div', { class: 'gate-art', 'aria-hidden': 'true' },
    h('img', { alt: '', src: import.meta.env.BASE_URL + 'sun-pack.webp', draggable: false, fetchPriority: 'high' }));
  const glints = h('div', { class: 'gate-glints', 'aria-hidden': 'true' },
    ...[[6, 17], [35, 15], [27, 85], [57, 10], [74, 21], [88, 59], [67, 81], [5, 71], [47, 52]].map(([x, y], i) =>
      h('i', { style: { left: x+'%', top: y+'%', animationDelay: -i*.67+'s' } })));
  const roar = h('button', { class: 'lion-roar', type: 'button', 'aria-label': 'Make the Sun Lion roar', onclick: () => {
    audio.howl(.09);
    const word = h('span', null, 'RAWR!');
    roar.replaceChildren(word);
    window.setTimeout(() => word.remove(), 850);
  } });
  const menu = h('div', { class: 'gate-menu' });
  const tag = h('div', { class:'gate-tag' });
  function paintMenu() {
    const player = wallet.active?.playerId;
    const sworn = !!player && wallet.unlocked;
    const guest = !player && wallet.state === 'empty' && !enlisting.running;
    // A locked Paw and an unfinished sign-up get no other profile's greeting.
    const progress = sworn || guest ? gateProgress(player) : null;
    const returning = guest && !!progress?.returning;
    stable(tag, (box) => {
      if (!progress?.count) {
        const hello = progress?.name ? 'Hey, ' + progress.name + '!' : returning || sworn ? 'Welcome back!' : 'Be the Alpha';
        box.append(h('p', null, hello));
        return;
      }
      const friends = progress.missing.map(id => beastName(id).split(' ').pop()!.toLowerCase());
      const task = friends.length ? 'Find ' + friends.map(n => n[0].toUpperCase() + n.slice(1)).join(', ') : 'Start the parade!';
      box.append(h('a', { class:'gate-trail', href:'#/lantern' },
        h('canvas', { width:112, height:112, 'aria-hidden':'true' }),
        h('span', null, h('b', null, 'Lantern Night · ' + progress.count + '/5'), h('small', null, task)), glyph('go', 22)));
    });
    const canvas = tag.querySelector('canvas');
    if (canvas && progress) {
      const c = canvas.getContext('2d')!;
      c.clearRect(0,0,112,112);
      drawLantern(c, progress.lantern, 56, 49, 80, true, 58);
    }
    stable(menu, (box) => {
      const text = sworn ? 'Enter den'
        : returning ? (progress?.count ? 'My Nook' : 'Continue')
        : wallet.state === 'locked' ? 'Unlock paw'
        : enlisting.running ? 'Joining…'
        : wallet.unlocked ? 'Continue' : 'Play now';
      const play = svg('<svg viewBox="0 0 34 36" aria-hidden="true"><path fill="#fff9de" stroke="#160e29" stroke-linejoin="round" stroke-width="4" d="M5 4Q5 1 9 3L30 16Q33 18 30 20L9 33Q5 35 5 31Z"/></svg>');
      box.append(
        h('button', { type: 'button', class: 'gate-play', 'aria-label': text === 'Continue' && returning ? 'Continue to my Nook' : text, onclick: () => {
          audio.click('pop');
          if (returning) ctx.go('#/nook');
          else if (sworn) ctx.go('#/den');
          else if (guest) openPact('play');
          else ctx.pact();
        } }, play, text),
        h('a', { class:'gate-explore', href:'#/ferry', 'aria-label':'Explore the islands on the Cloud Ferry' },
          glyph('roam', 30), 'Explore', glyph('go', 22)),
        h('div', { class: 'gate-links' },
          h('a', { href: '#/chief' }, glyph('shirt', 26, 'var(--cyan)'), sworn || returning ? 'My Chief' : 'Make a Chief'),
          guest ? h('button', { type: 'button', class:'gate-live', onclick: () => ctx.pact() }, glyph('paw',24,'#ff93bb'), 'Join live') : h('a', { href: '#/nook' }, glyph('nook', 26, '#ff93bb'), 'My Nook')));
    });
  }
  const branding = h('div', { class: 'gate-brand' },
    h('h1', null, h('img', { alt: 'Furrency', src: import.meta.env.BASE_URL + 'furrency.svg', draggable: false, width: 900, height: 279 })),
    tag);
  const activity = h('div', { class: 'gate-news' });
  const foot = h('footer', { class: 'gate-foot' }, activity,
    h('a', { href: '#/glyphs', class: 'gate-help', 'aria-label': 'How to play' }, glyph('book', 23), h('span', null, 'How to play')),
    h('a', { href: '#/arcade', class: 'gate-rush' }, glyph('arcade', 26, 'var(--yellow)'), 'Arcade', glyph('go', 16)));
  const el = h('div', { class: 'screen gate' }, hero, glints, h('header', null, info, tools),
    h('div', { class: 'gate-main' }, branding, menu), roar, foot, guide);

  const paintLink = () => {
    const state = live.state === 'live' && !live.receivingBlocks ? 'connecting' : live.state;
    if (status.dataset.link !== state) {
      status.dataset.link = state;
      status.replaceChildren(h('i'), state === 'live' ? 'Live' : state === 'down' ? 'Offline' : 'Linking');
      info.setAttribute('aria-label', status.textContent + ' · What can I play?');
      what.textContent = state === 'live' ? 'The pack is online. A Paw lets you join a clan and raid live.' :
        'Live clans and raids need a connection. We’ll keep trying while you play.';
      showNews();
    }
    beat.hidden = !live.height || state !== 'live';
    if (!beat.hidden) height.textContent = '#' + live.height.toLocaleString('en-US');
  };
  // Show new deeds at a readable pace, with a pack tip while the realm is quiet.
  let tip = 0;
  const recent: { symbol: GlyphName; message: string }[] = [];
  function showNews() {
    if (!live.receivingBlocks) {
      activity.replaceChildren(h('b', null, glyph('nook',19), 'Solo'), h('span', null, 'Play in your Nook or the Arcade while the pack reconnects.'));
      return;
    }
    const event = recent.shift();
    activity.replaceChildren(
      h('b', null, glyph(event?.symbol || 'glow', 19), event ? 'World' : 'Tip'),
      h('span', null, event?.message || tips[tip++ % tips.length]));
  }
  function say(key: string, id: string) {
    if (!NEWS[key]) return;
    const [symbol, action] = NEWS[key];
    const name = worldLabel(roster.get(id)?.name) || (/^1-\d+$/.test(id) ? 'Chief ' + id.slice(2) : 'A chief');
    recent.push({ symbol, message: name + ' ' + action });
    if (recent.length > 5) recent.shift();
  }
  const offGrass = grass.on({ kind: ['planet', 'inventory', 'player'] }, (e) => {
    const key = e.kind === 'inventory' ? String(e.data.action || e.category) : e.category;
    if (key === 'raid_status' && e.detail.status !== 'raidSuccessful') return;
    say(key, String(e.detail.attackerPlayerId || e.playerId || ''));
  });
  const offTx = live.onTx((tx) => {
    if (grass.state === 'live') return;
    for (const e of tx.events) {
      if (!NEWS[e.type]) continue;
      const d = (e.data && typeof e.data === 'object' ? Object.values(e.data)[0] : null) as Record<string, unknown> | null;
      say(e.type, String(d?.attackerPlayerId || d?.playerId || d?.thiefPlayerId || d?.owner || ''));
      break;
    }
  });
  const offState = live.onState(paintLink), offBlock = live.onBlock(paintLink);
  const offW = wallet.onChange(paintMenu), offJoin = enlisting.onChange(paintMenu);
  const storage = (event: StorageEvent) => {
    if (!event.key || /^furrency\.(chief|nook|lantern|shelf|guest|cup)\.v1(\.|$)/.test(event.key)) paintMenu();
  };
  window.addEventListener('storage', storage);
  const timer = window.setInterval(showNews, 6800);
  paintMenu(); paintLink();
  return { el, title: '', leave() {
    clearInterval(timer);
    window.removeEventListener('storage', storage);
    guide.close();
    document.removeEventListener('fullscreenchange', fit);
    offTx(); offGrass(); offBlock(); offState(); offW(); offJoin();
  } };
}
