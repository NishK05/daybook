// The demo is always "this morning": dates are computed from the viewer's clock so it never looks stale.
const pad = n => String(n).padStart(2, '0');
const now = new Date();

export const TODAY = new Date(now.getFullYear(), now.getMonth(), now.getDate());

export function dayOffset(n) {
  const d = new Date(TODAY);
  d.setDate(d.getDate() + n);
  return d;
}

export const longDate = d => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
export const weekday = d => d.toLocaleDateString('en-US', { weekday: 'long' });
export const shortDate = d => d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
export const stamp = d => `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`;
export const refCode = (d, n) => `JR-${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(n)}`;
export const clock = d => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
