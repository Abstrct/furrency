import { h } from '../core/dom';
import { glyph } from '../ui/glyphs';
import { compose, frames } from '../art/souvenir';
import { NOOK_NAMES } from '../game/home';
import { beastName } from '../lore';

export function openPhoto(desk: HTMLDialogElement, source: HTMLCanvasElement, room: {title:number; companion:number}) {
  let frame: typeof frames[number] = 'Postcard', close = false;
  const print = h('canvas', { role:'img' });
  const notice = h('p', { class:'nk-proof-note', role:'status' });
  const buttons = frames.map(style => h('button', { type:'button', class:'nk-btn',
    onclick:() => { frame = style; draw(); } }, style));
  const zoom = h('button',{ type:'button', class:'nk-btn', onclick:() => { close = !close; draw(); } });
  const save = h('button',{type:'button', class:'nk-btn gold', onclick:() => {
    save.disabled = true;
    const name = 'Furrency-' + NOOK_NAMES[room.title].replaceAll(' ', '-') + '-' + frame + '.png';
    print.toBlob(blob => {
      if (!desk.open || !desk.contains(print)) return;
      save.disabled = false;
      if (!blob) { notice.textContent = 'Couldn’t save that photo. Try again.'; return; }
      const url = URL.createObjectURL(blob);
      h('a', {href:url,download:name}).click();
      setTimeout(() => URL.revokeObjectURL(url),20000);
    }, 'image/png');
  }}, glyph('out',18), 'Save PNG');
  function draw() {
    compose(print, source, frame, close, room);
    buttons.forEach((b,i) => b.setAttribute('aria-pressed', String(frames[i] === frame)));
    zoom.replaceChildren(glyph(close ? 'shrink' : 'expand',18), close ? 'Full room' : 'Close-up');
    print.setAttribute('aria-label', frame + ' photo with ' + beastName(room.companion) + ' in ' + NOOK_NAMES[room.title]);
    notice.textContent = print.width + ' × ' + print.height + ' · Only the picture is saved';
  }
  desk.replaceChildren(h('div',{class:'nk-proof-art'},print),
    h('div',{class:'nk-proof-tools'},
      h('header',null, h('h2',null,'Photo booth'), closeButton(desk)),
      h('div',{ class:'nk-frames nk-actions', role:'group', 'aria-label':'Picture frame'},buttons),
      h('div',{ class:'nk-actions'}, zoom, save),notice));
  draw(); desk.showModal();
}

export function closeButton(desk:HTMLDialogElement) {
  return h('button', {type:'button', class:'nk-btn', 'aria-label':'Close preview', onclick:() => desk.close()},glyph('close',20));
}
