import { chiefPalette, drawChief, scenes } from '../art/chief';
import { h } from '../core/dom';
import { choices, coats, dyes, naturalColors, type ChiefLook } from '../game/chief';
import { glyph } from '../ui/glyphs';

const sections = ['Fur','Marks','Eyes','Tail'] as const;
type Section = typeof sections[number];
type Color = 'coat'|'marking'|'tailDye'|'eyes'|'rightEye'|'dye'|'scene';
type Group = keyof typeof choices;

export function swatch(key:Group, value:string) {
  const paint=key==='coat'?coats[value as ChiefLook['coat']]:key==='scene'?scenes[value as ChiefLook['scene']]:null;
  const color=paint?'linear-gradient(140deg, '+paint.join(', ')+')':dyes[value as ChiefLook['dye']];
  return [h('i',{style:{background:color}},glyph('done',18)),h('span',null,value)];
}

// Preview the actual markings and pupils. Closed eyes, hats and waving paws
// can hide the difference between options, so only the samples hold still.
export function sample(canvas:HTMLCanvasElement,look:ChiefLook,detail:'pattern'|'pupil'|'eyes'|'rightEye') {
  const c=canvas.getContext('2d')!;
  const w=canvas.width, h=canvas.height;
  const scale=detail==='pattern'?1.43:detail==='pupil'?2.02:4.6;
  const offset=detail==='eyes'?33:detail==='rightEye'?-33:0;
  c.clearRect(0,0,w,h);
  drawChief(c,{...look,hat:'None',mood:'Smile',pose:'Proud'},w/2+offset*w*scale/267,h/2+8*w*scale/267,w*scale);
}

function similar(a:string,b:string) {
  const at=(s:string,i:number)=>parseInt(s.slice(i,i+2),16);
  return [1,3,5].reduce((sum,i)=>sum+(at(a,i)-at(b,i))**2,0)<5100;
}

export function colorTray(read:()=>ChiefLook,edit:(v:ChiefLook)=>void,show:()=>void,
  list:HTMLElement,parts:(part:Group,title:string,values?:readonly string[])=>void) {
  let section:Section='Fur', side:'eyes'|'rightEye'='eyes';
  let update=()=>{};
  const nav=h('div',{class:'ch-colors',role:'group','aria-label':'Paint your Chief'},...sections.map(name=>
    h('button',{type:'button','data-color':name,onclick:()=>{
      section=name; show();
    }},h('i',{'aria-hidden':'true'}),name)));
  function eyes() {
    const controls=h('div',{class:'ch-sides'});
    function eye(key:typeof side,label:string) {
      const canvas=h('canvas',{width:112,height:92,'aria-hidden':'true'});
      const name=h('b');
      const btn=h('button',{type:'button','data-side':key,'aria-pressed':String(key===side),onclick:()=>{
        if (key===side) return;
        side=key; show();
        list.querySelector<HTMLButtonElement>('[data-side='+key+']')?.focus({preventScroll:true});
      }},canvas,h('span',null,label,name));
      return {btn,draw(look:ChiefLook) {
        name.textContent=key==='eyes'||look.rightEye==='Match'?look.eyes:look.rightEye;
        sample(canvas,look,key);
      }};
    }
    const left=eye('eyes','Left'),right=eye('rightEye','Right');
    const match=h('button',{type:'button',class:'ch-match','aria-label':'Match both eyes to the left',onclick:()=>{
      edit({...read(),rightEye:'Match'});
    }},glyph('mirror',18),h('span',null,'Match'));
    controls.append(left.btn,match,right.btn);
    list.append(controls);
    const hint=h('p',{class:'ch-eyes-hint'});
    list.append(hint);
    parts(side,side==='eyes'?'Left eye':'Right eye',choices.eyes);
    parts('pupil','Pupils');
    return ()=>{
      const look=read(),linked=look.rightEye==='Match';
      left.draw(look);right.draw(look);
      match.setAttribute('aria-pressed',String(linked));
      hint.textContent=linked?(side==='eyes'?'Both eyes match. Pick Right to split.':'Choose a color to split the eyes.'):'Left and right as you see them.';
      if (side==='rightEye'&&linked) {
        list.querySelector<HTMLElement>('[data-reading=rightEye]')!.textContent=look.eyes;
        list.querySelector('[data-part=rightEye][value="'+look.eyes+'"]')?.setAttribute('aria-pressed','true');
      }
    };
  }
  function build() {
    update=()=>{};
    switch(section) {
      case 'Eyes': update=eyes(); break;
      case 'Fur': {
        const reset=h('button',{type:'button',class:'ch-restore','aria-label':'Restore natural colors',onclick:()=>edit(naturalColors(read()))},
          glyph('undo',17),'Natural colors');
        parts('coat','Fur');
        list.querySelector('h2')!.append(reset);
        list.append(h('p',{class:'ch-paint-note'},'Restore the original fur, markings, eyes and tail. Undo brings your colors back.'));
        break;
      }
      case 'Marks':
      case 'Tail': {
        const isTail=section==='Tail';
        const part:Color=isTail?'tailDye':'marking';
        const info=h('p',{class:'ch-paint-note',role:'status'});
        list.append(info);
        parts(part,isTail?'Tail color':'Mark color');
        const order=choices.pattern;
        if (isTail) parts('tail','Tail shape');
        else parts('pattern','Markings',[...order.slice(-4),...order.slice(0,-4)]);
        const [paint,shapes]=list.querySelectorAll('h2');
        function jump(dest:HTMLElement) {
          dest.scrollIntoView({block:'start',behavior:'instant'});
          dest.nextElementSibling?.querySelector<HTMLElement>('button')?.focus({preventScroll:true});
        }
        paint.append(h('button',{type:'button',class:'ch-restore ch-jump',onclick:()=>jump(shapes)},'Shapes ↓'));
        shapes.append(h('button',{type:'button',class:'ch-restore ch-jump',onclick:()=>jump(paint)},'Color ↑'));
        update=()=>{
          const look=read(), palette=chiefPalette(look);
          const natural=chiefPalette({...look,marking:'Natural',tailDye:'Natural'});
          list.querySelector<HTMLElement>('[value=Natural] i')!.style.background=isTail?natural.tail:natural.marking;
          const none=isTail?look.tail==='None':look.pattern==='Plain';
          const faint=look[part]!=='Natural' && similar(palette.fur,isTail?palette.tail:palette.marking);
          info.textContent=none?(isTail?'No tail yet. Choose a shape below.':'Plain fur hides color. Choose a marking below.'):
            faint?'This shade blends into your fur. Try a contrasting color.':'';
          info.hidden=!info.textContent;
        };
        break;
      }
    }
  }
  return {nav,build,reset(){section='Fur';side='eyes';},sync(active:boolean){
    nav.hidden=!active;
    if (!active) return;
    const p=chiefPalette(read());
    const colors=[p.fur,p.marking,'linear-gradient(90deg,'+p.leftEye+' 50%,'+p.rightEye+' 50%)',p.tail];
    nav.querySelectorAll('button').forEach((btn,i)=>{
      btn.querySelector('i')!.style.background=colors[i];
      btn.setAttribute('aria-pressed',String(section===sections[i]));
    });
    update();
  }};
}
