/* Alarms: what other chiefs do to you, told wherever you are. Prowlers arriving over your den, blows
 * on your kin, your king falling, shards snatched — each a loud sign naming who did it, with a way to
 * answer. A comic splash marks the big moments (first dig, first forge, king down). And on return,
 * one sign says what changed while you were away. Read from the chain's own events (the RPC feed),
 * so it works with or without GRASS. */
import { h, confirmBox, toast } from '../core/dom';
import { live } from '../chain/live';
import { empire, type PlayerState } from '../game/empire';
import { wallet } from '../wallet/wallet';
import { roster } from '../net/roster';
import { txq } from '../wallet/queue';
import { audio } from '../core/audio';
import { worldLabel, beastName, fmtAlpha, shards } from '../lore';
import { checkpoint, rememberFall, saveVisit, type Checkpoint } from '../game/homecoming';
import { defense, rememberEncounters, theft } from '../game/encounters';

const nameOf = (pid: string) => {
  const p = empire.players.get(pid);
  const n = (p?.name && p.name !== p.playerId ? p.name : roster.get(pid)?.name) || '';
  // never an anonymous "A CHIEF": the chain always says who, so name them by number when no name is known
  return n ? worldLabel(n).toUpperCase() : `CHIEF ${pid.split('-')[1] || pid}`;
};
const detail = (data: unknown, key: string) => (data && typeof data === 'object' && key in data ? (data as Record<string, unknown>)[key] : data) as Record<string, unknown> | null;

/** A full-screen comic splash: one big word on a burst, gone in a moment. */
export function splash(word: string, sub = '', tone: 'gold' | 'ember' = 'gold') {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { toast(sub ? `${word} · ${sub}` : word, tone === 'gold' ? 'player' : 'enemy', 4000); return; }
  const el = h('div', { class: `splash ${tone}`, role: 'status', 'aria-live': 'assertive' }, h('div', { class: 'splash-burst' }), h('b', null, word), sub ? h('small', null, sub) : null);
  document.body.append(el);
  setTimeout(() => el.classList.add('out'), 3200);
  setTimeout(() => el.remove(), 3800);
}

/* ── the loss log: what was taken from you, by whom, kept until you have seen it ── */
export interface Loss { at: number; text: string; by: string | null; unit?: string; guarded?: boolean }
const lossKey = (pid: string) => `furrency.losses.${pid}`;
const lossL = new Set<() => void>();
export const losses = {
  list(pid: string): Loss[] {
    try {
      const rows = JSON.parse(localStorage.getItem(lossKey(pid)) || '[]');
      return Array.isArray(rows) ? rows.filter(r => typeof r?.text === 'string').slice(-12) : [];
    } catch { return []; }
  },
  add(pid: string, text: string, by: string | null, unit?: string, guarded?: boolean) {
    const l = losses.list(pid);
    // An island refresh can report a disappearance before its confirmed
    // blow arrives. Keep the more specific account, even for identical Kin.
    const old = unit && l.find(r => r.unit === unit);
    if (old) {
      if (!by || old.by) return;
      Object.assign(old, { text, by, guarded });
    } else {
      const last = l.at(-1);
      if (!unit && last?.text === text && last.by === by && Date.now() - last.at < 20_000) return;
      l.push({ at: Date.now(), text, by, unit, guarded });
      if (l.length > 12) l.shift();
    }
    try { localStorage.setItem(lossKey(pid), JSON.stringify(l)); } catch { /* memory only */ }
    for (const f of lossL) f();
  },
  seen(pid: string) { try { localStorage.removeItem(lossKey(pid)); } catch { /* fine */ } for (const f of lossL) f(); },
  onChange(f: () => void) { lossL.add(f); return () => { lossL.delete(f); }; },
};

const once = (key: string) => { try { if (localStorage.getItem(key)) return false; localStorage.setItem(key, '1'); return true; } catch { return false; } };

const fellSeen = new Set<string>();

