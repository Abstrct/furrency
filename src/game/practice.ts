/** Fictional single-player puzzles. The only game logic used here is the
 * read-only bestiary and battle forecast. Every turn returns a fresh board. */
import { AMBITS, AMBIT_FLAG, bundledType, type Ambit } from '../data/catalogue';
import type { OwnedStruct, PlayerState } from './empire';
import { forecast, reach } from './war';

export const capers = [
  { title: 'Pie heist', guest: 6, guard: 0, par: 13,
    parade: 'Marshal Boar baked a parade pie. Save one slice from the king!',
    story: 'The king’s after the last slice of moonberry pie. Get there first!',
    ending: 'The slice was under his crown. The crown was very sticky.' },
  { title: 'Petal patrol', guest: 6, guard: 8, par: 19,
    parade: 'Marshal Boar hid the parade flowers behind the king. Find the daisy!',
    story: 'The king stole spring. Boulder Boar is guarding the last daisy.',
    ending: 'Boar planted the daisy. By morning the entire moon was yellow.' },
  { title: 'Secret admirer', guest: 2, guard: 9, par: 23,
    parade: 'Marshal Rhino sent his love poem to the town crier. Stop the king!',
    story: 'The king is about to read Iron Rhino’s love poem out loud. Stop him!',
    ending: 'Rhino sent the poem himself. Boar sent back a daisy.' },
] as const;

export interface Rehearsal {
  chapter: number;
  ours: OwnedStruct[];
  rivals: OwnedStruct[];
  pulse: number;
  claimed: boolean;
}

export function fighter(id: string, typeId: number, ambit?: Ambit): OwnedStruct {
  const type = bundledType(typeId);
  ambit ??= AMBITS.find(zone => AMBIT_FLAG[zone] === type.possibleAmbit);
  if (!ambit || !(AMBIT_FLAG[ambit] & type.possibleAmbit)) throw new RangeError('Invalid practice zone');
  return {
    id, typeId, type, ambit, health: type.maxHealth, defenders: [],
    status: 0, locationType: 'practice', locationId: 'practice', slot: 0, built: true, online: true,
    hidden: false, destroyed: false, materialized: true, locked: false, protectedStructIndex: 0,
    ore: 0, blockStartBuild: 0, blockStartOreMine: 0, blockStartOreRefine: 0,
  };
}

export function rehearse(chapter = 0): Rehearsal {
  const { guest, guard } = capers[chapter];
  const king = fighter('rival', 1, 'land'), rivals = [king];
  if (guard) {
    king.defenders.push('guard');
    rivals.push(fighter('guard', guard, 'land'));
  }
  return { chapter, ours: [fighter('king', 1, 'land'), fighter('friend', guest, guest === 2 ? 'space' : 'air')],
    rivals, pulse: 0, claimed: false };
}

export function phase(r: Rehearsal) {
  return r.claimed ? 'won' : !r.ours[0].health ? 'lost' : !r.rivals[0].health ? 'open' : 'fight';
}

export function preview(r: Rehearsal, striker: number, mark: number) {
  const a = r.ours[striker], t = r.rivals[mark];
  if (phase(r) !== 'fight' || !a?.health || !t?.health) return null;
  const w = reach(a, t).weapon;
  // Forecast reads only the unit map for these targets. There is no player.
  const owner = { structs: new Map(r.rivals.map(u => [u.id, u])) } as PlayerState;
  return w ? forecast(a, t, w, owner) : null;
}

const hurt = (u: OwnedStruct, amount: number) => {
  const health = Math.max(0, u.health - amount);
  return { ...u, health, destroyed: !health, online: !!health };
};

export function practiceStrike(r: Rehearsal, striker: number, mark: number): Rehearsal {
  const f = preview(r, striker, mark);
  if (!f) return r;
  // Only deterministic pairings are used here. No rolls or live opponents.
  return { ...r, pulse: r.pulse + f.arm.charge,
    ours: r.ours.map((u, i) => i === striker ? hurt(u, f.backMax) : u),
    rivals: r.rivals.map(u => u === f.hitsOn ? hurt(u, f.dmg.max) : u) };
}

export function practiceHowl(r: Rehearsal): Rehearsal {
  return phase(r) === 'open' ? { ...r, claimed: true } : r;
}

/** Keep the three objectives from one victory together. A quick victory
 * and an unhurt victory on separate attempts do not make a perfect run. */
export function goals(r: Rehearsal) {
  if (phase(r) !== 'won') return 0;
  return 1 | (r.ours.every(u => u.health === u.type?.maxHealth) ? 2 : 0) |
    (r.pulse <= capers[r.chapter].par ? 4 : 0);
}

export function stars(r: Rehearsal) {
  const mask = goals(r);
  return Number(!!(mask & 1)) + Number(!!(mask & 2)) + Number(!!(mask & 4));
}

export function nextGoal(best: number, mask: number, par: number) {
  if (best === 3) return 'All three earned';
  if (!best) return 'Fell the king & howl';
  if (best === 2 && !mask) return 'Unhurt in ' + par + ' Pulse';
  return mask & 2 ? 'Win in ≤ ' + par + ' Pulse' : 'Win with full HP';
}

/** Find an actual recovery from the last playable position, including when
 * the guard just fell. The preview doesn't play the move for the player. */
export function recovery(r: Rehearsal) {
  let best: { striker: number; mark: number; score: number } | undefined;
  for (let striker = 0; striker < r.ours.length; ++striker) {
    for (let mark = 0; mark < r.rivals.length; ++mark) {
      const shot = preview(r, striker, mark);
      if (!shot || shot.lost || !shot.dmg.min) continue;
      const score = shot.dmg.min * 10 - shot.backMax * 100 - shot.arm.charge - Number(!!shot.guard);
      if (!best || score > best.score) best = { striker, mark, score };
    }
  }
  return best;
}
