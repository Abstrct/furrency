import assert from 'node:assert/strict';
import { readBlow } from '../src/game/war';
import { volley } from '../src/game/volley';

const report = readBlow({
  attackerStructId:'a',attackerStructTypeId:7,attackerHealthAfter:0,
  eventAttackShotDetail:[
    {targetStructId:'red',evaded:true,evadedByPlanetaryDefenses:true},
    {targetStructId:'king',blocked:true,blockedByStructId:'guard',blockerDestroyed:true,damage:1,
      eventAttackDefenderCounterDetail:[{counterByStructId:'guard',counterByStructTypeId:8,counterDamage:1}]},
    {targetStructId:'king',targetStructTypeId:1,damage:2,targetDestroyed:true,
      targetCountered:true,targetCounteredDamage:1,postDestructionDamageToAttacker:true,postDestructionDamage:2},
  ],
  recoilDamageToAttacker:true,recoilDamage:1,planetaryDefenseCannonDamage:1,
},'test',()=>undefined)!;
const unchanged=JSON.stringify(report);
const beats=volley(report);
assert.deepEqual(beats.strikes.map(s=>[s.at,s.kind,s.from,s.to,s.damage]),[
  [0,'miss','a','red',0],[580,'guard','a','guard',1],[1160,'counter','guard','a',1],
  [1440,'hit','a','king',2],[2020,'counter','king','a',1],[2300,'burst','king','a',2],
  [2580,'recoil','a','a',1],[2580,'spire',null,'a',1],
]);
assert.equal(beats.strikes[0].evasion,'HUSH MOON');
assert.deepEqual(beats.falls,[{at:860,id:'guard'},{at:1720,id:'king'},{at:2860,id:'a'}]);
assert.equal(beats.duration,3360);
assert.equal(JSON.stringify(report),unchanged);
const quiet=volley({...report,shots:report.shots.slice(0,1),attackerFelled:false,cannon:0,recoil:0});
assert.equal(quiet.duration,580);
assert.deepEqual(quiet.falls,[]);
assert.equal(quiet.strikes.length,1);
console.log('volley: confirmed multi-target, guard, counter, burst, recoil, spire and fall timing passed');
