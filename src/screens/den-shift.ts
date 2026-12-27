/* An owner-only report with a local delivery game. Live orders stay on
 * the Kin card or in the Call picker, where costs and reviews live. */
import './den-shift.css';
import { h, stable, keepFocus } from '../core/dom';
import { leader } from '../core/leader';
import { glyph, type GlyphName } from '../ui/glyphs';
import { empire, type PlayerState, type OwnedStruct } from '../game/empire';
import { buildBlock } from '../game/actions';
import { spendableAlpha } from '../game/funds';
import { resetTime, type Shift } from '../game/shift';
import { DAY, layRail, mailDay, trace } from '../game/shift-adventure';
import { freshDay, linkReady, linkStarting, mailStatus, ownsMail, todaysShift, worker, type MailStatus } from '../game/shift-live';
import { punchGold, punchMail, saveTrack, sessionMail, watchMail } from '../game/shift-shelf';
import { kinName } from '../game/kin-bonds';
import { readBook } from '../game/book';
import { goldPage, mailPage } from './den-shift-mail';
import { audio } from '../core/audio';
import type { ShiftArt } from '../art/shift';
import { dayLeft, outstanding, glowGap, orderNotice, workNotice, type Notice } from '../game/shift-status';
import { live } from '../chain/live';
import { num } from '../chain/lcd';
import { pow } from '../pow/pow';
import { howlSeconds } from '../pow/howl';
import { wallet } from '../wallet/wallet';
import { txq } from '../wallet/queue';
import { typeOf } from '../data/catalogue';
import { beastName, fmtAlpha, fmtSeconds } from '../lore';
import { playerName } from '../realm';
import type { Ctx } from './types';

export { freshDay, linkReady };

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
type Row = Advice & { type: number; id?: string; name:string; day?: Shift };
type Navigation = {
  owner: () => PlayerState | null;
  inspect: (id: string) => void;
  call: (type:number) => void;
  overview: () => void;
};

function device(p:PlayerState, s:OwnedStruct):Notice {
  const kind = !s.built ? 'build' : s.typeId === 14 ? 'mine' : 'refine';
  const task = pow.active.find(t => t.playerId === p.playerId && t.objectId === s.id && t.kind === kind);
  const finished = !!task && pow.enough(task);
  const ready = !!task?.best && task.best.score <= pow.limitNow(task) && (!task.holdUntil || task.holdUntil <= live.height);
  // Match the Den's estimate. It cannot predict a retry, an expired step
  // or the time it will take the world to confirm a submitted move.
  const seconds = finished && !ready && task.refusedAt == null && !task.holdUntil && !task.waits &&
    (task.status === 'idle' || task.status === 'hashing') ? howlSeconds(task) : null;
  const estimate = seconds !== null && Number.isFinite(seconds) && seconds >= 3 &&
    (!task?.deadline || live.now()/1000 + seconds < task.deadline) ? '~'+fmtSeconds(seconds) : '';
  return workNotice({
    leader:leader.isLeader, unlocked:wallet.unlocked, enabled:pow.settings.enabled, autoSubmit:pow.settings.autoSubmit,
    sending:task?.status === 'submitting', working:task?.status === 'hashing',
    finished, ready, estimate, calling:kind === 'build', blocked:!!task?.waits,
  });
}

const check:Advice = {title:'CHECKING TODAY',help:'Waiting for a current reading from the Den.',action:'read'};
const away:Advice = {title:'PACK AWAY',help:'Bring Sun Lion home to call more Kin.',action:'den'};

// Badger's strict schedule builds up to the cake on the Gold Pass.
function afterWork(mole:boolean,d:Shift):string {
  if (mole && d.required===3) return d.done===1 ?
    '“Found a spoon. Mine, I think. Wake me tomorrow to dig again.”' :
    '“Something shiny! One last dig tomorrow. I’ll bring the big spoon.”';
  if (!mole && d.required===6) {
    const line=[
      'First spark! Guard that shard. I’ve got five more shifts.',
      'The shard started humming. I’ve filed a duet request.',
      'Halfway! The crew voted on snacks. Cake won, six to zero.',
      'Cake ordered. Two shifts to go. Guard that shard!',
      'One more forge tomorrow! The cake is cooling on the windowsill.',
    ][d.done-1];
    if (line) return '“'+line+'”';
  }
  return mole ? '“Claws up! That’s my dig for today. Wake me again tomorrow.”' :
    '“One step hotter. The shard stays exposed until my last forge lands.”';
}

