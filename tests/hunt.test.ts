/* Scouting stays read-only. A public node may return 1,000 rows even if the
 * request asks for 8,000. The next key, including its type prefix, is decisive. */
import { ok, done } from './check';
import { omenSight, scoutRival } from '../src/realm';
import { roster } from '../src/net/roster';
import { clan } from '../src/net/clan';

const calls: string[] = [];
let failure: 'none' | 'stalled' | 'missing' | 'down' = 'none';
let ore = 4;
const chiefs = ['1', '21', '3'].map((n) => ({ id: '1-' + n, name: 'Chief ' + n, planetId: '2-' + n }));
globalThis.fetch = async (url) => {
  const u = new URL(String(url));
  if (u.pathname.endsWith('/player')) return Response.json({ Player: chiefs });
  if (!u.pathname.endsWith('/grid')) throw new Error('Unexpected route ' + u.pathname);
  const cursor = atob(u.searchParams.get('pagination.key')!);
  calls.push(cursor);
  const row = (attributeId: string, value: number) => ({ attributeId, value: String(value) });
  const rows = (next: string, ...gridRecords: ReturnType<typeof row>[]) =>
    Response.json({ gridRecords, pagination: { next_key: btoa(next) } });
  if (cursor === '0-1-') return rows('0-1-21', row('0-1-1', 0));
  if (cursor === '0-1-21') {
    if (failure === 'stalled') return rows(cursor);
    if (failure === 'missing') return Response.json({});
    if (failure === 'down') return new Response(null, { status: 503 });
    return rows('0-2-2', row('0-1-21', ore), row('0-2-1', 999));
  }
  if (cursor === '11-1-') return rows('11-1-21', row('11-1-1', 18));
  if (cursor === '11-1-21') return rows('12-1-1', row('11-1-21', 20), row('11-2-1', 999));
  throw new Error('Cursor left the chief prefix');
};

failure = 'down';
await roster.load().then(() => ok(false, 'failed grid should be retried'), () => ok(true, 'failed grid can be retried'));
ok(roster.roster?.source === 'partial' && roster.roster.chiefs.length === chiefs.length, 'cold failure keeps names searchable without declaring an empty grid');

failure = 'none';
calls.length = 0;
const all = await roster.load(true);
ok(calls.length === 4 && calls.includes('11-1-21') && calls.includes('0-1-21'), 'both short pages followed their next key and stopped at the prefix boundary');
ok(all.source === 'chain' && roster.get('1-21')?.ore === 4 && roster.get('1-21')?.lastAction === 20, 'a late shard holder has its last move');
ok(roster.get('1-1')?.ore === 0 && roster.get('1-1')?.lastAction === 18, 'a den’s underground ore does not count as its chief’s stored shards');
ok(roster.get('1-3')?.ore === 0 && roster.get('1-3')?.lastAction === 0, 'missing records default to zero after a complete read');

ore = 7;
await roster.load();
ok(calls.length === 4, 'a fresh roster avoids another sweep');
await roster.load(true);
ok(roster.get('1-21')?.ore === 7, 'reconnecting bypasses both caches');
roster.observe('1-21', 2, 35);
roster.observe('1-21', 8, 28);
ok(roster.get('1-21')?.ore === 2 && roster.get('1-21')?.lastAction === 35, 'the newest close-up wins');
for (const issue of ['down', 'missing', 'stalled'] as const) {
  failure = issue;
  let refused = false;
  try { await roster.load(true); } catch { refused = true; }
  ok(refused && roster.get('1-21')?.ore === 2, issue + ' keeps the previous confirmed roster');
}
ok((await omenSight()).get('1-21')?.ore === 7, 'a failed scan never overwrites the complete grid');

failure = 'none';
// An indexer can return the names but fail one of its grid routes.
const read = clan.read;
clan.read = async (request) => {
  try {
    return await request({ all: async (path: string) => {
      if (path.includes('lastAction')) throw new Error('missing grid');
      return path.includes('player/list') ? [{ id: '1-21', planet_id: '2-21' }] : [{ object_id: '1-21', val: '99' }];
    } } as never);
  } catch { return null; }
};
try {
  const result = await roster.load(true);
  ok(result.source === 'chain' && roster.get('1-21')?.ore === 7, 'missing clan data falls back to the whole public snapshot');
} finally { clan.read = read; }

const own = { id: 'home', mine: true, ore: 999, nap: 0 };
const quiet = { id: 'quiet', mine: false, ore: 1, nap: 601 };
const rival = { id: 'rival', mine: false, ore: 4, nap: 1 };
const empty = { id: 'empty', mine: false, ore: 0, nap: 8000 };
const pool = [own, empty, quiet, rival];
ok(scoutRival(pool, null) === quiet, 'scouting favors a quiet rival with loot');
ok(scoutRival(pool, quiet.id) === rival, 'scout again skips the open report and prioritizes loot');
ok(scoutRival([own, empty], null) === empty && !scoutRival([own], null), 'a quiet chart remains explorable without targeting yourself');
done('hunt');
