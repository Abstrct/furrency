/* Fur beasts, drawn in ink. Every kin is a bust — shoulders, ruff, head — built from a few parts the
 * lexicon names (ears, snout, markings) and lit with cyber eyes. Totems that are objects (poles,
 * moons, crystals, trees) live in totem.ts; the Dig Mole and Forge Badger are beasts with gear.
 *
 * Local space: the bust's bottom centre is (0, 0), 100 units tall to the brow, ears above that.
 * `size` is how many pixels those 100 units take. */
import { INK, PAPER, ell, mirror, mix, paint, shape, stroke, wob, letter, FONT_BOOM, type P } from './ink';
import { lore, type Look } from '../lore';

export interface Pose {
  t: number;
  seed: number;
  asleep?: boolean;
  hidden?: boolean;
  /** 0..1 while being called (built); null/undefined when whole. */
  building?: number | null;
  /** 0..1 white flash when hit. */
  flash?: number;
  enemy?: boolean;
  /** -1..1 lean toward a target (a pounce). */
  lunge?: number;
  /** Health 0..1, for a wounded look. */
  hp?: number;
  /** Draw the king's crown. */
  crown?: boolean;
  /** Skip the idle motion (thumbnails). */
  still?: boolean;
}

const BONE = '#F2E6C8';
const STEEL = '#2A2438';

/* Reuse the cut ink shapes across poses. Only the hand-drawn contours need a
 * fresh path per frame. No parsing, filters or shadow blur on the small details. */
const plates = new Map<string, Path2D>();
function plate(path: string) {
  let p = plates.get(path);
  if (!p) { p = new Path2D(path); plates.set(path, p); }
  return p;
}
function cel(c: CanvasRenderingContext2D, path: string, color: string, width = 0) {
  const p = plate(path);
  c.fillStyle = color; c.fill(p);
  if (width) { c.lineWidth = width; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(p); }
}
function spot(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
}

/** Where a beast's head sits, in px from its anchor, for effects (bursts, labels). */
export const headAt = (size: number) => ({ dx: 0, dy: -0.66 * size, r: 0.34 * size });

export function drawBeast(ctx: CanvasRenderingContext2D, typeId: number, x: number, y: number, size: number, pose: Pose) {
  const L = lore(typeId);
  const b = pose.building;
  if (b != null && b < 1) {
    // a calling: the ghost of the beast, filled from the ground up as the howl rises
    ctx.save(); ctx.globalAlpha *= 0.28; body(ctx, typeId, L.look, x, y, size, { ...pose, still: true }, true); ctx.restore();
    const top = y - size * 1.25, h = size * 1.25, cut = y - h * b;
    ctx.save();
    ctx.beginPath(); ctx.rect(x - size, cut, size * 2, h * b + 4); ctx.clip();
    body(ctx, typeId, L.look, x, y, size, { ...pose, still: true }, false);
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = '#22E4FF'; ctx.lineWidth = Math.max(2, size * 0.03); ctx.shadowColor = '#22E4FF'; ctx.shadowBlur = 12;
    ctx.setLineDash([size * 0.06, size * 0.04]);
    ctx.beginPath(); ctx.moveTo(x - size * 0.55, cut); ctx.lineTo(x + size * 0.55, cut); ctx.stroke();
    ctx.restore();
    void top;
    return;
  }
  ctx.save();
  if (pose.hidden) { ctx.globalAlpha *= 0.38; ctx.translate(Math.round(wob(pose.seed, 1, 0) * 2), 0); }
  if (pose.flash && pose.flash > 0 && 'filter' in ctx) ctx.filter = `brightness(${1 + pose.flash * 2.2}) saturate(${1 - pose.flash})`;
  body(ctx, typeId, L.look, x, y, size, pose, false);
  ctx.restore();
  if (pose.asleep) zzz(ctx, x + size * 0.32, y - size * 1.05, size, pose.t);
}

function zzz(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, t: number) {
  for (let i = 0; i < 3; i++) {
    const k = (t * 0.5 + i / 3) % 1;
    ctx.save();
    ctx.globalAlpha *= Math.sin(k * Math.PI);
    letter(ctx, 'Z', x + k * size * 0.25, y - k * size * 0.45, size * (0.14 + k * 0.1), '#B89BFF', { font: FONT_BOOM });
    ctx.restore();
  }
}

