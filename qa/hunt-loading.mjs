#!/usr/bin/env node
/* Offline browser regression for progressive scouting. Pass the URL of a
 * running development or preview server, including its base path. */
import assert from 'node:assert/strict';
import { launchChrome } from './lib/cdp.mjs';

const app = process.argv[2] || 'http://127.0.0.1:5193/';
assert(['127.0.0.1','localhost'].includes(new URL(app).hostname), 'Use a loopback server');
function simulatePages(offline) {
  window.WebSocket = class extends EventTarget { close() {} send() {} };
  window.scoutRequests = 0;
  if (offline) sessionStorage.setItem('offline','1');
  const first = { id: '1-41', name: 'Sunbeam', guildId: '0-1', planetId: '2-41' };
  const last = { id: '1-42', name: 'Bramble', guildId: '0-2', planetId: '2-42' };
  const request = window.fetch;
  const paused = new Promise((resolve) => { window.finishScouting = resolve; });
  window.fetch = async (url, options) => {
    const req = new Request(url, options);
    const { origin, pathname, searchParams } = new URL(req.url);
    if (req.method !== 'GET') throw new Error('Read-only fixture');
    if (pathname.endsWith('/player') && searchParams.has('pagination.limit')) {
      window.scoutRequests++;
      if (sessionStorage.getItem('offline')) throw new Error('offline');
      if (searchParams.get('pagination.key')) {
        await paused;
        return Response.json({ Player: [last] });
      }
      return Response.json({ Player: [first], pagination: { next_key: 'next' } });
    }
    if (pathname.endsWith('/grid')) {
      if (sessionStorage.getItem('offline')) throw new Error('offline');
      await paused;
      return Response.json({ gridRecords: [{ attributeId: '0-1-42', value: '7' }] });
    }
    if (origin !== location.origin || pathname.includes('/__relay/')) throw new Error('offline');
    return request(req);
  };
}

