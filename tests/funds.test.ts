/* Spending alpha since v0.22.0 (src/game/funds.ts), against an in-memory chain behind a stubbed
 * fetch: the vault pays first, only the shortfall is gathered from the chief's own addresses (in
 * the same tx, ahead of the spend), a pull takes the vault's stake first, and every read for one
 * spend is taken at the same block height (abci_query). Nothing touches a network. */
import { prepareGeneratorInfuse, prepareReactorDefuse, prepareReactorInfuse, prepareSend, readRetained } from '../src/game/funds';
import { Writer, readFields } from '../src/wallet/proto';
import { validateMsg } from '../src/wallet/encode';
import { ok, done } from './check';

const HEIGHT = 3_413_900;
const VAL = 'structsvaloper1ul8sd7nk573aw2gyzzwn2ahxqzrq0qg7f8g7t2';
const SIGNER = 'structs1signer', PRIMARY = 'structs1primary', VAULT = 'structs1vault', STRANGER = 'structs1stranger';

interface World {
  owner: Record<string, { playerId: string; permissions: string }>;
  spendable: Record<string, string>;
  stake: Record<string, string>;
  unbonding: Record<string, number>;
  fail?: RegExp;
  /** The vault has alpha but no owner on record yet. */
  unprovisioned?: boolean;
  /** The node answers for another block than the one asked for. */
  skew?: boolean;
}
let world: World;
const heights = new Set<string>();

// The node's RPC, in memory: /status and abci_query, answering in protobuf as the chain does.
const td = new TextDecoder();
const coin = (amount: string) => new Writer().string(1, 'ualpha').string(2, amount);
globalThis.fetch = (async (input: string | URL | Request) => {
  const url = new URL(String(input));
  const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
  if (url.pathname.endsWith('/status')) return json({ result: { sync_info: { latest_block_height: String(HEIGHT + 1) } } });   // snapshots are taken a block behind the tip
  const path = JSON.parse(url.searchParams.get('path') || '""') as string;
  const asked = url.searchParams.get('height') || '';
  heights.add(asked);
  const height = world.skew ? String(Number(asked) - 1) : asked;
  const req = readFields(Uint8Array.from((url.searchParams.get('data') || '0x').slice(2).match(/../g) || [], (b) => parseInt(b, 16)));
  const arg = (no: number) => td.decode(req.get(no)?.[0] as Uint8Array);
  const answer = (w: Writer | null, code = 0, log = '') => json({ result: { response: { code, log, codespace: code ? 'sdk' : '', value: w ? Buffer.from(w.finish()).toString('base64') : null, height } } });
  if (world.fail?.test(path)) return answer(null, 1, 'down');
  const notFound = () => answer(null, 22, 'rpc error: code = NotFound desc = not found: key not found');
  switch (path) {
    case '/structs.structs.Query/Address': { const o = world.owner[arg(1)]; return answer(new Writer().string(1, arg(1)).string(2, o?.playerId ?? '').uint(3, BigInt(o?.permissions ?? '0'))); }
    case '/structs.structs.Query/Vault': return answer(new Writer().string(1, arg(1)).string(2, arg(1) === '1-5' ? VAULT : `structs1vault${arg(1)}`).uint(3, world.unprovisioned ? 0 : 1));
    case '/cosmos.bank.v1beta1.Query/SpendableBalanceByDenom': return answer(new Writer().msg(1, coin(world.spendable[arg(1)] ?? '0'), true));
    case '/cosmos.staking.v1beta1.Query/Delegation': { const st = world.stake[arg(1)]; return st ? answer(new Writer().msg(1, new Writer().msg(2, coin(st)))) : notFound(); }
    case '/cosmos.staking.v1beta1.Query/UnbondingDelegation': {
      const n = world.unbonding[arg(1)] ?? 0;
      if (!n) return notFound();
      const u = new Writer().string(1, arg(1)).string(2, arg(2));
      for (let k = 0; k < n; k++) u.msg(3, new Writer().uint(1, k + 1), true);
      return answer(new Writer().msg(1, u));
    }
    case '/cosmos.staking.v1beta1.Query/Params': return answer(new Writer().msg(1, new Writer().uint(3, 7)));
  }
  return answer(null, 1, `no route ${path}`);
}) as typeof fetch;

