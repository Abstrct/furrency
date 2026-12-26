/* Run against a local dev server. Two disposable tabs share a fresh storage
 * partition. The Paw is just a UI scope with no vault, key or network. */
import assert from 'node:assert/strict';
import { launchChrome } from './lib/cdp.mjs';

const root = process.argv[2] || 'http://127.0.0.1:5193/';
assert(['localhost','127.0.0.1'].includes(new URL(root).hostname), 'Use a loopback dev server');
const browser = await launchChrome();
const wait = (tab,expr) => tab.waitFor(expr, { timeout:8000, every:70 });
const click = (tab,selector) => tab.eval('document.querySelector(' + JSON.stringify(selector) + ').click()');
const pet = '[aria-label="Pet"]';
const hearts = (tab,n) => wait(tab, 'document.querySelector(".nk-pal strong")?.textContent===' + JSON.stringify(String(n)));
const id = '1-999993';
async function open(source = '', isolated = false) {
  const tab = await browser.newPage({ isolated, width:390, height:844 });
  await tab.send('Network.setBlockedURLs', { urls:['https://*','wss://*','*/__relay/*'] });
  await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.WebSocket = class extends EventTarget { send() {} close() {} };
    ${source}
  ` });
  await tab.goto(root + '#/nook');
  await wait(tab, '!!document.querySelector(".nk-pal") && !document.querySelector("#boot")');
  await tab.eval(`
    const module = name => {
      const address=performance.getEntriesByType('resource').map(r=>r.name).find(url=>url.includes('/src/'+name+'.ts'));
      if (!address) throw new Error('Missing module '+name);
      return import(address);
    };
    const { wallet }=await module('wallet/wallet');
    if (wallet.active) throw new Error('Expected a fresh profile');
    const home=await module('game/home'), pins=await module('game/postcards'), chief=await module('game/chief');
    window.qa={home,pins,chief};
    window.qa.token=(wish=0)=>pins.postcard(home.readHome(),chief.readChief(),wish);
    let playerId;
    Object.defineProperty(wallet,'active',{get:()=>playerId?{playerId}:null});
    const scope=value=>{ playerId=value; wallet.emit(); };
    window.qa.paw=value=>{
      home.welcomeHome(value); chief.welcomeChief(value); pins.welcomeCards(value);
      scope(value); localStorage.setItem('qa.current',value);
    };
    window.addEventListener('storage',e=>{ if (e.key==='qa.current') scope(e.newValue); });
  `);
  return tab;
}

try {
  const blocked = await open(`
    for(const key of ['localStorage','sessionStorage']) Object.defineProperty(window,key,{
      get(){ throw new DOMException('Storage disabled','SecurityError'); }
    });
  `, true);
  await click(blocked, pet);
  await hearts(blocked, 1);
  await click(blocked, '.nk-favor');
  await click(blocked, '[aria-label="Offer Daisies"]');
  assert(await blocked.eval('qa.pins.starCard(qa.token(),null,true) && qa.pins.pinsSessionOnly(null)'));
  await click(blocked, '.nk-follow a');
  await wait(blocked, 'document.querySelector(".book-page")?.ariaLabel.includes("Green thumb")');
  await click(blocked, '.book-nav a');
  await hearts(blocked, 1);
  await click(blocked, '[aria-label="Post"]');
  assert.equal(await blocked.eval('document.querySelectorAll(".nk-saved").length'),1);
  assert.deepEqual(blocked.exceptions, []);
  console.log('Blocked storage retains pets, a ribbon, a comic and a pin within one visit.');

  const a = await open(`
    localStorage.setItem('furrency.nook.v1.guest',JSON.stringify({
      companion:8,rug:2,light:99,title:1,items:[null,{kind:3,size:1,x:12,y:64,flip:false}],
      hearts:[0,0,0,0,0,0,0,0,4],ribbons:[5,5,202],firstToss:{kin:5,score:2},pastimes:1
    }));
    localStorage.setItem('furrency.shelf.v1.guest','{not-json');
    localStorage.setItem('furrency.chief.v1.guest','false');
  `);
  const b = await open();
  await hearts(a,4); await hearts(b,4);
  assert.equal(await b.eval('qa.home.readHome().items.length'),1);
  assert.deepEqual(await b.eval('qa.home.readHome().ribbons'),[5]);
  assert.equal(await b.eval('qa.home.readHome().light'),0);
  assert.deepEqual(await b.eval('qa.pins.savedCards()'),[]);
  await click(a,pet);
  await hearts(b,5);
  await click(b,'.nk-favor');
  await click(b,'[aria-label="Offer Daisies"]');
  await wait(a,'document.querySelector(".nk-favor").textContent.includes("2/15")');
  await click(a,'[aria-label="Decor"]');
  await click(a,'[aria-label="Place Lantern"]');
  await wait(b,'qa.home.readHome().items.length===2');
  await click(a,'[aria-label="Post"]');
  assert.equal(await a.eval('document.querySelectorAll(".nk-saved").length'),0);
  await b.eval(`
    qa.chief.saveChief({...qa.chief.readChief(),name:'Miso'});
    qa.chief.saveLooks([qa.chief.readChief()]);
    qa.chief.saveLocks(new Set(['name']));
    qa.pins.starCard(qa.token(),null,true);
  `);
  await wait(a,'document.querySelectorAll(".nk-saved").length===1');
  await a.eval('qa.paw(' + JSON.stringify(id) + ')');
  await hearts(a,5); await hearts(b,5);
  await wait(b,'document.querySelector(".nk-path").textContent.includes("Miso")');
  const paw = JSON.stringify(id);
  const current = 'qa.home.readHome('+paw+')';
  assert.deepEqual(await a.eval(current), await b.eval('qa.home.readHome()'));
  assert.equal(await b.eval('qa.chief.readLooks('+paw+')[0].name'),'Miso');
  assert(await a.eval('qa.chief.readLocks('+paw+').has("name")'));
  assert.deepEqual(await b.eval('qa.pins.savedCards('+paw+')'),await a.eval('qa.pins.savedCards()'));
  await click(a, pet);
  await hearts(b,6);
  await click(b, pet);
  await hearts(a,7);
  await a.eval('qa.home.welcomeHome('+paw+')');
  assert.equal(await a.eval(current+'.hearts[8]'),7);
  assert.equal(await b.eval('qa.home.readHome().hearts[8]'),5);
  assert.deepEqual(await b.eval(current+'.ribbons'),[5,8]);
  assert.equal(await b.eval(current+'.firstToss.score'),2);
  assert.deepEqual(a.exceptions,[]); assert.deepEqual(b.exceptions,[]);
  console.log('Two guest tabs recovered partial data and switched to one synthetic Paw with independent progress.');
} catch (error) {
  console.error(error);
  for (const tab of browser.pages.values()) console.error(tab.exceptions, (await tab.eval('document.body.innerText')).slice(0,260));
  process.exitCode=1;
} finally { await browser.close(); }
process.exit(process.exitCode ?? 0);