export function startAlarms(go: (path: string) => void) {
  const said = new Map<string, number>();
  const shout = (key: string, text: string, kind: 'enemy' | 'warn' | 'player', act?: { label: string; run: () => void }, ms = 8000) => {
    const now = Date.now();
    if ((said.get(key) || 0) > now - 15_000) return;
    said.set(key, now);
    toast(text, kind, ms, act);
  };

  live.onTx((tx) => {
    const me = empire.commander;
    if (!me) return;
    // The active arena already shows named blows and the final result.
    // Outside it, keep the call to action available for that Chief.
    const facing = document.querySelector<HTMLElement>('.prowl-view')?.dataset.rival;
    for (const e of tx.events) {
      if (e.type === 'EventAttack') {
        const d = detail(e.data, 'eventAttackDetail');
        const attacker = String(d?.attackerPlayerId || '');
        if(attacker===me.playerId && (d?.attackerHealthAfter===0 || d?.attackerHealthAfter==='0')) {
          rememberFall(me,String(d.attackerStructId||''),tx.height);
        }
        if (!/^1-[1-9]\d{0,17}$/.test(attacker) || attacker === me.playerId || !Array.isArray(d?.eventAttackShotDetail)) continue;
        for (const s of (d?.eventAttackShotDetail as Record<string, unknown>[]) || []) {
          if(!s)continue;
          if(s.blockerDestroyed===true || s.blockerDestroyed==='true') {
            const id = String(s.blockedByStructId || '');
            const guard = me.structs.get(id);
            if (guard && rememberFall(me,id,tx.height)) {
              fellSeen.add(id);
              losses.add(me.playerId,beastName(guard.typeId)+' FELL GUARDING',attacker,id,true);
            }
          }
          const tid = String(s.targetStructId || '');
          const mine = me.structs.get(tid);
          if (!mine) continue;
          const isKing = me.fleet?.commandStruct === tid;
          if (s.targetDestroyed === true || s.targetDestroyed === 'true') {
            rememberFall(me,tid,tx.height);
            const loss = isKing ? 'KING FELL' : beastName(mine.typeId)+' FELL';
            if (attacker!==facing) {
              if (isKing) { splash('YOUR KING FELL','BY '+nameOf(attacker),'ember'); audio.thud(); }
              shout('fell:'+tid,'YOUR '+loss+' · '+nameOf(attacker),'enemy',
                {label:'PAY BACK',run:()=>go('#/prowl/'+attacker)},isKing?30000:20000);
            }
            losses.add(me.playerId,loss,attacker,tid);
            fellSeen.add(tid);
          } else if(attacker!==facing) {
            shout('hit:'+attacker,'POUNCED · '+nameOf(attacker),'enemy',
              {label:'PAY BACK',run:()=>go('#/prowl/'+attacker)},20000);
          }
        }
      }
      if (e.type === 'EventOreTheft') {
        const entry=theft(e.data);
        if(entry?.victim!==me.playerId)continue;
        const {thief,shards:n}=entry;
        rememberEncounters(me.playerId,[{rival:thief,height:tx.height,kind:'stolen',shards:n}]);
        if(thief!==facing) {
          const line='−'+shards(n)+' · '+nameOf(thief);
          splash('SNATCHED!',line,'ember');
          audio.thud();
          shout('theft',line,'enemy',{label:'PAY BACK',run:()=>go('#/prowl/'+thief)},30000);
        }
        losses.add(me.playerId,'−'+shards(n),thief);
      }
      // a kin sold to a depot (from another client) leaves no wreck: it is not lost
      if (e.type === 'EventFleetDepotShipOut') {
        const d = detail(e.data, 'eventFleetDepotShipOutDetail');
        const s = me.structs.get(String(d?.structId || ''));
        if (s) { fellSeen.add(s.id); toast(`${beastName(s.typeId)} · SOLD`, 'player', 6000); }
      }
      if (e.type === 'EventRaid') {
        const d = detail(e.data, 'eventRaidDetail');
        if (d?.planetId === me.planetId && typeof d.fleetId==='string' && d.fleetId !== me.fleetId) {
          const outcome=defense(e.data,me.planetId,d.fleetId);
          if(!outcome)continue;
          const owner = [...empire.players.values()].find((p) => p.fleetId === d.fleetId)?.playerId || roster.roster?.chiefs.find((c) => c.fleetId === d.fleetId)?.id;
          if(outcome!=='arrived') {
            if(owner)rememberEncounters(me.playerId,[{rival:owner,height:tx.height,kind:outcome,shards:0}]);
            if(!owner || owner!==facing)shout('defended',outcome==='held'?'DEN DEFENDED!':'PROWLERS LEFT','player',
              {label:'REPORT',run:()=>go('#/homecoming/'+(owner || 'rivals'))});
            continue;
          }
          // The home Den has a persistent, live Defend action of its own.
          if(!/^#\/den(?:\/daily)?$/.test(location.hash)) {
            shout('prowlers', `PROWLERS! · ${owner ? nameOf(owner) : 'AT YOUR DEN'}`, 'enemy',
              owner ? { label: 'DEFEND', run: () => go(`#/prowl/${owner}`) } : { label: 'DEN', run: () => go('#/den') }, 30000);
          }
          audio.zap();
        }
      }
    }
  });

  /* firsts, from the deeds that land */
  return {
    landed(kind: 'dig' | 'forge', playerId: string) {
      // "first" means the chief's first, not this browser's: a chief who comes back with words already has some
      const p = empire.players.get(playerId);
      const veteran = !!p && (p.alpha > 0n || p.ore > 1);
      if (kind === 'dig' && once(`furrency.first.dig.${playerId}`) && !veteran) splash('FIRST SHARD!', 'NOW FORGE IT', 'gold');
      if (kind === 'forge' && once(`furrency.first.forge.${playerId}`) && !(p && p.alpha > 1_000_000n)) splash('FIRST ALPHA!', 'SAFE FOREVER', 'gold');
    },
  };
}

