import { deepStrictEqual as equal } from 'node:assert';
import { raidResult, recentRaid, raidEnding, recentEnding, liveEnding, raidHistory, packPosition } from '../src/game/raid-result';

const thiefPlayerId = '1-10', victimPlayerId = '1-20', fleetId = '9-3', planetId = '2-4';
const read = (...events: Parameters<typeof raidResult>[0]) =>
  raidResult(events, thiefPlayerId, victimPlayerId, fleetId, planetId);
const loot = { thiefPlayerId, victimPlayerId, amount: '7' };
const win = { fleetId, planetId, status: 'raidSuccessful' };
const theft = (data: unknown) => ({ type: 'EventOreTheft', data });
const raid = (data: unknown) => ({ type: 'EventRaid', data });

equal(read(), null);
equal(read(raid(win)), { seized: 0 });
equal(read(raid({ eventRaidDetail: { ...win, status: 3 } })), { seized: 0 });
equal(read(raid({ ...win, status: '3' })), { seized: 0 });
equal(read(theft(loot)), { seized: 7 });
equal(read(theft({ ...loot, amount: '0' })), { seized: 0 });
equal(read(theft({ eventOreTheftDetail: loot }), raid(win), theft({ ...loot, amount: 2 })), { seized: 9 });
equal(read(raid(win), theft({ ...loot, thiefPlayerId: '1-30' }), theft(loot)), { seized: 7 });

const wrongVictim = theft({ ...loot, victimPlayerId: '1-30' });
equal(read(wrongVictim), null);
equal(read(raid(win), wrongVictim), null);
equal(read(wrongVictim, theft(loot)), { seized: 7 });
equal(read(theft({ ...loot, thiefPlayerId: '1-30' })), null);
equal(read(theft({ ...loot, thiefPlayerId: victimPlayerId, victimPlayerId: thiefPlayerId })), null);
for (const wrong of [raid({ ...win, fleetId: '9-99' }), raid({ ...win, planetId: '2-99' })]) {
  equal(read(wrong), null);
  equal(read(theft(loot), wrong), null);
}
for (const status of ['initiated', 'ongoing', 'attackerRetreated', 'attackerDefeated', 'shieldsVulnerable', 4]) {
  equal(read(raid({ ...win, status })), null);
}

equal(read(raid(null), theft({ eventOreTheftDetail: null }), { type: 'EventAttack', data: loot }), null);
equal(raidResult([raid(win)], thiefPlayerId, '', fleetId, planetId), null);
equal(raidResult([raid(win)], thiefPlayerId, victimPlayerId, '', ''), null);
for (const amount of [-1, 0.4, 'oops', '', null, true, Number.MAX_SAFE_INTEGER + 1]) {
  equal(read(theft({ ...loot, amount })), null);
}
const job = { playerId: thiefPlayerId, msgs: [{ typeUrl: '/game.MsgPlanetRaidComplete', value: {} }], status: 'success' as const, updatedAt: 20, height: 450, events: [theft(loot), raid(win)] };
const trip = { ...job, updatedAt: 10, msgs: [{ typeUrl: '/game.MsgFleetMove', value: {} }] };
const restore = (jobs: Parameters<typeof recentRaid>[0], at = 30) => recentRaid(jobs, thiefPlayerId, victimPlayerId, fleetId, planetId, at);
equal(restore([job, trip]), { seized: 7, height: 450 });
equal(restore([trip, job]), { seized: 7, height: 450 });
equal(restore([job, { ...trip, updatedAt: 25, status: 'pending' }]), null);
equal(restore([trip, { ...job, status: 'failed' }]), null);
equal(restore([trip, job], 600_030), null);
console.log('raid-result passed');

const ending = (status: unknown, height = 200) => raidEnding([raid({ eventRaidDetail: { ...win, status } })], height,
  thiefPlayerId, victimPlayerId, fleetId, planetId);
for (const status of [5, '5', 'attackerRetreated']) equal(ending(status), { kind: 'retreat', height: 200 });
for (const status of [1, '1', 'attackerDefeated']) equal(ending(status), { kind: 'defeat', height: 200 });
for (const status of [0, 2, 4, 6, 'ongoing', 'attacker']) equal(ending(status), null);
for (const height of [0, -1, 1.5, Number.NaN]) equal(ending(5, height), null);
equal(ending(3), { kind: 'won', height: 200, seized: 0 });
const back = raid({ ...win, status: 'attackerRetreated' });
equal(read(back, theft(loot)), null);
equal(raidEnding([back], 200, thiefPlayerId, victimPlayerId, '9-4', planetId), null);
equal(raidEnding([back], 200, thiefPlayerId, victimPlayerId, fleetId, '2-9'), null);
const restoreEnd = (jobs: Parameters<typeof recentEnding>[0]) =>
  recentEnding(jobs, thiefPlayerId, victimPlayerId, fleetId, planetId, 40);
