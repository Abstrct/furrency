// node qa/ferry.mjs [loopback URL]. Set FERRY_SHOTS to an existing directory.
// Guest-only voyage. Block public reads, relay requests and external sockets.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';

const base = new URL(process.argv[2] || 'http://127.0.0.1:5193/');
assert(base.protocol==='http:' && ['localhost','127.0.0.1'].includes(base.hostname),'Loopback only');
const browser = await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
]});
const q=s=>'document.querySelector('+JSON.stringify(s)+')';
const ports=['nook','studio','lantern','cup','arcade','practice','den'];
const port=id=>'.cf-port[data-port="'+id+'"]';
const pressed=id=>port(id)+'[aria-pressed=true]';
const cases=[[320,568],[568,320],[390,844],[1280,780]];
try {
  for (const [width,height] of cases) {
    if(process.env.FERRY_WIDTH && width!==Number(process.env.FERRY_WIDTH)) continue;
    const keys=width>1000, scale=width===390?2:1, calm=keys||width===320;
    const p=await browser.newPage({width,height,isolated:true});
    const viewport=(w,h)=>p.setViewport(w,h,{mobile:!keys,scale});
    await viewport(width,height);
    if(width===390) await p.send('Emulation.setCPUThrottlingRate',{rate:4});
    if(calm) await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
      window.WebSocket=class extends EventTarget {close(){}send(){}};
      const get=window.fetch;
      window.fetch=(input,options)=>{
        const req=new Request(input,options);
        if(new URL(req.url).origin!==location.origin||req.method!=='GET'||req.url.includes('/__relay/'))
          return Promise.reject(new Error('Isolated trip'));
        return get(req);
      };
      const pen=CanvasRenderingContext2D.prototype,fill=pen.fill;
      window.fills=0; window.perf={select:[]};
      if(${!!process.env.FERRY_PATTERN}) {
        window.rejectedPatterns=0;
        pen.createPattern=()=>{
          rejectedPatterns++;
          throw new DOMException('First paint fixture','InvalidStateError');
        };
      }
      pen.fill=function(...args) {
        if(this.canvas.closest('.cf-world')) fills++;
        return fill.apply(this,args);
      };
      document.addEventListener('click',e=>{
        const start=performance.now();
        if(e.target.closest('.gate-explore')) {
          requestAnimationFrame(function check(){
            if(!document.querySelector('.cf-ship')?.style.width) return requestAnimationFrame(check);
            requestAnimationFrame(()=>perf.open=Math.round(performance.now()-start));
          });
        }
        if(e.target.closest('.cf-port')) requestAnimationFrame(()=>requestAnimationFrame(()=>
          perf.select.push(Math.round(performance.now()-start))));
      },true);
      document.addEventListener('keydown',e=>{
        if(!e.key.startsWith('Arrow')||!document.querySelector('.cf-world')) return;
        const start=performance.now();
        requestAnimationFrame(()=>requestAnimationFrame(()=>perf.select.push(Math.round(performance.now()-start))));
      },true);
    `});
    const wait=expr=>p.waitFor(expr,{timeout:8000,every:45});
    const settle=()=>p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
    const ready=async sel=>{
      await wait('!!'+q(sel)+'&&!document.querySelector("#boot,.wipe")');
      await p.eval('document.fonts.ready.then(()=>true)');
      await settle();
    };
    const snap=async name=>{
      if(process.env.FERRY_SHOTS) await p.screenshot(join(process.env.FERRY_SHOTS,width+'-'+name+'.png'));
    };
    async function keyTo(sel) {
      const focus='document.activeElement==='+q(sel);
      for(let i=0;i<42&&!await p.eval(focus);i++) await p.key('Tab');
      assert(await p.eval(focus),'Tab missed '+sel);
    }
    async function hit(sel) {
      if(keys) await keyTo(sel);
      const [x,y,visible]=await p.eval(`
        const el=${q(sel)};
        if(el.closest('.cf-index')) el.scrollIntoView({block:'center',behavior:'instant'});
        const b=el.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
        return [x,y,!el.disabled && el.contains(document.elementFromPoint(x,y))];
      `);
      assert(visible,'Missed '+sel+' at '+x+', '+y);
      if(keys) await p.key('Enter');
      else {
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await sleep(18);
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }
      await settle();
    }
    const layout=()=>p.eval(`
      const all=s=>[...document.querySelectorAll(s)], bad=[];
      const frame=document.querySelector('.ferry').getBoundingClientRect();
      const map=document.querySelector('.cf-world').getBoundingClientRect();
      const prev=[];
      for(const el of all('.cf-port span,.cf-port,.cf-whale,.cf-head>*,.cf-choices>*,.cf-name,.cf-hint,.cf-fox,.cf-secondary a,.cf-index a')) {
        const b=el.getBoundingClientRect();
        if(!b.width) continue;
        const island=el.closest('.cf-port,.cf-whale'), parent=island?map:el.closest('dialog')?.getBoundingClientRect()||frame;
        const list=el.closest('.cf-index');
        const err=msg=>bad.push([el.className,el.innerText,msg,Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]);
        if(b.left<parent.left-1||b.right>parent.right+1||(!list&&(b.top<parent.top-1||b.bottom>parent.bottom+1))) err('edge');
        if(!island&&el.scrollWidth>el.clientWidth+2) err('overflow');
        if(el.matches('.cf-port span')) {
          if(prev.some(r=>b.left<r.right&&b.right>r.left&&b.top<r.bottom&&b.bottom>r.top)) err('label');
          prev.push(b);
        }
        if(island&&!document.querySelector('.cf-directory[open]')&&!island.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))) err('covered');
      }
      for(const el of all('.cf-deck,.cf-side,.cf-index,.cf-ticket,.top')) {
        if(el.scrollWidth>el.clientWidth+2) bad.push([el.className,'width',el.scrollWidth-el.clientWidth]);
        if(el.matches('.cf-deck,.cf-side')&&el.scrollHeight>el.clientHeight+2) bad.push([el.className,'height',el.scrollHeight-el.clientHeight]);
      }
      return bad;
    `);
    await p.goto(base.href+'#/');
    await ready('.gate-explore');
    assert(!p.requests.some(r=>/\/(?:screens|assets)\/ferry[.-]/.test(r.url)));
    await hit('.gate-explore'); await ready(pressed('nook'));
    if(process.env.FERRY_PATTERN) {
      const rejected=await p.eval('window.rejectedPatterns');
      assert(rejected>0,'Expected the Ferry to paint a shaded portrait');
      console.log(width,'· map mounted despite',rejected,'unavailable halftone patterns');
    }
    await snap('map');
    await wait('!!perf.open');
    assert(await p.eval('fills>0'));
    const check=async id=>{
      const issues=await layout();
      if(issues.length) console.log(width,id,JSON.stringify(issues));
      assert.deepEqual(issues,[],id);
    };
    await check('nook');
    if(process.env.FERRY_SIZES && width===320) {
      // Large changes in the length of the pass used to move islands
      // under the next tap, redrawing the entire sky on slower phones.
      const sizes=[[320,480],[320,556],[350,556],[360,640],[375,667],[390,844],[428,881],[480,320],
        [512,291],[540,720],[600,600],[640,360],[667,375],[720,410],[730,510],[768,460],
        [768,540],[768,635],[768,1024],[805,633],[822,768],[844,390],[850,800],[851,799],
        [890,660],[895,850],[924,459],[933,500],[1024,768],[1280,720],[1440,790],[1920,1080]];
      for(const [w,h] of sizes) {
        await viewport(w,h); await settle(); await settle();
        const heights=new Set();
        for(const id of ports) {
          await p.eval(q(port(id))+'.click()'); await settle(); await settle();
          await check(w+'×'+h+' '+id);
          heights.add(await p.eval(q('.cf-world')+'.clientHeight'));
        }
        assert.equal(heights.size,1,'Map shifted on selection at '+w+'×'+h);
      }
      console.log(sizes.length,'additional screen sizes, all seven selections, no clipped targets or moving islands.');
      await p.close(); break;
    }
    for(const id of ports.slice(1)) {
      if(keys) await p.key('ArrowRight');
      else await hit(port(id));
      await ready(pressed(id));
      await check(id);
      if(id==='arcade') await snap('arcade');
    }
    await hit('.cf-whale'); await snap('whale');
    assert.match(await p.eval(q('.cf-line')+'.innerText'),/cloud whale/);
    await viewport(height,width); await settle(); await sleep(150);
    await snap('rotated'); await check('rotation');
    assert.equal(await p.eval(q('.cf-whale span')+'.innerText'),'♥');
    await viewport(width,height); await settle(); await sleep(150);
    await hit('.cf-see-all'); await ready('.cf-directory[open]');
    await snap('directory'); await check('directory');
    const routes=await p.eval(`[...document.querySelectorAll('.cf-group a')].map(a=>[a.closest('.cf-group').dataset.group,a.hash])`);
    assert.equal(new Set(routes.map(r=>r[1])).size,33);
    await p.key('Escape');
    await wait('!document.querySelector(".cf-directory[open]")');
    assert.equal(await p.eval('location.hash'),'#/ferry/den');
    const before=await p.eval('fills');
    await sleep(950);
    assert.equal(await p.eval('fills'),before,'The islands repainted at rest');
    assert.equal(await p.eval('document.querySelector(".cf-world").getAnimations({subtree:true}).length'),0);
    if(keys) await p.key('Home',{code:'Home',text:''}); else await hit(port('nook'));
    await ready(pressed('nook'));
    if(calm) assert.equal(await p.eval('document.querySelector(".cf-world").getAnimations({subtree:true}).length'),0);
    if(keys) await p.key('ArrowLeft'); else await hit(port('den'));
    await ready(pressed('den'));
    console.log(width+'×'+height,'· map, tickle, rotation and idle passed. Two frames in ms',JSON.stringify(await p.eval('perf')));
    if(!keys) {
      await hit(port('practice')); await hit('.cf-here');
      await ready('.cf-directory.cf-short[open]');
      assert.equal(await p.eval('document.querySelectorAll(".cf-index a").length'),5);
      await hit('.cf-directory .x');
      await wait('!document.querySelector(".cf-directory[open]")');
    }
    // Run the full directory by keyboard, then at the smallest touch sizes.
    // Check the exact sub-screen before using browser Back.
    for(const [id,hash] of routes) {
      if(width===390&&!['#/cup','#/rehearsal','#/arcade/lunch','#/nook/favor'].includes(hash)) continue;
      await hit('.cf-see-all'); await ready('.cf-directory[open] .cf-group');
      await hit('.cf-group a[href="'+hash+'"]');
      await ready('body[data-route="'+hash.split('/')[1]+'"] .screen-slot > .screen');
      const target={
        '#/nook/post':'.nk-copy-status','#/nook/catch':'.nk-catch','#/nook/favor':'.nk-wish',
        '#/kin/spar':'.fg-dialog[open] .fg-result','#/cup':'.mc-lobby','#/curling':'.ic-launch','#/passport':'.ps-stamp',
        '#/arcade/lunch':'.ac-start','#/arcade/mole':'.ac-start','#/rehearsal':'.rh-scroll',
      }[hash];
      if(target) await ready(target);
      if(hash.startsWith('#/lantern/')) await ready('.ln-stop[data-stop="'+hash.split('/')[2]+'"][aria-pressed=true]');
      await p.eval('history.back()');
      await ready(pressed(id));
      assert.equal(await p.eval('location.hash'),'#/ferry/'+id,hash);
    }
    console.log(width,'·',width===390?4:routes.length,'directory destinations and Back passed');
    if(keys) await p.key('ArrowLeft'); else await hit(port('practice'));
    await ready(pressed('practice'));
    const forge='a[href="#/rehearsal"]';
    if(!keys) await hit('.cf-here');
    await hit((keys?'.cf-secondary ':'.cf-directory ')+forge);
    await ready('.rehearsal [data-key=mole]');
    await hit('.rehearsal [data-key=mole]');
    const dig='.rehearsal[data-step=dig1] [data-key=dig]';
    await ready(dig); await snap('forge');
    await hit('.rail-more'); await hit('.more-ferry');
    await ready('.ferry-overlay[open] .cf-exit');
    await hit('.cf-see-all'); await ready('.cf-directory[open]');
    await p.key('Escape'); await wait('!document.querySelector(".cf-directory[open]")');
    assert.equal(await p.eval('location.hash'),'#/rehearsal');
    await hit('.cf-exit'); await ready(dig);
    assert.equal(await p.eval('document.querySelectorAll(".ferry").length'),0);
    await hit('.guest-ferry'); await ready('.ferry-overlay[open] .cf-exit');
    await p.key('Escape'); await ready(dig);
    await wait('!document.querySelector(".ferry")');
    // Replay the original fresh-guest challenge from the title.
    await p.eval('location.hash="#/"'); await ready('.gate-explore');
    await hit('.gate-explore'); await ready('.cf-world');
    if(keys) {
      await p.key('Home',{code:'Home',text:''});
      for(let i=0;i<3;i++) await p.key('ArrowRight');
    } else await hit(port('cup'));
    await ready(pressed('cup')); await hit('.cf-main'); await ready('.mc-lobby');
    await p.eval('history.back()'); await ready(pressed('cup'));
    await p.eval('location.hash="#/rush"');
    await ready('.rush-menu button'); await hit('.rush-menu button');
    await ready('.rush-hud:not([hidden])');
    await hit('.guest-ferry'); await ready('.ferry-overlay[open] .cf-exit');
    await wait('document.querySelector(".rush-menu h1")?.innerText==="PAUSED"');
    await hit('.cf-exit'); await ready('.rush-menu button');
    await snap('paused');
    assert.equal(await p.eval(q('.rush-menu h1')+'.innerText'),'PAUSED');
    assert.deepEqual(p.exceptions,[]);
    assert(!p.requests.some(r=>r.method==='POST'));
    console.log(width,'· both Explore entrances preserved Dig & Forge, Shard Rush paused, no POSTs or uncaught errors.');
    await p.close();
  }
} catch(error) {
  const page=[...browser.pages.values()].at(-1);
  if(page) console.error(await page.eval('[location.hash,document.activeElement?.className,document.querySelector(".screen-slot")?.innerText?.slice(0,185)]'),page.exceptions.slice(-2));
  throw error;
} finally { await browser.close(); }
process.exit(0);
