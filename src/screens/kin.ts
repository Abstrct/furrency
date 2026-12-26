/* A field guide and a one-on-one preview. Practice reads the same reach and odds as a
 * real prowl. Nothing here selects a chief, queues a deed or affects a den. */
import './fieldguide.css';
import { h } from '../core/dom';
import { audio } from '../core/audio';
import type { Ctx, Screen } from './types';
import { glyph, type GlyphName } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { STRUCT_TYPES, AMBIT_FLAG, type StructType } from '../data/catalogue';
import { AMBIT_OF_REALM, REALMS, REALM_COLOR, REALM_NAME, WARD_CRAFT, beastName, fmtMana, isTotem, lore, reachOf, type Realm } from '../lore';
import type { OwnedStruct } from '../game/empire';
import { arm, forecast, pct, reach, WEAPONS } from '../game/war';

const zonesOf = (t: StructType) => REALMS.filter((r) => t.possibleAmbit & AMBIT_FLAG[AMBIT_OF_REALM[r]]);
const accent = (t: StructType) => t.id === 1 || isTotem(t) ? 'var(--yellow)' : REALM_COLOR[zonesOf(t)[0]];
const idWord = (t: StructType) => '#' + String(t.id).padStart(2, '0');
const fighters = () => STRUCT_TYPES.filter((t) => !isTotem(t));
const portrait = (t: StructType, size: number, still = false) => kinIcon(t.id, size, {
  crown: t.id === 1, wide: true, seedFrom: 'k' + t.id,
  still,
});

const voices: Record<number, string> = {
  1: 'The crown stays on.',
  2: 'I ate the Big Dipper.',
  3: 'Race you to yesterday!',
  4: 'Who? Me? Who?',
  5: 'I work for crumbs.',
  6: 'You saw nothing.',
  7: 'Hold my carrot.',
  8: 'This little piggy took aim.',
  9: 'My horn has a point.',
  10: 'Hugs by appointment.',
  11: 'This is my lucky rock.',
  12: 'Floss twice a day.',
  13: 'Even my shadow swims.',
  14: 'I dig my job.',
  15: 'I iron my own stripes.',
  16: 'Three heads. One hat.',
  17: 'Shhh. The stars are asleep.',
  18: 'Please wipe your paws.',
  19: 'Do not pet.',
  20: 'I’m a rock star.',
  21: 'Lost a beat? Have mine.',
  22: 'Photosynthesis, baby!',
};

function zoneBadge(r: Realm) {
  return h('span', { class: 'fg-zone', style: { '--zone': REALM_COLOR[r] } }, glyph(r, 15), REALM_NAME[r]);
}

function card(t: StructType, open: () => void) {
  const zones = zonesOf(t);
  return h('button', {
    type: 'button', class: 'fg-card', style: { '--accent': accent(t) },
    'aria-haspopup': 'dialog', 'aria-label': beastName(t.id) + ' · ' + lore(t.id).role, onclick: open,
  },
    h('span', { class: 'fg-art' },
      h('span', { class: 'fg-number' }, idWord(t)),
      h('span', { class: 'fg-card-mark' }, glyph(t.id === 1 ? 'king' : isTotem(t) ? 'totem' : zones[0], 22))),
    h('span', { class: 'fg-caption' },
      h('b', null, beastName(t.id)), h('small', null, lore(t.id).role), glyph('go', 17)));
}

function profile(t: StructType, spar: () => void) {
  const row = (key: string, value: string) => h('div', null, h('dt', null, key), h('dd', null, value));
  const facts = h('dl', { class: 'fg-facts' },
    row('Fur', String(t.maxHealth)), row('Glow use', fmtMana(t.passiveDraw)),
    row('Call', fmtMana(t.buildDraw) + ' glow · ' + t.buildCharge + ' pulse'),
    row('Limit', t.buildLimit ? String(t.buildLimit) : 'Slot space'));
  if (isTotem(t)) {
    if (t.planetaryMining !== 'noPlanetaryMining') facts.append(row('Dig', '3 days → shard'));
    if (t.planetaryRefinery !== 'noPlanetaryRefinery') facts.append(row('Forge', '6 days → alpha'));
    if (t.planetaryShieldContribution) facts.append(row('Ward', '+' + t.planetaryShieldContribution));
    if (t.generatingRate) facts.append(row('Feed', 'Alpha → glow · permanent'));
  } else {
    for (const w of WEAPONS) {
      const a = arm(t, w);
      if (!a) continue;
      const targets = reachOf(a.ambits).map((r) => REALM_NAME[r]);
      if (a.ambits & AMBIT_FLAG.local) targets.unshift('OWN ZONE');
      facts.append(row(targets.join(' / '), (a.shots > 1 ? a.shots + ' × ' : '') + a.damage + ' damage · ' + a.charge + ' pulse'));
    }
    const bite = String(t.counterAttack) + (t.counterAttackSameAmbit === t.counterAttack ? '' : ' · ' + t.counterAttackSameAmbit + ' in own zone');
    facts.append(row('Bite back', bite));
  }
  if (!isTotem(t) || WARD_CRAFT[t.unitDefenses] !== 'NONE') facts.append(row('Skill', WARD_CRAFT[t.unitDefenses] || '—'));
  return h('div', { class: 'fg-profile', style: { '--accent': accent(t) } },
    h('div', { class: 'fg-art' }, h('span', { class: 'fg-number' }, idWord(t)), portrait(t, 314),
      voices[t.id] && h('span', { class: 'fg-quip' }, voices[t.id])),
    h('section', { class: 'fg-info' },
      h('small', null, isTotem(t) ? 'TOTEM' : 'PACK', '  /  ', lore(t.id).role),
      h('h2', null, beastName(t.id)),
      h('div', { class: 'fg-zones' }, ...zonesOf(t).map(zoneBadge)), facts,
      isTotem(t)
        ? h('a', { class: 'fg-action', href: '#/glyphs/' + (t.generatingRate ? 'glow' : t.planetaryShieldContribution ? 'prowl' : 'dig') }, glyph('glyph'), 'HOW TO PLAY')
        : h('button', { type: 'button', class: 'fg-action', onclick: spar }, glyph('pounce'), 'TEST MATCHUP')));
}

