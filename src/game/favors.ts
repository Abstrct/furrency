/** Little favors are playable with an empty room or a full one. Offering a prop
 * is make-believe. It never consumes an item, touches the pack or spends loot. */
import { KIN, type Home } from './home';

type Favor = {
  title: string;
  ask: string;
  hint: string;
  thanks: string;
  prop: number;
  others: [number, number];
};

export const favors: Record<number, Favor> = {
  1: {
    title: 'Royal cushion', prop: 3, others: [11,10],
    ask: 'My crown needs a soft place to sleep. Any ideas?',
    hint: 'Something made for a nap.',
    thanks: 'The crown is asleep. Long live the pillow.',
  },
  2: {
    title: 'Stargazer', prop: 15, others: [1,8],
    ask: 'I saw a wish race across the sky. Did you catch it?',
    hint: 'Look for the star with a tail.',
    thanks: 'We can share it. Half a wish each.',
  },
  3: {
    title: 'Speed knitter', prop: 8, others: [12,13],
    ask: 'I need a scarf by yesterday. Got something I can knit?',
    hint: 'A ball that comes with needles.',
    thanks: 'Done! I made us matching socks, too.',
  },
  4: {
    title: 'Page turner', prop: 5, others: [7,4],
    ask: 'The library sent a stern letter. I owe them three volumes.',
    hint: 'Something with pages to turn.',
    thanks: 'I was only 300 moons late. A personal best.',
  },
  5: {
    title: 'Getaway driver', prop: 9, others: [10,6],
    ask: 'Quick! My getaway driver needs water. And a little castle.',
    hint: 'Find someone with fins.',
    thanks: 'Don’t tell the pond where we went.',
  },
  6: {
    title: 'Echo duet', prop: 11, others: [15,8],
    ask: 'My echo wants to start a band. Can you play a chord?',
    hint: 'Find the one with strings to strum.',
    thanks: 'You, me, my echo. Our very first trio!',
  },
  7: {
    title: 'Storm chaser', prop: 12, others: [0,2],
    ask: 'I did the rain. What do we hang between the clouds?',
    hint: 'An arch made of colors.',
    thanks: 'Next time, let’s make a double.',
  },
  8: {
    title: 'Green thumb', prop: 0, others: [7,14],
    ask: 'A bee is coming for lunch. What should I put on the table?',
    hint: 'White petals and sunny yellow middles.',
    thanks: 'She brought the whole hive. Best lunch ever!',
  },
  9: {
    title: 'Poet’s muse', prop: 4, others: [5,11],
    ask: 'I wrote a poem. I need an audience with leaves and roots.',
    hint: 'Something green in a flowerpot.',
    thanks: 'It grew a leaf at the last verse.',
  },
  10: {
    title: 'Scare pair', prop: 14, others: [9,0],
    ask: 'I heard something orange giggle. Who’s got the big carved grin?',
    hint: 'Find a pumpkin.',
    thanks: 'I taught it to wink. Don’t look away.',
  },
  11: {
    title: 'Rock solid', prop: 7, others: [1,15],
    ask: 'My pet rock wants to meet some sparkly relatives.',
    hint: 'A cluster of crystals.',
    thanks: 'They’re already finishing each other’s sediments.',
  },
  12: {
    title: 'Little winter', prop: 13, others: [2,9],
    ask: 'I miss the ice. Can we make it snow with one shake?',
    hint: 'There’s a tiny winter under glass.',
    thanks: 'Just like home. Except it fits on a shelf.',
  },
  13: {
    title: 'Under cover', prop: 1, others: [3,6],
    ask: 'My tiny spies need hats. The sort that grow after rain.',
    hint: 'Find the mushrooms.',
    thanks: 'Perfect. We’re officially undercover.',
  },
  14: {
    title: 'Light keeper', prop: 2, others: [4,3],
    ask: 'My headlamp went out. What can light the way home?',
    hint: 'A little lamp you can carry.',
    thanks: 'Oh. That was my tail. No need to run.',
  },
  15: {
    title: 'Union break', prop: 6, others: [13,10],
    ask: 'The biscuits are here. Who’s going to pour the tea?',
    hint: 'Look for a handle and a spout.',
    thanks: 'Put your paws up. This break is for two.',
  },
};

export function choicesFor(id: number) {
  const {prop, others} = favors[id];
  const options: number[] = [...others];
  options.splice((id * 7 + Math.floor(id / 3)) % 3, 0, prop);
  return options;
}

export function offer(home: Home, kind: number) {
  const id = home.companion;
  if (home.ribbons.includes(id) || favors[id]?.prop !== kind) return false;
  home.ribbons.push(id);
  return true;
}

export const nextPal = (home: Home) => KIN.find(id => !home.ribbons.includes(id));
