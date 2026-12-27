/* Hunt is read-only. Choose a den and review the matchup in Prowl before
 * deciding whether to send the pack. */
import { h, clear, keepFocus, stable } from '../core/dom';
import type { Ctx, Screen } from './types';
import { mountStage } from '../art/stage';
import { HuntScene, type HuntDen, type HuntClan } from '../scenes/hunt';
import { glyph, type GlyphName } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { live } from '../chain/live';
import { playerName, scoutRival } from '../realm';
import { grass } from '../grass/grass';
import { roster, type Roster } from '../net/roster';
import { guilds, type GuildEntry } from '../guild/directory';
import { empire, type PlayerState } from '../game/empire';
import { wallet } from '../wallet/wallet';
import { alive, inRealm, wyrmOf } from '../game/war';
import { currentRaid, denRisk, fleetUnknown, raidReadiness, scoutPage, scoutStamp } from '../game/tactics';
import { scoutPath } from '../game/scout-path';
import { FullSkies, reportAge } from '../game/hunt-guide';
import { beastName, beatsAsTime, clanColor, clanName, short } from '../lore';
import { audio } from '../core/audio';
import { betterPick, filterDen, filterOn, inspectDen, quietLoot, scoutPool, stillThere, toggleFilter, trailOrder,
  type HuntFilter as Filter, type PickedDen } from './hunt-trail';

import { encounters, tally } from '../game/encounters';
import './hunt.css';

const PAGE = 40;
type Position = { page: number; top: number; anchor?: string; offset: number };
// A visit to a den unmounts Hunt. Keep the tab's last place in memory only,
// without putting search text into links or saving a copy of the live roster.
let lastBrowse: {
  chief?: string; selected: string|null; filter: Filter; scope: string | null;
  query: string; expanded: boolean; position: Position; reportOpen: boolean;
  village: boolean; seen: Set<string>; full: FullSkies; lead?: PickedDen;
} | undefined;
const tag = (id: string) => '#' + id.replace(/^1-/, '');
const fallbackName = (id: string) => 'CHIEF ' + tag(id);

// The clan list may omit names provided by a closer look at a den. Keep
// those public names after unwatching, without fetching any extra profiles.
const scoutedNames = new Map<string, string>();
function actualName(playerId: string, raw?: string) {
  const name = raw?.trim();
  if (!name || name === playerId || name === tag(playerId)) return '';
  const text = playerName({ playerId, name });
  return text === fallbackName(playerId) || text === 'CHIEF ' + playerId.slice(2) ? '' : text;
}

/** A chief's name on one line in the card's ~190 px beside the portrait, measured in the display type
 * itself (30 px at most, 14 at least; a longer name ends in … with the whole name on hover). */
let meter: CanvasRenderingContext2D | null = null;
function nameFit(n: string) {
  meter ||= document.createElement('canvas').getContext('2d');
  if (!meter) return '20px';
  meter.font = `400 30px ${getComputedStyle(document.documentElement).getPropertyValue('--title') || 'sans-serif'}`;
  const w = meter.measureText(n).width || n.length * 30;
  // the column's own width (container query units): whatever room the card has on this screen
  return `clamp(14px, calc(${((30 / w) * 100 * 0.97).toFixed(3)}cqi), 30px)`;
}

