// node qa/curling.mjs [loopback URL] [width]. CURL_SHOTS saves local screenshots.
// Play the real Arcade entry and rink controls in disposable profiles.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';

const base=new URL(process.argv[2]||'http://127.0.0.1:5298/');
assert(base.protocol==='http:'&&['localhost','127.0.0.1'].includes(base.hostname));
const sizes=[[320,568],[568,320],[390,844],[768,1024],[1340,830]].filter(([w])=>!process.argv[3]||w===+process.argv[3]);
assert(sizes.length);
const dir=process.env.CURL_SHOTS;
if(dir)await mkdir(dir,{recursive:true});
const q=s=>'document.querySelector('+JSON.stringify(s)+')';
const browser=await launchChrome({gpu:true,extraArgs:['--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});

function install() {
  window.WebSocket=class extends EventTarget { close(){} send(){} };
  const read=window.fetch;
  window.fetch=async (u,o)=>{
    const r=new Request(u,o);
    if(new URL(r.url).origin!==location.origin||r.method!=='GET'||r.url.includes('/__relay/')) throw Error('Offline guest');
    return read(r);
  };
  // No downloads land on the desktop. Check the PNG itself before releasing it.
  const click=HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click=function() {
    if(!this.download)return click.call(this);
    window.printed=read(this.href).then(r=>r.blob()).then(async b=>{
      const im=await createImageBitmap(b);
      const result=[b.type,im.width,im.height,b.size]; im.close(); return result;
    });
  };
  window.measure={draws:0,aim:[],frames:[]};
  const pen=CanvasRenderingContext2D.prototype,set=pen.setTransform;
  pen.setTransform=function(...args) {
    if(this.canvas.className==='ic-ice') {
      const now=performance.now();
      measure.draws++;
      if(!measure.first)measure.first=now;
      if(measure.input){measure.aim.push(now-measure.input);measure.input=0;}
      if(this.canvas.closest('[data-state="moving"]'))measure.frames.push(now);
    }
    return set.apply(this,args);
  };
  document.addEventListener('click',e=>{
    if(e.target.closest('.ac-ice'))measure.entry=performance.now();
    if(e.target.closest('.ic-left,.ic-right,.ic-more,.ic-less,.ic-hint'))measure.input=performance.now();
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key.startsWith('Arrow')||e.key==='h')measure.input=performance.now();
  },true);
}

async function play(width,height) {
  const keys=width===1340,mobile=!keys,slow=width===390,scale=slow?2:1;
  const p=await browser.newPage({isolated:true,width,height});
  const viewport=(w,h)=>p.setViewport(w,h,{mobile,scale});
  const snap=async tag=>{if(dir)await p.screenshot(join(dir,width+'-'+tag+'.png'));};
  const wait=expr=>p.waitFor(expr,{timeout:14000,every:45});
  const ready=sel=>wait('!!'+q(sel)+' && !document.querySelector(".wipe,#boot")');
  const state=(index,shots,phase='ready')=>ready('.ice-game[data-index="'+index+'"][data-shots="'+shots+'"][data-state="'+phase+'"]');
  const settle=()=>p.eval('document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))');
  const scores=()=>p.eval(q('.ic-info b')+'.textContent');
  const aim=()=>p.eval('[...document.querySelectorAll(".ic-step output")].map(e=>Number(e.dataset.value))');
  const touch=(type,touchPoints=[])=>p.send('Input.dispatchTouchEvent',{type,touchPoints});
  async function point(s,dx=.5,dy=.5) {
    const hit=await p.eval('const e='+q(s)+';if(!e||e.disabled)return null;'+
      'const b=e.getBoundingClientRect(),x=b.left+b.width*'+dx+',y=b.top+b.height*'+dy+';'+
      'return b.width&&e.contains(document.elementFromPoint(x,y))?{x,y,id:1}:null;');
    assert(hit,'Unreachable '+s+' at '+width);
    return hit;
  }
  async function act(s) {
    if(keys) {
      const match='document.activeElement.matches('+JSON.stringify(s)+')';
      for(let n=0;n<65&&!(await p.eval(match));n++)await p.key('Tab');
      assert(await p.eval(match),'Cannot tab to '+s);await p.key('Enter');
    } else {
      if(s.includes('dialog')||s.startsWith('.ic-rink[')||s==='.ic-save')
        await p.eval(q(s)+'.scrollIntoView({block:"nearest",behavior:"instant"})');
      const a=await point(s);
      await touch('touchStart',[a]);await sleep(22);await touch('touchEnd');
    }
    await settle();
  }
  const slide=async()=>{if(keys)await p.key('s');else await act('.ic-launch');};
  const hint=async()=>{if(keys)await p.key('h');else await act('.ic-hint');};
  const undo=async()=>{if(keys)await p.key('u');else await act('.ic-undo');};
  const boardSize=()=>p.eval(q('.ic-ice')+'.clientWidth');
  async function fit() {
    const failures=await p.eval(`
      const box=document.querySelector('.ice-game').getBoundingClientRect();
      const errors=[];
      for(const e of document.querySelectorAll('.ic-page :is(a,button,.ic-ice,.ic-call,.ic-name,.ic-step output,.ic-end small)')) {
        const b=e.getBoundingClientRect(); if(!b.width)continue;
        const x=b.left+b.width/2,y=b.top+b.height/2;
        if(!e.contains(document.elementFromPoint(x,y))||b.left<box.left-2||b.right>box.right+2||
          b.top<box.top-2||b.bottom>box.bottom+2||e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2)
          errors.push([e.className||e.textContent,Math.round(x),Math.round(y),e.scrollWidth-e.clientWidth]);
      }
      return errors;
    `);
    assert.deepEqual(failures,[],'Layout at '+width+' '+JSON.stringify(failures));
  }
  async function survey(phase) {
    if(width!==320||!process.env.CURL_SIZES)return;
    const shapes=[[320,568],[568,320],[390,844],[768,1024],[1340,830],[480,320],[800,600],[1024,768],
      [375,667],[912,1368],[812,375],[920,450],[280,653],[360,740],[412,915],[800,740],
      [1140,620],[640,460],[1080,720],[1920,1080]];
    for(const [w,h] of shapes) {
      await p.setViewport(w,h,{mobile:w<900});
      // A desktop ↔ touch switch updates the visual and layout viewports separately.
      await wait('innerWidth==='+w+' && innerHeight==='+h+' && Math.abs(visualViewport.width-'+w+')<1');
      await settle();
      await wait(`
        const el=document.querySelector('.ic-ice'), before=el.getBoundingClientRect();
        await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
        const after=el.getBoundingClientRect();
        return before.width===after.width && before.top===after.top && Math.round(after.width)===el.width;
      `);
      try {
        await fit();
        const info=await p.eval(`
          const get=s=>document.querySelector(s).getBoundingClientRect(),ice=get('.ic-ice');
          const blocked=['.ic-head','.ic-team','.ic-pad'].filter(s=>{
            const b=get(s);
            return ice.left<b.right-1&&ice.right>b.left+1&&ice.top<b.bottom-1&&ice.bottom>b.top+1;
          });
          return [Math.round(ice.width),Math.round(ice.height),...blocked];
        `);
        assert(info[0]===info[1]&&info[0]>=135&&info.length===2,JSON.stringify(info));
      } catch(e) {
        await snap(w+'x'+h+'-'+phase);throw new Error(w+'x'+h+' '+phase+' '+e.message);
      }
    }
    await viewport(width,height);await settle();
    console.log(shapes.length,phase,'viewport checks passed');
  }
  try {
    await viewport(width,height);
    if(width===320)await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    if(slow)await p.send('Emulation.setCPUThrottlingRate',{rate:4});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:'('+install.toString()+')()'});
    await p.goto(base.href+'#/arcade');
    await ready('.ac-ice');await settle();
    assert(!p.requests.some(x=>/\/curling[-.]/.test(x.url)),'Rink eagerly loaded');
    await snap('arcade');await act('.ac-ice');await state(0,0);await settle();
    await snap('start');await fit();
    assert.equal(await scores(),'0/6');
    await survey('start');
    const normal=await boardSize();
    assert(await p.eval(q('.ic-ice')+'.width==='+normal+'*devicePixelRatio'));
    if(!keys) {
      await act('.ic-zoom');await fit();await settle();await snap('big');
      assert(await boardSize()>=normal-2,'Expand shrank the ice');
      assert(await p.eval(q('.ic-ice')+'.width==='+await boardSize()+'*devicePixelRatio'),'Stretched board');
      if(width!==320)await act('.ic-zoom');
      const a=await point('.ic-ice',.29,.21),b=await point('.ic-ice',.78,.24);
      await touch('touchStart',[a]);await settle();assert((await aim())[0]<0);
      await touch('touchMove',[b]);await settle();assert((await aim())[0]>0);
      if(slow) {
        const l=await point('.ic-launch');
        await touch('touchStart',[b,{...l,id:2}]);await touch('touchEnd',[b]);await touch('touchCancel');
        await viewport(height,width);await settle();await fit();
        await viewport(width,height);await settle();await state(0,0);
      } else await touch('touchEnd');
      await act('.ic-less');await act('.ic-right');await act('.ic-left');
      assert.equal((await aim())[1],2);await act('.ic-more');assert.equal((await aim())[1],3);
      await act('.ic-hint');
    } else {
      await p.key('ArrowLeft',{modifiers:8});await p.key('ArrowUp');
      assert.deepEqual(await aim(),[-5,4]);
      await p.key('ArrowRight',{modifiers:8});await p.key('ArrowDown');
    }
    assert.deepEqual(await aim(),[0,3]);
    if(width===568) {
      await act('.ic-mode');await act('.ic-dialog [data-players="2"]');
      await ready('.ice-game[data-mode="pass"]');
    }
    if(width===320) {
      await act('.ic-help');await ready('.ic-dialog[open]');await act('.ic-close');
      // A shot outside the constellation, then recover with Undo and try again.
      await touch('touchStart',[await point('.ic-ice',.96,.89)]);await touch('touchEnd');await settle();
      await act('.ic-less');await act('.ic-less');
      await slide();await state(0,1);
      assert.equal(await scores(),'0/6');await snap('miss');await undo();await state(0,0);await hint();
    }
    const ice=await boardSize();
    await p.eval('measure.frames=[]');
    await slide();
    if(slow) {
      await state(0,0,'moving');
      await viewport(height,width);await settle();await snap('rotated');
      await act('.rail-more');await state(0,0,'paused');
      await sleep(320);await p.key('Escape');await ready('.more-menu[hidden]');
      await viewport(width,height);await settle();await snap('paused');
      await state(0,0,'paused');await slide();
    }
    await state(0,1,width===568?'pass':'ready');await fit();await snap('next');
    assert.equal(await scores(),'4/6');
    assert(Math.abs(ice-await boardSize())<=3,'Board changed size after first slide');
    if(width===568) {
      await act('.ic-launch');await state(0,1);await sleep(240);
    }
    if(width===320) {
      await act('.ic-rinks');await act('.ic-rink[data-index="3"]');await act('.ic-dialog .ic-stay');
      await state(0,1);await act('.ic-reset');await act('.ic-close');
      await act('.ic-zoom');await p.eval('location.hash="#/ferry"');
      await ready('.cf-resume[href="#/curling"]');await snap('resume');
      await act('.cf-resume');await state(0,1);await survey('second');
    }
    if(keys) {
      // No assistance. Move to +24° at power two by keyboard.
      for(let i=0;i<5;i++)await p.key('ArrowRight',{modifiers:8});
      await p.key('ArrowLeft');await p.key('ArrowDown');
    } else await hint();
    assert.deepEqual(await aim(),[24,2]);
    await p.eval('measure.frames=[]');
    await slide();await state(0,2,'result');await settle();await fit();await snap('perfect');
    assert.equal(await scores(),'6/6');
    assert.equal(await p.eval('document.querySelectorAll(".ic-end .on").length'),3);
    const stats=await p.eval(`
      const a=measure.frames,delta=a.slice(1).map((t,i)=>t-a[i]);
      const pct=values=>values.length<3?null:Math.round(values.sort((a,b)=>a-b)[Math.floor(values.length*.95)]*10)/10;
      return {entryMs:Math.round(measure.first-measure.entry),aimToDrawMs:measure.aim.map(v=>Math.round(v*10)/10),
        frames:a.length,frameP95Ms:pct(delta),draws:measure.draws};
    `);
    await sleep(500);
    assert.equal(await p.eval('measure.draws'),stats.draws,'Idle animation');
    console.log(width+'×'+height,slow?'4× CPU · DPR 2':'',JSON.stringify(stats));
    await survey('result');
    if(width===320||keys||width===568) {
      await act('.ic-photo');await ready('.ic-dialog[open] canvas');await settle();await snap('souvenir');
      await act('.ic-save');
      await wait('!!window.printed');
      const [type,w,h,bytes]=await p.eval('window.printed');
      assert.deepEqual([type,w,h],['image/png',2400,1600]);
      assert(bytes>100000);console.log('Decoded',w+'×'+h,type,bytes,'bytes');
      await act('.ic-close');
    }
    if(width===320||keys) {
      await act('.ic-replay');await state(0,2,'moving');await state(0,2,'result');
      await undo();await state(0,1);await hint();await slide();await state(0,2,'result');
    }
    if(width===320) {
      for(let i=1;i<6;i++) {
        await slide();await state(i,0);await sleep(235);await fit();
        await hint();await slide();await state(i,1);await hint();await slide();await state(i,2,'result');
        await fit();await snap('perfect-'+i);
      }
      await act('.ic-rinks');await ready('.ic-dialog[open] .ic-list');await snap('medals');
      assert.equal(await p.eval(`document.querySelectorAll('.ic-rink[data-best="3"]').length`),6);
      await act('.ic-dialog .ic-track:last-child .ic-album');await ready('.ic-photo-holder canvas');
      assert((await p.eval(q('.ic-photo-holder canvas')+'.getAttribute("aria-label")')).includes('Crown of Ice'));
      await snap('album');await act('.ic-dialog .ic-album-back');
      await ready('.ic-list .ic-track');await act('.ic-close');
      // Spend the same straight shot four times to lose. A saved clear must survive.
      await slide();await state(0,0);await sleep(235);
      for(let n=1;n<=4;n++){await slide();await state(0,n,n===4?'result':'ready');}
      assert.equal(await p.eval('document.querySelectorAll(".ic-end .on").length'),0);
      assert(await p.eval(q('.ic-photo')+'.hidden'));
      await snap('loss');await undo();await state(0,3);await hint();await slide();await state(0,4,'result');
      assert.equal(await p.eval('document.querySelectorAll(".ic-end .on").length'),1);
      await act('.ic-rinks');await ready('.ic-rink[data-index="0"][data-best="3"]');await act('.ic-close');
    }
    await p.eval('window.previousIce=document.querySelector(".ic-ice")');
    await act('.ic-head a');await ready('.ac-ice');
    assert(await p.eval('!previousIce.isConnected && previousIce.width===0'));
    const count=await p.eval('measure.draws');await p.key('h');await sleep(220);
    assert.equal(await p.eval('measure.draws'),count);
    assert.deepEqual(p.exceptions,[]);
    console.log(width+'×'+height,'passed',keys?'keyboard':width===568?'pass and play':'touch',width===320?'all six rinks':'');
  } catch(e) {
    console.error(width,p.exceptions,await p.eval('document.body.innerText.slice(-470)'));await snap('error');throw e;
  } finally {await p.close();}
}
try {for(const size of sizes)await play(...size);}
finally {await browser.close();}
process.exit(0);
