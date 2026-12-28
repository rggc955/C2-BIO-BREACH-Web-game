// GLOBAL C2 // V3.0.0 — MENU WALL ART, SET A
// Six code-drawn live-feed scenes for the situation wall. Flat graphic shapes, one key light each,
// hard shadows, counted limbs, no text on canvas. Static layers are cached per size; dynamics are cheap.
// Every scene fills [0..W] x [0..H] in CSS pixels and works from phone portrait to ultrawide.

const TAU = Math.PI * 2;
const INK = '#07090b', SLATE = '#131a1f', UMBER = '#2a2420', SMOKE = '#2c383f', AMBER = '#d79a36',
  EMBER = '#c9582a', BLOOD = '#8f2a24', FOG = '#c9cfc4';

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function frac(v) { return v - Math.floor(v); }
function hashKey(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + clamp(a, 0, 1).toFixed(3) + ')';
}
function mix(a, b, t) {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const r = Math.round(lerp((A >> 16) & 255, (B >> 16) & 255, t));
  const g = Math.round(lerp((A >> 8) & 255, (B >> 8) & 255, t));
  const bl = Math.round(lerp(A & 255, B & 255, t));
  return 'rgb(' + r + ',' + g + ',' + bl + ')';
}

/* ── drawing primitives ─────────────────────────────────────────── */
function rect(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, Math.max(0, w), Math.max(0, h)); }
function rrect(c, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  c.beginPath();
  c.moveTo(x + rr, y);
  c.lineTo(x + w - rr, y); c.quadraticCurveTo(x + w, y, x + w, y + rr);
  c.lineTo(x + w, y + h - rr); c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  c.lineTo(x + rr, y + h); c.quadraticCurveTo(x, y + h, x, y + h - rr);
  c.lineTo(x, y + rr); c.quadraticCurveTo(x, y, x + rr, y);
  c.closePath();
}
function rfill(c, x, y, w, h, r, col) { rrect(c, x, y, w, h, r); c.fillStyle = col; c.fill(); }
function poly(c, pts, col) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
  if (col) { c.fillStyle = col; c.fill(); }
}
function circ(c, x, y, r, col) {
  c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU);
  if (col) { c.fillStyle = col; c.fill(); }
}
function ell(c, x, y, rx, ry, col, rot) {
  c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot || 0, 0, TAU);
  if (col) { c.fillStyle = col; c.fill(); }
}
function seg(c, x1, y1, x2, y2, w, col, cap) {
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
  c.lineWidth = w; c.strokeStyle = col; c.lineCap = cap || 'round'; c.stroke();
}
function curve(c, x1, y1, cx, cy, x2, y2, w, col) {
  c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(cx, cy, x2, y2);
  c.lineWidth = w; c.strokeStyle = col; c.lineCap = 'round'; c.stroke();
}
function vgrad(c, x, yTop, w, yBot, stops) {
  const g = c.createLinearGradient(0, yTop, 0, yBot);
  for (const s of stops) g.addColorStop(s[0], s[1]);
  c.fillStyle = g; c.fillRect(x, yTop, w, yBot - yTop);
}
function beam(c, x, y, wTop, wBot, len, col) {
  poly(c, [[x - wTop / 2, y], [x + wTop / 2, y], [x + wBot / 2, y + len], [x - wBot / 2, y + len]], col);
}

/* ── generic silhouettes (head, torso, 2 arms, 2 legs — always counted) ── */
function figure(c, x, y, h, o) {
  o = o || {};
  const col = o.color || '#06090b';
  const lean = o.lean || 0, tilt = o.tilt || 0;
  const hipY = y - h * 0.46, hipX = x;
  const tLen = h * 0.33;
  const shX = hipX + Math.sin(lean) * tLen, shY = hipY - Math.cos(lean) * tLen;
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = col;
  const lf = h * 0.46;
  const legL = o.legL == null ? 0.05 : o.legL, legR = o.legR == null ? -0.05 : o.legR;
  c.lineWidth = h * 0.1;
  c.beginPath(); c.moveTo(hipX - h * 0.035, hipY); c.lineTo(hipX - h * 0.035 + Math.sin(legL) * lf, hipY + Math.cos(legL) * lf); c.stroke();
  c.beginPath(); c.moveTo(hipX + h * 0.035, hipY); c.lineTo(hipX + h * 0.035 + Math.sin(legR) * lf, hipY + Math.cos(legR) * lf); c.stroke();
  c.lineWidth = h * 0.072;
  const arm = (a1, a2, side) => {
    const sx = shX + side * h * 0.03, sy = shY + h * 0.03;
    const ex = sx + Math.sin(a1) * h * 0.155, ey = sy + Math.cos(a1) * h * 0.155;
    const hx = ex + Math.sin(a1 + a2) * h * 0.15, hy = ey + Math.cos(a1 + a2) * h * 0.15;
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.lineTo(hx, hy); c.stroke();
    return [hx, hy];
  };
  const aL = o.armL || [0.08, 0.06], aR = o.armR || [0.08, 0.06];
  const handL = arm(aL[0], aL[1], -1);
  const handR = arm(aR[0], aR[1], 1);
  c.lineWidth = h * 0.165;
  c.beginPath(); c.moveTo(hipX, hipY); c.lineTo(shX, shY); c.stroke();
  c.lineWidth = h * 0.12;
  c.beginPath(); c.moveTo(shX - h * 0.055, shY + h * 0.025); c.lineTo(shX + h * 0.055, shY + h * 0.025); c.stroke();
  const hr = h * 0.068;
  const hx0 = shX + Math.sin(lean + tilt) * h * 0.10, hy0 = shY - Math.cos(lean + tilt) * h * 0.10;
  c.beginPath(); c.arc(hx0, hy0, hr, 0, TAU); c.fillStyle = col; c.fill();
  c.restore();
  return { handL, handR, headX: hx0, headY: hy0, headR: hr, shX, shY };
}

/* ── cached static layers + camera ──────────────────────────────── */
const LAYERS = new Map();
function layer(key, W, H, ctx, build) {
  let k = 1;
  try { const m = ctx.getTransform ? ctx.getTransform() : null; if (m && m.a) k = Math.abs(m.a) || 1; } catch (err) { k = 1; }
  k = clamp(k, 1, 2.5);
  const kr = Math.round(k * 100) / 100;
  const ck = key + '|' + Math.round(W) + 'x' + Math.round(H) + '@' + kr;
  const hit = LAYERS.get(ck);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.max(2, Math.ceil(W * kr));
  cv.height = Math.max(2, Math.ceil(H * kr));
  const c = cv.getContext('2d');
  if (!c) return null;
  c.setTransform(kr, 0, 0, kr, 0, 0);
  try { build(c, W, H, rng(hashKey(key))); } catch (err) { /* keep whatever was drawn */ }
  LAYERS.set(ck, cv);
  if (LAYERS.size > 18) LAYERS.delete(LAYERS.keys().next().value);
  return cv;
}
// Slow edge-safe push-in around a focus point (never reveals an empty edge).
function camera(ctx, W, H, p, fx, fy, depth) {
  const e = ease(clamp(p, 0, 1));
  const z = 1 + (depth == null ? 0.055 : depth) * e;
  const mvx = W - W / z, mvy = H - H / z;
  const ox = clamp(fx * W - W / (2 * z) + (e - 0.5) * mvx * 0.5, 0, mvx);
  const oy = clamp(fy * H - H / (2 * z) + (e - 0.5) * mvy * 0.25, 0, mvy);
  ctx.translate(-ox * z, -oy * z);
  ctx.scale(z, z);
}
function run(ctx, W, H, t, p, key, fx, fy, build, dyn) {
  if (!(W > 1) || !(H > 1)) return;
  const tt = Number.isFinite(t) ? Math.max(0, t) : 0;
  const pp = clamp(Number.isFinite(p) ? p : 0, 0, 1);
  ctx.save();
  camera(ctx, W, H, pp, fx, fy);
  const cv = layer(key, W, H, ctx, build);
  if (cv) ctx.drawImage(cv, 0, 0, W, H);
  if (dyn) dyn(ctx, W, H, tt, pp);
  ctx.restore();
}

/* =====================================================================
   1. a_quarantine — hospital loading dock at dusk.
   Key light: the glowing containment tent. Red strobe from the ambulance.
   ===================================================================== */
