// Screen 3: coverage. Recorded (HOA) coverage against by-request coverage, the gap, camera health.
import { COMMUNITY, CAMERAS, GAP, cam } from '../data.js';
import { residentCamStatus } from '../state.js';
import { esc, isNarrow, PILOT_URL } from '../ui.js';
import { coverageMap, swatch } from '../map.js';

const isWide = () => window.matchMedia('(min-width: 1024px)').matches;
const RES_STATUS = { registered: 'Registered · asks every time', paused: 'Paused by owner', withdrawn: 'Withdrawn by owner' };

export function mount(main) {
  let selected = null;
  const ac = new AbortController();
  const hoa = CAMERAS.filter(c => c.kind === 'hoa'), res = CAMERAS.filter(c => c.kind === 'res');

  function detail() {
    if (!selected) return '<p class="sub">Select a camera on the map or in the lists below to see what it covers.</p>';
    const c = cam(selected);
    if (c.kind === 'hoa') return `<h3>${esc(c.name)}</h3>
      <p class="tagline"><span class="tag hoa">HOA camera · always on</span></p>
      <dl class="kv"><div><dt>Sees</dt><dd>${esc(c.sees)}</dd></div><div><dt>Status</dt><dd>${c.status === 'ok' ? 'Recording' : 'Offline'}</dd></div><div><dt>Last clip</dt><dd>${esc(c.last)}</dd></div><div><dt>Clock</dt><dd>${esc(c.clock)}</dd></div></dl>
      <p class="fine">Reviewers cannot open this camera’s recordings from here. Its clips appear only inside an incident summary.</p>`;
    const st = residentCamStatus(c);
    return `<h3>Resident camera · ${esc(c.street)}</h3>
      <p class="tagline"><span class="tag shared">Registered resident camera · clips by request only</span></p>
      <dl class="kv"><div><dt>Type</dt><dd>${esc(c.type)}</dd></div><div><dt>Status</dt><dd>${RES_STATUS[st]}</dd></div><div><dt>Potential view</dt><dd>Roughly the dashed wedge on the plan, and only if the owner approves a request.</dd></div></dl>
      <p class="fine">There is no connection to this camera. The board never sees its footage unless the owner shares a specific clip.</p>`;
  }

  function render() {
    const wide = isWide(), mapW = main.clientWidth - 96 - (wide ? 352 : 0);
    const k = isNarrow() ? 1.45 : Math.max(1, Math.min(1.6, 1010 / Math.max(400, mapW)));
    main.innerHTML = `
    <article class="page">
      <header class="masthead">
        <p class="eyebrow">Coverage / ${esc(COMMUNITY.name)}</p>
        <h1 tabindex="-1">What the cameras can see, and what they can’t</h1>
        <p class="lede">The association’s ${hoa.length} cameras record all night; they are the only cameras the software reviews. ${res.length} residents have registered a camera of their own. Nothing comes from those unless a resident approves a request for one specific time window.</p>
      </header>

      <div class="cov-grid">
        <section class="cov-map" aria-label="Coverage map">
          <figure class="figure"><div class="map-frame scroll" tabindex="0" aria-label="Coverage plan, scrollable">${coverageMap({ k, selected })}</div>
          <figcaption class="figure__cap"><span class="label">Fig. 01</span><span>Coverage. Illustrative plan, not to scale. ${esc(COMMUNITY.name)} is a fictional community of ${COMMUNITY.homes} homes.<span class="scroll-hint"> Drag the plan sideways to see all of it.</span></span></figcaption></figure>
          <ul class="legend">
            <li>${swatch('cam')}${swatch('fov')}<span>HOA camera (always on) and what it records</span></li>
            <li>${swatch('lot-reg')}${swatch('fov-off')}<span>Home with a registered camera (clips by request only): potential coverage</span></li>
            <li>${swatch('cam-off')}<span>HOA camera not recording</span></li>
            <li>${swatch('lot-off')}<span>Paused or withdrawn by its owner</span></li>
            <li>${swatch('gap')}<span>Coverage gap</span></li>
          </ul>
        </section>
        <aside class="cov-side">
          <section class="panel cov-detail" id="cov-detail" aria-live="polite">${detail()}</section>
          <section class="panel gap-panel">
            <h3>${esc(GAP.note)}</h3>
            <p>No HOA camera looks into Sorrel Ct, and no registered resident camera reaches its east end or the cut-through to the path. Last night’s Sorrel Ct item has about six minutes there that nothing recorded.</p>
            <p class="fine">Two ways to close it, neither required: a resident at that end could register a camera, or the association could add one at the cut-through.</p>
          </section>
          <section class="panel">
            <h3>Between cameras</h3>
            <p>Stretches of Juniper Loop between HOA cameras, such as the west side, are seen only at either end. A vehicle there is “not on community cameras” until it reaches the next one. Incident timelines mark those stretches rather than guessing.</p>
          </section>
        </aside>
      </div>

      <section class="block" aria-labelledby="h-health">
        <h2 id="h-health">HOA cameras, always on</h2>
        <div class="table-wrap"><table class="grid">
          <thead><tr><th scope="col">Camera</th><th scope="col">Status</th><th scope="col">Last clip received</th><th scope="col">Uptime, 30 days</th><th scope="col">Clock check</th></tr></thead>
          <tbody>${hoa.map(c => `<tr class="${selected === c.id ? 'sel' : ''}"><th scope="row" data-label="Camera"><button type="button" class="linkish" data-cam="${c.id}" data-key="row-${c.id}">${esc(c.name)}</button></th>
            <td data-label="Status"><span><span class="dot ${c.status}"></span>${c.status === 'ok' ? 'Recording' : 'Offline. Management company told'}</span></td><td data-label="Last clip">${esc(c.last)}</td><td data-label="Uptime, 30 days">${esc(c.uptime)}</td><td data-label="Clock check">${esc(c.clock)}</td></tr>`).join('')}</tbody>
        </table></div>
        <p class="fine">Clock checks matter because an incident timeline is only as good as its timestamps. Each camera’s clock is compared with network time every night and corrected in the timeline if it drifts.</p>
      </section>

      <section class="block" aria-labelledby="h-reg">
        <h2 id="h-reg">Registered resident cameras, by request only</h2>
        <div class="table-wrap"><table class="grid">
          <thead><tr><th scope="col">Location</th><th scope="col">Type</th><th scope="col">Status</th></tr></thead>
          <tbody>${res.map(c => { const st = residentCamStatus(c); return `<tr class="${selected === c.id ? 'sel' : ''}"><th scope="row" data-label="Location"><button type="button" class="linkish" data-cam="${c.id}" data-key="row-${c.id}">Resident camera · ${esc(c.street)}</button></th><td data-label="Type">${esc(c.type)}</td><td data-label="Status"><span><span class="dot ${st}"></span>${RES_STATUS[st]}</span></td></tr>`; }).join('')}</tbody>
        </table></div>
        <p class="fine">The board sees that a home has registered and roughly where its camera points. It never sees a house number here, never footage, and never which homes said yes or no to a request. There is no health data for these cameras because nothing is connected to them.</p>
      </section>

      <p class="cta-row"><a class="link" href="${PILOT_URL}">Request a pilot <span aria-hidden="true">&rarr;</span></a></p>
    </article>`;
  }
  function pick(id, key) {
    selected = selected === id ? null : id;
    const frame = main.querySelector('.map-frame'), sx = frame ? frame.scrollLeft : 0;
    render();
    const f2 = main.querySelector('.map-frame'); if (f2) f2.scrollLeft = sx;
    const el = key ? main.querySelector(`[data-key="${key}"]`) : main.querySelector(`.cam[data-cam="${id}"]`);
    if (el) el.focus({ preventScroll: true });
    if (!isWide() && selected && !key) main.querySelector('#cov-detail').scrollIntoView({ block: 'center' });
  }
  main.addEventListener('click', e => { const c = e.target.closest('[data-cam]'); if (c) pick(c.dataset.cam, c.dataset.key); }, { signal: ac.signal });
  main.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('g.cam[data-cam]')) { e.preventDefault(); pick(e.target.dataset.cam); } }, { signal: ac.signal });
  let narrow = isNarrow(), wideNow = isWide();
  const onResize = () => { if (isNarrow() !== narrow || isWide() !== wideNow) { narrow = isNarrow(); wideNow = isWide(); render(); } };
  window.addEventListener('resize', onResize, { signal: ac.signal });
  render();
  if (isNarrow()) { const f = main.querySelector('.map-frame'); if (f) f.scrollLeft = (f.scrollWidth - f.clientWidth) / 2; }
  return { update: render, destroy() { ac.abort(); } };
}
