// GORE SKIN — necrotic trim for the ZOMBIE / OUTBREAK faction.
// Every asset (muscle frame, eyeball, gut coil strip, severed fingers, tendon, artery bar)
// is drawn ONCE onto a cached offscreen canvas with DPR clamped to 2, converted to a data
// URL and installed as a CSS custom property. Geometry animation (blink, pulse) is CSS only:
// no per-frame canvas work, no shadowBlur loops, no backdrop-filter.
//
// Skin selection is automatic from the faction (S.role === 'pathogen' -> gore), with an
// admin preview override (Admin 070417). Skin + faction are stored in localStorage only when
// the resolved value changes — never per frame.

const LS_PREVIEW = 'gc2.gorePreview';
const LS_SKIN = 'gc2.uiSkin';
const LS_FACTION = 'gc2.faction';
const VARS = ['frame', 'bezel', 'eye', 'gut', 'fingers', 'tendon', 'artery', 'sinew'];

let preview = false;
let built = false;
let storedSkin = '';
let storedFaction = '';

function dpr() {
  return Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2);
}

function mk(w, h) {
  const d = dpr();
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * d));
  c.height = Math.max(1, Math.round(h * d));
  const g = c.getContext('2d');
  g.scale(d, d);
  return { c, g, w, h };
}

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function blob(g, x, y, r, rand, fill, stroke) {
  g.beginPath();
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (0.68 + rand() * 0.5);
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.86;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.stroke(); }
}

/* ── eyeball: sunken, bloodshot, milky cataract ─────────────────── */
function drawEye() {
  const { c, g } = mk(48, 48);
  const rand = rng(4071);
  const sock = g.createRadialGradient(24, 24, 5, 24, 24, 23);
  sock.addColorStop(0, 'rgba(48, 11, 11, 0.98)');
  sock.addColorStop(0.62, 'rgba(28, 6, 8, 0.92)');
  sock.addColorStop(1, 'rgba(14, 4, 5, 0)');
  g.fillStyle = sock;
  g.beginPath(); g.ellipse(24, 24, 23, 22, 0, 0, Math.PI * 2); g.fill();
  // raw socket rim
  g.strokeStyle = 'rgba(92, 21, 17, 0.9)';
  g.lineWidth = 2.6;
  g.beginPath(); g.ellipse(24, 25, 16.6, 13.8, 0, 0, Math.PI * 2); g.stroke();
  // sclera
  const sc = g.createRadialGradient(20, 19, 2, 24, 24, 15);
  sc.addColorStop(0, '#e4d9c0');
  sc.addColorStop(0.55, '#cbbc9f');
  sc.addColorStop(0.88, '#a2866f');
  sc.addColorStop(1, '#67402f');
  g.fillStyle = sc;
  g.beginPath(); g.ellipse(24, 24, 13.6, 12.2, 0, 0, Math.PI * 2); g.fill();
  // bloodshot veins creeping over the sclera
  g.save();
  g.beginPath(); g.ellipse(24, 24, 13.2, 11.8, 0, 0, Math.PI * 2); g.clip();
  for (let i = 0; i < 18; i++) {
    const a = rand() * Math.PI * 2, len = 5 + rand() * 9;
    const sx = 24 + Math.cos(a) * 12.5, sy = 24 + Math.sin(a) * 11.5;
    g.strokeStyle = `rgba(${124 + ((rand() * 46) | 0)}, ${26 + ((rand() * 16) | 0)}, 22, ${(0.34 + rand() * 0.36).toFixed(2)})`;
    g.lineWidth = 0.5 + rand() * 0.7;
    g.beginPath();
    g.moveTo(sx, sy);
    g.quadraticCurveTo(
      sx - Math.cos(a) * len * 0.5 + (rand() - 0.5) * 4,
      sy - Math.sin(a) * len * 0.5 + (rand() - 0.5) * 4,
      24 + (rand() - 0.5) * 5, 24 + (rand() - 0.5) * 5
    );
    g.stroke();
  }
  g.restore();
  // iris: muddy necrotic olive/hazel, dark limbal ring — no glow
  const ix = 24.4, iy = 24.2, ir = 6.2;
  const ig = g.createRadialGradient(ix - 1.2, iy - 1.4, 0.8, ix, iy, ir);
  ig.addColorStop(0, '#6f6b48');
  ig.addColorStop(0.45, '#4f4c33');
  ig.addColorStop(0.82, '#302d1d');
  ig.addColorStop(1, '#13110c');
  g.fillStyle = ig;
  g.beginPath(); g.arc(ix, iy, ir, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(152, 142, 98, 0.5)';
  g.lineWidth = 0.5;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + rand() * 0.12;
    g.beginPath();
    g.moveTo(ix + Math.cos(a) * 2.4, iy + Math.sin(a) * 2.4);
    g.lineTo(ix + Math.cos(a) * 5.6, iy + Math.sin(a) * 5.6);
    g.stroke();
  }
  g.fillStyle = '#080706';
  g.beginPath(); g.arc(ix, iy, 2.4, 0, Math.PI * 2); g.fill();
  // milky cataract veil drifting across iris and pupil edge
  const cg = g.createRadialGradient(ix + 1.4, iy + 1.1, 0.4, ix, iy, 7);
  cg.addColorStop(0, 'rgba(214, 208, 186, 0.55)');
  cg.addColorStop(0.55, 'rgba(190, 182, 160, 0.24)');
  cg.addColorStop(1, 'rgba(190, 182, 160, 0)');
  g.fillStyle = cg;
  g.beginPath(); g.arc(ix, iy, 6.8, 0, Math.PI * 2); g.fill();
  // dull wet highlight
  g.fillStyle = 'rgba(244, 238, 220, 0.48)';
  g.beginPath(); g.ellipse(20.6, 19.6, 2.1, 1.3, -0.5, 0, Math.PI * 2); g.fill();
  // eyelids: dark necrotic folds, heaviest at the top
  g.strokeStyle = '#290c0b';
  g.lineWidth = 3.8;
  g.beginPath(); g.ellipse(24, 24, 15.2, 13.2, 0, Math.PI * 1.06, Math.PI * 1.94); g.stroke();
  g.strokeStyle = '#3f120f';
  g.lineWidth = 2.4;
  g.beginPath(); g.ellipse(24, 25, 15.4, 13, 0, Math.PI * 0.1, Math.PI * 0.9); g.stroke();
  return c;
}

