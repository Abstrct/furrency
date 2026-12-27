import assert from 'node:assert/strict';
import { billTemporary, perform, readBill, rehearse, welcomeBill, type Playbill } from '../src/game/playbill';
import { score, type Costume } from '../src/game/masquerade';
import { joinGuild } from '../src/game/onboard';
import { wallet } from '../src/wallet/wallet';
import { lcd } from '../src/chain/lcd';

const disk = new Map<string,string>();
const prefix = 'furrency.playbill.v1.';
const key = (id:string) => prefix+id+'.';
let denied=false, full=false;
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem(name:string) {
    if (denied) throw Error('Blocked');
    return disk.get(name) ?? null;
  },
  setItem(name:string,value:string) {
    if (!name.startsWith(prefix)) throw Error('Unexpected write '+name);
    if (full) throw Error('Quota');
    disk.set(name,value);
  },
}});
const fresh:Playbill = {act:0,draft:[0,0,0,0],best:Array(6).fill(null)};
const all = Array.from({length:81},(_,n) => n.toString(3).padStart(4,'0').split('').map(Number) as Costume);
const sorted = Array.from({length:6},(_,i) => [...all].sort((a,b)=>score(i,a)-score(i,b)));
const winners = sorted.map(costumes=>costumes[80]);
assert.deepEqual(readBill(),fresh);
assert.deepEqual(readBill(null),fresh);
for (const n of [-1,6,.5,NaN,Infinity]) assert.deepEqual(perform(n,winners[0]),fresh);
for (const c of [null,{},'2222',[],Array(4),[1,2,1],[1,2,1,0,0],[3,0,0,0],[1,-1,0,0],[0,0,0,'1'],[0,0,.1,0]]) {
  assert.deepEqual(rehearse(1,c as Costume),fresh);
  assert.deepEqual(perform(1,c as Costume),fresh);
}
assert.equal(disk.size,0);

// A promising rehearsal has still never faced the cast. Neither inputs nor
// snapshots may mutate saved progress or a different profile.
const draft:Costume = [...winners[0]];
const proof = rehearse(0,draft);
assert.deepEqual(proof,{...fresh,draft});
draft[0]=9; proof.draft[1]=9; proof.best[0]=winners[0];
assert.deepEqual(readBill(),{...fresh,draft:winners[0]});
assert.deepEqual(readBill('1-11'),fresh);

// Try all 486 shows from lowest to highest, then replay a weaker first act.
// A first performance counts even if it did not earn a pass.
const expected:Playbill = {act:0,draft:winners[0],best:Array(6).fill(null)};
for (const [act,costumes] of sorted.entries()) {
  for(const c of costumes) {
    const prev=expected.best[act];
    if (!prev || score(act,c)>score(act,prev)) expected.best[act]=c;
    expected.act=act; expected.draft=c;
    assert.deepEqual(perform(act,c),expected);
    assert.deepEqual(readBill(),expected);
  }
}
const best=readBill().best;
assert.deepEqual(best.map((c,i)=>c&&score(i,c)),[3,3,3,3,3,3]);
assert.deepEqual(perform(0,sorted[0][0]).best,best);
assert.deepEqual(rehearse(3,[1,2,2,0]),{act:3,draft:[1,2,2,0],best});
assert.deepEqual(readBill('1-12'),fresh);

// Surviving rows are independent. An invented score, even on four legal
// buttons, cannot promote a bad show to a perfect one.
const broken='1-13';
disk.set(key(broken)+'4.3',winners[4].join(''));
disk.set(key(broken)+'1.3',sorted[1][0].join(''));
disk.set(key(broken)+'3.4','1111');
for(const value of ['{','null','1234','\n0000','0000\n','-112','00000','[]','1.00','9'.repeat(4096)]) {
  disk.set(key(broken)+'draft','0'+value);
  disk.set(key(broken)+'2.2',value);
  assert.deepEqual(readBill(broken),{...fresh,best:[null,null,null,null,winners[4],null]});
}

// A second tab wins an encore during a quota failure. Keep both stronger
// shows, the local draft, and the original profile's future acts.
full=true;
perform(1,sorted[1][0],broken);
perform(2,winners[2],broken);
rehearse(2,[2,2,0,0],broken);
assert(billTemporary(broken));
assert(!billTemporary());
disk.set(key(broken)+'1.3',winners[1].join(''));
const merged={act:2,draft:[2,2,0,0],best:[null,winners[1],winners[2],null,winners[4],null]};
assert.deepEqual(readBill(broken),merged);
full=false;
assert.deepEqual(rehearse(2,[2,2,0,0],broken),merged);
assert(!billTemporary(broken));
assert.equal(disk.get(key(broken)+'2.3'),winners[2].join(''));
assert.equal(disk.get(key(broken)+'draft'),'22200');

// Read access revoked mid-show. A returning Paw's hidden draft must not be
// replaced with the guest's copy when access comes back.
const existing='1-14', newcomer='1-15';
disk.set(key(existing)+'draft','01111');
denied=true;
assert.deepEqual(readBill(broken),merged);
assert(billTemporary(broken));
welcomeBill(existing);
welcomeBill(newcomer);
const copied=readBill();
assert.deepEqual(readBill(newcomer),copied);
assert(billTemporary(newcomer));
rehearse(0,[1,0,1,0]);
assert.deepEqual(readBill(newcomer),copied);
denied=false;
assert.deepEqual(readBill(existing),{...fresh,draft:[1,1,1,1]});
assert.deepEqual(rehearse(copied.act,copied.draft,newcomer),copied);
assert(!billTemporary(newcomer));
assert.equal(disk.get(key(existing)+'draft'),'01111');
assert.deepEqual(rehearse(0,[1,0,1,0]),readBill());
assert(!billTemporary());

// Exercise the real first-Paw hook, substituting a local known player at
// the first read so no keys, signing, live orders or network are involved.
const first='1-16', second='1-17', guest=readBill();
let announced=0;
Object.defineProperty(wallet,'account',{value:(index:number)=>({index,address:'fixture-'+index})});
Object.defineProperty(lcd,'address',{value:async(address:string)=>({playerId:address==='fixture-0'?first:second})});
Object.defineProperty(wallet,'signMessage',{value:()=>assert.fail('Unexpected signing')});
Object.defineProperty(wallet,'setAccount',{value:(index:number,patch:{playerId:string})=>{
  assert.deepEqual(readBill(patch.playerId),index===0?guest:fresh);
  announced++;
}});
assert.equal(await joinGuild(0,'test','test'),first);
assert.equal(await joinGuild(1,'test','test'),second);
assert.equal(announced,2);
rehearse(2,[0,0,0,0]);
welcomeBill(first);
assert.deepEqual(readBill(first),guest);
assert.deepEqual(readBill(second),fresh);
assert.notDeepEqual(readBill(),guest);
console.log('Playbill passed all 486 shows, replay, damage and quota recovery, isolated profiles and first Paw');
