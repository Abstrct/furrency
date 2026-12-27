import assert from 'node:assert/strict';
import { defaultChief, saveChief } from '../src/game/chief';
import { solve } from '../src/game/cup';
import { saveCup, welcomeCup } from '../src/game/cup-shelf';
import { hint, RINKS } from '../src/game/curling';
import { favors, offer } from '../src/game/favors';
import { KIN, newHome, readHome, saveHome, seasons, welcomeHome } from '../src/game/home';
import { carryIce, saveIce } from '../src/game/icebox';
import { errands } from '../src/game/invitations';
import { invite, saveStars, welcomeFestival } from '../src/game/lantern';
import { score, type Costume } from '../src/game/masquerade';
import { readPassport, type Passport, type StopId } from '../src/game/passport';
import { perform, rehearse, welcomeBill } from '../src/game/playbill';
import { capers } from '../src/game/practice';

// Fixture actions may write to the existing game stores. Detect even a
// caught write or network request while opening or re-reading a passport.
const disk = new Map<string,string>(), reads:string[] = [];
let writes = 0, requests = 0, fault = '';
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem(key:string) {
    reads.push(key);
    if (fault==='denied') throw Error('Storage disabled');
    return disk.get(key) ?? null;
  },
  setItem(key:string,value:string) {
    writes++;
    if (fault) throw Error(fault);
    disk.set(key,value);
  },
  removeItem() { writes++; }, clear() { writes++; },
}});
globalThis.fetch = ()=>{ requests++; throw Error('Unexpected fetch'); };

const ids:StopId[] = ['friends','lantern','cup','curling','masquerade','practice'];
const totals = [15,5,6,6,6,9];
const hrefs = new Set(['#/nook/favor','#/lantern','#/cup','#/curling','#/masquerade','#/practice',
  ...errands.map(e=>'#/lantern/'+e.id)]);
const day = (offset=0,hour=12)=>new Date(2026,2,7+offset,hour);
const at = (book:Passport,id:StopId)=>book.stamps.find(s=>s.id===id)!;
const counts = (book:Passport)=>book.stamps.map(s=>s.count);
function open(owner?:string|null,now=day()) {
  const before = writes;
  reads.length = 0;
  const book = readPassport(owner,now);
  assert.equal(writes,before);
  assert.equal(requests,0);
  const scope = owner ?? 'guest';
  assert(reads.every(key=>key.endsWith('.'+scope) || key.includes('.'+scope+'.')));
  assert(!reads.some(key=>key.startsWith('furrency.book.')));
  assert.deepEqual(book.stamps.map(s=>s.id),ids);
  assert.deepEqual(book.stamps.map(s=>s.total),totals);
  assert.equal(book.earned,book.stamps.filter(s=>s.count>0).length);
  assert.equal(book.gold,book.stamps.filter(s=>s.count===s.total).length);
  assert(book.gold===6 || at(book,book.next).level<2);
  for (const s of book.stamps) {
    assert.equal(s.level,s.count===0?0:s.count===s.total?2:1);
    assert(s.count>=0 && s.count<=s.total && Number.isInteger(s.count));
    assert(s.goal.length>5 && s.goal.length<=45 && s.line.length>10 && s.line.length<=55);
    assert(s.title.length<=15 && s.unit.endsWith('s'));
    assert(hrefs.has(s.href),s.href);
  }
  return book;
}

const fresh = open();
assert.equal(fresh.next,'friends');
assert.equal(at(fresh,'friends').href,'#/nook/favor');
assert.match(at(fresh,'friends').goal,/gift for Boulder Boar/i);
assert.deepEqual(counts(fresh),[0,0,0,0,0,0]);
assert.equal(fresh.temporary,false);
assert.deepEqual(open(null,day(90)),fresh);
assert.equal(disk.size,0);
assert.equal(writes,0);

// A seasonal parcel, visitor data and a raid receipt are already present.
// None is evidence of a friendship ribbon or a practice star.
const parcel = seasons[0].id;
disk.set('furrency.nook.v1.guest',JSON.stringify({...newHome(),stamps:[parcel],hosts:{[parcel]:8}}));
disk.set('furrency.book.v1.guest','[{"kind":"raid","height":90,"seized":42}]');
disk.set('furrency.rush.best','9999');
assert.deepEqual(open(),fresh);
const home = readHome();
assert(offer(home,favors[home.companion].prop));
saveHome(home);
const first = open();
assert.equal(first.earned,1);
assert.equal(first.gold,0);
assert.match(at(first,'friends').goal,/Next favor.*Gust Ferret/);
assert.deepEqual(readHome().stamps,[parcel]);
assert.notEqual(at(first,'friends').line,at(fresh,'friends').line);