/** Fresh, visible fighters at full fur, without guards or totems. Only local inputs to war.ts. */
function fresh(t: StructType, r: Realm, id: string): OwnedStruct {
  return {
    id, type: t, typeId: t.id, ambit: AMBIT_OF_REALM[r], health: t.maxHealth, built: true, online: true,
    locationType: 'fleet', locationId: '', slot: 0, status: 0, hidden: false, destroyed: false,
    materialized: true, locked: false, blockStartBuild: 0, blockStartOreMine: 0, blockStartOreRefine: 0,
    defenders: [], protectedStructIndex: 0, ore: 0,
  };
}

function matchup(start: StructType) {
  const pack = fighters();
  const options = (word: string, onchange: () => void) =>
    h('select', { 'aria-label': word, onchange }, ...pack.map((t) => h('option', { value: t.id }, beastName(t.id))));
  function side(label: string, initial: StructType) {
    const image = h('div', { class: 'fg-art' });
    const name = options(label, () => { set(pack[name.selectedIndex]); evaluate(); });
    const zone = h('select', { 'aria-label': label + ' zone', onchange: () => evaluate() });
    const set = (type: StructType, at?: Realm) => {
      name.value = String(type.id);
      image.style.setProperty('--accent', accent(type));
      image.replaceChildren(portrait(type, 210));
      const zones = zonesOf(type);
      zone.replaceChildren(...zones.map((z) => h('option', { value: z }, REALM_NAME[z])));
      zone.disabled = zones.length === 1;
      zone.value = at && zones.includes(at) ? at : zones.includes('root') ? 'root' : zones[0];
    };
    set(initial);
    return {
      el: h('div', { class: 'fg-side' }, h('small', null, label), image, name, zone),
      value: () => fresh(pack[name.selectedIndex], zone.value as Realm, label), set,
    };
  }

  const a = side('STRIKER', start);
  const b = side('TARGET', start.id === 1 ? pack.find((t) => t.id === 9) || pack[0] : pack[0]);
  const targetZone = reachOf(start.primaryWeaponAmbits | start.secondaryWeaponAmbits)[0];
  if (targetZone && b.value().typeId === 1) b.set(pack[0], targetZone);
  const result = h('div', { class: 'fg-result', role: 'status', 'aria-atomic': 'true' });
  function evaluate() {
    const source = a.value(), target = b.value();
    const r = reach(source, target);
    const odds = r.weapon && forecast(source, target, r.weapon, null);
    if (!odds) {
      result.replaceChildren(h('b', null, r.why), h('span', null, r.soar ? 'Change the lion’s zone to line up the pounce.' : 'Try another striker or target.'));
      return;
    }
    const stat = (label: string, val: string) => h('span', null, label, h('strong', null, val));
    result.replaceChildren(h('b', null, odds.verdict.text),
      h('div', { class: 'fg-stats' },
        stat('HIT', pct(odds.land)),
        stat('DAMAGE', odds.dmg.min === odds.dmg.max ? String(odds.dmg.min) : odds.dmg.min + '–' + odds.dmg.max),
        stat('BACK', String(odds.backMax)), stat('PULSE', String(odds.arm.charge))));
  }
  evaluate();
  const swap = () => {
    const first = a.value(), second = b.value();
    a.set(second.type!, REALMS.find((r) => AMBIT_OF_REALM[r] === second.ambit));
    b.set(first.type!, REALMS.find((r) => AMBIT_OF_REALM[r] === first.ambit));
    evaluate(); audio.click();
  };
  return h('section', { class: 'fg-match' },
    h('p', null, 'One pounce at full fur. No guards or totems. Your pack stays safe.'),
    h('div', { class: 'fg-versus' }, a.el, h('button', { type: 'button', 'aria-label': 'Swap striker and target', onclick: swap }, glyph('snatch', 25)), b.el),
    result);
}

