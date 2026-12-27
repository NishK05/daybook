// Procedural night-camera renderer.
// Every frame here is drawn in code from simple 3D geometry. Nothing is real footage,
// no real place is depicted, and figures are deliberately featureless silhouettes.
import { dayOffset, stamp } from './dates.js';

const DEG = Math.PI / 180, TAU = Math.PI * 2, NEAR = 0.12;
export const VW = 960, VH = 540;

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const hash = (a, b = 0) => { const h = Math.sin(a * 127.1 + b * 311.7 + 1.37) * 43758.5453; return h - Math.floor(h); };
const tone = v => 1 - Math.exp(-1.5 * Math.max(0, v));
function gray(v, a = 1) {
  const o = tone(v), r = (5 + o * 232) | 0, g = (7 + o * 240) | 0, b = (8 + o * 236) | 0;
  return a >= 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
}

/* ---------- camera + projection ---------- */
function camera(pos, yaw, pitch, fov) {
  const y = yaw * DEG, p = pitch * DEG;
  const fwd = [Math.sin(y) * Math.cos(p), Math.cos(y) * Math.cos(p), Math.sin(p)];
  const right = [Math.cos(y), -Math.sin(y), 0];
  const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
  return { pos, fwd, right, up, pitch: p, f: (VW / 2) / Math.tan(fov * DEG / 2) };
}
function tc(S, p) {
  const c = S.cam, dx = p[0] - c.pos[0], dy = p[1] - c.pos[1], dz = (p[2] || 0) - c.pos[2];
  return [dx * c.right[0] + dy * c.right[1] + dz * c.right[2], dx * c.up[0] + dy * c.up[1] + dz * c.up[2], dx * c.fwd[0] + dy * c.fwd[1] + dz * c.fwd[2]];
}
const pj = (S, c) => [VW / 2 + S.cam.f * c[0] / c[2], VH / 2 - S.cam.f * c[1] / c[2]];
function clipNear(cs) {
  const out = [];
  for (let i = 0; i < cs.length; i++) {
    const a = cs[i], b = cs[(i + 1) % cs.length], ain = a[2] > NEAR, bin = b[2] > NEAR;
    if (ain) out.push(a);
    if (ain !== bin) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); }
  }
  return out;
}
function lightAt(S, x, y, z = 0) {
  const c = S.cam, dx = x - c.pos[0], dy = y - c.pos[1], dz = z - c.pos[2];
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
  const cosA = (dx * c.fwd[0] + dy * c.fwd[1] + dz * c.fwd[2]) / d;
  let l = S.amb + S.ir * Math.pow(Math.max(0, cosA), S.irN) / (1 + (d / S.irR) * (d / S.irR));
  for (const L of S.lamps) { const ex = x - L[0], ey = y - L[1], ez = z - L[2]; l += L[3] / (1 + (ex * ex + ey * ey + ez * ez) / (L[4] * L[4])); }
  return l;
}
function poly(S, ctx, pts, fill, edge = true) {
  let cs = pts.map(p => tc(S, p)), any = false, all = true;
  for (const c of cs) { if (c[2] > NEAR) any = true; else all = false; }
  if (!any) return null;
  if (!all) { cs = clipNear(cs); if (cs.length < 3) return null; }
  const f = S.cam.f; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  const ps = cs.map(c => { const x = VW / 2 + f * c[0] / c[2], y = VH / 2 - f * c[1] / c[2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; return [x, y]; });
  if (x1 < 0 || x0 > VW || y1 < 0 || y0 > VH) return null;
  ctx.beginPath();
  for (let i = 0; i < ps.length; i++) i ? ctx.lineTo(ps[i][0], ps[i][1]) : ctx.moveTo(ps[i][0], ps[i][1]);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  if (edge) { ctx.strokeStyle = fill; ctx.lineWidth = 1; ctx.stroke(); }
  return [x0, y0, x1, y1];
}
function line3(S, ctx, a, b, wM, color, minPx = 1) {
  let ca = tc(S, a), cb = tc(S, b);
  if (ca[2] <= NEAR && cb[2] <= NEAR) return;
  if (ca[2] <= NEAR || cb[2] <= NEAR) { const [inn, out] = ca[2] > NEAR ? [ca, cb] : [cb, ca]; const t = (NEAR - inn[2]) / (out[2] - inn[2]); const m = [inn[0] + (out[0] - inn[0]) * t, inn[1] + (out[1] - inn[1]) * t, NEAR]; ca = inn; cb = m; }
  const pa = pj(S, ca), pb = pj(S, cb), z = (ca[2] + cb[2]) / 2;
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(minPx, wM * S.cam.f / z); ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.stroke();
}
function glow(S, ctx, p, rM, alpha, minPx = 2) {
  const c = tc(S, p); if (c[2] <= NEAR) return;
  const [sx, sy] = pj(S, c), r = Math.max(minPx, rM * S.cam.f / c[2]);
  if (sx < -r || sx > VW + r || sy < -r || sy > VH + r) return;
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
  g.addColorStop(0, `rgba(255,255,255,${alpha})`); g.addColorStop(.22, `rgba(255,255,255,${alpha * .5})`); g.addColorStop(.55, `rgba(255,255,255,${alpha * .12})`); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(sx - r, sy - r, 2 * r, 2 * r); ctx.restore();
}
function streak(S, ctx, p, wM, alpha) {
  const c = tc(S, p); if (c[2] <= NEAR) return;
  const [sx, sy] = pj(S, c), w = wM * S.cam.f / c[2], h = Math.max(1.5, w * .035);
  const g = ctx.createLinearGradient(sx - w, 0, sx + w, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, `rgba(255,255,255,${alpha})`); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(sx - w, sy - h, 2 * w, 2 * h); ctx.restore();
}

/* ---------- ground (tessellated so light pools and infrared falloff are real) ---------- */
function gCell(S, ctx, xa, ya, xb, yb, alb, tex, seed, depth) {
  const cx = (xa + xb) / 2, cy = (ya + yb) / 2, size = Math.max(xb - xa, yb - ya);
  const d = Math.hypot(cx - S.cam.pos[0], cy - S.cam.pos[1]);
  if (depth < 3 && size > 0.7 && size > d * .11) {
    gCell(S, ctx, xa, ya, cx, cy, alb, tex, seed, depth + 1); gCell(S, ctx, cx, ya, xb, cy, alb, tex, seed, depth + 1);
    gCell(S, ctx, xa, cy, cx, yb, alb, tex, seed, depth + 1); gCell(S, ctx, cx, cy, xb, yb, alb, tex, seed, depth + 1);
    return;
  }
  const L = lightAt(S, cx, cy, 0) * (1 + tex * (hash(cx * 3.1 + seed * 17.3, cy * 2.7 + seed * 3.1) - .5) * 2);
  poly(S, ctx, [[xa, ya, 0], [xb, ya, 0], [xb, yb, 0], [xa, yb, 0]], gray(alb * L));
}
function gRect(S, ctx, x0, y0, x1, y1, alb, cell = 2, tex = .05, seed = 0) {
  const nx = Math.max(1, Math.round((x1 - x0) / cell)), ny = Math.max(1, Math.round((y1 - y0) / cell));
  for (let j = ny - 1; j >= 0; j--) for (let i = 0; i < nx; i++)
    gCell(S, ctx, lerp(x0, x1, i / nx), lerp(y0, y1, j / ny), lerp(x0, x1, (i + 1) / nx), lerp(y0, y1, (j + 1) / ny), alb, Math.min(tex, .05), seed, 0);
}
function gStrip(S, ctx, pts, width, alb, step = 1.6, tex = .08, seed = 0) {
  let n = 0;
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k], len = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(len / step));
    const nx = -(b[1] - a[1]) / len * width / 2, ny = (b[0] - a[0]) / len * width / 2;
    for (let i = 0; i < m; i++) {
      const p = [lerp(a[0], b[0], i / m), lerp(a[1], b[1], i / m)], q = [lerp(a[0], b[0], (i + 1) / m), lerp(a[1], b[1], (i + 1) / m)];
      const L = lightAt(S, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0) * (1 + tex * (hash(n++ + seed * 9.1, seed) - .5) * 2);
      poly(S, ctx, [[p[0] + nx, p[1] + ny, 0], [q[0] + nx, q[1] + ny, 0], [q[0] - nx, q[1] - ny, 0], [p[0] - nx, p[1] - ny, 0]], gray(alb * L));
    }
  }
}
function gDisc(S, ctx, cx, cy, r, alb, tex = .08, seed = 0) {
  const nr = Math.max(2, Math.ceil(r / 1.8)), ns = 40;
  for (let i = 0; i < nr; i++) for (let j = 0; j < ns; j++) {
    const r0 = r * i / nr, r1 = r * (i + 1) / nr, a0 = j / ns * TAU, a1 = (j + 1) / ns * TAU, rm = (r0 + r1) / 2, am = (a0 + a1) / 2;
    const L = lightAt(S, cx + rm * Math.cos(am), cy + rm * Math.sin(am), 0) * (1 + tex * (hash(i + seed * 5.7, j) - .5) * 2);
    poly(S, ctx, [[cx + r0 * Math.cos(a0), cy + r0 * Math.sin(a0), 0], [cx + r1 * Math.cos(a0), cy + r1 * Math.sin(a0), 0], [cx + r1 * Math.cos(a1), cy + r1 * Math.sin(a1), 0], [cx + r0 * Math.cos(a1), cy + r0 * Math.sin(a1), 0]], gray(alb * L));
  }
}

