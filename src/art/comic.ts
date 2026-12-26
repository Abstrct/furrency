/* A four-panel page, inked once at print size. The reader, panel close-ups and
 * exported PNG all use the same pixels. No remote images or network names. */
import { localStories } from '../game/traditions';
import { ribbonStories } from '../game/book-shelf';
import { decor, drawProp } from './keepsakes';
import { drawChief } from './chief';
import { drawKinNow } from './totem';
import { INK, PAPER, ctx2d, halftone } from './ink';
import { drawGlyph } from '../ui/glyphs';
import { beastName } from '../lore';
import type { Memory } from '../game/book';
import { chiefName, type ChiefLook } from '../game/chief';
import { NOOK_NAMES, PROPS, type Home } from '../game/home';
import { kinLine } from '../game/personality';

type C = CanvasRenderingContext2D;
type Prop = 'heart' | 'daisy' | 'note' | 'shard' | 'chest' | 'coin' | 'key';
export interface Issue {
  key: string; title: string; stamp: string; caption: string;
  /** Lead 0 is the player's Chief. */
  lead: number; kin: number; prop: Prop; lines: [string, string, string, string];
  gift?: number; answer?: boolean; memory?: Memory;
}

const samples: Issue[] = [
  { key: 'sample', title: 'Royal peril', stamp: 'Fiction • 01', lead: 1, kin: 8, prop: 'daisy', caption: 'The royal garden…',
    lines: ['Stand back! I’ll save you!', 'Your Majesty, it’s a daisy.', 'ACHOO!', 'A worthy opponent.'] },
  { key: 'poem', title: 'Steal my heart', stamp: 'Fiction • 02', lead: 5, kin: 9, prop: 'note', caption: 'The great heist…',
    lines: ['Aha! Your secret battle plans!', 'That’s my love poem.', 'RIP!', 'You rhymed “kiss” with “abyss”?'] },
];

// The Kin's first greeting and the Chief's reply form a pair.
const replies = ['',
  'I’ll distract the bee. You run.', 'Let’s call that one Sandwich Major.', 'Best two out of three?',
  'Me. Your new best friend!', 'I can be your alibi.', 'Just right.',
  'Worth the shock.', 'I’ll water them. You guard them.', 'Together. Close enough?',
  'Let’s go pet it.', 'Room for a third?', 'I’ll bring the hot cocoa.',
  'Our little secret.', 'I won’t. Did it follow you?', 'I brought double biscuits.',
];

export function issuesFor(look: ChiefLook, home: Home, memories: Memory[]): Issue[] {
  const companion = home.companion;
  const welcome: Issue = {
    key: 'meet', title: 'First hello', stamp: 'My story', caption: NOOK_NAMES[home.title], lead: 0, kin: companion,
    prop: 'heart', lines: ['Hi, ' + beastName(companion) + '! I’m ' + look.name + '.', kinLine(companion, 'greet', 0), 'THUMP!', replies[companion]],
  };
  const earned = memories.map((m): Issue => {
    const kin = m.kin ?? companion;
    const page = { memory: m, key: m.kind + '-' + m.height, lead: 0, kin, stamp: 'My ' + m.kind };
    switch (m.kind) {
      case 'den': return { ...page, caption: 'A den of our own…', title: 'First den', prop: 'key',
        lines: ['What should we move in first?', 'Something absolutely vital.', 'CLICK!', 'The snack drawer.'], answer: true };
      case 'dig': return { ...page, caption: 'Deep underground…', title: 'Dig paydirt', prop: 'shard', kin: 14,
        lines: ['Did you find a shard?', 'Yes. And something else.', 'CLINK!', 'We don’t discuss the something else.'], answer: true };
      case 'forge': return { ...page, caption: 'At the forge…', title: 'Hot money', prop: 'coin', kin: 15,
        lines: ['The alpha is ready! Want to celebrate?', 'Let me check my contract.', 'TING!', 'Mandatory cake break.'], answer: true };
      case 'raid': {
        const n = m.seized.toLocaleString('en-US');
        const haul = m.seized ? '+' + n + (m.seized === 1 ? ' SHARD' : ' SHARDS') : 'EMPTY!';
        if (!m.seized) return { ...page, caption: 'The raid is won…', title: 'Thin air', prop: 'chest',
          lines: ['What did we snatch?', 'Well, it’s very light.', haul, 'We needed some space anyway.'] };
        return { ...page, caption: 'A successful raid…', title: ['Pack attack', 'Shard rush', 'Sky heist'][m.height % 3],
          prop: 'shard', lines: ['All right, give me the score!', 'One raid. One win. And…', haul, kinLine(kin, 'win', m.height)], answer: true };
      }
    }
  });
  const local = localStories(home).map((s): Issue => ({
    ...s, caption: NOOK_NAMES[home.title], stamp: s.key === 'toss' ? 'My Nook' : 'Tradition',
    lead: 0, prop: 'heart',
  }));
  const ribbons = ribbonStories(home).map((s): Issue => ({
    ...s, caption: 'After the favor…', stamp: 'Friendship ribbon', answer: true, lead: 0, prop: 'heart',
  }));
  return [...ribbons, ...earned, ...local, welcome, ...samples];
}