function qL(W, H) {
  const S = Math.min(W, H * 1.15);
  const land = W > H * 1.05;
  const gy = H * (land ? 0.80 : 0.62);
  const tw = Math.min(0.37 * W, 0.42 * S), th = tw * 0.70;
  const tx = Math.min(W * 0.53, W - W * 0.05 - tw);
  const ty = gy - th + H * 0.008;
  return { S, land, gy, tw, th, tx, ty };
}
function qBuild(c, W, H, rnd) {
  const L = qL(W, H), { S, gy, tw, th, tx, ty } = L;
  c.save();
  // dusk sky in flat bands, warm umber at the horizon right of centre
  vgrad(c, 0, 0, W, H * 0.62, [[0, '#0c1116'], [0.55, '#1a2229'], [0.86, '#3a3028'], [1, '#5a4126']]);
  vgrad(c, W * 0.40, H * 0.44, W * 0.60, H * 0.62, [[0, 'rgba(215,154,54,0)'], [1, 'rgba(215,154,54,0.20)']]);
  rect(c, 0, 0, W, H * 0.10, 'rgba(7,9,11,0.35)');
  // far skyline
  let x = 0;
  while (x < W * 0.76) {
    const bw = W * (0.035 + rnd() * 0.05), bh = H * (0.05 + rnd() * 0.10);
    const top = gy - H * 0.16 - bh;
    rect(c, x, top, bw, gy - top, mix('#0c1317', '#121a1f', rnd() * 0.4));
    for (let i = 0; i < 5; i++) {
      if (rnd() < 0.16) {
        const wx = x + bw * (0.15 + rnd() * 0.6), wy = top + bh * (0.15 + rnd() * 0.7);
        rect(c, wx, wy, Math.max(1.5, S * 0.006), Math.max(1.5, S * 0.008), rgba(AMBER, 0.35 + rnd() * 0.3));
      }
    }
    x += bw + W * (0.004 + rnd() * 0.012);
  }
  // hospital block on the right with the loading dock mouth
  const hx = W * 0.72;
  rect(c, hx, H * 0.08, W - hx, gy - H * 0.08, '#0f161a');
  rect(c, hx, H * 0.08, W - hx, Math.max(2, S * 0.008), '#1d2a30');
  // window strips
  for (let i = 0; i < 5; i++) {
    const wx = hx + W * (0.02 + i * 0.052);
    rect(c, wx, H * 0.15, W * 0.034, H * 0.085, i === 2 ? '#3b4c52' : '#0a1013');
    if (i === 2) rect(c, wx + 2, H * 0.15 + 2, W * 0.034 - 4, H * 0.03, 'rgba(201,207,196,0.22)');
  }
  // dock canopy + dark loading bay
  const bayX = W * 0.80, bayW = W * 0.115, bayTop = H * 0.42;
  rect(c, bayX, bayTop, bayW, gy - bayTop, '#04070a');
  for (let i = 0; i < 4; i++) rect(c, bayX, bayTop + i * H * 0.012, bayW, H * 0.004, '#1a2428');
  rect(c, bayX - W * 0.012, bayTop - H * 0.022, bayW + W * 0.024, H * 0.02, '#070b0e');
  // dock lamp: small amber cone on the bay frame
  rect(c, bayX + bayW * 0.42, bayTop - H * 0.036, W * 0.012, H * 0.010, '#e9c27a');
  // ground: wet dock apron
  vgrad(c, 0, gy, W, H, [[0, '#10171a'], [0.4, '#0b1114'], [1, '#070b0d']]);
  rect(c, 0, gy, W, Math.max(1.5, S * 0.006), '#24333a');
  // fence + low wall behind the ambulance on the left
  const fx0 = 0, fx1 = W * 0.34, fyTop = H * 0.60;
  rect(c, fx0, gy - H * 0.03, W * 0.36, H * 0.03, '#0b1114');
  for (let i = 0; i < 9; i++) {
    const px = lerp(fx0, fx1, i / 8);
    rect(c, px, fyTop, Math.max(1.2, S * 0.005), gy - H * 0.03 - fyTop, '#0d1418');
  }
  c.save(); c.globalAlpha = 0.32; c.strokeStyle = '#26343a'; c.lineWidth = Math.max(0.8, S * 0.0025);
  const meshStep = Math.max(7, S * 0.028);
  for (let gx = fx0 - (gy * 0.4); gx < fx1; gx += meshStep) {
    c.beginPath(); c.moveTo(gx, fyTop); c.lineTo(gx + (gy * 0.06 - fyTop), gy - H * 0.03); c.stroke();
  }
  c.restore();
  // amber spill from the tent across the apron (flat layered pools)
  const cx = tx + tw * 0.5, by = ty + th;
  poly(c, [[tx - tw * 0.10, by], [tx + tw * 1.10, by], [tx + tw * 1.55, gy + (H - gy) * 0.20], [tx - tw * 0.55, gy + (H - gy) * 0.20]], rgba(AMBER, 0.09));
  poly(c, [[tx + tw * 0.02, by], [tx + tw * 0.96, by], [tx + tw * 1.18, gy + (H - gy) * 0.14], [tx - tw * 0.22, gy + (H - gy) * 0.14]], rgba('#e8b25c', 0.11));
  // ambulance (left, rear doors open toward the tent)
  const vw = Math.min(W * 0.26, S * 0.44), vh = vw * 0.42;
  const vx = Math.max(W * 0.035, W * 0.05), vb = gy + (H - gy) * 0.075;
  c.save();
  // shadow
  ell(c, vx + vw * 0.52, vb + vh * 0.04, vw * 0.54, vh * 0.10, 'rgba(3,5,7,0.6)');
  // body
  rfill(c, vx + vw * 0.20, vb - vh * 0.94, vw * 0.78, vh * 0.86, vh * 0.05, '#343f44');
  rfill(c, vx + vw * 0.20, vb - vh * 0.94, vw * 0.78, vh * 0.22, vh * 0.05, '#3e4a4f');
  // cab (left)
  poly(c, [[vx, vb - vh * 0.18], [vx + vw * 0.03, vb - vh * 0.62], [vx + vw * 0.16, vb - vh * 0.70], [vx + vw * 0.22, vb - vh * 0.70], [vx + vw * 0.22, vb - vh * 0.18]], '#2c363b');
  poly(c, [[vx + vw * 0.055, vb - vh * 0.60], [vx + vw * 0.15, vb - vh * 0.665], [vx + vw * 0.20, vb - vh * 0.665], [vx + vw * 0.20, vb - vh * 0.56], [vx + vw * 0.055, vb - vh * 0.56]], '#0b1216');
  // side stripe + side window (no letters, no cross)
  rect(c, vx + vw * 0.22, vb - vh * 0.46, vw * 0.74, vh * 0.07, rgba(AMBER, 0.55));
  // rear opening facing the tent (right side of the box)
  rect(c, vx + vw * 0.94, vb - vh * 0.82, vw * 0.035, vh * 0.66, '#05080a');
  // open rear door leaf
  poly(c, [[vx + vw * 0.965, vb - vh * 0.86], [vx + vw * 1.075, vb - vh * 0.78], [vx + vw * 1.075, vb - vh * 0.06], [vx + vw * 0.965, vb - vh * 0.16]], '#414d52');
  // roof light bar (cells drawn bright by the dynamic strobe)
  rfill(c, vx + vw * 0.075, vb - vh * 0.755, vw * 0.085, vh * 0.065, 2, '#151f24');
  // wheels
  circ(c, vx + vw * 0.13, vb - vh * 0.01, vh * 0.145, '#05080a');
  circ(c, vx + vw * 0.13, vb - vh * 0.01, vh * 0.065, '#273135');
  circ(c, vx + vw * 0.81, vb - vh * 0.01, vh * 0.145, '#05080a');
  circ(c, vx + vw * 0.81, vb - vh * 0.01, vh * 0.065, '#273135');
  // warm rim from the tent on the rear edge
  seg(c, vx + vw * 1.0, vb - vh * 0.92, vx + vw * 1.0, vb - vh * 0.16, Math.max(1.2, S * 0.004), rgba('#e8b25c', 0.5));
  c.restore();
  // (vent pipe on the hospital wall)
  rect(c, W * 0.955, H * 0.34, Math.max(2, S * 0.008), H * 0.10, '#1c262b');
  rfill(c, W * 0.950, H * 0.335, Math.max(4, S * 0.018), Math.max(3, S * 0.012), 1, '#263238');
  // containment tent (focal)
  c.save();
  seg(c, tx + tw * 0.05, ty + th * 0.10, tx - tw * 0.14, ty + th, 1.4, '#0a0e10');
  seg(c, tx + tw * 0.95, ty + th * 0.10, tx + tw * 1.14, ty + th, 1.4, '#0a0e10');
  poly(c, [[tx, ty + th], [tx + tw * 0.05, ty], [tx + tw * 0.95, ty], [tx + tw, ty + th]], '#070b0d');
  const tg = c.createLinearGradient(0, ty + th, 0, ty);
  tg.addColorStop(0, '#eab35b'); tg.addColorStop(0.45, '#cf8c36'); tg.addColorStop(1, '#7d4d22');
  poly(c, [[tx + tw * 0.045, ty + th - 2], [tx + tw * 0.085, ty + th * 0.03], [tx + tw * 0.915, ty + th * 0.03], [tx + tw * 0.955, ty + th - 2]], tg);
  poly(c, [[tx + tw * 0.085, ty + th * 0.03], [tx + tw * 0.13, ty + th * 0.15], [tx + tw * 0.87, ty + th * 0.15], [tx + tw * 0.915, ty + th * 0.03]], '#a8692b');
  for (let i = 1; i < 6; i++) {
    const u = i / 6;
    seg(c, lerp(tx + tw * 0.085, tx + tw * 0.915, u), ty + th * 0.03, lerp(tx + tw * 0.045, tx + tw * 0.955, u), ty + th - 2, Math.max(1, tw * 0.012), 'rgba(66,40,18,0.55)');
  }
  seg(c, tx + tw * 0.07, ty + th * 0.34, tx + tw * 0.93, ty + th * 0.34, Math.max(1, tw * 0.01), 'rgba(66,40,18,0.45)');
  // door
  const dx = tx + tw * 0.28, dw = tw * 0.27, dTop = ty + th * 0.32, dBot = ty + th - 2;
  poly(c, [[dx, dBot], [dx + dw * 0.12, dTop + dw * 0.25], [dx + dw * 0.5, dTop], [dx + dw * 0.88, dTop + dw * 0.25], [dx + dw, dBot]], '#6b3d1b');
  poly(c, [[dx + dw * 0.18, dBot - 2], [dx + dw * 0.30, dTop + dw * 0.40], [dx + dw * 0.5, dTop + dw * 0.22], [dx + dw * 0.70, dTop + dw * 0.40], [dx + dw * 0.82, dBot - 2]], '#f5ca7c');
  seg(c, dx + dw * 0.18, dBot - 2, dx + dw * 0.34, dTop + dw * 0.42, Math.max(1.5, tw * 0.014), '#4a2b12');
  seg(c, dx + dw * 0.82, dBot - 2, dx + dw * 0.66, dTop + dw * 0.42, Math.max(1.5, tw * 0.014), '#4a2b12');
  // plastic folds on the right panel
  poly(c, [[tx + tw * 0.74, ty + th * 0.42], [tx + tw * 0.86, ty + th * 0.62], [tx + tw * 0.78, ty + th * 0.66]], 'rgba(74,43,18,0.26)');
  poly(c, [[tx + tw * 0.84, ty + th * 0.70], [tx + tw * 0.93, ty + th * 0.84], [tx + tw * 0.85, ty + th - 6]], 'rgba(74,43,18,0.22)');
  poly(c, [[tx + tw * 0.10, ty + th * 0.50], [tx + tw * 0.17, ty + th * 0.72], [tx + tw * 0.11, ty + th * 0.80]], 'rgba(255,220,150,0.16)');
  // sandbags at the feet
  rfill(c, tx - tw * 0.04, ty + th - th * 0.055, tw * 0.15, th * 0.075, 2, '#3a3a30');
  rfill(c, tx + tw * 0.86, ty + th - th * 0.045, tw * 0.16, th * 0.06, 2, '#34352d');
  // roof vent
  rfill(c, tx + tw * 0.60, ty - th * 0.005, tw * 0.11, th * 0.075, 2, '#12181b');
  c.restore();
  // static reflection bars: amber under the tent, pale under the dock bay
  for (let i = 0; i < 9; i++) {
    const rx = tx - tw * 0.1 + tw * 1.2 * (i / 8) + (rnd() - 0.5) * tw * 0.05;
    const rh = (H - gy) * (0.18 + rnd() * 0.42), rw = Math.max(1.6, tw * (0.022 + rnd() * 0.03));
    rect(c, rx, gy + (H - gy) * 0.03 + rnd() * (H - gy) * 0.08, rw, rh, rgba('#e8b25c', 0.10 + rnd() * 0.10));
  }
  for (let i = 0; i < 5; i++) {
    const rx = bayX + bayW * (0.1 + i * 0.2);
    rect(c, rx, gy + (H - gy) * 0.02, Math.max(1.4, S * 0.012), (H - gy) * (0.12 + rnd() * 0.2), rgba(FOG, 0.07 + rnd() * 0.05));
  }
  // puddles with a hard pale lip
  ell(c, W * 0.24, gy + (H - gy) * 0.32, S * 0.075, S * 0.011, '#060a0c');
  ell(c, W * 0.24, gy + (H - gy) * 0.32 - S * 0.008, S * 0.06, S * 0.003, rgba(FOG, 0.14));
  ell(c, W * 0.90, gy + (H - gy) * 0.22, S * 0.06, S * 0.009, '#060a0c');
  // debris: dropped papers near the path
  const p1 = [[W * 0.40, gy + (H - gy) * 0.26], [W * 0.43, gy + (H - gy) * 0.24], [W * 0.437, gy + (H - gy) * 0.27], [W * 0.407, gy + (H - gy) * 0.29]];
  poly(c, p1, rgba(FOG, 0.28));
  const p2 = [[W * 0.47, gy + (H - gy) * 0.36], [W * 0.49, gy + (H - gy) * 0.35], [W * 0.495, gy + (H - gy) * 0.375], [W * 0.475, gy + (H - gy) * 0.39]];
  poly(c, p2, rgba(FOG, 0.2));
  c.restore();
}
function qDyn(c, W, H, t, p) {
  const L = qL(W, H), { S, gy, tw, th, tx, ty } = L;
  // ambulance strobe: two hard pulses per 1.2 s cycle
  const cyc = frac(t / 1.2);
  const strobe = Math.pow(Math.max(0, Math.sin(cyc * TAU)), 8);
  const vw = Math.min(W * 0.26, S * 0.44), vh = vw * 0.42;
  const vx = Math.max(W * 0.035, W * 0.05), vb = gy + (H - gy) * 0.075;
  if (strobe > 0.02) {
    // red wash on the apron and in the air toward the tent
    poly(c, [[vx + vw * 0.10, vb - vh * 0.78], [vx + vw * 0.16, vb - vh * 0.78], [vx + vw * 1.55, vb + (H - vb) * 0.46], [vx - vw * 0.18, vb + (H - vb) * 0.46]], rgba('#d8503a', 0.16 * strobe));
    poly(c, [[vx + vw * 0.06, vb], [vx + vw * 1.05, vb], [vx + vw * 1.5, vb + (H - vb) * 0.52], [vx - vw * 0.2, vb + (H - vb) * 0.52]], rgba('#d8503a', 0.10 * strobe));
    // light bar cells + roof rim
    rfill(c, vx + vw * 0.08, vb - vh * 0.75, vw * 0.036, vh * 0.05, 1, rgba('#ffd9c4', 0.35 + 0.65 * strobe));
    rfill(c, vx + vw * 0.12, vb - vh * 0.75, vw * 0.036, vh * 0.05, 1, rgba('#ffd9c4', 0.2 + 0.8 * strobe));
    seg(c, vx + vw * 0.22, vb - vh * 0.935, vx + vw * 0.95, vb - vh * 0.935, Math.max(1.2, S * 0.004), rgba('#ff8a66', 0.6 * strobe));
  }
  // tent glow breathing + door flicker
  const br = 0.5 + 0.5 * Math.sin(t * 1.7);
  const fl = 0.6 + 0.4 * Math.sin(t * 9.3) * Math.sin(t * 3.1);
  poly(c, [[tx + tw * 0.045, ty + th - 2], [tx + tw * 0.085, ty + th * 0.03], [tx + tw * 0.915, ty + th * 0.03], [tx + tw * 0.955, ty + th - 2]], rgba('#ffd58a', 0.05 + 0.06 * br));
  const dx = tx + tw * 0.28, dw = tw * 0.27, dTop = ty + th * 0.32, dBot = ty + th - 2;
  poly(c, [[dx + dw * 0.18, dBot - 2], [dx + dw * 0.30, dTop + dw * 0.40], [dx + dw * 0.5, dTop + dw * 0.22], [dx + dw * 0.70, dTop + dw * 0.40], [dx + dw * 0.82, dBot - 2]], rgba('#ffe1a3', 0.08 + 0.12 * fl));
  // shimmer on the wet reflections
  for (let i = 0; i < 5; i++) {
    const rx = tx + tw * (0.05 + i * 0.23), rh = (H - gy) * (0.08 + 0.05 * Math.sin(t * 2.2 + i * 1.3));
    rect(c, rx, gy + (H - gy) * (0.10 + i * 0.03), Math.max(1.5, tw * 0.028), Math.max(2, rh), rgba('#ffd58a', 0.07 + 0.06 * Math.sin(t * 2.6 + i)));
  }
  // hazmat duo carrying a stretcher to the tent
  const hh = S * 0.19;
  const walk = 1 - ease(clamp((t - 3.1) / 0.9, 0, 1));
  const u = ease(clamp(t / 3.4, 0, 1));
  const cx = lerp(W * 0.315, W * 0.475, u), fy = gy + (H - gy) * 0.20;
  const sep = S * 0.115;
  const ph = t * 5.4;
  const stride = Math.sin(ph) * 0.42 * walk;
  const bob = Math.abs(Math.sin(ph)) * hh * 0.012 * walk;
  // ground shadow
  ell(c, cx, fy + hh * 0.03, sep * 1.5, hh * 0.07, 'rgba(3,5,7,0.5)');
  const suit = '#bfb59e', suitLit = '#e2b371', visor = '#0a1013';
  // stretcher bar + sheet between the two carriers
  const barY = fy - hh * 0.40 - bob + hh * 0.005;
  seg(c, cx - sep * 0.52, barY, cx + sep * 0.52, barY, Math.max(2, hh * 0.03), '#1a2125');
  rfill(c, cx - sep * 0.44, barY - hh * 0.075, sep * 0.88, hh * 0.085, hh * 0.02, '#a9a595');
  ell(c, cx - sep * 0.27, barY - hh * 0.085, hh * 0.075, hh * 0.04, '#c2beae');
  rect(c, cx - sep * 0.12, barY - hh * 0.078, sep * 0.5, hh * 0.022, rgba(BLOOD, 0.5));
  // rear carrier (left), then front carrier (right)
  const drawCarrier = (x0, legLead, lit) => {
    const rim = lit ? suitLit : mix(suitLit, suit, 0.25);
    figure(c, x0 + 2, fy - bob - 1, hh, { color: rim, lean: 0.16, legL: legLead * stride + 0.06, legR: -legLead * stride - 0.04, armL: [1.02, 0.32], armR: [1.02, 0.32], armW: 0.085 });
    const f = figure(c, x0, fy - bob, hh, { color: suit, lean: 0.16, legL: legLead * stride + 0.06, legR: -legLead * stride - 0.04, armL: [1.02, 0.32], armR: [1.02, 0.32], armW: 0.085 });
    // dark visor block, no face
    rfill(c, f.headX + f.headR * 0.02, f.headY - f.headR * 0.30, f.headR * 1.25, f.headR * 0.62, f.headR * 0.22, visor);
  };
  drawCarrier(cx - sep * 0.5, 1, true);
  drawCarrier(cx + sep * 0.5, -1, true);
  // vent steam
  const vpx = W * 0.955 + S * 0.009, vpy = H * 0.335;
  for (let i = 0; i < 6; i++) {
    const pu = frac(t * 0.20 + i / 6);
    const px = vpx + Math.sin(pu * 6.2 + i * 1.7) * S * 0.035 - pu * S * 0.075;
    const py = vpy - pu * H * 0.22;
    const r = S * (0.012 + pu * 0.05);
    circ(c, px, py, r, rgba(FOG, 0.17 * (1 - pu) * (1 - pu) + 0.02));
  }
  // slow fog band drifting across the apron
  ell(c, ((t * 0.022) % 1.3 - 0.15) * W, gy + (H - gy) * 0.10, W * 0.32, H * 0.035, rgba(FOG, 0.045));
}

/* =====================================================================
   2. a_bridge — night river bridge packed with stopped traffic.
   Key light: floodlight tower at the checkpoint. Brake lights trail red.
   ===================================================================== */
