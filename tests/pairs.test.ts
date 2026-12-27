import assert from 'node:assert/strict';
import { asSpecies, choices, defaultChief, species, type ChiefLook } from '../src/game/chief';
import { KIN, MAX_PROPS, newHome } from '../src/game/home';
import { postcard, savedCards, shelfKey, starCard, unpack, welcomeCards } from '../src/game/postcards';
import { backdrops, captions, poses, firstPortrait, invitation, sitting, sampleFriend, surprise } from '../src/game/pairs';
import { oldCard, oldChallenge, oldChief, oldPhoto } from './legacy-chief';

const guest = {look:defaultChief,pal:8};
const cedar = {look:asSpecies({...defaultChief,name:'Briar'},'Lynx'),pal:12};
assert.equal(sitting('sample')?.kind,'sample');
assert.equal(sitting('sample')?.host.look.name,'Miso');
const post = postcard({...newHome(),companion:12},cedar.look,2);
for (const link of [post,post+'~mole.1.DDDDDDDDD']) {
  assert.deepEqual(sitting(link),{kind:'postcard',host:cedar,style:firstPortrait});
}
for(const backdrop of backdrops.keys()) for(const pose of poses.keys())
for(const caption of captions.keys()) for(const swap of [false,true]) {
  const style = {backdrop,pose,caption,swap};
  const snapshot = invitation(guest,style);
  const reply = sitting(snapshot)!;
  assert.deepEqual(reply,{kind:'invite',host:guest,style:{...style,swap:!swap}});
  assert.deepEqual(sitting(invitation(cedar,reply.style))?.style,style);
  for(const r of [0,.26,.5,.999]) {
    const next=surprise(style,()=>r);
    assert.notEqual(next.pose,pose);
    assert.notEqual(next.backdrop,backdrop);
    assert.equal(next.swap,swap);
    assert(sitting(invitation(guest,next)));
  }
}
for(const name of species.keys()) {
  const sender={look:asSpecies(defaultChief,name),pal:1};
  const token=invitation(sender,firstPortrait);
  assert(token.length<1024);
  assert.deepEqual(sitting(token)?.host,sender);
}
for(const pal of KIN) assert.equal(sitting(invitation({look:defaultChief,pal},firstPortrait))?.host.pal,pal);
const token=invitation(sampleFriend,firstPortrait);
assert.match(token,/^p1\.0011\.[\w-]+$/);
const [version,setting,code]=token.split('.');
const payload=JSON.parse(Buffer.from(code,'base64url').toString());
assert.deepEqual({...defaultChief,...payload[0]},sampleFriend.look);
assert.equal(payload[1],5);
for(const field of ['rightEye','marking','tailDye']) assert(!Object.hasOwn(payload[0],field));
const sender={...sampleFriend,look:{...sampleFriend.look,playerId:'1-123',stars:[1,2,3]},address:'local',previous:post};
assert.equal(invitation(sender,firstPortrait),token);
const fresh=invitation(guest,sitting(token)!.style);
assert.equal(fresh,invitation(guest,{...firstPortrait,swap:true}));
assert(!fresh.includes(code));
function encode(data:unknown) {
  return version+'.'+setting+'.'+Buffer.from(JSON.stringify(data)).toString('base64url');
}
for(const bad of [undefined,'','sample/','p1.','p2.'+setting+'.'+code, token+'=', token+'~'+post,
  token+'/', token+'\n', token+token, token+'!', 'X'.repeat(2101), 'p1.0011.'+'W'.repeat(1030),
  ...['a011','3011','0411','0061','0012','00011','001','0.11','-111'].map(s=>version+'.'+s+'.'+code),
  encode([]), encode([...payload,1]), encode([null,5]),encode([{},5]),encode([payload[0],'5']),
  encode([payload[0],16]),encode([payload[0],0]),encode([payload[0],1.5]),
  encode([{...sampleFriend.look,name:'<script>'},5]),encode([sender.look,5]),encode([payload[0],{}])]) {
  assert.equal(sitting(bad),null,String(bad));
}
for (const bad of [{pose:4},{swap:1},{caption:6},{backdrop:-1},{pose:1.5}]) {
  assert.throws(()=>invitation(guest,{...firstPortrait,...bad} as typeof firstPortrait));
}
console.log('pairs: all 144 combinations, all species and pals, postcard compatibility, isolated replies and invalid links passed');

// Captured before the new fields existed. All three links must still be
// canonical after opening, including the game suffix and the host's seat.
const before: ChiefLook = {...oldChief,rightEye:'Match',marking:'Natural',tailDye:'Natural'};
const photo = sitting(oldPhoto)!;
assert.equal(photo.kind,'invite');
assert.deepEqual(photo.host,{look:before,pal:15});
assert.equal(invitation(photo.host,{...photo.style,swap:!photo.style.swap}),oldPhoto);
assert.equal(postcard(newHome(),defaultChief),oldCard);
for(const link of [oldCard,oldChallenge]) {
  const {room,look,wish,run} = unpack(link)!;
  assert.equal(postcard(room,look,wish,run),link);
  assert.deepEqual(look,link===oldCard?defaultChief:before);
  assert.deepEqual(sitting(link)?.host,{look,pal:room.companion});
}
const run = 'mole.1.DDDDDDDDD';
assert.equal(unpack(oldChallenge)?.run,run);

