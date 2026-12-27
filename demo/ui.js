// Small shared helpers: escaping, dialog, toast, icons, lazy stills.
import { CLIPS, drawStill } from './clips.js';
import { FOOTER } from './data.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const isNarrow = () => window.matchMedia('(max-width: 767px)').matches;
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const PILOT_URL = '../index.html#pilot';

export const icon = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>',
  replay: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5a7 7 0 1 1-6.6 4.7" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M4 4.5v5.6h5.6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  prev: '<span aria-hidden="true">&larr;</span>',
  next: '<span aria-hidden="true">&rarr;</span>',
  arrow: '<span aria-hidden="true">&rarr;</span>',
  close: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  check: '<svg class="mark" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 7.5l3.5 3.5L12 3.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  no: '<svg class="mark" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
};

/* ---------- stills ---------- */
export const still = (clip, cls = '') => `<canvas class="still ${cls}" width="384" height="216" data-still="${clip}" role="img" aria-label="Still from a simulated clip"></canvas>`;
export function paintStills(root) {
  const list = [...root.querySelectorAll('canvas[data-still]:not([data-done])')];
  const step = () => {
    const c = list.shift(); if (!c) return;
    if (c.isConnected && CLIPS[c.dataset.still]) { try { drawStill(c, c.dataset.still); } catch (e) { console.error(e); } c.dataset.done = '1'; }
    setTimeout(step, 0);
  };
  setTimeout(step, 0);
}

/* ---------- status notes ---------- */
// No pop-ups. A confirmation is announced to screen readers and written into the
// screen's own status line (any element marked data-note), where the action happened.
export function toast(msg) {
  document.getElementById('toast').textContent = msg;
  document.querySelectorAll('main [data-note]').forEach(el => { el.textContent = msg; el.hidden = false; });
}

/* ---------- dialog ---------- */
export const standing = `<p class="standing">${esc(FOOTER)}</p>`;
/**
 * buttons: [{ label, kind: 'primary' | 'quiet' | 'danger', act }]. `act(dialogEl)` may return false to keep the dialog open.
 */
export function openDialog({ title, body, buttons = [], wide = false, onReady }) {
  const dlg = document.getElementById('dlg'), returnKey = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
  dlg.className = wide ? 'wide' : '';
  dlg.innerHTML = `<div class="dlg-head"><h2 id="dlg-title">${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Close">${icon.close}</button></div>
    <div class="dlg-body">${body}</div>
    <div class="dlg-foot">${buttons.map((b, i) => `<button type="button" class="btn ${b.kind || 'quiet'}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div>`;
  dlg.setAttribute('aria-labelledby', 'dlg-title');
  const close = () => { if (dlg.open) dlg.close(); };
  dlg.onclick = e => {
    if (e.target === dlg || e.target.closest('[data-close]')) return close();
    const b = e.target.closest('.dlg-foot [data-i]');
    if (b) { const def = buttons[+b.dataset.i]; if (!def.act || def.act(dlg) !== false) close(); }
  };
  dlg.onclose = () => { if (dlg.open) return; /* a follow-on step has already reopened it */ dlg.innerHTML = ''; if (returnKey) { const el = document.querySelector(`[data-key="${returnKey}"]`); if (el) el.focus(); } };
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  paintStills(dlg);
  if (onReady) onReady(dlg);
  return { close, el: dlg };
}
