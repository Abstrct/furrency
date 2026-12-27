import assert from 'node:assert/strict';
import { typeOf } from '../src/data/catalogue';
import type { OwnedStruct, PlayerState } from '../src/game/empire';
import { currentRaid, denRisk, inKingRange, raidCaution, raidReadiness, raidWait, scoutPage, scoutStamp, tacticalChoices } from '../src/game/tactics';
import { moves } from '../src/game/war';

function unit(n: number, typeId: number) {
  return { id: '5-' + n, typeId, type: typeOf(typeId), health: typeOf(typeId).maxHealth,
    built: true, online: true, ambit: 'land', defenders: [] } as unknown as OwnedStruct;
}
function pack(n: number, units: OwnedStruct[]) {
  const planetId = '2-' + n;
  return {
    playerId: '1-' + n, planetId, fleetId: '9-' + n, fleet: { status: 'onStation', locationId: planetId, commandStruct: units[0]?.id || '' },
    planet: { Planet: { id: planetId, owner: '1-' + n, locationListCount: '0', locationListExtra: '0' } },
    structs: new Map(units.map(u => [u.id, u])),
  } as unknown as PlayerState;
}
const mine = [unit(1,1),unit(2,8),unit(3,9),unit(4,3),unit(5,7)];
const theirs = [unit(11,1),unit(12,8),unit(13,9),unit(14,14)];
const me = pack(1,mine), foe = pack(2,theirs);
assert.equal(raidReadiness(me,foe),'guarded');
assert.equal(raidReadiness(null,foe),'guarded');
assert.equal(raidReadiness(me,null),'unknown');
assert.equal(raidReadiness({...me,fleet:null},foe),'unknown');
assert.equal(raidReadiness(me,{...foe,fleet:null}),'unknown');
assert.equal(raidReadiness(me,{...foe,planet:null}),'unknown');
assert.equal(raidReadiness(me,{...foe,structs:new Map()}),'unknown');
assert.equal(raidReadiness({...me,structs:new Map()},foe),'unknown');
assert.equal(raidReadiness(pack(1,[]),foe),'missing');
assert.equal(raidReadiness(me,pack(2,[])),'open');
mine[0].online = false;
assert.equal(raidReadiness(me,foe),'sleeping');
mine[0].online = true;
theirs[0].online = false;
assert.equal(raidReadiness(me,foe),'open');
theirs[0].online = true;
foe.planet!.Planet.locationListCount = '1';
assert.equal(raidReadiness(me,foe),'full');
const away = { ...me, fleet: { ...me.fleet!, status: 'away', locationId: foe.planetId }, target: foe.planet };
assert.equal(raidReadiness(away,foe),'guarded');
assert.equal(raidReadiness(away,pack(3,[])),'elsewhere');
assert.equal(currentRaid(away),'#/prowl/1-2');
assert.equal(currentRaid(away,true),'#/prowl/lantern~1-2');
assert.equal(currentRaid({...away,target:null}),'#/prowl');
assert.equal(raidReadiness(null,away),'open');

theirs[0].defenders.push(theirs[1].id);
const options = moves(mine,theirs,me,foe);
const sorted = options.slice();
const choices = tacticalChoices(options);
assert(choices.length > 1 && choices.length <= 6);
assert(choices.every(m => m.goal && m.f.dmg.max > 0));
assert.equal(new Set(choices.map(m => m.a.id + '/' + m.f.hitsOn.id)).size,choices.length);
assert.deepEqual(options,sorted);
assert.deepEqual(tacticalChoices([]),[]);
assert(tacticalChoices(options.filter(m => !m.goal)).every(m => !m.goal));
const one = choices[0];
assert.equal(tacticalChoices(Array(20).fill(one)).length,1);
assert.equal(tacticalChoices(Array.from({length:20},(_,i)=>({...one,a:unit(100+i,1)}))).length,6);
console.log('tactics: unknown and sleeping kings, full sky, current raid and legal pairings passed');

assert.match(raidCaution(me), /without cover/);
assert.equal(raidCaution({...me, fleet:null}), '');
mine[0].defenders.push(mine[1].id);
assert.match(raidCaution(me), /BOULDER BOAR shields/);
mine[1].ambit = 'air';
assert.match(raidCaution(me), /without cover/);
assert.match(raidCaution({...me,ore:4}), /4 shards.*at home/);
assert.match(raidCaution(me, mine[0], {...one.f, lost:1}), /pounce, your king falls/);
assert.match(raidCaution(me, mine[1], {...one.f, lost:.5}), /BOULDER BOAR.*50%/);
assert.match(raidCaution(me, mine[1], {...one.f, lost:.0001}), /under 1%/);
const dens = Array.from({length:85}, (_, i) => ({id:'1-' + (100+i)}));
assert.equal(scoutPage(dens,40,0,'1-144'),1);
assert.equal(scoutPage(dens.slice(7),40,1,'1-144'),0);
assert.equal(scoutPage(dens.slice(0,51),40,2,'1-184'),1);
assert.equal(scoutPage([],40,2),0);
console.log('tactics: risk wording, same-realm cover and returning to a moving roster passed');

assert.deepEqual(inKingRange(null,foe),[]);
assert.deepEqual(inKingRange(me,foe).map(u => u.typeId),[1,8,9]);
mine[1].online = false;
assert.deepEqual(inKingRange(me,foe).map(u => u.typeId),[1,9]);
assert.deepEqual(inKingRange(me,away),[]);
assert.match(denRisk({...me,ore:1}), /1 shard exposed/);
assert.match(denRisk({...me,ore:0}), /king/);
const recent = { offline: false, lost: false, source:'clan', readAt:1000, now:1200, maxAge:1000 };
assert.equal(scoutStamp(recent), '');
assert.equal(scoutStamp({...recent,now:2000}), 'STALE');
assert.equal(scoutStamp({...recent,lost:true}), 'FEED DOWN');
assert.equal(scoutStamp({...recent,source:'cache'}), 'SAVED');
assert.equal(scoutStamp({...recent,failed:true}), 'SAVED');
assert.equal(scoutStamp({...recent,offline:true,source:'cache'}), 'OFFLINE');
assert.equal(raidWait('soulstone sealed'),'UNLOCK PAW');
assert.equal(raidWait('previous action landing'),'OTHER MOVE FIRST');
assert.equal(raidWait('charging 3/5'),'PULSE 3/5');
assert.equal(raidWait('next bell'),'NEXT BEAT');
assert.equal(raidWait('engine-specific details'),'RETRYING');
console.log('tactics: available Kin, den exposure, offline and waiting status passed');
