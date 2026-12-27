// Session state. Everything lives in memory: reloading the page resets the demo.
import { INCIDENTS, ORDER, REPORT } from './data.js';

export const ME = 'Board president (you)';
const listeners = new Set();
export const subscribe = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach(fn => fn());

const seedAudit = inc => {
  const a = [{ when: REPORT.prepared, who: 'System', text: `Incident summary assembled from ${inc.obs.filter(o => o.src === 'hoa').length} HOA camera clip${inc.obs.filter(o => o.src === 'hoa').length === 1 ? '' : 's'} and added to the report.` }];
  if (inc.id === 'B') a.push(
    { when: '6:10 AM', who: 'System', text: 'Clip request for 3:35–3:55 AM sent to 4 registered homes on Sorrel Ct.' },
    { when: '6:28 AM', who: 'Resident', text: 'Shared 1 clip in response to the request.' },
    { when: '6:31 AM', who: 'Resident', text: 'Shared 1 clip in response to the request.' },
    { when: '6:33 AM', who: 'Resident', text: 'Declined the request.' },
    { when: '6:34 AM', who: 'System', text: 'Summary updated with the two shared clips and marked “worth a prompt look”.' });
  if (inc.id === 'A') a.push({ when: '6:10 AM', who: 'System', text: 'Clip request for 2:05–2:35 AM sent to 3 registered homes on Larkspur Ct.' });
  if (inc.id === 'C') a.unshift({ when: '6:22 AM', who: 'Resident', text: 'Submitted 1 clip from their own doorbell camera, with a note.' });
  if (inc.id === 'C') a[1] = { when: '6:23 AM', who: 'System', text: 'Incident summary assembled from the submitted clip and 1 HOA camera clip, and added to the report.' };
  return a;
};

export const state = {
  inc: Object.fromEntries(ORDER.map(id => [id, { status: 'new', notified: false, shared: [], broken: new Set(), related: null, opened: false, audit: seedAudit(INCIDENTS[id]) }])),
  log: [],
  // The registered resident whose point of view is shown on the Privacy screen.
  resident: { sharing: 'ask', requestA: 'pending', answeredAt: null },
};

// Session actions are stamped in demo time so the log reads as one coherent morning:
// the first action is 7:02 AM and each later one comes a minute or two after.
let demoMinute = 7 * 60 + 2, actions = 0, stamp = '';
const fmtDemo = m => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m % 1440 >= 720 ? 'PM' : 'AM'}`;
const tick = () => { stamp = fmtDemo(demoMinute); demoMinute += 1 + (actions++ % 2); };
const now = () => stamp;

function record(id, text, logText) {
  const inc = INCIDENTS[id];
  tick();
  state.inc[id].audit.push({ when: now(), who: ME, text, mine: true });
  state.log.unshift({ when: `Today, ${now()}`, who: ME, what: `${logText || text.replace(/\.$/, '')} (${inc.ref})`, mine: true });
}

export function openIncident(id) {
  const s = state.inc[id];
  if (s.opened) return;
  s.opened = true; record(id, 'Opened the incident summary.', 'Opened incident summary'); emit();
}
export function setStatus(id, status, text) { state.inc[id].status = status; record(id, text); emit(); }
export function markNotified(id, text) { state.inc[id].notified = true; record(id, text); emit(); }
export function markShared(id, label) { state.inc[id].shared.push(label); record(id, `Shared the incident summary with the ${label.charAt(0).toLowerCase()}${label.slice(1)}.`, `Shared incident summary with the ${label.toLowerCase()}`); emit(); }
export function setLink(id, linkId, broken, label) {
  const b = state.inc[id].broken;
  if (broken) b.add(linkId); else b.delete(linkId);
  record(id, broken ? `Corrected an association: ${label} marked as NOT the same vehicle.` : `Restored an association: ${label}.`, broken ? 'Corrected an association' : 'Restored an association');
  emit();
}
export function setRelated(id, value) {
  state.inc[id].related = value;
  const words = { yes: 'related', no: 'not related', unsure: 'not possible to tell from the clips' };
  record(id, `Reviewer’s judgment recorded: the sightings are ${words[value]}.`, 'Recorded a reviewer judgment');
  emit();
}
export function answerRequestA(answer) {
  tick();
  state.resident.requestA = answer; state.resident.answeredAt = now();
  state.inc.A.audit.push({ when: now(), who: 'Resident', text: answer === 'approved' ? 'Shared 1 clip in response to the request.' : 'Declined the request.' });
  state.log.unshift({ when: `Today, ${now()}`, who: 'Resident', what: answer === 'approved' ? `Shared one clip on request (${INCIDENTS.A.ref})` : `Declined a clip request (${INCIDENTS.A.ref})` });
  emit();
}
export function setSharing(mode) {
  tick();
  state.resident.sharing = mode;
  state.log.unshift({ when: `Today, ${now()}`, who: 'Resident', what: mode === 'withdrawn' ? 'Withdrew their camera from the program' : mode === 'paused' ? 'Paused clip requests for their camera' : 'Turned clip requests back on (ask every time)' });
  emit();
}

/* ---------- derived ---------- */
export function observations(id) {
  const inc = INCIDENTS[id], list = inc.obs.slice();
  if (id === 'A' && state.resident.requestA === 'approved') list.splice(2, 0, inc.residentObs);
  return list.map((o, i) => ({ ...o, n: i + 1 }));
}
/** Groups of HOA sightings the software currently treats as possibly the same vehicle. */
export function groups(id) {
  const inc = INCIDENTS[id], broken = state.inc[id].broken, hoa = inc.obs.map(o => o.id), out = [];
  if (!inc.links.length) return [hoa];
  let cur = [hoa[0]];
  for (const l of inc.links) { if (broken.has(l.id)) { out.push(cur); cur = [l.to]; } else cur.push(l.to); }
  out.push(cur);
  return out;
}
export const isReviewed = id => { const s = state.inc[id]; return s.status !== 'new' || s.notified || s.shared.length > 0; };
export const reviewedCount = () => ORDER.filter(isReviewed).length;
export function requestSummary(id) {
  const r = INCIDENTS[id].request;
  if (!r || r.noRequest) return null;
  if (!r.pending) return { ...r, line: `${r.shared} shared · ${r.declined} declined · ${r.silent} no response` };
  const a = state.resident.requestA;
  return { ...r, shared: a === 'approved' ? 1 : 0, declined: a === 'declined' ? 1 : 0, open: a === 'pending' ? 3 : 2,
    line: a === 'pending' ? 'Pending · no responses yet' : a === 'approved' ? '1 shared · 0 declined · 2 no response yet' : '0 shared · 1 declined · 2 no response yet' };
}
export const residentCamStatus = c => (c.mine ? (state.resident.sharing === 'withdrawn' ? 'withdrawn' : state.resident.sharing === 'paused' ? 'paused' : 'registered') : c.paused ? 'paused' : 'registered');
