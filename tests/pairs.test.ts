import assert from 'node:assert/strict';
import { asSpecies, defaultChief, species } from '../src/game/chief';
import { KIN, newHome } from '../src/game/home';
import { postcard } from '../src/game/postcards';
import { backdrops, captions, poses, firstPortrait, invitation, sitting, sampleFriend, surprise } from '../src/game/pairs';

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
assert.deepEqual(payload,[sampleFriend.look,5]);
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
