// node --import tsx qa/cup-shelf.mjs [loopback dev server] [width]. No wallet, key or orders.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { newHome, place, MAX_PROPS } from '../src/game/home.ts';
import { defaultChief } from '../src/game/chief.ts';
import { postcard } from '../src/game/postcards.ts';

const app = process.argv[2] || 'http://127.0.0.1:5193/';
assert(['localhost','127.0.0.1'].includes(new URL(app).hostname));
const sizes = [[320,568],[568,320],[390,844],[1440,900]].filter(([w])=>!process.argv[3]||+process.argv[3]===w);
assert(sizes.length,'Unrecognized width');
const browser = await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
]});
const room = newHome(), perfect=['11222','11020','31222','020','33220','121212'];
while (room.items.length < MAX_PROPS) room.items.push(place(3,room.items));
const token = postcard(room,defaultChief);
const q = s => 'document.querySelector(' + JSON.stringify(s) + ')';
try {
  for (const [width,height] of sizes) {
    const p = await browser.newPage({width,height,isolated:true}), mobile=width<900;
    const snap = async name => { if (process.env.CUP_SHOTS) await p.screenshot(join(process.env.CUP_SHOTS,'shelf-'+width+'-'+name+'.png')); };
    const wait = expr => p.waitFor(expr,{timeout:12000,every:50});
    const ready = async s => { await wait('!!'+q(s)+'&&!document.querySelector("#boot")'); await sleep(350); };
    const go = async (hash,sel) => { await p.eval('location.hash='+JSON.stringify(hash)); await ready(sel); };
    const tap = async selector => {
      const [x,y,visible]=await p.eval(`
        const e=${q(selector)};
        if(e.closest('.nk-content')) e.scrollIntoView({block:'center',behavior:'instant'});
        const r=e.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2;
        return [x,y,r.top>=-1 && r.bottom<=innerHeight+1 && r.left>=-1 && r.right<=innerWidth+1 &&
          e.contains(document.elementFromPoint(x,y)) && e.scrollWidth<=e.clientWidth+1];
      `);
      assert(visible,selector+' covered or clipped');
      if(mobile) {
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await p.click(x,y);
      await sleep(60);
    };
    try {
      await p.setViewport(width,height,{mobile});
      await p.emulateMedia({'prefers-reduced-motion':'reduce'});
      await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
      await p.send('Page.addScriptToEvaluateOnNewDocument',{source:'window.WebSocket=class extends EventTarget{send(){} close(){}}'});
      await p.goto(app+'#/nook',{waitLoad:false}); await ready('.nk-cup');
      assert(!p.requests.some(r=>/\/src\/(game\/cup|art\/cup-prize)\.ts/.test(r.url)), 'battle code on fresh Nook');
      await tap('.nk-cup'); await ready('.mc-lobby');
      await p.eval(`
        localStorage.setItem('furrency.cup.v1.guest',JSON.stringify({best:${JSON.stringify(perfect)},resume:null}));
      `);
      await go('#/','.gate-play');
      assert.equal(await p.eval(q('.gate-play')+'.textContent'),'Continue');
      await p.eval(`
        localStorage.setItem('furrency.nook.v1.guest',${JSON.stringify(JSON.stringify(room))});
        localStorage.setItem('furrency.chief.v1.guest','{"name":"Miso"}');
        localStorage.setItem('furrency.chief.v1.1-983','{"name":"Ziggy"}');
      `);
      await tap('.gate-play'); await ready('.nk-cup-prize:not([hidden])');
      await p.reload(); await ready('.nk-cup-prize:not([hidden])');
      assert.match(await p.eval(q('.nk-cup-prize')+'.ariaLabel'), /Miso/);
      assert.equal(await p.eval(q('.nk-cup b')+'.textContent'),'★ 18/18');
      assert(await p.eval(q('.nk-cup-prize')+'.getBoundingClientRect().top > '+q('.nk-caption')+'.getBoundingClientRect().bottom'),
        'Trophy covers the room title');
      assert.equal(await p.eval('localStorage.getItem("furrency.nook.v1.guest")'),JSON.stringify(room));
      await snap('trophy');
      await p.eval(`
        const src=performance.getEntriesByType('resource').map(r=>r.name).find(u=>u.includes('/src/wallet/wallet.ts'));
        const {wallet}=await import(src);
        if(wallet.active) throw Error('Expected a guest');
        let playerId;
        Object.defineProperty(wallet,'active',{get:()=>playerId?{playerId}:null});
        window.profile=id=>{ playerId=id; wallet.emit() };
        profile('1-983');
      `);
      assert.equal(await p.eval(q('.nk-cup-prize')+'.hidden'),true);
      assert(!await p.eval('document.querySelector(".nook").textContent.includes("Miso")'));
      await p.eval(`
        const key='furrency.cup.v1.1-983';
        const best=${JSON.stringify(perfect)}; best[0]='112220'; // extra move after a win
        localStorage.setItem(key,JSON.stringify({best,resume:null}));
        dispatchEvent(new StorageEvent('storage',{key,storageArea:localStorage}));
      `);
      await wait(q('.nk-cup b')+'.textContent==="5/6"');
      assert(await p.eval(q('.nk-cup-prize')+'.hidden'));
      await p.eval(`
        const key='furrency.cup.v1.1-983';
        const best=${JSON.stringify(perfect)}; best[0]='12122';
        localStorage.setItem(key,JSON.stringify({best,resume:null}));
        dispatchEvent(new StorageEvent('storage',{key,storageArea:localStorage}));
      `);
      await ready('.nk-cup-prize:not([hidden])');
      assert.match(await p.eval(q('.nk-cup-prize')+'.ariaLabel'), /Ziggy/);
      assert.match(await p.eval(q('.nk-cup')+'.textContent'),/Improve duel 1.*17\/18/);
      await p.eval(q('.nk-cup')+'.scrollIntoView({block:"center"})'); await sleep(250);
      await snap('improve');
      await p.eval('profile(null)'); await ready('.nk-cup-prize:not([hidden])');
      assert.match(await p.eval(q('.nk-cup-prize')+'.ariaLabel'), /Miso/);
      if(width===320) {
        await p.eval(`
          const src=performance.getEntriesByType('resource').map(r=>r.name).find(u=>u.includes('/src/game/cup-shelf.ts'));
          const shelf=await import(src), write=Storage.prototype.setItem;
          Storage.prototype.setItem=function(k,v) {
            if(k==='furrency.cup.v1.guest') throw new DOMException('Full','QuotaExceededError');
            write.call(this,k,v);
          };
          try { shelf.saveCup(3,'02'); } finally { Storage.prototype.setItem=write; }
          window.retry=()=>shelf.saveCup(3,'020');
        `);
        await wait(q('.nk-cup small')+'.textContent.includes("This tab only")');
        assert.equal(await p.eval('JSON.parse(localStorage.getItem("furrency.cup.v1.guest")).resume'),null);
        await p.eval('retry()');
        await ready('.nk-cup-prize:not([hidden])');
        assert(!await p.eval(q('.nk-cup small')+'.textContent.includes("This tab only")'));
      }
      await go('#/visit/'+token,'.nk-letter');
      assert(!await p.eval('!!document.querySelector(".nk-cup,.nk-cup-prize")'));
      await go('#/practice','.drill-act');
      const act = async () => { await tap('.drill-act'); await wait('!!document.querySelector(".drill-stage:not(.drill-impact)")'); };
      await tap('[data-key=case-2]'); await tap('[data-key=friend]'); await tap('[data-key=guard]');
      await act(); await act(); await act(); await act();
      await tap('[data-key=king]'); await act(); await act();
      await ready('.drill-cup'); await snap('practice');
      await tap('.drill-cup'); await ready('.mc-lobby');
      assert.deepEqual(p.exceptions,[]);
      console.log(width+'×'+height,'· fresh load, title return, champion, full room, profile, visit and practice passed');
    } catch(error) {
      await snap('error').catch(()=>{});
      console.error(width,error.message,p.exceptions.slice(0,1));
      process.exitCode=1;
    } finally { await p.close(); }
  }
} finally { await browser.close(); }
process.exit(process.exitCode??0);
