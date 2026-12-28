// GLOBAL C2 // V3.0.1 INTRO FILM — nine code-drawn shots for "The Last Normal Morning".
// Every picture is drawn in code on a 2D canvas: no bitmaps, no AI images, no painted letters.
// One light source per shot, flat graphic shapes, layered depth, muted palette (ART-GUIDELINE.md).
// Exports: FILM_KEYS, drawFilmShot(ctx, W, H, key, t, p, opts), drawTitleBackdrop(ctx, W, H, t, opts).
//   ctx is scaled so 1 unit = 1 CSS pixel. t = local seconds since the shot began. p = 0..1 shot progress.
// Static layers are cached per key + size + pixel ratio; moving parts are drawn each frame.

const TAU = Math.PI * 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);

// Palette: near-black, slate, umber, smoke, amber, ember, blood, fog. Muted. No neon.
const P = {
  void: '#07090b', night: '#0b1014', coal: '#11171b', slate: '#161e23', steel: '#222d33', iron: '#2f3b42',
  mist: '#56646a', fog: '#9aa49f', pale: '#c6cdc5', bone: '#d9d6c8', dust: '#8f948a',
  umber: '#241d19', brown: '#382b22', timber: '#4b382a', rust: '#6b3a26', ember: '#c9582a', orange: '#d9792f',
  amber: '#d79a36', gold: '#b07f2e', blood: '#8f2a24', red: '#b23a30', crimson: '#6e1f1c', wine: '#4a1615',
  moss: '#2e3b31', pine: '#1c2a25', olive: '#3d4a3a', teal: '#27414a', dusk: '#22303b', blue: '#2c3f4f', cold: '#7f97a6'
};
// RGB triplets for light pools and fog. Always tied to a visible source.
const G = {
  amber: '215,154,54', fire: '232,130,58', ember: '201,88,42', red: '190,64,50',
  lamp: '224,190,124', cold: '138,166,180', pale: '201,207,196', teal: '96,140,150', head: '255,226,176'
};

function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rr = (r, a, b) => a + r() * (b - a);

function q(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }
function pl(c, pts, col) {
  c.fillStyle = col; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath(); c.fill();
}
function ln(c, x1, y1, x2, y2, col, w, cap) {
  c.strokeStyle = col; c.lineWidth = Math.max(0.5, w || 1.5); c.lineCap = cap || 'butt';
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
}
function el(c, x, y, rx, ry, col, rot) {
  c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); c.fill();
}
function vgrad(c, x0, y0, x1, y1, stops) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const s of stops) g.addColorStop(s[0], s[1]);
  return g;
}
// Light pool from a named source. Low alpha; a pool of light, not a glow effect.
function glow(c, x, y, rx, ry, rgb, a) {
  if (a <= 0.001 || rx <= 0 || ry <= 0) return;
  c.save(); c.translate(x, y); c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
  g.addColorStop(0.45, 'rgba(' + rgb + ',' + (a * 0.34) + ')');
  g.addColorStop(1, 'rgba(' + rgb + ',0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill(); c.restore();
}
function fogBand(c, W, y0, y1, rgb, a) {
  c.fillStyle = vgrad(c, 0, y0, 0, y1, [[0, 'rgba(' + rgb + ',0)'], [0.5, 'rgba(' + rgb + ',' + a + ')'], [1, 'rgba(' + rgb + ',0)']]);
  c.fillRect(0, y0, W, y1 - y0);
}
function windows(c, rng, x, y, cols, rows, cw, ch, gx, gy, litP, dark, lit, litAlt) {
  for (let r = 0; r < rows; r++) for (let j = 0; j < cols; j++) {
    const px = x + j * (cw + gx), py = y + r * (ch + gy);
    const rv = rng();
    let col = dark;
    if (rv < litP) col = rv < litP * 0.22 && litAlt ? litAlt : lit;
    c.fillStyle = col; c.fillRect(px, py, cw, ch);
  }
}
function hazardRect(c, x, y, w, h, c1, c2, step) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = c2; c.fillRect(x, y, w, h);
  c.fillStyle = c1;
  const st = step || Math.max(6, h * 0.9);
  for (let k = -h; k < w + h; k += st * 2) {
    c.beginPath(); c.moveTo(x + k, y + h); c.lineTo(x + k + st, y + h); c.lineTo(x + k + st + h, y); c.lineTo(x + k + h, y); c.closePath(); c.fill();
  }
  c.restore();
}
function seg(c, p1, p2) { c.beginPath(); c.moveTo(p1[0], p1[1]); c.lineTo(p2[0], p2[1]); c.stroke(); }

// Silhouette figure from counted parts: 1 head, 1 torso, 2 arms, 2 legs, 2 feet. No face.
// Real proportions: shoulders about 0.24 h wide, tapered torso, tapered limbs, shoes.
// The deltoid caps are flush with the shoulder line, so the silhouette stays smooth (no shoulder knobs).
// pose: 'stand' | 'walk' | 'run' | 'hunch' | 'cough' | 'aim' | 'sit' | 'crouch'
// opt: { flip, build: 'f', coat, bag, lean, arms: 'hang'|'hold'|'up'|'reach'|'radio'|'torch'|'rifleLow' }
function figure(c, x, gy, h, col, pose, phase, opt) {
  opt = opt || {};
  const flip = opt.flip ? -1 : 1;
  const ph = phase || 0;
  pose = pose || 'stand';
  const fem = opt.build === 'f';
  const shW = fem ? 0.104 : 0.122, chW = fem ? 0.086 : 0.104, waW = fem ? 0.062 : 0.076, hiW = fem ? 0.092 : 0.094;
  const legW = fem ? [0.040, 0.028, 0.030, 0.018] : [0.045, 0.032, 0.035, 0.021];
  const armW = fem ? [0.027, 0.022, 0.021, 0.017] : [0.030, 0.025, 0.023, 0.018];
  const HEAD = fem ? 0.057 : 0.059;
  const SJ = shW - armW[0]; // shoulder joint offset: cap outer edge = shoulder width
  const SD = -0.008;         // shoulder joint v offset: deltoid caps blend into the shoulder line
  // local frame: u = forward along the facing direction, v = height above the ground, both in units of h
  const SX = (u) => x + flip * u * h;
  const SY = (v) => gy - v * h;
  const fill = (pts, colr) => {
    c.fillStyle = colr || col; c.beginPath(); c.moveTo(SX(pts[0][0]), SY(pts[0][1]));
    for (let i = 1; i < pts.length; i++) c.lineTo(SX(pts[i][0]), SY(pts[i][1]));
    c.closePath(); c.fill();
  };
  const circ = (u, v, r, colr) => { c.fillStyle = colr || col; c.beginPath(); c.arc(SX(u), SY(v), Math.max(0.35, r * h), 0, TAU); c.fill(); };
  const bone = (u0, v0, w0, u1, v1, w1) => {
    const dx = u1 - u0, dy = v1 - v0, L = Math.hypot(dx, dy) || 1e-6;
    const nx = -dy / L, ny = dx / L;
    fill([[u0 + nx * w0, v0 + ny * w0], [u1 + nx * w1, v1 + ny * w1], [u1 - nx * w1, v1 - ny * w1], [u0 - nx * w0, v0 - ny * w0]]);
    circ(u0, v0, w0); circ(u1, v1, w1);
  };
  const leg = (hu, hv, ku, kv, au, toe, fw, lift) => {
    lift = lift || 0;
    bone(hu, hv, legW[0] * fw, ku, kv, legW[1] * fw);
    bone(ku, kv, legW[1] * fw, au, 0.070 + lift, legW[2] * fw);
    // shoe resting on the ground (lifted while the leg swings)
    fill([[au - 0.034, lift], [au - 0.038, 0.048 + lift], [au - 0.008, 0.074 + lift], [au + toe * 0.68, 0.044 + lift], [au + toe, 0.024 + lift], [au + toe, lift]]);
  };
  const arm = (su, sv, eu, ev, wu, wv, fw) => {
    fw = fw || 1;
    bone(su, sv, armW[0] * fw, eu, ev, armW[1] * fw);
    bone(eu, ev, armW[1] * fw, wu, wv, armW[2] * fw);
    circ(wu, wv, 0.029 * fw);
  };
  // torso: soft shoulder line, tapered chest / waist / hip, optional coat hem
  const torso = (hx, hy, sx, sy, hemK, hemPad) => {
    const dx = sx - hx, dy = sy - hy;
    const X = (k) => hx + dx * k, Y = (k) => hy + dy * k;
    fill([
      [X(hemK) - (hiW + hemPad), Y(hemK)], [hx - hiW, Y(0)], [X(0.32) - waW, Y(0.32)], [X(0.64) - chW, Y(0.64)],
      [sx - shW, sy + 0.024], [sx - (shW - 0.030), sy + 0.034], [sx - 0.060, sy + 0.024], [sx - 0.037, sy + 0.004],
      [sx + 0.037, sy + 0.004], [sx + 0.060, sy + 0.024], [sx + (shW - 0.030), sy + 0.034], [sx + shW, sy + 0.024],
      [X(0.64) + chW, Y(0.64)], [X(0.32) + waW, Y(0.32)], [hx + hiW, Y(0)], [X(hemK) + (hiW + hemPad), Y(hemK)]
    ]);
  };
  const head = (hu, hv, r) => circ(hu, hv, r || HEAD);
  const bag = (hx, hy) => {
    if (!opt.bag) return;
    const bu = hx - 0.100, bv = hy - 0.030;
    bone(hx - 0.072, hy + 0.270, 0.012, bu - 0.006, bv + 0.170, 0.012);
    fill([[bu - 0.076, bv - 0.072], [bu + 0.044, bv - 0.084], [bu + 0.056, bv - 0.070], [bu + 0.056, bv + 0.084], [bu + 0.042, bv + 0.098], [bu - 0.064, bv + 0.098], [bu - 0.076, bv + 0.084]]);
  };
  // compact carbine from butt (u0, v0) to muzzle (u1, v1)
  const rifle = (u0, v0, u1, v1) => {
    const dx = u1 - u0, dy = v1 - v0, L = Math.hypot(dx, dy) || 1e-6;
    const ux = dx / L, uy = dy / L, px = uy, py = -ux; // p points to the "down" side
    const R = (t0, t1, w, off) => {
      off = off || 0;
      fill([[u0 + ux * L * t0 + px * (off + w), v0 + uy * L * t0 + py * (off + w)], [u0 + ux * L * t1 + px * (off + w), v0 + uy * L * t1 + py * (off + w)],
            [u0 + ux * L * t1 + px * (off - w), v0 + uy * L * t1 + py * (off - w)], [u0 + ux * L * t0 + px * (off - w), v0 + uy * L * t0 + py * (off - w)]]);
    };
    const Q = (t0, t1, d0, d1, slant) => fill([
      [u0 + ux * L * t0 + px * d0, v0 + uy * L * t0 + py * d0], [u0 + ux * L * t1 + px * d0, v0 + uy * L * t1 + py * d0],
      [u0 + ux * L * (t1 + slant) + px * d1, v0 + uy * L * (t1 + slant) + py * d1], [u0 + ux * L * (t0 + slant) + px * d1, v0 + uy * L * (t0 + slant) + py * d1]]);
    R(0.00, 0.20, 0.030, 0); R(0.20, 0.48, 0.033, 0); R(0.48, 0.76, 0.024, 0); R(0.76, 0.95, 0.011, 0); R(0.95, 1.00, 0.018, 0);
    R(0.28, 0.42, 0.013, -0.046); R(0.33, 0.37, 0.009, -0.062);
    Q(0.335, 0.425, 0.030, 0.116, -0.020); Q(0.190, 0.272, 0.030, 0.092, 0.024);
  };
  const hemK = opt.coat ? -0.16 : -0.03, hemPad = opt.coat ? 0.020 : 0.004;

  if (pose === 'sit') {
    const hx = 0, hy = 0.26, sx = 0.015, sy = 0.555, sv = sy - SD;
    bag(hx, hy);
    leg(-0.035, hy, 0.150, 0.272, 0.165, 0.100, 0.94);
    leg(0.045, hy, 0.175, 0.284, 0.190, 0.102, 1);
    torso(hx, hy, sx, sy, hemK, hemPad);
    bone(sx + 0.002, sy - 0.006, 0.034, 0.024, 0.628, 0.032);
    head(0.028, sy + 0.118, HEAD - 0.002);
    arm(sx - SJ, sv, sx - 0.005, 0.430, 0.128, 0.300, 0.94);
    arm(sx + SJ, sv, sx + 0.095, 0.425, 0.180, 0.296, 1);
    return;
  }
  if (pose === 'crouch') {
    const hx = 0, hy = 0.31, sx = 0.070, sy = 0.600, sv = sy - SD;
    bag(hx, hy);
    leg(-0.045, 0.305, 0.020, 0.170, -0.072, 0.095, 0.94);
    leg(0.045, 0.305, 0.135, 0.325, 0.120, 0.102, 1);
    torso(hx, hy, sx, sy, hemK, hemPad);
    bone(sx + 0.002, sy - 0.006, 0.034, sx + 0.018, 0.672, 0.032);
    head(sx + 0.022, sy + 0.118, HEAD - 0.003);
    arm(sx - SJ, sv, sx - 0.065, 0.488, 0.052, 0.362, 0.94);
    arm(sx + SJ, sv, sx + 0.135, 0.490, 0.240, 0.365, 1);
    return;
  }
  if (pose === 'aim') {
    const hx = 0, hy = 0.495, sx = 0.035, sy = 0.795, sv = sy - SD;
    bag(hx, hy);
    leg(-0.048, 0.490, -0.078, 0.278, -0.108, 0.092, 0.95);
    leg(0.048, 0.490, 0.086, 0.278, 0.108, 0.102, 1);
    torso(hx, hy, sx, sy, opt.coat ? hemK : -0.03, opt.coat ? hemPad : 0.004);
    bone(sx + 0.012, sy - 0.006, 0.034, 0.064, 0.870, 0.032);
    head(0.070, 0.912);
    // rifle shouldered: butt at the shoulder pocket, muzzle 0.5 h ahead
    rifle(sx - 0.085, 0.785, sx + 0.410, 0.792);
    // trigger arm and support arm, hands on the weapon
    arm(sx - SJ, sv, sx - 0.040, 0.690, sx + 0.0425, 0.748, 0.96);
    arm(sx + SJ, sv, sx + 0.160, 0.668, sx + 0.222, 0.768, 1);
    return;
  }
  if (pose === 'cough') {
    const hx = -0.020, hy = 0.490, sx = 0.090, sy = 0.755, sv = sy - SD;
    bag(hx, hy);
    leg(-0.070, 0.485, -0.056, 0.278, -0.086, 0.092, 0.95);
    leg(0.014, 0.485, 0.076, 0.278, 0.058, 0.102, 1);
    torso(hx, hy, sx, sy, opt.coat ? -0.15 : -0.03, opt.coat ? hemPad : 0.004);
    bone(0.104, sy - 0.010, 0.034, 0.150, 0.826, 0.032);
    head(0.178, 0.862, 0.058);
    // near arm: elbow down and out, forearm up, hand at the mouth; far arm hangs behind the back
    arm(sx - SJ, sv, sx - 0.115, 0.610, sx - 0.104, 0.452, 0.95);
    arm(sx + SJ, sv, 0.268, 0.690, 0.212, 0.822, 1);
    return;
  }
  if (pose === 'hunch') {
    const hx = -0.035, hy = 0.475, sx = 0.125, sy = 0.735, sv = sy - SD;
    bag(hx, hy);
    leg(-0.078, 0.470, -0.048, 0.272, -0.115, 0.090, 0.95);
    leg(0.008, 0.470, 0.072, 0.272, 0.040, 0.102, 1);
    torso(hx, hy, sx, sy, opt.coat ? -0.15 : -0.03, opt.coat ? hemPad : 0.004);
    bone(sx + 0.012, sy - 0.010, 0.034, sx + 0.056, 0.778, 0.030);
    head(0.205, 0.812, 0.058);
    arm(sx - SJ, sv, sx - 0.059, 0.603, sx - 0.031, 0.452, 0.95);
    if (opt.arms === 'reach') arm(sx + SJ, sv, sx + 0.215, 0.735, sx + 0.345, 0.745, 1);
    else arm(sx + SJ, sv, sx + 0.155, 0.606, sx + 0.175, 0.452, 1);
    return;
  }

  // stand / walk / run
  const isWalk = pose === 'walk', isRun = pose === 'run';
  const a = ph * TAU;
  let hx = 0, hy = 0.50, sx = 0.006 + (opt.lean || 0) * 0.30, sy = 0.80;
  if (isWalk) { hy = 0.496; sx = 0.026; }
  if (isRun) { hy = 0.490; sx = 0.072; sy = 0.790; }
  bag(hx, hy);
  const liftF = (isWalk || isRun) ? (isRun ? 0.115 : 0.050) * Math.max(0, Math.sin(a)) : 0;
  const liftB = (isWalk || isRun) ? (isRun ? 0.115 : 0.050) * Math.max(0, Math.sin(a + Math.PI)) : 0;
  if (isWalk || isRun) {
    const A = isRun ? 0.150 : 0.092, kb = isRun ? 0.295 : 0.278, kA = isRun ? 0.055 : 0.020, kF = isRun ? 0.050 : 0.036, kS = isRun ? 0.045 : 0.030;
    const auF = 0.046 + A * Math.cos(a) + (isRun ? 0.02 : 0.008), auB = -0.046 + A * Math.cos(a + Math.PI) - (isRun ? 0.02 : 0.008);
    const knF = lerp(0.046, auF, isRun ? 0.55 : 0.52) + kF + kS * Math.max(0, Math.sin(a)), knB = lerp(-0.046, auB, isRun ? 0.55 : 0.52) + kF * 0.8 + kS * Math.max(0, Math.sin(a + Math.PI));
    leg(-0.046, hy - 0.006, knB, kb + kA * Math.max(0, Math.sin(a + Math.PI)), auB, 0.094, 0.95, liftB);
    leg(0.046, hy - 0.006, knF, kb + kA * Math.max(0, Math.sin(a)), auF, 0.102, 1, liftF);
  } else {
    leg(-0.048, hy - 0.006, -0.060, 0.278, -0.064, 0.095, 0.95);
    leg(0.048, hy - 0.006, 0.054, 0.278, 0.050, 0.104, 1);
  }
  torso(hx, hy, sx, sy, hemK, hemPad);
  {
    const hdU = sx + (isRun ? 0.030 : isWalk ? 0.012 : 0.014), hdV = sy + 0.118;
    bone(sx + 0.003, sy - 0.006, 0.034, hdU - 0.004, hdV - 0.052, 0.032);
    head(hdU, hdV, HEAD);
  }
  const S0x = sx - SJ, S1x = sx + SJ, sv = sy - SD;
  if (isRun) {
    const sw = 0.085 * Math.cos(a);
    arm(S0x, sv, sx - 0.085 + sw * 0.55, 0.650, sx + 0.000 + sw * 1.15, 0.680, 0.95);
    arm(S1x, sv, sx + 0.075 - sw * 0.55, 0.660, sx + 0.195 - sw * 1.15, 0.692, 1);
  } else if (isWalk) {
    const sw = 0.075 * Math.cos(a);
    arm(S0x, sv, S0x - 0.006 + sw * 0.45, 0.640, S0x + 0.004 + sw + 0.030, 0.480, 0.95);
    arm(S1x, sv, S1x + 0.006 - sw * 0.45, 0.642, S1x + 0.018 - sw, 0.480, 1);
  } else {
    const ao = opt.arms || 'hang';
    if (ao === 'up') {
      arm(S0x, sv, S0x - 0.026, 0.975, S0x - 0.020, 1.085, 0.95);
      arm(S1x, sv, S1x + 0.026, 0.975, S1x + 0.020, 1.085, 1);
    } else if (ao === 'reach') {
      arm(S0x, sv, S0x - 0.008, 0.642, S0x + 0.004, 0.478, 0.95);
      arm(S1x, sv, S1x + 0.110, 0.800, S1x + 0.220, 0.806, 1);
    } else if (ao === 'hold') {
      // both forearms come forward, hands together in front of the chest (holding a phone / ticket)
      arm(S0x, sv, sx - 0.086, 0.612, sx + 0.150, 0.660, 0.95);
      arm(S1x, sv, S1x + 0.008, 0.612, sx + 0.165, 0.672, 1);
    } else if (ao === 'radio') {
      arm(S0x, sv, S0x - 0.008, 0.642, S0x + 0.004, 0.478, 0.95);
      fill([[sx + 0.048, 0.838], [sx + 0.088, 0.838], [sx + 0.088, 0.926], [sx + 0.048, 0.926]]);
      bone(sx + 0.080, 0.926, 0.006, sx + 0.092, 1.000, 0.004);
      arm(S1x, sv, sx + 0.192, 0.742, sx + 0.098, 0.884, 1);
    } else if (ao === 'torch') {
      arm(S0x, sv, S0x - 0.008, 0.642, S0x + 0.004, 0.478, 0.95);
      arm(S1x, sv, sx + 0.162, 0.706, sx + 0.246, 0.772, 1);
      fill([[sx + 0.226, 0.750], [sx + 0.294, 0.766], [sx + 0.289, 0.794], [sx + 0.221, 0.778]]);
      circ(sx + 0.298, 0.782, 0.016, '#e8f2ee');
      fill([[sx + 0.305, 0.768], [sx + 0.70, 0.860], [sx + 0.70, 0.702], [sx + 0.305, 0.796]], 'rgba(198,216,220,0.09)');
      glow(c, SX(sx + 0.309), SY(0.782), 0.24 * h, 0.19 * h, G.cold, 0.40);
    } else if (ao === 'rifleLow') {
      rifle(sx - 0.025, 0.690, sx + 0.405, 0.435);
      arm(S0x, sv, sx + 0.008, 0.705, sx + 0.086, 0.630, 0.95);
      arm(S1x, sv, sx + 0.172, 0.650, sx + 0.244, 0.538, 1);
    } else {
      arm(S0x, sv, S0x - 0.008, 0.642, S0x + 0.004, 0.478, 0.95);
      arm(S1x, sv, S1x + 0.010, 0.642, S1x + 0.014, 0.478, 1);
    }
  }
}

