/** The first Paw can take a copy without loading the theatre or scoring engine.
 * Each earned tier gets a separate slot. A second tab finishing a weaker run
 * cannot replace a better one, even when the saves overlap. */
import { homeKey } from './home';

type Slots = Record<string, string>;
type Shelf = { saved: Slots; pending: Slots; incoming?: Slots; blocked: boolean };
const shelves = new Map<string,Shelf>();
const keyOf = (player?: string | null) => 'furrency.playbill.v1.' + homeKey(player) + '.';
const slots = ['draft', ...Array.from({length:6}, (_,act)=>[0,1,2,3].map(stars=>act+'.'+stars)).flat()];
const any = (s: Slots) => Object.keys(s).length > 0;

function shelf(key: string) {
  let state = shelves.get(key);
  if (!state) {
    state = { saved:{}, pending:{}, blocked:false };
    shelves.set(key,state);
  }
  return state;
}

export function billTemporary(player?: string | null) {
  const state = shelf(keyOf(player));
  return state.blocked || !!state.incoming || any(state.pending);
}

export function billSlots(player?: string | null): Slots {
  const key = keyOf(player), state = shelf(key);
  try {
    const saved: Slots = {};
    for (const id of slots) {
      const raw = localStorage.getItem(key+id);
      if (typeof raw==='string' && (id==='draft' ? /^[0-5][0-2]{4}$/ : /^[0-2]{4}$/).test(raw)) saved[id] = raw;
    }
    // If reads were denied during signup, an older profile might have been
    // invisible then. Its own progress takes precedence over a guest copy.
    if (any(saved)) delete state.incoming;
    state.saved = saved;
    state.blocked = false;
  } catch { state.blocked = true; }
  return { ...state.incoming, ...state.saved, ...state.pending };
}

/** Always called after reading this profile. Keep unsaved changes in this
 * tab only, and retry them together on the next legitimate choice. */
export function writeBillSlots(player: string | null | undefined, changes: Slots) {
  const key = keyOf(player), state = shelf(key);
  Object.assign(state.pending,changes);
  if (state.blocked) return;
  if (state.incoming) {
    state.pending = { ...state.incoming, ...state.pending };
    delete state.incoming;
  }
  for (const [id,text] of Object.entries(state.pending)) {
    try {
      localStorage.setItem(key+id,text);
      state.saved[id] = text;
      delete state.pending[id];
    } catch { /* A full disk may still accept an update to a different slot. */ }
  }
}

export function welcomeBill(player: string) {
  if (homeKey(player)==='guest') return;
  const guest = billSlots();
  if (!any(guest) || any(billSlots(player))) return;
  shelf(keyOf(player)).incoming = guest;
  writeBillSlots(player,{});
}