/** The beast itself, in its local space. `ghost` draws a flat silhouette (a calling not yet made). */
function body(ctx: CanvasRenderingContext2D, typeId: number, look: Look, x: number, y: number, size: number, pose: Pose, ghost: boolean) {
  const u = size / 100;
  const t = pose.still ? 0 : pose.t;
  const sd = pose.seed;
  const lw = Math.min(6, Math.max(1.9, 3.5 * u) / u);
  const sh = 6;
  // the same kin, a little different per beast
  const asleep = !!pose.asleep;
  const dull = (c: string) => (asleep ? mix(c, '#5d5674', 0.45) : c);
  const fur = dull(mix(look.fur, look.fur2, 0.12 + wob(sd, 3, 0) * 0.1));
  const fur2 = dull(look.fur2);
  const belly = dull(look.belly);
  const eye = pose.enemy ? '#FF2E88' : look.eye;
  const o = (_fill: string, extra: Partial<Parameters<typeof paint>[3]> = {}) => (ghost ? { lw, noStroke: false, alpha: 1 } : { lw, shadow: sh, ...extra });
  const col = (c: string) => (ghost ? '#22E4FF' : c);

  const breathe = Math.sin(t * 2.1 + sd) * 0.018;
  const bob = Math.sin(t * 2.1 + sd + 0.6) * 1.6;
  const lunge = (pose.lunge || 0) * 14;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(u, u);

  /* wings and fins behind everything */
  if (look.wings) wings(ctx, typeId, col(fur2), col(fur), t, sd, lw, ghost);

  /* torso */
  const bulk = look.bulk ?? 1;
  ctx.save();
  ctx.scale(bulk, 1 + breathe);
  const armored = bulk > 1 || typeId === 10;
  const torso: P[] = armored
    ? [[-48, 1, true], [-47, -17], [-37, -35, true], [0, -43], [37, -35, true], [47, -17], [48, 1, true]]
    : [[-42, 1, true], [-41, -19], [-23, -31], [0, -46], [23, -31], [41, -19], [42, 1, true]];
  paint(ctx, shape(torso, true, 0.9, sd + 1), col(fur), o(fur));
  if (!ghost) {
    // The bruisers wear plates. The runners wear neckerchiefs in their own colors.
    cel(ctx, 'M-27 -27 L-18 0 H19 L27 -27 Z', armored ? STEEL : belly, lw * .7);
    if (armored) {
      for (const d of [-1, 1]) {
        ctx.save(); ctx.scale(d, 1);
        cel(ctx, 'M22 -24 L35 -36 46 -24 50 -10 30 -16 24 -6Z', STEEL, lw * .8);
        cel(ctx, 'M31 -29 L39 -26 45 -16 39 -18Z', typeId === 1 ? '#FFD247' : eye);
        ctx.restore();
      }
    }
    const cloth = typeId === 1 ? '#2183EC' : typeId === 3 ? '#0DCCBA' : typeId === 7 ? '#7834CD' : STEEL;
    cel(ctx, 'M-29 -37Q-1 -27 29 -37L24 -23Q18 -15 -4 -6L-24 -22Z', cloth, lw * .82);
    cel(ctx, 'M-23 -26Q0 -17 23 -29 Q11 -16 -5 -16Z', typeId === 1 ? '#68EEFF' : eye);
    if (typeId === 1 || typeId === 3) cel(ctx, 'M-20 -27Q-45 -35 -50 -12L-36 -15L-43 -6Q-22 -7 -20 -27Z', cloth, lw * .75);
    if (typeId === 11) {
      // The otter never goes anywhere without its lucky pebble.
      cel(ctx, 'M-12 -11Q-6 -24 8 -19L14 -10 10 1H-10Z', '#89A7B5', lw * .72);
      cel(ctx, 'M-8 -11L-4 -17 5 -16Z', PAPER);
      for (const d of [-1, 1]) paint(ctx, shape(ell(16 * d, -10, 9, 7), true, .2, sd), fur, { lw: lw * .7 });
    }
  }
  ctx.restore();

  ctx.save();
  ctx.translate(lunge * 0.3, bob - lunge * 0.2);
  // big kin carry bigger heads, quick ones smaller (scaled about the neck)
  const hb = 1.05 + (bulk - 1) * 0.35;
  ctx.rotate((typeId === 3 || typeId === 7 ? -.08 : typeId === 1 ? -.045 : 0) + Math.sin(t * 1.7 + sd) * .018);
  ctx.translate(0, -36); ctx.scale(hb, hb); ctx.translate(0, 36);

  /* behind the head: mane, quills, fins */
  if (look.ears === 'mane') {
    const mane = 'M-3 -94 Q-28 -90 -27 -116 Q-44 -113 -47 -86 L-59 -92 Q-62 -76 -50 -66 L-62 -63 Q-59 -47 -45 -44 L-53 -32 Q-41 -27 -31 -34 Q-33 -22 -22 -16 L-2 -29 L26 -16 Q23 -29 30 -31 Q41 -22 55 -32 L48 -42 Q57 -45 63 -59 L51 -57 Q66 -73 58 -91 Q53 -80 43 -82 Q48 -98 34 -107 L33 -99 Q26 -115 13 -110 Z';
    cel(ctx, mane, col(asleep ? fur2 : '#CE322D'), lw);
    if (!ghost) for (const d of [-1, 1]) {
      ctx.save(); ctx.scale(d, 1);
      cel(ctx, 'M0 -90 Q25 -87 32 -102 Q44 -87 38 -78 L54 -84 Q50 -65 39 -61 L55 -56 L42 -51 46 -35 L29 -42 21 -23 0 -37Z', fur2, lw * .5);
      cel(ctx, 'M28 -66 Q43 -69 45 -77 L41 -66 49 -69 37 -57 42 -46 32 -49 21 -39Z', fur);
      ctx.restore();
    }
  }
  if (look.quills) {
    const q: P[] = [];
    for (let i = 0; i <= 14; i++) {
      const a = -Math.PI * 0.98 + (i / 14) * Math.PI * 0.96;
      const r = i % 2 ? 36 : 64 + (i % 4 === 2 ? 6 : 0);
      q.push([Math.cos(a) * r, -60 + Math.sin(a) * r, true]);
    }
    paint(ctx, shape(q, true, 1, sd + 7), col(fur2), o(fur2));
    if (!ghost) for (let i = 0; i <= 14; i += 2) {
      const [x, y] = q[i];
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(y + 60, x) + Math.PI / 2);
      cel(ctx, 'M0 6L3 19H-3Z', eye);
      ctx.restore();
    }
  }
  if (look.fins) for (const s of [-1, 1]) {
    paint(ctx, shape([[s * 26, -70], [s * 50, -84, true], [s * 44, -66], [s * 54, -56, true], [s * 28, -52]], true, 0.8, sd + 8 + s), col(fur2), o(fur2));
    if (!ghost) {
      ctx.save(); ctx.scale(s, 1);
      cel(ctx, 'M29 -64L45 -77 36 -64 45 -59 28 -58Z', '#3AB3B4');
      ctx.restore();
    }
  }

  /* ears */
  ears(ctx, look, col(fur), col(belly), t, sd, lw, ghost);

  /* head */
  const round = typeId === 2 || typeId === 11 || typeId === 12 || typeId === 14;
  const broad = typeId === 8 || typeId === 9 || typeId === 2;
  const width = broad ? 36 : typeId === 4 ? 34 : 31;
  const half: P[] = round ? [[width, -62], [width, -42], [16, -34]]
    : broad ? [[width, -64], [34, -45], [25, -34, true]]
    : [[width, -66], [width + 8, -57, true], [width - 1, -57, true], [width + 5, -46, true], [21, -45], [22, -38, true]];
  const head: P[] = [
    ...ell(0, -64, width, typeId === 4 ? 34 : 30, 9, 0, -Math.PI * .96, -Math.PI * .04),
    ...half, [0, typeId === 1 ? -25 : -31], ...mirror(half),
  ];
  const headPath = shape(head, true, 0.9, sd + 9);
  paint(ctx, headPath, col(fur), o(fur));
  if (ghost) { ctx.restore(); ctx.restore(); return; }

  /* markings */
  ctx.save();
  ctx.clip(headPath);
  if (look.mark === 'mask') paint(ctx, shape([[-34, -74], [-10, -79], [0, -72, true], [10, -79], [34, -74], [28, -58], [10, -58], [0, -63, true], [-10, -58], [-28, -58]], true, 0.6, sd + 10), fur2, { lw: lw * 0.6 });
  if (look.mark === 'stripe') paint(ctx, shape([[-6, -96], [6, -96], [3, -74], [-3, -74]], true, 0.5, sd + 11), fur2, { lw: lw * 0.6 });
  if (look.mark === 'blaze') paint(ctx, shape([[-5, -96], [5, -96], [7, -60], [-7, -60]], true, 0.5, sd + 12), belly, { lw: lw * 0.6 });
  if (look.mark === 'spots') for (let i = 0; i < 5; i++) { ctx.fillStyle = fur2; ctx.beginPath(); ctx.arc(-20 + i * 10, -84 + (i % 2) * 6, 3, 0, Math.PI * 2); ctx.fill(); }
  // A pale ruff wraps under the muzzle, with hard planes of reflected light.
  cel(ctx, 'M-40 -50 L-25 -60 -27 -55 Q-14 -59 0 -48 Q8 -57 27 -54 L24 -59 40 -52 39 -25 -39 -25Z', belly);
  cel(ctx, 'M-33 -63 Q-32 -95 -6 -95 L-18 -86 -9 -87 Q-25 -82 -33 -63Z', mix(fur, PAPER, .64));
  if (typeId === 4) cel(ctx, 'M-32 -87 Q-7 -88 0 -70 Q7 -88 32 -87 Q34 -56 0 -42 Q-34 -56 -32 -87Z', belly);
  if (typeId === 15) cel(ctx, 'M-8 -97 L-3 -73 -8 -52 8 -52 3 -73 8 -97Z', belly);
  ctx.restore();
  stroke(ctx, headPath, lw);

  if (typeId === 1) {
    cel(ctx, 'M-14 -88Q-19 -102 -4 -110L-6 -99 Q2 -110 17 -105 Q7 -98 8 -88L1 -78Z', fur, lw * .55);
    cel(ctx, 'M-10 -91 L-3 -104 -3 -95 9 -100 0 -84Z', '#FFE968');
    cel(ctx, 'M-29 -59 L-20 -59 -13 -63 -12 -57 -25 -52Z M18 -61 L29 -55 22 -55 24 -50 16 -54Z', '#FFDC7A');
    cel(ctx, 'M-22 -43 Q-21 -32 -10 -27 L-12 -34 1 -21 9 -31 10 -27 Q19 -32 22 -46Z', belly, lw * .58);
  } else if (typeId === 3) {
    for (const d of [-1, 1]) {
      ctx.save(); ctx.scale(d, 1);
      cel(ctx, 'M1 -92 Q1 -101 12 -105 Q22 -109 24 -99 Q27 -89 14 -87 Q2 -84 1 -92Z', '#FAAF26', lw * .8);
      cel(ctx, 'M6 -94 Q7 -101 15 -101 Q21 -101 19 -95 Q15 -89 6 -94Z', '#51DDF9', lw * .52);
      cel(ctx, 'M8 -95 Q10 -101 16 -99Z', PAPER);
      ctx.restore();
    }
  } else if (typeId === 2) {
    cel(ctx, 'M-10 -87 L-16 -99 -7 -96 -6 -101 3 -95 13 -100 10 -88Z', fur, lw * .6);
    cel(ctx, 'M-30 -56 L-19 -51 -26 -51 -21 -46 -33 -53Z', fur2);
  } else if (typeId === 4) {
    cel(ctx, 'M-12 -89 L0 -97 12 -89 0 -76Z', fur2, lw * .56);
    cel(ctx, 'M-5 -89 L0 -93 5 -89 0 -83Z', eye);
  } else if (typeId === 7 || typeId === 5 || typeId === 13 || typeId === 8) {
    cel(ctx, 'M-13 -90 L-19 -99 -7 -96 -10 -105 Q9 -102 15 -89 L3 -82 -2 -89 -3 -82Z', fur2, lw * .45);
  }
  eyes(ctx, typeId, eye, t, sd, lw, asleep, pose.hp);
  snout(ctx, typeId, look, fur2, belly, lw, sd, asleep);

  if (look.whiskers && size > 42) {
    for (const d of [-1, 1]) {
      spot(ctx, d * 11, -53, 1.15, INK); spot(ctx, d * 14, -50, .98, INK);
      if (typeId !== 1) stroke(ctx, shape([[d * 14, -48], [d * 30, -46], [d * 38, -49]], false, .3, sd), lw * .35);
    }
  }

  /* gear for the working kin */
  if (typeId === 14) moleGear(ctx, lw, sd, t, asleep);
  if (typeId === 15) badgerGear(ctx, lw, sd);

  if (pose.crown) crown(ctx, lw, sd, t);
  // wounds: scratch marks when low
  if (pose.hp != null && pose.hp < 0.55) {
    const s = shape([[-22, -82], [-8, -70]], false, 0.6, sd + 30);
    const s2 = shape([[-16, -86], [-2, -74]], false, 0.6, sd + 31);
    stroke(ctx, s, lw * 0.6, '#FF2E88'); stroke(ctx, s2, lw * 0.6, '#FF2E88');
    if (pose.hp < 0.3) paint(ctx, shape([[8, -50, true], [26, -52, true], [24, -44, true], [10, -42, true]], true, 0.4, sd + 32), PAPER, { lw: lw * 0.6 });
  }
  ctx.restore();
  ctx.restore();
}

