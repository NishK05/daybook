// Screen 4: privacy and access. The model, what the board can and cannot see, the resident's side, retention, access log.
import { BRAND } from '../brand.js';
import { COMMUNITY, CAMERAS, INCIDENTS, SEED_LOG } from '../data.js';
import { state, answerRequestA, setSharing, residentCamStatus } from '../state.js';
import { esc, icon, still, paintStills, openDialog, toast, PILOT_URL } from '../ui.js';
import { shortDate, dayOffset } from '../dates.js';

const CAN = [
  'Read the report on mornings when one is sent.',
  'Open the incident summaries listed in it, and the clips inside them.',
  'Correct, dismiss, keep open, or share a summary with a recipient the board has authorized.',
  'See camera health and coverage.',
  'See the access log: who opened or shared what, and when.',
];
const CANNOT = [
  'View any camera live.',
  'Scroll back through recordings from any camera, association-owned or resident-owned.',
  'Open a resident’s camera. There is no connection to open.',
  'Search for a particular person, resident or car.',
  'See a history of anyone’s comings and goings.',
  'Use any footage for rule or parking enforcement.',
];
const NEVER = [
  ['No audio', 'Sound is removed before anything is stored.'],
  ['No plate reading', 'License plates are not read, stored or looked up.'],
  ['No face recognition', 'The software does not try to work out who anyone is.'],
  ['No searching for someone', 'Not for a particular person, a resident, or a car.'],
  ['No history of comings and goings', 'Nothing is kept about anyone’s routine.'],
  ['No rule or parking enforcement', 'Footage is not used for HOA rules of any kind.'],
];
const RES_STATUS = { registered: 'Registered · asks every time', paused: 'Paused by owner', withdrawn: 'Withdrawn by owner' };

