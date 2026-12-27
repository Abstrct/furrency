// node --import tsx qa/masquerade.mjs [loopback URL] [width]
// Optional MASQUE_SHOTS directory, MASQUE_SIZES=1 for the viewport sweep,
// or MASQUE_ENCORE=1 for the alternate route and print recovery checks.
// Real input from the title, guest profiles only. No request can reach a relay.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { acts, score, reactions, dress } from '../src/game/masquerade.ts';
import { asSpecies, chiefName, choices, defaultChief, MAX_LOOKS, species } from '../src/game/chief.ts';

const base=new URL(process.argv[2]||'http://127.0.0.1:5298/');
assert(base.protocol==='http:' && ['localhost','127.0.0.1'].includes(base.hostname));
const sizes=[[320,568],[568,320],[390,844],[768,1024],[1280,780]].filter(([w])=>!process.argv[3]||w===Number(process.argv[3]));
assert(sizes.length);
const q=s=>'document.querySelector('+JSON.stringify(s)+')';
const pick=(row,col)=>'.mq-item[data-row="'+row+'"][data-pick="'+col+'"]';
const costumes=Array.from({length:81},(_,n)=>n.toString(3).padStart(4,'0').split('').map(Number));
const best=acts.map((_,i)=>costumes.filter(c=>score(i,c)===3));
const longest=[...species.keys()].sort((a,b)=>b.length-a.length)[0];
const ornate={...asSpecies(defaultChief,longest),name:'Snowdrop',pattern:'Petals',ears:'Tall',horns:'Antlers',
  wings:'Butterfly',tail:'Ringed',marking:'Sun',eyes:'Soda',rightEye:'Pool',pupil:'Spark',tailDye:'Violet'};
const key='furrency.chief.v1.guest';
const browser=await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
]});

function isolate() {
  window.WebSocket=class extends EventTarget{close(){}send(){}};
  const get=window.fetch;
  window.fetch=(source,options)=>{
    const request=new Request(source,options);
    if(new URL(request.url).origin!==location.origin||request.method!=='GET'||request.url.includes('/__relay/'))
      return Promise.reject(new Error('Offline theatre'));
    return get(request);
  };
  window.stats={choices:[],bows:[],prints:[],draws:0,sets:0};
  const fill=CanvasRenderingContext2D.prototype.fill;
  CanvasRenderingContext2D.prototype.fill=function(...args) {
    if(this.canvas.className==='mq-actor') stats.draws++;
    if(this.canvas.className==='mq-set') stats.sets++;
    return fill.apply(this,args);
  };
  document.addEventListener('click',e=>{
    const start=performance.now(),next=fn=>requestAnimationFrame(()=>requestAnimationFrame(()=>fn(Math.round(performance.now()-start))));
    if(e.target.closest('.ch-show')) requestAnimationFrame(function done(){
      if(!document.querySelector('.mq-actor')||!stats.draws) return requestAnimationFrame(done);
      next(t=>stats.open=t);
    });
    if(e.target.closest('.mq-item')) next(t=>stats.choices.push(t));
    if(e.target.closest('.mq-perform')) next(t=>stats.bows.push(t));
    if(e.target.closest('.mq-download')) window.start=start;
  },true);
  HTMLAnchorElement.prototype.click=async function() {
    if(!this.download||!this.href.startsWith('blob:')) throw Error('Unexpected link');
    const t=Math.round(performance.now()-window.start);
    const art=await createImageBitmap(await get(this.href).then(r=>r.blob()));
    stats.prints.push([this.download,art.width,art.height,t]); art.close();
  };
}

