import { ok, done } from './check';
import { kinLine, kinMemory, kinMood, recallDeeds, type KinCue } from '../src/game/personality';

const cues: KinCue[] = ['greet', 'pet', 'play', 'rest', 'win'];
for (const cue of cues) {
  const lines = Array.from({ length: 22 }, (_, i) => Array.from({ length: 6 }, (_, j) => kinLine(i + 1, cue, j)));
  ok(lines.every((choices) => new Set(choices).size >= 2 && choices.every((s) => s.length && s.length <= 55)),
    cue + ' fits a speech balloon and varies on repeat visits');
  ok(new Set(lines.map((a) => a[0])).size === 22, cue + ' has an individual voice for every kin');
}
ok(kinLine(2, 'play', -1.7) === kinLine(2, 'play', 1) && !!kinLine(999, 'greet', NaN), 'variant and unknown kin fallbacks');
ok(kinMood(1, 'greet') !== kinMood(1, 'pet') && kinMood(1, 'play') !== kinMood(1, 'rest'), 'moods respond to contact');
ok(kinLine(5, 'greet').includes('warrants') && kinLine(15, 'greet').includes('Union'), 'Ferret and Badger have very different legal interests');

const p = '1-999', memory = kinMemory({ pet: 8, play: 3 });
const unit = (id: string) => id === '5-8' ? memory : null;
const message = (type: string, value: Record<string, string>) => ({ typeUrl: '/test.MsgStruct' + type, value });
const guard = message('DefenseSet', { defenderStructId: '5-8', protectedStructId: '5-9' });
const job = { status: 'success', playerId: p, height: 120, msgs: [guard] };
for (const skip of [{ ...job, playerId: 'stranger' }, { ...job, status: 'pending' }, { ...job, status: 'failed' }, { ...job, height: 0 }]) {
  ok(!recallDeeds(skip, p, unit).length && !memory.deed, 'ignores ' + JSON.stringify([skip.playerId, skip.status, skip.height]));
}
ok(recallDeeds(job, p, unit)[0] === '5-8' && memory.deed === 'guard duty', 'only the defender remembers guarding');
ok(!recallDeeds(job, p, unit).length && !recallDeeds({ ...job, height: 90 }, p, unit).length, 'revisits and old receipts have no effect');
const attacks = [message('Attack', { operatingStructId: '5-9', targetStructId: '5-8' }), message('Attack', { operatingStructId: '5-8', targetStructId: '5-9' })];
ok(recallDeeds({ ...job, height: 122, msgs: attacks }, p, unit).length === 1 && memory.deed === 'our last pounce', 'credits a pounce without claiming victory');
const dig = message('OreMinerComplete', { structId: '5-8' });
recallDeeds({ ...job, height: 123, msgs: [dig] }, p, unit);
const restored = kinMemory(JSON.parse(JSON.stringify(memory)));
ok(restored.pet === 8 && restored.play === 3 && restored.height === 123 && restored.deed === 'our last dig', 'play and work coexist across visits without a payout claim');
const bogus = kinMemory({ pet: 2.2, play: -1, height: 1000, deed: 'made up' });
ok(!bogus.pet && !bogus.play && !bogus.height && !bogus.deed, 'malformed local memories are discarded');
done('personality');
