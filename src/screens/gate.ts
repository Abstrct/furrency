/* The Gate. No continuous canvas and no full roster download on the title screen. */
import { worldLabel } from '../lore';
import { h, svg, stable } from '../core/dom';
import type { Ctx, Screen } from './types';
import { glyph, type GlyphName } from '../ui/glyphs';
import { live } from '../chain/live';
import { wallet } from '../wallet/wallet';
import { audio } from '../core/audio';
import { grass } from '../grass/grass';
import { roster } from '../net/roster';
import { soundControls } from '../ui/audio-controls';
import { readHome } from '../game/home';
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
  const info = h('div', { class: 'gate-info' }, status, beat);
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
  function paintMenu() {
    stable(menu, (box) => {
      const sworn = !!wallet.active?.playerId && wallet.unlocked;
      const guest = wallet.state === 'empty' && !enlisting.running ? readHome() : null;
      const returning = !!guest && (guest.pastimes > 0 || guest.hearts.some(n => n > 0) || guest.stamps.length > 0);
      const text = returning ? 'Continue' : sworn ? 'Enter den' : wallet.state === 'locked' ? 'Unlock paw' : enlisting.running ? 'Joining…' : wallet.unlocked ? 'Continue' : 'Play now';
      const play = svg('<svg viewBox="0 0 34 36" aria-hidden="true"><path fill="#fff9de" stroke="#160e29" stroke-linejoin="round" stroke-width="4" d="M5 4Q5 1 9 3L30 16Q33 18 30 20L9 33Q5 35 5 31Z"/></svg>');
      box.append(
        h('button', { type: 'button', class: 'gate-play', onclick: () => { audio.click('pop'); if (returning) ctx.go('#/nook'); else if (sworn) ctx.go('#/den'); else ctx.pact(); } }, play, text),
        h('div', { class: 'gate-links' },
          h('a', { href: '#/chief' }, glyph('shirt', 26, 'var(--cyan)'), sworn || returning ? 'My Chief' : 'Make a Chief'),
          returning ? h('button', { type: 'button', onclick: () => ctx.pact() }, glyph('paw',24,'#ff93bb'), 'Join live') : h('a', { href: '#/nook' }, glyph('nook', 26, '#ff93bb'), 'My Nook')));
    });
  }
  const branding = h('div', { class: 'gate-brand' },
    h('h1', null, h('img', { alt: 'Furrency', src: import.meta.env.BASE_URL + 'furrency.svg', draggable: false, width: 900, height: 279 })),
    h('p', null, 'Be the Alpha'));
  const activity = h('div', { class: 'gate-news' });
  const foot = h('footer', { class: 'gate-foot' }, activity,
    h('a', { href: '#/glyphs', class: 'gate-help', 'aria-label': 'How to play' }, glyph('book', 23), h('span', null, 'How to play')),
    h('a', { href: '#/arcade', class: 'gate-rush' }, glyph('arcade', 26, 'var(--yellow)'), 'Arcade', glyph('go', 16)));
  const el = h('div', { class: 'screen gate' }, hero, glints, h('header', null, info, tools),
    h('div', { class: 'gate-main' }, branding, menu), roar, foot);

  const paintLink = () => {
    const state = live.state;
    if (status.dataset.link !== state) {
      status.dataset.link = state;
      status.replaceChildren(h('i'), state === 'live' ? 'Live' : state === 'down' ? 'Offline' : 'Linking');
    }
    beat.hidden = !live.height || state !== 'live';
    if (!beat.hidden) height.textContent = '#' + live.height.toLocaleString('en-US');
  };
  // Show new deeds at a readable pace, with a pack tip while the realm is quiet.
  let tip = 0;
  const recent: { symbol: GlyphName; message: string }[] = [];
  function showNews() {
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
  const timer = window.setInterval(showNews, 6800);
  paintMenu(); paintLink(); showNews();
  return { el, title: '', leave() {
    clearInterval(timer);
    document.removeEventListener('fullscreenchange', fit);
    offTx(); offGrass(); offBlock(); offState(); offW(); offJoin();
  } };
}
