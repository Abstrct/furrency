import { fieldPanel, type EndingArt } from '../art/raid-ending';
import type { DefenseArt, Spoils } from '../art/raid-spoils';
import { live } from '../chain/live';
import { h } from '../core/dom';
import { typeOf } from '../data/catalogue';
import { readBook } from '../game/book';
import { normalizeChief, readChief } from '../game/chief';
import { defense, theft } from '../game/encounters';
import { kinName } from '../game/kin-bonds';
import type { PlayerState } from '../game/empire';
import { atDen } from '../game/raid-brief';
import { packPosition, raidEnding, raidHistory, type RaidEnding } from '../game/raid-result';
import type { scoutPath } from '../game/scout-path';
import { alive, guardsOf, readBlow, tellBlow, wardKeeper, type Blow } from '../game/war';
import { BEASTS, KING_TYPE, beastName } from '../lore';
import { playerName } from '../realm';
import { glyph, type GlyphName } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { txq } from '../wallet/queue';
import { wallet } from '../wallet/wallet';
import './raid-ending.css';

// A locked Paw can still be the active commander on this device.
export const privatePack = (player:string) => wallet.unlocked && wallet.active?.playerId===player;

type DefenseResult = {kind:DefenseArt; height:number; shards:number};
export type ProwlResult = RaidEnding | DefenseResult;

export type GuardMark = {
  player:string; fleet:string; rival:string; planet:string;
  id:string; type:number; height:number; fell:boolean; blocked:boolean;
};

/** A fresh away reading can show who stood guard even when no one hit
 * the king. Only record the first observation for each actual guard. */
export function recordWatch(blocks:GuardMark[],p:PlayerState,f:PlayerState) {
  const king= p.fleet?.commandStruct && p.structs.get(p.fleet.commandStruct);
  const age=Date.now()-p.readAt;
  if(!king || !privatePack(p.playerId) || !alive(king) || king.typeId!==KING_TYPE || !atDen(p,f) ||
     !Number.isSafeInteger(p.readHeight) || !(p.readHeight>0) || !(age>=0 && age<60_000) ||
     Number(p.target?.planetAttributes?.blockStartRaid)>p.readHeight)return;
  for(const guard of guardsOf(king,p)) {
    if (guard.type?.category!=='fleet' || guard.locationId!==p.fleetId || !(guard.health>0) ||
        !BEASTS[guard.typeId] || blocks.some(m=>m.id===guard.id))continue;
    if(blocks.length<64)blocks.push({player:p.playerId,fleet:p.fleetId,rival:f.playerId,planet:f.planetId,
      id:guard.id,type:guard.typeId,height:p.readHeight,fell:false,blocked:false});
  }
}

/** A guard assignment isn't an interception. Keep only a witnessed block
 * of an enemy shot at this king, for the lifetime of this raid view. */
export function recordBlock(blocks:GuardMark[], blow:Blow, height:number, p:PlayerState, f:PlayerState, floor:number) {
  const king=p.fleet?.commandStruct;
  if (!king || !privatePack(p.playerId) || !atDen(p,f) || !Number.isSafeInteger(height) || !(height>floor) ||
    Number(p.target?.planetAttributes?.blockStartRaid)>height || blow.attackerOwner!==f.playerId) return;
  for(const s of blow.shots) {
    if(s.targetOwner!==p.playerId || s.targetId!==king || s.targetType!==KING_TYPE || s.evaded ||
      !s.blockerId || s.blockerId===king) continue;
    const guard=p.structs.get(s.blockerId);
    if(!guard || guard.id!==s.blockerId || !guard.type?.canDefend || guard.type.category!=='fleet' ||
      guard.typeId!==s.blockerType || guard.locationId!==p.fleetId || !BEASTS[guard.typeId])continue;
    if (blocks.some(m=>m.blocked && m.height===height && m.id===guard.id)) continue;
    blocks.push({player:p.playerId,fleet:p.fleetId,rival:f.playerId,planet:f.planetId,
      id:guard.id,type:guard.typeId,height,fell:s.blockerFelled,blocked:true});
    if (blocks.length>64) blocks.shift();
  }
}

