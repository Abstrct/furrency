import './rehearsal.css';
import type { Ctx, Screen } from './types';
import { ctx2d } from '../art/ink';
import { drawShift, type ShiftArt } from '../art/shift';
import { audio } from '../core/audio';
import { h } from '../core/dom';
import { advance, begin, describe, type Move, type Trial } from '../game/rehearsal';
import { glyph, type GlyphName } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';

function scene(trial: Trial): ShiftArt {
  const { page } = trial;
  const { digs, forges } = describe(trial);
  if (page === 'wake') return { beat:'wake', mole:false, badger:false };
  if (page === 'early') return { beat:'badger', mole:false };
  if (page === 'stolen') return { beat:'stolen', away:true };
  if (page === 'finale') return { beat:'finale' };
  if (page === 'guard' || page === 'outing') return { beat:page, away:false, mole:true, badger:false };
  return forges ? { beat:'forge', step:forges, total:6, badger:true }
    : { beat:'dig', step:digs, total:3, mole:true, badger:false };
}

function sign(icon: GlyphName | number, label: string) {
  return [typeof icon === 'number' ? kinIcon(icon, 46, { still:true }) : glyph(icon, 21), h('span', null, label)];
}

function button(key: string, label: string, icon: GlyphName | number, action: () => void, color = '') {
  return h('button',{ type:'button', class:'rh-button '+color, 'data-key':key, 'aria-label':label, onclick:action }, ...sign(icon,label));
}

function track(kind: 'dig' | 'forge', count: number, total: number) {
  return h('div',{ class:'rh-track rh-'+kind, role:'progressbar', 'aria-label':kind+' steps credited',
    'aria-valuemin':'0', 'aria-valuemax':total, 'aria-valuenow':count },
    h('b',null,glyph(kind,17),kind+' '+count+'/'+total),
    h('div',null,...Array.from({length:total}, (_,i)=>h('i',{ class:i<count?'rh-filled':'' }))));
}

