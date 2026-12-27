import { defaultChief, parts, readChief, readLocks, readLooks } from '../game/chief';
import { newHome, normalizeHome, readHome } from '../game/home';
import { errands } from '../game/invitations';
import { readFestival } from '../game/lantern';
import { savedCards } from '../game/postcards';
import { hasCup } from '../game/cup-storage';

// Compare normalized snapshots so a malformed save or an untouched default
// room does not count as play. Device-wide Arcade scores have no owner.
const freshRoom = JSON.stringify(normalizeHome(newHome()));
const guestKey = 'furrency.guest.v1';
let guestThisVisit = false;
export const guestSessionOnly = () => guestThisVisit;

/** Choosing guest play matters even before the first pet or decoration. */
export function rememberGuest(): boolean {
  try { localStorage.setItem(guestKey, 'nook'); guestThisVisit = false; return true; }
  catch { guestThisVisit = true; return false; }
}

function choseGuest() {
  try { return guestThisVisit || localStorage.getItem(guestKey) === 'nook'; }
  catch { return guestThisVisit; }
}

export function gateProgress(player?: string | null) {
  const chief = readChief(player), festival = readFestival(player);
  const dressed = parts.some(key => chief[key] !== defaultChief[key]);
  const { invited, lantern, stars } = festival;
  const returning = !!((!player && choseGuest()) || dressed || invited.length || lantern.color || lantern.mark || lantern.shape ||
    stars.some(Boolean) || hasCup(player) || readLocks(player).size || readLooks(player).length ||
    JSON.stringify(readHome(player)) !== freshRoom || savedCards(player).length);
  return {
    returning, name: dressed ? chief.name : null, lantern,
    count: invited.length, missing: errands.filter(e => !invited.includes(e.id)).map(e => e.guest),
  };
}