/** Called only for a visit witnessed on this screen. A vanishing fleet
 * alone says nothing about what happened. Match the transaction from the
 * attacker's perspective first, rejecting mixed rivals or outcomes. */
export function defenseResult(events:Parameters<typeof raidEnding>[0],height:number,p:PlayerState,f:PlayerState,floor:number):DefenseResult|null {
  if(live.state!=='live' || navigator.onLine===false || !(height>floor) ||
    !/^1-[1-9]\d{0,17}$/.test(f.playerId) || p.fleetId===f.fleetId ||
    !p.planet || p.planet.Planet.owner!==p.playerId || p.planet.Planet.id!==p.planetId ||
    p.fleet?.status==='away' || Number(f.target?.planetAttributes?.blockStartRaid)>height) return null;
  for(const side of [p,f]) {
    if(side.fleet?.owner && side.fleet.owner!==side.playerId || side.fleet?.id && side.fleet.id!==side.fleetId)return null;
  }
  const result=raidEnding(events,height,f.playerId,p.playerId,f.fleetId,p.planetId);
  if(!result)return null;
  if(result.kind==='won') {
    // No inferred loss from a raid status alone. Only count actual transfers.
    if(!result.seized || events.some(e=>e.type==='EventOreTheft' && !theft(e.data)))return null;
    return {kind:'stolen',height,shards:result.seized};
  }
  const kind=result.kind==='defeat'?'held':'withdrew';
  return events.some(e=>e.type==='EventRaid' && defense(e.data,p.planetId,f.fleetId)===kind)
    ? {kind,height,shards:0} : null;
}

function resultName(end: RaidEnding) {
  if (end.kind === 'retreat') return 'RETREATED';
  if (end.kind !== 'won') return 'RAID LOST';
  const n = end.seized;
  return n ? '+' + n.toLocaleString() + (n === 1 ? ' SHARD' : ' SHARDS') : 'EMPTY DEN';
}

function position(p: PlayerState, end: RaidEnding) {
  return navigator.onLine === false || live.state === 'down' ? 'checking' : packPosition(p,end,Date.now(),txq.jobs);
}

function nextStep(p: PlayerState, kind: EndingArt, place: ReturnType<typeof position>) {
  switch (kind) {
    case 'empty': return 'Zero shards. One tiny moth! Try Hunt for a richer Den.';
    case 'defeat': return 'Your king fell. Regroup in your Den and check on Sun Lion.';
    case 'retreat': return 'You left without a claim. Try this rival in Practice.';
    case 'loot':
      if (place === 'checking') return 'Unguarded shards can be stolen. Check Daily for Forge Badger.';
      if (p.ore === 0) return 'No shards in your Den now. See Daily for the latest count.';
      if (!wardKeeper(p)) {
        if (place === 'home' && p.fleet?.commandStruct && !p.structs.has(p.fleet.commandStruct))
          return 'Guard unknown. Check your shards in Daily.';
        return p.ore.toLocaleString() + (p.ore === 1 ? ' shard exposed.' : ' shards exposed.') + ' Forge Alpha with Badger in Daily.';
      }
      return 'Guard your haul until the final forge. Find Forge Badger in Daily.';
  }
}

function confirmedBlows(p: PlayerState, f: PlayerState, end: RaidEnding) {
  const blows: { height:number; blow:Blow }[] = [];
  for (const {height,data} of raidHistory(txq.jobs,p,f,end)) {
    try {
      const blow = readBlow(data,String(height),typeOf);
      if (blow?.shots.length) blows.push({height,blow});
    } catch { /* A damaged historical shot mustn't hide the remaining report. */ }
  }
  return blows;
}

