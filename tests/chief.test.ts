import { ok, done } from './check';
import {
  asSpecies, chiefName, choices, defaultChief, MAX_LOOKS, normalizeChief, randomChief, readChief, readLooks,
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
const prism: ChiefLook = { ...bilby, hat: 'Witch', outfit: 'Poncho', pattern: 'Dapple', pose: 'Tilt' };
ok(same(borrowLook(defaultChief, prism, 'Wardrobe'), { ...defaultChief, hat: prism.hat, outfit: prism.outfit }) &&
  same(borrowLook(defaultChief, prism, 'Pose'), { ...defaultChief, pose: prism.pose }) &&
  same(borrowLook(defaultChief, prism, 'Colors'), { ...defaultChief, coat: prism.coat, pattern: prism.pattern }) &&
  same(borrowLook(defaultChief, prism, 'Full look'), prism), 'saved looks mix without replacing unrelated parts');

const data = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => data.set(k, v),
} });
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
data.set('furrency.chief.v1.1-9', '{');
ok(same(readChief('1-9'), defaultChief), 'malformed storage is recoverable');
Object.defineProperty(globalThis, 'localStorage', { get() { throw new Error('blocked'); } });
saveChief(bilby, '1-10');
ok(sessionOnly('1-10') && same(readChief('1-10'), bilby), 'storage failure keeps the studio usable for this session');
done('chief');
