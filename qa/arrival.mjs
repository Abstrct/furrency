// node qa/arrival.mjs [loopback Vite dev URL]. UI fixtures only. Never press Join or send a move.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';

const app = new URL(process.argv[2] || 'http://127.0.0.1:5193/');
assert(app.protocol === 'http:' && ['localhost','127.0.0.1'].includes(app.hostname), 'Use a loopback dev server');

// Reuse the running game's module instances, including Vite's version query.
// All replacements are discarded with this page. No vault or stored orders.
async function fixtures() {
  const load = async path => {
    const src = performance.getEntriesByType('resource').map(r => new URL(r.name))
      .find(u => u.origin === location.origin && u.pathname.endsWith('/src/' + path + '.ts'));
    if (!src) throw Error('Missing dev module ' + path);
    return import(src.href);
  };
  const { wallet } = await load('wallet/wallet'), { txq } = await load('wallet/queue');
  const { empire } = await load('game/empire'), { enlisting } = await load('game/enlist');
  const { typeOf } = await load('data/catalogue'), { welcomeFestival } = await load('game/lantern');
  if (wallet.active || txq.jobs.length) throw Error('Expected an isolated guest');
  const playerId = '1-11', address = 'qa-only', paw = {index:0,address,label:'Juniper'}, accounts = [];
  let ticket;
  window.orders = window.reads = 0;
  const forbid = () => { window.orders++; throw Error('Unexpected live action'); };
  for (const key of ['createInstant','signMessage','revealPhrase','setAccount','key']) wallet[key] = forbid;
  txq.enqueue = forbid;
  (await load('core/leader')).leader.want = () => {};
  (await load('net/clan')).clan.ready = async () => null;
  (await load('net/roster')).roster.load = async () => null;
  (await load('chain/lcd')).lcd.list = async () => [{id:'0-5'},{id:'0-12'}];
  (await load('pow/pow')).pow.discover = () => {};
  empire.watch = empire.unwatch = empire.sync = () => {};
  empire.refresh = async () => { window.reads++; };
  Object.defineProperties(wallet, {
    accounts:{value:accounts}, state:{get:()=>accounts.length?'unlocked':'empty'},
    unlocked:{get:()=>!!accounts.length}, backedUp:{value:true},
  });
  Object.defineProperties(enlisting, {
    current:{get:()=>ticket}, running:{get:()=>ticket?.status==='running'},
  });
  function chief(n, name) {
    const planetId = '2-'+n, king = {id:'5-'+n,typeId:1,type:typeOf(1),health:6,built:true,online:true,ambit:'land',defenders:[]};
    return {playerId:'1-'+n,name,account:0,planetId,fleetId:'9-'+n,readAt:Date.now(),online:true,
      fleet:{commandStruct:king.id,locationId:planetId,status:'onStation',landSlots:'2'},
      planet:{Planet:{id:planetId,owner:'1-'+n,landSlots:'3'},gridAttributes:{ore:'8'}},
      structs:new Map([[king.id,king]]),ore:n===11?0:4,lastAction:99,readHeight:100,
      capacity:20000000n,connectionCapacity:0n,load:0n,structsLoad:0n,alpha:0n,retained:0n};
  }
  const me = chief(11, 'Juniper'), rival = chief(22, 'Prickle');
  const job = (name,status,extra={}) => ({
    playerId,id:name,label:name,account:0,signer:address,status,updatedAt:Date.now(),
    msgs:[{typeUrl:'/structs.structs.Msg'+name,value:{creator:address,fleetId:me.fleetId}}],...extra,
  });
  window.show = phase => {
    if (!accounts.length) accounts.push(paw);
    txq.jobs = [];
    if (phase==='waiting' || phase==='resumed') {
      ticket = {index:0,status:'running',name:paw.label,guildName:'Cherry',steps:['WAIT CLAN'],resumed:phase==='resumed'};
    } else if (phase==='chief' || phase==='emptyMap') {
      welcomeFestival(playerId);
      paw.playerId = playerId;
      empire.players.set(playerId,{...me,planetId:'',planet:null,fleet:null,structs:new Map()});
    } else if (phase==='miss') {
      ticket.status='done';
      empire.players.delete(playerId);
    } else if (['waitingRoam','signing','pending','success'].includes(phase)) {
      ticket.status='done';
      txq.jobs=[job('PlanetExplore',phase==='waitingRoam'?'queued':phase)];
    } else if (phase==='den') {
      empire.players.set(playerId,me);
      empire.players.set(rival.playerId,rival);
    } else if (phase==='charge' || phase==='beat') {
      txq.jobs=[job('StructBuildInitiate','waiting',{waitReason:phase==='charge'?'charging 2/5':'next bell'})];
    } else if (['failed','unfinished','retreat','defeat','empty','loot'].includes(phase)) {
      const status = {retreat:5,defeat:1,unfinished:2}[phase] ?? 3;
      const events = [{type:'EventRaid',data:{fleetId:me.fleetId,planetId:rival.planetId,status}}];
      if (phase==='loot') events.push({type:'EventOreTheft',data:{thiefPlayerId:playerId,victimPlayerId:rival.playerId,amount:'4'}});
      txq.jobs=[job(phase==='retreat'?'FleetMove':'PlanetRaidComplete',phase==='failed'?'failed':'success',
        {height:phase==='loot'?201:200,events})];
    } else if (phase!=='preview' && phase!=='paw') throw Error('Unknown fixture '+phase);
    wallet.emit();
    txq.emitLocal();
    empire.emit();
  };
}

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
      await p.eval('('+fixtures.toString()+')()');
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
      await check('Each pounce');
      await shot('cost');
      await tap('.tactic-choice');
      assert.equal(await p.eval(q('.tactic-sheet')+'.open'),false);
      for (const [phase,text] of [['failed','SEND PACK'],['unfinished','SEND PACK'],['retreat','RETREAT CONFIRMED'],['defeat','RAID LOST'],['empty','EMPTY DEN'],['loot','+4 SHARDS']]) {
        await p.eval('location.hash="#/den"'); await wait(q('.den-view'));
        await show(phase); await prowl(); await check(text);
        await wait('!document.querySelector(".wipe")');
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
      console.error(width,e.message,p.exceptions.slice(0,1));
      process.exitCode=1;
      break;
    } finally { await p.close(); }
  }
} finally { await browser.close(); }
process.exit(process.exitCode??0);
