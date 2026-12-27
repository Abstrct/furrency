// node qa/color-recovery.mjs [loopback Vite dev URL]
// Mount only the editor with synthetic profiles, blocked downloads and saves.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
const base=new URL(process.argv[2]||'http://127.0.0.1:5193/');
assert(base.protocol==='http:'&&['localhost','127.0.0.1'].includes(base.hostname),'Loopback only');
const browser=await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
]});
async function fixture() {
  const url=path=>new URL('src/'+path,location.href).href;
  await import(url('styles.css'));
  const {chief}=await import(url('screens/chief.ts'));
  const resource=path=>import(performance.getEntriesByType('resource').find(r=>new URL(r.name).pathname===new URL(url(path)).pathname).name);
  const {wallet}=await resource('wallet/wallet.ts');
  const {readChief,readLooks,defaultChief,saveChief}=await resource('game/chief.ts');
  let active=null, blocked=false, pending;
  const listeners=new Set();
  const other='1-92201';
  saveChief({...defaultChief,name:'Briar',eyes:'Sky',rightEye:'Violet',marking:'Mango'},other);
  Object.defineProperty(wallet,'active',{get:()=>active});
  wallet.onChange=fn=>{listeners.add(fn);return ()=>listeners.delete(fn);};
  const set=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value) {
    if(blocked)throw new DOMException('Full','QuotaExceededError');
    set.call(this,key,value);
  };
  const deny=()=>{throw Error('Unexpected order or route');};
  for(const name of ['createInstant','key','setAccount','signMessage','revealPhrase'])wallet[name]=deny;
  const room=chief({route:'#/chief',go:deny,pact:deny,howl:deny});
  document.body.replaceChildren(room.el); room.enter();
  window.Worker=undefined;
  const encode=HTMLCanvasElement.prototype.toBlob;
  let downloads=0;
  HTMLAnchorElement.prototype.click=function(){downloads++;throw Error('No download');};
  const watch=CanvasRenderingContext2D.prototype.fill;
  let paints=0;
  CanvasRenderingContext2D.prototype.fill=function(...args){
    if (this.canvas.matches('.ch-portrait')) paints++;
    return watch.apply(this,args);
  };
  window.test={
    fail(mode) {
      HTMLCanvasElement.prototype.toBlob=mode==='hold'?cb=>{pending=cb;}:mode==='none'?cb=>cb(null):encode;
    },
    finish(){pending(new Blob(['stale'],{type:'image/png'}));pending=null;},
    held(){return !!pending;}, downloads(){return downloads;}, paints(){return paints;},
    storage(value){blocked=value;},
    player(use){active=use?{playerId:other}:null;for(const change of listeners)change();},
    current(){return readChief(active?.playerId);}, slots(){return readLooks(active?.playerId);},
    leave(){room.leave();room.el.remove();return listeners.size;},
  };
  await document.fonts.ready;
}
const q=s=>'document.querySelector('+JSON.stringify(s)+')';
try {
  const p=await browser.newPage({isolated:true,width:320,height:568});
  await p.setViewport(320,568,{mobile:true});
  await p.send('Network.setBlockedURLs',{urls:['*/src/main.ts*','https://*','wss://*','*/__relay/*']});
  await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.WebSocket=class extends EventTarget{send(){}close(){}};
    const get=fetch;
    window.fetch=(source,options)=>{
      const req=new Request(source,options);
      if(new URL(req.url).origin!==location.origin||req.method!=='GET'||req.url.includes('/__relay/'))
        return Promise.reject(new Error('Offline studio'));
      return get(req);
    };
  `});
  await p.goto(base.href+'#/chief');
  await p.eval('('+fixture.toString()+')()');
  const wait=expr=>p.waitFor(expr,{timeout:5000,every:50});
  const frame=()=>p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
  const snap=async name=>{if(process.env.COLOR_SHOTS) await p.screenshot(join(process.env.COLOR_SHOTS,'recovery-'+name+'.png'));};
  const tap=async sel=>{await p.eval(q(sel)+'.click()');await frame();};
  const proof=async()=>{await wait('!!document.querySelector(".ch-shop .ch-print:not(:disabled)")');await frame();};
  await p.eval('test.storage(true)');
  await tap('[title=Colors]'); await tap('[data-part=coat][value=Ink]');
  await tap('[title="Save look"]');
  assert(await p.eval(q('.ch-head .temporary')+'.clientWidth>0'));
  assert.equal(await p.eval('test.slots()[0].coat'),'Ink');
  await snap('temporary');
  await p.eval('test.storage(false)');
  await tap('[data-part=coat][value=Pearl]');
  assert(await p.eval('!!document.querySelector(".ch-head .temporary")'),'Wardrobe still temporary');
  await tap('[title="Save look"]');
  assert(!await p.eval('!!document.querySelector(".ch-head .temporary")'));
  await tap('[data-color=Eyes]');await tap('[data-side=rightEye]');await tap('[data-part=rightEye][value=Violet]');
  const guest=await p.eval('test.current()');
  await tap('.ch-compare');await tap('.ch-pin');
  // Deliberately re-use the modal before the previous native close event.
  await p.eval(`
    document.querySelector('.ch-compare').click();
    document.querySelector('.ch-export-head button').click();
    document.querySelector('[title=Export]').click();`);
  await proof();
  await tap('.ch-print');
  await wait('!!document.querySelector(".ch-file:not([hidden])")');
  assert(await p.eval('document.querySelector(".ch-proof img").naturalWidth===1920'));
  assert.match(await p.eval(q('.ch-ready')+'.innerText'),/right-click/);
  await snap('fallback');
  await p.eval('test.fail("none")');await tap('.ch-print');
  await wait(q('.ch-ready')+'.innerText.includes("screenshot")');
  await p.eval('test.fail("hold")');await tap('.ch-print');
  await wait('test.held()');
  await p.eval('test.player(true); test.finish()');await frame();
  assert.equal(await p.eval('test.downloads()'),1);
  assert(!await p.eval('!!document.querySelector(".ch-export[open],.ch-proof")'));
  assert.equal(await p.eval(q('.ch-name select')+'.value'),'Briar');
  assert(await p.eval(q('[title=Undo]')+'.disabled'));
  await tap('.ch-compare');
  assert(await p.eval('[...document.querySelectorAll(".ch-pair strong")].every(e=>e.innerText.startsWith("Briar"))'));
  await p.key('Escape');
  await p.eval('test.player(false)'); await frame();
  assert.deepEqual(await p.eval('test.current()'),guest);
  assert(await p.eval(q('[title=Undo]')+'.disabled'));
  await tap('[title=Species]');
  await p.eval('document.querySelector(".ch-filter input").focus()');
  await p.type('eSc');await frame();
  assert(!await p.eval('!!document.querySelector(".ch-export[open]")'));
  assert.equal(await p.eval('test.slots().length'),2);
  await p.eval('document.querySelector("[title=Species]").focus()');
  await p.key(']',{code:'BracketRight'});await frame();
  assert(await p.eval(q('[title=Colors]')+'.ariaPressed==="true"'));
  await p.key('s');await frame();assert.equal(await p.eval('test.slots().length'),3);
  await p.key('c');await wait('!!document.querySelector(".ch-pair")');await p.key('Escape');await frame();
  await p.key('e');await proof();
  await p.key('Escape');await frame();
  assert.equal(await p.eval('test.leave()'),0);
  const draws=await p.eval('test.paints()');
  await sleep(500);assert.equal(await p.eval('test.paints()'),draws);
  assert(!p.requests.some(r=>r.method==='POST'));
  assert.deepEqual(p.exceptions,[]);
  console.log('Quota recovery, blocked download, unavailable encoder, interrupted print, quick reopen, two profiles, local shortcuts and cleanup passed.');
  await p.close();
} finally {await browser.close();}
process.exit(0);
