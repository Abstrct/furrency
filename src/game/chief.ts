/* The same small, closed vocabulary drives the studio, saved looks and visitor cards.
 * Never accept arbitrary text, paint or image sources from an imported look. */
import { homeKey } from './home';

export const coats = {
  Ember: ['#f56c3d', '#a42c40', '#ffb553'], Honey: ['#ffb339', '#ca531d', '#ffe788'],
  Sienna: ['#be6546', '#703348', '#ee9e5b'], Cocoa: ['#805051', '#412a49', '#c48869'],
  Latte: ['#edb883', '#b06d5f', '#ffdeaa'], Vanilla: ['#fff3ca', '#d7a49c', '#fffdeb'],
  Pearl: ['#ebf5ff', '#a2a9d6', '#ffffff'], Smoke: ['#8596b9', '#414070', '#c1d9ec'],
  Ink: ['#454065', '#211832', '#8276aa'], Plum: ['#8663cf', '#453778', '#d1a3ff'],
  Orchid: ['#ce97ff', '#8447ae', '#f6d0ff'], Peony: ['#ff94bb', '#cf4b7a', '#ffdaea'],
  Berry: ['#ed4879', '#993366', '#ff9799'], Lagoon: ['#398dda', '#2c398d', '#82e3ff'],
  Ice: ['#7ce3f4', '#4786c2', '#daffff'], Mint: ['#68e8bb', '#218e94', '#d7ffdf'],
  Jade: ['#299b94', '#125374', '#7df0b8'], Lime: ['#c7ed66', '#569458', '#f8ffae'],
} as const;
export const dyes = {
  Cherry: '#fe4168', Mango: '#ff8734', Sun: '#ffcf36', Matcha: '#b9e450', Moss: '#47bf87',
  Pool: '#1ee3dd', Sky: '#4caaff', Cobalt: '#5961e7', Violet: '#af6cf4', Soda: '#f484cd',
  Snow: '#fff6de', Midnight: '#454775',
};
const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[];
export const choices = {
  coat: keys(coats),
  pattern: ['Blaze', 'Mask', 'Stripes', 'Spots', 'Freckles', 'Moon', 'Split', 'Panda', 'Plain', 'Dapple', 'Heart', 'Bolts',
    'Comet', 'Swoop', 'Constellation', 'Petals'],
  ears: ['Pointed', 'Tufted', 'Round', 'Lop', 'Tall', 'Leaf', 'Wide', 'Gills', 'Fins', 'Plumes', 'Antennae', 'None'],
  tail: ['Brush', 'Ringed', 'Curled', 'Fin', 'Plume', 'Puff', 'None'],
  horns: ['None', 'Sprout', 'Antlers', 'Ram', 'Spike', 'Unicorn'],
  wings: ['None', 'Feather', 'Drake', 'Butterfly', 'Sprite'],
  eyes: keys(dyes), pupil: ['Round', 'Slit', 'Spark', 'Hearts'],
  outfit: ['Hoodie', 'Explorer', 'Bandana', 'Pilot', 'Mage', 'Sailor', 'Knight', 'Sweater', 'Fluff', 'Racer', 'Dandy', 'Poncho'],
  dye: keys(dyes),
  hat: ['None', 'Crown', 'Beanie', 'Sprout', 'Flower', 'Goggles', 'Bow', 'Beret', 'Moon', 'Witch', 'Headphones', 'Top hat'],
  mood: ['Smile', 'Wink', 'Grin', 'Amazed', 'Grumpy', 'Dream', 'Joy', 'Blep'],
  pose: ['Wave', 'Proud', 'Paws up', 'Shy', 'Tilt'],
  name: ['Comet', 'Pip', 'Bean', 'Fizz', 'Mochi', 'Bubbles', 'Tofu', 'Jinx', 'Peach', 'Wisp', 'Yuzu', 'Pixel', 'Taro', 'Miso', 'Nori', 'Pocky', 'Flint', 'Cinder', 'Pumpkin', 'Snowdrop', 'Briar', 'Doodle', 'Kiki', 'Ziggy'],
  scene: ['Lagoon', 'Sorbet', 'Honey', 'Mint', 'Cosmos', 'Sakura'],
  // Eyes are named from the viewer's side of the mirror.
  rightEye: ['Match', ...keys(dyes)],
  marking: ['Natural', ...keys(dyes)],
  tailDye: ['Natural', ...keys(dyes)],
} as const;
export type ChiefLook = { species: string } & { -readonly [K in keyof typeof choices]: (typeof choices)[K][number] };
type Traits = Pick<ChiefLook, 'coat' | 'pattern' | 'ears' | 'horns' | 'wings' | 'tail'>;
type Species = Traits & { species: string; family: string };
export const species = new Map<string, Species>();

