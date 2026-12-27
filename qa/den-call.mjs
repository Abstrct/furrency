// node qa/den-call.mjs [loopback dev URL]. No real Paw, signing, or orders.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { fixtures } from './lib/chiefs.mjs';

const app = new URL(process.argv[2] || 'http://127.0.0.1:5193/');
assert(app.protocol === 'http:' && ['127.0.0.1','localhost'].includes(app.hostname));

async function setup({me, rival, paw, job, load, typeOf, txq, empire}) {
  const { live } = await load('chain/live'), { pow } = await load('pow/pow'), { leader } = await load('core/leader');
  txq.step=async()=>false;
  show('chief');
  const king = me.structs.get('5-11');
  const arrived = new Map();
  window.kingStage=stage=>{
    king.built=stage!=='building';
    king.online=stage==='ready';
    empire.emit();
  };
  window.otherCalls=mode=>{
    // The older Badger is first in the read. Two guards started together.
    me.fleet.landSlots='3';
    const rhino=me.structs.get('5-9');
    rhino.blockStartBuild=65;
    const badger={...rhino,id:'5-2',typeId:15,type:typeOf(15),locationId:me.planetId,blockStartBuild:51};
    const boar={...rhino,id:'5-29',typeId:8,type:typeOf(8),slot:2};
    me.structs.set(boar.id,boar);
    me.structs.set(badger.id,badger);
    me.structs=new Map([...me.structs].reverse());
    king.built=king.online=mode!=='king' && mode!=='pending';
    txq.jobs=[];
    if (mode==='pending') {
      const j=job('StructBuildInitiate','pending',{updatedAt:Date.now()-10000,label:'CALL · COMET FOX'});
      j.msgs[0].value.structTypeId=3;
      txq.jobs.push(j);
    }
    empire.emit(); txq.emitLocal();
  };
  pow.save = pow.submit = () => { window.orders++; throw Error('Unexpected device action'); };
  pow.schedule = () => {};
  window.autoHowl=enabled=>{
    pow.settings.enabled=enabled;
    pow.emit();
  };
  window.stageCall = (stage, typeId = 14) => {
    const id = '5-' + typeId, type = typeOf(typeId);
    paw.playerId = stage === 'switch' ? rival.playerId : me.playerId;
    Object.assign(live,{height:100,lastBlockAt:Date.now(),state:stage==='offline'?'down':'live'});
    Object.assign(pow.settings,{enabled:stage!=='paused',autoSubmit:stage!=='manual'});
    pow.tasks.clear();
    leader.isLeader = stage !== 'other';
    window.locked = stage === 'locked';
    me.structs = stage === 'lost' ? new Map() : new Map([[king.id,king],...arrived]);
    me.ore = typeId === 15 ? 1 : 0;
    me.capacity = stage === 'low' ? 300000n : stage === 'gallery' ? 500000000n : 20000000n;
    if (stage === 'gallery') for (const holder of [me.planet.Planet, me.fleet])
      Object.assign(holder, {spaceSlots:'2',airSlots:'2',waterSlots:'2'});
    txq.jobs = [];
    if (['charging','unknown','pending','read'].includes(stage)) {
      const j = job('StructBuildInitiate',({charging:'waiting',unknown:'failed',pending:'pending',read:'success'})[stage],
        {waitReason:'charging 0/1',height:101,updatedAt:Date.now()-10000});
      if (stage==='unknown') j.unknown={next:110,every:10};
      Object.assign(j.msgs[0].value,{structTypeId:typeId,operatingAmbit:'land',slot:0});
      txq.jobs.push(j);
    } else if (!['new','low','lost','switch','gallery'].includes(stage)) {
      const built = stage==='arrived';
      me.structs.set(id,{id,typeId,type,built,online:built,health:type.maxHealth,defenders:[],slot:typeId===9?1:0,
        locationId:type.category==='planet'?me.planetId:me.fleetId,ambit:'land'});
      if (built) arrived.set(id,me.structs.get(id));
      if (!built) pow.tasks.set(id,{id,playerId:me.playerId,objectId:id,kind:'build',label:'HOWL · CALL',
        blockStart:65,firstLegal:100,range:250,hashes:0,rate:0,workers:0,status:'idle',best:null});
      if (typeId===9) {
        // Boar is napping so this is the first available guard.
        me.structs.get('5-8').online=false;
        if (stage==='solved') Object.assign(pow.tasks.get(id),{best:{score:1n},range:20,firstLegal:128});
        if (stage==='sending') pow.tasks.get(id).status='submitting';
        if (stage==='reading') {
          const j=job('StructBuildComplete','success',{height:101,label:'HOWL · CALL',updatedAt:Date.now()-10000});
          j.msgs[0].value.structId=id;
          txq.jobs.push(j);
        }
      }
    }
    empire.players.set(me.playerId,me);
    empire.players.set(rival.playerId,rival);
    empire.emit(); txq.emitLocal();
  };
  king.built=king.online=false;
  stageCall('new');
}

