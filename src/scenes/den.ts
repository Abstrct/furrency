/* The den, drawn: a floating island under four zones — STAR at the top, SKY in the clouds, ROOT on
 * the island, TIDE in the water below. Every kin stands in its zone; free slots wait as dashed rings.
 * A ward dome rises over the island with the den's shield; prowlers hang red-eyed in the sky. */
import { INK, PAPER, letter, mix, paint, shape, spikes, zig, FONT_BOOM, FONT_UI, type P } from '../art/ink';
import { drawKin } from '../art/totem';
import { Fx } from '../art/fx';
import { layer, type Hit, type Scene } from '../art/stage';
import { drawGlyph } from '../ui/glyphs';
import { drawPin } from '../ui/kin-pins';
import type { KinCue } from '../game/personality';
import { REALM_COLOR, beastName, type Realm } from '../lore';
import { KING, RING, ZONE_ORDER, denFrame, placeZone, zoneOf, type Spot, type Place, type DenFrame } from './den-layout';

export interface DenUnit {
  id: string; type: number; zone: Realm; slot: number; totem: boolean;
  nickname?: string; pin?: number;
  building: number | null; asleep: boolean; hidden: boolean; hp: number; maxHp: number;
  king: boolean; guarding: boolean; work?: number | null; workKind?: 'dig' | 'forge' | null; eta?: string | null;
}
export interface FreeSlot { zone: Realm; slot: number; totem: boolean }
export interface DenView {
  units: DenUnit[];
  free: FreeSlot[];
  name: string;
  ward: number;
  raiders: number;
  away: boolean;
  ghost: boolean;
  enemy: boolean;
  ground: number;
  howl: boolean;
}


export class DenScene implements Scene {
  view: DenView = { units: [], free: [], name: '', ward: 0, raiders: 0, away: false, ghost: false, enemy: false, ground: 0, howl: false };
  fx = new Fx();
  selected: string | null = null;
  hovered: string | null = null;
  /** Where the left and right panels cover the canvas (px), so the den centres between them. */
  inset: { l: number; r: number; b: number; t?: number } = { l: 300, r: 370, b: 110 };
  onPick: (id: string | null) => void = () => {};
  onSlot: (s: FreeSlot) => void = () => {};
  private pos = new Map<string, { x: number; y: number; s: number }>();
  private flash = new Map<string, number>();
  private lunge = new Map<string, number>();
  private born = performance.now() / 1000;
  private w = 0; private h = 0;

  set(v: DenView) {
    this.view = v;
    this.occupants = [...v.units.map((u) => u.id + u.zone), ...v.free.map((f) => f.zone + f.totem)].join('|');
  }

  /** A unit's head, in canvas px (for effects and bubbles). */
  headOf(id: string): { x: number; y: number; s: number } | null {
    const p = this.pos.get(id);
    return p ? { x: p.x, y: p.y - p.s * 0.7, s: p.s } : null;
  }
  hit(id: string, power = 1) { this.flash.set(id, 1); const h = this.headOf(id); if (h) { this.fx.slash(h.x, h.y, '#FF2E88', h.s); this.fx.word(power > 1 ? 'WHAM!' : 'POW!', h.x + h.s * 0.4, h.y - h.s * 1.1, '#FFE53B', 48, '#FF2E88'); this.fx.sparks(h.x, h.y, 12, '#FFE53B'); } }
  nudge(id: string) { this.lunge.set(id, 1); }
  word(id: string | null, text: string, color = '#FFE53B', back = '#22E4FF') {
    const h = id ? this.headOf(id) : null;
    // the word rises above the kin it names, never over its face
    const x = h ? h.x + h.s * 0.35 : this.mid(), y = h ? h.y - h.s * 1.15 : this.h * 0.4;
    this.fx.word(text, x, y, color, 48, back);
  }
  /** Fly coins or shards from a unit to a point (a meter). */
  fly(id: string | null, kind: 'coin' | 'shard', tx: number, ty: number, n = 6) {
    const h = id ? this.headOf(id) : null;
    this.fx.fly(kind, h ? h.x : this.mid(), h ? h.y : this.h * 0.6, tx, ty, n);
  }
  private mid() { return (this.inset.l + (this.w - this.inset.r)) / 2; }

  /** Only used in the guest showcase. Preview taps never dispatch deeds. */
  preview: number | null = null;
  private beeVisitor: { type: number; age: number } | null = null;
  private reaction: { id: string; type: number; cue: KinCue; age: number } | null = null;
  private sky = weather(new Date());
  private nextWeather = Date.now() + 60000;
  private layers = new Map<string, HTMLCanvasElement>();
  private horizon = new Image();
  private occupants = '';
  private layoutKey = '';
  private places = new Map<Realm, Place[]>();
  private still = matchMedia('(prefers-reduced-motion: reduce)');

