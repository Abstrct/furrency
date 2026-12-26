/* Alpha since ledger v0.22.0. A chief's alpha lives in their vault: a module account derived from
 * the player id, which forging pays into and every feed, send and generator fill spends from. The
 * chief's own addresses (the paw that signs, the primary address) can still hold "retained" alpha:
 * what arrived there after the upgrade. Retained alpha is spent only by collecting the shortfall
 * into the vault inside the same transaction as the spend (MsgPlayerSend first, then the spend),
 * never on its own and never in the background. Stake infused before the upgrade stays where it
 * was infused, so a pull takes from the vault's position first, then from those.
 *
 * Every read for one spend is taken at one block height (chain/abci.ts), and every address is
 * checked to still be the chief's at that height before its alpha is counted. A read that fails
 * is "unknown", not zero. */
import { at, tip, type Snapshot } from '../chain/abci';
import type { Msg } from '../wallet/encode';
import type { PlayerState } from './empire';

/** Alpha the chief can spend: the vault's, plus what their own addresses hold (gathered with the spend). */
export const spendableAlpha = (p: Pick<PlayerState, 'alpha' | 'retained'>) => p.alpha + (p.retained ?? 0n);

/** Permission bits (x/structs/types/permissions.go). */
export const PERM = { tokenTransfer: 16n, tokenInfuse: 32n, tokenDefuse: 128n } as const;

const M = (name: string, value: Record<string, unknown>): Msg => ({ typeUrl: `/structs.structs.${name}`, value });
const ualpha = (amount: bigint) => ({ denom: 'ualpha', amount: amount.toString() });

type Chief = Pick<PlayerState, 'playerId' | 'address' | 'primaryAddress'>;
/** Who may spend for whom, at one height. */
interface Ground { snap: Snapshot; actor: Awaited<ReturnType<Snapshot['address']>>; vault: string; provisioned: boolean }

async function ground(p: Chief, need: bigint, height?: number): Promise<Ground> {
  const snap = at(height || await tip());
  const [actor, vault] = await Promise.all([snap.address(p.address), snap.vault(p.playerId)]);
  if (actor.address !== p.address || actor.playerId !== p.playerId) throw new Error('This paw no longer speaks for that chief');
  if (vault.ownerId !== p.playerId || !vault.address) throw new Error('The chief’s vault could not be read');
  if (need && !(actor.permissions & need)) throw new Error('This paw holds no right to move that alpha');
  return { snap, actor, vault: vault.address, provisioned: vault.provisioned };
}

/** The chief's own addresses besides the vault, in a fixed order, each confirmed to be theirs at that height. */
async function retainedAddresses(p: Chief, g: Ground): Promise<string[]> {
  const out: string[] = [];
  for (const a of [...new Set([p.address, p.primaryAddress].filter(Boolean))].sort()) {
    if (a === g.vault) continue;
    const owner = a === g.actor.address ? g.actor : await g.snap.address(a);
    if (owner.address === a && owner.playerId === p.playerId) out.push(a);
  }
  return out;
}

/** Alpha on the chief's own addresses (outside the vault): spendable, but only by gathering it into
 * the vault with the spend. Null when it could not be read: unknown, not none. */
export async function readRetained(p: Chief, height?: number): Promise<bigint | null> {
  try {
    const g = await ground(p, 0n, height);
    let retained = 0n;
    for (const a of await retainedAddresses(p, g)) retained += await g.snap.spendable(a);
    return retained;
  } catch { return null; }
}

/** MsgPlayerSends bringing just the shortfall of `need` into the vault from the chief's own
 * addresses, to go first in the same transaction as the spend. Throws when even all of it is short. */
async function collect(p: Chief, g: Ground, need: bigint): Promise<Msg[]> {
  const inVault = await g.snap.spendable(g.vault);
  if (inVault >= need) return [];
  // Gathering is a transfer, so it needs the paw's own transfer right even for a feed.
  if (!(g.actor.permissions & PERM.tokenTransfer)) throw new Error(`Only ${fmt(inVault)} α in the vault, and this paw may not gather the rest`);
  let short = need - inVault;
  const msgs: Msg[] = [];
  for (const a of await retainedAddresses(p, g)) {
    if (!short) break;
    const have = await g.snap.spendable(a);
    const take = have < short ? have : short;
    if (!take) continue;
    msgs.push(M('MsgPlayerSend', { from_address: a, to_address: g.vault, amount: [ualpha(take)] }));
    short -= take;
  }
  if (short) throw new Error(`Not enough alpha: ${fmt(need - short)} of ${fmt(need)} α`);
  return msgs;
}