/* ── intestine coil strip (horizontal, seamless at 160 px) ───────── */
function drawGut() {
  const W = 160, H = 30;
  const { c, g } = mk(W, H);
  const rand = rng(9917);
  // mesentery membrane
  g.fillStyle = 'rgba(32, 8, 10, 0.9)';
  g.beginPath();
  g.moveTo(0, 9);
  for (let x = 0; x <= W; x += 8) g.lineTo(x, 9 + Math.sin(x * 0.16) * 2.4);
  for (let x = W; x >= 0; x -= 8) g.lineTo(x, 22 + Math.sin(x * 0.13 + 1.2) * 2.6);
  g.closePath(); g.fill();
  const tube = (baseY, amp, cycles, phase, th, col) => {
    g.lineCap = 'round'; g.lineJoin = 'round';
    const pts = [];
    for (let x = -2; x <= W + 2; x += 4) pts.push([x, baseY + Math.sin((x / W) * Math.PI * 2 * cycles + phase) * amp]);
    const path = () => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); };
    path(); g.strokeStyle = '#3a0a0c'; g.lineWidth = th + 2.6; g.stroke();
    path(); g.strokeStyle = col; g.lineWidth = th; g.stroke();
    g.save(); g.translate(0, th * 0.22); path(); g.strokeStyle = 'rgba(38, 8, 10, 0.5)'; g.lineWidth = th * 0.42; g.stroke(); g.restore();
    g.save(); g.translate(0, -th * 0.26); path(); g.strokeStyle = 'rgba(248, 214, 196, 0.4)'; g.lineWidth = Math.max(1, th * 0.16); g.stroke(); g.restore();
    g.strokeStyle = 'rgba(74, 22, 20, 0.6)'; g.lineWidth = 1;
    for (let x = 6; x < W; x += 11) {
      const y = baseY + Math.sin((x / W) * Math.PI * 2 * cycles + phase) * amp;
      g.beginPath(); g.moveTo(x, y - th * 0.42); g.lineTo(x + 1.6, y + th * 0.42); g.stroke();
    }
  };
  tube(10, 4.2, 1, 0.4, 7.6, '#8b3f38');
  tube(21, 3.0, 2, 2.2, 5.8, '#7a3530');
  tube(15.5, 2.2, 3, 4.1, 3.2, '#96473d');
  for (let i = 0; i < 9; i++) {
    const x = 6 + rand() * (W - 12), y = 5 + rand() * (H - 10);
    g.fillStyle = `rgba(206, 176, 118, ${(0.35 + rand() * 0.3).toFixed(2)})`;
    g.beginPath(); g.ellipse(x, y, 2.4 + rand() * 2.6, 1.5 + rand() * 1.6, rand() * 3, 0, Math.PI * 2); g.fill();
  }
  return c;
}

