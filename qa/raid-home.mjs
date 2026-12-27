// node qa/raid-home.mjs [loopback Vite URL] [width]
// Synthetic pack and queue. Even the deliberate retreat stops at a spy
// before the action API. The fixture forbids queue insertion and signing.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { fixtures } from './lib/chiefs.mjs';

const base=new URL(process.argv[2]||'http://127.0.0.1:5193/');
assert(base.protocol==='http:' && ['localhost','127.0.0.1'].includes(base.hostname));
const sizes=[[320,568],[568,320],[390,844],[1340,830]].filter(([w])=>!process.argv[3] || w===Number(process.argv[3]));
assert(sizes.length);
const shots=process.env.RAID_HOME_SHOTS;

// Mutate the same objects as well as switching profiles. This catches
// confirmations that capture a live player proxy instead of the trip IDs.
async function attach({me,rival,paw,job,load,txq,empire}) {
  const {act}=await load('game/actions'), {pow}=await load('pow/pow'), {wallet}=await load('wallet/wallet');
  const {lcd}=await load('chain/lcd');
  const {live}=await load('chain/live');
  Object.assign(live,{height:100,lastBlockAt:Date.now(),state:'live'});
  lcd.fleet=async id=>{
    const p=id===me.fleetId?me:rival;
    return {...p.fleet,id,owner:p.playerId,locationListForward:''};
  };
  const sent=[];
  const order=(type,status,extra={})=>job(type,status,{
    label:type==='FleetMove'?'PACK':'SNATCH',
    source:type==='FleetMove'?'you':'pow',
    msgs:[{typeUrl:'/structs.structs.Msg'+type,value:{
      fleetId:me.fleetId,destinationLocationId:type==='FleetMove'?rival.planetId:undefined,
    }}],...extra,
  });
  const queue=(...entries)=>{txq.jobs=entries; txq.emitLocal();};
  act.fleetMove=(who,destination)=>{
    sent.push([who.playerId,who.fleetId,destination]);
    const held=order('FleetMove','queued');
    held.msgs[0].value.destinationLocationId=destination;
    queue(held);
    return held;
  };
  window.raid={
    sent,
    contact(stage) {
      const here=stage!=='gone' && stage!=='old';
      Object.assign(rival.fleet,{status:here?'away':'onStation',locationId:here?me.planetId:rival.planetId});
      Object.assign(me.planet.Planet,{locationListStart:here?rival.fleetId:'',locationListCount:here?'1':'0'});
      const log=['lost','gone'].includes(stage)?['−1 SHARD','PROWLED']:['PROWLED'];
      localStorage.setItem('furrency.losses.'+me.playerId,JSON.stringify(log.map(text=>({at:Date.now(),by:rival.playerId,text}))));
      empire.emit();
    },
    trip(){queue(order('FleetMove','pending'));},
    away() {
      me.fleet.status='away'; me.fleet.locationId=rival.planetId;
      me.fleet.commandStruct='5-11'; me.target=rival.planet;
      paw.playerId=me.playerId; window.locked=false;
      pow.tasks.clear(); queue(); wallet.emit(); empire.emit();
    },
    change(kind) {
      if(kind==='howl') {
        pow.tasks.set('claim',{kind:'raid',objectId:me.fleetId,status:'submitting',
          playerId:me.playerId,account:0,planetId:rival.planetId,hashes:0});
        pow.emit();
      } else if(kind==='king') { me.fleet.commandStruct='5-123'; empire.emit(); }
      else if(kind==='target') { me.fleet.locationId='2-33'; empire.emit(); }
      else if(kind==='opponent') { me.target={Planet:{...rival.planet.Planet,owner:'1-33'}}; empire.emit(); }
      else if(kind==='profile') { paw.playerId=rival.playerId; wallet.emit(); }
      else if(kind==='lock') { window.locked=true; wallet.emit(); }
      else if(kind==='visit') {
        rival.fleet.status='away'; rival.fleet.locationId=me.planetId;
        rival.planet.Planet.locationListStart=me.fleetId; empire.emit();
      }
      else if(kind==='unknown') queue(order('PlanetRaidComplete','failed',{unknown:{next:200,every:10}}));
      else if(kind==='late') queue(order('PlanetRaidComplete','success',{height:101}));
      else if(kind==='failed') queue(order('PlanetRaidComplete','failed'));
      else queue(order('PlanetRaidComplete','pending'));
    },
  };
  show('chief'); show('den');
}

