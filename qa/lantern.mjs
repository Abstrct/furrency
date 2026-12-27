// node --import tsx qa/lantern.mjs [loopback URL]
// Set LANTERN_SHOTS to an existing directory to keep visual checkpoints.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { errands } from '../src/game/invitations.ts';

const base = process.argv[2] || 'http://127.0.0.1:5193/';
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'Use a loopback server');
const browser = await launchChrome({ gpu:true, extraArgs:[
  '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
] });
const shots = process.env.LANTERN_SHOTS;
const q = s => 'document.querySelector(' + JSON.stringify(s) + ')';
const dialog = '.ln-dialog[open]', main = '.ln-story .ln-main';
const stop = i => '.ln-stop[data-stop="' + errands[i].id + '"]';
const selected = i => q(stop(i)) + '.ariaPressed==="true"';
const preview = '.ln-editor canvas';
const label = s => q(s) + '?.ariaLabel';

// Exercise the actual file download and decode its pixels in Chrome.
async function photo(p, folder) {
  let bytes;
  for (let i = 0; i < 60 && !bytes; i++) {
    try { bytes = await readFile(join(folder, 'Furrency-Lantern-Night.png')); }
    catch { await sleep(80); }
  }
  assert(bytes, 'Photo did not download');
  assert.equal(bytes.toString('hex', 0, 8), '89504e470d0a1a0a');
  const result = await p.eval(`
    const bytes=Uint8Array.from(atob('${bytes.toString('base64')}'), c=>c.charCodeAt(0));
    const img=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
    const c=new OffscreenCanvas(60,40).getContext('2d');
    c.drawImage(img,0,0,60,40);
    const colors=new Set(new Uint32Array(c.getImageData(0,0,60,40).data.buffer));
    const info=[img.width,img.height,colors.size]; img.close(); return info;`);
  assert.deepEqual(result.slice(0, 2), [1800, 1200]);
  assert(result[2] > 120, 'Blank or very low-detail export');
  if (shots) await writeFile(join(shots,'lantern-'+p.viewport.width+'-photo.png'), bytes);
}

