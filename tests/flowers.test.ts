import { ok, done } from './check';
import { BLOOMS, COZY_ORDERS, FlowerShop, SHIFT_MS, flowerBest, saveFlowerBest } from '../src/game/flowers';

const shift = new FlowerShop('rush', 10, () => 0);
const right = () => shift.garden.indexOf(shift.order[shift.cursor]);
const wrong = () => shift.garden.findIndex((b) => b !== shift.order[shift.cursor]);
ok(shift.pick(-1, 20) === 'ignore' && shift.pick(9, 20) === 'ignore' && shift.pick(.5, 20) === 'ignore', 'out of tray taps are ignored');
ok(shift.pick(right(), 100) === 'stem' && shift.score === 10, 'stems score immediately');
shift.pick(right(), 200);
ok(shift.pick(right(), 300) === 'bouquet' && shift.score === 80 && shift.combo === 2, 'perfect bouquet earns the next multiplier');
shift.pick(right(), 400);
ok(shift.pick(wrong(), 500) === 'miss' && shift.cursor === 1 && shift.score === 100 && shift.combo === 1, 'a miss breaks the bonus without spoiling the bouquet');
shift.pause(2000);
const old = shift.remaining;
ok(shift.pick(right(), 80000) === 'ignore' && shift.remaining === old, 'pausing freezes the clock and rejects picks');
shift.resume(90000);
shift.tick(91000);
ok(shift.remaining === old - 1000 && old === SHIFT_MS - 1990, 'paused time excluded exactly');
ok(shift.pick(right(), 90000 + old) === 'ignore' && shift.phase === 'closed', 'an input on the deadline cannot score');
shift.resume(300000);
ok(shift.phase === 'closed', 'no reopening a finished shift');

for (const roll of [() => 0, () => .99999, (() => { let seed = 769; return () => (seed = seed * 16807 % 2147483647) / 2147483647; })()]) {
  const long = new FlowerShop('rush', 0, roll);
  let valid = true;
  for (let t = 0; t < 5000; t++) {
    const j = long.garden.indexOf(long.order[long.cursor]);
    valid &&= j >= 0 && long.garden.length === 9 && long.garden.every((i) => BLOOMS[i]) && long.order.length <= 6;
    long.pick(j, t);
  }
  ok(valid && long.served > 800 && long.combo === 5 && long.perfect === long.served, 'every ticket stays solvable as the tray evolves');
}
const cozy = new FlowerShop('cozy', 0, () => .3);
for (let i = 1; i < 100; i++) cozy.pick(cozy.garden.indexOf(cozy.order[cozy.cursor]), i * SHIFT_MS);
ok(cozy.phase === 'closed' && cozy.served === COZY_ORDERS && cozy.remaining === SHIFT_MS, 'Cozy Shift finishes all six stories without a timer');
ok(cozy.keepsakes.length === COZY_ORDERS && cozy.keepsakes.at(-1) === cozy.order.at(-1), 'the gift keeps the actual last stem from each story');
Object.defineProperty(globalThis, 'localStorage', { get() { throw new Error('private browsing'); }, configurable: true });
ok(!saveFlowerBest(NaN) && saveFlowerBest(500) && !saveFlowerBest(40) && flowerBest() === 500, 'best score is monotonic even without storage');
done('flowers');
