// node qa/taps.mjs [loopback Vite URL] [CPU slowdown]
// Muted headless profiles. Load only the real effects controls and their
// dependencies. No app startup, background loop or system audio changes.
import assert from 'node:assert/strict';
import { launchChrome, sleep } from './lib/cdp.mjs';

const base = new URL(process.argv[2] || 'http://127.0.0.1:5193/');
const slowdown=Number(process.argv[3]||1);
assert(Number.isFinite(slowdown) && slowdown>=1 && slowdown<=6);
assert(base.protocol==='http:' && ['localhost','127.0.0.1'].includes(base.hostname));
assert(!base.username && !base.password && !base.search && !base.hash);
const cues=['coin','pop','bell','thud','howl','forge','pow','zap','dig'];
const browser = await launchChrome({gpu:true,extraArgs:['--mute-audio',
  '--autoplay-policy=document-user-activation-required','--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});

async function fixture(cues) {
  const clips=[], contexts=[], tones=[];
  const t=window.trial={plays:[],pauses:[],attempts:0,errors:[],mode:'',effects:false,clicks:[]};
  t.fx=[];t.renders=0;t.peak=0;t.long=[];
  new PerformanceObserver(list=>{
    for(const {startTime,duration} of list.getEntries()) t.long.push({startTime,duration});
  }).observe({type:'longtask'});
  const render=OfflineAudioContext.prototype.startRendering;
  OfflineAudioContext.prototype.startRendering=function() {
    t.renders++;
    const ready=render.call(this);
    if(!t.hold) return ready;
    // Keep one real render awaiting delivery until the user has muted.
    const gate=new Promise(resolve=>{t.release=resolve;});
    return Promise.all([ready,gate]).then(([data])=>{t.delivered=true;return data;});
  };
  addEventListener('unhandledrejection',event=>t.errors.push(String(event.reason)));
  const Native=window.Audio;
  window.Audio=function(...args) {
    const node=new Native(...args);
    const id=clips.push(node)-1;
    const play=node.play.bind(node), pause=node.pause.bind(node);
    node.play=()=>{
      const entry={id,at:performance.now(),active:navigator.userActivation.hasBeenActive,state:'pending'};
      t.plays.push(entry);
      if(t.mode==='fail') {entry.state='throw';throw Error('Fixture missing output');}
      if(t.mode==='stall') {entry.state='played';return Promise.resolve();}
      const pending=t.mode==='deny'?Promise.reject(new DOMException('Fixture denied','NotAllowedError')):play();
      t.peak=Math.max(t.peak,clips.filter(c=>!c.paused && !c.ended).length);
      return pending.then(()=>{entry.state='played';},e=>{entry.state=e.name;throw e;});
    };
    node.onplaying=()=>{if(audio.muted && !node.paused)t.errors.push('Late click after mute');};
    node.pause=()=>{t.pauses.push({id,at:performance.now()});pause();};
    return node;
  };
  // Record even an attempted cold open, including caught constructor errors.
  // For the explicit unmute exercise a real graph with a silent sink.
  window.AudioContext=class extends AudioContext {
    constructor() {
      t.attempts++;
      if(!t.effects) throw Error('Incidental click opened Web Audio');
      super({sampleRate:48000,sinkId:{type:'none'}});
      contexts.push(this);
    }
    createOscillator() { const tone=super.createOscillator(); tones.push(tone); return tone; }
    createBufferSource() { t.buffers=(t.buffers||0)+1; return super.createBufferSource(); }
  };
  const url=path=>new URL('src/'+path+'.ts',location.href).href;
  const {soundControls}=await import(url('ui/audio-controls'));
  // Use the exact same Vite module instance, including any version query.
  const source=performance.getEntriesByType('resource').find(e=>e.name.split('?')[0]===url('core/audio'));
  const {audio}=await import(source.name);
  t.cue=(name,hz=860)=>{
    const start=performance.now();
    if(name==='bell') audio.bell(hz,.095,.38);
    else audio[name]();
    const item={name,start,ms:performance.now()-start};
    t.fx.push(item);
    requestAnimationFrame(()=>{item.frame=performance.now()-start;});
  };
  t.hit=sound=>{
    const start=performance.now();
    audio.click(sound);
    const item={sound,ms:performance.now()-start};
    t.clicks.push(item);
    requestAnimationFrame(()=>{item.frame=performance.now()-start;});
  };
  t.report=()=>({
    muted:audio.muted, paused:clips.map(c=>c.paused), tones:tones.map(o=>o.type), buffers:t.buffers||0,
    contexts:contexts.length, attempts:t.attempts, plays:t.plays.length, pauses:t.pauses.length,
  });
  t.stalled=()=>clips.flatMap((node,id)=>node.paused ? [] : [{
    id,time:node.currentTime,duration:node.duration,ended:node.ended,ready:node.readyState,
    play:t.plays.findLast(p=>p.id===id)?.state,error:node.error?.message,
  }]);
  t.decode=async()=>{
    const offline=new OfflineAudioContext(1,22050,22050);
    return Promise.all(clips.map(async node=>{
      if(!node.src.startsWith('data:audio/wav;base64,')) throw Error('Expected an inline WAV');
      const bytes=Uint8Array.from(atob(node.src.split(',')[1]),v=>v.charCodeAt(0));
      const rate=new DataView(bytes.buffer).getUint32(24,true);
      const buffer=await offline.decodeAudioData(bytes.buffer);
      const samples=buffer.getChannelData(0);
      const peak=samples.reduce((n,s)=>Math.max(n,Math.abs(s)),0);
      return {channels:buffer.numberOfChannels,ms:Math.round(buffer.duration*1000),rate,peak,last:samples.at(-1)};
    }));
  };
  t.close=()=>Promise.all(contexts.map(c=>c.close()));
  document.body.replaceChildren();
  for(const sound of ['tap','pop','stamp']) {
    const b=document.createElement('button');
    b.id=sound;b.textContent=sound;b.style.cssText='width:88px;height:56px';
    b.onclick=()=>{b.textContent=sound+'!';t.hit(sound);};
    document.body.append(b);
  }
  for(const name of cues) {
    const b=document.createElement('button');
    b.id='fx-'+name;b.textContent=name;b.style.cssText='width:88px;height:56px';
    b.onclick=()=>{b.textContent=name+'!';t.cue(name);};
    document.body.append(b);
  }
  document.body.append(soundControls().el);
  // Let the test buttons themselves paint. No sound is loaded or played.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
}

async function run(mobile) {
  const width=mobile?320:1280,height=mobile?568:800;
  const p=await browser.newPage({isolated:true,width,height});
  const wait=expr=>p.waitFor(expr,{timeout:5000,every:35});
  const report=()=>p.eval('trial.report()');
  const effects='button[aria-label="Sound effects"]';
  const blocked=[];
  async function press(selector) {
    if(!mobile) return p.clickSel(selector);
    const [x,y]=await p.eval('const b=document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2];');
    await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{id:1,x,y}]});
    await sleep(20);
    await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  async function load() {
    await p.goto(base.href);
    await p.eval('('+fixture.toString()+')('+JSON.stringify(cues)+')');
  }
  try {
    await p.setViewport(width,height,{mobile});
    if(slowdown>1) await p.send('Emulation.setCPUThrottlingRate',{rate:slowdown});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*','*/src/main.ts*']});
    p.on('Fetch.requestPaused',({requestId,request})=>{
      const url=new URL(request.url);
      const ok=request.method==='GET' && url.origin===base.origin && !url.pathname.includes('/__relay/');
      if(!ok) blocked.push(request.url);
      void p.send(ok?'Fetch.continueRequest':'Fetch.failRequest',
        ok?{requestId}:{requestId,errorReason:'BlockedByClient'}).catch(()=>{});
    });
    await p.send('Fetch.enable',{patterns:[{urlPattern:'http*'}]});
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:'window.WebSocket=class extends EventTarget {send(){} close(){}};window.Worker=undefined;'});
    await load();
    await gameplay();
    await p.eval('localStorage.removeItem("furrency.sfx")');
    await p.goto('about:blank');await load();
    const {cold,timeout}=await menus();
    assert.deepEqual(blocked,[]);
    console.log(width+'×'+height,'cold setup / next frame ms',cold.timing.map(c=>[+c.ms.toFixed(2),Math.round(c.frame)]),
      'expiry',Math.round(timeout),'ms · 12 cues, cache eviction, rapid taps, failures, mute during render, reload and shared graph passed');
  } finally {await p.close();}

  async function menus() {
    assert(!await p.eval('navigator.userActivation.hasBeenActive'));
    await p.eval('trial.hit("tap")');
    assert.equal((await report()).plays,0);
    for(const [i,sound] of ['tap','pop','stamp'].entries()) {
      await press('#'+sound);
      await wait('trial.clicks.length==='+(i+2)+' && trial.clicks.at(-1).frame!=null');
    }
    await wait('trial.pauses.length===3');
    const cold=await p.eval('({plays:trial.plays,pauses:trial.pauses,timing:trial.clicks.slice(1)})');
    assert.deepEqual(cold.plays.map(e=>e.id),[0,1,2]);
    assert(cold.plays.every(e=>e.active));
    assert.deepEqual(cold.pauses.map(e=>e.id),[0,1,2]);
    const timeout=cold.pauses[2].at-cold.plays[2].at;
    assert(timeout>=300 && timeout<1500,'Stamp should stop even if the device is late');
    assert(cold.timing.every(c=>c.ms<50),'Cold menu setup blocked the interaction '+JSON.stringify(cold.timing));
    const wav=await p.eval('trial.decode()');
    assert.deepEqual(wav.map(w=>w.ms),[50,120,180]);
    assert(wav.every(w=>w.channels===1 && w.peak>.01 && w.peak<1 && Math.abs(w.last)<.001));
    assert.deepEqual((await report()).paused,[true,true,true]);

    await p.eval('Object.defineProperty(document,"hidden",{configurable:true,value:true});'+
      'try{trial.hit("tap");}finally{delete document.hidden;}');
    assert.equal((await report()).plays,3,'Hidden document started a click');
    await p.eval('trial.mode="deny";trial.hit("tap");trial.mode="fail";trial.hit("pop");trial.mode=""');
    assert.deepEqual(await p.eval('trial.plays.slice(-2).map(p=>p.state)'),['NotAllowedError','throw']);
    await p.eval('for(let i=0;i<24;i++) trial.hit(["tap","pop","stamp"][i%3])');
    const many=await report();
    assert.equal(many.plays,29);
    assert.equal(many.pauses,many.plays-1);
    assert.equal(many.paused.length,3,'Each type should reuse its clip');
    assert.equal(many.attempts,0);
    // Stop a real pending play() before the device can finish opening.
    // Allow time for any asynchronous rejection or late playback event.
    assert(await p.eval('trial.hit("tap");const pending=trial.plays.at(-1).state==="pending";'+
      'document.querySelector('+JSON.stringify(effects)+').click();return pending;'));
    await wait('trial.report().muted');
    await press('#stamp');
    await sleep(420);
    const muted=await report();
    assert.deepEqual(muted.paused,[true,true,true]);
    assert.equal(muted.pauses,many.plays+1);
    assert.equal(muted.plays,many.plays+1);
    assert.equal(await p.eval('trial.plays.at(-1).state'),'AbortError');
    assert.equal(muted.attempts,0);
    assert.deepEqual(await p.eval('trial.errors'),[]);
    assert.deepEqual(p.exceptions,[]);

    // A fresh page starts muted. The explicit effects toggle opens the
    // shared graph. Every subsequent click should reuse it, including stamp.
    await p.goto('about:blank');await load();
    await press('#tap');
    const saved=await report();
    assert(saved.muted && !saved.attempts && !saved.plays);
    await p.eval('trial.effects=true');
    await press(effects);
    await wait('trial.report().contexts===1');
    for(const sound of ['tap','pop','stamp']) await press('#'+sound);
    const warm=await report();
    assert.deepEqual(warm.tones,['sine','triangle','sine','sine']);
    assert.equal(warm.buffers,1);
    assert.equal(warm.attempts,1);
    assert.equal(warm.plays,0);
    await press(effects);await press('#pop');
    assert.deepEqual(await report(),{...warm,muted:true});
    await p.eval('trial.close()');
    assert.deepEqual(await p.eval('trial.errors'),[]);
    assert.deepEqual(p.exceptions,[]);
    return {cold,timeout};
  }

  async function gameplay() {
    // No real-time graph in this document. The first touch is the game
    // action itself, just like giving a gift on a direct visit to a Nook.
    assert(!await p.eval('navigator.userActivation.hasBeenActive'));
    for(const [i,name] of cues.entries()) {
      await press('#fx-'+name);
      await wait('trial.attempts || (trial.fx['+i+']?.frame!=null && trial.plays.length==='+(i+1)+')');
      assert.equal((await report()).attempts,0,'Unexpected AudioContext for '+name);
    }
    const game=await p.eval('({renders:trial.renders,plays:trial.plays,fx:trial.fx,long:trial.long})');
    const timings=game.fx.map(({name,ms,start,frame},i)=>[name,+ms.toFixed(2),Math.round(frame),Math.round(game.plays[i].at-start)]);
    const tasks=game.long.filter(t=>t.startTime+t.duration>=game.fx[0].start).map(t=>t.duration);
    console.log(width+'×'+height,slowdown+'× CPU slowdown · gameplay setup / frame / play request ms',
      JSON.stringify(timings),'long tasks ms',tasks);
    assert.equal(game.renders,8,'The short pop reuses menu synthesis');
    assert(game.plays.every(e=>e.active));
    assert(game.fx.every(e=>e.ms<50),'Cold effect blocked setup');
    const data=await p.eval('trial.decode()');
    assert.deepEqual(data.map(c=>c.ms),[320,120,430,350,1800,700,300,250,300]);
    assert(data.every((c,i)=>c.channels===1 && c.rate===(i===1?22050:24000) && c.peak>.005 && c.peak<=1));
    await p.eval('for(const n of ["coin","pop","forge","dig","pow","zap","thud"]) trial.cue(n)');
    await wait('trial.plays.length===16');
    assert.equal(await p.eval('trial.renders'),game.renders);
    assert.deepEqual(await p.eval('trial.plays.slice(9).map(e=>e.id)'),[0,1,5,8,6,7,3]);
    assert(await p.eval('trial.peak<=4'),'More than three gameplay cues and one tap overlapped');
    await p.eval('trial.mode="deny";trial.cue("pow");trial.mode="fail";trial.cue("dig");trial.mode=""');
    assert.deepEqual(await p.eval('trial.plays.slice(-2).map(p=>p.state)'),['NotAllowedError','throw']);
    await p.eval('trial.cue("coin"); trial.cue("coin")');
    try {await wait('trial.report().paused.every(Boolean)');}
    catch (error) {console.error('Stalled media',await p.eval('trial.stalled()'));throw error;}
    // A device can accept play() and then leave the sound clock stalled
    // indefinitely. Simulate a successful start without an ended event.
    await p.eval('trial.mode="stall";trial.cue("coin");trial.mode=""');
    await wait('trial.pauses.some(e=>e.id===0 && e.at>=trial.plays.at(-1).at+320)');

    // Exercise the full 16-entry cache with independent scoring events.
    // The first new pitch should be retained. An older coin should be gone.
    const before=(await report()).plays;
    for(let i=0;i<16;i+=2) {
      await p.eval('trial.cue("bell",'+(1123+37*i)+');trial.cue("bell",'+(624+17*i)+')');
      await wait('trial.plays.length==='+(before+i+2));
    }
    assert.equal(await p.eval('trial.renders'),game.renders+16);
    await p.eval('trial.cue("bell",1123)');
    assert.equal(await p.eval('trial.renders'),game.renders+16);
    await p.eval('trial.cue("coin")');
    await wait('trial.plays.length==='+(before+18));
    assert.equal(await p.eval('trial.renders'),game.renders+17);
    assert(await p.eval('trial.peak<=4'));

    // A new pitch requires a fresh render. Let it arrive after mute and
    // verify that even its first play() call was cancelled.
    await p.eval('trial.hold=true;trial.cue("bell",977)');
    await wait('!!trial.release');
    await press(effects);
    await wait('trial.report().muted');
    await p.eval('trial.release()');
    await wait('trial.delivered');
    await sleep(420);
    const stopped=await report();
    assert(stopped.paused.every(Boolean));
    assert.equal(stopped.plays,before+18);
    assert.equal(stopped.attempts,0);
    assert.deepEqual(await p.eval('trial.errors'),[]);
    assert.deepEqual(p.exceptions,[]);
  }
}
try {await run(true);await run(false);}
finally {await browser.close();}
process.exit(0);
