/* The network roster: every chief with a den, their clan, their shards in store and their last move.
 * Painted first from this browser's cache (IndexedDB), then read again — from the clan's indexer
 * when signed in (three bulk pages), else from the chain node (every player plus a grid scan) — and
 * kept live between reads by GRASS: a chief's ore or last move changing on the feed patches the
 * roster in place, so the hunt map glows the moment someone digs or forges. */
import { cache } from '../cache/idb';
import { lcd, type RawPlayer } from '../chain/lcd';
import { omenSight, type Sight } from '../realm';
import { grass, type GrassEvent } from '../grass/grass';
import { allChiefs, clan, playerGrid } from './clan';
import { safeEach } from '../core/util';

export interface Chief { id: string; name: string; guildId: string; planetId: string; fleetId: string; address: string; ore: number; lastAction: number }
export interface Roster { at: number; source: 'clan' | 'chain' | 'cache' | 'partial'; chiefs: Chief[] }

const KEY = 'hunt-roster';
const NS = 'roster';
const FRESH_MS = 60_000;

class RosterStore {
  roster: Roster | null = null;
  private byId = new Map<string, Chief>();
  private listeners = new Set<(r: Roster) => void>();
  private loading: Promise<Roster> | null = null;
  private grassOff: (() => void) | null = null;

  onChange(f: (r: Roster) => void) { this.listeners.add(f); if (this.roster) f(this.roster); this.follow(); return () => { this.listeners.delete(f); }; }
  private emit() { if (this.roster) safeEach(this.listeners, (f) => f(this.roster!)); }
  get(id: string) { return this.byId.get(id); }

  /** A close look at a chief can land ahead of the next sweep or live event.
   * Keep the roster in step with the report even after its card closes. */
  observe(id: string, ore: number, lastAction: number) {
    const c = this.get(id);
    if (!c || c.lastAction > lastAction || (c.ore === ore && c.lastAction === lastAction)) return;
    c.ore = ore;
    c.lastAction = lastAction;
    this.emit();
  }

  private take(r: Roster) {
    this.roster = r;
    this.byId = new Map(r.chiefs.map((c) => [c.id, c]));
    this.emit();
  }

  /** The cached roster at once (if any), then a fresh one. */
  async load(force = false): Promise<Roster> {
    if (!this.roster) {
      const e = await cache.entry<Roster>(KEY, NS).catch(() => null);
      if (e?.v?.chiefs?.length) this.take({ ...e.v, source: 'cache' });
    }
    if (!force && this.roster && (this.roster.source === 'clan' || this.roster.source === 'chain') && Date.now() - this.roster.at < FRESH_MS) return this.roster;
    if (!this.loading) this.loading = this.read(force).finally(() => { this.loading = null; });
    return this.loading;
  }

  private async read(force: boolean): Promise<Roster> {
    const r = (await this.fromClan().catch(() => null)) || (await this.fromChain(force));
    // Give a cold snapshot a chance to commit before the UI declares the
    // roster complete. Reloading can abort a pending IndexedDB transaction.
    // A slow disk must never hold up scouting or subsequent live updates.
    const saved = cache.set(KEY, r, 7 * 86_400_000, NS).catch(() => { /* memory only */ });
    if (!this.roster || this.roster.source === 'partial') {
      await Promise.race([saved, new Promise<void>((resolve) => setTimeout(resolve, 250))]);
    }
    this.take(r);
    return r;
  }

  private async fromClan(): Promise<Roster | null> {
    const [chiefs, ore, last] = await Promise.all([allChiefs(), playerGrid('ore'), playerGrid('lastAction')]);
    if (!chiefs?.length || !ore || !last || !await clan.fresh()) return null;
    return {
      at: Date.now(), source: 'clan',
      chiefs: chiefs.filter((c) => c.planetId).map((c) => ({ ...c, ore: ore.get(c.id) ?? 0, lastAction: last.get(c.id) ?? 0 })),
    };
  }

  private async fromChain(force: boolean): Promise<Roster> {
    // On a cold visit the first page is already scoutable. Never replace a
    // complete snapshot with a partial one or write progress to IndexedDB.
    const chiefs: Chief[] = [];
    let sight: Map<string, Sight> | null = null;
    const stats = omenSight(force).then((map) => {
      sight = map;
      for (const c of chiefs) {
        c.ore = map.get(c.id)?.ore ?? 0;
        c.lastAction = map.get(c.id)?.lastAction ?? 0;
      }
    }).catch(() => { /* Keep collecting searchable names when the grid fails. */ });
    const onPage = (rows: RawPlayer[]) => {
      for (const p of rows) {
        if (!p.planetId) continue;
        const values = sight?.get(p.id);
        chiefs.push({
          id: p.id, name: p.name || '', guildId: p.guildId || '', planetId: p.planetId, fleetId: p.fleetId, address: p.primaryAddress,
          ore: values?.ore ?? 0, lastAction: values?.lastAction ?? 0,
        });
      }
      if (!this.roster && chiefs.length && this.listeners.size) {
        this.take({ source: 'partial', at: Date.now(), chiefs: chiefs.slice() });
      }
    };
    await Promise.all([lcd.list<RawPlayer>('player', 'Player', { onPage }), stats]);
    if (!sight) {
      // On a cold miss names are still searchable. Preserve a complete snapshot
      // on a warm miss, and let the caller retry without caching the partial one.
      if (!this.roster || this.roster.source === 'partial') {
        this.take({ at: Date.now(), source: 'partial', chiefs });
      }
      throw new Error('Grid unavailable');
    }
    return { at: Date.now(), source: 'chain', chiefs };
  }

  /** GRASS: grid changes of players patch the roster live. GRASS replays nothing it missed while
   * down, so once it is back the roster is read again in full. */
  private follow() {
    if (this.grassOff) return;
    let was = grass.state;
    grass.onState((s) => { if (s === 'live' && was !== 'live' && was !== 'idle' && this.roster) void this.load(true).catch(() => { /* keep the previous snapshot */ }); was = s; });
    let dirty = 0;
    this.grassOff = grass.on({ kind: 'grid', category: ['ore', 'lastAction'] }, (e: GrassEvent) => {
      const id = e.objectId && /^1-\d+$/.test(e.objectId) ? e.objectId : null;
      const c = id ? this.byId.get(id) : undefined;
      if (!c) return;
      const v = Number(e.data.value ?? 0) || 0;
      if (e.category === 'ore') c.ore = v; else c.lastAction = v;
      // many grid ticks arrive together: tell the listeners once a moment
      if (!dirty) dirty = window.setTimeout(() => { dirty = 0; this.emit(); }, 400);
    });
  }
}

export const roster = new RosterStore();
