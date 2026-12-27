/* The clash, drawn as a split comic page: your pack on the left (cyan), theirs on the right (pink),
 * a jagged crack between. Four lanes run across — STAR, SKY, ROOT, TIDE — so who can reach whom
 * reads at a glance. Their totems stand at the far right. Blows fly as beams with POW and slashes;
 * the fallen tumble out with a K.O. */
import { INK, PAPER, burst, letter, FONT_BOOM } from '../art/ink';
import { drawKin } from '../art/totem';
import { headAt } from '../art/beast';
import { Fx } from '../art/fx';
import { layer, type Hit, type Scene } from '../art/stage';
import { paintSky } from '../art/prowl-sky';
import { drawGlyph } from '../ui/glyphs';
import { REALM_COLOR, REALMS, lore, type Realm } from '../lore';
import { seedOf } from './den';

export interface Fighter { id: string; type: number; zone: Realm | 'totem'; hp: number; maxHp: number; asleep: boolean; hidden: boolean; king: boolean; guard: boolean; reachable?: boolean }
export interface ClashView { ours: Fighter[]; theirs: Fighter[]; oursName: string; theirsName: string; atk: string | null; mark: string | null; guardOf: string | null; abroad: boolean; defending: boolean; snatch: number | null; noFoe: boolean }

const LANES: Realm[] = ['star', 'sky', 'root', 'tide'];

type Lane = {zone:Realm; start:number; size:number; occupied:boolean};

function arenaSky(c:CanvasRenderingContext2D,w:number,h:number,mid:number,top:number,bot:number,lanes:Lane[],quiet:boolean) {
  // Twin skies meet in a bolt. Repaint only when the formation or stage changes.
  const height=Math.max(1,bot-top);
  const horizon=Math.max(height,Math.min(h,w*.36));
  const y=top+(height-horizon)*.5;
  c.fillStyle='#201535'; c.fillRect(0,0,w,h);
  c.save();c.translate(0,y);
  paintSky(c,w,horizon,false);
  c.beginPath();
  const step=horizon/8;
  c.moveTo(mid+step*.25,0);
  for(let i=1;i<=8;i++) {
    c.lineTo(mid-step*.24,i*step);
    c.lineTo(mid+step*.25,(i-.26)*step);
  }
  c.lineTo(mid,horizon);c.lineTo(w,horizon);c.lineTo(w,0);c.closePath();
  c.save();c.clip();paintSky(c,w,horizon,!quiet);c.restore();
  c.strokeStyle='#2c104b';c.lineWidth=7;c.stroke();
  c.strokeStyle='#fff5bf';c.lineWidth=3;c.stroke();
  c.restore();
  const fade=c.createLinearGradient(0,top,0,Math.max(top+1,bot));
  fade.addColorStop(0,'#150e38ea'); fade.addColorStop(.32,'#35206230');
  fade.addColorStop(.68,'#30206918');fade.addColorStop(1,'#1b113aea');
  c.fillStyle=fade;c.fillRect(0,0,w,h);
  for(const {zone,start,size,occupied} of lanes){
    if(!occupied) {
      c.fillStyle='#29144177';c.fillRect(0,start,w,size);
    }
    c.fillStyle='#150d33aa';c.fillRect(0,start,w,2);
    if(size<13) continue;
    const compact=w<520 || size<24;
    const y=start+(occupied?Math.min(size*.16,22):size*.5);
    const r=Math.min(compact?10:14,size*.42);
    const color=REALM_COLOR[zone], half=compact?r:34;
    c.beginPath();c.roundRect(mid-half,y-r,2*half,2*r,r*.65);
    c.fillStyle=INK;c.fill();
    drawGlyph(c,zone,compact?mid:mid-17,y,1.48*r,color,2.5);
    if(!compact) {
      c.font='16px '+FONT_BOOM;c.textAlign='left';c.textBaseline='middle';
      c.fillStyle=color;c.fillText(zone.toUpperCase(),mid-4,y+1);
    }
  }
}

// Feet sit on tiny floating platforms in the pack's colors.
function perch(c:CanvasRenderingContext2D,x:number,y:number,size:number,enemy:boolean) {
  const rx=size*.65, ry=size*.14;
  c.fillStyle=INK;c.beginPath();c.ellipse(x,y+ry*.44,rx,ry,0,0,Math.PI*2);c.fill();
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  c.fillStyle=enemy?'#ff6598':'#35e9ff';c.fill();c.strokeStyle=INK;c.lineWidth=Math.min(3,rx*.1);c.stroke();
  c.fillStyle='#250d56ad';c.beginPath();c.ellipse(x,y-ry*.17,rx*.85,ry*.65,0,0,Math.PI*2);c.fill();
}

