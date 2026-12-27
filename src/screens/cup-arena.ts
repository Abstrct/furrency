import { drawArena } from '../art/cup';
import { ctx2d } from '../art/ink';
import { h } from '../core/dom';
import type { OwnedStruct } from '../game/empire';
import type { Rehearsal } from '../game/practice';
import { inRealm, type Forecast } from '../game/war';
import { beastName } from '../lore';
import { glyph } from '../ui/glyphs';
import { kinIcon } from '../ui/portrait';

export type Aim = { striker: number; mark: number };
export const shortName = (kin: OwnedStruct) => beastName(kin.typeId).split(' ').pop()!;

/** Only resize the backdrop on a change of layout. The same four portraits
 * stay on the field for the whole match, including undo and replay. */
export function arena(initial: Rehearsal, choose?: (side: keyof Aim, slot: number) => void) {
  const art = h('canvas', { class: 'mc-field', 'aria-hidden': 'true' });
  const field = h('section', { class: 'mc-arena', 'aria-label': choose ? 'Pick a striker and a target' : 'Duel replay' }, art);
  const resize = new ResizeObserver(() => {
    if (!field.isConnected || !field.clientWidth) return;
    const ratio = Math.min(2, devicePixelRatio || 1, 1536 / field.clientWidth);
    const w = Math.round(field.clientWidth * ratio), y = Math.round(field.clientHeight * ratio);
    if (w === art.width && y === art.height) return;
    art.width = w; art.height = y;
    drawArena(ctx2d(art), w, y);
  });
  resize.observe(field);
  const size=Math.min(320,Math.max(150,Math.round(Math.min(innerHeight*.33,innerWidth*.3))));
  function makeSide(key: keyof Aim, team: OwnedStruct[]) {
    const rival = key === 'mark';
    const role = rival ? 'Target' : 'Striker';
    const units = h('div', { class: 'mc-side mc-' + key, role: 'group', 'aria-label': role },
      h('b', { class:'mc-side-label' }, glyph(rival ? 'hunt' : 'paw',17), choose ? role : rival ? 'Rival' : 'Challenger'));
    field.append(units);
    return team.map((unit, i) => {
      const name = beastName(unit.typeId);
      const portrait = kinIcon(unit.typeId, size, { still:true, crown:!i, enemy:rival, wide:true });
      const health = h('span', { class:'mc-health', 'aria-hidden':'true' });
      const tag = h('span', { class:'mc-tag' },
        h('span', null, name), h('small', null, inRealm(unit.ambit), !i ? ' · KING' :
          rival && team[0].defenders.includes(unit.id) ? ' · GUARD' : ''));
      const card = h('button', { type:'button', class:'mc-kin', 'data-slot':i,
        onclick:() => choose?.(key,i) }, h('span', {class:'mc-portrait'},portrait), tag, health);
      units.append(card);
      const max = unit.type!.maxHealth;
      const hearts = Array.from({length:max}, () => h('i', null, '♥'));
      health.append(...hearts);
      function update(kin:OwnedStruct, picked:boolean, hurt:number, intercept:boolean) {
        card.disabled = !choose || !kin.health;
        card.classList.toggle('mc-out', !kin.health);
        card.classList.toggle('mc-intercept', intercept);
        card.setAttribute('aria-pressed', String(picked));
        card.setAttribute('aria-label', role + ' ' + name + ', ' + tag.lastChild?.textContent + ', ' +
          (kin.health ? kin.health+' HP'+(hurt ? ', forecast '+Math.max(0,kin.health-hurt)+' HP' : '') : 'out'));
        hearts.forEach((heart,j) => {
          heart.className = j >= kin.health ? 'empty' : j >= kin.health - hurt ? 'at-risk' : '';
        });
      }
      return { card, update };
    });
  }
  const allies = makeSide('striker',initial.ours), foes = makeSide('mark',initial.rivals);
  const banner = h('b', {class:'mc-vs','aria-hidden':'true'}, 'VS');
  field.append(banner);
  function show(board: Rehearsal, pick: Aim | null, shot?: Forecast | null) {
    allies.forEach((a,i) => a.update(board.ours[i],pick?.striker===i, pick?.striker===i && shot ? shot.backMax : 0,false));
    foes.forEach((t,i) => t.update(board.rivals[i],pick?.mark===i, shot?.hitsOn===board.rivals[i] ? shot.dmg.max : 0,
      !!shot?.guard && shot.guard===board.rivals[i]));
    banner.textContent = shot?.guard ? 'BLOCK' : 'VS';
  }
  function impact(striker:number, hit:number, shot: Forecast) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !banner.animate) return;
    const attacker = allies[striker].card;
    attacker.animate([{transform:'none'}, {transform:'translateX(12%) rotate(3deg)'}, {transform:'none'}],
      { duration:225, easing:'ease-out' });
    const shake = (target:HTMLElement, delay:number) => target.animate(
      [{transform:'none'}, {transform:'translateX(6%) rotate(-3deg)',filter:'brightness(1.8)'},
        {transform:'translateX(-4%) rotate(1deg)'}, {transform:'none'}], {duration:190, delay});
    if (shot.dmg.max) shake(foes[hit].card, 75);
    if (shot.backMax) shake(attacker,180);
    const word = h('b', {class:'mc-pow', 'aria-hidden':'true'}, !shot.dmg.max ? 'OUCH!' : shot.guard ? 'BLOCK!' : shot.cracks ? 'CRACK!' : shot.fell ? 'KO!' : 'POW!');
    field.append(word);
    word.animate([{transform:'scale(.5) rotate(4deg)'},{transform:'scale(1.15) rotate(-9deg)',offset:.28},
      {opacity:1,offset:.65},{opacity:0,transform:'scale(1.25) translateY(-16px) rotate(-5deg)'}],
      {duration:360}).onfinish = () => word.remove();
  }
  return {field, show, impact, release:()=>resize.disconnect()};
}
