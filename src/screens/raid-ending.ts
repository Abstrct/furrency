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
import { packPosition, raidEnding, raidHistory, type RaidEnding } from '../game/raid-result';
import type { scoutPath } from '../game/scout-path';
import { readBlow, tellBlow, wardKeeper, type Blow } from '../game/war';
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
      const feat=crown?'KING KO':shot.blockerFelled?'GUARD KO':shot.targetFelled?'KNOCKOUT':'POUNCE';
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

function journal(opener: HTMLButtonElement, p: PlayerState, f: PlayerState, end: RaidEnding, again: () => void) {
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
  for (const {height,blow} of blows) list.append(blowPanel(height,blow,owner,star));
  if (!list.children.length) list.append(h('li', {class:'raid-quiet'}, 'No pounces recorded for this trip on this device.'));
  const sheet = h('dialog', { class:'raid-journal', 'aria-label':'Raid log' });
  const close = () => { sheet.close(); sheet.remove(); watch.disconnect(); };
  const watch = new MutationObserver(() => { if (!current()) close(); });
  const done = h('button', {class:'cbtn yellow', type:'button', autofocus:true, onclick:close}, 'DONE');
  sheet.append(h('header',null, h('h2',null,'RAID LOG'),h('span',null,'vs ' + playerName(f))),
    h('h3',null,'YOUR POUNCES'),list,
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

export function raidCard(end: ProwlResult, p: PlayerState, f: PlayerState, path: ReturnType<typeof scoutPath>, again: () => void, star?:Star) {
  if('shards' in end)return defenseCard(end,f);
  const art = endingArt(end);
  const crowns = art === 'defeat' ? lostCrowns(confirmedBlows(p,f,end),end) : '';
  const place = position(p,end);
  const printed = end.kind === 'won' && readBook(p.playerId).some(m => m.kind === 'raid' &&
    m.height === end.height && m.seized === end.seized);
  const rival = playerName(f);
  const status = place === 'home' ? 'Pack home' : place === 'away' ? 'Pack away' : 'Checking pack…';
  const label = resultName(end);
  const story = art === 'empty' || art === 'loot' ? 'Raid won' : art === 'retreat' ? 'No claim' : crowns ? 'Both fell' : 'King down';
  return h('section', {class:'prize raid-finish ' + art, 'aria-label':'Confirmed raid result'},
    fieldPanel(art,star?.type),
    h('div', {class:'raid-stamp',role:'status'},
      h('div',null, h('b',null,story), h('span',null,status)),
      h('strong', {class:label.length > 12 ? 'many' : ''},label),
      h('small',null,h('span',{title:rival},rival),h('span',null,'#' + end.height.toLocaleString()))),
    h('p',null,crowns || nextStep(p,art,place)),
    h('nav',{class:'raid-choices', 'aria-label':'After this raid'},
      art === 'loot' ? link('#/den/daily','yellow','forge','DAILY') : null,
      link('#/den',art === 'loot' || art === 'empty' ? 'cyan' : 'yellow','den','MY DEN'),
      end.kind === 'won' ? link(path.link('hunt',null,art === 'empty'),art === 'empty' ? 'yellow':'paper','hunt','HUNT') :
        link(path.link('practice', f.playerId),'cyan','pounce','PRACTICE'),
      printed ? link('#/book/raid-' + end.height,'pink','book','READ COMIC') : null,
      h('button', {class:'raid-link',type:'button','aria-haspopup':'dialog',
        'data-key':['log',p.playerId,p.fleetId,f.playerId,f.planetId,end.height,privatePack(p.playerId)].join('/'),
        onclick:(e:Event)=>journal(e.currentTarget as HTMLButtonElement,p,f,end,again)}, glyph('words',18),'RAID LOG')));
}
