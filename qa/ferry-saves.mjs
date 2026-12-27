// node qa/ferry-saves.mjs [loopback Vite dev URL]
// Mount just the island screen. No app startup, vault, public reads or orders.
// Set FERRY_SAVE_SHOTS to an existing directory for optional captures.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome } from './lib/cdp.mjs';

const base = new URL(process.argv[2] || 'http://127.0.0.1:5193/');
assert(base.protocol==='http:' && ['localhost','127.0.0.1'].includes(base.hostname),'Loopback only');
const browser = await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
]});

// Runs inside a disposable browser context. The fixture owns the only
// profile-change callbacks and never calls a wallet method.
async function fixture(mode) {
  const url = path=>new URL('src/'+path,location.href).href;
  const loaded = path=>{
    const name = performance.getEntriesByType('resource').find(r=>new URL(r.name).pathname===new URL(url(path)).pathname)?.name;
    if (!name) throw Error('Missing dev module '+path);
    return import(name); // Include Vite's version query for the active module instance.
  };
  const a='1-44400',b='1-55500';
  const store=(key,value)=>localStorage.setItem('furrency.'+key,JSON.stringify(value));
  if (mode==='blocked') {
    for (const key of ['localStorage','sessionStorage']) Object.defineProperty(window,key,{
      get(){ throw new DOMException('Storage blocked','SecurityError'); },
    });
  } else if (mode==='profiles') {
    store('nook.v1.guest',{companion:14});
    store('lantern.v1.guest.starter',{delivery:'1',rush:'2'});
    store('nook.v1.'+a,{companion:15,hearts:Array(16).fill(9999)});
    store('chief.v1.'+a,{name:'ExtremelyLongFerryName'.repeat(100)});
    store('lantern.v1.'+a+'.starter',{delivery:'1',rush:'2',lunch:'3',flowers:'4',mole:'5','0.3':'7','1.3':'7','2.3':'7'});
    store('cup.v1.'+a,{best:['11222','11020','31222','020','33220','121212']});
    store('nook.v1.'+b,{companion:3});
    store('cup.v1.'+b,{best:['11222'],resume:{index:1,moves:'11'}});
  } else if (mode==='practice') {
    store('lantern.v1.guest.starter',{'0.3':'7','1.3':'7'});
  } else if (mode==='corrupt') {
    store('nook.v1.guest',{companion:9999,hearts:['fish']});
    localStorage.setItem('furrency.lantern.v1.guest.starter','{');
    store('cup.v1.guest',{best:Array(6).fill('00'),resume:{index:77,moves:'bad'}});
  }
  const snapshot=()=>mode==='blocked'?null:JSON.stringify(localStorage);
  const before=snapshot();
  const calls=[];
  const deny=()=>{calls.push('live action');throw Error('Unexpected live action');};
  for (const method of ['clear','setItem','removeItem']) {
    const write=Storage.prototype[method];
    Storage.prototype[method]=function(...args){
      if(this===localStorage) { calls.push(method+':'+args[0]);throw Error('Write to a save'); }
      return write.apply(this,args);
    };
  }
  await import(url('styles.css'));
  const {ferry}=await import(url('screens/ferry.ts'));
  const {wallet}=await loaded('wallet/wallet.ts');
  const {ferryStatus,directory,ports}=await loaded('game/ferry.ts');
  let current=null;
  const listeners=new Set();
  Object.defineProperty(wallet,'active',{get:()=>current?{playerId:current}:null});
  wallet.onChange=notice=>{listeners.add(notice);return ()=>listeners.delete(notice);};
  for (const method of ['createInstant','setAccount','signMessage','key','revealPhrase']) wallet[method]=deny;
  const screen=ferry({route:'#/ferry',go:deny,pact:deny,howl:deny});
  document.body.replaceChildren(screen.el);
  screen.enter?.();
  await document.fonts.ready;
  let guest;
  window.profiles={
    change(id){
      current=({a,b,guest:null})[id];
      for(const notice of listeners) notice();
    },
    facts(){
      const state=ferryStatus(current);
      return {state,ports,directory,writes:calls,unchanged:snapshot()===before};
    },
    changes(){
      const views=['nook','lantern','cup'].map(id=>
        document.querySelector('.cf-port[data-port="'+id+'"] canvas').toDataURL());
      guest??=views;
      return views.map((pixels,i)=>pixels!==guest[i]);
    },
    leave(){
      screen.leave();screen.el.remove();
      return {listeners:listeners.size,writes:calls,unchanged:snapshot()===before};
    },
  };
}

