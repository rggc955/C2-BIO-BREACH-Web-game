// GLOBAL C2 V3 // COLD OPEN "THE SHOT" — full-frame code-drawn night street hero shot.
// Shot-local clock: drawKill2(ctx, W, H, t, opts). GUNSHOT at KILL2.IMPACT = 1.70 s.
// The film starts this shot at 24.4 s, so the hit lands on the Last Stand score hit at 26.1 s.
// One key light (sodium streetlamp, right). Flat shapes, counted limbs, no faces, no text on canvas.

export const KILL2 = { DUR: 6.0, IMPACT: 1.70 };

const TAU = Math.PI * 2;
const IMP = KILL2.IMPACT;

/* ───────────────────────── helpers ───────────────────────── */
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function easeInQuad(t) { t = clamp(t, 0, 1); return t * t; }
function easeInOutSine(t) { t = clamp(t, 0, 1); return -(Math.cos(Math.PI * t) - 1) / 2; }
function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Two-bone IK. preferX < 0 picks the left joint, > 0 the right joint, 0 the lower joint (elbow).
function ik2(ax, ay, bx, by, l1, l2, preferX = 0) {
  let dx = bx - ax, dy = by - ay;
  let d = Math.hypot(dx, dy);
  if (!isFinite(d) || d < 1e-4) return [ax, ay + (l1 + l2) * 0.5];
  const maxD = l1 + l2 - 0.0005, minD = Math.abs(l1 - l2) + 0.0005;
  let tx = bx, ty = by, dd = d;
  if (d > maxD) { const k = maxD / d; tx = ax + dx * k; ty = ay + dy * k; dd = maxD; }
  else if (d < minD) { const k = minD / d; tx = ax + dx * k; ty = ay + dy * k; dd = minD; }
  const ux = (tx - ax) / dd, uy = (ty - ay) / dd;
  const a = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const mx = ax + ux * a, my = ay + uy * a;
  const p1 = [mx - uy * h, my + ux * h];
  const p2 = [mx + uy * h, my - ux * h];
  if (preferX < 0) return p1[0] < p2[0] ? p1 : p2;
  if (preferX > 0) return p1[0] > p2[0] ? p1 : p2;
  return p1[1] > p2[1] ? p1 : p2;
}
function seg(ctx, ax, ay, bx, by, w, color) {
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(0.6, w);
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
}
function dot(ctx, x, y, r, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, Math.max(0.2, r), 0, TAU); ctx.fill();
}
function poly(ctx, pts, color) {
  if (!pts.length) return;
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}

const COL = {
  sil: '#070b0e', gear: '#0f161a', gearDark: '#05080a', ink: '#04070a',
  rim: '230,168,72'
};

/* ───────────────────────── stage ───────────────────────── */
export function stageFor(W, H) {
  const portrait = H > W * 1.05;
  const Hf = portrait ? clamp(W * 0.44, H * 0.21, H * 0.34) : clamp(W * 0.42, H * 0.24, H * 0.46);
  const gy = portrait ? H * 0.70 : H * 0.78;
  const tx = W * (portrait ? 0.30 : 0.375);
  const sx = W * (portrait ? 0.77 : 0.725);
  const horizonY = gy - Hf * 0.34;
  const lampX = W * (portrait ? 0.815 : 0.80);
  const poleX = W * (portrait ? 0.905 : 0.875);
  const lampY = H * (portrait ? 0.13 : 0.125);
  const unit = clamp(Hf * 0.095, 14, 36);
  return { W, H, portrait, Hf, gy, tx, sx, horizonY, lampX, poleX, lampY, unit };
}

/* ───────────────────────── static layer ───────────────────────── */
const CACHE = new Map();

function buildStatic(st, dpr) {
  const key = st.W.toFixed(1) + 'x' + st.H.toFixed(1) + '@' + dpr.toFixed(2);
  if (CACHE.has(key)) return CACHE.get(key);
  if (typeof document === 'undefined' || !document.createElement) return null;
  const cw = Math.max(8, Math.round(st.W * dpr)), ch = Math.max(8, Math.round(st.H * dpr));
  const cv = document.createElement('canvas');
  cv.width = cw; cv.height = ch;
  const c = cv.getContext && cv.getContext('2d');
  if (!c) return null;
  c.scale(cw / st.W, ch / st.H);
  try { paintStatic(c, st); } catch (err) { return null; }
  if (CACHE.size >= 4) CACHE.clear();
  CACHE.set(key, cv);
  return cv;
}

