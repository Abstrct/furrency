import { ok, done } from './check';
import { Delivery, deliveryBest, FLIGHT, HOOP, recordDelivery, STORM } from '../src/game/delivery';

const lesson = new Delivery(() => .7);
lesson.steer(.56);
ok(lesson.target === .5 && lesson.guidance.includes('first drop'), 'a thumb can obscure the center line on takeoff');
lesson.tick(2);
ok(lesson.guidance.includes('lower'), 'next hoop teaches diving');
lesson.steer(lesson.route[1].y-.06);
lesson.tick(lesson.route[1].due-lesson.time);
ok(lesson.perfect === 2 && lesson.guidance.includes('higher'), 'second center and climb');
lesson.tick(lesson.route[2].due-lesson.time);
lesson.steer(.56);
ok(lesson.target === .56 && !lesson.guidance, 'the guide steps aside after three deliveries');

function allMail(step: number) {
  const run = new Delivery(() => .8);
  let stopped = 0;
  while (!run.over) {
    run.aim(run.route[run.next]?.y ?? .5);
    run.tick(step, 0, () => stopped++);
  }
  run.tick(10, 0, () => stopped++);
  ok(stopped === run.route.length && run.perfect === stopped && run.time === FLIGHT, 'all parcels can be centered once at ' + step + 's per tick');
  return run;
}
const slow = allMail(.1), fast = allMail(.008);
ok(slow.score === fast.score && slow.longest === fast.delivered && slow.multiplier === 4, 'score and streak are frame-rate independent');
ok(slow.route[4].points === 600 && slow.route[3].points === 300, 'priority mail doubles the current multiplier');
ok(slow.route.every(s => s.y >= 0 && s.y <= 1 && (s.storm == null || Math.abs(s.y - s.storm) > HOOP + STORM)), 'all mail is clear of storms');

const r = new Delivery(() => .35);
r.tick(2.1);
ok(r.delivered === 1 && r.score === 150, 'first drop teaches the center line');
r.aim(r.route[1].y + HOOP * .8);
r.tick(r.route[1].due - r.time);
ok(r.delivered === 2 && r.perfect === 1 && r.score === 250, 'hoop edge still counts');
r.aim(r.route[2].storm!);
r.tick(r.route[2].due - r.time);
ok(r.streak === 0 && r.route[2].result === 'zap' && r.score === 150, 'storm costs points and breaks the combo');
r.aim(NaN); r.tick(2, -1);
ok(r.target === 0 && r.y >= 0, 'up clamps at ceiling');
r.tick(2, 1);
ok(r.target === 1 && r.y <= 1, 'down clamps at floor');
r.tick(500);
ok(r.over && r.next === r.route.length && r.score >= 0, 'all stops still resolve with long frames');

const scores = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (k: string) => scores.get(k) ?? null,
  setItem: (k: string, v: string) => scores.set(k, v),
} });
ok(recordDelivery(slow.score) && !recordDelivery(25) && deliveryBest() === slow.score, 'only a new personal best replaces the saved score');
Object.defineProperty(globalThis, 'localStorage', { get() { throw Error('private'); } });
ok(recordDelivery(slow.score + 100) && deliveryBest() === slow.score + 100, 'local memory also works without storage');
done('delivery');
