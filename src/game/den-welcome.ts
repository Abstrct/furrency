import type { Home } from './home';
import { kinLine, type KinMemory } from './personality';

/** Only pick a returning pal when the preview opens. Another tab gaining
 * a heart must never change the button under a guest's thumb. */
export function denHost(home: Home, cast: readonly number[]) {
  if (cast.includes(home.companion) && home.hearts[home.companion]) return home.companion;
  return cast.reduce((best, id) => home.hearts[id] > home.hearts[best] ? id : best, cast[0]);
}

// Little callbacks to things that actually happened on this device.
export function denHello(type: number, home: Home, memory: KinMemory) {
  const count = home.hearts[type] ?? memory.pet + memory.play;
  if (home.firstToss?.kin === type) {
    const score = home.firstToss.score;
    if (type === 1) return score === 15 ? 'Our perfect first game! A royal record.' : 'Our first game made a comic! How’s my mane?';
    if (type === 14) return 'Our first game’s in print. It wants a copy.';
    if (type === 15) return 'That comic of us? I read it on every break.';
    return score === 15 ? 'We caught a perfect 15 on our very first try!' : 'Our first game made a comic! Read it again?';
  }
  if (count >= 7) {
    if (type === 1) return 'My most trusted advisor! Bee patrol again?';
    if (type === 14) return 'It asked for you by name this time.';
    if (type === 15) return 'You’re on the roster for tea and biscuits.';
  }
  if (memory.play && !memory.pet) {
    if (type === 1) return 'I’ve trained since our last toss. Be gentle.';
    if (type === 14) return 'That ball came back with a tiny note.';
    if (type === 15) return 'Another round? It’s still my break.';
  }
  return kinLine(type, 'greet', count ? 1 : 0);
}

const buzzLines: Record<number, readonly string[]> = {
  1: ['A bee! Quick, look brave for me.', 'She’s just here to pollinate the crown.', 'I name thee Dame Bumble. No stinging.'],
  14: ['She came out of the hole. With a map.', 'Wait. That’s the sound I heard down there.', 'She won’t talk about it either.'],
  15: ['That’s our union rep. Busy lady.', 'She’s asking for longer flower breaks.', 'Motion passed. Tea with honey!'],
};
export function beeLine(type: number, visit: number) {
  const lines = buzzLines[type] ?? buzzLines[1];
  return lines[visit % lines.length];
}

/** A first step in the voice of the selected Kin. Don't invite an action
 * while a wake is already on its way, or a daily job is blocked. */
export function firstDeed(type: number, awake: boolean, blocked: boolean) {
  if (!awake && blocked) return '';
  switch (type) {
    case 1: return awake ? 'Scout in Hunt. When you send the pack, I go too!' : 'Wake me to lead the pack. Bring my mane brush.';
    case 14: return awake ? 'Keep Howl on for my dig. Ignore the tapping.' : 'Wake me for a daily dig. No questions.';
    case 15: return awake ? 'Keep Howl on for my shift. Tea at the bell.' : 'Wake me to forge a shard. One shift a day.';
    default: return '';
  }
}
