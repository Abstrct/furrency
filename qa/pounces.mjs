// Local Vite only. No account, queue submission or network. Optional POUNCE_SHOTS.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {launchChrome,sleep} from './lib/cdp.mjs';
import {fixtures} from './lib/chiefs.mjs';

const base=new URL(process.argv[2]||'http://127.0.0.1:5193/');
assert(base.protocol==='http:' && ['127.0.0.1','localhost'].includes(base.hostname),'Loopback only');
const shots=process.env.POUNCE_SHOTS;
if(shots)await mkdir(shots,{recursive:true});

async function clash({me,rival,paw,job,load,typeOf,txq,empire}) {
  const {live}=await load('chain/live');
  const {wallet}=await load('wallet/wallet');
  const {toast}=await load('core/dom');
  const {renameKin}=await load('game/kin-bonds');
  const {pow}=await load('pow/pow');
  pow.schedule=txq.wake=()=>{};
  const receivers=new Set();
  live.onTx=f=>{receivers.add(f);return ()=>receivers.delete(f)};
  Object.assign(live,{height:260,state:'live',lastBlockAt:Date.now()});
  window.show('chief');
  Object.assign(me,{address:paw.address,readHeight:260,readAt:Date.now(),target:rival.planet});
  Object.assign(me.fleet,{status:'away',locationId:rival.planetId});
  const withBoar=innerWidth===568||innerWidth===1340;
  const striker=withBoar?8:1;
  if(withBoar){
    const actor=me.structs.get('5-11');
    me.structs.set('5-37',{...actor,id:'5-37'});
    me.fleet.commandStruct='5-37';
    Object.assign(actor,{typeId:striker,type:typeOf(striker),health:3});
  }
  renameKin(me.playerId,'5-11','MoonberryBread');
  renameKin(rival.playerId,'5-22','DontShowMe');
  window.show('den');
  window.setLocked=value=>{window.locked=value;wallet.emit();};
  window.enemySigns=()=>{
    toast('POUNCED · PRICKLE','enemy',15000,{label:'LOOK',run:()=>{}});
    toast('YOUR FORGE BADGER FELL · PRICKLE','enemy',15000,{label:'PAY BACK',run:()=>{}});
  };
  const record=(name,height,msg,events=[])=>{
    const createdAt=Date.now()-4000;
    const j=job(name,'success',{height,events,createdAt,updatedAt:createdAt+1,id:name+height});
    Object.assign(j.msgs[0].value,msg);
    txq.jobs.push(j);
  };
  record('FleetMove',230,{destinationLocationId:rival.planetId});
  const say=(height,events)=>receivers.forEach(fn=>fn({height,events,hash:'test-'+height}));
  window.pounce=(hit)=>{
    const shot={targetPlayerId:rival.playerId,targetStructId:'5-22',targetStructTypeId:1,
      targetHealthAfter:hit?0:6,targetHealthMax:6,damage:hit?6:0,targetDestroyed:hit,
      targetCountered:hit,targetCounteredDamage:1,evadedByPlanetaryDefenses:!hit};
    const events=[{type:'EventAttack',data:{eventAttackDetail:{attackerStructId:'5-11',attackerPlayerId:me.playerId,
      attackerStructTypeId:striker,attackerHealthAfter:withBoar?(hit?2:3):(hit?5:6),eventAttackShotDetail:[shot]}}}];
    const height=hit?268:264;
    record('StructAttack',height,{operatingStructId:'5-11'},events);
    say(height,events);say(height,events);
  };
  window.collect=()=>{
    const events=[{type:'EventRaid',data:{fleetId:me.fleetId,planetId:rival.planetId,status:3}},
      {type:'EventOreTheft',data:{thiefPlayerId:me.playerId,victimPlayerId:rival.playerId,amount:'3'}}];
    say(274,events);
  };
}

