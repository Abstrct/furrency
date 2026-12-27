// node --import tsx qa/curling-links.mjs [loopback Vite URL]
// Two isolated devices pass only the link copied by the game's share dialog.
// ICE_LINK_SHOTS optionally saves screenshots. No native clipboard or orders.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { asSpecies, coats, dyes, defaultChief } from '../src/game/chief.ts';
import { replay } from '../src/game/curling.ts';
import { openIce } from '../src/game/icebox.ts';
import { launchChrome, sleep } from './lib/cdp.mjs';

const app = new URL(process.argv[2] || 'http://127.0.0.1:5193/');
assert(app.protocol==='http:' && ['localhost','127.0.0.1'].includes(app.hostname) &&
  !app.username && !app.password && !app.hash && !app.search, 'Use a loopback Vite server');
const output = process.env.ICE_LINK_SHOTS;
if (output) await mkdir(output,{recursive:true});
const snow = {...asSpecies(defaultChief,'Feathertail glider'), name:'Snowdrop', coat:'Orchid',
  ears:'Tall', horns:'Antlers', wings:'Butterfly', hat:'None', eyes:'Cherry', rightEye:'Sky',
  marking:'Moss', pattern:'Petals', tailDye:'Violet', outfit:'Mage', dye:'Sun'};
const pumpkin = {...asSpecies(defaultChief,'Clouded leopard'), name:'Pumpkin', coat:'Ice',
  ears:'Plumes', horns:'Ram', wings:'Drake', hat:'Crown', eyes:'Mango', rightEye:'Violet',
  marking:'Cherry', pattern:'Constellation', tailDye:'Moss', outfit:'Racer', dye:'Matcha'};
const a = {id:'1-731091',look:snow}, b = {id:'1-731092',look:pumpkin};
const first={angle:0,power:1}, second={angle:0,power:3}, last={angle:24,power:2};
const solo = {index:0,shots:[first],skaters:[snow]};
const pair = {index:0,shots:[first,second],skaters:[snow,pumpkin]};
const finish = {...pair,shots:[first,second,last]};
const third = {...pair,shots:[first,second,second]};
const loss = {...pair,shots:[...third.shots,second]};
const fourth = {...pair,shots:[...third.shots,last]};

function isolate() {
  window.WebSocket = class extends EventTarget { close() {} send() {} };
  const local = window.fetch;
  window.fetch = (input,opts) => {
    const r=new Request(input,opts), path=new URL(r.url);
    if(path.origin!==location.origin || r.method!=='GET' || path.pathname.includes('/__relay/'))
      return Promise.reject(new Error('Isolated rink'));
    return local(r);
  };
  const writes=[], copies=[], actions=[];
  const deny=()=>{actions.push('unexpected action');throw Error('Unexpected external or account action');};
  window.trial={copies,writes,actions,deny,blocked:false,locked:true};
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
    if(trial.blocked) throw new DOMException('Copy blocked','NotAllowedError');
    copies.push(text);
  }}});
  Object.defineProperty(navigator,'share',{value:deny});
  navigator.sendBeacon=deny;
  window.open=deny;
  document.execCommand=deny;
  for (const name of ['setItem','removeItem','clear']) {
    const fn=Storage.prototype[name];
    Storage.prototype[name]=function(...args) {
      if (trial.locked && this===localStorage && (name==='clear' || String(args[0]).startsWith('furrency.ice.v1.')))
        writes.push([name,args[0]]);
      return fn.apply(this,args);
    };
  }
}

