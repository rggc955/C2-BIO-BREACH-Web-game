// GLOBAL C2 // LIVE CITY CCTV FEED — grounded tactical surveillance renderer.
// Three fixed cameras per city: CAM-01 skyline / wide angle, CAM-02 street canyon, CAM-03 plaza / checkpoint.
// State-driven surveillance feeds: NORMAL, UNREST (riot / curfew), OUTBREAK, ENGAGEMENT (army vs infected:
// jets, bomber, tanks, soldiers, horde), rare SEALED (martial law + severe 20%+ outbreak), FALLEN dead zone
// and DEAD SIGNAL comms blackout. Stage classification is a pure function that runs ONLY on the decoupled
// simulation tick (Cctv.sampleStages from app.js simTick); the rAF draw loop reads the cached stage and
// never classifies.
// Performance: static geometry is baked once per city+angle+size into an offscreen canvas at DPR <= 2.
// The per-frame pass only blits that cache and draws a few grounded live objects plus cached grain/scanline
// patterns. No shadowBlur, no radial gradients, no per-frame allocations of gradients. rAF stops when the
// LIVE FEED tab is closed, the inspector closes, or the page is hidden. A short cached-static glitch plays
// whenever the camera changes.

import { Game } from './engine.js?v=bc36';
import * as Mil from './military.js?v=bc36';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const mod = (a, n) => ((a % n) + n) % n;
const TAU = Math.PI * 2;
const pad2 = n => (n < 10 ? '0' + n : '' + n);

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DENSE = new Set(['new-york', 'chicago', 'tokyo', 'osaka', 'seoul', 'shanghai', 'hong-kong', 'shenzhen', 'guangzhou', 'singapore', 'mumbai', 'delhi', 'manila', 'jakarta', 'sao-paulo', 'mexico-city', 'cairo', 'lagos', 'bangkok', 'beijing', 'kolkata', 'karachi', 'dhaka', 'buenos-aires', 'istanbul', 'tehran', 'baghdad', 'kinshasa', 'taipei', 'kuala-lumpur']);
const HISTORIC = new Set(['london', 'paris', 'rome', 'madrid', 'berlin', 'moscow', 'amsterdam', 'brussels', 'lisbon', 'athens', 'zurich', 'geneva', 'stockholm', 'warsaw', 'kyiv', 'reykjavik', 'vienna', 'prague']);
const PORT = new Set(['los-angeles', 'san-francisco', 'vancouver', 'honolulu', 'rio-de-janeiro', 'dubai', 'sydney', 'melbourne', 'brisbane', 'perth', 'auckland', 'miami', 'houston', 'cape-town', 'johannesburg', 'singapore', 'manila']);
const DESERT = new Set(['cairo', 'riyadh', 'dubai', 'tel-aviv', 'baghdad', 'tehran', 'algiers', 'casablanca', 'dakar', 'lima', 'santiago', 'nairobi', 'johannesburg']);

const CAM_CODES = {
  'new-york': 'NYC-MANHATTAN', 'los-angeles': 'LAX-DOWNTOWN', 'chicago': 'CHI-LOOP', 'toronto': 'YYZ-HARBOUR',
  'mexico-city': 'MEX-CENTRO', 'london': 'LON-THAMES', 'paris': 'PAR-SEINE', 'berlin': 'BER-MITTE', 'rome': 'ROM-FORUM',
  'madrid': 'MAD-SOL', 'moscow': 'MOW-REDSQ', 'istanbul': 'IST-BOSPHORUS', 'cairo': 'CAI-NILE', 'lagos': 'LOS-ISLAND',
  'nairobi': 'NBO-CBD', 'johannesburg': 'JNB-SANDTON', 'cape-town': 'CPT-TABLEBAY', 'tokyo': 'TYO-SHINJUKU',
  'osaka': 'OSA-UMEDA', 'seoul': 'SEL-GANGNAM', 'beijing': 'BJS-CHANGAN', 'shanghai': 'SHA-PUDONG', 'hong-kong': 'HKG-VICTORIA',
  'delhi': 'DEL-CONNAUGHT', 'mumbai': 'BOM-MARINE', 'bengaluru': 'BLR-TECHPARK', 'kolkata': 'CCU-HOWRAH',
  'singapore': 'SIN-MARINA', 'jakarta': 'JKT-SUDIRMAN', 'manila': 'MNL-ERMITA', 'bangkok': 'BKK-SUKHUMVIT',
  'sydney': 'SYD-HARBOUR', 'melbourne': 'MEL-YARRA', 'sao-paulo': 'SAO-PAULISTA', 'rio-de-janeiro': 'RIO-COPACABANA',
  'buenos-aires': 'BUE-OBELISCO', 'bogota': 'BOG-LA CANDELARIA', 'tel-aviv': 'TLV-HASHALOM'
};
function camCode(c) {
  return CAM_CODES[c.id] || c.name.toUpperCase().replace(/[^A-Z0-9]+/g, '-').slice(0, 16);
}
function biomeOf(c) {
  if (DENSE.has(c.id)) return 'dense';
  if (HISTORIC.has(c.id)) return 'historic';
  if (PORT.has(c.id)) return 'port';
  if (DESERT.has(c.id)) return 'desert';
  return 'industrial';
}

const ANGLES = ['SKYLINE', 'STREET CANYON', 'PLAZA / CHECKPOINT'];
const STATE_COL = { NORMAL: '#8fe0c2', CURFEW: '#e6c063', RIOT: '#f0a23c', OUTBREAK: '#ff6a58', BATTLE: '#f2bf62', SEALED: '#f0bd62', FALLEN: '#c0564a' };

/* ── STATE-DRIVEN FEED STAGES ─────────────────────────────────────────
   1 NORMAL     // operational city: traffic, walkers, lit windows, calm stamp
   2 UNREST     // RIOT: crowds, barricades, shield lines, stalled cars, strobes / CURFEW: quiet restricted streets
   3 OUTBREAK   // active outbreak / overrun: floodlights, perimeter, ambulances, fleeing groups, fires, tracers
   3 ENGAGEMENT // armed response (state BATTLE): soldiers, tanks, jets, bomber and tracers against a horde
   4 SEALED     // RARE strict quarantine: martial law AND severe outbreak (>= 20% infected) AND order holds
   5 FALLEN     // collapsed city: dark skyline, embers, rusted wrecks, ash + weeds, no living people
   Classification is pure and runs ONLY on the decoupled simulation tick (Cctv.sampleStages called from
   app.js simTick). The rAF draw loop reads the cached record and never classifies by itself. */

export const FEED_STAGES = [
  { stage: 1, key: 'NORMAL', label: 'STAGE 1 // NORMAL', stamp: 'SIGNAL: OK // CIVILIAN', tag: 'SIGNAL: OK // CIVILIAN', state: 'NORMAL', tone: 'stable', banner: 'NORMAL' },
  { stage: 2, key: 'UNREST', label: 'STAGE 2 // UNREST', stamp: 'CIVIL UNREST // RIOT', tag: 'CIVIL UNREST // RIOT', state: 'RIOT', tone: 'alert', banner: 'RIOT' },
  { stage: 3, key: 'OUTBREAK', label: 'STAGE 3 // OUTBREAK', stamp: 'ACTIVE OUTBREAK // OVERRUN', tag: 'ACTIVE OUTBREAK // OVERRUN', state: 'OUTBREAK', tone: 'alert', banner: 'OUTBREAK' },
  { stage: 4, key: 'SEALED', label: 'STAGE 4 // QUARANTINE', stamp: 'QUARANTINE // SEALED', tag: 'QUARANTINE // SEALED', state: 'SEALED', tone: 'blackout', banner: 'QUARANTINE' },
  { stage: 5, key: 'FALLEN', label: 'STAGE 5 // FALLEN', stamp: 'NO SIGNAL // SECTOR FALLEN', tag: 'DEAD ZONE // 0 SURVIVORS', state: 'FALLEN', tone: 'collapse', banner: 'FALLEN' }
];
const STAGE_DEF = { 1: FEED_STAGES[0], 2: FEED_STAGES[1], 3: FEED_STAGES[2], 4: FEED_STAGES[3], 5: FEED_STAGES[4] };
// Stage 3 second variant — armed response: troops, tanks, jets and bombers fight the infected.
const BATTLE_DEF = { stage: 3, key: 'BATTLE', label: 'STAGE 3 // ENGAGEMENT', stamp: 'ARMED RESPONSE // CONTACT', tag: 'ARMED RESPONSE // CONTACT', state: 'BATTLE', tone: 'alert', banner: 'ENGAGEMENT' };
export const FEED_STAGE_DEFS = STAGE_DEF;

export function classifyFeedStage(S, c) {
  if (!S || !c) return Object.assign({ sub: 'NORMAL', why: 'NO DATA' }, STAGE_DEF[1]);
  const visible = S.role !== 'c2' || !!c.reported;
  const inf = clamp(visible ? (c.infected || 0) / Math.max(0.001, c.pop || 1) : 0, 0, 1);
  const morale = clamp(c.morale == null ? 60 : c.morale, 0, 100);
  const stab = clamp(c.stability == null ? 60 : c.stability, 0, 100);
  const p = S.grids ? S.grids.power : null;
  const blackout = !!(p && (p.blackout || p.stability < 55));
  const rollDark = !blackout && !!p && clamp(p.stability, 0, 100) < 92;
  const fallen = !!c.collapsed;
  const infAny = (c.infected || 0) > 1e-9;
  const outbreakAny = !fallen && (inf > 0.004 || (visible && infAny));
  // Civil unrest: a hostile revolt, or streets where order has broken down. RIOT outranks outbreak and
  // quarantine so the riot feed is reached whenever a city slides into chaos.
  const riot = !fallen && (c.revolt || morale < 38 || stab < 40 || (morale < 48 && stab < 52));
  const liteCurfew = !fallen && !riot && (blackout || rollDark || morale < 48 || ((100 - morale) / 100 + (100 - stab) / 220 > 0.52 && stab < 60));
  const aiSt = S.aiNations && S.aiNations.countries ? S.aiNations.countries[c.country] : null;
  const posture = aiSt && aiSt.posture ? aiSt.posture : null;
  // Armed formations on station (player garrison + AI co-op squads share S.military.garrison).
  let units = 0;
  const g = S.military && S.military.garrison ? S.military.garrison[c.id] : null;
  if (g) {
    if (g.troops) for (const k in g.troops) units += g.troops[k] || 0;
    if (g.vehicles) for (const k in g.vehicles) units += g.vehicles[k] || 0;
  }
  // Nation AI operations currently tasked to this city (launched from the decoupled AI tick).
  const opsAt = (list, ok) => {
    if (!Array.isArray(list)) return 0;
    let n = 0;
    for (let i = 0; i < list.length; i++) { const o = list[i]; if (o && o.toId === c.id && (!ok || ok(o))) n++; }
    return n;
  };
  const aiAirN = opsAt(aiSt && aiSt.airOps, o => o.kind === 'jet' || o.kind === 'bomber');
  const aiHeliN = opsAt(aiSt && aiSt.heliOps, o => o.role === 'attack' || o.role === 'patrol');
  const aiGroundN = opsAt(aiSt && aiSt.groundOps);
  const armed = units > 0 || aiAirN + aiHeliN + aiGroundN > 0;
  // Armed response: troops, armor or AI columns are fighting an active outbreak in this city.
  const engagement = armed && outbreakAny && (inf >= 0.02 || aiGroundN + aiHeliN > 0 || (units > 0 && infAny));
  const countryCurfew = !!(posture && posture.curfew);
  // A civilian lockdown or border closure is NOT quarantine. Strict quarantine is rare: only a city
  // under MARTIAL LAW with a severe outbreak (>= 20% infected) where command authority still holds.
  const cityLock = !!(c.martialLaw || c.borderLocked) && !c.revolt;
  const quarantine = !!c.martialLaw && !c.revolt && !riot && outbreakAny && inf >= 0.20;
  const stage2 = STAGE_DEF[2], stage1 = STAGE_DEF[1];
  // Comms blackout (national infection >= 90%): every feed in the dark country jumps to Stage 5 / Dead Signal.
  // A recon overflight window (reconUntilH > simHours) temporarily lifts the dead-signal mask without restoring comms.
  const crec = S.comms ? S.comms[c.country] : null;
  const carrierLost = !!(crec && crec.state === 'BLACKOUT' && !(crec.reconUntilH > S.simHours));
  if (carrierLost) {
    return Object.assign({}, STAGE_DEF[5], {
      state: 'FALLEN', sub: 'CARRIER LOST', why: 'COMMS BLACKOUT',
      label: 'STAGE 5 // DEAD SIGNAL', stamp: 'CARRIER LOST // 0B/S', tag: 'CARRIER LOST // 0B/S', banner: 'DEAD SIGNAL',
      carrierLost: true, inf, visible, units
    });
  }
  // Stage 5 — FALLEN / dead zone: city collapsed. Nothing else can override it.
  if (fallen) return Object.assign({ sub: 'FALLEN', why: 'CITY COLLAPSED' }, STAGE_DEF[5], { inf, visible, units });
  // Stage 2 — CIVIL REVOLT: a hostile city has no government authority, so a lockdown or quarantine
  // cannot be in force there. The revolt feed outranks every other feed for the whole revolt.
  if (c.revolt) return Object.assign({ sub: 'RIOT', why: 'CIVIL REVOLT' }, stage2, { inf, visible, units });
  // Stage 2 — RIOT: streets in chaos outrank outbreak and quarantine (a rioting city is not sealed).
  if (riot) return Object.assign({ sub: 'RIOT', why: 'CIVIL UNREST' }, stage2, { inf, visible, units });
  // Stage 4 — SEALED: rare strict quarantine (martial law + severe outbreak >= 20%, order still holding).
  if (quarantine) {
    return Object.assign({ sub: 'MARTIAL LAW', why: 'MARTIAL LAW // SEALED' }, STAGE_DEF[4], { inf, visible, units });
  }
  // Stage 3 — ARMED RESPONSE / ENGAGEMENT: soldiers, tanks and air support fight the infected.
  if (engagement) {
    return Object.assign({ sub: 'ENGAGEMENT', why: 'ARMED RESPONSE' }, BATTLE_DEF, { inf, visible, units });
  }
  // Stage 3 — ACTIVE OUTBREAK / OVERRUN.
  if (outbreakAny && (inf > 0.02 || stab < 45 || morale < 42)) {
    return Object.assign({ sub: 'OUTBREAK', why: 'ACTIVE OUTBREAK' }, STAGE_DEF[3], { inf, visible, units });
  }
  // Stage 2 — UNREST: curfew / grid failure (riots already returned above).
  if (liteCurfew || countryCurfew || cityLock) {
    const why = cityLock && !liteCurfew && !blackout ? 'LOCKDOWN ORDERED' : countryCurfew && !liteCurfew ? 'NATION CURFEW' : blackout ? 'GRID BLACKOUT' : 'CURFEW ORDERED';
    return Object.assign({}, stage2, { state: 'CURFEW', sub: 'CURFEW', banner: 'CURFEW', stamp: 'CURFEW // RESTRICTED', tag: 'CURFEW // RESTRICTED', why, inf, visible, units });
  }
  // Stage 1 — NORMAL / OPERATIONAL.
  return Object.assign({ sub: 'NORMAL', why: 'CITY OPERATIONAL' }, stage1, { inf, visible, units, infAny, blackout });
}

/* ── offscreen tiles (built once) ─────────────────────────────────── */

let noiseTile = null, scanTile = null, staticTile = null;

function buildNoiseTile() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  const img = g.createImageData(128, 128);
  const r = rng(1337);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(r() * 255);
    img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v;
    img.data[i + 3] = r() < 0.5 ? 26 : 9;
  }
  g.putImageData(img, 0, 0);
  return cv;
}
function buildScanTile() {
  const cv = document.createElement('canvas');
  cv.width = 2; cv.height = 3;
  const g = cv.getContext('2d');
  g.fillStyle = 'rgba(0,0,0,0.30)'; g.fillRect(0, 0, 2, 1);
  g.fillStyle = 'rgba(170,205,215,0.022)'; g.fillRect(0, 1, 2, 1);
  return cv;
}
function buildStaticTile() {
  const cv = document.createElement('canvas');
  cv.width = 128; cv.height = 128;
  const g = cv.getContext('2d');
  const img = g.createImageData(128, 128);
  const r = rng(4242);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(r() * 235 + 10);
    img.data[i] = v * 0.86; img.data[i + 1] = v * 0.96; img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return cv;
}

/* ── geometry helpers ─────────────────────────────────────────────── */

// Pinhole camera projection. X right, Y up, Z depth. Ground plane is Y = 0.
function makeProj(W, H, fMul, vpyMul, camH) {
  const f = W * fMul, vpx = W * 0.5, vpy = H * vpyMul, ch = camH;
  return { f, vpx, vpy, camH: ch, pt: (X, Y, Z) => [vpx + (f * X) / Z, vpy - (f * (Y - ch)) / Z] };
}
function fillPoly(g, pts, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fill();
}
function strokeSeg(g, a, b, w, col) {
  g.strokeStyle = col; g.lineWidth = w;
  g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

// Lattice tower crane anchored at (ax, ay) = mast base (roof line or ground).
function drawCrane(g, ax, ay, h, dir) {
  g.strokeStyle = '#13202a'; g.fillStyle = '#13202a'; g.lineWidth = 1.3;
  g.beginPath();
  g.moveTo(ax - 2, ay); g.lineTo(ax - 1, ay - h);
  g.moveTo(ax + 2, ay); g.lineTo(ax + 1, ay - h);
  g.stroke();
  g.strokeStyle = 'rgba(160,188,198,0.32)'; g.lineWidth = 0.9;
  g.beginPath(); g.moveTo(ax - 2, ay); g.lineTo(ax - 1, ay - h); g.stroke();
  g.strokeStyle = '#101b22'; g.lineWidth = 1;
  g.lineWidth = 1;
  for (let yy = ay - 4; yy > ay - h; yy -= 5) {
    g.beginPath();
    g.moveTo(ax - 2.2, yy); g.lineTo(ax + 2.2, yy - 4);
    g.moveTo(ax + 2.2, yy); g.lineTo(ax - 2.2, yy - 4);
    g.stroke();
  }
  g.fillRect(ax - 5, ay - h - 2, 10, 3);                 // slewing cab
  g.fillRect(ax - 12 * dir, ay - h - 1, 54 * dir, 2);    // counter-jib + jib
  g.fillStyle = 'rgba(170,196,206,0.4)';
  g.fillRect(Math.min(ax - 12 * dir, ax + 42 * dir), ay - h - 2, 54, 0.9);   // jib top edge highlight
  g.fillRect(ax - 5, ay - h - 2, 10, 0.9);                                   // cab highlight
  g.fillStyle = '#13202a';
  g.beginPath();
  g.moveTo(ax, ay - h - 9); g.lineTo(ax + 38 * dir, ay - h);
  g.moveTo(ax, ay - h - 9); g.lineTo(ax - 10 * dir, ay - h);
  g.stroke();
  const hx = ax + 30 * dir;
  g.beginPath(); g.moveTo(hx, ay - h + 1); g.lineTo(hx, ay - h + 16); g.stroke();
  g.fillRect(hx - 2, ay - h + 16, 4, 3);                 // hook block
}

// Grounded 3D box in world space (roof/front/visible side faces, thin dark outline).
function drawBox3D(g, P, X, Z, w, d, h, top, front, side, baseY = 0) {
  const x0 = X - w / 2, x1 = X + w / 2, z0 = Z - d / 2, z1 = Z + d / 2;
  const gFL = P.pt(x0, baseY, z0), gFR = P.pt(x1, baseY, z0), gBR = P.pt(x1, baseY, z1), gBL = P.pt(x0, baseY, z1);
  const tFL = P.pt(x0, baseY + h, z0), tFR = P.pt(x1, baseY + h, z0), tBR = P.pt(x1, baseY + h, z1), tBL = P.pt(x0, baseY + h, z1);
  fillPoly(g, [tFL, tFR, tBR, tBL], top);
  fillPoly(g, [gFL, tFL, tFR, gFR], front);
  if (X > 0.25) fillPoly(g, [gBL, tBL, tFL, gFL], side);
  else if (X < -0.25) fillPoly(g, [gBR, tBR, tFR, gFR], side);
  g.strokeStyle = 'rgba(4,7,9,0.72)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(tFL[0], tFL[1]); g.lineTo(tFR[0], tFR[1]); g.lineTo(tBR[0], tBR[1]); g.lineTo(tBL[0], tBL[1]); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(gFL[0], gFL[1]); g.lineTo(tFL[0], tFL[1]); g.lineTo(tFR[0], tFR[1]); g.lineTo(gFR[0], gFR[1]); g.stroke();
  return { gFL, gFR, gBR, gBL, tFL, tFR, tBR, tBL };
}

/* ── live FX helpers (flat shapes only: no shadowBlur, no radial gradients) ── */

// Smoke puffs rise from an exact anchor (bx, by): plume base = roof line / barrel mouth.
function drawSmoke(ctx, bx, by, t, strength, idx, height) {
  const n = 7;
  for (let k = 0; k < n; k++) {
    const ph = mod(t * (0.2 + 0.05 * strength) + k / n + idx * 0.37, 1);
    const r = (2.2 + ph * 10.5) * (0.85 + strength * 0.5);
    const x = bx + Math.sin(ph * 4.2 + idx * 2 + k * 0.4) * (3 + ph * 11);
    const y = by - ph * height;
    const a = (1 - ph) * 0.4 * (0.45 + 0.55 * strength);
    ctx.fillStyle = 'rgba(14,16,18,' + a.toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
}
// Flame with its base anchored at (fx, fy); flames grow upward from the anchor.
function drawFlame(ctx, fx, fy, t, s, idx) {
  const f1 = 0.6 + 0.4 * Math.sin(t * 11 + idx * 2.3);
  const f2 = 0.6 + 0.4 * Math.sin(t * 14.7 + idx * 1.1 + 1);
  ctx.fillStyle = 'rgba(255,120,36,0.92)';
  ctx.beginPath();
  ctx.moveTo(fx - 4.5 * s, fy);
  ctx.lineTo(fx - 1.5 * s + Math.sin(t * 9 + idx) * 1.5, fy - (10 + 5 * f1) * s);
  ctx.lineTo(fx + 1.2 * s, fy - (4 + 2 * f2) * s);
  ctx.lineTo(fx + 4 * s + Math.cos(t * 8 + idx) * 1.5, fy - (12 + 5 * f2) * s);
  ctx.lineTo(fx + 5 * s, fy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,214,120,0.95)';
  ctx.beginPath();
  ctx.moveTo(fx - 2 * s, fy); ctx.lineTo(fx, fy - (6 + 3 * f1) * s); ctx.lineTo(fx + 2.4 * s, fy);
  ctx.closePath(); ctx.fill();
}

// Tracer flash: a short flat streak from (ax, ay) toward (bx, by) on a fixed cycle. No gradients, no glow.
function drawTracer(ctx, ax, ay, bx, by, t, idx, on) {
  if (!on) return;
  const ph = mod(t * 1.9 + idx * 0.41, 1);
  if (ph > 0.14) return;
  const k = ph / 0.14;
  const x1 = ax + (bx - ax) * k, y1 = ay + (by - ay) * k;
  const k0 = Math.max(0, k - 0.24);
  const x0 = ax + (bx - ax) * k0, y0 = ay + (by - ay) * k0;
  ctx.strokeStyle = 'rgba(255,224,150,' + (0.88 * (1 - k * 0.45)).toFixed(2) + ')';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  if (k < 0.3) { ctx.fillStyle = 'rgba(255,238,186,0.95)'; ctx.fillRect(ax - 1.2, ay - 1.2, 2.4, 2.4); }
}

// Overgrown kerb weeds for the dead zone. Each tuft roots at its baked ground point (w.y).
function drawWeeds(ctx, sc, t) {
  const ws = sc.weeds;
  if (!ws) return;
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i], s = w.s, sway = Math.sin(t * 1.05 + w.ph) * s * 0.22;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(66,74,48,0.82)' : 'rgba(48,54,40,0.88)';
    ctx.lineWidth = Math.max(0.8, s * 0.07);
    ctx.beginPath();
    ctx.moveTo(w.x - s * 0.5, w.y); ctx.lineTo(w.x - s * 0.2 + sway, w.y - s * 0.9);
    ctx.moveTo(w.x - s * 0.2, w.y); ctx.lineTo(w.x - s * 0.02 + sway, w.y - s * 1.3);
    ctx.moveTo(w.x + s * 0.15, w.y); ctx.lineTo(w.x + s * 0.32 + sway, w.y - s * 0.86);
    ctx.moveTo(w.x + s * 0.45, w.y); ctx.lineTo(w.x + s * 0.56 + sway * 0.6, w.y - s * 0.55);
    ctx.stroke();
  }
}