/* ---------- solids ---------- */
function drawFaces(S, ctx, faces) {
  const c = S.cam.pos;
  for (const f of faces) {
    let x = 0, y = 0, z = 0; for (const p of f.p) { x += p[0]; y += p[1]; z += p[2]; }
    const n = f.p.length; f.c = [x / n, y / n, z / n]; f.d = (f.c[0] - c[0]) ** 2 + (f.c[1] - c[1]) ** 2 + (f.c[2] - c[2]) ** 2;
  }
  faces.sort((a, b) => b.d - a.d);
  for (const f of faces) poly(S, ctx, f.p, f.e != null ? gray(f.e) : gray(f.a * lightAt(S, f.c[0], f.c[1], f.c[2])));
}
function boxFaces(cx, cy, z0, w, d, h, rot, a, aTop = a) {
  const c = Math.cos(rot), s = Math.sin(rot), hw = w / 2, hd = d / 2, z1 = z0 + h, F = [];
  const q = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([u, v]) => [cx + u * c - v * s, cy + u * s + v * c]);
  for (let i = 0; i < 4; i++) { const A = q[i], B = q[(i + 1) % 4]; F.push({ p: [[A[0], A[1], z0], [B[0], B[1], z0], [B[0], B[1], z1], [A[0], A[1], z1]], a: a * (i % 2 ? .78 : 1) }); }
  F.push({ p: q.map(p => [p[0], p[1], z1]), a: aTop });
  return F;
}
const box = (cx, cy, z0, w, d, h, rot, a, aTop, ax = cx, ay = cy) => ({ x: ax, y: ay, draw(S, ctx) { drawFaces(S, ctx, boxFaces(cx, cy, z0, w, d, h, rot, a, aTop)); } });

function house(S, o) {
  const { x, y, w, d } = o, h = o.h ?? 3.1, rf = o.roof ?? 1.8, a = o.a ?? .28, ar = o.ar ?? .15, ov = .45, front = o.front || '-y';
  const wp = {
    '-y': (u, z) => [x + u, y - d / 2 - .04, z], '+y': (u, z) => [x - u, y + d / 2 + .04, z],
    '-x': (u, z) => [x - w / 2 - .04, y - u, z], '+x': (u, z) => [x + w / 2 + .04, y + u, z],
  }[front];
  const out = { '-y': [0, -1], '+y': [0, 1], '-x': [-1, 0], '+x': [1, 0] }[front];
  if (o.light != null) { const p = wp(o.light, 2.25); S.lamps.push([p[0] + out[0] * .35, p[1] + out[1] * .35, 2.25, .6, 2.8]); }
  return {
    x, y, draw(S, ctx) {
      const F = boxFaces(x, y, 0, w, d, h, 0, a, a * .5);
      const x0 = x - w / 2 - ov, x1 = x + w / 2 + ov, y0 = y - d / 2 - ov, y1 = y + d / 2 + ov, zr = h + rf;
      if ((o.ridge || 'x') === 'x') F.push({ p: [[x0, y0, h], [x1, y0, h], [x1, y, zr], [x0, y, zr]], a: ar }, { p: [[x0, y1, h], [x1, y1, h], [x1, y, zr], [x0, y, zr]], a: ar }, { p: [[x0 + ov, y0 + ov, h], [x0 + ov, y1 - ov, h], [x0 + ov, y, zr]], a: a * .9 }, { p: [[x1 - ov, y0 + ov, h], [x1 - ov, y1 - ov, h], [x1 - ov, y, zr]], a: a * .9 });
      else F.push({ p: [[x0, y0, h], [x0, y1, h], [x, y1, zr], [x, y0, zr]], a: ar }, { p: [[x1, y0, h], [x1, y1, h], [x, y1, zr], [x, y0, zr]], a: ar }, { p: [[x0 + ov, y0 + ov, h], [x1 - ov, y0 + ov, h], [x, y0 + ov, zr]], a: a * .9 }, { p: [[x0 + ov, y1 - ov, h], [x1 - ov, y1 - ov, h], [x, y1 - ov, zr]], a: a * .9 });
      drawFaces(S, ctx, F);
      const c = S.cam.pos, vis = front === '-y' ? c[1] < y - d / 2 : front === '+y' ? c[1] > y + d / 2 : front === '-x' ? c[0] < x - w / 2 : c[0] > x + w / 2;
      if (!vis) return;
      const Lw = (u, z) => { const p = wp(u, z); return lightAt(S, p[0] + out[0] * .2, p[1] + out[1] * .2, p[2]); };
      const q = (u0, u1, z0, z1, col) => poly(S, ctx, [wp(u0, z0), wp(u1, z0), wp(u1, z1), wp(u0, z1)], col);
      if (o.garage) { const [g0, g1] = o.garage, gm = (g0 + g1) / 2; q(g0, g1, 0, 2.25, gray(a * 1.5 * Lw(gm, 1.1))); for (const z of [.56, 1.12, 1.68]) line3(S, ctx, wp(g0, z), wp(g1, z), .035, gray(a * .85 * Lw(gm, z))); }
      if (o.door != null) q(o.door - .5, o.door + .5, 0, 2.1, gray(.09 * Lw(o.door, 1)));
      for (const [u0, u1, z0, z1, lit] of o.wins || []) { q(u0, u1, z0, z1, lit ? gray(.36) : gray(.03 + .03 * Lw(u0, z0))); if (lit) glow(S, ctx, wp((u0 + u1) / 2, (z0 + z1) / 2), 1.4, .14); }
      if (o.light != null) glow(S, ctx, wp(o.light, 2.25), .6, .9);
    },
  };
}
function rowHouses(S, list, xs, ys, front, seed) {
  const n = Math.max(xs.length, ys.length);
  for (let i = 0; i < n; i++) {
    const x = xs[i % xs.length], y = ys[i % ys.length], fw = 12 + 3 * hash(seed, i), gl = hash(seed + 1, i) > .5, along = front[1] === 'y';
    list.push(house(S, {
      x, y, w: along ? fw : 10, d: along ? 10 : fw, h: 3 + .4 * hash(seed + 2, i), roof: 1.5 + .8 * hash(seed + 3, i), ridge: hash(seed + 4, i) > .55 ? 'y' : 'x',
      a: .2 + .14 * hash(seed + 5, i), front, garage: gl ? [-fw / 2 + .8, -fw / 2 + 6] : [fw / 2 - 6, fw / 2 - .8], door: gl ? fw / 2 - 3.6 : -fw / 2 + 3.6,
      wins: [[gl ? fw / 2 - 2.6 : -fw / 2 + .9, gl ? fw / 2 - .9 : -fw / 2 + 2.6, 1, 2.2, hash(seed + 6, i) > .8 ? 1 : 0]],
      light: hash(seed + 7, i) > .42 ? (gl ? fw / 2 - 4.5 : -fw / 2 + 4.5) : null,
    }));
  }
}
function blob(ctx, sx, sy, r, v) {
  if (r < 3) { ctx.fillStyle = gray(v); ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill(); return; }
  const g = ctx.createRadialGradient(sx - r * .3, sy - r * .4, r * .1, sx, sy, r);
  g.addColorStop(0, gray(v * 1.35)); g.addColorStop(.7, gray(v * .85)); g.addColorStop(1, gray(v * .6));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
}
function tree(x, y, h = 7, r = 2.5, seed = 1, a = .2) {
  return {
    x, y, draw(S, ctx) {
      line3(S, ctx, [x, y, 0], [x, y, h * .55], .3, gray(.1 * lightAt(S, x, y, 1)));
      const c0 = tc(S, [x, y, h * .7]); if (c0[2] <= .6) return;
      const k = S.cam.f / c0[2], L0 = lightAt(S, x, y, h * .6);
      for (let i = 0; i < 10; i++) {
        const ox = (hash(seed, i) - .5) * r * 1.7, oz = (hash(seed + 9, i) - .5) * r * 1.2, rr = r * (.4 + .36 * hash(seed + 3, i));
        const [sx, sy] = pj(S, [c0[0] + ox, c0[1] + oz, c0[2]]);
        blob(ctx, sx, sy, rr * k, a * L0 * (.7 + .6 * hash(seed + 5, i)));
      }
    },
  };
}
function bush(x, y, r = .5, seed = 1, a = .3) {
  return {
    x, y, draw(S, ctx) {
      const c0 = tc(S, [x, y, r * .9]); if (c0[2] <= .4) return;
      const k = S.cam.f / c0[2], L0 = lightAt(S, x, y, r);
      for (let i = 0; i < 9; i++) { const [sx, sy] = pj(S, [c0[0] + (hash(seed, i) - .5) * r * 1.5, c0[1] + (hash(seed + 4, i) - .5) * r * 1.1, c0[2]]); blob(ctx, sx, sy, r * (.32 + .22 * hash(seed + 2, i)) * k, a * L0 * (.75 + .5 * hash(seed + 5, i))); }
    },
  };
}
function hedge(x0, y0, x1, y1, h = 1, seed = 1, a = .26) {
  const len = Math.hypot(x1 - x0, y1 - y0), rot = Math.atan2(y1 - y0, x1 - x0), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return { x: cx, y: cy, draw(S, ctx) { drawFaces(S, ctx, boxFaces(cx, cy, 0, len, h * .75, h, rot, a, a * 1.3)); } };
}
function lampPost(S, x, y, h, i, r, ax = 0, ay = 0) {
  S.lamps.push([x + ax, y + ay, h - .2, i, r]);
  return {
    x, y, draw(S, ctx) {
      const c = gray(.2 * lightAt(S, x, y, h * .5) + .02);
      line3(S, ctx, [x, y, 0], [x, y, h], .14, c); line3(S, ctx, [x, y, h], [x + ax, y + ay, h], .1, c);
      glow(S, ctx, [x + ax, y + ay, h - .12], .95, .95, 3);
    },
  };
}
function fence(x0, y0, x1, y1, h, sp, a, ax, ay) {
  return {
    x: ax, y: ay, draw(S, ctx) {
      const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / sp));
      for (const z of [h * .86, h * .42]) for (let i = 0; i < n; i++) { const xa = lerp(x0, x1, i / n), ya = lerp(y0, y1, i / n), xb = lerp(x0, x1, (i + 1) / n), yb = lerp(y0, y1, (i + 1) / n); line3(S, ctx, [xa, ya, z], [xb, yb, z], .08, gray(a * lightAt(S, (xa + xb) / 2, (ya + yb) / 2, z))); }
      for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n); line3(S, ctx, [x, y, 0], [x, y, h], .13, gray(a * 1.1 * lightAt(S, x, y, h / 2))); }
    },
  };
}

