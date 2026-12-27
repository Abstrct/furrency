// Run against a local preview: node qa/practice.mjs http://127.0.0.1:5193/
import assert from 'node:assert/strict';
import { launchChrome, sleep } from './lib/cdp.mjs';

const app = process.argv[2] || 'http://127.0.0.1:5193/';
const browser = await launchChrome({gpu:true, extraArgs:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']});
let p;
try {
  for (const [width, height] of [[568,320],[320,568],[390,844],[1340,830]]) {
    const touch = width < 800;
    p = await browser.newPage({isolated:true, width, height});
    await p.setViewport(width, height, {mobile:touch, scale:1});
    await p.send('Network.setBlockedURLs', {urls:['https://*', 'wss://*']});
    if (width === 320) await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    const snap = async name => { if (process.env.RUN_SHOTS) await p.screenshot(process.env.RUN_SHOTS+'/'+width+'-'+name+'.png'); };
    const wait = sel => p.waitFor('!!document.querySelector('+JSON.stringify(sel)+')',{timeout:7000});
    const text = sel => p.eval('document.querySelector('+JSON.stringify(sel)+').textContent');
    const tap = async sel => {
      await wait(sel);
      const [x,y,visible] = await p.eval(`const el = document.querySelector(${JSON.stringify(sel)}), r = el.getBoundingClientRect();
        const x = r.left + r.width/2, y = r.top + r.height/2;
        return [x,y,el.contains(document.elementFromPoint(x,y))];`);
      assert(visible, sel+' is covered at '+width);
      if (touch) {
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await p.click(x,y);
      await sleep(60);
    };
    const act = async () => {
      await tap('.drill-act');
      await wait('.drill-stage:not(.drill-impact)');
    };
    const checkBoard = async () => {
      await wait('.drill-act');
      await sleep(450);
      assert(await p.eval('const el=document.querySelector(".drill");return el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1'), 'overflow at '+width);
    };
    await p.goto(app+'#/practice/lantern');
    await checkBoard();
    await snap('marshals');
    assert.match(await text('.drill-stage header p'), /Marshal/);
    assert.equal(await text('[data-key=case-0]'), '01');
    await tap('[data-key=friend]');
    await act(); await act(); await act();
    assert.equal(await text('.drill-act'), 'HOWL');
    await act();
    assert.equal(await text('[data-key=case-0]'), '★2');
    assert.match(await text('.drill-goal'), /13 Pulse/);
    const old = await p.eval('performance.timeOrigin');
    await p.send('Page.reload');
    await p.waitFor('performance.timeOrigin !== '+old);
    await checkBoard();
    assert.equal(await text('[data-key=case-0]'), '★2');
    await tap('.drill-goal');
    await wait('.drill-goals[open]');
    assert.equal(await p.eval('document.querySelectorAll(".drill-goals .achieved").length'),2);
    await snap('stars');
    await p.key('Escape');
    await wait('.drill-goals:not([open])');
    await tap('[data-key=friend]'); await act(); await act();
    await tap('[data-key=king]'); await act(); await act();
    assert.equal(await text('[data-key=case-0]'), '★3');
    await act(); await act(); await act(); await act();
    assert.equal(await text('.drill-act'), 'REWIND');
    assert.match(await text('.drill-tip'), /SHADE BAT/);
    await snap('recovery');
    await act();
    await wait('[data-key=friend][aria-pressed=true]');
    assert.match(await text('.drill-odds'), /NO COUNTER/);
    await tap('.drill-links [href="#/hunt/lantern"]');
    await wait('.hunt-map .hunt-village');
    await sleep(350);
    await tap('.hunt-map .hunt-village');
    await wait('.lantern');
    assert.equal(await p.eval('location.hash'),'#/lantern');
    assert.equal(p.exceptions.length,0);
    console.log(width+'×'+height,'passed profile isolation, reload, next star, recovery and village return');
    await p.close();
  }
} catch (error) {
  console.error(error, p?.exceptions);
  if (p) {
    console.error(await p.eval('document.body.innerText.slice(0,700)'));
    if (process.env.RUN_SHOTS) await p.screenshot(process.env.RUN_SHOTS+'/practice-failure.png');
  }
  process.exitCode = 1;
} finally { await browser.close(); }
process.exit(process.exitCode ?? 0);
