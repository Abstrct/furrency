// node qa/passport-saves.mjs [loopback Vite URL] · optional PASSPORT_SHOTS directory.
// One disposable browser profile, two tabs. One mounts the real, read-only book.
// Only the other writes fixtures. Never start the app or allow a file download.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';

const base = new URL(process.argv[2] || 'http://127.0.0.1:5193/');
assert(base.protocol === 'http:' && ['localhost','127.0.0.1'].includes(base.hostname));
assert(!base.username && !base.password && !base.search && !base.hash);
const out = process.env.PASSPORT_SHOTS;
if (out) await mkdir(out,{recursive:true});
const ids = ['friends','lantern','cup','curling','masquerade','practice'];
const gold = [15,5,6,6,6,9], almost = gold.map(n=>n-1), first = gold.map(()=>1), blank = gold.map(()=>0);
const one = '1-817064', two = '1-817065', broken = '1-817066';
const pumpkin = {name:'Pumpkin',species:'Clouded leopard',coat:'Ice',eyes:'Mango',rightEye:'Violet',
  ears:'Plumes',horns:'Ram',wings:'Drake',hat:'Crown',marking:'Cherry',pattern:'Constellation',outfit:'Racer',dye:'Matcha'};
const snowdrop = {name:'Snowdrop',species:'Feathertail glider',coat:'Orchid',eyes:'Cherry',rightEye:'Sky',
  ears:'Tall',horns:'Antlers',wings:'Butterfly',hat:'None',tailDye:'Soda',marking:'Moss',pattern:'Petals',outfit:'Mage',dye:'Sun'};

// Generate legal local wins and save them with the same helpers the games use.
// There is no mock passport or synthetic storage event.
async function writer() {
  const load = name=>import(new URL('src/game/'+name+'.ts',location.href).href);
  const [chief,home,festival,cup,shelf,curling,ice,show,bill,book] = await Promise.all(
    ['chief','home','lantern','cup','cup-shelf','curling','icebox','masquerade','playbill','passport'].map(load));
  const costumes = Array.from({length:81},(_,n)=>n.toString(3).padStart(4,'0').split('').map(Number));
  const shots = curling.RINKS.map((_,i)=>{
    const opener = curling.hint(i,[]);
    return [opener,curling.hint(i,[opener])];
  });
  window.seed = (id,[friends,invites,cups,rinks,acts,stars],look)=>{
    // Only publish additions. An unrelated save must not disguise a missing
    // listener when the last piece arrives in another tab.
    const counts=()=>book.readPassport(id).stamps.map(s=>s.count);
    const before=counts();
    if (look) chief.saveChief({...chief.asSpecies(chief.defaultChief,look.species),...look},id);
    if (friends>before[0]) {
      const nook = home.readHome(id);
      nook.ribbons = home.KIN.slice(0,friends);
      home.saveHome(nook,id);
    }
    for (const stop of ['delivery','flowers','lunch','rush','mole'].slice(before[1],invites)) festival.invite(stop,id);
    for (let i=before[2];i<cups;i++) shelf.saveCup(i,cup.solve(i),id);
    for (let i=before[3];i<rinks;i++) ice.saveIce({index:i,pass:false,shots:shots[i]},id);
    for (let i=before[4];i<acts;i++) bill.perform(i,costumes.find(c=>show.score(i,c)===2),id);
    for (let i=Math.floor(before[5]/3);i<3 && stars>3*i;i++) festival.saveStars(i,Math.min(stars-3*i,3),id);
    return counts();
  };
  window.corrupt = id=>{
    const set = (game,value,suffix='')=>localStorage.setItem('furrency.'+game+'.v1.'+id+suffix,value);
    set('chief','{');
    set('nook','{"ribbons":[-1,"5",16,null]}');
    set('lantern','{','.starter');
    set('lantern','9','.0.3');
    set('lantern','6','.mole');
    set('cup',JSON.stringify({best:Array(6).fill('0')}));
    set('ice','377377','.0');
    set('playbill','0000','.0.3');
  };
}

