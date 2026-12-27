import assert from 'node:assert/strict';
import { directory, ferryStatus, firstTrip, ports } from '../src/game/ferry';
import { G } from '../src/ui/glyphs';
import { errands, homeward } from '../src/game/invitations';
import { newHome } from '../src/game/home';
import { solve } from '../src/game/cup';

// All storage operations are observed. Fixtures are inserted directly, never
// through a game action. Even a caught attempt to write fails the test.
let writes = 0, blocked = false;
const records = new Map<string, string>();
const reads: string[] = [];
function forbidden():never { writes++; throw Error('Read-only ferry'); }
Object.defineProperty(globalThis, 'localStorage', { value:{
  getItem(k:string) {
    reads.push(k);
    if (blocked) throw Error('Storage unavailable');
    return records.get(k) ?? null;
  },
  setItem:forbidden, removeItem:forbidden, clear:forbidden,
}});
globalThis.fetch = forbidden;
const put = (key:string, value:unknown)=>records.set(key, JSON.stringify(value));
const room = (scope:string)=>'furrency.nook.v1.'+scope;
const village = (scope:string, key:string)=>'furrency.lantern.v1.'+scope+'.'+key;
const cup = (scope:string)=>'furrency.cup.v1.'+scope;

assert.equal(ports.length,7);
assert.equal(new Set(firstTrip).size,3);
for (const port of firstTrip) assert.equal(directory[port].links[0].kind,'solo');
const all = ports.flatMap(port=>directory[port].links);
const routes = all.map(link=>link.href);
assert.equal(new Set(routes).size,routes.length);
for (const port of ports) {
  const d = directory[port];
  assert(d.name.length>0 && d.name.length<=13);
  assert(d.fox.length>10 && d.fox.length<80);
  assert(d.links.length>0 && d.links.length<=(port==='arcade'?7:6));
  for (const link of d.links) {
    assert(link.label && link.label.length<=20 && Object.hasOwn(G,link.icon));
    assert.equal(link.kind==='live',port==='den');
    assert.match(link.href,/^#\/[a-z]+(?:\/[a-z]+)?$/);
  }
}
// These exact routes also exclude ids, saved links and implicit commands.
const expected = [
  'nook','nook/catch','nook/favor','book','passport','chief','masquerade','stickers','pairs/sample','nook/post',
  'lantern', ...errands.map(e=>'lantern/'+e.id), 'cup',
  'arcade','curling','rush','delivery','flowers','arcade/lunch','arcade/mole',
  'practice','rehearsal','kin','kin/spar','glyphs','den','hunt','prowl','glow',
];
assert.deepEqual([...routes].sort(),expected.map(path=>'#/'+path).sort());
assert.deepEqual(all.filter(link=>link.kind==='link').map(link=>link.href),['#/nook/post']);

const fresh = ferryStatus();
assert.deepEqual(ferryStatus(null),fresh);
assert.equal(fresh.next,null);
assert.equal(fresh.pal,8);
assert(!fresh.lit && !fresh.trophy);
blocked = true;
assert.deepEqual(ferryStatus(), fresh);
assert.equal(ferryStatus('1-10').next, null);
blocked = false;
assert.equal(records.size,0);

// Do not assume the presence of a save means an invitation, a won duel
// or a valid way to resume. The pal and public routes are never raw input.
records.set(room('guest'),'{');
records.set(cup('guest'),'[]');
records.set(village('guest','starter'),'[');
assert.deepEqual(ferryStatus(),fresh);
put(room('guest'),{companion:927,hearts:[-9],name:'Private address',title:'https://example.invalid'});
put(cup('guest'),{best:['99999','1','222','123','0','1212123'],resume:{index:0,moves:'0'}});
for (const id of ['rush','mole','delivery','flowers','lunch','0.3']) records.set(village('guest',id),'9');
assert.deepEqual(ferryStatus(),fresh);
records.clear();

const a = '1-164', b = '1-876';
const guest = newHome();
guest.companion=15;
guest.hearts[15]=9999;
put(room('guest'),guest);
put(room(a),{companion:3});
put(room(b),{companion:14});
assert.equal(ferryStatus().pal,15);
assert.match(ferryStatus().hints.nook,/Forge Badger.*9999/);
assert.equal(ferryStatus(a).pal,3);
assert.equal(ferryStatus(b).pal,14);
assert.deepEqual(ferryStatus('bad-profile'),fresh);
assert.deepEqual(ferryStatus('1-876/photos'),fresh);

// Every possible invitation subset targets the next uninvited character
// according to the village's own order. Overrides never mark a visit paid.
for (let mask=0;mask<32;mask++) {
  const invited = errands.filter((_,i)=>mask & (1<<i)).map(e=>e.id);
  for (const {id} of errands) {
    if (invited.includes(id)) records.set(village('guest',id),String(invited.indexOf(id)+1));
    else records.delete(village('guest',id));
  }
  const f = ferryStatus();
  assert.equal(f.lit, mask===31);
  if (mask===0 || mask===31) { assert.equal(f.next,null); continue; }
  assert.equal(f.next?.port,'lantern');
  const selected = homeward(undefined,invited).selected;
  assert.equal(f.next.link.href,'#/lantern/'+errands[selected].id);
  assert.equal(homeward(f.next.link.href.split('/').at(-1),invited).selected,selected);
}

records.set(village(a,'0.3'),'7');
assert.equal(ferryStatus(a).next?.port,'practice');
assert.match(ferryStatus(a).next!.reason,/2/);
assert.match(ferryStatus(a).hints.practice,/3\/9/);
assert(!ferryStatus(a).lit && ferryStatus().lit);
put(village(b,'starter'),{rush:'2',delivery:'1','0.1':'1'});
assert.equal(ferryStatus(b).next?.link.href,'#/lantern/mole');
assert.match(ferryStatus(b).hints.practice,/1\/9/);
put(cup(b),{best:[],resume:{index:0,moves:'11'}});
assert.equal(ferryStatus(b).next?.link.href,'#/cup');
assert.match(ferryStatus(b).next!.reason,/duel 1/i);
put(cup(b),{best:[],resume:{index:0,moves:'222'}}); // stuck, but reversible
assert.equal(ferryStatus(b).next?.port,'cup');
put(cup(b),{best:[],resume:{index:0,moves:'11222'}}); // a win is not a pending duel
assert.equal(ferryStatus(b).next?.port,'lantern');

const wins=Array.from({length:6},(_,i)=>solve(i)!);
put(cup('guest'),{best:wins});
assert(ferryStatus().trophy);
assert.match(ferryStatus().hints.cup,/18\/18/);
put(cup(a),{best:[...wins.slice(0,5),'111111']});
const five=ferryStatus(a);
assert.equal(five.trophy,false);
assert.match(five.hints.cup,/5\/6/);
for (const chapter of [1,2]) records.set(village(a,chapter+'.3'),'7');
assert.equal(ferryStatus(a).next?.port,'cup');
assert.match(ferryStatus(a).next!.reason,/6/);
put(cup(a),[{best:['12122']},{best:['',...wins.slice(1)]}]);
assert(ferryStatus(a).trophy);
assert.match(ferryStatus(a).hints.cup,/17\/18/);
assert.match(ferryStatus(a).next!.reason,/1/);
put(cup(a),{best:wins});
assert.equal(ferryStatus(a).next,null);

const before = [...records];
reads.length=0;
assert.equal(ferryStatus(a).pal,3);
assert(reads.every(key=>key.endsWith(a)||key.includes('.'+a+'.')));
assert.equal(ferryStatus().pal,15);
assert(ferryStatus().lit && ferryStatus().trophy);
assert.equal(ferryStatus(b).pal,14);
assert(!ferryStatus(b).lit && !ferryStatus(b).trophy);
for (const profile of [null,a,b]) {
  const {next} = ferryStatus(profile);
  if (next) assert(directory[next.port].links.includes(next.link) && next.link.kind==='solo');
}
assert.deepEqual([...records],before);
assert.equal(writes,0);
console.log('Cloud Ferry:',routes.length,'fixed routes, 32 invitation states, guest + 2 Chiefs, blocked and corrupt saves passed');
