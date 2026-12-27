import { lcd } from '../chain/lcd';
import { worldLabel } from '../lore';
import { roster } from '../net/roster';
import { empire } from './empire';

/** A watched rival can drop out of memory as soon as the player leaves
 * Prowl. Resolve only the selected rival or active attacker once per visit.
 * These public names are cosmetic. They never determine a live order. */
export function rivalNames(changed:()=>void) {
  const names=new Map<string,string>();
  function known(id:string) {
    for(const n of [empire.players.get(id)?.name,roster.get(id)?.name,names.get(id)]){
      if(n && n!==id)return worldLabel(n);
    }
    return '';
  }
  function resolve(id:string) {
    if(!/^1-[1-9]\d{0,17}$/.test(id) || names.has(id) || known(id))return;
    names.set(id,'');
    void lcd.player(id).then(({Player})=>{
      if(Player.id!==id || !Player.name)return;
      names.set(id,Player.name);
      changed();
    }).catch(()=>{}); // Chief number still works offline.
  }
  return {known,resolve};
}
