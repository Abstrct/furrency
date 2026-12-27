#!/usr/bin/env node
// Running Vite dev server only. Each viewport starts with an isolated guest.
// No real accounts, outside requests, signing, or actions in the preview.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { fixtures } from './lib/chiefs.mjs';

const app = new URL(process.argv[2] || 'http://127.0.0.1:5193/');
assert(app.protocol === 'http:' && ['127.0.0.1','localhost'].includes(app.hostname), 'Use a loopback Vite server');

async function attach({ me, rival, empire, load, typeOf }) {
  const { roster } = await load('net/roster');
  const { live } = await load('chain/live');
  const { wallet } = await load('wallet/wallet');
  me.ore = 3;
  window.show('chief');
  window.show('den');
  empire.players.delete(rival.playerId);
  const chiefs = [11,22,23,24,25,26,27,28,29].map(n => ({
    id:'1-'+n, planetId:n===28 ? me.planetId : n===29 ? '' : '2-'+n,
    name:n===11 ? me.name : n===26 ? 'Little Finch' : 'Finch '+n, guildId:n===26?'0-5':'0-12',
    ore:n===26 ? 0 : n, lastAction:30, fleetId:'9-'+n,
  }));
  wallet.accounts.push({index:1,label:'Spare Paw',address:'fixture-only',playerId:'1-27'});
  window.counts = { watches:[], active:[], sweeps:0, checks:[] };
  empire.watch = id => { counts.watches.push(id); counts.active.push(id); };
  empire.unwatch = id => {
    counts.active = counts.active.filter(x=>x!==id);
    if (!window.keepReport) empire.players.delete(id);
  };
  empire.refresh = async id => { counts.checks.push(id); };
  roster.load = async () => { counts.sweeps++; return roster.roster; };
  window.chart = mode => {
    const rows = chiefs.map(c=>({...c,ore:mode==='empty' ? 0 : c.ore}));
    if (mode==='crowd') {
      live.height=5500;
      for (let n=1100;n<1180;n++) rows.push({id:'1-'+n,planetId:'2-'+n,name:'Marmot '+n,
        guildId:'0-12',ore:n%8,lastAction:n%9===0?5499:200+n,fleetId:'9-'+n});
    }
    if (mode==='reshuffle') rows.reverse();
    if (mode==='trail' || mode==='spooked') {
      live.height = 5500;
      me.readAt = Date.now();
      for (const row of rows) {
        if (['1-22','1-23','1-24','1-25'].includes(row.id)) {
          row.planetId = '2-9' + row.id.slice(2);
          if (mode==='trail') empire.players.delete(row.id);
        }
        // 22 and 23 rest equally. 24 has only one shard despite a longer
        // sleep, while 25 is richer but far less idle.
        row.lastAction = ['1-22','1-23'].includes(row.id) ? 30 : row.id==='1-24' ? 5 : row.id==='1-25' ? 3700 : 5400;
        if(row.id==='1-24') row.ore=1;
        if (mode==='spooked' && location.hash.endsWith('/'+row.id)) {
          row.lastAction = 5499;
          row.ore = 0;
        }
      }
    }
    roster.take({at:Date.now(),source:'chain',chiefs:mode==='gone' ? rows.filter(r=>r.id!=='1-22') : rows});
  };
  window.report = (state, id = location.hash.split('/').at(-1)) => {
    const c = roster.get(id), incoming = state==='invader' || state==='stray', away = state==='open' || incoming;
    const f = { ...rival, playerId:id, account:-1, name:c.name, planetId:c.planetId,
      fleetId:c.fleetId,ore:c.ore,lastAction:c.lastAction,readAt:Date.now()-(state==='open' ? 125000 : 0),
      fleet:{ ...rival.fleet, status:away ? 'away' : 'onStation', locationId:incoming ? me.planetId : away?'2-50':c.planetId },
      target:state==='stray'?rival.planet:incoming?me.planet:null,
      planet:{ Planet:{ id:c.planetId,owner:id,locationListCount:state==='full'?'1':'0' } },
    };
    const king = {...rival.structs.get(rival.fleet.commandStruct), online: state!=='nap'};
    f.structs = new Map([[king.id,king]]);
    if (state==='bodyguard' || state==='partial' || incoming) {
      king.defenders = ['5-321'];
      if(state!=='partial') f.structs.set('5-321',{...king,id:'5-321',type:typeOf(2),typeId:2,defenders:[]});
    }
    f.planet.planetAttributes = {planetaryShield:'25'};
    if (state==='fort' || state==='fallen') {
      f.planet.planetAttributes.planetaryShield='275';
      king.defenders=[];
      for(let i=0;i<15;i++) {
        const id='5-'+(330+i);
        f.structs.set(id,{...king,id,type:typeOf(2),typeId:2,defenders:[]});
        if(i<5)king.defenders.push(id);
      }
      king.destroyed=state==='fallen';
    }
    empire.players.set(id,f);
    empire.emit();
  };
  window.travel = away => {
    me.fleet.status = away ? 'away' : 'onStation';
    me.fleet.locationId = away ? rival.planetId : me.planetId;
    me.target = away ? rival.planet : null;
    empire.emit();
  };
  window.guest = () => {
    wallet.accounts.length = 0;
    empire.players.clear();
    wallet.emit();
    window.chart();
  };
  window.chart();
}

