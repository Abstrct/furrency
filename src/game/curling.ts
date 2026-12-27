/** Local Star Curling. Coordinates are in rink units, independent of the canvas. */
export type Point = { x: number; y: number };
/** Whole degrees clockwise from straight up (−75 to +75), power 1 to 5. */
export type Shot = { angle: number; power: number };
export type Rink = { title: string; stars: Point[]; bumpers: (Point & { r: number })[] };
export type Flight = {
  /** Uniform time samples from launch to rest. duration is in milliseconds. */
  points: Point[]; duration: number;
  /** All indices are zero-based. at is the first sample after contact.
   * hits contains only new pickups. lit includes earlier throws. */
  lit: number[]; hits: { star: number; at: number }[];
  /** Sample indices of rail or bumper contacts. */
  banks: number[];
  /** Closest still-dark star within a comet's width of the path, with edge-to-edge gap. */
  near: { star: number; at: number; gap: number } | null;
};
export type Round = { throws: Flight[]; lit: number[]; won: boolean; ended: boolean; rating: number };

export const COMET_R = 14, STAR_R = 15, MAX_THROWS = 4;
export const START: Point = { x: 300, y: 538 };

function rink(title: string, stars: [number, number][], bumpers: [number, number, number][] = []): Rink {
  return { title, stars: stars.map(([x,y]) => ({x,y})), bumpers: bumpers.map(([x,y,r]) => ({x,y,r})) };
}

// The s1 invitation encodes the rink index and throws. Its meaning depends
// on these layouts and the motion rules below staying in sync across devices.
export const RINKS: Rink[] = [
  rink('Star Kite', [[300,467],[300,350],[282,211],[317,98],[447,207],[391,331]]),
  rink('Snow Fox', [[126,165],[60,303],[300,430],[540,303],[474,165],[300,240]]),
  rink('Twin Bells', [[78,394],[142,210],[240,176],[300,285],[360,176],[458,210],[522,394]], [[300,130,42]]),
  rink('Moon Moth', [[300,412],[118,340],[90,121],[300,230],[510,121],[482,340]], [[165,242,32],[435,242,32]]),
  rink('Sugar Slalom', [[300,453],[107,351],[213,247],[410,314],[489,178],[299,96]], [[307,326,36],[174,154,29]]),
  rink('Crown of Ice', [[110,352],[64,134],[216,248],[300,47],[384,248],[536,134],[490,352],[300,291]],
    [[202,380,29],[398,380,29],[300,200,35]]),
];

// Distances on unobstructed ice. A harder push gives a faster start, then
// constant sliding friction takes the comet to a complete stop.
const RANGE = [278, 480, 745, 1080, 1490];
const DRAG = 560, HZ = 120;
const LO = COMET_R, HI = 600 - LO, PICKUP = COMET_R + STAR_R;

function validShot(s: Shot) {
  return !!s && typeof s === 'object' && !Array.isArray(s) && Number.isInteger(s.angle) && Math.abs(s.angle) <= 75 &&
    Number.isInteger(s.power) && s.power >= 1 && s.power <= RANGE.length;
}

/** The preview and the replay share this fixed-step simulation. Call with
 * a legal shot and the indices already lit. A leading player is skater 0,
 * the other is skater 1, alternating by throw index in replay(). */