const left = { ...trip, height: 459, updatedAt: 25, events: [back] };
equal(restoreEnd([job, left]), { kind: 'retreat', height: 459 });
equal(restoreEnd([job, { ...left, status: 'failed' }]), null);
equal(restoreEnd([job, { ...left, status: 'pending' }]), null);
equal(restoreEnd([job, { ...left, events: [] }]), null);
equal(restoreEnd([{ ...job, events: [raid(win)] }]), { kind: 'won', seized: 0, height: 450 });
equal(restoreEnd([{ ...job, events: [] }]), null);
equal(restoreEnd([{ ...job, updatedAt: 100 }]), null);
console.log('raid-result: empty win, defeat, retreat and unresolved orders passed');

// The live result, a restored receipt and the recap must agree about this
// very trip even when an older reply arrives after a more recent dispatch.
const now = Date.now();
const ours = 'example', home = '2-10';
const p = { playerId: thiefPlayerId, fleetId, planetId: home, address: ours, account: 0,
  fleet: { id: fleetId, owner: thiefPlayerId, status: 'away', locationId: planetId } as NonNullable<Parameters<typeof liveEnding>[2]['fleet']>,
  target: null, readAt: now, readHeight: 250 };
const f = { playerId: victimPlayerId, planetId };
type Receipt = Parameters<typeof recentEnding>[0][number];
function row(msg: string, height: number, value: Record<string,unknown>, events: Receipt['events'] = []): Receipt {
  const createdAt = now - 10_000 + height;
  return { playerId:p.playerId, account:p.account, signer:p.address, status:'success', height, events,
    createdAt, updatedAt:createdAt+1, msgs:[{typeUrl:'/game.Msg'+msg,value:{creator:ours,...value}}] };
}
const travel = (height:number, destinationLocationId = planetId) => row('FleetMove',height,{fleetId,destinationLocationId});
const leave = travel(100);
const collected = row('PlanetRaidComplete',250,{fleetId},[raid(win),theft(loot)]);
const empty = row('PlanetRaidComplete',250,{fleetId},[raid(win)]);
const lost = raid({...win,status:1});
const taken = {kind:'won' as const, seized:7, height:250};
const homeward = {...travel(250,home),events:[back]};
const returned = {kind:'retreat' as const,height:250};
const restoreFresh = (...history:Receipt[]) =>
  recentEnding(history,p.playerId,f.playerId,p.fleetId,f.planetId,now,p);
equal(restoreFresh(leave,collected),taken);
equal(restoreFresh(collected,leave),taken);
equal(restoreFresh(leave,homeward),returned);
equal(restoreFresh(leave,{...travel(250,'2-999'),events:[back]}),null);
equal(restoreFresh(leave,{...collected,playerId:'1-999'}),null);
equal(restoreFresh(leave,{...collected,account:1}),null);
equal(restoreFresh(leave,{...collected,signer:'different'}),null);
equal(restoreFresh(leave,row('PlanetRaidComplete',250,{fleetId,creator:'different'},[raid(win)])),null);
equal(restoreFresh(leave,row('PlanetRaidComplete',250,{fleetId:'9-99'},[raid(win)])),null);
equal(restoreFresh(leave,{...collected,unknown:{next:10,every:5}}),null);
equal(restoreFresh(leave,collected,{...travel(300),status:'pending',height:undefined}),null);
equal(restoreFresh(leave,travel(300),{...collected,updatedAt:now}),null);
equal(restoreFresh(leave,{...collected,updatedAt:now,createdAt:now-1},travel(300)),null);
equal(restoreFresh(leave,{...empty,events:[theft({...loot,thiefPlayerId:'1-91'}),raid(win)]}),null);
for (const events of [[back,lost], [raid(win),back], [back,theft(loot)], [lost,theft(loot)], [raid(win),wrongVictim],
  [raid({...win,status:'ongoing'}),theft(loot)], [raid(win),theft({})], [raid(win),theft({...loot,amount:0.5})]]) {
  equal(raidEnding(events,250,p.playerId,f.playerId,p.fleetId,f.planetId),null);
}
const station = {...p,fleet:{...p.fleet,status:'onStation',locationId:home}};
const events = collected.events!;
equal(liveEnding(events,250,p,f,[leave],249),taken);
equal(liveEnding(events,250,p,f,[leave],250),null);
equal(liveEnding(events,250,p,f,[leave],251),null);
equal(liveEnding(events,250,p,f,[leave,travel(290)],175),null);
equal(liveEnding(events,250,station,f,[leave],175),null);
equal(liveEnding(events,250,station,f,[leave,collected],175,collected),taken);
equal(liveEnding(events,250,station,f,[leave,empty],175,collected),null);
equal(liveEnding(events,250,station,f,[leave,collected],175,{...collected,signer:'alien'}),null);
equal(liveEnding(events,250,{...p,fleet:{...p.fleet,locationId:'2-33'}},f,[leave],175),null);
equal(liveEnding(events,250,{...p,fleet:{...p.fleet,owner:'1-30'}},f,[leave],175),null);
equal(liveEnding(events,250,{...p,target:{Planet:{owner:f.playerId},planetAttributes:{blockStartRaid:'280'}} as NonNullable<Parameters<typeof liveEnding>[2]['target']>},f,[leave],175),null);
equal(liveEnding([lost],250,p,f,[leave],175),{kind:'defeat',height:250});
equal(liveEnding([back],250,station,f,[homeward,leave],175,homeward),returned);
equal(packPosition(p,taken,now),'away');
equal(packPosition(station,taken,now),'home');
equal(packPosition({...station,readHeight:249},taken,now),'checking');
equal(packPosition({...station,fleet:null},taken,now),'checking');
equal(packPosition({...station,readAt:now-120001},taken,now),'checking');
equal(packPosition({...station,readAt:now+10},taken,now),'checking');
equal(packPosition({...station,fleet:{...station.fleet,status:'unknown'}},taken,now),'checking');
equal(packPosition({...station,fleet:{...station.fleet,id:'9-17'}},taken,now),'checking');
equal(packPosition({...station,fleet:{...station.fleet,locationId:planetId}},taken,now),'checking');

