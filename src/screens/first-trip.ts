import { h, stable } from '../core/dom';
import type { OwnedStruct, PlayerState } from '../game/empire';
import { kinName } from '../game/kin-bonds';
import { guardFor, guardsOf } from '../game/war';
import { beastName } from '../lore';
import { glyph } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';

// No orders here. Even the shortcut to Call opens a separate review.
export function firstTripGuide(visit: (id: string) => void, reviewGuard: () => void) {
  const pack = h('div', { class: 'den-trip-intro' });
  const step = (type: number, title: string, words: string) => h('li', null,
    kinIcon(type, 68, { still: true, seedFrom: 'first-trip' }),
    h('div', null, h('strong', null, title), h('p', null, words)));
  const el = h('div', { class: 'den-trip' }, pack,
    h('ol', null,
      step(3, '1 · Scout for shards', 'Pick a Den in Hunt. Raid Preview shows the odds without sending orders.'),
      step(8, '2 · Send Pack', 'Your King goes too. Home shards are exposed. Pounce or start Auto to fight.'),
      step(15, '3 · Bring it home', 'Keep your King alive and this tab open. Turn on Howl and Auto claim for the snatch.')),
    h('div', { class: 'den-trip-actions' },
      h('a', { class: 'cbtn yellow', href: '#/hunt/shards' }, glyph('hunt', 21), 'SCOUT NOW'),
      h('a', { class: 'cbtn paper', href: '#/practice/den' }, glyph('pounce', 21), 'PRACTICE')));

  let last = '';
  function update(p: PlayerState, king: OwnedStruct, personal: boolean, offer: boolean, request?:{type:number; note:string}) {
    const name = (s: OwnedStruct) => personal && s.built ? kinName(p.playerId, s.id, s.typeId) : beastName(s.typeId);
    const cover = guardsOf(king, p)[0];
    const guard = cover || guardFor(p, king);
    const resting = !guard && [...p.structs.values()].find(s => !s.destroyed && s.built && !s.online &&
      s.id !== king.id && s.type?.category === 'fleet' && s.type.canDefend && !s.protectedStructIndex);
    const coming = !guard && !resting && [...p.structs.values()].find(s => !s.destroyed && !s.built &&
      s.type?.category === 'fleet' && s.type.canDefend);
    const friend = guard || king;
    const text = cover ? name(cover) + ' is on guard. A hit meant for your King can land on them.' :
      guard ? '“I can take a hit for you!” Choose Guard in Raid Preview to put ' + name(guard) + ' on duty.' :
      resting ? '“Shh, ' + name(resting) + ' is asleep.” Wake your friend in the Den to bring a guard.' :
      coming ? '“I saved a spot for ' + name(coming) + '!” Wait for your guard or scout ahead.' :
      request ? beastName(request.type) + ' · ' + request.note + '. You can scout while you wait.' :
      '“I’ve got six whiskers and no guard.” Bring a friend to take a hit for your King.';
    const call = !guard && !coming && !resting && !request && offer;
    const title = guard ? name(king) + ' + ' + name(guard) : name(king);
    const key = JSON.stringify([title, text, friend.id, personal, call]);
    if (key === last) return;
    last = key;
    stable(pack, box => {
      box.append(
        kinIcon(friend.typeId, 86, { crown: friend === king, still: true, seedFrom: friend.id }),
        h('div', null, h('strong', null, title), h('p', null, text)));
      if (call || personal) box.append(h('button', { type: 'button', class: 'cbtn small cyan', 'aria-haspopup': 'dialog',
        'data-key': call ? 'rhino' : 'meet-' + friend.id, onclick: call ? reviewGuard : () => visit(friend.id) },
        glyph(call ? 'guard' : 'fur', 19), call ? 'REVIEW RHINO' : guard ? 'MEET' : 'MEET KING'));
    });
  }
  return { el, update };
}
