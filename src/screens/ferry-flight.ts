/* The sky is drawn once for a layout. Only the little ferry moves. Each
 * island has one native control, with the same center as its painted stop. */
import { drawSea, drawFerry, drawIsland, drawWhale, type Point } from '../art/ferry';
import { h } from '../core/dom';
import { directory, ports, type Port, type FerryStatus } from '../game/ferry';

// Centered buttons stay on whole pixels even at 1x.
const even=(size:number)=>Math.round(size/2)*2;
const group = (w:number,h:number) => {
  const tall = h > w * .99;
  const wide = w > h * 1.55;
  const point = (x:number,y:number) => ({x:Math.round(x*w),y:Math.round(y*h)});
  const stops:Record<Port,Point> = {
    nook:point(tall?.19:.16, .468),
    studio:point(.176, wide?.165:.157),
    lantern:point(.5, tall?.135:.145),
    cup:point(.822, .169),
    arcade:point(.83,.487),
    practice:point(.709,tall?.788:h<194?.766:.782),
    den:point(.282,h<194?.766:.782),
  };
  return {stops, cloud:point(.493,tall?.493:.475)};
};

function pen(canvas:HTMLCanvasElement,w:number,h:number) {
  const scale = Math.min(window.devicePixelRatio || 1,2,Math.sqrt(2_000_000/(w*h)));
  canvas.width = Math.round(w*scale);
  canvas.height = Math.round(h*scale);
  const c = canvas.getContext('2d')!;
  c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  return c;
}

function setPosition(el:HTMLElement, at:Point,w:number,h:number) {
  Object.assign(el.style,{top:at.y+'px',left:at.x+'px',width:w+'px',height:h+'px'});
}

