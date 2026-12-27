/* Shared, read-only scouting advice. An incomplete fleet read is never proof
 * that a king fell or that a den is undefended. */
import type { OwnedStruct, PlayerState } from './empire';
import { alive, guardsOf, isWyrm, pct, reach, wardKeeper, wyrmOf, type Forecast, type Move } from './war';
import { beastName } from '../lore';
import { skyFull } from '../realm';
import { scoutPath } from './scout-path';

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

export function currentRaid(me: PlayerState, village = false) {
  const owner = me.target?.Planet.owner;
  return scoutPath(village ? 'lantern' : undefined).link('prowl', owner && /^1-\d+$/.test(owner) ? owner : null);
}

/** The report describes who can aim at the king now. A guard can still
 * take the blow, and a reachable target does not guarantee a safe hit. */
export function inKingRange(me: PlayerState | null, foe?: PlayerState) {
  const king = foe && wardKeeper(foe);
  if (!me || !king || fleetUnknown(me)) return [];
  return [...me.structs.values()].filter(a =>
    alive(a) && a.online && a.type?.category === 'fleet' && reach(a, king).weapon);
}

export function denRisk(p: PlayerState) {
  return p.ore > 0 ? 'Your king leaves ' + p.ore.toLocaleString() + (p.ore === 1 ? ' shard' : ' shards') + ' exposed at home.'
    : 'Your king won’t guard your den while away.';
}

/** Public readings can be useful even with a lost feed. Never present a
 * cached roster or an old close-up as a freshly verified defense. */
export function scoutStamp(s: {
  offline: boolean; lost: boolean; failed?: boolean; source?: string;
  readAt?: number; now: number; maxAge: number;
}) {
  if (s.offline) return 'OFFLINE';
  if (s.source === 'cache' || s.failed) return 'SAVED';
  if (s.source === 'partial') return 'PARTIAL';
  if (s.readAt && s.now - s.readAt >= s.maxAge) return 'STALE';
  if (s.lost) return 'FEED DOWN';
  return '';
}

/** Keep raw queue reasons and remote error strings out of the HUD. */
export function raidWait(reason?: string) {
  const text = reason || '';
  const pulse = /^charging (\d+)\/(\d+)$/.exec(text);
  if (pulse) return 'PULSE ' + pulse[1] + '/' + pulse[2];
  if (/not in this soulstone/i.test(text)) return 'CHECK PAW';
  if (/locked|sealed/i.test(text)) return 'UNLOCK PAW';
  if (/behind another action|previous action landing|^signing$/.test(text)) return 'OTHER MOVE FIRST';
  if (text === 'next bell') return 'NEXT BEAT';
  if (/network|timed? out|ECONN|fetch|unavailable/i.test(text)) return 'WAITING FOR LINK';
  return text ? 'RETRYING' : 'IN LINE';
}

/** The striker's forecast covers a single blow. It says nothing about
 * leaving your den, or about another pack striking your king later. */
export function raidCaution(p: PlayerState, a?: OwnedStruct, f?: Forecast | null) {
  const king = wyrmOf(p);
  if (fleetUnknown(p) || !king || !alive(king) || !king.online) return '';
  if (a && f && f.lost > 0) {
    const fighter = isWyrm(a) ? 'your king' : beastName(a.typeId);
    const chance = f.lost < .01 ? 'under 1%' : f.lost > .99 ? 'over 99%' : pct(f.lost);
    return f.lost >= 1 ? 'If you pounce, ' + fighter + ' falls.' :
      'Pouncing puts ' + fighter + ' at risk · ' + chance + ' chance of falling.';
  }
  const cover = guardsOf(king, p).find(g => g.ambit === king.ambit);
  if (p.ore > 0) return denRisk(p);
  if (cover) return beastName(cover.typeId) + ' shields your king. If the king falls, the raid ends.';
  return 'Your king travels without cover. If it falls, the raid ends.';
}

/** Return to the first visible den even if a fresh read reshuffled the
 * ranking. A vanished den falls back to the nearest remaining page. */
export function scoutPage(rows: readonly { id: string }[], size: number, page: number, anchor?: string) {
  const index = anchor ? rows.findIndex(d => d.id === anchor) : -1;
  return index >= 0 ? Math.floor(index / size) : Math.max(0, Math.min(page, Math.ceil(rows.length / size) - 1));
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
