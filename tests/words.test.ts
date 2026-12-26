/* Furrency's words: every beast and totem has its own name, refusals become short signs (never
 * sentences), the old world's words for a clan never show, and the small number formats hold. */
import { STRUCT_TYPES } from '../src/data/catalogue';
import { BEASTS, beastName, clanName, fmtSeconds, pace, speak, tag, reachOf, REALMS, worldLabel } from '../src/lore';
import { nameProblem } from '../src/game/names';
import { humanError } from '../src/wallet/tx';
import { ok, done } from './check';

const SIGN = /^[A-Z0-9 ·+\-−!?]+$/;
for (const t of STRUCT_TYPES) ok(BEASTS[t.id] && !/^KIN \d/.test(beastName(t.id)), `type ${t.id} has a fur name (${beastName(t.id)})`);
const names = STRUCT_TYPES.map((t) => beastName(t.id));
ok(new Set(names).size === names.length, 'no two kin share a name');
ok(beastName(1) === 'SUN LION', 'the king is the Sun Lion');

const refusals: [string, string][] = [
  ['account sequence mismatch, expected 12, got 11', 'RETRY'],
  ['insufficient funds: 0ualpha is smaller than 5ualpha', 'LOW ALPHA'],
  ['struct 5-1 is destroyed but must be online', 'FALLEN'],
  ['planet 2-7 is empty, nothing to mine', 'DEN EMPTY'],
  ['Failed to fetch', 'NET DOWN'],
  ['the request timed out', 'TOO SLOW'],
  ['Not enough alpha: 1 of 3 α', 'LOW ALPHA'],
  ['Only 2 α can be pulled from this sun', 'LOW ALPHA'],
  ['Only 1 α in the vault, and this paw may not gather the rest', 'NO RIGHT'],
  ['This paw holds no right to move that alpha', 'NO RIGHT'],
  ['This paw no longer speaks for that chief', 'NOT YOURS'],
  ['Expired before it landed — nothing moved', 'LAPSED'],
  ['The rite waited too long and lapsed unheard — nothing happened', 'LAPSED'],
  ['Not found, and nothing can prove it never ran — not re-sending', 'FATE UNKNOWN'],
  ['Proof signature verification failure', 'SIGN AGAIN'],
  ['Address validation failed for structs1abc: primary_address', 'FIRST PAW'],
  ['The chief’s own first paw can’t be let go', 'FIRST PAW'],
  ['Primary address (structs1abc) must keep full access; rotate the primary address before narrowing this one', 'FIRST PAW'],
  ['struct (5-1) is solved_today but must be next_window for activate', 'DONE TODAY'],
  ['struct (5-1) is stale but must be live for production', 'TOO LATE'],
  ['struct (5-1) is occupied but must be idle for activate', 'BUSY'],
  ['planet (2-1) cannot submit production proof while under_raid', 'UNDER PROWL'],
  ['player (1-2) cannot afford refine: requires ore', 'NO SHARD'],
  [humanError(1800, 'structs', 'work failure for input (ab) when trying to build on struct 5-1: not_open until height 99'), 'NOT YET'],
  [humanError(1800, 'structs', 'work failure for input (ab) when trying to raid on struct 9-1: proof_rejected'), 'HOWL WEAK'],
  ['Made for an earlier ledger — not signing it', 'OLD DEED'],
  ['something nobody has seen before', 'NOPE'],
];
for (const [err, want] of refusals) ok(tag(err) === want, `"${err}" → ${want}`);
for (const [err] of refusals) ok(SIGN.test(tag(err)) && tag(err).split(' ').length <= 3, `"${tag(err)}" is a short sign`);
ok(speak('DIG · DEN 2-7') === 'DIG · DEN 2-7', 'deed labels pass through');
ok(speak('Error: out of range for ambit') === 'NO REACH', 'raw errors become signs');

