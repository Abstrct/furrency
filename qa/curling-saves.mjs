// node --import tsx qa/curling-saves.mjs [loopback Vite URL] [width]
// Disposable profiles, no shell startup, signing, native clipboard or requests
// outside the local Vite instance. Optional ICE_SHOTS points to a directory.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { asSpecies, coats, defaultChief } from '../src/game/chief.ts';
import { openIce } from '../src/game/icebox.ts';
import { launchChrome, sleep } from './lib/cdp.mjs';

const base=new URL(process.argv[2]||'http://127.0.0.1:5193/');
assert(base.protocol==='http:' && ['localhost','127.0.0.1'].includes(base.hostname));
const sizes=[[320,568],[568,320],[820,1100],[1360,820]].filter(([w])=>!process.argv[3] || w===Number(process.argv[3]));
assert(sizes.length);
const cast={
  first:'1-813', second:'1-814',
  guest:{...asSpecies(defaultChief,'Feathertail glider'),name:'Snowdrop',coat:'Orchid',horns:'Antlers',
    wings:'Butterfly',ears:'Tall',eyes:'Cherry',rightEye:'Sky',tailDye:'Soda',marking:'Moss'},
  other:{...defaultChief,name:'Pip'},
};
const output=process.env.ICE_SHOTS;
const browser=await launchChrome({gpu:true,extraArgs:['--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});

async function mount({guest,other,first,second},seed) {
  const url=path=>new URL('src/'+path,location.href).href;
  const load=path=>import(performance.getEntriesByType('resource')
    .find(r=>new URL(r.name).pathname===new URL(url(path)).pathname).name);
  await import(url('styles.css'));
  const {curling}=await import(url('screens/curling.ts'));
  const {wallet}=await load('wallet/wallet.ts');
  const shelf=await load('game/icebox.ts'), chief=await load('game/chief.ts');
  const listeners=new Set(), copies=[];
  let active,mode='',screen;
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>copies.push(text)}});
  Object.defineProperty(navigator,'share',{value:undefined});
  document.execCommand=()=>false;
  const deny=()=>{throw Error('Unexpected wallet or navigation action');};
  Object.defineProperty(wallet,'active',{get:()=>active?{playerId:active}:null});
  wallet.onChange=cb=>{listeners.add(cb);return ()=>listeners.delete(cb);};
  for(const key of ['createInstant','signMessage','key','setAccount','revealPhrase']) wallet[key]=deny;
  if(seed) {
    chief.saveChief(guest); chief.saveChief(other,second);
    shelf.saveIce({index:1,pass:false,shots:[]},second);
    localStorage.setItem('furrency.ice.v1.guest.draft','00755');
    localStorage.setItem('furrency.ice.v1.guest.0','377377');
  }
  for(const key of ['getItem','setItem']) {
    const native=Storage.prototype[key];
    Storage.prototype[key]=function(...args) {
      if(String(args[0]).startsWith('furrency.ice.v1.')) {
        if(mode==='denied') throw new DOMException('Denied','SecurityError');
        if(mode==='quota' && key==='setItem') throw new DOMException('Full','QuotaExceededError');
      }
      return native.apply(this,args);
    };
  }
  const change=id=>{active=id;for(const fn of listeners) fn();};
  window.trial={
    change,copies,fault:value=>{mode=value;},
    read:id=>shelf.readIce(id), temporary:id=>shelf.temporaryIce(id),
    welcome(){ chief.welcomeChief(first); shelf.carryIce(first); change(first); },
    leave(){screen.leave?.(); if(listeners.size) throw Error('Leaked profile listener');},
  };
  document.body.dataset.route='curling';
  document.body.innerHTML='<div id="app"><div class="shell"><main class="view"></main></div></div>';
  screen=curling({route:'#/curling',go:deny,pact:deny,howl:deny});
  document.querySelector('.view').append(screen.el);
  screen.enter?.();
  await document.fonts.ready;
}

