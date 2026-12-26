/** A local score attack. Each wave has a single reachable prize. Positions and time are
 * in lanes and seconds so a resize or a different frame rate doesn't affect play. */
export const LANES = 5;
export const DURATION = 30;
export interface Wave { born: number; due: number; lane: number; thorns: number[]; gold: boolean }
export type Result = 'catch' | 'miss' | 'ouch';

export class Rush {
  time = 0;
  score = 0;
  caught = 0;
  streak = 0;
  longest = 0;
  lane = 2;
  waves: Wave[] = [];
  private next = 0;
  private last = 2;
  private count = 0;
  constructor(private random = Math.random) {}

  get over() { return this.time >= DURATION; }
  get perfect() { return this.over && this.count > 0 && this.caught === this.count; }
  get multiplier() { return Math.min(4, 1 + Math.floor(this.streak / 4)); }

  steer(lane: number) {
    if (!Number.isFinite(lane)) return;
    this.lane = Math.min(LANES - 1, Math.max(0, Math.round(lane)));
  }

  private spawn() {
    const born = this.next;
    const speed = born / DURATION;
    const due = born + 2.3 - speed * 1.12;
    this.next += .93 - speed * .52;
    if (due > DURATION) return;
    // No impossible jumps, even with a quick succession of arrow presses.
    const options = Array.from({ length: LANES }, (_, i) => i).filter((i) => i !== this.last && Math.abs(i - this.last) <= 2);
    const pick = (xs: number[]) => xs.splice(Math.floor(this.random() * xs.length), 1)[0];
    const lane = this.count === 0 ? this.last : pick(options);
    const traps = Array.from({ length: LANES }, (_, i) => i).filter((i) => i !== lane);
    const thorns = this.count < 3 ? [] : speed < .55 ? [pick(traps)] : [pick(traps), pick(traps)];
    this.waves.push({ born, due, lane, thorns, gold: ++this.count % 7 === 0 });
    this.last = lane;
  }

  tick(dt: number, onHit: (result: Result, points: number, wave: Wave) => void) {
    if (!Number.isFinite(dt) || dt < 0 || this.over) return;
    this.time = Math.min(DURATION, this.time + dt);
    while (this.next <= this.time) this.spawn();
    while (this.waves.length && this.waves[0].due <= this.time) {
      const wave = this.waves.shift()!;
      if (this.lane === wave.lane) {
        const points = (wave.gold ? 50 : 10) * this.multiplier;
        this.score += points;
        this.caught++;
        this.longest = Math.max(this.longest, ++this.streak);
        onHit('catch', points, wave);
      } else {
        const loss = wave.thorns.includes(this.lane) ? 20 : 0;
        const points = -Math.min(this.score, loss);
        this.score += points;
        this.streak = 0;
        onHit(loss ? 'ouch' : 'miss', points, wave);
      }
    }
  }
}
