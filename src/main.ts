/* Furrency boots: the net's heartbeat (live), the paw (wallet), the chiefs it commands (empire), the
 * howl engine (pow) and the deed queue (txq) — then the frame and the screens, routed by hash. */
import './styles.css';
import { LCD_URL } from './chain/lcd';
import { live } from './chain/live';
import { wallet } from './wallet/wallet';
import { empire } from './game/empire';
import { pow } from './pow/pow';
import { creditOf } from './pow/work';
import { txq } from './wallet/queue';
import { resumeEnlist } from './game/enlist';
import { h, toast } from './core/dom';
import { playCovered } from './core/play-focus';
import { audio, ambience } from './core/audio';
import { beastName, tag } from './lore';
import { openPact } from './ui/pact';
import { mountShell } from './ui/shell';
import { takeClaim } from './core/claims';
import { canRetry } from './game/actions';
import { refreshCatalogue, typeOf } from './data/catalogue';
import type { Screen, Ctx } from './screens/types';
import { grass } from './grass/grass';
import { startAlarms, watchAway } from './ui/alarms';
import { clan } from './net/clan';
import { raidNotice, startBook } from './game/book';

const MAKERS: Record<string, () => Promise<(ctx: Ctx) => Screen>> = {
  chief: () => import('./screens/chief').then((m) => m.chief),
  masquerade: () => import('./screens/masquerade').then((m) => m.masquerade),
  stickers: () => import('./screens/stickers').then((m) => m.stickers),
  book: () => import('./screens/book').then((m) => m.book),
  lantern: () => import('./screens/lantern').then((m) => m.lantern),
  nook: () => import('./screens/nook').then((m) => m.nook),
  ferry: () => import('./screens/ferry').then((m) => m.ferry),
  passport: () => import('./screens/passport').then(m=>m.passport),
  visit: () => import('./screens/nook').then((m) => m.nook),
  pairs: () => import('./screens/pairs').then((m) => m.pairs),
  cup: () => import('./screens/cup').then((m) => m.cup),
  curling: () => import('./screens/curling').then(m=>m.curling),
  arcade: () => import('./screens/arcade').then((m) => m.arcade),
  flowers: () => import('./screens/flowers').then((m) => m.flowers),
  delivery: () => import('./screens/delivery').then((m) => m.delivery),
  '': () => import('./screens/gate').then((m) => m.gate),
  rush: () => import('./screens/rush').then((m) => m.rush),
  den: () => import('./screens/den').then((m) => m.den),
  homecoming: () => import('./screens/homecoming').then((m) => m.homecoming),
  hunt: () => import('./screens/hunt').then((m) => m.hunt),
  practice: () => import('./screens/practice').then((m) => m.practice),
  rehearsal: () => import('./screens/rehearsal').then((m) => m.rehearsal),
  prowl: () => import('./screens/prowl').then((m) => m.prowl),
  glow: () => import('./screens/glow').then((m) => m.glow),
  kin: () => import('./screens/kin').then((m) => m.kin),
  glyphs: () => import('./screens/glyphs').then((m) => m.glyphs),
};

const app = document.getElementById('app')!;
const bootStep = document.getElementById('boot-step')!;
const shell = mountShell(app, () => openPact(), explore);
let current: Screen | null = null;
const alarms = startAlarms((p) => { location.hash = p; });
watchAway();
let routing = 0;
let dismissMap: (() => void) | undefined;

/** Open Explore over an activity without tearing it down. The dialog pauses
 * timed games immediately, even on the first download of the islands. */
async function explore() {
  if (dismissMap || document.body.dataset.route === 'ferry') return;
  const loading = h('button', { type:'button', class:'cbtn yellow', onclick:()=>close() }, 'Loading islands · Cancel');
  const panel = h('dialog',{class:'ferry-overlay','aria-label':'Explore Furrency',
    oncancel:(e:Event)=>{e.preventDefault();close();},
    onkeydown:(e:KeyboardEvent)=>e.stopPropagation()},loading);
  let map: Screen | undefined;
  const close = () => {
    if (dismissMap !== close) return;
    dismissMap = undefined;
    map?.leave();
    panel.close(); panel.remove();
  };
  dismissMap = close;
  document.body.append(panel); panel.showModal();
  try {
    const {ferry} = await import('./screens/ferry');
    if (dismissMap !== close) return;
    map = ferry(context('#/ferry'),close);
    panel.replaceChildren(map.el);
    map.enter?.();
    map.el.focus({preventScroll:true});
  } catch {
    close();
    toast('ISLANDS UNAVAILABLE · CHECK THE LINK', 'warn');
  }
}

function context(route:string,param?:string):Ctx {
  return {route,param,go:p=>{location.hash=p;},pact:openPact,howl:()=>shell.toggleHowl(true)};
}

