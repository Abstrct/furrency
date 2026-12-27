/* node --import tsx qa/errands.mjs http://127.0.0.1:5193/
 * Disposable guests. Fly through the first hoop, serve the ticket in order,
 * stack three drops after the toast, dig three times and catch four gems
 * with a missed wave in between. Play past each goal before heading home.
 * ERRAND_SHOTS may point at an existing local screenshot directory. */
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { Delivery } from '../src/game/delivery.ts';
import { Rush } from '../src/game/rush.ts';

const app = process.argv[2] || 'http://127.0.0.1:5193/';
assert(['127.0.0.1','localhost'].includes(new URL(app).hostname),'Run against a local copy');
const shots = process.env.ERRAND_SHOTS;
const browser = await launchChrome({gpu:true,extraArgs:[
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
  '--disable-background-networking',
]});
let p, headerHeight;
const wait = test => p.waitFor(test,{timeout:8500,every:35});
const query = selector => 'document.querySelector('+JSON.stringify(selector)+')';
const visible = selector => wait('!!'+query(selector)+'?.offsetWidth && !document.querySelector("#boot,.wipe")');
const link = '.err-link';
const back = id => '#/lantern/arrival-'+id;
const saveKey = 'furrency.lantern.v1.guest.';
const stored = id => p.eval('localStorage.getItem("'+saveKey+id+'")');
const snap = async name => {
  if (shots) await p.screenshot(join(shots,p.viewport.width+'-'+name+'.png'));
};
async function locate(selector,fx=.5,fy=.5) {
  await visible(selector);
  const [x,y,clear] = await p.eval('const el='+query(selector)+';el.scrollIntoView({block:"center",behavior:"instant"});'+
    'const r=el.getBoundingClientRect(),x=r.x+r.width*'+fx+',y=r.y+r.height*'+fy+';return [x,y,el.contains(document.elementFromPoint(x,y))]');
  assert(clear, selector+' covered on '+p.viewport.width);
  return {x,y};
}
async function press({x,y}) {
  if (p.viewport.mobile) {
    await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
    await sleep(30);
    await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  } else await p.click(x,y);
}
const tap = async (...args) => press(await locate(...args));
async function activate(selector) {
  if (p.viewport.mobile) return tap(selector);
  await visible(selector);
  await p.eval(query(selector)+'.focus()');
  assert(await p.eval(query(selector)+'===document.activeElement'),selector+' lost focus');
  await p.key('Enter');
}
async function fits(selector) {
  const result=await p.eval('const el='+query(selector)+`, board=document.querySelector('.err-board').getBoundingClientRect();
    const r=el.getBoundingClientRect(), banner=document.querySelector('.err-note');
    return banner.scrollWidth<=banner.clientWidth+1 && r.width>0 && r.height>0 &&
      r.left>=board.left-1 && r.right<=board.right+1 && r.top>=board.top-1 && r.bottom<=board.bottom+1
      || [banner.scrollWidth,banner.clientWidth,r.toJSON(),board.toJSON()];`);
  assert.equal(result,true,selector+' out of bounds '+JSON.stringify(result));
}
const count = (n,total) => wait(query('.err-goal b')+'?.textContent==="'+n+' / '+total+'"');
async function start(id,selector) {
  const path=id==='mole'||id==='lunch'?'arcade/lantern-'+id:id+'/lantern';
  if(id==='mole') await p.goto(app+'#/lantern/'+id);
  else await activate('.ln-stop[data-stop="'+id+'"]'+(p.viewport.mobile?' span':''));
  await visible('.ln-main[href="#/'+path+'"]');
  assert.equal(await p.eval(query('.ln-main')+'.hash'),'#/'+path);
  await activate('.ln-main');
  await visible(selector);
  await visible(link);
  assert.equal(await p.eval(query(link)+'.hash'),'#/lantern/'+id);
  assert.match(await p.eval(query(link)+'.ariaLabel'),/^Village/);
  assert.equal(await p.eval(query('.err-goal')+'.ariaLive'),'polite');
  assert.equal(await stored(id),null);
  headerHeight=await p.eval(query('.err-note')+'.offsetHeight');
  await fits(selector);
  if (id==='rush') await fits('.rush-menu section');
  await snap(id+'-brief');
  await activate(selector);
}
async function finish(id,control) {
  await wait(query(link)+'.hash==="'+back(id)+'"');
  assert.match(await p.eval(query(link)+'.ariaLabel'),/^To village/);
  await fits(control);
  assert.equal(await p.eval(query('.err-note')+'.offsetHeight'),headerHeight,id+' shifted the controls');
  assert(await stored(id),id+' invite was not saved');
  await snap(id+'-done');
  await activate(link);
  await wait('location.hash==="'+back(id)+'"');
  await visible('.ln-guest.ln-arrive');
  assert(await p.eval('!!'+query('.ln-stop.lit[data-stop="'+id+'"]')));
  assert.deepEqual(p.exceptions,[]);
  assert(!p.console.some(c=>c.text.includes('[stage]')));
}

