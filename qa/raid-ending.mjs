// node qa/raid-ending.mjs [local Vite origin]. Optional RAID_SHOTS directory.
// Only synthetic confirmed events in an isolated guest. No queue, network
// reads, signing, broadcast, live sessions or persistence across runs.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {launchChrome,sleep} from './lib/cdp.mjs';
import {fixtures} from './lib/chiefs.mjs';

const base=new URL(process.argv[2]||'http://127.0.0.1:5193/');
assert(base.protocol==='http:'&&['localhost','127.0.0.1'].includes(base.hostname),'Loopback only');
const shots=process.env.RAID_SHOTS;
if(shots)await mkdir(shots,{recursive:true});

async function scenes({me,rival,paw,job,load,txq,empire,typeOf}) {
  const {toast}=await load('core/dom');
  const {splash}=await load('ui/alarms');
  const {live}=await load('chain/live');
  const {wallet}=await load('wallet/wallet');
  const {pow}=await load('pow/pow');
  const {renameKin}=await load('game/kin-bonds');
  pow.save=pow.submit=()=>{window.orders++;throw Error('Unexpected preference or order')};
  // Only deliver to listeners added by subsequently opened views. Never
  // touch the app's feed, transaction manager or existing observers.
  const listen=(store,fn)=>{
    const listeners=new Set();
    store[fn]=f=>{listeners.add(f);return ()=>listeners.delete(f)};
    return event=>listeners.forEach(f=>f(event));
  };
  const announce=listen(live,'onTx'), settle=listen(txq,'onSettled');
  window.show('chief');
  localStorage.setItem('furrency.path.done.'+me.playerId,'1');
  me.address=paw.address;
  Object.assign(live,{height:260,lastBlockAt:Date.now(),state:'live'});
  empire.players.set(me.playerId,me);
  empire.players.set(rival.playerId,rival);
  const make=(name,height,value,events=[])=>{
    const createdAt=Date.now()-10000+height;
    const j=job(name,'success',{height,events,createdAt,updatedAt:createdAt+10,id:name+'-'+height});
    Object.assign(j.msgs[0].value,value);
    return j;
  };
  const move=(h,planet=rival.planetId)=>make('FleetMove',h,{destinationLocationId:planet});
  const shot=(h,who=me.playerId,foe=rival.playerId)=>make('StructAttack',h,{operatingStructId:'5-11'},[
    {type:'EventAttack',data:{eventAttackDetail:{attackerStructId:'5-11',attackerPlayerId:who,attackerStructTypeId:1,
      attackerHealthAfter:5,eventAttackShotDetail:[{targetPlayerId:foe,targetStructId:'5-22',targetStructTypeId:8,
        targetHealthAfter:2,targetHealthMax:6,damage:4,targetCountered:true,targetCounteredDamage:1}]}}},
  ]);
  const read=(height,status)=>({type:'EventRaid',data:{eventRaidDetail:{fleetId:me.fleetId,planetId:rival.planetId,status,height}}});
  window.alarms=()=>{
    toast('POUNCED · GRUMBLEPAW','enemy',30000,{label:'LOOK',run:()=>{}});
    splash('YOUR KING FELL','BY BEEZH-VULCAN-4348','ember');
    toast('YOUR KING FELL · BEEZH-VULCAN-4348','enemy',30000,{label:'PAY BACK',run:()=>{window.payBack=true}});
  };
  window.turn=phase=>{
    paw.playerId=me.playerId;
    Object.assign(live,{height:260,state:'live'});
    Object.assign(rival.fleet,{status:'onStation',locationId:rival.planetId});
    Object.assign(rival,{target:null,readHeight:260});
    Object.assign(me.structs.get('5-11'),{destroyed:false,health:6,online:true,defenders:[]});
    me.target=null;
    rival.name=phase==='empty'?'PinklewhiskerPenguinTheMagnificent':'Prickle';
    Object.assign(me,{ore:phase==='loot'?4:0,readHeight:phase==='loot'?200:255,readAt:Date.now()});
    Object.assign(me.fleet,{status:'onStation',locationId:me.planetId});
    const finalBlock=phase==='loot'?251:250;
    const end=phase==='retreat'?move(finalBlock,me.planetId):make('PlanetRaidComplete',finalBlock,{});
    end.events=[read(finalBlock,phase==='retreat'?5:phase.startsWith('defeat')?1:3)];
    if(phase==='loot')end.events.push({type:'EventOreTheft',data:{thiefPlayerId:me.playerId,victimPlayerId:rival.playerId,amount:'4'}});
    const attacks=[shot(144),shot(208),shot(203),shot(203),shot(207,'1-33'),shot(211,me.playerId,'1-33'),
      {...shot(210),status:'failed'}, {...shot(215),playerId:'1-99'}, {...shot(213),account:3}];
    const crown=j=>Object.assign(j.events[0].data.eventAttackDetail.eventAttackShotDetail[0],
      {targetStructTypeId:1,targetHealthAfter:0,targetDestroyed:true,targetCountered:false});
    // Stale, wrong opponent and failed pounces must never count as king kills.
    for(const j of [attacks[0],attacks[5],attacks[6]])crown(j);
    if(phase==='defeat'||phase==='defeatTie')crown(attacks[1]);
    if(phase==='defeatTie')attacks[1].height=finalBlock;
    const jobs=[end,move(130),move(180,me.planetId),...attacks,move(200)];
    if(phase==='wrong')end.playerId='1-66';
    if(phase==='wrongSigner')end.signer='elsewhere';
    if(phase==='stale')jobs.push(move(255));
    if(phase==='projected')end.events=[];
    if(phase==='failed')end.status='failed';
    if(phase==='active'){
      Object.assign(me.fleet,{status:'away',locationId:rival.planetId});
      me.readHeight=260;
    }
    txq.jobs=phase==='active'||phase==='late'?[move(200),shot(211)]:jobs;
    if(phase==='defend'){
      txq.jobs=[];
      Object.assign(rival.fleet,{status:'away',locationId:me.planetId});
      rival.target=me.planet;
    }
    wallet.emit();empire.emit();txq.emitLocal();
  };
  window.leaveDen=height=>{
    Object.assign(rival.fleet,{status:'onStation',locationId:rival.planetId});
    Object.assign(rival,{target:null,readHeight:height});
    empire.emit();
  };
  window.lastStand=()=>{
    me.ore=4;
    announce({height:264,hash:'test-final-defense',events:[
      {type:'EventAttack',data:{attackerPlayerId:rival.playerId,attackerStructId:'5-22',attackerStructTypeId:1,
        attackerHealthAfter:6,eventAttackShotDetail:[{targetStructId:'5-11',targetPlayerId:me.playerId,
          targetStructTypeId:1,targetDestroyed:true,targetHealthAfter:0,damage:2,targetHealthMax:6}]}}
    ]});
  };
  window.defend=mode=>{
    const raid=(status,fleetId=rival.fleetId,planetId=me.planetId)=>({type:'EventRaid',data:{eventRaidDetail:{fleetId,planetId,status}}});
    const stolen=(thiefPlayerId=rival.playerId,victimPlayerId=me.playerId,amount='2')=>
      ({type:'EventOreTheft',data:{eventOreTheftDetail:{thiefPlayerId,victimPlayerId,amount}}});
    const cases={
      stolen:[stolen()],held:[raid(1)],withdrew:[{type:'EventRaid',data:raid(5).data.eventRaidDetail}],
      foreign:[stolen('1-77')],victim:[stolen(undefined,'1-33')],invalid:[stolen(undefined,undefined,'-1')],
      conflict:[stolen(),raid(1)],other:[raid(1,'9-77')],elsewhere:[raid(5,undefined,'2-77')],
      clash:[raid(1),raid(5)],arrived:[raid(0)],empty:[raid(3)],down:[raid(1)],old:[stolen()],
    };
    if(mode==='down')live.state='down';
    if(mode==='stolen')me.structs.get('5-11').destroyed=true;
    announce({height:mode==='old'?260:268,events:cases[mode],hash:'fixture-'+mode});
    live.state='live';
  };
  window.theftAlerts=()=>{
    splash('SNATCHED!','−2 SHARDS · PRICKLE','ember');
    toast('−2 SHARDS · PRICKLE','enemy',30000,{label:'PAY BACK',run:()=>{}});
  };
  window.complete=mode=>{
    const height=mode==='stale'?258:mode==='current'?265:264;
    const event=read(height,3);
    if(mode==='wrong')event.data.eventRaidDetail.fleetId='9-999';
    announce({height,events:[event],hash:'synthetic-'+height});
  };
  window.reply=(owned,pruned)=>{
    const j=make('PlanetRaidComplete',258,{},[read(258,3)]);
    if(!owned){j.signer='someone-else';j.id='unrelated'}
    if(!pruned)txq.jobs.push(j);
    settle(j);
  };
  window.refreshPanel=state=>{
    me.readHeight=270;
    me.readAt=Date.now();
    me.fleet.status=state==='away'?'away':'onStation';
    me.fleet.locationId=state==='away'?rival.planetId:me.planetId;
    if(state==='switch')paw.playerId=rival.playerId;
    if(state==='down')live.state='down';
    if(state==='home')live.state='live';
    empire.emit();
  };
  window.balance=()=>me.ore;
  window.duty=mode=>{
    const king=me.structs.get('5-11');
    const guard={...king,typeId:2,type:typeOf(2),id:'5-37',locationId:me.fleetId,health:4,defenders:[]};
    const striker={...guard,typeId:8,type:typeOf(8),id:'5-38',health:3};
    me.structs.set(guard.id,guard); me.structs.set(striker.id,striker);
    king.defenders=mode==='watch'?[guard.id]:[];
    renameKin(me.playerId,guard.id,'CampfireCheese');
    renameKin(me.playerId,striker.id,'LittleBiscuit');
    renameKin(rival.playerId,guard.id,'EnemyPrivate');
    Object.assign(me,{readAt:Date.now(),readHeight:260,target:rival.planet});
    txq.jobs=[move(250)];
    empire.emit();
    const attack=(height,unit,ko=false)=>{
      const j=shot(height);
      j.msgs[0].value.operatingStructId=unit.id;
      const d=j.events[0].data.eventAttackDetail;
      Object.assign(d,{attackerStructId:unit.id,attackerStructTypeId:unit.typeId,attackerHealthAfter:unit.health});
      Object.assign(d.eventAttackShotDetail[0],{targetStructTypeId:ko?1:8,targetStructId:ko?'5-22':'5-411',
        damage:2,targetDestroyed:ko,targetHealthAfter:ko?0:2});
      txq.jobs.push(j);
    };
    attack(262,striker); attack(265,king,true); attack(266,striker);
    if(mode!=='watch'){
      const hit={type:'EventAttack',data:{attackerPlayerId:rival.playerId,attackerStructId:'5-411',
        attackerStructTypeId:8,attackerHealthAfter:2,eventAttackShotDetail:[{
          targetPlayerId:me.playerId,targetStructId:king.id,targetStructTypeId:1,targetHealthAfter:6,
          blocked:true,blockedByStructId:guard.id,blockedByStructTypeId:mode==='wrongType'?9:guard.typeId,
          evaded:mode==='dodge',blockerHealthAfter:mode==='fell'?0:3,blockerDestroyed:mode==='fell',damage:1}]}};
      announce({height:mode==='old'?240:267,events:[hit],hash:'test-guard'});
    }
    const events=[read(270,3),{type:'EventOreTheft',data:{thiefPlayerId:me.playerId,victimPlayerId:rival.playerId,amount:'4'}}];
    announce({height:270,events,hash:'test-team'});
    me.ore=4;
    window.printComic=()=>{
      txq.jobs.push(make('PlanetRaidComplete',270,{},events));
      wallet.emit();
    };
    if(mode!=='block')window.printComic();
    // The latest roster by itself must never infer a role on this trip.
    king.defenders=[guard.id];
  };
  window.lockPaw=value=>{window.locked=value;wallet.emit()};
}

