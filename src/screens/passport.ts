import './passport.css';
import { drawHolder, drawStamp } from '../art/passport';
import { audio } from '../core/audio';
import { h } from '../core/dom';
import { playCovered, watchPlayFocus } from '../core/play-focus';
import { defaultChief, readChief } from '../game/chief';
import { homeKey } from '../game/home';
import { readPassport, type Stamp, type StopId } from '../game/passport';
import { glyph, type GlyphName } from '../ui/glyphs';
import { wallet } from '../wallet/wallet';
import type { Ctx, Screen } from './types';

// Keep just the departure in memory for a welcome on return. All progress
// comes from the six games, including after a reload or another tab's win.
let departed:{owner?:string; stop:StopId; count:number}|undefined;
const destinations:Record<StopId,string>={
  friends:'Visit pals', lantern:'Invite', cup:'Play Cup', curling:'Go skate', masquerade:'Go onstage', practice:'Practice',
};
function action(cls:string,icon:GlyphName,label:string,run:()=>void) {
  return h('button',{class:cls,type:'button',onclick:run},glyph(icon,20),label);
}
function paper(size:number) {
  return h('canvas',{'aria-hidden':'true',width:size,height:size});
}
function draw(canvas:HTMLCanvasElement,ink:(c:CanvasRenderingContext2D)=>void) {
  const c=canvas.getContext('2d')!;
  const scale=canvas.width/300;
  c.save();c.scale(scale,scale);c.clearRect(0,0,300,300);
  ink(c);c.restore();
}
function levelName(stamp:Stamp) {
  return ['No stamp yet','Stamped','Gold stamp'][stamp.level];
}

