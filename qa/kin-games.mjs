// node qa/kin-games.mjs [loopback Vite URL]. Optional KIN_GAME_SHOTS=/existing-directory
// One fresh, synthetic Paw per viewport. No account, signing, relay or network.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { fixtures } from './lib/chiefs.mjs';

const app=new URL(process.argv[2]||'http://127.0.0.1:5193/');
assert(app.protocol==='http:'&&['localhost','127.0.0.1'].includes(app.hostname));
const games=[
  [7,'Ribbon Relay'],[11,'Tide Pool Polish'],[9,'Love Letter Express'],[6,'Echo Chamber'],
  [15,'Tea Trolley'],[10,'Cloud Patrol'],[2,'Hush Orbit'],[4,'Midnight Library'],
];

async function setup({me,rival,paw,load,typeOf,empire}){
  const {live}=await load('chain/live'),{pow}=await load('pow/pow');
  pow.schedule=()=>{};
  pow.save=pow.submit=()=>{window.orders++;throw Error('Unexpected order');};
  Object.assign(live,{height:100,lastBlockAt:Date.now(),state:'live'});
  show('chief');
  let kin;
  window.arrive=(typeId,built)=>{
    if(kin)me.structs.delete(kin.id);
    const type=typeOf(typeId),id='5-'+(100+typeId);
    kin={id,typeId,type,slot:0,built,online:false,health:type.maxHealth,defenders:[],
      locationId:type.category==='planet'?me.planetId:me.fleetId,ambit:'land'};
    me.structs.set(id,kin);
    window.locked=false;
    paw.playerId=me.playerId;
    empire.emit();
  };
  window.leave=what=>{
    if(what==='lock')window.locked=true;
    if(what==='swap')paw.playerId=rival.playerId;
    if(what==='destroy')kin.destroyed=true;
    empire.emit();
  };
  show('den');
}
const browser=await launchChrome({gpu:true,extraArgs:['--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
try{
  for(const [width,height] of [[320,480],[1360,820],[568,320],[390,844]]){
    if(process.env.KIN_GAME_WIDTH&&width!==Number(process.env.KIN_GAME_WIDTH))continue;
    const p=await browser.newPage({width,height,isolated:true}),mobile=width<800;
    const q=s=>'document.querySelector('+JSON.stringify(s)+')';
    const wait=expression=>p.waitFor(expression,{timeout:7000,every:45});
    const ready=s=>wait(q(s)+'?.getClientRects().length && !document.querySelector(".wipe")');
    const shot=name=>process.env.KIN_GAME_SHOTS&&p.screenshot(join(process.env.KIN_GAME_SHOTS,width+'-'+name+'.png'));
    const tap=async(s,hold=0)=>{
      await ready(s);
      const [x,y,clear]=await p.eval(`
        const el=${q(s)};
        if(el.matches('[data-key]')) el.scrollIntoView({block:'nearest',inline:'center',behavior:'instant'});
        const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        return [x,y,el.contains(document.elementFromPoint(x,y))];`);
      assert(clear,s+' covered at '+[x,y]);
      if(mobile){
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        if(hold)await sleep(hold);
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }else await p.click(x,y);
      await sleep(85);
    };
    const problems=[];
    const layout=async name=>{
      const clipped=await p.eval(`[...document.querySelectorAll('.kg[open],.kg button,.kg h2,.kg canvas,.kg .sd-hint,.kg .sd-bubble,.kg .sd-plaque')]
        .filter(e=>e.getClientRects().length).filter(e=>{
          const r=e.getBoundingClientRect();
          return r.left< -1 || r.top< -1 || r.right>innerWidth+1 || r.bottom>innerHeight+1 ||
            e.scrollWidth>e.clientWidth+1 || (!e.matches('h2') && e.scrollHeight>e.clientHeight+1) ||
            (e.matches('button') && Math.min(r.width,r.height)<40);
        }).map(e=>[e.className||e.tagName,e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight])`);
      if(clipped.length)problems.push({name,clipped});
      await shot(name);
    };
    const go='.kg .sd-go',action='.kg .kg-action:not([hidden])',pause='.kg .sd-pause';
    const labels='Array.from(document.querySelectorAll("'+action+'"),e=>e.textContent)';
    let name;
    try{
      await p.setViewport(width,height,{mobile,scale:width===390?2:1});
      if(width===320)await p.emulateMedia({'prefers-reduced-motion':'reduce'});
      p.on('Fetch.requestPaused',({requestId,request})=>{
        const u=new URL(request.url);
        const allow=u.origin===app.origin && !u.pathname.includes('/__relay/') && request.method==='GET';
        const next=allow?p.send('Fetch.continueRequest',{requestId}):p.send('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'});
        next.catch(()=>{});
      });
      await p.send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
      await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
        performance.setResourceTimingBufferSize(3000);
        window.WebSocket=class extends EventTarget{close(){}send(){}};
        const get=window.fetch;
        window.fetch=(input,opts)=>{
          const r=new Request(input,opts);
          if(new URL(r.url).origin!==location.origin||r.method!=='GET'||r.url.includes('/__relay/'))
            return Promise.reject(new Error('Offline fixture'));
          return get(r);
        };`});
      await p.goto(app.href+'#/den');await ready('.den-drill');
      assert(!await p.eval('!!'+q('.kb-game,.kb-open')));
      await p.eval('document.fonts.ready.then(()=>true)');
      await p.eval('('+fixtures.toString()+')('+setup.toString()+')');
      for(const [i,[type,title]] of games.entries()){
        name=type+'-'+title.split(' ')[0];
        const tile='.den-pack [data-key="5-'+(100+type)+'"]';
        await p.eval('arrive('+type+',false)');
        await tap(tile);
        assert(!await p.eval('!!'+q('.kb-open,.kb-game')),'Unbuilt '+title);
        await p.eval('arrive('+type+',true)');
        await tap('.kb-open');
        await tap('.kb-dialog[open] .kb-game');
        await ready('.kg[open][data-type="'+type+'"] .sd-go');
        assert.equal(await p.eval(q('.kg h2')+'.textContent'),title);
        await layout(name+'-start');
        await tap(go);await ready(action);
        assert((await p.eval(labels)).every(s=>s.length));
        await layout(name+'-play');
        if(mobile)await tap(pause);else await p.key('p');
        await ready(go);
        assert.equal(await p.eval(q(go)+'.textContent'),'RESUME');
        assert.equal(await p.eval(q('.kg .sd-plaque')+'.innerText'),'PAUSED');
        if(mobile)await tap(go);else await p.key('p');
        await ready(action);
        if(type===4){
          // A full untimed run through all five rooms exercises dynamic
          // controls and result persistence without depending on today's maze.
          let rooms=0;
          for(let n=0;n<25;n++){
            const choices=await p.eval(labels);
            const seal=choices.includes('SEAL');
            if(!seal){
              assert.match(choices[0],/^(NEXT|FINISH)$/);
              rooms++;
            }
            if(mobile)await tap(seal?'.kg .kg-action:nth-child(2)':action);
            else {await p.key(' ');await sleep(75);}
            if(choices[0]==='FINISH')break;
          }
          await ready('.kg .sd-plaque b');
          assert.equal(rooms,5);
          assert.equal(await p.eval(q('.kg .sd-stats div:last-child b')+'.textContent'),'1');
          assert.equal(await p.eval(q('.kg .sd-plaque b')+'.textContent'),await p.eval(q('.kg .sd-tally')+'.textContent'));
          await layout(name+'-result');await tap(go);await ready(action);
          await tap('.kg .sd-close');
          await tap('.kb-dialog[open] .kb-game');await ready(go);
          assert.equal(await p.eval(q('.kg .sd-stats div:last-child b')+'.textContent'),'1');
          await tap(go);await ready(action);
        }else{
          if(mobile){await tap(action,90);await tap('.kg .sd-field canvas');}
          else {await p.key('1',{code:'Digit1'});await p.key('ArrowRight');await p.key(' ');}
          await sleep(130);
          if(type===11)assert((await p.eval('parseInt('+q('.kg .sd-tally')+'.innerText)'))>0,'Otter needs to move');
          await shot(name+'-action');
        }
        // Each species sees every exit condition somewhere in the sweep.
        const what=['lock','swap','destroy'][(i+(width===320?0:width===568?2:1))%3];
        await p.eval('leave('+JSON.stringify(what)+')');
        await wait('!'+q('.kg,.kb-dialog,.kb-open'));
        assert.deepEqual(p.exceptions,[]);
        assert.equal(await p.eval('orders'),0);
        assert(!p.requests.some(r=>r.method==='POST'));
        console.log(width+'×'+height,title,what,'passed');
      }
      assert(!problems.length,'Cropped or small elements · '+JSON.stringify(problems));
    } catch(e){
      await shot(name+'-error');
      console.error(width,name,e,await p.eval('document.body.innerText.slice(-390)').catch(()=>''),p.exceptions.slice(0,1));
      process.exitCode=1;
    } finally {await p.close();}
  }
}finally{await browser.close();}
process.exit(process.exitCode??0);
