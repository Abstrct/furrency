/** Catch is a five-throw timing game. Render coordinates are fractions of the room. */
export type Flight = { t: number; x: number; y: number };
export const throwTime = (round: number, steady = false) => steady ? 2.25 : [2.1, 1.9, 1.65, 1.8, 1.5][round] ?? 1.8;
export function flight(age: number, round: number, steady = false): Flight {
  const duration = throwTime(round, steady);
  const t = Math.max(0, Math.min(1, age / duration));
  return { t, x: .32 + .44 * t, y: .61 - (steady ? .16 : [.32, .26, .22, .36, .28][round] ?? .28) * 4 * t * (1 - t) };
}
export function catchScore(t: number, steady = false) {
  const offset = Math.abs(.78 - t);
  return offset <= .04 ? 3 : offset <= .095 ? 2 : offset <= (steady ? .21 : .15) ? 1 : 0;
}
export function catchFeedback(t: number, steady = false) {
  const points = catchScore(t, steady);
  if (points) return ['', 'Got it!', 'Nice catch!', 'Perfect!'][points] + '  +' + points;
  if (t >= 1) return 'It got away! Tap as the yarn enters the ring.';
  return t < .78 ? 'Early! Wait for the yarn to reach the ring.' : 'Late! Tap a beat sooner.';
}
