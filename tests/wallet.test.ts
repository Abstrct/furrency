/* The paw (wallet) against real signed testnet transactions (fixtures/signed-txs.json):
 *   1. re-encoding each tx's JSON body with our Msg encoder gives the exact on-chain body bytes;
 *   2. the SignDoc we build from those bytes verifies against the signer's real signature;
 *   3. addresses derive from public keys exactly as the chain derives them.
 * Plus the clan sign-up and sign-in messages, byte for byte. Nothing is broadcast. */
import { readFileSync } from 'node:fs';
import { txBody, signDoc, authInfo, signTx } from '../src/wallet/tx';
import { readFields, legacyDec } from '../src/wallet/proto';
import { deriveKey, verifyBytes, fromB64, toHex, isAddress, normaliseMnemonic, addressOf, phraseProblem, newMnemonic } from '../src/wallet/keys';
import { validateMsg } from '../src/wallet/encode';
import { buildLoginMessage } from '../src/guild/api';
import { registrationProof } from '../src/game/address';
import { sha256 } from '@noble/hashes/sha2.js';
import { secp256k1 } from '@noble/curves/secp256k1.js';
import { ok, done } from './check';

const eq = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const fx = JSON.parse(readFileSync(new URL('./fixtures/signed-txs.json', import.meta.url), 'utf8')) as {
  chainId: string; txs: { action: string; json: Any; raw: string; accountNumber: string }[];
};

for (const t of fx.txs) {
  const raw = readFields(fromB64(t.raw));
  const bodyBytes = raw.get(1)![0] as Uint8Array;
  const authBytes = raw.get(2)![0] as Uint8Array;
  const sig = raw.get(3)![0] as Uint8Array;
  const msgs = t.json.body.messages.map((m: Any) => { const { '@type': typeUrl, ...value } = m; return { typeUrl, value }; });
  const errs = msgs.flatMap(validateMsg);
  ok(!errs.length, `${t.action}: validates (${errs.join('; ')})`);
  const ours = txBody(msgs, t.json.body.memo, BigInt(t.json.body.timeout_height || 0));
  ok(eq(ours, bodyBytes), `${t.action}: body bytes match chain`);
  if (!eq(ours, bodyBytes)) { console.error('  ours  ', toHex(ours)); console.error('  chain ', toHex(bodyBytes)); }
  const pub = fromB64(t.json.auth_info.signer_infos[0].public_key.key);
  const fee = t.json.auth_info.fee;
  const ourAuth = authInfo(pub, BigInt(t.json.auth_info.signer_infos[0].sequence), { amount: fee.amount, gas: Number(fee.gas_limit) });
  ok(eq(ourAuth, authBytes), `${t.action}: auth info bytes match chain`);
  ok(verifyBytes(pub, signDoc(bodyBytes, authBytes, fx.chainId, BigInt(t.accountNumber)), sig), `${t.action}: signature verifies over our SignDoc`);
}

for (const t of fx.txs.slice(0, 4)) ok(addressOf(fromB64(t.json.auth_info.signer_infos[0].public_key.key)) === t.json.body.messages[0].creator, `${t.action}: pubkey → creator address`);
const k = deriveKey('special sign fit simple patrol salute grocery chicken wheat radar tonight ceiling');
ok(k.path === "m/44'/118'/0'/0/0" && k.pubKey.length === 33, 'derives a compressed key on the Cosmos path');
ok(isAddress(k.address) && k.address.startsWith('structs1'), 'address is a structs bech32');
ok(normaliseMnemonic('1. Special  2) sign\nfit') === 'special sign fit', 'normalises pasted phrases');

const tx = signTx(k, [{ typeUrl: '/structs.structs.MsgStructActivate', value: { creator: k.address, structId: '5-1' } }],
  { chainId: 'structstestnet-111', accountNumber: 7n, sequence: 3n }, { amount: [{ denom: 'ualpha', amount: '0' }], gas: 500000 });