const browser = await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
]});
async function phone(width, height, offline = false, start = '#/hunt') {
  const p = await browser.newPage({ isolated: true, width, height });
  await p.setViewport(width, height, { mobile: width < 800, scale: width < 800 ? 2 : 1 });
  await p.send('Network.setBlockedURLs', { urls: ['https://*', 'wss://*', '*/__relay/*'] });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${simulatePages.toString()})(${offline});` });
  await p.goto(app + start);
  return p;
}
try {
  const p = await phone(390, 844);
  const count = 'document.querySelector(".hunt-count")';
  const list = 'document.querySelector(".hunt-list")';
  const savedCount = `new Promise((resolve, reject) => {
    const req = indexedDB.open('furrency-cache');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const read = db.transaction('kv').objectStore('kv').index('ns').getAll('roster');
      read.onsuccess = () => { db.close(); resolve(read.result.find(r => r.k.endsWith('hunt-roster'))?.v.chiefs.length || 0); };
      read.onerror = () => reject(read.error);
    };
  })`;
  await p.waitFor(`${count}?.textContent === "1+ DENS"`, { timeout: 6000 });
  assert.match(await p.eval(list + '.innerText'), /SUNBEAM/);
  assert.equal(await p.eval(count + '.getAttribute("aria-busy")'), 'true');
  assert.equal(await p.eval(savedCount), 0);
  // A player can search before all pages arrive. The search must survive the refresh.
  await p.eval('const q=document.querySelector(".hunt-search input"); q.value="bramb"; q.dispatchEvent(new Event("input")); return true');
  assert.match(await p.eval(list + '.innerText'), /Following the scent/i);
  await p.eval('window.finishScouting()');
  await p.waitFor(`${count}.textContent === "1 DEN"`, { timeout: 4000 });
  assert.match(await p.eval(list + '.innerText'), /BRAMBLE[\s\S]*7/);
  assert.equal(await p.eval(count + '.getAttribute("aria-busy")'), 'false');
  await p.eval('const q=document.querySelector(".hunt-search input"); q.value=""; q.dispatchEvent(new Event("input")); return true');
  assert.equal(await p.eval(count + '.textContent'), '2 DENS');
  // Wait for the actual IndexedDB commit. A slow disk may finish after the
  // roster has stopped blocking the UI, and a reload aborts open writes.
  await p.waitFor(`(${savedCount}).then(n=>n===2)`, { timeout: 6000 });
  await p.eval('sessionStorage.setItem("offline","1")');
  await p.reload();
  await p.waitFor(`${count}?.textContent === "2 DENS"`, { timeout: 6000 }).catch(async (e) => {
    console.error(await p.eval('document.querySelector(".hunt-game")?.innerText'), p.exceptions);
    throw e;
  });
  assert.match(await p.eval('document.querySelector(".hunt-source").textContent'), /SAVED/);
  assert.equal(await p.eval(savedCount), 2);
  assert.equal(p.exceptions.length, 0);
  await p.close();
  console.log('hunt: first page, search, late shard values and complete offline cache passed');

  // Separate front-end latency from roster arrival. The second page and all
  // shard counts are held until after the first rival is already selectable.
  for(const [width,height] of [[320,568],[568,320],[390,844],[768,1024],[1340,830]]) {
    const page=await phone(width,height,false,'#/practice');
    await page.waitFor('!document.querySelector("#boot") && !!document.querySelector(".drill-links a")');
    await page.eval('document.fonts.ready.then(()=>true)');
    if(width===390)await page.send('Emulation.setCPUThrottlingRate',{rate:4});
    const ms=await page.eval(`
      const start=performance.now();
      document.querySelector('.drill-links [href="#/hunt"]').click();
      return new Promise((resolve,reject)=>{
        const view=()=>{
          if(performance.now()-start>11000){reject(Error('First row stalled'));return;}
          if(document.querySelector('.hunt-scout:not(:disabled)') && document.querySelector('.hunt-list .prey')){
            requestAnimationFrame(()=>resolve(Math.round(performance.now()-start)));return;
          }
          requestAnimationFrame(view);
        };
        view();
      });
    `);
    await page.waitFor('!document.querySelector(".wipe")');
    await page.clickSel('.hunt-scout');
    await page.waitFor('location.hash==="#/hunt/1-41" && document.querySelector(".hunt-report .hunt-rehearse")');
    await page.eval('window.finishScouting()');
    await page.waitFor('document.querySelector(".hunt-count").textContent==="2 DENS"');
    assert.equal(await page.eval('location.hash'),'#/hunt/1-41');
    await page.clickSel('.hunt-report .hunt-rehearse');
    await page.waitFor('document.querySelector(".drill-links [href*=hunt]")');
    assert.equal(await page.eval('location.hash'),'#/practice/1-41');
    assert.equal(page.exceptions.length,0);
    assert(!page.requests.some(r=>r.method==='POST'));
    await page.close();
    console.log(width+'×'+height, width===390?'4× CPU':'1× CPU', 'Practice to first visible rival '+ms+' ms, held second page, retained guest selection passed');
  }

  // An uncached guest can retry or head into solo practice even on a short chart.
  for (const [width, height] of [[320,568],[568,320]]) {
    const page = await phone(width,height,true);
    await page.waitFor('document.querySelector(".hunt-signal button") && !document.querySelector("#boot")');
    await page.eval('document.fonts.ready.then(()=>true)');
    const requests = await page.eval('window.scoutRequests');
    for (const selector of ['.hunt-signal button','.hunt-signal .hunt-rehearse']) {
      const [x,y,reachable] = await page.eval(`
        const el=document.querySelector(${JSON.stringify(selector)});
        const b=el.getBoundingClientRect(), m=el.closest('.hunt-map').getBoundingClientRect();
        const x=b.left+b.width/2, y=b.top+b.height/2;
        return [x,y,b.top>=m.top && b.bottom<=m.bottom && b.left>=m.left && b.right<=m.right &&
          b.height>=40 && el.contains(document.elementFromPoint(x,y))];
      `);
      assert(reachable, selector+' clipped at '+width+'×'+height);
      await page.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
      await page.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      if (selector.endsWith('button')) await page.waitFor('window.scoutRequests > ' + requests);
    }
    await page.waitFor('document.querySelector("body[data-route=practice] .drill-act")');
    assert.equal(page.exceptions.length,0);
    assert(!page.requests.some(r=>r.method==='POST'));
    await page.close();
    console.log(width+'×'+height, '· Hunt outage retry and tap into raid practice passed');
  }
} finally { await browser.close(); }
process.exit(0);
