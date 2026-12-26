import { defineConfig } from 'vite';
// @ts-expect-error — plain ESM module, no types
import { relayPlugin } from './relay/relay.mjs';
// @ts-expect-error — plain ESM module, no types
import { sitePlugin } from './site.plugin.mjs';
// @ts-expect-error — plain ESM module, no types
import { offlinePlugin } from './offline.plugin.mjs';

/* In dev the relay (borrowed from the ledger client) proxies guild signup and the guild directory,
 * which send no CORS headers. A build talks to the guild servers directly unless it was built with
 * VITE_RELAY_URL (src/guild/relay.ts). Nothing else here talks to anything but the chain. */
const headers = { 'x-frame-options': 'DENY', 'content-security-policy': "frame-ancestors 'none'" };
const buildId = Date.now().toString(36);

export default defineConfig({
  // Relative, so one build works at a domain's root or under a path (a GitHub Pages project site).
  base: './',
  plugins: [relayPlugin(), sitePlugin(), offlinePlugin(buildId)],
  define: { __BUILD_ID__: JSON.stringify(buildId) },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
  },
  worker: { format: 'es' },
  server: { port: 5193, host: true, cors: false, headers },
  preview: { port: 5193, cors: false, headers },
});
