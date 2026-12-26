import { catchFeedback, catchScore, flight, throwTime } from '../src/game/catch';
import { strict as assert } from 'node:assert';
import { bondName, festival, giveHeart, homeKey, newHome, normalizeHome, readHome, roomFrom, saveHome, shift, welcomeHome } from '../src/game/home';
import { defaultChief, randomChief } from '../src/game/chief';
import { postcard, savedCards, starCard, unpack } from '../src/game/postcards';
import { localStories } from '../src/game/traditions';
import { seasons } from '../src/game/home';
import { welcomeCards } from '../src/game/postcards';

const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v),
} });
assert.equal(homeKey(), 'guest');
assert.equal(homeKey('1-32'), '1-32');
assert.equal(homeKey('1-1.suffix'), 'guest');
for (let round = 0; round < 5; round++) {
  for (const reduced of [false, true]) {
    const d = throwTime(round, reduced);
    assert.equal(catchScore(flight(d * .78, round, reduced).t, reduced), 3);
    assert.equal(catchScore(flight(d, round, reduced).t, reduced), 0);
    assert.match(catchFeedback(0, reduced), /Early/);
    assert.match(catchFeedback(.78, reduced), /Perfect!  \+3/);
    assert.match(catchFeedback(.96, reduced), reduced ? /Got it/ : /Late/);
    assert.match(catchFeedback(1, reduced), /got away/);
  }
}
const room = newHome();
assert.deepEqual(normalizeHome(null), room);
assert.deepEqual(normalizeHome(room), room);
assert.equal(roomFrom({ ...room, companion: 16 }), null);
assert.equal(roomFrom({ ...room, items: Array(500).fill(room.items[0]) }), null);
shift(room.items[0], 200, -1);
assert.equal(room.items[0].x, 92);
assert.equal(room.items[0].y, 52);
giveHeart(room, 8);
assert.equal(bondName(room.hearts[8]), 'Sidekicks');
room.companion = 3;
giveHeart(room);
saveHome(room);
welcomeHome('1-22');
room.title = 5;
saveHome(room);
welcomeHome('1-22');
assert.equal(readHome().title, 5);
assert.equal(readHome('1-22').title, 0);
assert.equal(readHome('1-22').hearts[3], 1);
assert.equal(readHome('1-23').hearts[3], 0);
assert.equal(new Set(Array.from({length: 12}, (_, m) => festival(new Date(Date.UTC(2036,m,1))).id)).size, 12);
const code = postcard(room, defaultChief, 2);
assert.deepEqual(unpack(code), { room: roomFrom(room), look: defaultChief, wish: 2 });
for (let i=0; i<100; i++) {
  const look = randomChief();
  assert.deepEqual(unpack(postcard(room, look))?.look, look);
}
assert(!JSON.stringify(unpack(code)).includes('hearts'));
for (const bad of ['=', 'bad', 'x'.repeat(2200), btoa('{}'), code+'a', postcard(room, defaultChief, -1)]) assert.equal(unpack(bad), null);
assert(starCard(code, null, true));
assert(starCard(code, null, true));
assert.deepEqual(savedCards(), [code]);
assert.deepEqual(savedCards('1-22'), []);
assert(starCard(code, null, false));
assert.deepEqual(savedCards(), []);
assert.equal(starCard('bad', null, true), false);
console.log('home: decor, account isolation, carryover and postcard checks passed');

const storytelling = newHome();
storytelling.firstToss = {kin: 7, score: 15};
storytelling.stamps = seasons.map(f=>f.id);
storytelling.hosts = Object.fromEntries(seasons.map((f,i)=>[f.id,1+i]));
storytelling.companion=14;
const tales = localStories(normalizeHome(storytelling));
assert.equal(tales.length,13);
assert.equal(tales[0].kin,7);
assert.equal(tales[0].lines[2],'15/15');
assert.equal(tales[1].kin,12);
assert.equal(new Set(tales.map(s=>s.key)).size,13);
assert(!normalizeHome({...storytelling, firstToss:{score:-1,kin:999}}).firstToss);
assert(starCard(code, null, true));
welcomeCards('1-12');
assert.deepEqual(savedCards('1-12'),[code]);
assert(starCard(code, '1-12', false));
welcomeCards('1-12');
assert.deepEqual(savedCards('1-12'),[]);
console.log('home: first game, 12 traditions and independent shelf migration passed');
