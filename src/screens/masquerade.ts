import './masquerade.css';
import type { Ctx, Screen } from './types';
import { h, svg } from '../core/dom';
import { audio } from '../core/audio';
import { glyph, type GlyphName } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';
import { beastName } from '../lore';
import { album, poster } from '../art/masquerade';
import { wallet } from '../wallet/wallet';
import { chiefName, dyes, MAX_LOOKS, parts, readChief, readLooks, saveLooks, sessionOnly, type ChiefLook } from '../game/chief';
import { acts, dress, hint, reactions, score, type Costume } from '../game/masquerade';
import { billTemporary, perform, readBill, rehearse } from '../game/playbill';
import { bounce, souvenir, stage } from './masque-stage';

const rows = ['Hat','Outfit','Color','Acting'];
const button = (style:string, text:string, action:()=>void, icon?:GlyphName)=>
  h('button',{class:style,type:'button',onclick:action},icon && glyph(icon,20),text);
const bestOf = (look:Costume|null, i:number)=>look ? score(i,look) : 0;

export function masquerade(_ctx:Ctx):Screen {
  let player=wallet.active?.playerId, base=readChief(player), bill=readBill(player);
  let curtain=false, wishes:HTMLButtonElement[]=[], rack:HTMLButtonElement[][]=[];
  const drafts = new Map<number,Costume>();
  const el=h('section',{class:'screen masquerade'});
  const notice=h('span',{class:'sr',role:'status'});
  const temporary=h('small',{class:'mq-temporary',hidden:true,role:'status'},'Saved in this tab');
  const shows=button('mq-acts','Shows',playbill,'book');
  const help=button('mq-help','Hint',rules,'glow');
  for (const b of [shows,help]) b.setAttribute('aria-haspopup','dialog');
  const head=h('header',{class:'mq-head'},
    h('a',{href:'#/chief',class:'mq-back','aria-label':'Back to My Chief'},glyph('back',18),'Chief'),
    h('h1',null,h('span',null,'Midnight '),'Masquerade'),temporary,shows,help);
  const scene=stage();
  const name=h('span',{class:'mq-name'});
  const title=h('h2');
  const story=h('p');
  const caption=h('div',{class:'mq-caption'},title,name,story);
  const cast=h('div',{class:'mq-cast',role:'group','aria-label':'Cast wishes'});
  const side=h('div',{class:'mq-side'});
  const rating=h('strong');
  const goal=h('span');
  const performButton=button('mq-perform mq-gold','Perform',showtime,'play');
  const meter=h('div',{class:'mq-meter'},h('div',null,rating,goal),performButton);
  const dialog=h('dialog',{class:'mq-dialog',onkeydown:(e:KeyboardEvent)=>e.stopPropagation()});
  el.append(h('div',{class:'mq-board'},head,h('div',{class:'mq-theatre'},scene.el,caption),cast,side),notice,dialog);

  let release:(()=>void)|undefined;
  function close() {
    release?.(); release=undefined;
    dialog.close();
    dialog.replaceChildren();
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  function open(label:string,...content:HTMLElement[]) {
    const dismiss=button('mq-close','Close',close,'close');
    const body=h('div',{class:'mq-content scrolls'},content);
    dialog.setAttribute('aria-label',label);
    dialog.replaceChildren(h('header',null,h('h2',null,label),dismiss),body);
    dialog.showModal();
    return body;
  }
  function rules() {
    const {act,draft}=bill, show=acts[act];
    open(show.title, h('p',null,show.story),
      h('p',{class:'mq-tip'},hint(act,draft)),
      h('p',null,'Pick one piece in each row. Match a wish to earn a star. A + means you need both pieces. Tap a friend to hear their verdict.'),
      h('p',null,'Perform with two stars to pass or three for a perfect show. Rehearse as often as you like. Your costume stays backstage unless you save a copy in Looks.'),
      button('mq-gold','Back to the show',close));
  }
  function verdict(i:number) {
    const {act,draft}=bill;
    const {pal,wish,yes,no}=acts[act].cast[i];
    const likes=reactions(act,draft)[i];
    open(beastName(pal),h('div',{class:'mq-speaker'},kinIcon(pal,100,{still:true}),
      h('p',null,'“'+(likes?yes:no)+'”')),
      h('p',{class:'mq-tip'},(likes?'Wish granted · ':'Still wishing for ')+wish),
      h('p',null,'Wearing '+draft.map((pick,row)=>acts[act].rack[row][pick]).join(' · ')),
      button('mq-gold','Back to the show',close));
  }
  function playbill() {
    const best=bill.best.map(bestOf);
    const total=best.reduce((a,b)=>a+b,0);
    const list=h('div',{class:'mq-list'});
    acts.forEach(({title},i)=>{
      const b=button('mq-ticket',(i+1)+' · '+title,()=>select(i));
      b.dataset.actId=String(i);
      if (i===bill.act) b.setAttribute('aria-current','true');
      b.dataset.best=bill.best[i]?String(best[i]):'';
      b.append(h('span',null,bill.best[i]?best[i]+'/3 ★':'New'));
      list.append(b);
    });
    const passed=best.filter(n=>n>=2).length;
    const prize=passed<6 ? h('p',{class:'mq-prize'},'Pass all 6 acts for a cast album.') :
      button('mq-gold mq-album',total===18?'Gold cast album':'Cast album · Gold at 18 ★',collection,'book');
    open('Playbill',h('p',null,passed+'/6 passed · '+total+'/18 stars · Play any act'),prize,list);
  }
  function select(i:number) {
    close();
    drafts.set(bill.act,bill.draft);
    bill=rehearse(i,drafts.get(i) ?? bill.best[i] ?? [0,0,0,0],player);
    prepare(true);
  }
  function keep() {
    const costume=dress(base,bill.act,bill.draft);
    function prompt(save=false) {
      const looks=readLooks(player);
      const full=looks.length>=MAX_LOOKS;
      const saved=looks.some(look=>parts.every(key=>look[key]===costume[key]));
      const status=h('p',{role:'status'});
      const body=open('Keep costume?',status);
      if (saved || full || save) {
        const temporary=saved ? sessionOnly(player) : !full && !saveLooks([...looks,costume],player);
        status.textContent=(saved?'Already in Looks.':full?'Looks is full. Free a slot in My Chief to keep this costume.':'Added to Looks!')+
          (temporary?' Saved for this session only.':'');
        body.append(h('a',{href:'#/chief',class:'mq-gold'},'Visit My Chief'));
      } else {
        status.textContent='Save this costume in Looks? Your Chief keeps wearing their usual outfit.';
        const confirm=button('mq-gold mq-save','Save look',()=>{
          if (!dialog.open || !confirm.isConnected || player!==wallet.active?.playerId) return;
          close(); prompt(true);
        });
        body.append(confirm,button('mq-cancel','Cancel',close));
      }
    }
    prompt();
  }
  function print() {
    const {act,draft}=bill;
    const look=dress(base,act,draft), title=acts[act].title;
    release=souvenir(open('Show poster'),title+' starring '+chiefName(look),look.name.toLowerCase()+'-act-'+(act+1),
      canvas=>poster(canvas,act,look,score(act,draft),title));
  }
  function collection() {
    const season=bill.best.flatMap((picks,i)=>picks && score(i,picks)>=2 ?
      [{look:dress(base,i,picks),title:acts[i].title,stars:score(i,picks)}] : []);
    if (season.length!==acts.length) return;
    close();
    release=souvenir(open('Cast album'),'All six shows starring '+chiefName(base),base.name.toLowerCase()+'-cast',
      canvas=>album(canvas,season));
  }
  function pick(row:number,index:number) {
    if (curtain || bill.draft[row]===index) return;
    const draft:Costume=[...bill.draft];
    draft[row]=index;
    bill=rehearse(bill.act,draft,player);
    audio.click('pop');
    update(true);
  }
  function move(event:KeyboardEvent,row:number,col:number) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const {key}=event;
    if (key==='ArrowLeft') col=(col+2)%3;
    else if (key==='ArrowRight') col=(col+1)%3;
    else if (key==='ArrowUp') row=(row+3)%4;
    else if (key==='ArrowDown') row=(row+1)%4;
    else return;
    event.preventDefault(); event.stopPropagation();
    rack[row].forEach((b,i)=>b.tabIndex=i===col?0:-1);
    rack[row][col].focus();
  }
  function prepare(focus=false) {
    curtain=false;
    el.dataset.curtain='false';
    const {act}=bill, show=acts[act];
    el.dataset.act=String(act);
    title.textContent=(act+1)+'/6 · '+show.title;
    story.textContent=show.story;
    name.textContent=chiefName(base);
    wishes=show.cast.map(({pal},i)=>{
      const b=button('mq-wish','',()=>verdict(i));
      b.setAttribute('aria-haspopup','dialog');
      b.append(kinIcon(pal,66,{still:true}),h('span',null,h('small',null,beastName(pal)),h('b')),h('i',{'aria-hidden':'true'},
        svg('<svg viewBox="0 0 32 32" stroke-width="2.4" stroke-linejoin="round"><path d="M16 2 L20 11 L30 12 L23 19 L25 29 L16 24 L7 29 L9 19 L2 12 L12 11Z"/></svg>')));
      return b;
    });
    cast.replaceChildren(...wishes);
    const grid=h('div',{class:'mq-rack'});
    rack=show.rack.map((items,row)=>{
      const picks=items.map((item,index)=>h('button',{
        type:'button',class:'mq-item','data-row':row,'data-pick':index,
        onclick:()=>pick(row,index),onkeydown:(event:KeyboardEvent)=>move(event,row,index),
      },row===2 && h('i',{style:{background:dyes[item as ChiefLook['dye']]}}),item));
      grid.append(h('div',{role:'group','aria-label':rows[row]},h('span',null,rows[row]),...picks));
      return picks;
    });
    side.replaceChildren(h('div',{class:'mq-rack-head'},h('strong',null,'Costume rack'),h('span',null,'Costumes stay backstage')),grid,meter);
    update(false);
    if (focus) rack[0][bill.draft[0]].focus({preventScroll:true});
  }
  function update(animate:boolean) {
    const {act,draft}=bill, show=acts[act];
    const matched=reactions(act,draft), n=matched.filter(Boolean).length;
    temporary.hidden=!billTemporary(player);
    scene.show(act,dress(base,act,draft),n,curtain,animate);
    for (const [i,b] of wishes.entries()) {
      const {pal,wish,yes,no}=show.cast[i];
      const likes=matched[i];
      const was=b.dataset.likes;
      b.dataset.likes=String(likes);
      b.querySelector('b')!.textContent=curtain?(likes?yes:no):wish;
      b.setAttribute('aria-label',beastName(pal)+' wishes for '+wish+'. '+(likes?'Granted. ':'Waiting. ')+(curtain?(likes?yes:no):'Show reaction'));
      if (was!==b.dataset.likes && likes && animate) bounce(b.querySelector('canvas')!);
    }
    rack.forEach((items,row)=>items.forEach((item,i)=>{
      item.setAttribute('aria-pressed',String(i===draft[row]));
      item.tabIndex=i===draft[row]?0:-1;
    }));
    rating.textContent=n+'/3 ★';
    goal.textContent=n===3?'All wishes met!':n===2?'Ready to pass':'Match 2 wishes';
    notice.textContent=show.title+' · '+n+' of 3 stars. '+goal.textContent;
    performButton.setAttribute('aria-label','Perform · '+n+' of 3 stars · '+goal.textContent);
  }
  function showtime() {
    if (curtain) return;
    const {act,draft}=bill, show=acts[act], n=score(act,draft);
    bill=perform(act,draft,player);
    curtain=true;
    el.dataset.curtain='true';
    const best=bill.best.map(bestOf), total=best.reduce((a,b)=>a+b,0);
    const passed=n>=2, all=best.every(n=>n>=2);
    const label=!passed?'Plot twist!':act===acts.length-1 && all ? total===18?'Gold album!':'Grand finale!':n===3?'Perfect show!':'Bravo!';
    const result=h('div',{class:'mq-result','data-stars':n},
      h('h3',{tabIndex:-1},label+' '+n+'/3 ★'),
      h('p',null,passed?show.win:show.miss),
      h('span',null,'Best '+best[act]+'/3 · Season '+total+'/18'),
      h('div',null,button('mq-poster','Poster',print,'camera'),button('mq-keep','Keep look',keep,'shirt')));
    const retry=button('mq-retry'+(passed?'':' mq-gold'),passed?'Replay':'Try again',()=>prepare(true),'redo');
    const actions=h('div',null,retry);
    if (passed) {
      const next=act<acts.length-1?act+1:best.findIndex(n=>n<2);
      actions.append(button('mq-gold mq-next',next===-1?'Cast album':next===act+1?'Next act':'Act '+(next+1),()=>next===-1?collection():select(next),'go'));
    }
    result.append(actions);
    side.replaceChildren(result);
    update(true);
    notice.textContent=label+' '+n+' stars. '+(passed?show.win:show.miss);
    result.querySelector('h3')!.focus({preventScroll:true});
    if (passed) audio.coin(); else audio.pop();
  }
  prepare();
  const off=wallet.onChange(()=>{
    if (wallet.active?.playerId===player) return;
    close();
    player=wallet.active?.playerId; base=readChief(player); bill=readBill(player);
    drafts.clear(); prepare();
  });
  return {el,title:'MIDNIGHT MASQUERADE',leave(){off();close();scene.stop();}};
}
