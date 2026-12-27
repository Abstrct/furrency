import { h } from '../core/dom';
import { audio } from '../core/audio';
import { drawKin } from '../art/totem';
import { kinIcon } from '../ui/portrait';
import { glyph } from '../ui/glyphs';
import { kinGames } from '../game/kin-games/catalogue';
import { gameDay, recordBook } from '../game/kin-games/records';
import { readPoem } from '../game/kin-games/poem';
import { randomFor, type GameFactory, type GameOptions, type Point } from '../game/kin-games/play';
import './star-drop.css';
import './kin-game.css';

// Give touch players a useful second tip in place of keyboard shortcuts.
const tips:Record<number,string>={
  9:'Hold either side of the road to drive',
  6:'Answer in either order · Be quick for a bonus',
  15:'Tap the kettles from the recipe on top',
  11:'Glide near the shells without touching them',
  7:'Drag back along the ribbon to undo',
  10:'Tap a lane with a purple balloon',
  2:'Aim for the dotted line inside the ring',
  4:'Tap a red mark on the dotted path',
};
const cheers:Record<number,string>={
  9:'LOVE SENT!',6:'LOUD & CLEAR!',15:'TEA TIME!',11:'SPLASH!',
  7:'LIGHTS ON!',10:'CLEAR SKIES!',2:'SWEET DREAMS!',4:'BOOK RESCUE!',
};

