import { strict as assert } from 'node:assert';
import { advance, begin, describe, type Move, type Trial } from '../src/game/rehearsal';

function perform(t: Trial, ...moves: Move[]) {
  return moves.reduce(advance, t);
}

const start = begin();
const early = advance(start,'badger');
assert.equal(early.page,'early');
assert.equal(describe(early).day,1);
assert.equal(describe(early).forges,0);
assert.equal(advance(early,'forge'),early);
assert.deepEqual(advance(early,'undo'),start);
assert.deepEqual(describe(advance(early,'mole')),describe(advance(start,'mole')));
assert.equal(advance(start,'dug'),start);
assert.equal(advance(start,'undo'),start);
assert.equal(advance(start,'constructor' as Move),start);

let t = start;
for (let day = 1; day <= 3; day++) {
  t = advance(t,day===1?'mole':'dig');
  const d = describe(t);
  assert.deepEqual([d.day,d.digs,d.forges,d.buried,d.exposed,d.alpha],[day,day,0,1,0,0]);
  assert.equal(advance(t,'forge'),t);
}
assert.match(describe(t).story,/payout/);
const outing = advance(t,'dug');
assert.deepEqual(describe(advance(start,'jump')),describe(outing));
assert.equal(describe(outing).exposed,1);
assert.equal(describe(outing).buried,0);
const stolen = advance(outing,'chase');
assert.equal(describe(stolen).exposed,0);
assert.equal(describe(stolen).lost,1);
assert.equal(describe(stolen).alpha,0);
assert.equal(advance(stolen,'badger'),stolen);
assert.deepEqual(advance(stolen,'undo'),outing);

t = advance(outing,'guard');
for (let day = 1; day <= 6; day++) {
  t = advance(t,day===1?'badger':'forge');
  const d = describe(t);
  assert.deepEqual([d.day,d.digs,d.forges,d.buried,d.exposed,d.alpha],[3+day,3,day,0,1,0]);
  if (day<6) assert.equal(advance(t,'paid'),t);
}
assert.match(describe(t).story,/payout/);
const end = advance(t,'paid');
assert.equal(describe(end).alpha,1);
assert.equal(describe(end).exposed,0);
assert.equal(advance(end,'paid'),end);
assert.deepEqual(advance(end,'undo'),t);
assert.deepEqual(advance(end,'jump'),outing);
const short = perform(start,'jump','guard','badger','finish','paid');
assert.deepEqual(describe(short),describe(end));
assert.deepEqual(perform(short,'undo','undo'),perform(start,'jump','guard','badger'));

// Walk the entire graph, including undoing a shortcut, repeat visits and
// retrying the failed outing. Every route has exactly one sample resource.
const actions: Move[] = ['mole','badger','dig','dug','guard','chase','forge','paid','jump','finish','undo','restart'];
const seen = new Set<string>();
const stack: Trial[] = [start];
while (stack.length) {
  const trial = stack.pop()!;
  const key = JSON.stringify(trial);
  if (seen.has(key)) continue;
  seen.add(key);
  assert(trial.past.length < 16);
  const d = describe(trial);
  assert.equal(d.buried+d.exposed+d.alpha+d.lost,1);
  assert.equal(d.alpha,Number(trial.page==='finale'));
  assert.equal(d.lost,Number(trial.page==='stolen'));
  assert(d.day>=1 && d.day<=9 && d.digs<=3 && d.forges<=6);
  if (d.forges) assert.equal(d.digs,3);
  for (const move of actions) {
    const next = advance(trial,move);
    if (next===trial) continue;
    if (move==='restart') assert.deepEqual(next,start);
    else if (next.past.length>trial.past.length) assert.deepEqual(advance(next,'undo'),trial);
    stack.push(next);
  }
  assert.equal(JSON.stringify(trial),key);
}
assert.deepEqual(start,begin());
console.log('Rehearsal:',seen.size,'histories · both wake orders, all nine days, separate payouts, loss, rewind and shortcuts passed');
