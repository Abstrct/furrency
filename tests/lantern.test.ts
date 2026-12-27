import assert from 'node:assert/strict';
import {
  bestGoals, invite, isInvited, readFestival, saveLantern, saveStars, sessionFestival,
  watchFestival, welcomeFestival, type StopId,
} from '../src/game/lantern';
import { defaultChief } from '../src/game/chief';
import { newHome } from '../src/game/home';
import { postcard, unpack } from '../src/game/postcards';
import { errands, homeward, quietOptions } from '../src/game/invitations';

assert.equal(new Set(errands.map(e=>e.id)).size,5);
assert.equal(new Set(errands.map(e=>e.route)).size,5);
for (const [i,task] of errands.entries()) {
  const options = quietOptions(i);
  assert.equal(new Set(options.map(e=>e.stamp)).size,3);
  assert.equal(options.filter(e=>e.id===task.id).length,1);
  assert.deepEqual(homeward('arrival-'+task.id,[]), {arrival:false, selected:i});
  assert.deepEqual(homeward('arrival-'+task.id,[task.id]), {arrival:true, selected:i});
  assert.deepEqual(homeward(task.id,[task.id]), {arrival:false, selected:i});
}
assert.deepEqual(homeward('arrival-unknown',['delivery']),{arrival:false,selected:1});
assert.deepEqual(homeward(undefined,errands.map(e=>e.id)),{arrival:false,selected:0});

const disk = new Map<string, string>();
const events = new EventTarget();
let deny = false, full = false, delay = false;
const queued: (() => void)[] = [];
const storage = {
  getItem(key: string) {
    if (deny) throw new Error('No access');
    return disk.get(key) ?? null;
  },
  setItem(key: string, value: string) {
    if (full) throw new Error('Quota exceeded');
    if (delay) queued.push(() => disk.set(key, value));
    else disk.set(key, value);
  },
};
Object.defineProperty(globalThis, 'window', { value: events });
Object.defineProperty(globalThis, 'localStorage', { value: storage });
const notify = (key: string | null, storageArea: unknown = storage) =>
  events.dispatchEvent(Object.assign(new Event('storage'), { key, storageArea }));

const fresh = { invited: [], lantern: { shape: 0, color: 0, mark: 0 }, stars: [0, 0, 0] };
const custom = { shape: 2, color: 5, mark: 4 };
const visitor = '1-601', other = '1-6010';
const start = readFestival();
start.invited.push('mole');
start.stars[0] = 3;
start.lantern.color = 5;
assert.deepEqual(readFestival(null), fresh);
for (const id of ['constructor', 'starter', 'arrival-flowers', '0.3']) {
  assert(!invite(id as StopId));
  assert(!isInvited(id as StopId));
}
for (const invalid of [{ shape: 3 }, { color: 6 }, { mark: 5 }, { mark: -1 }, { shape: NaN }, { color: 0.7 }])
  assert(!saveLantern({ ...custom, ...invalid }));
for (const n of [-1, 1.5, 4, NaN]) {
  assert(!saveStars(n, 1));
  assert(!saveStars(1, n));
}
assert(!saveStars(3, 2));
assert(!saveStars(0, 2, undefined, 7));
assert(!saveStars(0, 2, undefined, 6));
assert(saveStars(0, 0));
assert.equal(disk.size, 0);