export function visit(type:number,id:string,owner:string,name:string,available:()=>boolean,create:GameFactory) {
  const {title,color}=kinGames[type]!;
  const records=recordBook('kin-game.'+type);
  const touch=matchMedia('(pointer: coarse)');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const sound:GameOptions['sound']=cue=>{
    if(cue==='miss')audio.thud();
    else if(cue==='great')audio.coin();
    else if(cue==='good')audio.bell(800,.07,.13);
    else if(cue==='zap')audio.zap();
    else audio.pop();
  };
  const kin:GameOptions['kin']=(c,species,x,y,size,t,flip)=>{
    c.save();
    c.translate(x,y);
    if(flip)c.scale(-1,1);
    drawKin(c,species,0,0,size,{t,seed:species*13,still:motion.matches});
    c.restore();
  };
  let day=gameDay();
  const newRun=()=>create({kin,sound,random:randomFor(day,type),name,reduced:motion.matches,
    poem:type===9?readPoem(owner,id):[]});
  let game=newRun(), mode:'intro'|'playing'|'pause'|'result'='intro';
  let frame=0,previous=0;
  const canvas=h('canvas',{width:400,height:360,tabIndex:-1,'aria-label':title+' playfield'});
  const ctx=canvas.getContext('2d')!;
  const top=h('strong',{class:'sd-tally'});
  const speech=h('span',{role:'status'});
  const hint=h('small',{class:'sd-hint'});
  const plaque=h('div',{class:'sd-plaque',hidden:true});
  const stats=h('div',{class:'sd-stats'});
  // A final tap may replace the pad under a finger with PLAY AGAIN
  // before touchend. Only a press begun here can start a pointer replay.
  let armed=false;
  const go=h('button',{type:'button',class:'sd-go',onclick:(e:MouseEvent)=>{
    if(!e.detail || armed)play();
    armed=false;
  }},'START');
  go.addEventListener('pointerdown',()=>{armed=true;});
  go.addEventListener('pointercancel',()=>{armed=false;});
  const pause=h('button',{type:'button',class:'sd-pause',hidden:true,'aria-label':'Pause game',onclick:rest},glyph('pause',20));
  const closeButton=h('button',{type:'button',class:'sd-close','aria-label':'Back to friend card',onclick:close},glyph('close',22));
  const pads=h('div',{class:'kg-pads',hidden:true});
  const sheet=h('dialog',{class:'sd-dialog kg','data-type':type,'aria-label':title+' with '+name,style:{'--accent':color}},
    h('header',null,glyph('star',23),h('h2',null,title),top,closeButton),
    h('div',{class:'sd-field'},canvas,plaque),
    h('div',{class:'sd-rail'},
      h('div',{class:'sd-host'},kinIcon(type,94,{seedFrom:name}),h('div',{class:'sd-bubble'},h('b',null,name),speech)),
      stats,h('div',{class:'sd-controls'},go,pads,pause),hint));

  function draw(){
    ctx.setTransform(canvas.width/400,0,0,canvas.height/360,0,0);
    ctx.save();ctx.lineJoin=ctx.lineCap='round';
    game.draw(ctx);
    ctx.restore();
  }
  const resize=new ResizeObserver(()=>{
    const w=Math.max(1,Math.round(canvas.clientWidth*Math.min(2,devicePixelRatio||1)));
    if(w!==canvas.width){canvas.width=w;canvas.height=Math.round(w*.9);draw();}
  });
  function scores(){
    const book=records.read(owner,gameDay());
    const stat=(label:string,n:number|string)=>h('div',null,h('small',null,label),h('b',null,n));
    stats.replaceChildren(stat('TODAY',book.attempts?book.today:'—'),stat('BEST',book.best|| (book.attempts?0:'—')),
      stat('RUNS TODAY',book.attempts));
  }
  function caption(el:HTMLElement,value:string){
    if(el.textContent!==value)el.textContent=value;
  }
  function update(){
    caption(speech,game.say);
    caption(top,points());
    if(mode!=='playing')return;
    const touchHint=type===9 && game.buttons.length===1?'Take your time. The clock is paused.':
      type===9 && game.buttons[0]==='1 LETTER'?'Tap a bag · Heavier bags travel farther':
      type===4 && game.buttons.length===1?'Read the room, then tap '+game.buttons[0]:tips[type];
    caption(hint,touch.matches?touchHint:game.hint);
    for(let i=0;i<buttons.length;i++){
      const label=game.buttons[i],btn=buttons[i];
      // A tabbed-to button can disappear or become a different action in
      // the next room. Keep arrows and Space bound to the playfield.
      if(btn===document.activeElement && btn.textContent!==label)canvas.focus({preventScroll:true});
      if(btn.hidden===!!label)btn.hidden=!label;
      if(label)caption(btn,label);
    }
  }
  // Use persistent controls so a change of stage during a hold cannot
  // hand the release to a different button or swallow its pointer capture.
  const held=new Map<number,number>();
  const keys=new Map<string,()=>void>();
  let finger:number|undefined;
  let pos:Point={x:0,y:0};
  const buttons=Array.from({length:4},(_,i)=>{
    const b=h('button',{type:'button',class:'kg-action',hidden:true,'aria-keyshortcuts':String(i+1)});
    b.addEventListener('pointerdown',e=>{
      if(mode!=='playing'||e.button!==0)return;
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      held.set(e.pointerId,i);
      game.button(i,true);
    });
    const lift=(e:PointerEvent)=>{
      if(held.delete(e.pointerId))game.button(i,false);
    };
    b.addEventListener('pointerup',lift);
    b.addEventListener('pointercancel',lift);
    b.addEventListener('lostpointercapture',lift);
    b.addEventListener('click',e=>{
      if(mode==='playing' && e.detail===0){game.button(i,true);game.button(i,false);}
    });
    return b;
  });
  pads.append(...buttons);
  const point=(e:PointerEvent)=>{
    const r=canvas.getBoundingClientRect();
    return {x:400*(e.clientX-r.left)/r.width,y:360*(e.clientY-r.top)/r.height};
  };
  canvas.addEventListener('pointerdown',e=>{
    if(mode!=='playing'||e.button!==0||finger!==undefined)return;
    e.preventDefault();canvas.setPointerCapture(finger=e.pointerId);
    game.pointer?.('down',pos=point(e));
  });
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId===finger)game.pointer?.('move',pos=point(e));
  });
  canvas.addEventListener('pointerup',e=>{
    if(e.pointerId===finger){finger=undefined;game.pointer?.('up',point(e));}
  });
  function cancel(e:PointerEvent){
    if(e.pointerId===finger){finger=undefined;game.pointer?.('cancel',pos);}
  }
  canvas.addEventListener('pointercancel',cancel);
  canvas.addEventListener('lostpointercapture',cancel);
  function release(){
    if(finger!==undefined)game.pointer?.('cancel',pos);
    finger=undefined;
    for(const i of held.values())game.button(i,false);
    held.clear();
    for(const up of keys.values())up();
    keys.clear();
  }
  function points(){return game.score+(game.score===1?' PT':' PTS');}
  function controls(playing:boolean){
    armed=false;
    go.hidden=playing;pause.hidden=pads.hidden=!playing;
    (playing?canvas:go).focus({preventScroll:true});
  }
  function play(){
    if(!available())return close();
    if(mode==='playing')return;
    if(mode==='result' || (mode==='intro' && day!==gameDay())){
      day=gameDay();
      game=newRun();
    }
    scores();
    mode='playing';plaque.hidden=true;controls(true);update();draw();
    previous=performance.now();frame=requestAnimationFrame(tick);
  }
  function rest(){
    if(mode!=='playing')return;
    mode='pause';cancelAnimationFrame(frame);release();
    plaque.hidden=false;plaque.replaceChildren(h('strong',null,'PAUSED'));
    go.textContent='RESUME';controls(false);
  }
  function finish(){
    if(!available())return close();
    mode='result';release();
    const {old,saved}=records.finish(owner,day,game.score);
    scores();
    const gain=game.score-old.today;
    const title=old.best && game.score>old.best?'NEW BEST!':old.attempts && gain>0?'DAILY BEST!':
      game.score?cheers[type]:'ROUND OVER';
    plaque.hidden=false;
    plaque.replaceChildren(h('strong',null,title),h('b',null,points()),h('small',null,game.result));
    hint.textContent=!saved?'Score kept for this visit only':day!==gameDay()?'New challenge ready!':
      old.attempts && gain>0?'+'+gain+' over your previous best today':
      gain<0?-gain+' shy of today’s best':'New challenge daily at 00:00 UTC';
    go.textContent='PLAY AGAIN';controls(false);
  }
  function tick(now:number){
    if(mode!=='playing'||!sheet.open)return;
    let dt=Math.max(0,(now-previous)/1000);previous=now;
    if(dt>.75 || document.hidden)return rest();
    while(dt>0 && !game.done){
      const step=Math.min(dt,1/60);
      game.tick(step);dt-=step;
    }
    update();draw();
    if(game.done)return finish();
    frame=requestAnimationFrame(tick);
  }
  sheet.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape'||e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.repeat && (e.key==='Enter'||e.key===' ')){e.preventDefault();return;}
    if(e.key.toLowerCase()==='p'){
      e.preventDefault();
      if(!e.repeat){if(mode==='pause')play();else rest();}
      return;
    }
    if(mode!=='playing'||e.key==='Tab'||e.key==='Enter')return;
    const action=buttons.indexOf(e.target as HTMLButtonElement);
    if(e.key===' ' && e.target!==canvas && action<0)return;
    e.preventDefault();
    if(e.repeat||keys.has(e.code))return;
    const i=/^[1-4]$/.test(e.key)?Number(e.key)-1:e.key===' '?action:-1;
    if(i>=0 && i>=game.buttons.length)return;
    const toggle=(d:boolean)=>i<0?game.key?.(e.key,d):game.button(i,d);
    keys.set(e.code,()=>toggle(false));toggle(true);
  });
  sheet.addEventListener('keyup',e=>{
    e.stopPropagation();
    const up=keys.get(e.code);
    if(up){e.preventDefault();keys.delete(e.code);up();}
  });
  function hide(){if(document.hidden)rest();}
  function close(){
    cancelAnimationFrame(frame);release();resize.disconnect();
    document.removeEventListener('visibilitychange',hide);
    window.removeEventListener('blur',rest);
    if(sheet.open)sheet.close();
    sheet.remove();
  }
  sheet.addEventListener('cancel',e=>{e.preventDefault();close();});
  document.addEventListener('visibilitychange',hide);
  window.addEventListener('blur',rest);
  document.body.append(sheet);
  sheet.showModal();scores();update();
  hint.textContent='Daily game · Local scores only';
  resize.observe(canvas);draw();
  if(!document.fonts.check('20px Comic')) void document.fonts.load('20px Comic').then(()=>{
    if(sheet.open && mode==='intro')draw();
  }).catch(()=>{});
  go.focus({preventScroll:true});
  return {close,sheet};
}