function brL(W, H) {
  const S = Math.min(W, H * 1.3);
  const land = W > H * 1.05;
  const dy = H * (land ? 0.56 : 0.42);
  const nearY = H * (land ? 0.605 : 0.47);
  const hz = H * (land ? 0.50 : 0.36);
  return { S, land, dy, nearY, hz, waterY: dy + H * 0.075, lx: W * 0.635 };
}
function brCar(c, x, baseY, len, h, col, dir, tailOn, headOn) {
  // side-view car. dir = -1 faces left (tail on the right), +1 faces right.
  c.save();
  const bodyTop = baseY - h * 0.66;
  ell(c, x + len * 0.5, baseY + h * 0.05, len * 0.54, h * 0.1, 'rgba(2,4,6,0.55)');
  rfill(c, x, bodyTop, len, h * 0.58, h * 0.12, col);
  // cabin
  const c0 = x + len * 0.24, c1 = x + len * 0.76, c2 = x + len * 0.66, c3 = x + len * 0.34;
  const cab = dir < 0 ? [[c0, bodyTop], [c3 + len * 0.02, bodyTop - h * 0.34], [c2 - len * 0.03, bodyTop - h * 0.34], [c1, bodyTop]] : [[c0, bodyTop], [c3, bodyTop - h * 0.34], [c2, bodyTop - h * 0.34], [c1 + len * 0.03, bodyTop]];
  poly(c, cab, mix(col, '#2b3a42', 0.25));
  poly(c, [[c0 + len * 0.05, bodyTop - h * 0.03], [c3 + len * 0.03, bodyTop - h * 0.29], [c3 + len * 0.16, bodyTop - h * 0.29], [c0 + len * 0.17, bodyTop - h * 0.03]], '#0a1216');
  poly(c, [[c2 - len * 0.06, bodyTop - h * 0.03], [c2 - len * 0.04, bodyTop - h * 0.29], [c1 + (dir < 0 ? -len * 0.03 : len * 0.03), bodyTop - h * 0.29], [c1 - len * 0.02, bodyTop - h * 0.03]], '#0a1216');
  // wheels
  const wr = h * 0.17;
  circ(c, x + len * 0.22, baseY - wr * 0.15, wr, '#04070a');
  circ(c, x + len * 0.22, baseY - wr * 0.15, wr * 0.45, '#222d32');
  circ(c, x + len * 0.79, baseY - wr * 0.15, wr, '#04070a');
  circ(c, x + len * 0.79, baseY - wr * 0.15, wr * 0.45, '#222d32');
  // lamps
  const lampY = bodyTop + h * 0.22, lampH = h * 0.13, lampW = len * 0.055;
  const tailX = dir < 0 ? x + len - lampW : x;
  const headX = dir < 0 ? x : x + len - lampW;
  rect(c, tailX, lampY, lampW, lampH, tailOn ? '#f05a3c' : rgba(BLOOD, 0.55));
  if (tailOn) rfill(c, tailX - lampW * 0.15, lampY - lampH * 0.1, lampW * 1.3, lampH * 1.2, 2, rgba('#ff7a52', 0.35));
  rect(c, headX, lampY, lampW, lampH, headOn ? '#f4dca6' : rgba(SMOKE, 0.7));
  if (headOn) rfill(c, headX - lampW * 0.1, lampY - lampH * 0.1, lampW * 1.2, lampH * 1.2, 2, rgba('#f4dca6', 0.3));
  c.restore();
}
function brTruck(c, x, baseY, len, h, col, dir) {
  c.save();
  const bodyTop = baseY - h;
  ell(c, x + len * 0.5, baseY + h * 0.06, len * 0.54, h * 0.09, 'rgba(2,4,6,0.55)');
  // box
  rfill(c, dir < 0 ? x : x + len * 0.24, bodyTop - h * 0.14, len * 0.76, h * 0.86, h * 0.04, col);
  // cab
  const cabX = dir < 0 ? x + len * 0.76 : x;
  rfill(c, cabX, bodyTop + h * 0.12, len * 0.24, h * 0.62, h * 0.08, mix(col, '#26333a', 0.3));
  rect(c, cabX + len * 0.04, bodyTop + h * 0.2, len * 0.15, h * 0.2, '#0a1216');
  // wheels
  const wr = h * 0.15;
  for (const u of dir < 0 ? [0.14, 0.60, 0.88] : [0.12, 0.40, 0.86]) { circ(c, x + len * u, baseY - wr * 0.15, wr, '#04070a'); circ(c, x + len * u, baseY - wr * 0.15, wr * 0.42, '#222d32'); }
  // lamps: rear marker (left end if facing right) + tail
  const tailX = dir < 0 ? x + len - len * 0.04 : x;
  rect(c, tailX, bodyTop + h * 0.3, len * 0.035, h * 0.1, '#f05a3c');
  rfill(c, tailX - 2, bodyTop + h * 0.28, len * 0.05, h * 0.14, 2, rgba('#ff7a52', 0.3));
  c.restore();
}
function brBuild(c, W, H, rnd) {
  const L = brL(W, H), { S, dy, nearY, hz, waterY, lx } = L;
  c.save();
  // night sky
  vgrad(c, 0, 0, W, waterY, [[0, '#070b0f'], [0.55, '#0d1419'], [0.92, '#1a1d1e'], [1, '#2a231c']]);
  // far bank glow + skyline
  vgrad(c, W * 0.30, hz - H * 0.10, W * 0.70, hz, [[0, 'rgba(215,154,54,0)'], [1, 'rgba(215,154,54,0.17)']]);
  let x = W * 0.30;
  while (x < W) {
    const bw = W * (0.03 + rnd() * 0.045), bh = H * (0.03 + rnd() * 0.085);
    rect(c, x, hz - bh, bw, bh, '#0a1013');
    for (let i = 0; i < 4; i++) if (rnd() < 0.2) rect(c, x + bw * (0.15 + rnd() * 0.6), hz - bh * (0.2 + rnd() * 0.6), Math.max(1.2, S * 0.005), Math.max(1.2, S * 0.006), rgba(AMBER, 0.3 + rnd() * 0.35));
    x += bw + W * (0.002 + rnd() * 0.006);
  }
  // tall far tower with beacon (left of centre)
  rect(c, W * 0.205, hz - H * 0.24, W * 0.018, H * 0.24, '#080d10');
  rect(c, W * 0.200, hz - H * 0.265, W * 0.028, H * 0.03, '#080d10');
  rect(c, W * 0.20, hz - H * 0.012, W, H * 0.014, '#0b1114');
  // bridge arch + hangers behind the deck
  const a0 = W * 0.06, a1 = W * 0.94, aTop = H * 0.20, aBase = dy - H * 0.045;
  c.beginPath(); c.moveTo(a0, aBase); c.quadraticCurveTo(W * 0.5, aTop - (aBase - aTop) * 0.9, a1, aBase);
  c.lineWidth = Math.max(2.5, S * 0.014); c.strokeStyle = '#0a1013'; c.stroke();
  c.beginPath(); c.moveTo(a0, aBase + H * 0.02); c.quadraticCurveTo(W * 0.5, aTop - (aBase - aTop) * 0.9 + H * 0.02, a1, aBase + H * 0.02);
  c.lineWidth = Math.max(1.5, S * 0.008); c.strokeStyle = '#0d1418'; c.stroke();
  for (let i = 1; i < 14; i++) {
    const u = i / 14, ax = lerp(a0, a1, u);
    const arcY = aBase - Math.sin(u * Math.PI) * (aBase - (aTop - (aBase - aTop) * 0.9)) * 0.5 - H * 0.0;
    // sample the quadratic: y = (1-u)^2*aBase + 2(1-u)u*ctrl + u^2*aBase
    const ctrlY = aTop - (aBase - aTop) * 0.9;
    const ay = (1 - u) * (1 - u) * aBase + 2 * (1 - u) * u * ctrlY + u * u * aBase;
    seg(c, ax, ay, ax, dy, Math.max(1, S * 0.0035), 'rgba(10,16,19,0.9)');
  }
  // river below
  vgrad(c, 0, waterY, W, H, [[0, '#0c171c'], [0.35, '#081014'], [1, '#05090c']]);
  rect(c, 0, waterY, W, Math.max(1.5, S * 0.005), '#1d2f36');
  // piers
  for (const u of [0.16, 0.5, 0.84]) {
    rect(c, W * u - W * 0.011, dy, W * 0.022, H - dy, '#070c0f');
    rect(c, W * u - W * 0.016, dy + H * 0.028, W * 0.032, H * 0.012, '#070c0f');
  }
  // deck slab
  rect(c, 0, dy - H * 0.008, W, H * 0.018, '#1a262b');
  rect(c, 0, dy + H * 0.008, W, H * 0.036, '#080d10');
  rect(c, 0, dy + H * 0.042, W, Math.max(1.2, S * 0.004), '#1b2a30');
  // far lane: small traffic, faces right (headlights toward the checkpoint)
  const farH = S * 0.058, farL = S * 0.145;
  let fx = W * 0.30;
  let k = 0;
  while (fx < W * 1.02) {
    const len = farL * (0.86 + rnd() * 0.3), col = ['#0d1317', '#171f24', '#221c18', '#131a1d'][k % 4];
    brCar(c, fx, dy + H * 0.004, len, farH, col, 1, false, rnd() < 0.65);
    fx += len + farL * (0.12 + rnd() * 0.14);
    k++;
    if (k === 5) { brTruck(c, fx, dy + H * 0.002, farL * 2.1, farH * 1.45, '#141c20', 1); fx += farL * 2.1 + farL * 0.22; }
  }
  // bridge lamp posts (small heads; quiet amber)
  for (const u of [0.32, 0.48, 0.80]) {
    const px = W * u, py = dy - H * 0.005;
    rect(c, px, py - H * 0.115, Math.max(1.5, S * 0.006), H * 0.115, '#0a1013');
    rect(c, px - S * 0.008, py - H * 0.122, S * 0.03, S * 0.008, '#0a1013');
    rfill(c, px + S * 0.014, py - H * 0.117, S * 0.014, S * 0.008, 2, rgba('#f0c272', 0.85));
  }
  // near lane: faces left, so brake lights read on the right of each car. A gap is kept for the checkpoint.
  const nearH = S * 0.085, nearL = S * 0.205;
  // lone abandoned car on the empty left span
  brCar(c, W * 0.075, nearY, nearL * 0.92, nearH, '#11181c', -1, false, false);
  // lead car of the queue, stopped short of the checkpoint gap
  brCar(c, W * 0.33, nearY, nearL * 0.84, nearH, '#161e23', -1, true, true);
  // jam resumes to the right of the checkpoint: a box truck, then another car if it fits
  const jamX = W * 0.705;
  const tl = Math.max(nearL * 0.8, Math.min(nearL * 1.55, W - jamX - 6));
  brTruck(c, jamX, nearY, tl, nearH * 1.48, '#0f161a', -1);
  let nx = jamX + tl + nearL * 0.08;
  k = 0;
  while (nx < W * 0.985) {
    const len = Math.min(nearL * 0.9, W - nx - 2);
    if (len < nearL * 0.62) break;
    brCar(c, nx, nearY, len, nearH, ['#0c1216', '#201a16'][k % 2], -1, true, true);
    nx += len + nearL * 0.08;
    k++;
  }
  // deck lane dashes (left empty span reads as lanes)
  for (let i = 0; i < 4; i++) rect(c, W * (0.03 + i * 0.055), dy + H * 0.024, W * 0.03, Math.max(1.2, S * 0.005), 'rgba(201,207,196,0.22)');
  // checkpoint: tower + cone + booth + barrier + two officers, standing in the gap in the traffic
  const ty = dy - H * 0.005, twrH = H * 0.30, cxm = lx + S * 0.02;
  rect(c, cxm - S * 0.006, ty - twrH, S * 0.012, twrH, '#0a1013');
  rect(c, cxm - S * 0.062, ty - twrH - S * 0.004, S * 0.124, S * 0.012, '#0a1013');
  for (const u of [-0.042, -0.014, 0.014, 0.042]) rfill(c, cxm + S * u - S * 0.011, ty - twrH + S * 0.004, S * 0.022, S * 0.016, 2, '#f3e3b6');
  // hard cone down onto the checkpoint
  const coneTop = ty - twrH + S * 0.018;
  poly(c, [[cxm - S * 0.05, coneTop], [cxm + S * 0.05, coneTop], [cxm + S * 0.19, ty + S * 0.02], [cxm - S * 0.15, ty + S * 0.02]], rgba('#dfe6dc', 0.11));
  poly(c, [[cxm - S * 0.03, coneTop], [cxm + S * 0.03, coneTop], [cxm + S * 0.09, ty + S * 0.02], [cxm - S * 0.07, ty + S * 0.02]], rgba('#dfe6dc', 0.10));
  // lit pool on the deck around the booth
  ell(c, cxm, ty + S * 0.03, S * 0.17, S * 0.024, rgba('#dfe6dc', 0.13));
  // booth (left of the mast)
  rfill(c, cxm - S * 0.125, ty - S * 0.080, S * 0.075, S * 0.080, 2, '#1a2429');
  rect(c, cxm - S * 0.115, ty - S * 0.069, S * 0.055, S * 0.032, '#e9d9a8');
  // barrier arm with stripes
  c.save();
  c.translate(cxm - S * 0.045, ty - S * 0.045); c.rotate(-0.06);
  rect(c, 0, 0, S * 0.115, S * 0.016, '#d8d2c0');
  for (let i = 0; i < 3; i++) rect(c, S * 0.012 + i * S * 0.032, 0, S * 0.016, S * 0.016, '#2a2420');
  c.restore();
  // two officers at the barrier (small silhouettes, counted limbs)
  figure(c, cxm - S * 0.075, ty + S * 0.034, S * 0.095, { color: '#06090b', legL: 0.16, legR: -0.14 });
  figure(c, cxm + S * 0.012, ty + S * 0.036, S * 0.1, { color: '#06090b', legL: -0.12, legR: 0.16, armL: [0.45, 0.5], armR: [0.35, 0.4] });
  c.restore();
}
function brDyn(c, W, H, t, p) {
  const L = brL(W, H), { S, dy, nearY, hz, waterY, lx } = L;
  // far tower beacon
  const bk = Math.pow(Math.max(0, Math.sin(t * 1.5)), 6);
  circ(c, W * 0.214, hz - H * 0.272, Math.max(1.6, S * 0.007), rgba('#ff6a48', 0.35 + 0.65 * bk));
  circ(c, W * 0.214, hz - H * 0.272, Math.max(5, S * 0.018), rgba('#ff6a48', 0.16 * bk));
  // water shimmer + reflections
  const wob = Math.sin(t * 1.8) * S * 0.004;
  for (let i = 0; i < 7; i++) {
    const wy = waterY + H * 0.02 + i * H * 0.022;
    const wx = W * (0.52 + 0.36 * frac(i * 0.37 + t * 0.03));
    rect(c, wx + wob * (i % 2 ? 1 : -1), wy, W * (0.03 + 0.03 * frac(i * 0.7)), Math.max(1, S * 0.003), rgba(FOG, 0.06 + 0.03 * Math.sin(t * 2 + i)));
  }
  // tail-light reflections under the jam (broken red bars, shimmering)
  for (let i = 0; i < 12; i++) {
    const rx = lerp(W * 0.42, W * 0.96, i / 11) + Math.sin(t * 0.9 + i) * S * 0.006;
    const rh = H * (0.035 + 0.022 * Math.sin(t * 2.1 + i * 1.4));
    rect(c, rx, waterY + H * 0.03 + H * (0.012 + 0.02 * frac(i * 0.61)), Math.max(2, S * 0.013), Math.max(2, rh), rgba('#e0533a', 0.10 + 0.07 * Math.sin(t * 2.6 + i * 0.8)));
  }
  // hazard blink on the lead car's rear corner
  const hzA = Math.sin(t * 3.4 + 0.4) > 0.35 ? 1 : 0;
  if (hzA) {
    const nearH = S * 0.085, nearL = S * 0.205;
    const hx = W * 0.33 + nearL * 0.84 - nearL * 0.07, hy = nearY - nearH * 0.44;
    circ(c, hx - nearL * 0.05, hy, Math.max(1.8, S * 0.009), rgba('#ffb347', 0.9));
    circ(c, hx, hy, Math.max(1.8, S * 0.009), rgba('#ffb347', 0.9));
    circ(c, hx - nearL * 0.025, hy, Math.max(4, S * 0.02), rgba('#ffb347', 0.18));
  }
  // checkpoint floodlight subtle hum
  const cxm = lx + S * 0.02;
  poly(c, [[cxm - S * 0.03, dy - H * 0.30 + S * 0.02], [cxm + S * 0.03, dy - H * 0.30 + S * 0.02], [cxm + S * 0.10, dy + S * 0.02], [cxm - S * 0.08, dy + S * 0.02]], rgba('#f3e3b6', 0.03 + 0.03 * Math.sin(t * 5.1) * Math.sin(t * 1.3)));
  // figures picking their way along the near edge, moving left
  const wh = S * 0.085, wy = nearY + H * 0.052;
  for (let i = 0; i < 4; i++) {
    const u = frac(0.92 - i * 0.21 - t * 0.0115 + 1.4) * 1.1 - 0.05;
    const px = W * u, ph = t * 3.8 + i * 1.9;
    const st = Math.sin(ph) * 0.34;
    figure(c, px, wy + Math.abs(Math.sin(ph)) * wh * 0.02, wh, {
      color: '#05080a', lean: -0.08, legL: -st - 0.04, legR: st + 0.04,
      armL: [-0.18 + st * 0.2, 0.15], armR: [0.22 - st * 0.25, 0.25]
    });
  }
  // low fog patch sliding over the far bank
  ell(c, ((t * 0.018) % 1.4 - 0.2) * W, hz - H * 0.01, W * 0.26, H * 0.03, rgba(FOG, 0.05));
}

