/** One mail run. Time and altitude are independent of viewport size. Each cottage
 * has a gold hoop. The parcel drops when the courier crosses its center line. */
export const FLIGHT = 40;
export const HOOP = .148;
export const STORM = .112;
const bullseye = .048;
const speed = 1.44;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const key = 'furrency.delivery.best.v1';
let sessionBest = 0;
export function deliveryBest() {
  try {
    const n = Number(localStorage.getItem(key));
    if (Number.isSafeInteger(n) && n >= 0 && n <= 100000) sessionBest = Math.max(sessionBest, n);
  } catch { /* session only */ }
  return sessionBest;
}
export function recordDelivery(score: number): boolean {
  if (!Number.isSafeInteger(score) || score > 100000 || score <= deliveryBest()) return false;
  sessionBest = score;
  try { localStorage.setItem(key, String(score)); } catch { /* session only */ }
  return true;
}

export interface Stop {
  due: number;
  y: number;
  storm: number | null;
  priority: boolean;
  result?: 'perfect' | 'mail' | 'miss' | 'zap';
  points?: number;
}
export class Delivery {
  readonly route: Stop[] = [];
  time = 0;
  y = .5;
  target = .5;
  score = 0;
  delivered = 0;
  streak = 0;
  longest = 0;
  perfect = 0;
  next = 0;

  constructor(random = Math.random) {
    let y = this.y;
    for (let due = 2; due <= FLIGHT - .8; due += 1.85 - .9 * due / FLIGHT) {
      const level = due / FLIGHT, index = this.route.length;
      // No overlapping hazards. The next hoop is reachable even on the express leg.
      if (index) {
        const gap = .21 + random() * (.12 + .31 * level);
        y += (y - gap < .02 ? 1 : y + gap > .98 ? -1 : random() < .5 ? -1 : 1) * gap;
        y = Math.max(.02, Math.min(.98, y));
      }
      const storm = index < 2 || (index % 3 === 1 && level < .62) ? null : y > .5 ? y - .42 : y + .42;
      this.route.push({ y, due, storm, priority: index % 5 === 4 });
    }
  }
  get over() { return this.time >= FLIGHT; }
  get multiplier() { return Math.min(4, 1 + Math.floor(this.streak / 3)); }
  aim(y: number) { if (Number.isFinite(y)) this.target = clamp(y); }
  /** The introductory hoops forgive the few pixels covered by a fingertip.
   * Only exact aim inputs are adjusted. Actual height still determines points. */
  steer(y: number) {
    const stop = this.route[this.next];
    this.aim(stop && this.next < 3 && Math.abs(stop.y - y) < HOOP * .5 ? stop.y : y);
  }
  get guidance() {
    const stop = this.route[this.next];
    if (!stop || this.next >= 3) return '';
    const gap = stop.y - this.y;
    if (Math.abs(gap) < bullseye) return this.next ? 'Centered! Hold here' : 'Hold here for your first drop';
    if (Math.abs(gap) < HOOP) return 'In the hoop! Aim for the middle';
    return gap < 0 ? '↑  Tap higher to fly up' : '↓  Tap lower to dive';
  }
  tick(dt: number, direction = 0, onStop?: (stop: Stop) => void) {
    if (!Number.isFinite(dt) || dt <= 0 || this.over) return;
    const end = Math.min(FLIGHT, this.time + dt);
    // Split at the exact crossing time. Slow frames must never jump a hoop.
    while (this.time < end) {
      const stop = this.route[this.next];
      const t = Math.min(end, this.time + 1 / 120, stop?.due ?? end);
      const step = t - this.time;
      if (direction) this.aim(this.target + Math.sign(direction) * step * 1.12);
      const delta = this.target - this.y;
      this.y += Math.sign(delta) * Math.min(Math.abs(delta) * (1 - Math.exp(-step * 24)), step * speed);
      this.time = t;
      if (stop && this.time >= stop.due) {
        const dist = Math.abs(stop.y - this.y);
        if (dist <= HOOP) {
          const center = dist <= bullseye;
          stop.result = center ? 'perfect' : 'mail';
          stop.points = (center ? 150 : 100) * this.multiplier * (stop.priority ? 2 : 1);
          if (center) this.perfect++;
          this.delivered++;
          this.longest = Math.max(this.longest, ++this.streak);
        } else {
          const zap = stop.storm != null && Math.abs(stop.storm - this.y) <= STORM;
          stop.result = zap ? 'zap' : 'miss';
          stop.points = zap ? -Math.min(100, this.score) : 0;
          this.streak = 0;
        }
        this.score += stop.points;
        this.next++;
        onStop?.(stop);
      }
    }
  }
}
