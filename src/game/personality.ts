/** Kin dialogue is shared by the Den and the Nook. Variants are selected by
 * play history or by the caller, never by a render or network refresh. */
export type KinCue = 'greet' | 'pet' | 'play' | 'rest' | 'win';
export type BondCue = 'pet' | 'play';
type Lines = readonly [string, string, ...string[]];
interface Voice extends Record<KinCue, Lines> { mood: string }

const voices: Record<number, Voice> = {
  1: {
    mood: 'REGAL',
    greet: ['Behold my courage! Is that a bee?', 'My bravest advisor returns! Stand in front.'],
    pet: ['Lower. Yes. The royal chin.', 'That purr was thunder. Tell everyone.', 'I hereby knight you Sir Scritch.'],
    play: ['I shall face the beast! Toss it gently.', 'I let it escape. A gesture of mercy.', 'Fetch? We call it a royal pursuit.'],
    rest: ['I sleep with both eyes boldly closed.', 'You guard the crown. I’ll guard this pillow.'],
    win: ['A triumph! Did I look brave?', 'I tremble only for dramatic effect.'],
  },
  2: {
    mood: 'DREAMY',
    greet: ['I named a constellation after my lunch.', 'I kept a spot for you on the Big Dipper.'],
    pet: ['That’s the spot where a star fell.', 'My fur’s full of wishes. Pick one.'],
    play: ['One small toss. One giant bear.', 'Whoops. It’s in orbit.'],
    rest: ['Wake me when winter ends on Mars.', 'Hibernating at the speed of light.'],
    win: ['That one’s going in the sky.', 'We left a paw print on the moon!'],
  },
  3: {
    mood: 'WIRED',
    greet: ['Race you to the end of this sen— won!', 'I took the long way back. Twice.'],
    pet: ['How did you catch me?!', 'I can hold still for three whole se—'],
    play: ['Too slow. Throw it yesterday!', 'I caught my tail on the way back.'],
    rest: ['Speed nap. Time me.', 'Running laps in my dreams.'],
    win: ['Did you blink? I’ll do it again!', 'New personal zoom!'],
  },
  4: {
    mood: 'CURIOUS',
    greet: ['Who? Sorry. Occupational hazard.', 'The void finally wrote back. Two stamps!'],
    pet: ['I can turn my own head. Ohhh, there.', 'A fine answer to an ancient itch.'],
    play: ['Where does it go when I blink?', 'The void would like a turn.'],
    rest: ['Lectures resume after sundown.', 'I see all. Except right now.'],
    win: ['Just as the footnotes predicted.', 'I’ll add you to the bibliography.'],
  },
  5: {
    mood: 'SHADY',
    greet: ['Three warrants. One incredibly cute face.', 'If anybody asks, I was here all day.'],
    pet: ['Check your pockets. Heh.', 'Is that a badge? Oh good, a biscuit.'],
    play: ['Quick! Hide the evidence!', 'You throw, I keep. Those are the rules.'],
    rest: ['Under cover. Specifically, a quilt.', 'I plead sleepy.'],
    win: ['That’s gotta be warrant number four.', 'Nice work, accomplice.'],
  },
  6: {
    mood: 'BASHFUL',
    greet: ['⁕ hello ⁕ …was that too loud?', 'I heard your smile from the next cave.'],
    pet: ['Tiny squeak. Big feelings.', 'I folded you a hug. It’s in my wing.'],
    play: ['Ping! There it is! Ping!', 'I’ll catch it upside down.'],
    rest: ['Hanging out with my thoughts.', 'Shh. Even my echo’s asleep.'],
    win: ['Eep! Eep! Eep! That means hooray.', 'My echo is still cheering.'],
  },
  7: {
    mood: 'STATIC',
    greet: ['Touch wood. Or me. Definitely wood first.', 'Listen! Thunder’s trying to keep up.'],
    pet: ['ZAP! Sorry. Dry air.', 'Look, your fur matches mine now!'],
    play: ['Lightning round!', 'Bounced so high it came back wet.'],
    rest: ['Counting sheep. Dodging bolts.', 'A little rain on the roof. Perfect.'],
    win: ['Did you hear the sky clap?', 'That one rattled my ears!'],
  },
  8: {
    mood: 'TENDER',
    greet: ['Mind the daisies. I planted those.', 'I pressed a violet for you. Very gently.'],
    pet: ['A flower behind each ear, please.', 'You found a bee in there? Little darling.'],
    play: ['SOFTLY! …Oh dear. A crater.', 'I’ll plant buttercups in the dent.'],
    rest: ['Dreaming of a very small garden.', 'The poppies and I are nodding off.'],
    win: ['Did the tulips make it?', 'I brought you a bouquet from the rubble.'],
  },
  9: {
    mood: 'STOIC',
    greet: ['What rhymes with forever? Just curious.', 'That poem was in my armor when I got it.'],
    pet: ['Hmph. Your touch, a summer rain… Hmph.', 'Steel yields. A heart revealed. Forget it.'],
    play: ['A perfect arc. Like her smile.', 'No. I did not write a sonnet about it.'],
    rest: ['Roses are red. My eyelids are lead.', 'Dreams are private. So is that notebook.'],
    win: ['Hold the line. Then break it for rhyme.', 'One for the ballads. Anonymous, please.'],
  },
  10: {
    mood: 'PRICKLY',
    greet: ['Sky’s clear. I checked every cloud.', 'Cloud six looks suspiciously like a dog.'],
    pet: ['With the grain! With the grain!', 'You’re getting good at this. Few holes.'],
    play: ['Incoming! …Oh, it’s ours.', 'Anyone got a patch kit?'],
    rest: ['Do clouds dream of us?', 'I’ll take the next watch.'],
    win: ['Airspace secured. Hat missing.', 'Bullseye! From down here, too.'],
  },
  11: {
    mood: 'SPLASHY',
    greet: ['Meet my rock. Also my best friend.', 'My rock asked about you.'],
    pet: ['Oh! A free belly buff!', 'Hold paws so we don’t float apart?'],
    play: ['That skipped six times!', 'My rock wants to play too.'],
    rest: ['Rocked to sleep. Literally.', 'I saved you some kelp blanket.'],
    win: ['High tide, high five!', 'My rock saw the whole thing.'],
  },
  12: {
    mood: 'SALTY',
    greet: ['Pull up an iceberg. I’ve got stories.', 'Ahoy! Where was I? The giant sardine!'],
    pet: ['Comb the whiskers due east.', 'Aye, that’s a seaworthy moustache.'],
    play: ['Thar she bounces!', 'Steady… steady… right in the tusks.'],
    rest: ['Anchors down. Flippers up.', 'Snoring in international waters.'],
    win: ['A tale for the grandpups!', 'I’ll exaggerate only the good bits.'],
  },
  13: {
    mood: 'SNEAKY',
    greet: ['This meeting never happened.', 'I recognized your bubbles.'],
    pet: ['My secret weakness. Classified.', 'I’ll allow it. For research.'],
    play: ['Target acquired. Requesting snacks.', 'Intercepted in deep water.'],
    rest: ['Deep undercover. Deeper asleep.', 'Tell them I’m out to sea.'],
    win: ['No witnesses. Except that clam.', 'Mission accomplished. Eat this note.'],
  },
  14: {
    mood: 'SQUIRRELY',
    greet: ['Found something down there. Don’t ask.', 'You again. Did you tell it my name?'],
    pet: ['Thanks. That’s just dirt. Probably.', 'If I purr, it purrs back.', 'A little left of the hard hat. Lovely.'],
    play: ['Keep it away from the hole!', 'I threw one down. Two came back.', 'It knows how to play fetch now.'],
    rest: ['I’m asleep. I heard nothing.', 'The tapping stopped. Finally.'],
    win: ['We did it. Now seal the tunnel.', 'You felt that too, right?'],
  },
  15: {
    mood: 'FIERY',
    greet: ['Union rule. Overtime costs double.', 'You brought the biscuits for our meeting?'],
    pet: ['Paid chin breaks. We fought for these.', 'Clause seven. Both ears get equal time.', 'My union rep says keep going.'],
    play: ['Tools down. It’s recess!', 'That’s team building. Put it on the clock.', 'Right in the lunch tin!'],
    rest: ['Clocked out. Try the morning shift.', 'Do not disturb. See clause twelve.'],
    win: ['Solidarity! Now who’s got the tea?', 'That’s a wrap. No unpaid encore.'],
  },
  16: {
    mood: 'PROUD',
    greet: ['Three faces. One hat. Tricky.', 'We voted. You’re our favorite.'],
    pet: ['My turn! No, my turn!', 'Ooh. All three of us felt that.'],
    play: ['Heads up! All of them!', 'We called it at the same time.'],
    rest: ['Top bunk snores.', 'Counting stars in shifts.'],
    win: ['A standing ovation from all three!', 'We make quite a team. Plus you.'],
  },
  17: {
    mood: 'QUIET',
    greet: ['I turned the world down a bit.', 'Come sit in the quiet with me.'],
    pet: ['My craters have dimples now.', 'Even the tide sighed.'],
    play: ['Shhh… boing.', 'That almost left my orbit.'],
    rest: ['Just a sliver of sleep.', 'Gone dark. Back in a phase.'],
    win: ['A very small, very proud woo.', 'Listen to that beautiful silence.'],
  },
  18: {
    mood: 'COZY',
    greet: ['Shoes off. Just swept the tunnel.', 'Your slippers are still by the door.'],
    pet: ['You polished my doorstep!', 'Mind the moss. It tickles.'],
    play: ['Down the hall, past the pantry!', 'It’s under the couch. Again.'],
    rest: ['Tucked under a hill.', 'The whole house just yawned.'],
    win: ['Everyone home for soup!', 'I put the good doormat out.'],
  },
  19: {
    mood: 'POINTY',
    greet: ['Hugs available at your own risk.', 'I grew a soft spot. Want to see?'],
    pet: ['Careful… hey, you found it!', 'Aww. I’m sprouting.'],
    play: ['Pop! Was that expensive?', 'Let’s try a wooden one.'],
    rest: ['Dreaming of felt mittens.', 'Pruned and tucked in.'],
    win: ['I made my point.', 'Sharp work, chief!'],
  },
  20: {
    mood: 'BRIGHT',
    greet: ['Is my good side glowing?', 'I’ve been practicing my sparkle.'],
    pet: ['Rub until shiny!', 'You can see your face in me!'],
    play: ['Disco mode!', 'Sparkle chase!'],
    rest: ['Dimmer switch, please.', 'Night-light duty.'],
    win: ['Look at us shine!', 'That deserves extra glitter.'],
  },
  21: {
    mood: 'WARM',
    greet: ['Thump thump. That’s hello.', 'I know those footsteps by heart.'],
    pet: ['Did I just skip a beat?', 'You make my whole day warmer.'],
    play: ['Catch it on the upbeat!', 'One, two, thump!'],
    rest: ['Humming myself a lullaby.', 'Slow and steady.'],
    win: ['My heart grew a whole size!', 'Thump! Thump! Take a bow!'],
  },
  22: {
    mood: 'SUNNY',
    greet: ['I grew some shade just for you.', 'Welcome back, little sapling.'],
    pet: ['That went all the way to my roots!', 'My leaves are clapping.'],
    play: ['I’m going out on a limb here!', 'That shook my apples loose.'],
    rest: ['Wake me at first light.', 'The birds are tucked in.'],
    win: ['A good day for growing!', 'You earned a sunny spot.'],
  },
};

