import { strict as assert } from 'node:assert';
import {
  MAX_PROPS, giveHeart, newHome, normalizeHome, place, readHome, replaceHome, roomFrom, saveHome, shift, watchHome, welcomeHome,
} from '../src/game/home';
import { defaultChief } from '../src/game/chief';
import { pinsSessionOnly, postcard, savedCards, shelfKey, starCard, welcomeCards } from '../src/game/postcards';

const store = new Map<string, string>();
const events = new EventTarget();
let blocked = false;
const storage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem(key: string, value: string) {
    if (blocked) throw new Error('quota');
    store.set(key, value);
  },
};
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
Object.defineProperty(globalThis, 'window', { value: events, configurable: true });
const notify = (key: string | null, newValue: string | null = 'stale', storageArea: unknown = storage) =>
  events.dispatchEvent(Object.assign(new Event('storage'), { key, newValue, storageArea }));

// Neither tab has received the other's storage event yet. One finishes a
// toss and opens a present while the other is still playing with the Lion.
const guestKey = 'furrency.nook.v1.guest';
const game = readHome(), den = readHome(null), decor = readHome();
giveHeart(game, 4);
game.pastimes++;
game.record = 15;
game.firstToss = { kin: 8, score: 15 };
game.stamps.push('bloom');
game.hosts.bloom = 8;
game.items.push(place(0, game.items));
assert(saveHome(game));
den.hearts[1]++;
giveHeart(den);
assert(saveHome(den));
assert.equal(den.hearts[8], 5);
assert.equal(den.hearts[1], 1);
assert.equal(den.record, 15);
assert.deepEqual(den.firstToss, game.firstToss);
decor.rug = 2;
decor.companion = 5;
decor.items[0].flip = true;
saveHome(decor);
assert.equal(decor.items.length, 5);
assert.equal(decor.hearts[8], 5);
assert.equal(decor.hosts.bloom, 8);
assert(saveHome(decor)); // repeated saves must never replay a previous increment
const next = readHome();
assert.deepEqual(next, decor);
assert.equal(next.hearts[8], 5);

// Two completed games stack, the first comic, gift host and best survive.
game.pastimes++;
game.stamps.push('nap');
game.hosts.nap = 8;
giveHeart(game, 2);
saveHome(game);
decor.pastimes++;
decor.record = 6;
decor.firstToss = { kin: 5, score: 6 };
decor.stamps.push('nap', 'sky');
decor.hosts.nap = decor.hosts.sky = 5;
giveHeart(decor, 2);
saveHome(decor);
assert.equal(decor.pastimes, 3);
assert.equal(decor.record, 15);
assert.deepEqual(decor.firstToss, { kin: 8, score: 15 });
assert.deepEqual(decor.stamps, ['bloom', 'nap', 'sky']);
assert.deepEqual(decor.hosts, { bloom: 8, nap: 8, sky: 5 });
assert.equal(decor.hearts[8], 7);
assert.equal(decor.hearts[5], 2);
assert.equal(decor.rug, 2);

// Move vs resize, delete vs move, and two flowers of the same kind.
const dragging = readHome(), arranging = readHome();
shift(dragging.items[0], 42, 76);
shift(dragging.items[1], 52, 81);
shift(dragging.items[4], 77, 90);
dragging.title = 5;
arranging.light = 2;
arranging.items[0].size = 2;
arranging.items.splice(3, 1);
arranging.items.splice(1, 1);
arranging.items.push(place(7, arranging.items));
saveHome(arranging);
saveHome(dragging);
assert.equal(dragging.title, 5);
assert.equal(dragging.light, 2);
assert.deepEqual(dragging.items.map(it => it.kind), [4, 5, 0, 7]);
assert.deepEqual(dragging.items[0], { kind: 4, x: 42, y: 76, size: 2, flip: true });
assert.equal(dragging.items[2].x, 77);
const flowers = readHome(), lantern = readHome();
flowers.items.push(place(0, flowers.items));
lantern.items.push(place(2, lantern.items));
saveHome(flowers);
saveHome(lantern);
const gifts = lantern.items.slice(-2);
assert.deepEqual(gifts.map(p => p.kind), [0, 2]);
assert(gifts[0].x !== gifts[1].x || gifts[0].y !== gifts[1].y);
const left = readHome(), right = readHome();
while (left.items.length < MAX_PROPS) left.items.push(place(9, left.items));
right.items.push(place(11, right.items));
saveHome(left);
saveHome(right);
assert.equal(readHome().items.length, MAX_PROPS);
assert.deepEqual(right.items, left.items);

