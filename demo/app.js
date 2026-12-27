// Shell: header, navigation, hash router. Screens live in ./screens.
import { BRAND } from './brand.js';
import { COMMUNITY, FOOTER } from './data.js';
import { subscribe } from './state.js';
import { esc, PILOT_URL } from './ui.js';
import * as report from './screens/report.js';
import * as incident from './screens/incident.js';
import * as coverage from './screens/coverage.js';
import * as privacy from './screens/privacy.js';
import * as compare from './screens/compare.js';

const NAV = [
  { route: 'report', label: 'Report', short: 'Report' },
  { route: 'coverage', label: 'Coverage', short: 'Coverage' },
  { route: 'privacy', label: 'Privacy', short: 'Privacy' },
  { route: 'compare', label: `Without ${BRAND.name}`, short: 'Without' },
];
const SCREENS = { report, incident, coverage, privacy, compare };
const TITLES = { report: 'Report', incident: 'Incident summary', coverage: 'Coverage', privacy: 'Privacy and access', compare: `Without ${BRAND.name}` };

document.getElementById('top').innerHTML = `
  <div class="wrap top-in">
    <a class="wordmark" href="#/report" aria-label="${esc(BRAND.name)}, report">${esc(BRAND.name)}</a>
    <nav class="nav" aria-label="Screens">${NAV.map(n => `<a href="#/${n.route}" data-route="${n.route}">${esc(n.label)}</a>`).join('')}</nav>
    <a class="btn" href="${PILOT_URL}">Request a pilot <span aria-hidden="true">&rarr;</span></a>
  </div>`;
document.getElementById('ctx').innerHTML = `<div class="wrap"><p class="ctx-desc">${esc(BRAND.descriptor)}</p><p class="label">${esc(COMMUNITY.org)} / ${COMMUNITY.homes} homes / Signed in as board president, a designated reviewer</p></div>`;
document.getElementById('tabs').innerHTML = NAV.map(n => `<a href="#/${n.route}" data-route="${n.route}">${esc(n.short)}</a>`).join('');
document.getElementById('foot').innerHTML = `
  <div class="wrap foot-grid">
    <div class="foot-brand"><span class="wordmark">${esc(BRAND.name)}</span></div>
    <div class="foot-lines">
      <p>${esc(BRAND.descriptor)}</p>
      <p class="small">${esc(FOOTER)}</p>
      <p class="small">${esc(BRAND.tagline)} This is a demonstration: ${esc(COMMUNITY.name)} is a fictional community, and every clip is simulated.</p>
      <p><a class="link" href="${PILOT_URL}">Request a pilot <span aria-hidden="true">&rarr;</span></a></p>
    </div>
  </div>`;

const main = document.getElementById('main');
let current = null, first = true;

function parse() {
  const parts = (location.hash.replace(/^#\/?/, '') || 'report').split('/');
  return SCREENS[parts[0]] ? parts : ['report'];
}
function go() {
  const [name, arg] = parse();
  if (current && current.destroy) current.destroy();
  const dlg = document.getElementById('dlg'); if (dlg.open) dlg.close();
  document.getElementById('toast').textContent = '';
  main.innerHTML = '';
  current = null;
  current = SCREENS[name].mount(main, arg);
  const navRoute = name === 'incident' ? 'report' : name;
  document.querySelectorAll('[data-route]').forEach(a => { if (a.dataset.route === navRoute) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.title = `${TITLES[name]} · ${BRAND.name} demo`;
  window.scrollTo(0, 0);
  if (!first) { const h = main.querySelector('h1'); if (h) h.focus({ preventScroll: true }); }
  first = false;
}
window.addEventListener('hashchange', go);
subscribe(() => { if (current && current.update) current.update(); });
go();
