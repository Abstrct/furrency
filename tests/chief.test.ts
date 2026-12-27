import { ok, done } from './check';
import { oldChief } from './legacy-chief';
import {
  asSpecies, chiefName, choices, defaultChief, dyes, MAX_LOOKS, naturalColors, normalizeChief, randomChief, readChief, readLooks,
  borrowLook, parts, readLocks, saveChief, saveLocks, saveLooks, sessionOnly, shuffleChief,
  species, welcomeChief, type ChiefLook,
} from '../src/game/chief';

const same = (a: ChiefLook, b: ChiefLook) => JSON.stringify(a) === JSON.stringify(b);
ok(species.size >= 200 && species.has('Pudu') && species.has('Kākāpō'), 'the catalog includes uncommon species');
ok([...species].every(([name, traits]) => name === traits.species && same(asSpecies(defaultChief, name), normalizeChief({ species: name }))), 'species defaults round-trip');
const bilby = asSpecies(defaultChief, 'Bilby');
ok(bilby.ears === 'Tall' && bilby.name === 'Comet' && bilby.hat === 'Goggles', 'changing species retains the wardrobe and nickname');
const bad = normalizeChief(JSON.parse('{"species":"yikes","name":"<img>","pose":"anything","coat":"Jade","hat":"__proto__","url":"https://example.org"}'));
ok(chiefName(bad) === 'Comet Red panda' && bad.hat === 'Goggles' && bad.coat === 'Jade' && !('url' in bad), 'visitor text and unknown keys cannot leak into a look');
ok(defaultChief.coat === 'Ember' && same(normalizeChief(null), defaultChief) && same(normalizeChief([]), defaultChief), 'untrusted input cannot mutate the defaults');
ok(Object.entries(choices).every(([key, items]) => items.every(value => normalizeChief({ [key]: value })[key as keyof ChiefLook] === value)), 'every customization survives sharing');
const oldLook: ChiefLook = { ...oldChief, rightEye:'Match', marking:'Natural', tailDye:'Natural' };
ok(same(normalizeChief(oldChief),oldLook) && same(normalizeChief(Object.create(oldChief)),defaultChief),
  'old looks get matching eyes and natural markings and tail without accepting inherited fields');
const colors = Object.keys(dyes);
ok(['Comet','Swoop','Constellation','Petals'].join() === choices.pattern.slice(-4).join() &&
  choices.rightEye.join() === ['Match',...colors].join() &&
  [choices.marking,choices.tailDye].every(values => values.join() === ['Natural',...colors].join()),
  'the new accents offer exactly the named dyes plus their original appearance');
const nebula: ChiefLook = { ...oldLook, pattern:'Constellation', rightEye:'Soda', marking:'Snow', tailDye:'Sun',
  ears:'None', wings:'Sprite', tail:'Fin', horns:'Ram' };
ok([...species].every(([name, { coat, pattern }]) => {
  const recolored = { ...nebula, species:name };
  const restored = naturalColors(recolored);
  return same(restored, { ...recolored, coat, pattern, eyes:'Pool', rightEye:'Match', marking:'Natural', tailDye:'Natural' }) &&
    same(naturalColors(restored),restored) && recolored.marking === 'Snow';
}), 'natural colors restores each species without replacing anatomy, outfit, expression, pupil or scene');
const changed = asSpecies(nebula,'Tree frog');
const grown = asSpecies(changed,'Wolf');
ok(changed.tail === 'None' && grown.tail === 'Brush' && grown.tailDye === 'Sun' && grown.marking === 'Snow' &&
  grown.eyes === 'Violet' && grown.rightEye === 'Soda', 'explicit dyes survive changing species even while a feature is hidden');
ok([0, .42, .999].every(n => {
  const random = randomChief(() => n);
  return same(random, normalizeChief(random)) && species.has(random.species);
}), 'shuffle stays inside the catalog');
ok(parts.every(part => {
  const locks = new Set(parts.filter(k => k !== part));
  const next = shuffleChief(defaultChief, locks, () => 0);
  return next[part] !== defaultChief[part] && [...locks].every(k => next[k] === defaultChief[k]) &&
    same(next, normalizeChief(next));
}), 'single unlocked part always changes and all locked parts survive shuffling');
ok(same(shuffleChief(bilby, new Set(parts)), bilby), 'locking every part disables randomization');
const favorite = new Set<keyof ChiefLook>(['eyes','rightEye','marking','pattern','tailDye']);
ok([0,.24,.35,.91].every(n => {
  const spin = shuffleChief(nebula, favorite, () => n);
  return [...favorite].every(k => spin[k] === nebula[k]) && !same(spin,nebula);
}), 'a favorite pattern and all three new colors can stay on through a random roll');
const rolled = randomChief(() => 0);
ok(rolled.rightEye !== 'Match' && rolled.marking !== 'Natural' && rolled.tailDye !== 'Natural', 'new dyes can appear in a random roll');
const prism: ChiefLook = { ...bilby, hat: 'Witch', outfit: 'Poncho', pattern: 'Dapple', pose: 'Tilt' };
ok(same(borrowLook(defaultChief, prism, 'Wardrobe'), { ...defaultChief, hat: prism.hat, outfit: prism.outfit }) &&
  same(borrowLook(defaultChief, prism, 'Pose'), { ...defaultChief, pose: prism.pose }) &&
  same(borrowLook(defaultChief, prism, 'Colors'), { ...defaultChief, coat: prism.coat, pattern: prism.pattern }) &&
  same(borrowLook(defaultChief, prism, 'Full look'), prism), 'saved looks mix without replacing unrelated parts');