/* ---------- vehicles ---------- */
const SEDAN = { body: [[-2.28, .3], [2.24, .3], [2.3, .56], [2.2, .76], [1.02, .9], [-1.5, .94], [-2.2, .9], [-2.3, .6]], cab: [[1, .9], [.3, 1.4], [-1, 1.42], [-1.74, .93]], hw: .9, top: 1.45 };
const SUV = { body: [[-2.3, .34], [2.24, .34], [2.32, .7], [2.2, .95], [1.1, 1.06], [-2.24, 1.08], [-2.32, .7]], cab: [[1.08, 1.05], [.56, 1.68], [-1.98, 1.7], [-2.22, 1.07]], hw: .94, top: 1.72 };
function car(o) {
  const G = o.suv ? SUV : SEDAN, ch = Math.cos(o.h), sh = Math.sin(o.h), alb = o.alb ?? .11, hw = G.hw;
  const Wp = (u, v, z) => [o.x + u * ch - v * sh, o.y + u * sh + v * ch, z];
  return {
    x: o.x, y: o.y, detect: o.detect ? 'vehicle' : null, bbox: null,
    pre(S, ctx) {
      poly(S, ctx, [Wp(-2.4, -1.02, .01), Wp(2.4, -1.02, .01), Wp(2.4, 1.02, .01), Wp(-2.4, 1.02, .01)], 'rgba(0,0,0,.55)', false);
      if (!o.lights) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const fan = (pts, al) => poly(S, ctx, pts.map(([u, v]) => Wp(u, v, .02)), `rgba(235,242,238,${al})`, false);
      const lobe = (len, wid) => { const p = []; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, w = .5 - .5 * Math.cos(a); p.push([2.4 + len * w, wid * Math.sin(a) * (.35 + .65 * w)]); } return p; };
      for (let i = 0; i < 6; i++) fan(lobe(21 - i * 3.2, 3.6 - i * .5), .028 + i * .004);
      ctx.restore();
    },
    draw(S, ctx) {
      const cp = S.cam.pos, side = ((cp[0] - o.x) * -sh + (cp[1] - o.y) * ch) >= 0 ? 1 : -1, Lc = lightAt(S, o.x, o.y, .6);
      const wheel = (u, s) => {
        const ring = r => { const p = []; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; p.push(Wp(u + r * Math.cos(a), s * (hw + .03), .34 + r * Math.sin(a))); } return p; };
        poly(S, ctx, ring(.34), gray(.012)); poly(S, ctx, ring(.18), gray(.3 * Lc));
      };
      wheel(1.42, -side); wheel(-1.42, -side);
      const B = G.body, n = B.length, F = [{ p: B.map(([u, z]) => Wp(u, hw, z)), a: alb }, { p: B.map(([u, z]) => Wp(u, -hw, z)), a: alb }];
      for (let i = 1; i < n; i++) { const A = B[i], Bn = B[(i + 1) % n], flat = Math.abs(Bn[0] - A[0]) > Math.abs(Bn[1] - A[1]) * 1.5; F.push({ p: [Wp(A[0], hw, A[1]), Wp(Bn[0], hw, Bn[1]), Wp(Bn[0], -hw, Bn[1]), Wp(A[0], -hw, A[1])], a: alb * (flat ? 2 : 1.15) }); }
      drawFaces(S, ctx, F);
      const C = G.cab, cv = z => (z < 1.15 ? hw - .05 : hw - .2), FC = [{ p: C.map(([u, z]) => Wp(u, cv(z), z)), a: .06 }, { p: C.map(([u, z]) => Wp(u, -cv(z), z)), a: .06 }];
      for (let i = 0; i < 3; i++) { const A = C[i], Bn = C[i + 1]; FC.push({ p: [Wp(A[0], cv(A[1]), A[1]), Wp(Bn[0], cv(Bn[1]), Bn[1]), Wp(Bn[0], -cv(Bn[1]), Bn[1]), Wp(A[0], -cv(A[1]), A[1])], a: i === 1 ? alb * 2 : .075 }); }
      drawFaces(S, ctx, FC);
      wheel(1.42, side); wheel(-1.42, side);
      if (o.lights) for (const s of [1, -1]) {
        const P = Wp(2.28, s * .6, .64); let dx = cp[0] - P[0], dy = cp[1] - P[1], dz = cp[2] - P[2], d = Math.hypot(dx, dy, dz);
        const ff = (dx * ch + dy * sh) / d;
        if (ff > -.25) { const k = Math.max(0, ff); glow(S, ctx, P, .22 + 2.8 * k * k * k, .95); if (k > .5) streak(S, ctx, P, 4 * k, .3 * k); }
        const Q = Wp(-2.3, s * .62, .8); dx = cp[0] - Q[0]; dy = cp[1] - Q[1]; dz = cp[2] - Q[2]; d = Math.hypot(dx, dy, dz);
        if (-(dx * ch + dy * sh) / d > -.15) glow(S, ctx, Q, o.brake ? .5 : .24, o.brake ? .85 : .5);
      }
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, ok = true;
      for (const u of [-2.3, 2.3]) for (const v of [-hw, hw]) for (const z of [0, G.top]) { const c = tc(S, Wp(u, v, z)); if (c[2] <= NEAR) { ok = false; continue; } const p = pj(S, c); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      this.bbox = ok || x1 > x0 ? [x0, y0, x1, y1] : null;
    },
  };
}

/* ---------- people: abstract pictogram silhouettes, no features ---------- */
function person(o) {
  return {
    x: o.x, y: o.y, detect: o.detect ? 'person' : null, bbox: null,
    draw(S, ctx) {
      const c = tc(S, [o.x, o.y, 0]); this.bbox = null; if (c[2] < .6) return;
      const [sx, sy] = pj(S, c), k = S.cam.f / c[2], R = S.cam.right, L = lightAt(S, o.x, o.y, 1), a = o.alb ?? .5;
      const sd = o.dx * R[0] + o.dy * R[1], lat = Math.min(1, Math.abs(sd)), sg = sd >= 0 ? 1 : -1, fr = 1 - lat;
      const mv = o.moving ?? 1, ph = o.phase || 0, bend = o.bend || 0, reach = o.reach || 0;
      const rs = o.reachW ? ((o.reachW[0] * R[0] + o.reachW[1] * R[1]) >= 0 ? 1 : -1) : sg;
      ctx.save(); ctx.translate(sx, sy); ctx.scale(k, -k); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.beginPath(); ctx.ellipse(0, 0, .36, .1, 0, 0, TAU); ctx.fill();
      const hipY = .9 - .26 * bend, sw = Math.sin(ph), st = .3 * lat * mv;
      ctx.strokeStyle = gray(a * .58 * L); ctx.lineWidth = .15;
      for (const s of [1, -1]) {
        const fx = s * sg * st * sw + s * fr * .09, fy = .08 * mv * Math.max(0, s * Math.cos(ph)), hx = s * fr * .07;
        const kx = (hx + fx) / 2 + sg * Math.max(lat, .3) * .06 * (mv * .6 + bend * 2), ky = (hipY + fy) / 2 + .03;
        ctx.beginPath(); ctx.moveTo(hx, hipY); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy + .05); ctx.stroke();
      }
      const th = bend * 1.05, lean = sg * Math.max(lat, .4), shx = Math.sin(th) * .56 * lean, shy = hipY + .56 * Math.cos(th);
      ctx.strokeStyle = gray(a * L); ctx.lineWidth = .3 + .07 * fr;
      ctx.beginPath(); ctx.moveTo(0, hipY + .06); ctx.lineTo(shx, shy - .06); ctx.stroke();
      ctx.lineWidth = .1; ctx.strokeStyle = gray(a * .9 * L);
      for (const s of [1, -1]) {
        const ax = shx + s * fr * .2, ay = shy - .04;
        let hx = ax - s * sg * .22 * lat * mv * sw + s * fr * .04, hy = ay - .56;
        if (bend > .02 && !o.carry) { hx = lerp(hx, shx + lean * .26, bend); hy = lerp(hy, Math.max(.14, ay - .62), bend); }
        if (o.carry) { hx = shx + lean * .26 + s * fr * .12; hy = shy - .36; }
        if (reach > 0 && s === 1) { hx = lerp(hx, ax + rs * .6, reach); hy = lerp(hy, ay - .3, reach); }
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo((ax + hx) / 2, (ay + hy) / 2 - (o.carry ? .08 : 0)); ctx.lineTo(hx, hy); ctx.stroke();
      }
      if (o.carry) { ctx.fillStyle = gray(.78 * L); ctx.fillRect(shx + lean * .3 - .22, shy - .54, .44, .3); }
      ctx.fillStyle = gray(a * .86 * L); ctx.beginPath(); ctx.arc(shx + Math.sin(th) * .2 * lean, shy + .2 * Math.cos(th), .118, 0, TAU); ctx.fill();
      ctx.restore();
      const ext = .48 + reach * .3;
      this.bbox = [sx - ext * k, sy - (1.86 - .55 * bend) * k, sx + ext * k, sy + .05 * k];
    },
  };
}

