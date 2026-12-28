import { gameDay, recordBook } from './kin-games/records';

/** Five catches. Everyone gets the same arrangement for the UTC day.
 * Measure elapsed play time, never frame count or wall time spent paused. */
export type Catch = 'perfect' | 'good' | 'miss';
export const STEPS = 5;
export const dropDay = gameDay;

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

const records=recordBook('star-drop',600);
export const dropRecord=records.read;
export const watchDrops=records.watch;
export function finishDrop(owner:string,day:number,hits:readonly Catch[]) {
  if(hits.length!==STEPS)throw new Error('Unfinished drop');
  return records.finish(owner,day,tally(hits).score);
}
