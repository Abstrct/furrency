/* What the deed queue (src/wallet/queue.ts) concludes about a tx the chain has no record of, since
 * every tx carries a timeout_height (v0.22.0 clients): pending until that height has passed; then
 * dropped only if the account's sequence never moved past it (a game move goes again, an alpha move
 * is the commander's to resend), and of unknown fate, never re-sent, if it did. The node's RPC is
 * an in-memory stub. */
import { prune, txq, type TxJob } from '../src/wallet/queue';
import { Writer } from '../src/wallet/proto';
import { ok, done } from './check';

const SIGNER = 'structs1signer';
let chain: { height: number; sequence: number | null; down?: boolean; tx?: Record<string, { code: number; height: number; events?: unknown[] } | null> };

globalThis.fetch = (async (input: string | URL | Request) => {
  const url = new URL(String(input));
  const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
  if (chain.down) throw new TypeError('Failed to fetch');
  const hit = /\/cosmos\/tx\/v1beta1\/txs\/(\w+)$/.exec(url.pathname);
  if (hit) {
    const t = chain.tx?.[hit[1]];
    return t ? json({ tx_response: { txhash: hit[1], height: String(t.height), code: t.code, raw_log: t.code ? 'failed to execute message; message index: 0: insufficient funds' : '', gas_used: '1', events: t.events || [] } })
      : new Response(JSON.stringify({ code: 5, message: `tx not found: ${hit[1]}` }), { status: 404 });
  }
  if (url.pathname.endsWith('/status')) return json({ result: { sync_info: { latest_block_height: String(chain.height + 1) } } });
  const height = url.searchParams.get('height');
  if (chain.sequence == null) return json({ result: { response: { code: 22, log: 'rpc error: code = NotFound desc = account not found', value: null, height } } });
  const acct = new Writer().string(1, SIGNER).uint(3, 7).uint(4, chain.sequence);
  const any = new Writer().string(1, '/cosmos.auth.v1beta1.BaseAccount').msg(2, acct);
  return json({ result: { response: { code: 0, value: Buffer.from(new Writer().msg(1, any).finish()).toString('base64'), height } } });
}) as typeof fetch;

const lost = (j: TxJob) => (txq as unknown as { lost(j: TxJob): Promise<void> }).lost(j);
function job(over: Partial<TxJob> = {}): TxJob {
  const now = Date.now();
  return {
    id: Math.random().toString(36).slice(2), account: 0, label: 'WAKE', source: 'you', lane: 'immediate',
    msgs: [{ typeUrl: '/structs.structs.MsgStructActivate', value: { creator: SIGNER, structId: '5-1' } }],
    status: 'pending', attempts: 1, maxAttempts: 4, createdAt: now, updatedAt: now, pendingSince: now,
    signer: SIGNER, hash: 'AB', signedSeq: '41', timeoutHeight: '1000', ...over,
  };
}
const feed = [{ typeUrl: '/structs.structs.MsgReactorInfuse', value: { creator: SIGNER, validator_address: 'v', amount: { denom: 'ualpha', amount: '1' }, ownerId: '1-5' } }];

let j = job();
chain = { height: 1000, sequence: 41 };
await lost(j);
ok(j.status === 'pending' && j.hash === 'AB', 'not found before its expiry: still pending (it may yet land)');

chain = { height: 1001, sequence: 41 };
await lost(j);
ok(j.status === 'queued' && !j.hash && !j.timeoutHeight && !j.signedSeq, 'expired with the sequence unmoved: provably never ran, so a game move goes again');

j = job({ msgs: feed });
await lost(j);
ok(j.status === 'failed' && /Expired before it landed/.test(j.error || ''), 'an alpha move proven dropped is never re-signed on its own');

j = job();
chain = { height: 1200, sequence: 42 };
await lost(j);
ok(j.status === 'failed' && /may have landed/.test(j.error || ''), 'expired but its sequence slot was used: fate unknown, never re-sent');