ok(same(borrowLook(bilby, nebula, 'Colors'), { ...bilby, coat:'Cocoa', pattern:'Constellation', marking:'Snow',
    eyes:'Violet', rightEye:'Soda', tailDye:'Sun', pupil:'Spark', dye:'Midnight' }) &&
  same(borrowLook(bilby, nebula, 'Pose'),{ ...bilby, pose:'Paws up', mood:'Blep', scene:'Sakura' }) &&
  same(borrowLook(bilby, nebula, 'Wardrobe'),{ ...bilby, hat:'Top hat', outfit:'Explorer', dye:'Midnight' }) &&
  same(borrowLook(bilby, nebula, 'Full look'),nebula), 'borrowing colors includes accents without replacing the body or nickname');

const data = new Map<string, string>();
let full = false;
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => { if (full) throw Error('Quota'); data.set(k, v); },
} });
const key = 'furrency.chief.v1.guest';
data.set(key+'.looks', JSON.stringify([null, 8, [], {}, {name:'<img>'}, {species:'Bilby',eyes:'bad'}]));
ok(readLooks().length===1 && same(readLooks()[0],bilby), 'damaged slots cannot fill a wardrobe with defaults or erase recoverable choices');
data.set(key+'.locks', JSON.stringify(Object.keys(oldChief)));
ok(readLocks().size===parts.length, 'Lock all from an old editor still protects the entire look');
for (const field of ['eyes','rightEye'] as const) {
  saveLocks(new Set([field]));
  const only=readLocks();
  ok(only.size===1 && only.has(field), 'a new independent '+field+' lock round-trips');
}
const matched = shuffleChief(oldLook,readLocks(),()=>0);
ok(matched.rightEye==='Match' && matched.eyes!==oldLook.eyes, 'locking the Match setting keeps following a new left color');
saveLocks(new Set(['species']));
ok(data.get(key+'.locks')==='["species"]', 'ordinary locks still use the same compact array format');
const closet = Array.from({length:MAX_LOOKS}, (_,i)=>({...oldChief, name:choices.name[i]}));
data.set(key, JSON.stringify(oldChief));
data.set(key+'.looks',JSON.stringify(closet));
data.set(key+'.locks','["species","eyes","pupil","tail","pose"]');
const before = JSON.stringify([...data]);
const clothes = readLooks();
ok(same(readChief(),oldLook) && clothes.length===MAX_LOOKS &&
  closet.every((slot,i)=>same(clothes[i],{...oldLook,name:slot.name})) &&
  readLocks().size===6 && readLocks().has('eyes') && readLocks().has('rightEye') && before===JSON.stringify([...data]),
  'a full wardrobe and locks from before the color editor open without writing over the save');
clothes[2] = nebula;
saveChief(nebula); saveLocks(favorite); saveLooks(clothes);
welcomeChief('1-59');
ok(same(readChief('1-59'),nebula) && same(readLooks('1-59')[2],nebula) &&
  [...favorite].every(k=>readLocks('1-59').has(k)) && same(normalizeChief(JSON.parse(data.get(key)!)),nebula),
  'a first Paw keeps the worn look, independent locks and all saved slots');
saveChief(bilby);
saveLocks(new Set(['name', 'coat']));
ok(readLocks().size === 2 && !readLocks('1-9').size && !('locks' in readChief()), 'locks stay out of public looks and other accounts');
saveLooks(Array(MAX_LOOKS + 3).fill(bilby));
ok(same(readChief(), bilby) && same(readChief('1-9'), defaultChief) && readLooks().length === MAX_LOOKS, 'guest and player storage are separate and bounded');
welcomeChief('1-9');
ok(readLocks('1-9').has('coat'), 'the new Chief inherits guest locks');
data.set('furrency.chief.v1.1-9.locks', '["bogus","hat","hat",null]');
ok(readLocks('1-9').size === 1 && readLocks('1-9').has('hat'), 'lock preferences reject unknown fields and duplicates');
ok(same(readChief('1-9'), bilby) && readLooks('1-9').length === MAX_LOOKS, 'new Chief can carry guest presets forward');
saveChief(defaultChief, '1-9');
welcomeChief('1-9');
ok(same(readChief('1-9'), defaultChief) && same(readChief(), bilby), 'existing profile is never overwritten on welcome');
welcomeChief('1-59');
ok(same(readChief('1-59'),nebula) && same(readLooks('1-59')[2],nebula) && readLocks('1-59').has('tailDye'),
  'subsequent guest changes leave both profiles untouched');
full = true;
ok(!saveLocks(favorite) && !saveLooks(clothes) && sessionOnly() && !sessionOnly('1-59') &&
  readLocks().has('rightEye') && same(readLooks()[2],nebula), 'failed writes keep slots and locks in this tab and flag the affected profile');
full = false;
saveChief(bilby);
ok(sessionOnly() && saveLocks(favorite) && sessionOnly() && saveLooks(clothes) && !sessionOnly(),
  'one successful save cannot hide a different unsaved setting');
data.set('furrency.chief.v1.1-9', '{');
ok(same(readChief('1-9'), defaultChief), 'malformed storage is recoverable');
Object.defineProperty(globalThis, 'localStorage', { get() { throw new Error('blocked'); } });
saveChief(bilby, '1-10');
ok(sessionOnly('1-10') && same(readChief('1-10'), bilby), 'storage failure keeps the studio usable for this session');
done('chief');
