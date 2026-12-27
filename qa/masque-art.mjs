// node qa/masque-art.mjs [local Vite URL]. Set MASQUE_SHOTS for captures.
// Loads only local art, the costume rack and local fonts. No game session.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { launchChrome } from './lib/cdp.mjs';

const base=new URL(process.argv[2]||'http://127.0.0.1:5193/');
assert(base.protocol==='http:'&&['127.0.0.1','localhost'].includes(base.hostname),'Loopback only');
const shots=process.env.MASQUE_SHOTS;
const browser=await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
]});

async function inspect() {
  const {scenery,spotlight,poster,album}=await import('/src/art/masquerade.ts');
  const {defaultChief,asSpecies}=await import('/src/game/chief.ts');
  const {acts,dress,score}=await import('/src/game/masquerade.ts');
  await Promise.all(['Comic','Signs','Titles','Nunito'].map(f=>document.fonts.load('60px '+f)));
  const simple={...asSpecies(defaultChief,'Tree frog'),pattern:'Plain',ears:'None',tail:'None',wings:'None',horns:'None',name:'Pip'};
  const ornate={...asSpecies(defaultChief,'Honduran white bat'),coat:'Ink',pattern:'Comet',marking:'Sun',name:'Snowdrop',
    ears:'Tall',wings:'Butterfly',horns:'Antlers',tail:'Ringed',tailDye:'Violet',eyes:'Pool',rightEye:'Soda',pupil:'Spark'};
  const cast=['Red panda','Axolotl','Orca','Tree frog','Raccoon','Luna moth'];
  const portraits=cast.map((name,i)=>({...asSpecies(defaultChief,name),eyes:'Sun',rightEye:'Pool',
    marking:i%2?'Soda':'Snow',pattern:['Comet','Swoop','Constellation','Petals'][i%4]}));
  const wardrobe=acts.map((_,act)=>{
    const scores=[];
    for(let i=0;i<81;i++){
      const choice=[i%3,Math.floor(i/3)%3,Math.floor(i/9)%3,Math.floor(i/27)];
      scores[score(act,choice)]=choice;
    }
    if (!scores[3]) throw Error('Missing winning costume for act '+act);
    return scores;
  });
  const canvas=(w,h)=>{
    const item=document.createElement('canvas');item.width=w; item.height=h;
    return item;
  };
  const ink=item=>item.getContext('2d',{willReadFrequently:true});
  let runs=0;
  function image(act,w,h,actor,win=true,bow=true,dpr=1) {
    const c=ink(canvas(w*dpr,h*dpr)),front=ink(canvas(w*dpr,h*dpr));
    const rack=wardrobe[act],choice=win?rack[3]:rack[0]||rack[1];
    const look=dress(actor,act,choice);
    c.scale(dpr,dpr);front.scale(dpr,dpr);
    scenery(c,w,h,act);
    spotlight(front,w,h,act,look,score(act,choice),bow);
    if(c.getTransform().a!==dpr||front.getTransform().a!==dpr)throw Error('Leaking transform');
    if (front.getImageData(0,0,1,1).data[3]!==0)throw Error('Front must be transparent');
    if (front.getImageData(w*dpr/2,h*dpr*.48,1,1).data[3]!==255)throw Error('Missing actor');
    const rgba=c.getImageData(0,0,w*dpr,h*dpr).data;
    for(let i=3;i<rgba.length;i+=4) if(rgba[i]!==255)throw Error('Holes in the scenery for act '+act);
    c.drawImage(front.canvas,0,0,w,h);
    runs++;
    return c.canvas;
  }
  for(const [w,h,dpr] of [[237,125,1],[222,222,2],[480,200,1],[850,580,1]]) {
    for(const [act] of acts.entries()) {
      image(act,w,h,simple,true,false,dpr);
      image(act,w,h,ornate,false,true,dpr);
      image(act,w,h,ornate,true,true,dpr);
    }
  }
  function grid(w,h,columns,make) {
    const c=ink(canvas(w*columns,h*Math.ceil(acts.length/columns)));
    acts.forEach((_,i)=>c.drawImage(make(i),w*(i%columns),h*Math.floor(i/columns),w,h));
    return c.canvas.toDataURL();
  }
  const print=(act,person,stars,size=1800)=>{
    const paper=canvas(size,size*2/3);
    const look=dress(person,act,wardrobe[act][stars]||wardrobe[act][3]);
    const before=JSON.stringify(look);
    poster(paper,act,look,stars,acts[act].title);
    if(paper.width!==size||paper.height!==size*2/3||JSON.stringify(look)!==before)throw Error('Changed poster bounds or look');
    if(ink(paper).getImageData(size/2,size/3,1,1).data[3]!==255)throw Error('Missing print art');
    return paper;
  };
  for(const [act] of acts.entries()) {
    print(act,ornate,3);
    print(act,simple,0,360);
  }
  function season(perfect,width=1800){
    const paper=canvas(width,width*2/3);
    const shows=acts.map(({title},i)=>{
      const stars=perfect||i%2?3:2;
      return {title,stars,look:dress(i===4?ornate:portraits[i],i,wardrobe[i][stars])};
    });
    const before=JSON.stringify(shows);
    album(paper,shows);
    if(paper.width!==width||paper.height!==width*2/3||before!==JSON.stringify(shows))throw Error('Changed album bounds or costumes');
    const rgba=ink(paper).getImageData(0,0,width,width*2/3).data;
    for(let i=3;i<rgba.length;i+=4)if(rgba[i]!==255)throw Error('Holes in the album');
    return paper;
  }
  const regular=season(false),foil=season(true);
  const seal=paper=>ink(paper).getImageData(820,1040,160,135).data;
  const first=seal(regular);
  if(!seal(foil).some((v,i)=>v!==first[i]))throw Error('Missing perfect season seal');
  const previews=ink(canvas(900,1200));
  previews.drawImage(season(false,900),0,0);
  previews.drawImage(season(true,900),0,600);
  const captures={
    album:()=>regular.toDataURL(),
    encore:()=>foil.toDataURL(),
    booklets:()=>previews.canvas.toDataURL(),
    stage:()=>grid(600,365,2,i=>image(i,600,365,portraits[i])),
    fitting:()=>grid(237,125,3,i=>image(i,237,125,ornate,true,false)),
    square:()=>grid(312,312,3,i=>image(i,312,312,simple,false,true)),
    wide:()=>grid(624,260,2,i=>image(i,624,260,ornate)),
    playbills:()=>grid(540,360,2,i=>print(i,portraits[i],3)),
    finale:()=>print(5,ornate,3).toDataURL(),
    debut:()=>print(0,portraits[0],3).toDataURL(),
  };
  Object.assign(window,{captures});
  return {runs,prints:acts.length*2,albums:4,captures:Object.keys(captures)};
}
try {
  const p=await browser.newPage({isolated:true,width:1200,height:800});
  await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
  await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.WebSocket=class extends EventTarget {close(){}send(){}};
    const get=window.fetch;
    window.fetch=(input,options)=>{
      const req=new Request(input,options);
      if(new URL(req.url).origin!==location.origin||req.method!=='GET'||req.url.includes('/__relay/'))
        return Promise.reject(new Error('Offline theatre'));
      return get(req);
    };
  `});
  await p.goto(new URL('/src/fonts.css',base).href);
  await p.eval("document.body.replaceChildren();const css=document.createElement('link');css.rel='stylesheet';css.href='/src/fonts.css';document.head.append(css);await new Promise(resolve=>css.onload=resolve);");
  const stats=await p.eval('('+inspect.toString()+')()');
  console.log(stats);
  if(shots) {
    await mkdir(shots,{recursive:true});
    for(const name of stats.captures) {
      const png=await p.eval('captures.'+name+'()');
      await writeFile(join(shots,name+'.png'),Buffer.from(png.split(',')[1],'base64'));
    }
  }
  assert.deepEqual(p.exceptions,[]);
  assert.ok(p.requests.every(r=>r.method==='GET'&&r.url.startsWith(base.origin+'/')));
}finally{await browser.close()}
process.exit(0);
