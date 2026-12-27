// An offline return to a changed Den. No wallet, signing, network or live orders.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { fixtures } from './lib/chiefs.mjs';

const url=new URL(process.argv[2] || 'http://127.0.0.1:5193/');
assert(url.protocol==='http:' && ['127.0.0.1','localhost'].includes(url.hostname));

async function setup({me,rival,load,empire,typeOf}){
  const {saveVisit,rememberFall,hasNewMail}=await load('game/homecoming');
  const {renameKin}=await load('game/kin-bonds');
  const {rememberEncounters}=await load('game/encounters');
  show('chief');
  const pid=me.playerId, old='5-39', fresh='5-40';
  const boar=id=>({id,typeId:8,type:typeOf(8),health:3,built:true,online:true,defenders:[]});
  me.structs.set(old,boar(old));
  renameKin(pid,old,'Pancake');
  rememberFall(me,old,92);
  me.structs.delete(old);
  me.structs.set(fresh,boar(fresh));
  renameKin(pid,fresh,'Marshmallow');
  const now=Date.now(), king={id:'5-11',type:1};
  saveVisit(pid,{height:33,at:now-3600000,kin:[king,{id:old,type:8}],ore:2,alpha:'0'},false);
  // Let the same return observer used in the game compare the new state.
  me.alpha=1000000n;
  rememberEncounters(pid,[
    {rival:rival.playerId,height:95,kind:'stolen',shards:2},
    {rival:rival.playerId,height:22,kind:'won',shards:3},
    {rival:'1-33',height:21,kind:'retreat',shards:0},
  ]);
  window.lockPaw=yes=>{window.locked=yes;empire.emit();};
  window.unread=()=>hasNewMail(pid);
  window.repeat=()=>empire.emit();
  // Replay a guard taking the last hit. Exercise only the alert reader, never
  // the shared feed or the queue. The snapshot may have reported a loss first.
  const {live}=await load('chain/live'), {startAlarms,losses}=await load('ui/alarms');
  window.guardFalls=()=>{
    let announce;
    const listen=live.onTx;
    live.onTx=handler=>{announce=handler;};
    try{startAlarms(()=>{});}finally{live.onTx=listen;}
    losses.seen(pid);
    losses.add(pid,'BOULDER BOAR LOST',null,fresh);
    const shot={targetStructId:king.id,blockedByStructId:fresh,blockerDestroyed:true};
    const attack={attackerPlayerId:rival.playerId,eventAttackShotDetail:[shot]};
    const tx={height:105,events:[{type:'EventAttack',data:{eventAttackDetail:attack}}]};
    announce(tx);announce(tx);
    me.structs.delete(fresh);empire.emit();
    return losses.list(pid);
  };
  empire.players.set(rival.playerId,rival);
  empire.players.set(pid,me);empire.emit();
}
const browser=await launchChrome({gpu:true,extraArgs:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']});
try{
  for(const [width,height] of [[320,568],[568,320],[390,844],[1440,900]]){
    const mobile=width<800;
    const p=await browser.newPage({isolated:true,width,height});
    const q=sel=>'document.querySelector('+JSON.stringify(sel)+')';
    const shot=async name=>{
      if(process.env.MAIL_SHOTS)await p.screenshot(join(process.env.MAIL_SHOTS,width+'-'+name+'.png'));
    };
    async function press(sel){
      const xy=await p.eval(`const a=${q(sel)}; a.scrollIntoView({block:'center',behavior:'instant'});
        const r=a.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2;
        return a.contains(document.elementFromPoint(x,y))?[x,y]:null`);
      assert(xy,'Covered '+sel+' at '+width);
      const [x,y]=xy;
      if(mobile){
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await p.click(x,y);
      await sleep(160);
    }
    const content=()=>p.eval(q('.homecoming')+'.innerText');
    const fits=async()=>assert.deepEqual(await p.eval(`[...document.querySelectorAll('.homecoming,.hc-page,.hc-words,.homecoming button,.homecoming nav,.homecoming a')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className)`),[],'No overflow at '+width);
    try {
      await p.setViewport(width,height,{mobile,scale:width===390?2:1});
      if(width===320)await p.emulateMedia({'prefers-reduced-motion':'reduce'});
      await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
      await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
        performance.setResourceTimingBufferSize(3000);
        window.WebSocket=class extends EventTarget{close(){} send(){}};
        const get=window.fetch;
        window.fetch=(s,o)=>{
          const r=new Request(s,o);
          if(new URL(r.url).origin!==location.origin || r.method!=='GET' || r.url.includes('/__relay/'))return Promise.reject(Error('offline'));
          return get(r);
        };`});
      await p.goto(url.href+'#/homecoming');
      await p.waitFor('!!document.querySelector(".hc-page") && !document.querySelector(".wipe")');
      await p.eval('document.fonts.ready.then(()=>true)');
      assert.match(await content(),/NEW PAW/);
      await p.eval('('+fixtures.toString()+')('+setup.toString()+')');
      await sleep(300);
      const text=await content();
      for(const term of ['Welcome back','Marshmallow','Pancake','−2 SHARDS','+1.00 Alpha'])assert(text.includes(term),term+' missing at '+width+' '+text);
      assert.equal(await p.eval('unread()'),false);
      await fits();await shot('mail');
      await press('.hc-words button');
      assert.match(await content(),/SUN LION/);
      await press('nav [data-key=rivals]');
      await fits();await shot('rivals');
      assert.match(await content(),/1 W · 1 L/);
      assert.equal(await p.eval(q('.hc-action')+'.hash'),'#/hunt/1-22');
      await press('nav [data-key=stars]');
      await press('[data-key=light]');
      assert.match(await content(),/1 LIT/);await fits();await shot('stars');
      await p.eval('window.count=0;new MutationObserver(m=>count+=m.length).observe(document.querySelector(".homecoming"),{subtree:true,childList:true,attributes:true});for(let i=0;i<5;i++)repeat()');
      assert.equal(await p.eval('count'),0);
      await p.eval('lockPaw(true)');
      assert.doesNotMatch(await content(),/Pancake|Marshmallow|Prickle/);
      await p.eval('lockPaw(false)');
      assert.match(await content(),/1 LIT/);
      const log=await p.eval('guardFalls()');
      assert.equal(log.length,1);
      assert.equal(log[0].unit,'5-40');
      assert.equal(log[0].guarded,true);
      assert(!JSON.stringify(log).includes('Marshmallow'));
      await p.eval('location.hash="#/den"');
      await p.waitFor(q('.omens')+'?.textContent.includes("Marshmallow fell guarding") && !document.querySelector(".wipe")');
      await sleep(380);
      assert(await p.eval(`const a=${q('.den-news button')}, r=a.getBoundingClientRect();
        return a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))`),'loss button covered');
      await shot('guard');
      await p.eval('lockPaw(true)');
      await p.waitFor('!document.body.innerText.includes("Marshmallow")');
      assert.equal(await p.eval('orders'),0);
      assert.deepEqual(p.exceptions.map(x=>x.text),[]);
      console.log(width+' × '+height+' · mail, changes, rivals, memorial, idle redraw and privacy passed');
    }catch(e){await shot('error');throw e;}
    finally{await p.close();}
  }
}finally{await browser.close();}
process.exit(process.exitCode ?? 0);
