// node --import tsx qa/cup.mjs [local production URL]
// Full tournament, resume, rewind, PNG and two-way challenge. No accounts.
// Set CUP_SHOTS to an existing directory and CUP_WIDTH to isolate one size.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { duels, encodeRun, decodeRun, replay, result, solve } from '../src/game/cup.ts';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { downloadedPNG } from './lib/download.mjs';

const base=process.argv[2]||'http://127.0.0.1:5298/';
assert(['127.0.0.1','localhost'].includes(new URL(base).hostname));
const shots=process.env.CUP_SHOTS;
const browser=await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'
]});
let p, width, keys;
const get=sel=>'document.querySelector('+JSON.stringify(sel)+')';
const settle='new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))';
const wait=expr=>p.waitFor(expr,{timeout:8500,every:45});
const ready=sel=>wait('!!'+get(sel)+' && !document.querySelector("#boot,.wipe")');
const contents=sel=>p.eval(get(sel)+'.innerText');
const snap=async name=>{ if(shots) await p.screenshot(join(shots,width+'-'+name+'.png')); };
const shelf='JSON.parse(localStorage.getItem("furrency.cup.v1.guest"))';
const saved=()=>p.eval(shelf);
const go=hash=>p.eval('location.hash='+JSON.stringify('#/cup'+hash));
const slot=(role,i)=>'.mc-'+role+' .mc-kin[data-slot="'+i+'"]';
const openDialog='.mc-dialog[open]';
const dismiss=async()=>{await p.key('Escape'); await wait('!document.querySelector(".mc-dialog *")');};
async function fresh(w,h,deny) {
  const page=await browser.newPage({width:w,height:h,isolated:true});
  await page.setViewport(w,h,{mobile:w<900,scale:w===390?2:1});
  if(w===390) await page.send('Emulation.setCPUThrottlingRate',{rate:4});
  if(w===1440 || w===320) await page.emulateMedia({'prefers-reduced-motion':'reduce'});
  await page.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
  await page.send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.WebSocket=class extends EventTarget {send(){} close(){}};
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async str=>{
      if(${deny}) throw Error('Unavailable'); window.copied=str;
    }}});
    window.perf={hits:[],starts:[]};
    const tick=done=>requestAnimationFrame(()=>requestAnimationFrame(done));
    new MutationObserver(changes=>{
      if(!perf.art&&changes.some(c=>c.target.classList?.contains('mc-art'))) tick(()=>{perf.art??=Math.round(performance.now())});
    }).observe(document,{subtree:true,attributes:true,attributeFilter:['width']});
    document.addEventListener('click',e=>{
      const t=performance.now();
      if(e.target.closest('.mc-act')) tick(()=>perf.hits.push(Math.round(performance.now()-t)));
      if(e.target.closest('.mc-enter,.mc-next')) tick(()=>perf.starts.push(Math.round(performance.now()-t)));
    },true);
  `});
  return page;
}
async function focus(sel) {
  const expr='document.activeElement==='+get(sel);
  const dir=await p.eval(`
    const a=[...document.querySelectorAll('a, button:not(:disabled),input')];
    return a.indexOf(document.activeElement)>a.indexOf(${get(sel)})?8:0;
  `);
  for(let i=0;i<36&&!await p.eval(expr);i++) await p.key('Tab',{modifiers:dir});
  assert(await p.eval(expr+' && document.activeElement.matches(":focus-visible")'),'Focus missed '+sel);
}
async function hit(sel) {
  await ready(sel);
  if(keys) await focus(sel);
  const [x,y,clear]=await p.eval(`
    const el=${get(sel)}; if(el.closest('dialog')) el.scrollIntoView({block:"nearest",behavior:"instant"});
    const r=el.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2;
    return [x,y,!el.disabled&&el.contains(document.elementFromPoint(x,y))];
  `);
  assert(clear,sel+' covered or disabled at '+width);
  if(keys) await p.key('Enter');
  else if(p.viewport.mobile){
    await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
    await sleep(32); await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  } else await p.click(x,y);
  await p.eval(settle);
}
async function layout() {
  const bad=await p.eval(`
    const s=document.querySelector('.mc-stage');
    const issues=[...s.querySelectorAll('button,h1,.mc-tag,.mc-health,.mc-run,.mc-actions,.mc-awards,.mc-tile-name')].filter(e=>{
      const r=e.getBoundingClientRect();
      return r.width>0&&(r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1||e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2);
    }).map(e=>[e.className,e.innerText,e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]);
    if(s.scrollWidth>s.clientWidth+1||s.scrollHeight>s.clientHeight+1) issues.push([s.dataset.page,s.scrollWidth-s.clientWidth,s.scrollHeight-s.clientHeight]);
    return issues;
  `);
  assert.deepEqual(bad,[]);
}
async function pick(role,i) {
  const sel=slot(role,i);
  if(await p.eval(get(sel)+'.ariaPressed')!=='true') await hit(sel);
  assert.equal(await p.eval(get(sel)+'.ariaPressed'),'true');
}
async function play(index,moves,prefix='') {
  await ready('.mc-act');
  for(let n=prefix.length;n<moves.length;n++) {
    await pick('striker',+moves[n]>>1);
    await pick('mark',+moves[n]%2);
    const board=replay(index,moves.slice(0,n+1));
    assert(board);
    assert.match(await contents('.mc-pulse'),new RegExp('→ '+board.pulse+'\\b'));
    await layout();
    await hit('.mc-act');
    if(n===moves.length-1 && result(index,moves)) {
      await ready('.mc-result');
      await layout();
      await p.eval("Promise.all(document.querySelector('.mc-result').getAnimations({subtree:true}).map(a=>a.finished)).then(()=>true)");
      await layout();
      assert.equal(await p.eval('document.querySelectorAll(".mc-awards .earnt").length'),result(index,moves).medals);
      return;
    }
    assert.deepEqual((await saved()).resume,{index,moves:moves.slice(0,n+1)});
  }
}
async function photo() {
  const {targetInfo}=await browser.send('Target.getTargetInfo',{targetId:p.targetId});
  const folder=join(browser.profile,'print-'+width);
  await browser.send('Browser.setDownloadBehavior',{behavior:'allow',browserContextId:targetInfo.browserContextId,downloadPath:folder});
  await hit('.mc-photo');
  await ready(openDialog+' canvas');
  await snap('photo');
  await hit('.mc-save');
  const name='Furrency-Moonberry-Cup.png';
  const bytes=await downloadedPNG(join(folder,name));
  if(shots)await writeFile(join(shots,width+'-'+name),bytes);
  const sizes=await p.eval(`
    const data=Uint8Array.from(atob('${bytes.toString('base64')}'),c=>c.charCodeAt(0));
    const image=await createImageBitmap(new Blob([data],{type:'image/png'}));
    const c=new OffscreenCanvas(90,60).getContext('2d');
    c.drawImage(image,0,0,90,60);
    const colors=new Set(new Uint32Array(c.getImageData(0,0,90,60).data.buffer));
    const result=[image.width,image.height,colors.size]; image.close();return result;
  `);
  assert.deepEqual(sizes.slice(0,2),[1800,1200]);assert(sizes[2]>500);
  await dismiss();
}
function healthy() {
  assert.deepEqual(p.exceptions,[]);
  assert(!p.requests.some(r=>r.method==='POST'));
}
async function check(w,h) {
  width=w; keys=w===1440;
  p=await fresh(w,h,true);
  const first=p;
  await p.goto(base+'?private=yes#/cup');
  await ready('.mc-enter'); await p.eval(settle);
  await layout(); await snap('lobby');
  assert.equal(await saved(),null);
  await hit('.mc-help'); await dismiss();
  await hit('.mc-enter'); await ready('.mc-act');
  await layout(); await snap('duel');
  await hit('.mc-goals'); await dismiss();
  await hit('.mc-hint'); await dismiss();
  assert.equal((await saved()).resume.moves,'');
  await pick('mark',0);
  assert.equal(await p.eval(get('.mc-act')+'.disabled'),true);
  assert.match(await contents('.mc-outcome'),/reach/i);
  await play(0,'222');
  await snap('stranded');
  assert.match(await contents('.mc-report'),/stopped HARE/);
  assert.match(await contents('.mc-act'),/rewind/i);
  await hit('.mc-act');
  assert.equal((await saved()).resume.moves,'22');
  await hit('.mc-undo');
  assert.equal((await saved()).resume.moves,'2');
  await hit('.mc-restart');
  assert.equal((await saved()).resume.moves,'');
  await play(0,'1');
  if(w===390){
    await p.setViewport(844,390,{mobile:true,scale:2}); await p.eval(settle); await layout(); await snap('rotated');
    await p.setViewport(w,h,{mobile:true,scale:2}); await p.eval(settle); await layout();
  }
  const open=await p.eval('perf');
  healthy();
  await p.reload();await ready('.mc-enter');
  assert.match(await contents('.mc-enter'),/Resume/i);
  await hit('.mc-enter');
  assert.equal((await saved()).resume.moves,'1');
  await play(0,solve(0),'1');
  await snap('won');
  for(let i=1;i<duels.length;i++) {
    await hit('.mc-next');await ready('.mc-act');
    if(i===1) {
      assert.match(await contents('.mc-outcome'),/Guard/);
      assert.match(await contents('.mc-risk'),/Counter/);
      await snap('guard');
    }
    await play(i,solve(i));
    assert.equal((await saved()).best[i],solve(i));
  }
  const perf=await p.eval('perf');
  await snap('champion');
  await photo();
  await hit('.mc-home');await ready('.mc-enter');await layout();
  assert.match(await contents('.mc-count'),/18\/18/);
  await snap('complete');
  await hit('.mc-tile[data-duel="3"]');
  await play(3,'000');
  assert.equal((await saved()).best[3],solve(3));
  await hit('.mc-share'); await hit('.mc-copy');
  const input=openDialog+' input:not([hidden])';
  await ready(input);
  assert(await p.eval('document.activeElement==='+get(input)));
  const url=new URL(await p.eval(get(input)+'.value'));
  assert.equal(url.search,''); assert.equal(url.origin,new URL(base).origin);
  assert.equal(url.hash,'#/cup/'+encodeRun(3,'000'));
  await dismiss(); healthy();
  const original=await saved();

  p=await fresh(w,h,false);
  await p.goto(url.href);await ready('.mc-accept');await layout();await snap('challenge');
  assert(!(await contents('.mc-story')).includes('000'));
  assert.equal(await saved(),null);
  await hit('.mc-watch');await layout();
  for(let i=0;i<3;i++) await hit('.mc-forward');
  assert.match(await contents('.mc-review b'),/3 of 3/);
  await snap('last');
  await hit('.mc-prev');
  await focus('.mc-review input');
  await p.key('ArrowLeft');await p.key('ArrowLeft');
  assert.match(await contents('.mc-review b'),/0 of 3/);
  assert.equal(await saved(),null,'A replay wrote progress');
  await hit('.mc-try');
  await play(3,'200');
  assert.match(await contents('.mc-story h1'),/beat/i);
  await snap('better');
  await hit('.mc-share');await hit('.mc-copy');
  await wait('!!window.copied');
  const reply=new URL(await p.eval('window.copied'));
  assert.deepEqual(decodeRun(reply.hash.slice(6)),{index:3,moves:'200'});
  const second=await saved();
  await dismiss();
  await go('/'+encodeRun(3,'200')+'/extra');await ready('.mc-missing');
  await layout();
  assert.deepEqual(await saved(),second);
  await hit('.mc-home');await ready('.mc-enter');
  healthy();await p.close();

  p=first;
  await p.goto(reply.href);await ready('.mc-accept');
  assert.deepEqual(await saved(),original);
  await hit('.mc-accept');await play(3,'020');
  assert.match(await contents('.mc-story h1'),/tie/i);
  await snap('tie');
  await hit('.mc-theirs');await hit('.mc-forward');await hit('.mc-exit');
  assert.deepEqual(await saved(),original);
  healthy();
  console.log(w+'×'+h,keys?'keyboard':'touch','full tournament, trophy PNG, recovery, two isolated replies, replay and tie passed',JSON.stringify({cold:open.art,entry:open.starts[0],starts:perf.starts,hits:perf.hits}));
  await p.close();
}
try {
  for(const [w,h] of [[320,568],[568,320],[390,844],[1440,900]]) {
    if(!process.env.CUP_WIDTH || +process.env.CUP_WIDTH===w) await check(w,h);
  }
} catch(e) {
  await snap('error').catch(()=>{});
  console.error(width,e,p?.exceptions?.slice(0,1),await p?.eval('document.querySelector(".mc-stage")?.innerText.slice(0,300)').catch(()=>''));process.exitCode=1;
} finally {await browser.close()}
process.exit(process.exitCode??0);
