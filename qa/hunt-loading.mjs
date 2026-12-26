#!/usr/bin/env node
/* Offline browser regression for progressive scouting. Pass the URL of a
 * running development or preview server, including its base path. */
import assert from 'node:assert/strict';
import { launchChrome } from './lib/cdp.mjs';

const app = process.argv[2] || 'http://127.0.0.1:5193/';
function simulatePages() {
  const first = { id: '1-41', name: 'Sunbeam', guildId: '0-1', planetId: '2-41' };
  const last = { id: '1-42', name: 'Bramble', guildId: '0-2', planetId: '2-42' };
  const request = window.fetch;
  const paused = new Promise((resolve) => { window.finishScouting = resolve; });
  window.fetch = async (url, options) => {
    const { pathname, searchParams } = new URL(url, location.href);
    if (pathname.endsWith('/player') && searchParams.has('pagination.limit')) {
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
    return request(url, options);
  };
}

const browser = await launchChrome();
try {
  const p = await browser.newPage({ isolated: true, width: 390, height: 844 });
  await p.setViewport(390, 844, { mobile: true, scale: 2 });
  await p.send('Network.setBlockedURLs', { urls: ['https://*', 'wss://*'] });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${simulatePages.toString()})();` });
  await p.goto(app + '#/hunt');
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
  await p.eval('sessionStorage.setItem("offline","1")');
  await p.reload();
  await p.waitFor(`${count}?.textContent === "2 DENS"`, { timeout: 6000 }).catch(async (e) => {
    console.error(await p.eval('document.querySelector(".hunt-game")?.innerText'), p.exceptions);
    throw e;
  });
  assert.match(await p.eval('document.querySelector(".hunt-source").textContent'), /SAVED/);
  assert.equal(await p.eval(savedCount), 2);
  assert.equal(p.exceptions.length, 0);
  console.log('hunt: first page, search, late shard values and complete offline cache passed');
} finally { await browser.close(); }
process.exit(0);