const browser = await launchChrome({gpu:true,extraArgs:['--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']});
try {
  for (const [width,height] of [[320,568],[568,320],[390,844],[1360,820]]) {
    const p = await browser.newPage({isolated:true,width,height}), mobile = width<800;
    const q = sel => 'document.querySelector('+JSON.stringify(sel)+')';
    const ready = sel => p.waitFor(q(sel)+' && !document.querySelector(".wipe")',{timeout:8000,every:50});
    const shot = async name => {
      if (process.env.DEN_SHOTS) await p.screenshot(join(process.env.DEN_SHOTS,width+'-'+name+'.png'));
    };
    const phase = async (name, type = 14) => {
      await p.eval('stageCall('+JSON.stringify(name)+','+type+')'); await sleep(100);
    };
    const tap = async sel => {
      await ready(sel);
      const [x,y,visible] = await p.eval(`
        const el=${q(sel)};
        if (el.matches('[data-key]')) el.scrollIntoView({block:'nearest',inline:'center',behavior:'instant'});
        const b=el.getBoundingClientRect(), x=b.left+b.width/2,y=b.top+b.height/2;
        return [x,y,el.contains(document.elementFromPoint(x,y))];`);
      assert(visible,sel+' covered at '+width);
      if (mobile) {
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await p.click(x,y);
      await sleep(120);
    };
    try {
      await p.setViewport(width,height,{mobile,scale:width===390?2:1});
      if(width===320) await p.emulateMedia({'prefers-reduced-motion':'reduce'});
      await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
      await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
        performance.setResourceTimingBufferSize(3000);
        window.WebSocket=class extends EventTarget{close(){} send(){}};
        const get=window.fetch;
        window.fetch=(input,opts)=>{
          const r=new Request(input,opts);
          if (new URL(r.url).origin!==location.origin || r.method!=='GET' || r.url.includes('/__relay/'))
            return Promise.reject(new Error('Offline fixture'));
          return get(r);
        };`});
      await p.goto(app.href+'#/den');
      await ready('.den-drill');
      await p.eval('document.fonts.ready.then(()=>true)');
      await p.eval('('+fixtures.toString()+')('+setup.toString()+')');
      const boar='.callcard[data-kin="8"]';
      await tap('.dock button');
      await ready(boar+':disabled');
      assert.equal(await p.eval(q(boar+' .why')+'.textContent'),'KING ON THE WAY');
      assert.match(await p.eval(q('.den-call-help')+'.textContent'),/Wait for Sun Lion/);
      await p.eval(q(boar)+'.scrollIntoView({block:"center",behavior:"instant"})');
      await shot('king-coming');
      await p.eval('kingStage("sleeping")');
      assert.equal(await p.eval(q(boar+' .why')+'.textContent'),'KING NAPS');
      await p.eval('kingStage("ready")');
      await ready(boar+':enabled');
      await p.key('Escape'); await sleep(130);
      await ready('.den-courier[data-stage="joined"]');
      await tap('.dc-action'); await ready('.kb-dialog[open][data-welcome=true]');
      await shot('new-lion'); await tap('.kb-quit'); await tap('.den-card .x');
      await phase('charging',8); await tap('.den-trip-open');
      const guardInfo=async text=>{
        assert((await p.eval(q('.den-trip-intro')+'.innerText')).includes(text),text);
        assert(!await p.eval('!!'+q('.den-trip-intro [data-key="rhino"]')));
        assert(await p.eval('const e='+q('.den-trip-dialog .panel')+'; return e.scrollHeight<=e.clientHeight+1'));
      };
      await guardInfo('BOULDER BOAR · PULSE 0/1');
      await phase('pending',9); await guardInfo('IRON RHINO · Sent');
      await phase('unknown',9); await guardInfo('Unconfirmed · don’t resend'); await shot('guard-wait');
      await phase('read',9); await guardInfo('Call started · updating Den');
      await phase('new'); await ready('.den-trip-intro [data-key="rhino"]');
      await p.key('Escape'); await sleep(100);
      await tap('.den-trip-hide');
      const fits = async () => {
        const clipped = await p.eval(`[...document.querySelectorAll('.dc-poster,.dc-send,.dc-back,.den-courier,.dc-speech,.omens,.den-dialog .panel')]
          .filter(e=>e.scrollWidth>e.clientWidth+1 || e.scrollHeight>e.clientHeight+1)
          .map(e=>[e.className,e.clientHeight,e.scrollHeight])`);
        assert.deepEqual(clipped,[],'cropped at '+width+': '+JSON.stringify(clipped));
      };
      const status = async text => assert((await p.eval(q('.den-courier')+'?.innerText')).includes(text),text);
      await sleep(440); await shot('den'); await fits();
      await tap('.dc-action');
      await ready('.dc-send'); await sleep(250); await shot('solo'); await fits();
      assert(await p.eval('document.activeElement.matches(".den-dialog .x")'));
      assert.match(await p.eval(q('.dc-send')+'.textContent'),/CALL DIG MOLE.*GLOW.*PULSE/);
      await p.key('Escape'); await sleep(120);
      await tap('.dock button'); await sleep(220); await shot('picker');
      const badger = '.callcard[data-kin="15"]';
      if (height<505) {
        const inside=await p.eval(`
          const r=${q(badger)}.getBoundingClientRect(), b=${q('.dc-choices')}.getBoundingClientRect();
          return r.top>=b.top && r.bottom<=b.bottom;
        `);
        assert(inside,'First row fully visible in short landscape');
      }
      await p.eval(q(badger)+'.scrollIntoView({block:"center",behavior:"instant"})');
      await tap(badger); await shot('badger'); await fits();
      assert.match(await p.eval(q('.dc-send')+'.innerText'),/CALL FORGE BADGER/);
      await tap('.dc-back');
      assert(await p.eval('document.activeElement === '+q(badger)));
      await p.eval(q(boar)+'.scrollIntoView({block:"center",behavior:"instant"})');
      await tap(boar); await shot('boar'); await fits();
      await phase('switch');
      assert(!await p.eval('!!'+q('.den-dialog')));
      await phase('lost'); await tap('.omen button'); await shot('lion'); await fits();
      await p.key('Escape'); await sleep(100);
      await phase('low'); await tap('.dc-action'); await ready('.dc-send:disabled');
      await p.key('Escape'); await sleep(100);
      // Every gallery tile opens a review. Only inspect its button, never click it.
      if (width <= 568) {
        await phase('gallery'); await tap('.dock button'); await sleep(210);
        assert.deepEqual(await p.eval(`
          const cards=[...document.querySelectorAll('.callcard[data-kin]:enabled')], bad=[];
          if (cards.length!==21) return ['Missing cards',cards.length];
          for(const card of cards) {
            card.click();
            const send=document.querySelector('.dc-send'), panel=send?.closest('.panel');
            if (!panel || panel.scrollHeight>panel.clientHeight+1 || panel.scrollWidth>panel.clientWidth+1 ||
                !send.textContent.includes(card.querySelector('.nm').textContent)) bad.push([card.dataset.kin,panel?.scrollHeight,panel?.clientHeight]);
            document.querySelector('.dc-back').click();
          }
          return bad;
        `),[]);
        await p.key('Escape'); await sleep(100);
      }
      for(const [stage,word] of [['charging','PULSE 0/1'],['unknown','Unconfirmed'],['pending','Sent'],
        ['read','updating Den'],['paused','Turn on Howl'],['manual','Auto claim off'],
        ['locked','UNLOCK'],['other','other tab'],['waiting','Keep this tab open']]) {
        await phase(stage); await status(word);
        if (['charging','waiting','paused'].includes(stage)) await shot(stage);
        await fits();
        assert.equal(await p.eval('!!'+q('.dc-track')),stage==='waiting');
        if (stage==='unknown') {
          await tap('.dock button');
          await ready('.callcard[data-kin="14"]:disabled');
          assert.equal(await p.eval(q('.callcard[data-kin="14"] .why')+'.textContent'),'UNCONFIRMED');
          await p.key('Escape'); await sleep(100);
        }
        if (stage==='paused') {
          await tap('.dc-action'); await ready('.howl:not([hidden])'); await p.key('Escape');
        }
      }
      await tap('.dc-face'); await ready('.dc-response:not([hidden])');
      assert.match(await p.eval(q('.dc-response')+'.innerText'),/Found something/);
      await shot('cheer');
      await p.eval('autoHowl(false)');
      await p.waitFor(q('.den-courier')+'.innerText.includes("Turn on Howl")',{timeout:1800,every:50});
      await p.eval('autoHowl(true)');
      await p.waitFor(q('.den-courier')+'.innerText.includes("Keep this tab open")',{timeout:1800,every:50});
      await phase('arrived'); await status('JOINED!'); await fits(); await shot('arrived');
      await tap('.dc-action'); await ready('.den-shift[open]'); await p.key('Escape');
      await phase('waiting',8);
      await tap('.dc-action'); await ready('.drill-act');
      await phase('arrived',8);
      await tap('.drill-links [href="#/den"]'); await ready('.den-courier[data-stage="joined"]');
      await status('BOULDER BOAR JOINED!');
      await tap('.dc-action'); await ready('.kb-dialog[open][data-welcome=true]');
      await tap('.kb-quit'); await tap('.den-card .x');
      // A selected Kin can arrive while Practice and Scout are under the
      // player's fingers. Neither position may become a live order button.
      await phase('waiting',9);
      const ribbon=async (mode,name)=>{
        await p.eval('otherCalls('+JSON.stringify(mode)+')');
        const banner=await p.eval(q('.den-courier')+'?.textContent');
        assert(banner?.includes(name),mode+' should show '+name+', saw '+await p.eval(q('.omens')+'.textContent'));
      };
      await ribbon('default','IRON RHINO'); await shot('parallel-calls');
      await ribbon('reverse','IRON RHINO');
      await tap('.den-pack [data-key="5-2"]');
      await ribbon('selected','FORGE BADGER');
      await ribbon('king','SUN LION');
      // Returning a built king to the Call state also produces an urgent
      // loss. Acknowledge it before checking the lower priority banner.
      await tap('.den-card .x');
      if (await p.eval('!!'+q('.den-news button'))) await tap('.den-news button');
      await ribbon('pending','COMET FOX');
      await tap('.den-pack [data-key="5-2"]');
      await ribbon('selected','FORGE BADGER');
      await tap('.den-pack [data-key="5-9"]');
      await ribbon('selected','IRON RHINO');
      await tap('.den-card .x');
      await ribbon('default','IRON RHINO');
      await tap('.den-courier .dc-rhyme'); await ready('.dc-poem[open]'); await shot('poem');
      const poemFits=async()=>assert(await p.eval(`
        const sheet=${q('.dc-poem')};
        return sheet.scrollHeight<=sheet.clientHeight+1 && sheet.scrollWidth<=sheet.clientWidth+1 &&
          [...sheet.querySelectorAll('button')].every(e=>e.clientHeight+2>=40);
      `),'Poem fits and choices remain tappable');
      await poemFits();
      await tap('.dc-words button:nth-child(2)'); await poemFits();
      await tap('.dc-words button:nth-child(3)'); await poemFits();
      assert.match(await p.eval(q('.dc-verses')+'.innerText'),/fright[\s\S]+berry drink/);
      // Only the completed choices should reach this Rhino's first delivery.
      assert.equal(await p.eval("localStorage.getItem('furrency.poem.v1.1-11.5-9')"),'12');
      await phase('solved',9); await status('Howl done');
      await p.waitFor(q('.dc-poem-status')+'.textContent.includes("Howl done")');
      await shot('poem-done');
      await tap('.dc-words button:first-child'); await ready('.dc-poem[data-verse="0"]');
      await p.key('Escape'); await p.waitFor('!'+q('.dc-poem'));
      await tap('.den-pack [data-key="5-9"]');
      await ready('.dc-building .acts [href="#/practice/den"]'); await shot('wait-card');
      assert(await p.eval('!!'+q('.dc-building [href="#/hunt/shards"]')));
      await phase('sending',9);
      assert(!await p.eval(q('.dc-building')+'.innerText.includes("STOP")'));
      await phase('reading',9);
      assert.equal(await p.eval(q('.dc-building .den-eta')+'.textContent'),'Joining · updating Den');
      assert(!await p.eval('!!'+q('.dc-welcome')));
      await tap('.den-card .dc-rhyme');
      await phase('arrived',9); await ready('.dc-welcome');
      assert.equal(await p.eval(q('.dc-poem-status')+'.textContent'),'Iron Rhino joined!');
      await tap('.dc-poem .x'); await ready('.dc-welcome a[href="#/hunt/shards"]');
      assert.match(await p.eval(q('.dc-welcome')+'.innerText'),/Guard in Raid Preview/);
      assert.deepEqual(await p.eval('[...document.querySelectorAll(".den-card .acts button")].map(b=>b.textContent)'),['MEET','ACTIONS']);
      assert(!await p.eval('!!'+q('.den-courier[data-stage="joined"]')));
      await shot('meet-card');
      await tap('.dc-welcome .yellow'); await ready('.kb-dialog[open][data-welcome=true]');
      await tap('.kb-pet');
      assert.equal(await p.eval(q('.kb-total b')+'.textContent'),'1');
      await tap('.kb-quit'); await ready('.den-card:not(.idle)');
      assert.match(await p.eval(q('.den-card .acts')+'.innerText'),/NAP/);
      // The newly arrived guard is awake. Deliver the actual Call poem
      // through the shortcut without spending any live Pulse.
      await ready('.den-drop');
      await p.eval(q('.den-drop')+'.scrollIntoView({block:"nearest",behavior:"instant"})');
      await tap('.den-drop'); await ready('.kg[data-type="9"][open]');
      await p.eval(`
        window.lines=[];
        const write=CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText=function(text,...args){
          if(this.canvas.closest('.kg .sd-field') && !lines.includes(text))lines.push(text);
          write.call(this,text,...args);
        };
      `);
      await tap('.kg .sd-go');
      await tap('.kg-action:first-child');
      await p.send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'ArrowRight',code:'ArrowRight'});
      await p.waitFor(q('.sd-bubble')+'.textContent.includes("Release now")',{every:20,timeout:5000});
      await p.send('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowRight',code:'ArrowRight'});
      await p.waitFor('lines.includes("I wrote this poem with berry drink.")');
      assert(await p.eval('lines.includes("I guard your dreams with all my fright.")'));
      await shot('love-letter');
      await tap('.sd-close');await tap('.kb-quit');
      await p.eval('location.hash="#/den/1-22"'); await ready('.den-summary');
      assert(!await p.eval('!!'+q('.den-courier')));
      assert.deepEqual(p.exceptions,[]);
      assert.equal(await p.eval('orders'),0);
      assert(!p.requests.some(r=>r.method==='POST'));
      console.log(width+'×'+height,'passed');
    } catch(e) {
      await shot('error').catch(()=>{});
      console.error(width,e,await p.eval('document.body.innerText.slice(-450)').catch(()=>''),p.exceptions.slice(0,1));
      process.exitCode=1;
      break;
    } finally { await p.close(); }
  }
} finally { await browser.close(); }
process.exit(process.exitCode??0);
