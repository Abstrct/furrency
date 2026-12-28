/* The Den: local play and confirmed memories sit alongside the live island.
 * Only real game actions pass through deed(). Visiting another den is read-only. */
import './den.css';
import { kinGames } from '../game/kin-games/catalogue';
import { packGames, gameHosts, dailyStars } from './den-games';
import { gameDay, watchGameScores } from '../game/kin-games/records';
import { h, svg, clear, toast, confirmBox, keepFocus, stable, modal } from '../core/dom';
import type { Ctx, Screen } from './types';
import { mountStage } from '../art/stage';
import { DenScene, type DenUnit, type FreeSlot } from '../scenes/den';
import { glyph, type GlyphName } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { empire, type OwnedStruct, type PlayerState } from '../game/empire';
import { act, actionBlock, buildBlock, canRetry, exploreConfirmed, verbsFor } from '../game/actions';
import { wallet } from '../wallet/wallet';
import { enlisting } from '../game/enlist';
import { txq, type TxJob } from '../wallet/queue';
import { claimJob, releaseClaim } from '../core/claims';
import { STRUCT_TYPES, typeOf, AMBIT_FLAG, type Ambit, type StructType } from '../data/catalogue';
import { num } from '../chain/lcd';
import { live } from '../chain/live';
import { isRig, pow } from '../pow/pow';
import { creditOf } from '../pow/work';
import { howlEtaWord, howlProgress } from '../pow/howl';
import { worldLabel, pace, AMBIT_OF_REALM, REALMS, REALM_COLOR, REALM_NAME, REALM_OF_AMBIT, WARD_CRAFT, beastName, fmtAlpha, fmtMana, lore, reachOf, shards, tag } from '../lore';
import { owned, playerName, raidersAt, realmOf } from '../realm';
import { reservedSlots } from '../game/actions';
import { audio } from '../core/audio';
import { losses } from '../ui/alarms';
import { roster } from '../net/roster';
import { touchedIds } from '../game/empire';
import { spendableAlpha } from '../game/funds';
import { parseAlpha } from '../core/util';
import { bondName, festival, homeKey, readHome, saveHome, watchHome, type Home } from '../game/home';
import { rivalNames } from '../game/rival-names';
import { hasNewMail } from '../game/homecoming';
import { kinLine, kinMemory, kinMood, type BondCue, type KinCue, type KinMemory } from '../game/personality';
import { careFor, collectDeeds, friendLine, readBond, watchBonds } from '../game/kin-bonds';
import { pinIcon } from '../ui/kin-pins';
import { firstTripGuide } from './first-trip';
import { friendCard } from './den-friend';
import { beeLine, denHello, denHost, firstDeed } from '../game/den-welcome';
import { denQueue } from '../game/arrival';
import { arrivalCard, checkDen, firstDen } from '../ui/arrival';
import { denFrame } from '../scenes/den-layout';
import { dailyReport, freshDay, linkReady, payout, steps } from './den-shift';
import { linkStarting } from '../game/shift-live';
import { callBanner, callPoster, callWait, rhinoPoem } from './den-call';
import { guardFor } from '../game/war';
import { dayLeft, outstanding, glowGap } from '../game/shift-status';
import { raidOrders, raidWaitLabel, raidWaitText, tripDestination, type RaidOrders } from '../game/raid-orders';
import { requestRetreat, submittingClaim } from '../ui/retreat';
import { leader } from '../core/leader';

const flag = (k: string) => { try { return !!localStorage.getItem(k); } catch { return false; } };
const mark = (key: string) => { try { localStorage.setItem(key, '1'); } catch { /* private browsing */ } };

// The pack can set out on day one. A chief who goes straight from Hunt to the fight and back
// home never visits the Den while away. Count their confirmed outbound move too.
function hasProwled(p: PlayerState) {
  const key = 'furrency.path.prowl.' + p.playerId;
  if (flag(key) || flag('furrency.path.done.' + p.playerId)) return true;
  if (p.fleet?.status !== 'away' && !txq.jobs.some((j) => j.playerId === p.playerId && j.status === 'success'
    && j.label.startsWith('PROWL · ') && j.msgs.some((m) => m.typeUrl.endsWith('MsgFleetMove')))) return false;
  mark(key);
  return true;
}

const calling = (p: PlayerState, type: number) => outstanding(txq.jobs,p.playerId,'call',type,p.readHeight);
const waking = (p: PlayerState, s: OwnedStruct) => outstanding(txq.jobs,p.playerId,'wake',s.id,p.readHeight);

// Keep a trip to Practice from missing the arrival. Only incomplete Kin
// observed in an owned Den are remembered, and only for this page's lifetime.
const onTheWay = new Map<string,Set<string>>();

const SHOWCASE: [number, GlyphName, string][] = [
  [1, 'king', 'PACK LEADER · ALL FOUR ZONES'],
  [14, 'shard', '3 DAILY DIGS → SHARD'],
  [15, 'forge', 'SHARD + 6 DAILY FORGES → ALPHA'],
];

