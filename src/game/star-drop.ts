/** Five catches. Everyone gets the same arrangement for the UTC day.
 * Measure elapsed play time, never frame count or wall time spent paused. */
export type Catch = 'perfect' | 'good' | 'miss';
export const STEPS = 5;
export const dropDay = () => Math.floor(Date.now()/86_400_000);

export function starRun(day:number) {
  let seed=day;
  const roll=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)/16777216;
  return Array.from({length:STEPS},(_,i)=>({
    direction:roll()<.5?-1:1,
    range:98+roll()*34,
    offset:roll()*.76,
    speed:1.58+.23*i+roll()*.18,
  }));
}

export function padX(pad:ReturnType<typeof starRun>[number], seconds:number) {
  return 200+pad.direction*pad.range*Math.cos(pad.offset+seconds*pad.speed);
}

export function land(x:number):Catch {
  const distance=Math.abs(x-200);
  return distance<=14?'perfect':distance<=42?'good':'miss';
}

export function tally(hits:readonly Catch[]) {
  let streak=0, score=0, caught=0;
  for(const hit of hits) {
    if(hit==='miss'){streak=0;continue;}
    caught++;
    score+=(hit==='perfect'?100:50)+streak*10;
    streak++;
  }
  return {score,streak,caught};
}

type RecordBook={day:number; best:number; today:number; attempts:number};
const scores=new Map<string,RecordBook>();
const key=(owner:string)=>'furrency.star-drop.v1.'+owner;
const valid=(n:unknown,max:number)=>typeof n==='number' && Number.isSafeInteger(n) && n>=0 && n<=max;

/** One small record per Paw on this device. No names, wallet data or live rewards. */
export function dropRecord(owner:string,day:number) {
  let current=scores.get(owner);
  try {
    const saved=JSON.parse(localStorage.getItem(key(owner))||'null');
    if(saved && valid(saved.day,100_000_000) && valid(saved.attempts,Number.MAX_SAFE_INTEGER) &&
        valid(saved.best,600) && valid(saved.today,saved.best) && (!current || saved.day>current.day ||
          (saved.day===current.day && saved.attempts>=current.attempts)))current=saved;
  }catch{ /* Play remains available without storage. */ }
  return current?.day===day?{...current}:{day,best:current?.best??0,today:0,attempts:0};
}

export function finishDrop(owner:string,day:number,hits:readonly Catch[]) {
  if(hits.length!==STEPS)throw new Error('Unfinished drop');
  const score=tally(hits).score;
  const old=dropRecord(owner,day);
  const record={day,best:Math.max(old.best,score),today:Math.max(old.today,score),attempts:old.attempts+1};
  scores.set(owner,record);
  let saved=true;
  try{localStorage.setItem(key(owner),JSON.stringify(record));}catch{saved=false;}
  return {old,record,saved};
}