export function mount(main) {
  const ac = new AbortController();
  const res = CAMERAS.filter(c => c.kind === 'res');
  const history = [
    { when: shortDate(dayOffset(-12)), win: '10:40–11:00 PM', what: 'You shared 1 clip', k: 'yes' },
    { when: shortDate(dayOffset(-27)), win: '3:10–3:30 AM', what: 'You declined', k: 'no' },
    { when: shortDate(dayOffset(-54)), win: '1:00–1:20 AM', what: 'You shared 2 clips', k: 'yes' },
  ];

  function phone() {
    const r = state.resident, A = INCIDENTS.A.request;
    if (r.sharing === 'withdrawn') return `
      <div class="ph-head"><p class="ph-app">${esc(BRAND.name)} / for residents</p><p class="ph-cam">Your camera: doorbell, Larkspur Ct</p></div>
      <p class="act-note" data-note role="status" hidden></p>
      <div class="ph-card"><h4>Your camera is no longer registered</h4><p>No more requests will come to you. Clips you shared earlier stay in their incident records until those are deleted, 90 days after each incident.</p>
      <button type="button" class="btn quiet block" data-share="ask" data-key="res-rejoin">Register it again</button></div>`;
    const answered = r.requestA !== 'pending';
    const req = r.sharing === 'paused' && !answered
      ? `<div class="ph-card quiet"><h4>Requests are paused</h4><p>The board is not asking you for clips right now. One request from this morning is waiting if you turn requests back on.</p></div>`
      : answered
        ? `<div class="ph-card"><p class="ph-label">Request from the board · today</p><h4>${r.requestA === 'approved' ? 'You shared 1 clip' : 'You declined'} at ${esc(r.answeredAt)}</h4><p>${r.requestA === 'approved' ? 'Only that one clip was shared, for this one incident. It is marked “Shared by resident on request” wherever the board sees it.' : 'Nothing was shared. The board is told only that one home declined, not which one.'}</p></div>`
        : `<div class="ph-card ask">
            <p class="ph-label">Request from the board · today ${esc(A.sent)}</p>
            <h4>Request for clips from ${esc(A.window)}</h4>
            <p>Reason given: a vehicle stopped near the entrance to Larkspur Ct overnight, and your camera may show the end of the court.</p>
            <p>Your camera recorded <strong>1 clip</strong> in that half hour. This is what would be shared:</p>
            <div class="ph-still">${still('AR')}</div>
            <div class="ph-actions"><button type="button" class="btn primary" data-answer="approved" data-key="res-yes">Share this clip</button><button type="button" class="btn quiet" data-answer="declined" data-key="res-no">Decline</button></div>
            <p class="fine">Either answer is fine. The board is told how many homes answered, not which ones.</p>
          </div>`;
    return `
      <div class="ph-head"><p class="ph-app">${esc(BRAND.name)} / for residents</p><p class="ph-cam">Your camera: doorbell, Larkspur Ct</p></div>
      <p class="act-note" data-note role="status" hidden></p>
      ${req}
      <div class="ph-card">
        <h4>When the board asks for a clip</h4>
        <label class="radio"><input type="radio" name="sharing" value="ask" data-key="res-ask"${r.sharing === 'ask' ? ' checked' : ''}><span><strong>Ask me every time</strong> <small>(default)</small></span></label>
        <label class="radio"><input type="radio" name="sharing" value="paused" data-key="res-paused"${r.sharing === 'paused' ? ' checked' : ''}><span><strong>Pause requests</strong> <small>until I turn them back on</small></span></label>
        <p class="fine">There is no “always share” setting. Nothing leaves your camera unless you approve that specific request.</p>
      </div>
      <div class="ph-card">
        <h4>Your request history</h4>
        <ul class="ph-hist">
          ${answered ? `<li><span class="hist-ic ${r.requestA === 'approved' ? 'yes' : 'no'}">${r.requestA === 'approved' ? icon.check : icon.no}</span><span><strong>Today</strong> · ${esc(A.window)}<br>${r.requestA === 'approved' ? 'You shared 1 clip' : 'You declined'}</span></li>` : ''}
          ${history.map(h => `<li><span class="hist-ic ${h.k}">${h.k === 'yes' ? icon.check : icon.no}</span><span><strong>${esc(h.when)}</strong> · ${esc(h.win)}<br>${esc(h.what)}</span></li>`).join('')}
        </ul>
      </div>
      <button type="button" class="btn quiet block danger-text" data-withdraw data-key="res-withdraw">Withdraw my camera…</button>`;
  }

  function render() {
    const log = state.log.concat(SEED_LOG);
    main.innerHTML = `
    <article class="page">
      <header class="masthead">
        <p class="eyebrow">Privacy and access / ${esc(COMMUNITY.name)}</p>
        <h1 tabindex="-1">Two kinds of camera, two different rules</h1>
        <p class="lede">The association’s own recordings are reviewed every night. Residents’ cameras are never connected: a resident is asked for one clip at a time, and decides each time.</p>
      </header>

      <section class="model" aria-label="How it works">
        <div class="model-col">
          <p class="tagline"><span class="tag hoa">HOA cameras · always on</span></p>
          <h2>The association’s ${CAMERAS.filter(c => c.kind === 'hoa').length} cameras</h2>
          <p>At the gate, around the loop, at the mailboxes, the clubhouse and the path. They record continuously in common areas. These are the only cameras the software reviews, and the only ones where two sightings of a vehicle can be associated with each other.</p>
        </div>
        <div class="model-col">
          <p class="tagline"><span class="tag shared">Resident cameras · by request only</span></p>
          <h2>${res.length} registered resident cameras</h2>
          <p>Registering gives no access. When an item on a report might benefit from a resident’s view, nearby registered homes get a request for one time window. Each resident approves or declines that one request from their phone.</p>
        </div>
        <p class="model-rule"><strong>No standing access to any resident camera.</strong> People are never linked across cameras or across homes. Resident clips are never associated with anything else.</p>
      </section>

      <section class="block two" aria-label="What the board can and cannot see">
        <div><h2>A board reviewer can</h2><ul class="ticks yes">${CAN.map(t => `<li>${icon.check}<span>${esc(t)}</span></li>`).join('')}</ul></div>
        <div><h2>A board reviewer cannot</h2><ul class="ticks no">${CANNOT.map(t => `<li>${icon.no}<span>${esc(t)}</span></li>`).join('')}</ul></div>
      </section>

      <section class="block" aria-labelledby="h-never">
        <h2 id="h-never">What the software does not do</h2>
        <ul class="never">${NEVER.map(([a, b]) => `<li><strong>${esc(a)}</strong><span>${esc(b)}</span></li>`).join('')}</ul>
      </section>

      <section class="block two" aria-label="Who sees what, and for how long">
        <div>
          <h2>Who sees what</h2>
          <dl class="kv stack">
            <div><dt>Board-designated reviewers</dt><dd>Only they see footage, and only the clips inside incident summaries. Here that is the president and the secretary.</dd></div>
            <div><dt>Other directors</dt><dd>Counts and the access log. No footage.</dd></div>
            <div><dt>Residents</dt><dd>Their own requests and their own answers.</dd></div>
            <div><dt>Police</dt><dd>Only what the association chooses to hand over for a specific incident, or what a warrant requires.</dd></div>
          </dl>
        </div>
        <div>
          <h2>How long things are kept</h2>
          <ul class="retain">
            <li><span class="r-bar" style="--w:8%"></span><p><strong>Routine clips.</strong> Deleted after 7 days. Reviewers never see them.</p></li>
            <li><span class="r-bar" style="--w:100%"></span><p><strong>Incident records.</strong> Deleted after 90 days, including any clips residents shared into them.</p></li>
            <li><span class="r-bar none"></span><p><strong>Resident cameras.</strong> Nothing is stored unless a resident shares a specific clip.</p></li>
          </ul>
        </div>
      </section>

      <section class="block resident" aria-labelledby="h-res">
        <div class="res-copy">
          <h2 id="h-res">From a resident’s side</h2>
          <p>This is what a registered resident on Larkspur Ct sees this morning. Try it: answer the request, pause requests, or withdraw the camera. The board’s screens update to match. Open the sedan item on the report afterwards.</p>
          <p class="fine">The board cannot see or change anything on the resident’s screen.</p>
          <h3>Registered cameras</h3>
          <ul class="reg-list">${res.map(c => { const st = residentCamStatus(c); return `<li><span class="dot ${st}"></span><span>Resident camera · ${esc(c.street)} <small>${esc(c.type.toLowerCase())}</small>${c.mine ? ' <small>(shown in the mock-up)</small>' : ''}</span><span class="reg-st">${RES_STATUS[st]}</span></li>`; }).join('')}</ul>
        </div>
        <figure class="figure phone" role="group" aria-label="Resident view (mock-up)"><div class="phone-screen" id="phone">${phone()}</div>
          <figcaption class="figure__cap"><span class="label">Fig. 02</span><span>What a registered resident sees on their phone. Mock-up.</span></figcaption></figure>
      </section>

      <section class="block" aria-labelledby="h-log">
        <h2 id="h-log">Access log</h2>
        <p class="sub">Every time someone opens, corrects or shares something, it is written here. The whole board can read it. Entries from this session are at the top.</p>
        <div class="table-wrap"><table class="grid log">
          <thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">What</th></tr></thead>
          <tbody>${log.map(e => `<tr class="${e.mine ? 'mine' : ''}"><td data-label="When">${esc(e.when)}</td><td data-label="Who">${esc(e.who)}</td><td data-label="What">${esc(e.what)}</td></tr>`).join('')}</tbody>
        </table></div>
        <p class="fine">Requests from outside parties this month: none.</p>
      </section>

      <p class="cta-row"><a class="link" href="${PILOT_URL}">Request a pilot <span aria-hidden="true">&rarr;</span></a></p>
    </article>`;
    paintStills(main);
  }

  main.addEventListener('click', e => {
    const ans = e.target.closest('[data-answer]');
    if (ans) { answerRequestA(ans.dataset.answer); toast(ans.dataset.answer === 'approved' ? 'Shared. The clip now appears in the sedan item’s timeline.' : 'Declined. The board sees only that one home declined.'); main.querySelector('#phone')?.scrollIntoView({ block: 'nearest' }); return; }
    const sh = e.target.closest('[data-share]'); if (sh) { setSharing(sh.dataset.share); toast('Camera registered again. You will be asked every time.'); main.querySelector('[data-key="res-ask"]')?.focus(); return; }
    if (e.target.closest('[data-withdraw]')) openDialog({
      title: 'Withdraw your camera',
      body: `<p>Your camera will be removed from the program straight away, and no more requests will come to you.</p><p>Clips you already shared stay in their incident records until those are deleted, 90 days after each incident. You can register again at any time.</p>`,
      buttons: [{ label: 'Cancel' }, { label: 'Withdraw my camera', kind: 'primary', act: () => { setSharing('withdrawn'); toast('Camera withdrawn.'); setTimeout(() => main.querySelector('[data-key="res-rejoin"]')?.focus(), 0); } }],
    });
  }, { signal: ac.signal });
  main.addEventListener('change', e => {
    if (e.target.name === 'sharing') { const v = e.target.value; setSharing(v); toast(v === 'paused' ? 'Requests paused.' : 'You will be asked every time.'); main.querySelector(`[data-key="res-${v}"]`)?.focus(); }
  }, { signal: ac.signal });

  render();
  return { update: render, destroy() { ac.abort(); } };
}
