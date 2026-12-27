// FIRST_PAW_SHOTS=/tmp/paw node qa/first-paw.mjs [loopback Vite URL]
// Touch and keyboard, simulated Paw only. Never press Join or capture the words grid.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';

const app = new URL(process.argv[2] || 'http://127.0.0.1:5193/');
assert(app.protocol === 'http:' && ['localhost','127.0.0.1'].includes(app.hostname), 'Use a loopback dev server');
const shots = process.env.FIRST_PAW_SHOTS;
if (shots) mkdirSync(shots, {recursive:true});

// Unlike the established Chiefs fixture, this starts without a saved backup.
async function fixture() {
  const load = path => {
    const src = performance.getEntriesByType('resource').map(r => new URL(r.name))
      .find(u => u.origin === location.origin && u.pathname.endsWith('/src/' + path + '.ts'));
    if (!src) throw Error('Missing dev module ' + path);
    return import(src.href);
  };
  const {wallet} = await load('wallet/wallet'), {txq} = await load('wallet/queue');
  const {empire} = await load('game/empire'), {enlisting} = await load('game/enlist');
  if (wallet.state !== 'empty' || wallet.active || txq.jobs.length) throw Error('Expected a fresh guest');
  const accounts = [], paw = {index:0,address:'fixture-only',label:'Juniper'};
  const test = window.pawTest = {orders:0,reveals:0,saves:0};
  const forbid = () => { test.orders++; throw Error('Unexpected live action'); };
  for (const key of ['create','key','signMessage','setAccount']) wallet[key] = forbid;
  txq.enqueue = forbid;
  (await load('core/leader')).leader.want = () => {};
  (await load('net/roster')).roster.load = async () => null;
  (await load('net/clan')).clan.ready = async () => null;
  (await load('chain/lcd')).lcd.list = async () => [{id:'0-5'},{id:'0-12'}];
  (await load('pow/pow')).pow.discover = () => {};
  empire.watch = empire.unwatch = empire.sync = empire.refresh = async () => {};
  Object.defineProperties(wallet, {
    accounts:{value:accounts}, state:{get:()=>accounts.length?'unlocked':'empty'},
    unlocked:{get:()=>!!accounts.length}, deviceSealed:{value:true}, backedUp:{get:()=>!!test.saves},
  });
  wallet.createInstant = async () => { accounts.push(paw); wallet.emit(); };
  wallet.revealPhrase = async () => {
    test.reveals++;
    return Array.from({length:24},(_,i)=>'sample'+(i+1)).join(' ');
  };
  wallet.markBackedUp = () => { test.saves++; wallet.emit(); };
  test.refresh = () => { empire.players.set('1-18',{playerId:'1-18',name:'Ashpaw'}); empire.emit(); };
  test.waiting = () => {
    Object.defineProperty(enlisting,'current',{value:{index:0,name:paw.label,guildName:'Cherry',status:'running',steps:['WAIT CLAN']}});
    wallet.emit();
  };
  test.arrive = () => {
    paw.playerId = '1-11';
    const king={id:'5-11',typeId:1,built:true};
    empire.players.set(paw.playerId,{playerId:paw.playerId,planetId:'2-11',name:paw.label,structs:new Map([[king.id,king]]),
      fleet:{commandStruct:king.id,locationId:'2-11',status:'onStation'},
      online:true,readAt:Date.now(),ore:0,alpha:0n,capacity:20000000n,connectionCapacity:0n,load:0n,structsLoad:0n});
    wallet.emit(); empire.emit();
  };
}

