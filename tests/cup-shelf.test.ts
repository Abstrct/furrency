import assert from 'node:assert/strict';
import { cupStanding, readCup, saveCup, sessionCup, watchCup, welcomeCup } from '../src/game/cup-shelf';
import { gateProgress } from '../src/screens/gate-progress';
import { joinGuild } from '../src/game/onboard';
import { wallet } from '../src/wallet/wallet';
import { lcd } from '../src/chain/lcd';

const disk = new Map<string,string>(), events = new EventTarget();
let denied = false, full = false;
const storage = {
  getItem(key: string) {
    if (denied) throw Error('access denied');
    return disk.get(key) ?? null;
  },
  setItem(key: string, value: string) {
    if (full) throw Error('quota');
    disk.set(key,value);
  },
};
Object.defineProperty(globalThis,'localStorage',{value:storage});
Object.defineProperty(globalThis,'window',{value:events});
const key = (player='guest') => 'furrency.cup.v1.'+player;
const notify = (key: string | null,storageArea: unknown = storage) =>
  events.dispatchEvent(Object.assign(new Event('storage'),{key,storageArea}));
const perfect = ['11222','11020','31222','020','33220','121212'];
const fresh = { best:Array(6).fill(''), resume:null };
assert.deepEqual(readCup(),fresh);
assert(!gateProgress().returning);
assert.equal(disk.size,0);

// An illegal strike, wrong type, extra suffix or invalid chapter must not
// replace a valid save. A loss, unlike a bogus sequence, is useful for Undo.
for (const i of [-1,0.5,6,NaN]) saveCup(i,'');
for (const m of [null,2,'0','01','112220','123456789',' ','1\n']) saveCup(0,m as string);
assert.equal(disk.size,0);
saveCup(1,'000');
assert.deepEqual(readCup().resume,{index:1,moves:'000'});
saveCup(0,'');
assert.deepEqual(readCup().resume,{index:0,moves:''});
saveCup(0,'11');
saveCup(0,'11111');
assert.deepEqual(readCup().resume,{index:0,moves:'11'});
assert(gateProgress().returning);
saveCup(0,'12122'); // win with two medals
saveCup(0,'21122'); // equal, keep the first actual route
assert.equal(readCup().best[0],'12122');
assert.equal(readCup().resume,null);
assert.equal(cupStanding().medals,2);
saveCup(0,perfect[0]); saveCup(0,'21122');
assert.equal(readCup().best[0],perfect[0]);
const snapshot = readCup();
snapshot.best.fill('bad');
assert.equal(readCup().best[0],perfect[0]);
assert.deepEqual(readCup('1-1'),fresh);
saveCup(1,'1');

// Reproduce the first confirmed read before the wallet notifies its screens.
// No credentials, signature or remote service is involved.
const player = '1-728';
const first = readCup();
let announced = 0;
Object.defineProperty(wallet,'account',{value:(index:number)=>({index,address:'local test'})});
Object.defineProperty(lcd,'address',{value:async()=>({playerId:player})});
Object.defineProperty(wallet,'signMessage',{value:()=>assert.fail('unexpected sign')});
Object.defineProperty(wallet,'setAccount',{value:(_:number,patch:{playerId:string})=>{
  assert.equal(patch.playerId,player);
  assert.deepEqual(readCup(player),first);
  announced++;
}});
assert.equal(await joinGuild(0,'test','test'),player);
assert.equal(announced,1);
saveCup(1,perfect[1]);
welcomeCup(player);
assert.deepEqual(readCup(player),first);
assert.notDeepEqual(readCup(),first);
assert.equal(JSON.stringify(first).includes(player),false);

// Save events refresh the matching shelf only. Unsubscribe removes both
// same-document and storage listeners.
let updates = 0;
const off = watchCup(player,()=>updates++);
notify(key()); notify(key(player),{}); saveCup(0,'1');
assert.equal(updates,0);
saveCup(2,perfect[2],player);
notify(key(player)); notify(null);
assert.equal(updates,3);
off();
saveCup(3,perfect[3],player); notify(key(player));
assert.equal(updates,3);

// Recover good entries independently. A winning sequence in the resume
// field is not evidence of a prize, nor is a valid prefix in the bests.
const broken = '1-730';
disk.set(key(broken),'{');
assert.deepEqual(readCup(broken),fresh);
disk.set(key(broken),JSON.stringify({best:[perfect[0],null,'8','0',{},'1',perfect[0]],resume:{index:2,moves:perfect[2]}}));
assert.deepEqual(readCup(broken),{best:[perfect[0],'','','','',''],resume:null});
assert.equal(cupStanding(broken).won,1);
denied = true;
saveCup(2,'3',broken);
assert(sessionCup(broken));
assert.deepEqual(readCup(broken).resume,{index:2,moves:'3'});
assert.equal(readCup(broken).best[0],perfect[0]);
saveCup(2,perfect[2],'1-731');
assert.equal(readCup('1-731').best[2],perfect[2]);
assert.deepEqual(readCup('1-732'),fresh);
denied = false;
saveCup(2,'31',broken);
assert(!sessionCup(broken));

// One tab is full while another wins two different duels. Merge complete
// runs and keep the better result when the guest carries them into a Paw.
full = true;
saveCup(2,perfect[2]);
saveCup(3,'0');
assert(sessionCup());
assert.deepEqual(readCup().resume,{index:3,moves:'0'});
disk.set(key(),JSON.stringify({best:['21122',perfect[1],'',perfect[3]],resume:null}));
const merged = readCup();
assert.deepEqual(merged.best,[...perfect.slice(0,4),'','']);
welcomeCup('1-733');
assert.deepEqual(readCup('1-733'),merged);
full = false;
saveCup(4,perfect[4]);
assert(!sessionCup());
saveCup(5,perfect[5]);
assert.deepEqual(readCup().best,perfect);
assert.deepEqual(cupStanding(),{won:6,medals:18,resume:undefined,next:-1,improve:-1});
saveCup(0,'');
assert.equal(cupStanding().won,6);
assert.equal(cupStanding().resume,0);
assert.deepEqual(readCup('1-733'),merged);
console.log('cup shelf: six legal victories, best ties, resume, damage recovery, notifications, quota and first Paw passed');
