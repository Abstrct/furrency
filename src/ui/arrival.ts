import './arrival.css';
import { h } from '../core/dom';
import { arrival } from '../game/arrival';
import { enlisting } from '../game/enlist';
import { empire } from '../game/empire';
import { live } from '../chain/live';
import { worldLabel } from '../lore';
import { wallet } from '../wallet/wallet';
import { txq, type TxJob } from '../wallet/queue';
import { glyph } from './glyphs';
import { kinIcon } from './portrait';

/** Join and Den both read the same in-flight request, including on reload.
 * An unconfirmed Roam must never present another Roam button. */
export function firstDen() {
  const a = wallet.active;
  const join = enlisting.current?.index === a?.index ? enlisting.current : null;
  let seek: TxJob | undefined;
  if (a?.playerId && !empire.commander?.planetId) for (const j of txq.jobs) {
    if (j.playerId === a.playerId && j.account === a.index &&
      j.msgs.some(m => m.typeUrl.endsWith('MsgPlanetExplore')) && (!seek || seek.updatedAt < j.updatedAt)) seek = j;
  }
  const progress = arrival({ playerId: a?.playerId, locked: wallet.state === 'locked',
    disconnected: navigator.onLine === false || live.state === 'down', join, den: empire.commander, seek });
  return { progress, join, seek };
}

export function checkDen(id: string, color = 'yellow') {
  return h('button', { class: 'cbtn ' + color, type: 'button', onclick: async (event: Event) => {
    const btn = event.currentTarget as HTMLButtonElement;
    if (btn.disabled || wallet.active?.playerId !== id) return;
    btn.disabled = true;
    btn.textContent = 'CHECKING…';
    try { await Promise.all([empire.refresh(id), new Promise(r => setTimeout(r, 650))]); }
    finally { btn.disabled = false; btn.textContent = 'CHECK DEN'; }
  } }, 'CHECK DEN');
}

export function arrivalCard({ progress, join }: ReturnType<typeof firstDen>, controls: (HTMLElement | null)[], onPractice?: () => void) {
  if (!progress) return null;
  return h('section', { class: 'arrival-card' },
    h('div', { class: 'arrival-ticket', role: 'status', 'aria-atomic': 'true' },
      kinIcon(1, 88, { crown: true, still: true, seedFrom: 'arrival' }),
      h('div', null,
        h('small', null, join?.resumed ? 'RESUMED · ' : '', progress.owner),
        h('strong', null, progress.title),
        join ? h('div', { class: 'arrival-name' }, worldLabel(join.name), ' · ', worldLabel(join.guildName)) : null),
      h('p', null, progress.detail)),
    h('div', { class: 'arrival-actions' }, ...controls,
      h('a', { class: 'cbtn cyan', href: '#/practice/den', onclick: onPractice }, glyph('pounce', 20), 'PRACTICE RAID')));
}