try {
  for (const [width,height] of [[320,568],[568,320],[390,844],[1340,830]]) {
    if (process.env.ERRAND_SIZE && width!==+process.env.ERRAND_SIZE) continue;
    const mobile=width<800;
    p = await browser.newPage({isolated:true,width,height});
    await p.setViewport(width,height,{mobile});
    if(width===320) await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
    // The deterministic route matches the reference games below. Movement,
    // collision, clocks, input and persistence are the actual application.
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:'Math.random=()=>.5;window.WebSocket=class extends EventTarget{send(){} close(){}}'});
    await p.goto(app+'#/arcade/mole');
    await activate('.ac-start');
    for(let i=0;i<3;i++) await p.key('ArrowDown');
    assert.equal(await stored('mole'),null);
    assert.equal(await p.eval('!!'+query(link)),false);

    await start('mole','.ac-start');
    for(let i=1;i<=4;i++) {
      if(mobile) await tap('.ac-controls button:nth-child(2)'); else await p.key('ArrowDown');
      await count(Math.min(i,3),3);
      if(i===2) {
        assert.equal(await stored('mole'),null);
        await activate('.ac-hud button');
        if (width===390) {
          await p.setViewport(height,width,{mobile});
          await visible('.ac-start');
          await count(2,3);
          await p.setViewport(width,height,{mobile});
        }
        await activate('.ac-start');
      }
    }
    assert.equal(await p.eval(query('.ac-hud span:nth-child(2) b')+'.textContent'),'4/36');
    await finish('mole','.ac-controls');
    if(width===320) {
      await p.reload();
      await visible('.ln-stop.lit[data-stop="mole"]');
    }

    await start('delivery','.dl-menu button');
    await visible('.dl-tip:not([hidden])');
    const flight = new Delivery(()=>.5);
    for (const [i,stop] of flight.route.slice(0,2).entries()) {
      if(mobile) await tap('.delivery canvas',.72,.217+.515*stop.y);
      else if (i===1) {
        for(let j=0;j<5;j++) { await p.key('ArrowDown'); await sleep(120); }
      }
      await wait(query('.dl-hud span:nth-child(2) b')+'.textContent==="'+(i+1)+'"');
      await count(1,1);
    }
    await finish('delivery','.dl-hud');

    await start('flowers','.fl-buttons .cyan');
    await visible('.fl-cell');
    for(let i=0;i<4;i++) {
      const pot=await p.eval(`const name=document.querySelector('.fl-note b').textContent.split(' · ')[1];
        return [...document.querySelectorAll('.fl-cell')].find(b=>b.ariaLabel.endsWith(', '+name)).ariaLabel[0]`);
      if (mobile) await tap('.fl-cell:nth-child('+pot+')'); else await p.key(pot);
      await count(i<2?0:1,1);
      if (i===1) assert.equal(await stored('flowers'),null);
    }
    assert.equal(await p.eval('document.querySelectorAll(".fl-order .picked").length'),1);
    await finish('flowers','.fl-garden');

    await start('lunch','.ac-start');
    const counter=await locate('.ac-window canvas');
    for (let n=1;n<=4;n++) {
      // Watch for the pale green dotted line near the centre. A fixed
      // delay misses on a busy machine because the game limits frame deltas.
      await wait(`(() => {
        const c=document.querySelector('.ac-window canvas'), ctx=c.getContext('2d');
        const rgba=ctx.getImageData(.46*c.width,.31*c.height,.08*c.width,.13*c.height).data;
        for(let i=0;i<rgba.length;i+=4) {
          if(rgba[i]===201 && rgba[i+1]===255 && rgba[i+2]===141) return true;
        }
        return false;
      })()`);
      if(mobile) await press(counter); else await p.key(' ');
      await wait(query('.ac-hud span:nth-child(2) b')+'.textContent==="'+(n+1)+'/12"');
      await count(Math.min(n,3),3);
      if(n===2) assert.equal(await stored('lunch'),null);
    }
    await finish('lunch','.ac-controls');

    await start('rush','.rush-menu button');
    await visible('.rush-hud:not([hidden])');
    const rush = new Rush(()=>.5);
    rush.tick(0,()=>{});
    for(let n=1;n<=6;n++) {
      const wave = rush.waves[0];
      if(n!==2) {
        if(mobile) await tap('.rush-board canvas',(wave.lane+.5)/5,.75);
        else for(let i=0;i<Math.abs(wave.lane-rush.lane);i++) {
          await p.key(wave.lane<rush.lane?'ArrowLeft':'ArrowRight');
        }
        rush.steer(wave.lane);
      }
      rush.tick(wave.due-rush.time,()=>{});
      if(n===2) continue; // the following lane is always different
      await wait(query('.rush-hud b')+'.textContent==="'+rush.score+'"');
      await count(Math.min(4,rush.caught),4);
      if(n===4) assert.equal(await stored('rush'),null);
    }
    assert.equal(rush.caught,5);
    await finish('rush','.rush-hud');
    assert.equal(await p.eval('document.querySelectorAll(".ln-stop.lit").length'),5);
    await p.goto(app+'#/arcade/lantern-mole');
    await p.reload();
    await visible(link);
    assert.equal(await p.eval(query(link)+'.hash'),back('mole'));
    assert.deepEqual(p.exceptions,[]);
    assert(!p.console.some(c=>c.text.includes('[stage]')));
    await p.close();
    console.log(width+'×'+height+' passed solo separation, five invitations, continued play, village links and reload.');
  }
} catch (error) {
  await snap('failed').catch(()=>{});
  console.error(await p?.eval('location.hash+" "+document.querySelector(".err-goal")?.innerText').catch(()=>''),p?.exceptions);
  throw error;
} finally { await browser.close(); }
process.exit(0);
