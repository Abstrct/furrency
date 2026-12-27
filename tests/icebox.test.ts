import assert from 'node:assert/strict';
import { asSpecies, choices, defaultChief, species, type ChiefLook } from '../src/game/chief';
import { hint, replay } from '../src/game/curling';
import { carryIce, iceDraft, iceLink, openIce, readIce, saveIce, temporaryIce, watchIce, type Draft, type Skate } from '../src/game/icebox';
import { joinGuild } from '../src/game/onboard';
import { wallet } from '../src/wallet/wallet';
import { lcd } from '../src/chain/lcd';

const center={angle:0,power:3}, right={angle:24,power:2};
const partner:ChiefLook={...asSpecies(defaultChief,'Feathertail glider'),horns:'Antlers',
  wings:'Butterfly',name:'Snowdrop',rightEye:'Cherry',marking:'Moss',tailDye:'Pool'};
const opening:Skate={index:0,shots:[center],skaters:[defaultChief]};
const link='s1.01.A2AHCBAAFAAFFAAAAAAA.377';
assert.equal(iceLink(opening),link);
assert.deepEqual(openIce(link),opening);
for(const s of species.keys()) {
  const run:Skate={...opening,skaters:[asSpecies(defaultChief,s)]};
  assert.deepEqual(openIce(iceLink(run)),run,s);
}
for(const [field,options] of Object.entries(choices)) for(const option of options) {
  const run:Skate={...opening,skaters:[{...partner,[field]:option}]};
  assert.deepEqual(openIce(iceLink(run)),run,field+' '+option);
}
const tokens=new Set<string>();
for(let angle=-75;angle<=75;angle++) for(let power=1;power<=5;power++) {
  const run={...opening,shots:[{angle,power}]};
  assert.deepEqual(openIce(iceLink(run)),run);
  tokens.add(iceLink(run));
}
assert.equal(tokens.size,755);
// Send a live game back twice, then a highlight. The recipient derives
// all points from legal throws, even with no storage or account.
const short:Skate={index:0,shots:[center,right],skaters:[partner,defaultChief]};
const turns:Skate={...short,shots:[center]};
for(const shot of [center,center,right]) {
  turns.shots.push(shot);
  const token=iceLink(turns);
  assert(token.length<=60);
  assert.deepEqual(openIce(token),turns);
}
assert.equal(replay(0,openIce(iceLink(turns))!.shots)?.rating,1);
const miss={...short,shots:Array(4).fill(center)};
assert.deepEqual(openIce(iceLink(miss)),miss);
const privateFields={...defaultChief,address:'private',label:'private'};
const hidden={...center,notes:'secret'};
assert.equal(iceLink({...opening,shots:[hidden],skaters:[privateFields]}),link);
for(const bad of [
  {...opening,index:6},{...opening,index:1.5},{...opening,index:-1},
  {...opening,shots:[]},{...opening,shots:[{angle:76,power:1}]},{...opening,shots:[{angle:.1,power:1}]},
  {...opening,shots:[{angle:0,power:0}]},{...opening,shots:[{angle:0,power:6}]},{...opening,shots:Array(1)},
  {...opening,skaters:short.skaters},{...short,skaters:opening.skaters},{...short,shots:[center,right,center]},
  {...opening,skaters:[{...partner,name:'untrusted'}]},{...opening,skaters:[{...partner,species:'__proto__'}]},
]) assert.equal(iceLink(bad as Skate),'');
const highlight=iceLink(short);
for(const bad of [
  undefined,'','s2'+link.slice(2),link+'?',link+'377',link+'0',link+'\n',link.slice(0,-1),
  link.replace('.01.','.02.'),link.replace('.01.','.61.'),link.replace('377','755'),
  link.replace('.A2','.__'),link.replace('AAAA.','AAA_.'),link.replace('.A2','.😺'),
  highlight.replace('.02.','.03.')+'377',highlight.slice(0,-4),link.repeat(5000),
]) assert.equal(openIce(bad),null);

const disk=new Map<string,string>(), events=new EventTarget();
let denied=false, full=false;
const storage={
  getItem(key:string) {
    if(denied) throw Error('denied');
    return disk.get(key) ?? null;
  },
  setItem(key:string,value:string) {
    if(denied || full || blockedSlot===key) throw Error('full');
    disk.set(key,value);
  },
};
let blockedSlot='';
Object.defineProperty(globalThis,'localStorage',{value:storage});
Object.defineProperty(globalThis,'window',{value:events});
const prefix=(id='guest')=>'furrency.ice.v1.'+id+'.';
const blank={best:[0,0,0,0,0,0],draft:null};
const draft:Draft={index:0,pass:true,shots:[center]};
const win={...draft,shots:[center,right]};
const weak={...draft,shots:turns.shots};
assert.deepEqual(readIce(),blank);
assert.deepEqual(saveIce({...short,pass:false}),blank);
for(const bad of [{...draft,shots:[center,right,center]},{...draft,pass:1},{...draft,index:99}])
  assert.deepEqual(saveIce(bad as Draft),blank);