const wins = ids.map((_,i)=>solve(i)!);
const rinks = RINKS.map((_,i)=>{
  const lead=hint(i,[]);
  return {index:i, shots:[lead,hint(i,[lead])], pass:i%2===0};
});
const costumes = Array.from({length:81},(_,i)=>i.toString(3).padStart(4,'0').split('').map(Number) as Costume);
const grant = (act:number,stars:number)=>costumes.find(c=>score(act,c)===stars)!;
function firstStamps(owner?:string) {
  const room = readHome(owner);
  offer(room,favors[room.companion].prop);
  saveHome(room,owner);
  invite('delivery',owner);
  saveStars(0,1,owner);
  saveCup(0,'12122',owner); // a legal clear below the maximum medal count
  saveIce(rinks[0],owner);
  perform(0,grant(0,2),owner);
}
rehearse(0,grant(0,3));
assert.deepEqual(open(),first);
perform(0,grant(0,1));
assert.deepEqual(open(),first);
firstStamps();
const six = open();
assert.deepEqual(counts(six),[1,1,1,1,1,1]);
assert.equal(six.earned,6);
assert.equal(six.gold,0);
assert(six.stamps.every(s=>s.level===1));
// Rotate through incomplete outings using local days, including a DST
// boundary. An old snapshot stays intact after the suggestion changes.
const seen = new Set<StopId>();
for (let n=0;n<6;n++) {
  const today = open(null,day(n,0));
  assert.deepEqual(today,open(null,day(n,23)));
  assert.deepEqual(today.stamps,six.stamps);
  seen.add(today.next);
}
assert.deepEqual(seen,new Set(ids));
assert.deepEqual(open(null,day(3000)).stamps,six.stamps);
assert(ids.includes(open(null,new Date(NaN)).next));
const actor = '1-981', other = '1-982';
assert.deepEqual(open(actor),fresh);
for (const copy of [welcomeHome,welcomeCup,welcomeFestival,carryIce,welcomeBill]) copy(actor);
assert.deepEqual(open(actor),six);
assert.deepEqual(open(other),fresh);
for (const id of ['','guest','unknown','1-981/private','1-1234567890123456789']) {
  assert.deepEqual(counts(open(id)),counts(fresh));
  assert.equal(reads.length,0);
}

// Genuine paused moves win over an empty choice, independent of date.
saveCup(0,'1',other);
saveIce({index:1,shots:[],pass:true},other);
assert.equal(open(other).next,'cup');
saveIce({index:1,shots:[rinks[1].shots[0]],pass:true},other);
assert.equal(open(other,day(9)).next,'cup');
assert.match(at(open(other),'cup').goal,/Resume duel 1/);
saveCup(0,'',other);
assert.equal(open(other).next,'curling');
assert.match(at(open(other),'curling').goal,/Snow Fox.*2/);
saveIce(rinks[1],other);
assert.equal(open(other).next,'cup');
assert.deepEqual(counts(open(other)),[0,0,0,1,0,0]);
assert.deepEqual(open(),six);

// A whole book can be gilded without a perfect Cup score or a perfect
// costume. Count one stamp for each collection, including the gold ones.
const room = readHome(actor);
room.ribbons = [...KIN];
saveHome(room,actor);
for (const e of errands) invite(e.id,actor);
for (let i=0;i<6;i++) {
  if (i) saveCup(i,wins[i],actor);
  saveIce(rinks[i],actor);
  perform(i,grant(i,2),actor);
}
for (let i=0;i<3;i++) saveStars(i,3,actor);
const gold = open(actor);
assert.deepEqual(counts(gold),totals);
assert.equal(gold.earned,6);
assert.equal(gold.gold,6);
assert(gold.stamps.every(s=>s.level===2 && s.line!==at(six,s.id).line));
assert.equal(at(gold,'lantern').href,'#/lantern');
assert.equal(new Set(ids.map((_,i)=>open(actor,day(i)).next)).size,6);
assert.deepEqual(open(),six);
assert.deepEqual(readHome(actor).stamps,[parcel]);

