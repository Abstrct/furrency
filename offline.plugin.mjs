/* Build the worker from this deployment's bytes, including lazy chunks.
 * A failed or mixed deployment must not replace a working offline copy. */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const emitted = /^assets\/[\w.-]+\.(js|mjs|css|wasm|png|webp|avif|svg|woff2)$/;
const artwork = /^(?:[\w-]+\.(?:webp|svg|ico|png|avif)|fonts\/[\w.-]+\.woff2|manifest\.webmanifest)$/;
const integrity = bytes => 'sha256-' + createHash('sha256').update(bytes).digest('base64');

export function offlinePlugin(buildId) {
  let publicDir;
  return {
    name: 'furrency-offline', apply: 'build', enforce: 'post',
    configResolved(config) { publicDir = config.publicDir; },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        if (!bundle['index.html']) return; // A worker-only bundle has no shell.
        const files = [];
        for (const [name, item] of Object.entries(bundle)) {
          if (name !== 'index.html' && !emitted.test(name)) continue;
          files.push([name, integrity(item.type === 'asset' ? item.source : item.code)]);
        }
        for (const relative of readdirSync(publicDir, { recursive: true })) {
          const name = relative.replaceAll('\\', '/');
          if (name === 'og.png' || !artwork.test(name)) continue;
          files.push([name, integrity(readFileSync(join(publicDir, relative)))]);
        }
        files.sort(([a], [b]) => a.localeCompare(b));
        const worker = readFileSync(new URL('./offline.worker.js', import.meta.url), 'utf8');
        const source = worker.replace('__STATIC_EDITION__', JSON.stringify(buildId))
          .replace('__STATIC_FILES__', JSON.stringify(files));
        this.emitFile({ type: 'asset', fileName: 'sw.js', source });
      },
    },
  };
}
