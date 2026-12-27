import { strict as assert } from 'node:assert';
import { beastName } from '../src/lore';
import { careFor, collectDeeds, dressKin, friendLine, kinName, pins, quirkOf, readBond, renameKin, temporaryBond, tidyName, unpackBond } from '../src/game/kin-bonds';

const store = new Map<string,string>();
let fault = '';
Object.defineProperty(globalThis, 'localStorage', {configurable:true, value:{
  getItem(key:string) {
    if (fault==='denied') throw Error('denied');
    return store.get(key) ?? null;
  },
  setItem(key:string, value:string) {
    if (fault) throw Error(fault);
    store.set(key,value);
  },
}});

const p='1-123', q='1-456', a='5-101', b='5-102';
const key='furrency.kin.v1.'+p+'.'+a;
store.set('furrency.den.memory.v1.'+p+'.'+a, JSON.stringify({pet:3,play:1,deed:'guard duty',height:30}));
assert.equal(readBond(p,a).pet,3);
assert.equal(readBond(p,a).marks.filter(Boolean).length,1);
assert.equal(kinName(p,a,8),beastName(8));
assert.equal(store.size,1,'read is inert');
assert(renameKin(p,a,'  Chloé  du  Pré '));
assert.equal(kinName(p,a,8),'Chloé du Pré');
assert.equal(kinName(q,a,8),beastName(8));
assert.equal(kinName(p,b,8),beastName(8));
for (const name of ['bad<script>','abc\uFE0F','Angela\u202eTest','hello\nworld','x'.repeat(15),'=a','\u200b','🌊','-','\u0305Hi']) {
  assert.equal(tidyName(name),null);
  assert(!renameKin(p,a,name));
}
assert.equal(kinName(p,a,8),'Chloé du Pré');
assert.equal(tidyName('Ivy-Rose'), 'Ivy-Rose');
assert.equal(tidyName('露娜'), '露娜');
assert.equal(tidyName('Lune\u0301'), 'Luné');
assert(renameKin(p,a,'   '));
assert.equal(kinName(p,a,8),beastName(8));
for (const [owner,id] of [['guest',a],['',a],[p,''],[p,'5-2.3'],['1-3.you',a],[p,'2-3'],['1-0',a],[p,'5-0']]) {
  assert.equal(careFor(owner,id,'pet'),undefined);
  assert(!renameKin(owner,id,'Pup'));
  assert(!dressKin(owner,id,0));
  assert.equal(kinName(owner,id,8),beastName(8));
}
assert.equal(readBond(p,b).pet,0);
assert(!dressKin(p,b,1));
assert.equal(careFor(p,b,'pet')?.pin,1);
assert(dressKin(p,b,0));
assert.equal(careFor(p,b,'play')?.pin,0);
for(let i=2;i<pins.at(-1)!.need;i++) careFor(p,b,'pet');
assert(dressKin(p,b,pins.length-1));
assert.equal(readBond(p,b).play,1);
assert.equal(readBond(p,a).play,1);
assert.notDeepEqual(quirkOf(a),quirkOf(b));
assert.notEqual(friendLine(a,8,'play',2),friendLine(b,8,'play',2));
assert.equal(friendLine(a,8,'play',2),friendLine(a,8,'play',2));

const msg=(name:string,value:Record<string,string>)=>({typeUrl:'/qa.MsgStruct'+name,value});
const attack=msg('Attack',{operatingStructId:a,targetStructId:b});
const guard=msg('DefenseSet',{defenderStructId:b,protectedStructId:a});
const jump=msg('Move',{structId:a});
const mine=msg('OreMinerComplete',{structId:'5-404'});
const job={status:'success',playerId:p,height:50,msgs:[attack,guard,mine]};
const own=(id:string)=>[a,b].includes(id);
for(const skip of [{...job,status:'pending'},{...job,status:'failed'},{...job,playerId:q},{...job,unknown:{}},
  {...job,height:0},{...job,height:4.5},{...job,height:Infinity}]) assert(!collectDeeds(p,[skip],own).size);
