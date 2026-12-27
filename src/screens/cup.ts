import './cup.css';
import type { Ctx, Screen } from './types';
import { audio } from '../core/audio';
import { h, keepFocus } from '../core/dom';
import { glyph, type GlyphName } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { ctx2d } from '../art/ink';
import { drawCupPoster } from '../art/cup';
import { printPNG } from '../art/png';
import { readChief } from '../game/chief';
import { wallet } from '../wallet/wallet';
import { beastName } from '../lore';
import { inRealm } from '../game/war';
import { preview, phase, type Rehearsal } from '../game/practice';
import { advice, compareRuns, decodeRun, duels, encodeRun, medals, moveCode, readMove, replay, result } from '../game/cup';
import { readCup, saveCup, sessionCup, watchCup } from '../game/cup-shelf';
import { arena, shortName, type Aim } from './cup-arena';

type Score = NonNullable<ReturnType<typeof result>>;
type Run = {index:number; moves:string};

function button(key:string, label:string, icon:GlyphName, action:()=>void, color='') {
  return h('button',{type:'button',class:'mc-btn mc-'+key+' '+color,'data-key':key,
    'aria-label':label, title:label, onclick:action},glyph(icon,20),h('span',null,label));
}
function badge(count:number) {
  return h('span',{class:'mc-stars',role:'img','aria-label':count+' of 3 stars'},
    ...[1,2,3].map(i=>h('i',{class:i<=count?'lit':''},i<=count?'★':'☆')));
}
function record(s:Score) {
  return s.medals+'★ · '+s.pulse+' Pulse · '+s.damage+' HP lost · '+s.strikes+' hits';
}
function verdict(a:Score,b:Score) {
  if(a.medals!==b.medals) return 'more stars';
  if(a.pulse!==b.pulse) return 'less Pulse';
  if(a.damage!==b.damage) return 'less damage taken';
  if(a.strikes!==b.strikes) return 'fewer strikes';
  return 'identical scores';
}
function tell(before:Rehearsal,aim:Aim) {
  const shot=preview(before,aim.striker,aim.mark)!;
  const hit=shot.hitsOn, attacker=before.ours[aim.striker];
  const back=Math.min(attacker.health,shot.backMax);
  if(!shot.dmg.max) return shortName(before.rivals[1])+' stopped '+shortName(attacker)+' · Lost '+back+' HP';
  return shortName(attacker)+' hit '+shortName(hit)+' −'+Math.min(hit.health,shot.dmg.max)+
    (back?' · Took '+back+' back':' · No counter');
}
function poster(won:boolean,player:string|null) {
  const canvas=h('canvas',{class:'mc-art',role:'img',
    'aria-label':'Gust Ferret and your Chief at the floating bakery with the golden Moonberry Cup'});
  const look=readChief(player);
  const resize = new ResizeObserver(()=>{
    if(!canvas.isConnected||!canvas.clientWidth||!canvas.clientHeight) return;
    const scale=Math.min(2,devicePixelRatio||1,1450/canvas.clientWidth);
    const w=Math.round(canvas.clientWidth*scale),y=Math.round(canvas.clientHeight*scale);
    if(canvas.width===w && canvas.height===y) return;
    canvas.width=w; canvas.height=y;
    drawCupPoster(ctx2d(canvas),w,y,won,look);
  });
  resize.observe(canvas);
  return {canvas,release:()=>resize.disconnect()};
}