export function shoot(index: number, shot: Shot, lit: readonly number[]): Flight {
  if (!Number.isInteger(index) || !RINKS[index] || !validShot(shot)) throw new RangeError('Invalid throw');
  const { stars, bumpers } = RINKS[index];
  const points: Point[] = [{...START}], hits: Flight['hits'] = [], banks: number[] = [];
  const closest = stars.map(() => Infinity), when = stars.map(() => 0);
  const collected = new Set(lit);
  for (const n of collected) if (!Number.isInteger(n) || !stars[n]) throw new RangeError('Invalid star');

  // Quantize the launch direction once so different browsers' trig libraries
  // agree even when a distant ricochet only grazes a bumper.
  const a = shot.angle * Math.PI / 180;
  const round = (v: number) => Math.round(v * 1e10) / 1e10;
  let ux = round(Math.sin(a)), uy = -round(Math.cos(a));
  const speed0 = Math.sqrt(2 * DRAG * RANGE[shot.power-1]);
  let x = START.x, y = START.y, speed = speed0;

  // Sweep the whole segment, including each side of a bank. The scoring
  // radius uses the two silhouettes, so barely touching a star still counts.
  function glide(distance: number) {
    for (let i = 0; i < stars.length; i++) {
      if (collected.has(i)) continue;
      const dx = stars[i].x - x, dy = stars[i].y - y;
      const along = Math.max(0, Math.min(distance, dx*ux + dy*uy));
      const rx = dx - along*ux, ry = dy - along*uy;
      const d2 = rx*rx + ry*ry;
      if (d2 <= PICKUP*PICKUP) {
        hits.push({star:i, at:points.length});
        collected.add(i);
      } else if (d2 < closest[i]) {
        closest[i] = d2;
        when[i] = points.length;
      }
    }
    x += ux*distance;
    y += uy*distance;
  }

  // The spin bends the late glide slightly. A straight throw stays straight.
  // Friction drops the speed to zero, with a three-second safety bound.
  for (let tick = 0; speed > 0 && tick < 3*HZ; tick++) {
    const spin = shot.angle / 75 * 0.0007 * (1 - speed/speed0);
    const vx = ux - uy*spin, vy = uy + ux*spin;
    const mag = Math.sqrt(vx*vx + vy*vy);
    ux = vx/mag; uy = vy/mag;
    const next = Math.max(0, speed - DRAG/HZ);
    let left = (speed + next) / (2*HZ);
    speed = next;
    // Ray vs. inset rails and inflated circles. Advance to first contact,
    // reflect, then use the rest of this tick, even on a simultaneous corner.
    for (let b = 0; left > 1e-9 && b < 4; b++) {
      const tx = ux ? ((ux > 0 ? HI : LO) - x) / ux : Infinity;
      const ty = uy ? ((uy > 0 ? HI : LO) - y) / uy : Infinity;
      let travel = Math.min(tx,ty);
      let bumper: Rink['bumpers'][number] | undefined;
      for (const obstacle of bumpers) {
        const dx = obstacle.x - x, dy = obstacle.y - y;
        const r = obstacle.r + COMET_R;
        if (Math.abs(dx) > r+left || Math.abs(dy) > r+left) continue;
        const toward = dx*ux + dy*uy;
        const cross = dx*uy - dy*ux;
        const d = r*r - cross*cross;
        if (toward <= 0 || d <= 0) continue;
        const hit = toward - Math.sqrt(d);
        if (hit < travel) { travel = hit; bumper = obstacle; }
      }
      if (travel > left) { glide(left); break; }
      travel = Math.max(0,travel);
      glide(travel);
      banks.push(points.length);
      if (bumper) {
        const nx = (x - bumper.x) / (bumper.r + COMET_R);
        const ny = (y - bumper.y) / (bumper.r + COMET_R);
        const impulse = 2 * (ux*nx + uy*ny);
        ux -= impulse*nx; uy -= impulse*ny;
      } else {
        if (tx <= ty + 1e-8) { x = ux > 0 ? HI : LO; ux = -ux; }
        if (ty <= tx + 1e-8) { y = uy > 0 ? HI : LO; uy = -uy; }
      }
      const rebound = bumper ? .95 : .91;
      left = (left - travel)*rebound;
      speed *= rebound;
    }
    points.push({x,y});
  }
  let near: Flight['near'] = null;
  for (let star=0; star<stars.length; star++) {
    if (collected.has(star)) continue;
    const gap = Math.sqrt(closest[star]) - PICKUP;
    if (gap <= 2*COMET_R && (!near || gap < near.gap)) near = {star,at:when[star],gap};
  }
  return {points, duration:(points.length-1)*1000/HZ, hits, banks, near,
    lit:[...collected].sort((a,b)=>a-b)};
}

/** Validate a whole game before restoring it. Only the shots are inputs.
 * A clear in two throws earns three stars, in three earns two, in four
 * earns one. Once the constellation is complete, no further throws are legal. */
export function replay(index: number, shots: readonly Shot[]): Round | null {
  if (!Number.isInteger(index) || !RINKS[index] || !Array.isArray(shots) || shots.length > MAX_THROWS) return null;
  const flights: Flight[] = [];
  let lit: number[] = [], won = false;
  for (const shot of shots) {
    if (won || !validShot(shot)) return null;
    const flight = shoot(index,shot,lit);
    flights.push(flight);
    lit = flight.lit;
    won = lit.length === RINKS[index].stars.length;
  }
  return {throws:flights, lit, won, ended:won || shots.length===MAX_THROWS,
    rating:won ? Math.min(3,MAX_THROWS+1-shots.length) : 0};
}

// One representative line for each maximal set of stars, plus a gentler
// finish on the slalom. The tests scan all 755 legal throws on each rink
// to verify coverage. Keep only the light masks here, never the paths.
const LINES: [angle: number, power: number][][] = [
  [[0,3],[24,2],[5,4],[-72,5],[-74,5],[52,4]],
  [[48,5],[0,3],[-15,4],[15,4],[63,4],[-63,4],[-75,5],[75,5]],
  [[-5,5],[5,5],[53,3],[-53,3],[-4,4],[4,4],[2,5],[-2,5],[50,5]],
  [[-42,5],[41,5],[-62,4],[62,4],[39,5],[-41,5],[40,5],[-40,5],[0,2]],
  [[-3,5],[27,2],[-13,5],[30,5],[-18,5],[44,5],[64,5],[-65,4]],
  [[-66,5],[66,5],[67,5],[-67,5],[-5,3],[5,3],[-38,5],[38,5]],
];
const lines = new Map<number, {angle: number; power: number; mask: number}[]>();
const lights = (indices: number[]) => indices.reduce((mask,n) => mask | (1 << n), 0);

/** Finish in the fewest throws. Among equally short lines, light up as
 * many new stars as possible now. With just one throw left, take the best
 * available score even on a lost round. Never change a teammate's shot. */
export function hint(index: number, shots: readonly Shot[]): Shot {
  const round = replay(index,shots);
  if (!round || round.ended) return {angle:0,power:3};
  let options = lines.get(index);
  if (!options) {
    options = LINES[index].map(([angle,power]) => ({
      angle,power,mask:lights(shoot(index,{angle,power},[]).lit),
    }));
    lines.set(index,options);
  }
  const n = RINKS[index].stars.length;
  const all = (1 << n) - 1;
  const dark = all ^ lights(round.lit);
  let best = options[0], score = -1;
  for (const line of options) {
    const remaining = dark & ~line.mask;
    let gain = 0;
    for (let bits = dark & line.mask; bits; bits &= bits-1) gain++;
    if (!remaining) return {angle:line.angle, power:line.power};
    if (shots.length+1 < MAX_THROWS && options.some(next => !(remaining & ~next.mask))) gain += n;
    if (gain > score) { score = gain; best = line; }
  }
  return {angle:best.angle, power:best.power};
}