export function kin(ctx: Ctx): Screen {
  const types = [...STRUCT_TYPES].sort((a, b) => a.id - b.id);
  let shown = types;
  const gallery = h('div', { class: 'fg-gallery' });
  const count = h('span', { role: 'status', class: 'fg-count' }, String(shown.length));
  const filters = h('div', { class: 'fg-tabs', role: 'group', 'aria-label': 'Filter kin' });
  const openTest = () => open(fighters()[0], true);
  const el = h('div', { class: 'screen scrolls fieldguide' },
    h('div', { class: 'fg-wrap' },
      h('header', { class: 'fg-head' },
        h('h1', null, 'KIN', count),
        h('button', { type: 'button', class: 'fg-action', 'aria-haspopup': 'dialog', onclick: openTest }, glyph('pounce'), 'TEST MATCHUP')),
      filters, gallery));

  // A small screen sees four to six cards. Paint near the viewport only, once per kin.
  const cards = types.map((t) => card(t, () => open(t)));
  gallery.append(...cards);
  const paintCard = (i: number) => cards[i].querySelector('.fg-art')!.append(portrait(types[i], 182, true));
  const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((rows, io) => {
    for (const row of rows) if (row.isIntersecting) {
      io.unobserve(row.target);
      paintCard(cards.indexOf(row.target as HTMLButtonElement));
    }
  }, { root: el, rootMargin: '180px' });
  cards.forEach((c, i) => { if (observer && i >= 4) observer.observe(c); else paintCard(i); });
  const filter = (label: string, icon: GlyphName, accepts: (t: StructType) => boolean) => {
    const button = h('button', {
      type: 'button', 'aria-pressed': String(!filters.childElementCount),
      onclick: () => {
        shown = types.filter(accepts);
        count.textContent = String(shown.length);
        for (const b of filters.children) b.setAttribute('aria-pressed', String(b === button));
        cards.forEach((c, i) => { c.hidden = !shown.includes(types[i]); });
        audio.click();
      },
    }, glyph(icon, 19), label);
    filters.append(button);
  };
  filter('ALL', 'kin', () => true);
  filter('PACK', 'pack', (t) => !isTotem(t));
  filter('TOTEMS', 'totem', isTotem);
  for (const r of REALMS) filter(REALM_NAME[r], r, (t) => zonesOf(t).includes(r));

  function open(t: StructType, test = false) {
    const page = h('div', { 'aria-live': 'polite' });
    const step = (dir: number) => {
      t = shown[(shown.indexOf(t) + dir + shown.length) % shown.length];
      show(false);
    };
    const back = h('button', { type: 'button', 'aria-label': 'Previous kin', onclick: () => step(-1) }, glyph('back'));
    const next = h('button', { type: 'button', 'aria-label': 'Next kin', onclick: () => step(1) }, glyph('go'));
    const close = h('button', { type: 'button', 'aria-label': 'Close', onclick: () => dialog.close() }, glyph('close'));
    const profileLink = h('button', { type: 'button', 'aria-label': 'Back to profile', onclick: () => { show(false); next.focus(); } }, glyph('back'));
    const heading = h('h2');
    const bar = h('div', { class: 'fg-controls' }, back, next, profileLink, heading, close);
    const sheet = h('div', { class: 'fg-sheet' }, bar, page);
    const dialog = h('dialog', {
      class: 'fg-dialog veil',
      onclick: (e: Event) => { if (e.target === dialog) dialog.close(); },
      onclose: () => dialog.remove(),
    }, sheet);
    function show(practice: boolean) {
      dialog.setAttribute('aria-label', practice ? 'Test matchup' : beastName(t.id));
      back.hidden = next.hidden = practice;
      profileLink.hidden = test || !practice;
      heading.textContent = practice ? 'TEST MATCHUP' : 'KIN  /  ' + (shown.indexOf(t) + 1) + ' OF ' + shown.length;
      page.replaceChildren(practice ? matchup(t) : profile(t, () => show(true)));
      sheet.scrollTop = 0;
      if (practice && dialog.open) page.querySelector('select')?.focus({ preventScroll: true });
      audio.pop();
    }
    show(test);
    el.append(dialog);
    dialog.showModal();
    close.focus({ preventScroll: true });
  }
  return {
    el, title: 'KIN',
    enter: () => { if (ctx.param === 'spar') openTest(); },
    leave: () => { observer?.disconnect(); el.querySelector('dialog')?.close(); },
  };
}