function parse(): { name: string; param?: string; path: string } {
  const raw = (location.hash || '#/').replace(/^#\/?/, '');
  const [name, encoded] = raw.split('/');
  let param: string | undefined;
  // Photo, rink and Cup links use a single canonical, URL-safe token. Never open a
  // partial link by discarding a malformed suffix.
  if (name==='pairs' || ((name==='cup' || name==='curling') && raw!==name)) param=raw.slice(name.length+1);
  else if (name!=='visit' || raw===name+'/'+encoded) {
    try { if (encoded) param = decodeURIComponent(encoded); } catch { /* malformed link, use the base screen */ }
  }
  return { name: Object.hasOwn(MAKERS, name) ? name : '', param, path: '#/' + (Object.hasOwn(MAKERS, name) ? name : '') };
}

/** A new deployment can replace an unopened chapter while a tab is still
 * running. Let the player choose when to reload. Never retry a live action. */
function missingChapter(): Screen {
  return {
    title: 'Lost trail',
    el: h('section', { class: 'screen scrolls missing-chapter', role: 'alert' },
      h('div', null,
        h('h1', null, 'Lost the trail!'),
        h('p', null, 'This part of the game couldn’t load. Check your connection and reload to pick up the latest game files.'),
        h('button', { class: 'cbtn yellow', onclick: () => location.reload() }, 'Reload game'),
        h('a', { href: '#/' }, 'Back to title'))),
    leave() {},
  };
}

async function route() {
  dismissMap?.();
  const my = ++routing;
  const r = parse();
  const make = await MAKERS[r.name]().catch((error) => {
    console.warn('[chapter] load failed', r.name, error);
    return missingChapter;
  });
  if (my !== routing) return;
  // a comic panel wipes across between places; the new place appears under it
  if (current && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const w = document.createElement('div'); w.className = 'wipe'; document.body.append(w);
    setTimeout(() => w.remove(), 325);
    await new Promise((res) => setTimeout(res, 125));
    if (my !== routing) return;
  }
  const from=document.body.dataset.route;
  current?.leave();
  shell.slot.textContent = '';
  document.body.dataset.route = r.name || 'gate';
  // peeking at another chief's den is part of the hunt
  shell.setRoute(r.name === 'den' && r.param && r.param!=='daily' ? 'hunt' : r.name);
  current = make({...context(r.path,r.param),from});
  shell.slot.append(current.el);
  current.enter?.();
  // a new place takes the keyboard's focus, so Tab starts inside it
  shell.slot.setAttribute('tabindex', '-1');
  // focus lands where the keys can work: a scrolling page takes focus itself, so Space, PageDown and the
  // arrows scroll it (GLYPHS, KIN); other places focus the slot
  if (!document.querySelector('.veil')) {
    const scroller = shell.slot.querySelector<HTMLElement>('.scrolls,.ferry');
    if (scroller) { scroller.tabIndex = -1; scroller.focus({ preventScroll: true }); } else shell.slot.focus({ preventScroll: true });
  }
  document.title = current.title ? `${current.title} · Furrency` : 'Furrency — Be the Alpha';
}

/* The herald: deeds that land or fail, told once as a short sign, wherever the chief is. */
// Queue records that could not be read were set aside, not thrown away; what they did is unknown.
if (txq.quarantined) toast('Queue records set aside — fate unknown', 'warn', 9000);

txq.onSettled((j) => {
  const claimed=takeClaim(j.id);
  const urls = j.msgs.map((m) => m.typeUrl).join();
  if (j.source === 'pow' && j.status === 'success') {
    if (/StructBuildComplete/.test(urls)) {
      const sid = String((j.msgs[0]?.value as Record<string, unknown>)?.structId || '');
      const own = empire.ownerOf(sid)?.structs.get(sid);
      const id = own?.typeId || (j.events || []).map((e) => (e.data as { structure?: { type?: string } })?.structure?.type).find(Boolean);
      toast(`${id && typeOf(id) ? beastName(Number(id)) : 'KIN'} · UP!`, 'player', 4000);
    } else if (/OreMinerComplete|OreRefineryComplete/.test(urls)) {
      // one step a day: only the last of a run pays
      const dig = /OreMinerComplete/.test(urls), c = creditOf(j.events), word = dig ? 'DIG' : 'FORGE';
      if (c?.paid) { toast(dig ? 'DIG! +SHARD' : 'FORGE! +ALPHA', 'player', 6000); if (j.playerId) alarms.landed(dig ? 'dig' : 'forge', j.playerId); }
      else toast(c ? `${word} ${c.step}/${c.required} · CREDITED` : `${word} · CHECK DAILY`, c ? 'player' : 'warn', 5000);
    }
    else if (/PlanetRaidComplete/.test(urls)) {
      const notice=raidNotice(j,wallet.active);
      toast(notice.text, notice.confirmed ? 'player' : 'warn', 5000);
      if (!notice.confirmed) return;
    }
    audio.howl();
    return;
  }
  if (j.status === 'success' && /StructBuildInitiate/.test(urls)) {
    const hint = !pow.settings.enabled ? 'HOWL PAUSED' : !pow.settings.autoSubmit ? 'AUTO CLAIM OFF' : 'KEEP TAB OPEN';
    toast('CALLING · ' + hint, 'player', 3000); audio.pop(); return;
  }
  if (j.status === 'success' && document.body.dataset.route === 'prowl' && /StructAttack$/.test(urls)) return;
  if (j.status === 'success') { toast(`${j.label.split(' · ')[0]} · DONE`, 'player', 2200); audio.click(); return; }
  if (j.status === 'failed' && claimed) return;
  if (j.unknown) { toast('MOVE UNCONFIRMED · STILL CHECKING', 'warn', 7000); return; }
  if (j.status === 'failed' && j.source === 'pow' && /PlanetRaidComplete$/.test(urls)) return;
  if (j.status === 'failed') { toast(j.error || 'NOPE', 'enemy', 7000, canRetry(j) ? { label: 'AGAIN', run: () => { if (canRetry(j)) txq.retry(j.id); } } : undefined); audio.thud(); }
});

async function boot() {
  bootStep.textContent = 'LINK';
  live.start();
  // the long-run block time, for steady idle hours (re-read every 10 minutes)
  live.onBlock(() => { void live.steady(LCD_URL); });
  // the chain's own numbers for every kin (build pulse, howl difficulty…), over the bundled snapshot
  refreshCatalogue(LCD_URL).then((c) => { if (c.length) console.info('[catalogue] the chain changed', c.join(', ')); }, () => undefined);
  bootStep.textContent = 'PAW';
  await Promise.race([wallet.restore(), new Promise((r) => setTimeout(r, 5000))])
    .catch((e) => toast(tag((e as Error).message), 'enemy', 9000, { label: 'PAW', run: () => openPact() }));
  // Recover stories from confirmed receipts, even when the player never opened Prowl.
  startBook();
  wallet.onChange(resumeEnlist); resumeEnlist();
  void empire; void pow;
  if (wallet.state === 'locked' && txq.active.length) toast(`${txq.active.length} DEEDS · UNLOCK`, 'warn', 6000, { label: 'UNLOCK', run: () => openPact() });
  // GRASS, the clan's live feed: it patches the chiefs we follow the moment the chain changes them,
  // and asks for a fresh read of exactly the chief an event touched (no waiting for the next sweep)
  grass.on(undefined, (e) => {
    if (e.kind === 'block') return;
    if (e.kind === 'grid' && e.objectId && /^1-\d+$/.test(e.objectId) && empire.isTracked(e.objectId)) empire.patchGrid(e.objectId, e.category, e.data.value);
    const d = e.detail || {};
    for (const id of [e.playerId, e.planetId, e.objectId, d.struct_id, d.fleet_id, d.attackerPlayerId, d.defender_struct_id, d.protected_struct_id]) {
      if (typeof id === 'string' && /^\d+-\d+$/.test(id) && empire.isTracked(id)) empire.poke(id);
    }
  });
  // sign in to the chief's clan in the background: the Guild API then serves their reads
  wallet.onChange(() => { void clan.ready(); });
  void clan.ready();
  window.addEventListener('hashchange', route);
  // Start the screen immediately. The title art and type load independently.
  void document.fonts?.load('20px "Signs"').catch(() => { /* System fonts work offline. */ });
  await route();
  const b = document.getElementById('boot');
  b?.classList.add('gone');
  setTimeout(() => b?.remove(), 900);
  document.addEventListener('pointerdown', () => { ambience.start(); }, { once: true });
  // Touch becomes an audio gesture on release. A click also includes keyboard activation.
  document.addEventListener('click', (e) => {
    if ((e.target as HTMLElement)?.closest?.('.cbtn, .rail a, .choice, .callcard, .kinrow, .prey')) audio.click();
  }, true);
  // 1–6 jump between places (never while typing)
  const keys = ['den', 'hunt', 'prowl', 'glow', 'kin', 'glyphs'];
  document.addEventListener('keydown', (e) => {
    const tgt = e.target as HTMLElement;
    if (e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey || tgt?.isContentEditable ||
        /INPUT|TEXTAREA|SELECT/.test(tgt?.tagName) || playCovered()) return;
    const i = Number(e.key) - 1;
    if (i >= 0 && i < keys.length) location.hash = `#/${keys[i]}`;
  });
}

// the playtest probe (src/qa/probe.ts): in dev, or when asked for
try {
  const want = (import.meta as { env?: { DEV?: boolean } }).env?.DEV || /[?&]probe\b/.test(location.search) || localStorage.getItem('furrency.probe') === '1';
  if (want) void import('./qa/probe').then((m) => m.installProbe());
} catch { /* no probe */ }

void boot();