const f = readFields(tx);
ok(verifyBytes(k.pubKey, signDoc(f.get(1)![0] as Uint8Array, f.get(2)![0] as Uint8Array, 'structstestnet-111', 7n), f.get(3)![0] as Uint8Array), 'own signature verifies');
ok(legacyDec('0.05') === '50000000000000000' && legacyDec('1') === '1000000000000000000', 'LegacyDec scaling');
// v0.22.0: every rite is signed to lapse, so one never found can be proven dropped.
const lapsing = readFields(txBody([{ typeUrl: '/structs.structs.MsgStructActivate', value: { creator: k.address, structId: '5-1' } }], '', 3413760n));
ok(lapsing.get(3)?.[0] === 3413760n, 'timeout height lands in TxBody field 3');
ok(!readFields(txBody([{ typeUrl: '/structs.structs.MsgStructActivate', value: { creator: k.address, structId: '5-1' } }])).has(3), 'no timeout height, no field');
const vs = { typeUrl: '/structs.structs.MsgVaultSend', value: { creator: k.address, ownerId: '1-5', recipientOwnerId: '1-6', amount: [{ denom: 'ualpha', amount: '18446744073709551616' }] } };
ok(!validateMsg(vs).length, 'a vault send of more than 2^64 ualpha encodes exactly (Coin amounts are not uint64)');
ok(validateMsg({ typeUrl: '/structs.structs.MsgStructBuildInitiate', value: { creator: k.address, playerId: '1-5', structTypeId: 2 ** 60, operatingAmbit: 'land', slot: 0 } }).some((e) => /precision/.test(e)), 'a uint64 that arrives as an unsafe Number is refused');

ok(buildLoginMessage('0-5', k.address, 1760000000) === `LOGIN_GUILD0-5ADDRESS${k.address}DATETIME1760000000`, 'clan sign-in message is exact');
// v0.22.0 address registration proof: these strings were printed by structsd 96cea3a's own
// types.AddressRegisterProofInput, then the signature is checked the way the chain checks it.
ok(registrationProof('structstestnet-111', '1-246', 'structs1np84qr4uvdndl5fsh0dcmy57r3u506kvqp0cwf', 0) === 'CHAINstructstestnet-111|REGISTERADDRESSPLAYER1-246ADDRESSstructs1np84qr4uvdndl5fsh0dcmy57r3u506kvqp0cwfNONCE0', 'registration proof matches the release (nonce 0)');
ok(registrationProof('structsdev-1', '1-2', 'structs1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqnrql8a', 18446744073709551615n) === 'CHAINstructsdev-1|REGISTERADDRESSPLAYER1-2ADDRESSstructs1qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqnrql8aNONCE18446744073709551615', 'registration proof matches the release (max nonce, exact)');
{
  const proof = registrationProof('structsdev-1', '1-2', k.address, 3);
  const d = sha256(new TextEncoder().encode(proof));
  const sig = secp256k1.sign(d, k.privKey, { prehash: false, lowS: true });
  ok(verifyBytes(k.pubKey, new TextEncoder().encode(proof), sig), 'a proof signature verifies over the raw proof bytes (VerifySignature hashes them)');
}
// recovery phrases: each failure names itself
const good = newMnemonic(12);
ok(phraseProblem(good) === '', 'a fresh phrase passes');
ok(phraseProblem(good.split(' ').slice(0, 11).join(' ')) === '11 WORDS · NEED 12 OR 24', 'word count');
ok(phraseProblem(good.replace(/^\S+/, 'furrency')) === 'WORD 1 ?', 'unknown word, by position');
ok(phraseProblem(Array(11).fill('abandon').join(' ') + ' about') === 'PUBLIC WORDS · NOT SAFE', 'public test phrase refused');
const w = good.split(' '); [w[0], w[1]] = [w[1], w[0]];
ok(['TYPO · CHECK ORDER', ''].includes(phraseProblem(w.join(' '))), 'swapped words fail the checksum (or by chance still pass)');
done('wallet');
