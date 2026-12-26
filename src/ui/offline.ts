/* Install only on request, and only on the built static site. Never touch a
 * broader registration or a different app's worker at the same scope. */
import { h } from '../core/dom';
import { glyph } from './glyphs';

export function offlineControl(): HTMLElement {
  const button = h('button', {
    type: 'button', class: 'more-item offline-control', hidden: true,
    style: { border: '0', backgroundColor: 'transparent', textAlign: 'left', width: '100%' },
  });
  if (!import.meta.env.PROD || !window.isSecureContext || !('serviceWorker' in navigator) || !('caches' in window)) return button;
  const base = new URL(import.meta.env.BASE_URL, document.baseURI).href;
  const script = new URL('sw.js?furrency', base).href;
  const prefix = 'furrency.static:' + base + '|';
  let busy = false;
  const watching = new WeakSet<ServiceWorkerRegistration>();
  const status = h('small', { 'aria-live': 'polite' });
  const label = h('span');
  const cloud = glyph('sky', 24, 'var(--green)');
  cloud.style.flexShrink = '0';
  button.append(cloud, h('span', { style: { minWidth: '0' } }, label, status));

  function show(title: string, note: string, disabled = false) {
    label.textContent = title;
    status.textContent = note;
    button.hidden = false;
    button.disabled = disabled;
    button.setAttribute('aria-busy', String(disabled));
  }

  async function registration() {
    const reg = await navigator.serviceWorker.getRegistration(base);
    if (!reg) return;
    if (reg.scope !== base || [reg.installing, reg.waiting, reg.active].some(w => w && w.scriptURL !== script)) throw Error('Different scope');
    return reg;
  }

  async function inspect() {
    if (busy) return;
    try {
      const reg = await registration();
      if (busy) return;
      if (!reg) { show('OFFLINE PLAY', 'SAVE GAME FILES'); return; }
      if (!watching.has(reg)) {
        watching.add(reg);
        reg.addEventListener('updatefound', inspect);
      }
      const worker = reg.installing ?? reg.waiting ?? reg.active;
      if (!worker) { show('OFFLINE PLAY', 'SAVE GAME FILES'); return; }
      if (worker.state === 'installing' || worker.state === 'activating') {
        show('OFFLINE PLAY', 'SAVING FILES…', true);
        worker.addEventListener('statechange', inspect, { once: true });
        return;
      }
      const saved = await caches.has(prefix + __BUILD_ID__);
      if (busy) return;
      if (reg.waiting && reg.active) show('UPDATE SAVED', 'CLOSE ALL GAME TABS TO APPLY · TAP TO REMOVE');
      // A first install leaves this document alone. Unopened chapters use
      // the worker only after a full navigation.
      else if (saved) show('OFFLINE READY', reg.active && navigator.serviceWorker.controller === reg.active
        ? 'TAP TO REMOVE FILES' : 'REOPEN TO PLAY · TAP TO REMOVE FILES');
      else show('OFFLINE INCOMPLETE', 'TAP TO REMOVE FILES');
    } catch { button.hidden = true; }
  }

  async function toggle() {
    if (busy) return;
    busy = true;
    let removing = false;
    try {
      const reg = await registration();
      if (!reg) {
        show('OFFLINE PLAY', 'SAVING FILES…', true);
        const created = await navigator.serviceWorker.register(script, { scope: base, updateViaCache: 'none' });
        const w = created.installing;
        if (w) await new Promise<void>((resolve, reject) => {
          const changed = () => {
            if (w.state === 'installing') return;
            w.removeEventListener('statechange', changed);
            if (w.state === 'redundant') reject(Error('Download failed')); else resolve();
          };
          w.addEventListener('statechange', changed); changed();
        });
      } else {
        removing = true;
        show('OFFLINE PLAY', 'REMOVING FILES…', true);
        await reg.unregister();
        const ours = (await caches.keys()).filter(k => k.startsWith(prefix));
        await Promise.all(ours.map(k => caches.delete(k)));
      }
    } catch {
      show('OFFLINE PLAY', removing ? 'COULDN’T REMOVE · RETRY' : 'COULDN’T SAVE · RETRY');
      return;
    } finally { busy = false; }
    await inspect();
  }

  button.addEventListener('click', toggle);
  window.addEventListener('focus', inspect);
  navigator.serviceWorker.addEventListener('controllerchange', inspect);
  void inspect();
  return button;
}
