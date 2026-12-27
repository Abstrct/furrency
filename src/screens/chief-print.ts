import { drawChief, drawChiefCard } from '../art/chief';
import type { SheetStyle } from '../art/chief-sheet';
import { printPNG } from '../art/png';
import { chiefName, type ChiefLook } from '../game/chief';
import { glyph } from '../ui/glyphs';
import { h } from '../core/dom';

type Format = 'sheet' | 'card' | 'avatar';
const formats:Record<Format,[string,number,number]> = {
  sheet:['Character sheet',1920,2400],
  card:['Profile card',900,1080],
  avatar:['Cutout',1024,1024],
};
const action = (title:string,run:()=>void,cls='') => h('button',{type:'button',class:'ch-button '+cls,onclick:run},title);
const closeButton=(run:()=>void)=>h('button',{type:'button',class:'x','aria-label':'Close',onclick:run},glyph('close',20));

/** Use an immutable look and only build a full resolution sheet when requested.
 * Each new proof invalidates callbacks from previous prints, even across profiles. */
export function printShop(dialog:HTMLDialogElement,look:ChiefLook) {
  let format:Format='sheet', style:SheetStyle='Daybreak';
  let version=0, url='', zoomed=false;
  const modes=h('div',{class:'ch-mode'},...(Object.keys(formats) as Format[]).map(id=>{
    const btn=action(formats[id][0],()=>{if (id!==format) { format=id; refresh(); }});
    btn.dataset.format=id;
    return btn;
  }));
  const styles=h('div',{class:'ch-stock'},...(['Daybreak','Midnight'] as const).map(id=>{
    const btn=action(id,()=>{if (style!==id) { style=id; refresh(); }});
    btn.dataset.style=id;
    return btn;
  }));
  const art=h('canvas',{role:'img','aria-label':chiefName(look)});
  const fallback=h('img',{hidden:true,alt:chiefName(look)});
  const expand=h('span',null,glyph('expand',18));
  const paper=h('button',{type:'button',class:'ch-proof','aria-label':'Enlarge preview',onclick:()=>zoom(true)},art,fallback,expand);
  const status=h('p',{class:'ch-size',role:'status'});
  const save=action('Download PNG',download,'ch-print ch-save');
  const retry=h('a',{class:'ch-file',hidden:true},'Save image again');
  const message=h('div',{class:'ch-ready',role:'status'});
  const back=action('Back to prints',()=>zoom(false),'ch-unzoom');
  const panel=h('div',{class:'ch-shop'},
    h('header',null,h('h2',null,'Print shop'),closeButton(()=>dialog.close())),
    h('div',{class:'ch-paper'},paper),back,
    h('div',{class:'ch-press'},modes,styles,status,save,message,retry,
      h('a',{class:'ch-stickers',href:'#/stickers',onclick:()=>dialog.close()},glyph('star',16),'Make stickers')));
  function zoom(value:boolean) {
    if (!value && !zoomed) return;
    if (value && zoomed) value=false;
    zoomed=value;
    panel.classList.toggle('large',zoomed);
    paper.setAttribute('aria-label',zoomed?'Shrink preview':'Enlarge preview');
    panel.querySelector('.ch-paper')!.scrollTo(0,0);
    (zoomed?back:paper).focus({preventScroll:true});
  }
  const cancel=(event:Event)=>{
    if (zoomed) { event.preventDefault(); zoom(false); }
  };
  function release() {
    if (url) URL.revokeObjectURL(url);
    url='';
    fallback.removeAttribute('src'); fallback.hidden=true;
    retry.removeAttribute('href'); retry.hidden=true;
    message.textContent='';
  }
  const alive=(ticket:number)=>ticket===version && dialog.open && panel.isConnected;
  const fonts=Promise.all(['48px Comic','48px Signs','48px Titles','900 22px Nunito'].map(f=>document.fonts.load(f))).catch(()=>{});
  async function paint(target:HTMLCanvasElement, full:boolean,ticket:number) {
    const kind=format, stock=style;
    const [,width,height]=formats[kind];
    const sheet=kind==='sheet'?await import('../art/chief-sheet'):null;
    await fonts;
    if (!alive(ticket)) return;
    target.width=sheet&&!full?800:width;
    target.height=sheet&&!full?1000:height;
    if (sheet) sheet.drawSheet(target,look,stock);
    else if (kind==='avatar') drawChief(target.getContext('2d')!,look,512,512,1024);
    else drawChiefCard(target.getContext('2d')!,look);
  }
  async function refresh() {
    const ticket=++version;
    release();
    save.disabled=paper.disabled=true;
    art.hidden=true;
    styles.hidden=format!=='sheet';
    modes.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.format===format)));
    styles.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.style===style)));
    const [title,width,height]=formats[format];
    status.textContent='Preparing picture…';
    try {
      await paint(art,false,ticket);
      if (!alive(ticket)) return;
      art.hidden=false; art.classList.toggle('transparent',format==='avatar');
      art.setAttribute('aria-label',title+' of '+chiefName(look)+(format==='sheet'?' · '+style:''));
      status.textContent=(format==='avatar'?'Transparent · ':'')+width+' × '+height+' px';
      save.disabled=paper.disabled=false;
    } catch {
      if (alive(ticket)) status.textContent='Couldn’t load this print. Try another format.';
    }
  }
  async function download() {
    if (save.disabled) return;
    const ticket=++version;
    save.disabled=true; save.textContent='Printing…';
    release(); art.hidden=false;
    const file='furrency-'+look.name.toLowerCase()+'-'+format+'.png';
    try {
      const copy=h('canvas');
      await paint(copy,true,ticket);
      if (!alive(ticket)) return;
      const blob=await printPNG(copy);
      if (!alive(ticket)) return;
      if (!blob) throw Error('No PNG');
      url=URL.createObjectURL(blob);
      fallback.src=retry.href=url; retry.download=file;
      fallback.hidden=retry.hidden=false; art.hidden=true;
      message.textContent='No download? Hold or right-click the picture to save it.';
      try { retry.click(); } catch { /* Save manually from the image or link. */ }
    } catch {
      if (!alive(ticket)) return;
      // Encoding may be unavailable even if the preview rendered.
      message.textContent='Couldn’t save. Enlarge the preview to take a screenshot.';
    } finally {
      if (alive(ticket)) { save.disabled=false; save.textContent='Download PNG'; }
    }
  }
  dialog.setAttribute('aria-label','Export chief');
  dialog.replaceChildren(panel);
  dialog.addEventListener('cancel',cancel);
  // Native close events are queued. A quick switch from Compare can
  // deliver its close event after the print shop is already showing.
  function cleanup() {
    if (dialog.open && panel.isConnected) return;
    dialog.removeEventListener('close',cleanup);
    ++version; release(); dialog.removeEventListener('cancel',cancel);
    panel.remove();
  }
  dialog.addEventListener('close',cleanup);
  dialog.showModal();
  refresh();
}
