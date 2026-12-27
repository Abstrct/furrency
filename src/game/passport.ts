/** A fresh view of the Chief's local adventures. Nothing is earned by opening
 * this page. Leave the scoring readers behind the Passport's lazy route. */
import { beastName } from '../lore';
import { sessionOnly as chiefSessionOnly } from './chief';
import { duels } from './cup';
import { readCup, sessionCup } from './cup-shelf';
import { RINKS } from './curling';
import { nextPal } from './favors';
import { homeKey, homeSessionOnly, KIN, newHome, readHome } from './home';
import { readIce, temporaryIce } from './icebox';
import { errands } from './invitations';
import { readFestival, sessionFestival, type Festival } from './lantern';
import { acts, score } from './masquerade';
import { billTemporary, readBill } from './playbill';
import { capers } from './practice';

export type StopId = 'friends'|'lantern'|'cup'|'curling'|'masquerade'|'practice';
export type Stamp = {
  id: StopId; title: string; total: number; count: number; unit: string;
  level: 0|1|2; href: string; goal: string; line: string;
};
export type Passport = {
  stamps: Stamp[]; earned: number; gold: number; next: StopId; temporary: boolean;
};

function stamp(info: Omit<Stamp,'level'|'line'>, lines: [string,string,string]): Stamp {
  const level = info.count === info.total ? 2 : info.count ? 1 : 0;
  return { ...info, level, line:lines[level] };
}

const name = (id:number) => beastName(id).toLowerCase().replace(/\b[a-z]/g, letter=>letter.toUpperCase());

/** Only the suggested destination rotates. Use local calendar days so the
 * same suggestion lasts through a short or long daylight-saving day. */
function outing(stamps:Stamp[], now:Date): StopId {
  if (stamps.every(s=>!s.count)) return 'friends';
  const open = stamps.filter(s=>s.level<2);
  const choices = open.length ? open : stamps;
  const day = Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()) / 86_400_000 || 0;
  return choices[((day % choices.length)+choices.length) % choices.length].id;
}

export function readPassport(owner?:string|null, now=new Date()): Passport {
  // The readers fall back to guest for unknown IDs. Give a malformed
  // profile its own empty book so another Chief's progress stays private.
  const known = owner == null || (typeof owner==='string' && homeKey(owner)!=='guest');
  const home = known ? readHome(owner) : newHome();
  const { invited, stars }: Pick<Festival,'invited'|'stars'> =
    known ? readFestival(owner) : { invited:[], stars:[0,0,0] };
  const cup = known ? readCup(owner) : { best:duels.map(()=>''), resume:null };
  const ice = known ? readIce(owner) : { best:RINKS.map(()=>0), draft:null };
  const shows = known ? readBill(owner).best : acts.map(()=>null);
  const passed = shows.map((costume,i)=>!!costume && score(i,costume)>=2);
  const temporary = !known || chiefSessionOnly(owner) || homeSessionOnly(owner) || sessionFestival(owner) ||
    sessionCup(owner) || temporaryIce(owner) || billTemporary(owner);

  const pal = nextPal(home);
  const letter = errands.find(e=>!invited.includes(e.id));
  const duel = cup.best.findIndex(w=>!w);
  const show = passed.indexOf(false);
  const raid = stars.includes(0) ? stars.indexOf(0) : stars.findIndex(n=>n<3);
  // A replay of an already stamped rival or rink must not hide the last
  // missing piece. A saved move takes precedence over an empty selection.
  const fight = cup.resume && !cup.best[cup.resume.index] ? cup.resume : null;
  const slide = ice.draft && !ice.best[ice.draft.index] ? ice.draft : null;
  const rink = slide?.index ?? ice.best.indexOf(0);
  const currentRink = ice.draft?.index ?? 0;

  const stamps = [
    stamp({
      id:'friends', title:'Friendship', unit:'ribbons', count:home.ribbons.length, total:KIN.length,
      href:'#/nook/favor',
      goal:!pal ? 'See all your friendship ribbons.' :
        home.ribbons.includes(home.companion) ? 'Choose ‘Next favor’ for '+name(pal)+'.' :
        'Pick a gift for '+name(home.companion)+'.',
    }, [
      'I picked you a daisy. A bee came too.',
      'I tied a ribbon on my best daisy.',
      'Fifteen pals! We need a bigger picnic blanket.',
    ]),
    stamp({
      id:'lantern', title:'Lantern Night', unit:'invitations', count:invited.length, total:errands.length,
      href:letter ? '#/lantern/'+letter.id : '#/lantern',
      goal:letter ? 'Invite '+name(letter.guest)+' by hand.' : 'Lead the lantern parade.',
    }, [
      'Those letters flew away all by themselves.',
      'Fine. I sneezed. Five letters took flight.',
      'I got a parade permit! It says ‘Wanted’.',
    ]),
    stamp({
      id:'cup', title:'Moonberry Cup', unit:'rivals', count:cup.best.filter(Boolean).length, total:duels.length,
      href:'#/cup',
      goal:fight ? 'Resume duel '+(fight.index+1)+' · '+duels[fight.index].title+'.' :
        duel<0 ? 'Pose with your trophy.' : 'Win duel '+(duel+1)+' · '+duels[duel].title+'.',
    }, [
      'Two spoons, one sundae. My heart, undone.',
      'My victory speech rhymes with spoon.',
      'I wrote you a sonnet on the trophy cone.',
    ]),
    stamp({
      id:'curling', title:'Star Curling', unit:'rinks', count:ice.best.filter(Boolean).length, total:RINKS.length,
      href:'#/curling',
      goal:slide?.shots.length ? 'Resume '+RINKS[slide.index].title+' on throw '+(slide.shots.length+1)+'.' :
        rink<0 ? 'Skate a favorite rink again.' :
        rink!==currentRink ? 'Pick '+RINKS[rink].title+' in Rinks and light it up.' :
        'Light every star on '+RINKS[rink].title+'.',
    }, [
      'I named my skates Left and Also Left.',
      'Somebody taught the stars to play tag!',
      'Six skies lit! The moon just asked for shades.',
    ]),
    stamp({
      id:'masquerade', title:'Masquerade', unit:'acts', count:passed.filter(Boolean).length, total:acts.length,
      href:'#/masquerade',
      goal:show<0 ? 'Open Shows for the cast album.' : 'Perform act '+(show+1)+' with two wishes granted.',
    }, [
      'Did my moustache get a speaking part?',
      'The crowd went wild. Both of my cousins!',
      'Six encores and my wig still has stage fright.',
    ]),
    stamp({
      id:'practice', title:'Raid Practice', unit:'stars', count:stars.reduce((a,b)=>a+b,0), total:capers.length*3,
      href:'#/practice',
      goal:raid<0 ? 'Replay a favorite practice raid.' :
        !stars[raid] ? 'Raid '+(raid+1)+' · Beat the king and howl.' :
        'Win raid '+(raid+1)+' unhurt in ≤ '+capers[raid].par+' Pulse.',
    }, [
      'I roared. The pie surrendered immediately.',
      'A brave king always packs a spare crown.',
      'Nine stars! My mane will need an extension.',
    ]),
  ];
  const next = fight?.moves ? 'cup' : slide?.shots.length ? 'curling' :
    fight ? 'cup' : slide ? 'curling' : outing(stamps,now);
  return { stamps, next, temporary,
    earned:stamps.filter(s=>s.level>0).length, gold:stamps.filter(s=>s.level===2).length };
}