function ears(ctx: CanvasRenderingContext2D, look: Look, fur: string, belly: string, t: number, sd: number, lw: number, ghost: boolean) {
  const twitch = (side: number) => {
    const k = (t * 0.7 + sd * 0.37 + side * 0.5) % 5;
    return k < 0.25 ? Math.sin(k / 0.25 * Math.PI) * 0.22 * side : 0;
  };
  const o = { lw, shadow: ghost ? 0 : 4 };
  const pair = (outer: P[], inner: P[] | null, pivot: [number, number], innerFill = '#FF9EC4') => {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(pivot[0] * side, pivot[1]);
      ctx.rotate(twitch(side));
      ctx.translate(-pivot[0] * side, -pivot[1]);
      const out = side < 0 ? outer : mirror(outer);
      paint(ctx, shape(out, true, 0.8, sd + 40 + side), fur, o);
      if (inner && !ghost) { const inn = side < 0 ? inner : mirror(inner); paint(ctx, shape(inn, true, 0.6, sd + 42 + side), innerFill, { lw: lw * 0.6 }); }
      ctx.restore();
    }
  };
  switch (look.ears) {
    case 'sharp': pair([[-29, -76, true], [-34, -118, true], [-8, -90, true]], [[-26, -82, true], [-30, -106, true], [-14, -91, true]], [-20, -84]); break;
    case 'round': pair(ell(-25, -88, 12, 12, 9), ell(-25, -88, 6.5, 6.5, 7), [-22, -82]); break;
    case 'tiny': pair(ell(-24, -86, 7, 6, 7), null, [-22, -82]); break;
    case 'long': pair(ell(-15, -112, 10, 25, 10, -0.26), ell(-15, -111, 5, 18, 8, -0.26), [-12, -90], belly === PAPER ? '#FF9EC4' : mix(belly, '#FF9EC4', 0.5)); break;
    case 'bat': pair([[-24, -78], [-47, -96], [-48, -128, true], [-18, -112], [-8, -90, true]], [[-24, -86], [-36, -99], [-42, -117, true], [-14, -94]], [-18, -86], '#BA4979'); break;
    case 'tufted': pair([[-27, -82, true], [-45, -113, true], [-30, -104], [-34, -116, true], [-6, -90, true]], [[-25,-90],[-36,-104,true],[-15,-93]], [-20, -86], belly); break;
    case 'mane': pair(ell(-26, -86, 13, 13), ell(-26, -86, 8, 8), [-24, -82], '#A7411A'); break;
    case 'nub': pair([[-28, -80, true], [-30, -100, true], [-15, -88, true]], [[-26, -84, true], [-27, -95, true], [-19, -88, true]], [-22, -84]); break;
    case 'floppy': pair([[-24, -86, true], [-46, -86], [-44, -64, true], [-34, -72]], [[-28, -84, true], [-40, -82], [-39, -70, true]], [-24, -84]); break;
    default: break;
  }
}