// Grounded CCTV silhouettes. Guardrails for every procedural person:
//  • feet always touch sy (road / sidewalk plane) and a flat contact shadow sits straight under them
//  • legs and arms are two-segment lines with knee / elbow bends; nothing floats or merges
//  • per-figure asymmetry: height, lean, shoulder drop, head tilt, stride phase (no mirrored clones)
//  • one thin rim highlight on the top-left key-light side; flat dark fills, no waxy shading, no faces
//  • poses are grounded actions only: walk, flee, riot, line (braced), shamble (uneven limp), stand
function drawPed(ctx, sx, sy, hpx, kind, t, i, col) {
  if (hpx < 5) return;
  const hv = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
  const v = hv - Math.floor(hv), v2 = (v * 7.13) % 1;
  const h = hpx * (0.93 + v * 0.14);
  const lean = (v2 - 0.5) * 0.06 + (kind === 'flee' ? 0.09 : 0);
  const shDrop = (v - 0.5) * h * 0.035;
  const strideAmp = h * (kind === 'flee' ? 0.115 : kind === 'shamble' ? 0.035 : (kind === 'stand' || kind === 'line') ? 0 : 0.062);
  const spd = kind === 'flee' ? 11.5 : kind === 'shamble' ? 1.6 : kind === 'walk' ? 5.2 : 1.0;
  const ph = t * spd + i * 2.3 + v * 3.1;
  const stride = Math.sin(ph) * strideAmp;
  const bob = kind === 'flee' ? Math.abs(Math.sin(ph)) * h * 0.032 : kind === 'walk' ? Math.abs(Math.sin(ph)) * h * 0.01 : kind === 'shamble' ? Math.abs(Math.sin(t * 1.6 + i)) * h * 0.014 : 0;
  const hipY = sy - h * 0.48 - bob, shY = sy - h * 0.80 - bob;
  const headR = Math.max(1.1, h * 0.082);
  const hipX = sx + lean * h * 0.5;
  const shX = sx + lean * h;
  // single contact shadow on the ground plane, straight under the feet
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 0.2, h * 0.15, Math.max(0.8, h * 0.032), 0, 0, TAU); ctx.fill();
  const lw = Math.max(1.15, h * 0.098);
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const leg = (hx, fx, kx) => {
    const ky = hipY + (sy - hipY) * 0.52;
    ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(hx, hipY); ctx.lineTo(kx, ky); ctx.lineTo(fx, sy - lw * 0.42); ctx.stroke();
    ctx.fillRect(fx - lw * 0.62, sy - lw * 0.5, lw * 1.35, lw * 0.55); // foot flat on the plane
  };
  if (kind === 'shamble') {
    // uneven gait: one short dragging leg, weight shifted to the other side
    leg(hipX - lw * 0.35, sx - lw * 0.8 + stride * 0.4, sx - lw * 0.6);
    leg(hipX + lw * 0.35, sx + lw * 0.5 + stride, sx + lw * 0.72 + stride * 0.4);
  } else if (kind === 'line') {
    // braced stance, feet apart, knees bent, weight low
    leg(hipX - lw * 0.42, sx - h * 0.085, sx - h * 0.105);
    leg(hipX + lw * 0.42, sx + h * 0.09, sx + h * 0.105);
  } else {
    leg(hipX - lw * 0.35, sx - lw * 0.3 + stride, sx - lw * 0.55 + stride * 0.55);
    leg(hipX + lw * 0.35, sx + lw * 0.3 - stride, sx + lw * 0.55 - stride * 0.55);
  }
  // torso: flat tapered wedge from hips to shoulders
  const tw = h * ((kind === 'riot' || kind === 'line') ? 0.125 : 0.106);
  ctx.beginPath();
  ctx.moveTo(hipX - tw * 0.82, hipY + 1);
  ctx.lineTo(shX - tw, shY + shDrop);
  ctx.lineTo(shX + tw, shY - shDrop * 0.6);
  ctx.lineTo(hipX + tw * 0.82, hipY + 1);
  ctx.closePath(); ctx.fill();
  // arms: two segments each, natural elbow bend, opposite swing against the stride
  const armY = shY + h * 0.035;
  const sw = Math.sin(ph) * h * 0.05;
  const arm = (ax, ay, ex, ey, hx2, hy2) => {
    ctx.lineWidth = lw * 0.86;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, ey); ctx.lineTo(hx2, hy2); ctx.stroke();
  };
  if (kind === 'riot') {
    arm(shX - tw * 0.9, armY + shDrop, shX - tw * 1.35, armY + h * 0.16, shX - tw * 1.1, armY + h * 0.3);
    arm(shX + tw * 0.9, armY, shX + tw * 1.5, armY - h * 0.19 + Math.sin(ph * 1.3) * h * 0.03, shX + tw * 1.6, armY - h * 0.36);
  } else if (kind === 'flee') {
    arm(shX - tw * 0.9, armY + shDrop, shX - tw * 1.45, armY + h * 0.06 - sw, shX - tw * 1.28, armY - h * 0.1 - sw);
    arm(shX + tw * 0.9, armY, shX + tw * 1.45, armY + h * 0.05 + sw, shX + tw * 1.24, armY - h * 0.12 + sw);
  } else if (kind === 'line') {
    arm(shX - tw * 0.9, armY + shDrop, shX - tw * 1.14, armY + h * 0.17, shX - tw * 0.34, armY + h * 0.2);
    arm(shX + tw * 0.9, armY, shX + tw * 1.14, armY + h * 0.16, shX + tw * 0.38, armY + h * 0.2);
  } else if (kind === 'shamble') {
    arm(shX - tw * 0.9, armY + shDrop, shX - tw * 1.3, armY + h * 0.15 + Math.sin(t * 2.1 + i) * h * 0.03, shX - tw * 0.95, armY + h * 0.3);
    arm(shX + tw * 0.9, armY, shX + tw * 1.25, armY + h * 0.12, shX + tw * 1.18, armY + h * 0.26);
  } else {
    const k = kind === 'stand' ? 0.3 : 1;
    arm(shX - tw * 0.9, armY + shDrop, shX - tw * 1.3, armY + h * 0.15 + sw * 0.6 * k, shX - tw * 1.2, armY + h * 0.3 + sw * k);
    arm(shX + tw * 0.9, armY, shX + tw * 1.3, armY + h * 0.15 - sw * 0.6 * k, shX + tw * 1.2, armY + h * 0.3 - sw * k);
  }
  // head: tilted oval off the spine axis (never a perfect circle, never a face at this distance)
  const hx0 = shX + (v2 - 0.5) * h * 0.05 + (kind === 'flee' ? h * 0.05 : 0);
  const hy0 = shY + shDrop * 0.5 - headR * 1.05;
  ctx.beginPath();
  ctx.ellipse(hx0, hy0, headR * 0.92, headR * 1.06, (v - 0.5) * 0.5 + (kind === 'shamble' ? 0.28 : kind === 'flee' ? 0.22 : 0), 0, TAU);
  ctx.fill();
  // single rim highlight on the top-left key-light side of torso and head (flat, thin)
  ctx.strokeStyle = 'rgba(205,219,214,0.24)';
  ctx.lineWidth = Math.max(0.8, lw * 0.55);
  ctx.beginPath(); ctx.moveTo(shX - tw * 0.92, shY + shDrop + 1); ctx.lineTo(hipX - tw * 0.78, hipY - 1); ctx.stroke();
  ctx.beginPath(); ctx.arc(hx0, hy0, headR * 0.86, Math.PI * 1.08, Math.PI * 1.55); ctx.stroke();
}

/* ── ENGAGEMENT FEED ASSETS (army vs infected): flat shapes, no glow ── */

// Side-view fighter jet, nose toward +x, scaled around (x, y). Flat fills only.
function drawJet(ctx, x, y, dir, s, t, idx) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * s, s);
  const fl = 0.65 + 0.35 * Math.sin(t * 43 + idx * 2.1);
  // afterburner cone
  fillPoly(ctx, [[-12, -1.3], [-24 - 6 * fl, 0], [-12, 1.4]], 'rgba(255,150,60,0.82)');
  fillPoly(ctx, [[-12.5, -0.6], [-18 - 3 * fl, 0], [-12.5, 0.7]], 'rgba(255,240,196,0.9)');
  // swept wings (top lit, bottom shaded)
  fillPoly(ctx, [[3.5, -1.1], [-7.5, -9.5], [-12.2, -9.5], [-3.8, -1.1]], '#26323a');
  fillPoly(ctx, [[3.5, 1.1], [-7.5, 9.0], [-12.2, 9.0], [-3.8, 1.1]], '#141c21');
  // tail fin
  fillPoly(ctx, [[-9.2, -1.5], [-16.5, -6.6], [-18.8, -6.6], [-13.4, -1.3]], '#1c262c');
  // fuselage + dorsal highlight + canopy
  fillPoly(ctx, [[14.5, 0], [4.5, -2.1], [-11.5, -2.0], [-13.2, 0], [-11.5, 2.0], [4.5, 2.1]], '#232e35');
  ctx.strokeStyle = 'rgba(170,200,212,0.4)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-10, -1.9); ctx.lineTo(4.5, -1.9); ctx.stroke();
  fillPoly(ctx, [[7.2, -1.2], [11.2, -0.5], [11.2, 0.2], [7.2, 0.7]], 'rgba(150,190,205,0.66)');
  ctx.restore();
}

// Four-engine heavy bomber silhouette, nose toward +x, scaled around (x, y).
function drawBomber(ctx, x, y, dir, s, t, idx) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * s, s);
  fillPoly(ctx, [[7, -1.6], [-7, -10.5], [-16, -10.5], [-8, -1.6]], '#242f36');
  fillPoly(ctx, [[7, 1.6], [-7, 10.5], [-16, 10.5], [-8, 1.6]], '#151d22');
  ctx.fillStyle = '#0d1418';
  for (const wx of [2.5, -2.5]) for (const wy of [-4.4, 4.4]) ctx.fillRect(wx - 3.2, wy - 1.1, 6.4, 2.2);
  fillPoly(ctx, [[-14, -1.4], [-22, -6.4], [-25, -6.4], [-19, -1.2]], '#1a2329');
  fillPoly(ctx, [[20, 0], [12, -2.4], [-18, -2.2], [-22, 0], [-18, 2.2], [12, 2.4]], '#2a363e');
  ctx.strokeStyle = 'rgba(170,200,212,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-16, -2.0); ctx.lineTo(11, -2.0); ctx.stroke();
  fillPoly(ctx, [[13, -1.2], [17, -0.5], [17, 0.2], [13, 0.8]], 'rgba(150,190,205,0.6)');
  ctx.restore();
}

// CAM-01 sky battle: two fighter gun runs, one slow bomber pass with falling bombs and avenue impacts.
function drawBattleSky(ctx, sc, st, t, seed, W, H) {
  const s = clamp(W / 340, 0.82, 1.25);
  const skyTop = H * 0.085, skySpan = H * 0.15;
  const lanes = [
    { sp: 0.19, off: (seed % 37) + 0.2, y: 0.34, dir: 1, idx: 1 },
    { sp: 0.15, off: (seed % 53) + 0.62, y: 0.68, dir: -1, idx: 2 }
  ];
  for (const L of lanes) {
    const span = W + 150;
    const cyc = mod(t * L.sp + L.off, 1);
    const x = L.dir > 0 ? -70 + cyc * span : W + 70 - cyc * span;
    const y = skyTop + L.y * skySpan + Math.sin(t * 1.7 + L.idx) * 2;
    drawJet(ctx, x, y, L.dir, s, t, L.idx);
    const a = sc.fireSpots[L.idx] || { x: W * 0.4, y: sc.yH - 20 };
    if (x > -20 && x < W + 20) {
      const nx = x + L.dir * 12 * s;
      drawTracer(ctx, nx, y + 1, a.x, a.y, t, L.idx * 3, true);
      drawTracer(ctx, nx - L.dir * 4, y + 2, a.x + 18, a.y + 6, t, L.idx * 3 + 1, true);
    }
  }
  // one heavy bomber crossing high and slow; bombs drop toward the avenue
  const bcyc = mod(t * 0.085 + (seed % 19) * 0.05, 1);
  const bx = -90 + bcyc * (W + 200), by = H * 0.075 + (seed % 4) + 6;
  drawBomber(ctx, bx, by, 1, s * 1.05, t, 4);
  if (bx > -20 && bx < W + 20) {
    for (let b = 0; b < 2; b++) {
      const ph = mod(t * 0.62 + b * 0.42 + (seed % 7) * 0.03, 1);
      const fx = bx - 34 - ph * 46, fy0 = by + 5, fy1 = sc.yRoad + 2;
      const fy = fy0 + ph * ph * (fy1 - fy0);
      ctx.fillStyle = '#0b1013';
      ctx.beginPath(); ctx.ellipse(fx, fy, 1.6 * s, 3.4 * s, -0.16, 0, TAU); ctx.fill();
      if (ph > 0.93) {
        const k = (ph - 0.93) / 0.07;
        fillPoly(ctx, [[fx - 17, fy1 + 2], [fx - 5, fy1 - 10], [fx, fy1], [fx + 6, fy1 - 11], [fx + 18, fy1 + 2]], 'rgba(255,196,96,' + (0.85 * (1 - k * 0.5)).toFixed(2) + ')');
        fillPoly(ctx, [[fx - 8, fy1 + 2], [fx - 2, fy1 - 4], [fx + 2, fy1], [fx + 8, fy1 + 2]], 'rgba(255,244,212,0.9)');
        drawSmoke(ctx, fx, fy1, t, 0.9, 3 + b, H * 0.34);
      }
    }
  }
  // ground fire from the avenue up toward the rooftops
  drawTracer(ctx, W * 0.16, sc.yRoad - 2, W * 0.34, sc.yH - 16, t, 5, true);
  drawTracer(ctx, W * 0.82, sc.yRoad - 2, W * 0.66, sc.yH - 20, t, 7, true);
}

// Soldier in a braced firing stance: helmet, level rifle, muzzle flash burst. Base at (sx, sy).
function drawSoldier(ctx, sx, sy, hpx, t, i, facing) {
  drawPed(ctx, sx, sy, hpx, 'line', t, i, '#0b1013');
  const h = hpx;
  const ry = sy - h * 0.66, rx0 = sx - facing * h * 0.1, rx1 = sx + facing * h * 0.52;
  ctx.strokeStyle = 'rgba(9,12,14,0.96)'; ctx.lineWidth = Math.max(1, h * 0.045); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(rx0, ry); ctx.lineTo(rx1, ry - h * 0.03); ctx.stroke();
  // helmet cap over the head
  ctx.fillStyle = '#10161a';
  ctx.beginPath(); ctx.ellipse(sx, sy - h * 0.9, hpx * 0.105, hpx * 0.075, 0, Math.PI, TAU); ctx.fill();
  // muzzle flash in a short burst
  const ph = mod(t * 2.1 + i * 0.37, 1);
  if (ph < 0.13) {
    ctx.fillStyle = 'rgba(255,230,158,' + (0.95 - (ph / 0.13) * 0.5).toFixed(2) + ')';
    ctx.beginPath();
    ctx.moveTo(rx1, ry - h * 0.03); ctx.lineTo(rx1 + facing * h * 0.1, ry - h * 0.08); ctx.lineTo(rx1 + facing * h * 0.19, ry - h * 0.03);
    ctx.lineTo(rx1 + facing * h * 0.1, ry + h * 0.02); ctx.closePath(); ctx.fill();
  }
}

// Main battle tank in the CAM-02 canyon view, hull front toward the camera, gun toward the horde.
// Returns the projected muzzle point {x, y} for tracers.
function drawTankCanyon(ctx, P, X, Z, t, idx) {
  const f = P.f;
  // tracks + hull
  drawBox3D(ctx, P, X - 1.32, Z, 0.62, 5.6, 0.86, '#0e120f', '#0a0d0b', '#070908');
  drawBox3D(ctx, P, X + 1.32, Z, 0.62, 5.6, 0.86, '#0e120f', '#0a0d0b', '#070908');
  drawBox3D(ctx, P, X, Z, 2.5, 5.2, 0.62, '#3a4439', '#2f382f', '#232a23', 0.5);
  // sloped glacis plate
  fillPoly(ctx, [P.pt(X - 1.25, 0.62, Z - 2.6), P.pt(X + 1.25, 0.62, Z - 2.6), P.pt(X + 1.05, 1.32, Z - 1.6), P.pt(X - 1.05, 1.32, Z - 1.6)], '#414c40');
  // turret
  drawBox3D(ctx, P, X, Z + 0.15, 1.72, 2.1, 0.56, '#3f4a3e', '#333d33', '#262e26', 1.3);
  // main gun aimed at the horde (foreshortened toward the camera)
  const b0 = P.pt(X, 1.72, Z - 0.8), b1 = P.pt(X, 1.84, Z - 3.6);
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0d110d'; ctx.lineWidth = Math.max(2.4, f * 0.2 / Z);
  ctx.beginPath(); ctx.moveTo(b0[0], b0[1]); ctx.lineTo(b1[0], b1[1]); ctx.stroke();
  ctx.strokeStyle = 'rgba(150,168,146,0.35)'; ctx.lineWidth = Math.max(1, f * 0.05 / Z);
  ctx.beginPath(); ctx.moveTo(b0[0] - 1, b0[1] - 1); ctx.lineTo(b1[0] - 1, b1[1] - 1); ctx.stroke();
  // muzzle flash in a rapid burst cycle
  const ph = mod(t * 1.55 + idx * 0.37, 1);
  if (ph < 0.16) {
    const k = ph / 0.16, r = (1 - k * 0.4) * Math.max(4, f * 0.5 / Z);
    fillPoly(ctx, [[b1[0] - r, b1[1]], [b1[0] - r * 0.3, b1[1] - r * 0.7], [b1[0], b1[1] - r * 0.25], [b1[0] + r * 0.4, b1[1] - r * 0.75], [b1[0] + r, b1[1]], [b1[0] + r * 0.35, b1[1] + r * 0.55], [b1[0] - r * 0.3, b1[1] + r * 0.5]], 'rgba(255,214,120,' + (0.95 - k * 0.5).toFixed(2) + ')');
    fillPoly(ctx, [[b1[0] - r * 0.4, b1[1]], [b1[0], b1[1] - r * 0.3], [b1[0] + r * 0.45, b1[1]], [b1[0], b1[1] + r * 0.3]], 'rgba(255,246,214,0.95)');
    if (k < 0.5) drawSmoke(ctx, b1[0], b1[1], t, 0.5, idx + 2, Math.max(18, f * 0.22));
  }
  // dim tactical lamps + whip antenna
  const hl = P.pt(X - 0.95, 1.05, Z - 2.62), hr = P.pt(X + 0.95, 1.05, Z - 2.62);
  ctx.fillStyle = 'rgba(255,238,190,0.9)'; ctx.fillRect(hl[0] - 1.5, hl[1] - 1.5, 3, 2.4); ctx.fillRect(hr[0] - 1.5, hr[1] - 1.5, 3, 2.4);
  const an = P.pt(X + 0.6, 2.6, Z + 0.8);
  ctx.strokeStyle = 'rgba(10,14,12,0.9)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(an[0], an[1]); ctx.lineTo(an[0] + 2, an[1] - 9); ctx.stroke();
  return { x: b1[0], y: b1[1] };
}