/* =====================================================================
   3. a_rooftop — cold pre-dawn rooftops, a lone spotter at the parapet.
   Key light: the thin dawn strip + two distant fires.
   ===================================================================== */
function rfL(W, H) {
  const S = Math.min(W, H * 1.15);
  const land = W > H * 1.05;
  const hz = H * (land ? 0.46 : 0.36);
  const ry = H * (land ? 0.72 : 0.57);
  return { S, land, hz, ry, sx: W * 0.60 };
}
function rfBuild(c, W, H, rnd) {
  const L = rfL(W, H), { S, hz, ry, sx } = L;
  c.save();
  // pre-dawn sky
  vgrad(c, 0, 0, W, hz + H * 0.02, [[0, '#070b10'], [0.6, '#0e1820'], [0.9, '#1b252b'], [1, '#2a2c2a']]);
  // sparse stars
  for (let i = 0; i < 46; i++) {
    const stx = rnd() * W, sty = rnd() * hz * 0.72;
    rect(c, stx, sty, Math.max(1, S * 0.003), Math.max(1, S * 0.003), rgba(FOG, 0.18 + rnd() * 0.32));
  }
  // thin cloud bars
  for (let i = 0; i < 4; i++) {
    rect(c, W * (0.12 + rnd() * 0.6), hz * (0.30 + i * 0.14), W * (0.14 + rnd() * 0.2), Math.max(2, S * 0.01), 'rgba(7,11,15,0.5)');
  }
  // amber dawn strip on the horizon, strongest right of centre
  vgrad(c, W * 0.30, hz - H * 0.058, W * 0.70, hz + 2, [[0, 'rgba(215,154,54,0)'], [0.72, 'rgba(215,154,54,0.18)'], [1, 'rgba(224,161,58,0.42)']]);
  rect(c, W * 0.44, hz - Math.max(1.5, S * 0.004), W * 0.42, Math.max(1.5, S * 0.004), rgba('#e8a94a', 0.5));
  // far city blocks
  let x = -W * 0.01;
  while (x < W) {
    const bw = W * (0.03 + rnd() * 0.055), bh = H * (0.02 + rnd() * 0.065);
    rect(c, x, hz + H * 0.04 - bh, bw, ry - hz, '#0a0f13');
    if (rnd() < 0.5) rect(c, x + bw * (0.2 + rnd() * 0.5), hz - bh * 0.72, Math.max(1.2, S * 0.005), Math.max(1.2, S * 0.006), rgba(AMBER, 0.28 + rnd() * 0.3));
    x += bw + W * (0.004 + rnd() * 0.010);
  }
  rect(c, 0, ry - H * 0.04, W, H * 0.04, '#080c0f');
  // distant fires (base glow shapes; flicker is dynamic)
  for (const u of [0.43, 0.845]) {
    const fx = W * u, fby = hz + H * 0.045;
    ell(c, fx, fby, S * 0.07, S * 0.016, rgba('#e2612e', 0.2));
    ell(c, fx, fby, S * 0.032, S * 0.010, rgba('#f0a04a', 0.55));
    circ(c, fx, fby - S * 0.004, S * 0.009, '#ffd48a');
  }
  // mid roofs left and right (frame)
  rect(c, -W * 0.01, H * 0.585, W * 0.20, ry - H * 0.585, '#0a0f13');
  rect(c, -W * 0.01, H * 0.585, W * 0.20, Math.max(1.5, S * 0.005), '#20303a');
  rfill(c, W * 0.055, H * 0.585 - S * 0.045, S * 0.07, S * 0.045, 2, '#0b1115');
  rect(c, W * 0.80, H * 0.62, W * 0.21, ry - H * 0.62, '#0a0f13');
  rect(c, W * 0.80, H * 0.62, W * 0.21, Math.max(1.5, S * 0.005), '#1d2b33');
  rfill(c, W * 0.845, H * 0.62 - S * 0.085, S * 0.095, S * 0.085, 2, '#0a1014');
  rect(c, W * 0.86, H * 0.62 - S * 0.065, S * 0.026, S * 0.045, '#1a262c');
  // antenna mast on right roof
  const mx = W * 0.915, mBase = H * 0.62 - S * 0.085;
  seg(c, mx, mBase, mx, mBase - S * 0.26, Math.max(1.5, S * 0.006), '#080d10');
  for (const u of [0.07, 0.13, 0.19]) seg(c, mx - S * 0.035, mBase - S * (0.12 + u), mx + S * 0.035, mBase - S * (0.12 + u), Math.max(1.2, S * 0.004), '#080d10');
  // water tower (left of centre)
  const wx = W * 0.195, wtTop = H * 0.155, wtW = S * 0.15, wtH = S * 0.19;
  const wtBot = wtTop + wtH, platY = H * 0.585;
  for (const u of [-0.34, -0.12, 0.12, 0.34]) seg(c, wx + wtW * u * 0.95, wtBot, wx + wtW * u * 1.25, platY, Math.max(2, S * 0.011), '#080c10');
  seg(c, wx - wtW * 0.42, wtBot + (platY - wtBot) * 0.45, wx + wtW * 0.46, wtBot + (platY - wtBot) * 0.45, Math.max(1.2, S * 0.005), '#080c10');
  seg(c, wx + wtW * 0.46, wtBot + (platY - wtBot) * 0.45, wx + wtW * 0.36, wtBot + (platY - wtBot) * 0.9, Math.max(1.2, S * 0.005), '#080c10');
  // tank
  rfill(c, wx - wtW * 0.46, wtTop + wtH * 0.2, wtW * 0.92, wtH * 0.8, 2, '#080c10');
  poly(c, [[wx - wtW * 0.52, wtTop + wtH * 0.2], [wx, wtTop], [wx + wtW * 0.52, wtTop + wtH * 0.2]], '#080c10');
  seg(c, wx, wtTop, wx, wtTop - S * 0.03, Math.max(1.5, S * 0.006), '#080c10');
  for (let i = 1; i < 4; i++) rect(c, wx - wtW * 0.46, wtTop + wtH * (0.2 + i * 0.19), wtW * 0.92, Math.max(1, S * 0.004), 'rgba(30,42,48,0.7)');
  // dawn rim on the tank's right side
  seg(c, wx + wtW * 0.46, wtTop + wtH * 0.24, wx + wtW * 0.46, wtTop + wtH * 0.98, Math.max(1.2, S * 0.005), rgba('#e0a13a', 0.42));
  // wires across the sky + perched birds (static)
  curve(c, W * 0.80, H * 0.585 - S * 0.085, W * 0.50, H * 0.20, -W * 0.02, H * 0.30, Math.max(1, S * 0.0035), 'rgba(8,12,16,0.9)');
  curve(c, W * 0.915, H * 0.585 - S * 0.085 - S * 0.13, W * 0.52, H * 0.30, -W * 0.02, H * 0.40, Math.max(1, S * 0.003), 'rgba(8,12,16,0.75)');
  const birdAt = (u) => {
    // point on the first wire (quadratic) for u in 0..1 (0=right mast, 1=left edge)
    const x0 = W * 0.80, y0 = H * 0.585 - S * 0.085, cx = W * 0.50, cy = H * 0.20, x1 = -W * 0.02, y1 = H * 0.30;
    const px = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1;
    const py = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1;
    return [px, py];
  };
  for (const u of [0.36, 0.42, 0.47]) {
    const [px, py] = birdAt(u);
    ell(c, px, py - S * 0.008, S * 0.011, S * 0.008, '#070b0e', -0.3);
    circ(c, px - S * 0.009, py - S * 0.014, S * 0.005, '#070b0e');
    seg(c, px + S * 0.008, py - S * 0.006, px + S * 0.02, py - S * 0.002, Math.max(1, S * 0.003), '#070b0e');
  }
  // foreground roof with parapet
  rect(c, 0, ry, W, H - ry, '#080c0f');
  rect(c, 0, ry - H * 0.016, W, H * 0.018, '#0d1418');
  rect(c, 0, ry - H * 0.016, W, Math.max(1.5, S * 0.005), '#2a3a42');
  // gravel specks near the edge
  for (let i = 0; i < 60; i++) rect(c, rnd() * W, ry + rnd() * (H - ry) * 0.35, Math.max(1, S * 0.003), Math.max(1, S * 0.002), rgba(FOG, 0.05 + rnd() * 0.08));
  // roof access + HVAC on the right foreground, vents on left
  rfill(c, W * 0.745, ry + (H - ry) * 0.10, S * 0.17, S * 0.24, 2, '#0b1114');
  rfill(c, W * 0.765, ry + (H - ry) * 0.10 - S * 0.035, S * 0.13, S * 0.045, 2, '#0d1418');
  for (let i = 0; i < 4; i++) seg(c, W * 0.765 + i * S * 0.03 + S * 0.01, ry + (H - ry) * 0.14, W * 0.765 + i * S * 0.03 + S * 0.01, ry + (H - ry) * 0.28, Math.max(1, S * 0.004), '#1b272d');
  // puddle catching the dawn
  ell(c, W * 0.44, ry + (H - ry) * 0.26, S * 0.11, S * 0.012, '#0a1014');
  ell(c, W * 0.44, ry + (H - ry) * 0.26 - S * 0.004, S * 0.08, S * 0.004, rgba('#e0a13a', 0.3));
  // spotter's static shadow on the roof
  ell(c, sx + S * 0.04, ry + H * 0.012, S * 0.11, S * 0.016, 'rgba(2,4,6,0.6)');
  c.restore();
}
function rfDyn(c, W, H, t, p) {
  const L = rfL(W, H), { S, hz, ry, sx } = L;
  // fire flicker
  for (let i = 0; i < 2; i++) {
    const fx = W * (i ? 0.845 : 0.43), fby = hz + H * 0.045;
    const fl = 0.7 + 0.3 * Math.sin(t * (7.3 + i * 2.1) + i * 1.7);
    ell(c, fx, fby, S * (0.026 + 0.008 * fl), S * 0.010, rgba('#f6b055', 0.35 + 0.35 * fl));
    circ(c, fx + Math.sin(t * 9 + i) * S * 0.004, fby - S * 0.008, S * (0.006 + 0.004 * fl), '#ffe0a0');
  }
  // smoke columns rising and drifting right
  for (let i = 0; i < 2; i++) {
    const fx = W * (i ? 0.845 : 0.43), fby = hz + H * 0.04;
    // faint amber haze column
    poly(c, [[fx - S * 0.014, fby], [fx + S * 0.014, fby], [fx + S * 0.085, fby - S * 0.30], [fx + S * 0.045, fby - S * 0.30]], rgba('#c9582a', 0.05));
    for (let k = 0; k < 6; k++) {
      const u = frac(t * 0.10 + k / 6 + i * 0.31);
      const px = fx + u * S * 0.11 + Math.sin(u * 5 + k * 1.4 + i) * S * 0.018;
      const py = fby - u * S * 0.34;
      const r = S * (0.016 + u * 0.055);
      circ(c, px, py, r, rgba(k < 2 ? '#2a2420' : '#182026', (1 - u) * (1 - u) * 0.5 + 0.04));
    }
  }
  // drifting low haze
  ell(c, ((t * 0.02 + 0.2) % 1.4 - 0.2) * W, hz, W * 0.42, H * 0.04, rgba(FOG, 0.045));
  // birds: two take off around t = 2.1 from the wire, one stays
  const birdAt = (u) => {
    const x0 = W * 0.80, y0 = H * 0.585 - S * 0.085, cx = W * 0.50, cy = H * 0.20, x1 = -W * 0.02, y1 = H * 0.30;
    return [(1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1, (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1];
  };
  for (let i = 0; i < 2; i++) {
    const u0 = i ? 0.42 : 0.36, [bx, by] = birdAt(u0);
    const dt = t - (2.0 + i * 0.28);
    if (dt < 0) continue;
    const fu = clamp(dt / 4.6, 0, 1);
    const px = bx - fu * W * 0.30 + Math.sin(fu * 5 + i) * S * 0.03;
    const py = by - fu * H * 0.26 + fu * fu * H * 0.05;
    const flap = Math.sin(dt * 17 + i * 2) * S * (0.022 - 0.012 * fu);
    const sz = S * 0.02;
    c.save();
    c.translate(px, py); c.rotate(-0.25 - fu * 0.3);
    c.strokeStyle = '#070b0e'; c.lineWidth = Math.max(1.4, S * 0.006); c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, 0); c.lineTo(-sz, -flap); c.moveTo(0, 0); c.lineTo(sz, -flap * 0.8); c.stroke();
    ell(c, 0, 0, sz * 0.5, sz * 0.28, '#070b0e');
    c.restore();
  }
  // spotter at the parapet (breathing, tiny rifle drift)
  const br = Math.sin(t * 1.9) * S * 0.0035;
  const rk = Math.sin(t * 0.8 + 0.5) * S * 0.0025;
  const bx = sx, by = ry - H * 0.016;
  c.save();
  // legs trailing behind on the roof, feet braced
  seg(c, bx + S * 0.03, by - S * 0.03, bx + S * 0.16, by - S * 0.012, S * 0.032, '#05080a');
  seg(c, bx + S * 0.15, by - S * 0.012, bx + S * 0.175, by + S * 0.004, S * 0.026, '#05080a');
  // torso leaning on the parapet
  rfill(c, bx - S * 0.035, by - S * 0.062 + br, S * 0.135, S * 0.046, S * 0.018, '#05080a');
  // supporting elbow on the parapet + forearm to the rifle
  seg(c, bx - S * 0.03, by - S * 0.036, bx - S * 0.085, by - S * 0.030, S * 0.024, '#05080a');
  // head with cap brim (no face)
  const hdx = bx - S * 0.075, hdy = by - S * 0.082 + br * 0.6;
  circ(c, hdx, hdy, S * 0.026, '#05080a');
  rfill(c, hdx - S * 0.050, hdy - S * 0.014, S * 0.048, S * 0.012, 2, '#05080a');
  // rifle: stock at shoulder, long barrel pointing left along the parapet
  const rx = bx - S * 0.09, rY = by - S * 0.040 + rk;
  seg(c, rx + S * 0.045, rY + S * 0.004, rx - S * 0.16, rY - S * 0.004, S * 0.014, '#04070a');
  rfill(c, rx - S * 0.03, rY - S * 0.024, S * 0.05, S * 0.014, 2, '#04070a'); // scope
  rfill(c, rx + S * 0.03, rY - S * 0.004, S * 0.06, S * 0.02, 2, '#04070a');    // stock
  // second arm gripping the fore-end
  seg(c, bx - S * 0.035, by - S * 0.050 + br, rx - S * 0.07, rY + S * 0.004, S * 0.021, '#05080a');
  // dawn rim on the back and shoulder
  seg(c, bx - S * 0.035, by - S * 0.064 + br, bx + S * 0.09, by - S * 0.064 + br, Math.max(1.2, S * 0.005), rgba('#e0a13a', 0.5));
  seg(c, hdx - S * 0.022, hdy - S * 0.022, hdx + S * 0.014, hdy - S * 0.026, Math.max(1, S * 0.004), rgba('#e0a13a', 0.45));
  c.restore();
}

/* ── exported scenes (set A, part 1) ────────────────────────────── */
export const MENU_SCENES_1 = [
  {
    key: 'a_quarantine', tag: 'QUARANTINE',
    draw(ctx, W, H, t, p) { run(ctx, W, H, t, p, 'a_quarantine', 0.62, 0.56, qBuild, qDyn); }
  },
  {
    key: 'a_bridge', tag: 'LOCKDOWN',
    draw(ctx, W, H, t, p) { run(ctx, W, H, t, p, 'a_bridge', 0.63, 0.58, brBuild, brDyn); }
  },
  {
    key: 'a_rooftop', tag: 'CURFEW',
    draw(ctx, W, H, t, p) { run(ctx, W, H, t, p, 'a_rooftop', 0.58, 0.60, rfBuild, rfDyn); }
  },
  {
    key: 'a_pharmacy', tag: 'PANIC BUY',
    draw(ctx, W, H, t, p) { run(ctx, W, H, t, p, 'a_pharmacy', 0.56, 0.56, phBuild, phDyn); }
  },
  {
    key: 'a_ward', tag: 'TRIAGE',
    draw(ctx, W, H, t, p) { run(ctx, W, H, t, p, 'a_ward', 0.62, 0.54, wdBuild, wdDyn); }
  },
  {
    key: 'a_airport', tag: 'GROUND STOP',
    draw(ctx, W, H, t, p) { run(ctx, W, H, t, p, 'a_airport', 0.64, 0.56, apBuild, apDyn); }
  }
];

/* =====================================================================
   4. a_pharmacy — panic buy at a shuttered pharmacy.
   Key light: pale interior light leaking under the roller shutter.
   ===================================================================== */
function phL(W, H) {
  const S = Math.min(W, H * 1.25);
  const land = W > H * 1.05;
  const shX0 = W * 0.14, shX1 = W * 0.82;
  const shTop = H * 0.21, shBot = H * (land ? 0.70 : 0.55);
  return { S, land, shX0, shX1, shTop, shBot };
}
function phBuild(c, W, H, rnd) {
  const L = phL(W, H), { S, shX0, shX1, shTop, shBot } = L;
  c.save();
  // wall + fascia + blank sign board (no letters)
  rect(c, 0, 0, W, shBot, '#10161a');
  rect(c, 0, 0, W, H * 0.085, '#0a0e11');
  rect(c, shX0, H * 0.105, shX1 - shX0, H * 0.068, '#161f24');
  rect(c, shX0, H * 0.105, shX1 - shX0, Math.max(1.5, S * 0.004), 'rgba(201,207,196,0.10)');
  rect(c, shX0, H * 0.105 + H * 0.068 - Math.max(1.5, S * 0.004), shX1 - shX0, Math.max(1.5, S * 0.004), 'rgba(0,0,0,0.55)');
  rfill(c, shX0 + (shX1 - shX0) * 0.18, H * 0.094, S * 0.05, S * 0.014, 2, '#263238');
  rfill(c, shX0 + (shX1 - shX0) * 0.66, H * 0.094, S * 0.05, S * 0.014, 2, '#263238');
  // brick hints on the pillars
  c.save(); c.globalAlpha = 0.35; c.strokeStyle = '#060a0c'; c.lineWidth = Math.max(1, S * 0.0025);
  for (let i = 0; i < 12; i++) {
    const yy = H * 0.30 + i * H * 0.03;
    c.beginPath(); c.moveTo(0, yy); c.lineTo(shX0 - W * 0.02, yy); c.stroke();
    c.beginPath(); c.moveTo(shX1 + W * 0.02, yy); c.lineTo(W, yy); c.stroke();
  }
  c.restore();
  // side door (left) + electrical box (right)
  rect(c, W * 0.035, H * 0.33, W * 0.062, shBot - H * 0.33, '#05080b');
  rect(c, W * 0.03, shBot - H * 0.012, W * 0.075, H * 0.012, '#1b252a');
  circ(c, W * 0.088, H * 0.33 + (shBot - H * 0.33) * 0.52, Math.max(1.5, S * 0.006), '#3a4a52');
  rfill(c, W * 0.865, H * 0.30, W * 0.05, H * 0.10, 2, '#131c20');
  rect(c, W * 0.884, H * 0.40, Math.max(1.5, S * 0.006), shBot - H * 0.40, '#0c1215');
  // roller shutter
  const shH = shBot - shTop, slats = 20, slH = shH / slats;
  rect(c, shX0 - W * 0.014, shTop - H * 0.042, shX1 - shX0 + W * 0.028, H * 0.042, '#0b1114');
  rect(c, shX0 - W * 0.014, shTop - H * 0.042, shX1 - shX0 + W * 0.028, Math.max(1.5, S * 0.004), 'rgba(201,207,196,0.08)');
  rect(c, shX0, shTop, shX1 - shX0, shH, '#1b252a');
  for (let i = 0; i < slats; i++) {
    const yy = shTop + i * slH;
    rect(c, shX0, yy, shX1 - shX0, Math.max(1, slH * 0.26), '#0c1216');
    rect(c, shX0, yy + slH * 0.30, shX1 - shX0, Math.max(1, slH * 0.07), 'rgba(201,207,196,0.07)');
  }
  ell(c, shX0 + (shX1 - shX0) * 0.60, shTop + slH * 7.5, S * 0.05, slH * 1.3, 'rgba(5,8,10,0.35)');
  ell(c, shX0 + (shX1 - shX0) * 0.24, shTop + slH * 13.2, S * 0.06, slH * 1.1, 'rgba(5,8,10,0.30)');
  rect(c, shX0 + (shX1 - shX0) * 0.13, shTop + 4, W * 0.004, shH - 8, rgba('#e9e2cc', 0.13));
  rect(c, shX0 + (shX1 - shX0) * 0.71, shTop + 4, W * 0.005, shH - 8, rgba('#e9e2cc', 0.16));
  rect(c, shX0 - W * 0.014, shTop - H * 0.01, W * 0.016, shH + H * 0.01, '#070b0e');
  rect(c, shX1 - W * 0.002, shTop - H * 0.01, W * 0.016, shH + H * 0.01, '#070b0e');
  rect(c, shX0, shBot - slH * 1.15, shX1 - shX0, slH * 1.15, '#090d10');
  // pavement
  vgrad(c, 0, shBot, W, H, [[0, '#0c1215'], [1, '#070b0d']]);
  rect(c, 0, shBot, W, Math.max(1.5, S * 0.005), '#26343a');
  // light spill fan from under the shutter
  poly(c, [[shX0 + 4, shBot], [shX1 - 4, shBot], [shX1 + W * 0.18, H], [shX0 - W * 0.18, H]], rgba('#e8dcc0', 0.10));
  poly(c, [[shX0 + W * 0.06, shBot], [shX1 - W * 0.06, shBot], [shX1 + W * 0.04, H], [shX0 - W * 0.04, H]], rgba('#f2ead4', 0.07));
  // pavement joints + specks
  c.save(); c.globalAlpha = 0.5; c.strokeStyle = '#04070a'; c.lineWidth = Math.max(1, S * 0.0025);
  c.beginPath(); c.moveTo(0, shBot + (H - shBot) * 0.30); c.lineTo(W, shBot + (H - shBot) * 0.30); c.stroke();
  c.beginPath(); c.moveTo(0, shBot + (H - shBot) * 0.66); c.lineTo(W, shBot + (H - shBot) * 0.66); c.stroke();
  for (let i = 1; i < 6; i++) { const xx = W * (i / 6); c.beginPath(); c.moveTo(xx, shBot); c.lineTo(xx + (i - 3) * W * 0.05, H); c.stroke(); }
  c.restore();
  for (let i = 0; i < 26; i++) rect(c, rnd() * W, shBot + rnd() * (H - shBot), Math.max(1, S * 0.004), Math.max(1, S * 0.002), rgba(FOG, 0.06 + rnd() * 0.08));
  rfill(c, W * 0.44, shBot + (H - shBot) * 0.24, S * 0.08, S * 0.022, 1, '#05090b');
  // crates on the right
  rfill(c, W * 0.875, shBot - S * 0.20, S * 0.13, S * 0.20, 2, '#0d1418');
  rect(c, W * 0.875, shBot - S * 0.155, S * 0.13, Math.max(1.2, S * 0.005), 'rgba(201,207,196,0.10)');
  rfill(c, W * 0.905, shBot - S * 0.28, S * 0.11, S * 0.085, 2, '#131c21');
  // bright spill bars on the wet pavement
  rect(c, shX0 + (shX1 - shX0) * 0.30, shBot + 3, W * 0.10, Math.max(2, S * 0.006), rgba('#f2ead4', 0.35));
  rect(c, shX0 + (shX1 - shX0) * 0.36, shBot + (H - shBot) * 0.10, W * 0.15, Math.max(1.5, S * 0.005), rgba('#f2ead4', 0.16));
  // tipped shopping cart (left-centre)
  const gx = W * 0.215, gyc = shBot + (H - shBot) * 0.56, cw = S * 0.15, chh = S * 0.095;
  c.save();
  c.translate(gx, gyc); c.rotate(-1.12);
  c.strokeStyle = '#7d8a8d'; c.lineWidth = Math.max(1.4, S * 0.005); c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-cw * 0.5, -chh); c.lineTo(cw * 0.5, -chh); c.lineTo(cw * 0.38, 0); c.lineTo(-cw * 0.38, 0); c.closePath(); c.stroke();
  for (let i = 1; i < 5; i++) { const u = i / 5; c.beginPath(); c.moveTo(lerp(-cw * 0.5, cw * 0.5, u), -chh); c.lineTo(lerp(-cw * 0.38, cw * 0.38, u), 0); c.stroke(); }
  c.beginPath(); c.moveTo(-cw * 0.5, -chh * 0.5); c.lineTo(cw * 0.5, -chh * 0.5); c.stroke();
  c.beginPath(); c.moveTo(cw * 0.5, -chh); c.lineTo(cw * 0.66, -chh * 1.25); c.lineTo(cw * 0.66, -chh * 1.05); c.stroke();
  c.restore();
  circ(c, gx - cw * 0.36, gyc + chh * 0.28, S * 0.017, '#04070a');
  circ(c, gx - cw * 0.10, gyc + chh * 0.36, S * 0.017, '#04070a');
  rfill(c, gx + cw * 0.22, gyc + S * 0.012, S * 0.036, S * 0.028, 1, '#5b5140');
  rfill(c, gx + cw * 0.34, gyc + S * 0.030, S * 0.045, S * 0.020, 1, '#3a4a50');
  rfill(c, gx + cw * 0.06, gyc + S * 0.040, S * 0.022, S * 0.032, 2, '#7a6a4e');
  c.restore();
}
const PH_NEAR = [
  { u: 0.215, h: 0.225, lean: 0.10, bag: 1 },
  { u: 0.305, h: 0.245, lean: 0.06 },
  { u: 0.375, h: 0.240, lean: 0.13, kid: 1 },
  { u: 0.500, h: 0.230, lean: 0.08, knock: 1 },
  { u: 0.600, h: 0.250, lean: 0.10, bag: 1 },
  { u: 0.680, h: 0.240, lean: 0.12 },
  { u: 0.765, h: 0.225, lean: 0.07, knock: 1 }
];
const PH_FRONT = [
  { u: 0.265, h: 0.36, lean: 0.03, bag: 1 },
  { u: 0.725, h: 0.38, lean: 0.05 }
];
function phDyn(c, W, H, t, p) {
  const L = phL(W, H), { S, shX0, shX1, shBot } = L;
  const cx = (shX0 + shX1) * 0.5;
  const fl = 0.5 + 0.5 * Math.sin(t * 5.3) * Math.sin(t * 1.9);
  // live leak strip + spill pulse
  rect(c, shX0 + 2, shBot, shX1 - shX0 - 4, Math.max(2, S * 0.007), rgba('#fff6e0', 0.45 + 0.45 * fl));
  poly(c, [[shX0 + 4, shBot], [shX1 - 4, shBot], [shX1 + W * 0.18, H], [shX0 - W * 0.18, H]], rgba('#f2ead4', 0.035 + 0.04 * fl));
  // the crowd: near row pressed to the shutter, then the front row
  const list = [];
  for (let i = 0; i < PH_NEAR.length; i++) {
    const f = PH_NEAR[i];
    list.push({ f, x: f.u * W + Math.sin(t * 0.6 + i * 1.7) * W * 0.003, y: shBot + (H - shBot) * 0.055, h: f.h * S, i });
  }
  for (let i = 0; i < PH_FRONT.length; i++) {
    const f = PH_FRONT[i];
    list.push({ f, x: f.u * W + Math.sin(t * 0.5 + i * 2.3) * W * 0.004, y: shBot + (H - shBot) * 0.60, h: f.h * S, i: i + 20 });
  }
  // long shadows fanning out from the light under the shutter
  for (const it of list) {
    const dx = (it.x - cx) * 0.62, len = it.h * 0.52;
    poly(c, [[it.x - it.h * 0.085, it.y], [it.x + it.h * 0.085, it.y], [it.x + dx + it.h * 0.17, it.y + len], [it.x + dx - it.h * 0.15, it.y + len]], rgba('#020405', 0.34));
  }
  const ph = t * 3.2;
  for (const it of list) {
    const f = it.f, h = it.h;
    const sway = Math.sin(t * 0.8 + it.i * 1.3) * 0.02;
    const legL = 0.07 + Math.sin(ph + it.i) * 0.03, legR = -0.07 - Math.sin(ph + it.i) * 0.03;
    let armL = [0.10 + sway, 0.10], armR = [0.12 - sway, 0.12];
    if (f.knock) { const k = Math.sin(t * 7.4 + it.i * 1.9); armR = [2.20 + 0.22 * k, 0.38 + 0.14 * Math.sin(t * 7.4 + it.i * 1.9 + 0.7)]; }
    if (f.kid) armR = [0.62 + sway, 0.16];
    if (f.bag) armL = [0.06, 0.04];
    const res = figure(c, it.x, it.y, h, { color: '#05080a', lean: f.lean + sway * 0.5, legL, legR, armL, armR });
    if (f.bag) {
      const bw = h * 0.105, bh = h * 0.125;
      rfill(c, res.handL[0] - bw * 0.5, res.handL[1] - 1, bw, bh, 2, '#05080a');
      seg(c, res.handL[0] - bw * 0.22, res.handL[1], res.handL[0], res.handL[1] - bh * 0.2, Math.max(1.2, h * 0.02), '#05080a');
      seg(c, res.handL[0] + bw * 0.22, res.handL[1], res.handL[0], res.handL[1] - bh * 0.2, Math.max(1.2, h * 0.02), '#05080a');
    }
    if (f.kid) {
      const kx = it.x + h * 0.17 + Math.sin(t * 1.1 + 0.4) * h * 0.01;
      figure(c, kx, it.y, h * 0.60, { color: '#05080a', lean: 0.04, legL: 0.05, legR: -0.06, armL: [2.10 + 0.12 * Math.sin(t * 2.2), 0.18], armR: [0.12, 0.1] });
    }
  }
  // paper skittering through the spill
  for (let i = 0; i < 2; i++) {
    const u = frac(t * 0.05 + i * 0.45);
    const px = (shX0 - W * 0.10) + u * (shX1 - shX0 + W * 0.24);
    const py = shBot + (H - shBot) * (0.34 + i * 0.26) + Math.sin(t * 3 + i) * S * 0.010;
    const a = t * (1.2 + i * 0.6) + i;
    c.save(); c.translate(px, py); c.rotate(Math.sin(a) * 0.7);
    rect(c, -S * 0.022, -S * 0.010, S * 0.044, S * 0.022, rgba('#e9e2cc', 0.42));
    c.restore();
  }
}

