// node --import tsx qa/lantern-session.mjs http://127.0.0.1:5298/
// Measure from local game inputs. No network or account is required.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { defaultChief } from '../src/game/chief.ts';
import { newHome } from '../src/game/home.ts';
import { postcard } from '../src/game/postcards.ts';
import { errands } from '../src/game/invitations.ts';

const base = process.argv[2] || 'http://127.0.0.1:5298/';
assert(['localhost','127.0.0.1'].includes(new URL(base).hostname));
const browser = await launchChrome({gpu:true, extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
]});
const q = s=>'document.querySelector('+JSON.stringify(s)+')';
const main = '.ln-story .ln-main';
const invited = 'document.querySelectorAll(".ln-stop.lit").length';
const saved = 'Object.entries(localStorage).filter(([k])=>k.startsWith("furrency.lantern.")).sort()';
const items = 'JSON.parse(localStorage.getItem("furrency.nook.v1.guest")||"{}").items';
const card = postcard({...newHome(),companion:3},defaultChief);
let p;
async function run(width,height,mobile,scale) {
  p = await browser.newPage({width,height,isolated:true});
  const wait = expr=>p.waitFor(expr,{timeout:9000});
  const ready = sel=>wait('!!'+q(sel)+'&&!document.querySelector(".wipe,#boot")');
  const snap = async name=>{
    if(process.env.LANTERN_SHOTS) await p.screenshot(join(process.env.LANTERN_SHOTS,width+'-'+name+'.png'));
  };
  async function hit(sel,fx=.5,fy=.5) {
    await ready(sel);
    const [x,y,clear] = await p.eval('const b='+q(sel)+'; b.scrollIntoView({block:"center",behavior:"instant"});'+
      'const r=b.getBoundingClientRect(), x=r.x+r.width*'+fx+',y=r.y+r.height*'+fy+'; return [x,y,b.contains(document.elementFromPoint(x,y))]');
    assert(clear,sel+' covered');
    if(mobile) {
      await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
      await sleep(30);
      await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } else await p.click(x,y);
    await sleep(85);
  }
  const go = async hash=>{await p.eval('location.hash='+JSON.stringify('#/'+hash));};
  await p.setViewport(width,height,{mobile,scale});
  if(mobile) await p.send('Emulation.setCPUThrottlingRate',{rate:4});
  await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
  await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.WebSocket=class extends EventTarget{send(){} close(){}};
    window.stats={selectionMs:[]};
    document.addEventListener('click', e=>{
      if (!e.target.closest('.ln-stop')) return;
      const t=performance.now();
      requestAnimationFrame(()=>requestAnimationFrame(()=>{stats.selectionMs.push(Math.round(performance.now()-t))}));
    },true);
    // Count parade draws separately from the browser's animation clock.
    const set=CanvasRenderingContext2D.prototype.setTransform;
    CanvasRenderingContext2D.prototype.setTransform=function(...args){
      if(this.canvas.classList?.contains('ln-art')) {
        stats.firstDrawMs??=Math.round(performance.now());
        if(stats.playing) stats.draws++;
      }
      return set.apply(this,args);
    };`});
  await p.goto(base+'#/lantern');
  await ready(main);
  for(const id of ['flowers','delivery','mole','lunch','rush']) await hit('.ln-stop[data-stop="'+id+'"] span');
  await wait('stats.selectionMs.length===5');
  const cold=await p.eval('({...stats,bytes:performance.getEntriesByType("resource").reduce((s,r)=>s+r.encodedBodySize,0)})');
  await hit('.ln-quiet');
  await hit('.ln-seals [aria-label="Gem"]');
  await wait(invited+'===1');
  await hit('.ln-stop[data-stop="mole"] span');
  await hit(main);
  await hit('.ac-start');
  await hit('.ac-controls button:nth-child(2)');
  await wait(q('.err-goal b')+'?.textContent==="1 / 3"');
  await hit('.err-link');
  await ready('.ln-stop[data-stop="mole"][aria-pressed="true"]');
  await go('lantern/arrival-mole');
  await p.reload();
  await ready('.ln-stop[data-stop="mole"][aria-pressed="true"]');
  assert.equal(await p.eval(invited),1);
  assert(!await p.eval('!!'+q('.ln-arrive')));
  if(mobile) await p.setViewport(height,width,{mobile,scale});
  await hit(main);
  await wait(q('.err-goal b')+'?.textContent==="0 / 3"');
  await hit('.err-link');
  await ready(main);
  if(mobile) await p.setViewport(width,height,{mobile,scale});
  const part=await p.eval(saved);
  async function visit() {
    await go('visit/'+card);
    await ready('.nk-letter');
    assert.equal(await p.eval('!!'+q('.nk-night')),false);
    await hit('.nk-actions .rose');
  }
  await visit();
  assert.deepEqual(await p.eval(saved),part);
  await go('nook');
  await ready('.nk-night');
  await hit('.nk-actions .rose');
  const room=await p.eval(items);
  assert(room?.length);
  await hit('.nk-night');
  for(const task of errands.filter(t=>t.id!=='rush')){
    await hit('.ln-stop[data-stop="'+task.id+'"] span');
    await hit('.ln-quiet');
    await hit('.ln-seals [aria-label="'+task.stamp+'"]');
    await ready('.ln-stop.lit[data-stop="'+task.id+'"]');
  }
  assert.equal(await p.eval(invited),5);
  await p.eval(`document.querySelector('.ln-story .ln-main').addEventListener('click',()=>{
    stats.draws=0;stats.ticks=0;stats.playing=true;
    const t=performance.now();
    function sample(){
      stats.ticks++;
      stats.ms=performance.now()-t;
      if(stats.ms<4700)requestAnimationFrame(sample);
      else stats.playing=false;
    }
    requestAnimationFrame(sample);
  },{once:true});`);
  await hit(main);
  await ready('.ln-parade');
  await wait('stats.playing===false');
  const fps=await p.eval('({scene:+(1000*stats.draws/stats.ms).toFixed(1),browser:+(1000*stats.ticks/stats.ms).toFixed(1)})');
  await snap('parade');
  const full=await p.eval(saved);
  await hit('.ln-back');
  await ready('.nk-night');
  assert.equal(await p.eval(q('.nk-night b')+'.textContent'),'5/5');
  assert.deepEqual(await p.eval(items),room);
  await snap('lamp');
  await hit('.nk-view canvas.stage',.155,.35);
  await ready(main);
  assert.equal(await p.eval(invited),5);
  await visit();
  assert.deepEqual(await p.eval(saved),full);
  await go('arcade');
  await hit('.ac-night');
  await ready(main);
  assert.equal(await p.eval(invited),5);
  assert.deepEqual(p.exceptions,[]);
  const errors=p.console.filter(c=>['error','warning','warn'].includes(c.level)&&!c.text.includes('[network]'));
  console.log(width,scale+'x',mobile?'4x CPU slowdown':'normal CPU',cold,fps,'warnings/errors',errors.map(e=>e.text.slice(0,120)));
  assert(!errors.some(e=>e.level==='error'));
  await p.close();
}
try {
  await run(1440,900,false,1);
  await run(390,844,true,2);
} catch(error) {
  if(p) console.error(await p.eval('location.hash+" "+document.querySelector(".screen")?.innerText.slice(0,210)').catch(()=>''),p.exceptions);
  throw error;
} finally { await browser.close(); }
process.exit(0);