// Each family has a silhouette. A species has its own natural palette, markings and appendages.
// Picking another species leaves the outfit, face, pose and nickname intact.
function family(group: string, ears: ChiefLook['ears'], tail: ChiefLook['tail'],
  roster: [string, ChiefLook['coat'], ChiefLook['pattern'], Partial<Traits>?][], anatomy: Partial<Traits> = {}) {
  for (const [name, coat, pattern, extra] of roster)
    species.set(name, { species: name, family: group, ears, tail, coat, pattern, wings: 'None', horns: 'None', ...anatomy, ...extra });
}
family('Foxes', 'Pointed', 'Brush', [
  ['Fox', 'Ember', 'Blaze'], ['Arctic fox', 'Pearl', 'Plain'], ['Fennec', 'Vanilla', 'Freckles', { ears: 'Wide' }],
  ['Bat-eared fox', 'Latte', 'Mask', { ears: 'Wide' }], ['Kit fox', 'Latte', 'Blaze'], ['Corsac fox', 'Smoke', 'Freckles'],
  ['Marble fox', 'Pearl', 'Split'], ['Silver fox', 'Ink', 'Blaze'], ['Swift fox', 'Honey', 'Moon'], ['Tibetan fox', 'Sienna', 'Plain'],
]);
family('Wild dogs', 'Tufted', 'Brush', [
  ['Wolf', 'Smoke', 'Blaze'], ['Maned wolf', 'Ember', 'Mask', { ears: 'Wide' }], ['Dhole', 'Sienna', 'Blaze'],
  ['Coyote', 'Latte', 'Mask'], ['Dingo', 'Honey', 'Plain'], ['Painted dog', 'Honey', 'Spots', { ears: 'Round' }],
  ['Jackal', 'Cocoa', 'Split'], ['Arctic wolf', 'Pearl', 'Moon'], ['Bush dog', 'Sienna', 'Plain', { ears: 'Round' }],
  ['Aardwolf', 'Vanilla', 'Stripes', { ears: 'Wide' }], ['Striped hyena', 'Smoke', 'Stripes'], ['Spotted hyena', 'Latte', 'Spots', { ears: 'Round' }],
]);
family('Pups', 'Lop', 'Curled', [
  ['Puppy', 'Honey', 'Split'], ['Husky', 'Ink', 'Blaze', { ears: 'Pointed' }], ['Dalmatian', 'Pearl', 'Spots'],
  ['Corgi', 'Ember', 'Blaze', { ears: 'Wide', tail: 'Puff' }], ['Beagle', 'Sienna', 'Blaze'],
  ['Poodle', 'Vanilla', 'Moon', { tail: 'Puff' }], ['Sheltie', 'Cocoa', 'Mask', { tail: 'Brush' }],
  ['Shiba', 'Honey', 'Freckles', { ears: 'Pointed' }], ['Saluki', 'Latte', 'Plain'], ['Samoyed', 'Pearl', 'Plain', { ears: 'Round' }],
]);
family('Cats', 'Pointed', 'Curled', [
  ['Cat', 'Honey', 'Stripes'], ['Tuxedo cat', 'Ink', 'Blaze'], ['Calico', 'Ember', 'Split'], ['Siamese', 'Vanilla', 'Mask'],
  ['Maine coon', 'Cocoa', 'Stripes', { ears: 'Tufted', tail: 'Brush' }], ['Manul', 'Smoke', 'Stripes', { ears: 'Round' }],
  ['Sand cat', 'Latte', 'Stripes', { ears: 'Wide' }], ['Fishing cat', 'Smoke', 'Spots'], ['Kodkod', 'Sienna', 'Spots'],
  ['Andean cat', 'Smoke', 'Moon', { tail: 'Ringed' }], ['Margay', 'Latte', 'Spots', { tail: 'Ringed' }],
]);
family('Big cats', 'Round', 'Curled', [
  ['Tiger', 'Honey', 'Stripes'], ['Lion', 'Honey', 'Blaze', { ears: 'Tufted' }], ['Snow leopard', 'Pearl', 'Spots', { tail: 'Ringed' }],
  ['Jaguar', 'Honey', 'Spots'], ['Panther', 'Ink', 'Moon'], ['Cheetah', 'Latte', 'Freckles'], ['Cougar', 'Latte', 'Plain'],
  ['Clouded leopard', 'Cocoa', 'Spots', { tail: 'Ringed' }], ['Lynx', 'Latte', 'Spots', { ears: 'Tufted', tail: 'Puff' }],
  ['Caracal', 'Sienna', 'Plain', { ears: 'Tufted' }], ['Serval', 'Honey', 'Spots', { ears: 'Wide' }],
]);
family('Ringtails', 'Round', 'Ringed', [
  ['Red panda', 'Ember', 'Panda'], ['Tanuki', 'Cocoa', 'Mask'], ['Raccoon', 'Smoke', 'Mask'], ['Coati', 'Sienna', 'Blaze'],
  ['Ringtail', 'Latte', 'Panda', { ears: 'Wide' }], ['Cacomistle', 'Latte', 'Mask'], ['Olingo', 'Honey', 'Plain'],
  ['Kinkajou', 'Honey', 'Blaze', { tail: 'Curled' }], ['Lemur', 'Pearl', 'Mask'], ['Binturong', 'Ink', 'Freckles', { ears: 'Tufted' }],
]);
family('Bears', 'Round', 'Puff', [
  ['Panda', 'Pearl', 'Mask'], ['Polar bear', 'Pearl', 'Plain'], ['Grizzly', 'Cocoa', 'Freckles'], ['Sun bear', 'Ink', 'Moon'],
  ['Spectacled bear', 'Ink', 'Panda'], ['Moon bear', 'Cocoa', 'Moon'], ['Sloth bear', 'Ink', 'Blaze'],
  ['Kodiak', 'Sienna', 'Plain'], ['Spirit bear', 'Vanilla', 'Freckles'], ['Cinnamon bear', 'Ember', 'Plain'],
]);
family('Burrowers', 'Round', 'Curled', [
  ['Mouse', 'Smoke', 'Blaze'], ['Rat', 'Ink', 'Split'], ['Harvest mouse', 'Honey', 'Freckles'], ['Jerboa', 'Vanilla', 'Blaze', { ears: 'Tall' }],
  ['Dormouse', 'Latte', 'Mask', { tail: 'Brush' }], ['Chinchilla', 'Smoke', 'Moon', { tail: 'Brush' }],
  ['Degu', 'Latte', 'Freckles'], ['Hamster', 'Honey', 'Split', { tail: 'Puff' }], ['Vole', 'Cocoa', 'Plain'],
  ['Pika', 'Sienna', 'Freckles', { tail: 'Puff' }], ['Springhare', 'Latte', 'Blaze', { ears: 'Tall', tail: 'Brush' }],
]);
family('Treetops', 'Round', 'Brush', [
  ['Squirrel', 'Sienna', 'Blaze', { ears: 'Tufted' }], ['Chipmunk', 'Honey', 'Stripes'], ['Flying squirrel', 'Smoke', 'Blaze', { wings: 'Sprite' }],
  ['Sugar glider', 'Pearl', 'Stripes', { wings: 'Sprite' }], ['Feathertail glider', 'Latte', 'Blaze', { tail: 'Plume' }],
  ['Quokka', 'Latte', 'Freckles', { tail: 'Curled' }], ['Koala', 'Smoke', 'Plain', { tail: 'Puff' }],
  ['Wombat', 'Cocoa', 'Plain', { tail: 'Puff' }], ['Opossum', 'Pearl', 'Split', { tail: 'Curled' }],
  ['Aye-aye', 'Ink', 'Panda', { ears: 'Wide' }], ['Tarsier', 'Sienna', 'Mask', { ears: 'Wide' }],
]);
family('Long ears', 'Tall', 'Puff', [
  ['Rabbit', 'Peony', 'Blaze'], ['Hare', 'Latte', 'Freckles'], ['Lop bunny', 'Vanilla', 'Split', { ears: 'Lop' }],
  ['Angora', 'Pearl', 'Moon'], ['Jackrabbit', 'Smoke', 'Mask'], ['Cottontail', 'Sienna', 'Plain'], ['Snowshoe hare', 'Pearl', 'Freckles'],
  ['Bilby', 'Smoke', 'Blaze', { tail: 'Brush' }], ['Wallaby', 'Honey', 'Plain', { tail: 'Curled' }],
  ['Kangaroo', 'Ember', 'Freckles', { tail: 'Curled' }], ['Dik-dik', 'Latte', 'Moon', { horns: 'Spike' }],
]);
family('River folk', 'Round', 'Curled', [
  ['Otter', 'Cocoa', 'Freckles'], ['Sea otter', 'Latte', 'Blaze'], ['Mink', 'Ink', 'Plain'], ['Ferret', 'Vanilla', 'Mask'],
  ['Pine marten', 'Sienna', 'Blaze', { tail: 'Brush' }], ['Sable', 'Cocoa', 'Plain', { tail: 'Brush' }],
  ['Ermine', 'Pearl', 'Freckles'], ['Honey badger', 'Ink', 'Split', { tail: 'Puff' }], ['Badger', 'Smoke', 'Panda', { tail: 'Puff' }],
  ['Skunk', 'Ink', 'Blaze', { tail: 'Brush' }], ['Wolverine', 'Cocoa', 'Panda', { tail: 'Brush' }],
]);
family('Forest', 'Leaf', 'Puff', [
  ['Deer', 'Latte', 'Spots'], ['Elk', 'Sienna', 'Blaze'], ['Pudu', 'Cocoa', 'Freckles', { horns: 'Spike' }],
  ['Reindeer', 'Vanilla', 'Blaze'], ['Muntjac', 'Sienna', 'Freckles', { horns: 'Spike' }], ['Chital', 'Honey', 'Spots'],
  ['Moose', 'Cocoa', 'Plain'], ['Okapi', 'Sienna', 'Stripes', { horns: 'Spike' }], ['Saiga', 'Vanilla', 'Plain', { horns: 'Spike' }],
  ['Pronghorn', 'Latte', 'Mask', { horns: 'Spike' }], ['Bongo', 'Ember', 'Stripes', { horns: 'Spike' }],
], { horns: 'Antlers' });
family('Hills', 'Leaf', 'Puff', [
  ['Highland cow', 'Ember', 'Plain'], ['Cow', 'Pearl', 'Split'], ['Bison', 'Cocoa', 'Moon'], ['Yak', 'Ink', 'Blaze'],
  ['Goat', 'Vanilla', 'Freckles'], ['Markhor', 'Latte', 'Mask'], ['Musk ox', 'Cocoa', 'Plain'],
  ['Sheep', 'Pearl', 'Plain'], ['Takin', 'Honey', 'Blaze'], ['Goral', 'Smoke', 'Mask', { horns: 'Spike' }],
], { horns: 'Ram' });
family('Sky', 'Plumes', 'Plume', [
  ['Parrot', 'Lime', 'Blaze'], ['Kestrel', 'Sienna', 'Spots'], ['Cockatiel', 'Vanilla', 'Freckles'], ['Blue jay', 'Lagoon', 'Mask'],
  ['Magpie', 'Ink', 'Blaze'], ['Crow', 'Ink', 'Plain'], ['Goldfinch', 'Honey', 'Mask'], ['Cockatoo', 'Pearl', 'Moon'],
  ['Secretary bird', 'Smoke', 'Freckles'], ['Kākāpō', 'Lime', 'Spots'], ['Kingfisher', 'Ice', 'Blaze'], ['Phoenix', 'Ember', 'Moon'],
], { wings: 'Feather' });
family('Owls', 'Tufted', 'Plume', [
  ['Horned owl', 'Cocoa', 'Panda'], ['Snowy owl', 'Pearl', 'Spots', { ears: 'None' }], ['Barn owl', 'Vanilla', 'Blaze', { ears: 'None' }],
  ['Elf owl', 'Honey', 'Freckles'], ['Scops owl', 'Smoke', 'Mask'], ['Eagle owl', 'Sienna', 'Panda'],
  ['Tawny owl', 'Latte', 'Moon', { ears: 'None' }], ['Fishing owl', 'Ember', 'Spots'],
], { wings: 'Feather' });
family('Night', 'Wide', 'Puff', [
  ['Fruit bat', 'Ink', 'Blaze'], ['Flying fox', 'Sienna', 'Mask'], ['Vampire bat', 'Smoke', 'Moon'], ['Ghost bat', 'Pearl', 'Plain'],
  ['Bumblebee bat', 'Honey', 'Stripes'], ['Leaf-nosed bat', 'Jade', 'Blaze'], ['Sucker-footed bat', 'Cocoa', 'Freckles'],
  ['Painted bat', 'Ember', 'Split'], ['Honduran white bat', 'Vanilla', 'Plain'],
], { wings: 'Drake' });
family('Reef', 'Fins', 'Fin', [
  ['Shark', 'Lagoon', 'Blaze'], ['Whale shark', 'Smoke', 'Spots'], ['Tiger shark', 'Ice', 'Stripes'], ['Orca', 'Ink', 'Panda'],
  ['Dolphin', 'Ice', 'Plain'], ['Narwhal', 'Pearl', 'Freckles', { horns: 'Unicorn' }], ['Manta ray', 'Plum', 'Moon', { wings: 'Drake' }],
  ['Clownfish', 'Ember', 'Stripes'], ['Lionfish', 'Sienna', 'Stripes', { wings: 'Sprite' }], ['Sea bunny', 'Pearl', 'Spots', { ears: 'Tall', tail: 'Puff' }],
  ['Sea dragon', 'Mint', 'Freckles', { ears: 'Gills' }], ['Betta', 'Berry', 'Split'],
]);
family('Pond', 'Gills', 'Fin', [
  ['Axolotl', 'Peony', 'Freckles'], ['Olm', 'Vanilla', 'Plain'], ['Mudpuppy', 'Cocoa', 'Spots'], ['Water dragon', 'Jade', 'Moon'],
  ['Newt', 'Ember', 'Spots', { ears: 'None' }], ['Salamander', 'Ink', 'Spots', { ears: 'None' }],
  ['Tree frog', 'Lime', 'Plain', { tail: 'None', ears: 'None' }], ['Glass frog', 'Mint', 'Freckles', { tail: 'None', ears: 'None' }],
  ['Poison dart frog', 'Lagoon', 'Spots', { tail: 'None', ears: 'None' }], ['Horned frog', 'Honey', 'Mask', { ears: 'Pointed', tail: 'None' }],
]);
family('Scales', 'None', 'Curled', [
  ['Gecko', 'Lime', 'Spots'], ['Leopard gecko', 'Honey', 'Spots'], ['Crested gecko', 'Latte', 'Blaze', { ears: 'Plumes' }],
  ['Skink', 'Jade', 'Stripes'], ['Chameleon', 'Mint', 'Moon'], ['Komodo dragon', 'Smoke', 'Plain'],
  ['Monitor', 'Ink', 'Spots'], ['Frilled lizard', 'Sienna', 'Freckles', { ears: 'Fins' }],
  ['Iguana', 'Jade', 'Blaze', { ears: 'Fins' }], ['Sea turtle', 'Mint', 'Spots', { tail: 'Puff' }],
]);
family('Garden', 'Antennae', 'Puff', [
  ['Luna moth', 'Mint', 'Moon'], ['Rosy maple moth', 'Peony', 'Blaze'], ['Atlas moth', 'Sienna', 'Spots'],
  ['Silk moth', 'Vanilla', 'Plain'], ['Hawk moth', 'Smoke', 'Mask'], ['Monarch', 'Ember', 'Freckles'],
  ['Blue morpho', 'Lagoon', 'Split'], ['Swallowtail', 'Lime', 'Spots'], ['Orchid mantis', 'Peony', 'Plain', { wings: 'Sprite' }],
  ['Bumblebee', 'Honey', 'Stripes', { wings: 'Sprite' }], ['Firefly', 'Ink', 'Moon', { wings: 'Sprite' }],
], { wings: 'Butterfly' });
family('Myths', 'Leaf', 'Brush', [
  ['Dragon', 'Lagoon', 'Blaze', { horns: 'Spike', wings: 'Drake', tail: 'Fin' }],
  ['Jackalope', 'Latte', 'Freckles', { ears: 'Tall', horns: 'Antlers', tail: 'Puff' }],
  ['Kirin', 'Mint', 'Moon', { horns: 'Unicorn' }], ['Unicorn', 'Pearl', 'Blaze', { horns: 'Unicorn', tail: 'Plume' }],
  ['Griffin', 'Honey', 'Mask', { ears: 'Tufted', wings: 'Feather' }], ['Wolpertinger', 'Plum', 'Spots', { horns: 'Antlers', wings: 'Drake' }],
  ['Kitsune', 'Vanilla', 'Panda', { ears: 'Pointed' }], ['Manticore', 'Berry', 'Stripes', { wings: 'Drake' }],
  ['Hippogriff', 'Cocoa', 'Split', { wings: 'Feather' }], ['Pegasus', 'Orchid', 'Moon', { wings: 'Feather', tail: 'Plume' }],
]);
const accents = { rightEye: 'Match', marking: 'Natural', tailDye: 'Natural' } as const;
export const defaultChief: ChiefLook = {
  species: 'Red panda', name: 'Comet', coat: 'Ember', pattern: 'Panda', ears: 'Round', tail: 'Ringed', horns: 'None',
  wings: 'None', eyes: 'Pool', pupil: 'Round', outfit: 'Hoodie', dye: 'Pool', hat: 'Goggles', mood: 'Smile', pose: 'Wave', scene: 'Lagoon',
  ...accents,
};
export function asSpecies(look: ChiefLook, name: string): ChiefLook {
  const found = species.get(name);
  if (!found) return { ...look };
  const { family: _, ...traits } = found;
  return { ...look, ...traits };
}
/** Restore the species' colors without regrowing ears, changing an outfit
 * or losing an expression. The editor can undo this as a single change. */