/* ── CCTV chrome ──────────────────────────────────────────────────── */

function drawBrackets(ctx, W, H) {
  ctx.strokeStyle = 'rgba(170,200,214,0.4)'; ctx.lineWidth = 1;
  const m = 4, l = 9;
  ctx.beginPath();
  ctx.moveTo(m, m + l); ctx.lineTo(m, m); ctx.lineTo(m + l, m);
  ctx.moveTo(W - m - l, m); ctx.lineTo(W - m, m); ctx.lineTo(W - m, m + l);
  ctx.moveTo(m, H - m - l); ctx.lineTo(m, H - m); ctx.lineTo(m + l, H - m);
  ctx.moveTo(W - m - l, H - m); ctx.lineTo(W - m, H - m); ctx.lineTo(W - m, H - m - l);
  ctx.stroke();
}

/* ── CAM-01 SKYLINE / WIDE ANGLE: static bake ─────────────────────── */

function buildSkyline(g, r, W, H, biome) {
  const yH = H * 0.635, yRoad = H * 0.855;
  const sg = g.createLinearGradient(0, 0, 0, yH);
  sg.addColorStop(0, '#05090d'); sg.addColorStop(0.55, '#101a22'); sg.addColorStop(1, '#3b484d');
  g.fillStyle = sg; g.fillRect(0, 0, W, yH + 1);
  for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(150,170,178,' + (0.03 + r() * 0.035).toFixed(3) + ')'; g.fillRect(0, r() * yH * 0.78, W, 1 + r() * 1.6); }

  // far skyline layer (atmospheric haze)
  let fx = -8, guard = 0;
  while (fx < W + 8 && guard++ < 90) {
    const fw = 10 + r() * 20;
    const fh = H * (0.06 + r() * 0.13) * (biome === 'dense' ? 1.3 : biome === 'desert' ? 0.8 : 1);
    g.fillStyle = '#24333c'; g.fillRect(fx, yH - fh, fw, fh + 2);
    if (r() < 0.3) g.fillRect(fx + fw * 0.5, yH - fh - 5 - r() * 5, 1, 8);
    fx += fw * (0.7 + r() * 0.25);
  }
  const hz = g.createLinearGradient(0, yH - H * 0.2, 0, yH + 1);
  hz.addColorStop(0, 'rgba(96,116,124,0)'); hz.addColorStop(1, 'rgba(96,116,124,0.36)');
  g.fillStyle = hz; g.fillRect(0, yH - H * 0.2, W, H * 0.2 + 1);

  const lit = [], roofs = [], beacons = [], lamps = [];
  const tallBase = biome === 'dense' ? 0.56 : biome === 'port' ? 0.30 : biome === 'desert' ? 0.26 : biome === 'historic' ? 0.30 : 0.40;
  let x = -5, bi = 0;
  while (x < W + 4 && bi < 80) {
    const bw = 16 + r() * (biome === 'dense' ? 24 : 30);
    let bh = H * (0.10 + r() * tallBase);
    if (r() < 0.2) bh *= 0.55;
    bh = Math.max(bh, H * 0.07);
    const top = yH - bh;
    const tc = r();
    const col = 'rgb(' + Math.round(9 + tc * 8) + ',' + Math.round(17 + tc * 11) + ',' + Math.round(22 + tc * 13) + ')';
    g.fillStyle = col; g.fillRect(x, top, bw, bh + 1);
    // continuous horizontal floor bands (no floating pixel blocks)
    const gap = 4 + Math.floor(r() * 3);
    for (let fy = top + gap; fy < yH - 1; fy += gap) {
      g.fillStyle = 'rgba(150,175,185,0.075)'; g.fillRect(x + 1.5, fy, bw - 3, 0.8);
      g.fillStyle = 'rgba(0,0,0,0.34)'; g.fillRect(x + 1.5, fy + 0.8, bw - 3, 0.9);
      if (r() < 0.2 && fy > top + 9 && fy < yH - 7) {
        lit.push({ x: x + 2.5, y: fy + 1.8, w: bw - 5, h: 1.5, ph: Math.floor(r() * 1000), tone: r() < 0.28 ? 'cool' : 'warm', sec: bi % 4 });
      }
    }
    if (bw > 22) {
      g.fillStyle = 'rgba(0,0,0,0.32)'; g.fillRect(x + bw * 0.34, top + 2, 1, bh - 2);
      g.fillStyle = 'rgba(160,185,195,0.05)'; g.fillRect(x + bw * 0.34 + 1, top + 2, 1, bh - 2);
    }
    g.fillStyle = 'rgba(150,175,185,0.22)'; g.fillRect(x, top, bw, 1);
    const rk = r();
    if (rk < 0.22 && bw > 20) {
      // stepped setback / mechanical penthouse
      const sw = bw * (0.35 + r() * 0.25), sh = 5 + r() * 8, sx = x + (bw - sw) * (0.25 + r() * 0.5);
      g.fillStyle = col; g.fillRect(sx, top - sh, sw, sh);
      g.fillStyle = 'rgba(150,175,185,0.18)'; g.fillRect(sx, top - sh, sw, 1);
      if (r() < 0.6) { g.fillStyle = '#0a1116'; g.fillRect(sx + sw * 0.5, top - sh - 6 - r() * 6, 1, 8); }
    } else if (rk < 0.42) {
      // rooftop water tank on legs
      const tx = x + bw * (0.22 + r() * 0.45), tw = 6 + r() * 4, th = 5 + r() * 4;
      g.fillStyle = '#0a1116'; g.fillRect(tx, top - th - 2, tw, th);
      g.fillRect(tx + 1, top - 2, 1, 2); g.fillRect(tx + tw - 2, top - 2, 1, 2);
      g.fillStyle = 'rgba(150,175,185,0.16)'; g.fillRect(tx, top - th - 2, tw, 1);
    } else if (rk < 0.6 && bh > H * 0.2) {
      // antenna mast with crossbars + beacon
      const mx = x + bw * (0.3 + r() * 0.4), mh = 10 + r() * 14;
      g.fillStyle = '#0a1116'; g.fillRect(mx, top - mh, 1.2, mh);
      g.fillRect(mx - 3, top - mh * 0.62, 7, 0.8); g.fillRect(mx - 2, top - mh * 0.82, 5, 0.8);
      beacons.push({ x: mx + 0.6, y: top - mh, ph: Math.floor(r() * 100) });
    } else if (rk < 0.72) {
      // AC units / vents row on the roof
      for (let k = 0; k < 2 + (r() < 0.4 ? 1 : 0); k++) {
        const ux = x + 4 + k * (bw / 3), uw = 4 + r() * 3;
        if (ux + uw < x + bw) { g.fillStyle = '#0a1116'; g.fillRect(ux, top - 3, uw, 3); g.fillStyle = 'rgba(150,175,185,0.14)'; g.fillRect(ux, top - 3, uw, 0.8); }
      }
    }
    roofs.push({ x: x + bw * 0.5, y: top, w: bw, h: bh, idx: bi });
    x += bw + (r() < 0.25 ? 1 + r() * 3 : 0);
    bi++;
  }
  // tower cranes anchored to rooftops (or the port waterline)
  if (biome === 'port') {
    drawCrane(g, W * 0.12, yH, H * 0.46, 1);
    drawCrane(g, W * 0.86, yH, H * 0.42, -1);
  } else {
    // Anchored to a roof whose top sits low enough that the whole jib clears the camera chrome.
    const mid = roofs.filter(o => o.x > W * 0.26 && o.x < W * 0.82 && o.x + 50 < W);
    const roomy = mid.filter(o => o.y >= H * 0.46);
    const pick = roomy.length ? roomy.reduce((a, b) => (b.h > a.h ? b : a))
      : (mid.length ? mid.reduce((a, b) => (Math.abs(b.y - H * 0.46) < Math.abs(a.y - H * 0.46) ? b : a)) : null);
    if (pick) drawCrane(g, pick.x - pick.w * 0.22, pick.y, H * 0.2, 1);
  }
  // foreground rooftop silhouettes framing the lower corners
  const fgY1 = H * 0.70, fgY2 = H * 0.73;
  g.fillStyle = '#070d11'; g.fillRect(0, fgY1, W * 0.13, yH - fgY1 + 2);
  g.fillStyle = 'rgba(150,175,185,0.16)'; g.fillRect(0, fgY1, W * 0.13, 1);
  g.fillStyle = '#070d11'; g.fillRect(W * 0.875, fgY2, W * 0.125, yH - fgY2 + 2);
  g.fillStyle = 'rgba(150,175,185,0.16)'; g.fillRect(W * 0.875, fgY2, W * 0.125, 1);
  g.fillRect(W * 0.905, fgY2 - 9, 1.2, 9); g.fillRect(W * 0.905 - 2.5, fgY2 - 6, 6, 0.8);

  // elevated road baseline band + embankment
  g.fillStyle = '#0a1014'; g.fillRect(0, yRoad, W, H - yRoad);
  g.fillStyle = '#0c1317'; g.fillRect(0, yRoad, W, 4);
  g.fillStyle = '#1f2a30'; g.fillRect(0, yRoad, W, 1.2);
  g.fillStyle = 'rgba(160,180,190,0.16)'; g.fillRect(0, yRoad - 3, W, 0.8);
  for (let px = 3; px < W; px += 11) { g.fillStyle = '#28343a'; g.fillRect(px, yRoad - 3, 1, 4.2); }
  const emb = g.createLinearGradient(0, yRoad + 4, 0, H);
  emb.addColorStop(0, '#0b1115'); emb.addColorStop(1, '#04070a');
  g.fillStyle = emb; g.fillRect(0, yRoad + 4, W, H - yRoad - 4);
  g.fillStyle = 'rgba(200,200,180,0.22)'; g.fillRect(0, yRoad + 9.6, W, 0.8);
  // road lamps
  for (let lx = W * 0.07; lx < W; lx += W * 0.17) {
    g.fillStyle = '#0a1014'; g.fillRect(lx, yRoad - 15, 1.2, 15); g.fillRect(lx, yRoad - 15, 6, 1.2);
    lamps.push({ x: lx + 6, y: yRoad - 14 });
  }
  // deterministic roof anchors for fires and smoke plumes
  const cand = roofs.filter(o => o.h > H * 0.16 && o.x > W * 0.1 && o.x < W * 0.9);
  const pickAt = f => (cand.length ? cand[Math.min(cand.length - 1, Math.floor(cand.length * f))] : (roofs[0] || { x: W * 0.5, y: yH - 30 }));
  const fireSpots = [
    { x: pickAt(0.32).x, y: pickAt(0.32).y }, { x: pickAt(0.68).x, y: pickAt(0.68).y },
    { x: pickAt(0.5).x, y: pickAt(0.5).y }, { x: W * 0.065, y: fgY1 }, { x: W * 0.94, y: fgY2 }
  ];
  return { lit, beacons, lamps, roofs, fireSpots, yH, yRoad };
}

/* ── CAM-02 STREET CANYON: static bake ────────────────────────────── */

function paintFacade(g, r, P, side, z0, z1, hgt, col, lit, near) {
  const X = side * 8.6;
  const zA = Math.max(z0, 2.2), zB = z1;
  const pBL = P.pt(X, 0.16, zA), pTL = P.pt(X, hgt, zA), pTR = P.pt(X, hgt, zB), pBR = P.pt(X, 0.16, zB);
  fillPoly(g, [pBL, pTL, pTR, pBR], col);
  // shaded ground floor + roller shutter slats
  fillPoly(g, [P.pt(X, 0.16, zA), P.pt(X, 3.0, zA), P.pt(X, 3.0, zB), P.pt(X, 0.16, zB)], 'rgba(4,8,10,0.34)');
  for (let y = 0.7; y < 2.95; y += 0.55) strokeSeg(g, P.pt(X, y, zA), P.pt(X, y, zB), 1, 'rgba(0,0,0,0.34)');
  // continuous floor bands converging to the vanishing point
  for (let y = 3.7; y < hgt; y += 3.15) {
    const a = P.pt(X, y, zA), b = P.pt(X, y, zB);
    strokeSeg(g, [a[0], a[1] + 1], [b[0], b[1] + 1], 1, 'rgba(0,0,0,0.45)');
    strokeSeg(g, a, b, 1, 'rgba(190,210,220,0.10)');
    if (r() < 0.3) {
      const wz0 = zA + (zB - zA) * (0.14 + r() * 0.42);
      const wz1 = wz0 + (zB - zA) * (0.14 + r() * 0.24);
      const my = P.pt(X, y - 0.6, (wz0 + wz1) / 2)[1];
      if (my > -10 && my < 260) {
        lit.push({ pts: [P.pt(X, y - 1.05, wz0), P.pt(X, y - 0.24, wz0), P.pt(X, y - 0.24, wz1), P.pt(X, y - 1.05, wz1)], ph: Math.floor(r() * 1000), tone: r() < 0.3 ? 'cool' : 'warm', sec: Math.floor(r() * 4) });
      }
    }
  }
  // sign band above the shutters
  fillPoly(g, [P.pt(X, 3.02, zA), P.pt(X, 3.62, zA), P.pt(X, 3.62, zB), P.pt(X, 3.02, zB)], 'rgba(255,255,255,0.035)');
  if (r() < 0.55) {
    const sz0 = zA + (zB - zA) * (0.2 + r() * 0.25), sz1 = sz0 + (zB - zA) * (0.3 + r() * 0.2);
    const my = P.pt(X, 3.3, (sz0 + sz1) / 2)[1];
    if (my > -5 && my < 240) lit.push({ pts: [P.pt(X, 3.1, sz0), P.pt(X, 3.56, sz0), P.pt(X, 3.56, sz1), P.pt(X, 3.1, sz1)], ph: Math.floor(r() * 1000), tone: 'sign', sec: Math.floor(r() * 4) });
  }
  // vertical seams + block edges + roof line
  for (const t of [0.33, 0.66]) strokeSeg(g, P.pt(X, 0.16, zA + (zB - zA) * t), P.pt(X, hgt, zA + (zB - zA) * t), 1, 'rgba(0,0,0,0.3)');
  strokeSeg(g, P.pt(X, 0.16, zA), P.pt(X, hgt, zA), 1.4, 'rgba(0,0,0,0.55)');
  if (near || zB < 34) {
    const tA = P.pt(X, hgt, zA), tB = P.pt(X, hgt, zB);
    if (tA[1] > -20 || tB[1] > -20) strokeSeg(g, tA, tB, 1, 'rgba(150,175,185,0.2)');
  }
}

function buildCanyon(g, r, W, H) {
  const P = makeProj(W, H, 0.62, 0.50, 1.55);
  const { pt, vpx, vpy, f } = P;
  const lit = [], lamps = [];
  // sky wedge + far skyline closing the vanishing point
  const sg = g.createLinearGradient(0, 0, 0, vpy + 10);
  sg.addColorStop(0, '#060b10'); sg.addColorStop(0.55, '#14202a'); sg.addColorStop(1, '#455359');
  g.fillStyle = sg; g.fillRect(0, 0, W, vpy + 12);
  let sx0 = W * 0.26;
  while (sx0 < W * 0.74) {
    const bw = 5 + r() * 11, bh = 6 + r() * 20;
    g.fillStyle = '#24323a'; g.fillRect(sx0, vpy - bh, bw, bh + 2);
    sx0 += bw + 1;
  }
  const hz = g.createLinearGradient(0, vpy - 24, 0, vpy + 16);
  hz.addColorStop(0, 'rgba(110,130,136,0)'); hz.addColorStop(0.5, 'rgba(110,130,136,0.32)'); hz.addColorStop(1, 'rgba(12,17,20,0.1)');
  g.fillStyle = hz; g.fillRect(0, vpy - 24, W, 42);
  // ground base
  g.fillStyle = '#0f1519'; g.fillRect(0, vpy, W, H - vpy);
  const nearZ = 2.4, farZ = 90;
  // roadbed trapezoid locked to the vanishing point
  fillPoly(g, [pt(-5.4, 0, nearZ), pt(5.4, 0, nearZ), [vpx + 0.8, vpy], [vpx - 0.8, vpy]], '#171c1f');
  // perspective sidewalks + curb faces
  for (const side of [-1, 1]) {
    const xa = side * 8.7, xb = side * 5.4;
    fillPoly(g, [pt(xa, 0.16, nearZ), pt(xb, 0.16, nearZ), pt(xb, 0.16, farZ), pt(xa, 0.16, farZ)], '#252d31');
    fillPoly(g, [pt(xb, 0, nearZ), pt(xb, 0.16, nearZ), pt(xb, 0.16, farZ), pt(xb, 0, farZ)], '#3c464b');
    strokeSeg(g, pt(xb, 0.16, nearZ), pt(xb, 0.16, farZ), 1, 'rgba(120,138,146,0.55)');
    for (const z of [3.4, 4.4, 5.6, 7.0, 8.8, 11.2, 14.4, 18.6, 24, 32, 44, 62]) strokeSeg(g, pt(xb, 0.165, z), pt(xa, 0.165, z), 1, 'rgba(0,0,0,0.34)');
    strokeSeg(g, pt(side * 7.0, 0.165, 3), pt(side * 7.0, 0.165, farZ), 1, 'rgba(0,0,0,0.22)');
  }
  // dashed lane markings + solid edge lines converging to the vanishing point
  for (let z = 4.2; z < 72; z += 6.6) fillPoly(g, [pt(-0.075, 0.012, z), pt(0.075, 0.012, z), pt(0.075, 0.012, z + 2.9), pt(-0.075, 0.012, z + 2.9)], 'rgba(206,206,190,0.60)');
  for (const ex of [-3.55, 3.55]) strokeSeg(g, pt(ex, 0.012, 2.8), pt(ex, 0.012, 86), 1.1, 'rgba(198,200,186,0.30)');
  // crosswalk + stop line
  for (let X = -5.0; X < 4.9; X += 1.15) fillPoly(g, [pt(X, 0.013, 8.2), pt(X + 0.6, 0.013, 8.2), pt(X + 0.6, 0.013, 10.5), pt(X, 0.013, 10.5)], 'rgba(198,200,188,0.42)');
  fillPoly(g, [pt(-5.2, 0.013, 10.95), pt(5.2, 0.013, 10.95), pt(5.2, 0.013, 11.25), pt(-5.2, 0.013, 11.25)], 'rgba(198,200,188,0.45)');
  // building facades, far to near
  const zs = [3.0, 6.2, 10.4, 15.8, 23, 32.5, 46, 66, 96];
  const cols = ['#10181d', '#131c22', '#0e161b', '#172027', '#111a20'];
  for (let bi = zs.length - 2; bi >= 0; bi--) {
    const z0 = zs[bi], z1 = zs[bi + 1], near = z0 < 9;
    for (const side of [-1, 1]) {
      const hgt = near ? 24 + r() * 10 : 14 + r() * 15;
      paintFacade(g, r, P, side, z0, z1, hgt, cols[Math.floor(r() * cols.length)], lit, near);
    }
  }
  // overhead cables crossing the canyon
  for (const [cz, cy] of [[22, 9.5], [38, 10.5]]) {
    const a = pt(-8.6, cy, cz), b = pt(8.6, cy + 2, cz), m = pt(0, cy - 1.4, cz);
    g.strokeStyle = 'rgba(6,10,12,0.75)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(m[0], m[1], b[0], b[1]); g.stroke();
  }
  // street lamps anchored on the curbs
  for (const [lz, sd] of [[6.5, 1], [11.5, -1], [17, 1], [25, -1], [36, 1], [50, -1]]) {
    const bx = sd * 6.05, base = pt(bx, 0.16, lz), top = pt(bx, 6.6, lz), arm = pt(sd * 4.9, 6.9, lz);
    const lw = clamp(f * 0.16 / lz, 1, 3.4);
    strokeSeg(g, base, top, lw, '#0a1014');
    strokeSeg(g, top, arm, Math.max(1, lw * 0.8), '#0a1014');
    g.fillStyle = '#0a1014'; g.fillRect(arm[0] - 2, arm[1] - 1, 4, 2);
    g.fillStyle = '#1a2328'; g.fillRect(base[0] - lw, base[1] - 1.2, lw * 2, 2);
    lamps.push({ hx: arm[0], hy: arm[1] + 1, gx: bx, gz: lz, w: lw });
  }
  // traffic signal mast at the crosswalk
  const lz = 11.7, bx = 6.05;
  strokeSeg(g, pt(bx, 0.16, lz), pt(bx, 5.2, lz), 2, '#0a1014');
  strokeSeg(g, pt(bx, 5.2, lz), pt(0.9, 5.4, lz), 1.6, '#0a1014');
  const sb = pt(2.2, 5.0, lz), pb = pt(bx, 3.3, lz);
  g.fillStyle = '#070b0d'; g.fillRect(sb[0] - 4, sb[1] - 1, 8, 15);
  g.fillStyle = '#0d1418'; g.fillRect(sb[0] - 3, sb[1], 6, 13);
  g.fillStyle = '#070b0d'; g.fillRect(pb[0] - 3, pb[1], 6, 12);
  // dead-zone ground clutter anchors (screen-space, baked once): overgrown kerb tufts
  const weeds = [];
  for (let i = 0; i < 16; i++) {
    const sd = i % 2 ? 1 : -1, z = 4.6 + r() * 26;
    const bp = pt(sd * (5.72 + r() * 0.5), 0.16, z);
    weeds.push({ x: bp[0], y: bp[1], s: clamp(f * 0.3 / z, 3, 16), ph: r() * 6.28 });
  }
  for (let i = 0; i < 3; i++) { const z = 12 + r() * 10; const bp = pt(-5.5 + r() * 11, 0.02, z); weeds.push({ x: bp[0], y: bp[1], s: clamp(f * 0.24 / z, 3, 13), ph: r() * 6.28 }); }
  return { P, lit, lamps, weeds, crossZ: [8.2, 10.5], signalPos: { x: sb[0], y: sb[1] }, signalPole: { x: pb[0], y: pb[1] } };
}