function vignette(c, W, H, a) {
  const g = c.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.28, W * 0.5, H * 0.48, Math.max(W, H) * 0.74);
  g.addColorStop(0, 'rgba(4,6,8,0)'); g.addColorStop(0.62, 'rgba(4,6,8,' + (a * 0.22) + ')'); g.addColorStop(1, 'rgba(4,6,8,' + a + ')');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
}

/* ── shared layout helpers ─────────────────────────────────────────── */
// Side-view canvas-covered truck, faces right. cx = centre, gy = ground line, len = overall length.
// Every height is a fraction of len, so the truck keeps its shape in portrait and landscape.
function drawTruck(c, cx, gy, len, rot, col, hi, dim) {
  const x0 = cx - len * 0.5;
  const X = (u) => x0 + len * u, Y = (v) => gy - len * v;
  const da = dim == null ? 1 : dim;
  c.save();
  if (dim != null) c.globalAlpha = dim;
  const P = (pts) => pts.map((p) => [X(p[0]), Y(p[1])]);
  const box = (u0, v0, u1, v1, colr) => { c.fillStyle = colr; c.fillRect(X(u0), Y(v1), (u1 - u0) * len, (v1 - v0) * len); };
  // ground shadow
  el(c, cx, gy - len * 0.004, len * 0.49, len * 0.040, 'rgba(3,5,7,0.62)');
  // chassis rail + under-bed tank
  box(0.02, 0.125, 0.985, 0.170, '#070b0e');
  box(0.285, 0.072, 0.470, 0.130, '#0c1418');
  box(0.012, 0.070, 0.030, 0.155, '#06090c');
  // canvas-covered cargo bed
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(X(0.030), Y(0.185)); c.lineTo(X(0.030), Y(0.560));
  c.quadraticCurveTo(X(0.042), Y(0.632), X(0.145), Y(0.638));
  c.lineTo(X(0.578), Y(0.638));
  c.quadraticCurveTo(X(0.680), Y(0.632), X(0.692), Y(0.560));
  c.lineTo(X(0.692), Y(0.185)); c.closePath(); c.fill();
  // canvas hoops, seams and the top edge catching the street lamps
  c.strokeStyle = hi; c.lineWidth = Math.max(1, len * 0.006);
  c.globalAlpha = da * 0.28;
  const hoops = [[0.105, 0.600], [0.250, 0.618], [0.395, 0.624], [0.540, 0.618], [0.655, 0.600]];
  for (const h of hoops) { c.beginPath(); c.moveTo(X(h[0]), Y(0.225)); c.lineTo(X(h[0]), Y(h[1])); c.stroke(); }
  c.globalAlpha = da * 0.20;
  c.beginPath(); c.moveTo(X(0.052), Y(0.430)); c.lineTo(X(0.672), Y(0.430)); c.stroke();
  c.globalAlpha = da * 0.42; c.lineWidth = Math.max(1, len * 0.006);
  c.beginPath(); c.moveTo(X(0.080), Y(0.606)); c.quadraticCurveTo(X(0.36), Y(0.642), X(0.642), Y(0.606)); c.stroke();
  // cab
  c.globalAlpha = da; c.fillStyle = col;
  c.beginPath();
  c.moveTo(X(0.705), Y(0.185)); c.lineTo(X(0.705), Y(0.556)); c.lineTo(X(0.858), Y(0.562));
  c.lineTo(X(0.918), Y(0.420)); c.lineTo(X(0.975), Y(0.392)); c.lineTo(X(0.992), Y(0.300));
  c.lineTo(X(0.985), Y(0.172)); c.closePath(); c.fill();
  // cab side window + door seam
  pl(c, P([[0.742, 0.520], [0.832, 0.524], [0.866, 0.432], [0.742, 0.432]]), '#0a1317');
  c.strokeStyle = 'rgba(6,10,12,0.7)'; c.lineWidth = Math.max(1, len * 0.005);
  c.beginPath(); c.moveTo(X(0.730), Y(0.228)); c.lineTo(X(0.730), Y(0.548)); c.stroke();
  // exhaust stack behind the cab
  box(0.688, 0.300, 0.706, 0.655, '#070c0f');
  // cab roof and nose edge catching the lamps
  c.strokeStyle = hi; c.globalAlpha = da * 0.45; c.lineWidth = Math.max(1, len * 0.006); c.lineCap = 'round';
  c.beginPath(); c.moveTo(X(0.722), Y(0.556)); c.lineTo(X(0.858), Y(0.562)); c.lineTo(X(0.916), Y(0.424)); c.stroke();
  c.globalAlpha = da; c.lineCap = 'butt';
  // wheel wells, fender lips, tyres with solid hubs
  const r = len * 0.094;
  for (const wu of [0.205, 0.765]) {
    const wx = X(wu), wy = gy - r;
    c.fillStyle = '#04070a'; c.beginPath(); c.arc(wx, wy, r * 1.26, 0, TAU); c.fill();
    c.strokeStyle = col; c.lineWidth = Math.max(1.5, len * 0.018);
    c.beginPath(); c.arc(wx, wy, r * 1.30, Math.PI * 1.06, Math.PI * 1.94); c.stroke();
    el(c, wx, wy, r, r, '#05080a');
    el(c, wx, wy, r * 0.72, r * 0.72, '#0d1418');
    el(c, wx, wy, r * 0.46, r * 0.46, '#2a383e');
    el(c, wx, wy, r * 0.16, r * 0.16, '#0a1014');
    c.save(); c.translate(wx, wy); c.rotate(rot); c.strokeStyle = hi; c.globalAlpha = da * 0.42; c.lineWidth = Math.max(1, r * 0.13);
    c.beginPath();
    for (let k = 0; k < 3; k++) { const an = k * TAU / 3 + 0.3; c.moveTo(Math.cos(an) * r * 0.20, Math.sin(an) * r * 0.20); c.lineTo(Math.cos(an) * r * 0.42, Math.sin(an) * r * 0.42); }
    c.stroke(); c.restore(); c.globalAlpha = da;
  }
  // front bumper, headlight, tail light
  box(0.945, 0.128, 1.000, 0.172, '#0a1014');
  glow(c, X(0.985), Y(0.328), len * 0.11, len * 0.075, G.lamp, 0.42 * da);
  el(c, X(0.980), Y(0.326), len * 0.014, len * 0.016, '#ffe3ae');
  el(c, X(0.026), Y(0.255), len * 0.012, len * 0.012, '#d75a3c');
  c.restore();
}

// Rear view of a car (brake lights toward the viewer). cx = centre, baseY = tyre line, s = width.
function drawCarRear(c, cx, baseY, s, body, glass, brake, rimA) {
  const h = s * 0.66;
  el(c, cx, baseY, s * 0.54, s * 0.09, 'rgba(3,5,7,0.55)');
  // body
  pl(c, [[cx - s * 0.50, baseY - h * 0.15], [cx - s * 0.48, baseY - h * 0.58], [cx - s * 0.34, baseY - h * 0.64], [cx - s * 0.25, baseY - h * 0.98], [cx + s * 0.25, baseY - h * 0.98], [cx + s * 0.34, baseY - h * 0.64], [cx + s * 0.48, baseY - h * 0.58], [cx + s * 0.50, baseY - h * 0.15]], body);
  // rear glass
  pl(c, [[cx - s * 0.27, baseY - h * 0.62], [cx - s * 0.20, baseY - h * 0.90], [cx + s * 0.20, baseY - h * 0.90], [cx + s * 0.27, baseY - h * 0.62]], glass);
  // roof rim light
  c.strokeStyle = 'rgba(' + G.cold + ',' + (0.22 + rimA * 0.25).toFixed(3) + ')'; c.lineWidth = Math.max(1, s * 0.012);
  c.beginPath(); c.moveTo(cx - s * 0.24, baseY - h * 0.97); c.lineTo(cx + s * 0.24, baseY - h * 0.97); c.stroke();
  // bumper + wheels
  q(c, cx - s * 0.50, baseY - h * 0.16, s, h * 0.10, '#070b0e');
  q(c, cx - s * 0.46, baseY - h * 0.07, s * 0.16, h * 0.07, '#05080a');
  q(c, cx + s * 0.30, baseY - h * 0.07, s * 0.16, h * 0.07, '#05080a');
  // tail lights
  const tw = s * 0.10, th = h * 0.085, ty = baseY - h * 0.46;
  for (const sx of [-1, 1]) {
    const lx = cx + sx * s * 0.40 - tw / 2;
    glow(c, lx + tw / 2, ty + th / 2, s * 0.16, s * 0.11, G.red, 0.55 * brake);
    q(c, lx, ty, tw, th, brake > 0.6 ? '#e8604a' : '#a83428');
  }
}

/* ── shared units: portrait phones crop the sides, so sizes never mix W and H ── */
const isPort = (W, H) => W < H * 0.8;

/* hospital ambulance (side view, nose to the right): one unit = van length, so it never stretches */
function ambGeom(W, H) {
  const P = isPort(W, H);
  const len = P ? W * 0.435 : Math.min(W * 0.30, H * 0.56);
  const x0 = P ? W * 0.040 : W * 0.065;
  const gy = H * 0.742;
  return { x0, len, gy, hh: len * 0.44, roof: gy - len * 0.44 };
}
function drawAmbulance(c, W, H) {
  const v = ambGeom(W, H), x0 = v.x0, L = v.len, gy = v.gy;
  const X = (u) => x0 + L * u, Y = (h) => gy - L * h;
  const col = '#1b282e';
  // soft ground shadow
  el(c, X(0.50), gy, L * 0.53, L * 0.042, 'rgba(3,5,7,0.62)');
  // one continuous van body: box module + cab (slightly lower roof), raked windscreen, short bonnet, nose
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(X(0.010), Y(0.135)); c.lineTo(X(0.010), Y(0.405)); c.quadraticCurveTo(X(0.012), Y(0.428), X(0.045), Y(0.430));
  c.lineTo(X(0.660), Y(0.432)); c.lineTo(X(0.732), Y(0.426));
  c.quadraticCurveTo(X(0.752), Y(0.422), X(0.766), Y(0.396));
  c.lineTo(X(0.850), Y(0.262));
  c.lineTo(X(0.952), Y(0.240)); c.quadraticCurveTo(X(0.984), Y(0.234), X(0.990), Y(0.192));
  c.lineTo(X(0.990), Y(0.135)); c.closePath(); c.fill();
  // lower body shade
  q(c, X(0.010), Y(0.195), L * 0.985, L * 0.060, 'rgba(6,10,12,0.22)');
  // rear door seam, cab/box joint seam, cab door seam
  q(c, X(0.352), Y(0.405), Math.max(1, L * 0.008), L * 0.255, 'rgba(6,10,12,0.65)');
  q(c, X(0.655), Y(0.420), Math.max(1, L * 0.005), L * 0.285, 'rgba(6,10,12,0.50)');
  q(c, X(0.666), Y(0.150), Math.max(1, L * 0.005), L * 0.240, 'rgba(6,10,12,0.35)');
  // side stripe: box module, then cab door
  q(c, X(0.022), Y(0.262), L * 0.622, L * 0.036, 'rgba(201,207,196,0.22)');
  q(c, X(0.676), Y(0.262), L * 0.262, L * 0.030, 'rgba(201,207,196,0.17)');
  // roof rim light: box roof, then the slightly lower cab roof
  q(c, X(0.042), Y(0.434), L * 0.618, Math.max(1.5, L * 0.012), 'rgba(160,186,196,0.30)');
  q(c, X(0.660), Y(0.427), L * 0.085, Math.max(1.2, L * 0.010), 'rgba(160,186,196,0.22)');
  // cab side window: inset in the door, front edge follows the windscreen rake, plus a cool reflection
  pl(c, [[X(0.676), Y(0.386)], [X(0.742), Y(0.382)], [X(0.806), Y(0.288)], [X(0.676), Y(0.288)]], '#0a1216');
  ln(c, X(0.684), Y(0.376), X(0.736), Y(0.373), 'rgba(150,180,190,0.30)', Math.max(1, L * 0.008));
  // door handle
  q(c, X(0.692), Y(0.276), L * 0.034, L * 0.010, 'rgba(150,170,176,0.30)');
  // raked windscreen: slanted glass band just inside the front slope, with a pale reflection
  pl(c, [[X(0.7392), Y(0.3596)], [X(0.7678), Y(0.3778)], [X(0.8375), Y(0.2687)], [X(0.8089), Y(0.2505)]], '#0a1216');
  ln(c, X(0.757), Y(0.371), X(0.826), Y(0.262), 'rgba(150,180,190,0.26)', Math.max(1, L * 0.007));
  // mirror stalk by the A-pillar, roof light-bar housing (coloured blocks are drawn with the strobe)
  q(c, X(0.756), Y(0.384), L * 0.020, L * 0.026, '#0a1014');
  q(c, X(0.646), Y(0.470), L * 0.114, L * 0.040, '#0a1014');
  // bumpers + grille bar
  q(c, X(0.950), Y(0.162), L * 0.050, L * 0.045, '#0a1014');
  q(c, X(0.000), Y(0.152), L * 0.030, L * 0.042, '#0a1014');
  q(c, X(0.960), Y(0.214), L * 0.030, L * 0.024, '#0d161a');
  // wheel wells, arches, solid tyres with hubs
  const r = L * 0.086;
  for (const wu of [0.200, 0.790]) {
    const wx = X(wu), wy = gy - r;
    c.fillStyle = '#05080a'; c.beginPath(); c.arc(wx, wy, r * 1.30, 0, TAU); c.fill();
    c.strokeStyle = col; c.lineWidth = Math.max(1.5, L * 0.018);
    c.beginPath(); c.arc(wx, wy, r * 1.33, Math.PI * 1.06, Math.PI * 1.94); c.stroke();
    el(c, wx, wy, r, r, '#04070a');
    el(c, wx, wy, r * 0.56, r * 0.56, '#253238');
    el(c, wx, wy, r * 0.20, r * 0.20, '#0c1317');
  }
}

/* stalled sedan (side view, nose to the right): one unit = car length */
function sedanGeom(W, H) {
  const P = isPort(W, H);
  // portrait: the rear of the car sits partly off the left edge and the length is sized against the figure,
  // so the car never reads as a toy next to the person
  const len = P ? W * 0.62 : Math.min(W * 0.385, H * 0.68);
  const x0 = P ? -W * 0.085 : W * 0.055;
  const gy = P ? H * 0.772 : H * 0.756;
  return { x0, len, gy, P };
}
function drawSedanSide(c, W, H) {
  const v = sedanGeom(W, H), x0 = v.x0, L = v.len, gy = v.gy;
  const X = (u) => x0 + L * u, Y = (h) => gy - L * h;
  const P2 = (pts) => pts.map((p) => [X(p[0]), Y(p[1])]);
  const col = '#0a1014';
  // ground shadow
  el(c, X(0.50), gy + L * 0.014, L * 0.51, L * 0.040, 'rgba(2,4,6,0.72)');
  // body
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(X(0.014), Y(0.085)); c.lineTo(X(0.004), Y(0.175)); c.lineTo(X(0.022), Y(0.262));
  c.lineTo(X(0.238), Y(0.292)); c.lineTo(X(0.352), Y(0.372)); c.lineTo(X(0.600), Y(0.372));
  c.lineTo(X(0.762), Y(0.288)); c.lineTo(X(0.940), Y(0.252)); c.lineTo(X(0.992), Y(0.195));
  c.lineTo(X(0.984), Y(0.085)); c.closePath(); c.fill();
  // side windows
  pl(c, P2([[0.262, 0.290], [0.352, 0.352], [0.458, 0.352], [0.458, 0.290]]), '#060b0e');
  pl(c, P2([[0.480, 0.290], [0.480, 0.352], [0.588, 0.352], [0.710, 0.290]]), '#060b0e');
  // cold rim light along the roof and bonnet
  c.strokeStyle = 'rgba(140,166,178,0.30)'; c.lineWidth = Math.max(1.2, L * 0.008); c.lineCap = 'round';
  c.beginPath(); c.moveTo(X(0.362), Y(0.369)); c.lineTo(X(0.592), Y(0.369)); c.stroke();
  c.strokeStyle = 'rgba(140,166,178,0.20)';
  c.beginPath(); c.moveTo(X(0.778), Y(0.287)); c.lineTo(X(0.930), Y(0.256)); c.stroke();
  // door seams + handles
  c.strokeStyle = 'rgba(4,7,9,0.8)'; c.lineWidth = Math.max(1, L * 0.006); c.lineCap = 'butt';
  c.beginPath(); c.moveTo(X(0.470), Y(0.288)); c.lineTo(X(0.474), Y(0.108)); c.stroke();
  c.beginPath(); c.moveTo(X(0.700), Y(0.284)); c.lineTo(X(0.708), Y(0.118)); c.stroke();
  q(c, X(0.395), Y(0.262), L * 0.030, L * 0.011, 'rgba(140,166,178,0.30)');
  q(c, X(0.585), Y(0.262), L * 0.030, L * 0.011, 'rgba(140,166,178,0.30)');
  // wheel wells, arches, wheels
  const r = L * 0.082;
  for (const wu of [0.212, 0.788]) {
    const wx = X(wu), wy = gy - r;
    c.fillStyle = '#04070a'; c.beginPath(); c.arc(wx, wy, r * 1.28, 0, TAU); c.fill();
    c.strokeStyle = col; c.lineWidth = Math.max(1.4, L * 0.014);
    c.beginPath(); c.arc(wx, wy, r * 1.32, Math.PI * 1.04, Math.PI * 1.96); c.stroke();
    el(c, wx, wy, r, r, '#030608');
    el(c, wx, wy, r * 0.54, r * 0.54, '#1d282d');
    el(c, wx, wy, r * 0.18, r * 0.18, '#0a1115');
    c.strokeStyle = 'rgba(140,166,178,0.28)'; c.lineWidth = Math.max(1, r * 0.12);
    c.beginPath(); c.arc(wx, wy, r * 0.80, Math.PI * 1.12, Math.PI * 1.62); c.stroke();
  }
  // headlamp housing (lens lit by dyn), dead tail lamp
  q(c, X(0.938), Y(0.238), L * 0.046, L * 0.042, '#12202a');
  q(c, X(0.008), Y(0.240), L * 0.026, L * 0.034, '#3a1512');
}

