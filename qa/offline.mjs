/* Run with node qa/offline.mjs dist [second-build]. A second production build
 * exercises a real shell/chunk upgrade. With one, change only the worker version.
 * The localhost origin can be switched off without changing the profile. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';

function build(dir) {
  const worker = readFileSync(join(dir, 'sw.js'), 'utf8');
  const id = JSON.parse(worker.match(/const edition = (.*);/)[1]);
  const paths = JSON.parse(worker.match(/const files = (.*);/)[1]).map(([path]) => path);
  for (const file of ['index.html','nook.webp','arcade.webp','keepsakes.webp']) assert(paths.includes(file),file+' missing');
  for (const name of ['book','practice','chief','stickers','arcade','flowers','delivery','rush','nook','lantern','pairs']) {
    assert(paths.some(p=>p.startsWith('assets/'+name+'-')&&p.endsWith('.js')),name+' missing');
  }
  assert(!paths.some(p => /(?:^sw\.js|\.map|\.json|relay|\/api\/)/.test(p)));
  return {dir,worker,id,paths};
}
const initial = build(process.argv[2] || 'dist');
const updated = process.argv[3] ? build(process.argv[3]) : {...initial,id:'updated'};
assert.notEqual(initial.id,updated.id,'Supply two distinct production builds');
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
  const site = edition === 'updated' ? updated : initial;
  if (!site.paths.includes(route) && route !== 'sw.js') { res.end('network only'); return; }
  if (req.headers.cookie && route !== 'sw.js' && req.headers['sec-fetch-dest'] === 'empty') sentCookie = true;
  res.setHeader('content-type', mime[extname(route)] || 'application/octet-stream');
  if (route === 'sw.js') {
    const id = edition === 'broken' ? edition : site.id;
    res.end(site.worker.replace(/const edition = .*?;/,'const edition = '+JSON.stringify(id)+';'));
  } else if (route === 'nook.webp' && edition === 'broken') res.end('bad response');
  else res.end(readFileSync(join(site.dir, route)));
});
// Keep the software run on the CPU for Canvas 2D. Emulating GPU drawing
// with software GL can spend seconds compiling shaders on a cold profile.
const gpu=process.env.OFFLINE_GPU==='1';
const browser = await launchChrome({gpu,extraArgs:[
  ...(gpu?[]:['--disable-accelerated-2d-canvas']),
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  '--disable-background-networking',
]});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const root = 'http://127.0.0.1:' + server.address().port + sub;
const prefix = 'furrency.static:'+root+'|';
const untouched = ['unrelated', 'furrency.static:'+new URL('../another/',root).href+'|sibling'];
const ctl = 'document.querySelector(".offline-control")';
const sw = 'navigator.serviceWorker';
const registration = '(await navigator.serviceWorker.getRegistration())';
const ready = ctl + '?.textContent.includes("OFFLINE READY")';
const wait = async expression => p.waitFor(expression, { timeout: 10000 });
const open = async (width=390,height=844) => {
  const page = await browser.newPage({width,height});
  await page.setViewport(width,height,{mobile:width<900});
  await page.send('Network.setBlockedURLs', {urls: ['https://*','wss://*']});
  await page.send('Network.setCacheDisabled', {cacheDisabled:true});
  return page;
};
const find = s => 'document.querySelector('+JSON.stringify(s)+')';
const screen = s => wait('!!'+find(s)+'&&!document.querySelector(".wipe,#boot")');
const shot = async name => {
  if (process.env.OFFLINE_SHOTS) await p.screenshot(join(process.env.OFFLINE_SHOTS, name+'.png'));
};
async function tap(selector) {
  await screen(selector);
  const [x,y,clear] = await p.eval('const item='+find(selector)+';item.scrollIntoView({block:"center",behavior:"instant"});'+
    'const r=item.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return [x,y,item.contains(document.elementFromPoint(x,y))]');
  assert(clear, selector+' unreachable at '+p.viewport.width);
  if (p.viewport.mobile) {
    await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
    await sleep(35);
    await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  } else await p.click(x,y);
  await sleep(80);
}
async function expectedCache(site) {
  const key = JSON.stringify(prefix+site.id);
  assert(await p.eval('caches.has('+key+')'));
  const actual = await p.eval('return (await (await caches.open('+key+')).keys()).map(r=>r.url)');
  assert.deepEqual(actual.sort(),site.paths.map(n=>root+n).sort());
}
const keepsakes = async () => {
  assert.deepEqual(await p.eval('JSON.parse(localStorage.getItem("furrency.nook.v1.guest")).ribbons'),[8]);
  assert.deepEqual(await p.eval('JSON.parse(localStorage.getItem("furrency.chief.v1.guest.locks"))'),['species']);
  assert.equal(await p.eval('localStorage.getItem("furrency.daily.mole.v1.latest")'),'mole.1.DDDDDDDDD');
};
async function healthy() {
  assert.deepEqual(p.exceptions,[]);
  assert(!p.console.some(entry=>entry.text.includes('[stage]')));
  assert.notEqual(await p.eval('document.querySelector(".top .live span")?.textContent'),'LIVE');
}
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
  await p.eval('document.cookie="offline_test=1";for(const name of '+JSON.stringify(untouched)+') await caches.open(name);');
  await tap('.rail-more');
  edition = 'broken';
  await tap('.offline-control');
  await wait(ctl+'.textContent.includes("RETRY")');
  await wait('!'+registration);
  assert.deepEqual(await p.eval('caches.keys()'),untouched);
  await shot('retry');
  edition = 'initial';
  await tap('.offline-control');
  await wait(ready);
  assert.equal(await p.eval(sw + '.controller'), null);
  assert.match(await p.eval(ctl+'.textContent'),/REOPEN/);
  assert.equal(sentCookie, false);
  await expectedCache(initial);
  await shot('saved');
  // A hard reload explicitly bypasses service workers.
  await p.goto(root + 'index.html#/book');
  await wait(ready);
  assert.doesNotMatch(await p.eval(ctl+'.textContent'),/REOPEN/);
  assert.equal(await p.eval(registration + '.scope'),root);
  assert(await p.eval('!!navigator.serviceWorker.controller'));
  for (const [path, init] of [['api/player',{}],['__relay/login',{}],['index.html?probe',{}],
    ['index.html',{method:'POST',body:'test'}],['sun-pack.webp',{headers:{authorization:'test'}}]]) {
    assert.equal(await p.eval('(await fetch('+JSON.stringify(path)+','+JSON.stringify(init)+')).text()'),'network only');
  }
  // Close the last page and reopen the site with its entire origin offline.
  // No HTTP cache or previously loaded application modules can mask a missing file.
  connected = false;
  await healthy();
  await p.close();
  p = await open(320,568);
  await p.goto(root + '#/nook');
  await wait(ready);
  await tap('.nk-favor');
  await tap('[aria-label="Offer Daisies"]');
  await tap('a[href="#/book/favor-8"]');
  await screen('.book-page:not(:disabled)');
  assert.match(await p.eval('document.querySelector(".book-page").ariaLabel'),/Green thumb/);
  await shot('friendship');
  await tap('.book-nav a');
  await tap('[aria-label="Save a photo"]');
  await tap('.nk-frames button:nth-child(3)');
  assert.equal(await p.eval('document.querySelector(".nk-proof canvas").width'),1596);
  await tap('[aria-label="Close preview"]');
  await tap('[aria-label="Post"]');
  await tap('[aria-label="Preview"]');
  await screen('.nk-proof[open] .nk-preview');
  await tap('[aria-label="Close preview"]');
  await tap('[aria-label="Hang out"]');
  await tap('.nk-night');
  await screen('.ln-stop');
  await tap('.ln-quiet');
  await tap('.ln-seals button[aria-label="Envelope"]');
  await screen('.ln-stop[data-stop="delivery"].lit');
  for (const [route,selector] of [
    ['delivery/lantern','.err-note.complete'], ['flowers/lantern','.err-board .fl-menu button'],
    ['rush/lantern','.err-board .rush-menu button'], ['arcade/lantern-lunch','.err-board .ac-start'],
    ['arcade/lantern-mole','.err-board .ac-start'],
    ['practice','.drill-act'], ['glyphs','.fg-term'], ['kin','.fg-card'],
    ['chief','.ch-portrait'], ['stickers','.st-tile'], ['arcade','.ac-img3'],
    ['delivery','.dl-menu button'], ['flowers','.fl-menu button'], ['rush','.rush-menu button'],
    ['arcade/lunch','.ac-start'], ['arcade/mole.1.DDDDDDDDD','.ac-study'],
  ]) {
    await p.eval('location.hash='+JSON.stringify('#/'+route));
    await screen(selector);
    if (route.includes('lantern')) await screen('.err-link[href^="#/lantern/"]');
    if (route==='practice') {
      await tap('.drill-act');
      await tap('.drill-undo:not(:disabled)');
      assert.equal(await p.eval('document.querySelector(".drill-undo").disabled'),true);
    }
    if (route==='chief') {
      await tap('.ch-locks');
      await tap('.ch-lock-grid button:nth-child(2)');
      await tap('.ch-lock-row .ch-random');
      assert.equal(await p.eval('JSON.parse(localStorage.getItem("furrency.chief.v1.guest")).species'),'Red panda');
    }
    if (route==='stickers') {
      await tap('.st-tile:nth-child(3)');
      assert.match(await p.eval('document.querySelector(".st-photo canvas").ariaLabel'),/Wink/);
    }
    if (route==='delivery') {
      await tap(selector);
      await tap('.dl-hud:not([hidden]) button');
      await screen('.dl-menu:not([hidden])');
    }
    if (route==='flowers') {
      await tap('.fl-buttons .cyan');
      await screen('.fl-cell');
      assert.equal(await p.eval('document.querySelectorAll(".fl-cell").length'),9);
    }
    if (route==='rush') {
      await tap(selector);
      await screen('.rush-chain:not([hidden])');
      await p.key('ArrowRight');
    }
    if (route==='arcade/lunch') {
      await tap(selector);
      await tap('.ac-controls button');
      await wait('/Early|Late|Perfect!/.test(document.querySelector(".ac-hint").innerText)');
    }
    if (route.startsWith('arcade/mole.')) {
      await tap(selector);
      await tap('.ac-stamps button:last-child');
      assert.match(await p.eval('document.querySelector(".ac-where").textContent'),/Layer 9/);
      await tap('.ac-race');
      await p.key('ArrowDown');
      assert.equal(await p.eval('document.querySelectorAll(".ac-hud b")[1].textContent'),'1/36');
      for(let i=1;i<9;i++) await p.key('ArrowDown');
      await screen('.ac-share');
      assert.equal(await p.eval('document.querySelector(".ac-split strong").textContent'),'130');
    }
  }
  await keepsakes();
  // Exchange a photo link entirely offline. The clipboard stays in this page.
  await p.eval('location.hash="#/nook/post"');
  await tap('.nk-sample');
  await tap('.pp-poses button:nth-child(3)');
  await tap('.pp-share');
  await p.eval('Object.defineProperty(navigator,"clipboard",{value:{writeText:async value=>{window.invite=value;}}})');
  await tap('.pp-copy');
  const invitation=await p.eval('window.invite');
  assert(invitation.startsWith(root+'#/pairs/p1.'));
  await healthy();
  await p.close();
  p=await open(390,844);
  await p.goto(invitation);
  await wait(ready);
  await screen('.pp-poses button:nth-child(3)[aria-pressed="true"]');
  await tap('.pp-picture');
  await screen('.pp-proof canvas');
  assert.equal(await p.eval('document.querySelector(".pp-proof canvas").width'),2400);
  if (initial.paths.some(path=>path.startsWith('assets/png.worker-'))) {
    // Intercept only the download. A native fallback would mask a missing
    // worker asset after this cold start on a nested, disconnected site.
    await p.eval(`
      HTMLCanvasElement.prototype.toBlob=()=>{throw Error('No cached worker')};
      HTMLAnchorElement.prototype.click=async function(){
        const file=await fetch(this.href).then(r=>r.blob());
        const image=await createImageBitmap(file);
        window.printed=[this.download,file.type,image.width,image.height];
        image.close();
      };`);
    await tap('.pp-print');
    await wait('!!window.printed');
    assert.deepEqual(await p.eval('window.printed'),['Furrency-Double-Take.png','image/png',2400,1600]);
  }
  await p.key('Escape');
  await healthy();
  if (initial.paths.some(path=>/^assets\/cup-[^-]+\.js$/.test(path))) {
    // Open a friend's final in a fresh tab without even a warm module cache.
    await p.close();
    p=await open(568,320);
    await p.goto(root+'#/cup/C1612121227');
    await wait(ready);
    const shelf='localStorage.getItem("furrency.cup.v1.guest")';
    assert.equal(await p.eval(shelf),null);
    await tap('.mc-watch'); await tap('.mc-forward');
    await screen('.mc-review input');
    assert.equal(await p.eval('document.querySelector(".mc-review input").value'),'1');
    assert.equal(await p.eval(shelf),null);
    await tap('.mc-try');
    await tap('.mc-act');
    await wait('JSON.parse('+shelf+')?.resume?.moves==="1"');
    await healthy();
    console.log('Offline Moonberry Cup challenge, free replay and first strike passed.');
  }
  if (initial.paths.some(path=>/^assets\/rehearsal-.*\.js$/.test(path))) {
    await p.close();
    p=await open(390,844);
    await p.goto(root+'#/rehearsal');
    await wait(ready);
    await tap('.rehearsal [data-key="mole"]');
    await screen('.rehearsal[data-step="dig1"] [data-key="dig"]');
    await healthy();
    console.log('Cold offline Dig & Forge rehearsal and first choice passed.');
  }
  if (initial.paths.some(path=>/^assets\/ferry-.*\.js$/.test(path))) {
    await p.close();
    p=await open(390,844);
    await p.goto(root+'#/ferry');
    await wait(ready);
    await tap('.cf-port[data-port="cup"]');
    await tap('.cf-main');
    await screen('.mc-lobby');
    await p.eval('history.back()');
    await screen('.cf-port[data-port="cup"][aria-pressed="true"]');
    await healthy();
    console.log('Cold offline Cloud Ferry, Cup and Back to the selected island passed.');
  }
  if (initial.paths.some(path=>/^assets\/curling-.*\.js$/.test(path))) {
    await p.close();
    p=await open(390,844);
    await p.goto(root+'#/curling');
    await wait(ready);
    await tap('.ic-launch');
    const draft='.ice-game[data-state="ready"][data-shots="1"]';
    await screen(draft);
    await p.reload();
    await screen(draft);
    await tap('.ic-hint');
    await tap('.ic-launch');
    await screen('.ice-game[data-state="result"] .ic-medals .on:nth-child(3)');
    await tap('.ic-photo');
    await screen('.ic-photo-holder canvas');
    await tap('.ic-close');
    await healthy();
    console.log('Cold offline Star Curling, saved throw, three-medal finish and photo passed.');
  }
  if (initial.paths.some(path=>/^assets\/passport-.*\.js$/.test(path))) {
    await p.close();
    p=await open(320,568);
    await p.goto(root+'#/passport');
    await wait(ready);
    const stamp='.ps-stamp[data-id="curling"][data-level="1"]';
    await tap(stamp);
    await screen('.ps-go[href="#/curling"]');
    await tap('.ps-photo');
    await screen('.ps-proof canvas');
    await tap('.ps-close');
    await p.reload();
    await screen(stamp);
    await tap(stamp);
    await tap('.ps-go');
    await screen('.ic-launch');
    await p.eval('history.back()');
    await screen(stamp);
    await healthy();
    console.log('Cold offline Passport, verified stamp, keepsake print, reload and return trip passed.');
  }
  if (initial.paths.some(path=>/^assets\/masquerade-.*\.js$/.test(path))) {
    await p.close();
    p=await open(390,844);
    await p.goto(root+'#/masquerade');
    await wait(ready);
    await tap('.mq-item[data-row="0"][data-pick="1"]');
    await tap('.mq-perform');
    await screen('.mq-result');
    await p.reload();
    await screen('.mq-item[data-row="0"][data-pick="1"][aria-pressed=true]');
    await tap('.mq-acts');
    await screen('.mq-dialog[open] [data-act-id="0"][data-best="1"]');
    await healthy();
    console.log('Cold offline Masquerade, curtain call and saved performance passed.');
  }
  if (initial.paths.some(path=>/^assets\/chief-sheet-.*\.js$/.test(path))) {
    await p.close();
    p=await open(320,568);
    await p.goto(root+'#/chief');
    await wait(ready);
    await tap('.ch-tabs [title=Colors]');
    await tap('[data-color=Eyes]');
    await tap('[data-side=rightEye]');
    await tap('[data-part=rightEye][value=Cherry]');
    await p.reload();
    await screen('.ch-portrait');
    assert.equal(await p.eval('JSON.parse(localStorage.getItem("furrency.chief.v1.guest")).rightEye'),'Cherry');
    // Check a genuine offline PNG without sending a file to the Downloads folder.
    await p.eval(`HTMLAnchorElement.prototype.click=async function(){
      const image=await createImageBitmap(await fetch(this.href).then(r=>r.blob()));
      window.sheet=[image.width,image.height]; image.close();
    };`);
    await tap('.ch-toolbar [title=Export]');
    await tap('.ch-print:not(:disabled)');
    await wait('!!window.sheet');
    assert.deepEqual(await p.eval('window.sheet'),[1920,2400]);
    await p.key('Escape');
    await healthy();
    console.log('Cold offline eye split, reload and high-resolution character sheet passed.');
  }
  console.log('Cold offline launch passed with a ribbon comic, photo, postcard preview, shared portrait, Lantern Night, all five errands, practice, guide, looks, stickers and five arcade games.');
  await p.goto(root + 'index.html#/book/sample');
  await wait('document.querySelector(".book-page")?.disabled===false');
  await wait('!document.querySelector("#boot")');
  await p.clickSel('.book-page');
  await wait('document.querySelector("dialog[open] p")?.textContent.includes("Stand back")');
  await p.key('Escape');
  await p.key('ArrowRight');
  assert.equal(await p.eval('location.hash'),'#/book/poem');
  assert.equal(await p.eval('document.fonts.check("30px Comic")'),true);
  await healthy();

  // A broken download can't retire the current version. A valid update
  // waits for the last client, then activation sweeps the old cache only.
  connected = true; edition = 'broken';
  await p.eval(registration+'.update()');
  await wait('!'+registration+'.installing');
  assert.equal(await p.eval('!!'+registration+'.waiting'),false);
  await wait(ready);
  await expectedCache(initial);
  assert.equal((await p.eval('caches.keys()')).length,untouched.length+1);
  connected = false;
  const first = p;
  p = await open(1360,850);
  await p.goto(root+'#/arcade/mole.last');
  await wait(ready);
  await tap('.ac-study');
  assert.equal(await p.eval('document.querySelectorAll(".ac-stamps button").length'),9);
  await shot('failed-update');
  await p.key('Escape');
  await keepsakes();
  await healthy();

  connected = true; edition = 'updated';
  await p.eval(registration+'.update()');
  await wait('!!'+registration+'.waiting');
  await wait(ctl+'.textContent.includes("UPDATE SAVED")');
  assert.match(await p.eval(ctl+'.textContent'),/CLOSE ALL GAME TABS/);
  await expectedCache(updated);
  await expectedCache(initial);
  assert.equal((await p.eval('caches.keys()')).length,untouched.length+2);
  await tap('.rail-more'); await shot('waiting');
  assert.equal(await p.eval('document.querySelector(".offline-control svg").getBoundingClientRect().width'),24);
  connected = false;
  await first.close();
  await sleep(250);
  assert(await p.eval('!!'+registration+'.waiting'), 'The old tab must keep its edition');
  await p.close(); await sleep(250);
  p = await open();
  await p.goto(root + '#/book/favor-8');
  await wait('(await caches.keys()).length==='+(untouched.length+1));
  await expectedCache(updated);
  await wait(process.argv[3] ? ready : ctl+'?.textContent.includes("REMOVE")');
  await screen('.book-page:not(:disabled)');
  assert.match(await p.eval('document.querySelector(".book-page").ariaLabel'),/Green thumb/);
  if (updated.paths.some(path=>/^assets\/passport-.*\.js$/.test(path))) {
    // A new chapter must read real achievements from the previous edition
    // with the origin still offline, even when it had no Passport screen.
    await p.goto(root+'#/passport');
    await screen('.ps-stamp[data-id="friends"][data-level="1"]');
    if (initial.paths.some(path=>/^assets\/curling-.*\.js$/.test(path)))
      await screen('.ps-stamp[data-id="curling"][data-level="1"]');
    await screen('.ps-stamp[data-id="lantern"][data-level="1"]');
    await shot('carried');
    await healthy();
    console.log('Passport recognized the earlier edition’s saved adventures while still offline.');
  }
  await tap('.rail-more'); await shot('updated');
  await tap('.offline-control');
  await wait(ctl + '?.textContent.includes("SAVE GAME FILES")');
  assert.deepEqual(await p.eval('caches.keys()'),untouched);
  assert.equal(await p.eval(sw + '.getRegistration()'), undefined);
  await keepsakes();
  await healthy();
  assert.equal(sentCookie,false);
  console.log('Offline play passed with',initial.paths.length,'static files, opt-in, failed install and retry, subpath navigation, data bypass,',
    process.argv[3]?'two production editions,':'a simulated update,','two tabs, failed/valid updates and removal.');
} catch (error) {
  await shot('error').catch(()=>{});
  console.error(error, await p?.eval(ctl+'?.textContent').catch(()=>''),p?.exceptions,
    p?.console.filter(c=>c.level==='error' && !c.text.includes('BLOCKED')).slice(-3));
  process.exitCode = 1;
} finally {
  await browser.close();
  server.closeAllConnections(); server.close();
}
process.exit(process.exitCode ?? 0);
