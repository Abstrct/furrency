/** Local solo arcade rules. No wallet, rewards or network state. */
export const dailySeed = (when = new Date()) => Math.floor(when.getTime() / 86400000);
function dice(seed: number) {
  let n = seed >>> 0;
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}

export const DEPTH = 36, WIDTH = 7, AIR = 10;
export type Block = 'clay' | 'air' | 'stone' | 'ruby' | 'gold' | 'fossil';
export const BLOCKS: Record<Block, { air: number; points: number; word: string }> = {
  clay: { air: -1, points: 5, word: 'Earth' },
  air: { air: 5, points: 5, word: 'Air' },
  stone: { air: -3, points: 10, word: 'Rock' },
  ruby: { air: -2, points: 65, word: 'Ruby' },
  gold: { air: -1, points: 30, word: 'Gold' },
  fossil: { air: -2, points: 100, word: 'Fossil' },
};

/** A pocket of air is always at most one step from the centre on each fourth row.
 * A viable path goes between them. Maximizing the haul takes more planning. */
export class Cavern {
  rows: Block[][] = [];
  air = AIR;
  points = 0;
  path = '';
  position = 3;
  fossils = 0;
  get depth() { return this.path.length; }
  get won() { return this.depth === DEPTH; }
  get ended() { return this.won || this.air === 0; }
  constructor(public seed = dailySeed()) {
    const random = dice(seed);
    for (let i = 0; i < DEPTH; i++) {
      const row = Array.from({length: WIDTH}, (): Block => {
        const n = random();
        return n < .105 ? 'air' : n < .25 ? 'stone' : n < .40 ? 'ruby' : n < .61 ? 'gold' : 'clay';
      });
      if (i % 4 === 3) row[2 + Math.floor(random() * 3)] = 'air';
      else row[3] = random() > .74 ? 'gold' : 'clay';
      if (i % 6 === 4) row[random() < .5 ? 1 : 5] = 'fossil';
      this.rows.push(row);
    }
  }
  step(delta: number) {
    if (this.ended || !Number.isInteger(delta) || Math.abs(delta) > 1) return null;
    const x = this.position + delta;
    if (x < 0 || x >= WIDTH) return null;
    const kind = this.rows[this.depth][x];
    this.position = x; this.path += 'LDR'[delta+1];
    this.air = Math.min(AIR, Math.max(0, this.air + BLOCKS[kind].air));
    this.points += BLOCKS[kind].points;
    if (kind === 'fossil') this.fossils++;
    if (this.won) this.points += this.air * 20 + 250;
    return kind;
  }
}

/** Challenge URLs carry inputs so a recipient can replay the run locally. */
export function replay(s?: string) {
  const match = /^mole\.(\d{1,6})\.([LDR]{1,36})$/.exec(s || '');
  if (!match) return null;
  const game = new Cavern(Number(match[1]));
  const positions: number[] = [];
  for (const move of match[2]) {
    if (!game.step('LDR'.indexOf(move)-1)) return null;
    positions.push(game.position);
  }
  return game.ended ? { seed: game.seed, points: game.points, positions } : null;
}

export const FOOD = ['Toast', 'Lettuce', 'Tomato', 'Cheddar', 'Pickles', 'Mushrooms', 'Egg', 'Lettuce', 'Tomato', 'Cheddar', 'Pickles', 'Bun'];
export interface Layer { x: number; width: number; ingredient: string }
export class Lunch {
  layers: Layer[] = [{ x: .5, width: .42, ingredient: FOOD[0] }];
  clock = 0;
  points = 0;
  perfect = 0;
  chances = 3;
  falling: { x: number; elapsed: number } | null = null;
  get top() { return this.layers[this.layers.length - 1]; }
  get finished() { return this.layers.length >= FOOD.length; }
  get ended() { return !this.chances || this.finished; }
  get moving() { return .5 + Math.cos(this.clock * (1.85 + this.layers.length * .15) + (this.layers.length % 2 ? 0 : Math.PI)) * .285; }
  drop() {
    if (this.ended || this.falling) return false;
    this.falling = { x: this.moving, elapsed: 0 };
    return true;
  }
  tick(dt: number): 'miss' | 'nice' | 'perfect' | null {
    if (this.ended || dt <= 0) return null;
    if (!this.falling) { this.clock += dt; return null; }
    this.falling.elapsed += dt;
    if (this.falling.elapsed < .27) return null;
    const lost = Math.abs(this.falling.x - this.top.x);
    const x = this.falling.x;
    this.falling = null;
    this.clock = 0;
    if (lost > this.top.width * .55) { this.chances--; return 'miss'; }
    const perfect = lost <= .036;
    if (perfect) this.perfect++;
    this.layers.push({ x: perfect ? this.top.x : (this.top.x + x) / 2,
      width: perfect ? Math.min(.42, this.top.width + .025) : Math.max(.12, this.top.width - lost * .58),
      ingredient: FOOD[this.layers.length] });
    this.points += perfect ? 100 : 30;
    if (this.finished) this.points += this.chances * 50;
    return perfect ? 'perfect' : 'nice';
  }
}
