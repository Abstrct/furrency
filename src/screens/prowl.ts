/* Prowl: your pack against a real chief's den. Their kin are read from the chain (their totems and
 * any pack at home); yours are your pack. POUNCE signs MsgStructAttack; the snatch howl
 * (MsgPlanetRaidComplete) is sung by the howl engine once their king no longer guards the den.
 * Always on screen: what wins (fell their king, then snatch), what this blow will likely do, and what
 * every blow did, as the chain tells it. A wise blow is picked for you until you pick. */
import { h, clear, toast, keepFocus, stable } from '../core/dom';
import { leader } from '../core/leader';
import { requestRetreat, submittingClaim } from '../ui/retreat';
import { atDen, clearSky, orderContext, readyToLeave, riskAtHome, pulseGap, pile, snatchThreats } from '../game/raid-brief';
import { raidOrders, raidStage, raidWaitLabel, raidWaitText } from '../game/raid-orders';
import { briefing, choicePanel, settingsNote, soloTip } from './prowl-brief';
import { defenseResult, privatePack, raidCard, raidPortrait, recordBlock, recordWatch, starRibbon, type GuardMark, type ProwlResult } from './raid-ending';
import { kinName } from '../game/kin-bonds';
import { contact, volley } from '../game/volley';
import type { Ctx, Screen } from './types';
import { mountStage } from '../art/stage';
import { ProwlScene, type Fighter } from '../scenes/prowl';
import './prowl.css';
import { kinIcon } from '../ui/portrait';
import { glyph, type GlyphName } from '../ui/glyphs';
import { empire, touchedIds, type OwnedStruct, type PlayerState } from '../game/empire';
import { act, actionBlock } from '../game/actions';
import { wallet } from '../wallet/wallet';
import { txq, type TxJob } from '../wallet/queue';
import { live, type LiveTx } from '../chain/live';
import { liveEnding, packPosition, recentEnding } from '../game/raid-result';
import { onBookChange } from '../game/book';
import { rememberTrip } from '../game/encounters';
import { currentRaid, denRisk, fleetUnknown, raidReadiness, raidCaution, scoutStamp, tacticalChoices } from '../game/tactics';
import { scoutPath } from '../game/scout-path';
import { howlEtaWord, howlProgress } from '../pow/howl';
import { pow } from '../pow/pow';
import { claimJob, releaseClaim } from '../core/claims';
import { typeOf, type Ambit } from '../data/catalogue';
import { REALM_NAME, beastName, tag, shards } from '../lore';
import { playerName, raidersAt, realmOf } from '../realm';
import { alive, forecast, guardFor, guardsOf, inRealm, isWyrm, moves, pct, reach, readBlow, tellBlow, wardKeeper, wisest, wyrmOf, type Blow, type Forecast, type Move } from '../game/war';
import { audio } from '../core/audio';

/** Damage ranges are conditional on connecting. Show remaining health
 * only for a certain, nonlethal hit, including when a guard intercepts. */
function remaining(fc:Forecast) {
  return fc.land===1 && !fc.fell && fc.dmg.min>0 && fc.dmg.min===fc.dmg.max
    ? fc.hitsOn.health-fc.dmg.max : null;
}

type AutoPlan =
  | {kind:'stop';why:string}
  | {kind:'read';ours:boolean;theirs:boolean}
  | {kind:'busy'}
  | {kind:'guard';a:OwnedStruct;t:OwnedStruct;cost:number}
  | {kind:'hit';a:OwnedStruct;t:OwnedStruct;cost:number;forecast:Forecast};

function autoRiskAllowed(a:OwnedStruct,f:Forecast) {
  return isWyrm(a) ? f.lost===0 : f.lost<.5;
}

