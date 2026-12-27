import type { GlyphName } from '../ui/glyphs';
import type { StopId } from './lantern';

/** Map coordinates are shared by the painted islands and the real buttons.
 * A quiet delivery uses the same invitation as its Arcade counterpart. */
export type Invitation = {
  id:StopId; x:number; y:number; place:string; guest:number;
  route:string; action:string; job:string; reply:string;
  clue:string; hint:string; emblem:GlyphName; stamp:string;
};

export const errands: Invitation[] = [
  { id:'delivery', x:.5, y:.245, place:'Post office', guest:5,
    route:'#/delivery/lantern', action:'Fly the route', job:'Fly through one hoop to deliver a letter.',
    reply:'I caught one on my nose. It’s addressed to me!',
    clue:'My envelope has a flap like a folded paper plane.', hint:'Look for the V on the envelope.', emblem:'letter', stamp:'Envelope' },
  { id:'rush', x:.817, y:.431, place:'Gem tower', guest:3,
    route:'#/rush/lantern', action:'Catch the gems', job:'Catch four gems to replace the missing seal.',
    reply:'Four gems! I only needed one. The others are earrings. And a spare.',
    clue:'I need a shiny seal that’s pointed at both ends.', hint:'Look for the diamond.', emblem:'shard', stamp:'Gem' },
  { id:'mole', x:.723, y:.813, place:'Moon mine', guest:14,
    route:'#/arcade/lantern-mole', action:'Start digging', job:'Dig three layers to find a paper lantern.',
    reply:'My tunnel gets its own lantern! It’s never been out after dark.',
    clue:'It gets dark underground. Bring a sliver of the night sky.', hint:'Find the crescent moon.', emblem:'nap', stamp:'Moon' },
  { id:'lunch', x:.277, y:.813, place:'Bakery', guest:15,
    route:'#/arcade/lantern-lunch', action:'Stack a snack', job:'Land three layers for a parade snack.',
    reply:'Packed enough sandwiches for everyone. Even the tunnel.',
    clue:'My oven needs a spark. Pick something that gives off heat.', hint:'Look for the little flame.', emblem:'forge', stamp:'Flame' },
  { id:'flowers', x:.183, y:.431, place:'Flower cart', guest:8,
    route:'#/flowers/lantern', action:'Pick flowers', job:'Finish one bouquet to find a note in the petals.',
    reply:'I’m bringing every bee I know. I hope you ordered enough chairs.',
    clue:'A sunny seal for my sunflowers, please. Round, with rays!', hint:'Choose the sun.', emblem:'sun', stamp:'Sun' },
];

export function quietOptions(at:number) {
  const ids = [(at+2)%5, (at+1)%5];
  ids.splice((at*2+1)%3,0,at);
  return ids.map(i=>errands[i]);
}
export function homeward(param:string|undefined, invited:StopId[]) {
  const justMet = errands.findIndex(e => param === 'arrival-'+e.id && invited.includes(e.id));
  const target = errands.findIndex(e => e.id === param || param === 'arrival-'+e.id);
  const next = errands.findIndex(e => !invited.includes(e.id));
  return { arrival:justMet>=0, selected:target>=0 ? target : Math.max(0,next) };
}
