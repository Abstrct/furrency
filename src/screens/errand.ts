/* These five errands listen to successful plays. No timing, scores or
 * clean-up go through the network. Visiting the regular games does nothing. */
import './errand.css';
import { h } from '../core/dom';
import { ctx2d } from '../art/ink';
import { drawLantern } from '../art/paper-lantern';
import { kinIcon } from '../ui/portrait';
import { errands } from '../game/invitations';
import { glyph } from '../ui/glyphs';
import { wallet } from '../wallet/wallet';
import { invite, isInvited, readFestival, watchFestival, type StopId } from '../game/lantern';
import type { Ctx } from './types';

const notes = {
  delivery: { who:'Ferret', total:1, goal:'Deliver one parcel', found:'Letter recovered!' },
  flowers: { who:'Boar', total:1, goal:'Finish one bouquet', found:'Note in the petals!' },
  rush: { who:'Fox', total:4, goal:'Catch four gems', found:'Sparkling seal found!' },
  lunch: { who:'Badger', total:3, goal:'Land three layers', found:'Parade snack packed!' },
  mole: { who:'Mole', total:3, goal:'Dig three layers', found:'Paper lantern found!' },
} as const;

/** A reserved row keeps the village link clear of taps on every game board.
 * Only positive actions in this visit count. A profile switch starts anew. */
export function errand(ctx:Ctx, id:StopId) {
  const route = id === 'mole' || id === 'lunch' ? 'lantern-'+id : 'lantern';
  if (ctx.param !== route) return null;
  const { who, total, goal, found } = notes[id];
  const lamp = h('canvas',{width:160,height:160});
  const friend = kinIcon(errands.find(s=>s.id===id)!.guest,64,{still:true});
  const badge = h('div',{class:'err-lamp','aria-hidden':'true'});
  const heading = h('strong'), title = h('small'), count = h('b');
  const prompt = h('div',{class:'err-goal', role:'status','aria-live':'polite','aria-atomic':'true'},
    h('div',null,title,count),heading);
  const link = h('a',{class:'err-link'});
  const ticks = Array.from({length:total},()=>h('i'));
  const paper = h('header',{class:'err-note'},h('div',{class:'err-line'},
    badge,prompt,h('div',{class:'err-ticks','aria-hidden':'true'},ticks),link));
  let player = wallet.active?.playerId ?? null;
  let progress = 0, done = false;
  function paint() {
    count.textContent = progress+' / '+total;
    title.textContent = done ? who+' invited!' : 'Lantern Night';
    heading.textContent = done ? found : goal;
    ticks.forEach((tick,i) => tick.classList.toggle('lit',i<progress));
    paper.classList.toggle('complete',done);
    link.href = done ? '#/lantern/arrival-'+id : '#/lantern/'+id;
    link.setAttribute('aria-label',done ? 'To village with '+who+'’s invitation' : 'Village, back to Lantern Night');
    link.replaceChildren(done ? 'To village' : 'Village',glyph(done?'go':'roam',17));
  }
  function refresh() {
    const earned = isInvited(id,player);
    if (!earned) {
      const ink = ctx2d(lamp);
      ink.clearRect(0,0,160,160);
      drawLantern(ink,readFestival(player).lantern,80,70,128);
    }
    badge.replaceChildren(earned ? friend : lamp);
    if (earned !== done) progress = earned ? total : 0;
    done = earned;
    paint();
  }
  function advance() {
    if (done || progress === total) return;
    progress++;
    if (progress === total) {
      invite(id,player);
      if (!done) refresh();
    } else paint();
  }
  refresh();
  let offStory = watchFestival(player,refresh);
  const offWallet = wallet.onChange(() => {
    const next = wallet.active?.playerId ?? null;
    if (next === player) return;
    offStory(); player = next;
    progress = 0; done = false;
    refresh();
    offStory = watchFestival(player,refresh);
  });
  return {
    wrap: (game:HTMLElement) => h('section',{class:'screen err-game'},
      paper, h('div',{class:'err-board'},game)),
    advance,
    reset() { if (!done) { progress = 0; paint(); } },
    leave() { offStory(); offWallet(); },
  };
}
