/* The frame around every screen: the top bar of meters (alpha, shard, glow, pulse, howl), the live
 * heartbeat, the paw button, the rail of places, the deeds feed (every signed action, as it lands)
 * and the Howl drawer (the proof-of-work engine at work). */
import { h, clear, stable, confirmBox } from '../core/dom';
import { glyph, type GlyphName } from './glyphs';
import { empire } from '../game/empire';
import { live } from '../chain/live';
import { pow, type PowTask } from '../pow/pow';
import { howlProgress, howlEtaWord } from '../pow/howl';
import { wallet } from '../wallet/wallet';
import { txq, type TxJob } from '../wallet/queue';
import { enlisting } from '../game/enlist';
import { worldLabel, fmtAlpha, fmtMana, short, tag } from '../lore';
import { audio } from '../core/audio';
import { offlineControl } from './offline';
import { soundControls } from './audio-controls';
import { grass } from '../grass/grass';
import { clan } from '../net/clan';
import { spendableAlpha } from '../game/funds';

const PLACES: [string, string, GlyphName, string][] = [
  ['nook', 'NOOK', 'nook', '#ff90b6'],
  ['den', 'DEN', 'den', 'var(--yellow)'],
  ['hunt', 'HUNT', 'hunt', 'var(--cyan)'],
  ['prowl', 'PROWL', 'prowl', 'var(--pink)'],
  ['glow', 'GLOW', 'glow', 'var(--green)'],
  ['kin', 'KIN', 'kin', 'var(--orange)'],
  ['glyphs', 'GLYPHS', 'glyph', 'var(--violet)'],
];

export interface Shell { slot: HTMLElement; setRoute(name: string): void; toggleHowl(open?: boolean): void }

