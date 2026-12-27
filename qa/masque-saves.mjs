// node --import tsx qa/masque-saves.mjs [loopback Vite URL] [width]
// Mount only the theatre in a disposable context. No app startup, Paw, or orders.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { asSpecies, chiefName, coats, defaultChief } from '../src/game/chief.ts';
import { score } from '../src/game/masquerade.ts';

const base=new URL(process.argv[2]||'http://127.0.0.1:5193/');
assert(base.protocol==='http:' && ['localhost','127.0.0.1'].includes(base.hostname));
const sizes=[[320,568],[568,320],[390,844],[1360,820]].filter(([w])=>!process.argv[3] || w===Number(process.argv[3]));
assert(sizes.length);
const shots=process.env.MASQUE_SHOTS;
const cast={
  guest:{...defaultChief,name:'Pip',rightEye:'Cherry',marking:'Moss'},
  other:{...asSpecies(defaultChief,'Feathertail glider'),name:'Snowdrop',coat:'Orchid',eyes:'Soda'},
  first:'1-721', second:'1-722',
};
const choices=Array.from({length:81},(_,n)=>n.toString(3).padStart(4,'0').split('').map(Number));
const winner=choices.find(c=>score(0,c)===3), miss=choices.find(c=>score(0,c)<2);
const encore=choices.find(c=>score(2,c)===3);

// Reuse the screen's actual Vite module instances, including version queries.
async function mount({guest,other,first,second},seed) {
  const url=path=>new URL('src/'+path,location.href).href;
  const load=path=>import(performance.getEntriesByType('resource')
    .find(r=>new URL(r.name).pathname===new URL(url(path)).pathname).name);
  await import(url('styles.css'));
  const {masquerade}=await import(url('screens/masquerade.ts'));
  const {wallet}=await load('wallet/wallet.ts');
  const shelf=await load('game/playbill.ts'), chief=await load('game/chief.ts');
  const listeners=new Set();
  let active,screen,mode='';
  const deny=()=>{throw Error('Unexpected wallet or navigation action');};
  Object.defineProperty(wallet,'active',{get:()=>active?{playerId:active}:null});
  wallet.onChange=fn=>{ listeners.add(fn); return ()=>listeners.delete(fn); };
  for(const method of ['createInstant','signMessage','key','setAccount','revealPhrase']) wallet[method]=deny;
  if(seed) {
    chief.saveChief(guest); chief.saveLooks([guest,other]); chief.saveLocks(new Set(['marking']));
    chief.welcomeChief(first);
    chief.saveChief(other,second); chief.saveLooks([other],second);
    shelf.rehearse(0,[2,2,2,2],second);
    localStorage.setItem('furrency.playbill.v1.guest.draft','40009');
    localStorage.setItem('furrency.playbill.v1.guest.0.3','000x');
  }
  const gameKey=k=>k.startsWith('furrency.playbill.v1.');
  const snapshot=()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>!gameKey(k)).sort());
  const before=snapshot(), writes=[];
  for (const op of ['getItem','setItem','removeItem','clear']) {
    const native=Storage.prototype[op];
    Storage.prototype[op]=function(...args) {
      if(this===localStorage) {
        const key=String(args[0]);
        if(op!=='getItem' && !gameKey(key)) writes.push([op,key]);
        if(gameKey(key) && mode==='denied') throw new DOMException('Denied','SecurityError');
        if(gameKey(key) && mode==='quota' && op==='setItem') throw new DOMException('Full','QuotaExceededError');
      }
      return native.apply(this,args);
    };
  }
  const change=id=>{ active=id; for (const fn of listeners) fn(); };
  window.trial={
    change, fault:value=>{mode=value;}, read:id=>shelf.readBill(id),
    welcome(){ shelf.welcomeBill(first); change(first); },
    leave(){
      screen.leave?.();
      if(listeners.size) throw Error('Leaked profile listener');
      if(snapshot()!==before || writes.length) throw Error('Non-theatre writes '+JSON.stringify(writes));
    },
  };
  const route='#/masquerade';
  document.body.dataset.route='masquerade';
  history.replaceState(null,'',route);
  // Reserve the same rows and rails as the shell without starting services.
  document.body.innerHTML='<div id="app"><div class="shell"><main class="view"></main></div></div>';
  screen=masquerade({route,go:deny,pact:deny,howl:deny});
  document.querySelector('.view').append(screen.el);
  screen.enter?.();
  await document.fonts.ready;
}

