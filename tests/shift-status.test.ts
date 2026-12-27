import assert from 'node:assert/strict';
import { dayLeft, glowGap, outstanding, orderNotice, workNotice } from '../src/game/shift-status.ts';
import type { TxJob } from '../src/wallet/queue.ts';

const base = {playerId:'1-1',status:'waiting',waitReason:'charging 1/5'} as TxJob;
assert.equal(dayLeft(-1),'RESETTING');
assert.equal(dayLeft(59),'<1M LEFT');
assert.equal(dayLeft(3600),'1H LEFT');
assert.equal(dayLeft(7199),'1H 59M LEFT');
for (const [kind,name,id] of [
  ['call','BuildInitiate',14],['wake','Activate','5-3'],['claim','OreMinerComplete','5-3'],
  ['claim','OreRefineryComplete','5-3'],['claim','BuildComplete','5-3'],
] as const) {
  const job:TxJob = {...base,msgs:[{typeUrl:'/test.MsgStruct'+name, value:{structId:'5-3',structTypeId:'14'}}]};
  const find = (patch:Partial<TxJob>) => outstanding([{...job,...patch}],'1-1',kind,id,35);
  assert(find({}));
  assert(!find({playerId:'1-2'}));
  assert(!find({status:'failed'}));
  assert(find({status:'failed',unknown:{next:30,every:3}}));
  assert(find({status:'success',height:36}));
  assert(!find({status:'success',height:35}));
  assert(!outstanding([job],'1-1',kind,kind==='call'?15:'5-4',35));
}
assert.match(orderNotice(base).title, /PULSE 1\/5/);
assert.equal(orderNotice({...base,status:'pending'}).title,'SENT');
assert(!orderNotice({...base,waitReason:'sensitive details'}).title.includes('sensitive'));
const device = {leader:true, unlocked:true, enabled:true, autoSubmit:true, working:true, ready:false, sending:false, finished:false, blocked:false};
const status = (patch:Partial<typeof device>) => workNotice({...device,...patch}).title;
assert.equal(status({}),'HOWLING HERE');
assert.equal(status({enabled:false}),'HOWL PAUSED');
assert.equal(status({leader:false}),'ANOTHER TAB');
assert.equal(status({unlocked:false}),'PAW LOCKED');
assert.equal(status({sending:true,unlocked:false}),'SENDING');
assert.equal(status({working:false}),'WAITING TO HOWL');
assert.equal(status({finished:true}),'WAITING TO SEND');
const timed = {...device, finished:true, estimate:'~40S', calling:true};
assert.equal(workNotice(timed).title,'WAITING TO SEND · ~40S');
assert.match(workNotice(timed).help,/Call solved.*once confirmed/);
assert.equal(workNotice({...timed,calling:false}).title,'WAITING TO SEND · ~40S');
const arriving = {...timed,finished:false};
assert.equal(workNotice(arriving).title,'HOWLING HERE · ~40S');
assert.equal(workNotice({...arriving,working:false}).title,'WAITING TO HOWL · ~40S');
assert.equal(workNotice({...arriving,calling:false}).title,'HOWLING HERE');
for (const patch of [{blocked:true},{ready:true},{sending:true},{leader:false},{enabled:false},
  {autoSubmit:false},{unlocked:false}]) {
  assert(!workNotice({...timed,...patch}).title.includes('~'),'no stale timer '+JSON.stringify(patch));
  if (!patch.ready) assert(!workNotice({...arriving,...patch}).title.includes('~'));
}
assert.equal(status({finished:true,ready:true}),'READY TO SEND');
assert.equal(status({finished:true,ready:true,blocked:true}),'CLAIM ON HOLD');
assert.equal(status({finished:true,ready:true,autoSubmit:false}),'READY · AUTO CLAIM OFF');
const p = {load:2500n,structsLoad:500n,capacity:3000n,connectionCapacity:300n};
assert.equal(glowGap(p,300),'');
assert.match(glowGap(p,301),/Short by 0\.001/);
assert.match(glowGap({...p,capacity:0n},0),/Short by 2\.7/);
console.log('Shift orders, device work, claim windows and precise Glow gaps passed.');
