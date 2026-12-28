// GLOBAL C2 // V3.0.0 situation wall — scene set B: SEALANE, SHELTER, UNREST, SAMPLE, EVACUATION, RELAY.
// Every picture is drawn in code on a 2D canvas: no bitmaps, no AI images. Rules: ART-GUIDELINE.md
// (one key light, counted limbs, no faces, no letters in art, muted palette, no shared layouts).
// Contract: draw(ctx, W, H, t, p) fills [0..W] x [0..H] in CSS pixels. Art is authored in a
// 1600 x 1000 design frame, cover-fitted around a focus point so phone portrait crops stay composed.
// Static layers are painted once per scene into a 1600 x 1000 offscreen canvas; motion and light
// flicker are drawn live on top.

const DW = 1600, DH = 1000, TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const fract = (x) => x - Math.floor(x);
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

// Game palette only. No neon, no purple.
const P = {
  void: '#07090b', night: '#0a1014', coal: '#10171b', slate: '#161e23', steel: '#222d33', iron: '#2f3b42',
  mist: '#4d5c63', fog: '#8d9894', pale: '#c6cdc5', bone: '#dcd8c8',
  umber: '#241d19', brown: '#382b22', timber: '#4b382a', rust: '#6b3a26',
  amber: '#d79a36', gold: '#b07f2e', ember: '#c9582a', orange: '#d9792f',
  blood: '#8f2a24', red: '#b23a30', crimson: '#6e1f1c', wine: '#4a1615',
  teal: '#27414a', cold: '#7f97a6', green: '#3f6a55', moss: '#2e3b31', pine: '#1c2a25'
};