const browser=await launchChrome({gpu:true,extraArgs:['--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
const q=s=>'document.querySelector('+JSON.stringify(s)+')';
const dialog='.raid-retreat[open]', banner='.den-raid .den-home', dock='.dock .den-home';
async function play(width,height) {
  const mobile=width<900, p=await browser.newPage({width,height,isolated:true});
  const wait=expr=>p.waitFor(expr,{timeout:7500,every:50});
  const ready=s=>wait(q(s)+' && !document.querySelector("#boot,.wipe")');
  const snap=async name=>{ if(shots) await p.screenshot(join(shots,'home-'+width+'-'+name+'.png')); };
  const change=kind=>p.eval('raid.change('+JSON.stringify(kind)+')');
  const away=async()=>{ await p.eval('raid.away()'); await ready(banner); };
  const nothing=async()=>assert.deepEqual(await p.eval('[orders,...raid.sent]'),[0]);
  let last='';
  const tap=async s=>{
    last=s;
    await ready(s);
    await p.eval('new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))');
    const pos=await p.eval(`
      const el=${q(s)};
      el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      const b=el.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;
      return !el.disabled && el.contains(document.elementFromPoint(x,y))?[x,y]:null;
    `);
    assert(pos,'Disabled, clipped or covered '+s);
    const [x,y]=pos;
    if(mobile) {
      await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
      await sleep(26);
      await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } else await p.click(x,y);
    await sleep(80);
  };
  try {
    await p.setViewport(width,height,{mobile});
    await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*','*/proxy/*','*/rpc/*']});
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
      window.WebSocket=class extends EventTarget {close(){} send(){}};
      performance.setResourceTimingBufferSize(2000);
      const get=window.fetch;
      window.fetch=(input,opts)=>{
        const r=new Request(input,opts);
        if(r.method!=='GET'||new URL(r.url).origin!==location.origin||r.url.includes('/__relay/'))
          return Promise.reject(new Error('Offline fixture'));
        return get(r);
      };`});
    await p.goto(base.href+'#/den');
    await ready('.den-drill');
    assert(!await p.eval('!!'+q('.den-raid,.den-home')));
    await p.eval('('+fixtures.toString()+')('+attach.toString()+')');
    await ready('.den-trip-open');
    assert(await p.eval('!!'+q('.den-trip-line[href="#/hunt/shards"]')));
    assert(await p.eval('!!'+q('.dock [href="#/hunt"]')));
    await tap('.den-trip-open'); await ready('.den-trip-actions [href="#/hunt/shards"]');
    await tap('.den-trip-dialog .x');
    const alerts=q('.omens')+'.textContent';
    await p.eval('raid.contact("old")');
    assert.doesNotMatch(await p.eval(alerts),/LOST|PROWLED|PAY BACK|DEFEND/);
    await p.eval('raid.contact("here")');
    await wait(alerts+'.includes("DEFEND")');
    assert.match(await p.eval(alerts),/PROWLER · PRICKLE/);
    assert.doesNotMatch(await p.eval(alerts),/LOST|PROWLED|PAY BACK|FIGHT/);
    assert.equal(await p.eval('document.querySelectorAll(".omens button").length'),1);
    assert.equal(await p.eval('[...document.querySelectorAll(".omens button")].filter(b=>b.textContent==="DEFEND").length'),1);
    await snap('defend');
    await tap('.omens .omen:first-child button'); await ready('.prowl-view');
    assert.equal(await p.eval('location.hash'),'#/prowl/1-22');
    await p.eval('location.hash="#/den"'); await ready('.den-view');
    await wait(alerts+'.includes("DEFEND")');
    await p.eval('raid.contact("lost")');
    assert.match(await p.eval(alerts),/DEFEND.*LOST · −1 SHARD/);
    assert.doesNotMatch(await p.eval(alerts),/PAY BACK|PROWLED/);
    await p.eval('raid.contact("gone")');
    await wait(alerts+'.includes("PAY BACK")');
    assert.doesNotMatch(await p.eval(alerts),/PROWLED|DEFEND/);
    await snap('actual-loss'); await tap('.omens .omen:first-child button');
    await nothing();
    await p.eval('raid.trip()');
    await ready('.den-raid-link[href="#/prowl/1-22"]');
    assert(!await p.eval('!!'+q('.den-trip-open')));
    await away(); await snap('away');
    await p.eval('raid.contact("here")');
    await wait(alerts+'.includes("AT HOME")');
    assert.doesNotMatch(await p.eval(alerts),/DEFEND|PAY BACK|LOST/);
    await p.eval('raid.contact("old")');
    await tap('.den-raid-link');
    await ready('.rp-retreat');
    assert.equal(await p.eval('location.hash'),'#/prowl/1-22');
    await tap('.rp-retreat'); await ready(dialog);
    await tap('.raid-retreat [data-dismiss]'); await wait('!'+q('.raid-retreat'));
    await p.eval('location.hash="#/den"'); await ready(banner);
    await nothing();
    await tap(banner); await ready(dialog);
    assert(await p.eval('document.activeElement.matches(".raid-retreat [data-dismiss]")'));
    await sleep(200);
    await snap('ask');
    await tap('.raid-retreat [data-dismiss]'); await wait('!'+q('.raid-retreat'));
    await tap(dock); await ready(dialog); await p.key('Escape'); await wait('!'+q('.raid-retreat'));
    await nothing();

    await away();
    await change('unknown'); await ready('.den-raid-check');
    assert(await p.eval(q(dock)+'.disabled'));
    assert.match(await p.eval(q('.den-raid-link')+'.textContent'),/UNCONFIRMED/);
    await snap('unknown');
    const reads=await p.eval('reads');
    await tap('.den-raid-check');
    assert.equal(await p.eval('reads'),reads+1);
    await change('late');
    await wait(q('.den-raid-link')+'.textContent.includes("UPDATING")');
    assert(await p.eval(q(dock)+'.disabled'));
    await change('failed'); await ready(banner);
    await nothing();

    // The safe choice must win as soon as a claim starts, even during the
    // brief interval when Howl is submitting and no queue item is visible.
    for(const kind of ['howl','claim','target','king','opponent','profile','lock']) {
      await away(); await tap(dock); await ready(dialog);
      await change(kind); await wait('!'+q('.raid-retreat'));
      assert(!await p.eval('document.querySelector("#signs")?.textContent.includes("NOPE")'));
      await nothing();
    }
    await away();
    // A late claim between tapping Retreat and dispatching the dialog's
    // close event must also invalidate the choice.
    await tap(banner);
    await p.eval(`${q('.raid-confirm')}.click(); raid.change('claim');`);
    await wait('!'+q('.raid-retreat'));
    await nothing();
    await away();
    await p.eval(`${q(banner)}.click(); ${q(dock)}.click();`);
    await ready(dialog);
    assert.equal(await p.eval('document.querySelectorAll(".raid-retreat").length'),1);
    await tap('.raid-confirm'); await ready('.den-raid-check');
    assert.deepEqual(await p.eval('raid.sent'),[['1-11','9-11','2-11']]);
    assert(await p.eval(q(dock)+'.disabled'));
    await p.eval('location.hash="#/den/daily"');
    await ready('.den-shift[open]'); await snap('daily');
    await change('profile'); await wait('!'+q('.den-shift'));
    await away(); await change('visit');
    await p.eval('location.hash="#/den/1-22"');
    await ready('.den-summary');
    await wait(alerts+'.includes("PROWLER")');
    assert.doesNotMatch(await p.eval(alerts),/DEFEND|PAY BACK|LOST|PROWLED/);
    assert(!await p.eval('!!'+q('.den-home,.den-raid,.den-shift,.den-daily')));
    assert.equal(await p.eval('orders'),0);
    assert.deepEqual(p.exceptions,[]);
    assert(!p.requests.some(r=>r.method!=='GET'||r.url.includes('/__relay/')));
    console.log(width+'×'+height,'shard guide, defense, real loss, resume, cancellation, changing reports, Howl and receipt holds, one intercepted Home, Daily and visit passed');
  } catch(error) {
    await snap('error').catch(()=>{});
    console.error(width,'after',last,error.message,p.exceptions.slice(0,1));
    process.exitCode=1;
  } finally { await p.close(); }
}
try { for(const size of sizes) {await play(...size); if(process.exitCode) break;} }
finally {await browser.close();}
process.exit(process.exitCode||0);
