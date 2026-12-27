// Plan drawing of the fictional community, in the same drawing language as the landing page:
// paired hairlines for streets, outlined lots, hatched lots for registered homes,
// square camera marks, and the signal colour only for an observed sequence.
import { CAMERAS, GAP, INCIDENTS, cam, camName } from './data.js';
import { state, observations, groups, residentCamStatus } from './state.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const FULL = [0, -6, 1000, 730];
export const ZOOM = { A: [26, 146, 600, 566], B: [506, 206, 494, 400], C: [530, 262, 350, 296], D: [690, 150, 310, 262] };

function houses() {
  const H = [], add = (x, y, a = 0) => H.push([x, y, a]);
  for (let i = 0; i < 6; i++) { add(112 + 30 * i, 350); add(112 + 30 * i, 410); add(754 + 26.4 * i, 390); add(754 + 26.4 * i, 450); }
  add(54, 350, -45); add(42, 380, 90); add(54, 410, 45); add(946, 390, 45); add(958, 420, 90); add(946, 450, -45);
  for (const y of [92, 122, 152]) { add(400, y, 90); add(460, y, 90); }
  add(400, 40, 45); add(430, 28, 0); add(460, 40, -45);
  for (const x of [368, 478, 513, 548, 583, 618]) add(x, 180);
  for (const x of [385, 420, 455, 545, 580, 615]) add(x, 560);
  for (const y of [296, 322, 436]) add(270, y, 90);
  for (const y of [286, 342, 372, 462]) add(730, y, 90);
  add(715, 235, 60); add(675, 195, 30); add(715, 505, -60); add(675, 545, -30); add(285, 505, 60); add(325, 545, 30); add(285, 235, -60); add(325, 195, -30);
  for (let x = 395; x <= 605; x += 35) add(x, 240);
  for (let x = 395; x <= 570; x += 35) add(x, 500);
  for (let y = 285; y <= 425; y += 35) add(330, y, 90);
  return H;
}
const HOUSES = houses();
export const HOUSE_COUNT = HOUSES.length;
// Each registered resident camera belongs to the nearest lot; that lot is drawn hatched.
const HOME = new Map(CAMERAS.filter(c => c.kind === 'res').map(c => {
  let best = 0, bd = 1e9;
  HOUSES.forEach(([x, y], i) => { const d = (x - c.x) ** 2 + (y - c.y) ** 2; if (d < bd) { bd = d; best = i; } });
  return [c.id, best];
}));
const REG_LOTS = new Set(HOME.values());

const LOOP = 'M380,210 H620 A80,80 0 0 1 700,290 V450 A80,80 0 0 1 620,530 H380 A80,80 0 0 1 300,450 V290 A80,80 0 0 1 380,210 Z';
const STREETS = [LOOP, 'M500,530 V724', 'M300,380 H84', 'M700,420 H916', 'M430,210 V70', 'M700,362 H646'];
const BULBS = [[84, 380], [916, 420], [430, 70]];
const PATH = 'M700,310 C760,306 810,286 860,280 S920,278 940,278 C962,274 978,258 998,238';
const CUT = 'M916,400 C914,352 904,312 892,284';
const BOUND = 'M22,330 H250 V215 L300,160 H376 V30 L392,8 H468 L484,30 V160 H640 L756,215 V252 H940 V300 L975,366 L985,420 L975,474 H756 V545 L700,584 H540 V645 H460 V584 H300 L246,545 V430 H22 Z';