function paintStatic(c, st) {
  const { W, H, Hf, gy, horizonY, lampX, lampY, poleX, unit } = st;

  /* sky */
  let g = c.createLinearGradient(0, 0, 0, horizonY + H * 0.05);
  g.addColorStop(0, '#04070b'); g.addColorStop(0.52, '#0a1218'); g.addColorStop(1, '#1a262d');
  c.fillStyle = g; c.fillRect(0, 0, W, horizonY + H * 0.06);
  const rng = mulberry(0xc0ffee);
  c.fillStyle = 'rgba(160,180,182,0.04)';
  for (let i = 0; i < 4; i++) {
    const cx = W * (0.1 + rng() * 0.8), cy = horizonY * (0.25 + rng() * 0.42);
    const rx = W * (0.14 + rng() * 0.16), ry = H * (0.010 + rng() * 0.012);
    c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, TAU); c.fill();
  }

  /* far skyline */
  const r = mulberry(0x0fa12);
  const baseY = horizonY + 4;
  let x = -W * 0.03, bi = 0;
  while (x < W * 1.03 && bi < 48) {
    const bw = W * (0.030 + r() * 0.052);
    const cb = Math.max(0, 1 - Math.abs((x + bw * 0.5) / W - 0.5) * 2.05);
    const bh = H * (0.050 + (0.075 + 0.170 * cb) * (0.52 + r() * 0.62));
    const top = baseY - bh;
    c.fillStyle = bi % 3 === 0 ? '#0b1217' : bi % 3 === 1 ? '#0c1419' : '#091015';
    c.fillRect(x, top, bw + 0.6, bh + 1);
    const rd = r();
    if (rd < 0.30) c.fillRect(x + bw * 0.18, top - bh * 0.06, bw * 0.42, bh * 0.065);
    else if (rd < 0.48) { c.fillRect(x + bw * 0.62, top - bh * 0.105, bw * 0.2, bh * 0.08); c.fillRect(x + bw * 0.66, top - bh * 0.03, 1.4, bh * 0.035); c.fillRect(x + bw * 0.78, top - bh * 0.03, 1.4, bh * 0.035); }
    else if (rd < 0.60) { c.fillRect(x + bw * 0.5, top - bh * 0.22, 1.3, bh * 0.22); c.fillRect(x + bw * 0.5 - bw * 0.09, top - bh * 0.15, bw * 0.18, 1.1); }
    const cols = Math.max(2, Math.round(bw / (W * 0.0135)));
    const rows = Math.max(3, Math.round(bh / (H * 0.0235)));
    const cw = bw / cols, chh = bh / rows;
    for (let iy = 0; iy < rows; iy++) for (let ix = 0; ix < cols; ix++) {
      const lit = r();
      if (lit < 0.115) { c.fillStyle = 'rgba(215,154,54,' + (0.30 + r() * 0.5).toFixed(2) + ')'; c.fillRect(x + ix * cw + cw * 0.28, top + iy * chh + chh * 0.26, cw * 0.42, chh * 0.44); }
      else if (lit < 0.19) { c.fillStyle = 'rgba(185,200,198,' + (0.06 + r() * 0.10).toFixed(2) + ')'; c.fillRect(x + ix * cw + cw * 0.28, top + iy * chh + chh * 0.26, cw * 0.42, chh * 0.44); }
    }
    x += bw + W * (0.002 + r() * 0.006);
    bi++;
  }
  dot(c, W * 0.61, horizonY - H * 0.255, Math.max(1.4, W * 0.0018), 'rgba(190,66,42,0.55)');

  /* horizon fog band */
  g = c.createLinearGradient(0, horizonY - H * 0.12, 0, horizonY + H * 0.045);
  g.addColorStop(0, 'rgba(201,207,196,0)'); g.addColorStop(0.62, 'rgba(201,207,196,0.085)'); g.addColorStop(1, 'rgba(201,207,196,0)');
  c.fillStyle = g; c.fillRect(0, horizonY - H * 0.12, W, H * 0.17);

  /* road */
  g = c.createLinearGradient(0, horizonY, 0, H);
  g.addColorStop(0, '#131d23'); g.addColorStop(0.35, '#0c1419'); g.addColorStop(1, '#06090c');
  c.fillStyle = g; c.fillRect(0, horizonY, W, H - horizonY);

  /* sidewalk wedge */
  c.fillStyle = '#0a1015';
  c.beginPath(); c.moveTo(0, horizonY); c.lineTo(W * 0.155, horizonY); c.lineTo(W * 0.085, H); c.lineTo(0, H); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(160,180,185,0.11)'; c.lineWidth = Math.max(1.2, H * 0.0022);
  c.beginPath(); c.moveTo(W * 0.155, horizonY); c.lineTo(W * 0.085, H); c.stroke();
  c.strokeStyle = 'rgba(205,214,205,0.07)'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(W * 0.135, horizonY); c.lineTo(W * 0.07, H); c.stroke();

  /* lane dashes */
  const vpx = W * 0.52, bpx = W * 0.46, bpy = H * 1.06;
  const lane = (k) => [vpx + (bpx - vpx) * k, horizonY + (bpy - horizonY) * k];
  const th0 = H * 0.004;
  for (const k of [0.12, 0.21, 0.31, 0.42, 0.54, 0.67, 0.80, 0.92]) {
    const dk = 0.022 + 0.032 * k;
    const a = lane(k), b = lane(k + dk);
    const w = th0 * (0.5 + 5.2 * k);
    c.fillStyle = 'rgba(190,198,185,' + (0.045 + 0.05 * k).toFixed(3) + ')';
    c.beginPath(); c.moveTo(a[0] - w * 0.5, a[1]); c.lineTo(a[0] + w * 0.5, a[1]); c.lineTo(b[0] + w, b[1]); c.lineTo(b[0] - w, b[1]); c.closePath(); c.fill();
  }

  /* left mid building */
  const lbW = W * (st.portrait ? 0.185 : 0.21);
  const lbTop = H * (st.portrait ? 0.055 : 0.075);
  const lbBase = horizonY + H * 0.014;
  c.fillStyle = '#090f13'; c.fillRect(0, lbTop, lbW, lbBase - lbTop);
  c.fillStyle = '#0c1419'; c.fillRect(0, lbTop, lbW, H * 0.018);
  c.fillRect(lbW - W * 0.035, lbTop - H * 0.022, W * 0.05, H * 0.024);
  c.fillStyle = 'rgba(160,182,188,0.10)'; c.fillRect(lbW - 1.5, lbTop, 1.5, lbBase - lbTop);
  c.fillStyle = 'rgba(0,0,0,0.36)';
  for (let i = 1; i < 5; i++) { const yy = lbTop + (lbBase - lbTop) * (i * 0.17); if (yy < lbBase - H * 0.13) c.fillRect(0, yy, lbW, Math.max(1.5, H * 0.003)); }
  const gx0 = lbW * 0.10, gx1 = lbW * 0.90, gy0 = lbTop + H * 0.04, gy1 = lbBase - H * 0.15;
  const wcw = (gx1 - gx0) / 4, wch = (gy1 - gy0) / 5;
  const wr = mulberry(0x1ef7);
  for (let iy = 0; iy < 5; iy++) for (let ix = 0; ix < 4; ix++) {
    const wx = gx0 + ix * wcw + wcw * 0.18, wy = gy0 + iy * wch + wch * 0.18, ww = wcw * 0.64, wh = wch * 0.58;
    const t = wr();
    c.fillStyle = t < 0.10 ? 'rgba(215,154,54,' + (0.24 + wr() * 0.22).toFixed(2) + ')' : '#05080b';
    c.fillRect(wx, wy, ww, wh);
    c.fillStyle = 'rgba(140,160,166,0.06)'; c.fillRect(wx, wy, ww, 1.5);
    c.fillStyle = '#0c1419'; c.fillRect(wx + ww * 0.48, wy, ww * 0.05, wh);
  }
  /* ground floor: awning, shutter, blank sign box, door */
  const gfH = (lbBase - lbTop) * 0.17, gfY = lbBase - gfH;
  c.fillStyle = '#05090c'; c.fillRect(0, gfY, lbW, gfH);
  c.fillStyle = '#0d151a'; c.fillRect(lbW * 0.07, gfY + gfH * 0.22, lbW * 0.56, gfH * 0.72);
  c.fillStyle = 'rgba(0,0,0,0.45)';
  for (let i = 1; i < 6; i++) c.fillRect(lbW * 0.07, gfY + gfH * 0.22 + (gfH * 0.72) * (i / 6), lbW * 0.56, Math.max(1, H * 0.0016));
  poly(c, [[lbW * 0.05, gfY + gfH * 0.22], [lbW * 0.65, gfY + gfH * 0.22], [lbW * 0.68, gfY + gfH * 0.06], [lbW * 0.02, gfY + gfH * 0.06]], '#231e1a');
  c.fillStyle = 'rgba(215,154,54,0.10)'; c.fillRect(lbW * 0.02, gfY + gfH * 0.06, lbW * 0.66, Math.max(1.2, H * 0.0018));
  c.fillStyle = '#04070a'; c.fillRect(lbW * 0.70, gfY + gfH * 0.16, lbW * 0.20, gfH * 0.80);
  c.fillStyle = '#131a1f'; c.fillRect(lbW * 0.70, gfY + gfH * 0.02, lbW * 0.20, gfH * 0.10);
  c.fillRect(lbW * 0.955, lbTop + H * 0.01, Math.max(2, W * 0.003), lbBase - lbTop - H * 0.01);

  /* right mid building */
  const rbX = W * (st.portrait ? 0.925 : 0.90);
  if (W - rbX > W * 0.035) {
    const rbTop = H * (st.portrait ? 0.30 : 0.24), rbBase = horizonY + H * 0.014;
    c.fillStyle = '#080d11'; c.fillRect(rbX, rbTop, W - rbX + 1, rbBase - rbTop);
    c.fillStyle = '#0b1318'; c.fillRect(rbX, rbTop, W - rbX + 1, H * 0.014);
    c.fillStyle = 'rgba(160,182,188,0.08)'; c.fillRect(rbX, rbTop, 1.5, rbBase - rbTop);
    const rr = mulberry(0x22b1);
    const rcx = (W - rbX - W * 0.012) / 2, rcy = (rbBase - rbTop - H * 0.03) / 5;
    for (let iy = 0; iy < 5; iy++) for (let ix = 0; ix < 2; ix++) {
      c.fillStyle = rr() < 0.13 ? 'rgba(215,154,54,0.30)' : '#05080b';
      c.fillRect(rbX + W * 0.012 + ix * rcx + rcx * 0.15, rbTop + H * 0.025 + iy * rcy + rcy * 0.16, rcx * 0.62, rcy * 0.56);
    }
  }

  /* utility pole + sagging wires */
  const ppx = lbW * 0.92, ptop = horizonY - H * 0.34, pbase = horizonY + H * 0.045;
  c.fillStyle = '#05080b';
  c.fillRect(ppx - 2, ptop, 4, pbase - ptop);
  c.fillRect(ppx - W * 0.036, ptop + H * 0.035, W * 0.072, 3.2);
  c.fillRect(ppx - W * 0.026, ptop + H * 0.064, W * 0.052, 2.6);
  c.fillRect(ppx - W * 0.035, ptop + H * 0.020, 3, H * 0.015);
  c.fillRect(ppx + W * 0.031, ptop + H * 0.020, 3, H * 0.015);
  c.strokeStyle = 'rgba(5,8,10,0.92)'; c.lineWidth = Math.max(1, W * 0.0011);
  const wires = [
    [ppx - W * 0.035, ptop + H * 0.036, W * 0.83, horizonY - H * 0.30, H * 0.055],
    [ppx + W * 0.031, ptop + H * 0.036, W * 0.94, horizonY - H * 0.26, H * 0.065],
    [ppx + W * 0.020, ptop + H * 0.066, W * 1.03, horizonY - H * 0.21, H * 0.050]
  ];
  for (const w of wires) { c.beginPath(); c.moveTo(w[0], w[1]); c.quadraticCurveTo((w[0] + w[2]) / 2, (w[1] + w[3]) / 2 + w[4], w[2], w[3]); c.stroke(); }

  /* stalled car, far left lane */
  drawStalledCar(c, W * 0.155, horizonY + H * 0.045, Hf);

  /* streetlamp post, arm and hood (static) */
  const armY = lampY - H * 0.045;
  c.strokeStyle = '#05080b'; c.lineCap = 'round';
  const baseY2 = gy + Hf * 0.13;
  c.lineWidth = Math.max(4, Hf * 0.024);
  c.beginPath(); c.moveTo(poleX, baseY2); c.lineTo(poleX, armY); c.stroke();
  c.lineWidth = Math.max(4, Hf * 0.022);
  c.beginPath(); c.moveTo(poleX, armY); c.bezierCurveTo(poleX - W * 0.022, armY - H * 0.016, lampX + unit * 1.4, armY - H * 0.010, lampX + unit * 0.55, lampY - unit * 0.14); c.stroke();
  c.lineCap = 'butt';
  c.fillStyle = '#0a1014';
  c.beginPath(); c.moveTo(poleX - Hf * 0.035, baseY2); c.lineTo(poleX + Hf * 0.035, baseY2); c.lineTo(poleX + Hf * 0.024, baseY2 + Hf * 0.045); c.lineTo(poleX - Hf * 0.024, baseY2 + Hf * 0.045); c.closePath(); c.fill();
  poly(c, [[lampX - unit * 0.62, lampY + unit * 0.10], [lampX - unit * 0.50, lampY - unit * 0.22], [lampX + unit * 0.56, lampY - unit * 0.22], [lampX + unit * 0.68, lampY + unit * 0.10]], '#05080a');
  c.fillStyle = '#d79a36'; c.fillRect(lampX - unit * 0.44, lampY + unit * 0.09, unit * 0.88, Math.max(2, unit * 0.08));

  /* foreground: manhole + scraps */
  c.fillStyle = '#04070a';
  c.beginPath(); c.ellipse(W * 0.57, gy + Hf * 0.13, Hf * 0.10, Hf * 0.028, 0, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(150,170,175,0.11)'; c.lineWidth = 1.2;
  c.beginPath(); c.ellipse(W * 0.57, gy + Hf * 0.13, Hf * 0.066, Hf * 0.018, 0, 0, TAU); c.stroke();
  poly(c, [[W * 0.30, gy + Hf * 0.168], [W * 0.312, gy + Hf * 0.160], [W * 0.322, gy + Hf * 0.170], [W * 0.309, gy + Hf * 0.176]], '#05080b');
  poly(c, [[W * 0.66, gy + Hf * 0.185], [W * 0.673, gy + Hf * 0.176], [W * 0.682, gy + Hf * 0.186], [W * 0.668, gy + Hf * 0.192]], '#04070a');

  /* bottom shade + vignette */
  g = c.createLinearGradient(0, H * 0.86, 0, H);
  g.addColorStop(0, 'rgba(2,4,6,0)'); g.addColorStop(1, 'rgba(2,4,6,0.5)');
  c.fillStyle = g; c.fillRect(0, H * 0.86, W, H * 0.14);
  g = c.createRadialGradient(W * 0.53, H * 0.54, Math.min(W, H) * 0.34, W * 0.53, H * 0.54, Math.max(W, H) * 0.78);
  g.addColorStop(0, 'rgba(2,4,6,0)'); g.addColorStop(1, 'rgba(2,4,6,0.58)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
}

function drawStalledCar(c, cx, by, Hf) {
  const len = 0.98 * Hf, ht = 0.27 * Hf;
  const x0 = cx - len / 2;
  const P = (fx, fy) => [x0 + fx * len, by - fy * ht];
  // body
  poly(c, [P(0.02, 0.36), P(0.0, 0.56), P(0.10, 0.63), P(0.30, 0.68), P(0.39, 0.98), P(0.66, 1.0), P(0.77, 0.68), P(0.95, 0.60), P(1.0, 0.40), P(1.0, 0.30), P(0.02, 0.30)], '#070b0e');
  // roofline highlight from the fog
  c.strokeStyle = 'rgba(160,180,185,0.16)'; c.lineWidth = Math.max(1.2, Hf * 0.005);
  c.beginPath(); c.moveTo(P(0.40, 0.97)[0], P(0.40, 0.97)[1]); c.lineTo(P(0.65, 0.99)[0], P(0.65, 0.99)[1]); c.lineTo(P(0.755, 0.69)[0], P(0.755, 0.69)[1]); c.stroke();
  // windows
  poly(c, [P(0.335, 0.70), P(0.415, 0.93), P(0.515, 0.94), P(0.515, 0.70)], 'rgba(150,170,175,0.13)');
  poly(c, [P(0.545, 0.70), P(0.545, 0.94), P(0.645, 0.95), P(0.72, 0.70)], 'rgba(150,170,175,0.10)');
  // broken rear window notch
  poly(c, [P(0.36, 0.72), P(0.41, 0.90), P(0.46, 0.76)], '#05080a');
  // wheels
  for (const fx of [0.215, 0.79]) {
    const w = P(fx, 0.26);
    dot(c, w[0], w[1], ht * 0.25, '#04070a');
    c.strokeStyle = 'rgba(150,170,175,0.14)'; c.lineWidth = Math.max(1, Hf * 0.004);
    c.beginPath(); c.arc(w[0], w[1], ht * 0.17, 0, TAU); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.7)'; c.beginPath(); c.arc(w[0], w[1], ht * 0.25, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
  }
}

