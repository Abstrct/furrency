import './curling.css';
import { drawSkater, makeIce } from '../art/curling';
import { audio } from '../core/audio';
import { h } from '../core/dom';
import { playCovered, watchPlayFocus } from '../core/play-focus';
import { asSpecies, defaultChief, readChief, type ChiefLook } from '../game/chief';
import { RINKS, START, MAX_THROWS, replay, shoot, hint, type Flight, type Shot } from '../game/curling';
import { iceLink, openIce, readIce, saveIce, temporaryIce, watchIce, type Skate } from '../game/icebox';
import { glyph, type GlyphName } from '../ui/glyphs';
import { wallet } from '../wallet/wallet';
import type { Ctx, Screen } from './types';

const button=(cls:string,icon:GlyphName|null,label:string,run:()=>void)=>
  h('button',{type:'button',class:cls,onclick:run},icon && glyph(icon,20),label);
const link=(href:string,icon:GlyphName,label:string)=>h('a',{href},glyph(icon,18),label);
const basic=():Shot=>({angle:0,power:3});
const bearing=(n:number)=>n===0?'Straight':Math.abs(n)+'° '+(n<0?'left':'right');
const cap=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,Math.round(n)));
const sideOf=(n:number):0|1=>n%2?1:0;
const cast:[string,ChiefLook['name'],ChiefLook['hat'],ChiefLook['dye'],ChiefLook['mood'],string,string][]=[
  ['Arctic fox','Miso','Beanie','Cherry','Blep','I sneezed the stars off the sky!','Bless us both!'],
  ['Snow leopard','Pip','Moon','Violet','Grin','My tail made tracks in the sky.','Look at those whiskers shine!'],
  ['Otter','Mochi','Headphones','Sky','Joy','I can hear the bells from here!','They’re ringing for us!'],
  ['Painted bat','Briar','Flower','Soda','Smile','Meet my very shiny cousin.','My cousin says hi!'],
  ['Husky','Tofu','Goggles','Mango','Wink','Bet we can skate between those.','Race you to the cocoa stand!'],
  ['Arctic wolf','Wisp','Crown','Matcha','Amazed','That crown’s too big for my head.','I think we can share it!'],
];
function companion(index:number) {
  const [species,name,hat,dye,mood]=cast[index];
  return {...asSpecies(defaultChief,species),name,hat,dye,mood,outfit:'Sweater' as const};
}
function medals(value:number) {
  return h('span',{class:'ic-medals','aria-label':value+' of 3 medals'},
    ...[1,2,3].map(i=>h('span',{class:i<=value?'on':''},glyph('star',22))));
}