/* ── severed fingers draped over an edge ─────────────────────────── */
function drawFingers() {
  const W = 120, H = 62;
  const { c, g } = mk(W, H);
  const rand = rng(5150);
  // dried blood smear where the hand is wedged over the edge
  g.fillStyle = 'rgba(28, 7, 8, 0.94)';
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, 9);
  for (let x = W; x >= 0; x -= 10) g.lineTo(x, 7 + Math.sin(x * 0.21) * 3.5 + rand() * 2);
  g.closePath(); g.fill();
  const finger = (cx, len, wd, curl) => {
    const top = -6, tip = len, r = wd / 2;
    g.save();
    g.beginPath();
    g.moveTo(cx - r, top);
    g.lineTo(cx - r, tip - r - 2);
    g.quadraticCurveTo(cx - r, tip, cx + curl, tip);
    g.quadraticCurveTo(cx + r, tip, cx + r, tip - r - 2);
    g.lineTo(cx + r, top);
    g.closePath();
    const sk = g.createLinearGradient(cx - r, 0, cx + r, 0);
    sk.addColorStop(0, '#6e594e');
    sk.addColorStop(0.28, '#b59f88');
    sk.addColorStop(0.62, '#a08772');
    sk.addColorStop(1, '#5c473f');
    g.fillStyle = sk; g.fill();
    g.strokeStyle = '#35100f'; g.lineWidth = 1.4; g.stroke();
    let kc = 0.66;
    for (const k of [0.4, 0.68]) {
      const y = top + (tip - top) * k;
      g.strokeStyle = `rgba(70, 40, 34, ${kc})`; g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(cx - r + 1.6, y); g.quadraticCurveTo(cx, y + 2.4, cx + r - 1.6, y); g.stroke();
      kc = 0.45;
    }
    for (let i = 0; i < 4; i++) {
      g.fillStyle = `rgba(${64 + ((rand() * 20) | 0)}, 30, 34, ${(0.25 + rand() * 0.25).toFixed(2)})`;
      g.beginPath();
      g.ellipse(cx - r + 2 + rand() * (wd - 4), top + 8 + rand() * (tip - 18), 1.6 + rand() * 1.8, 1 + rand() * 1.2, rand() * 3, 0, Math.PI * 2);
      g.fill();
    }
    const ng = g.createLinearGradient(0, tip - 12, 0, tip - 3);
    ng.addColorStop(0, '#d9cbb4'); ng.addColorStop(1, '#a89880');
    g.fillStyle = ng;
    g.beginPath();
    g.moveTo(cx - r + 2.6, tip - 11);
    g.lineTo(cx + r - 2.6, tip - 11);
    g.lineTo(cx + r - 2.6, tip - 5);
    g.quadraticCurveTo(cx, tip - 1.5, cx - r + 2.6, tip - 5);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(58, 30, 28, 0.7)'; g.lineWidth = 0.8; g.stroke();
    g.restore();
  };
  finger(26, 52, 17, 1.2);
  finger(60, 60, 18, -0.8);
  finger(93, 46, 16, 1.6);
  for (const [bx, bw] of [[26, 9], [60, 10], [93, 9]]) {
    g.fillStyle = 'rgba(56, 10, 11, 0.86)';
    g.beginPath(); g.ellipse(bx, 6, bw, 5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(110, 26, 22, 0.55)';
    g.beginPath(); g.ellipse(bx - 2, 4.6, bw * 0.45, 2, 0, 0, Math.PI * 2); g.fill();
  }
  return c;
}