  constructor() {
    this.horizon.src = import.meta.env.BASE_URL + 'sky-isles.webp';
  }

  react(id: string, type: number, cue: KinCue) {
    this.beeVisitor = null;
    this.reaction = this.still.matches ? null : { id, type, cue, age: 0 };
  }

  buzz(type: number) {
    this.reaction = null;
    this.beeVisitor = this.still.matches ? null : { type, age: 0 };
  }

  /** Keep feet and hit targets planted. The king jumps away from the bee,
   * the mole ducks, and the badger leans over to hear the union news. */
  private idle(c: CanvasRenderingContext2D, id: string, type: number, x: number, y: number, s: number, t: number) {
    if (this.still.matches || this.reaction?.id === id) return;
    const bee = id === 'preview' && this.beeVisitor?.type === type ? this.beeVisitor : null;
    const phase = bee ? bee.age : (t + type * .71 + (id==='preview' ? 0 : seedOf(id)*.89)) % 7.5;
    if (phase >= 1) return;
    const k = Math.sin(phase * Math.PI) ** 2;
    const recoil = bee && type === 1;
    const hop = recoil ? Math.sin(Math.min(1, phase / .58) * Math.PI) * .1 : 0;
    const tilt = bee ? type === 1 ? -.16 : type === 15 ? .14 : -.05 :
      (type === 1 ? -.04 : type === 15 ? .07 : .05) * Math.sin(phase * Math.PI * 2);
    c.translate(x - (recoil ? k * .14 * s : 0), y - hop * s);
    c.rotate(tilt * k);
    c.scale(1, 1 + k * (type === 14 ? bee ? -.23 : -.07 : type === 1 ? .035 : -.03));
    c.translate(-x, -y);
  }

  /** Lean into a scritch, dodge a ball or bow. Keep the hit area planted
   * and the sprite resolution fixed, even when a ferret does a full flip. */
  private pose(c: CanvasRenderingContext2D, id: string, x: number, y: number, s: number) {
    const a = this.reaction;
    if (!a || a.id !== id || a.cue === 'rest') return;
    const play = a.cue === 'play';
    const k = Math.max(0, Math.min(1, play ? (a.age - .22) / .54 : a.age / .78));
    const lift = 4 * k * (1 - k);
    const light = a.type === 3 || a.type === 5 || a.type === 7;
    const hop = a.cue === 'pet' ? 0 : light ? .31 : a.type === 14 ? -.09 : a.type === 8 || a.type === 9 ? .045 : .12;
    const tilt = a.cue === 'pet' ? -.13 : a.type === 1 ? -.055 : a.type === 15 ? .14 : .08;
    c.translate(x, y - lift * hop * s);
    c.rotate(play && a.type === 5 ? 2 * Math.PI * k : tilt * Math.sin(k * Math.PI * 2) * lift);
    c.translate(-x, -y);
  }

  private flourish(c: CanvasRenderingContext2D, id: string, x: number, y: number, s: number) {
    const a = this.reaction;
    if (!a || a.id !== id) return;
    const k = a.age / 1.35;
    c.save();
    c.globalAlpha *= Math.min(1, k * 12, (1 - k) * 4);
    if (a.cue === 'play') {
      // One toss to the kin, then a lower return arc with a little last bounce.
      const dist = Math.min(s * .9, this.w - x - 15, x - 15);
      const bounce = k < .36 ? k / .36 : k < .8 ? (k - .36) / .44 : (k - .8) / .2;
      const height = k < .36 ? 1.1 : k < .8 ? .66 : .14;
      const rise = height * 4 * bounce * (1 - bounce);
      const radius = Math.max(8, Math.min(28, s * .12));
      const bx = x + dist * (k < .36 ? 1 - .85 * bounce : .15 - 1.78 * (k - .36));
      c.translate(bx, y - radius - rise * s);
      c.rotate(-k * 11);
      c.scale(radius, radius);
      // A skein of yarn wound in bands.
      c.fillStyle = '#ff4f81'; c.strokeStyle = INK; c.lineWidth = .14;
      c.beginPath(); c.arc(0, 0, 1, 0, Math.PI * 2); c.fill(); c.stroke();
      c.strokeStyle = '#ffd7a6'; c.lineWidth = .105;
      c.beginPath(); c.moveTo(-.85, -.35); c.quadraticCurveTo(.18, -.21, .43, .8);
      c.moveTo(-.91, 0); c.quadraticCurveTo(-.2, .1, .1, .9);
      c.moveTo(-.59, -.72); c.quadraticCurveTo(.17, -.55, .58, -.73);
      c.moveTo(.08, -.47); c.quadraticCurveTo(.44, -.34, .84, -.38); c.stroke();
    } else {
      const count = a.cue === 'win' ? 9 : a.cue === 'greet' ? 2 : 3;
      for (let i = 0; i < count; i++) {
        const side = i % 2 ? -1 : 1;
        const px = x + side * s * (.41 + .09 * i + .18 * k);
        const py = y - s * (.72 + .65 * k - (i % 3) * .19);
        const size = Math.max(14, s * (.14 + .03 * Math.sin(10 * k + i)));
        if (a.cue === 'pet' && a.type === 8) daisy(c, px, py, size * .5);
        else {
          const icon = a.cue === 'rest' ? 'nap' : a.cue === 'pet' ? 'fur' : a.type === 1 ? 'king' : 'star';
          drawGlyph(c, icon, px, py, size, INK, 6);
          drawGlyph(c, icon, px, py, size, icon === 'fur' ? '#ff7ba3' : icon === 'nap' ? '#acebff' : '#ffe748', 3);
        }
      }
    }
    c.restore();
  }

