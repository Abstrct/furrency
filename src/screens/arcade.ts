import './arcade.css';
import { iceDraft, watchIce } from '../game/icebox-storage';
import { wallet } from '../wallet/wallet';
import { errand } from './errand';
import { h } from '../core/dom';
import { audio } from '../core/audio';
import { playCovered, watchPlayFocus } from '../core/play-focus';
import { glyph } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { mountStage, type Scene, type StageCtl } from '../art/stage';
import { Fx } from '../art/fx';
import { blockStamp, cave, kitchen } from '../art/arcade';
import { AIR_BONUS, BLOCKS, BOTTOM_BONUS, Cavern, DEPTH, FOOD, Lunch, WIDTH, inspectRun, type Landing } from '../game/arcade';
import { dailyBest, latestRun, saveRun } from '../game/daily';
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
const arrows = ['↙', '↓', '↘'], directions = ['Left', 'Down', 'Right'];

function coach(last: Landing | null) {
  if (!last) return 'Tap or press Space when the line hits the center';
  if (last.timing === 'perfect') return 'Perfect! +100 · Keep aiming for the center';
  const label = last.missed ? last.close ? 'Just missed' : 'Miss' : last.close ? 'Almost perfect! +30' : 'Nice! +30';
  return label + (last.timing === 'early' ? ' · Early, wait a beat' : ' · Late, tap sooner');
}

function receipt(run: Cavern) {
  const { items, loot, bottom, reserve } = run.breakdown();
  const cell = (title:string,value:number) => h('div',null,h('strong',null,value),title);
  return h('section', {class:'ac-haul','aria-label':'Score breakdown'},
    h('div', {class:'ac-split'}, cell('Tiles',loot), cell('Bottom',bottom), cell(run.air+' air × '+AIR_BONUS,reserve)),
    h('details',null, h('summary',null,'Tile scores'),
      h('ul',null,items.map(({kind,count,points})=>h('li',null,
        blockStamp(kind),h('strong',null,BLOCKS[kind].word),count+' × '+BLOCKS[kind].points,h('b',null,points)))),
      run.won ? null : h('p',null,'Reach layer '+DEPTH+' for '+BOTTOM_BONUS+' points plus '+AIR_BONUS+' per air left.')));
}

