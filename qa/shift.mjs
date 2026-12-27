// node qa/shift.mjs [loopback Vite URL]. Synthetic accounts only. No signing or orders.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome,sleep } from './lib/cdp.mjs';
import { fixtures } from './lib/chiefs.mjs';

const base = new URL(process.argv[2] || 'http://127.0.0.1:5193/');
assert(base.protocol==='http:' && ['127.0.0.1','localhost'].includes(base.hostname));

async function scenarios({me,rival,paw,job,load,typeOf,txq,empire}) {
  const {live}=await load('chain/live'), {pow}=await load('pow/pow'), {leader}=await load('core/leader');
  const {dailyLead}=await load('game/shift-live'), {renameKin}=await load('game/kin-bonds');
  const {wallet}=await load('wallet/wallet');
  // Jobs are static examples. The background pump must never attempt them
  // or discard them for lacking real signing metadata between assertions.
  txq.step=async()=>false;
  window.dailyHint=()=>dailyLead(me);
  window.nick=()=>renameKin(me.playerId,'5-15','Cinnamon-Swirl');
  window.show('chief');
  localStorage.setItem('furrency.path.done.'+me.playerId,'1');
  const clock = Date.UTC(2026,11,26,20,15), deadline = Date.UTC(2026,11,27)/1000;
  let now = clock;
  live.now=()=>now;
  const book = {};
  pow.rig=id=>book[id]??null;
  pow.save=pow.submit=()=>{ window.orders++; throw Error('Unexpected order or preference'); };
  const king = me.structs.get('5-11');
  let full = false;
  window.turn = () => {
    now = deadline*1000;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  window.shift = phase => {
    const offset=phase==='skipped'?3:phase==='tomorrow' ? 1 : phase==='growing'?-1:0;
    const last=['sixth','heating','sent','unpaid','settled'].includes(phase);
    now = clock+offset*86400000;
    Object.assign(live,{height:101,lastBlockAt:Date.now(),state:phase==='offline'?'down':'live'});
    if (phase==='linking') Object.assign(live,{height:0,lastBlockAt:0,state:'connecting'});
    leader.isLeader=true;
    window.locked=phase==='locked';
    paw.playerId=phase==='switch' ? rival.playerId : me.playerId;
    Object.assign(pow.settings,{enabled:phase!=='paused',autoSubmit:phase!=='manual'});
    pow.tasks.clear();
    if (phase==='switch') { window.show('den'); return; }
    const holding = ['new','calling','callUnknown','growing','settled','unpaid','raided'].includes(phase) ? 0 :
      phase==='paid'?3:last?1:2;
    Object.assign(me,{alpha:phase==='settled'?2000000n:1000000n,retained:250000n,ore:holding,online:true,
      capacity:phase==='low'?700000n:20000000n,load:500000n,structs:new Map([[king.id,king]])});
    me.planet.gridAttributes.ore=String(phase==='paid'?5:6);
    me.fleet.status=phase==='away'?'away':'onStation';
    const jobs = [];
    if (['calling','callUnknown'].includes(phase)) {
      const queued=job('StructBuildInitiate',phase==='calling'?'waiting':'failed',{waitReason:'charging 1/5'});
      if (phase==='callUnknown') queued.unknown={next:115,every:10};
      queued.msgs[0].value.structTypeId='14'; jobs.push(queued);
    }
    for (const typeId of phase==='growing'?[14]:holding || last || phase==='raided' ? [14,15] : []) {
      // Give the raided crew their own IDs. Their partial credit cannot
      // become a second (final) step in the same UTC window.
      const freshForge=typeId===15 && ['callIdle','callWait','callHeld','forgeReady'].includes(phase);
      const id='5-'+(freshForge?55:phase==='raided'?typeId+20:typeId), type=typeOf(typeId), mine=typeId===14;
      const online=!mine && ['paused','wait','active','manual','pending','claimUnknown','heating','sent'].includes(phase);
      const won=mine ? ['paid','full'].includes(phase) || last : phase==='settled' || phase==='unpaid';
      const progress=offset>0 || won || freshForge ? 0 : phase==='growing'?1:mine?2:last?5:4;
      const solvedToday=phase==='growing'||phase==='raided'||won;
      const nextStep=progress+1, required=mine?3:6;
      me.structs.set(id,{id,typeId,type,built:true,online,health:type.maxHealth,locationId:me.planetId,
        ambit:'land',slot:typeId-14,defenders:[]});
      if (!mine && ['callIdle','callWait','callHeld'].includes(phase)) {
        me.structs.get(id).built=false;
        Object.assign(live,{blockTime:1.5,steadyBlockTime:1.5});
        pow.tasks.set('call:'+id,{id:'call:'+id,playerId:me.playerId,objectId:id,kind:'build',
          blockStart:93,range:100,firstLegal:129,best:phase==='callIdle'?null:{score:1n},status:'idle',label:'HOWL · CALL',
          holdUntil:phase==='callHeld' ? 150 : undefined, hashes:0,rate:0,workers:0});
        continue;
      }
      book[id]=phase==='missing' ? null : {playerId:me.playerId,height:100+offset,structId:id,
        planetId:me.planetId,kind:mine?'mine':'refine',required,progress,nextStep,solvedToday,online,attempt:'1',
        activation:phase==='raid'?'under_raid':'',submission:'',deadline:deadline+offset*86400,
        job:online ? {step:nextStep} : null};
      if (online) {
        const ready = ['manual','wait'].includes(phase);
        pow.tasks.set(id,{id,playerId:me.playerId,objectId:id,kind:'refine',limit:1n,range:0,
          best:ready ? {score:1n} : null, firstLegal:phase==='wait'?120:100, status:phase==='active'||phase==='heating'?'hashing':'idle',
          label:'HOWL · FORGE', deadline,hashes:0,rate:0,workers:0,blockStart:98});
        if (phase==='pending'||phase==='claimUnknown'||phase==='sent') {
          const j=job('StructOreRefineryComplete',phase==='claimUnknown'?'failed':'pending');
          if (phase==='claimUnknown') j.unknown={next:110,every:10};
          j.msgs[0].value.structId=id;
          jobs.push(j);
        }
      }
      if ((phase==='queued'||phase==='unknown') && mine) {
        const j=job('StructActivate',phase==='queued'?'queued':'failed',{waitReason:'next bell'});
        if (phase==='unknown') j.unknown={next:110,every:10};
        j.msgs[0].value.structId=id; jobs.push(j);
      }
      if (won && phase!=='full' && (mine || phase!=='unpaid')) {
        const receipt=job(mine?'StructOreMinerComplete':'StructOreRefineryComplete','success',{height:99,events:[{type:'EventProduction',
          data:{action:'credited',creditedStep:required,payout:true,window:{deadline:String(deadline)},production:{required}}}]});
        receipt.msgs[0].value.structId=id; jobs.push(receipt);
      }
      if (phase==='old') pow.book.set('rig:'+id,{tries:1,stale:true,readAt:40});
      else pow.book.delete('rig:'+id);
    }
    if (phase==='crowd') full = true;
    if (full) for (const typeId of [2,3,5,8]) {
      const id='5-'+typeId,type=typeOf(typeId);
      me.structs.set(id,{id,typeId,type,health:type.maxHealth,built:true,online:true,locationId:me.fleetId,
        ambit:'land',slot:typeId-1,defenders:[]});
    }
    // Populate the disposable page atomically. No intermediate empty queue.
    empire.players.set(me.playerId,me); empire.players.set(rival.playerId,rival);
    for (const j of jobs) {
      j.label=j.id.includes('Build')?'CALL · DIG MOLE':j.id.includes('Activate')?'WAKE · DIG MOLE':'HOWL · DAILY';
      j.updatedAt-=10000;
    }
    txq.jobs=jobs;
    // Trigger the same scrapbook catch-up as restoring a Paw after a settlement.
    if (phase==='settled') wallet.emit();
    empire.emit(); txq.emitLocal();
  };
  window.mark = {};
  document.addEventListener('click',e=>{
    const start=performance.now();
    if (e.target.closest('.den-daily')) {
      new MutationObserver((_,o)=>{
        if (!document.querySelector('.ds-art[width]')) return;
        o.disconnect();
        requestAnimationFrame(()=>requestAnimationFrame(()=>mark.open=Math.round(performance.now()-start)));
      }).observe(document.body,{attributes:true,subtree:true,attributeFilter:['width']});
    }
    if (e.target.closest('.ds-cta')) requestAnimationFrame(()=>requestAnimationFrame(()=>mark.choice=Math.round(performance.now()-start)));
  },true);
}

const browser=await launchChrome({gpu:true,extraArgs:['--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']});
try {
  for (const [w,h] of [[320,568],[568,320],[390,844],[1340,830]]) {
    if (process.env.SHIFT_WIDTH && w!==Number(process.env.SHIFT_WIDTH)) continue;
    const p=await browser.newPage({isolated:true,width:w,height:h});
    const keys=w>900;
    await p.setViewport(w,h,{mobile:!keys,scale:w===390?2:1});
    if (w===390) await p.send('Emulation.setCPUThrottlingRate',{rate:4});
    if (keys || w===320) await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
      window.WebSocket=class extends EventTarget { close(){} send(){} };
      const read=window.fetch;
      window.fetch=(input,opts)=>{
        const r=new Request(input,opts);
        if(new URL(r.url).origin!==location.origin || r.method!=='GET' || r.url.includes('/__relay/'))
          return Promise.reject(new Error('Offline fixture'));
        return read(r);
      };
    `});
    const wait=expr=>p.waitFor(expr,{timeout:10000,every:45});
    const q=sel=>'document.querySelector('+JSON.stringify(sel)+')';
    const word=txt=>wait(q('.den-shift')+'?.innerText.includes('+JSON.stringify(txt)+')');
    const shot=async name=>{if (process.env.SHIFT_SHOTS) await p.screenshot(join(process.env.SHIFT_SHOTS,w+'-'+name+'.png'));};
    const phase=async key=>{await p.eval('shift('+JSON.stringify(key)+')');await sleep(50);};
    const tap=async sel=>{
      await wait(q(sel)+' && !document.querySelector(".wipe")');
      if(keys) {
        const selected='document.activeElement==='+q(sel);
        for(let i=0;i<40&&!await p.eval(selected);i++) await p.key('Tab');
        assert(await p.eval(selected),'Tab to '+sel);
        await p.key('Enter');
      } else {
        const [x,y,visible]=await p.eval(`
          const el=${q(sel)};
          el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
          const b=el.getBoundingClientRect(), x=b.left+b.width/2,y=b.top+b.height/2;
          return [x,y,el.contains(document.elementFromPoint(x,y))];
        `);
        assert(visible,sel+' covered at '+w);
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }
      await sleep(100);
    };
    const close=async()=>{await p.key('Escape');await wait('!'+q('.den-shift'));};
    const open=async()=>{await tap('.den-daily');await wait(q('.ds-art[width]')+' && mark.open');};
    const fits=async()=>assert.deepEqual(await p.eval(`[...document.querySelectorAll('.ds-work,.ds-scroll,.den-shift,.ds-body,.ds-cta,.den-daily,.dm-board,.dm-rails,.dm-slots,.dm-gold')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className)`),[]);
    try {
      await p.goto(base+'#/den');
      await wait('!document.querySelector("#boot") && document.querySelector(".den-drill")');
      await p.eval('document.fonts.ready.then(()=>true)');
      await p.eval('('+fixtures.toString()+')('+scenarios.toString()+')');
      await phase('new'); await shot('home'); await open(); await word('CALL MOLE FIRST');
      const first=await p.eval('mark.open');
      await fits(); await shot('new');
      assert.equal(await p.eval('dailyHint().done'),0);
      await tap('.ds-switch');
      await wait(q('.dm-tile'));
      const title=await p.eval(q('.dm-heading h3')+'.textContent');
      await sleep(250);
      await fits(); await shot('mail');
      const rail=q('.dm-tile')+'.getAttribute("aria-label")';
      const before=await p.eval(rail);
      await tap('.dm-tile');
      assert.notEqual(await p.eval(rail),before);
      for(let i=0;i<13 && !await p.eval('!!'+q('.dm-end'));i++) await tap('.dm-help');
      await word('DELIVERED!');
      await sleep(600);
      assert(!await p.eval('!!'+q('.dm-punch')));
      assert.equal(await p.eval('dailyHint().done'),1);
      await fits(); await shot('delivered');
      await tap('.ds-switch');
      await tap('[data-action="call"]');
      await wait(q('.den-dialog .callcard')+' && !'+q('.den-shift')); await shot('picker');
      await p.key('Escape'); await wait('!'+q('.den-dialog')); await open();
      for (const [key,text] of [['calling','PULSE 1/5'],['callUnknown','UNCONFIRMED'],['growing','STEP CREDITED'],['back','2/3']]) {
        await phase(key); await word(text); await fits(); await shot(key);
      }
      await word('4/6'); await word('6 days in a row · 2 steps left');
      await close(); await shot('alerts');
      const alerts=await p.eval(q('.omens')+'.innerText');
      assert.match(alerts,/2\/3 DONE/); assert.match(alerts,/4\/6 DONE/);
      await p.eval('nick()'); await phase('crowd'); await tap('.den-pack [data-key="5-15"]');
      const saved=await p.eval('[document.querySelector(".den-pack ul").scrollLeft,document.querySelector(".den-pack ul").scrollTop]');
      await shot('selected'); await open(); await close();
      assert(await p.eval(q('.den-pack [data-key="5-15"]')+'.ariaPressed==="true"'));
      assert.deepEqual(await p.eval('[document.querySelector(".den-pack ul").scrollLeft,document.querySelector(".den-pack ul").scrollTop]'),saved);
      await open();
      if (w<556) assert.equal(await p.eval(q('.ds-work')+'.dataset.worker'),'15','Show an exposed shard first');
      await word('Cinnamon-Swirl'); await fits(); await shot('nickname');
      await tap('[data-worker="14"] .ds-cta');
      await wait(q('.den-pack [data-key="5-14"]')+'.ariaPressed==="true" && !'+q('.den-shift'));
      await open();
      await phase('callIdle'); await word('WAITING TO HOWL · ~'); await fits(); await shot('estimate');
      await phase('callWait'); await word('WAITING TO SEND · ~40S'); await fits(); await shot('solved');
      await phase('callHeld'); await word('WAITING TO SEND');
      assert(!await p.eval(q('.den-shift')+'.innerText.includes("~40S")'));
      await phase('forgeReady'); await word('Wake me six days in a row'); await fits();
      for (const [key,text] of [['queued','NEXT BEAT'],['unknown','UNCONFIRMED'],['low','Short by 300'],['locked','PAW LOCKED'],['raid','UNDER PROWL'],['away','pack is away'],['paused','HOWL PAUSED'],['wait','WAITING TO SEND'],['active','HOWLING HERE'],['pending','SENT'],['claimUnknown','UNCONFIRMED'],['manual','AUTO CLAIM OFF']]) {
        await phase(key); await word(text); await fits();
        if (key==='wait') await word('WAITING TO SEND · ~25S');
        if (key==='locked') {
          assert(!await p.eval(q('.den-shift')+'.innerText.includes("Cinnamon-Swirl")'));
          assert(await p.eval(q('.ds-switch')+'.disabled'));
          assert.equal(await p.eval('dailyHint()'),null);
        }
        if (['low','away','manual','active'].includes(key)) await shot(key);
      }
      await tap('[data-action="howl"]'); await wait(q('.howl:not([hidden])'));
      await tap('.howl .yellow'); await wait(q('.ask')); await p.key('Escape'); await wait('!'+q('.ask'));
      await p.key('Escape'); await wait(q('.howl[hidden]'));
      await phase('back'); await open(); await phase('old'); await word('CHECKING TODAY');
      assert(!await p.eval(q('.omens')+'.innerText.includes("WAKE")'));
      await phase('missing'); await word('CHECKING TODAY');
      await phase('raided'); await word('No shards left'); await word('another shard'); await fits(); await shot('raided');
      await phase('linking'); await word('Checking your Den'); await word('CHECKING TODAY');
      await phase('offline'); await word('LINK DOWN'); await shot('offline');
      assert.equal(await p.eval('dailyHint()'),null);
      assert(!await p.eval(q('.den-shift')+'.innerText.includes("2/3")'));
      const reads=await p.eval('window.reads');
      await tap('[data-action="read"]'); await word('Still waiting');
      assert.equal(await p.eval('window.reads'),reads+1);
      await phase('full'); await word('RUN COMPLETE');
      assert(!await p.eval(q('.den-shift')+'.innerText.includes("SHARD RECEIVED")'));
      await phase('paid'); await word('SHARD RECEIVED'); await shot('paid');
      assert.equal(await p.eval('dailyHint().done'),2);
      await tap('.ds-switch'); await tap('.dm-punch');
      await word('TICKET STAMPED!'); await fits(); await shot('stamped');
      await tap('.dm-slots button:not(:disabled)'); await word('STAMPED '); await tap('.ds-switch');
      await p.eval('window.count=0;new MutationObserver(m=>count+=m.length).observe(document.querySelector(".den-shift"),{attributes:true,subtree:true,childList:true,characterData:true})');
      await sleep(2200);
      assert.equal(await p.eval('count'),0);
      await p.eval('turn()'); await word('CHECKING TODAY');
      assert(!await p.eval(q('.den-shift')+'.innerText.includes("SHARD RECEIVED")'));
      assert(!await p.eval(q('.omens')+'.innerText.includes("WAKE")'));
      await phase('tomorrow'); await word('FRESH RUN'); await shot('newday');
      await word('Back to the first step');
      assert.equal(await p.eval(q('[data-worker="15"] .ds-name b')+'.textContent'),'0/6 DONE');
      await tap('.ds-switch'); await wait(q('.dm-tile')); assert.equal(await p.eval('dailyHint().done'),0);
      assert.notEqual(await p.eval(q('.dm-heading h3')+'.textContent'),title);
      assert.equal(await p.eval('document.querySelectorAll(".dm-slots button:enabled").length'),1);
      await fits(); await shot('new-route');
      await phase('skipped'); await word('READY TO WAKE');
      assert.equal(await p.eval('dailyHint().done'),0);
      assert(!await p.eval('!!'+q('.dm-tile')));
      await phase('switch'); await wait('!'+q('.den-shift')); await open(); await word('PRICKLE'); await shot('switch');
      assert(!await p.eval(q('.den-shift')+'.innerText.includes("JUNIPER")'));
      assert.equal(await p.eval('dailyHint()'),null);
      await tap('.ds-switch'); await wait(q('.dm-tile'));
      assert(!await p.eval('!!'+q('.dm-slots button:not(:disabled)')));
      await close(); await phase('sixth');
      await p.eval('location.hash="#/den/daily"');
      await word('Last forge!'); await word('6 days in a row · 1 step left');
      assert.equal(await p.eval('dailyHint().title'),'Last forge today');
      await wait(q('.ds-art[width]')); await fits(); await shot('sixth');
      for(const [key,text] of [['heating','HOWLING HERE'],['sent','SENT'],['unpaid','RUN COMPLETE']]) {
        await phase(key); await word(text);
        assert(!await p.eval(q('.den-shift')+'.innerText.includes("ALPHA RECEIVED")'));
        assert(!await p.eval('!!'+q('.ds-gold')));
        assert.notEqual(await p.eval('dailyHint().title'),'Your gold pass');
      }
      await phase('settled'); await word('Both Kin finished'); await word('ALPHA RECEIVED');
      assert.equal(await p.eval('dailyHint().title'),'Your gold pass');
      await shot('settled');
      await tap('.ds-gold'); await word('MY FIRST RECORDED FORGE');
      assert.equal(await p.eval(q('.dm-gold a')+'.hash'),'#/book/forge-99');
      assert.notEqual(await p.eval('dailyHint().title'),'Your gold pass');
      await sleep(160); await fits(); await shot('gold');
      await tap('.dm-gold button'); await wait(q('.ds-keepsake'));
      assert(!await p.eval('!!'+q('.ds-gold')));
      await tap('.ds-links button'); await wait('!'+q('.den-shift')+' && '+q('.den-day')+'.offsetWidth');
      await tap('.den-day'); await word('SHARD RECEIVED'); await close();
      await p.eval('location.hash="#/den/1-22"'); await wait(q('.den-pack')+'?.textContent.includes("PRICKLE")');
      assert(!await p.eval('!!document.querySelector(".den-day,.den-daily,.den-job,.daily-run,.den-shift")'));
      assert.deepEqual(p.exceptions,[]);
      assert.equal(await p.eval('orders'),0);
      assert(!p.requests.some(r=>r.method==='POST'));
      console.log(w+'×'+h,keys?'keyboard':'touch','Daily, route, tickets, nickname, 2 Chiefs, spectator, review, payout, gold pass, rollover and idle passed',
        {first,...await p.eval('mark'),idleMutations:0});
    } catch(e) {
      console.error(w,e.stack,p.exceptions.slice(0,2),await p.eval('document.querySelector(".den-shift")?.innerText || document.body.innerText.slice(0,700)'));
      await shot('error').catch(()=>{});
      process.exitCode=1; break;
    } finally { await p.close(); }
  }
} finally { await browser.close(); }
process.exit(process.exitCode??0);