export function hunt(ctx: Ctx): Screen {
  const route = scoutPath(ctx.param);
  const village = () => h('a', { class: 'hunt-village', href: '#/lantern' }, glyph('back', 15), 'VILLAGE');
  function matchup(id: string, there: boolean, defend: boolean) {
    if (!wallet.active?.playerId) {
      return h('button', { type: 'button', class: 'cbtn small pink', onclick: () => ctx.pact() }, glyph('paw', 18), 'JOIN TO RAID');
    }
    const label = there ? 'MY RAID' : defend ? 'DEFEND' : 'RAID PREVIEW';
    return h('a', { class: 'cbtn small pink', href: route.link('prowl', id),
      'aria-label': label === 'RAID PREVIEW' ? 'Raid preview without sending your pack' : null },
      glyph(there || defend ? 'pounce' : 'prowl', 18), label);
  }

  const canvas = h('canvas', { class: 'stage', 'aria-label': 'Clan map. Choose a chief in the list to scout their den.' });
  const scene = new HuntScene();
  const stage = mountStage(canvas, scene, 'hunt');
  const search = h('input', { type: 'search', placeholder: innerWidth <= 720 ? 'Search' : 'Find a chief or clan', 'aria-label': 'Find a chief or clan', autocomplete: 'off', spellcheck: false, enterKeyHint: 'search' });
  const seg = h('div', { class: 'hunt-filters', role: 'group', 'aria-label': 'Filter' });
  const button = (label: string, icon: GlyphName, onclick: () => void) =>
    h('button', { type: 'button', 'aria-label': label, title: label, onclick }, glyph(icon, 21));
  const trail = h('small', null, 'Sniffing…');
  const surprise = h('button', { type: 'button', class: 'hunt-scout', onclick: randomRival },
    kinIcon(3, 54), h('span', null, h('b', null, 'SCOUT', glyph('go', 15)), trail));
  const count = h('span', { class: 'hunt-count', 'aria-live': 'polite' });
  const foot = h('div', { class: 'hunt-pages' });
  const list = h('ul', { class: 'list hunt-list', 'aria-label': 'Dens',
    onpointerenter: () => { freeze = true; }, onpointerleave: () => { freeze = false; } });
  const expand = button('Expand roster', 'go', () => expandRoster(!el.classList.contains('expanded')));
  expand.className = 'hunt-expand';
  expand.setAttribute('aria-expanded', 'false');
  const left = h('aside', { class: 'side l hunt-sidebar', 'aria-label': 'Prey' },
    h('div', { class: 'hunt-heading' }, h('h1', null, 'HUNT'), count, expand, surprise),
    h('div', { class: 'hunt-search' }, glyph('hunt', 20), search), seg, list, foot);
  const cardEl = h('section', { class: 'side r hunt-sidebar hunt-report', 'aria-label': 'Chosen chief', tabIndex: -1, hidden: true });
  // Only a player opening the briefing should move the report. Network
  // repaints and a restored open briefing must leave the view alone.
  cardEl.addEventListener('click',event=>{
    const details=(event.target as Element).closest('summary')?.closest('details');
    if (!details) return;
    const id=details.dataset.chief;
    requestAnimationFrame(()=>{
      if (!details.isConnected || details.dataset.chief!==id) return;
      if (!details.open) cardEl.scrollTop=0;
      else details.scrollIntoView({block:details.offsetHeight>cardEl.clientHeight?'start':'nearest'});
    });
  });
  const back = h('button', { class: 'hunt-back', type: 'button', onclick: () => switchClan(null) }, glyph('back', 16), 'ALL CLANS');
  const headline = h('select', { class: 'hunt-headline', 'aria-label': 'Choose a clan', onchange: () => switchClan(headline.value || null) });
  const tools = h('div', { class: 'hunt-tools', role: 'group', 'aria-label': 'Map controls' },
    h('button', { type: 'button', 'aria-label': 'Zoom out', onclick: () => scene.zoomBy(.56) }, '−'),
    h('button', { type: 'button', 'aria-label': 'Zoom in', onclick: () => scene.zoomBy(1.8) }, '+'),
    button('Recenter map', 'roam', () => scene.frame()));
  const note = h('div', { class: 'hunt-note' });
  const signal = h('div', { class: 'hunt-signal', role: 'status' });
  const chart = h('section', { class: 'hunt-map', 'aria-label': 'The hunt' }, canvas,
    h('div', { class: 'hunt-bar' }, back, headline, tools), note, signal, route.village ? village() : null);
  const el = h('div', { class: 'screen hunt-game' }, left, chart, cardEl);

  let published = new Map<string, GuildEntry>();
  let clans = new Map<string, HuntClan>();
  let dens = new Map<string, HuntDen>();
  let chief = wallet.active?.playerId;
  const previous = lastBrowse && lastBrowse.chief === chief && route.village === lastBrowse.village &&
    route.target === lastBrowse.selected && (route.target || route.village || route.shards===filterOn(lastBrowse.filter,'rich')) ?
    lastBrowse : undefined;
  lastBrowse = undefined;
  let filter: Filter = previous?.filter || (route.shards ? 'rich' : 'all');
  let scope: string | null = previous?.scope || null, sel = route.target;
  const seen = previous?.seen || new Set<string>();
  let full = previous?.full || new FullSkies();
  let lead = previous?.lead;
  const observed = new WeakSet<PlayerState>();
  if (sel) seen.add(sel);
  search.value = previous?.query || '';
  if (previous?.expanded) expandRoster(true);
  let loaded = false, loading = false, failed = false, gone = false, retry = 0;
  let partial = false;
  let lastIdleCheck = 0;
  let page = 0, freeze = false, order: HuntDen[] = [];
  let filteredMatches = 0;
  let scouted: string | null = null;
  let rechecking = '';
  let returnFocus: HTMLElement | null = null;
  let position = previous?.position;
  let restore = !!position;
  const isMine = (id: string) => !!wallet.byPlayer(id);
  const selected = () => sel ? dens.get(sel) : undefined;
  const clanOf = (id: string) => clans.get(id)!;
  const freshness = (f?: PlayerState) => scoutStamp({
    offline: navigator.onLine === false, lost: live.state === 'down' && grass.state !== 'live',
    failed: !f && failed, source: f ? undefined : roster.roster?.source, readAt: f ? f.readAt : roster.roster?.at, now: Date.now(),
    maxAge: grass.state === 'live' ? 300_000 : 60_000,
  });

  function expandRoster(open: boolean) {
    el.classList.toggle('expanded', open);
    expand.setAttribute('aria-expanded', String(open));
    expand.title = open ? 'Show map' : 'Expand roster';
    expand.setAttribute('aria-label', expand.title);
  }

  function capturePosition(): Position {
    if (!list.clientHeight && position) return position;
    const top = list.getBoundingClientRect().top;
    const row = Array.from(list.querySelectorAll<HTMLElement>('.prey')).find(el => el.getBoundingClientRect().bottom > top);
    return { page, top: list.scrollTop, anchor: row?.dataset.key, offset: row ? top - row.getBoundingClientRect().top : 0 };
  }
  function restorePosition() {
    if (!position || !restore || !list.clientHeight || !order.length) return;
    const row = Array.from(list.querySelectorAll<HTMLElement>('.prey')).find(el => el.dataset.key === position?.anchor);
    if (!row && partial) return;
    list.scrollTop = row ? list.scrollTop + row.getBoundingClientRect().top - list.getBoundingClientRect().top + position.offset : position.top;
    restore = false;
  }

  function scout(id: string | null) {
    if (id && isMine(id)) id = null;
    if (id === scouted) return;
    if (scouted) empire.unwatch(scouted);
    scouted = id;
    if (id) empire.watch(id);
  }
  async function retryReport(id: string) {
    if (rechecking || id !== sel) return;
    rechecking = id; stable(cardEl, paintCard);
    try {
      await empire.refresh(id);
      const p = empire.commander;
      if (!gone && id === sel && p && fleetUnknown(p)) await empire.refresh(p.playerId);
    } finally {
      rechecking = '';
      if (!gone) stable(cardEl, paintCard);
    }
  }
  // Peeking and planning leave Hunt. Back should return to this den without
  // adding one browser-history entry for every roll of the scout dice.
  function remember(id: string | null) {
    if (!/^#\/hunt(?:\/|$)/.test(location.hash)) return;
    const url = route.link('hunt', id, filterOn(filter,'rich'));
    if (url !== location.hash) history.replaceState(history.state, '', url);
  }
  function choose(id: string | null, fly = true) {
    if (gone || (id && !dens.has(id))) return;
    if (id && !sel) position = capturePosition();
    if (!id && position && !list.clientHeight) restore = true;
    if (id && !sel && left.contains(document.activeElement)) returnFocus = document.activeElement as HTMLElement;
    sel = id;
    if (id) seen.add(id);
    if (id === lead?.id && !empire.players.has(id)) lead = undefined;
    remember(id);
    scout(sel);
    paint();
    if (id) {
      cardEl.scrollTop = 0;
      if (fly) scene.focus(id);
      audio.click();
      cardEl.focus({ preventScroll: true });
    } else {
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
      returnFocus = null;
    }
  }
  function crowded(d: HuntDen, now: number) {
    const planet = roster.get(d.id)?.planetId;
    return !!planet && full.has(d.id, planet, now);
  }
  function eligible(d: HuntDen, now: number, blocked = crowded(d, now)) {
    if (d.mine || d.id === sel || blocked) return false;
    const f = empire.players.get(d.id);
    return !f || (!!f.planetId && f.planetId === roster.get(d.id)?.planetId);
  }
  let mapStamp = '';
  function paintScout(rows: HuntDen[], now: number) {
    // Count exactly the candidates for the next tap, even across pages.
    const fresh = { count: 0, quiet: 0, rich: 0 }, repeat = { ...fresh };
    const blocked = new Set<HuntDen>();
    for (const d of rows) {
      const busy = crowded(d, now);
      if (busy) blocked.add(d);
      if (!eligible(d, now, busy)) continue;
      const pool = seen.has(d.id) ? repeat : fresh;
      pool.count++;
      if (d.ore > 0) pool.rich++;
      if (quietLoot(d)) pool.quiet++;
    }
    const { count, quiet, rich } = fresh.count ? fresh : repeat;
    surprise.disabled = !count;
    mapStamp = freshness();
    trail.textContent = !loaded || partial ? 'Sniffing…' : mapStamp ? mapStamp + ' MAP' : !count ? 'No more dens' :
      quiet ? short(quiet) + ' idle with loot' : rich ? short(rich) + ' with shards' : 'No loot in sight';
    surprise.setAttribute('aria-label', 'Scout with Comet Fox · ' + trail.textContent);
    return blocked;
  }
  function randomRival() {
    const now = Date.now();
    const rival = scoutRival(scoutPool(order.filter(d => eligible(d, now)), seen), sel);
    if (!rival) return;
    if (seen.has(rival.id)) seen.clear();
    choose(rival.id);
  }
  function switchClan(id: string | null) {
    scope = id;
    reset();
  }
  const narrowed = () => !!scope || !!search.value || filter !== 'all';
  function showMatches() {
    filter = 'all';
    switchClan(null);
  }
  function widen() {
    search.value = '';
    seen.clear(); lead=undefined;
    showMatches();
  }
  function reset() {
    remember(null);
    sel = null; returnFocus = null; position = undefined; restore = false;
    scout(null); page = 0; freeze = false; list.scrollTop = 0;
    scene.frame(); paint();
  }
  scene.onPick = (id) => choose(id, false);
  scene.onClan = switchClan;

  function idle(last: number, mine: boolean, f: PlayerState | undefined, height: number) {
    const move = Math.max(last || 0, f?.lastAction || 0);
    if (mine || f?.fleet?.status === 'away' || !Number.isSafeInteger(move) || move <= 0) return 0;
    return Math.max(0, (height || f?.readHeight || 0) - move);
  }

  function track(now: number) {
    const before = lead?.id;
    const me = empire.commander;
    if (!me || me.fleet?.status === 'away' || freshness()) {
      lead = undefined;
    } else {
      if (lead && (!stillThere(lead, roster.get(lead.id), me, now) || !dens.has(lead.id) || isMine(lead.id) ||
          (empire.players.get(lead.id)?.readAt ?? 0) > lead.at)) lead = undefined;
      const d = selected(), f = d && empire.players.get(d.id);
      const row = d && roster.get(d.id);
      if (d && !d.mine && f && row) {
        const next = inspectDen(row, f, me, quietLoot(d), now).pick;
        if (lead?.id === d.id) lead = undefined;
        lead = betterPick(lead, next);
      }
    }
    return lead?.id !== before;
  }

  function readReports() {
    let changed = false;
    const now = Date.now();
    const me = empire.commander;
    for (const f of empire.players.values()) {
      const d = dens.get(f.playerId);
      if (d && !d.mine) {
        const blocked = crowded(d, now);
        full.record(f, me);
        changed ||= blocked !== crowded(d, now);
      }
      const name = actualName(f.playerId, f.name);
      if (!name) continue;
      scoutedNames.set(f.playerId, name);
      if (d && d.name !== name) { d.name = name; changed = true; }
    }
    return changed;
  }

  function take(r: Roster) {
    if (gone) return;
    loaded = true;
    lastIdleCheck = Date.now();
    partial = r.source === 'partial';
    const firstRead = !selected();
    // Read the vault once per roster, not once for every den on the map.
    const labels = new Map(wallet.accounts.map(({ playerId, label }) =>
      [playerId, playerId && !/^(Commander|Warden|Replicant\b.*)$/.test(label) ? actualName(playerId, label) : '']));
    const me = empire.commander;
    const home = me?.planetId;
    const height = live.height || me?.readHeight || 0;
    const previous = dens;
    dens = new Map(); clans = new Map();
    for (const chief of r.chiefs) {
      const { id, guildId, lastAction, ore } = chief;
      if (!/^1-\d{1,18}$/.test(id) || !chief.planetId) continue;
      const mine = labels.has(id), clan = guildId || '0-0';
      if (!mine && chief.planetId === home) continue;
      const old = previous.get(id);
      const name = actualName(id, chief.name) || scoutedNames.get(id) || labels.get(id) || (!old?.mine && old?.name) || fallbackName(id);
      const nap = idle(lastAction, mine, empire.players.get(id), height);
      if (!clans.has(clan)) clans.set(clan, { id: clan, name: clanName(guildId, published.get(guildId)?.meta?.name), color: clanColor(clan) || '#75DEFF' });
      dens.set(id, { id, name, clan, ore, nap, mine });
    }
    readReports();
    if (sel && !selected() && !partial && r.source !== 'cache') scout(null);
    stable(headline, (menu) => {
      menu.append(h('option', { value: '' }, 'CLAN SUNS'));
      for (const clan of clans.values()) menu.append(h('option', { value: clan.id }, clan.name));
    });
    paint();
    if (firstRead && sel && selected()) { scene.focus(sel); scout(sel); }
  }
  async function load(force = false) {
    if (gone || loading) return;
    loading = true;
    clearTimeout(retry);
    try { await roster.load(force); if (!gone && failed && roster.roster) { failed = false; take(roster.roster); } }
    catch {
      if (gone) return;
      failed = true; loaded = true; paint();
      retry = window.setTimeout(load, 9000);
    } finally { loading = false; }
  }
  function paintFilters(bar: HTMLElement) {
    for (const [key, word, icon] of [['all', 'ALL', 'den'], ['rich', 'SHARD', 'shard'], ['nap', 'IDLE', 'wait']] as const) {
      bar.append(h('button', { type: 'button', 'aria-pressed': String(filterOn(filter,key)),
        onclick: () => { filter = toggleFilter(filter,key); reset(); } }, glyph(icon, 17), word));
    }
  }

  function paintList(box: HTMLElement) {
    if (!order.length) {
      if (filteredMatches) {
        box.append(h('li', { class: 'hunt-empty' },
          h('span', { role: 'status' }, filteredMatches === 1 ? '1 match hidden by filters.' : filteredMatches + ' matches hidden by filters.'),
          h('button', { type: 'button', class: 'hunt-widen', onclick: showMatches },
            filteredMatches === 1 ? 'SHOW MATCH' : 'SHOW MATCHES')));
        return;
      }
      const empty = search.value ? 'No dens match your search.' : filter === 'rich' ? 'No rivals with shards here.' :
        filter === 'nap' ? 'No idle rivals here.' : filter==='quiet' ? 'No idle shard holders here.' :
          scope ? 'No dens left in this clan.' : 'No dens in sight.';
      box.append(h('li', { class: 'hunt-empty' }, !loaded || (partial && !failed) ? 'Following the scent…' : partial ? 'Retrying shard and idle counts…' : failed && !dens.size ? 'No saved dens on this device' : empty,
        dens.size ? h('button', { type: 'button', class: 'hunt-widen', onclick: widen }, 'SHOW ALL DENS') :
          h('a', { href: '#/glyphs' }, 'HOW TO PLAY', glyph('go', 14))));
      return;
    }
    const now = Date.now();
    for (const d of order.slice(page * PAGE, (page + 1) * PAGE)) {
      const clan = clanOf(d.clan);
      const picked = lead?.id === d.id;
      const fullSky = crowded(d, now);
      const quiet = quietLoot(d) && !mapStamp && !fullSky;
      const badge = d.mine ? 'home' : picked ? 'star' : quiet ? 'nap' : d.ore ? 'shard' : d.nap > 600 ? 'wait' : 'den';
      box.append(h('li', null,
        h('button', { type: 'button', class: 'prey' + (d.id === sel ? ' on' : '') + (picked ? ' hunt-pick' : ''), 'aria-pressed': String(d.id === sel), 'data-key': d.id,
          onclick: () => choose(d.id), title: d.name + ' · ' + clan.name },
          h('span', { class: 'hunt-badge', style: { '--flag': clan.color } }, glyph(badge, 20)),
          h('span', { class: 'nm' + (d.name.length > 15 || d.mine ? ' long' : '') }, d.name, d.mine ? ' · YOU' : ''),
          h('span', { class: 'sub' }, fullSky ? h('b', { class: 'hunt-crowded' }, 'SKY FULL · ') :
            picked ? h('b', { class: 'hunt-tracked' }, 'FOX’S PICK · ') :
            seen.has(d.id) && !d.mine ? h('b', { class: 'hunt-seen' }, 'SEEN · ') :
            quiet ? h('b', { class: 'hunt-seen' }, 'IDLE · ') : d.name === fallbackName(d.id) ? '' : tag(d.id) + '  ·  ', clan.name),
          h('span', { class: 'hunt-loot' }, d.ore ? h('b', null, glyph('shard', 16), short(d.ore)) : '',
            d.nap > 600 ? h('small', { title: 'Estimated time since last move' }, glyph('wait', 12), beatsAsTime(d.nap)) : '',
            !d.ore && d.nap <= 600 ? glyph('go', 16) : ''))));
    }
  }
  function paintFoot(box: HTMLElement) {
    if (route.village) box.append(village());
    if (!order.length) return;
    if (surprise.disabled && !sel && narrowed() && !partial && order.length <= PAGE) {
      box.append(h('button', { type: 'button', class: 'hunt-widen', onclick: widen }, 'NO PICKS · SHOW ALL DENS'));
      return;
    }
    const turn = (by: number) => {
      page += by; list.scrollTop = 0; repaintPage();
      list.querySelector('button')?.focus({ preventScroll: true });
    };
    const prev = button('Previous page', 'back', () => turn(-1));
    const next = button('Next page', 'go', () => turn(1));
    prev.disabled = page === 0; next.disabled = (page + 1) * PAGE >= order.length;
    const stamp = freshness();
    const scanned = seen.size ? order.filter(d => !d.mine && seen.has(d.id)).length : 0;
    const holderLabel=(n:number)=>short(n)+(n===1?' RIVAL WITH ':' RIVALS WITH ');
    box.append(partial && stamp !== 'OFFLINE' ? h('span', { class: 'hunt-source' }, failed ? 'RETRYING…' : 'SCOUTING…') :
      stamp ? h('span', { class: 'hunt-source hunt-old' }, glyph('wait', 15), stamp) :
      scanned ? h('span', { class: 'hunt-source' }, scanned, ' / ', order.filter(d => !d.mine).length, ' SEEN') :
      filter === 'quiet' ? h('span', { class: 'hunt-source' }, 'IDLE WITH SHARDS') :
      filter !== 'all' && !route.village ? h('span', { class: 'hunt-source' }, filter==='rich' ? 'ADD IDLE FOR QUIET DENS' : 'ADD SHARD FOR LOOT') :
        h('span', { class: 'hunt-source' }, holderLabel(order.filter(d=>!d.mine && d.ore).length), glyph('shard', 14, '#FF8599'), h('span', { class: 'sr' }, 'shards')));
    if (order.length > PAGE) box.append(prev, h('span', null, (page + 1) + ' / ' + Math.ceil(order.length / PAGE)), next);
  }
  function repaintPage() {
    stable(list, paintList); stable(foot, paintFoot);
  }

  function paintCard(card: HTMLElement) {
    clear(card);
    const d = selected();
    const missing = !!sel && !d && loaded && !partial && roster.roster?.source !== 'cache' && !failed;
    card.hidden = !d && !missing;
    if (missing) {
      card.append(h('div', { class: 'hunt-missing' }, glyph('hunt', 42),
        h('h2', null, 'TRAIL GONE'), h('p', null, fallbackName(sel!) + ' is no longer on this map.'),
        h('button', { type: 'button', class: 'cbtn small cyan', onclick: () => choose(null) }, 'BACK TO SEARCH')));
    }
    if (!d) return;
    const f = empire.players.get(d.id), me = empire.commander;
    const row = roster.get(d.id);
    const report = row && f ? inspectDen(row, f, d.mine ? null : me, quietLoot(d), Date.now()) : null;
    const king = f ? wyrmOf(f) : null;
    const defending=!!report?.defending && !d.mine;
    const raiding=!!report?.raiding && !d.mine;
    const home = f?.fleet?.status !== 'away';
    const unknown = !f || report?.state === 'unknown' || (home && fleetUnknown(f));
    const partialPack = unknown || report?.stamp === 'PARTIAL';
    const kingWord = unknown ? '…' : !home ? 'AWAY' : !king || !alive(king) ? 'DOWN' : !king.online ? 'NAP' : 'HOME';
    const guards = report?.guards ?? [];
    const cover = guards.find(g => g.ambit === king?.ambit);
    const pack = report?.pack ?? [];
    const reachers = report?.reachers ?? [];
    const stamp = freshness(f) || report?.stamp;
    const picked = lead?.id === d.id && !stamp;
    const recall = !defending && lead && lead.id !== d.id ? order.find(row=>row.id===lead?.id) : undefined;
    const clan = clanOf(d.clan);
    const byline = defending ? 'PROWLERS · YOUR DEN' : raiding ? 'YOUR RAID' : d.name === fallbackName(d.id)
      ? (d.mine ? 'YOUR DEN' : 'RIVAL DEN')
      : (d.mine ? 'YOUR DEN ' : 'CHIEF ') + tag(d.id);
    const ore = report?.stamp === 'CHANGED' ? d.ore : f?.ore ?? d.ore;
    const fact = (icon: GlyphName, label: string, value: string, color = '') =>
      h('div', null, h('dt', null, glyph(icon, 15), label), h('dd', { style: { color } }, value));
    const verdict = defending ? 'defend' : report?.state ?? 'unknown';
    const danger = !d.mine && !stamp && (defending || verdict === 'open' || verdict === 'guarded') && report?.danger;
    const state = !f ? 'MAP ONLY' : report?.stamp === 'PARTIAL' || report?.stamp === 'CHANGED' ? 'UNKNOWN' :
      stamp ? 'LAST READ' : report?.title ?? 'UNKNOWN';
    const source = defending ? 'Defense' : f ? 'Den report' : failed || roster.roster?.source === 'cache' ? 'Saved map' :
      roster.roster?.source === 'clan' ? 'Clan map' : 'Public map';
    const age = reportAge(f ? f.readAt : roster.roster?.at, Date.now());
    const ward = defending || report?.stamp==='CHANGED' ? null : f?.planet?.planetAttributes?.planetaryShield;
    const ready = raidReadiness(me, f);
    const fighting = defending || raiding;
    const tip = defending ? stamp ? 'RECHECK THE INCOMING PACK' : king && alive(king) ? 'DEFEND · FELL THEIR KING' : 'CHECK THE FIGHT IN PROWL' :
      !fighting && me && ready === 'elsewhere' ?
      h('a', { href: currentRaid(me, route.village) }, 'RETURN TO RAID', glyph('go', 15)) :
      !f ? 'DEFENSES UNCONFIRMED' :
      report?.stamp === 'CHANGED' ? 'NEW MAP · DEFENSES UNKNOWN' :
      report?.stamp === 'PARTIAL' ? 'MISSING PACK DETAILS' :
      stamp ? verdict === 'open' ? 'WAS OPEN · KING MAY RETURN' : 'DEFENSES MAY HAVE CHANGED' :
      verdict === 'unknown' ? 'DEFENSES UNCONFIRMED' :
      verdict === 'full' ? 'WAIT FOR ROOM IN THE SKY' :
      ready === 'unknown' ? 'YOUR PACK IS UNCONFIRMED' :
      !fighting && (ready === 'missing' || ready === 'sleeping') ?
        h('a', { href: '#/den' }, ready === 'missing' ? 'CALL A KING IN DEN' : 'WAKE YOUR KING IN DEN', glyph('go', 15)) :
      !f.ore ? 'NO SHARDS TO SNATCH'
      : verdict === 'open' ? kingWord === 'NAP' ? 'KING ASLEEP' : kingWord==='AWAY' ? 'PACK AWAY' : 'NO KING ON GUARD'
      : me && !reachers.length ? 'KING OUT OF REACH'
      : cover ? beastName(cover.typeId) + ' BLOCKS'
      : report?.riskyDuel ? 'COUNTERS RISK YOUR KING'
      : !me ? 'KING ON GUARD' : reachers.length + ' KIN IN RANGE';
    const hp = (p:PlayerState|undefined|null) => {
      const w=wyrmOf(p??null);
      return !p || fleetUnknown(p) ? '…' : !w || !alive(w) ? 'DOWN' : w.health+' HP';
    };
    const again = button('Next rival · scout another den', 'dice', randomRival);
    again.className = 'cbtn small cyan hunt-again';
    again.append('NEXT');
    again.disabled = surprise.disabled;
    const meetings=me && wallet.unlocked && wallet.active?.playerId===me.playerId && !d.mine
      ? encounters(me.playerId).filter(x=>x.rival===d.id):[];
    const record=tally(meetings);
    card.append(
      h('div', { class: 'hunt-identity' },
        button('Close', 'close', () => choose(null)),
        h('div', { class: 'hunt-portrait', style: { '--flag': clan.color } },
          kinIcon(1, 78, { enemy: !d.mine, crown: true, seedFrom: d.id, asleep: kingWord === 'NAP', building: kingWord === 'DOWN' ? .001 : null })),
        h('div', { class: 'hunt-name' },
          h('small', null, stamp ? h('span', { class: 'hunt-old' }, stamp, ' · ') : null, byline),
          h('h2', { style: { fontSize: nameFit(d.name) }, title: d.name }, d.name),
          h('span', { title: clan.name }, glyph('clan', 14, clan.color), clan.name))),
      !d.mine ? h('div', { class: 'hunt-verdict', 'data-state': verdict, 'data-check': stamp || null, 'data-risk': !!danger },
        h('strong', { role: 'status' }, state),
        h('span', { class: 'hunt-stamp' + (stamp ? ' hunt-old' : '') }, source, ' · ', age),
        h('button', { type: 'button', class: 'hunt-freshen', disabled: !!rechecking,
          'aria-label': 'Recheck this den report', onclick: () => retryReport(d.id) },
          rechecking === d.id ? '…' : !f ? 'CHECK' : verdict === 'unknown' ? 'RETRY' : 'RECHECK')) : '',
      defending && me ? h('dl', { class:'hunt-facts hunt-defense', 'aria-label':'Fight at your Den' },
        fact('shard','AT RISK',short(me.ore),'#ff96ac'),
        fact('king','MY KING',hp(me),'var(--cyan)'),
        fact('king','THEIRS',hp(f),'#ff96ac'),
        fact('guard','GUARDS',partialPack?'…':String(guards.length)),
        fact('pack','FOES',partialPack?'…':String(pack.length+(king && alive(king)?1:0)))) :
      h('dl', { class: 'hunt-facts' },
        fact('shard', 'SHARD', ore ? short(ore) : !f && partial ? '…' : 'NONE', ore ? '#FF8397' : ''),
        fact('wait', 'IDLE', d.nap && home ? '~' + beatsAsTime(d.nap) : '—'),
        fact('king', 'KING', kingWord, kingWord === 'HOME' ? 'var(--yellow)' : ''),
        fact('guard', 'GUARDS', partialPack ? '…' : String(guards.length)),
        fact('pack', 'PACK', partialPack ? '…' : home ? String(pack.length) : 'AWAY')),
      d.mine ? '' : h('div', { class: 'hunt-reach' + (picked ? ' hunt-win' : '') },
        picked ? h('b', null, glyph('star', 15), 'FOX’S PICK') : null, tip,
        ward != null ? h('span', { title: matchMedia('(hover: hover)').matches ? 'Ward slows the snatch' : null }, glyph('ward', 16), 'WARD ', ward) : null),
      danger ? h('p', { class: 'hunt-danger', role: 'status' }, glyph('pounce', 16), danger) : '',
      !d.mine && !fighting && me && (ready === 'open' || ready === 'guarded') ?
        h('p', { class: 'hunt-exposure' }, denRisk(me)) :
        !d.mine && !f && me && ready!=='elsewhere' ?
          h('p',{class:'hunt-exposure'},'Preview keeps your pack at home.') : '',
      h('div', { class: 'hunt-actions' },
        h('a', { class: 'cbtn small', href: '#/den/' + d.id }, glyph('eye', 18), 'PEEK'),
        d.mine ? h('a', { class: 'cbtn small yellow', href: '#/den' }, glyph('den', 18), 'DEN') : matchup(d.id, raiding, defending),
        !d.mine && !again.disabled ? again : null),
      meetings.length ? h('a',{class:'hunt-rehearse',href:'#/homecoming/'+d.id},glyph('book',16),
        'OUR HISTORY · '+record.wins+' W · '+record.losses+' L') : '',
      recall && lead ? h('button', { type: 'button', class: 'hunt-recall',
        onclick: () => {
          if (!lead || lead.id !== recall.id || !stillThere(lead, roster.get(recall.id), empire.commander, Date.now()) || freshness()) { paint(); return; }
          choose(recall.id);
        } }, kinIcon(3, 42, { still: true }), h('span', null,
        h('small', null, 'FOX’S PICK · ', lead.title), h('b', null, recall.name)),
        glyph('shard', 16), short(lead.ore), glyph('go', 17)) : '',
      again.disabled && narrowed() && !partial ? h('button', { type: 'button', class: 'hunt-widen', onclick: widen },
        'No other picks here. ', h('b', null, 'SHOW ALL DENS')) : '',
      !me && !wallet.active?.playerId ? h('a', { class: 'hunt-rehearse', href: route.link('practice', d.id) },
        glyph('pounce', 17), 'PRACTICE A RAID', glyph('go', 14)) : '');
    if (f && !partialPack && (pack.length || king && alive(king) || Number(ward) > 0)) {
      const types = new Map<number, number>();
      for (const unit of pack) types.set(unit.typeId, (types.get(unit.typeId) || 0) + 1);
      const threats=stamp ? [] : report?.threats || [];
      const alert=new Map<number,number>();
      for (const unit of threats) alert.set(unit.typeId,(alert.get(unit.typeId)||0)+1);
      const current = cardEl.querySelector('details');
      const open = current?.dataset.chief === d.id ? current.open :
        previous?.selected === d.id ? previous.reportOpen : window.innerWidth >= 1150;
      card.append(h('details', { class: 'hunt-pack', 'data-chief': d.id, open },
        h('summary', null, defending ? 'INCOMING PACK' : threats.length ? 'THREATS TO YOUR KING' :
          home ? reachers.length ? 'YOUR REACH & DEFENSES' : 'DEFENSES' : 'PACK AWAY'),
        h('div', { class: 'hunt-brief' },
          threats.length ? h('section',{class:'hunt-reachers hunt-threats'},
            h('b',null,defending ? 'CAN REACH YOUR KING' : 'IN RANGE DURING SNATCH'),
            h('p',null,...[...alert].map(([id,n])=>h('span',null,beastName(id),n>1?' ×'+n:'')))) : null,
          defending ? h('p',null,stamp ? 'Check the latest report before defending.' :
            'Your shards are at stake. Defend your Den in Prowl.') : null,
          picked ? h('p', { class: 'hunt-whisper' }, verdict === 'open' ?
            '“No king on watch. Snatch before they’re back!”' :
            '“A clear shot at the crown! Watch for counters.”') : null,
          reachers.length ? h('section', { class: 'hunt-reachers' }, h('b', null, 'CAN AIM AT THE KING'),
            h('p', null, ...[...new Set(reachers.map(a => a.typeId))].map(id => h('span', null, beastName(id))))) : null,
          king && alive(king) ? h('strong', null, glyph('king', 18), defending?'RIVAL KING · ':'KING · ', inRealm(king.ambit), ' · ', king.health, ' HP') : null,
          cover ? h('p', null, beastName(cover.typeId), d.mine ? ' takes hits aimed at your king.' :
            ' takes hits aimed at the king. Check the counters before targeting a guard directly.') :
            guards.length ? h('p', null, 'Guards in other realms can counter, but they can’t take the king’s hit.') : null,
          pack.length ? h('p',null,pack.filter(k=>k.online).length,' of ',pack.length,pack.length===1?' escort awake.':' escorts awake.',
            guards.length?' Guards count as escorts.':'') : null,
          Number(ward) > 0 ? h('p', null, 'Ward ', ward, d.mine ? ' slows an incoming snatch.' :
            ' slows the snatch. You can leave the totems standing.') : null,
          d.nap && home ? h('p', null, 'Idle estimates time since the last move. A Chief can return at any time.') : null),
        h('ul', null, ...[...types].map(([id, count]) => h('li', null,
          kinIcon(id, 52, { enemy: !d.mine, still: true, wide: true }), beastName(id), h('b', null, '×' + count))))));
    }
  }

  function paintMap(rows: HuntDen[]) {
    const d = selected();
    const local = scope || d?.clan || (rows.length && rows.every((r) => r.clan === rows[0].clan) ? rows[0].clan : null);
    scene.selected = d?.id ?? null;
    const chartRows = d && !rows.includes(d) ? [...rows, d] : rows;
    scene.set(chartRows, clans, local);
    back.hidden = !scope;
    tools.hidden = !chartRows.length;
    headline.hidden = !clans.size; headline.value = local || '';
    stable(note, (box) => {
      const me = empire.commander;
      if ((!d || d.mine) && me?.fleet?.status === 'away') {
        box.append(h('a', { class: 'hunt-return', href: currentRaid(me, route.village) },
          glyph('prowl', 19), 'RETURN TO RAID', glyph('go', 15)));
        return;
      }
      if (route.village || d && !d.mine) return;
      if (!rows.length) return;
      if (!local) box.append(glyph('sun', 19, 'var(--yellow)'), 'Pick a sun to see its dens');
      else box.append(glyph('den', 18, '#65E8FD'), 'Den', glyph('shard', 18, '#FF5977'), 'Shard',
        rows.length > 18 ? ' · Tap numbers to zoom' : '');
    });
    stable(signal, (box) => {
      box.hidden = !!chartRows.length;
      if (!box.hidden) box.append(glyph('hunt', 72), h('strong', null, !loaded || (partial && !failed) ? 'SCOUTING…' : failed && (partial || !dens.size) ? 'SCENT LOST' :
        filteredMatches ? 'FILTERED OUT' : search.value && dens.size ? 'NO MATCHES' : filter === 'quiet' && dens.size ? 'NO IDLE LOOT' :
          filter === 'rich' && dens.size ? 'NO SHARD TRAILS' : 'NO DENS'),
        failed && !dens.size ? h('button', { type: 'button', class: 'cbtn small yellow', onclick: () => void load() }, 'RETRY') : '',
        !dens.size ? h('a', { class: 'hunt-rehearse', href: route.link('practice', null) }, glyph('pounce', 17), 'PRACTICE A RAID') : '');
    });
  }

  function paint() {
    const now = Date.now();
    track(now);
    const q = search.value.trim().toUpperCase();
    const exactId = /^\d+$/.test(q) ? '1-'+q : q;
    filteredMatches = 0;
    const rows = [...dens.values()].filter((d) => {
      if (q && !d.name.includes(q) && !clanOf(d.clan).name.includes(q) && d.id !== exactId && tag(d.id) !== q) return false;
      if ((!scope || d.clan === scope) && filterDen(d,filter)) return true;
      if (q) filteredMatches++;
      return false;
    });
    paintMap(rows);
    const blocked = paintScout(rows, now);
    // Network changes must not move a row under a pointer or keyboard focus.
    const hold = freeze || list.contains(document.activeElement);
    const rank = hold && order.length ? new Map(order.map((d, i) => [d.id, i])) : null;
    // Mark Fox's pick in place. Promoting it to row one strands a player
    // on an unrelated page after returning from a raid preview.
    order = rows.sort((a, b) => rank ? (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity) :
      (blocked.size && Number(blocked.has(a)) - Number(blocked.has(b))) || trailOrder(a, b));
    page = restore && position ? scoutPage(order, PAGE, position.page, position.anchor) : scoutPage(order, PAGE, page);
    count.setAttribute('aria-busy', String(!loaded || partial));
    count.textContent = loaded && dens.size ? order.length.toLocaleString('en-US') + (partial ? '+ DENS' : order.length === 1 ? ' DEN' : ' DENS') : '';
    keepFocus(el, () => { stable(seg, paintFilters); repaintPage(); stable(cardEl, paintCard); });
    restorePosition();
  }

  // Keep the list above the on-screen keyboard until a rival is picked or the sheet is closed.
  search.addEventListener('focus', () => { if (expand.offsetWidth) expandRoster(true); });
  search.addEventListener('input', reset);
  search.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const now = Date.now();
    const first = order.find(d => eligible(d, now)) || order[0];
    if (first) { e.preventDefault(); choose(first.id); }
  });
  const onEsc = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || document.querySelector('.veil') || e.defaultPrevented) return;
    if (sel) choose(null);
    else if (el.classList.contains('expanded')) expandRoster(false);
    else if (narrowed()) widen();
    else scene.frame();
    e.preventDefault();
  };
  document.addEventListener('keydown', onEsc);
  // Recompute idle estimates with the current beat. If no live patch feed is
  // available, also refresh the data, instead of repeatedly aging a stale copy.
  const refresh = () => {
    const r = roster.roster;
    if (document.hidden || !r) return;
    if (Date.now() - lastIdleCheck >= 60_000) take(r);
    const maxAge = grass.state === 'live' ? 5 * 60_000 : 60_000;
    if (Date.now() - r.at >= maxAge && navigator.onLine !== false) void load();
    refreshLabels();
  };
  function refreshLabels() {
    if (gone) return;
    const now = Date.now();
    if (full.expire(now) || mapStamp !== freshness() || track(now)) { paint(); return; }
    stable(foot, paintFoot);
    if (selected()) stable(cardEl, paintCard);
  }
  const timer = window.setInterval(refresh, 15_000);
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('online', refreshLabels);
  window.addEventListener('offline', refreshLabels);
  const offBeat = live.onBlock(() => { offBeat(); if (!document.hidden && roster.roster) take(roster.roster); });
  let trip = '';
  const offs = [offBeat, live.onState(refreshLabels), live.onReconnect(() => { if (!document.hidden) void load(true); }), roster.onChange(take),
    empire.onChange(() => {
      let changed = readReports();
      const me = empire.commander;
      const away = me?.fleet?.status === 'away' ? currentRaid(me, route.village) : '';
      if (away !== trip) { trip = away; changed = true; }
      const d = selected();
      const f = d && empire.players.get(d.id);
      if (d && f) {
        // A repeated empire notification is not a fresh observation. Do not
        // replace a newer shard reading with the last report after a patch.
        if (!observed.has(f) && f.planetId === roster.get(d.id)?.planetId && f.readAt >= (roster.roster?.at || 0)) {
          observed.add(f);
          roster.observe(d.id, f.ore, f.lastAction);
        }
        const nap = idle(roster.get(d.id)?.lastAction ?? 0, d.mine, f, live.height || me?.readHeight || 0);
        if (d !== selected()) return; // observe already repainted the roster
        changed ||= (d.nap > 600) !== (nap > 600) || (d.nap > 600 && beatsAsTime(d.nap) !== beatsAsTime(nap));
        d.nap = nap;
      }
      if (changed || track(Date.now())) paint(); else if (d) stable(cardEl, paintCard);
    }),
    wallet.onChange(() => {
      if (chief !== wallet.active?.playerId) {
        chief = wallet.active?.playerId;
        full = new FullSkies();
        widen();
      }
      if (roster.roster) take(roster.roster);
    })];
  void guilds().then((g) => {
    published = new Map(g.map((x) => [x.id, x]));
    if (roster.roster) take(roster.roster);
  }).catch(() => { /* use the clan's local name */ });
  if (!loaded) paint();
  void load();

  return {
    el, title: 'HUNT', enter: restorePosition,
    leave: () => {
      lastBrowse = {
        chief, selected: sel, filter, scope, query: search.value,
        seen, full, lead, village: route.village,
        expanded: el.classList.contains('expanded'), position: capturePosition(),
        reportOpen: !!cardEl.querySelector('details')?.open,
      };
      gone = true; clearInterval(timer); clearTimeout(retry);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('online', refreshLabels);
      window.removeEventListener('offline', refreshLabels);
      document.removeEventListener('keydown', onEsc);
      offs.forEach((f) => f()); scout(null); stage.dispose();
    },
  };
}
