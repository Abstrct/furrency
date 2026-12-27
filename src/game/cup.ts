/** The Moonberry Cup, edition 1. Everything needed to play or judge a
 * challenge comes from its duel and strikes. No player, clock or live state. */
import type { Ambit } from '../data/catalogue';
import { fighter, phase, practiceStrike, type Rehearsal } from './practice';

interface Duel {
  title: string;
  intro: string;
  story: string;
  ending: string;
  par: number;
  goal: string;
  qualifies: (board: Rehearsal, moves: string) => boolean;
  lion: Ambit;
  partner: number;
  king: Ambit;
  rival: number;
}

const damage = (b: Rehearsal) => b.ours.reduce((n, u) => n + u.type!.maxHealth - u.health, 0);

export const duels: readonly Duel[] = [
  {
    title: 'Prickle Pops', lion: 'land', partner: 7, king: 'space', rival: 10,
    intro: '“Each sprinkle is hand-flung.”',
    story: 'Quill Hog fires sprinkles from Root. The king has floated all the way up to Star.',
    ending: '“You dodged the pink ones! Can I join your team for the final?”',
    par: 21, goal: 'Lose no HP', qualifies: b => !damage(b),
  },
  {
    title: 'Bat-ter Up', lion: 'air', partner: 4, king: 'air', rival: 6,
    intro: '“Behind me, Your Fluffiness!”',
    story: 'Shade Bat shields the king with a cloud of whipped cream. Owl brought a spoon.',
    ending: '“I lost the king in the cream. Found him by the purring.”',
    par: 17, goal: 'Lose at most 2 HP', qualifies: b => damage(b) <= 2,
  },
  {
    title: 'Tusk Tarts', lion: 'water', partner: 11, king: 'air', rival: 12,
    intro: '“One bite. Two punctures.”',
    story: 'Fang Walrus guards a tower of lemon tarts. The top one belongs to the sky king.',
    ending: '“The little holes in my tarts? That’s how you know I checked each one.”',
    par: 17, goal: 'Lion at full HP', qualifies: b => b.ours[0].health === b.ours[0].type!.maxHealth,
  },
  {
    title: 'Comet Crumbs', lion: 'land', partner: 2, king: 'land', rival: 3,
    intro: '“Bet you can’t catch me!”',
    story: 'Comet Fox zooms past with a stolen cookie. The king is cooling the whole tray.',
    ending: '“You went for the tray? Oh. Clever. Want half a cookie?”',
    par: 11, goal: 'Lion at 4 HP or more', qualifies: b => b.ours[0].health >= 4,
  },
  {
    title: 'Double Dip', lion: 'space', partner: 13, king: 'space', rival: 13,
    intro: '“There’s only one of me.”',
    story: 'Two Deep Minks, one chocolate fountain. The king is counting spoons from Star.',
    ending: '“You were seeing double. Now there’s only me and my identical sister.”',
    par: 23, goal: 'Lose at most 1 HP', qualifies: b => damage(b) <= 1,
  },
  {
    title: 'The Last Scoop', lion: 'land', partner: 10, king: 'air', rival: 9,
    intro: '“A verse for the victor.”',
    story: 'Quill Hog is back on your side! Iron Rhino guards the golden sundae and a poem.',
    ending: '“The gold is spun sugar. The Cup is a cone. Don’t eat that sundae alone.”',
    par: 24, goal: 'Switch Kin every turn', qualifies: (_, moves) => !/[01]{2}|[23]{2}/.test(moves),
  },
];

function valid(index: number) {
  return Number.isInteger(index) && index >= 0 && index < duels.length;
}

export function startCup(index: number): Rehearsal {
  if (!valid(index)) throw new RangeError('Unknown Cup duel');
  const d = duels[index];
  const king = fighter('rival', 1, d.king), guard = fighter('guard', d.rival);
  // A guard in another zone can counter without intercepting the hit.
  king.defenders.push(guard.id);
  return { chapter: index, pulse: 0, claimed: false,
    ours: [fighter('king', 1, d.lion), fighter('friend', d.partner)],
    rivals: [king, guard] };
}

/** One digit per strike, including the knockout. 0 and 1 belong to Lion,
 * 2 and 3 to the partner. Even digits pick the king, odd the guard. */
