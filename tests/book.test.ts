import { deepStrictEqual as eq, ok } from 'node:assert/strict';
import { memoryOf, mergeBook, raidNotice, readBook } from '../src/game/book';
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
eq(raidNotice(raid,a),{text:'SNATCH! +4 SHARDS',confirmed:true});
eq(raidNotice({...raid,events:[win]},a),{text:'RAID WON · EMPTY DEN',confirmed:true});
for (const events of [[], undefined, [{type:win.type,data:{...win.data,status:4}}], [{type:theft.type,data:{...theft.data,amount:'?'}}]]) {
  eq(raidNotice({...raid,events},a),{text:'RAID UPDATED · CHECK PROWL',confirmed:false});
}
eq(raidNotice(raid,null).confirmed,false);
eq(raidNotice(raid,{...a,index:9}).confirmed,false);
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
const shelfKey='furrency.book.v1.'+a.playerId;
eq(local.size,2);
eq(JSON.parse(local.get(shelfKey)!),mine);
eq(JSON.parse(local.get('furrency.encounters.v1.'+a.playerId)!),
  [{rival:victimPlayerId,height:100,kind:'won',shards:4}]);
txq.jobs.length = 0;
const ev = Object.assign(new Event('storage'), {key:shelfKey});
offline.dispatchEvent(ev);
eq(readBook(a.playerId),mine);
console.log('book: settled queue backfill survives pruning and a cold read');

import { shelfIndex, ribbonStories } from '../src/game/book-shelf';
import { choicesFor, favors, offer } from '../src/game/favors';
import { KIN, newHome, normalizeHome } from '../src/game/home';
const home = newHome();
eq(ribbonStories(home), []);
for (const id of KIN) {
  home.companion = id;
  const wrong = choicesFor(id).find(n => n !== favors[id].prop)!;
  eq(offer(home, wrong), false);
  eq(offer(home, favors[id].prop), true);
  eq(offer(home, favors[id].prop), false);
  const story = ribbonStories(home)[0];
  eq(story.key, 'favor-' + id);
  eq(story.title, favors[id].title);
  eq(story.kin, id);
  eq(story.gift, favors[id].prop);
  eq(story.lines.length, 4);
  ok(story.lines.every(line => line.length <= 45));
}
const ribbons = ribbonStories(normalizeHome({ ...home, ribbons: [...home.ribbons, 5, 16, null] }));
eq(ribbons.length, 15);
eq(new Set(ribbons.map(s => s.lines[3])).size, 15);
eq(ribbons.map(s => s.kin), [...KIN].reverse());
const long = Array.from({ length: 5_000 }, (_, i) => {
  const memory = { kind: 'raid' as const, height: 4_821_000 + i, seized: i % 7, kin: i % 13 + 1 };
  return { key: 'raid-' + memory.height, stamp: 'My raid', title: memory.seized ? 'Shard rush' : 'Thin air', memory, lead: 0, kin: memory.kin };
});
const index = shelfIndex([...long, ...ribbons.map(s => ({ ...s, stamp:'Friendship ribbon', lead:0 })),
  { key: 'sample', title: 'Royal peril', stamp:'Fiction', lead:1, kin:8 },
  { key: 'meet', title: 'First hello', stamp:'My story', lead:0, kin:3 },
  { key: 'gift-sky', title:'Starfall', stamp:'Tradition', lead:0, kin:2 }]);
eq(index('all', '').length, 5018);
eq(index('pals', '').length, 17);
eq(index('raids', '').length, 5000);
for (const term of ['#4,821,210', '4821210', 'Beat #4,821,210']) eq(index('raids', term), [long[210]]);
eq(index('pals', '4821210'), []);
eq(index('all', 'no such title'), []);
eq(index('pals', 'poets muse').map(s => s.kin), [9]);
eq(index('pals', 'bOuLder boar').map(s => s.key), ['favor-8']);
eq(index('raids', 'empty ferret'), long.filter(s => !s.memory.seized && s.kin === 5));
eq(index('raids', '3 shards'), long.filter(s => s.memory.seized === 3));
eq(index('raids', '1'), []);
console.log('book: all 15 ribbon stories and a searchable 5,000-raid shelf passed');
