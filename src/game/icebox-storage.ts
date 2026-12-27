/** The ferry and first-Paw handoff need no rink, characters or simulation.
 * One slot per rink holds a throw sequence. Only the game awards stars. */
import type { Shot } from './curling';
import { homeKey } from './home';

type Player=string|null|undefined;
type Slots=Record<string,string>;
type Shelf={saved:Slots; pending:Slots; incoming?:Slots; blocked:boolean; verify?:Verify};
type Verify=(index:number,text:string)=>boolean;
const shelves=new Map<string,Shelf>();
const local=new Set<(prefix:string)=>void>();
const keyOf=(player:Player)=>'furrency.ice.v1.'+homeKey(player)+'.';
const any=(data:Slots)=>Object.keys(data).length>0;
const keys=['draft','0','1','2','3','4','5'];

/** Three digits per throw. No positions, scores, arbitrary text or IDs. */
export function iceShots(text:string):Shot[]|null {
  if (text.length>12 || text.length%3 || /\D/.test(text)) return null;
  const shots:Shot[]=[];
  for (let i=0;i<text.length;i+=3) {
    const n=Number(text.slice(i,i+3));
    if (n>=755) return null;
    shots.push({angle:Math.floor(n/5)-75,power:1+n%5});
  }
  return shots;
}

function shelf(key:string) {
  let state=shelves.get(key);
  if (!state) {
    state={saved:{},pending:{},blocked:false};
    shelves.set(key,state);
  }
  return state;
}

export function temporaryIce(player?:Player) {
  const state=shelf(keyOf(player));
  return state.blocked || !!state.incoming || any(state.pending);
}

export function iceSlots(player:Player,valid?:Verify):Slots {
  const key=keyOf(player), state=shelf(key);
  // A failed write can leave a real win competing with a damaged disk
  // entry during signup. Reuse the already loaded game's check then.
  if(valid) state.verify=valid;
  try {
    const disk:Slots={};
    for(const slot of keys) {
      const value=localStorage.getItem(key+slot);
      if(typeof value!=='string' || !value) continue;
      if(slot==='draft' ? /^[0-5][01]/.test(value) && value.length<=11 && iceShots(value.slice(2))
        : value.length>=6 && iceShots(value)) disk[slot]=value;
    }
    // Access might have been denied during signup. Never replace an
    // existing Paw's previously hidden progress with the guest's copy.
    if(any(disk)) delete state.incoming;
    state.saved=disk;
    state.blocked=false;
  } catch { state.blocked=true; }
  // Reconcile another tab's better clear with an edit made during a quota
  // error. Never let an invalid short sequence defeat a real longer win.
  const combined={...state.incoming,...state.saved};
  for(const [slot,text] of Object.entries(state.pending)) {
    const prior=combined[slot];
    if(slot!=='draft' && prior && prior.length<=text.length && state.verify?.(+slot,prior)) continue;
    combined[slot]=text;
  }
  return combined;
}

/** Called after reading this profile. An empty draft retires the last
 * unfinished game. Keep rejected writes and retry on the next local turn. */
export function storeIce(player:Player,changes:Slots) {
  const key=keyOf(player), state=shelf(key);
  Object.assign(state.pending,changes);
  if(!state.blocked) {
    if(state.incoming) {
      state.pending={...state.incoming,...state.pending};
      delete state.incoming;
    }
    for(const [slot,text] of Object.entries(state.pending)) {
      const prior=state.saved[slot];
      if(slot!=='draft' && prior && prior.length<=text.length && state.verify?.(+slot,prior)) {
        delete state.pending[slot];
        continue;
      }
      try {
        localStorage.setItem(key+slot,text);
        state.saved[slot]=text;
        delete state.pending[slot];
      } catch { /* Progress remains in this tab. */ }
    }
  }
  for(const f of [...local]) {
    try { f(key); } catch { /* A view cannot interrupt a handoff. */ }
  }
}

/** Structural probe for the ferry. The rink replays the draft before use. */
export const iceDraft=(player?:Player):boolean=>!!iceSlots(player).draft;

export function carryIce(player:string) {
  if(homeKey(player)==='guest') return;
  const guest=iceSlots(null);
  if(!any(guest) || any(iceSlots(player))) return;
  shelf(keyOf(player)).incoming=guest;
  storeIce(player,{});
}

export function watchIce(player:Player,callback:()=>void) {
  const key=keyOf(player);
  const update=(name:string)=>{ if(key===name) callback(); };
  const storage=(e:StorageEvent)=>{
    if(e.key!==null && !e.key.startsWith(key)) return;
    try { if(e.storageArea && e.storageArea!==localStorage) return; } catch { return; }
    callback();
  };
  local.add(update);
  if(typeof window!=='undefined') window.addEventListener('storage',storage);
  return ()=>{
    local.delete(update);
    if(typeof window!=='undefined') window.removeEventListener('storage',storage);
  };
}