export class ProwlScene implements Scene {
  view: ClashView = { ours: [], theirs: [], oursName: '', theirsName: '', atk: null, mark: null, guardOf: null, abroad: false, defending: false, snatch: null, noFoe: true };
  fx = new Fx();
  onPick: (id: string, side: 'ours' | 'theirs') => void = () => {};
  hovered: string | null = null;
  inset = { top: 70, bottom: 190 };
  private backdrop = new Map<string,HTMLCanvasElement>();
  releaseSky() { this.backdrop.clear();this.pos.clear(); }
  private bounds='';
  private pos = new Map<string, { x: number; y: number; s: number }>();
  private falling = new Map<string, { t: number; type: number; x: number; y: number; s: number; enemy: boolean }>();
  private flash = new Map<string, number>();
  private lunge = new Map<string, number>();


  set(v: ClashView) { this.view = v; }
  head(id: string) { const p = this.pos.get(id); if (!p) return null; const a = headAt(p.s); return { x: p.x + a.dx, y: p.y + a.dy, s: p.s }; }

  /** A blow: a beam from striker to the one it lands on, then the words. */
  blow(from: string, to: string, o: { ours: boolean; miss?: boolean; dmg?: number; blocked?: boolean; felled?: boolean; word?: string }) {
    const a = this.head(from), b = this.head(to);
    if (!a || !b) return;
    this.lunge.set(from, 1);
    this.fx.beam(a.x, a.y, b.x, b.y, o.ours ? '#FFE53B' : '#FF2E88');
    setTimeout(() => {
      if (o.miss) { this.fx.word(o.word || 'MISS', b.x, b.y - b.s * 1.05, '#FFF8E7', 44, '#B89BFF'); return; }
      this.flash.set(to, 1);
      this.fx.slash(b.x, b.y, o.ours ? '#FFE53B' : '#FF2E88', b.s * 0.9);
      this.fx.sparks(b.x, b.y, 14, o.ours ? '#FFE53B' : '#FF2E88');
      this.fx.word(o.blocked ? 'BLOCK!' : o.dmg && o.dmg >= 2 ? 'WHAM!' : 'POW!', b.x + (o.ours ? -50 : 50), b.y - b.s * 1.05, '#FFE53B', 54, o.blocked ? '#22E4FF' : '#FF2E88');
      if (o.dmg) this.fx.word(`−${o.dmg}`, b.x + b.s * 0.7, b.y - b.s * 0.2, '#FFF8E7', 30, INK);
    }, 260);
  }
  fall(id: string) {
    const p = this.pos.get(id);
    const f = [...this.view.ours, ...this.view.theirs].find((x) => x.id === id);
    if (!p || !f || this.falling.has(id)) return;
    this.falling.set(id, { t: 0, type: f.type, x: p.x, y: p.y, s: p.s, enemy: this.view.theirs.includes(f) });
    this.fx.word('K.O.!', p.x, p.y - p.s * 1.4, '#FFF8E7', 60, '#FF2E88');
  }