function advice(p: PlayerState, type:number, s: OwnedStruct|undefined, day: Shift|undefined):Advice {
  const mole = type === 14;
  if (linkStarting()) return check;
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
    if (!mole && !p.ore) return {title:'STEP CREDITED',
      help:'“Today’s spark still counts. Bring me another shard before the next forge!”',action:'hunt'};
    return {title:'STEP CREDITED',help:afterWork(mole,day),action:'inspect'};
  }
  const rig = s && pow.rig(s.id);
  if (s && (!rig || rig.online !== s.online)) return check;
  const reason = rig && (rig.online ? rig.submission : rig.activation);
  if (reason === 'under_raid') return {title:'UNDER PROWL',help:'I have to wait for the raid to end. Check who’s overhead.',action:'den'};
  const empty = mole ? !num(p.planet.gridAttributes?.ore) : !p.ore;
  if (reason === 'no_ore' || empty) return mole ?
    {title:'EMPTY GROUND',help:'“Nothing left underfoot. Check Roam in the Den before we move on.”',action:'den'} :
    {title:'NEEDS A SHARD',help:'“Bring a shard from Mole or a raid. Six daily forges in a row turn it into Alpha.”',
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
    if (why === 'KING ON THE WAY') return {title:why, help:'Wait for Sun Lion to arrive before calling more Kin.',action:'den'};
    if (why === 'KING NAPS' || why === 'NO KING') return {title:why, help:'Sun Lion has to be here and awake before I can join.',action:'king'};
    if (why) return check;
    return {title:mole ? p.ore ? 'CALL MOLE' : 'CALL MOLE FIRST' : 'CALL BADGER', help:mole ?
      '“I can smell a shard! Call me, then wake me to dig three days in a row.”' :
      '“Six daily forges in a row turn a shard into Alpha. Guard it until I finish.”', action:'call'};
  }
  return {title:day?.restarted ? 'FRESH RUN' : 'READY TO WAKE',help:day?.restarted ?
    '“Back to the first step. Wake me today to restart the '+(mole ? 'dig' : 'forge')+'.”' :
    mole ? '“Wake me to dig. I packed my lucky spoon.”' :
      day?.next===1 && day.required===6 ? '“Wake me six days in a row to forge Alpha. Guard that shard until I finish!”' :
      day?.next===day?.required ? '“Last forge! Wake me and guard the shard until my work lands.”' :
      '“Wake me for today’s forge. Miss a day and we start over!”', action:'inspect'};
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
  let view:'crew'|'mail'|'gold' = 'crew';
  let opened:number|null = null;
  let stopMail: (()=>void)|undefined;
  let stopAt = 0;
  let arrival=false;
  let drawing: {crew:ShiftArt; post:number; delivered:boolean} | undefined;
  let paintArt: (()=>void)|undefined;
  function read(p:PlayerState,s:OwnedStruct) {
    const d = todaysShift(p,s,last.get(s.id));
    last.set(s.id,d);
    return d;
  }
  function row(p:PlayerState, type:number):Row {
    const s = worker(p,type);
    const day = s?.built ? read(p,s) : undefined;
    const name=s && ownsMail(p) ? kinName(p.playerId,s.id,type) : beastName(type);
    return {type,id:s?.id,name,day,...advice(p,type,s,day)};
  }
  function close() {
    resize?.disconnect();
    stopMail?.(); stopMail = paintArt = undefined;
    drawing = undefined;
    opened = null; view='crew'; stopAt=0; arrival=false;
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
      case 'hunt': ctx.go('#/hunt/shards'); break;
    }
  }
  function work(r:Row) {
    const d = r.day && freshDay(r.day) ? r.day : null;
    const paid = d?.state === 'paid';
    const type = r.type, first = type === 14;
    const left=d ? d.required-d.done : 0;
    const run=d && left ? d.required+' days in a row · '+left+(left===1?' step':' steps')+' left' : '';
    return h('article',{class:'ds-work'+(paid?' paid':''), 'data-key':type,'data-worker':type,tabIndex:-1},
      h('div',{class:'ds-name'},glyph(first?'dig':'forge',24),h('h3',null,
        r.name!==beastName(type)?h('small',null,beastName(type)):null,r.name),
        d && h('b',null,d.done+'/'+d.required, h('small',null,' DONE'))),
      d && steps(d),
      run && h('div',{class:'ds-run'},run),
      h('strong',null,paid && glyph('done',18),r.title),
      h('p',null,r.help),
      r.action && h('button',{type:'button',class:'ds-cta','data-action':r.action,
        disabled:r.action==='read' && reading, onclick:()=>act(r)},
        r.action==='read' && reading ? 'CHECKING…' : label(r.action,type),glyph('go',17)));
  }
  function switchPage(next:typeof view,letter:number|null=null) {
    if (!dlg) return;
    opened=letter; view=next;
    update();
    const pane=dlg?.querySelector<HTMLElement>('.ds-scroll');
    if (pane) { pane.scrollTop=0; pane.focus({preventScroll:true}); }
  }
  // Always re-read on interaction. A turn from a previous day or another
  // Chief cannot rotate this day's board or punch a local souvenir.
  function currentMail() {
    const p=nav.owner(), day=linkReady() ? mailDay(live.now()) : 0;
    if (!dlg || !p || chief!==p.playerId || !ownsMail(p) || !day || stopAt!==day) { update(); return; }
    const days=[row(p,14).day,row(p,15).day].filter((d):d is Shift=>!!d && freshDay(d));
    return {p,days,day,...mailStatus(p,days,day)};
  }
  function turn(i?:number) {
    if (view!=='mail' || opened!==null) return;
    const s=currentMail();
    if (!s || s.delivered) return;
    const tracks=layRail(s.route,s.shelf.track,i);
    const solved=trace(s.route,tracks).delivered;
    saveTrack(chief,s.route,tracks);
    if (solved) {
      arrival=true;
      audio.coin();
      switchPage('mail');
    } else {
      audio.pop();
      update();
    }
  }
  function punch() {
    if (view!=='mail') return;
    const s=currentMail();
    if (!s || !s.delivered || !s.step || s.stamped) return update();
    if (punchMail(chief,s.p.planetId,s.day,s.days)) audio.click('stamp');
    switchPage('mail');
  }
  function openGold() {
    const s=currentMail();
    if (!s || !(s.gold || s.shelf.gold)) return update();
    if (s.gold && punchGold(chief,s.day,s.height)) audio.coin();
    switchPage('gold');
  }
  function mailButton(s:MailStatus|null) {
    const back=view!=='crew';
    return h('button',{class:'ds-switch',type:'button',disabled:!back && !s,'data-done':s?.done,
      onclick:()=>switchPage(back?'crew':'mail')},glyph(back?'back':'letter',19),
      h('span',null,back?'CREW':'SKY MAIL'),!back && s ? h('b',null,s.done+'/2') : null);
  }
  function update() {
    if (!dlg) return;
    const p = nav.owner();
    if (!p || p.playerId !== chief) return close();
    const linked = linkReady();
    const now=linked ? live.now() : 0, day=mailDay(now);
    const rows = [row(p,14),row(p,15)];
    const [dig,forge] = rows;
    // A shard at risk comes first on a phone. Keep both cards in place
    // through live repaints so the target can't change under a finger.
    if (!signature) {
      forgeFirst = linked && p.ore > 0 && !forge.day?.credited &&
        (forge.action === 'howl' || dig.action !== 'howl');
    }
    if (forgeFirst && matchMedia('(max-width:555px)').matches) rows.reverse();
    const days = rows.map(r=>r.day).filter((d):d is Shift=>!!d && freshDay(d));
    if (stopAt && stopAt!==day) { view='crew'; opened=null; }
    stopAt=day;
    const mail=day && ownsMail(p) ? mailStatus(p,days,day) : null;
    if (!mail) view='crew';
    if (opened!==null && !mail?.shelf.tickets[opened]) opened=null;
    const settled = rows.every(r=>r.day && freshDay(r.day) && payout(r.day,r.type));
    const needsShard = !p.ore && forge.day && freshDay(forge.day) && forge.day.done>0 && forge.day.done<forge.day.required;
    const warning = linkStarting() ? 'Checking your Den and today’s steps…' :
      !linked ? 'Link down. Live holdings and daily steps are unknown.' :
      p.ore > 0 && p.fleet?.status === 'away' ? 'Your pack is away. Prowlers can take exposed shards until the final forge.' :
      p.ore > 0 ? 'Guard your shards. They stay exposed until the final forge lands.' :
      needsShard ? 'No shards left. Dig or raid for one to keep your forge going.' :
      settled ? 'Both Kin finished today’s work. See you tomorrow!' : '';
    const alpha = linked ? fmtAlpha(spendableAlpha(p)) : '—';
    const ground = p.planet && linked ? String(num(p.planet.gridAttributes?.ore)) : '—';
    const due = days[0]?.deadline || (day ? (day+1)*DAY : 0);
    const left = due ? dayLeft(due - now/1000).toLowerCase().replaceAll(' ','\u00a0') : '';
    const temporary=sessionMail(chief);
    const next = JSON.stringify([playerName(p),warning,linked,ground,p.ore,alpha,p.retained===null,due,left,reading,checked,
      view,opened,mail?.shelf,mail?.height,temporary,...rows.map(({day,...r})=>[r,day?.state,day?.done,day?.required])]);
    if (next === signature) return;
    signature = next;
    const stat = (icon:GlyphName,value:string,name:string) =>
      h('div',null,h('span',null,glyph(icon,21),value),h('small',null,name));
    const body = dlg.querySelector<HTMLElement>('.ds-body')!;
    const digDay=dig.day && freshDay(dig.day) ? dig.day : null;
    const forgeDay=forge.day && freshDay(forge.day) ? forge.day : null;
    const paid=forgeDay?.state==='paid';
    const forgeScene=linked && (p.ore>0 || !!forgeDay?.credited);
    const d=forgeScene?forgeDay:digDay;
    const crew:ShiftArt={beat:paid?'finale':forgeScene?'forge':digDay?'dig':'wake',
      step:d?.done || 0,total:d?.required,mole:paid || !!digDay,badger:paid || !!forgeDay};
    drawing={crew,post:opened??mail?.route.post??0,delivered:!!mail?.delivered || opened!==null};
    dlg.dataset.page=view;
    dlg.querySelector('.ds-chief')!.textContent = playerName(p);
    dlg.querySelector('#ds-title')!.textContent = view==='gold' ? 'GOLD PASS' : view==='mail' ? 'SKY MAIL' : 'DAILY';
    dlg.querySelector('.ds-time')!.textContent = due ? 'Next day · '+resetTime(due)+' · '+left : 'Next day · 00:00 UTC';
    const toggle = dlg.querySelector<HTMLElement>('.ds-nav')!;
    stable(toggle,box=>box.append(mailButton(mail)));
    keepFocus(body,()=>stable(body,box=>{
      if (view==='gold') {
        const comic=readBook(chief).find(m=>m.kind==='forge');
        box.append(goldPage(playerName(p),temporary,comic?.height,()=>switchPage('crew')));
        return;
      }
      if (view==='mail' && mail) {
        box.append(h('div',{class:'dm-board'},...mailPage(mail,opened,temporary,{
          turn,punch,work:()=>switchPage('crew'),read:i=>switchPage('mail',i),
        })));
        return;
      }
      box.append(
        h('div',{class:'ds-stats'},stat('dig',ground,'Underground'),stat('shard',linked ? String(p.ore) : '—','Exposed'),
          stat('alpha',alpha,p.retained===null ? 'Vault Alpha' : 'Alpha to spend')),
        warning && h('div',{class:'ds-alert',role:'status'},glyph(linkStarting() ? 'wait' : !linked || p.ore || needsShard ? 'warn':'done',20),warning),
        mail?.gold ? h('button',{class:'ds-gold',type:'button',onclick:openGold},glyph('alpha',32),
          h('span',null,h('b',null,'CLAIM GOLD PASS'),h('small',null,'First recorded forge · Local souvenir')),glyph('go',21)) : '',
        h('div',{class:'ds-workers'},...rows.map(work)),
        checked && rows.some(r=>r.action==='read') ? h('p',{class:'ds-read',role:'status'},'Still waiting for confirmation. I’ll keep checking.') : '',
        mail ? h('button',{class:'ds-deliver',type:'button',onclick:()=>switchPage('mail')},
          glyph('letter',22),h('span',null,h('b',null,'SKY MAIL · ',mail.done,'/2'),h('small',null,
            mail.stamped ? 'Ticket stamped! Read the letter.' : mail.done===2 ? 'Both stamps earned. Punch your ticket!' :
            mail.delivered ? 'One Dig or Forge step earns the last stamp.' :
            mail.step ? 'Your step counted! Deliver today’s parcel.' : 'A new parcel puzzle for your break.')),glyph('go',17)) : '',
        h('div',{class:'ds-links'},
          h('a',{href:'#/rehearsal/den'},glyph('play',19),'Practice Dig & Forge'),
          h('button',{type:'button',onclick:()=>{close();nav.overview();}},glyph('den',20),'Den details'),
          mail?.shelf.gold ? h('button',{type:'button',class:'ds-keepsake',onclick:openGold},glyph('alpha',18),'My gold pass') : null));
    }));
    paintArt?.();
  }
  function open() {
    const p = nav.owner();
    if (!p || dlg) return;
    chief = p.playerId;
    const art = h('canvas',{class:'ds-art','aria-hidden':'true'});
    const dialog = dlg = h('dialog',{class:'den-shift','aria-labelledby':'ds-title',
      oncancel:(e:Event)=>{e.preventDefault();close();},
      onkeydown:(e:KeyboardEvent)=>{if(e.key==='Escape') e.stopPropagation();}},
      h('header',null,h('div',null,h('span',{class:'ds-chief'}),h('h2',{id:'ds-title'},'DAILY')),
        h('div',{class:'ds-nav'}),
        h('button',{class:'x',type:'button','aria-label':'Close report',onclick:close},glyph('close',21))),
      h('div',{class:'ds-scroll',tabIndex:-1},art,h('div',{class:'ds-time'}),h('div',{class:'ds-body'})));
    document.body.append(dialog);
    stopMail=watchMail(chief,update);
    update();
    dialog.showModal();
    let lastDraw='', frame=0;
    let train:Promise<typeof import('../art/shift-mail')> | undefined;
    const schedule=()=>{
      if (frame || dlg!==dialog) return;
      frame=requestAnimationFrame(()=>{
        frame=0;
        const w = art.clientWidth, height = art.clientHeight, scale = Math.min(devicePixelRatio,2);
        if (!w || !height || !art.isConnected || !drawing) return;
        const {crew,post,delivered}=drawing;
        const page=view;
        const key=JSON.stringify([w,height,scale,page,page==='crew'?crew:[post,delivered]]);
        if (lastDraw===key) return;
        lastDraw=key;
        const arrive=arrival && page==='mail' && delivered && !matchMedia('(prefers-reduced-motion: reduce)').matches;
        arrival=false;
        const render=(draw:(c:CanvasRenderingContext2D)=>void)=>{
          if(dlg!==dialog || key!==lastDraw) return;
          if (!art.hasAttribute('width') || art.width!==Math.round(w*scale)) art.width=Math.round(w*scale);
          if (art.height!==Math.round(height*scale)) art.height=Math.round(height*scale);
          const c = art.getContext('2d');
          if (c) { c.setTransform(scale,0,0,scale,0,0); draw(c); }
        };
        const unavailable=()=>{ if (key===lastDraw) art.hidden=true; };
        if (page==='crew') void import('../art/shift').then(({drawShift})=>render(c=>drawShift(c,w,height,crew))).catch(unavailable);
        else void (train??=import('../art/shift-mail')).then(({drawMail})=>{
          // A single short trip on delivery, no idle animation or background work.
          const start=performance.now();
          const ride=(time:number)=>{
            if (dlg!==dialog || key!==lastDraw || view!==page) return;
            const t=arrive && !document.hidden ? Math.min(1,Math.max(0,time-start)/530) : 1;
            render(c=>drawMail(c,w,height,post,delivered,page==='gold',t));
            if (t<1) requestAnimationFrame(ride);
          };
          ride(start);
        }).catch(unavailable);
      });
    };
    paintArt=schedule;
    resize = new ResizeObserver(schedule);
    resize.observe(art);
  }
  return {read,open,update,close,reset() { close(); last.clear(); }};
}
