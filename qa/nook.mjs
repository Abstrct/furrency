/* Run against dev or a served build. Two disposable profiles, local network only. */
import assert from 'node:assert/strict';
import { launchChrome, sleep } from './lib/cdp.mjs';
const app = process.argv[2] || 'http://127.0.0.1:5193/';
const browser = await launchChrome({ gpu:true });
const screenshots = process.env.NOOK_SHOTS;
let page;
try {
  for (const [width,height] of [[1340,830],[390,844],[320,568],[568,320]]) {
    const mobile = width < 800;
    const p = page = await browser.newPage({ isolated:true, width, height });
    await p.setViewport(width,height,{mobile,scale:1});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*']});
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`Object.defineProperty(navigator,'clipboard',{value:{writeText: async s=>window.lastCard=s}})`});
    const wait = sel => p.waitFor('!!document.querySelector('+JSON.stringify(sel)+')',{timeout:7500});
    const snap = async suffix => { if(screenshots) await p.screenshot(screenshots + '/nook-' + width + '-' + suffix + '.png'); };
    async function tap(sel) {
      await wait(sel);
      const [x,y,ready] = await p.eval(`const el=document.querySelector(${JSON.stringify(sel)}); el.scrollIntoView({block:"center",behavior:"instant"}); const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return [x,y,el.contains(document.elementFromPoint(x,y))]`);
      assert(ready,sel+' was covered');
      if(mobile) {
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await sleep(60);
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await p.click(x,y);
      await sleep(180);
    }
    const read = () => p.eval('JSON.parse(localStorage.getItem("furrency.nook.v1.guest"))');
    await p.goto(app+'#/');
    await wait('.gate-play'); await sleep(700);
    await tap('.gate-play');
    await wait('.pact-guest');await snap('pact');await tap('.pact-guest');
    await wait('.nk-pal');
    await sleep(800); await snap('start');
    await tap('[aria-label="Pet"]');
    assert.equal((await read()).hearts[8],1);
    await tap('[aria-label="Pals"]');
    await tap('.buddies button:nth-child(2)');
    assert.equal((await read()).companion,5);
    await tap('[aria-label="Decor"]');
    await tap('[aria-label="Place Fish bowl"]');
    assert.equal((await read()).items.length,5);
    await tap('[aria-label="Change size"]');
    assert.equal((await read()).items.at(-1).size,2);
    const initialX=(await read()).items.at(-1).x;
    await p.key('ArrowRight');
    await sleep(150);
    assert.equal((await read()).items.at(-1).x,initialX+2);
    await tap('[aria-label="Undo decor change"]');
    assert.equal((await read()).items.at(-1).x,initialX);
    await snap('decor');
    await tap('[aria-label="Hang out"]');
    await tap('[aria-label="Play catch"]');
    await sleep(1300);await snap('catch');
    await tap('.nk-catch');
    for (let i=1;i<5;i++) {
      await tap('[aria-label="Toss again"]');
      await sleep([0,1200,1040,1100,900][i]);
      await tap('[aria-label="Catch!"]');
    }
    assert.equal((await read()).firstToss.kin,5);
    assert((await read()).record>0);
    await snap('earned');
    await tap('a[href="#/book/toss"]');
    await wait('.book-page:not(:disabled)');await sleep(500);await snap('comic');
    assert((await p.eval('document.querySelector(".book-page").ariaLabel')).includes('First catch'));
    await tap('.book-nav a');
    await wait('.nk-pal');await tap('[aria-label="Open gift"]');
    await tap('.nk-festival a');
    await wait('.book-page:not(:disabled)');await sleep(400);await snap('gift');
    assert((await p.eval('document.querySelector(".book-page").ariaLabel')).includes('Tradition'));
    await tap('.book-nav a'); await wait('.nk-pal');
    await tap('[aria-label="Post"]');
    await tap('[aria-label="Copy invite link"]');
    const url=await p.eval('window.lastCard');
    assert(url.startsWith(app+'#/visit/'));
    const before=await read();
    await p.goto(url);await wait('[aria-label="Pin this visit"]');await sleep(400);
    await tap('[aria-label="Pet"]');
    assert.deepEqual(await read(),before);
    await tap('[aria-label="Pin this visit"]');
    await wait('[aria-label="Unpin"]');
    await snap('card');
    await p.reload(); await wait('[aria-label="Unpin"]');
    await p.goto(app+'#/nook'); await wait('.nk-pal');
    assert.equal((await read()).companion,5);
    await p.goto(app+'#/');await wait('.gate-play');await sleep(600);
    assert.equal(await p.eval('document.querySelector(".gate-play").textContent.trim()'),'Continue');
    await tap('.gate-play'); await wait('.nk-pal');
    assert.equal((await read()).pastimes,1);
    assert.equal(p.exceptions.length,0);
    assert(!p.console.find(c=>c.text.includes('[stage]')));
    await p.close();
    console.log('Nook passed at',width);
  }
} catch(e) {
  console.error(e.stack, page?.exceptions?.slice(-3), page?.console.filter(c=>c.level==='error' && !c.text.includes('BLOCKED')).slice(-2));
  process.exitCode=1;
} finally { await browser.close(); }
process.exit(process.exitCode ?? 0);
