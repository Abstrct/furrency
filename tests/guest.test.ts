/** A local handoff on the first confirmed player read, with no signing or network. */
import assert from 'node:assert/strict';
import { wallet } from '../src/wallet/wallet';
import { lcd } from '../src/chain/lcd';
import { joinGuild } from '../src/game/onboard';
import { readHome, saveHome, giveHeart } from '../src/game/home';
import { readChief, saveChief } from '../src/game/chief';
import { postcard, starCard, savedCards } from '../src/game/postcards';
import { invite, readFestival, saveLantern, saveStars } from '../src/game/lantern';
import { perform, readBill, rehearse } from '../src/game/playbill';

const store = new Map<string,string>();
Object.defineProperty(globalThis, 'localStorage', { value: {
  getItem:(k:string)=>store.get(k) ?? null,
  setItem:(k:string,v:string)=>store.set(k,v),
}});
const guest = readHome();
guest.companion = 4;
guest.items[0].x = 27;
guest.firstToss = {kin:4,score:11};
giveHeart(guest);
saveHome(guest);
const look = {...readChief(), name: 'Miso' as const};
saveChief(look);
const token = postcard(guest,look);
assert(starCard(token,null,true));
invite('mole');
saveLantern({shape:1,color:2,mark:3});
saveStars(0,3);
const progress = readFestival();
perform(0,[1,2,1,1]);
const show = rehearse(1,[2,0,1,2]);

const playerId = '1-725';
Object.defineProperty(wallet, 'account', { value: (index:number)=>({ index,address:'test' }) });
Object.defineProperty(lcd, 'address', { value: async ()=>({playerId}) });
let count = 0;
Object.defineProperty(wallet, 'setAccount', { value: (_:number, patch:{playerId:string})=>{
  // A mounted room renders during this notification and accepts a pet immediately.
  assert.equal(patch.playerId, playerId);
  const first = readHome(playerId);
  assert.equal(first.items[0].x, count ? 39 : 27);
  assert.equal(first.companion, 4);
  assert.deepEqual(readChief(playerId), look);
  assert.deepEqual(savedCards(playerId),[token]);
  assert.deepEqual(readFestival(playerId),progress);
  assert.deepEqual(readBill(playerId),show);
  giveHeart(first);
  saveHome(first,playerId);
  count++;
}});
assert.equal(await joinGuild(0,'test','test'),playerId);
assert.equal(readHome(playerId).hearts[4], 2);
assert.equal(readHome().hearts[4], 1);
assert.equal(readHome(playerId).firstToss?.score, 11);
const decorated = readHome(playerId);
decorated.items[0].x = 39;
saveHome(decorated,playerId);
invite('lunch');
rehearse(2,[1,0,0,0]);
assert.notDeepEqual(readBill(),show);
assert.notDeepEqual(readFestival(),progress);
assert.equal(await joinGuild(0,'test','test'),playerId);
assert.equal(count,2);
assert.equal(readHome(playerId).hearts[4], 3);
console.log('guest: room, first comic, pins, Chief, festival and theatre present before account change, existing data preserved');
