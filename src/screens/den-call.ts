/* A Call has three distinct moments. An order in the queue isn't a Kin,
 * and a Howl estimate isn't proof that a Kin has arrived. */
import { h } from '../core/dom';
import { leader } from '../core/leader';
import type { StructType } from '../data/catalogue';
import type { OwnedStruct, PlayerState } from '../game/empire';
import { kinLine } from '../game/personality';
import { orderNotice, outstanding } from '../game/shift-status';
import { beastName, fmtMana, pace, reachOf, REALM_NAME, REALM_OF_AMBIT } from '../lore';
import { pow } from '../pow/pow';
import { howlEtaWord, howlProgress } from '../pow/howl';
import { glyph, type GlyphName } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { txq, type TxJob } from '../wallet/queue';
import { wallet } from '../wallet/wallet';
import { linkReady } from './den-shift';

type Route = 'howl' | 'practice' | 'unlock';
type CallWait = { note: string; action: Route; estimate?: string; progress?: number };

export function callWait(p: PlayerState, s?: OwnedStruct, order?: TxJob): CallWait {
  const pending = order ?? (s && outstanding(txq.jobs, p.playerId, 'claim', s.id, p.readHeight));
  if (pending) {
    if (pending.unknown) return { note: 'Unconfirmed · don’t resend', action: 'practice' };
    if (pending.status === 'success') return { note: 'Confirmed · updating Den', action: 'practice' };
    if (pending.status === 'pending') return { note: 'Sent · waiting for a beat', action: 'practice' };
    return { note: orderNotice(pending).title, action: wallet.unlocked ? 'practice' : 'unlock' };
  }
  const task = s && pow.active.find(t => t.playerId === p.playerId && t.objectId === s.id && t.kind === 'build');
  if (task?.status === 'submitting') return { note: 'Sending · keep tab open', action: 'practice' };
  if (!linkReady()) return { note: 'Link down · waiting', action: 'practice' };
  if (!wallet.unlocked) return { note: 'Paw locked', action: 'unlock' };
  if (!leader.isLeader) return { note: 'Keep the other tab open', action: 'howl' };
  if (!pow.settings.enabled) return { note: 'Turn on Howl to finish', action: 'howl' };
  if (!pow.settings.autoSubmit) return { note: 'Auto claim off', action: 'howl' };
  if (task?.waits) return { note: 'Call on hold', action: 'howl' };
  if (!task) return { note: 'Checking · keep tab open', action: 'practice' };
  return { note: 'Keep this tab open', action: 'practice', estimate: howlEtaWord(task), progress: howlProgress(task) };
}

type Message = {
  type: number; stage: 'invite'|'wait'|'joined'; note: string;
  estimate?: string; progress?: number;
  action: string; run: () => void; cheer?: (portrait: HTMLElement) => void;
};

export function callBanner(msg: Message) {
  const name = beastName(msg.type);
  const portrait = kinIcon(msg.type, 82, { crown: msg.type === 1, seedFrom: 'call' });
  const waiting = msg.stage === 'wait';
  return h('div', { class: 'omen den-courier', 'data-stage': msg.stage },
    msg.cheer ? h('button', { class:'dc-face', type:'button', title:'Cheer for '+name,
      'aria-label':'Cheer for '+name+' just for fun', onclick: (e: Event) => msg.cheer!(e.currentTarget as HTMLElement) },
      portrait, glyph('fur', 19, '#ff486a')) : h('div', { class:'dc-face' }, portrait),
    h('div', { class: 'dc-speech' },
      h('strong', null, waiting ? 'CALL · ' : '', name, msg.stage === 'joined' ? ' JOINED!' : '',
        msg.estimate && h('small', { 'aria-live':'off' }, msg.estimate)),
      h('span', null, msg.note),
      msg.progress == null ? null : h('div', { class:'dc-track', role:'progressbar', 'aria-label':name+' estimated call progress',
        'aria-valuenow':Math.floor(msg.progress*100) }, h('i', { style:{ width:Math.floor(msg.progress*100)+'%' } }))),
    h('button', { type:'button', class:'cbtn ink dc-action', onclick:msg.run,
      'aria-label': msg.action === 'MEET' ? 'Meet '+name : null,
      'aria-haspopup': msg.stage === 'invite' ? 'dialog' : null }, msg.action));
}

/** Only the signed button is interactive. The portrait, instructions and
 * cost breakdown are safe to explore, even on the smallest touch screen. */
export function callPoster(t:StructType, at:{ambit:keyof typeof REALM_OF_AMBIT}|null, cost:string, pulse:string,
                           why:string|null, help:string, send:()=>void) {
  const lion = t.id === 1, mole = t.id === 14, badger = t.id === 15, name = beastName(t.id);
  const greeting = lion ? 'Back by royal demand!' : mole ? 'If the tunnel knocks, don’t knock back.' :
    badger ? 'One shift a day. Union rules.' : kinLine(t.id, 'greet');
  const reach = reachOf(t.primaryWeaponAmbits | t.secondaryWeaponAmbits).map(r => REALM_NAME[r]);
  const goal = lion ? 'I lead the pack and guard your shards at home.' :
    mole ? 'Dig 3 days in a row to bring up a shard.' :
    badger ? 'Forge a shard 6 days in a row to make Alpha.' :
    t.generatingRate ? 'Feed me Alpha to power your Den.' :
    t.planetaryShieldContribution ? 'I add '+t.planetaryShieldContribution+' Ward to your Den.' :
    'I can hit '+reach.join(' and ')+'.';
  const next = lion ? 'I need to be awake to lead the pack.' :
    mole ? 'Wake me each day I’m ready to dig.' :
    badger ? 'Guard the shard until my last forge.' :
    t.category === 'planet' ? 'I stay in the Den when you go on raids.' :
    'Pick Guard to cover a Kin in my zone.';
  const device = !pow.settings.enabled ? 'Turn on Howl to finish the call.' :
    !pow.settings.autoSubmit ? 'Auto claim is off. Check Howl to finish.' :
      'Keep this tab open. Practice while I travel!';
  const step = (icon:GlyphName,title:string,body:string) => h('li', null, glyph(icon, 24),
    h('span', null, h('b', null, title+' · '), body));
  return h('div', { class:'dc-poster' },
    h('div', { class:'dc-illustration' },
      kinIcon(t.id, 174, {crown:lion,seedFrom:'call'}),
      h('div', null, h('strong', null, '“'+greeting+'”'), h('p', null, goal))),
    h('div', { class:'dc-plan' },
      h('div', { class:'dc-stock' },
        h('span', null, 'SPARE GLOW ', h('b',{class:'dc-spare'},cost)), h('span', null,'PULSE ',h('b',{class:'dc-pulse'},pulse))),
      h('ol', { id:'den-call-hint' },
        step('call','Call', 'Your Paw signs once you have enough Pulse.'),
        step('howl','Howl', 'It can take minutes. '+device),
        step(mole ? 'dig' : badger ? 'forge' : 'pack', mole || badger ? 'Daily':'My card', next)),
      why ? h('p', { class:'den-call-help' }, glyph('warn',18), help || why) : null,
      h('div', { class:'dc-terms' }, at && REALM_NAME[REALM_OF_AMBIT[at.ambit]]+' · ', pace(t.buildDifficulty)),
      h('button', { class:'callcard dc-send', type:'button', disabled:!!why, onclick:send },
        h('strong', null, why || 'CALL '+name),
        h('span', null, glyph('glow',17),fmtMana(t.buildDraw)+' GLOW', glyph('pulse',17), 'PULSE '+t.buildCharge+'+'))));
}