export const PAGE_W = 900, PAGE_H = 1152;
// x, y, width, height in design pixels, in reading order.
export const PANELS = [[18, 124, 864, 298], [18, 435, 421, 353], [467, 435, 415, 353], [18, 801, 864, 293]];
const GOLD = '#ffda3a', PINK = '#fa356d', SKY = '#54edff';
const fonts = ['Comic', 'Signs', 'Titles'];
export const printFonts = () => Promise.allSettled(fonts.map(f => document.fonts?.load('40px ' + f)));
const name = (who: number, look: ChiefLook) => who ? beastName(who) : chiefName(look);
export const stars = (s: Issue, look: ChiefLook) => name(s.lead, look) + ' + ' + beastName(s.kin);
export function panelScript(s: Issue, look: ChiefLook) {
  return [name(s.lead, look) + ' — ' + s.lines[0], beastName(s.kin) + ' — ' + s.lines[1], s.lines[2],
    name(s.answer ? s.kin : s.lead, look) + ' — ' + s.lines[3]];
}

function art(c: C, path: string | Path2D, color: string, lw = 0, edge = INK) {
  const p = typeof path === 'string' ? new Path2D(path) : path;
  c.fillStyle = color; c.fill(p);
  if (lw) { c.lineWidth = lw; c.strokeStyle = edge; c.stroke(p); }
}

function oval(c: C, x: number, y: number, rx: number, ry: number, color: string, lw = 0) {
  const p = new Path2D(); p.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI); art(c, p, color, lw);
}

function star(c: C, x: number, y: number, r: number, color = PAPER) {
  c.save(); c.translate(x, y); c.scale(r, r);
  art(c, 'M0 -1Q.1 -.08 .8 0Q.09 .08 0 1Q-.09 .08 -.8 0Q-.09 -.08 0 -1', color); c.restore();
}

function dots(c: C, color: string, size = 10, alpha = .2) {
  c.fillStyle = halftone(c, color, size, size * .25, alpha) || 'transparent';
  c.fillRect(0, 0, PAGE_W, PAGE_H);
}

function sky(c: C, issue: Issue) {
  const warm = issue.prop === 'daisy' || issue.prop === 'key' || issue.key.startsWith('favor-') && issue.kin % 2 === 0;
  const g = c.createLinearGradient(0, 120, 0, 430);
  g.addColorStop(0, warm ? '#1465b0' : '#1e1766'); g.addColorStop(.56, warm ? '#43e4ee' : '#6648ca');
  g.addColorStop(.85, warm ? '#ffe686' : '#fc77ae'); g.addColorStop(1, '#ffc067');
  c.fillStyle = g; c.fillRect(0, 100, 900, 350); dots(c, '#1c123d', 6, .15);
  for (let i = 0; i < 72; i++) {
    const x = (i * 149.3) % 901, y = 110 + (i * 37.9) % 233;
    star(c, x, y, i % 7 ? 1 + i % 4 : 9 + i % 6, i % 3 ? PAPER : SKY);
  }
  // The ring vanishes behind the planet, then swings across its face.
  c.save(); c.translate(466, 225); c.rotate(-.34);
  oval(c, 0, 0, 76, 76, '#ff8e82', 6);
  art(c, 'M-73 8A73 73 0 0 1 70 -19Q51 31 -73 8', '#ffda92');
  art(c, 'M-51 -40Q-30 -64 9 -59Q-10 -51 -51 -40', PAPER);
  art(c, 'M-75 -9C-218 -8 -68 56 100 17Q150 0 73 -11L74 -20C212 -7 143 34 0 34C-129 34 -193 -10 -73 -19Z', '#ffd44d', 4);
  star(c, 94, 18, 21); star(c,-53,-38,15); c.restore();
  art(c, 'M19 292L145 166L68 269L120 252ZM435 150L547 117L493 143Z', '#ffffff88');
  // Three planes of jagged hills, edged with reflected light.
  art(c, 'M0 380L105 295L170 346L267 277L370 360L418 308L488 352L602 268L773 359L874 231L930 355V430H0Z', '#7956b7', 4, '#311e67');
  art(c, 'M392 338L418 311L483 351L422 329L420 345L406 331ZM512 338L602 271L569 326L563 302Z', '#ffe4d7');
  art(c, 'M0 354L94 370L138 341L177 372L327 334L388 371L483 353L469 368L599 320L710 359L900 297V430H0Z', '#392963', 5, '#24163c');
  art(c, 'M0 394L48 382L70 392L99 362L117 388L247 410L309 390L352 401L376 356L382 387L448 374L509 398L588 370L793 402L913 357V440H0Z', '#1b193e');
  for (let i = 0; i < 16; i++) star(c, 40 + i * 31, 373 + (i * 73) % 44, i % 3 ? 5 : 10, i % 2 ? GOLD : SKY);
}

