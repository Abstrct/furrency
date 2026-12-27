// node qa/colors.mjs [loopback URL] [width]. Optional COLOR_SHOTS directory.
// No real Paw. Every wardrobe and download lives in a disposable context.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';

const base=new URL(process.argv[2]||'http://127.0.0.1:5193/');
assert(base.protocol==='http:' && ['localhost','127.0.0.1'].includes(base.hostname));
const sizes=[[320,568],[568,320],[390,844],[1280,780]].filter(([w])=>!process.argv[3]||+process.argv[3]===w);
assert(sizes.length);
const q=s=>'document.querySelector('+JSON.stringify(s)+')';
const pick=(part,value)=>'[data-part="'+part+'"][value="'+value+'"]';
const tab=label=>'.ch-tabs [title="'+label+'"]';
const color=part=>'[data-color="'+part+'"]';
const store='furrency.chief.v1.guest';
const browser=await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
]});

function isolate() {
  window.WebSocket=class extends EventTarget{close(){}send(){}};
  const get=window.fetch;
  window.fetch=(source,options)=>{
    const request=new Request(source,options);
    if(new URL(request.url).origin!==location.origin||request.method!=='GET'||request.url.includes('/__relay/'))
      return Promise.reject(new Error('Offline wardrobe'));
    return get(request);
  };
  window.stats={choices:[],prints:[],draws:0};
  const next=fn=>requestAnimationFrame(()=>requestAnimationFrame(fn));
  const fill=CanvasRenderingContext2D.prototype.fill;
  CanvasRenderingContext2D.prototype.fill=function(...args) {
    if(this.canvas.matches?.('.ch-portrait')) stats.draws++;
    return fill.apply(this,args);
  };
  document.addEventListener('click',e=>{
    const start=performance.now();
    if(e.target.closest('a[href="#/chief"]')) requestAnimationFrame(function done(){
      if(!document.querySelector('.ch-portrait')) return requestAnimationFrame(done);
      next(()=>stats.open=Math.round(performance.now()-start));
    });
    if(e.target.closest('.ch-swatch,[data-part=pattern],[data-part=pupil]'))
      next(()=>stats.choices.push(Math.round(performance.now()-start)));
    if(e.target.closest('.ch-print')) window.start=start;
  },true);
  HTMLAnchorElement.prototype.click=async function() {
    if(!this.download) throw Error('Unexpected outbound link');
    const time=Math.round(performance.now()-window.start);
    const image=await createImageBitmap(await get(this.href).then(r=>r.blob()));
    stats.prints.push([this.download,image.width,image.height,time]); image.close();
  };
}

