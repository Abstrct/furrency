/** A costume is just four positions in this act's rack. The cast only sees
 * those four choices. The Chief and their wardrobe never enter the scoring. */
import type { ChiefLook } from './chief';

export type Costume = [number, number, number, number];
type Role = { pal:number; wish:string; yes:string; no:string };
export type Act = {
  title:string; story:string; win:string; miss:string;
  rack:readonly (readonly string[])[];
  cast:readonly Role[];
};

type Trio<T> = readonly [T,T,T];
type Acting = ChiefLook['mood'];
type Rack = readonly [Trio<ChiefLook['hat']>, Trio<ChiefLook['outfit']>, Trio<ChiefLook['dye']>, Trio<Acting>];
type Piece = Rack[number][number];
const poses: Record<Acting,ChiefLook['pose']> = {
  Smile:'Wave', Wink:'Tilt', Grin:'Proud', Amazed:'Wave',
  Grumpy:'Shy', Dream:'Shy', Joy:'Paws up', Blep:'Tilt',
};

// Build each spoken request and its test from the same names on the rack.
// No free text or profile fields are interpreted as instructions.
type Check = { wish:string; likes:(wear:Piece[])=>boolean };
const wants = (item:Piece):Check => ({wish:item, likes:wear=>wear.includes(item)});
const either = (a:Piece,b:Piece):Check =>
  ({wish:a+' or '+b, likes:wear=>wear.includes(a)||wear.includes(b)});
const both = (a:Piece,b:Piece):Check =>
  ({wish:a+' + '+b, likes:wear=>wear.includes(a)&&wear.includes(b)});
function pairs(a:Piece,b:Piece,c:Piece,d:Piece):Check {
  const left=both(a,b), right=both(c,d);
  return {wish:left.wish+' or '+right.wish, likes:wear=>left.likes(wear)||right.likes(wear)};
}
const just = (count:1|2,...items:Trio<Piece>):Check =>
  ({wish:'Just '+count+' of '+items.join(', '), likes:wear=>items.filter(i=>wear.includes(i)).length===count});
const role = (pal:number,w:Check,yes:string,no:string) => ({pal,...w,yes,no});

type Script = Act & { rack:Rack; cast:Trio<Role & Check> };
const shows = [
  {
    title:'Royal Mix-Up',
    story:'Costume mix-up! Lion’s trunk ran off with his crown!',
    win:'Lion orders a royal chase. From under a chair.',
    miss:'The trunk takes a bow. Lion hides behind the curtain.',
    rack:[
      ['Beanie','Crown','Top hat'], ['Dandy','Mage','Knight'],
      ['Sun','Cherry','Pool'], ['Grumpy','Wink','Grin'],
    ],
    cast:[
      role(1,wants('Crown'),'My brave stunt double!','Who’s got my crown?'),
      role(5,either('Wink','Grin'),'Good. We look innocent.','Try my innocent face.'),
      role(15,both('Knight','Cherry'),'Union plate, cherry finish!','Check the uniform clause.'),
    ],
  },
  {
    title:'Cloud Chase',
    story:'Fox stamps the trunk EXPRESS. It overtakes the plane.',
    win:'Special delivery! The trunk parachutes into the sea.',
    miss:'Hog signs for a thundercloud. It signs back.',
    rack:[
      ['Headphones','Beret','Goggles'], ['Pilot','Racer','Explorer'],
      ['Sun','Midnight','Sky'], ['Amazed','Joy','Blep'],
    ],
    cast:[
      role(3,both('Pilot','Goggles'),'Ready, set, landed!','Wind in my eyes!'),
      role(7,both('Sun','Goggles'),'Lightning can’t blind us!','It’s bright up here!'),
      role(10,either('Joy','Blep'),'Ha! Even my quills smiled.','Pull a face for the radar.'),
    ],
  },
  {
    title:'Rock the Boat',
    story:'The trunk lands at sea. Otter names his pet rock captain.',
    win:'The captain spots land! It’s another rock. Close enough.',
    miss:'The captain sinks. Otter has a spare captain.',
    rack:[
      ['Moon','Beanie','Flower'], ['Sailor','Dandy','Bandana'],
      ['Mango','Cobalt','Pool'], ['Blep','Smile','Dream'],
    ],
    cast:[
      role(12,either('Sailor','Moon'),'Aye! We have a heading.','Who’s navigating?'),
      role(11,both('Pool','Smile'),'My rock smiled back!','A splash for the captain?'),
      role(13,either('Dandy','Beanie'),'Fine disguise. Who said that?','We need a disguise.'),
    ],
  },
  {
    title:'Rose Ball',
    story:'The trunk hits Boar’s roses. Out slips a poem. Rhino denies it.',
    win:'“Meet me below.” A rose points straight down.',
    miss:'Rhino eats the note. It rhymes with throat.',
    rack:[
      ['Beret','Bow','Flower'], ['Hoodie','Dandy','Poncho'],
      ['Soda','Cherry','Moss'], ['Joy','Grin','Wink'],
    ],
    cast:[
      role(8,pairs('Flower','Moss','Bow','Soda'),'My roses are blushing!','Those blooms need a match.'),
      role(9,pairs('Moss','Grin','Soda','Wink'),'The rhyme is mine. Er, fine.','Two lines. One must rhyme.'),
      role(5,either('Dandy','Beret'),'We’re on the list. In pencil.','Dress up. I lost our tickets.'),
    ],
  },
  {
    title:'Tap in the Dark',
    story:'Mole knocks twice on the trunk. Something inside knocks back.',
    win:'A crack of gold! Whatever’s inside wants top billing.',
    miss:'The trunk snores in perfect time. Bat calls it jazz.',
    rack:[
      ['Goggles','Sprout','Moon'], ['Sweater','Poncho','Mage'],
      ['Moss','Sun','Midnight'], ['Amazed','Dream','Blep'],
    ],
    cast:[
      role(14,just(2,'Sprout','Mage','Sun'),'Two taps. That’s the code.','Two. Don’t make me say why.'),
      role(4,just(2,'Moon','Sun','Dream'),'A pair! My theory holds.','Exactly two, by my count.'),
      role(6,either('Sweater','Blep'),'Eep! My echo likes you.','A little comfort, please?'),
    ],
  },
  {
    title:'A Star Is Born',
    story:'A baby star pops out! The trunk was its dressing room.',
    win:'The star takes a bow. The trunk gets a standing ovation.',
    miss:'The star gets stage fright. Lion lends it his chair.',
    rack:[
      ['Top hat','Crown','Moon'], ['Dandy','Mage','Knight'],
      ['Cherry','Sky','Sun'], ['Blep','Joy','Grin'],
    ],
    cast:[
      role(2,just(1,'Moon','Sun','Blep'),'One little light. Sleep tight.','Just one. It’s past bedtime.'),
      role(1,pairs('Crown','Sun','Mage','Grin'),'I taught it that bow!','I practiced TWO entrances!'),
      role(15,pairs('Mage','Sky','Knight','Joy'),'No overtime. A miracle.','Pick a pair by midnight.'),
    ],
  },
] as const satisfies readonly Script[];