/* =====================================================================
   5. a_ward — field hospital inside a sports hall.
   Key light: three overhead cone lamps; the main cone lands on the focal cot.
   ===================================================================== */
function wdL(W, H) {
  const S = Math.min(W, H * 1.3);
  const land = W > H * 1.05;
  const vx = W * 0.54, vy = H * (land ? 0.42 : 0.30);
  const lam = [
    { x: vx - W * 0.005, y: H * 0.100, r: S * 0.020 },
    { x: vx + W * 0.048, y: H * 0.165, r: S * 0.028 },
    { x: W * 0.655, y: H * 0.235, r: S * 0.040, main: 1 }
  ];
  lam[0].len = (vy + H * 0.210) - lam[0].y;
  lam[1].len = (vy + H * 0.205) - lam[1].y;
  lam[2].len = (vy + H * 0.175) - lam[2].y;
  return { S, land, vx, vy, lam };
}
function wdBuild(c, W, H, rnd) {
  const L = wdL(W, H), { S, vx, vy, lam } = L;
  c.save();
  rect(c, 0, 0, W, H, '#070b0d');
  const bwTop = vy - H * 0.075;
  const flTop = vy + H * 0.065;
  const bx0 = vx - W * 0.40, bx1 = vx + W * 0.40;
  // roof trusses
  rect(c, 0, 0, W, bwTop, '#06090c');
  c.save(); c.strokeStyle = '#18242a'; c.lineWidth = Math.max(1.5, S * 0.006); c.lineCap = 'round';
  for (const u of [-1, -0.45, 0.10, 0.65, 1.15]) {
    const tx = clamp(vx + u * W * 0.52, -W * 0.1, W * 1.1);
    const bxT = clamp(vx + u * W * 0.44, bx0 - W * 0.06, bx1 + W * 0.06);
    c.beginPath(); c.moveTo(tx, -H * 0.02); c.lineTo(bxT, bwTop); c.stroke();
  }
  c.beginPath(); c.moveTo(bx0 - W * 0.08, bwTop); c.lineTo(bx1 + W * 0.08, bwTop); c.stroke();
  for (const yy of [H * 0.03, H * 0.085]) { c.beginPath(); c.moveTo(0, yy); c.lineTo(W, yy); c.stroke(); }
  c.lineWidth = Math.max(1, S * 0.004);
  const lz0 = bwTop - H * 0.055;
  c.beginPath(); c.moveTo(bx0, lz0);
  for (let i = 0; i <= 10; i++) { const xx = lerp(bx0, bx1, i / 10); c.lineTo(xx, i % 2 ? bwTop : lz0); }
  c.stroke();
  c.restore();
  // side walls, bleachers, back wall
  poly(c, [[0, 0], [bx0, bwTop], [bx0, flTop], [0, H * 0.14]], '#080d10');
  poly(c, [[W, 0], [bx1, bwTop], [bx1, flTop], [W, H * 0.14]], '#080d10');
  rect(c, bx0, bwTop, bx1 - bx0, flTop - bwTop, '#0c1518');
  rect(c, bx0, bwTop, bx1 - bx0, Math.max(1.5, S * 0.005), '#1d2b31');
  // clerestory windows (cold night) + faint cold shafts
  for (const s of [-1, 1]) {
    const wx = s < 0 ? vx - W * 0.25 : vx + W * 0.07;
    const wy = bwTop + H * 0.030, ww = W * 0.18, wh = H * 0.105;
    rect(c, wx, wy, ww, wh, '#1b323e');
    rect(c, wx, wy, ww, wh * 0.34, 'rgba(127,163,176,0.22)');
    rect(c, wx, wy, ww, Math.max(1.5, S * 0.005), '#0a1216');
    rect(c, wx, wy + wh - Math.max(1.5, S * 0.005), ww, Math.max(1.5, S * 0.005), '#0a1216');
    for (let i = 1; i < 4; i++) rect(c, wx + ww * (i / 4) - Math.max(1, S * 0.003), wy, Math.max(1.5, S * 0.006), wh, '#0a1216');
    rect(c, wx, wy + wh * 0.52, ww, Math.max(1.2, S * 0.004), '#0a1216');
    poly(c, [[wx + ww * 0.1, wy + wh], [wx + ww * 0.9, wy + wh], [wx + ww * 1.35, flTop + H * 0.10], [wx - ww * 0.25, flTop + H * 0.10]], 'rgba(127,163,176,0.045)');
  }
  // bleacher tiers
  poly(c, [[0, H * 0.46], [bx0, flTop - H * 0.01], [bx0, flTop + H * 0.015], [0, H * 0.68]], '#0a1216');
  poly(c, [[W, H * 0.46], [bx1, flTop - H * 0.01], [bx1, flTop + H * 0.015], [W, H * 0.68]], '#0a1216');
  for (let i = 1; i <= 3; i++) {
    const u = i / 4;
    seg(c, 0, lerp(H * 0.46, H * 0.68, u), bx0, lerp(flTop - H * 0.01, flTop + H * 0.015, u), Math.max(1, S * 0.004), 'rgba(38,54,60,0.8)');
    seg(c, W, lerp(H * 0.46, H * 0.68, u), bx1, lerp(flTop - H * 0.01, flTop + H * 0.015, u), Math.max(1, S * 0.004), 'rgba(38,54,60,0.8)');
  }
  // floor, aisle runner, court lines
  poly(c, [[bx0, flTop], [bx1, flTop], [W * 1.06, H], [-W * 0.06, H]], '#182224');
  poly(c, [[vx - W * 0.035, flTop], [vx + W * 0.035, flTop], [vx + W * 0.11, H], [vx - W * 0.11, H]], '#1f2b2d');
  for (const s of [-1, 1]) {
    seg(c, vx + s * W * 0.30, flTop, vx + s * W * 0.78, H, Math.max(1.2, S * 0.004), 'rgba(201,207,196,0.13)');
    seg(c, vx + s * W * 0.115, flTop, vx + s * W * 0.155, H, Math.max(1.2, S * 0.004), 'rgba(201,207,196,0.13)');
  }
  // cots (far to near), IV poles
  const cots = [
    { x: vx - W * 0.14, y: vy + H * 0.085, w: W * 0.095, h: S * 0.026, side: -1, mound: 1 },
    { x: vx - W * 0.225, y: vy + H * 0.135, w: W * 0.125, h: S * 0.032, side: -1, mound: 1 },
    { x: vx - W * 0.30, y: vy + H * 0.205, w: W * 0.16, h: S * 0.040, side: -1, mound: 1 },
    { x: W * 0.075, y: vy + H * 0.305, w: W * 0.205, h: S * 0.050, side: -1, mound: 0 },
    { x: vx + W * 0.12, y: vy + H * 0.095, w: W * 0.095, h: S * 0.026, side: 1, mound: 1 },
    { x: W * 0.655, y: vy + H * 0.155, w: W * 0.135, h: S * 0.035, side: 1, mound: 1, focal: 1 },
    { x: W * 0.745, y: vy + H * 0.25, w: W * 0.17, h: S * 0.044, side: 1, mound: 1 },
    { x: W * 0.855, y: vy + H * 0.345, w: W * 0.21, h: S * 0.052, side: 1, mound: 1 }
  ];
  for (const ct of cots) {
    const cx = ct.x, by = ct.y, cw = ct.w, ch = ct.h;
    ell(c, cx, by + ch * 0.12, cw * 0.55, ch * 0.28, 'rgba(2,4,6,0.45)');
    rect(c, cx - cw * 0.44, by - ch * 0.45, Math.max(1.5, ch * 0.14), ch * 0.5, '#0a1013');
    rect(c, cx + cw * 0.42, by - ch * 0.45, Math.max(1.5, ch * 0.14), ch * 0.5, '#0a1013');
    rfill(c, cx - cw * 0.5, by - ch * 1.02, cw, ch * 0.56, Math.max(1, ch * 0.12), '#5d6864');
    rect(c, cx - cw * 0.5, by - ch * 0.52, cw, ch * 0.12, '#0c1316');
    rect(c, cx - cw * 0.5, by - ch * 1.02, cw, Math.max(1, ch * 0.08), 'rgba(201,207,196,0.28)');
    const px = ct.side < 0 ? cx + cw * 0.33 : cx - cw * 0.43;
    rfill(c, px, by - ch * 1.22, cw * 0.12, ch * 0.28, ch * 0.1, '#8f978f');
    if (ct.mound) {
      ell(c, cx - ct.side * cw * 0.06, by - ch * 1.0, cw * 0.31, ch * 0.30, '#3d4a46');
      circ(c, px + cw * 0.06, by - ch * 1.06, ch * 0.17, '#161d20');
      rect(c, cx - cw * 0.20, by - ch * 0.86, cw * 0.40, Math.max(1, ch * 0.06), 'rgba(12,19,22,0.5)');
    }
    const ix = px + cw * 0.17;
    seg(c, ix, by - ch * 0.2, ix, by - ch * 2.5, Math.max(1.2, ch * 0.07), '#1d2a2f');
    seg(c, ix - cw * 0.03, by - ch * 2.5, ix + cw * 0.05, by - ch * 2.5, Math.max(1.2, ch * 0.07), '#1d2a2f');
    rfill(c, ix + cw * 0.02, by - ch * 2.42, cw * 0.045, ch * 0.42, ch * 0.12, 'rgba(201,207,196,0.5)');
  }
  // hanging lamps, shades, cones and pools (over the cots so the light lands on them)
  for (const lm of lam) {
    seg(c, lm.x, 0, lm.x, lm.y, Math.max(1.4, S * 0.005), '#1a262b');
    const shadeW = lm.r * 2.3, shadeH = lm.r * 0.95;
    poly(c, [[lm.x - lm.r * 0.45, lm.y], [lm.x + lm.r * 0.45, lm.y], [lm.x + shadeW / 2, lm.y + shadeH], [lm.x - shadeW / 2, lm.y + shadeH]], '#0b1114');
    ell(c, lm.x, lm.y + shadeH, shadeW * 0.44, Math.max(1.6, lm.r * 0.22), '#f3cf86');
    poly(c, [[lm.x - shadeW * 0.42, lm.y + shadeH], [lm.x + shadeW * 0.42, lm.y + shadeH], [lm.x + lm.r * 3.4, lm.y + lm.len], [lm.x - lm.r * 3.4, lm.y + lm.len]], rgba('#f3cf86', lm.main ? 0.13 : 0.09));
    poly(c, [[lm.x - shadeW * 0.30, lm.y + shadeH], [lm.x + shadeW * 0.30, lm.y + shadeH], [lm.x + lm.r * 2.0, lm.y + lm.len], [lm.x - lm.r * 2.0, lm.y + lm.len]], rgba('#f3cf86', 0.08));
    ell(c, lm.x, lm.y + lm.len, lm.r * 3.2, Math.max(3, lm.r * 0.55), rgba('#f3cf86', lm.main ? 0.11 : 0.07));
  }
  // curtain screens on stands
  const curtain = (x, y, cw, ch, poles) => {
    if (poles) {
      seg(c, x - cw * 0.56, y + ch, x - cw * 0.56, y - ch * 0.10, Math.max(2, S * 0.007), '#0d1418');
      seg(c, x + cw * 0.56, y + ch, x + cw * 0.56, y - ch * 0.10, Math.max(2, S * 0.007), '#0d1418');
      seg(c, x - cw * 0.62, y - ch * 0.10, x + cw * 0.62, y - ch * 0.10, Math.max(2, S * 0.008), '#0d1418');
      seg(c, x - cw * 0.56, y + ch, x - cw * 0.66, y + ch + ch * 0.06, Math.max(2, S * 0.01), '#0d1418');
      seg(c, x + cw * 0.56, y + ch, x + cw * 0.66, y + ch + ch * 0.06, Math.max(2, S * 0.01), '#0d1418');
    }
    rfill(c, x - cw / 2, y, cw, ch, 2, '#2c3a38');
    for (let i = 1; i <= 3; i++) {
      const fx = x - cw / 2 + cw * (i / 4);
      seg(c, fx + (i % 2 ? 1 : -1) * cw * 0.02, y + 2, fx, y + ch - 2, Math.max(1.2, S * 0.004), 'rgba(8,14,15,0.5)');
    }
    rect(c, x - cw / 2, y, cw, Math.max(1.2, S * 0.005), 'rgba(201,207,196,0.16)');
    rect(c, x - cw / 2, y + ch - ch * 0.06, cw, ch * 0.06, 'rgba(8,14,15,0.4)');
  };
  curtain(W * 0.045, H * 0.255, W * 0.062, H * 0.30, false);
  curtain(W * 0.915, H * 0.285, W * 0.095, H * 0.52, true);
  curtain(W * 0.425, H * 0.335, W * 0.045, H * 0.20, false);
  // small red hazard bin by the aisle (only warm-red accent)
  rfill(c, vx - W * 0.085, vy + H * 0.42, S * 0.032, S * 0.044, 1, BLOOD);
  rect(c, vx - W * 0.085 - 2, vy + H * 0.42 - 2, S * 0.036, Math.max(2, S * 0.008), '#5c1c17');
  c.restore();
}
function wdDyn(c, W, H, t, p) {
  const L = wdL(W, H), { S, vx, vy, lam } = L;
  const main = lam[2];
  // lamp hum + a short dip around 4.0 s; overlay cone + motes
  const dip = (t > 3.95 && t < 4.22) ? 0.5 + 0.5 * Math.abs(Math.sin((t - 3.95) * 44)) : 1;
  const hum = (0.8 + 0.2 * Math.sin(t * 6.3) * Math.sin(t * 1.7)) * dip;
  poly(c, [[main.x - main.r * 1.6, main.y + main.r * 0.9], [main.x + main.r * 1.6, main.y + main.r * 0.9], [main.x + main.r * 3.4, main.y + main.len], [main.x - main.r * 3.4, main.y + main.len]], rgba('#ffe2a6', 0.02 + 0.06 * hum));
  for (let i = 0; i < 5; i++) {
    const u = frac(t * 0.05 + i / 5);
    const px = main.x + Math.sin(t * 0.5 + i * 2.1) * main.r * 1.6;
    const py = main.y + main.r + u * main.len * 0.8;
    circ(c, px, py, Math.max(1, S * 0.0035), rgba('#ffe8b8', 0.2 * (1 - u)));
  }
  // focal cot geometry + IV drip
  const fx = W * 0.655, fBase = vy + H * 0.155, fw = W * 0.135, fh = S * 0.035;
  const ix = fx - fw * 0.26;
  const du = frac(t / 1.6);
  const dTop = fBase - fh * 2.28, dBot = fBase - fh * 1.05;
  curve(c, ix + fw * 0.035, dTop, ix + fw * 0.065, lerp(dTop, dBot, 0.6), fx - fw * 0.30, dBot, Math.max(1, S * 0.003), 'rgba(201,207,196,0.35)');
  circ(c, ix + fw * 0.035 + Math.sin(du * 2.4) * fw * 0.012, lerp(dTop, dBot, du), Math.max(1.4, S * 0.005), rgba('#fff2cc', 0.85));
  // nurse bending over the focal cot (silhouette: head, torso, two arms, two legs; no face)
  const nH = S * 0.225;
  const nx = fx + fw * 0.26, ny = fBase + S * 0.028;
  const sway = Math.sin(t * 1.25) * 0.045, swayA = Math.sin(t * 1.05 + 0.8) * 0.06;
  const pose = { lean: -0.52 + sway, tilt: -0.25, legL: 0.12, legR: -0.20, armL: [-0.95 + swayA, -0.30], armR: [-1.08 - swayA * 0.8, -0.26] };
  figure(c, nx + Math.max(1.4, S * 0.006), ny - Math.max(1.2, S * 0.005), nH, Object.assign({ color: rgba('#f3cf86', 0.55) }, pose));
  figure(c, nx, ny, nH, Object.assign({ color: '#070c0f' }, pose));
  // background walker crossing the aisle, steady stride
  const wu = clamp(t / 8.2, 0, 1);
  const wx = lerp(vx - W * 0.16, vx + W * 0.085, wu);
  const wH = S * 0.105, wPh = t * 4.4;
  figure(c, wx, vy + H * 0.072 + Math.abs(Math.sin(wPh)) * wH * 0.02, wH, {
    color: '#05080b', lean: 0.05, legL: Math.sin(wPh) * 0.36, legR: -Math.sin(wPh) * 0.36,
    armL: [-Math.sin(wPh) * 0.25 + 0.05, 0.15], armR: [Math.sin(wPh) * 0.25 + 0.08, 0.2]
  });
  // faint sway shade on the right curtain
  rect(c, W * 0.868 + Math.sin(t * 0.9) * S * 0.006, H * 0.30, W * 0.02, H * 0.48, 'rgba(6,10,12,0.20)');
}

