import { dailySeed, replay, type Cavern } from './arcade';

const key = 'furrency.daily.mole.v1';
const lastKey = key + '.latest';
const session = new Map<string,string>();

/** Only a replayable set of moves is saved. Scores are always recomputed. */
function read(k: string) {
  let code = session.get(k);
  try { code ??= localStorage.getItem(k) ?? undefined; } catch { /* memory only */ }
  const run = replay(code);
  return code && run ? { ...run, code } : null;
}
function write(k: string, code: string) {
  try { localStorage.setItem(k, code); session.delete(k); }
  catch { session.set(k, code); }
}
export function dailyBest(day = dailySeed()) {
  const run = read(key);
  return run?.seed === day ? run : null;
}

/** Also remembers a friend's older cave. It must never replace today's record. */
export function latestRun() { return read(lastKey); }

export function saveRun(game: Cavern, day = dailySeed()) {
  if (!game.ended) return;
  const code = 'mole.' + game.seed + '.' + game.path;
  const run = replay(code);
  if (!run) return;
  write(lastKey, code);
  if (run.seed === day && run.points > (dailyBest(day)?.points ?? -1)) write(key, code);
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