const lot = ([x, y, a], cls = '') => `<rect class="m-lot ${cls}" x="${x - 11}" y="${y - 8}" width="22" height="16"${a ? ` transform="rotate(${a} ${x} ${y})"` : ''}/>`;
function wedge(c) {
  const a0 = (c.dir - c.fov / 2) * Math.PI / 180, a1 = (c.dir + c.fov / 2) * Math.PI / 180, r = c.range;
  return `M${c.x},${c.y} L${(c.x + r * Math.cos(a0)).toFixed(1)},${(c.y + r * Math.sin(a0)).toFixed(1)} A${r},${r} 0 0 1 ${(c.x + r * Math.cos(a1)).toFixed(1)},${(c.y + r * Math.sin(a1)).toFixed(1)} Z`;
}
const camState = c => (c.kind === 'hoa' ? (c.status === 'offline' ? 'offline' : 'live') : residentCamStatus(c));
/** Association camera: a small outlined square. A camera that is not recording carries a cross. */
function hoaMark(c, k, cls = '') {
  const st = camState(c), s = 5.5 * k;
  return `<rect class="m-cam ${cls}" x="${c.x - s}" y="${c.y - s}" width="${2 * s}" height="${2 * s}"/>${st === 'offline' ? `<path class="m-ink" d="M${c.x - s},${c.y - s} l${2 * s},${2 * s} M${c.x + s},${c.y - s} l${-2 * s},${2 * s}"/>` : ''}`;
}
/** Registered resident camera: its lot, hatched. Paused or withdrawn: the lot outlined with a dashed line, no hatch. */
const resLot = c => lot(HOUSES[HOME.get(c.id)], camState(c) === 'registered' ? 'reg' : 'reg-off');

const LABEL = { // [dx, dy, anchor] in map units, before scaling
  'gate-in': [12, 6, 'start'], 'gate-out': [-11, -5, 'end'], 'lark-ent': [11, 22, 'start'], 'loop-north': [0, -12, 'middle'], 'loop-south': [10, 22, 'start'],
  mailboxes: [-11, -10, 'end'], path: [0, -13, 'middle'], clubhouse: [-11, 4, 'end'],
};
const SHORT = { 'gate-in': 'Gate in', 'gate-out': 'Gate out', 'lark-ent': 'Larkspur Ct entrance', 'loop-north': 'Loop north', 'loop-south': 'Loop south', mailboxes: 'Mailboxes', path: 'Path entrance', clubhouse: 'Clubhouse' };
const t = (x, y, text, cls, fs, anchor = 'start', extra = '') => `<text class="m-t ${cls}" font-size="${fs.toFixed(1)}" x="${x}" y="${y}" text-anchor="${anchor}"${extra}>${esc(String(text).toUpperCase())}</text>`;

function base(k, club = true) {
  const fs = 11 * k;
  return `
  <rect class="m-sheet" x="-40" y="-40" width="1080" height="820"/>
  <path class="m-bound" d="${BOUND}"/>
  <path class="m-foot" d="${PATH}"/><path class="m-foot" d="${CUT}"/>
  <g class="m-road-case">${STREETS.map(d => `<path d="${d}"/>`).join('')}${BULBS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="20"/>`).join('')}</g>
  <g class="m-road-fill">${STREETS.map(d => `<path d="${d}"/>`).join('')}${BULBS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="19"/>`).join('')}</g>
  <g>${HOUSES.map((h, i) => (REG_LOTS.has(i) ? '' : lot(h))).join('')}</g>
  <rect class="m-bldg" x="572" y="336" width="72" height="54"/><rect class="m-lot" x="498" y="344" width="52" height="40"/>
  <rect class="m-bldg" x="632" y="488" width="18" height="12"/>
  <path class="m-ink" d="M486,645 H514"/><path class="m-ink" d="M940,268 V288"/>
  ${club ? t(608, 363 + fs * .34, 'Clubhouse', '', fs, 'middle') : ''}
  ${t(500 + 22 * k, 706, 'Vehicle gate', '', fs)}
  ${t(990, 222 - 4 * k, 'To trailhead', '', fs, 'end')}
  ${t(946 + 3 * k, 300 + 8 * k, 'Pedestrian gate', '', fs)}`;
}

/** Street names, drawn above any observed sequence so the line breaks around the name. */
function streets(k) {
  const fs = 11 * k;
  return `${t(500, 210 + fs * .34, 'Juniper Loop', 'm-s m-halo', fs, 'middle')}
  ${t(176, 380 + fs * .34, 'Larkspur Ct', 'm-s m-halo', fs, 'middle')}
  ${t(820, 420 + fs * .34, 'Sorrel Ct', 'm-s m-halo', fs, 'middle')}
  ${t(430 + fs * .34, 140, 'Manzanita Ct', 'm-s m-halo', fs, 'middle', ` transform="rotate(-90 ${430 + fs * .34} 140)"`)}`;
}

