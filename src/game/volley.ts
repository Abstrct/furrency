/* The presentation clock follows a confirmed report. It never resolves a
 * shot, advances the raid, or guesses which fighter dealt unknown damage. */
import type { Blow } from './war';

export type Strike = {
  at: number;
  kind: 'hit' | 'miss' | 'guard' | 'counter' | 'burst' | 'recoil' | 'spire';
  from: string | null;
  to: string;
  type: number;
  damage: number;
  evasion?: string;
};
export type Fall = { at: number; id: string };
export const contact = 280;

export function volley(blow: Blow) {
  const strikes: Strike[] = [], falls: Fall[] = [];
  let at = 0;
  function reply(kind: Strike['kind'], from: string, type: number, damage: number) {
    if (!damage) return;
    strikes.push({at,kind,from,to:blow.attackerId,type,damage});
    at += contact;
  }
  for (const s of blow.shots) {
    // An evasion is reported against the mark, a block against the guard.
    const to = s.evaded ? s.targetId : s.blockerId || s.targetId;
    strikes.push({at,kind:s.evaded ? 'miss' : s.blockerId ? 'guard' : 'hit',
      from:blow.attackerId,to,type:blow.attackerType,damage:s.damage,evasion:s.evadedBy});
    at += contact;
    if (s.blockerFelled && s.blockerId) falls.push({at,id:s.blockerId});
    if (s.targetFelled) falls.push({at,id:s.targetId});
    at += 300;
    for (const c of s.counters) reply('counter',c.by,c.type,c.dmg);
    reply('counter',s.targetId,s.targetType,s.back);
    reply('burst',s.targetId,s.targetType,s.rebound);
  }
  reply('recoil',blow.attackerId,blow.attackerType,blow.recoil);
  // Planetary damage has no identified shooter. Stamp it on the recipient
  // at the last contact, without adding a delay to the authoritative read.
  if (blow.cannon) strikes.push({at:Math.max(0,at-contact),kind:'spire',from:null,
    to:blow.attackerId,type:19,damage:blow.cannon});
  if (blow.attackerFelled) {
    falls.push({at,id:blow.attackerId});
    at += 500;
  }
  return {strikes,falls,duration:at};
}
