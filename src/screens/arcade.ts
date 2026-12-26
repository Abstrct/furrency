import './arcade.css';
import { h } from '../core/dom';
import { audio } from '../core/audio';
import { glyph } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { mountStage, type Scene, type StageCtl } from '../art/stage';
import { Fx } from '../art/fx';
import { cave, kitchen } from '../art/arcade';
import { BLOCKS, Cavern, DEPTH, FOOD, Lunch, WIDTH, replay } from '../game/arcade';
import { dailyBest, saveRun } from '../game/daily';
import { deliveryBest } from '../game/delivery';
import { flowerBest } from '../game/flowers';
import type { Ctx, Screen } from './types';

const scores = new Map<string,number>();
function best(key:string, candidate=0) {
  const storage='furrency.'+key+'.best'+(key==='rush'?'':'.v1');
  let record=scores.get(key) ?? 0;
  try {
    const n=Number(localStorage.getItem(storage));
    if (Number.isSafeInteger(n)&&n>record&&n<=1000000) record=n;
    if (candidate>record) localStorage.setItem(storage,String(candidate));
  } catch { /* Best for this visit. */ }
  scores.set(key,Math.max(record,candidate));
  return record;
}
const back = () => h('a',{href:'#/arcade',class:'ac-back'},glyph('back',18),'Arcade');
const posters = [
  ['delivery','Gust Ferret’s','Extremely Legal Delivery Service','40s · Flight','#71edff',deliveryBest],
  ['flowers','Boulder Boar’s','Bouquet','Cozy or timed','#ffb6df',flowerBest],
  ['arcade/lunch','Forge Badger’s','Mandatory Lunch Break','Timing','#ffb552',()=>best('lunch')],
  ['arcade/mole','Dig Mole','Goes Too Deep','Daily challenge','#c8a7ff',()=>best('mole')],
] as const;
function gallery():Screen {
  const el=h('section',{class:'screen scrolls ac-hall'},
    h('div',{class:'ac-wall'},
      h('header',null,h('h1',null,glyph('arcade',36),'Arcade'),h('a',{href:'#/nook'},glyph('nook',20),'My Nook')),
      h('div',{class:'ac-grid'},posters.map(([route,by,name,genre,color,record],i)=>{
        const today=i===3, points=today ? dailyBest()?.points : record();
        return h('a',{href:'#/'+route,class:'ac-poster ac-img'+i,style:{'--tone':color}},
          h('small',null,genre),points?h('span',null,(today?'Today ':'Best ')+points):null,
          h('div',null,h('b',null,by),h('strong',null,name),glyph('play',26)));
      })),
      h('a',{href:'#/rush',class:'ac-rush'},kinIcon(3,70,{still:true}),h('div',null,h('b',null,'Shard Rush'),h('small',null,'30s · Catch gems with Comet Fox')),best('rush')?'Best '+best('rush'):null,glyph('play',22)),
      h('footer',null,'Personal bests stay on this device. Arcade points are just for fun.')));
  return {el, title:'Arcade',leave(){}};
}
export function arcade(ctx:Ctx):Screen {
  const solo=ctx.param==='mole.me';
  const ghost=solo ? dailyBest() : replay(ctx.param);
  const mine=ctx.param==='mole' || solo || !!ghost;
  if (!mine && ctx.param!=='lunch') return gallery();
  const name=mine?'Goes Too Deep':'Mandatory Lunch Break';
  const key=mine?'mole':'lunch';
  let tunnel=new Cavern(ghost?.seed), lunch=new Lunch(), fx=new Fx(), stage:StageCtl|null=null;
  let mode:'start'|'play'|'pause'|'done'='start';
  let record=false, x=3;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const cache=new Map<string,HTMLCanvasElement>();
  const canvas=h('canvas',{class:'stage','aria-label':mine?'Dig down by choosing one of the three directions below.':'Tap to drop the next layer onto the sandwich.'});
  const score=h('b'), health=h('b'), progress=h('b');
  const hud=h('div',{class:'ac-hud'},h('span',null,'Points',score),h('span',null,mine?'Depth':'Layers',progress),
    h('span',null,mine?'Air':'Lives',health),h('button',{class:'ibtn','aria-label':'Pause',onclick:pause},glyph('pause',20)));
  const hint=h('p',{class:'ac-hint',role:'status'});
  const controls=h('div',{class:'ac-controls'});
  const buttons=[-1,0,1].map(d=>h('button',{class:'cbtn yellow',onclick:()=>dig(d)},h('b'),h('span')));
  const drop=h('button',{class:'cbtn yellow',onclick:stack});
  if (mine) controls.append(...buttons); else controls.append(drop);
  const board=h('div',{class:'ac-board'},hud,h('div',{class:'ac-window'},canvas),h('div',{class:'ac-foot'},controls,hint));
  const card=h('section',{class:'ac-card scrolls'});
  const el=h('div',{class:'screen ac-game'},board,card);

  function update() {
    score.textContent=String(mine?tunnel.points:lunch.points);
    progress.textContent=mine?tunnel.depth+'/'+DEPTH:lunch.layers.length+'/'+FOOD.length;
    health.textContent=String(mine?tunnel.air:lunch.chances);
    health.classList.toggle('ac-low',mine?tunnel.air<4:lunch.chances===1);
    if (mine) {
      buttons.forEach((btn,i)=>{
        const kind=tunnel.rows[tunnel.depth]?.[tunnel.position+i-1];
        btn.disabled=!kind;
        const item=BLOCKS[kind];
        btn.firstElementChild!.textContent=['↙','↓','↘'][i]+' '+(item?.word??'Wall');
        btn.lastElementChild!.textContent=item?item.points+' pts · '+(item.air>0?'+':'')+item.air+' air':'';
        btn.setAttribute('aria-label',['Left','Down','Right'][i]+(item?', '+item.word+' '+item.points+' points, '+item.air+' air':' wall'));
        btn.className='cbtn '+(kind==='air'?'cyan':item&&tunnel.air+item.air<=0&&tunnel.depth+1<DEPTH?'pink':'yellow');
      });
      hint.textContent=ghost?'Chase the white dots · Beat '+ghost.points+' points':tunnel.air<4?'Air is low! Aim for blue bubbles.':'Reach layer 36 · Tap a tile or use ← ↓ →';
    } else {
      drop.textContent='Drop '+(FOOD[lunch.layers.length]??'');
      hint.textContent='Tap or press Space · Aim for the green mark';
    }
  }
  function dig(dir:number) {
    if (mode!=='play'||!stage) return;
    const block=tunnel.step(dir);
    if (!block) return;
    const {w,h}=stage.size(), cell=Math.min(w/(WIDTH+.14),h/4.32);
    const cx=w*.5+(tunnel.position-3)*cell;
    if (block==='air') audio.pop();
    else if (block==='stone') { audio.thud(); stage.shake(6,170); }
    else if (block==='clay') audio.dig();
    else audio.coin();
    if (!reduced.matches) {
      fx.sparks(cx,cell*1.7,9,block==='air'?'#44ffff':'#ffce67',120);
      fx.word(block==='air'?'+5 AIR':'+'+BLOCKS[block].points,cx,cell*1.35,'#fff',Math.min(cell*.48,32));
    }
    if (tunnel.ended) finish(tunnel.points); else update();
  }
  function stack() {
    if(mode==='play' && !mine && lunch.drop()) audio.click();
  }
  const scene:Scene={
    draw(c,w,h,t,dt,hits) {
      if (mine) {
        x+=(tunnel.position-x)*(reduced.matches?1:1-Math.exp(-dt*32));
        cave(c,w,h,t,tunnel,ghost?.positions??[],hits,cache,x);
      } else {
        const result=lunch.tick(dt);
        if(result) {
          if(result==='miss') { audio.thud(); stage?.shake(7,200); }
          else audio.bell(380+lunch.layers.length*60,.15,.45);
          if (!reduced.matches) {
            const y=h*(.9-lunch.layers.length/21);
            fx.word(result==='miss'?'OOPS!':result==='nice'?'+30':'PERFECT!  +100',w*.5,y,'#fff',Math.min(w*.075,34));
            if(result==='perfect') fx.sparks(lunch.top.x*w,y,14,'#ffef93',180);
          }
          if (lunch.ended) { finish(lunch.points); return; }
          update();
        }
        kitchen(c,w,h,t,lunch,cache);
      }
      fx.draw(c,dt);
    },
    pick(hit) { if(mine && hit) dig(Number(hit.id)); },
  };
  if(!mine) canvas.onpointerdown=e=>{ if(e.button===0)stack(); };
  function finish(points:number) {
    if (mine) saveRun(tunnel);
    record=points>best(key,points);
    if (mine?tunnel.won:lunch.finished) audio.howl(.06); else audio.pop();
    menu('done');
  }
  async function invite() {
    const url=location.origin+location.pathname+'#/arcade/mole.'+tunnel.seed+'.'+tunnel.path;
    const sent=h('small',{role:'status'},'Challenge copied. Share it with a friend!');
    const btn=card.querySelector('.ac-share')!;
    btn.nextElementSibling?.remove();
    try { await navigator.clipboard.writeText(url); btn.after(sent); }
    catch {
      const field=h('input',{readOnly:true,value:url,'aria-label':'Copy your challenge link'});
      btn.after(field);field.focus();field.select();
    }
  }
  function menu(state:'start'|'pause'|'done') {
    stage?.dispose();stage=null;mode=state;
    card.hidden=false;board.hidden=true;
    const done=state==='done', paused=state==='pause';
    const go=h('button',{class:'cbtn yellow ac-start',onclick:start},glyph('play',22),done?'Play again':paused?'Resume':mine?'Start digging':'Make lunch');
    const heading=paused?'Paused':done?mine?tunnel.won?'Rock bottom!':'Out of air!':lunch.finished?'Lunch is served!':'Floor sandwich!':name;
    const summary=mine?tunnel.depth+' / '+DEPTH+' layers · '+tunnel.fossils+' fossils':lunch.layers.length+' layers · '+lunch.perfect+' perfect';
    const points=mine?tunnel.points:lunch.points;
    card.replaceChildren(h('div',{class:'ac-paper'},
      h('div',{class:'ac-cover ac-img'+(mine?3:2)},back()),
      h('div',{class:'ac-info'},
        h('small',null,done?(record?'New best! · ':'')+points+' points':mine?ghost?solo?'Your best run':'Friend challenge':'Daily cave · Dig Mole':'Forge Badger’s'),
        h('h1',null,heading),
        h('p',null,done?summary:mine?'Dig down 36 layers. Collect jewels and spiral fossils. Blue bubbles refill your air. Red choices end the run.':'Drop each layer over the green mark. A perfect hit widens your sandwich. Miss three times and Badger goes hungry.'),
        mine&&ghost?h('b',null,done?(points===ghost.points?'Tied with ':points>ghost.points?'You beat ':'Try to beat ')+ghost.points+' points':'Follow the white dots or find your own path to beat '+ghost.points+' points.'):null,
        go,
        done&&mine?h('div',{class:'ac-invite'},h('button',{class:'cbtn cyan ac-share',onclick:invite},glyph('copy',18),'Copy challenge')):null,
        done&&mine?h('a',{href:'#/nook/post.mole.'+tunnel.seed+'.'+tunnel.path},ghost&&!solo?'Send a rematch by postcard':'Put this run on a postcard'):null,
        !paused&&mine&&!ghost&&dailyBest()?h('a',{href:'#/arcade/mole.me'},'Race my best today · '+dailyBest()?.points):null,
        h('footer',null,'Best '+best(key)+' on this device · '+(mine?done?'Links include only the cave and moves.':'Tap or use ← ↓ →':'Tap or press Space')),
        ghost?h('a',{href:'#/arcade/mole'},'Today’s cave'):null)));
    card.scrollTop=0;
    if (state!=='start') go.focus({preventScroll:true});
  }
  function start() {
    if (mode==='done') {
      tunnel=new Cavern(ghost?.seed);lunch=new Lunch();x=3;fx=new Fx();
    }
    mode='play';card.hidden=true;board.hidden=false;
    update(); stage=mountStage(canvas,scene,key);audio.pop();
    (mine?buttons[1]:drop).focus({preventScroll:true});
  }
  function pause() { if(mode==='play') menu('pause'); }
  function keys(e:KeyboardEvent) {
    if(document.querySelector('.veil')||e.ctrlKey||e.metaKey||e.altKey||e.target instanceof HTMLInputElement) return;
    if(e.key==='Escape') { if(mode==='play') pause(); else ctx.go('#/arcade'); return; }
    if(mode!=='play') return;
    if(e.key==='p') pause();
    if(mine) {
      const index=['ArrowLeft','ArrowDown','ArrowRight'].indexOf(e.key);
      if(index!==-1) {e.preventDefault();if(!e.repeat)dig(index-1);}
    } else if(e.code==='Space' && (e.target===drop||!(e.target instanceof HTMLButtonElement))) {
      e.preventDefault();if(!e.repeat)stack();
    }
  }
  const cover=new MutationObserver(()=>{if(document.querySelector('.veil')) pause();});
  cover.observe(document.body,{childList:true});
  function hidden(){ if(document.hidden) pause(); }
  document.addEventListener('visibilitychange',hidden);
  window.addEventListener('blur',pause);
  document.addEventListener('keydown',keys);
  menu('start');
  return {el,title:name,leave(){
    stage?.dispose(); cover.disconnect();
    document.removeEventListener('visibilitychange',hidden);
    window.removeEventListener('blur',pause);
    document.removeEventListener('keydown',keys);
  }};
}
