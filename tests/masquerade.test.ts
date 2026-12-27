import assert from 'node:assert/strict';
import { acts, dress, hint, reactions, score, validCostume, type Costume } from '../src/game/masquerade';
import { asSpecies, choices, defaultChief, species, type ChiefLook } from '../src/game/chief';
import { KIN } from '../src/game/home';

const rows = [0,1,2,3] as const;
const start: Costume = [0,0,0,0];
const all: Costume[] = [];
for (const hat of [0,1,2]) for (const outfit of [0,1,2])
for (const color of [0,1,2]) for (const acting of [0,1,2]) {
  const c: Costume = [hat,outfit,color,acting];
  Object.freeze(c);
  assert(validCostume(c));
  all.push(c);
}
const distance = (a:Costume,b:Costume)=>rows.filter(i=>a[i]!==b[i]).length;
const solutions = [
  ['1211','1212'], ['2001','2002'], ['0121','1021'],
  ['1102','2121'], ['1011','2212'], ['1221','2112'],
];
const distributions = [
  [16,42,21,2], [22,48,9,2], [8,49,22,2],
  [20,43,16,2], [19,45,15,2], [29,35,15,2],
];

// Independently interpret the words the player sees. A mismatched label,
// unreachable option or test on an item outside the rack must fail.
function heard(wish:string, rack:string[], worn:string[]) {
  function has(piece:string) {
    assert(rack.includes(piece),'Unknown choice '+piece);
    return worn.includes(piece);
  }
  const count=/^Just ([12]) of (.+)$/.exec(wish);
  if(count) {
    const trio=count[2].split(', ');
    assert.equal(new Set(trio).size,3);
    return trio.filter(has).length===Number(count[1]);
  }
  return wish.split(' or ').map(clause=>clause.split(' + ').map(has).every(Boolean)).some(Boolean);
}
const dressedUp:ChiefLook = {
  ...asSpecies(defaultChief,'Kākāpō'),name:'Snowdrop',hat:'Witch',coat:'Plum',pattern:'Constellation',
  marking:'Matcha',eyes:'Soda',rightEye:'Violet',pupil:'Spark',tailDye:'Cherry',scene:'Sorbet',
  horns:'Antlers',ears:'Tall',tail:'None',wings:'Butterfly',
};
Object.freeze(dressedUp);
const cast=new Set<number>();
const before=JSON.stringify(acts);
assert.equal(acts.length,6);
assert.equal(new Set(acts.map(act=>act.title)).size,6);
const paths:number[]=[];
let tradeoffs=0;
for(const [i,act] of acts.entries()) {
  const {rack,title,story,win,miss}=act;
  assert(title.length<=15 && story.length<=66 && win.length<=56 && miss.length<=56);
  assert.equal(rack.length,4);
  assert.equal(new Set(rack.flat()).size,12);
  const options:readonly (readonly string[])[]=[choices.hat,choices.outfit,choices.dye,choices.mood];
  for(const row of rows) {
    assert.equal(rack[row].length,3);
    for(const item of rack[row]) assert(item.length<=10 && options[row].includes(item));
  }
  // Fluff hides the dye, so the fabric choice would be invisible.
  assert(!rack[1].includes('Fluff'));
  assert.equal(act.cast.length,3);
  assert.equal(new Set(act.cast.map(a=>a.pal)).size,3);
  for(const {pal,wish,yes,no} of act.cast) {
    cast.add(pal);
    assert(wish.length<=27 && yes.length<=30 && no.length<=30);
    assert(yes && no && yes!==no);
  }

  const totals=[0,0,0,0], masks=new Set<string>();
  const outfits=new Set<string>();
  const best:Costume[]=[];
  for(const c of all) {
    const worn=rows.map(row=>rack[row][c[row]]);
    const expected=act.cast.map(a=>heard(a.wish,rack.flat(),worn));
    assert.deepEqual(reactions(i,c),expected);
    masks.add(expected.map(Number).join(''));
    const n=score(i,c);
    assert.equal(n,expected.filter(Boolean).length);
    totals[n]++;
    if(n===3) best.push(c);

    const [hat,outfit,dye,mood]=worn;
    const look=dress(dressedUp,i,c);
    assert.notEqual(look,dressedUp);
    assert(choices.pose.includes(look.pose));
    assert.deepEqual(look,{...dressedUp,hat,outfit,dye,mood,pose:look.pose});
    outfits.add(JSON.stringify(look));
  }
  assert.equal(outfits.size,81);
  assert.equal(masks.size,8,'Every subset of the cast can cheer individually or together');
  assert.deepEqual(totals,distributions[i]);
  assert.deepEqual(best.map(c=>c.join('')),solutions[i]);
  assert.equal(score(i,start),i<2?0:1);
  paths.push(distance(best[0],best[1]));
  for(const row of rows) {
    // A real choice in every row can change the result without changing
    // any other piece of clothing.
    assert(all.some(c=>{
      const next:Costume=[...c];
      next[row]=(next[row]+1)%3;
      return score(i,c)!==score(i,next);
    }));
  }
  for(const name of species.keys()) {
    const base=asSpecies(dressedUp,name);
    const look=dress(base,i,best[0]);
    assert.equal(look.species,name);
    assert.deepEqual({...look,hat:base.hat,outfit:base.outfit,dye:base.dye,mood:base.mood,pose:base.pose},base);
  }

  // From every possible state the next nudge must be a literal button,
  // never loop and lead to three cheers within at most four changes.
  const remaining=(c:Costume)=>Math.min(...best.map(goal=>distance(c,goal)));
  for(const c of all) {
    const tip=hint(i,c);
    assert.equal(tip,hint(i,c));
    assert(tip.length<=50);
    if(score(i,c)===3) {assert.match(tip,/perfect/);continue;}
    const name=/^Try ([^.]+)\./.exec(tip)?.[1];
    assert(name);
    const row=rack.findIndex(options=>options.includes(name));
    assert(row>=0);
    const next:Costume=[...c];
    next[row]=rack[row].indexOf(name);
    assert.equal(distance(c,next),1);
    assert.equal(remaining(next),remaining(c)-1);
    const improving=best.flatMap(goal=>rows.map(k=>{
      const choice:Costume=[...c];
      choice[k]=goal[k];
      return choice;
    })).filter(choice=>remaining(choice)<remaining(c));
    assert.equal(score(i,next),Math.max(...improving.map(choice=>score(i,choice))));
    if(score(i,next)<score(i,c)) {
      tradeoffs++;
      assert.match(tip,/quiet/);
      assert.equal(score(i,c)-score(i,next),1);
    }
  }
}
assert.deepEqual(cast,new Set(KIN));
assert.deepEqual(paths,[1,1,2,3,3,4]);
assert(tradeoffs>0);
assert.equal(JSON.stringify(acts),before);
assert.match(hint(0,start),/^Try Crown\./);
assert.deepEqual(reactions(0,[1,0,0,0]),[true,false,false]);
assert.equal(score(0,[1,0,0,1]),2);
assert.deepEqual(reactions(1,[2,0,0,0]),[true,true,false]);

// A malformed local record must never count as a performance.
for(const bad of [null,undefined,false,0,'1211',{0:1,1:2,2:1,3:1,length:4},[],[0,0,0],[1,2,1,1,0],
  Array(4),[0,,0,1],Object.assign([1,2,1,1],{score:3}),['1',2,1,1],[1,1.1,0,0],[0,-1,0,0],
  [0,0,3,0],[null,1,2,0],[true,1,1,0],[0,0,0,NaN],[1,1,1,Infinity]]) {
  assert(!validCostume(bad));
  const c=bad as Costume;
  assert.equal(score(0,c),0);
  assert.deepEqual(reactions(0,c),[false,false,false]);
  assert.deepEqual(dress(dressedUp,0,c),dressedUp);
}
for(const invalid of [-1,6,0.5,NaN,Infinity,'1',null]) {
  const i=invalid as number;
  assert.equal(score(i,start),0);
  assert.deepEqual(dress(dressedUp,i,start),dressedUp);
  assert(!reactions(i,start).some(Boolean));
  assert(hint(i,start));
}
console.log('Masquerade: all 486 costumes, 15 cast members, 12 perfect answers, tradeoffs and every hint verified');