/* ---------- motion helpers ---------- */
function route(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = cum[cum.length - 1];
  return {
    len, at(s) {
      s = clamp(s, 0, len); let i = 1; while (i < pts.length - 1 && cum[i] < s) i++;
      const a = pts[i - 1], b = pts[i], u = (s - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
      return { x: lerp(a[0], b[0], u), y: lerp(a[1], b[1], u), h: Math.atan2(b[1] - a[1], b[0] - a[0]) };
    },
  };
}
function arcPts(cx, cy, r, a0, a1, n = 14) { const p = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n) * DEG; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return p; }
function timing(keys) {
  const lin = t => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [t0, s0] = keys[i - 1], [t1, s1] = keys[i]; return s0 + (s1 - s0) * (t - t0) / (t1 - t0); }
    return keys[keys.length - 1][1];
  };
  return t => (lin(t - .45) + lin(t - .15) + lin(t + .15) + lin(t + .45)) / 4;
}
const win = (t, a, b, r = .5) => ease((t - a) / r) * ease((b - t) / r);
function drive(rt, sFn, t, o = {}) {
  const s = sFn(t), p = rt.at(s), a = rt.at(s - 1.3), b = rt.at(s + 1.3), v = (sFn(t + .15) - sFn(t - .15)) / .3;
  const h = Math.hypot(b.x - a.x, b.y - a.y) > .2 ? Math.atan2(b.y - a.y, b.x - a.x) : p.h;
  return car({ x: p.x, y: p.y, h, lights: true, brake: v < .7, detect: true, ...o });
}
function walk(rt, sFn, t, o = {}) {
  const s = sFn(t), p = rt.at(s), v = (sFn(t + .15) - sFn(t - .15)) / .3;
  return person({ x: p.x, y: p.y, dx: Math.cos(p.h), dy: Math.sin(p.h), phase: s / 1.5 * TAU, moving: clamp(v / .9), detect: true, ...o });
}

/* ---------- worlds ---------- */
function gateWorld(S) {
  const { back: B, mid: M } = S;
  S.lamps.push([-4.6, 13.5, 2.8, 1, 5.5], [4.6, 13.5, 2.8, 1, 5.5]);
  B.push(lampPost(S, 7.4, 46, 6.2, 1.2, 10, -1.3, 0), lampPost(S, -7.2, 78, 6.2, 1, 10, 1.3, 0), hedge(-32, 15.8, -6, 15.8, 2, 11), hedge(6, 15.8, 32, 15.8, 2, 12));
  M.push(lampPost(S, 6.6, 1.5, 5.6, 1.1, 8, -1.1, 0));
  M.push(box(-17.6, 14, 0, 25.4, .55, 1.25, 0, .34, .5, -5.2, 14), box(17.6, 14, 0, 25.4, .55, 1.25, 0, .34, .5, 5.2, 14));
  M.push(box(-4.6, 14, 0, .95, .95, 2.35, 0, .46, .6), box(4.6, 14, 0, .95, .95, 2.35, 0, .46, .6), box(0, 14, 0, .55, .55, 1.2, 0, .42, .55), box(.05, 19.4, 0, .24, .24, 1.15, 0, .4, .75));
  M.push({ x: -4.6, y: 13.6, draw(S, ctx) { glow(S, ctx, [-4.6, 14, 2.62], .6, .9); } }, { x: 4.6, y: 13.6, draw(S, ctx) { glow(S, ctx, [4.6, 14, 2.62], .6, .9); } });
  [[-9.5, 25, 8, 2.8], [-14, 41, 9, 3.2], [-10, 62, 8, 3], [-13, 90, 9, 3.2], [9.5, 31, 8, 3], [13.5, 57, 9, 3.2], [10, 84, 8, 3], [-12, 4, 7, 2.6], [14, 8, 7.5, 2.8], [-17, -8, 7, 2.6], [-22, 30, 9, 3.4], [24, 36, 9, 3.4]]
    .forEach(([x, y, h, r], i) => B.push(tree(x, y, h, r, 20 + i)));
  return ctx => {
    gRect(S, ctx, -80, -40, 80, 14, .27, 3, .12, 1);
    gRect(S, ctx, -80, 14, 80, 210, .2, 5, .16, 2);
    gRect(S, ctx, -3.8, -40, 3.8, 230, .12, 2.5, .1, 3);
    gRect(S, ctx, -5.7, -40, -4.1, 13.4, .52, 1.5, .05, 4);
    gRect(S, ctx, -.4, 8.5, .4, 25, .46, 1.3, .05, 5);
    gRect(S, ctx, -4, -40, -3.8, 230, .44, 4, 0, 6); gRect(S, ctx, 3.8, -40, 4, 230, .44, 4, 0, 7);
    gRect(S, ctx, -3.6, 16.3, -.5, 16.7, .7, .8, 0, 8);
  };
}
function gateArm(px, dir, ang) {
  return {
    x: px + dir * 1.7, y: 14, draw(S, ctx) {
      for (let i = 0; i < 7; i++) {
        const u0 = i / 7 * 3.4, u1 = (i + 1) / 7 * 3.4, A = [px + dir * u0 * Math.cos(ang), 14, 1.05 + u0 * Math.sin(ang)], Bp = [px + dir * u1 * Math.cos(ang), 14, 1.05 + u1 * Math.sin(ang)];
        line3(S, ctx, A, Bp, .12, gray((i % 2 ? .22 : .85) * lightAt(S, A[0], 14, A[2])), 1.5);
      }
    },
  };
}

function larkEntWorld(S) {
  const { back: B, mid: M } = S;
  M.push(lampPost(S, 6.3, 15.8, 6, 1.5, 9, -1.4, -.7));
  B.push(lampPost(S, -6, 62, 6, 1.1, 10, 1.3, 0), lampPost(S, 6, 108, 6, 1, 10, -1.3, 0));
  B.push(house(S, { x: -15.5, y: 27, w: 11, d: 14, front: '+x', ridge: 'y', a: .3, garage: [-6, -1], door: 2.5, wins: [[4, 6, 1, 2.2, 0]], light: 3.5 }),
    house(S, { x: 15.5, y: 28, w: 11, d: 14, front: '-x', ridge: 'y', a: .24, roof: 2.2, garage: [1, 6], door: -2.5, wins: [[-6, -4, 1, 2.2, 0]], light: null }));
  rowHouses(S, B, [-15.5], [50, 73, 96, 119], '+x', 41); rowHouses(S, B, [15.5], [51, 74, 97, 120], '-x', 47);
  [[-8.6, 19.5, 6, 2.2], [9, 40, 7, 2.6], [-8.3, 41, 6.5, 2.4], [8.6, 64, 7, 2.6], [-25, 17, 8, 3], [27, 18, 8.5, 3.1], [-9, 86, 7, 2.6], [9, 110, 7, 2.6], [-38, 22, 9, 3.3], [40, 24, 9, 3.3]]
    .forEach(([x, y, h, r], i) => B.push(tree(x, y, h, r, 60 + i)));
  M.push(car({ x: 3.05, y: 46, h: 90 * DEG, alb: .4, suv: true }));
  M.push({ x: -5, y: 15.9, draw(S, ctx) { const L = lightAt(S, -5, 15.9, 2); line3(S, ctx, [-5, 15.9, 0], [-5, 15.9, 2.1], .07, gray(.3 * L)); const p = []; for (let k = 0; k < 8; k++) { const a = (k + .5) / 8 * TAU; p.push([-5 + .36 * Math.cos(a), 15.86, 2.25 + .36 * Math.sin(a)]); } poly(S, ctx, p, gray(.26 * L)); } });
  return ctx => {
    gRect(S, ctx, -90, -10, 90, 170, .27, 4, .12, 1);
    gRect(S, ctx, -90, 4.2, 90, 5.7, .52, 1.6, .05, 2);
    gRect(S, ctx, -90, 14.3, -5.6, 15.7, .52, 1.6, .05, 3); gRect(S, ctx, 5.6, 14.3, 90, 15.7, .52, 1.6, .05, 4);
    gRect(S, ctx, -5.6, 14.3, -4.3, 150, .52, 2, .05, 5); gRect(S, ctx, 4.3, 14.3, 5.6, 150, .52, 2, .05, 6);
    gRect(S, ctx, -10, 21, -5.6, 26, .5, 1.5, .05, 9); gRect(S, ctx, 5.6, 22, 10, 27, .5, 1.5, .05, 11);
    gRect(S, ctx, -90, 6, 90, 14, .12, 2, .1, 7);
    gRect(S, ctx, -4, 14, 4, 150, .12, 2.5, .1, 8);
    gRect(S, ctx, -3.8, 15.2, -.2, 15.6, .68, .9, 0, 10);
  };
}