/* ── CAM-03 PLAZA / CHECKPOINT: static bake (elevated security camera) ── */

function buildPlaza(g, r, W, H) {
  const P = makeProj(W, H, 0.82, 0.15, 6.8);
  const { pt, vpx, vpy } = P;
  // sky strip + distant buildings above the horizon
  const sky = g.createLinearGradient(0, 0, 0, H * 0.16 + 10);
  sky.addColorStop(0, '#05090d'); sky.addColorStop(1, '#2b373d');
  g.fillStyle = sky; g.fillRect(0, 0, W, H * 0.16 + 8);
  let fx = -4;
  while (fx < W + 4) {
    const fw = 12 + r() * 22, fh = 6 + r() * 18;
    g.fillStyle = '#1a242b'; g.fillRect(fx, vpy + 3 - fh, fw, fh + 4);
    if (r() < 0.25) g.fillRect(fx + fw * 0.5, vpy - fh, 1, 6);
    fx += fw + 1;
  }
  // concrete plaza ground with aerial depth haze
  const gg = g.createLinearGradient(0, vpy, 0, H);
  gg.addColorStop(0, '#2c353a'); gg.addColorStop(0.3, '#222a2e'); gg.addColorStop(1, '#141a1e');
  g.fillStyle = gg; g.fillRect(0, vpy, W, H - vpy);
  // slab grid in perspective
  for (let X = -12; X <= 12.01; X += 2.4) strokeSeg(g, pt(X, 0.005, 7.5), pt(X, 0.005, 38), 1, 'rgba(0,0,0,0.26)');
  for (let Z = 7.5; Z <= 38; Z += 2.6) strokeSeg(g, pt(-12, 0.005, Z), pt(12, 0.005, Z), 1, 'rgba(0,0,0,0.24)');
  // road corridor + markings
  fillPoly(g, [pt(-3.3, 0.012, 7.5), pt(3.3, 0.012, 7.5), pt(3.3, 0.012, 38), pt(-3.3, 0.012, 38)], 'rgba(13,17,20,0.82)');
  for (const ex of [-3.25, 3.25]) strokeSeg(g, pt(ex, 0.014, 8), pt(ex, 0.014, 38), 1.3, 'rgba(200,200,185,0.4)');
  for (let z = 8.6; z < 37; z += 3.6) fillPoly(g, [pt(-0.08, 0.016, z), pt(0.08, 0.016, z), pt(0.08, 0.016, z + 1.8), pt(-0.08, 0.016, z + 1.8)], 'rgba(200,200,185,0.42)');
  for (let X = -3.0; X < 2.9; X += 0.92) fillPoly(g, [pt(X, 0.015, 11.2), pt(X + 0.5, 0.015, 11.2), pt(X + 0.5, 0.015, 12.9), pt(X, 0.015, 12.9)], 'rgba(198,200,186,0.36)');
  fillPoly(g, [pt(-3.15, 0.015, 13.35), pt(3.15, 0.015, 13.35), pt(3.15, 0.015, 13.7), pt(-3.15, 0.015, 13.7)], 'rgba(198,200,186,0.4)');
  // perimeter walls + far fence wall
  for (const side of [-1, 1]) {
    const X = side * 11.6;
    fillPoly(g, [pt(X, 0, 7.5), pt(X, 2.6, 7.5), pt(X, 2.6, 38), pt(X, 0, 38)], '#12191d');
    strokeSeg(g, pt(X, 2.6, 7.5), pt(X, 2.6, 38), 1, 'rgba(150,175,185,0.2)');
    for (let z = 9; z < 38; z += 3.2) strokeSeg(g, pt(X, 0, z), pt(X, 2.6, z), 1, 'rgba(0,0,0,0.4)');
  }
  fillPoly(g, [pt(-12, 0, 38), pt(-12, 3.4, 38), pt(12, 3.4, 38), pt(12, 0, 38)], '#151d22');
  strokeSeg(g, pt(-12, 3.4, 38), pt(12, 3.4, 38), 1.4, 'rgba(150,175,185,0.22)');
  for (let X = -12; X <= 12; X += 1.8) strokeSeg(g, pt(X, 3.4, 38), pt(X, 4.5, 38), 1, 'rgba(8,12,14,0.8)');
  strokeSeg(g, pt(-12, 4.5, 38), pt(12, 4.5, 38), 1, 'rgba(8,12,14,0.8)');
  // aerial planters
  for (const [px, pz, pr] of [[8.6, 26.5, 1.3], [-8.7, 31, 1.5], [8.3, 33.5, 1.1]]) {
    const c = pt(px, 0.02, pz), rx = P.f * pr / pz;
    g.fillStyle = '#101a16'; g.beginPath(); g.ellipse(c[0], c[1], rx, rx * 0.42, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(140,165,160,0.25)'; g.lineWidth = 1; g.beginPath(); g.ellipse(c[0], c[1], rx, rx * 0.42, 0, 0, TAU); g.stroke();
  }
  // concrete jersey barriers: two chicane rows + flanking units (sorted far to near)
  const barriers = [
    [-3.5, 22.2], [1.2, 22.2], [2.7, 22.2], [-5.2, 22.2], [5.2, 22.2],
    [-2.9, 15.2], [-1.5, 15.2], [3.5, 15.2], [-5.2, 15.2], [5.2, 15.2],
    [-5.4, 18.6], [5.4, 18.6], [5.4, 26], [-5.6, 26]
  ];
  barriers.sort((a, b) => b[1] - a[1]);
  for (const [bx, bz] of barriers) {
    drawBox3D(g, P, bx, bz, 1.9, 0.62, 0.86, '#3b4449', '#2a3237', '#21282c');
    fillPoly(g, [pt(bx - 0.76, 0.56, bz - 0.32), pt(bx + 0.76, 0.56, bz - 0.32), pt(bx + 0.76, 0.72, bz - 0.32), pt(bx - 0.76, 0.72, bz - 0.32)], 'rgba(214,158,58,0.62)');
  }
  // guard booth (left) with window band
  drawBox3D(g, P, -7.9, 17.2, 2.8, 2.6, 3.0, '#39434a', '#252e33', '#1c2428');
  drawBox3D(g, P, -7.9, 17.2, 3.2, 3.0, 0.22, '#46525a', '#2b3439', '#20282c', 3.0);
  strokeSeg(g, pt(-7.2, 3.2, 17.2), pt(-7.2, 4.6, 17.2), 1.2, '#0b1013');
  const boothWin = [pt(-8.95, 1.35, 15.89), pt(-6.85, 1.35, 15.89), pt(-6.85, 2.3, 15.89), pt(-8.95, 2.3, 15.89)];
  fillPoly(g, boothWin, '#0b1014');
  // inspection canopy over the right lane: four grounded posts + roof slab + ground shadow
  fillPoly(g, [pt(-0.9, 0.006, 16.1), pt(4.2, 0.006, 16.1), pt(4.2, 0.006, 20.3), pt(-0.9, 0.006, 20.3)], 'rgba(0,0,0,0.34)');
  for (const [px, pz] of [[-0.7, 16.4], [4.0, 16.4], [-0.7, 20.0], [4.0, 20.0]]) strokeSeg(g, pt(px, 0, pz), pt(px, 3.4, pz), 2, '#0d1317');
  drawBox3D(g, P, 1.65, 18.2, 5.6, 4.2, 0.36, '#343e43', '#232b30', '#1b2226', 3.42);
  for (let k = 0; k < 5; k++) strokeSeg(g, pt(-0.6 + k * 1.1, 3.78, 16.2), pt(-0.6 + k * 1.1, 3.78, 20.2), 1, 'rgba(0,0,0,0.28)');
  const canopyLight = [pt(0.1, 3.39, 16.6), pt(3.2, 3.39, 16.6), pt(3.2, 3.39, 17.05), pt(0.1, 3.39, 17.05)];
  // boom gate post
  drawBox3D(g, P, 3.55, 16.3, 0.34, 0.34, 1.15, '#4a545a', '#2b3338', '#1e2529');
  // floodlight masts
  const masts = [{ x: -9.9, z: 12.2, tx: -2.6 }, { x: 9.9, z: 12.2, tx: 2.6 }];
  for (const m of masts) {
    const base = pt(m.x, 0, m.z), top = pt(m.x, 7.0, m.z), head = pt(m.x + (m.tx - m.x) * 0.14, 7.0, m.z);
    strokeSeg(g, base, top, 2.4, '#0c1216');
    strokeSeg(g, top, head, 2, '#0c1216');
    g.fillStyle = '#0c1216'; g.fillRect(base[0] - 3, base[1] - 2, 6, 3);
    g.fillStyle = '#2a3439'; g.fillRect(head[0] - 4, head[1] - 2.5, 8, 4);
  }
  // parked armored vehicle near the booth (world-anchored)
  drawBox3D(g, P, -8.2, 28.5, 2.3, 4.8, 0.9, '#2c3324', '#20261a', '#181d14');
  drawBox3D(g, P, -8.2, 28.8, 1.8, 2.2, 0.5, '#333b2a', '#232a1d', '#1a2015', 0.9);
  strokeSeg(g, pt(-8.2, 1.4, 29.0), pt(-8.2, 2.3, 29.0), 1.6, '#161b12');
  // dead-zone ground clutter anchors (screen-space, baked once): overgrown plaza tufts
  const weeds = [];
  for (let i = 0; i < 18; i++) {
    const wx = -10.5 + r() * 21, wz = 8 + r() * 24;
    const bp = pt(wx, 0.02, wz);
    weeds.push({ x: bp[0], y: bp[1], s: clamp(P.f * 0.34 / wz, 3, 14), ph: r() * 6.28 });
  }
  return { P, boothWin, canopyLight, masts, weeds, gate: { hingeX: 3.45, Z: 16.3, len: 3.05, y: 1.05 } };
}

/* ── static scene cache builder ───────────────────────────────────── */

function buildScene(city, angle, W, H, dpr) {
  const biome = biomeOf(city);
  const seed = hashStr(city.id + '|' + angle);
  const r = rng(seed);
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(W * dpr));
  cv.height = Math.max(1, Math.round(H * dpr));
  const g = cv.getContext('2d');
  g.save(); g.scale(dpr, dpr);
  let meta;
  if (angle === 0) meta = buildSkyline(g, r, W, H, biome);
  else if (angle === 1) meta = buildCanyon(g, r, W, H);
  else meta = buildPlaza(g, r, W, H);
  g.restore();
  return Object.assign({ canvas: cv, W, H, biome, angle, seed }, meta);
}

/* ── CAM-01 SKYLINE: live layer ───────────────────────────────────── */

