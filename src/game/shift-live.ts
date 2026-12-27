/** The return card uses only the same reports already present on the device.
 * A local ticket is never counted as a completed dig or forge. */
import { live } from '../chain/live';
import { pow } from '../pow/pow';
import { txq } from '../wallet/queue';
import { wallet } from '../wallet/wallet';
import type { OwnedStruct, PlayerState } from './empire';
import { readBook } from './book';
import { shiftOf, type Shift } from './shift';
import { creditedToday, letters, mailDay, mailRoute, trace } from './shift-adventure';
import { readMail } from './shift-shelf';

export const linkReady = () => live.state === 'live' && live.height > 0 &&
  !!live.lastBlockAt && Date.now() - live.lastBlockAt < 45_000;
export const linkStarting = () => live.state !== 'down' && !live.lastBlockAt;

export const freshDay = (d:Shift) => d.state !== 'missing' && d.state !== 'offline' && d.state !== 'stale';

/** Local nicknames, the ticket book and souvenirs are for the active Chief alone. */
export const ownsMail = (p:PlayerState) => wallet.unlocked && wallet.active?.playerId===p.playerId &&
  !!p.planetId && p.planet?.Planet.owner===p.playerId && p.planet.Planet.id===p.planetId;

export function worker(p:PlayerState, type:number) {
  return [...p.structs.values()].find(x => x.typeId===type && !x.destroyed && x.locationId===p.planetId);
}
export function todaysShift(p:PlayerState, s:OwnedStruct, previous?:Shift) {
  const target = {playerId:p.playerId,planetId:p.planetId,structId:s.id,kind:s.typeId===14 ? 'mine' : 'refine'} as const;
  return shiftOf(target,pow.currentRig(s.id),txq.jobs,linkReady() ? live.now() : 0,previous);
}

export function mailStatus(p:PlayerState, shifts:Shift[], day:number) {
  const route = mailRoute(day), shelf = readMail(p.playerId,route);
  const step = creditedToday(p.playerId,p.planetId,day,shifts);
  const delivered = trace(route,shelf.track).delivered;
  const done = Number(step)+Number(delivered);
  const paid = shifts.find(d => d.kind==='refine' && d.state==='paid' && d.receipt?.paid);
  const first = readBook(p.playerId).find(m=>m.kind==='forge')?.height;
  const height = first && paid ? Math.min(first,paid.receipt!.height) : first || paid?.receipt?.height || 0;
  const gold = !!height && (!shelf.gold || shelf.gold>height);
  const stamped = shelf.tickets[route.post]===day;
  return {route,shelf,step,delivered,done,gold,height,stamped};
}
export type MailStatus = ReturnType<typeof mailStatus>;

export interface DailyLead {
  title:string; detail:string; href:'#/den/daily'; done:number; total:number; complete:boolean;
}

export function dailyLead(p:PlayerState): DailyLead | null {
  if (!linkReady() || !ownsMail(p)) return null;
  const day = mailDay(live.now());
  if (!day) return null;
  const shifts:Shift[]=[];
  for (const type of [14,15]) {
    const s=worker(p,type);
    if (s?.built) {
      const d=todaysShift(p,s);
      if (freshDay(d)) shifts.push(d);
    }
  }
  const {done,gold,step,delivered,stamped,route} = mailStatus(p,shifts,day);
  const title = letters[route.post].title;
  const lead=(title:string,detail:string):DailyLead=>({title,detail,href:'#/den/daily',done,total:2,complete:done===2});
  if (gold) return lead('Your gold pass','Celebrate your first recorded forge.');
  if (done===2 && !stamped) return lead('Punch your ticket','Sky Mail delivered. Today’s crew step is in!');
  const forge=shifts.find(d=>d.kind==='refine'), dig=shifts.find(d=>d.kind==='mine');
  if (!p.ore && forge && forge.done>0 && forge.done<forge.required) {
    return lead('Badger needs a shard','Forge '+forge.done+'/'+forge.required+' · Dig or raid for a shard before your next forge.');
  }
  if (p.ore && forge && forge.next===forge.required) return lead('Last forge today','Guard the shard until Badger finishes the final step.');
  if (p.ore && !forge?.credited) return lead('Guard your shards',forge ?
    'Forge '+forge.done+'/'+forge.required+' · Keep a shard until the final step.' : 'Check on Forge Badger to turn a shard into Alpha.');
  if (step && !delivered) return lead(title,'First stamp earned. Finish the Sky Mail route.');
  if (step) return lead('Sky Mail delivered','A new letter arrives at the next daily reset.');
  if (dig) return lead('Dig '+dig.done+'/'+dig.required,'Earn a step today for your Sky Mail stamp.');
  return lead(title,delivered ? 'One Dig or Forge step earns your second stamp.' : 'Check the crew and try today’s Sky Mail puzzle.');
}