export function curling(ctx:Ctx):Screen {
  const visit=ctx.param!==undefined;
  const card=visit?openIce(ctx.param):null;
  if(visit && !card) {
    return {title:'Star Curling',leave(){},
      el:h('div',{class:'screen ice-game ic-missing'},h('section',null,glyph('star',64),
        h('h1',null,'A lost comet'),h('p',null,'This rink link is incomplete or belongs to another edition. Your own stars are safe.'),
        link('#/curling','play','My rink'),link('#/arcade','arcade','Arcade')))};
  }

  let owner=wallet.active?.playerId;
  let box=readIce(owner);
  let index=0,shots:Shot[]=[],aim=basic(),pass=false,joining=false,handOff=false;
  let team:[ChiefLook,ChiefLook]=[readChief(owner),companion(index)];
  let round=replay(index,[])!;
  const floor=card?.shots.length??0;
  let stopped=false,paused=false,frameId=0,drag:number|undefined;
  let message='',liveAnnouncement='',lastRelease=-Infinity;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  type Roll={flight:Flight;number:number;watching:boolean;spent:number;last:number;frame:number};
  let roll:Roll|undefined,preview:Flight|undefined;

  const ice=makeIce();
  const board=h('canvas',{class:'ic-ice',role:'img','aria-label':'Ice rink'});
  const windowEl=h('div',{class:'ic-window'},board);
  const canvasPair=[0,1].map(()=>h('canvas',{'aria-hidden':'true',width:240,height:240}));
  const names=canvasPair.map(()=>h('b',{class:'ic-name'}));
  const players=canvasPair.map((c,i)=>h('div',{class:'ic-player'},c,names[i]));
  const title=h('strong'),count=h('b'),turn=h('span');
  const info=h('div',{class:'ic-info'},title,h('div',null,glyph('star',18),count,turn));
  const teamEl=h('div',{class:'ic-team'},players[0],info,players[1]);
  const mode=button('ic-mode','prowl','1 player',chooseMode);
  const rinks=button('ic-rinks',null,'Rinks',chooseRink);
  const guide=button('ic-help',null,'?',help);
  guide.setAttribute('aria-label','How to play Star Curling');
  for(const b of [rinks,guide,mode])b.setAttribute('aria-haspopup','dialog');
  const zoom=button('ic-zoom','expand','',toggleFocus);
  zoom.title='Expand the rink';
  zoom.setAttribute('aria-label',zoom.title);
  zoom.setAttribute('aria-pressed','false');
  const back=h('a',{href:'#/arcade','aria-label':'Arcade',title:'Arcade'},glyph('back',18),h('span',null,'Arcade'));
  const mast=h('header',{class:'ic-head'},back,
    h('h1',null,'Star ',h('span',null,'Curling')),guide,rinks,zoom);
  const speech=h('strong'),line=h('span');
  const call=h('div',{class:'ic-call'},speech,line);
  const alert=h('div',{class:'ic-readout',role:'status','aria-atomic':'true'});
  const undo=button('ic-undo','undo','Undo',rewind);
  const share=button('ic-share','letter','Invite',shareRun);
  const assist=button('ic-hint','sun','Hint',getHint);
  const launch=button('ic-launch',null,'Slide!',launchOrResume);
  const angle=h('output'),power=h('output');
  const less=stepper('ic-left','back','Aim left',-1,0),more=stepper('ic-right','go','Aim right',1,0);
  const lower=stepper('ic-less',null,'Less power',0,-1),higher=stepper('ic-more',null,'More power',0,1);
  const pair=(label:string,l:HTMLButtonElement,r:HTMLButtonElement,output:HTMLElement)=>
    h('div',{class:'ic-step',role:'group','aria-label':label},l,h('div',null,h('small',null,label),output),r);
  const controls=h('div',{class:'ic-controls'},pair('Aim',less,more,angle),pair('Power',lower,higher,power));
  const action=h('div',{class:'ic-action'},undo,launch,assist);
  const reset=button('ic-reset','redo','Restart',restart);
  const replayBtn=button('ic-replay','eye','Replay',watch);
  const picture=button('ic-photo','camera','Photo',()=>void photo());
  const foot=h('div',{class:'ic-foot'},mode,reset,share,replayBtn,picture);
  const shelf=h('div',{class:'ic-end'});
  const dialog=h('dialog',{class:'ic-dialog','aria-labelledby':'ic-question',
    onkeydown:(e:KeyboardEvent)=>e.stopPropagation(),oncancel:(e:Event)=>{e.preventDefault();close();}});
  const page=h('section',{class:'ic-page'},mast,teamEl,windowEl,
    h('div',{class:'ic-pad'},call,controls,shelf,action,foot));
  const el=h('section',{class:'screen ice-game'},page,alert,dialog);
  let returnTo:HTMLElement|undefined;
  const first=()=>!shots.length;
  const canUndo=()=>shots.length>floor && !roll && !joining;
  const canAim=()=>!roll && !joining && !handOff && !round.ended && !dialog.open && !stopped;
  const active=()=>sideOf(roll?.number??(round.ended?shots.length-1:shots.length));
  const speaker=()=>team[active()].name;
  const currentFlight=()=>round.throws.at(-1);
  const focus=(target:HTMLElement)=>target.focus({preventScroll:true});
  const nextName=()=>card?'My rink':round.won?'Next rink':'Try again';
  const shareKind=()=>round.ended?'Highlight':shots.length<=1?'Invite':'Pass link';
  function say(words:string) {
    if(liveAnnouncement!==words)alert.textContent=liveAnnouncement=words;
  }

  function toggleFocus() {
    release();
    const wide=el.classList.toggle('ic-wide');
    zoom.replaceChildren(glyph(wide?'shrink':'expand',20));
    zoom.title=wide?'Show navigation':'Expand the rink';
    zoom.setAttribute('aria-label',zoom.title);
    zoom.setAttribute('aria-pressed',String(wide));
    draw();
  }
  function syncTeam() {
    const look=readChief(owner);
    team=card?[card.skaters[0],card.skaters[1]??look]:[look,companion(index)];
  }
  function openSession() {
    release();halt();close();
    box=readIce(owner);
    index=card?.index??box.draft?.index??0;
    shots=[...(card?.shots??box.draft?.shots??[])];
    pass=!card && !!box.draft?.pass;
    handOff=false;
    round=replay(index,shots)!;
    joining=!!card && !round.ended;
    aim=basic();syncTeam();
    message=!visit && shots.length?'Back on the ice! '+speaker()+' is up.':'';
    refresh();
  }
  function remember() {
    if(!card && !stopped && owner===wallet.active?.playerId)box=saveIce({index,shots:shots.slice(),pass},owner);
  }
  function loadRink(n:number) {
    if(card){ctx.go('#/curling');return;}
    release();close();halt();
    index=n;shots=[];round=replay(index,shots)!;aim=basic();
    handOff=false;message='';syncTeam();remember();refresh();focus(launch);
  }

  function stepper(cls:string,icon:GlyphName|null,text:string,dx:number,dy:number) {
    const b=button(cls,icon,dy>0?'+':dy<0?'−':'',()=>shift(dx,dy));
    b.setAttribute('aria-label',text);b.title=text;
    return b;
  }
  function shift(dx:number,dy:number) {
    if(!canAim())return;
    const a=cap(aim.angle+dx,-75,75),p=cap(aim.power+dy,1,5);
    if(a===aim.angle && p===aim.power)return;
    aim={angle:a,power:p};message='';updateAim();
  }
  function updateAim() {
    preview=canAim()?shoot(index,aim,round.lit):undefined;
    const d=aim.angle;
    angle.textContent=d===0?'0°':Math.abs(d)+'° '+(d<0?'L':'R');
    angle.setAttribute('aria-label',bearing(d));angle.dataset.value=String(d);
    power.textContent=aim.power+' / 5';power.dataset.value=String(aim.power);
    less.disabled=d===-75;more.disabled=d===75;lower.disabled=aim.power===1;higher.disabled=aim.power===5;
    board.setAttribute('aria-label',RINKS[index].title+' rink. '+round.lit.length+' of '+RINKS[index].stars.length+
      ' stars lit. '+(preview?bearing(d)+', power '+aim.power+'. '+forecast(preview):''));
    draw();
    explain();
  }
  function forecast(f:Flight) {
    const n=f.hits.length,b=f.banks.length;
    return (n?n+' new star'+(n===1?'':'s'):f.near?'Just wide':'No new stars')+(b?' · '+b+' bank'+(b===1?'':'s'):'');
  }
  function feedback(f:Flight) {
    if(!f.hits.length)return f.near?'So close! Nudge the angle.':'Missed! Try a different path.';
    if(f.hits.length>1)return f.hits.length+' in a row! '+(f.banks.length?'Nice bank!':'What a glide!');
    return f.banks.length?'Off the rail! One more lit.':'One more star lit!';
  }
  function explain() {
    let a='',b='';
    if(roll) {
      a=paused?'Game paused':roll.watching?'Replay · Shot '+(roll.number+1):speaker()+' slides!';
      b=paused?'Your shot is waiting.':roll.watching?'Watch the team light the sky.':'Off we go!';
    } else if(joining) {
      a='Your turn, '+speaker()+'!';
      b='Team up with '+team[1-active()].name+' to finish this rink.';
    } else if(round.ended) {
      a=round.won?(round.rating===3?'Perfect pair!':'Sky lit!'):'One more try?';
      b=card && floor===shots.length?'Shared replay · '+shots.length+' throws':
        round.won?(card?'You lit every star together!':cast[index][6]):feedback(currentFlight()!);
    } else if(handOff) {
      a='Pass to '+speaker();b='Player '+(active()+1)+' goes next. Take your time.';
    } else {
      a=message || (first()?cast[index][5]:speaker()+' to throw');
      if(first() && !message && aim.angle===0 && aim.power===3)b='Tap the ice to aim. Light every star!';
      else if(!first() && message && aim.angle===0 && !preview?.hits.length) {
        b=card && shots.length>floor?'Pass the link or take another turn.':'Aim for the dark stars or try Hint.';
      } else b='Aim · '+forecast(preview!);
    }
    speech.textContent=a;line.textContent=b;
    say([title.textContent,turn.textContent,speaker(),count.textContent+' lit',a,b,canAim()?bearing(aim.angle)+' · Power '+aim.power:''].join('. '));
  }
  function refresh() {
    release();
    const done=round.ended && !roll;
    const state=roll?(paused?'paused':'moving'):joining?'invite':done?'result':handOff?'pass':'ready';
    el.dataset.state=state;el.dataset.index=String(index);el.dataset.shots=String(shots.length);
    el.dataset.mode=card?'link':pass?'pass':'solo';
    const n=roll?.number??shots.length;
    names.forEach((name,i)=>{
      name.textContent=team[i].name;
      players[i].classList.toggle('is-up',active()===i && !done);
      players[i].classList.toggle('is-winner',done && round.won);
    });
    title.textContent=RINKS[index].title;
    turn.textContent=done?shots.length+' throws':'Shot '+(n+1)+'/'+MAX_THROWS;
    controls.hidden=!canAim();
    mode.hidden=!!card || !!roll || done;
    mode.replaceChildren(glyph('prowl',18),pass?'2 players':'1 player');
    reset.hidden=!!roll || !!card && !shots.slice(floor).length || done && !card && !round.won;
    reset.disabled=shots.length===floor && !done;
    reset.replaceChildren(glyph('redo',18),card?'Return':done?'Retry':'Restart');
    share.hidden=!!roll || joining;
    share.disabled=first();
    share.replaceChildren(glyph('letter',18),shareKind());
    replayBtn.hidden=!!roll || first();
    picture.hidden=!done || !round.won;
    undo.disabled=!canUndo();
    undo.hidden=!!roll || joining || done && !canUndo();
    assist.hidden=!!roll || joining || handOff || done;
    shelf.hidden=!(done || joining || handOff || roll);
    shelf.replaceChildren();
    if(done) {
      shelf.append(medals(round.rating),
        h('small',null,card?'Shared rink · local scores stay yours':
          temporaryIce(owner)?'Scores in this tab only':
          round.won?'Best '+box.best[index]+'/3 · '+box.best.reduce((a,b)=>a+b,0)+'/18 medals':round.lit.length+' stars lit · Undo to retry'));
    } else if(joining || handOff) {
      shelf.append(h('small',null,joining?'Earlier shots stay in place.':'Choose Ready to start aiming.'));
    } else if(roll)shelf.append(h('small',null,roll.watching?'Replay only · no score changes':'Tap Pause to hold the comet.'));
    launch.replaceChildren(glyph(roll && !paused?'pause':done?'go':'play',23),
      roll?paused?'Resume':'Pause':done?nextName():joining?'Join team':handOff?'Ready':'Slide!');
    if(roll?.watching)replayBtn.hidden=false;
    replayBtn.replaceChildren(glyph(roll?'close':'eye',18),roll?'End replay':'Replay');
    updateAim();
  }
  function getHint() {
    if(!canAim())return;
    aim={...hint(index,shots)};
    message='Try this line. You take the shot!';
    updateAim();audio.click();
  }
  function rewind() {
    if(!canUndo())return;
    const last=shots.pop()!;
    round=replay(index,shots)!;
    aim={...last};handOff=false;message='Take that one again.';
    remember();refresh();focus(launch);
  }
  function restart() {
    if(roll || first())return;
    if(round.ended && !card){loadRink(index);return;}
    const go=button('ic-restart-now','redo',card?'Undo my throws':'Restart',()=>{
      if(!card){loadRink(index);return;}
      close();openSession();focus(launch);
    });
    sheet('Start over?',h('p',null,card?'Keep your partner’s throws and remove your own.':'This clears your current throws. Earlier medals stay yours.'),go);
  }

  // Sample the fixed simulation by elapsed time. RAF cadence only decides
  // which points to show. Scoring never depends on the number of frames.
  function startFlight(number:number,watching:boolean) {
    release();
    const flight=watching?round.throws[number]:preview!;
    roll={number,watching,flight,spent:0,last:0,frame:0};paused=false;
    message='';refresh();audio.pop();
    frameId=requestAnimationFrame(advance);
  }
  function halt() {
    cancelAnimationFrame(frameId);frameId=0;roll=undefined;paused=false;
  }
  function pause() {
    release();
    if(!roll || paused)return;
    paused=true;cancelAnimationFrame(frameId);frameId=0;
    refresh();
  }
  function watch() {
    if(roll?.watching){halt();refresh();focus(launch);return;}
    if(roll || !shots.length)return;
    startFlight(0,true);focus(launch);
  }
  function launchOrResume() {
    if(stopped || dialog.open || playCovered() || drag!==undefined)return;
    const now=performance.now();
    if(now-lastRelease<220)return;
    lastRelease=now;
    if(roll) {
      if(paused){paused=false;roll.last=0;refresh();frameId=requestAnimationFrame(advance);}
      else pause();
    } else if(joining || handOff) {
      joining=handOff=false;message='Aim for the unlit stars.';refresh();
    } else if(round.ended) {
      if(card)ctx.go('#/curling');
      else loadRink(round.won?(index+1)%RINKS.length:index);
    } else if(canAim()) startFlight(shots.length,false);
  }
  function advance(now:number) {
    frameId=0;
    if(!roll || stopped || paused)return;
    if(playCovered() || owner!==wallet.active?.playerId){pause();return;}
    const r=roll,f=r.flight;
    if(r.last)r.spent+=Math.min(100,Math.max(0,now-r.last));
    r.last=now;
    const duration=motion.matches?(r.watching?690:275):f.duration*(r.watching ? .78 : 1);
    const t=r.spent/duration;
    const next=Math.min(f.points.length-1,Math.floor((f.points.length-1)*(motion.matches?(t>=.68?1:0):t)));
    if(next!==r.frame) {
      if(f.hits.some(h=>h.at>r.frame && h.at<=next))audio.bell(860,.095,.38);
      else if(!motion.matches && f.banks.some(i=>i>r.frame && i<=next))audio.click();
      r.frame=next;draw();
    }
    if(t<1){frameId=requestAnimationFrame(advance);return;}
    halt();
    if(r.watching) {
      if(r.number+1<round.throws.length) {startFlight(r.number+1,true);return;}
      refresh();focus(launch);return;
    }
    shots.push({...aim});
    round=replay(index,shots)!;
    remember();
    if(round.won)audio.coin();else if(!f.hits.length)audio.thud();
    handOff=pass && !round.ended;
    message=feedback(f);
    aim=basic();
    refresh();
  }

  // The only live animation is the shot itself. Portraits use a smaller
  // cadence than the ice. Resize and portrait changes invalidate the cache.
  const painted=['',''];
  function draw() {
    if(stopped || !board.clientWidth || !board.clientHeight)return;
    const d=Math.min(1440,Math.round(board.clientWidth*Math.min(2,devicePixelRatio||1)));
    if(board.width!==d)board.width=board.height=d;
    const c=board.getContext('2d')!;
    c.setTransform(d/600,0,0,d/600,0,0);
    const time=motion.matches?0:(roll?.spent??0)/1000;
    const lit=roll?[...(round.throws[roll.number-1]?.lit??[]),...roll.flight.hits.filter(hit=>hit.at<=roll!.frame).map(hit=>hit.star)]:round.lit;
    const score=lit.length+'/'+RINKS[index].stars.length;
    if(count.textContent!==score)count.textContent=score;
    ice.paint(c,{index,lit,preview,flight:roll?.flight,frame:roll?.frame??0,time,won:lit.length===RINKS[index].stars.length,reduced:motion.matches});
    canvasPair.forEach((portrait,i)=>{
      const pose=roll?(roll.flight.hits.some(hit=>hit.at<=roll!.frame)?'cheer':i===active()?'throw':'ready'):
        round.won?'cheer':!first() && !currentFlight()?.hits.length && i!==active()?'miss':'ready';
      const key=JSON.stringify([team[i],pose,Math.floor(time*18)]);
      if(painted[i]===key)return;
      painted[i]=key;
      const ct=portrait.getContext('2d')!;
      ct.setTransform(1.5,0,0,1.5,0,0);ct.clearRect(0,0,160,160);
      drawSkater(ct,team[i],sideOf(i),pose,time);
    });
  }
  function aimAt(e:PointerEvent) {
    if(!canAim() || drag!==e.pointerId)return;
    const b=board.getBoundingClientRect();
    const x=(e.clientX-b.left)/b.width*600-START.x;
    const y=START.y-(e.clientY-b.top)/b.height*600;
    if(y<=0 && Math.abs(x)<15)return;
    const angle=cap(Math.atan2(x,Math.max(0,y))*180/Math.PI,-75,75);
    shift(angle-aim.angle,0);
  }
  function release() {
    if(drag!==undefined && board.hasPointerCapture(drag))board.releasePointerCapture(drag);
    drag=undefined;
  }
  board.onpointerdown=e=>{
    if(!canAim() || e.button!==0 || drag!==undefined || !e.isPrimary)return;
    drag=e.pointerId;board.setPointerCapture(drag);aimAt(e);
  };
  board.onpointermove=aimAt;
  board.onpointerup=e=>{if(e.pointerId===drag){aimAt(e);release();}};
  board.onpointercancel=board.onlostpointercapture=e=>{if(e.pointerId===drag)drag=undefined;};

  function key(e:KeyboardEvent) {
    if(stopped || playCovered() || e.metaKey || e.altKey || e.ctrlKey || drag!==undefined)return;
    const aimKey=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key);
    if(e.repeat && !aimKey){if(e.key===' ' || e.key==='Enter')e.preventDefault();return;}
    if(aimKey && canAim()) {
      e.preventDefault();
      shift((e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0)*(e.shiftKey?5:1),e.key==='ArrowUp'?1:e.key==='ArrowDown'?-1:0);
    } else if(e.key===' ' && !(e.target as HTMLElement)?.closest('button:not(.ic-launch),a')) {
      e.preventDefault();launchOrResume();
    } else if(e.key.toLowerCase()==='s') {e.preventDefault();launchOrResume();}
    else if(e.key.toLowerCase()==='h' && canAim()){e.preventDefault();getHint();}
    else if(e.key.toLowerCase()==='u' && canUndo()){e.preventDefault();rewind();}
    else if(e.key==='Escape' && roll && !paused){e.preventDefault();pause();}
    else if(e.key==='Escape' && el.classList.contains('ic-wide')){e.preventDefault();toggleFocus();}
  }
  function close() {
    dialog.close();dialog.replaceChildren();
    if(!stopped && returnTo?.isConnected)focus(returnTo);
    returnTo=undefined;
  }
  function sheet(heading:string,...kids:HTMLElement[]) {
    release();pause();
    if(!dialog.open)returnTo=document.activeElement as HTMLElement;
    const dismiss=button('ic-close','close','',close);
    dismiss.setAttribute('aria-label','Close');
    dialog.replaceChildren(h('header',null,h('h2',{id:'ic-question'},heading),dismiss),...kids);
    if(!dialog.open)dialog.showModal();
    focus(dismiss);dialog.scrollTop=0;
  }
  function help() {
    sheet('How to skate',
      h('p',null,'Light all the stars in four throws. Both skaters play for the same sky. Each comet starts at the bottom.'),
      h('p',null,'Tap the ice to aim. Adjust power to reach farther. The dotted trail shows where the comet will slide. Bank off the rails and bumpers for a chain.'),
      h('p',null,'Clear in two throws for 3 medals, three for 2 or four for 1. Hint lines up one throw. Undo lets you try it again.'),
      h('p',null,'Use the arrows to aim and adjust power. Hold Shift for bigger turns. S slides or pauses, U undoes and H lines up a hint.'),
      h('p',null,'Take both turns yourself, pass the device in 2 players or play one shot and tap Invite. Shared rinks leave your personal scores alone.'),
      button('ic-ok','done','Got it',close));
  }
  function chooseMode() {
    if(roll || card)return;
    const pick=(two:boolean)=>{
      const b=button('ic-pick','prowl',two?'2 players':'1 player',()=>{
        close();pass=two;handOff=false;remember();
        message=two?'Pass the device after each throw.':'You take both turns.';refresh();
      });
      b.dataset.players=two?'2':'1';b.setAttribute('aria-pressed',String(pass===two));return b;
    };
    sheet('Your team',h('p',null,'One player takes both turns. Two players share this device.'),
      h('div',{class:'ic-options'},pick(false),pick(true)),
      h('p',null,'Playing apart? Slide once, then choose Invite to hand the next shot to a friend.'));
  }
  function chooseRink() {
    if(card) {
      sheet('Shared rink',h('p',null,'Open your own game to change rinks. The original link keeps its throws.'),
        link('#/curling','star','My rinks'));return;
    }
    const list=h('div',{class:'ic-list'});
    box=readIce(owner);
    RINKS.forEach((r,i)=>{
      const b=button('ic-rink',null,'',()=>{
        if(i===index){close();return;}
        if(!first() && !round.ended)sheet('Change rinks?',h('p',null,'Starting '+r.title+' clears this round. Your best scores stay safe.'),
          button('ic-switch','play','Start '+r.title,()=>loadRink(i)),button('ic-stay','back','Stay here',close));
        else loadRink(i);
      });
      b.dataset.index=String(i);b.dataset.best=String(box.best[i]);b.setAttribute('aria-pressed',String(index===i));
      b.append(h('small',null,'0'+(i+1)),h('span',null,r.title),medals(box.best[i]));
      const row=h('div',{class:'ic-track'},b);
      if(box.best[i]) {
        const rating=box.best[i];
        const print=button('ic-album','camera','',()=>void photo(i,rating,[readChief(owner),companion(i)],true));
        print.title='Photo · '+r.title+' with your current Chief';
        print.setAttribute('aria-label',print.title);
        row.append(print);
      }
      list.append(row);
    });
    sheet('The six rinks',h('p',null,box.best.reduce((a,b)=>a+b,0)+'/18 medals · '+(temporaryIce(owner)?'This tab only':'Best in this browser')),list);
  }
  async function photo(i=index,rating=round.rating,skaters:readonly [ChiefLook,ChiefLook]=team,album=false) {
    const note=h('p',{class:'ic-photo-note',role:'status'},'The comet is getting everyone in frame…');
    const prev=album?button('ic-album-back','back','Rinks',chooseRink):null;
    const holder=h('div',{class:'ic-photo-holder'});
    sheet('On the ice',holder,note);
    const player=owner;
    const current=()=>!stopped && owner===player && dialog.open && dialog.contains(note);
    try {
      const [{curlingPrint},{printPNG}]=await Promise.all([
        import('../art/curling-print'),import('../art/png'),
        ...['Comic','Signs','Titles'].map(font=>document.fonts.load('40px '+font).catch(()=>[])),
      ]);
      if(!current())return;
      const paper=curlingPrint(i,skaters,rating);
      paper.setAttribute('role','img');
      paper.setAttribute('aria-label',skaters.map(s=>s.name).join(' and ')+' · '+RINKS[i].title+' · '+rating+' of 3 medals');
      holder.append(paper);
      note.textContent=paper.width+' × '+paper.height+' · Both Chiefs and the constellation';
      const save=button('ic-save','out','Save photo',async()=>{
        if(!current() || save.disabled)return;
        save.disabled=true;note.textContent='Saving…';
        try {
          const file=await printPNG(paper);
          if(!file)throw Error('Photo unavailable');
          if(!current())return;
          const href=URL.createObjectURL(file);
          h('a',{download:'Furrency-'+RINKS[i].title.replaceAll(' ','-')+'.png',href}).click();
          setTimeout(()=>URL.revokeObjectURL(href),30000);
          note.textContent='Photo ready · '+paper.width+' × '+paper.height;
          audio.coin();
        } catch {if(current())note.textContent='Couldn’t save this photo. Try again.';}
        finally {save.disabled=false;}
      });
      dialog.append(h('div',{class:'ic-options'},prev,save));
    } catch {
      if(!current())return;
      note.textContent='The photo booth is taking a break. Try again in a moment.';
      if(prev)dialog.append(prev);
    }
  }
  function shareRun() {
    if(stopped || !shots.length || roll || joining)return;
    const run:Skate={index,shots:shots.slice(),skaters:shots.length===1?[team[0]]:[...team]};
    const token=iceLink(run);
    if(!token)return;
    const url=location.origin+location.pathname+'#/curling/'+token;
    const field=h('input',{type:'text',readOnly:true,value:url,'aria-label':'Rink link',onfocus:(e:FocusEvent)=>(e.target as HTMLInputElement).select()});
    const status=h('p',{class:'ic-copied',role:'status'});
    const copy=button('ic-copy','copy','Copy link',async()=>{
      if(!dialog.open || !field.isConnected || stopped || owner!==wallet.active?.playerId)return;
      try {
        await navigator.clipboard.writeText(url);
        if(!field.isConnected)return;
        status.textContent='Link copied. Send it to your teammate.';audio.pop();
      } catch {
        if(!field.isConnected)return;
        field.focus();field.select();status.textContent='Select and copy the link above.';
      }
    });
    const summary=h('ol',{class:'ic-throws'},...shots.map((s,i)=>h('li',null,
      team[sideOf(i)].name+' · '+bearing(s.angle)+' · Power '+s.power+' · ',h('span',null,'+'+round.throws[i].hits.length+' lit'))));
    sheet(round.ended?'Share the replay':'Pass the comet',
      h('p',null,RINKS[index].title+' · '+round.lit.length+'/'+RINKS[index].stars.length+' lit. '+(round.ended?
        'Your friend can watch this replay.':'Your friend takes shot '+(shots.length+1)+' and can send back a new link.')),
      h('p',null,'Anyone with the link can see '+run.skaters.map(s=>s.name+' the '+s.species).join(' and ')+
        ', their looks and these throws. Your Paw and room stay private.'),summary,field,copy,status);
  }

  openSession();
  // Changing the canvas backing size can trigger another layout in Firefox.
  // End a drag immediately, then paint once outside the observer delivery.
  let resizeFrame=0;
  const resize=new ResizeObserver(()=>{
    release();
    if(!resizeFrame&&!stopped)resizeFrame=requestAnimationFrame(()=>{
      resizeFrame=0;
      draw();
    });
  });
  resize.observe(board);
  const offFocus=watchPlayFocus(pause);
  const listen=()=>watchIce(owner,()=>{if(!stopped)box=readIce(owner);});
  let unwatch=listen();
  const offWallet=wallet.onChange(()=>{
    if(owner===wallet.active?.playerId || stopped)return;
    unwatch();owner=wallet.active?.playerId;openSession();unwatch=listen();
  });
  motion.addEventListener('change',draw);
  window.addEventListener('keydown',key);
  return {el,title:'Star Curling',enter(){draw();explain();},leave(){
    stopped=true;halt();release();close();offFocus();offWallet();unwatch();
    window.removeEventListener('keydown',key);motion.removeEventListener('change',draw);
    resize.disconnect();cancelAnimationFrame(resizeFrame);
    ice.dispose();board.width=0;canvasPair.forEach(c=>c.width=0);
  }};
}