async function play(width,height) {
  const p=await browser.newPage({width,height,isolated:true});
  const keys=width>=1000,calm=keys||width===320;
  const viewport=(w,h)=>p.setViewport(w,h,{mobile:!keys,scale:width===390?2:1});
  const wait=expr=>p.waitFor(expr,{timeout:9000,every:45});
  const settle=()=>p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
  const saved=(suffix='')=>p.eval('JSON.parse(localStorage.getItem("'+store+suffix+'"))');
  const shot=async name=>{if(process.env.COLOR_SHOTS)await p.screenshot(join(process.env.COLOR_SHOTS,width+'-'+name+'.png'));};
  const ready=async sel=>{
    await wait('!!'+q(sel)+'&&!document.querySelector("#boot,.wipe")');
    await p.eval('document.fonts.ready.then(()=>true)'); await settle();
  };
  let tabs=0;
  async function focus(sel) {
    // Grids have one tab stop. Arrow to the item rather than moving focus in script.
    const plan=await p.eval(`
      const el=${q(sel)},parent=el.parentElement;
      const tiles=parent.matches('.ch-grid,.ch-swatches')?[...parent.querySelectorAll(':scope > button')]:[];
      const entry=tiles.find(e=>e.tabIndex===0)||el;
      const all=[...document.querySelectorAll('button,input,a,select,[tabindex]')];
      return [tiles.indexOf(el)-tiles.indexOf(entry),all.indexOf(document.activeElement)>all.indexOf(entry)?8:0];
    `);
    const at=q(sel)+'.parentElement';
    const stop=plan[0]?'document.activeElement.parentElement==='+at:'document.activeElement==='+q(sel);
    for(let i=0;i<32&&!await p.eval(stop);i++) {await p.key('Tab',{modifiers:plan[1]});tabs++;}
    const delta=await p.eval('const el='+q(sel)+';const group=[...el.parentElement.children];return group.indexOf(el)-group.indexOf(document.activeElement)');
    if(plan[0])for(let i=0;i<Math.abs(delta);i++)await p.key(delta<0?'ArrowLeft':'ArrowRight');
    assert(await p.eval('document.activeElement==='+q(sel)+' && document.activeElement.matches(":focus-visible")'),'Focus missed '+sel);
  }
  async function hit(sel) {
    await wait('!!'+q(sel));
    if(keys) await focus(sel);
    const [x,y,visible]=await p.eval(`
      const e=${q(sel)};
      if(e.closest('.ch-edit,.ch-press,.ch-lock-grid')&&!${keys})e.scrollIntoView({block:'nearest',behavior:'instant'});
      const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
      return [x,y,!e.disabled&&b.width>1&&b.height>1&&e.contains(document.elementFromPoint(x,y))];
    `);
    assert(visible,'Clipped or disabled '+sel+' at '+x+','+y);
    if(keys) await p.key('Enter');
    else {
      await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});await sleep(24);
      await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }
    await settle();
  }
  async function layout() {
    const issues=await p.eval(`
      const bad=[];
      for(const e of document.querySelectorAll('.ch-left,.ch-stage,.ch-edit,.ch-tabs,.ch-colors,.ch-grid,.ch-shop,.ch-press,.ch-export[open],.ch-swatch,.ch-side,.ch-button,.ch-colors button,.ch-sides button,.ch-filter,.ch-caption,.ch-choice span')) {
        const b=e.getBoundingClientRect();
        if(!b.width) continue;
        if(e.scrollWidth>e.clientWidth+2||(!e.matches('.ch-edit,.ch-press,.ch-export')&&e.scrollHeight>e.clientHeight+2))
          bad.push([e.className,e.textContent.slice(0,32),e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]);
      }
      return bad;
    `);
    assert.deepEqual(issues,[]);
  }
  try {
    await viewport(width,height);
    if(width===390) await p.send('Emulation.setCPUThrottlingRate',{rate:4});
    if(calm) await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:'('+isolate.toString()+')()'});
    await p.goto(base.href+'#/');
    const start='.gate-links a[href="#/chief"]';
    await ready(start); await hit(start);
    await ready('.ch-portrait'); await wait('stats.open>0');
    await shot('start'); await layout();
    if (process.env.COLOR_SIZES) {
      const views=[[320,480],[320,568],[360,640],[375,812],[390,844],[428,926],[480,320],[512,291],[568,320],
        [640,360],[667,375],[768,540],[768,1024],[844,390],[900,550],[1024,768],[1112,858],[1280,720],[1366,768],[1920,1080]];
      let errors=0;
      const inspect=async mode=>{
        for(const [w,h] of views) {
          await viewport(w,h); await settle(); await settle();
          const issues=await p.eval(`
            const issues=[];
            const open=document.querySelector('.ch-export[open]');
            const sel=open?'.ch-shop header,.ch-paper,.ch-print,.ch-mode button,.ch-stock button,.ch-shop .x':
              '.ch-left,.ch-right,.ch-toolbar button,.ch-sky button,.ch-portrait,.ch-tabs button,.ch-colors button,.ch-edit,.ch-head,.ch-filter,.ch-caption,.ch-sides button';
            for(const el of document.querySelectorAll(sel)){
              const b=el.getBoundingClientRect();
              if(!b.width) continue;
              const x=b.x+b.width/2,y=b.y+b.height/2;
              if(b.x<-1||b.y<-1||b.bottom>innerHeight+1||b.right>innerWidth+1||el.scrollWidth>el.clientWidth+2||
              (el.matches('button')&&!el.contains(document.elementFromPoint(x,y)))||
              (el.matches('.ch-portrait')&&b.height<75)||(el.matches('.ch-edit')&&b.height<75)) {
                issues.push([el.className||el.title,el.scrollWidth-el.clientWidth,Math.round(b.width),Math.round(b.height)]);
              }
            }
            return issues;
          `);
          if(issues.length){errors++;console.log(w,h,mode,JSON.stringify(issues));await shot('issue-'+w+'-'+h+'-'+mode);}
        }
      };
      await inspect('species');await tapDirect(tab('Colors'));await tapDirect(color('Eyes'));await inspect('eyes');
      await tapDirect('[title=Export]');await ready('.ch-print:not(:disabled)');await inspect('print');
      async function tapDirect(s){await p.eval(q(s)+'.click()');}
      assert.equal(errors,0,'Clipping or hidden controls in survey');
      console.log('Checked species, eye colors and print shop at',views.length,'sizes');
      return;
    }
    await hit(pick('species','Fox'));
    if(keys) await p.key(']',{code:'BracketRight'});else await hit(tab('Colors'));
    await shot('fur');
    await hit(pick('coat','Cocoa')); await hit(color('Eyes')); await shot('eyes');
    await hit(pick('eyes','Mango'));
    if(keys) await p.key('s');else await hit('[title="Save look"]');
    const first=await saved();
    if(keys) await p.key('[',{code:'BracketLeft'});else await hit(tab('Species'));
    await hit(pick('species','Axolotl'));
    if(keys) await p.key('[',{code:'BracketLeft'});else await hit(tab('Looks'));
    await hit('[data-slot="0"]');
    assert.deepEqual(await saved(),first); assert.deepEqual(await saved('.looks'),[first]);
    console.log(width,'· Cocoa Fox saved and restored',keys?tabs+' Tabs':'by touch');
    await hit('.ch-compare'); await hit('.ch-pin');
    await hit(tab('Colors')); await hit(color('Eyes'));
    await hit('[data-side=rightEye]'); await hit(pick('rightEye','Pool'));
    await hit(pick('pupil','Spark')); await shot('split');
    await layout();
    await hit('.ch-match'); assert.equal((await saved()).rightEye,'Match');
    await hit('[title=Undo]'); assert.equal((await saved()).rightEye,'Pool');
    await hit(color('Marks')); await hit(pick('pattern','Comet'));
    await hit(pick('marking','Soda')); await shot('mark'); await layout();
    await hit(color('Tail')); await hit(pick('tailDye','Violet')); await shot('tail');
    const custom=await saved();
    assert.deepEqual([custom.coat,custom.pattern,custom.marking,custom.eyes,custom.rightEye,custom.pupil,custom.tailDye],
      ['Cocoa','Comet','Soda','Mango','Pool','Spark','Violet']);
    if(!keys) {
      await viewport(height,width); await settle(); await settle(); await layout(); await shot('rotated');
      await viewport(width,height); await settle();
    }
    await hit(color('Fur')); await hit('.ch-restore');
    assert.equal((await saved()).coat,'Ember');
    await hit('[title=Undo]'); assert.deepEqual(await saved(),custom);
    await hit('[title=Redo]'); assert.equal((await saved()).marking,'Natural');
    await hit('[title=Undo]'); await hit('.ch-compare'); await shot('compare');
    await layout();
    await hit('.ch-wear'); assert.deepEqual(await saved(),first);
    await hit('[title=Undo]'); assert.deepEqual(await saved(),custom);
    assert.deepEqual(await saved('.looks'),[first]);
    await hit('.ch-locks'); await ready('.ch-lock-grid');
    assert.equal(await p.eval('document.querySelectorAll(".ch-lock-grid button").length'),19);
    await hit('.ch-lock-row button:first-child');
    await hit('.ch-lock-grid button:first-child');
    await hit('.ch-lock-row .ch-random');
    assert.equal((await saved()).rightEye,'Pool');
    await hit('[title=Undo]'); assert.deepEqual(await saved(),custom);
    assert(!p.requests.some(r=>r.url.includes('chief-sheet')));
    const print='.ch-print:not(:disabled)';
    await hit('[title=Export]'); await ready(print); await shot('day');
    await hit('[data-style=Midnight]'); await ready(print); await shot('night');
    await layout();
    if(width===390) {
      await viewport(844,390); await settle(); await layout(); await shot('print-landscape');
      await viewport(width,height); await settle(); await layout();
      assert.equal(await p.eval(q('[data-style=Midnight]')+'.ariaPressed'),'true');
    }
    await hit('.ch-proof'); await ready('.ch-shop.large'); await shot('zoom');
    await p.key('Escape'); await wait('!document.querySelector(".ch-shop.large")');
    assert(await p.eval(q('.ch-export')+'.open'));
    const atRest=await p.eval('stats.draws'); await sleep(550);
    assert.equal(await p.eval('stats.draws'),atRest,'Hidden portrait kept drawing');
    for(const [index,key] of ['sheet','avatar','card'].entries()) {
      if(index) await hit('[data-format='+key+']');
      await ready(print); await hit(print); await wait('stats.prints.length==='+String(index+1));
      if(!index) await shot('saved');
      assert(await p.eval('!!document.querySelector(".ch-proof img:not([hidden])")'));
    }
    const metrics=await p.eval('stats');
    assert.deepEqual(metrics.prints.map(([,w,h])=>[w,h]),[[1920,2400],[1024,1024],[900,1080]]);
    console.log(width,'· ms to two frames after first portrait and choices, then PNG encoding',JSON.stringify(metrics));
    await p.key('Escape'); await wait('!document.querySelector(".ch-export[open]")');
    await p.reload(); await ready('.ch-portrait');
    assert.deepEqual(await saved(),custom);
    if(calm) {
      const n=await p.eval('stats.draws'); await sleep(500); assert.equal(await p.eval('stats.draws'),n);
    }
    assert.deepEqual(p.exceptions,[]);
    assert(!p.requests.some(r=>r.method==='POST'));
    console.log(width,'· comparison, matching, locks, reset, undo, redo, previews, downloads and reload passed');
  } catch(e) {
    await shot('error').catch(()=>{});
    console.error(width,await p.eval('[location.hash,document.activeElement.outerHTML.slice(0,170)]').catch(()=>null),p.exceptions.slice(-1));
    throw e;
  } finally {await p.close();}
}
try { for(const pair of sizes) await play(...pair); } finally {await browser.close();}
process.exit(0);
