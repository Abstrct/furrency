import { LANES, Rush, DURATION } from '../src/game/rush';
import { ok, done } from './check';

function run(fps: number, perfect: boolean) {
  const round = new Rush(() => .51);
  let valid = true, hits = 0;
  while (!round.over) {
    const wave = round.waves[0];
    if (wave) {
      valid &&= !wave.thorns.includes(wave.lane) && new Set(wave.thorns).size === wave.thorns.length;
      round.steer(perfect ? wave.lane : wave.thorns[0] ?? -1);
    }
    round.tick(1 / fps, () => { hits++; });
  }
  ok(valid && !round.waves.length && round.time === DURATION, 'all waves end within 30 seconds with one safe prize');
  return { round, hits };
}
const game = new Rush();
game.steer(-10); ok(game.lane === 0, 'stop at left edge');
game.steer(99); ok(game.lane === LANES - 1, 'stop at right edge');
const a = run(60, true), b = run(24, true);
ok(a.hits === a.round.caught && a.hits > 35 && a.round.multiplier === 4, 'all prizes catchable, multiplier capped');
ok(a.hits === b.hits && a.round.score === b.round.score, 'same score and waves at different frame rates');
const c = run(30, false);
ok(a.round.perfect && b.round.perfect && !c.round.perfect, 'a perfect badge requires every wave at any frame rate');
ok(c.round.caught < 4 && c.round.streak === 0 && c.round.score === 0, 'thorns break combo and cannot drive score below zero');

const streak = new Rush(() => .32);
streak.tick(0, () => {});
const outcomes: string[] = [];
function take(lane: number) {
  streak.steer(lane);
  streak.tick(streak.waves[0].due - streak.time, (result, points) => outcomes.push(result + ' ' + points));
}
for (let i = 0; i < 4; i++) take(streak.waves[0].lane);
ok(streak.score === 40 && streak.multiplier === 2, 'four catches boost the next prize');
for (let i = 0; i < 3; i++) take(streak.waves[0].lane);
ok(streak.score === 180 && outcomes[6] === 'catch 100', 'seventh prize is gold and uses the active multiplier');
ok(!streak.perfect, 'perfect play is only awarded at the finish');
const wave = streak.waves[0];
take([0, 1, 2, 3, 4].find((i) => i !== wave.lane && !wave.thorns.includes(i))!);
ok(streak.multiplier === 1 && streak.longest === 7 && outcomes[7] === 'miss 0', 'missing breaks the streak and keeps the record');
take(streak.waves[0].thorns[0]);
ok(streak.score === 160 && outcomes[8] === 'ouch -20', 'a thorn costs 20 when the player has enough points');
done('rush');
