/** A local game stays paused after a distraction until the player resumes. */
const drawers = '.more-menu, .howl';
export function playCovered() {
  return document.hidden || !!document.querySelector('.veil, dialog[open], .more-menu:not([hidden]), .howl:not([hidden])');
}

export function watchPlayFocus(pause: () => void) {
  const check = () => { if (playCovered()) pause(); };
  const observer = new MutationObserver(check);
  observer.observe(document.body, { childList:true });
  for (const drawer of document.querySelectorAll(drawers)) {
    observer.observe(drawer, { attributes:true, attributeFilter:['hidden'] });
  }
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', check);
  return () => {
    observer.disconnect();
    window.removeEventListener('blur', pause);
    document.removeEventListener('visibilitychange', check);
  };
}
