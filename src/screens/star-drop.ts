import { h } from '../core/dom';
import { audio } from '../core/audio';
import { kinIcon } from '../ui/portrait';
import type { GamesMenu } from './den-games';
import { glyph } from '../ui/glyphs';
import { drawStarDrop, type DropRow } from '../art/star-drop';
import { dropDay, dropRecord, finishDrop, land, padX, starRun, STEPS, tally, watchDrops, type Catch } from '../game/star-drop';
import './star-drop.css';

/** This game lives inside an actual Mole's friendship visit. Being asleep
 * is fine. Losing the visit closes the game, including a paused run. */
export function starDrop(owner:string,name:string,available:()=>boolean,menu?:GamesMenu) {
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let day=dropDay(), pads=starRun(day);
  const rows:DropRow[]=[], hits:Catch[]=[];
  let frame=0, active=0, elapsed=0, phase=-1, previous=0;
  let saved=true;
  let mode:'intro'|'playing'|'pause'|'result'='intro';
  const canvas=h('canvas',{width:400,height:360,'aria-label':'Five catch pads. Drop the star down the dotted line.'});
  const ctx=canvas.getContext('2d')!;
  const top=h('strong',{class:'sd-tally'});
  const speech=h('span',{role:'status'});
  const prompt=h('div',{class:'sd-bubble'},h('b',null,name),speech);
  const hint=h('small',{class:'sd-hint'});
  const plaque=h('div',{class:'sd-plaque'});
  const go=h('button',{type:'button',class:'sd-go'});
  const pause=h('button',{type:'button',class:'sd-pause','aria-label':'Pause game',onclick:rest},glyph('pause',20));
  const closeButton=h('button',{type:'button',class:'sd-close','aria-label':menu?'Back to Kin Games':'Back to friend card',onclick:close},glyph('close',22));
  const field=h('div',{class:'sd-field'},canvas,plaque);
  const stats=h('div',{class:'sd-stats'});
  const controls=h('div',{class:'sd-controls'},go,pause,menu?.button);
  const sheet=h('dialog',{class:'sd-dialog','aria-label':'Star Drop with '+name},
    h('header',null,glyph('star',24),h('h2',null,'STAR DROP'),top,closeButton),
    field,h('div',{class:'sd-rail'},
      h('div',{class:'sd-host'},kinIcon(14,84,{seedFrom:name}),prompt),
      stats,controls,hint));
  function close() {
    stopScores();
    cancelAnimationFrame(frame);
    resize.disconnect();
    document.removeEventListener('visibilitychange',onHide);
    window.removeEventListener('blur',rest);
    if(sheet.open)sheet.close();
    sheet.remove();
  }
  function onHide(){if(document.hidden)rest();}
  function draw() {
    ctx.setTransform(canvas.width/400,0,0,canvas.height/360,0,0);
    drawStarDrop(ctx,rows,active,phase,elapsed,motion.matches);
  }
  const resize=new ResizeObserver(()=>{
    const scale=Math.min(2,devicePixelRatio||1);
    const w=Math.max(1,Math.round(canvas.clientWidth*scale));
    if(w!==canvas.width) {canvas.width=w;canvas.height=Math.round(w*.9);draw();}
  });

  function scores() {
    const book=dropRecord(owner,dropDay());
    const stat=(label:string,value:number|string)=>h('div',null,h('small',null,label),h('b',null,value));
    stats.replaceChildren(stat('TODAY',book.attempts?book.today:'—'),stat('BEST',book.best || (book.attempts?0:'—')),
      stat('RUNS TODAY',book.attempts));
  }
  function fresh() {
    if(menu)menu.button.hidden=true;
    mode='intro';active=elapsed=0;phase=-1;
    hits.length=0;
    day=dropDay();pads=starRun(day);
    rows.splice(0,rows.length,...pads.map(p=>({x:padX(p,0)})));
    speech.textContent='Catch my star! Tap when yellow meets the dotted line.';
    top.textContent='5 CATCHES';
    plaque.hidden=true;
    go.className='sd-go';go.textContent='START';pause.hidden=true;
    hint.textContent='Daily game · Local scores only';
    scores(); draw();
  }
  function press() {
    if(!available())return close();
    if(mode==='result')fresh();
    if(mode==='intro'||mode==='pause') {
      if(mode==='intro' && day!==dropDay())fresh();
      if(mode==='pause')scores();
      mode='playing';pause.hidden=false;plaque.hidden=true;plaque.className='sd-plaque';
      top.textContent=tally(hits).score+' PTS';
      go.textContent='DROP · '+(active+1)+' / 5';
      speech.textContent='Aim for yellow! Chain catches for bonus points.';
      hint.textContent=matchMedia('(pointer: coarse)').matches?'Tap the cave or the Drop button':'Tap the cave or press Space';
      previous=performance.now();frame=requestAnimationFrame(tick);
      go.focus({preventScroll:true});
      return;
    }
    if(phase!==-1)return;
    // Grade the pad where the player last saw it, even on slower devices.
    const x=rows[active].x, grade=land(x);
    const approaching=Math.abs(padX(pads[active],elapsed+.001)-200)<Math.abs(x-200);
    rows[active].grade=grade;
    const before=tally(hits);
    hits.push(grade);
    const {score,streak}=tally(hits);
    top.textContent=score+' PTS';
    speech.textContent=grade==='miss' ? (approaching?'Too soon! Let it reach the line.':'Just past it! Try a little earlier.') :
      (grade==='perfect'?'Perfect!':'Caught!')+' +'+(score-before.score)+(streak>1?' · '+streak+' in a row!':'');
    if(grade==='perfect')audio.bell(940,.08,.14);
    else if(grade==='good')audio.pop();
    else audio.thud();
    phase=0;
  }
  function finish() {
    if(!available())return close();
    mode='result';
    const {score,caught}=tally(hits);
    const result=finishDrop(owner,day,hits);
    saved=result.saved;
    scores();
    const headline=score===600?'FIVE PERFECT!':score>result.old.best && result.old.best?'NEW BEST!':
      result.old.attempts && score>result.old.today?'DAILY BEST!':caught>=4?'STAR CATCHER!':'SOFT LANDING';
    plaque.className='sd-plaque sd-result';plaque.hidden=false;
    plaque.replaceChildren(h('strong',null,headline),h('b',null,score+' PTS'),
      h('small',null,caught+' of 5 caught · '+hits.filter(g=>g==='perfect').length+' perfect'));
    speech.textContent=caught===5?'I’m naming this star after you. My spoon is jealous.':
      caught>=3?'We’ll have a night-light down here for weeks!':'Good thing I dug a really soft hole.';
    go.className='sd-go sd-again';go.textContent='PLAY AGAIN';
    pause.hidden=true;
    const gain=score-result.old.today;
    hint.textContent=!result.saved?'Score kept for this visit only':day!==dropDay()?'A new cave is ready!':
      !result.old.attempts?'★ Daily star earned · Den → Games':
      gain>0?'+'+gain+' over your previous best today':
      gain<0?-gain+' shy of today’s best':'New cave daily at 00:00 UTC';
    menu?.show();
  }
  function tick(now:number) {
    if(mode!=='playing'||!sheet.open)return;
    const dt=Math.max(0,(now-previous)/1000);
    previous=now;
    if(dt>.75 || document.hidden)return rest();
    elapsed+=dt;
    if(phase===-1)rows[active].x=padX(pads[active],elapsed);
    else {
      phase+=dt/.46;
      if(phase>=1){
        phase=-1; elapsed=0; active++;
        if(active===STEPS){draw();finish();return;}
        go.textContent='DROP · '+(active+1)+' / 5';
      }
    }
    draw();frame=requestAnimationFrame(tick);
  }
  function rest() {
    if(mode!=='playing')return;
    cancelAnimationFrame(frame);mode='pause';
    pause.hidden=true;go.textContent='RESUME';
    plaque.className='sd-plaque';plaque.hidden=false;
    plaque.replaceChildren(h('strong',null,'PAUSED'),h('small',null,'Your star can wait.'));
    go.focus({preventScroll:true});
  }
  sheet.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    if((e.key===' ' || e.key==='Enter') && e.target===go) {
      e.preventDefault();if(!e.repeat)press();
    }
    if(e.key.toLowerCase()==='p' && !e.repeat) {
      e.preventDefault();
      if(mode==='pause')press();else rest();
    }
  });
  sheet.addEventListener('cancel',e=>{e.preventDefault();close();});
  // A normal tap can last longer than the final perfect window. Score on
  // contact, once, including a finger held down through the next bounce.
  const targets:HTMLElement[]=[canvas,go];
  for(const target of targets) {
    let armed=false;
    target.addEventListener('pointerdown',e=>{
      if(!e.isPrimary || e.button!==0)return;
      armed=mode!=='playing' && target===go;
      if(mode==='playing'){
        e.preventDefault();
        go.focus({preventScroll:true});
        press();
      }
    });
    target.addEventListener('pointercancel',()=>{armed=false;});
    target.addEventListener('click',e=>{
      if(armed || (!e.detail && (target===go || mode==='playing')))press();
      armed=false;
    });
  }
  document.addEventListener('visibilitychange',onHide);
  window.addEventListener('blur',rest);
  document.body.append(sheet);
  sheet.showModal();fresh();resize.observe(canvas);go.focus({preventScroll:true});
  const stopScores=watchDrops(owner,()=>{
    if(!sheet.open)return;
    if(mode==='intro' && day!==dropDay())return fresh();
    scores();
    if(mode==='result' && saved && day!==dropDay())hint.textContent='A new cave is ready!';
  });
  return {close,sheet};
}
