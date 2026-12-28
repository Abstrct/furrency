// node qa/star-drop.mjs [loopback Vite URL]. Optional STAR_SHOTS=/existing/directory
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { fixtures } from './lib/chiefs.mjs';

const app=new URL(process.argv[2] || 'http://127.0.0.1:5193/');
assert(app.protocol==='http:' && ['localhost','127.0.0.1'].includes(app.hostname));

async function setup({me,rival,paw,load,typeOf,empire}) {
  const noon=Date.UTC(2026,11,27,12);
  Date.now=()=>noon+Math.floor(performance.now());
  const {live}=await load('chain/live'), {pow}=await load('pow/pow');
  pow.schedule=()=>{};
  pow.submit=pow.save=()=>{window.orders++; throw Error('Unexpected device action');};
  Object.assign(live,{height:100,lastBlockAt:Date.now(),state:'live'});
  show('chief');
  const type=typeOf(14);
  for (const [id,slot,built] of [['5-33',0,true],['5-34',1,false]]) {
    me.structs.set(id,{id,typeId:14,type,slot,built,online:false,health:type.maxHealth,
      locationId:me.planetId,ambit:'land',defenders:[]});
  }
  show('den');
  window.lockPaw=locked=>{window.locked=locked; empire.emit();};
  window.swapPaw=()=>{paw.playerId=rival.playerId; empire.emit();};
}

