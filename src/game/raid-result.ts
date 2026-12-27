import type { TxJob } from '../wallet/queue';
import type { PlayerState } from './empire';

function detail(data: unknown, key: string): Record<string, unknown> | undefined {
  if (!data || typeof data !== 'object') return;
  const payload = key in data ? (data as Record<string, unknown>)[key] : data;
  if (payload && typeof payload === 'object') return payload as Record<string, unknown>;
}

/** Read one confirmed transaction. A theft identifies both players, while an
 * empty victory needs a successful raid for this exact fleet and planet. */
export function raidResult(
  events: readonly { type: string; data?: unknown }[],
  playerId: string, enemyPlayerId: string, fleetId: string, planetId: string,
): { seized: number } | null {
  if (!playerId || !enemyPlayerId || playerId === enemyPlayerId || !Array.isArray(events)) return null;
  let seized = 0, theft = false, otherVictim = false, victory = false, otherRaid = false;
  for (const event of events) {
    if (!event) return null;
    if (event.type === 'EventOreTheft') {
      const d = detail(event.data, 'eventOreTheftDetail');
      if (d?.thiefPlayerId !== playerId) continue;
      if (d.victimPlayerId !== enemyPlayerId) { otherVictim = true; continue; }
      const amount = typeof d.amount === 'string' && /^\d+$/.test(d.amount) ? Number(d.amount) : d.amount;
      if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0 || !Number.isSafeInteger(seized + amount)) return null;
      seized += amount;
      theft = true;
    } else if (event.type === 'EventRaid') {
      const d = detail(event.data, 'eventRaidDetail');
      if (d && d.fleetId === fleetId && d.planetId === planetId && stopped(d.status)) return null;
      if (!d || (d.status !== 'raidSuccessful' && d.status !== 3 && d.status !== '3')) continue;
      if (fleetId && planetId && d.fleetId === fleetId && d.planetId === planetId) victory = true;
      else if (d.fleetId === fleetId || d.planetId === planetId) otherRaid = true;
    }
  }
  // When both event types are present, conflicting identities veto a partial match.
  if (theft) return victory || !otherRaid ? { seized } : null;
  return victory && !otherVictim ? { seized: 0 } : null;
}

function stopped(status: unknown) {
  if (status === 'attackerRetreated' || status === 5 || status === '5') return 'retreat';
  if (status === 'attackerDefeated' || status === 1 || status === '1') return 'defeat';
  return null;
}

export type RaidEnding =
  | { kind: 'won'; seized: number; height: number }
  | { kind: 'retreat' | 'defeat'; height: number };

/** A failed order, a pack that looks home and a raid that took nothing
 * are three different things. Only a matching event can end this story. */
export function raidEnding(
  events: Parameters<typeof raidResult>[0], height: number, playerId: string, enemyPlayerId: string, fleetId: string, planetId: string,
): RaidEnding | null {
  if (!confirmedHeight(height) || !playerId || !enemyPlayerId || playerId === enemyPlayerId ||
    !fleetId || !planetId || !Array.isArray(events)) return null;
  // One outcome per receipt. Never treat a malformed or contradictory loot
  // record as the zero-shard variant, or a successful order as a victory.
  let stop: ReturnType<typeof stopped> = null, won = false, theft = false, raid = false;
  for (const e of events) {
    if (!e || typeof e.type !== 'string') return null;
    if (e.type === 'EventOreTheft') {
      const d = detail(e.data, 'eventOreTheftDetail');
      if (!d || d.thiefPlayerId !== playerId || d.victimPlayerId !== enemyPlayerId) return null;
      theft = true;
    } else if (e.type === 'EventRaid') {
      const d = detail(e.data, 'eventRaidDetail');
      if (!d || d.fleetId !== fleetId || d.planetId !== planetId) return null;
      raid = true;
      const kind = stopped(d.status);
      if (kind) {
        if (stop && stop !== kind) return null;
        stop = kind;
      } else if (d.status === 'raidSuccessful' || d.status === 3 || d.status === '3') won = true;
    }
  }
  if (stop) return won || theft ? null : { kind: stop, height };
  if (raid && !won) return null;
  const prize = raidResult(events, playerId, enemyPlayerId, fleetId, planetId);
  return prize ? { kind: 'won', ...prize, height } : null;
}

type Receipt = Pick<TxJob, 'playerId' | 'msgs' | 'status' | 'updatedAt' | 'height' | 'events'>
  & Partial<Pick<TxJob, 'account' | 'signer' | 'createdAt' | 'unknown' | 'id'>>;