function check() {
  const issues=[];
  let smallest=1000;
  const box=document.querySelector('.masquerade').getBoundingClientRect();
  for(const e of document.querySelectorAll('.mq-board button,.mq-board a,.mq-rack,.mq-item,.mq-scene,.mq-head,.mq-result,.mq-side,.mq-caption,.mq-cast')) {
    const b=e.getBoundingClientRect(), action=e.matches('button,a');
    if(!b.width || b.x<box.left-1 || b.right>box.right+1 || b.y<box.top-1 || b.bottom>box.bottom+1 ||
      e.scrollWidth>e.clientWidth+2 || (!e.matches('.mq-head') && e.scrollHeight>e.clientHeight+2) ||
      (action && (!e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))||b.height<23.9||b.width<23.9))) {
      issues.push([e.className,e.textContent.slice(0,27),Math.round(b.width),Math.round(b.height),e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight]);
    }
    if(action) smallest=Math.min(smallest,b.height,b.width);
  }
  return {issues,smallest};
}
async function run(width,height) {
  const p=await browser.newPage({width,height,isolated:true});
  const keyboard=width>1024, calm=keyboard||width===320, slow=width===390;
  const viewport=(w,h)=>p.setViewport(w,h,{mobile:!keyboard,scale:slow?2:1});
  const wait=expr=>p.waitFor(expr,{timeout:12000,every:40});
  const settle=()=>p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
  const screen=async sel=>{await wait('!!'+q(sel)+'&&!document.querySelector("#boot,.wipe")');await p.eval('document.fonts.ready.then(()=>true)');await settle();};
  const shot=async label=>{if(process.env.MASQUE_SHOTS)await p.screenshot(join(process.env.MASQUE_SHOTS,width+'-'+label+'.png'));};
  const saved=suffix=>p.eval('JSON.parse(localStorage.getItem("'+key+suffix+'"))');
  const current=()=>p.eval('[...document.querySelectorAll(".mq-item[aria-pressed=true]")].map(b=>+b.dataset.pick)');
  let minimum=1000;
  const layout=async ()=>{
    // A bow briefly stretches the actor beyond the masked edge, never the controls.
    await p.eval('Promise.allSettled(document.querySelector(".masquerade").getAnimations({subtree:true}).map(a=>a.finished)).then(()=>true)');
    const {issues,smallest}=await p.eval('('+check.toString()+')()');
    minimum=Math.min(smallest,minimum);
    assert.deepEqual(issues,[]);
  };
  async function focus(sel) {
    const target=q(sel);
    const group=sel.startsWith('.mq-item')||sel.startsWith('[data-part');
    const test=group?'document.activeElement.parentElement==='+target+'.parentElement':'document.activeElement==='+target;
    const mod=await p.eval('document.activeElement.compareDocumentPosition('+target+') & Node.DOCUMENT_POSITION_PRECEDING ? 8 : 0');
    for(let i=0;i<35&&!await p.eval(test);i++) await p.key('Tab',{modifiers:mod});
    if(group) for(let i=0;i<3&&!await p.eval('document.activeElement==='+target);i++) await p.key('ArrowRight');
    assert(await p.eval('document.activeElement==='+target+'&&document.activeElement.matches(":focus-visible")'),'Could not focus '+sel);
  }
  async function hit(sel) {
    await wait('!!'+q(sel));
    if(keyboard) await focus(sel);
    const [x,y,ok]=await p.eval('const e='+q(sel)+';'+
      'if(e.closest("dialog,.ch-edit")&&!'+keyboard+')e.scrollIntoView({block:"nearest",behavior:"instant"});'+
      'const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;'+
      'return [x,y,!e.disabled&&b.width>1&&b.height>1&&e.contains(document.elementFromPoint(x,y))]');
    assert(ok,'Cannot reach '+sel+' at '+x+','+y);
    if(keyboard) await p.key('Enter');
    else {
      await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
      await sleep(27);
      await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }
    await settle();
  }
  async function close() {
    if(keyboard) await p.key('Escape'); else await hit('.mq-close');
    await wait('!'+q('.mq-dialog[open]'));
  }
  async function dressUp(act,goal) {
    const before=await current();
    for(const [row,col] of goal.entries()) if(before[row]!==col) {
      await hit(pick(row,col)); before[row]=col;
      assert.deepEqual(await current(),before);
      assert.deepEqual(await p.eval('[...document.querySelectorAll(".mq-wish")].map(b=>b.dataset.likes==="true")'),reactions(act,before));
      if(calm) assert.equal(await p.eval(q('.masquerade')+'.getAnimations({subtree:true}).length'),0);
    }
    await layout();
  }
  async function print(label,count) {
    await screen('.mq-dialog[open] button.mq-download:not(:disabled)');
    await shot(label);
    await hit('button.mq-download');
    await wait('stats.prints.length==='+count);
    assert.deepEqual(await p.eval('stats.prints.at(-1).slice(1,3)'),[1800,1200]);
    await close();
  }
  async function encore() {
    const short={...asSpecies(defaultChief,'Fox'),name:'Pip'};
    await p.eval('localStorage.setItem("'+key+'",'+JSON.stringify(JSON.stringify(short))+')');
    const slots=choices.name.slice(0,MAX_LOOKS).map(name=>({...defaultChief,name}));
    await p.eval('localStorage.setItem("'+key+'.looks",'+JSON.stringify(JSON.stringify(slots))+')');
    await hit('.gate-explore'); await screen('.cf-see-all');
    await hit('.cf-see-all');await screen('.cf-directory[open]');
    await hit('.cf-directory [href="#/masquerade"]');await screen('.mq-item');
    assert.equal(await p.eval(q('.mq-name')+'.textContent'),chiefName(short));
    for(let i=0;i<acts.length;i++) {
      await screen('.masquerade[data-act="'+i+'"] .mq-item');
      if(!i) {
        // Follow the hint a newcomer sees. Stop at the first passing outfit.
        for(let j=0;j<4&&score(0,await current())<2;j++) {
          await hit('.mq-help');await screen('.mq-tip');
          const text=await p.eval(q('.mq-tip')+'.textContent');
          const pos=acts[i].rack.flat().findIndex(s=>text.startsWith('Try '+s+'.'));
          assert(pos>=0,text);await close();await hit(pick(Math.floor(pos/3),pos%3));
        }
      } else await dressUp(i,costumes.find(c=>score(i,c)===2));
      await hit('.mq-perform');await screen('.mq-result[data-stars="2"]');await layout();
      if(i===0) {
        await hit('.mq-keep');
        assert.match(await p.eval(q('.mq-content')+'.textContent'),/full/);
        assert.equal(await p.eval('!!'+q('.mq-save')),false);
        await close();
        assert.deepEqual(await saved('.looks'),slots);
        // Close a proof before the browser returns the encoded image.
        await p.eval(`
          window.makeBitmap=window.createImageBitmap;
          window.createImageBitmap=undefined;
          window.encode=HTMLCanvasElement.prototype.toBlob;
          HTMLCanvasElement.prototype.toBlob=function(done){window.resume=()=>encode.call(this,done)};
        `);
        await hit('.mq-poster');await screen('.mq-download:enabled');await hit('.mq-download');
        await wait('!!window.resume');await close();
        await p.eval('resume(); HTMLCanvasElement.prototype.toBlob=done=>done(null);');
        await hit('.mq-poster');await screen('.mq-download:enabled');await hit('.mq-download');
        await wait(q('.mq-proof')+'.textContent.includes("Couldn’t print")');
        await sleep(200);assert.equal(await p.eval('stats.prints.length'),0);
        await p.eval('HTMLCanvasElement.prototype.toBlob=encode; window.createImageBitmap=makeBitmap;');
        await print('recovered',1);
      }
      await hit('.mq-next');
    }
    await print('cast',2);
    await hit('.mq-acts');
    assert.match(await p.eval(q('.mq-dialog')+'.textContent'),/12\/18 stars/);
    await hit('.mq-album');await screen('.mq-download:enabled');await close();
    assert.deepEqual(await saved('.looks'),slots);
    assert.deepEqual(p.exceptions,[]);
    assert(!p.requests.some(r=>r.method==='POST'||r.url.includes('/__relay/')));
    console.log(width,'· Explore entry, player-facing hints, full Looks, cancelled, failed and retried print, regular album and encore passed');
  }
  async function survey() {
    const views=[[320,480],[320,568],[360,640],[375,812],[390,844],[428,926],[480,320],[512,291],[568,320],
      [640,360],[667,375],[720,540],[768,1024],[844,390],[900,550],[1024,768],[1112,858],[1280,720],[1366,768],[1920,1080]];
    let errors=0;
    for(const [w,h] of views) {
      await viewport(w,h);await settle();await settle();
      for(const mode of ['edit','result']) {
        if(mode==='result') {await p.eval(q('.mq-perform')+'.click()');await settle();}
        const {issues,smallest}=await p.eval('('+check.toString()+')()');
        minimum=Math.min(smallest,minimum);
        if(issues.length){errors++;console.log(w,h,mode,JSON.stringify(issues));await shot('issue-'+w+'-'+h+'-'+mode);}
        if(mode==='result') {await p.eval(q('.mq-retry')+'.click()');await settle();}
      }
    }
    assert.equal(errors,0);
    console.log('Checked rack and curtain call at',views.length,'sizes, minimum control',minimum.toFixed(1),'CSS px.');
  }
  try {
    await viewport(width,height);
    if(slow) await p.send('Emulation.setCPUThrottlingRate',{rate:4});
    if(calm) await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:'('+isolate.toString()+')()'});
    await p.goto(base.href+'#/');
    await screen('.gate-links a[href="#/chief"]');
    if(process.env.MASQUE_ENCORE) {await encore();return;}
    const sweep=!!process.env.MASQUE_SIZES;
    if(sweep || width===568 || width===768) await p.eval('localStorage.setItem("'+key+'",'+JSON.stringify(JSON.stringify(ornate))+')');
    await hit('.gate-links a[href="#/chief"]'); await screen('.ch-show');
    if(!sweep && width!==568 && width!==768) await hit('[data-part=species][value=Fox]');
    await hit('[title="Save look"]');
    const worn=await saved(''), slots=await saved('.looks');
    assert.equal(slots.length,1);
    await shot('wardrobe');
    assert(!p.requests.some(r=>/\/(src\/(screens|art)|assets)\/masquerade[.-]/.test(r.url)),'Theatre loaded too early');
    await hit('.ch-show'); await screen('.mq-actor'); await wait('stats.open>0');
    assert.equal(await p.eval(q('.mq-name')+'.textContent'),chiefName(worn));
    await shot('backstage');await layout();
    if(sweep) {
      await hit('.mq-acts');await hit('[data-act-id="3"]');await screen('.mq-item');
      await dressUp(3,best[3][0]);
      await survey();return;
    }
    await hit('.mq-help'); await screen('.mq-tip');await shot('hint');await close();
    await hit('.mq-wish');await screen('.mq-speaker');await close();
    await hit('.mq-perform');await screen('.mq-result[data-stars="0"]');await layout();await shot('flop');
    await hit('.mq-retry');await screen('.mq-perform');
    const paints=await p.eval('stats.sets');
    await hit(pick(0,1)); await hit(pick(3,1));
    assert.equal(await p.eval('stats.sets'),paints,'A costume change repainted scenery');
    await hit('.mq-perform');await screen('.mq-result[data-stars="2"]');await hit('.mq-retry');
    for(const [act,solutions] of best.entries()) {
      await screen('.masquerade[data-act="'+act+'"] .mq-item');
      await layout();
      const solution=solutions[width===568?1:0];
      await dressUp(act,solution);
      if(slow&&act===1) {
        await viewport(height,width); await settle();await settle();await layout();
        assert.deepEqual(await current(),solution);
      }
      if(act===0 || act===3 || act===4)await shot('rack-'+act);
      await hit('.mq-perform');await screen('.mq-result[data-stars="3"]');await layout();
      if(slow&&act===1) {
        await viewport(width,height);await settle();await settle();await layout();
        assert(await p.eval('!!'+q('.mq-result[data-stars="3"]')));
      }
      if(act===0) {
        assert.deepEqual(await saved('.looks'),slots);
        await hit('.mq-keep');await hit('.mq-cancel');
        assert.deepEqual(await saved('.looks'),slots);
        await hit('.mq-keep');await hit('.mq-save');await close();
        const expected=[...slots,dress(worn,act,solution)];
        assert.deepEqual(await saved('.looks'),expected);
        await hit('.mq-keep');assert.equal(await p.eval('!!'+q('.mq-save')),false);await close();
        assert.deepEqual(await saved('.looks'),expected);
      }
      if(act===5) {
        await sleep(530);await shot('finale');
        assert(await p.eval(q('.mq-result')+'.textContent.includes("18/18")'));
        await hit('.mq-poster');await print('poster',1);
      }
      await hit('.mq-next');
    }
    await print('album',2);
    assert.deepEqual(await saved(''),worn);
    await hit('.mq-acts');await screen('.mq-album');
    assert.equal(await p.eval('document.querySelectorAll(\'.mq-ticket[data-best="3"]\').length'),6);
    await shot('season');await hit('[data-act-id="0"]');await screen('.mq-perform');
    assert.deepEqual(await current(),best[0][width===568?1:0]);
    await dressUp(0,[0,0,0,0]);await hit('.mq-perform');await screen('.mq-result[data-stars="0"]');
    assert(await p.eval(q('.mq-result')+'.textContent.includes("18/18")'));
    await hit('.mq-retry');await hit(pick(1,2));await settle();
    const idle=await p.eval('stats.draws');await sleep(620);
    assert.equal(await p.eval('stats.draws'),idle);
    const log=await p.eval('stats');
    await hit('.mq-back');await screen('.ch-portrait');
    assert.equal(await p.eval('stats.draws'),idle);
    assert.deepEqual(await saved(''),worn);
    assert.deepEqual(p.exceptions,[]);
    assert(!p.requests.some(r=>r.method==='POST'||r.url.includes('/__relay/')));
    await p.reload();await screen('.ch-show');await hit('.ch-show');await screen('.mq-item');
    assert.deepEqual(await current(),[0,2,0,0]);
    await hit('.mq-acts');await screen('.mq-album');await close();
    assert.deepEqual(p.exceptions,[]);
    console.log(width+'×'+height,keyboard?'keyboard':'touch',slow?'4× CPU':'',calm?'reduced':'motion',
      '· six shows, retry, two PNGs, saved Look, replay, reload, idle and exit passed. Minimum',minimum.toFixed(1),'px. Two-frame timings (ms)',JSON.stringify(log));
  } catch(error) {
    await shot('error').catch(()=>{});
    console.error(width,await p.eval('[location.hash,document.activeElement.outerHTML.slice(0,120)]').catch(()=>null),p.exceptions.slice(-1));
    throw error;
  } finally { await p.close(); }
}
try {for(const size of sizes) await run(...size);}
finally {await browser.close();}
process.exit(0);
