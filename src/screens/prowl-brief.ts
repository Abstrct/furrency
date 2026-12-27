import './prowl-brief.css';
import { h, stable } from '../core/dom';
import { drawCrossing, type Crossing } from '../art/prowl-sky';
import { glyph, type GlyphName } from '../ui/glyphs';
import { firstLook, flightArt, riskAtHome, pile } from '../game/raid-brief';
import type { OwnedStruct, PlayerState } from '../game/empire';
import type { Forecast } from '../game/war';
import type { TxJob } from '../wallet/queue';
import { raidWaitLabel, raidWaitText } from '../game/raid-orders';
import { alive, wyrmOf } from '../game/war';
import { playerName } from '../realm';
import { beastName } from '../lore';
import { pow } from '../pow/pow';
import { pendingHowlEta } from '../pow/howl';

const action=(cls:string,icon:GlyphName,label:string,click:()=>void,disabled=false)=>
  h('button',{type:'button',class:cls,onclick:click,disabled},glyph(icon,20),label);
const link=(cls:string,icon:GlyphName,label:string,href:string)=>
  h('a',{class:cls,href},glyph(icon,18),label);
const settings=()=>!pow.settings.enabled?'Howl off':!pow.settings.autoSubmit?'Auto claim off':'Howl + claim on';
export const settingsNote=()=>settings()+'. '+(pow.settings.enabled && pow.settings.autoSubmit ?
  'Keep the working tab open to claim automatically.' : 'Check Howl before you leave to finish the raid.');

/** A call in progress is visible in the Den, but it cannot fight yet.
 * Keep solo travel available even when the safest next step is at home. */
export function soloTip(p:PlayerState, device?:Device) {
  const king=wyrmOf(p);
  if(!king || !alive(king) || !king.online)return '';
  const pack=[...p.structs.values()].filter(s=>s.id!==king.id && !s.destroyed && s.type?.category==='fleet');
  if(pack.some(s=>alive(s) && s.online))return '';
  const guard=pack.find(s=>s.built && s.type?.canDefend) || pack.find(s=>s.type?.canDefend);
  const tip=guard?(guard.built?'Wake ':'Wait for ')+beastName(guard.typeId):'Call a guard';
  const eta = guard && !guard.built && device?.leader && device.unlocked && !device.paused
    ? pendingHowlEta(pow.active.find(t=>t.kind==='build' && t.playerId===p.playerId && t.objectId===guard.id))
    : '';
  return 'Your king fights alone. '+tip+(eta ? ' · '+eta : ' in your Den.');
}

type Device = {unlocked:boolean; leader:boolean; paused:boolean};
type Brief = {
  p:PlayerState; f:PlayerState; a?:OwnedStruct; t?:OwnedStruct; fc:Forecast|null; pulse:number;
  report:string; practice:string; current:string; village:boolean;
  stamp:string; refreshing:boolean; check:()=>void; send:()=>void; guard?:(()=>void);
  tactics:()=>void; arena:()=>void; howl:()=>void; unlock:()=>void;
  device:Device; job?:TxJob; message:string;
};

function ageLabel(readAt:number) {
  if(!readAt) return 'Time unknown';
  const s=Math.max(0,(Date.now()-readAt)/1000);
  return s<60?'Under 1m':s<3600?Math.floor(s/60)+'m ago':Math.floor(s/3600)+'h ago';
}