function snout(ctx: CanvasRenderingContext2D, typeId: number, look: Look, fur2: string, belly: string, lw: number, sd: number, asleep: boolean) {
  const mouth = (y = -45) => stroke(ctx, shape([[-7, y], [-3, y+4], [0, y], [3, y+3], [8, y-1]], false, 0.3, sd + 51), lw * .55);
  if (typeId === 1 || typeId === 3 || typeId === 6) {
    if (!asleep) {
      cel(ctx, 'M-18 -50 Q-13 -27 0 -30 Q14 -27 19 -54 L0 -51Z', '#56122F', lw * .75);
      cel(ctx, 'M-9 -37Q-6 -44 1 -41Q7 -46 11 -40 Q1 -25 -9 -37Z', '#FF577E');
      cel(ctx, 'M-15 -50 L-7 -49 -10 -41Z M8 -49 L16 -52 12 -41Z', PAPER, lw * .35);
    }
    cel(ctx, 'M0 -59Q-14 -64 -21 -53Q-15 -45 0 -51Q10 -46 20 -56Q16 -65 0 -59Z', belly, lw * .5);
    cel(ctx, 'M-8 -61 Q-4 -64 8 -62 L0 -54Z', INK, lw * .44);
    cel(ctx, 'M-7 -61 L5 -62 -4 -59Z', '#86617A');
    return;
  }
  switch (look.snout) {
    case 'long': {
      paint(ctx, shape([[-15, -62], [15, -62], [7, -40], [0, -36, true], [-7, -40]], true, 0.6, sd + 52), belly, { lw: lw * 0.8, shadow: 3 });
      paint(ctx, shape(ell(0, -40, 5.5, 4.2, 8), true, 0.3, sd + 53), INK, { lw: lw * 0.5 });
      break;
    }
    case 'flat': {
      paint(ctx, shape(ell(0, -50, 17, 10.5, 10), true, 0.6, sd + 54), belly, { lw: lw * 0.8, shadow: 3 });
      paint(ctx, shape(ell(0, -55, 6.5, 4.5, 8), true, 0.3, sd + 55), INK, { lw: lw * 0.5 });
      mouth(-46);
      break;
    }
    case 'beak': {
      paint(ctx, shape([[-8, -62, true], [8, -62, true], [0, -42, true]], true, 0.4, sd + 56), '#FFB627', { lw: lw * 0.8, shadow: 3 });
      break;
    }
    case 'horn': {
      paint(ctx, shape(ell(0, -51, 15, 11, 10), true, 0.6, sd + 57), belly, { lw: lw * 0.8, shadow: 3 });
      paint(ctx, shape([[-8, -57, true], [-4, -76], [4, -98, true], [5, -76], [8, -57, true]], true, 0.6, sd + 58), BONE, { lw: lw * 0.85, shadow: 3 });
      paint(ctx, shape([[-4, -54, true], [4, -54, true], [0, -50, true]], true, 0.2, sd + 59), INK, { lw: lw * 0.5 });
      break;
    }
    case 'tusk': {
      paint(ctx, shape(ell(0, -50, 16, 11, 10), true, 0.6, sd + 60), belly, { lw: lw * 0.8, shadow: 3 });
      if (typeId === 12) {
        for (const s of [-1, 1]) paint(ctx, shape([[s * 9, -46, true], [s * 11, -24], [s * 9, -6, true], [s * 5, -26], [s * 4, -46, true]], true, 0.5, sd + 61 + s), BONE, { lw: lw * 0.8 });
      } else {
        for (const s of [-1, 1]) {
          ctx.save(); ctx.scale(s, 1);
          cel(ctx, 'M11 -48 Q20 -49 23 -61 Q29 -43 15 -41Z', BONE, lw * .64);
          ctx.restore();
        }
      }
      if (typeId === 12) paint(ctx, shape(ell(0, -54, 7, 5, 8), true, 0.3, sd + 65), mix(fur2, INK, 0.4), { lw: lw * 0.5 });
      else {
        // a pig's disc nose with two nostrils
        paint(ctx, shape(ell(0, -52, 11, 8, 10), true, 0.4, sd + 65), '#FF9EC4', { lw: lw * 0.7, shadow: 2 });
        for (const s of [-1, 1]) { ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(s * 4, -52, 1.8, 3, 0, 0, Math.PI * 2); ctx.fill(); }
      }
      break;
    }
    default: {
      paint(ctx, shape(ell(0, -51, 13.5, 10.5, 10), true, 0.6, sd + 66), belly, { lw: lw * 0.8, shadow: 3 });
      cel(ctx, 'M-6 -56 Q0 -59 6 -56 L0 -50Z', typeId === 7 ? '#F789AB' : INK, lw * .42);
      mouth();
      // The hare’s buck teeth.
      if (typeId === 7) paint(ctx, shape([[-3.5, -45, true], [3.5, -45, true], [3.5, -38, true], [-3.5, -38, true]], true, 0.2, sd + 67), PAPER, { lw: lw * 0.45 });
    }
  }
}

