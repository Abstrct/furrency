/* A private page for one actual member of the pack. It has no order,
 * account or signing controls. */
import './den-friend.css';
import { kinGames } from '../game/kin-games/catalogue';
import { h, keepFocus, stable, svg } from '../core/dom';
import { audio } from '../core/audio';
import { deedStory, distinctions, dressKin, friendLine, kinName, pins, quirkOf, readBond, renameKin, temporaryBond, tidyName } from '../game/kin-bonds';
import type { BondCue, KinCue } from '../game/personality';
import { bondName } from '../game/home';
import { beastName } from '../lore';
import { glyph } from '../ui/glyphs';
import { pinIcon } from '../ui/kin-pins';
import { kinIcon } from '../ui/portrait';

interface Friend {
  owner:string; id:string; type:number; welcome?:boolean;
  read:()=>{online:boolean}|undefined;
  touch:(cue:BondCue)=>{cue:KinCue; variant:number}|undefined;
  refresh:()=>void;
}

export function friendCard({owner,id,type,read,touch,refresh,welcome}: Friend) {
  const hero=h('div',{class:'kb-hero'});
  const info=h('section',{class:'kb-info'});
  const body=h('section',{class:'kb-body'});
  const foot=h('small',{class:'kb-foot'});
  const quit=h('button',{type:'button',class:'kb-quit','aria-label':'Close friend card',onclick:close},glyph('close',20));
  const dlg=h('dialog',{class:'kb-dialog','aria-label':'Friend card','data-welcome':String(!!welcome)},
    h('header',null,glyph(welcome?'star':'fur',22),welcome?'JOINED YOUR PACK!':'FRIEND CARD',quit),
    h('div',{class:'kb-page'},hero,h('div',{class:'kb-right'},info,body)),foot);
  const profile=()=>readBond(owner,id);
  const nickname=()=>kinName(owner,id,type);
  let tab:'pins'|'deeds'|'name'='pins';
  let note='', reply='', last='', memory='';
  const current=()=>dlg.open && read();
  let game:{close:()=>void}|undefined;
  let loading=false;
  const activity=kinGames[type];
  async function playGame() {
    if(!activity || !current() || loading) return;
    loading=true;
    try {
      if(activity.load){
        const [{visit},{default:create}]=await Promise.all([import('./kin-game'),activity.load()]);
        if(current())game=visit(type,id,owner,nickname(),()=>!!current(),create);
      } else {
        const {starDrop}=await import('./star-drop');
        if(current())game=starDrop(owner,nickname(),()=>!!current());
      }
    } catch {
      if(current()){ note='Couldn’t open '+activity.title+'. Try again when connected.';update(); }
    } finally { loading=false; }
  }
  function close() {
    game?.close();
    if (dlg.open) dlg.close();
    dlg.remove();
  }
  function edit() {
    if (!current()) return;
    tab='name';
    note='';
    const name=h('input',{id:'kb-name',type:'text',value:profile().nickname,placeholder:beastName(type),
      maxLength:28,autocomplete:'off',spellcheck:false,'aria-describedby':'kb-rule'});
    const error=h('p',{role:'alert',class:'kb-error'});
    const save=()=>{
      if (!current()) return close();
      const clean=tidyName(name.value);
      if (clean===null || !renameKin(owner,id,clean)) {
        name.setAttribute('aria-invalid','true');
        error.textContent='Try a shorter name with letters or numbers.';
        name.focus(); return;
      }
      audio.pop();
      reply=!clean ? 'That’s my old name! I missed it.' : [...clean].length>10 ?
        'That’s my name! Say it again?' : 'You can call me '+clean+'!';
      refresh();
      finish();
    };
    const finish=()=>{
      tab='pins'; update();
      info.querySelector<HTMLElement>('.kb-edit')?.focus({preventScroll:true});
    };
    body.replaceChildren(h('form',{method:'dialog',class:'kb-form',
      onsubmit:(e:Event)=>{e.preventDefault();save();},
      onkeydown:(e:KeyboardEvent)=>{if(e.key==='Escape' && !e.isComposing){e.preventDefault();e.stopPropagation();finish();}}},
      h('label',{htmlFor:'kb-name'},'Private nickname'),
      name,
      h('p',{id:'kb-rule'},'Up to 14 letters or numbers. Leave blank to use the species name.'),
      error,
      h('div',null,
        h('button',{type:'button',onclick:finish},'CANCEL'),
        h('button',{type:'submit',class:'kb-save'},'SAVE NAME'))));
    update();
    name.focus(); name.select();
  }
  function react(cue:BondCue) {
    if (!current()) return close();
    const result=touch(cue);
    if (!result) return;
    memory='';
    reply=friendLine(id,type,result.cue,result.variant);
    const b=profile(), reached=pins.findIndex(p=>p.need===b.pet+b.play);
    note=reached<1?'':reached===1?'First heart! Wear it with pride.':pins[reached].label+' unlocked! Tap it to wear.';
    if (reached>1) audio.bell(845,.08,.21);
    update();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const face=hero.querySelector('.kb-friend');
    const move=cue==='pet'?'rotate(-7deg) scale(1.07,.92)' :
      type===5?'translateY(-8%) rotate(180deg)':type===8 || type===9?'scale(1.09,.86)':'translateY(-12%) rotate(7deg)';
    face?.animate([{transform:'none'},{transform:move},{transform:'none'}],{duration:500,easing:'ease-in-out'});
    for (let i=-1;i<=1;i++) {
      const token=cue==='pet'?pinIcon(type===8?2:1):pinIcon(4);
      token.classList.add('kb-fly');
      hero.append(token);
      const lift=-45-Math.abs(i)*12;
      token.animate([
        {transform:'scale(.3)',opacity:0},
        {transform:'translate('+i*27+'px,-22px) rotate('+i*10+'deg)', opacity:1,offset:.3},
        {transform:'translate('+i*55+'px,'+lift+'px) rotate('+i*35+'deg)',opacity:0},
      ],{duration:790}).onfinish=()=>token.remove();
    }
  }
  function wear(pin:number) {
    if (!current()) return close();
    const b=profile(), need=pins[pin].need-b.pet-b.play;
    if (need>0) note=need+' more '+(need===1?'heart':'hearts')+' for '+pins[pin].label+'.';
    else if (dressKin(owner,id,pin)) {
      note=pin?pins[pin].label+' pinned!':'Pin tucked away.';
      reply=type===8 && pin===2 ? 'It matches the ones I planted for you.' : pins[pin].line;
      audio.pop(); refresh();
    }
    update();
  }
  function update() {
    const s=current();
    if (!s) return close();
    const b=profile(), score=b.pet+b.play, next=pins.find(p=>p.need>score);
    const marks=distinctions.map((d,i)=>({...d,height:b.marks[i]})).filter(d=>d.height).sort((a,b)=>b.height-a.height);
    const temporary=temporaryBond(owner,id);
    const signature=JSON.stringify([b,s.online,tab,reply,note,memory,temporary]);
    if (signature===last) return;
    last=signature;
    const species=beastName(type), title=nickname();
    const mood=quirkOf(id)[0];
    const story=marks.find(d=>d.mark===memory);
    const line=tab==='deeds' && story ? deedStory(type,story) : reply || friendLine(id,type,s.online?'greet':'rest',score || welcome ? score%3 : 2);
    const status=note || (!score ? 'Pet or play to earn your first pin.' : next ? (next.need-score)+' more '+(next.need-score===1?'heart':'hearts')+' for '+next.label+'.' : 'Every pin unlocked. Looking good!');
    foot.textContent=temporary?'This tab only · Couldn’t save on this device.':'Private on this device · Friendship is just for fun.';
    foot.classList.toggle('kb-temp',temporary);
    keepFocus(dlg,()=>{
      stable(hero,el=>{
        el.replaceChildren(
          h('div',{class:'kb-line',role:'status'},line),
          h('button',{type:'button',class:'kb-friend','aria-label':'Pet '+title,disabled:tab==='name',onclick:()=>react('pet')},
            kinIcon(type,276,{seedFrom:id,crown:type===1,asleep:!s.online}), b.pin ? pinIcon(b.pin) : null));
      });
      stable(info,el=>{
        const selector=(value:'pins'|'deeds',label:string)=>h('button',{
          type:'button',class:'kb-'+value,'aria-pressed':String(tab===value),
          onclick:()=>{tab=value;note='';memory=marks[0]?.mark || '';update();},
        },label);
        el.replaceChildren(
          h('div',{class:'kb-label'},h('small',null,b.nickname?species+' · '+mood:mood),
            h('h2',{title,'data-long':String(!!b.nickname && [...title].length>10)},title),
            h('button',{type:'button',class:'kb-edit','aria-label':'Edit private nickname',disabled:tab==='name',onclick:edit},
              svg('<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"><path d="M3 21l6-1L22 7l-5-5L4 15l-1 6ZM13 6l5 5M4 15l5 5"/></svg>'),'NAME')),
          tab==='name'?'':h('div',{class:'kb-care'},
            h('button',{type:'button',class:'kb-pet',onclick:()=>react('pet')},glyph('fur',19),'PET'),
            h('button',{type:'button',class:'kb-play',disabled:!s.online,onclick:()=>react('play')},
              glyph(s.online?'arcade':'nap',19),s.online?'PLAY':'ASLEEP'),
            h('div',{class:'kb-total'},h('b',null,glyph('fur',17),score),bondName(score))),
          tab==='name'?'':h('div',{class:'kb-tabs'},selector('pins','PINS'),selector('deeds','DEEDS · '+marks.length),
            activity && h('button',{type:'button',class:'kb-game',title:activity.title,'aria-label':'Play '+activity.title,
              'aria-haspopup':'dialog',onclick:playGame},
              glyph('star',17),activity.label)));
      });
      if (tab==='name') return;
      stable(body,el=>{
        if (tab==='pins') el.replaceChildren(
          h('div',{class:'kb-wardrobe'},...pins.map((pin,i)=>{
            const locked=pin.need>score;
            return h('button',{type:'button',class:'kb-choice'+(locked?' kb-locked':''),'data-pin':i,
              'aria-pressed':String(b.pin===i), title:pin.label,
              'aria-label':pin.label+(locked?' · '+pin.need+' hearts to unlock':''),onclick:()=>wear(i)},
              pinIcon(i),h('small',null,locked?[glyph('fur',12),pin.need]:pin.label));
          })),
          h('p',{role:'status',class:'kb-progress'},status));
        else el.replaceChildren(h('div',{class:'kb-history',role:'group','aria-label':'Latest confirmed deeds'},
          ...marks.map(d=>h('button',{type:'button','aria-pressed':String(d.mark===memory),
            'aria-label':'Remember '+d.title+', beat '+d.height,
            onclick:()=>{memory=d.mark;audio.click();update();}},
            glyph(d.mark,20),h('b',null,d.title),h('small',null,'Beat '+d.height))),
          !marks.length && h('p',null,'My confirmed live deeds will appear here. Come back after my next adventure.')));
      });
    });
  }
  dlg.addEventListener('click',e=>{
    if(e.target!==dlg) return;
    const r=dlg.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) close();
  });
  dlg.addEventListener('cancel',e=>{e.preventDefault();close();});
  dlg.addEventListener('keydown',e=>e.stopPropagation());
  document.body.append(dlg);
  dlg.showModal(); update();
  quit.focus({preventScroll:true});
  return {update,close,playGame};
}