export function sky(start:Port,data:FerryStatus,visit:(port:Port)=>void,tickle:()=>void) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const sea = h('canvas',{class:'cf-sea','aria-hidden':'true'});
  const icons = ports.map(id=>h('button',{class:'cf-port',type:'button','data-port':id,
    'aria-label':directory[id].name,'aria-pressed':String(start===id),tabIndex:start===id?0:-1,
    'aria-controls':'cf-ticket',onclick:()=>visit(id)},
    h('canvas',{'aria-hidden':'true'}),h('span',null,directory[id].name),
    h('b',{'aria-hidden':'true',hidden:data.next?.port!==id},'★')));
  const whaleArt = h('canvas',{'aria-hidden':'true'});
  const whale = h('button',{class:'cf-whale','aria-label':'Tickle the snoring cloud',type:'button',onclick:tickle},
    whaleArt,h('span',{'aria-hidden':'true'},'Zzz'));
  const boat = h('canvas',{class:'cf-ship','aria-hidden':'true'});
  const el = h('div',{class:'cf-world',role:'group','aria-label':'Choose an island. Use the arrow keys to sail.'},
    sea,icons,whale,boat);
  let selected=start, state=data, awake=false, gone=false;
  let width=0,height=0,token=0;
  let island=0, creature=0;
  let positions:ReturnType<typeof group>;
  const waves = new Set<Animation>();

  function cancel() {
    for (const wave of waves) wave.cancel();
    waves.clear();
  }
  function animate(node:HTMLElement, frames:Keyframe[], duration:number) {
    if (calm.matches || document.hidden) return;
    const wave = node.animate(frames,{duration,easing:'cubic-bezier(.25,.78,.38,1)'});
    waves.add(wave);
    wave.onfinish = () => waves.delete(wave);
  }
  function moor(fly:boolean) {
    const pos = positions.stops[selected];
    const size = Math.round(Math.min(width*.15,island*.6));
    const x = pos.x + (pos.x >= width*.65 ? -1 : 1)*island*(selected==='arcade'||selected==='nook'?.518:.46);
    const y = Math.max(size*.38,pos.y-island*(selected==='arcade'?.15:selected==='nook'?.19:.225));
    const left = Math.round(x-size/2), top = Math.round(y-size/2.9);
    // Keep the ship's current visual position if another ticket is tapped in flight.
    let dx = 0, dy = 0;
    if (fly && !calm.matches) {
      const rect=boat.getBoundingClientRect(), area=el.getBoundingClientRect();
      dx=rect.left-area.left-left; dy=rect.top-area.top-top;
    }
    cancel();
    setPosition(boat,{x:left,y:top},size,Math.round(size/1.45));
    if (dx || dy) {
      const bank = dx<0 ? 1 : -1;
      const arc=Math.min(height*.16,Math.hypot(dx,dy)*.28,(y+dy/2)*.7);
      animate(boat,[
        {transform:'translate('+dx+'px,'+dy+'px)'},
        {transform:'translate('+dx/2+'px,'+(dy/2-arc)+'px) rotate('+(-11*bank)+'deg)',offset:.48},
        {transform:'translate(0,3px) rotate('+(6*bank)+'deg)',offset:.91},
        {transform:'none'},
      ],520);
    }
  }
  function drawCloud() {
    drawWhale(pen(whaleArt,creature,even(creature/1.45)),creature,even(creature/1.45),awake);
    whale.querySelector('span')!.textContent = awake ? '♥' : 'Zzz';
    whale.setAttribute('aria-label',awake?'Tickle the cloud whale again':'Tickle the snoring cloud');
  }
  function paint() {
    token=0;
    if (gone || document.hidden || !el.isConnected) return;
    const w=el.clientWidth, h=el.clientHeight;
    if (!w || !h || (w===width && h===height)) return;
    width=w; height=h;
    positions=group(w,h);
    drawSea(pen(sea,w,h),w,h,positions.stops);
    island=even(Math.min(w*.294,h*.365,330));
    const tall=even(island/1.45);
    const label=Math.max(12,Math.min(26,Math.floor(Math.min(w*.043,h*.062))));
    el.style.setProperty('--cf-label',label+'px');
    for (let i=0;i<ports.length;i++) {
      const id=ports[i], button=icons[i], image=button.querySelector('canvas')!;
      drawIsland(pen(image,island,tall),island,tall,id,{pal:state.pal,lantern:state.lit,trophy:state.trophy});
      setPosition(button,positions.stops[id],Math.max(island,even(w*.253)),tall);
      image.style.width=island+'px';
      button.querySelector('b')!.hidden=state.next?.port!==id;
      button.setAttribute('aria-label',directory[id].name+', '+state.hints[id]);
    }
    creature=even(island*.87);
    setPosition(whale,positions.cloud,creature,even(creature/1.45));
    drawCloud();
    const ferryW=Math.round(Math.min(width*.15,island*.6));
    drawFerry(pen(boat,ferryW,Math.round(ferryW/1.45)),ferryW,Math.round(ferryW/1.45));
    moor(false);
  }
  function schedule() {
    if (!gone && !document.hidden && !token) token=requestAnimationFrame(paint);
  }
  function motion() {
    cancel();
    if (!document.hidden) schedule();
    else if (token) {cancelAnimationFrame(token);token=0;}
  }
  const observer = new ResizeObserver(schedule);
  return {
    el,whale,
    enter() {
      observer.observe(el); paint();
      document.addEventListener('visibilitychange',motion);
      calm.addEventListener('change',motion);
    },
    reset(status:FerryStatus) {
      state=status; awake=false; width=0; paint();
    },
    choose(id:Port,focus=false) {
      const before=selected;
      selected=id;
      const button=icons[ports.indexOf(id)];
      for (const icon of icons) {
        icon.setAttribute('aria-pressed',String(icon===button));
        icon.tabIndex=icon===button?0:-1;
      }
      if (focus) button.focus({preventScroll:true});
      if (width && before!==id) moor(true);
      if (awake && creature) { awake=false; drawCloud(); }
    },
    tickle() {
      if (!creature) return;
      awake=true;
      drawCloud();
      cancel();
      animate(whaleArt,[{transform:'scale(1.06,.87)'},{transform:'translateY(-18%) rotate(8deg)'},
        {transform:'translateY(-9%) rotate(-5deg)'},{transform:'none'}],650);
    },
    leave() {
      gone=true;
      document.removeEventListener('visibilitychange',motion);
      calm.removeEventListener('change',motion);
      observer.disconnect();
      if (token) cancelAnimationFrame(token);
      cancel();
    },
  };
}