function eyes(ctx: CanvasRenderingContext2D, id: number, eye: string, t: number, sd: number, lw: number, asleep: boolean, hp?: number) {
  const phase = (t + sd * 1.37) % (3.6 + (sd % 5) * 0.4);
  const squint = asleep || (t > 0 && phase < 0.13);
  const friendly = id === 5 || id === 7 || id === 11 || id === 14;
  const big = id === 4 ? 1.26 : id === 14 ? .78 : friendly ? 1.02 : .96;
  for (const d of [-1, 1]) {
    ctx.save();
    ctx.translate(d * (id === 4 || id === 9 ? 15 : 13), -68);
    ctx.scale(big * d, big);
    if (squint || (id === 3 && d < 0)) {
      cel(ctx, asleep ? 'M-10 -1Q0 6 10 -2 Q1 11 -10 -1Z' : 'M-9 1Q-1 -13 10 0Q1 -5 -9 1Z', INK, lw * .4);
    } else {
      const cyber = d > 0;
      const lens = friendly || id === 4
        ? 'M-10 0 A10 10 0 1 1 10 0 A10 10 0 1 1 -10 0Z'
        : 'M-10 -2 L10 -10 Q13 9 -5 6Z';
      if (cyber) cel(ctx, 'M-10 -5 L2 -12 1 -16 8 -12 17 -15 14 -6 19 -7 13 6 15 14 7 8 -6 7Z', STEEL, lw * .5);
      cel(ctx, lens, cyber ? eye : PAPER, lw * .78);
      if (!friendly && id !== 4) cel(ctx, 'M-12 -6 Q-9 -4 13 -14 L10 -8 -7 -1Z', INK, lw * .4);
      if (cyber) {
        spot(ctx, 0, 0, 4.8, '#FFFFFF'); spot(ctx, 0, 0, 3.1, eye);
        cel(ctx, 'M3 3 Q19 -2 30 -1 L13 1 6 5Z', eye);
      } else {
        spot(ctx, -1, -.2, 6.2, INK);
        spot(ctx, 0, 1, 4.7, id === 1 ? '#FFAA00' : eye);
        spot(ctx, -1, -.1, 3.65, INK);
        spot(ctx, 2, -2.3, 1.7, '#FFFFFF');
      }
    }
    ctx.restore();
  }
  if (hp != null && hp < 0.3) {
    // a bandage over one eye when nearly felled
    paint(ctx, shape([[-26, -74, true], [-2, -62, true], [-4, -57, true], [-28, -69, true]], true, 0.3, sd + 76), PAPER, { lw: lw * 0.6 });
  }
}

