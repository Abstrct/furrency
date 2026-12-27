// node qa/kin-bonds.mjs [loopback dev URL]. Synthetic, offline and order-blocked.
// Optional DEN_SHOTS=/path/to/existing-dir records the responsive cards.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { fixtures } from './lib/chiefs.mjs';

const app = new URL(process.argv[2] || 'http://127.0.0.1:5193/');
assert(app.protocol === 'http:' && ['127.0.0.1','localhost'].includes(app.hostname));

async function setup({me,rival,paw,job,load,typeOf,txq,empire}) {
  const {live}=await load('chain/live'), {pow}=await load('pow/pow'), {leader}=await load('core/leader');
  pow.schedule=()=>{};
  pow.save=pow.submit=()=>{window.orders++; throw Error('Unexpected device action');};
  leader.isLeader=true;
  show('chief');
  const kin=(id,typeId,slot,online=true)=>{
    const type=typeOf(typeId);
    me.structs.set(id,{id,typeId,type,slot,online,built:true,health:type.maxHealth,defenders:[],
      locationId:type.category==='planet'?me.planetId:me.fleetId,ambit:'land'});
  };
  kin('5-30',8,0); kin('5-31',8,1); kin('5-33',14,0,false);
  // Same ID in a synthetic second profile to exercise owner scoping.
  rival.structs.set('5-30',{...me.structs.get('5-30'),locationId:rival.fleetId});
  Object.assign(live,{height:100,lastBlockAt:Date.now(),state:'live'});
  empire.players.set(me.playerId,me);
  empire.players.set(rival.playerId,rival);
  const record=(name,height,values,status='success')=>{
    const j=job('Struct'+name,status,{height});
    Object.assign(j.msgs[0].value,values); return j;
  };
  const crew={type:'EventFleet',data:{id:me.fleetId,owner:me.playerId,commandStruct:'5-11',status:'onStation'}};
  txq.jobs=[
    job('PlanetRaidComplete','success',{height:97,events:[crew,{type:'EventRaid',data:{fleetId:me.fleetId,status:'raidSuccessful'}}]}),
    job('FleetMove','success',{height:92,msgs:[{typeUrl:'/qa.MsgFleetMove',value:{fleetId:me.fleetId,destinationLocationId:rival.planetId}}],
      events:[{...crew,data:{...crew.data,status:'away'}},{type:'EventRaid',data:{fleetId:me.fleetId,status:'initiated',planetId:rival.planetId}}]}),
    job('PlanetExplore','success',{height:78,msgs:[{typeUrl:'/qa.MsgPlanetExplore',value:{playerId:me.playerId}}],events:[crew]}),
    record('Attack',94,{operatingStructId:'5-30',targetStructId:'5-31'}),
    record('BuildComplete',80,{structId:'5-30'}),
    record('DefenseSet',95,{defenderStructId:'5-30',protectedStructId:'5-31'},'pending'),
  ];
  window.owner=(first)=>{
    paw.playerId=first?me.playerId:rival.playerId;
    empire.emit();
  };
  window.tick=()=>empire.emit();
  window.lockDen=on=>{window.locked=on; empire.emit();};
  window.sendLetter=()=>{
    const at=Date.now();
    localStorage.setItem('furrency.homecoming.v1.mail.'+me.playerId,JSON.stringify({
      from:at-250000,at,height:100,ore:0,alpha:'0',arrived:[],missing:[],
    }));
    empire.emit();
  };
  window.quota=()=>{
    const save=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v) {
      if (k.startsWith('furrency.kin.')) throw new DOMException('Full','QuotaExceededError');
      return save.call(this,k,v);
    };
  };
  owner(true);
}

