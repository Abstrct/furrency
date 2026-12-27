// node qa/pair-art.mjs [loopback dev server]. Compare both ends of every pose.
import assert from 'node:assert/strict';
import { launchChrome } from './lib/cdp.mjs';
const base=new URL(process.argv[2]||'http://127.0.0.1:5193/');
assert(['localhost','127.0.0.1'].includes(base.hostname),'Use a loopback dev server');
const browser=await launchChrome({gpu:true,extraArgs:[
  '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--disable-background-networking',
]});
try {
  const page=await browser.newPage({width:1200,height:800,isolated:true});
  await page.send('Network.setBlockedURLs',{urls:['https://*','wss://*','*/__relay/*']});
  await page.goto(new URL('/src/fonts.css',base).href);
  const count=await page.eval(`
    const link=document.createElement('link');
    link.rel='stylesheet';link.href='/src/fonts.css';
    await new Promise((resolve,reject)=>{link.onload=resolve;link.onerror=reject;document.head.append(link)});
    await document.fonts.load('72px Comic');
    const {defaultChief,asSpecies}=await import('/src/game/chief.ts');
    const {sampleFriend,captions,poses,backdrops}=await import('/src/game/pairs.ts');
    const {drawPair}=await import('/src/art/pairs.ts');
    const {setBoil,boilStep}=await import('/src/art/ink.ts');
    const canvas=document.createElement('canvas');
    canvas.width=360;canvas.height=240;
    const c=canvas.getContext('2d',{willReadFrequently:true});
    const looks=[sampleFriend.look,defaultChief,
      {...asSpecies(defaultChief,'Jackalope'),hat:'Top hat',wings:'Sprite',dye:'Mango',outfit:'Mage',tail:'Brush'},
      {...asSpecies(defaultChief,'Lion'),hat:'Crown',wings:'Butterfly',dye:'Violet',outfit:'Knight',horns:'Antlers'},
      {...asSpecies(defaultChief,'Axolotl'),hat:'Moon',wings:'Feather',dye:'Sky',outfit:'Sailor',tail:'Plume'},
      {...asSpecies(defaultChief,'Wolf'),hat:'Witch',wings:'Drake',dye:'Cherry',outfit:'Poncho'},
      {...asSpecies(defaultChief,'Luna moth'),hat:'Beanie',dye:'Moss',outfit:'Sweater'},
      {...asSpecies(defaultChief,'Manul'),hat:'Sprout',dye:'Mango',outfit:'Hoodie'}];
    const snapshot=JSON.stringify(looks);
    const text=[], fill=c.fillText.bind(c);
    c.fillText=(...args)=>{text.push(args[0]);fill(...args)};
    let total=0;
    for(const pose of poses.keys()) for(const backdrop of backdrops.keys()) for(const caption of captions.keys()) {
      const i=(pose+backdrop+caption)%4*2;
      const a={look:looks[i],pal:1+total%15}, b={look:looks[i+1],pal:1+total%15};
      text.length=0;
      setBoil(total*5,1);
      const before=boilStep();
      drawPair(c,360,240,a,b,{pose,backdrop,caption,swap:false});
      if(boilStep()!==before) throw Error('Contour animation state leaked');
      const pixels=new Uint32Array(c.getImageData(0,0,360,240).data.buffer);
      setBoil(total*10+2,0);
      drawPair(c,360,240,b,a,{pose,backdrop,caption,swap:true});
      const copy=new Uint32Array(c.getImageData(0,0,360,240).data.buffer);
      if(copy.some((v,j)=>v!==pixels[j])) throw Error('Mismatched reply pixels at '+total);
      if(text.length!==(caption?2:0)||text.some(t=>t!==captions[caption])) throw Error('Unexpected caption');
      total++;
    }
    if(snapshot!==JSON.stringify(looks)) throw Error('Changed a Chief');
    return total;
  `);
  assert.equal(count,72);
  assert.deepEqual(page.exceptions,[]);
  console.log(count+' paired scenes matched across role reversal and line animation, including every matching pal.');
} finally {await browser.close();}
process.exit(0);
