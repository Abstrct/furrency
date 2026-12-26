import { dailySeed, replay, type Cavern } from './arcade';

const key = 'furrency.daily.mole.v1';
let session: string | undefined;

/** Only a replayable set of moves is saved. Scores are always recomputed. */
export function dailyBest(day = dailySeed()) {
  let code = session;
  try { code ??= localStorage.getItem(key) ?? undefined; } catch { /* memory only */ }
  const run = replay(code);
  return code && run?.seed === day ? { ...run, code } : null;
}

export function saveRun(game: Cavern, day = dailySeed()) {
  if (!game.ended || game.seed !== day) return;
  const code = 'mole.' + game.seed + '.' + game.path;
  const run = replay(code);
  if (!run || run.points <= (dailyBest(day)?.points ?? -1)) return;
  try { localStorage.setItem(key, code); session = undefined; }
  catch { session = code; }
}

/** Compare only today's replayable routes in the player's private collection.
 * Keep the best route for each distinct appearance. No claim of identity. */
export function standings(entries: {look:string; name:string; code:string}[], day=dailySeed()) {
  const byLook = new Map<string,{name:string; points:number; code:string}>();
  for (const {look,name,code} of entries) {
    const result = replay(code);
    if (!result || result.seed !== day || (byLook.get(look)?.points ?? -1) >= result.points) continue;
    byLook.set(look,{name,points:result.points,code});
  }
  return [...byLook.values()].sort((a,b)=>b.points-a.points);
}
