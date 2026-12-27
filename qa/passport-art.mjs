// node qa/passport-art.mjs [local Vite origin]. PASS_SHOTS saves the proof sheets.
// Render synthetic books in isolation. Never boot the shell or open a session.
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {launchChrome} from './lib/cdp.mjs';

const base=new URL(process.argv[2]||'http://127.0.0.1:5193/');
assert(base.protocol==='http:'&&['localhost','127.0.0.1'].includes(base.hostname));
const shots=process.env.PASS_SHOTS;
if(shots)await mkdir(shots,{recursive:true});

async function proof(onlyDies){
  const {drawHolder,drawStamp}=await import('/src/art/passport.ts');
  const {defaultChief,asSpecies}=await import('/src/game/chief.ts');
  const ids=['friends','lantern','cup','curling','masquerade','practice'];
  const cast=[
    defaultChief,
    {...asSpecies(defaultChief,'Fennec'),name:'Pip',hat:'Goggles',pattern:'Comet',mood:'Grin',rightEye:'Cherry'},
    {...asSpecies(defaultChief,'Feathertail glider'),name:'Snowdrop',hat:'Crown',ears:'Tall',horns:'Antlers',wings:'Butterfly',outfit:'Mage',mood:'Grin',scene:'Cosmos'},
    {...asSpecies(defaultChief,'Tree frog'),name:'Bubbles',outfit:'Sailor',hat:'None',dye:'Matcha',scene:'Mint'},
    {...asSpecies(defaultChief,'Honduran white bat'),name:'Pumpkin',pose:'Paws up',wings:'Drake',outfit:'Poncho',hat:'Witch',dye:'Violet',scene:'Sorbet'},
    {...asSpecies(defaultChief,'Snow leopard'),name:'Cinder',eyes:'Sky',rightEye:'Soda',pattern:'Swoop',marking:'Mango',hat:'Flower',outfit:'Dandy',pose:'Shy',dye:'Soda',scene:'Sakura'},
  ];
  const before=JSON.stringify(cast);
  function surface(w,h=w){
    const el=document.createElement('canvas');el.width=w;el.height=h;
    return el.getContext('2d',{willReadFrequently:true});
  }
  const gallery={};
  let checked=0,decoded=0;
  function proofSheet(size){
    const sheet=surface(6*size,4*size);
    sheet.fillStyle='#fff0d1';sheet.fillRect(0,0,6*size,3*size);
    sheet.fillStyle='#085658';sheet.fillRect(0,3*size,6*size,size);
    const die=surface(size);
    const scale=size/300;
    die.scale(scale,scale);
    const printed=new Set(),levels=[];
    for(let row=0;row<4;row++)for(let i=0;i<6;i++) {
      die.clearRect(0,0,300,300);
      if(row<3)drawStamp(die,ids[i],row);
      else drawHolder(die,cast[i],i===5?6:i);
      const m=die.getTransform();
      if(Math.abs(m.a-scale)>.00001||m.e||m.f||die.getLineDash().length)throw Error('Stamp context leak');
      const alpha=die.getImageData(0,0,size,size).data;
      let painted=0;
      for(let j=0;j<alpha.length/4;j++)if(alpha[j*4+3]){
        if(j<size||j>=size*(size-1)||j%size===0||j%size===size-1)throw Error('Edge cut at '+[row,ids[i],size,j]);
        painted++;
      }
      if(painted<size*size*.38)throw Error('Missing stamp');
      if(row<3) {
        // In grayscale the unearned die is pale, and a gilded nameplate
        // reverses the bright letters of the first ink impression.
        function shade(top,end,left=79,right=221){
          let sum=0,n=0;
          for(let y=Math.floor(scale*top);y<scale*end;y++){
            for(let x=Math.ceil(scale*left);x<scale*right;x++){
              const j=4*(y*size+x);
              sum+=.213*alpha[j]+.715*alpha[j+1]+.072*alpha[j+2];
              n++;
            }
          }
          return sum/n;
        }
        if(row===0)levels[i]=shade(75,183);
        else if(row===1){
          if(levels[i]-shade(75,183)<32)throw Error('Weak ink contrast at '+ids[i]);
          levels[i]=shade(220,239,71,77);
        }else if(shade(220,239,71,77)-levels[i]<64)throw Error('Weak foil contrast at '+ids[i]);
      }
      if(size===78)printed.add(die.canvas.toDataURL());
      sheet.drawImage(die.canvas,size*i,size*row);
      checked++;
    }
    if(size===78&&printed.size!==24)throw Error('Repeated design');
    return sheet.canvas;
  }
  gallery.small=proofSheet(78);
  gallery.plates=proofSheet(264);
  proofSheet(384);
  const grey=surface(6*78,4*78);grey.filter='grayscale(100%)';grey.drawImage(gallery.small,0,0);
  gallery.grey=grey.canvas;
  if(!onlyDies){
    const css=document.createElement('link'); css.rel='stylesheet';css.href='/src/fonts.css';
    await new Promise((resolve,reject)=>{css.onload=resolve;css.onerror=reject;document.head.append(css)});
    await Promise.all(['Comic','Titles','Signs'].map(name=>document.fonts.load('80px '+name)));
    await document.fonts.ready;
    const {passportPrint}=await import('/src/art/passport-print.ts');
    const titles=['Friendship','Lantern Night','Moonberry Cup','Star Curling','Masquerade','Raid Practice'];
    const totals=[15,5,6,6,6,9],units=['ribbons','invitations','rivals','rinks','acts','stars'];
    const sheet=surface(1440,960);
    sheet.imageSmoothingQuality='high';
    for(const [i,counts] of [[0,0,0,0,0,0],[2,5,0,3,6,0],[15,4,6,1,6,8],totals].entries()){
      const stamps=ids.map((id,j)=>({
        id,title:titles[j],total:totals[j],count:counts[j],unit:units[j],
        level:counts[j]===totals[j]?2:counts[j]?1:0,
        href:'ignored',line:'ignored',goal:'ignored',
      }));
      const book={stamps,next:ids[i],earned:stamps.filter(s=>s.level).length,
        gold:stamps.filter(s=>s.level===2).length,temporary:i===1};
      const copy=JSON.stringify(book);
      const chief=cast[[0,1,4,2][i]];
      const c=passportPrint(chief,book);
      if(c.width!==2400||c.height!==1600)throw Error('Unexpected print size');
      const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      for(let j=3;j<pixels.length;j+=4)if(pixels[j]!==255)throw Error('Transparent page');
      if(JSON.stringify(book)!==copy)throw Error('Book modified');
      if(i===1) {
        // The suggested destination, routes and storage state are private.
        const altered={...book,next:'practice',temporary:false,stamps:book.stamps.map(s=>
          ({...s,goal:'no sharing',href:'#/test',line:'private'}))};
        const other=passportPrint(chief,altered);
        const out=other.getContext('2d').getImageData(0,0,c.width,c.height).data;
        for(let j=0;j<pixels.length;j++)if(pixels[j]!==out[j])throw Error('Private fields changed print');
        other.width=0;
      }
      const png=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
      const image=await createImageBitmap(png);
      if(image.width!==2400||image.height!==1600)throw Error('PNG decode failed');
      image.close();decoded++;
      sheet.drawImage(c,i%2*720,Math.floor(i/2)*480,720,480);
      gallery['book'+i]=c;
    }
    gallery.books=sheet.canvas;
  }
  if(before!==JSON.stringify(cast))throw Error('Chief changed');
  window.image=key=>gallery[key].toDataURL();
  return {checked,decoded,keys:Object.keys(gallery)};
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
  const {checked,decoded,keys}=await p.eval('('+proof.toString()+')('+!!process.env.DIES_ONLY+')');
  if(shots)for(const key of keys){
    const png=await p.eval('image('+JSON.stringify(key)+')');
    await writeFile(join(shots,key+'.png'),Buffer.from(png.split(',')[1],'base64'));
  }
  assert.deepEqual(p.exceptions,[]);
  assert(p.requests.every(r=>r.method==='GET'&&r.url.startsWith(base.origin+'/')&&!r.url.includes('/__relay/')));
  console.log({checked,decoded,keys});
}finally{await browser.close()}
process.exit(0);
