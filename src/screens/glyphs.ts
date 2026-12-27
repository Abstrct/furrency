/* Short playable routes through the rules, with a searchable reference below. */
import './fieldguide.css';
import { h } from '../core/dom';
import { audio } from '../core/audio';
import type { Ctx, Screen } from './types';
import { glyph, type GlyphName } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { wallet } from '../wallet/wallet';

interface Chapter {
  id: string; name: string; icon: GlyphName;
  steps: [number, GlyphName, string, string][];
  link?: [string, string];
}
const chapters: Chapter[] = [
  { id: 'start', name: 'START', icon: 'paw', steps: [
    [1, 'paw', 'BECOME CHIEF', 'Make a paw, your key to the game. Keep your recovery words private, then pick a name and clan.'],
    [14, 'call', 'CALL A MOLE', 'In your den, choose Call and pick Dig Mole. Keep the game open while your device howls to finish the call.'],
    [9, 'guard', 'GUARD THE KING', 'Your Sun Lion leads the pack. Call a fighter in the same zone and choose Guard to take hits for him.'],
  ] },
  { id: 'dig', name: 'DIG', icon: 'dig', link: ['#/den', 'ENTER DEN'], steps: [
    [14, 'dig', 'WAKE THE MOLE', 'Wake your Dig Mole each day. Finish three daily digs in a row to bring up a shard.'],
    [15, 'forge', 'FIRE THE FORGE', 'With a shard in hand, wake your Forge Badger. Six daily forges in a row turn a shard into Alpha.'],
    [1, 'alpha', 'BEAT MIDNIGHT', 'Finish each step before midnight UTC. Miss a day and that run resets. Rivals can snatch shards until the last forge.'],
  ] },
  { id: 'prowl', name: 'PROWL', icon: 'prowl', link: ['#/kin/spar', 'TEST MATCHUP'], steps: [
    [3, 'hunt', 'SCOUT A DEN', 'On the hunt map, find a chief with shards. Peek at their king’s zone and check if your kin can reach it.'],
    [6, 'prowl', 'TAKE THE PACK', 'Prowl sends your fighters and king away. Your totems stay home, but your own shards are at risk.'],
    [8, 'pounce', 'FELL THEIR KING', 'Pick your striker and target. Check the odds, then pounce. Once their king falls, hold the sky and howl to snatch shards.'],
  ] },
  { id: 'glow', name: 'GLOW', icon: 'glow', link: ['#/glow', 'CLAN SUNS'], steps: [
    [5, 'glow', 'CHECK YOUR GLOW', 'Your clan shares power across dens. Check spare Glow before a call. Short on power? Nap a fighter to free some.'],
    [22, 'sun', 'FEED A SUN', 'Feed Alpha to a clan sun to raise your Glow. Check the sun’s cut first. A feed to a den totem is permanent.'],
    [2, 'pull', 'PULL WITH CARE', 'You can pull Alpha back from a sun. Your Glow drops right away, but the Alpha takes time to return.'],
  ] },
  { id: 'nook', name: 'NOOK', icon: 'nook', link: ['#/nook', 'MY NOOK'], steps: [
    [8, 'shirt', 'MAKE YOUR CHIEF', 'Pick your favorite ears or tail. Lock the parts you love and roll the dice for the rest. Try your look in Sticker Studio.'],
    [3, 'ribbon', 'MAKE A FRIEND', 'Help each pal with a little favor to earn a ribbon and a comic. Five tosses of yarn make a story too. Any score counts!'],
    [5, 'letter', 'SEND A POSTCARD', 'Choose a greeting in Post. Add a cave run if you like. Preview the postcard and copy the link. Anyone with it can visit your room snapshot.'],
  ] },
];

