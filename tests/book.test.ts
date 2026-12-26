import { deepStrictEqual as eq, ok } from 'node:assert/strict';
import { memoryOf, mergeBook, readBook } from '../src/game/book';
import { typeUrlOf } from '../src/wallet/encode';

const a = { playerId: '1-10', address: 'local-address', index: 2 };
const fleetId = '9-21', planetId = '2-42', victimPlayerId = '1-22';
const job = (name: string, height: number, value: object, events: {type: string; data: unknown}[] = []) => ({
  account: a.index, signer: a.address, playerId: a.playerId, height, status: 'success' as const,
  msgs: [{typeUrl: typeUrlOf(name), value: { creator: a.address, ...value }}], events,
});
const theft = { type:'EventOreTheft', data:{thiefPlayerId:a.playerId, victimPlayerId, amount:'4'} };
const win = { type:'EventRaid', data:{fleetId, planetId, status:'raidSuccessful'} };
const raid = job('MsgPlanetRaidComplete', 100, { fleetId, proof:'private-proof', nonce:'123' }, [theft, win]);
const page = { kind:'raid', height:100, seized:4 };
eq(memoryOf(raid, a), page);
eq(memoryOf({...raid,events:[{type:theft.type,data:{eventOreTheftDetail:theft.data}}]},a),page);
eq(memoryOf({...raid,events:[{type:win.type,data:{eventRaidDetail:{...win.data,status:3}}}]},a),{...page,seized:0});
eq(memoryOf({...raid,events:[theft,theft]},a),{...page,seized:8});
for (const status of ['queued','pending','failed','cancelled'] as const) eq(memoryOf({...raid,status},a),null);
for (const height of [0,-1,NaN,1.5]) eq(memoryOf({...raid,height},a),null);
eq(memoryOf(raid,{...a,playerId:undefined}),null);
eq(memoryOf(raid,{...a,playerId:victimPlayerId}),null);
eq(memoryOf(raid,{...a,address:'another'}),null);
eq(memoryOf(raid,{...a,index:3}),null);
eq(memoryOf({...raid,signer:undefined},a),null);
eq(memoryOf({...raid,msgs:[]},a),null);
eq(memoryOf({...raid,msgs:raid.msgs.concat(raid.msgs)},a),null);
eq(memoryOf({...raid,events:undefined},a),null);
eq(memoryOf({...raid,events:[]},a),null);
for (const bad of [{ amount:'NaN' },{ amount:-4 },{ thiefPlayerId:'1-99' },{ victimPlayerId:a.playerId },{ victimPlayerId:'oops' }]) {
  eq(memoryOf({...raid,events:[win,{type:theft.type,data:{...theft.data,...bad}}]},a),null);
}
for (const bad of [{status:4},{planetId:''},{fleetId:'9-92'}]) {
  eq(memoryOf({...raid,events:[theft,{type:win.type,data:{...win.data,...bad}}]},a),null);
}
const move = job('MsgFleetMove', 88, {fleetId, destinationLocationId:planetId});
const hit = job('MsgStructAttack', 94, {}, [{type:'EventAttack',data:{attackerPlayerId:a.playerId,attackerStructTypeId:8,eventAttackShotDetail:[{targetPlayerId:victimPlayerId}]}}]);
eq(memoryOf(raid,a,[hit,move]),{...page,kin:8});
eq(memoryOf(raid,a,[hit]),page);
eq(memoryOf(raid,a,[{...hit,height:102},move]),page);
eq(memoryOf(raid,a,[hit,{...move,height:95}]),page);
eq(memoryOf(raid,a,[hit,job('MsgFleetMove',90,{fleetId,destinationLocationId:'2-87'}),move]),page);
const den = job('MsgPlanetExplore', 60, {playerId:a.playerId});
eq(memoryOf(den,a),{kind:'den',height:60,seized:0});
const credit = {type:'EventProduction',data:{action:'credited',production:{required:3},creditedStep:3,payout:true}};
for (const [kind, msg] of [['dig','MsgStructOreMinerComplete'],['forge','MsgStructOreRefineryComplete']]) {
  const j = job(msg,70,{structId:'5-22'},[credit]);
  eq(memoryOf(j,a),{kind,height:70,seized:0});
  eq(memoryOf({...j,events:[{...credit,data:{...credit.data,payout:false}}]},a),null);
}
const saved = mergeBook([null, 1, {}, {...page,kin:8,signer:'private-address'}, {...page,seized:NaN}, {...page, height:104}, page,
  {kind:'den',height:61},{kind:'den',height:60}, {kind:'fiction',height:59}, {...page,height:-4}]);
eq(saved,[{...page,height:104},{...page,kin:8},{kind:'den',height:60,seized:0}]);
eq(mergeBook([...saved,...saved]),saved);
ok(!JSON.stringify(saved).includes('private'));
eq(readBook(null),[]);
console.log('book: personal receipts, raid attribution, milestones and safe replay passed');

// Rehydrate from a settled queue without any wallet or live network.
const { wallet } = await import('../src/wallet/wallet');
const { txq } = await import('../src/wallet/queue');
const { startBook } = await import('../src/game/book');
const offline = new EventTarget(), local = new Map<string,string>();
Object.defineProperty(globalThis, 'window', { value: offline });
Object.defineProperty(globalThis, 'localStorage', { value: {
  getItem: (key: string) => local.get(key) ?? null,
  setItem: (key: string, value: string) => local.set(key, value),
}});
Object.defineProperty(wallet, 'accounts', {value:[a]});
Object.defineProperty(txq, 'jobs', {value:[raid,hit,move,den]});
startBook(); startBook();
const mine = [{...page,kin:8},{kind:'den',height:60,seized:0}];
eq(readBook(a.playerId),mine);
eq(readBook(victimPlayerId),[]);
eq(local.size,1);
eq(JSON.parse([...local.values()][0]),mine);
txq.jobs.length = 0;
const ev = Object.assign(new Event('storage'), {key:[...local.keys()][0]});
offline.dispatchEvent(ev);
eq(readBook(a.playerId),mine);
console.log('book: settled queue backfill survives pruning and a cold read');