export const acts: readonly Act[] = shows.map(show=>({
  ...show, cast:show.cast.map(({pal,wish,yes,no})=>({pal,wish,yes,no})),
}));

const rows=[0,1,2,3] as const;
export function validCostume(c:unknown): c is Costume {
  return Array.isArray(c) && c.length===4 && Object.keys(c).length===4 &&
    rows.every(i=>Object.hasOwn(c,i) && Number.isInteger(c[i]) && c[i]>=0 && c[i]<3);
}
const validAct = (i:number)=>Number.isInteger(i) && i>=0 && i<shows.length;
export function dress(base:ChiefLook, act:number, c:Costume):ChiefLook {
  if (!validAct(act) || !validCostume(c)) return {...base};
  const [hats,outfits,colors,acting]=shows[act].rack, mood=acting[c[3]];
  return {...base,hat:hats[c[0]],outfit:outfits[c[1]],dye:colors[c[2]],mood,pose:poses[mood]};
}
export function reactions(act:number, c:Costume):boolean[] {
  if (!validAct(act) || !validCostume(c)) return [false,false,false];
  const {rack,cast}=shows[act];
  const worn=rows.map(i=>rack[i][c[i]]);
  return cast.map(role=>role.likes(worn));
}
export function score(act:number,c:Costume):number {
  return reactions(act,c).filter(Boolean).length;
}

// Look for the closest perfect costumes only when asked. A hint should
// always get one step closer, even when the player has picked a tempting
// combination that satisfies two friends but cannot satisfy all three.
const solutions=new Map<number,Costume[]>();
function perfect(act:number) {
  const known=solutions.get(act);
  if (known) return known;
  const found:Costume[]=[];
  for (let n=0;n<81;n++) {
    const c:Costume=[Math.floor(n/27),Math.floor(n/9)%3,Math.floor(n/3)%3,n%3];
    if (score(act,c)===3) found.push(c);
  }
  solutions.set(act,found);
  return found;
}
const distance=(a:Costume,b:Costume)=>rows.filter(i=>a[i]!==b[i]).length;
export function hint(act:number,c:Costume):string {
  if (!validAct(act) || !validCostume(c)) return 'Pick one choice in each row.';
  const best=perfect(act), left=Math.min(...best.map(goal=>distance(c,goal)));
  if (!left) return 'Three cheers! Another perfect costume is possible.';
  const before=score(act,c);
  let tip='', most=-1;
  for(const goal of best) {
    if(distance(c,goal)!==left) continue;
    for(const i of rows) {
      if(c[i]===goal[i]) continue;
      const next:Costume=[...c];
      next[i]=goal[i];
      const after=score(act,next);
      if(after<=most) continue;
      most=after;
      const pick=shows[act].rack[i][next[i]];
      tip='Try '+pick+'. '+(after===3?'That brings all three together!':
        after-before===2?'Two cheers in one move!':
        after>before?'You’ll get another cheer.':after===before?'That sets up the next cheer.':
        'One cheer goes quiet for a moment.');
    }
  }
  return tip;
}
