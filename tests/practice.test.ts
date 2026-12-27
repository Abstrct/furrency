import { strict as assert } from 'node:assert';
import { capers, goals, nextGoal, phase, practiceHowl, practiceStrike, preview, recovery, rehearse, stars } from '../src/game/practice';
import { scoutPath } from '../src/game/scout-path';

for (let chapter = 0; chapter < capers.length; ++chapter) {
  const initial = rehearse(chapter);
  let r = initial;
  const clean = JSON.stringify(r);
  assert.equal(phase(r), 'fight');
  assert.equal(practiceHowl(r), r);
  assert.equal(practiceStrike(r, 9, 0), r);
  assert.equal(practiceStrike(r, 0, -1), r);
  assert.equal(preview(r, 0, 0)?.hitsOn.id, chapter ? 'guard' : 'rival');
  assert.equal(preview(r, 1, 0)?.backMax, 0);
  if (chapter === 2) {
    assert.equal(preview(r, 1, 1)?.cracks, true);
    assert.equal(preview(r, 0, 1)?.dmg.max, 1);
  }
  if (chapter) {
    for (let i = 0; i < 2; ++i) r = practiceStrike(r, chapter === 1 ? 0 : 1, 1);
    assert.equal(phase(r), 'fight');
    assert.equal(preview(r, 0, 1), null);
    assert.equal(preview(r, 0, 0)?.hitsOn.id, 'rival');
  }
  r = practiceStrike(practiceStrike(r, 1, 0), 1, 0);
  assert.equal(preview(r, 0, 0)?.backMax, 0);
  r = practiceStrike(r, 0, 0);
  assert.equal(phase(r), 'open');
  assert.equal(stars(r), 0);
  assert.equal(practiceStrike(r, 0, 0), r);
  r = practiceHowl(r);
  assert.equal(phase(r), 'won');
  assert.equal(stars(r), 3);
  assert.equal(goals(r), 7);
  assert.equal(nextGoal(3, goals(r), capers[chapter].par), 'All three earned');
  assert.equal(practiceHowl(r), r);
  assert.equal(r.pulse, capers[chapter].par);
  assert.equal(JSON.stringify(initial), clean);
  assert.deepEqual(rehearse(chapter), initial);
}
let clash = rehearse(1);
for (let i = 0; i < 3; ++i) clash = practiceStrike(clash, 0, 0);
assert.equal(phase(clash), 'lost');
assert.equal(practiceHowl(clash), clash);
assert.equal(stars(clash), 0);
let high = rehearse();
for (let i = 0; i < 3; ++i) high = practiceStrike(high, 1, 0);
assert.equal(stars(practiceHowl(high)), 2);
assert.equal(goals(practiceHowl(high)), 3);
assert.match(nextGoal(2, 3, 13), /13 Pulse/);
assert.match(nextGoal(2, 5, 19), /full HP/);
assert.match(nextGoal(0, 0, 19), /howl/);
assert.equal(recovery(clash), undefined);
assert.equal(recovery(high), undefined);
// Walk every reachable board, including losses after a guard is removed.
// Rewinding a loss must always suggest a currently legal, nonfatal move.
let checked = 0;
for (let chapter = 0; chapter < capers.length; ++chapter) {
  const boards = [rehearse(chapter)], seen = new Set<string>();
  while (boards.length) {
    const r = boards.pop()!;
    const key = [...r.ours, ...r.rivals].map(u => u.health).join('/');
    if (seen.has(key)) continue;
    seen.add(key);
    for (let i = 0; i < r.ours.length; ++i) for (let j = 0; j < r.rivals.length; ++j) {
      const after = practiceStrike(r, i, j);
      if (phase(after) === 'fight') boards.push(after);
      if (phase(after) !== 'lost') continue;
      const move = recovery(r)!;
      const shot = preview(r, move.striker, move.mark)!;
      assert.equal(shot.backMax, 0);
      assert.ok(shot.dmg.min > 0);
      assert.notEqual(phase(practiceStrike(r, move.striker, move.mark)), 'lost');
      checked++;
    }
  }
}
assert(checked > 0);
assert.equal(scoutPath('lantern').link('hunt'), '#/hunt/lantern');
assert.equal(scoutPath('lantern').link('prowl', '1-152'), '#/prowl/lantern~1-152');
assert.equal(scoutPath('lantern~1-152').link('hunt'), '#/hunt/lantern~1-152');
assert.equal(scoutPath('1-152').link('hunt'), '#/hunt/1-152');
assert.equal(scoutPath('lantern~1-152/extra').target, null);
assert.equal(scoutPath('https://unrelated.invalid').link('hunt'), '#/hunt');
console.log('practice: verified', checked, 'legal recoveries, next star goals and village detours');
console.log('practice: three perfect solutions, guard, counter, armor, claim and loss passed');
