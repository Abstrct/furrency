#!/usr/bin/env node
/* Refreshes the chain numbers in src/data/structTypes.json from a node's LCD (default: the public
 * testnet). Every key the file already has keeps its JSON type; `type` is the realm's own name for
 * the beast and is never taken from the chain. A struct type the file lacks is an error: it needs a
 * name first.
 *
 *   node scripts/gen-struct-types.mjs [lcd url] [--check] */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const check = args.includes('--check');
const lcd = (args.find((a) => !a.startsWith('--')) || 'https://public.testnet.structs.network').replace(/\/$/, '');
const FILE = fileURLToPath(new URL('../src/data/structTypes.json', import.meta.url));

const before = JSON.parse(readFileSync(FILE, 'utf8'));
const res = await fetch(`${lcd}/structs/struct_type?pagination.limit=500`);
if (!res.ok) throw new Error(`${lcd} answered ${res.status}`);
const live = new Map((await res.json()).StructType.map((t) => [String(t.id), t]));

const as = (like, v, key) => {
  if (typeof like === 'number') { const n = Number(v); if (!Number.isSafeInteger(n)) throw new Error(`${key}: ${v} is not a safe integer`); return n; }
  if (typeof like === 'boolean') return v === true || v === 'true';
  return String(v);
};
const types = before.types.map((t) => {
  const c = live.get(String(t.id));
  if (!c) throw new Error(`struct type ${t.id} is not on ${lcd}`);
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, k === 'type' || !(k in c) ? v : as(v, c[k], `${t.id}.${k}`)]));
});
const extra = [...live.keys()].filter((id) => !before.types.some((t) => String(t.id) === id));
if (extra.length) throw new Error(`new struct types ${extra.join(', ')} need a name in structTypes.json first`);

const text = JSON.stringify({ types });
const changed = before.types.flatMap((t, i) => Object.keys(t).filter((k) => t[k] !== types[i][k]).map((k) => `${t.id}.${k}: ${t[k]} → ${types[i][k]}`));
if (check) {
  if (changed.length) { console.error(`structTypes.json is behind ${lcd}:\n  ${changed.join('\n  ')}`); process.exit(1); }
  console.log(`structTypes.json matches ${lcd}`);
} else {
  writeFileSync(FILE, text);
  console.log(changed.length ? `updated from ${lcd}:\n  ${changed.join('\n  ')}` : `already matches ${lcd}`);
}
