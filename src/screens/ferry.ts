import './ferry.css';
import { h } from '../core/dom';
import { audio } from '../core/audio';
import { wallet } from '../wallet/wallet';
import { kinIcon } from '../ui/portrait';
import { glyph } from '../ui/glyphs';
import { directory, ferryStatus, firstTrip, ports, type Port, type FerryLink } from '../game/ferry';
import { sky } from './ferry-flight';
import type { Ctx, Screen } from './types';

// Deliberately keep only an island name. The browser already remembers the
// full-page map in history. Peeking over another activity never changes its URL.
let previous:Port|undefined;
let lastOwner:string|undefined;
const isPort = (value?:string): value is Port => ports.some(id=>id===value);

export function ferry(ctx:Ctx,dismiss?:()=>void):Screen {
  let owner=wallet.active?.playerId;
  if (owner!==lastOwner) previous=undefined;
  let data=ferryStatus(owner);
  const arrive=()=>data.next?.port || 'nook';
  let port:Port = isPort(ctx.param) && location.hash==='#/ferry/'+ctx.param ? ctx.param : previous ?? arrive();
  let gone=false, tickles=0;
  const map=sky(port,data,id=>select(id),tickle);
  const status=h('div',{class:'sr',role:'status','aria-atomic':'true'});
  const title=h('h1',null,'Cloud Ferry');
  const home=h('a',{class:'cf-home',href:owner?'#/den':'#/nook'});
  function updateHome() {
    home.href=owner?'#/den':'#/nook';
    home.replaceChildren(glyph(owner?'den':'nook',19),owner?'Den':'Nook');
  }
  const all=h('button',{class:'cf-see-all',type:'button','aria-haspopup':'dialog',onclick:()=>list()},
    glyph('book',18),'All stops');
  const passport=h('a',{class:'cf-passport',href:'#/passport',onclick:(e:MouseEvent)=>{
    if(e.metaKey || e.shiftKey || e.ctrlKey || e.altKey || e.button)return;
    e.preventDefault();audio.click('pop');dismiss?.();ctx.go('#/passport');
  }},glyph('roam',19),'Passport');
  const head=h('header',{class:'cf-head'},dismiss ?
    h('button',{class:'cf-exit',type:'button',onclick:dismiss},glyph('back',18),'Back') : home,title,passport,all);
  const fox=h('p',{class:'cf-line'});
  const speech=h('div',{class:'cf-fox'},kinIcon(3,118,{still:true}),h('div',null,h('strong',null,'Comet Fox'),fox));
  const ticket=h('div',{class:'cf-ticket',id:'cf-ticket'});
  const itinerary=h('div',{class:'cf-next'});
  const side=h('aside',{class:'cf-side','aria-label':'Board the ferry'},speech,ticket,itinerary);
  const sheet=h('dialog',{class:'cf-directory','aria-label':'All stops',
    onkeydown:(e:KeyboardEvent)=>e.stopPropagation()});
  const el=h('section',{class:'screen ferry',tabIndex:-1,'aria-label':'Cloud Ferry'},
    h('div',{class:'cf-deck'},head,map.el,side),sheet,status);

  function remember(id:Port) {
    lastOwner=owner;
    previous=id;
    if (dismiss || !location.hash.startsWith('#/ferry')) return;
    // Replacing this entry means that Back from a game restores the
    // departure island without walking through every stop along the way.
    try { history.replaceState(null,'','#/ferry/'+id); } catch { /* memory only */ }
  }
  function link(id:Port,d:FerryLink,cls='',label=d.label) {
    const type=d.href==='#/curling'?'Solo or co-op':d.kind==='link'?'Share link':d.kind==='live'?'Live':'Solo';
    return h('a',{class:'cf-link '+cls,href:d.href,'data-kind':d.kind,'aria-label':label+' · '+type,
      onclick:(e:MouseEvent)=>{
        if (e.metaKey || e.shiftKey || e.ctrlKey || e.altKey || e.button) return;
        e.preventDefault();
        remember(id);
        audio.click('pop');
        sheet.close(); dismiss?.();
        ctx.go(d.href);
      }},glyph(d.icon,21),h('span',null,label),d.kind==='link'?h('small',null,'Link'):null,
      cls==='cf-main'?glyph('go',20):null);
  }
  function suggest() {
    const next=data.next;
    if (next) return [
      h('b',null,glyph('star',18),'Pick up here'),
      link(next.port,next.link,'cf-suggestion',next.reason),
    ];
    return [
      h('b',null,glyph('sky',19),'First flight · Try any order'),
      h('div',{class:'cf-ideas'},...firstTrip.map(id=>link(id,directory[id].links[0],'cf-idea',directory[id].name))),
    ];
  }
  function list(id?:Port) {
    if (sheet.open) return;
    const heading=h('h2',{id:'cf-index-title'},id?directory[id].name:'All stops');
    const close=h('button',{type:'button',class:'x','aria-label':'Close stops',onclick:()=>sheet.close()},glyph('close',20));
    const body=h('div',{class:'cf-index'});
    const each = id ? [id] : ports;
    if (!id) body.append(h('div',{class:'cf-next'},...suggest()));
    for (const place of each) {
      const stop=directory[place];
      const type=place==='den'?'Live · Paw to play':place==='arcade'?'Solo · Co-op':place==='studio'?'Solo · Share by link':'Solo';
      body.append(h('section',{class:'cf-group','data-group':place},
        h('div',null,h('h3',null,stop.name),h('small',null,type)),
        h('div',{class:'cf-options'},...stop.links.map(d=>link(place,d)))));
    }
    sheet.classList.toggle('cf-short',!!id);
    sheet.setAttribute('aria-label',heading.textContent!);
    sheet.replaceChildren(h('header',null,heading,close),body);
    sheet.showModal();
    body.scrollTop=0;
    if (id) body.querySelector<HTMLElement>('a')?.focus({preventScroll:true});
  }

  function display() {
    const {name,links,fox:quote}=directory[port], [main,...more]=links;
    const live=main.kind==='live';
    const next=data.next;
    const suggested=next?.port===port;
    const detail=suggested ? next.reason : data.hints[port];
    const kinds=live?'Live world':port==='arcade'?'Solo · Co-op':port==='studio'?'Solo · Link sharing':'Solo play';
    const alternate=port==='arcade'?'Pick game':port==='lantern'?'5 errands':port==='studio'?'Shows & art':port==='practice'?'Dig & more':live?'Explore live':'More here';
    const go=port==='nook'?'My Nook':port==='practice'?'Raid practice':port==='studio'?'Wardrobe':live?'Visit Den':
      port==='lantern'?'Visit village':port==='cup'?'Play Cup':'Play Arcade';
    const hint=port==='nook'&&!tickles?'Psst! Hear a cloud snoring? Try a tickle.':quote;
    fox.textContent=hint;
    const label=h('div',{class:'cf-label'},h('small',null,kinds),
      h('h2',{class:'cf-name'},name),h('p',{class:'cf-hint'},detail));
    ticket.dataset.kind=main.kind;
    const actions=h('div',{class:'cf-choices'},link(port,main,'cf-main',go));
    if (more.length) actions.append(h('button',{type:'button',class:'cf-here','aria-haspopup':'dialog',onclick:()=>list(port)},alternate,glyph('expand',16)));
    ticket.replaceChildren(label,actions);
    if (more.length) ticket.append(h('div',{class:'cf-secondary'},...more.map(d=>link(port,d))));
    if (suggested && next.link.href!==main.href) {
      label.lastChild?.remove();
      label.append(link(port,next.link,'cf-hint cf-resume',detail));
    }
    itinerary.replaceChildren(...suggest());
    status.textContent=name+'. '+kinds+'. '+detail+'. Comet Fox says, '+hint;
    el.dataset.port=port;
  }
  function select(id:Port,focus=false) {
    port=id;
    remember(id);
    map.choose(id,focus);
    audio.click();
    display();
  }
  function tickle() {
    const calls=[
      'A cloud whale! It sneezed a star into my tea.',
      'Two sneezes! Now my tail lights up.',
      'Achoo! We’re officially a shooting star.',
    ];
    fox.textContent=calls[tickles++%calls.length];
    status.textContent=fox.textContent;
    map.tickle();
    audio.pop();
  }
  function keyboard(e:KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || sheet.open ||
        document.querySelector('.veil,.more-menu:not([hidden]),.howl:not([hidden])')) return;
    if (e.key==='Escape') {
      e.preventDefault(); e.stopPropagation();
      if (dismiss) dismiss(); else ctx.go(owner?'#/den':'#/nook');
      return;
    }
    // Follow the painted clockwise path. Tab moves from the selected
    // island to the whale and the boarding pass. Neither requires a swipe.
    const i=ports.indexOf(port);
    const step=e.key==='ArrowRight' || e.key==='ArrowDown' ? 1 :
      e.key==='ArrowLeft' || e.key==='ArrowUp' ? -1 : 0;
    if (!step && e.key!=='Home' && e.key!=='End') return;
    e.preventDefault();e.stopPropagation();
    select(ports[e.key==='Home'?0:e.key==='End'?ports.length-1:(i+step+ports.length)%ports.length],true);
  }
  el.addEventListener('keydown',keyboard);
  function refresh() {
    if (gone || owner===wallet.active?.playerId) return;
    owner=wallet.active?.playerId;
    data=ferryStatus(owner);
    sheet.close();
    sheet.replaceChildren();
    tickles=0;
    port=arrive(); remember(port);
    map.reset(data);
    map.choose(port);
    updateHome();
    display();
  }
  const off=wallet.onChange(refresh);
  updateHome();
  display();
  return {el,title:'Cloud Ferry', enter() {
    map.enter();
    remember(port);
  }, leave() {
    gone=true;
    off();
    map.leave();
    sheet.close();
    el.removeEventListener('keydown',keyboard);
  }};
}
