import assert from 'node:assert/strict';
import { shiftOf, resetTime, type ShiftTarget } from '../src/game/shift';
import { creditOf, rigView, type RigView } from '../src/pow/work';

const day = 86400;
const end = Date.UTC(2026, 11, 27) / 1000;
const now = end * 1000 - 1;
const mine: ShiftTarget = { kind:'mine', playerId:'1-7', planetId:'2-3', structId:'5-31' };
const forge: ShiftTarget = { ...mine, kind:'refine', structId:'5-32' };
function reading(patch: Partial<RigView> = {}): RigView {
  return { ...mine, height:101, deadline:end, required:3, progress:0, nextStep:1, solvedToday:false,
    online:false, activation:'', submission:'', attempt:'1', job:null, ...patch };
}
function credit(target = mine, step = 3, required = 3, deadline = end, height = 100) {
  const name = target.kind === 'mine' ? 'OreMinerComplete' : 'OreRefineryComplete';
  const production = { ...target, required, kind:target.kind === 'mine' ? 1 : 2 };
  const data = { action:'credited', creditedStep:step, production, payout:step === required,
    window:{ deadline:String(deadline), day:String(deadline / day - 1) } };
  return { playerId:target.playerId, signer:'test-key', height, status:'success' as const,
    msgs:[{typeUrl:'/structs.structs.MsgStruct'+name, value:{creator:'test-key',structId:target.structId}}],
    events:[{type:'EventProduction',data}] };
}
const final = reading({ solvedToday:true });
const paid = credit();
const view = shiftOf(mine, final, [paid], now);
const data = paid.events[0].data;
const event = (value: unknown) => ({ type:'EventProduction', data:value });
const withData = (value: unknown) => ({ ...paid, events:[event(value)] });
type Job = Parameters<typeof shiftOf>[2][number];

const raw = rigView({ chainId:'fixture',version:1,height:'100',day:String(end/day-1),deadline:String(end),work:'1',limit:'1' },
  { ...mine, kind:1, required:3, progress:1, nextStep:2, solvedToday:false, online:false, attempt:'2', job:null,
    activationBlocker:'',submissionBlocker:'',firstLegalHeight:'0' });
assert.equal(raw.playerId,mine.playerId);
assert.equal(shiftOf({...mine,playerId:'1-6'},raw,[],now).state,'stale');
assert.deepEqual(creditOf([event({...data,window:undefined})]),{step:3,required:3,paid:true});
for (const broken of [{payout:'false'}, {payout:1}, {creditedStep:2}, {creditedStep:3.5}, {production:{}}]) {
  assert.equal(creditOf([event({...data,...broken})]),null);
}

// Each day of a real window counts only credited work, even on a network with a different run length.
for (const [target,required] of [[mine,3],[forge,6],[mine,1],[forge,4],[mine,7]] as const) {
  for (let step=1; step<=required; step++) {
    const active = reading({...target, required, progress:step-1, nextStep:step, online:true,
      job:{ step, start:98, firstLegal:99, challenge:'test', limit:42n }});
    const before = shiftOf(target, active, [], now);
    assert.equal(before.state,'active');
    assert.equal(before.done,step-1);
    assert.equal(before.next,step);
    assert.equal(before.required,required);
    const landed = reading({...target, height:105, required, solvedToday:true, progress:step % required, nextStep:step % required+1});
    const unverified = shiftOf(target, landed, [], now, before);
    assert.equal(unverified.state,step === required ? 'complete' : 'credited');
    assert.equal(unverified.receipt,null);
    const after = shiftOf(target, landed, [credit(target,step,required,end,104)], now, unverified);
    assert.equal(after.state,step === required ? 'paid' : 'credited');
    assert.equal(after.done,step);
    assert.equal(after.next,null);
    assert.equal(after.receipt?.paid,step === required);
    assert(!after.restarted);
  }
}
assert.equal(shiftOf(mine,reading(),[],now).state,'ready');
assert.equal(shiftOf(mine,reading({activation:'under_raid'}),[],now).state,'blocked');
assert.equal(shiftOf(forge,reading({...forge,activation:'no_ore'}),[],now).state,'blocked');
assert.equal(shiftOf(mine,reading(),[],0).state,'offline');
assert.equal(shiftOf(mine,null,[],now).state,'missing');
assert.equal(shiftOf(mine,null,[paid],now).next,null);
assert.equal(shiftOf(mine,reading(),[],NaN).next,null);
assert.equal(view.state,'paid');
assert.deepEqual(view.receipt,{height:100,paid:true,step:3,required:3,deadline:end});
assert(!JSON.stringify(view).includes('test-key'));

// The queue is bounded. Keep today's confirmed payment for the same Kin across valid rereads
// and temporary failures, even if its receipt arrives a few blocks ahead of the work read.
const ahead = shiftOf(mine,reading({height:99,progress:2,nextStep:3}),[paid],now);
assert.equal(ahead.state,'paid');
const stillAhead = shiftOf(mine,reading({height:99,progress:2,nextStep:3}),[],now,ahead);
assert.equal(stillAhead.state,'paid');
const waiting = shiftOf(mine,null,[],now,stillAhead);
assert.equal(waiting.state,'missing');
assert.equal(shiftOf(mine,final,[],now,waiting).state,'paid');
assert.equal(shiftOf(mine,reading({...final,height:201}),[],now,view).state,'paid');
assert.equal(shiftOf(mine,final,[withData({production:data})],now).state,'paid');
assert.equal(shiftOf(mine,final,[withData({...data,window:{day:data.window.day}})],now).state,'paid');
assert.equal(shiftOf(mine,final,[withData({...data,window:{deadline:end}})],now).state,'paid');
for (const other of [{...mine,playerId:'1-8'}, {...mine,planetId:'2-4'}, {...mine,structId:'5-17'}, forge]) {
  const switched = shiftOf(other,{...final,...other},[paid],now,view);
  assert.equal(switched.state,'complete');
  assert.equal(switched.receipt,null);
}

