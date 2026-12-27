/** A pending join belongs to one address, even if another Paw takes its slot.
 * Every address, signature, endpoint and clock below is a local fixture. */
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { lcd } from '../src/chain/lcd';
import { wallet } from '../src/wallet/wallet';
import { txq } from '../src/wallet/queue';
import { joinGuild } from '../src/game/onboard';
import { readChief, saveChief } from '../src/game/chief';

const guild='0-44', chief='1-408', start='first-paw';
const directory='https://clan.invalid/guild.json', api='https://clan.invalid/api';
const disk=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem:(k:string)=>disk.get(k)??null, setItem:(k:string,v:string)=>disk.set(k,v),
}});
saveChief({...readChief(),name:'Miso'});
let account:{index:number;address:string}|null;
let change='', reads=0, signed=0, posted:string[]=[], assigned:string[]=[], steps:string[]=[];
const switchAt=(stage:string)=>{if(change===stage)account={index:0,address:'replacement-paw'};};
Object.defineProperties(wallet,{
  account:{value:()=>account},
  signMessage:{value:()=>{
    signed++;
    return {address:change==='signer'?'different-signer':account?.address,signature:'fixture',pubkey:'fixture'};
  }},
  setAccount:{value:(_index:number,patch:{playerId:string})=>assigned.push(patch.playerId)},
});
Object.defineProperty(txq,'enqueue',{value:()=>assert.fail('Unexpected order')});
Object.defineProperties(lcd,{
  address:{value:async(address:string)=>{
    assert.equal(address,start);
    reads++;
    const known=change==='known' || reads>1;
    if (change==='removed') account=null;
    else switchAt(reads>1?'poll':known?'known':'lookup');
    return {address,playerId:known?chief:'1-0'};
  }},
  list:{value:async()=>[{id:guild,endpoint:directory}]},
});
globalThis.fetch=async(input,init)=>{
  if (String(input)===directory) {
    switchAt('directory');
    return Response.json({guild:{id:guild,services:{guild_api:api}}});
  }
  assert.equal(String(input),api+'/auth/signup');
  assert.equal(init?.method,'POST');
  posted.push(String(init?.body));
  if (posted.length===1) return Response.json({},{status:429});
  switchAt('response');
  return Response.json({success:true},{status:202});
};

async function run(stage:string) {
  change=stage;
  account={index:0,address:start};
  reads=signed=0;
  assigned=[]; posted=[]; steps=[];
  return joinGuild(0,guild,'test',step=>{
    steps.push(step);
    if(step==='CLAN BUSY' || step==='WAIT CLAN') queueMicrotask(()=>{
      switchAt(step==='CLAN BUSY'?'retry':'wait');
      mock.timers.tick(step==='CLAN BUSY'?10000:2000);
    });
  });
}

mock.timers.enable({apis:['setTimeout']});
try {
  for (const [stage,signs,posts,lookups] of [
    ['known',0,0,1],       // a delayed result already names a Chief
    ['lookup',0,0,1],      // a delayed empty result would trigger signing
    ['removed',0,0,1],     // forgotten without a replacement
    ['signer',1,0,1],      // a different address answered the request
    ['directory',1,0,1],   // signed, but the endpoint is still loading
    ['retry',1,1,1],       // in the busy clan's backoff
    ['response',1,2,1],    // the clan replied after the Paw changed
    ['wait',1,2,1],        // accepted and waiting to poll
    ['poll',1,2,2],        // late confirmation after switching
  ] as const) {
    await assert.rejects(run(stage),/Paw changed/,stage);
    assert.deepEqual([signed,posted.length,reads],[signs,posts,lookups],stage);
    assert.equal(steps.includes('WAIT CLAN'),stage==='wait'||stage==='poll',stage);
    assert.deepEqual(assigned,[],stage+' must not reassign the replacement Paw');
    assert.equal(readChief(chief).name,'Comet',stage+' must not hand off guest progress');
  }
  assert.equal(await run('unchanged'),chief);
  assert.deepEqual([signed,posted.length,reads],[1,2,2]);
  assert.equal(posted[0],posted[1],'The same Paw retries the identical signed request');
  assert.deepEqual(assigned,[chief]);
  assert.equal(readChief(chief).name,'Miso');
} finally { mock.timers.reset(); }
console.log('onboard: changing the Paw stops a stale signup, unchanged Paw retries once and carries guest progress');
