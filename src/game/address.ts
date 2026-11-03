/* Another paw for a chief: registering one of the soulstone's other keys as an address of an
 * existing player (MsgAddressRegister), changing its rights (MsgPermissionSetOnAddress), and letting
 * it go again (MsgAddressRevoke).
 *
 * Since ledger v0.22.0 the key being added consents by signing exactly
 *   CHAIN<chainId>|REGISTERADDRESSPLAYER<playerId>ADDRESS<address>NONCE<nonce>
 * (types.AddressRegisterProofInput), with the nonce read from the chain for that address
 * (/structs/address/{address} proofNonce). A registration burns the nonce and a revoke keeps it,
 * so an old proof can never be replayed after a revoke: every registration needs fresh consent.
 * Registering also sweeps the new address's spendable alpha and its stake into the chief, so it
 * is always the commander's own, deliberate act.
 *
 * Every read is taken at one block height (chain/abci.ts). Success is the chain showing the
 * association once the tx is in, never the broadcast. */
import { at, tip } from '../chain/abci';
import { chainId } from '../wallet/tx';
import { wallet } from '../wallet/wallet';
import type { Msg } from '../wallet/encode';

/** Permission bits (x/structs/types/permissions.go). */
export const PERMS = {
  play: 1n, admin: 2n, update: 4n, delete: 8n, tokenTransfer: 16n, tokenInfuse: 32n, tokenMigrate: 64n, tokenDefuse: 128n,
  hashBuild: 1n << 20n, hashMine: 1n << 21n, hashRefine: 1n << 22n, hashRaid: 1n << 23n,
  all: (1n << 25n) - 1n,
} as const;
/** A paw that plays and howls but can't move alpha, change rights or leave the clan. */
export const PLAY_ONLY = PERMS.play | PERMS.hashBuild | PERMS.hashMine | PERMS.hashRefine | PERMS.hashRaid;

/** The exact bytes the new key signs (types.AddressRegisterProofInput, v0.22.0). */
export const registrationProof = (chain: string, playerId: string, address: string, nonce: bigint | number) =>
  `CHAIN${chain}|REGISTERADDRESSPLAYER${playerId}ADDRESS${address}NONCE${BigInt(nonce)}`;

/** MsgAddressRegister adding soulstone key `newIndex` to the chief `signerIndex` speaks for, with
 * `permissions`, signed for the nonce the chain holds now. */
export async function prepareAddressRegister(signerIndex: number, newIndex: number, permissions: bigint): Promise<Msg> {
  const signer = wallet.account(signerIndex), fresh = wallet.account(newIndex);
  if (!signer?.playerId) throw new Error('That paw speaks for no chief');
  if (!fresh) throw new Error('No such key in this soulstone');
  if (!permissions) throw new Error('A paw with no rights can do nothing');
  const snap = at(await tip());
  const [actor, target] = await Promise.all([snap.address(signer.address), snap.address(fresh.address)]);
  if (actor.playerId !== signer.playerId) throw new Error('This paw no longer speaks for that chief');
  if (target.playerId) throw new Error(target.playerId === signer.playerId ? 'That paw is already this chief’s' : 'That paw belongs to another chief');
  // A key can only hand over rights it holds itself.
  if ((actor.permissions & permissions) !== permissions) throw new Error('This paw holds no right to grant all of that');
  const proof = registrationProof(await chainId(), signer.playerId, fresh.address, target.proofNonce);
  const sig = wallet.signMessage(newIndex, proof);
  return {
    typeUrl: '/structs.structs.MsgAddressRegister',
    value: { playerId: signer.playerId, address: fresh.address, proofPubKey: sig.pubkey, proofSignature: sig.signature, permissions: permissions.toString() },
  };
}

/** MsgAddressRevoke letting `address` go from the chief `signerIndex` speaks for. The primary address
 * can't be revoked, and revoking needs the delete right. */
export async function prepareAddressRevoke(signerIndex: number, address: string): Promise<Msg> {
  const signer = wallet.account(signerIndex);
  if (!signer?.playerId) throw new Error('That paw speaks for no chief');
  const snap = at(await tip());
  const [actor, target] = await Promise.all([snap.address(signer.address), snap.address(address)]);
  if (actor.playerId !== signer.playerId) throw new Error('This paw no longer speaks for that chief');
  if (target.playerId !== signer.playerId) throw new Error('That paw is not this chief’s');
  if (!(actor.permissions & PERMS.delete)) throw new Error('This paw holds no right to let a paw go');
  const primary = await fetchPrimary(signer.playerId);
  if (primary === address) throw new Error('The chief’s own first paw can’t be let go');
  return { typeUrl: '/structs.structs.MsgAddressRevoke', value: { address } };
}

/** MsgPermissionSetOnAddress changing a chief's paw's rights: `add` and `remove` change only those
 * bits; every other bit it holds now (even ones no control here shows) is kept. The message
 * overwrites, so the signing key must hold both what the paw has now and what it will have, and the
 * chief's primary address is never narrowed. */
export async function preparePermissionChange(signerIndex: number, address: string, add: bigint, remove: bigint): Promise<{ msg: Msg; from: bigint; to: bigint }> {
  const signer = wallet.account(signerIndex);
  if (!signer?.playerId) throw new Error('That paw speaks for no chief');
  const snap = at(await tip());
  const [actor, target] = await Promise.all([snap.address(signer.address), snap.address(address)]);
  if (actor.playerId !== signer.playerId) throw new Error('This paw no longer speaks for that chief');
  if (target.playerId !== signer.playerId) throw new Error('That paw is not this chief’s');
  const to = (target.permissions | add) & ~remove;
  if (to === target.permissions) throw new Error('Nothing to change');
  if ((actor.permissions & (target.permissions | to)) !== (target.permissions | to)) throw new Error('This paw holds no right to change all of that');
  if (address === await fetchPrimary(signer.playerId) && to !== PERMS.all) throw new Error('The chief’s own first paw keeps every right');
  return { msg: { typeUrl: '/structs.structs.MsgPermissionSetOnAddress', value: { address, permissions: to.toString() } }, from: target.permissions, to };
}

/** Whether the chain, at `height` or later, shows `address` as `playerId`'s (or as nobody's, for a revoke). */
export async function associationAt(address: string, height: number): Promise<{ height: number; playerId: string; permissions: bigint; proofNonce: bigint }> {
  const h = Math.max(height, await tip());
  const a = await at(h).address(address);
  return { height: h, playerId: a.playerId, permissions: a.permissions, proofNonce: a.proofNonce };
}

async function fetchPrimary(playerId: string): Promise<string> {
  const { lcd } = await import('../chain/lcd');
  return (await lcd.player(playerId)).Player.primaryAddress;
}