export function moveCode(striker: number, mark: number): string {
  return (striker === 0 || striker === 1) && (mark === 0 || mark === 1) ? String(striker * 2 + mark) : '';
}

export function readMove(digit: string) {
  if (typeof digit !== 'string' || !/^[0-3]$/.test(digit)) return null;
  return { striker: Number(digit) >> 1, mark: Number(digit) % 2 };
}

const MAX_STRIKES = 8;
/** A valid prefix, including a loss, is useful for Undo. A bad strike
 * anywhere rejects the whole line. An open board is already a Cup win. */
export function replay(index: number, moves: string) {
  if (!valid(index) || typeof moves !== 'string' || moves.length > MAX_STRIKES) return null;
  let board = startCup(index);
  for (const digit of moves) {
    const move = readMove(digit);
    if (!move) return null;
    const after = practiceStrike(board, move.striker, move.mark);
    if (after === board) return null;
    board = after;
  }
  return board;
}

function grade(board: Rehearsal, moves: string) {
  const { pulse, chapter } = board, duel = duels[chapter];
  const goal = duel.qualifies(board, moves);
  return { medals: 1 + Number(pulse <= duel.par) + Number(goal), goal, damage: damage(board), pulse, strikes: moves.length };
}

export function result(index: number, moves: string) {
  const board = replay(index, moves);
  return board && phase(board) === 'open' ? grade(board, moves) : null;
}

export function medals(index: number, moves: string) { return result(index, moves)?.medals ?? 0; }

type Score = ReturnType<typeof grade>;
function compare(a: Score, b: Score) {
  return a.medals - b.medals || b.pulse - a.pulse || b.damage - a.damage || b.strikes - a.strikes;
}

/** Positive favors a. Identical scores tie even if the two routes differ. */
export function compareRuns(index: number, a: string, b: string) {
  const x = result(index, a), y = result(index, b);
  return x && y ? compare(x, y) : Number(!!x) - Number(!!y);
}

/** C1, one-based duel, moves, two decimal check digits for copying mistakes.
 * Legality and score always come from replaying the whole line. */
export function encodeRun(index: number, moves: string) {
  if (!result(index, moves)) return '';
  const body = String(index + 1) + moves;
  return 'C1' + body + String(Number(body) % 97).padStart(2, '0');
}

export function decodeRun(token: string) {
  if (typeof token !== 'string' || !/^C1[1-6][0-3]{1,8}[0-9]{2}$/.test(token)) return null;
  const index = Number(token[2]) - 1, moves = token.slice(3, -2);
  return encodeRun(index, moves) === token ? { index, moves } : null;
}

// A small, finite tree per duel. Store only the winning strings and their
// scores. A hint can therefore recover a legal line after any detour.
type Line = { moves: string; score: Score };
const lines = new Map<string, Line | null>();
function best(board: Rehearsal, moves: string): Line | null {
  const key = board.chapter + moves, cached = lines.get(key);
  if (cached !== undefined) return cached;
  const state = phase(board);
  let pick: Line | null = state === 'open' ? { moves, score: grade(board, moves) } : null;
  if (state === 'fight' && moves.length < MAX_STRIKES) {
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) {
      const next = practiceStrike(board, a, b);
      if (next === board) continue;
      const line = best(next, moves + moveCode(a, b));
      if (line && (!pick || compare(line.score, pick.score) > 0)) pick = line;
    }
  }
  lines.set(key, pick);
  return pick;
}

export function solve(index: number, moves = '') {
  const board = replay(index, moves);
  return board ? best(board, moves)?.moves ?? null : null;
}

/** Explain why a move works at this position. Never advance the board or
 * feed an invalid replay into the solver as a partial attempt. */