// A confirmed assignment, a witnessed interception and a safe return
// are three different facts. In particular, a guard on today's home
// roster isn't proof that it stood watch during a past raid.
function guardReport(marks:readonly GuardMark[],p:PlayerState,f:PlayerState,end:RaidEnding,home:boolean) {
  const rows=new Map<string,{id:string;type:number;blocked:boolean;fell:boolean;back:boolean}>();
  if(!marks.length || !privatePack(p.playerId))return rows;
  // A second trip to the same rival may have the same four public IDs.
  // A later confirmed departure fences out evidence from an earlier trip.
  let departure=0;
  for (const j of txq.jobs) {
    if(j.playerId!==p.playerId || j.account!==p.account || j.signer!==p.address ||
      j.status!=='success' || j.unknown || !j.height || j.height>=end.height || j.msgs?.length!==1)continue;
    const msg=j.msgs[0];
    if(msg?.typeUrl?.endsWith('MsgFleetMove') && msg.value?.fleetId===p.fleetId && msg.value.creator===j.signer)
      departure=Math.max(departure,j.height);
  }
  for(const m of marks) {
    if(m.player!==p.playerId || m.fleet!==p.fleetId || m.rival!==f.playerId || m.planet!==f.planetId ||
      m.height>end.height || !(m.height>0) || m.height<departure)continue;
    const s=p.structs.get(m.id);
    const old=rows.get(m.id);
    const fell=m.fell || !!old?.fell;
    const back=home && !fell && !!s && s.id===m.id && s.typeId===m.type && s.locationId===p.fleetId &&
      alive(s) && s.health>0 && p.readHeight>=end.height;
    rows.set(m.id,{id:m.id,type:m.type,blocked:m.blocked || !!old?.blocked,fell,back});
  }
  return rows;
}
type Guards=ReturnType<typeof guardReport>;

function packRoll(blows:ReturnType<typeof confirmedBlows>,guards:Guards,player?:string,star?:Star) {
  const crew=new Map<string,{id:string;type:number;pounces:number;damage:number}>();
  for(const {blow} of blows) {
    const id=blow.attackerId,type=blow.attackerType;
    if(!BEASTS[type])continue;
    const member=crew.get(id) || {id,type,pounces:0,damage:0};
    member.pounces++;
    for(const s of blow.shots)if(!s.evaded && Number.isSafeInteger(s.damage) && s.damage>0)member.damage+=s.damage;
    crew.set(id,member);
  }
  for(const {id,type} of guards.values()) if(!crew.has(id))crew.set(id,{id,type,pounces:0,damage:0});
  if(crew.size<2 && !guards.size)return;
  const cast=h('li',{class:'raid-lineup'},h('h3',null,'PACK HONORS'));
  for(const {id,type,pounces,damage} of crew.values()) {
    const guard=guards.get(id), lead=id===star?.id;
    const name=player ? kinName(player,id,type) : beastName(type);
    const copy=[
      guard && (guard.blocked?'Blocked for your king':'Guarded your king'),
      guard?.back && 'Made it home',
      guard?.fell && 'Fell on guard',
      pounces && pounces+(pounces===1?' pounce':' pounces'),
      damage && damage+' damage',
    ].filter(Boolean);
    cast.append(h('div',{class:'raid-member'+(guard?' guard':'')},
      kinIcon(type,62,{still:true,crown:type===KING_TYPE}),
      h('div',null,h('bdi',null,name),h('small',null,copy.join(' · '))),
      glyph(guard?'guard':lead?'ribbon':'pounce',21)));
  }
  return {cast,count:crew.size};
}

type Star = {id:string; type:number; height:number; feat:string};

