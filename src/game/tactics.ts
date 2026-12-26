/* Shared, read-only scouting advice. An incomplete fleet read is never proof
 * that a king fell or that a den is undefended. */
import type { PlayerState } from './empire';
import { alive, wardKeeper, wyrmOf, type Move } from './war';
import { skyFull } from '../realm';

export function fleetUnknown(p: PlayerState) {
  return !!(p.fleetId && !p.fleet) || !!(p.fleet?.commandStruct && !wyrmOf(p)?.type);
}

export function raidReadiness(me: PlayerState | null, foe: PlayerState | undefined | null) {
  if (me?.fleet?.status === 'away' && me.fleet.locationId !== foe?.planetId) return 'elsewhere';
  if (me) {
    if (fleetUnknown(me)) return 'unknown';
    const king = wyrmOf(me);
    if (!king || !alive(king)) return 'missing';
    if (!king.online) return 'sleeping';
  }
  if (!foe?.planet) return 'unknown';
  if (skyFull(foe.planet, me)) return 'full';
  if (foe.fleet?.status !== 'away' && fleetUnknown(foe)) return 'unknown';
  return wardKeeper(foe) ? 'guarded' : 'open';
}

export function currentRaid(me: PlayerState) {
  const owner = me.target?.Planet.owner;
  return owner && /^1-\d+$/.test(owner) ? '#/prowl/' + owner : '#/prowl';
}

/** moves() already sorted these by the battle forecast. Show several strikers
 * before more pairings with the same one. A guard may intercept multiple marks. */
export function tacticalChoices(moves: readonly Move[]): Move[] {
  const useful = moves.filter(m => m.f.dmg.max > 0);
  const path = useful.filter(m => m.goal);
  const first: Move[] = [], rest: Move[] = [];
  const attackers = new Set<string>(), pairs = new Set<string>();
  for (const move of path.length ? path : useful) {
    const id = move.a.id, pair = id + '/' + move.f.hitsOn.id;
    if (pairs.has(pair)) continue;
    pairs.add(pair);
    if (attackers.has(id)) rest.push(move);
    else { first.push(move); attackers.add(id); }
    if (first.length === 6) break;
  }
  return first.concat(rest).slice(0, 6);
}