j = job({ attempts: 4 });
chain = { height: 1200, sequence: 41 };
await lost(j);
ok(j.status === 'failed', 'a game move out of attempts fails instead of going again');

j = job();
chain = { height: 1200, sequence: 40 };
await lost(j);
ok(j.status === 'pending', 'a node behind what we signed against proves nothing: wait');

j = job();
chain = { height: 1200, sequence: null };
await lost(j);
ok(j.status === 'pending', 'no account to read proves nothing: wait');

j = job();
chain = { height: 1200, sequence: 41, down: true };
await lost(j);
ok(j.status === 'pending', 'the node unreachable: still pending');

j = job({ timeoutHeight: undefined });
chain = { height: 1200, sequence: 41 };
await lost(j);
ok(j.status === 'pending', 'signed without an expiry, freshly pending: waits');
j = job({ timeoutHeight: undefined, pendingSince: Date.now() - 120_000 });
await lost(j);
ok(j.status === 'failed' && /nothing can prove/.test(j.error || ''), 'signed without an expiry and long lost: unknown, never re-sent');

/* Unknown fates: kept, looked up again with a widening gap, settled when found, never re-sent. */
const q = txq as unknown as { jobs: TxJob[]; recheckUnknown(): Promise<void>; load(): void; quarantined: number };
const { live } = await import('../src/chain/live');
const setHeight = (h: number) => { (live as unknown as { height: number }).height = h; };

j = job({ hash: 'U1' });
chain = { height: 1200, sequence: 42, tx: {} };
setHeight(1200);
await lost(j);
ok(j.status === 'failed' && j.unknown?.next === 1210 && j.unknown.every === 10, 'an unknown fate is set to be looked up again 10 blocks on');
q.jobs = [j];
setHeight(1205); await q.recheckUnknown();
ok(j.unknown?.next === 1210, 'not looked up before its gap has passed');
setHeight(1210); await q.recheckUnknown();
ok(j.unknown?.every === 20 && j.unknown.next === 1230, 'still not found: the gap doubles');
j.unknown = { next: 0, every: 400 }; setHeight(2000); await q.recheckUnknown();
ok(j.unknown?.every === 600, 'the gap stops at 600 blocks');
chain.tx = { U1: { code: 0, height: 1001 } };
j.unknown = { next: 0, every: 10 }; await q.recheckUnknown();
ok(j.status === 'success' && !j.unknown && j.height === 1001, 'found later: it settles as having landed');

for (const [msg, paid, code] of [['OreMinerComplete', false, 0], ['OreRefineryComplete', true, 0],
  ['OreMinerComplete', true, 1], ['Activate', false, 0]] as const) {
  const data = { action: 'credited', creditedStep: paid ? 3 : 2, payout: paid, production: { required: 3 }, window: { deadline: '1798329600' } };
  chain.tx = { U3: { height: 1002, code, events: [
    { type: 'message', attributes: [] },
    { type: 'structs.structs.EventProduction', attributes: [{ key: 'msg_index', value: '0' }, { key: 'production', value: JSON.stringify(data) }] },
  ] } };
  const late = job({ hash: 'U3', status: 'failed', unknown: { next: 2000, every: 600 },
    msgs: [{ typeUrl: '/structs.structs.MsgStruct' + msg, value: { creator: SIGNER, structId: '5-1' } }] });
  q.jobs = [late];
  await q.recheckUnknown();
  const events = code || msg === 'Activate' ? undefined : [{ type: 'EventProduction', data }];
  ok(late.status === (code ? 'failed' : 'success') && !late.unknown && late.height === 1002 &&
    late.attempts === 1 && JSON.stringify(late.events) === JSON.stringify(events), 'late ' + msg + ' code ' + code + ' keeps only successful work receipts');
}