// Use the game's actual hash router and Vite module instances. Only the active
// profile is synthetic. Neither browser has a vault, keys or a live player.
async function install({id,look},seed,host) {
  const load=path=>{
    const res=performance.getEntriesByType('resource').map(r=>new URL(r.name))
      .find(url=>url.origin===location.origin && url.pathname.endsWith('/src/'+path+'.ts'));
    if(!res)throw Error('Dev module unavailable: '+path);
    return import(res.href);
  };
  const {wallet}=await load('wallet/wallet'), {txq}=await load('wallet/queue');
  const chief=await load('game/chief'), box=await load('game/icebox');
  if(wallet.accounts.length || wallet.active || txq.jobs.length) throw Error('Expected isolated empty profile');
  for(const key of ['createInstant','signMessage','key','setAccount','revealPhrase']) wallet[key]=trial.deny;
  txq.enqueue=trial.deny;
  Object.defineProperty(wallet,'active',{get:()=>({playerId:id,label:'private-paw',address:'private-account'})});
  if(seed) {
    trial.locked=false;
    chief.saveChief(look,id);
    const center={angle:0,power:3}, bank={angle:-3,power:5};
    box.saveIce(host?{index:1,pass:false,shots:[center,{angle:48,power:5}]}:
      {index:4,pass:false,shots:[bank,bank,{angle:27,power:2}]},id);
    box.saveIce(host?{index:0,pass:false,shots:[]}:{index:3,pass:true,shots:[center]},id);
    trial.locked=!host;
  }
  trial.read=()=>box.readIce(id);
  trial.raw=()=>Object.entries(localStorage).filter(([k])=>k.startsWith('furrency.ice.v1.')).sort();
  document.querySelector('.ice-game').dataset.old='1';
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  await document.fonts.ready;
}

