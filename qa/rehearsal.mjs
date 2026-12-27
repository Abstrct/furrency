// node qa/rehearsal.mjs [loopback URL]. Optional REHEARSAL_SHOTS directory.
// Disposable guest pages, no account and no external requests.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';

const base = new URL(process.argv[2] || 'http://127.0.0.1:5193/');
assert(base.protocol === 'http:' && ['127.0.0.1','localhost'].includes(base.hostname),'Loopback only');
const browser = await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
]});
try {
  for (const [width,height] of [[320,568],[568,320],[390,844],[1440,900]]) {
    const keys=width>1200, scale=width===390?2:1;
    const p=await browser.newPage({width,height,isolated:true});
    const viewport=(w,h)=>p.setViewport(w,h,{mobile:!keys,scale});
    await viewport(width,height);
    if (width===390) await p.send('Emulation.setCPUThrottlingRate',{rate:4});
    if (keys||width===320) await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
      window.WebSocket=class extends EventTarget {close(){}send(){}};
      const get=window.fetch;
      window.fetch=(input,options)=>{
        const req=new Request(input,options);
        if(new URL(req.url).origin!==location.origin||req.method!=='GET'||req.url.includes('/__relay/'))
          return Promise.reject(new Error('Offline rehearsal'));
        return get(req);
      };
      window.times=[];
      const settle=fn=>requestAnimationFrame(()=>requestAnimationFrame(fn));
      document.addEventListener('click',e=>{
        if(!e.target.closest('.rh-choices')) return;
        const now=performance.now(); settle(()=>times.push(Math.round(performance.now()-now)));
      },true);
    `});
    const wait=expr=>p.waitFor(expr,{timeout:10000,every:60});
    const settle=()=>p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
    const snapshot=()=>p.eval('JSON.stringify([localStorage,sessionStorage])');
    const key=k=>'.rehearsal [data-key="'+k+'"]';
    const q=sel=>'document.querySelector('+JSON.stringify(sel)+')';
    const shot=async name=>{
      if(process.env.REHEARSAL_SHOTS) await p.screenshot(join(process.env.REHEARSAL_SHOTS,width+'-'+name+'.png'));
    };
    async function ready() {
      await wait('!!document.querySelector(".rehearsal[data-step=wake] .rh-scene canvas")&&!document.querySelector("#boot,.wipe")');
      await p.eval('document.fonts.ready.then(()=>true)');
      await settle();
    }
    async function hit(k) {
      const target=q(key(k));
      if (keys) {
        const focused='document.activeElement==='+target;
        const dir=await p.eval(`
          const all=[...document.querySelectorAll('a,button:not(:disabled)')];
          return all.indexOf(document.activeElement)>all.indexOf(${target})?8:0;
        `);
        for (let i=0;i<36&&!await p.eval(focused);i++) await p.key('Tab',{modifiers:dir});
        assert(await p.eval(focused+'&& document.activeElement.matches(":focus-visible")'),'Focus missed '+k);
      }
      const [x,y,clear]=await p.eval(`
        const el=${target};
        if(el.closest('dialog')) el.scrollIntoView({block:'nearest',behavior:'instant'});
        const b=el.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
        return [x,y,!el.disabled&&el.contains(document.elementFromPoint(x,y))];
      `);
      assert(clear,'Covered button '+k);
      if (keys) await p.key('Enter');
      else {
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await sleep(24);
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }
      await settle();
    }
    async function check(step,stock,digs,forges) {
      const [state,counts,work,bad,day]=await p.eval(`
        const s=document.querySelector('.rh-scroll'),r=s.getBoundingClientRect();
        const issues=[...s.querySelectorAll('button,a,h1,h2,.rh-stock>div,.rh-copy p,.rh-track')].filter(el=>{
          const b=el.getBoundingClientRect();
          return b.left<r.left-1||b.right>r.right+1||b.bottom>r.bottom+1||
            el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2;
        }).map(el=>[el.innerText,el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
        if(s.scrollWidth>s.clientWidth+1||s.scrollHeight>s.clientHeight+1)issues.push(['scroll',s.scrollWidth-s.clientWidth,s.scrollHeight-s.clientHeight]);
        return [s.parentElement.dataset.step,[...s.querySelectorAll('.rh-stock b')].map(e=>e.textContent).join(''),
          [...s.querySelectorAll('[role=progressbar]')].map(e=>Number(e.getAttribute('aria-valuenow'))),issues,
          s.querySelector('.rh-day').textContent];
      `);
      assert.equal(state,step);assert.equal(counts,stock);assert.deepEqual(work,[digs,forges]);
      assert.equal(day,'Day '+Math.max(1,digs+forges));
      assert.deepEqual(bad,[],step+' clipped '+JSON.stringify(bad));
    }
    try {
      await p.goto(base+'#/rehearsal');
      await ready();
      const start=Math.round(await p.eval('performance.now()'));
      const before=await snapshot();
      await check('wake','100',0,0);
      assert.match(await p.eval(q('.rh-head')+'.textContent'),/Sample Den · No orders/i);
      // Count the illustrated scene's fills independently of shell activity.
      const redraws=await p.eval(`
        const ctx=document.querySelector('.rh-scene canvas').getContext('2d'), fill=ctx.fill;
        let count=0;
        ctx.fill=function(...args){count++;return fill.apply(this,args)};
        await new Promise(done=>setTimeout(done,500));
        ctx.fill=fill;return count;
      `);
      assert.equal(redraws,0,'idle scene repainted');
      assert.equal(await p.eval(q(key('back'))+'.hash'),'#/nook');
      await shot('wake');
      await hit('guide');await wait('!!document.querySelector(".rh-guide[open]")');
      assert.equal(await p.eval(q('.rh-guide')+'.scrollTop'),0);
      await hit('close');
      await hit('badger');await check('early','100',0,0);await shot('early');
      await hit('undo');await check('wake','100',0,0);
      for(let day=1;day<=3;day++){
        await hit(day===1?'mole':'dig');await check('dig'+day,'100',day,0);
      }
      await shot('earned');
      await hit('dug');await check('outing','010',3,0);await shot('choice');
      await hit('chase');await check('stolen','000',3,0);await shot('stolen');
      await hit('undo');await check('outing','010',3,0);
      await hit('guard');await check('guard','010',3,0);
      for(let day=1;day<=6;day++){
        await hit(day===1?'badger':'forge');await check('forge'+day,'010',3,day);
        if(day===3 && width===390) {
          await viewport(height,width);await settle();await check('forge3','010',3,3);await shot('rotated');
          await viewport(width,height);await settle();await check('forge3','010',3,3);
        }
      }
      await shot('credited');
      await hit('paid');await check('finale','001',3,6);
      await sleep(800);await shot('finale');
      assert.equal(await p.eval(q(key('den'))+'.hash'),'#/den');
      assert.equal(await p.eval(q(key('nook'))+'.hash'),'#/nook');
      await hit('jump');await check('outing','010',3,0);
      await hit('restart');await check('wake','100',0,0);
      await hit('jump');await hit('guard');await hit('badger');await hit('finish');
      await check('forge6','010',3,6);
      await hit('undo');await check('forge1','010',3,1);
      assert.equal(await snapshot(),before,'sample touched storage');
      const hits=await p.eval('times.slice()');
      await p.eval('location.hash="#/rehearsal/den"');await ready();
      assert.equal(await p.eval(q(key('back'))+'.hash'),'#/den');
      await check('wake','100',0,0);
      assert.deepEqual(p.exceptions,[]);
      assert(!p.requests.some(r=>r.method==='POST'));
      console.log(width+'×'+height,keys?'keyboard':'touch','· wake, payouts, outing, rewind, shortcuts and storage passed.',
        'Ready',start+'ms · actions',Math.min(...hits)+'–'+Math.max(...hits)+'ms');
    } catch(error) {
      await shot('error').catch(()=>{});
      console.error(width,error.message,p.exceptions.slice(0,1));process.exitCode=1;
      break;
    } finally { await p.close(); }
  }
} finally { await browser.close(); }
process.exit(process.exitCode??0);