function rays(c: C, x: number, y: number, bg: string, light: string, n: number) {
  c.fillStyle = bg; c.fillRect(0, 0, PAGE_W, PAGE_H);
  c.save(); c.translate(x, y);
  for (let i = 0; i < n; i++) {
    c.rotate(2 * Math.PI / n);
    art(c, 'M12 0L1100 -90L1100 90Z', light);
    art(c, 'M125 20L1100 90L1100 131Z', '#fff6ed77');
  }
  c.restore(); dots(c, INK, 8, .115);
}

function words(c: C, text: string, x: number, y: number, max: number, size: number, color: string, font = 'Comic', lw = 0) {
  c.save(); c.translate(x, y);
  c.font = size + 'px ' + font + ', sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const value = text.toUpperCase(), width = c.measureText(value).width;
  if (width > max) c.scale(max / width, 1);
  if (lw) {
    c.lineWidth = lw; c.strokeStyle = INK; c.strokeText(value, 4, 7); c.fillStyle = PINK; c.fillText(value, 4, 7);
    c.strokeText(value, 0, 0);
  }
  c.fillStyle = color; c.fillText(value, 0, 0); c.restore();
}

// Fit speech by breaking at spaces. The tail joins the body without an inner line.
function say(c: C, line: string, x: number, y: number, w: number, height: number, tip: number, drop: number) {
  let size = 46, rows: string[];
  do {
    size -= 1; rows = [];
    c.font = size + 'px Signs, sans-serif';
    for (const token of line.toUpperCase().replace(/⁕/g, '*').split(/\s+/)) {
      const k = rows.length - 1, next = rows[k] + ' ' + token;
      if (k < 0 || c.measureText(next).width > w * .83) rows.push(token);
      else rows[k] = next;
    }
  } while (size > 22 && rows.length * size > height * .79);
  const h = Math.min(height, rows.length * size + 33);
  c.save(); c.translate(x, y);
  const p = new Path2D();
  const q = tip > x ? w * .24 : -w * .24;
  const l = -w / 2, r = w / 2, t = -h / 2, b = h / 2;
  p.moveTo(l, 0); p.bezierCurveTo(l, t, l + 26, t, 0, t);
  p.bezierCurveTo(r - 28, t, r, t, r, 0);
  if (tip - x > r) {
    p.quadraticCurveTo(r + 32, 26, tip - x, drop - y);
    p.quadraticCurveTo(r + 19, 36, r - 9, 29);
    p.quadraticCurveTo(r - 19, b, 0, b);
  } else {
    p.quadraticCurveTo(r, b, q + 22, b);
    p.quadraticCurveTo(q + 20, b + 17, tip - x, drop - y);
    p.quadraticCurveTo(q - 19, b + 23, q - 22, b);
  }
  p.quadraticCurveTo(l, b, l, 0); p.closePath();
  c.save(); c.translate(3, 5); art(c, p, INK, 6); c.restore(); art(c, p, '#fffdf5', 6);
  rows.forEach((row, i) => words(c, row, 0, (i - (rows.length - 1) / 2) * size + 1, w * .84, size, INK, 'Signs'));
  c.restore();
}

