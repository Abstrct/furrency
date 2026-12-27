/* Prowl: your pack against a real chief's den. Their kin are read from the chain (their totems and
 * any pack at home); yours are your pack. POUNCE signs MsgStructAttack; the snatch howl
 * (MsgPlanetRaidComplete) is sung by the howl engine once their king no longer guards the den.
 * Always on screen: what wins (fell their king, then snatch), what this blow will likely do, and what
 * every blow did, as the chain tells it. A wise blow is picked for you until you pick. */
import { h, clear, toast, keepFocus, stable, confirmBox } from '../core/dom';
import { leaveDen } from '../ui/alarms';
import type { Ctx, Screen } from './types';
import { mountStage } from '../art/stage';
import { ProwlScene, type Fighter } from '../scenes/prowl';
import './prowl.css';
import { kinIcon } from '../ui/portrait';
import { glyph, type GlyphName } from '../ui/glyphs';
import { empire, type OwnedStruct, type PlayerState } from '../game/empire';
import { act, actionBlock } from '../game/actions';
import { wallet } from '../wallet/wallet';
import { txq, type TxJob } from '../wallet/queue';
import { live } from '../chain/live';
import { raidEnding, recentEnding, type RaidEnding } from '../game/raid-result';
import { onBookChange, readBook } from '../game/book';
import { currentRaid, denRisk, fleetUnknown, raidReadiness, raidCaution, raidWait, scoutStamp, tacticalChoices } from '../game/tactics';
import { scoutPath } from '../game/scout-path';
import { howlEtaWord, howlProgress } from '../pow/howl';
import { pow } from '../pow/pow';
import { claimJob, releaseClaim } from '../core/claims';
import { typeOf, type Ambit } from '../data/catalogue';
import { REALM_NAME, beastName, tag, shards } from '../lore';
import { playerName, raidersAt, realmOf, skyFull } from '../realm';
import { alive, forecast, guardsOf, inRealm, isWyrm, moves, pct, reach, readBlow, tellBlow, wardKeeper, wisest, wyrmOf, type Blow, type Forecast, type Move } from '../game/war';
import { audio } from '../core/audio';