export function den(ctx: Ctx): Screen {
  const denId = ctx.param === 'daily' ? undefined : ctx.param;
  let dailyFor = ctx.param === 'daily' ? wallet.active?.playerId : undefined;
  const watching = denId && !wallet.byPlayer(denId) ? denId : null;
  if (watching) empire.watch(watching);
  const player = (): PlayerState | null => denId ? empire.players.get(denId) ?? null : empire.commander;
  const mine = () => { const p = player(); return !watching && !!p && empire.commands(p.playerId); };
  const personal = (owner:string) => !watching && wallet.unlocked && wallet.active?.playerId===owner;

  let sel: string | null = null, summary = false;
  // A finished Call must never put Nap or Guard under a finger aimed at
  // Practice or Scout. Only an explicit choice opens the new Kin's controls.
  let awaitingArrival: string | null = null;
  let details: ReturnType<typeof friendCard> | undefined;
  let games: ReturnType<typeof packGames> | undefined;
  const livePlayer = new Proxy({} as PlayerState, { get: (_t, k) => { const q = player() as unknown as Record<string | symbol, unknown> | null; const v = q?.[k]; return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(q) : v; } });
  const names=rivalNames(()=>{if(!gone)paint();});
  let raiders: { fleetId: string; owner: string }[] = [];
  let raidCheckAt = 0, raidRevision = 0, sky = '';
  const checkRaiders = () => {
    const p = player(), den=p?.planet?.Planet;
    // The arrival event can precede the new Den read. Never let the check
    // against the old sky delay a new occupant, or overwrite a departure.
    const next=p && den && den.owner===p.playerId && den.id===p.planetId && den.locationListStart
      ? [p.playerId,den.id,den.locationListStart,den.locationListCount].join('/') : '';
    if (sky!==next) {
      sky=next; raidRevision++; raidCheckAt=0; raiders=[];
    }
    if (!next || !p?.planet || Date.now() - raidCheckAt < 5000) return;
    raidCheckAt = Date.now();
    const revision=++raidRevision;
    void raidersAt(p.planet).then((r) => {
      if (gone || revision!==raidRevision) return;
      const current=r.filter((a,i)=>a.fleetId!==p.fleetId && /^1-[1-9]\d*$/.test(a.owner) &&
        r.findIndex(b=>b.owner===a.owner)===i);
      if (mine() && current.length)names.resolve(current[0].owner);
      if (JSON.stringify(current) !== JSON.stringify(raiders)) { raiders = current; paint(); }
    });
  };

  const canvas = h('canvas', { class: 'stage', 'aria-hidden': 'true' });
  const packEl = h('aside', { class: 'panel den-pack', 'aria-label': 'Pack' });
  const cardEl = h('section', { class: 'panel dark den-card', 'aria-label': 'Chosen' });
  const omensEl = h('div', { class: 'omens', role: 'status' });
  const response = h('div', { class:'dc-response den-quote', role:'status', hidden:true });
  const dockEl = h('nav', { class: 'dock', 'aria-label': 'Deeds' });
  const intro = h('section', { class: 'den-preview', 'aria-label': 'Den preview', hidden: true });
  const landing = h('div', { class: 'den-landing', hidden: true });
  // Sun Lion wasn't kidding about the bee. Let fingers and keyboards
  // discover her, keeping the target still even while the wings flutter.
  const bee = h('button', { type: 'button', class: 'den-bee', 'aria-label': 'Say hello to the bee',
    title: 'Say hello to the bee', hidden: true, onclick: greetBee },
    svg(`<svg viewBox="0 0 72 64" fill="#ffce19" stroke="#110d29" stroke-width="3" stroke-linejoin="round" aria-hidden="true">
      <g class="den-wings" fill="#b1fbff">
        <path d="M39 32C19 17 27 2 36 6Q45 9 39 32Z"/>
        <path d="M38 32C43 4 64 6 61 19Q59 26 38 32Z"/>
      </g>
      <path d="M55 33L68 35L57 44Z" fill="#110d29"/>
      <ellipse cx="37" cy="38" rx="23" ry="16"/>
      <path d="M37 23Q44 39 36 53L46 52Q52 37 46 24Z" fill="#110d29"/>
      <circle cx="21" cy="38" r="15"/>
      <path d="M18 24Q14 14 9 17M24 23Q24 16 27 13" fill="none" stroke-linecap="round"/>
      <path d="M14 34V37M25 34V37" stroke-width="4" stroke-linecap="round"/>
      <path d="M16 42Q20 47 24 42" fill="none" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M10 41L13 41M27 41H30" stroke="#ff6968" stroke-linecap="round"/>
    </svg>`));
  const el = h('div', { class: 'screen den-view' }, canvas, intro, bee, packEl, cardEl, omensEl, response, dockEl, landing);
  const report = dailyReport(ctx, {
    owner: () => mine() && landing.hidden ? player() : null,
    inspect(id) { pick(id); cardEl.querySelector<HTMLElement>('.x')?.focus({preventScroll:true}); },
    call(type) { if (mine()) callDialog(livePlayer,undefined,type); },
    overview() { pick(null,true); cardEl.querySelector<HTMLElement>('.den-day')?.focus({preventScroll:true}); },
  });

  const scene = new DenScene();
  scene.onPick = (id) => {
    if (id === 'preview') bond(null, SHOWCASE[shown][0], 'pet');
    else if (!scene.view.ghost) pick(id);
  };
  scene.onSlot = (s) => { const p = player(); if (p && mine()) callDialog(p, s); else if (!wallet.active?.playerId) ctx.pact(); };
  const stage = mountStage(canvas, scene, 'den');

  const guest = () => landing.hidden && !player() && !watching && !wallet.active?.playerId;
  function paintLanding(p: PlayerState | null) {
    const state = !watching && !p?.planetId && (!denId || denId === wallet.active?.playerId) ? firstDen() : null;
    if (!state?.progress || (p && !state.join && !state.seek)) {
      landing.hidden = true;
      if (landing.childNodes.length) clear(landing);
      return;
    }
    const { action } = state.progress;
    const id = wallet.active?.playerId;
    landing.hidden = false;
    stable(landing, b => b.append(arrivalCard(state, [
      action === 'read' && id ? checkDen(id) :
        h('button', { class: 'cbtn yellow', type: 'button', onclick: () => ctx.pact() },
          action === 'unlock' ? 'UNLOCK' : action === 'join' ? 'REVIEW JOIN' : action === 'roam' ? 'REVIEW ROAM' : 'DETAILS'),
    ])!));
  }

  // The Nook's friendship follows the species. A personal memory belongs to
  // one specific pack member, even when two identical kin stand side by side.
  const memories = new Map<string, KinMemory>();
  let home = readHome();
  const host = denHost(home, SHOWCASE.map(([type]) => type));
  let shown = SHOWCASE.findIndex(([type]) => type === host);
  let reply: { cue: KinCue; variant: number; line?: string } | null = null;
  const visits = SHOWCASE.map(() => 0);
  function greetBee() {
    if (!guest()) return;
    const type = SHOWCASE[shown][0];
    reply = { cue: 'greet', variant: 0, line: beeLine(type, visits[shown]++) };
    scene.buzz(type);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      bee.getAnimations().forEach(a => a.cancel());
      bee.animate([
        { transform: 'translate(0) rotate(0)' },
        { transform: 'translate(-70%, 24%) rotate(-23deg)', offset: .3 },
        { transform: 'translate(-40%, -25%) rotate(18deg)', offset: .6 },
        { transform: 'translate(0) rotate(0)' },
      ], { duration: 850, easing: 'ease-in-out' });
    }
    audio.bell(870, .04, .14);
    preview();
  }
  let lastTouch = -1000;
  let knownKin = '';
  const memoryKey = (chief: string | null, id: string) => 'furrency.den.memory.v1.' + homeKey(chief) + '.' + id;
  function memory(chief: string | null, id: string, refresh = false) {
    if (chief) return readBond(chief,id);
    const key = memoryKey(chief, id);
    let value = memories.get(key);
    if (!value || refresh) {
      let raw = null;
      try { raw = JSON.parse(localStorage.getItem(key) || 'null'); } catch { /* keep playing in memory */ }
      const latest = kinMemory(raw);
      if (!value) value = latest;
      else {
        value.pet = Math.max(value.pet, latest.pet);
        value.play = Math.max(value.play, latest.play);
        if (latest.height > value.height) { value.height = latest.height; value.deed = latest.deed; }
      }
      memories.set(key, value);
    }
    return value;
  }
  function remember(chief: string | null, id: string) {
    const key = memoryKey(chief, id);
    try { localStorage.setItem(key, JSON.stringify(memory(chief, id, true))); } catch { /* in memory */ }
  }
  function recall(p: PlayerState, jobs: TxJob[]) {
    return collectDeeds(p.playerId,jobs,id=>p.structs.has(id));
  }
  function openFriend(owner:string, id:string, type:number, welcome=false) {
    const read=()=>{
      const now=player(), unit=now?.structs.get(id);
      return !gone && personal(owner) && mine() && now?.playerId===owner && sel===id && unit?.built && !unit.destroyed && unit.typeId===type ? unit : undefined;
    };
    if (!read()) return;
    details?.close();
    details=friendCard({owner,id,type,read,welcome,touch:cue=>bond(id,type,cue),refresh:paint});
    return details;
  }
  function openGames(owner:string) {
    const read=()=>!gone && personal(owner) && mine() && player()?.playerId===owner ? player() : null;
    if (!read()) return;
    games?.close();
    games=packGames(owner,read, type=>{
      const p=read();
      if(p)callDialog(p,undefined,type);
    },pick);
  }
  function meet(id:string) {
    const p=player(), kin=p?.structs.get(id);
    if (!p || !mine() || !kin?.built || kin.destroyed) return;
    if (joined?.id===id) joined=null;
    pick(id);
    if (!personal(p.playerId)) return;
    cardEl.querySelector<HTMLElement>('.kb-open')?.focus({preventScroll:true});
    openFriend(p.playerId,id,kin.typeId,true);
  }
  const pals = () => SHOWCASE.filter(([id]) => home.hearts[id] > 0).length;
  function bond(id: string | null, type: number, cue: BondCue) {
    const p = player(), kin = id ? p?.structs.get(id) : null;
    if (id ? (!p || !personal(p.playerId) || !mine() || !kin?.built || kin.destroyed || kin.typeId !== type || id !== sel) : (!guest() || SHOWCASE[shown][0] !== type)) return;
    const now = performance.now();
    if (now - lastTouch < 230) return;
    lastTouch = now;
    const chief = p?.playerId ?? null, key = id ?? String(type);
    const asleep = kin && !kin.online;
    if (asleep && cue === 'play') return;
    let first=false;
    if (id && chief) {
      const updated=careFor(chief,id,cue);
      if (!updated) return;
      first=updated.pet+updated.play===1;
      reply={cue:asleep?'rest':cue,variant:updated[cue]-1};
    } else {
      reply={cue,variant:memory(chief,key,true)[cue]++};
      remember(chief,key);
    }
    home = readHome(chief);
    const before = pals();
    if (type < home.hearts.length) {
      home.hearts[type] = Math.min(9999, home.hearts[type] + 1);
      saveHome(home, chief);
    }
    const metAll = !id && before < SHOWCASE.length && pals() === SHOWCASE.length;
    if (metAll) reply = { cue: 'win', variant: 0 };
    scene.react(id ?? 'preview', type, reply.cue);
    if (metAll) audio.bell();
    else if (cue === 'pet') audio.pop();
    else if (type === 1) audio.howl(.045);
    else if (type === 14) audio.dig();
    else if (type === 15) audio.forge();
    else audio.bell(520 + type * 20, .065, .3);
    if (id) {
      if (first) {
        sceneView(p);
        stable(packEl, b=>paintPack(livePlayer,b));
      }
      stable(cardEl, b=>paintCard(livePlayer,b));
    }
    else preview();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const target = id ? cardEl.querySelector('.den-portrait canvas') : intro.querySelector('.den-quote');
      target?.animate([{ transform: 'scale(.94)' }, { transform: 'scale(1.04) rotate(-2deg)' }, { transform: 'none' }], { duration: 260 });
    }
    return reply;
  }
  function hangout(type: number, s?: OwnedStruct) {
    const m = memory(player()?.playerId ?? null, s?.id ?? String(type));
    const count = s ? m.pet + m.play : home.hearts[type] ?? (m.pet + m.play);
    const asleep = s && !s.online;
    const cue = asleep ? 'rest' : reply?.cue === 'rest' ? 'greet' : reply?.cue ?? 'greet';
    const guidance = s && !reply && (isRig(s) || !hasProwled(livePlayer)) ? firstDeed(type, s.online, !!wakeBlock(s)) : '';
    const line = guidance || (s ? friendLine(s.id,type,cue,reply?.variant ?? count%3) :
      cue === 'greet' ? reply?.line ?? denHello(type, home, m) : kinLine(type, cue, reply?.variant ?? (count ? 1 : 0)));
    const friend = [bondName(count), count ? [glyph('fur', 14), count] : null];
    const button = (action: BondCue, icon: GlyphName, label: string) =>
      h('button', { type: 'button', class: 'den-' + action, onclick: () => bond(s?.id ?? null, type, action) }, glyph(icon, 18), label);
    return h('div', { class: 'den-bond', 'data-cue': cue },
      h('div', { class: 'den-quote', role: 'status', 'aria-atomic': 'true' },
        h('b', null, kinMood(type, cue)), h('span', null, line)),
      h('div', { class: 'den-social' },
        button('pet', 'fur', 'PET'),
        s && kinGames[type] ? h('button',{type:'button',class:'den-drop','aria-haspopup':'dialog',
          'aria-label':'Play '+kinGames[type].title,title:kinGames[type].title+(asleep?' · Play without waking '+beastName(type):''),onclick:()=>{
            const owner=player()?.playerId;
            if(owner)void openFriend(owner,s.id,type)?.playGame();
          }},glyph('star',17),kinGames[type].label) : asleep ? null : button('play', 'arcade', 'PLAY'),
        s && type <= 15 ? h('a', { class: 'den-pal', href: '#/nook', title: 'Visit your Nook · Friendship on this device' },
          h('span', null, friend), h('small', null, 'NOOK', glyph('go', 13))) :
          h('span', { title: 'Friendship on this device' }, friend)),
      m.deed ? h('small', { class: 'den-memory' }, glyph('book', 15), 'I remember ' + m.deed + '.') : null);
  }
  function preview() {
    bee.hidden = intro.hidden = !guest();
    const [id, icon, role] = SHOWCASE[shown];
    scene.preview = intro.hidden ? null : id;
    if (intro.hidden) return;
    const met = pals();
    stable(intro, (box) => {
      clear(box);
      box.append(
        h('div', { class: 'den-eyebrow' }, glyph('den', 20), 'DEN PREVIEW · ' + festival().name.toUpperCase()),
        h('div', { class: 'den-star', 'aria-live': 'polite' },
          h('h1', null, beastName(id)), h('p', null, glyph(icon, 22), role)),
        hangout(id),
        h('div', { class: 'den-meet' },
          h('div', { class: 'den-switch', role: 'group', 'aria-label': 'Meet the kin' },
            ...SHOWCASE.map(([type], i) => h('button', { type: 'button', 'aria-label': beastName(type) + (home.hearts[type] ? ', friend' : ''), 'aria-pressed': String(shown === i),
              onclick: () => { shown = i; reply = null; preview(); scene.react('preview', type, 'greet'); audio.click(); } },
            kinIcon(type, 84, { still: true, crown: type === 1, seedFrom: String(type) }), lore(type).role, home.hearts[type] ? glyph('fur', 18) : null))),
          met === SHOWCASE.length ?
            h('a', { class: 'den-challenge done', href: home.firstToss ? '#/book/toss' : '#/nook' },
              h('span', null, home.firstToss ? 'READ COMIC' : 'PLAY CATCH', glyph('go', 13)), h('strong', null, '3/3')) :
            h('span', { class: 'den-challenge', role: 'status' }, 'PET OR PLAY WITH ALL 3', h('strong', null, met + '/3'))),
        h('div', { class: 'den-join' },
          h('button', { type: 'button', class: 'cbtn yellow', onclick: () => ctx.pact() },
            glyph('paw', 20), wallet.state === 'locked' ? 'UNLOCK' : 'JOIN'),
          h('a', { class: 'cbtn cyan', href: '#/nook', title: 'Decorate your Nook' }, glyph('home', 20), 'NOOK'),
          h('a', { class: 'cbtn paper den-drill', href: id === 1 ? '#/practice/den' : '#/rehearsal/den',
            'aria-label': id === 1 ? 'Practice a raid' : 'Practice Dig & Forge' },
            glyph(id === 1 ? 'pounce' : icon, 20), id === 1 ? 'RAID PRACTICE' : 'DIG & FORGE')));
    });
  }

  function pick(id: string | null, overview = false) {
    reply = null;
    summary = overview;
    sel = id; scene.selected = id;
    awaitingArrival=id && player()?.structs.get(id)?.built===false ? id : null;
    if (id) {
      audio.click();
      const kin = player()?.structs.get(id);
      if (kin?.built && mine()) scene.react(id, kin.typeId, kin.online ? 'greet' : 'rest');
    }
    paint();
    cardEl.scrollTop = 0;
  }

  /* Run a deed, or say why it can't be done. Failures come back as a sign on the card. */
  let note: { sid: string; text: string; again?: () => void } | null = null;
  const pending = new Set<string>();
  const offs: (() => unknown)[] = [];
  function deed(p: PlayerState, run: () => unknown, needsGlow = true, sid?: string) {
    if (!empire.commands(p.playerId)) { toast('NOT YOURS', 'warn'); return; }
    if (!wallet.unlocked) { toast('PAW LOCKED', 'warn', 5000, { label: 'UNLOCK', run: () => ctx.pact() }); return; }
    const why = needsGlow ? actionBlock(p) : null;
    if (why) { toast(why, 'enemy'); return; }
    if (sid && note?.sid === sid) note = null;
    const track = (job: TxJob | undefined) => {
      if (sid && job && typeof job === 'object' && 'id' in job) {
        claimJob(job.id); pending.add(job.id);
        const off = txq.onSettled((j) => {
          if (j.id !== job.id) return;
          off(); pending.delete(j.id);
          if (j.status !== 'failed') return;
          const again = canRetry(j) ? () => { if (canRetry(j)) deed(p, () => { txq.retry(j.id); return j; }, needsGlow, sid); } : undefined;
          if (j.unknown) { toast('MOVE UNCONFIRMED · STILL CHECKING', 'warn', 7000); return; }
          if (sel !== sid) toast(j.error || 'NOPE', 'enemy', 7000, again ? { label: 'AGAIN', run: again } : undefined);
          else { note = { sid, text: j.error || 'NOPE', again }; stable(cardEl, (b) => paintCard(player(), b)); }
          audio.thud();
        });
        offs.push(off);
      }
    };
    try {
      const ran = run();
      audio.pop();
      // Moves that spend alpha read the chain before they are queued.
      if (ran instanceof Promise) { ran.then((j) => track(j as TxJob | undefined), (e) => toast((e as Error).message, 'enemy')); return; }
      track(ran as TxJob | undefined);
    } catch (e) { toast((e as Error).message, 'enemy'); }
  }

  /** A mole's or badger's day, as the chain tells it. */
  const dayOf = (s: OwnedStruct) => {
    if (!s.built || !isRig(s) || !mine()) return null;
    const d = report.read(livePlayer,s);
    return freshDay(d) ? d : null;
  };
  const stepsOf = (s: OwnedStruct) => { const d = dayOf(s); return d ? `${d.done}/${d.required}` : ''; };
  function wakeBlock(s: OwnedStruct) {
    if (!mine()) return '';
    const waiting = waking(livePlayer,s);
    if (waiting) return waiting.unknown ? 'UNCONFIRMED' : 'WAKING…';
    if (!s.built || !isRig(s)) return '';
    const d = dayOf(s);
    if (!d) return linkReady() || linkStarting() ? 'CHECKING TODAY' : 'LINK DOWN';
    if (payout(d,s.typeId)) return 'DONE TODAY';
    if (outstanding(txq.jobs,livePlayer.playerId,'claim',s.id,d.height)) return 'UNCONFIRMED';
    const rig = pow.rig(s.id);
    if (!rig || rig.online !== s.online) return 'CHECKING TODAY';
    if (rig.activation === 'no_ore') return d.kind === 'mine' ? 'DEN EMPTY' : 'NEEDS A SHARD';
    if (rig.activation === 'under_raid') return 'UNDER PROWL';
    if (d.state === 'ready') {
      if (!livePlayer.planet) return 'CHECKING TODAY';
      if (d.kind === 'mine' && !num(livePlayer.planet.gridAttributes?.ore)) return 'DEN EMPTY';
      if (d.kind === 'refine' && !livePlayer.ore) return 'NEEDS A SHARD';
      if (glowGap(livePlayer,s.type!.passiveDraw)) return 'LOW GLOW';
      return '';
    }
    return 'NOT READY';
  }
  function wakeHelp(block: string) {
    switch (block) {
      case 'WAKING…': return 'Wake in progress. Waiting for confirmation.';
      case 'UNCONFIRMED': return 'Waiting for your last move. Don’t send it twice.';
      case 'LINK DOWN': return 'Waiting for the link. Open Daily to check again.';
      case 'CHECKING TODAY': return 'Waiting for today’s run. Open Daily to check again.';
      case 'LOW GLOW': return 'Check Daily for the missing Glow and a way to power up.';
      case 'DONE TODAY': return 'Today’s work is done. Check back at 00:00 UTC.';
      case 'DEN EMPTY': return 'Nothing left to dig here. Check Roam for a new Den.';
      case 'NEEDS A SHARD': return 'Badger needs a shard. Dig with Mole or scout in Hunt.';
      case 'UNDER PROWL': return 'Wait for the raid to end before waking this Kin.';
      default: return 'This Kin can’t wake yet. Check the daily run for updates.';
    }
  }
  function stateWord(s: OwnedStruct): [string, string] {
    if (!s.built) return ['CALLING', 'var(--cyan)'];
    const day = dayOf(s);
    if (day && payout(day,s.typeId)) return [payout(day,s.typeId), 'var(--green)'];
    if (mine() && isRig(s) && !day) return [linkReady() || linkStarting() ? 'CHECKING TODAY' : 'LINK DOWN','var(--cyan)'];
    if (!s.online) {
      const blocked = wakeBlock(s);
      if (blocked) return [blocked, 'var(--cyan)'];
      return day ? ['WAKE ME', 'var(--orange)'] : ['NAP', 'var(--violet)'];
    }
    if (s.hidden) return ['HIDDEN', 'var(--violet)'];
    if (s.protectedStructIndex) return ['GUARD', 'var(--yellow)'];
    if (s.typeId === 14) return ['DIG', 'var(--orange)'];
    if (s.typeId === 15) return ['FORGE', 'var(--yellow)'];
    return ['AWAKE', 'var(--green)'];
  }
  const hearts = (n: number, max: number) => h('span', { class: 'hearts', role: 'img', 'aria-label': `FUR ${n}/${max}` }, ...Array.from({ length: max }, (_, i) => h('i', { class: i < n ? '' : 'off' })));

  /* ── the scene's view of the den ── */
  function buildProgress(s: OwnedStruct): number {
    const task = pow.active.find((t) => t.kind === 'build' && t.objectId === s.id);
    // by time, like dig and forge: the engine waits for the bar to fall within reach before it
    // hashes, so the best proof so far says nothing about how far along the call is
    return task ? howlProgress(task) : 0.02;
  }
  function taskOf(s: OwnedStruct) {
    const kind = s.typeId === 14 ? 'mine' : s.typeId === 15 ? 'refine' : null;
    return kind ? pow.active.find((t) => t.kind === kind && t.objectId === s.id) : undefined;
  }
  function workOf(s: OwnedStruct): number | null { const task = taskOf(s); return task ? howlProgress(task) : null; }
  function etaOf(s: OwnedStruct): string | null {
    const task = taskOf(s) || pow.active.find((t) => t.kind === 'build' && t.objectId === s.id);
    return howlEtaWord(task) || task?.waits || null;
  }
  function cardWait(s: OwnedStruct): string {
    if (s.built) return etaOf(s) || '';
    const wait = callWait(livePlayer,s);
    return (wait.estimate ? wait.estimate+' · ' : '')+wait.note;
  }
  function freeSlots(p: PlayerState): FreeSlot[] {
    const out: FreeSlot[] = [];
    const held = reservedSlots(p.playerId);
    const planet = p.planet?.Planet as unknown as Record<string, string[] | string> | undefined;
    const fleet = (p.fleet?.status === 'away' ? null : p.fleet) as unknown as Record<string, string[] | string> | null;
    for (const a of ['space', 'air', 'land', 'water'] as Ambit[]) {
      for (const [holder, totem] of [[planet, true], [fleet, false]] as [Record<string, string[] | string> | null | undefined, boolean][]) {
        if (!holder) continue;
        const ids = (holder[a] as string[]) || [];
        const n = Math.max(num(holder[a + 'Slots'] as string), ids.length);
        // one open ring per zone and kind is enough to invite a call
        for (let i = 0; i < n; i++) if (!ids[i] && !held.has(`${totem ? 'planet' : 'fleet'}:${a}:${i}`)) { out.push({ zone: REALM_OF_AMBIT[a], slot: i, totem }); break; }
      }
    }
    return out;
  }
  function sceneView(p: PlayerState | null) {
    if (!p) { scene.set({ units: [], free: [], name: '', ward: 0, raiders: 0, away: false, ghost: true, enemy: false, ground: 0, howl: false }); return; }
    const away = p.fleet?.status === 'away';
    const units: DenUnit[] = [];
    const showBonds=mine() && personal(p.playerId);
    for (const s of p.structs.values()) {
      if (s.destroyed || !s.typeId || !s.type) continue;
      const totem = s.type.category === 'planet';
      if (!totem && away) continue;
      if (totem && s.locationId !== p.planetId) continue;
      const bond=showBonds && s.built ? readBond(p.playerId,s.id) : null;
      units.push({
        id: s.id, type: s.typeId, zone: realmOf(s), slot: s.slot, totem,
        nickname:bond?.nickname, pin:bond?.pin,
        building: s.built ? null : buildProgress(s), asleep: s.built && !s.online, hidden: s.hidden,
        hp: s.health, maxHp: s.type.maxHealth, king: s.typeId === 1, guarding: !!s.protectedStructIndex,
        work: workOf(s), workKind: s.typeId === 14 ? 'dig' : s.typeId === 15 ? 'forge' : null, eta: etaOf(s),
      });
    }
    scene.set({
      units, free: mine() ? freeSlots(p) : [], name: (worldLabel(p.planet?.Planet.name) || `${playerName(p)} DEN`).toUpperCase(),
      ward: num(p.planet?.planetAttributes?.planetaryShield), raiders: raiders.length, away, ghost: false, enemy: !!watching, ground: num(p.planet?.gridAttributes?.ore),
      howl: !watching && pow.active.some((t) => t.playerId === p.playerId && t.status === 'hashing'),
    });
  }

  /* ── panels ── */
  function dailyRun(s: OwnedStruct) {
    const d = dayOf(s);
    return d ? steps(d) : null;
  }
  // Live beats repaint this panel frequently. Only read the nine books
  // when a score, the day or the active Paw changes.
  let progress:{owner:string; day:number; stars:number}|undefined;
  function refreshStars(){
    progress=undefined;
    if(!gone && landing.hidden && packEl.querySelector('.den-games'))
      stable(packEl,b=>paintPack(player(),b));
  }
  const stopScores=watchGameScores(refreshStars);
  function paintPack(p: PlayerState | null, pack: HTMLElement = packEl) {
    clear(pack);
    pack.hidden = !p;
    if (!p) return;
    const list = [...p.structs.values()].filter((s) => !s.destroyed && s.type).sort((a, b) => (a.typeId === 1 ? -1 : 0) - (b.typeId === 1 ? -1 : 0) || (a.type!.category === 'planet' ? 1 : 0) - (b.type!.category === 'planet' ? 1 : 0) || a.typeId - b.typeId);
    pack.append(h('div', { class: 'row between' }, glyph('pack', 24, 'var(--cyan)'), h('h2', null, watching ? playerName(p) : 'PACK'), h('span', { class: 'tag' }, `${list.length} KIN`)));
    const ul = h('ul');
    const showBonds=mine() && personal(p.playerId);
    if (mine()) pack.append(h('button',{ type:'button', class:'kinrow den-daily', 'aria-label':'Daily report',
      'aria-haspopup':'dialog', onclick:report.open },glyph('dig',22),h('span',{class:'nm'},'DAILY'),
      h('small',null,'DIG & FORGE'),glyph('go',17)));
    else ul.append(h('li', { class: 'den-summary' },
      h('button', { type: 'button', class: 'kinrow' + (summary ? ' on' : ''), 'aria-expanded': String(summary), 'aria-label': playerName(p) + ' den', onclick: () => pick(null, !summary) },
        glyph('den', 29, 'var(--yellow)'), h('span', { class: 'nm' }, 'DEN'))));
    if (showBonds) {
      const fresh=hasNewMail(p.playerId);
      pack.append(h('a',{ class:'kinrow den-homecoming',href:'#/homecoming','data-unread':String(fresh),
        'aria-label':fresh?'Homecoming · New mail':'Homecoming' },glyph('letter',22),
        h('span',{class:'nm'},'HOME',h('br'),'COMING'),glyph('go',17)));
      const count=new Set(list.filter(s=>s.built && kinGames[s.typeId]).map(s=>s.typeId)).size;
      const day=gameDay(),total=gameHosts.length;
      if(progress?.owner!==p.playerId || progress.day!==day)
        progress={owner:p.playerId,day,stars:dailyStars(p.playerId,day)};
      const stars=progress.stars,full=stars===total;
      const label='Kin Games · '+count+' of '+total+' ready · '+stars+' daily stars'+(full?' · Pack Photo unlocked':'');
      pack.append(h('button',{type:'button',class:'kinrow den-games','aria-haspopup':'dialog',
        'data-stars':String(stars),'aria-label':label,title:label,onclick:()=>openGames(p.playerId)},
        glyph('arcade',22),h('span',{class:'nm'},'GAMES'),
        h('small',{class:full?'dg-earned':''},glyph('star',14),full?'PHOTO':stars+'/'+total)));
    }
    const away = p.fleet?.status === 'away';
    for (const s of list) {
      const [st, color] = stateWord(s);
      const totem = s.type!.category === 'planet';
      const bond=showBonds && s.built ? readBond(p.playerId,s.id) : null;
      const nickname=bond?.nickname;
      ul.append(h('li', null, h('button', { type: 'button', class: 'kinrow' + (sel === s.id ? ' on' : ''), 'data-key': s.id,
        title:nickname ? nickname+' · '+beastName(s.typeId) : null,'aria-pressed': String(sel === s.id), onclick: () => pick(s.id) },
        h('span',{class:'kb-pic'},kinIcon(s.typeId, 44, { still: true, crown: s.typeId === 1, seedFrom: s.id, asleep: s.built && !s.online, building: s.built ? null : 0.5 }),
          bond?.pin ? pinIcon(bond.pin) : null),
        h('span', { style: { flex: '1', minWidth: '0' } }, h('span', { class: 'nm' }, nickname || beastName(s.typeId)),
          h('span', { class: 'sub', style: { '--state': color } },
            `${totem ? 'TOTEM' : REALM_NAME[realmOf(s)]} · ${!totem && away ? 'AWAY' : st}`), dailyRun(s)),
        h('span', { class: 'den-vitality', 'aria-label': `FUR ${s.health}/${s.type!.maxHealth}` }, glyph('fur', 15, '#ff6593'), `${s.health}/${s.type!.maxHealth}`))));
    }
    pack.append(ul);
  }

  const VERB_GLYPH: Record<string, GlyphName> = { on: 'wake', off: 'nap', stealth: 'hide', unstealth: 'show', undefend: 'release', cancel: 'stop' };
  const VERB_COLOR: Record<string, string> = { on: 'yellow', off: 'cyan', stealth: 'violet', unstealth: 'violet', undefend: 'paper', cancel: 'pink' };
  function overview(p: PlayerState, card: HTMLElement) {
    const denName = worldLabel(p.planet?.Planet.name) || (watching ? playerName(p) + ' DEN' : 'MY DEN');
    const stat = (g: GlyphName, label: string, n: number) => h('span', null, glyph(g, 18), label, h('b', null, linkReady() ? String(n) : '—'));
    card.append(h('div', { class: 'den-head' },
      h('button', { type: 'button', class: 'x den-close-summary', 'aria-label': 'Close overview', onclick: () => pick(null) }, glyph('close', 18, '#FFF8E7')),
      h('h2', { class: 'den-name' }, glyph('den', 25), denName.toUpperCase())),
      h('div', { class: 'den-reserves' },
        p.planet ? stat('dig', 'UNDERGROUND', num(p.planet.gridAttributes?.ore)) : null,
        stat('shard', 'EXPOSED', p.ore),
        p.planet ? stat('ward', 'WARD', num(p.planet.planetAttributes?.planetaryShield)) : null));
    if (mine()) {
      card.append(h('button', { type:'button', class: 'den-day', onclick:report.open, 'aria-haspopup':'dialog' },
        'DAILY REPORT', h('small', null, 'DIG & FORGE', glyph('go',16))));
      for (const id of [14, 15]) {
        const rig = [...p.structs.values()].find((x) => x.typeId === id && !x.destroyed && x.locationId === p.planetId);
        const queued = !rig && calling(p, id);
        const state = rig ? stateWord(rig)[0] : queued ? 'CALL IN PROGRESS' : !linkReady() || !p.planet ? 'CHECK DAILY' :
          id === 14 ? 'CALL · 3 DAILY DIGS → SHARD' : 'CALL · SHARD + 6 DAILY FORGES → ALPHA';
        card.append(h('button', { type: 'button', class: 'den-job', 'data-key': 'daily-' + id,
          disabled: !!queued,
          onclick: () => rig ? pick(rig.id) : !linkReady() || !p.planet ? report.open() : callDialog(p, undefined, id) },
          glyph(id === 14 ? 'shard' : 'alpha', 26, id === 14 ? '#ff7595' : '#ffda3e'),
          h('span', null, beastName(id), h('small', null, state), rig && dailyRun(rig)),
          h('b', null, rig ? stepsOf(rig) : ''), glyph(rig ? 'go' : 'call', 18, 'var(--cyan)')));
      }
    }
    card.append(h('a', { class: 'den-tips', href: watching ? '#/glyphs/prowl' : '#/glyphs/dig' }, glyph('glyph', 18), watching ? 'PEEK ONLY · PROWL GUIDE' : 'HOW TO DIG & FORGE', glyph('go', 16)));
    if (mine()) card.append(h('div', { class: 'den-home' },
      h('a', { href: '#/nook' }, glyph('home', 18), 'MY NOOK'),
      h('a', { href: '#/chief' }, glyph('kin', 18), 'MY LOOK')));
  }
  function firstGuard(p:PlayerState, kin:OwnedStruct) {
    const king=p.fleet?.commandStruct && p.structs.get(p.fleet.commandStruct);
    return kin.type?.canDefend && kin.online && !kin.protectedStructIndex && p.online && linkReady() &&
      p.fleet?.status==='onStation' && king && king.built && king.online && !king.destroyed &&
      guardFor(p,king)?.id===kin.id && !hasProwled(p);
  }
  function paintCard(p: PlayerState | null, card: HTMLElement = cardEl) {
    clear(card);
    const s = p && sel ? p.structs.get(sel) : undefined;
    card.classList.toggle('dc-building',!!s && !s.built);
    card.classList.toggle('idle', !s);
    card.classList.toggle('expanded', summary);
    if (!p || !s || !s.type) {
      card.hidden = !p;
      if (p) overview(p, card);
      return;
    }
    card.hidden = false;
    const t = s.type, L = lore(s.typeId), totem = t.category === 'planet';
    const [st, color] = stateWord(s);
    const reach = [...new Set([...reachOf(t.primaryWeaponAmbits), ...reachOf(t.secondaryWeaponAmbits)])];
    const zone = totem ? 'TOTEM' : REALM_NAME[realmOf(s)];
    const owner=p.playerId;
    const bond=mine() && personal(owner) && s.built && !s.destroyed ? readBond(owner,s.id) : null;
    const welcome=mine() && s.built && awaitingArrival===s.id;
    const game=kinGames[s.typeId];
    const poet=mine() && personal(owner) && !s.built && s.typeId===9;
    const portrait=kinIcon(s.typeId, 100, { seedFrom: s.id, crown: s.typeId === 1, asleep: s.built && !s.online, building: s.built ? null : buildProgress(s), hp: s.health / t.maxHealth });
    card.append(
      h('div', { class: 'row den-head', style: { flexWrap: 'nowrap', alignItems: 'flex-start', gap: '10px' } },
        h('button', { type: 'button', class: 'x', 'aria-label': 'Close', onclick: () => pick(null) }, glyph('close', 18, '#FFF8E7')),
        bond ? h('button',{class:'den-portrait kb-open',type:'button','aria-haspopup':'dialog',
          'aria-label':'Friend card for '+(bond.nickname || L.name)+(game?' and '+game.title:''),
          title:game?'Open Friend to play '+game.title:'Nickname, pins and deeds',
          onclick:()=>welcome?meet(s.id):openFriend(owner,s.id,s.typeId)},portrait,bond.pin?pinIcon(bond.pin):null,
          h('span',null,glyph(game?'star':'fur',14),'FRIEND')) :
          poet ? h('button',{type:'button',class:'den-portrait dc-rhyme','aria-haspopup':'dialog',
            'aria-label':'Write a poem with Iron Rhino, just for fun',onclick:()=>rhyme(s.id)},portrait,h('b',null,'RHYME')) :
            h('div',{class:'den-portrait'},portrait),
        h('div', { class: 'den-identity' },
          h('div', { class: 'row', style: { gap: '4px' } }, h('span', { class: 'chip', style: { color: totem ? 'var(--yellow)' : REALM_COLOR[realmOf(s)] } }, zone), h('span', { class: 'chip', style: { color } }, st)),
          h('h3', { title:bond?.nickname || null,style: { fontSize: '30px', color: 'var(--yellow)', marginTop: '6px' } }, bond?.nickname || L.name),
          h('div', { class: 'boomtxt', style: { fontSize: '20px', color: 'var(--pink)' } }, bond?.nickname ? L.name+' · '+L.role : L.role),
          h('div', { style: { marginTop: '4px' } }, hearts(s.health, t.maxHealth)))));
    if (welcome) {
      const scout=firstGuard(p,s);
      card.append(h('section',{class:'dc-welcome'},
        h('div',{class:'den-quote',role:'status'},h('b',null,'JOINED!'),
          h('span',null,scout ? 'I’m ready! Pick Guard in Raid Preview.' :
            !s.online && !totem && s.typeId!==1 ? 'Open Actions to wake me for a raid.' :
            (isRig(s) && firstDeed(s.typeId,s.online,!!wakeBlock(s))) ||
            friendLine(s.id,s.typeId,s.online?'greet':'rest',2))),
        h('div',{class:'acts'},
          isRig(s) ? h('button',{type:'button',class:'cbtn small yellow',onclick:report.open},glyph('dig',18),'DAILY') :
            bond ? h('button',{type:'button',class:'cbtn small yellow','aria-haspopup':'dialog',onclick:()=>meet(s.id)},glyph('fur',18),'MEET') : null,
          scout ? h('a',{class:'cbtn small green',href:'#/hunt/shards'},glyph('hunt',18),'SCOUT') : null,
          h('button',{type:'button',class:'cbtn small cyan',onclick:()=>{
            if (joined?.id===s.id) joined=null;
            pick(s.id);
            cardEl.querySelector<HTMLElement>('.x')?.focus({preventScroll:true});
          }},glyph('pack',18),'ACTIONS'))));
      return;
    }
    card.append(
      h('dl', { class: 'facts' },
        h('div', null, h('dt', null, 'GLOW'), h('dd', null, `−${fmtMana(t.passiveDraw)}`)),
        totem ? h('div', null, h('dt', null, s.typeId === 14 ? 'DIG' : s.typeId === 15 ? 'FORGE' : 'CALL'), h('dd', null, isRig(s) ? stepsOf(s) || 'DAILY' : pace(t.buildDifficulty))) : h('div', null, h('dt', null, 'HITS'), h('dd', null, s.typeId === 1 ? 'OWN ZONE' : reach.length ? reach.map((r) => REALM_NAME[r]).join(' ') : '—')),
        totem ? null : h('div', null, h('dt', null, 'SKILL'), h('dd', null, WARD_CRAFT[t.unitDefenses] || 'NONE')),
        totem ? null : h('div', null, h('dt', null, 'DMG'), h('dd', null, `${t.primaryWeaponDamage || 0}`))));
    if (!mine()) { card.append(h('p', { class: 'boomtxt', style: { fontSize: '20px', margin: '8px 0 0', color: 'var(--violet)' } }, 'PEEK ONLY')); return; }
    const d = dayOf(s);
    if (d) card.append(h('div', { class: 'den-streak' }, dailyRun(s),
      h('span', null, payout(d,s.typeId) || `NEXT · STEP ${d.next}`),
      h('span', null, `${d.required} DAYS IN A ROW → ${s.typeId === 14 ? 'SHARD' : 'ALPHA'}`)));
    if (!s.built) card.append(h('div', { class: 'den-call-wait' },
      glyph('wait', 19), h('span', { class: 'den-eta' }, cardWait(s))));
    else if (d) card.append(h('div', { class: 'den-eta' }, cardWait(s)));
    const acts = h('div', { class: 'acts' });
    let blocked = '';
    if (!s.built) {
      const waiting = callWait(p,s);
      acts.append(waiting.action === 'unlock' ?
        h('button', { type:'button', class:'cbtn small yellow', onclick:()=>ctx.pact() }, 'UNLOCK') :
        waiting.action === 'howl' ?
          h('button', { type:'button', class:'cbtn small yellow', onclick:ctx.howl }, glyph('howl',20),'HOWL') :
          h('a', { class: 'cbtn small yellow', href: '#/practice/den' }, glyph('pounce', 20), 'PRACTICE'),
        h('a', { class: 'cbtn small cyan', href: '#/hunt/shards' }, glyph('hunt', 20), 'SCOUT'));
    }
    for (const v of verbsFor(p, s)) {
      if (v.id==='cancel' && callWait(p,s).finishing) continue;
      const block = v.id === 'on' ? wakeBlock(s) : '';
      if (block) blocked = block;
      acts.append(h('button', { type: 'button', class: `cbtn small ${VERB_COLOR[v.id] || ''}`, title: block || v.hint, disabled: !!block,
        'aria-describedby': block ? 'den-wake-help' : null, onclick: async () => {
        if (v.id === 'on' && (wakeBlock(s) || player()?.structs.get(s.id)?.online || player()?.structs.get(s.id) !== s)) { paint(); return; }
        if (v.danger && !(await confirmBox(`${v.label}?`, [beastName(s.typeId)], v.label))) return;
        // A final Howl can land while the Stop confirmation is open.
        if (v.id==='cancel') {
          const now=player(), current=now?.structs.get(s.id);
          if (gone || !now || now.playerId!==owner || !mine() || !current || current.built || current.destroyed ||
              callWait(now,current).finishing) return;
        }
        if (v.id === 'off' && pow.rig(s.id)?.job && !(await confirmBox('STOP TODAY?', ['HOWL STARTS OVER'], 'NAP'))) return;
        if (v.id === 'off' && s.typeId === 1 && !(await confirmBox('KING NAP?', ['NO CALLS', 'NO PROWL'], 'NAP'))) return;
        deed(p, v.run, v.id !== 'off' && v.id !== 'cancel', s.id);
      } }, glyph(VERB_GLYPH[v.id] || 'go', 20, block || v.id === 'cancel' ? '#FFF8E7' : '#0A0612'), v.label, v.cost ? h('span', { class: 'cost', 'aria-label': `Needs ${v.cost} pulse` }, glyph('pulse', 14), `${v.cost}+`) : null));
    }
    if (s.built && t.generatingRate > 0) acts.append(h('button', { type: 'button', class: 'cbtn small yellow', onclick: () => feedDialog(p, s) }, glyph('feed', 20, '#0A0612'), 'FEED'));
    if (s.built && !totem && s.typeId !== 1 && !s.protectedStructIndex) acts.append(h('button', { type: 'button', class: 'cbtn small', onclick: () => guardDialog(p, s) }, glyph('guard', 20, '#0A0612'), 'GUARD', h('span', { class: 'cost' }, `${t.defendChangeCharge}`)));
    if (!totem && s.built) acts.append(h('a', { class: 'cbtn small pink', href: '#/hunt' }, glyph('hunt', 20, '#FFF8E7'), 'HUNT'));
    if (s.built && s.typeId !== 1) acts.append(h('button', { type: 'button', class: 'cbtn small paper', onclick: async () => {
      if (await confirmBox('RELEASE?', [beastName(s.typeId), 'GONE FOR GOOD'], 'RELEASE')) deed(p, () => act.trash(p, s), true, s.id);
    } }, glyph('release', 18, '#0A0612'), 'RELEASE'));
    card.append(acts);
    if (blocked) card.append(h('p', { class: 'den-wake-help', id: 'den-wake-help' },
      glyph('wait', 18), wakeHelp(blocked)));
    if (s.typeId === 1 && s.built) {
      card.append(h('p', { class: 'tag', style: { margin: '14px 0 0', color: 'var(--cyan)' } }, `LEAP · ${t.moveCharge} PULSE`),
        h('div', { class: 'zones', role: 'group', 'aria-label': 'Leap' }, ...REALMS.map((r) => {
          const here = realmOf(s) === r;
          return h('button', { type: 'button', class: here ? 'on' : '', 'aria-pressed': String(here),
            'aria-label': here ? REALM_NAME[r] + ', current zone' : 'Leap to ' + REALM_NAME[r], 'aria-disabled': here ? 'true' : null,
            style: { '--c': REALM_COLOR[r] }, onclick: () => { if (!here) deed(p, () => act.move(p, s, 'fleet', AMBIT_OF_REALM[r], 0), true, s.id); } },
            glyph(r, 18, here ? '#0A0612' : REALM_COLOR[r]), REALM_NAME[r]);
        })));
    }
    if (note && note.sid === s.id) {
      const n = note;
      card.append(h('div', { class: 'row', role: 'alert', style: { marginTop: '12px' } }, h('span', { class: 'refusal', title: tag(n.text) }, tag(n.text)),
        n.again ? h('button', { type: 'button', class: 'cbtn small yellow', onclick: () => { note = null; n.again!(); } }, 'AGAIN') : null));
    }
    // Local interactions follow the game controls. A changing line of dialogue
    // must never shift the target of a tap on a real action.
    if (bond) card.append(hangout(s.typeId, s));
  }

  // A first trip starts with a read-only look at Hunt. Dismissing the
  // invitation and actually sending a pack are intentionally separate.
  const skippedTrips = new Set<string>();
  const skipKey = (chief: string) => 'furrency.path.skip.' + chief;
  let briefing: { chief: string; veil: HTMLElement; guide: ReturnType<typeof firstTripGuide> } | null = null;
  function dismissTrip(chief: string) {
    skippedTrips.add(chief);
    mark(skipKey(chief));
    paint();
    dockEl.querySelector<HTMLElement>('a[href="#/hunt"]')?.focus({ preventScroll: true });
  }
  function offerRhino(p: PlayerState) {
    const rhino = typeOf(9);
    return personal(p.playerId) && !!rhino && !calling(p, 9) && !buildBlock(p, rhino) && !!freeFor(p, rhino);
  }
  // Between signing a Call and seeing the first slot, a second offer
  // reads as if the first one failed. Use the queue the ribbon already sees.
  function requestedGuard(p:PlayerState) {
    for (const type of STRUCT_TYPES) {
      if (type.category!=='fleet' || type.id===1 || !type.canDefend) continue;
      const job=calling(p,type.id);
      if (job) return {type:type.id,note:callWait(p,undefined,job).note};
    }
  }
  function firstTrip(chief: string) {
    const p = player();
    if (!p || p.playerId !== chief || !mine() || hasProwled(p) || briefing?.veil.isConnected) return;
    const king = [...p.structs.values()].find(s => s.typeId === 1 && !s.destroyed);
    if (!king?.online) return;
    const guide = firstTripGuide(id => {
      if (!veil.isConnected || !personal(chief) || player()?.playerId !== chief) return;
      veil.remove();
      meet(id);
    }, () => {
      const now = player();
      if (!veil.isConnected || now?.playerId !== chief || !mine() || !offerRhino(now) || requestedGuard(now)) return;
      veil.remove();
      callDialog(now, undefined, 9);
    });
    guide.update(p, king, personal(chief), offerRhino(p), requestedGuard(p));
    const veil = dialog('FIRST PROWL', 'var(--yellow)', [guide.el]);
    veil.classList.add('den-trip-dialog');
    briefing = { chief, veil, guide };
  }

  function homeButton(p:PlayerState, dock:boolean, held=false) {
    const chief=p.playerId;
    return h('button', {type:'button', class:'den-home cbtn '+(dock?'orange':'small ink'),
      'aria-label':held?'Pack home unavailable while an order is pending':'Call pack home',
      'aria-haspopup':'dialog', disabled:held, onclick:()=>{
        const pack=player();
        if (gone || pack?.playerId!==chief || !mine()) return;
        if (!wallet.unlocked) { toast('PAW LOCKED','warn',5000,{label:'UNLOCK',run:()=>ctx.pact()}); return; }
        void requestRetreat(pack,()=>gone || !mine()?null:player(),
          fresh=>deed(fresh,()=>act.fleetMove(fresh,fresh.planetId),false));
      }},dock && glyph('home',30,'#0A0612'),'HOME',dock && h('small',null,held?'WAIT':'PACK'));
  }

  let checking:string|undefined;
  async function checkPack(chief:string) {
    if (checking===chief || gone || !mine() || player()?.playerId!==chief) return;
    checking=chief;
    paint();
    try { await empire.refresh(chief); }
    finally {
      if (checking===chief) checking=undefined;
      if (!gone && player()?.playerId===chief) paint();
    }
  }

  // Use the confirmed location while away. During an outbound order the
  // destination may only be known to the queue and the existing scout list.
  // A missing report never triggers a roster search or an automatic order.
  function raidBanner(p:PlayerState,orders:RaidOrders) {
    const chief=p.playerId, waiting=orders.blocking;
    const destination=p.fleet?.status==='away' ? p.fleet.locationId : orders.trip && tripDestination(orders.trip);
    const owner=destination && destination!==p.planetId && (
      (p.target?.Planet.id===destination && p.target.Planet.owner) ||
      [...empire.players.values()].find(r=>r.planetId===destination)?.playerId ||
      roster.roster?.chiefs.find(r=>r.planetId===destination)?.id);
    const rival=owner && /^1-\d+$/.test(owner) && owner!==chief ? owner : '';
    const name=rival && worldLabel(roster.get(rival)?.name || empire.players.get(rival)?.name);
    const held=!!waiting || submittingClaim(p);
    const device={unlocked:wallet.unlocked,leader:leader.isLeader,paused:txq.paused};
    const action=orders.claim?'SNATCH':orders.trip?tripDestination(orders.trip)===p.planetId?'HOME':'PACK':
      orders.attack?'POUNCE':orders.guard?'GUARD':orders.leap?'LEAP':'SNATCH';
    const status=waiting?raidWaitLabel(waiting,device):'SENDING';
    const line=held?action+' · '+status:name?'PACK AT '+name.toUpperCase():'PACK AWAY';
    const help=waiting?raidWaitText(waiting,device):held?'Your Howl is sending a snatch.':'Your pack is on a raid.';
    return h('div',{class:'omen den-raid',style:{'--c':'var(--cyan)'}},
      h('a',{class:'den-raid-link',href:'#/prowl'+(rival?'/'+rival:''),title:help,
          'aria-label':(held?'View raid':'Resume raid')+' · '+line+'. '+help},
        kinIcon(1,42,{crown:true,still:true,seedFrom:'trip'}),
        h('span',null,h('strong',null,held?'VIEW RAID':'RESUME RAID'),h('small',null,line)),glyph('go',18)),
      held?h('button',{type:'button',class:'den-raid-check cbtn small ink',disabled:checking===chief,
        'aria-label':'Check pack report again',onclick:()=>checkPack(chief)},checking===chief?'WAIT':'CHECK'):homeButton(p,false));
  }

  let joined: {id:string; until:number} | null = null;
  let poem: {chief:string; id:string; page:ReturnType<typeof rhinoPoem>} | undefined;
  function rhyme(id:string) {
    const p=player(), kin=p?.structs.get(id);
    if (!p || !personal(p.playerId) || !mine() || kin?.typeId!==9 || kin.built || kin.destroyed || poem?.page.sheet.open) return;
    poem={chief:p.playerId,id,page:rhinoPoem(p.playerId,id)};
    updatePoem(p);
  }
  function updatePoem(p:PlayerState|null) {
    if (!poem) return;
    const {chief,id,page}=poem, kin=p?.structs.get(id);
    if (!page.sheet.open || p?.playerId!==chief || !personal(chief) || !mine() || kin?.typeId!==9 || kin.destroyed) {
      page.close();
      poem=undefined;
      return;
    }
    const wait=!kin.built && callWait(p,kin);
    const text=wait ? (wait.estimate ? wait.estimate+' · ' : '')+wait.note : 'Iron Rhino joined!';
    if (page.status.textContent!==text) page.status.textContent=text;
  }
  let cheers = 0, lastCheer = -1000, clearCheer = 0;
  function cheer(type:number, portrait:HTMLElement) {
    if (!mine() || performance.now() - lastCheer < 600) return;
    lastCheer = performance.now();
    // Purely local encouragement. No change to the time, power or cost of this call.
    const bounds = omensEl.getBoundingClientRect(), parent = el.getBoundingClientRect();
    response.hidden = false;
    response.style.top = bounds.bottom-parent.top+6+'px';
    response.style.left = bounds.left-parent.left+bounds.width/2+'px';
    response.style.maxWidth = bounds.width+'px';
    response.replaceChildren(glyph('fur',20), kinLine(type, cheers % 2 ? 'play' : 'greet', Math.floor(cheers / 2)));
    cheers++;
    clearTimeout(clearCheer);
    clearCheer = window.setTimeout(()=>response.hidden=true,3000);
    audio.pop();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      portrait.querySelector('canvas')?.animate([{transform:'rotate(-9deg) scale(.9)'},{transform:'translateY(-8px) rotate(9deg) scale(1.15)'},{transform:'none'}],{duration:400});
  }

  function paintOmens(p: PlayerState | null, omens: HTMLElement = omensEl) {
    clear(omens);
    let invited: string | null = null;
    const list: { rank: number; draw: () => HTMLElement }[] = [];
    const add = (rank: number, c: string, g: GlyphName, text: string, a?: [string, () => void]) =>
      list.push({ rank, draw: () => h('div', { class: g === 'words' ? 'omen den-backup' :
        g === 'warn' || g === 'prowl' && a ? 'omen den-news' : 'omen', style: { '--c': c } },
        glyph(g, 24, '#0A0612'), h('span', null, text),
        a && h('button', { type: 'button', class: 'cbtn small ink', onclick: a[1],
          'aria-label': g === 'words' ? 'Words not kept. Keep your words' : null }, a[0])) });
    if (!p) {
      if (!guest()) add(0, 'var(--cyan)', 'live', enlisting.running ? 'JOINING CLAN…' : live.state === 'down' ? 'LINK DOWN · RETRYING' : 'FINDING DEN…');
    } else {
      const m = mine();
      const king = [...p.structs.values()].find((s) => s.typeId === 1 && !s.destroyed);
      const ready = !!(king?.built && king.online && p.online && p.fleet);
      const progress = m && txq.jobs.find(j => j.playerId === p.playerId &&
        (j.unknown || ['waiting','queued','signing','pending'].includes(j.status) ||
          j.status === 'success' && j.height && j.height > p.readHeight) &&
        j.msgs.some(x => x.typeUrl.endsWith('MsgStructBuildInitiate')));
      const typeId = progress && Number(progress.msgs.find(x => x.typeUrl.endsWith('MsgStructBuildInitiate'))?.value.structTypeId);
      const active = m && txq.active.find(j => j.playerId === p.playerId &&
        j.msgs.some(x => x.typeUrl.endsWith('MsgStructActivate')));
      // A pending order already owns the ribbon. Once the slots appear,
      // pack reads may change their order, but the highlighted Call shouldn't.
      const buildingCalls = m && !progress ? [...p.structs.values()].filter(s => s.type && !s.destroyed && !s.built) : [];
      const first = buildingCalls.length > 1 && !hasProwled(p);
      const priority = (s:OwnedStruct) => s.typeId===1 ? 0 : s.id===sel ? 1 :
        first && s.type?.category==='fleet' && s.type.canDefend ? 2 : 3;
      const building = buildingCalls.sort((a,b) => priority(a)-priority(b) ||
        a.blockStartBuild-b.blockStartBuild || a.id.length-b.id.length || a.id.localeCompare(b.id))[0];
      const arriving = m && joined && joined.until > Date.now() ? p.structs.get(joined.id) : undefined;
      const practice: [string, () => void] = ['PRACTICE', () => ctx.go('#/practice/den')];
      const type = typeId || building?.typeId;
      if (type && STRUCT_TYPES.some(t => t.id === type)) {
        const wait = callWait(p, building, progress || undefined);
        const [action,run] = wait.action === 'howl' ? ['HOWL',ctx.howl] as const :
          wait.action === 'unlock' ? ['UNLOCK',() => ctx.pact()] as const : practice;
        const poet=!progress && building?.typeId===9 && personal(p.playerId) ? building.id : '';
        list.push({ rank:type === 1 ? -2 : 1, draw: () => callBanner({ ...wait, type, stage:'wait', action, run,
          rhyme:poet ? ()=>rhyme(poet) : undefined, cheer:el => cheer(type,el) }) });
      } else if (progress) add(1,'var(--cyan)','wait','CALL · '+denQueue(progress),practice);
      else if (active) add(1,'var(--cyan)','wait','WAKE · '+denQueue(active),practice);
      else if (arriving?.built && !arriving.destroyed && awaitingArrival!==arriving.id && linkReady()) {
        const daily = isRig(arriving);
        list.push({ rank:1, draw: () => callBanner({ type:arriving.typeId, stage:'joined',
          note:daily ? 'See today’s work' : firstGuard(p,arriving) ? 'Guard in Raid Preview' :
            !arriving.online && arriving.type?.category==='fleet' ? 'Wake me before raids' : 'Come say hello!',
          action:daily ? 'DAILY' : 'MEET',
          run:() => { if (daily) { joined=null; paint(); report.open(); } else meet(arriving.id); } }) });
      }
      // Recovery is always visible, even when both slots would otherwise go to loss and revenge.
      // These shortcuts open the call picker or the king's card. Only the player can send a deed.
      if (m && p.planetId && p.fleet && type !== 1) {
        if (!king) {
          if (calling(p, 1)) add(-2, 'var(--cyan)', 'king', 'CALLING SUN LION…');
          else add(-2, 'var(--pink)', 'king', 'NO KING · RESTORE YOUR PACK', ['+ SUN LION', () => callDialog(p, undefined, 1)]);
        } else if (!king.built) {
          const eta = etaOf(king);
          add(-2, 'var(--cyan)', 'king', 'CALLING SUN LION' + (eta ? ' · ' + eta : ''), ['VIEW', () => pick(king.id)]);
        } else if (!king.online) {
          if (waking(p,king)) add(-2, 'var(--cyan)', 'wake', 'WAKING SUN LION…');
          else add(-2, 'var(--yellow)', 'wake', 'WAKE YOUR KING TO PROWL', ['SUN LION', () => pick(king.id)]);
        }
      }
      const orders=m ? raidOrders(txq.jobs,p) : undefined;
      const trip=p.fleet?.status==='away' || orders?.trip || orders?.claim || m && submittingClaim(p);
      const who = (pid:string)=>names.known(pid).toUpperCase() || 'CHIEF '+pid.split('-')[1];
      // Older clients wrote arrivals to the loss log. They tell us neither
      // whether a raid is still live nor whether anything was actually lost.
      const log=m ? losses.list(p.playerId) : [];
      const lost=Array.isArray(log) ? log.filter(x=>typeof x?.text==='string' && x.text!=='PROWLED') : [];
      const last=lost.at(-1);
      const attacker=raiders.find(r=>r.owner===last?.by) || raiders[0];
      if (attacker) {
        const defend=m && wallet.active?.playerId===p.playerId && !trip &&
          p.fleet?.status==='onStation' && p.fleet.locationId===p.planetId;
        const more=raiders.length>1?' +'+(raiders.length-1):'';
        add(defend ? -2 : 0,'var(--pink)','prowl',
          (m && trip?'AT HOME':'PROWLER')+' · '+who(attacker.owner)+more,
          defend ? ['DEFEND',()=>ctx.go('#/prowl/'+attacker.owner)] : undefined);
      }
      if (last) {
        const rival=typeof last.by==='string' && /^1-[1-9]\d*$/.test(last.by) ? last.by : '';
        if (rival && !attacker) names.resolve(rival);
        const by = rival ? who(rival) : '';
        const news = lost.slice(-3).map(x => {
          const nick = x.unit && personal(p.playerId) && readBond(p.playerId,x.unit).nickname;
          return nick ? nick + (x.guarded ? ' fell guarding' : x.by ? ' fell' : ' missing') : x.text;
        });
        add(-1, 'var(--pink)', 'warn', `LOST · ${news.join(' · ')}${by ? ` · ${by}` : ''}`, ['SEEN', () => losses.seen(p.playerId)]);
        if (rival && ready && !attacker && !trip) add(-1, 'var(--orange)', 'pounce', `PAY BACK · ${by}`, ['FIGHT', () => ctx.go(`#/prowl/${rival}`)]);
      }
      if (m && wallet.unlocked && wallet.deviceSealed && !wallet.backedUp) add(0, 'var(--pink)', 'words', 'WORDS NOT KEPT', ['KEEP', () => ctx.pact('words')]);
      if (p.planetId && !king && !m) add(1, 'var(--yellow)', 'king', 'KING DOWN', p.ore > 0 ? ['PROWL', () => ctx.go(`#/prowl/${p.playerId}`)] : undefined);
      if (!p.online) add(0, 'var(--orange)', 'glow', 'LOW GLOW', m ? ['GLOW', () => ctx.go('#/glow')] : undefined);
      // moles and badgers do one step a UTC day, and only when woken: say which still owes today's, and
      // how long is left once a run could break
      const idle = (kind: 'mine' | 'refine') => [...p.structs.values()].find((x) =>
        !x.destroyed && !x.online && dayOf(x)?.kind === kind && !wakeBlock(x));
      const wake = (x: OwnedStruct): [string, () => void] => ['WAKE', () => {
        if (player()?.structs.get(x.id) !== x || x.online || wakeBlock(x)) { paint(); return; }
        deed(p, () => act.activate(p, x), true, x.id);
      }];
      const due = (x: OwnedStruct, word: string) => {
        const d = dayOf(x)!, left = d.deadline - live.now() / 1000;
        return { late: d.done > 0 && left < 6 * 3600, text: `${word} ${d.done}/${d.required} DONE · ${dayLeft(left)}` };
      };
      if (m && !linkReady()) add(0,'var(--cyan)','live',linkStarting()?'CHECKING TODAY…':'LINK DOWN · DAILY UNKNOWN',['DAILY',report.open]);
      if (m && !trip && linkReady() && !p.ore) {
        const badger=[...p.structs.values()].find(s=>s.typeId===15 && !s.destroyed);
        const d=badger && dayOf(badger);
        if(d && d.done>0 && d.done<d.required) add(1,'var(--yellow)','forge',
          'FORGE '+d.done+'/'+d.required+' · NEEDS A SHARD',['DAILY',report.open]);
      }
      if (p.ore > 0 && linkReady()) {
        const badger = m ? idle('refine') : undefined, any = [...p.structs.values()].find((x) => !x.destroyed && dayOf(x)?.kind === 'refine');
        // a shard can be snatched until the last forge of its run
        if (badger) { const d = due(badger, 'FORGE'); add(d.late ? 0 : 1, 'var(--yellow)', 'shard', `${p.ore} EXPOSED · ${d.text}`, wake(badger)); }
        else if (m) add(1, 'var(--yellow)', 'shard', `${shards(p.ore)} AT RISK${any ? ` · FORGE ${stepsOf(any)}` : ''}`,
          owned(p, 15) || calling(p, 15) || buildBlock(p) ? ['DAILY', report.open] : ['+ FORGE BADGER', () => callDialog(p, undefined, 15)]);
        else add(1, 'var(--yellow)', 'shard', `${shards(p.ore)} · SNATCH`, ['PROWL', () => ctx.go(`#/prowl/${p.playerId}`)]);
      }
      const invite = orders && !trip && ready && p.planetId && !raiders.length && !lost.length &&
        !hasProwled(p) && !skippedTrips.has(p.playerId) && !flag(skipKey(p.playerId));
      // A brand new island has room for one invitation. Daily still offers Dig Mole.
      const solo = invite && ![...p.structs.values()].some(s => !s.destroyed && s !== king);
      const mole = m ? idle('mine') : undefined;
      if (mole) { const d = due(mole, 'DIG'); add(d.late ? 0 : 1, 'var(--orange)', 'dig', d.text, wake(mole)); }
      if (!m && p.fleet?.status === 'away') add(1, 'var(--cyan)', 'prowl', 'PACK AWAY · OPEN');
      const ground = num(p.planet?.gridAttributes?.ore);
      if (!p.planetId || (p.planet && ground <= 0 && p.ore === 0)) add(2, 'var(--cyan)', 'roam', p.planetId ? 'DEN EMPTY' : 'NO DEN', m ? ['ROAM', () => deed(p, () => exploreConfirmed(p), false)] : undefined);
      else if (m && !solo && !attacker && !type && !arriving && linkReady() && ground > 0 && !owned(p, 14) && !calling(p, 14) && !buildBlock(p))
        list.push({ rank:2, draw:() => callBanner({ type:14, stage:'invite', note:'3 daily digs → 1 shard', action:'MEET', run:() => callDialog(p, undefined, 14) }) });
      if (orders) {
        if (trip) omens.append(raidBanner(p,orders));
        const done = [...p.structs.values()].find((s) => s.typeId === 14 && !s.destroyed && dayOf(s)?.next === null);
        if (done) add(3, 'var(--cyan)', 'dig', `DIG ${stepsOf(done)} DONE · NEXT 00:00 UTC`, ['DAILY', report.open]);
        if (invite && king) {
          if (briefing?.chief === p.playerId && briefing.veil.isConnected)
            briefing.guide.update(p, king, personal(p.playerId), offerRhino(p), requestedGuard(p));
          const chief = p.playerId;
          invited = chief;
          omens.append(h('div', { class: 'path' },
            h('button', { type: 'button', class: 'den-trip-open', 'aria-haspopup': 'dialog', 'aria-label': 'First prowl guide',
              onclick: () => firstTrip(chief) }, glyph('book', 18), 'FIRST PROWL'),
            h('a', { class: 'den-trip-line', href: '#/hunt/shards', 'aria-label': 'Scout for shards in Hunt' },
              kinIcon(1, 40, { crown: true, still: true }), h('span', null, 'Scout for shards'), glyph('go', 16)),
            h('button', { type: 'button', class: 'den-trip-hide', 'aria-label': 'Dismiss first prowl tip',
              onclick: () => dismissTrip(chief) }, glyph('close', 16))));
        }
      }
    }
    if (briefing && (!briefing.veil.isConnected || briefing.chief !== invited)) {
      briefing.veil.remove();
      briefing = null;
    }
    list.sort((a, b) => a.rank - b.rank);
    const take=omens.querySelector('.den-raid') ? 1 : 2;
    for (const o of list.slice(0, take)) omens.append(o.draw());
  }

  function paintDock(p: PlayerState | null, dock: HTMLElement = dockEl) {
    clear(dock);
    const b = (g: GlyphName, word: string, sub: string, color: string, run: (() => void) | string) => typeof run === 'string'
      ? h('a', { class: `cbtn ${color}`, href: run }, glyph(g, 30, color === 'pink' ? '#FFF8E7' : '#0A0612'), word, h('small', null, sub))
      : h('button', { type: 'button', class: `cbtn ${color}`, onclick: run }, glyph(g, 30, color === 'pink' ? '#FFF8E7' : '#0A0612'), word, h('small', null, sub));
    if (!p || !mine()) {
      if (watching) dock.append(b('prowl', 'PROWL', 'THIS DEN', 'pink', `#/prowl/${p?.playerId || watching}`), b('back', 'MY DEN', 'HOME', 'yellow', '#/den'));
      return;
    }
    dock.append(
      b('call', 'CALL', 'NEW KIN', 'pink', () => callDialog(p)),
      b('glow', 'GLOW', 'POWER', 'cyan', '#/glow'),
      b('hunt', 'HUNT', 'PREY', 'yellow', '#/hunt'),
      p.fleet?.status === 'away' ? homeButton(p,true,!!raidOrders(txq.jobs,p).blocking || submittingClaim(p)) : b('prowl', 'PROWL', 'FIGHT', 'orange', '#/prowl'),
      b('roam', 'ROAM', 'NEW DEN', 'paper', () => deed(p, () => exploreConfirmed(p), false)));
  }

  /* ── dialogs ── */
  function dialog(title: string, color: string, body: (Node | string | null)[], wide = false) {
    const veil = h('div', { class: 'veil den-dialog', onclick: (e: Event) => { if (e.target === veil) veil.remove(); } },
      h('section', { class: 'panel' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('div', { class: 'dlg-head' }, h('h2', { style: { color } }, title), h('button', { type: 'button', class: 'x', 'aria-label': 'Close', onclick: () => veil.remove() }, glyph('close', 20, '#FFF8E7'))), ...body));
    veil.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); veil.remove(); } });
    document.body.append(veil);
    modal(veil, () => veil.querySelector<HTMLElement>('.dc-poster') ? veil.querySelector('.x') :
      veil.querySelector<HTMLElement>('.call-jumps button, .callcard:not(:disabled), input, .choice'));
    return veil;
  }

  function freeFor(p: PlayerState, t: StructType, want?: FreeSlot): { ambit: Ambit; slot: number } | null {
    // The command position is separate from ordinary pack slots, even when every ring is full.
    if (t.id === 1) return p.fleet ? { ambit: want ? AMBIT_OF_REALM[want.zone] : 'land', slot: 0 } : null;
    const where = t.category;
    const holder = (where === 'planet' ? p.planet?.Planet : p.fleet) as unknown as Record<string, string[] | string> | undefined;
    if (!holder) return null;
    const held = reservedSlots(p.playerId);
    const order: Ambit[] = want ? [AMBIT_OF_REALM[want.zone]] : ['land', 'space', 'air', 'water'];
    for (const a of order) {
      if (!(t.possibleAmbit & AMBIT_FLAG[a])) continue;
      const ids = (holder[a] as string[]) || [];
      const n = Math.max(num(holder[a + 'Slots'] as string), ids.length);
      if (want && want.totem === (where === 'planet') && !ids[want.slot] && !held.has(`${where}:${a}:${want.slot}`)) return { ambit: a, slot: want.slot };
      for (let i = 0; i < n; i++) if (!ids[i] && !held.has(`${where}:${a}:${i}`)) return { ambit: a, slot: i };
    }
    return null;
  }

  let callReview: {chief:string; veil:HTMLElement; update:()=>void} | null = null;
  function callDialog(p: PlayerState, slot?: FreeSlot, only?: number) {
    const chief = p.playerId;
    const ch = empire.charge(p);
    const spare = p.capacity + p.connectionCapacity - p.load - p.structsLoad;
    const glow = (spare < 0n ? '−' : '') + fmtMana(spare < 0n ? -spare : spare);
    const pulse = ch >= 99 ? 'FULL' : String(ch);
    const kingGone = !!p.planetId && !!p.fleet && !owned(p, 1);
    const next = kingGone ? 1 : p.ore && !owned(p, 15) ? 15 : !owned(p, 14) ? 14 : 0;
    const hint=(block:string|null)=>block==='KING ON THE WAY' ? 'Wait for Sun Lion to arrive before calling more Kin.' :
      block==='KING NAPS' ? 'Wake Sun Lion before calling more Kin.' :
      block==='PACK AWAY' ? 'Bring your pack home to call more Kin.' :
      block==='NO KING' && kingGone ? 'Call Sun Lion first to lead your pack.' :
      block==='LOW GLOW' || spare<=0n ? 'Check Glow to see what’s drawing power.' : '';
    let block=buildBlock(p);
    const help=h('p',{class:'den-call-help',role:'status',hidden:!hint(block)},glyph('book',18),hint(block));
    const badge=(why:string|null)=>why ? h('span',{class:'why'},why) : h('span',{class:'dc-card-action'},'REVIEW',glyph('go',14));
    const plan = (state:PlayerState, t:StructType) => {
      const at = freeFor(state, t, slot);
      // The king is the only call that needs no king.
      const pending=calling(state,t.id);
      const why = t.buildLimit && owned(state, t.id) >= t.buildLimit ? 'ONLY ONE' :
        pending?.unknown ? 'UNCONFIRMED' :
        pending && (t.buildLimit === 1 || pending.status==='success') ? 'CALLING…' :
        !at ? 'NO SLOT' : t.id === 1 ? (state.online ? null : 'LOW GLOW') : buildBlock(state,t);
      return {at,why};
    };
    const review = (t:StructType) => {
      if (!mine() || player()?.playerId !== chief) return;
      const {at,why} = plan(livePlayer,t);
      const before = panel.scrollTop;
      const send = () => {
        if (!veil.isConnected || !at || why || !mine() || player()?.playerId !== chief) return;
        const fresh = plan(livePlayer,t);
        veil.remove();
        if (fresh.why || fresh.at?.ambit !== at.ambit || fresh.at.slot !== at.slot) {
          toast(fresh.why || 'DEN CHANGED · REVIEW AGAIN','warn');
          return;
        }
        deed(livePlayer, () => act.build(livePlayer,t,at.ambit,at.slot));
        scene.word(null, 'CALL!', '#FFE53B', '#22E4FF');
      };
      const poster = callPoster(t, at, glow, pulse, why, why?.startsWith('LOW GLOW') ? 'Check Glow to see what’s drawing power.' : hint(block), send);
      gallery.hidden = true;
      panel.append(poster);
      heading.textContent = beastName(t.id);
      panel.setAttribute('aria-label',heading.textContent);
      panel.setAttribute('aria-describedby','den-call-hint');
      panel.scrollTop = 0;
      if (only) return;
      const back = h('button',{type:'button',class:'dc-back','aria-label':'Back to all Kin',onclick:()=>{
        poster.remove(); back.remove(); gallery.hidden=false;
        heading.textContent = title;
        panel.setAttribute('aria-label',title);
        panel.setAttribute('aria-describedby','dc-intro');
        panel.scrollTop = before;
        gallery.querySelector<HTMLElement>('[data-kin="'+t.id+'"]')?.focus({preventScroll:true});
      }},glyph('back',22));
      heading.before(back);
      back.focus({preventScroll:true});
    };
    const GROUPS: [string, GlyphName, number[]][] = [
      ...(kingGone && !slot?.totem ? [['KING', 'king', [1]] as [string, GlyphName, number[]]] : []),
      ['GROW', 'dig', [14, 15]],
      ['GLOW', 'glow', [20, 21, 22]],
      ['WARD', 'ward', [16, 17, 18, 19]],
      // Put the two Root fighters beside each other. Both can reach a starting king.
      ['PACK', 'pack', [8, 9, 10, 2, 3, 4, 5, 6, 7, 11, 12, 13]],
    ];
    const box = h('div',{class:'dc-choices'});
    const jumps = h('nav', { class: 'call-jumps', 'aria-label': 'Jump to a group' });
    if (!only) for (const [title, g, ids] of GROUPS) {
      const types = ids.map((id) => STRUCT_TYPES.find((t) => t.id === id)).filter((t): t is StructType => !!t)
        .filter((t) => !slot || ((t.category === 'planet') === slot.totem && !!(t.possibleAmbit & AMBIT_FLAG[AMBIT_OF_REALM[slot.zone]])));
      if (!types.length) continue;
      const heading = h('h3', { class: 'grouph', tabIndex: -1 }, glyph(g, 30, '#0A0612'), title);
      jumps.append(h('button', { type: 'button', onclick: () => {
        heading.focus({ preventScroll: true });
        heading.scrollIntoView({ block: 'start' });
      } }, glyph(g, 17), title));
      box.append(heading,
        h('div', { class: 'callgrid' }, ...types.map((t) => {
          const {why} = plan(p,t);
          const game = kinGames[t.id];
          const zones = REALMS.filter((r) => t.possibleAmbit & AMBIT_FLAG[AMBIT_OF_REALM[r]]);
          return h('button', { type:'button', class:'callcard', disabled:!!why, 'data-kin':t.id, onclick:()=>review(t) },
            t.id === next ? h('span', { class: 'first' }, 'FIRST') : null,
            kinIcon(t.id, 96, { seedFrom: `t${t.id}` }),
            h('span', { class: 'nm' }, beastName(t.id)),
            game && h('span',{class:'dc-game',title:game.title,'aria-label':'Hosts '+game.title},glyph('arcade',18)),
            h('span', { class: 'tag', style: { color: '#c0156a' } }, lore(t.id).role),
            h('span', { class: 'row center', style: { gap: '6px' } },
              h('span', { class: 'chip', style: { color: spare >= BigInt(t.buildDraw) ? '#0a7a9a' : '#c0156a' } }, `${fmtMana(t.buildDraw)} GLOW`),
              h('span', { class: 'chip', style: { color: ch >= t.buildCharge ? '#1a8a1a' : '#a07a00' } }, `PULSE ${t.buildCharge}+`)),
            h('span', { class: 'row center', style: { gap: '4px' } }, ...zones.map((r) => glyph(r, 16, '#0A0612')),
              h('span', { class: 'tag den-call-pace' }, glyph('wait', 14), pace(t.buildDifficulty))),
            badge(why));
        })));
    }
    const title = slot ? `CALL · ${REALM_NAME[slot.zone]}` : 'CALL';
    const gallery = h('div',{class:'dc-gallery'},
      h('div',{class:'dc-sidebar'},
      h('div', { class: 'row dc-credit', style: { marginBottom: '10px' } },
        h('span', { class: 'chip fill', style: { '--c': 'var(--cyan)' } }, 'GLOW ', h('span',{class:'dc-spare'},glow)),
        h('span', { class: 'chip fill', style: { '--c': 'var(--paper)' } }, 'PULSE ', h('span',{class:'dc-pulse'},pulse))),
      h('p', { id: 'dc-intro', class: 'den-call-wait' }, glyph('wait', 22),
        h('span', null, h('strong', null, 'Pick a Kin to meet them. '),
          pow.settings.enabled ? 'Keep this tab open for Howl. Calls can take minutes.' : 'Turn on Howl and keep this tab open to finish.')),
      help,
      jumps.childElementCount > 1 ? jumps : null), box);
    const veil = dialog(title,'var(--pink)',[gallery],true);
    const panel = veil.querySelector<HTMLElement>('[role="dialog"]')!;
    const heading = panel.querySelector('h2')!;
    panel.setAttribute('aria-describedby','dc-intro');
    callReview = {chief,veil,update() {
      const current=buildBlock(livePlayer);
      if (current===block) return;
      block=current;
      help.hidden=!hint(block);
      help.replaceChildren(glyph('book',18),hint(block));
      // While the Chief is browsing, the king can finish the call or wake.
      // Refresh just the review buttons and leave any live confirmation alone.
      for (const card of gallery.querySelectorAll<HTMLButtonElement>('.callcard')) {
        const t=STRUCT_TYPES.find(t=>t.id===Number(card.dataset.kin));
        if (!t) continue;
        const {why}=plan(livePlayer,t);
        card.disabled=!!why;
        card.querySelector('.why,.dc-card-action')?.replaceWith(badge(why));
      }
    }};
    const selected = only && STRUCT_TYPES.find(t=>t.id===only);
    if (selected) review(selected);
  }

  function feedDialog(p: PlayerState, s: OwnedStruct) {
    const amt = h('input', { id: 'feed-amt', type: 'number', min: '0.001', step: '0.1', value: '1', inputMode: 'decimal' }) as HTMLInputElement;
    const veil = dialog(`FEED · ${beastName(s.typeId)}`, 'var(--yellow)', [
      h('div', { class: 'row' }, glyph('alpha', 34, '#0A0612'), h('span', { class: 'big-num' }, fmtAlpha(spendableAlpha(p))), h('span', { class: 'tag' }, 'HAVE')),
      h('p', { class: 'boomtxt', style: { fontSize: '22px', margin: '8px 0' } }, 'ALPHA → GLOW · FOREVER'),
      h('div', { class: 'field' }, h('label', { for: 'feed-amt' }, 'ALPHA'), amt),
      h('div', { class: 'row end' },
        h('button', { type: 'button', class: 'cbtn paper', onclick: () => veil.remove() }, 'NO'),
        h('button', { type: 'button', class: 'cbtn yellow', onclick: () => {
          const u = parseAlpha(amt.value);
          if (!u) return;
          if (u > spendableAlpha(p)) { toast('LOW ALPHA', 'warn'); return; }
          veil.remove(); deed(p, () => act.infuseGenerator(p, s, u), false, s.id);
          scene.fly(s.id, 'coin', 0, 0, 0);
        } }, glyph('feed', 20, '#0A0612'), 'FEED'))]);
  }

  function guardDialog(p: PlayerState, s: OwnedStruct) {
    const allies = [...p.structs.values()].filter((x) => x.id !== s.id && !x.destroyed && x.built);
    const veil = dialog(`GUARD · WHO?`, 'var(--cyan)', [
      h('div', { class: 'stack', style: { maxHeight: '55vh', overflowY: 'auto' } }, ...allies.map((a) => h('button', { type: 'button', class: 'choice', onclick: () => { veil.remove(); deed(p, () => act.defend(p, s, a.id), true, s.id); } },
        kinIcon(a.typeId, 52, { still: true, seedFrom: a.id, crown: a.typeId === 1 }),
        h('span', { style: { flex: '1' } }, beastName(a.typeId), h('small', null, a.type?.category === 'planet' ? 'TOTEM' : REALM_NAME[realmOf(a)])),
        hearts(a.health, a.type?.maxHealth || 0))))]);
  }

  /* ── live reactions: the chain's events, as comic moments ── */
  const meterPoint = (word: string) => {
    const m = [...document.querySelectorAll<HTMLElement>('.meter')].find((e) => e.getAttribute('aria-label')?.startsWith(word));
    const c = canvas.getBoundingClientRect();
    if (!m) return { x: c.width / 2, y: 0 };
    const r = m.getBoundingClientRect();
    return { x: r.left + r.width / 2 - c.left, y: r.top + r.height / 2 - c.top };
  };
  const onLanded = txq.onSettled((j) => {
    const p = player();
    if (j.status !== 'success' || !p || j.playerId !== p.playerId) return;
    if (mine()) {
      const changed = recall(p, [j]);
      if (sel && changed.has(sel)) {
        reply = { cue: 'win', variant: j.height ?? 0 };
        stable(cardEl, (b) => paintCard(livePlayer, b));
        details?.update();
      }
    }
    const urls = j.msgs.map((m) => m.typeUrl).join();
    const v = j.msgs[0]?.value as Record<string, unknown>;
    const sid = String(v?.structId || v?.operatingStructId || '');
    const paid = !!creditOf(j.events)?.paid;
    if (/OreMinerComplete/.test(urls)) { scene.word(sid, 'DIG!', '#FFE53B', '#FF7A1A'); const m = meterPoint('SHARD'); if (paid) scene.fly(sid, 'shard', m.x, m.y, 6); audio.dig(); }
    if (/OreRefineryComplete/.test(urls)) { scene.word(sid, 'FORGE!', '#0A0612', '#FFE53B'); const m = meterPoint('ALPHA'); if (paid) scene.fly(sid, 'coin', m.x, m.y, 7); audio.forge(); }
    if (/StructBuildComplete/.test(urls)) { scene.word(sid, 'UP!', '#FFE53B', '#FF2E88'); scene.fx.ring(scene.headOf(sid)?.x || 0, scene.headOf(sid)?.y || 0, '#22E4FF', 150); stage.shake(6); }
    if (/StructActivate/.test(urls)) scene.word(sid, 'WAKE!', '#0A0612', '#FFE53B');
    if (/StructDeactivate/.test(urls)) scene.word(sid, 'ZZZ', '#FFF8E7', '#B89BFF');
    if (/StructMove/.test(urls)) { scene.word(sid, 'LEAP!', '#0A0612', '#22E4FF'); scene.nudge(sid); }
    if (/DefenseSet/.test(urls)) scene.word(String(v?.defenderStructId || ''), 'GUARD!', '#0A0612', '#FFF8E7');
    if (/StealthActivate/.test(urls)) scene.word(sid, 'POOF', '#FFF8E7', '#B89BFF');
    if (/PlanetExplore/.test(urls)) { scene.word(null, 'NEW DEN!', '#FFE53B', '#FF2E88'); stage.shake(10); }
    if (/GeneratorInfuse/.test(urls)) { scene.word(sid, 'GLOW!', '#0A0612', '#22E4FF'); scene.fx.ring(scene.headOf(sid)?.x || 0, scene.headOf(sid)?.y || 0, '#22E4FF', 140); }
  });
  // blows on our den, from anyone, as the chain tells them
  const offTx = live.onTx((tx) => {
    const p = player();
    if (!p) return;
    for (const e of tx.events) {
      if (e.type === 'EventAttack') {
        const d = (e.data && typeof e.data === 'object' && 'eventAttackDetail' in e.data ? (e.data as { eventAttackDetail: unknown }).eventAttackDetail : e.data) as { attackerStructId?: string; eventAttackShotDetail?: { targetStructId?: string; damage?: string }[] };
        for (const s of d?.eventAttackShotDetail || []) if (s.targetStructId && p.structs.has(s.targetStructId)) { scene.hit(s.targetStructId, Number(s.damage || 1)); stage.shake(12); audio.pow(); }
        if (d?.attackerStructId && p.structs.has(d.attackerStructId)) scene.nudge(d.attackerStructId);
      }
      if (e.type === 'EventOreTheft') {
        const d = (e.data && typeof e.data === 'object' && 'eventOreTheftDetail' in e.data ? (e.data as { eventOreTheftDetail: Record<string, unknown> }).eventOreTheftDetail : e.data) as Record<string, unknown> | null;
        if (d?.victimPlayerId === p.playerId) { scene.word(null, 'SNATCHED!', '#FFF8E7', '#FF2E88'); stage.shake(14); audio.thud(); }
      }
      if (e.type === 'EventRaid' && touchedIds(e.type, e.data).includes(p.planetId)) { raidCheckAt = 0; checkRaiders(); }
    }
  });

  // a mole's or badger's day changes what the cards and signs say, not only the scene; hash counts don't
  let dayWas = '';
  function paintDay() {
    const now = [linkReady(), mine() && submittingClaim(livePlayer), ...[...(player()?.structs.values() ?? [])].map((s) => {
      if (!s.built && !s.destroyed && mine()) {
        // The sky ribbon is often the only Call status on screen. React to
        // a local Howl change there even when the card isn't selected.
        const wait=callWait(livePlayer,s);
        return [s.id,wait.action,wait.note].join();
      }
      const d = dayOf(s);
      return d ? [s.id,d.state,d.done,d.required,d.deadline,pow.rig(s.id)?.activation].join() : '';
    })].join();
    if (now !== dayWas) { dayWas = now; paint(); } else sceneView(player());
  }

  let shownFor: string | null = null;
  function updateHome(next: Home) {
    home = next;
    if (guest()) preview();
    else if (mine() && sel) keepFocus(el, () => stable(cardEl, b => paintCard(livePlayer, b)));
  }
  let stopHome = watchHome(shownFor, updateHome);
  let stopBonds = ()=>{};
  let hatched = false, gone = false;
  function showDaily() {
    if (!dailyFor || gone || !el.isConnected) return;
    if (wallet.active?.playerId!==dailyFor) { dailyFor=undefined; return; }
    if (player()?.playerId!==dailyFor || !mine() || !landing.hidden) return;
    dailyFor=undefined;
    packEl.querySelector<HTMLElement>('.den-daily')?.focus({preventScroll:true});
    report.open();
  }
  function paint() {
    if (gone) return;
    const p = player();
    if (callReview && (!callReview.veil.isConnected || callReview.chief !== p?.playerId || !mine())) {
      callReview.veil.remove();
      callReview = null;
    }
    callReview?.update();
    if ((p?.playerId ?? null) !== shownFor) {
      stopHome();
      stopBonds();
      details?.close(); details=undefined;
      report.reset();
      shownFor = p?.playerId ?? null;
      stopHome = watchHome(shownFor, updateHome);
      if (shownFor && !watching) stopBonds=watchBonds(shownFor,paint);
      sel = null; awaitingArrival=null; scene.selected = null; summary = false; raiders = []; raidCheckAt = 0;
      reply = null; home = readHome(shownFor); knownKin = '';
      response.hidden=true; joined = null; cheers = 0;
    }
    if (p && mine()) {
      // Celebrate a new arrival only after this Den has actually seen it
      // finish. Nothing is awarded locally and an initial read never cheers.
      const building = new Set<string>();
      const expected = onTheWay.get(p.playerId);
      for (const kin of p.structs.values()) {
        if (kin.destroyed || !kin.type) continue;
        if (!kin.built) building.add(kin.id);
        else if (expected?.has(kin.id)) joined = {id:kin.id,until:Date.now()+25_000};
      }
      if (building.size) onTheWay.set(p.playerId, building);
      else onTheWay.delete(p.playerId);
      const ids = [...p.structs.keys()].join('|');
      if (ids !== knownKin) { knownKin = ids; recall(p, txq.jobs); }
    }
    if (p && sel && (!p.structs.has(sel) || p.structs.get(sel)?.destroyed)) { sel = null; awaitingArrival=null; scene.selected = null; }
    checkRaiders();
    paintLanding(p);
    if (!p || !intro.hidden) preview();
    sceneView(p);
    // panels keep their buttons between repaints (stable), so every handler reads the chief as they are
    // at the moment of the click, never as they were when the button was drawn
    const lp = p && landing.hidden ? livePlayer : null;
    report.update();
    keepFocus(el, () => { stable(packEl, (b) => paintPack(lp, b)); stable(cardEl, (b) => paintCard(lp, b)); stable(omensEl, (b) => landing.hidden ? paintOmens(lp, b) : clear(b)); stable(dockEl, (b) => paintDock(lp, b)); });
    if (!response.hidden && !omensEl.querySelector('.den-courier[data-stage=wait]')) response.hidden = true;
    details?.update();
    games?.update();
    updatePoem(p);
    showDaily();
    if (p?.planetId && !hatched && !watching) {
      hatched = true;
      let fresh = false; try { fresh = sessionStorage.getItem('furrency.hatch') === '1'; sessionStorage.removeItem('furrency.hatch'); } catch { /* none */ }
      if (fresh) setTimeout(() => { scene.word(null, 'WELCOME!', '#FFE53B', '#FF2E88'); audio.howl(0.1); stage.shake(8); }, 900);
    }
  }
  // Measure the stage's own edges. The shell can reserve different space in portrait and landscape.
  const resize = () => {
    const c = canvas.getBoundingClientRect();
    if (!c.width || !c.height) return;
    const strip = c.height < 440 && c.width >= 465;
    const wide = c.width >= 960 && !strip;
    const stacked = c.width < 700 && !strip;
    el.classList.toggle('den-wide', wide);
    el.classList.toggle('den-side', strip);
    el.classList.toggle('den-stacked', stacked);
    const card=cardEl.getBoundingClientRect();
    // On small screens this sheet can cover the controls underneath. Keep
    // their layout stable, but never offer a sliver of a button or a hidden
    // keyboard target through the sheet.
    const covered=(r:DOMRect)=>!wide && card.width>0 && r.width>0 && card.left<r.right &&
      card.right>r.left && card.top<r.bottom && card.bottom>r.top;
    const dock=dockEl.getBoundingClientRect(), top=omensEl.getBoundingClientRect();
    el.classList.toggle('den-cover-dock',covered(dock));
    el.classList.toggle('den-cover-omens',covered(top));
    if (!intro.hidden) {
      const card = intro.getBoundingClientRect();
      scene.inset = { l: stacked ? 0 : Math.min(c.width * .48, card.right - c.left), r: 0, b: stacked ? Math.max(0, c.bottom - card.top - (c.height < 510 ? 12 : 24)) : 0, t: 0 };
      const { cx, span, field, land } = denFrame(c.width, c.height, scene.inset);
      const s = Math.min(320, field * .365, span * .59);
      const edge = bee.offsetWidth / 2 + 6;
      bee.style.left = Math.min(c.width - edge, cx + s * .77 + 30) + 'px';
      bee.style.top = Math.max(edge, land - s * 1.06) + 'px';
      return;
    }
    const pack = packEl.getBoundingClientRect();
    const l = (wide || strip) && pack.width ? pack.right - c.left + 8 : 0;
    const r = wide && card.width ? c.right - card.left + 8 : strip && dock.width ? c.right - dock.left + 8 : 0;
    const b = wide ? (dock.height ? c.bottom - dock.top + 4 : 0) : strip || !pack.height ? 0 : c.bottom - pack.top + 5;
    const t = top.height ? top.bottom - c.top + 3 : !wide && !strip && dock.height ? dock.bottom - c.top + 3 : 0;
    scene.inset = { l, r, b, t };
  };
  const geometry = new ResizeObserver(resize);
  for (const part of [canvas, intro, packEl, cardEl, dockEl, omensEl]) geometry.observe(part);
  let refreshedAt = 0;
  const timer = setInterval(() => {
    const p = player();
    if (!p || document.hidden || !landing.hidden) return;
    paintDay();
    report.update();
    if(progress && progress.day!==gameDay())refreshStars();
    games?.update();
    updatePoem(p);
    const eta = cardEl.querySelector('.den-eta');
    const active = sel ? p.structs.get(sel) : null;
    if (eta && active) {
      const text = cardWait(active);
      if (text !== eta.textContent) eta.textContent = text;
    }
    if (callReview?.veil.isConnected && callReview.chief === p.playerId) {
      const count = empire.charge(p), spare = p.capacity + p.connectionCapacity - p.load - p.structsLoad;
      const pulse = count >= 99 ? 'FULL' : String(count);
      const glow = (spare < 0n ? '−' : '') + fmtMana(spare < 0n ? -spare : spare);
      for (const label of callReview.veil.querySelectorAll('.dc-pulse,.dc-spare')) {
        const text = label.classList.contains('dc-pulse') ? pulse : glow;
        if (label.textContent !== text) label.textContent = text;
      }
    }
    if ((onTheWay.has(p.playerId) || Date.now() - refreshedAt >= 10_000) && mine()) {
      refreshedAt = Date.now();
      stable(omensEl, (b) => paintOmens(livePlayer, b));
    }
  }, 1000);
  // howl progress is measured in time, so it moves every block even while the engine waits to hash
  let beatAt = 0;
  const offBeat = live.onBlock(() => { const now = Date.now(); if (now - beatAt < 1000) return; beatAt = now; sceneView(player()); });
  const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape' && (sel || summary) && !document.querySelector('.veil,dialog[open]')) { e.preventDefault(); pick(null); } };
  document.addEventListener('keydown', onEsc);
  const offEsc = () => document.removeEventListener('keydown', onEsc);
  let queued = '';
  function paintQueue() {
    const chief=player();
    const last=chief && mine() && raidOrders(txq.jobs,chief).blocking;
    const next = txq.jobs.filter(j=>j===last || j.unknown || !['failed','success','cancelled'].includes(j.status)).map((j) => [j.id, j.status, j.waitReason].join('/')).join();
    if (next !== queued) { queued = next; paint(); }
  }
  const visible = () => { if (!document.hidden) paint(); };
  document.addEventListener('visibilitychange',visible);
  const offAll = [() => document.removeEventListener('visibilitychange',visible), () => geometry.disconnect(), () => stopHome(), offEsc, losses.onChange(paint), empire.onChange(paint), wallet.onChange(paint), enlisting.onChange(paint), live.onState(paint), pow.onChange(paintDay), txq.onChange(paintQueue), leader.onChange(paint), offBeat, onLanded, offTx];
  paint();

  return {
    el, title: watching ? 'PEEK' : 'DEN', enter() {
      resize();
      showDaily();
      // A call, a join or a return home may have landed during practice.
      const id = !watching && (denId || wallet.active?.playerId);
      if (id && empire.commands(id)) void empire.refresh(id);
    },
    leave: () => {
      gone = true;
      games?.close();
      details?.close();
      poem?.page.close();
      stopBonds();
      stopScores();
      clearTimeout(clearCheer);
      callReview?.veil.remove();
      report.reset();
      clearInterval(timer);
      offAll.forEach((f) => f()); offs.forEach((f) => f()); pending.forEach(releaseClaim);
      stage.dispose(); if (watching) empire.unwatch(watching);
      document.querySelectorAll('.den-dialog').forEach((v) => v.remove());
    },
  };
}
