/* Whether a clan's indexed snapshot may stand for this chain (src/net/clan.ts notOurs). A server on
 * the v0.24.0 contract is judged as the reference client judges a read (structs-webapp 33b1d619
 * validateReadSnapshot): each case's verdict below is what that function returned for the same meta.
 * A server older than the contract names none of it and is judged by its lag alone. */
import { readFileSync } from 'node:fs';
import { notOurs } from '../src/net/clan';
import { ok, done } from './check';

globalThis.fetch = (async () => new Response(JSON.stringify({ default_node_info: { network: 'structstestnet-111' } }))) as typeof fetch;
const TIP = 4944950;
const good = {
  chain_id: 'structstestnet-111', activation_height: '4796000', api_contract: 'structs-api-v024-1', cache_epoch: 'structs-api-v024-1:v0.24.0',
  protocol: 'v0.24.0', observed_protocol: 'v0.24.0', data_ready: true, transaction_ready: false,
  height: '4944940', indexed_height: '4944940', observed_tip: '4944945', inventory_authority: 'current-claims-v1', required_models: [] as string[],
};
const cases: [string, Record<string, unknown>, 'ok' | 'refused'][] = [
  ['this chain, this protocol, ready', {}, 'ok'],
  ['another chain', { chain_id: 'structsdev-1' }, 'refused'],
  ['indexed under the old ledger', { protocol: 'v0.22.0' }, 'refused'],
  ['still observing the old ledger', { observed_protocol: 'v0.22.0' }, 'refused'],
  ['another API contract', { api_contract: 'structs-api-v022-1' }, 'refused'],
  ['a cache epoch of the old ledger', { cache_epoch: 'structs-api-v024-1:v0.22.0' }, 'refused'],
  ['data not ready', { data_ready: false }, 'refused'],
  ['inventory not on current claims', { inventory_authority: 'legacy' }, 'refused'],
  ['no list of models', { required_models: undefined }, 'refused'],
  ['data height is not the indexed height', { height: '4944939' }, 'refused'],
  ['its tip behind its index', { observed_tip: '4944900' }, 'refused'],
  ['indexed past the tip we have seen', { height: '4944960', indexed_height: '4944960', observed_tip: '4944961' }, 'refused'],
  ['a height sent as a safe number', { height: 4944940 }, 'ok'],
  ['a height that is not a number', { height: '0x1', indexed_height: '0x1' }, 'refused'],
  ['readable while signing is not ready', { transaction_ready: false }, 'ok'],
];
for (const [name, patch, want] of cases) {
  const why = await notOurs({ ...good, ...patch } as never, TIP);
  ok((why ? 'refused' : 'ok') === want, `${name}: ${want}${why ? ` (${why})` : ''}`);
}
ok((await notOurs(undefined)) === '' && (await notOurs({ height: 5 })) === '', 'a server older than the contract is judged by lag alone');

// A real readiness row, read from a live v0.24.0 guild stack's database (the webapp's meta is that row).
const live = JSON.parse(readFileSync(new URL('./fixtures/live-readiness.json', import.meta.url), 'utf8')).meta;
ok((await notOurs(live, Number(live.indexed_height))) === '', 'a live v0.24.0 clan’s own readiness row is ours');
ok((await notOurs(live, Number(live.indexed_height) - 5)) !== '', '…and not while our own tip is behind it');
done('clan');
