/* Enlisting in the background: the vault is made (if there is none), the guild is asked to create
 * the player, and a planet is claimed — while the commander is already in the game. The guild's
 * signer takes a block or several; this tracks the steps for whoever wants to show them, and
 * survives a reload (the pending request is kept and resumed on boot). */
import { wallet } from '../wallet/wallet';
import { explore, joinGuild } from './onboard';
import { needsFirstDen } from './arrival';
import { lcd } from '../chain/lcd';
import { empire } from './empire';
import { toast } from '../core/dom';
import { audio } from '../core/audio';
import { worldLabel } from '../lore';
import { safeEach } from '../core/util';

export interface Enlistment {
  index: number;
  name: string;
  guildId: string;
  guildName: string;
  status: 'running' | 'done' | 'failed';
  steps: string[];
  error?: string;
  playerId?: string;
  resumed?: boolean;
}

const KEY = 'furrency.oath.pending';
type Pending = Pick<Enlistment, 'index' | 'name' | 'guildId' | 'guildName' | 'resumed'>;

let current: Enlistment | null = null;
const listeners = new Set<() => void>();
const emit = () => safeEach(listeners, (f) => f());

export const enlisting = {
  get current(): Enlistment | null { return current; },
  get running(): boolean { return current?.status === 'running'; },
  onChange(f: () => void) { listeners.add(f); return () => listeners.delete(f); },
};

/** Name a commander and join a guild. Makes the vault first when there is none. Resolves once the
 * request is under way (not when the player lands): the rest happens in the background. */
export async function enlist(name: string, guildId: string, guildName: string, index = wallet.activeIndex) {
  if (current?.status === 'running') throw new Error('Already swearing the oath');
  if (wallet.state === 'empty') await wallet.createInstant();
  // Another tab made the vault after this one booted: it opens the same way here.
  if (!wallet.unlocked && wallet.deviceSealed) await wallet.restore();
  if (!wallet.unlocked) throw new Error('Unseal your soulstone to swear the oath');
  wallet.setAccount(index, { label: name });
  const p: Pending = { index, name, guildId, guildName };
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* resumes only this visit */ }
  void run(p);
}

/** On boot: a signup that was waiting for the guild when the page closed picks up again. */
export function resumeEnlist() {
  let p: Pending | null = null;
  try { p = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { p = null; }
  if (!p || current) return;
  const a = wallet.account(p.index);
  if (!a || !wallet.unlocked) { if (!a) clear(); return; }
  void run({ ...p, resumed: true });
}

/** Only reset when the clan declined or had no signup endpoint. An
 * unanswered request could still land, so leave its identity intact. */
export function canEditEnlistment() {
  return current?.status === 'failed' && /refused you|hall can.t be reached/i.test(current.error || '');
}
export function editEnlistment() {
  if (!canEditEnlistment()) return;
  clear(); current = null; emit();
}

export function retryEnlist() {
  const c = current;
  if (c?.status === 'failed') void run({ index: c.index, name: c.name, guildId: c.guildId, guildName: c.guildName });
}

function clear() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

/** One tab at a time talks to the guild (a second signup or a second explore would misfire). A tab
 * that finds another already at it just watches for the player to land. */
function run(p: Pending): Promise<void> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (!locks?.request) return work(p);
  return locks.request('furrency-oath', { ifAvailable: true }, (lock) => (lock ? work(p) : watch(p))).catch(() => undefined);
}

async function watch(p: Pending) {
  const job: Enlistment = { index: p.index, name: p.name, guildId: p.guildId, guildName: p.guildName, resumed: p.resumed, status: 'running', steps: ['OTHER TAB'] };
  current = job;
  emit();
  for (let i = 0; i < 60 && current === job; i++) {
    await new Promise((r) => setTimeout(r, 8000));
    await wallet.resolvePlayers();
    const pid = wallet.account(p.index)?.playerId;
    if (pid && current === job) { job.playerId = pid; job.status = 'done'; emit(); void empire.refresh(pid); return; }
  }
  // A closed tab cannot finish a join. Let the player retry the same request
  // instead of showing “joining” forever after the last check.
  if (current === job) {
    job.status = 'failed';
    job.error = 'No confirmation from the other tab.';
    emit();
  }
}

async function work(p: Pending) {
  const job: Enlistment = { index: p.index, name: p.name, guildId: p.guildId, guildName: p.guildName, resumed: p.resumed, status: 'running', steps: [] };
  current = job;
  emit();
  // A forget mid-way abandons this job: nothing it learns afterwards is shown or acted on.
  const live = () => current === job;
  const step = (s: string) => { if (!live()) return; job.steps = [...job.steps, s]; emit(); };
  try {
    const pid = await joinGuild(p.index, p.guildId, p.name, step);
    if (!live()) return;
    job.playerId = pid;
    // A player that landed while the page was closed may not have claimed its planet yet.
    const pl = await lcd.player(pid).catch(() => null);
    if (!live()) return;
    if (needsFirstDen(pid, pl?.Player)) { step('ROAM'); explore(p.index, pid); }
    // The ticket already updates in place. A second announcement would
    // cover its controls on small phones.
    const announced = typeof document !== 'undefined' && !!document.querySelector('.arrival-card');
    clear();
    job.status = 'done';
    emit();
    audio.stinger('secure', 0.6);
    if (!announced) toast(`JOINED · ${worldLabel(p.guildName).toUpperCase()}`, 'player', 3500);
    void empire.refresh(pid);
  } catch (e) {
    if (!live()) return;
    job.status = 'failed';
    job.error = (e as Error).message;
    emit();
    if (typeof document !== 'undefined' && !document.querySelector('.arrival-card')) {
      toast('JOIN UNCONFIRMED', 'enemy', 7000, { label: 'REVIEW', run: () => { location.hash = '#/den'; } });
    }
  }
}

/** Off the vault's forget: nothing to resume. */
wallet.onForget(() => { clear(); current = null; emit(); });