const browser=await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
try {
  for(const [width,height] of [[320,568],[568,320],[480,320],[390,844],[844,390],[768,1024],[1280,800],[1440,900]]) {
    if(process.env.RAID_WIDTH && Number(process.env.RAID_WIDTH)!==width) continue;
    const phone=width<800;
    const p=await browser.newPage({isolated:true,width,height});
    const wait=expr=>p.waitFor(expr,{timeout:7000,every:60});
    const q=sel=>'document.querySelector('+JSON.stringify(sel)+')';
    const shot=async name=>{
      if(!shots)return;
      if(phone)await sleep(160); // Let the browser's touch highlight fade.
      await p.screenshot(join(shots,width+'-'+name+'.png'));
    };
    await p.setViewport(width,height,{mobile:phone});
    await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
      window.WebSocket=class extends EventTarget{close(){} send(){}};
      const read=window.fetch;
      window.fetch=(input,opts)=>{
        const req=new Request(input,opts);
        if(req.method!=='GET'||new URL(req.url).origin!==location.origin||req.url.includes('/__relay/'))
          return Promise.reject(new Error('Offline raid fixtures'));
        return read(req);
      };
    `});
    async function tap(sel){
      await wait(q(sel)+' && !'+q('.wipe'));
      const [x,y,clear]=await p.eval(`const el=${q(sel)}, r=el.getBoundingClientRect();
        const x=r.x+r.width/2, y=r.y+r.height/2;
        return [x,y,el.contains(document.elementFromPoint(x,y))]`);
      assert(clear,sel+' obscured at '+width);
      if(phone){
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }else{
        for(let i=0;i<45&&!(await p.eval('document.activeElement==='+q(sel)));i++)await p.key('Tab');
        assert(await p.eval('document.activeElement==='+q(sel)),sel+' unreachable by keyboard');
        await p.key('Enter');
      }
      await sleep(80);
    }
    async function fit(){
      // The strike dock becomes an inline-size query container only when
      // the receipt replaces the watch or battle panel. Allow a layout
      // pass for the new container before hit testing in landscape.
      await p.eval('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
      const result=await p.eval(`
        const card=document.querySelector('.raid-finish'),art=card.querySelector('canvas');
        const rect=card.getBoundingClientRect(),view=card.closest('.prowl-view').getBoundingClientRect();
        const errors=[...card.querySelectorAll('a,button')].flatMap(b=>{
          const r=b.getBoundingClientRect();
          return r.width<30||r.height<30||b.scrollWidth>b.clientWidth+1||r.top<rect.top||r.bottom>rect.bottom||
            !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))?[b.textContent]:[];
        });
        return {errors,top:rect.top,bottom:rect.bottom,left:rect.left,right:rect.right,viewport:[view.right,view.bottom,view.top,view.left],
          lit:art.getContext('2d').getImageData(180,180,1,1).data[3]===255,
          minHeight:Math.min(...[...card.querySelectorAll('a,button')].map(el=>el.getBoundingClientRect().height))};
      `);
      assert(result.lit && !result.errors.length && result.top>=result.viewport[2] && result.bottom<=result.viewport[1] &&
        result.left>=result.viewport[3] && result.right<=result.viewport[0],'At '+width+': '+JSON.stringify(result));
      return result.minHeight;
    }
    try{
      await p.send('Page.bringToFront');
      await p.send('Emulation.setFocusEmulationEnabled',{enabled:true});
      await p.goto(base+'#/den');
      await wait(q('.den-drill')+' && !'+q('#boot'));
      await p.eval('document.fonts.ready.then(()=>true)');
      await p.eval('('+fixtures.toString()+')('+scenes.toString()+')');
      const row=async phase=>{
        await p.eval('location.hash="#/den"');
        await wait(q('.den-view')+' && !'+q('.wipe'));
        await p.eval('turn('+JSON.stringify(phase)+');location.hash="#/prowl/1-22"');
        await wait(q('.prowl-view .strike > *, .raid-preview:not([hidden])')+' && !'+q('.wipe'));
        await sleep(50);
      };
      if(width===320)for(const name of ['wrong','wrongSigner','stale','projected','failed']){
        await row(name);
        assert(!await p.eval('!!'+q('.prize')),'Incorrect ending for '+name);
      }
      if(width===320){
        await row('defeatOther');
        assert.match(await p.eval(q('.raid-finish p')+'.textContent'),/^Your king fell/);
        await row('defeatTie');
        assert.match(await p.eval(q('.raid-finish p')+'.textContent'),/^Both kings fell/);
      }
      if(width===320||width===1280){
        await row('active');
        await p.eval('complete("stale");complete("wrong")');
        assert(!await p.eval('!!'+q('.prize')),'Old or other-pair public event');
        await p.eval('complete("current");refreshPanel("home")');
        await wait(q('.raid-finish.empty'));
        await tap('.raid-link');
        await tap('.raid-journal nav .paper');
        await wait(q('.raid-preview:not([hidden])'));
        await p.eval('complete("current")');
        assert(await p.eval('!!'+q('.raid-preview:not([hidden])')),'Replayed report');
        await row('late');
        await p.eval('reply(false)');
        assert(await p.eval('!!'+q('.raid-preview:not([hidden])')),'Accepted another signer');
        await p.eval('reply(true,'+(width===320)+')');
        await wait(q('.raid-finish.empty'));
        await tap('.raid-link');
        await p.eval('refreshPanel("switch")');
        await wait('!'+q('.raid-journal'));
        assert(!await p.eval('!!'+q('.strike .prize')),'Profile switch kept old result');
      }
      let minimum=Infinity;
      if(width===320||width===1280){
        await row('late');
        await p.eval('defend("stolen");defend("held")');
        assert(!await p.eval('!!'+q('.prize')),'No defense witnessed');
        await row('defend');
        await p.eval('reply(true)');
        assert(!await p.eval('!!'+q('.prize')),'An old outbound callback replaced the defense');
        for(const mode of ['old','down','clash','foreign','victim','invalid','other','elsewhere','conflict','arrived','empty']){
          await p.eval('defend('+JSON.stringify(mode)+')');
          assert(!await p.eval('!!'+q('.prize')),'Incorrect defense for '+mode);
        }
        await p.eval('leaveDen(267);defend("held")');
        assert(!await p.eval('!!'+q('.prize')),'Unrelated block after a silent departure');
      }
      for(const [mode,label] of [['stolen','−2 SHARDS'],['held','DEN HELD'],['withdrew','RIVAL LEFT']]){
        await row('defend');
        if(mode==='stolen'){
          await p.eval('lastStand()');
          await wait(q('.raid-watch')+' && '+q('.prowl-view .stage')+'.__hits?.length===0');
          assert(!await p.eval('!!'+q('.raid-auto,.prowl-actions,.raid-finish')),'Enabled moves after last defender fell');
          assert.match(await p.eval(q('.warbar')+'.innerText'),/Under raid/i);
          assert.match(await p.eval(q('.raid-watch')+'.innerText'),/4 shards at risk/i);
          assert(await p.eval('!!'+q('.raid-watch a[href="#/den"]')));
          await tap('.raid-watch .raid-check');await shot('last-defender');
          await p.eval('refreshPanel("down");defend("down")');
          assert.match(await p.eval(q('.raid-watch')+'.innerText'),/Result unknown/i);
          await p.eval('refreshPanel("home")');
        }
        if(mode==='withdrew')await p.eval('leaveDen(268)'); // same-block refresh race
        await p.eval('defend('+JSON.stringify(mode)+');leaveDen(268)');
        await wait(q('.raid-finish.'+mode));
        assert.equal(await p.eval(q('.raid-stamp strong')+'.textContent'),label);
        assert.deepEqual(await p.eval('[...document.querySelectorAll(".raid-choices > *")].map(a=>a.getAttribute("href"))'),
          ['#/den','#/homecoming/1-22','#/homecoming/stars']);
        if(mode==='stolen'){
          await p.eval('theftAlerts()');
          await wait(q('#signs .sign.on .sign-b'));
        }
        minimum=Math.min(minimum,await fit());
        await shot(mode);
        await p.eval('document.querySelector("#signs").replaceChildren();document.querySelector(".splash.ember")?.remove()');
        if(width===320 || width===1280) {
          const page=mode==='stolen'?'#/den':mode==='held'?'#/homecoming/1-22':'#/homecoming/stars';
          const tab=mode==='held'?'rivals':'stars';
          await tap('.raid-choices [href="'+page+'"]');
          await wait(q(mode==='stolen'?'.den-view':'.homecoming [data-key="'+tab+'"][aria-pressed="true"]'));
        }else if(mode==='stolen') {
          await p.eval('turn("defend");defend("held")');
          assert(!await p.eval('!!'+q('.raid-finish')),'A new defense inherited a stale result');
        }else if(mode==='held'){
          await p.eval('refreshPanel("switch")');
          assert(!await p.eval('!!'+q('.raid-finish')),'Switched Paw inherited a defense');
        }
      }
      for(const [phase,label] of [['empty','EMPTY DEN'],['defeat','RAID LOST'],['retreat','RETREATED'],['loot','+4 SHARDS']]){
        await row(phase);
        await wait(q('.raid-finish.'+phase));
        const text=()=>p.eval(q('.raid-finish')+'.innerText');
        assert((await text()).includes(label));
        const comic=await p.eval(q('.raid-choices .pink')+'?.getAttribute("href")');
        assert.equal(comic,phase==='loot'?'#/book/raid-251':phase==='empty'?'#/book/raid-250':undefined);
        if(phase==='defeat'){
          assert.match(await text(),/Their king fell first/);
          if(width===1440)await p.emulateMedia({'prefers-reduced-motion':'no-preference'});
          await p.eval('alarms()');
          await wait(q('#signs .sign.on:last-child .sign-b'));
          const test=await p.eval(`
            const tray=document.querySelector('#signs'),a=tray.getBoundingClientRect();
            const r=document.querySelector('.raid-finish').getBoundingClientRect();
            const b=tray.querySelector('.sign:last-child button'),c=b.getBoundingClientRect();
            const banner=document.querySelector('.splash.ember');
            return {live:tray.role==='status'&&tray.getAttribute('aria-live')==='polite',
              visible:document.elementFromPoint(c.x+c.width/2,c.y+c.height/2)===b,
              overlap:a.right>r.left && r.right>a.left && a.bottom>r.top && r.bottom>a.top,
              burst:!!banner && getComputedStyle(banner).clipPath==='none',tray:a.toJSON(),card:r.toJSON()};
          `);
          await shot('alerts');
          assert(test.live&&test.visible&&!test.overlap&&!test.burst,JSON.stringify(test));
        }
        if(phase==='loot'){
          assert((await text()).toLowerCase().includes('checking pack'));
          await p.eval('window.art='+q('.raid-finish canvas')+'; refreshPanel("away")');
          assert((await text()).toLowerCase().includes('pack away'));
          assert((await text()).includes('4 shards exposed'));
          await shot('away');
          await p.eval('refreshPanel("down")');
          assert((await text()).toLowerCase().includes('checking pack'));
          await p.eval('refreshPanel("home")');
          assert.equal(await p.eval('art==='+q('.raid-finish canvas')),true,'Redrew art on a block');
        }
        assert((await text()).toLowerCase().includes('pack home'));
        await shot(phase);
        minimum=Math.min(minimum,await fit());
        if(phase==='loot'&&width===320) {
          await p.setViewport(568,320,{mobile:true});await sleep(175);await fit();
          await p.setViewport(width,height,{mobile:true});await sleep(175);await fit();
        }
        if(phase==='defeat'||phase==='retreat'||phase==='loot'){
          await tap('.raid-finish .raid-link');
          await wait(q('.raid-journal[open]'));
          const log=await p.eval(q('.raid-journal ol')+'.innerText');
          assert.deepEqual(log.match(/#\d+/g),['#203','#208']);
          assert(log.includes('BACK')&&log.includes('−4'));
          assert.equal(await p.eval('document.querySelectorAll(".raid-journal .raid-duel canvas").length'),4);
          if(phase==='defeat'){
            assert.match(log,/THEIR SUN LION FALLS/);
            assert.match(await p.eval(q('.raid-journal footer')+'.innerText'),/Guard your king/);
            await shot('double-fall');
          }
          assert(await p.eval('document.activeElement.matches(".raid-journal .yellow")'));
          if(phase==='retreat')await shot('log');
          await p.key('Escape');
          await wait('!'+q('.raid-journal'));
          if(!phone)assert(await p.eval('document.activeElement.matches(".raid-link")'));
          if(phase==='defeat'){
            await tap('#signs .sign:last-child .sign-b');
            assert.equal(await p.eval('!!window.payBack'),true);
            await p.eval('document.querySelector("#signs").replaceChildren();document.querySelector(".splash.ember")?.remove()');
            await p.emulateMedia({'prefers-reduced-motion':'reduce'});
          }
        }
        if(phase==='loot'){
          assert.equal(await p.eval('balance()'),4);
          await tap('.raid-choices [href="#/den/daily"]');
          await wait(q('.den-shift[open] .ds-stats'));
          assert((await p.eval(q('.ds-stats')+'.innerText')).includes('4'));
          await shot('daily');
        }
      }
      if(width===320 || width===1280) {
        await row('retreat');
        await wait(q('.raid-finish.retreat'));
        await p.eval('location.hash="#/hunt/1-22"');
        await wait(q('.hunt-game')+' && !'+q('.wipe'));
        await p.eval('location.hash="#/prowl/1-22"');
        await wait(q('.raid-preview:not([hidden])')+' && !'+q('.wipe'));
        assert(!await p.eval('!!'+q('.raid-finish')),'A new preview reopened the last result');
      }
      for(const mode of width===320?['block','watch','old','wrongType','dodge','fell']:['block']){
        await row('active');
        await p.eval('duty('+JSON.stringify(mode)+')');
        await wait(q('.raid-finish.loot'));
        assert(!await p.eval('!!'+q('.raid-salute')),'No return claim on an old away reading');
        await p.eval('refreshPanel("home")');
        const back=mode==='watch'||mode==='block';
        assert.equal(await p.eval('!!'+q('.raid-salute')),back,'Guard return on '+mode);
        if(back) {
          assert.equal(await p.eval(q('.raid-salute')+'.textContent'),'CampfireCheese');
          assert.match(await p.eval(q('.raid-finish p')+'.textContent'),mode==='watch'?/guarded your king/:/blocked for your king/);
          assert.equal(await p.eval(q('.raid-finish canvas')+'.dataset.sig'),'ending-loot-1-guard-2');
        }
        assert.match(await p.eval(q('.raid-star')+'.innerText'),/SUN LION.*BEAT THEIR KING/s);
        await fit(); if(mode==='block') await shot('team');
        await tap('.raid-link'); await wait(q('.raid-lineup'));
        const roll=await p.eval(q('.raid-lineup')+'.innerText');
        assert.match(roll,/LittleBiscuit.*2 pounces · 4 damage/is);
        assert.match(roll,/SUN LION.*1 pounce · 2 damage/s);
        assert.equal(roll.includes('Made it home'),back);
        assert.equal(roll.includes('Fell on guard'),mode==='fell');
        assert.equal(roll.includes('CampfireCheese'),back||mode==='fell');
        assert(!roll.includes('EnemyPrivate'));
        if(mode==='block') {
          // The live result can reach the dock before the Paw's receipt
          // adds a comic. A player already reading the log stays there.
          assert.equal(await p.eval(q('.raid-choices .pink')+'.getAttribute("href")'),'#/book');
          await p.eval(`window.openLog=document.querySelector('.raid-journal');
            window.logButton=document.querySelector('.raid-link'); printComic()`);
          await wait(q('.raid-choices [href="#/book/raid-270"]'));
          assert(await p.eval('openLog.isConnected && openLog.open && logButton.isConnected'),
            'Late comic closed the raid log');
          await shot('roll');
          await p.eval('lockPaw(true)');await wait('!'+q('.raid-journal'));
          assert(!await p.eval(q('.prowl-view')+'.textContent.includes("CampfireCheese")'));
          await tap('.raid-link'); await wait(q('.raid-lineup'));
          assert(!/CampfireCheese|LittleBiscuit|EnemyPrivate/i.test(await p.eval(q('.raid-journal')+'.textContent')));
        }
        await p.key('Escape'); await wait('!'+q('.raid-journal'));
        if(mode==='block')await p.eval('lockPaw(false)');
      }
      assert.equal(await p.eval('orders'),0);
      assert.deepEqual(p.exceptions,[]);
      assert(!p.requests.some(r=>r.method!=='GET'||r.url.includes('/__relay/')||!r.url.startsWith(base.origin+'/')));
      console.log(width+'×'+height,'· four raids, three defenses, double fall, actionable alerts, team credit, block, home, privacy and Daily. Smallest button',minimum+'px');
    }catch(e){
      await shot('error').catch(()=>{});
      console.error(width,e.message,await p.eval('document.body.innerText.slice(-700)').catch(()=>''),p.exceptions.slice(0,2));
      process.exitCode=1;
      break;
    }finally{await p.close()}
  }
} finally {await browser.close()}
process.exit(process.exitCode||0);
