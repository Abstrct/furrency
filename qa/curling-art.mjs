// node qa/curling-art.mjs [local Vite origin]. Optional ICE_SHOTS folder.
// Local fixtures only. The app, wallet, game loop and network never start.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {launchChrome} from './lib/cdp.mjs';

const base=new URL(process.argv[2]||'http://127.0.0.1:5193/');
assert(base.protocol==='http:'&&['localhost','127.0.0.1'].includes(base.hostname));
const shots=process.env.ICE_SHOTS;
if(shots)await mkdir(shots,{recursive:true});

async function check(){
  const {makeIce,drawSkater}=await import('/src/art/curling.ts');
  const {shoot,RINKS}=await import('/src/game/curling.ts');
  const {asSpecies,defaultChief}=await import('/src/game/chief.ts');
  const skaters=[
    {...asSpecies(defaultChief,'Fennec fox'),pattern:'Comet',hat:'Beanie',coat:'Honey',eyes:'Sun',rightEye:'Pool'},
    {...asSpecies(defaultChief,'Luna moth'),pattern:'Swoop',coat:'Pearl',hat:'Crown',horns:'Antlers',wings:'Butterfly',ears:'Tall'},
    {...asSpecies(defaultChief,'Tree frog'),pattern:'Plain',coat:'Jade',hat:'None'},
    {...asSpecies(defaultChief,'Snow leopard'),pattern:'Constellation',coat:'Ink',hat:'Witch',eyes:'Pool',rightEye:'Soda',tail:'Ringed'},
  ];
  const shots=[[[0,3],[24,2]],[[0,3],[48,5]],[[-5,5],[5,5]],[[-42,5],[41,5]],[[-3,5],[27,2]],[[-66,5],[66,5]]];
  const rounds=shots.map(([a,b],index)=>{
    const first=shoot(index,{angle:a[0],power:a[1]},[]);
    const second=shoot(index,{angle:b[0],power:b[1]},first.lit);
    if(second.lit.length!==RINKS[index].stars.length)throw Error('Update art fixture for '+RINKS[index].title);
    return [first,second];
  });
  const canvas=(w,h=w)=>{
    const el=document.createElement('canvas');el.width=w;el.height=h;
    return el.getContext('2d');
  };
  const poses=['ready','throw','cheer','miss'];
  const pose=(i,j,c,t)=>drawSkater(c,skaters[i],i%2,poses[j],t);
  function badges(size){
    const c=canvas(4*size);
    const before=JSON.stringify(skaters);
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      c.save();c.translate(j*size,i*size);
      c.scale(size/160,size/160);pose(i,j,c,.69);
      c.restore();
    }
    if(before!==JSON.stringify(skaters))throw Error('Skater changed appearance');
    return c.canvas.toDataURL();
  }
  function state(index,stage){
    const [a,b]=rounds[index];
    const common={index,lit:[],frame:0,won:false,time:0,reduced:false};
    if(stage==='aim')return {...common,preview:a};
    if(stage==='last')return {...common,lit:a.lit,preview:b};
    if(stage==='won')return {...common,lit:b.lit,won:true};
    const frame=Math.min((stage==='impact'?a.hits[0].at+13:(a.banks[0]??38)+9),a.points.length-1);
    return {...common,flight:a,frame,time:a.duration/1000*frame/(a.points.length-1),lit:a.hits.filter(h=>h.at<=frame).map(h=>h.star)};
  }
  const ice=makeIce();
  function grid(stage,size,dpr=1) {
    const c=canvas(size*3,size*2),field=canvas(size*dpr);
    field.scale(size*dpr/600,size*dpr/600);
    for(let i=0;i<6;i++){
      const input=state(i,stage);
      const before=JSON.stringify(input);
      ice.paint(field,input);
      if(Math.abs(field.getTransform().a-size*dpr/600)>.00001)throw Error('Rink transform leak');
      if(JSON.stringify(input)!==before)throw Error('Simulation changed');
      c.drawImage(field.canvas,(i%3)*size,Math.floor(i/3)*size,size,size);
    }
    const pixels=c.getImageData(0,0,size*3,size*2).data;
    for(let i=3;i<pixels.length;i+=4)if(pixels[i]!==255)throw Error('Missing ice');
    return c.canvas.toDataURL();
  }
  const strip=canvas(400);
  strip.scale(2/3,2/3);
  const still={...state(5,'impact'),reduced:true};
  ice.paint(strip,still);
  const a=strip.canvas.toDataURL();
  ice.dispose();
  ice.paint(strip,{...still,time:20});
  if(a!==strip.canvas.toDataURL())throw Error('Reduced-motion art changed while paused');
  ice.paint(strip,state(5,'won'));
  const win=strip.canvas.toDataURL();
  ice.paint(strip,state(5,'won'));
  if(win===a||strip.canvas.toDataURL()!==win)throw Error('Missing or doubled final illustration');
  ice.paint(strip,still);
  if(strip.canvas.toDataURL()!==a)throw Error('Illustration survived Undo');
  const gallery={
    small:()=>grid('aim',200,2),beginnings:()=>grid('aim',480),last:()=>grid('last',400),
    slide:()=>grid('slide',400),celebrate:()=>grid('won',400),impact:()=>grid('impact',400),
    skaters:()=>badges(222),tiny:()=>badges(54),
  };
  window.image=name=>gallery[name]();
  window.profile=(width,dpr)=>{
    const field=canvas(width*dpr),left=canvas(240),right=canvas(240);
    field.scale(width*dpr/600,width*dpr/600);left.scale(1.5,1.5);right.scale(1.5,1.5);
    const stamps={first:[],aim:[],glide:[],pair:[],reveal:[]};
    function time(label,fn){
      const epoch=performance.now();fn();
      stamps[label].push(performance.now()-epoch);
    }
    function flush(c){ c.getImageData(0,0,1,1); }
    for(let i=0;i<6;i++){
      const [f]=rounds[i];
      const current=state(i,'aim');
      time('first',()=>{ice.paint(field,current);flush(field)});
      for(let j=0;j<10;j++){
        current.preview=shoot(i,{angle:2*j,power:5},[]);
        time('aim',()=>ice.paint(field,current));
      }
      for(let j=0;j<=24;j++){
        const frame=Math.floor((f.points.length-1)*(j/24)),lit=f.hits.filter(h=>h.at<=frame).map(h=>h.star);
        const input={...current,frame,lit,time:j/24,flight:f};
        time('glide',()=>ice.paint(field,input));
        if(j%3===0)time('pair',()=>{
          left.clearRect(0,0,160,160);right.clearRect(0,0,160,160);
          pose(1,j%4,left,j/24);pose(3,(j+1)%4,right,j/24);
        });
      }
      const final=state(i,'won');
      time('reveal',()=>ice.paint(field,final));
      flush(field);flush(left);flush(right);
    }
    ice.dispose();
    const summary={};
    for(const name in stamps){
      const a=stamps[name].sort((x,y)=>x-y);
      summary[name]=[.5,.95,1].map(q=>Number(a[Math.ceil(a.length*q)-1].toFixed(2)));
    }
    return summary;
  };
  return Object.keys(gallery);
}
const browser=await launchChrome({gpu:true,extraArgs:[
  '--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']});