const defs = `<defs>
  <pattern id="hatch-reg" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="5" class="m-hatch"/></pattern>
  <pattern id="hatch-gap" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><line x1="0" y1="0" x2="0" y2="8" class="m-hatch-gap"/></pattern>
</defs>`;
const gapMark = (k, label) => `<ellipse class="m-gapfill" cx="${GAP.x}" cy="${GAP.y}" rx="${GAP.rx}" ry="${GAP.ry}" fill="url(#hatch-gap)"/><ellipse class="m-gapring" cx="${GAP.x}" cy="${GAP.y}" rx="${GAP.rx}" ry="${GAP.ry}"/>${t(GAP.x, GAP.y + GAP.ry + 14 * k, label, 'm-c m-halo', 11 * k, 'middle')}`;

/** Coverage sheet: every camera, recorded coverage against by-request coverage, and the gap. */
export function coverageMap({ k = 1, selected = null } = {}) {
  const fovs = CAMERAS.map(c => { const st = camState(c); return st === 'paused' || st === 'withdrawn' ? '' : `<path class="m-fov ${c.kind === 'hoa' && st === 'live' ? '' : 'm-off'}" d="${wedge(c)}"/>`; }).join('');
  const cams = CAMERAS.map(c => {
    const st = camState(c), hoa = c.kind === 'hoa';
    const nm = hoa ? `${c.name}, HOA camera, ${st === 'offline' ? 'offline' : 'always on'}` : `Registered resident camera on ${c.street}, ${st === 'registered' ? 'clips by request only' : st}`;
    const lab = hoa ? LABEL[c.id] : null, hx = hoa ? c.x : HOUSES[HOME.get(c.id)][0], hy = hoa ? c.y : HOUSES[HOME.get(c.id)][1], r = 17 * k;
    return `<g class="cam${selected === c.id ? ' sel' : ''}" tabindex="0" role="button" aria-pressed="${selected === c.id}" aria-label="${esc(nm)}" data-cam="${c.id}">
      <rect class="hit" x="${hx - r}" y="${hy - r}" width="${2 * r}" height="${2 * r}"/>${hoa ? hoaMark(c, k) : resLot(c)}
      ${lab ? t(c.x + lab[0] * k, c.y + lab[1] * k, SHORT[c.id], 'm-c m-halo', 11 * k, lab[2]) : ''}</g>`;
  }).join('');
  return `<svg class="map" viewBox="${FULL.join(' ')}" role="group" aria-label="Plan of Juniper Ridge showing camera positions and coverage">${defs}${base(k, false)}
    ${gapMark(k, 'Coverage gap')}${fovs}${streets(k)}${cams}</svg>`;
}

