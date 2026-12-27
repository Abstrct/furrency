/* An owner-only, read-only view of the Den. Leave every move on the Kin
 * card or in the Call picker, where the existing costs and reviews live. */
import './den-shift.css';
import { h, stable, keepFocus } from '../core/dom';
import { leader } from '../core/leader';
import { glyph, type GlyphName } from '../ui/glyphs';
import { empire, type PlayerState, type OwnedStruct } from '../game/empire';
import { buildBlock } from '../game/actions';
import { spendableAlpha } from '../game/funds';
import { shiftOf, resetTime, type Shift } from '../game/shift';
import { dayLeft, outstanding, glowGap, orderNotice, workNotice, type Notice } from '../game/shift-status';
import { live } from '../chain/live';
import { num } from '../chain/lcd';
import { pow } from '../pow/pow';
import { wallet } from '../wallet/wallet';
import { txq } from '../wallet/queue';
import { typeOf } from '../data/catalogue';
import { beastName, fmtAlpha } from '../lore';
import { playerName } from '../realm';
import type { Ctx } from './types';

export const linkReady = () => live.state === 'live' && live.height > 0 &&
  !!live.lastBlockAt && Date.now() - live.lastBlockAt < 45_000;

export function freshDay(d: Shift) {
  return d.state !== 'missing' && d.state !== 'offline' && d.state !== 'stale';
}

export function steps(d: Shift) {
  const n = Math.min(d.required, 24);
  return h('span', { class:'daily-run', role:'img', 'aria-label':d.done+' of '+d.required+' steps credited' },
    ...Array.from({length:n}, (_,i) => h('i', {
      class:i < Math.floor(d.done * n / d.required) ? 'done' :
        i === Math.floor(d.done * n / d.required) && d.state === 'active' ? 'working' : ''
    })));
}

export function payout(d: Shift, typeId:number) {
  return d.state === 'paid' ? typeId === 14 ? 'SHARD RECEIVED' : 'ALPHA RECEIVED' :
    d.state === 'complete' ? 'RUN COMPLETE' : d.state === 'credited' ? 'STEP CREDITED' : '';
}

type Action = 'howl'|'unlock'|'read'|'glow'|'inspect'|'call'|'king'|'hunt'|'den'|'mole';
type Advice = Omit<Notice,'action'> & { action?:Action };
type Row = Advice & { type: number; id?: string; day?: Shift };
type Navigation = {
  owner: () => PlayerState | null;
  inspect: (id: string) => void;
  call: (type:number) => void;
  overview: () => void;
};

function device(p:PlayerState, s:OwnedStruct):Notice {
  const kind = !s.built ? 'build' : s.typeId === 14 ? 'mine' : 'refine';
  const task = pow.active.find(t => t.playerId === p.playerId && t.objectId === s.id && t.kind === kind);
  return workNotice({
    leader:leader.isLeader, unlocked:wallet.unlocked, enabled:pow.settings.enabled, autoSubmit:pow.settings.autoSubmit,
    sending:task?.status === 'submitting', working:task?.status === 'hashing',
    finished:!!task && pow.enough(task),
    ready:!!task?.best && task.best.score <= pow.limitNow(task) && (!task.holdUntil || task.holdUntil <= live.height),
    blocked:!!task?.waits,
  });
}

const check:Advice = {title:'CHECKING TODAY',help:'Waiting for a current reading from the Den.',action:'read'};
const away:Advice = {title:'PACK AWAY',help:'Bring Sun Lion home to call more Kin.',action:'den'};

