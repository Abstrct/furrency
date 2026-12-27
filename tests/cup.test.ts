import { strict as assert } from 'node:assert';
import { AMBIT_FLAG, bundledType, refreshCatalogue, typeOf, type Ambit } from '../src/data/catalogue';
import { phase, practiceStrike, preview, rehearse, type Rehearsal } from '../src/game/practice';
import {
  advice, compareRuns, decodeRun, duels, encodeRun, medals, moveCode, readMove, replay, result, solve, startCup,
} from '../src/game/cup';

const perfect = [['11222'], ['11020', '11200'], ['31222'], ['020', '200'], ['33220'], ['121212']];
const codes = ['C111122260', 'C121102045', 'C133122264', 'C1402043', 'C153322011', 'C1612121227'];
assert.equal(duels.length, 6);
assert.equal(new Set(duels.map(d => d.rival)).size, 6);
assert.equal(new Set(perfect.flat()).size, perfect.flat().length);
assert.equal(moveCode(2, 0), '');
assert.equal(moveCode(1, -1), '');
for (const bad of ['4', '03', '-1', '0\n', '①', 'x', '', 0, null]) assert.equal(readMove(bad as string), null);

// Every legal line, including detours after a partner falls. Check each
// prefix independently of the game's solver. Terminal routes never extend.
let positions = 0, wins = 0, recoveries = 0;
for (const [index, duel] of duels.entries()) {
  const start = startCup(index);
  const allWins: string[] = [], perfectWins: string[] = [];
  const lines = new Map<string, string[]>();
  assert.equal(start.rivals[1].typeId, duel.rival);
  for (const u of [...start.ours, ...start.rivals]) {
    assert(u.type!.possibleAmbit & AMBIT_FLAG[u.ambit as Ambit]);
    assert.equal(u.health, u.type!.maxHealth);
  }
  function visit(b: Rehearsal, moves: string): string[] {
    positions++;
    const victories: string[] = [];
    assert.deepEqual(replay(index, moves), b);
    const won = phase(b) === 'open';
    if (won) {
      wins++;
      const score = result(index, moves)!;
      const harm = b.ours.reduce((n, u) => n + u.type!.maxHealth - u.health, 0);
      const goal = [
        harm === 0, harm <= 2, b.ours[0].health === 6, b.ours[0].health >= 4, harm <= 1,
        [...moves].every((d, n) => !n || readMove(d)!.striker !== readMove(moves[n - 1])!.striker),
      ][index];
      assert.deepEqual(score, { medals: 1 + Number(goal) + Number(b.pulse <= duel.par), pulse: b.pulse,
        damage: harm, strikes: moves.length, goal });
      const token = encodeRun(index, moves);
      assert.deepEqual(decodeRun(token), { index, moves });
      // Every one-character transcription error and neighboring transposition fails.
      for (let n = 0; n < token.length; n++) {
        const replace = (s: string) => token.slice(0, n) + s + token.slice(n + 1);
        for (const ch of '0123456789') if (ch !== token[n]) assert.equal(decodeRun(replace(ch)), null);
        if (n > 0 && token[n] !== token[n - 1]) {
          assert.equal(decodeRun(token.slice(0, n - 1) + token[n] + token[n - 1] + token.slice(n + 1)), null);
        }
      }
      victories.push(moves);
      allWins.push(moves);
      if (score.medals === 3) {
        perfectWins.push(moves);
        assert(/[01]/.test(moves) && /[23]/.test(moves), 'a single striker earned every medal');
        const hints = [...moves].map((_, i) => advice(index, moves.slice(0, i)).hint);
        assert.equal(new Set(hints).size, moves.length, 'hints should teach each position on a perfect line');
      }
    } else {
      assert.equal(result(index, moves), null);
      assert.equal(medals(index, moves), 0);
      assert.equal(encodeRun(index, moves), '');
    }
    for (let striker = 0; striker < 2; striker++) for (let mark = 0; mark < 2; mark++) {
      const digit = moveCode(striker, mark);
      assert.deepEqual(readMove(digit), { striker, mark });
      const shot = preview(b, striker, mark);
      if (!shot) {
        assert.equal(replay(index, moves + digit), null);
        continue;
      }
      assert.equal(phase(b), 'fight');
      assert.equal(shot.dmg.min, shot.dmg.max);
      assert.equal(shot.land, 1);
      assert.equal(shot.backAvg, shot.backMax);
      assert(shot.lost === 0 || shot.lost === 1);
      const next = practiceStrike(b, striker, mark);
      assert.equal(next.pulse, b.pulse + shot.arm.charge);
      assert.equal(next.ours[striker].health, Math.max(0, b.ours[striker].health - shot.backMax));
      assert.equal(next.rivals[b.rivals.indexOf(shot.hitsOn)].health, Math.max(0, shot.hitsOn.health - shot.dmg.max));
      victories.push(...visit(next, moves + digit));
    }
    lines.set(moves, victories);
    return victories;
  }
  visit(start, '');
  assert.deepEqual(startCup(index), start, 'solver must not mutate boards');
  assert.deepEqual(perfectWins, perfect[index]);
  assert(allWins.length > perfectWins.length);
  assert.equal(encodeRun(index, solve(index)!), codes[index]);
  for (const [prefix, options] of lines) {
    const hint = advice(index, prefix);
    assert(hint.hint.length > 10 && hint.hint.length <= 100);
    assert.equal(hint.doomed, options.length === 0);
    const choice = solve(index, prefix);
    if (!options.length) {
      recoveries++;
      assert.equal(choice, null);
      assert(hint.rewind > 0 && hint.rewind <= prefix.length);
      assert(lines.get(prefix.slice(0, -hint.rewind))!.length, 'undo should recover a playable position');
      for (let n = 1; n < hint.rewind; n++) assert.equal(lines.get(prefix.slice(0, -n))!.length, 0);
    } else {
      assert.equal(hint.rewind, 0);
      assert(choice && options.includes(choice));
      for (const other of options) assert(compareRuns(index, choice, other) >= 0, 'solver missed a better victory');
    }
  }
  console.log(duel.title, '·', allWins.length, 'wins · top routes', perfectWins.join(', '));
}
assert.equal(wins, 262);
assert(recoveries > 0);
assert.equal(compareRuns(1, '11020', '11200'), 0);
assert.equal(compareRuns(3, '020', '200'), 0);
assert(compareRuns(3, '020', '000') > 0); // Medals beat speed.
assert(compareRuns(2, '11222', '33222') > 0); // Equal medals, less Pulse.
assert(compareRuns(0, '12122', '12212') > 0); // Equal medals and Pulse, less damage.
assert(compareRuns(0, '12122', '') > 0);
assert.equal(compareRuns(0, 'bogus', ''), 0);
assert.equal(preview(startCup(0), 0, 0), null);
assert.equal(preview(startCup(1), 0, 0)?.guard?.typeId, 6);
assert.equal(preview(startCup(2), 1, 0)?.backMax, 2);
assert.equal(advice(2, '22').doomed, true);
assert.equal(replay(3, '020')!.rivals[1].health, 3);
assert.equal(replay(5, '121212')!.ours[1].health, 1);
assert.match(advice(5, '2').hint, /one more counter/);
assert.match(advice(5, '22').hint, /1 HP/);
assert.equal(advice(5, '222').doomed, true);