/** A complete path with one selectable stamp per layer. No timed playback, no changes to the live run. */
function study(dialog: HTMLDialogElement, run: Cavern, heading: string, play: () => void) {
  const steps = h('div', {class:'ac-stamps scrolls', role:'group','aria-label':'Choose a layer'});
  const row = h('div', {class:'ac-strip','aria-hidden':'true'});
  const detail = h('div',{class:'ac-where',role:'status'});
  let current = 0;
  const select = (i: number) => {
    current = i;
    const move = run.moves[i], block = BLOCKS[move.kind];
    tiles.forEach((tile,n) => {
      tile.setAttribute('aria-pressed',String(n === i));
      tile.tabIndex = n === i ? 0 : -1;
    });
    row.replaceChildren(...run.rows[i].map((kind,x) => h('div',{class:x===move.x?'chosen':''},blockStamp(kind))));
    detail.replaceChildren(h('strong',null,'Layer '+(i+1)+' · '+directions[move.delta+1]+' · '+block.word),
      h('span',null,'+'+block.points+' pts'+(move.bonus?' + '+move.bonus+' bonus':'')+' · '+move.air+' air left'));
  };
  const tiles = run.moves.map(({kind,delta,air},i) => h('button',{
    type:'button', 'aria-label':'Layer '+(i+1)+', '+directions[delta+1]+', '+BLOCKS[kind].word+', '+air+' air left',
    onclick:()=>select(i),
  },blockStamp(kind),h('span',null,i+1),h('b',null,arrows[delta+1])));
  steps.append(...tiles);
  steps.addEventListener('keydown',e=>{
    const col = getComputedStyle(steps).gridTemplateColumns.split(' ').length;
    const target: Record<string,number> = {
      ArrowLeft:current-1,ArrowRight:current+1,ArrowUp:current-col,ArrowDown:current+col,Home:0,End:tiles.length-1,
    };
    if (!Object.hasOwn(target,e.key)) return;
    e.preventDefault();
    select(Math.max(0,Math.min(target[e.key],tiles.length-1))); tiles[current].focus();
  });
  dialog.replaceChildren(
    h('header',null,h('div',null,h('h2',null,heading),run.depth+' layers · '+run.points+' points'),
      h('button',{class:'ibtn','aria-label':'Close route',onclick:()=>dialog.close()},glyph('close'))),
    h('div',{class:'ac-inspect'},row,detail), steps,
    h('button',{class:'cbtn yellow ac-race',onclick:()=>{dialog.close();play();}},glyph('play',18),'Start digging'));
  select(0);
  dialog.showModal();
}
const posters = [
  ['delivery','Gust Ferret’s','Extremely Legal Delivery Service','40s · Flight','#71edff',deliveryBest],
  ['flowers','Boulder Boar’s','Bouquet','Cozy or timed','#ffb6df',flowerBest],
  ['arcade/lunch','Forge Badger’s','Mandatory Lunch Break','Timing','#ffb552',()=>best('lunch')],
  ['arcade/mole','Dig Mole','Goes Too Deep','Daily challenge','#c8a7ff',()=>best('mole')],
] as const;
function gallery():Screen {
  const rink=h('small');
  const el=h('section',{class:'screen scrolls ac-hall'},
    h('div',{class:'ac-wall'},
      h('header',null,h('h1',null,glyph('arcade',36),'Arcade'),h('a',{href:'#/nook'},glyph('nook',20),'My Nook')),
      h('div',{class:'ac-season'},
        h('a',{class:'ac-night ac-ice',href:'#/curling'},glyph('pounce',32),h('span',null,'Star Curling',
          rink),glyph('go',23)),
        h('a',{class:'ac-night',href:'#/lantern'},glyph('star',32),h('span',null,'Lantern Night',h('small',null,'Five invitations · One parade')),glyph('go',23))),
      h('div',{class:'ac-grid'},posters.map(([route,by,name,genre,color,record],i)=>{
        const today=i===3, points=today ? dailyBest()?.points : record();
        return h('a',{href:'#/'+route,class:'ac-poster ac-img'+i,style:{'--tone':color}},
          h('small',null,genre),points?h('span',null,(today?'Today ':'Best ')+points):null,
          h('div',null,h('b',null,by),h('strong',null,name),glyph('play',26)));
      })),
      h('a',{href:'#/rush',class:'ac-rush'},kinIcon(3,70,{still:true}),h('div',null,h('b',null,'Shard Rush'),h('small',null,'30s · Catch gems with Comet Fox')),best('rush')?'Best '+best('rush'):null,glyph('play',22)),
      h('footer',null,'Personal bests stay on this device. Arcade points are just for fun.')));
  let owner=wallet.active?.playerId;
  function status() {
    rink.textContent=iceDraft(owner)?'Resume your rink':'Solo or co-op · Light the sky';
  }
  status();
  let unwatch=watchIce(owner,status);
  const off=wallet.onChange(()=>{
    if(owner===wallet.active?.playerId)return;
    unwatch();
    owner=wallet.active?.playerId;
    status();unwatch=watchIce(owner,status);
  });
  return {el,title:'Arcade',leave(){off();unwatch();}};
}
export function arcade(ctx:Ctx):Screen {
  const latest=ctx.param==='mole.last', solo=ctx.param==='mole.me'||latest;
  const code = latest ? latestRun()?.code : solo ? dailyBest()?.code : ctx.param;
  const ghost=inspectRun(code);
  const trail=ghost?.moves.map(m=>m.x)??[];
  const mine=ctx.param==='mole' || ctx.param==='lantern-mole' || solo || !!ghost;
  if (!mine && ctx.param!=='lunch' && ctx.param!=='lantern-lunch') return gallery();
  const task=errand(ctx,mine?'mole':'lunch');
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
  const route=h('dialog',{class:'ac-route','aria-label':'Cave route'});
  const el=h('div',{class:'screen ac-game'},board,card,route);

  function update() {
    score.textContent=String(mine?tunnel.points:lunch.points);
    progress.textContent=mine?tunnel.depth+'/'+DEPTH:lunch.layers.length+'/'+FOOD.length;
    health.textContent=String(mine?tunnel.air:lunch.chances);
    health.classList.toggle('ac-low',mine?tunnel.air<4:lunch.chances===1);
    if (mine) {
      let safe = false;
      buttons.forEach((btn,i)=>{
        const dig=tunnel.preview(i-1);
        btn.disabled=!dig;
        const item=dig&&BLOCKS[dig.kind];
        if (dig && !dig.endsRun) safe = true;
        btn.firstElementChild!.textContent=arrows[i]+' '+(item?.word??'Wall');
        const result=dig?.endsRun?'Ends run':dig?.bonus?'Bottom':dig?.air+' air left';
        btn.lastElementChild!.textContent=dig&&item?(item.points+dig.bonus)+' pts · '+result:'';
        btn.setAttribute('aria-label',directions[i]+(item&&dig?', '+item.word+' '+(item.points+dig.bonus)+' points, '+dig.air+' air left'+(dig.endsRun?', ends run':dig.bonus?', reaches bottom':''):' wall'));
        btn.className='cbtn '+(dig?.kind==='air'?'cyan':dig?.endsRun?'pink':'yellow');
      });
      hint.textContent=!safe?'Last dig! Pick the biggest payout.':tunnel.depth+1===DEPTH?'Final step! Points include bottom and air bonuses':
        tunnel.air<4?'Low air! Look for a +5 bubble':ghost?'Chase the dots · Beat '+ghost.points+' points':'Reach layer 36 · Tap a tile or use ← ↓ →';
    } else {
      drop.textContent='Drop '+(FOOD[lunch.layers.length]??'');
      hint.textContent=coach(lunch.last);
    }
  }
  function dig(dir:number) {
    if (mode!=='play'||!stage) return;
    const block=tunnel.step(dir);
    if (!block) return;
    task?.advance();
    const {w,h}=stage.size(), cell=Math.min(w/(WIDTH+.14),h/4.32);
    const cx=w*.5+(tunnel.position-3)*cell;
    if (block==='air') audio.pop();
    else if (block==='stone') { audio.thud(); stage.shake(6,170); }
    else if (block==='clay') audio.dig();
    else audio.coin();
    if (!reduced.matches) {
      // The next choice is immediately playable. Pop the score into the empty
      // space beside Mole, never over another choice or a previous burst.
      fx.bits.length = 0;
      const side = cx + (tunnel.position <= 3 ? 1.4 : -1.4) * cell;
      fx.sparks(side,cell*.8,5,block==='air'?'#44ffff':'#ffce67',65);
      const refill=tunnel.moves[tunnel.depth-1].refill;
      fx.word(refill?'+'+refill+' AIR':'+'+BLOCKS[block].points,side,cell*.82,'#fff',Math.min(cell*.39,28));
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
        cave(c,w,h,t,tunnel,trail,hits,cache,x);
      } else {
        const result=lunch.tick(dt);
        if(result) {
          if(result==='miss') { audio.thud(); stage?.shake(7,200); }
          else { audio.bell(380+lunch.layers.length*60,.15,.45); task?.advance(); }
          if (!reduced.matches) {
            // The next swing starts immediately. Leave the target bar and miss marker clear.
            fx.bits.length=0;
            const y=h*(.76-lunch.layers.length/21);
            const label=result==='miss'?(lunch.last?.timing==='early'?'EARLY!':'LATE!'):result==='nice'?'+30':'PERFECT!  +100';
            fx.word(label,w*.5,y,'#fff',Math.min(w*.07,h*.052,32));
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
  async function invite(link:string) {
    const url=location.origin+location.pathname+'#/arcade/'+link;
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
    const summary=mine?tunnel.depth+' / '+DEPTH+' layers · '+tunnel.fossils+' fossil'+(tunnel.fossils===1?'':'s'):lunch.layers.length+' layers · '+lunch.perfect+' perfect';
    const points=mine?tunnel.points:lunch.points;
    const today=mine&&!paused&&!ghost?dailyBest():null;
    const recent=mine&&!paused&&!ghost?latestRun():null;
    const link = !mine||paused ? null : done ? 'mole.'+tunnel.seed+'.'+tunnel.path : solo&&ghost ? code : null;
    const routeName=latest?'Your latest run':solo?'Your best today':'Friend’s route';
    const studyRun=mine&&!paused ? done?tunnel:ghost : null;
    const brief=task ? mine
      ? 'Mole buried his lantern for safekeeping. Dig three layers to find it. Bubbles refill up to 5 air.'
      : 'Badger needs a snack for the parade. Drop three layers onto the toast. Tap when the dotted line reaches the bar.'
      : mine?'Dig down 36 layers. Collect gems and fossils. Bubbles refill up to 5 air. Each move shows how much air you’ll have left.':'Tap when the dotted line reaches the bar. Hit the center for a wider sandwich. Three misses and Badger goes hungry.';
    card.replaceChildren(h('div',{class:'ac-paper'+(studyRun||today||recent?' ac-loaded':'')},
      h('div',{class:'ac-cover ac-img'+(mine?3:2)},back()),
      h('div',{class:'ac-info'},
        h('small',null,done?(record?'New best! · ':'')+points+' points':mine?ghost?routeName:'Daily cave · Dig Mole':'Forge Badger’s'),
        h('h1',null,heading),
        h('p',null,done?summary:brief),
        done&&mine?receipt(tunnel):null,
        done&&!mine&&!lunch.finished?h('b',null,coach(lunch.last)):null,
        mine&&ghost?h('b',null,done?(points===ghost.points?'Tied with ':points>ghost.points?'You beat ':'Try to beat ')+ghost.points+' points':'Follow the white dots or find your own path to beat '+ghost.points+' points.'):null,
        h('div',{class:'ac-go'},go,studyRun?h('button',{class:'cbtn ink ac-study',onclick:()=>study(route,studyRun,done?'Your route':routeName,start)},
          glyph('roam',18),done?'My route':'Study route'):null),
        link?h('div',{class:'ac-invite'},h('button',{class:'cbtn cyan ac-share',onclick:()=>invite(link)},glyph('copy',18),'Copy challenge')):null,
        link?h('a',{href:'#/nook/post.'+link},ghost&&!solo?'Send a rematch by postcard':'Put this run on a postcard'):null,
        today?h('a',{href:'#/arcade/mole.me'},'Race my best today · '+today.points):null,
        !done&&recent&&recent.code!==today?.code?h('a',{href:'#/arcade/mole.last'},'My latest challenge · '+recent.points):null,
        h('footer',null,'Best '+best(key)+' on this device · '+(mine?link?'Links include only the cave and moves.':'Tap or use ← ↓ →':'Tap or press Space')),
        ghost?h('a',{href:'#/arcade/mole'},'Today’s cave'):null)));
    card.scrollTop=0;
    if (state!=='start') go.focus({preventScroll:true});
  }
  function start() {
    if (mode==='done') {
      tunnel=new Cavern(ghost?.seed);lunch=new Lunch();x=3;fx=new Fx();
      task?.reset();
    }
    mode='play';card.hidden=true;board.hidden=false;
    update(); stage=mountStage(canvas,scene,key);audio.pop();
    (mine?buttons[1]:drop).focus({preventScroll:true});
  }
  function pause() { if(mode==='play') menu('pause'); }
  function keys(e:KeyboardEvent) {
    if(playCovered()||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.target instanceof HTMLInputElement) return;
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
  const offFocus=watchPlayFocus(pause);
  document.addEventListener('keydown',keys);
  menu('start');
  return {el:task?.wrap(el)??el,title:name,leave(){
    stage?.dispose(); offFocus(); route.close(); task?.leave();
    document.removeEventListener('keydown',keys);
  }};
}
