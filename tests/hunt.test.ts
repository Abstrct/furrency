/* Scouting stays read-only. A public node may return 1,000 rows even if the
 * request asks for 8,000. The next key, including its type prefix, is decisive. */
import { ok, done } from './check';
import { omenSight, scoutRival } from '../src/realm';
import { roster } from '../src/net/roster';
import { clan } from '../src/net/clan';
import { typeOf } from '../src/data/catalogue';
import type { PlayerState } from '../src/game/empire';
import { denStatus, FullSkies, reportAge } from '../src/game/hunt-guide';
import { scoutPath } from '../src/game/scout-path';
import { betterPick, filterDen, filterOn, inspectDen, quietLoot, scoutPool, stillThere, toggleFilter, trailOrder } from '../src/screens/hunt-trail';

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
ok(toggleFilter('rich','nap')==='quiet' && toggleFilter('nap','rich')==='quiet' &&
  toggleFilter('quiet','nap')==='rich' && toggleFilter('quiet','rich')==='nap' &&
  toggleFilter('quiet','all')==='all' && toggleFilter('nap','nap')==='all' &&
  filterOn('quiet','rich') && filterOn('quiet','nap') && !filterOn('quiet','all'),
  'idle and shard can stack and one filter can be removed without clearing the other');
ok(pool.filter(d=>filterDen(d,'quiet')).map(d=>d.id).join()==='quiet' &&
  pool.filter(d=>filterDen(d,'nap')).map(d=>d.id).join()==='empty,quiet' &&
  pool.filter(d=>filterDen(d,'rich')).map(d=>d.id).join()==='quiet,rival' &&
  !filterDen({...own,nap:999},'quiet') && !filterDen({...quiet,nap:Infinity},'quiet'),
  'combined filter requires both actual shards and an idle estimate and excludes home');
ok(scoutRival(pool, null) === quiet, 'scouting favors a quiet rival with loot');
ok(scoutRival(pool, quiet.id) === rival, 'scout again skips the open report and prioritizes loot');
ok(scoutRival([own, empty], null) === empty && !scoutRival([own], null), 'a quiet chart remains explorable without targeting yourself');

const guide = scoutPath('shards');
ok(guide.shards && !guide.target && guide.link('hunt') === '#/hunt/shards', 'the guide opens a filter, never a target');
ok(guide.link('prowl') === '#/prowl' && guide.link('practice') === '#/practice' &&
  guide.link('hunt','1-20') === '#/hunt/1-20' && guide.link('hunt',null,false) === '#/hunt', 'only a bare Hunt carries the guide filter');
ok(!scoutPath().shards && !scoutPath('shards~1-1').target &&
  scoutPath('lantern~1-20').link('hunt') === '#/hunt/lantern~1-20', 'ordinary and village bookmarks stay independent');

const seen = new Set<string>();
let pick: typeof rival | undefined;
const chart = [...pool,...Array.from({length:49},(_,i)=>({...rival,id:'1-'+i}))];
for (let i=0; i<chart.length-1; i++) {
  pick = scoutRival(chart, pick?.id || null, seen);
  if (pick) seen.add(pick.id);
}
ok(seen.size===chart.length-1 && !seen.has(own.id) && pick===empty, 'Scout crosses page boundaries without repeating, favoring shards and excluding home');
ok(scoutRival(chart,empty.id,seen)===quiet, 'a complete pass starts again with the best remaining match');
ok(!scoutRival([own,quiet],quiet.id,seen), 'an exhausted filter does not silently widen the search');

const king = {id:'5-22',type:typeOf(1),built:true,online:true};
const foe = { playerId:'1-22',planetId:'2-22',fleetId:'9-22',readAt:100_000,
  planet:{Planet:{id:'2-22',owner:'1-22'}},fleet:{commandStruct:king.id},
  structs:new Map([[king.id,king]]) } as unknown as PlayerState;
const mine = { ...foe,playerId:'1-11',planetId:'2-11',fleet:null };
ok(denStatus(undefined,mine)==='unknown' && denStatus({...foe,fleet:null},null)==='unknown' &&
  denStatus({...foe,structs:new Map()},null)==='unknown' && denStatus({...foe,planet:null},null)==='unknown',
  'no scout report, missing king or incomplete fleet is never a free shot');
ok(denStatus(foe,mine)==='guarded', 'a missing report about my own pack does not erase a confirmed guard');
ok(denStatus({...foe,playerId:'1-77'},null)==='unknown' && denStatus({...foe,planetId:'2-77'},mine)==='unknown',
  'a mismatched owner or destination needs another look');