export function briefing() {
  const sky=h('canvas',{class:'rp-sky','aria-hidden':'true'});
  const head=h('header',{class:'rp-head'}), panel=h('div',{class:'rp-panel'}), labels=h('div',{class:'rp-names'});
  const signal=h('small',{class:'rp-note',role:'status'});
  const escort=h('strong',{class:'rp-escort',role:'status'});
  const el=h('section',{class:'raid-preview',hidden:true,'aria-label':'Raid preview'},
    h('div',{class:'rp-grid'},head,h('div',{class:'rp-art'},sky,labels,escort,signal),panel));
  let art:Crossing|undefined, key='';
  function draw() {
    if(el.hidden || !art || !sky.clientWidth || !sky.clientHeight) return;
    const w=sky.clientWidth,h=sky.clientHeight;
    const d=Math.min(devicePixelRatio||1,2,Math.sqrt(1_800_000/(w*h)));
    const next=JSON.stringify([w,h,d,art]);
    if(key===next) return;
    key=next;
    sky.width=Math.round(w*d);sky.height=Math.round(h*d);
    const c=sky.getContext('2d')!;
    c.setTransform(sky.width/w,0,0,sky.height/h,0,0);
    drawCrossing(c,w,h,art);
  }
  const size=new ResizeObserver(draw);
  size.observe(sky);
  function show(b:Brief) {
    const {p,f,job,device}=b, plan=firstLook(p,f,b.a,b.t,b.fc,b.pulse);
    el.hidden=false;el.dataset.state=plan.kind;
    if(signal.textContent!==b.message)signal.textContent=b.message;
    art=flightArt(p,f,plan.kind,b.a);
    const guarding=art.escort;
    stable(escort,row=>{
      if(guarding)row.append(glyph('guard',19),beastName(guarding)+' on guard');
    });
    stable(head,row=>{
      row.append(link('rp-report','back','Report',b.report),h('strong',null,'Raid preview'),
        b.village?link('rp-village','sky','Village','#/lantern'):link('rp-practice','pounce','Practice',b.practice));
    });
    stable(labels,row=>{
      for(const owner of [p,f]) {
        const name=playerName(owner);
        row.append(h('b',{title:name},name));
      }
    });
    stable(panel,body=>{
      const title=job?raidWaitLabel(job,device):plan.title;
      const aimedAtGuard=plan.kind==='guarded' && b.t && wyrmOf(f)?.defenders?.includes(b.t.id);
      const intro=job?raidWaitText(job,device):aimedAtGuard && b.fc?
        'Hit the guard first. '+b.fc.arm.charge+' Pulse · '+(b.fc.backMax?'Up to '+b.fc.backMax+' back':'No counter')+'.':
        plan.tip;
      const stamp=b.refreshing?'Checking…':[b.stamp,ageLabel(f.readAt)].filter(Boolean).join(' · ');
      const check=action('rp-stamp','redo',stamp,b.check,b.refreshing);
      check.setAttribute('aria-label','Refresh scout report · '+stamp);
      check.title='Check both Dens';
      body.append(
        h('div',{class:'rp-facts'},
          h('span',null,glyph('shard',18),f.planet?pile(f.ore)+' seen':'Loot unknown'),check),
        h('div',{class:'rp-plan',role:'status'},h('h1',null,title),
          !job && plan.detail && h('b',null,plan.detail),h('p',null,intro)));
      if(!job && plan.send) {
        const solo=soloTip(p,device);
        body.append(solo ? h('a',{class:'rp-risk rp-solo',href:'#/den'},glyph('guard',20),
          h('span',null,h('b',null,solo),p.ore?' '+riskAtHome(p.ore):''),glyph('go',18)) :
          h('div',{class:'rp-risk'},glyph('den',20),riskAtHome(p.ore)));
      }
      const tools=h('div',{class:'rp-tools'},
        action('tactic-open','hunt','Tactics',b.tactics),
        action('rp-howl','howl',settings(),b.howl),
        b.guard && !job && action('rp-guard','guard','Guard',b.guard));
      if(job) tools.firstChild?.remove();
      const next=job ? !device.unlocked? action('rp-go','lock','Open Paw',b.unlock):action('rp-go','redo','Check report',b.check,b.refreshing) :
        plan.kind==='elsewhere'?link('rp-go','prowl','Current raid',b.current):
        plan.kind==='no-den'||plan.kind==='missing'||plan.kind==='sleeping'?link('rp-go','den','My Den','#/den'):
        plan.kind==='self'?link('rp-go','hunt','Find another Den','#/hunt'):
        !plan.send?action('rp-go','redo','Check report',b.check,b.refreshing):
        !device.unlocked?action('rp-go','lock','Open Paw',b.unlock):
        action('rp-go rp-dispatch','prowl','Send pack',b.send);
      if(next.classList.contains('rp-dispatch')) {
        next.setAttribute('aria-haspopup','dialog');
        next.append(h('small',null,'Live · Review'));
      }
      body.append(tools,h('div',{class:'rp-actions'},action('rp-field','eye','Arena',b.arena),next));
    });
    draw();
  }
  return {el,show,stop(){ size.disconnect();sky.width=0; }};
}

/** A request always belongs to the actor, pair and location reviewed in
 * the dialog. A refreshed report can withdraw it while the player reads. */
export function choicePanel(changed:()=>void) {
  let pending:(()=>boolean)|undefined;
  const el=h('dialog',{class:'rp-choice','aria-labelledby':'rp-question',onkeydown:(e:KeyboardEvent)=>e.stopPropagation()});
  const close=()=>{pending=undefined;el.close();el.replaceChildren();};
  el.addEventListener('cancel',e=>{e.preventDefault();close();});
  function check() {
    if(!pending || pending()) return;
    close();changed();
  }
  function ask(kind:string,title:string,words:string[],label:string,valid:()=>boolean,go:()=>void) {
    if(el.open || !valid()) return;
    pending=valid;
    const cancel=action('rp-cancel','back','Go back',close);
    const confirm=action('rp-confirm','go',label,()=>{
      if(!el.open || !confirm.isConnected || pending!==valid) return;
      const ok=valid();
      close();
      if(ok) go();else changed();
    });
    el.dataset.action=kind;
    el.replaceChildren(h('small',null,'Live orders'),h('h2',{id:'rp-question'},title),
      ...words.map(text=>h('p',null,text)),h('div',null,cancel,confirm));
    el.showModal();cancel.focus({preventScroll:true});el.scrollTop=0;
  }
  return {el,ask,close,check};
}
