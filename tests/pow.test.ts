/* The howl against structsd v0.24.0's own numbers: the proof and score of its wire vectors, the timed
 * targets, opening heights and raid ranges of its tests, the 40-byte hasher against @noble/hashes at
 * every seam of the nonce, and the GPU kernel's layout by its CPU mirror. */
import { bumpNonce, digestHex, hashNonce, makeJob, nonceOf } from '../src/pow/sha';
import { ageForBits, b64Hex, bitsOf, creditOf, GATE_LIMIT, limitFor, OPENING_BITS, proofFor, raidRange, requiredBits, rigView, scoreOf, stepsShown, timedLimit, timedView } from '../src/pow/work';
import { decodeSlots, gpuNonce, halves, kernelRef, PER_ROW, shaderSource, zerosOf } from '../src/pow/gpu';
import { STRUCT_TYPES } from '../src/data/catalogue';
import { ok, done } from './check';

const MAX = (1n << 64n) - 1n;
const RAID = 'de356aaeba5a939d6c166370a32bd22d8fe14e87ad821f71e896947eb0f7e2c4';

// x/structs/types/timed_work_test.go and production_work_test.go, verbatim: [challenge, nonce, proof, work].
const WIRE: [string, bigint, string, bigint][] = [
  [RAID, 18446744073709551615n, '00036ceb6027a97bc2faa166675044372caa5634c0ce5b4df7664af84ae03e70', 16n],
  ['879ca5f58008ccc782e6622f45e9209601d09c65c20319b021a678460c77f005', 24258n, '0000b42cf43edec03a788ba0f7dab46f73d3a14b4107846174d05e8f12eff837', 65536n],
  ['9524bace7104fc9bf3f80c50b81f41e014837d98c958b8696fd8f353222614ad', 7933n, '0000d7da858bf518f33db1a8b2d464db65618514685baa1a44d806790aafd5f4', 65536n],
];
for (const [challenge, nonce, proof, work] of WIRE) {
  ok(proofFor(challenge, nonce) === proof && scoreOf(proof) <= limitFor(work), `the release's proof for nonce ${nonce}`);
  const job = makeJob(challenge, Number(nonce >> 32n), Number(nonce & 0xffffffffn)), out = new Int32Array(8);
  hashNonce(job, out);
  ok(digestHex(out) === proof && nonceOf(job) === nonce, '…and the hasher finds the same one');
}

// the hasher, across the roll of the low half into the high half
for (const start of [0n, 0x7ffffff8n, 0xfffffff8n, 0x1fffffffcn, (1n << 63n) - 4n]) {
  const job = makeJob(RAID, Number(start >> 32n), Number(start & 0xffffffffn)), out = new Int32Array(8);
  let good = true;
  for (let i = 0n; i < 16n; i++) {
    hashNonce(job, out);
    if (nonceOf(job) !== start + i || digestHex(out) !== proofFor(RAID, start + i)) good = false;
    bumpNonce(job);
  }
  ok(good, `hash and nonce agree with the reference from ${start}`);
}

ok(limitFor(600_000_000n) === 30744573456n && limitFor(0n) === 0n && limitFor(1n) === MAX, 'limits are exact, and no work accepts nothing');
ok(OPENING_BITS === 31 && GATE_LIMIT === MAX / (1n << 31n), 'the opening gate');
for (const [s, h, r] of [[0, 100, 25], [100, 99, 25], [1, 1, 25], [1, 2, 25], [1, 500, 1], [1, 500, 0]]) ok(timedLimit(s, h, r) === 0n, `nothing is taken from ${s} at ${h}, range ${r}`);
ok([93, 95, 97, 99, 101].every((age, i) => requiredBits(age, 160) === 31 - i && timedLimit(1, age + 1, 160) === limitFor(1n << BigInt(31 - i))), 'the king’s call: 31 bits at age 93, one less every two blocks');

/** FirstLegalHeight by walking the ages. */
const opensAt = (start: number, range: number) => { for (let a = 1; ; a++) if (requiredBits(a, range) <= OPENING_BITS) return start + a; };
ok(opensAt(6, 160) === 99 && opensAt(1, raidRange(212)) === 97 && opensAt(1, raidRange(225)) === 102, 'openings match the release (a king rebuilt, raids at 212 and 225)');
// every kin's call, against the plain definition of the curve on both sides of the gate and at the floor
let curve = true;
for (const t of STRUCT_TYPES) {
  const r = t.buildDifficulty, first = opensAt(0, r);
  for (const age of [first - 1, first, r - 1, r]) {
    const a = BigInt(age) ** 252n; let want = 256, p = BigInt(r);
    while (want > 4 && p <= a) { want--; p *= BigInt(r); }
    if (requiredBits(age, r) !== want) curve = false;
  }
  if (Math.abs(ageForBits(OPENING_BITS, r) - first) > 1) curve = false;
}
ok(curve, 'timed targets for every kin match the definition, and the wait shown for a gate is within a block');
ok(STRUCT_TYPES.find((t) => t.id === 1)!.buildDifficulty === 160, 'the king’s call takes range 160');
ok([[0, 0], [24, 0], [25, 25], [26, 25], [29, 28], [212, 165], [224, 174], [225, 175], [226, 176], [275, 225]].every(([shield, want]) => raidRange(shield) === want), 'raid ranges match the release');