/* ── tendon cord strip (seamless at 80 px) ───────────────────────── */
function drawTendon() {
  const W = 80, H = 8;
  const { c, g } = mk(W, H);
  const strand = (base, amp, ph, col, wd) => {
    g.beginPath();
    for (let x = 0; x <= W; x += 4) {
      const y = base + Math.sin((x / W) * Math.PI * 2 * 2 + ph) * amp;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.strokeStyle = col; g.lineWidth = wd; g.lineCap = 'round'; g.stroke();
  };
  strand(3, 1.2, 0.2, '#8a7a68', 1.8);
  strand(4.2, 1.5, 1.7, '#c9bca6', 2.6);
  strand(5.2, 1.1, 3.0, '#a08e7a', 1.6);
  strand(4.6, 1.9, 4.4, '#e2d7c3', 1.0);
  const rand = rng(312);
  for (let i = 0; i < 7; i++) {
    g.fillStyle = 'rgba(96, 20, 18, 0.7)';
    g.beginPath(); g.arc(6 + rand() * (W - 12), 2.4 + rand() * 3.4, 0.7 + rand() * 0.8, 0, Math.PI * 2); g.fill();
  }
  return c;
}

/* ── artery vessel tile: used as the fill of gauges, bars and hold buttons ── */
function drawArtery() {
  const W = 64, H = 8;
  const { c, g } = mk(W, H);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#2a0708');
  bg.addColorStop(0.2, '#841f1b');
  bg.addColorStop(0.5, '#5c1213');
  bg.addColorStop(0.82, '#360a0b');
  bg.addColorStop(1, '#170304');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(236, 150, 130, 0.42)'; g.fillRect(0, 1.2, W, 1.1);
  g.fillStyle = 'rgba(10, 2, 3, 0.55)'; g.fillRect(0, H - 1.8, W, 1.8);
  // dark clotting ticks along the flow
  const clots = [[5, 2.2, 4.6], [13, 1.6, 2.2], [22, 2.4, 5.2], [33, 1.8, 2.4], [40, 2.2, 4.0], [50, 1.6, 2.6], [56, 2.4, 4.6]];
  for (const [x, w, h] of clots) {
    g.fillStyle = 'rgba(20, 3, 5, 0.92)';
    g.beginPath(); g.ellipse(x, H * 0.56, w * 0.62, h * 0.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(140, 32, 28, 0.55)';
    g.beginPath(); g.ellipse(x + 0.6, H * 0.34, w * 0.34, 0.7, 0, 0, Math.PI * 2); g.fill();
  }
  return c;
}

/* ── sinew strip: crimson muscle bed with pale tendon cords (seamless 120 px) ── */
function drawSinew() {
  const W = 120, H = 10;
  const { c, g } = mk(W, H);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, 'rgba(70, 14, 14, 0)');
  bg.addColorStop(0.25, '#55120f');
  bg.addColorStop(0.6, '#7c221c');
  bg.addColorStop(1, 'rgba(32, 7, 8, 0)');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const rand = rng(8823);
  for (let i = 0; i < 16; i++) {
    const y0 = 1 + rand() * (H - 2);
    g.strokeStyle = `rgba(${120 + ((rand() * 60) | 0)}, ${30 + ((rand() * 22) | 0)}, 24, ${(0.25 + rand() * 0.4).toFixed(2)})`;
    g.lineWidth = 0.6 + rand() * 0.9;
    g.beginPath();
    g.moveTo(0, y0);
    for (let x = 8; x <= W; x += 8) g.lineTo(x, y0 + Math.sin(x * 0.14 + i) * 1.1);
    g.stroke();
  }
  for (const [base, amp, ph, col, wd] of [[3.4, 1.3, 0.4, '#a8977f', 1.5], [5.4, 1.7, 2.1, '#d6c9b1', 1.9], [7.2, 1.2, 3.8, '#b7a58c', 1.2]]) {
    g.beginPath();
    for (let x = 0; x <= W; x += 6) {
      const y = base + Math.sin((x / W) * Math.PI * 2 * 3 + ph) * amp;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.strokeStyle = col; g.lineWidth = wd; g.lineCap = 'round'; g.stroke();
  }
  return c;
}

/* ── frame / bezel: border-image tile (96 px, slice 28) ──────────── */
function drawEdgeBand(g, len, thick, rand, opts = {}) {
  const bg = g.createLinearGradient(0, 0, 0, thick);
  bg.addColorStop(0, opts.outer || '#1a0506');
  bg.addColorStop(0.34, opts.mid || '#43100f');
  bg.addColorStop(0.7, opts.hi || '#64191a');
  bg.addColorStop(1, 'rgba(30, 7, 8, 0)');
  g.fillStyle = bg;
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(len, 0);
  g.lineTo(len, thick * 0.72);
  for (let x = len; x >= 0; x -= 6) g.lineTo(x, thick * (0.64 + rand() * 0.28));
  g.closePath();
  g.fill();
  // stretched muscle fibers
  for (let i = 0; i < 26; i++) {
    const y0 = 2 + rand() * (thick * 0.6);
    g.strokeStyle = `rgba(${110 + ((rand() * 84) | 0)}, ${26 + ((rand() * 28) | 0)}, 24, ${(0.28 + rand() * 0.42).toFixed(2)})`;
    g.lineWidth = 0.6 + rand() * 1.3;
    g.beginPath();
    g.moveTo(0, y0);
    for (let x = 8; x <= len; x += 8) g.lineTo(x, y0 + Math.sin(x * 0.11 + i * 1.7) * (1 + rand() * 1.3));
    g.stroke();
  }
  // torn pale dermis lip along the inner edge
  g.strokeStyle = 'rgba(186, 170, 152, 0.82)';
  g.lineWidth = 2.2;
  g.beginPath();
  for (let x = 0; x <= len; x += 5) {
    const y = thick * (0.66 + rand() * 0.22);
    if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
  g.strokeStyle = 'rgba(56, 16, 15, 0.8)';
  g.lineWidth = 1;
  g.beginPath();
  for (let x = 0; x <= len; x += 5) {
    const y = thick * (0.76 + rand() * 0.18);
    if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
  // tendon strands
  for (let i = 0; i < 3; i++) {
    const yb = 4 + rand() * (thick * 0.4);
    g.strokeStyle = 'rgba(210, 196, 172, 0.55)';
    g.lineWidth = 0.9 + rand() * 0.7;
    const x0 = rand() * len * 0.5, x1 = x0 + len * (0.2 + rand() * 0.35);
    g.beginPath();
    g.moveTo(x0, yb);
    g.quadraticCurveTo((x0 + x1) / 2, yb + (rand() - 0.5) * 5, x1, yb + (rand() - 0.5) * 3);
    g.stroke();
  }
}

function drawFrameLike(seed, opts = {}) {
  const S = 96;
  const { c, g } = mk(S, S);
  const rand = rng(seed);
  const thick = 23;
  const edges = [[0, 0, 0], [S, 0, Math.PI / 2], [S, S, Math.PI], [0, S, -Math.PI / 2]];
  for (const [ox, oy, rot] of edges) {
    g.save();
    g.translate(ox, oy);
    g.rotate(rot);
    drawEdgeBand(g, S, thick, rand, opts);
    g.restore();
  }
  const corners = [[3, 3], [S - 3, 3], [S - 3, S - 3], [3, S - 3]];
  for (const [x, y] of corners) {
    blob(g, x, y, 12.5 + rand() * 3, rand, 'rgba(28, 6, 8, 0.97)', 'rgba(72, 16, 14, 0.85)');
    blob(g, x - 2, y - 2, 6.2 + rand() * 2, rand, 'rgba(88, 18, 16, 0.82)');
    g.fillStyle = 'rgba(226, 150, 130, 0.4)';
    g.beginPath(); g.ellipse(x - 3.2, y - 3.6, 2.6, 1.1, -0.5, 0, Math.PI * 2); g.fill();
    if (opts.sinewCorners) {
      g.strokeStyle = 'rgba(214, 200, 176, 0.82)';
      g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(x - 8 + rand() * 4, y - 8 + rand() * 4); g.quadraticCurveTo(x + 6, y - 10, x + 11, y + 5); g.stroke();
      g.strokeStyle = 'rgba(70, 20, 18, 0.8)';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(x - 6 + rand() * 4, y - 6 + rand() * 4); g.quadraticCurveTo(x + 6, y - 8, x + 10, y + 6); g.stroke();
    }
  }
  return c;
}

function buildAssets() {
  if (built) return;
  built = true;
  try {
    const make = {
      frame: () => drawFrameLike(2291, {}),
      bezel: () => drawFrameLike(7714, { sinewCorners: true, outer: '#120405', mid: '#3a0d0d', hi: '#571517' }),
      eye: drawEye,
      gut: drawGut,
      fingers: drawFingers,
      tendon: drawTendon,
      artery: drawArtery,
      sinew: drawSinew
    };
    const root = document.documentElement;
    for (const key of VARS) {
      try {
        const url = make[key]().toDataURL('image/png');
        root.style.setProperty('--gore-' + key, `url("${url}")`);
      } catch (err) { /* one asset failing must not break the rest */ }
    }
  } catch (err) { /* canvas unavailable: skin stays on flat dried-blood colors */ }
}

/* ── skin manager ────────────────────────────────────────────────── */

export function init() {
  try { preview = localStorage.getItem(LS_PREVIEW) === 'on'; } catch (err) { preview = false; }
  try {
    storedSkin = localStorage.getItem(LS_SKIN) || '';
    storedFaction = localStorage.getItem(LS_FACTION) || '';
  } catch (err) { /* storage blocked */ }
}

export function previewOn() { return preview; }

export function togglePreview() {
  preview = !preview;
  try { localStorage.setItem(LS_PREVIEW, preview ? 'on' : 'off'); } catch (err) { /* storage blocked */ }
  return preview;
}

// Auto rule: pathogen faction (ZOMBIE) -> gore; coalition (c2) -> steel. Admin preview forces gore.
export function resolveSkin(role) {
  return preview || role === 'pathogen' ? 'gore' : 'steel';
}

export function applyForRole(role) {
  if (typeof document === 'undefined' || !document.body) return 'steel';
  const r = role || null;
  const skin = resolveSkin(r);
  if (skin === 'gore') buildAssets();
  const body = document.body;
  if (body.dataset.skin !== skin) body.dataset.skin = skin;
  const fac = r || 'standby';
  if (body.dataset.faction !== fac) body.dataset.faction = fac;
  // Persist only when the resolved value actually changed.
  let dirty = false;
  if (storedSkin !== skin) { storedSkin = skin; dirty = true; }
  if (r && storedFaction !== r) { storedFaction = r; dirty = true; }
  if (dirty) {
    try {
      localStorage.setItem(LS_SKIN, storedSkin);
      if (r) localStorage.setItem(LS_FACTION, storedFaction);
    } catch (err) { /* storage blocked */ }
  }
  return skin;
}

export function skinNow() {
  return (typeof document !== 'undefined' && document.body && document.body.dataset.skin) || 'steel';
}
