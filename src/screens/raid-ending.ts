import { fieldPanel, type EndingArt } from '../art/raid-ending';
import { live } from '../chain/live';
import { h } from '../core/dom';
import { typeOf } from '../data/catalogue';
import { readBook } from '../game/book';
import type { PlayerState } from '../game/empire';
import { packPosition, raidHistory, type RaidEnding } from '../game/raid-result';
import type { scoutPath } from '../game/scout-path';
import { readBlow, tellBlow, wardKeeper, type Blow } from '../game/war';
import { BEASTS, KING_TYPE, beastName } from '../lore';
import { playerName } from '../realm';
import { glyph, type GlyphName } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { txq } from '../wallet/queue';
import './raid-ending.css';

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

// A rival's fallen king opens the snatch. It doesn't prove the player ever
// started or finished it. Within one block we can't tell which king fell first.
function lostCrowns(blows: ReturnType<typeof confirmedBlows>, end: RaidEnding) {
  const rival = blows.find(({blow}) => blow.shots.some(s => s.targetFelled && s.targetType === KING_TYPE));
  if (!rival || end.kind !== 'defeat') return '';
  return rival.height < end.height ? 'Their king fell first. Yours fell before you could claim the shards.' :
    'Both kings fell. Your pack lost the raid without a claim.';
}

function blowPanel(height:number, blow:Blow) {
  const shot = blow.shots[0];
  const icon = (id:number, enemy:boolean) => BEASTS[id] ?
    kinIcon(id,88,{still:true,crown:id === KING_TYPE,enemy,lunge:enemy ? 0 : .6}) : glyph('kin',42);
  const {head,bits} = tellBlow(blow, (who,id) => {
    const name = BEASTS[id] ? beastName(id) : 'KIN';
    return id === blow.attackerType && blow.shots.some(s => s.targetType === id)
      ? (who === blow.attackerId ? 'YOUR ' : 'THEIR ') + name : name;
  });
  return h('li', {class:'raid-blow'},
    h('div',{class:'raid-duel','aria-hidden':'true'},icon(blow.attackerType,false),
      h('i',null,glyph(shot.evaded ? 'hide' : shot.blockerId ? 'guard' : 'pounce',22)),icon(shot.targetType,true)),
    h('div',{class:'raid-hit'},h('small',null,'#' + height.toLocaleString()),h('b',null,head),
      h('div',null,bits.map(b=>h('span',{class:b.tone},b.text)))));
}

function endingArt(end:RaidEnding): EndingArt {
  return end.kind === 'won' ? end.seized ? 'loot' : 'empty' : end.kind;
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
  const crowns = lostCrowns(blows,end);
  for (const {height,blow} of blows) list.append(blowPanel(height,blow));
  if (!list.children.length) list.append(h('li', {class:'raid-quiet'}, 'No pounces recorded for this trip on this device.'));
  const sheet = h('dialog', { class:'raid-journal', 'aria-label':'Raid log' });
  const close = () => { sheet.close(); sheet.remove(); watch.disconnect(); };
  const watch = new MutationObserver(() => { if (!current()) close(); });
  const done = h('button', {class:'cbtn yellow', type:'button', autofocus:true, onclick:close}, 'DONE');
  sheet.append(h('header',null, h('h2',null,'RAID LOG'),h('span',null,'vs ' + playerName(f))),
    h('h3',null,'YOUR POUNCES'),list,
    h('footer',null,fieldPanel(endingArt(end)),h('div',null,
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

export function raidCard(end: RaidEnding, p: PlayerState, f: PlayerState, path: ReturnType<typeof scoutPath>, again: () => void) {
  const art = endingArt(end);
  const crowns = art === 'defeat' ? lostCrowns(confirmedBlows(p,f,end),end) : '';
  const place = position(p,end);
  const printed = end.kind === 'won' && readBook(p.playerId).some(m => m.kind === 'raid' &&
    m.height === end.height && m.seized === end.seized);
  const rival = playerName(f);
  const status = place === 'home' ? 'Pack home' : place === 'away' ? 'Pack away' : 'Checking pack…';
  const link = (href:string, color:string, icon:GlyphName, text:string) =>
    h('a',{class:'cbtn ' + color,href},glyph(icon,19),text);
  const label = resultName(end);
  const story = art === 'empty' || art === 'loot' ? 'Raid won' : art === 'retreat' ? 'No claim' : crowns ? 'Both fell' : 'King down';
  return h('section', {class:'prize raid-finish ' + art, 'aria-label':'Confirmed raid result'},
    fieldPanel(art),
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
        'data-key':['log',p.playerId,p.fleetId,f.playerId,f.planetId,end.height].join('/'),
        onclick:(e:Event)=>journal(e.currentTarget as HTMLButtonElement,p,f,end,again)}, glyph('words',18),'RAID LOG')));
}