type Owner = Pick<PlayerState, 'account' | 'address' | 'planetId'> & Partial<Pick<PlayerState, 'fleet' | 'target'>>;
type Raider = Owner & Pick<PlayerState, 'playerId' | 'fleetId' | 'fleet' | 'target'>;
type Rival = Pick<PlayerState, 'playerId' | 'planetId'>;

function confirmedHeight(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}
function foreignFleet(fleet: PlayerState['fleet'] | undefined, playerId: string, fleetId: string) {
  return !!fleet && (!!fleet.owner && fleet.owner !== playerId || !!fleet.id && fleet.id !== fleetId);
}
function includesDefeat(j: Receipt, fleet: string) {
  return Array.isArray(j.events) && j.events.some(e => {
    if (e?.type !== 'EventRaid') return false;
    const d = detail(e.data, 'eventRaidDetail');
    return d?.fleetId === fleet && stopped(d.status) === 'defeat';
  });
}
function order(job: Receipt, player: string, fleet: string, owner?: Owner) {
  if (job?.playerId !== player || !Array.isArray(job.msgs) || job.msgs.length !== 1) return;
  const m = job.msgs[0];
  if (!m?.value || typeof m.typeUrl !== 'string') return;
  if (job.signer && job.signer !== m.value.creator) return;
  if (owner && (job.account !== owner.account || owner.address && job.signer !== owner.address)) return;
  const type = m.typeUrl.split('.').pop();
  if (type === 'MsgStructAttack') return 'blow';
  if (m.value.fleetId !== fleet && (owner || m.value.fleetId != null)) return;
  if (type === 'MsgFleetMove') return 'move';
  if (type === 'MsgPlanetRaidComplete') return 'claim';
}

/** A reload can land between the pack coming home and the player seeing the result.
 * Use dispatch order rather than array order (Howls get inserted at the front)
 * or response time (an old job can be rediscovered minutes later). */
export function recentEnding(
  jobs: readonly Receipt[], playerId: string, enemyPlayerId: string, fleetId: string, planetId: string,
  now = Date.now(), owner?: Owner,
): RaidEnding | null {
  if (foreignFleet(owner?.fleet, playerId, fleetId) ||
    owner?.fleet?.status === 'away' && owner.fleet.locationId !== planetId) return null;
  let latest: Receipt | undefined;
  let lastHeight = 0;
  for (const j of jobs) {
    const type = order(j, playerId, fleetId, owner);
    if (!type) continue;
    // An attack can end our trip if its counter felled our king.
    if (type === 'blow' && !includesDefeat(j, fleetId)) continue;
    if (j.status === 'success' && confirmedHeight(j.height)) lastHeight = Math.max(lastHeight, j.height);
    const when = j.createdAt ?? j.updatedAt;
    const previous = latest ? latest.createdAt ?? latest.updatedAt : 0;
    if (!latest || when > previous || (when === previous && (j.status !== 'success' ||
      latest.status === 'success' && (j.height || 0) > (latest.height || 0)))) latest = j;
  }
  if (!latest || latest.status !== 'success' || latest.unknown || !confirmedHeight(latest.height) ||
    latest.createdAt != null && latest.createdAt > latest.updatedAt ||
    latest.height < lastHeight || !(now >= latest.updatedAt && now - latest.updatedAt <= 600_000) ||
    owner?.target && Number(owner.target.planetAttributes?.blockStartRaid) > latest.height) return null;
  const end = raidEnding(latest.events || [], latest.height, playerId, enemyPlayerId, fleetId, planetId);
  const type = order(latest, playerId, fleetId, owner);
  if (type === 'blow') return end?.kind === 'defeat' ? end : null;
  if (type === 'move') {
    const to = latest.msgs[0].value.destinationLocationId;
    if (to && (to === planetId || owner && to !== owner.planetId)) return null;
    return end?.kind === 'retreat' ? end : null;
  }
  return end;
}

export function recentRaid(...args: Parameters<typeof recentEnding>) {
  const end = recentEnding(...args);
  return end?.kind === 'won' ? { seized: end.seized, height: end.height } : null;
}

/** Public events have no local account attached. Only accept them on the
 * active trip, after the opening snapshot and any already reviewed ending.
 * A local settlement can arrive after the pack is home and needs queue proof. */