const visitor: Voice = {
  mood: 'CURIOUS',
  greet: ['Hi, chief!', 'There you are!'], pet: ['Ahhh, perfect.', 'More, please!'],
  play: ['Catch!', 'Another round?'], rest: ['Five more minutes.', 'Zzz…'], win: ['We did it!', 'High paw!'],
};
export function kinLine(type: number, cue: KinCue, variant = 0): string {
  const lines = (voices[type] ?? visitor)[cue];
  return lines[Number.isFinite(variant) ? Math.abs(Math.trunc(variant)) % lines.length : 0];
}

export function kinMood(type: number, cue: KinCue) {
  switch (cue) {
    case 'win': return 'PROUD';
    case 'pet': return 'LOVED';
    case 'play': return 'GIDDY';
    case 'rest': return 'SLEEPY';
    default: return (voices[type] ?? visitor).mood;
  }
}

// Only a memory, never a record of victories, payouts or current unit status.
const deeds = {
  MsgStructBuildComplete: 'my first call',
  MsgStructOreMinerComplete: 'our last dig',
  MsgStructOreRefineryComplete: 'our last forge',
  MsgStructMove: 'our last leap',
  MsgStructAttack: 'our last pounce',
  MsgStructDefenseSet: 'guard duty',
  MsgStructStealthActivate: 'going undercover',
  MsgPlanetExplore: 'finding our Den',
  MsgFleetMove: 'leading our prowl',
  MsgPlanetRaidComplete: 'bringing the pack home',
} as const;
export interface KinMemory { pet: number; play: number; height: number; deed: string }
export function kinMemory(value?: unknown): KinMemory {
  const raw = value as Partial<KinMemory> | null;
  const count = (n?: number) => n && Number.isSafeInteger(n) && n > 0 ? n : 0;
  const height = count(raw?.height);
  const deed = height && Object.values<string>(deeds).find((d) => d === raw?.deed);
  return { pet: count(raw?.pet), play: count(raw?.play), height: deed ? height : 0, deed: deed || '' };
}

