// node qa/first-prowl.mjs [loopback Vite dev URL]. Every order ends at
// an in-memory spy. All reports, beats, receipts and profiles are fixtures.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { fixtures } from './lib/chiefs.mjs';

async function trial({me,rival,paw,job,load,typeOf,txq,empire}) {
  const {live}=await load('chain/live'), {wallet}=await load('wallet/wallet');
  const {leader}=await load('core/leader'), {pow}=await load('pow/pow');
  const {roster}=await load('net/roster');
  const {renameKin}=await load('game/kin-bonds');
  const intercept=(api,key)=>{
    const callbacks=new Set();
    if(key==='onSettled')window.settlements=callbacks;
    api[key]=f=>{callbacks.add(f);return ()=>callbacks.delete(f);};
    return data=>[...callbacks].forEach(f=>f(data));
  };
  // Future view listeners only. The real queue worker and ledger stay idle.
  const settle=intercept(txq,'onSettled'), tick=intercept(live,'onBlock');
  const notify=intercept(live,'onTx');
  const out=[];
  txq.wake=pow.schedule=pow.submit=()=>{};
  txq.step=async()=>false;
  txq.checkPending=txq.recheckUnknown=async()=>{};
  txq.enqueue=(msg,o)=>{
    if(o.playerId!==me.playerId || msg instanceof Array || !wallet.unlocked)throw Error('Wrong Paw');
    const name=msg.typeUrl.split('Msg').pop();
    const j=job(name,'queued',{id:'trial-'+out.length,createdAt:Date.now(),...o,msgs:[msg]});
    out.push(j);txq.jobs.push(j);txq.emitLocal();
    return j;
  };
  function update(status,fields={},done=false) {
    const j=out.at(-1);
    Object.assign(j,{status,updatedAt:Date.now(),unknown:false},fields);
    if(done)settle(j);
    txq.emitLocal();
  }
  txq.cancel=id=>{
    if(out.at(-1).id!==id)throw Error('Wrong job');
    update('cancelled',{},true);
  };
  const kin=(id,t)=>({id,typeId:t,type:typeOf(t),health:6,online:true,built:true,ambit:'land',defenders:[]});
  me.structs.set('5-37',{...kin('5-37',8),built:false,online:false}); me.ore=3;
  rival.structs.set('5-66',kin('5-66',14));
  const away=(who,to)=>{
    who.fleet.status=to?'away':'onStation';
    who.fleet.locationId=to || who.planetId;
    who.target=to===rival.planetId?rival.planet:null;
  };
  const report=(present=false,visiting=false,h=me.readHeight,readStartedAt=Date.now())=>{
    away(me,visiting?rival.planetId:'');
    away(rival,present?'':'2-333');
    for(const owner of [me,rival])Object.assign(owner,{readHeight:h,readStartedAt,readAt:Date.now(),readSuperseded:false});
    empire.emit();
  };
  const other={...me,name:'Peach',playerId:'1-44',planetId:'2-44',fleetId:'9-44',ore:0,
    planet:{Planet:{owner:'1-44',id:'2-44'}},structs:new Map([['5-44',kin('5-44',1)]]),
    fleet:{...me.fleet,commandStruct:'5-44',locationId:'2-44'}};
  const swap=(change=true)=>{paw.playerId=change?other.playerId:me.playerId;wallet.emit();empire.emit();};
  const win=(height=201)=>{
    notify({hash:'test',height,events:[
      {type:'EventRaid',data:{fleetId:me.fleetId,planetId:rival.planetId,status:3}},
      {type:'EventOreTheft',data:{thiefPlayerId:me.playerId,victimPlayerId:rival.playerId,amount:'4'}},
    ]});
    me.ore+=4;rival.ore=0;report(false,false,height+1);
  };
  const beat=()=>{live.lastBlockAt=Date.now();tick({height:++live.height});};
  window.replay=()=>tick({height:live.height});
  window.linkState=state=>{live.state=state;empire.emit();};
  window.live=live;
  const person={id:rival.playerId,name:rival.name,planetId:rival.planetId,guildId:'0-12'};
  const start=()=>{
    show('chief');show('den');empire.players.set(other.playerId,other);
    leader.isLeader=true;
    roster.take({at:Date.now(),source:'chain',chiefs:[{...person,fleetId:rival.fleetId,ore:4,lastAction:33}]});
    report();
  };
  const counterRaid=()=>{
    rival.structs.get(rival.fleet.commandStruct).destroyed=true;
    rival.structs.set('5-91',kin('5-91',8));
    pow.tasks.set('raid-test',{kind:'raid',id:'raid-test',status:'idle',planetId:rival.planetId,
      playerId:me.playerId,objectId:me.fleetId,blockStart:185,firstLegal:201,range:24});
    live.state='live';live.height=192;live.lastBlockAt=Date.now();
    report(true,true,192);
  };
  window.lastPounce=()=>{
    // The feed sees the hit before its receipt. The claim only starts
    // once the packs catch up, and remains separate from combat orders.
    const attackerStructId=out.at(-1).msgs[0].value.operatingStructId;
    const actor=me.structs.get(attackerStructId);
    const events=[{type:'EventAttack',data:{attackerPlayerId:me.playerId,attackerStructId,
      attackerStructTypeId:actor.typeId,attackerHealthAfter:actor.health,eventAttackShotDetail:[
        {targetPlayerId:rival.playerId,targetStructId:'5-22',targetStructTypeId:1,targetHealthAfter:0,
          targetHealthMax:6,damage:2,targetDestroyed:true}]}}];
    const height=live.height;
    notify({hash:'last-hit',height,time:Date.now()-1,events});
    update('success',{height,events},true);
    window.claim={kind:'raid',id:'raid-end',status:'idle',planetId:rival.planetId,objectId:me.fleetId,
      playerId:me.playerId,blockStart:height,firstLegal:height+16,range:24};
    pow.tasks.set(claim.id,claim);
    report(true,true,height);
  };
  window.solo=mode=>{
    const escort=me.structs.get('5-37'), king=rival.structs.get('5-22');
    if(mode==='ready') {
      rival.structs.delete('5-47');king.defenders=[];
    }else{
      rival.structs.set('5-47',kin('5-47',8));king.defenders=['5-47'];
    }
    Object.assign(escort,{destroyed:mode==='gone',built:mode!=='calling',online:mode==='ready'});
    empire.emit();
  };
  window.charge=n=>{me.lastAction=(live.height||me.readHeight)-n;empire.emit();};
  // With Rhino on guard, both free hits on the worker outrank either
  // countered hit on their king in the general-purpose move ranking.
  window.duel=()=>{
    txq.jobs=[];
    Object.assign(live,{height:310,state:'live'});
    me.lastAction=290;
    const king=kin('5-11',1), rhino={...kin('5-37',9),health:3,protectedStructIndex:1};
    king.defenders=[rhino.id];
    me.structs=new Map([[king.id,king],[rhino.id,rhino]]);
    const boar={...kin('5-47',8),health:1}, badger=kin('5-88',15), enemy=kin('5-22',1);
    enemy.defenders=[boar.id];
    rival.structs=new Map([[badger.id,badger],[enemy.id,enemy],[boar.id,boar]]);
    report(true,true,310);
  };
  window.fellGuard=()=>{
    const attackerStructId=out.at(-1).msgs[0].value.operatingStructId;
    const actor=me.structs.get(attackerStructId);
    const events=[{type:'EventAttack',data:{attackerPlayerId:me.playerId,attackerStructId,
      attackerStructTypeId:actor.typeId,attackerHealthAfter:actor.health,eventAttackShotDetail:[
        {targetPlayerId:rival.playerId,targetStructId:'5-47',targetStructTypeId:8,targetHealthAfter:0,
          targetHealthMax:3,damage:2,targetDestroyed:true}]}}];
    update('success',{height:311,events},true);
    rival.structs.get('5-22').defenders=[];
    live.height=316;report(true,true,316);
  };
  window.openDuel=()=>{
    const height=Math.max(live.height,411);
    window.duel();
    renameKin(me.playerId,'5-11','Marmalade');
    renameKin(me.playerId,'5-37','Shortcake');
    renameKin(rival.playerId,'5-22','PrivateRival');
    rival.structs.delete('5-47');
    rival.structs.get('5-22').defenders=[];
    Object.assign(live,{height,lastBlockAt:Date.now()});
    report(true,true,height);
  };
  // Eight fighters in the four zones, with two home workers on each
  // side. Retain real reach, Pulse, health, slot and counter rules.
  window.fullPack=(defense=false)=>{
    txq.jobs=[];
    rival.ore=4;
    Object.assign(live,{state:'live',lastBlockAt:Date.now()});
    me.lastAction=live.height-8;
    me.fleet.commandStruct='5-11';
    for(const [side,n] of [[me,100],[rival,200]]) {
      const king=kin(side.fleet.commandStruct,1);
      side.structs=new Map([[king.id,king]]);
      Object.assign(king,{locationType:'fleet',locationId:side.fleetId,defenders:[]});
      Object.assign(side.fleet,{id:side.fleetId,owner:side.playerId,locationType:'planet'});
      for(const [ambit,types] of Object.entries({space:[2,4],air:[7,6],land:[9,10],water:[11],planet:[15,14]})) {
        const home=ambit==='planet',slots=[];
        for(const t of types) {
          const id=side===me && t===9?'5-37':'5-'+(n+t);
          const s={...kin(id,t),health:typeOf(t).maxHealth,ambit:home?'land':ambit,slot:slots.length,
            locationType:home?'planet':'fleet',locationId:home?side.planetId:side.fleetId};
          side.structs.set(s.id,s);slots.push(s.id);
        }
        if(home)side.planet.Planet.land=slots;else side.fleet[ambit]=slots.concat(Array(4-slots.length).fill(''));
      }
    }
    me.structs.get('5-11').defenders=['5-37'];
    me.structs.get('5-37').protectedStructIndex=11;
    report(true,true,live.height);
    if(defense){away(me,'');away(rival,me.planetId);rival.target=me.planet;}
    empire.emit();
  };
  window.nap=id=>{
    txq.jobs.push(job('StructDeactivate','pending',{lane:'immediate',
      msgs:[{typeUrl:'/structs.structs.MsgStructDeactivate',value:{structId:id}}]}));
    txq.emitLocal();
  };
  window.holdReads=()=>{
    const refresh=empire.refresh,done=[];
    window.delayed=[];
    empire.refresh=id=>new Promise(resolve=>{delayed.push(id);done.push(resolve);});
    window.releaseReads=()=>{empire.refresh=refresh;for(const finish of done)finish();};
  };
  window.paySign=async()=>{
    const {toast}=await load('core/dom');
    toast('YOUR KING FELL','enemy',20000,{label:'PAY BACK',run:()=>{window.sawSign=true;}});
  };
  window.postGuard=id=>{
    update('success',{height:live.height},true);
    me.structs.get('5-11').defenders=[id];me.structs.get(id).protectedStructIndex=11;
    report(true,true,live.height);charge(0);
  };
  window.loseGuard=id=>{
    const guard=me.structs.get(id);
    notify({hash:'guard-'+id,height:live.height,time:Date.now()-1,events:[{type:'EventAttack',data:{
      attackerStructId:'5-202',attackerPlayerId:rival.playerId,attackerStructTypeId:2,attackerHealthAfter:3,
      eventAttackShotDetail:[{targetStructId:id,targetPlayerId:me.playerId,targetStructTypeId:guard.typeId,
        targetHealthAfter:0,damage:3,targetDestroyed:true}],
    }}]});
    me.structs.delete(id);me.structs.get('5-11').defenders=[];
    me.fleet.land=me.fleet.land.map(i=>i===id?'':i);
    report(true,true,live.height);
  };
  window.guardUpdate=()=>notify({hash:'cover',height:live.height,events:[
    {type:'EventStructDefender',data:{protectedStructId:'5-22',defendingStructId:'5-78'}},
  ]});
  window.cover=(id='5-78')=>{
    rival.structs.set(id,{...kin(id,8),health:1});
    rival.structs.get('5-22').defenders=[id];
    report(true,true,live.height);
  };
  window.addGuard=()=>{
    rival.structs.set('5-78',{...kin('5-78',9),health:3});
    report(true,true,live.height);
  };
  window.guardActive=async()=>{
    const target=rival.structs.get('5-22');
    target.defenders=['5-78'];rival.structs.get('5-78').protectedStructIndex=1;
    report(true,true,live.height);
    const {forecast}=await load('game/war');
    const f=forecast(me.structs.get('5-37'),target,'primaryWeapon',rival);
    return [f.backMax,f.lost];
  };
  window.earlierMove=(account=me.account)=>{
    const wake=job('StructActivate','pending',{account,lane:'action',
      playerId:account===me.account?me.playerId:other.playerId,
      msgs:[{typeUrl:'/structs.structs.MsgStructActivate',value:{structId:'5-99'}}]});
    txq.jobs.push(wake);txq.emitLocal();
  };
  window.finishMove=()=>{
    const move=txq.jobs.at(-1);
    if(move.lane==='action')me.lastAction=live.height;
    Object.assign(move,{status:'success',height:live.height,updatedAt:Date.now()});
    txq.emitLocal();
  };
  // Exercise the actual read loop too. A change during the first fetch
  // forces one follow-up, even if both finish at the same block height.
  window.crossedReads=async()=>{
    const {lcd}=await load('chain/lcd'), player=lcd.player;
    const id='1-777', seen=[];
    let calls=0;
    const off=empire.onChange(()=>{
      const s=empire.players.get(id);
      if(s)seen.push([s.readStartedAt<=s.readAt,s.readHeight===live.height,s.readSuperseded]);
    });
    try {
      lcd.player=async who=>{
        if(who!==id)throw Error('Unexpected player read');
        if(++calls===1)empire.changed(id,live.height);
        return {Player:{id,name:'Reader',primaryAddress:'qa-only'}};
      };
      empire.watched.set(id,1);empire.dirty.add(id);
      await empire.flush();
      return seen;
    } finally {
      off();lcd.player=player;
      empire.players.delete(id);empire.watched.delete(id);empire.changedAt.delete(id);
    }
  };
  Object.assign(window,{me,rival,leader,pow,txq,empire,out,start,swap,report,win,update,beat,counterRaid});
}

