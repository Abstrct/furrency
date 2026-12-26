import assert from 'node:assert/strict';
import { choicesFor, favors, nextPal, offer } from '../src/game/favors';
import { KIN, MAX_PROPS, newHome, normalizeHome, PROPS, readHome, roomFrom, saveHome, welcomeHome } from '../src/game/home';
import { defaultChief } from '../src/game/chief';
import { postcard, unpack } from '../src/game/postcards';

const storage = new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem:(key:string)=>storage.get(key)??null, setItem:(key:string,value:string)=>storage.set(key,value),
}});
const all = newHome();
assert.equal(nextPal(all),8);
while (all.items.length < MAX_PROPS) all.items.push({...all.items[0]});
assert.equal(new Set(Object.values(favors).map(f=>f.prop)).size,15);
for (const id of KIN) {
  all.companion = id;
  const before = roomFrom(all);
  const opts = choicesFor(id);
  assert.equal(new Set(opts).size,3);
  assert(opts.every(i=>PROPS[i]));
  assert(opts.includes(favors[id].prop));
  for (const wrong of favors[id].others) assert(!offer(all,wrong));
  assert(offer(all,favors[id].prop));
  assert(!offer(all,favors[id].prop));
  assert.deepEqual(roomFrom(all),before);
  assert(!('ribbons' in unpack(postcard(all,defaultChief))!.room));
}
assert.equal(nextPal(all),undefined);
assert.deepEqual(normalizeHome({...all,ribbons:[1,1,2.5,0,16,{},'1',3]}).ribbons,[1,3]);
assert.deepEqual(normalizeHome({...all,ribbons:null}).ribbons,[]);
const a=readHome(), b=readHome();
offer(a,favors[8].prop);
b.companion=5;
offer(b,favors[5].prop);
saveHome(a);
saveHome(b);
welcomeHome('1-7');
assert.deepEqual(readHome('1-7').ribbons,[8,5]);
assert.deepEqual(readHome('1-8').ribbons,[]);
console.log('favors: all 15 wishes, full room, import, cross-tab merge and guest carryover passed');