const browser=await launchChrome({gpu:true,extraArgs:['--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']});
try {
  for (const [width,height] of [[320,480],[320,568],[568,320],[390,844],[1360,820]]) {
    const p=await browser.newPage({isolated:true,width,height}),mobile=width<800;
    const q=sel=>'document.querySelector('+JSON.stringify(sel)+')';
    const ready=sel=>p.waitFor(q(sel)+' && !document.querySelector(".wipe")',{timeout:6500,every:45});
    const shot=async name=>{
      if (process.env.DEN_SHOTS) await p.screenshot(join(process.env.DEN_SHOTS,width+'-'+(height===480?'short-':'')+name+'.png'));
    };
    const tap=async sel=>{
      await ready(sel);
      const [x,y,visible]=await p.eval(`
        const e=${q(sel)};
        if (e.matches('[data-key]')) e.scrollIntoView({block:'nearest',inline:'center',behavior:'instant'});
        const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        return [x,y,e.contains(document.elementFromPoint(x,y))];`);
      assert(visible,sel+' covered at '+width+' '+[x,y]);
      if (mobile) {
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await p.click(x,y);
      await sleep(115);
    };
    const kin=id=>'.den-pack [data-key="5-'+id+'"]';
    const fits=async ()=>{
      const clipped=await p.eval(`[...document.querySelectorAll('.kb-dialog,.kb-choice,.kb-friend,.kb-edit,.kb-play,.den-homecoming')]
        .filter(e=>e.scrollWidth>e.clientWidth+1 || e.scrollHeight>e.clientHeight+1)
        .map(e=>[e.className,e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight])`);
      assert.deepEqual(clipped,[],'cropped at '+width+': '+JSON.stringify(clipped));
      const tiny=await p.eval(`[...document.querySelectorAll('.kb-dialog button,.kb-dialog input')]
        .filter(e=>e.offsetWidth && Math.min(e.offsetWidth,e.offsetHeight)<40)
        .map(e=>[e.className,e.offsetWidth,e.offsetHeight])`);
      assert.deepEqual(tiny,[],'small controls at '+width+': '+JSON.stringify(tiny));
    };
    try {
      await p.setViewport(width,height,{mobile,scale:width===390?2:1});
      if (width===320) await p.emulateMedia({'prefers-reduced-motion':'reduce'});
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
      const setupPaw=async(locked=false)=>{
        await ready('.den-drill');
        assert(!await p.eval('!!'+q('.kb-open,.den-homecoming')));
        await p.eval('document.fonts.ready.then(()=>true)');
        if (locked) await p.eval('window.locked=true');
        await p.eval('('+fixtures.toString()+')('+setup.toString()+')');
        if (locked) {
          await ready(kin(30));
          assert(!await p.eval('!!'+q('.den-homecoming')));
          assert(!await p.eval('document.body.textContent.includes("Honey Bear")'));
          await p.eval('lockDen(false)');
        }
        await ready('.den-homecoming[href="#/homecoming"]');
      };
      await p.goto(app.href+'#/den'); await setupPaw(); await sleep(440);
      await p.eval('sendLetter()'); await ready('.den-homecoming[data-unread=true]');
      await shot('den'); await tap('.den-homecoming'); await ready('.homecoming');
      await tap('.homecoming [href="#/den"]');
      await ready('.den-homecoming[data-unread=false]');
      await tap(kin(11)); await tap('.kb-open'); await ready('.kb-dialog[open]');
      await tap('.kb-deeds');
      assert.match(await p.eval(q('.kb-history')+'.textContent'),/Led us homeBeat 97Led the packBeat 92Found our DenBeat 78/);
      await fits(); await shot('leader');
      if (height>=750) assert(await p.eval(`const e=${q('.kb-history')};return e.scrollHeight<=e.clientHeight`),'leader history clipped');
      await p.key('Escape'); await sleep(180);
      await tap(kin(30)); await shot('selected'); await tap('.kb-open');
      await ready('.kb-dialog[open]'); await shot('friends'); await fits();
      const quirk=await p.eval(q('.kb-label small')+'.textContent');
      await tap('.kb-edit');
      await p.eval(q('#kb-name')+'.value="<bad>"; tick()'); await tap('.kb-save');
      assert(await p.eval('!!'+q('#kb-name[aria-invalid=true]')));
      await shot('edit'); await fits();
      if (height<510) {
        await p.eval(q('#kb-name')+'.value="WWWWWWWWWWWWWW"'); await tap('.kb-save');
        await shot('long'); await fits();
        await tap('.kb-edit'); await fits();
      }
      await p.eval(q('#kb-name')+'.value="Honey Bear"'); await tap('.kb-save');
      assert.equal(await p.eval(q('.kb-label h2')+'.textContent'),'Honey Bear');
      await tap('.kb-friend');
      await ready('.kb-choice[data-pin="1"][aria-pressed=true]');
      await tap('.kb-choice[data-pin="2"]');
      assert.match(await p.eval(q('.kb-progress')+'.textContent'),/2 more/);
      await sleep(90); await tap('.kb-play'); await sleep(170); await tap('.kb-pet');
      await tap('.kb-choice[data-pin="2"]');
      await ready('.kb-choice[data-pin="2"][aria-pressed=true]');
      assert.equal(await p.eval(q('.kb-total b')+'.textContent'),'3');
      // Centering a portrait (for example through assistive navigation)
      // must not scroll the top of the speech bubble behind its frame.
      assert(await p.eval(`
        const hero=${q('.kb-hero')}, line=${q('.kb-line')};
        ${q('.kb-friend')}.scrollIntoView({block:'center',behavior:'instant'});
        return line.getBoundingClientRect().top>=hero.getBoundingClientRect().top+3;
      `),'Speech bubble cropped at '+width);
      await sleep(655); await shot('pin'); await fits();
      await tap('.kb-deeds');
      assert.match(await p.eval(q('.kb-history')+'.textContent'),/PouncedBeat 94Answered the callBeat 80$/);
      assert.match(await p.eval(q('.kb-line')+'.textContent'),/daisies/);
      await shot('deeds'); await fits();
      await tap('.kb-history button:nth-child(2)');
      assert.match(await p.eval(q('.kb-line')+'.textContent'),/socks/);
      await p.key('Escape'); await sleep(150);
      await ready('.kb-open .kb-pin');
      assert(await p.eval(q(kin(30))+'.textContent.includes("Honey Bear")'));
      await shot('pinned');
      await tap('.kb-open');
      if (!mobile) {
        await tap('.kb-edit');
        await p.eval(q('#kb-name')+'.value="Mistake"');
        await p.key('Escape'); await sleep(130);
        assert(await p.eval('document.activeElement==='+q('.kb-edit')));
        assert.equal(await p.eval(q('.kb-label h2')+'.textContent'),'Honey Bear');
      }
      await p.eval('lockDen(true)');
      assert(!await p.eval('!!'+q('.kb-dialog,.den-homecoming,.kb-open,.kb-pin')));
      assert(!await p.eval('document.body.textContent.includes("Honey Bear")'));
      await p.eval('lockDen(false)'); await ready('.den-homecoming');
      assert(await p.eval(q(kin(30))+'.textContent.includes("Honey Bear")'));
      await tap(kin(31)); await tap('.kb-open');
      assert.notEqual(await p.eval(q('.kb-label small')+'.textContent'),quirk);
      assert.equal(await p.eval(q('.kb-total b')+'.textContent'),'0');
      assert.equal(await p.eval(q('.kb-deeds')+'.textContent'),'DEEDS · 0');
      await tap('.kb-quit'); await tap(kin(33)); await tap('.kb-open');
      assert(await p.eval('!!'+q('.kb-play:disabled')));
      await p.eval('quota()'); await tap('.kb-pet'); await ready('.kb-temp');
      await shot('quota'); await tap('.kb-edit'); await p.eval('owner(false)');
      assert(!await p.eval('!!'+q('.kb-dialog')));
      assert(!await p.eval('document.body.textContent.includes("Honey Bear")'));
      await p.eval('owner(true)');
      await p.eval('location.hash="#/den/1-22"'); await ready('.den-summary');
      await tap(kin(30));
      assert(!await p.eval('!!'+q('.kb-open,.den-homecoming,.den-pet')));
      assert(!await p.eval('document.body.textContent.includes("Honey Bear")'));
      assert.equal(await p.eval('orders'),0);
      if (width===390) {
        await p.goto(app.href+'?reload#/den'); await setupPaw(true); await tap(kin(30)); await tap('.kb-open');
        assert.equal(await p.eval(q('.kb-label h2')+'.textContent'),'Honey Bear');
        await ready('.kb-choice[data-pin="2"][aria-pressed=true]');
        assert.equal(await p.eval(q('.kb-total b')+'.textContent'),'3');
      }
      assert.deepEqual(p.exceptions,[]);
      assert.equal(await p.eval('orders'),0);
      assert(!p.requests.some(r=>r.method==='POST'));
      console.log(width+'×'+height,'passed');
    } catch(e) {
      await shot('error').catch(()=>{});
      console.error(width,e,await p.eval('document.body.innerText.slice(-470)').catch(()=>''),p.exceptions.slice(0,1));
      process.exitCode=1;
      break;
    } finally { await p.close(); }
  }
} finally { await browser.close(); }
process.exit(process.exitCode??0);
