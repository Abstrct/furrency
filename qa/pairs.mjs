// node --import tsx qa/pairs.mjs [loopback URL]
// Isolated contexts and an in-memory clipboard. No system clipboard or live Paw.
// Set PAIR_SHOTS to an existing folder to keep illustrations and screenshots.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { downloadedPNG } from './lib/download.mjs';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { asSpecies, defaultChief } from '../src/game/chief.ts';
import { newHome } from '../src/game/home.ts';
import { postcard } from '../src/game/postcards.ts';
import { sitting } from '../src/game/pairs.ts';

const app=process.argv[2]||'http://127.0.0.1:5298/';
assert(['127.0.0.1','localhost'].includes(new URL(app).hostname));
const shots=process.env.PAIR_SHOTS;
const browser=await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'
]});
const q=s=>'document.querySelector('+JSON.stringify(s)+')';
const focus=s=>'document.activeElement==='+q(s);
const image='.pp-picture canvas', shot='.pp-proof canvas', modal='.pp-dialog[open]';
const choice=i=>'.pp-poses button:nth-child('+i+')';
const look={...asSpecies(defaultChief,'Lynx'),name:'Briar',hat:'Witch',wings:'Feather',horns:'Ram',outfit:'Sailor',eyes:'Violet'};
const settle='new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))';
const signed=String.raw`Object.entries(localStorage).filter(([k])=>/^furrency\.(nook|chief|lantern|shelf)\./.test(k)).sort()`;
let p, width;
const snap=async key=>{ if(shots) await p.screenshot(join(shots,width+'-'+key+'.png')); };
const wait=expr=>p.waitFor(expr,{timeout:9000,every:55});
const ready=sel=>wait('!!'+q(sel)+'&&!document.querySelector(".wipe,#boot")');
const go=hash=>p.eval('location.hash='+JSON.stringify('#/'+hash));
const val=sel=>p.eval(q(sel)+'.value');
async function fresh(w,h,blocked=false) {
  const t=await browser.newPage({width:w,height:h,isolated:true});
  await t.setViewport(w,h,{mobile:w<900,scale:w===390?2:1});
  if(w===390) await t.send('Emulation.setCPUThrottlingRate',{rate:4});
  if(w===320||w===1440) await t.emulateMedia({'prefers-reduced-motion':'reduce'});
  await t.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
  await t.send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.WebSocket=class extends EventTarget{send(){} close(){}};
    window.times={clicks:[]};
    // Test native-only, refused workers and the fast path, all with the
    // original print in hand to compare with the decoded file.
    const worker=window.Worker;
    if(${w===320}) window.Worker=undefined;
    else window.Worker=new Proxy(worker,{construct(target,args) {
      if(String(args[0]).includes('png.worker')) {
        if(${w===568}) throw new DOMException('Test policy','SecurityError');
        times.workers=(times.workers||0)+1;
      }
      return Reflect.construct(target,args);
    }});
    const bitmap=window.createImageBitmap, native=HTMLCanvasElement.prototype.toBlob;
    window.createImageBitmap=(source,...rest)=>{
      if(source instanceof HTMLCanvasElement && times.exportStart) window.paper=source;
      return bitmap(source,...rest);
    };
    HTMLCanvasElement.prototype.toBlob=function(...args) {
      if(times.exportStart) { times.native=(times.native||0)+1; window.paper=this; }
      return native.apply(this,args);
    };
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{
      if(${blocked}) throw new Error('Unavailable'); window.copied=value;
    }}});
    document.addEventListener('click',e=>{
      const now=performance.now();
      if(e.target.closest('a[href^="#/pairs/"]')) times.start=now;
      if(e.target.closest('.pp-poses button,.pp-random,.pp-swap')){
        requestAnimationFrame(()=>requestAnimationFrame(()=>times.clicks.push(Math.round(performance.now()-now))));
      }
      if(e.target.closest('.pp-save')) times.exportStart=now;
    },true);
    const create=URL.createObjectURL;
    URL.createObjectURL=blob=>{
      if(blob.type==='image/png' && times.exportStart) times.exportMs??=Math.round(performance.now()-times.exportStart);
      return create.call(URL,blob);
    };
    new MutationObserver(()=>{
      if(!times.openMs && times.start && document.querySelector('.pp-picture canvas[aria-label]')) {
        times.openMs=Math.round(performance.now()-times.start);
      }
    }).observe(document,{subtree:true,attributes:true,attributeFilter:['aria-label']});
  `});
  return t;
}
async function hit(sel,byKey=false) {
  await ready(sel);
  const [x,y,uncovered]=await p.eval('const b='+q(sel)+';b.scrollIntoView({block:"nearest",behavior:"instant"});const r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return [x,y,b.contains(document.elementFromPoint(x,y))]');
  assert(uncovered,sel+' covered at '+width);
  if(byKey) {
    for(let i=0;i<26&&!await p.eval(focus(sel));i++) await p.key('Tab');
    assert(await p.eval(focus(sel)+'&&document.activeElement.matches(":focus-visible")'),'Keyboard missed '+sel);
    await p.key('Enter');
  } else if(p.viewport.mobile) {
    await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
    await sleep(32);
    await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  } else await p.click(x,y);
  await p.eval(settle);
}
async function checkLayout() {
  const issues=await p.eval(`
    const elements=[...document.querySelectorAll('.pp-plate,.pp-head,.pp-tags span,.pp-controls,.pp-poses button,.pp-actions button,.pp-fields select')];
    return elements.filter(e=>{
      const r=e.getBoundingClientRect();
      return !r.width||r.left< -1||r.right>innerWidth+1||r.bottom>innerHeight+1||e.scrollWidth>e.clientWidth+1;
    }).map(e=>[e.tagName,e.className,e.scrollWidth,e.clientWidth,Math.round(e.getBoundingClientRect().bottom)]);
  `);
  assert.deepEqual(issues,[]);
}
async function folderFor(w) {
  const {targetInfo}=await browser.send('Target.getTargetInfo',{targetId:p.targetId});
  const folder=join(browser.profile,'output-'+w);
  await browser.send('Browser.setDownloadBehavior',{behavior:'allow',browserContextId:targetInfo.browserContextId,downloadPath:folder});
  return folder;
}
async function download(folder,strip=false) {
  const name=strip?'Furrency-Photo-Strip.png':'Furrency-Double-Take.png';
  const data=await downloadedPNG(join(folder,name));
  if(shots) await writeFile(join(shots,width+'-'+name),data);
  const [w,h,n]=await p.eval(`
    const bytes=Uint8Array.from(atob('${data.toString('base64')}'),c=>c.charCodeAt(0));
    const im=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
    const c=new OffscreenCanvas(90,60).getContext('2d');
    c.drawImage(im,0,0,90,60); const colors=new Set(new Uint32Array(c.getImageData(0,0,90,60).data.buffer));
    const result=[im.width,im.height,colors.size];
    const ref=window.paper.getContext('2d');
    for(const [x,y] of [[.3,.35],[.6,.4],[.4,.86]]) {
      const sx=Math.floor(im.width*x), sy=Math.floor(im.height*y);
      c.drawImage(im,sx,sy,90,60,0,0,90,60);
      const raw=ref.getImageData(sx,sy,90,60).data, got=c.getImageData(0,0,90,60).data;
      if(got.some((b,i)=>Math.abs(b-raw[i])>1)) throw Error('PNG differs from its print');
    }
    window.paper=null; im.close(); return result;`);
  assert.deepEqual([w,h],strip?[1296,2712]:[2400,1600]);
  assert(n>280,'Missing detail');
}
async function exercise(w,h) {
  width=w;
  const keys=w===1440;
  const twin=w===320||w===568;
  const host=twin?defaultChief:look;
  const room={...newHome(),companion:twin?8:3};
  const token=postcard(room,host,3,'mole.1.DDDDDDDDD');
  p=await fresh(w,h,true);
  const left=p;
  const folder=await folderFor(w);
  await p.goto(app+'?private=omit#/visit/'+token);
  await ready('.nk-letter');
  await hit('[aria-label="Pin this visit"]',keys);
  await ready('[aria-label="Unpin"]');
  const original=await p.eval(signed);
  const pairLink='a[href^="#/pairs/"]';
  await hit(pairLink,keys);
  await ready(image);
  await p.eval(settle);
  await snap('booth');
  await checkLayout();
  assert.match(await p.eval(q(image)+'.ariaLabel'),new RegExp(host.name));
  assert.match(await p.eval(q('.pp-me')+'.textContent'),/You · Comet/);
  await hit('.pp-random',keys);
  await hit('.pp-picture',keys);
  await ready(shot);
  assert.equal(await p.eval(q(shot)+'.width'),2400);
  await p.key('Escape');
  await wait(focus('.pp-picture'));
  for(let i=1;i<=4;i++) {
    await hit(choice(i),keys);
    assert.equal(await p.eval(q(choice(i))+'.ariaPressed'),'true');
    await checkLayout();
  }
  if(keys) {
    for(const name of ['Scene','Caption']) {
      const select='select[aria-label="'+name+'"]';
      await p.key('Tab');
      assert(await p.eval(focus(select)));
      const index=await p.eval(q(select)+'.selectedIndex');
      // macOS arrows can open the native menu. Use unambiguous initials
      // so "No caption" and "No crumbs left" never compete.
      const [key,target]=name==='Scene' ? (index?['l',0]:['s',1]) : (index===1?['b',4]:['h',1]);
      await p.key(key);
      await p.eval(settle);
      assert.equal(await p.eval(q(select)+'.selectedIndex'),target,name+' typeahead');
    }
  }
  await hit('.pp-swap',keys);
  const before=await p.eval(q(image)+'.ariaLabel');
  if(w===390) {
    await p.setViewport(844,390,{mobile:true,scale:2}); await p.eval(settle); await checkLayout(); await snap('rotate');
    await p.setViewport(390,844,{mobile:true,scale:2}); await p.eval(settle);
    assert.equal(await p.eval(q(image)+'.ariaLabel'),before);
  }
  await hit('.pp-save',keys);
  await download(folder);
  await hit('.pp-strip',keys);
  await ready(shot);
  await snap('strip');
  if(w===390||keys) {
    await hit('.pp-print',keys); await download(folder,true);
  }
  await p.key('Escape'); await wait(focus('.pp-strip'));
  await hit('.pp-share',keys); await ready(modal); await snap('preview');
  const view=await p.eval(q(shot)+'.ariaLabel');
  await hit('.pp-copy',keys); await ready('.pp-url');
  const url=new URL(await val('.pp-url'));
  assert.equal(url.search,''); assert.equal(url.origin,new URL(app).origin);
  assert.equal(await p.eval('document.activeElement.selectionEnd'),url.href.length);
  const creator=sitting(url.hash.slice('#/pairs/'.length));
  assert.deepEqual(creator.host,{look:defaultChief,pal:8});
  assert.equal(creator.style.pose,3); assert.equal(creator.style.swap,false);
  assert(!url.href.includes(token));
  await p.key('Escape'); await wait(focus('.pp-share'));
  await hit('.pp-back',keys);
  await ready('.nk-letter'); assert.equal(await p.eval('location.hash'),'#/visit/'+token);
  assert.deepEqual(await p.eval(signed),original);
  await hit('.nk-tabs a[href="#/nook"]');
  await ready('[aria-label="Post"]'); await hit('[aria-label="Post"]');
  await hit('.nk-duo');
  await ready(image); assert.equal(await p.eval('location.hash'),'#/pairs/'+token);
  const times=await p.eval('times');
  assert.equal(times.native||0,twin?1:0,'Native PNG fallback');
  assert.equal(times.workers||0,twin?0:2,'Portrait and strip worker count');
  assert.deepEqual(p.exceptions,[]);

  // The other end gets the exact new-guest preview. A changed look on
  // their side appears on reply without bringing the first host with it.
  p=await fresh(w,h);
  await p.goto(url.href);
  await ready(image); await p.eval(settle);
  assert.equal(await p.eval(q(image)+'.ariaLabel'),view);
  assert.deepEqual(await p.eval(signed),[]);
  await p.eval('localStorage.setItem("furrency.chief.v1.guest",'+JSON.stringify(JSON.stringify(look))+')');
  await p.reload(); await ready(image);
  await hit(choice(2));
  await hit('.pp-share'); await hit('.pp-copy');
  await wait('!!window.copied');
  const reply=new URL(await p.eval('window.copied'));
  const response=sitting(reply.hash.slice('#/pairs/'.length));
  assert.deepEqual(response.host,{look,pal:8});
  assert.equal(response.style.pose,1);
  assert.equal(response.style.swap,true);
  await p.key('Escape');
  await go('pairs/broken'); await ready('.pp-missing');
  await hit('.pp-missing a[href="#/pairs/sample"]'); await ready(image);
  assert.match(await p.eval(q('.pp-tags')+'.textContent'),/Sample/);
  await hit('.pp-back'); await ready('.nk-sample');
  await hit('.nk-sample'); await ready(image);
  await go('pairs/'+reply.hash.slice('#/pairs/'.length)+'/extra');
  await ready('.pp-missing');
  assert.deepEqual(p.exceptions,[]);
  await p.close();
  p=left;
  await go(reply.hash.slice(2)); await ready(image); await p.eval(settle);
  assert.match(await p.eval(q(image)+'.ariaLabel'),/Giggles.*Briar/);
  assert.deepEqual(await p.eval(signed),original);
  assert.deepEqual(p.exceptions,[]);
  console.log(w+'×'+h,keys?'keyboard':'touch',twin?'twins':'pair',JSON.stringify(times),'reply, private shelf, exports, recovery passed');
  await p.close();
}
try {
  for(const [w,h] of [[320,568],[568,320],[390,844],[1440,900]]) {
    if(!process.env.PAIR_SIZE||+process.env.PAIR_SIZE===w) await exercise(w,h);
  }
} catch(e) {
  await snap('error').catch(()=>{});
  console.error(await p?.eval('document.body.dataset.route+" "+document.querySelector(".screen")?.innerText.slice(0,280)').catch(()=>''),p?.exceptions);
  throw e;
} finally {await browser.close();}
process.exit(0);