function loopNorthWorld(S) {
  const { back: B, mid: M } = S;
  const cl = [[0, -30], [0, 58], [-2, 70], [-7, 82], [-15, 92], [-27, 100], [-70, 110]];
  rowHouses(S, B, [-17], [8, 27, 46], '+x', 71); rowHouses(S, B, [17], [3, 21], '-x', 77); rowHouses(S, B, [17.5], [56, 75], '-x', 79);
  rowHouses(S, B, [-46, -28, -9, 10], [122], '-y', 83);
  M.push(lampPost(S, -5.8, 31, 6, 1.35, 9, 1.3, 0)); B.push(lampPost(S, 5.8, 67, 6, 1.1, 9, -1.3, 0));
  M.push(car({ x: 3.05, y: 15, h: 90 * DEG, alb: .42 }), car({ x: -3.05, y: 50, h: -90 * DEG, alb: .3, suv: true }));
  [[-11, 22, 6.5, 2.4], [9.5, 12, 7, 2.6], [-10.5, 40, 7, 2.6], [9, 48, 6, 2.2], [9.5, 64, 7, 2.6], [-12, 62, 7.5, 2.8], [-26, 80, 8, 3], [28, 40, 8, 3]]
    .forEach(([x, y, h, r], i) => B.push(tree(x, y, h, r, 90 + i)));
  return ctx => {
    gRect(S, ctx, -100, -30, 90, 180, .27, 4, .12, 1);
    gRect(S, ctx, -5.7, -30, -4.3, 58, .52, 2, .05, 2); gRect(S, ctx, 4.3, -30, 5.7, 33, .52, 2, .05, 3); gRect(S, ctx, 4.3, 43, 5.7, 58, .52, 2, .05, 4);
    for (const y of [8, 27, 46]) gRect(S, ctx, -12, y - 6.2, -5.7, y - 1.4, .5, 1.6, .05, 5 + y);
    gRect(S, ctx, 4, 34, 80, 42, .12, 2.5, .1, 6);
    gStrip(S, ctx, cl, 8.4, .44, 2, 0, 7); gStrip(S, ctx, cl, 8, .12, 2, .1, 8);
  };
}

function loopSouthWorld(S) {
  const { back: B, mid: M } = S;
  rowHouses(S, B, [-16, 3, 22, 41, 60, 79], [27.5], '-y', 101);
  M.push(lampPost(S, 19, 14.9, 6, 1.4, 9, 0, -1.4)); B.push(lampPost(S, 54, 4.6, 6, 1.1, 9, 0, 1.4), lampPost(S, 84, 14.9, 6, 1, 9, 0, -1.4));
  M.push(car({ x: 15.5, y: 6.5, h: 0, alb: .4 }), car({ x: 33, y: 12.5, h: Math.PI, alb: .26, suv: true }));
  M.push(hedge(4, 1.2, 30, 1.2, 1.1, 5), tree(12, -1.5, 6.5, 2.4, 121));
  [[10, 19.5, 6.5, 2.4], [30, 20, 7, 2.6], [50, 19.5, 6.5, 2.4], [-6, 20, 7, 2.6], [70, 20, 7, 2.6], [40, -3, 7.5, 2.8], [66, -2, 7, 2.6]].forEach(([x, y, h, r], i) => B.push(tree(x, y, h, r, 110 + i)));
  return ctx => {
    gRect(S, ctx, -40, -14, 140, 80, .27, 4, .12, 1);
    gRect(S, ctx, -40, 2.4, 140, 4, .52, 1.6, .05, 2); gRect(S, ctx, -40, 14.1, 140, 15.7, .52, 1.6, .05, 3);
    for (const x of [3, 22, 41, 60]) gRect(S, ctx, x - 5.4, 15.7, x - .6, 22.4, .5, 1.6, .05, 4 + x);
    gRect(S, ctx, -40, 5.3, 140, 13.7, .44, 4, 0, 5); gRect(S, ctx, -40, 5.5, 140, 13.5, .12, 2, .1, 6);
  };
}

function sorrelWorld(S) {
  const { back: B, mid: M } = S;
  M.push(car({ x: .5, y: 6.2, h: -90 * DEG, alb: .24 }), car({ x: 10.6, y: 6.6, h: 90 * DEG, alb: .5, suv: true }), hedge(5.6, 1.4, 5.6, 10.6, .95, 7));
  M.push(house(S, { x: 0, y: -4.4, w: 9.6, d: 10, front: '+y', a: .34, garage: [-3, 3] }), house(S, { x: 10.8, y: -4.4, w: 9.6, d: 10, front: '+y', a: .3, garage: [-2.8, 2.8] }));
  rowHouses(S, B, [-31, -13, 5, 23, 41], [38], '-y', 131);
  B.push(lampPost(S, 17, 22.8, 6, 1.35, 9, 0, -1.4), lampPost(S, -22, 22.8, 6, 1.1, 9, 0, -1.4));
  [[-6.5, 9, 4.5, 1.8], [-4, 27.5, 6.5, 2.4], [14, 28, 7, 2.6], [32, 27.5, 6.5, 2.4], [-22, 28.5, 7, 2.6], [19.5, 8.5, 5, 2]].forEach(([x, y, h, r], i) => (i === 0 || i === 5 ? M : B).push(tree(x, y, h, r, 140 + i)));
  return ctx => {
    gRect(S, ctx, -80, -6, 80, 100, .27, 3.5, .12, 1);
    gRect(S, ctx, -2.9, .6, 3.3, 11.6, .6, 1.1, .05, 2); gRect(S, ctx, 8, .6, 13.7, 11.6, .58, 1.1, .05, 3);
    gRect(S, ctx, -80, 11.6, 80, 13.1, .52, 1.5, .05, 4);
    gRect(S, ctx, -80, 13.6, 80, 22, .44, 4, 0, 5); gRect(S, ctx, -80, 13.8, 80, 21.8, .12, 2, .1, 6);
    gRect(S, ctx, -80, 22.5, 80, 23.9, .5, 2, .05, 7);
    for (const x of [-13, 5, 23]) gRect(S, ctx, x - 5.6, 23.9, x - .8, 33, .48, 1.8, .05, 8 + x);
  };
}

