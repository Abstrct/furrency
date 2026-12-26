/** Fictional single-player puzzles. The only game logic used here is the
 * read-only bestiary and battle forecast. Every turn returns a fresh board. */
import { typeOf, type Ambit } from '../data/catalogue';
import type { OwnedStruct, PlayerState } from './empire';
import { forecast, reach } from './war';

export const capers = [
  { title: 'Pie heist', guest: 6, guard: 0, par: 13,
    story: 'The king’s after the last slice of moonberry pie. Get there first!',
    ending: 'The slice was under his crown. The crown was very sticky.' },
  { title: 'Petal patrol', guest: 6, guard: 8, par: 19,
    story: 'The king stole spring. Boulder Boar is guarding the last daisy.',
    ending: 'Boar planted the daisy. By morning the entire moon was yellow.' },
  { title: 'Secret admirer', guest: 2, guard: 9, par: 23,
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

function fighter(id: string, typeId: number, ambit: Ambit): OwnedStruct {
  // Pin this rehearsal's stats if the catalogue refreshes while it's open.
  const type = { ...typeOf(typeId) };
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

export function stars(r: Rehearsal) {
  return phase(r) === 'won' ? 1 + Number(r.ours.every(u => u.health === u.type?.maxHealth)) +
    Number(r.pulse <= capers[r.chapter].par) : 0;
}
