import { h } from '../core/dom';
import { audio, ambience } from '../core/audio';
import { glyph } from './glyphs';

/** Separate controls for effects and the optional background loop. */
export function soundControls() {
  const effects = h('button', { type: 'button', class: 'ibtn', 'aria-label': 'Sound effects', onclick: () => {
    audio.muted = !audio.muted;
    try { localStorage.setItem('furrency.sfx', audio.muted ? 'off' : 'on'); } catch { /* this visit */ }
    paint();
    audio.preview();
  } });
  const music = h('button', { type: 'button', class: 'ibtn', 'aria-label': 'Music', onclick: () => { ambience.toggle(); paint(); } });
  function paint() {
    effects.replaceChildren(glyph(audio.muted ? 'mute' : 'sound', 23));
    music.replaceChildren(glyph('music', 21));
    effects.title = audio.muted ? 'Enable sound effects' : 'Mute sound effects';
    music.title = ambience.on ? 'Stop music' : 'Play music';
    effects.setAttribute('aria-pressed', String(!audio.muted));
    music.setAttribute('aria-pressed', String(ambience.on));
  }
  paint();
  return { el: h('div', { class: 'sound-controls' }, effects, music), refresh: paint };
}