  draw(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, dt: number, hits: Hit[]) {
    this.w = w; this.h = h;
    const v = this.view;
    const guest = v.ghost && this.preview != null;
    const frame = denFrame(w, h, this.inset);
    const { l, r, cx, span, field, land, sea, top0 } = frame;
    const still = this.still.matches;
    const age = still ? 1 : t - this.born;
    if (still) t = 0;
    if (this.reaction && (still || (this.reaction.age += dt) >= 1.35)) this.reaction = null;
    if (this.beeVisitor && (still || !guest || (this.beeVisitor.age += dt) >= 1)) this.beeVisitor = null;
    if (Date.now() >= this.nextWeather) {
      this.sky = weather(new Date());
      this.nextWeather = Date.now() + 60000;
    }
    // The mountain ridges, crystal grotto and hundreds of little ink marks cost one copy per frame.
    const version = [l, r, land, sea, v.enemy, v.ground > 0, v.ward > 0, guest, this.horizon.naturalWidth, this.sky.tint, this.sky.month].join('|');
    layer(ctx, this.layers, 'den', w, h, (c) => {
      landscape(c, w, h, frame, v.enemy, this.horizon, this.sky.tint);
      island(c, frame, v.enemy, guest || v.ground > 0, this.sky);
      if (v.ward > 0) dome(c, frame);
      if (guest) {
        // Bake the shade behind the menu into the scenery. A separate
        // translucent layer over the live canvas is costly on software renderers.
        water(c, w, h, sea, 0);
        const shade = l ? c.createLinearGradient(0, 0, w, 0) : c.createLinearGradient(0, h, 0, 0);
        shade.addColorStop(l ? 0 : .05, l ? '#0c0c30f5' : '#0b0b26');
        shade.addColorStop(l ? .415 : .32, l ? '#100f36bb' : '#10102fea');
        shade.addColorStop(l ? .63 : .57, '#11092900');
        c.fillStyle = shade;
        c.fillRect(0, 0, w, h);
      }
    }, version);
    nightLights(ctx, guest ? span : w, land, t, guest ? l : 0);
    seasonDrift(ctx, l, r, land, t, this.sky.season);
    if (v.ward > 0) shimmer(ctx, frame, t);
    if (v.howl) howlWaves(ctx, cx, land + field * 0.05, t, span);

    if (v.ghost) {
      if (guest) {
        const s = Math.min(320, field * 0.365, span * 0.59);
        const k = 1 - (1 - Math.min(1, age * 2.4)) ** 3;
        ctx.save();
        ctx.fillStyle = '#041c41a3';
        ctx.beginPath(); ctx.ellipse(cx, land, s * .48, s * 0.045, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = k;
        this.idle(ctx, 'preview', this.preview!, cx, land, s, t);
        this.pose(ctx, 'preview', cx, land, s);
        drawKin(ctx, this.preview!, cx, land - s * (1 - k) * 0.35, s, { t, seed: this.preview! * 11, crown: this.preview === 1 });
        ctx.restore();
        this.flourish(ctx, 'preview', cx, land, s);
        hits.push({ id: 'preview', x: cx, y: land - s * 0.62, r: s * 0.69 });
      }
      if (!guest) water(ctx, w, h, sea, t);
      this.fx.draw(ctx, dt);
      return;
    }

    // Cache the footprint search: health, animation and work progress don't move a slot.
    const key = [l, r, top0, field, this.occupants].join('|');
    if (this.layoutKey !== key) {
      this.layoutKey = key;
      for (const z of ZONE_ORDER) {
        const spots: Spot[] = v.units.filter((u) => u.zone === z).map((u) => ({ king: u.king, totem: u.totem, free: false, type: u.type }));
        for (const slot of v.free) if (slot.zone === z) spots.push({ king: false, totem: slot.totem, free: true });
        this.places.set(z, placeZone(spots, zoneOf(frame, z)));
      }
      for (const id of this.pos.keys()) if (!v.units.some((u) => u.id === id)) {
        this.pos.delete(id); this.flash.delete(id); this.lunge.delete(id);
      }
    }

    for (const z of ZONE_ORDER) {
      const layout = this.places.get(z)!;
      let i = 0;
      for (const u of v.units) {
        if (u.zone !== z) continue;
        const slot = layout[i++];
        const x = slot.x, s = u.king ? slot.s * KING : slot.s;
        const y = slot.y + (!still && (z === 'star' || z === 'sky') ? Math.sin(t * 1.2 + i * 1.7 + slot.row) * 3 : 0);
        let p = this.pos.get(u.id);
        if (!p) { p = { x, y, s }; this.pos.set(u.id, p); }
        else {
          const k = still ? 1 : 1 - Math.exp(-dt * 9);
          p.x += (x - p.x) * k; p.y += (y - p.y) * k; p.s += (s - p.s) * k;
        }
        const sel = this.selected === u.id, hov = this.hovered === u.id;
        if (sel || hov) ring(ctx, p.x, p.y, p.s, t, sel ? '#ffda51' : PAPER, sel);
        const fl = this.flash.get(u.id) || 0;
        if (fl > 0) this.flash.set(u.id, Math.max(0, fl - dt * 3));
        const lg = this.lunge.get(u.id) || 0;
        if (lg > 0) this.lunge.set(u.id, Math.max(0, lg - dt * 2.5));
        const intro = Math.min(1, Math.max(0, (age - (p.x / w) * 0.25) / 0.33));
        if (intro <= 0) continue;
        ctx.save();
        if (intro < 1) { const k = 1 - Math.pow(1 - intro, 3); ctx.translate(p.x, p.y); ctx.scale(k, 0.6 + 0.4 * k); ctx.translate(-p.x, -p.y); }
        if (!u.asleep && u.building == null && !fl && !lg) {
          // A couple of steps within the unit's existing footprint only.
          // Leave the hit circle planted, and hold still for inspection.
          if (!still && !u.king && !u.totem && !u.guarding && !sel && !hov && slot.room > p.s * 1.5) {
            const stroll=(t + seedOf(u.id)*2.57)%11;
            if (stroll<4) {
              const step=Math.sin(stroll * Math.PI / 2);
              ctx.translate(Math.min(6,p.s*.08)*step**3, -Math.min(2,p.s*.03)*Math.abs(step*Math.sin(stroll*Math.PI*3)));
            }
          }
          this.idle(ctx,u.id,u.type,p.x,p.y,p.s,t);
        }
        this.pose(ctx, u.id, p.x, p.y, p.s);
        drawKin(ctx, u.type, p.x, p.y, p.s, { t, seed: seedOf(u.id), asleep: u.asleep, hidden: u.hidden, building: u.building, flash: fl, enemy: v.enemy, crown: u.king, hp: u.maxHp ? u.hp / u.maxHp : 1, lunge: still ? 0 : Math.sin(lg * Math.PI) });
        if (u.pin && p.s>=30) drawPin(ctx,u.pin,p.x+p.s*.31,p.y-p.s*.28,Math.max(11,Math.min(25,p.s*.25)));
        ctx.restore();
        this.flourish(ctx, u.id, p.x, p.y, p.s);
        const progress = u.building ?? (u.asleep ? null : u.work);
        if (progress != null) {
          const word = u.building != null ? 'CALL' : u.workKind === 'dig' ? 'DIG' : 'FORGE';
          const label = slot.room > 98 && p.s > 44 ? word + ' ' + (u.eta || Math.round(progress * 100) + '%') : '';
          workRing(ctx, p.x - p.s * 0.42, p.y - p.s * 1.02, Math.max(8, p.s * 0.17), progress, word === 'CALL' ? '#46fff2' : '#ffda51', t, label);
        }
        if (u.guarding && !u.building) drawGlyph(ctx, 'guard', p.x - p.s * 0.48, p.y - p.s * 0.2, p.s * 0.26, PAPER, 3);
        hits.push({ id: u.id, x: p.x, y: p.y - p.s * 0.6, r: Math.max(22, p.s * 0.62) });
        if (sel || hov || (slot.room >= 120 && slot.row === 0 && field > 420)) {
          tagUnder(ctx, u, p.x, p.y, sel || hov);
        }
      }
      for (const f of v.free) {
        if (f.zone !== z || v.enemy) continue;
        const slot = layout[i++], s = Math.min(60, slot.s * RING);
        const id = `free:${z}:${f.totem ? 'p' : 'f'}:${f.slot}`;
        freeRing(ctx, slot.x, slot.y, s, t, f.totem, this.hovered === id);
        hits.push({ id, x: slot.x, y: slot.y - s * 0.45, r: Math.max(22, s * 0.5) });
      }
      zoneLabel(ctx, frame, z);
      if (z === 'root') water(ctx, w, h, sea, t);
    }
    if (v.raiders > 0) raidersOverhead(ctx, r - 34, top0, v.raiders, t);
    this.fx.draw(ctx, dt);
  }
  pick(hit: Hit | null) {
    if (hit?.id.startsWith('free:')) {
      const [, zone, kind, slot] = hit.id.split(':');
      this.onSlot({ zone: zone as Realm, slot: Number(slot), totem: kind === 'p' });
      return;
    }
    this.onPick(hit ? hit.id : null);
  }
  hover(hit: Hit | null) { this.hovered = hit?.id ?? null; }
}

export function seedOf(id: string) { let s = 7; for (const ch of id) s = (s * 31 + ch.charCodeAt(0)) >>> 0; return s % 997; }

/* ── painting helpers ─────────────────────────────────────────────── */

// Local light, with the same UTC months as the Nook's festivals.
function weather(date: Date) {
  const hour = date.getHours(), month = date.getUTCMonth();
  const season = Math.floor(((month + 1) % 12) / 3);
  const tint = hour < 5 || hour >= 20 ? '#0e17696e' : hour < 9 ? '#ffbb872c' : hour >= 17 ? '#e6426329' : '#2dcaff12';
  return { tint, season, month };
}
function daisy(c: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  c.fillStyle = PAPER;
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * .4;
    c.beginPath(); c.arc(x + Math.cos(a) * radius * .58, y + Math.sin(a) * radius * .58, radius * .42, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = '#ffac13'; c.beginPath(); c.arc(x, y, radius * .38, 0, Math.PI * 2); c.fill();
}

/** Cover the sky without stretching the distant islands. At phone widths keep the
 * sun in view on the right. One cached copy, swapped in when the art is ready. */
function landscape(c: CanvasRenderingContext2D, w: number, h: number, f: DenFrame, enemy: boolean, horizon: HTMLImageElement, tint: string) {
  const { land, sea } = f;
  const waterline = land + (sea - land) * .59;
  if (horizon.naturalWidth > 0) {
    const ratio = Math.max(w / horizon.naturalWidth, waterline / horizon.naturalHeight);
    const iw = horizon.naturalWidth * ratio, ih = horizon.naturalHeight * ratio;
    c.drawImage(horizon, (w - iw) * .72, (waterline - ih) * .45, iw, ih);
  } else {
    const sky = c.createLinearGradient(0, 0, 0, land);
    sky.addColorStop(0, '#111038'); sky.addColorStop(.6, '#613882'); sky.addColorStop(1, '#ffad85');
    c.fillStyle = sky; c.fillRect(0, 0, w, waterline + 1);
  }
  const veil = c.createLinearGradient(0, 0, 0, waterline);
  veil.addColorStop(0, '#06072d63'); veil.addColorStop(.6, '#06072d00'); veil.addColorStop(1, '#12133099');
  c.fillStyle = enemy ? '#74053977' : veil; c.fillRect(0, 0, w, waterline);
  const ocean = c.createLinearGradient(0, waterline, 0, h);
  ocean.addColorStop(0, enemy ? '#ec6779' : '#ffc7b1'); ocean.addColorStop(.08, '#4b539a'); ocean.addColorStop(.5, '#143663'); ocean.addColorStop(1, '#07152f');
  c.fillStyle = ocean; c.fillRect(0, waterline, w, h - waterline);
  for (let i = 0; i < w / 8; i++) {
    c.fillStyle = i % 2 ? '#d2fffa52' : '#061d4f44';
    c.fillRect(w * ((i * .3772) % 1), waterline + (h - waterline) * Math.cos(i * .33) ** 4, 16 + (i % 7) * 6, 2);
  }
  if (!enemy) { c.fillStyle = tint; c.fillRect(0, 0, w, h); }
}

function island(c: CanvasRenderingContext2D, f: DenFrame, enemy: boolean, crystals: boolean, sky: ReturnType<typeof weather>) {
  const { cx, span, land, sea } = f;
  const half = Math.min(span * .46, 650);
  const depth = sea - land;
  c.save(); c.translate(cx, land);
  c.lineJoin = 'round'; c.lineCap = 'round';
  // Irregular basalt columns, lit from one side.
  const rock = enemy ? '#653349' : '#543a79';
  const x = (i: number) => (i / 6 - 1) * half;
  const y = (i: number) => depth * (.32 + .5 * Math.sin(Math.PI * i / 12) + Math.sin(i * 7.9) * .11);
  for (let i = 0; i < 12; i++) {
    const a = x(i), b = x(i + 1), d = x(i) * .81, e = x(i + 1) * .81;
    const p = shape([[a, 0, true], [b, 0, true], [e, y(i + 1), true], [d, y(i), true]], true, 0);
    paint(c, p, mix(rock, '#110d22', (i % 3) * .16), { lw: 3 });
    c.fillStyle = '#ff9d703b'; c.beginPath(); c.moveTo(a, 0); c.lineTo(d, y(i)); c.lineTo((a + b) / 2, 0); c.fill();
  }
  const dw = Math.min(half * .135, depth * .36);
  c.save(); c.translate(0, depth * .63); c.scale(dw, dw);
  c.fillStyle = '#8d7081'; c.fill(new Path2D('M-1 0 L-.86 -.88 L-.59 -1.36 L.31 -1.42 L.86 -.88 L1 0 Z'));
  c.fillStyle = INK; c.fill(new Path2D('M-.83 .11 L-.69 -.7 L-.39 -1.13 L.32 -1.2 L.63 -.86 L.8 .12 Z'));
  c.fillStyle = '#ffda51';
  for (const side of [-1, 1]) {
    c.scale(-1, 1); c.beginPath(); c.ellipse(.29, -.59, .15, .073, -.24, 0, Math.PI * 2); c.fill();
    if (!crystals) continue;
    c.save(); c.translate(half / dw * .58, -.27); c.rotate(.26 * side);
    for (let i = 0; i < 3; i++) {
      c.rotate((i - 1) * .33);
      const p = new Path2D('M-.2 0 L-.2 -.7 L0 -1.2 L.2 -.7 L.15 -.09 L0 0 Z');
      c.fillStyle = i === 2 ? '#ff4d72' : '#b14476'; c.fill(p);
      c.lineWidth = .08; c.strokeStyle = INK; c.stroke(p);
      c.fillStyle = '#ffbeda'; c.fill(new Path2D('M0 -1.2 L.2 -.7 L.15 -.09 L0 -.69 Z'));
      c.translate(.3, -.1);
    }
    c.restore();
  }
  c.restore();
  // A turf overhang, tufted grass, two distant firs and their little seedlings.
  const lip = Math.min(depth * .14, 16);
  for (const side of [-1, 1]) {
    for (const i of [0, 1, 2]) {
      const scale = Math.min(half * .08, depth * .19) * (i === 1 ? 1.7 : .92);
      c.save(); c.translate(side * half * (.72 + .086 * i), 0); c.scale(scale, scale);
      const tree = new Path2D('M0 -2.6 L-.62 -1.35 L-.32 -1.39 L-.86 -.66 L-.53 -.67 L-1 0 H1 L.56 -.67 L.86 -.66 L.32 -1.39 L.62 -1.35 Z');
      c.fillStyle = enemy ? '#802352' : ['#276783', '#178770', '#12705e', '#d66342'][sky.season]; c.fill(tree);
      c.lineWidth = .13; c.strokeStyle = INK; c.stroke(tree);
      c.fillStyle = '#06182d70'; c.fill(new Path2D('M0 -2.6 L.62 -1.35 L.32 -1.39 L.86 -.66 L.56 -.67 L1 0 H0Z'));
      if (!enemy && sky.season === 0) {
        c.fillStyle = '#ceffff';
        c.fill(new Path2D('M0 -2.51 L.38 -1.65 L.08 -1.76 L-.04 -1.55 L-.21 -1.7 L-.38 -1.6 Z'));
        if (sky.month === 11 && i === 1) {
          c.fillStyle = '#ffe85a'; c.fill(shape(spikes(0, -2.52, .17, .32, 5), true, 0));
          for (let j = 0; j < 6; j++) {
            c.fillStyle = ['#ff5973', '#ffe84e', '#38ecff'][j % 3];
            c.beginPath(); c.arc(Math.sin(j * 2) * .4, -1.46 + .22 * j, .09, 0, Math.PI * 2); c.fill();
          }
        }
      }
      c.restore();
    }
  }
  const turf: P[] = [[-half - 3, 0, true], ...zig(-half, lip, half, lip, Math.round(half / 14), -lip * .61), [half + 3, 0, true], [half * .66, -lip * .9], [0, -lip], [-half * .68, -lip * .9]];
  paint(c, shape(turf, true, 0), enemy ? '#ff6d7c' : ['#ddfaff', '#b4fc85', '#ebf871', '#ffc760'][sky.season], { lw: 4, shadow: lip * .76, shadowColor: enemy ? '#be355c' : ['#68b3d4', '#64bc70', '#7cb95b', '#c76546'][sky.season] });
  for (let i = 0; i < half / 10; i++) {
    const px = (i * 19.6) - half + 9;
    const py = lip * Math.sin(i * 2.4) * .35;
    c.fillStyle = i % 2 ? '#fff8b0' : '#10264654';
    c.beginPath(); c.moveTo(px, py); c.lineTo(px + 5, py - 2); c.lineTo(px + 9, py); c.fill();
    if (!enemy && sky.season === 1 && i % 3 === 0) daisy(c, px, py - lip, lip * .68);
  }
  c.restore();
}

function nightLights(c: CanvasRenderingContext2D, w: number, land: number, t: number, left = 0) {
  c.save();
  for (let i = 0; i < 28; i++) {
    const x = left + ((i * .827 + .055) % 1) * w, y = (.25 + .24 * Math.sin(i * 13.5)) * land;
    const strength = .5 + .5 * Math.sin(t * 1.6 + i * 3.7);
    c.globalAlpha = .3 + strength * .7;
    c.fillStyle = i % 3 ? '#fff5b6' : '#46fff2';
    c.fill(shape(spikes(x, y, 1.4, 3 + strength * 4, 4), true, 0));
  }
  c.restore();
}

function seasonDrift(c: CanvasRenderingContext2D, l: number, r: number, land: number, t: number, season: number) {
  c.save();
  const fireflies = season === 2;
  const petals = season === 1 || season === 3;
  const color = ['#e2ffff', '#ffbcd2', '#fff8c3', '#ffb43a'][season];
  for (let i = 0; i < 16; i++) {
    const k = (t * (.073 + (i % 5) * .009) + i * .137) % 1;
    const x = l + ((i * .376) % 1) * (r - l) + Math.sin(t * .9 + i) * (petals ? 31 : 16);
    const y = land * (fireflies ? 1 - k * .58 : k);
    c.globalAlpha = Math.sin(k * Math.PI);
    c.fillStyle = fireflies && !(i % 3) ? '#64ffea' : color;
    c.beginPath(); c.ellipse(x, y, petals ? 5 : 1.5 + i % 2, 1.5 + i % 2, t * 1.3 + i * 2, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

function dome(c: CanvasRenderingContext2D, f: DenFrame) {
  c.save();
  c.beginPath(); c.ellipse(f.cx, f.land, f.span * .49, f.field * .48, 0, Math.PI, Math.PI * 2); c.closePath(); c.clip();
  c.strokeStyle = '#80edff40'; c.lineWidth = 1.5; c.beginPath();
  const s = 22;
  for (let i = 0; i < f.field * .48 / (s * 1.5) + 1; i++) for (let j = 0; j < f.span / (s * 1.73) + 1; j++) {
    const x = f.l + (j + (i % 2) * .5) * s * 1.73, y = f.land - i * s * 1.5;
    for (let k = 0; k < 6; k++) {
      const a = Math.PI / 3 * k + Math.PI / 6;
      c[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * s * .9, y + Math.sin(a) * s * .9);
    }
    c.closePath();
  }
  c.stroke(); c.restore();
}

function shimmer(c: CanvasRenderingContext2D, f: DenFrame, t: number) {
  c.save();
  c.strokeStyle = '#adfffa'; c.lineWidth = 3; c.globalAlpha = .58 + .21 * Math.sin(t * 2);
  c.beginPath(); c.ellipse(f.cx, f.land, f.span * .49, f.field * .48, 0, Math.PI, Math.PI * 2); c.stroke();
  c.restore();
}

function water(c: CanvasRenderingContext2D, w: number, h: number, sea: number, t: number) {
  c.save();
  c.beginPath(); c.moveTo(0, sea);
  for (let x = 0; x < w; x += 56) c.quadraticCurveTo(x + 28, sea + Math.sin(t * 2 + x * .03) * 8 - 5, x + 56, sea);
  c.strokeStyle = '#6af3f9'; c.lineWidth = 3; c.stroke();
  c.lineTo(w + 56, h); c.lineTo(-2, h); c.closePath(); c.fillStyle = '#091d4299'; c.fill();
  c.restore();
}

function zoneLabel(c: CanvasRenderingContext2D, f: DenFrame, z: Realm) {
  const sz = f.field < 268 ? 16 : 23;
  const y = zoneOf(f, z).y - sz * .73;
  const color = z === 'tide' ? '#72c3ff' : REALM_COLOR[z];
  c.save();
  c.fillStyle = '#050f28e6'; c.strokeStyle = '#d7fcff44'; c.lineWidth = 1.5;
  c.beginPath(); c.roundRect(f.l + 6, y - sz - 3, 43, sz + 24, 7); c.fill(); c.stroke();
  drawGlyph(c, z, f.l + 28, y - sz * .5, sz, color, 2.6);
  c.font = `14px ${FONT_BOOM}`; c.textAlign = 'center'; c.fillStyle = PAPER;
  c.fillText(z.toUpperCase(), f.l + 28, y + 15, 38); c.restore();
}

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, color: string, sel: boolean) {
  ctx.save();
  ctx.strokeStyle = INK; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.ellipse(x, y - 2, s * 0.62, s * 0.16, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.setLineDash([14, 9]); ctx.lineDashOffset = -t * 40;
  ctx.shadowColor = color; ctx.shadowBlur = sel ? 14 : 0;
  ctx.stroke();
  ctx.restore();
  if (sel) {
    const by = y - s * 1.55 + Math.sin(t * 5) * 6;
    paint(ctx, shape([[x - 12, by - 14, true], [x + 12, by - 14, true], [x, by + 2, true]], true, 0.4, 90), '#FFE53B', { lw: 4 });
  }
}

function freeRing(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, t: number, totem: boolean, hov: boolean) {
  ctx.save();
  ctx.globalAlpha = hov ? 1 : .83;
  ctx.fillStyle = '#07132e';
  ctx.beginPath(); ctx.arc(x, y - s * 0.45, s * 0.45, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = totem ? '#FFE53B' : '#22E4FF'; ctx.lineWidth = 2; ctx.setLineDash([7, 4]); ctx.lineDashOffset = t * 20;
  ctx.beginPath(); ctx.ellipse(x, y - s * 0.45, s * 0.42, s * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  drawGlyph(ctx, 'call', x, y - s * 0.45, s * (hov ? 0.68 : 0.54), totem ? '#FFE53B' : '#22E4FF', 2.6);
  if (hov) letter(ctx, totem ? 'TOTEM' : 'PACK', x, y + 12, 15, PAPER, { shadow: 'none', outline: 3 });
  ctx.restore();
}

function tagUnder(ctx: CanvasRenderingContext2D, u: DenUnit, x: number, y: number, strong: boolean) {
  const label = u.building != null ? `CALL ${Math.round(u.building * 100)}%` : u.nickname || beastName(u.type);
  ctx.save();
  ctx.font = `${strong ? 18 : 15}px ${FONT_BOOM}`;
  const tw = Math.min(112,ctx.measureText(label).width) + 14;
  const ty = y + 6;
  ctx.globalAlpha = strong ? 1 : 0.85;
  ctx.fillStyle = INK; ctx.fillRect(x - tw / 2, ty, tw, strong ? 22 : 19);
  ctx.fillStyle = u.asleep ? '#9a90b0' : u.totem ? '#FFE53B' : '#22E4FF';
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.fillText(label, x, ty + 2, tw-14);
  // hearts
  if (u.maxHp && u.hp < u.maxHp && u.building == null) {
    ctx.font = `12px ${FONT_UI}`; ctx.fillStyle = '#FF2E88';
    ctx.fillText('♥'.repeat(Math.max(0, u.hp)) + '♡'.repeat(Math.max(0, u.maxHp - u.hp)), x, ty + (strong ? 24 : 21));
  }
  ctx.restore();
}

function workRing(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, frac: number, color: string, t: number, label = '') {
  ctx.save();
  ctx.lineWidth = 7; ctx.strokeStyle = INK;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 4; ctx.strokeStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.04, frac)); ctx.stroke();
  ctx.restore();
  drawGlyph(ctx, 'howl', x, y, r * 1.1, color, 2.4 + Math.sin(t * 8) * 0.4);
  if (label) {
    ctx.save(); ctx.font = `13px ${FONT_BOOM}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    const w = ctx.measureText(label).width + 10;
    ctx.fillStyle = INK; ctx.fillRect(x - w / 2, y - r - 22, w, 17);
    ctx.fillStyle = color; ctx.fillText(label, x, y - r - 6);
    ctx.restore();
  }
}

function raidersOverhead(ctx: CanvasRenderingContext2D, x: number, y: number, n: number, t: number) {
  for (let i = 0; i < Math.min(3, n); i++) {
    const px = x - i * 70, py = y + Math.sin(t * 2 + i) * 8 + 60;
    drawKin(ctx, 1, px, py, 64, { t, seed: 300 + i, enemy: true });
  }
  letter(ctx, 'PROWLERS!', x - 40, y + 86, 26, '#FFF8E7', { shadow: '#FF2E88', rot: -0.05 });
}

function howlWaves(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, span: number) {
  // sound rings rising from the den door while the howl engine works
  for (let i = 0; i < 4; i++) {
    const k = (t * 0.6 + i / 4) % 1;
    ctx.save();
    ctx.globalAlpha = (1 - k) * 0.8;
    ctx.strokeStyle = '#B89BFF'; ctx.lineWidth = 5 * (1 - k) + 1; ctx.shadowColor = '#B89BFF'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(x, y, 30 + k * 160, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 6);
  // beside the door, not above it: the king stands right over the door and the word sat on his face
  letter(ctx, 'AWOOO', x + Math.min(150, span * .32), y + 10 - Math.sin(t * 2) * 6, 22, '#B89BFF', { shadow: 'none', outline: 3, rot: -0.08 });
  ctx.restore();
}