// the GPU kernel's arithmetic, by its CPU mirror
{
  const job = makeJob(RAID, 0xfffffffe);
  let good = true;
  for (const [row, k] of [[0, 0], [1, 255], [70_000, 3], [2 ** 24 - 1, PER_ROW - 1]]) {
    const d = kernelRef(job, row, k), hash = proofFor(RAID, gpuNonce(job, row, k));
    if (digestHex(d) !== hash || zerosOf(d) !== bitsOf(scoreOf(hash))) good = false;
  }
  ok(good, 'each GPU try is the nonce it claims to be');
  const a = new Uint32Array(66); a[0] = 31; a[31] = 1235; a[4] = 9;
  ok(JSON.stringify(decodeSlots(a)) === '{"zeros":30,"index":1234}' && decodeSlots(new Uint32Array(66)) === null, 'readback slots decode');
  ok(JSON.stringify(halves(30744573456n)) === '[7,679802384]' && (7n << 32n) + 679802384n === 30744573456n, 'a bound splits exactly');
  ok(!/undefined|NaN/.test(shaderSource()), 'the shader is whole');
}

// the chain's JSON
const b64 = Buffer.from(RAID, 'hex').toString('base64');
ok(b64Hex(b64) === RAID, 'challenges arrive as base64');
const work = { category: 'build', objectId: '5-1', planetId: '', status: 'waiting', proofVersion: 1, challenge: b64, height: '100', startHeight: '90', firstLegalHeight: '183', workRange: '160' };
ok(timedView(work).challenge === RAID && timedView({ ...work, status: 'eligible' }).challenge === RAID, 'a waiting or open job can be howled at');
ok(['closed', 'queued', 'invalid'].every((status) => timedView({ ...work, status }).challenge === '') && timedView({ ...work, proofVersion: 2 }).challenge === '', 'a shut job, or a proof version we don’t know, can’t');
const window = { chainId: 'c', version: 1, height: '200', day: '20813', deadline: '1798329600', work: '600000000', limit: '30744573456' };
const rig = { playerId: '1-7', structId: '5-31', planetId: '2-9', kind: 1, required: 3, progress: 1, nextStep: 2, solvedToday: false, online: true, attempt: '4', job: { step: 2, startHeight: '190', challenge: b64, version: 1 }, activationBlocker: 'active', submissionBlocker: '', firstLegalHeight: '191' };
const v = rigView(window, rig);
ok(v.job?.challenge === RAID && v.job.limit === 30744573456n && v.job.firstLegal === 191 && v.deadline === 1798329600 && v.kind === 'mine', 'a mole’s day is read whole');
ok(rigView(window, { ...rig, submissionBlocker: 'under_raid' }).job !== null, 'prowlers overhead don’t stop the howl, only the sending');
ok(!rigView(window, { ...rig, solvedToday: true }).job && !rigView(window, { ...rig, online: false }).job && !rigView({ ...window, version: 2 }, rig).job && !rigView(window, { ...rig, submissionBlocker: 'invalid_challenge' }).job, 'done today, asleep, or not ours to prove: no job');
ok(stepsShown({ solvedToday: true, progress: 0, required: 3 }) === 3 && stepsShown({ solvedToday: false, progress: 0, required: 3 }) === 0 && stepsShown({ solvedToday: true, progress: 2, required: 3 }) === 2, 'a run paid today reads full until the day turns');
const credit = { type: 'EventProduction', data: { window: {}, production: { required: 3 }, creditedStep: 3, payout: true, action: 'credited' } };
ok(JSON.stringify(creditOf([{ type: 'EventGrid', data: {} }, credit])) === '{"step":3,"required":3,"paid":true}' && creditOf([{ type: 'EventProduction', data: { production: { ...credit.data, creditedStep: 1, payout: false } } }])?.paid === false, 'a credit is read from its event, wrapped or not');
ok(creditOf([{ type: 'EventProduction', data: { ...credit.data, action: 'activated', creditedStep: 0 } }]) === null && creditOf(undefined) === null, 'waking a mole is no credit, and no event is no answer');
done('pow');
