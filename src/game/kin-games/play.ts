/** One game for a built Kin. The host owns time, input capture, pause,
 * cancellation, results, score persistence and sound. No DOM in a round. */
export type Point={x:number;y:number};
export type GameOptions={
  random:()=>number;
  reduced:boolean;
  name?:string;
  poem:readonly string[];
  sound:(cue:'good'|'great'|'miss'|'tap'|'zap')=>void;
  kin:(c:CanvasRenderingContext2D,type:number,x:number,feetY:number,size:number,t:number,flip?:boolean)=>void;
};
export interface Round {
  score:number; // nonnegative integer
  say:string; // 65 characters or fewer, the Kin's instruction then feedback
  done:boolean;
  result:string; // 38 characters or fewer
  buttons:string[]; // up to 4 short labels, same row, string length <= 8 (<=5 if 4)
  hint:string; // up to 46 characters, keyboard hint
  tick(dt:number):void; // seconds, host supplies dt <= 1/60
  draw(c:CanvasRenderingContext2D):void; // 400 x 360, intro is frame zero
  button(index:number,down:boolean):void; // zero based, also from keys 1..4
  pointer?(kind:'down'|'move'|'up'|'cancel',point:Point):void;
  key?(key:string,down:boolean):void; // KeyboardEvent.key, excludes 1..4, Escape and p
}
export type GameFactory=(options:GameOptions)=>Round;
export function randomFor(day:number,type:number) {
  let state=(Math.imul(day,0x9e3779b1)^Math.imul(type,0x85ebca6b))>>>0;
  return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)>>>8)/16777216;
}
