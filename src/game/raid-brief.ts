/** A forecast for a trip uses the reports already on screen. It never
 * chooses an order, spends Pulse or predicts the contents on arrival. */
import type { OwnedStruct, PlayerState } from './empire';
import { raidReadiness, fleetUnknown } from './tactics';
import { alive, guardsOf, inRealm, pct, reach, wardKeeper, wyrmOf, type Forecast } from './war';
import { beastName } from '../lore';

export type Readiness = ReturnType<typeof raidReadiness> | 'self' | 'no-den';
export const pile = (n:number)=>n.toLocaleString()+' shard'+(n===1?'':'s');

export function readyToLeave(p:PlayerState,f:PlayerState): Readiness {
  if(p.playerId===f.playerId || p.planetId && p.planetId===f.planetId) return 'self';
  if(!p.planetId) return 'no-den';
  if(p.fleet?.status==='away') return 'elsewhere';
  if(!f.planetId || f.planet?.Planet.id!==f.planetId || f.planet.Planet.owner!==f.playerId ||
    !p.fleetId || !p.fleet || p.planet?.Planet.id!==p.planetId || p.planet.Planet.owner!==p.playerId) return 'unknown';
  return raidReadiness(p,f);
}

export function pulseGap(cost:number,charge:number) {
  const remaining=Math.max(0,cost-charge);
  return remaining ? remaining+' more beat'+(remaining===1?'':'s')+' if unused' : 'Ready now';
}

export function riskAtHome(n:number) {
  return n ? pile(n)+' left exposed at home.' : 'No shards at home. Your king still leaves.';
}

/** Count only the other fighters who can already reach the king. A rival
 * can still move, wake up or return, so zero is never a safety guarantee. */
export function snatchThreats(p:PlayerState,f:PlayerState) {
  const king=wyrmOf(p);
  if(!king || !alive(king) || !f.fleet || f.fleet.status==='away') return [];
  return [...f.structs.values()].filter(s=>s.id!==f.fleet!.commandStruct &&
    s.type?.category==='fleet' && alive(s) && s.online && reach(s,king).weapon);
}

export function firstLook(p:PlayerState, f:PlayerState, actor:OwnedStruct|undefined, mark:OwnedStruct|undefined,
  fc:Forecast|null, pulse:number):{kind:Readiness;title:string;tip:string;detail:string;send:boolean} {
  const kind:Readiness=readyToLeave(p,f);
  const king=wardKeeper(f);
  const fail=(title:string,tip:string)=>({kind,title,tip,detail:'',send:false} as const);
  switch(kind) {
    case 'self': return fail('Your Den','Pick another Chief in Hunt to plan a raid.');
    case 'no-den': return fail('Find a Den','Roam from your Den before planning a raid.');
    case 'elsewhere': return fail('Pack away','Finish the current trip before you send your pack here.');
    case 'full': return fail('Sky crowded','No space for your pack. Check again or scout another Den.');
    case 'missing': return fail('King needed','Call Sun Lion in your Den to lead the pack.');
    case 'sleeping': return fail('King asleep','Wake Sun Lion in your Den before setting out.');
    case 'unknown': return fail('Check the report','Some Den or pack details are missing. Check again before you set out.');
    case 'open': return {kind,send:true,title:'Sky open!',detail:'No Pounce needed',
      tip:f.ore ? 'Send your pack. Stay while Howl works, then wait for the claim.' :
        'No king on guard, but no shards here. Try another Den for loot.'};
  }
  const title='King on guard';
  if(!king) return fail('Check the report','The guard changed. Check the Den again.');
  const matching=actor && mark?.id===king.id && fc;
  const cover=matching ? fc.guard : guardsOf(king,f).find(g=>g.ambit===king.ambit);
  let detail=cover ? beastName(cover.typeId)+' guards the king' : 'Fell the king';
  if(!matching) {
    const pack=[...p.structs.values()].filter(a=>a.online && a.type?.category==='fleet' && alive(a));
    const canHit=pack.some(s=>reach(s,king).weapon);
    const leaper=pack.find(s=>reach(s,king).soar);
    if(!canHit) {
      detail='King out of reach';
      const tip=leaper ? beastName(leaper.typeId)+' can leap to '+inRealm(king.ambit)+' for '+leaper.type!.moveCharge+' Pulse before attacking.' :
        'Bring Kin that can reach '+inRealm(king.ambit)+' or scout another Den.';
      return {kind,title,detail,tip,send:true};
    }
    return {kind,title,detail,tip:'Check Tactics for a shot at the king before you snatch.',send:true};
  }
  const name=beastName(actor.typeId);
  const risk=fc.lost ? (fc.lost<.01?'<1%':fc.lost<1&&fc.lost>.99?'>99%':pct(fc.lost))+' fall risk' :
    fc.backMax?'Up to '+fc.backMax+' back':'No counter';
  return {kind,title,detail,send:true,tip:name+' · '+fc.arm.charge+' Pulse · '+pulseGap(fc.arm.charge,pulse)+'. '+risk+'.'};
}

// Fingerprint the facts that the player agreed to. Elapsed beats and a
// refreshed copy of an unchanged report should not dismiss the question.
export function orderContext(p:PlayerState, f:PlayerState) {
  const pack=(s:PlayerState)=>[s.playerId,s.planetId,s.planet?.Planet.owner,s.fleetId,s.fleet?.status,
    s.fleet?.locationId,s.target?.Planet.id,s.target?.Planet.owner,s.fleet?.commandStruct,s.online,s.ore,s.planet?.planetAttributes?.planetaryShield,s.planet?.Planet.locationListCount,
    s.planet?.Planet.locationListExtra, [...s.structs.values()].map(u=>[
      u.id,u.typeId,u.ambit,u.built,u.online,u.hidden,u.health,u.destroyed,u.protectedStructIndex,u.defenders,
    ])];
  return JSON.stringify([pack(p),pack(f)]);
}

export function flightArt(p:PlayerState,f:PlayerState,kind:Readiness,a?:OwnedStruct) {
  const ourKing=wyrmOf(p), rival=wardKeeper(f);
  const escort=ourKing && alive(ourKing) && guardsOf(ourKing,p)[0];
  const actor=!escort && a && alive(a) && kind==='guarded'?a:ourKing;
  const guard=rival && guardsOf(rival,f).find(g=>g.ambit===rival.ambit);
  return {actor:actor && alive(actor)?actor.typeId:undefined,asleep:!actor?.online,king:actor?.id===ourKing?.id,
    escort:escort?escort.typeId:undefined,rival:rival?.typeId,guard:guard?.typeId,treasure:f.ore>0,blocked:kind!=='open'&&kind!=='guarded'};
}

/** A missing visiting report is possible. A conflicting one should
 * never grant control of an unrelated fight. */
export function atDen(me:PlayerState|null, f:PlayerState|null) {
  return !!(me && f?.planet && me.playerId!==f.playerId && f.planetId &&
    f.planet.Planet.id===f.planetId && f.planet.Planet.owner===f.playerId &&
    me.fleet?.status==='away' && me.fleet.locationId===f.planetId &&
    (!me.target || me.target.Planet.owner===f.playerId && me.target.Planet.id===f.planetId));
}

export function clearSky(me:PlayerState|null, f:PlayerState|null) {
  return !!(f && atDen(me,f) &&
    (f.fleet?.status==='away' || !fleetUnknown(f)) && !wardKeeper(f));
}