const PATH_CL = [[0, -18], [0, 6], [.1, 13], [.9, 19], [2.6, 25], [5.6, 32], [10, 40], [17, 50]];
function pathGateWorld(S) {
  const { back: B, mid: M } = S;
  S.lamps.push([1.7, 3.4, 1, .85, 3.6]);
  M.push({ x: 1.7, y: 3.4, draw(S, ctx) { line3(S, ctx, [1.7, 3.4, 0], [1.7, 3.4, .9], .16, gray(.3 * lightAt(S, 1.7, 3.2, .4))); glow(S, ctx, [1.7, 3.4, .95], .5, .9); } });
  M.push(fence(-.72, 6, -34, 6, 1.35, 2.4, .46, -.8, 6), fence(.72, 6, 34, 6, 1.35, 2.4, .46, .8, 6));
  M.push(box(-.72, 6, 0, .16, .16, 1.7, 0, .5, .6), box(.72, 6, 0, .16, .16, 1.7, 0, .5, .6), box(-2.5, 4.3, 0, .5, .5, .95, 0, .3, .42));
  M.push({ x: 2.3, y: 8.6, draw(S, ctx) { const L = lightAt(S, 2.3, 8.6, 1); line3(S, ctx, [2.3, 8.6, 0], [2.3, 8.6, 1.25], .1, gray(.4 * L)); poly(S, ctx, [[1.95, 8.58, .85], [2.65, 8.58, .85], [2.65, 8.58, 1.2], [1.95, 8.58, 1.2]], gray(.55 * L)); } });
  [[-7, 12, 6, 2.8], [9, 17, 5.5, 2.6], [-13, 26, 7, 3.2], [16, 36, 7, 3.2], [-5, 40, 6, 3], [-20, 9.5, 6, 2.6], [28, 22, 7, 3], [-28, 44, 8, 3.6], [6, 62, 7, 3.4], [-9, -3, 5.5, 2.2]]
    .forEach(([x, y, h, r], i) => (y < 6 ? M : B).push(tree(x, y, h, r, 160 + i, .3)));
  B.push(hedge(-30, 9, -16, 9.6, 1.3, 31), hedge(11, 9.2, 22, 8.8, 1.2, 33));
  return ctx => {
    gRect(S, ctx, -60, -20, 60, 6, .28, 3, .14, 1);
    gRect(S, ctx, -70, 6, 70, 120, .2, 4, .2, 2);
    gStrip(S, ctx, PATH_CL, 2.3, .56, 1.3, .1, 3);
  };
}
function gateLeaf(ang) {
  const hx = -.64, hy = 6, len = 1.26, ex = hx + len * Math.cos(ang), ey = hy + len * Math.sin(ang);
  const at = u => [hx + (ex - hx) * u, hy + (ey - hy) * u];
  return {
    x: hx, y: hy + .02, detect: null, bbox: null,
    draw(S, ctx) {
      const L = lightAt(S, (hx + ex) / 2, (hy + ey) / 2, .8), col = gray(.62 * L);
      for (const z of [.18, 1.28]) line3(S, ctx, [hx, hy, z], [ex, ey, z], .07, col, 1.5);
      for (let i = 0; i <= 5; i++) { const p = at(i / 5); line3(S, ctx, [p[0], p[1], .18], [p[0], p[1], i % 5 ? 1.28 : 1.36], i % 5 ? .045 : .07, col, 1.2); }
      line3(S, ctx, [hx, hy, .18], [ex, ey, 1.28], .045, col, 1.2);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const u of [0, 1]) for (const z of [.1, 1.4]) { const p = at(u), c = tc(S, [p[0], p[1], z]); if (c[2] > NEAR) { const q = pj(S, c); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); } }
      this.bbox = [x0 - 4, y0, x1 + 4, y1];
    },
  };
}

function mailboxWorld(S) {
  const { back: B, mid: M } = S;
  M.push(lampPost(S, -.9, 5, 3.7, 1.5, 5.5, .9, -.4));
  const cbu = (x, w, z0, z1, rows) => ({
    x, y: 4.4, draw(S, ctx) {
      drawFaces(S, ctx, boxFaces(x, 4.4, z0, w, .46, z1 - z0, 0, .5, .62));
      if (z0 > .3) line3(S, ctx, [x, 4.4, 0], [x, 4.4, z0], .14, gray(.3 * lightAt(S, x, 4.2, .3)));
      const L = lightAt(S, x, 4.1, (z0 + z1) / 2), col = gray(.24 * L);
      for (let r = 1; r < rows; r++) { const z = lerp(z0, z1, r / rows); line3(S, ctx, [x - w / 2, 4.16, z], [x + w / 2, 4.16, z], .02, col); }
      for (let k = 1; k < 4; k++) { const u = x - w / 2 + w * k / 4; line3(S, ctx, [u, 4.16, z0], [u, 4.16, z1], .02, col); }
    },
  });
  M.push(cbu(1.2, .8, .52, 1.76, 5), cbu(2.3, .8, .52, 1.76, 5), cbu(3.7, 1.1, .12, 1.9, 3), box(8.3, 3.6, .38, 1.6, .5, .1, 0, .4, .5), box(7.6, 3.6, 0, .1, .4, .4, 0, .3), box(9, 3.6, 0, .1, .4, .4, 0, .3));
  B.push(hedge(-4, 6.2, 11, 6.2, 1.4, 51));
  B.push(house(S, { x: 15, y: 25, w: 24, d: 11, h: 4.2, roof: 2.3, a: .3, front: '-y', door: 8, wins: [[-9, -6, 1, 2.7, 0], [-4, -1, 1, 2.7, 1], [2, 5, 1, 2.7, 0]], light: 6.6 }));
  [[-8, 10, 7, 2.8], [5, 12.5, 7.5, 3], [22, 10.5, 6.5, 2.5], [-16, 22, 8, 3.2], [33, 20, 8, 3.2]].forEach(([x, y, h, r], i) => B.push(tree(x, y, h, r, 180 + i)));
  B.push(lampPost(S, 24, 13, 5.5, 1, 8, -1.2, 0));
  return ctx => {
    gRect(S, ctx, -60, -1, 70, 70, .27, 3.5, .12, 1);
    gRect(S, ctx, -60, -16, 70, -.8, .12, 2, .1, 2); gRect(S, ctx, -60, -.8, 70, -.6, .44, 4, 0, 3);
    gRect(S, ctx, -60, 0, 70, 2.1, .52, 1.4, .05, 4);
    gRect(S, ctx, -.6, 2.1, 10.2, 5.4, .56, 1.1, .05, 5);
    gRect(S, ctx, 12, 9, 40, 19, .2, 2.5, .1, 6);
  };
}

function porchWorld(S) {
  const { back: B, mid: M, front: Fr } = S;
  Fr.push(box(1.75, 2.15, 0, .17, .17, 2.8, 0, .7, .7));
  M.push(box(-1.6, 1.85, 0, .46, .46, .5, 0, .4, .22), hedge(-1.5, 3.4, -1.5, 9.4, .6, 62));
  M.push(car({ x: -8, y: 19.6, h: Math.PI, alb: .36 }));
  rowHouses(S, B, [-26, -8, 10, 28], [37], '-y', 191);
  B.push(lampPost(S, 10.5, 21.9, 6, 1.4, 9, 0, -1.4), lampPost(S, -30, 21.9, 6, 1, 9, 0, -1.4));
  [[6.5, 6, 5, 2], [-9, 27, 7, 2.6], [10, 27.5, 6.5, 2.4], [26, 27, 7, 2.6], [-24, 27.5, 7, 2.6]].forEach(([x, y, h, r], i) => (i === 0 ? M : B).push(tree(x, y, h, r, 200 + i)));
  return ctx => {
    gRect(S, ctx, -70, -4, 70, 90, .27, 3, .12, 1);
    gRect(S, ctx, -2, -1, 2.7, 2.3, .62, .7, .04, 2); gRect(S, ctx, -.4, 2.3, 1.5, 2.9, .5, .6, .04, 3);
    gRect(S, ctx, -.1, 2.9, 1.2, 10.2, .56, .9, .05, 4);
    gRect(S, ctx, -.35, .2, .95, 1, .1, .6, 0, 9);
    gRect(S, ctx, -70, 10.2, 70, 11.8, .52, 1.5, .05, 5);
    gRect(S, ctx, -70, 12.4, 70, 20.8, .44, 4, 0, 6); gRect(S, ctx, -70, 12.6, 70, 20.6, .12, 2, .1, 7);
    gRect(S, ctx, -70, 21.3, 70, 22.7, .5, 2, .05, 8);
  };
}

function larkBellWorld(S) {
  const { back: B, mid: M, front: Fr } = S;
  Fr.push(box(-1.5, 1.6, 0, .17, .17, 2.8, 0, .7, .7));
  M.push(car({ x: 8.6, y: 3.6, h: -90 * DEG, alb: .42, suv: true }), box(2.35, 1.5, 0, .45, .45, .5, 0, .4, .22));
  M.push(lampPost(S, 7.6, 30, 6, 1.5, 9, -1.4, 0), lampPost(S, -10.6, 17, 5.6, 1.4, 8, 1.4, 0)); B.push(lampPost(S, -4.6, 68, 6, 1.1, 10, 1.3, 0));
  B.push(house(S, { x: -19, y: 19, w: 10, d: 14, front: '+x', ridge: 'y', a: .28, garage: [-6, -1], door: 2.6, wins: [[4, 6, 1, 2.2, 0]], light: 3.6 }),
    house(S, { x: 22, y: 18, w: 10, d: 14, front: '-x', ridge: 'y', a: .24, garage: [1, 6], door: -2.6, wins: [[-6, -4, 1, 2.2, 1]], light: null }));
  rowHouses(S, B, [-13.5], [41, 62, 83, 104], '+x', 211); rowHouses(S, B, [16.5], [40, 61, 82, 103], '-x', 217);
  [[-7, 6.5, 4.5, 1.8], [-9.5, 31, 7, 2.6], [11, 35, 6.5, 2.4], [-7, 52, 7, 2.6], [10.5, 56, 7, 2.6], [15, 7, 5.5, 2.2]].forEach(([x, y, h, r], i) => (y < 14 ? M : B).push(tree(x, y, h, r, 220 + i)));
  return ctx => {
    gRect(S, ctx, -70, -4, 70, 150, .27, 3.5, .12, 1);
    gRect(S, ctx, -1.9, -1, 2.8, 1.9, .62, .7, .04, 2); gRect(S, ctx, -.1, 1.9, 1.1, 8.4, .56, .9, .05, 3);
    gRect(S, ctx, 6, -1, 11.2, 12, .56, 1.2, .05, 4);
    gDisc(S, ctx, 1.5, 18, 10.4, .44, 0, 5); gRect(S, ctx, -2.7, 24, 5.7, 150, .44, 4, 0, 6);
    gDisc(S, ctx, 1.5, 18, 10.1, .12, .1, 7); gRect(S, ctx, -2.5, 24, 5.5, 150, .12, 2.5, .1, 8);
  };
}

