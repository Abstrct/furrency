import { strict as assert } from 'node:assert';
import { capers, phase, practiceHowl, practiceStrike, preview, rehearse, stars } from '../src/game/practice';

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
console.log('practice: three perfect solutions, guard, counter, armor, claim and loss passed');
