/** Advice from public data already on the chart. No scouting requests here. */
import type { PlayerState } from './empire';
import { fleetUnknown } from './tactics';
import { wardKeeper } from './war';
import { skyFull } from '../realm';

/** Check the rival even when my own king is asleep. */
export function denStatus(foe: PlayerState | undefined, me: PlayerState | null) {
  if (!foe?.planetId || !foe.planet || foe.planet.Planet.id !== foe.planetId ||
      foe.planet.Planet.owner !== foe.playerId) return 'unknown';
  if (skyFull(foe.planet, me)) return 'full';
  if (foe.fleet?.status !== 'away' && fleetUnknown(foe)) return 'unknown';
  return wardKeeper(foe) ? 'guarded' : 'open';
}

export function reportAge(at: number | undefined, now: number) {
  if (!at || at < 0 || !Number.isFinite(at) || at > now) return 'AGE UNKNOWN';
  const seconds = Math.floor((now - at) / 1000);
  if (seconds < 15) return 'JUST NOW';
  if (seconds < 60) return seconds + 's AGO';
  if (seconds < 3600) return Math.floor(seconds / 60) + 'm AGO';
  if (seconds < 86400) return Math.floor(seconds / 3600) + 'h AGO';
  return Math.floor(seconds / 86400) + 'd AGO';
}

/** Unwatch drops a rival's entire report. Keep only a short-lived warning
 * so another throw of the dice won't send the scout to that full sky.
 * Manual visits remain possible, and a new read supersedes the warning. */
export class FullSkies {
  private until = new Map<string, { planet: string; at: number }>();

  record(foe: PlayerState, me: PlayerState | null) {
    if (denStatus(foe, me) === 'full') {
      this.until.set(foe.playerId, { planet: foe.planetId, at: foe.readAt + 60_000 });
    } else if (foe.planet) this.until.delete(foe.playerId);
  }

  has(id: string, planet: string, now: number) {
    const entry = this.until.get(id);
    return !!entry && entry.at > now && entry.planet === planet;
  }

  expire(now: number) {
    const before = this.until.size;
    for (const [id, entry] of this.until) if (entry.at <= now) this.until.delete(id);
    return before !== this.until.size;
  }
}