type Entry = [GlyphName, string, string];
const sections: [string, string, Entry[]][] = [
  ['METERS', 'var(--yellow)', [
    ['alpha', 'ALPHA', 'Coin safe from prowlers'],
    ['shard', 'SHARD', 'Raw loot at risk until forged'],
    ['glow', 'GLOW', 'Power for your den and kin'],
    ['pulse', 'PULSE', 'Beats since your last action. Wait to refill.'],
    ['howl', 'HOWL', 'Work your device does to finish a deed'],
    ['live', 'BEAT', 'One tick of the live world'],
    ['live', 'SCENT', 'News from the live feed'],
    ['howl', 'VOICES', 'Workers howling on this device'],
    ['wait', 'GATHER', 'Waiting to howl'],
    ['howl', 'AWOO', 'Howl in progress'],
    ['wait', 'CALL TIME', 'Estimated wait from quick to very slow'],
  ]],
  ['DEN', 'var(--cyan)', [
    ['den', 'DEN', 'Home of your kin'],
    ['kin', 'KIN', 'Fighters and totems'],
    ['pack', 'PACK', 'Fighters who travel together'],
    ['totem', 'TOTEM', 'Kin that stay in the den'],
    ['king', 'KING', 'Sun Lion, leader of the pack'],
    ['call', 'CALL', 'Bring new kin to an open slot'],
    ['wake', 'WAKE', 'Turn on a kin or start a daily step'],
    ['nap', 'NAP', 'Sleep to save glow'],
    ['dig', 'DIG', 'Three daily digs in a row for a shard'],
    ['forge', 'FORGE', 'Six daily forges in a row for Alpha'],
    ['ward', 'WARD', 'Den shield that slows a snatch'],
    ['release', 'RELEASE', 'Let a kin go for good'],
    ['roam', 'ROAM', 'Leave an empty den to find a new one'],
  ]],
  ['HUNT', 'var(--pink)', [
    ['hunt', 'HUNT', 'Find rival dens on the map'],
    ['eye', 'PEEK', 'Scout a den before you prowl'],
    ['prowl', 'PROWL', 'Send the pack to a rival den'],
    ['wait', 'SKY FULL', 'Other packs fill the sky. Wait or switch dens.'],
    ['wait', 'IDLE', 'Time since a chief last acted'],
    ['pounce', 'POUNCE', 'Strike a target in reach'],
    ['snatch', 'SNATCH', 'Take shards after a successful prowl'],
    ['home', 'HOME', 'Bring your pack back to the den'],
    ['dice', 'AUTO', 'Chooses guards, strikers and targets for you'],
    ['guard', 'GUARD', 'Protect an ally. Block in the same zone.'],
    ['hide', 'HIDE', 'Only kin in your zone can target you'],
    ['leap', 'LEAP', 'Move the king to another zone'],
  ]],
  ['BLOWS', 'var(--orange)', [
    ['glyph', 'BLOWS', 'Recent hits and misses in a fight'],
    ['fur', 'FUR', 'Health. At zero, the kin falls.'],
    ['hunt', 'REACH', 'Zones a striker can hit'],
    ['pounce', 'DAMAGE', 'Fur a hit can take away'],
    ['back', 'BITE BACK', 'Damage a defender can return'],
    ['pounce', 'FREE HIT', 'No damage expected back'],
    ['snatch', 'TRADE', 'Both sides can lose fur'],
    ['pounce', 'FELL', 'Chance to bring down the kin taking the hit'],
    ['ward', 'ARMOR', 'Cuts damage unless the hit pierces armor'],
    ['hide', 'JAM', 'Chance to evade a guided hit'],
    ['leap', 'DODGE', 'Chance to evade an unguided hit'],
    ['pounce', 'LOB', 'Strike without a bite back'],
    ['pounce', 'STING', 'A Thorn Spire can punish attacks on totems'],
  ]],
  ['CLAN', 'var(--green)', [
    ['clan', 'CLAN', 'Chiefs who share glow'],
    ['sun', 'SUN', 'Clan source of glow'],
    ['feed', 'FEED', 'Give Alpha for Glow'],
    ['pull', 'PULL', 'Take Alpha back from a sun and lose Glow'],
    ['sun', 'CUT', 'Share of a feed kept by the sun'],
    ['glow', 'SPARE', 'Glow left after use'],
    ['clan', 'LINK', 'Shared glow split across dens'],
  ]],
  ['PAW', 'var(--violet)', [
    ['paw', 'CHIEF', 'Player leading a pack'],
    ['paw', 'PAW', 'Your key to play'],
    ['words', 'WORDS', 'Secret recovery words. Never share them.'],
    ['lock', 'LOCK', 'Require your passphrase to play again'],
    ['release', 'FORGET', 'Remove the paw from this browser. Keep your words first.'],
  ]],
  ['ZONES', 'var(--cyan)', [
    ['star', 'STAR', 'Space above the clouds'],
    ['sky', 'SKY', 'Air above the den'],
    ['root', 'ROOT', 'Land beneath your paws'],
    ['tide', 'TIDE', 'Water around the den'],
  ]],
];