function drawSkylineLive(ctx, sc, st, t, seed, W, H) {
  const state = st.state;
  const fallen = state === 'FALLEN', sealed = state === 'SEALED', outbreak = state === 'OUTBREAK', battle = state === 'BATTLE', unrest = state === 'RIOT' || state === 'CURFEW';
  const hotZone = outbreak || battle;
  const power = (st.blackout || sealed) ? 0.1 : fallen ? 0 : hotZone ? 0.24 : st.rollDark ? 0.54 : 1;
  const darkSector = (st.blackout || st.rollDark || sealed) ? (Math.floor(t / 2.8) + (seed % 4)) % 4 : -1;
  // continuous lit floor strips + corner signs (whole bands, never single dots) — off in the dead zone
  if (!fallen) {
    for (const b of sc.lit) {
      if (b.sec === darkSector) continue;
      let a = (b.tone === 'cool' ? 0.46 : 0.6) * power;
      if ((b.ph + Math.floor(t * 2.2)) % 37 === 0) a *= 0.35;
      if (a < 0.05) continue;
      ctx.fillStyle = b.tone === 'cool' ? 'rgba(170,205,215,' + a.toFixed(3) + ')' : 'rgba(230,190,112,' + a.toFixed(3) + ')';
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }
  }
  // rooftop antenna beacons: some turn into red emergency strobes during lockdown
  if (!fallen) {
    for (let i = 0; i < sc.beacons.length; i++) {
      const bc = sc.beacons[i];
      if (sealed && i % 2 === 0) {
        const bl = Math.sin(t * 4.2 + bc.ph) > 0.2 ? 1 : 0.15;
        ctx.fillStyle = 'rgba(255,86,62,' + (0.78 * bl).toFixed(2) + ')';
        ctx.fillRect(bc.x - 1.5, bc.y - 2, 3, 3);
        continue;
      }
      const bl = Math.sin(t * 3.0 + bc.ph) > 0.3 ? 1 : 0.22;
      ctx.fillStyle = 'rgba(255,74,56,' + ((sealed ? 0.4 : 0.7) * bl).toFixed(2) + ')';
      ctx.fillRect(bc.x - 1.5, bc.y - 2, 3, 3);
    }
  }
  // road lamps
  if (!fallen && !st.blackout && !hotZone) {
    for (let i = 0; i < sc.lamps.length; i++) {
      const lp = sc.lamps[i];
      const flick = ((unrest || sealed) && Math.sin(t * 9 + i * 2.7) > 0.72) ? 0.22 : sealed ? 0.55 : 0.85;
      const a = flick * (sealed ? 0.78 : power);
      ctx.fillStyle = 'rgba(255,214,140,' + a.toFixed(2) + ')';
      ctx.fillRect(lp.x - 2.5, lp.y, 5, 2);
      ctx.fillStyle = 'rgba(255,214,140,' + (0.10 * a).toFixed(3) + ')';
      ctx.fillRect(lp.x - 9, lp.y + 2, 18, 3);
    }
  }
  // distant traffic ribbons, strictly locked to the road baseline
  const y1 = sc.yRoad + 6.4, y2 = sc.yRoad + 12.2;
  if (!fallen) {
    if (sealed) {
      // SEALED: the avenue is empty — one slow patrol sweep crosses now and then
      const cyc = mod(t * 0.11 + (seed % 7) * 0.07, 1);
      if (cyc < 0.4) {
        const x = (cyc / 0.4) * (W + 40) - 20, y = y1 + 1;
        const bl = Math.sin(t * 6) > 0 ? 1 : 0.3;
        ctx.fillStyle = 'rgba(255,188,92,' + (0.82 * bl).toFixed(2) + ')'; ctx.fillRect(x, y - 1, 4, 2);
        ctx.fillStyle = 'rgba(255,188,92,0.12)'; ctx.fillRect(x - 9, y - 0.5, 9, 2.4);
      }
    } else {
      const jam = unrest || hotZone;
      let n = hotZone ? 2 : state === 'CURFEW' ? 2 : state === 'RIOT' ? 3 : 6;
      if (st.blackout) n = Math.min(n, 2);
      for (let li = 0; li < 2; li++) {
        const y = li ? y2 : y1, dir = li ? -1 : 1, span = W + 44;
        for (let i = 0; i < n; i++) {
          if (hotZone && li === 0 && i === 0) {
            // fleeing ambulance convoy: fast white pair with an alternating red / blue roof bar
            const x = mod(t * 86 + (seed % 31), span) - 22;
            ctx.fillStyle = 'rgba(238,244,240,0.92)'; ctx.fillRect(x, y, 4, 1.8); ctx.fillRect(x + 6, y, 3, 1.6);
            ctx.fillStyle = Math.sin(t * 9) > 0 ? 'rgba(255,70,54,0.95)' : 'rgba(70,140,255,0.95)'; ctx.fillRect(x + 2.5, y - 2.4, 2.2, 1.9);
            ctx.fillStyle = 'rgba(255,236,190,0.14)'; ctx.fillRect(x - 16, y + 0.3, 16, 1.6);
            continue;
          }
          const speed = jam ? 0 : (li ? -34 : 40);
          let x = mod((seed % 53) + i * (span / n) + li * 19 + (speed ? t * speed : 0), span) - 22;
          if (jam) x = 14 + (i + 0.5) * (W - 28) / n + li * 7 + Math.sin(i * 3.3) * 6;
          ctx.fillStyle = dir > 0 ? 'rgba(255,232,176,0.92)' : 'rgba(255,74,56,0.92)';
          ctx.fillRect(x, y, 3, 1.6); ctx.fillRect(x + 4.5, y, 3, 1.6);
          ctx.fillStyle = dir > 0 ? 'rgba(255,232,176,0.16)' : 'rgba(255,74,56,0.16)';
          ctx.fillRect(dir > 0 ? x - 10 : x + 8, y + 0.4, 10, 1.4);
        }
      }
    }
  }
  // roof-anchored fires and smoke plumes by stage (anchors = baked roof lines)
  const sp = sc.fireSpots;
  if (state === 'RIOT') {
    if (sp[0]) { drawFlame(ctx, sp[0].x, sp[0].y, t, 0.9, 1); drawSmoke(ctx, sp[0].x, sp[0].y - 6, t, 0.6, 1, H * 0.3); }
  } else if (state === 'CURFEW') {
    if (sp[0] && Math.sin(t * 1.7 + (seed % 5)) > 0.3) drawSmoke(ctx, sp[0].x, sp[0].y, t, 0.26, 0, H * 0.15);
  } else if (hotZone) {
    // heavy smoke + fires across three roof anchors, plus tracers during combat
    for (let i = 0; i < 3; i++) {
      const p = sp[i]; if (!p) continue;
      drawFlame(ctx, p.x, p.y, t, 1.15, i);
      drawSmoke(ctx, p.x, p.y - 8, t, 1.15, i, H * 0.5);
    }
    if (sp[3]) drawSmoke(ctx, sp[3].x, sp[3].y - 4, t, 1.0, 4, H * 0.42);
    if (sp[4]) { drawFlame(ctx, sp[4].x, sp[4].y, t, 0.9, 5); drawSmoke(ctx, sp[4].x, sp[4].y - 4, t, 0.9, 5, H * 0.36); }
    const a = sp[1] || { x: W * 0.28, y: sc.yH - 14 }, b = sp[2] || { x: W * 0.72, y: sc.yH - 22 };
    drawTracer(ctx, a.x, a.y - 12, b.x, b.y - 5, t, 1, true);
    drawTracer(ctx, b.x + 6, b.y - 4, a.x + 8, a.y - 16, t, 3, true);
    // ENGAGEMENT: jets, bomber and bomb impacts over the burning skyline
    if (battle) drawBattleSky(ctx, sc, st, t, seed, W, H);
  } else if (sealed) {
    // sweeping drone searchlight across the empty avenue + flickering emergency beacons on the parapets
    const k = 0.5 + 0.5 * Math.sin(t * 0.55 + (seed % 5));
    const dx = W * (0.2 + 0.6 * k), dy = sc.yH - H * 0.2;
    const tx = W * (0.12 + 0.76 * k), ty = sc.yRoad + 10;
    fillPoly(ctx, [[dx - 1, dy], [dx + 1, dy], [tx + 24, ty + 3], [tx - 24, ty + 3]], 'rgba(226,232,214,0.085)');
    ctx.fillStyle = 'rgba(236,240,220,0.12)'; ctx.beginPath(); ctx.ellipse(tx, ty + 2, 24, 4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(244,248,226,0.9)'; ctx.fillRect(dx - 1.5, dy - 1.5, 3, 3);
    const bl = Math.sin(t * 4.6 + seed) > 0 ? 1 : 0.2;
    ctx.fillStyle = 'rgba(255,96,68,' + (0.85 * bl).toFixed(2) + ')'; ctx.fillRect(W * 0.065 - 2, H * 0.70 - 8, 4, 4);
    ctx.fillStyle = 'rgba(255,176,72,' + (0.15 + 0.7 * (1 - bl)).toFixed(2) + ')'; ctx.fillRect(W * 0.94 - 2, H * 0.73 - 8, 4, 3);
  } else if (st.outbreak && sp[0]) {
    drawSmoke(ctx, sp[0].x, sp[0].y, t, 0.3, 0, H * 0.18);
  }
  // dying embers in the dead zone: no flames, no smoke, no lamps — only ash haze and a few low embers
  if (fallen) {
    ctx.fillStyle = 'rgba(40,42,40,0.26)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(52,46,40,0.22)'; ctx.fillRect(0, 0, W, sc.yH);
    for (let i = 0; i < 4; i++) {
      const p = sp[i]; if (!p) continue;
      const ph = Math.sin(t * (1.3 + i * 0.37) + i * 2.1 + (seed % 11));
      if (ph > 0.35) {
        ctx.fillStyle = 'rgba(255,120,48,' + (0.22 + 0.36 * (ph - 0.35)).toFixed(2) + ')';
        ctx.fillRect(p.x - 2.4, p.y - 2, 4.8, 1.6);
        ctx.fillRect(p.x - 0.8, p.y - 4.2, 1.8, 2.4);
      }
    }
  } else if (st.blackout) { ctx.fillStyle = 'rgba(2,4,7,0.34)'; ctx.fillRect(0, 0, W, H); }
  else if (sealed) { ctx.fillStyle = 'rgba(14,18,20,0.2)'; ctx.fillRect(0, 0, W, H); }
  else if (hotZone) { ctx.fillStyle = 'rgba(70,12,8,0.16)'; ctx.fillRect(0, 0, W, H); }
}

/* ── CAM-02 STREET CANYON: live layer ─────────────────────────────── */

// Rear/front view of a vehicle seen down the street. Bottom of the tyres sits exactly on gy (road plane).
function drawCarCanyon(ctx, P, sx, gy, z, col, away, jammed, wreck = false, kind = 'car', t = 0) {
  const f = P.f, amb = kind === 'ambulance';
  const w = f * 1.85 / z, h = f * (amb ? 2.2 : 1.44) / z;
  if (w < 3.5) return;
  const x0 = sx - w / 2, top = gy - h;
  const bodyCol = wreck ? col : amb ? '#c8ccc4' : col;
  const topCol = wreck ? '#120e0c' : amb ? '#9aa09a' : col;
  // contact shadow on the asphalt
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.ellipse(sx, gy - 0.5, w * 0.56, Math.max(1, h * 0.09), 0, 0, TAU); ctx.fill();
  // tyres: bottom edge touches the road plane
  ctx.fillStyle = '#040608';
  const th = h * (amb ? 0.26 : 0.36);
  ctx.fillRect(x0 + w * 0.07, gy - th, w * 0.17, th);
  ctx.fillRect(x0 + w * 0.76, gy - th, w * 0.17, th);
  // lower body + cabin (ambulance: tall van body with a short nose)
  ctx.fillStyle = bodyCol;
  ctx.fillRect(x0, gy - h * (amb ? 0.62 : 0.7), w, h * (amb ? 0.42 : 0.44));
  ctx.fillStyle = topCol;
  ctx.fillRect(x0 + w * (amb ? 0.06 : 0.13), top, w * (amb ? 0.88 : 0.74), h * (amb ? 0.5 : 0.44));
  const wy0 = top + h * 0.08, wh = h * (amb ? 0.2 : 0.25);
  ctx.fillStyle = wreck ? '#050607' : 'rgba(8,12,16,0.86)';
  if (amb) ctx.fillRect(x0 + w * 0.16, wy0 + h * 0.14, w * 0.68, wh);
  else ctx.fillRect(x0 + w * (away ? 0.19 : 0.2), wy0 + (away ? 0 : h * 0.02), w * (away ? 0.62 : 0.6), wh);
  if (!wreck && !amb) { ctx.fillStyle = 'rgba(150,175,185,0.16)'; ctx.fillRect(x0 + w * 0.2, wy0, w * 0.6, Math.max(1, h * 0.045)); }
  if (amb && !wreck) {
    // white van body, red side stripe, rear-door seam, roof light bar (red / blue alternation)
    ctx.fillStyle = 'rgba(186,42,32,0.92)'; ctx.fillRect(x0 + 1, gy - h * 0.5, w - 2, Math.max(1.2, h * 0.085));
    ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.fillRect(sx - Math.max(0.6, w * 0.012), top + 1, Math.max(1, w * 0.024), h * 0.58);
    const ph = Math.floor(t * 7) % 2, bh = Math.max(1.6, h * 0.075), by = top - bh - 1;
    ctx.fillStyle = 'rgba(6,8,10,0.92)'; ctx.fillRect(sx - w * 0.24, by, w * 0.48, bh);
    ctx.fillStyle = ph ? 'rgba(86,148,255,0.96)' : 'rgba(255,64,50,0.96)'; ctx.fillRect(sx - w * 0.24, by, w * 0.2, bh);
    ctx.fillStyle = ph ? 'rgba(255,64,50,0.96)' : 'rgba(86,148,255,0.96)'; ctx.fillRect(sx + w * 0.04, by, w * 0.2, bh);
    fillPoly(ctx, [[sx - w * 0.3, gy - 1], [sx + w * 0.3, gy - 1], [sx + w * 0.42, gy + 3], [sx - w * 0.42, gy + 3]], ph ? 'rgba(86,148,255,0.12)' : 'rgba(255,64,50,0.12)');
  }
  // bumper + panel outline
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x0, gy - h * 0.32, w, Math.max(1, h * 0.065));
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1;
  ctx.strokeRect(x0 + 0.5, gy - h * (amb ? 0.62 : 0.7), Math.max(1, w - 1), Math.max(1, h * (amb ? 0.42 : 0.44)));
  // lights
  const lw = Math.max(1.6, w * 0.15), lh = Math.max(1.3, h * 0.085), ly = gy - h * 0.6;
  if (wreck) {
    ctx.fillStyle = 'rgba(30,20,16,0.9)';
    ctx.fillRect(x0 + w * 0.06, ly, lw, lh); ctx.fillRect(x0 + w * 0.94 - lw, ly, lw, lh);
  } else if (away) {
    const brake = jammed ? 1 : 0.72;
    ctx.fillStyle = 'rgba(255,58,42,' + brake + ')';
    ctx.fillRect(x0 + w * 0.05, ly, lw, lh); ctx.fillRect(x0 + w * 0.95 - lw, ly, lw, lh);
    ctx.fillStyle = 'rgba(255,58,42,' + (0.16 * brake).toFixed(3) + ')';
    ctx.fillRect(x0 + w * 0.1, gy + 1, w * 0.8, Math.max(1, h * 0.07));
  } else {
    ctx.fillStyle = 'rgba(255,236,186,0.95)';
    ctx.fillRect(x0 + w * 0.05, ly, lw, lh); ctx.fillRect(x0 + w * 0.95 - lw, ly, lw, lh);
    // flat headlight spill on the road surface toward the camera
    const spill = Math.max(1.5, h * 0.22);
    fillPoly(ctx, [[x0 + w * 0.1, gy + 1], [x0 + w * 0.9, gy + 1], [x0 + w * 1.05, gy + 1 + spill], [x0 - w * 0.05, gy + 1 + spill]], 'rgba(255,232,176,0.10)');
    if (!amb) { ctx.fillStyle = 'rgba(8,10,12,0.8)'; ctx.fillRect(x0 + w * 0.3, gy - h * 0.56, w * 0.4, Math.max(1, h * 0.05)); }
  }
}

function drawCanyonLive(ctx, sc, st, t, seed, W, H) {
  const P = sc.P, f = P.f;
  const state = st.state;
  const fallen = state === 'FALLEN', sealed = state === 'SEALED', outbreak = state === 'OUTBREAK', battle = state === 'BATTLE', lite = state === 'CURFEW';
  const hotZone = outbreak || battle;
  // lit window / sign strips on the facades (dark in the dead zone)
  const power = (st.blackout || sealed) ? 0.1 : fallen ? 0 : hotZone ? 0.2 : st.rollDark ? 0.52 : 1;
  const darkSector = fallen ? -1 : (st.blackout || st.rollDark || sealed) ? (Math.floor(t / 2.8) + (seed % 4)) % 4 : -1;
  if (!fallen) {
    for (const b of sc.lit) {
      if (b.sec === darkSector) continue;
      let a = (b.tone === 'cool' ? 0.42 : b.tone === 'sign' ? 0.55 : 0.5) * power;
      if ((b.ph + Math.floor(t * 2.4)) % 41 === 0) a *= 0.4;
      if (a < 0.05) continue;
      fillPoly(ctx, b.pts, b.tone === 'cool' ? 'rgba(168,204,214,' + a.toFixed(3) + ')' : b.tone === 'sign' ? 'rgba(224,110,70,' + a.toFixed(3) + ')' : 'rgba(230,190,114,' + a.toFixed(3) + ')');
    }
  }
  // street lamps: flat beam polygon down to the pavement + lit head (single key light from above)
  if (!fallen && !st.blackout && !hotZone) {
    for (let i = 0; i < sc.lamps.length; i++) {
      const lp = sc.lamps[i];
      const flick = ((state === 'RIOT' || lite || sealed || st.rollDark) && Math.sin(t * 8 + i * 2.3) > 0.74) ? 0.2 : 0.9;
      const a = flick * (sealed ? 0.72 : power), gb = P.pt(lp.gx, 0.02, lp.gz);
      fillPoly(ctx, [[lp.hx - 2, lp.hy], [lp.hx + 2, lp.hy], [gb[0] + 14, gb[1] + 4], [gb[0] - 14, gb[1] + 4]], 'rgba(232,214,168,' + (0.08 * a).toFixed(3) + ')');
      ctx.fillStyle = 'rgba(255,222,150,' + (0.9 * a).toFixed(2) + ')';
      ctx.fillRect(lp.hx - 2, lp.hy - 1, 4, 2);
    }
  }
  // traffic signal head (dead in the fallen zone, red blink during outbreak / lockdown)
  if (!fallen) {
    const phase = Math.floor(t * 0.5) % 2, sig = sc.signalPos, pole = sc.signalPole;
    let col;
    if (state === 'NORMAL') col = phase ? 'rgba(96,220,140,0.95)' : 'rgba(255,80,60,0.95)';
    else if (hotZone || sealed) col = 'rgba(255,70,52,0.62)';
    else col = 'rgba(255,180,60,0.95)';
    const blink = state === 'NORMAL' ? 1 : (Math.sin(t * 5 + seed) > -0.2 ? 1 : 0.2);
    ctx.fillStyle = col; ctx.fillRect(sig.x - 2, sig.y + (state === 'NORMAL' && phase ? 7 : 0), 4, 4);
    ctx.fillStyle = 'rgba(255,180,60,' + (0.9 * blink).toFixed(2) + ')'; ctx.fillRect(pole.x - 1.5, pole.y + 2, 3, 4);
  }
  // vehicles: every car sits flush on the road plane at its world Z and lane X
  const lanes = [
    { x: 1.45, away: true, speed: 5.6 }, { x: 3.95, away: true, speed: 4.4 },
    { x: -1.45, away: false, speed: 6.4 }, { x: -3.95, away: false, speed: 5.0 }
  ];
  const carCols = ['#2c353a', '#3b3f42', '#3a2e2a', '#28323a', '#35383b', '#40352c', '#2a3438'];
  const cars = [];
  if (state === 'NORMAL' || state === 'CURFEW' || state === 'RIOT') {
    const stalled = state === 'RIOT' || lite;
    for (let li = 0; li < lanes.length; li++) {
      const L = lanes[li];
      for (let i = 0; i < 2; i++) {
        let z;
        if (stalled) {
          z = L.away ? 8.8 + i * 6.6 + (li ? 1.6 : 0) : 10.2 + i * 6.9 + (li === 3 ? 1.4 : 0);
        } else if (st.blackout) {
          z = (L.away ? 12.4 + i * 8.2 + (li ? 2.2 : 0) : 13.4 + i * 9.0 + (li === 3 ? 2 : 0)) + Math.sin(t * 0.4 + i + li) * 0.6;
        } else {
          const cyc = mod((L.away ? t * L.speed : -t * L.speed) + (seed % 29) + i * 27 + li * 13, 56);
          z = L.away ? 6.4 + cyc : 62.4 - cyc;
        }
        if (z < 5.6 || z > 66) continue;
        cars.push({ z, x: L.x, away: L.away, col: carCols[(seed + li * 3 + i * 2) % carCols.length], kind: 'car', wreck: false });
      }
    }
  } else if (outbreak) {
    // held ambulance at the perimeter, a second one pulling away, one stalled car in the near lane
    cars.push({ z: 13.1, x: -1.45, away: false, col: '#c8ccc4', kind: 'ambulance', wreck: false });
    cars.push({ z: 19 + Math.abs(Math.sin(t * 0.22)) * 16, x: 3.95, away: true, col: '#c8ccc4', kind: 'ambulance', wreck: false });
    cars.push({ z: 18.2, x: 1.45, away: true, col: '#343a3c', kind: 'car', wreck: false });
  } else if (battle) {
    // ENGAGEMENT: one abandoned car far up the road; the near lanes belong to the tank and the horde.
    cars.push({ z: 27.5, x: 3.95, away: true, col: '#2a2119', kind: 'car', wreck: true });
  } else if (fallen) {
    // rusted, abandoned cars left where they stopped
    cars.push({ z: 11.6, x: 1.45, away: true, col: '#2c211a', kind: 'car', wreck: true });
    cars.push({ z: 17.4, x: -3.95, away: false, col: '#26201b', kind: 'car', wreck: true });
    cars.push({ z: 24.5, x: 3.95, away: true, col: '#2a2019', kind: 'car', wreck: true });
  }
  cars.sort((a, b) => b.z - a.z);
  for (const car of cars) {
    const gp = P.pt(car.x, 0, car.z);
    drawCarCanyon(ctx, P, gp[0], gp[1], car.z, car.col, car.away, true, car.wreck, car.kind, t);
  }
  // sidewalk walkers: feet on the raised sidewalk (Y = 0.16). SEALED and FALLEN have none.
  if (state === 'NORMAL' || state === 'CURFEW' || state === 'RIOT') {
    const count = state === 'NORMAL' ? 6 : 2;
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1;
      const X = side * (6.15 + (i % 3) * 0.64);
      const z = state === 'NORMAL'
        ? 6.6 + mod((seed + i * 17) + t * (side > 0 ? 0.8 : -0.9), 40)
        : 7.8 + i * 3.1 + ((seed + i * 13) % 5) * 0.55;
      const ft = P.pt(X, 0.16, z);
      drawPed(ctx, ft[0], ft[1], f * 1.72 / z, state === 'NORMAL' ? 'walk' : 'stand', t, i, state === 'NORMAL' ? '#0a0f12' : '#0a0d10');
    }
  }
  if (state === 'RIOT') {
    // concrete barricade row on the road at Z = 14.6
    const barZ = 14.6;
    for (const bx of [-3.6, -1.25, 2.8]) {
      drawBox3D(ctx, P, bx, barZ, 1.9, 0.6, 0.86, '#3b4449', '#2a3237', '#21282c');
      fillPoly(ctx, [P.pt(bx - 0.75, 0.56, barZ - 0.31), P.pt(bx + 0.75, 0.56, barZ - 0.31), P.pt(bx + 0.75, 0.72, barZ - 0.31), P.pt(bx - 0.75, 0.72, barZ - 0.31)], 'rgba(214,158,58,0.6)');
    }
    // crowd massed on the crosswalk in front of the barrier (feet on the road plane)
    for (let i = 0; i < 11; i++) {
      const X = -4.5 + i * 0.9 + Math.sin(t * 1.4 + i * 1.3) * 0.16;
      const z = 8.55 + ((i * 47) % 100) / 100 * 2.6;
      const ft = P.pt(X, 0, z), hpx = f * 1.72 / z;
      drawPed(ctx, ft[0], ft[1], hpx, 'riot', t, i, '#0a0e11');
      if (i % 4 === 1) {
        const px = ft[0] + hpx * 0.12, py = ft[1] - hpx * 1.46;
        ctx.fillStyle = 'rgba(8,11,13,0.95)'; ctx.fillRect(px, py, Math.max(1, hpx * 0.04), hpx * 0.56);
        fillPoly(ctx, [[px, py], [px + hpx * 0.36, py - hpx * 0.06 + Math.sin(t * 5 + i) * 1.5], [px + hpx * 0.36, py + hpx * 0.2], [px, py + hpx * 0.22]], 'rgba(112,32,26,0.9)');
      }
    }
    // police shield line holding the street behind the barriers (Z = 17.4)
    for (let i = 0; i < 5; i++) {
      const z = 17.4, ft = P.pt(-2.5 + i * 1.22, 0, z), hpx = f * 1.72 / z;
      drawPed(ctx, ft[0], ft[1], hpx, 'line', t, i, '#0b1013');
      const sw = Math.max(2, hpx * 0.22), sh = hpx * 0.5, sx = ft[0] + (i % 2 ? 1 : -1) * hpx * 0.1;
      ctx.fillStyle = 'rgba(58,72,80,0.95)'; ctx.fillRect(sx - sw / 2, ft[1] - sh, sw, sh);
      ctx.fillStyle = 'rgba(150,172,182,0.5)'; ctx.fillRect(sx - sw / 2, ft[1] - sh, sw, 1);
    }
    // police strobes (flat lamp + flat wash on the asphalt)
    {
      const ph = Math.floor(t * 6) % 2, gp = P.pt(2.5, 0, 19.4);
      fillPoly(ctx, [[gp[0] - 12, gp[1] - 2], [gp[0] + 12, gp[1] - 2], [gp[0] + 17, gp[1] + 7], [gp[0] - 17, gp[1] + 7]], ph ? 'rgba(70,140,255,0.13)' : 'rgba(255,68,56,0.13)');
      ctx.fillStyle = ph ? 'rgba(70,140,255,0.95)' : 'rgba(255,68,56,0.95)'; ctx.fillRect(gp[0] - 1.5, gp[1] - 13, 4, 3);
    }
    // burning barrel on the right sidewalk, flame + smoke anchored to the mouth
    const bx2 = 6.2, bz = 12.5;
    drawBox3D(ctx, P, bx2, bz, 0.62, 0.62, 0.92, '#231f1b', '#161311', '#100e0c', 0.16);
    const top = P.pt(bx2, 1.08, bz);
    drawFlame(ctx, top[0], top[1], t, 1.0, 3);
    drawSmoke(ctx, top[0], top[1] - 8, t, 0.8, 3, H * 0.36);
  } else if (outbreak) {
    // burning wrecked car in the near lane (flame + smoke anchored to the roof)
    const wz = 9.4, wx = 1.45, gp = P.pt(wx, 0, wz);
    drawCarCanyon(ctx, P, gp[0], gp[1], wz, '#1b1614', true, true, true, 'car', t);
    const roof = P.pt(wx, 1.25, wz);
    drawFlame(ctx, roof[0], roof[1], t, 1.2, 1);
    drawSmoke(ctx, roof[0], roof[1] - 8, t, 1.2, 1, H * 0.62);
    // quarantine perimeter: jersey barriers + tape + flickering beacons at Z = 15.6
    const barZ = 15.6;
    for (const bx of [-4.6, -2.45, 2.5, 4.65]) {
      drawBox3D(ctx, P, bx, barZ, 1.9, 0.6, 0.86, '#3b4449', '#2a3237', '#21282c');
      fillPoly(ctx, [P.pt(bx - 0.75, 0.56, barZ - 0.31), P.pt(bx + 0.75, 0.56, barZ - 0.31), P.pt(bx + 0.75, 0.72, barZ - 0.31), P.pt(bx - 0.75, 0.72, barZ - 0.31)], 'rgba(214,158,58,0.62)');
    }
    const bl = Math.sin(t * 6.3) > 0 ? 1 : 0.2;
    for (const bx of [-4.6, 4.65]) {
      const bp = P.pt(bx, 1.16, barZ);
      ctx.fillStyle = 'rgba(255,178,64,' + (0.92 * bl).toFixed(2) + ')'; ctx.fillRect(bp[0] - 1.5, bp[1] - 3, 3, 3);
    }
    // portable floodlight on the right curb aimed at the wreck (single named key light)
    const fb = P.pt(5.6, 0.16, 12.4), fht = P.pt(5.5, 2.5, 12.4), ftg = P.pt(1.2, 0.02, 9.8);
    strokeSeg(ctx, fb, fht, Math.max(1.6, f * 0.07 / 12.4), '#0c1114');
    ctx.fillStyle = '#0c1114'; ctx.fillRect(fht[0] - 3, fht[1] - 2, 6, 4);
    fillPoly(ctx, [[fht[0] - 3, fht[1]], [fht[0] + 1, fht[1]], [ftg[0] + 16, ftg[1] + 2], [ftg[0] - 8, ftg[1] + 2]], 'rgba(236,230,196,0.10)');
    ctx.fillStyle = 'rgba(250,242,206,0.92)'; ctx.fillRect(fht[0] - 3.5, fht[1] - 1.5, 4, 3);
    // burning barrel on the left sidewalk
    const bx2 = -6.2, bz = 13;
    drawBox3D(ctx, P, bx2, bz, 0.62, 0.62, 0.92, '#231f1b', '#161311', '#100e0c', 0.16);
    const top = P.pt(bx2, 1.08, bz);
    drawFlame(ctx, top[0], top[1], t, 0.9, 4);
    drawSmoke(ctx, top[0], top[1] - 8, t, 0.9, 4, H * 0.34);
    // erratic fleeing group crossing the road (running poses, feet grounded)
    const flee = [[-4.9, 8.9, 0.9], [-3.9, 9.9, 1.2], [-2.7, 8.4, 0.7], [3.6, 9.1, -0.9], [4.5, 10.6, -1.15]];
    for (let i = 0; i < flee.length; i++) {
      const X = flee[i][0] + Math.sin(t * Math.abs(flee[i][2]) + i * 1.3) * 0.45;
      const z = flee[i][1];
      const ft = P.pt(X, 0, z);
      drawPed(ctx, ft[0], ft[1], f * 1.72 / z, 'flee', t, i + 2, '#0b0d10');
    }
    // two infected shamblers near the wreck
    for (let i = 0; i < 2; i++) {
      const X = -0.5 + i * 2.7 + Math.sin(t * 0.5 + i * 1.7) * 0.4, z = 10.4 + i * 2.6;
      const ft = P.pt(X, 0, z);
      drawPed(ctx, ft[0], ft[1], f * 1.72 / z, 'shamble', t, i, '#0a0808');
    }
    // tracer flashes: police line behind the barrier firing toward the wreck
    const ta = P.pt(4.5, 1.55, 19.2), tb = P.pt(1.2, 0.95, 10.2);
    drawTracer(ctx, ta[0], ta[1], tb[0], tb[1], t, 1, true);
    drawTracer(ctx, ta[0] - 16, ta[1] + 2, tb[0] - 9, tb[1] + 2, t, 3, true);
    // police strobes near the barrier
    const gs = P.pt(-3.4, 0.02, 19.2), ph = Math.floor(t * 6) % 2;
    fillPoly(ctx, [[gs[0] - 12, gs[1] - 2], [gs[0] + 12, gs[1] - 2], [gs[0] + 17, gs[1] + 7], [gs[0] - 17, gs[1] + 7]], ph ? 'rgba(70,140,255,0.13)' : 'rgba(255,68,56,0.13)');
    ctx.fillStyle = ph ? 'rgba(70,140,255,0.95)' : 'rgba(255,68,56,0.95)'; ctx.fillRect(gs[0] - 1.5, gs[1] - 13, 4, 3);
  } else if (battle) {
    // ENGAGEMENT: a main battle tank and flanking infantry hold the avenue against an advancing horde.
    // Infected shambling toward the guns (grounded, scaled by depth, with flat dark hit puffs).
    for (let i = 0; i < 13; i++) {
      const X = -4.3 + ((i * 41) % 87) / 10 + Math.sin(t * 0.8 + i * 1.7) * 0.35;
      const z = 8.5 + mod(t * 0.13 + i * 0.577, 1) * 3.1;
      const ft = P.pt(X, 0, z), hpx = f * 1.72 / z;
      drawPed(ctx, ft[0], ft[1], hpx, 'shamble', t, i + 3, '#0a0808');
      if (i % 4 === 0) {
        const hp = mod(t * 1.3 + i * 0.23, 1);
        if (hp < 0.3) { ctx.fillStyle = 'rgba(86,22,18,' + (0.5 * (1 - hp / 0.3)).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(ft[0] + hpx * 0.12, ft[1] - hpx * 0.55, Math.max(2, hpx * (0.1 + hp * 0.16)), 0, TAU); ctx.fill(); }
      }
    }
    // main battle tank in the center lane, gun toward the horde
    const tip = drawTankCanyon(ctx, P, 0.2, 15.4, t, 1);
    // flanking infantry firing line (braced poses + rifles + muzzle flashes)
    const line = [[-4.25, 13.1], [-3.15, 13.6], [3.25, 13.6], [4.35, 13.1]];
    for (let i = 0; i < line.length; i++) {
      const ft = P.pt(line[i][0], 0, line[i][1]), hpx = f * 1.72 / line[i][1];
      drawSoldier(ctx, ft[0], ft[1], hpx, t, i + 1, line[i][0] < 0 ? 1 : -1);
    }
    // gun and rifle tracers into the horde
    const targets = [[-2.4, 9.6], [1.7, 9.9], [-0.7, 8.9], [3.0, 10.4], [-3.6, 10.2]];
    for (let i = 0; i < targets.length; i++) {
      const tg = P.pt(targets[i][0], 0.95, targets[i][1]);
      drawTracer(ctx, tip.x, tip.y, tg[0], tg[1], t, i + 1, true);
    }
    // burning wrecks + smoke along the kerbs, red emergency wash on the wet road
    const f1 = P.pt(4.6, 0.9, 22.5), f2 = P.pt(-4.6, 0.55, 24.0);
    drawBox3D(ctx, P, 4.75, 22.5, 1.7, 4.2, 0.8, '#241c16', '#1a1410', '#13100d', 0.02);
    drawFlame(ctx, f1[0], f1[1], t, 0.85, 3); drawSmoke(ctx, f1[0], f1[1] - 8, t, 0.9, 3, H * 0.42);
    drawFlame(ctx, f2[0], f2[1], t, 0.65, 5);
    const phB = Math.floor(t * 6) % 2, gpB = P.pt(2.2, 0.02, 20.5);
    fillPoly(ctx, [[gpB[0] - 16, gpB[1] - 3], [gpB[0] + 16, gpB[1] - 3], [gpB[0] + 21, gpB[1] + 8], [gpB[0] - 21, gpB[1] + 8]], phB ? 'rgba(255,84,60,0.12)' : 'rgba(255,176,72,0.10)');
  } else if (sealed) {
    // CLOSED checkpoint: jersey barriers + lowered boom gate + beacons. No people, no cars.
    const barZ = 13.8;
    for (const bx of [-4.4, -2.3, -0.2, 1.9, 4.0]) {
      drawBox3D(ctx, P, bx, barZ, 1.9, 0.6, 0.86, '#3b4449', '#2a3237', '#21282c');
      fillPoly(ctx, [P.pt(bx - 0.75, 0.56, barZ - 0.31), P.pt(bx + 0.75, 0.56, barZ - 0.31), P.pt(bx + 0.75, 0.72, barZ - 0.31), P.pt(bx - 0.75, 0.72, barZ - 0.31)], 'rgba(214,158,58,0.62)');
    }
    const gpB = P.pt(5.05, 0.16, 13.8), gpT = P.pt(5.05, 1.35, 13.8), gpE = P.pt(-5.0, 1.3, 13.8);
    ctx.fillStyle = '#0c1114'; ctx.fillRect(gpT[0] - 2, gpT[1], 4, gpB[1] - gpT[1]);
    ctx.strokeStyle = '#cfccbe'; ctx.lineWidth = Math.max(1.8, f * 0.075 / 13.8);
    ctx.beginPath(); ctx.moveTo(gpT[0], gpT[1]); ctx.lineTo(gpE[0], gpE[1]); ctx.stroke();
    ctx.strokeStyle = '#b33a2e'; ctx.lineWidth = Math.max(1.2, f * 0.04 / 13.8);
    for (const k of [0.18, 0.62]) {
      const mx0 = gpT[0] + (gpE[0] - gpT[0]) * k, mx1 = gpT[0] + (gpE[0] - gpT[0]) * (k + 0.1);
      ctx.beginPath(); ctx.moveTo(mx0, gpT[1]); ctx.lineTo(mx1, gpE[1]); ctx.stroke();
    }
    const bl = Math.sin(t * 4.8) > 0 ? 1 : 0.2;
    for (const bx of [-4.4, 0.8, 4.0]) {
      const bp = P.pt(bx, 1.16, barZ);
      ctx.fillStyle = 'rgba(255,92,64,' + (0.92 * bl).toFixed(2) + ')'; ctx.fillRect(bp[0] - 1.6, bp[1] - 3, 3.2, 3);
    }
    // sweeping drone searchlight cone crossing the empty road
    const k = 0.5 + 0.5 * Math.sin(t * 0.62 + (seed % 6));
    const dz = 20 + k * 9, dx = -2.4 + k * 4.8;
    const dsrc = P.pt(6.4, 7.4, 22), dtg = P.pt(dx, 0.03, dz);
    fillPoly(ctx, [[dsrc[0] - 1, dsrc[1]], [dsrc[0] + 1, dsrc[1]], [dtg[0] + 24, dtg[1] + 6], [dtg[0] - 24, dtg[1] + 6]], 'rgba(224,230,212,0.085)');
    ctx.fillStyle = 'rgba(232,236,216,0.12)'; ctx.beginPath(); ctx.ellipse(dtg[0], dtg[1] + 3, 24, 8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(244,248,228,0.9)'; ctx.fillRect(dsrc[0] - 1.5, dsrc[1] - 1.5, 3, 3);
  } else if (fallen) {
    // ghost zone: rusted wreck only, weeds, ash banks, one dying ember, no people
    const wz = 9.4, wx = 1.45, gp = P.pt(wx, 0, wz);
    drawCarCanyon(ctx, P, gp[0], gp[1], wz, '#261d17', true, true, true, 'car', t);
    const em = P.pt(wx, 1.18, wz);
    const ph = Math.sin(t * 1.4 + seed);
    if (ph > 0.3) { ctx.fillStyle = 'rgba(255,116,44,' + (0.22 + 0.4 * (ph - 0.3)).toFixed(2) + ')'; ctx.fillRect(em[0] - 2.4, em[1] - 2, 4.8, 1.8); }
    drawWeeds(ctx, sc, t);
    ctx.fillStyle = 'rgba(54,50,44,0.2)'; ctx.fillRect(0, P.vpy + (H - P.vpy) * 0.42, W, H);
  }
  // flat state wash
  if (fallen) { ctx.fillStyle = 'rgba(16,18,18,0.3)'; ctx.fillRect(0, 0, W, H); }
  else if (st.blackout) { ctx.fillStyle = 'rgba(2,4,7,0.36)'; ctx.fillRect(0, 0, W, H); }
  else if (hotZone) { ctx.fillStyle = 'rgba(40,8,6,0.2)'; ctx.fillRect(0, 0, W, H); }
  else if (state === 'RIOT') { ctx.fillStyle = 'rgba(60,30,8,0.08)'; ctx.fillRect(0, 0, W, H); }
  else if (sealed) { ctx.fillStyle = 'rgba(10,14,16,0.2)'; ctx.fillRect(0, 0, W, H); }
}