function prop(c: C, which: Prop) {
  c.save(); c.translate(661, 568); c.rotate(-.15);
  if (which === 'heart') {
    art(c, 'M0 95C-175 -10 -75 -134 0 -58C75 -134 171 -12 0 95Z', '#c91853', 10);
    art(c, 'M-3 69C-131 -12 -73 -119 0 -51C61 -113 133 -19 -3 69Z', '#ff507d');
    art(c, 'M-69 -21Q-70 -62 -34 -60Q-54 -47 -69 -21Z', PAPER);
  } else if (which === 'daisy') {
    art(c, 'M-2 0Q-10 90 -107 96Q-39 63 -57 127Q39 91 9 -4Z', '#82de50', 6);
    c.save();
    for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); oval(c, 0, -53, 23, 42, PAPER, 6); }
    c.restore(); oval(c, 0, 0, 40, 40, GOLD, 7);
    for (const x of [-13, 13]) oval(c, x, -4, 4, 7, INK);
  } else if (which === 'note') {
    art(c, 'M-104 -60L-12 -99L100 -53V68H-104Z', '#ffae65', 8);
    art(c, 'M-105 63L0 -9L100 62ZM-105 -55L-67 -30L-45 -62L-17 -8L6 -43L39 -14L107 -60V67H-105Z', PAPER, 6);
    drawGlyph(c, 'fur', 0, 20, 68, PINK, 4);
  } else if (which === 'key') {
    art(c, 'M-53 0L-101 61L-75 89L-59 75L-44 81L-29 63L-41 50L-12 23A64 64 0 1 0 -53 0Z', GOLD, 9);
    drawGlyph(c, 'home', 12, -23, 78, INK, 3);
  } else if (which === 'coin') {
    oval(c, 0, 4, 93, 93, '#fe9f24', 10); oval(c, -3, -6, 87, 86, GOLD, 6);
    oval(c, -3, -6, 68, 68, '#ffe766', 4); drawGlyph(c, 'alpha', -4, -5, 110, INK, 3);
  } else if (which === 'chest') {
    art(c, 'M-100 66L-101 -65Q-94 -88 -78 -89H77Q102 -89 100 -67V66Z', '#d87b38', 9);
    art(c, 'M-100 11H100L83 -16H-81Z', '#422347', 7);
    for (const x of [-74, 57]) { c.fillStyle = GOLD; c.fillRect(x, -81, 18, 61); c.fillRect(x, 15, 18, 48); }
    drawGlyph(c, 'lock', 0, 41, 48, GOLD);
  } else {
    art(c, 'M0 -100L84 -31L0 100L-83 -31Z', '#ef2763', 9);
    art(c, 'M0 -99L-84 -29L-24 -31L0 94L24 -31L82 -30Z', '#ff8baa', 5);
    art(c, 'M0 -99L-24 -31H24Z', PAPER, 5);
    art(c, 'M37 -19L66 -21L18 55Z', '#a10d64');
  }
  star(c, 92, -62, 37); star(c, -113, 26, 28); star(c, -88, -93, 14, GOLD); star(c, 120, -15, 11);
  c.restore();
}

function actor(c: C, look: ChiefLook, id: number, x: number, foot: number, size: number, lean: number) {
  c.save(); c.translate(x, foot); c.rotate(lean);
  if (id) drawKinNow(c, id, 0, 0, size, { t: .7, seed: id * 13 + 5, still: true, crown: id === 1, lunge: lean * 4 });
  else drawChief(c, look, 0, -size * .58, size * 1.35, .5);
  c.restore();
}