// The last order can be a miss, or a hit on another target during the
// snatch. Give the crown-breaking blow first billing. Only credit a Kin
// named in a confirmed personal receipt for this trip.
function raidStar(blows: ReturnType<typeof confirmedBlows>): Star|undefined {
  let highlight:Star|undefined;
  for(const {height,blow} of blows) {
    if(!BEASTS[blow.attackerType])continue;
    for(const shot of blow.shots) {
      if(shot.evaded || !(shot.damage>0 || shot.hits || shot.targetFelled || shot.blockerFelled))continue;
      const crown=shot.targetFelled && shot.targetType===KING_TYPE;
      const feat=crown?'BEAT THEIR KING':shot.blockerFelled?'BEAT A GUARD':shot.targetFelled?'KNOCKOUT':'POUNCE';
      if(!highlight || feat!=='POUNCE' || highlight.feat==='POUNCE')
        highlight={id:blow.attackerId,type:blow.attackerType,height,feat};
      if(crown)return highlight;
    }
  }
  return highlight;
}

/** Names are a private HUD layer. The illustration and its cache key
 * only need the species, so neither can retain a local nickname. */
export function starRibbon(star:Star, player:string) {
  const species=beastName(star.type);
  const name=privatePack(player)?kinName(player,star.id,star.type):species;
  return h('span',{class:'raid-star',title:species+' · #'+star.height.toLocaleString()},
    glyph('ribbon',21),h('bdi',null,name),h('b',null,star.feat));
}

// A rival's fallen king opens the snatch. It doesn't prove the player ever
// started or finished it. Within one block we can't tell which king fell first.
function lostCrowns(blows: ReturnType<typeof confirmedBlows>, end: RaidEnding) {
  const rival = blows.find(({blow}) => blow.shots.some(s => s.targetFelled && s.targetType === KING_TYPE));
  if (!rival || end.kind !== 'defeat') return '';
  return rival.height < end.height ? 'Their king fell first. Yours fell before you could claim the shards.' :
    'Both kings fell. Your pack lost the raid without a claim.';
}

function blowPanel(height:number, blow:Blow, player?:string, star?:Star) {
  const shot = blow.shots[0];
  const icon = (id:number, enemy:boolean) => BEASTS[id] ?
    kinIcon(id,88,{still:true,crown:id === KING_TYPE,enemy,lunge:enemy ? 0 : .6}) : glyph('kin',42);
  const {head,bits} = tellBlow(blow, (who,id) => {
    const name = BEASTS[id] ? player && who===blow.attackerId ? kinName(player,who,id) : beastName(id) : 'KIN';
    return id === blow.attackerType && blow.shots.some(s => s.targetType === id)
      ? (who === blow.attackerId ? 'YOUR ' : 'THEIR ') + name : name;
  });
  const featured=star && star.height===height && star.id===blow.attackerId;
  return h('li', {class:'raid-blow'+(featured?' featured':'')},
    h('div',{class:'raid-duel','aria-hidden':'true'},icon(blow.attackerType,false),
      h('i',null,glyph(shot.evaded ? 'hide' : shot.blockerId ? 'guard' : 'pounce',22)),icon(shot.targetType,true)),
    h('div',{class:'raid-hit'},h('small',null,'#' + height.toLocaleString(),
      featured && h('strong',null,glyph('ribbon',16),star.feat)),h('b',null,head),
      h('div',null,bits.map(b=>h('span',{class:b.tone},b.text)))));
}

function endingArt(end:RaidEnding): EndingArt {
  return end.kind === 'won' ? end.seized ? 'loot' : 'empty' : end.kind;
}

/** Sun Lion joins unopposed runs and shares the consolation cocoa. */
export function raidPortrait(end:ProwlResult,p:PlayerState,f:PlayerState):{art:Spoils;star?:Star} {
  const look=privatePack(p.playerId)?readChief(p.playerId):normalizeChief(null);
  if('shards' in end)return {art:{kind:end.kind,look,pal:end.kind==='stolen'?14:KING_TYPE}};
  const star=end.kind==='won'?raidStar(confirmedBlows(p,f,end)):undefined;
  return {star,art:{kind:endingArt(end),seized:end.kind==='won'?end.seized:0,look,pal:star?.type??KING_TYPE}};
}

