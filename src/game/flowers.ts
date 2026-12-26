/** Boar’s Bouquet. A single local shift, driven by a monotonic clock. */
export const BLOOMS = ['Daisy', 'Tulip', 'Sunflower', 'Bluebell', 'Star lily'] as const;
export const SHIFT_MS = 60_000;
export const COZY_ORDERS = 6;
export type FlowerMode = 'rush' | 'cozy';

const RECORD = 'furrency.flowers.best.v1';
let visitBest = 0;
export function flowerBest() {
  try {
    const n = Number(localStorage.getItem(RECORD));
    if (Number.isSafeInteger(n)) visitBest = Math.max(visitBest, n);
  } catch { /* private browsing */ }
  return visitBest;
}
export function saveFlowerBest(score: number) {
  if (!Number.isSafeInteger(score) || score <= flowerBest()) return false;
  visitBest = score;
  try { localStorage.setItem(RECORD, String(score)); } catch { /* kept for this visit */ }
  return true;
}

export class FlowerShop {
  readonly garden: number[] = [];
  readonly order: number[] = [];
  /** One pressed flower from each of the six story orders. */
  readonly keepsakes: number[] = [];
  cursor = 0;
  served = 0;
  score = 0;
  combo = 1;
  perfect = 0;
  mistakes = 0;
  remaining = SHIFT_MS;
  phase: 'open' | 'paused' | 'closed' = 'open';
  private clean = true;

  constructor(readonly mode: FlowerMode, private last: number, private readonly random = Math.random) {
    for (let i = 0; i < 9; i++) this.garden.push(i % 3);
    // Fisher–Yates so that even the first tray is different every shift.
    for (let i = 8; i > 0; i--) {
      const j = this.roll(i + 1);
      [this.garden[i], this.garden[j]] = [this.garden[j], this.garden[i]];
    }
    this.nextOrder();
  }

  private roll(n: number) { return Math.floor(this.random() * n); }
  private get variety() { return Math.min(BLOOMS.length, 3 + Math.floor(this.served / 2)); }

  private nextOrder() {
    // Every bouquet can be made. Introduce one new species at a time,
    // replacing only a duplicate stem. Never shuffle beneath the player's hand.
    const n = this.variety;
    if (!this.garden.includes(n - 1)) {
      const at = this.garden.findIndex((b, i) => this.garden.indexOf(b) < i);
      this.garden[at] = n - 1;
    }
    this.order.length = 0;
    const size = Math.min(6, 3 + Math.floor(this.served / 2));
    for (let i = 0; i < size; i++) {
      // Prevent consecutive identical requests early on. Later, double
      // blooms test whether you spotted the new sprout on a used tile.
      const prev = this.order[i - 1];
      const any = !i || this.served >= 5;
      let bloom = this.roll(any ? n : n - 1);
      if (!any && bloom >= prev) bloom++;
      this.order.push(bloom);
    }
    this.cursor = 0;
    this.clean = true;
  }

  tick(now: number) {
    if (this.phase !== 'open' || now <= this.last) return;
    if (this.mode === 'rush') {
      this.remaining = Math.max(0, this.remaining - (now - this.last));
      if (!this.remaining) this.phase = 'closed';
    }
    this.last = now;
  }
  pause(now: number) {
    this.tick(now);
    if (this.phase === 'open') this.phase = 'paused';
  }
  resume(now: number) {
    if (this.phase !== 'paused') return;
    this.last = now;
    this.phase = 'open';
  }

  /** A wrong pick breaks the bonus, never the bouquet under construction.
   * Keeping the last of each variety guarantees even repeated picks work. */
  pick(slot: number, now: number): 'ignore' | 'miss' | 'stem' | 'bouquet' {
    this.tick(now);
    if (this.phase !== 'open' || !Number.isInteger(slot) || slot < 0 || slot >= 9) return 'ignore';
    const bloom = this.garden[slot];
    if (bloom !== this.order[this.cursor]) {
      this.mistakes++;
      this.clean = false;
      this.combo = 1;
      return 'miss';
    }
    this.score += 10 * this.combo;
    const another = this.garden.indexOf(bloom) !== this.garden.lastIndexOf(bloom);
    if (another) this.garden[slot] = (bloom + 1 + this.roll(this.variety - 1)) % this.variety;
    if (++this.cursor < this.order.length) return 'stem';
    this.score += 50 * this.combo;
    if (this.clean) {
      this.perfect++;
      this.combo = Math.min(5, this.combo + 1);
    }
    if (this.keepsakes.length < COZY_ORDERS) this.keepsakes.push(bloom);
    this.served++;
    if (this.mode === 'cozy' && this.served >= COZY_ORDERS) this.phase = 'closed';
    else this.nextOrder();
    return 'bouquet';
  }
}