/* =====================================================================
   6. a_airport — ground stop on a night apron.
   Key light: the floodlight mast on the right, raking across the tail and stairs.
   ===================================================================== */
function apL(W, H) {
  const S = Math.min(W, H * 1.35);
  const land = W > H * 1.05;
  const hz = H * (land ? 0.52 : 0.42);
  const fy = H * (land ? 0.40 : 0.33);
  const len = Math.min(W * 0.56, S * 0.82);
  const fr = Math.max(S * 0.036, len * 0.052);
  const noseX = W * 0.255;
  const gy = hz + S * 0.022;
  const mx = W * 0.935, mTop = H * 0.135;
  return { S, land, hz, fy, len, fr, noseX, gy, mx, mTop };
}
function apBuild(c, W, H, rnd) {
  const L = apL(W, H), { S, hz, fy, fr, len, noseX, gy, mx, mTop } = L;
  c.save();
  // night sky + clouds + stars
  vgrad(c, 0, 0, W, hz + 2, [[0, '#070b0f'], [0.55, '#0d151a'], [1, '#1a2329']]);
  for (let i = 0; i < 4; i++) rect(c, W * (0.05 + rnd() * 0.7), H * (0.05 + i * 0.055), W * (0.16 + rnd() * 0.24), Math.max(2, S * 0.012), 'rgba(6,10,13,0.55)');
  for (let i = 0; i < 26; i++) rect(c, rnd() * W, rnd() * hz * 0.6, Math.max(1, S * 0.003), Math.max(1, S * 0.003), rgba(FOG, 0.15 + rnd() * 0.3));
  // distant terminal building (left) + control tower
  rect(c, 0, hz - H * 0.085, W * 0.30, H * 0.085, '#090f12');
  rect(c, 0, hz - H * 0.085, W * 0.30, Math.max(1.5, S * 0.004), '#1b272d');
  for (let i = 0; i < 9; i++) {
    rect(c, W * (0.03 + i * 0.028), hz - H * 0.060, W * 0.016, H * 0.016, i % 3 === 1 ? 'rgba(215,154,54,0.55)' : 'rgba(44,56,63,0.9)');
  }
  const tx = W * 0.105, tBase = hz - H * 0.085;
  rect(c, tx - S * 0.010, tBase - S * 0.15, S * 0.020, S * 0.15, '#090f12');
  rfill(c, tx - S * 0.040, tBase - S * 0.19, S * 0.080, S * 0.045, 2, '#0b1216');
  rect(c, tx - S * 0.032, tBase - S * 0.182, S * 0.064, S * 0.018, 'rgba(127,163,176,0.5)');
  seg(c, tx, tBase - S * 0.19, tx, tBase - S * 0.215, Math.max(1.5, S * 0.005), '#090f12');
  // apron
  vgrad(c, 0, hz, W, H, [[0, '#0c1317'], [0.4, '#090e11'], [1, '#06090c']]);
  rect(c, 0, hz, W, Math.max(1.5, S * 0.005), '#22323a');
  for (let i = 0; i < 6; i++) rect(c, W * (0.04 + i * 0.036), hz + H * 0.02, W * 0.010, H * (0.04 + rnd() * 0.05), i % 2 ? rgba(AMBER, 0.14) : rgba(FOG, 0.07));
  // painted stand lines (perspective, no digits)
  seg(c, W * 0.15, H, W * 0.43, hz + 3, Math.max(1.6, S * 0.005), 'rgba(201,185,138,0.20)', 'butt');
  seg(c, W * 0.26, H, W * 0.475, hz + 3, Math.max(1.6, S * 0.005), 'rgba(201,185,138,0.20)', 'butt');
  seg(c, W * 0.62, H, W * 0.58, hz + 3, Math.max(1.6, S * 0.005), 'rgba(201,185,138,0.14)', 'butt');
  rect(c, 0, hz + (H - hz) * 0.22, W, Math.max(1, S * 0.003), 'rgba(3,6,8,0.6)');
  rect(c, 0, hz + (H - hz) * 0.50, W, Math.max(1, S * 0.003), 'rgba(3,6,8,0.6)');
  // plane ground shadow + landing gear
  ell(c, noseX + len * 0.50, gy + S * 0.012, len * 0.50, S * 0.022, 'rgba(2,4,6,0.55)');
  seg(c, noseX + len * 0.52, fy + fr * 0.9, noseX + len * 0.52, gy - fr * 0.30, Math.max(2.5, fr * 0.10), '#070b0e');
  circ(c, noseX + len * 0.505, gy - fr * 0.26, fr * 0.30, '#05080a'); circ(c, noseX + len * 0.545, gy - fr * 0.26, fr * 0.30, '#05080a');
  circ(c, noseX + len * 0.525, gy - fr * 0.26, fr * 0.10, '#222c31');
  seg(c, noseX + fr * 2.1, fy + fr * 0.95, noseX + fr * 2.1, gy - fr * 0.22, Math.max(2, fr * 0.085), '#070b0e');
  circ(c, noseX + fr * 2.1, gy - fr * 0.18, fr * 0.20, '#05080a');
  // fuselage path (nose left, tail right)
  const topY = fy - fr, botY = fy + fr, tailX = noseX + len;
  const fpath = () => {
    c.beginPath();
    c.moveTo(noseX, fy);
    c.quadraticCurveTo(noseX, topY, noseX + fr * 2.0, topY);
    c.lineTo(tailX - len * 0.075, topY - fr * 0.06);
    c.quadraticCurveTo(tailX - len * 0.018, topY - fr * 0.04, tailX, fy - fr * 0.62);
    c.lineTo(tailX, fy + fr * 0.20);
    c.quadraticCurveTo(tailX - len * 0.05, botY, tailX - len * 0.13, botY);
    c.lineTo(noseX + fr * 2.1, botY);
    c.quadraticCurveTo(noseX, botY, noseX, fy);
    c.closePath();
  };
  // tail fin with two painted bands (clipped, no logo)
  const finPts = [[tailX - len * 0.16, fy - fr * 0.52], [tailX - len * 0.10, fy - fr * 2.42], [tailX - len * 0.018, fy - fr * 2.48], [tailX, fy - fr * 0.60]];
  poly(c, finPts, '#3a4549');
  c.save();
  c.beginPath(); c.moveTo(finPts[0][0], finPts[0][1]); for (let i = 1; i < finPts.length; i++) c.lineTo(finPts[i][0], finPts[i][1]); c.closePath(); c.clip();
  c.translate(tailX - len * 0.10, fy - fr * 1.3); c.rotate(-0.62);
  rect(c, -len * 0.12, -fr * 0.34, len * 0.24, fr * 0.34, '#c98d35');
  rect(c, -len * 0.12, fr * 0.02, len * 0.24, fr * 0.22, '#9c3a26');
  c.restore();
  // horizontal stabilizer
  poly(c, [[tailX - len * 0.115, fy - fr * 0.30], [tailX + len * 0.022, fy - fr * 0.42], [tailX + len * 0.022, fy - fr * 0.02], [tailX - len * 0.085, fy + fr * 0.10]], '#323d41');
  // fuselage + belly shade + cheat line + sky rim
  fpath(); c.fillStyle = '#4b565a'; c.fill();
  c.save(); fpath(); c.clip();
  rect(c, noseX - 4, fy + fr * 0.30, len + 10, fr * 1.0, '#2a3337');
  rect(c, noseX - 4, fy - fr * 0.20, len + 10, fr * 0.13, '#8a6a36');
  rect(c, noseX - 4, fy - fr * 0.03, len + 10, fr * 0.05, '#9c4526');
  rect(c, noseX + fr * 1.2, topY - 2, len, Math.max(1.4, fr * 0.07), 'rgba(201,207,196,0.28)');
  c.restore();
  // cabin windows (consistent size and spacing; some dark) + door outlines + cockpit
  const nWin = 20, wx0 = noseX + len * 0.135, wx1 = noseX + len * 0.865;
  for (let i = 0; i < nWin; i++) {
    const wx = lerp(wx0, wx1, i / (nWin - 1)), ww = fr * 0.16, wh = fr * 0.20;
    const lit = (i % 9 !== 3) && (i % 9 !== 7) && (i % 13 !== 5);
    rfill(c, wx, fy - fr * 0.28, ww, wh, ww * 0.3, lit ? '#e9c27a' : '#182025');
    if (lit) rfill(c, wx - ww * 0.15, fy - fr * 0.28 - wh * 0.15, ww * 1.3, wh * 1.3, ww * 0.4, rgba('#f0b34c', 0.16));
  }
  for (const u of [0.10, 0.60]) {
    rrect(c, noseX + len * u, fy - fr * 0.52, fr * 0.42, fr * 0.92, 2);
    c.strokeStyle = 'rgba(6,10,13,0.5)'; c.lineWidth = Math.max(1, fr * 0.045); c.stroke();
  }
  poly(c, [[noseX + fr * 0.62, fy - fr * 0.62], [noseX + fr * 1.20, fy - fr * 0.80], [noseX + fr * 1.84, fy - fr * 0.72], [noseX + fr * 1.80, fy - fr * 0.40], [noseX + fr * 0.74, fy - fr * 0.34]], '#0b1317');
  seg(c, noseX + fr * 1.22, fy - fr * 0.78, noseX + fr * 1.20, fy - fr * 0.38, Math.max(1, fr * 0.05), '#3a464b');
  // wing + engine nacelle
  poly(c, [[noseX + len * 0.36, fy + fr * 0.42], [noseX + len * 0.215, fy + fr * 1.70], [noseX + len * 0.27, fy + fr * 1.88], [noseX + len * 0.465, fy + fr * 0.70]], '#232c30');
  seg(c, noseX + len * 0.36, fy + fr * 0.42, noseX + len * 0.215, fy + fr * 1.70, Math.max(1.4, fr * 0.06), 'rgba(201,207,196,0.22)');
  poly(c, [[noseX + len * 0.27, fy + fr * 0.95], [noseX + len * 0.30, fy + fr * 0.95], [noseX + len * 0.285, fy + fr * 1.42], [noseX + len * 0.255, fy + fr * 1.42]], '#1a2226');
  rfill(c, noseX + len * 0.20, fy + fr * 1.44, len * 0.155, fr * 0.64, fr * 0.22, '#1a2226');
  ell(c, noseX + len * 0.20, fy + fr * 1.76, fr * 0.16, fr * 0.32, '#06090b');
  seg(c, noseX + len * 0.215, fy + fr * 1.50, noseX + len * 0.345, fy + fr * 1.50, Math.max(1.2, fr * 0.05), 'rgba(201,207,196,0.2)');
  // mobile stairs at the rear left door
  const dX = noseX + len * 0.63, dY = fy + fr * 0.40;
  const sBase = dX + len * 0.095;
  rfill(c, dX + len * 0.055, gy - fr * 0.86, len * 0.115, fr * 0.80, 2, '#354045');
  rfill(c, dX + len * 0.105, gy - fr * 1.20, len * 0.055, fr * 0.40, 2, '#2a3338');
  circ(c, dX + len * 0.075, gy - fr * 0.16, fr * 0.24, '#05080a'); circ(c, dX + len * 0.145, gy - fr * 0.16, fr * 0.24, '#05080a');
  poly(c, [[dX + len * 0.015, dY], [dX + len * 0.048, dY], [sBase + len * 0.012, gy], [sBase - len * 0.036, gy]], '#7c8682');
  seg(c, dX + len * 0.015, dY, sBase - len * 0.036, gy, Math.max(1.6, fr * 0.07), '#98a19c');
  seg(c, dX + len * 0.012, dY - fr * 0.62, sBase - len * 0.040, gy - fr * 0.72, Math.max(1.4, fr * 0.055), 'rgba(201,207,196,0.55)');
  seg(c, dX + len * 0.012, dY - fr * 0.30, sBase - len * 0.040, gy - fr * 0.40, Math.max(1.4, fr * 0.05), 'rgba(201,207,196,0.45)');
  for (let i = 0; i <= 4; i++) {
    const u = i / 4;
    const px = lerp(dX + len * 0.012, sBase - len * 0.040, u), py = lerp(dY - fr * 0.62, gy - fr * 0.72, u);
    seg(c, px, py, px, py + fr * 0.36, Math.max(1.2, fr * 0.045), 'rgba(201,207,196,0.45)');
  }
  for (let i = 1; i < 9; i++) {
    const u = i / 9;
    seg(c, lerp(dX + len * 0.025, sBase - len * 0.018, u), lerp(dY, gy, u), lerp(dX + len * 0.058, sBase + len * 0.026, u), lerp(dY, gy, u), Math.max(1.2, fr * 0.05), 'rgba(9,13,16,0.75)');
  }
  // fuel truck (left of the nose)
  const ftX = W * 0.028, ftW = Math.min(W * 0.155, S * 0.27), ftB = gy + S * 0.060, ftH = S * 0.085;
  ell(c, ftX + ftW * 0.5, ftB + ftH * 0.05, ftW * 0.55, ftH * 0.14, 'rgba(2,4,6,0.5)');
  rfill(c, ftX, ftB - ftH * 0.78, ftW * 0.24, ftH * 0.78, 3, '#2e393e');
  rect(c, ftX + ftW * 0.04, ftB - ftH * 0.68, ftW * 0.12, ftH * 0.26, '#0a1216');
  rfill(c, ftX + ftW * 0.25, ftB - ftH * 1.02, ftW * 0.74, ftH * 0.86, ftH * 0.34, '#374347');
  for (const u of [0.40, 0.62, 0.84]) rect(c, ftX + ftW * u, ftB - ftH * 1.02, Math.max(1.2, ftW * 0.012), ftH * 0.86, 'rgba(8,12,15,0.55)');
  rect(c, ftX + ftW * 0.28, ftB - ftH * 0.66, ftW * 0.68, Math.max(1.5, ftH * 0.09), rgba(AMBER, 0.5));
  for (const u of [0.14, 0.72, 0.86]) { circ(c, ftX + ftW * u, ftB - ftH * 0.06, ftH * 0.22, '#05080a'); circ(c, ftX + ftW * u, ftB - ftH * 0.06, ftH * 0.09, '#222c31'); }
  // baggage tug + two carts (foreground centre)
  const bgX = W * 0.385, bgB = hz + (H - hz) * 0.40, bgH = S * 0.070;
  ell(c, bgX + S * 0.22, bgB + bgH * 0.08, S * 0.24, bgH * 0.14, 'rgba(2,4,6,0.5)');
  rfill(c, bgX, bgB - bgH * 0.70, S * 0.085, bgH * 0.70, 2, '#131b1f');
  rfill(c, bgX + S * 0.012, bgB - bgH * 1.10, S * 0.052, bgH * 0.42, 2, '#0f161a');
  rect(c, bgX + S * 0.018, bgB - bgH * 1.02, S * 0.038, bgH * 0.22, '#26363e');
  circ(c, bgX + S * 0.018, bgB - bgH * 0.02, bgH * 0.19, '#04070a'); circ(c, bgX + S * 0.068, bgB - bgH * 0.02, bgH * 0.19, '#04070a');
  seg(c, bgX + S * 0.085, bgB - bgH * 0.34, bgX + S * 0.125, bgB - bgH * 0.34, Math.max(1.5, S * 0.006), '#131b1f');
  for (let k = 0; k < 2; k++) {
    const cxx = bgX + S * (0.125 + k * 0.115);
    rfill(c, cxx, bgB - bgH * 0.36, S * 0.095, bgH * 0.18, 1, '#10181c');
    circ(c, cxx + S * 0.018, bgB - bgH * 0.03, bgH * 0.15, '#04070a'); circ(c, cxx + S * 0.078, bgB - bgH * 0.03, bgH * 0.15, '#04070a');
    rfill(c, cxx + S * 0.008, bgB - bgH * 0.62, S * 0.045, bgH * 0.28, 2, k ? '#3b4a50' : '#4b4234');
    rfill(c, cxx + S * 0.050, bgB - bgH * 0.56, S * 0.038, bgH * 0.22, 2, '#26333a');
    if (!k) rfill(c, cxx + S * 0.028, bgB - bgH * 0.84, S * 0.040, bgH * 0.22, 2, '#57493a');
  }
  // windsock pole (the sock itself sways in apDyn)
  seg(c, W * 0.292, hz + 2, W * 0.292, hz - S * 0.105, Math.max(2, S * 0.006), '#18242a');
  // floodlight mast + lamps
  const mBase = hz + S * 0.115;
  seg(c, mx, mBase, mx, mTop, Math.max(3.5, S * 0.013), '#0a1013');
  rfill(c, mx - S * 0.022, mBase - S * 0.015, S * 0.044, S * 0.04, 2, '#0a1013');
  rfill(c, mx - S * 0.092, mTop - S * 0.008, S * 0.184, S * 0.016, 2, '#0a1013');
  for (const u of [-0.064, -0.024, 0.024, 0.064]) rfill(c, mx + S * u - S * 0.016, mTop + S * 0.004, S * 0.032, S * 0.022, 2, '#f3e3b6');
  // hard beams down-left over the tail, stairs and stand, plus the light pool
  const cTop = mTop + S * 0.026;
  poly(c, [[mx - S * 0.085, cTop], [mx + S * 0.085, cTop], [mx - S * 0.10, hz + S * 0.115], [mx - S * 0.70, hz + S * 0.085]], rgba('#dfe6dc', 0.085));
  poly(c, [[mx - S * 0.055, cTop], [mx + S * 0.04, cTop], [mx - S * 0.20, hz + S * 0.10], [mx - S * 0.52, hz + S * 0.08]], rgba('#dfe6dc', 0.075));
  ell(c, mx - S * 0.34, hz + S * 0.115, S * 0.34, S * 0.03, rgba('#dfe6dc', 0.09));
  ell(c, mx - S * 0.34, hz + S * 0.105, S * 0.20, S * 0.018, rgba('#dfe6dc', 0.07));
  // wet stand reflections + puddles
  for (let i = 0; i < 6; i++) rect(c, noseX + len * (0.16 + i * 0.12), gy + S * 0.02 + (i % 2) * S * 0.012, S * 0.016, S * (0.03 + 0.03 * (i % 3)), rgba('#e9c27a', 0.16));
  ell(c, W * 0.34, hz + (H - hz) * 0.60, S * 0.13, S * 0.020, '#05090c');
  ell(c, W * 0.34, hz + (H - hz) * 0.60 - S * 0.007, S * 0.09, S * 0.005, rgba('#dfe6dc', 0.14));
  ell(c, W * 0.70, hz + (H - hz) * 0.68, S * 0.11, S * 0.016, '#05090c');
  ell(c, W * 0.70, hz + (H - hz) * 0.68 - S * 0.006, S * 0.07, S * 0.004, rgba('#dfe6dc', 0.12));
  c.restore();
}
function apDyn(c, W, H, t, p) {
  const L = apL(W, H), { S, hz, fy, fr, len, noseX, gy, mx, mTop } = L;
  const tailX = noseX + len;
  // beacons: tail, control tower, distant aircraft
  const tb = Math.pow(Math.max(0, Math.sin(t * 1.5 + 0.6)), 8);
  circ(c, tailX - len * 0.095, fy - fr * 2.46, Math.max(1.6, fr * 0.09), rgba('#ff6a48', 0.35 + 0.65 * tb));
  circ(c, tailX - len * 0.095, fy - fr * 2.46, Math.max(5, fr * 0.26), rgba('#ff6a48', 0.16 * tb));
  const cb = Math.pow(Math.max(0, Math.sin(t * 1.1 + 2)), 6);
  circ(c, W * 0.105, hz - H * 0.085 - S * 0.215, Math.max(1.5, S * 0.006), rgba('#ff6a48', 0.3 + 0.7 * cb));
  const ab = Math.pow(Math.max(0, Math.sin(t * 1.9 + 0.3)), 10);
  circ(c, W * 0.70, H * 0.145, Math.max(1.5, S * 0.006), rgba('#ff8a66', 0.25 + 0.75 * ab));
  circ(c, W * 0.70, H * 0.145, Math.max(5, S * 0.02), rgba('#ff8a66', 0.14 * ab));
  // mast lamp hum overlay over the beams
  const hum = 0.5 + 0.5 * Math.sin(t * 5.2) * Math.sin(t * 1.3);
  poly(c, [[mx - S * 0.085, mTop + S * 0.026], [mx + S * 0.085, mTop + S * 0.026], [mx - S * 0.10, hz + S * 0.115], [mx - S * 0.70, hz + S * 0.085]], rgba('#f3e3b6', 0.02 + 0.03 * hum));
  // windsock sway
  const wx = W * 0.292, wy = hz - S * 0.105, sw = Math.sin(t * 2.1) * S * 0.010, sw2 = Math.sin(t * 3.1 + 1) * S * 0.012;
  poly(c, [[wx, wy - S * 0.010], [wx - S * 0.062, wy - S * 0.006 + sw], [wx - S * 0.058, wy + S * 0.020 + sw2], [wx, wy + S * 0.012]], '#c9582a');
  poly(c, [[wx - S * 0.030, wy - S * 0.008 + sw * 0.5], [wx - S * 0.046, wy - S * 0.007 + sw * 0.75], [wx - S * 0.043, wy + S * 0.016 + sw2 * 0.75], [wx - S * 0.028, wy + S * 0.014 + sw2 * 0.5]], '#e3d5b8');
  // ground crew: marshaller waving two wands by the nose
  const mH = S * 0.078, mPh = t * 5.6;
  const mf = figure(c, noseX - S * 0.05, gy + S * 0.045, mH, {
    color: '#05080a', legL: 0.14, legR: -0.14,
    armL: [2.45 + 0.20 * Math.sin(mPh), 0.18], armR: [2.55 - 0.20 * Math.sin(mPh), 0.18]
  });
  const wand = (hx, hy) => seg(c, hx, hy, hx - S * 0.012 + Math.sin(mPh) * S * 0.008, hy - S * 0.036, Math.max(2, S * 0.007), '#ffe9b0');
  wand(mf.handL[0], mf.handL[1]);
  wand(mf.handR[0], mf.handR[1]);
  // technician standing at the stairs foot
  figure(c, noseX + len * 0.72, gy + S * 0.004, S * 0.066, { color: '#06090b', legL: 0.08, legR: -0.10, armL: [0.3, 0.35], armR: [0.15, 0.2] });
  // walker crossing the apron in front of the tail
  const wu = clamp(t / 7.6, 0, 1);
  const pgX = lerp(W * 0.63, W * 0.80, wu), pgY = hz + (H - hz) * 0.64, pgH = S * 0.105, pgPh = t * 4.8;
  figure(c, pgX, pgY + Math.abs(Math.sin(pgPh)) * pgH * 0.02, pgH, {
    color: '#04070a', lean: 0.06, legL: Math.sin(pgPh) * 0.36, legR: -Math.sin(pgPh) * 0.36,
    armL: [-Math.sin(pgPh) * 0.28 + 0.05, 0.15], armR: [Math.sin(pgPh) * 0.28 + 0.10, 0.2]
  });
  // puddle shimmer
  rect(c, W * 0.34 - S * 0.06 + Math.sin(t * 1.7) * S * 0.012, hz + (H - hz) * 0.60 - S * 0.006, S * 0.07, Math.max(1.2, S * 0.004), rgba('#dfe6dc', 0.10 + 0.06 * Math.sin(t * 2.4)));
  rect(c, W * 0.70 - S * 0.05 + Math.cos(t * 1.5) * S * 0.010, hz + (H - hz) * 0.68 - S * 0.004, S * 0.06, Math.max(1.2, S * 0.004), rgba('#dfe6dc', 0.08 + 0.05 * Math.sin(t * 2.0 + 1)));
  // faint fog band over the far apron
  ell(c, ((t * 0.02 + 0.3) % 1.4 - 0.2) * W, hz + H * 0.02, W * 0.30, H * 0.03, rgba(FOG, 0.045));
}

