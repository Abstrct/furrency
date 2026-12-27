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
  if (!playerId || !enemyPlayerId || playerId === enemyPlayerId) return null;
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
  if (!Number.isSafeInteger(height) || height <= 0 || !playerId || !enemyPlayerId || playerId === enemyPlayerId) return null;
  const prize = raidResult(events, playerId, enemyPlayerId, fleetId, planetId);
  if (prize) return { kind: 'won', ...prize, height };
  if (!fleetId || !planetId) return null;
  for (const e of events) {
    if (e?.type !== 'EventRaid') continue;
    const d = detail(e.data, 'eventRaidDetail');
    if (!d || d.fleetId !== fleetId || d.planetId !== planetId) continue;
    const kind = stopped(d.status);
    if (kind) return { kind, height };
  }
  return null;
}

/** A reload can land between the pack coming home and the player seeing the result.
 * A later dispatch, including an unconfirmed one, starts a different trip. */
export function recentEnding(
  jobs: readonly Pick<import('../wallet/queue').TxJob, 'playerId' | 'msgs' | 'status' | 'updatedAt' | 'height' | 'events'>[],
  playerId: string, enemyPlayerId: string, fleetId: string, planetId: string, now = Date.now(),
) {
  // Howls take priority and are inserted at the front of the queue.
  const latest = jobs.reduce<(typeof jobs)[number] | null>((last, j) => {
    if (j.playerId !== playerId || !j.msgs.some(m => /Msg(FleetMove|PlanetRaidComplete)$/.test(m.typeUrl))) return last;
    return !last || last.updatedAt < j.updatedAt ? j : last;
  }, null);
  if (!latest?.height || latest.status !== 'success' || !(now >= latest.updatedAt && now - latest.updatedAt <= 600_000)) return null;
  const end = raidEnding(latest.events || [], latest.height, playerId, enemyPlayerId, fleetId, planetId);
  if (latest.msgs.some(m => m.typeUrl.endsWith('MsgFleetMove'))) return end?.kind === 'retreat' ? end : null;
  return end;
}

export function recentRaid(...args: Parameters<typeof recentEnding>) {
  const end = recentEnding(...args);
  return end?.kind === 'won' ? { seized: end.seized, height: end.height } : null;
}
