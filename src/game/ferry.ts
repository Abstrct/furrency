/** Ferry tickets contain only public, fixed routes. In particular, opening a
 * saved duel goes through the Cup's own Resume button. No moves, names,
 * Chief ids, camera settings or invitation tokens travel with the ferry. */
import { beastName } from '../lore';
import type { GlyphName } from '../ui/glyphs';
import { iceDraft } from './icebox-storage';
import { cupStanding } from './cup-shelf';
import { homeKey, newHome, readHome } from './home';
import { errands } from './invitations';
import { readFestival, type Festival } from './lantern';
import { capers } from './practice';

export const ports = ['nook','studio','lantern','cup','arcade','practice','den'] as const;
export type Port = typeof ports[number];
export type FerryLink = {
  label: string;
  href: string;
  kind: 'solo' | 'link' | 'live';
  icon: GlyphName;
};
type Stop = { name:string; fox:string; links:readonly FerryLink[] };
export type FerryStatus = {
  pal: number;
  lit: boolean;
  trophy: boolean;
  hints: Record<Port,string>;
  next: { port:Port; link:FerryLink; reason:string } | null;
};

const ticket = (label:string, href:string, icon:GlyphName, kind:FerryLink['kind']='solo'): FerryLink =>
  ({label,href,icon,kind});

export const directory: Record<Port,Stop> = {
  nook: {
    name:'Nook', fox:'A ball of yarn followed me home!',
    links:[
      ticket('My Nook','#/nook','nook'),
      ticket('Play catch','#/nook/catch','fur'),
      ticket('Pal’s favor','#/nook/favor','ribbon'),
      ticket('Comic book','#/book','book'),
      ticket('Passport','#/passport','roam'),
    ],
  },
  studio: {
    name:'Studio', fox:'Get my good side, the one with the tail!',
    links:[
      ticket('Wardrobe','#/chief','shirt'),
      ticket('Masquerade','#/masquerade','play'),
      ticket('Stickers','#/stickers','star'),
      ticket('Double Take','#/pairs/sample','camera'),
      ticket('Postcards','#/nook/post','letter','link'),
    ],
  },
  lantern: {
    name:'Lantern Night', fox:'Let’s give the stars a night off.',
    links:[
      ticket('Lantern Night','#/lantern','sun'),
      ...errands.map(e=>ticket(e.place,'#/lantern/'+e.id,e.emblem)),
    ],
  },
  cup: {
    name:'Moonberry Cup', fox:'I polish that trophy with a spoon.',
    links:[ticket('Moonberry Cup','#/cup','king')],
  },
  arcade: {
    name:'Arcade', fox:'Try beating my tail at Shard Rush!',
    links:[
      ticket('Arcade','#/arcade','arcade'),
      ticket('Star Curling','#/curling','star'),
      ticket('Shard Rush','#/rush','shard'),
      ticket('Legal Delivery','#/delivery','sky'),
      ticket('Bouquet','#/flowers','sun'),
      ticket('Lunch Break','#/arcade/lunch','feed'),
      ticket('Goes Too Deep','#/arcade/mole','dig'),
    ],
  },
  practice: {
    name:'Practice', fox:'I lost three sandwiches to a raid.',
    links:[
      ticket('Raid practice','#/practice','pounce'),
      ticket('Dig & Forge','#/rehearsal','forge'),
      ticket('Kin bestiary','#/kin','kin'),
      ticket('Test matchup','#/kin/spar','prowl'),
      ticket('How to Play','#/glyphs','glyph'),
    ],
  },
  den: {
    name:'Den', fox:'Sun Lion thinks the dock is his rug.',
    links:[
      ticket('Den','#/den','den','live'),
      ticket('Hunt','#/hunt','hunt','live'),
      ticket('Prowl','#/prowl','prowl','live'),
      ticket('Glow','#/glow','glow','live'),
    ],
  },
};

/** A suggestion, never a sequence of gates. */
export const firstTrip: readonly Port[] = ['nook','arcade','lantern'];

function kinName(id:number) {
  return beastName(id).toLowerCase().replace(/\b[a-z]/g, letter=>letter.toUpperCase());
}

/** Each lookup takes the active profile explicitly. An invalid profile must
 * not fall through to the guest's progress. The stores retain tab-only edits
 * when storage fills up, and verify saved Cup moves before awarding a win. */
export function ferryStatus(player?:string|null): FerryStatus {
  const scope = homeKey(player);
  const known = player == null || scope === player;
  const home = known ? readHome(player) : newHome();
  const { invited, stars }: Pick<Festival,'invited'|'stars'> = known ? readFestival(player) : { invited:[], stars:[0,0,0] };
  const cup = known ? cupStanding(player) : { won:0, medals:0, resume:undefined, next:0, improve:-1 };
  const skating=known && iceDraft(player);
  const pal = home.companion;
  const count = invited.length;
  const lit = count === errands.length, trophy = cup.won === 6;
  const total = stars.reduce((n,s)=>n+s,0);
  const hints: Record<Port,string> = {
    nook:home.hearts[pal] ? kinName(pal)+' · '+home.hearts[pal]+' ♥' : 'Meet '+kinName(pal),
    studio:'Dress up · Play a show',
    lantern:lit?'Parade ready!':count+'/5 friends invited',
    cup:trophy?'Cup won · '+cup.medals+'/18 ★':cup.won+'/6 rivals beaten',
    arcade:skating?'Stars left to light':'6 games',
    practice:total+'/9 raid stars',
    den:known && scope!=='guest'?'Find Daily in your Den':'Visit now · Paw to play',
  };

  // Prefer an actual paused match, then an unfinished errand or raid, then
  // opportunities to improve a completed run. No assumption about recency.
  let next: FerryStatus['next'] = null;
  const missing = errands.findIndex(e=>!invited.includes(e.id));
  const raid = stars.indexOf(0);
  if (cup.resume !== undefined) {
    next = { port:'cup', link:directory.cup.links[0], reason:'Resume duel '+(cup.resume+1) };
  } else if (skating) {
    next={port:'arcade',link:directory.arcade.links[1],reason:'Resume Star Curling'};
  } else if (count && missing >= 0) {
    next = { port:'lantern', link:directory.lantern.links[missing+1], reason:'Invite '+kinName(errands[missing].guest) };
  } else if (total && raid >= 0) {
    next = { port:'practice', link:directory.practice.links[0], reason:'Pick raid '+(raid+1)+' · '+capers[raid].title };
  } else if (cup.won && cup.next >= 0) {
    next = { port:'cup', link:directory.cup.links[0], reason:'Meet rival '+(cup.next+1) };
  } else if (total && total < 9) {
    next = { port:'practice', link:directory.practice.links[0], reason:'Improve raid '+(stars.findIndex(n=>n<3)+1) };
  } else if (cup.improve >= 0) {
    next = { port:'cup', link:directory.cup.links[0], reason:'Improve duel '+(cup.improve+1) };
  }
  return {pal,lit,trophy,hints,next};
}
