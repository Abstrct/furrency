import assert from 'node:assert/strict';
import {
  COMET_R, STAR_R, MAX_THROWS, RINKS, START, hint, replay, shoot,
  type Flight, type Point, type Shot,
} from '../src/game/curling';

const shot = (angle: number, power: number): Shot => ({angle,power});
const centered = shot(0,3);
const routes: [Shot, Shot][] = [
  [centered,shot(24,2)],
  [centered,shot(48,5)],
  [shot(-5,5),shot(5,5)],
  [shot(-42,5),shot(41,5)],
  [shot(-3,5),shot(27,2)],
  [shot(-66,5),shot(66,5)],
];
// Literal pickup order on each side of the s1 handoff. A partner must
// inherit exactly the constellation the first skater left behind.
const pickups = ['0123/54','25/3401','3216/450','123/540','0125/34','07453/621'];
const mask = (lit: number[]) => lit.reduce((m,n) => m | (1 << n), 0);
const count = (m: number) => m.toString(2).replaceAll('0','').length;
const distance = (p: Point, q: Point) => Math.hypot(p.x-q.x,p.y-q.y);

assert.equal(MAX_THROWS,4);
assert.equal(RINKS.length,routes.length);
assert.equal(new Set(RINKS.map(r=>r.title)).size, RINKS.length);
assert.deepEqual(START,{x:300,y:538});

// A second scoring implementation only sees the public preview polyline.
// Project onto each displayed chord, without consulting the simulation's
// collisions, star tests or events. It must reproduce even the graze shots.
function fromPath(index: number, points: Point[]) {
  const hits: Flight['hits'] = [];
  let near: Flight['near'] = null;
  for (const [star, center] of RINKS[index].stars.entries()) {
    let best = Infinity, at = 0;
    for (let j=1; j<points.length; j++) {
      const a=points[j-1], b=points[j];
      const dx=b.x-a.x, dy=b.y-a.y;
      const t=((center.x-a.x)*dx + (center.y-a.y)*dy) / (dx*dx + dy*dy || 1);
      const u=Math.max(0,Math.min(t,1));
      const d2=(center.x-a.x-u*dx)**2 + (center.y-a.y-u*dy)**2;
      if (d2 < best) { best = d2; at = j; }
      if (best <= (COMET_R+STAR_R)**2) break;
    }
    const gap = Math.sqrt(best) - COMET_R - STAR_R;
    if (gap <= 0) hits.push({star,at});
    else if (gap <= 2*COMET_R && (!near || gap < near.gap)) near = {star,at,gap};
  }
  return { hits:hits.sort((a,b)=>a.at-b.at), near };
}

function checkFlight(index: number, f: Flight) {
  const {stars,bumpers} = RINKS[index];
  assert.deepEqual(f.points[0],START);
  assert.equal(f.duration,(f.points.length-1)*1000/120);
  assert(f.duration>0 && f.duration<3000);
  let slide = Infinity;
  for (let j=1; j<f.points.length; j++) {
    const p=f.points[j];
    let clearance = Math.min(p.x,p.y,600-p.x,600-p.y)-COMET_R;
    for (const b of bumpers) clearance = Math.min(clearance,distance(b,p)-b.r-COMET_R);
    assert(clearance >= -1e-8, 'a sample overlapped a rail or bumper');
    const d = distance(p,f.points[j-1]);
    assert(d > 0 && d < COMET_R, 'no stuck frame or teleport');
    if (f.banks.includes(j)) assert(clearance < COMET_R, 'bank event away from contact');
    else if (!f.banks.includes(j-1)) assert(d < slide, 'friction slows every unobstructed glide');
    slide = d;
  }
  assert(slide < .03, 'the last frame rolls to a stop');
  assert(f.banks.every((at,i)=>at>0 && at<f.points.length && (!i || at>f.banks[i-1])));
  assert(f.lit.length < stars.length, 'a teammate always gets a turn');
  const expected = fromPath(index,f.points);
  assert.deepEqual(f.hits,expected.hits);
  assert.deepEqual(f.lit,expected.hits.map(h=>h.star).sort((a,b)=>a-b));
  assert.equal(f.near?.star,expected.near?.star);
  if (f.near && expected.near) {
    assert(f.near.gap>0 && !f.lit.includes(f.near.star));
    // Swept bounces can be a fraction closer than the drawn chord.
    assert(Math.abs(f.near.gap-expected.near.gap)<.1 && Math.abs(f.near.at-expected.near.at)<=1);
  }
}

// Every legal state is a set of lit stars plus the number of throws left.
// Compare the advice for all reachable nonterminal states to a full search
// over the distinct effects of every angle at every power.
function checkHints(index: number, moves: Map<number,Shot>) {
  const all = 2**RINKS[index].stars.length-1;
  const masks = [...moves.keys()];
  let states = new Map<number,Shot[]>([[0,[]]]), checked = 0;
  for (let turn=0; turn<MAX_THROWS; turn++) {
    const next = new Map<number,Shot[]>();
    for (const [seen,history] of states) {
      const state = replay(index,history)!;
      assert(!state.ended && mask(state.lit)===seen);
      function rank(m: number) {
        const after = seen | m;
        if (after===all) return 100;
        const canFinish = turn < 3 && masks.some(k=>(after|k)===all);
        return (canFinish ? 20 : 0) + count(after)-count(seen);
      }
      const advice = hint(index,history);
      const played = shoot(index,advice,state.lit);
      assert.equal(rank(mask(played.lit)),Math.max(...masks.map(rank)), 'suboptimal hint on '+RINKS[index].title);
      assert(played.hits.length > 0);
      assert(played.hits.every(h=>!state.lit.includes(h.star)));
      if (played.near) assert(!played.lit.includes(played.near.star));
      checked++;
      for (const [m,move] of moves) {
        const after = seen | m;
        if (after!==all && !next.has(after)) next.set(after,[...history,move]);
      }
    }
    states = next;
  }
  return checked;
}