const SHOTS = {
  /* ── 1. DAWN CITY ─────────────────────────────────────────────── */
  dawn_city: {
    cam: { fx: 0.56, fy: 0.56, zoom: 0.055 },
    stat(c, W, H) {
      const hy = H * 0.56, bank = H * 0.575, deck = H * 0.60;
      // sky
      c.fillStyle = vgrad(c, 0, 0, 0, hy, [[0, '#080d12'], [0.45, '#14222b'], [0.78, '#2b3e46'], [1, '#586763']]);
      c.fillRect(0, 0, W, hy + 2);
      // dawn strip + sun glow on the horizon
      const sx = W * 0.60;
      glow(c, sx, hy, W * 0.42, H * 0.17, G.amber, 0.34);
      c.fillStyle = vgrad(c, 0, hy - H * 0.075, 0, hy, [[0, 'rgba(215,154,54,0)'], [0.62, 'rgba(215,154,54,0.55)'], [1, 'rgba(240,180,92,0.92)']]);
      c.fillRect(0, hy - H * 0.075, W, H * 0.075);
      // cloud bars
      const rc = mulberry(1101);
      for (let i = 0; i < 7; i++) {
        q(c, rr(rc, -0.05, 0.95) * W, rr(rc, 0.10, 0.44) * H, rr(rc, 0.10, 0.30) * W, Math.max(2, H * rr(rc, 0.006, 0.013)), 'rgba(9,15,20,0.55)');
      }
      // far skyline on the far bank
      const rf = mulberry(2202);
      c.fillStyle = '#15232a';
      for (let bx = 0; bx < W;) { const bw = rr(rf, 0.022, 0.065) * W, bh = rr(rf, 0.03, 0.105) * H; c.fillRect(bx, bank - bh, bw, bh + 2); bx += bw + rr(rf, 0.002, 0.012) * W; }
      // sparse lit windows in the far skyline
      const rfw = mulberry(2203);
      for (let i = 0; i < 16; i++) q(c, rr(rfw, 0.02, 0.98) * W, bank - rr(rfw, 0.015, 0.085) * H, Math.max(1.5, W * 0.0022), Math.max(1.5, H * 0.004), 'rgba(215,154,54,0.75)');
      // river
      c.fillStyle = vgrad(c, 0, bank, 0, H * 0.72, [[0, '#2c4048'], [0.5, '#1d2e36'], [1, '#0c1519']]);
      c.fillRect(0, bank, W, H * 0.15);
      glow(c, sx, bank + H * 0.03, W * 0.15, H * 0.035, G.amber, 0.38);
      // bridge deck + pylons + arches
      c.fillStyle = '#0b1216';
      c.fillRect(-2, deck, W * 0.90, H * 0.020);
      c.fillStyle = '#111b20';
      c.fillRect(-2, deck - H * 0.006, W * 0.90, H * 0.006);
      for (const px of [0.10, 0.29, 0.48, 0.67, 0.86]) {
        const x = W * px;
        q(c, x - W * 0.008, deck, W * 0.016, H * 0.10, '#0a1115');
        q(c, x - W * 0.011, deck - H * 0.004, W * 0.022, H * 0.008, '#111b20');
      }
      for (const ax of [0.10, 0.29, 0.48, 0.67]) {
        c.strokeStyle = '#0d1418'; c.lineWidth = Math.max(2, H * 0.008);
        c.beginPath(); c.moveTo(W * (ax + 0.03), deck + H * 0.018); c.quadraticCurveTo(W * (ax + 0.095), deck + H * 0.012, W * (ax + 0.16), deck + H * 0.018); c.stroke();
      }
      // left and right mid building clusters framing the view
      const rl = mulberry(3301);
      // left cluster
      q(c, 0, H * 0.34, W * 0.16, H * 0.50, '#0d151a');
      windows(c, rl, W * 0.025, H * 0.37, 3, 7, W * 0.028, H * 0.028, W * 0.026, H * 0.034, 0.14, '#0a1014', '#c08a3c', '#8fa5a8');
      q(c, W * 0.14, H * 0.46, W * 0.11, H * 0.38, '#101a1f');
      windows(c, rl, W * 0.16, H * 0.49, 2, 6, W * 0.028, H * 0.028, W * 0.026, H * 0.034, 0.16, '#0b1115', '#c08a3c', '#8fa5a8');
      q(c, W * 0.085, H * 0.28, W * 0.05, H * 0.08, '#0b1216'); // water tank on left roof
      // right cluster
      q(c, W * 0.79, H * 0.42, W * 0.12, H * 0.42, '#0d151a');
      windows(c, rl, W * 0.805, H * 0.45, 3, 6, W * 0.026, H * 0.028, W * 0.024, H * 0.034, 0.13, '#0a1014', '#c08a3c', '#8fa5a8');
      q(c, W * 0.87, H * 0.35, W * 0.13, H * 0.49, '#0b1217');
      windows(c, rl, W * 0.89, H * 0.39, 3, 8, W * 0.026, H * 0.026, W * 0.024, H * 0.032, 0.12, '#090f13', '#c08a3c', '#8fa5a8');
      q(c, W * 0.90, H * 0.31, W * 0.012, H * 0.045, '#0b1217'); // antenna mast
      // foreground rooftop
      c.fillStyle = vgrad(c, 0, H * 0.80, 0, H, [[0, '#0c1317'], [1, '#06090c']]);
      c.fillRect(0, H * 0.80, W, H * 0.20);
      q(c, 0, H * 0.80, W, H * 0.012, '#1b272d');
      // roof boxes / vents
      q(c, W * 0.05, H * 0.755, W * 0.07, H * 0.045, '#0a1014'); q(c, W * 0.07, H * 0.735, W * 0.03, H * 0.02, '#0c1317');
      q(c, W * 0.24, H * 0.77, W * 0.05, H * 0.03, '#0a1014');
      q(c, W * 0.52, H * 0.765, W * 0.06, H * 0.035, '#0a1014'); q(c, W * 0.54, H * 0.745, W * 0.02, H * 0.02, '#0c1317');
      // water tower silhouette (right of centre)
      const wtx = W * 0.70, roofY = H * 0.80, tankB = H * 0.585, tankT = H * 0.505, tw = W * 0.125;
      c.strokeStyle = '#0a1014'; c.lineCap = 'butt';
      c.lineWidth = Math.max(2, W * 0.006);
      for (const s of [-1, 1]) {
        seg(c, [wtx + s * tw * 0.38, roofY], [wtx + s * tw * 0.34, tankB]);
        seg(c, [wtx + s * tw * 0.16, roofY], [wtx + s * tw * 0.15, tankB]);
      }
      c.lineWidth = Math.max(1.2, W * 0.003);
      seg(c, [wtx - tw * 0.38, roofY], [wtx + tw * 0.15, tankT + H * 0.09]);
      seg(c, [wtx + tw * 0.38, roofY], [wtx - tw * 0.15, tankT + H * 0.09]);
      seg(c, [wtx - tw * 0.37, roofY - H * 0.07], [wtx + tw * 0.37, roofY - H * 0.07]);
      seg(c, [wtx - tw * 0.37, roofY - H * 0.07], [wtx + tw * 0.15, roofY]);
      seg(c, [wtx + tw * 0.37, roofY - H * 0.07], [wtx - tw * 0.15, roofY]);
      // tank + conical roof
      q(c, wtx - tw / 2, tankT, tw, tankB - tankT, '#0a1014');
      pl(c, [[wtx - tw * 0.56, tankT], [wtx, tankT - H * 0.042], [wtx + tw * 0.56, tankT]], '#090f13');
      q(c, wtx - tw / 2, tankB - H * 0.012, tw, H * 0.012, '#111b20');
      q(c, wtx - tw * 0.44, tankT + H * 0.012, W * 0.003, tankB - tankT - H * 0.02, 'rgba(160,186,196,0.22)'); // cold rim line
      // antenna on the left roof
      c.strokeStyle = '#0a1014'; c.lineWidth = Math.max(1.2, W * 0.003);
      seg(c, [W * 0.15, roofY], [W * 0.15, H * 0.52]);
      seg(c, [W * 0.13, H * 0.56], [W * 0.17, H * 0.56]);
      seg(c, [W * 0.135, H * 0.60], [W * 0.165, H * 0.60]);
      seg(c, [W * 0.14, H * 0.64], [W * 0.16, H * 0.64]);
      // sagging wires
      c.strokeStyle = 'rgba(8,13,16,0.9)'; c.lineWidth = Math.max(1, H * 0.0024);
      for (const wy of [0.50, 0.53]) { c.beginPath(); c.moveTo(W * 0.15, H * wy); c.quadraticCurveTo(W * 0.42, H * (wy + 0.075), W * 0.70, H * (wy - 0.045)); c.stroke(); }
      c.beginPath(); c.moveTo(W * 0.70, H * 0.455); c.quadraticCurveTo(W * 0.86, H * 0.52, W, H * 0.47); c.stroke();
    },
    dyn(c, W, H, t) {
      const deck = H * 0.60;
      // river shimmer under the dawn strip
      for (let i = 0; i < 5; i++) {
        const a = 0.16 + 0.16 * Math.sin(t * 1.7 + i * 1.9);
        if (a > 0.03) q(c, W * (0.555 + i * 0.019), H * (0.632 + (i % 2) * 0.013), W * (0.05 - i * 0.006), Math.max(1.5, H * 0.005), 'rgba(232,169,74,' + a.toFixed(3) + ')');
      }
      // commuter train sliding across the bridge
      const adv = easeOut(clamp01(t / 3.2)) * 0.035 + Math.max(0, t - 3.2) * 0.003;
      const carW = W * 0.074, carH = H * 0.040, gap = W * 0.004, n = 4;
      const tx = W * (0.075 + adv), ty = deck - H * 0.005;
      for (let i = 0; i < n; i++) {
        const x = tx + i * (carW + gap);
        q(c, x, ty - carH, carW, carH, '#0d151a');
        q(c, x, ty - carH, carW, Math.max(1, H * 0.004), 'rgba(160,186,196,0.28)');
        for (let j = 0; j < 5; j++) q(c, x + carW * (0.07 + j * 0.178), ty - carH * 0.66, carW * 0.105, carH * 0.32, (i === 1 && j === 2) || (i === 2 && j === 0) ? '#f0cf92' : '#d79a36');
        q(c, x, ty - H * 0.007, carW, H * 0.007, '#070b0e');
      }
      const fx = tx + n * (carW + gap) - gap, fy = ty - carH * 0.42;
      pl(c, [[fx, fy - carH * 0.3], [fx + carW * 0.22, fy - carH * 0.02], [fx + carW * 0.22, fy + carH * 0.02], [fx, fy + carH * 0.3]], '#0b1216');
      glow(c, fx, fy, W * 0.035, H * 0.03, G.lamp, 0.5);
      el(c, fx, fy, Math.max(1.5, W * 0.0035), Math.max(1.5, W * 0.0035), '#ffe6b0');
      // birds lift off the water tower
      const bt = t - 2.05;
      if (bt > 0) {
        c.strokeStyle = '#080d11'; c.lineCap = 'round';
        for (let i = 0; i < 7; i++) {
          const ox = W * (0.66 + (i % 4) * 0.022), oy = H * (0.475 - (i % 3) * 0.012);
          const bx = ox + bt * W * (0.045 + (i % 3) * 0.011) + Math.sin(bt * 2 + i) * W * 0.006;
          const by = oy - bt * H * (0.030 + (i % 2) * 0.008) + Math.cos(bt * 3.1 + i * 1.3) * H * 0.006;
          const s = Math.max(2.5, H * 0.011) * (1 + (i % 3) * 0.12);
          const fl = Math.abs(Math.sin(t * 13 + i * 1.7));
          c.lineWidth = Math.max(1, H * 0.0034);
          c.beginPath(); c.moveTo(bx - s, by - s * fl * 0.75); c.lineTo(bx, by); c.lineTo(bx + s, by - s * fl * 0.75); c.stroke();
        }
      }
    }
  },
  /* ── 2. PLATFORM ──────────────────────────────────────────────── */
  platform: {
    cam: { fx: 0.56, fy: 0.62, zoom: 0.045 },
    stat(c, W, H) {
      // far station wall and roof
      c.fillStyle = vgrad(c, 0, 0, 0, H * 0.66, [[0, '#0c1418'], [0.5, '#152127'], [1, '#1d2b31']]);
      c.fillRect(0, 0, W, H * 0.66);
      // arches along the far wall
      for (let i = 0; i < 5; i++) {
        const ax = W * (0.04 + i * 0.20);
        c.fillStyle = '#0d1519';
        c.beginPath(); c.moveTo(ax, H * 0.62); c.lineTo(ax, H * 0.40); c.quadraticCurveTo(ax + W * 0.07, H * 0.30, ax + W * 0.14, H * 0.40); c.lineTo(ax + W * 0.14, H * 0.62); c.closePath(); c.fill();
        q(c, ax + W * 0.012, H * 0.42, W * 0.006, H * 0.20, '#1c2a30');
      }
      // canopy roof band
      q(c, 0, 0, W, H * 0.115, '#070c0f');
      pl(c, [[0, H * 0.115], [W, H * 0.10], [W, H * 0.125], [0, H * 0.145]], '#111b20');
      q(c, 0, H * 0.142, W, Math.max(2, H * 0.005), '#22323a');
      // canopy posts
      for (const px of [0.56, 0.80]) {
        q(c, W * px - W * 0.007, H * 0.14, W * 0.014, H * 0.53, '#0b1216');
        q(c, W * px - W * 0.011, H * 0.655, W * 0.022, H * 0.02, '#0b1216');
      }
      // hanging lamps + pools
      for (const lx of [0.60, 0.84]) {
        ln(c, W * lx, H * 0.14, W * lx, H * 0.195, '#0b1216', Math.max(1.2, W * 0.0025));
        pl(c, [[W * lx - W * 0.022, H * 0.215], [W * lx - W * 0.010, H * 0.195], [W * lx + W * 0.010, H * 0.195], [W * lx + W * 0.022, H * 0.215]], '#0d1519');
        q(c, W * lx - W * 0.014, H * 0.213, W * 0.028, Math.max(1.5, H * 0.005), '#f0d391');
        glow(c, W * lx, H * 0.22, W * 0.13, H * 0.085, G.lamp, 0.26);
        glow(c, W * lx, H * 0.70, W * 0.16, H * 0.05, G.lamp, 0.15);
      }
      // trackside wall base + rail bed
      q(c, 0, H * 0.615, W, H * 0.045, '#0a1013');
      q(c, 0, H * 0.635, W, Math.max(1.5, H * 0.004), '#3a474d');
      q(c, 0, H * 0.646, W, Math.max(1.5, H * 0.004), '#232e33');
      // platform floor
      c.fillStyle = vgrad(c, 0, H * 0.66, 0, H, [[0, '#1e2a30'], [0.5, '#141d22'], [1, '#0a1013']]);
      c.fillRect(0, H * 0.66, W, H * 0.34);
      // yellow safety line
      q(c, 0, H * 0.672, W, Math.max(2, H * 0.008), 'rgba(215,154,54,0.62)');
      // wear marks on the floor (seeded)
      const rp = mulberry(4101);
      for (let i = 0; i < 26; i++) q(c, rr(rp, 0, 1) * W, H * (0.70 + rr(rp, 0, 0.28)), rr(rp, 0.01, 0.045) * W, Math.max(1, H * 0.002), 'rgba(6,9,11,0.35)');
      // floor tile seams
      c.strokeStyle = 'rgba(6,10,12,0.5)'; c.lineWidth = Math.max(1, H * 0.002);
      for (const fy of [0.74, 0.83, 0.94]) { c.beginPath(); c.moveTo(0, H * fy); c.lineTo(W, H * fy); c.stroke(); }
      for (let i = 0; i < 8; i++) { const x = W * (0.05 + i * 0.14); c.beginPath(); c.moveTo(x, H * 0.66); c.lineTo(x - W * 0.04, H); c.stroke(); }
      // low fog band
      fogBand(c, W, H * 0.50, H * 0.70, '170,178,172', 0.10);
    },
    dyn(c, W, H, t) {
      const P = isPort(W, H);
      // train slides in from the left (own framing in portrait so it never turns into a box)
      const prog = easeOut(clamp01(t / 3.3));
      const front = P ? W * (0.20 + prog * 0.44) : W * (0.085 + prog * 0.21);
      const top = P ? H * 0.405 : H * 0.335, bot = H * 0.615;
      const traH = bot - top, nose = traH * 0.30;
      // body
      c.fillStyle = '#131e24';
      c.beginPath(); c.moveTo(-4, top); c.lineTo(front - nose, top); c.quadraticCurveTo(front - nose * 0.2, top, front, top + nose); c.lineTo(front, bot); c.lineTo(-4, bot); c.closePath(); c.fill();
      // roof highlight from the station lamps
      q(c, 0, top, Math.max(0, front - nose * 0.4), Math.max(2, H * 0.007), 'rgba(150,176,186,0.30)');
      q(c, 0, top + traH * 0.80, Math.max(0, front - nose * 0.25), Math.max(2, H * 0.008), 'rgba(201,207,196,0.16)');
      // nose edge catching the station lamps, so the sloped cab reads against the dark arches behind it
      c.strokeStyle = 'rgba(150,178,186,0.30)'; c.lineWidth = Math.max(1.6, traH * 0.013); c.lineJoin = 'round'; c.lineCap = 'butt';
      c.beginPath(); c.moveTo(front - nose, top); c.quadraticCurveTo(front - nose * 0.2, top, front, top + nose); c.lineTo(front, top + nose + traH * 0.34); c.stroke();
      // underframe skirt
      q(c, 0, bot - traH * 0.10, Math.max(0, front - nose * 0.15), traH * 0.10, '#080d10');
      // windows and doors along the body
      const wW = traH * 0.18, wH = traH * 0.30, y0 = top + traH * 0.30, step = traH * 0.35;
      for (let x = front - nose - wW - traH * 0.12; x > -wW; x -= step) {
        q(c, x, y0, wW, wH, '#d79a36');
        q(c, x, y0, wW, wH * 0.34, 'rgba(255,236,196,0.26)');
        q(c, x, y0, wW * 0.24, wH, 'rgba(70,40,14,0.30)');
        if (x - step * 0.22 > -4) q(c, x - step * 0.26, y0 - traH * 0.05, step * 0.13, wH + traH * 0.36, '#0b1317');
      }
      // cab windscreen set into the sloped nose (inside the body outline): clear cool glass; centre pillar when there is room
      pl(c, [[front - nose * 0.96, top + nose * 0.20], [front - nose * 0.52, top + nose * 0.20], [front - nose * 0.08, top + nose * 0.80], [front - nose * 0.32, top + nose * 0.80]], '#3a5662');
      if (nose >= 48) pl(c, [[front - nose * 0.779, top + nose * 0.20], [front - nose * 0.741, top + nose * 0.20], [front - nose * 0.216, top + nose * 0.80], [front - nose * 0.254, top + nose * 0.80]], '#0c151a');
      // cab door seam just behind the nose
      ln(c, front - nose * 1.04, top + traH * 0.16, front - nose * 1.04, bot - traH * 0.10, 'rgba(8,13,16,0.55)', Math.max(1, traH * 0.012));
      // front skirt
      q(c, 0, bot - traH * 0.07, Math.max(0, front - nose * 0.05), traH * 0.07, '#06090b');
      // headlight + beam cone across the platform
      const lx = front - nose * 0.44, ly = bot - traH * 0.20;
      const ba = 0.20 + 0.025 * Math.sin(t * 6.3);
      c.save();
      c.fillStyle = vgrad(c, lx, ly, W * 0.95, ly, [[0, 'rgba(252,226,170,' + ba.toFixed(3) + ')'], [0.55, 'rgba(232,200,140,' + (ba * 0.45).toFixed(3) + ')'], [1, 'rgba(232,200,140,0)']]);
      c.beginPath(); c.moveTo(lx, ly - H * 0.012); c.lineTo(W * 0.94, ly - H * 0.105); c.lineTo(W * 0.94, ly + H * 0.165); c.lineTo(lx, ly + H * 0.014); c.closePath(); c.fill();
      c.restore();
      glow(c, lx, ly, W * 0.050, H * 0.042, G.head, 0.72);
      el(c, lx, ly, Math.max(2, W * 0.008), Math.max(2, W * 0.008), '#fff0c8');
      // waiting commuters on the right, facing the track (left); sizes stay in proportion in both aspects
      const list = P
        ? [[0.655, 0.732, 0.128, 'stand', { arms: 'hold', flip: -1, coat: true, bag: true }, 0], [0.752, 0.740, 0.134, 'stand', { flip: -1, build: 'f', coat: true }, 0], [0.845, 0.730, 0.126, 'walk', { flip: -1, coat: true }, 1], [0.926, 0.742, 0.131, 'stand', { flip: -1, build: 'f', arms: 'hold' }, 0]]
        : [[0.756, 0.735, 0.238, 'stand', { arms: 'hold', flip: -1, coat: true, bag: true }, 0], [0.826, 0.742, 0.246, 'stand', { flip: -1, build: 'f', coat: true }, 0], [0.893, 0.730, 0.236, 'walk', { flip: -1, coat: true }, 1], [0.958, 0.745, 0.242, 'stand', { flip: -1, build: 'f', arms: 'hold' }, 0]];
      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        figure(c, W * f[0], H * f[1], H * f[2], '#080e11', f[3], f[5] ? t * 1.15 + 0.15 : 0, f[4]);
      }
      // suitcase standing on the floor between the second and third commuter (left of the first one in portrait)
      const chC = H * list[1][2], ssu = chC * 0.30, ssh = chC * 0.44;
      const scx = P ? W * 0.655 - chC * 0.34 : W * 0.860, scy = H * (P ? 0.756 : 0.764);
      q(c, scx - ssu * 0.5, scy - ssh, ssu, ssh, '#0a1115');
      q(c, scx - ssu * 0.5, scy - ssh, ssu, Math.max(1.2, ssh * 0.05), 'rgba(150,170,176,0.32)');
      ln(c, scx - ssu * 0.5, scy - ssh * 0.24, scx + ssu * 0.5, scy - ssh * 0.24, 'rgba(6,10,12,0.8)', Math.max(1, ssh * 0.035));
      // short carry handle sitting on top of the case (low arch, no pole)
      c.strokeStyle = '#0a1115'; c.lineWidth = Math.max(1.4, ssh * 0.085); c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(scx - ssu * 0.19, scy - ssh + 0.5); c.lineTo(scx - ssu * 0.19, scy - ssh - ssh * 0.085); c.lineTo(scx + ssu * 0.19, scy - ssh - ssh * 0.085); c.lineTo(scx + ssu * 0.19, scy - ssh + 0.5); c.stroke();
      // the man who is coughing (foreground, centre; feet on the platform floor, clear of the yellow line)
      const cx = W * (P ? 0.42 : 0.60), cgy = H * (P ? 0.855 : 0.865), ch = H * (P ? 0.195 : 0.300);
      figure(c, cx, cgy, ch * (1 + 0.010 * Math.sin(t * 5.6)), '#070c0f', 'cough', 0, { flip: 1 });
      for (let i = 0; i < 3; i++) {
        const life = (t * 0.85 + i * 0.33) % 1;
        const px = cx + ch * (0.235 + life * 0.15), py = cgy - ch * (0.78 - life * 0.03) + Math.sin(life * 6 + i) * ch * 0.012;
        el(c, px, py, ch * (0.012 + life * 0.03), ch * (0.010 + life * 0.022), 'rgba(190,200,196,' + ((1 - life) * 0.16).toFixed(3) + ')');
      }
      // drifting fog patches
      for (let i = 0; i < 2; i++) {
        const fx = ((t * (0.02 + i * 0.012) + i * 0.5) % 1.3 - 0.15) * W;
        el(c, fx, H * (0.60 + i * 0.045), W * 0.30, H * 0.035, 'rgba(180,188,184,0.045)');
      }
    }
  },

  /* ── 3. HOSPITAL ──────────────────────────────────────────────── */
  hospital: {
    cam: { fx: 0.56, fy: 0.56, zoom: 0.045 },
    stat(c, W, H) {
      const gy = H * 0.725;
      // cold morning sky above the building
      c.fillStyle = vgrad(c, 0, 0, 0, H * 0.14, [[0, '#0d161c'], [1, '#263840']]);
      c.fillRect(0, 0, W, H * 0.14);
      // facade
      c.fillStyle = vgrad(c, 0, H * 0.06, 0, gy, [[0, '#18242a'], [0.5, '#131d22'], [1, '#0d1519']]);
      c.fillRect(0, H * 0.06, W, gy - H * 0.06);
      q(c, 0, H * 0.06, W, H * 0.012, '#26363d');
      c.strokeStyle = 'rgba(7,11,14,0.5)'; c.lineWidth = Math.max(1, W * 0.002);
      for (const px of [0.02, 0.23, 0.44, 0.72, 0.93]) { c.beginPath(); c.moveTo(W * px, H * 0.07); c.lineTo(W * px, gy); c.stroke(); }
      // windows on the wings
      const rw = mulberry(5201);
      windows(c, rw, W * 0.045, H * 0.15, 4, 3, W * 0.052, H * 0.062, W * 0.022, H * 0.03, 0.18, '#0a1115', '#c08a3c', '#8fa8ad');
      windows(c, rw, W * 0.76, H * 0.14, 3, 3, W * 0.048, H * 0.058, W * 0.022, H * 0.03, 0.2, '#0a1115', '#c08a3c', '#8fa8ad');
      // canopy slab + posts
      q(c, W * 0.42, H * 0.30, W * 0.47, H * 0.045, '#0b1115');
      q(c, W * 0.42, H * 0.342, W * 0.47, Math.max(2, H * 0.007), 'rgba(201,212,204,0.35)');
      q(c, W * 0.44, H * 0.345, W * 0.012, gy - H * 0.345, '#0a1014');
      q(c, W * 0.866, H * 0.345, W * 0.012, gy - H * 0.345, '#0a1014');
      q(c, W * 0.42, H * 0.30, W * 0.47, Math.max(1.5, H * 0.004), '#2c3d44');
      // entrance glass wall, lit from inside
      const dx = W * 0.555, dw = W * 0.155, dTop = H * 0.425;
      q(c, dx - W * 0.010, dTop - H * 0.016, dw + W * 0.020, gy - dTop + H * 0.016, '#070c0f');
      c.fillStyle = vgrad(c, 0, dTop, 0, gy, [[0, '#93a9a8'], [0.55, '#b9c8c1'], [1, '#7d9499']]);
      c.fillRect(dx, dTop, dw, gy - dTop);
      // door mullions, one bay slid open
      q(c, dx + dw * 0.47, dTop, dw * 0.055, gy - dTop, '#080d10');
      q(c, dx + dw * 0.245, dTop, W * 0.006, gy - dTop, '#0a1115');
      q(c, dx + dw * 0.75, dTop, W * 0.006, gy - dTop, '#0a1115');
      q(c, dx, dTop + (gy - dTop) * 0.34, dw, Math.max(1.5, H * 0.004), 'rgba(10,16,19,0.55)');
      // hazy interior shapes behind the glass
      q(c, dx + dw * 0.06, dTop + (gy - dTop) * 0.56, dw * 0.20, (gy - dTop) * 0.44, 'rgba(56,74,78,0.20)');
      q(c, dx + dw * 0.80, dTop + (gy - dTop) * 0.52, dw * 0.14, (gy - dTop) * 0.48, 'rgba(56,74,78,0.18)');
      q(c, dx, dTop + (gy - dTop) * 0.78, dw, Math.max(1.5, H * 0.004), 'rgba(56,74,78,0.24)');
      // door frame
      q(c, dx - W * 0.012, dTop - H * 0.02, W * 0.012, gy - dTop + H * 0.02, '#0a1014');
      q(c, dx + dw, dTop - H * 0.02, W * 0.012, gy - dTop + H * 0.02, '#0a1014');
      q(c, dx - W * 0.02, dTop - H * 0.03, dw + W * 0.04, H * 0.016, '#0d1519');
      // forecourt
      c.fillStyle = vgrad(c, 0, gy, 0, H, [[0, '#10181c'], [0.5, '#0b1115'], [1, '#06090c']]);
      c.fillRect(0, gy, W, H - gy);
      q(c, 0, gy, W, Math.max(2, H * 0.006), '#1f2c33');
      // wet light spill from the doors
      c.fillStyle = vgrad(c, 0, gy, 0, H, [[0, 'rgba(176,196,190,0.26)'], [0.6, 'rgba(176,196,190,0.08)'], [1, 'rgba(176,196,190,0)']]);
      c.beginPath(); c.moveTo(dx, gy); c.lineTo(dx + dw, gy); c.lineTo(dx + dw + W * 0.06, H); c.lineTo(dx - W * 0.06, H); c.closePath(); c.fill();
      q(c, dx + dw * 0.12, gy + H * 0.012, dw * 0.5, H * 0.012, 'rgba(214,224,216,0.20)');
      // gurney parked left of the doors
      const gx = W * (isPort(W, H) ? 0.478 : 0.475), gyy = H * 0.705;
      q(c, gx + W * 0.004, gyy - H * 0.014, W * 0.054, H * 0.016, '#1e2a30');
      q(c, gx, gyy, W * 0.062, H * 0.014, '#0b1216');
      ln(c, gx + W * 0.008, gyy + H * 0.014, gx + W * 0.008, gyy + H * 0.07, '#0b1216', Math.max(1.2, W * 0.003)); ln(c, gx + W * 0.052, gyy + H * 0.014, gx + W * 0.052, gyy + H * 0.07, '#0b1216', Math.max(1.2, W * 0.003));
      el(c, gx + W * 0.008, gyy + H * 0.074, W * 0.007, W * 0.007, '#0b1216'); el(c, gx + W * 0.052, gyy + H * 0.074, W * 0.007, W * 0.007, '#0b1216');
      // IV stand by the door
      ln(c, W * 0.735, gy, W * 0.735, H * 0.525, '#101a1f', Math.max(1.5, W * 0.0035));
      ln(c, W * 0.722, H * 0.528, W * 0.748, H * 0.528, '#101a1f', Math.max(1.5, W * 0.0035));
      q(c, W * 0.729, H * 0.535, W * 0.012, H * 0.032, 'rgba(200,214,208,0.55)');
      el(c, W * 0.735, gy, W * 0.016, W * 0.006, '#101a1f');
    },
    dyn(c, W, H, t) {
      const P = isPort(W, H);
      const gy = H * 0.725, dx = W * 0.555, dw = W * 0.155, dTop = H * 0.425;
      // triage doors: soft breathing light + flicker
      const fl = 0.86 + 0.08 * Math.sin(t * 3.1) + ((t % 2.7) > 2.55 ? -0.12 : 0);
      q(c, dx, dTop, dw * 0.47, gy - dTop, 'rgba(232,236,224,' + (0.07 * fl).toFixed(3) + ')');
      glow(c, dx + dw * 0.25, (dTop + gy) / 2, W * 0.15, H * 0.16, G.pale, 0.10 * fl);
      // hunched figure in the doorway (inside the door frame, feet on the floor)
      const sway = Math.sin(t * 2.2) * 0.004;
      figure(c, dx + dw * 0.60 + W * sway, gy - H * 0.004, P ? W * 0.27 : H * 0.265, '#142024', 'cough', 0, { flip: -1 });
      // ambulance strobe (red / amber alternate, slow): air wash + ground pool first, then the van, then the lamps
      const av = ambGeom(W, H), aL = av.len, abx = av.x0 + aL * 0.682, acx = av.x0 + aL * 0.738, aby = av.gy - aL * 0.470;
      const ph = (t * 1.15) % 1;
      const rA = ph < 0.5 ? Math.max(0, Math.min(1, Math.sin(clamp01(ph / 0.24) * Math.PI * 0.5) * (ph > 0.38 ? (0.5 - ph) / 0.12 : 1))) : 0;
      const aA = ph >= 0.5 ? Math.max(0, Math.min(1, Math.sin(clamp01((ph - 0.5) / 0.24) * Math.PI * 0.5) * (ph > 0.88 ? (1 - ph) / 0.12 : 1))) : 0;
      if (rA > 0.02) {
        q(c, 0, H * 0.14, W * 0.46, gy - H * 0.14, 'rgba(190,64,50,' + (0.055 * rA).toFixed(3) + ')');
        glow(c, abx, av.gy - aL * 0.02, aL * 0.74, H * 0.050, G.red, 0.42 * rA);
        el(c, av.x0 + aL * 0.46, av.gy + H * 0.016, aL * 0.66, H * 0.030, 'rgba(190,64,50,' + (0.26 * rA).toFixed(3) + ')');
      }
      if (aA > 0.02) {
        q(c, 0, H * 0.14, W * 0.46, gy - H * 0.14, 'rgba(215,154,54,' + (0.045 * aA).toFixed(3) + ')');
        glow(c, acx, av.gy - aL * 0.02, aL * 0.72, H * 0.050, G.amber, 0.38 * aA);
        el(c, av.x0 + aL * 0.48, av.gy + H * 0.016, aL * 0.64, H * 0.030, 'rgba(215,154,54,' + (0.24 * aA).toFixed(3) + ')');
      }
      drawAmbulance(c, W, H);
      q(c, abx - aL * 0.026, aby - aL * 0.022, aL * 0.052, aL * 0.046, rA > 0.15 ? '#f06a50' : '#4a1f1a');
      q(c, acx - aL * 0.026, aby - aL * 0.022, aL * 0.052, aL * 0.046, aA > 0.15 ? '#ffc66a' : '#4a3a1c');
      if (rA > 0.02) glow(c, abx, aby - aL * 0.07, aL * 0.42, aL * 0.36, G.red, 0.50 * rA);
      if (aA > 0.02) glow(c, acx, aby - aL * 0.07, aL * 0.38, aL * 0.33, G.amber, 0.46 * aA);
      // nurse hurrying across the lit foreground, right to left (fully inside the frame)
      const nt = clamp01((t - 0.8) / 2.8);
      if (nt > 0 && nt < 1) {
        const nx = W * (0.92 - nt * 0.82), nh = P ? W * 0.31 : H * 0.285, ngy = H * 0.936;
        // ground shadow, then a cool rim copy on the door side, then the solid figure (clearly lighter than the dark forecourt)
        el(c, nx, ngy + nh * 0.012, nh * 0.30, nh * 0.034, 'rgba(2,4,6,0.55)');
        figure(c, nx + Math.max(1.2, W * 0.0030), ngy, nh, 'rgba(156,184,192,0.66)', 'run', t * 2.6, { flip: -1, build: 'f', coat: true });
        figure(c, nx, ngy, nh, '#1a2a31', 'run', t * 2.6, { flip: -1, build: 'f', coat: true });
      }
      // light drizzle
      c.strokeStyle = 'rgba(190,205,208,0.10)'; c.lineWidth = Math.max(1, W * 0.0016); c.lineCap = 'butt';
      for (let i = 0; i < 24; i++) {
        const rx = ((i * 0.618 + 0.07) % 1) * W, sp = 0.45 + ((i * 37) % 10) * 0.035;
        const ry = ((i * 0.271 + t * sp * 0.22) % 1) * H;
        c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx - W * 0.006, ry + H * 0.028); c.stroke();
      }
    }
  },

  /* ── 4. NEWS DESK ─────────────────────────────────────────────── */
  newsdesk: {
    cam: { fx: 0.56, fy: 0.50, zoom: 0.040 },
    stat(c, W, H) {
      const fl = H * 0.86;
      // studio back wall with acoustic panels
      c.fillStyle = vgrad(c, 0, 0, 0, fl, [[0, '#0a1014'], [0.6, '#111a20'], [1, '#0c1317']]);
      c.fillRect(0, 0, W, fl);
      for (let i = 0; i < 13; i++) q(c, W * (i * 0.085 + 0.01), 0, W * 0.036, fl, i % 2 ? 'rgba(28,42,49,0.34)' : 'rgba(7,11,14,0.36)');
      // monitor wall plate
      q(c, W * 0.255, H * 0.11, W * 0.61, H * 0.43, '#070c0f');
      q(c, W * 0.255, H * 0.11, W * 0.61, Math.max(1.5, H * 0.004), '#24343b');
      for (let r = 0; r < 3; r++) for (let col = 0; col < 5; col++) {
        const m = ndMonRect(W, H, col, r);
        if (r === 1 && col === 3) { q(c, m[0], m[1], m[2], m[3], '#0b1418'); continue; }
        ndScreen(c, m[0], m[1], m[2], m[3], r * 5 + col);
      }
      // studio floor
      c.fillStyle = vgrad(c, 0, fl, 0, H, [[0, '#0a1114'], [1, '#05080a']]);
      c.fillRect(0, fl, W, H - fl);
      q(c, 0, fl, W, Math.max(1.5, H * 0.004), '#1b272d');
      // cables on the floor
      c.strokeStyle = '#131d22'; c.lineWidth = Math.max(2, H * 0.006); c.lineCap = 'round';
      c.beginPath(); c.moveTo(W * 0.10, H * 0.94); c.bezierCurveTo(W * 0.30, H * 0.88, W * 0.42, H * 0.99, W * 0.62, H * 0.93); c.stroke();
      c.beginPath(); c.moveTo(W * 0.70, H * 0.95); c.bezierCurveTo(W * 0.80, H * 0.90, W * 0.88, H * 0.97, W * 0.99, H * 0.92); c.stroke();
      // anchor chair + seated silhouette behind the desk (one scale unit keeps the proportions)
      const aS = H * (isPort(W, H) ? 0.20 : 0.25), aCx = W * 0.62, dTopY = H * 0.635;
      c.fillStyle = '#0a1013';
      c.beginPath();
      c.moveTo(aCx - aS * 0.30, dTopY + aS * 0.02);
      c.lineTo(aCx - aS * 0.33, dTopY - aS * 0.40);
      c.quadraticCurveTo(aCx - aS * 0.32, dTopY - aS * 0.50, aCx - aS * 0.21, dTopY - aS * 0.50);
      c.lineTo(aCx + aS * 0.21, dTopY - aS * 0.50);
      c.quadraticCurveTo(aCx + aS * 0.32, dTopY - aS * 0.50, aCx + aS * 0.33, dTopY - aS * 0.40);
      c.lineTo(aCx + aS * 0.30, dTopY + aS * 0.02);
      c.closePath(); c.fill();
      // jacket: sloped shoulders, chest, upper arms going down to the desk edge
      c.fillStyle = '#0c1317';
      c.beginPath();
      c.moveTo(aCx - aS * 0.30, dTopY + aS * 0.05);
      c.lineTo(aCx - aS * 0.305, dTopY - aS * 0.22);
      c.quadraticCurveTo(aCx - aS * 0.30, dTopY - aS * 0.36, aCx - aS * 0.245, dTopY - aS * 0.44);
      c.lineTo(aCx - aS * 0.130, dTopY - aS * 0.545);
      c.lineTo(aCx - aS * 0.070, dTopY - aS * 0.575);
      c.lineTo(aCx + aS * 0.070, dTopY - aS * 0.575);
      c.lineTo(aCx + aS * 0.130, dTopY - aS * 0.545);
      c.lineTo(aCx + aS * 0.245, dTopY - aS * 0.44);
      c.quadraticCurveTo(aCx + aS * 0.30, dTopY - aS * 0.36, aCx + aS * 0.305, dTopY - aS * 0.22);
      c.lineTo(aCx + aS * 0.30, dTopY + aS * 0.05);
      c.closePath(); c.fill();
      // jacket opening (two dark lapel lines) and the neck
      c.strokeStyle = '#090f12'; c.lineWidth = Math.max(1.5, aS * 0.022); c.lineCap = 'round';
      c.beginPath(); c.moveTo(aCx - aS * 0.068, dTopY - aS * 0.545); c.lineTo(aCx - aS * 0.012, dTopY + aS * 0.02); c.stroke();
      c.beginPath(); c.moveTo(aCx + aS * 0.068, dTopY - aS * 0.545); c.lineTo(aCx + aS * 0.012, dTopY + aS * 0.02); c.stroke();
      q(c, aCx - aS * 0.082, dTopY - aS * 0.690, aS * 0.164, aS * 0.170, '#0c1317');
      // head, slightly turned toward the camera
      el(c, aCx + aS * 0.008, dTopY - aS * 0.800, aS * 0.172, aS * 0.195, '#0c1317');
      // warm rim light from the studio lamp on the right shoulder and the head
      ln(c, aCx + aS * 0.150, dTopY - aS * 0.540, aCx + aS * 0.250, dTopY - aS * 0.435, 'rgba(224,190,124,0.44)', Math.max(1.5, aS * 0.022));
      ln(c, aCx + aS * 0.280, dTopY - aS * 0.385, aCx + aS * 0.302, dTopY - aS * 0.200, 'rgba(224,190,124,0.26)', Math.max(1.5, aS * 0.018));
      ln(c, aCx + aS * 0.112, dTopY - aS * 0.975, aCx + aS * 0.132, dTopY - aS * 0.905, 'rgba(224,190,124,0.40)', Math.max(1.5, aS * 0.022));
      // desk top + front panel
      pl(c, [[W * 0.25, H * 0.635], [W * 1.01, H * 0.625], [W * 1.01, H * 0.705], [W * 0.21, H * 0.715]], '#1c272d');
      pl(c, [[W * 0.25, H * 0.635], [W * 1.01, H * 0.625], [W * 1.01, H * 0.640], [W * 0.25, H * 0.650]], 'rgba(224,190,124,0.36)');
      c.fillStyle = vgrad(c, 0, H * 0.70, 0, fl, [[0, '#171310'], [0.4, '#120f0d'], [1, '#08090b']]);
      c.fillRect(W * 0.21, H * 0.705, W * 0.80, fl - H * 0.705);
      c.strokeStyle = 'rgba(5,7,9,0.7)'; c.lineWidth = Math.max(1, W * 0.002);
      for (const px of [0.34, 0.47, 0.60, 0.73, 0.86]) { c.beginPath(); c.moveTo(W * px, H * 0.71); c.lineTo(W * px, fl); c.stroke(); }
      // desk props: mug, papers
      q(c, W * 0.50, H * 0.612, W * 0.024, H * 0.032, '#2c3a40');
      q(c, W * 0.70, H * 0.622, W * 0.05, H * 0.012, '#9aa4a0');
      q(c, W * 0.712, H * 0.616, W * 0.045, H * 0.010, '#7f8b87');
      // studio lamp (right): pole, arm, softbox, tripod
      ln(c, W * 0.905, fl, W * 0.905, H * 0.24, '#0c1418', Math.max(2, W * 0.0045));
      ln(c, W * 0.905, H * 0.24, W * 0.862, H * 0.208, '#0c1418', Math.max(2, W * 0.0045));
      c.save(); c.translate(W * 0.852, H * 0.198); c.rotate(-0.36);
      q(c, -W * 0.052, -H * 0.040, W * 0.104, H * 0.078, '#0d1519');
      q(c, -W * 0.040, -H * 0.028, W * 0.086, H * 0.056, '#f0c272');
      q(c, -W * 0.040, -H * 0.028, W * 0.086, H * 0.016, 'rgba(255,240,204,0.6)');
      c.restore();
      glow(c, W * 0.835, H * 0.215, W * 0.30, H * 0.30, G.lamp, 0.24);
      glow(c, W * 0.84, H * 0.93, W * 0.22, H * 0.055, G.lamp, 0.16);
      ln(c, W * 0.905, H * 0.79, W * 0.862, H * 0.905, '#0c1418', Math.max(1.6, W * 0.0035));
      ln(c, W * 0.905, H * 0.79, W * 0.948, H * 0.905, '#0c1418', Math.max(1.6, W * 0.0035));
      ln(c, W * 0.905, H * 0.79, W * 0.905, H * 0.905, '#0c1418', Math.max(1.6, W * 0.0035));
      // camera rig silhouette (foreground left)
      c.fillStyle = '#060b0e';
      c.save(); c.translate(W * 0.115, H * 0.41); c.rotate(-0.04);
      q(c, -W * 0.060, -H * 0.048, W * 0.115, H * 0.096, '#060b0e');
      q(c, W * 0.055, -H * 0.026, W * 0.062, H * 0.050, '#080e12');
      q(c, W * 0.117, -H * 0.036, W * 0.024, H * 0.070, '#05090c');
      q(c, -W * 0.032, -H * 0.072, W * 0.040, H * 0.026, '#070c10');
      c.restore();
      el(c, W * 0.170, H * 0.368, Math.max(1.8, W * 0.005), Math.max(1.8, W * 0.005), '#c8503a');
      ln(c, W * 0.095, H * 0.46, W * 0.02, H * 0.99, '#060b0e', Math.max(3, W * 0.009));
      ln(c, W * 0.10, H * 0.46, W * 0.155, H * 0.99, '#060b0e', Math.max(3, W * 0.009));
      ln(c, W * 0.13, H * 0.46, W * 0.255, H * 0.96, '#070c10', Math.max(2.5, W * 0.007));
    },
    dyn(c, W, H, t, p, rm) {
      // tiny life on a few normal monitors
      const live = [1, 4, 6, 9, 12];
      for (const i of live) {
        const col = i % 5, row = Math.floor(i / 5), m = ndMonRect(W, H, col, row);
        c.save(); c.beginPath(); c.rect(m[0], m[1], m[2], m[3]); c.clip();
        if (i % 2) {
          c.strokeStyle = 'rgba(160,200,205,0.55)'; c.lineWidth = Math.max(1, H * 0.0025); c.beginPath();
          for (let k = 0; k <= 12; k++) {
            const x = m[0] + m[2] * (0.08 + k / 12 * 0.84), y = m[1] + m[3] * (0.58 + 0.16 * Math.sin(k * 0.9 + t * 2.2 + i));
            if (k === 0) c.moveTo(x, y); else c.lineTo(x, y);
          }
          c.stroke();
        } else {
          const bl = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.6 + i * 1.1));
          q(c, m[0] + m[2] * 0.14, m[1] + m[3] * 0.56, m[2] * 0.72 * bl, m[3] * 0.09, 'rgba(215,154,54,0.6)');
        }
        c.restore();
      }
      // the alert monitor cuts to red around t = 1.8
      if (t >= 1.78) {
        const m = ndMonRect(W, H, 3, 1), ft = t - 1.78;
        let on = true;
        if (ft < 0.24) on = (Math.floor(ft * 32) % 3) !== 1;
        if (on) {
          q(c, m[0], m[1], m[2], m[3], '#a43229');
          const pulse = 0.55 + 0.45 * Math.sin(t * 5.6);
          q(c, m[0] + m[2] * 0.10, m[1] + m[3] * 0.46, m[2] * 0.80, m[3] * 0.16, 'rgba(244,232,214,' + (0.45 + 0.35 * pulse).toFixed(3) + ')');
          q(c, m[0] + m[2] * 0.10, m[1] + m[3] * 0.20, m[2] * 0.42, m[3] * 0.12, 'rgba(244,232,214,0.55)');
          glow(c, m[0] + m[2] * 0.5, m[1] + m[3] * 0.5, W * 0.10, H * 0.12, G.red, 0.22);
        }
      }
      // studio lamp hum + warm dust in the cone
      glow(c, W * 0.835, H * 0.215, W * 0.11, H * 0.11, G.lamp, 0.14 + 0.025 * Math.sin(t * 9.1) + ((t % 3.4) > 3.28 ? -0.06 : 0));
      for (let i = 0; i < 8; i++) {
        const bx = W * (0.58 + ((i * 47) % 24) / 100) + Math.sin(t * 0.5 + i) * W * 0.008;
        const by = H * (0.26 + ((i * 31) % 34) / 100) + Math.cos(t * 0.4 + i * 1.7) * H * 0.01 - (t * 0.004 * ((i % 3) + 1)) % 0.08 * H;
        el(c, bx, by, Math.max(1, W * 0.0018), Math.max(1, W * 0.0018), 'rgba(240,206,140,0.20)');
      }
    }
  },

  /* ── 5. MAP TABLE ─────────────────────────────────────────────── */
  map_table: {
    cam: { fx: 0.50, fy: 0.46, zoom: 0.045 },
    stat(c, W, H) {
      // dark war room
      c.fillStyle = vgrad(c, 0, 0, 0, H, [[0, '#06090c'], [0.5, '#080d10'], [0.85, '#0a0f12'], [1, '#06090b']]);
      c.fillRect(0, 0, W, H);
      // faint ambient teal wash on the back wall
      glow(c, W * 0.50, H * 0.10, W * 0.60, H * 0.16, G.teal, 0.14);
      // bezel + screen
      pl(c, [[W * 0.103, H * 0.082], [W * 0.897, H * 0.060], [W * 0.962, H * 0.778], [W * 0.038, H * 0.845]], '#17252b');
      pl(c, [[W * 0.118, H * 0.100], [W * 0.884, H * 0.078], [W * 0.942, H * 0.756], [W * 0.058, H * 0.816]], '#0a171c');
      // screen contents, clipped to the screen trapezoid
      const SC = [[W * 0.12, H * 0.115], [W * 0.88, H * 0.095], [W * 0.94, H * 0.755], [W * 0.06, H * 0.815]];
      c.save();
      c.beginPath(); c.moveTo(SC[0][0], SC[0][1]); for (let i = 1; i < 4; i++) c.lineTo(SC[i][0], SC[i][1]); c.closePath(); c.clip();
      c.fillStyle = vgrad(c, 0, H * 0.09, 0, H * 0.82, [[0, '#0b1b21'], [0.5, '#0f242b'], [1, '#0a181d']]);
      c.fillRect(0, 0, W, H);
      // screen inner glow from the display itself
      glow(c, W * 0.50, H * 0.44, W * 0.46, H * 0.34, G.teal, 0.14);
      // lat / long grid
      c.strokeStyle = 'rgba(140,190,200,0.10)'; c.lineWidth = Math.max(1, H * 0.0018);
      for (let i = 1; i < 10; i++) { const a = mpUV(i / 10, 0, W, H), b = mpUV(i / 10, 1, W, H); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
      for (let j = 1; j < 6; j++) { const a = mpUV(0, j / 6, W, H), b = mpUV(1, j / 6, W, H); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
      // landmasses (abstract, hand-cut polygons)
      for (let li = 0; li < MAP_LAND.length; li++) {
        const poly = MAP_LAND[li];
        c.beginPath();
        for (let k = 0; k < poly.length; k++) { const pt = mpUV(poly[k][0], poly[k][1], W, H); if (k === 0) c.moveTo(pt[0], pt[1]); else c.lineTo(pt[0], pt[1]); }
        c.closePath();
        c.fillStyle = li % 3 === 1 ? '#17353e' : '#15313a'; c.fill();
        c.strokeStyle = 'rgba(150,200,205,0.30)'; c.lineWidth = Math.max(1, H * 0.002); c.stroke();
      }
      // corner brackets on the display
      c.strokeStyle = 'rgba(190,215,215,0.42)'; c.lineWidth = Math.max(1.5, H * 0.003);
      for (const ck of [[0.035, 0.055, 1, 1], [0.965, 0.055, -1, 1], [0.035, 0.945, 1, -1], [0.965, 0.945, -1, -1]]) {
        const p0 = mpUV(ck[0], ck[1], W, H);
        const p1 = mpUV(ck[0] + ck[2] * 0.04, ck[1], W, H), p2 = mpUV(ck[0], ck[1] + ck[3] * 0.055, W, H);
        c.beginPath(); c.moveTo(p1[0], p1[1]); c.lineTo(p0[0], p0[1]); c.lineTo(p2[0], p2[1]); c.stroke();
      }
      // status LED column (right edge of the display)
      for (let k = 0; k < 9; k++) {
        const pt = mpUV(0.952, 0.10 + k * 0.05, W, H);
        q(c, pt[0], pt[1], W * 0.008, H * 0.011, k === 2 || k === 6 ? '#e0a13a' : (k % 2 ? 'rgba(140,190,200,0.35)' : 'rgba(140,190,200,0.16)'));
      }
      // bottom bar meters (left of the display)
      for (let k = 0; k < 10; k++) {
        const pt = mpUV(0.075 + k * 0.026, 0.958, W, H);
        const bh = H * (0.012 + ((k * 7) % 5) * 0.005);
        q(c, pt[0], pt[1] - bh, W * 0.012, bh, k % 4 === 0 ? '#c9582a' : (k % 3 === 0 ? '#d79a36' : 'rgba(140,190,200,0.40)'));
      }
      c.restore();
      // bezel edge highlights
      ln(c, W * 0.105, H * 0.086, W * 0.895, H * 0.064, 'rgba(170,205,210,0.28)', Math.max(1.5, H * 0.003));
      ln(c, W * 0.04, H * 0.842, W * 0.96, H * 0.776, 'rgba(0,0,0,0.65)', Math.max(2, H * 0.005));
      // console lip at the very bottom with knobs catching the screen light
      q(c, 0, H * 0.952, W, H * 0.048, '#080c0f');
      q(c, 0, H * 0.952, W, Math.max(1.5, H * 0.003), '#1c2d34');
      for (const kx of [0.30, 0.335, 0.37, 0.62, 0.66]) {
        el(c, W * kx, H * 0.976, W * 0.009, W * 0.009, '#0c1418');
        el(c, W * kx - W * 0.002, H * 0.973, W * 0.004, W * 0.004, 'rgba(140,190,200,0.35)');
      }
      // two operators at the bottom edge (backs to us): head, neck, shoulders with the screen light on the top edges
      const P = isPort(W, H);
      for (const ox of [0.215, 0.785]) {
        const hcx = W * ox, hcy = H * 0.902, hr = H * 0.040, sw2 = P ? W * 0.165 : W * 0.105, sy2 = H * 0.968;
        c.fillStyle = '#04070a';
        c.beginPath();
        c.moveTo(hcx - sw2, H + 2); c.lineTo(hcx - sw2, sy2);
        c.quadraticCurveTo(hcx - sw2 * 0.92, sy2 - H * 0.020, hcx - sw2 * 0.50, sy2 - H * 0.022);
        c.lineTo(hcx + sw2 * 0.50, sy2 - H * 0.022);
        c.quadraticCurveTo(hcx + sw2 * 0.92, sy2 - H * 0.020, hcx + sw2, sy2);
        c.lineTo(hcx + sw2, H + 2); c.closePath(); c.fill();
        q(c, hcx - hr * 0.55, sy2 - H * 0.050, hr * 1.10, H * 0.050, '#04070a');
        c.beginPath(); c.arc(hcx, hcy, hr, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(120,170,180,0.32)'; c.lineWidth = Math.max(1.4, H * 0.0035); c.lineCap = 'round';
        c.beginPath(); c.arc(hcx, hcy, hr, Math.PI * 1.12, Math.PI * 1.88); c.stroke();
        c.beginPath(); c.moveTo(hcx - sw2 * 0.48, sy2 - H * 0.020); c.quadraticCurveTo(hcx - sw2 * 0.90, sy2 - H * 0.018, hcx - sw2 * 0.985, sy2 - H * 0.004); c.stroke();
        c.beginPath(); c.moveTo(hcx + sw2 * 0.48, sy2 - H * 0.020); c.quadraticCurveTo(hcx + sw2 * 0.90, sy2 - H * 0.018, hcx + sw2 * 0.985, sy2 - H * 0.004); c.stroke();
      }
    },
    dyn(c, W, H, t) {
      const SC = [[W * 0.12, H * 0.115], [W * 0.88, H * 0.095], [W * 0.94, H * 0.755], [W * 0.06, H * 0.815]];
      c.save();
      c.beginPath(); c.moveTo(SC[0][0], SC[0][1]); for (let i = 1; i < 4; i++) c.lineTo(SC[i][0], SC[i][1]); c.closePath(); c.clip();
      // subtle display breathing
      q(c, 0, 0, W, H, 'rgba(120,180,190,' + (0.012 + 0.010 * Math.sin(t * 6.4)).toFixed(3) + ')');
      // slow scan band
      const sv = ((t * 0.17) % 1.2) - 0.08;
      if (sv > -0.05 && sv < 1.05) {
        pl(c, [mpUV(0, sv - 0.03, W, H), mpUV(1, sv - 0.03, W, H), mpUV(1, sv + 0.03, W, H), mpUV(0, sv + 0.03, W, H)], 'rgba(150,205,210,0.055)');
      }
      // connection arcs drawn progressively
      const unit = Math.min(W, H) * 0.01;
      for (let k = 0; k < MAP_ARCS.length; k++) {
        const a = MAP_PIPS[MAP_ARCS[k][0]], b = MAP_PIPS[MAP_ARCS[k][1]], ts = MAP_ARCS[k][2];
        const prog = clamp01((t - ts) / 0.55);
        if (prog <= 0) continue;
        const pA = mpUV(a[0], a[1], W, H), pB = mpUV(b[0], b[1], W, H);
        const cx = (pA[0] + pB[0]) / 2, cy = (pA[1] + pB[1]) / 2 - Math.abs(pB[0] - pA[0]) * 0.22 - H * 0.018;
        c.strokeStyle = 'rgba(214,88,60,0.62)'; c.lineWidth = Math.max(1.2, unit * 0.16); c.lineCap = 'round';
        c.beginPath();
        const N = 18; let ex = pA[0], ey = pA[1];
        for (let s = 0; s <= N * prog; s++) {
          const u = s / N, x = (1 - u) * (1 - u) * pA[0] + 2 * (1 - u) * u * cx + u * u * pB[0], y = (1 - u) * (1 - u) * pA[1] + 2 * (1 - u) * u * cy + u * u * pB[1];
          if (s === 0) c.moveTo(x, y); else c.lineTo(x, y);
          ex = x; ey = y;
        }
        c.stroke();
        if (prog < 1) { glow(c, ex, ey, unit * 2.6, unit * 2.6, G.ember, 0.5); el(c, ex, ey, Math.max(1.5, unit * 0.3), Math.max(1.5, unit * 0.3), '#ffc27a'); }
      }
      // hot pips ignite and spread
      for (let i = 0; i < MAP_PIPS.length; i++) {
        const pp = MAP_PIPS[i];
        const t0 = pp[2];
        if (t < t0) continue;
        const age = t - t0, pt = mpUV(pp[0], pp[1], W, H);
        const r = Math.max(1.6, unit * pp[3] * (0.92 + 0.16 * Math.sin(t * 3.1 + i * 1.7)));
        const hot = i % 3 === 0;
        glow(c, pt[0], pt[1], r * 6.5, r * 6.5, hot ? G.red : G.amber, 0.40);
        el(c, pt[0], pt[1], r, r, age < 0.35 ? '#ffd98c' : (hot ? '#e0603f' : '#dc9f3c'));
        if (age < 0.95) {
          c.strokeStyle = 'rgba(232,170,84,' + ((1 - age / 0.95) * 0.62).toFixed(3) + ')'; c.lineWidth = Math.max(1, unit * 0.14);
          c.beginPath(); c.arc(pt[0], pt[1], r + age * unit * 4.2, 0, TAU); c.stroke();
        }
        if (age > 0.6 && i % 4 === 0) {
          // thin secondary spread ring
          const ra = age - 0.6, rr2 = r + ra * unit * 2.6;
          if (ra < 1.2) { c.strokeStyle = 'rgba(214,88,60,' + ((1 - ra / 1.2) * 0.30).toFixed(3) + ')'; c.beginPath(); c.arc(pt[0], pt[1], rr2, 0, TAU); c.stroke(); }
        }
      }
      // LED blinks + meter wobble
      for (let k = 0; k < 9; k++) {
        const pt = mpUV(0.952, 0.10 + k * 0.05, W, H);
        if ((k === 2 || k === 6) && Math.sin(t * 7 + k) > 0.2) q(c, pt[0], pt[1], W * 0.008, H * 0.011, '#ffcf7a');
      }
      for (let k = 0; k < 10; k++) {
        const pt = mpUV(0.075 + k * 0.026, 0.958, W, H);
        const base = 0.012 + ((k * 7) % 5) * 0.005, wob = 0.004 * Math.sin(t * 3 + k * 1.3);
        const bh = Math.max(1.5, H * (base + wob));
        q(c, pt[0], pt[1] - bh, W * 0.012, H * 0.004, 'rgba(10,24,29,0.8)');
      }
      c.restore();
      // teal spill on the table under the screen
      glow(c, W * 0.50, H * 0.83, W * 0.42, H * 0.07, G.teal, 0.10);
    }
  },
  /* ── 6. CONVOY ────────────────────────────────────────────────── */
  convoy: {
    cam: { fx: 0.56, fy: 0.58, zoom: 0.045 },
    stat(c, W, H) {
      // night sky
      c.fillStyle = vgrad(c, 0, 0, 0, H * 0.36, [[0, '#070b0f'], [0.6, '#0d161c'], [1, '#17232a']]);
      c.fillRect(0, 0, W, H * 0.36);
      // far skyline
      const rs = mulberry(6101);
      c.fillStyle = '#0e181d';
      for (let bx = 0; bx < W;) { const bw = rr(rs, 0.03, 0.08) * W, bh = rr(rs, 0.05, 0.15) * H; c.fillRect(bx, H * 0.36 - bh, bw, bh + 2); bx += bw + rr(rs, 0.004, 0.02) * W; }
      for (let i = 0; i < 14; i++) q(c, rr(rs, 0.01, 0.99) * W, H * rr(rs, 0.22, 0.34), Math.max(1.4, W * 0.002), Math.max(1.4, H * 0.004), 'rgba(215,154,54,0.7)');
      // shop blocks
      const blocks = [
        [0.00, 0.175, 0.27, '#0c1419'], [0.175, 0.355, 0.33, '#10191e'], [0.355, 0.52, 0.24, '#0b1317'],
        [0.52, 0.70, 0.305, '#0f181d'], [0.70, 0.865, 0.265, '#0c1419'], [0.865, 1.0, 0.335, '#10191e']
      ];
      const rb = mulberry(6102);
      for (let b = 0; b < blocks.length; b++) {
        const B = blocks[b], x0 = W * B[0], x1 = W * B[1], top = H * B[2];
        q(c, x0, top, x1 - x0, H * 0.60 - top, B[3]);
        q(c, x0, top, x1 - x0, Math.max(1.5, H * 0.005), 'rgba(90,110,118,0.35)');
        const bw = x1 - x0;
        windows(c, rb, x0 + bw * 0.14, top + H * 0.035, 3, 2, bw * 0.16, H * 0.036, bw * 0.14, H * 0.03, 0.16, '#080d11', '#c08a3c', '#6f8992');
        // ground floor shutter
        q(c, x0 + bw * 0.10, H * 0.465, bw * 0.80, H * 0.13, '#080d10');
        for (let sy = 0; sy < 6; sy++) q(c, x0 + bw * 0.10, H * (0.474 + sy * 0.019), bw * 0.80, Math.max(1, H * 0.0035), 'rgba(70,86,92,0.28)');
        // awning
        const aw = ['#3a2a21', '#4a2019', '#22343a', '#2f3a2c', '#3a2a21', '#402019'][b];
        pl(c, [[x0 + bw * 0.06, H * 0.445], [x0 + bw * 0.94, H * 0.445], [x0 + bw * 0.99, H * 0.468], [x0 + bw * 0.01, H * 0.468]], aw);
        q(c, x0 + bw * 0.06, H * 0.445, bw * 0.88, Math.max(1.2, H * 0.003), 'rgba(0,0,0,0.4)');
      }
      // one smashed shop window
      pl(c, [[W * 0.175, H * 0.47], [W * 0.225, H * 0.455], [W * 0.237, H * 0.49], [W * 0.255, H * 0.462], [W * 0.295, H * 0.475], [W * 0.295, H * 0.59], [W * 0.175, H * 0.59]], '#060a0d');
      // fire escape on the left block
      c.strokeStyle = '#070c0f'; c.lineWidth = Math.max(1.5, W * 0.003);
      for (const fy of [0.36, 0.42, 0.48]) { seg(c, [W * 0.04, H * fy], [W * 0.155, H * fy]); }
      seg(c, [W * 0.055, H * 0.36], [W * 0.145, H * 0.42]); seg(c, [W * 0.145, H * 0.42], [W * 0.055, H * 0.48]);
      seg(c, [W * 0.05, H * 0.34], [W * 0.05, H * 0.48]); seg(c, [W * 0.15, H * 0.34], [W * 0.15, H * 0.42]);
      // sidewalk + road
      q(c, 0, H * 0.585, W, H * 0.030, '#121a1f');
      q(c, 0, H * 0.612, W, Math.max(1.5, H * 0.004), '#243137');
      c.fillStyle = vgrad(c, 0, H * 0.615, 0, H * 0.885, [[0, '#0c1215'], [0.5, '#0b1013'], [1, '#070b0e']]);
      c.fillRect(0, H * 0.615, W, H * 0.27);
      // centre dashes
      for (let k = 0; k < 12; k++) q(c, W * (0.02 + k * 0.086), H * 0.752, W * 0.042, Math.max(2, H * 0.006), 'rgba(160,175,170,0.22)');
      // near curb + foreground
      q(c, 0, H * 0.885, W, H * 0.115, '#070b0e');
      q(c, 0, H * 0.885, W, Math.max(2, H * 0.006), '#1a262c');
      // streetlight poles + arms
      for (const sp of [[0.22, 0.35, 0.175], [0.80, 0.655, 0.170]]) {
        const px = W * sp[0], top = H * 0.205, ax = W * sp[1], ay = H * sp[2];
        ln(c, px, H * 0.89, px, top, '#0a1014', Math.max(3, W * 0.0065));
        ln(c, px, top, ax, ay, '#0a1014', Math.max(2.5, W * 0.0045));
        ln(c, px, H * 0.84, px + W * 0.012, H * 0.89, '#0a1014', Math.max(2, W * 0.004));
        pl(c, [[ax - W * 0.022, ay], [ax + W * 0.005, ay - H * 0.008], [ax + W * 0.005, ay + H * 0.008], [ax - W * 0.016, ay + H * 0.014]], '#0c1418');
        el(c, ax - W * 0.016, ay + H * 0.006, W * 0.011, H * 0.007, '#f0cd86');
        glow(c, W * 0.355, H * 0.79, W * 0.20, H * 0.085, G.amber, 0.12);
        glow(c, W * 0.65, H * 0.78, W * 0.19, H * 0.08, G.amber, 0.11);
      }
      // sagging wires
      c.strokeStyle = 'rgba(6,9,11,0.9)'; c.lineWidth = Math.max(1, H * 0.0022);
      for (const wy of [0.245, 0.275]) { c.beginPath(); c.moveTo(W * 0.22, H * wy); c.quadraticCurveTo(W * 0.51, H * (wy + 0.06), W * 0.80, H * (wy - 0.01)); c.stroke(); }
      c.beginPath(); c.moveTo(W * 0.22, H * 0.245); c.quadraticCurveTo(W * 0.10, H * 0.27, 0, H * 0.255); c.stroke();
      c.beginPath(); c.moveTo(W * 0.80, H * 0.245); c.quadraticCurveTo(W * 0.90, H * 0.27, W, H * 0.25); c.stroke();
    },
    dyn(c, W, H, t) {
      const P = isPort(W, H);
      // road flare on the asphalt
      const fx = W * 0.475, fy = H * 0.80, fl = 0.85 + 0.15 * Math.sin(t * 11.3) + 0.06 * Math.sin(t * 19.1);
      glow(c, fx, fy - H * 0.01, W * 0.17, H * 0.13, G.red, 0.46 * fl);
      el(c, fx, H * 0.815, W * 0.085, H * 0.020, 'rgba(190,64,50,' + (0.26 * fl).toFixed(3) + ')');
      el(c, fx, fy, W * 0.007, W * 0.007, '#ffd2b2');
      el(c, fx, fy, W * 0.013, W * 0.013, 'rgba(232,96,74,0.55)');
      for (let k = 0; k < 3; k++) {
        const life = (t * 0.5 + k * 0.31) % 1;
        el(c, fx + Math.sin(k * 2.1 + life * 4) * W * 0.02 + life * W * 0.02, fy - life * H * 0.16, W * (0.012 + life * 0.03), H * (0.010 + life * 0.025), 'rgba(160,88,70,' + ((1 - life) * 0.10).toFixed(3) + ')');
      }
      // three canvas trucks rolling right; portrait uses bigger lengths so the convoy reads on a phone
      const adv = t * W * 0.011;
      const list = P
        ? [[0.055, 0.760, 0.130, 0.72, '#0f181d'], [0.295, 0.800, 0.190, 0.87, '#111c22'], [0.720, 0.842, 0.245, 1.00, '#16232b']]
        : [[0.095, 0.792, 0.185, 0.70, '#0f181d'], [0.325, 0.808, 0.235, 0.85, '#111c22'], [0.655, 0.836, 0.300, 1.00, '#16232b']];
      const lm = P ? 2.0 : 1;
      for (let i = 0; i < list.length; i++) {
        const L = list[i], cx = W * L[0] + adv * (0.85 + i * 0.08), gy = H * L[1], len = W * L[2] * lm;
        // exhaust puffs leaving the stack behind the cab
        for (let k = 0; k < 3; k++) {
          const life = ((t * 0.55 + k * 0.33 + i * 0.21) % 1);
          el(c, cx + len * (0.200 - life * 0.42), gy - len * 0.68 - life * H * 0.030, len * (0.022 + life * 0.040), len * (0.016 + life * 0.032), 'rgba(150,158,156,' + ((1 - life) * 0.12 * L[3]).toFixed(3) + ')');
        }
        drawTruck(c, cx, gy, len, -t * 3.0 - i, L[4], 'rgba(232,196,126,0.65)', L[3]);
      }
      // sodium lamp heads: steady glow with a small hum
      const lamps = [[0.334, 0.180], [0.634, 0.176]];
      for (let i = 0; i < lamps.length; i++) {
        const hx = W * lamps[i][0], hy = H * lamps[i][1];
        const a = 0.50 + 0.07 * Math.sin(t * 13 + i * 2.1) - ((t % 2.9 + i) > 2.84 ? 0.18 : 0);
        glow(c, hx, hy + H * 0.01, W * 0.16, H * 0.12, G.lamp, 0.42 * a);
        el(c, hx, hy, W * 0.010, H * 0.008, '#ffe6b4');
      }
    }
  },

  /* ── 7. BARRICADE ─────────────────────────────────────────────── */
  barricade: {
    cam: { fx: 0.56, fy: 0.56, zoom: 0.045 },
    stat(c, W, H) {
      // night sky
      c.fillStyle = vgrad(c, 0, 0, 0, H * 0.60, [[0, '#06090b'], [0.55, '#0e1519'], [0.85, '#182025'], [1, '#232a2c']]);
      c.fillRect(0, 0, W, H * 0.60);
      // far skyline left + right
      const rs = mulberry(7101);
      c.fillStyle = '#0b1115';
      for (const side of [[0, 0.34], [0.64, 1]]) {
        let bx = W * side[0];
        while (bx < W * side[1]) { const bw = rr(rs, 0.025, 0.06) * W, bh = rr(rs, 0.10, 0.26) * H; c.fillRect(bx, H * 0.58 - bh, bw, bh + 2); bx += bw + rr(rs, 0.002, 0.01) * W; }
      }
      // low far blocks across the gap
      for (const bl of [[0.34, 0.42, 0.51], [0.42, 0.50, 0.49], [0.50, 0.57, 0.505], [0.57, 0.64, 0.515]]) {
        q(c, W * bl[0], H * bl[2], W * (bl[1] - bl[0]), H * 0.60 - H * bl[2], '#0c1216');
        q(c, W * bl[0], H * bl[2], W * (bl[1] - bl[0]), Math.max(1.2, H * 0.003), 'rgba(201,88,42,0.55)');
      }
      // horizon fire glow in the gap
      glow(c, W * 0.48, H * 0.575, W * 0.25, H * 0.09, G.ember, 0.50);
      q(c, W * 0.35, H * 0.556, W * 0.27, H * 0.010, 'rgba(201,88,42,0.85)');
      q(c, W * 0.41, H * 0.548, W * 0.05, H * 0.014, '#e8803a'); q(c, W * 0.50, H * 0.545, W * 0.03, H * 0.016, '#f0a04a');
      // near buildings left and right
      c.fillStyle = vgrad(c, 0, H * 0.20, 0, H * 0.66, [[0, '#0c1317'], [1, '#080d10']]);
      c.fillRect(0, H * 0.20, W * 0.30, H * 0.46);
      c.fillRect(W * 0.66, H * 0.22, W * 0.34, H * 0.44);
      q(c, 0, H * 0.20, W * 0.30, Math.max(1.5, H * 0.005), '#1d2b31'); q(c, W * 0.66, H * 0.22, W * 0.34, Math.max(1.5, H * 0.005), '#1d2b31');
      const rb = mulberry(7102);
      windows(c, rb, W * 0.035, H * 0.25, 4, 3, W * 0.042, H * 0.060, W * 0.02, H * 0.03, 0.12, '#070c0f', '#c08a3c', '#8fa5a8');
      windows(c, rb, W * 0.70, H * 0.27, 4, 3, W * 0.042, H * 0.060, W * 0.02, H * 0.03, 0.10, '#070c0f', '#c08a3c', '#8fa5a8');
      // wrecked car in the gap, against the fire glow
      const wx = W * 0.20, wb = H * 0.642;
      pl(c, [[wx, wb], [wx, wb - H * 0.035], [wx + W * 0.02, wb - H * 0.052], [wx + W * 0.055, wb - H * 0.056], [wx + W * 0.075, wb - H * 0.034], [wx + W * 0.105, wb - H * 0.030], [wx + W * 0.105, wb]], '#080d10');
      el(c, wx + W * 0.022, wb, W * 0.012, W * 0.012, '#05080a'); el(c, wx + W * 0.084, wb, W * 0.012, W * 0.012, '#05080a');
      pl(c, [[wx + W * 0.070, wb - H * 0.034], [wx + W * 0.086, wb - H * 0.072], [wx + W * 0.098, wb - H * 0.068], [wx + W * 0.090, wb - H * 0.032]], '#080d10'); // raised hood
      // road
      c.fillStyle = vgrad(c, 0, H * 0.60, 0, H, [[0, '#0e1417'], [0.45, '#0a0f12'], [1, '#06090b']]);
      c.fillRect(0, H * 0.60, W, H * 0.40);
      q(c, 0, H * 0.60, W, Math.max(2, H * 0.005), 'rgba(120,140,140,0.18)');
      // two soldiers behind cover (drawn before the barriers so the barriers hide their legs);
      // a thin warm rim copy on the barrel-fire side keeps each silhouette readable against the night
      const P = isPort(W, H), shB = P ? W * 0.42 : H * 0.30;
      const SOLDIERS = [[W * (P ? 0.385 : 0.405), 'aim'], [W * (P ? 0.700 : 0.595), 'stand']];
      for (const so of SOLDIERS) {
        figure(c, so[0] + Math.max(1.6, W * 0.0024), H * 0.742, shB, 'rgba(224,160,84,0.30)', so[1], 0, { flip: 1, arms: 'radio' });
        figure(c, so[0], H * 0.742, shB, '#070b0e', so[1], 0, { flip: 1, arms: 'radio' });
      }
      // jersey barriers: each segment shares its joint with the next one and the flared bases overlap,
      // so no gap opens between segments at ground level
      const segs = [[0.045, 0.358], [0.340, 0.648], [0.630, 0.955]];
      const rchip = mulberry(7103);
      for (let s = 0; s < segs.length; s++) {
        const x0 = W * segs[s][0], x1 = W * segs[s][1], tp = H * 0.652, bt = H * 0.772;
        pl(c, [[x0 + W * 0.010, tp], [x1 - W * 0.010, tp], [x1 + W * 0.010, bt], [x0 - W * 0.010, bt]], '#1d282d');
        pl(c, [[x0 + W * 0.010, tp], [x1 - W * 0.010, tp], [x1 - W * 0.008, tp + H * 0.010], [x0 + W * 0.012, tp + H * 0.010]], 'rgba(160,182,188,0.30)');
        q(c, x0 - W * 0.010, bt - H * 0.014, (x1 - x0) + W * 0.020, H * 0.014, 'rgba(5,8,10,0.55)');
        for (let k = 0; k < 4; k++) {
          const cx = rr(rchip, x0 + W * 0.02, x1 - W * 0.03);
          q(c, cx, tp + H * rr(rchip, 0.02, 0.09), W * rr(rchip, 0.006, 0.018), Math.max(1.5, H * 0.006), 'rgba(8,12,14,0.8)');
        }
        q(c, x0 + (x1 - x0) * 0.5, tp + H * 0.012, Math.max(1.2, W * 0.0025), bt - tp - H * 0.02, 'rgba(6,10,12,0.5)');
      }
      // burning barrel (drum body; flames drawn in dyn)
      const bg = barrBarrel(W, H), bx = bg.bx, bTop = bg.bTop, bBot = bg.bBot, bw = bg.bw;
      el(c, bx, bBot + H * 0.004, bw * 0.62, H * 0.014, 'rgba(3,5,7,0.6)');
      c.fillStyle = vgrad(c, bx - bw / 2, 0, bx + bw / 2, 0, [[0, '#1c1512'], [0.6, '#2a201b'], [1, '#1a1411']]);
      c.fillRect(bx - bw / 2, bTop, bw, bBot - bTop);
      q(c, bx - bw / 2, bTop, bw, Math.max(2, H * 0.008), 'rgba(215,154,54,0.42)');
      q(c, bx - bw / 2, bTop + (bBot - bTop) * 0.34, bw, Math.max(2, H * 0.008), '#3c2e24');
      q(c, bx - bw / 2, bBot - H * 0.012, bw, H * 0.012, '#15100d');
      q(c, bx + bw * 0.24, bTop + H * 0.012, Math.max(1.5, W * 0.004), bBot - bTop - H * 0.024, 'rgba(215,154,54,0.20)');
      // foreground debris
      q(c, W * 0.055, H * 0.905, W * 0.075, H * 0.014, '#10181c'); q(c, W * 0.075, H * 0.892, W * 0.04, H * 0.014, '#162026');
      q(c, W * 0.905, H * 0.875, W * 0.05, H * 0.05, '#0d1519'); q(c, W * 0.905, H * 0.875, W * 0.05, Math.max(1.5, H * 0.004), '#22323a');
      q(c, W * 0.335, H * 0.905, W * 0.02, H * 0.012, '#10181c');
    },
    dyn(c, W, H, t) {
      const fl = 0.75 + 0.25 * Math.sin(t * 9.1) + 0.10 * Math.sin(t * 17.3);
      const fl2 = 0.5 + 0.5 * Math.sin(t * 7.3 + 1.2);
      // distant fires + smoke columns
      glow(c, W * 0.48, H * 0.575, W * 0.25, H * 0.085, G.ember, 0.22 + 0.14 * fl);
      for (let col = 0; col < 3; col++) {
        const cx0 = W * (0.41 + col * 0.065), base = H * 0.545;
        for (let k = 0; k < 4; k++) {
          const life = ((t * 0.09 + k * 0.25 + col * 0.13) % 1);
          el(c, cx0 - life * W * 0.06 + Math.sin(life * 5 + col) * W * 0.015, base - life * H * 0.36, W * (0.018 + life * 0.045), H * (0.014 + life * 0.038), 'rgba(96,92,86,' + ((1 - life) * 0.16).toFixed(3) + ')');
        }
      }
      // barrel fire
      const bg = barrBarrel(W, H), bx = bg.bx, bTop = bg.bTop;
      glow(c, bx, H * 0.655, W * 0.26, H * 0.24, G.amber, 0.26 + 0.10 * fl);
      glow(c, bx, H * 0.86, W * 0.20, H * 0.055, G.fire, 0.20 + 0.08 * fl2);
      // flame tongues: outer, mid, core
      const layers = [
        { n: 5, col: '#b84a25', hMul: 1.00, wMul: 1.00, ph: 0 },
        { n: 4, col: '#d9792f', hMul: 0.72, wMul: 0.74, ph: 1.3 },
        { n: 3, col: '#f2c470', hMul: 0.42, wMul: 0.46, ph: 2.4 }
      ];
      for (let li = 0; li < layers.length; li++) {
        const L = layers[li];
        for (let i = 0; i < L.n; i++) {
          const u = L.n === 1 ? 0.5 : i / (L.n - 1);
          const gx0 = bx + (u - 0.5) * W * 0.092 * L.wMul;
          const hh = H * (0.085 + 0.035 * Math.sin(t * 7 + i * 1.9 + L.ph) + 0.02 * Math.sin(t * 11.3 + i + L.ph)) * L.hMul;
          const sw = Math.sin(t * 5.3 + i * 2.2 + L.ph) * W * 0.018 * L.hMul;
          const ww = W * 0.030 * L.wMul;
          c.fillStyle = L.col;
          c.beginPath();
          c.moveTo(gx0 - ww, bTop); c.quadraticCurveTo(gx0 - ww * 0.9, bTop - hh * 0.55, gx0 + sw, bTop - hh);
          c.quadraticCurveTo(gx0 + ww * 0.9, bTop - hh * 0.55, gx0 + ww, bTop); c.closePath(); c.fill();
        }
      }
      // sparks
      for (let i = 0; i < 10; i++) {
        const life = ((t * 0.55 + i * 0.137) % 1);
        const sx = bx + Math.sin(i * 3.3 + life * 4) * W * 0.055 * life + (i - 5) * W * 0.004;
        const sy = bTop - H * 0.06 - life * H * 0.30 + (1 - life) * H * 0.02;
        el(c, sx, sy, Math.max(1.1, W * 0.0022), Math.max(1.1, W * 0.0022), 'rgba(240,176,86,' + ((1 - life) * 0.9).toFixed(3) + ')');
      }
      // barrel smoke drifting up-left
      for (let k = 0; k < 4; k++) {
        const life = ((t * 0.15 + k * 0.25) % 1);
        el(c, bx - life * W * 0.15 + Math.sin(life * 5 + k) * W * 0.02, H * 0.64 - life * H * 0.36, W * (0.03 + life * 0.055), H * (0.022 + life * 0.040), 'rgba(150,146,136,' + ((1 - life) * 0.085).toFixed(3) + ')');
      }
      // road flare on the left + red smoke
      const fx = W * 0.175, fy = H * 0.835, fr = 0.85 + 0.15 * Math.sin(t * 11.7);
      glow(c, fx, fy - H * 0.01, W * 0.21, H * 0.15, G.red, 0.44 * fr);
      el(c, fx, H * 0.86, W * 0.15, H * 0.036, 'rgba(190,64,50,' + (0.22 * fr).toFixed(3) + ')');
      el(c, fx, fy, W * 0.008, W * 0.008, '#ffd0b0');
      el(c, fx, fy, W * 0.015, W * 0.015, 'rgba(232,96,74,0.5)');
      for (let k = 0; k < 6; k++) {
        const life = ((t * 0.22 + k * 0.17) % 1);
        el(c, fx + life * W * 0.13 + Math.sin(life * 5 + k * 1.4) * W * 0.025, fy - life * H * 0.36, W * (0.024 + life * 0.060), H * (0.018 + life * 0.045), 'rgba(176,80,62,' + ((1 - life) * 0.10).toFixed(3) + ')');
      }
    }
  },
  /* ── 8. CHECKPOINT ────────────────────────────────────────────── */
  checkpoint: {
    cam: { fx: 0.56, fy: 0.58, zoom: 0.040 },
    stat(c, W, H) {
      // night sky + a few stars
      c.fillStyle = vgrad(c, 0, 0, 0, H * 0.60, [[0, '#06090c'], [0.5, '#0d171d'], [0.85, '#15222a'], [1, '#1b2a31']]);
      c.fillRect(0, 0, W, H * 0.60);
      const rst = mulberry(8101);
      for (let i = 0; i < 10; i++) q(c, rr(rst, 0.02, 0.98) * W, rr(rst, 0.02, 0.30) * H, Math.max(1.2, W * 0.002), Math.max(1.2, W * 0.002), 'rgba(190,205,208,0.35)');
      // far hills
      pl(c, [[0, H * 0.575], [W * 0.18, H * 0.535], [W * 0.40, H * 0.562], [W * 0.68, H * 0.525], [W, H * 0.555], [W, H * 0.61], [0, H * 0.61]], '#0a1216');
      // faint city glow behind the hills, left of centre
      glow(c, W * 0.30, H * 0.575, W * 0.26, H * 0.055, G.amber, 0.15);
      // overhead sign gantry, empty plates
      q(c, W * 0.136, H * 0.225, W * 0.012, H * 0.375, '#0b1317'); q(c, W * 0.392, H * 0.225, W * 0.012, H * 0.375, '#0b1317');
      q(c, W * 0.128, H * 0.208, W * 0.285, H * 0.026, '#0d161a');
      q(c, W * 0.128, H * 0.208, W * 0.285, Math.max(1.5, H * 0.004), '#22323a');
      for (let k = 0; k < 8; k++) ln(c, W * (0.15 + k * 0.034), H * 0.208, W * (0.165 + k * 0.034), H * 0.234, '#0a1115', Math.max(1, W * 0.002));
      q(c, W * 0.152, H * 0.248, W * 0.105, H * 0.078, '#0b1419'); q(c, W * 0.275, H * 0.248, W * 0.105, H * 0.078, '#0b1419');
      q(c, W * 0.152, H * 0.248, W * 0.105, Math.max(1.5, H * 0.004), 'rgba(160,186,196,0.30)'); q(c, W * 0.275, H * 0.248, W * 0.105, Math.max(1.5, H * 0.004), 'rgba(160,186,196,0.30)');
      // guardrail
      q(c, 0, H * 0.592, W, Math.max(2, H * 0.007), '#1a262b');
      for (let x = W * 0.02; x < W; x += W * 0.078) q(c, x, H * 0.592, Math.max(2, W * 0.004), H * 0.030, '#121b1f');
      // road
      c.fillStyle = vgrad(c, 0, H * 0.605, 0, H, [[0, '#0c1317'], [0.45, '#0a0f12'], [1, '#06090b']]);
      c.fillRect(0, H * 0.605, W, H * 0.395);
      q(c, 0, H * 0.605, W, Math.max(2, H * 0.004), '#202e34');
      // lane lines in perspective
      pl(c, [[W * 0.398, H * 0.607], [W * 0.404, H * 0.607], [W * 0.062, H], [W * 0.028, H]], 'rgba(170,184,180,0.22)');
      pl(c, [[W * 0.468, H * 0.607], [W * 0.474, H * 0.607], [W * 0.84, H], [W * 0.876, H]], 'rgba(170,184,180,0.22)');
      const ca = [W * 0.437, H * 0.607], cb = [W * 0.408, H];
      for (let k = 0; k < 6; k++) {
        const s0 = k / 6, s1 = (k + 0.58) / 6;
        const w0 = W * (0.003 + s0 * 0.008), w1 = W * (0.003 + s1 * 0.008);
        const x0 = lerp(ca[0], cb[0], s0), y0 = lerp(ca[1], cb[1], s0), x1 = lerp(ca[0], cb[0], s1), y1 = lerp(ca[1], cb[1], s1);
        pl(c, [[x0 - w0 / 2, y0], [x0 + w0 / 2, y0], [x1 + w1 / 2, y1], [x1 - w1 / 2, y1]], 'rgba(190,195,180,0.24)');
      }
      // hazard barriers across the lanes
      for (const b of [[0.285, 0.405], [0.415, 0.535], [0.545, 0.665]]) {
        const x0 = W * b[0], bw = W * (b[1] - b[0]), y0 = H * 0.668, bh = H * 0.060;
        hazardRect(c, x0, y0, bw, bh, '#b9862f', '#141b1f', Math.max(8, W * 0.016));
        q(c, x0, y0, bw, Math.max(2, H * 0.006), '#22313a');
        q(c, x0, y0 + bh - H * 0.008, bw, H * 0.008, 'rgba(5,8,10,0.6)');
        q(c, x0 + bw * 0.06, y0 + bh, Math.max(2, W * 0.005), H * 0.018, '#10181c'); q(c, x0 + bw * 0.88, y0 + bh, Math.max(2, W * 0.005), H * 0.018, '#10181c');
      }
      // traffic cones
      for (const cn of [[0.272, 0.782], [0.542, 0.788], [0.632, 0.746]]) {
        const x = W * cn[0], b = H * cn[1], cw = W * 0.020, chh = H * 0.050;
        q(c, x - cw * 0.62, b - H * 0.008, cw * 1.24, H * 0.008, '#10181c');
        pl(c, [[x - cw * 0.42, b - H * 0.008], [x, b - chh], [x + cw * 0.42, b - H * 0.008]], '#b25a28');
        q(c, x - cw * 0.26, b - chh * 0.58, cw * 0.52, Math.max(1.5, H * 0.007), 'rgba(201,207,196,0.55)');
      }
      // floodlight mast
      const mxL0 = 0.606 * W, mxR0 = 0.644 * W, mxL1 = 0.616 * W, mxR1 = 0.634 * W, mBase = 0.872 * H, mTop = 0.165 * H;
      c.strokeStyle = '#0b1317'; c.lineWidth = Math.max(2.5, W * 0.005); c.lineCap = 'butt';
      seg(c, [mxL0, mBase], [mxL1, mTop]); seg(c, [mxR0, mBase], [mxR1, mTop]);
      c.lineWidth = Math.max(1, W * 0.0018);
      for (let k = 0; k < 10; k++) {
        const u0 = k / 10, u1 = (k + 1) / 10, y0 = lerp(mBase, mTop, u0), y1 = lerp(mBase, mTop, u1);
        seg(c, [lerp(mxL0, mxL1, u0), y0], [lerp(mxR0, mxR1, u1), y1]); seg(c, [lerp(mxR0, mxR1, u0), y0], [lerp(mxL0, mxL1, u1), y1]);
      }
      q(c, W * 0.566, H * 0.150, W * 0.118, Math.max(3, H * 0.011), '#0b1317');
      for (const lx of [0.580, 0.625, 0.670]) { q(c, W * lx - W * 0.022, H * 0.160, W * 0.044, H * 0.016, '#131e23'); }
      q(c, W * 0.590, H * 0.860, W * 0.072, H * 0.014, '#0c1418');
      q(c, W * 0.668, H * 0.842, W * 0.048, H * 0.032, '#0c1418');
      q(c, W * 0.668, H * 0.842, W * 0.048, Math.max(1.5, H * 0.004), '#22323a');
      // fence line left of the lanes
      c.strokeStyle = 'rgba(80,100,108,0.5)'; c.lineWidth = Math.max(1, W * 0.002);
      for (let x = 0.02; x < 0.26; x += 0.03) { const bx = W * x, by = H * (0.612 + x * 0.06); seg(c, [bx, by], [bx, by - H * 0.045]); }
      seg(c, [W * 0.015, H * 0.60], [W * 0.26, H * 0.635], 'rgba(80,100,108,0.45)', Math.max(1, W * 0.002));
      seg(c, [W * 0.015, H * 0.575], [W * 0.26, H * 0.612], 'rgba(80,100,108,0.35)', Math.max(1, W * 0.002));
    },
    dyn(c, W, H, t) {
      const P = isPort(W, H);
      const fl = 0.88 + 0.07 * Math.sin(t * 8.3) + ((t % 2.3) > 2.2 ? -0.18 : 0);
      // floodlight cone + pool
      c.save();
      c.fillStyle = vgrad(c, 0, H * 0.17, 0, H * 0.88, [[0, 'rgba(198,216,220,' + (0.22 * fl).toFixed(3) + ')'], [0.55, 'rgba(198,216,220,' + (0.09 * fl).toFixed(3) + ')'], [1, 'rgba(198,216,220,0)']]);
      c.beginPath(); c.moveTo(W * 0.602, H * 0.172); c.lineTo(W * 0.648, H * 0.172); c.lineTo(W * 0.935, H * 0.875); c.lineTo(W * 0.175, H * 0.875); c.closePath(); c.fill();
      c.restore();
      el(c, W * 0.54, H * 0.795, W * 0.31, H * 0.075, 'rgba(198,216,220,' + (0.15 * fl).toFixed(3) + ')');
      for (const lx of [0.580, 0.625, 0.670]) {
        glow(c, W * lx, H * 0.178, W * 0.085, H * 0.065, G.cold, 0.42 * fl);
        q(c, W * lx - W * 0.017, H * 0.172, W * 0.034, Math.max(2, H * 0.005), 'rgba(232,244,242,' + (0.75 * fl + 0.2).toFixed(3) + ')');
      }
      // stopped cars in the left lane, brake lights toward us
      const tap = (t > 1.25 && t < 1.8) ? 0.22 * Math.sin(clamp01((t - 1.25) / 0.55) * Math.PI) : 0;
      const cars = [
        [0.125, 0.802, 0.200, '#141f25', Math.min(1, 0.84 + 0.14 * Math.sin(t * 2.2) + tap)],
        [0.235, 0.730, 0.145, '#111b20', 0.80 + 0.10 * Math.sin(t * 1.7 + 1)],
        [0.305, 0.682, 0.100, '#0f181d', 0.76]
      ];
      for (let i = 0; i < cars.length; i++) {
        const C = cars[i];
        el(c, W * C[0], H * C[1] + H * 0.006, W * C[2] * 0.52, H * 0.016, 'rgba(190,64,50,' + (0.11 * C[4]).toFixed(3) + ')');
        drawCarRear(c, W * C[0], H * C[1], W * C[2], C[3], '#0a1216', C[4], 0.6);
      }
      // walking figure moving from the car toward the barrier
      if (t > 0.95) {
        const nt = clamp01((t - 0.95) / 1.5);
        figure(c, W * (0.225 + easeOut(nt) * 0.115), H * 0.764, H * (P ? 0.135 : Math.max(0.165, (W / H) * 0.092)), '#080d10', 'walk', t * 1.9, { flip: 1 });
      }
      // lit triage tent on the right
      const tf = 0.90 + 0.08 * Math.sin(t * 5.1) + ((t % 3.1) > 3.0 ? -0.10 : 0);
      const tx0 = W * (P ? 0.700 : 0.765), tx1 = W * 0.988, tTop = H * 0.565, tBot = H * 0.752, tApex = H * 0.452, tcx = (tx0 + tx1) / 2, tw = tx1 - tx0;
      // translucent lit back wall
      c.fillStyle = vgrad(c, 0, tTop, 0, tBot, [[0, 'rgba(236,206,144,' + (0.90 * tf).toFixed(3) + ')'], [0.55, 'rgba(214,172,106,' + (0.78 * tf).toFixed(3) + ')'], [1, 'rgba(150,112,66,' + (0.62 * tf).toFixed(3) + ')']]);
      c.fillRect(tx0, tTop, tw, tBot - tTop);
      // bench + doorway slit (behind the people)
      const hSit = H * 0.148, hStd = H * (P ? 0.168 : 0.182), sxz = tx0 + tw * (P ? 0.30 : 0.25);
      q(c, tx0 + tw * 0.055, tBot - hSit * 0.300, tw * 0.450, hSit * 0.075, 'rgba(12,18,20,0.70)');
      q(c, tx0 + tw * 0.085, tBot - hSit * 0.300, tw * 0.022, hSit * 0.300, 'rgba(12,18,20,0.70)');
      q(c, tx0 + tw * 0.450, tBot - hSit * 0.300, tw * 0.022, hSit * 0.300, 'rgba(12,18,20,0.70)');
      if (!P) pl(c, [[W * 0.852, H * 0.585], [W * 0.892, H * 0.585], [W * 0.898, tBot], [W * 0.846, tBot]], 'rgba(8,12,14,0.60)');
      // silhouettes inside the tent (sitter on the bench, one standing with a radio)
      figure(c, W * (P ? 0.905 : 0.928), tBot - H * 0.002, hStd, 'rgba(14,20,22,0.86)', 'stand', 0, { flip: -1, arms: 'radio' });
      figure(c, sxz, tBot - H * 0.002, hSit, 'rgba(14,20,22,0.82)', 'sit', 0, { flip: 1 });
      // right side wall, slightly darker
      if (!P) pl(c, [[tx1, tTop], [tx1, tBot], [W * 0.962, tBot], [W * 0.962, H * 0.60]], 'rgba(10,16,19,0.42)');
      // roof
      pl(c, [[tx0 - W * 0.012, tTop + H * 0.008], [tcx, tApex], [tx1 + W * 0.012, tTop + H * 0.008]], '#182328');
      pl(c, [[tx0 - W * 0.012, tTop + H * 0.008], [tcx, tApex], [tx1 + W * 0.012, tTop + H * 0.008], [tx1 + W * 0.012, tTop + H * 0.020], [tcx, tApex + H * 0.012], [tx0 - W * 0.012, tTop + H * 0.020]], 'rgba(4,7,9,0.5)');
      ln(c, tx0 - W * 0.012, tTop + H * 0.008, tx0 + W * 0.010, tBot, '#0c1418', Math.max(1.5, W * 0.003));
      ln(c, tx1 + W * 0.012, tTop + H * 0.008, W, tBot, '#0c1418', Math.max(1.5, W * 0.003));
      ln(c, tx0, tTop, tx0, tBot, '#0c1418', Math.max(1.5, W * 0.003));
      ln(c, tx1, tTop + H * 0.004, tx1, tBot, '#0c1418', Math.max(1.5, W * 0.003));
      // guy ropes
      ln(c, tcx, tApex, tx0 - W * 0.030, tBot + H * 0.028, 'rgba(160,175,180,0.28)', Math.max(1, W * 0.002));
      ln(c, tcx, tApex, W * 1.0, tBot + H * 0.012, 'rgba(160,175,180,0.28)', Math.max(1, W * 0.002));
      glow(c, tcx, H * 0.585, W * 0.11, H * 0.10, G.lamp, 0.20 * tf);
      el(c, tcx, H * 0.792, W * 0.115, H * 0.022, 'rgba(215,170,100,' + (0.14 * tf).toFixed(3) + ')');
      // guards on the road in front of the striped barrier: side by side, clear of each other
      const gh = P ? W * 0.33 : Math.max(H * 0.265, W * 0.152);
      figure(c, W * (P ? 0.335 : 0.40), H * 0.752, gh, '#070c0f', 'stand', 0, { flip: -1, arms: 'rifleLow' });
      figure(c, W * (P ? 0.525 : 0.56), H * 0.754, gh * 1.02, '#070c0f', 'stand', 0, { flip: -1, arms: 'torch', build: 'f' });
    }
  },

  /* ── 9. LONE STREET ───────────────────────────────────────────── */
  lone_street: {
    cam: { fx: 0.56, fy: 0.58, zoom: 0.035 },
    stat(c, W, H) {
      // near-black sky with a cold haze low down
      c.fillStyle = vgrad(c, 0, 0, 0, H * 0.67, [[0, '#05080b'], [0.55, '#0b141a'], [1, '#101b21']]);
      c.fillRect(0, 0, W, H * 0.67);
      // far street end blocks
      q(c, W * 0.24, H * 0.585, W * 0.14, H * 0.075, '#090f13'); q(c, W * 0.40, H * 0.565, W * 0.12, H * 0.095, '#0a1014'); q(c, W * 0.55, H * 0.59, W * 0.16, H * 0.07, '#090f13'); q(c, W * 0.72, H * 0.575, W * 0.09, H * 0.085, '#0a1014');
      // a last ember glow far down the street
      glow(c, W * 0.475, H * 0.625, W * 0.20, H * 0.05, G.ember, 0.11);
      // left buildings
      c.fillStyle = vgrad(c, 0, H * 0.08, 0, H * 0.67, [[0, '#0a1014'], [0.6, '#080d11'], [1, '#070b0e']]);
      c.fillRect(0, H * 0.08, W * 0.235, H * 0.585);
      q(c, 0, H * 0.08, W * 0.235, Math.max(1.5, H * 0.005), 'rgba(70,90,100,0.35)');
      const rw = mulberry(9101);
      windows(c, rw, W * 0.035, H * 0.15, 3, 4, W * 0.042, H * 0.055, W * 0.02, H * 0.028, 0.08, '#05090c', '#a87a34', '#3a4c54');
      // fire escape zigzag
      c.strokeStyle = '#04080a'; c.lineWidth = Math.max(2, W * 0.0045);
      for (const fy of [0.28, 0.37, 0.46]) seg(c, [W * 0.045, H * fy], [W * 0.185, H * fy]);
      seg(c, [W * 0.06, H * 0.28], [W * 0.17, H * 0.37]); seg(c, [W * 0.17, H * 0.37], [W * 0.06, H * 0.46]);
      seg(c, [W * 0.05, H * 0.25], [W * 0.05, H * 0.46]); seg(c, [W * 0.18, H * 0.26], [W * 0.18, H * 0.37]);
      // right buildings
      c.fillStyle = vgrad(c, 0, H * 0.12, 0, H * 0.675, [[0, '#0a1014'], [0.6, '#080d11'], [1, '#070b0e']]);
      c.fillRect(W * 0.80, H * 0.12, W * 0.20, H * 0.555);
      q(c, W * 0.80, H * 0.12, W * 0.20, Math.max(1.5, H * 0.005), 'rgba(70,90,100,0.35)');
      windows(c, rw, W * 0.83, H * 0.18, 2, 4, W * 0.042, H * 0.055, W * 0.028, H * 0.028, 0.09, '#05090c', '#a87a34', '#3a4c54');
      q(c, W * 0.835, H * 0.50, W * 0.115, H * 0.17, '#070c0f');
      for (let sy = 0; sy < 7; sy++) q(c, W * 0.835, H * (0.512 + sy * 0.022), W * 0.115, Math.max(1, H * 0.003), 'rgba(70,86,92,0.25)');
      // utility pole + wires
      ln(c, W * 0.885, H * 0.70, W * 0.885, H * 0.095, '#070b0e', Math.max(3, W * 0.007));
      ln(c, W * 0.845, H * 0.150, W * 0.925, H * 0.150, '#070b0e', Math.max(2.5, W * 0.005));
      for (const ix of [0.85, 0.885, 0.92]) q(c, W * ix - W * 0.005, H * 0.140, W * 0.010, H * 0.012, '#0b1115');
      c.strokeStyle = 'rgba(5,8,10,0.95)'; c.lineWidth = Math.max(1, H * 0.0022);
      for (const off of [0, 0.028, 0.052]) { c.beginPath(); c.moveTo(W * 0.85, H * (0.152 + off)); c.quadraticCurveTo(W * 0.45, H * (0.255 + off), W * 0.02, H * (0.18 + off)); c.stroke(); }
      c.beginPath(); c.moveTo(W * 0.925, H * 0.152); c.quadraticCurveTo(W * 0.97, H * 0.26, W, H * 0.30); c.stroke();
      // sidewalk + road
      q(c, 0, H * 0.655, W, H * 0.022, '#11191d');
      q(c, 0, H * 0.655, W, Math.max(1.5, H * 0.004), '#23323a');
      c.fillStyle = vgrad(c, 0, H * 0.675, 0, H, [[0, '#0b1114'], [0.5, '#080d10'], [1, '#05080a']]);
      c.fillRect(0, H * 0.675, W, H * 0.325);
      // stalled sedan (left of centre), nose toward the right; one unit keeps it from stretching
      drawSedanSide(c, W, H);
      // curb foreground + drain grate
      q(c, W * 0.54, H * 0.935, W * 0.075, H * 0.014, '#0a1013');
      for (let k = 0; k < 5; k++) q(c, W * (0.548 + k * 0.013), H * 0.938, Math.max(1.5, W * 0.004), H * 0.008, '#040709');
      // low fog band
      fogBand(c, W, H * 0.60, H * 0.88, '160,172,170', 0.085);
    },
    dyn(c, W, H, t) {
      const P = isPort(W, H);
      const sv = sedanGeom(W, H), hx = sv.x0 + sv.len * 0.952, hy = sv.gy - sv.len * 0.214;
      // broken headlight: amber, with a small flicker and one slow dip
      const dip = ((t % 2.4) > 2.24) ? 0.55 : 1;
      const a = (0.86 + 0.10 * Math.sin(t * 9.7) + 0.05 * Math.sin(t * 23.1)) * dip;
      const fxp = W * (P ? 0.745 : 0.66) + Math.sin(t * 0.8) * W * 0.006, fgy = H * (P ? 0.816 : 0.802), fh = H * (P ? 0.212 : 0.355);
      // beam through the fog toward the figure
      c.save();
      c.fillStyle = vgrad(c, hx, hy, fxp + W * 0.12, hy, [[0, 'rgba(232,190,110,' + (0.18 * a).toFixed(3) + ')'], [0.6, 'rgba(232,190,110,' + (0.06 * a).toFixed(3) + ')'], [1, 'rgba(232,190,110,0)']]);
      c.beginPath(); c.moveTo(hx, hy - sv.len * 0.030); c.lineTo(fxp + W * 0.10, fgy - fh * 0.92); c.lineTo(fxp + W * 0.16, fgy + H * 0.04); c.lineTo(hx, hy + sv.len * 0.040); c.closePath(); c.fill();
      c.restore();
      el(c, fxp, fgy + H * 0.014, W * 0.19, H * 0.030, 'rgba(215,170,96,' + (0.13 * a).toFixed(3) + ')');
      glow(c, hx, hy, sv.len * 0.085, sv.len * 0.075, G.lamp, 0.62 * a);
      el(c, hx, hy, Math.max(2, sv.len * 0.020), Math.max(2, sv.len * 0.017), '#ffe2a8');
      q(c, hx - sv.len * 0.018, sv.gy + H * 0.012, sv.len * 0.036, H * 0.07, 'rgba(224,170,90,' + (0.11 * a).toFixed(3) + ')');
      // drifting fog patches
      for (let i = 0; i < 2; i++) {
        const fx = ((t * (0.022 + i * 0.010) + i * 0.5) % 1.3 - 0.15) * W;
        el(c, fx, H * (0.725 + i * 0.07), W * 0.34, H * 0.045, 'rgba(170,180,176,0.045)');
      }
      // the lone infected: rim light from the headlight, then the dark figure on top
      glow(c, fxp - W * 0.02, fgy - fh * 0.33, W * 0.06, fh * 0.30, G.amber, 0.10 * a);
      figure(c, fxp - W * 0.005, fgy, fh, '#7a5628', 'hunch', 0, { flip: -1 });
      figure(c, fxp, fgy, fh, '#05090b', 'hunch', 0, { flip: -1 });
      // ash drifting down through the beam
      for (let i = 0; i < 4; i++) {
        const life = ((t * 0.12 + i * 0.27) % 1);
        const ax = W * 0.45 + i * W * 0.052 + Math.sin(life * 6 + i) * W * 0.02 + life * W * 0.05;
        const ay = H * 0.56 + life * H * 0.26;
        el(c, ax, ay, Math.max(1, W * 0.0018), Math.max(1, W * 0.0018), 'rgba(240,210,150,' + (0.30 * (1 - life * 0.6) * a).toFixed(3) + ')');
      }
    }
  }
};

// barrel position: in portrait it moves right so it stays clear of the second soldier
function barrBarrel(W, H) {
  const P = isPort(W, H);
  return { bx: W * (P ? 0.835 : 0.765), bTop: H * 0.70, bBot: H * 0.862, bw: P ? W * 0.095 : W * 0.105 };
}

/* ── shared geometry: NEWS DESK monitor wall ─────────────────────── */
function ndMonRect(W, H, col, row) {
  const px = W * 0.27, py = H * 0.125, pw = W * 0.585, ph = H * 0.40;
  const cw = pw / 5, ch = ph / 3;
  return [px + col * cw + cw * 0.10, py + row * ch + ch * 0.13, cw * 0.80, ch * 0.74];
}
function ndScreen(c, x, y, w, h, idx) {
  const r = mulberry(7000 + idx * 97);
  const bases = ['#12232b', '#142a30', '#1a2429', '#1d2a2c', '#101c23'];
  q(c, x, y, w, h, bases[idx % 5]);
  const kind = idx % 4;
  if (kind === 0) {
    q(c, x + w * 0.10, y + h * 0.16, w * (0.35 + r() * 0.3), h * 0.10, 'rgba(196,208,204,0.50)');
    q(c, x + w * 0.10, y + h * 0.38, w * (0.25 + r() * 0.35), h * 0.10, 'rgba(215,154,54,0.55)');
    q(c, x + w * 0.10, y + h * 0.60, w * (0.45 + r() * 0.3), h * 0.10, 'rgba(96,140,150,0.55)');
  } else if (kind === 1) {
    // donut chart: pale ring with one amber segment, plus two caption bars
    c.lineCap = 'butt'; c.lineWidth = Math.max(1.2, h * 0.085);
    c.strokeStyle = 'rgba(196,208,204,0.40)'; c.beginPath(); c.arc(x + w * 0.68, y + h * 0.46, h * 0.235, Math.PI * 0.72, Math.PI * 2.28); c.stroke();
    c.strokeStyle = 'rgba(215,154,54,0.66)'; c.beginPath(); c.arc(x + w * 0.68, y + h * 0.46, h * 0.235, -Math.PI * 0.28, Math.PI * 0.72); c.stroke();
    q(c, x + w * 0.08, y + h * 0.24, w * 0.34, h * 0.09, 'rgba(196,208,204,0.42)');
    q(c, x + w * 0.08, y + h * 0.52, w * 0.26, h * 0.09, 'rgba(215,154,54,0.5)');
  } else if (kind === 2) {
    c.strokeStyle = 'rgba(120,170,180,0.7)'; c.lineWidth = Math.max(1.2, h * 0.05); c.beginPath();
    for (let k = 0; k <= 10; k++) { const px = x + w * (0.08 + k * 0.084), py = y + h * (0.52 + 0.2 * Math.sin(k * 1.1 + idx)); if (k === 0) c.moveTo(px, py); else c.lineTo(px, py); }
    c.stroke();
    q(c, x + w * 0.08, y + h * 0.16, w * 0.30, h * 0.08, 'rgba(196,208,204,0.36)');
  } else {
    pl(c, [[x, y], [x + w * 0.62, y], [x + w * 0.38, y + h], [x, y + h]], 'rgba(215,154,54,0.20)');
    q(c, x + w * 0.68, y + h * 0.22, w * 0.20, h * 0.20, 'rgba(196,208,204,0.34)');
    q(c, x + w * 0.68, y + h * 0.56, w * 0.24, h * 0.12, 'rgba(196,208,204,0.22)');
  }
}
/* ── shared geometry: MAP TABLE display (bilinear screen mapping) ── */
function mpUV(u, v, W, H) {
  const ax = 0.12 * W, ay = 0.115 * H, bx = 0.88 * W, by = 0.095 * H, cx = 0.94 * W, cy = 0.755 * H, dx = 0.06 * W, dy = 0.815 * H;
  return [lerp(lerp(ax, bx, u), lerp(dx, cx, u), v), lerp(lerp(ay, by, u), lerp(dy, cy, u), v)];
}
const MAP_LAND = [
  [[0.08, 0.12], [0.30, 0.08], [0.36, 0.22], [0.28, 0.30], [0.32, 0.42], [0.24, 0.52], [0.16, 0.40], [0.10, 0.26]],
  [[0.24, 0.56], [0.32, 0.54], [0.34, 0.70], [0.28, 0.90], [0.22, 0.76]],
  [[0.44, 0.16], [0.56, 0.14], [0.58, 0.26], [0.52, 0.34], [0.46, 0.28]],
  [[0.47, 0.42], [0.58, 0.40], [0.60, 0.58], [0.54, 0.80], [0.48, 0.62]],
  [[0.62, 0.12], [0.88, 0.10], [0.93, 0.26], [0.82, 0.36], [0.70, 0.34], [0.64, 0.26]],
  [[0.76, 0.44], [0.84, 0.42], [0.86, 0.56], [0.80, 0.62], [0.75, 0.54]],
  [[0.80, 0.74], [0.90, 0.72], [0.92, 0.84], [0.84, 0.88]],
  [[0.36, 0.10], [0.42, 0.09], [0.44, 0.16], [0.38, 0.18]]
];
// [u, v, ignite time (s), size]
const MAP_PIPS = [
  [0.22, 0.24, 0.55, 1.0], [0.28, 0.33, 0.95, 1.0], [0.20, 0.36, 1.15, 0.9], [0.30, 0.20, 1.20, 0.9], [0.26, 0.70, 1.35, 0.9], [0.29, 0.80, 1.50, 0.8],
  [0.50, 0.22, 1.10, 1.1], [0.54, 0.28, 1.35, 1.0], [0.50, 0.48, 1.20, 1.0], [0.55, 0.55, 1.50, 1.0], [0.52, 0.68, 1.80, 0.9],
  [0.68, 0.20, 1.30, 1.1], [0.76, 0.24, 1.55, 1.0], [0.86, 0.18, 1.90, 0.9], [0.68, 0.30, 1.70, 1.0], [0.82, 0.32, 2.00, 0.9],
  [0.80, 0.50, 2.00, 1.0], [0.78, 0.55, 2.20, 0.8], [0.84, 0.78, 2.50, 0.9], [0.88, 0.80, 2.75, 0.8], [0.12, 0.20, 1.60, 0.8],
  [0.63, 0.16, 2.10, 0.8], [0.44, 0.60, 2.40, 0.9], [0.90, 0.46, 2.60, 0.8]
];
// [pip index A, pip index B, arc start time (s)]
const MAP_ARCS = [[0, 6, 1.9], [6, 11, 2.2], [5, 18, 2.5], [16, 19, 2.9], [9, 12, 2.4], [7, 14, 2.7], [13, 19, 3.0], [2, 3, 2.1]];

export const FILM_KEYS = ['dawn_city', 'platform', 'hospital', 'newsdesk', 'map_table', 'convoy', 'barricade', 'checkpoint', 'lone_street'];

const LAYERS = new Map();
function getLayer(key, W, H, k, drawStatic) {
  const kk = key + ':' + Math.round(W) + 'x' + Math.round(H) + '@' + k.toFixed(2);
  let cv = LAYERS.get(kk);
  if (cv) return cv;
  try {
    cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(W * k));
    cv.height = Math.max(1, Math.round(H * k));
    const c = cv.getContext('2d');
    c.scale(k, k);
    drawStatic(c, W, H);
  } catch (err) { return null; }
  if (LAYERS.size >= 14) { const first = LAYERS.keys().next().value; LAYERS.delete(first); }
  LAYERS.set(kk, cv);
  return cv;
}

export function drawFilmShot(ctx, W, H, key, t, p, opts) {
  if (!ctx || !(W > 0) || !(H > 0)) return;
  opts = opts || {};
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  const S = SHOTS[key];
  ctx.fillStyle = '#06090c'; ctx.fillRect(0, 0, W, H);
  if (!S) { ctx.restore(); return; }
  t = +t || 0; p = clamp01(+p || 0);
  const rm = !!opts.reducedMotion;
  let k = 1;
  try { const m = ctx.getTransform(); if (m && m.a) k = Math.max(0.75, Math.min(2, m.a)); } catch (err) { k = 1; }
  // camera: slow push-in around the focus point, never revealing an edge
  const zoom = 1 + S.cam.zoom * ease(p) * (rm ? 0.35 : 1);
  const fx = S.cam.fx * W, fy = S.cam.fy * H;
  ctx.save();
  ctx.translate(fx, fy); ctx.scale(zoom, zoom); ctx.translate(-fx, -fy);
  ctx.translate((0.5 - ease(p)) * W * 0.012 * (rm ? 0.3 : 1), (0.5 - ease(p)) * H * 0.008 * (rm ? 0.3 : 1));
  let layer = null;
  if (typeof document !== 'undefined') layer = getLayer(key, W, H, k, (cc, w, h) => S.stat(cc, w, h));
  if (layer) ctx.drawImage(layer, 0, 0, W, H);
  else S.stat(ctx, W, H);
  if (S.dyn) { try { S.dyn(ctx, W, H, t, p, rm, k); } catch (err) { /* one bad frame must not stop the film */ } }
  ctx.restore();
  vignette(ctx, W, H, rm ? 0.34 : 0.46);
  ctx.restore();
}

/* ── end card backdrop: amber night street (title shot) ──────────────
   One light source: the amber glow at the far end of the street. Flat
   shapes, muted palette, no painted letters. The HTML end card sits on
   top; the canvas draws the sky, stars, street, buildings and scanlines. */
const END_STARS = (() => {
  const r = mulberry(20261228);
  const out = [];
  for (let i = 0; i < 320; i++) {
    const x = r(), y = r() * 0.92;
    const big = r() < 0.08;
    const tw = r() < 0.3 && x > 0.33 && x < 0.67 && y < 0.42;
    out.push({
      x, y, s: big ? 1.4 + r() * 0.8 : 0.5 + r() * 0.7,
      a: big ? 0.45 + r() * 0.35 : 0.14 + r() * 0.42,
      tw, sp: 0.8 + r() * 2.0, ph: r() * TAU, warm: r() < 0.4
    });
  }
  return out;
})();
const END_MOTES = (() => {
  const r = mulberry(424242);
  const out = [];
  for (let i = 0; i < 12; i++) {
    out.push({ x: 0.36 + r() * 0.28, y: r(), k: 0.5 + r() * 1.1, ph: r() * TAU, s: 7 + r() * 13, a: 0.07 + r() * 0.10 });
  }
  return out;
})();
// [side, z0 (near), z1 (far), |x| wall, height] — sorted far to near at draw time.
const END_BUILDINGS = [
  [-1, 98, 150, 5.0, 11], [1, 104, 160, 4.8, 10],
  [-1, 74, 96, 4.4, 17], [1, 80, 102, 4.4, 16],
  [-1, 58, 72, 5.1, 14], [1, 62, 78, 5.0, 19],
  [-1, 45, 56, 4.5, 20], [1, 48, 60, 4.5, 13],
  [-1, 35, 44, 4.9, 15], [1, 38, 47, 4.9, 22],
  [-1, 27, 34, 4.3, 22], [1, 29, 37, 4.3, 17],
  [-1, 20.5, 26.5, 4.7, 16], [1, 22, 28.5, 4.8, 24],
  [-1, 15.5, 20, 4.4, 24], [1, 16.5, 21.5, 4.4, 18],
  [-1, 11.5, 15, 4.8, 19], [1, 12, 16, 4.7, 23],
  [-1, 7.5, 11, 4.5, 30], [1, 8, 11.5, 4.5, 27]
];
let _endDotSprite = null;
function endDotSprite() {
  if (_endDotSprite) return _endDotSprite;
  try {
    const cv = document.createElement('canvas');
    cv.width = 32; cv.height = 32;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(244,196,112,1)');
    g.addColorStop(0.35, 'rgba(224,162,64,0.42)');
    g.addColorStop(1, 'rgba(215,154,54,0)');
    c.fillStyle = g; c.fillRect(0, 0, 32, 32);
    _endDotSprite = cv;
  } catch (err) { _endDotSprite = null; }
  return _endDotSprite;
}
function pathQuad(c, a, b, d, e) {
  c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.closePath();
}
function endGeom(W, H) {
  const portrait = H > W * 1.05;
  return { portrait, hz: H * (portrait ? 0.6 : 0.585), f: Math.min(W, H) * (portrait ? 1.14 : 1.2) };
}
function drawEndStatic(c, W, H) {
  const rnd = mulberry(9091);
  const portrait = H > W * 1.05, hz = H * (portrait ? 0.6 : 0.585), f = Math.min(W, H) * (portrait ? 1.14 : 1.2);
  const camH = 1.6;
  const proj = (X, Y, Z) => [W * 0.5 + (X / Z) * f, hz - ((Y - camH) / Z) * f];
  // 1. night sky
  c.fillStyle = vgrad(c, 0, 0, 0, hz, [[0, '#04060a'], [0.42, '#080b0f'], [0.76, '#12100d'], [1, '#24190e']]);
  c.fillRect(0, 0, W, hz + 2);
  c.fillStyle = '#06080b'; c.fillRect(0, hz, W, H - hz);
  // 2. stars + soft specks
  for (const s of END_STARS) {
    c.globalAlpha = s.a;
    c.fillStyle = s.warm ? '#e2b268' : '#d8d2c2';
    c.fillRect(Math.round(s.x * W), Math.round(s.y * hz * 0.98), s.s, s.s);
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 44; i++) {
    const bx = W * (0.06 + rnd() * 0.88), by = hz * (0.06 + rnd() * 0.82), br = 1.4 + rnd() * (portrait ? 4.6 : 6.4);
    c.globalAlpha = 0.05 + rnd() * 0.1;
    c.fillStyle = rnd() < 0.55 ? '#d79a36' : '#c9cfc4';
    c.beginPath(); c.arc(bx, by, br, 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
  // 3. amber glow at the far end of the street (the one light source)
  const grx = Math.min(W * 0.72, H * 0.64), gry = grx * (portrait ? 0.78 : 0.85);
  glow(c, W * 0.5, hz, grx, gry, '232,168,78', 0.56);
  glow(c, W * 0.5, hz, grx * 0.38, gry * 0.5, '248,200,112', 0.64);
  glow(c, W * 0.5, hz - 2, grx * 0.6, Math.max(14, gry * 0.2), '252,214,132', 0.5);
  // 4. distant skyline inside the gap (backlit silhouettes)
  const towers = 11;
  for (let i = 0; i < towers; i++) {
    const k = i - (towers - 1) / 2;
    const tw = W * (0.022 + rnd() * 0.024);
    const th = H * (0.045 + rnd() * 0.11) * Math.max(0.32, 1 - Math.abs(k) * 0.15);
    const tx = W * 0.5 + k * W * 0.052 + (rnd() - 0.5) * W * 0.02 - tw * 0.5;
    c.fillStyle = vgrad(c, 0, hz - th, 0, hz, [[0, '#130f0c'], [0.65, '#1c140d'], [1, '#33220f']]);
    c.fillRect(tx, hz - th, tw, th + 1);
  }
  // 5. road, sidewalks, markings, reflection
  const Zb = (camH * f) / Math.max(1, H - hz) * 0.8;
  const Zf = 180;
  const rw = 5.6;
  const ra = proj(-rw, 0, Zf), rb = proj(rw, 0, Zf), rc = proj(rw, 0, Zb), rd = proj(-rw, 0, Zb);
  c.fillStyle = '#0b0e11';
  pathQuad(c, ra, rb, rc, rd); c.fill();
  c.save(); pathQuad(c, ra, rb, rc, rd); c.clip();
  c.fillStyle = vgrad(c, 0, hz, 0, H, [[0, 'rgba(96,64,28,0.55)'], [0.14, 'rgba(44,31,18,0.42)'], [0.42, 'rgba(12,14,16,0.16)'], [1, 'rgba(3,5,8,0.5)']]);
  c.fillRect(0, hz, W, H - hz);
  for (const side of [-1, 1]) {
    const a = proj(side * 3.65, 0, Zf), b = proj(side * 4.9, 0, Zf), d = proj(side * 4.9, 0, Zb), e = proj(side * 3.65, 0, Zb);
    c.fillStyle = vgrad(c, 0, hz, 0, H, [[0, 'rgba(86,62,32,0.6)'], [0.2, 'rgba(34,30,24,0.7)'], [1, '#0b0f13']]);
    pathQuad(c, a, b, d, e); c.fill();
  }
  for (const side of [-1, 1]) {
    const a = proj(side * 3.62, 0.01, Zf), b = proj(side * 3.62, 0.01, Zb);
    ln(c, a[0], a[1], b[0], b[1], 'rgba(196,176,132,0.2)', 1.4);
  }
  for (const side of [-1, 1]) {
    const w = 0.075;
    const a1 = proj(side * 3.3 - w, 0.01, 90), a2 = proj(side * 3.3 + w, 0.01, 90);
    const b1 = proj(side * 3.3 + w, 0.01, Zb), b2 = proj(side * 3.3 - w, 0.01, Zb);
    c.fillStyle = 'rgba(196,182,148,0.17)';
    pathQuad(c, a1, a2, b1, b2); c.fill();
  }
  for (let z = 4.4; z < 96; z += 5.4) {
    const zt = z + 2.3;
    const a = proj(-0.08, 0.01, z), b = proj(0.08, 0.01, z), d = proj(0.08, 0.01, zt), e = proj(-0.08, 0.01, zt);
    const df = clamp01(1 - (z - 4) / 100);
    c.fillStyle = 'rgba(206,192,156,' + (0.1 + 0.3 * df).toFixed(3) + ')';
    pathQuad(c, a, b, d, e); c.fill();
  }
  glow(c, W * 0.5, hz + (H - hz) * 0.05, Math.min(W * 0.34, 250), Math.min(W * 0.34, 250) * 0.62, '236,176,86', 0.36);
  c.fillStyle = vgrad(c, 0, hz, 0, hz + (H - hz) * 0.72, [[0, 'rgba(240,186,96,0.30)'], [0.35, 'rgba(220,150,58,0.11)'], [1, 'rgba(215,154,54,0)']]);
  pathQuad(c, proj(-1.5, 0.02, 2.2), proj(1.5, 0.02, 2.2), proj(1.5, 0.02, 96), proj(-1.5, 0.02, 96)); c.fill();
  c.restore();
  // 6. buildings, far to near
  const list = END_BUILDINGS.slice().sort((a, b) => b[2] - a[2]);
  for (let bi = 0; bi < list.length; bi++) {
    const b = list[bi], side = b[0], z0 = b[1], z1 = b[2], xa = b[3], h = b[4];
    const X = side * xa;
    const wall = [proj(X, 0, z1), proj(X, h, z1), proj(X, h, z0), proj(X, 0, z0)];
    if (Math.max(wall[0][0], wall[3][0]) < -60 || Math.min(wall[0][0], wall[3][0]) > W + 60) continue;
    c.fillStyle = vgrad(c, wall[0][0], wall[0][1], wall[3][0], wall[3][1], [[0, '#3a2917'], [0.28, '#211a14'], [0.62, '#11161a'], [1, '#090d11']]);
    pathQuad(c, wall[0], wall[1], wall[2], wall[3]); c.fill();
    // camera-facing end face (dark return)
    const ox = side * (xa + 3.6);
    c.fillStyle = '#070a0d';
    pathQuad(c, wall[3], wall[2], proj(ox, h, z0), proj(ox, 0, z0)); c.fill();
    // windows on the street wall
    const Xw = side * (xa - 0.02);
    const cols = Math.max(2, Math.floor((z1 - z0) / 3.3));
    const cw = (z1 - z0) / cols;
    const rows = Math.max(2, Math.floor((h - 3.2) / 3.0));
    for (let r = 0; r < rows; r++) {
      const y0 = 3.1 + r * 3.0, y1 = y0 + 1.45;
      if (y1 > h - 1.2) break;
      for (let j = 0; j < cols; j++) {
        const zc = z0 + cw * (j + 0.5);
        const zc0 = zc - cw * 0.21, zc1 = zc + cw * 0.21;
        if (zc1 > z1 - 0.5) continue;
        const rv = rnd();
        if (rv < 0.085) c.fillStyle = rv < 0.03 ? '#d79a36' : '#9a7030';
        else c.fillStyle = '#070b0f';
        pathQuad(c, proj(Xw, y0, zc0), proj(Xw, y1, zc0), proj(Xw, y1, zc1), proj(Xw, y0, zc1)); c.fill();
      }
    }
    // warm rim on the far street corner (faces the glow)
    ln(c, wall[0][0], wall[0][1], wall[1][0], wall[1][1], 'rgba(240,186,100,0.22)', 1.2);
    // roof details: water tank / antenna as simple flat silhouettes
    const zm = z0 + (z1 - z0) * 0.42;
    const tp = proj(X, h, zm);
    if (bi % 5 === 1) {
      const tw = Math.max(3, (z1 - z0) * 0.22);
      c.fillStyle = '#070a0d';
      pathQuad(c, proj(X, h, zm - tw * 0.5), proj(X, h + 2.1, zm - tw * 0.5), proj(X, h + 2.1, zm + tw * 0.5), proj(X, h, zm + tw * 0.5)); c.fill();
    } else if (bi % 5 === 3) {
      const ap = proj(X, h + 3.2, zm);
      ln(c, tp[0], tp[1], ap[0], ap[1], '#06080b', 2);
      ln(c, ap[0] - 4, ap[1] + 3, ap[0] + 4, ap[1] + 3, '#06080b', 1.6);
    }
  }
  // 7. soft vignette, top/bottom shade for the text bars, scanlines
  const vg = c.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.3, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(0.62, 'rgba(3,5,8,0.22)');
  vg.addColorStop(1, 'rgba(2,4,7,0.72)');
  c.fillStyle = vg; c.fillRect(0, 0, W, H);
  c.fillStyle = vgrad(c, 0, 0, 0, H * 0.14, [[0, 'rgba(4,6,9,0.82)'], [1, 'rgba(4,6,9,0)']]);
  c.fillRect(0, 0, W, H * 0.14);
  c.fillStyle = vgrad(c, 0, H * 0.86, 0, H, [[0, 'rgba(4,6,9,0)'], [1, 'rgba(4,6,9,0.86)']]);
  c.fillRect(0, H * 0.86, W, H * 0.14);
  c.fillStyle = 'rgba(0,0,0,0.15)';
  for (let y = 0.5; y < H; y += 3) c.fillRect(0, y, W, 1);
}
function drawEndMotion(ctx, W, H, t, rm) {
  if (rm) return;
  const hz = H * (H > W * 1.05 ? 0.6 : 0.585);
  // twinkling stars only inside the open sky gap
  for (const s of END_STARS) {
    if (!s.tw) continue;
    ctx.globalAlpha = clamp01(s.a * (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph))));
    ctx.fillStyle = s.warm ? '#e2b268' : '#d8d2c2';
    ctx.fillRect(Math.round(s.x * W), Math.round(s.y * hz * 0.98), s.s, s.s);
  }
  // slow amber motes drifting up through the glow
  const sp = endDotSprite();
  if (sp) {
    for (const m of END_MOTES) {
      const ph = (m.y + t * 0.016 * m.k) % 1;
      const yy = 0.22 + ph * 0.34;
      const xx = m.x + Math.sin(t * 0.4 + m.ph) * 0.012;
      ctx.globalAlpha = m.a * Math.sin(ph * Math.PI);
      ctx.drawImage(sp, xx * W - m.s / 2, yy * H - m.s / 2, m.s, m.s);
    }
  }
  ctx.globalAlpha = 1;
}

export function drawTitleBackdrop(ctx, W, H, t, opts) {
  if (!ctx || !(W > 0) || !(H > 0)) return;
  opts = opts || {};
  const rm = !!opts.reducedMotion;
  t = Math.max(0, +t || 0);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  ctx.fillStyle = '#05070a'; ctx.fillRect(0, 0, W, H);
  let k = 1;
  try { const m = ctx.getTransform(); if (m && m.a) k = Math.max(0.75, Math.min(2, m.a)); } catch (err) { k = 1; }
  let layer = null;
  if (typeof document !== 'undefined') layer = getLayer('end_card', W, H, k, drawEndStatic);
  const pr = rm ? 0 : ease(clamp01(t / 6.7));
  const zoom = 1 + 0.045 * pr;
  const ax = W * 0.5, ay = H * 0.585;
  ctx.save();
  ctx.translate(ax, ay); ctx.scale(zoom, zoom); ctx.translate(-ax, -ay);
  if (layer) ctx.drawImage(layer, 0, 0, W, H); else drawEndStatic(ctx, W, H);
  drawEndMotion(ctx, W, H, t, rm);
  ctx.restore();
  // rise from black at the cut
  const rise = clamp01(t / 0.55);
  if (rise < 1) { ctx.fillStyle = 'rgba(5,7,10,' + (1 - rise).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}
