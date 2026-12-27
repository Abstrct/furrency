/** A village detour can remember a public rival. Route text never selects
 * an attacker or represents an instruction to dispatch anything. */
export function scoutPath(param?: string) {
  const village = param === 'lantern' || !!param?.startsWith('lantern~');
  const shards = param === 'shards';
  const raw = village ? param?.slice(8) : param;
  const target = raw && /^1-\d{1,18}$/.test(raw) ? raw : null;
  function link(place: 'practice' | 'hunt' | 'prowl', rival = target, rich = shards) {
    if (place === 'hunt' && !village && !rival && rich) return '#/hunt/shards';
    const suffix = [village && 'lantern', rival].filter(Boolean).join('~');
    return '#/' + place + (suffix ? '/' + suffix : '');
  }
  return { village, shards, target, link };
}