let angles = 0, hintStates = 0, narrow = 0, corners = 0, grazes = 0;
for (const [index, rink] of RINKS.entries()) {
  const {stars,bumpers} = rink;
  for (const s of stars) {
    assert(Math.min(s.x,s.y,600-s.x,600-s.y)>=45);
    assert(distance(s,START) > STAR_R+COMET_R);
    assert(stars.every(t=>s===t || distance(s,t)>2*STAR_R));
    assert(bumpers.every(b=>distance(b,s)>STAR_R+b.r));
  }
  for (const b of bumpers) {
    assert(Math.min(b.x,b.y,600-b.x,600-b.y)>b.r+2*COMET_R);
    assert(distance(b,START)>b.r+COMET_R);
    assert(bumpers.every(c=>c===b || distance(b,c)>b.r+c.r+2*COMET_R));
  }

  const moves = new Map<number,Shot>();
  let best = 0;
  for (let power=1; power<=5; power++) for (let angle=-75; angle<=75; angle++) {
    const input = shot(angle,power);
    const flight = shoot(index,input,[]);
    checkFlight(index,flight);
    for (const {star,at} of flight.hits) {
      // Both endpoints can miss the star on a valid sweep.
      if ([at-1,at].every(j=>distance(stars[star],flight.points[j])>STAR_R+COMET_R)) grazes++;
    }
    if (flight.near && flight.near.gap < 1) narrow++;
    if (flight.banks.some((at,i)=>i && at===flight.banks[i-1]+1)) corners++;
    moves.set(mask(flight.lit),input);
    best = Math.max(best,flight.lit.length);
    angles++;
  }
  const full = 2**stars.length-1;
  let perfect = 0;
  for (const a of moves.keys()) for (const b of moves.keys()) if ((a|b)===full) perfect++;
  assert(perfect>0);
  const opening = shoot(index,centered,[]);
  assert(opening.lit.length>0);
  if (index===0) assert(opening.lit.length>=2);
  else assert(best>opening.lit.length, 'a bank or angled chain beats a centered throw');
  const hintsChecked = checkHints(index,moves);
  hintStates += hintsChecked;

  // Hand-verified routes and independent scoring, in both turn orders.
  const [a,b] = routes[index];
  const game = replay(index,[a,b])!;
  assert(game.won && game.ended && game.rating===3);
  assert.equal(mask(game.lit),full);
  assert.equal(game.throws[0].hits.length+game.throws[1].hits.length,stars.length);
  assert.equal(game.throws.map(f=>f.hits.map(h=>h.star).join('')).join('/'),pickups[index]);
  assert.deepEqual(game.throws[0],shoot(index,a,[]));
  assert.deepEqual(game.throws[1],shoot(index,b,game.throws[0].lit));
  assert.equal(mask(game.throws.flatMap(f=>fromPath(index,f.points).hits.map(h=>h.star))),full);
  assert.deepEqual(replay(index,[a,b]),game);
  assert(replay(index,[b,a])?.won);
  assert.equal(replay(index,[a,b,centered]),null);
  const firstHint = hint(index,[]);
  assert(replay(index,[firstHint,hint(index,[firstHint])])?.won);
  const weaker = replay(index,[a,a,b])!;
  assert(weaker.won && weaker.rating===2 && weaker.throws[1].hits.length===0);
  assert.equal(replay(index,[a,a,a,b])?.rating,1);
  const lost = replay(index,[centered,centered,centered,centered])!;
  assert(lost.ended && !lost.won && lost.rating===0);
  const undone = replay(index,[a])!;
  assert(!undone.ended && !undone.won && undone.rating===0);
  assert.deepEqual(undone.lit,game.throws[0].lit);
  assert.equal(game.rating,3);
  console.log(rink.title+' · '+moves.size+' shot effects, '+hintsChecked+' reachable decisions checked');
}
assert.equal(angles,4530);
assert(narrow>0 && corners>0 && grazes>0);
const guided = shoot(0,shot(15,2),[]);
const line = Math.tan(15*Math.PI/180);
const end = guided.points.at(-1)!;
const curl = end.x - START.x - (START.y-end.y)*line;
assert(curl>0 && curl<8,'a light curl, with no magnetic steering');
assert(shoot(0,centered,[]).points.every(p=>p.x===START.x));

for (const bad of [-1,6,NaN,Infinity,2.5]) assert.equal(replay(bad,[centered]),null);
for (const bad of [
  [shot(-76,2)], [shot(76,2)], [shot(0,0)], [shot(0,6)], [shot(.3,4)], [shot(4,2.5)],
  [shot(Infinity,5)], [shot(NaN,3)], Array(2), [centered,null], [undefined], ['0,3'], [{angle:'0',power:3}],
  Array(5).fill(centered), null, {}, '03',
]) assert.equal(replay(0,bad as Shot[]),null);
assert.throws(()=>shoot(0,centered,[0,6]),RangeError);
assert.throws(()=>shoot(0,shot(-76,2),[]),RangeError);
assert.deepEqual(replay(0,[]),{throws:[],lit:[],won:false,ended:false,rating:0});
console.log('curling: '+angles+' trajectories, '+narrow+' sub-unit misses, '+corners+' quick banks, '+grazes+' between-sample pickups and '+hintStates+' hint states verified');
