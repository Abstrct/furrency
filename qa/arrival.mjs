// node qa/arrival.mjs [loopback Vite dev URL]. UI fixtures only. Never press Join or send a move.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';

import { fixtures } from './lib/chiefs.mjs';

const app = new URL(process.argv[2] || 'http://127.0.0.1:5193/');
assert(app.protocol === 'http:' && ['localhost','127.0.0.1'].includes(app.hostname), 'Use a loopback dev server');

const browser = await launchChrome({gpu:true, extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost',
]});
try {
  for (const [width,height] of [[320,568],[568,320],[390,844],[1340,830]]) {
    const p = await browser.newPage({isolated:true,width,height}), mobile=width<800;
    await p.setViewport(width,height,{mobile});
    if (width===320) await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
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
    const wait = expr => p.waitFor(expr,{timeout:10000,every:60});
    const q = sel => 'document.querySelector('+JSON.stringify(sel)+')';
    const check = text => wait('document.body.innerText.includes('+JSON.stringify(text)+')');
    const shot = async name => {
      if (process.env.ARRIVAL_SHOTS) await p.screenshot(join(process.env.ARRIVAL_SHOTS,width+'-'+name+'.png'));
    };
    const show = phase => p.eval('show('+JSON.stringify(phase)+')');
    const tap = async sel => {
      await wait(q(sel)+' && !document.querySelector(".wipe")');
      const [x,y,visible] = await p.eval(`
        const el=${q(sel)};
        el.scrollIntoView({block:'center',behavior:'instant'});
        const b=el.getBoundingClientRect(), x=b.left+b.width/2, y=b.top+b.height/2;
        return [x,y,el.contains(document.elementFromPoint(x,y))];
      `);
      assert(visible,sel+' covered at '+width);
      if (mobile) {
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await p.click(x,y);
      await sleep(100);
    };
    const setup = async () => {
      await wait('!document.querySelector("#boot") && !!document.querySelector(".den-drill")');
      await p.eval('document.fonts.ready.then(()=>true)');
      await p.eval('('+fixtures.toString()+`)(async({me,load,empire,typeOf})=>{
        const {renameKin}=await load('game/kin-bonds');
        window.changePack=stage=>{
          const id='5-33';
          const king=me.structs.get(me.fleet.commandStruct);
          renameKin(me.playerId,king.id,'Marmalade');
          renameKin(me.playerId,id,'Sprinkle');
          king.defenders=stage==='guard'?[id]:[];
          me.structs.set(id,{id,typeId:9,type:typeOf(9),built:stage!=='calling',online:stage!=='calling',ambit:'land',health:3});
          empire.emit();
        };
      })`);
    };
    try {
      await p.goto(app+'#/den');
      await setup();
      await tap('.den-drill');
      await tap('[data-key=friend]');
      for (let i=0;i<4;i++) { await tap('.drill-act'); await wait(q('.drill-stage:not(.drill-impact)')); }
      await check('NEXT RAID');
      await tap('.drill-links [href="#/den"]');
      await tap('.den-join button');
      await wait(q('.pact-guest'));
      await show('paw');
      await wait(q('#choose-clan'));
      await p.eval(`
        const a=document.querySelector('#chief-name'), c=document.querySelector('#choose-clan');
        a.value='Juniper'; a.dispatchEvent(new InputEvent('input'));
        c.value='0-12'; c.dispatchEvent(new Event('change'));
      `);
      await check('JOIN & FIND DEN');
      assert.equal(await p.eval(q('#choose-clan')+'.value'),'0-12');
      await show('waiting');
      await check('WAITING FOR CHIEF');
      await shot('joining');
      assert.equal(await p.eval('orders'),0);
      // No real request is persisted. Supply a resumed ticket to the new document.
      await p.reload();
      await setup();
      await show('resumed');
      await check('RESUMED');
      await shot('resumed');
      await tap('.den-landing .yellow');
      await tap('.pact-panel .arrival-actions .cyan');
      await tap('[data-key=friend]');
      await tap('.drill-act');
      await wait(q('.drill-stage:not(.drill-impact)'));
      const progress = () => p.eval(q('.drill-stage footer')+'.innerText');
      const before = await progress();
      await show('chief');
      assert.equal(await progress(), before, 'arrival interrupted the practice turn');
      await tap('.drill-links [href="#/den"]');
      await check('CHIEF FOUND');
      await tap('.den-landing .yellow');
      await show('miss');
      await check('CHECK DEN');
      assert.equal(await p.eval(q('.pact-panel .arrival-actions .yellow')),null,'empty read offered Roam');
      await show('emptyMap');
      await check('FIND YOUR DEN');
      for (const [phase,text] of [['waitingRoam','ROAM · IN LINE'],['signing','SIGNING ROAM'],['pending','ROAM SENT'],['success','ROAM CONFIRMED']]) {
        await show(phase); await check(text);
      }
      await show('den'); await check('ENTER DEN');
      assert.equal(await p.eval(q('.pact-panel .big')+'.innerText.trim()'),'ENTER DEN');
      await tap('.pact-panel .big');
      await sleep(520);
      await wait(q('.den-trip-open'));
      assert(await p.eval(q('.omens')+'.getBoundingClientRect().bottom >= '+q('.den-trip-line')+'.getBoundingClientRect().bottom-1'),'cropped first guide');
      await shot('den');
      await tap('.den-trip-open');
      await check('Raid Preview');
      await check('Your King goes too');
      await sleep(260);
      assert(await p.eval(`const el=${q('.den-trip-dialog .panel')};return el.scrollWidth<=el.clientWidth && el.scrollHeight<=el.clientHeight+1`),'guide does not fit '+width);
      await shot('guide');
      await tap('.den-trip-intro [data-key=rhino]');
      await wait(q('.dc-send'));
      assert.equal(await p.eval('orders'),0);
      await tap('.den-dialog .x');
      await tap('.den-trip-open');
      await p.eval('changePack("calling")');
      await check('Wait for your guard');
      await p.eval('changePack("ready")');
      await check('Choose Guard');
      await p.eval('changePack("guard")');
      await check('Sprinkle is on guard');
      await check('MARMALADE + SPRINKLE');
      await shot('team');
      const reads = await p.eval('reads');
      await tap('.den-trip-actions [href="#/practice/den"]');
      await wait(q('.drill-act'));
      await show('charge');
      await tap('.drill-links [href="#/den"]');
      await check('PULSE 2/5');
      assert(await p.eval('reads')>reads,'missing Den refresh');
      await show('beat'); await check('NEXT BEAT');
      const prowl = () => p.eval('location.hash="#/prowl/1-22"');
      await show('preview'); await prowl();
      await tap('.tactic-open');
      await wait(q('.tactic-sheet[open] .tactic-choice'));
      await check('A hit or miss resets Pulse');
      await shot('cost');
      await tap('.tactic-choice');
      assert.equal(await p.eval(q('.tactic-sheet')+'.open'),false);
      for (const [phase,text] of [['failed','SEND PACK'],['unfinished','UPDATING'],['retreat','RETREAT CONFIRMED'],['defeat','RAID LOST'],['empty','EMPTY DEN'],['loot','+4 SHARDS']]) {
        await p.eval('location.hash="#/den"'); await wait(q('.den-view'));
        await show(phase); await prowl(); await check(text);
        await wait('!document.querySelector(".wipe")');
        if(['retreat','defeat','empty','loot'].includes(phase))await wait(q('.prize.'+phase));
        assert.equal(await p.eval('!!'+q('.prize')), !['failed','unfinished'].includes(phase));
        assert.equal(await p.eval('!!'+q('.raid-choices .pink')), ['empty','loot'].includes(phase));
        await shot(phase);
      }
      assert.deepEqual(p.exceptions,[]);
      assert.equal(await p.eval('orders'),0);
      assert(!p.requests.some(r=>r.method==='POST'));
      console.log(width+'×'+height,'· guest practice, synthetic clan and Den, refreshed queue, Prowl costs and outcomes passed');
    } catch (e) {
      await shot('error').catch(()=>{});
      console.error(width,e,await p.eval('document.body.innerText.slice(-330)').catch(()=>''),p.exceptions.slice(0,1));
      process.exitCode=1;
      break;
    } finally { await p.close(); }
  }
} finally { await browser.close(); }
process.exit(process.exitCode??0);
