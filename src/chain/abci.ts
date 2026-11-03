/* Reads pinned to one block height, over the node's Tendermint RPC (abci_query, protobuf). A spend
 * is planned from one snapshot, and a dropped tx is proven from the account as of a block past its
 * expiry, so these reads must all be at a named height. The LCD can do that too (an
 * x-cosmos-block-height header), but a browser can't send that header to the public node, whose
 * CORS allows Content-Type only; the RPC takes the height as a plain GET parameter.
 *
 * Every answer must carry the height asked for. Absence (a NotFound) is told apart from failure. */
import { Writer, readFields } from '../wallet/proto';
import { RPC_WS_URL } from './live';

const ENV = (import.meta as { env?: Record<string, string | undefined> }).env || {};
export const RPC_HTTP_URL = (ENV.VITE_RPC_URL || RPC_WS_URL.replace(/^ws/, 'http').replace(/\/websocket\/?$/, '')).replace(/\/$/, '');

export class AbciError extends Error {
  code: number; codespace: string;
  constructor(message: string, code: number, codespace = '') { super(message); this.code = code; this.codespace = codespace; }
  /** The query's answer is "there is none" (a gRPC NotFound), not a failure. */
  get notFound() { return this.code === 22 && /NotFound/.test(this.message); }
}

const td = new TextDecoder();
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function rpc<T>(path: string, timeoutMs = 20000): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(RPC_HTTP_URL + path, { signal: ctl.signal });
    const body = await res.json().catch(() => null) as { result?: T; error?: { message?: string; data?: string } } | null;
    if (!res.ok || !body || body.error || body.result == null) throw new AbciError(body?.error?.data || body?.error?.message || `The ledger's RPC answered ${res.status}`, -1);
    return body.result;
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new AbciError('The ledger took too long to answer', -1);
    throw e;
  } finally { clearTimeout(timer); }
}

/** The newest height every query can be answered at, from the same node the pinned reads go to:
 * one behind what /status reports, since the node names a block a moment before its state can be
 * read ("cannot query with height in the future"). */
export async function tip(): Promise<number> {
  const r = await rpc<{ sync_info: { latest_block_height: string } }>('/status');
  const h = Number(r.sync_info.latest_block_height);
  if (!Number.isSafeInteger(h) || h <= 1) throw new AbciError('The ledger gave no height', -1);
  return h - 1;
}

async function query(path: string, req: Uint8Array, height: number): Promise<Map<number, (bigint | Uint8Array)[]>> {
  const r = await rpc<{ response: { code: number; codespace?: string; log?: string; value?: string | null; height: string } }>(
    `/abci_query?path=${encodeURIComponent(JSON.stringify(path))}&data=0x${hex(req)}&height=${height}`);
  const a = r.response;
  if (a.code) throw new AbciError(a.log || `query refused (${a.code})`, a.code, a.codespace);
  if (Number(a.height) !== height) throw new AbciError(`asked for block ${height}, answered for ${a.height}`, -1);
  return readFields(a.value ? unb64(a.value) : new Uint8Array());
}

const str = (f: Map<number, (bigint | Uint8Array)[]>, no: number) => { const v = f.get(no)?.[0]; return v instanceof Uint8Array ? td.decode(v) : ''; };
const u64 = (f: Map<number, (bigint | Uint8Array)[]>, no: number) => { const v = f.get(no)?.[0]; return typeof v === 'bigint' ? v : 0n; };
const sub = (f: Map<number, (bigint | Uint8Array)[]>, no: number) => { const v = f.get(no)?.[0]; return readFields(v instanceof Uint8Array ? v : new Uint8Array()); };
const req = (...fields: string[]) => { const w = new Writer(); fields.forEach((s, i) => w.string(i + 1, s)); return w.finish(); };

/** A Coin's amount: exact digits, or an error. */
function amountOf(coin: Map<number, (bigint | Uint8Array)[]>, denom = 'ualpha'): bigint {
  const d = str(coin, 1), a = str(coin, 2);
  if (!d && !a) return 0n;
  if (d !== denom || !/^(0|[1-9]\d{0,77})$/.test(a)) throw new AbciError(`The ledger gave a strange amount (${a.slice(0, 40)} ${d})`, -1);
  return BigInt(a);
}
const absentAs = <T>(fallback: T) => (e: unknown): T => { if (e instanceof AbciError && e.notFound) return fallback; throw e; };

/** Reads of the chain's state as of block `height`. */
export function at(height: number) {
  return {
    height,
    /** An address's player, the permission bits it holds there, and its next registration nonce. */
    address: async (address: string) => {
      const f = await query('/structs.structs.Query/Address', req(address), height);
      return { address: str(f, 1), playerId: str(f, 2), permissions: u64(f, 3), proofNonce: u64(f, 4) };
    },
    vault: async (ownerId: string) => {
      const f = await query('/structs.structs.Query/Vault', req(ownerId), height);
      return { ownerId: str(f, 1), address: str(f, 2), provisioned: u64(f, 3) === 1n };
    },
    /** Alpha an address can move (vesting and locked coins left out), in ualpha. */
    spendable: async (address: string) => amountOf(sub(await query('/cosmos.bank.v1beta1.Query/SpendableBalanceByDenom', req(address, 'ualpha'), height), 1)),
    /** The stake `delegator` holds with `validator`, in ualpha (0 when there is none). */
    delegation: (delegator: string, validator: string) => query('/cosmos.staking.v1beta1.Query/Delegation', req(delegator, validator), height)
      .then((f) => amountOf(sub(sub(f, 1), 2))).catch(absentAs(0n)),
    /** How many cooldowns `delegator` already has running with `validator`. */
    unbondingEntries: (delegator: string, validator: string) => query('/cosmos.staking.v1beta1.Query/UnbondingDelegation', req(delegator, validator), height)
      .then((f) => sub(f, 1).get(3)?.length ?? 0).catch(absentAs(0)),
    stakingMaxEntries: async () => Number(u64(sub(await query('/cosmos.staking.v1beta1.Query/Params', new Uint8Array(), height), 1), 3)),
    /** A BaseAccount's number and sequence (null when the chain has no account there). */
    account: (address: string) => query('/cosmos.auth.v1beta1.Query/Account', req(address), height).then((f) => {
      const any = sub(f, 1);
      if (str(any, 1) !== '/cosmos.auth.v1beta1.BaseAccount') throw new AbciError(`Unsupported account type ${str(any, 1)}`, -1);
      const acct = sub(any, 2);
      return { address: str(acct, 1), accountNumber: u64(acct, 3), sequence: u64(acct, 4) };
    }).catch(absentAs(null)),
  };
}
export type Snapshot = ReturnType<typeof at>;