function wings(ctx: CanvasRenderingContext2D, typeId: number, fur2: string, fur: string, t: number, sd: number, lw: number, ghost: boolean) {
  const flap = Math.sin(t * 3.2 + sd) * 0.12;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 34, -26);
    ctx.rotate(s * flap);
    if (typeId === 6) {
      // bat: membrane with fingers
      const pts: P[] = [[0, 0, true], [s * 34, -48, true], [s * 74, -62, true], [s * 66, -34], [s * 70, -14, true], [s * 52, -16], [s * 42, 2, true], [s * 26, -6], [s * 14, 8, true]];
      paint(ctx, shape(pts, true, 1, sd + 80 + s), fur2, { lw, shadow: ghost ? 0 : 5 });
      if (!ghost) {
        ctx.save(); ctx.scale(s, 1);
        cel(ctx, 'M10 -9 L35 -44 64 -53 59 -23 Q41 -27 38 -9 L25 -16Z', '#833578');
        ctx.restore();
        for (const [fx, fy] of [[66, -34], [52, -16], [26, -6]]) stroke(ctx, shape([[s * 30, -46], [s * fx, fy]], false, 0.5, sd + 82), lw * 0.5);
      }
    } else {
      // feathers
      const pts: P[] = [[0, 0, true], [s * 30, -52], [s * 72, -58, true], [s * 64, -40, true], [s * 74, -30, true], [s * 58, -18, true], [s * 64, -6, true], [s * 40, -2, true], [s * 18, 10, true]];
      paint(ctx, shape(pts, true, 1, sd + 84 + s), fur2, { lw, shadow: ghost ? 0 : 5 });
      if (!ghost) paint(ctx, shape([[s * 6, -6], [s * 28, -40], [s * 52, -44, true], [s * 34, -18, true]], true, 0.6, sd + 86 + s), fur, { lw: lw * 0.6 });
      if (!ghost) {
        ctx.save(); ctx.scale(s, 1);
        cel(ctx, 'M15 -12Q24 -35 42 -39L27 -22Z M41 -19L62 -31 58 -25Z M31 -8L50 -15 42 -9Z', '#A990D4');
        ctx.restore();
      }
    }
    ctx.restore();
  }
}