export function prowl(ctx: Ctx): Screen {
  const path = scoutPath(ctx.param);
  const canvas = h('canvas', { class: 'stage' }) as HTMLCanvasElement;
  const warbarEl = h('div', { class: 'warbar', role: 'status' });
  const strikeEl = h('section', { class: 'strike', 'aria-label': 'Pounce' });
  const report=h('p',{class:'sr',role:'status','aria-atomic':'true'});
  const frayList = h('ol');
  const fray = h('section', { class: 'panel dark fray', 'aria-label': 'Blows', hidden: true }, h('h2', { style: { fontSize: '22px', color: 'var(--yellow)' } }, 'BLOWS'), frayList);
  // No target yet. Give the player a way into a real hunt or a safe practice matchup.
  const welcome = h('section', { class: 'prowl-start', hidden: true });
  const el = h('div', { class: 'screen prowl-view' }, canvas, warbarEl, strikeEl, fray, welcome, report);
  const tactics = h('dialog', { class: 'tactic-sheet', 'aria-label': 'Compare moves' });
  const map=briefing(), choice=choicePanel(()=>{
    if(left)return;
    note='REPORT CHANGED · REVIEW AGAIN';
    laterOnTrip(()=>{if(note==='REPORT CHANGED · REVIEW AGAIN'){note='';paint();}},5200);
    queueMicrotask(paint);
  });
  el.append(tactics,map.el,choice.el);
  let arena=false, revision=0, raidFloor=0, openedAtBlock=0, tacticalSnapshot='';
  const timers=new Set<number>();
  function laterOnTrip(callback:()=>void,ms:number) {
    const trip=revision;
    const timer=window.setTimeout(()=>{timers.delete(timer);if(!left && trip===revision)callback();},ms);
    timers.add(timer);
  }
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
          'Find a Den with shards. If the king is away, skip the fight. Hold the sky while your pack howls to snatch the loot.'),
        h('div', { class: 'row center' },
          h('a', { class: 'cbtn yellow', href: path.link('practice') }, glyph('pounce', 20), 'PRACTICE RAID'),
          h('a', { class: 'cbtn cyan', href: path.link('hunt') }, glyph('hunt', 20), path.target ? 'REPORT' : 'FIND PREY')),
        path.village ? h('a', { class: 'prowl-join', href: '#/lantern' }, glyph('back', 18), 'VILLAGE') :
        mode === 'guest' ? h('button', { class: 'prowl-join', type: 'button', onclick: () => ctx.pact() }, 'JOIN TO LEAD A PACK', glyph('go', 18)) :
          h('a', { class: 'prowl-join', href: '#/den' }, 'VIEW YOUR DEN', glyph('go', 18))));
  }

  const scene = new ProwlScene();
  let stage:ReturnType<typeof mountStage>|undefined;
  scene.onPick = (id, side) => { if (side === 'ours') chooseStriker(id); else chooseMark(id); audio.click(); };

  let targetPid = path.target;
  let atk: string | null = null, mark: string | null = null, chose = false;
  let fightOn = false, fightNote = '', note = '', autoBusy = false, unheard: string | null = null;
  let armedSnapshot='',autoScope='';
  let lastAutoBeat=0, lastAutoAt=0, autoPlan:AutoPlan|undefined;
  let autoRead:{height:number;started:number;asked:boolean}|undefined;
  const changes=new Map<string,{at:number;height:number}>();
  const witnessedFalls=new Set<string>();
  let missedFeed=false;
  let guarding = false, armed: { key: string; until: number } | null = null;
  let posted:{king:string;id:string}|undefined, autoGuard:string|undefined, replaced=false;
  const watched = new Set<string>();
  const fallen = new Set<string>();
  const toldKeys = new Set<string>();
  const told: { blow: Blow; ours: boolean }[] = [];
  const blocks:GuardMark[]=[];
  const offs: (() => unknown)[] = [];
  const claims = new Map<string,()=>void>();
  let left = false;
  let rechecking = false;
  let checkedTrip = '', ending: ProwlResult | null = null;
  let visit:{floor:number;leftAt?:number}|undefined;
  let watchingDen=false;
  let portrait:ReturnType<typeof raidPortrait>|undefined;
  let privateOwner:string|undefined;
  const ownName=(player:string,id:string,type:number)=>privatePack(player)?kinName(player,id,type):beastName(type);

  const me = () => empire.commander;
  const foe = (): PlayerState | null => (targetPid ? empire.players.get(targetPid) ?? null : null);
  const age = (f: PlayerState) => scoutStamp({ offline: navigator.onLine === false,
    lost: live.state === 'down', readAt: f.readAt, now: Date.now(), maxAge: 300_000 });
  async function recheck() {
    if (rechecking) return;
    rechecking = true; note=''; paint();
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
      if (left || me()?.playerId!==p.playerId || p.fleet?.status==='away') return;
      if (r.length && !targetPid) { targetPid = r[0].owner; paint(); return; }
    }
    if (targetPid && !watched.has(targetPid) && !wallet.byPlayer(targetPid)) { watched.add(targetPid); empire.watch(targetPid); }
  }

  const ourKin = (p: PlayerState | null) => (p ? [...p.structs.values()].filter((s) => alive(s) && s.type!.category === 'fleet') : []);
  const abroad = () => atDen(me(),foe());
  const defending = () => atDen(foe(),me()) && me()?.fleet?.status!=='away';
  const identityOf=(p:PlayerState|null,f:PlayerState|null)=>p && f?.planetId ?
    [p.playerId,p.account,p.fleetId,p.planetId,f.playerId,f.planetId,f.fleetId].join('/'):'';
  const scope=(p:PlayerState,f:PlayerState)=>[identityOf(p,f),p.fleet?.locationId,p.fleet?.commandStruct,
    f.fleet?.locationId,f.fleet?.commandStruct,location.hash].join('/');
  function theirKin(f: PlayerState | null) {
    if (!f) return [];
    if (defending()) return [...f.structs.values()].filter((s) => alive(s) && s.type!.category === 'fleet');
    const home = f.fleet?.status !== 'away';
    return [...f.structs.values()].filter((s) => alive(s) && (s.type!.category === 'planet' || home));
  }
  const inFight = () => abroad() || defending();
  const wardOpen = () => clearSky(me(),foe());
  // A late pack read can resurrect the fallen king for a beat. It is
  // neither a fresh target nor evidence that a claim is ready.
  const returningKing=(f:PlayerState)=>{
    const king=wardKeeper(f);
    return !!king && witnessedFalls.has(king.id);
  };
  const claimView=(f:PlayerState)=>abroad() && (!wardKeeper(f) || returningKing(f));
  const device=()=>({unlocked:wallet.unlocked,leader:leader.isLeader,paused:txq.paused});
  const orders=(p:PlayerState)=>raidOrders(txq.jobs,p,foe());
  let syncing='';
  // A live blow can precede its receipt. The post-animation read may then
  // be too early to clear the order. Refresh only while that same receipt
  // still blocks this trip. Never retry a move or advance on a timer.
  function catchUp(job:TxJob) {
    if(raidStage(job)!=='update' || syncing===job.id) return;
    syncing=job.id;
    for(const delay of [1800,5200]) laterOnTrip(()=>{
      const p=me(),f=foe();
      if(!p || ending || rechecking || navigator.onLine===false || syncing!==job.id) return;
      const held=orders(p);
      if(held.blocking?.id!==job.id || raidStage(held.blocking)!=='update') return;
      void empire.refresh(p.playerId);
      if(f && held.attack===held.blocking) void empire.refresh(f.playerId);
    },delay);
  }
  const waiting=(p:PlayerState)=>!!(orders(p).blocking || submittingClaim(p) || guarding || unheard);
  const expected=()=>{const p=me(),f=foe();return p&&f?orderContext(p,f):'';};
  const snatch = (p: PlayerState, f: PlayerState) => pow.active.find(t => t.kind === 'raid' &&
    t.playerId === p.playerId && t.objectId === p.fleetId && t.planetId === f.planetId);
  let keepFighting = false, autoFinished=false;
  const allMoves = (): Move[] => moves(ourKin(me()), theirKin(foe()), me(), foe());
  // A free hit on a worker can outscore every route to a well-defended
  // king. Limit advice and Auto *before* ranking. Both the intended mark
  // and the predicted recipient must belong to this king's live defense.
  // A deliberate manual pick still has access to the whole board.
  function objective(f:PlayerState|null) {
    const king=wyrmOf(f);
    if(!f || !king || !isWyrm(king) || !king.online || !theirKin(f).includes(king))return;
    const guards=guardsOf(king,f).filter(g=>g.type?.category==='fleet');
    const valid=(target:OwnedStruct)=>target===king || guards.includes(target);
    return {king,valid};
  }
  function onRoute(list:Move[]) {
    const p=me(),f=foe(),route=objective(f);
    if(witnessedFalls.size)list=list.filter(m=>![m.a,m.t,m.f.hitsOn].some(s=>witnessedFalls.has(s.id)));
    if(route)return list.filter(m=>route.valid(m.t) && route.valid(m.f.hitsOn) && m.f.dmg.max>0);
    if(p && f && keepFighting && wardOpen()) {
      const danger=snatchThreats(p,f);
      return list.filter(m=>danger.includes(m.t) && m.f.hitsOn.type?.category==='fleet' && m.f.dmg.max>0);
    }
    return [];
  }
  function suggestion(path:Move[]) {
    const safe=path.filter(m=>m.f.lost===0);
    // A weak guard in another zone can outscore the king or the one
    // guard who actually intercepts. Prefer a free hit on that path.
    const front=path.find(m=>isWyrm(m.t))?.f.hitsOn;
    return safe.find(m=>isWyrm(m.t) && m.f.fellMark>=.995) ||
      safe.find(m=>m.f.hitsOn===front && !m.f.backMax) ||
      safe.find(m=>!m.f.backMax) || wisest(safe) || wisest(path);
  }

  function settle(list: Move[]) {
    const p = me(), f = foe();
    const a = p?.structs.get(atk || ''), t = f?.structs.get(mark || '');
    if (atk && (!a || !alive(a) || !a.online || a.health<=0)) { atk = null; chose = false; }
    if (mark && (!t || !alive(t) || !theirKin(f).some((s) => s.id === mark))) { mark = null; chose = false; }
    if (!chose || !atk || !mark) {
      const best = suggestion(onRoute(list));
      if (best) { atk = best.a.id; mark = best.t.id; return; }
      const ow=wyrmOf(p), tw=objective(f)?.king;
      // Outside their zone, show the leap to the king rather than a
      // pounce on an unrelated local target. Leaps are always manual.
      const leaper=tw && ourKin(p).find(s=>{
        const next=reach(s,tw);
        return s.online && next.soar && !next.weapon;
      });
      atk=leaper?.id || (ow && alive(ow)?ow.id:null);
      mark=tw?.id || null;
    }
  }
  function chooseMark(id: string) {
    if(watchingDen || fightOn || choice.el.open) return;
    armed=null;
    const list = allMoves().filter((m) => m.t.id === id);
    if (atk && !list.some((m) => m.a.id === atk)) { if (list[0]) atk = list[0].a.id; }
    else if (!atk && list[0]) atk = list[0].a.id;
    mark = id; chose = true; note = fightNote = ''; paint();
  }
  function chooseStriker(id: string) {
    if(watchingDen || fightOn || choice.el.open) return;
    armed=null;
    atk = id; chose = true; note = fightNote = '';
    const p = me(), f = foe(), a = p?.structs.get(id), t = f?.structs.get(mark || '');
    if (a && (!t || !reach(a, t).weapon)) {
      const best=suggestion(onRoute(allMoves().filter(m=>m.a.id===id)));
      if(best)mark=best.t.id;
    }
    paint();
  }

  function compare() {
    if (left || fightOn || ending || pendingStrike()) return;
    tacticalSnapshot=expected();
    const choices=tacticalChoices(onRoute(allMoves()));
    const p = me(), f = foe();
    if (!p || !f) return;
    const picked = (m: Move) => m.a.id === atk && m.t.id === mark;
    const select = (m: Move) => {
      tactics.close();
      if (left || fightOn || ending || pendingStrike() || p.playerId !== me()?.playerId || f.playerId !== foe()?.playerId) return;
      if(tacticalSnapshot!==expected()) return;
      const legal = allMoves().some(x => x.a.id === m.a.id && x.t.id === m.t.id);
      if (!legal) { toast('PAIR CHANGED · CHECK TACTICS', 'warn'); return; }
      atk = m.a.id; mark = m.t.id; chose = true; note = fightNote = ''; armed = null; paint();
    };
    const fighter = (unit: OwnedStruct, enemy: boolean) => {
      const species=beastName(unit.typeId);
      const name=enemy?species:ownName(p.playerId,unit.id,unit.typeId);
      return h('span', { class: 'tactic-kin' },
        kinIcon(unit.typeId,44,{ still:true,crown:isWyrm(unit),enemy }), h('span',null,
          h('b',null,name),name!==species && h('small',null,species),
          h('small',null,inRealm(unit.ambit),' · ',unit.health,' HP')));
    };
    const openRoute=!inFight() && readyToLeave(p,f)==='open';
    const route = openRoute?'OPEN SKY':!choices.length ? 'KING RANGE' : choices.some(m => m.goal) ? 'KING & GUARDS' : 'IN REACH';
    const a=p.structs.get(atk || ''), king=objective(f)?.king;
    const jump=a && king && !choices.length?reach(a,king).soar:undefined;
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
        h('span', null, choices.length ? 'Short on Pulse? Queue a hit. Your pack gains 1 per beat. A hit or miss resets Pulse.' : cost)),
      h('div', { class: 'tactic-options' }, ...choices.map(m => {
        const { dmg, guard, arm, lost, fell, backMax } = m.f;
        const left=remaining(m.f);
        return h('button', { type: 'button', class: 'tactic-choice', 'aria-pressed': String(picked(m)), onclick: () => select(m) },
          h('span', { class: 'tactic-match' }, fighter(m.a, false), glyph('go', 18), fighter(m.t, true)),
          guard ? h('span', { class: 'tactic-block' }, glyph('guard', 15), beastName(guard.typeId), ' TAKES THE HIT · ', guard.health, ' HP') :
            !backMax ? h('span', { class: 'tactic-block safe' }, glyph('pounce', 15), 'NO COUNTER') : null,
          h('span', { class: 'tactic-stats' }, metric('DAMAGE', dmg.min === dmg.max ? dmg.max : dmg.min + '–' + dmg.max),
            left===null ? metric('KO',pct(fell)) : metric('HP LEFT',left),
            metric('BACK', backMax), metric('RISK', pct(lost)), metric('PULSE', arm.charge)),
          h('span',{class:'tactic-gap'},pulseGap(arm.charge,empire.charge(p))));
      })),
      choices.length ? h('p', null, 'HP left and KO refer to whoever takes the hit. Back is the most damage you could take. Risk is your chance of falling.') : '',
      !inFight() ? h('p', { class: 'tactic-home' }, 'Send Pack starts the trip. ', denRisk(p)) : '',
      !inFight() ? h('div', { class: 'tactic-links' },
        h('a', { href: path.link('hunt', targetPid), class: 'tactic-practice' }, glyph('back', 15), 'SCOUT REPORT'),
        h('a', { href: path.link('practice', targetPid), class: 'tactic-practice' }, 'PRACTICE RAID', glyph('go', 15))) : '');
    tactics.showModal();
    tactics.scrollTop = 0;
  }

  /* ── deeds ── */
  const pendingStrike = () => {const p=me();return p?orders(p).attack:undefined;};
  const say = (t:string)=>{note=t;paint();};
  // Retire each per-order listener as soon as it settles. A long Auto
  // session shouldn't retain earlier reports until the player leaves.
  function track(job:TxJob, settled:(result:TxJob)=>void) {
    const id=job.id,trip=revision;
    claimJob(id);
    const off=txq.onSettled(result=>{
      if(result.id!==id)return;
      off();claims.delete(id);releaseClaim(id);
      if(!left && trip===revision)settled(result);
    });
    claims.set(id,off);
  }
  function releaseOrders() {
    claims.forEach((off,id)=>{off();releaseClaim(id);});
    claims.clear();
  }

  /** The question records only what the player saw. Take the actual
   * objects from the active report immediately before issuing an order. */
  function review(kind:string,title:string,words:string[],label:string,run:(p:PlayerState,f:PlayerState)=>void) {
    const p=me(),f=foe();
    if(left || !p || !f || ending || waiting(p) || identityOf(p,f)!==checkedTrip) return;
    if(!wallet.unlocked){ctx.pact();return;}
    note='';
    const snapshot=expected(), trip=revision, route=location.hash;
    const selected=atk, target=mark, settings=settingsNote();
    const valid=()=>{
      const current=me();
      return !!(!left && !ending && trip===revision && current && wallet.unlocked &&
        wallet.active?.playerId===current.playerId && !waiting(current) && location.hash===route &&
        expected()===snapshot && atk===selected && mark===target && (kind!=='send'||settings===settingsNote()) &&
        (kind!=='auto'||!autoUnavailable(current)));
    };
    choice.ask(kind,title,words,label,valid,()=>{ if(valid()) run(me()!,foe()!); });
  }
  function prowlOut() {
    const p=me(),f=foe();
    if(!p || !f || inFight() || identityOf(p,f)!==checkedTrip)return;
    const ready=readyToLeave(p,f);
    if(ready!=='open' && ready!=='guarded')return;
    const warning=f.ore?pile(f.ore)+' spotted. The hoard can change.':'No shards spotted here.';
    const ward=Number(f.planet?.planetAttributes?.planetaryShield);
    const danger=snatchThreats(p,f).length;
    review('send','Send pack?',[
      playerName(f)+' · '+(ready==='open'?'No king on guard. Skip the fight if the sky stays open.':'A king guards this Den. You may have to fight.'),
      (age(f)?age(f)+' · ':'')+warning+(ward>0?' Ward '+ward+' slows the snatch.':''),
      ...(danger?['Keep your king alive until the claim. '+danger+' other '+(danger===1?'fighter':'fighters')+' can reach your king.']:[]),
      [soloTip(p),riskAtHome(p.ore)].filter(Boolean).join(' '),settingsNote(),
    ],'Send pack',(fresh,rival)=>{
      if(inFight() || readyToLeave(fresh,rival)!==ready)return;
      try {
        movePack(fresh,rival.planetId);
        audio.pop();
      } catch(e){say((e as Error).message);}
    });
  }
  function movePack(p:PlayerState,destination:string) {
    const job=act.fleetMove(p,destination);
    if(destination!==p.planetId)blocks.length=0;
    note='';fightOn=false;fightNote='';armed=null;
    track(job,j=>{
      if(j.status==='success')void empire.refresh(p.playerId);
      else if(j.status==='failed' && !j.unknown)note='TRIP FAILED · CHECK AND RETRY';
      paint();
    });
    paint();
  }
  function goHome() {
    const p=me(), trip=revision;
    if(!p || !abroad() || ending || waiting(p) || identityOf(p,foe())!==checkedTrip)return;
    if(fightOn)stopAuto('TAP AUTO FIGHT TO RESTART');
    else fightNote='';
    armed=null;paint();
    void requestRetreat(p,()=>!left && !ending && revision===trip && abroad() && !orders(p).blocking?me():null,
      fresh=>{try{movePack(fresh,fresh.planetId);audio.pop();}catch(e){say((e as Error).message);}});
  }
  const guardFell=(p:PlayerState,id:string)=>witnessedFalls.has(id) || p.structs.get(id)?.destroyed;
  function nextGuard(p:PlayerState,king:OwnedStruct) {
    // An assignment can reach the queue before the pack shows it.
    // Only a real loss opens up a second order for the same king.
    if(posted?.king===king.id && !guardFell(p,posted.id))return null;
    const g=guardFor(p,king);
    return g && !witnessedFalls.has(g.id)?g:null;
  }
  function offerGuard(g:OwnedStruct,w:OwnedStruct) {
    const p=me();if(!p || fightOn)return;
    const cost=g.type?.defendChangeCharge??0;
    const friend=(u:OwnedStruct)=>{
      const name=ownName(p.playerId,u.id,u.typeId),species=beastName(u.typeId);
      return name===species?name:name+' ('+species+')';
    };
    review('guard','Guard the king?',[
      friend(g)+' will guard '+friend(w)+'. This is a live order even before you travel.',
      g.ambit===w.ambit?'The guard can take a hit meant for your king.':'They are in different zones. The guard may miss the hit.',
      cost+' Pulse · '+pulseGap(cost,empire.charge(p))+'.',
    ],'Guard king',fresh=>{
      const king=wyrmOf(fresh),guard=king && nextGuard(fresh,king);
      if(king?.id===w.id && guard?.id===g.id && king.online && alive(king))guardKing(guard,king);
    });
  }
  function guardKing(g: OwnedStruct, w: OwnedStruct) {
    const p = me(); if (!p) return;
    if (!wallet.unlocked) { say('PAW LOCKED'); return; }
    try {
      if(waiting(p) || actionBlock(p)) {say(actionBlock(p)||'WAIT FOR THE PACK');return;}
      const job = act.defend(p, g, w.id);
      guarding=true;paint();
      track(job,j => {
        guarding = false;
        if(j.status==='success') {
          posted={king:w.id,id:g.id};
          if(fightOn){replaced=!!autoGuard;autoGuard=g.id;}
        }
        if (j.status!=='success' && fightOn) stopAuto(j.unknown?'GUARD UNCONFIRMED':'GUARD DID NOT LAND');
        if (j.status==='failed' && !j.unknown) say('GUARD FAILED · CHECK AND RETRY');
        void empire.refresh(p.playerId); paint();
      });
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
    if (!p || !f || left || ending || identityOf(p,f)!==checkedTrip || !inFight() || waiting(p) ||
      !a || !t || !ourKin(p).includes(a) || !theirKin(f).includes(t)) return;
    if (!alive(a)) { say('PICK YOUR KIN'); return; }
    if (!alive(t)) { say('PICK PREY'); return; }
    if (!wallet.unlocked) { say('PAW LOCKED'); return; }
    const block = actionBlock(p); if (block) { say(block); return; }
    if (!a.online) { say('ASLEEP'); return; }
    const r = reach(a, t);
    if (!r.weapon) { if (r.soar && !fightOn) leap(a, r.soar); else say(r.why); return; }
    const fc = forecast(a, t, r.weapon, f);
    if([a,t,fc?.hitsOn].some(s=>s && witnessedFalls.has(s.id))) {
      fightNote='KIN FELL · CHECK REPORT';paint();return;
    }
    const key = `${a.id}>${t.id}`;
    if (fightOn) {
      const route=objective(f),king=wyrmOf(p);
      if(!fc || !king || !route?.valid(t) || !route.valid(fc.hitsOn) || !fc.dmg.max ||
        !autoRiskAllowed(a,fc) || fc.arm.charge>empire.charge(p) ||
        (abroad() && king.health<=2 && !(t===route.king && fc.fellMark>=.995))) {
        stopAuto('CHECK TARGET');return;
      }
    }
    if (fc && isWyrm(a) && fc.lost >= 0.995 && !fightOn && (armed?.key!==key || armed.until<Date.now() || armedSnapshot!==expected())) {
      armedSnapshot=expected();
      const attempt=armed={key,until:Date.now()+5000};
      laterOnTrip(()=>{if(armed===attempt){armed=null;paint();}},5000);
      paint();return;
    }
    armed = null; note = '';
    try {
      const job = act.attack(p, a, [t.id], r.weapon);
      unheard = job.id;
      audio.zap();
      track(job,j => {
        if (unheard === j.id) unheard = null;
        if (j.status === 'success') hear(j.events || [], j.hash || j.id, j.height, j.updatedAt);
        else if (j.status === 'failed') {
          if(fightOn)stopAuto(j.unknown?'POUNCE UNCONFIRMED':'POUNCE FAILED');
          if(!j.unknown){say('POUNCE FAILED · CHECK AND RETRY');audio.thud();}
        }else if(fightOn)stopAuto('POUNCE CANCELLED');
        paint();
      });
      // Only a deliberate mark stays selected across reports. A former
      // guard who steps away is no longer the suggested objective.
      paint();
    } catch (e) { say((e as Error).message); }
  }
  let lastPress = 0;
  function press(cancel?:TxJob) {
    const p=me(),f=foe(),now=Date.now();
    if(!p || !f || left || ending || !inFight() || identityOf(p,f)!==checkedTrip || now-lastPress<400)return;
    // Only an explicit Cancel on this exact unsent order can withdraw it.
    if(cancel) {
      if(pendingStrike()!==cancel || orders(p).blocking!==cancel || raidStage(cancel)!=='queued')return;
      lastPress=now;fightOn=false;fightNote='';
      txq.cancel(cancel.id);paint();return;
    }
    if(waiting(p) || fightOn || wardOpen() && !keepFighting)return;
    lastPress=now;fightNote='';pounce();
  }

  // A fresh report can change both faces under a held Pounce. A receipt
  // can even move Cancel into the spot where a different button was.
  let pressedOrder:string|undefined;
  function orderPress(cancel?:TxJob) {
    const key=()=>cancel?'cancel/'+cancel.id:[revision,atk,mark,expected()].join('/');
    return {
      onpointerdown:(e:PointerEvent)=>{if(e.isPrimary && !e.button)pressedOrder=key();},
      onkeydown:(e:KeyboardEvent)=>{
        if(e.key!==' ' && e.key!=='Enter')return;
        if(e.repeat)e.preventDefault();else pressedOrder=key();
      },
      onclick:(e:MouseEvent)=>{
        const held=pressedOrder;
        pressedOrder=undefined;
        if(!(e.currentTarget as HTMLElement).isConnected)return;
        if((e.detail || held) && held!==key()){
          if(held)toast('PACK CHANGED · PICK AGAIN','warn',2400);
          return;
        }
        press(cancel);
      },
    };
  }

  // Keep Stop on the persistent panel across Pulse and receipt updates.
  // Pause new decisions while pressed. A drag off the button cancels it.
  let stopping:{id:number;box:DOMRect}|undefined;
  const autoControl={
    'data-key':'auto',onclick:toggleAuto,
    onpointerdown:(e:PointerEvent)=>{
      if(!fightOn || !e.isPrimary || e.button)return;
      strikeEl.setPointerCapture(e.pointerId);
      stopping={id:e.pointerId,box:(e.currentTarget as HTMLElement).getBoundingClientRect()};
    },
    // Some phones synthesize a second click at the same coordinates after
    // pointerup. Stop may already have given that spot back to Pounce.
    ontouchstart:(e:TouchEvent)=>{if(stopping && e.cancelable)e.preventDefault();},
    onkeydown:(e:KeyboardEvent)=>{
      if(e.key!==' ' && e.key!=='Enter')return;
      if(e.repeat)e.preventDefault();
      // Space normally waits for keyup, which can miss the next beat.
      else if(fightOn && e.key===' '){e.preventDefault();toggleAuto();}
    },
  };
  strikeEl.addEventListener('pointerdown',()=>{pressedOrder=undefined;},true);
  strikeEl.addEventListener('lostpointercapture',e=>{
    if(stopping?.id===e.pointerId)stopping=undefined;
  });
  strikeEl.addEventListener('pointerup',e=>{
    if(stopping?.id!==e.pointerId)return;
    const {box}=stopping;
    stopping=undefined;
    if(fightOn && e.clientX>=box.left && e.clientX<=box.right &&
       e.clientY>=box.top && e.clientY<=box.bottom)toggleAuto();
  });

  // A beat is a chance to act, never proof that the reports have caught up.
  // Remember which packs the feed actually touched, including a change
  // of guard between two Pounces. Empire already re-reads those players.
  function observe(tx:LiveTx) {
    const p=me(),f=foe();
    if(!p || !f || ending || !inFight())return;
    for(const e of tx.events) {
      if(!['EventAttack','EventStructDefender','EventStruct','EventStructAttribute','EventFleet'].includes(e.type))continue;
      const ids=touchedIds(e.type,e.data);
      for(const side of [p,f]) {
        if(!ids.some(id=>id===side.playerId || id===side.fleetId || side.structs.has(id)))continue;
        changes.set(side.playerId,{at:tx.time || Date.now(),height:Math.max(tx.height,changes.get(side.playerId)?.height||0)});
      }
    }
  }
  function requireFreshPacks(p:PlayerState,f:PlayerState) {
    for(const side of [p,f])changes.set(side.playerId,{
      at:Date.now(),height:Math.max(live.height,changes.get(side.playerId)?.height||0),
    });
  }
  function staleRead(side:PlayerState) {
    const change=changes.get(side.playerId);
    const started=side.readStartedAt??side.readAt;
    // A routine full read happens at least every 30 beats. Leave headroom
    // for an in-flight read, but never automate indefinitely on old data.
    return !side.readAt || !side.readHeight || side.readSuperseded || live.height-side.readHeight>36 ||
       Date.now()-started>120_000 || side.lastAction>side.readHeight ||
       !!(change && (started<change.at || side.readAt<=change.at || side.readHeight<change.height));
  }
  function stalePack(side:PlayerState) {
    if(staleRead(side))return true;
    const fleet=side.fleet;
    if(!fleet || (fleet.owner && fleet.owner!==side.playerId) || (fleet.id && fleet.id!==side.fleetId) ||
       (fleet.status==='onStation' && fleet.locationId!==side.planetId))return true;
    // A dangling guard reference could hide an interception or counter.
    // A slow snapshot can also put a witnessed KO back on the board.
    const king=wyrmOf(side);
    if(!king || !isWyrm(king))return true;
    const missing=(id:string)=>id && !witnessedFalls.has(id) && !side.structs.get(id)?.type;
    return [fleet.space,fleet.air,fleet.land,fleet.water].some(slots=>slots?.some(missing)) ||
      [king,...guardsOf(king,side)].some(s=>s.defenders?.some(missing)) ||
      [...side.structs.values()].some(s=>alive(s) && s.type?.category==='fleet' &&
        (witnessedFalls.has(s.id) || (s.online && !(s.health>0)) ||
         (s.locationId && s.locationId!==side.fleetId)));
  }
  const feedMissing=()=>!live.receivingBlocks || navigator.onLine===false ||
    !live.lastBlockAt || Date.now()-live.lastBlockAt>45_000;
  function autoUnavailable(p:PlayerState) {
    if(!wallet.unlocked || wallet.active?.playerId!==p.playerId)return 'PAW LOCKED';
    if(!leader.isLeader)return 'OTHER TAB ACTIVE';
    if(txq.paused)return 'QUEUE PAUSED';
    if(feedMissing())return 'LINK LOST';
    return actionBlock(p);
  }
  function stopAuto(why:string) {
    if(fightOn && wardOpen()){autoFinished=true;why='';}
    fightOn=false;autoPlan=autoRead=undefined;
    fightNote=why?'AUTO STOPPED · '+why:'';
  }
  function stopReason(p:PlayerState|null,f:PlayerState|null) {
    if(!p || !f || autoScope!==scope(p,f) || !inFight())return 'PACK CHANGED';
    return autoUnavailable(p);
  }
  function planAuto(p:PlayerState,f:PlayerState,list:Move[]):AutoPlan {
    // Calls and Wakes spend this Paw's Pulse. A Nap is immediate, but can
    // still put our king, guard or next striker to sleep before the hit.
    let spent=false;
    for(const j of txq.jobs) {
      if(j.account!==p.account)continue;
      if(j.lane!=='action' && !(j.playerId===p.playerId && j.msgs.some(m=>
        m.typeUrl.endsWith('MsgStructDeactivate') && p.structs.get(String(m.value.structId))?.type?.category==='fleet')))continue;
      if(j.unknown)return {kind:'stop',why:'ORDER UNCONFIRMED'};
      if(j.status==='queued'||j.status==='waiting'||j.status==='signing'||j.status==='pending') {
        autoRead=undefined;
        return {kind:'busy'};
      }
      if(j.status==='success' && j.playerId===p.playerId &&
         ((j.height||0)>p.readHeight || j.updatedAt>(p.readStartedAt??p.readAt)))spent=true;
    }
    if(p.fleet && !p.fleet.commandStruct)return {kind:'stop',why:'CHECK KING · USE TACTICS'};
    const king=wyrmOf(p),cover=king && guardsOf(king,p)[0];
    // A Guard receipt often beats its assignment into the report. Until
    // that guard appears or falls, don't attack or pay for another one.
    const missingCover=!!autoGuard && !cover && !guardFell(p,autoGuard);
    const ours=spent || missingCover || stalePack(p),theirs=stalePack(f);
    if(ours || theirs || rechecking) {
      autoRead??={height:live.height,started:Date.now(),asked:false};
      return live.height-autoRead.height>=8 || Date.now()-autoRead.started>=20_000 ?
        {kind:'stop',why:missingCover?'CHECK COVER':'CHECK REPORT'}:{kind:'read',ours,theirs};
    }
    autoRead=undefined;
    const route=objective(f);
    if(!king || !alive(king) || !king.online)return {kind:'stop',why:'CHECK KING'};
    if(!route || !list.length) {
      const leap=route && reach(king,route.king).soar;
      return {kind:'stop',why:leap?'LEAP TO '+inRealm(leap):'CHECK TACTICS'};
    }
    const safe=list.filter(m=>autoRiskAllowed(m.a,m.f));
    if(!safe.length)return {kind:'stop',why:'CHECK COUNTERS'};
    const low=abroad() && king.health<=2;
    const m=suggestion(low?safe.filter(x=>x.t===route.king && x.f.fellMark>=.995):safe);
    if(!m)return {kind:'stop',why:low?'KING LOW · CHECK RETREAT':'CHECK TACTICS'};
    // A guard is a live order too. Never spend it on a blocked attack,
    // or queue it behind a Pulse shortfall and an obsolete forecast.
    // A standing guard may come into view during the first refresh.
    autoGuard=cover?.id ?? autoGuard;
    const guard=nextGuard(p,king);
    if(guard && replaced)return {kind:'stop',why:'CHECK COVER'};
    // On defense a clean knockout ends the threat now. On a raid, the
    // snatch still needs protection, so keep a same-zone shield first.
    const finish=m.t===route.king && m.f.fellMark===1 && !m.f.backMax && empire.charge(p)>=m.f.arm.charge;
    if(guard && !(finish && (defending() || guard.ambit!==king.ambit)))
      return {kind:'guard',a:guard,t:king,cost:guard.type!.defendChangeCharge};
    return {kind:'hit',a:m.a,t:m.t,cost:m.f.arm.charge,forecast:m.f};
  }
  function toggleAuto() {
    if(fightOn){
      stopAuto('');
      const p=me();
      fightNote=p && waiting(p)?'Auto stopped · current order stays in line':'Auto stopped · you’re in control';
      paint();return;
    }
    if(!inFight() || watchingDen || wardOpen())return;
    const current=me();
    if(!current)return;
    const why=autoUnavailable(current);
    if(why && wallet.unlocked){stopAuto(why);paint();return;}
    review('auto','Auto fight?',[
      'Auto may post a guard and replace a fallen guard once. It only pounces on their king or guards. Howl handles claims separately.',
      'No predicted fall for your king. Other Kin may risk a fall below 50%. Rivals can still strike.',
      'Auto stays on under the map. It stops if you disconnect, leave Prowl, review a retreat or tap Stop Auto. Queued moves stay in line.',
    ],'Start Auto',(p,f)=>{
      if(!inFight() || wardOpen() || autoUnavailable(p))return;
      autoScope=scope(p,f);lastAutoBeat=live.height;lastAutoAt=live.lastBlockAt;autoRead=undefined;
      const king=wyrmOf(p);
      autoGuard=king ? guardsOf(king,p)[0]?.id ?? (posted?.king===king.id?posted.id:undefined) : undefined;
      replaced=false;
      fightOn=true;armed=null;chose=false;fightNote='';paint();
    });
  }

  function fightTick(height:number) {
    if(!fightOn || autoBusy || left || ending || height!==live.height || height<=lastAutoBeat)return;
    const p=me(),f=foe();
    const reason=stopReason(p,f);
    if(!p || !f || reason){stopAuto(reason || 'CHECK PACK');return;}
    // The feed updates lastBlockAt before dispatch. A suspended phone can
    // miss the disconnect callback entirely, so keep our own prior beat.
    const now=Date.now(),silent=now-lastAutoAt>45_000;
    if(silent || height>lastAutoBeat+1)requireFreshPacks(p,f);
    if(silent){stopAuto('LINK LOST');return;}
    lastAutoBeat=height;lastAutoAt=now;
    if(wardOpen()){stopAuto('');return;}
    if(waiting(p) || stopping && strikeEl.hasPointerCapture(stopping.id))return;
    const plan=planAuto(p,f,onRoute(allMoves()));
    if(plan.kind==='stop'){stopAuto(plan.why);return;}
    if(plan.kind==='busy')return;
    if(plan.kind==='read'){
      if(autoRead && !autoRead.asked && !rechecking && height>autoRead.height+1) {
        // A fallback read is a nudge, not a second lock. A newer report
        // can arrive through the feed before this request returns. Never
        // dirty a fresh pack. Give a scheduled follow-up two more beats
        // before making one last request in case that follow-up failed.
        if((plan.ours && p.readSuperseded || plan.theirs && f.readSuperseded) && height<=autoRead.height+3)return;
        autoRead.asked=true;
        if(plan.ours)void empire.refresh(p.playerId);
        if(plan.theirs)void empire.refresh(f.playerId);
      }
      return;
    }
    if(empire.charge(p)<plan.cost)return;
    autoBusy=true;
    try {
      note='';
      if(plan.kind==='guard')guardKing(plan.a,plan.t);
      else {atk=plan.a.id;mark=plan.t.id;pounce();chose=false;}
      if(note && !waiting(p))stopAuto('CHECK ORDER');
    }finally{autoBusy=false;}
  }

  /* ── the chain's word on every blow ── */
  function ownerOf(structId: string): string | undefined { for (const pl of empire.players.values()) if (pl.structs.has(structId)) return pl.playerId; return undefined; }
  const who = (id: string, typeId: number, ownerId?: string) => {
    const o = ownerId || ownerOf(id);
    const mine = !!me() && o === me()!.playerId;
    // a fight between two others: say whose, by name, not "THEIR → THEIR"
    const op = o ? empire.players.get(o) : undefined;
    const side = mine ? 'YOUR' : op ? `${playerName(op)}'S` : o ? `CHIEF ${o.split('-')[1] || o}'S` : 'THEIR';
    const type=typeId || empire.ownerOf(id)?.structs.get(id)?.typeId || 0;
    return side+' '+(mine && o ? ownName(o,id,type) : beastName(type));
  };
  function applyBlow(bw: Blow, height?: number) {
    const find = (id: string) => { for (const pl of empire.players.values()) { const st = pl.structs.get(id); if (st) return st; } return null; };
    const set = (id: string | undefined, hp: number | undefined, felled: boolean) => { const st = id ? find(id) : null; if (!st) return; if (hp != null && Number.isFinite(hp)) st.health = hp; if (felled) { st.health = 0; st.destroyed = true; } };
    for (const sh of bw.shots) { set(sh.targetId, sh.targetHpAfter, sh.targetFelled); if (sh.blockerId) set(sh.blockerId, sh.blockerHpAfter, sh.blockerFelled); }
    set(bw.attackerId, bw.attackerHpAfter, bw.attackerFelled);
    const owner = bw.attackerOwner ? empire.players.get(bw.attackerOwner) : null;
    if (owner && height && height > owner.lastAction) owner.lastAction = height;
  }
  function hear(events: { type: string; data: unknown }[], key: string, height?: number, heard=Date.now()) {
    events.forEach((e, i) => {
      if (e.type !== 'EventAttack') return;
      const bw = readBlow(e.data, `${key}:${i}`, (id) => typeOf(id));
      if (!bw) return;
      const sig = `${height || key}:${bw.attackerId}>${bw.shots.map((s) => `${s.targetId}:${s.targetHpAfter}:${s.evaded}:${s.damage}`).join(',')}:${bw.attackerHpAfter}`;
      if (toldKeys.has(sig)) return;
      const p = me(), f = foe();
      if(!p || !f || ending || !inFight())return;
      const attacker=bw.attackerOwner || ownerOf(bw.attackerId);
      const other=attacker===p.playerId?f.playerId:attacker===f.playerId?p.playerId:null;
      if(!other || !bw.shots.some(s=>(s.targetOwner || ownerOf(s.targetId))===other))return;
      toldKeys.add(sig);
      if(bw.attackerFelled)witnessedFalls.add(bw.attackerId);
      for(const shot of bw.shots) {
        if(shot.targetFelled)witnessedFalls.add(shot.targetId);
        if(shot.blockerFelled && shot.blockerId)witnessedFalls.add(shot.blockerId);
      }
      applyBlow(bw, height);
      const ours = attacker===p.playerId;
      if(height && abroad() && !ours && live.state==='live')recordBlock(blocks,bw,height,p,f,Math.max(openedAtBlock,raidFloor));
      told.unshift({ blow: bw, ours });
      if (told.length > 12) told.length = 12;
      const {head,bits}=tellBlow(bw,who);
      report.textContent=[head,...bits.map(bit=>bit.text)].join(' · ');
      show(bw,height,heard);
    });
    paintFray(); paint();
  }
  /** The blow as the chain told it, in its order: every shot of the volley with its counters, burst
   * and answer, the recoil and spire, and only then the attacker's fall. */
  function show(bw:Blow,height:number|undefined,heard:number) {
    if(!bw.shots.length)return;
    const beats=volley(bw);
    scene.volley(beats);
    for(const hit of beats.strikes) {
      if(hit.kind==='hit' || hit.kind==='guard') laterOnTrip(()=>{
        audio.pow();stage?.shake(hit.damage>=2 ? 14 : 8);
      },hit.at+contact);
    }
    const p=me(),f=foe(),king=wyrmOf(f)?.id;
    for(const fall of beats.falls) {
      laterOnTrip(()=>{
        if(fallen.has(fall.id))return;
        fallen.add(fall.id);audio.thud();stage?.shake(18);
      },fall.at);
      if(fall.id===king)laterOnTrip(()=>audio.howl(.12),fall.at+420);
    }
    // A report started after this blow already includes it. Don't force
    // both packs through a second read just because the animation ended.
    laterOnTrip(()=>{
      for(const side of [p,f]) {
        const now=side && empire.players.get(side.playerId);
        if(!now || now.readSuperseded)continue;
        if(!now.readStartedAt || now.readStartedAt<heard || now.readHeight<(height||0))void empire.refresh(now.playerId);
      }
    },beats.duration);
  }
  function finish(events: readonly { type: string; data?: unknown }[], height: number, source?:TxJob) {
    const p = me(), f = foe();
    if (left || !p || !f || ending || !height || !checkedTrip || identityOf(p,f)!==checkedTrip ||
      wallet.active?.playerId!==p.playerId) return;
    // Our queue proves our own trips. The other Chief's snatch or retreat
    // comes through the live feed, never through our transaction callbacks.
    const defendingHere=defending() || visit?.leftAt===height &&
      f.fleet?.status==='onStation' && f.fleet.locationId===f.planetId;
    if(defendingHere && source)return;
    const result=defendingHere && visit ? defenseResult(events,height,p,f,visit.floor) :
      liveEnding(events,height,p,f,txq.jobs,source?raidFloor:Math.max(raidFloor,openedAtBlock),source);
    if (!result) return;
    ending=result;raidFloor=result.height;
    // The alarms listener already records incoming visits.
    if(!('shards' in result))rememberTrip(p.playerId,f.playerId,result);
    fightOn=false;fightNote='';note='';armed=null;choice.close();
    paint();
  }
  const offTx = live.onTx(tx => {
    observe(tx);
    if (tx.events.some(e => e.type === 'EventAttack')) hear(tx.events, tx.hash || String(tx.height), tx.height, tx.time);
    if (tx.events.some(e => e.type === 'EventOreTheft' || e.type === 'EventRaid')) finish(tx.events, tx.height);
  });
  offs.push(txq.onSettled(j => {
    if (j.status === 'success' && j.height && j.playerId === me()?.playerId && j.msgs.some(m => /Msg(PlanetRaidComplete|FleetMove|StructAttack)$/.test(m.typeUrl))) finish(j.events || [], j.height,j);
  }));

  /* ── painting ── */
  function fighters(list: OwnedStruct[], owner: PlayerState | null, theirs: boolean, a?: OwnedStruct): Fighter[] {
    const king = wyrmOf(owner)?.id;
    return list.filter(s=>!witnessedFalls.has(s.id)).map((s) => ({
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
    else if (ending && 'shards' in ending) {
      tone = ending.kind==='held'?'var(--green)':ending.kind==='withdrew'?'var(--cyan)':'var(--orange)';
      line = ending.kind==='held'?'DEN DEFENDED':ending.kind==='withdrew'?'PROWLERS LEFT':'SHARDS TAKEN';
    }
    else if (ending) {
      at = ending.kind === 'won' ? 4 : 0;
      tone = ending.kind === 'won' ? 'var(--green)' : ending.kind === 'retreat' ? 'var(--cyan)' : 'var(--orange)';
      line = ending.kind === 'won' ? 'RAID WON' : ending.kind === 'retreat' ? 'RETREAT CONFIRMED' : 'RAID LOST';
    }
    else if (!targetPid) { line = 'PICK PREY'; btn = ['HUNT', () => ctx.go('#/hunt'), 'cyan']; }
    else if (!f) { line = 'SNIFFING…'; btn = [rechecking ? 'CHECKING…' : 'RETRY', recheck, 'cyan']; }
    else if (watchingDen) { tone='var(--orange)'; line='YOUR DEN · UNDER RAID'; }
    else if (defending()) { at = 2; tone = 'var(--pink)'; line = 'PROWLERS! · FELL THEIR KING'; }
    else if (!abroad() && ready === 'elsewhere') { at = 1; tone = 'var(--orange)'; line = 'PACK AWAY'; btn = ['CURRENT RAID', () => ctx.go(currentRaid(p, path.village)), 'cyan']; }
    else if (!abroad() && (ready === 'missing' || ready === 'sleeping')) { at = 1; tone = 'var(--orange)'; line = ready === 'missing' ? 'NO KING' : 'KING NAPS'; }
    else if (!abroad() && ready === 'unknown') { at = 1; tone = 'var(--orange)'; line = 'INCOMPLETE REPORT'; btn = [rechecking ? 'CHECKING…' : 'RETRY', recheck, 'cyan']; }
    else if (!abroad()) { at = 1; line = f.ore > 0 ? `PROWL · ${shards(f.ore)}` : 'PROWL'; }
    else if (returningKing(f) || fleetUnknown(f)) { at = 3; tone = 'var(--orange)'; line = 'CHECKING KING'; btn = ['RETREAT', goHome, 'paper']; }
    else if (wardKeeper(f)) {
      at = 2; tone = 'var(--pink)';
      const rival=wardKeeper(f)!;
      const fighter=p.structs.get(atk || '');
      line = guardsOf(rival,f).some(g=>g.id===mark)?'BREAK THE GUARD':
        mark && mark!==rival.id?'SIDE TARGET':fighter && !reach(fighter,rival).weapon?'REACH THEIR KING':'POUNCE THEIR KING';
      btn = ['RETREAT', goHome, 'paper'];
    }
    else {
      const issue=claimIssue(p,f);
      at = 3; tone = issue?'var(--orange)':'var(--green)';
      line = issue?'RAID PENDING':autoFinished && !keepFighting ? 'AUTO FIGHT DONE' : snatch(p, f) ? 'HOLD THE SKY' : 'SKY OPEN';
      btn = ['RETREAT', goHome, 'paper'];
    }
    if (p && targetPid && !defending() && (!ending || ending.kind === 'won') && innerWidth >= 850 && innerHeight > 570) warbar.append(...steps.map(([w, g], i) => h('span', { class: 'chip', style: { '--c': i < at ? 'var(--green)' : i === at ? tone : 'rgba(255,248,231,.5)', color: i < at ? 'var(--green)' : i === at ? tone : 'rgba(255,248,231,.5)', background: 'var(--ink)' } }, glyph(i < at ? 'done' : g, 14, 'currentColor'), w)));
    const strike = pendingStrike();
    if(fightOn && autoPlan?.kind==='read')line='CHECKING PACKS';
    if(fightOn && autoPlan?.kind==='busy')line='PACK BUSY';
    if(fightOn && autoPlan?.kind==='guard')line='GUARD YOUR KING';
    if (!ending && strike && inFight() && ['queued', 'waiting'].includes(strike.status)) line = 'POUNCE QUEUED';
    const stamp = f && !inFight() && !ending ? age(f) : '';
    const link = targetPid && !inFight() && !ending;
    if (link && line.startsWith('PROWL')) line = stamp || 'REPORT';
    if (stamp) tone = 'var(--orange)';
    const chipStyle = { background: tone, color: 'var(--ink)', borderColor: 'var(--ink)', fontSize: '16px', fontFamily: 'var(--boom)' };
    warbar.append(p && ending && portrait?.star ? starRibbon(portrait.star,p.playerId) :
      link ? h('a', { class: 'chip prowl-return', style: chipStyle, href: path.link('hunt', targetPid),
      'aria-label': 'Back to scout report · ' + line }, glyph('back', 15), line) :
      h('span', { class: 'chip', style: chipStyle }, line));
    if (path.village) warbar.append(h('a', { class: 'prowl-village', href: '#/lantern',
      'aria-label': 'View the village without moving your pack' }, 'VILLAGE'));
    if(arena && p && f && !inFight() && !ending) {
      warbar.append(h('button',{type:'button',class:'rp-summary',onclick:()=>{arena=false;paint();}},'Preview'));
    }
    if(btn) warbar.append(h('button',{
      type:'button',disabled:!!(p && btn[1]===goHome && waiting(p)),
      class:'cbtn small '+btn[2]+(btn[1]===goHome?' rp-retreat':''),
      onclick:btn[1],
    },btn[0]));
    const w=myK;
    const g=w && alive(w) && w.online && p && !ending && !waiting(p) && at===2 && f && !fightOn?nextGuard(p,w):null;
    if(g && w) warbar.append(h('button',{type:'button',class:'cbtn small cyan rp-ward',
      title:beastName(g.typeId)+' guards the king','aria-haspopup':'dialog',onclick:()=>offerGuard(g,w)},
      glyph('guard',16),'Guard',h('span',null,beastName(g.typeId))));
  }

  function waitingPanel(strike:HTMLElement,job:TxJob,p:PlayerState,f:PlayerState) {
    const label=raidWaitLabel(job,device());
    const which=job.msgs.some(m=>m.typeUrl.endsWith('MsgStructAttack'))?'Pounce':
      job.msgs.some(m=>m.typeUrl.endsWith('MsgPlanetRaidComplete'))?'Snatch':
      job.msgs.some(m=>m.typeUrl.endsWith('MsgFleetMove'))?'Trip':
      job.msgs.some(m=>m.typeUrl.endsWith('MsgStructMove'))?'Leap':'Guard';
    const controls=h('div',{class:'raid-links'},
      h('button',{type:'button',class:'raid-check',disabled:rechecking,onclick:recheck},rechecking?'Checking…':'Check report'));
    if(!wallet.unlocked)controls.append(h('button',{type:'button',onclick:()=>ctx.pact()},'Open Paw'));
    if(which==='Pounce' && raidStage(job)==='queued' && job===pendingStrike())
      controls.append(h('button',{type:'button',class:'raid-cancel',...orderPress(job)},'Cancel Pounce'));
    if(fightOn)controls.append(h('button',{type:'button',class:'raid-auto','aria-pressed':'true',...autoControl},'Stop Auto'));
    const msg=job.msgs.length===1 && which==='Pounce' && job.playerId===p.playerId && job.account===p.account ?
      job.msgs[0].value:undefined;
    const striker=msg && p.structs.get(String(msg.operatingStructId));
    const target=msg && Array.isArray(msg.targetStructId) && msg.targetStructId.length===1 && f.structs.get(msg.targetStructId[0]);
    const charging=/^PULSE (\d+)\/(\d+)$/.exec(label);
    const need=Number(charging?.[2]), now=Number(charging?.[1]);
    const chargingUp=Number.isSafeInteger(need) && need>now;
    strike.append(h('section',{class:'raid-banner raid-status',role:'status'},
      h('strong',null,which+' · '+label),
      striker && target && h('div',{class:'raid-order-pair'},
        h('bdi',null,ownName(p.playerId,striker.id,striker.typeId)),glyph('go',16),beastName(target.typeId)),
      chargingUp && h('progress',{value:String(now),max:String(need),'aria-label':'Pulse for this order'}),
      h('span',null,chargingUp ? pulseGap(need,now)+'. Keep this tab open. Your order sends when ready.':raidWaitText(job,device())),
      fightOn ? h('small',null,'Auto is on. Stopping it keeps this order in line.') :
        fightNote && h('small',{class:'raid-stopped'},fightNote), controls));
  }

  function autoPanel(strike:HTMLElement,p:PlayerState) {
    const setup=abroad() && (!pow.settings.enabled?'Howl paused':!pow.settings.autoSubmit?'Auto claim off':'');
    const busy=autoPlan?.kind==='busy';
    const step=autoPlan && (autoPlan.kind==='hit'||autoPlan.kind==='guard')?autoPlan:null;
    const pulse=empire.charge(p),short=step && pulse<step.cost;
    const pair=step && h('div',{class:'raid-order-pair'},
      h('bdi',null,ownName(p.playerId,step.a.id,step.a.typeId)),
      glyph(step.kind==='guard'?'guard':'go',20),step.kind==='guard'?
        h('bdi',null,ownName(p.playerId,step.t.id,step.t.typeId)):beastName(step.t.typeId));
    const fc=step?.kind==='hit'?step.forecast:null;
    const risk=fc?.lost ? (fc.lost<.01?'<1%':pct(fc.lost))+' fall risk' : 'No fall expected';
    const forecastText=fc ? (fc.guard?beastName(fc.guard.typeId)+' blocks · ':
      fc.fellMark===1 && isWyrm(step?.t)?'King KO · ':fc.land<1?'Hit '+pct(fc.land)+' · ':'')+
      (fc.backMax?'Up to '+fc.backMax+' back · '+risk:'No counter expected') :
      step?.a.ambit===step?.t.ambit?'Ready to shield your king':'Different zones · guard may miss';
    strike.append(h('section',{class:'raid-banner raid-status raid-fighting'},
      h('strong',null,glyph('play',21),'Auto fight on'),
      pair,
      step && h('span',{class:'raid-forecast'+(fc?.backMax?' trade':'')},forecastText),
      h('b',{role:'status'},step?glyph('pulse',18):glyph('redo',18),busy?'Another move first':!step?'Checking both packs':
        short?pulse+'/'+step.cost+' Pulse · '+pulseGap(step.cost,pulse):
        pulse.toLocaleString()+' Pulse · '+(step.kind==='guard'?'Guard':'Hit')+' costs '+step.cost),
      short && h('progress',{value:String(pulse),max:String(step.cost),'aria-label':'Pulse for Auto'}),
      h('span',null,setup?h('button',{type:'button',class:'raid-claim-setup',onclick:ctx.howl},
        glyph('howl',17),setup+' · Howl settings'):
        (busy?'Auto checks Pulse after your move.':step?'Auto checks again next beat.':'Orders wait for fresh reports.')+
        (abroad()?' Howl handles claims separately.':' Stop Auto to take over.')),
      h('button',{type:'button',class:'cbtn yellow raid-auto','aria-pressed':'true',...autoControl},
        glyph('stop',19),'STOP AUTO')));
  }

  /** A fallen pack is not a raid receipt. Leave the result open until
   * the rival claims, retreats, or is defeated by another defender. */
  function watchDen(strike:HTMLElement,p:PlayerState) {
    const offline=live.state!=='live' || navigator.onLine===false;
    const asleep=ourKin(p).some(s=>!s.online && s.health>0);
    const calling=[...p.structs.values()].some(s=>!s.built && !s.destroyed && s.type?.category==='fleet');
    const help=asleep?'Wake a fighter in your Den.':calling?'Check the Call in your Den.':'Call new Kin in your Den.';
    const hint=offline?'Link down. Reconnect to check the raid.':fleetUnknown(p)?
      'Pack details missing. Check the report or visit your Den.':'Wait here for the result. '+help;
    strike.append(h('section',{class:'raid-banner raid-status raid-watch',role:'status'},
      h('strong',null,glyph('guard',24),asleep?'Pack asleep':'No fighters ready'),
      h('b',null,offline?'Result unknown':p.ore?pile(p.ore)+' at risk':'No loose shards reported'),
      h('span',null,hint),
      h('div',{class:'raid-links'},
        h('button',{type:'button',class:'raid-check',disabled:rechecking,onclick:recheck},rechecking?'Checking…':'Check report'),
        h('a',{class:'cbtn yellow',href:'#/den'},glyph('den',18),'MY DEN'))));
  }

  function claimIssue(p:PlayerState,f:PlayerState) {
    if(feedMissing())return 'link';
    const king=wyrmOf(p);
    if(king && (king.destroyed || witnessedFalls.has(king.id)))return 'fell';
    if(!king || !alive(king) || !king.online || !(king.health>0))return 'king';
    if(!wardOpen())return 'guard';
    if(staleRead(p) || staleRead(f))return 'report';
    return '';
  }

  function snatchClock(task:ReturnType<typeof snatch>,issue:ReturnType<typeof claimIssue>) {
    if(!task || task.waits || task.refusedAt!=null || (task.status!=='idle' && task.status!=='hashing') ||
      !wallet.unlocked || !leader.isLeader || txq.paused || !pow.settings.enabled || !pow.settings.autoSubmit ||
      issue) return null;
    return howlProgress(task);
  }

  function holdSky(p:PlayerState,f:PlayerState,strike:HTMLElement) {
    const task=snatch(p,f);
    const issue=claimIssue(p,f);
    const submitting=submittingClaim(p);
    const queued=f.planet?.Planet.locationListStart && f.planet.Planet.locationListStart!==p.fleetId;
    const action=(name:string,fn:()=>void,focus=false)=>h('button',{type:'button',class:focus?'raid-next':'',onclick:fn},name);
    const tools=h('div',{class:'raid-links'},action(rechecking?'Checking…':'Check report',recheck,!!issue && !submitting));
    const progress=submitting?null:snatchClock(task,issue);
    let label='Checking the sky',hint='Keep the working tab open. Wait for confirmation before counting any loot.';
    if(issue==='link'){label='Waiting for link';hint='Keep this tab open. Reconnect to check the claim and your pack.';}
    else if(submitting) {label='Claiming…';hint='Wait for the receipt. Your pack stays here until the claim settles.';}
    else if(issue==='fell'){label='Your king fell';hint='Wait for the raid result. The last snatch estimate no longer applies.';}
    else if(issue==='king'){label='Checking your king';hint='Your king isn’t ready. Check the report for the raid result.';}
    else if(issue==='guard')hint='Their king’s status is unclear. Check the report before choosing a target.';
    else if(issue==='report'){label='Updating packs';hint='Waiting for the latest reports before showing the snatch estimate.';}
    else if(!wallet.unlocked){label='Paw locked';hint='Unlock your Paw to finish the raid.';tools.append(action('Open Paw',()=>ctx.pact(),true));}
    else if(!leader.isLeader){label='Another tab';hint='A different tab is working. Keep that tab open until the result arrives.';}
    else if(txq.paused){label='Queue paused';hint='Resume the queue to send a finished claim.';}
    else if(!task && queued){label='In line';hint='Another pack is first. Stay here for your turn.';}
    else if(!pow.settings.enabled){label='Howl paused';hint='Turn on Howl to start the snatch. Check Auto claim there too.';}
    else if(!pow.settings.autoSubmit){label='Auto claim off';hint='Your Howl will wait. Turn on Auto claim in Howl settings to send it.';}
    else if(task?.refusedAt!=null || task?.status==='failed'){label='Claim unconfirmed';hint='Howl is checking the next beats. Keep this tab open.';}
    else if(task){
      const eta=progress===null?'':howlEtaWord(task);
      label=task.waits || (eta ? 'Snatch · '+eta : 'Waiting to snatch');
      hint='Auto claim is on. Keep this tab open. Further hits are optional.';
    }else{
      label='Waiting for Howl';
      hint='Keep this tab open. Auto claim will send the snatch when ready.';
    }
    const king=wyrmOf(p);
    const threats=issue || submitting ? [] : snatchThreats(p,f);
    if(!submitting && !issue && wallet.unlocked) {
      const setup=leader.isLeader && !txq.paused && (!pow.settings.enabled || !pow.settings.autoSubmit);
      tools.append(action('Howl settings',ctx.howl,setup));
      if(theirKin(f).length) tools.append(action(threats.length?'Fight back':'Other targets',()=>{keepFighting=true;paint();}));
    }
    strike.append(h('section',{class:'raid-banner raid-status raid-hold',role:'status'},
      h('strong',null,glyph('snatch',24),label),
      !!threats.length && king && h('b',{class:'raid-threat'},glyph('king',18),
        king.health+' HP · '+(threats.length===1?beastName(threats[0].typeId):threats.length+' rivals')+' can hit your king'),
      progress!==null && h('progress',{value:String(Math.round(progress*100)),max:'100','aria-label':'Estimated snatch progress'}),
      h('span',null,note.startsWith('TRIP FAILED')?'Retreat failed. Check the report before trying again.':hint),tools));
  }

  function paintStrike(p: PlayerState | null, a: OwnedStruct | undefined, t: OwnedStruct | undefined, fc: Forecast | null, canCompare: boolean, strike: HTMLElement) {
    clear(strike);
    const f = foe();
    if (!p || !f) return;
    if (ending) {
      const height=ending.height, trip=revision;
      strike.append(raidCard(ending,p,f,path,()=>{
        if(!left && revision===trip && ending?.height===height && me()?.playerId===p.playerId && foe()?.playerId===f.playerId) {
          blocks.length=0;posted=undefined;ending=null;chose=false;paint();
        }
      },portrait?.star,blocks));
      return;
    }
    const blocked=orders(p).blocking;
    if(blocked){waitingPanel(strike,blocked,p,f);return;}
    if(watchingDen){watchDen(strike,p);return;}
    if(claimView(f) && !keepFighting) {holdSky(p,f,strike);return;}
    if(fightOn){autoPanel(strike,p);return;}
    const r = a && t ? reach(a, t) : null;
    if(!t && inFight()) {
      const marks=theirKin(f);
      if(marks.length) strike.append(h('button',{type:'button',class:'tactic-open',onclick:()=>chooseMark(marks[0].id)},
        glyph('hunt',18),'SELECT '+beastName(marks[0].typeId)));
    }
    if (a && t) {
      // the striker and the mark are buttons too: each press steps to the next (a keyboard path to the canvas)
      const cycle = (list: OwnedStruct[], cur: string, pick: (id: string) => void) => { if (!list.length) return; const i = list.findIndex((x) => x.id === cur); pick(list[(i + 1) % list.length].id); };
      const name=ownName(p.playerId,a.id,a.typeId);
      const species=beastName(a.typeId);
      const description=name===species?name:name+' · '+species;
      strike.append(h('div', { class: 'row center prowl-pair' },
        h('button', { type: 'button', class: 'chip fill', 'data-key': 'next-mine', title:description, 'aria-label': `Your kin: ${description}. Next`, style: { '--c': 'var(--yellow)', fontSize: '15px', cursor: 'pointer' }, onclick: () => cycle(ourKin(p).filter((x) => x.online), a.id, chooseStriker) }, h('span',null,name), ' ⇄'),
        glyph('go', 22, '#FFF8E7', 3.4),
        h('button', { type: 'button', class: 'chip fill', 'data-key': 'next-theirs', 'aria-label': `Their kin: ${beastName(t.typeId)}. Next`, style: { '--c': 'var(--pink)', color: 'var(--paper)', fontSize: '15px', cursor: 'pointer' }, onclick: () => cycle(theirKin(f), t.id, chooseMark) }, beastName(t.typeId), ' ⇄')));
    }
    const options = h('div', { class: 'tactic-row' });
    if (fc) {
      const left=remaining(fc);
      const odds = h('div', { class: 'odds' },
        h('span', { style: { '--c': 'var(--cyan)' } }, `HIT ${pct(fc.land)}`),
        h('span', { style: { '--c': 'var(--paper)' } }, `${fc.guard ? `${beastName(fc.guard.typeId)} −` : 'DMG '}${fc.dmg.min === fc.dmg.max ? fc.dmg.max : `${fc.dmg.min}-${fc.dmg.max}`}`),
        h('span', { style: { '--c': 'var(--yellow)' } },
          left!==null ? left+' HP LEFT' : 'KO '+pct(fc.fell)),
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
    const ch = empire.charge(p);
    const cost = fc?.arm.charge ?? (r?.soar && a ? a.type!.moveCharge : 0);
    const charging=inFight() && ch<cost;
    let word = charging ? 'QUEUE HIT' : 'POUNCE', color = 'yellow';
    if(!inFight()) {
      const risk=raidCaution(p,a,fc);
      strike.append(h('span',{class:'raid-hint'},readiness==='open'?'Open sky. No Pounce needed.':risk));
      word='RAID PREVIEW';color='cyan';
    } else if(r && !r.weapon && r.soar && a) {
      word='LEAP '+REALM_NAME[realmOf({...a,ambit:r.soar} as OwnedStruct)];
      color='cyan';
    }
    if (armed && armed.key === `${atk}>${mark}`) { word = 'SURE? AGAIN'; color = 'pink'; }
    const btn=h('button',{type:'button','data-key':'big',class:'cbtn big '+color,
      style:{position:'relative',overflow:'hidden'},
      ...(inFight()?orderPress():{onclick:()=>{arena=false;paint();}}),
      disabled:inFight() && !!(fightOn || waiting(p) || !a || !t || !r?.weapon && !r?.soar)},
      inFight() && cost>0 && h('span',{class:'raid-meter','aria-hidden':'true',style:{
        '--charge':Math.min(100,100*ch/cost)+'%','--steps':Math.min(12,cost),
      }}),
      glyph(!inFight()?'eye':word.startsWith('LEAP')?'leap':'pounce',32,color==='pink'?'#FFF8E7':'#0A0612'),
      h('span',null,word),
      inFight() && cost>0 && h('span',{class:'cost raid-pulse'},
        h('b',null,(charging?ch+'/':'')+cost+' PULSE'),h('small',null,charging?'+1 PER BEAT':'READY')));
    const row=h('div',{class:'row center prowl-actions'},btn);
    if(wardOpen()) row.append(h('button',{type:'button',class:'cbtn cyan',onclick:()=>{keepFighting=false;paint();}},'VIEW CLAIM'));
    else if(inFight()) {
      const linking=live.state==='live' && !live.receivingBlocks;
      row.append(h('button',{type:'button',class:'cbtn raid-auto ink',disabled:linking,
        title:linking?'Auto needs a fresh beat':'Review automatic combat orders','aria-haspopup':'dialog',
        'aria-pressed':'false',...autoControl},glyph(linking?'wait':'play',19),linking?'LINKING…':'AUTO FIGHT'));
    }
    strike.append(row);
    if (note && inFight()) strike.append(h('span', { class: 'refusal', title: tag(note) }, tag(note) === 'NOPE' && /^[A-Z ·]+$/.test(note) ? note : tag(note)));
    if (fightNote) strike.append(h('div',{class:'raid-stopped',role:'status'},fightNote,
      /CHECK REPORT|CHECK COVER|LINK LOST/.test(fightNote) && h('button',{type:'button',class:'raid-check',
        disabled:rechecking,onclick:recheck,'aria-label':'Check report'},glyph('redo',18))));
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
    const identity=identityOf(p,f);
    if(el.dataset.rival!==(f?.playerId || ''))el.dataset.rival=f?.playerId || '';
    const owner=p && privatePack(p.playerId)?p.playerId:undefined;
    if(owner!==privateOwner) {
      privateOwner=owner;portrait=undefined;report.textContent='';blocks.length=0;
      tactics.close();tactics.replaceChildren();paintFray();
    }
    if(identity!==checkedTrip) {
      revision++;checkedTrip=identity;syncing='';
      changes.clear();witnessedFalls.clear();missedFeed=false;autoRead=autoPlan=undefined;
      scene.releaseSky();
      arena=false;fightOn=false;note=fightNote='';guarding=false;posted=undefined;
      atk=mark=unheard=null;armed=null;chose=keepFighting=autoFinished=false;lastPress=0;
      report.textContent='';portrait=undefined;
      told.length=blocks.length=0;toldKeys.clear();fallen.clear();paintFray();choice.close();
      releaseOrders();
      ending=p && f && !inFight()?recentEnding(txq.jobs,p.playerId,f.playerId,p.fleetId,f.planetId,Date.now(),p):null;
      raidFloor=ending?.height||0;
      // Hunt promises a fresh preview. A direct reload can still recover
      // the last result. Keep the receipt height to reject old events.
      if(ctx.from==='hunt' && p && ending && packPosition(p,ending,Date.now(),txq.jobs)==='home')ending=null;
      openedAtBlock=Math.max(p?.readHeight||0,live.height||0);
      visit=undefined;
    }
    if(p && f && defending()) {
      if(!visit || visit.leftAt!==undefined || ending && Number(f.target?.planetAttributes?.blockStartRaid)>ending.height) {
        visit={floor:Math.max(raidFloor,openedAtBlock,p.readHeight||0,f.readHeight||0,live.height||0)};
        ending=null;portrait=undefined;
      }
    } else if(visit) {
      // The home snapshot can beat the transaction in the same block.
      // Keep the exact departure height only. It isn't proof of a win.
      if(f?.fleet?.status==='onStation' && f.fleet.locationId===f.planetId && p?.fleet?.status!=='away' &&
        (visit.leftAt===undefined || live.height<=visit.leftAt+1))
        visit.leftAt??=f.readHeight;
      else visit=undefined;
    }
    watchingDen=!ending && defending() && !ourKin(p).some(s=>s.online && s.health>0);
    if(!f || !claimView(f))autoFinished=false;
    if(p && f && inFight()) {
      if(feedMissing())missedFeed=true;
      else if(missedFeed) {
        missedFeed=false;
        requireFreshPacks(p,f);
        // The reconnect read can finish before the first new beat.
        // Claims have no Auto fallback to ask for a newer pair.
        if(!ending && claimView(f)) {
          void empire.refresh(p.playerId);
          void empire.refresh(f.playerId);
        }
      }
    }
    // Fight Back is an optional detour. Return to the claim when the
    // report changes or the Paw locks, and don't revive the old target
    // automatically when the pack comes back.
    if(keepFighting && (!p || !f || !wallet.unlocked || submittingClaim(p) || claimIssue(p,f)))keepFighting=false;
    if(fightOn) {
      const why=stopReason(p,f);
      if(why || watchingDen || wardOpen() || ending)stopAuto(why || '');
    }
    if(inFight() || ending)arena=false;
    if(armed && (armed.until<Date.now() || armed.key!==atk+'>'+mark || !inFight() || !wallet.unlocked ||
      !p || waiting(p) || armedSnapshot!==expected())) armed=null;
    choice.check();
    const starting=!ending && (!p || !targetPid);
    const preview=!!(!starting && p && f && !arena && !inFight() && !ending);
    welcome.hidden=!starting;
    canvas.hidden=warbarEl.hidden=strikeEl.hidden=starting || preview;
    if(canvas.hidden && stage) {
      stage.dispose();stage=undefined;canvas.width=canvas.height=1;
      scene.releaseSky();
    } else if(!canvas.hidden && !stage) stage=mountStage(canvas,scene,'prowl');
    map.el.hidden=!preview;
    if ((preview || starting) && strikeEl.childNodes.length) clear(strikeEl);
    fray.hidden=starting || preview || !told.length || !!ending;
    if(starting){ if(tactics.open)tactics.close(); intro(p);return; }
    const blocked=p && !ending && orders(p).blocking;
    if(blocked)catchUp(blocked);
    if(introMode){introMode='';welcome.replaceChildren();}
    const resting = ending || watchingDen || (f && claimView(f) && !keepFighting);
    const list = resting ? [] : allMoves();
    if(tactics.open && (resting || !f || expected()!==tacticalSnapshot || p && waiting(p)))tactics.close();
    autoPlan=fightOn && p && f && !waiting(p)?planAuto(p,f,onRoute(list)):undefined;
    if(autoPlan?.kind==='stop')stopAuto(autoPlan.why);
    if (resting || autoPlan?.kind==='read' || autoPlan?.kind==='busy') { atk = mark = null; chose = false; }
    else if(autoPlan && autoPlan.kind!=='stop'){atk=autoPlan.a.id;mark=autoPlan.kind==='hit'?autoPlan.t.id:null;chose=false;}
    else settle(list);
    const a = p?.structs.get(atk || ''), t = f?.structs.get(mark || '');
    const r = a && t ? reach(a, t) : null;
    const fc = a && t && r?.weapon ? forecast(a, t, r.weapon, f) : null;
    if(preview && p && f) {
      const w=wyrmOf(p);
      const g=w && alive(w) && w.online && !waiting(p) && p.fleet?.status!=='away' && f.playerId!==p.playerId?nextGuard(p,w):null;
      map.show({p,f,a,t,fc,pulse:empire.charge(p),stamp:age(f),refreshing:rechecking,check:recheck,
        practice:path.link('practice',targetPid),report:path.link('hunt',targetPid),village:path.village,current:currentRaid(p,path.village),
        send:prowlOut,guard:g && w?()=>offerGuard(g,w):undefined,
        tactics:compare,arena:()=>{arena=true;paint();},howl:ctx.howl,unlock:()=>ctx.pact(),
        device:device(),job:orders(p).blocking,message:note && /^(TRIP FAILED|GUARD FAILED|REPORT CHANGED)/.test(note)?note:note?tag(note):''});
      return;
    }
    const task = p && f && !ending ? snatch(p, f) : undefined;
    if(!ending && p && f && abroad() && live.state==='live')recordWatch(blocks,p,f);
    if(ending && p && f)portrait??=raidPortrait(ending,p,f);
    else portrait=undefined;
    scene.set({
      end:portrait?.art,
      ours: fighters(ourKin(p), p, false), theirs: fighters(theirKin(f), f, true, a),
      oursName: p ? playerName(p) : 'YOU', theirsName: f ? playerName(f) : '', atk, mark, guardOf: fc?.guard?.id || null,
      abroad: abroad(), defending: defending(), watchingDen,
      snatch: p && f && task && claimView(f) && !orders(p).blocking && !submittingClaim(p) ? snatchClock(task,claimIssue(p,f)) : null,
      noFoe: !f,
    });
    stable(warbarEl, (b) => paintWarbar(p, f, b));
    stable(strikeEl, (b) => paintStrike(p, a, t, fc, list.some(m => m.f.dmg.max > 0), b));
  }

  // the lanes live between the war bar and the strike panel, whatever size those take on this screen
  const resize = () => {
    const c = canvas.getBoundingClientRect(), wb = warbarEl.getBoundingClientRect(), sk = strikeEl.getBoundingClientRect();
    // The alert tray is a fixed live region shared with other screens.
    // Put its first row below the actual controls, even after wrapping.
    const reserve=parseFloat(getComputedStyle(warbarEl).paddingBottom);
    if(reserve && wb.height && !ending)document.getElementById('signs')?.style.setProperty('--battle-y',wb.bottom-reserve+5+'px');
    const sideBySide = sk.width && sk.left >= c.right - 1;
    const top = wb.height ? wb.bottom - c.top + 47 : 62;
    const bottom = sideBySide ? 8 : sk.height ? c.bottom - sk.top + 12 : 22;
    scene.inset = { top, bottom };
  };
  const fit = new ResizeObserver(resize);
  fit.observe(warbarEl,{box:'border-box'});
  [strikeEl, canvas].forEach((part) => fit.observe(part));
  let preferences=settingsNote();
  window.addEventListener('offline', paint);
  window.addEventListener('online', paint);
  offs.push(() => window.removeEventListener('offline', paint), () => window.removeEventListener('online', paint),
    onBookChange(() => { if (ending) paint(); }), empire.onChange(paint), wallet.onChange(paint), txq.onChange(() => {
      // A live claim can beat a pounce receipt to the screen.
      if(ending?.kind==='won')portrait=undefined;
      paint();
    }),
    live.onBlock(b=>{fightTick(b.height);paint();}),pow.onChange(()=>{
      const next=settingsNote();
      if(abroad() || preferences!==next){preferences=next;paint();}
    }),
    leader.onChange(paint),offTx,live.onState(paint));

  return {
    el, title: 'PROWL',
    leave: () => { left=true;fightOn=false;revision++;choice.close();map.stop();timers.forEach(clearTimeout);tactics.close();fit.disconnect(); document.getElementById('signs')?.style.removeProperty('--battle-y'); offs.forEach((f) => f()); releaseOrders(); for (const w of watched) empire.unwatch(w); stage?.dispose(); },
  };
}
