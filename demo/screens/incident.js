// Screen 2: incident summary. Timeline, map, clips, observed vs inferred, reviewer actions, audit trail.
import { BRAND } from '../brand.js';
import { INCIDENTS, RECIPIENTS, camName, confWord, pct, COMMUNITY } from '../data.js';
import { CLIPS } from '../clips.js';
import { state, observations, groups, requestSummary, openIncident, setStatus, markNotified, markShared, setLink, setRelated } from '../state.js';
import { esc, still, paintStills, icon, openDialog, toast, isNarrow, standing, PILOT_URL } from '../ui.js';
import { incidentMap, swatch } from '../map.js';
import { mountPlayer } from '../player.js';
import { statusChips } from './report.js';

const SRC = { hoa: 'HOA camera', shared: 'Shared by resident on request', submitted: 'Submitted by resident' };
const meter = c => `<span class="meter" aria-hidden="true"><i style="width:${Math.round(c * 100)}%"></i></span>`;

export function mount(main, id) {
  const inc = INCIDENTS[id];
  if (!inc) { location.hash = '#/report'; return { update() {} }; }
  openIncident(id);
  let active = (observations(id).find(o => o.clip === inc.thumb) || observations(id)[0]).id;

  main.innerHTML = `
  <article class="packet">
    <p class="crumb"><a href="#/report" data-key="back">${icon.prev}<span>Report</span></a></p>
    <header class="packet-head" id="p-head"></header>
    <div class="packet-main">
      <section class="viewer" aria-label="Clip viewer"><div class="clip" id="p-player"></div><div class="clip-cap" id="p-caption"></div></section>
      <section class="tl" id="p-timeline" aria-labelledby="h-tl"></section>
    </div>
    <section class="block mapbox" id="p-map" aria-labelledby="h-map"></section>
    <section class="block" id="p-requests" aria-labelledby="h-req"></section>
    <section class="block oi" id="p-oi"></section>
    <section class="block" id="p-explain" aria-labelledby="h-exp"></section>
    <section class="block actions" id="p-actions" aria-labelledby="h-act"></section>
    <section class="block" id="p-audit" aria-labelledby="h-aud"></section>
    <p class="cta-row"><a class="link" href="${PILOT_URL}">Request a pilot <span aria-hidden="true">&rarr;</span></a></p>
  </article>`;
  const $ = sel => main.querySelector(sel);
  const player = mountPlayer($('#p-player'));

  /* ----- header ----- */
  function head() {
    const s = state.inc[id], split = s.broken.size > 0;
    $('#p-head').innerHTML = `
      <p class="eyebrow">Incident summary / ${esc(inc.ref)}</p>
      <h1 tabindex="-1">${esc(split && inc.titleSplit ? inc.titleSplit : inc.title)}</h1>
      <p class="packet-chips">${inc.priority === 'prompt' ? '<span class="chip prompt">Worth a prompt look</span>' : inc.priority === 'ops' ? '<span class="chip plain">Maintenance</span>' : '<span class="chip plain">For review</span>'}${statusChips(id)}</p>
      <p class="dateline">${esc(inc.time)} · ${esc(inc.where)} · ${esc(inc.counts)}</p>
      <p class="lede">${esc(inc.summary)}</p>
      ${split ? `<p class="notice corrected"><strong>Corrected by you.</strong> ${s.broken.size === 1 ? 'One association has' : `${s.broken.size} associations have`} been marked “not the same vehicle”. The sightings are now treated as ${groups(id).length} separate sets, and statements that relied on ${s.broken.size === 1 ? 'that association' : 'those associations'} are withdrawn below.</p>` : ''}
      ${inc.flag ? `<p class="notice flag">${esc(inc.flag)}</p>` : ''}
      <p class="origin"><strong>Why it is listed.</strong> ${esc(inc.origin)}</p>`;
  }

  /* ----- player + caption ----- */
  function caption() {
    const list = observations(id), i = Math.max(0, list.findIndex(o => o.id === active)), o = list[i];
    $('#p-caption').innerHTML = `
      <div class="cap-nav">
        <button type="button" class="icon-btn" data-step="-1" data-key="cap-prev" aria-label="Previous clip"${i === 0 ? ' disabled' : ''}>${icon.prev}</button>
        <p class="cap-title label">Clip ${o.n} of ${list.length} / ${esc(o.t)} / ${esc(camName(o.cam))}</p>
        <button type="button" class="icon-btn" data-step="1" data-key="cap-next" aria-label="Next clip"${i === list.length - 1 ? ' disabled' : ''}>${icon.next}</button>
      </div>
      <p class="cap-text"><span class="tag ${o.src}">${SRC[o.src]}</span> ${esc(o.text)}</p>`;
  }
  function select(obsId, { autoplay = false, scroll = false } = {}) {
    const list = observations(id), o = list.find(x => x.id === obsId) || list[0];
    active = o.id;
    player.load(o.clip, { autoplay, alt: `${camName(o.cam)}, ${o.t}. ${o.text}` });
    caption(); timeline(); map();
    if (scroll && isNarrow()) $('.viewer').scrollIntoView({ behavior: 'auto', block: 'start' });
  }

  /* ----- timeline ----- */
  function linkRow(l, list) {
    const s = state.inc[id], broken = s.broken.has(l.id), a = list.find(o => o.id === l.from), b = list.find(o => o.id === l.to);
    if (broken) return `<li class="tl-link broken">
      <p class="link-line"><span class="link-x">${icon.no}</span><strong>Marked by you as not the same vehicle.</strong> Sightings ${a.n} and ${b.n} are no longer associated.</p>
      ${l.ifBroken ? `<p class="link-note">${esc(l.ifBroken)}</p>` : ''}
      <button type="button" class="btn small quiet" data-restore="${l.id}" data-key="link-${l.id}">Undo this correction</button></li>`;
    return `<li class="tl-link${l.weak ? ' weak' : ''}">
      ${l.gap ? `<p class="link-gap">${esc(l.gap)}</p>` : ''}
      <p class="link-line">${meter(l.conf)}<span><strong>${confWord(l.conf)} the same vehicle (${pct(l.conf)})</strong>${l.weak ? ', the weakest association in this timeline' : ''}</span></p>
      <p class="link-kind">Possible association between two clips, for human review.</p>
      <details class="why"><summary>Why the software suggests this</summary><ul>${l.why.map(w => `<li>${esc(w)}</li>`).join('')}</ul></details>
      <button type="button" class="btn small quiet" data-correct="${l.id}" data-key="link-${l.id}">Correct this link</button></li>`;
  }
  function timeline() {
    const list = observations(id), s = state.inc[id], grp = groups(id), multi = inc.links.length > 0;
    const groupOf = oid => grp.findIndex(g => g.includes(oid));
    let rows = '';
    for (const o of list) {
      const l = inc.links.find(x => x.to === o.id);
      if (l) rows += linkRow(l, list);
      const g = multi && o.src === 'hoa' ? Math.min(groupOf(o.id), 2) : 0;
      rows += `<li class="tl-item${active === o.id ? ' on' : ''}">
        <span class="tl-n ${o.src !== 'hoa' ? 'res' : `g${g}`}" aria-hidden="true">${o.n}</span>
        <div class="tl-body">
          <p class="tl-meta"><span class="tl-time">${esc(o.t)}</span><span class="tl-cam">${esc(camName(o.cam))}</span></p>
          <p class="tl-src"><span class="tag ${o.src}">${SRC[o.src]}</span>${multi && o.src !== 'hoa' ? '<span class="tl-unlinked">Not associated with other clips</span>' : ''}</p>
          <p class="tl-text">${esc(o.text)}</p>
          <button type="button" class="tl-play" data-obs="${o.id}" data-key="obs-${o.id}"${active === o.id ? ' aria-current="true"' : ''} aria-label="Play clip ${o.n}: ${esc(camName(o.cam))}, ${esc(o.t)}">${still(o.clip)}<span class="tl-play-label">${icon.play}<span>Play clip · ${Math.round(CLIPS[o.clip].dur)} s</span></span></button>
        </div></li>`;
    }
    const people = inc.kind === 'person';
    $('#p-timeline').innerHTML = `
      <h2 id="h-tl">Incident timeline</h2>
      <p class="sub">${inc.kind === 'vehicle' ? 'Related sightings on community cameras, in time order. Each association between two clips is a suggestion with a stated confidence, and you can correct it.' : people ? 'Sightings in time order, each one a separate observation.' : 'What the camera recorded, in time order.'}</p>
      ${people ? '<p class="notice plainrule">The system does not link people across cameras. A reviewer decides whether these are related.</p>' : ''}
      <ol class="tl-list">${rows}</ol>
      ${people ? `<fieldset class="judge"><legend>Your judgment on whether these sightings are related</legend>
        ${[['yes', 'Related'], ['no', 'Not related'], ['unsure', 'Can’t tell from the clips']].map(([v, lab]) => `<label class="radio"><input type="radio" name="related" value="${v}" data-key="rel-${v}"${s.related === v ? ' checked' : ''}><span>${lab}</span></label>`).join('')}
        <p class="fine">${s.related ? 'Recorded in the audit trail as your judgment, not the software’s.' : 'Optional. If you answer, it is recorded as your judgment, not the software’s.'}</p></fieldset>` : ''}`;
    paintStills($('#p-timeline'));
  }

  /* ----- map ----- */
  function map() {
    const vehicle = inc.kind === 'vehicle', split = state.inc[id].broken.size > 0, resObs = observations(id).find(o => o.src !== 'hoa');
    $('#p-map').innerHTML = `
      <h2 id="h-map">Where the clips were recorded</h2>
      <div class="map-wrap"><figure class="figure"><div class="map-frame">${incidentMap(id, { k: isNarrow() ? 1.9 : 1.08, active })}</div>
        <figcaption class="figure__cap"><span class="label">Fig. ${esc(inc.ref)}</span><span>Where each clip was recorded. Illustrative plan of a fictional community, not to scale.</span></figcaption></figure>
      <div class="map-side"><ul class="legend col">
        <li>${swatch('sight', 1)}<span>Sighting, numbered as in the timeline</span></li>
        ${resObs ? `<li>${swatch('sight-res', resObs.n)}<span>Resident clip, not associated with anything</span></li>` : ''}
        ${vehicle ? `<li>${swatch('seq')}<span>Possible association, timing fits a direct drive</span></li><li>${swatch('seq-gap')}<span>Not on community cameras in between, route unknown</span></li>` : ''}
        ${split ? `<li>${swatch('sight-g1', observations(id).find(o => o.id === groups(id)[1][0]).n)}<span>Treated as a separate vehicle after your correction</span></li>` : ''}
        <li>${swatch('cam')}${swatch('fov')}<span>HOA camera (always on) and its view</span></li>
        <li>${swatch('lot-reg')}<span>Home with a registered camera (clips by request only)</span></li>
      </ul>
      ${vehicle ? '<p class="fine">Lines are drawn only between HOA-camera sightings of a vehicle. A dashed line means the car was not on any community camera in between; the route shown is only the shortest one.</p>' : inc.kind === 'person' ? '<p class="fine">No lines are drawn between sightings of a person: the system does not link people across cameras.</p>' : ''}
      </div></div>`;
  }

  /* ----- resident clip requests ----- */
  function requests() {
    const r = inc.request, sum = requestSummary(id);
    let body;
    if (r.noRequest) body = `<p>${esc(r.noRequest)}</p>`;
    else {
      body = `<div class="req">
        <p class="req-line"><strong>Requested ${esc(r.window)}</strong> from ${r.homes} registered homes on ${esc(r.street)} · sent ${esc(r.sent)}</p>
        <p class="req-status${r.pending && state.resident.requestA === 'pending' ? ' pending' : ''}">${esc(sum.line)}</p>
        ${r.detail ? `<p>${esc(r.detail)}</p>` : ''}
        ${r.pending ? `<p>${state.resident.requestA === 'pending' ? 'Nothing has come back yet, which is normal at this hour.' : state.resident.requestA === 'approved' ? 'One resident shared a clip; it has been added to the timeline, marked as a resident clip.' : 'One resident declined. That is a normal answer and needs no follow-up.'} You can see the request from a resident’s side on the <a href="#/privacy">Privacy</a> screen.</p>` : ''}
      </div>
      <p class="fine">${esc(BRAND.name)} has no standing access to any resident’s camera. Each request names one time window; each resident answers that one request from their phone. Declining is always fine. The board sees how many homes answered, not which ones.</p>`;
    }
    $('#p-requests').innerHTML = `<h2 id="h-req">Resident clip requests</h2>${body}`;
  }

  /* ----- observed vs inferred ----- */
  function oi() {
    const broken = state.inc[id].broken;
    $('#p-oi').innerHTML = `
      <div class="oi-col observed">
        <h2>What was observed</h2>
        <p class="sub">Facts read directly from the clips.</p>
        <ul class="facts">${inc.observed.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
        <h3>Not observed</h3>
        <ul class="facts quiet">${inc.notObserved.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
      </div>
      <div class="oi-col inferred">
        <h2>What the system inferred</h2>
        <p class="sub">Interpretation. It may be wrong, and it is always labelled.</p>
        <ul class="inf">${inc.inferred.map(x => {
          const gone = (x.deps || []).some(d => broken.has(d));
          return `<li class="${gone ? 'withdrawn' : ''}"><p class="inf-text">${esc(x.text)}</p>${gone
            ? '<p class="inf-conf"><strong>Withdrawn after your correction.</strong></p>'
            : `<p class="inf-conf">${meter(x.conf)}<strong>${confWord(x.conf)} (${pct(x.conf)})</strong></p><p class="inf-why"><span>Why:</span> ${esc(x.why)}</p>`}</li>`;
        }).join('')}</ul>
        ${inc.notInferred ? `<p class="fine">${esc(inc.notInferred)}</p>` : ''}
      </div>`;
  }

  function explain() {
    $('#p-explain').innerHTML = `<h2 id="h-exp">Possible ordinary explanations</h2>
      <ul class="facts">${inc.explanations.map(f => `<li>${esc(f)}</li>`).join('')}</ul>${inc.explainNote ? `<p class="fine">${esc(inc.explainNote)}</p>` : ''}`;
  }

  /* ----- reviewer actions ----- */
  const LABELS = { dismiss: 'Dismiss', keep: 'Keep open', notify: id === 'C' ? 'Reply to the resident' : 'Notify affected resident', share: 'Share with authorized recipient' };
  function actions() {
    const s = state.inc[id];
    const btn = a => {
      if (a === 'dismiss' && s.status === 'dismissed') return `<button type="button" class="btn quiet" data-act="reopen" data-key="act-dismiss">Reopen</button>`;
      if (a === 'keep' && s.status === 'keep') return `<button type="button" class="btn quiet" data-act="unkeep" data-key="act-keep">Stop keeping open</button>`;
      const done = (a === 'notify' && s.notified);
      return `<button type="button" class="btn ${a === 'share' ? 'primary' : 'quiet'}" data-act="${a}" data-key="act-${a}">${LABELS[a]}${done ? ' again' : ''}${a === 'share' ? '…' : ''}</button>`;
    };
    $('#p-actions').innerHTML = `<h2 id="h-act">Your decision</h2>
      <p class="packet-chips">${statusChips(id)}</p>
      <div class="act-row">${inc.actions.map(btn).join('')}</div>
      <p class="act-note" data-note role="status" hidden></p>
      <p class="fine">Nothing leaves this page unless you share it. Every action you take here is written to the audit trail below and to the association’s access log.</p>`;
  }
  function audit() {
    const a = state.inc[id].audit;
    $('#p-audit').innerHTML = `<h2 id="h-aud">Audit trail</h2>
      <ol class="audit">${a.map(e => `<li class="${e.mine ? 'mine' : ''}"><span class="au-when">${esc(e.when)}</span><span class="au-who">${esc(e.who)}</span><span class="au-what">${esc(e.text)}</span></li>`).join('')}</ol>`;
  }

  /* ----- dialogs ----- */
  function dlgDismiss() {
    openDialog({
      title: 'Dismiss this item',
      body: `<p>Dismissing closes the item for the board. The clips stay in the incident record for 90 days and are then deleted.</p>
        <fieldset class="choices"><legend>Reason</legend>
          ${['Ordinary activity', 'Already known to the board', 'Not enough to act on'].map((r, i) => `<label class="radio"><input type="radio" name="reason" value="${r}"${i === 0 ? ' checked' : ''}><span>${r}</span></label>`).join('')}
        </fieldset>
        <label class="field"><span>Note for the audit trail (optional)</span><textarea name="note" rows="2" maxlength="200"></textarea></label>`,
      buttons: [{ label: 'Cancel' }, { label: 'Dismiss item', kind: 'primary', act: d => {
        const reason = d.querySelector('input[name=reason]:checked').value, note = d.querySelector('textarea').value.trim();
        setStatus(id, 'dismissed', `Dismissed the item. Reason: ${reason.toLowerCase()}.${note ? ` Note: “${note}”` : ''}`); toast('Item dismissed and logged.');
      } }],
    });
  }
  function dlgKeep() {
    openDialog({
      title: 'Keep this item open',
      body: `<p>The item stays open for 7 days instead of closing. If a related sighting on community cameras is listed in that time, that report will mention this item next to it.</p>
        <p class="fine">This does not put anyone or any vehicle on a list, and no camera is viewed live. It only keeps this incident summary at hand.</p>`,
      buttons: [{ label: 'Cancel' }, { label: 'Keep open for 7 days', kind: 'primary', act: () => { setStatus(id, 'keep', 'Kept the item open for 7 days.'); toast('Kept open for 7 days.'); } }],
    });
  }
  function dlgNotify() {
    const n = inc.notify;
    openDialog({
      title: LABELS.notify, wide: true,
      body: `<p>This is the exact notification that would go out, through the association’s resident contact list. The board does not see residents’ phone numbers here.</p>
        <div class="letter"><p class="letter-to"><span>To</span> ${esc(n.to)}</p><p class="letter-to"><span>From</span> ${esc(COMMUNITY.org)} board</p><p class="letter-body">${esc(n.body)}</p></div>
        <p class="fine">Demo: nothing is actually sent.</p>`,
      buttons: [{ label: 'Cancel' }, { label: 'Send notification', kind: 'primary', act: () => { markNotified(id, `Sent a notification to: ${n.to.charAt(0).toLowerCase()}${n.to.slice(1)}.`); toast('Notification logged. In this demo nothing is sent.'); } }],
    });
  }
  function sharePreview() {
    const list = observations(id), hoaClips = list.filter(o => o.src === 'hoa'), resClips = list.filter(o => o.src !== 'hoa'), s = state.inc[id], broken = s.broken;
    return `<div class="share-doc">
      <p class="eyebrow">Incident summary to share / ${esc(inc.ref)}</p>
      <h3>${esc(broken.size && inc.titleSplit ? inc.titleSplit : inc.title)}</h3>
      <p class="dateline">${esc(COMMUNITY.org)} · ${esc(inc.time)} · ${esc(inc.where)}</p>
      <p>${esc(inc.summary)}</p>
      <h4>Clips included (${hoaClips.length}, all from HOA cameras)</h4>
      <ul class="share-clips">${hoaClips.map(o => `<li>${still(o.clip)}<span>${o.n}. ${esc(o.t)} · ${esc(camName(o.cam))}</span></li>`).join('')}</ul>
      ${resClips.length ? `<label class="check"><input type="checkbox" name="askres"><span>Also ask the resident${resClips.length > 1 ? 's' : ''} for permission to include ${resClips.length > 1 ? `their ${resClips.length} clips` : 'their clip'}. A resident’s clip is passed on only if that resident approves this specific share. Otherwise the recipient gets the written description below, not the clip.</span></label>` : ''}
      <h4>What was observed</h4><ul class="facts">${inc.observed.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
      <h4>What the system inferred</h4><ul class="facts">${inc.inferred.filter(x => !(x.deps || []).some(d => broken.has(d))).map(x => `<li>${esc(x.text)} ${confWord(x.conf)} (${pct(x.conf)}).</li>`).join('') || '<li>Nothing. The reviewer’s corrections withdrew the software’s inferences.</li>'}</ul>
      ${broken.size ? `<p><strong>Reviewer correction:</strong> ${broken.size} association${broken.size > 1 ? 's' : ''} marked “not the same vehicle”.</p>` : ''}
      ${s.related ? `<p><strong>Reviewer’s judgment:</strong> the sightings are ${{ yes: 'related', no: 'not related', unsure: 'not possible to tell apart from the clips' }[s.related]}.</p>` : ''}
      <h4>Not included</h4><ul class="facts quiet"><li>Any other footage from these or other cameras.</li><li>The addresses or names of camera owners.</li><li>Routine events, or anything outside ${esc(inc.time)}.</li></ul>
      ${standing}
    </div>`;
  }
  function dlgShare() {
    const step1 = () => openDialog({
      title: 'Share with authorized recipient', wide: true,
      body: `<fieldset class="choices"><legend>Recipient <span class="fine">(the board set this list; it cannot be changed from here)</span></legend>
          ${RECIPIENTS.filter(r => !(id === 'D' && r.id === 'resident')).map((r, i) => `<label class="radio"><input type="radio" name="rcp" value="${r.id}"${i === 0 ? ' checked' : ''}><span><strong>${esc(r.label)}</strong><br><small>${esc(r.note)}</small></span></label>`).join('')}
        </fieldset>
        <p class="sub">This is exactly what the recipient would receive, and nothing more.</p>${sharePreview()}`,
      buttons: [{ label: 'Cancel' }, { label: 'Continue', kind: 'primary', act: d => {
        const r = RECIPIENTS.find(x => x.id === d.querySelector('input[name=rcp]:checked').value), ask = d.querySelector('input[name=askres]')?.checked;
        setTimeout(() => step2(r, ask), 0); return true;
      } }],
    });
    const step2 = (r, ask) => {
      const n = observations(id).filter(o => o.src === 'hoa').length;
      openDialog({
        title: 'Confirm sharing',
        body: `<p>You are about to share incident summary <strong>${esc(inc.ref)}</strong> with <strong>the ${esc(r.label.toLowerCase())}</strong>: a one-page summary and ${n} clip${n > 1 ? 's' : ''} from HOA cameras.</p>
          ${ask ? '<p>A permission request will also go to the residents whose clips are in this item. Their clips are added only if they approve.</p>' : ''}
          <ul class="facts"><li>The recipient gets a private link that expires in 14 days.</li><li>Each time it is opened, that is logged.</li><li><strong>This share is logged</strong> with your role and the time, and the whole board can see the entry.</li></ul>
          <p class="fine">Demo: nothing is actually sent.</p>`,
        buttons: [{ label: 'Back', act: () => { setTimeout(step1, 0); } }, { label: 'Confirm and share', kind: 'primary', act: () => { markShared(id, r.label + (ask ? ' (resident permission requested)' : '')); toast(`Shared with the ${r.label.toLowerCase()} and logged.`); } }],
      });
    };
    step1();
  }
  function dlgCorrect(linkId) {
    const l = inc.links.find(x => x.id === linkId), list = observations(id), a = list.find(o => o.id === l.from), b = list.find(o => o.id === l.to);
    openDialog({
      title: 'Correct this link', wide: true,
      body: `<p>The software suggests these two clips may show the same vehicle: <strong>${confWord(l.conf).toLowerCase()} (${pct(l.conf)})</strong>. You have seen both. Is it right?</p>
        <div class="pair">
          <figure>${still(a.clip)}<figcaption><strong>Sighting ${a.n}</strong> · ${esc(a.t)}<br>${esc(camName(a.cam))}</figcaption></figure>
          <figure>${still(b.clip)}<figcaption><strong>Sighting ${b.n}</strong> · ${esc(b.t)}<br>${esc(camName(b.cam))}</figcaption></figure>
        </div>
        ${l.gap ? `<p class="link-gap">${esc(l.gap)}</p>` : ''}
        <p>If you mark them as <strong>not the same vehicle</strong>, the timeline splits at this point, the line between them comes off the map, and any statement that depended on the association is withdrawn. Your correction is logged, and you can undo it.</p>
        ${l.ifBroken ? `<p class="fine">${esc(l.ifBroken)}</p>` : ''}`,
      buttons: [{ label: 'Leave as it is' }, { label: 'Not the same vehicle', kind: 'primary', act: () => { setLink(id, l.id, true, `sightings ${a.n} and ${b.n}`); toast('Correction applied. The summary has been updated.'); } }],
    });
  }

  /* ----- events ----- */
  const ac = new AbortController();
  main.addEventListener('click', e => {
    const obsBtn = e.target.closest('[data-obs]'); if (obsBtn) return select(obsBtn.dataset.obs, { autoplay: true, scroll: true });
    const step = e.target.closest('[data-step]');
    if (step) { const list = observations(id), i = list.findIndex(o => o.id === active) + +step.dataset.step; if (list[i]) { select(list[i].id, { autoplay: true }); const again = main.querySelector(`[data-key="${step.dataset.key}"]`); if (again && !again.disabled) again.focus(); } return; }
    const corr = e.target.closest('[data-correct]'); if (corr) return dlgCorrect(corr.dataset.correct);
    const rest = e.target.closest('[data-restore]');
    if (rest) { const l = inc.links.find(x => x.id === rest.dataset.restore), list = observations(id); setLink(id, l.id, false, `sightings ${list.find(o => o.id === l.from).n} and ${list.find(o => o.id === l.to).n}`); toast('Association restored.'); main.querySelector(`[data-key="link-${l.id}"]`)?.focus(); return; }
    const act = e.target.closest('[data-act]');
    if (act) {
      const a = act.dataset.act;
      if (a === 'dismiss') dlgDismiss(); else if (a === 'keep') dlgKeep(); else if (a === 'notify') dlgNotify(); else if (a === 'share') dlgShare();
      else if (a === 'reopen') { setStatus(id, 'new', 'Reopened the item.'); toast('Item reopened.'); main.querySelector('[data-key="act-dismiss"]')?.focus(); }
      else if (a === 'unkeep') { setStatus(id, 'new', 'Stopped keeping the item open.'); main.querySelector('[data-key="act-keep"]')?.focus(); }
    }
  }, { signal: ac.signal });
  main.addEventListener('change', e => {
    if (e.target.name === 'related') { const v = e.target.value; setRelated(id, v); main.querySelector(`[data-key="rel-${v}"]`)?.focus(); }
  }, { signal: ac.signal });

  function refresh() {
    if (!observations(id).some(o => o.id === active)) active = observations(id)[0].id;
    head(); caption(); timeline(); map(); requests(); oi(); actions(); audit();
  }
  explain(); refresh();
  { const o = observations(id).find(x => x.id === active); player.load(o.clip, { alt: `${camName(o.cam)}, ${o.t}. ${o.text}` }); }
  let wasNarrow = isNarrow();
  const onResize = () => { if (!main.contains($('#p-map'))) return window.removeEventListener('resize', onResize); if (isNarrow() !== wasNarrow) { wasNarrow = isNarrow(); map(); } };
  window.addEventListener('resize', onResize);
  return { update: refresh, destroy() { player.stop(); ac.abort(); window.removeEventListener('resize', onResize); } };
}