function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) {
  let a = typeof seed === 'string' ? hashStr(seed) : (seed >>> 0);
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function q(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }
function pl(c, pts, col) {
  c.fillStyle = col; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath(); c.fill();
}
function ln(c, x1, y1, x2, y2, col, w, cap) {
  c.strokeStyle = col; c.lineWidth = w || 2; c.lineCap = cap || 'butt';
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
}
function pathLn(c, pts, col, w, closed) {
  c.strokeStyle = col; c.lineWidth = w || 2; c.lineJoin = 'round'; c.lineCap = 'round';
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  if (closed) c.closePath();
  c.stroke();
}
function el(c, x, y, rx, ry, col, rot) {
  c.fillStyle = col; c.beginPath();
  c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); c.fill();
}
function rrect(c, x, y, w, h, r) {
  const k = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + k, y); c.lineTo(x + w - k, y); c.quadraticCurveTo(x + w, y, x + w, y + k);
  c.lineTo(x + w, y + h - k); c.quadraticCurveTo(x + w, y + h, x + w - k, y + h);
  c.lineTo(x + k, y + h); c.quadraticCurveTo(x, y + h, x, y + h - k);
  c.lineTo(x, y + k); c.quadraticCurveTo(x, y, x + k, y); c.closePath();
}
function grad(c, x0, y0, x1, y1, stops) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
  return g;
}
// Light pool tied to a visible source (low alpha; a pool of light, never a decorative glow).
function glow(c, x, y, rx, ry, rgb, a) {
  if (!(a > 0.001)) return;
  c.save(); c.translate(x, y); c.scale(1, Math.max(0.01, ry / rx));
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
  g.addColorStop(0.42, 'rgba(' + rgb + ',' + (a * 0.36) + ')');
  g.addColorStop(1, 'rgba(' + rgb + ',0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill(); c.restore();
}
function hazeBand(c, x, y, w, h, rgb, a) {
  c.fillStyle = grad(c, 0, y, 0, y + h, [[0, 'rgba(' + rgb + ',0)'], [0.5, 'rgba(' + rgb + ',' + a + ')'], [1, 'rgba(' + rgb + ',0)']]);
  c.fillRect(x, y, w, h);
}
function vig(c, a, cx, cy) {
  const x = cx == null ? 800 : cx, y = cy == null ? 500 : cy;
  const g = c.createRadialGradient(x, y, 240, x, y, 1060);
  g.addColorStop(0, 'rgba(4,6,8,0)'); g.addColorStop(0.62, 'rgba(4,6,8,' + (a * 0.26) + ')'); g.addColorStop(1, 'rgba(4,6,8,' + a + ')');
  c.fillStyle = g; c.fillRect(0, 0, DW, DH);
}

// ── static layer cache (one 1600 x 1000 canvas per scene) ─────────────
const LAYERS = new Map();
function getLayer(key, paint) {
  let cv = LAYERS.get(key);
  if (cv) return cv;
  if (typeof document === 'undefined') return null;
  cv = document.createElement('canvas'); cv.width = DW; cv.height = DH;
  const c = cv.getContext('2d');
  if (!c) return null;
  c.save();
  paint(c);
  c.restore();
  LAYERS.set(key, cv);
  return cv;
}

// Cover-fit the design frame around a focus point, with a slow push-in over the hold.
function openView(ctx, W, H, p, fx, fy, baseZoom) {
  const zoom = (baseZoom || 1.04) + 0.05 * clamp(p || 0, 0, 1);
  const s = Math.max(W / DW, H / DH) * zoom;
  const vw = W / s, vh = H / s;
  const x0 = clamp(fx * DW - vw / 2, 0, Math.max(0, DW - vw));
  const y0 = clamp(fy * DH - vh / 2, 0, Math.max(0, DH - vh));
  ctx.save();
  ctx.translate(-x0 * s, -y0 * s);
  ctx.scale(s, s);
  return s;
}

function sceneDraw(ctx, W, H, t, p, key, paint, dyn, fx, fy, baseZoom) {
  if (!ctx || !(W > 1) || !(H > 1)) return;
  const tt = (typeof t === 'number' && isFinite(t)) ? t : 0;
  const pp = clamp((typeof p === 'number' && isFinite(p)) ? p : 0, 0, 1);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  openView(ctx, W, H, pp, fx, fy, baseZoom);
  const layer = getLayer(key, paint);
  if (layer) ctx.drawImage(layer, 0, 0, DW, DH);
  if (dyn) dyn(ctx, tt, pp);
  ctx.restore();
}

const rr = (r, a, b) => a + r() * (b - a);

// ── 1. SEALANE // container port at dawn (key light: the dawn horizon) ───────────────
function paintHarbour(c) {
  // sky
  c.fillStyle = grad(c, 0, 0, 0, 560, [[0, '#080e13'], [0.34, '#122029'], [0.6, '#243239'], [0.8, '#6a472c'], [0.92, '#c98a3a'], [1, '#e2aa54']]);
  c.fillRect(0, 0, DW, 566);
  glow(c, 880, 524, 460, 130, '228,176,88', 0.5);
  el(c, 880, 530, 150, 9, 'rgba(244,200,116,0.8)');
  // long clouds near the horizon
  const r = rng('bh-clouds');
  for (let i = 0; i < 7; i++) {
    const cx = rr(r, 60, 1540), cy = rr(r, 330, 490), w = rr(r, 140, 340), h = rr(r, 8, 18);
    el(c, cx, cy, w, h, 'rgba(12,20,26,' + rr(r, 0.5, 0.8).toFixed(2) + ')');
    if (r() > 0.35) q(c, cx - w * 0.6, cy + h * 0.8, w * 1.2, 2.2, 'rgba(215,154,54,0.28)');
  }
  // far breakwater + low skyline
  q(c, 0, 540, 1600, 26, '#0e181d');
  const r2 = rng('bh-sky');
  for (let x = 40; x < 1560; x += 46) { const h = rr(r2, 8, 30); q(c, x, 541 - h, rr(r2, 22, 42), h, '#0f191e'); if (r2() > 0.7) q(c, x + 8, 548 - h, 3, 3, 'rgba(215,154,54,0.5)'); }
  // distant cranes (low contrast)
  for (const [x, s] of [[240, 0.6], [1310, 0.5], [1480, 0.42]]) {
    ln(c, x, 540, x, 494 - 90 * s, '#0d171c', 4 * s + 1);
    ln(c, x, 506 - 90 * s, x + 150 * s, 492 - 104 * s, '#0d171c', 4 * s + 1);
    ln(c, x, 530 - 90 * s, x + 60 * s, 504 - 96 * s, '#0d171c', 3 * s + 1);
  }
  // lighthouse on the far breakwater
  q(c, 1226, 512, 9, 30, '#0d171c'); q(c, 1224, 508, 13, 6, '#0c1519'); q(c, 1228, 518, 5, 5, 'rgba(230,200,140,0.75)');

  // water
  c.fillStyle = grad(c, 0, 546, 0, 860, [[0, '#22323a'], [0.3, '#16262d'], [1, '#0a161b']]);
  c.fillRect(0, 546, DW, 314);
  for (let i = 0; i < 26; i++) {
    const y = 556 + i * 11 + rr(r2, -3, 3), x = rr(r2, -100, 1600), w = rr(r2, 120, 460);
    q(c, x, y, w, rr(r2, 1.4, 2.6), 'rgba(6,12,16,' + rr(r2, 0.18, 0.42).toFixed(2) + ')');
  }
  // sun reflection column
  for (let i = 0; i < 34; i++) {
    const yy = 552 + i * 5.6 + rr(r2, -1.5, 1.5), spread = 20 + i * 3.4;
    const ww = rr(r2, 14, 64) * (0.5 + i * 0.03);
    const xx = 880 + rr(r2, -spread, spread) - ww / 2;
    q(c, xx, yy, ww, rr(r2, 2, 3.6), 'rgba(' + (i % 3 ? '215,154,54' : '236,182,92') + ',' + rr(r2, 0.16, 0.52).toFixed(2) + ')');
  }
  for (let i = 0; i < 16; i++) q(c, rr(r2, 0, 1600), rr(r2, 560, 830), rr(r2, 18, 60), 2, 'rgba(140,166,178,' + rr(r2, 0.10, 0.24).toFixed(2) + ')');

  // freighter at anchor (mid, centre)
  pl(c, [[516, 648], [556, 632], [1176, 632], [1192, 648], [1184, 692], [540, 692], [520, 670]], '#0f171c');
  q(c, 540, 678, 644, 14, '#43201b');
  q(c, 600, 630, 560, 3, 'rgba(215,154,54,0.3)');
  const cols = ['#3a2a22', '#1f2c33', '#3b3323', '#222c30', '#3f2a24', '#243036'];
  const cr = rng('bh-deck');
  const stacks = [[604, 1], [634, 2], [664, 1], [694, 3], [724, 2], [754, 1], [784, 2], [814, 1], [844, 2], [874, 1]];
  for (const [x, n] of stacks) {
    for (let k = 0; k < n; k++) {
      q(c, x, 606 - k * 24, 28, 24, cols[Math.floor(cr() * cols.length)]);
      q(c, x, 606 - k * 24, 28, 2, 'rgba(190,200,196,0.10)');
    }
  }
  // superstructure + lit bridge windows
  q(c, 916, 512, 68, 36, '#162027'); q(c, 900, 548, 100, 84, '#1a242a');
  q(c, 892, 540, 116, 12, '#0c1317');
  q(c, 908, 560, 11, 12, '#d79a36'); q(c, 924, 560, 11, 12, '#0a1114'); q(c, 940, 560, 11, 12, '#d79a36'); q(c, 956, 560, 11, 12, '#0a1114'); q(c, 972, 560, 11, 12, '#d79a36');
  q(c, 926, 522, 10, 12, '#d79a36'); q(c, 948, 522, 10, 12, '#0a1114');
  q(c, 936, 470, 26, 42, '#101a1f'); q(c, 936, 480, 26, 6, '#8f2a24');
  ln(c, 949, 470, 949, 420, '#0c1317', 3); ln(c, 936, 436, 962, 436, '#0c1317', 2.5);
  ln(c, 596, 630, 596, 548, '#0e161b', 4); ln(c, 584, 566, 608, 566, '#0e161b', 3);
  el(c, 596, 548, 4, 4, 'rgba(215,154,54,0.7)');

  // far right container rows behind the quay stacks
  const cr2 = rng('bh-farstacks');
  for (let row = 0; row < 3; row++) {
    for (let x = 1216; x < 1600; x += 44) {
      const n = Math.floor(rr(cr2, 1, 3.2));
      for (let k = 0; k < n; k++) { q(c, x, 664 - row * 14 - k * 20, 42, 20, cols[Math.floor(cr2() * cols.length)]); q(c, x, 664 - row * 14 - k * 20, 42, 2, 'rgba(190,200,196,0.08)'); }
    }
  }
  // right quay container stacks standing on the foreground quay
  for (let i = 0; i < 5; i++) {
    const x = 1204 + i * 78, n = [3, 2, 3, 2, 3][i];
    for (let k = 0; k < n; k++) {
      const col = cols[(i + k * 2) % cols.length];
      q(c, x, 846 - (k + 1) * 30, 72, 30, col);
      q(c, x, 846 - (k + 1) * 30, 72, 3, 'rgba(200,208,200,0.10)');
      for (let gx = x + 8; gx < x + 70; gx += 12) q(c, gx, 846 - (k + 1) * 30 + 5, 2, 22, 'rgba(5,8,10,0.28)');
    }
  }

  // left pier + warehouse
  q(c, 0, 692, 420, 308, '#0d1316');
  q(c, 0, 692, 420, 3, 'rgba(170,190,195,0.22)');
  q(c, 34, 612, 272, 80, '#101a1f');
  pl(c, [[30, 612], [78, 572], [126, 612]], '#0c1317');
  pl(c, [[112, 612], [158, 578], [204, 612]], '#0c1317');
  pl(c, [[190, 612], [234, 584], [278, 612]], '#0c1317');
  q(c, 150, 634, 66, 58, '#070c0f');
  q(c, 184, 624, 12, 5, '#d79a36'); glow(c, 190, 628, 44, 34, '215,154,54', 0.22);
  q(c, 334, 648, 40, 44, '#232c30'); q(c, 372, 660, 34, 32, '#1a2226'); q(c, 342, 628, 30, 20, '#2c2f2a');
  for (const bx of [64, 386]) { q(c, bx, 672, 11, 20, '#070b0e'); q(c, bx - 2, 668, 15, 5, '#070b0e'); }

  // foreground quay (calm dark band for the lockup text)
  c.fillStyle = grad(c, 0, 846, 0, 1000, [[0, '#0c1316'], [1, '#06090b']]);
  c.fillRect(0, 846, DW, 154);
  q(c, 0, 846, DW, 3, 'rgba(180,196,198,0.22)');
  for (const ty of [882, 898]) { q(c, 0, ty, 520, 3, 'rgba(120,136,140,0.28)'); q(c, 0, ty + 3, 520, 2, 'rgba(0,0,0,0.4)'); }
  for (let sx = 12; sx < 520; sx += 26) q(c, sx, 874, 8, 34, 'rgba(46,38,30,0.85)');
  for (const bx of [110, 470, 1160, 1470, 1560]) { q(c, bx, 820, 14, 30, '#070b0e'); q(c, bx - 3, 814, 20, 8, '#070b0e'); q(c, bx - 1, 815, 16, 2, 'rgba(190,200,196,0.2)'); }
  el(c, 560, 868, 26, 7, 'rgba(60,48,36,0.9)'); el(c, 560, 862, 18, 5, 'rgba(70,56,42,0.9)');
  q(c, 1010, 900, 64, 44, '#161d20'); q(c, 1010, 900, 64, 3, 'rgba(190,200,196,0.12)'); q(c, 1020, 912, 44, 4, '#0a0f11');
  q(c, 640, 930, 34, 4, 'rgba(160,172,170,0.35)'); q(c, 890, 948, 26, 4, 'rgba(160,172,170,0.28)');

  // main ship-to-shore gantry crane (focal silhouette against the dawn)
  const DK = '#0b1317';
  ln(c, 1002, 856, 1014, 380, DK, 9); ln(c, 1080, 856, 1066, 380, DK, 9);
  ln(c, 1016, 856, 1027, 380, '#080f13', 6); ln(c, 1066, 856, 1054, 380, '#080f13', 6);
  q(c, 990, 848, 30, 12, DK); q(c, 1068, 848, 30, 12, DK); q(c, 1004, 848, 28, 12, '#080f13'); q(c, 1052, 848, 28, 12, '#080f13');
  ln(c, 1008, 700, 1070, 700, DK, 5); ln(c, 1010, 560, 1069, 560, DK, 5); ln(c, 1006, 712, 1071, 548, DK, 3); ln(c, 1071, 712, 1006, 548, DK, 3);
  q(c, 992, 372, 96, 22, DK); q(c, 992, 372, 96, 3, 'rgba(200,180,140,0.28)');
  const bx0 = 1016, by0 = 358, bx1 = 664, by1 = 324;
  ln(c, bx0, by0, bx1, by1, DK, 5); ln(c, bx0, by0 + 20, bx1, by1 + 20, DK, 5);
  for (let i = 0; i <= 8; i++) {
    const k = i / 8, xa = lerp(bx0, bx1, k), ya = lerp(by0, by1, k);
    ln(c, xa, ya, xa, ya + 20, DK, 2.4);
    if (i < 8) { const k2 = (i + 1) / 8, xb = lerp(bx0, bx1, k2), yb = lerp(by0, by1, k2); ln(c, xa, ya + 20, xb, yb, DK, 1.8); }
  }
  q(c, 1000, 352, 44, 44, DK); q(c, 1044, 394, 26, 20, DK); q(c, 1048, 398, 12, 7, 'rgba(176,127,46,0.85)');
  ln(c, 1012, 372, 1044, 246, DK, 6); ln(c, 1066, 372, 1044, 246, DK, 6);
  ln(c, 1044, 246, 900, 342, 'rgba(170,186,190,0.34)', 1.8); ln(c, 1044, 246, 792, 328, 'rgba(170,186,190,0.34)', 1.8); ln(c, 1044, 246, 672, 322, 'rgba(170,186,190,0.34)', 1.8);
  q(c, 816, 358, 26, 13, DK);
  ln(c, 822, 371, 812, 534, DK, 2.2); ln(c, 838, 371, 848, 534, DK, 2.2);
  q(c, 802, 530, 58, 8, DK);
  q(c, 808, 540, 58, 26, '#3b3323'); q(c, 808, 540, 58, 3, 'rgba(210,200,170,0.2)');
  for (let gx = 816; gx < 864; gx += 10) q(c, gx, 545, 2, 18, 'rgba(5,8,10,0.3)');
  ln(c, 812, 538, 808, 540, DK, 2); ln(c, 850, 538, 868, 540, DK, 2);
  q(c, 1040, 242, 8, 8, '#070b0e'); q(c, 660, 320, 8, 8, '#070b0e');

  // second, farther crane on the left quay
  ln(c, 398, 690, 408, 486, DK, 6); ln(c, 468, 690, 458, 486, DK, 6);
  q(c, 392, 480, 84, 14, DK); ln(c, 470, 486, 596, 462, DK, 4); ln(c, 470, 500, 596, 474, DK, 4);
  for (let i = 0; i < 6; i++) { const k = i / 6, xa = lerp(470, 596, k), ya = lerp(486, 462, k); ln(c, xa, ya, xa, ya + 14, DK, 2); }
  ln(c, 430, 480, 420, 402, DK, 4); ln(c, 420, 402, 596, 468, 'rgba(170,186,190,0.28)', 1.5);
  q(c, 408, 396, 7, 7, '#070b0e');

  q(c, 0, 984, DW, 16, '#04070a');
  vig(c, 0.42, 860, 520);
}

function drawHarbourDyn(c, t, p) {
  const fx = Math.sin(t * 0.16) * 60;
  hazeBand(c, -80 + fx, 600, 1760, 84, '196,204,196', 0.10);
  hazeBand(c, -80 - fx * 0.6, 706, 1760, 70, '196,204,196', 0.07);
  // water glints under the dawn
  for (let i = 0; i < 16; i++) {
    const a = 0.10 + 0.22 * (0.5 + 0.5 * Math.sin(t * 1.3 + i * 1.7));
    const y = 556 + i * 9.6, x = 880 + Math.sin(i * 2.3) * (28 + i * 3);
    q(c, x - 18 - (i % 4) * 6, y, 30 + (i % 5) * 8, 2.2, 'rgba(238,196,110,' + a.toFixed(3) + ')');
  }
  // tug with wake, crossing the lower water left to right
  const tx = 686 + (t % 40) * 12;
  const ty = 780 + Math.sin(t * 1.5) * 2;
  c.save(); c.translate(tx, ty); c.rotate(Math.sin(t * 1.2) * 0.016);
  for (let i = 0; i < 4; i++) ln(c, -14 - i * 12, 4 + i * 1.4, -70 - i * 18, 8 + i * 3.2, 'rgba(190,204,200,' + (0.22 - i * 0.045) + ')', 2.2, 'round');
  pl(c, [[-46, -10], [40, -10], [52, 0], [36, 9], [-40, 9], [-50, 0]], '#0a1014');
  q(c, -46, -12, 86, 3, '#33454c');
  q(c, -10, -27, 28, 17, '#101a1f'); q(c, -5, -23, 9, 8, 'rgba(224,170,90,0.9)'); q(c, 8, -23, 6, 8, '#0a1114');
  ln(c, 14, -27, 14, -40, '#0c1317', 2.2); el(c, 14, -41, 2.6, 2.6, '#e6b258');
  c.restore();
  // crane beacons
  const b1 = 0.35 + 0.65 * Math.max(0, Math.sin(t * 2.1));
  const b2 = 0.3 + 0.7 * Math.max(0, Math.sin(t * 2.1 + 2.0));
  el(c, 1044, 246, 4, 4, 'rgba(232,120,84,' + (0.45 + 0.55 * b1).toFixed(3) + ')'); glow(c, 1044, 246, 26, 26, '220,96,66', 0.4 * b1);
  el(c, 664, 324, 3.4, 3.4, 'rgba(232,176,96,' + (0.4 + 0.6 * b2).toFixed(3) + ')'); glow(c, 664, 324, 20, 20, '215,154,54', 0.34 * b2);
  el(c, 949, 420, 2.8, 2.8, 'rgba(232,176,96,0.75)');
  // gulls
  for (let i = 0; i < 3; i++) {
    const gx = 940 + t * 16 + i * 34, gy = 292 - i * 16 + Math.sin(t * 2.0 + i * 1.3) * 5;
    const fl = 0.5 + 0.5 * Math.sin(t * 5.2 + i * 2.0);
    pathLn(c, [[gx - 8, gy - 2 - fl * 3], [gx, gy], [gx + 8, gy - 2 - fl * 3]], 'rgba(10,16,20,0.8)', 2);
  }
}

// ── 2. SHELTER // underground platform (key light: emergency wall lamp; cold stair shaft) ──
function paintSubway(c) {
  const m = rng('bs-tiles');
  c.fillStyle = grad(c, 0, 0, 0, 705, [[0, '#0c1418'], [0.6, '#111a1f'], [1, '#0b1216']]);
  c.fillRect(0, 0, DW, 705);
  // tiled wall + dado
  q(c, 0, 150, DW, 450, '#131c21');
  c.strokeStyle = 'rgba(5,9,11,0.55)'; c.lineWidth = 1.6;
  for (let x = 14; x < DW; x += 56) { c.beginPath(); c.moveTo(x, 150); c.lineTo(x, 600); c.stroke(); }
  c.strokeStyle = 'rgba(5,9,11,0.4)';
  for (let y = 178; y < 600; y += 28) { c.beginPath(); c.moveTo(0, y); c.lineTo(DW, y); c.stroke(); }
  q(c, 0, 470, DW, 130, 'rgba(8,13,16,0.62)');
  q(c, 0, 140, DW, 10, '#070c0f');
  for (let i = 0; i < 16; i++) q(c, rr(m, 0, 1600), 150 + rr(m, 0, 60), rr(m, 6, 22), rr(m, 60, 220), 'rgba(4,8,10,' + rr(m, 0.08, 0.2).toFixed(2) + ')');
  // blank notice board far right
  q(c, 1246, 250, 96, 120, '#0a1114'); q(c, 1252, 256, 84, 108, '#162126'); q(c, 1252, 256, 84, 10, '#1e2c33');
  // ceiling, rivets, conduits, dead fixtures
  q(c, 0, 0, DW, 150, '#070c0f');
  q(c, 0, 112, DW, 38, '#0a1114'); q(c, 0, 150, DW, 3, 'rgba(170,190,195,0.16)');
  for (let x = 30; x < DW; x += 64) { el(c, x, 131, 3, 3, 'rgba(4,7,9,0.9)'); el(c, x, 122, 2.2, 2.2, 'rgba(70,86,92,0.5)'); }
  ln(c, 0, 64, DW, 64, '#0d161a', 5); ln(c, 0, 79, DW, 79, '#0b1317', 4);
  for (const bx of [120, 520, 940, 1360]) q(c, bx, 56, 8, 30, '#0d1519');
  for (const fx0 of [470, 1280]) { q(c, fx0, 96, 130, 10, '#0c1317'); q(c, fx0 + 6, 106, 118, 4, 'rgba(120,140,146,0.18)'); }

  // stair shaft (far left): cold street light falls down the steps
  pl(c, [[190, 140], [350, 140], [392, 660], [148, 660]], '#22323a');
  for (let i = 0; i < 9; i++) {
    const t0 = i / 9, t1 = (i + 1) / 9;
    const y0 = 150 + Math.pow(t0, 1.3) * 510, y1 = 150 + Math.pow(t1, 1.3) * 510;
    const l0 = lerp(192, 152, t0), r0 = lerp(348, 388, t0), l1 = lerp(192, 152, t1), r1 = lerp(348, 388, t1);
    const k = 1 - i / 9;
    pl(c, [[l0, y0], [r0, y0], [r1, y1], [l1, y1]], 'rgb(' + Math.round(40 + 100 * k) + ',' + Math.round(58 + 112 * k) + ',' + Math.round(66 + 114 * k) + ')');
    q(c, l0, y0 - 3, r0 - l0, 3, 'rgba(210,228,232,' + (0.10 + 0.22 * k).toFixed(2) + ')');
  }
  q(c, 196, 140, 148, 16, '#b7c9cf'); glow(c, 270, 150, 150, 70, '170,196,205', 0.35);
  q(c, 140, 118, 260, 24, '#06090b');
  q(c, 130, 140, 20, 566, '#070b0e'); q(c, 390, 140, 20, 566, '#070b0e');
  ln(c, 198, 182, 162, 646, '#05080a', 6); ln(c, 342, 182, 378, 646, '#05080a', 6);
  ln(c, 198, 180, 162, 644, 'rgba(170,196,205,0.3)', 1.5); ln(c, 342, 180, 378, 644, 'rgba(170,196,205,0.3)', 1.5);
  for (const [px, py] of [[190, 196], [184, 320], [176, 456], [166, 600]]) { ln(c, px, py, px + 8, py + 26, '#05080a', 4); ln(c, 350 - (px - 190), py, 342 - (px - 190), py + 26, '#05080a', 4); }
  q(c, 132, 656, 276, 49, '#0f171b');
  pl(c, [[152, 705], [388, 705], [440, 860], [104, 860]], 'rgba(150,176,190,0.08)');

  // tunnel mouth + track bed (left of the train)
  q(c, 400, 150, 472, 555, '#05080c');
  pl(c, [[400, 705], [470, 660], [800, 660], [870, 705]], '#070b0e');
  ln(c, 470, 704, 640, 662, '#1c262b', 4); ln(c, 800, 704, 656, 662, '#1c262b', 4);
  q(c, 802, 440, 9, 220, '#0b1114'); q(c, 790, 430, 32, 26, '#0c1418'); q(c, 792, 434, 28, 3, 'rgba(170,190,195,0.25)');

  // emergency lamp fixture + baked cone and floor pool
  q(c, 812, 196, 28, 18, '#162026'); q(c, 806, 192, 40, 5, '#0a1014');
  q(c, 824, 150, 4, 44, '#0a1114');
  q(c, 820, 212, 12, 5, '#f0d79a');
  pl(c, [[820, 216], [714, 806], [940, 806]], grad(c, 0, 216, 0, 806, [[0, 'rgba(224,190,124,0.20)'], [0.55, 'rgba(224,190,124,0.075)'], [1, 'rgba(224,190,124,0.02)']]));
  el(c, 828, 812, 176, 30, 'rgba(224,190,124,0.09)');

  // ── stopped train on the right ──
  q(c, 896, 250, 704, 18, '#0b1216');
  for (const vx of [1052, 1196, 1444]) q(c, vx, 242, 34, 9, '#0d1519');
  c.fillStyle = grad(c, 0, 262, 0, 740, [[0, '#2b3940'], [0.32, '#1f2c33'], [0.78, '#141e24'], [1, '#0d151a']]);
  c.beginPath(); c.moveTo(902, 262); c.quadraticCurveTo(872, 270, 870, 330); c.lineTo(868, 640); c.quadraticCurveTo(872, 702, 902, 740);
  c.lineTo(1600, 740); c.lineTo(1600, 262); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(902, 262); c.quadraticCurveTo(872, 270, 870, 330); c.lineTo(868, 640); c.quadraticCurveTo(872, 702, 902, 740); c.lineTo(910, 740); c.lineTo(904, 262); c.closePath();
  c.fillStyle = '#121c21'; c.fill();
  c.fillStyle = '#081014'; c.beginPath(); c.moveTo(875, 336); c.lineTo(898, 326); c.lineTo(898, 420); c.lineTo(874, 430); c.closePath(); c.fill();
  pl(c, [[878, 338], [888, 333], [880, 424], [875, 428]], 'rgba(150,180,190,0.10)');
  q(c, 878, 300, 22, 11, '#0a1114');
  q(c, 874, 600, 12, 20, '#0b1014'); q(c, 874, 600, 12, 3, 'rgba(190,200,196,0.18)');
  q(c, 870, 700, 28, 12, '#070c0f');
  q(c, 898, 251, 702, 3, 'rgba(190,206,208,0.16)');
  for (const sx of [926, 1028, 1112, 1318, 1408, 1502, 1592]) q(c, sx, 268, 2, 437, 'rgba(4,8,10,0.5)');
  q(c, 1030, 450, 566, 7, 'rgba(150,112,44,0.62)'); q(c, 912, 450, 14, 7, 'rgba(150,112,44,0.45)');
  for (const wx of [1032, 1124, 1216, 1420, 1512]) {
    q(c, wx - 3, 319, 78, 108, '#0c1418'); q(c, wx, 322, 72, 102, '#081115');
    pl(c, [[wx + 6, 322], [wx + 20, 322], [wx + 2, 424], [wx + 6, 424]], 'rgba(140,170,182,0.09)');
  }
  for (const [dx, dxx] of [[934, 1008], [1322, 1396]]) {
    c.fillStyle = grad(c, 0, 300, 0, 705, [[0, '#42341f'], [0.4, '#261f17'], [1, '#0e0d0b']]); c.fillRect(dx, 300, dxx - dx, 405);
    q(c, dx + 6, 306, dxx - dx - 12, 5, 'rgba(224,190,124,0.4)');
    q(c, dx + 18, 330, dxx - dx - 36, 250, 'rgba(0,0,0,0.22)');
    ln(c, dx + 16, 330, dx + 16, 680, 'rgba(200,190,170,0.28)', 2.4);
    q(c, dx, 690, dxx - dx, 15, '#171613');
    q(c, dx - 16, 298, 16, 407, '#26343b'); q(c, dxx, 298, 16, 407, '#26343b');
    q(c, dx - 16, 298, 16, 4, 'rgba(190,206,208,0.2)'); q(c, dxx, 298, 16, 4, 'rgba(190,206,208,0.2)');
    q(c, dx - 10, 330, 4, 90, '#0a1216'); q(c, dxx + 6, 330, 4, 90, '#0a1216');
  }
  pl(c, [[934, 706], [1008, 706], [1052, 800], [886, 800]], 'rgba(200,160,100,0.09)');

  // ── platform floor ──
  c.fillStyle = grad(c, 0, 705, 0, 1000, [[0, '#192327'], [0.5, '#0f171b'], [1, '#080d10']]);
  c.fillRect(0, 705, DW, 295);
  q(c, 0, 704, DW, 5, '#3f4d53');
  q(c, 0, 712, DW, 12, '#8a6f34');
  const mr = rng('bs-scuff');
  for (let i = 0; i < 46; i++) q(c, rr(mr, 0, 1600), 712 + rr(mr, 0, 12), rr(mr, 6, 36), rr(mr, 1.5, 4), 'rgba(11,15,17,' + rr(mr, 0.3, 0.7).toFixed(2) + ')');
  for (const y of [772, 842, 924]) q(c, 0, y, DW, 2, 'rgba(4,8,10,0.35)');
  for (const xb of [-300, 50, 380, 800, 1220, 1550, 1900]) ln(c, 800 + (xb - 800) * 0.42, 724, xb, 1000, 'rgba(4,8,10,0.28)', 2);
  el(c, 842, 878, 62, 12, '#070c0f'); el(c, 836, 876, 40, 5, 'rgba(120,150,160,0.08)');

  // ── pillars ──
  for (const px of [700, 1120, 1420]) {
    q(c, px - 38, 150, 12, 574, '#0a1014');
    c.fillStyle = grad(c, 0, 150, 0, 724, [[0, '#1a2429'], [0.65, '#141d22'], [1, '#0f161a']]); c.fillRect(px - 26, 150, 52, 574);
    q(c, px + 26, 150, 8, 574, '#0c1317');
    for (let y = 392; y < 724; y += 26) q(c, px - 26, y, 52, 1.6, 'rgba(4,8,10,0.4)');
    q(c, px - 26, 372, 52, 12, '#33444b');
    q(c, px - 30, 708, 60, 16, '#070c0f');
    q(c, px - 26, 150, 52, 3, 'rgba(190,206,208,0.14)');
  }
  q(c, 726, 248, 3, 300, 'rgba(224,190,124,0.28)');
  q(c, 674, 248, 2, 300, 'rgba(224,190,124,0.10)');

  // bench against the wall (under the lamp)
  for (const bx of [778, 872]) q(c, bx - 3, 650, 6, 72, '#0a0f12');
  q(c, 764, 568, 5, 84, '#0a0f12'); q(c, 882, 568, 5, 84, '#0a0f12');
  for (const sy of [572, 598]) { q(c, 766, sy, 118, 9, '#32281f'); q(c, 766, sy, 118, 2, 'rgba(224,190,124,0.28)'); }
  q(c, 762, 644, 126, 11, '#3a2e24'); q(c, 762, 644, 126, 2.5, 'rgba(224,190,124,0.34)'); q(c, 762, 655, 126, 4, '#0a0f12');

  // seated figure on the bench (elbows on knees; counted limbs, no face)
  const SB = '#090d10';
  pathLn(c, [[808, 650], [788, 664], [781, 718]], SB, 13, false); el(c, 779, 721, 12, 5, SB);
  pathLn(c, [[828, 652], [840, 668], [848, 720]], SB, 13, false); el(c, 851, 723, 12, 5, SB);
  pl(c, [[806, 586], [840, 586], [836, 648], [808, 648]], SB);
  pathLn(c, [[809, 592], [798, 630], [806, 650]], SB, 10, false); pathLn(c, [[837, 592], [847, 630], [841, 650]], SB, 10, false);
  el(c, 823, 567, 12, 13, SB); el(c, 829, 573, 7, 8, SB);
  pathLn(c, [[833, 560], [838, 569], [837, 578]], 'rgba(224,190,124,0.32)', 2, false);
  pathLn(c, [[838, 588], [840, 612], [837, 640]], 'rgba(224,190,124,0.22)', 2, false);

  // seated figure on the floor against the pillar (knees up; counted limbs)
  pathLn(c, [[728, 701], [711, 662], [704, 716]], SB, 12, false); el(c, 701, 719, 11, 5, SB);
  pathLn(c, [[741, 701], [730, 670], [724, 720]], '#070b0e', 12, false); el(c, 722, 722, 11, 5, '#070b0e');
  pl(c, [[724, 652], [748, 650], [748, 702], [722, 702]], SB);
  pathLn(c, [[726, 660], [715, 676], [712, 668]], SB, 9, false); pathLn(c, [[746, 660], [744, 690], [735, 694]], SB, 9, false);
  el(c, 737, 635, 11, 12, SB); el(c, 744, 641, 6, 7, SB);
  pathLn(c, [[745, 628], [750, 636], [749, 646]], 'rgba(224,190,124,0.28)', 2, false);

  // bystander at the foot of the stairs with a bag
  {
    const x = 330, fy = 704, h = 162;
    const col = '#090d10', hipY = fy - h * 0.47, shY = fy - h * 0.8;
    pathLn(c, [[x - 4, hipY], [x - 11, fy - 35], [x - 15, fy - 3]], col, 11, false); el(c, x - 19, fy - 2, 11, 4, col);
    pathLn(c, [[x + 4, hipY], [x + 8, fy - 36], [x + 10, fy - 3]], col, 11, false); el(c, x + 14, fy - 2, 11, 4, col);
    pl(c, [[x - 16, shY], [x + 16, shY], [x + 13, hipY + 4], [x - 13, hipY + 4]], col);
    pathLn(c, [[x - 15, shY + 6], [x - 21, hipY - 4], [x - 18, hipY + 10]], col, 9, false);
    pathLn(c, [[x + 15, shY + 6], [x + 21, hipY - 6], [x + 20, hipY + 14]], col, 9, false);
    rrect(c, x + 16, hipY + 12, 24, 26, 4); c.fillStyle = '#151d20'; c.fill();
    ln(c, x + 20, hipY + 12, x + 24, hipY + 2, '#151d20', 4);
    ln(c, x, shY, x, shY - 8, col, 9); el(c, x + 1, shY - 20, 10, 11, col); el(c, x - 5, shY - 26, 6, 5, col);
    pathLn(c, [[x + 9, shY - 26], [x + 12, shY - 19], [x + 11, shY - 12]], 'rgba(170,196,205,0.30)', 2, false);
  }

  // scattered paper on the foreground
  for (const [px, py, w, rot] of [[606, 928, 26, -0.2], [652, 944, 20, 0.3], [1214, 902, 24, 0.15], [1330, 946, 22, -0.25]]) {
    c.save(); c.translate(px, py); c.rotate(rot); q(c, -w / 2, -w * 0.32, w, w * 0.64, 'rgba(190,196,188,0.30)'); c.restore();
  }
  vig(c, 0.5, 820, 470);
}

function drawSubwayDyn(c, t, p) {
  // emergency lamp flicker (subtle, slow, with a rare dip)
  const dip = Math.sin(t * 1.7 + 0.4) > 0.965 ? 0.55 : 1;
  const fl = (0.88 + 0.08 * Math.sin(t * 9.1) + 0.04 * Math.sin(t * 17.3)) * dip;
  glow(c, 826, 232, 70, 60, '224,190,124', 0.34 * fl);
  pl(c, [[820, 216], [714, 806], [940, 806]], grad(c, 0, 216, 0, 806, [[0, 'rgba(224,190,124,' + (0.09 * fl).toFixed(3) + ')'], [1, 'rgba(224,190,124,0.01)']]));
  // dust motes drifting inside the cone
  for (let i = 0; i < 14; i++) {
    const base = rng(i * 97 + 5)();
    const yy = 300 + ((i * 47 + 90) % 360) - ((t * 7 + i * 13) % 60);
    const xx = 824 + Math.sin(i * 2.1 + t * 0.5) * (34 + (i % 5) * 12) * (yy / 500);
    const a = 0.10 + 0.22 * Math.max(0, Math.sin(t * 0.9 + i * 1.9)) * fl;
    const sz = base > 0.6 ? 3 : 2;
    q(c, xx, yy, sz, sz, 'rgba(232,206,150,' + a.toFixed(3) + ')');
  }
  // doorway interior warmth drifting
  glow(c, 971, 560, 86, 170, '200,160,100', 0.07 + 0.025 * Math.sin(t * 1.3));
  // tunnel signal lamp
  const sig = Math.sin(t * 1.9) > 0.1;
  glow(c, 806, 446, 34, 34, '200,64,48', sig ? 0.40 : 0.10);
  el(c, 806, 446, 5, 5, sig ? '#e2664c' : '#6e241c');
  // slow steam near the stairs
  hazeBand(c, 130 + Math.sin(t * 0.22) * 30, 640, 360, 90, '160,184,192', 0.055);
  // drip + ripple in the puddle
  const ph = fract(t / 2.7);
  const rad = 6 + ph * 26;
  c.strokeStyle = 'rgba(160,186,196,' + (0.28 * (1 - ph)).toFixed(3) + ')'; c.lineWidth = 1.6;
  c.beginPath(); c.ellipse(838, 878, rad, rad * 0.2, 0, 0, TAU); c.stroke();
  if (ph < 0.16) q(c, 838, 838 + ph * 200, 2, 2, 'rgba(190,210,216,0.45)');
}

// ── 3. UNREST // night plaza (key light: burning trash can; police van strobe as cold accent) ──
// Counted parts only: head, torso, two arms, two legs, two feet. No faces.
function rioter(c, x, fy, h, pose, flip, col) {
  const hr = h * 0.072, headY = fy - h + hr, shY = fy - h + h * 0.19, hipY = fy - h * 0.46;
  const hw = h * 0.125;
  c.save();
  c.translate(x, 0);
  if (flip) c.scale(-1, 1);
  c.fillStyle = col; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round';
  const legW = h * 0.066, st = h * 0.078;
  c.lineWidth = legW;
  c.beginPath(); c.moveTo(-h * 0.04, hipY); c.lineTo(-st, fy - legW * 0.45); c.stroke();
  c.beginPath(); c.moveTo(h * 0.04, hipY); c.lineTo(st + h * 0.014, fy - legW * 0.45); c.stroke();
  el(c, -st - h * 0.03, fy - legW * 0.3, h * 0.058, legW * 0.42, col);
  el(c, st + h * 0.045, fy - legW * 0.3, h * 0.058, legW * 0.42, col);
  pl(c, [[-hw, shY], [hw, shY], [hw * 0.86, hipY + h * 0.03], [-hw * 0.86, hipY + h * 0.03]], col);
  c.lineWidth = h * 0.052; c.beginPath(); c.moveTo(0, shY - h * 0.01); c.lineTo(0, headY + hr * 0.55); c.stroke();
  el(c, 0, headY, hr * 0.9, hr, col);
  const sx = hw * 0.95, sy = shY + h * 0.035, aw = h * 0.054;
  const arm = (side, pts) => { c.lineWidth = aw; c.beginPath(); c.moveTo(side * sx, sy); for (let i = 0; i < pts.length; i++) c.lineTo(side * pts[i][0], pts[i][1]); c.stroke(); };
  if (pose === 'up') { arm(-1, [[h * 0.21, shY - h * 0.1], [h * 0.18, shY - h * 0.31]]); arm(1, [[h * 0.21, shY - h * 0.1], [h * 0.18, shY - h * 0.31]]); }
  else if (pose === 'fist') { arm(-1, [[h * 0.17, shY + h * 0.15], [h * 0.14, shY + h * 0.28]]); arm(1, [[h * 0.22, shY - h * 0.09], [h * 0.18, shY - h * 0.33]]); }
  else if (pose === 'phone') { arm(-1, [[h * 0.17, shY + h * 0.15], [h * 0.14, shY + h * 0.28]]); arm(1, [[h * 0.21, shY - h * 0.12], [h * 0.155, shY - h * 0.35]]); }
  else if (pose === 'point') { arm(-1, [[h * 0.17, shY + h * 0.15], [h * 0.14, shY + h * 0.28]]); arm(1, [[h * 0.3, shY + h * 0.02], [h * 0.45, shY - h * 0.05]]); }
  else if (pose === 'hold') { arm(1, [[h * 0.23, shY - h * 0.05], [h * 0.2, shY - h * 0.31]]); arm(-1, [[h * 0.17, shY + h * 0.15], [h * 0.14, shY + h * 0.28]]); }
  else { arm(-1, [[h * 0.17, shY + h * 0.15], [h * 0.14, shY + h * 0.28]]); arm(1, [[h * 0.18, shY + h * 0.15], [h * 0.16, shY + h * 0.28]]); }
  c.restore();
}

const RIOT_CROWD = [
  // back row (small, near the steps)
  { x: 300, fy: 650, h: 86, pose: 'hold', flip: true }, { x: 372, fy: 650, h: 92, pose: 'up' },
  { x: 452, fy: 650, h: 84, pose: 'fist' }, { x: 566, fy: 650, h: 90, pose: 'up' },
  { x: 742, fy: 650, h: 86, pose: 'phone' }, { x: 806, fy: 650, h: 90, pose: 'up' },
  { x: 1092, fy: 650, h: 88, pose: 'up' }, { x: 1168, fy: 650, h: 84, pose: 'fist' },
  { x: 1272, fy: 650, h: 90, pose: 'hold', flip: true }, { x: 1352, fy: 650, h: 84, pose: 'fist' },
  // mid row
  { x: 425, fy: 698, h: 132, pose: 'up' }, { x: 508, fy: 698, h: 148, pose: 'fist' },
  { x: 612, fy: 698, h: 152, pose: 'point' }, { x: 722, fy: 698, h: 144, pose: 'phone' },
  { x: 872, fy: 698, h: 140, pose: 'up' }, { x: 946, fy: 698, h: 156, pose: 'fist' },
  { x: 1016, fy: 698, h: 142, pose: 'up' }, { x: 1132, fy: 698, h: 150, pose: 'point' },
  { x: 1296, fy: 698, h: 146, pose: 'up' }, { x: 1388, fy: 698, h: 138, pose: 'phone' },
  // front row
  { x: 388, fy: 760, h: 176, pose: 'up' }, { x: 548, fy: 760, h: 182, pose: 'fist' },
  { x: 726, fy: 760, h: 178, pose: 'hold' },
  { x: 950, fy: 764, h: 188, pose: 'up' }, { x: 1062, fy: 760, h: 176, pose: 'down' },
  { x: 1332, fy: 760, h: 184, pose: 'fist' }
];

function paintRiot(c) {
  // night sky
  c.fillStyle = grad(c, 0, 0, 0, 640, [[0, '#080d11'], [0.5, '#101920'], [0.85, '#1a2228'], [1, '#282420']]);
  c.fillRect(0, 0, DW, 650);
  const r = rng('br-sky');
  for (let i = 0; i < 6; i++) { const cx = rr(r, 60, 1540), cy = rr(r, 70, 280), w = rr(r, 160, 380); el(c, cx, cy, w, rr(r, 10, 22), 'rgba(8,13,17,' + rr(r, 0.4, 0.7).toFixed(2) + ')'); }
  glow(c, 800, 600, 620, 190, '160,110,60', 0.16);
  // distant blocks behind the civic building
  for (const [x, w, h] of [[40, 120, 110], [180, 90, 60], [1330, 100, 80], [1450, 140, 120]]) q(c, x, 620 - h - 90, w, h + 90, '#0c1418');

  // civic building (wide, columned, every window dark)
  q(c, 116, 436, 586, 12, '#0b1216'); q(c, 898, 436, 586, 12, '#0b1216');
  q(c, 120, 446, 580, 176, '#111a1f'); q(c, 900, 446, 580, 176, '#111a1f');
  q(c, 120, 446, 580, 2.5, 'rgba(190,150,90,0.16)'); q(c, 900, 446, 580, 2.5, 'rgba(190,150,90,0.16)');
  for (let x = 150; x < 676; x += 46) { q(c, x, 468, 26, 68, '#0a1014'); q(c, x, 546, 26, 58, '#0a1014'); }
  for (let x = 930; x < 1460; x += 46) { q(c, x, 468, 26, 68, '#0a1014'); q(c, x, 546, 26, 58, '#0a1014'); }
  q(c, 700, 426, 200, 196, '#131c21');
  pl(c, [[684, 438], [800, 396], [916, 438]], '#0f181c');
  q(c, 684, 438, 232, 8, '#0c1418');
  q(c, 704, 452, 192, 162, '#0a1014');
  for (const cx0 of [716, 748, 780, 812, 844, 876]) { q(c, cx0, 456, 16, 158, '#1c272c'); q(c, cx0 + 16, 456, 6, 158, '#0c1418'); q(c, cx0 + 88, 456, 0, 0, '#000'); }
  q(c, 704, 614, 192, 8, '#0d1418'); q(c, 672, 626, 256, 8, '#0b1114'); q(c, 660, 634, 280, 8, '#090f12');

  // unlit street lamp posts
  for (const [px, dir] of [[210, 1], [1496, -1]]) { q(c, px, 350, 8, 296, '#080d10'); q(c, px + (dir > 0 ? 0 : -64), 350, 72, 7, '#080d10'); el(c, px + dir * 66, 360, 12, 6, '#080d10'); }

  // plaza paving
  c.fillStyle = grad(c, 0, 640, 0, 1000, [[0, '#262019'], [0.5, '#15130f'], [1, '#0a0c0d']]);
  c.fillRect(0, 640, DW, 360);
  for (const y of [700, 768, 858, 964]) q(c, 0, y, DW, 2, 'rgba(4,6,8,0.35)');
  for (const xb of [-300, 150, 480, 800, 1120, 1450, 1900]) ln(c, 800 + (xb - 800) * 0.45, 640, xb, 1000, 'rgba(4,6,8,0.3)', 2);
  // worn paving highlights
  for (let i = 0; i < 10; i++) q(c, rr(r, 60, 1500), rr(r, 690, 960), rr(r, 30, 90), 2.5, 'rgba(190,150,95,' + rr(r, 0.04, 0.10).toFixed(2) + ')');
  // light pools: fire (main) and van strobe (cold accent)
  el(c, 666, 748, 260, 56, 'rgba(232,130,58,0.14)'); el(c, 666, 742, 140, 30, 'rgba(215,154,54,0.12)');
  el(c, 1290, 724, 230, 42, 'rgba(190,64,50,0.08)');

  // police van (right, behind the crowd)
  const V = '#0e161a';
  q(c, 1128, 596, 274, 108, V); q(c, 1128, 582, 54, 22, V);
  pl(c, [[1128, 596], [1128, 618], [1112, 648], [1112, 700], [1136, 700], [1140, 626]], V);
  q(c, 1146, 610, 62, 34, '#070c0f'); pl(c, [[1148, 612], [1168, 612], [1152, 642], [1148, 642]], 'rgba(150,180,190,0.12)');
  q(c, 1240, 606, 58, 30, '#070c0f'); q(c, 1322, 606, 58, 30, '#070c0f');
  q(c, 1132, 652, 266, 9, '#26363e'); q(c, 1132, 690, 266, 10, '#070b0e');
  q(c, 1120, 676, 24, 14, '#0a1014');
  for (const wx of [1186, 1346]) { el(c, wx, 700, 28, 28, '#06090b'); el(c, wx, 700, 12, 12, '#1f2a2f'); }
  q(c, 1140, 692, 92, 18, V); q(c, 1300, 692, 92, 18, V);
  q(c, 1206, 580, 64, 13, '#0a0f12'); q(c, 1210, 584, 25, 6, '#3a1814'); q(c, 1240, 584, 25, 6, '#1a2a30');

  // burning trash can (drum; flames drawn live)
  el(c, 664, 744, 44, 9, 'rgba(0,0,0,0.5)');
  q(c, 640, 674, 48, 68, '#141a1d'); q(c, 640, 688, 48, 4, '#0a0f11'); q(c, 640, 710, 48, 4, '#0a0f11');
  el(c, 664, 674, 24, 6, '#0a0e10'); el(c, 664, 675, 19, 4, '#3a1c10');
  q(c, 640, 674, 5, 68, 'rgba(210,170,100,0.14)');

  // crowd (drawn back to front)
  const BACK = '#0d1317', MID = '#0a0f13', FRONT = '#070b0e';
  for (const f of RIOT_CROWD) {
    if (f.fy === 650) rioter(c, f.x, f.fy, f.h, f.pose, !!f.flip, BACK);
  }
  // two small blank banners in the back row (no letters)
  ln(c, 286, 652, 284, 466, '#070b0e', 3.4); pl(c, [[284, 474], [218, 486], [222, 540], [284, 546]], '#18242a'); pl(c, [[264, 480], [252, 483], [255, 542], [268, 544]], '#121c22');
  ln(c, 1258, 652, 1256, 466, '#070b0e', 3.4); pl(c, [[1256, 472], [1322, 486], [1318, 534], [1256, 540]], '#18242a'); pl(c, [[1278, 479], [1290, 482], [1287, 537], [1274, 538]], '#121c22');
  for (const f of RIOT_CROWD) {
    if (f.fy === 698) rioter(c, f.x, f.fy, f.h, f.pose, !!f.flip, MID);
  }
  for (const f of RIOT_CROWD) {
    if (f.fy > 720) rioter(c, f.x, f.fy, f.h, f.pose, !!f.flip, FRONT);
  }
  // warm rim on the front-row figures nearest the fire (right side toward the can)
  pathLn(c, [[560, 592], [570, 612], [568, 634]], 'rgba(232,140,66,0.35)', 2.4, false);
  pathLn(c, [[708, 592], [698, 616], [700, 640]], 'rgba(232,140,66,0.32)', 2.4, false);
  q(c, 774, 470, 2, 2, '#000');

  vig(c, 0.5, 780, 520);
}

function drawRiotDyn(c, t, p) {
  // firelight flicker on the plaza
  glow(c, 664, 690, 320, 150, '232,130,58', 0.10 + 0.03 * Math.sin(t * 11.3) + 0.02 * Math.sin(t * 17.7));
  // smoke column (leans right with the wind)
  for (let i = 0; i < 6; i++) {
    const ph = fract(t * 0.16 + i / 6);
    const y = 632 - ph * 380, x = 668 + ph * 150 + Math.sin(ph * 6 + i * 1.7) * 16, rad = 22 + ph * 58;
    const a = 0.20 * Math.sin(Math.PI * Math.min(1, ph + 0.08)) * (1 - ph * 0.5);
    el(c, x, y, rad, rad * 0.8, 'rgba(58,58,56,' + a.toFixed(3) + ')');
  }
  // flames: outer ember, middle orange, inner pale amber
  const tongue = (cx, w, h0, col, ph) => {
    const h = h0 * (0.86 + 0.14 * Math.sin(t * 8.5 + ph * 1.9));
    const tip = Math.sin(t * 6.2 + ph) * w * 0.55;
    c.fillStyle = col; c.beginPath();
    c.moveTo(cx - w / 2, 674); c.quadraticCurveTo(cx - w * 0.72, 674 - h * 0.52, cx + tip, 674 - h);
    c.quadraticCurveTo(cx + w * 0.72, 674 - h * 0.52, cx + w / 2, 674); c.closePath(); c.fill();
  };
  tongue(648, 24, 86, '#c9582a', 0.2); tongue(664, 26, 104, '#c9582a', 1.1); tongue(680, 22, 80, '#c9582a', 2.3);
  tongue(653, 17, 66, '#e88a3a', 0.7); tongue(665, 17, 82, '#e88a3a', 1.6); tongue(677, 14, 58, '#e88a3a', 2.7);
  tongue(658, 11, 38, '#f2c26a', 1.3); tongue(669, 11, 46, '#f2c26a', 2.1);
  // embers
  for (let i = 0; i < 18; i++) {
    const ph = fract(t * (0.42 + (i % 5) * 0.07) + i * 0.137);
    const x = 664 + Math.sin(i * 4.1) * 14 + Math.sin(ph * 7 + i) * 9 + ph * (i % 2 ? 26 : -12);
    const y = 664 - ph * (130 + (i % 6) * 16);
    const a = (1 - ph) * 0.9, sz = 1.6 + (i % 3) * 0.7;
    q(c, x, y, sz, sz, 'rgba(242,179,90,' + a.toFixed(3) + ')');
  }
  // the big blank banner (pole in the front-row holder's hand; cloth blows right)
  {
    const strips = 8, x0 = 750, x1 = 1002, yt0 = 354, yt1 = 376, yb0 = 488, yb1 = 504;
    for (let k = 0; k < strips; k++) {
      const u0 = k / strips, u1 = (k + 1) / strips;
      const w0 = Math.sin(t * 2.1 + u0 * 5.2) * 8 * u0, w1 = Math.sin(t * 2.1 + u1 * 5.2) * 8 * u1;
      const ya0 = lerp(yt0, yt1, u0) + Math.sin(t * 1.4 + u0 * 3.1) * 3 * u0, ya1 = lerp(yt0, yt1, u1) + Math.sin(t * 1.4 + u1 * 3.1) * 3 * u1;
      const ybA = lerp(yb0, yb1, u0) + w0 + Math.sin(t * 1.9 + u0 * 4.2) * 4, ybB = lerp(yb0, yb1, u1) + w1 + Math.sin(t * 1.9 + u1 * 4.2) * 4;
      pl(c, [[lerp(x0, x1, u0), ya0], [lerp(x0, x1, u1), ya1], [lerp(x0, x1, u1), ybB], [lerp(x0, x1, u0), ybA]], k % 2 ? '#1a2830' : '#15222a');
    }
    pathLn(c, [[x0, yt0], [876, 364], [x1, yt1]], 'rgba(130,150,156,0.5)', 2.4, false);
    ln(c, 756, 760, 748, 348, '#0a0f12', 6, 'round');
    ln(c, 755, 758, 747, 350, 'rgba(150,170,180,0.22)', 1.4);
    el(c, 748, 346, 4, 4, '#0a0f12');
  }
  // phone lights held up in the crowd
  for (const f of RIOT_CROWD) {
    if (f.pose !== 'phone') continue;
    const shY = f.fy - f.h + f.h * 0.19;
    const hx = f.x + (f.flip ? -1 : 1) * f.h * 0.15, hy = shY - f.h * 0.35;
    const fl = 0.72 + 0.28 * Math.sin(t * 9 + f.x);
    q(c, hx - 3.5, hy - 12, 7, 11, 'rgba(214,224,220,' + (0.62 * fl).toFixed(3) + ')');
    glow(c, hx, hy - 5, 26, 26, '200,214,210', 0.14 * fl);
  }
  // police van strobe (slow alternating bar, 0.72 s cycle)
  const ph = fract(t / 0.72), on = ph < 0.44, side = ph < 0.22 ? -1 : 1;
  q(c, 1210, 584, 25, 6, on && side < 0 ? '#e6563f' : '#3a1814');
  q(c, 1240, 584, 25, 6, on && side > 0 ? '#b7d3de' : '#152025');
  if (on) {
    glow(c, side < 0 ? 1222 : 1252, 588, 74, 56, side < 0 ? '214,74,56' : '160,190,205', 0.36);
    el(c, 1300 + side * 26, 722, 250, 42, side < 0 ? 'rgba(190,64,50,0.11)' : 'rgba(150,180,195,0.09)');
    glow(c, 1214, 560, 60, 60, '214,74,56', side < 0 ? 0.16 : 0);
    glow(c, 1258, 560, 60, 60, '160,190,205', side > 0 ? 0.14 : 0);
  }
}

// ── 4. SAMPLE // BSL-4 lab (key light: teal isolator cabinet; amber desk lamp as counter-accent) ──
function paintLab(c) {
  // wall + seams + pipes
  c.fillStyle = grad(c, 0, 0, 0, 704, [[0, '#0c1418'], [0.55, '#0f181d'], [1, '#0b1114']]);
  c.fillRect(0, 0, DW, 704);
  for (const x of [200, 400, 600, 800, 1000, 1200, 1400]) q(c, x, 0, 2, 704, 'rgba(4,8,10,0.4)');
  q(c, 0, 180, DW, 2, 'rgba(4,8,10,0.4)'); q(c, 0, 612, DW, 2, 'rgba(4,8,10,0.4)');
  for (const y of [148, 168]) { q(c, 0, y, DW, 7, '#0a1216'); q(c, 0, y, DW, 1.6, 'rgba(160,190,200,0.10)'); }
  for (const bx of [190, 560, 940, 1320, 1580]) q(c, bx, 140, 10, 42, '#0d161a');
  q(c, 860, 0, 220, 16, '#080d10'); q(c, 872, 14, 196, 6, 'rgba(150,175,182,0.18)');
  // shelf with supply boxes
  q(c, 56, 246, 250, 8, '#141d22'); q(c, 56, 246, 250, 2, 'rgba(170,200,205,0.14)');
  for (const [x, w, h, col] of [[64, 34, 58, '#121a1e'], [104, 28, 44, '#1a2226'], [138, 40, 62, '#10181c'], [184, 30, 50, '#1c2426'], [220, 36, 56, '#12191c'], [262, 30, 40, '#1a2226']]) {
    q(c, x, 246 - h, w, h, col); q(c, x, 246 - h, w, 2, 'rgba(170,200,205,0.08)');
  }
  // tall fridge / freezer (far left)
  q(c, 50, 252, 200, 548, '#141d22'); q(c, 50, 252, 200, 3, 'rgba(170,200,205,0.16)');
  q(c, 50, 520, 200, 3, '#070c0f');
  q(c, 232, 300, 9, 110, '#2c3b42'); q(c, 232, 566, 9, 110, '#2c3b42');
  q(c, 66, 270, 58, 28, '#0a1114');
  for (const y of [748, 760, 772, 784]) q(c, 70, y, 160, 4, 'rgba(5,9,11,0.6)');
  // stacked supply boxes by the fridge
  q(c, 286, 690, 96, 110, '#1b2225'); q(c, 300, 700, 68, 2, 'rgba(190,200,196,0.10)');
  q(c, 386, 726, 66, 74, '#262320'); q(c, 398, 738, 42, 2, 'rgba(190,200,196,0.10)');
  q(c, 300, 640, 74, 50, '#23282a'); q(c, 392, 672, 50, 22, '#1a2023');

  // floor + reflections
  c.fillStyle = grad(c, 0, 800, 0, 1000, [[0, '#0b1114'], [1, '#05090b']]);
  c.fillRect(0, 800, DW, 200);
  q(c, 0, 796, DW, 6, '#05090b');
  pl(c, [[668, 800], [920, 800], [960, 960], [628, 960]], 'rgba(120,170,176,0.06)');
  pl(c, [[1116, 800], [1262, 800], [1300, 930], [1080, 930]], 'rgba(215,154,54,0.06)');

  // lab bench
  q(c, 460, 690, 1140, 12, '#232e33'); q(c, 460, 690, 1140, 2.5, 'rgba(170,200,205,0.22)'); q(c, 460, 700, 1140, 4, '#080d10');
  c.fillStyle = grad(c, 0, 704, 0, 798, [[0, '#131c21'], [1, '#0a1013']]); c.fillRect(460, 704, 1140, 94);
  for (const x of [650, 840, 1030, 1220, 1410]) q(c, x, 704, 2, 94, 'rgba(4,8,10,0.55)');
  for (const x of [545, 735, 925, 1115, 1305, 1505]) { q(c, x, 742, 74, 7, '#2c3b42'); q(c, x, 742, 74, 2, 'rgba(170,200,205,0.16)'); }
  el(c, 790, 696, 250, 14, 'rgba(150,200,200,0.10)');

  // ── isolator cabinet (focal point) ──
  q(c, 592, 672, 376, 24, '#0f181c'); q(c, 592, 672, 376, 3, 'rgba(170,200,205,0.16)');
  q(c, 596, 236, 368, 440, '#1a2429'); q(c, 596, 236, 368, 3, 'rgba(180,205,210,0.2)');
  q(c, 596, 202, 368, 36, '#121a1f'); q(c, 596, 202, 368, 2.5, 'rgba(180,205,210,0.16)');
  for (let i = 0; i < 5; i++) q(c, 614 + i * 22, 214, 12, 9, '#070b0d');
  q(c, 898, 212, 50, 13, '#0a1114');
  q(c, 606, 280, 348, 392, '#101a1e');
  // glass interior (clipped)
  c.save();
  c.beginPath(); c.rect(614, 288, 332, 376); c.clip();
  c.fillStyle = grad(c, 0, 288, 0, 664, [[0, '#3e6069'], [0.5, '#2e4c55'], [1, '#1b323a']]);
  c.fillRect(614, 288, 332, 376);
  for (const x of [676, 748, 820, 892]) q(c, x, 288, 2, 376, 'rgba(10,24,28,0.35)');
  q(c, 614, 468, 332, 6, '#152a30'); q(c, 614, 468, 332, 2, 'rgba(170,210,210,0.16)');
  for (let i = 0; i < 4; i++) { const x = 636 + i * 15; q(c, x, 434, 8, 34, 'rgba(200,226,224,0.30)'); q(c, x - 1, 430, 10, 6, '#0d1a1f'); }
  el(c, 728, 462, 18, 5, 'rgba(200,226,224,0.22)'); el(c, 728, 456, 18, 5, 'rgba(200,226,224,0.18)');
  q(c, 614, 646, 332, 18, '#0f2026'); q(c, 614, 646, 332, 2, 'rgba(170,210,210,0.12)');
  q(c, 630, 630, 124, 18, '#0c1a1f');
  for (let i = 0; i < 6; i++) {
    const x = 640 + i * 18;
    q(c, x, 604, 9, 28, 'rgba(200,225,222,0.28)');
    if (i === 1 || i === 4) q(c, x + 1, 618, 7, 12, 'rgba(215,154,54,0.9)');
    q(c, x - 1, 598, 11, 8, '#0d171b');
  }
  // suit port ring + sleeve + glove holding the vial
  el(c, 616, 540, 38, 38, '#0c191e'); el(c, 616, 540, 27, 27, '#081116');
  c.strokeStyle = 'rgba(160,200,205,0.25)'; c.lineWidth = 3; c.beginPath(); c.arc(616, 540, 32, 0, TAU); c.stroke();
  ln(c, 624, 541, 700, 562, '#8e9c9b', 50, 'round'); ln(c, 700, 562, 750, 556, '#8a9897', 42, 'round');
  ln(c, 628, 556, 700, 577, '#667574', 10, 'round'); ln(c, 700, 577, 744, 571, '#667574', 8, 'round');
  q(c, 742, 532, 17, 50, '#5d6a6a'); for (let k = 0; k < 4; k++) q(c, 744 + k * 4, 534, 2, 46, '#3d4848');
  el(c, 776, 556, 22, 18, '#22404a');
  el(c, 776, 538, 12, 7, '#22404a', -0.5);
  rrect(c, 786, 539, 24, 9, 4); c.fillStyle = '#1d3841'; c.fill();
  rrect(c, 786, 551, 24, 9, 4); c.fill();
  rrect(c, 786, 563, 24, 9, 4); c.fill();
  // the vial
  q(c, 790, 508, 26, 68, 'rgba(208,230,226,0.22)');
  c.strokeStyle = 'rgba(214,238,234,0.7)'; c.lineWidth = 2; c.strokeRect(791, 509, 24, 66);
  q(c, 793, 540, 20, 33, '#d79a36'); q(c, 793, 540, 20, 3, 'rgba(250,222,160,0.85)');
  q(c, 786, 496, 34, 14, '#0e1c21'); q(c, 786, 499, 34, 2, 'rgba(170,200,200,0.25)');
  q(c, 796, 514, 3, 86, 'rgba(255,255,255,0.22)');
  // glass reflections + top edge
  pl(c, [[656, 288], [696, 288], [668, 664], [632, 664]], 'rgba(200,230,230,0.055)');
  pl(c, [[858, 288], [872, 288], [846, 664], [832, 664]], 'rgba(200,230,230,0.04)');
  q(c, 614, 288, 332, 3, 'rgba(200,230,230,0.35)');
  c.restore();
  c.strokeStyle = '#0a1216'; c.lineWidth = 6; c.strokeRect(614, 288, 332, 376);
  q(c, 950, 276, 8, 370, '#202c32'); q(c, 946, 360, 12, 6, '#0a1114'); q(c, 946, 560, 12, 6, '#0a1114');
  q(c, 596, 236, 3, 440, 'rgba(180,205,210,0.2)');

  // ── researcher (back view, lab coat; counted parts, no face) ──
  const RC = '#16242a';
  pl(c, [[958, 790], [1000, 790], [996, 874], [962, 874]], '#0b1114'); pl(c, [[1024, 790], [1064, 790], [1060, 874], [1028, 874]], '#0b1114');
  el(c, 978, 880, 23, 9, '#070b0e'); el(c, 1045, 880, 22, 9, '#070b0e');
  pl(c, [[956, 526], [1068, 526], [1084, 640], [1094, 794], [1012, 802], [940, 794], [946, 640]], RC);
  q(c, 1012, 540, 2, 258, 'rgba(6,10,12,0.5)'); q(c, 950, 662, 138, 2, 'rgba(6,10,12,0.42)');
  pathLn(c, [[962, 540], [934, 640], [940, 700]], RC, 26, false); el(c, 942, 706, 12, 14, RC);
  pathLn(c, [[1062, 540], [1090, 650], [1084, 722]], RC, 26, false); el(c, 1083, 728, 12, 14, RC);
  ln(c, 1012, 516, 1012, 500, RC, 16);
  el(c, 1012, 482, 26, 28, RC); el(c, 1020, 458, 13, 12, RC);
  pathLn(c, [[956, 528], [946, 640], [940, 790]], 'rgba(150,205,200,0.30)', 2.4, false);
  pathLn(c, [[988, 470], [984, 490], [990, 510]], 'rgba(150,205,200,0.28)', 2.2, false);
  pathLn(c, [[1068, 530], [1084, 640], [1090, 700]], 'rgba(215,154,54,0.28)', 2.2, false);
  pathLn(c, [[1076, 642], [1094, 652], [1088, 716]], 'rgba(215,154,54,0.22)', 2.2, false);

  // ── amber desk lamp + cone + microscope (landscape side) ──
  el(c, 1216, 692, 26, 7, '#0c1216');
  ln(c, 1216, 690, 1250, 590, '#0c1216', 6); ln(c, 1250, 590, 1200, 540, '#0c1216', 5);
  el(c, 1250, 590, 7, 7, '#1a2429'); el(c, 1200, 540, 6, 6, '#1a2429');
  pl(c, [[1206, 518], [1238, 522], [1214, 556], [1180, 544]], '#10181c');
  el(c, 1188, 544, 6, 4, '#ffd98a');
  pl(c, [[1180, 542], [1206, 548], [1206, 692], [1084, 692]], grad(c, 0, 542, 0, 692, [[0, 'rgba(215,154,54,0.18)'], [1, 'rgba(215,154,54,0.03)']]));
  el(c, 1148, 693, 122, 12, 'rgba(215,154,54,0.20)');
  rrect(c, 1102, 682, 76, 10, 4); c.fillStyle = '#0a1114'; c.fill();
  pathLn(c, [[1160, 682], [1170, 652], [1164, 622], [1150, 604]], '#0a1114', 9, false);
  c.save(); c.translate(1142, 606); c.rotate(-0.72); rrect(c, -10, -26, 20, 54, 5); c.fillStyle = '#0a1114'; c.fill(); c.restore();
  q(c, 1148, 588, 12, 8, '#0a1114'); q(c, 1104, 646, 46, 6, '#0a1114'); el(c, 1116, 664, 8, 5, '#1c2a30');
  ln(c, 1166, 640, 1128, 596, 'rgba(215,154,54,0.25)', 2);
  // clipboard + mug
  q(c, 1256, 682, 88, 10, '#3a4747'); q(c, 1296, 685, 34, 2, '#1a2429'); q(c, 1318, 678, 5, 16, '#0a1114');
  q(c, 1386, 670, 22, 22, '#1a2429'); q(c, 1408, 674, 6, 11, '#1a2429');

  vig(c, 0.55, 760, 480);
}

function drawLabDyn(c, t, p) {
  // vial glow breathing (the sample)
  glow(c, 803, 550, 86, 96, '230,176,92', 0.16 + 0.05 * Math.sin(t * 1.6));
  // bubbles inside the vial
  for (let i = 0; i < 5; i++) {
    const ph = fract(t * 0.34 + i * 0.2);
    const y = 570 - ph * 28, x = 797 + Math.sin(i * 2.4 + ph * 5) * 4;
    const rad = 1.6 + (i % 2);
    el(c, x, y, rad, rad, 'rgba(240,222,180,' + (0.5 * (1 - ph * 0.5)).toFixed(3) + ')');
  }
  // cabinet status lamps
  const bl = (t % 1.6) < 1.2 ? 0.9 : 0.18;
  q(c, 906, 214, 5, 5, 'rgba(160,206,200,' + bl.toFixed(2) + ')');
  q(c, 922, 214, 5, 5, 'rgba(215,154,54,0.55)');
  // gentle cabinet wash across the bench front
  el(c, 790, 716, 210, 40, 'rgba(140,196,198,' + (0.03 + 0.015 * Math.sin(t * 0.9)).toFixed(3) + ')');
  // desk-lamp pulse + dust motes in its cone
  const lf = 0.9 + 0.06 * Math.sin(t * 7.7) + 0.04 * Math.sin(t * 13.1);
  glow(c, 1188, 548, 40, 34, '215,154,54', 0.30 * lf);
  for (let i = 0; i < 8; i++) {
    const ph = fract(t * 0.05 + i * 0.17);
    const x = 1100 + (i * 37) % 90 + Math.sin(t * 0.4 + i) * 8, y = 560 + ph * 120;
    q(c, x, y, 2, 2, 'rgba(226,186,116,' + (0.20 * Math.sin(Math.PI * ph)).toFixed(3) + ')');
  }
  // floor reflection shimmer
  q(c, 712 + Math.sin(t * 0.8) * 10, 878, 150, 3, 'rgba(140,190,190,0.05)');
  q(c, 1136 + Math.sin(t * 0.7 + 1) * 8, 856, 90, 3, 'rgba(215,154,54,0.05)');
}

// ── 5. EVACUATION // country road at dusk (key light: burning barn; horizon glow behind) ──
function walker(c, x, fy, h, phase, o) {
  // Back view, walking away. Counted parts: head, torso/coat, two arms, two legs, two boots.
  const s = Math.sin(phase);
  const bob = Math.abs(Math.sin(phase)) * h * 0.018;
  const y0 = fy - bob;
  const hipY = y0 - h * 0.46, shY = y0 - h * 0.8, hr = h * 0.075, headY = y0 - h + hr, hw = h * 0.14;
  const col = o.col || '#070b0e';
  c.save();
  c.strokeStyle = col; c.fillStyle = col; c.lineCap = 'round'; c.lineJoin = 'round';
  const liftL = Math.max(0, s) * h * 0.07, liftR = Math.max(0, -s) * h * 0.07;
  const swL = s * h * 0.028, swR = -s * h * 0.028;
  pathLn(c, [[-h * 0.055, hipY], [-h * 0.068 + swL * 0.4, hipY + h * 0.26 - liftL * 0.5], [-h * 0.075 + swL, y0 - liftL - h * 0.035]], col, h * 0.052, false);
  pathLn(c, [[h * 0.055, hipY], [h * 0.068 + swR * 0.4, hipY + h * 0.26 - liftR * 0.5], [h * 0.075 + swR, y0 - liftR - h * 0.035]], col, h * 0.052, false);
  el(c, -h * 0.075 + swL, y0 - liftL - h * 0.028, h * 0.046, h * 0.03, col);
  el(c, h * 0.075 + swR, y0 - liftR - h * 0.028, h * 0.046, h * 0.03, col);
  pl(c, [[-hw, shY], [hw, shY], [hw * 1.06, hipY + h * 0.035], [-hw * 1.06, hipY + h * 0.035]], col);
  const aw = h * 0.05;
  if (o.armR) pathLn(c, [[hw, shY + h * 0.03], [hw + h * 0.04, hipY - h * 0.02], [hw + h * 0.078, hipY + h * 0.07]], col, aw, false);
  else pathLn(c, [[hw, shY + h * 0.03], [hw + h * 0.035 + s * h * 0.02, hipY - h * 0.02]], col, aw, false);
  if (o.armL) pathLn(c, [[-hw, shY + h * 0.03], [-hw - h * 0.05, shY + h * 0.08], [-h * 0.03, shY + h * 0.06]], col, aw, false);
  else pathLn(c, [[-hw, shY + h * 0.03], [-hw - h * 0.035 - s * h * 0.02, hipY - h * 0.02]], col, aw, false);
  ln(c, 0, shY, 0, headY + hr * 0.6, col, h * 0.055);
  el(c, 0, headY, hr * 0.9, hr, col);
  if (o.pack) {
    const pb = h * 0.11;
    rrect(c, -pb, shY + h * 0.02, pb * 2, h * 0.24, pb * 0.35); c.fillStyle = o.packCol || '#0d1216'; c.fill();
    ln(c, -pb * 0.7, shY + h * 0.1, pb * 0.7, shY + h * 0.1, 'rgba(215,154,54,0.3)', h * 0.014);
  }
  // rim light: amber on the right edge (horizon), ember on the left (barn fire)
  ln(c, hw, shY + h * 0.01, hw * 1.05, hipY, 'rgba(226,170,90,0.4)', h * 0.016);
  el(c, hr * 0.55, headY - hr * 0.15, hr * 0.24, hr * 0.64, 'rgba(226,170,90,0.34)');
  ln(c, -hw, shY + h * 0.02, -hw * 1.05, hipY, 'rgba(232,130,58,0.26)', h * 0.014);
  c.restore();
}

function paintRural(c) {
  // dusk sky + low sun
  c.fillStyle = grad(c, 0, 0, 0, 600, [[0, '#0a1015'], [0.42, '#162027'], [0.66, '#3a3029'], [0.82, '#8a5a30'], [0.93, '#c98a3c'], [1, '#dca050']]);
  c.fillRect(0, 0, DW, 600);
  glow(c, 770, 560, 420, 140, '228,176,88', 0.48);
  el(c, 770, 562, 44, 44, '#f0c070');
  const r = rng('brl-sky');
  for (let i = 0; i < 6; i++) {
    const cx = rr(r, 80, 1520), cy = rr(r, 300, 470), w = rr(r, 130, 330), h = rr(r, 7, 15);
    el(c, cx, cy, w, h, 'rgba(16,22,26,' + rr(r, 0.5, 0.78).toFixed(2) + ')');
    q(c, cx - w * 0.55, cy + h * 0.85, w * 1.1, 2.2, 'rgba(226,170,90,0.32)');
  }
  // far hills + tree line
  pl(c, [[0, 596], [0, 560], [180, 548], [360, 566], [520, 552], [700, 572], [900, 556], [1100, 570], [1300, 550], [1480, 564], [1600, 556], [1600, 640], [0, 640]], '#1b262b');
  pl(c, [[0, 640], [0, 590], [160, 582], [330, 592], [520, 580], [680, 594], [860, 584], [1060, 594], [1260, 582], [1450, 592], [1600, 586], [1600, 660], [0, 660]], '#1a1c1a');
  for (const [tx, ty, tr] of [[120, 574, 22], [186, 580, 16], [392, 574, 24], [446, 580, 17], [1380, 574, 22], [1440, 580, 16], [1526, 570, 24]]) el(c, tx, ty, tr, tr * 0.72, '#161c18');
  // fields
  c.fillStyle = grad(c, 0, 600, 0, 1000, [[0, '#2c261d'], [0.25, '#221f19'], [0.6, '#161512'], [1, '#0b0c0b']]);
  c.fillRect(0, 600, DW, 400);
  for (const fx of [40, 170, 300, 1230, 1360, 1490, 70, 1560]) ln(c, 780 + (fx - 780) * 0.3, 606, fx + (fx - 780) * 0.55, 900, 'rgba(8,9,8,0.35)', 3);
  hazeBand(c, 0, 520, 1600, 90, '226,170,90', 0.12);

  // road: from the horizon point down to the bottom corners
  pl(c, [[762, 600], [780, 600], [905, 700], [1180, 1000], [420, 1000], [640, 700]], grad(c, 0, 600, 0, 1000, [[0, '#6a4c2e'], [0.16, '#3c332a'], [0.45, '#2a251f'], [1, '#141312']]));
  pl(c, [[766, 602], [776, 602], [846, 760], [800, 760]], 'rgba(236,182,96,0.20)');
  for (const [dy, dw, dh] of [[624, 5, 12], [652, 8, 18], [694, 12, 26], [760, 18, 40], [858, 26, 58]]) {
    const cx = 770 + (dy - 600) * 0.11 + (dy > 700 ? (dy - 700) * 0.1 : 0);
    q(c, cx - dw / 2, dy, dw, dh, 'rgba(170,164,140,0.34)');
  }
  pathLn(c, [[668, 704], [560, 860], [452, 990]], 'rgba(6,7,7,0.4)', 5, false);
  pathLn(c, [[872, 704], [960, 860], [1120, 990]], 'rgba(6,7,7,0.4)', 7, false);
  // grass tufts along the verges
  const g2 = rng('brl-grass');
  for (let i = 0; i < 26; i++) {
    const u = rr(g2, 0.1, 1), side = g2() > 0.5 ? 1 : -1;
    const ey = 640 + u * 340;
    const edge = side > 0 ? 782 + (ey - 600) * 1.16 : 762 - (ey - 600) * 0.83;
    const gx = edge + (side > 0 ? 10 + u * 30 : -10 - u * 30);
    ln(c, gx, ey, gx - 4 - u * 4, ey - 10 - u * 12, 'rgba(56,58,38,' + (0.5 + u * 0.3).toFixed(2) + ')', 2.4);
    ln(c, gx + 4, ey, gx + 8 + u * 4, ey - 8 - u * 10, 'rgba(40,42,30,' + (0.5 + u * 0.3).toFixed(2) + ')', 2.2);
  }

  // farmhouse (abandoned, dark) — left of the barn
  q(c, 446, 512, 124, 96, '#131a1e'); q(c, 446, 512, 124, 2.5, 'rgba(226,170,90,0.18)');
  pl(c, [[434, 516], [508, 466], [582, 516]], '#0d1317');
  ln(c, 508, 466, 582, 516, 'rgba(226,170,90,0.35)', 2);
  q(c, 558, 446, 13, 38, '#11181c'); q(c, 556, 442, 17, 6, '#0b1114');
  q(c, 444, 546, 132, 8, '#0c1114');
  for (const px of [456, 496, 532, 566]) q(c, px, 554, 5, 54, '#0c1114');
  for (const wx of [468, 504, 538]) { q(c, wx, 528, 20, 28, '#0a1014'); q(c, wx, 528, 20, 2, 'rgba(226,170,90,0.2)'); }
  q(c, 448, 558, 14, 50, '#0b1014');
  for (let px = 408; px <= 660; px += 22) q(c, px, 590, 4, 28, '#0b0f11');
  q(c, 408, 596, 256, 3, '#0b0f11'); q(c, 408, 606, 256, 3, '#0b0f11');
  el(c, 432, 612, 26, 12, '#141a14'); el(c, 604, 612, 22, 11, '#121712');

  // barn (burning; flames and smoke drawn live)
  q(c, 604, 500, 132, 108, '#14181b'); q(c, 604, 500, 132, 2.5, 'rgba(232,130,58,0.3)');
  pl(c, [[590, 502], [620, 454], [670, 434], [720, 454], [752, 502]], '#0b0f12');
  ln(c, 590, 502, 620, 454, 'rgba(232,130,58,0.35)', 2); ln(c, 720, 454, 752, 502, 'rgba(232,130,58,0.25)', 2);
  q(c, 654, 466, 20, 20, '#24110c'); q(c, 656, 468, 16, 16, '#5a2412');
  q(c, 638, 526, 62, 82, '#0a0807');
  c.fillStyle = grad(c, 0, 528, 0, 608, [[0, '#f2b24a'], [0.45, '#d8702e'], [0.8, '#8f2a24'], [1, '#4a1615']]);
  c.fillRect(641, 529, 56, 79);
  pl(c, [[638, 528], [622, 534], [624, 608], [638, 608]], '#0e1417'); pl(c, [[700, 528], [716, 534], [714, 608], [700, 608]], '#0e1417');
  el(c, 672, 626, 150, 26, 'rgba(232,130,58,0.22)'); el(c, 672, 620, 74, 12, 'rgba(215,154,54,0.20)');

  // power poles + wires down the right verge
  const wire = (x1, y1, x2, y2, sag) => { c.strokeStyle = 'rgba(8,12,14,0.8)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag, x2, y2); c.stroke(); };
  for (const [px, by, ty] of [[1152, 800, 540], [1300, 760, 560], [1412, 730, 576]]) {
    q(c, px - 4, ty, 8, by - ty, '#0a0e10'); q(c, px - 27, ty + 16, 54, 5, '#0a0e10'); q(c, px - 19, ty + 36, 38, 4, '#0a0e10');
    for (const ix of [-22, 0, 22]) q(c, px + ix - 2, ty + 8, 4, 9, '#1b2529');
  }
  wire(1130, 552, 1300, 572, 22); wire(1152, 552, 1322, 572, 24); wire(1174, 552, 1344, 576, 26);
  wire(1278, 572, 1434, 588, 16); wire(1300, 572, 1456, 592, 18); wire(1322, 576, 1478, 594, 20);
  wire(1390, 588, 1600, 600, 12); wire(1412, 590, 1600, 604, 14); wire(1434, 594, 1600, 608, 16);
  wire(752, 506, 1126, 552, 30); wire(750, 510, 1148, 556, 34);

  // pickup truck on the right verge (3/4 rear, loaded, left door open)
  el(c, 992, 838, 128, 16, 'rgba(0,0,0,0.55)');
  q(c, 880, 706, 22, 100, '#1c2023');
  q(c, 898, 712, 174, 86, '#2a2f31'); q(c, 898, 712, 174, 3, 'rgba(226,170,90,0.32)');
  rrect(c, 928, 664, 104, 54, 8); c.fillStyle = '#262b2d'; c.fill();
  q(c, 928, 664, 104, 3, 'rgba(226,170,90,0.4)');
  q(c, 944, 676, 72, 34, '#0b1114'); q(c, 944, 676, 72, 2, 'rgba(180,196,198,0.2)');
  // load: tarp lump, mattress roll, boxes
  pl(c, [[910, 700], [930, 664], [980, 660], [1000, 700]], '#1f2c31'); ln(c, 928, 672, 962, 702, 'rgba(10,16,18,0.6)', 2);
  c.save(); c.translate(954, 700); c.rotate(-0.05);
  rrect(c, -46, -20, 92, 36, 15); c.fillStyle = '#5a564f'; c.fill();
  q(c, -40, -17, 80, 4, 'rgba(226,200,160,0.28)');
  el(c, -40, 0, 11, 17, '#3c3833'); el(c, -40, 0, 6, 10, '#5a564f'); el(c, -40, 0, 2.5, 4.5, '#3c3833');
  ln(c, -14, -19, -10, 16, 'rgba(30,26,22,0.8)', 3); ln(c, 18, -19, 22, 16, 'rgba(30,26,22,0.8)', 3);
  c.restore();
  q(c, 1002, 684, 46, 44, '#3a2f26'); q(c, 1002, 684, 46, 3, 'rgba(226,170,90,0.26)'); q(c, 1020, 688, 4, 36, 'rgba(20,16,12,0.5)');
  q(c, 1012, 662, 34, 24, '#2b2f30'); q(c, 1012, 662, 34, 3, 'rgba(226,170,90,0.24)');
  // tailgate folded down + tail lights
  pl(c, [[902, 796], [1068, 796], [1052, 842], [918, 842]], '#202528');
  ln(c, 902, 796, 1068, 796, 'rgba(226,170,90,0.3)', 2.4); q(c, 930, 812, 110, 3, 'rgba(8,11,12,0.5)');
  q(c, 898, 724, 12, 26, '#4a1c17'); q(c, 1058, 724, 12, 26, '#4a1c17'); q(c, 898, 724, 12, 3, 'rgba(240,150,100,0.35)'); q(c, 1058, 724, 12, 3, 'rgba(240,150,100,0.35)');
  // open left door
  pl(c, [[930, 700], [896, 686], [890, 762], [926, 774]], '#232829');
  pl(c, [[920, 700], [900, 692], [896, 726], [918, 734]], '#0b1114');
  ln(c, 896, 686, 890, 762, 'rgba(226,170,90,0.3)', 2);
  // wheels over the body sides
  for (const [wx, wr] of [[894, 27], [1054, 23]]) { el(c, wx, 816, wr, wr, '#07090c'); el(c, wx, 816, wr * 0.42, wr * 0.42, '#2a3033'); el(c, wx, 816, wr * 0.18, wr * 0.18, '#0d1113'); }

  // dark foreground banks, mailbox, road debris
  pl(c, [[0, 852], [190, 876], [330, 940], [420, 1000], [0, 1000]], '#0a0d0c');
  pl(c, [[1180, 1000], [1330, 930], [1470, 878], [1600, 858], [1600, 1000]], '#0a0d0c');
  q(c, 356, 852, 7, 76, '#0b0f0f'); q(c, 338, 830, 44, 26, '#151a1b'); q(c, 338, 828, 46, 5, '#1f2628'); q(c, 338, 838, 8, 3, '#0a0d0d');
  q(c, 560, 934, 38, 6, 'rgba(170,164,150,0.3)'); q(c, 612, 958, 26, 5, 'rgba(170,164,150,0.24)');
  q(c, 0, 990, DW, 10, '#070909');
  vig(c, 0.46, 780, 520);
}

function drawRuralDyn(c, t, p) {
  // barn fire: glow pulse + ground flicker
  const f = 0.86 + 0.14 * Math.sin(t * 9.1) + 0.05 * Math.sin(t * 15.3);
  glow(c, 670, 566, 130, 110, '232,130,58', (0.15 + 0.04 * Math.sin(t * 9.1)) * f);
  el(c, 672, 628, 132, 22, 'rgba(232,130,58,' + (0.07 * f).toFixed(3) + ')');
  // flames clipped to the barn doorway
  c.save(); c.beginPath(); c.rect(641, 529, 56, 79); c.clip();
  const tongue = (cx, w, h0, col, ph) => {
    const h = h0 * (0.84 + 0.16 * Math.sin(t * 9.0 + ph * 1.9)), tip = Math.sin(t * 6.4 + ph) * w * 0.5;
    c.fillStyle = col; c.beginPath(); c.moveTo(cx - w / 2, 610); c.quadraticCurveTo(cx - w * 0.7, 610 - h * 0.5, cx + tip, 610 - h); c.quadraticCurveTo(cx + w * 0.7, 610 - h * 0.5, cx + w / 2, 610); c.closePath(); c.fill();
  };
  tongue(654, 20, 62, '#c9582a', 0.3); tongue(669, 24, 74, '#c9582a', 1.2); tongue(684, 18, 56, '#c9582a', 2.2);
  tongue(660, 14, 44, '#e88a3a', 0.8); tongue(673, 14, 54, '#e88a3a', 1.9); tongue(667, 10, 30, '#f2c26a', 1.1); tongue(680, 9, 26, '#f2c26a', 2.4);
  c.restore();
  // loft ember
  q(c, 658, 468, 12, 12, 'rgba(226,130,60,' + (0.35 + 0.2 * Math.sin(t * 7.3)).toFixed(2) + ')');
  // smoke column leaning right
  for (let i = 0; i < 7; i++) {
    const ph = fract(t * 0.14 + i / 7);
    const y = 452 - ph * 360, x = 672 + ph * 150 + Math.sin(ph * 6 + i * 1.6) * 14, rad = 22 + ph * 64;
    const a = 0.24 * Math.sin(Math.PI * Math.min(1, ph + 0.06)) * (1 - ph * 0.45);
    el(c, x, y, rad, rad * 0.78, 'rgba(46,44,42,' + a.toFixed(3) + ')');
    el(c, x - rad * 0.25, y + rad * 0.3, rad * 0.62, rad * 0.46, 'rgba(96,62,38,' + (a * 0.5).toFixed(3) + ')');
  }
  // embers rising
  for (let i = 0; i < 12; i++) {
    const ph = fract(t * (0.34 + (i % 4) * 0.08) + i * 0.21);
    const x = 664 + Math.sin(i * 3.7) * 18 + ph * 60 + Math.sin(ph * 8 + i) * 7, y = 458 - ph * 190 - (i % 3) * 12;
    q(c, x, y, 2 + (i % 2), 2 + (i % 2), 'rgba(242,168,84,' + ((1 - ph) * 0.85).toFixed(3) + ')');
  }
  // horizon haze drift
  hazeBand(c, 0, 530, 1600, 80, '226,170,90', 0.07 + 0.02 * Math.sin(t * 0.5));
  // three walkers heading up the road: two adults and a child between them
  const prog = clamp(p, 0, 1);
  walker(c, 788, 704 - prog * 6, 96, t * 4.6, { pack: true, packCol: '#11181c' });
  walker(c, 814, 710 - prog * 5, 102, t * 4.3 + 1.3, { armR: true });
  walker(c, 838, 714 - prog * 4, 62, t * 5.4 + 0.6, { armL: true });
}

// ── 6. RELAY // broadcast relay mast on a hill at night (key light: hut window; moon + beacons) ──
function paintTower(c) {
  // night sky + stars
  c.fillStyle = grad(c, 0, 0, 0, 700, [[0, '#060a0d'], [0.4, '#0c161c'], [0.75, '#16242c'], [1, '#1c2a30']]);
  c.fillRect(0, 0, DW, 700);
  const st = rng('bt-stars');
  for (let i = 0; i < 70; i++) { const x = rr(st, 0, 1600), y = rr(st, 0, 520), a = rr(st, 0.14, 0.5), sz = rr(st, 0.6, 1.4); el(c, x, y, sz, sz, 'rgba(200,212,210,' + a.toFixed(2) + ')'); }
  // moon + halo + maria
  glow(c, 912, 196, 240, 240, '160,178,194', 0.2);
  el(c, 912, 196, 46, 46, '#cdd6d2');
  el(c, 900, 184, 12, 9, '#b7c2be', 0.4); el(c, 926, 208, 16, 10, '#b7c2be', 0.35); el(c, 904, 214, 7, 5, '#b7c2be', 0.35);
  // storm clouds, with moonlit rims near the moon
  const cl = rng('bt-cloud');
  for (let i = 0; i < 8; i++) { const x = rr(cl, -80, 1700), y = rr(cl, 60, 260), w = rr(cl, 180, 380), hh = rr(cl, 26, 54); el(c, x, y, w, hh, 'rgba(9,16,21,' + rr(cl, 0.55, 0.85).toFixed(2) + ')'); }
  for (const [cx, cy, w, h] of [[760, 150, 150, 30], [1080, 172, 170, 34], [880, 240, 130, 24], [640, 210, 140, 30]]) {
    el(c, cx, cy, w, h, 'rgba(11,19,24,0.9)');
    c.strokeStyle = 'rgba(90,116,126,0.35)'; c.lineWidth = 2.4; c.beginPath(); c.ellipse(cx, cy, w, h, 0, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
  }
  // far ridge + valley
  pl(c, [[0, 640], [0, 584], [220, 566], [430, 590], [640, 572], [820, 590], [1040, 574], [1240, 592], [1450, 572], [1600, 584], [1600, 700], [0, 700]], '#0d171c');
  c.fillStyle = grad(c, 0, 660, 0, 1000, [[0, '#0c1519'], [1, '#070b0e']]); c.fillRect(0, 660, DW, 340);
  // valley city lights (two clusters; one dark district)
  const lr = rng('bt-city');
  const cluster = (x0, x1, y0, y1, n) => { for (let i = 0; i < n; i++) { const x = rr(lr, x0, x1), y = rr(lr, y0, y1); q(c, x, y, rr(lr, 2, 4), rr(lr, 1.6, 3), 'rgba(215,164,84,' + rr(lr, 0.35, 0.85).toFixed(2) + ')'); } };
  cluster(210, 470, 716, 806, 34); cluster(1180, 1500, 700, 790, 40); cluster(540, 660, 742, 792, 10);
  q(c, 300, 760, 90, 60, '#070c0f'); q(c, 1240, 744, 120, 54, '#070c0f');
  for (const [x, y, w, h] of [[230, 744, 44, 50], [290, 730, 38, 64], [350, 752, 50, 44], [420, 738, 34, 58], [1210, 726, 44, 54], [1276, 742, 40, 40], [1340, 720, 46, 62], [1410, 742, 38, 44]]) q(c, x, y, w, h, 'rgba(10,16,19,0.85)');

  // main hill
  pl(c, [[0, 1000], [0, 880], [180, 822], [360, 760], [520, 700], [660, 636], [760, 610], [860, 598], [980, 606], [1080, 630], [1200, 680], [1360, 740], [1500, 790], [1600, 820], [1600, 1000]], '#0a0f11');
  pathLn(c, [[520, 700], [660, 636], [760, 610], [860, 598], [980, 606], [1080, 630], [1200, 680]], 'rgba(140,166,178,0.28)', 2.4, false);
  // grass tufts along the crest
  const gr = rng('bt-grass');
  for (let i = 0; i < 34; i++) {
    const gx = rr(gr, 480, 1240);
    let gy = 700;
    if (gx < 660) gy = lerp(700, 636, (gx - 520) / 140); else if (gx < 760) gy = lerp(636, 610, (gx - 660) / 100); else if (gx < 860) gy = lerp(610, 598, (gx - 760) / 100); else if (gx < 980) gy = lerp(598, 606, (gx - 860) / 120); else if (gx < 1080) gy = lerp(606, 630, (gx - 980) / 100); else gy = lerp(630, 680, (gx - 1080) / 120);
    gy += rr(gr, 2, 26);
    ln(c, gx, gy, gx - 3 - gr() * 4, gy - 8 - gr() * 9, 'rgba(30,42,46,' + rr(gr, 0.6, 0.95).toFixed(2) + ')', 2.2);
    ln(c, gx + 3, gy, gx + 6 + gr() * 4, gy - 7 - gr() * 8, 'rgba(18,27,31,0.9)', 2);
  }

  // relay mast
  const DK = '#090d10';
  q(c, 800, 590, 92, 14, '#1a2328'); q(c, 800, 590, 92, 2.5, 'rgba(160,186,196,0.22)');
  const legXl = (y) => lerp(812, 838, (y - 110) / 484);
  const legXr = (y) => lerp(880, 858, (y - 110) / 484);
  ln(c, legXl(596), 596, 838, 110, DK, 6); ln(c, legXr(596), 596, 858, 110, DK, 6);
  ln(c, legXl(596) - 2, 594, 836, 112, 'rgba(150,178,190,0.28)', 1.6);
  const levels = [560, 500, 440, 380, 320, 260, 200, 150, 118];
  for (let i = 0; i < levels.length; i++) {
    const y = levels[i], xl = legXl(y), xr = legXr(y);
    ln(c, xl, y, xr, y, DK, 3);
    if (i < levels.length - 1) { const y2 = levels[i + 1], xl2 = legXl(y2), xr2 = legXr(y2); ln(c, xl, y, xr2, y2, '#0d1418', 2); ln(c, xr, y, xl2, y2, '#0d1418', 2); }
  }
  // platforms + railings
  q(c, 816, 366, 68, 8, DK); q(c, 824, 246, 52, 8, DK);
  q(c, 818, 356, 64, 3, 'rgba(150,178,190,0.25)'); q(c, 826, 236, 48, 3, 'rgba(150,178,190,0.25)');
  for (const px of [820, 838, 856, 874, 882]) q(c, px, 338, 2.4, 28, '#0c1216');
  q(c, 816, 336, 70, 2.4, '#0c1216');
  // dish antennas
  ln(c, 824, 366, 786, 344, DK, 5);
  el(c, 764, 334, 40, 22, '#101a1f', -0.62);
  c.strokeStyle = 'rgba(140,170,182,0.4)'; c.lineWidth = 2; c.beginPath(); c.ellipse(764, 334, 40, 22, -0.62, Math.PI * 0.95, Math.PI * 1.85); c.stroke();
  ln(c, 764, 334, 742, 322, DK, 3);
  ln(c, 876, 250, 900, 238, DK, 4);
  el(c, 908, 234, 20, 11, '#101a1f', 0.45);
  q(c, 818, 222, 18, 26, '#0d1418'); q(c, 818, 222, 18, 3, '#1c2a30');
  // top antenna panels + lightning rod
  for (const px of [836, 846, 856]) { rrect(c, px, 122, 8, 44, 3); c.fillStyle = '#16232a'; c.fill(); q(c, px, 122, 8, 4, 'rgba(160,186,196,0.3)'); }
  ln(c, 848, 110, 848, 82, '#0a0f12', 3.4);
  // beacon housings (lamps lit live)
  q(c, 840, 107, 16, 7, '#070b0e'); q(c, 842, 240, 16, 7, '#070b0e'); q(c, 842, 360, 12, 6, '#070b0e');
  // guy wires + anchors
  ln(c, 826, 440, 600, 704, 'rgba(150,175,185,0.34)', 1.8); ln(c, 870, 440, 1120, 648, 'rgba(150,175,185,0.34)', 1.8);
  ln(c, 820, 520, 640, 690, 'rgba(150,175,185,0.28)', 1.6); ln(c, 876, 520, 1080, 642, 'rgba(150,175,185,0.28)', 1.6);
  q(c, 592, 696, 20, 14, '#141c20'); q(c, 1112, 640, 20, 14, '#141c20'); q(c, 632, 684, 16, 12, '#10181c'); q(c, 1072, 636, 16, 12, '#10181c');

  // equipment hut on the crest (right of the mast)
  pl(c, [[896, 566], [920, 540], [1050, 540], [1050, 566]], '#0b1114');
  ln(c, 896, 566, 920, 540, 'rgba(150,180,192,0.35)', 2); ln(c, 920, 540, 1050, 540, 'rgba(150,180,192,0.35)', 2);
  q(c, 904, 566, 140, 68, '#121b20'); q(c, 1036, 566, 14, 68, '#0c1418');
  q(c, 1018, 508, 10, 34, '#0d1418'); q(c, 1014, 504, 18, 6, '#0a1014');
  q(c, 908, 590, 26, 44, '#070b0d'); q(c, 930, 612, 4, 4, '#1f2c32');
  // window: frame, warm glass, figure at a desk with headphones (back view, no face)
  q(c, 956, 576, 58, 38, '#0a0e10');
  c.fillStyle = grad(c, 0, 579, 0, 611, [[0, '#f0be64'], [0.6, '#d79a36'], [1, '#b07f2e']]); c.fillRect(959, 579, 52, 32);
  q(c, 968, 596, 30, 15, '#3a2a14');
  el(c, 983, 590, 7.5, 8, '#34250f');
  c.strokeStyle = '#2a1d0c'; c.lineWidth = 2.4; c.beginPath(); c.arc(983, 590, 9, Math.PI * 1.05, Math.PI * 1.95); c.stroke();
  q(c, 959, 594, 52, 2.4, 'rgba(10,14,16,0.5)');
  q(c, 983, 579, 3, 32, '#0a0e10');
  // window halo + light spill on the slope
  glow(c, 985, 596, 130, 110, '224,170,90', 0.22);
  pl(c, [[956, 614], [1014, 614], [1052, 664], [936, 664]], grad(c, 0, 614, 0, 664, [[0, 'rgba(224,170,90,0.18)'], [1, 'rgba(224,170,90,0.02)']]));
  el(c, 994, 654, 76, 15, 'rgba(224,170,90,0.18)');
  // conduit from the mast base to the hut
  ln(c, 846, 594, 870, 604, '#0b1114', 4); ln(c, 870, 604, 904, 624, '#0b1114', 4);

  // bottom dark band for the lockup text
  c.fillStyle = grad(c, 0, 906, 0, 1000, [[0, 'rgba(5,8,10,0)'], [0.55, 'rgba(5,8,10,0.72)'], [1, 'rgba(5,8,10,0.94)']]);
  c.fillRect(0, 906, DW, 94);
  vig(c, 0.5, 830, 430);
}

function drawTowerDyn(c, t, p) {
  // top beacon pulse (2.4 s cycle); mid + platform beacons steady low
  const a1 = Math.pow(Math.max(0, Math.sin(t * TAU / 2.4)), 4);
  glow(c, 848, 112, 62, 62, '214,74,56', 0.22 + 0.42 * a1);
  el(c, 848, 111, 4.6, 4.6, 'rgba(242,116,86,' + (0.55 + 0.45 * a1).toFixed(3) + ')');
  el(c, 848, 243, 3.6, 3.6, 'rgba(226,100,74,0.75)'); glow(c, 848, 243, 26, 26, '214,74,56', 0.2);
  el(c, 848, 363, 2.8, 2.8, 'rgba(226,100,74,0.55)');
  // slow cloud veil across the moon
  el(c, 952 + Math.sin(t * 0.15) * 26, 214, 112, 20, 'rgba(10,17,21,0.42)');
  el(c, 862 + Math.sin(t * 0.12 + 2) * 20, 232, 88, 14, 'rgba(10,17,21,0.30)');
  glow(c, 912, 196, 200, 200, '160,178,194', 0.05 + 0.02 * Math.sin(t * 0.7));
  // hut lamp breathing, with a rare flicker
  const lf = 0.9 + 0.06 * Math.sin(t * 2.3) + (Math.sin(t * 13.7) > 0.94 ? -0.25 : 0);
  glow(c, 985, 596, 120, 104, '224,170,90', 0.10 * lf);
  el(c, 985, 654, 74, 15, 'rgba(224,170,90,' + (0.07 * lf).toFixed(3) + ')');
  // dust motes in the spill
  for (let i = 0; i < 5; i++) {
    const ph = fract(t * 0.09 + i * 0.21);
    q(c, 948 + (i * 19) % 62 + Math.sin(t * 0.7 + i) * 5, 616 + ph * 42, 2, 2, 'rgba(232,190,120,' + (0.22 * Math.sin(Math.PI * ph)).toFixed(3) + ')');
  }
  // city lights twinkle in the valley clusters
  for (let i = 0; i < 10; i++) {
    const base = rng(i * 31 + 7);
    const left = i < 5;
    const x = left ? 222 + base() * 240 : 1190 + base() * 300, y = (left ? 718 : 702) + ((i * 47) % 74);
    const a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.7 + i * 2.1));
    q(c, x, y, 2.6, 2.2, 'rgba(226,180,96,' + a.toFixed(2) + ')');
  }
  // high aircraft light crossing slowly, blinking
  const ax = 1240 - t * 20, ay = 330 + Math.sin(t * 0.6) * 6;
  const bl = Math.sin(t * 3.4) > 0 ? 0.85 : 0.12;
  q(c, ax, ay, 3, 3, 'rgba(206,222,226,' + bl.toFixed(2) + ')'); glow(c, ax + 1, ay + 1, 12, 12, '160,190,200', 0.18 * bl);
}

export const MENU_SCENES_2 = [
  { key: 'b_harbour', tag: 'SEALANE', draw(ctx, W, H, t, p) { sceneDraw(ctx, W, H, t, p, 'b_harbour', paintHarbour, drawHarbourDyn, 0.56, 0.5, 1.04); } },
  { key: 'b_subway', tag: 'SHELTER', draw(ctx, W, H, t, p) { sceneDraw(ctx, W, H, t, p, 'b_subway', paintSubway, drawSubwayDyn, 0.5, 0.5, 1.04); } },
  { key: 'b_riot', tag: 'UNREST', draw(ctx, W, H, t, p) { sceneDraw(ctx, W, H, t, p, 'b_riot', paintRiot, drawRiotDyn, 0.5, 0.52, 1.04); } },
  { key: 'b_lab', tag: 'SAMPLE', draw(ctx, W, H, t, p) { sceneDraw(ctx, W, H, t, p, 'b_lab', paintLab, drawLabDyn, 0.53, 0.5, 1.04); } },
  { key: 'b_rural', tag: 'EVACUATION', draw(ctx, W, H, t, p) { sceneDraw(ctx, W, H, t, p, 'b_rural', paintRural, drawRuralDyn, 0.52, 0.53, 1.04); } },
  { key: 'b_tower', tag: 'RELAY', draw(ctx, W, H, t, p) { sceneDraw(ctx, W, H, t, p, 'b_tower', paintTower, drawTowerDyn, 0.5, 0.42, 1.04); } }
];