const app=new URL(process.argv[2]||'http://127.0.0.1:5193/');
assert(app.protocol==='http:' && ['localhost','127.0.0.1'].includes(app.hostname),'Loopback only');
const shots=process.env.PROWL_SHOTS;
if(shots)await mkdir(shots,{recursive:true});
const sizes=[[320,568],[568,320],[390,844],[768,1024],[1340,830]];
const browser=await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost',
]});
try {
  for (const [width,height] of sizes) {
    const p=await browser.newPage({isolated:true,width,height}),mobile=width<800;
    const resize=(w,h)=>p.setViewport(w,h,{mobile,scale:width===390?2:1});
    await resize(width,height);
    if(width===320 || width===768)await p.emulateMedia({'prefers-reduced-motion':'reduce'});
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
    const wait=expr=>p.waitFor(expr,{timeout:12000,every:40});
    const q=sel=>'document.querySelector('+JSON.stringify(sel)+')';
    const check=words=>wait('document.body.innerText.toUpperCase().includes('+JSON.stringify(words.toUpperCase())+')');
    const shot=async name=>{if(shots)await p.screenshot(join(shots,width+'-'+name+'.png'));};
    const ready=sel=>wait(q(sel)+' && !document.querySelector(".wipe")');
    const tab=async sel=>{
      for(let n=0;n<65;n++) {
        if(await p.eval('document.activeElement==='+q(sel)))return;
        await p.key('Tab');
      }
      throw Error('Tab unreachable '+sel);
    };
    const tap=async (sel,during='')=>{
      await ready(sel);
      if(!mobile)await tab(sel);
      const [x,y,visible]=await p.eval(`
        const el=${q(sel)};
        el.scrollIntoView({block:'center',behavior:'instant'});
        const b=el.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;
        return [x,y,el.contains(document.elementFromPoint(x,y)) && !el.disabled];
      `);
      assert(visible,sel+' covered or disabled at '+width);
      if(mobile) {
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        if(during)await p.eval(during);
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else if(during) {
        await p.send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
        await p.send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,x,y});
        await p.eval(during);
        await p.send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,x,y});
      } else await p.key('Enter');
      await sleep(85);
    };
    const noMore=async n=>assert.equal(await p.eval('out.length'),n,'Order count');
    const holdSpace=async during=>{
      const space={key:' ',code:'Space',windowsVirtualKeyCode:32,nativeVirtualKeyCode:32};
      await p.send('Input.dispatchKeyEvent',{...space,type:'keyDown',text:' '});
      await p.eval(during);
      await p.send('Input.dispatchKeyEvent',{...space,type:'keyUp'});
    };
    const confirm=async(sel,kind)=>{
      await tap(sel);
      await ready('.rp-choice[open][data-action="'+kind+'"]');
      assert(await p.eval('document.querySelector(".rp-confirm").getBoundingClientRect().bottom<=innerHeight'),'Hidden decision '+kind);
      assert(await p.eval('document.activeElement.matches(".rp-cancel")'),'Unsafe default '+kind);
    };
    const send='.rp-dispatch',yes='.rp-choice[open] .rp-confirm',back='.rp-cancel';
    const auto='.raid-auto', guard='.rp-guard', strike='.prowl-actions .big';
    try {
      await p.goto(app+'#/den');
      await ready('.den-drill');
      await p.eval('document.fonts.ready.then(()=>true)');
      await p.eval('('+fixtures.toString()+')('+trial.toString()+')');
      await p.eval('location.hash="#/prowl/1-22"');
      await ready('.prowl-start:not([hidden])');
      assert(!await p.eval('!!'+q(send)));
      await p.eval('location.hash="#/den"');await ready('.den-drill');
      await p.eval('start()');
      await tap('.den-trip-open');
      // Measure Scout Now after the pop-in stops moving its touch target.
      await wait('document.querySelector(".den-trip-dialog > .panel")?.getAnimations().every(a=>a.playState==="finished")');
      const startHunt=Date.now();
      await tap('.den-trip-actions [href="#/hunt/shards"]');
      await ready('.hunt-scout:not(:disabled)');
      const huntMs=Date.now()-startHunt;
      await tap('.hunt-scout:not(:disabled)');
      const link='.hunt-report .hunt-actions [href*="/prowl/"]';
      await tap(link);await ready(send);
      await check('No Pounce needed');
      if(width===768)await p.eval('rival.name="Cloudberry Marmalade of the Sunbeam Valley";empire.emit()');
      const fit=async()=>assert(await p.eval(`
        const b=${q(send)}.getBoundingClientRect(),panel=${q('.rp-panel')};
        return panel.scrollWidth<=panel.clientWidth+1 && b.bottom<=panel.getBoundingClientRect().bottom+1 &&
          document.documentElement.scrollWidth<=innerWidth && Math.min(...[...panel.querySelectorAll('button')].map(b=>b.offsetHeight))>=26;
      `),'Clipped preview');
      await sleep(240);await fit();await shot('open');
      if(width===390) {
        await resize(height,width);await sleep(260);await fit();await shot('turned');
        await resize(width,height);await sleep(290);await fit();
      }
      const settings=await p.eval('JSON.stringify(pow.settings)');
      const listeners=await p.eval('settlements.size');
      await tap('.rp-howl');await ready('.howl:not([hidden])');
      await tap('.howl .x');assert.equal(await p.eval('JSON.stringify(pow.settings)'),settings);
      await tap('.rp-practice');await ready('.drill-top');
      await tap('.drill-links [href="#/hunt/1-22"]');await tap(link);await ready(send);
      await tap('.rp-field');await tap('.rp-summary');
      await confirm(send,'send');await shot('review');
      await tap(back);await noMore(0);
      await confirm(send,'send');
      await p.eval('const old=document.querySelector(".rp-confirm");report(true);old.click()');
      await wait('!'+q('.rp-choice[open]'));await check('King on guard');
      await check('Report changed · Review again');
      await noMore(0);
      await fit();await shot('guarded');
      for(const [mode,tip] of [['calling','Wait for Boulder Boar'],['gone','Call a guard'],['asleep','Wake Boulder Boar']]){
        await p.eval('solo('+JSON.stringify(mode)+')');
        await ready('.rp-solo[href="#/den"]');
        await check('Your king fights alone');await check(tip);await check('3 shards left exposed');
        await sleep(120);await fit();
        if(mode==='calling'){
          if(shots)await wait('!'+q('.rp-note')+'.textContent');
          await shot('solo');await confirm(send,'send');
          assert.match(await p.eval(q('.rp-choice')+'.innerText'),/Your king fights alone/i);
          await shot('solo-review');await tap(back);
        }
        await noMore(0);
      }
      await p.eval('solo("ready")');
      assert(!await p.eval('!!'+q('.rp-solo')));
      await p.eval('me.structs.get(me.fleet.commandStruct).defenders=["5-37"];empire.emit()');
      await check('Boulder Boar on guard');
      assert(!await p.eval('!!'+q(guard)));
      await fit();await shot('escort');
      await p.eval('me.structs.get(me.fleet.commandStruct).defenders=[];empire.emit()');
      await tap('.tactic-open');await ready('.tactic-choice');await shot('odds');
      await tap('.tactic-choice');await noMore(0);
      await confirm(guard,'guard');await check('Pulse');await p.key('Escape');
      await confirm(guard,'guard');
      await p.eval('const old=document.querySelector(".rp-confirm");swap();old.click()');
      await check('Peach');await noMore(0);
      await p.eval('swap(false);rival.readAt-=420000;empire.emit()');
      await check('STALE');
      const reads=await p.eval('reads');
      await tap('.rp-stamp');await wait('reads>'+reads);await noMore(0);
      await p.eval('report(true)');
      if(width===390)await p.send('Emulation.setCPUThrottlingRate',{rate:4});
      const ms=await p.eval(`
        const start=performance.now();report(false);
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        return Math.round(performance.now()-start);
      `);
      const idle=await p.eval(`
        const canvas=${q('.rp-sky')},st=${q('.prowl-view .stage')};
        window.usedSky=canvas;
        let n=0;
        const ctx=CanvasRenderingContext2D.prototype,old=ctx.setTransform;
        ctx.setTransform=function(...args){if(this.canvas===canvas || this.canvas===st)n++;return old.apply(this,args)};
        const readCount=reads;
        await new Promise(r=>setTimeout(r,420));
        ctx.setTransform=old;
        return [n,reads-readCount];
      `);
      assert.deepEqual(idle,[0,0]);
      if(width===390)await p.send('Emulation.setCPUThrottlingRate',{rate:1});
      await confirm(send,'send');
      await p.eval('const old=document.querySelector(".rp-confirm");window.locked=true;empire.emit();old.click()');
      await noMore(0);
      await p.eval('locked=false;empire.emit()');
      await confirm(send,'send');
      await p.eval('window.oldConfirm=document.querySelector(".rp-confirm")');
      await tap(yes);await p.eval('oldConfirm.click();oldConfirm.click()');await noMore(1);
      assert.equal(await p.eval('out[0].msgs[0].value.destinationLocationId'),'2-22');
      await p.eval('update("signing")');await check('Paw signing');
      await p.eval('update("pending")');await check('Order sent');
      await p.eval('update("failed",{unknown:true,error:"Internal"},true)');
      await check('Unconfirmed');await shot('uncertain');
      assert(!await p.eval('!!'+q(send)));await noMore(1);
      await p.eval('update("success",{height:180},true)');await check('Updating');
      await p.eval('Object.assign(live,{height:181,lastBlockAt:Date.now(),state:"live"});report(false,true,181);pow.settings.enabled=false;empire.emit()');
      await check('Howl paused');await shot('paused');
      await p.eval('pow.settings.enabled=true;pow.settings.autoSubmit=false;empire.emit()');await check('Auto claim off');
      await p.eval('pow.settings.autoSubmit=true;leader.isLeader=false;empire.emit()');await check('Another tab');
      await p.eval('leader.isLeader=true;txq.paused=true;empire.emit()');await check('Queue paused');
      await p.eval('txq.paused=false;locked=true;empire.emit()');await check('Paw locked');
      await p.eval('locked=false;report(true,true)');
      await ready(strike);await check('4 HP left');
      await wait(`(()=>{
        const c=document.querySelector('.prowl-view canvas.stage');
        return c?.__hits?.length===4 && c.__hits.every(h=>h.x>0 && h.x<c.clientWidth &&
          h.y>0 && h.y<c.clientHeight && h.r>=21);
      })()`);
      if(process.env.PROWL_FRAMES && (width===390 || width===1340)) {
        // Measure browser scheduling, not GPU completion. Never turn a
        // shared host's display refresh rate into a pass/fail threshold.
        const frames=await p.eval(`
          const gaps=[];
          let last=await new Promise(requestAnimationFrame),start=last;
          while(last-start<2000 && gaps.length<500){
            const t=await new Promise(requestAnimationFrame);
            gaps.push(t-last);last=t;
          }
          return [Math.round(1000*gaps.length/(last-start)),Math.round(gaps.sort((a,b)=>a-b)[Math.floor(gaps.length*.95)])];
        `);
        console.log(width+' arena '+frames[0]+' Hz, p95 '+frames[1]+' ms');
      }
      await shot('battle');
      await p.eval('charge(2)');await check('QUEUE HIT');await check('2/5 PULSE');
      await check('+1 PER BEAT');await shot('low');await noMore(1);
      await p.eval('charge(5)');await check('READY');
      await tap('.rp-retreat');
      await ready('.raid-retreat[open]');assert(await p.eval('document.activeElement.matches("[data-dismiss]")'));
      await tap('.raid-retreat [data-dismiss]');await noMore(1);
      await confirm(auto,'auto');await check('Auto stays on under the map');await tap(back);await p.eval('beat()');await noMore(1);
      await confirm(auto,'auto');await tap(yes);
      await check('Auto fight on');await check('Howl handles claims separately');await shot('auto');
      if(!mobile)assert(await p.eval('document.activeElement.matches(".raid-auto")'),'Focus lost on starting Auto');
      // Stop is already down when the next beat gives Auto a chance to move.
      if(mobile)await tap(auto+'[aria-pressed="true"]','beat()');
      else await holdSpace('beat()');
      await noMore(1);
      await check('you’re in control');
      await confirm(auto,'auto');await tap(yes);
      await p.eval('const id=rival.fleetId;rival.fleetId="9-66";beat();rival.fleetId=id;empire.emit()');
      await noMore(1);await ready(auto+'[aria-pressed="false"]');
      await tap('.rp-ward');await tap(yes);await noMore(2);
      assert(await p.eval('out.at(-1).msgs[0].typeUrl.endsWith("MsgStructDefenseSet")'));
      await p.eval('update("failed",{error:"raw refusal"},true)');await check('Guard failed');
      await confirm(auto,'auto');await tap(yes);await p.eval('beat();beat()');await noMore(3);
      await tap('.raid-status .raid-auto');
      await check('current order stays in line');
      assert.equal(await p.eval('out.at(-1).status'),'queued');
      await p.eval('update("success",{height:182},true);report(true,true,183);beat()');
      await noMore(3);
      await p.eval('window.oldHit=document.querySelector(".prowl-actions .big")');
      await tap(strike);await p.eval('oldHit.click();oldHit.click()');await noMore(4);await shot('queued');
      await p.eval('charge(2);update("waiting",{waitReason:"charging 2/5"})');
      await check('3 more beats if unused');await ready('.raid-status progress');
      assert.match(await p.eval(q('.raid-order-pair')+'.innerText'),/Boulder Boar/i);
      await shot('charging');
      await p.eval('charge(5);update("queued",{waitReason:""})');
      await sleep(430);await p.eval('oldHit.click()');
      assert.equal(await p.eval('out.at(-1).status'),'queued','Old pounce control withdrew the move');
      await p.eval('window.oldStop=document.querySelector(".raid-cancel")');
      await tap('.raid-cancel');
      assert.equal(await p.eval('out.at(-1).status'),'cancelled');
      await sleep(430);await tap(strike);await noMore(5);
      await p.eval('update("pending");oldStop.click();oldHit.click()');await check('Order sent');
      assert(!await p.eval('!!'+q('.raid-cancel')));
      await p.eval('update("failed",{unknown:true},true)');await check('Unconfirmed');
      await tap('.raid-check');await noMore(5);
      // The live feed can beat a late receipt. Stay blocked, then ask for
      // a fresh pair of reports, never for a second attack.
      await p.eval('update("success",{height:191},true)');
      await check('Updating');
      if(width===390){
        const prior=await p.eval('reads');
        await wait('reads>='+ (prior+2));
        await check('Updating');await noMore(5);
      }
      await p.eval('counterRaid()');
      await check('can hit your king');await check('Fight back');await check('Auto claim is on');
      await ready('.raid-hold progress');await shot('exposed');
      if(width===568) assert(await p.eval(`
        const st=document.querySelector('.prowl-view .stage').getBoundingClientRect();
        const sk=document.querySelector('.prowl-view .strike');
        return st.right<=sk.getBoundingClientRect().left+1 && sk.scrollHeight<=sk.clientHeight+1;
      `),'Keep the pack visible beside the snatch controls');
      await p.eval('pow.settings.enabled=false;empire.emit()');
      await check('Howl paused');
      assert.equal(await p.eval(q('.raid-hold .raid-next')+'.textContent'),'Howl settings');
      assert(!await p.eval('!!'+q('.raid-hold progress')));
      await p.eval('pow.settings.enabled=true;empire.emit()');
      await tap('.raid-hold .raid-links button:last-child');
      await ready(strike);await check('VIEW CLAIM');await noMore(5);
      await tap('.prowl-actions .cyan');await ready('.raid-hold');
      await p.eval('report(false,true,193)');
      assert(!await p.eval('!!'+q('.raid-threat')));
      await ready('.raid-hold');await shot('hold');
      assert.equal(await p.eval('settlements.size'),listeners,'Settled listeners retained');
      await p.eval('pow.tasks.delete("raid-test");win()');await ready('.prize.loot');await check('+4 shards');await shot('loot');
      await wait('!document.querySelector(".deed.failed") || !document.querySelector(".deed.failed").offsetWidth');
      await tap('.prize [href="#/den/daily"]');await ready('.den-shift[open]');
      assert(await p.eval('!!document.querySelector(\'[aria-current="page"][href="#/den"]\')'),'Daily belongs to the Den');
      await p.eval('beat()');await noMore(5);
      assert(await p.eval('!usedSky.isConnected && usedSky.width===0 && !orders'));
      await p.eval('duel();location.hash="#/prowl/1-22"');
      const mark='[data-key=next-theirs]', target=()=>p.eval('out.at(-1).msgs[0].value.targetStructId');
      await ready(strike);await check('Break the guard');
      await tap(strike);await noMore(6);assert.deepEqual(await target(),['5-47']);
      await p.eval('fellGuard()');await ready(strike);await check('Pounce their king');
      assert.match(await p.eval(q(mark)+'.textContent'),/Sun Lion/i);
      await tap('.tactic-open');await ready('.tactic-choice');
      const forecasts=await p.eval('return [...document.querySelectorAll(".tactic-choice")].map(el=>el.innerText)');
      assert.equal(forecasts.length,2);
      for(const row of forecasts) {
        assert(!/Badger/i.test(row) && /DAMAGE\s*2/i.test(row) && /BACK\s*2/i.test(row),row);
      }
      await shot('king-odds');await p.key('Escape');
      // A new guard switches the suggested pairing mid-press. Neither
      // the old nor the new target should receive an attack on release.
      await sleep(425);
      const uncover='rival.structs.delete("5-78");rival.structs.get("5-22").defenders=[];empire.emit()';
      await tap(strike,'cover()');await noMore(6);
      await check('Pack changed · Pick again');
      assert.match(await p.eval(q(mark)+'.textContent'),/Boulder Boar/i);
      await p.eval(uncover);
      if(!mobile){
        await tab(strike);
        await holdSpace('cover()');await noMore(6);
        await p.eval(uncover);
      }
      await tap(mark);await check('Side target');
      assert.match(await p.eval(q(mark)+'.textContent'),/Badger/i);
      await confirm(auto,'auto');await tap(yes);await p.eval('beat()');await noMore(7);
      assert.deepEqual(await target(),['5-22'],'Auto inherited a manual worker target');
      await shot('king-queue');
      // The receipt can move Stop into a new panel before release.
      await tap(auto,'update("success",{height:live.height},true);report(true,true,live.height);charge(8);beat()');
      await check('you’re in control');await noMore(7);
      await p.eval('me.structs.get("5-37").health=1;empire.emit()');
      await confirm(auto,'auto');await tap(yes);await p.eval('beat()');await noMore(8);
      assert.deepEqual(await target(),['5-22'],'Auto picked a worker when the king counters');
      assert.equal(await p.eval('out.at(-1).msgs[0].value.operatingStructId'),'5-11');
      await tap('.raid-auto');await p.eval('update("cancelled",{},true);me.structs.get("5-11").health=2;empire.emit()');
      await confirm(auto,'auto');await tap(yes);await p.eval('beat()');await noMore(8);
      await check('AUTO STOPPED');await shot('danger');
      await p.eval('me.structs.get("5-11").health=6;rival.structs.get("5-22").ambit="space";empire.emit()');
      await check('Leap Star');
      await confirm(auto,'auto');await tap(yes);await p.eval('beat()');await noMore(8);
      await check('LEAP TO STAR');await shot('leap');
      // No reconnect replay. A dropped link invalidates a pending
      // question too, even if the player's old answer button survives.
      if(shots)await wait('!document.querySelector(".deed.failed")');
      await p.eval('openDuel()');
      await confirm(auto,'auto');await tap(yes);
      // A fast reconnect retains a recent height. A report before the
      // socket's first beat must not let Auto use that stale height.
      await p.eval('linkState("down");live.lastBlockAt=Date.now()-200;live.openedAt=Date.now();linkState("live");report(true,true,live.height)');
      assert(await p.eval(q(auto)+'.disabled'));
      await p.eval('document.querySelector(".raid-auto").click()');
      assert(!await p.eval('!!document.querySelector(".rp-choice[open]")'));
      await p.eval('beat()');
      await noMore(8);await check('Auto stopped');await check('Link lost');await shot('link');
      await confirm(auto,'auto');await tap(yes);
      await p.eval('beat()');await noMore(8);await check('Checking both packs');
      await tap(auto);
      await p.eval('report(true,true,live.height)');
      await confirm(auto,'auto');
      await p.eval('const old=document.querySelector(".rp-confirm");linkState("down");old.click();linkState("live");beat()');
      await noMore(8);await ready(auto+'[aria-pressed="false"]');

      // A stale read can put the old Boar back on the board. Later the
      // real guard changes mid-charge, so Auto must re-plan on fresh data.
      await p.eval('cover("5-47")');
      await confirm(auto,'auto');await tap(yes);
      await p.eval('beat()');await check('Checking both packs');await noMore(8);
      await p.eval('for(let i=0;i<8;i++)beat()');
      await check('AUTO STOPPED · CHECK REPORT');await noMore(8);
      // A lingering assignment to a confirmed, absent KO is harmless.
      await p.eval('openDuel();rival.structs.get("5-22").defenders=["5-47"];charge(0)');
      await confirm(auto,'auto');await tap(yes);
      await p.eval('beat()');await noMore(8);
      await check('1/3 Pulse');await check('2 more beats');
      assert.match(await p.eval(q('.raid-fighting .raid-order-pair')+'.innerText'),/Shortcake\s*Sun Lion/i);
      await check('Up to 2 back · No fall expected');await shot('auto-low');
      await p.eval('guardUpdate();beat();beat()');await noMore(8);await check('Checking both packs');
      await shot('auto-wait');
      await p.eval('rival.structs.get("5-22").defenders=["5-78"];report(true,true,live.height);beat()');
      await check('Checking both packs');await noMore(8);
      await p.eval('cover();replay()');await noMore(8);
      await check('4 Pulse · Hit costs 3');await check('No counter expected');await shot('auto-ready');
      await p.eval('beat()');await noMore(9);
      assert.deepEqual(await target(),['5-78'],'Auto ignored the new guard');
      await p.eval('linkState("down");linkState("live");beat()');
      await check('Auto stopped');await check('Link lost');await noMore(9);
      assert.equal(await p.eval('out.at(-1).status'),'queued','Disconnect withdrew an accepted order');
      await p.eval('update("cancelled",{},true)');

      // Even a guard is a real order. Don't sign up for one when no
      // possible follow-up can survive the counter or Pulse is short.
      await p.eval('openDuel();Object.assign(me.structs.get("5-11"),{health:2,defenders:[]});Object.assign(me.structs.get("5-37"),{health:1,protectedStructIndex:0});empire.emit()');
      await confirm(auto,'auto');await tap(yes);
      await p.eval('beat()');await noMore(9);await check('Check counters');
      await p.eval('me.structs.get("5-11").health=6;report(true,true,live.height);charge(0)');
      await confirm(auto,'auto');await tap(yes);
      await check('0/1 Pulse');await noMore(9);
      await p.eval('beat()');await noMore(10);
      assert(await p.eval('out.at(-1).msgs[0].typeUrl.endsWith("MsgStructDefenseSet")'));
      const restart=async setup=>{
        await tap(auto);
        await p.eval('update("cancelled",{},true);openDuel();'+setup);
        await confirm(auto,'auto');await tap(yes);
      };

      // An old, unguarded pack read can finish after EventStructDefender.
      // Its completion time and height alone would permit a lethal hit.
      await restart('addGuard()');
      await p.eval('guardUpdate()');
      await sleep(20);
      await p.eval('report(true,true,live.height,Date.now()-1000);beat()');
      await noMore(10);await check('Checking both packs');
      await p.eval('report(true,true,live.height);rival.readSuperseded=true;beat()');
      await noMore(10);await check('Checking both packs');
      assert.deepEqual(await p.eval('guardActive()'),[3,1],'Old pairing should lose all 3 HP');
      await p.eval('beat()');await noMore(11);
      assert.deepEqual(await target(),['5-78'],'Pounced through a lethal intercept');

      // A previous action can consume the entire reserve. Its receipt
      // and the new pack must both arrive before committing a Pounce.
      await restart('earlierMove()');
      await p.eval('beat();beat()');await noMore(11);
      await check('Another move first');await shot('busy');
      await p.eval('finishMove();report(true,true,live.height,Date.now()-1000);beat()');
      await noMore(11);await check('Checking both packs');
      await p.eval('report(true,true,live.height);earlierMove(8);beat()');
      await check('2/3 Pulse');await noMore(11);
      await p.eval('beat()');await noMore(12);
      assert.deepEqual(await target(),['5-22'],'An unrelated account blocked a ready hit');

      // A skipped height waits for fresh packs. A suspended tab may
      // never see a down event. Its first beat must not silently resume.
      await restart('');
      await p.eval('live.height+=2;beat()');
      await check('Checking both packs');await noMore(12);
      await p.eval('report(true,true,live.height);beat()');await noMore(13);
      await restart('');
      await p.eval('const clock=Date.now;Date.now=()=>clock()+50000;live.height+=32;beat()');
      await noMore(13);await check('AUTO STOPPED · LINK LOST');
      await confirm(auto,'auto');await tap(yes);
      await p.eval('report(true,true,live.height,Date.now()-55000);beat()');
      await noMore(13);await check('Checking both packs');
      await p.eval('report(true,true,live.height);beat()');await noMore(14);
      assert.deepEqual(await target(),['5-22']);
      if(width===320) {
        // A redraw may notice the silence before the resumed beat does.
        await restart('');
        await p.eval('const clock=Date.now;Date.now=()=>clock()+50000;empire.emit();beat()');
        await check('AUTO STOPPED · LINK LOST');await noMore(14);
        await confirm(auto,'auto');await tap(yes);await p.eval('beat()');
        await noMore(14);await check('Checking both packs');
        assert.deepEqual(await p.eval('crossedReads()'),[[true,true,true],[true,true,false]]);
      }

      const fullAuto=async (setup,defense=false)=>{
        if(await p.eval('!!document.querySelector(".raid-status .raid-auto")'))await tap(auto);
        await p.eval('if(out.at(-1)?.status==="queued")update("cancelled",{},true);fullPack('+defense+');'+setup+';empire.emit()');
        await confirm(auto,'auto');await check('replace a fallen guard once');await tap(yes);
      };
      const nextHit=async (n,actor,id,system='primaryWeapon')=>{
        await p.eval('beat();beat()');await noMore(n);
        const v=await p.eval('out.at(-1).msgs[0].value');
        assert.deepEqual([v.operatingStructId,v.targetStructId,v.weaponSystem],[actor,[id],system]);
      };
      // Immediate orders can change the pack without spending Pulse.
      // A pending Nap on the chosen striker matters. One on Mole doesn't.
      await fullAuto('nap("5-102")');
      await p.eval('beat()');await check('Another move first');await noMore(14);
      await p.eval('finishMove();report(true,true,live.height,Date.now()-1000);beat()');
      await noMore(14);await check('Checking both packs');
      await p.eval('me.structs.get("5-102").online=false;report(true,true,live.height);nap("5-114");charge(5)');
      await check('No counter expected');
      await p.eval('beat()');await noMore(15);
      assert.deepEqual(await target(),['5-22']);
      assert.notEqual(await p.eval('out.at(-1).msgs[0].value.operatingStructId'),'5-102');

      // A different Fleet, or a missing slot, can conceal an intercept.
      // After the fresh read, Tide Otter can bypass a tempting Sky KO.
      await fullAuto('rival.fleet.locationId="2-33"');
      await p.eval('beat()');await noMore(15);await check('Checking both packs');
      await fullAuto('rival.structs.get("5-22").locationId="9-33"');
      await p.eval('beat()');await noMore(15);await check('Checking both packs');
      await p.eval('rival.structs.get("5-22").locationId=rival.fleetId;rival.fleet.water[1]="5-299";beat()');
      await noMore(15);await check('Checking both packs');
      await p.eval('rival.fleet.water[1]="";rival.structs.get("5-22").defenders=["5-207"];Object.assign(rival.structs.get("5-207"),{health:1,protectedStructIndex:22});report(true,true,live.height)');
      await check('No counter expected');await shot('ten-kin');
      await nextHit(16,'5-111','5-22');

      // At home the Root guard *does* block their king. Never go
      // after a worker or non-intercepting guard for a cheaper KO.
      await fullAuto(`
        const guards=rival.structs.get("5-22").defenders=["5-207","5-209"];
        for(const id of guards)rival.structs.get(id).protectedStructIndex=22;
        rival.structs.get("5-207").health=1;
      `,true);
      await shot('ten-defense');await nextHit(17,'5-102','5-209');
      await fullAuto('rival.structs.get("5-22").ambit="space"');
      await nextHit(18,'5-107','5-22');
      await fullAuto('rival.structs.get("5-22").ambit="air"');
      await nextHit(19,'5-111','5-22','secondaryWeapon');
      await fullAuto('rival.structs.get("5-22").ambit="water"');
      await nextHit(20,'5-102','5-22');
      await fullAuto('me.structs.get("5-11").health=2');
      await p.eval('beat()');await noMore(20);await check('King low');
      await fullAuto('me.fleet.commandStruct="";me.structs.delete("5-11")',true);
      await p.eval('beat()');await noMore(20);await check('Check king · Use tactics');

      // Refresh only the changed side. A newer, valid pair of reports
      // should unblock Auto even while the fallback is still in flight.
      await fullAuto('charge(2)');
      await p.eval('holdReads();guardUpdate();beat();beat();beat()');
      await check('Checking both packs');await noMore(20);
      assert.deepEqual(await p.eval('delayed'),['1-22']);
      await p.eval('report(true,true,live.height)');
      await nextHit(21,'5-102','5-22');await p.eval('releaseReads()');

      // At home, don't spend the Pulse for a ready clean finish on
      // assigning a guard. Abroad, preserve real cover for the claim.
      const finishNow='me.structs.get("5-11").defenders=[];me.structs.get("5-37").protectedStructIndex=0;rival.structs.get("5-22").health=2;charge(3)';
      await fullAuto(finishNow,true);await check('King KO');await shot('finish-now');
      await nextHit(22,'5-11','5-22');
      await fullAuto(finishNow+';me.structs.get("5-37").online=false;me.structs.get("5-110").online=false');
      await nextHit(23,'5-11','5-22');

      // One witnessed KO restores the Guard choice. A second replacement
      // requires a fresh decision. Missing reports alone never replace Kin.
      await fullAuto(finishNow);
      await p.eval('beat()');await noMore(24);
      assert.equal(await p.eval('out.at(-1).msgs[0].value.defenderStructId'),'5-37');
      await p.eval('postGuard("5-37");me.structs.get("5-11").defenders=[];charge(5);beat()');
      await noMore(24);await check('Checking both packs');
      const beforeKO=await p.eval('reads');
      await p.eval('loseGuard("5-37")');await check('Quill Hog');
      const clearAlert=`(()=>{
        const stage=document.querySelector('.prowl-view canvas.stage'),tray=document.querySelector('#signs');
        if(!tray?.children.length || !stage?.__hits?.length)return false;
        const notice=tray.getBoundingClientRect(),top=stage.getBoundingClientRect().top;
        return notice.height>0 && stage.__hits.every(hit=>top+hit.y-hit.r>=notice.bottom);
      })()`;
      await wait(clearAlert);await shot('new-guard');
      if(width===320) {
        await sleep(850);
        assert.equal(await p.eval('reads'),beforeKO,'Refetched both fresh packs after KO animation');
      }
      await p.eval('paySign()');await ready('#signs .sign-b');await wait(clearAlert);await shot('pay-sign');
      await tap('#signs .sign-b');assert(await p.eval('sawSign'));
      await p.eval('beat();beat()');await noMore(25);
      assert.equal(await p.eval('out.at(-1).msgs[0].value.defenderStructId'),'5-110');
      await p.eval('postGuard("5-110");loseGuard("5-110");beat()');
      await noMore(25);await check('Auto stopped · Check cover');await ready('.rp-ward');

      // Explicitly start again after the two guards fell. Expose claim
      // settings before the last hit. Opening them must not change them.
      await p.eval('pow.settings.enabled=false;charge(5)');
      await confirm(auto,'auto');await tap(yes);
      await tap('.rp-retreat');await tap('.raid-retreat [data-dismiss]');
      await check('Tap Auto Fight to restart');await p.eval('beat()');await noMore(25);
      await confirm(auto,'auto');await tap(yes);
      await ready('.raid-claim-setup');await check('Howl paused');await shot('claim-warning');
      await tap('.raid-claim-setup');await ready('.howl:not([hidden])');await tap('.howl .x');
      assert.equal(await p.eval('pow.settings.enabled'),false);
      await p.eval('pow.settings.enabled=true;pow.settings.autoSubmit=false;empire.emit()');
      await check('Auto claim off');await noMore(25);
      await nextHit(26,'5-11','5-22');
      await p.eval('lastPounce();beat()');
      await check('Auto fight done');await check('Auto claim off');
      assert(!await p.eval('!!document.querySelector(".raid-auto,.raid-hold progress")'));
      await p.eval('pow.settings.autoSubmit=true;empire.emit()');
      await ready('.raid-hold progress');await check('Further hits are optional');await shot('auto-claim');

      // A different ship, a dropped feed and a stale King from an old
      // report must never produce an ETA or a second Pounce prompt.
      const noEta=async label=>{
        await check(label);
        assert(!await p.eval('!!document.querySelector(".raid-hold progress,.prowl-actions,.raid-auto,.raid-finish")'),label);
        await noMore(26);
      };
      // Optional targets must yield to the claim when the Paw locks,
      // our king falls or a new report is needed. Never revive the
      // previous selection when the interrupted view recovers.
      const fightBack='.raid-hold .raid-links button:last-child';
      await tap(fightBack);await ready(strike);
      await p.eval('locked=true;empire.emit()');await noEta('Paw locked');
      await p.eval('locked=false;empire.emit()');await ready('.raid-hold progress');
      await tap(fightBack);await ready(strike);
      await p.eval('me.structs.get("5-11").destroyed=true;empire.emit()');await noEta('Your king fell');
      await p.eval('me.structs.get("5-11").destroyed=false;empire.emit()');await ready('.raid-hold progress');
      await tap(fightBack);await ready(strike);
      await p.eval('rival.readSuperseded=true;empire.emit()');await noEta('Updating packs');
      await p.eval('report(true,true,live.height)');await ready('.raid-hold progress');
      await p.eval('claim.objectId="9-44";empire.emit()');await noEta('Waiting for Howl');
      await p.eval('claim.objectId=me.fleetId;live.lastBlockAt=Date.now()-47000;empire.emit()');
      await noEta('Waiting for link');
      await p.eval('linkState("connecting");beat()');await noEta('Waiting for link');await shot('claim-link');
      await p.eval('live.lastBlockAt=Date.now()-200;live.openedAt=Date.now();linkState("live");report(true,true,live.height)');
      await noEta('Waiting for link');
      await p.eval('holdReads();beat()');await noEta('Updating packs');
      assert.deepEqual(await p.eval('delayed'),['1-11','1-22']);
      await p.eval('releaseReads();report(true,true,live.height)');await ready('.raid-hold progress');
      await p.eval('window.priorFleet=rival.fleet;rival.fleet=null;empire.emit()');
      await noEta('Checking the sky');
      assert.equal(await p.eval('document.querySelectorAll(".raid-hold button").length'),1);
      await p.eval('rival.fleet=priorFleet;Object.assign(rival.structs.get("5-22"),{destroyed:false,health:2});beat()');
      await noEta('Checking the sky');
      await p.eval('rival.structs.get("5-22").destroyed=true;me.structs.get("5-11").destroyed=true;empire.emit()');
      await noEta('Your king fell');
      await p.eval('me.structs.get("5-11").destroyed=false;claim.status="submitting";empire.emit()');
      await noEta('Claiming…');assert(await p.eval('document.querySelector(".rp-retreat").disabled'));
      await p.eval('pow.tasks.delete(claim.id);win(live.height+1)');
      await ready('.prize.loot');await check('+4 shards');await noMore(26);
      assert(!p.requests.some(r=>r.method==='POST'));
      assert.deepEqual(p.exceptions,[]);
      console.log(width+'×'+height,mobile?'touch':'keyboard',width===390?'4× CPU':'1× CPU','Hunt '+huntMs+'ms, update '+ms+'ms, idle '+idle.join('/')+' canvas/read, 26 intercepted orders, solo king, Pulse, guard → king → claim, crossed reads, lanes, reconnect, ten-Kin packs and alerts OK');
    } catch(e) {
      await shot('error').catch(()=>{});
      console.error(width,e,await p.eval('location.hash+" "+document.body.innerText.slice(-600)').catch(()=>''),p.exceptions.slice(0,1));
      process.exitCode=1;
      break;
    } finally { await p.close(); }
  }
} finally { await browser.close(); }
process.exit(process.exitCode??0);