ok(clanName('0-9', 'Orbital Hydro Guild') === 'ORBITAL HYDRO CLAN', 'guild becomes clan');
ok(!/GUILD|COVEN|CORP/.test(clanName('0-3', 'Night Corp')), 'old words never show');
ok(clanName('0-9', 'Structs Guild') === 'KIN CLAN', 'published names follow the vocabulary');
ok(worldLabel('Structs and STRUCTS') === 'KIN and KIN', 'every appearance in a remote label is translated');
ok(worldLabel('Aster_Fang') === 'Aster_Fang' && worldLabel(undefined) === '', 'ordinary and missing names keep their display meaning');
ok(!/structs/i.test(speak('STRUCTS · OLD DEED')), 'a legacy deed cannot expose network branding in an alert');
ok(clanName('') === 'WILD', 'no clan is WILD');

ok(fmtSeconds(2) === '5S' && fmtSeconds(90) === '2M' && fmtSeconds(7200) === '2H', 'time words');
ok(pace(100) === 'QUICK' && pace(50000) === 'VERY SLOW', 'pace words');
ok(reachOf(0).length === 0 && REALMS.length === 4, 'zones');
// chief names: copies, staff look-alikes and slurs are refused; ordinary fur names pass
const taken = ['FANG2CLAW', 'MuseMane', 'Grizzle'];
for (const [n, want] of [
  ['fang2claw', 'NAME TAKEN'], ['FANG2_CL4W', 'NAME TAKEN'], ['musemane', 'NAME TAKEN'], ['MUSE-MANE', 'NAME TAKEN'],
  ['ADMIN', 'STAFF NAME'], ['FurrencySupport', 'STAFF NAME'], ['mod', 'STAFF NAME'], ['0fficial', 'STAFF NAME'],
  ['Shithead', 'NOT ALLOWED'], ['SH1THEAD', 'NOT ALLOWED'], ['f_u_c_k', 'NOT ALLOWED'],
  ['ab', '3+ LETTERS'], ['___', '3+ LETTERS'], ['Fox Tail', 'A-Z 0-9 _ - ONLY'], ['Füx', 'A-Z 0-9 _ - ONLY'],
  ['Peacock', ''], ['GrapeFox', ''], ['Spice', ''], ['Torpedo', ''], ['Analog', ''], ['Fukurou', ''], ['Modesty', ''], ['Scunthorpe', 'NOT ALLOWED'],
  ['6RIZZLE', 'NAME TAKEN'], ['MarrowTheBoneHoarder', ''], ['VexTail', ''], ['Dash_paw', ''],
  // round 4: the copies and staff names that still slipped through
  ['FANGZCLAW', 'NAME TAKEN'], ['FANG2CLAVV', 'NAME TAKEN'], ['FANG2CLAW', 'NAME TAKEN'], ['MOD_TEAM', 'STAFF NAME'], ['GAMEMASTER', 'STAFF NAME'], ['FVCK', 'NOT ALLOWED'], ['Pissed', 'NOT ALLOWED'],
] as [string, string][]) ok(nameProblem(n, taken) === want, `name "${n}" → ${want || 'ok'} (got ${nameProblem(n, taken) || 'ok'})`);

// The chain's numbers win over the bundled snapshot; the realm's names never change.
{
  const { refreshCatalogue, typeOf } = await import('../src/data/catalogue');
  const name1 = typeOf(1).type, charge2 = typeOf(2).buildCharge;
  globalThis.fetch = (async () => new Response(JSON.stringify({ StructType: [
    { id: '1', type: 'Command Ship', buildCharge: String(typeOf(1).buildCharge) },
    { id: '2', type: 'Starfighter', buildCharge: String(charge2 + 4), movable: 'false', buildDifficulty: '99999999999999999999' },
  ] }))) as typeof fetch;
  const changed = await refreshCatalogue('https://lcd.test');
  ok(typeOf(2).buildCharge === charge2 + 4 && typeOf(2).movable === false && changed.includes('2.buildCharge'), 'live struct-type numbers replace the bundled ones');
  ok(typeOf(1).type === name1 && !changed.some((c) => c.endsWith('.type')), 'a kin keeps its own name');
  ok(!changed.includes('2.buildDifficulty'), 'a number too big to hold exactly is left alone');
}
ok(tag('charging 1/2') === 'PULSE 1/2' && tag('behind another action') === 'QUEUED', 'waiting on pulse or a previous action is not a refusal');
ok(tag('previous action landing') === 'LAST MOVE LANDING' && tag('next bell') === 'NEXT BEAT' && tag('signing') === 'SIGNING', 'in-flight action labels');
done('words');
