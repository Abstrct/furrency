// node --import tsx qa/ferry-entry.mjs [loopback URL] [width]. No Paw or live calls.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { newHome } from '../src/game/home.ts';
import { defaultChief } from '../src/game/chief.ts';
import { postcard } from '../src/game/postcards.ts';

const app = new URL(process.argv[2] || 'http://127.0.0.1:5193/');
assert(app.protocol==='http:' && ['127.0.0.1','localhost'].includes(app.hostname));
const token = postcard(newHome(),defaultChief);
const sizes = [[320,568],[568,320],[390,844],[1340,830]].filter(([w])=>!process.argv[3]||w===Number(process.argv[3]));
assert(sizes.length);
const browser = await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
]});
const q = s => 'document.querySelector('+JSON.stringify(s)+')';
try {
  for (const [width,height] of sizes) {
    const p = await browser.newPage({width,height,isolated:true});
    const mobile = width<900;
    const snap = async name => { if (process.env.FERRY_ENTRY_SHOTS) await p.screenshot(join(process.env.FERRY_ENTRY_SHOTS,width+'-'+name+'.png')); };
    const wait = expr => p.waitFor(expr,{timeout:9000,every:60});
    const ready = async sel => {
      await wait(q(sel)+' && !document.querySelector("#boot,.wipe")');
      await p.eval('document.fonts.ready.then(()=>true)');
      await sleep(100);
    };
    const go = async (hash,sel) => { await p.eval('location.hash='+JSON.stringify(hash)); await ready(sel); };
    const target = async sel => {
      const [x,y,ok] = await p.eval(`
        const el=${q(sel)}, b=el.getBoundingClientRect(), x=b.left+b.width/2, y=b.top+b.height/2;
        return [x,y,b.top>=-1 && b.left>=-1 && b.right<=innerWidth+1 && b.bottom<=innerHeight+1 &&
          b.height>=38 && b.width>=42 && el.contains(document.elementFromPoint(x,y)) && el.scrollWidth<=el.clientWidth+2];
      `);
      assert(ok,sel+' clipped, small or covered at '+width);
      return [x,y];
    };
    const tap = async sel => {
      const [x,y] = await target(sel);
      if(mobile) {
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await p.click(x,y);
      await sleep(90);
    };
    try {
      await p.setViewport(width,height,{mobile});
      if (width===320||!mobile) await p.emulateMedia({'prefers-reduced-motion':'reduce'});
      await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*','*/proxy/*','*/rpc/*']});
      await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
        window.WebSocket=class extends EventTarget { close(){} send(){} };
        const get=fetch;
        window.fetch=(source,opts)=>{
          const request=new Request(source,opts);
          if(new URL(request.url).origin!==location.origin||request.method!=='GET'||request.url.includes('/__relay/'))
            return Promise.reject(new Error('Offline'));
          return get(request);
        };`});
      if (width===568) {
        await p.goto(app.href+'#/visit/'+token);
        await ready('.nk-tabs [href="#/nook"]');
        assert(!await p.eval('!!document.querySelector(".nk-explore, .nk-favor")'));
        await tap('.nk-tabs [href="#/nook"]'); await ready('.nk-explore');
        await go('#/','.gate-play');
      } else await p.goto(app.href+'#/');
      await ready('.gate-explore');
      await snap('title');
      for (const s of ['.gate-play','.gate-explore','.gate-links a','.gate-live','.gate-rush','.gate-help']) await target(s);
      assert.equal(await p.eval(q('.gate-play')+'.textContent'),'Play now');
      assert(!p.requests.some(r=>/\/(src\/(screens|art)|assets)\/ferry[.-]/.test(r.url)));
      if (mobile) await tap('.gate-explore');
      else {
        for(let i=0;i<12&&!await p.eval(q('.gate-explore')+'===document.activeElement');i++) await p.key('Tab');
        assert(await p.eval(q('.gate-explore')+'===document.activeElement'));
        await p.key('Enter');
      }
      await ready('body[data-route=ferry]');
      await go('#/','.gate-play');
      await tap('.gate-play'); await ready('.pact-guest'); await tap('.pact-guest');
      await ready('.nk-explore'); await snap('nook');
      for(const s of ['Hang out','Pals','Decor','Post']) await target('.nk-tabs [aria-label="'+s+'"]');
      if (mobile) await tap('.nk-explore');
      else {
        await p.key('Tab',{modifiers:8});
        assert(await p.eval(q('.nk-explore')+'===document.activeElement'));
        await p.key('Enter');
      }
      await ready('body[data-route=ferry]');
      await go('#/nook','.nk-pal');
      const top = await p.eval(`
        document.querySelector('.nk-cup').scrollIntoView({block:'center',behavior:'instant'});
        return document.querySelector('.nk-content').scrollTop;
      `);
      await tap('.nk-cup'); await ready('.mc-lobby');
      await go('#/nook','.nk-pal');
      await target('.nk-cup');
      assert(Math.abs(await p.eval(q('.nk-content')+'.scrollTop')-top)<=2,'Nook lost its place');
      await snap('return');
      const save = () => p.eval('localStorage.getItem("furrency.nook.v1.guest")');
      const before = await save();
      await go('#/nook/catch','.nk-catch'); await snap('catch');
      assert.equal(await p.eval(q('.nk-catch')+'.textContent'),'Toss yarn');
      if (mobile) await tap('.nk-catch'); else await p.key(' ');
      assert.equal(await p.eval(q('.nk-catch')+'.textContent'),'Catch!');
      await p.key('Escape'); await ready('.nk-pal');
      assert.equal(await p.eval('location.hash'),'#/nook');
      await go('#/nook/favor','.nk-wish'); await snap('favor');
      assert.equal(await save(),before);
      await tap('[aria-label="Offer Daisies"]'); await ready('.nk-medal');
      await p.reload(); await ready('.nk-medal');
      await go('#/visit/'+token,'.nk-tabs [href="#/nook"]');
      assert(!await p.eval('!!document.querySelector(".nk-explore, .nk-favor")'));
      await go('#/','.gate-play'); await snap('continue');
      assert.equal(await p.eval(q('.gate-play')+'.textContent'),'Continue');
      await target('.gate-explore'); await tap('.gate-play'); await ready('.nk-explore');
      assert.deepEqual(p.exceptions,[]);
      assert(!p.requests.some(r=>r.method==='POST'));
      console.log(width+'×'+height,'· Explore, guest, Continue, Cup return, catch, favor and visitor passed');
    } catch(e) {
      await snap('error').catch(()=>{});
      console.error(width,e.message,p.exceptions.slice(0,1)); process.exitCode=1;
    } finally { await p.close(); }
  }
} finally { await browser.close(); }
process.exit(process.exitCode??0);