const browser = await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost',
]});
try {
  for (const [width,height] of [[320,568],[568,320],[390,844],[1340,830]]) {
    const p = await browser.newPage({isolated:true,width,height}), mobile = width<800;
    try {
      await p.setViewport(width,height,{mobile});
      await p.send('Page.bringToFront');
      await p.send('Emulation.setFocusEmulationEnabled',{enabled:true});
      if (width===320) await p.emulateMedia({'prefers-reduced-motion':'reduce'});
      p.on('Fetch.requestPaused',({requestId,request}) => {
        const u = new URL(request.url);
        const ok = request.method==='GET' && u.origin===app.origin && !u.pathname.includes('/__relay/');
        const task = ok ? p.send('Fetch.continueRequest',{requestId}) :
          p.send('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'});
        task.catch(()=>{}); // The page may close during a request.
      });
      await p.send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
      await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
        window.WebSocket = class extends EventTarget { close(){} send(){} };
        const read = window.fetch;
        window.fetch = (input, opts) => {
          const r = new Request(input,opts);
          if (r.method!=='GET' || new URL(r.url).origin!==location.origin || r.url.includes('/__relay/'))
            return Promise.reject(new Error('Offline fixture'));
          return read(r);
        };
      `});
      const q = s => 'document.querySelector('+JSON.stringify(s)+')';
      const ready = s => p.waitFor('!!'+q(s)+' && !document.querySelector(".wipe")',{timeout:10000,every:60});
      const tap = async s => {
        await ready(s);
        const [x,y,hit] = await p.eval(`
          const el=${q(s)}; el.scrollIntoView({block:'center',behavior:'instant'});
          const b=el.getBoundingClientRect(), x=b.x+b.width/2, y=b.y+b.height/2;
          return [x,y,!el.disabled && el.contains(document.elementFromPoint(x,y))];
        `);
        assert(hit,s+' covered or disabled at '+width);
        if (mobile) {
          await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
          await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        } else await p.click(x,y);
        await sleep(100);
      };
      const panel = async (name,selector) => {
        await ready(selector);
        await p.eval('await Promise.all(document.querySelector(".pact-panel").getAnimations().map(a=>a.finished))');
        assert(await p.eval(`
          const el=${q('.pact-panel')};
          return !el.querySelector('.words') && !el.textContent.includes('sample1') &&
            el.scrollHeight<=el.clientHeight+1 && el.scrollWidth<=el.clientWidth+1;
        `),name+' clipped or words visible at '+width);
        if (shots) await p.screenshot(join(shots,width+'-'+name+'.png'));
      };
      await p.goto(app+'#/');
      await ready('.gate-live');
      await p.waitFor('!document.querySelector("#boot") && !document.hidden');
      await p.eval('await document.fonts.ready; await ('+fixture.toString()+')()');
      await tap('.gate-play'); await panel('guest','.pact-guest'); await p.key('Escape');
      await tap('.gate-live'); await panel('choice','.main-choice');
      assert(await p.eval('document.activeElement.matches(".main-choice")'));
      await p.eval('localStorage.setItem("furrency.chief.v1.guest", JSON.stringify({species:"Fox",hat:"Crown",pattern:"Comet"}))');
      if (mobile) await tap('.main-choice'); else await p.key('Enter');
      await panel('privacy','.pact-privacy');
      await tap('.pact-privacy-actions .paper');
      await ready('#choose-clan');
      assert.deepEqual(await p.eval('[pawTest.reveals,pawTest.saves,!!document.querySelector(".steps .skipped")]'),[0,0,true]);
      assert(await p.eval(q('.pact-clan .big')+'.disabled'));
      const name = value => p.eval(`const el=${q('#chief-name')}; el.value=${JSON.stringify(value)}; el.dispatchEvent(new InputEvent('input'));`);
      await name('Juniper');
      // The Kin placeholder has a data-sig. Wait for the actual studio portrait.
      const portrait = '.pact-portrait canvas:not([data-sig])';
      await panel('clan',portrait);
      const outfit = await p.eval(q(portrait)+'.toDataURL()');
      assert.match(await p.eval(q('#pact-consent')+'.textContent'),/name is public.*signs.*Den/i);
      assert.deepEqual(await p.eval(`
        const n=${q('#chief-name')}; n.focus(); n.setSelectionRange(1,4); pawTest.refresh();
        const a=document.activeElement; return [a.id,a.value,a.selectionStart,a.selectionEnd];
      `),['chief-name','Juniper',1,4]);
      assert.deepEqual(await p.eval(`
        const c=${q('#choose-clan')}; c.value='0-12'; c.dispatchEvent(new Event('change')); c.focus(); pawTest.refresh();
        return [document.activeElement.id,document.activeElement.value,${q('#clan-hint')}.textContent];
      `),['choose-clan','0-12','']);
      for (const [value,valid] of [['123',true],['-__',false],['Two Paws',true],['aSh_paW',false]]) {
        await name(value);
        assert.equal(await p.eval('!'+q('.pact-clan .big')+'.disabled'),valid);
      }
      await panel('taken','#name-rule.invalid');
      for (let i=0;i<3;i++) {
        const previous=await p.eval(q('#chief-name')+'.value');
        await tap('[aria-label="Random name"]');
        assert.notEqual(await p.eval(q('#chief-name')+'.value'),previous);
        assert(!await p.eval(q('.pact-clan .big')+'.disabled'));
      }

      // Reopening a deferred backup must not expose even a sample word.
      await p.key('Escape'); await tap('.gate-play'); await panel('resume','.pact-privacy');
      assert.equal(await p.eval('pawTest.reveals'),0);
      const reveal = async () => {
        await tap('.pact-privacy-actions .yellow'); await ready('#kept');
        assert.equal(await p.eval('document.querySelectorAll(".words span").length'),24);
        assert(await p.eval('!'+q('#kept')+'.checked && '+q('.pact-panel .yellow')+'.disabled'));
      };
      await reveal(); await tap('.pact-hide'); await ready('.pact-privacy');
      await reveal(); await tap('#kept');
      await p.eval(`
        Object.defineProperty(document,'hidden',{value:true,configurable:true});
        try { document.dispatchEvent(new Event('visibilitychange')); } finally { delete document.hidden; }
      `);
      await ready('.pact-privacy');
      assert(!await p.eval('!!'+q('.words')+' || pawTest.saves'));
      await reveal(); await tap('#kept'); await tap('.check + .row .yellow'); await ready('#choose-clan');
      assert.deepEqual(await p.eval('[pawTest.reveals,pawTest.saves,!!document.querySelector(".steps .skipped")]'),[3,1,false]);
      await name('Juniper'); await p.eval('pawTest.waiting()'); await panel('joining','.arrival-card');
      await p.eval('pawTest.arrive()'); await panel('found','.pact-homecoming '+portrait);
      assert(outfit===await p.eval(q(portrait)+'.toDataURL()'),'Arrival lost the Chief outfit');
      assert.equal(await p.eval(q('.pact-panel .big')+'.textContent.trim()'),'ENTER DEN');
      const chip='.pact-names button:first-child';
      assert.equal(await p.eval(q(chip)+'.getAttribute("aria-pressed")'),'false');
      await tap(chip);
      await p.eval('pawTest.refresh()');
      assert.equal(await p.eval(q(chip)+'.getAttribute("aria-pressed")'),'true');
      assert.equal(await p.eval('JSON.parse(localStorage.getItem("furrency.kin.v1.1-11.5-11")).nickname'),await p.eval(q(chip)+'.textContent'));
      assert.equal(await p.eval(q('.pact-welcome strong')+'.textContent'),'JUNIPER');
      await tap(chip);
      assert.equal(await p.eval(q(chip)+'.getAttribute("aria-pressed")'),'false');
      assert.equal(await p.eval('pawTest.orders'),0);
      assert(!p.requests.some(r=>r.method!=='GET' || r.url.includes('/__relay/')));
      assert.deepEqual(p.exceptions,[]);
      console.log(width+'×'+height,'· private backup, Later, clan choices and synthetic arrival passed');
    } finally { await p.close(); }
  }
} finally { await browser.close(); }
process.exit(0);