  draw(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, dt: number, hits: Hit[]) {
    const v = this.view;
    const top = this.inset.top, bot = h - this.inset.bottom;
    // Never tween across control panels after rotating or docking the HUD.
    const bounds=[w,h,top,bot].join('/');
    if(this.bounds!==bounds || t===0) this.pos.clear();
    this.bounds=bounds;
    const height = Math.max(4, bot - top);
    const narrow = w < 700;
    const mid = narrow && v.theirs.some(f=>f.zone==='totem') ? w*.43 : w*.5;
    // Give the action the space. Empty realms keep a small, ordered strip
    // so a leap never appears to skip across a rearranged battlefield.
    const active = LANES.filter(z=>v.ours.some(f=>f.zone===z) || v.theirs.some(f=>f.zone===z));
    const ribbon = Math.min(height*.11, narrow ? 25 : 36);
    const laneH = active.length ? (height - (4-active.length)*ribbon)/active.length : height/4;
    let next = top;
    const lanes = LANES.map(zone=>{
      const occupied = active.includes(zone);
      const size = occupied || !active.length ? laneH : ribbon;
      const lane = {zone, occupied, start:next, size};
      next += size;
      return lane;
    });
    layer(ctx,this.backdrop,'sky',w,h,c=>{
      arenaSky(c,w,h,mid,top,bot,lanes,v.noFoe);
    },[top,bot,mid,v.noFoe,...active].join('/'));
    // names
    const name = (text: string, x: number, align: 'left' | 'right') => {
      ctx.font = '26px ' + FONT_BOOM;
      const width = ctx.measureText(text).width;
      const room = (align === 'left' ? mid : w - mid) - 42;
      letter(ctx, text, x, top - 23, Math.min(26, 26 * room / Math.max(1, width)), PAPER, { align, shadow: INK, outline: 2 });
    };
    name(v.oursName || 'YOU', 12, 'left');
    if (!v.noFoe) name(v.theirsName, w - 12, 'right');
    if (v.noFoe) letter(ctx, 'PICK PREY', w * 0.75, top + height * .5, Math.min(38, w * .077), '#FFE53B', { rot: 0.05 });
    if (!v.ours.length) letter(ctx, 'NO PACK', w * 0.25, top + height * .5, Math.min(38, w * .077), '#FFF8E7', { rot: -0.05 });

    // where everyone stands
    const place = (list: Fighter[], side: 'ours' | 'theirs') => {
      const totems = list.filter((f) => f.zone === 'totem');
      for (const {zone, start, size} of lanes) {
        const row = list.filter(f=>f.zone===zone);
        if(!row.length) continue;
        const totemW = side === 'theirs' && totems.length ? (narrow ? 44 : w*.1) : 0;
        const edge = narrow ? 5 : 24;
        const span = Math.max(1,(side==='ours'?mid:w-mid)-edge-(narrow?10:40)-totemW);
        // On portrait phones two ranks keep an entire pack within thumb reach.
        const ranks = narrow && row.length>1 && size>165 ? 2 : 1;
        const depth = size/ranks;
        const fit = row.some(f=>lore(f.type).look.wings) ? .45 : .66;
        const s = Math.min(depth*.51,162,span/Math.ceil(row.length/ranks)*fit);
        row.forEach((f,i)=>{
          const rank = i%ranks;
          const cols = Math.ceil((row.length-rank)/ranks);
          const k = (Math.floor(i/ranks)+.5)/cols;
          const offset = span*(1-k);
          const x = side === 'ours' ? edge+offset : w-edge-totemW-offset;
          const y = start+rank*depth+depth*.5+s*.56;
          this.target(f.id,x,y,f.king?s*1.05:s,dt);
        });
      }
      totems.forEach((f, i) => {
        const n = totems.length;
        const columns = !narrow && (bot - top) / n < 45 ? 2 : 1;
        const step = (bot - top) / Math.ceil(n / columns);
        const s = Math.max(12, Math.min(height * .2, narrow ? 32 : w * .062 / columns, 80, step * .59));
        const y = top + step * (Math.floor(i / columns) + .83);
        const x = w - (narrow ? 23 : w * .1 * (i % columns + .5) / columns);
        this.target(f.id, x, y, s, dt);
      });
    };
    place(v.ours, 'ours');
    place(v.theirs, 'theirs');
    const alive = new Set([...v.ours, ...v.theirs].map((f) => f.id));
    for (const id of [...this.pos.keys()]) if (!alive.has(id) && !this.falling.has(id)) this.pos.delete(id);

    // the guard tether
    if (v.guardOf && v.mark) {
      const a = this.head(v.guardOf), b = this.head(v.mark);
      if (a && b) { ctx.save(); ctx.strokeStyle = '#22E4FF'; ctx.lineWidth = 4; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.restore(); }
    }
    // the aim line from striker to mark
    if (v.atk && v.mark) {
      const a = this.head(v.atk), b = this.head(v.mark);
      if (a && b) {
        ctx.save();
        ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.strokeStyle = '#FFE53B'; ctx.lineWidth = 3.5; ctx.setLineDash([12, 9]); ctx.lineDashOffset = -t * 60; ctx.stroke();
        ctx.restore();
      }
    }

    const drawSide = (list: Fighter[], enemy: boolean) => {
      for (const f of [...list].sort((a, b) => (this.pos.get(a.id)?.y || 0) - (this.pos.get(b.id)?.y || 0))) {
        const p = this.pos.get(f.id); if (!p) continue;
        if (this.falling.has(f.id)) continue;
        const isAtk = v.atk === f.id, isMark = v.mark === f.id, hov = this.hovered === f.id;
        perch(ctx,p.x,p.y,p.s,enemy);
        if (isAtk || isMark || hov) {
          const hd = headAt(p.s);
          ctx.save();
          ctx.strokeStyle = INK; ctx.lineWidth = 10;
          ctx.beginPath(); ctx.arc(p.x, p.y + hd.dy, p.s * 0.62, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = isAtk ? '#FFE53B' : isMark ? '#FFF8E7' : PAPER; ctx.lineWidth = 5; ctx.setLineDash(isMark ? [6, 6] : [14, 8]); ctx.lineDashOffset = t * (isAtk ? -40 : 40);
          ctx.stroke();
          ctx.restore();
          if (isMark) for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + t; ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(p.x + Math.cos(a) * p.s * 0.5, p.y + hd.dy + Math.sin(a) * p.s * 0.5); ctx.lineTo(p.x + Math.cos(a) * p.s * 0.78, p.y + hd.dy + Math.sin(a) * p.s * 0.78); ctx.stroke(); ctx.restore(); }
        }
        const fl = this.flash.get(f.id) || 0; if (fl) this.flash.set(f.id, Math.max(0, fl - dt * 3));
        const lg = this.lunge.get(f.id) || 0; if (lg) this.lunge.set(f.id, Math.max(0, lg - dt * 2.2));
        ctx.save();
        if (enemy && v.atk && f.reachable === false && !isMark) ctx.globalAlpha = 0.5;
        const dx = Math.sin(lg * Math.PI) * 26 * (enemy ? -1 : 1);
        drawKin(ctx, f.type, p.x + dx, p.y, p.s, { t, seed: seedOf(f.id), asleep: f.asleep, hidden: f.hidden, enemy, crown: f.king, flash: fl, hp: f.maxHp ? f.hp / f.maxHp : 1 });
        ctx.restore();
        if (f.guard) drawGlyph(ctx, 'guard', p.x - p.s * 0.48, p.y - p.s * 0.25, p.s * 0.28, PAPER, 3.2);
        if (enemy && v.atk && f.reachable) drawGlyph(ctx, 'pounce', p.x + p.s * 0.45, p.y - p.s * 1.1, p.s * 0.24, '#FFE53B', 3);
        // fur as hearts, the same sign as everywhere else
        const pips = Math.min(f.maxHp, 10), hs = Math.min(18, p.s * 1.25 / pips, Math.max(7, p.s * .17));
        for (let k = 0; k < pips; k++) heart(ctx, p.x - (pips - 1) * hs * 0.55 + k * hs * 1.1, p.y + Math.min(19, p.s * .2), hs, k < f.hp ? '#FF2E88' : '#3a2a50');
        hits.push({ id: f.id, x: p.x, y: p.y - p.s * 0.6, r: Math.max(21, p.s * .6) });
      }
    };
    drawSide(v.ours, false);
    drawSide(v.theirs, true);

    // the fallen tumble out of the panel
    for (const [id, f] of this.falling) {
      f.t += dt;
      if (f.t > 1.4) { this.falling.delete(id); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - f.t / 1.4);
      ctx.translate(f.x + (f.enemy ? 1 : -1) * f.t * 120, f.y + f.t * f.t * 260);
      ctx.rotate((f.enemy ? 1 : -1) * f.t * 2.2);
      drawKin(ctx, f.type, 0, 0, f.s, { t, seed: seedOf(id), enemy: f.enemy, flash: Math.max(0, 1 - f.t * 2) });
      ctx.restore();
    }

    // The countdown lives between the names, clear of every target.
    if (v.snatch != null) {
      ctx.save();
      ctx.translate(mid,top-24);
      ctx.beginPath();ctx.arc(0,0,20,0,2*Math.PI);ctx.fillStyle=INK;ctx.fill();
      ctx.beginPath();ctx.arc(0,0,16,-Math.PI/2,Math.PI*(v.snatch*2-.5));
      ctx.strokeStyle='#ffe53b';ctx.lineWidth=4;ctx.lineCap='round';ctx.stroke();
      drawGlyph(ctx,'snatch',0,0,19+Math.sin(t*4)*2,PAPER,2.5);
      ctx.restore();
    }
    // VS when the packs are apart
    if (!v.abroad && !v.defending && !v.noFoe) {
      burst(ctx, mid, top - 24, 26, '#FFE53B', 10, 4, 7, t * 0.4);
      letter(ctx, 'VS', mid, top - 24, 24, INK, { shadow: 'none', outline: 0.01 });
    }
    this.fx.draw(ctx, dt);
  }

  private target(id: string, x: number, y: number, s: number, dt: number) {
    const p = this.pos.get(id);
    if (!p) { this.pos.set(id, { x, y, s }); return; }
    const k = 1 - Math.exp(-dt * 6);
    p.x += (x - p.x) * k; p.y += (y - p.y) * k; p.s += (s - p.s) * k;
  }

  pick(hit: Hit | null) {
    if (!hit) return;
    const ours = this.view.ours.some((f) => f.id === hit.id);
    this.onPick(hit.id, ours ? 'ours' : 'theirs');
  }
  hover(hit: Hit | null) { this.hovered = hit?.id ?? null; }
}
function heart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, fill: string) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(s / 12, s / 12);
  ctx.beginPath();
  ctx.moveTo(0, 5); ctx.bezierCurveTo(-7, 0, -6, -6, -3, -6); ctx.bezierCurveTo(-1.5, -6, 0, -4.5, 0, -3.5); ctx.bezierCurveTo(0, -4.5, 1.5, -6, 3, -6); ctx.bezierCurveTo(6, -6, 7, 0, 0, 5);
  ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}
export { REALMS };