king.online=false;
ok(denStatus(foe,mine)==='open', 'a sleeping guard leaves a den open');
king.online=true;
foe.planet!.Planet.locationListCount='1';
const full = new FullSkies();
full.record(foe,mine);
ok(denStatus(foe,null)==='full' && full.has(foe.playerId,foe.planetId,159_999) &&
  !full.has(foe.playerId,foe.planetId,160_000) && !full.has(foe.playerId,'2-23',110_000),
  'a full sky stays out of the dice for one minute at most, without following a Chief to a new den');
const visitor = {...mine,fleet:{...foe.fleet!,status:'away',locationId:foe.planetId}};
full.record(foe,visitor);
ok(denStatus(foe,visitor)==='guarded' && !full.has(foe.playerId,foe.planetId,110_000),
  'the pack already there has a spot, and a fresh report clears the warning');
full.record(foe,mine);
ok(!full.expire(150_000) && full.expire(160_000) && !full.expire(180_000), 'an expired warning triggers a single chart refresh');
ok(reportAge(undefined,120_000)==='AGE UNKNOWN' && reportAge(123_000,120_000)==='AGE UNKNOWN' &&
  reportAge(100_000,101_000)==='JUST NOW' && reportAge(100_000,130_000)==='30s AGO' &&
  reportAge(100_000,220_000)==='2m AGO' && reportAge(100_000,3_700_000)==='1h AGO' &&
  reportAge(100_000,86_500_000)==='1d AGO', 'report ages distinguish a current read, old snapshot and missing time');

ok([...pool].sort(trailOrder).map(r => r.id).join() === 'quiet,rival,home,empty' &&
  !quietLoot({...quiet,nap:600}) && !quietLoot(empty), 'quiet shards are visible first without treating every nap as loot');
const richTrails = [
  { ...quiet, id:'one', nap:90_000 },
  { ...quiet, id:'fresh', nap:3, ore:100 },
  { ...quiet, id:'missing', nap:0, ore:500 },
  { ...quiet, id:'tie', nap:49_600, ore:3 },
  { ...quiet, id:'oldest', nap:50_000, ore:2 },
  { ...quiet, id:'later', nap:30_000, ore:40 },
];
const found = new Set<string>();
const options = () => scoutPool(richTrails,found).map(d=>d.id).sort().join();
ok(options()==='oldest,tie' && [...richTrails].sort(trailOrder)[0].id==='oldest',
  'a long quiet spell and 2+ shards win over a giant recent stash, an unknown date or a single shard, with variety for close ties');
for (const id of ['oldest','tie','later','one','fresh','missing']) {
  if(id!=='oldest') ok(options()===id,'the next unseen cohort is '+id);
  found.add(id);
}
ok(options()==='oldest,tie','the first-raid shortlist restarts after completing the search');

const now = 120_000;
function chief(n: number, hp = 6, ambit = 'land'): PlayerState {
  const lion = { ...king, id:'5-'+n, typeId:1, health:hp, defenders:[], ambit };
  return { playerId:'1-'+n, planetId:'2-'+n, fleetId:'9-'+n, ore:7, lastAction:40, readAt:100_000,
    planet:{ Planet:{ id:'2-'+n, owner:'1-'+n },planetAttributes:{planetaryShield:'25'} }, fleet:{ commandStruct:lion.id, status:'onStation' },
    structs:new Map([[lion.id, lion]]) } as unknown as PlayerState;
}
const me = chief(11), solo = chief(22);
const den = {id:solo.playerId, planetId:solo.planetId, fleetId:solo.fleetId, ore:7, lastAction:40};
const scout = (other = solo, from: PlayerState | null = me, row = den, idle = true) =>
  inspectDen(row, other, from, idle, now);
const one = scout();
ok(!scout({...solo,planet:{Planet:solo.planet!.Planet}}).pick,'a missing Ward read never earns a star');
ok(one.pick && one.title === 'LONE KING' && one.guards.length === 0, 'a first solo matchup with enough health to survive the counters earns a lead');
ok(scout(solo,chief(11,4)).riskyDuel && !scout(solo,chief(11,4)).pick && !scout(solo,chief(11,6,'air')).pick && !scout(solo,null).pick &&
  !scout(solo,{...me,readAt:1}).pick && !scout(solo,{...me,fleet:null}).pick, 'low health, no reach, guest and missing or old allies get no matchup promise');
