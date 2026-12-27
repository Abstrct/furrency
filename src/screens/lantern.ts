import './lantern.css';
import type { Ctx, Screen } from './types';
import { h, toast } from '../core/dom';
import { playCovered } from '../core/play-focus';
import { audio } from '../core/audio';
import { wallet } from '../wallet/wallet';
import { readChief } from '../game/chief';
import { readHome, watchHome } from '../game/home';
import { invite, readFestival, saveLantern, sessionFestival, watchFestival, type Lantern } from '../game/lantern';
import { errands, homeward, quietOptions } from '../game/invitations';
import { drawLantern, shapes, seals, swatches } from '../art/paper-lantern';
import { paradeArt, paradeDuration, procession, village, type Village } from '../art/village';
import { glyph, type GlyphName } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { beastName } from '../lore';

function action(name:string,icon:GlyphName,fn:()=>void,style='') {
  return h('button',{type:'button',class:'ln-action '+style,onclick:fn},glyph(icon,20),name);
}
function link(name:string,icon:GlyphName,href:string,style='') {
  return h('a',{class:'ln-action '+style,href},glyph(icon,20),name);
}
function snapshot(state:Village) {
  const paper=h('canvas',{width:1800,height:1200});
  const c=paper.getContext('2d')!;
  procession(c,paper.width,paper.height,state);
  c.textAlign='center'; c.lineJoin='round';
  c.strokeStyle='#220e34'; c.lineWidth=15; c.font='124px Comic, sans-serif';
  c.strokeText('Lantern Night',900,161); c.fillStyle='#ffe671'; c.fillText('Lantern Night',900,161);
  c.font='45px Signs, sans-serif'; c.lineWidth=9;
  const text='FURRENCY   /   '+beastName(state.companion)+' & FRIENDS';
  const width=Math.ceil(c.measureText(text).width)+66;
  c.beginPath(); c.roundRect(900-width/2,1104,width,78,34);
  c.fillStyle='#301744'; c.fill(); c.lineWidth=5; c.strokeStyle='#ffcd62'; c.stroke();
  c.strokeStyle='#220e34';
  c.strokeText(text,900,1160); c.fillStyle='#fff8d2'; c.fillText(text,900,1160);
  paper.toBlob(file=>{
    if (!file) { toast('PHOTO UNAVAILABLE','warn'); return; }
    const url=URL.createObjectURL(file);
    h('a',{href:url,download:'Furrency-Lantern-Night.png'}).click();
    setTimeout(()=>URL.revokeObjectURL(url),20000);
  });
}

