// node qa/true-art.mjs [local Vite URL]
// TRUE_ART_SHOTS saves contact sheets. TRUE_ART_BASELINE optionally compares
// a pre-upgrade [{look,png}, ...] Chrome reference, without shipping user art.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { launchChrome } from './lib/cdp.mjs';

const base = new URL(process.argv[2] || 'http://127.0.0.1:5193/');
assert(base.protocol === 'http:' && ['127.0.0.1','localhost'].includes(base.hostname), 'Loopback only');
const shots = process.env.TRUE_ART_SHOTS;
const baseline = process.env.TRUE_ART_BASELINE;

// Runs inside a fresh browser context, with only the model and renderer loaded.
async function exercise() {
  const { defaultChief, choices, species, dyes, asSpecies, normalizeChief } = await import('/src/game/chief.ts');
  const { drawChief, chiefPalette } = await import('/src/art/chief.ts');
  const reps = Array.from(new Map(Array.from(species, ([name,v]) => [v.family,name])).values());
  const samples = [...new Set([...reps,'Tree frog','Dragon','Orca','Red panda'].filter(x=>species.has(x)))];
  const patterns = ['Comet','Swoop','Constellation','Petals'];
  const issues = [];
  let drawn = 0;
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d',{willReadFrequently:true});
  function paint(look,size=256,time=0,reaching=false) {
    canvas.width=canvas.height=size; drawn++;
    drawChief(c,look,size/2,size/2,size*247/256,time,reaching);
    const m=c.getTransform();
    if (!m.isIdentity || c.globalAlpha!==1) throw Error('Canvas state leaked');
    return canvas;
  }
  function verify(ok,...message) { if (!ok) issues.push(message.join(' ')); }
  const lookOf = name => { if (!species.has(name)) throw Error('Unknown sample ' + name); return asSpecies(defaultChief,name); };
  const reads = {};
  function counts(look,keys) {
    paint(look,384);
    const {data}=c.getImageData(0,0,384,384);
    const palette=chiefPalette(look);
    const out={};
    for (const key of keys) {
      const color=palette[key];
      if(!/^#[a-f0-9]{6}$/i.test(color)) throw Error('Invalid paint '+color);
      const n=Number.parseInt(color.slice(1),16);
      let count=0;
      for (let i=0;i<data.length;i+=4) {
        if(data[i+3]!==255||data[i]!==n>>16||data[i+1]!==((n>>8)&255)||data[i+2]!== (n&255)) continue;
        const left=((i/4)%384)<192;
        if ((key==='leftEye'&&!left)||(key==='rightEye'&&left)) continue;
        count++;
      }
      reads[key] = Math.min(count,reads[key]??Infinity);
      out[key]=count;
    }
    return out;
  }
  const bright={eyes:'Sun',rightEye:'Pool',marking:'Moss',tailDye:'Cobalt',dye:'Soda',mood:'Smile',pose:'Proud',hat:'None'};
  const minimal=name=>({...lookOf(name),tail:'None',ears:'None',wings:'None',horns:'None',hat:'None',outfit:'Fluff',pattern:'Plain'});
  const ornate=(name,i)=>({
    ...lookOf(name),...bright,coat:i%2?'Ink':'Vanilla',ears:i%2?'Tall':'Gills',hat:choices.hat[1+i%(choices.hat.length-1)],
    horns:choices.horns[1+i%(choices.horns.length-1)],wings:choices.wings[1+i%(choices.wings.length-1)],
    pattern:patterns[i%4],marking:i%2?'Midnight':'Snow',tail:choices.tail[i%6],pupil:choices.pupil[i%4],
  });
  // Every previous species, without the three new keys, must still look
  // exactly like the same natural appearance with the new defaults.
  for (const name of species.keys()) {
    const {rightEye,marking,tailDye,...old} = lookOf(name);
    const normalized = normalizeChief(old);
    const pigments=counts(normalized,['fur','leftEye','rightEye','marking','tail','fabric']);
    for(const [key,value] of Object.entries(pigments)) verify(value>0,name,key,'missing natural swatch');
    verify(normalized.rightEye==='Match'&&normalized.marking==='Natural'&&normalized.tailDye==='Natural',name,'defaults');
    verify(paint(old,144).toDataURL()===paint(normalized,144).toDataURL(),name,'missing field migration');
  }
  for(const [i,name] of samples.entries()) {
    const bare=minimal(name);
    verify(paint(bare).toDataURL()===paint({...bare,marking:'Soda',tailDye:'Sky'}).toDataURL(),name,'bare coat changed');
    const decorated=ornate(name,i);
    const pixels=counts(decorated,['leftEye','rightEye','marking','tail']);
    for(const [key,value] of Object.entries(pixels)) verify(value>0,name,'ornate',key,decorated.pattern);
    for (const pattern of choices.pattern) {
      const look={...lookOf(name),...bright,pattern,tail:'Brush',wings:'None'};
      const palette=chiefPalette(look);
      verify(palette.leftEye===dyes.Sun&&palette.rightEye===dyes.Pool&&palette.fabric===dyes.Soda&&palette.tail===dyes.Cobalt,name,'palette');
      const colors=counts(look,['fur','leftEye','rightEye','fabric','tail',...(pattern==='Plain'?[]:['marking'])]);
      for(const [key,value] of Object.entries(colors)) verify(value>0,name,pattern,key);
    }
  }
  for (const tail of choices.tail.filter(x=>x!=='None')) for(const wings of choices.wings) {
    const look={...defaultChief,...bright,tail,wings,pose:'Paws up'};
    verify(counts(look,['tail']).tail>0,tail,wings,'tail hidden');
  }
  for(const pupil of choices.pupil) for(const color of choices.eyes) {
    const look={...defaultChief,...bright,pupil,rightEye:color};
    verify(chiefPalette(look).rightEye===dyes[color],pupil,color,'right swatch');
    verify(counts(look,['rightEye']).rightEye>0,pupil,color,'right eye');
  }
  for(const outfit of choices.outfit) {
    const look={...defaultChief,...bright,outfit};
    verify(counts(look,['fabric']).fabric>0,outfit,'fabric');
  }
  // These inner regions are fully occluded by the facial features. A
  // marking must not replace an iris, nose or mouth. The silhouette must
  // also stay intact when changing between new face treatments.
  for (const name of samples) {
    const sample={...minimal(name),...bright,pose:'Proud'};
    function landmarks(look) {
      paint(look,267);
      const rgba=c.getImageData(0,0,267,267).data;
      const result=[];
      for(let y=0;y<267;y++) for (let x=0;x<267;x++) {
        const i=(y*267+x)*4;
        if (rgba[i+3]!==255) result.push(i,rgba[i+3]);
        const iris=Math.abs(x-133);
        const eyeY=name.endsWith('frog')?107:123;
        if ((iris>=28&&iris<=36&&y>=eyeY&&y<=eyeY+6)
          ||(iris<=5&&y>=148&&y<=158)) result.push(rgba[i],rgba[i+1],rgba[i+2]);
      }
      return result;
    }
    const bare=landmarks(sample);
    for (const pattern of patterns) {
      const marked=landmarks({...sample,pattern});
      verify(marked.length===bare.length&&marked.every((x,i)=>x===bare[i]),name,pattern,'face overlap');
    }
  }
  // A tiny or pale detail must still have a visible dye after the hair,
  // goggles, horns, paws and larger eyes have been painted over the face.
  for (const [i,name] of samples.entries()) {
    for (const [j,pattern] of choices.pattern.entries()) {
      if (pattern==='Plain') continue;
      const look={...ornate(name,i+j),pattern,hat:'Goggles',pose:'Paws up',marking:'Moss'};
      verify(counts(look,['marking']).marking>0,name,pattern,'with goggles');
    }
  }
  // The second sitter is reflected in Double Take. Reproduce the transform
  // in isolation to check the actual swatch positions, including the Cup.
  function position(look,flip) {
    canvas.width=canvas.height=492;
    if (flip) { c.translate(492,0); c.scale(-1,1); }
    drawChief(c,look,246,246,467); drawn++;
    const pixels=c.getImageData(0,0,492,492).data;
    const result={};
    for(const key of ['leftEye','rightEye','marking']){
      const dye=Number.parseInt(chiefPalette(look)[key].slice(1),16);
      let sum=0,num=0;
      for(let i=0;i<pixels.length;i+=4){
        if (pixels[i+3]!==255||pixels[i]!==dye>>16||pixels[i+1]!==((dye>>8)&255)||pixels[i+2]!==(dye&255)) continue;
        sum+=(i/4)%492-246;num++;
      }
      result[key]=sum/num;
    }
    return result;
  }
  for(const pattern of [...patterns,'Split']) {
    const look={...defaultChief,...bright,pattern,mood:'Grin'};
    const normal=position(look,false),mirror=position(look,true);
    verify(normal.leftEye<0&&mirror.leftEye<0&&normal.rightEye>0&&mirror.rightEye>0,pattern,'swapped eyes');
    verify(Math.abs(normal.marking-mirror.marking)<14,pattern,'mirrored mark');
  }
  function contact(looks,columns,cell=185){
    const page=document.createElement('canvas');
    page.width=columns*cell;page.height=Math.ceil(looks.length/columns)*cell;
    const ink=page.getContext('2d'); ink.fillStyle='#302556';ink.fillRect(0,0,page.width,page.height);
    looks.forEach((look,i)=>drawChief(ink,look,(i%columns+.5)*cell,(Math.floor(i/columns)+.5)*cell,cell*.96));
    return page.toDataURL();
  }
  const sets={
    families:()=>contact(reps.flatMap((name,i)=>[minimal(name),ornate(name,i)]),6,168),
    patterns:()=>contact(choices.pattern.map(pattern=>({...defaultChief,...bright,pattern})),4,221),
    signature:()=>contact([
      ['Red panda','Comet','Sun','Sun','Pool','Grin','Goggles','Pilot','Pool','Wave'],
      ['Axolotl','Swoop','Cobalt','Cobalt','Mango','Smile','Bow','Sailor','Cherry','Tilt'],
      ['Lion','Constellation','Snow','Sky','Violet','Grin','Crown','Dandy','Violet','Proud'],
      ['Tree frog','Petals','Cherry','Moss','Mango','Blep','Flower','Sweater','Cherry','Shy'],
      ['Dragon','Comet','Sun','Cherry','Sun','Smile','None','Knight','Sun','Proud'],
      ['Snowy owl','Swoop','Midnight','Sun','Soda','Amazed','Sprout','Poncho','Moss','Paws up'],
      ['Orca','Constellation','Snow','Pool','Sun','Smile','Bow','Bandana','Cherry','Wave'],
      ['Corgi','Petals','Violet','Matcha','Mango','Grin','Beanie','Hoodie','Sky','Tilt'],
      ['Hare','Comet','Soda','Mango','Violet','Grin','Goggles','Explorer','Mango','Paws up'],
      ['Raccoon','Swoop','Midnight','Sky','Cherry','Blep','Headphones','Racer','Pool','Tilt'],
      ['Luna moth','Constellation','Snow','Moss','Soda','Smile','Witch','Mage','Cobalt','Wave'],
      ['Fennec','Petals','Cherry','Sky','Sun','Smile','None','Dandy','Soda','Shy'],
    ].map(([name,pattern,marking,eyes,rightEye,mood,hat,outfit,dye,pose],i)=>({
      ...lookOf(name),pattern,marking,eyes,rightEye,mood,hat,outfit,dye,pose,
      pupil:choices.pupil[(i+2)%4],tailDye:i%2?rightEye:dye,
    })),4,295),
    tails:()=>contact(choices.tail.slice(0,6).flatMap(tail=>['None','Drake'].map(wings=>({...defaultChief,...bright,tail,wings}))),4,210),
  };
  Object.assign(window,{sets,compare:(look,i,png)=>paint(normalizeChief(look),256,i%3===0?0:i%3===1?1.44:2.6,i%7===4).toDataURL()===png});
  return {drawn,species:species.size,families:reps.length,patterns:choices.pattern.length,issues,reads,sets:Object.keys(sets)};
}

const browser=await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
]});
try {
  const p=await browser.newPage({isolated:true,width:1200,height:800});
  await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
  await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.WebSocket=class extends EventTarget {close(){}send(){}};
    const get=window.fetch;
    window.fetch=(input,options)=>{
      const req=new Request(input,options);
      if(new URL(req.url).origin!==location.origin||req.method!=='GET'||req.url.includes('/__relay/'))
        return Promise.reject(new Error('Offline artwork'));
      return get(req);
    };
  `});
  await p.goto(new URL('/src/fonts.css',base).href);
  const stats=await p.eval('('+exercise.toString()+')()');
  console.log(stats);
  if (shots) {
    await mkdir(shots,{recursive:true});
    for(const name of stats.sets) {
      const png=await p.eval('sets.'+name+'()');
      await writeFile(join(shots,name+'.png'),Buffer.from(png.split(',')[1],'base64'));
    }
  }
  if (baseline) {
    const old=JSON.parse(await readFile(baseline,'utf8'));
    assert.ok(Array.isArray(old)&&old.length>0);
    const failed=[];
    for (let i=0;i<old.length;i+=16) {
      const records=old.slice(i,i+16);
      const flags=await p.eval(JSON.stringify(records)+'.map(({look,png},i)=>compare(look,i+'+i+',png))');
      flags.forEach((ok,j)=>{if(!ok)failed.push({row:i+j,species:records[j].look.species})});
    }
    console.log('Exact matches',old.length-failed.length,'of',old.length);
    assert.deepEqual(failed,[],'Prior portrait pixels changed');
  }
  assert.deepEqual(stats.issues,[]);
  assert.deepEqual(p.exceptions,[]);
} finally {await browser.close()}
process.exit(0);
