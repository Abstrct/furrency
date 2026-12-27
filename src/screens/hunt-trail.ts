/* Comet Fox reads the map and the ONE den the player inspected. No extra
 * watchers, persisted opponents, or changes to who can actually raid. */
import type { Chief } from '../net/roster';
import type { PlayerState } from '../game/empire';
import { denStatus } from '../game/hunt-guide';
import { inKingRange } from '../game/tactics';
import { readyToLeave, snatchThreats } from '../game/raid-brief';
import { alive, forecast, guardsOf, reach, wyrmOf } from '../game/war';

type Row = Pick<Chief, 'id' | 'planetId' | 'fleetId' | 'ore' | 'lastAction'>;
type Den = { mine: boolean; ore: number; nap: number };

export const quietLoot = (d: Den) => !d.mine && d.ore > 0 && d.nap > 600 && Number.isSafeInteger(d.nap);
function priority(d: Den) {
  if (d.mine) return 0;
  if (!d.ore) return -1;
  if (quietLoot(d)) return d.ore >= 2 ? 4 : 3;
  return d.nap > 0 ? 2 : 1;
}
export function trailOrder(a: Den, b: Den) {
  return priority(b) - priority(a) || (quietLoot(a) && b.nap - a.nap) || b.ore - a.ore || b.nap - a.nap;
}

/** Look for two or more shards first within idle dens. Roll among the
 * oldest close ties (within 1% of the longest rest), then move on. */
export function scoutPool<T extends Den & { id: string }>(available: T[], seen: ReadonlySet<string>) {
  const unseen = seen.size ? available.filter(d => !seen.has(d.id)) : available;
  const pool = unseen.length ? unseen : available;
  if (!pool.length) return pool;
  const best = pool.reduce((a, b) => trailOrder(a, b) <= 0 ? a : b);
  const rank = priority(best);
  return pool.filter(d => priority(d) === rank && (rank < 3 || d.nap >= best.nap * .99));
}

const fresh = (at: number, now: number) => at > 0 && at <= now && now - at < 60_000;

/** Only keep the fields needed to offer a return trip to a recent lead.
 * Following it opens another report, never a cached combat preview. */
export type PickedDen = Row & { title: string; rank: number; at: number; myRead: number };

export function stillThere(pick: PickedDen, row: Row | undefined, me: PlayerState | null, now: number) {
  return !!row && me?.readAt === pick.myRead && fresh(me.readAt, now) && fresh(pick.at, now) &&
    row.id === pick.id && row.planetId === pick.planetId &&
    row.fleetId === pick.fleetId && row.ore === pick.ore && row.lastAction === pick.lastAction;
}

export function betterPick(old: PickedDen | undefined, next: PickedDen | undefined) {
  if (!next || !old) return next || old;
  if (old.id === next.id || next.rank > old.rank || (next.rank === old.rank && next.ore > old.ore)) return next;
  return old;
}

export function inspectDen(row: Row, foe: PlayerState, me: PlayerState | null, quiet: boolean, now: number) {
  const king = wyrmOf(foe), fleet = foe.fleet;
  const away = fleet?.status === 'away';
  const changed = row.id !== foe.playerId || row.planetId !== foe.planetId || (row.fleetId && row.fleetId !== foe.fleetId) ||
    row.lastAction > foe.lastAction || row.ore !== foe.ore;
  // A missing slot read is not evidence that the king has no bodyguards.
  const missing = (id: string) => !!id && !foe.structs.get(id)?.type;
  const incomplete = !away && (king?.defenders?.some(missing) ||
    [fleet?.land, fleet?.air, fleet?.water, fleet?.space].some(ids => ids?.some(missing)));
  const state = changed ? 'unknown' : denStatus(foe, me);
  const stamp = changed ? 'CHANGED' : !fresh(foe.readAt, now) ? 'STALE' : incomplete ? 'PARTIAL' : '';
  const guards = !away && king && alive(king) && king.online ? guardsOf(king, foe) : [];
  const pack = [...foe.structs.values()].filter(s => alive(s) && s.type!.category === 'fleet' && s.typeId !== 1);
  const fighters = away ? [] : pack.filter(s => s.online);
  const threats = me && fighters.length ? snatchThreats(me, foe).length : 0;
  const shield = foe.planet?.planetAttributes?.planetaryShield;
  const ward = shield == null || String(shield).trim()==='' ? NaN : Number(shield);
  // A fallen king opens the snatch, but the rest of the pack still fights.
  const warning = threats ? threats + (threats === 1 ? ' foe' : ' foes') + ' could hit your king during the snatch.' :
    fighters.length ? 'Their pack can still fight during the snatch.' : '';
  const danger = ward > 25 ? warning + (warning ? ' High Ward can slow it.' : 'High Ward can slow the snatch.') : warning;
  const title = state === 'full' ? 'SKY FULL' : state === 'unknown' || incomplete ? 'UNKNOWN' :
    state === 'open' ? 'OPEN' : guards.length ? guards.length + (guards.length === 1 ? ' GUARD' : ' GUARDS') :
      pack.length ? 'NO GUARDS' : 'LONE KING';
  const reachers = inKingRange(me, foe);
  let pick: PickedDen | undefined;
  let riskyDuel = false;
  // A king with no cover can still hit back. A low-health attacker may
  // lose even that duel. Only flag favorable straight trades, never a win.
  if (!stamp && row.ore > 0 && me && fresh(me.readAt, now) &&
      !(away && fleet.locationId === me.planetId) && readyToLeave(me, foe) === state) {
    const opening = state === 'guarded' && king && king.health > 0 && !fighters.length && reachers.some(a => {
      const w = reach(a, king).weapon;
      const f = w && forecast(a, king, w, foe);
      if (!f || f.guard || f.land < 1 || !f.dmg.min) return false;
      const hits = Math.ceil(king.health / f.dmg.min);
      const favorable = !f.lost && a.health > (hits - 1) * f.backMax;
      riskyDuel = !favorable && reachers.length === 1 && a.id === me.fleet?.commandStruct;
      return favorable;
    });
    const tier = state === 'open' ? 8 : opening ? pack.length ? 2 : 3 : 0;
    if (tier && !fighters.length && ward >= 0 && ward <= 25) {
      const { id, planetId, fleetId, ore, lastAction } = row;
      pick = { id, planetId, fleetId, ore, lastAction, title, rank: tier + (quiet ? 4 : 0), at: foe.readAt, myRead: me.readAt };
    }
  }
  return { state, title, stamp, guards, pack, reachers, pick, riskyDuel, danger };
}