/** Incident sheet: where each clip was recorded. Lines are drawn only between HOA-camera sightings of a vehicle. */
export function incidentMap(id, { k = 1, active = null } = {}) {
  const inc = INCIDENTS[id], vb = ZOOM[id], kk = k * vb[2] / 600, obs = observations(id), broken = state.inc[id].broken, grp = groups(id);
  const used = new Set(obs.map(o => o.cam));
  const groupOf = oid => grp.findIndex(g => g.includes(oid));
  const others = CAMERAS.map(c => (c.kind === 'res' ? resLot(c) : used.has(c.id) ? '' : hoaMark(c, kk * .8, 'quiet'))).join('');
  const fovs = [...used].map(cid => { const c = cam(cid); return `<path class="m-fov${c.kind === 'hoa' ? '' : ' m-off'}" d="${wedge(c)}"/>`; }).join('');
  const camsUsed = [...used].filter(cid => cam(cid).kind === 'hoa').map(cid => { const c = cam(cid), lab = LABEL[cid]; return `${hoaMark(c, kk)}${t(c.x + lab[0] * kk, c.y + lab[1] * kk, SHORT[cid], 'm-c m-halo', 11 * kk, lab[2])}`; }).join('');
  let routes = '', gaps = '';
  for (const l of inc.links) {
    if (broken.has(l.id)) continue;
    routes += `<path class="m-seq${l.dashed ? ' m-gap' : ''} g${Math.min(groupOf(l.from), 2)}" d="${l.d}"/>`;
    if (l.gapShort) gaps += t(l.gapAt[0], l.gapAt[1], l.gapShort, 'm-halo m-note', 9.5 * kk, 'middle');
  }
  // sighting marks, grouped where several share a spot
  const spots = new Map();
  for (const o of obs) { const key = o.spot.join(','); if (!spots.has(key)) spots.set(key, []); spots.get(key).push(o); }
  let marks = '';
  for (const [key, list] of spots) {
    const [x, y] = key.split(',').map(Number), s = 17 * kk, w = list.length * s;
    marks += list.map((o, i) => {
      const x0 = x - w / 2 + i * s, res = o.src !== 'hoa', g = res || !inc.links.length ? 0 : Math.min(groupOf(o.id), 2);
      return `<rect class="m-sight ${res ? 'res' : `g${g}`}${active === o.id ? ' on' : ''}" x="${x0}" y="${y - s / 2}" width="${s}" height="${s}"/><text class="m-n${res ? ' res' : ''}" font-size="${(11.5 * kk).toFixed(1)}" x="${x0 + s / 2}" y="${y + 4 * kk}" text-anchor="middle">${o.n}</text>`;
    }).join('');
  }
  const alt = `Plan showing where the ${obs.length} clips in this incident were recorded: ${obs.map(o => `${o.n}, ${camName(o.cam)}, ${o.t}`).join('; ')}.`;
  return `<svg class="map" viewBox="${vb.join(' ')}" role="img" aria-label="${esc(alt)}">${defs}${base(kk)}${id === 'B' ? gapMark(kk, 'No camera here') : ''}${others}${fovs}${routes}${streets(kk)}${gaps}${camsUsed}${marks}</svg>`;
}

/** Small legend swatches drawn with the same classes as the plan itself. */
export function swatch(kind, n = '') {
  const box = (w, h, inner) => `<svg class="lg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${inner}</svg>`;
  switch (kind) {
    case 'sight': return box(18, 18, `<rect class="m-sight g0" width="18" height="18"/><text class="m-n" x="9" y="13" font-size="11" text-anchor="middle">${n}</text>`);
    case 'sight-res': return box(18, 18, `<rect class="m-sight res" x="1" y="1" width="16" height="16"/><text class="m-n res" x="9" y="13" font-size="11" text-anchor="middle">${n}</text>`);
    case 'sight-g1': return box(18, 18, `<rect class="m-sight g1" width="18" height="18"/><text class="m-n" x="9" y="13" font-size="11" text-anchor="middle">${n}</text>`);
    case 'cam': return box(18, 18, '<rect class="m-cam" x="4" y="4" width="10" height="10"/>');
    case 'cam-off': return box(18, 18, '<rect class="m-cam" x="4" y="4" width="10" height="10"/><path class="m-ink" d="M4,4 l10,10 M14,4 l-10,10"/>');
    case 'lot-reg': return box(24, 18, '<rect class="m-lot reg" x="1" y="2" width="22" height="14"/>');
    case 'lot-off': return box(24, 18, '<rect class="m-lot reg-off" x="1" y="2" width="22" height="14"/>');
    case 'fov': return box(24, 18, '<path class="m-fov" d="M2,9 L22,2 V16 Z"/>');
    case 'fov-off': return box(24, 18, '<path class="m-fov m-off" d="M2,9 L22,2 V16 Z"/>');
    case 'seq': return box(28, 18, '<path class="m-seq g0" d="M1,9 H27"/>');
    case 'seq-gap': return box(28, 18, '<path class="m-seq m-gap g0" d="M1,9 H27"/>');
    case 'gap': return box(24, 18, '<ellipse class="m-gapfill" cx="12" cy="9" rx="11" ry="7" fill="url(#hatch-gap)"/><ellipse class="m-gapring" cx="12" cy="9" rx="11" ry="7"/>');
    default: return '';
  }
}
