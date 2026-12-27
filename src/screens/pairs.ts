import './pairs.css';
import { h } from '../core/dom';
import { audio } from '../core/audio';
import { drawChief } from '../art/chief';
import { drawPair, type Partner } from '../art/pairs';
import { ctx2d } from '../art/ink';
import { printPNG } from '../art/png';
import { drawGlyph, glyph, type GlyphName } from '../ui/glyphs';
import { wallet } from '../wallet/wallet';
import { readHome, watchHome } from '../game/home';
import { chiefName, defaultChief, readChief, type ChiefLook } from '../game/chief';
import { backdrops, captions, poses, invitation, sitting, surprise, type Portrait } from '../game/pairs';
import { beastName } from '../lore';
import type { Ctx, Screen } from './types';

const reactions = [
  ['That high paw lit up the sky!', 'Picnic rule one. Never high-paw a sandwich.', 'One high paw. Two sticky paws.'],
  ['The moon blinked first!', 'The bees want a copy!', 'I ordered a muffin. It winked at me.'],
  ['We can hide behind the lanterns.', 'Is there room under your hat?', 'Pretend we’re reading the menu.'],
  ['The stars are our opening act.', 'Encore! The ants are cheering!', 'We accept tips in pie.'],
];
const gestures:[ChiefLook['pose'],ChiefLook['mood']][]=[
  ['Wave','Smile'],['Paws up','Joy'],['Shy','Blep'],['Proud','Wink'],
];

function button(label:string, icon:GlyphName, onClick:()=>void, css='') {
  return h('button',{class:'pp-btn '+css,type:'button',onclick:onClick},glyph(icon,21),h('span',null,label));
}
function link(label:string, href:string) {
  return h('a',{class:'pp-btn pp-back',href},glyph('back',19),label);
}
function pad(w:number) {
  return h('canvas',{width:w,height:w*2/3,role:'img'});
}
function sitter(player?:string):Partner {
  return {look:readChief(player),pal:readHome(player).companion};
}
function describe(host:Partner,guest:Partner,style:Portrait) {
  const name=(p:Partner)=>chiefName(p.look)+' with '+beastName(p.pal);
  const sides=style.swap?[guest,host]:[host,guest];
  return [poses[style.pose],backdrops[style.backdrop],sides.map(name).join(' and '),captions[style.caption]].filter(Boolean).join('. ');
}
function photo(canvas:HTMLCanvasElement,host:Partner,guest:Partner,style:Portrait) {
  const c=ctx2d(canvas);
  c.save();
  drawPair(c,canvas.width,canvas.height,host,guest,style);
  c.restore();
  canvas.setAttribute('aria-label',describe(host,guest,style));
}

/** Three consecutive poses fit on a single souvenir. The source photo and
 * both Chiefs stay as they were when the player opened the strip. */
function film(host:Partner,guest:Partner,style:Portrait) {
  const canvas=h('canvas',{width:1296,height:2712,role:'img'});
  const c=ctx2d(canvas);
  c.fillStyle='#fff1d3'; c.fillRect(0,0,1296,2712);
  const rows=[];
  for(let i=0;i<3;i++) {
    const y=48+842*i, pose=(style.pose+i)%poses.length;
    c.save(); c.translate(48,y); c.beginPath(); c.rect(0,0,1200,800); c.clip();
    drawPair(c,1200,800,host,guest,{...style,pose,caption:i?0:style.caption});
    c.strokeStyle='#2e1538'; c.lineWidth=11; c.strokeRect(0,0,1200,800);
    c.restore();
    rows.push(poses[pose]);
  }
  c.fillStyle='#36183e'; c.font='90px Comic, sans-serif'; c.textAlign='center';
  if(style.caption) c.fillText('FURRENCY   /   DOUBLE TAKE',648,2652);
  else for(let i=-2;i<=2;i++) drawGlyph(c,i?'star':'paw',648+i*121,2623,i?55:79,i?'#e67868':'#36183e');
  canvas.setAttribute('aria-label','Photo strip with '+host.look.name+' and '+guest.look.name+'. '+rows.join(', '));
  return canvas;
}