/* ── CAM-03 PLAZA / CHECKPOINT: live layer ────────────────────────── */

// Elevated 3/4 view vehicle. Tyres sit on the ground footprint; body and cabin are stacked boxes.
function drawVehicleTop(ctx, P, X, Z, len, wid, col, o, t) {
  const z0 = Z - len / 2, z1 = Z + len / 2, x0 = X - wid / 2, x1 = X + wid / 2;
  // tyres at the ground corners (drawn first, under the body)
  for (const wx of [x0 + 0.08, x1 - 0.08]) for (const wz of [z0 + 0.45, z1 - 0.45]) {
    fillPoly(ctx, [P.pt(wx - 0.14, 0, wz - 0.42), P.pt(wx + 0.14, 0, wz - 0.42), P.pt(wx + 0.14, 0, wz + 0.42), P.pt(wx - 0.14, 0, wz + 0.42)], '#050708');
  }
  // ground contact shadow directly under the footprint
  fillPoly(ctx, [P.pt(x0 - 0.15, 0.01, z0 - 0.2), P.pt(x1 + 0.15, 0.01, z0 - 0.2), P.pt(x1 + 0.15, 0.01, z1 + 0.25), P.pt(x0 - 0.15, 0.01, z1 + 0.25)], 'rgba(0,0,0,0.5)');
  if (o.tank && !o.wreck) {
    // main battle tank, elevated 3/4 view: tracks, hull, turret, gun toward the horde (muzzle flash on fire cycle)
    drawBox3D(ctx, P, X, Z, wid * 1.04, len, 0.44, '#10140f', '#0b0e0a', '#080a08');
    drawBox3D(ctx, P, X, Z, wid * 0.86, len * 0.94, 0.4, '#3b4637', '#2e372b', '#222920', 0.4);
    fillPoly(ctx, [P.pt(X - wid * 0.43, 0.8, Z - len * 0.47), P.pt(X + wid * 0.43, 0.8, Z - len * 0.47), P.pt(X + wid * 0.33, 1.02, Z - len * 0.3), P.pt(X - wid * 0.33, 1.02, Z - len * 0.3)], '#465241');
    drawBox3D(ctx, P, X, Z + len * 0.06, wid * 0.5, len * 0.44, 0.34, '#434f40', '#364134', '#283126', 0.8);
    const b0 = P.pt(X, 1.06, Z - len * 0.12), b1 = P.pt(X, 1.1, Z - len * 0.86);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0d110c'; ctx.lineWidth = Math.max(2, 0.16 * P.f / Z);
    ctx.beginPath(); ctx.moveTo(b0[0], b0[1]); ctx.lineTo(b1[0], b1[1]); ctx.stroke();
    const ph = mod(t * 1.6 + X * 0.21, 1);
    if (ph < 0.15) {
      const r = Math.max(4, 0.42 * P.f / Z) * (1 - ph * 1.2);
      fillPoly(ctx, [[b1[0] - r, b1[1]], [b1[0] - r * 0.3, b1[1] - r * 0.7], [b1[0], b1[1] - r * 0.25], [b1[0] + r * 0.35, b1[1] - r * 0.75], [b1[0] + r, b1[1]], [b1[0] + r * 0.3, b1[1] + r * 0.5], [b1[0] - r * 0.3, b1[1] + r * 0.5]], 'rgba(255,214,120,0.92)');
      fillPoly(ctx, [[b1[0] - r * 0.4, b1[1]], [b1[0], b1[1] - r * 0.3], [b1[0] + r * 0.4, b1[1]], [b1[0], b1[1] + r * 0.3]], 'rgba(255,246,214,0.95)');
    }
    return;
  }
  if (o.ambulance && !o.wreck) {
    // van-bodied ambulance: tall box + short nose, red side stripe, roof light bar (red / blue alternate)
    drawBox3D(ctx, P, X, Z + 0.2, wid, len * 0.9, 1.02, '#c9cdc6', '#aeb3ac', '#8e948e');
    drawBox3D(ctx, P, X, Z - len * 0.36, wid * 0.92, len * 0.28, 0.62, '#d3d7d0', '#b9beb7', '#979d97');
    const zs0 = Z + 0.2 - len * 0.45;
    fillPoly(ctx, [P.pt(X - wid * 0.5, 0.5, zs0 - 0.01), P.pt(X + wid * 0.5, 0.5, zs0 - 0.01), P.pt(X + wid * 0.5, 0.66, zs0 - 0.01), P.pt(X - wid * 0.5, 0.66, zs0 - 0.01)], 'rgba(186,42,32,0.92)');
    fillPoly(ctx, [P.pt(X - wid * 0.34, 0.6, Z - len * 0.5 - 0.012), P.pt(X + wid * 0.34, 0.6, Z - len * 0.5 - 0.012), P.pt(X + wid * 0.34, 0.42, Z - len * 0.5 - 0.012), P.pt(X - wid * 0.34, 0.42, Z - len * 0.5 - 0.012)], 'rgba(10,14,18,0.88)');
    const ph = Math.floor(t * 7) % 2, lp = P.pt(X, 1.1, Z + 0.1);
    ctx.fillStyle = 'rgba(6,8,10,0.92)'; ctx.fillRect(lp[0] - 5, lp[1] - 2, 10, 3.4);
    ctx.fillStyle = ph ? 'rgba(86,148,255,0.96)' : 'rgba(255,64,50,0.96)'; ctx.fillRect(lp[0] - 4, lp[1] - 2.4, 4, 3);
    ctx.fillStyle = ph ? 'rgba(255,64,50,0.96)' : 'rgba(86,148,255,0.96)'; ctx.fillRect(lp[0] + 0.2, lp[1] - 2.4, 4, 3);
    const gp = P.pt(X, 0.03, Z - 0.6);
    fillPoly(ctx, [[gp[0] - 16, gp[1] - 5], [gp[0] + 16, gp[1] - 5], [gp[0] + 21, gp[1] + 7], [gp[0] - 21, gp[1] + 7]], ph ? 'rgba(86,148,255,0.12)' : 'rgba(255,64,50,0.12)');
    return;
  }
  const bodyH = o.wreck ? 0.5 : (o.truck ? 0.95 : 0.62);
  const cabH = o.wreck ? 0.34 : (o.truck ? 0.82 : 0.72);
  const topC = o.wreck ? col : col, frontC = shade(col, o.wreck ? 0.72 : 0.8), sideC = shade(col, o.wreck ? 0.56 : 0.62);
  drawBox3D(ctx, P, X, Z, wid, len, bodyH, topC, frontC, sideC);
  // cabin shifted toward the rear so a hood shows at the front
  const cLen = o.truck ? len * 0.34 : len * 0.5, cZ = Z + (len - cLen) * 0.34;
  drawBox3D(ctx, P, X, cZ, wid * 0.86, cLen, cabH, shade(topC, 1.12), frontC, sideC, bodyH);
  // windscreen on the cabin front face
  const zf = cZ - cLen / 2 - 0.005, xa = X - wid * 0.34, xb = X + wid * 0.34;
  const ya = bodyH + cabH * 0.92, yb = bodyH + cabH * 0.48;
  fillPoly(ctx, [P.pt(xa, ya, zf), P.pt(xb, ya, zf), P.pt(xb, yb, zf), P.pt(xa, yb, zf)], o.wreck ? '#070809' : 'rgba(10,14,18,0.88)');
  if (!o.wreck) fillPoly(ctx, [P.pt(xa, ya, zf), P.pt(xb, ya, zf), P.pt(xb, bodyH + cabH * 0.84, zf), P.pt(xa, bodyH + cabH * 0.84, zf)], 'rgba(150,175,185,0.16)');
  // headlights on the front face + flat light pool on the ground ahead
  if (!o.wreck) {
    for (const hx of [X - wid * 0.34, X + wid * 0.34]) {
      const hp = P.pt(hx, bodyH * 0.62, z0 - 0.005), r = Math.max(1.3, 0.13 * P.f / Z);
      ctx.fillStyle = o.head === false ? 'rgba(70,64,50,0.9)' : 'rgba(255,236,186,0.95)';
      ctx.fillRect(hp[0] - r, hp[1] - r * 0.5, r * 2, r);
    }
    if (o.head !== false) {
      fillPoly(ctx, [P.pt(X - wid * 0.4, 0.02, z0 - 0.1), P.pt(X + wid * 0.4, 0.02, z0 - 0.1), P.pt(X + wid * 0.55, 0.02, z0 - 2.2), P.pt(X - wid * 0.55, 0.02, z0 - 2.2)], 'rgba(255,234,180,0.09)');
    }
  }
  // brake lights on the near (rear) edge of the body top
  if (o.brake) {
    for (const tx of [X - wid * 0.34, X + wid * 0.34]) {
      const tp = P.pt(tx, bodyH + 0.02, z1 - 0.02), r = Math.max(1.4, 0.14 * P.f / Z);
      ctx.fillStyle = o.wreck ? 'rgba(40,20,16,0.9)' : 'rgba(255,58,42,0.95)';
      ctx.fillRect(tp[0] - r, tp[1] - r * 0.5, r * 2, r);
    }
  }
  // amber beacon on the roof
  if (o.beacon) {
    const bl = Math.sin(t * 5) > 0 ? 1 : 0.2, bp = P.pt(X, bodyH + cabH + 0.12, cZ);
    ctx.fillStyle = 'rgba(255,176,58,' + (0.9 * bl).toFixed(2) + ')'; ctx.fillRect(bp[0] - 2, bp[1] - 2, 4, 3);
    const gp = P.pt(X, 0.03, cZ - 0.4);
    fillPoly(ctx, [[gp[0] - 14, gp[1] - 4], [gp[0] + 14, gp[1] - 4], [gp[0] + 19, gp[1] + 6], [gp[0] - 19, gp[1] + 6]], 'rgba(255,176,58,' + (0.12 * bl).toFixed(3) + ')');
  }
}