const SCENES = {
  gateIn: [{ cam: [[-4.4, -1.5, 4.7], 8, -15, 56], ir: 1.05, irR: 9, seed: 3 }, gateWorld],
  gateOut: [{ cam: [[7.4, -15.5, 4.3], -20, -13, 56], ir: 1.05, irR: 9, seed: 5 }, gateWorld],
  larkEnt: [{ cam: [[0, 0, 4.8], 0, -15, 72], ir: 1.1, irR: 9, seed: 7 }, larkEntWorld],
  loopNorth: [{ cam: [[-6.5, 0, 5.8], 12, -15, 56], ir: 1.05, irR: 10, seed: 9 }, loopNorthWorld],
  loopSouth: [{ cam: [[0, 0, 4.6], 68, -14, 64], ir: 1.1, irR: 9, seed: 11 }, loopSouthWorld],
  sorrelA: [{ cam: [[0, .8, 2.8], 14, -17, 84], ir: 1.25, irR: 7.5, seed: 13 }, sorrelWorld],
  sorrelB: [{ cam: [[10.8, .8, 2.8], -14, -17, 84], ir: 1.25, irR: 7.5, seed: 15 }, sorrelWorld],
  pathGate: [{ cam: [[1.9, -5.4, 3.2], -8, -13, 56], ir: 1.15, irR: 9, seed: 17, ridge: 'hills' }, pathGateWorld],
  mailboxes: [{ cam: [[-4.6, -3, 3.4], 36, -15, 66], ir: 1.0, irR: 8, seed: 19 }, mailboxWorld],
  porch: [{ cam: [[0, 0, 1.35], -8, -7, 104], ir: 1.3, irR: 5.5, seed: 21, vig: .7, irN: 1.4 }, porchWorld],
  larkBell: [{ cam: [[0, 0, 1.5], 3, -5, 92], ir: 1.3, irR: 6, seed: 23, vig: .7, irN: 1.4 }, larkBellWorld],
};

/* ---------- scene build + frame ---------- */
const built = new Map();
const byDist = (S, list) => { const c = S.cam.pos; return list.slice().sort((a, b) => ((b.x - c[0]) ** 2 + (b.y - c[1]) ** 2) - ((a.x - c[0]) ** 2 + (a.y - c[1]) ** 2)); };
function skyAndBase(S, ctx) {
  const hy = VH / 2 + S.cam.f * Math.tan(S.cam.pitch);
  const g = ctx.createLinearGradient(0, 0, 0, Math.max(1, hy));
  g.addColorStop(0, gray(.008)); g.addColorStop(1, gray(.062));
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, hy + 1);
  ctx.fillStyle = gray(.012); ctx.fillRect(0, hy, VW, VH - hy);
  ctx.fillStyle = gray(.014); ctx.beginPath(); ctx.moveTo(0, hy + 2);
  for (let x = 0; x <= VW; x += 6) {
    const h = S.ridge === 'hills'
      ? 30 + 26 * Math.sin(x * .0042 + S.seed) + 12 * Math.sin(x * .011 + S.seed * 2) + 3 * hash(x, S.seed)
      : 8 + 16 * hash(Math.floor(x / 34), S.seed) * (.5 + .5 * Math.sin(x * .05 + S.seed)) + 5 * hash(x, S.seed + 2);
    ctx.lineTo(x, hy - h);
  }
  ctx.lineTo(VW, hy + 2); ctx.closePath(); ctx.fill();
}
function scene(key) {
  if (built.has(key)) return built.get(key);
  const [o, world] = SCENES[key];
  const S = { cam: camera(...o.cam), amb: o.amb ?? .022, ir: o.ir, irR: o.irR, irN: o.irN ?? 2, lamps: [], back: [], mid: [], front: [], vig: o.vig ?? .6, seed: o.seed, ridge: o.ridge };
  const ground = world(S);
  const c = document.createElement('canvas'); c.width = VW; c.height = VH;
  const ctx = c.getContext('2d');
  skyAndBase(S, ctx); ground(ctx);
  for (const ob of byDist(S, S.back)) ob.draw(S, ctx);
  S.bg = c; built.set(key, S);
  return S;
}

let noiseTiles = null;
function noise() {
  if (noiseTiles) return noiseTiles;
  noiseTiles = [0, 1, 2, 3].map(() => {
    const c = document.createElement('canvas'); c.width = 480; c.height = 270;
    const x = c.getContext('2d'), im = x.createImageData(480, 270);
    for (let p = 0; p < im.data.length; p += 4) { const v = (Math.random() * 255) | 0; im.data[p] = im.data[p + 1] = im.data[p + 2] = v; im.data[p + 3] = 8 + Math.random() * 24; }
    x.putImageData(im, 0, 0); return c;
  });
  return noiseTiles;
}
const MONO = 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';
function burn(ctx, text, x, y, align = 'left', size = 19) {
  ctx.font = `500 ${size}px ${MONO}`; ctx.textAlign = align; ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillText(text, x + 1.5, y + 1.5);
  ctx.fillStyle = 'rgba(236,242,238,.94)'; ctx.fillText(text, x, y);
}
function detBox(ctx, b, label, t) {
  const j = Math.floor(t * 6);
  let x0 = Math.max(5, b[0] - 7 + (hash(j, 1) - .5) * 3), y0 = Math.max(5, b[1] - 7 + (hash(j, 2) - .5) * 3), x1 = Math.min(VW - 5, b[2] + 7 + (hash(j, 3) - .5) * 3), y1 = Math.min(VH - 5, b[3] + 7 + (hash(j, 4) - .5) * 3);
  if (x1 - x0 < 16 || y1 - y0 < 16) return;
  const c = Math.min(20, (x1 - x0) / 3, (y1 - y0) / 3);
  ctx.strokeStyle = 'rgba(236,242,238,.28)'; ctx.lineWidth = 1; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  ctx.strokeStyle = 'rgba(236,242,238,.95)'; ctx.lineWidth = 2.5; ctx.lineCap = 'square'; ctx.beginPath();
  for (const [x, y, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]]) { ctx.moveTo(x + sx * c, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * c); }
  ctx.stroke();
  ctx.font = `500 16px ${MONO}`; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  const w = ctx.measureText(label).width + 14, ly = y0 - 26 < 40 ? Math.min(VH - 30, y1 + 5) : y0 - 26;
  ctx.fillStyle = 'rgba(8,12,10,.78)'; ctx.fillRect(x0 - 1, ly, w, 22);
  ctx.fillStyle = 'rgba(236,242,238,.96)'; ctx.fillText(label, x0 + 6, ly + 3);
}
const pad2 = n => String(n).padStart(2, '0');
function wall(sec) { sec = Math.floor(((sec % 86400) + 86400) % 86400); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return `${pad2(h % 12 || 12)}:${pad2(m)}:${pad2(s)} ${h < 12 ? 'AM' : 'PM'}`; }

export function simMark(ctx, w, h) {
  const size = Math.max(9, Math.round(h * .034)), text = 'SIMULATED';
  ctx.font = `500 ${size}px ${MONO}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const tw = ctx.measureText(text).width, bw = tw + size * 1.1, bh = size * 1.75, x = w - bw - size * .8, y = h - bh - size * .8;
  ctx.fillStyle = 'rgba(8,12,10,.62)'; ctx.fillRect(x, y, bw, bh);
  ctx.strokeStyle = 'rgba(236,242,238,.8)'; ctx.lineWidth = Math.max(1, size / 12); ctx.strokeRect(x + .5, y + .5, bw - 1, bh - 1);
  ctx.fillStyle = 'rgba(236,242,238,.95)'; ctx.fillText(text, x + size * .55, y + bh / 2 + 1);
}

export function renderFrame(ctx, id, t, opt = {}) {
  const clip = CLIPS[id], S = scene(clip.scene);
  t = clamp(t, 0, clip.dur);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(S.bg, 0, 0);
  const dyn = clip.dyn(t, S), objs = byDist(S, S.mid.concat(dyn));
  for (const o of objs) if (o.pre) o.pre(S, ctx);
  for (const o of objs) o.draw(S, ctx);
  for (const o of S.front) o.draw(S, ctx);
  const v = ctx.createRadialGradient(VW / 2, VH * .56, VH * .3, VW / 2, VH * .56, VW * .7);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${S.vig})`);
  ctx.fillStyle = v; ctx.fillRect(0, 0, VW, VH);
  const tiles = noise(), fi = opt.still ? 0 : Math.floor(t * 14) % 4;
  ctx.imageSmoothingEnabled = true; ctx.drawImage(tiles[fi], 0, 0, VW, VH);
  ctx.globalAlpha = .55; ctx.drawImage(tiles[(fi + 2) % 4], -((fi * 37) % 60), -((fi * 23) % 40), VW * 1.6, VH * 1.6); ctx.globalAlpha = 1;
  for (const o of dyn) if (o.detect && o.bbox) { const b = o.bbox, vis = Math.max(0, Math.min(VW, b[2]) - Math.max(0, b[0])) * Math.max(0, Math.min(VH, b[3]) - Math.max(0, b[1])); if (vis > 500) detBox(ctx, b, o.detect, t); }
  if (opt.overlay !== false) {
    burn(ctx, clip.label, 22, 18);
    burn(ctx, `${stamp(dayOffset(clip.day || 0))}  ${wall(clip.start + t)}`, VW - 22, 18, 'right');
    if (clip.note) burn(ctx, clip.note, 22, VH - 38, 'left', 16);
    simMark(ctx, VW, VH);
  }
}

