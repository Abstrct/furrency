/* Run with node qa/offline.mjs dist. The localhost origin can be switched off
 * without changing the browser profile, or upgraded under an open client. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';

const dir = process.argv[2] || 'dist';
const worker = readFileSync(join(dir, 'sw.js'), 'utf8');
const files = JSON.parse(worker.match(/const files = (.*);/)[1]);
const paths = files.map(([path]) => path);
assert(paths.includes('index.html') && paths.includes('nook.webp') && paths.some(p => p.startsWith('assets/book-')));
assert(!paths.some(p => /(?:^sw\.js|\.map|\.json|relay|\/api\/)/.test(p)));
const mime = {'.js':'text/javascript','.css':'text/css','.html':'text/html','.webmanifest':'application/manifest+json',
  '.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const sub = '/nested/play/';
let connected = true, edition = 'initial', sentCookie = false, missingChunk = true;
const server = createServer((req, res) => {
  if (!connected) { res.destroy(); return; }
  const path = new URL(req.url, 'http://localhost').pathname;
  const route = path.slice(sub.length) || 'index.html';
  if (missingChunk && /^assets\/delivery-.*\.js$/.test(route)) {
    res.writeHead(404); res.end(); return;
  }
  res.setHeader('cache-control', 'no-store');
  if (!path.startsWith(sub) || req.method !== 'GET' || req.headers.authorization || req.url.includes('?probe')) {
    res.end('network only'); return;
  }
  if (!paths.includes(route) && route !== 'sw.js') { res.end('network only'); return; }
  if (req.headers.cookie && route !== 'sw.js' && req.headers['sec-fetch-dest'] === 'empty') sentCookie = true;
  res.setHeader('content-type', mime[extname(route)] || 'application/octet-stream');
  if (route === 'sw.js') {
    res.end(edition === 'initial' ? worker : worker.replace(/const edition = .*?;/, 'const edition = "' + edition + '";'));
  } else if (route === 'nook.webp' && edition === 'broken') res.end('bad response');
  else res.end(readFileSync(join(dir, route)));
});
const browser = await launchChrome();
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const root = 'http://127.0.0.1:' + server.address().port + sub;
const ctl = 'document.querySelector(".offline-control")';
const sw = 'navigator.serviceWorker';
const registration = '(await navigator.serviceWorker.getRegistration())';
const ready = ctl + '?.textContent.includes("OFFLINE READY")';
const wait = async expression => p.waitFor(expression, { timeout: 10000 });
const open = async () => {
  const page = await browser.newPage({width: 390, height: 844, mobile: true});
  await page.send('Network.setBlockedURLs', {urls: ['https://*','wss://*']});
  await page.send('Network.setCacheDisabled', {cacheDisabled:true});
  return page;
};
let p;
try {
  p = await open();
  // Simulate a deployment halfway through loading an uncached screen.
  await p.goto(root + '#/delivery');
  await wait('!!document.querySelector(".missing-chapter button")');
  missingChunk = false;
  await p.clickSel('.missing-chapter button');
  await wait('!!document.querySelector(".dl-menu button")');
  assert.equal(p.exceptions.length,0);
  await p.goto(root + '#/book');
  await wait(ctl + '?.hidden===false');
  await wait('document.querySelector(".book-page")?.disabled===false');
  await wait('!document.querySelector("#boot")');
  assert.equal(await p.eval(sw + '.getRegistration()'), undefined);
  await p.eval('document.cookie="offline_test=1"; await caches.open("unrelated");');
  await p.clickSel('.rail-more');
  await p.clickSel('.offline-control');
  await wait(ready);
  assert.equal(await p.eval(sw + '.controller'), null);
  assert.equal(sentCookie, false);
  const actual = await p.eval('const key=(await caches.keys()).find(k=>k.startsWith("furrency.static:"));return (await (await caches.open(key)).keys()).map(r=>r.url)');
  assert.deepEqual(actual.sort(), paths.map(n=>root+n).sort());
  // A hard reload explicitly bypasses service workers.
  await p.goto(root + 'index.html#/book');
  await wait(ready);
  assert.equal(await p.eval(registration + '.scope'),root);
  assert(await p.eval('!!navigator.serviceWorker.controller'));
  for (const [path, init] of [['api/player',{}],['__relay/login',{}],['index.html?probe',{}],
    ['index.html',{method:'POST',body:'test'}],['sun-pack.webp',{headers:{authorization:'test'}}]]) {
    assert.equal(await p.eval('(await fetch('+JSON.stringify(path)+','+JSON.stringify(init)+')).text()'),'network only');
  }
  // Full restart under the project subpath with HTTP cache off, including
  // routes never opened online. Canvas, illustrations and fonts all work.
  connected = false;
  await p.goto(root + '#/nook');
  await wait('!!document.querySelector(".nk-pal")');
  for (const [route,selector] of [
    ['chief','.ch-portrait'], ['stickers','.st-tile'], ['arcade','.ac-img3'],
    ['delivery','.dl-menu button'], ['flowers','.fl-menu button'], ['rush','.rush-menu button'],
    ['arcade/lunch','.ac-start'], ['arcade/mole','.ac-start'],
  ]) {
    await p.eval('location.hash='+JSON.stringify('#/'+route));
    await wait('document.querySelectorAll('+JSON.stringify(selector)+').length>0 && !document.querySelector(".wipe")');
    if (route==='arcade/lunch') {
      await p.eval('document.querySelector(".ac-start").click()');
      await wait('!document.querySelector(".ac-board").hidden');
    }
    if (route==='arcade/mole') {
      await p.eval('document.querySelector(".ac-start").click()');
      await wait('document.querySelectorAll(".ac-controls button").length===3');
      await p.key('ArrowDown');
      assert.equal(await p.eval('document.querySelectorAll(".ac-hud b")[1].textContent'),'1/36');
    }
  }
  await p.goto(root + 'index.html#/book/sample');
  await wait('document.querySelector(".book-page")?.disabled===false');
  await wait('!document.querySelector("#boot")');
  await p.clickSel('.book-page');
  await wait('document.querySelector("dialog[open] p")?.textContent.includes("Stand back")');
  await p.key('Escape');
  await p.key('ArrowRight');
  assert.equal(await p.eval('location.hash'),'#/book/poem');
  assert.equal(await p.eval('document.fonts.check("30px Comic")'),true);
  assert.equal(p.exceptions.length,0);

  // A broken download can't retire the current version. A valid update
  // waits for the last client, then activation sweeps the old cache only.
  connected = true;
  for (edition of ['broken','updated']) {
    await p.eval(registration + '.update()');
    await wait('!' + registration + '.installing');
    assert.equal(await p.eval('!!' + registration + '.waiting'),edition==='updated');
    const keys = await p.eval('caches.keys()');
    assert.equal(keys.length,edition==='updated' ? 3 : 2);
  }
  await p.close(); await sleep(250);
  p = await open();
  await p.goto(root + '#/book');
  await wait('(await caches.keys()).length===2');
  assert((await p.eval('caches.keys()')).some(k=>k.endsWith('|updated')));
  await wait(ctl + '?.textContent.includes("REMOVE")');
  await wait('!document.querySelector("#boot")');
  await p.clickSel('.rail-more'); await p.clickSel('.offline-control');
  await wait(ctl + '?.textContent.includes("SAVE GAME FILES")');
  assert.deepEqual(await p.eval('caches.keys()'),['unrelated']);
  assert.equal(await p.eval(sw + '.getRegistration()'), undefined);
  console.log('Offline play passed with',paths.length,'static files, no auto-install, subpath navigation, data bypass, offline pages, failed/valid updates and removal.');
} catch (error) {
  console.error(error, await p?.eval(ctl+'?.textContent').catch(()=>''),p?.exceptions,
    p?.console.filter(c=>c.level==='error' && !c.text.includes('BLOCKED')).slice(-3));
  process.exitCode = 1;
} finally {
  await browser.close();
  server.closeAllConnections(); server.close();
}
process.exit(process.exitCode ?? 0);