const browser=await launchChrome({gpu:true,extraArgs:['--disable-background-networking',
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']});
const q=s=>'document.querySelector('+JSON.stringify(s)+')';
const devices=[];
async function device(label,width,height,profile) {
  const p=await browser.newPage({width,height,isolated:true}), mobile=width<800;
  const wait=expr=>p.waitFor(expr,{timeout:8500,every:40});
  const run=(fn,...args)=>p.eval('('+fn.toString()+')(...'+JSON.stringify(args)+')');
  const settle=()=>p.eval('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
  const foreground=async()=>{await p.send('Page.bringToFront');await wait('!document.hidden');};
  const shot=async name=>{if(output)await p.screenshot(join(output,label+'-'+name+'.png'));};
  devices.push({p,label,shot});
  await p.setViewport(width,height,{mobile,scale:mobile?2:1});
  await p.emulateMedia({'prefers-reduced-motion':'reduce'});
  p.on('Fetch.requestPaused',({requestId,request})=>{
    const u=new URL(request.url);
    const ok=request.method==='GET' && u.origin===app.origin && !u.pathname.includes('/__relay/');
    void p.send(ok?'Fetch.continueRequest':'Fetch.failRequest',
      ok?{requestId}:{requestId,errorReason:'BlockedByClient'}).catch(()=>{});
  });
  await p.send('Fetch.enable',{patterns:[{urlPattern:'http*'}]});
  await p.send('Page.addScriptToEvaluateOnNewDocument',{source:'('+isolate.toString()+')()'});
  const state=async(n,phase='ready',index=0)=>{
    await wait(q('.ice-game[data-index="'+index+'"][data-shots="'+n+'"][data-state="'+phase+'"]'));
    await settle();
  };
  async function audit() {
    assert.deepEqual(await p.eval('trial.actions'),[]);
    assert.deepEqual(await p.eval('trial.writes'),[],'Shared play touched local progress');
    assert.deepEqual(p.exceptions,[]);
    assert(!p.requests.some(r=>r.method==='POST'));
  }
  async function boot(seed) {
    await foreground();
    if(seed)await p.goto(app+'#/curling');
    else {await audit();await p.reload();}
    await wait('!document.querySelector("#boot") && !!document.querySelector(".ice-game")');
    await run(install,profile,seed,profile===a);
    await wait(q('.ice-game:not([data-old])'));
    await settle();
  }
  async function tap(sel) {
    await wait(q(sel)+' && !'+q(sel)+'.disabled');
    const at=await run(s=>{
      const el=document.querySelector(s);
      el.scrollIntoView({behavior:'instant',block:'nearest',inline:'nearest'});
      const b=el.getBoundingClientRect(), x=b.left+b.width/2,y=b.top+b.height/2;
      return b.height>0 && el.contains(document.elementFromPoint(x,y)) ? [x,y] : null;
    },sel);
    assert(at,label+' clipped or covered '+sel);
    const [x,y]=at;
    if(mobile) {
      await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
      await sleep(20);
      await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } else await p.click(x,y);
    await settle();
  }
  async function launch() { await sleep(235);await tap('.ic-launch'); }
  async function open(url) {
    await foreground();
    const target=new URL(url);
    assert.equal(target.origin+target.pathname,app.href);
    assert(!target.search && target.hash.startsWith('#/curling/'));
    await run(hash=>{
      document.querySelector('.ice-game').dataset.old='1';
      location.hash=hash;
    },target.hash);
    await wait(q('.ice-game:not([data-old])'));
    await settle();
  }
  async function portraits() {
    const colors=[snow,pumpkin].map(look=>[coats[look.coat][0],dyes[look.eyes],dyes[look.rightEye]]);
    const result=await run(rows=>[...document.querySelectorAll('.ic-player')].map((el,i)=>{
      const name=el.querySelector('.ic-name'), canvas=el.querySelector('canvas');
      const raw=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      const hits=rows[i].map(hex=>{
        const ink=parseInt(hex.slice(1),16);
        let n=0;
        for(let k=0;k<raw.length;k+=4)if(((raw[k]<<16)|(raw[k+1]<<8)|raw[k+2])===ink)n++;
        return n;
      });
      return {name:name.textContent, fits:name.scrollWidth<=name.clientWidth,hits};
    }),colors);
    assert.deepEqual(result.map(r=>r.name),[snow.name,pumpkin.name]);
    assert(result.every(r=>r.fits && r.hits.every(n=>n>0)),label+' portraits '+JSON.stringify(result));
    assert(await p.eval('document.documentElement.scrollWidth<=innerWidth'));
  }
  async function locked(n,phase='ready') {
    await p.key('u');
    await state(n,phase);
    assert(await p.eval(q('.ic-undo')+'.disabled && '+q('.ic-reset')+'.hidden'));
    assert.equal(await p.eval(q('.ice-game')+'.dataset.mode'),'link');
  }
  async function result(n,medals) {
    await state(n,'result');
    assert.equal(await p.eval('document.querySelectorAll(".ic-end .ic-medals .on").length'),medals);
    assert.equal(await p.eval('document.querySelectorAll(".ic-player.is-winner").length'),medals?2:0);
  }
  async function share(expected,phase,fallback=false) {
    const before=await p.eval('trial.copies.length');
    await p.eval('history.replaceState(null,"",location.pathname+"?room=private-nook"+location.hash)');
    await tap('.ic-share');
    const field=q('.ic-dialog[open] input');
    await wait(field);
    await shot(phase);
    const url=await p.eval(field+'.value');
    assert(await p.eval(field+'.readOnly'));
    assert.equal(await p.eval('trial.copies.length'),before);
    assert(url.startsWith(app+'#/curling/s1.'));
    assert(![a.id,b.id,'private','?','%','Snowdrop','Pumpkin'].some(t=>url.includes(t)),'Unexpected private data');
    assert.deepEqual(openIce(url.split('#/curling/')[1]),expected);
    const summary=(await p.eval(q('.ic-dialog')+'.innerText')).replace(/\s+/g,' ');
    assert.match(summary,/anyone with the link/i);
    for(const look of expected.skaters)assert(summary.includes(look.name+' the '+look.species));
    const list=await p.eval('Array.from(document.querySelectorAll(".ic-throws li"),el=>el.textContent)');
    const game=replay(expected.index,expected.shots);
    assert.equal(list.length,expected.shots.length);
    list.forEach((row,i)=>{
      const text=row.replace(/\s+/g,' ');
      const s=expected.shots[i],look=expected.skaters[i%2];
      assert(text.includes(look.name) && text.includes(s.angle?'24° right':'Straight') &&
        text.includes('Power '+s.power) && text.includes('+'+game.throws[i].hits.length+' lit'));
    });
    if(fallback) {
      await p.eval('trial.blocked=true');
      await tap('.ic-copy');
      await wait(q('.ic-copied')+'.textContent.includes("Select")');
      assert(await run(()=>{
        const el=document.querySelector('.ic-dialog input');
        return document.activeElement===el && el.selectionStart===0 && el.selectionEnd===el.value.length;
      }));
      assert.equal(await p.eval('trial.copies.length'),before);
      await shot(phase+'-fallback');
      await p.eval('trial.blocked=false');
    }
    await tap('.ic-copy');
    await wait('trial.copies.length==='+String(before+1));
    const copied=await p.eval('trial.copies.at(-1)');
    assert.equal(copied,url);
    assert(await p.eval(q('.ic-dialog')+'.scrollWidth<='+q('.ic-dialog')+'.clientWidth'),'Horizontal overflow in '+phase);
    if (phase==='landscape-highlight') await shot('landscape-copied');
    await tap('.ic-close');
    await p.eval('history.replaceState(null,"",location.pathname+location.hash)');
    return copied;
  }
  const progress=()=>p.eval('[trial.read(),trial.raw()]');
  let saved;
  async function freeze() { saved=await progress();await p.eval('trial.locked=true'); }
  async function unchanged() { await audit();assert.deepEqual(await progress(),saved); }
  await boot(true);
  return {p,run,open,tap,launch,share,state,result,shot,locked,portraits,freeze,unchanged,progress,
    reload:()=>boot(false)};
}

try {
  const phone=await device('phone',320,568,a);
  await phone.state(0);
  await phone.tap('.ic-less'); await phone.tap('.ic-less');
  await phone.launch(); await phone.state(1);
  const [started]=await phone.progress();
  assert.deepEqual(started,{best:[0,3,0,0,0,0],draft:{index:0,pass:false,shots:[first]}});
  await phone.freeze();
  const invite=await phone.share(solo,'invite',true);
  await phone.unchanged();

  const desk=await device('desktop',1280,800,b);
  await desk.state(1,'ready',3);
  const [other]=await desk.progress();
  assert.deepEqual(other,{best:[0,0,0,0,2,0],draft:{index:3,pass:true,shots:[second]}});
  await desk.freeze();
  await desk.open(invite); await desk.state(1,'invite');
  await desk.portraits(); await desk.shot('arrival');
  await desk.reload(); await desk.locked(1,'invite');
  await desk.portraits(); await desk.unchanged();
  await desk.launch(); await desk.locked(1);
  assert.equal(await desk.share(solo,'unchanged-invite'),invite,'Only the skater who threw belongs in this link');
  await desk.launch(); await desk.state(2);
  await desk.tap('.ic-undo'); await desk.locked(1);
  await desk.launch(); await desk.state(2);
  await desk.tap('.ic-reset'); await desk.tap('.ic-restart-now');
  await desk.locked(1,'invite');
  await desk.launch(); await desk.state(1);
  await desk.launch(); await desk.state(2);
  const returned=await desk.share(pair,'pass');
  await desk.unchanged();
  console.log('Two devices · real invite, fallback selection, reload, two appearances, undo floor, return and pass link');

  await phone.open(returned); await phone.locked(2,'invite');
  await phone.portraits(); await phone.shot('arrival');
  await phone.launch(); await phone.locked(2);
  await phone.tap('.ic-hint'); await phone.shot('aim');
  await phone.launch(); await phone.result(3,2);
  await phone.shot('won');
  const highlight=await phone.share(finish,'highlight');
  await phone.unchanged();

  await desk.open(highlight); await desk.locked(3,'result');
  await desk.shot('won');
  // The recipient's print should keep the two appearances and the shared
  // score. Inspect the preview locally without downloading or sending it.
  const beforePhoto=await desk.p.eval('trial.copies.length');
  await desk.tap('.ic-photo');
  await desk.p.waitFor(q('.ic-photo-holder canvas'),{timeout:8000});
  const photo=await desk.run(colors=>{
    const el=document.querySelector('.ic-photo-holder canvas');
    const data=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
    const present=colors.map(color=>{
      for(let i=0;i<data.length;i+=4)if(((data[i]<<16)|(data[i+1]<<8)|data[i+2])===color)return true;
      return false;
    });
    return [el.getAttribute('aria-label'),...present,trial.copies.length];
  },[snow,pumpkin].map(c=>parseInt(coats[c.coat][0].slice(1),16)));
  assert.deepEqual(photo,['Snowdrop and Pumpkin · Star Kite · 2 of 3 medals',true,true,beforePhoto]);
  await desk.shot('team-photo');
  await desk.tap('.ic-close');
  await desk.tap('.ic-replay'); await desk.state(3,'moving');
  await desk.state(3,'result');
  await desk.reload(); await desk.locked(3,'result');
  const copied=await desk.share(finish,'highlight');
  assert.equal(copied,highlight);
  await desk.unchanged();
  await desk.launch(); await desk.state(1,'ready',3);
  await desk.unchanged();
  await desk.shot('own-rink');
  console.log('Three throws · complete highlight restored and replayed without changing the recipient’s draft or medals');

  await phone.open(copied); await phone.locked(3,'result');
  await phone.launch(); await phone.state(1);
  await phone.unchanged();

  // Branch from the same two-shot handoff. Send the last throw to the other
  // device, miss, then undo just that miss. Both full-length links stay valid.
  await phone.open(returned); await phone.locked(2,'invite');
  await phone.launch(); await phone.state(2);
  await phone.launch(); await phone.state(3);
  const finalTurn=await phone.share(third,'last-turn');
  await phone.unchanged();
  await desk.open(finalTurn); await desk.locked(3,'invite');
  await desk.launch(); await desk.locked(3);
  await desk.launch(); await desk.result(4,0);
  const miss=await desk.share(loss,'miss');
  await desk.tap('.ic-undo'); await desk.locked(3);
  await desk.tap('.ic-hint'); await desk.launch(); await desk.result(4,1);
  const win=await desk.share(fourth,'recovery');
  for(const url of [miss,win]) assert.equal(url.split('#/curling/')[1].length,60);
  await desk.unchanged();
  await phone.open(miss); await phone.locked(4,'result'); await phone.result(4,0);
  await phone.shot('miss');
  await phone.p.setViewport(568,320,{mobile:true,scale:2});
  await phone.open(win); await phone.locked(4,'result'); await phone.result(4,1);
  await phone.shot('landscape');
  assert.equal(await phone.share(fourth,'landscape-highlight',true),win);
  await phone.unchanged();
  await phone.p.setViewport(320,568,{mobile:true,scale:2});
  console.log('Last throw · max-length win and miss, independent highlights, immutable partner moves and landscape copy');

  const token=invite.split('#/curling/')[1];
  const replayToken=highlight.split('#/curling/')[1];
  const broken=['',token.slice(0,-1),token+'/extra',token.replace('s1.','s2.'),token+'.',
    token.slice(0,-3)+'755',replayToken.replace('.03.','.04.')+'377','%zz',token.repeat(8)];
  for(const value of broken) {
    await phone.open(app+'#/curling/'+value);
    assert(await phone.p.eval(q('.ic-missing [href="#/curling"]')+' && !'+q('.ic-share')));
    await phone.unchanged();
  }
  await phone.shot('malformed');
  await phone.tap('.ic-missing [href="#/curling"]'); await phone.state(1);
  await phone.unchanged();
  await phone.shot('own-rink');
  console.log('Lost comet · nine malformed, extra-turn and future links refused, both original saves intact');
} catch(error) {
  for(const {p,label,shot} of devices) {
    await shot('error');
    console.error(label,await p.eval('document.body.innerText.slice(-650)'),p.exceptions);
  }
  throw error;
} finally { await browser.close(); }
process.exit(0);