const fmt = (u: bigint) => (Number(u) / 1e6).toLocaleString('en', { maximumFractionDigits: 6 });

/** Send alpha to another chief's vault (MsgVaultSend), or to a bare address (MsgPlayerSend from ours). */
export async function prepareSend(p: Chief, to: { playerId: string } | { address: string }, amount: bigint): Promise<Msg[]> {
  if (amount <= 0n) throw new Error('Send something');
  const g = await ground(p, PERM.tokenTransfer);
  let spend: Msg;
  if ('playerId' in to) {
    const r = await g.snap.vault(to.playerId);
    if (r.ownerId !== to.playerId || !r.address) throw new Error('That chief’s vault could not be read');
    spend = M('MsgVaultSend', { ownerId: p.playerId, recipientOwnerId: to.playerId, amount: [ualpha(amount)] });
  } else {
    // Alpha can reach a vault before the chain knows whose it is: naming the owner lets this first
    // withdrawal provision it (v0.24.0).
    spend = M('MsgPlayerSend', { from_address: g.vault, to_address: to.address, amount: [ualpha(amount)], ...(g.provisioned ? {} : { fromOwnerId: p.playerId }) });
  }
  return [...(await collect(p, g, amount)), spend];
}

/** Fuel a generator: burned from the vault, topped up first from the chief's own addresses. */
export async function prepareGeneratorInfuse(p: Chief, structId: string, amount: bigint): Promise<Msg[]> {
  if (amount <= 0n) throw new Error('Feed something');
  const g = await ground(p, PERM.tokenInfuse);
  return [...(await collect(p, g, amount)), M('MsgStructGeneratorInfuse', { structId, infuseAmount: `${amount}ualpha` })];
}

/** Feed a sun: stake from the vault (ownerId selects it), topped up first from the chief's own addresses. */
export async function prepareReactorInfuse(p: Chief, validator: string, amount: bigint): Promise<Msg[]> {
  if (amount <= 0n) throw new Error('Feed something');
  const g = await ground(p, PERM.tokenInfuse);
  return [...(await collect(p, g, amount)), M('MsgReactorInfuse', { validator_address: validator, amount: ualpha(amount), ownerId: p.playerId })];
}

/** Stake the chief holds with `validator`, position by position: the vault first, then their own
 * addresses in a fixed order. A position with every cooldown slot taken can't be pulled from. */
export async function reactorPositions(p: Chief, validator: string, g?: Ground): Promise<{ address: string; vault: boolean; stake: bigint }[]> {
  g ??= await ground(p, 0n);
  const maxEntries = await g.snap.stakingMaxEntries();
  const out: { address: string; vault: boolean; stake: bigint }[] = [];
  for (const [address, vault] of [[g.vault, true], ...(await retainedAddresses(p, g)).map((a) => [a, false])] as [string, boolean][]) {
    const stake = await g.snap.delegation(address, validator);
    if (stake && (await g.snap.unbondingEntries(address, validator)) < maxEntries) out.push({ address, vault, stake });
  }
  return out;
}

/** Pull from a sun: every leg in one transaction, the vault's position first. Share rounding can
 * make the cooldown a hair different from the amount asked. */
export async function prepareReactorDefuse(p: Chief, validator: string, amount: bigint): Promise<Msg[]> {
  if (amount <= 0n) throw new Error('Pull something');
  const g = await ground(p, PERM.tokenDefuse);
  let left = amount;
  const msgs: Msg[] = [];
  for (const pos of await reactorPositions(p, validator, g)) {
    if (!left) break;
    const take = pos.stake < left ? pos.stake : left;
    msgs.push(M('MsgReactorDefuse', { validator_address: validator, amount: ualpha(take), ...(pos.vault ? { ownerId: p.playerId } : { delegator_address: pos.address }) }));
    left -= take;
  }
  if (left) throw new Error(`Only ${fmt(amount - left)} α can be pulled from this sun`);
  return msgs;
}