export function prowl(ctx: Ctx): Screen {
  const path = scoutPath(ctx.param);
  const canvas = h('canvas', { class: 'stage' }) as HTMLCanvasElement;
  const warbarEl = h('div', { class: 'warbar', role: 'status' });
  const strikeEl = h('section', { class: 'strike', 'aria-label': 'Pounce' });
  const frayList = h('ol');
  const fray = h('section', { class: 'panel dark fray', 'aria-label': 'Blows', hidden: true }, h('h2', { style: { fontSize: '22px', color: 'var(--yellow)' } }, 'BLOWS'), frayList);
  // No target yet. Give the player a way into a real hunt or a safe practice matchup.
  const welcome = h('section', { class: 'prowl-start', hidden: true });
  const el = h('div', { class: 'screen prowl-view' }, canvas, warbarEl, strikeEl, fray, welcome);
  const tactics = h('dialog', { class: 'tactic-sheet', 'aria-label': 'Compare moves' });
  el.append(tactics);
  let introMode = '';
  function intro(p: PlayerState | null) {
    const mode = p ? 'scout' : wallet.active?.playerId ? 'waiting' : 'guest';
    if (introMode === mode) return;
    introMode = mode;
    const fighter = (type: number, enemy: boolean) => h('div', { class: 'challenger' }, kinIcon(type, 280, { enemy, crown: type === 1 }));
    welcome.replaceChildren(h('div', { class: 'prowl-poster' }, fighter(1, false), h('b', null, 'VS'), fighter(8, true)),
      h('div', { class: 'prowl-brief' },
        h('h1', null, 'PROWL'),
        h('p', null, mode === 'waiting' ? 'Looking for your pack…' :
          'Find a den with shards. Pounce on its king, then hold the sky while your pack howls to snatch the loot.'),
        h('div', { class: 'row center' },
          h('a', { class: 'cbtn yellow', href: path.link('practice') }, glyph('pounce', 20), 'PRACTICE RAID'),
          h('a', { class: 'cbtn cyan', href: path.link('hunt') }, glyph('hunt', 20), path.target ? 'REPORT' : 'FIND PREY')),
        path.village ? h('a', { class: 'prowl-join', href: '#/lantern' }, glyph('back', 18), 'VILLAGE') :
        mode === 'guest' ? h('button', { class: 'prowl-join', type: 'button', onclick: () => ctx.pact() }, 'JOIN TO LEAD A PACK', glyph('go', 18)) :
          h('a', { class: 'prowl-join', href: '#/den' }, 'VIEW YOUR DEN', glyph('go', 18))));
  }

  const scene = new ProwlScene();
  const stage = mountStage(canvas, scene, 'prowl');
  scene.onPick = (id, side) => { if (side === 'ours') chooseStriker(id); else chooseMark(id); audio.click(); };

  let targetPid = path.target;
  let atk: string | null = null, mark: string | null = null, chose = false;
  let fightOn = false, fightNote = '', note = '', autoBusy = false, unheard: string | null = null;
  let guarding = false, guardAttempted = false, armed: { key: string; until: number } | null = null;
  const watched = new Set<string>();
  const fallen = new Set<string>();
  const toldKeys = new Set<string>();
  const told: { blow: Blow; ours: boolean }[] = [];
  const offs: (() => unknown)[] = [];
  const claims = new Set<string>();
  let left = false;
  let rechecking = false;
  let checkedTrip = '', ending: RaidEnding | null = null;

  const me = () => empire.commander;
  const foe = (): PlayerState | null => (targetPid ? empire.players.get(targetPid) ?? null : null);
  const age = (f: PlayerState) => scoutStamp({ offline: navigator.onLine === false,
    lost: live.state === 'down', readAt: f.readAt, now: Date.now(), maxAge: 300_000 });
  async function recheck() {
    if (rechecking) return;
    rechecking = true; paint();
    try {
      if (targetPid) await empire.refresh(targetPid);
      const p = me();
      if (!left && p) await empire.refresh(p.playerId);
    } finally { rechecking = false; if (!left) paint(); }
  }

  let raidLook = 0;
  async function resolveTarget() {
    const p = me();
    if (!targetPid && p?.fleet?.status === 'away' && p.target) targetPid = p.target.Planet.owner;
    if (!targetPid && p?.planet && Date.now() - raidLook > 5000) {
      raidLook = Date.now();
      const r = await raidersAt(p.planet).catch(() => []);
      if (left) return;
      if (r.length && !targetPid) { targetPid = r[0].owner; paint(); return; }
    }
    if (targetPid && !watched.has(targetPid) && !wallet.byPlayer(targetPid)) { watched.add(targetPid); empire.watch(targetPid); }
  }

  const ourKin = (p: PlayerState | null) => (p ? [...p.structs.values()].filter((s) => alive(s) && s.type!.category === 'fleet') : []);
  const abroad = () => { const p = me(), f = foe(); return !!(p && f && p.fleet?.status === 'away' && p.fleet.locationId === f.planetId); };
  const defending = () => { const p = me(), f = foe(); return !!(p && f && f.fleet?.status === 'away' && f.fleet.locationId === p.planetId && p.fleet?.status !== 'away'); };
  function theirKin(f: PlayerState | null) {
    if (!f) return [];
    if (defending()) return [...f.structs.values()].filter((s) => alive(s) && s.type!.category === 'fleet');
    const home = f.fleet?.status !== 'away';
    return [...f.structs.values()].filter((s) => alive(s) && (s.type!.category === 'planet' || home));
  }
  const inFight = () => abroad() || defending();
  const wardOpen = () => abroad() && !wardKeeper(foe());
  const snatch = (p: PlayerState, f: PlayerState) => pow.active.find(t => t.kind === 'raid' && t.playerId === p.playerId && t.planetId === f.planetId);
  let keepFighting = false;
  const allMoves = (): Move[] => moves(ourKin(me()), theirKin(foe()), me(), foe());
  // A free hit on an unrelated fighter shouldn't distract from a safe shot at the king.
  const suggestion = (list = allMoves()) => !wardOpen() && list.find(m => m.goal && m.f.lost === 0 && m.f.backMax === 0 && m.f.dmg.max > 0)
    || wisest(wardOpen() ? list.filter((m) => m.t.type?.category === 'fleet') : list);

  function settle(list: Move[]) {
    const p = me(), f = foe();
    const a = p?.structs.get(atk || ''), t = f?.structs.get(mark || '');
    if (atk && (!a || !alive(a))) { atk = null; chose = false; }
    if (mark && (!t || !alive(t) || !theirKin(f).some((s) => s.id === mark))) { mark = null; chose = false; }
    if (!chose || !atk || !mark) {
      const best = suggestion(list);
      if (best) { atk = best.a.id; mark = best.t.id; return; }
      const ow = wyrmOf(p), tw = wyrmOf(f);
      if (!atk && ow && alive(ow)) atk = ow.id;
      if (!mark && tw && alive(tw) && theirKin(f).some((s) => s.id === tw.id)) mark = tw.id;
      else if (!mark) mark = theirKin(f).find((s) => s.type?.category === 'fleet')?.id || theirKin(f)[0]?.id || null;
    }
  }
  function chooseMark(id: string) {
    const list = allMoves().filter((m) => m.t.id === id);
    if (atk && !list.some((m) => m.a.id === atk)) { if (list[0]) atk = list[0].a.id; }
    else if (!atk && list[0]) atk = list[0].a.id;
    mark = id; chose = true; note = ''; paint();
  }
  function chooseStriker(id: string) {
    atk = id; chose = true; note = '';
    const p = me(), f = foe(), a = p?.structs.get(id), t = f?.structs.get(mark || '');
    if (a && (!t || !reach(a, t).weapon)) { const best = allMoves().find((m) => m.a.id === id); if (best) mark = best.t.id; }
    paint();
  }

  function compare() {
    if (left || fightOn || ending || pendingStrike()) return;
    const choices = tacticalChoices(allMoves());
    const p = me(), f = foe();
    if (!p || !f || (!choices.length && inFight())) { toast('No shots in reach.', 'warn'); return; }
    const picked = (m: Move) => m.a.id === atk && m.t.id === mark;
    const select = (m: Move) => {
      tactics.close();
      if (left || fightOn || ending || pendingStrike() || p.playerId !== me()?.playerId || f.playerId !== foe()?.playerId) return;
      const legal = allMoves().some(x => x.a.id === m.a.id && x.t.id === m.t.id);
      if (!legal) { toast('That pairing changed. Check tactics again.', 'warn'); return; }
      atk = m.a.id; mark = m.t.id; chose = true; note = ''; armed = null; paint();
    };
    const fighter = (unit: OwnedStruct, enemy: boolean) => h('span', { class: 'tactic-kin' },
      kinIcon(unit.typeId, 44, { still: true, crown: isWyrm(unit), enemy }), h('span', null,
        h('b', null, beastName(unit.typeId)), h('small', null, inRealm(unit.ambit), ' · ', unit.health, ' HP')));
    const route = !choices.length ? 'TRIP PREVIEW' : choices.some(m => m.goal) ? 'KING & GUARDS' : 'IN REACH';
    const a = p.structs.get(atk || ''), t = f.structs.get(mark || '');
    const jump = a && t && !choices.length ? reach(a, t).soar : undefined;
    const cost = raidReadiness(p, f) === 'open' ? 'No king on guard. You can snatch without a pounce if the sky stays open.' :
      jump && a ? beastName(a.typeId) + ' needs ' + a.type!.moveCharge + ' Pulse to leap to ' + inRealm(jump) + ' before attacking.' :
      'No clear shot yet. Check your pack and the scout report before setting out.';
    const metric = (label: string, value: string | number) => h('span', null, h('small', null, label), h('b', null, value));
    tactics.replaceChildren(h('header', null,
      h('h2', null, 'TACTICS'), h('span', null, route),
      h('button', { type: 'button', class: 'ibtn', 'aria-label': 'Close tactics', onclick: () => tactics.close() }, glyph('close', 20))),
      h('p', null, age(f) ? age(f) + ' · ' : '', choices.length ? 'Choose a preview. ' : '', inFight() ? 'Pounce separately to attack.' : 'Your pack stays put.'),
      h('div', { class: 'tactic-pulse' }, glyph('pulse', 24),
        h('b', null, empire.charge(p).toLocaleString(), ' PULSE'),
        h('span', null, choices.length ? 'Each pounce needs the Pulse shown. It resets on a hit or miss, then gains 1 per beat.' : cost)),
      h('div', { class: 'tactic-options' }, ...choices.map(m => {
        const { dmg, guard, arm, lost, fell, backMax } = m.f;
        return h('button', { type: 'button', class: 'tactic-choice', 'aria-pressed': String(picked(m)), onclick: () => select(m) },
          h('span', { class: 'tactic-match' }, fighter(m.a, false), glyph('go', 18), fighter(m.t, true)),
          guard ? h('span', { class: 'tactic-block' }, glyph('guard', 15), beastName(guard.typeId), ' TAKES THE HIT · ', guard.health, ' HP') :
            !backMax ? h('span', { class: 'tactic-block safe' }, glyph('pounce', 15), 'NO COUNTER') : null,
          h('span', { class: 'tactic-stats' }, metric('DAMAGE', dmg.min === dmg.max ? dmg.max : dmg.min + '–' + dmg.max),
            metric('FELL', pct(fell)), metric('BACK', backMax), metric('RISK', pct(lost)), metric('PULSE', arm.charge)));
      })),
      choices.length ? h('p', null, 'Fell is your chance to drop whoever takes the hit. Back is the most damage you could take. Risk is your chance of falling.') : '',
      !inFight() ? h('p', { class: 'tactic-home' }, 'Send Pack starts the trip. ', denRisk(p)) : '',
      !inFight() ? h('div', { class: 'tactic-links' },
        h('a', { href: path.link('hunt', targetPid), class: 'tactic-practice' }, glyph('back', 15), 'SCOUT REPORT'),
        h('a', { href: path.link('practice', targetPid), class: 'tactic-practice' }, 'PRACTICE RAID', glyph('go', 15))) : '');
    tactics.showModal();
    tactics.scrollTop = 0;
  }

  /* ── deeds ── */
  const pendingStrike = (): TxJob | undefined => { const p = me(); return p ? txq.active.find((j) => j.playerId === p.playerId && j.msgs.some((m) => /MsgStructAttack$/.test(m.typeUrl))) : undefined; };
  const say = (t: string) => { note = t; toast(t, 'warn', 5000); paint(); };
  // Confirmed travel can precede a matching fleet snapshot by a few beats.
  let arrivedAt: string | null = null;
  const traveling = (p: PlayerState) => arrivedAt || txq.active.find(j => j.playerId === p.playerId && j.msgs.some(m => m.typeUrl.endsWith('MsgFleetMove')));
  function waitingToMove(p: PlayerState) {
    const trip = traveling(p);
    return trip && typeof trip !== 'string' && ['queued', 'waiting'].includes(trip.status) ? raidWait(trip.waitReason) : '';
  }
  function prowlOut() {
    const p = me(), f = foe();
    if (!p || !f || traveling(p) || guarding) return;
    const full = skyFull(f.planet, p);
    if (full) { say(full); return; }
    if (!wallet.unlocked) { say('PAW LOCKED'); return; }
    const k = wyrmOf(p);
    if (!k || !alive(k)) { note = 'NO KING'; toast('NO KING · CALL ONE', 'warn', 7000, { label: 'DEN', run: () => ctx.go('#/den') }); paint(); return; }
    if (!k.online) { say('KING NAPS'); return; }
    void leaveDen(p).then((go) => { if (go) send(p, f.planetId); });
  }
  function send(p: PlayerState, planetId: string) {
    if (left || me()?.playerId !== p.playerId || traveling(p)) return;
    try { movePack(p, planetId); scene.fx.word('PROWL!', canvas.clientWidth * 0.5, canvas.clientHeight * 0.45, '#FFE53B', 72, '#FF2E88'); audio.pop(); } catch (e) { say((e as Error).message); }
  }
  function movePack(p: PlayerState, destination: string) {
    const job = act.fleetMove(p, destination);
    note = ''; fightOn = false; fightNote = '';
    const off = txq.onSettled(j => {
      if (j.id !== job.id) return;
      off();
      if (j.status === 'success') {
        arrivedAt = destination;
        void empire.refresh(p.playerId);
        // Liveness fallback for missed world updates.
        setTimeout(() => { if (arrivedAt === destination && !left) { arrivedAt = null; paint(); } }, 12000);
      } else if (j.status === 'failed') note = j.error || 'NOPE';
      paint();
    });
    offs.push(off);
    paint();
  }
  async function goHome() {
    const p = me();
    if (!p || traveling(p)) return;
    if (wardOpen() && !await confirmBox('LEAVE THE LOOT?', 'Going home now ends this raid.', 'RETREAT', 'enemy', { stay: 'KEEP SNATCHING', safeFirst: true })) return;
    const current = me();
    if (left || ending || current?.playerId !== p.playerId || !abroad() || traveling(current)) return;
    try { movePack(current, current.planetId); audio.pop(); } catch (e) { say((e as Error).message); }
  }
  function guardFor(p: PlayerState, w: OwnedStruct): OwnedStruct | null {
    if (guardsOf(w, p).length) return null;
    const free = ourKin(p).filter((s) => s.id !== w.id && s.online && s.type!.canDefend && !s.protectedStructIndex);
    free.sort((a, b) => Number(b.ambit === w.ambit) - Number(a.ambit === w.ambit) || b.health - a.health);
    return free[0] || null;
  }
  function guardKing(g: OwnedStruct, w: OwnedStruct) {
    const p = me(); if (!p) return;
    if (!wallet.unlocked) { say('PAW LOCKED'); return; }
    try {
      const job = act.defend(p, g, w.id);
      guarding = true; paint();
      const off = txq.onSettled(j => {
        if (j.id !== job.id) return;
        off(); guarding = false; guardAttempted = true;
        if (j.status === 'failed') say(j.error || 'NOPE');
        void empire.refresh(p.playerId); paint();
      });
      offs.push(off);
    } catch (e) { say((e as Error).message); }
  }
  function leap(a: OwnedStruct, to: Ambit) {
    const p = me(); if (!p) return;
    if (!wallet.unlocked) { say('PAW LOCKED'); return; }
    try { act.move(p, a, 'fleet', to, 0); toast(`LEAP · ${inRealm(to)}`, 'player'); } catch (e) { say((e as Error).message); }
  }
  function pounce() {
    const p = me(), f = foe();
    const a = p?.structs.get(atk || ''), t = f?.structs.get(mark || '');
    if (!p) return;
    if (!a || !alive(a)) { say('PICK YOUR KIN'); return; }
    if (!t || !alive(t)) { say('PICK PREY'); return; }
    if (!wallet.unlocked) { say('PAW LOCKED'); return; }
    const block = actionBlock(p); if (block) { say(block); return; }
    if (!a.online) { say('ASLEEP'); return; }
    const r = reach(a, t);
    if (!r.weapon) { if (r.soar) leap(a, r.soar); else say(r.why); return; }
    const fc = forecast(a, t, r.weapon, f);
    const key = `${a.id}>${t.id}`;
    if (fc && isWyrm(a) && fc.lost >= 0.995 && !fightOn && armed?.key !== key) { armed = { key, until: Date.now() + 5000 }; setTimeout(() => { if (armed?.key === key) { armed = null; paint(); } }, 5000); paint(); return; }
    armed = null; note = '';
    try {
      const job = act.attack(p, a, [t.id], r.weapon);
      claimJob(job.id); claims.add(job.id);
      unheard = job.id;
      audio.zap();
      const off = txq.onSettled((j) => {
        if (j.id !== job.id) return;
        off(); claims.delete(j.id);
        if (unheard === j.id) unheard = null;
        if (j.status === 'success') hear(j.events || [], j.hash || j.id, j.height);
        else if (j.status === 'failed') { if (fightOn) { fightOn = false; fightNote = 'STOP · REFUSED'; } say(j.error || 'NOPE'); audio.thud(); }
        paint();
      });
      offs.push(off);
      chose = true;
      paint();
    } catch (e) { say((e as Error).message); }
  }
  function press() {
    const p = me(), f = foe();
    if (!p || !f || ending || traveling(p) || (wardOpen() && !keepFighting)) return;
    if (!inFight()) {
      prowlOut(); return;
    }
    const job = pendingStrike();
    // a second press while the first blow waits takes it back; while it is already on its way, presses do
    // nothing (mashing once queued three blows and cost a king four fur)
    const now = Date.now();
    if (now - lastPress < 400) return;
    lastPress = now;
    if (job && ['queued', 'waiting'].includes(job.status)) { txq.cancel(job.id); if (fightOn) { fightOn = false; fightNote = 'STOP'; } paint(); return; }
    if (job || unheard) { toast('POUNCING…', 'warn', 1500); return; }
    pounce();
  }
  let lastPress = 0;

  /* ── fight on: the wisest safe blow each time pulse fills ── */
  function fightTick() {
    if (!fightOn || autoBusy || left || ending) return;
    const p = me(); if (!p) return;
    const stop = (why: string) => { fightOn = false; fightNote = why; queueMicrotask(paint); };
    if (!inFight()) { stop(''); return; }
    if (abroad() && !wardKeeper(foe())) { stop('KING DOWN · HOLD SKY'); return; }
    if (traveling(p) || pendingStrike() || unheard || guarding) return;
    const w = wyrmOf(p);
    const g = w && alive(w) && !guardAttempted ? guardFor(p, w) : null;
    if (g && w) { autoBusy = true; toast(`AUTO · GUARD KING · ${beastName(g.typeId)}`, 'player', 4000); queueMicrotask(() => { try { guardKing(g, w); } finally { autoBusy = false; } }); return; }
    const m = suggestion(allMoves().filter(x => isWyrm(x.a) ? x.f.lost === 0 : x.f.lost < 0.5));
    if (!m) { stop('NO SAFE BLOW'); return; }
    if (w && alive(w) && w.health <= 2 && abroad() && !(isWyrm(m.t) && m.f.fellMark >= 0.995)) { stop('KING LOW'); return; }
    if (atk !== m.a.id || mark !== m.t.id) { atk = m.a.id; mark = m.t.id; chose = false; }
    if (empire.charge(p) < m.f.arm.charge) return;
    autoBusy = true;
    queueMicrotask(() => { try { note = ''; pounce(); chose = false; if (note && !pendingStrike()) { fightOn = false; fightNote = `STOP · ${tag(note)}`; paint(); } } finally { autoBusy = false; } });
  }

  /* ── the chain's word on every blow ── */
  function ownerOf(structId: string): string | undefined { for (const pl of empire.players.values()) if (pl.structs.has(structId)) return pl.playerId; return undefined; }
  const who = (id: string, typeId: number, ownerId?: string) => {
    const o = ownerId || ownerOf(id);
    const mine = !!me() && o === me()!.playerId;
    // a fight between two others: say whose, by name, not "THEIR → THEIR"
    const op = o ? empire.players.get(o) : undefined;
    const side = mine ? 'YOUR' : op ? `${playerName(op)}'S` : o ? `CHIEF ${o.split('-')[1] || o}'S` : 'THEIR';
    return `${side} ${beastName(typeId || empire.ownerOf(id)?.structs.get(id)?.typeId || 0)}`;
  };
  function applyBlow(bw: Blow, height?: number) {
    const find = (id: string) => { for (const pl of empire.players.values()) { const st = pl.structs.get(id); if (st) return st; } return null; };
    const set = (id: string | undefined, hp: number | undefined, felled: boolean) => { const st = id ? find(id) : null; if (!st) return; if (hp != null && Number.isFinite(hp)) st.health = hp; if (felled) { st.health = 0; st.destroyed = true; } };
    for (const sh of bw.shots) { set(sh.targetId, sh.targetHpAfter, sh.targetFelled); if (sh.blockerId) set(sh.blockerId, sh.blockerHpAfter, sh.blockerFelled); }
    set(bw.attackerId, bw.attackerHpAfter, bw.attackerFelled);
    const owner = bw.attackerOwner ? empire.players.get(bw.attackerOwner) : null;
    if (owner && height && height > owner.lastAction) owner.lastAction = height;
  }
  function hear(events: { type: string; data: unknown }[], key: string, height?: number) {
    events.forEach((e, i) => {
      if (e.type !== 'EventAttack') return;
      const bw = readBlow(e.data, `${key}:${i}`, (id) => typeOf(id));
      if (!bw) return;
      const sig = `${height || key}:${bw.attackerId}>${bw.shots.map((s) => `${s.targetId}:${s.targetHpAfter}:${s.evaded}:${s.damage}`).join(',')}:${bw.attackerHpAfter}`;
      if (toldKeys.has(sig)) return;
      const p = me(), f = foe();
      const party = new Set([p?.playerId, f?.playerId].filter(Boolean) as string[]);
      if (!party.has(bw.attackerOwner) && !bw.shots.some((s) => party.has(s.targetOwner))) return;
      toldKeys.add(sig);
      applyBlow(bw, height);
      const ours = !!p && bw.attackerOwner === p.playerId;
      told.unshift({ blow: bw, ours });
      if (told.length > 12) told.length = 12;
      show(bw, ours);
    });
    paintFray(); paint();
  }
  /** The blow as the chain told it, in its order: every shot of the volley with its counters, burst
   * and answer, the recoil and spire, and only then the attacker's fall. */
  function show(bw: Blow, ours: boolean) {
    if (!bw.shots.length) return;
    const fell = (id: string) => { if (fallen.has(id)) return; fallen.add(id); scene.fall(id); audio.thud(); stage.shake(18); };
    const back = (from: string, dmg: number) => scene.blow(from, bw.attackerId, { ours: !ours, dmg });
    let at = 0;
    const later = (f: () => void, step: number) => { setTimeout(() => { if (!left) f(); }, at); at += step; };
    for (const sh of bw.shots) {
      later(() => scene.blow(bw.attackerId, sh.blockerId || sh.targetId, { ours, miss: sh.evaded, dmg: sh.damage, blocked: !!sh.blockerId, word: sh.evadedBy ? `${sh.evadedBy}!` : 'MISS' }), 280);
      later(() => {
        if (!sh.evaded) { audio.pow(); stage.shake(sh.damage >= 2 ? 14 : 8); }
        if (sh.blockerFelled && sh.blockerId) fell(sh.blockerId);
        if (sh.targetFelled) fell(sh.targetId);
      }, 300);
      for (const c of sh.counters) if (c.dmg) later(() => back(c.by, c.dmg), 280);
      if (sh.back) later(() => back(sh.targetId, sh.back), 280);
      if (sh.rebound) later(() => back(sh.targetId, sh.rebound), 280);
    }
    if (bw.recoil) later(() => back(bw.attackerId, bw.recoil), 280);
    if (bw.attackerFelled) later(() => fell(bw.attackerId), 500);
    const p = me(), f = foe();
    const theirKing = wyrmOf(f)?.id, myKing = wyrmOf(p)?.id;
    const felled = (id?: string) => !!id && bw.shots.some((sh) => sh.targetFelled && sh.targetId === id);
    if (felled(theirKing)) setTimeout(() => { if (left) return; scene.fx.word(defending() ? 'SAVED!' : 'KING DOWN!', canvas.clientWidth * 0.5, canvas.clientHeight * 0.35, '#FFE53B', Math.min(90, canvas.clientWidth / 6), '#FF2E88'); audio.howl(0.12); }, 700);
    if (felled(myKing) || (bw.attackerFelled && bw.attackerId === myKing)) setTimeout(() => !left && scene.fx.word('YOUR KING!', canvas.clientWidth * 0.5, canvas.clientHeight * 0.35, '#FFF8E7', Math.min(80, canvas.clientWidth / 6), '#0A0612'), 700);
    // the canonical state once the show is over, never the animation's arithmetic
    setTimeout(() => { if (p) void empire.refresh(p.playerId); if (f && f.playerId !== p?.playerId) void empire.refresh(f.playerId); }, at);
  }
  function finish(events: readonly { type: string; data?: unknown }[], height: number) {
    const p = me(), f = foe();
    if (!p || !f || ending || !height) return;
    const result = raidEnding(events, height, p.playerId, f.playerId, p.fleetId, f.planetId);
    if (!result) return;
    ending = result;
    fightOn = false; fightNote = ''; note = ''; arrivedAt = null;
    const burst = result.kind === 'retreat' ? 'RETREAT!' : result.kind === 'defeat' ? 'OUCH!' : result.kind === 'won' && result.seized ? 'SNATCH!' : 'CLEAR!';
    scene.fx.word(burst, canvas.clientWidth * 0.5, canvas.clientHeight * 0.4, '#FFE53B', Math.min(96, canvas.clientWidth / 5), '#FF2E88');
    if (result.kind === 'won' && result.seized) scene.fx.fly('shard', canvas.clientWidth * 0.75, canvas.clientHeight * 0.5, canvas.clientWidth * 0.25, canvas.clientHeight * 0.5, 12);
    paint();
  }
  const offTx = live.onTx(tx => {
    if (tx.events.some(e => e.type === 'EventAttack')) hear(tx.events, tx.hash || String(tx.height), tx.height);
    if (tx.events.some(e => e.type === 'EventOreTheft' || e.type === 'EventRaid')) finish(tx.events, tx.height);
  });
  offs.push(txq.onSettled(j => {
    if (j.status === 'success' && j.height && j.playerId === me()?.playerId && j.msgs.some(m => /Msg(PlanetRaidComplete|FleetMove)$/.test(m.typeUrl))) finish(j.events || [], j.height);
  }));

  /* ── painting ── */
  function fighters(list: OwnedStruct[], owner: PlayerState | null, theirs: boolean, a?: OwnedStruct): Fighter[] {
    const king = wyrmOf(owner)?.id;
    return list.map((s) => ({
      id: s.id, type: s.typeId, zone: s.type!.category === 'planet' ? 'totem' : realmOf(s), hp: s.health, maxHp: s.type!.maxHealth,
      asleep: !s.online, hidden: s.hidden, king: s.id === king, guard: !!s.protectedStructIndex,
      reachable: theirs && a ? !!reach(a, s).weapon : undefined,
    }));
  }

  function paintWarbar(p: PlayerState | null, f: PlayerState | null, warbar: HTMLElement = warbarEl) {
    clear(warbar);
    const steps: [string, GlyphName][] = [['PICK', 'hunt'], ['PROWL', 'prowl'], ['KING', 'king'], ['SNATCH', 'snatch']];
    let at = 0, tone = 'var(--yellow)';
    let line = '', btn: [string, () => void, string] | null = null;
    const myK = wyrmOf(p);
    const ready = raidReadiness(p, f);
    if (!p) { line = wallet.active?.playerId ? 'READING…' : 'NO CHIEF'; if (!wallet.active?.playerId) btn = ['JOIN', () => ctx.pact(), 'pink']; }
    else if (ending) {
      at = ending.kind === 'won' ? 4 : 0;
      tone = ending.kind === 'won' ? 'var(--green)' : ending.kind === 'retreat' ? 'var(--cyan)' : 'var(--orange)';
      line = ending.kind === 'won' ? 'RAID WON' : ending.kind === 'retreat' ? 'RETREAT CONFIRMED' : 'RAID LOST';
    }
    else if (!targetPid) { line = 'PICK PREY'; btn = ['HUNT', () => ctx.go('#/hunt'), 'cyan']; }
    else if (!f) { line = 'SNIFFING…'; btn = [rechecking ? 'CHECKING…' : 'RETRY', recheck, 'cyan']; }
    else if (defending()) { at = 2; tone = 'var(--pink)'; line = 'PROWLERS! · FELL THEIR KING'; }
    else if (!abroad() && ready === 'elsewhere') { at = 1; tone = 'var(--orange)'; line = 'PACK AWAY'; btn = ['CURRENT RAID', () => ctx.go(currentRaid(p, path.village)), 'cyan']; }
    else if (!abroad() && (ready === 'missing' || ready === 'sleeping')) { at = 1; tone = 'var(--orange)'; line = ready === 'missing' ? 'NO KING' : 'KING NAPS'; }
    else if (!abroad() && ready === 'unknown') { at = 1; tone = 'var(--orange)'; line = 'INCOMPLETE REPORT'; btn = [rechecking ? 'CHECKING…' : 'RETRY', recheck, 'cyan']; }
    else if (!abroad()) { at = 1; line = f.ore > 0 ? `PROWL · ${shards(f.ore)}` : 'PROWL'; }
    else if (wardKeeper(f)) { at = 2; tone = 'var(--pink)'; line = 'POUNCE THEIR KING'; btn = ['RETREAT', goHome, 'paper']; }
    else if (fleetUnknown(f) && !snatch(p, f)) { at = 2; tone = 'var(--orange)'; line = 'KING UNKNOWN'; btn = ['RETREAT', goHome, 'paper']; }
    else { at = 3; tone = 'var(--green)'; line = snatch(p, f) ? 'HOLD THE SKY' : 'SKY OPEN'; btn = ['RETREAT', goHome, 'paper']; }
    if (p && targetPid && (!ending || ending.kind === 'won') && innerWidth >= 850 && innerHeight > 570) warbar.append(...steps.map(([w, g], i) => h('span', { class: 'chip', style: { '--c': i < at ? 'var(--green)' : i === at ? tone : 'rgba(255,248,231,.5)', color: i < at ? 'var(--green)' : i === at ? tone : 'rgba(255,248,231,.5)', background: 'var(--ink)' } }, glyph(i < at ? 'done' : g, 14, 'currentColor'), w)));
    const strike = pendingStrike();
    if (!ending && strike && inFight() && ['queued', 'waiting'].includes(strike.status)) line = 'POUNCE QUEUED';
    const stamp = f && !inFight() && !ending ? age(f) : '';
    const link = targetPid && !inFight() && !ending;
    if (link && line.startsWith('PROWL')) line = stamp || 'REPORT';
    if (stamp) tone = 'var(--orange)';
    const chipStyle = { background: tone, color: 'var(--ink)', borderColor: 'var(--ink)', fontSize: '16px', fontFamily: 'var(--boom)' };
    warbar.append(link ? h('a', { class: 'chip prowl-return', style: chipStyle, href: path.link('hunt', targetPid),
      'aria-label': 'Back to scout report · ' + line }, glyph('back', 15), line) :
      h('span', { class: 'chip', style: chipStyle }, line));
    if (path.village) warbar.append(h('a', { class: 'prowl-village', href: '#/lantern',
      'aria-label': 'View the village without moving your pack' }, 'VILLAGE'));
    if (btn) warbar.append(h('button', { type: 'button', disabled: !!(p && btn[1] === goHome && (traveling(p) || f && snatch(p, f)?.status === 'submitting')), class: `cbtn small ${btn[2]}`, onclick: btn[1] }, btn[0]));
    const w = myK;
    const g = w && alive(w) && w.online && p && !ending && !traveling(p) && !guardAttempted && (at === 2 || at === 1) && f ? guardFor(p, w) : null;
    if (g && w) warbar.append(h('button', { type: 'button', class: 'cbtn small cyan', disabled: guarding, title: beastName(g.typeId) + ' guards the king', onclick: () => guardKing(g, w) }, glyph('guard', 16, '#0A0612'), guarding ? '…' : innerWidth < 720 ? 'GUARD KING' : `GUARD KING · ${beastName(g.typeId)}`));
  }

  // Use the same confirmed shots as the live battle, including after a reload. Only
  // this trip's own attacks count. A review must never replay damage or issue orders.
  function endLabel(result: RaidEnding) {
    if (result.kind === 'retreat') return 'TURNED BACK';
    if (result.kind !== 'won') return 'KING DOWN';
    const n = result.seized;
    return n ? '+' + n.toLocaleString() + (n === 1 ? ' SHARD' : ' SHARDS') : 'EMPTY DEN';
  }
  async function review(p: PlayerState, f: PlayerState) {
    if (!ending) return;
    const height = ending.height;
    const jobs = txq.jobs.filter(j => j.playerId === p.playerId && j.status === 'success' && j.height && j.height <= height);
    const departure = jobs.reduce((at, j) => j.msgs.some(m => m.typeUrl.endsWith('MsgFleetMove')) ? Math.max(at, j.height!) : at, 0);
    const lines: string[] = [];
    if (departure) for (const j of jobs.sort((a, b) => a.height! - b.height!)) {
      if (j.height! < departure) continue;
      for (const e of j.events || []) {
        if (e.type !== 'EventAttack') continue;
        const blow = readBlow(e.data, j.id, typeOf);
        if (!blow || blow.attackerOwner !== p.playerId || !blow.shots.some(sh => sh.targetOwner === f.playerId)) continue;
        const { head, bits } = tellBlow(blow, (_, id) => beastName(id));
        lines.push([head, ...bits.map(b => b.text)].join(' · '));
      }
    }
    lines.push(playerName(f) + ' · ' + endLabel(ending) + ' · #' + height.toLocaleString());
    const again = await confirmBox('RAID LOG', lines, 'VIEW MATCHUP', 'player', { stay: 'DONE', safeFirst: true });
    if (again && !left && ending?.height === height) { ending = null; chose = false; paint(); }
  }

  function paintStrike(p: PlayerState | null, a: OwnedStruct | undefined, t: OwnedStruct | undefined, fc: Forecast | null, canCompare: boolean, strike: HTMLElement) {
    clear(strike);
    const f = foe();
    if (!p || !f) return;
    if (ending) {
      const { height, kind } = ending;
      const win = kind === 'won' ? ending : null;
      const loot = !!win?.seized;
      const next = kind === 'retreat' ? 'Check your pack in the Den or practice without risking Kin.' :
        kind === 'defeat' ? 'Visit your Den to check on Sun Lion and rebuild.' :
        loot ? 'Shards can be stolen. Check Forge Badger in Daily.' :
        'A clean win. Zero shards. Try the Shard filter in Hunt.';
      const home = p.fleet && p.fleet.status !== 'away' && p.fleet.locationId === p.planetId;
      const position = home ? 'Pack home' : 'Checking pack…';
      const icon = loot ? glyph('shard', 36, '#FF4480') : glyph(win ? 'ribbon' : kind === 'retreat' ? 'home' : 'king', 34, '#82faff');
      // A live result can beat our local settlement. Link only to a saved issue.
      const printed = win && readBook(p.playerId).some(m => m.kind === 'raid' && m.height === height && m.seized === win.seized);
      strike.append(h('section', { class: 'raid-banner prize ' + (win && !loot ? 'empty' : kind), role: 'status' },
        h('strong', null, icon, endLabel(ending)),
        h('div', { class: 'raid-after' },
          h('span', null, playerName(f) + ' · ' + position + ' · #' + height.toLocaleString()),
          h('p', null, next)),
        h('div', { class: 'row center raid-choices' },
          h('a', { class: 'cbtn ' + (win && !loot ? 'cyan' : 'yellow'), href: '#/den' }, glyph('den', 20), 'MY DEN'),
          printed ? h('a', { class: 'cbtn pink', href: '#/book/raid-' + height }, glyph('book', 19), 'READ COMIC') : null,
          win ? h('a', { class: 'cbtn ' + (loot ? 'cyan' : 'yellow'), href: path.link('hunt', null) }, glyph('hunt', 20), 'HUNT') :
            h('a', { class: 'cbtn cyan', href: path.link('practice', targetPid) }, glyph('pounce', 18), 'PRACTICE'),
          h('button', { class: 'raid-link', type: 'button', onclick: () => review(p, f) }, 'RAID LOG'))));
      return;
    }
    if (wardOpen() && !keepFighting) {
      const task = snatch(p, f);
      const incomplete = !task && (!f.planet || fleetUnknown(f));
      const off = !pow.settings.enabled, manual = !pow.settings.autoSubmit;
      const sending = task?.status === 'submitting';
      const queued = f.planet?.Planet.locationListStart && f.planet.Planet.locationListStart !== p.fleetId;
      const wait = waitingToMove(p);
      const retrying = task?.refusedAt != null || task?.status === 'failed';
      const status = wait ? 'RETURN QUEUED' : traveling(p) ? 'RETURNING…' : sending ? 'CLAIMING…' : off ? 'HOWL OFF' : manual ? 'AUTO CLAIM OFF'
        : retrying ? 'CLAIM UNCONFIRMED' : task ? 'SNATCH · ' + (task.waits || howlEtaWord(task) || 'WAIT') : queued ? 'IN LINE' : 'CHECKING THE SKY…';
      const hint = wait || (traveling(p) ? 'Your pack is heading home.' : off || manual ? 'Enable Howl and auto claim to finish the raid.'
        : retrying && !sending ? 'Howl is checking the next beats before trying again. Keep this tab open.'
        : incomplete ? 'Some den or pack details are missing. Check again before choosing a target.'
        : !task && queued ? 'Another pack is first. Wait here for your turn.' : 'Keep this tab open. Wait for the world to confirm the claim.');
      const pct = Math.round(howlProgress(task) * 100);
      strike.append(h('section', { class: 'raid-banner', role: 'status' },
        h('strong', null, glyph('snatch', 28, '#FFE53B'), status),
        task && !off ? h('progress', { value: String(pct), max: '100', 'aria-label': 'Snatch' }) : null,
        h('span', null, hint),
        incomplete && !traveling(p) ? h('button', { type: 'button', class: 'cbtn small cyan', disabled: rechecking, onclick: recheck }, rechecking ? 'CHECKING…' : 'RETRY') : null,
        (off || manual) && !sending ? h('button', { type: 'button', class: 'cbtn small yellow', onclick: () => { pow.save({ enabled: true, autoSubmit: true }); paint(); } }, 'ENABLE HOWL + AUTO CLAIM') : null,
        !sending && !traveling(p) && theirKin(f).length ? h('button', { type: 'button', class: 'raid-link', onclick: () => { keepFighting = true; paint(); } }, 'OTHER TARGETS') : null));
      return;
    }
    const r = a && t ? reach(a, t) : null;
    if (a && t) {
      // the striker and the mark are buttons too: each press steps to the next (a keyboard path to the canvas)
      const cycle = (list: OwnedStruct[], cur: string, pick: (id: string) => void) => { if (!list.length) return; const i = list.findIndex((x) => x.id === cur); pick(list[(i + 1) % list.length].id); };
      strike.append(h('div', { class: 'row center', style: { gap: '8px' } },
        h('button', { type: 'button', class: 'chip fill', 'data-key': 'next-mine', 'aria-label': `Your kin: ${beastName(a.typeId)}. Next`, style: { '--c': 'var(--yellow)', fontSize: '15px', cursor: 'pointer' }, onclick: () => cycle(ourKin(p).filter((x) => x.online), a.id, chooseStriker) }, beastName(a.typeId), ' ⇄'),
        glyph('go', 22, '#FFF8E7', 3.4),
        h('button', { type: 'button', class: 'chip fill', 'data-key': 'next-theirs', 'aria-label': `Their kin: ${beastName(t.typeId)}. Next`, style: { '--c': 'var(--pink)', color: 'var(--paper)', fontSize: '15px', cursor: 'pointer' }, onclick: () => cycle(theirKin(f), t.id, chooseMark) }, beastName(t.typeId), ' ⇄')));
    }
    const options = h('div', { class: 'tactic-row' });
    if (fc) {
      const odds = h('div', { class: 'odds' },
        h('span', { style: { '--c': 'var(--cyan)' } }, `HIT ${pct(fc.land)}`),
        h('span', { style: { '--c': 'var(--paper)' } }, `${fc.guard ? `${beastName(fc.guard.typeId)} −` : 'DMG '}${fc.dmg.min === fc.dmg.max ? fc.dmg.max : `${fc.dmg.min}-${fc.dmg.max}`}`),
        h('span', { style: { '--c': 'var(--yellow)' } }, `FELL ${pct(fc.fell)}`),
        fc.backMax ? h('span', { style: { '--c': 'var(--orange)' } }, `BACK −${fc.backMax}`) : null,
        fc.guard && !fc.verdict.text.endsWith(' GUARDS') ? h('span', { style: { '--c': 'var(--violet)' } }, `${beastName(fc.guard.typeId)} BLOCKS`) : null);
      const toneC = { good: 'var(--green)', fair: 'var(--yellow)', risky: 'var(--orange)', deadly: 'var(--pink)', futile: 'var(--violet)' }[fc.verdict.tone];
      strike.append(odds);
      options.append(h('div', { class: 'verdict', style: { '--c': toneC } }, fc.verdict.text === 'FREE HIT' ? 'NO COUNTER' : fc.verdict.text));
    } else if (r && !r.weapon && inFight()) {
      options.append(h('div', { class: 'verdict', style: { '--c': 'var(--orange)' } }, r.why));
    }
    const readiness = raidReadiness(p, f);
    const needKing = readiness === 'missing' || readiness === 'sleeping';
    if ((canCompare || (!inFight() && !needKing)) && !fightOn && !pendingStrike()) options.append(h('button', {
      type: 'button', class: 'tactic-open', 'aria-haspopup': 'dialog', onclick: compare,
    }, glyph('hunt', 17), 'TACTICS', !inFight() ? h('small', null, 'COST & RISK') : null));
    if (options.childNodes.length) strike.append(options);
    // the big button
    const job = pendingStrike();
    const ch = empire.charge(p);
    const cost = fc?.arm.charge ?? 0;
    let word = 'POUNCE', sub = cost ? `PULSE ${Math.min(ch, cost)}/${cost}` : '', color = 'yellow', fill = cost ? Math.min(1, ch / cost) : 1;
    const wait = waitingToMove(p);
    if (!inFight()) {
      const risk = raidCaution(p, a, fc);
      const hint = readiness === 'unknown' ? 'Some den or pack details are missing. Retry to check them.'
        : readiness === 'elsewhere' ? 'Sending your pack here leaves its current target.'
        : readiness === 'full' ? 'Another pack holds the sky. Wait for a spot.'
        : needKing ? 'Wake or call a king in your den.'
        : readiness === 'open' && !p.ore ? 'No king on guard. Hold the sky to snatch.' : risk;
      strike.append(h('span', { class: 'raid-hint' + (hint === risk && (p.ore || fc?.lost) ? ' caution' : '') }, hint));
      if (traveling(p) || guarding) { word = guarding ? 'GUARDING…' : wait ? 'PACK QUEUED' : 'TRAVELING…'; sub = wait; color = 'paper'; fill = 0; }
      else if (needKing) { word = 'GO TO DEN'; sub = ''; color = 'yellow'; fill = 1; }
      else if (skyFull(f.planet, p)) { word = skyFull(f.planet, p)!; sub = 'PACK THERE · WAIT'; color = 'paper'; fill = 0; }
      else { word = 'SEND PACK'; sub = f.ore ? shards(f.ore) : 'NO SHARDS'; color = 'pink'; fill = 1; }
    } else if (job && ['queued', 'waiting'].includes(job.status)) { word = 'CANCEL'; sub = raidWait(job.waitReason); color = 'paper'; }
    else if (job) { word = 'POUNCING…'; color = 'orange'; }
    else if (r && !r.weapon && r.soar && a) { word = `LEAP ${REALM_NAME[realmOf({ ...a, ambit: r.soar } as OwnedStruct)]}`; color = 'cyan'; sub = `${a.type!.moveCharge} PULSE`; }
    if (inFight() && traveling(p)) { word = wait ? 'RETURN QUEUED' : 'RETURNING…'; sub = wait; color = 'paper'; fill = 0; }
    if (armed && armed.key === `${atk}>${mark}`) { word = 'SURE? AGAIN'; color = 'pink'; }
    const btn = word === 'GO TO DEN' ? h('a', { class: 'cbtn big yellow', href: '#/den' }, glyph('den', 28), word) :
      h('button', { type: 'button', 'data-key': 'big', class: `cbtn big ${color}`, style: { position: 'relative', overflow: 'hidden' }, onclick: press, disabled: !inFight() ? !!(guarding || traveling(p) || skyFull(f.planet, p)) : !!(traveling(p) || job && word !== 'CANCEL') },
      h('span', { style: { position: 'absolute', left: '0', bottom: '0', height: '8px', width: `${fill * 100}%`, background: 'var(--ink)' } }),
      glyph(word === 'SEND PACK' ? 'prowl' : word.startsWith('SKY') || word === 'CANCEL' ? 'wait' : word.startsWith('GUARD') ? 'guard' : word.startsWith('LEAP') ? 'leap' : 'pounce', 36, color === 'pink' ? '#FFF8E7' : '#0A0612'),
      h('span', null, word), sub ? h('span', { class: 'cost' }, sub) : null);
    const row = h('div', { class: 'row center prowl-actions' }, btn);
    if (wardOpen()) row.append(h('button', { type: 'button', class: 'cbtn cyan', onclick: () => { keepFighting = false; paint(); } }, 'SNATCH'));
    else if (inFight()) row.append(h('button', { type: 'button', class: `cbtn ${fightOn ? 'green' : 'ink'}`, title: 'Auto chooses its own safe targets and strikes for you', 'aria-pressed': String(fightOn), onclick: () => { fightOn = !fightOn; fightNote = ''; if (fightOn) chose = false; paint(); } }, glyph('dice', 22, fightOn ? '#0A0612' : '#FFF8E7'), fightOn ? 'AUTO ON' : 'AUTO'));
    strike.append(row);
    if (note) strike.append(h('span', { class: 'refusal', title: tag(note) }, tag(note) === 'NOPE' && /^[A-Z ·]+$/.test(note) ? note : tag(note)));
    if (fightNote) strike.append(h('span', { class: 'chip', style: { background: 'var(--ink)', color: 'var(--yellow)' } }, fightNote));
  }

  function paintFray() { stable(frayList, fillFray); }
  function fillFray(frayList: HTMLElement) {
    fray.hidden = !told.length;
    for (const t of told.slice(0, 4)) {
      const { head, bits } = tellBlow(t.blow, who);
      frayList.append(h('li', { style: { '--c': t.ours ? 'var(--yellow)' : 'var(--pink)' } }, h('b', null, head), bits.map((b) => b.text).join(' · ')));
    }
  }

  function paint() { if (!left) keepFocus(el, paintNow); }
  function paintNow() {
    void resolveTarget();
    const p = me(), f = foe();
    if (arrivedAt && (p?.fleet?.locationId === arrivedAt || (p?.planetId === arrivedAt && p.fleet?.status !== 'away'))) arrivedAt = null;
    if (p && f?.planetId && checkedTrip !== p.playerId + '/' + f.playerId) {
      checkedTrip = p.playerId + '/' + f.playerId;
      ending = !inFight() ? recentEnding(txq.jobs, p.playerId, f.playerId, p.fleetId, f.planetId) : null;
    }
    if (!p) { ending = null; checkedTrip = ''; }
    if (!wardOpen()) keepFighting = false;
    else fightOn = false;
    const starting = !ending && (!p || !targetPid);
    welcome.hidden = !starting;
    canvas.hidden = warbarEl.hidden = strikeEl.hidden = starting;
    if (starting) { if (tactics.open) tactics.close(); intro(p); return; }
    if (introMode) { introMode = ''; welcome.replaceChildren(); }
    const resting = ending || (wardOpen() && !keepFighting);
    const list = resting ? [] : allMoves();
    if (tactics.open && (resting || !f)) tactics.close();
    if (resting) { atk = mark = null; chose = false; }
    else settle(list);
    const a = p?.structs.get(atk || ''), t = f?.structs.get(mark || '');
    const r = a && t ? reach(a, t) : null;
    const fc = a && t && r?.weapon ? forecast(a, t, r.weapon, f) : null;
    const task = p && f && !ending ? snatch(p, f) : undefined;
    scene.set({
      ours: fighters(ourKin(p), p, false), theirs: fighters(theirKin(f), f, true, a),
      oursName: p ? playerName(p) : 'YOU', theirsName: f ? playerName(f) : '', atk, mark, guardOf: fc?.guard?.id || null,
      abroad: abroad(), defending: defending(), snatch: abroad() && !wardKeeper(f) && task ? howlProgress(task) : null, noFoe: !f,
    });
    stable(warbarEl, (b) => paintWarbar(p, f, b));
    stable(strikeEl, (b) => paintStrike(p, a, t, fc, list.some(m => m.f.dmg.max > 0), b));
  }

  // the lanes live between the war bar and the strike panel, whatever size those take on this screen
  const resize = () => {
    const c = canvas.getBoundingClientRect(), wb = warbarEl.getBoundingClientRect(), sk = strikeEl.getBoundingClientRect();
    const sideBySide = sk.width && sk.left >= c.right - 1;
    const top = wb.height ? wb.bottom - c.top + 47 : 62;
    const bottom = sideBySide ? 8 : sk.height ? c.bottom - sk.top + 12 : 22;
    scene.inset = { top, bottom };
  };
  const fit = new ResizeObserver(resize);
  [warbarEl, strikeEl, canvas].forEach((part) => fit.observe(part));
  window.addEventListener('offline', paint);
  window.addEventListener('online', paint);
  offs.push(() => window.removeEventListener('offline', paint), () => window.removeEventListener('online', paint),
    onBookChange(() => { if (ending) paint(); }), empire.onChange(paint), wallet.onChange(paint), txq.onChange(() => paint()),
    live.onBlock(() => { fightTick(); paint(); }), pow.onChange(() => { if (abroad()) paint(); }), offTx, live.onState(paint));

  return {
    el, title: 'PROWL',
    leave: () => { left = true; tactics.close(); fit.disconnect(); offs.forEach((f) => f()); claims.forEach(releaseClaim); for (const w of watched) empire.unwatch(w); stage.dispose(); },
  };
}