export function liveEnding(
  events: Parameters<typeof raidResult>[0], height: number, p: Raider, f: Rival,
  jobs: readonly Receipt[], floor: number, source?: Receipt,
): RaidEnding | null {
  if (!confirmedHeight(height) || height <= floor) return null;
  const end = raidEnding(events, height, p.playerId, f.playerId, p.fleetId, f.planetId);
  if (!end) return null;
  if (foreignFleet(p.fleet, p.playerId, p.fleetId)) return null;
  if (p.fleet?.status === 'away') {
    if (p.fleet.locationId !== f.planetId || (p.target && p.target.Planet.owner !== f.playerId) ||
      Number(p.target?.planetAttributes?.blockStartRaid) > height) return null;
  } else if (!source) return null;
  if (source) {
    const now = Date.now();
    const matches = (rows: readonly Receipt[]) => {
      const receipt = recentEnding(rows,p.playerId,f.playerId,p.fleetId,f.planetId,now,p);
      return receipt?.height === height && receipt.kind === end.kind &&
        (end.kind !== 'won' || receipt.kind === 'won' && end.seized === receipt.seized);
    };
    if (!matches([source])) return null;
    // Priority claims go to the front. A full history may evict that row
    // between settlement and the callback. Rejoin it for this check only,
    // never displacing a conflicting reply or a newer dispatch.
    const pruned = source.id && order(source,p.playerId,p.fleetId,p) === 'claim' &&
      !jobs.some(j => j.id === source.id || j.height === height && order(j,p.playerId,p.fleetId,p) === 'claim');
    if (!matches(pruned ? [...jobs,source] : jobs)) return null;
  } else {
    for (const j of jobs) {
      const type = order(j,p.playerId,p.fleetId,p);
      if (type && type !== 'blow' && j.status === 'success' && j.height && j.height > height) return null;
    }
  }
  return end;
}

/** Scope the recap to the latest *outbound* move. The return move carries
 * the ending itself and must not erase the trip it belongs to. Missing proof
 * of departure is safer to describe as missing than filling from another raid. */
export function raidHistory(jobs: readonly Receipt[], p: Raider, f: Rival, end: RaidEnding) {
  const entries: { height: number; data: unknown }[] = [];
  let departure = 0, previousEnd = 0, destination: unknown;
  for (const j of jobs) {
    if (j.status !== 'success' || !confirmedHeight(j.height) || j.height >= end.height) continue;
    const type = order(j,p.playerId,p.fleetId,p);
    if (!type) continue;
    if (type === 'move' && j.height > departure) {
      departure = j.height;
      destination = j.msgs[0].value.destinationLocationId;
    }
    if (type === 'claim' || type === 'blow' && includesDefeat(j, p.fleetId)) {
      previousEnd = Math.max(previousEnd, j.height);
    }
  }
  if (!departure || departure <= previousEnd || destination !== f.planetId) return entries;
  const seen = new Set<string>();
  for (const j of jobs) {
    if (j.status !== 'success' || !confirmedHeight(j.height) || j.height < departure ||
      j.height > end.height || order(j,p.playerId,p.fleetId,p) !== 'blow' || !Array.isArray(j.events)) continue;
    for (const e of j.events) {
      if (e?.type !== 'EventAttack') continue;
      const d = detail(e.data,'eventAttackDetail');
      if (!d?.attackerStructId || d.attackerPlayerId !== p.playerId || !Array.isArray(d.eventAttackShotDetail)) continue;
      const shooter = j.msgs[0].value.operatingStructId;
      if (shooter && shooter !== d.attackerStructId) continue;
      const shots = d.eventAttackShotDetail.filter(s => s?.targetPlayerId === f.playerId && s.targetStructId);
      if (!shots.length) continue;
      // The same confirmed attack can be heard via more than one callback.
      const key = [j.height, d.attackerStructId, ...shots.map(s=>s.targetStructId)].join('/');
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push({height:j.height,data:{...d,eventAttackShotDetail:shots}});
    }
  }
  return entries.sort((a,b)=>a.height-b.height);
}

/** An old home snapshot can survive a whole short trip. Never use it
 * as evidence of today's safe return or of a particular shard balance. */
export function packPosition(p: Owner & Pick<PlayerState,'playerId'|'fleetId'|'readHeight'|'readAt'>,
  end: RaidEnding, now = Date.now(), jobs: readonly Receipt[] = []) {
  if (!p.planetId || !p.fleet || !confirmedHeight(p.readHeight) || p.readHeight < end.height ||
    !(now >= p.readAt && now - p.readAt < 120_000) || foreignFleet(p.fleet,p.playerId,p.fleetId)) return 'checking';
  if (jobs.some(j => j.status === 'success' && j.height === end.height && j.updatedAt > p.readAt &&
    order(j,p.playerId,p.fleetId,p))) return 'checking';
  if (p.fleet.status === 'onStation' && p.fleet.locationId === p.planetId) return 'home';
  if (p.fleet.status === 'away' && p.fleet.locationId && p.fleet.locationId !== p.planetId) return 'away';
  return 'checking';
}