export function lantern(ctx:Ctx):Screen {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const current=()=>wallet.active?.playerId;
  let player=current();
  function load():Village {
    return {look:readChief(player),companion:readHome(player).companion,festival:readFestival(player)};
  }
  let state=load();
  let {selected,arrival}=homeward(ctx.param,state.festival.invited);
  let parade=false, frame=0, elapsed=paradeDuration, gone=false;
  let art:ReturnType<typeof paradeArt>|undefined;
  let painted='';
  const canvas=h('canvas',{class:'ln-art',role:'img'});
  const count=h('span',{class:'ln-count'});
  const live=h('p',{class:'sr',role:'status'});
  const title=h('header',null,link('Nook','back','#/nook','ln-back'),h('h1',null,'Lantern Night'), count);
  const panel=h('aside',{class:'ln-story','aria-label':'Lantern Night activities'});
  const dialog=h('dialog',{class:'ln-dialog'});
  const customize=action('My lantern','decor',design,'ln-design');
  const stops=errands.map(({place,x,y,id},i)=>h('button',{
    type:'button',class:'ln-stop','data-stop':id,style:{left:x*100+'%',top:y*100+'%'},
    onclick:()=>choose(i), 'aria-controls':'ln-chapter',
  },h('span',null,place)));
  const pins=h('div',{class:'ln-pins',role:'group','aria-label':'Choose a place'},stops,customize);
  const map=h('div',{class:'ln-map'},canvas,pins,
    h('div',{class:'ln-lights','aria-hidden':'true'},...Array.from({length:12},(_,i)=>h('i',{
      style:{left:((i*41+13)%97)+'%', top:((i*23+13)%95)+'%',animationDelay:-i*.61+'s'}
    }))));
  const el=h('section',{class:'screen lantern'},h('div',{class:'ln-layout'},h('div',{class:'ln-view'},title,map),panel),dialog,live);
  const ready=()=>state.festival.invited.length===errands.length;
  const invited=(i:number)=>state.festival.invited.includes(errands[i].id);
  function paint() {
    if(gone || !canvas.isConnected) return;
    const w=map.clientWidth,h=map.clientHeight;
    if(!w || !h) return;
    const dpr=Math.min(2,window.devicePixelRatio||1);
    // The labels carry selection. Reuse the painting while the player
    // browses houses, unless the scene or its bounds actually change.
    const key=parade?'':JSON.stringify([state,w,h,dpr]);
    if(key && painted===key) return;
    painted=key;
    const cw=Math.round(w*dpr),ch=Math.round(h*dpr);
    if(canvas.width!==cw || canvas.height!==ch) { canvas.width=cw; canvas.height=ch; }
    const c=canvas.getContext('2d')!;
    c.setTransform(dpr,0,0,dpr,0,0);
    if(!parade || elapsed===paradeDuration) art=undefined;
    else if(art?.backdrop.width!==w || art.backdrop.height!==h || art.design!==state.festival.lantern) {
      art=paradeArt(w,h,state.festival.lantern);
    }
    if(parade) procession(c,w,h,state,elapsed,art);
    else village(c,w,h,state);
  }
  const size=new ResizeObserver(paint);
  function choose(i:number, focus=false) {
    selected=(i+errands.length)%errands.length; arrival=false;
    audio.click(); render();
    if(focus) stops[selected].focus({preventScroll:true});
  }
  function showParade() {
    if(!ready()) return;
    cancelAnimationFrame(frame); parade=true;
    elapsed=reduced.matches?paradeDuration:0;
    audio.coin(); render();
    if(!elapsed) {
      const start=performance.now();
      function next(now:number) {
        if (!parade||gone) return;
        const duration=(now-start)/1000;
        if(reduced.matches || duration>=paradeDuration) { elapsed=paradeDuration; paint(); return; }
        const tick=Math.floor(duration*24)/24;
        if(tick>elapsed) {
          elapsed=tick;
          paint();
        }
        frame=requestAnimationFrame(next);
      }
      frame=requestAnimationFrame(next);
    }
    panel.querySelector('button')?.focus({preventScroll:true});
  }
  function backToVillage() {
    parade=false; arrival=false;
    cancelAnimationFrame(frame);
    render(); stops[selected].focus({preventScroll:true});
  }
  function render() {
    const active=errands[selected];
    const complete=ready(), done=invited(selected);
    const amount=state.festival.invited.length;
    const guest=parade?state.companion:active.guest;
    pins.hidden=parade;
    el.classList.toggle('ln-parade',parade);
    canvas.setAttribute('aria-label',parade?
      'Your Chief and '+beastName(guest)+' lead five friends under a sky of lanterns.':
      'Five floating islands. Your Chief and '+beastName(state.companion)+' wait in the square.');
    count.replaceChildren(glyph(complete?'done':'letter',19),amount+' / 5');
    count.setAttribute('aria-label',amount+' of 5 friends invited');
    stops.forEach((button,i)=>{
      button.setAttribute('aria-pressed',String(i===selected));
      button.setAttribute('aria-label',errands[i].place+', '+beastName(errands[i].guest)+(invited(i)?', invited':''));
      button.classList.toggle('lit',invited(i));
      button.tabIndex=i===selected?0:-1;
    });
    const line=parade?'“I made paper planes!” says Ferret. “It’s airmail!”':
      done?active.reply:selected===0?'“Five lost invitations. One gust. Apparently I’m the gust.”':
      '“'+active.clue+'”';
    const sub=parade?'PARADE LEADER':done?'INVITED · '+amount+' OF 5':active.place.toUpperCase();
    const headline=parade?beastName(guest):beastName(active.guest);
    const spare=errands.some(e=>e.guest===state.companion);
    const job=parade?(spare?'Your pal leads. Owl tagged along!':'All five are here. Your pal leads!'):complete?'The whole village is ready!':
      done?'A new lantern glows over '+active.place.toLowerCase()+'.':active.job;
    const next=errands.findIndex((_,i)=>!invited(i));
    const primary=parade?action('Save photo','camera',()=>snapshot(state),'ln-main'):
      complete?action('Start parade','star',showParade,'ln-main'):
      done?action('Next friend','go',()=>choose(next,true),'ln-main'):
      link(active.action,'play',active.route,'ln-main');
    const extra=parade?action('Replay','redo',showParade):done?link('Play again','arcade',active.route):
      action('By hand · No timer','letter',quiet,'ln-quiet');
    panel.replaceChildren(
      h('div',{class:'ln-guest'+(arrival&&done?' ln-arrive':'')},
        kinIcon(guest,162,{crown:parade,still:true}),
        h('div',null,h('small',null,sub),h('h2',{id:'ln-chapter'},headline))),
      h('p',{class:'ln-quote'},line),
      h('p',{class:'ln-job'},job),
      primary,
      h('div',{class:'ln-more'},extra,parade?action('Village','back',backToVillage):link('Raid practice','prowl','#/practice/lantern')),
      sessionFestival(player)?h('small',{class:'ln-alert'},'Progress is saved in this tab only.'):h('small',{class:'ln-note'},parade?'A Lantern Night keepsake · 1800 × 1200':amount?'Light all five lanterns to start the parade.':'Invite all five friends in any order. Take your time.'));
    live.textContent=headline+'. '+line+' '+job;
    paint();
  }

  function modal(name:string,...nodes:HTMLElement[]) {
    dialog.setAttribute('aria-label',name);
    dialog.replaceChildren(h('header',null,h('h2',null,name),action('Close','close',()=>dialog.close())),...nodes);
    dialog.showModal();
  }
  function quiet() {
    const ask=errands[selected];
    const result=h('p',{class:'ln-hint',role:'status'},'Choose the seal that matches the clue.');
    const match=h('div',{class:'ln-seals'},quietOptions(selected).map(choice=>h('button',{
      type:'button','aria-label':choice.stamp,onclick:()=>{
        if(choice.id!==ask.id) { result.textContent=ask.hint; audio.click(); return; }
        if(player!==current()) return;
        // The close handler reloads this view once and restores focus.
        invite(ask.id,player); arrival=true; audio.coin(); dialog.close('delivered');
      }
    },glyph(choice.emblem,44),choice.stamp)));
    modal('Hand delivery',h('div',{class:'ln-question'},kinIcon(ask.guest,92,{still:true}),h('p',null,ask.clue)),
      result,match);
  }
  function design() {
    const original=state.festival.lantern;
    const draft:Lantern={...original};
    const preview=h('canvas',{width:280,height:280,role:'img'});
    function refresh() {
      const c=preview.getContext('2d')!;
      c.clearRect(0,0,280,280); drawLantern(c,draft,140,124,199,true,61);
      preview.setAttribute('aria-label',[swatches[draft.color][0],shapes[draft.shape],seals[draft.mark][1]].join(' '));
      state={...state,festival:{...state.festival,lantern:draft}};
      paint();
    }
    const option=(field:keyof Lantern,label:string,labels:readonly string[])=>{
      const buttons=labels.map((name,i)=>{
        const select=()=>{
          draft[field]=i; audio.click();
          buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
          refresh();
        };
        const button=h('button',{type:'button',title:name,'aria-label':name,'aria-pressed':String(draft[field]===i),onclick:select},
          field==='shape'?name:field==='mark'?glyph(seals[i][0],25):h('i',{style:{background:swatches[i][1]}}));
        return button;
      });
      return h('div',{class:'ln-options',role:'group','aria-label':label},buttons);
    };
    const save=action('Hang my lantern','done',()=>{
      if(player===current()) saveLantern(draft,player);
      audio.coin(); dialog.close();
    },'ln-main');
    modal('My lantern',h('div',{class:'ln-editor'},preview,h('div',{class:'ln-palette'},
      option('shape','Shape',shapes),option('color','Color',swatches.map(s=>s[0])),
      option('mark','Emblem',seals.map(s=>s[1])),save)));
    refresh();
  }
  dialog.addEventListener('close',()=>{
    if(gone || dialog.open) return;
    const focus=document.activeElement;
    const restore=dialog.returnValue==='delivered'?'.ln-main':
      panel.contains(focus) ? (focus?.classList.contains('ln-quiet') ? '.ln-quiet' : '.ln-main') : null;
    dialog.returnValue='';
    state=load(); render();
    if(restore) panel.querySelector<HTMLElement>(restore)?.focus({preventScroll:true});
  });
  dialog.addEventListener('click',e=>{ if(e.target===dialog) dialog.close(); });
  function keys(e:KeyboardEvent) {
    if(gone || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || playCovered()) return;
    if(e.key==='Escape' && parade) { backToVillage(); return; }
    if(parade || !['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(e.key)) return;
    e.preventDefault(); choose(selected+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1),true);
  }
  function refresh() {
    if(gone || dialog.open) return;
    const focus=panel.contains(document.activeElement);
    state=load();
    if(!ready()) parade=false;
    render(); if(focus) panel.querySelector<HTMLElement>('.ln-main')?.focus({preventScroll:true});
  }
  function watch() {
    const festival=watchFestival(player,refresh), home=watchHome(player,refresh);
    return ()=>{festival();home();};
  }
  let off=watch();
  const unbind=wallet.onChange(()=>{
    if(player===current()) return;
    dialog.close(); off(); player=current(); off=watch();
    parade=arrival=false; cancelAnimationFrame(frame);
    state=load(); selected=homeward(undefined,state.festival.invited).selected; render();
  });
  render();
  return {el,title:'Lantern Night',enter(){
    size.observe(map); paint();
    document.addEventListener('keydown',keys);
    if(arrival) audio.coin();
  },leave(){
    gone=true; size.disconnect(); cancelAnimationFrame(frame);
    dialog.close(); off(); unbind(); document.removeEventListener('keydown',keys);
  }};
}
