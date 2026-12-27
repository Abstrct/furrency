/** Costumes stay backstage. Only the four choices are remembered, never a
 * Chief, an identity, or a claimed score. */
import { score, validCostume, type Costume } from './masquerade';
import { billSlots, writeBillSlots } from './playbill-storage';
export { billTemporary, welcomeBill } from './playbill-storage';

export type Playbill = { act:number; draft:Costume; best:(Costume|null)[] };

function unpack(raw: string): Costume | null {
  if (!raw) return null;
  const picks = raw.split('').map(Number);
  return validCostume(picks) ? picks : null;
}

export function readBill(player?: string | null): Playbill {
  const data = billSlots(player);
  const best = Array.from({length:6}, (_,act) => {
    for (let stars=3; stars>=0; stars--) {
      const picks = unpack(data[act+'.'+stars]);
      if (picks && score(act,picks)===stars) return picks;
    }
    return null;
  });
  const draft = data.draft ?? '00000';
  return { act:Number(draft[0]), draft:unpack(draft.slice(1)) ?? [0,0,0,0], best };
}

function record(act:number, draft:Costume, player:string | null | undefined, show:boolean): Playbill {
  const bill = readBill(player);
  if (!Number.isInteger(act) || act<0 || act>=bill.best.length || !validCostume(draft)) return bill;
  const updates: Record<string,string> = {};
  const text = draft.join('');
  if (show) {
    const stars = score(act,draft), previous = bill.best[act];
    if (!previous || score(act,previous)<stars) {
      updates[act+'.'+stars] = text;
      bill.best[act] = [...draft];
    }
  }
  updates.draft = act+text;
  writeBillSlots(player,updates);
  bill.act = act;
  bill.draft = [...draft];
  return bill;
}

export function rehearse(act:number, draft:Costume, player?:string | null): Playbill {
  return record(act,draft,player,false);
}

export function perform(act:number, draft:Costume, player?:string | null): Playbill {
  return record(act,draft,player,true);
}
