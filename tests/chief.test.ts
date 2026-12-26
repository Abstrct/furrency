import { ok, done } from './check';
import {
  asSpecies, chiefName, choices, defaultChief, MAX_LOOKS, normalizeChief, randomChief, readChief, readLooks,
  saveChief, saveLooks, sessionOnly, species, welcomeChief, type ChiefLook,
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

const data = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => data.set(k, v),
} });
saveChief(bilby);
saveLooks(Array(MAX_LOOKS + 3).fill(bilby));
ok(same(readChief(), bilby) && same(readChief('1-9'), defaultChief) && readLooks().length === MAX_LOOKS, 'guest and player storage are separate and bounded');
welcomeChief('1-9');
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
