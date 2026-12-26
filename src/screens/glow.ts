/* Glow: where alpha becomes power. Every clan keeps a sun (the chain's reactors); feed alpha to one
 * and your den's glow rises, pull it back and it falls. Your link (substation) and your glow meter
 * are read live. FEED and PULL sign MsgReactorInfuse / MsgReactorDefuse against the chief's vault
 * (game/funds.ts gathers or unwinds the rest in the same tx). */
import { h, toast, confirmBox, keepFocus, modal, stable } from '../core/dom';
import type { Ctx, Screen } from './types';
import './glow.css';
import { glyph } from '../ui/glyphs';
import { lcd, big, infusionOwner, type Grid, type RawInfusion, type RawReactor } from '../chain/lcd';
import { prepareReactorDefuse, prepareReactorInfuse, spendableAlpha } from '../game/funds';
import { parseAlpha } from '../core/util';
import { guilds, type GuildEntry } from '../guild/directory';
import { empire, type PlayerState } from '../game/empire';
import { wallet } from '../wallet/wallet';
import { txq } from '../wallet/queue';
import { clanColor, clanName, fmtAlpha, fmtMana } from '../lore';
import { audio } from '../core/audio';

interface Sun { r: RawReactor; grid: Grid | null; commission: number }

export function glow(ctx: Ctx): Screen {
  const mine = h('div', { class: 'grid glow-mine' });
  const suns = h('div', { class: 'grid glow-suns' });
  const title = h('h2', { class: 'h2' }, glyph('glow', 30, 'var(--cyan)'), 'YOUR GLOW');
  const el = h('div', { class: 'screen scrolls glow-view' },
    h('section', { class: 'glow-sky' },
      h('div', { class: 'page' }, h('h1', null, 'GLOW'),
        h('p', null, 'Feed Alpha to a clan sun to power your kin. Each sun keeps a cut.'))),
    h('div', { class: 'page' }, title, mine,
      h('h2', { class: 'h2' }, glyph('sun', 30, 'var(--yellow)'), 'CLAN SUNS'), suns));
  let list: Sun[] = [];
  let feeds: RawInfusion[] = [];
  let link: Grid | null = null;
  let clans = new Map<string, GuildEntry>();
  let loaded = false, failed = false, feedsKnown = false, left = false, gen = 0;
  // Several suns may share a name, especially the unclaimed ones. Carry the
  // same sun number from the card through confirmation and into the deed log.
  const name = (r: RawReactor) => clanName(r.guildId, clans.get(r.guildId)?.meta?.name) + ' #' + r.id.replace(/^\d+-/, '');

  async function load(g: number) {
    const p = empire.commander;
    const [rs, inf, gs, sub] = await Promise.all([
      lcd.list<RawReactor>('reactor', 'Reactor'),
      p ? lcd.list<RawInfusion>('infusion', 'Infusion').catch(() => null) : Promise.resolve([] as RawInfusion[]),
      guilds().catch(() => [] as GuildEntry[]),
      p?.substationId ? lcd.entity<{ gridAttributes?: Grid }>('substation', p.substationId).then((r) => r.gridAttributes || {}).catch(() => null) : Promise.resolve(null),
    ]);
    if (left || g !== gen) return;
    const grids = await Promise.all(rs.map((r) => lcd.entity<{ gridAttributes?: Grid }>('reactor', r.id).then((x) => x.gridAttributes || {}).catch(() => null)));
    if (left || g !== gen) return;
    clans = new Map(gs.map((c) => [c.id, c]));
    list = rs.map((r, i) => ({ r, grid: grids[i], commission: Number(r.defaultCommission || 0) })).sort((a, b) => Number(big(b.grid?.fuel) - big(a.grid?.fuel)));
    // A chief's stake in one sun can sit in several positions: the vault's, and any infused from
    // their own addresses before v0.22.0. Shown as one feed per sun.
    const mine = new Map<string, RawInfusion>();
    for (const i of inf ?? []) {
      if (i.destinationType !== 'reactor' || infusionOwner(i) !== p!.playerId) continue;
      const was = mine.get(i.destinationId);
      mine.set(i.destinationId, was ? { ...was, fuel: (big(was.fuel) + big(i.fuel)).toString() } : i);
    }
    feedsKnown = inf !== null;
    feeds = [...mine.values()];
    link = sub; loaded = true; failed = false;
    if (!feedsKnown || grids.includes(null) || (p?.substationId && !link)) retry = window.setTimeout(read, 15000);
    paint();
  }

  function guard(): PlayerState | null {
    const p = empire.commander;
    if (!p) { toast('NO CHIEF', 'warn', 5000, { label: 'JOIN', run: () => ctx.pact() }); return null; }
    if (!wallet.unlocked) { toast('PAW LOCKED', 'warn', 5000, { label: 'UNLOCK', run: () => ctx.pact() }); return null; }
    return p;
  }

  const exact = (n: bigint) => (n / 1_000_000n).toString() + (n % 1_000_000n ? '.' + (n % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '') : '');
  function feedDialog(s: Sun, pull = false) {
    const p = guard(); if (!p) return;
    const fed = big(feeds.find((f) => f.destinationId === s.r.id)?.fuel);
    const max = pull ? fed : spendableAlpha(p);
    if (!pull && max <= 0n) { toast('NO ALPHA · FORGE FIRST', 'warn', 5000, { label: 'DEN', run: () => ctx.go('#/den') }); return; }
    const amt = h('input', { id: 'feed-amt', type: 'text', maxLength: 80, value: max < 1_000_000n ? exact(max) : '1', inputMode: 'decimal' }) as HTMLInputElement;
    const preview = h('p', { class: 'boomtxt', style: { fontSize: '22px', minHeight: '28px', margin: '6px 0' } });
    const upd = () => {
      const u = parseAlpha(amt.value) ?? 0n;
      const cut = BigInt(Math.round(s.commission * 1e6));
      const yours = (u * (1_000_000n - cut) + 500_000n) / 1_000_000n;
      submit.disabled = u <= 0n || u > max;
      preview.textContent = u <= 0n ? 'ENTER ALPHA · UP TO 6 DECIMALS' : u > max ? `MAX ${exact(max)} α` : pull ? `EST. −${fmtMana(yours)} GLOW · SLOW` : `EST. +${fmtMana(yours)} GLOW · ${(s.commission * 100).toFixed(0)}% TO SUN`;
      preview.style.color = submit.disabled ? 'var(--pink)' : '';
    };

    const veil = h('div', { class: 'veil', onclick: (e: Event) => { if (e.target === veil) veil.remove(); } }, h('section', { class: 'panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': pull ? 'Pull' : 'Feed' },
      h('div', { class: 'dlg-head' }, h('h2', { style: { color: pull ? 'var(--pink)' : 'var(--orange)', overflowWrap: 'anywhere' } }, `${pull ? 'PULL' : 'FEED'} · ${name(s.r)}`), h('button', { type: 'button', class: 'x', 'aria-label': 'Close', onclick: () => veil.remove() }, glyph('close', 20, '#FFF8E7'))),
      h('div', { class: 'row' }, glyph('alpha', 32, '#0A0612'), h('span', { class: 'big-num', style: {overflowWrap:'anywhere'} }, exact(max)), h('span', { class: 'tag' }, pull ? 'FED HERE' : 'HAVE')),
      h('div', { class: 'field' }, h('label', { for: 'feed-amt' }, 'ALPHA'), amt), preview,
      h('div', { class: 'row end' },
        h('button', { type: 'button', class: 'cbtn paper', onclick: () => veil.remove() }, 'NO'),
        h('button', { type: 'button', class: pull ? 'cbtn pink' : 'cbtn orange', onclick: async () => {
          const u = parseAlpha(amt.value) ?? 0n;
          if (u <= 0n || u > max) return;
          if (pull && !(await confirmBox('PULL?', [name(s.r), exact(u) + ' α', 'GLOW DROPS NOW', 'ALPHA BACK · SLOW'], 'PULL'))) return;
          if (left || !veil.isConnected || empire.commander?.playerId !== p.playerId) return;
          veil.remove();
          try {
            // Read at one block, and sent as one tx: a feed tops the vault up from the chief's own
            // addresses first; a pull takes the vault's stake first, then theirs.
            const msgs = pull ? await prepareReactorDefuse(p, s.r.validator, u) : await prepareReactorInfuse(p, s.r.validator, u);
            const job = txq.enqueue(msgs,
              { account: p.account, playerId: p.playerId, label: `${pull ? 'PULL' : 'FEED'} · ${exact(u)} α · ${name(s.r)}`, source: 'you' });
            audio.coin();
            const off = txq.onSettled((j) => {
              if (j.id !== job.id) return;
              off();
              if (j.status === 'success' && !left) setTimeout(() => { if (!left) read(); }, 1200);
            });
            offs.push(off);
          } catch (e) { toast((e as Error).message, 'enemy'); }
        } }, glyph(pull ? 'pull' : 'feed', 20, pull ? '#FFF8E7' : '#0A0612'), pull ? 'PULL' : 'FEED'))));
    const submit = veil.querySelector<HTMLButtonElement>('.row.end button:last-child')!;
    amt.addEventListener('input', upd); upd();
    veil.addEventListener('keydown', (e) => { if (e.key === 'Escape') veil.remove(); });
    document.body.append(veil);
    offs.push(() => veil.remove());
    modal(veil, () => amt);
    setTimeout(() => amt.select(), 60);
  }

  const card = (c: string, g: Parameters<typeof glyph>[0], word: string, big2: string, rows: (Node | string | null)[]) =>
    h('section', { class: 'card', style: { '--c': c } }, h('div', { class: 'row', style: { gap: '8px' } }, glyph(g, 26, c), h('span', { class: 'tag' }, word)), h('div', { class: 'big-num' }, big2), ...rows);

  function paintMine() { stable(mine, fillMine); }
  function fillMine(mine: HTMLElement) {
    const p = empire.commander;
    title.hidden = !p;
    if (!p) {
      mine.append(h('aside', { class: 'glow-guest' }, glyph('glow', 36, 'var(--yellow)'),
        h('div', null, h('h3', null, 'Power your den'), 'Join a clan to share its Glow. Nap a kin to free up power.'),
        h('button', { type: 'button', class: 'cbtn yellow', onclick: () => ctx.pact() }, 'JOIN')));
      return;
    }
    const cap = p.capacity + p.connectionCapacity, load = p.load + p.structsLoad;
    const fed = feeds.reduce((a, f) => a + big(f.fuel), 0n);
    mine.append(
      card('var(--cyan)', 'glow', 'SPARE GLOW', cap >= load ? fmtMana(cap - load) : `−${fmtMana(load - cap)}`, [
        h('div', { class: 'bar', style: { '--c': p.online ? 'var(--cyan)' : 'var(--pink)' } }, h('i', { style: { width: `${cap > 0n ? Math.min(100, Number(load * 100n / cap)) : 0}%` } })),
        h('span', { class: 'tag' }, `USE ${fmtMana(load)} · HAVE ${fmtMana(cap)}`),
        h('span', { class: 'tag' }, `OWN ${fmtMana(p.capacity)} · CLAN SHARE ${fmtMana(p.connectionCapacity)}`),
        p.connectionCapacity > 0n ? h('span', { class: 'chip', style: { color: 'var(--cyan)' } }, 'CLAN SHARE · SPLIT') : null,
        p.online ? null : h('span', { class: 'refusal' }, 'LOW GLOW · KIN NAP')]),
      card('var(--green)', 'clan', 'LINK', link ? `${link.connectionCount || 0} DENS` : p.substationId ? '…' : 'NONE', [h('span', { class: 'tag' }, link ? `EACH UP TO ${fmtMana(big(link.connectionCapacity))}` : 'CLAN LINK')]),
      card('var(--yellow)', 'feed', 'YOUR FEED', feedsKnown ? `${fmtAlpha(fed)} α` : '…', [h('span', { class: 'tag' }, !feedsKnown ? loaded ? 'RETRYING' : 'LOOKING' : feeds.length ? `${feeds.length} SUN${feeds.length > 1 ? 'S' : ''}` : 'NOTHING FED')]),
      card('var(--pink)', 'alpha', 'ALPHA', fmtAlpha(spendableAlpha(p)), [h('span', { class: 'tag' }, spendableAlpha(p) > 0n ? 'READY TO FEED' : 'FORGE FIRST')]));
  }

  function paintSuns() { stable(suns, fillSuns); }
  function fillSuns(suns: HTMLElement) {
    if (!loaded) { suns.append(h('p', { class: 'boomtxt', style: { fontSize: '24px' } }, 'LOOKING…')); return; }
    if (failed) { suns.append(h('span', { class: 'refusal' }, 'NET DOWN · RETRYING')); return; }
    const me = empire.commander;
    const ours = me ? clans.get(me.guildId)?.chain?.primaryReactorId : undefined;
    if (!list.length) suns.append(h('p', null, 'No clan suns found.'));
    for (const s of list) {
      const c = clanColor(s.r.guildId);
      const fedHere = feeds.find((f) => f.destinationId === s.r.id);
      suns.append(h('section', { class: 'card', style: { '--c': c } },
        h('div', { class: 'row between' }, h('h3', null, name(s.r)), glyph('sun', 30, c)),
        ours === s.r.id ? h('span', { class: 'chip fill', style: { '--c': 'var(--yellow)' } }, glyph('clan', 14, '#0A0612'), 'YOUR CLAN') : null,
        !s.grid ? h('span', { class: 'tag' }, 'SUN UNAVAILABLE · RETRYING') : h('dl', { class: 'facts' },
          h('div', null, h('dt', null, 'FED'), h('dd', null, `${fmtAlpha(big(s.grid.fuel))} α`)),
          h('div', null, h('dt', null, 'CUT'), h('dd', null, `${(s.commission * 100).toFixed(0)}%`)),
          h('div', null, h('dt', null, 'GLOW'), h('dd', null, fmtMana(big(s.grid.capacity) || big(s.grid.power)))),
          h('div', null, h('dt', null, 'YOURS'), h('dd', { style: { color: fedHere ? 'var(--yellow)' : '' } }, fedHere ? `${fmtAlpha(big(fedHere.fuel))} α` : me && !feedsKnown ? '…' : '—'))),
        !me || !s.grid ? null : h('div', { class: 'row' },
          h('button', { type: 'button', class: 'cbtn small orange', onclick: () => feedDialog(s) }, glyph('feed', 18, '#0A0612'), 'FEED'),
          fedHere ? h('button', { type: 'button', class: 'cbtn small paper', onclick: () => feedDialog(s, true) }, glyph('pull', 18, '#0A0612'), 'PULL') : null)));
    }
  }

  function paint() { if (!left) keepFocus(el, () => { paintMine(); paintSuns(); }); }
  const offs: (() => unknown)[] = [empire.onChange(paint)];
  let retry = 0;
  const read = (): void => {
    clearTimeout(retry);
    const g = ++gen;
    load(g).catch(() => {
      if (left || g !== gen) return;
      loaded = true; failed = true; feedsKnown = false; paint();
      retry = window.setTimeout(read, 9000);
    });
  };
  let chief = empire.commander?.playerId;
  offs.push(empire.onChange(() => {
    if (chief === empire.commander?.playerId) return;
    chief = empire.commander?.playerId;
    feeds = []; feedsKnown = false; link = null; paint(); read();
  }));
  paint(); read();
  return { el, title: 'GLOW', leave: () => { left = true; clearTimeout(retry); offs.forEach((f) => f());  } };
}