// A success label, elapsed time, last-step numbers or malformed payloads cannot prove a payment.
const wrong: Job[] = [
  {...paid,status:'pending'}, {...paid,status:'failed'}, {...paid,unknown:{next:12,every:10}}, {...paid,height:0},
  {...paid,signer:'different'}, {...paid,playerId:'1-99'}, {...paid,msgs:[]}, {...paid,msgs:paid.msgs.concat(paid.msgs)},
  {...paid,events:undefined}, {...paid,events:[]}, {...paid,events:[...paid.events,...paid.events]},
  credit(forge), credit({...mine,structId:'5-12'}), credit(mine,3,3,end-day), credit(mine,3,3,end+day),
  ...[null, {}, {...data,creditedStep:0}, {...data,action:'activated'}, {...data,window:{}}, {...data,payout:'true'},
    {...data,payout:false}, {...data,payout:undefined}, {...data,creditedStep:2}, {...data,production:{}},
    {...data,window:{...data.window,day:'1'}}, {...data,production:{...data.production,playerId:'1-9'}},
    {...data,playerId:'1-9'}, {...data,structId:'5-9'}, {...data,planetId:'2-6'}, {...data,kind:2},
    {...data,production:{...data.production,planetId:'2-9'}}, {...data,production:{...data.production,kind:2}},
    {...data,production:{...data.production,structId:'5-9'}}].map(withData),
];
for (const record of wrong) assert.equal(shiftOf(mine,final,[record],now).state,'complete');
for (const pair of [[paid,credit(mine,2)],[credit(mine,2),paid]]) {
  assert.equal(shiftOf(mine,final,pair,now).state,'stale');
}
assert.equal(shiftOf(mine,reading(),[paid],now).state,'stale');
for (const bad of [{height:0},{height:NaN},{deadline:end+day},{deadline:end-day},{deadline:Infinity},
  {structId:'5-99'},{planetId:'2-8'},{required:0},{required:1.5},{progress:-1},{progress:2,nextStep:2},
  {progress:3,nextStep:4},{progress:4,solvedToday:true},{online:true,job:{step:2,start:99,firstLegal:100,challenge:'x',limit:1n}}]) {
  const stale = shiftOf(mine,reading(bad),[],now);
  assert.equal(stale.state,'stale');
  assert.equal(stale.next,null);
}
const current = shiftOf(mine,reading({progress:2,nextStep:3}),[],now);
for (const late of [reading({height:99,progress:1,nextStep:2}),reading({height:102})]) {
  const rejected = shiftOf(mine,late,[],now,current);
  assert.equal(rejected.state,'stale');
  assert.equal(rejected.next,null);
  assert.equal(rejected.done,2);
}
assert.equal(shiftOf(mine,reading({height:100,solvedToday:true}),[paid],now,view).state,'stale');
const stepped = shiftOf(mine,reading({progress:1,solvedToday:true}),[],now);
const absent = shiftOf(mine,null,[],now,stepped);
assert.equal(shiftOf(mine,reading({progress:1,nextStep:2,height:102}),[],now,absent).state,'stale');
assert.equal(shiftOf(mine,reading({height:99}),[paid],now).state,'stale');

// Exactly at midnight, yesterday's wake and receipt both expire. A new reading is required.
const midnight = end * 1000;
const old = shiftOf(mine,final,[paid],midnight,view);
assert.equal(old.state,'stale');
assert.equal(old.receipt,null);
assert.equal(old.next,null);
const tomorrow = reading({deadline:end+day,height:102});
const fresh = shiftOf(mine,tomorrow,[paid],midnight,old);
assert.equal(fresh.state,'ready');
assert.equal(fresh.next,1);
assert.equal(fresh.done,0);
assert.equal(fresh.restarted,false);
assert.equal(shiftOf(mine,tomorrow,[],now).state,'stale');
assert.equal(shiftOf(mine,tomorrow,[],midnight,current).restarted,true);
assert.equal(shiftOf(mine,tomorrow,[paid],midnight,current).restarted,false);
const missed = credit(mine,2,3,end-2*day,55);
const restart = shiftOf(mine,reading(),[missed],now);
assert.equal(restart.restarted,true);
assert.equal(shiftOf(mine,reading(),[],now,restart).restarted,true);
assert.equal(shiftOf(mine,reading(),[],now).restarted,false);
for (const order of [[missed,paid],[paid,missed]]) {
  const state = shiftOf(mine,final,order,now);
  assert.equal(state.state,'paid');
  assert.equal(state.restarted,false);
}
assert.equal(shiftOf(mine,reading(),[credit(mine,3,3,end-2*day,55)],now).restarted,false);
assert.equal(shiftOf(mine,reading(),[missed,credit(mine,3,3,end-day,90)],now).restarted,false);
assert.equal(resetTime(end,'America/New_York'),'Dec 26, 7:00 PM · 00:00 UTC');
assert.equal(resetTime(end,'Asia/Kathmandu'),'Dec 27, 5:45 AM · 00:00 UTC');
assert.equal(resetTime(Date.UTC(2026,6,1)/1000,'America/New_York'),'Jun 30, 8:00 PM · 00:00 UTC');
assert.equal(resetTime(end,'invalid-zone'),'00:00 UTC');
assert.equal(resetTime(NaN),'');
console.log('Daily work windows, receipt scope, restarts, late reads and local time checks passed.');