try{
  const p=await browser.newPage({isolated:true,width:1280,height:800});
  await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
  await p.send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.WebSocket=class extends EventTarget{close(){}send(){}};
    const get=window.fetch;
    window.fetch=(input,opts)=>{
      const r=new Request(input,opts);
      if(r.method!=='GET'||new URL(r.url).origin!==location.origin||r.url.includes('/__relay/'))throw Error('Offline');
      return get(r);
    };
  `});
  await p.goto(new URL('/src/fonts.css',base).href);
  const keys=await p.eval('('+check.toString()+')()');
  for(const key of keys){
    const png=await p.eval('image('+JSON.stringify(key)+')');
    if(shots)await writeFile(join(shots,key+'.png'),Buffer.from(png.split(',')[1],'base64'));
  }
  for(const [width,dpr,cpu] of [[600,1,1],[300,2,4],[500,2,4]]){
    await p.send('Emulation.setCPUThrottlingRate',{rate:cpu});
    const metrics=await p.eval('profile('+width+','+dpr+')');
    console.log({width,dpr,cpu,median95thMaxMs:metrics});
  }
  assert.deepEqual(p.exceptions,[]);
  assert(p.requests.every(r=>r.method==='GET'&&r.url.startsWith(base.origin+'/')&&!r.url.includes('/__relay/')));
}finally{await browser.close()}
process.exit(0);