function journal(opener: HTMLButtonElement, p: PlayerState, f: PlayerState, end: RaidEnding, again: () => void, guards:Guards) {
  // Keep this read-only view outside the live strike dock. New blocks should
  // neither reset its scroll position nor replay the impact of a single shot.
  const root = opener.closest('.prowl-view');
  if (!root || root.querySelector('.raid-journal')) return;
  const key = opener.dataset.key;
  const current = () => opener.isConnected && !opener.closest('[hidden]') && opener.dataset.key === key;
  const list = h('ol', { 'aria-label': 'Your confirmed blows', tabIndex: 0 });
  const blows = confirmedBlows(p,f,end);
  const star=end.kind==='won'?raidStar(blows):undefined;
  const crowns = lostCrowns(blows,end);
  const owner=privatePack(p.playerId)?p.playerId:undefined;
  const roll=packRoll(blows,guards,owner,star);
  if(roll)list.append(roll.cast);
  for (const {height,blow} of blows) list.append(blowPanel(height,blow,owner,star));
  if (!blows.length) list.append(h('li', {class:'raid-quiet'}, 'No pounces recorded for this trip on this device.'));
  const sheet = h('dialog', { class:'raid-journal', 'aria-label':'Raid log' });
  const close = () => { sheet.close(); sheet.remove(); watch.disconnect(); };
  const watch = new MutationObserver(() => { if (!current()) close(); });
  const done = h('button', {class:'cbtn yellow', type:'button', autofocus:true, onclick:close}, 'DONE');
  sheet.append(h('header',null, h('h2',null,'RAID LOG'),h('span',null,'vs ' + playerName(f))),
    h('h3',null,roll ? 'ON RECORD · '+roll.count+' KIN'+(blows.length ?
      ' · '+blows.length+(blows.length===1?' POUNCE':' POUNCES'):'') : 'YOUR POUNCES'),list,
    h('footer',null,fieldPanel(endingArt(end),star?.type),h('div',null,
      h('b',null,resultName(end)),h('small',null,'#' + end.height.toLocaleString()),
      crowns ? h('p',null,crowns + ' Guard your king through the snatch.') : null)),
    h('nav',null, done, position(p,end) === 'home' ?
      h('button',{class:'cbtn paper',type:'button',onclick:()=>{close();if(current())again();}},'VIEW MATCHUP') : null));
  sheet.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  sheet.addEventListener('click', (e) => {
    if (e.target !== sheet) return;
    const r = sheet.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  });
  root.append(sheet);
  // A profile or opponent change invalidates an open log as well as its dock.
  watch.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['data-key','hidden']});
  sheet.showModal();
}

const link = (href:string, color:string, icon:GlyphName, text:string) =>
  h('a',{class:'cbtn ' + color,href},glyph(icon,19),text);

function defenseCard(end:DefenseResult, f:PlayerState) {
  const rival=playerName(f), lost=end.kind==='stolen', held=end.kind==='held';
  const label=lost?'−'+end.shards.toLocaleString()+(end.shards===1?' SHARD':' SHARDS'):held?'DEN HELD':'RIVAL LEFT';
  return h('section',{class:'prize raid-finish defense '+end.kind,'aria-label':'Confirmed defense result'},
    fieldPanel(end.kind),
    h('div',{class:'raid-stamp',role:'status'},
      h('div',null,h('b',null,'Your Den'),h('span',null,lost?'Raided':held?'Protected':'Retreat')),
      h('strong',{class:label.length>12?'many':''},label),
      h('small',null,h('span',{title:rival},rival),h('span',null,'#'+end.height.toLocaleString()))),
    h('p',null,lost?'Check on your king and call Kin to rebuild your pack.':
      held?'Your pack stopped the raid. Check on your Kin back home.':
        'The prowlers turned back. Check on your Kin before the next raid.'),
    h('nav',{class:'raid-choices','aria-label':'After this defense'},
      link('#/den','yellow','den',lost?'RECOVER':'MY DEN'),
      link('#/homecoming/'+f.playerId,'cyan','prowl','RIVALRY'),
      link('#/homecoming/stars','paper','star','REMEMBER KIN')));
}