// Replace one record at a time as another tab could. Every possible
// single hole should give a useful destination, even late in the book.
const slot = (game:string)=>'furrency.'+game+'.v1.'+actor;
function missing(id:StopId,key:string,value?:string) {
  const old = disk.get(key)!;
  assert(old,key);
  if (value===undefined) disk.delete(key); else disk.set(key,value);
  const now = open(actor);
  assert.equal(now.next,id);
  assert.equal(now.gold,5);
  assert.equal(at(now,id).count,at(now,id).total-1);
  disk.set(key,old);
  return at(now,id);
}
for (const pal of KIN) {
  const hole = {...room,ribbons:KIN.filter(i=>i!==pal)};
  const target = missing('friends',slot('nook'),JSON.stringify(hole));
  assert.match(target.goal,pal===room.companion?/Pick a gift/:/Next favor/);
}
// Invitations on the adopted profile can come from its starter record.
for (const e of errands) {
  const key = slot('lantern')+'.'+(e.id==='delivery'?'starter':e.id);
  assert.equal(missing('lantern',key).href,'#/lantern/'+e.id);
}
for (let i=0;i<6;i++) {
  const best = wins.map((w,n)=>n===i?'':w);
  assert(missing('cup',slot('cup'),JSON.stringify({best})).goal.includes('duel '+(i+1)));
  assert(missing('curling',slot('ice')+'.'+i).goal.includes(RINKS[i].title));
  assert(missing('masquerade',slot('playbill')+'.'+i+'.2').goal.includes('act '+(i+1)));
}
for (const [i,chapter] of capers.entries()) {
  const prefix = slot('lantern')+'.'+i;
  disk.set(prefix+'.2','3');
  const target = missing('practice',prefix+'.3');
  assert(target.goal.includes('raid '+(i+1)) && target.goal.includes(String(chapter.par)));
  disk.delete(prefix+'.2');
}
assert.deepEqual(open(actor),gold);

// Forged trophies, winning moves in a draft, doubled ribbons and private
// text must never be promoted into new achievements, URLs or captions.
const bad = '1-983';
disk.set('furrency.nook.v1.'+bad,JSON.stringify({ribbons:[6,6,-1,'3',29],companion:'PRIVATE'}));
disk.set('furrency.cup.v1.'+bad,JSON.stringify({best:['1','999','PRIVATE'],resume:{index:0,moves:wins[0]}}));
disk.set('furrency.ice.v1.'+bad+'.0','377377');
disk.set('furrency.ice.v1.'+bad+'.draft','00377496');
disk.set('furrency.lantern.v1.'+bad+'.starter','{');
disk.set('furrency.lantern.v1.'+bad+'.rush','PRIVATE');
disk.set('furrency.lantern.v1.'+bad+'.0.3','3');
disk.set('furrency.playbill.v1.'+bad+'.0.3','0000');
const damaged = open(bad);
assert.deepEqual(counts(damaged),[1,0,0,0,0,0]);
assert(!JSON.stringify(damaged).includes('PRIVATE'));
assert(!damaged.stamps.some(s=>s.goal.includes('Resume')));

for (const [i,reason] of ['denied','quota'].entries()) {
  const id = '1-'+(990+i);
  fault = reason;
  if (reason==='denied') assert(open(id).temporary);
  firstStamps(id);
  assert.deepEqual(open(id),{...six,temporary:true});
  fault = '';
  firstStamps(id);
  assert.deepEqual(open(id),six);
  assert.deepEqual(open(actor),gold);
}
// One temporary store, including the portrait on the cover, is enough
// to warn this Chief. Recover after their next successful game edit.
const actions:((owner:string)=>void)[] = [
  id=>saveChief({...defaultChief,name:'Pip'},id),
  id=>saveHome({...newHome(),ribbons:[5]},id),
  id=>invite('delivery',id),
  id=>saveCup(0,wins[0],id),
  id=>saveIce(rinks[0],id),
  id=>perform(0,grant(0,2),id),
];
for (const [i,save] of actions.entries()) {
  const id = '1-'+(1010+i);
  fault = 'quota';
  save(id);
  assert(open(id).temporary);
  assert(!open(actor).temporary);
  fault = '';
  save(id);
  assert(!open(id).temporary);
}
assert.equal(requests,0);
console.log('Passport · local days, six first stamps, gold, every missing piece, profile switches and save faults passed.');