let updates = 0;
const off = watchFestival(visitor, () => updates++);
assert(invite('lunch'));
assert(invite('mole'));
assert(invite('lunch'));
assert(saveLantern(custom));
assert(saveStars(1, 2));
assert.equal(bestGoals(1), 0);
assert(saveStars(1, 2, null, 3));
assert(saveStars(1, 2, null, 5));
assert([3, 5].includes(bestGoals(1))); // never combine objectives from different raids
assert(saveStars(1, 1));
assert(saveStars(2, 3));
assert.equal(bestGoals(2), 7);
const first = readFestival();
assert.deepEqual(first, { invited: ['lunch', 'mole'], lantern: custom, stars: [0, 2, 3] });
assert.equal(updates, 0);
const oldSize = disk.size;
welcomeFestival(visitor);
assert.equal(disk.size, oldSize + 1); // a single write transfers the whole guest save
assert.equal(updates, 1);
assert.deepEqual(readFestival(visitor), first);
assert.equal(bestGoals(1, visitor), bestGoals(1));
invite('rush', visitor);
invite('flowers');
welcomeFestival(visitor);
assert(isInvited('rush', visitor));
assert(!isInvited('rush'));
assert(!isInvited('flowers', visitor));
assert.deepEqual(readFestival(other), fresh);
invite('delivery', other);
welcomeFestival(other);
assert.deepEqual(readFestival(other), { ...fresh, invited: ['delivery'] });
assert.equal(updates, 2);
const record = [...disk.keys()].find(k => k.includes(visitor + '.starter'))!;
assert(!disk.get(record)!.includes(visitor));
notify(record, {}); notify(record.replace(visitor, other));
assert.equal(updates, 2);
notify(record); notify(null);
assert.equal(updates, 4);
off();
notify(record); invite('delivery', visitor);
assert.equal(updates, 4);

// Simulate two stale readers, then publish their writes in reverse order.
// A later 1-star save must never overwrite a simultaneous perfect score.
const twins = '1-77';
delay = true;
invite('flowers', twins);
saveStars(0, 1, twins);
invite('lunch', twins);
saveStars(0, 3, twins);
saveLantern(custom, twins);
assert.deepEqual(readFestival(twins), fresh);
delay = false;
for (const commit of queued.reverse()) commit();
assert.deepEqual(readFestival(twins), { invited: ['flowers', 'lunch'], lantern: custom, stars: [3, 0, 0] });
assert.equal(bestGoals(0, twins), 7);

// Recovery retries only this scope's unsaved entries. Another window's
// progress, even in the same chapter, stays intact.
const saved = '1-35';
full = true;
assert(invite('mole', saved));
assert(saveLantern(custom, saved));
assert(saveStars(2, 1, saved));
assert(sessionFestival(saved));
assert(!sessionFestival());
full = false;
const prefix = 'furrency.lantern.v1.' + saved + '.';
disk.set(prefix + '2.3', '7');
disk.set(prefix + 'delivery', '1');
assert.equal(bestGoals(2, saved), 7);
assert(invite('mole', saved));
assert(!sessionFestival(saved));
assert.deepEqual(readFestival(saved), { invited: ['delivery', 'mole'], lantern: custom, stars: [0, 0, 3] });
disk.set(prefix + 'starter', '{');
disk.set(prefix + 'design', '999');
disk.set(prefix + '2.3', '3');
disk.set(prefix + 'rush', '0');
assert.deepEqual(readFestival(saved), { ...fresh, invited: ['delivery', 'mole'], stars: [0, 0, 1] });
const familiar = readFestival();
deny = true;
assert.deepEqual(readFestival(), familiar);
assert(invite('rush'));
assert(saveStars(0, 2, undefined, 5));
assert(sessionFestival());
assert(isInvited('rush'));
assert.equal(bestGoals(0), 5);
welcomeFestival('1-5');
assert(sessionFestival('1-5'));
assert.deepEqual(readFestival('1-5'), readFestival());
deny = false;
invite('delivery');
assert(!sessionFestival());
assert.deepEqual(readFestival().stars, [2, 2, 3]);
assert.equal(readFestival().invited.length, 5);

// Visiting a postcard carrying extra local fields cannot transfer or reset
// an invitation, a design or a win. Links only contain the public room.
const before = [...disk.entries()];
const embellished = { ...newHome(), ...readFestival(visitor) };
const plain = postcard(newHome(), defaultChief);
assert.equal(postcard(embellished, defaultChief), plain);
assert(!('invited' in unpack(plain)!.room));
assert(!('stars' in unpack(plain)!.room));
assert(!('lantern' in unpack(plain)!.room));
const injected = JSON.parse(Buffer.from(plain, 'base64url').toString());
injected.push(first);
assert.equal(unpack(Buffer.from(JSON.stringify(injected)).toString('base64url')), null);
assert.deepEqual([...disk.entries()], before);
console.log('Lantern Night: handoff, isolated visits, interleaved saves, best goals and storage recovery passed');