export function cup(ctx:Ctx):Screen {
  const stage=h('div',{class:'mc-stage'});
  const notice=h('span',{class:'sr',role:'status','aria-atomic':'true'});
  const dialog=h('dialog',{class:'mc-dialog','aria-labelledby':'mc-heading'});
  dialog.addEventListener('close',()=>{ if(!dialog.open) dialog.replaceChildren(); });
  const el=h('section',{class:'screen mooncup'},stage,notice,dialog);
  const owner=()=>wallet.active?.playerId ?? null;
  const challenge=ctx.param!=null ? decodeRun(ctx.param) : null;
  let player=owner(), recording=false, leaving=false, timer=0;
  let release:(()=>void)|undefined;
  let page='';
  function replace(name:string, content:HTMLElement, cleanup?:()=>void) {
    const focus=stage.contains(document.activeElement) || dialog.contains(document.activeElement);
    clearTimeout(timer); timer=0;
    dialog.close(); release?.(); release=cleanup;
    const same=page===name;
    page=name;
    stage.dataset.page=name;
    keepFocus(stage,()=>stage.replaceChildren(content));
    notice.textContent='';
    if(focus && (!same || !stage.contains(document.activeElement))) {
      const title=stage.querySelector('h1');
      if(title) { title.tabIndex=-1; title.focus({preventScroll:true}); }
    }
  }
  function modal(title:string,...body:HTMLElement[]) {
    const close=button('close','Close','close',()=>dialog.close());
    dialog.replaceChildren(h('header',null,h('h2',{id:'mc-heading'},title),close),...body);
    if(!dialog.open) dialog.showModal();
  }
  function rules() {
    modal('Cup rules',
      h('p',null,'Six duels at the floating bakery. Start anywhere. Beat every rival to bring the Cup home to your Nook.'),
      h('ol',null,
        h('li',null,'Choose your striker on the left and a target on the right. Check the hit and counter, then Pounce.'),
        h('li',null,'Drop their king before yours falls. A guard in the same zone takes the hit. Guards in other zones can still strike back.'),
        h('li',null,'Win one star for victory, one for staying within the Pulse goal and one for the special objective. Earn all three in a single run.')),
      h('p',null,'No timer or live orders. Undo as often as you like. Your best runs stay '+(sessionCup(player)?'in this tab only.':'on this device.')),
      button('okay','Got it','done',()=>dialog.close(),'gold'));
  }
  function home() {
    if(ctx.param!=null) ctx.go('#/cup');
    else lobby();
  }
  function victoryCard() {
    const look=readChief(player);
    const paper=h('canvas',{width:1800,height:1200,role:'img','aria-label':look.name+' with the Moonberry Cup'});
    const c=ctx2d(paper);
    function paint() {
      drawCupPoster(c,1800,1200,true,look);
      c.save(); c.translate(900,1115); c.rotate(-.018);
      c.beginPath(); c.roundRect(-640,-63,1280,127,40);
      c.fillStyle='#2c173c'; c.fill(); c.lineWidth=9; c.strokeStyle='#ffdf57'; c.stroke();
      c.textAlign='center'; c.textBaseline='middle'; c.font='86px Comic, sans-serif';
      c.fillStyle='#fff3b0'; c.fillText(look.name+' · Moonberry Champion',0,6,1200); c.restore();
    }
    paint();
    const note=h('p',{role:'status'},'1800 × 1200 · Your Chief and the Cup');
    const save=button('save','Save photo','camera',async()=>{
      save.disabled=true; note.textContent='Saving…';
      try {
        const file=await printPNG(paper);
        if(!file) throw Error('Missing PNG');
        if(!dialog.open || !dialog.contains(paper)) return;
        const url=URL.createObjectURL(file);
        h('a',{download:'Furrency-Moonberry-Cup.png',href:url}).click();
        setTimeout(()=>URL.revokeObjectURL(url),30000);
        note.textContent='Photo ready · 1800 × 1200'; audio.coin();
      } catch { note.textContent='Couldn’t make the photo. Try again.'; }
      finally { save.disabled=false; }
    },'gold');
    modal('Champion photo',paper,note,save);
  }

  function lobby() {
    const {best,resume}=readCup(player);
    const stars=best.map((m,i)=>m?medals(i,m):0);
    const wins=stars.filter(Boolean).length, total=stars.reduce((a,b)=>a+b,0);
    const won=wins===duels.length;
    const next=resume?.index ?? [0,1,2,3].map(n=>stars.indexOf(n)).find(i=>i>=0)!;
    const art=poster(won,player);
    const head=h('div',{class:'mc-poster'},h('h1',null,'Moonberry Cup'),
      h('div',{class:'mc-print'},art.canvas),
      h('p',{class:'mc-baker'},h('b',null,'Ferret '),won?'“You saved my bakery! I made you a little something for the Nook.”':
        '“My bakery needs a champion. Win six duels and the Cup is yours!”'));
    const tiles=duels.map((duel,i)=>{
      const saved=resume?.index===i;
      const title='Duel '+(i+1)+' · '+duel.title;
      const btn=h('button',{type:'button',class:'mc-tile'+(saved?' saved':''),'data-duel':i,'data-key':'duel-'+i,
        'aria-label':title+', '+stars[i]+' stars'+(saved?', resume':''),
        onclick:()=>fight(i,saved?resume.moves:'')},
        h('i',null,i+1),kinIcon(duel.rival,80,{still:true}),
        h('span',{class:'mc-tile-name'},duel.title),badge(stars[i]));
      return btn;
    });
    const enter=button('enter',resume?'Resume duel '+(next+1):won?'Champion photo':'Play duel '+(next+1),
      resume?'play':won?'camera':'pounce',()=>won&&!resume?victoryCard():fight(next,resume?.moves??''),'gold');
    const progress=h('div',{class:'mc-count'},h('span',null,glyph('king',21),wins+'/6 wins'),h('b',null,'★ '+total+'/18'),
      button('help','Rules','book',rules));
    const sub=won ? (resume?button('photo','Photo','camera',victoryCard,'mint'):h('a',{class:'mc-btn mint',href:'#/nook'},glyph('nook',20),'Nook')) : null;
    const list=h('div',{class:'mc-list'},progress,h('div',{class:'mc-tiles'},...tiles),
      h('div',{class:'mc-cta'},enter,sub),
      h('small',null,sessionCup(player)?'Progress in this tab only':won&&total<18?'Choose a rival to improve your stars.':'Solo · No timer or live orders'));
    replace('lobby',h('div',{class:'mc-lobby'},head,list),art.release);
  }

  function share(index:number,moves:string) {
    const code=encodeRun(index,moves);
    if(!code) return;
    const url=new URL(location.href);
    url.username=url.password=url.search='';
    url.hash='#/cup/'+code;
    const message=h('p',{role:'status'});
    const manual=h('input',{type:'text',value:url.href,readOnly:true,hidden:true,'aria-label':'Challenge link'});
    const copy=button('copy','Copy challenge','copy',async()=>{
      try {
        await navigator.clipboard.writeText(url.href);
        message.textContent='Copied! Pass the link to a friend.'; audio.coin();
      } catch {
        if(!dialog.open||!dialog.contains(manual)) return;
        message.textContent='Select and copy the link below.';
        manual.hidden=false; manual.focus(); manual.select();
      }
    },'gold');
    modal('Challenge a friend',h('b',null,duels[index].title),h('p',null,record(result(index,moves)!)),
      h('p',null,'Your friend can try to beat you or watch your moves. The link contains only this puzzle and your strikes.'),
      copy,message,manual);
  }

  function invitation() {
    if(!challenge) {
      replace('missing',h('div',{class:'mc-missing'},kinIcon(5,112,{still:true}),h('h1',null,'Missing a move!'),
        h('p',null,'This challenge is incomplete or from a different edition.'),button('home','Play the Cup','back',home,'gold')));
      return;
    }
    const {index,moves}=challenge;
    const score=result(index,moves)!;
    const pending=readCup(player).resume;
    const resume=pending?.index===index?pending.moves:'';
    const art=poster(false,player);
    const data=duels[index];
    replace('invitation',h('div',{class:'mc-invite'},
      h('div',{class:'mc-invite-art'},art.canvas),
      h('div',{class:'mc-story'},
        h('strong',null,'A friend’s challenge'),h('h1',null,data.title),
        badge(score.medals),h('b',null,record(score)),
        h('p',null,'Most stars wins. Ties go to lower Pulse, then less HP lost, then fewer hits.'),
        h('p',{class:'mc-objective'},'Beat the king · ≤ '+data.par+' Pulse · '+data.goal),
        button('accept','Try this duel','pounce',()=>fight(index,''),'gold'),
        h('div',{class:'mc-cta'},button('watch','Watch moves','eye',()=>review(challenge,invitation)),
          resume?button('resume','Resume','play',()=>fight(index,resume),'mint'):null,
          button('home','Cup','back',home)))),art.release);
  }
  function review(run:Run, back:()=>void) {
    const {index,moves}=run;
    const match=arena(replay(index,'')!);
    const scrub=h('input',{type:'range',min:0,max:moves.length,step:1,value:0,'aria-label':'Replay turn'});
    const turn=h('b');
    const text=h('p',{role:'status'});
    const prev=button('prev','Back one','back',()=>seek(+scrub.value-1));
    const next=button('forward','Next hit','go',()=>seek(+scrub.value+1),'gold');
    function seek(n:number) {
      if(n<0||n>moves.length) return;
      const board=replay(index,moves.slice(0,n))!;
      const aim=readMove(moves[n]||'');
      match.show(board,aim);
      turn.textContent='Move '+n+' of '+moves.length+' · '+board.pulse+' Pulse';
      text.textContent=n?tell(replay(index,moves.slice(0,n-1))!,readMove(moves[n-1])!):
        'Watch one hit at a time. The rings show the next pair.';
      scrub.value=String(n);
      scrub.setAttribute('aria-valuetext','After '+n+' strikes');
      prev.disabled=!n; next.disabled=n===moves.length;
    }
    scrub.oninput=()=>seek(+scrub.value);
    const nav=h('header',{class:'mc-bar'},button('exit','Back','back',back),h('h1',null,duels[index].title),
      h('b',null,'REPLAY'));
    const controls=h('section',{class:'mc-review'},turn,text,scrub,h('div',{class:'mc-cta'},prev,next),
      button('try','Play from start','play',()=>fight(index,''),'mint'));
    replace('review',h('div',{class:'mc-duel'},nav,match.field,controls),match.release);
    seek(0);
  }

  function store(index:number,moves:string) {
    if(player!==owner()||leaving) return;
    recording=true;
    try { saveCup(index,moves,player); }
    finally { recording=false; }
  }
  function celebrate(index:number,moves:string) {
    const score=result(index,moves)!;
    const rival=duels[index], {best}=readCup(player);
    const won=best.every(Boolean);
    const other=challenge?.index===index ? result(index,challenge.moves) : null;
    const compare=other ? compareRuns(index,moves,challenge!.moves) : 0;
    const next=best.findIndex(v=>!v);
    const art=poster(won,player);
    const ending=h('div',{class:'mc-ending'},
      h('div',{class:'mc-invite-art'},art.canvas),
      h('p',{class:'mc-baker'},h('b',null,beastName(rival.rival)+' '),rival.ending));
    const prize=won?'Cup champion!':score.medals===3?'Perfect duel!':'Duel won!';
    const goal=(done:boolean,label:string)=>h('span',{class:done?'earnt':''},done?'★ ':'☆ ',label);
    const tally=h('div',{class:'mc-story'},
      h('h1',null,other?(compare===0?'A tie!':compare>0?'You beat it!':'Friend wins!'):prize),
      h('div',{class:'mc-awards'},goal(true,'Win'),goal(score.pulse<=rival.par,'≤ '+rival.par+' Pulse'),goal(score.goal,rival.goal)),
      h('p',{class:'mc-mine'},(other?'You · ':'')+record(score)),
      other?h('p',{class:'mc-friend-score'},'Friend · '+record(other),h('br'),compare?'Decided by '+verdict(score,other)+'.':'All four scores match.'):
        h('p',null,sessionCup(player)?'Saved for this tab only.':won?'Your trophy is in the Nook.':best.filter(Boolean).length+' of 6 rivals beaten'),
      h('div',{class:'mc-cta'},
        button('again','Retry','redo',()=>fight(index,'')),
        won ? button('photo','Champion photo','camera',victoryCard,'gold') :
          button('next','Duel '+(next+1),'go',()=>fight(next,''),'gold')),
      h('div',{class:'mc-cta'},
        button('replay','Replay','eye',()=>review({index,moves},()=>celebrate(index,moves))),
        button('share',other?'Send reply':'Challenge','letter',()=>share(index,moves),'mint')),
      h('div',{class:'mc-cta'},
        button('home','Cup','back',home),
        other ? button('theirs','Their moves','eye',()=>review(challenge!,()=>celebrate(index,moves))) :
          button('undo','Undo last hit','undo',()=>fight(index,moves.slice(0,-1)))));
    replace('win',h('div',{class:'mc-result'},ending,tally),art.release);
  }

  function fight(index:number, prefix:string) {
    const duel=duels[index];
    const saved=replay(index,prefix);
    if(!saved) return;
    let moves=prefix, board:Rehearsal=saved;
    const aim:Aim={striker:0,mark:0};
    const oldBest=readCup(player).best[index];
    const friend=challenge?.index===index?result(index,challenge.moves):null;
    let warning=advice(index,moves);
    let report='';
    const match=arena(board,(side,pos)=>{
      if(timer) return;
      aim[side]=pos;
      audio.click(); paint();
    });
    function goals() {
      const overview=h('p',null,duel.story);
      const list=h('ol',null,h('li',null,'Bring down their king. Keep yours standing.'),
        h('li',null,'Use at most '+duel.par+' Pulse. You’ve spent '+board.pulse+'.'),
        h('li',null,duel.goal+'.'));
      const best=oldBest ? h('p',null,'Your best · '+record(result(index,oldBest)!)):h('p',null,'Earn all three stars in one run.');
      const buttons=h('div',{class:'mc-cta'},
        button('rules','Rules','book',rules),
        oldBest?button('watch','Watch best','eye',()=>review({index,moves:oldBest},()=>fight(index,moves))):null);
      modal(duel.title,overview,list,best,buttons,button('okay','Back to duel','play',()=>dialog.close(),'gold'));
    }
    function hint() {
      const face=kinIcon(5,86,{still:true});
      modal('Ferret’s tip',h('div',{class:'mc-tip'},face,h('p',null,warning.hint)),
        h('p',null,'Pick a striker and a target. Check the counter before you Pounce.'),
        button('okay','Try it','pounce',()=>dialog.close(),'gold'));
    }
    const back=button('back','Cup','back',home);
    const restart=button('restart','Restart','redo',()=>reset(''));
    const title=h('h1',null,h('small',null,friend?'Challenge':'Duel '+(index+1)),duel.title);
    const nav=h('header',{class:'mc-bar'},back,title,restart);
    const reward=button('goals',duel.goal,'star',goals);
    reward.setAttribute('aria-label','Three goals · '+duel.goal);
    reward.append(glyph('go',17));
    const line=h('p',{class:'mc-report'});
    const pulse=h('div',{class:'mc-pulse'});
    const outcome=h('p',{class:'mc-outcome'});
    const risk=h('p',{class:'mc-risk'});
    const forecast=h('div',{class:'mc-forecast'},outcome,risk);
    const undo=button('undo','Undo','undo',()=>reset(moves.slice(0,-1)));
    const tip=button('hint','Hint','eye',hint);
    const act=button('act','Pounce','pounce',fire,'gold');
    const scope=h('small');
    const controls=h('div',{class:'mc-hud'},
      h('div',{class:'mc-run'},friend?'Beat '+friend.medals+'★ · '+friend.pulse+' Pulse':'Drop their king',
        scope),
      reward,line,forecast,pulse,h('div',{class:'mc-actions'},undo,act,tip));
    const view=h('div',{class:'mc-duel'},nav,match.field,controls);
    function roll() {
      const last=readMove(moves.slice(-1));
      if(last) {
        aim.mark=last.mark; aim.striker=last.striker;
        report=tell(replay(index,moves.slice(0,-1))!,last);
      } else {
        // Open on a legal pairing even when the king is in another zone.
        // After that, leave the choice to the player when a target falls.
        aim.striker=0; aim.mark=preview(board,0,0)?0:1; report=duel.intro;
      }
      if(!board.ours[aim.striker].health) aim.striker=0;
      if(!board.rivals[aim.mark].health) aim.mark=0;
    }
    function paint() {
      const active=board.ours[aim.striker], target=board.rivals[aim.mark];
      const shot=preview(board,aim.striker,aim.mark);
      const lost=phase(board)==='lost';
      const stuck=warning.doomed || lost;
      match.show(board,aim,stuck?null:shot);
      scope.textContent=sessionCup(player)?'This tab only':'Cup · Solo';
      line.textContent=report;
      forecast.classList.toggle('danger',stuck || !!shot?.backMax);
      undo.disabled=!moves.length;
      act.disabled=!shot&&!stuck;
      const cost=stuck ? 0 : shot?.arm.charge??0;
      const after=board.pulse+cost;
      pulse.classList.toggle('over',after>duel.par);
      pulse.replaceChildren(glyph('pulse',21),h('b',null,'Pulse ',board.pulse),
        cost?h('span',null,'+ '+cost+' → '+after):'',h('span',null,'/ '+duel.par));
      if(stuck) {
        outcome.textContent=lost?'Your king fell':'No route to the king';
        risk.textContent='Rewind '+Math.max(1,warning.rewind)+' to try a different hit.';
      } else if(!shot) {
        outcome.textContent=shortName(active)+' can’t reach '+inRealm(target.ambit);
        risk.textContent=board.rivals[1].health?'Try another striker or target.':
          'Pick '+shortName(board.ours[1-aim.striker])+' on the left.';
      } else {
        const hit=shot.hitsOn;
        const left=Math.max(0,hit.health-shot.dmg.max);
        const ours=Math.max(0,active.health-shot.backMax);
        outcome.textContent=!shot.dmg.max ? shortName(board.rivals[1])+' strikes first' :
          (shot.guard?'Guard! ':'')+shortName(hit)+' '+hit.health+' → '+left+' HP';
        risk.textContent=shot.backMax?'Counter · '+shortName(active)+' '+active.health+' → '+ours+' HP':
          'No counter · '+shortName(active)+' keeps '+active.health+' HP';
      }
      const action=stuck?'Rewind':!shot?'No reach':'Pounce';
      act.replaceChildren(glyph(stuck?'undo':'pounce',21),action);
      act.setAttribute('aria-label',action); act.title=action;
      notice.textContent=[report,outcome.textContent,risk.textContent,'Pulse '+after+' of '+duel.par].join('. ');
    }
    function reset(line:string) {
      if(timer || player!==owner()) return;
      const after=replay(index,line);
      if(!after) return;
      moves=line; board=after;
      warning=advice(index,moves);
      store(index,moves); roll(); paint(); audio.click();
    }
    function fire() {
      if(timer || player!==owner() || leaving) return;
      if(warning.doomed || phase(board)==='lost') {
        reset(moves.slice(0,-Math.max(1,warning.rewind)));
        return;
      }
      const shot=preview(board,aim.striker,aim.mark);
      if(!shot) return;
      const next=moves+moveCode(aim.striker,aim.mark);
      const after=replay(index,next);
      if(!after) return;
      const hit=board.rivals.indexOf(shot.hitsOn);
      const striker=aim.striker;
      board=after; moves=next;
      store(index,moves); roll();
      if(phase(board)==='open') {
        audio.stinger('secure',.42);
        match.show(board,null);
        line.textContent=report; outcome.textContent='King down!';
        risk.textContent='Duel won · '+board.pulse+' Pulse';
        match.impact(striker,hit,shot);
        for(const btn of controls.querySelectorAll('button')) btn.disabled=true;
        restart.disabled=true;
        timer=window.setTimeout(()=>celebrate(index,moves),
          matchMedia('(prefers-reduced-motion: reduce)').matches?0:380);
        return;
      }
      warning=advice(index,moves);
      paint();
      match.impact(striker,hit,shot);
      if(shot.backMax) audio.thud(); else audio.pow();
    }
    store(index,moves);
    replace('fight',view,match.release);
    roll(); paint(); audio.click('pop');
  }

  function land() { if(ctx.param==null) lobby(); else invitation(); }
  function changed() {
    if(leaving || recording || dialog.open) return;
    if(page==='lobby' || page==='invitation') land();
  }
  let stopShelf=watchCup(player,changed);
  const stopWallet=wallet.onChange(()=>{
    if(owner()===player || leaving) return;
    stopShelf(); player=owner(); stopShelf=watchCup(player,changed);
    land();
  });
  return {el,title:'Moonberry Cup',enter:land,leave(){
    leaving=true; clearTimeout(timer); release?.(); dialog.close(); stopShelf(); stopWallet();
  }};
}