export function mountShell(app: HTMLElement, pact: () => void, explore: () => void): Shell {
  const meters = h('div', { class: 'meters', role: 'group', 'aria-label': 'Meters', tabIndex: -1 });
  const liveEl = h('div', { class: 'live connecting', title: 'NET' }, h('i'), h('span', null, 'LIVE'), h('b', { class: 'beat' }, ''));
  const linkDots = h('div', { class: 'links', 'aria-label': 'Links' });
  const sound = soundControls();
  const mobileSound = soundControls();
  mobileSound.el.classList.add('menu-sound');
  const paw = h('button', { type: 'button', class: 'paw-btn', onclick: pact });
  const top = h('header', { class: 'top' },
    h('a', { class: 'logo', href: '#/', 'aria-label': 'Furrency' }, h('img', { src: import.meta.env.BASE_URL + 'furrency.svg', alt: 'Furrency', width: 138, height: 43 })),
    meters,
    h('div', { class: 'top-r' }, linkDots, liveEl, sound.el, paw));
  const rail = h('nav', { class: 'rail', 'aria-label': 'Places' });
  const links = new Map<string, HTMLAnchorElement>();
  for (const [key, word, g, c] of PLACES) {
    const a = h('a', { href: `#/${key}`, style: { '--c': c } }, glyph(g, 30, 'currentColor', 2.6), word) as HTMLAnchorElement;
    links.set(key, a);
    rail.append(a);
  }
  // A guest who picked a stamp needs a route home after the last move.
  // Use the Glow slot for the return ticket. Glow stays available in More.
  const ticket=h('a',{class:'rail-stamps',href:'#/passport','aria-label':'Back to Passport',hidden:true},
    glyph('ribbon',29,'currentColor'),'STAMPS');
  links.get('glow')!.after(ticket);
  let previous='';
  const moreMenu = h('div', { class: 'panel dark more-menu', hidden: true, 'aria-label': 'More' },
    h('button', { type:'button', class:'more-item more-ferry', 'aria-haspopup':'dialog',
      onclick:()=>{ setMore(false); moreBtn.focus({preventScroll:true}); explore(); } },
      glyph('roam',24,'var(--cyan)'),h('span',null,'EXPLORE',h('small',null,'CLOUD FERRY · ALL STOPS'))),
    h('a',{class:'more-item more-passport',href:'#/passport'},glyph('ribbon',24,'#ffda61'),
      h('span',null,'PASSPORT',h('small',null,'YOUR TRAVEL STAMPS'))),
    h('a', { class: 'more-item', href: '#/chief' }, glyph('shirt', 24, '#ff91ca'), h('span', null, 'MY CHIEF', h('small', null, 'LOOKS & OUTFITS'))),
    h('a', { class: 'more-item', href: '#/book' }, glyph('book', 24, 'var(--yellow)'), h('span', null, 'COMICS', h('small', null, 'YOUR STORY'))),
    h('a', { class: 'more-item', href: '#/homecoming' }, glyph('den', 24, 'var(--cyan)'), h('span', null, 'HOMECOMING', h('small', null, 'PACK NEWS & RIVALS'))),
    h('a', { class: 'more-item', href: '#/arcade' }, glyph('arcade', 24, 'var(--cyan)'), h('span', null, 'ARCADE', h('small', null, 'SOLO & CHALLENGES'))),
    h('a', { class: 'more-item more-glow', href: '#/glow' }, glyph('glow', 24, 'var(--green)'), h('span', null, 'GLOW')),
    h('a', { class: 'more-item', href: '#/glyphs' }, glyph('glyph', 22, '#B89BFF'), h('span', null, 'GLYPHS', h('small', null, 'HOW TO PLAY'))),
    h('a', { class: 'more-item', href: '#/' }, glyph('home', 22, '#FF2E88'), h('span', null, 'TITLE', h('small', null, 'BE THE ALPHA'))));
  moreMenu.append(offlineControl(), mobileSound.el);
  const moreBtn = h('button', { type: 'button', class: 'rail-more', 'aria-label': 'More', 'aria-expanded': 'false', onclick: (e: Event) => { e.stopPropagation(); setMore(!!moreMenu.hidden); } }, glyph('more', 30, 'currentColor', 4), 'MORE');
  const setMore = (open: boolean) => {
    moreMenu.hidden = !open;
    moreBtn.setAttribute('aria-expanded', String(open));
    if (open) {
      mobileSound.refresh();
      moreMenu.scrollTop = 0;
      moreMenu.querySelector<HTMLElement>(document.body.dataset.route==='ferry'?'a':'.more-ferry')?.focus({preventScroll:true});
    } else sound.refresh();
  };
  document.addEventListener('click', (e) => { if (!moreMenu.hidden && !moreMenu.contains(e.target as Node)) setMore(false); });
  moreMenu.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) setMore(false); });
  rail.append(h('div', { class: 'rail-spacer' }), moreBtn);
  const slot = h('div', { class: 'screen-slot' });
  const deeds = h('div', { class: 'deeds', 'aria-live': 'polite' });
  const howl = h('section', { class: 'panel dark howl', hidden: true, 'aria-label': 'Howl' });
  const view = h('main', { class: 'view' }, slot, deeds, howl, moreMenu);
  app.append(h('div', { class: 'shell' }, top, rail, view));

  /* ── meters ── */
  const last = new Map<string, number>();
  const meter = (key: string, g: GlyphName, value: string, word: string, color: string, raw: number, o: { low?: boolean; title?: string; onclick?: () => void; opt?: boolean; fill?: number } = {}) => {
    const el = h(o.onclick ? 'button' : 'div', { type: o.onclick ? 'button' : null, class: 'meter' + (o.low ? ' low' : '') + (o.opt ? ' opt' : ''), style: { '--c': color }, title: o.title || word, onclick: o.onclick || null, 'aria-label': `${word} ${value}` },
      glyph(g, 21, 'var(--c)', 2.6), h('b', null, value), h('small', null, word),
      o.fill != null ? h('i', { class: 'bar', style: { width: `${Math.max(0, Math.min(100, o.fill * 100))}%` } }) : null);
    const was = last.get(key);
    if (was != null && raw > was) { el.classList.add('bump'); if (key === 'alpha') audio.coin(); }
    last.set(key, raw);
    return el;
  };
  function paintMeters() { stable(meters, fillMeters); }
  function fillMeters(meters: HTMLElement) {
    clear(meters);
    const p = empire.commander;
    meters.classList.toggle('guest', !p);
    if (!p) {
      meters.append(
        h('button',{ type:'button', class:'guest-ferry','aria-haspopup':'dialog', onclick:explore },
          glyph('roam',20),'EXPLORE'),
        h('a', { class: 'guest-help', href: '#/glyphs', 'aria-label':'How to play' },
          glyph('book', 19, 'var(--cyan)'), h('span',null,'HOW TO PLAY')));
      return;
    } else {
      const cap = p.capacity + p.connectionCapacity, load = p.load + p.structsLoad, spare = cap - load;
      const ch = empire.charge(p);
      meters.append(
        meter('alpha', 'alpha', fmtAlpha(spendableAlpha(p)), 'ALPHA', 'var(--yellow)', Number(spendableAlpha(p)), { title: 'ALPHA' }),
        meter('shard', 'shard', short(p.ore), 'SHARD', 'var(--pink)', p.ore, { low: p.ore > 0, title: p.ore > 0 ? 'SHARD · CAN BE SNATCHED' : 'SHARD' }),
        meter('glow', 'glow', (spare < 0n ? '−' : '') + fmtMana(spare < 0n ? -spare : spare), 'GLOW', 'var(--cyan)', Number(spare), { low: spare < 0n, title: `GLOW · USE ${fmtMana(load)} · OWN ${fmtMana(p.capacity)} · CLAN SHARE ${fmtMana(p.connectionCapacity)}`, fill: cap > 0n ? Number(load * 1000n / cap) / 1000 : 0 }),
        meter('pulse', 'pulse', ch >= 99 ? 'FULL' : String(ch), 'PULSE', 'var(--paper)', ch, { opt: true, title: 'PULSE' }),
      );
    }
    const tasks = pow.active.length;
    meters.append(meter('howl', 'howl', tasks ? String(tasks) : 'QUIET', 'HOWL', 'var(--violet)', 0, { onclick: () => toggleHowl(), title: tasks ? `HOWL · ${tasks} AT WORK` : 'HOWL · QUIET' }));
  }

  /* ── live heartbeat ── */
  const paintLive = () => {
    liveEl.className = 'live ' + live.state;
    (liveEl.querySelector('span') as HTMLElement).textContent = live.state === 'live' ? 'LIVE' : live.state === 'down' ? 'DOWN' : 'LINK';
    (liveEl.querySelector('.beat') as HTMLElement).textContent = live.height ? `#${live.height.toLocaleString('en-US')}` : '';
  };

  // the three links: the chain node, GRASS (the clan's live feed) and the clan's Guild API
  const paintLinks = () => stable(linkDots, fillLinks);
  const fillLinks = (linkDots: HTMLElement) => {
    const dot = (word: string, state: string, title: string) => h('span', { class: `lk ${state}`, title }, h('i'), word);
    const g = grass.state, c = clan.state;
    linkDots.append(
      dot('SCENT', g === 'live' ? 'on' : g === 'connecting' ? 'wait' : g === 'idle' ? 'off' : 'bad', `SCENT ${g === 'live' ? 'LIVE' : g === 'connecting' ? 'SNIFFING' : 'GONE'}`),
      dot('CLAN', c === 'on' ? (clan.lag > 4 ? 'wait' : 'on') : c === 'signing' ? 'wait' : c === 'failed' ? 'bad' : 'off', `CLAN ${c === 'on' ? 'LINKED' : c === 'signing' ? 'LINKING' : 'NOT LINKED'}`));
  };
  grass.onState(paintLinks); clan.onChange(paintLinks); setInterval(paintLinks, 5000);

  const paintPaw = () => stable(paw, fillPaw);
  const fillPaw = (paw: HTMLElement) => {
    const a = wallet.active;
    const sworn = !!a?.playerId;
    paw.setAttribute('aria-label', wallet.state === 'locked' ? 'Unlock paw' : sworn ? 'My paw' : 'Join');
    paw.className = 'paw-btn' + (sworn ? '' : ' new');
    if (wallet.state === 'locked') paw.append(glyph('lock', 22, '#0A0612'), h('span', null, 'UNLOCK'));
    else if (sworn) paw.append(glyph('paw', 22, '#0A0612'), h('span', null, (worldLabel(a?.label) || 'CHIEF').toUpperCase()));
    else if (enlisting.running) paw.append(glyph('wait', 22, '#FFF8E7'), h('span', null, 'JOINING'));
    else paw.append(glyph('paw', 22, '#FFF8E7'), h('span', null, 'JOIN'));
  };

  /* ── deeds feed ── */
  const recent = new Map<string, { job: TxJob; until: number }>();
  const paintDeeds = (jobs: TxJob[]) => {
    const now = Date.now();
    for (const j of jobs) if ((j.status === 'success' || j.status === 'failed') && now - j.updatedAt < 6000 && j.source !== 'pow') recent.set(j.id, { job: j, until: j.updatedAt + 6000 });
    for (const [k, v] of recent) if (v.until < now) recent.delete(k);
    const act = jobs.filter((j) => ['queued', 'waiting', 'signing', 'pending'].includes(j.status));
    const show = [...act, ...[...recent.values()].map((r) => r.job).filter((j) => !act.includes(j))].slice(-5);
    // patched in place: a deed already showing never slides in again
    stable(deeds, (deeds) => { for (const j of show) {
      if (j.unknown) {
        deeds.append(h('div',{class:'deed waiting',title:'Checking the result. Don’t send this move again.'},
          glyph('wait',18,'var(--yellow)'),h('span',{class:'lbl'},worldLabel(j.label)),h('small',{class:'tag'},'CHECKING')));
        continue;
      }
      const st = j.status === 'success' ? glyph('done', 18, '#7CFF6B') : j.status === 'failed' ? glyph('warn', 18, '#FF2E88') : j.status === 'pending' || j.status === 'signing' ? glyph('howl', 18, '#22E4FF') : glyph('wait', 18, '#FFE53B');
      const trip=j.playerId===wallet.active?.playerId && j.msgs.some(m=>/Msg(FleetMove|PlanetRaidComplete|StructAttack|StructDefenseSet|StructMove)$/.test(m.typeUrl));
      deeds.append(h('div', { 'data-trip':trip?'':null, class: `deed ${j.status === 'signing' ? 'pending' : j.status}`, title: j.error || j.waitReason ? tag(j.error || j.waitReason) : worldLabel(j.label) },
        h('span', { class: 'st' }, st), h('span', { class: 'lbl' }, worldLabel(j.label)), j.status === 'failed' ? h('span', { class: 'refusal', style: { fontSize: '15px', padding: '0 6px' } }, tag(j.error)) : j.status === 'waiting' && j.waitReason ? h('small', { class: 'tag', style: { color: '#FFE53B' } }, tag(j.waitReason)) : null));
    } });
  };
  setInterval(() => paintDeeds(txq.jobs), 1500);

  /* ── the Howl drawer ── */
  let howlOpen = false;
  let howlOrigin: HTMLElement | null = null;
  function toggleHowl(open?: boolean) {
    const next = open ?? !howlOpen;
    if (next === howlOpen) return;
    howlOpen = next;
    howl.hidden = !next;
    if (next) {
      howlOrigin = document.activeElement as HTMLElement | null;
      paintHowl();
      howl.scrollTop = 0;
      howl.querySelector<HTMLElement>('.x')?.focus({preventScroll:true});
    } else {
      if (howlOrigin?.isConnected) howlOrigin.focus({preventScroll:true});
      howlOrigin = null;
    }
  }
  // A single Escape belongs to the uppermost drawer. Letting it reach the
  // game as well would immediately leave a paused run or a selected rival.
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented || (moreMenu.hidden && !howlOpen) ||
        document.querySelector('.veil, dialog[open]')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!moreMenu.hidden) { setMore(false); moreBtn.focus({preventScroll:true}); }
    else toggleHowl(false);
  }, true);
  function paintHowl() { if (howlOpen) stable(howl, fillHowl); }
  function fillHowl(howl: HTMLElement) {
    clear(howl);
    const tasks = pow.active;
    const s = pow.settings;
    howl.append(
      h('div', { class: 'dlg-head' }, h('h2', { style: { color: 'var(--violet)' } }, 'HOWL'), h('button', { type: 'button', class: 'x', 'aria-label': 'Close', onclick: () => toggleHowl(false) }, glyph('close', 20, '#FFF8E7'))),
      h('p', null, 'More voices use more of this device’s power.'),
      h('div', { class: 'row', style: { marginBottom: '8px' } },
        pow.rate > 0 ? h('span', { class: 'chip', style: { color: 'var(--violet)' } }, 'AWOOO') : null,
        h('span', { class: 'chip', style: { color: 'var(--cyan)' } }, `${s.threads} ${s.threads === 1 ? 'VOICE' : 'VOICES'}`),
        pow.gpu.available ? h('span', { class: 'chip', style: { color: 'var(--green)' } }, 'GPU') : null),
      h('div', { class: 'row', style: { marginBottom: '10px' } },
        h('button', { type: 'button', class: 'cbtn small ' + (s.enabled ? 'violet' : 'paper'), onclick: () => { pow.save({ enabled: !s.enabled }); paintHowl(); } }, glyph(s.enabled ? 'howl' : 'nap', 18, '#0A0612'), s.enabled ? 'ON' : 'OFF'),
        h('button', { type: 'button', class: 'cbtn small', 'aria-label': 'Fewer paws', onclick: () => { pow.save({ threads: Math.max(1, s.threads - 1) }); paintHowl(); } }, '−'),
        h('button', { type: 'button', class: 'cbtn small', 'aria-label': 'More paws', onclick: () => { pow.save({ threads: Math.min(16, s.threads + 1) }); paintHowl(); } }, '+')),
      s.autoSubmit ? h('p', null, 'Auto claim is on. Keep the working tab open until your move is sent.') :
        h('div', null, h('p', null, 'Auto claim is off. Finished Howls wait here until you turn it on.'),
          h('button', { type: 'button', class: 'cbtn small yellow', onclick: async () => {
            if (await confirmBox('TURN ON AUTO CLAIM?', ['Sends all ready Howls on this device.', 'Future Howls will send automatically.'], 'ENABLE', 'player', { safeFirst: true })) {
              pow.save({ autoSubmit: true }); paintHowl();
            }
          } }, 'REVIEW AUTO CLAIM')),
      tasks.length ? '' : h('p', null, s.enabled ? 'All quiet. Your device howls when you call Kin, dig, forge or snatch.' : 'Howling is off. Turn it on to finish calls, digs, forges and snatches.'),
      ...tasks.map(taskRow));
  }
  function taskRow(t: PowTask) {
    const frac = howlProgress(t);
    const eta = howlEtaWord(t);
    const g: GlyphName = t.kind === 'build' ? 'call' : t.kind === 'mine' ? 'dig' : t.kind === 'refine' ? 'forge' : 'snatch';
    const color = t.kind === 'build' ? 'var(--cyan)' : t.kind === 'mine' ? 'var(--orange)' : t.kind === 'refine' ? 'var(--yellow)' : 'var(--pink)';
    const st = t.waits ? t.waits : t.status === 'submitting' ? 'SEND' : t.status === 'hashing' ? 'AWOO' : t.error ? tag(t.error) : 'GATHER';
    return h('div', { class: 'task' },
      glyph(g, 26, color),
      h('div', null, h('div', { class: 'nm' }, t.label.replace(/^HOWL · /, '')), h('div', { class: 'st', style: { color } }, `${st}${eta ? ` · ${eta}` : ''}`)),
      h('b', { class: 'boomtxt', style: { fontSize: '22px' } }, `${Math.round(frac * 100)}%`),
      h('div', { class: 'bar', style: { '--c': color } }, h('i', { style: { width: `${frac * 100}%` } })));
  }

  empire.onChange(paintMeters);
  live.onBlock(() => { paintMeters(); paintLive(); });
  live.onState(paintLive);
  wallet.onChange(() => { paintMeters(); paintPaw(); });
  enlisting.onChange(paintPaw);
  pow.onChange(() => { paintHowl(); });
  setInterval(paintMeters, 4000);
  txq.onChange(paintDeeds);
  paintMeters(); paintLive(); paintPaw();

  return {
    slot,
    toggleHowl,
    setRoute(name: string) {
      setMore(false);
      const outing=previous==='passport' && ['nook','lantern','cup','curling','masquerade','practice'].includes(name);
      previous=name;
      ticket.hidden=!outing;
      rail.classList.toggle('outing',outing);
      moreMenu.classList.toggle('outing',outing);
      if (['visit','book','chief','pairs','lantern','cup'].includes(name)) name = 'nook';
      if (name === 'rehearsal') name = 'den';
      toggleHowl(false);
      sound.refresh();
      for (const [k, a] of links) { a.classList.toggle('on', k === name); if (k === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
    },
  };
}