function teach(board: Rehearsal, digit: string) {
  const [king, guard] = board.rivals;
  if (board.chapter === 0) {
    if (guard.health === 1) return 'One more Lion hit and Hog can’t counter Hare from Root.';
    if (guard.health) return 'Only Hare reaches Star. Have Lion stop Hog’s sprinkles in Root first.';
    if (king.health === 4) return 'The king has 4 HP. Two hits from Hare cost 10 Pulse.';
    return king.health === 2 ? 'Let Hare finish from Sky. Lion still can’t reach Star.'
      : 'Hog is out. Hare can reach the king in Star without taking a counter.';
  }
  if (board.chapter === 1 && guard.health) return guard.health === 1
    ? 'Bat is down to 1 HP. A direct hit from Lion costs 2 Pulse less than Owl.'
    : 'Aim Lion at Bat. Going for the king lets Bat block and the king hit back.';
  if (board.chapter === 2) {
    if (!guard.health) {
      if (king.health === 4) return 'Two more Otter leaps. A king in Sky can’t counter down in Tide.';
      return king.health === 2 ? 'Finish with Otter. Lion’s paws won’t reach that high.'
        : 'Otter can reach the sky king for just 3 Pulse per hit.';
    }
    if (digit === '1') return guard.health === 1
      ? 'Walrus has 1 HP. Lion can finish that tart for 3 Pulse without a counter.'
      : 'Only Otter reaches Sky. Protect Otter by sending Lion at Walrus.';
    return 'Let Otter take the bite. Target Walrus directly to keep Lion at full HP.';
  }
  if (board.chapter === 3 && guard.health) {
    if (digit === '2') return 'Fox can’t block from Star. Let Bear take a counter to protect Lion’s HP.';
    if (king.health === 6) return 'Skip the cookie. Lion hits for 3 Pulse. Watch the 2 HP counter.';
  }
  if (board.chapter === 4 && guard.health) {
    if (digit === '3') return guard.health === 1
      ? 'Their Mink has 1 HP. Knock it out directly to stop its counter.'
      : 'Hit their Mink directly. It strikes first if you aim for the king.';
    if (digit === '2') return 'Your Mink can hit the king from Tide. Watch for the other Mink’s counter.';
    return king.health <= 2 ? 'Lion can finish for 3 Pulse, but their Mink still hits first.'
      : 'Lion can take the 3 HP counter. Save enough HP for one more hit.';
  }
  if (board.chapter === 5) {
    if (digit === '1') {
      if (guard.health === 1) return 'Lion can stop Rhino’s last counter. Give Hog a clear shot.';
      if (board.ours[1].health === 1) return 'Hog has 1 HP. Stick with Lion until Rhino stops countering.';
      if (guard.health === 3 && board.ours[1].health === 2)
        return 'Hog can survive just one more counter. Start chipping Rhino’s armor with Lion.';
      return guard.health === 2 ? 'Give Lion the spoon again. Rhino’s armor still takes 1 damage.'
        : 'Hog only survives two counters. Start chipping Rhino’s armor with Lion.';
    }
    if (!guard.health) return 'Rhino is out. Hog can hit the sky king from Root without a counter.';
    return king.health === 6 ? 'Hog can reach Sky and take a counter. Save a turn for Lion.'
      : 'Hog can risk one more counter. Then Lion needs to stop Rhino.';
  }
  if (board.chapter === 4 && king.health === 6 && digit === '2')
    return 'The coast is clear. Your Mink can now reach Star without a counter.';
  if (king.health === 4 && digit === '0') return 'Lion can take a 2 HP counter now. The king won’t survive a second hit.';
  return digit === '2' ? 'Have your partner soften up the king. Save Lion’s cheaper strike for the finish.'
    : king.health <= 2 ? 'A fallen king can’t hit back. Lion can finish this for just 3 Pulse.'
      : 'A Lion hit costs 3 Pulse. Budget 2 HP for the king’s reply.';
}

export function advice(index: number, moves: string) {
  const board = replay(index, moves);
  if (!board) return { hint: 'This line doesn’t fit the duel. Restart to try again.', doomed: true, rewind: 0 };
  const line = best(board, moves);
  if (line) {
    const ceiling = line.score.medals < 3 ? 'Up to ' + line.score.medals + '★ now. ' : '';
    const hint = phase(board) === 'open' ? duels[index].ending : ceiling + teach(board, line.moves[moves.length]);
    return { hint, doomed: false, rewind: 0 };
  }
  let rewind = 1;
  while (rewind < moves.length && !solve(index, moves.slice(0, -rewind))) rewind++;
  const reason = !board.ours[0].health ? 'Lion fell to a counter.'
    : !board.ours[1].health ? 'Lion can’t reach their king alone.' : 'The guard will counter before you can finish.';
  return { hint: reason + ' Undo ' + rewind + (rewind === 1 ? ' strike.' : ' strikes.'), doomed: true, rewind };
}
