// node qa/kin-games.mjs [loopback Vite URL]. Optional KIN_GAME_SHOTS=/existing-directory
// One fresh, synthetic Paw per viewport. No account, signing, relay or network.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { fixtures } from './lib/chiefs.mjs';
import { downloadedPNG } from './lib/download.mjs';

const app=new URL(process.argv[2]||'http://127.0.0.1:5193/');
assert(app.protocol==='http:'&&['localhost','127.0.0.1'].includes(app.hostname));
const games=[
  [7,'Ribbon Relay'],[11,'Tide Pool Polish'],[9,'Love Letter Express'],[6,'Echo Chamber'],
  [15,'Tea Trolley'],[10,'Cloud Patrol'],[2,'Hush Orbit'],[4,'Midnight Library'],
];

async function setup({me,rival,paw,load,typeOf,empire}){
  // Keep ordinary rounds on one UTC course, even if QA runs at midnight.
  const noon=Date.UTC(2026,11,27,12);
  Date.now=()=>noon+Math.floor(performance.now());
  const {live}=await load('chain/live'),{pow}=await load('pow/pow');
  pow.schedule=()=>{};
  pow.save=pow.submit=()=>{window.orders++;throw Error('Unexpected order');};
  Object.assign(live,{height:100,lastBlockAt:Date.now(),state:'live'});
  show('chief');
  let kin;
  window.arrive=(typeId,built,keep=false)=>{
    if(kin&&!keep)me.structs.delete(kin.id);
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
  for(const [width,height] of [[320,480],[480,320],[1360,820],[568,320],[390,844]]){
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
        if(el.matches('[data-key],[data-game],.dg-next')) el.scrollIntoView({block:'nearest',inline:'center',behavior:'instant'});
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
      const clipped=await p.eval(`[...document.querySelectorAll('.kg[open],.kg button,.kg h2,.kg canvas,.kg .sd-hint,.kg .sd-stats,.kg .sd-bubble,.kg .sd-plaque')]
        .filter(e=>e.getClientRects().length).filter(e=>{
          const r=e.getBoundingClientRect();
          return r.left< -1 || r.top< -1 || r.right>innerWidth+1 || r.bottom>innerHeight+1 ||
            e.scrollWidth>e.clientWidth+1 || (!e.matches('h2') && e.scrollHeight>e.clientHeight+1) ||
            (e.matches('button') && Math.min(r.width,r.height)<40);
        }).map(e=>[e.className||e.tagName,e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight])`);
      if(clipped.length)problems.push({name,clipped});
      assert(await p.eval(q('.kg .sd-field canvas')+'.offsetWidth>=170 && '+q('.kg .sd-stats')+'.offsetHeight>0'),'Small playfield or hidden records');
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
      assert(!await p.eval('!!'+q('.kb-game,.kb-open,.den-games')));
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
        if(type===15)assert.deepEqual(await p.eval('Array.from(document.querySelectorAll("'+action+'"),e=>getComputedStyle(e).backgroundColor)'),
          ['rgb(61, 223, 188)','rgb(255, 84, 122)','rgb(255, 189, 50)']);
        await layout(name+'-play');
        if(width===480 && type===7){
          // A landscape browser raising its toolbar used to switch this
          // board to a portrait layout with a vanishingly small field.
          for(const [w,h] of [[480,414],[430,320],[640,360],[320,480],[480,320]]){
            await p.setViewport(w,h,{mobile});await sleep(120);
            await layout('turn-'+w+'-'+h);
          }
        }
        if(mobile)await tap(pause);else await p.key('p');
        await ready(go);
        assert.equal(await p.eval(q(go)+'.textContent'),'RESUME');
        assert.equal(await p.eval(q('.kg .sd-plaque')+'.innerText'),'PAUSED');
        if(mobile)await tap(go);else await p.key('p');
        await ready(action);
        if(type===4){
          // A full untimed run through all five rooms exercises dynamic
          // controls and result persistence without depending on today's maze.
          const overnight=width===390;
          if(overnight)await p.eval(`
            const clock=Date.now;Date.now=()=>clock()+86400000;
            const day=Math.floor(Date.now()/86400000);
            localStorage.setItem("furrency.kin-game.4.v1.1-11",JSON.stringify({day,best:350,today:225,attempts:3}));
          `);
          if(!mobile){
            // Navigate to a real pad. When SEAL disappears focus must stay
            // inside the dialog, including for the next Space activation.
            await p.key('Tab');await p.key('Tab');
            assert.equal(await p.eval('document.activeElement.textContent'),'SEAL');
          }
          let rooms=0;
          for(let n=0;n<25;n++){
            const choices=await p.eval(labels);
            const seal=choices.includes('SEAL');
            if(!seal){
              assert.match(choices[0],/^(NEXT|FINISH)$/);
              if(!mobile)assert(await p.eval('!!document.activeElement.closest(".kg")'),'Lost keyboard focus after SEAL');
              rooms++;
            }
            if(mobile)await tap(seal?'.kg .kg-action:nth-child(2)':action);
            else {await p.key(' ');await sleep(75);}
            if(choices[0]==='FINISH')break;
          }
          await ready('.kg .sd-plaque b');
          assert.equal(rooms,5);
          assert.equal(await p.eval(q('.kg .sd-stats div:last-child b')+'.textContent'),overnight?'3':'1');
          assert.match(await p.eval(q('.kg .sd-hint')+'.textContent'),overnight?/New challenge ready/:/Daily star earned/);
          if(overnight)assert.equal(await p.eval(q('.kg .sd-stats div:first-child b')+'.textContent'),'225');
          assert.equal(await p.eval(q('.kg .sd-plaque b')+'.textContent'),await p.eval(q('.kg .sd-tally')+'.textContent'));
          await layout(name+'-result');await tap(go);await ready(action);
          await tap('.kg .sd-close');
          await tap('.kb-dialog[open] .kb-game');await ready(go);
          assert.equal(await p.eval(q('.kg .sd-stats div:last-child b')+'.textContent'),overnight?'3':'1');
          await tap(go);await ready(action);
        }else{
          if(type===11&&!mobile){
            // Tab to the actual RIGHT pad. Enter should drive it for the
            // duration of a physical key press, just as Space does.
            for(let n=0;n<4;n++)await p.key('Tab');
            assert.equal(await p.eval('document.activeElement.textContent'),'→');
            const enter={key:'Enter',code:'Enter',windowsVirtualKeyCode:13,nativeVirtualKeyCode:13};
            await p.send('Input.dispatchKeyEvent',{...enter,type:'keyDown',text:'\r'});
            const score='parseInt('+q('.kg .sd-tally')+'.textContent)';
            await wait(score+'>0');const first=await p.eval(score);
            await sleep(480);
            await p.send('Input.dispatchKeyEvent',{...enter,type:'keyUp'});
            assert((await p.eval(score))>first,'Enter behaved like an instant tap');
          }
          if(type===11&&mobile){
            // Check the painted clean percentage. Passing a clam can cost
            // five points on the same frame that new sand is scrubbed.
            await p.eval(`
              const ctx=document.querySelector('.kg .sd-field canvas').getContext('2d');
              const fill=ctx.fillText;
              ctx.fillText=function(text,...args){
                if(/^\\d+%$/.test(text))window.cleanPercent=parseInt(text);
                return fill.call(this,text,...args);
              };
            `);
            const pos=await p.eval(`const r=document.querySelector('.kg-action:nth-child(4)').getBoundingClientRect();
              return {x:r.left+r.width/2,y:r.top+r.height/2,id:1};`);
            await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pos]});
            await wait('parseInt('+q('.kg .sd-tally')+'.textContent)>0');
            await p.key('4',{code:'Digit4'});
            const start=await p.eval('parseInt('+q('.kg .sd-tally')+'.textContent)');
            await sleep(390);
            assert((await p.eval('parseInt('+q('.kg .sd-tally')+'.textContent)'))>start,'Keyup cancelled the held pointer');
            await p.eval('window.dispatchEvent(new Event("blur"))');
            await ready(go);
            assert.equal(await p.eval(q(go)+'.textContent'),'RESUME');
            await p.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
            const paused=await p.eval(q('.kg .sd-tally')+'.textContent');
            await tap(go);await ready(action);await sleep(430);
            assert.equal(await p.eval(q('.kg .sd-tally')+'.textContent'),paused,'Gliding after a hold was interrupted');
            const clean=await p.eval('window.cleanPercent');
            const up=await p.eval(`const r=document.querySelector('.kg-action:nth-child(2)').getBoundingClientRect();
              return {x:r.left+r.width/2,y:r.top+r.height/2,id:2};`);
            await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pos,up]});
            await wait('window.cleanPercent>'+clean);
            await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
            await sleep(90);
            const after=await p.eval('window.cleanPercent');
            assert(after>clean,'Two-finger diagonal did not scrub sand');
            await sleep(190);
            assert.equal(await p.eval('window.cleanPercent'),after,'A direction stuck after a two-finger lift');
          }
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
      name='pack-games';
      await p.eval('arrive(9,false)');
      await tap('.den-games');
      await ready('.dg-sheet[open]');
      assert.equal(await p.eval('document.querySelectorAll("[data-game]").length'),9);
      const card=type=>'.dg-list [data-game="'+type+'"]';
      await ready(card(9)+'[data-state=traveling]');
      assert(!await p.eval(q(card(9))+'.hasAttribute("aria-haspopup")'));
      assert(await p.eval(q('.dg-next')+'.hidden'));
      assert.match(await p.eval(q(card(9)+' .dg-score')+'.innerText'),/other tab|Link down|Checking/);
      await tap(card(14)+'[data-state=missing]');
      await ready('.dc-poster');
      assert.match(await p.eval(q('.dc-poster')+'.innerText'),/Star Drop/);
      await shot('game-call');
      await tap('.den-dialog .x');
      await tap('.den-games');
      await tap(card(9));
      await ready('.den-card .dc-rhyme');
      await tap('.den-games');
      await p.eval('for(const n of [9,4,6,7,10,11,15,2,14])arrive(n,true,true)');
      await wait(q('.dg-sheet header strong')+'.textContent==="9/9 READY"');
      assert.match(await p.eval(q(card(4)+' .dg-score')+'.textContent'),/Today \d+ · Best \d+/);
      await shot('game-list');
      const overflow=await p.eval(`[...document.querySelectorAll('.dg-sheet,.dg-strip,.dg-tally,.dg-list button,.dg-info,.den-games')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className)`);
      assert.deepEqual(overflow,[]);
      const stars='document.querySelectorAll(".dg-stamp:not([hidden])").length';
      assert.equal(await p.eval(stars),1);
      const badge=q('.den-games')+'.dataset.stars';
      assert.equal(await p.eval(badge),'1','Ready hosts counted as stars');
      assert.match(await p.eval(q('.dg-sheet footer')+'.innerText'),/Pack Photo/);
      if(!mobile){
        const space={key:' ',code:'Space',windowsVirtualKeyCode:32,nativeVirtualKeyCode:32};
        await p.eval('arrive(2,false,true);document.querySelector(".dg-next").focus()');
        await wait(q('.dg-next')+'.ariaLabel.includes("Echo Chamber")');
        await p.send('Input.dispatchKeyEvent',{...space,type:'keyDown',text:' '});
        await p.eval('arrive(2,true,true)');
        await wait(q('.dg-next')+'.ariaLabel.includes("Hush Orbit")');
        await p.send('Input.dispatchKeyEvent',{...space,type:'keyUp'});
        await sleep(180);
        assert(!await p.eval('!!'+q('.sd-dialog[open]')),'Space launched a different game');
        await p.eval('arrive(14,true,true)');
      }
      await tap('.dg-next');
      await ready('.kg[open][data-type="2"]');
      if(width===1360){
        await tap(go);
        const [draws,duration]=await p.eval(`
          const c=document.querySelector('.den-view canvas.stage').getContext('2d');
          let draws=0;const original=c.setTransform, start=performance.now();
          c.setTransform=function(...args){draws++;return original.apply(this,args)};
          await new Promise(resolve=>setTimeout(resolve,550));
          c.setTransform=original;return [draws,performance.now()-start];`);
        assert(draws<=Math.ceil(duration/100)+1,'Covered Den drawing at full speed');
      }
      await tap('.sd-close');
      await ready('.dg-sheet[open]');
      assert.equal(await p.eval(stars),1,'Leaving a game early earned a star');
      // A finished zero-point game counts. Include a second tab, a lost
      // host and the next day, all while the original list stays open.
      await p.eval(`
        const day=Math.floor(Date.now()/86400000);
        document.querySelector('.dg-next').focus();
        for(const id of [2,6,7,9,10,11,14,15]){
          const key='furrency.'+(id===14?'star-drop':'kin-game.'+id)+'.v1.1-11';
          localStorage.setItem(key,JSON.stringify({day,best:100,today:id===2?0:100,attempts:1}));
        }
        dispatchEvent(new StorageEvent('storage',{key:'furrency.star-drop.v1.1-11'}));
      `);
      await wait(stars+'===9');
      await wait(badge+'==="9"');
      assert(await p.eval(q('.dg-next')+'.hidden'));
      assert(await p.eval('document.activeElement.matches(".dg-sheet .x")'),'Focus lost after last star');
      await sleep(400);
      await shot('game-stars');
      await p.eval('leave("destroy")');
      await ready(card(14)+'[data-state=missing]');
      assert.equal(await p.eval(stars),9);
      await p.eval('arrive(14,true,true);const before=Date.now;Date.now=()=>before()+86400000');
      await wait(stars+'===0');
      await wait(badge+'==="0"');
      assert.match(await p.eval(q(card(14)+' .dg-score')+'.textContent'),/Best 100/);
      await ready('.dg-next');
      await shot('game-reset');
      assert(await p.eval(q('.dg-photo')+'.hidden'));
      // Two games remain after another tab's finishes. Move straight
      // from Owl to Mole, then claim the photo with a real final drop.
      await p.eval(`
        const day=Math.floor(Date.now()/86400000);
        for(const id of [2,6,7,9,10,11,15]){
          localStorage.setItem('furrency.kin-game.'+id+'.v1.1-11',
            JSON.stringify({day,best:id*250,today:id*132,attempts:2}));
        }
        dispatchEvent(new StorageEvent('storage',{key:'furrency.kin-game.2.v1.1-11'}));
      `);
      await wait(stars+'===7');
      await tap('.dg-next');
      await ready('.kg[data-type="4"]');
      await tap(go);
      for(let n=0;n<26;n++){
        const choices=await p.eval(labels);
        await tap(choices.includes('SEAL')?'.kg .kg-action:nth-child(2)':action);
        if(choices[0]==='FINISH')break;
      }
      await ready('.dg-follow');
      assert.match(await p.eval(q('.dg-follow')+'.innerText'),/Star Drop/i);
      await layout('game-follow');
      if(width===390){
        const finger=await p.eval(`const r=document.querySelector('.dg-follow').getBoundingClientRect();
          return {x:r.left+r.width/2,y:r.top+r.height/2,id:1}`);
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});
        await p.eval('arrive(14,false,true)');
        await wait(q('.dg-follow')+'.innerText.includes("KIN GAMES")');
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await sleep(180);
        assert(await p.eval('!!'+q('.kg[open][data-type="4"]')),'Release activated a different destination');
        await p.eval('arrive(14,true,true)');
        await wait(q('.dg-follow')+'.innerText.includes("Star Drop")');
      }
      if(mobile)await tap('.dg-follow');
      else{
        await p.key('Tab');
        assert(await p.eval('document.activeElement.matches(".dg-follow")'));
        await p.key('Enter');
      }
      await ready('.sd-dialog:not(.kg) .sd-go');
      assert.equal(await p.eval(stars),8);
      await tap('.sd-go');
      for(let i=1;i<=5;i++){
        await wait(q('.sd-go')+'.textContent.includes("'+i+' / 5")');
        await sleep(300);
        await tap('.sd-go');
      }
      await ready('.sd-result');
      assert.equal(await p.eval(stars),9);
      assert.equal(await p.eval(badge),'9');
      assert.match(await p.eval(q('.dg-follow')+'.innerText'),/PACK PHOTO/);
      await shot('game-ninth');
      const rename=nickname=>p.eval(`
        const key='furrency.kin.v1.1-11.5-114';
        localStorage.setItem(key,JSON.stringify({nickname:${JSON.stringify(nickname)}}));
        dispatchEvent(new StorageEvent('storage',{key}));
      `);
      await rename('MapleSprinkle');
      await tap('.dg-follow');
      await ready('.dg-print[open] canvas');
      assert(await p.eval(`const e=document.querySelector('.dg-print');
        return e.scrollWidth<=e.clientWidth+1 && e.scrollHeight<=e.clientHeight+1
          && e.querySelector('canvas').toDataURL('image/png').length>100000`),'Photo did not render or fit');
      await shot('game-photo');
      const label=q('.dg-print canvas')+'.getAttribute("aria-label")';
      const image=q('.dg-print canvas')+'.toDataURL()';
      assert.match(await p.eval(label),/MapleSprinkle/);
      await p.eval('window.firstPhoto='+image);
      if(mobile)await tap('.dg-sky button:last-child');
      else await p.key('ArrowRight');
      assert.match(await p.eval(label),/Aurora/);
      assert(await p.eval('window.firstPhoto!=='+image));
      await shot('game-aurora');
      await tap('.dg-sky button:last-child');
      await tap('.dg-names');
      assert.match(await p.eval(label),/Sunrise.*DIG MOLE/);
      await shot('game-sunrise');
      await tap('.dg-sky button:last-child');
      await tap('.dg-names');
      assert(await p.eval('window.firstPhoto==='+image),'Same photo rendered different pixels');
      await rename('Custard');
      await wait(label+'.includes("Custard")');
      // A raid can cost a host while the player is framing the picture.
      const moleScore=await p.eval(label+'.match(/Custard (\\d+ points)/)[1]');
      await p.eval('arrive(14,true,true);leave("destroy")');
      await wait(label+'.includes("DIG MOLE '+moleScore+'")');
      assert.doesNotMatch(await p.eval(label),/Custard/);
      assert.equal(await p.eval(stars),9);
      await p.eval('arrive(14,true,true)');
      await wait(label+'.includes("Custard")');
      if(width===390){
        const finger=await p.eval(`const r=document.querySelector('.dg-print .dg-next').getBoundingClientRect();
          return {x:r.left+r.width/2,y:r.top+r.height/2,id:1}`);
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]});
        await rename('NewName');
        await wait(label+'.includes("NewName")');
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await wait(q('.dg-print small')+'.textContent.includes("Photo changed")');
        await rename('Custard');
      }
      await tap('.dg-names');
      assert.doesNotMatch(await p.eval(label),/Custard/);
      assert(await p.eval('window.firstPhoto!=='+image),'Nickname still visible in photo');
      const {targetInfo}=await browser.send('Target.getTargetInfo',{targetId:p.targetId});
      const folder=join(browser.profile,'photo-'+width);
      await browser.send('Browser.setDownloadBehavior',{behavior:'allow',browserContextId:targetInfo.browserContextId,downloadPath:folder});
      await tap('.dg-print .dg-next');
      const date=await p.eval('new Date(Date.now()).toISOString().slice(0,10)');
      const png=await downloadedPNG(join(folder,'Furrency-Nine-Stars-'+date+'-Twilight-Species.png'));
      assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1080,1200]);
      assert(png.equals(Buffer.from(await p.eval(image+'.split(",")[1]'),'base64')),'Export differs from preview');
      if(!mobile)assert(await p.eval('document.activeElement.matches(".dg-print .dg-next")'));
      await tap('.dg-sky button:last-child');
      await tap('.dg-print .x');
      await ready('.dg-photo');
      assert(await p.eval('document.activeElement.matches(".dg-photo")'),'Focus lost on return from photo');
      await tap('.dg-photo');
      await ready('.dg-print canvas');
      assert.match(await p.eval(label),/Aurora.*DIG MOLE/);
      assert.doesNotMatch(await p.eval(label),/Custard/);
      assert.deepEqual(await p.eval('JSON.parse(localStorage.getItem("furrency.pack-photo.v1.1-11"))'),{sky:'Aurora',hideNames:true});
      await shot('game-retake');
      await tap('.dg-print .x');
      for(const [type,title] of [...games,[14,'Star Drop']]){
        await tap(card(type)+'[data-state=ready]');
        await ready('.sd-dialog[open]');
        assert.equal(await p.eval(q('.sd-close')+'.ariaLabel'),'Back to Kin Games');
        assert((await p.eval(q('.sd-dialog')+'.ariaLabel')).startsWith(title+' with '));
        if(type===14){
          await tap('.sd-go');
          await p.eval('leave("destroy")');
          await wait('!'+q('.dg-sheet,.sd-dialog'));
        }else{
          if(type===6 && mobile){
            await tap(go);
            const cue=await p.eval(q('.sd-bubble span')+'.innerText');
            const pair=[cue.startsWith('Wave')?1:0,cue.includes('left')?2:3];
            const points=await p.eval(`const r=document.querySelector('.sd-field canvas').getBoundingClientRect();
              return [${pair}].map((i,id)=>({x:r.left+r.width*(56+i*96)/400,y:r.top+r.height*.81,id:id+1}))`);
            for(const touchPoints of [points.slice(0,1),points])await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints});
            await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
            await wait('parseInt('+q('.kg .sd-tally')+'.innerText)===100');
          }
          if(type===4 && width===320){
            // With all nine games open behind it, an untimed reduced-motion
            // board needs no repaints while the player thinks.
            await tap(go);await ready(action);
            const draws=await p.eval(`const ctx=document.querySelector('.kg .sd-field canvas').getContext('2d');
              const old=ctx.setTransform;let draws=0;
              ctx.setTransform=function(...args){draws++;old.apply(this,args)};
              await new Promise(done=>setTimeout(done,360));
              ctx.setTransform=old;return draws;`);
            assert(draws<=1,'Idle reduced-motion board painted '+draws+' times');
            const before=await p.eval(q('.kg .sd-bubble')+'.innerText');
            await tap('.kg .kg-action:nth-child(2)');
            assert.notEqual(await p.eval(q('.kg .sd-bubble')+'.innerText'),before);
          }
          await tap('.sd-close');
          await ready('.dg-sheet[open]');
        }
      }
      await tap('.den-games');
      await ready(card(14)+'[data-state=missing]');
      assert.equal(await p.eval(stars),9);
      await tap('.dg-photo');
      await ready('.dg-print[open] canvas');
      await p.eval('leave("lock")');
      await wait('!'+q('.dg-sheet,.den-games,.dg-print'));
      assert.deepEqual(p.exceptions,[]);
      assert.equal(await p.eval('orders'),0);
      assert(!p.requests.some(r=>r.method==='POST'));
      console.log(width+'×'+height,'Kin Games · calls, arrivals, all nine launches, loss and lock passed');
      assert(!problems.length,'Cropped or small elements · '+JSON.stringify(problems));
    } catch(e){
      await shot(name+'-error');
      console.error(width,name,e,await p.eval('document.body.innerText.slice(-390)').catch(()=>''),p.exceptions.slice(0,1));
      process.exitCode=1;
    } finally {await p.close();}
  }
}finally{await browser.close();}
process.exit(process.exitCode??0);
