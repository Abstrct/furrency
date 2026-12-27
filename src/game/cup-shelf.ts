import { compareRuns, replay, result } from './cup';
import { cupIndex, cupMoves, cupRecords, storeCup, type Cup } from './cup-storage';
export { watchCup, sessionCup, welcomeCup, type Cup } from './cup-storage';

/** Count only complete, legal wins. A record always comes from a single run. */
export function readCup(player?: string | null): Cup {
  const records = cupRecords(player);
  const best = Array.from({ length: 6 }, (_, index) => {
    let winner = '';
    for (const record of records) {
      const moves = record.best[index];
      if (moves && result(index, moves) && (!winner || compareRuns(index, moves, winner) > 0)) winner = moves;
    }
    return winner;
  });
  const r = records[0]?.resume;
  return { best, resume:r && replay(r.index,r.moves) && !result(r.index,r.moves) ? { ...r } : null };
}

export function saveCup(index: number, moves: string, player?: string | null): void {
  if (!cupIndex(index) || !cupMoves(moves) || !replay(index, moves)) return;
  const progress = readCup(player);
  if (result(index, moves)) {
    const old = progress.best[index];
    if (!old || compareRuns(index, moves, old) > 0) progress.best[index] = moves;
    progress.resume = null;
  } else {
    // An empty line remembers the selected duel. Keep losses available for undo.
    progress.resume = { index, moves };
  }
  storeCup([progress], player);
}

/** The owner's Nook shows one attainable improvement, never a timer. */
export function cupStanding(player?: string | null) {
  const { best, resume } = readCup(player);
  const grades = best.map((line, i) => line ? result(i,line)!.medals : 0);
  return {
    won: best.filter(Boolean).length,
    medals: grades.reduce((a,b) => a+b,0),
    resume: resume?.index,
    next: grades.findIndex(n => n === 0),
    improve: grades.findIndex(n => n > 0 && n < 3),
  };
}