assert.equal(disk.size,0);
assert.equal(saveIce(weak).best[0],1);
assert.equal(saveIce(win).best[0],3);
assert.equal(saveIce(weak).best[0],3);
assert.equal(saveIce({...draft,shots:miss.shots}).draft,null);
assert(!iceDraft());
saveIce({...draft,pass:false,shots:[]});
assert(iceDraft());
assert.deepEqual(readIce().draft?.shots,[]);
saveIce(draft);
const guest=readIce();
assert.deepEqual(guest.draft,draft);
guest.draft!.shots[0].angle=5;
guest.best.fill(0);
assert.equal(readIce().best[0],3);
assert.deepEqual(readIce().draft,draft);
const a='1-11', b='1-22', c='1-33';
let called=0;
const stop=watchIce(a,()=>called++);
// First-Paw notification must arrive after the guest's shelf. Only a
// synthetic, already-associated address is ever looked up.
Object.defineProperty(wallet,'account',{value:(index:number)=>({index,address:'local'})});
Object.defineProperty(lcd,'address',{value:async()=>({playerId:a})});
Object.defineProperty(wallet,'signMessage',{value:()=>assert.fail('unexpected signing')});
let announced=0;
Object.defineProperty(wallet,'setAccount',{value:(_:number,patch:{playerId:string})=>{
  assert.equal(patch.playerId,a);
  assert.deepEqual(readIce(a),readIce());
  announced++;
}});
assert.equal(await joinGuild(0,'local','local'),a);
assert.equal(announced,1);
assert.equal(called,1);
assert.deepEqual(readIce(a),readIce());
assert.deepEqual(readIce(b),blank);
saveIce(weak,b);
carryIce(b);
assert.equal(readIce(b).best[0],1);
assert.equal(readIce(b).draft,null);
const fire=(key:string|null,storageArea:unknown=storage)=>
  events.dispatchEvent(Object.assign(new Event('storage'),{key,storageArea}));
fire(prefix(b)+'0'); fire(prefix(a)+'draft',{});
assert.equal(called,1);
fire(prefix(a)+'draft'); fire(null);
assert.equal(called,3);
stop(); fire(null);
assert.equal(called,3);

// Corrupt drafts, completed games posing as drafts and made-up bests.
for(const bad of ['','001','60755','02000','00377496','00377496377','000x0','00755','0'.repeat(10000)]) {
  disk.set(prefix(a)+'draft',bad);
  assert.equal(readIce(a).draft,null);
  assert.equal(readIce(a).best[0],3);
}
disk.set(prefix(a)+'0','377377');
assert.deepEqual(readIce(a),blank);
assert.equal(saveIce(weak,a).best[0],1);
assert.equal(disk.get(prefix(a)+'0'),'377377377496');

// Pending wins, cleared drafts and profile boundaries survive a quota
// failure. Never replace a better run received while this tab was full.
full=true;
saveIce(draft,a);
assert(temporaryIce(a));
assert.deepEqual(readIce(a).draft,draft);
saveIce({...draft,shots:[center,center,right]},a);
assert.equal(readIce(a).best[0],2);
assert.equal(readIce(a).draft,null);
disk.set(prefix(a)+'0','377496');
assert.equal(readIce(a).best[0],3);
full=false;
saveIce(draft,a);
assert(!temporaryIce(a));
assert.equal(disk.get(prefix(a)+'0'),'377496');
assert.equal(readIce(b).best[0],1);

denied=true;
saveIce(weak,c);
saveIce(draft,c);
assert(temporaryIce(c));
assert.deepEqual(readIce(c).draft,draft);
assert.equal(readIce(c).best[0],1);
assert.equal(readIce().best[0],3);
const first='1-44', returning='1-55';
disk.set(prefix(returning)+'0','377377377496');
carryIce(first); carryIce(returning);
assert.deepEqual(readIce(first),readIce());
assert(temporaryIce(first));
denied=false;
assert.equal(readIce(returning).best[0],1);
assert.equal(readIce(returning).draft,null);
saveIce(draft,first); saveIce(draft,c);
assert(!temporaryIce(first) && !temporaryIce(c));
assert.equal(disk.get(prefix(first)+'0'),'377496');
assert.equal(disk.get(prefix(c)+'0'),'377377377496');

// The lightweight adoption path can be called while a local best is
// awaiting a write. Compare the runs even if an old, damaged one is shorter.
disk.set(prefix()+'0','377377');
full=true;
saveIce(weak);
assert.equal(readIce().best[0],1);
full=false;
carryIce('1-65');
assert.equal(readIce('1-65').best[0],1);
// A better clear from a second tab, on the other hand, takes precedence.
disk.set(prefix()+'0','377496');
carryIce('1-66');
assert.equal(readIce('1-66').best[0],3);

// Store all six wins with one slot unavailable. Other rinks continue
// saving independently. A fresh turn retries the last rejected write.
const six='1-77';
blockedSlot=prefix(six)+'1';
for(let index=0;index<6;index++) {
  const firstShot=hint(index,[]);
  const shots=[firstShot,hint(index,[firstShot])];
  const complete:Skate={index,shots,skaters:[partner,defaultChief]};
  assert.deepEqual(openIce(iceLink(complete)),complete);
  saveIce({index,shots,pass:index%2===0},six);
}
assert(temporaryIce(six));
assert(!disk.has(blockedSlot));
assert.deepEqual(readIce(six).best,[3,3,3,3,3,3]);
blockedSlot='';
saveIce(draft,six);
assert(!temporaryIce(six));
assert(disk.has(prefix(six)+'1'));
disk.set(prefix(six)+'4','002');
assert.deepEqual(readIce(six).best,[3,3,3,3,0,3]);
console.log('Star Curling · curated links, legal replay, profile handoff and save recovery passed.');
