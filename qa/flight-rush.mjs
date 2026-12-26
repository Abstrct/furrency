// node --import tsx qa/flight-rush.mjs [base-url]. Exercise real elapsed time and real taps.
import assert from 'node:assert/strict';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { Delivery } from '../src/game/delivery.ts';
import { Rush } from '../src/game/rush.ts';
const app=process.argv[2] || 'http://127.0.0.1:5193/';
const browser=await launchChrome({gpu:true,extraArgs:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
let p;
try {
  for (const [width,height] of [[568,320],[320,568],[390,844],[1340,830]]) {
    const mobile=width<800;
    p=await browser.newPage({isolated:true,width,height});
    await p.setViewport(width,height,{mobile,scale:1});
    if(width===320) await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*']});
    // Same synthetic route for the local score attacks in the browser and its reference model.
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:'Math.random=()=>.5'});
    const wait=sel=>p.waitFor('!!document.querySelector('+JSON.stringify(sel)+')',{timeout:6000});
    const snap=async name=>{ if(process.env.RUN_SHOTS) await p.screenshot(process.env.RUN_SHOTS+'/'+width+'-'+name+'.png'); };
    async function tap(sel, fx=.5,fy=.5) {
      await wait(sel);
      const [x,y,ready] = await p.eval(`const el=document.querySelector(${JSON.stringify(sel)});const r=el.getBoundingClientRect(),x=r.left+r.width*${fx},y=r.top+r.height*${fy};return [x,y,el.contains(document.elementFromPoint(x,y))]`);
      assert(ready,sel+' was covered at '+width);
      if (mobile) {
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await sleep(25);
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await p.click(x,y);
    }
    const route=new Delivery(()=>.5).route;
    await p.goto(app+'#/delivery');
    await wait('.dl-menu button');await sleep(650);await tap('.dl-menu button');
    await wait('.dl-tip:not([hidden])');
    await tap('.delivery canvas',.7,.217+.515*.56);
    await snap('flight');
    await p.waitFor('document.querySelector(".dl-hud b")?.textContent==="150"',{timeout:5500});
    await tap('.delivery canvas',.73,.217+.515*route[1].y);
    await p.waitFor('document.querySelector(".dl-hud b")?.textContent==="300"',{timeout:5500});
    await tap('.rail-more');await wait('.dl-menu:not([hidden])');
    await p.key('Escape');
    await tap('.dl-menu button');
    await wait('.dl-tip:not([hidden])');
    await p.goto(app+'#/rush');
    await wait('.rush-menu button'); await sleep(500); await snap('start');
    await tap('.rush-menu button'); await wait('.rush-hud:not([hidden])');
    const model=new Rush(()=>.5);
    model.tick(0,()=>{});
    for(let n=1;n<=(width===390?12:4);n++) {
      const wave=model.waves[0];
      await tap('.rush-board canvas',(wave.lane+.5)/5,.75);
      model.steer(wave.lane);
      model.tick(wave.due-model.time,()=>{});
      await p.waitFor('document.querySelector(".rush-hud b")?.textContent==='+JSON.stringify(String(model.score)),{timeout:6000,every:40});
    }
    await snap('chain');
    assert.equal(await p.eval('document.querySelector(".rush-chain-label").classList.contains("max")'),width===390);
    await tap('.rail-more'); await wait('.rush-menu:not([hidden])'); await p.key('Escape');
    assert.equal(await p.eval('location.hash'),'#/rush');
    await tap('.rush-menu button'); await wait('.rush-hud:not([hidden])');
    assert.deepEqual(p.exceptions,[]);
    await p.close();
    console.log('Flight, streak, pause and resume passed at',width);
  }
} catch(e) {
  if(process.env.RUN_SHOTS && p) await p.screenshot(process.env.RUN_SHOTS+'/failed-flight.png');
  throw e;
} finally { await browser.close(); }
process.exit(0);