async function mount(denied=false) {
  const trial = window.trial = {events:0,files:[],writes:[],forbidden:[],mode:'',encodes:0};
  const deny = ()=>{trial.forbidden.push('action'); throw Error('Unexpected wallet, share or navigation action');};
  addEventListener('storage',e=>{if(e.isTrusted && e.key?.startsWith('furrency.')) trial.events++;});
  for (const key of ['getItem','setItem','removeItem','clear']) {
    const native = Storage.prototype[key];
    Storage.prototype[key] = function(...args) {
      if (key!=='getItem') trial.writes.push([key,args[0]]);
      if (denied) throw new DOMException('Denied','SecurityError');
      return native.apply(this,args);
    };
  }
  const url = path=>new URL('src/'+path,location.href).href;
  await import(url('styles.css'));
  const {passport} = await import(url('screens/passport.ts'));
  const load = path=>import(performance.getEntriesByType('resource')
    .find(r=>new URL(r.name).pathname===new URL(url(path)).pathname)?.name ?? url(path));
  const {wallet} = await load('wallet/wallet.ts');
  const {coats,dyes} = await load('game/chief.ts');
  const listeners = new Set();
  let active;
  Object.defineProperty(wallet,'active',{get:()=>active?{playerId:active,address:'PRIVATE-ADDRESS',label:'PRIVATE-LABEL'}:null});
  for (const key of Object.getOwnPropertyNames(Object.getPrototypeOf(wallet))) {
    if (typeof Object.getOwnPropertyDescriptor(Object.getPrototypeOf(wallet),key)?.value==='function') wallet[key]=deny;
  }
  wallet.onChange = fn=>{listeners.add(fn);return ()=>listeners.delete(fn);};
  trial.change = id=>{active=id;for(const fn of [...listeners]) fn();};
  Object.defineProperty(navigator,'clipboard',{value:{writeText:deny}});
  Object.defineProperty(navigator,'share',{value:deny});
  window.open = document.execCommand = deny;

  // Exercise the browser PNG encoder in no-worker mode. Only the error and
  // stale-completion tests substitute a callback result.
  const nativeBlob = HTMLCanvasElement.prototype.toBlob;
  HTMLCanvasElement.prototype.toBlob = function(cb,...args) {
    trial.encodes++;
    if (trial.mode==='error') return queueMicrotask(()=>cb(null));
    if (trial.mode==='hold') {
      trial.release=()=>{
        delete trial.release; trial.mode='';
        cb(new Blob(['stale'],{type:'image/png'}));
      };
      return;
    }
    return nativeBlob.call(this,cb,...args);
  };
  const files = new Map(), nativeURL = URL.createObjectURL;
  URL.createObjectURL = blob=>{
    const href=nativeURL(blob);
    files.set(href,blob);
    return href;
  };
  HTMLAnchorElement.prototype.click = function() {
    if (!this.download || !files.has(this.href)) return deny();
    trial.files.push({name:this.download,blob:files.get(this.href)});
  };
  const text = new WeakMap(), context = CanvasRenderingContext2D.prototype;
  for (const key of ['fillText','strokeText']) {
    const native=context[key];
    context[key]=function(...args) {
      if (!text.has(this.canvas)) text.set(this.canvas,[]);
      text.get(this.canvas).push(String(args[0]));
      return native.apply(this,args);
    };
  }
  trial.printText=()=>text.get(document.querySelector('.ps-dialog[open] canvas')).join(' ');
  trial.colors = (canvas,look,paper)=>{
    const {width,height}=canvas;
    const rgba=canvas.getContext('2d').getImageData(0,0,width,height).data;
    const [coat,left,right]=[coats[look.coat][0],dyes[look.eyes],dyes[look.rightEye]].map(s=>parseInt(s.slice(1),16));
    let coatPixels=0,leftPixels=0,rightPixels=0,changed=0;
    for(let i=0;i<rgba.length;i+=4) {
      const color=(rgba[i]<<16)|(rgba[i+1]<<8)|rgba[i+2];
      if(color===coat) coatPixels++;
      if(color===left) leftPixels++;
      if(color===right) rightPixels++;
      if(paper && color!==((paper[i]<<16)|(paper[i+1]<<8)|paper[i+2])) changed++;
    }
    return {coatPixels,leftPixels,rightPixels,changed};
  };
  trial.decode = async look=>{
    const {name,blob}=trial.files.at(-1);
    const image=await createImageBitmap(blob),{width,height}=image;
    const preview=document.querySelector('.ps-dialog[open] canvas');
    const canvas=Object.assign(document.createElement('canvas'),{width,height});
    const c=canvas.getContext('2d');
    c.drawImage(image,0,0); image.close();
    const paper=preview.getContext('2d').getImageData(0,0,width,height).data;
    return {name,mime:blob.type,bytes:blob.size,width,height,...trial.colors(canvas,look,paper),text:trial.printText()};
  };
  document.body.dataset.route='passport';
  document.body.innerHTML='<div id="app"><div class="shell"><main class="view"></main></div></div>';
  const screen=passport({route:'#/passport',go:deny,pact:deny,howl:deny});
  document.querySelector('.view').append(screen.el);
  screen.enter?.();
  trial.leave=()=>{
    screen.leave?.();
    if (listeners.size) throw Error('Leaked profile listener');
    return {writes:trial.writes,forbidden:trial.forbidden};
  };
  await document.fonts.ready;
}