const browser=await launchChrome({gpu:true,extraArgs:['--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']});
try {
  for(const [width,height] of [[390,844],[320,568],[568,320],[1340,830]]){
    const p=await browser.newPage({isolated:true,width,height});
    const touch=width<800,still=width===320;
    const withBoar=width===568||width===1340;
    const hits=withBoar?3:2;
    const q=sel=>'document.querySelector('+JSON.stringify(sel)+')';
    const wait=expr=>p.waitFor(expr,{every:30,timeout:7000});
    const ready=sel=>wait(q(sel)+' && !'+q('.wipe'));
    const snap=async slug=>{if(shots)await p.screenshot(join(shots,width+'-'+slug+'.png'));};
    async function tap(sel){
      await ready(sel);
      const [x,y,visible]=await p.eval(`
        const el=${q(sel)},r=el.getBoundingClientRect(),x=r.x+r.width*.5,y=r.y+r.height*.5;
        return [x,y,!el.disabled && el.contains(document.elementFromPoint(x,y))]`);
      assert(visible,sel+' unavailable at '+width);
      if(touch){
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else {
        await p.eval(q(sel)+'.focus()');await p.key('Enter');
      }
    }
    const advance=async name=>{
      await tap('.drill-act');
      if(name&&!still){
        await sleep(100);await snap(name+'-cast');
        await sleep(80);await snap(name+'-hit');
      }
      await sleep(still?45:75);
      await ready('.drill-stage:not(.drill-impact)');
    };
    try{
      await p.setViewport(width,height,{mobile:touch,scale:width===390?2:1});
      await p.send('Page.bringToFront');
      await p.send('Emulation.setFocusEmulationEnabled',{enabled:true});
      if(still)await p.emulateMedia({'prefers-reduced-motion':'reduce'});
      await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
      await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
        window.WebSocket=class extends EventTarget{close(){}send(){}};
        const get=window.fetch;
        window.fetch=(input,opts)=>{
          const req=new Request(input,opts);
          if(req.method!=='GET'||new URL(req.url).origin!==location.origin||req.url.includes('/__relay/'))
            return Promise.reject(Error('Offline fixture'));
          return get(req);
        };
      `});
      await p.goto(base+'#/practice');await ready('.drill-act');
      await p.eval('document.fonts.ready.then(()=>true)');
      for(let i=0;i<3;i++){
        await tap('[data-key=case-'+i+']');
        if(i===2)await tap('[data-key=friend]');
        if(i){await tap('[data-key=guard]');await advance(i===2?'bear':'lion');await advance();}
        await tap('[data-key=friend]');await advance(!i?'bat':'');await advance();
        await tap('[data-key=king]');await advance();
        assert.equal(await p.eval(q('.drill-act')+'.textContent'),'HOWL');
        await advance();await ready('.drill-prize');
        await sleep(450);await snap('prize'+i);
        assert.equal(await p.eval(q('.drill-result')+'.textContent'),'★★★');
        assert(await p.eval(`
          const c=${q('.drill-prize canvas')},d=${q('.drill')};
          return d.scrollWidth<=d.clientWidth+1 && d.scrollHeight<=d.clientHeight+1 &&
            c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data[3]===255`));
      }
      await tap('.drill-undo');await ready('.drill-vs');
      await p.eval('location.hash="#/den"');await ready('.den-drill');
      await p.eval('('+fixtures.toString()+')('+clash.toString()+')');
      await p.eval('location.hash="#/prowl/1-22"');
      await ready('.prowl-actions .big');
      const mine='[data-key=next-mine]';
      assert.match(await p.eval(q(mine)+'.innerText'),/MoonberryBread/i);
      await wait(q('.prowl-view .stage')+'.__hits?.length==='+hits);
      await snap('entrance');
      await p.eval('enemySigns()');
      await ready('#signs .sign.on:last-child .sign-b');
      assert(await p.eval(`
        const buttons=[...document.querySelectorAll('.strike button,.warbar button,#signs .sign:last-child .sign-b')];
        return buttons.every(b=>{
          const r=b.getBoundingClientRect();
          return b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        });
      `),'An actionable alert covered a control');
      await snap('under-fire');
      await p.eval('document.querySelector("#signs").replaceChildren()');
      await tap('.tactic-open');await ready('.tactic-sheet[open]');
      assert.match(await p.eval(q('.tactic-sheet')+'.innerText'),/MoonberryBread/i);
      assert(!await p.eval('document.body.innerText.includes("DontShowMe")'));
      await sleep(160);await snap('tactics');await p.key('Escape');await sleep(260);
      await p.eval('setLocked(true)');
      assert(!await p.eval(q('.prowl-view')+'.textContent.includes("MoonberryBread")'));
      await p.eval('setLocked(false)');
      await p.eval('pounce(false)');await sleep(410);await snap('miss');
      assert.equal(await p.eval(q('.prowl-view .stage')+'.__hits.length'),hits);
      await sleep(780);
      await p.eval('pounce(true)');await sleep(160);await snap('solar');
      await sleep(170);await snap('contact');
      await sleep(160);await snap('fall');
      await wait(q('.prowl-view .stage')+'.__hits?.length==='+(hits-1));
      assert.equal(await p.eval('document.querySelectorAll(".fray li").length'),2,'duplicate callback');
      await p.eval('collect()');await ready('.raid-finish.loot');await sleep(790);
      assert.match(await p.eval(q('.raid-star')+'.innerText'),/MoonberryBread.*BEAT THEIR KING/is);
      assert.equal(await p.eval(q('.raid-finish canvas')+'.dataset.sig'),'ending-loot-'+(withBoar?8:1));
      assert.equal(await p.eval(q('.prowl-view .stage')+'.__hits.length'),0);
      await snap('loot');await tap('.raid-link');await ready('.raid-journal[open]');
      const recap=await p.eval(q('.raid-journal ol')+'.innerText');
      assert.equal(await p.eval(q('.raid-journal .featured strong')+'.textContent'),'BEAT THEIR KING');
      assert.match(recap,/MoonberryBread/i);assert.match(recap,/BACK/);
      assert.deepEqual(recap.match(/#\d+/g),['#264','#268']);
      assert(!recap.includes('DontShowMe'));await sleep(160);await snap('log');
      await p.eval('setLocked(true)');
      await wait('!'+q('.raid-journal'));
      assert(!await p.eval(q('.raid-star')+'.textContent.includes("MoonberryBread")'));
      await tap('.raid-link');await ready('.raid-journal[open]');
      assert(!await p.eval(q('.prowl-view')+'.textContent.includes("MoonberryBread")'));
      assert.equal(await p.eval('orders'),0);
      assert(!p.requests.some(r=>r.method!=='GET'||r.url.includes('/__relay/')||!r.url.startsWith(base.origin+'/')));
      assert.deepEqual(p.exceptions,[]);
      console.log(width+'x'+height,'· three illustrated wins, miss, counter, KO, nickname privacy, journal and target lifetime passed');
    }catch(error){
      await snap('error').catch(()=>{});
      console.error(width,error,await p.eval('document.body.innerText.slice(-550)').catch(()=>''),p.exceptions.slice(0,2));
      process.exitCode=1;break;
    }finally{await p.close();}
  }
}finally{await browser.close();}
process.exit(process.exitCode||0);
