import assert from 'node:assert/strict';
import { canRetry } from '../src/game/actions';
import type { PlayerState } from '../src/game/empire';
import { raidOrders, raidStage, raidWaitLabel, raidWaitText, tripDestination } from '../src/game/raid-orders';
import type { TxJob } from '../src/wallet/queue';

const me={playerId:'1-7',fleetId:'9-7',planetId:'2-7',readHeight:55,readAt:900,
  fleet:{locationId:'2-8',status:'away'},structs:new Map()} as PlayerState;
const rival={...me,playerId:'1-8',planetId:'2-8',fleetId:'9-8',structs:new Map([['5-8',{}]])} as PlayerState;
const message=(name:string,value:Record<string,unknown>={})=>({typeUrl:'/structs.structs.Msg'+name,value});
const move=message('FleetMove',{fleetId:me.fleetId,destinationLocationId:'2-8'});
const attack=message('StructAttack',{operatingStructId:'5-7',targetStructId:['5-8']});
const claim=message('PlanetRaidComplete',{fleetId:me.fleetId});
const rows=[
  ['trip',move],['claim',claim],['attack',attack],['leap',message('StructMove',{structId:'5-7'})],
  ['guard',message('StructDefenseSet',{defenderStructId:'5-9',protectedStructId:'5-7'})],
  ['guard',message('StructDefenseClear',{defenderStructId:'5-9'})],
] as const;
function job(msg:ReturnType<typeof message>,patch:Partial<TxJob>={}):TxJob {
  return {id:msg.typeUrl,account:0,playerId:me.playerId,msgs:[msg],status:'pending',attempts:1,maxAttempts:3,
    label:'',lane:'action',source:'you',createdAt:710,updatedAt:800,...patch};
}

for(const [,msg] of rows) {
  if(msg.typeUrl.endsWith('MsgStructDefenseClear'))continue;
  assert.equal(canRetry(job(msg,{status:'failed',playerId:undefined}),810),false,'no blind retry '+msg.typeUrl);
}

// A fresh pack can be ahead of some receipts and behind others. A failed
// lookup with an unknown outcome is distinct from a confirmed failure.
for(const [kind,msg] of rows) {
  for(const status of ['queued','waiting','signing','pending'] as const) {
    const j=job(msg,{status});
    const state=raidOrders([j],me,rival);
    assert.equal(state[kind],j);
    assert.equal(state.blocking,j);
  }
  const unknown=job(msg,{status:'failed',unknown:{next:500,every:10}});
  assert.equal(raidStage(unknown),'unknown');
  assert.equal(raidOrders([unknown],me).blocking,unknown);
  assert.equal(raidOrders([unknown],rival).blocking,undefined);
  for(const status of ['failed','cancelled'] as const) {
    assert.equal(raidStage(job(msg,{status})),status);
    assert.equal(raidOrders([job(msg,{status})],me).blocking,undefined);
  }
  const landed=job(msg,{status:'success',height:55});
  assert.equal(raidStage(landed),'update');
  assert.equal(raidOrders([landed],me,rival).blocking,undefined);
  assert.equal(raidOrders([landed],{...me,readHeight:54},rival).blocking,landed);
  const delayed=job(msg,{status:'success',height:53,updatedAt:1200});
  assert.equal(raidOrders([delayed],me).blocking,delayed);
  assert.equal(raidOrders([delayed],{...me,readAt:1201}).blocking,undefined);
}

const sent=job(move,{status:'success',height:55});
assert.equal(tripDestination(sent),'2-8');
assert.equal(tripDestination(job(claim)),'');
const here={...me,fleet:{...me.fleet!,locationId:'2-7',status:'onStation'}};
assert.equal(raidOrders([sent],here).trip,sent);
assert.equal(raidOrders([sent],{...here,readHeight:57}).trip,undefined);
const staleRival={...rival,readHeight:54};
const hit=job(attack,{status:'success',height:55});
assert.equal(raidOrders([hit],me,staleRival).attack,hit);
assert.equal(raidOrders([hit],me,{...staleRival,structs:new Map()}).attack,undefined);
const mine=job(claim);
assert.equal(raidOrders([mine,job(move),job(attack)],me).blocking,mine);
assert.equal(raidOrders([job(move),job(attack),mine],me).blocking,mine);
assert.equal(raidOrders([job(message('StructOreMinerComplete')),job(message('PlanetRaidComplete',{fleetId:'9-44'})),
  job(message('FleetMove',{fleetId:'9-44'})),job(attack,{playerId:'1-99'})],me).blocking,undefined);

const waiting=job(move,{status:'waiting',waitReason:'charging 2/5'});
assert.equal(raidStage(waiting),'queued');
assert.equal(raidWaitLabel(waiting),'PULSE 2/5');
assert.equal(raidWaitLabel(waiting,{unlocked:false}),'PAW LOCKED');
assert.equal(raidWaitLabel(waiting,{leader:false}),'OTHER TAB');
assert.equal(raidWaitLabel(waiting,{paused:true}),'PAUSED');
assert.equal(raidStage(job(move,{status:'signing'})),'signing');
assert.equal(raidStage(job(move)),'receipt');
assert.match(raidWaitText(job(move),{unlocked:false}),/receipt/);
const hidden=job(move,{status:'waiting',waitReason:'unexpected private service message'});
assert.doesNotMatch(raidWaitText(hidden)+raidWaitLabel(hidden),/private/);
console.log('Raid orders passed scope, claims, unknown outcomes, delayed receipts and stale pack reads');
