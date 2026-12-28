// GLOBAL C2 // practical-FX decaying zombie head for the loading + transition screens.
// The whole bust is painted ONCE with layered organic dabs, stipple, muscle fibers, wet glints and
// occluding shadow into an offscreen cache canvas, then blitted to the on-screen canvases.
// No smooth bone/skin gradients, no glow, no identical clip-art teeth, no straight blood stripes.

const W = 800, H = 1000, SCALE = 1.25;
const TAU = Math.PI * 2;
let cache = null;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rnd, arr) => arr[(rnd() * arr.length) | 0];
const rng = (rnd, a, b) => a + rnd() * (b - a);

function smooth(pts, closed = true, tension = 0.5) {
  const p = new Path2D();
  const n = pts.length;
  if (n < 3) {
    p.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n; i++) p.lineTo(pts[i][0], pts[i][1]);
    if (closed) p.closePath();
    return p;
  }
  const get = i => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  p.moveTo(pts[0][0], pts[0][1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const k = tension / 3 * 2;
    p.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) * k * 0.5, p1[1] + (p2[1] - p0[1]) * k * 0.5,
      p2[0] - (p3[0] - p1[0]) * k * 0.5, p2[1] - (p3[1] - p1[1]) * k * 0.5,
      p2[0], p2[1]
    );
  }
  if (closed) p.closePath();
  return p;
}

function poly(pts) {
  const p = new Path2D();
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) p.lineTo(pts[i][0], pts[i][1]);
  p.closePath();
  return p;
}

// Jagged polyline through anchor points: fibrous tears, cuts, wounds.
function jag(pts, rnd, jitter = 3, segLen = 8) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const d = Math.hypot(x1 - x0, y1 - y0);
    const seg = Math.max(1, Math.round(d / segLen));
    for (let s = 0; s < seg; s++) {
      const t = s / seg;
      out.push([x0 + (x1 - x0) * t + (rnd() - 0.5) * jitter * 2, y0 + (y1 - y0) * t + (rnd() - 0.5) * jitter * 2]);
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
}

function blobPath(rnd, cx, cy, rx, ry, rough = 0.3, n = 22) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const k = 1 + (rnd() - 0.5) * rough * 2;
    pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return smooth(pts, true, 0.5);
}

function curvePts(x0, y0, cx, cy, x1, y1, n = 14) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    out.push([u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]);
  }
  return out;
}

// Tapered wobbly stroke built from short segments: muscle fibers, hair, saliva, veins.
function taperStroke(ctx, pts, w0, w1, col, alpha) {
  if (!pts || pts.length < 2) return;
  ctx.save();
  ctx.strokeStyle = col;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = alpha;
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const t = i / Math.max(1, n - 2);
    ctx.lineWidth = Math.max(0.3, w0 + (w1 - w0) * t);
    ctx.beginPath();
    ctx.moveTo(pts[i][0], pts[i][1]);
    ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
    ctx.stroke();
  }
  ctx.restore();
}