const ALL = '33554431', NO_TRANSFER = String(33554431 - 16);
const fresh = (w: Partial<World> = {}): World => ({
  owner: { [SIGNER]: { playerId: '1-5', permissions: ALL }, [PRIMARY]: { playerId: '1-5', permissions: ALL } },
  spendable: {}, stake: {}, unbonding: {}, ...w,
});
const p = { playerId: '1-5', address: SIGNER, primaryAddress: PRIMARY, alpha: 0n, retained: null } as never;
const types = (msgs: { typeUrl: string }[]) => msgs.map((x) => x.typeUrl.split('.').pop()).join(' + ');
const throws = async (f: () => Promise<unknown>, re: RegExp) => { try { await f(); return false; } catch (e) { return re.test((e as Error).message); } };
const oneHeight = () => { const ok1 = heights.size === 1 && heights.has(String(HEIGHT)); heights.clear(); return ok1; };

// The migration guide's own example: 3 α wanted, 2 in the vault, 5 on a retained address → gather 1, spend 3.
world = fresh({ spendable: { [VAULT]: '2000000', [PRIMARY]: '5000000' } });
heights.clear();
let msgs = await prepareReactorInfuse(p, VAL, 3_000_000n);
ok(types(msgs) === 'MsgPlayerSend + MsgReactorInfuse', `feed gathers then spends (${types(msgs)})`);
ok(JSON.stringify(msgs[0].value) === JSON.stringify({ from_address: PRIMARY, to_address: VAULT, amount: [{ denom: 'ualpha', amount: '1000000' }] }), 'gathers only the 1 α shortfall, into the vault');
ok(JSON.stringify(msgs[1].value) === JSON.stringify({ validator_address: VAL, amount: { denom: 'ualpha', amount: '3000000' }, ownerId: '1-5' }), 'the feed selects the vault by ownerId, no delegator');
ok(oneHeight(), 'every read for the feed is pinned to one height');

world = fresh({ spendable: { [VAULT]: '9000000', [PRIMARY]: '5000000' } });
msgs = await prepareGeneratorInfuse(p, '5-9', 3_000_000n);
ok(types(msgs) === 'MsgStructGeneratorInfuse' && msgs[0].value.infuseAmount === '3000000ualpha', 'a vault that covers it gathers nothing');

// Several retained addresses: a fixed order, and no more than needed from each.
world = fresh({ spendable: { [VAULT]: '0', [PRIMARY]: '1000000', [SIGNER]: '1000000' } });
msgs = await prepareGeneratorInfuse(p, '5-9', 1_500_000n);
ok(types(msgs) === 'MsgPlayerSend + MsgPlayerSend + MsgStructGeneratorInfuse'
  && msgs[0].value.from_address === PRIMARY && (msgs[0].value.amount as { amount: string }[])[0].amount === '1000000'
  && msgs[1].value.from_address === SIGNER && (msgs[1].value.amount as { amount: string }[])[0].amount === '500000', 'gathers across addresses in address order, just the shortfall');

// An address no longer the chief's (re-registered elsewhere) is never counted.
world = fresh({ spendable: { [VAULT]: '0', [PRIMARY]: '9000000' }, owner: { [SIGNER]: { playerId: '1-5', permissions: ALL }, [PRIMARY]: { playerId: '1-77', permissions: ALL } } });
ok(await throws(() => prepareGeneratorInfuse(p, '5-9', 1_000_000n), /Not enough alpha/), 'alpha on an address now owned by another player is not ours');
ok((await readRetained(p)) === 0n, '…and is not shown as retained');