const browser = await launchChrome({gpu:true, extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost',
]});
try {
  for (const [width,height] of [[320,568],[568,320],[390,844],[1280,800]]) {
    if (process.env.HUNT_WIDTH && Number(process.env.HUNT_WIDTH)!==width) continue;
    const p = await browser.newPage({isolated:true,width,height}), mobile = width<800;
    await p.setViewport(width,height,{mobile});
    await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    p.on('Fetch.requestPaused',({requestId,request})=>{
      const u = new URL(request.url);
      const ok = u.origin===app.origin && request.method==='GET' && !u.pathname.includes('/__relay/');
      const proceed = ok ? p.send('Fetch.continueRequest',{requestId}) :
        p.send('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'});
      proceed.catch(()=>{}); // the page can close mid-request
    });
    await p.send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
      window.WebSocket = class extends EventTarget { close(){} send(){} };
      const read = window.fetch;
      window.fetch = (input, opts) => {
        const r = new Request(input, opts);
        if (new URL(r.url).origin !== location.origin || r.method !== 'GET' || r.url.includes('/__relay/'))
          return Promise.reject(new Error('Offline fixture'));
        return read(r);
      };
    `});
    const wait = expr => p.waitFor(expr,{timeout:9000,every:60});
    const q = sel => 'document.querySelector('+JSON.stringify(sel)+')';
    const shot = name => process.env.HUNT_SHOTS && p.screenshot(join(process.env.HUNT_SHOTS,width+'-'+name+'.png'));
    const tap = async (sel, scroll=false) => {
      await wait(q(sel)+' && !document.querySelector(".wipe")');
      const [x,y,visible] = await p.eval(`
        const el=${q(sel)};
        if (${scroll}) el.scrollIntoView({block:'center',behavior:'instant'});
        const b=el.getBoundingClientRect(), x=b.left+b.width/2, y=b.top+b.height/2;
        return [x,y,b.height>0 && el.contains(document.elementFromPoint(x,y))];
      `);
      assert(visible,sel+' clipped at '+width);
      if (mobile) {
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await p.click(x,y);
      await sleep(70);
    };
    const chosen = q('.prey.on')+'?.dataset.key';
    const pressed = q('.hunt-filters [aria-pressed=true]')+'?.innerText';
    const preview = '.hunt-actions [href*="/prowl/"]';
    const status = state => wait(q('.hunt-verdict[data-state="'+state+'"]'));
    const visibleActions = async () => {
      await p.eval('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
      const {boxHeight,height,controls} = await p.eval(`
      const box=document.querySelector('.hunt-report').getBoundingClientRect();
      const row=document.querySelector('.hunt-actions');
      return {boxHeight:box.height,height:row.clientHeight,controls:[...row.children].map(el=>{
        const r=el.getBoundingClientRect();
        return {top:r.top-box.top,bottom:r.bottom-box.top,overflow:el.scrollWidth-el.clientWidth};
      })};
      `);
      assert(height<=48 && controls.every(c=>c.top>=0 && c.bottom<=boxHeight && c.overflow<=0),
        'Report actions must fit on one row at '+width+' · '+JSON.stringify({boxHeight,height,controls}));
    };
    try {
      await p.goto(app+'#/den');
      await wait('!document.querySelector("#boot") && !!document.querySelector(".den-drill")');
      await p.eval('document.fonts.ready.then(()=>true)');
      await p.eval('('+fixtures.toString()+')('+attach.toString()+')');
      await tap('.den-trip-open',true);
      await tap('.den-trip a[href="#/hunt/shards"]',true);
      await wait(pressed+'==="SHARD"');
      await wait(q('.prey'));
      assert.deepEqual(await p.eval('Array.from(document.querySelectorAll(".prey"),e=>e.dataset.key).sort()'),['1-22','1-23','1-24','1-25']);
      assert.deepEqual(await p.eval('counts'),{watches:[],active:[],sweeps:1,checks:[]});
      await shot('guide');
      // Search across the whole local map even if a first trip preselected SHARD.
      const search='.hunt-search input';
      const find=async text=>{
        await tap(search);
        await p.eval(q(search)+'.value=""');
        await p.type(text);
        await p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
      };
      for(const text of ['26','Little Finch']){
        if(text==='Little Finch') await p.eval('const select='+q('.hunt-headline')+'; select.value="0-12"; select.dispatchEvent(new Event("change"))');
        await find(text);
        assert.match(await p.eval(q('.hunt-empty')+'.innerText'),/1 match hidden by filters/i);
        assert.equal(await p.eval(q('.hunt-signal strong')+'.textContent'),'FILTERED OUT');
        await shot('hidden-'+(text==='26'?'shard':'clan'));
        await tap('.hunt-empty .hunt-widen');
        assert.equal(await p.eval(q(search)+'.value'),text);
        assert.equal(await p.eval(pressed),'ALL');
        assert.deepEqual(await p.eval('Array.from(document.querySelectorAll(".prey"),e=>e.dataset.key)'),['1-26']);
      }
      await find('#26');
      assert.equal(await p.eval(q('.prey')+'.dataset.key'),'1-26');
      await find('#99999');
      assert.match(await p.eval(q('.hunt-empty')+'.innerText'),/No dens match your search/i);
      await tap('.hunt-empty .hunt-widen');
      await wait(q(search)+'.value===""');
      await tap('.hunt-filters button:nth-child(2)');
      assert.equal(await p.eval(pressed),'SHARD');
      if(await p.eval('!!'+q('.hunt-game.expanded'))) await tap('.hunt-expand');
      assert.deepEqual(await p.eval('counts'),{watches:[],active:[],sweeps:1,checks:[]});
      await tap('.hunt-scout');
      await status('unknown');
      const first = await p.eval(chosen);
      assert.match(await p.eval(q('.hunt-stamp')+'.innerText'),/Public map/);
      assert.equal(await p.eval(q('.hunt-verdict strong')+'.innerText'),'MAP ONLY');
      assert.match(await p.eval(q('.hunt-exposure')+'.innerText'),/Preview keeps your pack/);
      await shot('unknown');
      await tap('.hunt-freshen');
      await p.eval('report("full")');
      await status('full');
      await shot('full');
      const ids = [first];
      for (let i=0;i<4;i++) {
        await tap('.hunt-again');
        const next = await p.eval(chosen);
        assert(next && next!==first && next!==ids.at(-1),'No full or repeated opponent');
        ids.push(next);
      }
      assert.equal(new Set(ids.slice(0,4)).size,4,'Discover all matches before a repeat');
      const id = ids.at(-1);
      assert.deepEqual(await p.eval('counts'),{watches:ids,active:[id],sweeps:1,checks:[first]});
      await p.eval('report("open")');
      await status('open');
      assert.match(await p.eval(q('.hunt-stamp')+'.innerText'),/Den report.*2m AGO/);
      assert.equal(await p.eval(q('.hunt-verdict strong')+'.innerText'),'LAST READ');
      assert(!await p.eval(q('.hunt-win')));
      await shot('open');
      await p.eval('keepReport=true;report("guarded");chart("reshuffle")');
      await status('guarded');
      assert.equal(await p.eval(q('.hunt-verdict strong')+'.innerText'),'LONE KING');
      assert.equal(await p.eval(q(preview)+'.innerText'),'RAID PREVIEW');
      await visibleActions();
      assert.equal(await p.eval(chosen),id);
      assert.equal(await p.eval('location.hash'),'#/hunt/'+id);
      await shot('guarded');
      await tap(preview);
      await wait(q('.rp-report, .prowl-return'));
      assert.equal(await p.eval('location.hash'),'#/prowl/'+id);
      await p.eval('history.back()');
      await status('guarded');
      assert.equal(await p.eval(pressed),'SHARD');
      assert.equal(await p.eval(chosen),id);
      await tap(preview);
      await tap('.raid-preview:not([hidden]) .rp-report, .prowl-return',true);
      await status('guarded');
      assert.equal(await p.eval(pressed),'SHARD');
      assert.equal(await p.eval(chosen),id);
      await p.eval('chart("empty");report("guarded")');
      await wait(q('.hunt-report')+'.innerText.includes("NO SHARDS")');
      assert.equal(await p.eval('location.hash'),'#/hunt/'+id);
      await tap('.hunt-identity button');
      assert.equal(await p.eval(pressed),'SHARD');
      assert.equal(await p.eval('location.hash'),'#/hunt/shards');
      assert(await p.eval(q('.hunt-scout')+'.disabled'));
      await shot('empty');
      await tap('.hunt-list .hunt-widen');
      assert.equal(await p.eval(pressed),'ALL');
      assert.equal(await p.eval('location.hash'),'#/hunt');
      await p.eval('travel(true)');
      await wait(q('.hunt-return'));
      assert.equal(await p.eval(q('.hunt-return')+'.getAttribute("href")'),'#/prowl/1-22');
      await shot('away');
      await p.eval('travel(false); keepReport=false; chart("trail")');
      await wait(q('.hunt-scout small')+'?.innerText==="4 idle with loot"');
      assert.equal(await p.eval(q('.prey')+'.dataset.key'),'1-23','Quiet shard holders ahead of own Paw and richer active rivals');
      await shot('trail');
      const watches = await p.eval('counts.watches.length');
      await tap('.hunt-scout');
      const lead = await p.eval(chosen);
      assert(['1-22','1-23'].includes(lead));
      await p.eval('report("guarded")');
      await wait(q('.hunt-win'));
      await shot('lone');
      await tap('.hunt-again');
      const other = await p.eval(chosen);
      assert(other!==lead && ['1-22','1-23'].includes(other));
      await p.eval('report("bodyguard")');
      await wait(q('.hunt-recall'));
      assert.equal(await p.eval(q('.hunt-verdict strong')+'.innerText'),'1 GUARD');
      assert(!await p.eval(q('.hunt-win')));
      await shot('return');
      await tap('.hunt-recall',true);
      await status('unknown');
      assert.equal(await p.eval(chosen),lead);
      assert.deepEqual(await p.eval('counts.watches.slice('+watches+')'),[lead,other,lead],'Exactly one report read per choice');
      await p.eval('report("partial")');
      await wait(q('.hunt-verdict[data-check=PARTIAL]'));
      assert(!await p.eval(q('.hunt-win')));
      assert.equal(await p.eval(q('.hunt-facts div:nth-child(4) dd')+'.innerText'),'…');
      await shot('incomplete');
      await p.eval('report("fort")');
      await status('guarded');
      assert.equal(await p.eval(q('.hunt-verdict strong')+'.innerText'),'5 GUARDS');
      for(const state of ['guarded','open']) {
        if(state==='open')await p.eval('report("fallen")');
        await status(state);
        assert.match(await p.eval(q('.hunt-danger')+'.innerText'),/15 foes could hit your king during the snatch.*High Ward/);
        assert(!await p.eval(q('.hunt-win')));
        await visibleActions();
        await shot('fort-'+state);
      }
      assert.equal(await p.eval(q('.hunt-verdict strong')+'.innerText'),'SNATCH RISK');
      await tap('.hunt-pack summary',true);
      if (await p.eval('!'+q('.hunt-pack')+'.open')) await tap('.hunt-pack summary',true);
      assert.match(await p.eval(q('.hunt-threats')+'.innerText'),/STAR BEAR ×15/);
      await shot('threats');
      await tap('.hunt-pack summary',true);
      await p.eval('report("nap")');
      await wait(q('.hunt-win'));
      await status('open');
      await visibleActions();
      await shot('jackpot');
      await p.eval('chart("spooked")');
      await wait(q('.hunt-verdict[data-check=CHANGED]'));
      assert(!await p.eval(q('.hunt-win, .hunt-recall, .hunt-pick')));
      assert.equal(await p.eval(q('.hunt-facts div:first-child dd')+'.innerText'),'NONE');
      await shot('changed');
      await tap('.hunt-identity button',true);
      await p.eval('chart("crowd")');
      const start=await p.eval('counts');
      await tap('.hunt-filters button:nth-child(2)');
      await tap('.hunt-filters button:nth-child(3)');
      const both='Array.from(document.querySelectorAll(".hunt-filters [aria-pressed=true]"),e=>e.innerText).join("/")';
      assert.equal(await p.eval(both),'SHARD/IDLE');
      await tap('.hunt-search input');
      await p.type('marmot');
      await tap('.hunt-pages button[title="Next page"]');
      await shot('filters');
      assert.deepEqual(await p.eval('counts'),start,'Filters, typing and paging must never scout');
      await tap('.hunt-list li:nth-child(9) button',true);
      const marker=await p.eval(chosen);
      assert.match(marker,/^1-11\d\d$/);
      await p.eval('keepReport=true;report("guarded")');
      await status('guarded');
      await tap(preview);
      await wait(q('.rp-report, .prowl-return'));
      await p.eval('history.back()');
      await status('guarded');
      await tap('.hunt-identity button',true);
      assert.equal(await p.eval(q('.hunt-search input')+'.value'),'marmot');
      assert.equal(await p.eval(both),'SHARD/IDLE');
      assert.match(await p.eval(q('.hunt-pages')+'.innerText'),/2 \/ 2/);
      await shot('back-to-list');
      await tap('.prey[data-key="'+marker+'"]');
      await p.eval('report("invader")');
      await status('defend');
      await visibleActions();
      assert.equal(await p.eval(q(preview)+'.innerText'),'DEFEND');
      assert.equal(await p.eval(q('.hunt-facts div:first-child dd')+'.innerText'),'3');
      assert(!await p.eval('!!'+q('.hunt-win,.hunt-exposure,.hunt-recall')));
      assert(!await p.eval(q('.hunt-report')+'.innerText.includes("WARD")'));
      assert.match(await p.eval(q('.hunt-danger')+'.innerText'),/2 foes can reach your king/);
      await shot('defend');
      await p.eval('report("stray")');
      await wait(q('.hunt-verdict[data-check="PARTIAL"]'));
      assert.notEqual(await p.eval(q(preview)+'.innerText'),'DEFEND');
      await tap('.hunt-identity button',true);
      await tap('.hunt-filters button:nth-child(3)');
      assert.equal(await p.eval(both),'SHARD');
      await tap('.hunt-filters button:nth-child(2)');
      assert.equal(await p.eval(both),'ALL');
      await p.eval('chart(); location.hash="#/hunt/lantern~1-22"');
      await wait(q('.hunt-map .hunt-village')+' && '+q(preview));
      assert.equal(await p.eval(q(preview)+'.getAttribute("href")'),'#/prowl/lantern~1-22');
      await p.eval('chart("gone")');
      await wait(q('.hunt-missing'));
      assert(!await p.eval(q(preview)));
      await tap('.hunt-missing button');
      await p.eval('location.hash="#/hunt/1-11"');
      await wait(q('.hunt-report [href="#/den"]'));
      assert(!await p.eval(q(preview)));
      assert(!await p.eval('!!'+q('.hunt-reachers,.hunt-threats')),'The home pack is not a threat or a target');
      await p.eval('guest()');
      await wait(q('.hunt-report')+'.hidden && location.hash==="#/hunt"');
      await p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
      await tap('.hunt-scout:not(:disabled)');
      await wait(q('.hunt-report .hunt-rehearse'));
      await visibleActions();
      const report = await p.eval('location.hash');
      await shot('guest');
      await tap('.hunt-report .hunt-rehearse',true);
      await tap('.drill-links [href="'+report+'"]',true);
      await wait(q('.hunt-report .hunt-rehearse'));
      assert.equal(await p.eval('location.hash'),report);
      assert.equal(await p.eval('orders'),0);
      assert(!p.requests.some(r=>r.method==='POST'));
      assert.equal(p.exceptions.length,0);
      console.log(width+'×'+height,'· Guide, quiet loot, guards, Fox recall, Ward, snatch threats, stale reports, preview, trip, stacked filters, page + scroll return, defense, village and practice passed');
    } catch (e) {
      await shot('error');
      console.error(width, await p.eval('[location.hash,document.body.innerText.slice(-500)]'),p.exceptions);
      throw e;
    } finally { await p.close(); }
  }
} finally { await browser.close(); }
process.exit(0);
