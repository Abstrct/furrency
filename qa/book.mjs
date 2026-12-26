/* Run against the local dev server. Only a synthetic player is present.
 * Once the reader has loaded, Chrome goes offline for every action. */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';

const root = process.argv[2] || 'http://127.0.0.1:5193/';
assert(['localhost', '127.0.0.1'].includes(new URL(root).hostname), 'Use a loopback dev server');
const shots = process.env.BOOK_SHOTS;
const temp = await mkdtemp(join(tmpdir(), 'furrency-comics-'));
const browser = await launchChrome();
let p;
const wait = expr => p.waitFor(expr, { timeout: 8500, every: 60 });
const selector = s => 'document.querySelector(' + JSON.stringify(s) + ')';
const snap = async name => { if (shots) await p.screenshot(join(shots, name + '.png')); };
const ready = () => wait('document.querySelector(".book-page")?.disabled===false');
async function setup(blocked) {
  p = await browser.newPage({ isolated: true, width: 1440, height: 900 });
  await p.send('Network.setBlockedURLs', { urls: ['https://*','wss://*','*/__relay/*', ...(blocked ? ['*/keepsakes.webp', '*.woff2*'] : [])] });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.WebSocket=class extends EventTarget { send() {} close() {} };
    const home={title:3,light:1,rug:2,companion:8,items:[],ribbons:Array.from({length:15},(_,i)=>i+1)};
    localStorage.setItem('furrency.nook.v1.guest',JSON.stringify(home));
    localStorage.setItem('furrency.nook.v1.1-999991',JSON.stringify(home));
    const raids=Array.from({length:5000},(_,i)=>({kind:'raid',height:4821000+i,seized:i%7,kin:i%13+1}));
    localStorage.setItem('furrency.book.v1.1-999991',JSON.stringify(raids));
    Object.defineProperty(navigator, 'canShare', {value:()=>true});
    Object.defineProperty(navigator, 'share', {value:async({files})=>{window.shared=files[0].name;}});
  ` });
  await p.goto(root + '#/book/favor-8');
  await ready();
  await wait('!document.querySelector("#boot")');
  await sleep(500);
  assert((await p.eval('document.querySelector(".book-page").ariaLabel')).includes('Green thumb'));
}
async function offline() {
  await p.send('Network.emulateNetworkConditions', { offline:true, latency:0, downloadThroughput:0, uploadThroughput:0 });
}
async function tap(s) {
  const [x,y,hit] = await p.eval('const el=' + selector(s) + '; const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return [x,y,el.contains(document.elementFromPoint(x,y))]');
  assert(hit, s + ' is covered or outside the screen');
  if (p.viewport.mobile) {
    await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
    await sleep(55);
    await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  } else await p.click(x, y);
  await sleep(140);
}
async function fits(s) {
  const ok = await p.eval(`const el = ${selector(s)}; const a=el.getBoundingClientRect(), b=(el.closest('dialog')||document.querySelector('.book-reader')).getBoundingClientRect();
    return a.width>0 && a.height>0 && a.top>=b.top-1 && a.left>=b.left-1 && a.right<=b.right+1 && a.bottom<=b.bottom+1 || [a.toJSON(),b.toJSON()];`);
  assert.equal(ok, true, s + ' out of bounds ' + JSON.stringify(ok));
}
async function issue(input) {
  await p.eval("document.querySelector('.book-search').focus(); document.querySelector('.book-search').select()");
  await p.send('Input.insertText', { text:input });
}
async function swipeLeft(s) {
  const [x,y] = await p.eval('const r=' + selector(s) + '.getBoundingClientRect(); return [r.left+r.width*.7,r.top+r.height/2]');
  for (const dx of [0, 18, 46, 74]) {
    await p.send('Input.dispatchTouchEvent', {type:dx?'touchMove':'touchStart', touchPoints:[{x:x-dx,y,id:1}]});
    await sleep(32);
  }
  await p.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
}
try {
  await setup(false);
  const { browserContextIds: [browserContextId] } = await browser.send('Target.getBrowserContexts');
  await browser.send('Browser.setDownloadBehavior', { behavior:'allow', browserContextId, downloadPath:temp });
  await snap('boar');
  await p.eval(`
    const source=performance.getEntriesByType('resource').map(r=>r.name).find(x=>x.includes('/src/wallet/wallet.ts'));
    const {wallet}=await import(source);
    Object.defineProperty(wallet,'active',{get:()=>({playerId:'1-999991'})});
    location.hash='#/book/raid-4821210';
  `);
  await ready();
  await wait('document.querySelector(".book-counter")?.textContent.endsWith("/ 5018")');
  await offline();
  for (const [w,h] of [[1440,900],[320,568],[390,844],[568,320],[844,390],[1024,768]]) {
    await p.setViewport(w,h,{ mobile:w<900 });
    await sleep(220);
    await snap('page-'+w);
    for (const s of ['.book-page','.book-actions button','.book-actions .pink']) await fits(s);
    await tap('.book-actions .cyan');
    await wait('document.querySelector(".book-zoom").open');
    if (w === 320 || w === 568) await swipeLeft('.book-zoom canvas');
    else await p.key('ArrowRight');
    await wait('document.querySelector(".book-zoom-top b").textContent.includes("2 / 4")');
    await fits('.book-zoom canvas'); await fits('.book-zoom-step');
    await snap('panel-'+w);
    await tap('[aria-label="Close reader"]');
    if (await p.eval('!!document.querySelector(".book-open").offsetWidth')) await tap('.book-open');
    await tap('.book-tabs button[data-section="pals"]');
    await tap('.book-tabs button[data-section="raids"]');
    const rows = await p.eval('document.querySelectorAll(".book-spine").length');
    assert.equal(rows,12);
    await fits('.book-search');
    await fits('.book-pager');
    await snap('shelf-'+w);
    await tap('[aria-label="Next 12 comics"]');
    assert.equal(await p.eval('document.querySelector(".book-pager span").innerText'), '13–24');
    await issue('Beat #4,822,345');
    await wait('document.querySelectorAll(".book-spine").length===1');
    const hash = await p.eval('location.hash');
    await p.key('ArrowLeft');
    assert.equal(await p.eval('location.hash'), hash);
    await p.key('Enter');
    await wait('location.hash==="#/book/raid-4822345"');
    await wait('document.querySelector(".book-actions .pink")?.disabled===false');
    await tap('.book-actions .pink');
    assert.equal(await p.eval('window.shared'), 'furrency-raid-4822345.png');
    if (await p.eval('!!document.querySelector(".book-open").offsetWidth')) await tap('.book-open');
    await tap('.book-tabs button[data-section="pals"]');
    await issue('Boulder Boar');
    await tap('.book-spine');
    await wait('location.hash==="#/book/favor-8"');
    await wait('document.querySelector(".book-actions .pink")?.disabled===false');
    console.log(w + '×' + h + ' passed');
  }
  // Two immediate turns can finish encoding in either order.
  await p.eval('const [back,next] = document.querySelectorAll(".book-actions .book-arrow"); next.click(); back.click()');
  await wait('document.querySelector(".book-actions .pink")?.disabled===false');
  await tap('.book-actions .pink');
  assert.equal(await p.eval('window.shared'), 'furrency-favor-8.png');
  await tap('[aria-label="Save PNG"]');
  let file;
  for (let i=0;i<40&&!file;i++) {
    try { file=await readFile(join(temp,'furrency-favor-8.png')); } catch { await sleep(100); }
  }
  assert(file, 'PNG did not download');
  assert.equal(file.readUInt32BE(16),1350);
  assert.equal(file.readUInt32BE(20),1728);
  assert.deepEqual(p.exceptions, []);
  console.log('Downloaded offline PNG',file.length,'bytes');
  await setup(true);
  await offline();
  await snap('fallback');
  await tap('.book-page');
  await wait('document.querySelector(".book-zoom p").textContent.includes("How many bees")');
  await p.key('Escape');
  await p.key('ArrowRight');
  assert.equal(await p.eval('location.hash'),'#/book/favor-7');
  assert.deepEqual(p.exceptions, []);
  console.log('Missing sprites and fonts, offline reading and navigation passed');
} catch (e) {
  console.error(e, p?.exceptions);
  if (p) await snap('failure');
  process.exitCode = 1;
} finally {
  await browser.close();
  await rm(temp, { recursive:true, force:true });
}
process.exit(process.exitCode ?? 0);
