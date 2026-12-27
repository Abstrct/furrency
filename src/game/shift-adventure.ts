/** Sky Mail • a short puzzle for the crew's break. Working and playing give
 * separate stamps. Neither a solved track nor a local ticket proves a payout. */
import type { Shift } from './shift';

export const letters = [
  { kin:8, title:'The last daisy', cargo:'Daisy', route:[0,4,8,9,5,1,2,6,10,11],
    ask:'“My garden lost a petal in the quake. I was the quake. Send help.”',
    answer:'“I planted it. The next time I charge, I’ll go around.”' },
  { kin:9, title:'Love in iron', cargo:'Letter', route:[4,0,1,5,9,10,6,2,3,7,11],
    ask:'“One envelope. No return address. Nobody reads the poem.”',
    answer:'“They replied! It rhymes! Please look away while I blush.”' },
  { kin:5, title:'Return to sender', cargo:'Cake', route:[8,9,5,4,0,1,2,6,7,11],
    ask:'“A birthday cake with a file inside. For a friend. Named Me.”',
    answer:'“A nail file? Great. I’ll have impeccable claws for the hearing.”' },
  { kin:1, title:'Royal rescue', cargo:'Crown', route:[0,1,2,6,5,4,8,9,10,11],
    ask:'“My crown is up a tree. I could get it. I choose to delegate.”',
    answer:'“Magnificent! The kingdom need never know about the squirrel.”' },
  { kin:11, title:'Bubble trouble', cargo:'Pearl', route:[4,8,9,10,6,5,1,2,3],
    ask:'“I promised the tide I’d bring the moon back by dinner.”',
    answer:'“A pearl! Close enough. Everyone in the bay is waving.”' },
  { kin:14, title:'The silver spoon', cargo:'Spoon', route:[8,4,0,1,5,9,10,6,2,3],
    ask:'“Please send my lucky spoon. The tunnel is getting… soupy.”',
    answer:'“That was a very large bowl. We speak of this to no one.”' },
  { kin:15, title:'Clocking out', cargo:'Clock', route:[0,4,5,1,2,3,7,6,10,11],
    ask:'“The whistle’s broken. I need proof it’s officially snack time.”',
    answer:'“Perfect. It says cake o’clock. Everybody down tools!”' },
] as const;

export const DAY = 86_400;
export function mailDay(nowMs: number) {
  return Number.isFinite(nowMs) && nowMs >= DAY * 1000 && nowMs < 8.64e15 ? Math.floor(nowMs / (DAY * 1000)) : 0;
}

export function creditedToday(player: string, planet: string, day: number, shifts: readonly Shift[]) {
  return day > 0 && shifts.some(s => s.playerId === player && s.planetId === planet && s.deadline === (day+1)*DAY &&
    s.credited && (s.state==='credited' || s.state==='complete' || s.state==='paid'));
}

export interface Route {
  day: number;
  post: number;
  path: number[];
  solved: number[];
  start: number[];
}

// Clockwise NESW masks. Each tile is either a bend or a straight.
const turns = (mask:number) => ((mask<<1) & 15) | (mask>>3);
const toward = (step:number) => step===1 ? 2 : step===-1 ? 8 : step===4 ? 4 : 1;

export function mailRoute(day:number): Route {
  const post = day % letters.length;
  const week = Math.floor(day/letters.length);
  let path: number[] = [...letters[post].route];
  if (week & 1) path = path.map(i => (2-Math.floor(i/4))*4 + i%4);
  if (week & 2) path = path.reverse().map(i => i+3-2*(i%4));
  let seed = day;
  const roll = () => (seed=(Math.imul(seed,1664525)+1013904223)>>>0) >>> 16;
  const solved = Array.from({length:12}, () => [3,5,6,9,10,12][roll()%6]);
  path.forEach((i,n) => {
    const input = n ? toward(path[n-1]-i) : 8;
    const output = n===path.length-1 ? 2 : toward(path[n+1]-i);
    solved[i] = input | output;
  });
  const start = solved.map(mask => {
    for (let i=roll()%4; i; i--) mask=turns(mask);
    return mask;
  });
  // Leave the first bend pointing down the route on most days, but never
  // hand out a solved board, including on a route with a shortcut.
  const first = path[0];
  start[first] = solved[first];
  const r = { day, post, path, solved, start };
  if (trace(r, start).delivered) start[first] = turns(solved[first]);
  return r;
}

export function validTrack(r: Route, track: unknown): track is number[] {
  return Array.isArray(track) && track.length === 12 && r.solved.every((shape,i) => {
    const m = track[i];
    return m===shape || m===turns(shape) || m===turns(turns(shape)) || m===turns(turns(turns(shape)));
  });
}

/** Only a continuous track from the cart to the correct door counts.
 * Alternate routes are fine. No wrapping from the right edge to the left. */
export function trace(r:Route, track:readonly number[]) {
  const lit:number[]=[];
  let i=r.path[0], input=8;
  while (i>=0 && i<12 && !lit.includes(i) && (track[i]&input)) {
    lit.push(i);
    const out=track[i]^input;
    if (out===2 && i%4===3) return {lit,delivered:i===r.path.at(-1)};
    if (out===8 && i%4===0) break;
    i+=out===2 ? 1 : out===8 ? -1 : out===4 ? 4 : -4;
    input=out===2 ? 8 : out===8 ? 2 : out===4 ? 1 : 4;
  }
  return {lit,delivered:false};
}

/** A gentle hint sets one piece on the intended route. */
export function layRail(r: Route, track: number[], i?:number) {
  if (trace(r,track).delivered) return track;
  const index=i ?? r.path.find(j => track[j] !== r.solved[j]);
  if (index == null || !Number.isInteger(index) || index<0 || index>=12) return track;
  const next=track.slice();
  next[index]=i===undefined ? r.solved[index] : turns(next[index]);
  return next;
}