export function drawComic(canvas: HTMLCanvasElement, s: Issue, look: ChiefLook) {
  const friendship = s.key.startsWith('favor-');
  const scale = 1.5;
  canvas.width = PAGE_W * scale; canvas.height = PAGE_H * scale;
  const c = ctx2d(canvas, { alpha: false });
  c.scale(scale, scale); c.lineJoin = 'round'; c.lineCap = 'round';
  c.fillStyle = PAPER; c.fillRect(0, 0, PAGE_W, PAGE_H);
  const panel = (path: string, draw: () => void) => {
    const p = new Path2D(path);
    c.save(); c.clip(p); draw(); c.restore(); c.lineWidth = 8; c.strokeStyle = INK; c.stroke(p);
  };
  // Masthead with a two-color misregistered shadow.
  art(c, 'M16 16H884V107H16Z', INK);
  art(c, 'M18 17H449L419 108H18Z', '#e73368');
  c.save(); c.translate(218, 64); c.rotate(-.037); words(c, 'FURRENCY', 0, 0, 356, 105, GOLD, 'Comic', 12); c.restore();
  if (friendship) drawGlyph(c, 'ribbon', 488, 43, 36, GOLD, 3);
  words(c, s.stamp, 656, 39, friendship ? 292 : 362, 31, friendship ? GOLD : SKY, 'Titles');
  words(c, s.title, 656, 81, 370, 55, PAPER);
  panel('M18 124H882V422H18Z', () => {
    sky(c, s);
    actor(c, look, s.lead, 686, 483, s.lead === 1 ? 237 : 294, -.13);
    say(c, s.lines[0], 222, 279, 345, 135, 478, 314);
    art(c, 'M14 120H402L377 179L14 185Z', GOLD, 6);
    words(c, s.caption, 199, 154, 343, 37, INK, 'Signs');
  });
  panel('M18 435H464L425 788H18Z', () => {
    if (friendship) rays(c, 205, 682, '#6550cd', '#daa9ff', 15);
    else rays(c, 205, 682, '#10b5de', SKY, 17);
    actor(c, look, s.kin, 216, 855, s.kin === 1 ? 214 : 239, .095);
    say(c, s.lines[1], 226, 520, 365, 142, 125, 638);
  });
  panel('M480 435H882V788H441Z', () => {
    rays(c, 666, 571, '#df1c5e', '#ff775b', 17);
    c.save(); c.translate(663, 575);
    const bang = new Path2D();
    for (let i = 0; i < 30; i++) {
      const a = i * Math.PI / 15, r = i % 2 ? 116 : 181 + 13 * Math.cos(i);
      bang.lineTo(Math.cos(a) * r, Math.sin(a) * r * .85);
    }
    bang.closePath(); art(c, bang, GOLD, 6); c.restore();
    if (s.gift !== undefined) {
      if (decor.naturalWidth) drawProp(c, s.gift, 663, 678, 231);
      else {
        // Cached shells or private windows can have a missing prop sheet.
        // Give the prop a named, hand-inked badge so the gag still reads.
        oval(c, 663, 563, 103, 99, PAPER, 8);
        drawGlyph(c, friendship ? 'ribbon' : 'star', 663, 535, 104, INK, 3);
        words(c, PROPS[s.gift], 663, 607, 162, 37, INK, 'Signs');
      }
      star(c, 539, 563, 26); star(c, 784, 526, 17);
    } else prop(c, s.prop);
    c.save(); c.translate(664, 716); c.rotate(-.098);
    words(c, s.lines[2], 0, 0, 366, 110, PAPER, 'Comic', 16); c.restore();
  });
  panel('M18 801H882V1094H18Z', () => {
    rays(c, 445, 990, '#ffb131', '#ffe875', 18);
    for (let i = 1; i <= 30; i++) {
      c.save(); c.translate((i * 157) % 898, 806 + (i * 103) % 285); c.rotate(i);
      if (i % 2) star(c, 0, 0, 12 + i % 6); else { c.fillStyle = i % 3 ? PINK : '#5e42be'; c.fillRect(-5, -10, 10, 23); }
      c.restore();
    }
    actor(c, look, s.kin, 158, 1164, 266, .14);
    actor(c, look, s.lead, 753, 1164, 263, -.125);
    say(c, s.lines[3], 454, 905, 351, 163, s.answer ? 273 : 621, 1014);
    star(c, 419, 1039, 22, '#fffdf6'); star(c, 478, 1014, 12, '#fffdf6');
  });
  const sub = s.memory ? 'Beat #' + s.memory.height.toLocaleString('en-US') : s.key === 'meet' || s.gift !== undefined ? 'Nook tales' : 'Fiction';
  drawGlyph(c, friendship ? 'ribbon' : 'prowl', 39, 1122, 36, INK, 3);
  words(c, stars(s, look), 324, 1125, 494, 34, INK, 'Signs');
  art(c, 'M594 1106H886V1140H577Z', INK);
  words(c, sub, 734, 1124, 255, 28, PAPER, 'Titles');
}