let scratch = null;
/** Draw a still of a clip into any canvas (used for thumbnails). */
export function drawStill(canvas, id, t) {
  if (!scratch) { scratch = document.createElement('canvas'); scratch.width = VW; scratch.height = VH; }
  const clip = CLIPS[id];
  renderFrame(scratch.getContext('2d'), id, t ?? clip.poster, { overlay: false, still: true });
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(scratch, 0, 0, canvas.width, canvas.height);
  simMark(ctx, canvas.width, canvas.height);
}

/* ---------- clips ---------- */
const hms = (h, m, s) => h * 3600 + m * 60 + s;

const R = {
  gateIn: route([[-1.9, 80], [-1.9, 20.6], [-1.9, -14]]),
  gateOut: route([[1.9, -34], [1.9, 90]]),
  larkIn: route([[-45, 8], [-6, 8], ...arcPts(-6, 16, 8, -90, 0).slice(1), [2, 130]]),
  larkOut: route([[-2, 130], [-2, 16], ...arcPts(6, 16, 8, 180, 270).slice(1), [45, 8]]),
  larkStop: route([[45, 12], [16, 12], [8.5, 12.6], [4.9, 12.8]]),
  loopNorth: route([[-58, 105.6], [-27.8, 98.1], [-16.3, 90.4], [-8.7, 80.9], [-3.9, 69.6], [-2, 58], [-2, -22]]),
  loopSouth: route([[-6, 3.2], [60, 3.2]]),
  sorA: route([[-14, 12.3], [2.3, 12.3], [2.05, 6.4], [2.4, 12.2], [8.2, 12.3]]),
  sorB: route([[4, 12.3], [8.85, 12.2], [9.1, 7], [8.95, 12.2], [26, 12.3]]),
  pathOut: route([[1, -9.5], [.3, 0], [.1, 6], [.25, 13], [.9, 19], [2.6, 25], [5.6, 32], [10, 40]]),
  pathIn: route([[5.6, 32], [2.6, 25], [.9, 19], [.25, 13], [.15, 7.4], [.05, 4.9], [.6, -3], [1, -9.5]]),
  mail: route([[14, 1.05], [-9, 1.05]]),
  porch: route([[-12, 11], [.5, 11], [.5, 4.4], [.62, 3.6], [.5, 4.5], [.5, 11], [-12, 11]]),
  bell: route([[-.5, 110], [-.5, 24.2], ...arcPts(1.5, 18, 6.5, 107.9, 432.1, 40).slice(1), [3.5, 110]]),
};
const T = {
  gateIn: timing([[0, 0], [5.2, 59.4], [7.7, 59.4], [11.5, 92]]),
  gateOut: timing([[0, 8], [4.3, 38], [5.6, 41.5], [11, 100]]),
  larkIn: timing([[0, 10], [4.3, 39], [7.8, 51.6], [12.5, 86]]),
  larkOut: timing([[0, 52], [6, 112.6], [7.4, 114], [10.6, 126.6], [13.5, 152]]),
  larkStop: timing([[0, 0], [4.6, 32], [6.8, 40.15], [18, 40.15]]),
  loopNorth: timing([[0, 28], [11.5, 128]]),
  loopSouth: timing([[0, 9], [16, 34]]),
  sorA: timing([[0, 6], [6.8, 16.3], [10.7, 22.2], [15.8, 22.2], [19.7, 28], [23.5, 33.8]]),
  sorB: timing([[0, 0], [3.3, 4.85], [6.8, 10.05], [11.9, 10.05], [15.4, 15.25], [21, 24]]),
  pathOut: timing([[0, 0], [16, 27]]),
  pathIn: timing([[0, 2], [10.6, 20.4], [11.6, 22.9], [14.6, 22.9], [20, 31]]),
  mail: timing([[0, 0], [13, 18.5]]),
  porch: timing([[0, 4], [5.6, 12.5], [10, 19.1], [10.9, 19.91], [13.8, 19.91], [14.8, 20.82], [19.2, 27.32], [23, 33]]),
  bell: timing([[0, 36], [5.2, 85.8], [13.6, 122.6], [18, 152]]),
};
const armUp = (t, a, b) => ease((t - a) / (b - a)) * 80 * DEG;
const swing = t => { const u = clamp((t - 2.2) / 4.6); return (2 + 94 * (1 - Math.pow(1 - u, 2.2)) + (u > .7 ? 4 * Math.sin((u - .7) * 20) * (1 - u) : 0)) * DEG; };

export const CLIPS = {
  A1: { scene: 'gateIn', label: 'GATE · INBOUND', start: hms(2, 7, 6), dur: 11.5, poster: 4.1, dyn: t => [gateArm(-4.05, 1, armUp(t, 5.4, 7)), gateArm(4.05, -1, 0), drive(R.gateIn, T.gateIn, t)] },
  A2: { scene: 'larkEnt', label: 'LARKSPUR CT ENTRANCE', start: hms(2, 8, 36), dur: 12, poster: 5.6, dyn: t => [drive(R.larkIn, T.larkIn, t)] },
  A3: { scene: 'larkEnt', label: 'LARKSPUR CT ENTRANCE', start: hms(2, 16, 4), dur: 13, poster: 8.9, dyn: t => [drive(R.larkOut, T.larkOut, t)] },
  A4: { scene: 'loopNorth', label: 'LOOP NORTH', start: hms(2, 17, 30), dur: 11, poster: 6.6, dyn: t => [drive(R.loopNorth, T.loopNorth, t)] },
  A5: { scene: 'larkEnt', label: 'LARKSPUR CT ENTRANCE', start: hms(2, 25, 16), dur: 18, poster: 9, note: 'EXCERPT · FIRST 18 S OF A 4 MIN 08 S STOP', dyn: t => [drive(R.larkStop, T.larkStop, t)] },
  A6: { scene: 'gateOut', label: 'GATE · OUTBOUND', start: hms(2, 30, 58), dur: 11, poster: 3.4, dyn: t => [gateArm(-4.05, 1, 0), gateArm(4.05, -1, armUp(t, 3, 4.5)), drive(R.gateOut, T.gateOut, t)] },
  AR: { scene: 'larkBell', label: 'RESIDENT CLIP · LARKSPUR CT', start: hms(2, 10, 44), dur: 18, poster: 10.2, dyn: t => [drive(R.bell, T.bell, t)] },
  B1: { scene: 'loopSouth', label: 'LOOP SOUTH', start: hms(3, 36, 14), dur: 16, poster: 6, dyn: t => [walk(R.loopSouth, T.loopSouth, t)] },
  B2: { scene: 'sorrelA', label: 'RESIDENT CLIP · SORREL CT', start: hms(3, 42, 3), dur: 22, poster: 12.6, dyn: t => [walk(R.sorA, T.sorA, t, { reach: win(t, 11.2, 15.4), reachW: [-1, 0] })] },
  B3: { scene: 'sorrelB', label: 'RESIDENT CLIP · SORREL CT', start: hms(3, 42, 44), dur: 20, poster: 9.2, dyn: t => [walk(R.sorB, T.sorB, t, { reach: win(t, 7.3, 11.5), reachW: [1, 0] })] },
  B4: { scene: 'pathGate', label: 'PATH ENTRANCE', start: hms(3, 49, 2), dur: 16, poster: 6.2, dyn: t => [gateLeaf(96 * DEG), walk(R.pathOut, T.pathOut, t)] },
  C1: { scene: 'mailboxes', label: 'MAILBOXES', day: -1, start: hms(23, 46, 8), dur: 13, poster: 6.4, dyn: t => [walk(R.mail, T.mail, t)] },
  C2: { scene: 'porch', label: 'RESIDENT CLIP · JUNIPER LOOP', day: -1, start: hms(23, 52, 19), dur: 22, poster: 12.4, dyn: t => {
    const b = win(t, 11.1, 13.9, .9), got = t > 12.5, out = [walk(R.porch, T.porch, t, { bend: b, carry: got && b < .5 })];
    if (!got) out.push(box(.8, 2.78, 0, .42, .32, .26, .25, .8, .9));
    return out;
  } },
  D1: { scene: 'pathGate', label: 'PATH ENTRANCE', start: hms(1, 15, 12), dur: 10, poster: 7.4, dyn: t => { const g = gateLeaf(swing(t)); if (t > 3.2) g.detect = 'gate open'; return [g]; } },
  D3: { scene: 'pathGate', label: 'PATH ENTRANCE', start: hms(4, 50, 2), dur: 20, poster: 12.4, dyn: t => {
    const a = (1 - ease((t - 11.9) / 2.4)) * 96 * DEG, g = gateLeaf(a);
    return [g, walk(R.pathIn, T.pathIn, t, { reach: win(t, 11.7, 14.4), reachW: [-1, 0] })];
  } },
};