function glossary() {
  const count = h('span', { class: 'fg-count', role: 'status' });
  const groups = sections.map(([name, color, entries]) => {
    const items = entries.map(([g, word, description]) => h('div', { class: 'fg-term' },
      glyph(g, 28), h('div', null, h('dt', null, word), h('dd', null, description))));
    const group = h('section', { class: 'fg-group', style: { '--accent': color } }, h('h3', null, name), h('dl', null, ...items));
    return { group, items };
  });
  const empty = h('p', { class: 'fg-empty', hidden: true }, 'No matching glyphs. Try “shard” or “pounce”.');
  const input = h('input', { type: 'search', placeholder: 'Find a glyph', 'aria-label': 'Find a glyph', autocomplete: 'off', oninput: () => search() });
  function search() {
    const text = input.value.trim().toLowerCase();
    let hits = 0;
    for (const { group, items } of groups) {
      let any = false;
      for (const item of items) {
        item.hidden = !item.textContent?.toLowerCase().includes(text);
        if (!item.hidden) { any = true; hits++; }
      }
      group.hidden = !any;
    }
    count.textContent = String(hits);
    empty.hidden = !!hits;
  }
  search();
  return h('section', { class: 'fg-glossary' },
    h('header', { class: 'fg-head' }, h('h2', null, 'GLYPHS', count), input),
    empty, ...groups.map((g) => g.group));
}

export function glyphs(ctx: Ctx): Screen {
  const tabs = h('div', { class: 'fg-tabs', role: 'group', 'aria-label': 'How to play' });
  const story = h('div', { class: 'fg-strip', 'aria-live': 'polite' });
  const actions = h('div', { class: 'fg-actions' });
  const directory = glossary();
  const jump = h('button', {
    type: 'button', class: 'fg-link',
    onclick: () => { directory.scrollIntoView({ block: 'start' }); directory.querySelector('input')?.focus({ preventScroll: true }); },
  }, glyph('glyph', 20), 'GLYPHS');
  const el = h('div', { class: 'screen scrolls fieldguide' }, h('div', { class: 'fg-wrap fg-help' },
    h('header', { class: 'fg-head' }, h('h1', null, 'HOW TO PLAY'), jump), tabs, story, actions, directory));
  const colors = ['var(--yellow)', 'var(--cyan)', 'var(--pink)'];
  function choose(ch: Chapter) {
    chapters.forEach((c, i) => tabs.children[i].setAttribute('aria-pressed', String(c === ch)));
    story.replaceChildren(...ch.steps.map(([kin, g, title, text], i) =>
      h('article', { style: { '--accent': colors[i] } },
        h('div', { class: 'fg-art' }, h('span', { class: 'fg-number' }, '0' + (i + 1)),
          kinIcon(kin, 182, { still: true, crown: kin === 1, wide: true }), h('span', { class: 'fg-stamp' }, glyph(g, 32))),
        h('div', { class: 'fg-instruction' }, h('h2', null, title), h('p', null, text)))));
    const link = ch.link || (wallet.active?.playerId ? ['#/den', 'ENTER DEN'] : undefined);
    actions.replaceChildren(link
      ? h('a', { class: 'fg-action', href: link[0] }, link[1], glyph('go', 18))
      : h('button', { type: 'button', class: 'fg-action', onclick: () => ctx.pact() }, 'JOIN', glyph('paw', 20)),
    h('a', { class: 'fg-link', href: '#/kin' }, glyph('kin', 20), 'MEET THE KIN'));
    if (ch.id === 'start' || ch.id === 'prowl') {
      actions.append(h('a',{ class:'fg-link', href:'#/practice' },glyph('prowl',20),'PRACTICE RAID'));
    }
    if (ch.id === 'dig' || ch.id === 'start') {
      const tryIt = h('a', { class:ch.id === 'dig' ? 'fg-action' : 'fg-link', href:'#/rehearsal' },
        glyph('dig',20),'PRACTICE DIG & FORGE');
      if (ch.id === 'dig') {
        actions.firstElementChild!.className = 'fg-link';
        actions.prepend(tryIt);
      } else actions.append(tryIt);
    }
  }
  for (const ch of chapters) {
    tabs.append(h('button', { type: 'button', onclick: () => { choose(ch); audio.click(); } }, glyph(ch.icon, 19), ch.name));
  }
  choose(chapters.find((ch) => ch.id === ctx.param) || chapters[0]);
  return { el, title: 'HOW TO PLAY', leave: () => {} };
}
