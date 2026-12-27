import './retreat.css';
import { h, toast } from '../core/dom';
import { leader } from '../core/leader';
import { empire, type PlayerState } from '../game/empire';
import { raidOrders, raidWaitLabel } from '../game/raid-orders';
import { pow } from '../pow/pow';
import { txq } from '../wallet/queue';
import { wallet } from '../wallet/wallet';
import { kinIcon } from './portrait';

export function submittingClaim(p:PlayerState) {
  return [...pow.tasks.values()].some(t=>t.kind==='raid' && t.status==='submitting' &&
    t.playerId===p.playerId && t.objectId===p.fleetId);
}

let asking=false;
/** A retreat is an order, including on a guarded Den. Freeze primitive IDs
 * before asking (the Den uses a live proxy). Only the caller can send. */
export async function requestRetreat(p:PlayerState, current:()=>PlayerState|null|undefined,
  send:(fresh:PlayerState)=>void):Promise<void> {
  if (asking) return;
  const {playerId,fleetId,planetId,account}=p;
  const away=p.fleet?.locationId, king=p.fleet?.commandStruct, target=p.target?.Planet.owner;
  const path=location.hash;
  function check(fresh:PlayerState|null|undefined) {
    // Signs use a short, fixed, all-caps vocabulary. Never echo server text.
    const owner=fresh ?? empire.commander;
    if (owner?.playerId===playerId && owner.fleetId===fleetId) {
      const waiting=raidOrders(txq.jobs,owner).blocking;
      if (waiting) return 'ORDER · '+raidWaitLabel(waiting,{unlocked:wallet.unlocked,leader:leader.isLeader,paused:txq.paused});
      if (submittingClaim(owner)) return 'SNATCH SENDING · WAIT';
    }
    if (path!==location.hash || !playerId || !planetId || !fleetId || !away || away===planetId ||
        wallet.active?.playerId!==playerId || fresh?.playerId!==playerId || fresh.account!==account ||
        fresh.fleetId!==fleetId || fresh.planetId!==planetId || fresh.fleet?.status!=='away' ||
        fresh.fleet.locationId!==away || fresh.fleet.commandStruct!==king ||
        (target && fresh.target?.Planet.owner!==target) || !empire.commands(playerId))
      return 'RAID CHANGED · CHECK AGAIN';
    if (!wallet.unlocked) return 'PAW LOCKED';
    return '';
  }
  const reason=check(current());
  if (reason) { toast(reason,'warn',3500); return; }
  asking=true;
  const stay=h('button',{type:'button',class:'cbtn yellow','data-dismiss':'',autofocus:true},'STAY ON RAID');
  const go=h('button',{type:'button',class:'cbtn paper raid-confirm'},'RETREAT');
  const dlg=h('dialog',{class:'raid-retreat','aria-labelledby':'rt-title','aria-describedby':'rt-copy'},
    h('header',null,kinIcon(1,82,{crown:true,still:true,seedFrom:'retreat'}),
      h('h2',{id:'rt-title'},'CALL THE PACK HOME?')),
    h('div',{id:'rt-copy'},
      h('p',null,'Retreat ends this raid. Any shard you haven’t snatched stays behind.'),
      h('p',null,'Staying sends no order. Your Howl can keep working.')),
    h('footer',null,go,stay));
  document.body.append(dlg);
  const off:(()=>void)[]=[];
  const cancel=()=>dlg.close();
  try {
    let interrupted=false;
    const watch=()=>{
      if (interrupted || (!dlg.open && dlg.returnValue!=='retreat')) return;
      const why=check(current());
      if (why) {
        interrupted=true;
        cancel();
        // The current reason is visible on the raid or the Den. Collapse
        // repeated changes into one short sign instead of covering the HUD.
        if (location.hash===path && wallet.active?.playerId===playerId) toast('RETREAT CANCELLED','warn',2400);
      }
    };
    const result=new Promise<void>(done=>dlg.addEventListener('close',()=>done(),{once:true}));
    stay.onclick=cancel;
    go.onclick=()=>dlg.close('retreat');
    dlg.onkeydown=e=>e.stopPropagation();
    dlg.showModal();
    stay.focus({preventScroll:true});
    window.addEventListener('hashchange',cancel);
    off.push(wallet.onChange(watch),empire.onChange(watch),txq.onChange(watch),pow.onChange(watch));
    await result;
    off.splice(0).forEach(stop=>stop());
    if (interrupted || dlg.returnValue!=='retreat') return;
    const fresh=current(), why=check(fresh);
    if (why) { toast(why,'warn',3500); return; }
    if (fresh) send(fresh);
  } finally {
    window.removeEventListener('hashchange',cancel);
    off.forEach(stop=>stop());
    dlg.remove();
    asking=false;
  }
}