function advice(p: PlayerState, type:number, s: OwnedStruct|undefined, day: Shift|undefined):Advice {
  const mole = type === 14;
  if (!linkReady()) return {title:'LINK DOWN',help:'Today’s progress is unknown. I’ll check again when the link returns.',action:'read'};
  if (!p.planet || !p.fleet || p.planet.Planet.id !== p.planetId) return check;
  const pending = s ? outstanding(txq.jobs,p.playerId,'wake',s.id,p.readHeight) ??
    outstanding(txq.jobs,p.playerId,'claim',s.id,day?.height || p.readHeight) :
    outstanding(txq.jobs,p.playerId,'call',type,p.readHeight);
  if (pending && !(day?.receipt && freshDay(day))) return orderNotice(pending);
  if (s && !s.built) return device(p,s);
  if (day && !freshDay(day)) return check;
  if (day && payout(day,type)) {
    if (day.state === 'paid') return {title:payout(day,type), help:mole ?
      (p.ore ? '“Found one! Keep watch until Badger finishes forging.”' : '“My dig paid off! I’m off to polish my lucky spoon.”') :
      '“Fresh Alpha! Prowlers can’t touch it now.”', action:'inspect'};
    if (day.state === 'complete') return {title:'RUN COMPLETE',help:'All steps credited. I can’t confirm a payout yet.',action:'read'};
    return {title:'STEP CREDITED',help:mole ? '“Claws up! That’s my dig for today. Wake me again tomorrow.”' :
      '“One step hotter. The shard stays exposed until my last forge lands.”', action:'inspect'};
  }
  const rig = s && pow.rig(s.id);
  if (s && (!rig || rig.online !== s.online)) return check;
  const reason = rig && (rig.online ? rig.submission : rig.activation);
  if (reason === 'under_raid') return {title:'UNDER PROWL',help:'I have to wait for the raid to end. Check who’s overhead.',action:'den'};
  const empty = mole ? !num(p.planet.gridAttributes?.ore) : !p.ore;
  if (reason === 'no_ore' || empty) return mole ?
    {title:'EMPTY GROUND',help:'“Nothing left underfoot. Check Roam in the Den before we move on.”',action:'den'} :
    {title:'NEEDS A SHARD',help:'“Mole digs it up. I forge it into Alpha. Guard it right through my final forge!”',
      action:num(p.planet.gridAttributes?.ore) ? 'mole' : 'hunt'};
  if (s && day?.state === 'active') return rig?.job ? device(p,s) : check;
  if (s && day?.state !== 'ready') return check;
  if (!wallet.unlocked) return {title:'PAW LOCKED',help:'You can read the report. Unlock to give orders.',action:'unlock'};
  const t = typeOf(type);
  const gap = glowGap(p,s ? t.passiveDraw : t.buildDraw);
  if (gap || !p.online) return {title:'LOW GLOW',help:gap || 'Check your pack’s Glow before waking me.',action:'glow'};
  if (!s) {
    const why = buildBlock(p,t);
    if (why === 'PACK AWAY') return away;
    if (why === 'KING NAPS' || why === 'NO KING') return {title:why, help:'Sun Lion has to be here and awake before I can join.',action:'king'};
    if (why) return check;
    return {title:mole ? p.ore ? 'CALL MOLE' : 'CALL MOLE FIRST' : 'CALL BADGER', help:mole ?
      '“I can smell a shard! Call me, then wake me for a dig each day.”' :
      '“Call me to turn that shard into Alpha. Guard it until the final forge.”', action:'call'};
  }
  return {title:day?.restarted ? 'FRESH RUN' : 'READY TO WAKE',help:day?.restarted ?
    '“Back to the first step. We need one every day in a row.”' :
    mole ? '“Wake me to dig. One step a day, all in a row, brings up a shard!”' :
      '“Wake me to forge. Keep the shard safe right through the last step!”', action:'inspect'};
}

const label = (action:Action,type:number) => ({
  read:'CHECK AGAIN', howl:'OPEN HOWL', unlock:'UNLOCK PAW', glow:'CHECK GLOW',
  call:'REVIEW CALL', inspect:type === 14 ? 'SEE MOLE' : 'SEE BADGER',
  king:'SEE SUN LION', hunt:'SCOUT IN HUNT', den:'BACK TO DEN', mole:'FIND MOLE',
})[action];