/* ───────────────────────── dynamic backdrop ───────────────────────── */
function lampLevel(t) {
  let lk = 1 + 0.022 * Math.sin(t * 21.3) + 0.016 * Math.sin(t * 33.7 + 1);
  if (t > 0.16 && t < 0.42) {
    const q = Math.floor((t - 0.16) / 0.045);
    lk *= (q === 1 || q === 3 || q === 4) ? 0.42 : 1;
  }
  if (t > 4.52 && t < 4.66) lk *= 0.55;
  return lk;
}

function drawLampLight(ctx, st, t, lk) {
  const { Hf, gy, lampX, lampY, unit } = st;
  // halo around the hood
  let g = ctx.createRadialGradient(lampX, lampY + unit * 0.2, 0, lampX, lampY + unit * 0.2, unit * 5.4);
  g.addColorStop(0, 'rgba(255,214,140,' + (0.50 * lk).toFixed(3) + ')');
  g.addColorStop(0.24, 'rgba(240,186,98,' + (0.19 * lk).toFixed(3) + ')');
  g.addColorStop(1, 'rgba(240,186,98,0)');
  ctx.fillStyle = g; ctx.fillRect(lampX - unit * 5.4, lampY - unit * 5.2, unit * 10.8, unit * 10.4);
  // cone
  const poolY = gy + Hf * 0.02, poolRx = Hf * 1.02, topY = lampY + unit * 0.18;
  g = ctx.createLinearGradient(0, topY, 0, poolY);
  g.addColorStop(0, 'rgba(240,190,110,' + (0.17 * lk).toFixed(3) + ')');
  g.addColorStop(0.6, 'rgba(240,190,110,' + (0.06 * lk).toFixed(3) + ')');
  g.addColorStop(1, 'rgba(240,190,110,0.012)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(lampX - unit * 0.46, topY); ctx.lineTo(lampX + unit * 0.46, topY); ctx.lineTo(lampX + poolRx, poolY); ctx.lineTo(lampX - poolRx, poolY); ctx.closePath(); ctx.fill();
  // pool on the asphalt
  ctx.save(); ctx.translate(lampX, poolY); ctx.scale(1, 0.17);
  g = ctx.createRadialGradient(0, 0, 0, 0, 0, poolRx);
  g.addColorStop(0, 'rgba(245,200,120,' + (0.25 * lk).toFixed(3) + ')');
  g.addColorStop(0.55, 'rgba(235,180,95,' + (0.10 * lk).toFixed(3) + ')');
  g.addColorStop(1, 'rgba(235,180,95,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, poolRx, 0, TAU); ctx.fill();
  ctx.restore();
  // bulb core
  ctx.fillStyle = 'rgba(255,232,178,' + (0.9 * Math.min(1, lk)).toFixed(3) + ')';
  ctx.fillRect(lampX - unit * 0.36, lampY + unit * 0.10, unit * 0.72, Math.max(1.6, unit * 0.085));
  // wet streak reflection down the road under the lamp
  ctx.save(); ctx.translate(lampX, gy + Hf * 0.30); ctx.scale(1, 3.6);
  g = ctx.createRadialGradient(0, 0, 0, 0, 0, Hf * 0.30);
  g.addColorStop(0, 'rgba(230,180,100,' + (0.16 * lk).toFixed(3) + ')'); g.addColorStop(1, 'rgba(230,180,100,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, Hf * 0.30, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawFog(ctx, st, t, front) {
  const { W, H, horizonY, gy, Hf } = st;
  ctx.save();
  if (!front) {
    for (let i = 0; i < 3; i++) {
      const cx = W * (0.18 + i * 0.32) + Math.sin(t * 0.22 + i * 1.7) * W * 0.025;
      const cy = horizonY - H * 0.005 + i * H * 0.016;
      const rx = W * (0.24 + i * 0.05), ry = H * (0.028 + i * 0.008);
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, 'rgba(201,207,196,' + (0.075 + 0.015 * Math.sin(t * 0.6 + i)).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(201,207,196,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill();
      ctx.restore();
    }
    const lowY = gy - Hf * 0.17;
    const g2 = ctx.createLinearGradient(0, lowY - Hf * 0.16, 0, lowY + Hf * 0.20);
    g2.addColorStop(0, 'rgba(201,207,196,0)'); g2.addColorStop(0.5, 'rgba(201,207,196,0.065)'); g2.addColorStop(1, 'rgba(201,207,196,0)');
    ctx.fillStyle = g2; ctx.fillRect(0, lowY - Hf * 0.16, W, Hf * 0.36);
  } else {
    const y = gy + Hf * 0.10;
    const g = ctx.createLinearGradient(0, y - Hf * 0.06, 0, y + Hf * 0.20);
    g.addColorStop(0, 'rgba(201,207,196,0)'); g.addColorStop(0.45, 'rgba(201,207,196,0.045)'); g.addColorStop(1, 'rgba(201,207,196,0)');
    ctx.fillStyle = g; ctx.fillRect(0, y - Hf * 0.06, W, Hf * 0.26);
  }
  ctx.restore();
}

/* ───────────────────────── soldier ───────────────────────── */
export function soldierAt(t, st) {
  const h = st.Hf, gy = st.gy;
  const walkT = clamp((t - 0.50) / 0.86, 0, 1);
  const walkE = easeInOutSine(walkT);
  const enterX = (1 - walkE) * 0.95 * h;
  const stepBackK = smooth((t - 3.25) / 0.38);
  const bx = st.sx + enterX + stepBackK * 0.11 * h;

  const aim = smooth((t - 1.40) / 0.17) * (1 - smooth((t - 2.82) / 0.25));
  const rt = t - IMP;
  const recoil = rt <= 0 ? 0 : (rt < 0.05 ? smooth(rt / 0.045) : 1 - smooth((rt - 0.05) / 0.17));
  const breathK = smooth((t - 2.95) / 0.6);
  const breath = breathK * Math.sin((t - 2.95) * TAU / 1.04);
  const breathUp = -0.010 * h * (0.5 + 0.5 * breath) * breathK;

  const settle = smooth((walkT - 0.70) / 0.30);
  const walkW = smooth(walkT / 0.12) * (1 - settle);
  const wc = walkT * 3 + 0.10;
  const stepOff = (ph) => {
    ph = ph - Math.floor(ph);
    if (ph < 0.62) return [-0.19 + 0.35 * (ph / 0.62), 0];
    const u = (ph - 0.62) / 0.38;
    return [0.16 - 0.35 * smooth(u), -Math.sin(u * Math.PI) * 0.072];
  };
  const oF = stepOff(wc), oB = stepOff(wc + 0.5);
  const sbLF = Math.sin(clamp((t - 3.27) / 0.17, 0, 1) * Math.PI) * 0.038 * h;
  const sbLB = Math.sin(clamp((t - 3.45) / 0.20, 0, 1) * Math.PI) * 0.038 * h;
  const footF = [lerp(bx - 0.155 * h, bx + oF[0] * h, walkW), gy + oF[1] * h * walkW - sbLF];
  const footB = [lerp(bx + 0.135 * h, bx + oB[0] * h, walkW), gy + oB[1] * h * walkW - sbLB];

  const walkBob = walkW * Math.abs(Math.sin(wc * Math.PI)) * 0.016 * h;
  const crouch = (0.034 * aim + 0.010) * h;
  const leanX = (-0.050 * aim + 0.070 * recoil) * h;
  const hipX = bx + leanX * 0.25;
  const hipY = gy - 0.455 * h + crouch - walkBob;
  const shX = hipX + leanX * 0.80 - 0.012 * h + 0.004 * h * Math.sin(t * 1.7);
  const shY = hipY - 0.295 * h + breathUp;

  const kneeF = ik2(hipX - 0.010 * h, hipY, footF[0], footF[1], 0.245 * h, 0.235 * h, -1);
  const kneeB = ik2(hipX + 0.020 * h, hipY, footB[0], footB[1], 0.245 * h, 0.235 * h, -1);

  const headX = shX - 0.040 * h - 0.008 * h * aim + 0.030 * h * recoil;
  const headY = shY - 0.088 * h + breathUp * 0.4 + 0.008 * h * recoil;

  const lowA = [shX - 0.015 * h, shY + 0.075 * h], lowAng = 0.78;
  const aimA = [shX - 0.022 * h, shY + 0.026 * h];
  const targetX = st.tx + 0.055 * h, targetY = gy - 0.60 * h;
  const aimAng = Math.atan2(targetY - aimA[1], aimA[0] - targetX);
  const ang = lerp(lowAng, aimAng, aim) - recoil * 0.115;
  const rx0 = lerp(lowA[0], aimA[0], aim) + recoil * 0.050 * h;
  const ry0 = lerp(lowA[1], aimA[1], aim) - recoil * 0.012 * h + walkBob * 0.5;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const rf = (lx, ly) => [rx0 + lx * ca + ly * sa, ry0 - lx * sa + ly * ca];
  const muzzle = rf(-0.385 * h, 0);
  const grip = rf(0.036 * h, 0.040 * h);
  const support = rf(-0.185 * h, 0.012 * h);

  const shNear = [shX + 0.004 * h, shY + 0.028 * h];
  const shFar = [shX + 0.040 * h, shY + 0.020 * h];
  const elbowN = ik2(shNear[0], shNear[1], support[0], support[1], 0.160 * h, 0.160 * h, 0);
  const elbowF = ik2(shFar[0], shFar[1], grip[0], grip[1], 0.160 * h, 0.160 * h, 0);

  return {
    h, bx, walkT, walkW, stepBackK, aim, recoil, breathK, aimAng, ang,
    hipX, hipY, shX, shY, headX, headY, footF, footB, kneeF, kneeB,
    shNear, shFar, elbowN, elbowF, grip, support, muzzle, rx0, ry0, rf
  };
}

function soldierBoot(ctx, foot, h, color) {
  const fx = foot[0], fy = foot[1], ht = 0.048 * h;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(fx + 0.050 * h, fy - ht);
  ctx.lineTo(fx - 0.052 * h, fy - ht);
  ctx.lineTo(fx - 0.088 * h, fy - ht * 0.28);
  ctx.lineTo(fx - 0.090 * h, fy);
  ctx.lineTo(fx + 0.050 * h, fy);
  ctx.closePath(); ctx.fill();
}

function drawSoldier(ctx, st, P, lk) {
  const h = P.h, sil = COL.sil;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  /* far arm (behind torso) */
  seg(ctx, P.shFar[0], P.shFar[1], P.elbowF[0], P.elbowF[1], 0.052 * h, '#060a0d');
  seg(ctx, P.elbowF[0], P.elbowF[1], P.grip[0], P.grip[1], 0.042 * h, '#060a0d');

  /* back leg */
  seg(ctx, P.hipX + 0.02 * h, P.hipY, P.kneeB[0], P.kneeB[1], 0.080 * h, sil);
  seg(ctx, P.kneeB[0], P.kneeB[1], P.footB[0], P.footB[1], 0.055 * h, sil);
  soldierBoot(ctx, P.footB, h, sil);
  /* front leg */
  seg(ctx, P.hipX - 0.01 * h, P.hipY, P.kneeF[0], P.kneeF[1], 0.082 * h, sil);
  seg(ctx, P.kneeF[0], P.kneeF[1], P.footF[0], P.footF[1], 0.056 * h, sil);
  soldierBoot(ctx, P.footF, h, sil);
  /* knee pads */
  dot(ctx, P.kneeF[0] - 0.010 * h, P.kneeF[1] - 0.012 * h, 0.032 * h, '#0d1418');
  dot(ctx, P.kneeB[0] - 0.010 * h, P.kneeB[1] - 0.012 * h, 0.030 * h, '#0b1115');

  /* antenna from the pack */
  seg(ctx, P.shX + 0.045 * h, P.shY - 0.015 * h, P.shX + 0.090 * h, P.shY - 0.215 * h, Math.max(1.2, 0.007 * h), '#05080a');

  /* torso */
  seg(ctx, P.hipX, P.hipY, P.shX, P.shY, 0.150 * h, sil);
  dot(ctx, P.hipX, P.hipY, 0.078 * h, sil);
  dot(ctx, P.shX, P.shY, 0.086 * h, sil);
  /* gear: plate carrier, pouches, pack — local frame up = hip -> shoulder */
  const th = Math.atan2(P.shX - P.hipX, -(P.shY - P.hipY));
  ctx.save();
  ctx.translate(P.hipX, P.hipY); ctx.rotate(th);
  const rr = (x, y, w, hh, r, fill) => {
    ctx.fillStyle = fill; ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + hh - r); ctx.quadraticCurveTo(x + w, y + hh, x + w - r, y + hh);
    ctx.lineTo(x + r, y + hh); ctx.quadraticCurveTo(x, y + hh, x, y + hh - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); ctx.fill();
  };
  rr(0.012 * h, -0.255 * h, 0.068 * h, 0.150 * h, 0.022 * h, '#0a1014');        // pack (behind)
  rr(-0.082 * h, -0.240 * h, 0.098 * h, 0.200 * h, 0.026 * h, COL.gear);       // plate carrier
  rr(-0.100 * h, -0.115 * h, 0.050 * h, 0.058 * h, 0.010 * h, '#0b1115');      // pouch 1
  rr(-0.044 * h, -0.115 * h, 0.050 * h, 0.058 * h, 0.010 * h, '#0b1115');      // pouch 2
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(-0.084 * h, -0.158 * h, 0.100 * h, Math.max(1, 0.006 * h));
  ctx.strokeStyle = 'rgba(190,200,196,0.10)'; ctx.lineWidth = Math.max(1, 0.005 * h);
  ctx.beginPath(); ctx.moveTo(-0.085 * h, -0.10 * h); ctx.lineTo(-0.085 * h, -0.235 * h); ctx.stroke();
  ctx.restore();

  /* neck + head */
  seg(ctx, P.shX - 0.006 * h, P.shY - 0.02 * h, P.headX, P.headY, 0.050 * h, sil);
  dot(ctx, P.headX + 0.006 * h, P.headY, 0.056 * h, sil);
  /* helmet dome (covers top and back; lower front stays dark) */
  const hcx = P.headX + 0.012 * h, hcy = P.headY - 0.006 * h, hR = 0.075 * h;
  ctx.fillStyle = '#0a1014';
  ctx.beginPath();
  ctx.arc(hcx, hcy, hR, Math.PI * 0.84, Math.PI * 2.03, false);
  ctx.lineTo(hcx - hR * 0.80, hcy + hR * 0.22);
  ctx.lineTo(hcx + hR * 0.92, hcy + hR * 0.36);
  ctx.closePath(); ctx.fill();
  /* brim lip + goggle band */
  seg(ctx, hcx - hR * 0.96, hcy + hR * 0.20, hcx - hR * 0.62, hcy + hR * 0.24, Math.max(1.6, 0.014 * h), '#05080a');
  ctx.fillStyle = '#11181c';
  ctx.fillRect(P.headX - 0.036 * h, P.headY - 0.008 * h + 0.004 * h * P.aim, 0.058 * h, 0.017 * h);
  /* rear helmet counterweight / strap */
  seg(ctx, hcx + hR * 0.86, hcy + hR * 0.30, hcx + hR * 0.42, hcy + hR * 0.62, Math.max(1.4, 0.012 * h), '#05080a');

  /* near arm + shoulder cap */
  dot(ctx, P.shNear[0], P.shNear[1], 0.050 * h, sil);
  seg(ctx, P.shNear[0], P.shNear[1], P.elbowN[0], P.elbowN[1], 0.058 * h, sil);
  seg(ctx, P.elbowN[0], P.elbowN[1], P.support[0], P.support[1], 0.046 * h, sil);
  dot(ctx, P.elbowN[0], P.elbowN[1], 0.030 * h, sil);

  /* rifle — compact carbine: short stock at the shoulder pocket, barrel ends well inside the frame */
  ctx.save();
  ctx.translate(P.rx0, P.ry0); ctx.rotate(-P.ang); ctx.scale(h, h);
  const rc = (x, y, w, hh, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, hh); };
  // butt stock (short; sits at the shoulder, never behind the back)
  poly(ctx, [[0.050, -0.014], [0.104, -0.028], [0.127, 0.022], [0.112, 0.040], [0.050, 0.026]], '#05080a');
  // magazine + grip
  poly(ctx, [[-0.050, 0.026], [-0.014, 0.026], [-0.024, 0.078], [-0.042, 0.104], [-0.066, 0.096]], '#05080a');
  poly(ctx, [[0.020, 0.026], [0.052, 0.026], [0.070, 0.078], [0.040, 0.086]], '#05080a');
  // receiver / handguard / barrel / brake
  rc(-0.095, -0.026, 0.150, 0.052, '#05080a');
  rc(-0.255, -0.021, 0.165, 0.040, '#06090b');
  rc(-0.355, -0.008, 0.105, 0.016, '#05080a');
  rc(-0.385, -0.014, 0.033, 0.028, '#0b1014');
  // optic, front sight, ejection port
  rc(-0.062, -0.050, 0.066, 0.024, '#05080a');
  rc(-0.326, -0.030, 0.010, 0.022, '#05080a');
  rc(-0.030, -0.020, 0.060, 0.013, '#12191d');
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  for (let i = 0; i < 4; i++) ctx.fillRect(-0.242 + i * 0.038, -0.015, 0.016, 0.011);
  // top edge catching the lamp
  ctx.strokeStyle = 'rgba(' + COL.rim + ',' + (0.50 * lk).toFixed(3) + ')';
  ctx.lineWidth = 0.008; ctx.beginPath(); ctx.moveTo(-0.255, -0.021); ctx.lineTo(-0.095, -0.021); ctx.moveTo(-0.095, -0.026); ctx.lineTo(0.050, -0.026); ctx.stroke();
  ctx.restore();

  /* hands over the rifle */
  dot(ctx, P.support[0], P.support[1], 0.029 * h, '#0c1216');
  dot(ctx, P.grip[0], P.grip[1], 0.028 * h, '#0c1216');

  /* rim light: lamp is to the right and slightly behind. Right edges catch amber. */
  const ra = (0.56 * lk).toFixed(3), rb = (0.30 * lk).toFixed(3);
  ctx.strokeStyle = 'rgba(' + COL.rim + ',' + ra + ')'; ctx.lineWidth = Math.max(1.3, 0.011 * h);
  // helmet upper-right arc
  ctx.beginPath(); ctx.arc(hcx, hcy, hR * 0.97, -1.25, -0.12, false); ctx.stroke();
  // pack + back line
  ctx.beginPath();
  ctx.moveTo(P.shX + 0.058 * h, P.shY - 0.062 * h);
  ctx.quadraticCurveTo(P.shX + 0.098 * h, (P.shY + P.hipY) * 0.5, P.hipX + 0.090 * h, P.hipY - 0.055 * h);
  ctx.stroke();
  // shoulder top
  ctx.beginPath(); ctx.moveTo(P.shX + 0.010 * h, P.shY - 0.056 * h); ctx.lineTo(P.shX + 0.062 * h, P.shY - 0.040 * h); ctx.stroke();
  // back leg outer edge (dimmer)
  ctx.strokeStyle = 'rgba(' + COL.rim + ',' + rb + ')'; ctx.lineWidth = Math.max(1.1, 0.008 * h);
  ctx.beginPath();
  ctx.moveTo(P.hipX + 0.062 * h, P.hipY + 0.035 * h);
  ctx.lineTo(P.kneeB[0] + 0.040 * h, P.kneeB[1] - 0.02 * h);
  ctx.lineTo(P.footB[0] + 0.040 * h, P.footB[1] - 0.052 * h);
  ctx.stroke();

  ctx.restore();
}

/* ───────────────────────── infected ───────────────────────── */
export function infectedAt(t, st) {
  const h = st.Hf, gy = st.gy;
  const appK = clamp((t - 0.50) / 1.06, 0, 1);
  const lurchK = smooth((t - 1.60) / 0.10);
  const reactK = smooth((t - 1.795) / 0.13);
  const buckK = smooth((t - 1.96) / 0.20);
  const fallK = easeInQuad(clamp((t - 2.15) / 0.20, 0, 1));
  const x = st.tx - 0.62 * h + 0.58 * h * easeInOutSine(appK) + 0.055 * h * lurchK;
  const moveK = smooth((t - 0.50) / 0.16) * (1 - smooth((t - 1.54) / 0.14));
  const ph = (t - 0.50) * 1.55;
  const wave = (p) => [Math.sin(p * TAU), Math.max(0, Math.cos(p * TAU))];
  const wR = wave(ph), wL = wave(ph + 2.0);
  const footF0 = [x + 0.095 * h + 0.115 * h * wR[0] * moveK, gy - 0.050 * h * wR[1] * moveK];
  const footB0 = [x - 0.115 * h + 0.070 * h * wL[0] * moveK, gy - 0.014 * h * wL[1] * moveK];
  const sway = 0.020 * h * Math.sin(ph * TAU + 0.8) * moveK + 0.008 * h * Math.sin(t * 2.1 + 0.4);

  /* standing -> buckling joints */
  const px = x + 0.010 * h + sway - 0.035 * h * buckK;
  const py = gy - 0.405 * h + buckK * 0.185 * h;
  const cx = px + 0.085 * h * (1 - 0.35 * buckK) - 0.085 * h * reactK - 0.015 * h * reactK;
  const cy = py - 0.265 * h + 0.045 * h * reactK - 0.03 * h * buckK;
  const hdx = cx + 0.082 * h - 0.20 * h * reactK + 0.05 * h * buckK;
  const hdy = cy - 0.052 * h - 0.030 * h * reactK + 0.03 * h * buckK + 0.012 * h * Math.sin(t * 3.1 + 1.1) * (1 - reactK);

  const reach = lurchK * (1 - reactK);
  const hfx = cx + 0.115 * h + 0.018 * h * Math.sin(t * 2.2) + 0.085 * h * reach - 0.060 * h * reactK;
  const hfy = cy + 0.205 * h - 0.105 * h * reach - 0.055 * h * reactK + 0.010 * h * Math.sin(t * 2.2 + 0.8);
  const hbx = cx + 0.050 * h + 0.014 * h * Math.sin(t * 2.2 + 1.3) - 0.035 * h * reactK;
  const hby = cy + 0.215 * h + 0.010 * h * Math.sin(t * 2.2 + 2.0) - 0.060 * h * reactK;

  const sf = [cx + 0.016 * h, cy + 0.036 * h];
  const sb = [cx - 0.048 * h, cy + 0.040 * h];
  const elF0 = ik2(sf[0], sf[1], hfx, hfy, 0.160 * h, 0.155 * h, -1);
  const elB0 = ik2(sb[0], sb[1], hbx, hby, 0.160 * h, 0.155 * h, -1);
  const knF0 = ik2(px + 0.015 * h, py, footF0[0], footF0[1], 0.222 * h, 0.215 * h, 1);
  const knB0 = ik2(px - 0.005 * h, py, footB0[0], footB0[1], 0.222 * h, 0.215 * h, 1);

  /* lying on the back, head to the left, legs toward the shooter */
  const lx = st.tx + 0.015 * h, ly = gy - 0.055 * h;
  const bounce = (t > 2.35 && t < 2.62) ? Math.sin((t - 2.35) / 0.27 * Math.PI) * 0.014 * h : 0;
  const L = {
    pelvis: [lx, ly], chest: [lx - 0.270 * h, ly - 0.035 * h - bounce], head: [lx - 0.378 * h, ly - 0.045 * h - bounce * 0.8],
    footF: [lx + 0.250 * h, gy - 0.045 * h], footB: [lx + 0.385 * h, gy - 0.035 * h],
    kneeF: [lx + 0.130 * h, gy - 0.165 * h - bounce * 0.5], kneeB: [lx + 0.190 * h, gy - 0.072 * h],
    handF: [lx - 0.330 * h, gy - 0.070 * h], handB: [lx - 0.150 * h, gy - 0.118 * h - bounce * 0.6],
    elF: [lx - 0.195 * h, gy - 0.180 * h], elB: [lx - 0.030 * h, gy - 0.160 * h]
  };
  const J = {
    pelvis: [lerp(px, L.pelvis[0], fallK), lerp(py, L.pelvis[1], fallK)],
    chest: [lerp(cx, L.chest[0], fallK), lerp(cy, L.chest[1], fallK)],
    head: [lerp(hdx, L.head[0], fallK), lerp(hdy, L.head[1], fallK)],
    footF: [lerp(footF0[0], L.footF[0], fallK), lerp(footF0[1], L.footF[1], fallK)],
    footB: [lerp(footB0[0], L.footB[0], fallK), lerp(footB0[1], L.footB[1], fallK)],
    kneeF: [lerp(knF0[0], L.kneeF[0], fallK), lerp(knF0[1], L.kneeF[1], fallK)],
    kneeB: [lerp(knB0[0], L.kneeB[0], fallK), lerp(knB0[1], L.kneeB[1], fallK)],
    elF: [lerp(elF0[0], L.elF[0], fallK), lerp(elF0[1], L.elF[1], fallK)],
    elB: [lerp(elB0[0], L.elB[0], fallK), lerp(elB0[1], L.elB[1], fallK)],
    handF: [lerp(hfx, L.handF[0], fallK), lerp(hfy, L.handF[1], fallK)],
    handB: [lerp(hbx, L.handB[0], fallK), lerp(hby, L.handB[1], fallK)]
  };
  return { h, gy, tx: st.tx, x, reactK, buckK, fallK, lurchK, J, headTilt: lerp(0.22 + 0.15 * Math.sin(t * 2.4 + 0.7) * (1 - reactK) + 0.45 * reactK, -0.65, fallK) };
}

function drawInfected(ctx, st, P, lk, flashK) {
  const h = P.h, J = P.J, sil = '#080c10';
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  /* back arm + back leg */
  seg(ctx, J.chest[0] - 0.048 * h, J.chest[1] + 0.040 * h, J.elB[0], J.elB[1], 0.046 * h, '#060a0d');
  seg(ctx, J.elB[0], J.elB[1], J.handB[0], J.handB[1], 0.036 * h, '#060a0d');
  seg(ctx, J.pelvis[0] - 0.006 * h, J.pelvis[1], J.kneeB[0], J.kneeB[1], 0.066 * h, sil);
  seg(ctx, J.kneeB[0], J.kneeB[1], J.footB[0], J.footB[1], 0.046 * h, sil);
  dot(ctx, J.footB[0] + 0.035 * h, J.footB[1] - 0.018 * h, 0.036 * h, '#05080b');

  /* front leg */
  seg(ctx, J.pelvis[0] + 0.012 * h, J.pelvis[1], J.kneeF[0], J.kneeF[1], 0.068 * h, sil);
  seg(ctx, J.kneeF[0], J.kneeF[1], J.footF[0], J.footF[1], 0.048 * h, sil);
  dot(ctx, J.footF[0] + 0.040 * h, J.footF[1] - 0.018 * h, 0.038 * h, '#05080b');

  /* torso: hunched thick stroke + shoulder/hip caps */
  seg(ctx, J.pelvis[0], J.pelvis[1], J.chest[0], J.chest[1], 0.138 * h, sil);
  dot(ctx, J.pelvis[0], J.pelvis[1], 0.072 * h, sil);
  dot(ctx, J.chest[0], J.chest[1], 0.070 * h, sil);

  /* tattered coat hem (fades out once the body is down) */
  if (P.fallK < 0.45) {
    ctx.save(); ctx.globalAlpha = 1 - P.fallK / 0.45;
    const sway = Math.sin(angOf(J.pelvis, J.chest) + P.x * 0.05) * 0.02 * h;
    poly(ctx, [
      [J.pelvis[0] - 0.095 * h, J.pelvis[1] - 0.030 * h], [J.pelvis[0] + 0.060 * h, J.pelvis[1] - 0.020 * h],
      [J.pelvis[0] + 0.070 * h + sway, J.pelvis[1] + 0.105 * h], [J.pelvis[0] + 0.020 * h, J.pelvis[1] + 0.075 * h],
      [J.pelvis[0] - 0.015 * h + sway, J.pelvis[1] + 0.130 * h], [J.pelvis[0] - 0.050 * h, J.pelvis[1] + 0.082 * h],
      [J.pelvis[0] - 0.105 * h + sway, J.pelvis[1] + 0.118 * h]
    ], '#0b1115');
    ctx.restore();
  }

  /* head */
  seg(ctx, J.chest[0], J.chest[1] - 0.02 * h, J.head[0], J.head[1], 0.046 * h, sil);
  dot(ctx, J.head[0], J.head[1], 0.054 * h, sil);
  // jaw / brow hint (no face): a small forward wedge
  const fc = Math.cos(P.headTilt), fs = Math.sin(P.headTilt);
  poly(ctx, [
    [J.head[0] + 0.030 * h * fc, J.head[1] + 0.030 * h * fs + 0.018 * h],
    [J.head[0] + 0.078 * h * fc, J.head[1] + 0.078 * h * fs + 0.026 * h],
    [J.head[0] + 0.040 * h * fc, J.head[1] + 0.040 * h * fs + 0.062 * h]
  ], sil);

  /* front arm (drawn over the torso) */
  dot(ctx, J.chest[0] + 0.016 * h, J.chest[1] + 0.036 * h, 0.044 * h, sil);
  seg(ctx, J.chest[0] + 0.016 * h, J.chest[1] + 0.036 * h, J.elF[0], J.elF[1], 0.048 * h, sil);
  seg(ctx, J.elF[0], J.elF[1], J.handF[0], J.handF[1], 0.038 * h, sil);
  dot(ctx, J.handF[0], J.handF[1], 0.030 * h, sil);
  dot(ctx, J.handB[0], J.handB[1], 0.027 * h, '#06090c');

  /* rim light on the side facing the lamp (right side of the body) */
  const rk = (1 - flashK) * (1 - P.fallK) * 0.46 * lk;
  if (rk > 0.02) {
    ctx.strokeStyle = 'rgba(' + COL.rim + ',' + rk.toFixed(3) + ')';
    ctx.lineWidth = Math.max(1.2, 0.010 * h);
    // chest -> belly front edge
    ctx.beginPath();
    ctx.moveTo(J.chest[0] + 0.050 * h, J.chest[1] - 0.015 * h);
    ctx.lineTo(J.pelvis[0] + 0.052 * h, J.pelvis[1] - 0.030 * h);
    ctx.stroke();
    // head right arc
    ctx.beginPath(); ctx.arc(J.head[0], J.head[1], 0.054 * h, -0.95, 0.75, false); ctx.stroke();
    // front thigh
    ctx.strokeStyle = 'rgba(' + COL.rim + ',' + (rk * 0.6).toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(J.kneeF[0] + 0.036 * h, J.kneeF[1] - 0.045 * h);
    ctx.lineTo(J.footF[0] + 0.022 * h, J.footF[1] - 0.050 * h);
    ctx.stroke();
  }
  ctx.restore();
}
function angOf(a, b) { return Math.atan2(b[1] - a[1], b[0] - a[0]); }

/* ───────────────────────── far infected ───────────────────────── */
function drawFarInfected(ctx, x, baseY, fh, t, o) {
  const a = o.alpha;
  if (a <= 0.01) return;
  ctx.save(); ctx.globalAlpha = a; ctx.lineCap = 'round';
  const col = '#070b0e';
  const sway = Math.sin(t * 1.5 + o.phase) * 0.05 * fh;
  const jolt = o.jolt || 0;
  const hipX = x + sway * 0.4, hipY = baseY - fh * 0.45;
  const shX = hipX + fh * (0.07 - 0.16 * jolt), shY = hipY - fh * 0.27 + fh * 0.02 * jolt;
  const step = Math.sin(t * 1.5 + o.phase) * 0.07 * fh * (o.walk || 0);
  seg(ctx, hipX - fh * 0.01, hipY, x - fh * 0.09 + step, baseY, fh * 0.085, col);
  seg(ctx, hipX + fh * 0.01, hipY, x + fh * 0.10 - step, baseY, fh * 0.085, col);
  seg(ctx, hipX, hipY, shX, shY, fh * 0.19, col);
  dot(ctx, shX + fh * 0.055, shY - fh * 0.055, fh * 0.075, col);
  // arms: one hangs, one reaches
  seg(ctx, shX, shY + fh * 0.03, shX + fh * (0.14 + 0.10 * jolt), shY + fh * (0.17 - 0.14 * jolt), fh * 0.055, col);
  seg(ctx, shX, shY + fh * 0.03, shX - fh * 0.03, shY + fh * 0.21, fh * 0.05, col);
  ctx.restore();
}

/* ───────────────────────── shot envelope helpers ───────────────────────── */
function flashAt(t, reduced) {
  const rt = t - IMP;
  let f = 0;
  if (rt < 0) f = 0;
  else if (rt < 0.015) f = 1.0;
  else if (rt < 0.037) f = 0.42;
  else if (rt < 0.10) f = 0.42 * (1 - (rt - 0.037) / 0.063);
  if (reduced) f = Math.min(f, 0.42);
  return f;
}

const SMOKE = (() => {
  const r = mulberry(0x51a7);
  const out = [];
  for (let i = 0; i < 18; i++) {
    out.push({
      dx: (r() - 0.42) * 0.42, dy: (r() - 0.55) * 0.30,
      vx: 0.34 + r() * 0.70, vy: -0.30 + r() * 0.42,
      r0: 0.030 + r() * 0.030, r1: 0.085 + r() * 0.13,
      delay: r() * 0.07, life: 2.3 + r() * 2.1, a: 0.14 + r() * 0.16
    });
  }
  return out;
})();

const DUST = (() => {
  const r = mulberry(0xd057);
  const out = [];
  for (let i = 0; i < 5; i++) out.push({ dx: (r() - 0.5) * 0.55, vx: (r() - 0.5) * 0.5, vy: -0.05 - r() * 0.10, r: 0.05 + r() * 0.05 });
  return out;
})();

/* ───────────────────────── render ───────────────────────── */
export function drawKill2(ctx, W, H, t, opts = {}) {
  if (!ctx || !(W > 2) || !(H > 2)) return;
  if (!isFinite(t)) t = 0;
  t = clamp(t, 0, KILL2.DUR);
  const reduced = !!opts.reducedMotion;
  const st = stageFor(W, H);
  const { Hf, gy, horizonY, tx, sx, lampX, lampY, poleX, unit } = st;
  const h = Hf;

  const lk = lampLevel(t);
  const flashK = flashAt(t, reduced);
  const washK = flashK >= 0.8 ? flashK : 0;
  const rt = t - IMP;
  const shakeK = (rt >= 0 && rt < 0.35 && !reduced) ? Math.exp(-rt / 0.05) : 0;

  /* camera: slow push-in, tiny handheld drift, 2-3 frame kick at the shot */
  const tp = t < IMP ? t : (t < IMP + 0.085 ? IMP : t);
  const push = 1 + 0.10 * smooth(tp / KILL2.DUR);
  const hh = reduced ? 0.3 : 1;
  let dx = (Math.sin(t * 1.7) * 0.0022 + Math.sin(t * 2.9 + 1.3) * 0.0011) * W * hh;
  let dy = (Math.sin(t * 1.3 + 0.6) * 0.0016 + Math.sin(t * 2.3 + 2.1) * 0.0009) * H * hh;
  dx += 0.011 * W * shakeK; dy += -0.019 * H * shakeK;
  const fx = (sx + tx) * 0.5, fy = gy - h * 0.46;

  let dpr = 1;
  try { if (ctx.canvas && ctx.canvas.width && W > 0) dpr = clamp(ctx.canvas.width / W, 1, 2.2); } catch (err) { dpr = 1; }
  const staticCv = buildStatic(st, dpr);

  ctx.save();
  ctx.translate(fx + dx, fy + dy);
  ctx.scale(push, push);
  ctx.translate(-fx, -fy);

  /* 1. static backdrop */
  if (staticCv) ctx.drawImage(staticCv, 0, 0, W, H);
  else paintStatic(ctx, st);

  /* 2. dynamic light + far beacon + fog */
  const rb = 0.35 + 0.35 * Math.max(0, Math.sin(t * 1.9 + 0.4));
  ctx.save(); ctx.globalAlpha = rb; dot(ctx, W * 0.61, horizonY - H * 0.255, Math.max(2, W * 0.004), 'rgba(200,70,45,0.5)'); ctx.restore();
  drawLampLight(ctx, st, t, lk);
  // lamp housing shadow line under the hood so the lamp reads as an object
  ctx.fillStyle = 'rgba(4,7,10,0.85)';
  ctx.fillRect(lampX - unit * 0.66, lampY - unit * 0.035, unit * 1.34, Math.max(1.5, unit * 0.055));
  drawFog(ctx, st, t, false);

  /* 3. muzzle wash (frame 1 only) goes under the figures so they stay hard silhouettes */
  if (washK > 0) {
    const wg = ctx.createLinearGradient(0, 0, W, H);
    wg.addColorStop(0, 'rgba(255,243,214,' + (0.86 * washK).toFixed(3) + ')');
    wg.addColorStop(0.6, 'rgba(248,206,148,' + (0.82 * washK).toFixed(3) + ')');
    wg.addColorStop(1, 'rgba(242,179,90,' + (0.78 * washK).toFixed(3) + ')');
    ctx.fillStyle = wg; ctx.fillRect(0, 0, W, H);
  }

  /* poses */
  const SP = soldierAt(t, st);
  const IP = infectedAt(t, st);
  const mz = SP.muzzle;

  /* 4. hard flash shadows thrown away from the muzzle */
  if (flashK > 0) {
    ctx.save(); ctx.globalAlpha = Math.min(1, flashK * 1.1);
    const sh1 = function (fx0, fx1, spread) {
      const g = ctx.createLinearGradient(fx0, gy, fx1, gy + h * 0.30);
      g.addColorStop(0, 'rgba(4,7,10,0.55)'); g.addColorStop(1, 'rgba(4,7,10,0)');
      ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(fx0 - h * 0.09, gy); ctx.lineTo(fx0 + h * 0.09, gy);
      ctx.lineTo(fx1 + h * spread, gy + h * 0.32); ctx.lineTo(fx1 - h * spread, gy + h * 0.32); ctx.closePath(); ctx.fill();
    };
    sh1(tx + 0.02 * h, tx - 1.15 * h, 0.30);
    sh1(sx + 0.02 * h, sx + 1.05 * h, 0.26);
    ctx.restore();
  }

  /* 5. far infected in the fog */
  const farFade = smooth((t - 3.8) / 2.0);
  const farBaseY = horizonY + h * 0.085;
  const farX1 = W * (st.portrait ? 0.46 : 0.24), farX2 = W * (st.portrait ? 0.555 : 0.315);
  const jolt = smooth((t - 1.705) / 0.05) * (1 - smooth((t - 1.95) / 0.5));
  const farA = (1 - farFade * 0.96) * (0.78 - 0.10 * smooth((t - 0.2) / 1.2));
  drawFarInfected(ctx, farX1 - 0.10 * W * farFade, farBaseY - 0.035 * H * farFade, 0.36 * h * (1 - 0.15 * farFade), t, { alpha: farA, phase: 0.4, jolt, walk: 0.5 + farFade });
  drawFarInfected(ctx, farX2 - 0.07 * W * farFade, farBaseY - 0.05 * H * farFade, 0.32 * h * (1 - 0.18 * farFade), t, { alpha: farA * 0.9, phase: 2.3, jolt, walk: 0.3 + farFade });

  /* 6. blood pool under where the body lands (drawn before the body) */
  const poolK = smooth((t - 2.30) / 1.3);
  if (poolK > 0) {
    const px = tx - 0.12 * h, py = gy + 0.012 * h;
    ctx.save();
    ctx.fillStyle = 'rgba(52,17,15,0.86)';
    ctx.beginPath(); ctx.ellipse(px, py, 0.20 * h + 0.17 * h * poolK, 0.026 * h + 0.024 * h * poolK, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(94,31,27,0.82)';
    ctx.beginPath(); ctx.ellipse(px - 0.03 * h, py - 0.004 * h, 0.13 * h + 0.12 * h * poolK, 0.016 * h + 0.014 * h * poolK, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /* 7. actors */
  drawInfected(ctx, st, IP, lk, flashK);

  /* blood mist right after impact (small, restrained) */
  const mistK = clamp((t - 1.80) / 0.5, 0, 1);
  if (t > 1.80 && mistK < 1) {
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const a = mistK, sp = 0.10 + i * 0.045;
      const mx = tx + 0.02 * h - sp * h * a * (1.2 + 0.2 * i);
      const my = gy - (0.56 + 0.05 * i) * h + 0.10 * h * a * a + (i - 2) * 0.02 * h * a;
      ctx.fillStyle = 'rgba(122,38,31,' + (0.42 * (1 - a)).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(mx, my, (0.022 + 0.028 * a + i * 0.004) * h, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  drawSoldier(ctx, st, SP, lk);

  /* 8. landing dust */
  if (t > 2.34 && t < 2.95) {
    const age = t - 2.34;
    ctx.save();
    for (const d of DUST) {
      const life = 0.55;
      if (age > life) continue;
      const a = (1 - age / life) * 0.22;
      ctx.fillStyle = 'rgba(201,207,196,' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(tx - 0.06 * h + d.dx * h + d.vx * h * age, gy - 0.02 * h + d.vy * h * age, (d.r + age * 0.22) * h, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* 9. brass casing */
  if (t > 1.712) {
    const SPe = soldierAt(1.712, st);
    const ej = SPe.rf(0.026 * h, -0.034 * h);
    const a = t - 1.712;
    const vx = 0.50 * h, vy = -0.70 * h, gAcc = 7.5 * h;
    let jumpT = (-vy + Math.sqrt(vy * vy + 2 * gAcc * 0.74 * h)) / gAcc;
    jumpT = clamp(jumpT, 0.30, 0.70);
    const xl = ej[0] + vx * jumpT, yl = gy - 0.008 * h;
    let cx, cy, spin, glintA = 1;
    if (a < jumpT) {
      cx = ej[0] + vx * a; cy = Math.min(gy - 0.008 * h, ej[1] + vy * a + 0.5 * gAcc * a * a);
      spin = a * 27;
    } else if (a < jumpT + 0.24) {
      const u = (a - jumpT) / 0.24;
      cx = xl + 0.10 * h * u; cy = yl - 4 * 0.10 * h * u * (1 - u);
      spin = jumpT * 27 + u * 7; glintA = 0.8;
    } else {
      cx = xl + 0.10 * h; cy = yl; spin = 1.05; glintA = 0;
    }
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(spin);
    const gl = glintA ? (0.62 + 0.38 * Math.abs(Math.sin(a * 31))) : 0.72;
    ctx.fillStyle = 'rgba(' + Math.round(lerp(176, 255, gl)) + ',' + Math.round(lerp(122, 227, gl)) + ',' + Math.round(lerp(44, 160, gl)) + ',1)';
    ctx.fillRect(-0.028 * h, -0.008 * h, 0.056 * h, 0.016 * h);
    ctx.fillStyle = 'rgba(70,46,16,0.9)'; ctx.fillRect(-0.028 * h, -0.008 * h, 0.012 * h, 0.016 * h);
    ctx.restore();
  }

  /* 10. smoke from the muzzle (thins by ~5.2 s) */
  if (t > 1.70) {
    const SP0 = soldierAt(1.72, st);
    // unchanged emitter point on the aim line, ahead of the short barrel, so the plume is identical to before
    const m0 = SP0.rf(-0.62 * h, 0);
    ctx.save();
    for (const p of SMOKE) {
      const age = t - 1.70 - p.delay;
      if (age <= 0 || age >= p.life) continue;
      const k = age / p.life;
      const px = m0[0] + (p.dx + p.vx * age + 0.075 * age * age * 1.4) * h;
      const py = m0[1] + (p.dy + p.vy * age - 0.035 * age) * h;
      const rad = (p.r0 + p.r1 * Math.sqrt(k)) * h;
      const al = p.a * Math.pow(1 - k, 1.15) * Math.min(1, age / 0.04);
      const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, 'rgba(214,208,194,' + al.toFixed(3) + ')');
      g.addColorStop(0.6, 'rgba(190,190,180,' + (al * 0.55).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(190,190,180,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, rad, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  /* 11. muzzle bloom (frame 1 and 2) */
  if (flashK > 0) {
    const bl = flashK;
    const rr2 = h * (0.55 + 0.35 * bl);
    ctx.save();
    // hard angular core along the aim line
    ctx.translate(mz[0], mz[1]);
    ctx.rotate(-SP.ang);
    ctx.fillStyle = 'rgba(255,246,224,' + (0.95 * Math.min(1, bl * 1.15)).toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(h * 0.86 * bl, 0); ctx.lineTo(h * 0.10 * bl, -h * 0.13 * bl); ctx.lineTo(-h * 0.10 * bl, 0); ctx.lineTo(h * 0.10 * bl, h * 0.13 * bl); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,225,160,' + (0.85 * bl).toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(-h * 0.21 * bl, 0); ctx.lineTo(h * 0.04 * bl, -h * 0.055 * bl); ctx.lineTo(h * 0.04 * bl, h * 0.055 * bl); ctx.closePath(); ctx.fill();
    ctx.restore();
    // radial bloom at the muzzle
    const g = ctx.createRadialGradient(mz[0], mz[1], 0, mz[0], mz[1], rr2);
    g.addColorStop(0, 'rgba(255,247,228,' + (0.95 * bl).toFixed(3) + ')');
    g.addColorStop(0.22, 'rgba(255,212,128,' + (0.72 * bl).toFixed(3) + ')');
    g.addColorStop(0.6, 'rgba(240,170,74,' + (0.26 * bl).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(240,170,74,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mz[0], mz[1], rr2, 0, TAU); ctx.fill();
    // hot light on the road in front of the muzzle
    ctx.save(); ctx.translate(mz[0], gy + h * 0.04); ctx.scale(1, 0.20);
    const g2 = ctx.createRadialGradient(0, 0, 0, 0, 0, h * 1.5);
    g2.addColorStop(0, 'rgba(255,224,160,' + (0.42 * bl).toFixed(3) + ')'); g2.addColorStop(1, 'rgba(255,224,160,0)');
    ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(0, 0, h * 1.5, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /* 12. thin foreground fog */
  drawFog(ctx, st, t, true);
  ctx.restore();

  /* 13. screen-space overlays: fade up from black, dim at the end, light top/bottom shade */
  if (t < 0.5) {
    ctx.fillStyle = 'rgba(4,7,10,' + (1 - smooth(t / 0.5)).toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
  }
  if (t > 5.55) {
    ctx.fillStyle = 'rgba(3,5,7,' + (0.24 * smooth((t - 5.55) / 0.45)).toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
  }
}
