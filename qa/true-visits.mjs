// node --import tsx qa/true-visits.mjs [loopback Vite URL]
// Mount only the local art screens in disposable contexts. No app startup,
// network services, account creation, stored accounts or system clipboard.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { launchChrome } from './lib/cdp.mjs';
import { downloadedPNG } from './lib/download.mjs';
import { asSpecies, defaultChief, dyes } from '../src/game/chief.ts';
import { newHome } from '../src/game/home.ts';
import { postcard } from '../src/game/postcards.ts';
import { firstPortrait, invitation, sitting } from '../src/game/pairs.ts';
import { oldCard, oldChallenge, oldPhoto } from '../tests/legacy-chief.ts';

const base=new URL(process.argv[2]||'http://127.0.0.1:5193/');
assert(base.protocol==='http:' && ['localhost','127.0.0.1'].includes(base.hostname),'Loopback dev server only');
const shots=process.env.TRUE_VISIT_SHOTS;
const host={...asSpecies(defaultChief,'Fox'),name:'Pip',hat:'None',dye:'Mango',eyes:'Soda',rightEye:'Cherry',
  pattern:'Swoop',marking:'Matcha',tailDye:'Violet'};
const recipient={...asSpecies(defaultChief,'Arctic fox'),name:'Kiki',hat:'None',dye:'Sun',eyes:'Moss',rightEye:'Pool',
  pattern:'Comet',marking:'Cobalt',tailDye:'Sky'};
const sender={look:host,pal:5};
const run='mole.1.DDDDDDDDD';
const visit=postcard({...newHome(),companion:sender.pal},host,3,run);
const photo=invitation(sender,{...firstPortrait,swap:true});
const a='1-56111', b='1-56112';

// Executed in the isolated page. Vite may attach a version to dev imports.
async function mount({a,b,recipient,host,oldChallenge,seed}) {
  const url=path=>new URL('src/'+path,location.href).href;
  const loaded=path=>import(performance.getEntriesByType('resource')
    .find(r=>new URL(r.name).pathname===new URL(url(path)).pathname).name);
  await import(url('styles.css'));
  const {nook}=await import(url('screens/nook.ts'));
  const {stickers}=await import(url('screens/stickers.ts'));
  const {lantern}=await import(url('screens/lantern.ts'));
  const {pairs}=await import(url('screens/pairs.ts'));
  const {wallet}=await loaded('wallet/wallet.ts');
  const chief=await loaded('game/chief.ts'),pins=await loaded('game/postcards.ts');
  const listeners=new Set();
  let screen,active;
  Object.defineProperty(wallet,'active',{get:()=>active?{playerId:active}:null});
  wallet.onChange=fn=>{listeners.add(fn);return ()=>listeners.delete(fn);};
  const deny=()=>{throw Error('Unexpected account action');};
  for(const method of ['createInstant','setAccount','signMessage','key','revealPhrase']) wallet[method]=deny;
  if(seed) {
    chief.saveChief(recipient);
    chief.saveLooks([recipient,host]);
    chief.saveLocks(new Set(['rightEye','marking','tailDye']));
    pins.starCard(oldChallenge,null,true);
    chief.saveChief(host,b);
    chief.saveLooks([host],b);
    for(const id of ['guest',a,b]) localStorage.setItem('furrency.lantern.v1.'+id+'.starter',
      JSON.stringify({rush:'1',delivery:'2',flowers:'3',mole:'4',lunch:'5'}));
  } else {
    chief.welcomeChief(a);
    pins.welcomeCards(a);
  }
  const snapshot=()=>JSON.stringify(Object.entries(localStorage).sort());
  const before=snapshot(),writes=[];
  for (const op of ['setItem','removeItem','clear']) {
    const native=Storage.prototype[op];
    Storage.prototype[op]=function(...args) {
      if(this===localStorage) writes.push([op,args[0]]);
      return native.apply(this,args);
    };
  }
  function leave() {
    screen?.leave();screen=undefined;
    if(listeners.size) throw Error('Leaked profile listener');
    if(before!==snapshot()||writes.length) throw Error('Unexpected local edits '+JSON.stringify(writes));
  }
  window.trial={
    leave,
    read(id) {
      return [chief.readChief(id),chief.readLooks(id),[...chief.readLocks(id)].sort(),pins.savedCards(id)];
    },
    change(id) {active=id;for(const fn of listeners) fn();},
    async show(page,id,param) {
      leave();active=id;
      document.body.dataset.route=page;
      const route='#/'+page;
      history.replaceState(null,'',route+(param?'/'+param:''));
      screen=({nook,visit:nook,stickers,lantern,pairs})[page]({route,param,go:deny,pact:deny,howl:deny});
      document.body.replaceChildren(screen.el);screen.enter?.();
      await document.fonts.ready;
    },
  };
}