const q=s=>'document.querySelector('+JSON.stringify(s)+')';
async function play(width,height) {
  const p=await browser.newPage({width,height,isolated:true}), mobile=width<900;
  const snap=async name=>{if(output) await p.screenshot(join(output,'ice-'+width+'-'+name+'.png'));};
  const wait=expr=>p.waitFor(expr,{timeout:6500,every:40});
  const settle=()=>p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
  const read=id=>p.eval('trial.read('+JSON.stringify(id)+')');
  const state=(index,n,phase='ready')=>wait(q('.ice-game[data-index="'+index+'"][data-shots="'+n+'"][data-state="'+phase+'"]'));
  const change=id=>p.eval('trial.change('+JSON.stringify(id)+')');
  const load=async seed=>{
    await p.goto(base.href+'#/curling');
    await p.eval('('+mount.toString()+')('+JSON.stringify(cast)+','+seed+')');
    await settle();
  };
  async function tap(selector) {
    await wait(q(selector)+' && !'+q(selector)+'.disabled');
    const point=await p.eval('const el='+q(selector)+';'+
      'el.scrollIntoView({behavior:"instant",block:"nearest",inline:"nearest"});'+
      'const b=el.getBoundingClientRect(), x=b.left+b.width/2, y=b.top+b.height/2;'+
      'return el.contains(document.elementFromPoint(x,y))?[x,y]:null;');
    assert(point,selector+' is hidden, clipped or covered');
    const [x,y]=point;
    if(mobile) {
      await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
      await sleep(25);
      await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } else await p.click(x,y);
    await settle();
  }
  async function actor(look) {
    await settle();
    assert.equal(await p.eval(q('.ic-name')+'.innerText'),look.name);
    assert(await p.eval('const tag='+q('.ic-name')+'; return tag.scrollWidth<=tag.clientWidth+1;'),
      'Clipped skater name '+look.name);
    const hue=parseInt(coats[look.coat][0].slice(1),16);
    assert(await p.eval('const canvas='+q('.ic-player canvas')+';'+
      'const pixels=canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data;'+
      'for(let i=0;i<pixels.length;i+=4)if(((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2])==='+hue+')return true;return false;'),
    'Wrong portrait after changing profile');
  }
  try {
    await p.setViewport(width,height,{mobile,scale:width===820?2:1});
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
    await load(true); await state(0,0); await actor(cast.guest);
    assert.deepEqual(await read(),{draft:null,best:Array(6).fill(0)});
    await snap('start');
    await p.eval('trial.fault("denied")');
    await tap('.ic-launch'); await state(0,1);
    assert(await p.eval('trial.temporary()'));
    await tap('.ic-rinks');
    assert.match(await p.eval(q('.ic-dialog[open]')+'.textContent'),/tab only/i);
    await snap('blocked'); await tap('.ic-close');
    await p.eval('trial.fault("quota")');
    await tap('.ic-undo'); await state(0,0);
    assert(await p.eval('trial.temporary()'));
    await p.eval('trial.fault("")');
    await tap('.ic-launch'); await state(0,1);
    assert(!await p.eval('trial.temporary()'));
    const draft=await read();
    assert.deepEqual(draft.draft?.shots,[{angle:0,power:3}]);
    await p.eval('trial.leave()'); await p.goto('about:blank');
    await load(false); await state(0,1);
    await tap('.ic-share'); await snap('invite');
    const url=await p.eval(q('.ic-dialog[open] input')+'.value');
    assert.deepEqual(openIce(url.split('#/curling/')[1]),{index:0,shots:draft.draft.shots,skaters:[cast.guest]});
    assert.deepEqual(await p.eval('trial.copies'),[]);
    await tap('.ic-copy');
    assert.deepEqual(await p.eval('trial.copies'),[url]);
    // Switch during a share. Even a retained copy button cannot leak the old link.
    await p.eval('const stale='+q('.ic-copy')+';trial.welcome();stale.click();');
    assert(!await p.eval(q('.ic-dialog[open]')));
    assert.deepEqual(await p.eval('trial.copies'),[url]);
    assert.deepEqual(await read(cast.first),draft);
    await state(0,1);
    // A previous profile's animation must never write to the next rink.
    assert.equal(await p.eval(q('.ic-launch')+'.click();const phase='+q('.ice-game')+'.dataset.state;'+
      'trial.change('+JSON.stringify(cast.second)+');return phase;'),'moving');
    await state(1,0); await actor(cast.other);
    await sleep(420);
    assert.deepEqual((await read(cast.second)).draft,{index:1,pass:false,shots:[]});
    assert.deepEqual(await read(cast.first),draft);
    await tap('.ic-mode'); await tap('.ic-pick[data-players="2"]');
    assert.equal((await read(cast.second)).draft.pass,true);
    await change(cast.first); await state(0,1); await actor(cast.guest);
    await p.eval('for(let i=0;i<24;i++) '+q('.ic-right')+'.click();'+q('.ic-less')+'.click()');
    await p.eval('trial.fault("quota")');
    await tap('.ic-launch'); await state(0,2,'result');
    assert(await p.eval('trial.temporary('+JSON.stringify(cast.first)+')'));
    assert.equal((await read(cast.first)).best[0],3);
    await snap('result');
    await p.eval('trial.fault("")');
    await tap('.ic-launch'); await state(1,0);
    assert(!await p.eval('trial.temporary('+JSON.stringify(cast.first)+')'));
    await p.eval('trial.leave()'); await p.goto('about:blank'); await load(false);
    assert.deepEqual(await read(),draft);
    assert.equal((await read(cast.first)).best[0],3);
    assert.equal((await read(cast.second)).best[0],0);
    await change(cast.second); await state(1,0);
    assert.equal(await p.eval(q('.ice-game')+'.dataset.mode'),'pass');
    await change(cast.first); await state(1,0); await tap('.ic-rinks');
    assert(await p.eval(q('.ic-rink[data-index="0"][data-best="3"]')+'!==null'));
    await p.eval('trial.leave()');
    assert.deepEqual(p.exceptions,[]);
    assert(!p.requests.some(r=>r.method!=='GET'||r.url.includes('/__relay/')));
    console.log(width+'×'+height,'Curling · reload, handoff, share and flight switches, blocked/full save recovery passed');
  } catch(error) {
    await snap('error').catch(()=>{});
    console.error(width,error.stack,p.exceptions.slice(0,1));
    process.exitCode=1;
  } finally {await p.close();}
}
try {for(const size of sizes) await play(...size);}
finally {await browser.close();}
process.exit(process.exitCode||0);
