// Screen 1: the report.
import { BRAND } from '../brand.js';
import { COMMUNITY, REPORT, INCIDENTS, ORDER, ROUTINE, CAMERAS } from '../data.js';
import { state, isReviewed, reviewedCount, requestSummary } from '../state.js';
import { esc, still, paintStills, icon, PILOT_URL } from '../ui.js';
import { weekday, dayOffset } from '../dates.js';

export function statusChips(id) {
  const s = state.inc[id], out = [];
  if (s.status === 'dismissed') out.push('<span class="chip done">Dismissed</span>');
  else if (s.status === 'keep') out.push('<span class="chip keep">Kept open · 7 days</span>');
  if (s.notified) out.push('<span class="chip done">Resident notified</span>');
  if (s.shared.length) out.push(`<span class="chip done">Shared · ${s.shared.length}</span>`);
  if (s.broken.size) out.push('<span class="chip keep">Corrected by you</span>');
  if (!out.length) out.push('<span class="chip">Not yet reviewed</span>');
  return out.join('');
}
const PRIORITY = { prompt: '<span class="chip prompt">Worth a prompt look</span>', review: '<span class="chip plain">For review</span>', ops: '<span class="chip plain">Maintenance</span>' };

function card(id) {
  const inc = INCIDENTS[id], req = requestSummary(id);
  return `<li class="item${inc.priority === 'prompt' ? ' is-prompt' : ''}${isReviewed(id) ? ' is-reviewed' : ''}">
    <a class="item-thumb" href="#/incident/${id}" tabindex="-1" aria-hidden="true">${still(inc.thumb)}</a>
    <div class="item-body">
      <div class="item-top">${PRIORITY[inc.priority]}${statusChips(id)}</div>
      <h3><a href="#/incident/${id}" data-key="card-${id}">${esc(inc.cardTitle)}</a></h3>
      <p class="item-meta">${esc(inc.time)} · ${esc(inc.counts)}</p>
      <p class="item-sum">${esc(inc.summary)}</p>
      ${req && req.pending ? `<p class="item-req">Clip request to ${req.homes} registered homes on ${esc(req.street)}: ${esc(req.line.toLowerCase())}.</p>` : ''}
      <a class="more" href="#/incident/${id}" aria-label="Open incident summary: ${esc(inc.cardTitle)}">Open incident summary ${icon.arrow}</a>
    </div>
  </li>`;
}

export function mount(main) {
  const hoa = CAMERAS.filter(c => c.kind === 'hoa'), res = CAMERAS.filter(c => c.kind === 'res');
  const max = ROUTINE[0].n;
  const render = () => {
    const done = reviewedCount(), open = main.querySelector('details.routine')?.open;
    main.innerHTML = `
    <article class="report">
      <header class="masthead">
        <p class="eyebrow">Overnight camera report / ${esc(COMMUNITY.name)}</p>
        <h1 tabindex="-1">${esc(REPORT.date)}</h1>
        <p class="dateline">Covering ${esc(REPORT.window)}. Prepared ${esc(REPORT.prepared)}, updated ${esc(REPORT.updated)} after two residents shared clips.</p>
        <p class="sent-note">Sent because ${ORDER.length} items need review. On mornings with nothing to review, no report is sent.</p>
        <p class="lede">${REPORT.lede.map(esc).join(' ')}</p>
        <p class="tally"><strong>${ORDER.length} items for review</strong><span aria-hidden="true"> / </span><strong>${REPORT.filtered} routine events filtered out</strong>${done ? `<span class="tally-done"> / ${done} of ${ORDER.length} reviewed</span>` : ''}</p>
      </header>

      <section aria-labelledby="h-items">
        <h2 id="h-items" class="visually-hidden">Items for review</h2>
        <ol class="items">${ORDER.map(card).join('')}</ol>
      </section>

      <details class="routine"${open ? ' open' : ''}>
        <summary><span class="sum-title">Filtered as routine</span><span class="sum-sub">${REPORT.filtered} events on HOA cameras were not listed. See what they were, and why.</span></summary>
        <div class="routine-body">
          <table class="routine-table">
            <thead><tr><th scope="col" class="num">Events</th><th scope="col">What the cameras recorded</th><th scope="col">Why it was filtered</th></tr></thead>
            <tbody>${ROUTINE.map(r => `<tr><td class="num"><span class="n">${r.n}</span><span class="bar" style="--w:${Math.max(3, Math.round(r.n / max * 100))}%"></span></td><th scope="row">${esc(r.what)}</th><td>${esc(r.why)}</td></tr>`).join('')}</tbody>
          </table>
          <p class="fine">Routine clips are never shown to reviewers and are deleted after 7 days. The board decides what counts as routine; ${esc(BRAND.name)} applies it the same way every night.</p>
        </div>
      </details>

      <p class="health"><strong>System health.</strong> ${hoa.filter(c => c.status === 'ok').length} of ${hoa.length} HOA cameras recorded all night; the clubhouse camera has been offline since ${esc(weekday(dayOffset(-3)))} evening. ${res.length} resident cameras registered, clips by request only. One known coverage gap. <a href="#/coverage">See coverage</a></p>

      <aside class="reading">
        <h2>How to read this report</h2>
        <p>${esc(BRAND.name)} reviews recordings from the association’s own cameras each night and describes what they show. It does not judge anyone’s intent, and no camera is viewed live. A report is sent only on mornings when something needs review. When an item might benefit from a resident’s view, the nearby registered homes get a request for one specific time window, and each resident decides whether to share.</p>
      </aside>

      <p class="cta-row"><a class="link" href="${PILOT_URL}">Request a pilot <span aria-hidden="true">&rarr;</span></a><a class="link" href="#/compare">See the same night without ${esc(BRAND.name)} <span aria-hidden="true">&rarr;</span></a></p>
    </article>`;
    paintStills(main);
  };
  render();
  return { update: render };
}
