// node --import tsx qa/chief-sheet.mjs [loopback URL] [width]
// Set CHIEF_SHEET_SHOTS to an existing directory to keep the prints and previews.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { downloadedPNG } from './lib/download.mjs';
import { asSpecies, choices, defaultChief, species } from '../src/game/chief.ts';
import { chiefPalette } from '../src/art/chief.ts';

const base = new URL(process.argv[2] || 'http://127.0.0.1:5193/');
assert(base.protocol==='http:' && ['127.0.0.1','localhost'].includes(base.hostname));
const shots = process.env.CHIEF_SHEET_SHOTS;
const ornate = {
  ...asSpecies(defaultChief,[...species.keys()].sort((a,b)=>b.length-a.length)[0]),
  name:'Snowdrop',pattern:'Bolts',horns:'Antlers',tail:'Ringed',rightEye:'Mango',wings:'Butterfly',
  marking:'Matcha',tailDye:'Sky',outfit:'Dandy',dye:'Cherry',ears:'Tall',hat:'Witch',mood:'Blep',pose:'Tilt',
};
const minimal = {
  ...asSpecies(defaultChief,'Lion'),name:'Pip',pattern:'Plain',tail:'None',outfit:'Fluff',hat:'Top hat',mood:'Dream',pose:'Shy',
};
const cases = [
  [320,568,ornate,'Midnight'],[568,320,minimal,'Daybreak'],
  [768,1024,defaultChief,'Midnight'],[1440,900,ornate,'Daybreak'],
].filter(([w])=>!process.argv[3] || w===Number(process.argv[3]));
assert(cases.length);

const browser = await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
]});
const q = s=>'document.querySelector('+JSON.stringify(s)+')';
const proof='.ch-proof canvas', print='.ch-print:not(:disabled)';

// Decode the *download*, not the preview or an intercepted toBlob call.
// Compare distinct regions at a common resolution to catch clipped or missing
// content. Sampling down avoids comparing the different antialiasing directly.
async function checkFile(p, bytes, look, style) {
  const colors=chiefPalette(look);
  const swatches=[colors.fur,look.pattern==='Plain'?null:colors.marking,look.tail==='None'?null:colors.tail,
    colors.leftEye,colors.rightEye,colors.fabric].filter(Boolean).map(v=>v.toUpperCase());
  const result=await p.eval(`
    const data=Uint8Array.from(atob('${bytes.toString('base64')}'),c=>c.charCodeAt(0));
    const img=await createImageBitmap(new Blob([data],{type:'image/png'}));
    const file=new OffscreenCanvas(img.width,img.height), c=file.getContext('2d',{willReadFrequently:true});
    c.drawImage(img,0,0); img.close();
    const count=${swatches.length};
    const hex=(x,y)=>'#'+Array.from(c.getImageData(x,y,1,1).data,v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
    const patches=Array.from({length:count},(_,i)=>hex(Math.round(2*(58+(i+.5)*844/count)),2012));
    // The same exact colors should be present in the character, independently
    // of the key. For sleeping eyes, include the awake poses alongside it.
    const art=c.getImageData(108,536,${look.mood==='Dream'?1700:1170},1100).data;
    const paints=new Set(new Uint32Array(art.buffer));
    const missing=${JSON.stringify(swatches)}.filter(v=>{
      const rgba=Uint8Array.from((v+'FF').slice(1).match(/../g),s=>parseInt(s,16));
      return !paints.has(new Uint32Array(rgba.buffer)[0]);
    });
    // Average 10×10 proof pixels or 24×24 print pixels. drawImage's
    // downsampling filter varies between software and GPU-backed canvases.
    function sample(source) {
      const {width:w,height:h}=source, step=w/80;
      const data=source.getContext('2d').getImageData(0,0,w,h).data;
      const output=new Uint8ClampedArray(80*100*4);
      for(let y=0;y<h;y+=step) for(let x=0;x<w;x+=step){
        const k=((y/step)*80+x/step)*4;
        let r=0,g=0,b=0;
        for(let dy=0;dy<step;dy++) for(let i=((y+dy)*w+x)*4,j=i+step*4;i<j;i+=4) {
          r+=data[i]; g+=data[i+1]; b+=data[i+2];
        }
        const n=step*step;
        output.set([r/n,g/n,b/n,255],k);
      }
      const a=new OffscreenCanvas(80,100).getContext('2d');
      a.putImageData(new ImageData(output,80,100),0,0);
      return a;
    }
    const before=sample(${q(proof)}), after=sample(file);
    const regions=[[3,3,54,19],[3,23,50,47],[57,18,18,16],[57,36,18,16],[57,54,18,16],[3,73,73,23]];
    const metrics=regions.map(rect=>{
      const a=before.getImageData(...rect).data, b=after.getImageData(...rect).data;
      const error=b.reduce((v,x,i)=>v+Math.abs(a[i]-x),0)/b.length;
      return [new Set(new Uint32Array(b.buffer)).size,error];
    });
    return {size:[file.width,file.height],patches,missing,metrics,labels:window.sheetLabels};
  `);
  assert.deepEqual(result.size,[1920,2400]);
  assert.deepEqual(result.patches,swatches.map(v=>v+'FF'));
  assert.deepEqual(result.missing,[],'The printed Chief is missing a color from the key');
  for(const label of [look.name,look.species,style,...swatches])
    assert(result.labels.includes(label.toUpperCase()),'Missing print label '+label);
  const emotions=choices.mood.filter(m=>result.labels.includes(m.toUpperCase()));
  assert.equal(emotions.length,3);
  assert(!emotions.includes(look.mood));
  for(const [i,[unique,error]] of result.metrics.entries()) {
    assert(unique>90,'Empty print region '+i);
    assert(error<7,'Preview mismatch in region '+i+' ('+error+')');
  }
}