async function play(width, height) {
  const mobile = width < 900, reduce = width === 320 || width === 568;
  const p = await browser.newPage({ width, height, isolated:true });
  const snap = async name => { if (shots) await p.screenshot(join(shots, 'lantern-' + width + '-' + name + '.png')); };
  const wait = expr => p.waitFor(expr, { timeout:7500, every:50 });
  const settle = () => p.eval('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
  const count = n => wait(label('.ln-count') + '==="' + n + ' of 5 friends invited"');
  const focus = async selector => assert(await p.eval('document.activeElement===' + q(selector)), 'Focus lost at ' + selector);
  const content = s => p.eval(q(s) + '.textContent.trim()');

  // Scroll only when needed. Test the real hit target so overlays or clipped
  // layouts cannot pass via an element.click() shortcut.
  async function target(s) {
    const box = await p.eval(`
      const el=${q(s)};
      if(!el || el.disabled) return 'missing or disabled';
      el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      const r=el.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2;
      if(!r.width || !r.height || r.top< -1 || r.left< -1 || r.bottom>innerHeight+1 || r.right>innerWidth+1)
        return 'outside viewport '+JSON.stringify(r);
      const hit=document.elementFromPoint(x,y);
      if (!el.contains(hit)) return 'covered by '+hit?.outerHTML.slice(0,140);
      return {x,y};
    `);
    assert.equal(typeof box, 'object', s + ' ' + JSON.stringify(box));
    return box;
  }
  async function tap(s) {
    const {x,y} = await target(s);
    if (mobile) {
      await p.send('Input.dispatchTouchEvent', { type:'touchStart', touchPoints:[{ x,y,id:1 }] });
      await sleep(24);
      await p.send('Input.dispatchTouchEvent', { type:'touchEnd', touchPoints:[] });
    } else await p.click(x,y);
    await settle();
  }
  async function modalKeys(i) {
    for (const key of ['ArrowRight','ArrowUp']) {
      await p.key(key);
      assert(await p.eval(q(dialog) + '?.contains(document.activeElement) && ' + selected(i)), key + ' escaped dialog');
    }
  }
  async function ready(n) {
    await count(n);
    await wait('!document.querySelector("#boot")');
    await p.eval('document.fonts.ready.then(()=>true)');
    await settle();
  }
  async function edit() {
    await tap('.ln-design');
    await modalKeys(0);
    assert.equal(await p.eval(label(preview)), 'Persimmon Round Star');
    for (const key of ['Shape','Color','Emblem']) {
      const selector = '.ln-options[aria-label="' + key + '"] button';
      const choices = await p.eval('Array.from(document.querySelectorAll(' + JSON.stringify(selector) + '),b=>b.ariaLabel)');
      assert.equal(choices.length, { Shape:3, Color:6, Emblem:5 }[key]);
      for (const name of choices) await target(selector + '[aria-label="' + name + '"]');
      await tap(selector + ':last-child');
    }
    assert.equal(await p.eval(label(preview)), 'Rose Honeycomb Cloud');
  }
  async function savedDesign() {
    await tap('.ln-design');
    assert.equal(await p.eval(label(preview)), 'Rose Honeycomb Cloud');
    await tap('.ln-dialog header button');
    await focus('.ln-design');
  }

  try {
    await p.setViewport(width, height, { mobile });
    await p.emulateMedia({ 'prefers-reduced-motion':reduce ? 'reduce' : 'no-preference' });
    await p.send('Network.setBlockedURLs', { urls:['https://*', 'wss://*', '*/__relay/*'] });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source:'window.WebSocket=class extends EventTarget {send(){} close(){}}' });
    const {targetInfo} = await browser.send('Target.getTargetInfo', { targetId:p.targetId });
    const folder = join(browser.profile, 'photo-' + width);
    await browser.send('Browser.setDownloadBehavior', { behavior:'allow', browserContextId:targetInfo.browserContextId, downloadPath:folder });
    await p.goto(base + '#/lantern');
    await ready(0);
    await snap('start');
    await target('.ln-back');
    await target('.ln-more a[href="#/practice/lantern"]');
    await tap(stop(0));
    for (const [key, i] of [['ArrowLeft',4],['ArrowRight',0],['ArrowDown',1],['ArrowUp',0]]) {
      await p.key(key);
      await focus(stop(i));
      assert(await p.eval(selected(i)));
    }
    await edit();
    await snap('design');
    await p.key('Escape'); await settle();
    await focus('.ln-design');
    await edit();
    await tap('.ln-editor .ln-main');
    await savedDesign();

    for (const [i, task] of errands.entries()) {
      await tap(stop(i));
      assert.equal(await p.eval(q(main) + '.getAttribute("href")'), task.route);
      await target(main);
      await tap('.ln-quiet');
      await modalKeys(i);
      assert.equal(await content('.ln-question p'), task.clue);
      if (!i) {
        await p.key('Escape'); await settle();
        await focus('.ln-quiet');
        await p.key('Enter'); await settle();
      }
      const seals = '.ln-seals button';
      await tap(seals + ':not([aria-label="' + task.stamp + '"])');
      assert.equal(await content('.ln-hint'), task.hint);
      await count(i);
      if (!i) await snap('hint');
      await tap(seals + '[aria-label="' + task.stamp + '"]');
      await count(i+1);
      await focus(main);
      assert.equal(await content('.ln-quote'), task.reply);
      assert.equal(await p.eval('document.querySelectorAll(".ln-stop.lit").length'), i+1);
      await target('.ln-more a[href="' + task.route + '"]');
      if (i === 1) {
        await p.reload(); await ready(i+1);
        await savedDesign();
        assert(await p.eval(selected(i+1)));
      } else if (i < errands.length-1) {
        await tap(main);
        await focus(stop(i+1));
      }
    }
    await p.reload(); await ready(5);
    await savedDesign();
    await snap('ready');
    assert.equal(await content(main), 'Start parade');
    await tap(main);
    await focus(main);
    assert.equal(await content(main), 'Save photo');
    assert.match(await content('.ln-quote'), /airmail/);
    if (!reduce) await sleep(4900);
    await snap('parade');
    await tap(main);
    await photo(p, folder);
    await tap('.ln-more button:first-child');
    await p.key('Escape'); await settle();
    await focus(stop(0));
    await p.key('Tab'); await focus('.ln-design');
    await p.key('Tab'); await focus(main);
    await p.key('Enter'); await settle();
    await tap('.ln-more button:last-child');
    await focus(stop(0));
    await count(5);
    assert.deepEqual(p.exceptions, []);
    console.log(width + '×' + height, reduce ? 'reduced' : 'animated', '· five hand deliveries, focus, lantern, reload, parade and decoded 1800×1200 PNG passed');
  } catch (error) {
    await snap('error').catch(() => {});
    const focused = await p.eval('document.activeElement?.outerHTML.slice(0,140)').catch(() => 'page unavailable');
    console.error(width + '×' + height, error.message, focused, p.exceptions.slice(0,2));
    process.exitCode = 1;
  } finally { await p.close(); }
}

try {
  for (const [w,h] of [[320,568],[568,320],[390,844],[1440,900]]) await play(w,h);
} finally { await browser.close(); }
process.exit(process.exitCode ?? 0);