/** One reader per mounted Den. The day and the receipt never cross profiles. */
export function dailyReport(ctx:Ctx, nav:Navigation) {
  const last = new Map<string,Shift>();
  let chief = '', signature = '', reading = false, checked = false, forgeFirst = false;
  let dlg:HTMLDialogElement | undefined;
  let resize:ResizeObserver | undefined;
  function read(p:PlayerState,s:OwnedStruct) {
    const kind = s.typeId === 14 ? 'mine' : 'refine';
    const target = {playerId:p.playerId,planetId:p.planetId,structId:s.id,kind} as const;
    const d = shiftOf(target,pow.currentRig(s.id),txq.jobs,linkReady() ? live.now() : 0,last.get(s.id));
    last.set(s.id,d);
    return d;
  }
  function row(p:PlayerState, type:number):Row {
    const s = [...p.structs.values()].find(x => x.typeId === type && !x.destroyed && x.locationId === p.planetId);
    const day = s?.built ? read(p,s) : undefined;
    return {type,id:s?.id,day,...advice(p,type,s,day)};
  }
  function close() {
    resize?.disconnect();
    dlg?.close(); dlg?.remove();
    dlg = undefined;
    signature = chief = '';
    reading = checked = false;
  }
  function act(r:Row) {
    const p = nav.owner();
    if (!p || p.playerId !== chief) return close();
    const current = row(p,r.type);
    if (current.id !== r.id || current.action !== r.action) return update();
    if (r.action === 'read') {
      if (reading) return;
      const here = dlg;
      reading = true;
      update();
      void empire.refresh(p.playerId).finally(() => {
        if (dlg === here) { reading = false; checked = true; update(); }
      });
      return;
    }
    if (r.action === 'mole') {
      const target = dlg?.querySelector<HTMLElement>('[data-worker="14"]');
      target?.scrollIntoView({block:'nearest'}); target?.focus({preventScroll:true});
      return;
    }
    close();
    switch (r.action) {
      case 'howl': ctx.howl(); break;
      case 'unlock': ctx.pact(); break;
      case 'glow': ctx.go('#/glow'); break;
      case 'inspect': if (r.id) nav.inspect(r.id); break;
      case 'call': nav.call(r.type); break;
      case 'king': if (p.fleet?.commandStruct && p.structs.has(p.fleet.commandStruct)) nav.inspect(p.fleet.commandStruct);
        else nav.call(1); break;
      case 'hunt': ctx.go('#/hunt'); break;
    }
  }
  function work(r:Row) {
    const d = r.day && freshDay(r.day) ? r.day : null;
    const paid = d?.state === 'paid';
    const type = r.type, first = type === 14;
    return h('article',{class:'ds-work'+(paid?' paid':''), 'data-key':type,'data-worker':type,tabIndex:-1},
      h('div',{class:'ds-name'},glyph(first?'dig':'forge',24),h('h3',null,beastName(type)),
        d && h('b',null,d.done+'/'+d.required, h('small',null,' DONE'))),
      d && steps(d),
      h('strong',null,paid && glyph('done',18),r.title),
      h('p',null,r.help),
      r.action && h('button',{type:'button',class:'ds-cta','data-action':r.action,
        disabled:r.action==='read' && reading, onclick:()=>act(r)},
        r.action==='read' && reading ? 'CHECKING…' : label(r.action,type),glyph('go',17)));
  }
  function update() {
    if (!dlg) return;
    const p = nav.owner();
    if (!p || p.playerId !== chief) return close();
    const linked = linkReady();
    const rows = [row(p,14),row(p,15)];
    // A shard at risk comes first on a phone. Keep both cards in place
    // through live repaints so the target can't change under a finger.
    if (!signature) {
      const [dig,forge] = rows;
      forgeFirst = linked && p.ore > 0 && !forge.day?.credited &&
        (forge.action === 'howl' || dig.action !== 'howl');
    }
    if (forgeFirst && matchMedia('(max-width:555px)').matches) rows.reverse();
    const days = rows.map(r=>r.day).filter((d):d is Shift=>!!d && freshDay(d));
    const settled = rows.every(r=>r.day && freshDay(r.day) && payout(r.day,r.type));
    const warning = !linked ? 'Link down. Live holdings and daily steps are unknown.' :
      p.ore > 0 && p.fleet?.status === 'away' ? 'Your pack is away. Prowlers can take exposed shards until the final forge.' :
      p.ore > 0 ? 'Guard exposed shards until the last forge is confirmed.' :
      settled ? 'Both Kin finished today’s work. See you tomorrow!' : '';
    const alpha = linked ? fmtAlpha(spendableAlpha(p)) : '—';
    const ground = p.planet && linked ? String(num(p.planet.gridAttributes?.ore)) : '—';
    const due = days[0]?.deadline || (linked ? (Math.floor(live.now()/86400000)+1)*86400 : 0);
    const left = due ? dayLeft(due - live.now()/1000).toLowerCase().replaceAll(' ','\u00a0') : '';
    const next = JSON.stringify([playerName(p),warning,linked,ground,p.ore,alpha,p.retained===null,due,left,reading,checked,
      ...rows.map(({day,...r})=>[r,day?.state,day?.done,day?.required])]);
    if (next === signature) return;
    signature = next;
    const stat = (icon:GlyphName,value:string,name:string) =>
      h('div',null,h('span',null,glyph(icon,21),value),h('small',null,name));
    const body = dlg.querySelector<HTMLElement>('.ds-body')!;
    dlg.querySelector('.ds-chief')!.textContent = playerName(p);
    dlg.querySelector('.ds-time')!.textContent = due ? 'Next day · '+resetTime(due)+' · '+left : 'Next day · 00:00 UTC';
    keepFocus(body,()=>stable(body,box=>box.append(
      h('div',{class:'ds-stats'},stat('dig',ground,'Underground'),stat('shard',linked ? String(p.ore) : '—','Exposed'),
        stat('alpha',alpha,p.retained===null ? 'Vault Alpha' : 'Alpha to spend')),
      warning && h('div',{class:'ds-alert',role:'status'},glyph(!linked || p.ore ? 'warn':'done',20),warning),
      h('div',{class:'ds-workers'},...rows.map(work)),
      checked && rows.some(r=>r.action==='read') ? h('p',{class:'ds-read',role:'status'},'Still waiting for confirmation. I’ll keep checking.') : '',
      h('div',{class:'ds-links'},
        h('a',{href:'#/rehearsal/den'},glyph('play',19),'Practice Dig & Forge'),
        h('button',{type:'button',onclick:()=>{close();nav.overview();}},glyph('den',20),'Den details')))));
  }
  function open() {
    const p = nav.owner();
    if (!p || dlg) return;
    chief = p.playerId;
    const art = h('canvas',{class:'ds-art','aria-hidden':'true'});
    const dialog = dlg = h('dialog',{class:'den-shift','aria-labelledby':'ds-title',
      oncancel:(e:Event)=>{e.preventDefault();close();},
      onkeydown:(e:KeyboardEvent)=>{if(e.key==='Escape') e.stopPropagation();}},
      h('header',null,h('div',null,h('span',{class:'ds-chief'}),h('h2',{id:'ds-title'},'DAILY REPORT')),
        h('button',{class:'x',type:'button','aria-label':'Close report',onclick:close},glyph('close',21))),
      h('div',{class:'ds-scroll'},art,h('div',{class:'ds-time'}),h('div',{class:'ds-body'})));
    document.body.append(dialog);
    update();
    dialog.showModal();
    void import('../art/shift').then(({drawShift})=>{
      if (dlg !== dialog) return;
      const draw = () => {
        const w = art.clientWidth, h = art.clientHeight, scale = Math.min(devicePixelRatio,2);
        if (!w || !h || !art.isConnected) return;
        art.width = Math.round(w*scale); art.height = Math.round(h*scale);
        const c = art.getContext('2d');
        if (c) { c.scale(scale,scale); drawShift(c,w,h); }
      };
      resize = new ResizeObserver(draw);
      resize.observe(art);
    }).catch(()=>{art.hidden = true;});
  }
  return {read,open,update,close,reset() { close(); last.clear(); }};
}
