// node --import tsx qa/visits.mjs [base-url] — private browser profiles, synthetic postcards.
import assert from 'node:assert/strict';
import { launchChrome, sleep } from './lib/cdp.mjs';
import { newHome } from '../src/game/home.ts';
import { defaultChief, choices } from '../src/game/chief.ts';
import { postcard } from '../src/game/postcards.ts';
const app = process.argv[2] || 'http://127.0.0.1:5193/';
const cards = choices.name.map((name,i) => postcard({...newHome(), title:i%8,companion:1+i%15}, {...defaultChief, name}));
const browser = await launchChrome({gpu:true});
try {
  for (const [width,height] of [[390,844],[568,320],[320,568],[1340,830]]) {
    const mobile=width<800;
    const p=await browser.newPage({isolated:true,width,height});
    await p.setViewport(width,height,{mobile,scale:1});
    await p.send('Network.setBlockedURLs',{urls:['https://*','wss://*']});
    const read=()=>p.eval('JSON.parse(localStorage.getItem("furrency.shelf.v1.guest"))');
    await p.goto(app+'#/nook');
    const wait=sel=>p.waitFor('!!document.querySelector('+JSON.stringify(sel)+')',{timeout:7500});
    await wait('.nk-pal');await sleep(600);
    await p.eval('localStorage.setItem("furrency.shelf.v1.guest",'+JSON.stringify(JSON.stringify(cards))+')');
    async function tap(sel) {
      await wait(sel);
      const [x,y,ready] = await p.eval(`const el=document.querySelector(${JSON.stringify(sel)});el.scrollIntoView({block:"center",behavior:"instant"});const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2; return [x,y,el.contains(document.elementFromPoint(x,y))]`);
      assert(ready,sel+' was covered at '+width);
      if(mobile) {
        await p.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
        await sleep(32);
        await p.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      } else await p.click(x,y);
      await sleep(120);
    }
    await tap('[aria-label="Post"]');
    await tap('.nk-content [type=search]');
    await p.type('Ziggy');
    assert.equal(await p.eval('document.querySelectorAll(".nk-saved").length'),1);
    assert(await p.eval('document.querySelector(".nk-content").scrollWidth <= document.querySelector(".nk-content").clientWidth'));
    await tap('.nk-saved button[aria-label^="Move "]');
    assert.equal((await read())[0],cards.at(-1));
    await tap('.nk-saved button[aria-label^="Remove "]');
    assert.equal((await read()).length,23);
    await tap('[aria-label="Undo unpin"]');
    assert.equal((await read())[0],cards.at(-1));
    await tap('.nk-saved a');
    await wait('[aria-label="Unpin"]');
    assert.equal(await p.eval('location.hash'),'#/visit/'+cards.at(-1));
    assert.deepEqual(p.exceptions,[]);
    await p.close();
    console.log('24 pinned visits, find, reorder, undo, visit passed at',width);
  }
} finally { await browser.close(); }
process.exit(0);