// The format is canonical, bounded and versioned. A well-formed check
// digit on an impossible, incomplete or post-victory sequence is insufficient.
for (const bad of [NaN, -1, 0.5, 6, Infinity, '0']) {
  assert.throws(() => startCup(bad as number), RangeError);
  assert.equal(replay(bad as number, ''), null);
  assert.equal(solve(bad as number), null);
}
for (const bad of ['', 'C1', codes[0].toLowerCase(), codes[0] + '\n', ' ' + codes[0], codes[5].replace('C1', 'C2'),
  'C1/1/11222', 'C10', 'C171122200', 'C101122200', '%00', 'C11' + '1'.repeat(10000), null, 111122260]) {
  assert.equal(decodeRun(bad as string), null);
}
for (const moves of ['0', '11', '222', '112221', '112222', '112224', '11222 ', '１１２２２', '11222\n', '1'.repeat(10000)]) {
  const body = '1' + moves;
  assert.equal(decodeRun('C1' + body + String(Number(body) % 97).padStart(2, '0')), null);
}
assert.equal(replay(0, '112222'), null);
assert.equal(replay(0, '11222x'), null);
assert.equal(replay(0, null as unknown as string), null);

// A browser may refresh its catalogue before or during a duel. Simulate it
// locally and ensure ongoing and newly started replays both keep their stats.
const before = duels.map((_, i) => startCup(i)), practice = rehearse(2);
const saved = globalThis.fetch;
const current = typeOf(1), original = { ...current };
try {
  globalThis.fetch = async () => Response.json({ StructType: [{ id: 1, maxHealth: 98, primaryWeaponCharge: 78 }] });
  await refreshCatalogue('http://fixture.invalid');
  assert.equal(current.maxHealth, 98);
  assert.equal(current.primaryWeaponCharge, 78);
  assert.deepEqual(rehearse(2), practice);
  const snapshot = bundledType(1);
  snapshot.maxHealth = 23;
  before[0].ours[0].type!.maxHealth = 57;
  assert.equal(startCup(0).ours[0].health, 6);
  assert.equal(bundledType(1).maxHealth, 6);
  for (const [index, code] of codes.entries()) {
    assert.deepEqual(decodeRun(code), { index, moves: perfect[index][0] });
    assert.equal(medals(index, perfect[index][0]), 3);
    if (index) assert.deepEqual(startCup(index), before[index]);
  }
} finally {
  Object.assign(current, original);
  globalThis.fetch = saved;
}
console.log('Cup:', positions, 'positions,', wins, 'legal wins,', recoveries, 'recoveries and catalogue isolation passed');