export function naturalColors(look: ChiefLook): ChiefLook {
  const { coat, pattern } = species.get(look.species) ?? defaultChief;
  return { ...look, coat, pattern, eyes: defaultChief.eyes, ...accents };
}
export function normalizeChief(data: unknown): ChiefLook {
  const fields = (data && typeof data === 'object' && !Array.isArray(data) ? data : {}) as Record<string, unknown>;
  const name = Object.hasOwn(fields, 'species') && typeof fields.species === 'string' ? fields.species : defaultChief.species;
  const out = asSpecies(defaultChief, name);
  for (const k of keys(choices)) {
    if (Object.hasOwn(fields, k) && (choices[k] as readonly unknown[]).includes(fields[k])) Object.assign(out, { [k]: fields[k] });
  }
  return out;
}

/** The v1 postcard and photo readers verify the exact bytes of an incoming
 * link, including key order. Absent accents reproduce the original artwork.
 * Keep them absent on the wire unless the user actually chose a dye. */
export function publicLook(look: ChiefLook) {
  const { rightEye, marking, tailDye, ...original } = normalizeChief(look);
  return {
    ...original,
    ...(rightEye === accents.rightEye ? {} : { rightEye }),
    ...(marking === accents.marking ? {} : { marking }),
    ...(tailDye === accents.tailDye ? {} : { tailDye }),
  };
}

