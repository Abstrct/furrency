/* Becoming a commander: join a guild (the guild's signer creates your player on chain from a
 * signed request), then claim a planet. Also how replicants are born — the same signup at
 * another HD index.
 *
 * Signup goes through the guild API (POST /api/auth/signup with a signature over
 * `GUILD{guildId}ADDRESS{address}NONCE{proxyNonce}`); the guild's transaction agent then
 * broadcasts MsgGuildMembershipJoinProxy. The new player id appears on chain a block or few later. */
import { welcomeChief } from './chief';
import { welcomeFestival } from './lantern';
import { welcomeHome } from './home';
import { welcomeCards } from './postcards';
import { welcomeCup } from './cup-storage';
import { carryIce } from './icebox-storage';
import { welcomeBill } from './playbill-storage';
import { wallet } from '../wallet/wallet';
import { txq } from '../wallet/queue';
import { lcd, num } from '../chain/lcd';
import { sleep } from '../core/util';
import { relayFetch, RELAY_BASE } from '../guild/relay';
import { guilds, guildApiBase } from '../guild/directory';

export { relaySession } from '../guild/relay';

export interface GuildEntry {
  id: string;
  chain: { owner: string; joinInfusionMinimum: string; entrySubstationId: string; primaryReactorId: string; endpoint: string };
  meta: { name?: string; tag?: string; description?: string; logo?: string; website?: string; webapp?: string } | null;
  services: { guild_api: string | null; grass: string | null; matrix: string | null } | null;
  error: string | null;
}

/** The guild directory (one cache for the whole client: src/guild/directory.ts). */
export function relayGuilds(): Promise<GuildEntry[]> {
  return guilds() as unknown as Promise<GuildEntry[]>;
}

/** A call to a guild's own API: through the relay when there is one, else straight to the address
 * its guild.json names (which works only if that host sends CORS). */
export async function guildApi<T = unknown>(guildId: string, path: string, init: RequestInit = {},
  beforeSend?: () => void): Promise<{ status: number; success: boolean; data: T; errors: Record<string, string>; retryAfter: number }> {
  const rest = path.replace(/^\//, '');
  const headers = { accept: 'application/json', ...(init.body ? { 'content-type': 'application/json' } : {}), ...(init.headers || {}) };
  let r: Response;
  if (RELAY_BASE !== null) {
    beforeSend?.();
    r = await relayFetch(`/__relay/guild/${guildId}/api/${rest}`, { ...init, headers });
  } else {
    const base = await guildApiBase(guildId);
    beforeSend?.();
    if (!base) throw new Error('This coven’s hall can’t be reached from here. Choose another coven.');
    try { r = await fetch(base + rest, { ...init, headers, credentials: 'omit', referrerPolicy: 'no-referrer' }); }
    catch { throw new Error('This coven’s hall did not answer. Try again in a moment, or choose another coven.'); }
  }
  let j: { success?: boolean; data?: T; errors?: Record<string, string> } = {};
  try { j = await r.json(); } catch { /* not json */ }
  const wait = Number(r.headers.get('retry-after'));
  return { status: r.status, success: !!j.success, data: j.data as T, errors: (j.errors && typeof j.errors === 'object' && !Array.isArray(j.errors) ? j.errors : {}), retryAfter: Number.isFinite(wait) && wait > 0 ? wait : 0 };
}

/** Sign up account `index` with guild `guildId` under `username`; resolves with the new player id. */
export async function joinGuild(index: number, guildId: string, username: string, onStep: (s: string) => void = () => {}): Promise<string> {
  const acct = wallet.account(index);
  if (!acct?.address) throw new Error('No such account');
  // Forgetting a Paw and making another one can reuse this index while a
  // request is in flight. Bind the continuation to the original address.
  const address = acct.address;
  function checkPaw() {
    if (wallet.account(index)?.address !== address) throw new Error('Paw changed');
  }
  function lookup() {
    checkPaw();
    return lcd.address(address).catch(() => null);
  }
  // setAccount notifies mounted rooms synchronously. Prepare the first Paw's
  // guest inventory before those rooms read it or accept another pet / edit.
  function joined(playerId: string) {
    if (index === 0 && !acct?.playerId) {
      for (const copy of [welcomeHome, welcomeChief, welcomeCards, welcomeFestival, welcomeCup, welcomeBill, carryIce]) {
        try { copy(playerId); } catch { /* Cosmetic storage cannot fail a signup. */ }
      }
    }
    checkPaw();
    wallet.setAccount(index, { playerId });
    return playerId;
  }
  onStep('READ');
  const known = await lookup();
  checkPaw();
  if (known?.playerId && known.playerId !== '1-0') return joined(known.playerId);
  // A fresh address has proxyNonce 0; the chain checks the nonce it holds.
  const message = `GUILD${guildId}ADDRESS${address}NONCE0`;
  const sig = wallet.signMessage(index, message);
  if (sig.address !== address) throw new Error('Paw changed');
  onStep('ASK CLAN');
  // The same signed request each time: a busy clan (429) is waited out as it asks, never re-signed.
  const body = JSON.stringify({ primary_address: sig.address, signature: sig.signature, pubkey: sig.pubkey, guild_id: guildId, username });
  const signup = () => guildApi(guildId, 'auth/signup', { method: 'POST', body }, checkPaw);
  let r = await signup();
  checkPaw();
  for (let i = 0; r.status === 429 && i < 4; i++) {
    onStep('CLAN BUSY');
    await sleep(Math.min(120, r.retryAfter || 10 * 2 ** i) * 1000);
    checkPaw();
    r = await signup();
    checkPaw();
  }
  if (!(r.status === 202 || r.success || /exist/i.test(Object.values(r.errors).join(' ')))) {
    throw new Error('The coven refused you: ' + (Object.values(r.errors).join('; ') || `HTTP ${r.status}`));
  }
  onStep('WAIT CLAN');
  // From 2 s, doubling to 30 s, for about four minutes: GRASS or a timeout is no answer, only the chain.
  for (let gap = 2000, spent = 0; spent < 240_000; spent += gap, gap = Math.min(30_000, gap * 2)) {
    await sleep(gap);
    const a = await lookup();
    checkPaw();
    if (a?.playerId && a.playerId !== '1-0') {
      joined(a.playerId);
      onStep(`CHIEF ${a.playerId}`);
      return a.playerId;
    }
  }
  throw new Error('The coven took your oath, but no warden appeared in 4 minutes. It may yet — look again soon.');
}

/** Claim a fresh planet (a player with none, or whose planet is spent). */
export function explore(index: number, playerId: string) {
  return txq.enqueue({ typeUrl: '/structs.structs.MsgPlanetExplore', value: { playerId } }, { account: index, playerId, label: 'ROAM · FIRST DEN', source: 'you' });
}

/** Whether the player's current planet still has ore to take. */
export async function planetSpent(planetId: string): Promise<boolean> {
  if (!planetId) return true;
  // A read failure is "don't know", never "spent": exploring on a hiccup abandons a planet.
  const p = await lcd.planet(planetId).catch(() => undefined);
  if (p === undefined) return false;
  return !p || p.Planet.status === 'complete' || num(p.gridAttributes?.ore) <= 0;
}