function drawPlazaLive(ctx, sc, st, t, seed, W, H) {
  const P = sc.P, f = P.f;
  const state = st.state;
  const fallen = state === 'FALLEN', sealed = state === 'SEALED', outbreak = state === 'OUTBREAK', battle = state === 'BATTLE';
  const hotZone = outbreak || battle;
  const power = fallen ? 0 : st.blackout ? 0.06 : hotZone ? 0.24 : sealed ? 0.6 : 1;
  // booth window + canopy strip light + light pool under the canopy
  if (power > 0.2) {
    ctx.fillStyle = 'rgba(228,214,160,' + (0.85 * power).toFixed(2) + ')';
    fillPoly(ctx, sc.boothWin, ctx.fillStyle);
    const flick = (state === 'RIOT' || sealed) ? (Math.sin(t * 11) > 0.7 ? 0.3 : 0.9) : 0.85;
    fillPoly(ctx, sc.canopyLight, 'rgba(236,236,206,' + (flick * power).toFixed(2) + ')');
    fillPoly(ctx, [P.pt(-0.1, 0.02, 15.4), P.pt(3.4, 0.02, 15.4), P.pt(3.9, 0.02, 21), P.pt(-0.4, 0.02, 21)], 'rgba(235,235,205,' + (0.07 * flick * power).toFixed(3) + ')');
  }
  // floodlight masts: flat ground pools + bright heads (no radial gradients) — dead in FALLEN
  if (!fallen) {
    for (let i = 0; i < sc.masts.length; i++) {
      const m = sc.masts[i];
      const on = !st.blackout && (hotZone ? Math.sin(t * 9 + i * 2) > -0.3 : true);
      if (!on) continue;
      const fl = (sealed ? 0.58 : 0.85) + 0.15 * Math.sin(t * 2.2 + i * 1.7);
      fillPoly(ctx, [P.pt(m.x - 1.1, 0.02, m.z - 3), P.pt(m.x + 1.1, 0.02, m.z - 3), P.pt(m.tx + 3.6, 0.02, m.z + 12), P.pt(m.tx - 3.6, 0.02, m.z + 12)], 'rgba(236,228,188,' + (0.10 * fl).toFixed(3) + ')');
      fillPoly(ctx, [P.pt(m.x - 0.5, 0.025, m.z - 1.5), P.pt(m.x + 0.5, 0.025, m.z - 1.5), P.pt(m.tx + 1.9, 0.025, m.z + 8), P.pt(m.tx - 1.9, 0.025, m.z + 8)], 'rgba(240,234,200,' + (0.07 * fl).toFixed(3) + ')');
      const hd = P.pt(m.x + (m.tx - m.x) * 0.14, 6.98, m.z);
      ctx.fillStyle = 'rgba(248,240,204,' + (0.92 * fl).toFixed(2) + ')';
      ctx.fillRect(hd[0] - 3, hd[1] - 1.5, 6, 3);
    }
  }
  // queue route: snakes through the chicane (right lane after row B, left lane before it)
  const routeX = z => (z >= 23 ? -1.6 : z <= 20.2 ? 1.65 : -1.6 + 3.25 * (23 - z) / 2.8);
  const cars = [];
  const addCar = (z, col, opts) => cars.push(Object.assign({ z, x: routeX(z), col }, opts));
  if (state === 'NORMAL') {
    for (let i = 0; i < 3; i++) {
      const z = 11.2 + mod(35.5 - 11.2 - (t * 2.5 + i * 8.1), 24.3);
      addCar(z, ['#3b4144', '#2f383d', '#433a33'][i], { len: 4.2, wid: 1.8, head: true });
    }
  } else if (state === 'CURFEW') {
    addCar(12.6, '#3a4043', { len: 4.2, wid: 1.8, head: true });
    addCar(17.6, '#2f383d', { len: 4.2, wid: 1.8, head: false });
    addCar(24.6, '#333a3d', { len: 4.2, wid: 1.8, head: false });
  } else if (state === 'RIOT') {
    addCar(14.9, '#3a4043', { len: 4.2, wid: 1.8, head: true, brake: true });
    addCar(18.4, '#3b332e', { len: 4.2, wid: 1.8, brake: true });
    addCar(24.2, '#2f383d', { len: 4.2, wid: 1.8, brake: true });
    addCar(29.4, '#353c3f', { len: 4.2, wid: 1.8, brake: true });
  } else if (outbreak) {
    addCar(15.4, '#c8ccc4', { len: 4.9, wid: 2.0, ambulance: true });
    addCar(20.2, '#2a2119', { len: 6.2, wid: 2.3, truck: true, wreck: true });
    addCar(24.6, '#241e1b', { len: 4.2, wid: 1.8, wreck: true });
    addCar(29.8, '#3a4043', { len: 4.2, wid: 1.8, brake: true });
  } else if (battle) {
    // ENGAGEMENT: two main battle tanks hold the checkpoint lanes, wrecked truck behind them.
    addCar(18.8, '#3b4637', { len: 6.0, wid: 3.0, tank: true, x: -1.75 });
    addCar(22.4, '#364032', { len: 6.0, wid: 3.0, tank: true, x: 1.55 });
    addCar(27.2, '#2a2119', { len: 6.2, wid: 2.3, truck: true, wreck: true });
    addCar(31.0, '#241e1b', { len: 4.2, wid: 1.8, wreck: true });
  } else if (fallen) {
    addCar(13.4, '#3a2b20', { len: 4.2, wid: 1.8, wreck: true });
    addCar(23.6, '#33271f', { len: 4.2, wid: 1.8, wreck: true });
    addCar(20.2, '#30271c', { len: 6.2, wid: 2.3, truck: true, wreck: true });
  }
  cars.sort((a, b) => b.z - a.z);
  for (const c of cars) drawVehicleTop(ctx, P, c.x, c.z, c.len, c.wid, c.col, c, t);
  // boom gate arm: opens for approaching cars in NORMAL; closed in unrest / curfew / emergency / lockdown; broken upward in FALLEN
  const gate = sc.gate;
  let near = false;
  for (const c of cars) if (c.z > 15.2 && c.z < 20 && !c.wreck) near = true;
  const ang = state === 'NORMAL' ? (near ? 1.26 : 0.06) : fallen ? 1.42 : 0;
  const hinge = P.pt(gate.hingeX, gate.y, gate.Z);
  const tip = P.pt(gate.hingeX - gate.len * Math.cos(ang), gate.y + gate.len * Math.sin(ang), gate.Z);
  ctx.strokeStyle = fallen ? '#7d786c' : '#d6d2c2'; ctx.lineWidth = Math.max(2, f * 0.09 / gate.Z);
  ctx.beginPath(); ctx.moveTo(hinge[0], hinge[1]); ctx.lineTo(tip[0], tip[1]); ctx.stroke();
  ctx.strokeStyle = fallen ? '#5c2a22' : '#b33a2e'; ctx.lineWidth = Math.max(1.4, f * 0.045 / gate.Z);
  for (const k of [0.2, 0.7]) {
    ctx.beginPath();
    ctx.moveTo(hinge[0] + (tip[0] - hinge[0]) * k, hinge[1] + (tip[1] - hinge[1]) * k);
    ctx.lineTo(hinge[0] + (tip[0] - hinge[0]) * (k + 0.1), hinge[1] + (tip[1] - hinge[1]) * (k + 0.1));
    ctx.stroke();
  }
  // grounded people / props by stage
  if (state === 'NORMAL' || state === 'CURFEW') {
    for (let i = 0; i < (state === 'NORMAL' ? 3 : 2); i++) {
      const z = 11 + mod(seed + i * 6.4 + t * (state === 'NORMAL' ? 0.55 : 0), 15);
      const ft = P.pt(-6.3 - (i % 2) * 0.9, 0, z);
      drawPed(ctx, ft[0], ft[1], f * 1.72 / z, state === 'NORMAL' ? 'walk' : 'stand', t, i + 4, '#0a0f12');
    }
  } else if (state === 'RIOT') {
    // crowd massed between the crosswalk and the near barrier row
    for (let i = 0; i < 16; i++) {
      const X = -4.9 + (i % 8) * 1.36 + Math.sin(t * 1.5 + i * 1.4) * 0.18;
      const z = 10.5 + Math.floor(i / 8) * 1.9 + ((i * 29) % 100) / 100 * 1.1;
      const ft = P.pt(X, 0, z), hpx = f * 1.72 / z;
      drawPed(ctx, ft[0], ft[1], hpx, 'riot', t, i, '#0a0e11');
      if (i % 5 === 2) {
        const px = ft[0] + hpx * 0.1, py = ft[1] - hpx * 1.42;
        ctx.fillStyle = 'rgba(8,11,13,0.95)'; ctx.fillRect(px, py, Math.max(1, hpx * 0.04), hpx * 0.5);
        fillPoly(ctx, [[px, py], [px + hpx * 0.34, py - hpx * 0.05 + Math.sin(t * 5 + i) * 1.5], [px + hpx * 0.34, py + hpx * 0.18], [px, py + hpx * 0.2]], 'rgba(112,32,26,0.9)');
      }
    }
    // police shield line behind the near barrier
    for (let i = 0; i < 4; i++) {
      const z = 17.4, ft = P.pt(-1.4 + i * 1.4, 0, z), hpx = f * 1.72 / z;
      drawPed(ctx, ft[0], ft[1], hpx, 'line', t, i, '#0b1013');
      const sw = Math.max(2, hpx * 0.22), sh = hpx * 0.5;
      ctx.fillStyle = 'rgba(58,72,80,0.95)'; ctx.fillRect(ft[0] - sw / 2, ft[1] - sh, sw, sh);
      ctx.fillStyle = 'rgba(150,172,182,0.5)'; ctx.fillRect(ft[0] - sw / 2, ft[1] - sh, sw, 1);
    }
    // bonfire on the left plaza edge + smoke anchored to the barrel mouth
    const bz = 14.2, bx = -5.3;
    drawBox3D(ctx, P, bx, bz, 0.7, 0.7, 0.95, '#231f1b', '#161311', '#100e0c');
    const bt = P.pt(bx, 1.12, bz);
    drawFlame(ctx, bt[0], bt[1], t, 1.15, 6);
    drawSmoke(ctx, bt[0], bt[1] - 8, t, 1.0, 6, H * 0.5);
    // strobes (flat lamp + ground patch)
    const ph = Math.floor(t * 6) % 2, gp = P.pt(2.6, 0, 19);
    fillPoly(ctx, [[gp[0] - 15, gp[1] - 3], [gp[0] + 15, gp[1] - 3], [gp[0] + 20, gp[1] + 8], [gp[0] - 20, gp[1] + 8]], ph ? 'rgba(70,140,255,0.13)' : 'rgba(255,68,56,0.13)');
    ctx.fillStyle = ph ? 'rgba(70,140,255,0.95)' : 'rgba(255,68,56,0.95)'; ctx.fillRect(gp[0] - 2, gp[1] - 16, 4, 3);
  } else if (outbreak) {
    // erratic fleeing group running across the plaza (grounded running poses)
    const flee = [[1.8, 11.6, -0.85], [0.4, 12.4, -1.1], [-1.2, 11.2, -0.7], [2.9, 14.2, 0.95], [3.6, 16.6, 0.7]];
    for (let i = 0; i < flee.length; i++) {
      const X = flee[i][0] + Math.sin(t * 0.9 + i * 1.4) * 0.5, z = flee[i][1];
      const ft = P.pt(X, 0, z);
      drawPed(ctx, ft[0], ft[1], f * 1.72 / z, 'flee', t, i + 2, '#0a0c0f');
    }
    // infected wanderers (grounded, scaled by depth)
    for (let i = 0; i < 6; i++) {
      const X = -6 + ((i * 37) % 120) / 10 + Math.sin(t * 0.45 + i * 1.9) * 0.7;
      const z = 12.5 + ((i * 53) % 100) / 100 * 12;
      const ft = P.pt(X, 0, z);
      drawPed(ctx, ft[0], ft[1], f * 1.72 / z, 'shamble', t, i, '#0a0808');
    }
    // fires anchored on the wreck roofs + generator by the booth
    const f2 = P.pt(routeX(20.2), 0.88, 20.2), f1 = P.pt(routeX(24.6), 0.86, 24.6), f3 = P.pt(-5.4, 1.2, 20.6);
    drawFlame(ctx, f2[0], f2[1], t, 1.2, 2); drawSmoke(ctx, f2[0], f2[1] - 8, t, 1.25, 2, H * 0.68);
    drawFlame(ctx, f1[0], f1[1], t, 1.05, 1); drawSmoke(ctx, f1[0], f1[1] - 8, t, 1.0, 1, H * 0.55);
    drawBox3D(ctx, P, -5.4, 20.6, 0.9, 0.9, 1.1, '#262220', '#171412', '#100e0c');
    drawFlame(ctx, f3[0], f3[1], t, 0.95, 3); drawSmoke(ctx, f3[0], f3[1] - 8, t, 0.9, 3, H * 0.48);
    // perimeter beacons on the baked barrier rows + tracers from the canopy toward the burning truck
    const bl = Math.sin(t * 6.3) > 0 ? 1 : 0.2;
    for (const [bx, bz] of [[-3.5, 15.2], [5.2, 15.2], [-5.4, 22.2], [5.4, 22.2]]) {
      const bp = P.pt(bx, 1.14, bz);
      ctx.fillStyle = 'rgba(255,176,64,' + (0.9 * bl).toFixed(2) + ')'; ctx.fillRect(bp[0] - 1.5, bp[1] - 3, 3, 3);
    }
    const ta = P.pt(0.8, 2.6, 17.4), tb = P.pt(routeX(20.2), 1.5, 20.2);
    drawTracer(ctx, ta[0], ta[1], tb[0], tb[1], t, 2, true);
    drawTracer(ctx, ta[0] + 14, ta[1] - 2, tb[0] + 9, tb[1] - 2, t, 4, true);
    // red strobes on the masts
    for (const m of sc.masts) {
      const hd = P.pt(m.x + (m.tx - m.x) * 0.14, 7.06, m.z);
      ctx.fillStyle = 'rgba(255,70,52,' + (0.9 * bl).toFixed(2) + ')'; ctx.fillRect(hd[0] - 3, hd[1] - 3, 6, 3);
    }
  } else if (battle) {
    // ENGAGEMENT: armored vehicles and an infantry firing line hold the plaza while a horde crosses it.
    for (let i = 0; i < 15; i++) {
      const X = -5.2 + ((i * 43) % 105) / 10 + Math.sin(t * 0.8 + i * 1.5) * 0.4;
      const z = 10.2 + mod(t * 0.12 + i * 0.53, 1) * 4.6;
      const ft = P.pt(X, 0, z), hpx = f * 1.72 / z;
      drawPed(ctx, ft[0], ft[1], hpx, 'shamble', t, i + 2, '#0a0808');
      if (i % 5 === 1) {
        const hp = mod(t * 1.25 + i * 0.31, 1);
        if (hp < 0.3) { ctx.fillStyle = 'rgba(86,22,18,' + (0.5 * (1 - hp / 0.3)).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(ft[0] + hpx * 0.1, ft[1] - hpx * 0.5, Math.max(2, hpx * (0.09 + hp * 0.14)), 0, TAU); ctx.fill(); }
      }
    }
    // infantry firing line on the flanks (braced poses, rifles, muzzle flashes)
    const line = [[-5.3, 19.9], [-4.25, 20.5], [4.15, 20.5], [5.15, 19.9]];
    for (let i = 0; i < line.length; i++) {
      const ft = P.pt(line[i][0], 0, line[i][1]), hpx = f * 1.72 / line[i][1];
      drawSoldier(ctx, ft[0], ft[1], hpx, t, i + 4, line[i][0] < 0 ? 1 : -1);
    }
    // tank and rifle tracers into the horde
    const tgts = [[-2.6, 12.6], [1.9, 13.1], [0.2, 11.6], [3.2, 13.8], [-3.9, 13.3], [2.5, 12.1]];
    for (let i = 0; i < tgts.length; i++) {
      const tp = P.pt(tgts[i][0], 0.9, tgts[i][1]);
      const src = i % 2 === 0 ? P.pt(-1.75, 1.1, 13.7) : P.pt(1.55, 1.1, 17.3);
      drawTracer(ctx, src[0], src[1], tp[0], tp[1], t, i + 2, true);
    }
    // burning truck hulk + smoke on the far lane
    const f2 = P.pt(-1.6, 0.92, 27.2);
    drawFlame(ctx, f2[0], f2[1], t, 1.0, 2); drawSmoke(ctx, f2[0], f2[1] - 8, t, 1.05, 2, H * 0.55);
    // low jet pass across the far sky
    const jx = mod(t * 0.16 + (seed % 11) * 0.07, 1) * (W + 110) - 55;
    drawJet(ctx, jx, H * 0.075, 1, clamp(W / 340, 0.7, 1.0), t, 7);
  } else if (sealed) {
    // SEALED: no cars and no people. Closed gate, flickering beacons, sweeping drone searchlight.
    const bl = Math.sin(t * 4.6) > 0 ? 1 : 0.2;
    for (const [bx, bz] of [[-3.5, 15.2], [5.2, 15.2], [-5.4, 22.2], [5.4, 22.2], [1.2, 22.2]]) {
      const bp = P.pt(bx, 1.12, bz);
      ctx.fillStyle = 'rgba(255,92,64,' + (0.92 * bl).toFixed(2) + ')'; ctx.fillRect(bp[0] - 1.5, bp[1] - 3, 3, 3);
    }
    const bb = P.pt(-7.9, 3.5, 17.2);
    ctx.fillStyle = 'rgba(255,176,64,' + (0.25 + 0.7 * (1 - bl)).toFixed(2) + ')'; ctx.fillRect(bb[0] - 2, bb[1] - 2, 4, 3);
    // sweeping searchlight from the left mast across the empty plaza floor
    const m0 = sc.masts[0];
    const src = P.pt(m0.x + (m0.tx - m0.x) * 0.14, 6.95, m0.z);
    const k = 0.5 + 0.5 * Math.sin(t * 0.58 + (seed % 5));
    const tg = P.pt(-5.5 + k * 11, 0.03, 16 + k * 9);
    fillPoly(ctx, [[src[0] - 1.5, src[1]], [src[0] + 1.5, src[1]], [tg[0] + 28, tg[1] + 7], [tg[0] - 22, tg[1] + 7]], 'rgba(228,234,216,0.09)');
    ctx.fillStyle = 'rgba(234,238,218,0.13)'; ctx.beginPath(); ctx.ellipse(tg[0], tg[1] + 3, 25, 8, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(246,250,230,0.92)'; ctx.fillRect(src[0] - 3, src[1] - 2, 6, 3);
  } else if (fallen) {
    // FALLEN: rusted wrecks, weeds, ash, one dim ember on the truck hulk, no people, no lights
    drawWeeds(ctx, sc, t);
    const em = P.pt(routeX(20.2), 0.9, 20.2);
    const ph = Math.sin(t * 1.35 + seed);
    if (ph > 0.3) { ctx.fillStyle = 'rgba(255,116,44,' + (0.22 + 0.4 * (ph - 0.3)).toFixed(2) + ')'; ctx.fillRect(em[0] - 2.6, em[1] - 2, 5.2, 1.8); }
    ctx.fillStyle = 'rgba(54,50,44,0.22)'; ctx.fillRect(0, 0, W, H);
  }
  // flat state wash
  if (fallen) { ctx.fillStyle = 'rgba(16,18,18,0.28)'; ctx.fillRect(0, 0, W, H); }
  else if (st.blackout) { ctx.fillStyle = 'rgba(2,4,7,0.34)'; ctx.fillRect(0, 0, W, H); }
  else if (hotZone) { ctx.fillStyle = 'rgba(60,10,8,0.2)'; ctx.fillRect(0, 0, W, H); }
  else if (sealed) { ctx.fillStyle = 'rgba(10,14,16,0.18)'; ctx.fillRect(0, 0, W, H); }
}

/* ── camera chrome: ID, REC, UTC clock, state overlays, brackets ──── */

function drawChrome(ctx, W, H, t, st, angle, city) {
  const state = st.state, fallen = state === 'FALLEN';
  ctx.font = '600 8px "IBM Plex Mono", ui-monospace, monospace';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  // top-left camera ID strip
  const camId = 'CAM-0' + (angle + 1) + ' // ' + camCode(city);
  const idW = Math.min(W - 104, ctx.measureText(camId).width + 14);
  ctx.fillStyle = 'rgba(4,8,11,0.66)'; ctx.fillRect(8, 8, idW, 15);
  ctx.fillStyle = fallen ? 'rgba(150,70,58,0.9)' : 'rgba(224,161,58,0.9)'; ctx.fillRect(8, 8, 2, 15);
  ctx.fillStyle = fallen ? '#bcb0a8' : '#d9e3e6'; ctx.fillText(camId, 15, 11);
  // top-right REC dot + UTC clock: a fallen sector loses the clock and shows a flat dead LINK block
  const d = new Date();
  const utc = fallen ? '--:--:-- UTC' : pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()) + ':' + pad2(d.getUTCSeconds()) + ' UTC';
  const recLbl = fallen ? 'LINK' : 'REC';
  const recW = 22, utcW = ctx.measureText(utc).width, rx = W - 8 - utcW - 6 - recW;
  ctx.fillStyle = 'rgba(4,8,11,0.6)'; ctx.fillRect(rx - 4, 8, utcW + recW + 14, 15);
  if (fallen) { ctx.fillStyle = 'rgba(170,86,74,0.9)'; ctx.fillRect(rx + 1, 13.5, 4, 4); }
  else if (Math.sin(t * 4) > -0.25) { ctx.fillStyle = '#e2443a'; ctx.beginPath(); ctx.arc(rx + 3, 15.5, 2.4, 0, TAU); ctx.fill(); }
  ctx.fillStyle = fallen ? '#a87066' : '#e86a5c'; ctx.fillText(recLbl, rx + 9, 11);
  ctx.fillStyle = fallen ? '#8e8781' : '#c6d5da'; ctx.fillText(utc, rx + recW + 13, 11);
  // state overlay banner: [ STATE // NORMAL | RIOT | CURFEW | OUTBREAK | QUARANTINE | FALLEN ]
  const col = STATE_COL[state] || '#8fe0c2';
  const label = '[ STATE // ' + (st.banner || state) + ' ]';
  const lw = ctx.measureText(label).width + 18, bx = Math.round((W - lw) / 2), by = 29;
  ctx.fillStyle = 'rgba(5,9,11,0.74)'; ctx.fillRect(bx, by, lw, 17);
  ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, by + 0.5, lw - 1, 16);
  ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.fillText(label, W / 2, by + 4);
  ctx.textAlign = 'left';
  // armed response tally (ENGAGEMENT feed only): air package + ground force numbers
  if (state === 'BATTLE') {
    const l1 = 'AIR // ' + (st.battleAir || '2 JET // 1 BOMBER');
    const l2 = 'GROUND // ' + (st.battleGround || '1 TANK // 1 IFV // 12 TROOPS');
    const tw2 = Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width) + 14;
    ctx.fillStyle = 'rgba(4,8,11,0.68)'; ctx.fillRect(8, 50, tw2, 25);
    ctx.fillStyle = 'rgba(242,191,98,0.92)'; ctx.fillRect(8, 50, 2, 25);
    ctx.fillStyle = '#f4d29a'; ctx.fillText(l1, 15, 54);
    ctx.fillStyle = '#d6c8ae'; ctx.fillText(l2, 15, 64);
  }
  // bottom-left feed label
  const feed = 'FEED ' + (angle + 1) + '/3 // ' + ANGLES[angle];
  const fw = ctx.measureText(feed).width;
  ctx.fillStyle = 'rgba(4,8,11,0.6)'; ctx.fillRect(8, H - 22, fw + 10, 15);
  ctx.fillStyle = fallen ? 'rgba(170,162,154,0.8)' : 'rgba(198,214,220,0.86)'; ctx.fillText(feed, 13, H - 19);
  // bottom-right stage stamp (SIGNAL: OK // CIVILIAN … NO SIGNAL // SECTOR FALLEN)
  const tag = st.tag || 'SIGNAL: OK // CIVILIAN';
  const tw = ctx.measureText(tag).width;
  ctx.fillStyle = 'rgba(4,8,11,0.62)'; ctx.fillRect(W - 8 - tw - 10, H - 22, tw + 10, 15);
  ctx.fillStyle = col; ctx.fillText(tag, W - 13 - tw, H - 19);
  drawBrackets(ctx, W, H);
}