export const chiefName = (look: ChiefLook) => look.name + ' ' + look.species;
export function randomChief(random = Math.random): ChiefLook {
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(random() * xs.length)];
  const result = asSpecies(defaultChief, pick([...species.keys()]));
  for (const k of ['name', 'dye', 'eyes', 'hat', 'pose', 'outfit', 'pupil', 'mood', 'scene'] as const)
    Object.assign(result, { [k]: pick<string>(choices[k]) });
  if (random() < .35) result.coat = pick(choices.coat);
  if (random() < .35) result.pattern = pick(choices.pattern);
  if (random() < .25) result.rightEye = pick(choices.eyes.filter(value => value !== result.eyes));
  if (random() < .35) result.marking = pick(choices.eyes);
  if (random() < .35) result.tailDye = pick(choices.eyes);
  return result;
}

/** Local editor preferences. They are not part of ChiefLook or a public postcard. */
export const partTitles = {
  name: 'Nickname', species: 'Species', coat: 'Fur color', pattern: 'Markings',
  marking: 'Mark color', eyes: 'Left eye', rightEye: 'Right eye', pupil: 'Pupils',
  ears: 'Ears', tail: 'Tail', tailDye: 'Tail color', horns: 'Horns', wings: 'Wings',
  dye: 'Fabric color', hat: 'Headwear', outfit: 'Outfit', mood: 'Expression', pose: 'Pose', scene: 'Backdrop',
} satisfies Record<keyof ChiefLook, string>;
export const parts = keys(partTitles);
export const lookGroups = {
  'Full look': parts,
  Wardrobe: ['hat', 'dye', 'outfit'],
  Colors: ['coat', 'pattern', 'marking', 'eyes', 'rightEye', 'pupil', 'tailDye', 'dye'],
  Pose: ['mood', 'pose', 'scene'],
} as const;
export type LookGroup = keyof typeof lookGroups;

