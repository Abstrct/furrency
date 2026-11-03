/* Reading a blow back from the chain (src/game/war.ts readBlow/tellBlow): every shot of a volley, in
 * order, with every counter, answer and burst it carried, even on the row that fells the mark, and
 * the attacker's own fall told last. */
import { readBlow, tellBlow } from '../src/game/war';
import { typeOf } from '../src/data/catalogue';
import { ok, done } from './check';

const event = { eventAttackDetail: {
  attackerStructId: '5-1', attackerStructTypeId: '3', attackerPlayerId: '1-1', weaponControl: 'guided',
  recoilDamageToAttacker: true, recoilDamage: '1', attackerHealthAfter: '0', attackerHealthMax: '4',
  eventAttackShotDetail: [
    // the first mark falls, and on that very row it still counters and bursts
    { targetStructId: '5-9', targetStructTypeId: '4', targetPlayerId: '1-2', damageDealt: '2', damage: '2', targetHealthAfter: '0', targetHealthMax: '2',
      targetDestroyed: true, eventAttackDefenderCounterDetail: [{ counterByStructId: '5-8', counterByStructTypeId: '6', counterDamage: '1' }],
      targetCountered: true, targetCounteredDamage: '1', postDestructionDamageToAttacker: true, postDestructionDamage: '2' },
    { targetStructId: '5-7', targetStructTypeId: '4', targetPlayerId: '1-2', damageDealt: '1', damage: '1', targetHealthAfter: '1', targetHealthMax: '2' },
  ] } };

const bw = readBlow(event, 'k', (id) => typeOf(id))!;
ok(bw.shots.length === 2 && bw.shots.map((s) => s.targetId).join() === '5-9,5-7', 'both marks of the volley, in order');
const first = bw.shots[0];
ok(first.targetFelled && first.counters.length === 1 && first.counters[0].dmg === 1 && first.back === 1 && first.rebound === 2, 'the felling row keeps its counter, answer and burst');
ok(bw.recoil === 1 && bw.attackerFelled, 'recoil and the attacker’s fall are read');

const told = tellBlow(bw, (id) => id).bits.map((b) => b.text);
const at = (re: RegExp) => told.findIndex((t) => re.test(t));
ok(at(/5-8 BACK −1/) >= 0 && at(/BURSTS −2/) >= 0 && at(/RECOIL −1/) >= 0, `every blow back is told (${told.join(' | ')})`);
ok(at(/^5-9 FALLS!/) < at(/^−1/), 'the first mark’s fall is told before the second shot');
ok(at(/^5-1 FALLS$/) === told.length - 1, 'the attacker falls last');
done('war');
