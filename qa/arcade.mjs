// node --import tsx qa/arcade.mjs [base-url]. Disposable profiles. Blocks all remote services.
import assert from 'node:assert/strict';
import { Cavern } from '../src/game/arcade.ts';
import { launchChrome, sleep } from './lib/cdp.mjs';
const app = process.argv[2] || 'http://127.0.0.1:5193/';
// DevTools URL blocking alone may still allow WebSocket handshakes.
const browser=await launchChrome({gpu:true,extraArgs:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost','--disable-background-networking']});
let page;
try {
  for(const [width,height] of [[1360,850],[390,844],[568,320],[320,568]]) {
    const mobile=width<800;
    const p=page=await browser.newPage({isolated:true,width,height});
    await p.setViewport(width,height,{mobile,scale:1});
    if(width===320)await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*']});
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:'Object.defineProperty(navigator,"clipboard",{value:{writeText:async s=>window.challenge=s}})'});
    const wait=sel=>p.waitFor('!!document.querySelector('+JSON.stringify(sel)+')',{timeout:5500});
    const snap=async suffix=>{ if(process.env.ARCADE_SHOTS)await p.screenshot(process.env.ARCADE_SHOTS+'/arcade-'+width+'-'+suffix+'.png'); };
    async function tap(sel,delay=110) {
      await wait(sel);
      const [x,y,ready]=await p.eval(`const el=document.querySelector(${JSON.stringify(sel)}); el.scrollIntoView({block:"center",behavior:"instant"}); const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;return [x,y,el.contains(document.elementFromPoint(x,y))]`);
      assert(ready,sel+' covered at '+width);
      if(mobile) {
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await sleep(22);
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await p.click(x,y);
      await sleep(delay);
    }
    await p.goto(app+'#/');
    await wait('.gate-play');await sleep(700);await snap('title');
    await tap('.gate-rush',520);
    await wait('.ac-grid');await sleep(350);await snap('posters');
    await tap('.ac-img3',490);
    await snap('intro');await tap('.ac-start',300);
    await snap('dig');
    await tap('.ac-hud button');
    assert.equal(await p.eval('document.querySelector(".ac-card h1").innerText'),'Paused');
    await tap('.ac-start');
    const g=new Cavern();
    while(!g.ended) {
      const pos=g.depth%4===3?g.rows[g.depth].findIndex((b,i)=>b==='air'&&i>=2&&i<=4):3;
      const delta=pos-g.position;
      if(mobile)await tap('.ac-controls button:nth-child('+(delta+2)+')',28);
      else await p.key(['ArrowLeft','ArrowDown','ArrowRight'][delta+1]);
      assert(g.step(delta));
    }
    await wait('.ac-share'); await snap('finish');
    const haul=g.breakdown();
    assert.deepEqual(await p.eval('Array.from(document.querySelectorAll(".ac-split strong"),el=>Number(el.textContent))'),[haul.loot,haul.bottom,haul.reserve]);
    await tap('.ac-haul summary');
    assert.equal(await p.eval('document.querySelectorAll(".ac-haul li").length'),haul.items.length);
    await snap('haul');await tap('.ac-haul summary');
    await tap('.ac-share');
    const url=await p.eval('window.challenge');
    assert.equal(url,app+'#/arcade/mole.'+g.seed+'.'+g.path);
    await tap('.ac-info a[href^="#/nook/post."]',490);
    await tap('[aria-label="Copy invite link"]');
    const card=await p.eval('window.challenge');
    assert(card.startsWith(app+'#/visit/')&&card.endsWith('~mole.'+g.seed+'.'+g.path));
    await p.goto(card);
    await wait('.nk-letter a[href^="#/arcade/mole."]');await sleep(420);
    await tap('[aria-label="Pin this visit"]');
    await tap('[aria-label="Post"]');await wait('.nk-races a');
    assert.equal(await p.eval('document.querySelectorAll(".nk-races a").length'),2);
    await snap('scores');
    await tap('.nk-races a[href^="#/arcade/mole."]:not([href$=".me"])',500);
    assert.equal(await p.eval('location.href'),url);
    await p.goto(url);await sleep(1200);await wait('.ac-info b');
    assert((await p.eval('document.querySelector(".ac-info b").innerText')).includes(g.points+' points'));
    await tap('.ac-study');await wait('.ac-route[open]');await snap('route');
    assert.equal(await p.eval('document.querySelectorAll(".ac-stamps button").length'),36);
    await tap('.ac-stamps button:first-child');
    if(mobile)await tap('.ac-stamps button:last-child');
    else await p.key('End');
    assert.equal(await p.eval('document.querySelector(".ac-strip .chosen").matches(":nth-child('+(g.position+1)+')")'),true);
    assert.match(await p.eval('document.querySelector(".ac-where").innerText'),/Layer 36 .*bonus/s);
    await snap('last');
    await p.key('Escape');await wait('.ac-route:not([open])');
    assert.equal(await p.eval('location.href'),url);
    await tap('.ac-study');await tap('.ac-race',360);await snap('challenge');
    const low = new Cavern(g.seed);
    while(!low.ended) {
      const cost=['stone','clay','gold','ruby','fossil','air'];
      const next=[-1,0,1].map(dx=>low.preview(dx)).filter(Boolean).sort((a,b)=>cost.indexOf(a.kind)-cost.indexOf(b.kind))[0];
      const selector='.ac-controls button:nth-child('+(next.delta+2)+')';
      const label=await p.eval('document.querySelector("'+selector+'").innerText');
      assert(label.toLowerCase().includes(next.endsRun?'ends run':next.air+' air left'));
      if(next.endsRun)await snap('warning');
      await tap(selector,30);
      assert(low.step(next.delta));
    }
    assert(low.points<g.points);
    await tap('.ac-info a[href="#/arcade/mole"]',450);
    await tap('.ac-info a[href="#/arcade/mole.last"]',450);
    await tap('.ac-share');
    assert.equal(await p.eval('window.challenge'),app+'#/arcade/mole.'+low.seed+'.'+low.path);
    assert.equal(await p.eval('localStorage.getItem("furrency.daily.mole.v1")'),'mole.'+g.seed+'.'+g.path);
    await snap('recent');await tap('.ac-back',450);
    await tap('.ac-img2',450);await tap('.ac-start',360);await snap('stack');
    await tap('.ac-controls button',360);
    const status=await p.eval('Array.from(document.querySelectorAll(".ac-hud b"),b=>b.textContent)');
    assert(status[1]==='2/12'||status[2]==='2',status.join(','));
    assert.match(await p.eval('document.querySelector(".ac-hint").innerText'),/Early|Late|Perfect!/);
    await snap('timing');
    await p.key('Escape'); await wait('.ac-card:not([hidden])');await tap('.ac-back',440);
    assert.equal(p.exceptions.length,0);
    assert.equal(p.console.filter(c=>c.text.includes('[stage]')).length,0);
    await p.close();
    console.log('Passed arcade at '+width+'×'+height);
  }
} catch(e) {
  console.error(e.stack,page?.exceptions.slice(-2),page?.console.filter(c=>c.text.includes('[stage]')).slice(-2));
  await page?.screenshot('/private/tmp/arcade-error.png').catch(()=>{});
  process.exitCode=1;
} finally {await browser.close();}
process.exit(process.exitCode??0);
