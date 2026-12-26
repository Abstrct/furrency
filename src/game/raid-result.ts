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
      if (!d || (d.status !== 'raidSuccessful' && d.status !== 3 && d.status !== '3')) continue;
      if (fleetId && planetId && d.fleetId === fleetId && d.planetId === planetId) victory = true;
      else if (d.fleetId === fleetId || d.planetId === planetId) otherRaid = true;
    }
  }
  // When both event types are present, conflicting identities veto a partial match.
  if (theft) return victory || !otherRaid ? { seized } : null;
  return victory && !otherVictim ? { seized: 0 } : null;
}

/** A reload can land between the pack coming home and the player seeing the result.
 * A later dispatch, including an unconfirmed one, starts a different trip. */
export function recentRaid(
  jobs: readonly Pick<import('../wallet/queue').TxJob, 'playerId' | 'msgs' | 'status' | 'updatedAt' | 'height' | 'events'>[],
  playerId: string, enemyPlayerId: string, fleetId: string, planetId: string, now = Date.now(),
) {
  // Howls take priority and are inserted at the front of the queue.
  const latest = jobs.reduce<(typeof jobs)[number] | null>((last, j) => {
    if (j.playerId !== playerId || !j.msgs.some(m => /Msg(FleetMove|PlanetRaidComplete)$/.test(m.typeUrl))) return last;
    return !last || last.updatedAt < j.updatedAt ? j : last;
  }, null);
  if (!latest?.height || latest.status !== 'success' || now - latest.updatedAt > 600_000 || latest.msgs.some(m => m.typeUrl.endsWith('MsgFleetMove'))) return null;
  const prize = raidResult(latest.events || [], playerId, enemyPlayerId, fleetId, planetId);
  return prize ? { ...prize, height: latest.height } : null;
}
