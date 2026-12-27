import assert from 'node:assert/strict';
import { typeOf } from '../src/data/catalogue';
import type { OwnedStruct, PlayerState } from '../src/game/empire';
import { atDen, clearSky, firstLook, flightArt, orderContext, pile, pulseGap, readyToLeave, riskAtHome, snatchThreats } from '../src/game/raid-brief';
import { forecast, reach } from '../src/game/war';

function unit(id:number, typeId:number) {
  return { id:'5-'+id, typeId, type:typeOf(typeId), health:typeOf(typeId).maxHealth,
    built:true, online:true, ambit:'land', defenders:[] } as unknown as OwnedStruct;
}
function pack(id:number, units:OwnedStruct[]) {
  const playerId='1-'+id, planetId='2-'+id;
  return { playerId,planetId,ore:4,online:true,fleetId:'9-'+id,
    fleet:{status:'onStation',locationId:planetId,commandStruct:units[0]?.id||''},
    planet:{Planet:{id:planetId,owner:playerId,locationListCount:'0',locationListExtra:'0'}},
    structs:new Map(units.map(u=>[u.id,u])) } as unknown as PlayerState;
}
const lion=unit(1,1),boar=unit(2,8),king=unit(11,1),cover=unit(12,8),mole=unit(13,14);
const me=pack(1,[lion,boar]), f=pack(2,[king,cover,mole]);
const look=(p=me,foe=f)=>firstLook(p,foe,undefined,undefined,null,0);
const away=(p:PlayerState,home:PlayerState)=>({...p,target:home.planet,
  fleet:{...p.fleet!,status:'away',locationId:home.planetId}});
const elsewhere=away(f,pack(3,[]));
const visiting=away(me,f);
assert.equal(readyToLeave(me,me),'self');
assert.equal(readyToLeave({...me,planetId:''},f),'no-den');
assert.equal(readyToLeave({...me,planet:null},f),'unknown');
assert.equal(readyToLeave(me,{...f,planet:me.planet}),'unknown');
assert.equal(readyToLeave(visiting,f),'elsewhere');
assert.equal(look(pack(1,[])).kind,'missing');
lion.online=false;
assert.equal(look().kind,'sleeping');
assert(!look().send);
assert(flightArt(me,f,'sleeping').asleep);
lion.online=true;
f.planet!.Planet.locationListCount='1';
assert.equal(look().kind,'full');
f.planet!.Planet.locationListCount='0';
assert.equal(look().kind,'guarded');
assert.equal(look(me,elsewhere).kind,'open');
assert.match(look(me,elsewhere).detail,/No Pounce/);
assert.match(look(me,{...elsewhere,ore:0}).tip,/no shards/);
const chest=flightArt(me,elsewhere,'open',boar);
assert(chest.treasure && !chest.rival && chest.king && !chest.guard && !chest.blocked);
assert(!atDen(me,f));
assert(!atDen({...visiting,target:me.planet},f));
assert(!atDen(visiting,{...f,planet:me.planet}));
assert(!atDen(visiting,{...f,playerId:me.playerId}));
assert(atDen(visiting,f));
assert(!clearSky(visiting,f));
assert(clearSky(visiting,elsewhere));
assert(!clearSky(visiting,{...f,fleet:null}));
assert(!clearSky(visiting,{...f,structs:new Map()}));
assert(!clearSky(visiting,null));
assert(!clearSky(null,elsewhere));
assert.deepEqual(snatchThreats(me,f),[cover]);
assert.deepEqual(snatchThreats(me,elsewhere),[]);
lion.defenders.push(boar.id);
assert.equal(flightArt(me,f,'guarded',boar).escort,8);
boar.online=false;
assert.equal(flightArt(me,f,'guarded',boar).escort,undefined);
boar.online=true;
lion.defenders=[];
cover.online=false;
assert.deepEqual(snatchThreats(me,f),[]);
cover.online=true;
king.destroyed=true;
assert.deepEqual(snatchThreats(me,f),[cover]);
king.destroyed=false;

const key=orderContext(me,f);
assert.equal(orderContext({...me,readAt:Date.now(),readHeight:321},f),key);
assert.notEqual(orderContext({...me,ore:1},f),key);
assert.notEqual(orderContext(visiting,f),key);
assert.notEqual(orderContext(me,elsewhere),key);
assert.notEqual(orderContext(me,{...f,ore:1}),key);
king.defenders.push(cover.id);
assert.notEqual(orderContext(me,f),key);
const weapon=reach(boar,king).weapon!;
const fc=forecast(boar,king,weapon,f)!;
const plan=firstLook(me,f,boar,king,fc,1);
assert(plan.send && plan.detail.includes('guards'));
assert(plan.tip.includes('Pulse') && plan.tip.includes('if unused'));
assert.equal(flightArt(me,f,'guarded',boar).guard,8);
assert.match(firstLook(me,f,boar,king,{...fc,lost:.001},20).tip,/<1% fall/);
assert.match(firstLook(me,f,boar,king,{...fc,lost:.999},20).tip,/>99% fall/);
king.ambit='air';
king.hidden=true;
assert.equal(look().detail,'King out of reach');
assert.match(look().tip,/leap|reach/);
assert.equal(pile(1),'1 shard');
assert.match(riskAtHome(0),/king still leaves/);
assert.match(riskAtHome(5),/5 shards left exposed/);
assert.equal(pulseGap(5,6),'Ready now');
assert.equal(pulseGap(5,4),'1 more beat if unused');
assert.equal(pulseGap(5,1),'4 more beats if unused');
console.log('Raid reports, sky, exposure, reach, guard and order changes passed');
