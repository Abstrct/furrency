import assert from 'node:assert/strict';
import { gateProgress, rememberGuest } from '../src/screens/gate-progress';
import { newHome, readHome, saveHome } from '../src/game/home';
import { defaultChief, saveChief, saveLocks, saveLooks } from '../src/game/chief';
import { invite, saveLantern, saveStars } from '../src/game/lantern';
import { postcard, starCard } from '../src/game/postcards';

const memory = new Map<string,string>();
let blocked = false;
Object.defineProperty(globalThis, 'localStorage', {value:{
  getItem(key:string) {
    if (blocked) throw Error('storage unavailable');
    return memory.get(key) ?? null;
  },
  setItem(key:string, value:string) {
    if (blocked) throw Error('storage unavailable');
    memory.set(key, value);
  },
}});

const fresh = gateProgress();
assert.equal(fresh.returning, false);
assert.equal(fresh.name, null);
assert.equal(memory.size, 0);
memory.set('furrency.rush.best','500');
memory.set('furrency.nook.v1.guest','{');
memory.set('furrency.chief.v1.guest','{"name":"unknown nickname"}');
assert.deepEqual(gateProgress(), fresh);
saveChief(defaultChief);
saveHome(newHome());
assert.deepEqual(gateProgress(), fresh);

for (const change of [
  rememberGuest,
  () => saveChief({...defaultChief, name:'Ziggy'}),
  () => saveChief({...defaultChief, hat:'None'}),
  () => saveLocks(new Set(['coat'])),
  () => saveLooks([defaultChief]),
  () => saveStars(0, 1),
  () => saveLantern({shape:0, color:1, mark:0}),
  () => starCard(postcard(newHome(), defaultChief), null, true),
  ...[{rug:2}, {items:[]}, {ribbons:[8]}, {companion:14}, {stamps:['bloom']}, {pastimes:1}]
    .map(fields => () => saveHome(Object.assign(readHome(),fields))),
]) {
  memory.clear();
  assert.deepEqual(gateProgress(), fresh);
  change();
  assert(gateProgress().returning);
  assert.deepEqual(gateProgress('1-5'), fresh);
}
memory.clear();
invite('delivery');
assert.equal(gateProgress().count, 1);
assert.deepEqual(gateProgress().missing, [3,14,15,8]);
for (const id of ['flowers', 'mole', 'lunch', 'rush'] as const) invite(id);
assert.deepEqual(gateProgress().missing, []);
saveChief({...defaultChief, name:'Miso'}, '1-99');
assert.equal(gateProgress('1-99').name, 'Miso');
assert.equal(gateProgress('1-99').count, 0);
assert.equal(gateProgress().name, null);
blocked=true;
assert.equal(rememberGuest(),false);
assert(gateProgress().returning);
saveChief({...defaultChief,name:'Bean'}, '1-7');
invite('mole','1-7');
assert.equal(gateProgress('1-7').name, 'Bean');
assert.deepEqual(gateProgress('1-7').missing,[5,3,15,8]);
assert.deepEqual(gateProgress('1-8'), fresh);
console.log('gate: solo progress, untouched saves, partial villages, blocked storage and profile isolation passed');