/* ── live feed controller ─────────────────────────────────────────── */

const GLITCH_MS = 420;
const MIN_FRAME_MS = 15; // 60 FPS ceiling

export const Cctv = {
  canvas: null, ctx: null, city: null, angle: 0,
  running: false, raf: 0, last: 0, W: 0, H: 0, dpr: 1,
  scene: null, sceneKey: '', noisePattern: null, scanPattern: null, staticPattern: null, patCtx: null,
  glitchUntil: 0, glitchSeed: 1,
  stages: Object.create(null),

  attach(canvas, city, angle = 0) {
    this.detach();
    if (!canvas || !city) return;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.city = city;
    this.angle = angle | 0;
    this.scene = null;
    this.sceneKey = '';
    this.sampleStages(Game.state);
    this.resize(true);
    this.glitchUntil = performance.now() + GLITCH_MS * 0.65;
    this.glitchSeed = hashStr(city.id + ':acq') % 99991;
    this.start();
  },

  detach() {
    this.stop();
    this.canvas = null; this.ctx = null; this.city = null;
    this.scene = null; this.sceneKey = '';
    this.noisePattern = null; this.scanPattern = null; this.staticPattern = null; this.patCtx = null;
    this.glitchUntil = 0;
  },

  setAngle(angle) {
    this.angle = angle | 0;
    this.scene = null;
    this.sceneKey = '';
    this.glitchUntil = performance.now() + GLITCH_MS;
    this.glitchSeed = ((Math.random() * 1e9) | 0) || 7;
    if (this.canvas) { this.resize(true); this.draw(performance.now()); }
  },

  setCity(city) {
    if (this.city === city) return;
    this.city = city;
    this.scene = null; this.sceneKey = '';
    this.glitchUntil = performance.now() + GLITCH_MS;
    this.glitchSeed = hashStr((city && city.id) || 'x');
  },

  start() {
    if (this.running || !this.canvas) return;
    this.running = true;
    this.last = 0;
    const loop = ts => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      if (!this.isVisible()) return;
      if (this.last && ts - this.last < MIN_FRAME_MS) return;
      this.last = ts;
      this.draw(ts);
    };
    this.raf = requestAnimationFrame(loop);
  },

  stop() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  },

  isVisible() {
    if (!this.canvas || document.hidden) return false;
    const S = Game.state;
    if (!S || !this.city || S.selectedCity !== this.city) return false;
    return this.canvas.offsetWidth > 0 && this.canvas.offsetHeight > 0;
  },

  resize(force = false) {
    const cv = this.canvas;
    if (!cv) return;
    const w = Math.max(1, Math.round(cv.clientWidth || 0));
    const h = Math.max(1, Math.round(cv.clientHeight || 0));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!force && w === this.W && h === this.H && dpr === this.dpr) return;
    this.W = w; this.H = h; this.dpr = dpr;
    cv.width = Math.max(1, Math.round(w * dpr));
    cv.height = Math.max(1, Math.round(h * dpr));
    this.scene = null;
    this.sceneKey = '';
  },

  ensureScene() {
    const key = this.city.id + '|' + this.angle + '|' + this.W + '|' + this.H + '|' + this.dpr;
    if (this.scene && this.sceneKey === key) return;
    this.scene = buildScene(this.city, this.angle, this.W, this.H, this.dpr);
    this.sceneKey = key;
  },

  ensurePatterns() {
    if (!this.ctx) return;
    if (!noiseTile) noiseTile = buildNoiseTile();
    if (!scanTile) scanTile = buildScanTile();
    if (!staticTile) staticTile = buildStaticTile();
    if (this.patCtx !== this.ctx || !this.noisePattern) {
      this.noisePattern = this.ctx.createPattern(noiseTile, 'repeat');
      this.scanPattern = this.ctx.createPattern(scanTile, 'repeat');
      this.staticPattern = this.ctx.createPattern(staticTile, 'repeat');
      this.patCtx = this.ctx;
    }
  },

  // Stage sampling runs ONLY on the decoupled simulation tick (app.js simTick -> Cctv.sampleStages).
  // It classifies every city once per tick into a plain cache; the rAF draw pass only reads it.
  sampleStages(S) {
    if (!S || !S.started || !Array.isArray(S.cities)) { this.stages = Object.create(null); return; }
    const next = Object.create(null);
    for (let i = 0; i < S.cities.length; i++) { const c = S.cities[i]; next[c.id] = classifyFeedStage(S, c); }
    this.stages = next;
  },

  stageOf(city) {
    return city ? (this.stages[city.id] || null) : null;
  },

  // Cheap read of live numbers for the draw pass. The stage decision itself comes from the
  // cache filled by the sim tick — no classification happens inside rAF.
  readState() {
    const S = Game.state, c = this.city;
    const rec = this.stages[c.id] || STAGE_DEF[1];
    const visible = S.role !== 'c2' || !!c.reported;
    const inf = clamp(visible ? c.infected / Math.max(0.001, c.pop) : 0, 0, 1);
    const morale = clamp(c.morale, 0, 100);
    const stab = clamp(c.stability, 0, 100);
    const p = S.grids ? S.grids.power : null;
    const powerPct = p ? clamp(p.stability, 0, 100) : 100;
    const waterPct = S.grids && S.grids.water ? clamp(S.grids.water.pressure, 0, 100) : 100;
    const blackout = !!(p && (p.blackout || p.stability < 55));
    const rollDark = !blackout && powerPct < 92;
    const collapsed = !!c.collapsed;
    const outbreakAny = !collapsed && (inf > 0.004 || ((c.infected || 0) > 1e-9 && visible));
    const g = Mil.garrisonOf(S, c.id), gt = g.troops, gv = g.vehicles || {};
    const state = rec.state, battle = state === 'BATTLE';
    // ENGAGEMENT tally: friendly garrison + nation AI operations tasked to this city.
    let battleAir = '', battleGround = '';
    if (battle) {
      let aiJet = 0, aiBmb = 0, aiGnd = 0, aiArmor = 0;
      const a = S.aiNations && S.aiNations.countries ? S.aiNations.countries[c.country] : null;
      if (a) {
        for (const o of a.airOps || []) if (o && o.toId === c.id) { if (o.kind === 'bomber') aiBmb++; else if (o.kind === 'jet') aiJet++; }
        for (const o of a.groundOps || []) if (o && o.toId === c.id) { aiGnd++; if (o.unit === 'armor') aiArmor++; }
      }
      const jets = Math.max(2, aiJet + (gt.jet || 0) + (gv.jetv || 0));
      const bombers = Math.max(1, aiBmb + (gt.bomber || 0) + (gv.bomberv || 0));
      const tanks = Math.max(1, (gt.tank || 0) + (gv.mbt || 0) + (gv.tank || 0) + aiArmor);
      const ifv = Math.max(1, (gt.mech || 0) + (gv.mrap || 0) + Math.max(0, aiGnd - aiArmor));
      const troops = Math.max(2, (gt.guard || 0) * 30 + (gt.mech || 0) * 40 + (gt.tank || 0) * 55 + (gt.riot || 0) * 10 + (gt.police || 0) * 8 + (gt.swat || 0) * 4 + aiGnd * 12 + 8);
      battleAir = jets + ' JET // ' + bombers + ' BOMBER';
      battleGround = tanks + ' TANK // ' + ifv + ' IFV // ' + troops + ' TROOPS';
    }
    return {
      S, c, visible, inf, morale, stab, powerPct, waterPct, blackout, rollDark, collapsed,
      outbreak: outbreakAny, heavyOutbreak: inf > 0.12, state, battle,
      stage: rec.stage, key: rec.key, sub: rec.sub, label: rec.label, stamp: rec.stamp, tag: rec.tag,
      banner: rec.banner || state, why: rec.why || '', carrierLost: !!rec.carrierLost,
      fallen: state === 'FALLEN', sealed: state === 'SEALED',
      riot: state === 'RIOT', curfew: state === 'CURFEW', battleAir, battleGround,
      unrest: clamp((100 - morale) / 100 + (c.revolt ? 0.45 : 0) + (100 - stab) / 220, 0, 1),
      policeN: (gt.police || 0) + (gt.riot || 0), guardN: (gt.guard || 0) + (gt.cbrn || 0), armorN: (gt.mech || 0) + (gt.tank || 0)
    };
  },

  draw(now) {
    if (!this.ctx || !this.canvas || !this.city) return;
    const S = Game.state;
    if (!S) return;
    this.resize(false);
    const ctx = this.ctx, W = this.W, H = this.H;
    if (W < 8 || H < 8) return;
    this.ensureScene();
    this.ensurePatterns();
    const sc = this.scene, st = this.readState(), t = now / 1000, seed = sc.seed;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.lineJoin = 'round';
    // real signal-loss / static transition when switching cameras
    if (now < this.glitchUntil) {
      this.drawGlitch(ctx, sc, st, now, W, H);
      this.drawOverlay(ctx, W, H, t, st, now, true);
      return;
    }
    ctx.fillStyle = '#04070a'; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(sc.canvas, 0, 0, W, H);
    if (this.angle === 0) drawSkylineLive(ctx, sc, st, t, seed, W, H);
    else if (this.angle === 1) drawCanyonLive(ctx, sc, st, t, seed, W, H);
    else drawPlazaLive(ctx, sc, st, t, seed, W, H);
    drawChrome(ctx, W, H, t, st, this.angle, this.city);
    this.drawOverlay(ctx, W, H, t, st, now, false);
  },

  // Cached-static glitch: torn previous frame, full-frame static noise, tearing bars, rolling bar.
  drawGlitch(ctx, sc, st, now, W, H) {
    const p = clamp((this.glitchUntil - now) / GLITCH_MS, 0, 1); // 1 right after the switch -> 0
    ctx.fillStyle = '#04070a'; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 0.45 + (1 - p) * 0.4;
    const jx = p > 0.25 ? Math.sin(now * 0.09) * 6 * p : 0;
    ctx.drawImage(sc.canvas, jx, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(4,8,11,0.45)'; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(-((now * 0.37) % 128), -((now * 0.61) % 128));
    ctx.globalAlpha = 0.35 + 0.5 * p;
    ctx.fillStyle = this.staticPattern;
    ctx.fillRect(0, 0, W + 128, H + 128);
    ctx.restore();
    ctx.globalAlpha = 1;
    const rr = rng((this.glitchSeed + Math.floor(now / 45) * 977) >>> 0);
    const n = 4 + Math.floor(p * 4);
    for (let i = 0; i < n; i++) {
      const by = rr() * H, bh = 1 + rr() * 6;
      ctx.fillStyle = rr() < 0.55 ? 'rgba(3,6,8,0.82)' : 'rgba(210,228,232,0.16)';
      ctx.fillRect(0, by, W, bh);
    }
    const ry = ((now * 0.55) % (H + 26)) - 13;
    ctx.fillStyle = 'rgba(214,232,236,0.10)'; ctx.fillRect(0, ry, W, 9);
    // status plate
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '700 10px "IBM Plex Mono", ui-monospace, monospace';
    const msg = p > 0.52 ? 'SIGNAL LOSS' : 'CAM-0' + (this.angle + 1) + ' // RECONNECTING';
    const mw = ctx.measureText(msg).width + 22;
    ctx.fillStyle = 'rgba(4,8,11,0.8)'; ctx.fillRect((W - mw) / 2, H / 2 - 11, mw, 22);
    ctx.strokeStyle = 'rgba(224,161,58,0.75)'; ctx.lineWidth = 1; ctx.strokeRect((W - mw) / 2 + 0.5, H / 2 - 10.5, mw - 1, 21);
    ctx.fillStyle = '#e9dcc0'; ctx.fillText(msg, W / 2, H / 2 + 0.5);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.font = '600 8px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = 'rgba(198,214,220,0.8)';
    ctx.fillText('FEED ' + (this.angle + 1) + '/3 // ' + ANGLES[this.angle], 13, H - 19);
    drawBrackets(ctx, W, H);
  },

  // Sensor grain + scanlines + flat tint + degradation, all from cached patterns.
  drawOverlay(ctx, W, H, t, st, now, glitch) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = this.scanPattern;
    ctx.fillRect(0, 0, W, H);
    const step = Math.floor(t * 18);
    ctx.translate(-((step * 13) % 128), -((step * 7) % 128));
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = this.noisePattern;
    ctx.fillRect(0, 0, W + 128, H + 128);
    ctx.restore();
    const state = st.state;
    if (!glitch) {
      if (state === 'FALLEN') {
        // Dead zone: brief static bursts with a frame drop, then the stark dead-zone telemetry plate.
        const cyc = mod(t * 0.61 + (this.glitchSeed % 9) * 0.11, 1);
        if (cyc > 0.945) {
          const f = Math.floor(now / 47);
          const rr = rng((this.glitchSeed + f * 733 + 11) >>> 0);
          const drop = (Math.floor(rr() * 4) + 2) * this.dpr;
          ctx.fillStyle = 'rgba(3,6,8,0.6)'; ctx.fillRect(0, 0, W, H);
          ctx.drawImage(this.canvas, 0, drop, this.canvas.width, Math.max(1, this.canvas.height - drop), 0, 0, W, Math.max(1, H - drop / this.dpr));
          ctx.save();
          ctx.translate(-((f * 37) % 128), -((f * 53) % 128));
          ctx.globalAlpha = 0.5; ctx.fillStyle = this.staticPattern; ctx.fillRect(0, 0, W + 128, H + 128);
          ctx.restore(); ctx.globalAlpha = 1;
          for (let i = 0; i < 3; i++) {
            const by = rr() * H, bh = 1 + rr() * 5;
            ctx.fillStyle = rr() < 0.5 ? 'rgba(3,6,8,0.8)' : 'rgba(206,220,222,0.14)';
            ctx.fillRect(0, by, W, bh);
          }
        }
        ctx.fillStyle = 'rgba(10,12,12,0.26)'; ctx.fillRect(0, 0, W, H);
        // heavy monochrome static + dead-signal plate for comms blackout feeds (flat fills, no gradients)
        if (st.carrierLost) {
          ctx.fillStyle = 'rgba(10,12,12,0.30)'; ctx.fillRect(0, 0, W, H);
          ctx.save();
          ctx.translate(-((Math.floor(t * 13) * 29) % 128), -((Math.floor(t * 17) * 17) % 128));
          ctx.globalAlpha = 0.15 + 0.06 * (Math.sin(t * 9) + 1) / 2;
          ctx.fillStyle = this.staticPattern; ctx.fillRect(0, 0, W + 128, H + 128);
          ctx.restore(); ctx.globalAlpha = 1;
        }
        // stark dead-zone telemetry plate (flat fills, no gradients)
        const l1 = st.carrierLost ? 'CARRIER LOST // 0B/S' : 'NO SIGNAL // SECTOR FALLEN';
        const l2 = st.carrierLost ? 'NO SIGNAL // COMMS LOST' : 'DEAD ZONE // 0 SURVIVORS';
        ctx.textBaseline = 'middle';
        ctx.font = '700 9px "IBM Plex Mono", ui-monospace, monospace';
        const w1 = ctx.measureText(l1).width;
        ctx.font = '600 8px "IBM Plex Mono", ui-monospace, monospace';
        const w2 = ctx.measureText(l2).width;
        const bw = Math.max(w1, w2) + 22, bh2 = 34, bx = Math.round((W - bw) / 2), by0 = Math.round(H * 0.62);
        ctx.fillStyle = 'rgba(6,5,5,0.84)'; ctx.fillRect(bx, by0, bw, bh2);
        ctx.strokeStyle = 'rgba(192,86,74,0.85)'; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, by0 + 0.5, bw - 1, bh2 - 1);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#de8f7d'; ctx.font = '700 9px "IBM Plex Mono", ui-monospace, monospace';
        ctx.fillText(l1, W / 2, by0 + 11);
        ctx.fillStyle = 'rgba(198,186,176,0.88)'; ctx.font = '600 8px "IBM Plex Mono", ui-monospace, monospace';
        ctx.fillText(l2, W / 2, by0 + 24);
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.font = '600 8px "IBM Plex Mono", ui-monospace, monospace';
      } else if (state === 'OUTBREAK') { ctx.fillStyle = 'rgba(150,30,18,0.07)'; ctx.fillRect(0, 0, W, H); }
      else if (state === 'BATTLE') { ctx.fillStyle = 'rgba(196,146,54,0.06)'; ctx.fillRect(0, 0, W, H); }
      else if (state === 'SEALED') { ctx.fillStyle = 'rgba(196,150,64,0.045)'; ctx.fillRect(0, 0, W, H); }
      else if (state === 'RIOT' || state === 'CURFEW') { ctx.fillStyle = 'rgba(214,150,52,0.05)'; ctx.fillRect(0, 0, W, H); }
    }
    // slow scan band
    const by = mod(t * 26, H + 40) - 20;
    ctx.fillStyle = 'rgba(190,214,220,0.035)'; ctx.fillRect(0, by, W, 12);
    // signal degradation during an active overrun
    if (!glitch && (state === 'OUTBREAK' || state === 'BATTLE') && Math.sin(t * 2.7 + this.glitchSeed) > 0.9) {
      const g2 = (Math.sin(t * 31 + this.glitchSeed) + 1) / 2;
      ctx.fillStyle = 'rgba(3,6,8,0.55)'; ctx.fillRect(0, g2 * H, W, 2 + (this.glitchSeed % 3));
      ctx.fillStyle = 'rgba(210,228,232,0.10)'; ctx.fillRect(0, ((g2 * 7) % 1) * H, W, 1.5);
    }
    // flat dark edge strips (no gradient vignette)
    ctx.fillStyle = 'rgba(2,5,7,0.34)';
    ctx.fillRect(0, 0, W, 2); ctx.fillRect(0, H - 2, W, 2); ctx.fillRect(0, 0, 2, H); ctx.fillRect(W - 2, 0, 2, H);
    drawBrackets(ctx, W, H);
  }
};
