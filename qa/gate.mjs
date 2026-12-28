// node qa/gate.mjs [loopback dev server]. Synthetic UI scopes, no keys or orders.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
const app = process.argv[2] || 'http://127.0.0.1:5193/';
assert(['localhost', '127.0.0.1'].includes(new URL(app).hostname), 'Use a loopback server');
const shots = process.env.GATE_SHOTS;
const browser = await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
]});
const q = s => 'document.querySelector(' + JSON.stringify(s) + ')';
try {
  for (const [width,height,limit] of [[320,568,'denied'],[568,320,'quota'],[320,568],[568,320],[390,844],[1440,900]]) {
    const p = await browser.newPage({width,height,isolated:true}), mobile=width<900;
    await p.setViewport(width,height,{mobile});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
      window.WebSocket=class extends EventTarget {
        constructor(url){
          super();
          if(${!mobile} && String(url).endsWith('/websocket') && !window.beatsDone)window.feed=this;
          else setTimeout(()=>this.onclose?.({}),80);
        }
        close(){} send(){}
      };
    `});
    if (limit) await p.send('Page.addScriptToEvaluateOnNewDocument',{source:limit==='denied'?`
      for (const key of ['localStorage','sessionStorage']) Object.defineProperty(window,key,{
        get(){throw new DOMException('Storage denied','SecurityError')}
      });
    `:`
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(...args){
        if(this===localStorage) throw new DOMException('Full','QuotaExceededError');
        return write.apply(this,args);
      };
      window.restoreWrites=()=>{Storage.prototype.setItem=write};
    `});
    const wait = expr => p.waitFor(expr,{timeout:15000,every:80});
    const shot = async name => { if (shots) await p.screenshot(join(shots,'gate-'+width+'-'+name+'.png')); };
    const settle = () => p.eval('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
    const ready = async () => {
      await wait('document.querySelector(".gate-art img")?.complete && !document.querySelector("#boot")');
      await p.eval('document.fonts.ready.then(()=>true)');
      await sleep(420);
    };
    const target = async sel => {
      const [x,y,hit,visible] = await p.eval(`
        const el=${q(sel)}, box=el.getBoundingClientRect(),x=box.left+box.width/2,y=box.top+box.height/2;
        const range=document.createRange(); range.selectNodeContents(el);
        const ink=range.getBoundingClientRect();
        return [x,y,el.contains(document.elementFromPoint(x,y)),box.left>=-1&&box.right<=innerWidth+1&&
          box.top>=-1&&box.bottom<=innerHeight+1&&box.height>=35&&ink.width<=box.width+2&&ink.height<=box.height+2];
      `);
      assert(hit, sel+' covered at '+width);
      assert(visible, sel+' clipped at '+width);
      return {x,y};
    };
    const tap = async sel => {
      const {x,y} = await target(sel);
      if (mobile) {
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await sleep(25);
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await p.click(x,y);
      await settle();
    };
    const text = sel => p.eval(q(sel)+'.textContent.trim()');
    const profile = async entries => {
      await p.eval(`
        for(const key of Object.keys(localStorage)) if(/^furrency\\.(nook|chief|lantern|guest)\\./.test(key)) localStorage.removeItem(key);
        for(const [key,value] of Object.entries(${JSON.stringify(entries)})) localStorage.setItem('furrency.'+key,JSON.stringify(value));
        dispatchEvent(new StorageEvent('storage',{key:null,storageArea:localStorage}));
      `);
      await settle();
    };
    const choices = async first => {
      await wait('!!document.querySelector(".pact-guest")');
      await sleep(330);
      if(!limit) await shot(first==='guest'?'choice':'live');
      for(const s of ['.pact-guest','.choice.main-choice','.pact-foot a','.pact-panel .x']) await target(s);
      assert.equal(await p.eval('document.activeElement.classList.contains('+JSON.stringify(first==='guest'?'pact-guest':'main-choice')+')'),true);
      assert(await p.eval('document.querySelector(".pact-panel").scrollHeight <= document.querySelector(".pact-panel").clientHeight+1'));
    };
    try {
      await p.goto(app+'#/',{waitLoad:false});
      await ready();
      assert.equal(await text('.gate-play'),'Play now');
      if(!mobile){
        // The socket opens before its first beat. A reconnect must not
        // briefly present the previous socket's height as current.
        for(const height of [1234,1240]){
          await wait('!!window.feed?.onopen');
          await p.eval('window.feed.onopen()');
          assert.equal(await text('.gate-status'),'Linking');
          assert(await p.eval(q('.gate-beat')+'.hidden'));
          await p.eval(`
            const header={height:${height},time:new Date().toISOString()};
            const data={type:'tendermint/event/NewBlock',value:{block:{header}}};
            window.feed.onmessage({data:JSON.stringify({result:{data}})});
          `);
          assert.equal(await text('.gate-status'),'Live');
          assert.equal(await text('.gate-beat b'),'#'+height.toLocaleString('en-US'));
          await p.eval('window.beatsDone='+String(height===1240)+';window.feed.onclose();window.feed=null');
          assert.equal(await text('.gate-status'),'Offline');
        }
      }
      if (limit) {
        await tap('.gate-play'); await choices('guest'); await tap('.pact-guest');
        await wait('!!document.querySelector(".nk-pal") && document.body.textContent.includes("THIS TAB ONLY")');
        await sleep(340); await shot(limit);
        for(const s of ['Hang out','Decor','Post','Pet','Save a photo']) await target('[aria-label="'+s+'"]');
        // Returning before the first pet still remembers the deliberate choice.
        await p.eval('location.hash="#/"'); await ready();
        assert.equal(await text('.gate-play'),'Continue');
        await tap('.gate-play'); await wait('!!document.querySelector(".nk-pal")'); await sleep(360);
        await tap('[aria-label="Pet"]');
        assert.equal(await text('.nk-pal strong'),'1');
        await p.eval('location.hash="#/"'); await ready();
        await tap('.gate-live'); await choices('live'); await p.key('Escape'); await settle();
        await tap('.gate-play'); await wait('!!document.querySelector(".nk-pal")'); await sleep(360);
        assert.equal(await text('.nk-pal strong'),'1');
        if (limit==='quota') {
          await p.eval('restoreWrites()');
          await tap('[aria-label="Pet"]');
          assert.equal(await p.eval('JSON.parse(localStorage.getItem("furrency.nook.v1.guest")).hearts[8]'),2);
          assert.equal(await text('.nk-caption small'),'MY NOOK');
        }
        assert.deepEqual(p.exceptions,[]);
        console.log(width+'×'+height,'· '+limit+' storage, visit-only notice and guest return passed');
        continue;
      }
      await shot('new');
      for(const s of ['.gate-help','.gate-rush','.gate-live','.gate-links a','.gate-info','.gate-play','.lion-roar']) await target(s);
      for(const s of ['Sound effects','Music']) {
        const selector='.gate-tools [aria-label="'+s+'"]';
        const before=await p.eval(q(selector)+'.ariaPressed');
        await tap(selector);
        assert.notEqual(await p.eval(q(selector)+'.ariaPressed'),before);
        await tap(selector);
      }
      if(await p.eval('document.fullscreenEnabled')) {
        await tap('.gate-tools [aria-label="Full screen"]');
        await wait('!!document.fullscreenElement');
        await tap('.gate-tools [aria-label="Exit full screen"]');
        await wait('!document.fullscreenElement');
      }
      await wait('document.querySelector(".gate-status").dataset.link==="down"');
      await tap('.gate-info');
      await target('.gate-guide [href="#/nook"]'); await target('.gate-guide [href="#/lantern"]');
      await shot('offline');
      await p.key('Escape'); await settle();
      await tap('.gate-help');
      await wait('document.body.dataset.route==="glyphs"');
      await p.eval('location.hash="#/"');
      await ready();
      await p.eval(`
        const src=performance.getEntriesByType('resource').map(r=>r.name).find(u=>u.includes('/src/net/roster.ts'));
        const {roster}=await import(src);
        window.scouts=0;
        roster.load=async()=>{window.scouts++;throw Error('Simulated outage')};
      `);
      await tap('.gate-play');
      await choices('guest');
      await tap('.pact-guest');
      await wait('!!document.querySelector(".nk-pal")');
      assert.equal(await p.eval('scouts'),0);
      await p.eval('location.hash="#/"');
      await ready();
      assert.equal(await text('.gate-play'),'Continue');
      await profile({'chief.v1.guest':{name:'Miso'}});
      assert.equal(await text('.gate-play'),'Continue');
      assert.match(await text('.gate-tag'), /Miso/);
      await shot('chief');
      await profile({'nook.v1.guest':{ribbons:[8]}});
      assert.equal(await text('.gate-play'),'Continue');
      assert.doesNotMatch(await text('.gate-tag'), /Miso/);
      await tap('.gate-play');
      await wait('!!document.querySelector(".nk-pal")');
      await p.eval('location.hash="#/"');
      await ready();
      const saved={'lantern.v1.guest.delivery':1};
      await profile(saved);
      await target('.gate-play');
      await target('.gate-trail');
      assert.match(await text('.gate-trail'), /1\/5.*Fox, Mole, Badger, Boar/);
      await shot('resume');
      await tap('.gate-live');
      await choices('live');
      assert.equal(await p.eval('scouts'),1);
      await p.key('Escape'); await settle();
      await tap('.gate-trail');
      await wait('document.querySelector(".ln-count")?.ariaLabel==="1 of 5 friends invited"');
      await p.eval('location.hash="#/"');
      await ready();
      await profile({...saved,'chief.v1.1-991':{name:'Ziggy'},'chief.v1.1-992':{name:'Miso'}});
      // Change only the UI view of the active identity. There is no vault.
      await p.eval(`
        const src=performance.getEntriesByType('resource').map(r=>r.name).find(u=>u.includes('/src/wallet/wallet.ts'));
        const {wallet}=await import(src);
        if(wallet.active) throw new Error('Expected a guest');
        let player, locked;
        Object.defineProperties(wallet,{
          active:{get:()=>player?{playerId:player}:null},
          state:{get:()=>player?(locked?'locked':'unlocked'):'empty'},
          unlocked:{get:()=>!!player&&!locked},
        });
        window.profile=(id,lock=false)=>{player=id;locked=lock;wallet.emit()};
      `);
      for(const [id,name] of [['1-991','Ziggy'],['1-992','Miso']]) {
        await p.eval('profile('+JSON.stringify(id)+')');
        assert.equal(await text('.gate-play'),'Enter den');
        assert.equal(await text('.gate-tag'),'Hey, '+name+'!');
      }
      await p.eval('profile("1-992",true)');
      assert.equal(await text('.gate-play'),'Unlock paw');
      assert.doesNotMatch(await text('.gate-tag'), /Miso|Ziggy|Lantern/);
      await p.eval('profile(null)');
      assert.match(await text('.gate-trail'), /1\/5/);
      assert.deepEqual(p.exceptions,[]);
      console.log(width+'×'+height,'· title controls, guest/live choices, saved Chief, ribbon, village and profile changes passed');
    } catch (error) {
      await shot('error').catch(()=>{});
      console.error(width, error.message, p.exceptions.slice(0,1));
      process.exitCode=1;
    } finally { await p.close(); }
  }
} finally { await browser.close(); }
process.exit(process.exitCode??0);