const browser=await launchChrome({gpu:true,extraArgs:['--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
try {
  for (const [width,height] of [[320,480],[480,320],[568,320],[390,844],[1360,820]]) {
    if(process.env.STAR_WIDTH && Number(process.env.STAR_WIDTH)!==width) continue;
    const p=await browser.newPage({isolated:true,width,height}), mobile=width<800;
    const layout=[];
    const shot=name=>process.env.STAR_SHOTS && p.screenshot(join(process.env.STAR_SHOTS,width+'-'+name+'.png'));
    const q=sel=>'document.querySelector('+JSON.stringify(sel)+')';
    const visible=sel=>q(sel)+'?.getClientRects().length';
    const wait=expression=>p.waitFor(expression,{every:50,timeout:6000});
    const ready=sel=>wait(visible(sel)+' && !document.querySelector(".wipe")');
    const tap=async sel=>{
      await ready(sel);
      const [x,y,clear]=await p.eval(`
        const el=${q(sel)};
        if(el.matches('[data-key]')) el.scrollIntoView({block:'nearest',inline:'center',behavior:'instant'});
        const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        return [x,y,el.contains(document.elementFromPoint(x,y))];`);
      assert(clear,sel+' covered at '+[x,y]);
      if(mobile){
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await p.click(x,y);
      await sleep(140);
    };
    const check=async name=>{
      await shot(name);
      const clipped=await p.eval(`[...document.querySelectorAll('.sd-dialog[open],.sd-dialog button,.sd-dialog canvas,.sd-result')]
        .filter(e=>e.getClientRects().length).filter(e=>{
          const r=e.getBoundingClientRect();
          return r.left < -1 || r.top < -1 || r.right > innerWidth+1 || r.bottom > innerHeight+1 ||
            e.scrollWidth>e.clientWidth+1 || e.scrollHeight>e.clientHeight+1 ||
            (e.matches('button') && Math.min(r.width,r.height)<40);
        }).map(e=>[e.className,e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight])`);
      if(clipped.length) layout.push({name,clipped});
      assert(await p.eval(q('.sd-field canvas')+'.offsetWidth>=170'),'Playfield too small');
    };
    const kin=n=>'.den-pack [data-key="5-'+n+'"]';
    const open=async()=>{
      if(!await p.eval(visible('.kb-dialog[open]'))){
        await tap(kin(33)); await tap('.kb-open');
      }
      await tap('.kb-dialog[open] .kb-game'); await ready('.sd-dialog[open] .sd-go');
    };
    const press=async()=>{
      await ready('.sd-dialog[open] .sd-go:enabled');
      if(mobile) await tap('.sd-go');
      else await p.key(' ');
      await sleep(660);
    };
    try {
      await p.setViewport(width,height,{mobile,scale:width===390?2:1});
      if(width===320) await p.emulateMedia({'prefers-reduced-motion':'reduce'});
      await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
      await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
        performance.setResourceTimingBufferSize(3000);
        window.WebSocket=class extends EventTarget{close(){} send(){}};
        const get=window.fetch;
        window.fetch=(input,opts)=>{
          const r=new Request(input,opts);
          if(new URL(r.url).origin!==location.origin || r.method!=='GET' || r.url.includes('/__relay/'))
            return Promise.reject(new Error('Offline fixture'));
          return get(r);
        };`});
      await p.goto(app.href+'#/den'); await ready('.den-drill');
      assert(!await p.eval(visible('.kb-game')));
      await p.eval('document.fonts.ready.then(()=>true)');
      await p.eval('('+fixtures.toString()+')('+setup.toString()+')');
      await ready(kin(33)); await sleep(420);
      await tap(kin(34));
      assert(!await p.eval(visible('.kb-open,.den-drop')),'Still building');
      await tap(kin(11)); await tap('.kb-open'); await ready('.kb-dialog[open]');
      assert(!await p.eval(visible('.kb-game')),'King should have no Mole game');
      await tap('.kb-quit');
      await open(); await check('start');
      await press(); await ready('.sd-pause'); await check('playing');
      await p.eval('window.dispatchEvent(new Event("blur"))');
      assert.equal(await p.eval(q('.sd-go')+'.innerText'),'RESUME','A backgrounded cave must stop');
      await tap('.sd-go');await ready('.sd-pause');
      await tap('.sd-pause'); await ready('.sd-go'); await check('paused');
      assert.match(await p.eval(q('.sd-go')+'.innerText'),/resume|continue/i);
      await tap('.sd-go'); await sleep(660);
      // Start on yesterday's course, finish after midnight. No free entry
      // on the next course, but the all-time best must still count.
      const overnight=width===390;
      if(overnight) await p.eval('const clock=Date.now;Date.now=()=>clock()+86400000');
      for(let i=0;i<5;i++){
        assert(!await p.eval(visible('.sd-result')),'Finished before release '+(i+1));
        assert.match(await p.eval(q('.sd-go')+'.innerText'),new RegExp((i+1)+' / 5'));
        if(!mobile && i===0){
          await tap('.sd-field canvas');await sleep(600);
          assert(await p.eval('document.activeElement==='+q('.sd-go')),'Clicking the cave lost Space');
        }else if(!mobile && i===1){
          const enter={key:'Enter',code:'Enter',windowsVirtualKeyCode:13,nativeVirtualKeyCode:13};
          await p.send('Input.dispatchKeyEvent',{...enter,type:'keyDown',text:'\r'});
          await wait(q('.sd-go')+'.innerText.includes("3 / 5")');
          await p.send('Input.dispatchKeyEvent',{...enter,type:'keyDown',text:'\r',autoRepeat:true});
          await p.send('Input.dispatchKeyEvent',{...enter,type:'keyUp'});
          await sleep(640);
        }else await press();
      }
      await ready('.sd-result'); await check('result');
      const score=await p.eval(q('.sd-result b')+'.innerText');
      assert.match(score,/^\d+ PTS$/);
      assert.equal(await p.eval(q('.sd-tally')+'.innerText'),score);
      assert.equal(await p.eval(q('.sd-stats div:nth-child(2) b')+'.innerText'),score.split(' ')[0]);
      assert.equal(await p.eval(q('.sd-stats div:last-child b')+'.innerText'),overnight?'0':'1');
      assert.match(await p.eval(q('.sd-hint')+'.textContent'),overnight?/new cave/:/Daily star earned/);
      if(overnight)assert.equal(await p.eval(q('.sd-stats div:first-child b')+'.innerText'),'—');
      if(width===480){
        await p.eval('const clock=Date.now; Date.now=()=>clock()+86400000;window.dispatchEvent(new Event("focus"))');
        assert.equal(await p.eval(q('.sd-stats div:last-child b')+'.innerText'),'0','New day while result is open');
        assert.equal(await p.eval(q('.sd-result b')+'.innerText'),score);
        assert.match(await p.eval(q('.sd-hint')+'.innerText'),/new cave/i);
      }
      await tap('.sd-again'); await ready('.sd-go');
      assert(!await p.eval(visible('.sd-result')),'Result remained on retry');
      await tap('.sd-close'); await wait('!'+q('.sd-dialog[open]'));
      await tap('.kb-quit'); await ready('.den-drop');
      // On short screens the Den's status and live controls sit above
      // the local games. Scroll the card and verify the actual hit point.
      await p.eval(q('.den-drop')+'.scrollIntoView({block:"nearest",behavior:"instant"})');
      await shot('shortcut');
      await tap('.den-drop'); await ready('.sd-go'); await press();
      if(mobile) {
        const point=await p.eval(`const r=${q('.sd-go')}.getBoundingClientRect();
          return {x:r.x+r.width/2,y:r.y+r.height/2,id:1}`);
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
        await wait(q('.sd-go')+'.innerText.includes("2 / 5")');
        // A second finger landing elsewhere while the first still rests on
        // DROP must not spend the next star.
        const other=await p.eval(`const r=${q('.sd-field canvas')}.getBoundingClientRect();
          return {x:r.x+r.width/2,y:r.y+r.height/2,id:2}`);
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point,other]});
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await sleep(680);
        assert.match(await p.eval(q('.sd-go')+'.innerText'),/2 \/ 5/,'Lift issued an extra drop');
      }
      await tap('.sd-close'); await wait('!'+q('.sd-dialog[open]'));
      for(const change of ['lockPaw(true)','swapPaw()']){
        await open(); await press(); await p.eval(change);
        await wait('!'+q('.sd-dialog[open],.kb-dialog[open],.kb-open'));
        if(change==='lockPaw(true)') await p.eval('lockPaw(false)');
      }
      assert.equal(await p.eval('orders'),0);
      assert(!p.requests.some(r=>r.method==='POST'));
      assert.deepEqual(p.exceptions,[]);
      assert.deepEqual(layout,[],'Cropped or small controls at '+width+'×'+height);
      console.log(width+'×'+height,mobile?'touch':'keyboard',score,'passed');
    } catch(e) {
      await shot('error');
      console.error(width+'×'+height,e,await p.eval('document.body.innerText.slice(-490)').catch(()=>''),p.exceptions.slice(0,1));
      process.exitCode=1;
    } finally { await p.close(); }
  }
} finally { await browser.close(); }
process.exit(process.exitCode??0);