function scatter(ctx, rnd, clip, count, x0, y0, x1, y1, palette, rMin, rMax, aMin, aMax) {
  ctx.save();
  if (clip) ctx.clip(clip);
  for (let i = 0; i < count; i++) {
    const x = rng(rnd, x0, x1), y = rng(rnd, y0, y1);
    const r = rng(rnd, rMin, rMax);
    ctx.globalAlpha = rng(rnd, aMin, aMax);
    ctx.fillStyle = pick(rnd, palette);
    if (r < 1.4) {
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    } else {
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * rng(rnd, 0.55, 1.45), rnd() * TAU, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function scatterEllipse(ctx, rnd, clip, count, cx, cy, rx, ry, palette, rMin, rMax, aMin, aMax) {
  ctx.save();
  if (clip) ctx.clip(clip);
  for (let i = 0; i < count; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd());
    const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
    const r = rng(rnd, rMin, rMax);
    ctx.globalAlpha = rng(rnd, aMin, aMax);
    ctx.fillStyle = pick(rnd, palette);
    if (r < 1.4) {
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    } else {
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * rng(rnd, 0.55, 1.45), rnd() * TAU, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function glints(ctx, rnd, clip, x0, y0, x1, y1, count, cols = ['#fff6ec', '#ffe0d2', '#ffd0c4'], rMin = 0.6, rMax = 2.2) {
  ctx.save();
  if (clip) ctx.clip(clip);
  for (let i = 0; i < count; i++) {
    const x = rng(rnd, x0, x1), y = rng(rnd, y0, y1);
    const r = rng(rnd, rMin, rMax);
    ctx.globalAlpha = rng(rnd, 0.32, 0.85);
    ctx.fillStyle = pick(rnd, cols);
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * rng(rnd, 0.35, 0.9), rnd() * 1.4 - 0.7, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// Irregular wet gore trickle with wobble, beads and small speculars. Never a straight uniform line.
function runnel(ctx, rnd, x, y, len, w, colDark = '#360808', colMid = '#6f1414') {
  const steps = Math.max(4, Math.round(len / 5));
  const pts = [];
  let px = x, drift = (rnd() - 0.5) * 0.5;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push([px + Math.sin(t * 6.5 + rnd() * 1.8) * w * 0.75, y + len * t]);
    px += drift + (rnd() - 0.5) * 0.7;
  }
  taperStroke(ctx, pts.map(p => [p[0] + 0.9, p[1] + 0.7]), w * 0.95, w * 0.35, colDark, 0.78);
  taperStroke(ctx, pts, w, w * 0.26, colMid, 0.84);
  taperStroke(ctx, pts.map(p => [p[0] - w * 0.22, p[1]]), Math.max(0.5, w * 0.26), 0.3, '#b23a2e', 0.42);
  const end = pts[pts.length - 1];
  ctx.save();
  ctx.fillStyle = colMid; ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.ellipse(end[0], end[1] + w * 0.4, w * 0.88, w * 1.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3a0909'; ctx.globalAlpha = 0.6;
  ctx.beginPath(); ctx.ellipse(end[0] + w * 0.25, end[1] + w * 0.8, w * 0.4, w * 0.55, 0.2, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffe1d6'; ctx.globalAlpha = 0.6;
  ctx.beginPath(); ctx.ellipse(end[0] - w * 0.3, end[1] + w * 0.05, w * 0.22, w * 0.4, -0.4, 0, TAU); ctx.fill();
  ctx.restore();
  for (let i = 1; i < pts.length - 1; i++) {
    if (rnd() < 0.45) continue;
    ctx.save();
    ctx.fillStyle = rnd() < 0.5 ? '#ffe1d6' : '#ffc4b6';
    ctx.globalAlpha = 0.28 + rnd() * 0.38;
    ctx.beginPath();
    ctx.ellipse(pts[i][0] - w * 0.16, pts[i][1], w * 0.2, w * 0.42, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function clot(ctx, rnd, x, y, rx, ry) {
  ctx.save();
  ctx.fillStyle = '#260606'; ctx.globalAlpha = 0.92;
  ctx.fill(blobPath(rnd, x, y, rx, ry, 0.34, 16));
  ctx.fillStyle = '#571010'; ctx.globalAlpha = 0.55;
  ctx.fill(blobPath(rnd, x - rx * 0.18, y - ry * 0.2, rx * 0.6, ry * 0.56, 0.4, 12));
  ctx.fillStyle = '#1c0404'; ctx.globalAlpha = 0.6;
  ctx.fill(blobPath(rnd, x + rx * 0.25, y + ry * 0.22, rx * 0.36, ry * 0.34, 0.4, 10));
  ctx.restore();
  glints(ctx, rnd, null, x - rx * 0.55, y - ry * 0.55, x + rx * 0.3, y + ry * 0.25, Math.max(2, Math.round(rx * 0.45)), ['#ffd9cf', '#f6a99c', '#fff0e6'], 0.45, 1.35);
}

/* ── raw muscle band: base + fibers + crevices + wet glints ─────────── */

function muscleBand(ctx, rnd, pts, flowX, flowY, baseCol, fibers = 80, bounds = null) {
  // ragged torn boundary instead of a smooth sausage outline
  const bandPts = jag(pts.concat([pts[0]]), rnd, 2.4, 11).slice(0, -1);
  const bandP = smooth(bandPts, true, 0.3);
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  if (bounds) { [minX, maxX, minY, maxY] = bounds; }
  else for (const [x, y] of pts) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  ctx.save();
  ctx.fillStyle = baseCol;
  ctx.fill(bandP);
  ctx.clip(bandP);
  // deep raw base, clotted and heavily shaded
  scatter(ctx, rnd, null, Math.round(fibers * 1.15), minX, minY, maxX, maxY, ['#1c0505', '#2a0808', '#3d0b0b', '#4e1010', '#5e1414', '#30090a'], 1.8, 9, 0.22, 0.55);
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const span = Math.max(maxX - minX, maxY - minY) * 1.25;
  const flowAng = Math.atan2(flowY, flowX);
  const cols = ['#8f2424', '#a83430', '#c14b45', '#6f1818', '#d8695e', '#4e1010', '#9c2b28', '#7a1c1c'];
  // striated muscle bundles: dark grooves alternating with lit fibers
  for (let i = 0; i < Math.round(fibers * 0.55); i++) {
    const ox = cx + (rnd() - 0.5) * (maxX - minX) * 1.05;
    const oy = cy + (rnd() - 0.5) * (maxY - minY) * 1.05;
    const len = span * rng(rnd, 0.35, 0.85);
    const ang = flowAng + (rnd() - 0.5) * 0.28;
    const curve = (rnd() - 0.5) * 0.6;
    const x0 = ox - Math.cos(ang) * len / 2, y0 = oy - Math.sin(ang) * len / 2;
    const x1 = ox + Math.cos(ang) * len / 2, y1 = oy + Math.sin(ang) * len / 2;
    const mx = ox - Math.sin(ang) * len * 0.28 * curve, my = oy + Math.cos(ang) * len * 0.28 * curve;
    taperStroke(ctx, curvePts(x0, y0, mx, my, x1, y1, 8), rng(rnd, 2.2, 5.5), rng(rnd, 1.2, 2.6), '#170404', rng(rnd, 0.3, 0.6));
  }
  for (let i = 0; i < fibers; i++) {
    const ox = cx + (rnd() - 0.5) * (maxX - minX) * 1.05;
    const oy = cy + (rnd() - 0.5) * (maxY - minY) * 1.05;
    const len = span * rng(rnd, 0.22, 0.65);
    const ang = flowAng + (rnd() - 0.5) * 0.4;
    const curve = (rnd() - 0.5) * 0.75;
    const x0 = ox - Math.cos(ang) * len / 2, y0 = oy - Math.sin(ang) * len / 2;
    const x1 = ox + Math.cos(ang) * len / 2, y1 = oy + Math.sin(ang) * len / 2;
    const mx = ox - Math.sin(ang) * len * 0.28 * curve, my = oy + Math.cos(ang) * len * 0.28 * curve;
    taperStroke(ctx, curvePts(x0, y0, mx, my, x1, y1, 8), rng(rnd, 0.6, 2.0), rng(rnd, 0.3, 0.9), pick(rnd, cols), rng(rnd, 0.2, 0.55));
  }
  // dark occluding dabs that break up any smooth highlight mass
  scatter(ctx, rnd, null, Math.round(fibers * 0.5), minX, minY, maxX, maxY, ['#120303', '#1e0505', '#280707'], 1.2, 6, 0.22, 0.52);
  // glistening wet speculars, tight and sparse
  glints(ctx, rnd, null, minX, minY, maxX, maxY, Math.round(fibers * 0.42), ['#ffe2d8', '#ffc9bc', '#fff2ea', '#f7b2a4'], 0.5, 1.6);
  ctx.restore();
}

function hairStrand(ctx, rnd, x, y, dir, len, cols, wMul = 1) {
  const segs = 5 + ((rnd() * 5) | 0);
  let ang = dir, cx = x, cy = y;
  const pts = [[x, y]];
  const bend = (rnd() - 0.5) * 0.55;
  for (let s = 0; s < segs; s++) {
    ang += (rnd() - 0.5) * 0.6 + bend * 0.14;
    const step = len / segs;
    cx += Math.cos(ang) * step;
    cy += Math.sin(ang) * step;
    pts.push([cx, cy]);
  }
  taperStroke(ctx, pts, (0.5 + rnd() * 0.9) * wMul, (0.15 + rnd() * 0.36) * wMul, pick(rnd, cols), rng(rnd, 0.14, 0.46));
}

/* ── individual uneven stained tooth ───────────────────────────────── */

function drawTooth(ctx, rnd, x, y, w, h, rot, dir, baseCol, stainCol) {
  // heavily stained human tooth: crooked wedge, chipped edges, dark gum-line debris, tiny wet streak
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, dir);
  const hw = w / 2, len = h;
  const c1 = (rnd() - 0.5) * 3, c2 = (rnd() - 0.5) * 3;
  const pts = [
    [-hw * 0.84, 0.5], [-hw * 0.5, -2], [hw * 0.42, -1.5], [hw * 0.86, 0.5],
    [hw * rng(rnd, 0.86, 0.98), len * 0.42],
    [hw * rng(rnd, 0.68, 0.86) + c1, len * 0.86],
    [hw * 0.26, len - (rnd() < 0.38 ? rng(rnd, 3, 7) : 0)],
    [-hw * 0.14, len - (rnd() < 0.42 ? rng(rnd, 2, 6) : 0) + c2],
    [-hw * 0.82, len * rng(rnd, 0.74, 0.86)],
    [-hw * rng(rnd, 0.86, 0.98), len * 0.36]
  ];
  const p = poly(pts);
  ctx.fillStyle = baseCol;
  ctx.fill(p);
  ctx.save();
  ctx.clip(p);
  scatter(ctx, rnd, null, 12, -hw, 0, hw, len, [stainCol, '#6b5330', '#8c7446', '#d9c9a2', '#e4d6b4', '#5a4326'], 0.8, Math.max(2, hw * 0.7), 0.12, 0.42);
  scatter(ctx, rnd, null, 8, -hw, 0, hw, len * 0.3, ['#3b2a15', '#4e3719', '#5c1c16'], 0.8, hw * 0.6, 0.2, 0.5);
  if (rnd() < 0.62) {
    const cx = (rnd() - 0.5) * hw;
    taperStroke(ctx, [[cx, 1], [cx + (rnd() - 0.5) * 3, len * 0.4], [cx + (rnd() - 0.5) * 4, len * 0.78]], 1.1, 0.4, '#2e2415', 0.65);
  }
  ctx.globalAlpha = 0.28 + rnd() * 0.24;
  ctx.fillStyle = '#fff2da';
  ctx.beginPath();
  ctx.ellipse(-hw * 0.38, len * 0.48, Math.max(0.9, hw * 0.16), len * 0.24, 0.12, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 0.32;
  ctx.fillStyle = '#1f150d';
  ctx.beginPath();
  ctx.ellipse(hw * 0.62, len * 0.55, hw * 0.3, len * 0.5, 0.05, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(16, 9, 7, 0.82)';
  ctx.lineWidth = 1.1;
  ctx.stroke(p);
  ctx.restore();
}

/* ── eyes ──────────────────────────────────────────────────────────── */

function drawLeftEye(ctx, rnd) {
  const ex = 285, ey = 386;
  const socketP = blobPath(rnd, ex - 2, ey - 2, 62, 43, 0.22, 26);
  ctx.save();
  ctx.fillStyle = '#0b0606';
  ctx.globalAlpha = 0.86;
  ctx.fill(socketP);
  ctx.restore();
  scatterEllipse(ctx, rnd, socketP, 110, ex, ey - 10, 62, 36, ['#000000', '#120909', '#1d0f0e', '#261413'], 3, 13, 0.14, 0.4);

  // sclera
  const eyeP = blobPath(rnd, ex, ey, 38, 25, 0.12, 22);
  ctx.save();
  ctx.clip(eyeP);
  ctx.fillStyle = '#9e9381';
  ctx.fillRect(ex - 44, ey - 32, 88, 64);
  scatterEllipse(ctx, rnd, null, 150, ex, ey + 2, 40, 27, ['#c7bca6', '#9a8d78', '#7c7062', '#b3a288', '#6a5f56', '#877663', '#d0c4aa'], 1, 6, 0.12, 0.4);
  // ruptured blood vessels crawling from the rim
  for (let i = 0; i < 20; i++) {
    const a = rnd() * TAU, r0 = rng(rnd, 0.82, 1.08);
    let x = ex + Math.cos(a) * 38 * r0, y = ey + Math.sin(a) * 25 * r0;
    const pts = [[x, y]];
    let dir = a + Math.PI + (rnd() - 0.5) * 0.95;
    const segs = 4 + ((rnd() * 4) | 0);
    for (let s = 0; s < segs; s++) {
      dir += (rnd() - 0.5) * 1.35;
      const step = rng(rnd, 3, 8);
      x += Math.cos(dir) * step;
      y += Math.sin(dir) * step * 0.72;
      pts.push([x, y]);
    }
    taperStroke(ctx, pts, rng(rnd, 0.9, 2.0), 0.35, rnd() < 0.3 ? '#5e1414' : '#8f2620', rng(rnd, 0.5, 0.8));
  }
  scatterEllipse(ctx, rnd, null, 80, ex, ey + 2, 36, 23, ['#8f2620', '#6f1a18', '#a8342a', '#7d1f1c'], 0.5, 1.6, 0.3, 0.7);
  // milky cataract iris
  ctx.fillStyle = '#394244';
  ctx.beginPath(); ctx.arc(ex, ey - 2, 15, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8a9897';
  ctx.beginPath(); ctx.arc(ex, ey - 2, 13.2, 0, TAU); ctx.fill();
  scatterEllipse(ctx, rnd, null, 56, ex, ey - 4, 11, 10, ['#d5d8d0', '#bfc5bd', '#e6e2d6', '#9fa9a4', '#f0ece0'], 1, 4, 0.24, 0.66);
  ctx.fillStyle = 'rgba(228, 231, 222, 0.56)';
  ctx.beginPath(); ctx.ellipse(ex - 4, ey - 8, 8, 6, -0.4, 0, TAU); ctx.fill();
  // hazy unseeing pupil (dead, no glow)
  ctx.fillStyle = 'rgba(22, 26, 27, 0.82)';
  ctx.beginPath(); ctx.ellipse(ex + 1, ey - 1, 5.2, 5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(64, 72, 74, 0.5)';
  ctx.beginPath(); ctx.ellipse(ex - 1, ey - 3, 2.4, 2, 0, 0, TAU); ctx.fill();
  scatterEllipse(ctx, rnd, null, 26, ex, ey - 2, 10, 9, ['#e9e6da', '#cfd5cc', '#f2eee2'], 1, 3, 0.12, 0.3);
  // wet speculars
  glints(ctx, rnd, null, ex - 20, ey - 18, ex + 4, ey - 2, 10, ['#ffffff', '#fff3e2', '#ffd9cc'], 0.8, 2.3);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(20, 11, 11, 0.56)';
  ctx.lineWidth = 1.7;
  ctx.stroke(eyeP);
  ctx.restore();
  // dark wet rim shadow inside the socket
  scatterEllipse(ctx, rnd, null, 46, ex, ey + 26, 40, 10, ['#2a0c0c', '#3a1111', '#4e1614'], 1, 4, 0.25, 0.55);

  // upper eyelid drooping over the top of the eye
  const lidU = smooth([[240, 378], [258, 358], [286, 350], [314, 354], [332, 370], [328, 384], [304, 371], [280, 369], [256, 378], [244, 390]], true, 0.5);
  ctx.save();
  ctx.fillStyle = '#5f544a';
  ctx.fill(lidU);
  ctx.clip(lidU);
  scatter(ctx, rnd, null, 80, 238, 346, 334, 392, ['#7d7365', '#4c423a', '#3d2e31', '#8f8370', '#2a201c', '#5e4247'], 1, 6, 0.15, 0.45);
  ctx.restore();
  taperStroke(ctx, curvePts(245, 388, 286, 358, 328, 383, 12), 3.6, 1.8, '#1f1010', 0.85);
  taperStroke(ctx, curvePts(248, 393, 288, 371, 324, 390, 12), 2.0, 1.0, '#7d2a24', 0.55);

  // lower lid pulled down and ragged
  const lidB = smooth([[242, 398], [264, 414], [292, 421], [320, 412], [338, 396], [332, 386], [306, 403], [280, 405], [256, 396]], true, 0.5);
  ctx.save();
  ctx.fillStyle = '#645a50';
  ctx.fill(lidB);
  ctx.clip(lidB);
  scatter(ctx, rnd, null, 70, 240, 384, 340, 424, ['#7f7669', '#4f453d', '#43353a', '#968a78'], 1, 5, 0.15, 0.45);
  ctx.restore();
  taperStroke(ctx, curvePts(246, 400, 288, 422, 336, 397, 12), 3.6, 1.8, '#2b1512', 0.85);
  taperStroke(ctx, curvePts(250, 396, 288, 415, 332, 392, 12), 1.8, 0.9, '#8a3028', 0.5);
  glints(ctx, rnd, lidB, 250, 386, 332, 418, 8, ['#ffe8da', '#ffcbbd'], 0.5, 1.5);

  // dark socket rim creases
  taperStroke(ctx, curvePts(224, 378, 216, 402, 236, 430, 10), 3.4, 1.2, '#1a0e0d', 0.7);
  glints(ctx, rnd, socketP, 244, 404, 320, 422, 12, ['#ffe1d4', '#ffc7b8'], 0.5, 1.7);
}

function drawRightEye(ctx, rnd) {
  // torn, empty socket with the eye sagging out on strands
  const sx = 486, sy = 396;
  const socketP = blobPath(rnd, sx, sy, 64, 50, 0.3, 26);
  ctx.save();
  ctx.fillStyle = '#070404';
  ctx.globalAlpha = 0.98;
  ctx.fill(socketP);
  ctx.clip(socketP);
  scatterEllipse(ctx, rnd, null, 130, sx, sy + 2, 58, 44, ['#000000', '#0f0707', '#1e0d0c', '#2c1211', '#391414'], 3, 14, 0.18, 0.5);
  // raw torn tissue high inside the socket
  scatterEllipse(ctx, rnd, null, 40, sx + 6, sy + 18, 30, 14, ['#5e1414', '#7a1f1c', '#8f2a24', '#3d0b0b'], 1.5, 6, 0.25, 0.55);
  ctx.restore();

  // torn socket rim
  ctx.save();
  ctx.strokeStyle = 'rgba(20, 9, 9, 0.9)';
  ctx.lineWidth = 6;
  ctx.stroke(socketP);
  ctx.strokeStyle = 'rgba(120, 34, 28, 0.5)';
  ctx.lineWidth = 2.2;
  ctx.stroke(socketP);
  ctx.restore();
  glints(ctx, rnd, socketP, 432, 362, 540, 380, 10, ['#ffd9cb', '#ffb9a6'], 0.5, 1.6);

  // hanging eyeball
  const bx = 502, by = 456;
  const ballP = blobPath(rnd, bx, by, 24, 26, 0.1, 20);
  ctx.save();
  ctx.fillStyle = '#9c9281';
  ctx.fill(ballP);
  ctx.clip(ballP);
  scatterEllipse(ctx, rnd, null, 110, bx, by, 25, 27, ['#c2b8a3', '#8d8170', '#6f6457', '#a8977f', '#cfc6b1', '#7a6a5c'], 1, 6, 0.14, 0.42);
  for (let i = 0; i < 18; i++) {
    const a = rnd() * TAU, r0 = rng(rnd, 0.8, 1.05);
    let x = bx + Math.cos(a) * 24 * r0, y = by + Math.sin(a) * 26 * r0;
    const pts = [[x, y]];
    let dir = a + Math.PI + (rnd() - 0.5) * 0.95;
    const segs = 3 + ((rnd() * 4) | 0);
    for (let s = 0; s < segs; s++) {
      dir += (rnd() - 0.5) * 1.35;
      const step = rng(rnd, 2.5, 6.5);
      x += Math.cos(dir) * step;
      y += Math.sin(dir) * step * 0.75;
      pts.push([x, y]);
    }
    taperStroke(ctx, pts, rng(rnd, 0.8, 1.8), 0.3, rnd() < 0.3 ? '#5e1414' : '#8f2620', rng(rnd, 0.45, 0.78));
  }
  scatterEllipse(ctx, rnd, null, 50, bx + 2, by, 22, 22, ['#8f2620', '#6f1a18', '#a8342a'], 0.5, 1.5, 0.3, 0.65);
  // milky iris
  ctx.fillStyle = '#3f4b4d';
  ctx.beginPath(); ctx.arc(bx + 4, by + 5, 10.6, 0, TAU); ctx.fill();
  ctx.fillStyle = '#8e9d9c';
  ctx.beginPath(); ctx.arc(bx + 4, by + 5, 9.0, 0, TAU); ctx.fill();
  scatterEllipse(ctx, rnd, null, 30, bx + 4, by + 4, 7.5, 7, ['#d5d8d0', '#bfc5bd', '#ece8dc', '#9fa9a4'], 0.8, 3, 0.25, 0.65);
  ctx.fillStyle = 'rgba(18, 22, 23, 0.82)';
  ctx.beginPath(); ctx.ellipse(bx + 5, by + 6, 3.8, 3.7, 0, 0, TAU); ctx.fill();
  glints(ctx, rnd, null, bx - 12, by - 12, bx + 8, by + 2, 9, ['#ffffff', '#fff3e2', '#ffd9cc'], 0.7, 2.1);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(18, 9, 9, 0.76)';
  ctx.lineWidth = 2.1;
  ctx.stroke(ballP);
  ctx.restore();

  // optic tissue mass at the top of the eye
  ctx.save();
  ctx.fillStyle = '#571414';
  ctx.fill(blobPath(rnd, bx - 4, by - 24, 14, 11, 0.35, 14));
  ctx.restore();
  scatterEllipse(ctx, rnd, null, 26, bx - 4, by - 24, 13, 10, ['#8f2a24', '#b33a32', '#4a0d0d', '#d0605a'], 0.8, 3.4, 0.3, 0.66);
  glints(ctx, rnd, null, bx - 16, by - 34, bx + 8, by - 18, 7, ['#ffe2d8', '#ffc2b4'], 0.5, 1.5);

  // stretching tendon / vitreous strands
  const strands = [
    [[468, 412], [470, 444], [484, 468]],
    [[482, 420], [480, 450], [494, 462]],
    [[498, 424], [500, 446], [504, 446]],
    [[512, 420], [520, 444], [514, 456]],
    [[456, 398], [456, 436], [474, 470]]
  ];
  for (const [a, c, b] of strands) {
    const pts = curvePts(a[0], a[1], c[0], c[1], b[0], b[1], 12);
    taperStroke(ctx, pts.map(p => [p[0] + 0.8, p[1]]), 3.6, 2.0, '#3d0b0b', 0.8);
    taperStroke(ctx, pts, 2.6, 1.2, '#9c2b26', 0.86);
    taperStroke(ctx, pts.map(p => [p[0] - 0.6, p[1]]), 1.0, 0.4, '#f0a99c', 0.58);
  }
  const dripPts = curvePts(bx + 10, by + 24, bx + 16, by + 56, bx + 8, by + 92, 14);
  taperStroke(ctx, dripPts, 2.2, 0.7, '#4e0c0c', 0.78);
  taperStroke(ctx, dripPts.map(p => [p[0] - 0.5, p[1]]), 0.9, 0.35, '#ffd0c2', 0.45);
  ctx.save();
  ctx.fillStyle = '#6f1414'; ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.ellipse(bx + 8, by + 94, 2.8, 4.2, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffe1d6'; ctx.globalAlpha = 0.55;
  ctx.beginPath(); ctx.ellipse(bx + 7, by + 92, 0.9, 1.5, -0.3, 0, TAU); ctx.fill();
  ctx.restore();
  glints(ctx, rnd, null, bx - 12, by - 8, bx + 16, by + 60, 12, ['#ffe6dc', '#ffc9bb'], 0.5, 1.4);

  // torn upper lid flap hanging over the socket
  const flapP = smooth([[440, 372], [462, 354], [492, 346], [522, 356], [534, 380], [518, 376], [498, 368], [470, 370], [452, 382]], true, 0.5);
  ctx.save();
  ctx.fillStyle = '#6c6257';
  ctx.fill(flapP);
  ctx.clip(flapP);
  scatter(ctx, rnd, null, 70, 436, 346, 536, 384, ['#8a8071', '#5a4f46', '#4b3a3d', '#a0937d', '#2f2420'], 1, 6, 0.15, 0.45);
  ctx.restore();
  taperStroke(ctx, curvePts(441, 376, 486, 348, 533, 380, 12), 4.2, 1.8, '#211212', 0.88);
  taperStroke(ctx, curvePts(446, 381, 488, 360, 528, 383, 12), 1.8, 0.8, '#7d2a24', 0.5);

  // dark bruising around the socket + runnel onto the cheek
  scatterEllipse(ctx, rnd, null, 90, 486, 404, 80, 58, ['#2a1a22', '#3d2431', '#1c1114', '#4c2c3b'], 4, 16, 0.08, 0.22);
  runnel(ctx, rnd, 442, 438, 96, 3.4);
  clot(ctx, rnd, 440, 534, 7, 9);
}

/* ── nose ──────────────────────────────────────────────────────────── */

function drawNose(ctx, rnd) {
  // bridge volume with pale ridge speculars and purple side hollows
  ctx.save();
  scatterEllipse(ctx, rnd, null, 70, 372, 414, 15, 62, ['#b3a58c', '#c2b294', '#9a8e7a', '#d2c3a4'], 2, 8, 0.12, 0.34);
  scatterEllipse(ctx, rnd, null, 80, 398, 430, 16, 58, ['#3d2c3a', '#4b3446', '#2c211f', '#5a4152'], 2, 9, 0.1, 0.3);
  scatterEllipse(ctx, rnd, null, 60, 344, 442, 16, 46, ['#4d3a36', '#5c4740', '#3a2a2c'], 2, 9, 0.08, 0.26);
  ctx.restore();

  // torn nasal cavity
  const cavPts = jag([[334, 488], [350, 462], [372, 470], [388, 458], [404, 478], [403, 512], [382, 524], [356, 521], [340, 508]], rnd, 3, 8);
  const cavP = smooth(cavPts, true, 0.42);
  ctx.save();
  ctx.fillStyle = '#0b0505';
  ctx.fill(cavP);
  ctx.clip(cavP);
  scatter(ctx, rnd, null, 70, 332, 458, 406, 526, ['#1a0808', '#2c0d0d', '#3a1111', '#000000'], 2, 9, 0.3, 0.6);
  // nostril pits
  ctx.fillStyle = '#020202';
  ctx.beginPath(); ctx.ellipse(350, 501, 11, 9, -0.3, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(390, 499, 11, 9, 0.3, 0, TAU); ctx.fill();
  // exposed septum cartilage shard, torn and dirty
  const septPts = jag([[363, 468], [376, 464], [384, 486], [379, 512], [366, 520], [356, 500], [360, 482]], rnd, 1.8, 6);
  const septP = smooth(septPts, true, 0.35);
  ctx.fillStyle = '#a8967a';
  ctx.fill(septP);
  ctx.save();
  ctx.clip(septP);
  scatter(ctx, rnd, null, 40, 354, 464, 386, 522, ['#c6b490', '#9a8768', '#76644c', '#5e4c3a', '#b09c7c'], 0.8, 4.5, 0.16, 0.5);
  scatter(ctx, rnd, null, 22, 354, 464, 386, 522, ['#420b0b', '#5e1212', '#341410', '#2a0808'], 0.8, 2.8, 0.25, 0.58);
  glints(ctx, rnd, null, 360, 472, 380, 512, 8, ['#fff4dc', '#ffdcc6'], 0.5, 1.6);
  ctx.restore();
  ctx.strokeStyle = 'rgba(40, 10, 10, 0.85)';
  ctx.lineWidth = 2.2;
  ctx.stroke(septP);
  // clotted blood at the base of the cavity
  scatter(ctx, rnd, null, 30, 344, 506, 398, 523, ['#3a0909', '#571010', '#741818'], 1.2, 5, 0.3, 0.6);
  ctx.restore();

  // ragged torn rim tissue around the cavity: dark maroon, torn, uneven
  const rim = ['#561313', '#6e1d1a', '#450e0e', '#7e2620', '#3a0c0c'];
  const rimPts = jag([[334, 488], [350, 462], [372, 470], [388, 458], [404, 478], [403, 512], [382, 524], [356, 521], [340, 508], [334, 488]], rnd, 2.6, 6);
  for (let pass = 0; pass < 2; pass++) {
    ctx.save();
    ctx.globalAlpha = pass === 0 ? 0.8 : 0.45;
    ctx.strokeStyle = pass === 0 ? '#220707' : pick(rnd, rim);
    ctx.lineWidth = pass === 0 ? 5.5 : 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke(smooth(rimPts, true, 0.4));
    ctx.restore();
  }
  scatterEllipse(ctx, rnd, null, 95, 368, 492, 46, 40, rim, 1.2, 5.5, 0.14, 0.36);
  // torn skin tags clinging to the rim edges
  scatterEllipse(ctx, rnd, null, 22, 336, 486, 12, 16, ['#6f6454', '#857863', '#54483f', '#95876f'], 1.4, 4.5, 0.2, 0.45);
  scatterEllipse(ctx, rnd, null, 22, 400, 492, 12, 16, ['#5e5247', '#73664f', '#463c37'], 1.4, 4.5, 0.2, 0.42);
  glints(ctx, rnd, null, 326, 468, 412, 520, 24, ['#ffe1d6', '#ffc5b6', '#fff0e6'], 0.5, 1.8);

  // dark clotted trickle from the left nostril to the upper lip
  runnel(ctx, rnd, 344, 512, 44, 3.2);
  clot(ctx, rnd, 362, 528, 12, 6);
  clot(ctx, rnd, 392, 520, 8, 5);
  runnel(ctx, rnd, 396, 524, 26, 2.4);
}

/* ── mouth, tongue, gums, teeth, saliva, gore ──────────────────────── */

function drawMouth(ctx, rnd) {
  const mouthPts = jag([[236, 590], [266, 560], [318, 548], [372, 555], [428, 550], [486, 556], [534, 572], [554, 604], [541, 650], [516, 696], [478, 722], [426, 734], [372, 736], [322, 720], [282, 690], [250, 646]], rnd, 3.5, 10);
  const mouthP = smooth(mouthPts, true, 0.42);
  ctx.save();
  ctx.fillStyle = '#0c0505';
  ctx.fill(mouthP);
  ctx.clip(mouthP);
  // throat depth
  scatter(ctx, rnd, null, 150, 250, 554, 542, 730, ['#000000', '#0c0404', '#1a0707', '#260b0b', '#331010'], 4, 18, 0.2, 0.55);
  scatterEllipse(ctx, rnd, null, 90, 388, 640, 60, 58, ['#000000', '#080202', '#120505'], 4, 16, 0.3, 0.65);
  // wet palatal/uvula hints high in the dark
  scatterEllipse(ctx, rnd, null, 30, 392, 590, 46, 16, ['#4a1414', '#5e1b1a', '#341010'], 1.5, 5, 0.15, 0.35);

  // tongue: thick, wet, curling up from the floor of the mouth
  const tonguePts = [[320, 704], [334, 678], [364, 660], [402, 657], [440, 668], [466, 690], [464, 710], [438, 702], [402, 692], [366, 696], [340, 714]];
  const tongueP = smooth(tonguePts, true, 0.5);
  ctx.save();
  ctx.fillStyle = '#4e1112';
  ctx.fill(tongueP);
  ctx.clip(tongueP);
  scatter(ctx, rnd, null, 330, 318, 652, 470, 716, ['#8f2e2e', '#a83c3a', '#451012', '#7a2426', '#b9544c', '#5e181a', '#3a0c0e'], 1, 4.2, 0.16, 0.44);
  // central groove and muscle texture
  taperStroke(ctx, curvePts(384, 662, 388, 680, 376, 700, 10), 2.6, 1.2, '#300a0c', 0.62);
  for (let i = 0; i < 26; i++) {
    const y = rng(rnd, 664, 704), x0 = rng(rnd, 330, 400), ln = rng(rnd, 18, 54);
    taperStroke(ctx, curvePts(x0, y, x0 + ln * 0.5, y + rng(rnd, -5, 5), x0 + ln, y + rng(rnd, -6, 6), 8), rng(rnd, 0.7, 1.6), 0.3, rnd() < 0.5 ? '#3d0c0e' : '#c06a60', rng(rnd, 0.18, 0.4));
  }
  scatter(ctx, rnd, null, 140, 330, 660, 462, 710, ['#340b0d', '#451012', '#260809', '#200607'], 0.6, 2.2, 0.2, 0.48);
  // wet sheen blobs, small and broken up
  const sheen = [[380, 668, 15, 4, -0.15], [438, 680, 10, 3.4, 0.25], [352, 686, 7, 2.6, 0.1], [408, 678, 6, 2.4, 0.05]];
  for (const [sx, sy, srx, sry, rot] of sheen) {
    ctx.save();
    ctx.globalAlpha = 0.2 + rnd() * 0.12;
    ctx.fillStyle = '#d99b90';
    ctx.beginPath(); ctx.ellipse(sx, sy, srx, sry, rot, 0, TAU); ctx.fill();
    ctx.restore();
  }
  glints(ctx, rnd, null, 334, 662, 458, 704, 58, ['#ffece4', '#ffd0c2', '#ffb8a8'], 0.5, 1.9);
  ctx.restore();
  ctx.strokeStyle = 'rgba(22, 6, 6, 0.75)';
  ctx.lineWidth = 2.2;
  ctx.stroke(tongueP);

  // blackened, receding gums with ragged torn edges
  const gumPts = jag([[276, 568], [318, 554], [372, 560], [428, 556], [486, 562], [504, 580], [492, 594], [468, 582], [430, 590], [400, 580], [372, 590], [342, 580], [316, 590], [288, 584]], rnd, 2.2, 9);
  const gumU = smooth(gumPts, true, 0.4);
  ctx.fillStyle = '#220d0f';
  ctx.fill(gumU);
  ctx.save(); ctx.clip(gumU);
  scatter(ctx, rnd, null, 90, 276, 554, 504, 594, ['#150606', '#320f0f', '#481818', '#280a0b', '#581d1d', '#0e0404'], 1, 5, 0.25, 0.55);
  glints(ctx, rnd, null, 282, 560, 498, 590, 14, ['#ffd8ca', '#ffb9a8'], 0.5, 1.5);
  ctx.restore();
  const gumLpts = jag([[292, 712], [330, 722], [380, 728], [432, 724], [478, 712], [490, 698], [466, 704], [430, 712], [382, 714], [332, 706], [302, 698]], rnd, 2.2, 9);
  const gumL = smooth(gumLpts, true, 0.4);
  ctx.fillStyle = '#1e0b0d';
  ctx.fill(gumL);
  ctx.save(); ctx.clip(gumL);
  scatter(ctx, rnd, null, 90, 294, 698, 488, 730, ['#140606', '#2e0d0d', '#441616', '#22090a', '#0d0404'], 1, 5, 0.25, 0.55);
  glints(ctx, rnd, null, 298, 704, 484, 728, 12, ['#ffd8ca', '#ffb9a8'], 0.5, 1.5);
  ctx.restore();

  // uneven upper teeth: crooked, yellowed, chipped, with gaps and a broken stub
  const upperY = x => 566 + 14 * Math.pow((x - 388) / 105, 2);
  const upper = [
    [296, 23, 29, -0.16, '#b39e70'], [320, 19, 25, 0.08, '#a38c5c'], [342, 20, 33, -0.10, '#b8a377'],
    [363, 16, 27, 0.18, '#9c8555'], [382, 17, 19, -0.04, '#ad9666'],
    [412, 15, 34, -0.14, '#957e50'], [430, 21, 24, 0.16, '#b09a6c'], [452, 16, 31, -0.09, '#a18a5a'],
    [472, 19, 26, 0.2, '#b7a173'], [490, 14, 18, -0.18, '#988152']
  ];
  drawTooth(ctx, rnd, 397, upperY(397) + 2, 12, 9, 0.22, 1, '#7d6640', '#3f2a15');
  for (const [x, w, h, rot, col] of upper) {
    drawTooth(ctx, rnd, x, upperY(x) + (rnd() - 0.5) * 3, w, h, rot, 1, col, '#6f5a34');
  }
  // uneven lower teeth
  const lowerY = x => 716 - 6 * Math.pow((x - 386) / 95, 2);
  const lower = [
    [316, 18, 19, 0.14, '#a08a5c'], [336, 17, 22, -0.1, '#ac9668'], [356, 15, 15, 0.16, '#96804f'],
    [388, 17, 21, -0.08, '#aa9466'], [406, 19, 24, 0.12, '#9d8757'], [427, 15, 16, -0.16, '#b09a6c'],
    [445, 18, 22, 0.1, '#988254'], [464, 14, 15, -0.12, '#a48e60']
  ];
  for (const [x, w, h, rot, col] of lower) {
    drawTooth(ctx, rnd, x, lowerY(x) + (rnd() - 0.5) * 3, w, h, rot, -1, col, '#6d5833');
  }

  // translucent-red saliva and gore strands between the jaws
  const strands = [
    [[356, 588, 360, 646, 352, 704, 2.4], [338, 600, 330, 650, 340, 692, 1.4]],
    [[398, 592, 392, 642, 402, 690, 2.0], [412, 600, 420, 650, 410, 694, 1.2]],
    [[440, 596, 452, 650, 444, 704, 2.6], [468, 600, 482, 644, 470, 684, 1.3]],
    [[314, 606, 308, 650, 318, 690, 1.5]]
  ];
  for (const [x0, y0, cx, cy, x1, y1, w] of strands) {
    const pts = curvePts(x0, y0, cx + (rnd() - 0.5) * 10, cy, x1 + (rnd() - 0.5) * 8, y1, 16);
    taperStroke(ctx, pts.map(p => [p[0] + 0.6, p[1]]), w, w * 0.4, '#7a1d1c', 0.55);
    taperStroke(ctx, pts, w * 0.62, w * 0.22, '#f2b7aa', 0.5);
    taperStroke(ctx, pts.map(p => [p[0] - 0.4, p[1]]), Math.max(0.35, w * 0.2), 0.2, '#fff0e6', 0.62);
    // beads along the strand
    for (let i = 2; i < pts.length - 1; i += 3) {
      ctx.save();
      ctx.fillStyle = '#e9a698'; ctx.globalAlpha = 0.42 + rnd() * 0.25;
      ctx.beginPath(); ctx.ellipse(pts[i][0], pts[i][1], w * 0.42, w * 0.62, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
  // a hanging strand with a bead at the lower lip
  const hang = curvePts(468, 600, 484, 646, 478, 690, 14);
  taperStroke(ctx, hang.map(p => [p[0] + 0.7, p[1]]), 2.2, 0.8, '#3d0b0b', 0.6);
  taperStroke(ctx, hang, 1.4, 0.5, '#ffd8cb', 0.55);
  ctx.restore();

  // ragged torn cheek wounds: raw striated muscle exposed through shredded skin
  muscleBand(ctx, rnd, [[212, 548], [240, 526], [262, 544], [256, 584], [262, 632], [272, 686], [258, 704], [238, 654], [220, 600]], 0.2, 0.98, '#3f0f0f', 74, [212, 276, 524, 706]);
  muscleBand(ctx, rnd, [[522, 520], [558, 508], [590, 550], [578, 598], [562, 648], [556, 702], [532, 720], [514, 692], [526, 642], [520, 586]], 0.16, 0.99, '#430f11', 104, [514, 592, 506, 722]);

  // hanging necrotic skin flaps that partly cover the exposed cheek muscle
  const flapL = smooth([[206, 540], [236, 520], [254, 540], [242, 576], [232, 610], [224, 584], [212, 562]], true, 0.42);
  ctx.save(); ctx.fillStyle = '#6f6356'; ctx.fill(flapL); ctx.clip(flapL);
  scatter(ctx, rnd, null, 70, 204, 518, 256, 612, ['#8f826b', '#63574c', '#4b393d', '#9c8c75', '#352828', '#58414c'], 1, 6, 0.16, 0.45);
  scatter(ctx, rnd, null, 26, 204, 560, 250, 612, ['#3a1412', '#5a1a16', '#2a0d0c'], 1, 4, 0.2, 0.45);
  ctx.restore();
  taperStroke(ctx, smooth([[208, 542], [236, 523], [253, 542], [242, 576]], false, 0.4), 2.4, 1.0, 'rgba(20, 12, 12, 0.75)', 0.8);

  const flapR = smooth([[548, 510], [588, 524], [598, 560], [580, 586], [562, 566], [552, 540]], true, 0.42);
  ctx.save(); ctx.fillStyle = '#695d51'; ctx.fill(flapR); ctx.clip(flapR);
  scatter(ctx, rnd, null, 70, 546, 506, 600, 590, ['#8a7d68', '#5e5248', '#47363a', '#968770', '#332626', '#543d48'], 1, 6, 0.16, 0.45);
  scatter(ctx, rnd, null, 26, 552, 548, 598, 590, ['#3a1412', '#5a1a16', '#2a0d0c'], 1, 4, 0.2, 0.45);
  ctx.restore();
  taperStroke(ctx, smooth([[550, 512], [588, 526], [597, 560], [580, 585]], false, 0.4), 2.4, 1.0, 'rgba(20, 12, 12, 0.75)', 0.8);

  // shredded lip remnants: small ragged tags at the mouth corners, not a clean band
  muscleBand(ctx, rnd, [[282, 552], [310, 542], [322, 554], [306, 566], [318, 578], [292, 574], [284, 564]], 1, 0.12, '#430f10', 26, [280, 324, 540, 580]);
  muscleBand(ctx, rnd, [[456, 546], [486, 552], [504, 566], [490, 578], [468, 572], [450, 560]], 1, 0.12, '#430f10', 22, [448, 506, 544, 580]);
  muscleBand(ctx, rnd, [[300, 722], [334, 736], [362, 742], [348, 752], [318, 746], [296, 732]], 1, 0.15, '#3f0e0f', 22, [294, 364, 718, 754]);
  muscleBand(ctx, rnd, [[418, 742], [452, 738], [480, 722], [490, 708], [472, 722], [444, 738]], 1, 0.12, '#3f0e0f', 18, [414, 492, 704, 750]);

  // dark crevices and clotted blood in the corners
  clot(ctx, rnd, 240, 594, 14, 19);
  clot(ctx, rnd, 548, 602, 15, 18);
  clot(ctx, rnd, 278, 694, 11, 9);
  clot(ctx, rnd, 522, 700, 12, 10);
  runnel(ctx, rnd, 246, 612, 84, 4.2);
  runnel(ctx, rnd, 534, 620, 72, 3.8);
  runnel(ctx, rnd, 304, 740, 46, 3.0);
  runnel(ctx, rnd, 470, 738, 58, 3.4);
  // webbed gore / serum between lips and cheek wounds
  const webs = [
    [[256, 560, 268, 592, 292, 574, 1.6], [520, 548, 536, 580, 514, 592, 1.7], [488, 566, 500, 590, 486, 604, 1.3]],
    [[330, 548, 344, 566, 330, 588, 1.2], [452, 552, 466, 574, 448, 592, 1.3]]
  ];
  for (const [x0, y0, cx, cy, x1, y1, w] of webs) {
    const pts = curvePts(x0, y0, cx, cy, x1, y1, 10);
    taperStroke(ctx, pts.map(p => [p[0] + 0.5, p[1]]), w * 1.2, w * 0.5, '#5e1313', 0.55);
    taperStroke(ctx, pts, w * 0.6, w * 0.25, '#ffcfc2', 0.5);
  }
  glints(ctx, rnd, null, 224, 540, 580, 744, 70, ['#ffe6dc', '#ffc6b6', '#fff2ea'], 0.5, 1.7);
}

/* ── forehead wound and slashes ────────────────────────────────────── */

function drawForeheadWound(ctx, rnd) {
  // torn dermis ring around the exposed skull: dark raw tissue, ragged edges
  muscleBand(ctx, rnd, [[352, 156], [400, 124], [462, 130], [514, 166], [544, 222], [552, 282], [528, 314], [490, 290], [470, 246], [430, 224], [392, 210], [366, 186]], 0.62, 0.78, '#371010', 88, [348, 556, 118, 320]);
  // coagulated dark bed and grime smear around the tear
  scatterEllipse(ctx, rnd, null, 170, 452, 222, 92, 76, ['#220a0a', '#341010', '#46201a', '#180707', '#3e1612', '#30201a'], 2.5, 11, 0.16, 0.4);
  // torn skin flaps hanging into the wound so the raw ring is broken up, not a clean red patch
  const woundFlaps = [
    { p: [[346, 164], [372, 140], [400, 130], [388, 154], [364, 176]], c: '#7f735f' },
    { p: [[522, 298], [552, 284], [552, 314], [530, 330], [508, 316]], c: '#6f6454' },
    { p: [[522, 158], [548, 178], [558, 208], [534, 198], [512, 178]], c: '#756a58' },
    { p: [[352, 206], [382, 198], [400, 210], [380, 224], [358, 222]], c: '#887b66' },
    { p: [[498, 286], [530, 280], [522, 306], [494, 304]], c: '#746a58' }
  ];
  for (const f of woundFlaps) {
    const fp = smooth(f.p, true, 0.4);
    ctx.save(); ctx.fillStyle = f.c; ctx.fill(fp); ctx.clip(fp);
    scatter(ctx, rnd, null, 46, 344, 126, 560, 332, ['#9a8c76', '#6a5d52', '#4e3d3f', '#a6967d', '#3a2c2c', '#5a424c'], 1, 6, 0.16, 0.44);
    scatter(ctx, rnd, null, 20, 344, 126, 560, 330, ['#3a1412', '#5a1a16', '#2a0d0c', '#7a3a2a'], 1, 4.5, 0.2, 0.46);
    ctx.restore();
    taperStroke(ctx, smooth(f.p, true, 0.4), 2.2, 0.9, 'rgba(18, 10, 10, 0.78)', 0.8);
  }

  // exposed bruised skull plate: smaller, jagged, dirty, stained with dried blood
  const bx = 456, by = 224, rotB = 0.42;
  const bonePts = [];
  const boneN = 26;
  for (let i = 0; i < boneN; i++) {
    const a = (i / boneN) * TAU;
    const lobe = 1 + (i % 3 === 0 ? 0.12 : 0) + (rnd() - 0.5) * 0.46;
    const lx = Math.cos(a) * 45 * lobe, ly = Math.sin(a) * 27 * lobe;
    bonePts.push([bx + lx * Math.cos(rotB) - ly * Math.sin(rotB), by + lx * Math.sin(rotB) + ly * Math.cos(rotB)]);
  }
  const boneP = smooth(bonePts, true, 0.35);
  ctx.save();
  ctx.fillStyle = '#98866a';
  ctx.fill(boneP);
  ctx.clip(boneP);
  scatter(ctx, rnd, null, 170, 404, 182, 512, 268, ['#bfae8e', '#8a7658', '#6a563e', '#c9b99a', '#7c6a52', '#584738', '#9f8a6a', '#b39e7c', '#4e3d2c'], 1, 8, 0.14, 0.42);
  // dried blood and clotted stains soaked into the bone
  scatter(ctx, rnd, null, 110, 404, 182, 512, 268, ['#5e2a1e', '#42201a', '#7a2c22', '#2e1913', '#330d0c', '#4e1512'], 0.8, 4.2, 0.2, 0.52);
  // hairline cracks across the bone
  for (let i = 0; i < 8; i++) {
    const sx = rng(rnd, 416, 486), sy = rng(rnd, 194, 248);
    const ang = rng(rnd, -0.7, 1.3);
    const ln = rng(rnd, 18, 44);
    const pts = [[sx, sy]];
    let a = ang, px = sx, py = sy;
    const segs = 4;
    for (let s = 0; s < segs; s++) {
      a += (rnd() - 0.5) * 1.0;
      px += Math.cos(a) * ln / segs; py += Math.sin(a) * ln / segs;
      pts.push([px, py]);
    }
    taperStroke(ctx, pts.map(p => [p[0] + 0.9, p[1] + 0.8]), 1.5, 0.4, 'rgba(214, 196, 164, 0.32)', 0.6);
    taperStroke(ctx, pts, 1.9, 0.5, '#2a1c12', 0.8);
  }
  // porous pits
  scatter(ctx, rnd, null, 60, 408, 190, 506, 262, ['#4a3a2a', '#2e2218', '#5e4c38', '#1e140e'], 0.5, 2.0, 0.3, 0.62);
  glints(ctx, rnd, null, 408, 192, 508, 266, 18, ['#fff0d6', '#ffe2c2', '#f2cdaa'], 0.5, 1.8);
  ctx.restore();
  // dark raw rim + weeping tissue line; inner edge shadow so the bone sits inside the wound
  ctx.save();
  ctx.strokeStyle = 'rgba(14, 5, 5, 0.8)'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke(boneP);
  ctx.strokeStyle = '#330b0b'; ctx.lineWidth = 3.6; ctx.stroke(boneP);
  ctx.strokeStyle = 'rgba(148, 46, 38, 0.55)'; ctx.lineWidth = 1.6; ctx.stroke(boneP);
  ctx.restore();
  glints(ctx, rnd, null, 400, 188, 520, 280, 20, ['#ffe2d8', '#ffc4b4', '#fff2ea'], 0.5, 1.6);

  // coagulated dark tissue clumps on the wound edges
  clot(ctx, rnd, 392, 148, 16, 9);
  clot(ctx, rnd, 512, 160, 11, 8);
  clot(ctx, rnd, 540, 264, 10, 14);
  clot(ctx, rnd, 436, 208, 13, 8);
  clot(ctx, rnd, 488, 264, 12, 9);
  clot(ctx, rnd, 408, 176, 10, 7);
  clot(ctx, rnd, 506, 208, 9, 7);
  clot(ctx, rnd, 470, 250, 12, 8);

  // jagged secondary tears running off the wound
  const cracks = [
    [[382, 190], [398, 222], [402, 252]],
    [[504, 290], [508, 318], [494, 342]],
    [[524, 236], [540, 262], [542, 302]],
    [[430, 230], [420, 258], [404, 284]]
  ];
  for (const c of cracks) {
    const pts = jag(c, rnd, 2.2, 7);
    taperStroke(ctx, pts.map(p => [p[0] + 0.9, p[1] + 0.7]), 4.2, 1.4, '#4e0d0d', 0.72);
    taperStroke(ctx, pts, 2.6, 0.8, '#7f1a18', 0.82);
    taperStroke(ctx, pts.map(p => [p[0] - 0.5, p[1]]), 0.8, 0.3, '#ffcdbf', 0.35);
  }

  // arterial and serum runnels down the brow and temple
  runnel(ctx, rnd, 498, 292, 108, 4.2);
  runnel(ctx, rnd, 432, 262, 148, 3.4);
  runnel(ctx, rnd, 540, 296, 94, 3.6);
  runnel(ctx, rnd, 464, 274, 70, 2.6);
  clot(ctx, rnd, 432, 414, 6, 8);
  clot(ctx, rnd, 543, 394, 7, 9);
}

function drawSlashes(ctx, rnd) {
  const cut = (anchors, w, extra) => {
    const pts = jag(anchors, rnd, 2.0, 6);
    taperStroke(ctx, pts.map(p => [p[0] + 1.1, p[1] + 0.9]), w * 1.7, w * 0.7, 'rgba(214, 190, 168, 0.28)', 0.5);
    taperStroke(ctx, pts.map(p => [p[0] + 0.7, p[1] + 0.5]), w * 1.35, w * 0.6, '#240909', 0.85);
    taperStroke(ctx, pts, w, w * 0.42, '#711616', 0.9);
    taperStroke(ctx, pts.map(p => [p[0] - 0.4, p[1] - 0.3]), Math.max(0.6, w * 0.3), 0.4, '#c14a40', 0.5);
    // crusted edges and serum glints
    ctx.save();
    ctx.globalAlpha = 0.8;
    for (let i = 0; i < pts.length; i++) {
      const [x, y] = pts[i];
      scatter(ctx, rnd, null, 4, x - w * 0.9, y - w * 0.8, x + w * 0.9, y + w * 0.8, ['#3a0a0a', '#571010', '#8a2420', '#2a0808'], 0.7, Math.max(1.4, w * 0.36), 0.3, 0.62);
    }
    ctx.restore();
    glints(ctx, rnd, null, Math.min(...anchors.map(a => a[0])) - w, Math.min(...anchors.map(a => a[1])) - w, Math.max(...anchors.map(a => a[0])) + w, Math.max(...anchors.map(a => a[1])) + w, 12 + (extra || 0), ['#ffe2d8', '#ffc5b6'], 0.5, 1.6);
    // exposed raw tissue beads inside the cut
    const mid = pts[(pts.length / 2) | 0];
    scatter(ctx, rnd, null, 18, mid[0] - w * 1.4, mid[1] - w * 3, mid[0] + w * 1.4, mid[1] + w * 3, ['#a8342c', '#d06a5c', '#e59a8c', '#6f1717'], 1, 3.8, 0.25, 0.55);
    return pts;
  };

  // deep left brow slash
  cut([[248, 314], [286, 332], [322, 344], [346, 356]], 4.6, 6);
  clot(ctx, rnd, 250, 314, 9, 8);
  runnel(ctx, rnd, 304, 344, 96, 3.4);
  clot(ctx, rnd, 302, 444, 7, 10);
  runnel(ctx, rnd, 262, 332, 62, 2.8);

  // right brow cut above the torn socket
  cut([[450, 336], [484, 346], [518, 362]], 3.6, 2);
  runnel(ctx, rnd, 474, 352, 54, 2.6);

  // left cheek slash
  cut([[220, 482], [236, 516], [250, 552], [264, 586]], 4.0, 4);
  clot(ctx, rnd, 264, 588, 8, 10);
  runnel(ctx, rnd, 240, 520, 78, 2.8);

  // right cheek slash beside the torn cheek
  cut([[560, 548], [574, 586], [568, 628], [556, 660]], 3.8, 2);
  runnel(ctx, rnd, 568, 600, 86, 3.2);

  // jaw / chin ragged cut
  cut([[330, 766], [372, 780], [416, 782]], 3.4, 2);
  runnel(ctx, rnd, 372, 780, 56, 2.8);
  runnel(ctx, rnd, 414, 782, 44, 2.4);

  // deep neck slash
  const neckPts = jag([[434, 772], [468, 804], [498, 842], [524, 884]], rnd, 3, 8);
  muscleBand(ctx, rnd, [[424, 764], [456, 774], [500, 806], [540, 850], [548, 900], [522, 910], [492, 862], [458, 826], [424, 796]], 0.72, 0.9, '#4a1010', 92, [420, 552, 760, 916]);
  taperStroke(ctx, neckPts, 7, 3.2, '#1f0808', 0.88);
  taperStroke(ctx, neckPts.map(p => [p[0] - 0.6, p[1] - 0.4]), 2.6, 1.0, '#a8342c', 0.62);
  runnel(ctx, rnd, 494, 846, 92, 4.2);
  runnel(ctx, rnd, 460, 812, 84, 3.2);
  clot(ctx, rnd, 524, 890, 9, 11);
}

/* ── hair, skin detail, background, bust ───────────────────────────── */

function drawHair(ctx, rnd) {
  const cols = ['#7c766c', '#5e5952', '#948d80', '#454039', '#a59d8f', '#332f2b', '#6a645b'];
  const darkCols = ['#2c2926', '#3a3631', '#221f1d', '#45403a', '#4e4942'];
  // one greasy clump: strands start together and droop down with gravity
  const clump = (x, y, dir, len, n, spread, wMul) => {
    for (let j = 0; j < n; j++) {
      const px = x + rng(rnd, -5, 5), py = y + rng(rnd, -2, 6);
      const d0 = dir * 0.45 + (Math.PI / 2) * 0.55 + (rnd() - 0.5) * spread;
      hairStrand(ctx, rnd, px + 1.5, py + 2, d0 + 0.05, len * rng(rnd, 0.7, 1.0), darkCols, wMul * 1.2);
      hairStrand(ctx, rnd, px, py, d0, len * rng(rnd, 0.75, 1.05), cols, wMul);
    }
  };
  // crown: sparse greasy wisps that quickly fall to the sides (no spiky halo)
  for (let i = 0; i < 46; i++) {
    const a = Math.PI + rnd() * Math.PI;
    const rx = 190, ry = 184;
    const x = 390 + Math.cos(a) * rx * rng(rnd, 0.93, 1.04);
    const y = 306 + Math.sin(a) * ry * rng(rnd, 0.9, 1.02);
    const side = x < 380 ? -1 : 1;
    const dir = side < 0 ? -0.35 + rng(rnd, -0.35, 0.3) : Math.PI + 0.35 + rng(rnd, -0.3, 0.35);
    const len = rng(rnd, 28, 68) + Math.abs(x - 390) * 0.26;
    hairStrand(ctx, rnd, x + 1.5, y + 2, dir * 0.5 + (Math.PI / 2) * 0.5, len * 0.8, darkCols, 1.1);
    hairStrand(ctx, rnd, x, y, dir, len, cols, 0.85);
  }
  // greasy scalp hair rooted inside the crown line, hanging down over the brow and temples
  for (let i = 0; i < 32; i++) {
    const a = Math.PI + (0.08 + rnd() * 0.84) * Math.PI; // left temple over the crown to right temple
    const x = 390 + Math.cos(a) * 190 * rng(rnd, 0.8, 0.98);
    const y = 306 + Math.sin(a) * 184 * rng(rnd, 0.78, 0.97);
    const side = (x - 390) / 130;
    const dir = Math.PI / 2 + side * 0.55 + (rnd() - 0.5) * 0.55;
    const len = rng(rnd, 34, 92);
    hairStrand(ctx, rnd, x + 1.5, y + 2, dir + 0.05, len * 0.85, darkCols, 1.15);
    hairStrand(ctx, rnd, x, y, dir, len, ['#8f887b', '#a8a092', '#6f6a61', '#bdb4a4', '#57524c'], 0.95);
  }
  // left side: visible strands lying along the temple and cheek edge
  for (let i = 0; i < 16; i++) {
    const y = rng(rnd, 260, 480);
    const x = 150 + (y - 260) * 0.05 + rng(rnd, -8, 6);
    hairStrand(ctx, rnd, x, y, Math.PI / 2 + rng(rnd, -0.22, 0.18), rng(rnd, 70, 160), ['#8a8478', '#6a6a63', '#9f9789', '#514d48'], 0.9);
  }
  // left side: clumps clinging to the temple and falling along the cheek
  for (let i = 0; i < 26; i++) {
    const y = rng(rnd, 250, 470);
    const x = 168 + (y - 250) * 0.08 + rng(rnd, -12, 8);
    clump(x, y, Math.PI / 2 + rng(rnd, -0.25, 0.2), rng(rnd, 60, 150), 3, 0.4, 0.85);
  }
  // right side: thin strands over the ear and hanging past the jaw into the dark
  for (let i = 0; i < 34; i++) {
    const y = rng(rnd, 230, 520);
    const x = 574 + Math.sin((y - 230) / 300 * 2.2) * 22 + rng(rnd, -14, 16);
    clump(x, y, Math.PI / 2 + rng(rnd, -0.3, 0.25), rng(rnd, 70, 185), 3, 0.45, 0.85);
  }
  // a few stray greasy strands fallen across the brow
  for (let i = 0; i < 9; i++) {
    const x = rng(rnd, 250, 460), y = rng(rnd, 170, 250);
    hairStrand(ctx, rnd, x, y, rng(rnd, 0.5, 1.15), rng(rnd, 46, 100), cols, 0.7);
  }
}

function drawSkinDetail(ctx, rnd, faceP) {
  ctx.save();
  ctx.clip(faceP);
  // forehead creases: broken, wavy, irregular (not wood grain)
  for (let i = 0; i < 11; i++) {
    const y0 = 180 + i * 12 + rng(rnd, -4, 4);
    const xa = 236 + rng(rnd, 0, 34), xb = 520 - rng(rnd, 0, 44);
    const gapAt = rng(rnd, 0.25, 0.75), gapW = rng(rnd, 0.06, 0.16);
    let pts = [];
    for (let s = 0; s <= 16; s++) {
      const t = s / 16;
      if (Math.abs(t - gapAt) < gapW) {
        if (pts.length > 2) { taperStroke(ctx, pts, rng(rnd, 1.2, 2.4), 0.6, 'rgba(26, 18, 16, 0.34)', 0.7); }
        pts = [];
        continue;
      }
      pts.push([xa + (xb - xa) * t, y0 + Math.sin(t * 7 + i) * 5 + (rnd() - 0.5) * 4]);
    }
    if (pts.length > 2) {
      taperStroke(ctx, pts.map(p => [p[0], p[1] - 1.1]), 1.6, 0.8, 'rgba(226, 208, 180, 0.14)', 0.6);
      taperStroke(ctx, pts, rng(rnd, 1.3, 2.3), 0.6, 'rgba(26, 18, 16, 0.34)', 0.75);
    }
  }
  // fine cross-hatched micro wrinkles around the temples and cheeks
  for (let i = 0; i < 26; i++) {
    const x = rng(rnd, 190, 580), y = rng(rnd, 250, 700);
    const a = rng(rnd, -0.5, 0.5) + (x > 430 ? 0.4 : -0.3);
    const ln = rng(rnd, 6, 16);
    taperStroke(ctx, [[x, y], [x + Math.cos(a) * ln, y + Math.sin(a) * ln + rng(rnd, -2, 2)]], 1.2, 0.4, 'rgba(22, 15, 14, 0.32)', 0.7);
  }
  // glabella furrows between the brows
  for (let i = 0; i < 6; i++) {
    const x = 360 + i * 7 + rng(rnd, -2, 2);
    taperStroke(ctx, [[x, 330 + rng(rnd, -6, 6)], [x - 3 + rng(rnd, -3, 3), 362], [x + (rng(rnd, -4, 4)), 392]], 2.2, 0.9, 'rgba(24, 15, 14, 0.5)', 0.75);
  }
  // crow's feet and bags under the left eye
  for (let i = 0; i < 6; i++) {
    const ang = -0.5 + i * 0.18;
    taperStroke(ctx, [[232, 390], [232 - Math.cos(ang) * 18, 390 - Math.sin(ang) * 14]], 1.8, 0.6, 'rgba(24, 15, 14, 0.5)', 0.7);
  }
  taperStroke(ctx, curvePts(234, 424, 280, 444, 330, 428, 10), 3.2, 1.2, 'rgba(26, 16, 15, 0.55)', 0.75);
  taperStroke(ctx, curvePts(236, 421, 280, 440, 328, 425, 10), 1.2, 0.5, 'rgba(214, 198, 172, 0.2)', 0.6);
  // nasolabial folds down to the torn mouth corners
  taperStroke(ctx, curvePts(318, 492, 288, 532, 252, 588, 12), 4.6, 2.0, 'rgba(24, 14, 13, 0.55)', 0.8);
  taperStroke(ctx, curvePts(314, 490, 284, 530, 248, 586, 12), 1.4, 0.7, 'rgba(216, 198, 170, 0.18)', 0.55);
  taperStroke(ctx, curvePts(414, 492, 468, 520, 528, 560, 12), 4.4, 2.0, 'rgba(22, 13, 13, 0.5)', 0.75);
  // torso / jaw creases under the right cheek
  taperStroke(ctx, curvePts(520, 560, 544, 620, 536, 690, 10), 3.4, 1.2, 'rgba(24, 14, 14, 0.5)', 0.75);
  // cheekbone pale highlight dabs (left)
  scatterEllipse(ctx, rnd, null, 80, 232, 448, 36, 22, ['#cabb9e', '#d6c8aa', '#b3a58c', '#e0d2b4'], 1, 5, 0.12, 0.34);
  // gaunt hollow shadows beneath both cheekbones and at the temples
  scatterEllipse(ctx, rnd, null, 130, 262, 520, 34, 52, ['#2c1e21', '#3a2a2e', '#4b3340', '#241817', '#4a3a37'], 2, 10, 0.1, 0.3);
  scatterEllipse(ctx, rnd, null, 170, 534, 548, 48, 86, ['#261a1e', '#3a2530', '#4a3040', '#1c1414', '#33262a'], 2, 12, 0.12, 0.34);
  scatterEllipse(ctx, rnd, null, 120, 202, 318, 20, 46, ['#2b1d22', '#3d2a33', '#1f1518', '#4a3441'], 2, 10, 0.12, 0.34);
  scatterEllipse(ctx, rnd, null, 120, 572, 330, 22, 52, ['#2a1c22', '#3c2833', '#1f1518', '#463040'], 2, 10, 0.12, 0.34);
  // dark age spots and bruising
  scatter(ctx, rnd, null, 46, 210, 210, 550, 700, ['#4a3a30', '#3d2a2c', '#5a4034', '#54394a', '#2c2220'], 2, 7, 0.16, 0.36);
  scatter(ctx, rnd, null, 240, 190, 150, 580, 720, ['#6d6a54', '#5b5f4d', '#7f7a66', '#4b4a3c'], 2, 9, 0.07, 0.18);
  // dark tortuous veins under the skin
  const veinCols = ['rgba(54, 40, 62, 0.5)', 'rgba(44, 48, 58, 0.42)', 'rgba(72, 38, 56, 0.46)'];
  for (let i = 0; i < 14; i++) {
    let x = rng(rnd, 200, 570), y = rng(rnd, 180, 700);
    const pts = [[x, y]];
    let a = rng(rnd, 0, TAU);
    const segs = 5 + ((rnd() * 5) | 0);
    for (let s = 0; s < segs; s++) {
      a += (rnd() - 0.5) * 1.5;
      x += Math.cos(a) * rng(rnd, 6, 15);
      y += Math.sin(a) * rng(rnd, 6, 15);
      pts.push([x, y]);
    }
    taperStroke(ctx, pts, rng(rnd, 0.7, 1.4), 0.4, pick(rnd, veinCols), rng(rnd, 0.5, 0.8));
  }
  ctx.restore();
}

function drawBust(ctx, rnd) {
  const bodyPts = [[276, 690], [512, 690], [552, 780], [634, 842], [736, 890], [820, 940], [850, 1000], [-50, 1000], [-24, 950], [56, 900], [148, 852], [228, 790]];
  const bodyP = smooth(bodyPts, true, 0.5);
  ctx.save();
  ctx.fillStyle = '#2b2521';
  ctx.fill(bodyP);
  ctx.clip(bodyP);
  // mottled neck and shoulder skin
  scatter(ctx, rnd, null, 460, 20, 700, 840, 980, ['#3f362f', '#4c4036', '#302828', '#4e3a46', '#362d28', '#57493c', '#5c4c45', '#241d1c'], 4, 24, 0.1, 0.3);
  scatterEllipse(ctx, rnd, null, 180, 330, 790, 90, 130, ['#8a7c69', '#9a8a74', '#7a6c5c', '#a89680', '#6f6052'], 3, 14, 0.1, 0.3);
  scatterEllipse(ctx, rnd, null, 170, 520, 880, 130, 90, ['#3d2a34', '#4c2c3c', '#2c1f24', '#5c3a4a', '#241a1c'], 3, 16, 0.1, 0.3);
  // sternocleidomastoid tendons and throat cords
  const tendons = [
    [[508, 724], [504, 792], [482, 864], [444, 932]],
    [[358, 742], [368, 810], [392, 880], [436, 944]],
    [[420, 752], [428, 820], [446, 884], [470, 944]]
  ];
  for (const t of tendons) {
    const pts = curvePts(t[0][0], t[0][1], t[1][0], t[1][1], t[2][0], t[2][1], 12).concat(curvePts(t[2][0], t[2][1], t[3][0], t[3][1], t[3][0], t[3][1], 4));
    taperStroke(ctx, pts.map(p => [p[0] + 4, p[1]]), 8, 3, 'rgba(22, 14, 14, 0.5)', 0.75);
    taperStroke(ctx, pts, 2.6, 1.2, 'rgba(196, 176, 148, 0.24)', 0.65);
  }
  // collarbone hints
  taperStroke(ctx, curvePts(188, 902, 280, 872, 372, 900, 12), 7, 2.5, 'rgba(200, 182, 152, 0.26)', 0.6);
  taperStroke(ctx, curvePts(440, 904, 530, 880, 636, 910, 12), 7, 2.5, 'rgba(200, 182, 152, 0.2)', 0.55);
  taperStroke(ctx, curvePts(190, 910, 282, 880, 372, 908, 12), 5, 2, 'rgba(20, 12, 12, 0.55)', 0.7);
  taperStroke(ctx, curvePts(442, 912, 532, 888, 638, 918, 12), 5, 2, 'rgba(20, 12, 12, 0.55)', 0.7);
  // bruising & grime
  scatter(ctx, rnd, null, 80, 90, 880, 720, 980, ['#2c1d24', '#3c2530', '#1c1418', '#4a2c3c'], 4, 18, 0.12, 0.32);
  scatter(ctx, rnd, null, 160, 80, 900, 740, 980, ['#0a0808', '#141010', '#050505'], 6, 24, 0.16, 0.4);
  // neck creases
  for (let i = 0; i < 5; i++) {
    taperStroke(ctx, curvePts(310 - i * 6, 790 + i * 16, 400, 812 + i * 18, 500 + i * 8, 792 + i * 14, 10), 2.6, 1.2, 'rgba(20, 13, 13, 0.45)', 0.7);
  }
  ctx.restore();
}

/* ── background + atmosphere ───────────────────────────────────────── */

function drawBackground(ctx) {
  ctx.fillStyle = '#050505';
  ctx.fillRect(0, 0, W, H);
}

// Raised lumps and welts: tactile prosthetic skin relief (paired shadow + lit side dabs).
function drawNodules(ctx, rnd, clipP) {
  ctx.save();
  ctx.clip(clipP);
  const spots = [
    [270, 236, 60, 30, 9], [238, 300, 22, 40, 6], [300, 190, 50, 16, 7], [224, 420, 34, 34, 7],
    [238, 500, 26, 34, 6], [330, 732, 40, 16, 6], [456, 770, 40, 16, 6], [548, 330, 26, 44, 7],
    [566, 470, 22, 34, 6], [548, 590, 20, 30, 6], [312, 778, 40, 14, 5]
  ];
  for (const [cx, cy, rx, ry, n] of spots) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd());
      const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
      const r = rng(rnd, 5, 12);
      ctx.globalAlpha = rng(rnd, 0.1, 0.26);
      ctx.fillStyle = '#1c1414';
      ctx.beginPath(); ctx.ellipse(x + r * 0.35, y + r * 0.45, r, r * 0.8, rnd() * TAU, 0, TAU); ctx.fill();
      ctx.globalAlpha = rng(rnd, 0.08, 0.2);
      ctx.fillStyle = pick(rnd, ['#c7b596', '#b7a488', '#d2c1a0', '#a3937a']);
      ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.35, r * 0.72, r * 0.55, rnd() * TAU, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

function drawCreepingShadows(ctx, rnd) {
  // irregular black dabs that pull the bust into the surrounding darkness: bottom, sides, crown.
  ctx.save();
  ctx.fillStyle = '#050505';
  for (let y = 800; y < 1000; y += 4) {
    const t = Math.min(1, (y - 800) / 150);
    const alpha = Math.min(1, Math.pow(t, 1.35) * 1.3);
    for (let x = -70; x <= 870; x += 6) {
      const r = rng(rnd, 14, 28);
      ctx.globalAlpha = Math.min(1, alpha * rng(rnd, 0.82, 1.15));
      ctx.beginPath();
      ctx.ellipse(x + rng(rnd, -4, 4), y + rng(rnd, -3, 3), r, r * rng(rnd, 0.6, 1.2), rnd() * TAU, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.fillRect(-100, 956, W + 200, H - 956 + 100);
  // side occlusion dabs
  ctx.globalAlpha = 0.36;
  for (let i = 0; i < 170; i++) {
    const side = rnd() < 0.5 ? 0 : 1;
    const x = side ? rng(rnd, 676, 800) : rng(rnd, 0, 124);
    const y = rng(rnd, 80, 980);
    const r = rng(rnd, 14, 34);
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * rng(rnd, 0.6, 1.3), rnd() * TAU, 0, TAU);
    ctx.fill();
  }
  // crown top occlusion
  for (let i = 0; i < 90; i++) {
    const x = rng(rnd, 90, 710), y = rng(rnd, 0, 120);
    const r = rng(rnd, 12, 30);
    ctx.globalAlpha = rng(rnd, 0.16, 0.5);
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * rng(rnd, 0.6, 1.2), rnd() * TAU, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawFilmGrain(ctx, rnd) {
  ctx.save();
  // sparse speckle only over the lit studio area; corners stay pitch black
  for (let i = 0; i < 5200; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd());
    const x = 400 + Math.cos(a) * 360 * d, y = 470 + Math.sin(a) * 470 * d;
    ctx.globalAlpha = rng(rnd, 0.025, 0.085);
    ctx.fillStyle = rnd() < 0.55 ? '#cfc8bc' : '#000000';
    const r = rng(rnd, 0.4, 1.0);
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();
}

/* ── full paint pass ───────────────────────────────────────────────── */

function paintScene(ctx) {
  const rnd = mulberry32(0x5EEDBEEF);
  drawBackground(ctx);

  // gentle head tilt, everything below shares it so neck and jaw stay connected
  ctx.save();
  ctx.translate(396, 540);
  ctx.rotate(-0.042);
  ctx.translate(-396, -540);
  // push the bust a little larger in frame so it dominates the loading screen
  ctx.translate(400, 540);
  ctx.scale(1.1, 1.1);
  ctx.translate(-400, -540);

  drawBust(ctx, rnd);

  // ear behind the cheek edge (viewer right)
  const earPts = [[586, 356], [616, 342], [644, 362], [652, 402], [644, 452], [626, 494], [602, 524], [584, 512], [590, 474], [598, 432], [592, 392]];
  const earP = smooth(earPts, true, 0.5);
  ctx.save();
  ctx.fillStyle = '#6f6257';
  ctx.fill(earP);
  ctx.clip(earP);
  scatter(ctx, rnd, null, 90, 582, 342, 654, 526, ['#8a7c69', '#6a5a50', '#57433f', '#4c3441', '#9a8a76', '#3a2b2c'], 2, 9, 0.14, 0.4);
  // helix folds and inner canal
  taperStroke(ctx, curvePts(600, 366, 640, 374, 634, 448, 12), 6, 3, 'rgba(28, 17, 16, 0.75)', 0.8);
  taperStroke(ctx, curvePts(592, 388, 616, 392, 624, 438, 10), 4.4, 2, 'rgba(26, 15, 15, 0.7)', 0.75);
  ctx.fillStyle = '#120b0b';
  ctx.beginPath(); ctx.ellipse(606, 448, 7, 11, -0.25, 0, TAU); ctx.fill();
  scatterEllipse(ctx, rnd, null, 26, 606, 446, 12, 16, ['#2a1c22', '#3c2833', '#160c10'], 1, 4, 0.2, 0.5);
  glints(ctx, rnd, null, 594, 356, 646, 442, 16, ['#ffe4d4', '#ffc7b6'], 0.5, 1.7);
  scatterEllipse(ctx, rnd, null, 30, 596, 502, 12, 18, ['#6f1717', '#8f2222', '#571010'], 1, 4, 0.2, 0.45);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(18, 11, 11, 0.85)';
  ctx.lineWidth = 3;
  ctx.stroke(earP);
  ctx.restore();

  // face silhouette
  const facePts = [[392, 108], [466, 116], [526, 148], [566, 200], [588, 266], [597, 336], [602, 406], [593, 472], [574, 538], [552, 604], [532, 668], [512, 724], [474, 764], [424, 788], [372, 786], [320, 762], [278, 726], [250, 670], [222, 608], [198, 542], [184, 474], [176, 398], [172, 326], [186, 254], [220, 188], [270, 138], [330, 114]];
  const faceP = smooth(facePts, true, 0.55);
  ctx.save();
  ctx.fillStyle = '#7d7361';
  ctx.fill(faceP);
  ctx.clip(faceP);

  const mottle = ['#8a8274', '#9a917f', '#7b7467', '#a99b83', '#6c665c', '#8f8478', '#b3a58c', '#5f5b50', '#a3927a', '#736c5f'];
  const bruise = ['#4b3c4d', '#5e4560', '#3d3145', '#554052', '#43303c', '#63485e'];
  const sick = ['#6a6a54', '#575a48', '#76755e', '#4e5040', '#66634e'];
  const pale = ['#b9aa8f', '#c6b698', '#a89a80', '#d2c2a2', '#bcae94'];
  const dark = ['#241b1a', '#2f2422', '#3a2b2a', '#1c1413', '#33262a', '#2a1f24'];

  // 1. broad organic mottling
  scatter(ctx, rnd, null, 340, 170, 108, 602, 790, mottle.concat(bruise, sick), 16, 62, 0.05, 0.16);
  // 2. key light from upper-left
  scatterEllipse(ctx, rnd, null, 190, 272, 286, 150, 190, pale.concat(['#c9b99a', '#d6c6a6']), 8, 30, 0.05, 0.15);
  scatterEllipse(ctx, rnd, null, 90, 236, 470, 34, 40, pale, 4, 16, 0.08, 0.2);
  scatterEllipse(ctx, rnd, null, 70, 388, 500, 44, 34, ['#c2b294', '#b3a58c', '#d2c3a4'], 4, 14, 0.06, 0.16);
  // 3. right side and lower hollows fall into shadow
  scatterEllipse(ctx, rnd, null, 230, 522, 520, 130, 230, dark.concat(bruise), 8, 28, 0.06, 0.18);
  scatterEllipse(ctx, rnd, null, 150, 400, 724, 140, 70, dark, 6, 20, 0.08, 0.2);
  // 4. medium mottled patches (bruised purple, sickly olive, sallow)
  scatter(ctx, rnd, null, 1250, 174, 110, 600, 786, mottle.concat(bruise, sick, pale), 2.5, 13, 0.07, 0.28);
  // 4b. stronger pale key-lit skin on the upper-left brow, cheekbone and nose bridge
  scatterEllipse(ctx, rnd, null, 150, 262, 272, 138, 160, ['#c2b08e', '#cdb994', '#b7a482', '#d6c29c', '#ad9878'], 7, 22, 0.05, 0.14);
  scatterEllipse(ctx, rnd, null, 80, 232, 458, 36, 34, ['#c4b291', '#d0bd99', '#b6a384'], 4, 14, 0.07, 0.17);
  // sallow, sickly warm flesh patches on the lit cheek and brow ridge
  scatterEllipse(ctx, rnd, null, 70, 300, 330, 110, 90, ['#b39a76', '#a88f6c', '#bda27c', '#9c8566'], 8, 24, 0.05, 0.14);
  // 4c. bruised purple / livid patches: left jaw, right temple, brow, neck
  scatterEllipse(ctx, rnd, null, 130, 236, 646, 40, 52, ['#4b3648', '#5c4058', '#3a2c40', '#684a62', '#33283a'], 4, 15, 0.1, 0.3);
  scatterEllipse(ctx, rnd, null, 120, 552, 326, 30, 58, ['#3f2e42', '#4e3650', '#33263a', '#5a3e5a'], 4, 14, 0.1, 0.3);
  scatterEllipse(ctx, rnd, null, 90, 300, 204, 50, 26, ['#5e4658', '#6b4c62', '#443544', '#7a5768'], 4, 13, 0.1, 0.28);
  scatterEllipse(ctx, rnd, null, 90, 380, 862, 60, 26, ['#463243', '#5a3c50', '#35283a', '#604058'], 4, 14, 0.12, 0.3);
  // 4d. dried blood / grime stain smeared around the mouth and chin
  scatterEllipse(ctx, rnd, null, 170, 386, 768, 112, 34, ['#3a1814', '#4c2019', '#2c1211', '#5a281e', '#3e1a1c'], 2, 11, 0.12, 0.34);
  scatterEllipse(ctx, rnd, null, 80, 300, 596, 50, 28, ['#3a1814', '#4c2019', '#2c1211'], 2, 9, 0.12, 0.32);
  scatterEllipse(ctx, rnd, null, 80, 496, 606, 52, 28, ['#2e1212', '#401a18', '#260e0e'], 2, 9, 0.12, 0.34);
  // 5. fine pore / stipple grain
  scatter(ctx, rnd, null, 5200, 172, 108, 602, 788, ['#3a2f2b', '#2a211f', '#4a3c36', '#1c1614', '#c9bca2', '#d8cbb0', '#6f6a5a', '#8a7f70'], 0.5, 2.0, 0.08, 0.4);
  // dense pores on the nose, cheeks and forehead
  scatter(ctx, rnd, null, 900, 350, 350, 420, 480, ['#2f2521', '#493b32', '#1e1715'], 0.5, 1.6, 0.15, 0.42);
  scatter(ctx, rnd, null, 700, 228, 430, 330, 560, ['#2f2521', '#493b32', '#1e1715'], 0.5, 1.6, 0.12, 0.38);
  scatter(ctx, rnd, null, 700, 470, 430, 566, 560, ['#1e1715', '#2f2521', '#3a2a33'], 0.5, 1.6, 0.12, 0.38);
  scatter(ctx, rnd, null, 800, 290, 150, 500, 300, ['#3a2f28', '#261e1b', '#4e3f34'], 0.5, 1.7, 0.12, 0.36);
  ctx.restore();

  drawSkinDetail(ctx, rnd, faceP);
  drawNodules(ctx, rnd, faceP);

  // heavy socket / cavity shading dabbed over the skin before the features
  scatterEllipse(ctx, rnd, null, 150, 284, 392, 80, 56, ['#1c1114', '#2a181d', '#30191b', '#150c10', '#3a2228'], 3, 12, 0.1, 0.28);
  scatterEllipse(ctx, rnd, null, 170, 488, 404, 82, 62, ['#140b0f', '#24131a', '#2c1416', '#100a0d', '#301a22'], 3, 13, 0.1, 0.3);

  drawLeftEye(ctx, rnd);
  drawRightEye(ctx, rnd);
  drawNose(ctx, rnd);
  drawMouth(ctx, rnd);
  drawForeheadWound(ctx, rnd);
  drawSlashes(ctx, rnd);

  // contour occlusion inside the silhouette so edges sink into shadow
  ctx.save();
  ctx.clip(faceP);
  ctx.fillStyle = '#050505';
  for (let i = 0; i < facePts.length; i++) {
    const [x, y] = facePts[i];
    for (let k = 0; k < 5; k++) {
      ctx.globalAlpha = rng(rnd, 0.16, 0.4);
      const r = rng(rnd, 8, 20);
      ctx.beginPath();
      ctx.ellipse(x + rng(rnd, -8, 8), y + rng(rnd, -8, 8), r, r * rng(rnd, 0.6, 1.2), rnd() * TAU, 0, TAU);
      ctx.fill();
    }
  }
  // slightly stronger shadow on the right-hand contour (opposite the key light)
  for (let i = 4; i < 18; i++) {
    const [x, y] = facePts[i];
    ctx.globalAlpha = rng(rnd, 0.28, 0.5);
    ctx.beginPath();
    ctx.ellipse(x - 6, y + rng(rnd, -10, 10), rng(rnd, 12, 24), rng(rnd, 16, 30), rnd() * TAU, 0, TAU);
    ctx.fill();
  }
  // broad shadow veil on the right half and under the jaw
  scatterEllipse(ctx, rnd, null, 125, 548, 590, 74, 190, ['#050505', '#0a0808', '#100c0c', '#141010'], 14, 44, 0.07, 0.2);
  scatterEllipse(ctx, rnd, null, 90, 400, 772, 150, 34, ['#050505', '#0a0808'], 12, 34, 0.1, 0.26);
  // lower cheeks and jaw sit deeper in shadow than the lit brow
  scatterEllipse(ctx, rnd, null, 70, 280, 640, 60, 70, ['#0c0a0a', '#161212', '#1e1818'], 10, 30, 0.08, 0.2);
  ctx.restore();

  drawHair(ctx, rnd);

  // warm specular kisses on the wettest areas (small, never a glow)
  glints(ctx, rnd, null, 320, 470, 416, 530, 14, ['#fff0e2', '#ffd2c2'], 0.5, 1.5);
  glints(ctx, rnd, null, 250, 560, 560, 740, 34, ['#ffe9df', '#ffc9bb'], 0.5, 1.6);

  ctx.restore(); // tilt

  drawCreepingShadows(ctx, rnd);
  drawFilmGrain(ctx, rnd);
}

function getCache() {
  if (cache) return cache;
  const cv = document.createElement('canvas');
  cv.width = Math.round(W * SCALE);
  cv.height = Math.round(H * SCALE);
  const ctx = cv.getContext('2d');
  ctx.save();
  ctx.scale(SCALE, SCALE);
  paintScene(ctx);
  ctx.restore();
  cache = cv;
  return cv;
}

// Publish the cached bust as ONE decoded static bitmap and hand it to <img decoding="async">
// elements, so the loader/transition screens animate a GPU-composited image instead of
// holding two 1000x1250 canvases in memory.
let bitmapUrl = '';
export function mountZombie(...targets) {
  const imgs = targets.filter(t => t && t.tagName === 'IMG');
  if (!imgs.length) return;
  const apply = url => {
    for (const img of imgs) {
      img.decoding = 'async';
      img.src = url;
    }
  };
  if (bitmapUrl) { apply(bitmapUrl); return; }
  try {
    const src = getCache();
    if (src.toBlob) {
      src.toBlob(blob => {
        if (!blob) return;
        bitmapUrl = URL.createObjectURL(blob);
        apply(bitmapUrl);
      }, 'image/jpeg', 0.92);
    } else {
      bitmapUrl = src.toDataURL('image/jpeg', 0.92);
      apply(bitmapUrl);
    }
  } catch (err) { /* image/canvas unsupported: overlay stays pure black */ }
}

// Blit the cached practical-FX zombie head into a screen canvas. Safe to call repeatedly.
export function paintZombie(canvas) {
  if (!canvas) return;
  try {
    const src = getCache();
    if (canvas.width !== src.width) canvas.width = src.width;
    if (canvas.height !== src.height) canvas.height = src.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(src, 0, 0);
  } catch (err) { /* canvas unsupported: overlay stays pure black */ }
}