try {
  for (const [mode,width,height] of [['profiles',320,568],['practice',320,568],['corrupt',568,320],['blocked',390,844],['fresh',1440,900]]) {
    const p=await browser.newPage({isolated:true,width,height});
    await p.setViewport(width,height,{mobile:width<900});
    await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*','*/src/main.ts*']});
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
      window.WebSocket=class extends EventTarget { close(){} send(){} };
      const get=window.fetch;
      window.fetch=(u,o)=>{
        const r=new Request(u,o);
        if(r.method!=='GET'||r.url.includes('/__relay/')||new URL(r.url).origin!==location.origin)
          return Promise.reject(Error('Offline fixture'));
        return get(r);
      };
    `});
    const snap=async label=>{
      if (process.env.FERRY_SAVE_SHOTS) await p.screenshot(join(process.env.FERRY_SAVE_SHOTS,mode+'-'+label+'.png'));
    };
    const settle=()=>p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
    const check=async(id,pal,lit,trophy,href)=>{
      await p.eval('profiles.change('+JSON.stringify(id)+')');
      await settle();
      const {ports,directory,state,writes,unchanged}=await p.eval('profiles.facts()');
      assert.deepEqual([state.pal,state.lit,state.trophy,state.next?.link.href],[pal,lit,trophy,href]);
      assert.deepEqual(writes,[]);
      assert(unchanged);
      assert.equal(await p.eval('document.querySelector(".cf-home").hash'),id==='guest'?'#/nook':'#/den');
      assert.equal(await p.eval('document.querySelector(".cf-directory").open'),false);
      if(mode==='profiles') {
        // A profile change while the sheet is open must discard its links,
        // including the previous visitor's recommendations.
        assert.equal(await p.eval('document.querySelector(".cf-directory a")===null'),true);
        // Changing profiles repaints the selected pal and only the earned
        // keepsakes. Switching back restores the exact guest artwork.
        assert.deepEqual(await p.eval('profiles.changes()'),[id!=='guest',lit,trophy]);
      }
      const rows=await p.eval(`[...document.querySelectorAll('.cf-port')].map(e=>[e.dataset.port,e.getAttribute('aria-label')])`);
      const labels=Object.fromEntries(rows);
      for (const port of ports) assert.equal(labels[port],directory[port].name+', '+state.hints[port]);
      assert.equal(await p.eval('document.querySelector(".cf-side .cf-suggestion")?.getAttribute("href")'),href);
      for (const port of ports) {
        await p.eval(`document.querySelector('.cf-port[data-port="${port}"]').click()`);
        await settle();
        const details=await p.eval(`[
          document.querySelector('.cf-port[aria-pressed=true]')?.dataset.port,
          document.querySelector('.cf-name')?.textContent,
          document.querySelector('.cf-hint')?.textContent,
          document.querySelector('.cf-main')?.getAttribute('href')
        ]`);
        const hint=state.next?.port===port?state.next.reason:state.hints[port];
        assert.deepEqual(details,[port,directory[port].name,hint,directory[port].links[0].href]);
        assert.equal(await p.eval('location.hash'),'#/ferry/'+port);
        if(port==='nook'||port===state.next?.port) await snap(id+'-'+port);
      }
      await p.eval('document.querySelector(".cf-see-all").click()');await settle();
      const links=await p.eval(`[...document.querySelectorAll('.cf-directory[open] a[href]')].map(e=>e.getAttribute('href'))`);
      const expected=ports.flatMap(key=>directory[key].links.map(l=>l.href));
      for (const path of expected) assert(links.includes(path),'Missing directory route '+path);
      assert(links.every(path=>expected.includes(path)),'Unexpected directory route');
      if(id!=='a'){await p.key('Escape');await settle();}
    };
    try {
      await p.goto(base+'#/ferry');
      await p.eval('('+fixture.toString()+')('+JSON.stringify(mode)+')');
      if(mode==='profiles'){
        await check('guest',14,false,false,'#/lantern/mole');
        await check('a',15,true,true);
        await check('b',3,false,false,'#/cup');
        await check('guest',14,false,false,'#/lantern/mole');
      } else await check('guest',8,false,false,mode==='practice'?'#/practice':undefined);
      assert.deepEqual(await p.eval('profiles.leave()'),{listeners:0,writes:[],unchanged:true});
      assert.deepEqual(p.exceptions,[]);
      assert(!p.requests.some(r=>r.method==='POST'));
      console.log('Cloud Ferry',mode,width+'×'+height,'· progress, 30 fixed destinations, cleanup and untouched saves passed');
    } catch(error) {
      await snap('error').catch(()=>{});
      console.error(mode,error.message,p.exceptions.slice(0,1));process.exitCode=1;
      break;
    } finally { await p.close(); }
  }
} finally { await browser.close(); }
process.exit(process.exitCode??0);