// Gathering is a transfer: a paw without the transfer bit may still spend what the vault holds.
world = fresh({ spendable: { [VAULT]: '1000000', [PRIMARY]: '9000000' }, owner: { [SIGNER]: { playerId: '1-5', permissions: NO_TRANSFER }, [PRIMARY]: { playerId: '1-5', permissions: ALL } } });
ok(types(await prepareReactorInfuse(p, VAL, 1_000_000n)) === 'MsgReactorInfuse', 'no transfer right: a feed the vault covers still goes');
ok(await throws(() => prepareReactorInfuse(p, VAL, 2_000_000n), /may not gather/), 'no transfer right: refuses to gather the rest');
ok(await throws(() => prepareSend(p, { playerId: '1-6' }, 1n), /no right/), 'no transfer right: no send at all');

world = fresh({ spendable: { [VAULT]: '5000000' }, owner: { [SIGNER]: { playerId: '1-9', permissions: ALL } } });
ok(await throws(() => prepareSend(p, { playerId: '1-6' }, 1n), /no longer speaks/), 'a paw that now belongs to another chief signs nothing');

// Sends: to a chief, vault to vault; to a bare address, from the vault.
world = fresh({ spendable: { [VAULT]: '5000000' } });
msgs = await prepareSend(p, { playerId: '1-6' }, 2_000_000n);
ok(types(msgs) === 'MsgVaultSend' && msgs[0].value.ownerId === '1-5' && msgs[0].value.recipientOwnerId === '1-6', 'send to a chief is a vault send');
msgs = await prepareSend(p, { address: STRANGER }, 2_000_000n);
ok(types(msgs) === 'MsgPlayerSend' && msgs[0].value.from_address === VAULT && msgs[0].value.to_address === STRANGER, 'send to an address leaves from the vault');

ok(!('fromOwnerId' in msgs[0].value), 'a vault the chain knows needs no naming');
world = fresh({ spendable: { [VAULT]: '5000000' }, unprovisioned: true });
msgs = await prepareSend(p, { address: STRANGER }, 2_000_000n);
ok(msgs[0].value.fromOwnerId === '1-5' && !validateMsg({ ...msgs[0], value: { ...msgs[0].value, creator: SIGNER } }).length, 'the first withdrawal from an unprovisioned vault names its owner');
ok(!('fromOwnerId' in (await prepareSend(p, { playerId: '1-6' }, 1n))[0].value), 'a vault send provisions on its own');

// Pulls: the vault's position first, then the chief's own addresses, all in one tx.
world = fresh({ stake: { [VAULT]: '1000000', [PRIMARY]: '5000000' } });
heights.clear();
msgs = await prepareReactorDefuse(p, VAL, 3_000_000n);
ok(types(msgs) === 'MsgReactorDefuse + MsgReactorDefuse', 'a pull spanning positions is one tx');
ok(msgs[0].value.ownerId === '1-5' && !msgs[0].value.delegator_address && (msgs[0].value.amount as { amount: string }).amount === '1000000', 'the vault leg goes first, by ownerId');
ok(msgs[1].value.delegator_address === PRIMARY && !msgs[1].value.ownerId && (msgs[1].value.amount as { amount: string }).amount === '2000000', 'then the retained leg, by its address, for the rest');
ok(oneHeight(), 'every read for the pull is pinned to one height');

world = fresh({ stake: { [VAULT]: '1000000', [PRIMARY]: '5000000' }, unbonding: { [PRIMARY]: 7 } });
ok(await throws(() => prepareReactorDefuse(p, VAL, 3_000_000n), /Only 1 α/), 'a position with every cooldown slot taken is skipped, and the pull refused whole');

world = fresh({ spendable: { [VAULT]: '5000000' }, skew: true });
ok(await throws(() => prepareSend(p, { playerId: '1-6' }, 1n), /asked for block/), 'an answer for another block than the one asked is refused');

world = fresh({ fail: /SpendableBalance/ });
ok((await readRetained(p)) === null, 'a failed read is unknown (null), never zero');

done('funds');
