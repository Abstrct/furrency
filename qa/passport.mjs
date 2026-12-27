// node qa/passport.mjs [loopback URL] [width]. PASSPORT_SHOTS saves captures.
// One continuous six-stamp trip through the actual games. No preloaded saves,
// wallet, live API, external network, native downloads or clipboard.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { launchChrome,sleep } from './lib/cdp.mjs';

const base=new URL(process.argv[2]||'http://127.0.0.1:5298/');
assert(base.protocol==='http:'&&['localhost','127.0.0.1'].includes(base.hostname));
const folder=process.env.PASSPORT_SHOTS;
if(folder)await mkdir(folder,{recursive:true});
const cases=[[320,568],[568,320],[390,844],[768,1024],[1340,830]].filter(([w])=>!process.argv[3]||w===+process.argv[3]);
assert(cases.length);
const q=s=>'document.querySelector('+JSON.stringify(s)+')';
const stops=['friends','lantern','cup','curling','masquerade','practice'];
const stamp=id=>'.ps-stamp[data-id="'+id+'"]';
const browser=await launchChrome({gpu:true,extraArgs:['--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
function fixture() {
  window.WebSocket=class extends EventTarget {send(){} close(){}};
  const get=window.fetch;
  window.stats={ticks:0,changes:[],downloads:[],orders:0};
  window.fetch=async(u,o)=>{
    const r=new Request(u,o);
    if(r.method!=='GET')stats.orders++;
    if(r.method!=='GET'||new URL(r.url).origin!==location.origin||r.url.includes('/__relay/'))throw Error('Offline guest');
    return get(r);
  };
  const click=HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click=function(){
    if(!this.download)return click.call(this);
    get(this.href).then(r=>r.blob()).then(async blob=>{
      const im=await createImageBitmap(blob);
      stats.downloads.push([blob.type,im.width,im.height,blob.size]);im.close();
    });
  };
  const c=CanvasRenderingContext2D.prototype,clear=c.clearRect;
  c.clearRect=function(...a){if(this.canvas.closest('.ps-book'))stats.ticks++;return clear.apply(this,a);};
  document.addEventListener('click',e=>{
    if(e.target.closest('.cf-passport,.nk-passport'))stats.begin=performance.now();
    if(!e.target.closest('.ps-stamp'))return;
    const t=performance.now();
    requestAnimationFrame(()=>requestAnimationFrame(()=>stats.changes.push(Math.round(performance.now()-t))));
  },true);
  const mounted=new MutationObserver(()=>{
    if(stats.begin&&!stats.open&&document.querySelector('.ps-go'))
      requestAnimationFrame(()=>requestAnimationFrame(()=>{stats.open=Math.round(performance.now()-stats.begin);}));
  });
  mounted.observe(document,{childList:true,subtree:true});
}

// A tilted seal and its shadow deliberately extend beyond their own art box.
// Check the actual controls, names and the bounds of the open book.
function layout() {
  const q=s=>document.querySelector(s),dim=e=>e.getBoundingClientRect(),root=q('.ps-book'),box=dim(root),bad=[];
  const all=[...root.querySelectorAll('.ps-frame :is(a,button,.ps-name,.ps-species,.ps-note,.ps-city,.ps-detail,.ps-quip,.ps-detail p,.ps-stats,.ps-ticket)')];
  for(const el of all) {
    const b=dim(el);if(!b.width)continue;
    const tap=el.matches('a,button'),x=b.left+b.width/2,y=b.top+b.height/2;
    if(b.left<box.left-2||b.right>box.right+2||b.top<box.top-2||b.bottom>box.bottom+2||
        (tap&&(b.width<24||b.height<24||!el.contains(document.elementFromPoint(x,y))))||
        (!el.matches('.ps-stamp')&&el.scrollWidth>el.clientWidth+1))
      bad.push([el.className||el.textContent.slice(0,20),Math.round(x),Math.round(y),el.scrollWidth-el.clientWidth]);
  }
  if(root.scrollWidth>root.clientWidth+1||root.scrollHeight>root.clientHeight+2)bad.push('book scroll');
  const art=dim(q('.ps-ink canvas'));
  if(art.width<24||Math.abs(art.width-art.height)>.2)bad.push('stamp size '+art.width);
  const cover=dim(q('.ps-cover')),holder=dim(q('.ps-portrait canvas'));
  if(holder.width<22||holder.left<cover.left||holder.bottom>cover.bottom)bad.push('portrait '+holder.width);
  return bad;
}

async function play(width,height) {
  const slow=width===390,keys=width===1340,touch=width!==768&&!keys;
  const p=await browser.newPage({width,height,isolated:true});
  const viewport=(w,h)=>p.setViewport(w,h,{mobile:touch,scale:slow?2:1});
  const snap=async tag=>{if(folder)await p.screenshot(join(folder,width+'-'+tag+'.png'));};
  const wait=expr=>p.waitFor(expr,{timeout:12500,every:45});
  const ready=async sel=>{await wait('!!'+q(sel)+'&&!document.querySelector("#boot,.wipe")');};
  const settle=()=>p.eval('document.fonts.ready.then(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true)))))');
  const fit=async()=>{
    const bad=await p.eval('('+layout.toString()+')()');
    assert.deepEqual(bad,[],'Layout '+JSON.stringify(bad));
  };
  async function tabTo(sel) {
    const expr='document.activeElement.matches('+JSON.stringify(sel)+')';
    for(let n=0;n<65&&!await p.eval(expr);n++)await p.key('Tab');
    assert(await p.eval(expr),'Cannot tab to '+sel);
  }
  async function click(sel) {
    await ready(sel);
    if(keys) {
      await tabTo(sel);
      await p.key('Enter');
    } else {
      const hit=await p.eval(`const e=${q(sel)};
        if(e.closest('.scrolls:not(.ps-book),dialog,.more-menu'))e.scrollIntoView({behavior:'instant',block:'nearest'});
        const b=e.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;
        return !e.disabled&&b.width&&e.contains(document.elementFromPoint(x,y))?[x,y]:null;`);
      assert(hit,sel+' disabled or covered at '+width);
      const [x,y]=hit;
      if(touch){
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await sleep(26);await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await p.click(x,y);
    }
    await settle();
  }
  const current=()=>p.eval(q('.ps-stamp[aria-pressed=true]')+'.dataset.id');
  async function pick(id) {
    if(keys) {
      await tabTo('.ps-stamp[aria-pressed=true]');
      for(let i=0;i<6&&await current()!==id;i++)await p.key('ArrowRight');
      await p.key('Enter');
    } else await click(stamp(id));
    assert.equal(await current(),id);await fit();
  }
  async function book(n) {
    await ready('.ps-book[data-earned="'+n+'"]');await settle();await fit();
    assert.equal(await p.eval('document.querySelectorAll(".ps-stamp[aria-pressed=true]").length'),1);
    assert(await p.eval('document.querySelector(".rail-stamps").hidden'));
  }
  async function survey() {
    if(width!==320||!process.env.PASSPORT_SIZES)return;
    const sizes=[[320,480],[320,568],[568,320],[390,844],[768,1024],[1340,830],[480,320],[800,600],[1024,768],
      [375,667],[912,1368],[812,375],[920,450],[280,653],[360,740],[412,915],[800,740],[1140,620],[640,460],
      [1080,720],[1920,1080],[895,850],[512,291],[567,567],[1024,1024],[768,630],[851,799],[650,650]];
    for(const [w,h] of sizes) {
      await p.setViewport(w,h,{mobile:w<900});
      await wait('innerWidth==='+w+'&&innerHeight==='+h+'&&Math.abs(visualViewport.width-'+w+')<1');
      await settle();await settle();
      const problem=await p.eval(`const check=${layout.toString()};
        for(const b of document.querySelectorAll('.ps-stamp')){
          b.click();const issues=check();if(issues.length)return [b.dataset.id,issues];
        }return null;`);
      if(problem){await snap('problem-'+w+'-'+h);assert.fail(w+'×'+h+' '+JSON.stringify(problem));}
    }
    await viewport(width,height);await settle();await click(stamp('friends'));
    console.log('Checked all six stops at',sizes.length,'sizes');
  }
  async function print(expected) {
    await click('.ps-photo');await ready('.ps-dialog[open] canvas');await settle();await snap('print-'+expected);
    await click('.ps-save');await wait('stats.downloads.length==='+expected);
    const [type,w,h,bytes]=await p.eval('stats.downloads.at(-1)');
    assert.deepEqual([type,w,h],['image/png',2400,1600]);assert(bytes>100000);
    await p.key('Escape');await wait('!document.querySelector(".ps-dialog[open]")');
    assert(await p.eval('document.activeElement.matches(".ps-photo")'));
  }
  async function back(n,id) {
    if(n===2) {await click('.rail-more');await click('.more-passport');}
    else if(n===3)await p.eval('history.back()');
    else await click('.rail-stamps');
    await book(n);
    assert.equal(await current(),id);
    assert.equal(await p.eval(q(stamp(id))+'.dataset.level'),'1');
    assert(await p.eval(q('.ps-book')+'.classList.contains("ps-awarded")'));
    await sleep(400);await snap('stamp-'+n);
  }
  async function enter(id) {
    await pick(id);
    await p.eval('window.oldBook=document.querySelector(".ps-book");window.oldArt=[...oldBook.querySelectorAll("canvas")]');
    await click('.ps-go');await wait('!oldBook.isConnected');
    assert(await p.eval('oldArt.every(a=>!a.width)'),'Artwork leaked');
    await ready('.rail-stamps:not([hidden])');
    const rail=await p.eval(`
      const nav=document.querySelector('.rail'),ticket=nav.querySelector('.rail-stamps');
      return {covered:[...nav.querySelectorAll('a,button')].filter(el=>{
        const b=el.getBoundingClientRect();return b.width&&!el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
      }).map(e=>e.innerText),ticket:ticket.scrollWidth-ticket.clientWidth,more:document.querySelector('.more-menu').classList.contains('outing')};
    `);
    assert.deepEqual(rail,{covered:[],ticket:0,more:true});
  }
  try {
    await viewport(width,height);
    if(width===320||keys)await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    if(slow)await p.send('Emulation.setCPUThrottlingRate',{rate:4});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:'('+fixture.toString()+')()'});
    if(width===568) {
      await p.goto(base.href+'#/nook');await ready('.nk-passport');await settle();
      await click('.nk-passport');
    } else {
      await p.goto(base.href+'#/');await ready('.gate-explore');await click('.gate-explore');
      await ready('.cf-passport');await settle();await snap('map');
      assert(!p.requests.some(r=>/\/(?:screens|assets|game|art)\/passport[.-]/.test(r.url)),'Passport loaded on map');
      await click('.cf-passport');
    }
    await book(0);await snap('blank');await wait('stats.open>0');
    assert.equal(await current(),'friends');
    assert(!p.requests.some(r=>/\/passport-print[.-]/.test(r.url)));
    await click('.ps-today');assert.notEqual(await current(),'friends');
    await click('.ps-today');assert.equal(await current(),'friends');
    for(const id of stops)await pick(id);
    if(slow) {
      await viewport(height,width);await settle();await fit();await snap('turn');
      await click('.guest-ferry');await ready('.ferry-overlay[open] .cf-exit');await click('.cf-exit');
      assert.equal(await current(),'practice');await viewport(width,height);await settle();
    }
    await sleep(520);
    const draws=await p.eval('stats.ticks');assert(draws>0);
    assert.equal(await p.eval(q('.ps-book')+'.getAnimations({subtree:true}).length'),0);
    await sleep(460);assert.equal(await p.eval('stats.ticks'),draws);
    console.log(width+'×'+height,slow?'4× CPU · DPR2':keys?'keyboard':touch?'touch':'pointer',
      JSON.stringify(await p.eval('({open:stats.open,changes:stats.changes})')));
    await survey();await enter('friends');
    await ready('.nk-wish');await click('[aria-label="Offer Daisies"]');await ready('.nk-medal');await snap('friend');
    await back(1,'friends');
    await pick('friends');await sleep(420);
    if(width===320||keys)await print(1);
    if(!keys) {
      await p.reload();await book(1);
      assert.equal(await p.eval(q(stamp('friends'))+'.dataset.level'),'1');
      assert.equal(await p.eval('document.querySelectorAll(".ps-stamp[data-pick]").length'),1);
    }
    await enter('lantern');await click('.ln-quiet');
    await click('.ln-seals [aria-label="Envelope"]');await ready('.ln-stop.lit');
    await back(2,'lantern');
    if(width===320) {
      await enter('cup');await click('.mc-enter');
      for(const turn of '11222'){
        for(const [role,slot] of [['striker',+turn>>1],['mark',+turn%2]]){
          const sel='.mc-'+role+' .mc-kin[data-slot="'+slot+'"]';
          await ready(sel);if(!await p.eval(q(sel)+'.matches("[aria-pressed=true]")'))await click(sel);
        }
        await click('.mc-act');
      }
      await ready('.mc-result');await back(3,'cup');
      await enter('curling');await click('.ic-launch');await ready('.ice-game[data-state="ready"][data-shots="1"]');
      await p.eval('history.back()');await book(3);assert.equal(await current(),'curling');
      await snap('resume');await enter('curling');await click('.ic-hint');await click('.ic-launch');
      await ready('.ice-game[data-state=result]');await back(4,'curling');
      await enter('masquerade');
      for(const [i,n] of [...'1211'].entries())await click('.mq-item[data-row="'+i+'"][data-pick="'+n+'"]');
      await click('.mq-perform');await ready('.mq-result[data-stars="3"]');await back(5,'masquerade');
      await enter('practice');
      await click('[data-key=friend]');
      for(let i=0;i<4;i++){
        if(i===2)await click('[data-key=king]');
        await click('.drill-act');await ready('.drill-stage:not(.drill-impact)');
      }
      await back(6,'practice');await print(1);
      await p.reload();await book(6);await snap('return');
      assert.equal(await p.eval(`document.querySelectorAll('.ps-stamp[data-level="1"]').length`),6);
      console.log('All six stamps earned through play and restored after reload');
    }
    assert.deepEqual(p.exceptions,[]);assert.equal(await p.eval('stats.orders'),0);
    console.log('Passed',width);
  } catch(e){
    console.error(width,p.exceptions,await p.eval('document.body.innerText.slice(-470)'));await snap('error');throw e;
  } finally {await p.close();}
}

try {for(const size of cases)await play(...size);}
finally {await browser.close();}
process.exit(0);