// Count exact dye pixels, separately on each half of the print. Test actual
// decoded downloads, independent of the screen canvas and the preview labels.
async function pixels(selector,colors,side) {
  let c;
  if(selector.startsWith('.')) c=document.querySelector(selector).getContext('2d');
  else {
    const bytes=Uint8Array.from(atob(selector),x=>x.charCodeAt(0));
    const im=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
    c=new OffscreenCanvas(im.width,im.height).getContext('2d');
    c.drawImage(im,0,0);im.close();
  }
  const {width,height}=c.canvas, w=side===undefined?width:Math.floor(width/2);
  const raw=c.getImageData(side?w:0,0,w,height).data;
  const hits=new Map(colors.map(v=>[parseInt(v.slice(1),16),{n:0,x:0}]));
  for(let i=0;i<raw.length;i+=4) {
    const key=(raw[i]<<16)|(raw[i+1]<<8)|raw[i+2];
    const ink=hits.get(key);
    if(ink) { ink.n++;ink.x+=(i/4)%w; }
  }
  return [width,height,[...hits.values()].map(i=>i.n),[...hits.values()].map(i=>Math.round(i.x/i.n))];
}

const browser=await launchChrome({gpu:true,extraArgs:['--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
async function trial(width,height) {
  const p=await browser.newPage({width,height,isolated:true});
  const {targetInfo}=await browser.send('Target.getTargetInfo',{targetId:p.targetId});
  const folder=join(browser.profile,'true-visits-'+width);
  await browser.send('Browser.setDownloadBehavior',{behavior:'allow',browserContextId:targetInfo.browserContextId,downloadPath:folder});
  await p.setViewport(width,height,{mobile:width<700,scale:width<700?2:1});
  await p.emulateMedia({'prefers-reduced-motion':'reduce'});
  await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*','*/src/main.ts*']});
  p.on('Fetch.requestPaused',({requestId,request})=>{
    const url=new URL(request.url);
    const allowed=request.method==='GET' && url.origin===base.origin && !url.pathname.includes('/__relay/');
    void p.send(allowed?'Fetch.continueRequest':'Fetch.failRequest',
      allowed?{requestId}:{requestId,errorReason:'BlockedByClient'}).catch(()=>{});
  });
  await p.send('Fetch.enable',{patterns:[{urlPattern:'http*'}]});
  await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.WebSocket=class extends EventTarget{send(){} close(){}};
    const get=window.fetch;
    window.fetch=(u,o)=>{
      const r=new Request(u,o);
      if(r.method!=='GET'||r.url.includes('/__relay/')||new URL(r.url).origin!==location.origin)
        return Promise.reject(Error('Offline fixture'));
      return get(r);
    };
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.copied=value;}}});
  `});
  const snap=async name=>{if(shots) await p.screenshot(join(shots,width+'-'+name+'.png'));};
  const setup=seed=>p.eval('('+mount.toString()+')('+JSON.stringify({a,b,recipient,host,oldChallenge,seed})+')');
  const settle=()=>p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))');
  const show=async(page,id,param)=>{
    await p.eval('trial.show(...'+JSON.stringify([page,id,param])+')');
    await settle();
    if(page==='nook'||page==='visit') await p.waitFor('document.querySelector(".nk-view canvas").__hits?.length');
    if(page==='pairs') await p.waitFor('document.querySelector(".pp-picture canvas")?.ariaLabel');
  };
  const tap=async selector=>{await p.eval('document.querySelector('+JSON.stringify(selector)+').click()');await settle();};
  const check=async(source,look,side,keys=['marking','tailDye'])=>{
    const colors=keys.map(k=>dyes[look[k]]);
    const [w,h,counts,x]=await p.eval('('+pixels.toString()+')(...'+JSON.stringify([source,colors,...(side===undefined?[]:[side])])+')');
    const print=!source.startsWith('.');
    if(print) assert.deepEqual([w,h],[2400,1600]);
    assert(counts.every(n=>n>(print?100:3)),[print?'print':source,look.name,...keys,...counts].join(' '));
    if(keys.includes('rightEye')) {
      const left=x[keys.indexOf('eyes')], right=x[keys.indexOf('rightEye')];
      assert(right>left+5,'Reversed eyes on '+look.name+' '+(print?'print':source)+' at '+x);
      const offset=x[keys.indexOf('marking')]-(left+right)/2;
      assert(look.pattern==='Comet'?offset>0:offset<0,'Reversed '+look.pattern+' on '+look.name+' at '+x);
    }
    return counts;
  };
  const guest=[recipient,[recipient,host],['marking','rightEye','tailDye'],[oldChallenge]];
  try {
    await p.goto(base.href);await setup(true);
    assert.deepEqual(await p.eval('trial.read()'),guest);
    await p.reload();await setup(false);
    for(const id of [null,a]) assert.deepEqual(await p.eval('trial.read('+JSON.stringify(id)+')'),guest);
    assert.deepEqual(await p.eval('trial.read("'+b+'")'),[host,[host],[],[]]);
    await show('nook',a);await check('.nk-view canvas',recipient);await snap('nook');
    await show('stickers',null);
    for(const [id,look] of [[null,recipient],[b,host],[a,recipient]]) {
      await p.eval('trial.change('+JSON.stringify(id)+')');await settle();
      await check('.st-photo canvas',look,undefined,['marking','tailDye','eyes','rightEye']);
    }
    await snap('stickers');
    await show('lantern',a);await tap('.ln-main');
    await check('.ln-parade canvas.ln-art',recipient);await snap('parade');
    for(const token of [oldCard,oldChallenge,visit]) {
      await show('visit',a,token);
      assert.equal(await p.eval("document.querySelector('.nk-content a[href^=\"#/pairs/\"]')?.hash"),'#/pairs/'+token);
      if(token!==oldCard) assert.equal(await p.eval('document.querySelector(".nk-letter a").hash'),'#/arcade/'+run);
      if(token===visit) {await check('.nk-view canvas',host);await snap('visit');}
      await tap('[aria-label="Pet"]');
    }
    const picture='.pp-picture canvas';
    for(const token of [oldPhoto,oldChallenge,visit,photo]) {
      await show('pairs',a,token);
      assert((await p.eval('document.querySelector(".pp-tags").textContent')).includes(sitting(token).host.look.name));
      if(token===visit||token===photo) {
        await check(picture,host,0);await check(picture,recipient,1);
      }
    }
    await snap('photo');
    await tap('.pp-save');
    const bytes=await downloadedPNG(join(folder,'Furrency-Double-Take.png'));
    if(shots) await writeFile(join(shots,width+'-photo-print.png'),bytes);
    const left=await check(bytes.toString('base64'),host,0,['marking','tailDye','eyes']);
    const right=await check(bytes.toString('base64'),recipient,1,['marking','tailDye','eyes','rightEye']);
    // The first pose winks on the left. Swap so both sitters also get the
    // two open eyes on the right, where the original body is mirrored.
    await tap('.pp-swap');await check(picture,host,1,['marking','tailDye','eyes','rightEye']);await check(picture,recipient,0);
    await tap('.pp-share');await tap('.pp-copy');
    const reply=new URL(await p.waitFor('window.copied'));
    assert.deepEqual(sitting(reply.hash.slice('#/pairs/'.length)).host,{look:recipient,pal:8});
    await p.eval('trial.leave()');
    assert.deepEqual(p.exceptions,[]);
    assert(!p.requests.some(r=>r.method!=='GET'||r.url.includes('/__relay/')||
      (r.url.startsWith('http')&&new URL(r.url).origin!==base.origin)));
    console.log(width+'×'+height,'· reload, handoff, two Chiefs, Nook, stickers, parade, visits and photo passed. PNG dye pixels',left,right);
  } catch(e) {
    await snap('error').catch(()=>{});
    console.error(width,p.exceptions.slice(0,1));throw e;
  } finally {await p.close();}
}
try {
  await trial(320,568);
  await trial(1280,800);
} finally {await browser.close();}
process.exit(0);