interface Receipt {
  status: string;
  playerId?: string;
  height?: number;
  msgs: { typeUrl: string; value: Record<string, unknown> }[];
  events?: { type: string; data: unknown }[];
}

// A newer King can occupy the same throne. Only the leader identified in
// this order's own receipt can remember the expedition.
function leaderOf(job: Receipt, name: string, value: Record<string, unknown>) {
  const events = job.events;
  if (!Array.isArray(events)) return;
  const details = (type: string) => events.filter(e => e?.type === type && e.data && typeof e.data === 'object')
    .map(e => e.data as Record<string, unknown>);
  const exploring = name === 'MsgPlanetExplore', leaving = name === 'MsgFleetMove';
  const fleets = details('EventFleet').filter(f => f.owner === job.playerId &&
    typeof f.id === 'string' && /^9-[1-9]\d*$/.test(f.id) && (exploring || f.id === value.fleetId));
  if (fleets.length !== 1) return;
  const f = fleets[0];
  if (f.status !== (leaving ? 'away' : 'onStation')) return;
  if (exploring) return value.playerId === job.playerId ? f.commandStruct : undefined;
  const raids = details('EventRaid').filter(r => r.fleetId === f.id);
  if (raids.length !== 1 || raids[0].status !== (leaving ? 'initiated' : 'raidSuccessful')) return;
  if (leaving && (!value.destinationLocationId || raids[0].planetId !== value.destinationLocationId)) return;
  return f.commandStruct;
}

/** A later receipt may arrive first. Remember a confirmed deed at most once,
 * on the acting kin only, regardless of how often the den is visited. */
export function recallDeeds(job: Receipt, playerId: string, memoryFor: (unit: string) => KinMemory | null) {
  if (job.status !== 'success' || !playerId || job.playerId !== playerId || !job.height || !Number.isSafeInteger(job.height)) return [];
  const changed: string[] = [];
  for (const { typeUrl, value } of job.msgs) {
    const name = typeUrl.slice(typeUrl.lastIndexOf('.') + 1) as keyof typeof deeds;
    if (!Object.hasOwn(deeds, name)) continue;
    const actor = name === 'MsgStructAttack' ? value.operatingStructId :
      name === 'MsgStructDefenseSet' ? value.defenderStructId :
      name === 'MsgPlanetExplore' || name === 'MsgFleetMove' || name === 'MsgPlanetRaidComplete'
        ? leaderOf(job,name,value) : value.structId;
    if (typeof actor !== 'string') continue;
    const memory = memoryFor(actor);
    if (!memory || memory.height >= job.height) continue;
    memory.height = job.height;
    memory.deed = deeds[name];
    changed.push(actor);
  }
  return changed;
}