function crown(ctx: CanvasRenderingContext2D, lw: number, sd: number, t: number) {
  const y = -110 + Math.sin(t * 2) * 1.6;
  const pts: P[] = [[-17, y + 10, true], [-20, y - 10, true], [-9, y, true], [0, y - 16, true], [9, y, true], [20, y - 10, true], [17, y + 10, true]];
  ctx.save();
  ctx.translate(0, y); ctx.rotate(-.15); ctx.translate(0, -y);
  paint(ctx, shape(pts, true, 0.5, sd + 90), '#FFE53B', { lw: lw * 0.8, shadow: 3 });
  ctx.translate(0, y);
  cel(ctx, 'M0 -12 L0 7 8 6Z M-17 -6 L-13 6 -8 5Z', PAPER);
  cel(ctx, 'M-16 4 H16 V8 H-16Z', '#EF8317');
  ctx.restore();
}

function moleGear(ctx: CanvasRenderingContext2D, lw: number, sd: number, t: number, asleep: boolean) {
  // a miner's helmet with a lamp, and two huge digging claws
  paint(ctx, shape([...ell(0, -80, 30, 18, 9, 0, Math.PI, Math.PI * 2), [32, -78, true], [-32, -78, true]], true, 0.6, sd + 100), '#FFB627', { lw, shadow: 4 });
  const lamp = shape(ell(0, -92, 7, 6, 8), true, 0.3, sd + 101);
  ctx.save();
  if (!asleep) { ctx.shadowColor = '#FFE53B'; ctx.shadowBlur = 20; }
  paint(ctx, lamp, asleep ? '#7a7058' : '#FFF8E7', { lw: lw * 0.7 });
  ctx.restore();
  if (!asleep) {
    ctx.save();
    ctx.globalAlpha *= 0.18 + 0.06 * Math.sin(t * 5);
    ctx.fillStyle = '#FFE53B';
    ctx.beginPath(); ctx.moveTo(-5, -94); ctx.lineTo(-40, -150); ctx.lineTo(40, -150); ctx.lineTo(5, -94); ctx.fill();
    ctx.restore();
  }
  for (const s of [-1, 1]) {
    const dig = asleep ? 0 : Math.sin(t * 6 + s) * 3;
    ctx.save();
    ctx.translate(s * 30, -12 + dig);
    paint(ctx, shape(ell(0, 0, 15, 12, 9), true, 0.6, sd + 102 + s), '#FF9EC4', { lw, shadow: 3 });
    for (let k = -1; k <= 1; k++) paint(ctx, shape([[k * 8 - 3, 8, true], [k * 9, 24, true], [k * 8 + 3, 8, true]], true, 0.3, sd + 104 + k), BONE, { lw: lw * 0.6 });
    ctx.restore();
  }
}

function badgerGear(ctx: CanvasRenderingContext2D, lw: number, sd: number) {
  // forge goggles on the brow and a leather apron strap
  for (const s of [-1, 1]) {
    paint(ctx, shape(ell(s * 13, -84, 9, 7, 8), true, 0.3, sd + 110 + s), '#FF7A1A', { lw: lw * 0.7 });
    paint(ctx, shape(ell(s * 13, -84, 5, 3.6, 7), true, 0.2, sd + 112 + s), '#FFE53B', { lw: lw * 0.4, glow: '#FF7A1A' });
  }
  stroke(ctx, shape([[-22, -84], [-30, -82]], false, 0.2, sd + 114), lw * 0.9);
  stroke(ctx, shape([[22, -84], [30, -82]], false, 0.2, sd + 115), lw * 0.9);
  paint(ctx, shape([[-30, -26, true], [-22, -26, true], [10, 2, true], [2, 2, true]], true, 0.3, sd + 116), '#8A5A3C', { lw: lw * 0.6 });
}
