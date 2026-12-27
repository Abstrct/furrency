import { deepStrictEqual as equal } from 'node:assert';
import { raidResult, recentRaid, raidEnding, recentEnding } from '../src/game/raid-result';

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