export function pairs(ctx:Ctx):Screen {
  const entry=sitting(ctx.param);
  if(!entry) return {
    title:'Photo invite',leave(){},el:h('section',{class:'screen pp-missing scrolls'},
      glyph('camera',72),h('h1',null,'Out of frame!'),h('p',null,'This photo invite is incomplete. Ask your friend for the full link.'),
      link('Try a sample photo','#/pairs/sample'),link('My Nook','#/nook')),
  };
  const {host,kind}=entry;
  const back=kind==='postcard'?link('Visit','#/visit/'+ctx.param):kind==='sample'?link('Post','#/nook/post'):link('My Nook','#/nook');
  const owner=()=>wallet.active?.playerId;
  let player=owner(), guest=sitter(player), style={...entry.style};
  let gone=false, pending=0, generation=0, painted='', clearNotice=0;
  const fonts=document.fonts.load('72px Comic').catch(()=>[]);
  const image=pad(600);
  const left=h('span'), right=h('span');
  const tags=h('div',{class:'pp-tags'},left,glyph('paw',23),right);
  const dialogue=h('p',{class:'pp-line',role:'status','aria-atomic':'true'});
  const notice=h('div',{class:'pp-message',role:'status'});
  const dialog=h('dialog',{class:'pp-dialog'});
  const surpriseBtn=button('Surprise','dice',()=>update(surprise(style)),'pp-random');
  const header=h('header',{class:'pp-head'},back,h('h1',null,'Double Take'),surpriseBtn);
  const enlarge=h('button',{class:'pp-picture',type:'button','aria-label':'Enlarge photo',onclick:()=>void preview('photo')},
    image,h('i',null,glyph('expand',20)));
  const poseBtns=poses.map((name,i)=>h('button',{type:'button','aria-label':name,
    onclick:()=>update({...style,pose:i})},h('canvas',{width:164,height:132,'aria-hidden':'true'}),name));
  const gesturesRow=h('div',{class:'pp-poses',role:'group','aria-label':'Pose'},poseBtns);
  function menu(name:string, field:'caption'|'backdrop', items:readonly string[]) {
    const select=h('select',{'aria-label':name},items.map(t=>h('option',null,t||'No caption')));
    select.onchange=()=>update({...style,[field]:select.selectedIndex});
    return {select,el:h('label',null,name,select)};
  }
  const bg=menu('Scene','backdrop',backdrops), caption=menu('Caption','caption',captions);
  const swap=button('Swap sides','mirror',()=>update({...style,swap:!style.swap}),'pp-swap');
  const strip=button('Photo strip','camera',()=>void preview('strip'),'pp-strip');
  const save=button('Save photo','out',()=>void download(save,notice),'pp-primary pp-save');
  const share=button(kind==='invite'?'Invite back':'Invite a friend','letter',()=>void preview('invite'),'pp-share');
  const options=h('aside',{class:'pp-controls','aria-label':'Photo controls'},
    dialogue,gesturesRow,h('div',{class:'pp-row pp-fields'},bg.el,caption.el),
    h('div',{class:'pp-row'},swap,strip),
    h('div',{class:'pp-row pp-actions'},save,share),notice);
  const stage=h('div',{class:'pp-stage'},h('div',{class:'pp-plate'},enlarge,tags));
  const el=h('section',{class:'screen pairs'},header,h('div',{class:'pp-wrap'},stage,options),dialog);

  function paint() {
    pending=0;
    if(gone || !image.isConnected || !image.clientWidth) return;
    const width=3*Math.ceil(Math.min(1800,Math.max(540,image.clientWidth*Math.min(2,devicePixelRatio||1)))/3);
    const key=JSON.stringify([generation,style,width,document.fonts.check('72px Comic')]);
    if(key===painted) return;
    if(image.width!==width) { image.width=width; image.height=width*2/3; }
    photo(image,host,guest,style);
    painted=key;
  }
  function requestPaint() {
    if(!pending&&!gone) pending=requestAnimationFrame(paint);
  }
  const size=new ResizeObserver(requestPaint);
  function posesOfGuest() {
    poseBtns.forEach((b,i)=>{
      const [pose,mood]=gestures[i];
      const c=ctx2d(b.querySelector('canvas')!);
      c.clearRect(0,0,164,132);
      drawChief(c,{...guest.look,pose,mood},82,75,104);
    });
  }
  function show() {
    const [them,me]=style.swap?[right,left]:[left,right];
    them.textContent=(kind==='sample'?'Sample · ':'')+host.look.name;
    me.textContent='You · '+guest.look.name;
    me.className='pp-me'; them.className='';
    dialogue.replaceChildren(h('b',null,host.look.name+' says '),'“'+reactions[style.pose][style.backdrop]+'”');
    poseBtns.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===style.pose)));
    bg.select.selectedIndex=style.backdrop;
    caption.select.selectedIndex=style.caption;
    swap.setAttribute('aria-pressed',String(style.swap));
    notice.textContent='';
    requestPaint();
  }
  function update(next:Portrait) {
    style=next; show(); audio.click();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      dialogue.animate?.([{transform:'translateY(3px)'},{transform:'translateY(0)'}],{duration:155});
    }
  }
  async function download(btn:HTMLButtonElement, status:HTMLElement, source?:HTMLCanvasElement, isStrip=false) {
    if(btn.disabled) return;
    const ticket=generation, pose={...style};
    const current=()=>!gone && ticket===generation && btn.isConnected && (btn===save||dialog.open);
    const label=btn.querySelector('span')!, original=label.textContent;
    clearTimeout(clearNotice);
    btn.disabled=true;
    label.textContent='Saving…';
    status.textContent='';
    try {
      await fonts;
      if(!current()) return;
      const sheet=source??pad(2400);
      if(!source) photo(sheet,host,guest,pose);
      const blob=await printPNG(sheet);
      if(!current()) return;
      if(!blob) throw Error('No image');
      const url=URL.createObjectURL(blob);
      const a=h('a',{href:url,download:isStrip?'Furrency-Photo-Strip.png':'Furrency-Double-Take.png'});
      a.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      status.textContent='PNG ready · '+sheet.width+' × '+sheet.height;
      audio.coin();
    } catch {
      if(current()) status.textContent='Couldn’t save the photo. Try again.';
    } finally {
      btn.disabled=false;
      label.textContent=original;
      if(status===notice && current()) clearNotice=window.setTimeout(()=>{notice.textContent='';},3000);
    }
  }

  async function preview(mode:'photo'|'strip'|'invite') {
    const ticket=generation;
    await fonts;
    if(gone||generation!==ticket||dialog.open) return;
    const invite=mode==='invite', isStrip=mode==='strip';
    const title=invite?'A new guest’s view':isStrip?'Photo strip':'Double Take';
    const close=button('Close','close',()=>dialog.close(),'pp-close');
    const note=h('p',{class:'pp-status',role:'status'});
    const art=isStrip?film(host,guest,style):pad(invite?960:2400);
    const tools=h('div',{class:'pp-tools'});
    if(invite) {
      const token=invitation(guest,style);
      const sent=sitting(token)!;
      const url=new URL(location.href);
      url.username=url.password=url.search='';
      url.hash='#/pairs/'+token;
      photo(art,sent.host,{look:defaultChief,pal:8},sent.style);
      const copy=button('Copy photo invite','copy',async()=>{
        const value=url.href;
        try {
          await navigator.clipboard.writeText(value);
          if(dialog.open && note.isConnected) note.textContent='Link copied. Share it with a friend!';
        } catch {
          if(!dialog.open || !note.isConnected) return;
          note.textContent='Select and copy this link.';
          const field=tools.querySelector('input')??h('input',{class:'pp-url',readOnly:true,value,'aria-label':'Photo invite link'});
          tools.append(field); field.focus(); field.select();
        }
      },'pp-primary pp-copy');
      tools.append(h('p',null,'Your friend brings their own Chief and pal on the '+(sent.style.swap?'left':'right')+'.'),
        h('p',null,'Anyone with this link sees your Chief, pal, scene, pose and caption. Your room, Paw and previous visitors stay private.'),copy,note);
    } else {
      if(!isStrip) photo(art,host,guest,style);
      const dl=button(isStrip?'Save strip':'Save photo','out',()=>void download(dl,note,art,isStrip),'pp-primary pp-print');
      tools.append(dl,note);
    }
    dialog.dataset.mode=mode;
    dialog.setAttribute('aria-label',title);
    dialog.replaceChildren(h('header',null,h('h2',null,title),close),h('div',{class:'pp-proof'},art),tools);
    dialog.showModal();
  }
  dialog.addEventListener('click',e=>{ if(e.target===dialog) dialog.close(); });
  dialog.addEventListener('close',()=>{ if(!dialog.open) dialog.replaceChildren(); });
  function refresh() {
    const next=sitter(player);
    if(JSON.stringify(guest)===JSON.stringify(next)) return;
    generation++; dialog.close();
    guest=next; posesOfGuest(); show();
  }
  let unwatch=watchHome(player,refresh);
  const off=wallet.onChange(()=>{
    if(owner()===player) return;
    generation++; dialog.close(); unwatch();
    player=owner(); guest=sitter(player); style={...entry.style};
    unwatch=watchHome(player,refresh);
    posesOfGuest(); show();
  });
  function stored(event:StorageEvent) {
    if(!event.key || event.key.startsWith('furrency.chief.v1.')) refresh();
  }
  return {el,title:'Double Take',enter(){
    posesOfGuest(); show(); size.observe(image);
    window.addEventListener('storage',stored);
    void fonts.then(requestPaint);
  },leave(){
    gone=true; clearTimeout(clearNotice); cancelAnimationFrame(pending); size.disconnect();
    dialog.close(); off(); unwatch(); window.removeEventListener('storage',stored);
  }};
}