/* ── while you were away ─────────────────────────────────────────── */

export function watchAway() {
  let active='',saved=0,awaiting=0;
  let prev: { pid: string; kin: Map<string, number> } | null = null;
  let last:Checkpoint|null=null;
  function leave() {
    if(active && last && !awaiting)saveVisit(active,last,false);
    prev=null;awaiting=Date.now();
  }
  function resume() {
    const p=empire.commander;
    if(awaiting && wallet.unlocked && p)void empire.refresh(p.playerId);
  }
  document.addEventListener('visibilitychange',()=>document.hidden?leave():resume());
  window.addEventListener('pagehide',leave);
  window.addEventListener('pageshow',e=>{if(e.persisted)resume();});
  empire.onChange(() => {
    const p = empire.commander;
    if (!p || !wallet.unlocked || document.hidden || p.readAt<awaiting) return;
    const now=checkpoint(p,Date.now());
    if(!now)return;
    const returning=!!awaiting || active!==p.playerId;
    awaiting=0;
    last=now;
    // a kin gone between two reads, with no blow heard and not released by us: say so
    const kin = new Map([...p.structs.values()].filter((s) => !s.destroyed && s.built).map((s) => [s.id, s.typeId] as [string, number]));
    if (prev && prev.pid === p.playerId) {
      for (const [id, type] of prev.kin) {
        if (kin.has(id) || fellSeen.has(id)) continue;
        const released = txq.jobs.some((j) => j.msgs.some((m) => /MsgStructTrash$/.test(m.typeUrl) && (m.value as { structId?: string }).structId === id));
        if (released) continue;
        fellSeen.add(id);
        losses.add(p.playerId, `${beastName(type)} LOST`, null, id);
        toast(`YOUR ${beastName(type)} LOST`, 'enemy', 20000);
      }
    }
    prev = { pid: p.playerId, kin };
    if(returning || now.at-saved>20000) {
      saved=now.at;
      active=p.playerId;
      const letter=saveVisit(active,now,returning);
      if(!letter)return;
      const bits:string[]=[];
      const da=BigInt(letter.alpha||0);
      if(da)bits.push((da>0?'+':'−')+fmtAlpha(da>0?da:-da)+' α');
      if(letter.ore)bits.push((letter.ore>0?'+':'−')+shards(Math.abs(letter.ore)));
      const lost=letter.missing.filter(f=>!fellSeen.has(f.id)).length;
      if(lost)losses.add(active,`−${lost} KIN`,null);
      if(letter.missing.length)bits.push('PACK CHANGED');
      if(letter.arrived.length)bits.push('NEW KIN');
      if(location.hash.startsWith('#/homecoming') || location.hash.startsWith('#/prowl') ||
        matchMedia('(max-height: 480px), (max-width: 760px)').matches)return;
      const owner=active;
      toast(bits.length ? bits.join(' · ') : 'WELCOME BACK!',lost?'warn':'player',10000,
        {label:'READ MAIL',run:()=>{if(wallet.active?.playerId===owner)location.hash='#/homecoming';}});
    }
  });
}

/** Before a prowl: the whole pack goes, the king with it, and shards left at home can be snatched.
 * Asks only when there is something to lose (unforged shards); true when the chief still wants to go. */
export async function leaveDen(p: PlayerState): Promise<boolean> {
  if (!p.ore) return true;
  return confirmBox('DEN LEFT OPEN', [`KING + PACK GO`, `${shards(p.ore)} AT HOME · AT RISK`, 'FORGE → SAFE'], 'PROWL', 'enemy', { stay: 'STAY', safeFirst: true });
}