// Scope changes keep the scene object alive without sharing mutable history.
const player = '1-701', key = 'furrency.nook.v1.' + player;
const scene = readHome(player);
let updates = 0;
const stop = watchHome(player, home => { updates++; replaceHome(scene, home); });
assert.equal(updates, 0);
notify(guestKey);
notify(key, 'session', {});
assert.equal(updates, 0);
welcomeHome(player);
assert.equal(updates, 1);
assert.deepEqual(scene, readHome());
giveHeart(scene);
saveHome(scene, player);
assert.equal(updates, 1);
assert.equal(readHome(player).hearts[5], 3);
assert.equal(readHome().hearts[5], 2);
assert.equal(saveHome(scene, null), false);
welcomeHome(player);
assert.equal(updates, 1);
const another = readHome(player);
giveHeart(another);
another.title = 7;
saveHome(another, player);
notify(key); // obsolete event payload, always reload the newest state
assert.equal(updates, 2);
assert.equal(scene.title, 7);
giveHeart(scene);
saveHome(scene, player);
assert.equal(readHome(player).hearts[5], 5);
store.delete(key);
notify(key, null);
assert.deepEqual(scene, newHome());
stop();
notify(key);
assert.equal(updates, 3);

// A transient quota error must not discard progress or replay an increment.
const offline = readHome();
const remote = readHome();
blocked = true;
giveHeart(offline);
assert.equal(saveHome(offline), false);
assert.equal(readHome().hearts[5], 3);
giveHeart(offline);
assert.equal(saveHome(offline), false);
assert.equal(readHome().hearts[5], 4);
blocked = false;
remote.light = 1;
giveHeart(remote);
storage.setItem(guestKey, JSON.stringify(remote)); // another browser document
assert.equal(readHome().hearts[5], 5);
assert(saveHome(offline));
assert.equal(offline.light, 1);
assert.equal(readHome().hearts[5], 5);
replaceHome(scene, readHome());
scene.pastimes = 99999;
scene.hearts[5] = 9999;
assert(saveHome(scene));
offline.pastimes++;
giveHeart(offline);
saveHome(offline);
assert.equal(offline.hearts[5], 9999);
assert.equal(offline.pastimes, 99999);
const end = watchHome(null, home => replaceHome(scene, home));
store.clear();
notify(null, null);
assert.deepEqual(scene, newHome());
end();
console.log('home sync: overlapping progress, decor, migrations, events and quota recovery passed');

// Local fields can be rescued individually. Postcards from other players
// still require the entire room to pass validation.
const broken = { ...newHome(), items: [null, { kind:99 }, place(4, [])], light:-1, title:4, companion:12,
  hearts: [0, 9, '3', -1], ribbons:[5, 5, null, 8], stamps:['nap','not-real','bloom','nap'],
  firstToss:{kin:14,score:3}, pastimes:1 };
assert.equal(roomFrom(broken), null);
const rescued = normalizeHome(broken);
assert.equal(rescued.light, 0);
assert.equal(rescued.title, 4);
assert.equal(rescued.companion, 12);
assert.deepEqual(rescued.items, [place(4, [])]);
assert.deepEqual(rescued.ribbons, [5,8]);
assert.deepEqual(rescued.hearts.slice(0,4), [0,9,0,0]);
assert.deepEqual(rescued.stamps, ['nap','bloom']);
assert.deepEqual(rescued.firstToss, {kin:14,score:3});
assert.deepEqual(normalizeHome({...broken, items:[]}).items, []);
const codes = [0,1,2,3].map(i => postcard(rescued, defaultChief, i));
storage.setItem(shelfKey(), JSON.stringify([...Array(24).fill('broken'), codes[0],codes[0],null,codes[1]]));
assert.deepEqual(savedCards(),codes.slice(0,2));
blocked = true;
assert(starCard(codes[0], null, false));
assert(starCard(codes[2], null, true));
assert(pinsSessionOnly());
assert.deepEqual(savedCards(),[codes[2],codes[1]]);
welcomeCards('1-103');
assert.deepEqual(savedCards('1-103'),savedCards());
blocked = false;
storage.setItem(shelfKey(), JSON.stringify([codes[3],codes[0],codes[1]]));
assert.deepEqual(savedCards(),[codes[2],codes[3],codes[1]]);
assert(starCard(codes[3],null,true));
assert(!pinsSessionOnly());
assert.deepEqual(savedCards(),[codes[3],codes[2],codes[1]]);
blocked = true;
assert(starCard(codes[3], null, false));
blocked = false;
storage.setItem(shelfKey(), JSON.stringify([codes[0],codes[3],codes[2],codes[1]]));
assert.deepEqual(savedCards(),[codes[0],codes[2],codes[1]]);

// If reads alone fail, preserve the existing room until its data can
// be seen again. Later saves add both tabs' edits just once.
storage.setItem(guestKey,JSON.stringify(rescued));
const pending = readHome();
const read = storage.getItem;
storage.getItem = () => { throw new Error('temporarily unreadable'); };
giveHeart(pending);
assert.equal(saveHome(pending),false);
assert.equal(JSON.parse(store.get(guestKey)!).hearts[12],0);
assert.equal(readHome().hearts[12],1);
storage.getItem = read;
const newer = normalizeHome(rescued);
giveHeart(newer,4); newer.rug = 4;
storage.setItem(guestKey,JSON.stringify(newer));
assert(saveHome(pending));
assert.equal(readHome().hearts[12],5);
assert.equal(readHome().rug,4);
console.log('storage recovery: malformed decor, invalid pins, quota and temporary read failures passed');