export function raidCard(end: ProwlResult, p: PlayerState, f: PlayerState, path: ReturnType<typeof scoutPath>, again: () => void, star?:Star, blocks:readonly GuardMark[]=[]) {
  if('shards' in end)return defenseCard(end,f);
  const art = endingArt(end);
  const crowns = art === 'defeat' ? lostCrowns(confirmedBlows(p,f,end),end) : '';
  const place = position(p,end);
  const guards=guardReport(blocks,p,f,end,place==='home');
  const watch=[...guards.values()].filter(g=>g.back);
  const helper=watch.find(g=>g.blocked && g.id!==star?.id) ?? watch.find(g=>g.id!==star?.id) ?? watch[0];
  const spotlight=art==='loot' && p.ore>0 && wardKeeper(p) ? helper : undefined;
  const printed = end.kind === 'won' && readBook(p.playerId).some(m => m.kind === 'raid' &&
    m.height === end.height && m.seized === end.seized);
  const rival = playerName(f);
  const status = place === 'home' ? 'Pack home' : place === 'away' ? 'Pack away' : 'Checking pack…';
  const label = resultName(end);
  const story = art === 'empty' || art === 'loot' ? 'Raid won' : art === 'retreat' ? 'No claim' : crowns ? 'Both fell' : 'King down';
  return h('section', {class:'prize raid-finish ' + art, 'aria-label':'Confirmed raid result'},
    fieldPanel(art,star?.type,spotlight && spotlight.id!==star?.id ? spotlight.type : undefined),
    h('div', {class:'raid-stamp',role:'status'},
      h('div',null, h('b',null,story), h('span',null,status)),
      h('strong', {class:label.length > 12 ? 'many' : ''},label),
      h('small',null,h('span',{title:rival},rival),h('span',null,'#' + end.height.toLocaleString()))),
    h('p',null,spotlight ? [
      h('bdi',{class:'raid-salute'},kinName(p.playerId,spotlight.id,spotlight.type)),
      spotlight.blocked?' blocked for your king and came home. ':' guarded your king and came home. ',
      'Guard your haul until the final forge.',
    ] : crowns || nextStep(p,art,place)),
    h('nav',{class:'raid-choices', 'aria-label':'After this raid'},
      art === 'loot' ? link('#/den/daily','yellow','forge','DAILY') : null,
      link('#/den',art === 'loot' || art === 'empty' ? 'cyan' : 'yellow','den','MY DEN'),
      end.kind === 'won' ? link(path.link('hunt',null,art === 'empty'),art === 'empty' ? 'yellow':'paper','hunt','HUNT') :
        link(path.link('practice', f.playerId),'cyan','pounce','PRACTICE'),
      // Keep the log opener in place while the local receipt catches
      // up with the live win. Only deep-link a page that exists.
      end.kind === 'won' ? link(printed ? '#/book/raid-' + end.height : '#/book',
        'pink','book',printed ? 'READ COMIC' : 'MY COMICS') : null,
      h('button', {class:'raid-link',type:'button','aria-haspopup':'dialog',
        'data-key':['log',p.playerId,p.fleetId,f.playerId,f.planetId,end.height,privatePack(p.playerId)].join('/'),
        onclick:(e:Event)=>journal(e.currentTarget as HTMLButtonElement,p,f,end,again,guards)}, glyph(guards.size?'guard':'words',18),'RAID LOG')));
}