const covered = chief(22);
const bodyguard = {...covered.structs.get('5-22')!, id:'5-44', typeId:2, type:typeOf(2)};
covered.structs.get('5-22')!.defenders = [bodyguard.id];
ok(!scout(covered).pick && scout(covered).stamp === 'PARTIAL' && scout(covered).title === 'UNKNOWN',
  'a missing guard read is not a lone king');
covered.structs.set(bodyguard.id,bodyguard);
ok(scout(covered).title==='1 GUARD' && !scout(covered).pick, 'a bodyguard in the way disqualifies the shot');
covered.structs.get('5-22')!.defenders = [];
const group = scout(covered);
ok(group.title==='NO GUARDS' && !group.pick && group.danger.includes('1 foe could hit your king during the snatch'),
  'a free fighter can hit the king during snatch even without guarding');
covered.structs.get('5-22')!.online = false;
covered.planet!.planetAttributes = {planetaryShield:'275'};
ok(scout(covered).state==='open' && scout(covered).title==='SNATCH RISK' && !scout(covered).pick && scout(covered).danger.includes('High Ward') && scout(covered).danger.includes('1 foe'),
  'an open den with a standing pack and high Ward is still a danger');
bodyguard.online = false;
ok(!scout(covered).pick && !scout(covered).danger.includes('foe'),'a high Ward alone suppresses the pick and sleeping fighters do not threaten');
covered.planet!.planetAttributes.planetaryShield = '25';
ok(scout(covered).pick && !scout(covered).danger,'an ordinary Ward with no awake attackers allows a pick');
bodyguard.online = true;
ok(!scout({...covered,fleet:{...covered.fleet!,status:'away',locationId:'2-33'}}).danger,
  'an absent pack cannot hit from a different den');
covered.fleet!.land = ['5-42'];
ok(scout(covered).stamp==='PARTIAL' && !scout(covered).pick,'a missing fleet member cannot become a favorable lead');
const sleeper = chief(23);
sleeper.structs.get('5-23')!.online = false;
const sleeping = scout(sleeper,me,{...den,id:'1-23',planetId:'2-23',fleetId:'9-23'});
ok(sleeping.title==='OPEN' && sleeping.pick && betterPick(one.pick,sleeping.pick)===sleeping.pick,
  'a fresh undefended den outranks a duel');
const invasion:PlayerState={...solo,fleet:{...solo.fleet!,status:'away',locationId:me.planetId}};
const defense=scout(invasion);
ok(!defense.pick && defense.title==='DEN ALERT' && defense.defending && !defense.raiding &&
  defense.threats.length===1 && !defense.danger.includes('snatch'),
  'a rival attacking my own den is a defense situation, never a first raid lead');
const unexpected=scout({...invasion,target:solo.planet});
ok(!unexpected.defending && !unexpected.pick && unexpected.stamp==='PARTIAL',
  'a contradictory target cannot start a defense or earn a star');
const out:PlayerState={...me,fleet:{...me.fleet!,status:'away',locationId:solo.planetId},target:solo.planet};
ok(scout(solo,out).raiding && !scout(invasion,out).defending &&
  !scout(solo,{...out,target:me.planet}).raiding,
  'match Prowl when the pack is away and do not call a defense when both packs are away');
ok(!scout({...solo,planet:null}).pick && !scout({...solo,readAt:60_000}).pick && !scout({...solo,readAt:now+1}).pick &&
  !scout({...solo,ore:0},me,{...den,ore:0}).pick && !scout({...solo,planet:{Planet:{...solo.planet!.Planet,locationListCount:'1'}}}).pick,
  'missing, expired, future, empty and full dens never get the star');
ok(scout(solo,me,{...den,lastAction:41}).stamp==='CHANGED' && scout(solo,me,{...den,ore:2}).stamp==='CHANGED',
  'a fresher map can contradict the report before the next look');
const lead = one.pick!;
ok(stillThere(lead,den,me,now) && !stillThere(lead,den,me,160_000) && !stillThere(lead,undefined,me,now) &&
  !stillThere(lead,{...den,ore:0},me,now) && !stillThere(lead,{...den,planetId:'2-43'},me,now) &&
  !stillThere(lead,{...den,lastAction:41},me,now) && !stillThere(lead,den,{...me,readAt:now},now),
  'a changed map or pack, a missing player, or one minute removes the return ticket');
done('hunt');
