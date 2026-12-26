import { strict as assert } from 'node:assert';
import { newHome } from '../src/game/home';
import { kinLine, kinMemory } from '../src/game/personality';
import { denHost, denHello, beeLine } from '../src/game/den-welcome';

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