export function borrowLook(current: ChiefLook, saved: ChiefLook, group: LookGroup): ChiefLook {
  const next = { ...current };
  for (const k of lookGroups[group]) Object.assign(next, { [k]: saved[k] });
  return next;
}

export function shuffleChief(current: ChiefLook, locks: ReadonlySet<keyof ChiefLook>, random = Math.random): ChiefLook {
  const next = randomChief(random);
  if (locks.has('species')) {
    // Keep the chosen species but let every unlocked feature vary.
    for (const k of ['coat', 'pattern', 'ears', 'tail', 'horns', 'wings'] as const) {
      const options = choices[k];
      Object.assign(next, { [k]: options[Math.floor(random() * options.length)] });
    }
  }
  for (const k of parts) if (locks.has(k)) Object.assign(next, { [k]: current[k] });
  if (parts.some(k => next[k] !== current[k])) return next;
  // A shuffle with just one free option should always do something.
  const k = parts.find(p => !locks.has(p));
  if (k) {
    const alternatives = (k === 'species' ? [...species.keys()] : choices[k]).filter(v => v !== current[k]);
    Object.assign(next, { [k]: alternatives[Math.floor(random() * alternatives.length)] });
  }
  return next;
}

const memory = new Map<string, string>();
function get(key: string): unknown {
  try { return JSON.parse(memory.get(key) ?? localStorage.getItem(key) ?? 'null'); } catch { return null; }
}
function put(key: string, value: unknown): boolean {
  const json = JSON.stringify(value);
  try { localStorage.setItem(key, json); memory.delete(key); return true; }
  catch { memory.set(key, json); return false; }
}
const chiefKey = (id?: string | null) => 'furrency.chief.v1.' + homeKey(id);
export function readLocks(id?: string | null): Set<keyof ChiefLook> {
  const selected = get(chiefKey(id) + '.locks');
  const stored = new Set(Array.isArray(selected) ? selected : []);
  // A pre-split "eyes" lock protected the pair. Store an explicit left-only
  // choice under a distinct local alias, without rewriting existing saves.
  if (stored.has('eyes') && !stored.has('rightEye')) {
    if (parts.every(k => Object.hasOwn(accents, k) || stored.has(k))) return new Set(parts);
    stored.add('rightEye');
  }
  if (stored.has('leftEye')) stored.add('eyes');
  return new Set(parts.filter(k => stored.has(k)));
}
export function saveLocks(selected: ReadonlySet<keyof ChiefLook>, id?: string | null) {
  const names = parts.filter(k => selected.has(k));
  return put(chiefKey(id) + '.locks', names.map(k => k === 'eyes' && !selected.has('rightEye') ? 'leftEye' : k));
}
export const readChief = (id?: string | null) => normalizeChief(get(chiefKey(id)));
export function saveChief(look: ChiefLook, id?: string | null): void { put(chiefKey(id), normalizeChief(look)); }
export function sessionOnly(id?: string | null) {
  const key = chiefKey(id);
  return memory.has(key) || memory.has(key + '.looks') || memory.has(key + '.locks');
}
export const MAX_LOOKS = 12;
export function readLooks(id?: string | null): ChiefLook[] {
  const looks = get(chiefKey(id) + '.looks');
  if (!Array.isArray(looks)) return [];
  // Keep partially readable slots, but never fill a damaged wardrobe with
  // copies of the default Chief or count them as a returning player's save.
  const saved: ChiefLook[] = [];
  for (const item of looks.slice(0, MAX_LOOKS)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const look = normalizeChief(item);
    if (parts.some(k => item[k] === look[k])) saved.push(look);
  }
  return saved;
}
export function saveLooks(looks: ChiefLook[], id?: string | null): boolean {
  return put(chiefKey(id) + '.looks', looks.slice(0, MAX_LOOKS).map(normalizeChief));
}
export function welcomeChief(playerId: string): void {
  if (homeKey(playerId) === 'guest') return;
  if (!get(chiefKey(playerId)) && get(chiefKey())) saveChief(readChief(), playerId);
  if (!get(chiefKey(playerId) + '.looks') && readLooks().length) saveLooks(readLooks(), playerId);
  if (!get(chiefKey(playerId) + '.locks') && readLocks().size) saveLocks(readLocks(), playerId);
}
