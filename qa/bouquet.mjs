// Complete the six untimed orders. Use the visible Next sign to pick a matching pot.
import assert from 'node:assert/strict';
import { launchChrome, sleep } from './lib/cdp.mjs';
const app = process.argv[2] || 'http://127.0.0.1:5193/';
const browser = await launchChrome({gpu:true});
let p;
try {
  for (const [width,height] of [[320,568],[568,320],[390,844],[1340,830]]) {
    const mobile=width<800;
    p=await browser.newPage({isolated:true,width,height});
    await p.setViewport(width,height,{mobile,scale:1});
    if (width===320) await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*']});
    const wait=sel=>p.waitFor('!!document.querySelector('+JSON.stringify(sel)+')',{timeout:7500});
    const snap=async suffix=>{ if(process.env.FLOWER_SHOTS) await p.screenshot(process.env.FLOWER_SHOTS+'/gift-'+width+'-'+suffix+'.png'); };
    async function tap(sel) {
      await wait(sel);
      const [x,y,ready] = await p.eval(`const el=document.querySelector(${JSON.stringify(sel)});const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return [x,y,el.contains(document.elementFromPoint(x,y))]`);
      assert(ready,sel+' was covered at '+width);
      if(mobile) {
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await sleep(25);
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await p.click(x,y);
      await sleep(65);
    }
    await p.goto(app+'#/flowers'); await wait('.fl-menu'); await sleep(550);
    await tap('.fl-buttons button:last-child');
    await wait('.fl-cell');
    await tap('.rail-more');
    await wait('.fl-lobby');
    await p.key('Escape');
    await tap('.fl-buttons button:first-child');
    await wait('.fl-cell');
    const stems=[];
    for (let i=0;i<24;i++) {
      const [pot,last,name] = await p.eval(`const name=document.querySelector('.fl-note b').textContent.split(' · ')[1];const cell=[...document.querySelectorAll('.fl-cell')].find(b=>b.ariaLabel.endsWith(', '+name));return [cell.ariaLabel[0],!!document.querySelector('.wanted:last-child'),name];`);
      if(last) stems.push(name);
      if (mobile) await tap('.fl-cell:nth-child('+pot+')');
      else await p.key(pot);
    }
    assert.equal(stems.length,6);
    await wait('.fl-family'); await sleep(320); await snap('friends');
    assert.equal(await p.eval('document.querySelectorAll(".fl-family .fl-petal").length'),6);
    await tap('.fl-buttons button:'+(width===320?'first':'last')+'-child');
    await wait('.fl-present');await sleep(840);await snap('boar');
    const desc = await p.eval('document.querySelector(".fl-present").ariaLabel');
    assert(desc.includes(stems.join(', ')) && desc.includes(width===320?'rose':'sky'), desc);
    assert.equal(await p.eval('document.querySelector(".fl-results span:nth-child(2) b").textContent'),'6');
    await tap('.fl-buttons button:first-child');await wait('.fl-cell');
    await tap('.fl-pause');await tap('.fl-buttons button:last-child');
    assert(!await p.eval('!!document.querySelector(".fl-present")'));
    assert.deepEqual(p.exceptions,[]);
    await p.close();
    console.log('Boar’s bouquets, pause, six real stems, handoff and replay passed at',width);
  }
} catch (e) {
  if(process.env.FLOWER_SHOTS && p) await p.screenshot(process.env.FLOWER_SHOTS+'/failed.png');
  throw e;
} finally { await browser.close(); }
process.exit(0);