const browser=await launchChrome({gpu:true,extraArgs:['--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
const q=s=>'document.querySelector('+JSON.stringify(s)+')';
const pick=(row,n)=>'.mq-item[data-row="'+row+'"][data-pick="'+n+'"]';
const act=n=>'.masquerade[data-act="'+n+'"]';
async function play(width,height) {
  const p=await browser.newPage({width,height,isolated:true}), mobile=width<900;
  const wait=expr=>p.waitFor(expr,{timeout:7000,every:50});
  const snap=async name=>{if(shots) await p.screenshot(join(shots,'saves-'+width+'-'+name+'.png'));};
  const settle=()=>p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
  const saved=id=>p.eval('trial.read('+JSON.stringify(id)+')');
  async function temporary(show) {
    await wait(q('.mq-temporary')+'?.hidden==='+!show);
    if(show) assert(await p.eval(`
      const bar=${q('.mq-head')}, message=${q('.mq-temporary')};
      const bounds=bar.getBoundingClientRect(), box=message.getBoundingClientRect();
      return box.width>0 && box.height>0 && box.left>=bounds.left-1 && box.right<=bounds.right+1 &&
        bar.scrollWidth<=bar.clientWidth+1 && message.scrollWidth<=message.clientWidth+1;
    `),'Temporary save warning clipped the controls');
  }
  const start=async seed=>{
    await p.goto(base.href+'#/masquerade');
    await p.eval('('+mount.toString()+')('+JSON.stringify(cast)+','+seed+')');
    await wait(q(act(0))); await settle();
  };
  async function tap(selector) {
    await wait(q(selector)+' && !'+q(selector)+'.disabled');
    const hit=await p.eval(`
      const el=${q(selector)};
      el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      const r=el.getBoundingClientRect(), x=r.left+r.width/2,y=r.top+r.height/2;
      return el.contains(document.elementFromPoint(x,y))?[x,y]:null;
    `);
    assert(hit,selector+' covered or clipped');
    const [x,y]=hit;
    if(mobile) {
      await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
      await sleep(25); await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } else await p.click(x,y);
    await settle();
  }
  const selected=draft=>wait(draft.map((n,i)=>q(pick(i,n))+'?.ariaPressed==="true"').join(' && '));
  async function dress(draft) {
    for(const [row,n] of draft.entries()) {
      if(await p.eval(q(pick(row,n))+'.ariaPressed!=="true"')) await tap(pick(row,n));
    }
    await selected(draft);
  }
  async function change(id,look,draft) {
    await p.eval('trial.change('+JSON.stringify(id)+')');
    await wait('!'+q('.mq-result,.mq-dialog[open]')+' && '+q('.mq-name')+'?.textContent==='+JSON.stringify(chiefName(look)));
    await selected(draft); await settle();
    const hue=coats[look.coat][0];
    const visible=await p.eval(`
      const actor=${q('.mq-actor')}, c=actor.getContext('2d');
      const data=c.getImageData(0,0,actor.width,actor.height).data;
      for(let i=0;i<data.length;i+=4)
        if(((data[i]<<16)|(data[i+1]<<8)|data[i+2])===${parseInt(hue.slice(1),16)}) return true;
      return false;
    `);
    assert(visible,'Missing '+look.coat+' in the current actor');
  }
  try {
    await p.setViewport(width,height,{mobile});
    await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*','*/src/main.ts*']});
    p.on('Fetch.requestPaused',({requestId,request})=>{
      const url=new URL(request.url);
      const ok=request.method==='GET' && url.origin===base.origin && !url.pathname.includes('/__relay/');
      void p.send(ok?'Fetch.continueRequest':'Fetch.failRequest',
        ok?{requestId}:{requestId,errorReason:'BlockedByClient'}).catch(()=>{});
    });
    await p.send('Fetch.enable',{patterns:[{urlPattern:'http*'}]});
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:'window.WebSocket=class extends EventTarget {send(){} close(){}}'});
    await start(true); await selected([0,0,0,0]); await temporary(false);
    await dress(winner);
    assert.deepEqual((await saved()).best,Array(6).fill(null));
    await p.eval('trial.leave()'); await p.goto('about:blank'); await start(false);
    await selected(winner); await tap('.mq-perform'); await wait(q('.mq-result'));
    const win=await saved();
    assert.deepEqual(win.best[0],winner);
    await tap('.mq-retry'); await dress(miss); await tap('.mq-perform'); await wait(q('.mq-result'));
    assert.deepEqual((await saved()).best,win.best);

    // A stale retry action must not act on the newly selected Chief.
    await change(cast.second,cast.other,[2,2,2,2]);
    await p.eval('trial.fault("denied")');
    await dress([1,2,2,2]); await temporary(true); await snap('blocked');
    await p.eval('trial.fault("")');
    await change(null,cast.guest,miss); await temporary(false);
    await p.eval('trial.fault("quota")');
    await dress(winner); await temporary(true); await tap('.mq-help'); await wait(q('.mq-dialog[open]'));
    await p.eval('trial.fault("")');
    await change(cast.second,cast.other,[1,2,2,2]); await temporary(true);
    await dress([1,1,2,2]); await temporary(false);
    await change(null,cast.guest,winner); await temporary(true);
    await dress([2,1,1,1]); await temporary(false);

    // The real onboard hook is exercised by tests/playbill.test.ts. Here
    // check the mounted theatre changes scope without editing the wardrobe.
    const guest=await saved();
    await p.eval('trial.welcome()'); await selected(guest.draft);
    assert.deepEqual(await saved(cast.first),guest);
    await dress([1,0,2,0]);
    assert.deepEqual(await saved(),guest);
    assert.deepEqual((await saved(cast.second)).draft,[1,1,2,2]);
    await tap('.mq-acts'); await tap('[data-act-id="2"]');
    await wait(q(act(2))); await dress(encore); await tap('.mq-perform');
    await wait(q('.mq-result')); await tap('.mq-acts');
    await wait(q('.mq-dialog[open]'));
    const progress=await p.eval(q('.mq-dialog')+'.textContent');
    assert(progress.includes('2/6 passed') && progress.includes('6/18 stars'));
    await snap('season');
    await tap('[data-act-id="0"]'); await wait(q(act(0)));
    await dress(miss); await tap('.mq-perform'); await wait(q('.mq-result'));
    const replay=await saved(cast.first);
    assert.deepEqual(replay.best.slice(0,3),[winner,null,encore]);
    assert.deepEqual(await saved(),guest);
    await snap('first'); await p.eval('trial.leave()');
    assert.deepEqual(p.exceptions,[]);
    assert(!p.requests.some(r=>r.method!=='GET'||r.url.includes('/__relay/')));
    console.log(width+'×'+height,'Masquerade reload, retry, profile and modal switches, blocked and full storage, handoff passed');
  } catch(error) {
    await snap('error').catch(()=>{});
    console.error(width,error.message,p.exceptions.slice(0,1));
    process.exitCode=1;
  } finally { await p.close(); }
}
try {for(const size of sizes) await play(...size);}
finally {await browser.close();}
process.exit(process.exitCode||0);