const hit = (height:number, who=p.playerId, target=f.playerId) => row('StructAttack',height,{operatingStructId:'5-11'},[
  {type:'EventAttack',data:{eventAttackDetail:{attackerStructId:'5-11',attackerPlayerId:who,
    eventAttackShotDetail:[{targetStructId:'5-20',targetPlayerId:target},{targetStructId:'5-7',targetPlayerId:'1-65'}]}}},
]);
const countered = hit(250);
countered.events!.push(lost);
equal(restoreFresh(leave,countered),{kind:'defeat',height:250});
const shows = (rows:Receipt[]) => raidHistory(rows,p,f,returned).map(e=>e.height);
const guarded = hit(171);
guarded.events!.push(raid({...win,status:6}));
const tripRows = [homeward,hit(116),guarded,hit(205),hit(211,'1-44'),hit(213,p.playerId,'1-44'),
  {...hit(200),status:'failed' as const},hit(116),hit(87),travel(42),travel(96,home),leave,hit(282),
  {...hit(145),playerId:'1-54'}, {...hit(181),signer:'other'}, {...hit(204),account:1}];
equal(shows(tripRows),[116,171,205]);
equal(shows([...tripRows].reverse()),[116,171,205]);
equal(raidHistory([leave,hit(116)],p,f,taken),[{height:116,data:{attackerStructId:'5-11',attackerPlayerId:p.playerId,
  eventAttackShotDetail:[{targetStructId:'5-20',targetPlayerId:f.playerId}]}}]);
equal(shows([hit(110),homeward]),[]);
equal(shows([leave,hit(110),travel(225,'2-80'),homeward]),[]);
equal(shows([leave,hit(111),{...collected,height:185},homeward]),[]);
equal(shows([leave,hit(111),{...countered,height:155},homeward]),[]);
equal(shows([leave,hit(111),{...countered,height:155},travel(190),hit(191),homeward]),[191]);
console.log('raid-result: scoped return log, replay limits, identity, late receipts and pack position passed');

// Claims have priority and can be pruned at the front before the listener runs.
// A genuine callback can bridge this gap but cannot supersede another journey.
const priority = {...collected,id:'howl-1'};
const evictedFrom = [travel(100), hit(107)];
equal(liveEnding(events,250,station,f,evictedFrom,179,priority),taken);
equal(evictedFrom.length,2);
equal(liveEnding(events,250,station,f,[...evictedFrom,empty],179,priority),null);
equal(liveEnding(events,250,station,f,[...evictedFrom,{...priority,status:'pending'}],179,priority),null);
equal(liveEnding(events,250,station,f,[...evictedFrom,travel(290)],179,priority),null);
equal(liveEnding(events,250,station,f,evictedFrom,179,{...priority,events:[]}),null);
equal(liveEnding(events,250,station,f,evictedFrom,179,{...priority,status:'failed'}),null);
equal(liveEnding(events,250,station,f,evictedFrom,179,{...priority,account:3}),null);
equal(liveEnding(events,250,station,f,evictedFrom,179,{...priority,updatedAt:now-700_000,createdAt:now-700_001}),null);
equal(packPosition({...station,readAt:now-10000},taken,now,[collected]),'checking');
equal(packPosition(station,taken,now,[collected]),'home');
equal(recentEnding([priority],p.playerId,f.playerId,p.fleetId,f.planetId,now,
  {...p,fleet:{...p.fleet,locationId:'2-38'}}),null);
console.log('raid-result: priority claim callback after pruning and delayed updates passed');