// Exercise every combination, including a second eye deliberately set to the
// same hue. Choosing a dye is different from following the other eye.
let shades = 0;
for(const rightEye of choices.rightEye) for(const marking of choices.marking) for(const tailDye of choices.tailDye) {
  const pattern=choices.pattern[shades++ % choices.pattern.length];
  const look={...before,pattern,rightEye,marking,tailDye};
  const card=postcard(newHome(),look,3);
  const invite=invitation({look,pal:15},firstPortrait);
  assert.deepEqual(unpack(card)?.look,look);
  assert.deepEqual(sitting(invite)?.host.look,look);
  const [sent]=JSON.parse(Buffer.from(invite.split('.')[2],'base64url').toString());
  for(const key of ['rightEye','marking','tailDye'] as const)
    assert.equal(Object.hasOwn(sent,key),look[key]!==defaultChief[key]);
}

// Largest labels, a full room and an attached game stay within v1 limits.
const room = {title:7,companion:15,rug:4,light:2,
  items:Array.from({length:MAX_PROPS},(_,i)=>({kind:15,x:92-i,y:94,size:2,flip:true}))};
const longest = (names:readonly string[])=>names.reduce((a,b)=>Buffer.byteLength(a)>=Buffer.byteLength(b)?a:b);
const ornate = {species:longest([...species.keys()]),
  ...Object.fromEntries(Object.entries(choices).map(([k,values])=>[k,longest(values)]))} as ChiefLook;
const full = postcard(room,ornate,5,run);
const invite = invitation({look:ornate,pal:15},firstPortrait);
assert(full.length<=2100 && full.split('~')[0].length<=2048 && invite.split('.')[2].length<=1024);
assert.deepEqual(unpack(full),{room,look:ornate,wish:5,run});
assert.deepEqual(sitting(full)?.host,sitting(invite)?.host);
assert.equal(invitation(guest,sitting(invite)!.style),fresh);
const decorated={...ornate,locks:['eyes'],chiefId:'1-42',sheet:'draft'};
assert.equal(postcard(room,decorated,5,run),full);

const raw=JSON.parse(Buffer.from(oldCard,'base64url').toString());
const foreign:string[]=[];
for(const added of [
  {rightEye:'Match'}, {marking:'Natural'}, {tailDye:'Natural'}, // redundant defaults
  {rightEye:'Natural'}, {marking:'Match'}, {rightEye:'Violet '}, {marking:'violet'},
  {rightEye:['Snow']}, {marking:{name:'Sky'}}, {tailDye:1}, {pattern:'Comets'},
  {marking:'#ffcc00'}, {tailDye:'url(https://invalid.invalid)'}, {species:'Kākāpō!'},
  {asset:'https://invalid.invalid'}, {pattern:'<svg>'}, {marking:'a'.repeat(2200)},
]) {
  const fake = {...oldChief,...added};
  const forged=Buffer.from(JSON.stringify([1,fake,...raw.slice(2)])).toString('base64url');
  foreign.push(forged);
  assert.equal(unpack(forged),null);
  assert.equal(sitting(forged),null);
  assert.equal(sitting(encode([fake,15])),null);
}
assert.equal(unpack(full+'~'+run),null);
assert.equal(unpack(full+'D'),null);
for (const bad of [null,15,{},[]]) {
  assert.equal(unpack(bad as string),null);
  assert.equal(sitting(bad as string),null);
}

// Viewing a saved pin never replaces the recipient's Chief or rewrites an
// older code. Only explicit shelf operations may write in this fixture.
const store=new Map<string,string>([[shelfKey(),JSON.stringify([oldCard,oldChallenge,oldPhoto,...foreign])]]);
let writes=0;
Object.defineProperty(globalThis,'localStorage',{value:{
  getItem:(key:string)=>store.get(key)??null,
  setItem:(key:string,value:string)=>{assert(key.startsWith('furrency.shelf.v1.')); writes++;store.set(key,value);},
}});
assert.deepEqual(savedCards(),[oldCard,oldChallenge]);
assert.deepEqual(sitting(savedCards()[1])?.host,photo.host);
assert(!starCard(foreign[0],null,true));
assert.equal(writes,0);
assert(starCard(full,null,true));
const pinned=[full,oldCard,oldChallenge];
welcomeCards('1-500');
assert.deepEqual(savedCards('1-500'),pinned);
assert(starCard(oldChallenge,null,false));
welcomeCards('1-500');
assert.deepEqual(savedCards('1-500'),pinned);
assert.deepEqual(savedCards(),[full,oldCard]);
assert.deepEqual(savedCards('1-501'),[]);
console.log('pairs:',shades,'accent combinations, legacy and new invitations, challenges and pinned visits passed');
