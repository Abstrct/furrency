import { h } from '../core/dom';
import { scenery, spotlight } from '../art/masquerade';
import { printPNG } from '../art/png';
import { chiefName, type ChiefLook } from '../game/chief';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
export function bounce(node: HTMLElement, bow=false) {
  if (reduce.matches || document.hidden || !node.animate) return;
  node.getAnimations().forEach(a=>a.cancel());
  node.animate(bow ? [
    { transform:'scale(1,1)' },{ transform:'scale(1.02,.87)' },
    { transform:'translateY(-4%) scale(.98,1.04)' },{ transform:'none' },
  ] : [
    { transform:'scale(.98,.94)' },{ transform:'scale(1.02,1.04)' },{ transform:'none' },
  ], {duration:bow?470:200,easing:'ease-out'});
}

/** The scenery only changes on an act boundary or a resize. The actors
 * get their own transparent layer for a quick reveal with no idle loop. */
export function stage() {
  const set = h('canvas',{class:'mq-set','aria-hidden':'true'});
  const actor = h('canvas',{class:'mq-actor',role:'img'});
  const el = h('div',{class:'mq-scene'},set,actor);
  let act=-1, stars=0, bow=false, look:ChiefLook;
  let w=0, height=0, density=0;
  function paint(change=false) {
    const width=el.clientWidth, size=el.clientHeight;
    if (!width || !size || act<0) return;
    const d=Math.min(window.devicePixelRatio||1,2,Math.sqrt(1_800_000/(width*size)));
    if (w!==width || height!==size || density!==d) {
      w=width; height=size; density=d;
      for (const layer of [set,actor]) {
        layer.width=Math.round(w*d);
        layer.height=Math.round(height*d);
        layer.getContext('2d')!.setTransform(layer.width/w,0,0,layer.height/height,0,0);
      }
      change=true;
    }
    if (change) scenery(set.getContext('2d')!,w,height,act);
    const ink=actor.getContext('2d')!;
    ink.clearRect(0,0,w,height);
    spotlight(ink,w,height,act,look,stars,bow);
  }
  const resize=new ResizeObserver(()=>paint(true));
  resize.observe(el);
  return {
    el,
    show(index:number, outfit:ChiefLook, rating:number, curtain:boolean, animate:boolean) {
      const changed=index!==act;
      act=index; look=outfit; stars=rating; bow=curtain;
      actor.setAttribute('aria-label',chiefName(look)+' in '+look.hat+' and '+look.dye+' '+look.outfit+' · '+look.mood);
      paint(changed);
      if (animate) bounce(actor,curtain);
    },
    stop() {
      resize.disconnect();
      actor.getAnimations().forEach(a=>a.cancel());
      actor.width=set.width=0;
    },
  };
}

/** Capture a single immutable performance. Dismissing the proof, leaving
 * or changing Chief invalidates the pending download. */
export function souvenir(box:HTMLElement, label:string, name:string, paint:(canvas:HTMLCanvasElement)=>void) {
  const paper=h('canvas',{width:1800,height:1200,role:'img','aria-label':label});
  const note=h('p',{role:'status'},'Painting your poster…');
  const save=h('button',{class:'mq-gold mq-download',type:'button',disabled:true,onclick:download},'Download PNG');
  const panel=h('div',{class:'mq-proof'},paper,note,save);
  box.append(panel);
  let url='', closed=false;
  const active=()=>!closed && !!panel.closest('dialog[open]');
  async function draw() {
    try {
      await Promise.allSettled(['Comic','Signs','Titles'].map(font=>document.fonts.load('48px '+font)));
      if (!active()) return;
      paint(paper);
      note.textContent='1800 × 1200 px · Printed on this device';
      save.disabled=false;
    } catch {
      note.textContent='The poster got stuck. Close and try again.';
    }
  }
  async function download() {
    save.disabled=true;
    note.textContent='Printing…';
    try {
      const file=await printPNG(paper);
      if (!active()) return;
      if (!file) throw Error();
      url=URL.createObjectURL(file);
      const link=h('a',{class:'mq-gold mq-download',href:url,download:'furrency-'+name+'.png'},'Download PNG');
      paper.replaceWith(h('img',{src:url,alt:paper.getAttribute('aria-label')!}));
      save.replaceWith(link);
      note.textContent='No download? Hold or right-click the poster to save it.';
      try { link.click(); } catch { /* The picture and link stay available. */ }
    } catch {
      if (!active()) return;
      note.textContent='Couldn’t print. Try again or take a screenshot.';
      save.disabled=false;
    }
  }
  void draw();
  return ()=>{ closed=true; if (url) URL.revokeObjectURL(url); };
}
