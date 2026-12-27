import { strict as assert } from 'node:assert';
import { newHome } from '../src/game/home';
import { kinLine, kinMemory } from '../src/game/personality';
import { denHost, denHello, beeLine, firstDeed } from '../src/game/den-welcome';

import { arrival, denQueue, needsFirstDen } from '../src/game/arrival';

assert(needsFirstDen('1-1', { id:'1-1', planetId:'' }));
assert(!needsFirstDen('1-1', undefined));
assert(!needsFirstDen('1-1', { id:'1-1' }));
assert(!needsFirstDen('1-1', { id:'1-1', planetId:'2-8' }));
assert(!needsFirstDen('1-1', { id:'1-2', planetId:'' }));

const cast = [1, 14, 15];
const home = newHome(), memory = kinMemory();
assert.equal(denHost(home, cast), 1);
for (const id of cast) {
  assert.equal(denHello(id, home, memory), kinLine(id, 'greet'));
  assert.equal(new Set([0, 1, 2].map(i => beeLine(id, i))).size, 3);
  assert.equal(beeLine(id, 3), beeLine(id, 0));
  assert.notEqual(denHello(id, home, { ...memory, play: 1 }), kinLine(id, 'greet'));
}
home.hearts[14] = 11;
home.hearts[15] = 2;
assert.equal(denHost(home, cast), 14);
home.companion = 15;
assert.equal(denHost(home, cast), 15);
assert.equal(denHello(15, home, memory), kinLine(15, 'greet', 1));
home.firstToss = { kin: 1, score: 0 };
assert.match(denHello(1, home, memory), /comic/i);
assert.doesNotMatch(denHello(14, home, memory), /comic|perfect/i);
home.firstToss.score = 15;
assert.match(denHello(1, home, memory), /perfect/i);
const before = JSON.stringify(home);
for (let id = 1; id <= 22; id++) {
  assert(denHello(id, home, memory).length <= 55);
  assert(beeLine(id, 9).length <= 55);
}
assert.equal(JSON.stringify(home), before);
console.log('den: returning hosts, greetings and bee encounters passed');

assert.match(firstDeed(1, true, false), /Scout in Hunt/);
assert.match(firstDeed(14, false, false), /daily dig/);
assert.match(firstDeed(15, true, false), /Howl/);
assert.equal(firstDeed(15, false, true), '');
assert.equal(firstDeed(3, true, false), '');

const fresh = { locked: false, disconnected: false, join: null, den: null };
assert.equal(arrival(fresh), null);
assert.equal(arrival({ ...fresh, locked: true })?.action, 'unlock');
const joining = { index: 0, status: 'running' as const, steps: ['READ'], guildId: '0-1', guildName: 'Cherry', name: 'Pip' };
for (const [step, owner] of [
  ['READ', 'YOUR PAW'], ['ASK CLAN', 'YOUR CLAN'], ['WAIT CLAN', 'WORLD'],
  ['OTHER TAB', 'WORLD'], ['CLAN BUSY', 'YOUR CLAN'],
]) {
  const ticket = arrival({ ...fresh, join: { ...joining, resumed: true, steps: [step] } });
  assert.equal(ticket?.owner, owner);
  assert.equal(ticket?.action, undefined);
}
const joinFailed = { ...joining, status: 'failed' as const };
assert.equal(arrival({ ...fresh, join: joinFailed })?.action, 'join');
assert.match(arrival({ ...fresh, join: { ...joinFailed, error: 'The coven refused you' } })!.detail, /change your name/);
const found = { ...fresh, playerId: '1-1', den: { planetId: '' } };
assert.equal(arrival({ ...found, join: joining })?.action, undefined);
assert.equal(arrival(found)?.action, 'roam');
const seek = { playerId: found.playerId, status: 'pending' as const };
assert.equal(arrival({ ...found, seek })?.owner, 'WORLD');
assert.equal(arrival({ ...found, seek: { ...seek, status: 'signing' } })?.owner, 'YOUR PAW');
assert.equal(arrival({ ...found, seek: { ...seek, status: 'waiting' } })?.owner, 'QUEUE');
assert.equal(arrival({ ...found, seek: { ...seek, playerId: '1-2' } })?.action, 'roam');
const failed = { ...seek, status: 'failed' as const };
assert.equal(arrival({ ...found, seek: failed })?.action, 'roam');
assert.equal(arrival({ ...found, seek: { ...failed, unknown: { next: 30, every: 20 } } })?.action, 'read');
assert.equal(arrival({ ...found, seek: { ...seek, status: 'success' } })?.action, 'read');
assert.equal(arrival({ ...found, den: { planetId: '2-5' }, seek }), null);
assert.equal(denQueue({ status: 'queued' }), 'QUEUED');
assert.match(denQueue({ status: 'waiting', waitReason: 'charging 1/5' }), /PULSE 1\/5/);
assert.equal(denQueue({ status: 'waiting', waitReason: 'next bell' }), 'NEXT BEAT');
assert.equal(denQueue({ status: 'signing' }), 'PAW SIGNING');
assert.match(denQueue({ status: 'pending' }), /WAIT FOR A BEAT/);
assert.equal(denQueue({ status: 'waiting', waitReason: 'something private' }), 'RETRYING');
console.log('den: interrupted clan and first Den progress, no second Roam before confirmation, Kin guidance passed');