assert.deepEqual([...collectDeeds(p,[job,{...job,height:20,msgs:[jump]}],own)],[a,b]);
assert.equal(readBond(p,a).deed,'our last pounce');
assert.equal(readBond(p,b).deed,'guard duty');
assert.deepEqual(readBond(p,a).marks.filter(Boolean).sort(),[20,30,50]);
assert.deepEqual(readBond(p,b).marks.filter(Boolean),[50]);
assert.equal(readBond(q,a).deed,'');
assert(!collectDeeds(p,[job],own).size);
assert.equal(readBond(p,a).pet,3);
const stored=JSON.parse(store.get(key)!);
assert.deepEqual(unpackBond(stored),readBond(p,a));
const copy=readBond(p,a);
copy.marks.fill(10);
assert.deepEqual(readBond(p,a).marks.filter(Boolean).sort(),[20,30,50]);
assert.deepEqual(unpackBond({pet:-2,pin:8,nickname:'<bad>',marks:['3',0,{},-4]}),unpackBond());
// A non-attacking leader still remembers the journey. No guessing from
// the current roster after a succession, a retreat or an incomplete read.
const king='5-555', successor='5-556', fleetId='9-45';
const leader=(id:string)=>id===king;
const squad={type:'EventFleet',data:{id:fleetId,owner:p,commandStruct:king,status:'onStation'}};
const won={type:'EventRaid',data:{fleetId,status:'raidSuccessful'}};
const home={...job,height:80,msgs:[{typeUrl:'/qa.MsgPlanetRaidComplete',value:{fleetId}}],events:[squad,won]};
for (const events of [[],[won],[squad],[squad,won,won],[squad,squad,won],
  [squad,{...won,data:{fleetId,status:'initiated'}}],[won,{...squad,data:{...squad.data,owner:q}}],
  [won,{...squad,data:{...squad.data,id:'9-123'}}]]) assert(!collectDeeds(p,[{...home,events}],leader).size);
assert(!collectDeeds(p,[home],id=>id===successor).size);
const departure={...home,height:70,msgs:[{typeUrl:'/qa.MsgFleetMove',value:{fleetId,destinationLocationId:'2-25'}}],
  events:[{...squad,data:{...squad.data,status:'away'}},{...won,data:{fleetId,status:'initiated',planetId:'2-25'}}]};
const arrival={...home,height:60,msgs:[{typeUrl:'/qa.MsgPlanetExplore',value:{playerId:p}}],events:[squad]};
assert.deepEqual([...collectDeeds(p,[home,departure,arrival],leader)],[king]);
assert.deepEqual(readBond(p,king).marks.filter(Boolean),[60,70,80]);
assert.equal(readBond(p,king).deed,'bringing the pack home');
assert.equal(readBond(p,successor).deed,'');
const id='5-201';
store.set('furrency.kin.v1.'+p+'.'+id,'{broken');
assert.equal(kinName(p,id,14),beastName(14));
assert(renameKin(q,b,'Tinker'));
fault='denied';
assert.equal(careFor(q,b,'pet')?.nickname,'Tinker');
assert(renameKin(p,id,'Dusty'));
assert(temporaryBond(p,id));
assert.equal(kinName(p,id,14),'Dusty');
assert.equal(careFor(p,id,'play')?.play,1);
assert(!temporaryBond(q,id));
fault='quota';
assert(careFor(p,id,'play'));
assert(temporaryBond(p,id));
fault='';
assert.equal(careFor(p,id,'pet')?.play,2);
assert.equal(kinName(p,id,14),'Dusty');
assert(!temporaryBond(p,id));
console.log('Kin bonds: scoped names, earlier memories, distinct same-species care, unlocks, confirmed history and quota recovery passed');