async function play(width,height,look,style) {
  const mobile=width<900;
  const p=await browser.newPage({width,height,isolated:true});
  const wait=expr=>p.waitFor(expr,{timeout:8500,every:50});
  const snap=async name=>{ if(shots) await p.screenshot(join(shots,width+'-'+name+'.png')); };
  async function tap(s) {
    const xy=await p.eval(`
      const b=${q(s)};
      if(!b || b.disabled) return 'control unavailable';
      b.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      const r=b.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2;
      if(r.x< -1 || r.y< -1 || r.right>innerWidth+1 || r.bottom>innerHeight+1 ||
         !b.contains(document.elementFromPoint(x,y))) return 'clipped or covered '+JSON.stringify(r);
      return [x,y];
    `);
    assert(Array.isArray(xy),s+' '+xy);
    const [x,y]=xy;
    if(mobile){
      await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
      await sleep(25); await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    } else await p.click(x,y);
    await sleep(90);
  }
  try {
    await p.setViewport(width,height,{mobile});
    await p.emulateMedia({'prefers-reduced-motion':'reduce'});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*','*/proxy/*','*/rpc/*']});
    await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
      window.WebSocket=class extends EventTarget {close(){} send(){}};
      const get=window.fetch;
      window.fetch=(source,opts)=>{
        const req=new Request(source,opts);
        if(new URL(req.url).origin!==location.origin || req.method!=='GET' || req.url.includes('/__relay/'))
          return Promise.reject(new Error('Offline'));
        return get(req);
      };
      localStorage.setItem('furrency.chief.v1.guest',JSON.stringify(${JSON.stringify(look)}));
      window.sheetLabels=[];
      const ctx=CanvasRenderingContext2D.prototype, text=ctx.fillText;
      ctx.fillText=function(...args){
        if(this.canvas.width===1920 && this.canvas.height===2400) window.sheetLabels.push(args[0]);
        return text.apply(this,args);
      };
    `});
    const {targetInfo}=await browser.send('Target.getTargetInfo',{targetId:p.targetId});
    const folder=join(browser.profile,'sheet-'+width);
    await browser.send('Browser.setDownloadBehavior',{behavior:'allow',browserContextId:targetInfo.browserContextId,downloadPath:folder});
    await p.goto(base.href+'#/chief');
    const entry='[title="Export"]';
    await wait(q(entry)+' && !document.querySelector("#boot,.wipe")');
    await p.eval('document.fonts.ready.then(()=>true)');
    await tap(entry); await wait(q(print));
    assert.equal(await p.eval(q('.ch-export [data-format="sheet"]')+'.ariaPressed'),'true');
    const stock=()=>p.eval(`Array.from(${q(proof)}.getContext('2d').getImageData(3,3,1,1).data)`);
    if(style==='Midnight') {
      const day=await stock();
      await tap('[data-style="Midnight"]'); await wait(q(print));
      assert.notDeepEqual(await stock(),day);
    }
    const meta=await p.eval(`const c=${q(proof)};return [c.width,c.height,c.ariaLabel];`);
    assert.deepEqual(meta.slice(0,2),[800,1000]);
    assert(meta[2].includes(look.name+' '+look.species) && meta[2].includes(style));
    await snap('proof');
    await tap('.ch-proof');
    await wait(q('.ch-shop.large')); await snap('zoom');
    assert(await p.eval(`
      const pane=${q('.ch-paper')}, box=pane.getBoundingClientRect(), canvas=${q(proof)};
      pane.scrollTo(0,0);
      const start=canvas.getBoundingClientRect();
      pane.scrollTo(pane.scrollWidth,pane.scrollHeight);
      const end=canvas.getBoundingClientRect();
      return start.left>=box.left-1 && start.top>=box.top-1 && end.right<=box.right+1 && end.bottom<=box.bottom+1;
    `),'Unreachable corner of zoomed sheet');
    if(mobile) await tap('.ch-unzoom'); else await p.key('Escape');
    await wait('!'+q('.ch-shop.large')+' && '+q(print));
    await tap(print);
    const bytes=await downloadedPNG(join(folder,'furrency-'+look.name.toLowerCase()+'-sheet.png'));
    await checkFile(p,bytes,look,style);
    if(shots) await writeFile(join(shots,width+'-'+style+'.png'),bytes);
    assert.deepEqual(p.exceptions,[]);
    assert(!p.requests.some(r=>r.method!=='GET'||r.url.includes('/__relay/')));
    console.log(width+'×'+height,style,look.name,look.species,'1920×2400 PNG, palette and proof match');
  } catch(error) {
    await snap('error');
    console.error(width,error.message,p.exceptions.slice(0,1));
    process.exitCode=1;
  } finally { await p.close(); }
}
try { for (const args of cases) await play(...args); }
finally { await browser.close(); }
process.exit(process.exitCode||0);