const browser=await launchChrome({gpu:true,extraArgs:['--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
const blocked=[], downloads=[];
function localRead(request) {
  const url=new URL(request.url);
  return request.method==='GET' && url.origin===base.origin && !url.pathname.includes('/__relay/');
}
browser.on('Browser.downloadWillBegin',e=>downloads.push(e.suggestedFilename));
const invoke=(p,fn,...args)=>p.eval('('+fn.toString()+')(...'+JSON.stringify(args)+')');
async function tab() {
  const page=await browser.newPage();
  await page.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*','*/src/main.ts*']});
  page.on('Fetch.requestPaused',({requestId,request})=>{
    const ok=localRead(request);
    if (!ok) blocked.push([request.method,request.url]);
    void page.send(ok?'Fetch.continueRequest':'Fetch.failRequest',
      ok?{requestId}:{requestId,errorReason:'BlockedByClient'}).catch(()=>{});
  });
  await page.send('Fetch.enable',{patterns:[{urlPattern:'http*'}]});
  await page.send('Page.addScriptToEvaluateOnNewDocument',{source:
    'performance.setResourceTimingBufferSize(2000);window.Worker=undefined;'+
    'window.WebSocket=class extends EventTarget {send(){} close(){}}'});
  await page.emulateMedia({'prefers-reduced-motion':'reduce'});
  return page;
}

async function run() {
  await browser.send('Browser.setDownloadBehavior',{behavior:'deny',eventsEnabled:true});
  const peer=await tab(), p=await tab(), route=base.href+'#/passport';
  const wait=expr=>p.waitFor(expr,{timeout:6000,every:45});
  const settle=()=>p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))',{timeout:8000});
  const snap=async name=>{if(out) await p.screenshot(join(out,name+'.png'));};
  const q=sel=>'document.querySelector('+JSON.stringify(sel)+')';
  const change=id=>invoke(p,id=>trial.change(id),id);
  const seed=async(id,counts,look)=>assert.deepEqual(
    await invoke(peer,(...args)=>window.seed(...args),id,counts,look),counts,'Bad progress fixture');
  const size=async(width,height)=>{
    await p.setViewport(width,height,{mobile:width<900,scale:width<900?2:1});
    await settle();
  };
  const boot=async denied=>{
    await p.goto(route);
    await p.send('Page.bringToFront');
    await invoke(p,mount,denied);
    await settle();
  };
  const leave=async()=>{
    assert.deepEqual(await p.eval('trial.leave()'),{writes:[],forbidden:[]},'The book must remain read-only');
    assert.deepEqual(p.exceptions,[]);
    assert(p.requests.filter(r=>r.url.startsWith('http')).every(localRead));
    await p.goto('about:blank');
  };
  async function tap(sel) {
    await wait(q(sel)+' && !'+q(sel)+'.disabled');
    const point=await invoke(p,selector=>{
      const el=document.querySelector(selector);
      el.scrollIntoView({behavior:'instant',block:'nearest',inline:'nearest'});
      const b=el.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;
      return b.height && el.contains(document.elementFromPoint(x,y)) ? [x,y] : null;
    },sel);
    assert(point,sel+' clipped or covered');
    const [x,y]=point;
    if(p.viewport.mobile) {
      await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
      await sleep(20);
      await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } else await p.click(x,y);
    await settle();
  }
  function checkColors(colors) {
    assert(colors.coatPixels>100 && colors.leftPixels>20 && colors.rightPixels>20,
      'Missing Chief colors '+JSON.stringify({...colors,text:undefined}));
  }
  async function book(counts,look,temporary=false) {
    const levels=counts.map((n,i)=>n===gold[i]?2:n?1:0);
    const selector='.ps-book[data-earned="'+levels.filter(Boolean).length+'"][data-gold="'+levels.filter(n=>n===2).length+'"]';
    await wait(q(selector)+' && '+q('.ps-name')+'.textContent==='+JSON.stringify(look?.name||'Comet'));
    await settle();
    const state=await invoke(p,look=>{
      const labels=[...document.querySelectorAll('.ps-name,.ps-species')];
      const stamps=[...document.querySelectorAll('.ps-stamp')];
      return {
        stamps:stamps.map(el=>[el.dataset.id,+el.dataset.level,el.querySelector('small').textContent]),
        labels:stamps.map(el=>el.getAttribute('aria-label')),
        species:document.querySelector('.ps-species').textContent,
        colors:look && trial.colors(document.querySelector('.ps-portrait canvas'),look),
        note:document.querySelector('.ps-note').textContent,
        fits:labels.every(el=>el.scrollWidth<=el.clientWidth+1) && document.documentElement.scrollWidth<=innerWidth+1,
      };
    },look);
    assert.deepEqual(state.stamps,ids.map((id,i)=>[id,levels[i],counts[i]+'/'+gold[i]]));
    assert(state.labels.every((label,i)=>label.includes(counts[i]+' of '+gold[i])),'Missing accessible stamp count');
    assert.equal(state.species,look?.species||'Red panda');
    if(look) checkColors(state.colors);
    assert.match(state.note,temporary?/only available in this tab/i:/saved on this device/i);
    assert(state.fits,'Clipped Chief name or horizontal overflow');
  }
  async function preview(keyboard=false) {
    if(keyboard) await p.key('Enter');
    else await tap('.ps-photo');
    await wait('!!'+q('.ps-dialog[open] canvas')+' && !!'+q('.ps-save:not(:disabled)'));
    await settle();
  }
  async function hold() {
    await p.eval('trial.mode="hold"');
    await tap('.ps-save');
    await wait('!!trial.release');
    assert(await p.eval(q('.ps-save')+'.disabled'),'Repeated save while encoding');
    assert.match(await p.eval(q('.ps-status')+'.textContent'),/saving/i);
  }
  async function save(look) {
    const before=await p.eval('trial.files.length');
    await tap('.ps-save');
    await p.waitFor('trial.files.length==='+(before+1),{timeout:20000,every:50});
    assert.match(await p.eval(q('.ps-status')+'.textContent'),/print ready/i);
    const png=await invoke(p,look=>trial.decode(look),look);
    assert.match(png.name,/\.png$/i);
    assert.doesNotMatch(png.name+' '+png.text,/1-81706\d|PRIVATE-|https?:|#\//i);
    assert(png.text.includes(look.name.toUpperCase()) && png.text.includes(look.species.toUpperCase()));
    assert.match(png.text,look===snowdrop?/ALL SIX IN GOLD/i:/ALL SIX STAMPED/i);
    assert.doesNotMatch(png.text,look===snowdrop?/PUMPKIN/i:/SNOWDROP/i);
    assert.equal(png.mime,'image/png');
    assert.deepEqual([png.width,png.height],[2400,1600]);
    assert(png.bytes>25000 && png.changed<100,'Decoded PNG differs from preview');
    checkColors(png);
    console.log(look.name+' · 2400×1600 PNG decoded in memory · '+png.bytes+' bytes');
  }

  await peer.goto(route);
  await invoke(peer,writer);
  await seed(one,first,pumpkin);
  await seed(two,almost);
  await invoke(peer,id=>window.corrupt(id),broken);
  await p.send('Page.bringToFront');
  await size(320,568);
  await boot(false);
  await book(blank);
  await snap('fresh');
  const partial=[1,0,1,0,0,3];
  await seed(null,partial);
  await book(partial);
  assert(await p.eval('trial.events>0'),'No real storage events received');
  await snap('partial');
  await preview(); await snap('partial-print');
  assert.match(await p.eval('trial.printText()'),/THE CLOUD ROUTE/);
  await tap('.ps-close');
  await change('bad-owner'); await book(blank,null,true);
  await change(broken); await book(blank);
  await change(one); await book(first,pumpkin);
  await snap('first');
  console.log('Passport · fresh, partial, corrupt and six first stamps passed');

  // Closing before encoding finishes must not save anything, even if a new
  // preview has opened for the same owner in the meantime.
  await preview(); await hold();
  await tap('.ps-close'); await wait('!'+q('.ps-dialog[open]'));
  assert(await p.eval('document.activeElement.matches(".ps-photo")'),'Print focus lost on close');
  await preview(true); await p.eval('trial.release()'); await settle();
  assert.equal(await p.eval('trial.files.length'),0);
  const events=await p.eval('trial.events');
  await seed(two,almost,snowdrop);
  await wait('trial.events>'+events);
  assert(await p.eval(q('.ps-dialog[open]')),'An unrelated profile interrupted the preview');
  await p.eval('trial.mode="error"'); await tap('.ps-save');
  await wait('/try again/i.test('+q('.ps-status')+'.textContent) && !'+q('.ps-save')+'.disabled');
  assert.equal(await p.eval('trial.files.length'),0);
  await snap('retry');
  console.log('Passport · close during save, reopen, unrelated profile and PNG error passed');
  await p.eval('trial.mode=""'); await save(pumpkin);

  // Keep a reference to the old action while changing Paw. Neither the
  // delayed callback nor that detached action can save the first Paw's image.
  await hold();
  await p.eval('trial.stale='+q('.ps-save'));
  await change(two); await book(almost,snowdrop);
  assert(!await p.eval(q('.ps-dialog[open]')));
  await snap('almost');
  await preview();
  await p.eval('trial.release()'); await settle();
  const encodes=await p.eval('trial.encodes');
  await p.eval('trial.stale.click()'); await settle();
  assert.equal(await p.eval('trial.encodes'),encodes,'Detached action attempted another export');
  assert.equal(await p.eval('trial.files.length'),1);
  await snap('almost-preview');
  // Publish each missing piece independently from a real second tab.
  for(let i=1;i<=gold.length;i++) {
    const counts=gold.slice(0,i).concat(almost.slice(i));
    await seed(two,counts);
    await book(counts,snowdrop);
    assert(!await p.eval(q('.ps-dialog[open]')),'Stale print survived a cross-tab update');
  }
  await snap('gold-phone');
  await preview(); await snap('gold-preview');
  await size(568,320); await snap('rotated');
  await save(snowdrop); await tap('.ps-close');
  await book(gold,snowdrop); await snap('landscape');
  await size(1360,820); await book(gold,snowdrop);
  await snap('gold-desktop'); await preview(); await snap('gold-print');
  await p.key('Escape'); await wait('!'+q('.ps-dialog[open]'));
  assert(await p.eval('document.activeElement.matches(".ps-photo")'),'Print focus lost on Escape');
  await leave();

  // A new document starts with empty reader caches. Failed reads must not
  // borrow another Paw's book or try to overwrite existing progress.
  await boot(true);
  await book(blank,null,true);
  await change(two); await book(blank,null,true); await snap('denied');
  await size(320,568); await book(blank,null,true); await snap('denied-phone');
  await leave();
  await boot(false); await book(partial);
  await change(one); await book(first,pumpkin);
  await change(two); await book(gold,snowdrop);
  await leave();
  assert.deepEqual(peer.exceptions,[]);
  assert(peer.requests.filter(r=>r.url.startsWith('http')).every(localRead));
  assert.deepEqual(blocked,[]);
  assert.deepEqual(downloads,[]);
  console.log('Passport · blank, partial, first, almost, full gold, malformed, denied, reload, storage events, print retry and cancellation passed');
}

try { await Promise.race([run(),sleep(80000).then(()=>{throw Error('Passport playtest timed out');})]); }
catch(error) {
  console.error(error);
  const page=[...browser.pages.values()].at(-1);
  if(page) {
    console.error(page.exceptions,await page.eval('[document.visibilityState,document.hasFocus(),document.body.innerText.slice(-500)]',{timeout:2500}).catch(()=>null));
    if(out) await Promise.race([page.screenshot(join(out,'error.png')).catch(()=>{}),sleep(3000)]);
  }
  process.exitCode=1;
} finally { await browser.close(); }
process.exit(process.exitCode||0);
