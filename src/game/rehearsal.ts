/** A paper Den. Each position describes a single fictional resource,
 * so even Undo across a payout can never duplicate it. No clock or store. */
export type Page =
  | 'wake' | 'early' | 'dig1' | 'dig2' | 'dig3' | 'outing' | 'stolen' | 'guard'
  | 'forge1' | 'forge2' | 'forge3' | 'forge4' | 'forge5' | 'forge6' | 'finale';

export type Move = 'mole' | 'badger' | 'dig' | 'dug' | 'guard' | 'chase' | 'forge' | 'paid'
  | 'jump' | 'finish' | 'undo' | 'restart';

type Stock = 'buried' | 'exposed' | 'lost' | 'alpha';
interface Panel {
  title: string;
  story: string;
  stock: Stock;
  digs: number;
  forges: number;
  next: Partial<Record<Move, Page>>;
}

const chapters: Record<Page, Panel> = {
  wake: {
    title:'Who wakes first?',
    story:'Turn one buried shard into Alpha. In this sample, each wake plays a whole day.',
    stock:'buried', digs:0, forges:0, next:{mole:'dig1', badger:'early', jump:'outing'},
  },
  early: {
    title:'No shard, no shift!',
    story:'Badger says, “I can’t forge dirt. Ask Mole to dig up a shard. I’ll supervise from bed.”',
    stock:'buried', digs:0, forges:0, next:{mole:'dig1', jump:'outing'},
  },
  dig1: {
    title:'First dig!',
    story:'Mole says, “Wake me three days in a row. Today I found a spoon. Don’t ask what it was in.”',
    stock:'buried', digs:1, forges:0, next:{dig:'dig2', jump:'outing'},
  },
  dig2: {
    title:'Something shiny…',
    story:'Two digs counted. Wake Mole again tomorrow. Miss a day and the run can start over.',
    stock:'buried', digs:2, forges:0, next:{dig:'dig3', jump:'outing'},
  },
  dig3: {
    title:'Three digs in!',
    story:'All three steps counted. The shard stays underground until the dig payout is confirmed.',
    stock:'buried', digs:3, forges:0, next:{dug:'outing'},
  },
  outing: {
    title:'A pie comet!',
    story:'Dig paid! Ferret wants to chase a flying pie. Raiders could snatch the exposed shard while you’re out.',
    stock:'exposed', digs:3, forges:0, next:{guard:'guard', chase:'stolen'},
  },
  stolen: {
    title:'Just crumbs!',
    story:'Your pack caught the pie. A raider took the shard. Only this rehearsal lets you undo a raid.',
    stock:'lost', digs:3, forges:0, next:{},
  },
  guard: {
    title:'King on watch!',
    story:'At home your pack can fight off raiders. Wake Badger to start turning the exposed shard into Alpha.',
    stock:'exposed', digs:3, forges:0, next:{badger:'forge1'},
  },
  forge1: {
    title:'Fire it up!',
    story:'Badger says, “Six daily forges in a row. One per day. My contract is very clear about overtime.”',
    stock:'exposed', digs:3, forges:1, next:{forge:'forge2',finish:'forge6'},
  },
  forge2: {
    title:'Twice as hot!',
    story:'Two steps counted. The shard is still exposed. Keep your pack close while Badger works.',
    stock:'exposed', digs:3, forges:2, next:{forge:'forge3',finish:'forge6'},
  },
  forge3: {
    title:'Halfway there!',
    story:'Badger says, “Three more days. No, I can’t pay you half an Alpha now. I checked.”',
    stock:'exposed', digs:3, forges:3, next:{forge:'forge4',finish:'forge6'},
  },
  forge4: {
    title:'Steady glow',
    story:'Four steps counted. In a real Den, keep the tab open while your device runs a Howl.',
    stock:'exposed', digs:3, forges:4, next:{forge:'forge5',finish:'forge6'},
  },
  forge5: {
    title:'Last stretch!',
    story:'Five steps counted. The shard can still be stolen. Wake Badger for the final day.',
    stock:'exposed', digs:3, forges:5, next:{forge:'forge6'},
  },
  forge6: {
    title:'Six for six!',
    story:'The last forge step counted. Wait for the payout to confirm before calling that shard safe.',
    stock:'exposed', digs:3, forges:6, next:{paid:'finale'},
  },
  finale: {
    title:'Alpha secured!',
    story:'Forge paid! Raiders can’t snatch Alpha. This sample coin stays here. Your real Den is unchanged.',
    stock:'alpha', digs:3, forges:6, next:{jump:'outing'},
  },
};

export interface Trial {
  readonly page: Page;
  readonly past: readonly Page[];
}

export function begin(): Trial { return { page:'wake', past:[] }; }

export function describe({ page }: Trial) {
  const { stock, digs, forges, title, story } = chapters[page];
  return { title, story, day: Math.max(1, digs + forges), digs, forges,
    buried: Number(stock === 'buried'), exposed: Number(stock === 'exposed'),
    alpha: Number(stock === 'alpha'), lost: Number(stock === 'lost') };
}

/** A shortcut is one reversible choice. Jumping back to the outing
 * replaces the old branch instead of building up a loop of past endings. */
export function advance(trial: Trial, move: Move): Trial {
  if (move === 'restart') return begin();
  const past = trial.past;
  if (move === 'undo') return past.length ? { page: past[past.length - 1], past: past.slice(0, -1) } : trial;
  const next = chapters[trial.page].next;
  if (!Object.hasOwn(next, move)) return trial;
  const page = next[move]!;
  if (move === 'jump' && past.includes('outing')) return { page, past: past.slice(0, past.indexOf('outing')) };
  return { page, past: [...past, trial.page] };
}
