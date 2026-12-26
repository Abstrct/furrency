import { favors } from './favors';
import type { Home } from './home';
import type { Memory } from './book';
import { beastName } from '../lore';

// Each ribbon unlocks the next scene after the favor, with the prop the
// player actually offered. The Chief speaks first and the pal answers.
const after: Record<number, [string, string, string, string]> = {
  1:  ['The crown’s still asleep?', 'I tried a royal fanfare.', 'ZZZ!', 'Now the trumpets need a nap.'],
  2:  ['What was your half of the wish?', 'Half a sandwich.', 'POOF!', 'You wished for the other half?!'],
  3:  ['How long is that scarf?', 'One lap around the moon.', 'ZIP!', 'Make that two. I missed a stitch.'],
  4:  ['Did the library forgive you?', 'They gave me a job.', 'STAMP!', 'I’m in charge of late fees.'],
  5:  ['Why are we circling the block?', 'My driver forgot the way.', 'BLUB!', 'Every three seconds.'],
  6:  ['Do we have a band name?', 'I thought of one in the cave.', 'ECHO!', 'My echo thought of it too.'],
  7:  ['Where’s the end of our rainbow?', 'I left it on your doorstep.', 'DING!', 'Wipe your paws. The blue’s wet.'],
  8:  ['How many bees came to lunch?', 'One for every petal.', 'BUZZ!', 'And one just to hug my nose.'],
  9:  ['Another poem for the fern?', 'A short one. Eighty verses.', 'RUSTLE!', 'It’s waving for an encore.'],
  10: ['Who won the staring contest?', 'I did. Then it winked.', 'HA!', 'And now it wants a rematch.'],
  11: ['How was the family reunion?', 'My rock brought a cousin home.', 'CLACK!', 'A chip off the old block.'],
  12: ['You shook the whole winter out!', 'Good. It’s perfect out here.', 'BRRR!', 'Want to build a snow walrus?'],
  13: ['Are your spies still undercover?', 'Very. We lost the whole team.', 'POP!', 'Oh. They grew back overnight.'],
  14: ['The tunnel’s glowing again.', 'I left the lantern down there.', 'CLICK!', 'I didn’t switch it on.'],
  15: ['Is our tea break over?', 'Not until the last drop.', 'GLUG!', 'Union rule. Unlimited refills.'],
};

export function ribbonStories(home: Home) {
  return home.ribbons.slice().reverse().flatMap(kin => {
    const favor = favors[kin], lines = after[kin];
    return favor && lines ? [{ key: 'favor-' + kin, title: favor.title, kin, gift: favor.prop, lines }] : [];
  });
}

export type Section = 'all' | 'pals' | 'raids';
interface Spine { key: string; title: string; stamp: string; kin: number; lead: number; memory?: Memory }

const normalize = (s: string) => s.toLowerCase().replace(/[#,.’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** No account IDs or other private data in the index. Beat numbers can
 * be pasted straight from the printed page, e.g. “Beat #1,234,567”. */
export function shelfIndex<T extends Spine>(issues: readonly T[]) {
  const rows = issues.map(issue => {
    const m = issue.memory;
    const raids = m?.kind === 'raid';
    const pals = !m && (issue.key === 'meet' || issue.key === 'toss' || issue.key.startsWith('gift-') || issue.key.startsWith('favor-'));
    const text = normalize([issue.title, issue.stamp, beastName(issue.kin), issue.lead ? beastName(issue.lead) : '',
      m ? 'beat ' + m.height : '', raids ? m.seized + (m.seized === 1 ? ' shard' : ' shards') + (m.seized ? '' : ' empty') : ''].join(' '));
    return { issue, raids, pals, text };
  });
  return (section: Section, query: string) => {
    const words = normalize(query).split(/\s+/);
    const beat = /^(?:beat )?(\d+)$/.exec(normalize(query))?.[1];
    return rows.filter(row => (section === 'all' || row[section]) && (beat
      ? row.issue.memory?.height.toString() === beat
      : words.every(word => /^\d+$/.test(word) ? row.text.split(' ').includes(word) : row.text.includes(word)))).map(row => row.issue);
  };
}