export function rehearsal(ctx: Ctx): Screen {
  let trial = begin();
  const den = ctx.param === 'den';
  const canvas = h('canvas',{ 'aria-hidden':'true' });
  const day = h('b',{ class:'rh-day' });
  const image = h('div',{ class:'rh-scene' },canvas,day);
  const stock = h('div',{ class:'rh-stock', 'aria-label':'Sample resources' });
  const report = h('div',{ class:'rh-report' });
  const controls = h('div',{ class:'rh-choices' });
  const tools = h('div',{ class:'rh-tools' });
  const panel = h('section',{ class:'rh-play', 'aria-labelledby':'rh-title' },report,controls,tools);
  const heading = h('h2',{id:'rh-rules-title', tabIndex:-1},'From soil to Alpha');
  const guide = h('dialog',{ class:'rh-guide', 'aria-labelledby':'rh-rules-title' }, heading,
    h('p',null,'This fictional Den plays a whole run in seconds. No orders, saves or rewards carry over.'),
    h('ol',null,
      h('li',null,h('b',null,'Dig. '),'Wake Mole once per day. Here, three consecutive days earn a shard when the payout lands.'),
      h('li',null,h('b',null,'Guard. '),'Raids can take exposed shards. At home your pack can defend them. A real raid can’t be undone.'),
      h('li',null,h('b',null,'Forge. '),'Wake Badger on six consecutive days in this example. The shard stays at risk until the forge pays out. Raiders can’t take Alpha.')),
    h('p',null,'In a real Den, check the daily count and keep this tab open during a Howl. A new day starts at 00:00 UTC.'),
    button('close','Got it','done',()=>guide.close(),'rh-gold'));
  const back = h('a',{class:'rh-button', href:den?'#/den':'#/nook', 'data-key':'back'}, ...sign('back',den?'Den':'Nook'));
  const header = h('header',{class:'rh-head'},back,
    h('div',null,h('h1',null,'Morning Shift'),h('b',null,'Sample Den · No orders')),
    button('restart','Restart','redo',()=>play('restart')));
  const status = h('div',{ class:'sr', role:'status', 'aria-atomic':'true' });
  const el = h('section',{ class:'screen rehearsal' },
    h('div',{class:'rh-scroll'},h('div',{class:'rh-shell'},header,
      h('div',{class:'rh-board'},h('div',{class:'rh-picture'},image,stock),panel))),guide,status);

  // One painting per scene change or resize. A turn has no background loop.
  let last = '';
  function draw() {
    if (!canvas.isConnected || !canvas.clientWidth || !canvas.clientHeight) return;
    const scale = Math.min(2, devicePixelRatio || 1, 1600 / canvas.clientWidth);
    const w = Math.round(canvas.clientWidth*scale), h = Math.round(canvas.clientHeight*scale);
    const key = trial.page+'-'+w+'-'+h;
    if (key === last) return;
    last = key;
    if (canvas.width !== w || canvas.height !== h) { canvas.width=w; canvas.height=h; }
    drawShift(ctx2d(canvas),w,h,scene(trial));
  }
  const resize = new ResizeObserver(draw);
  resize.observe(image);

  function play(move: Move) {
    const next = advance(trial,move);
    if (next === trial) return;
    const focused = el.contains(document.activeElement);
    trial = next;
    paint();
    if (focused) controls.querySelector<HTMLElement>('button,a')?.focus({preventScroll:true});
    if (move === 'paid' || move === 'dug') audio.coin();
    else if (move === 'chase') audio.thud();
    else if (move === 'dig' || move === 'mole') audio.dig();
    else if (move === 'forge' || trial.page === 'forge1') audio.forge();
    else audio.click('pop');
  }

  function key(move: Move, label: string, icon: GlyphName | number, color = '') {
    return button(move,label,icon,()=>play(move),color);
  }

  function paint() {
    const { page } = trial;
    const d = describe(trial);
    el.dataset.step = page;
    day.replaceChildren(glyph('sun',17),'Day '+d.day);
    const resource = (label: string, icon: GlyphName, n: number) =>
      h('div',{ class:n?'rh-lit':'' },glyph(icon,25),h('b',null,n),h('span',null,label));
    const balance = [d.buried,d.exposed,d.alpha].join('');
    if (stock.dataset.balance !== balance) {
      stock.dataset.balance = balance;
      stock.replaceChildren(resource('Buried','root',d.buried),resource('Exposed','shard',d.exposed),resource('Alpha','alpha',d.alpha));
    }
    report.replaceChildren(
      h('div',{class:'rh-tracks'},track('dig',d.digs,3),track('forge',d.forges,6)),
      h('div',{class:'rh-copy'},h('h2',{id:'rh-title'},d.title),h('p',null,d.story)));
    const primary = (move: Move, label: string, icon: GlyphName | number) => key(move,label,icon,'rh-gold');
    switch (page) {
      case 'wake': controls.replaceChildren(primary('mole','Wake Mole',14),key('badger','Wake Badger',15,'rh-mint')); break;
      case 'early': controls.replaceChildren(primary('mole','Wake Mole',14)); break;
      case 'dig1': case 'dig2': controls.replaceChildren(primary('dig','Day '+(d.day+1)+' · Wake & dig','dig')); break;
      case 'dig3': controls.replaceChildren(primary('dug','See dig payout','shard')); break;
      case 'outing': controls.replaceChildren(primary('guard','Stand guard','guard'),key('chase','Chase pie!',5,'rh-mint')); break;
      case 'stolen': controls.replaceChildren(primary('undo','Rewind outing','undo')); break;
      case 'guard': controls.replaceChildren(primary('badger','Wake Badger',15)); break;
      case 'forge6': controls.replaceChildren(primary('paid','See forge payout','alpha')); break;
      case 'finale': controls.replaceChildren(
        h('a',{class:'rh-button rh-gold',href:'#/den','data-key':'den'},...sign('den','Real Den')),
        h('a',{class:'rh-button rh-mint',href:'#/nook','data-key':'nook'},...sign('nook','Solo Nook'))); break;
      default: controls.replaceChildren(primary('forge','Day '+(d.day+1)+' · Wake & forge','forge'));
    }
    const undo = key('undo','Undo','undo');
    undo.disabled = !trial.past.length;
    tools.replaceChildren(button('guide','Guide','book',()=>{
      guide.showModal();
      guide.scrollTop = 0;
      heading.focus({preventScroll:true});
    }));
    if (page !== 'stolen') tools.prepend(undo);
    if (advance(trial,'jump') !== trial) tools.append(key('jump',page==='finale'?'Retry outing':'Skip to outing','go'));
    if (advance(trial,'finish') !== trial) tools.append(key('finish','Skip '+(6-d.forges)+' days','go'));
    status.textContent = 'Day '+d.day+'. '+d.title+' '+d.story+' Dig '+d.digs+' of 3. Forge '+d.forges+' of 6. '+
      d.buried+' buried, '+d.exposed+' exposed, '+d.alpha+' sample Alpha.';
    draw();
  }

  paint();
  return {el, title:'Morning Shift', leave() { resize.disconnect(); guide.close(); }};
}