export function passport(_ctx:Ctx):Screen {
  let owner=wallet.active?.playerId;
  const holder=()=>owner!=null && homeKey(owner)==='guest'?defaultChief:readChief(owner);
  let book=readPassport(owner),look=holder();
  let stopped=false,artKey='',selected=book.next,chosen=false,arrival='';
  let sheetId=0;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const animations=new Set<Animation>();
  const ferry=h('a',{class:'ps-ferry',href:'#/ferry'},glyph('back',18),'Explore');
  const print=action('ps-photo','camera','Print',()=>void preview());
  print.setAttribute('aria-haspopup','dialog');
  const head=h('header',{class:'ps-head'},ferry,h('h1',null,'My ',h('em',null,'Passport')),print);
  const portrait=paper(600);
  const name=h('b',{class:'ps-name'}),species=h('span',{class:'ps-species'});
  const stamps=h('b'),gold=h('b'),note=h('small',{class:'ps-note'});
  const cover=h('section',{class:'ps-cover','aria-label':'Passport holder'},
    h('div',{class:'ps-air'},glyph('star',15),'Cloud Ferry',glyph('star',15)),
    h('div',{class:'ps-portrait'},portrait),
    h('div',{class:'ps-id'},name,species),
    h('div',{class:'ps-stats'},h('span',null,glyph('ribbon',19),stamps),h('span',null,glyph('star',20),gold)),
    note);
  const spine=h('div',{class:'ps-spine','aria-hidden':'true'},...Array.from({length:5},()=>h('i')));
  const tiles=book.stamps.map(({id,title},i)=>{
    const art=paper(384);
    const seal=h('div',{class:'ps-ink'},art);
    const progress=h('small');
    const button=h('button',{class:'ps-stamp',type:'button','data-id':id,
      'aria-controls':'ps-route',onclick:()=>choose(i),onkeydown:(e:KeyboardEvent)=>move(e,i)},
      seal,h('span',{class:'ps-city'},title),progress);
    return {button,seal,art,progress};
  });
  const rubric=h('strong'),finish=h('b');
  const binder=h('section',{class:'ps-collection','aria-label':'Travel stamps'},
    h('div',{class:'ps-rubric'},rubric,h('span',null,glyph('star',16),finish)),
    h('div',{class:'ps-grid',role:'toolbar','aria-label':'Choose a stamp with the arrow keys'},...tiles.map(t=>t.button)));
  const spread=h('div',{class:'ps-spread'},cover,spine,binder);
  const destination=h('strong'),amount=h('span'),goal=h('p'),quip=h('p',{class:'ps-quip'});
  let detour=0;
  const today=action('ps-today','roam','Today’s pick',()=>{
    const other=book.stamps.filter(s=>s.id!==book.next);
    const unfinished=other.filter(s=>s.level<2);
    const trips=unfinished.length?unfinished:other;
    const pick=selected===book.next ? trips[detour++ % trips.length].id : book.next;
    choose(book.stamps.findIndex(s=>s.id===pick));
  });
  const go=h('a',{class:'ps-go',onclick:(e:MouseEvent)=>{
    if(e.button || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey)return;
    const current=active();
    departed={owner,stop:current.id,count:current.count};
    audio.click('pop');
  }});
  const ticket=h('section',{class:'ps-ticket',id:'ps-route','aria-label':'Selected trip'},
    h('div',{class:'ps-detail'},h('div',null,destination,amount),goal),quip,
    h('div',{class:'ps-trip'},go,today));
  const live=h('div',{class:'sr',role:'status','aria-atomic':'true'});
  const dialog=h('dialog',{class:'ps-dialog','aria-labelledby':'ps-preview',
    onkeydown:(e:KeyboardEvent)=>e.stopPropagation(),oncancel:(e:Event)=>{e.preventDefault();close();}});
  const el=h('section',{class:'screen scrolls ps-book','aria-label':'My Passport'},
    h('div',{class:'ps-frame'},head,spread,ticket),live,dialog);
  function active() { return book.stamps.find(s=>s.id===selected)!; }

  function cancel() {
    for(const a of animations)a.cancel();
    animations.clear();
  }
  function impression(i:number) {
    cancel();
    const {level}=book.stamps[i];
    audio.click(level?'stamp':'tap');
    if(motion.matches || playCovered())return;
    const {seal,art}=tiles[i];
    const play=(e:HTMLElement,frames:Keyframe[],duration:number)=>{
      const a=e.animate(frames,{duration,easing:'ease-out'});
      a.onfinish=a.oncancel=()=>animations.delete(a);
      animations.add(a);
    };
    if(level) {
      play(art,[{transform:'scale(1.45) rotate(-8deg)',opacity:.45},
        {transform:'scale(.89) rotate(3deg)',opacity:1,offset:.29},
        {transform:'scale(1.06) rotate(-2deg)',offset:.57},
        {transform:'scale(1) rotate(0)'}],370);
      play(seal,[{transform:'translateY(0)'},{transform:'translateY(4px)',offset:.34},{transform:'translateY(0)'}],245);
    } else play(art,[{transform:'rotate(0)'},{transform:'rotate(-6deg) scale(1.06)'},{transform:'rotate(0)'}],220);
  }
  function describe() {
    const s=active();
    const progress=s.count+'/'+s.total+' '+s.unit;
    destination.textContent=s.title;
    amount.textContent=progress;
    goal.textContent=s.goal;
    quip.textContent='“'+s.line+'”';
    const suggested=s.id===book.next;
    rubric.textContent=arrival || (book.gold===6?'All gold!':'Pick a stamp');
    finish.textContent=book.gold===6?'Every set complete':book.earned===6?'Collect all six golds':'Finish a set for gold';
    const label=suggested?'Surprise me':'Today’s pick';
    today.replaceChildren(glyph(suggested?'star':'roam',17),label);
    today.setAttribute('aria-label',suggested?'Surprise me with another stop':label+' · '+book.stamps.find(x=>x.id===book.next)!.title);
    el.classList.toggle('ps-awarded',!!arrival);
    go.href=s.href;
    const actionLabel=s.goal.startsWith('Resume')?'Resume':
      s.id==='lantern' && s.level===2?'Parade':destinations[s.id];
    go.replaceChildren(actionLabel,glyph('go',19));
    go.setAttribute('aria-label',actionLabel+' · '+s.title);
    tiles.forEach(({button},i)=>{
      const match=book.stamps[i].id===s.id;
      button.setAttribute('aria-pressed',String(match));
      button.tabIndex=match?0:-1;
    });
    live.textContent=[arrival,s.title,levelName(s),progress,s.goal,s.line].filter(Boolean).join(' · ');
  }
  function choose(i:number) {
    if(stopped || playCovered())return;
    selected=book.stamps[i].id;
    chosen=true;arrival='';
    describe();impression(i);
  }
  function move(e:KeyboardEvent,i:number) {
    if(stopped || playCovered() || e.metaKey || e.ctrlKey || e.altKey)return;
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
    const arrow:Record<string,number>={ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i-3,ArrowDown:i+3,Home:0,End:5};
    const n=arrow[e.key];
    e.preventDefault();e.stopPropagation();
    const index=(n+tiles.length)%tiles.length;
    tiles[index].button.focus({preventScroll:true});
    choose(index);
  }
  function present() {
    el.dataset.earned=String(book.earned);el.dataset.gold=String(book.gold);
    el.dataset.temporary=String(book.temporary);
    name.textContent=look.name;species.textContent=look.species;
    stamps.textContent=book.earned+'/6 stamps';gold.textContent=book.gold+' gold';
    note.textContent=book.temporary?'Some progress is only available in this tab.':'Saved on this device';
    const key=JSON.stringify([look,book.gold]);
    if(artKey!==key) {
      draw(portrait,c=>drawHolder(c,look,book.gold));
      artKey=key;
    }
    tiles.forEach(({art,button,progress},i)=>{
      const s=book.stamps[i];
      if(button.dataset.level!==String(s.level))draw(art,c=>drawStamp(c,s.id,s.level));
      button.dataset.level=String(s.level);
      button.setAttribute('aria-label',s.title+' · '+levelName(s)+' · '+s.count+' of '+s.total+' '+s.unit+
        (s.id===book.next?' · Today’s pick':''));
      if(s.id===book.next)button.setAttribute('data-pick','');else button.removeAttribute('data-pick');
      progress.textContent=s.count+'/'+s.total;
    });
    describe();
  }

  function refresh() {
    if(stopped)return;
    const changed=owner!==wallet.active?.playerId;
    owner=wallet.active?.playerId;
    const next=readPassport(owner),face=holder();
    if(!changed && JSON.stringify([book,look])===JSON.stringify([next,face]))return;
    cancel();
    if(dialog.open)close();
    const focus=tiles.some(t=>t.button===document.activeElement);
    if(changed){chosen=false;departed=undefined;detour=0;}
    if(!chosen)selected=next.next;
    book=next;look=face;arrival='';
    present();
    if(focus)tiles.find(t=>t.button.dataset.id===selected)?.button.focus({preventScroll:true});
  }
  const store=(e:StorageEvent)=>{
    if(!e.key || e.key.startsWith('furrency.'))refresh();
  };
  const visible=()=>{if(document.visibilityState==='visible')refresh();};
  const change=()=>{if(wallet.active?.playerId!==owner)refresh();};
  function close() {
    sheetId++;
    const open=dialog.open;
    if(open)dialog.close();
    dialog.replaceChildren();
    if(!stopped && open)print.focus({preventScroll:true});
  }
  async function preview() {
    if(stopped || dialog.open)return;
    cancel();
    const request=++sheetId,player=owner;
    const current=()=>request===sheetId && dialog.open && !stopped && player===wallet.active?.playerId;
    const status=h('p',{class:'ps-status',role:'status'},'Setting the type…');
    const slot=h('div',{class:'ps-proof'});
    const closeBtn=action('ps-close','close','',close);
    closeBtn.setAttribute('aria-label','Close preview');
    const controls=h('div',{class:'ps-options'},status);
    dialog.replaceChildren(h('header',null,h('h2',{id:'ps-preview'},'Travel print'),closeBtn),slot,controls);
    dialog.showModal();closeBtn.focus();dialog.scrollTop=0;
    try {
      const [{passportPrint},{printPNG}]=await Promise.all([
        import('../art/passport-print'),import('../art/png'),
        ...['Comic','Titles','Signs'].map(font=>document.fonts.load('40px '+font).catch(()=>[])),
      ]);
      if(!current())return;
      const photo=passportPrint(look,book);
      photo.setAttribute('role','img');
      photo.setAttribute('aria-label',look.name+' · '+book.earned+' stamps · '+book.gold+' gold');
      slot.append(photo);
      status.textContent=photo.width+' × '+photo.height+' · Your Chief and travel stamps';
      const save=action('ps-save','out','Save PNG',async()=>{
        if(!current() || save.disabled)return;
        status.textContent='Saving…';save.disabled=true;
        try {
          const png=await printPNG(photo);
          if(!current())return;
          if(!png)throw Error('Print unavailable');
          const url=URL.createObjectURL(png);
          h('a',{href:url,download:'Furrency-Passport.png'}).click();
          setTimeout(()=>URL.revokeObjectURL(url),30000);
          status.textContent='Print ready · '+photo.width+' × '+photo.height;
          audio.coin();
        } catch {if(current())status.textContent='Couldn’t save the print. Try again.';}
        finally {save.disabled=false;}
      });
      controls.append(save);
    } catch {
      if(current())status.textContent='The print shop is resting. Close and try again.';
    }
  }

  const returned=departed;
  departed=undefined;
  if(returned && returned.owner===owner) {
    const s=book.stamps.find(x=>x.id===returned.stop);
    if(s && s.count>returned.count) {
      selected=s.id;chosen=true;
      arrival=s.level===2?'Gold stamp!':returned.count?'Nice trip!':'New stamp!';
    }
  }
  present();
  const off=wallet.onChange(change);
  const pause=watchPlayFocus(cancel);
  window.addEventListener('storage',store);
  window.addEventListener('focus',refresh);
  document.addEventListener('visibilitychange',visible);
  motion.addEventListener('change',cancel);
  return {el,title:'My Passport',enter(){
    if(arrival)impression(book.stamps.findIndex(s=>s.id===selected));
  },leave(){
    stopped=true;cancel();close();off();pause();
    window.removeEventListener('storage',store);
    window.removeEventListener('focus',refresh);
    document.removeEventListener('visibilitychange',visible);
    motion.removeEventListener('change',cancel);
    portrait.width=0;
    tiles.forEach(t=>t.art.width=0);
  }};
}