for (const [msg,code] of [['PlanetRaidComplete',0],['FleetMove',0],['StructAttack',0],['PlanetRaidComplete',1]] as const) {
  const data = {fleetId:'9-12',planetId:'2-13',status:msg==='FleetMove'?5:msg==='StructAttack'?1:3};
  chain.tx = { U4: { height:1005,code,events:[
    { type:'structs.structs.EventRaid',attributes:[{ key:'eventRaidDetail', value:JSON.stringify(data) }] },
  ] } };
  const late = job({ hash:'U4',status:'failed',unknown:{next:2000,every:600},
    msgs:[{typeUrl:'/structs.structs.Msg'+msg,value:{creator:SIGNER,fleetId:'9-12'}}] });
  q.jobs=[late];
  await q.recheckUnknown();
  ok(!late.unknown && late.attempts===1 && late.height===1005 &&
    JSON.stringify(late.events)===JSON.stringify(code?undefined:[{type:'EventRaid',data}]),
    'late '+msg+' code '+code+' preserves a confirmed raid receipt without retrying');
}

const k = job({ hash: 'U2', status: 'failed', unknown: { next: 1e9, every: 600 }, updatedAt: 0 });
const doneJobs = Array.from({ length: 250 }, (_, i) => job({ id: 'd' + i, status: 'success' }));
const kept = prune([k, ...doneJobs]);
ok(kept.includes(k) && kept.length === 201, 'pruning old rites keeps every unknown fate');
q.jobs = [k, ...doneJobs];
txq.clearDone();
ok(q.jobs.length === 1 && q.jobs[0] === k, 'clearing done rites keeps every unknown fate');
txq.retry(k.id);
ok(k.status === 'failed', 'an unknown fate is never retried');

/* Across an upgrade: what was made for an earlier ledger and never sent is let go, unsigned. */
{
  const { wallet } = await import('../src/wallet/wallet');
  const { leader } = await import('../src/core/leader');
  Object.defineProperty(wallet, 'unlocked', { get: () => true, configurable: true });
  Object.defineProperty(leader, 'isLeader', { get: () => true, configurable: true });
  (wallet as unknown as { account: (i: number) => unknown }).account = () => ({ index: 0, address: SIGNER });
  const old = job({ status: 'queued', proto: 'v0.22.0', hash: undefined }), older = job({ status: 'waiting', hash: undefined }), sent = job({ status: 'pending', proto: 'v0.22.0' });
  q.jobs = [old, older, sent];
  await (txq as unknown as { step(): Promise<boolean> }).step();
  ok([old, older].every((x) => x.status === 'failed' && !x.hash && /earlier ledger/.test(x.error || '')), 'a deed queued under an earlier ledger is never signed under this one');
  ok(sent.status === 'pending', '…while one already sent is still watched');
}

/* Storage: an unreadable queue is set aside, never thrown away. */
const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, v: string) => { store.set(key, String(v)); }, removeItem: (key: string) => { store.delete(key); },
  key: (i: number) => [...store.keys()][i] ?? null, get length() { return store.size; },
};
const aside = () => [...store.keys()].filter((x) => x.startsWith('furrency.rites.quarantine.'));
store.set('furrency.rites.v1', '[{"id":"a","msgs":[]'); q.quarantined = 0;
q.load();
ok(aside().length === 1 && store.get(aside()[0]) === '[{"id":"a","msgs":[]' && q.jobs.length === 0 && q.quarantined === 1, 'an unreadable queue is copied aside unchanged');
q.load();
ok(aside().length === 1, 'reading it again (another tab) makes no second copy');
store.clear();
store.set('furrency.rites.v1', JSON.stringify([job({ id: 'good' }), { nonsense: true }]));
q.load();
ok(q.jobs.length === 1 && q.jobs[0].id === 'good' && aside().length === 1 && JSON.parse(store.get(aside()[0])!)[0].nonsense === true, 'a record without its identity is set aside, the rest kept');

done('queue');
