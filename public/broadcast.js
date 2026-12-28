// GLOBAL C2 // LIVE TV NEWS DESK — code-drawn studio anchor + 3-phase B-roll library.
// Field footage on the B-roll monitor uses AI-generated stills (./ai/news_<key>.webp); the
// studio, anchor, weather radar, CARRIER LOST card and fallbacks stay code-drawn on canvas.
// Headlines, LIVE tags and ticker lines live in HTML/CSS. Figures follow ART-GUIDELINE.md:
// distance or back/side framing, single-source lighting, film grain.

const TAU = Math.PI * 2;
const DW = 1600, DH = 900;

function mulberry(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function q(c, x, y, w, h, f) { c.fillStyle = f; c.fillRect(x, y, w, h); }
function poly(c, pts, f) { c.fillStyle = f; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); c.fill(); }
function circle(c, x, y, r, f) { c.fillStyle = f; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); }
function ell(c, x, y, rx, ry, f, rot) { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot || 0, 0, TAU); c.fill(); }
function line(c, x0, y0, x1, y1, col, w) { c.strokeStyle = col; c.lineWidth = w || 1; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
function lg(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); for (const s of stops) g.addColorStop(s[0], s[1]); return g; }
function rg(c, x0, y0, r0, x1, y1, r1, stops) { const g = c.createRadialGradient(x0, y0, r0, x1, y1, r1); for (const s of stops) g.addColorStop(s[0], s[1]); return g; }
function rr(c, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  c.beginPath(); c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad); c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad); c.arcTo(x, y, x + w, y, rad); c.closePath();
}
function grain(c, rnd, W, H, n, light, dark) {
  for (let i = 0; i < n; i++) {
    const x = rnd() * W, y = rnd() * H, s = 1 + rnd() * 2.2;
    c.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,' + (light * rnd()).toFixed(3) + ')' : 'rgba(0,0,0,' + (dark * rnd()).toFixed(3) + ')';
    c.fillRect(x, y, s, s);
  }
}
function vig(c, W, H, a) {
  c.fillStyle = rg(c, W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.72, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,' + a + ')']]);
  c.fillRect(0, 0, W, H);
}

/* ── shared figure / fire helpers (silhouettes only, feet on the ground plane) ── */
function figure(c, x, gy, h, col, o) {
  o = o || {};
  const w = h * 0.16;
  const stride = (o.stride == null ? 0.16 : o.stride) * h;
  const arm = o.arm == null ? 0.2 : o.arm;
  c.lineCap = 'round'; c.strokeStyle = col;
  c.lineWidth = Math.max(2, h * 0.078);
  c.beginPath(); c.moveTo(x, gy - h * 0.46); c.lineTo(x - stride * 0.6, gy); c.stroke();
  c.beginPath(); c.moveTo(x, gy - h * 0.46); c.lineTo(x + stride * 0.6, gy); c.stroke();
  c.fillStyle = col; rr(c, x - w * 0.56, gy - h * 0.82, w * 1.12, h * 0.40, w * 0.36); c.fill();
  c.lineWidth = Math.max(2, h * 0.062);
  c.beginPath(); c.moveTo(x - w * 0.45, gy - h * 0.76); c.lineTo(x - w * 0.8 - arm * h * 0.2, gy - h * (0.50 - arm * 0.24)); c.stroke();
  c.beginPath(); c.moveTo(x + w * 0.45, gy - h * 0.76); c.lineTo(x + w * 0.8 + arm * h * 0.2, gy - h * (0.50 - arm * 0.24)); c.stroke();
  circle(c, x, gy - h * 0.905, h * 0.086, col);
  if (o.hat) ell(c, x, gy - h * 0.945, h * 0.105, h * 0.045, col);
}
function flame(c, x, y, w, h, rnd, lean) {
  c.fillStyle = rg(c, x, y - h * 0.3, 0, x, y - h * 0.3, h * 1.5, [[0, 'rgba(255,170,70,0.5)'], [0.5, 'rgba(255,110,40,0.16)'], [1, 'rgba(255,90,30,0)']]);
  c.fillRect(x - h * 1.6, y - h * 1.9, h * 3.2, h * 2.2);
  const cols = ['#d9541f', '#f07a26', '#ffab3c', '#ffd978'];
  for (let l = 0; l < 4; l++) {
    const k = 1 - l * 0.2, fw = w * k, fh = h * k, ln = (lean || 0) * fh;
    c.fillStyle = cols[l];
    c.beginPath();
    c.moveTo(x - fw / 2, y);
    c.quadraticCurveTo(x - fw * 0.62, y - fh * 0.42, x - fw * 0.12 + ln, y - fh * 0.74);
    c.quadraticCurveTo(x + fw * 0.02 + ln, y - fh * 0.9, x + fw * 0.16 + ln, y - fh);
    c.quadraticCurveTo(x + fw * 0.34, y - fh * 0.6, x + fw * 0.46, y - fh * 0.38);
    c.quadraticCurveTo(x + fw * 0.5, y - fh * 0.14, x + fw / 2, y);
    c.closePath(); c.fill();
  }
}

/* ── STUDIO SET + ANCHOR ────────────────────────────────────────────
   Design frame 1600x900. Studio wall left/centre, red panel wall right, globe and
   dark alcove behind the anchor, desk at lower right. The anchor faces the camera:
   blonde shoulder-length hair with a side-swept fringe, blonde anchor with blue-grey
   eyes, burgundy silk blouse and gold pendant under a tailored navy blazer, hands on
   the desk with a pen and notes. Key light from the monitor side (left), soft warm
   kicker from the right, film grain over everything. Her mouth is a separate overdraw
   (anchorMouth) so the studio canvas can lip-sync it to the anchor voiceover. */
function anchorHairBack(c, hx, hy) {
  // shoulder-length blonde hair mass behind the neck and shoulders
  c.fillStyle = lg(c, hx - 80, hy - 150, hx + 80, hy + 200, [[0, '#a17a42'], [0.42, '#7f5d32'], [1, '#493118']]);
  c.beginPath();
  c.moveTo(hx - 96, hy + 12);
  c.bezierCurveTo(hx - 118, hy - 32, hx - 108, hy - 104, hx - 54, hy - 142);
  c.bezierCurveTo(hx - 18, hy - 164, hx + 48, hy - 160, hx + 84, hy - 124);
  c.bezierCurveTo(hx + 112, hy - 92, hx + 114, hy - 36, hx + 110, hy + 18);
  c.bezierCurveTo(hx + 124, hy + 70, hx + 138, hy + 122, hx + 122, hy + 174);
  c.bezierCurveTo(hx + 116, hy + 196, hx + 98, hy + 208, hx + 80, hy + 198);
  c.bezierCurveTo(hx + 72, hy + 170, hx + 68, hy + 140, hx + 64, hy + 120);
  c.lineTo(hx - 64, hy + 120);
  c.bezierCurveTo(hx - 70, hy + 148, hx - 74, hy + 180, hx - 86, hy + 200);
  c.bezierCurveTo(hx - 106, hy + 210, hx - 124, hy + 194, hx - 126, hy + 172);
  c.bezierCurveTo(hx - 136, hy + 122, hx - 112, hy + 70, hx - 96, hy + 12);
  c.closePath(); c.fill();
  // soft gloss on the back hair rim
  c.strokeStyle = 'rgba(246, 216, 154, 0.28)'; c.lineWidth = 6; c.lineCap = 'round';
  c.beginPath(); c.moveTo(hx - 104, hy + 22); c.quadraticCurveTo(hx - 112, hy - 46, hx - 78, hy - 104); c.stroke();
  c.beginPath(); c.moveTo(hx + 112, hy + 30); c.quadraticCurveTo(hx + 124, hy + 96, hx + 112, hy + 160); c.stroke();
}

function anchorHead(c, hx, hy) {
  // ears, mostly tucked under the side hair
  ell(c, hx - 59, hy + 12, 8, 16, '#d09c7d'); ell(c, hx + 59, hy + 12, 8, 16, '#bd886a');
  // face shape: softer jaw and chin
  const face = () => {
    c.beginPath();
    c.moveTo(hx - 55, hy - 34);
    c.bezierCurveTo(hx - 58, hy + 14, hx - 54, hy + 48, hx - 38, hy + 72);
    c.quadraticCurveTo(hx - 18, hy + 94, hx, hy + 95);
    c.quadraticCurveTo(hx + 18, hy + 94, hx + 38, hy + 72);
    c.bezierCurveTo(hx + 54, hy + 48, hx + 58, hy + 14, hx + 55, hy - 34);
    c.bezierCurveTo(hx + 54, hy - 88, hx - 54, hy - 88, hx - 55, hy - 34);
    c.closePath();
  };
  c.fillStyle = '#dda989'; face(); c.fill();
  // key light from the left, shadow to the right
  c.fillStyle = lg(c, hx - 60, 0, hx + 60, 0, [[0, 'rgba(255,232,204,0.42)'], [0.4, 'rgba(255,224,192,0.07)'], [0.68, 'rgba(0,0,0,0)'], [1, 'rgba(62,28,20,0.42)']]);
  face(); c.fill();
  // warm forehead light and cheek colour
  c.fillStyle = rg(c, hx - 24, hy - 38, 4, hx - 24, hy - 38, 58, [[0, 'rgba(255,236,212,0.34)'], [1, 'rgba(255,236,212,0)']]);
  c.fillRect(hx - 86, hy - 102, 172, 118);
  ell(c, hx - 33, hy + 24, 15, 8, 'rgba(194,88,84,0.15)'); ell(c, hx + 33, hy + 24, 15, 8, 'rgba(194,88,84,0.11)');
  // jaw contour
  c.strokeStyle = 'rgba(92,48,36,0.22)'; c.lineWidth = 3.5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(hx - 38, hy + 72); c.quadraticCurveTo(hx - 16, hy + 91, hx, hy + 92); c.stroke();
  // eye socket shading
  ell(c, hx - 25, hy - 6, 20, 10, 'rgba(104,62,44,0.16)'); ell(c, hx + 25, hy - 6, 20, 10, 'rgba(104,62,44,0.12)');
  // eyes: level, blue-grey irises, lashes, lowered inner brows (concerned, calm)
  for (const dx of [-25, 25]) {
    const s = dx < 0 ? -1 : 1;
    c.fillStyle = '#f3ede4';
    c.beginPath(); c.moveTo(hx + dx - 13, hy - 4); c.quadraticCurveTo(hx + dx, hy - 12, hx + dx + 13, hy - 4); c.quadraticCurveTo(hx + dx, hy + 2, hx + dx - 13, hy - 4); c.closePath(); c.fill();
    circle(c, hx + dx, hy - 5, 6.1, '#3f6d85');
    circle(c, hx + dx, hy - 5, 4.6, '#5589a2');
    circle(c, hx + dx, hy - 5, 2.6, '#13222b');
    circle(c, hx + dx - 2, hy - 7.2, 1.6, 'rgba(255,255,255,0.88)');
    c.strokeStyle = '#2b1b14'; c.lineWidth = 4.2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(hx + dx - 14, hy - 4); c.quadraticCurveTo(hx + dx, hy - 13, hx + dx + 14, hy - 4); c.stroke();
    c.lineWidth = 3;
    c.beginPath(); c.moveTo(hx + dx + s * 12, hy - 5); c.lineTo(hx + dx + s * 18, hy - 8.5); c.stroke();
    c.strokeStyle = 'rgba(108,64,48,0.42)'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(hx + dx - 11, hy - 1.5); c.quadraticCurveTo(hx + dx, hy + 2.8, hx + dx + 11, hy - 1.5); c.stroke();
  }
  // brows: arched, inner ends a little lower
  c.strokeStyle = '#7b5430'; c.lineWidth = 5.4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(hx - 43, hy - 23); c.quadraticCurveTo(hx - 28, hy - 34, hx - 11, hy - 26); c.stroke();
  c.beginPath(); c.moveTo(hx + 43, hy - 23); c.quadraticCurveTo(hx + 28, hy - 34, hx + 11, hy - 26); c.stroke();
  // nose: slim bridge, soft shadow plane on the right, nostrils
  c.fillStyle = 'rgba(104,58,40,0.20)';
  c.beginPath(); c.moveTo(hx + 4, hy - 14); c.quadraticCurveTo(hx + 10, hy + 10, hx + 14, hy + 20); c.quadraticCurveTo(hx + 3, hy + 27, hx - 8, hy + 23); c.quadraticCurveTo(hx + 2, hy + 12, hx + 4, hy - 14); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,232,206,0.30)';
  c.beginPath(); c.moveTo(hx - 5, hy - 15); c.quadraticCurveTo(hx - 8, hy + 5, hx - 11, hy + 20); c.lineTo(hx - 4, hy + 22); c.quadraticCurveTo(hx - 2, hy + 4, hx - 2, hy - 15); c.closePath(); c.fill();
  ell(c, hx - 9.5, hy + 23.5, 5, 2.4, 'rgba(62,32,22,0.52)', 0.3); ell(c, hx + 9.5, hy + 23.5, 5, 2.4, 'rgba(62,32,22,0.52)', -0.3);
  // ── blonde hair: crown, side-swept fringe, shoulder locks ──
  const hairBase = '#c49752';
  const hairDark = '#8a622f';
  c.fillStyle = lg(c, hx - 86, hy - 140, hx + 88, hy + 6, [[0, '#e6c37b'], [0.42, hairBase], [1, hairDark]]);
  c.beginPath();
  c.moveTo(hx - 66, hy - 8);
  c.bezierCurveTo(hx - 98, hy - 58, hx - 84, hy - 120, hx - 28, hy - 138);
  c.bezierCurveTo(hx + 18, hy - 154, hx + 80, hy - 134, hx + 96, hy - 78);
  c.bezierCurveTo(hx + 104, hy - 48, hx + 92, hy - 20, hx + 70, hy - 4);
  c.bezierCurveTo(hx + 68, hy - 34, hx + 50, hy - 58, hx + 24, hy - 64);
  c.bezierCurveTo(hx, hy - 68, hx - 24, hy - 62, hx - 42, hy - 48);
  c.bezierCurveTo(hx - 54, hy - 36, hx - 60, hy - 22, hx - 66, hy - 8);
  c.closePath(); c.fill();
  // side-swept fringe from the part across the right temple
  c.fillStyle = lg(c, hx - 26, hy - 112, hx + 78, hy - 16, [[0, '#f0d391'], [0.5, '#d3aa62'], [1, '#a67b3f']]);
  c.beginPath();
  c.moveTo(hx - 22, hy - 110);
  c.bezierCurveTo(hx + 8, hy - 122, hx + 46, hy - 106, hx + 68, hy - 76);
  c.bezierCurveTo(hx + 82, hy - 56, hx + 84, hy - 32, hx + 72, hy - 12);
  c.bezierCurveTo(hx + 62, hy - 34, hx + 46, hy - 48, hx + 26, hy - 56);
  c.bezierCurveTo(hx + 2, hy - 64, hx - 22, hy - 72, hx - 38, hy - 86);
  c.quadraticCurveTo(hx - 38, hy - 99, hx - 22, hy - 110);
  c.closePath(); c.fill();
  // shadow under the fringe edge
  c.strokeStyle = 'rgba(90,58,30,0.24)'; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(hx - 34, hy - 82); c.quadraticCurveTo(hx + 2, hy - 62, hx + 42, hy - 49); c.stroke();
  // left shoulder lock
  c.fillStyle = lg(c, hx - 96, hy - 20, hx - 46, hy + 200, [[0, '#d8b26b'], [0.5, '#c29450'], [1, '#8a622f']]);
  c.beginPath();
  c.moveTo(hx - 62, hy - 30);
  c.bezierCurveTo(hx - 84, hy - 16, hx - 94, hy + 24, hx - 88, hy + 64);
  c.bezierCurveTo(hx - 86, hy + 104, hx - 96, hy + 146, hx - 82, hy + 186);
  c.bezierCurveTo(hx - 76, hy + 204, hx - 56, hy + 206, hx - 52, hy + 186);
  c.bezierCurveTo(hx - 48, hy + 152, hx - 62, hy + 118, hx - 58, hy + 82);
  c.bezierCurveTo(hx - 56, hy + 48, hx - 56, hy + 12, hx - 62, hy - 30);
  c.closePath(); c.fill();
  // right shoulder lock
  c.fillStyle = lg(c, hx + 54, hy - 20, hx + 100, hy + 200, [[0, '#e0bb74'], [0.5, '#b98a48'], [1, '#7c5729']]);
  c.beginPath();
  c.moveTo(hx + 64, hy - 28);
  c.bezierCurveTo(hx + 88, hy - 12, hx + 98, hy + 28, hx + 90, hy + 70);
  c.bezierCurveTo(hx + 88, hy + 112, hx + 98, hy + 150, hx + 86, hy + 188);
  c.bezierCurveTo(hx + 80, hy + 206, hx + 60, hy + 206, hx + 56, hy + 184);
  c.bezierCurveTo(hx + 52, hy + 150, hx + 66, hy + 116, hx + 60, hy + 80);
  c.bezierCurveTo(hx + 58, hy + 46, hx + 58, hy + 10, hx + 64, hy - 28);
  c.closePath(); c.fill();
  // hair strands: gloss and lowlights
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(255,240,196,0.62)'; c.lineWidth = 6.5;
  c.beginPath(); c.moveTo(hx - 48, hy - 88); c.quadraticCurveTo(hx + 2, hy - 128, hx + 58, hy - 102); c.stroke();
  c.strokeStyle = 'rgba(255,242,202,0.52)'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(hx - 10, hy - 102); c.quadraticCurveTo(hx + 36, hy - 90, hx + 62, hy - 52); c.stroke();
  c.strokeStyle = 'rgba(255,238,190,0.42)'; c.lineWidth = 4.5;
  c.beginPath(); c.moveTo(hx - 78, hy - 14); c.quadraticCurveTo(hx - 84, hy + 58, hx - 70, hy + 120); c.stroke();
  c.beginPath(); c.moveTo(hx + 80, hy - 8); c.quadraticCurveTo(hx + 88, hy + 62, hx + 72, hy + 126); c.stroke();
  c.beginPath(); c.moveTo(hx + 72, hy + 146); c.quadraticCurveTo(hx + 68, hy + 174, hx + 70, hy + 192); c.stroke();
  c.strokeStyle = 'rgba(100,66,30,0.36)'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(hx - 26, hy - 124); c.quadraticCurveTo(hx - 12, hy - 96, hx - 24, hy - 70); c.stroke();
  c.beginPath(); c.moveTo(hx + 46, hy - 120); c.quadraticCurveTo(hx + 78, hy - 96, hx + 84, hy - 46); c.stroke();
  c.beginPath(); c.moveTo(hx - 76, hy + 44); c.quadraticCurveTo(hx - 66, hy + 100, hx - 74, hy + 154); c.stroke();
  c.beginPath(); c.moveTo(hx + 78, hy + 34); c.quadraticCurveTo(hx + 68, hy + 98, hx + 76, hy + 164); c.stroke();
  // part line
  c.strokeStyle = 'rgba(96,62,30,0.55)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(hx - 26, hy - 128); c.quadraticCurveTo(hx - 28, hy - 108, hx - 34, hy - 92); c.stroke();
  c.restore();
  // pearl earrings peeking below the hair
  circle(c, hx - 57, hy + 34, 5.2, 'rgba(30,18,10,0.45)'); circle(c, hx - 57, hy + 33, 4.1, '#efe2c6'); circle(c, hx - 58.5, hy + 31.5, 1.4, 'rgba(255,255,255,0.8)');
  circle(c, hx + 57, hy + 34, 5.2, 'rgba(30,18,10,0.45)'); circle(c, hx + 57, hy + 33, 4.1, '#e6d7ba'); circle(c, hx + 55.5, hy + 31.5, 1.4, 'rgba(255,255,255,0.7)');
}

// Lip-synced mouth. open = 0..1 (mouth open) from the anchor voiceover envelope.
function anchorMouth(c, hx, hy, open) {
  const o = Math.max(0, Math.min(1, Number(open) || 0));
  const my = hy + 50;
  const hw = 21 + o * 2.5;
  const gap = o * 16;
  // soft shadow beneath the lower lip
  ell(c, hx, my + 17 + gap, 11, 3, 'rgba(100,52,38,0.16)');
  if (o < 0.06) {
    // closed: full upper lip with cupid's bow, softer lower lip
    c.fillStyle = '#a53f4a';
    c.beginPath();
    c.moveTo(hx - hw, my);
    c.quadraticCurveTo(hx - 12, my - 5.5, hx - 5, my - 7.5);
    c.quadraticCurveTo(hx, my - 4.5, hx + 5, my - 7.5);
    c.quadraticCurveTo(hx + 12, my - 5.5, hx + hw, my);
    c.quadraticCurveTo(hx + 8, my + 2.5, hx, my + 2.2);
    c.quadraticCurveTo(hx - 8, my + 2.5, hx - hw, my);
    c.closePath(); c.fill();
    c.fillStyle = '#bb545d';
    c.beginPath();
    c.moveTo(hx - hw + 1, my + 1.2);
    c.quadraticCurveTo(hx, my + 3, hx + hw - 1, my + 1.2);
    c.quadraticCurveTo(hx + 12, my + 11.5, hx, my + 12.5);
    c.quadraticCurveTo(hx - 12, my + 11.5, hx - hw + 1, my + 1.2);
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(72,22,28,0.72)'; c.lineWidth = 1.8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(hx - hw + 2, my - 0.2); c.quadraticCurveTo(hx, my + 2.8, hx + hw - 2, my - 0.2); c.stroke();
    ell(c, hx - 4, my + 7.6, 8, 2, 'rgba(255,224,218,0.28)', -0.06);
    return;
  }
  const topY = my - 1 - o * 2.2;
  const botY = my + 2 + gap;
  // inner mouth
  c.fillStyle = '#2b0d12';
  c.beginPath();
  c.moveTo(hx - hw, my + 0.5);
  c.quadraticCurveTo(hx - 11, topY - 4.5, hx, topY - 3);
  c.quadraticCurveTo(hx + 11, topY - 4.5, hx + hw, my + 0.5);
  c.quadraticCurveTo(hx + hw - 5, botY, hx, botY + 2);
  c.quadraticCurveTo(hx - hw + 5, botY, hx - hw, my + 0.5);
  c.closePath(); c.fill();
  // tongue hint
  if (o > 0.38) ell(c, hx, botY - 1.5, hw * 0.56, 2.5 + o * 3.4, 'rgba(138,54,64,0.90)');
  // upper teeth
  if (o > 0.16) {
    const th = Math.min(5.4, 1.2 + o * 5.8);
    c.fillStyle = 'rgba(240,229,211,0.95)';
    c.beginPath();
    c.moveTo(hx - hw + 5.5, my - 0.6);
    c.quadraticCurveTo(hx, topY - 2.6, hx + hw - 5.5, my - 0.6);
    c.lineTo(hx + hw - 8, my - 0.6 + th);
    c.quadraticCurveTo(hx, topY + 1.4 + th * 0.55, hx - hw + 8, my - 0.6 + th);
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(142,122,102,0.26)'; c.lineWidth = 1;
    for (const tx of [-7, 0, 7]) { c.beginPath(); c.moveTo(hx + tx, topY - 1 + 0.6); c.lineTo(hx + tx, my - 0.6 + th); c.stroke(); }
  }
  // upper lip
  c.fillStyle = '#a53f4a';
  c.beginPath();
  c.moveTo(hx - hw - 0.5, my + 0.5);
  c.quadraticCurveTo(hx - 12.5, topY - 8, hx - 5, topY - 9.5);
  c.quadraticCurveTo(hx, topY - 5.5, hx + 5, topY - 9.5);
  c.quadraticCurveTo(hx + 12.5, topY - 8, hx + hw + 0.5, my + 0.5);
  c.quadraticCurveTo(hx + 10, topY - 0.5, hx, topY - 1);
  c.quadraticCurveTo(hx - 10, topY - 0.5, hx - hw - 0.5, my + 0.5);
  c.closePath(); c.fill();
  // lower lip swings down with the jaw
  c.fillStyle = '#bb545d';
  c.beginPath();
  c.moveTo(hx - hw + 1, my + gap * 0.42 + 1.5);
  c.quadraticCurveTo(hx, botY + 2.5, hx + hw - 1, my + gap * 0.42 + 1.5);
  c.quadraticCurveTo(hx + 14, botY + 5, hx, botY + 11.5);
  c.quadraticCurveTo(hx - 14, botY + 5, hx - hw + 1, my + gap * 0.42 + 1.5);
  c.closePath(); c.fill();
  ell(c, hx - 4, botY + 5.6, 8, 2.2, 'rgba(255,224,218,0.30)', -0.05);
  // corners
  c.strokeStyle = 'rgba(72,22,28,0.58)'; c.lineWidth = 2; c.lineCap = 'round';
  c.beginPath(); c.moveTo(hx - hw - 2, my + 0.6); c.lineTo(hx - hw + 2, my + 2); c.moveTo(hx + hw + 2, my + 0.6); c.lineTo(hx + hw - 2, my + 2); c.stroke();
}

function studioScene(c, tier) {
  const T = tier >= 3 ? 3 : Math.max(0, tier | 0);
  const rnd = mulberry(0x51D10 + T * 31);
  c.fillStyle = '#070d15'; c.fillRect(0, 0, DW, DH);
  // blue video wall (left and centre)
  q(c, 0, 0, 1012, 648, lg(c, 0, 0, 0, 648, [[0, '#1a3d74'], [0.55, '#13315f'], [1, '#0c2042']]));
  for (let x = 0; x < 1012; x += 169) { q(c, x, 0, 2, 648, 'rgba(190,220,255,0.07)'); q(c, x + 2, 0, 1, 648, 'rgba(0,0,0,0.22)'); }
  for (let i = 0; i < 9; i++) {
    const bx = 34 + (i % 3) * 326 + Math.floor(i / 3) * 14, by = 38 + Math.floor(i / 3) * 136;
    q(c, bx, by, 240, 96, 'rgba(120,170,230,0.055)');
    q(c, bx, by, 240, 3, 'rgba(160,200,240,0.10)');
    q(c, bx + 14, by + 20, 120 + (i % 4) * 22, 8, 'rgba(170,205,240,0.10)');
    q(c, bx + 14, by + 38, 190, 5, 'rgba(170,205,240,0.07)');
    q(c, bx + 14, by + 52, 150, 5, 'rgba(170,205,240,0.07)');
  }
  // glowing rails on the blue wall
  q(c, 0, 92, 1012, 18, 'rgba(120,175,240,0.22)'); q(c, 0, 92, 1012, 4, 'rgba(190,225,255,0.30)'); q(c, 0, 148, 1012, 6, 'rgba(120,175,240,0.12)');
  // red panel wall (right)
  q(c, 1012, 0, 588, 648, lg(c, 1012, 0, 1600, 660, [[0, '#8a2a23'], [0.5, '#6c1f1c'], [1, '#431417']]));
  poly(c, [[1012, 0], [1118, 0], [1052, 648], [1012, 648]], '#9c3028');
  poly(c, [[1118, 0], [1142, 0], [1076, 648], [1052, 648]], 'rgba(235,225,210,0.25)');
  q(c, 1460, 0, 3, 648, 'rgba(255,200,190,0.12)');
  // dark screen alcove behind the anchor's right shoulder
  q(c, 1236, 74, 350, 314, 'rgba(8,16,28,0.62)');
  q(c, 1236, 74, 350, 4, 'rgba(220,190,130,0.35)'); q(c, 1236, 384, 350, 4, 'rgba(220,190,130,0.22)');
  // globe (muted brass and navy)
  const gx = 1378, gy = 250, gr = 120;
  c.save(); c.beginPath(); c.arc(gx, gy, gr, 0, TAU); c.clip();
  q(c, gx - gr, gy - gr, gr * 2, gr * 2, rg(c, gx - 36, gy - 46, 12, gx, gy, gr * 1.1, [[0, '#274b7e'], [0.55, '#15315a'], [1, '#08172b']]));
  c.strokeStyle = 'rgba(200,165,100,0.30)'; c.lineWidth = 2.5;
  for (let i = 1; i <= 3; i++) { c.beginPath(); c.ellipse(gx, gy, gr * i / 3.4, gr, 0, 0, TAU); c.stroke(); }
  for (let i = -2; i <= 2; i++) { const yy = gy + i * gr * 0.34, ww = Math.sqrt(Math.max(0, gr * gr - (i * gr * 0.34) * (i * gr * 0.34))); c.beginPath(); c.moveTo(gx - ww, yy); c.lineTo(gx + ww, yy); c.stroke(); }
  for (const b of [[-78, -70, 62, 42], [-34, -34, 46, 54], [16, -80, 70, 38], [46, -30, 34, 58], [-70, 22, 40, 40], [80, 30, 30, 26]]) q(c, gx + b[0], gy + b[1], b[2], b[3], 'rgba(178,138,76,0.62)');
  q(c, gx - gr, gy - gr, gr * 2, gr * 2, rg(c, gx - 40, gy - 50, 20, gx + 10, gy + 10, gr * 1.5, [[0, 'rgba(0,0,0,0)'], [0.62, 'rgba(0,0,0,0.12)'], [1, 'rgba(0,0,0,0.55)']]));
  c.restore();
  c.strokeStyle = 'rgba(214,182,120,0.55)'; c.lineWidth = 5; c.beginPath(); c.arc(gx, gy, gr, 0, TAU); c.stroke();
  c.strokeStyle = 'rgba(8,14,24,0.8)'; c.lineWidth = 2; c.beginPath(); c.arc(gx, gy, gr + 5, 0, TAU); c.stroke();
  // glossy blue studio band and lower crimson band
  q(c, 0, 590, 1600, 58, lg(c, 0, 590, 0, 648, [[0, '#1c5099'], [0.4, '#123d7c'], [1, '#0b244c']]));
  q(c, 0, 590, 1600, 4, 'rgba(195,225,255,0.35)'); q(c, 0, 634, 1600, 3, 'rgba(195,225,255,0.14)');
  q(c, 0, 648, 1600, 252, lg(c, 0, 648, 0, 900, [[0, '#3f1214'], [0.5, '#1c0d0f'], [1, '#0a090c']]));
  // light pools: cool key from the monitor side, warm kicker right, blue spill left
  q(c, 520, 0, 1080, 760, rg(c, 1050, 300, 30, 1150, 320, 560, [[0, 'rgba(220,226,235,0.20)'], [0.55, 'rgba(190,200,215,0.07)'], [1, 'rgba(180,195,215,0)']]));
  q(c, 1040, 0, 560, 700, rg(c, 1600, 250, 40, 1540, 300, 460, [[0, 'rgba(255,150,120,0.10)'], [1, 'rgba(255,150,120,0)']]));
  q(c, 0, 0, 700, 900, lg(c, 0, 0, 700, 0, [[0, 'rgba(110,165,235,0.16)'], [1, 'rgba(110,165,235,0)']]));

  // chair
  c.fillStyle = '#0c121a'; rr(c, 986, 350, 352, 430, 46); c.fill();
  q(c, 1006, 366, 312, 26, 'rgba(255,255,255,0.05)'); rr(c, 1012, 400, 300, 340, 30); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fill();

  // ── anchor: blonde anchor, shoulder-length hair behind the shoulders ──
  anchorHairBack(c, 1155, 246);
  // tailored navy blazer
  const suit = '#1c2a3e';
  const torso = () => {
    c.beginPath();
    c.moveTo(978, 700);
    c.quadraticCurveTo(972, 524, 1018, 458);
    c.quadraticCurveTo(1064, 420, 1112, 408);
    c.lineTo(1200, 408);
    c.quadraticCurveTo(1254, 422, 1304, 460);
    c.quadraticCurveTo(1352, 524, 1348, 700);
    c.closePath();
  };
  c.fillStyle = suit; torso(); c.fill();
  c.fillStyle = lg(c, 960, 0, 1365, 0, [[0, 'rgba(132,164,206,0.24)'], [0.44, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.36)']]); torso(); c.fill();
  // neck
  poly(c, [[1128, 330], [1182, 330], [1190, 414], [1120, 414]], '#cf9c7d');
  poly(c, [[1128, 330], [1182, 330], [1184, 356], [1126, 356]], 'rgba(64,30,20,0.30)');
  poly(c, [[1128, 330], [1142, 330], [1140, 414], [1120, 414]], 'rgba(255,232,206,0.18)');
  // burgundy silk blouse with a V neckline
  poly(c, [[1111, 408], [1155, 534], [1199, 408]], '#8e333c');
  poly(c, [[1111, 408], [1136, 450], [1155, 534], [1147, 470]], 'rgba(255,188,176,0.20)');
  poly(c, [[1155, 534], [1199, 408], [1182, 408]], 'rgba(40,8,14,0.22)');
  // gold pendant necklace
  c.strokeStyle = '#dcb25c'; c.lineWidth = 2.4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(1128, 388); c.quadraticCurveTo(1155, 438, 1182, 388); c.stroke();
  circle(c, 1155, 431, 5, '#e3ba64'); circle(c, 1153.5, 429.5, 1.6, 'rgba(255,246,212,0.85)');
  // blouse collar edges
  c.strokeStyle = 'rgba(42,10,16,0.35)'; c.lineWidth = 2; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(1111, 408); c.lineTo(1155, 534); c.lineTo(1199, 408); c.stroke();
  // blazer lapels
  poly(c, [[1111, 408], [1086, 468], [1100, 506], [1124, 552], [1152, 552], [1120, 468]], '#263850');
  poly(c, [[1199, 408], [1224, 468], [1210, 506], [1186, 552], [1158, 552], [1190, 468]], '#1e2d42');
  c.strokeStyle = 'rgba(0,0,0,0.40)'; c.lineWidth = 3; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(1111, 408); c.lineTo(1086, 468); c.lineTo(1100, 506); c.lineTo(1124, 552); c.stroke();
  c.beginPath(); c.moveTo(1199, 408); c.lineTo(1224, 468); c.lineTo(1210, 506); c.lineTo(1186, 552); c.stroke();
  c.strokeStyle = 'rgba(168,194,228,0.22)'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(1088, 466); c.lineTo(1102, 504); c.lineTo(1124, 548); c.stroke();
  // pocket square (viewer right)
  poly(c, [[1240, 562], [1272, 562], [1264, 540]], '#d9c89f'); q(c, 1240, 562, 34, 4, 'rgba(0,0,0,0.3)');

  // head + front hair (mouth is overlaid per frame by anchorMouth)
  anchorHead(c, 1155, 246);

  // ── desk ──
  poly(c, [[900, 668], [1600, 650], [1600, 772], [930, 788]], lg(c, 0, 650, 0, 788, [[0, '#1c2530'], [0.25, '#111821'], [1, '#0a0f16']]));
  line(c, 900, 668, 1600, 650, 'rgba(170,195,230,0.25)', 4);
  poly(c, [[900, 788], [1600, 772], [1600, 900], [900, 900]], lg(c, 0, 772, 0, 900, [[0, '#0c131c'], [1, '#060a10']]));
  // station emblem on the desk front (abstract numeral, no text)
  circle(c, 1132, 838, 24, 'rgba(200,168,96,0.75)'); circle(c, 1132, 838, 18, '#0c131c');
  q(c, 1126, 826, 12, 24, 'rgba(200,168,96,0.85)'); q(c, 1130, 826, 4, 24, '#0c131c');
  // notes sheet on the desk
  c.save(); c.translate(1186, 676); c.rotate(-0.04);
  q(c, -70, -8, 140, 34, '#d9d4c8'); q(c, -70, 12, 140, 14, 'rgba(0,0,0,0.12)');
  for (let i = 0; i < 5; i++) q(c, -58, -2 + i * 5.6, 104 - i * 12, 2, '#8a8478');
  c.restore();

  // ── arms and hands ──
  const armL = '#1e2a3b', armR = '#18212e';
  c.fillStyle = armL;
  c.beginPath(); c.moveTo(972, 560); c.quadraticCurveTo(962, 646, 1002, 672); c.lineTo(1088, 694); c.lineTo(1110, 664); c.lineTo(1020, 626); c.quadraticCurveTo(1002, 594, 1002, 540); c.closePath(); c.fill();
  c.fillStyle = armR;
  c.beginPath(); c.moveTo(1348, 560); c.quadraticCurveTo(1358, 646, 1318, 672); c.lineTo(1244, 696); c.lineTo(1226, 666); c.lineTo(1304, 626); c.quadraticCurveTo(1320, 594, 1322, 540); c.closePath(); c.fill();
  // cuffs
  poly(c, [[1088, 694], [1110, 664], [1122, 670], [1100, 700]], '#e7e2d7');
  poly(c, [[1244, 696], [1226, 666], [1214, 672], [1232, 702]], '#e7e2d7');
  // left hand (viewer left) resting on the sheet, holding a pen
  c.fillStyle = '#d3a081'; rr(c, 1108, 668, 62, 32, 14); c.fill();
  ell(c, 1116, 680, 16, 9, '#e0b08f');
  for (let i = 0; i < 3; i++) line(c, 1140 + i * 11, 672, 1146 + i * 11, 696, 'rgba(92,48,34,0.42)', 3);
  line(c, 1146, 674, 1214, 700, '#1c2024', 6); poly(c, [[1214, 700], [1228, 705], [1216, 696]], '#c9ccd0');
  // rose-gold nail glints on the pen hand
  ell(c, 1150, 692, 4.6, 2.8, '#c05a62', -0.35); ell(c, 1161, 695, 4.6, 2.8, '#c05a62', -0.35);
  // right hand (viewer right) holding the corner of the sheet
  c.fillStyle = '#cb987a'; rr(c, 1206, 670, 62, 32, 14); c.fill();
  ell(c, 1261, 684, 10, 8, '#d6a384');
  for (let i = 0; i < 3; i++) line(c, 1222 + i * 11, 674, 1218 + i * 11, 698, 'rgba(92,48,34,0.42)', 3);
  ell(c, 1212, 692, 4.6, 2.8, '#b95860', 0.35);

  // ── tier mood: studio dims on emergency tiers, crimson wash on tier 3 ──
  if (T === 2) { q(c, 0, 0, DW, DH, 'rgba(12,8,4,0.14)'); }
  if (T === 3) {
    q(c, 0, 0, DW, DH, 'rgba(20,6,6,0.30)');
    q(c, 0, 0, DW, DH, rg(c, 1500, 120, 30, 1400, 200, 900, [[0, 'rgba(190,40,26,0.22)'], [1, 'rgba(190,40,26,0)']]));
    vig(c, DW, DH, 0.5);
  }
  vig(c, DW, DH, 0.34);
  grain(c, rnd, DW, DH, 1500, 0.055, 0.10);
}

/* ════════════════════════════════════════════════════════════════════
   PHASE 1 — REGULAR NEWS REPORT (calm, routine, zero panic)
   ════════════════════════════════════════════════════════════════════ */
function drawCar(c, x, y, len, sc, dir, rnd) {
  const h = 54 * sc, bodyH = 34 * sc;
  const cols = ['#b9bcc0', '#8b9298', '#3e4750', '#7b2b28', '#2f4a63', '#c9c2b0', '#4a5158'];
  const col = cols[Math.floor(rnd() * cols.length)];
  ell(c, x + len * 0.5, y + 6 * sc, len * 0.52, 9 * sc, 'rgba(0,0,0,0.28)');
  rr(c, x, y - bodyH + 6 * sc, len, bodyH, 9 * sc); c.fillStyle = col; c.fill();
  rr(c, x + len * 0.2, y - h - 6 * sc, len * 0.52, h - bodyH + 12 * sc, 10 * sc); c.fillStyle = col; c.fill();
  q(c, x + len * 0.25, y - h + 4 * sc, len * 0.2, 18 * sc, '#1d2a35'); q(c, x + len * 0.48, y - h + 4 * sc, len * 0.19, 18 * sc, '#1d2a35');
  circle(c, x + len * 0.22, y + 2 * sc, 14 * sc, '#14181c'); circle(c, x + len * 0.78, y + 2 * sc, 14 * sc, '#14181c');
  circle(c, x + len * 0.22, y + 2 * sc, 6 * sc, '#59636c'); circle(c, x + len * 0.78, y + 2 * sc, 6 * sc, '#59636c');
  q(c, dir > 0 ? x : x + len - 8 * sc, y - bodyH + 12 * sc, 8 * sc, 8 * sc, dir > 0 ? '#d8452f' : '#f1e2b0');
}
function drawBus(c, x, y, sc, dir) {
  const len = 250 * sc, h = 96 * sc;
  rr(c, x, y - h, len, h, 8 * sc); c.fillStyle = '#c9c6b8'; c.fill();
  q(c, x + 4 * sc, y - h + 28 * sc, len - 8 * sc, 22 * sc, '#3b6f8f');
  for (let i = 0; i < 6; i++) q(c, x + (14 + i * 39) * sc, y - h + 10 * sc, 30 * sc, 26 * sc, '#243440');
  circle(c, x + 46 * sc, y + 2 * sc, 15 * sc, '#14181c'); circle(c, x + len - 50 * sc, y + 2 * sc, 15 * sc, '#14181c');
  q(c, dir > 0 ? x + len - 8 * sc : x, y - 42 * sc, 8 * sc, 14 * sc, dir > 0 ? '#e9dfb8' : '#d8452f');
}
function sTraffic(c, rnd) {
  // overcast morning, overpass view over the ring road
  q(c, 0, 0, 1600, 520, lg(c, 0, 0, 0, 520, [[0, '#9aa6ae'], [0.6, '#b9c2c6'], [1, '#c9cfcc']]));
  circle(c, 1180, 170, 78, 'rgba(245,236,210,0.45)'); circle(c, 1180, 170, 44, 'rgba(250,242,220,0.55)');
  for (let pass = 0; pass < 2; pass++) {
    const col = pass ? '#7f8d99' : '#93a1ac';
    for (let i = 0; i < 27; i++) {
      const w = 40 + rnd() * 70, h = 60 + rnd() * (pass ? 200 : 150), x = i * 62 - 10 + rnd() * 20, y = 500 - h;
      q(c, x, y, w, h, col);
      if (pass) for (let k = 0; k < 5; k++) q(c, x + 8 + (k % 3) * 16, y + 14 + Math.floor(k / 3) * 26, 7, 11, 'rgba(255,240,200,0.20)');
    }
  }
  // sound barrier and road deck
  q(c, 0, 352, 1600, 26, '#6f7c86'); q(c, 0, 378, 1600, 92, 'rgba(120,135,146,0.85)');
  for (let x = 60; x < 1600; x += 120) q(c, x, 378, 4, 92, 'rgba(60,72,82,0.35)');
  q(c, 0, 470, 1600, 430, lg(c, 0, 470, 0, 900, [[0, '#4a525a'], [0.5, '#3a424a'], [1, '#262d34']]));
  q(c, 0, 470, 1600, 12, '#737b82');
  // three lanes of morning traffic, side view
  const lanes = [[566, 0.78, 1], [664, 0.92, -1], [776, 1.08, 1]];
  for (const ln of lanes) {
    const ly = ln[0], sc = ln[1], dir = ln[2];
    q(c, 0, ly - 40 * sc, 1600, 96 * sc, 'rgba(30,36,42,0.28)');
    for (let x = 40; x < 1600; x += 196) q(c, x + rnd() * 30, ly + 34 * sc, 92, 7 * sc, 'rgba(235,235,220,0.5)');
    let x = -40 + rnd() * 60;
    while (x < 1700) {
      const kind = rnd();
      const len = (kind < 0.15 ? 240 : kind < 0.5 ? 150 : 126) * sc;
      if (kind < 0.15) drawBus(c, x, ly, sc, dir, rnd); else drawCar(c, x, ly, len, sc, dir, rnd);
      x += len + (24 + rnd() * 84) * sc;
    }
  }
  // sign gantry
  q(c, 130, 250, 12, 240, '#4c555d'); q(c, 1480, 240, 12, 250, '#4c555d'); q(c, 130, 262, 1362, 12, '#4c555d');
  q(c, 360, 286, 300, 104, '#1f5a48'); q(c, 360, 286, 300, 6, '#d8d8ce'); q(c, 380, 310, 180, 12, 'rgba(240,240,230,0.8)'); q(c, 380, 336, 120, 10, 'rgba(240,240,230,0.55)');
  q(c, 690, 286, 220, 104, '#1f5a48'); q(c, 710, 310, 150, 12, 'rgba(240,240,230,0.8)'); q(c, 710, 336, 90, 10, 'rgba(240,240,230,0.55)');
  for (const px of [120, 620, 1200]) { q(c, px, 300, 8, 190, '#5a636b'); q(c, px - 34, 296, 76, 8, '#5a636b'); }
  vig(c, 1600, 900, 0.42); grain(c, rnd, 1600, 900, 700, 0.06, 0.09);
}
function sRadar(c, rnd) {
  q(c, 0, 0, 1600, 900, '#071018');
  q(c, 0, 0, 1600, 900, rg(c, 800, 450, 60, 800, 450, 760, [[0, '#0e2230'], [0.6, '#0a1620'], [1, '#050b11']]));
  // coastline
  const land = [[150, 190], [430, 150], [610, 230], [690, 330], [840, 360], [930, 300], [1120, 330], [1230, 420], [1330, 520], [1380, 640], [1290, 730], [1120, 700], [1020, 610], [880, 640], [800, 560], [680, 600], [560, 700], [420, 690], [360, 560], [240, 520], [210, 380]];
  c.beginPath(); c.moveTo(land[0][0], land[0][1]); for (let i = 1; i < land.length; i++) { const a = land[i - 1], b = land[i]; c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } c.closePath();
  c.fillStyle = 'rgba(46,84,88,0.55)'; c.fill(); c.strokeStyle = 'rgba(130,190,190,0.4)'; c.lineWidth = 3; c.stroke();
  c.strokeStyle = 'rgba(120,170,190,0.16)'; c.lineWidth = 2;
  for (let x = 100; x < 1600; x += 100) { c.beginPath(); c.moveTo(x, 60); c.lineTo(x, 840); c.stroke(); }
  for (let y = 100; y < 900; y += 100) { c.beginPath(); c.moveTo(60, y); c.lineTo(1540, y); c.stroke(); }
  // radar rings + sweep
  const rx = 1010, ry = 460;
  c.strokeStyle = 'rgba(140,200,210,0.34)'; c.lineWidth = 3;
  for (let r = 120; r <= 480; r += 120) { c.beginPath(); c.arc(rx, ry, r, 0, TAU); c.stroke(); }
  c.beginPath(); c.moveTo(rx - 520, ry); c.lineTo(rx + 520, ry); c.moveTo(rx, ry - 440); c.lineTo(rx, ry + 440); c.stroke();
  c.save(); c.beginPath(); c.arc(rx, ry, 470, 0, TAU); c.clip();
  for (let i = 0; i < 26; i++) {
    const a0 = -0.5 - i * 0.028, a1 = -0.5 - (i + 1) * 0.028;
    c.fillStyle = 'rgba(120,210,170,' + (0.028 * (26 - i) / 26).toFixed(3) + ')';
    c.beginPath(); c.moveTo(rx, ry); c.arc(rx, ry, 470, a0, a1); c.closePath(); c.fill();
  }
  c.restore();
  line(c, rx, ry, rx + Math.cos(-0.5) * 470, ry + Math.sin(-0.5) * 470, 'rgba(170,240,200,0.6)', 3);
  // precipitation cells
  const blob = (bx, by, rad, level) => {
    const cols = level >= 3 ? ['rgba(60,150,110,0.45)', 'rgba(120,190,90,0.5)', 'rgba(225,205,80,0.72)', 'rgba(235,140,50,0.78)'] : ['rgba(50,130,120,0.35)', 'rgba(80,170,110,0.45)', 'rgba(150,200,90,0.55)'];
    for (let i = 0; i < 9; i++) { const a = rnd() * TAU, d = rnd() * rad * 0.55; circle(c, bx + Math.cos(a) * d, by + Math.sin(a) * d, rad * (0.3 + rnd() * 0.45) * (0.5 + i / 14), cols[Math.min(cols.length - 1, Math.floor(i / 3))]); }
  };
  blob(560, 360, 110, 1); blob(720, 470, 80, 2); blob(470, 250, 60, 1); blob(980, 330, 96, 3); blob(1080, 560, 70, 2); blob(860, 640, 60, 1); blob(1240, 420, 64, 2);
  // range legend blocks + station dots
  for (let i = 0; i < 14; i++) q(c, 110 + i * 30, 812, 20, 14, 'rgba(140,200,210,' + (0.2 + i * 0.045) + ')');
  q(c, 110, 838, 410, 3, 'rgba(140,200,210,0.4)');
  for (const d of [[430, 420], [640, 330], [800, 560], [1120, 480], [960, 250], [590, 590]]) { circle(c, d[0], d[1], 8, 'rgba(190,230,235,0.65)'); circle(c, d[0], d[1], 3, '#0b1620'); }
  vig(c, 1600, 900, 0.5); grain(c, rnd, 1600, 900, 500, 0.04, 0.08);
}
function drawShip(c, x, y, sc) {
  poly(c, [[x, y], [x + 420 * sc, y], [x + 390 * sc, y + 58 * sc], [x + 30 * sc, y + 58 * sc]], '#2a3038');
  poly(c, [[x + 360 * sc, y - 46 * sc], [x + 425 * sc, y - 46 * sc], [x + 410 * sc, y], [x + 352 * sc, y]], '#d6d3c8');
  q(c, x + 372 * sc, y - 78 * sc, 34 * sc, 34 * sc, '#cfccc0'); q(c, x + 380 * sc, y - 70 * sc, 18 * sc, 10 * sc, '#26323c');
  const cc = ['#7c3a30', '#2f4f66', '#6c6448', '#3c5e50', '#8a6a3c'];
  for (let col = 0; col < 7; col++) for (let row = 0; row < 3; row++) q(c, x + (30 + col * 40) * sc, y - (18 + row * 22) * sc, 36 * sc, 18 * sc, cc[(col + row * 2) % cc.length]);
}
function drawCrane(c, x, baseY, sc) {
  const col = '#b5552e', topY = baseY - 430 * sc;
  q(c, x, topY + 60 * sc, 18 * sc, (baseY - topY - 60 * sc), col); q(c, x + 110 * sc, topY + 60 * sc, 18 * sc, (baseY - topY - 60 * sc), col);
  q(c, x - 26 * sc, baseY - 26 * sc, 60 * sc, 26 * sc, '#2e3338'); q(c, x + 96 * sc, baseY - 26 * sc, 60 * sc, 26 * sc, '#2e3338');
  for (let i = 0; i < 3; i++) { const yy = topY + (120 + i * 95) * sc; line(c, x + 8 * sc, yy, x + 120 * sc, yy + 70 * sc, 'rgba(181,85,46,0.9)', 7 * sc); line(c, x + 120 * sc, yy, x + 8 * sc, yy + 70 * sc, 'rgba(181,85,46,0.9)', 7 * sc); }
  q(c, x - 190 * sc, topY + 30 * sc, 470 * sc, 16 * sc, col); q(c, x - 170 * sc, topY, 420 * sc, 10 * sc, '#c96a3c');
  for (let i = 0; i < 9; i++) { const bx = x - 170 * sc + i * 46 * sc; line(c, bx, topY + 6 * sc, bx + 23 * sc, topY + 32 * sc, 'rgba(150,70,40,0.95)', 5 * sc); line(c, bx + 23 * sc, topY + 6 * sc, bx + 46 * sc, topY + 32 * sc, 'rgba(150,70,40,0.95)', 5 * sc); }
  q(c, x - 8 * sc, topY - 44 * sc, 44 * sc, 96 * sc, '#a54c2a'); q(c, x - 2 * sc, topY - 34 * sc, 32 * sc, 22 * sc, '#d8d5ca');
  q(c, x + 8 * sc, topY - 96 * sc, 10 * sc, 58 * sc, '#c96a3c');
  line(c, x + 14 * sc, topY - 92 * sc, x - 186 * sc, topY + 4 * sc, 'rgba(60,60,62,0.8)', 3 * sc);
  line(c, x + 14 * sc, topY - 92 * sc, x + 250 * sc, topY + 26 * sc, 'rgba(60,60,62,0.8)', 3 * sc);
  q(c, x - 120 * sc, topY + 44 * sc, 34 * sc, 12 * sc, '#2f3439');
  line(c, x - 108 * sc, topY + 56 * sc, x - 108 * sc, topY + 150 * sc, 'rgba(40,44,48,0.9)', 4 * sc); line(c, x - 94 * sc, topY + 56 * sc, x - 94 * sc, topY + 150 * sc, 'rgba(40,44,48,0.9)', 4 * sc);
  q(c, x - 138 * sc, topY + 150 * sc, 76 * sc, 12 * sc, '#d0a53a'); q(c, x - 134 * sc, topY + 162 * sc, 68 * sc, 34 * sc, '#2f4f66');
}
function sPort(c, rnd) {
  q(c, 0, 0, 1600, 560, lg(c, 0, 0, 0, 560, [[0, '#6f7d8c'], [0.5, '#a49a8e'], [0.82, '#cfa983'], [1, '#d8b38a']]));
  circle(c, 380, 470, 92, 'rgba(246,212,160,0.5)');
  for (let i = 0; i < 8; i++) ell(c, rnd() * 1600, 80 + rnd() * 220, 180 + rnd() * 160, 22 + rnd() * 16, 'rgba(90,100,112,0.25)');
  poly(c, [[0, 470], [200, 430], [430, 455], [700, 420], [1000, 460], [1300, 430], [1600, 462], [1600, 520], [0, 520]], '#5d6b78');
  q(c, 0, 508, 1600, 190, lg(c, 0, 508, 0, 700, [[0, '#5f7486'], [0.4, '#44596c'], [1, '#2b3c4c']]));
  for (let i = 0; i < 70; i++) q(c, rnd() * 1600, 520 + rnd() * 150, 30 + rnd() * 80, 3, 'rgba(220,225,225,0.12)');
  drawShip(c, 150, 520, 1.0);
  q(c, 0, 672, 1600, 228, '#4a4f55'); q(c, 0, 672, 1600, 10, '#7c8389'); for (let x = 0; x < 1600; x += 200) q(c, x, 682, 2, 218, 'rgba(0,0,0,0.18)');
  const ccols = ['#7c3a30', '#2f4f66', '#6c6448', '#3c5e50', '#8a6a3c', '#565c62', '#8b4a34'];
  const stack = (sx, sy, cols, rows) => {
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const cx = sx + k * 92, cy = sy - r * 44;
      q(c, cx, cy, 86, 40, ccols[Math.floor(rnd() * ccols.length)]); q(c, cx + 4, cy + 4, 78, 4, 'rgba(255,255,255,0.10)');
      for (let j = 0; j < 5; j++) q(c, cx + 10 + j * 16, cy + 12, 3, 24, 'rgba(0,0,0,0.22)');
    }
  };
  stack(760, 640, 4, 3); stack(1160, 640, 3, 4); stack(980, 640, 2, 2);
  drawCrane(c, 520, 660, 1.0); drawCrane(c, 1010, 660, 0.92);
  rr(c, 240, 600, 150, 52, 6); c.fillStyle = '#8b9096'; c.fill(); q(c, 240, 628, 150, 24, '#2f4f66'); circle(c, 275, 654, 15, '#15191d'); circle(c, 360, 654, 15, '#15191d'); q(c, 228, 600, 22, 40, '#3a4046');
  for (let x = 80; x < 1600; x += 180) { q(c, x, 652, 14, 26, '#c9a43a'); q(c, x, 656, 14, 6, '#2a2c2f'); }
  for (let i = 0; i < 9; i++) { const gx = 500 + rnd() * 1000, gy = 120 + rnd() * 200; c.strokeStyle = 'rgba(40,45,52,0.55)'; c.lineWidth = 3; c.beginPath(); c.moveTo(gx - 14, gy); c.quadraticCurveTo(gx - 6, gy - 8, gx, gy); c.quadraticCurveTo(gx + 6, gy - 8, gx + 14, gy); c.stroke(); }
  vig(c, 1600, 900, 0.4); grain(c, rnd, 1600, 900, 650, 0.06, 0.09);
}
function sPress(c, rnd) {
  q(c, 0, 0, 1600, 900, '#121a22');
  q(c, 0, 0, 1600, 640, lg(c, 0, 0, 0, 640, [[0, '#233242'], [0.6, '#1b2836'], [1, '#131c26']]));
  for (let x = 0; x < 1600; x += 200) q(c, x, 0, 2, 640, 'rgba(180,205,225,0.08)');
  q(c, 0, 560, 1600, 80, '#3c2e24'); q(c, 0, 560, 1600, 6, 'rgba(230,200,160,0.2)');
  q(c, 0, 640, 1600, 260, lg(c, 0, 640, 0, 900, [[0, '#242a30'], [1, '#101418']]));
  // backdrop seal (rings + skyline motif)
  circle(c, 800, 290, 150, '#16283c'); c.strokeStyle = 'rgba(196,170,110,0.55)'; c.lineWidth = 8; c.beginPath(); c.arc(800, 290, 150, 0, TAU); c.stroke(); c.beginPath(); c.arc(800, 290, 112, 0, TAU); c.stroke();
  for (let i = 0; i < 7; i++) q(c, 728 + i * 22, 340 - (i % 3) * 26 - 44, 14, 90 + (i % 3) * 26, 'rgba(196,170,110,0.6)');
  // flags on poles
  for (const fx of [250, 1350]) {
    q(c, fx, 170, 9, 420, '#8f7a52'); circle(c, fx + 4, 164, 12, 'rgba(200,170,100,0.75)');
    c.fillStyle = fx < 800 ? '#8a2a26' : '#25456b'; c.beginPath(); c.moveTo(fx + 9, 190); c.quadraticCurveTo(fx + 96, 210, fx + 168, 190); c.lineTo(fx + 168, 330); c.quadraticCurveTo(fx + 96, 340, fx + 9, 320); c.closePath(); c.fill();
    q(c, fx + 60, 236, 44, 18, 'rgba(235,232,220,0.35)');
  }
  // podium + microphones + speaker silhouette (backlit, no face detail)
  const px = 780, py = 640;
  q(c, px, py - 236, 264, 30, '#5a4634'); q(c, px + 18, py - 206, 228, 210, '#3f3025'); q(c, px + 18, py - 206, 228, 8, 'rgba(240,215,175,0.22)'); q(c, px + 92, py - 120, 80, 74, 'rgba(200,170,110,0.5)');
  figure(c, 912, py, 330, '#0c1117', { stride: 0.06, arm: 0.1 });
  for (const m of [[840, -18], [880, -6], [930, 8], [966, 20]]) { line(c, px + 132, py - 240, m[0], py - 318, '#1b1d20', 5); ell(c, m[0] + m[1] * 0.4, py - 324, 11, 17, '#26292d', m[1] * 0.03); ell(c, m[0] + m[1] * 0.4, py - 326, 7, 10, '#3a3f45'); }
  // TV camera + operator on the right
  q(c, 1380, 560, 96, 74, '#15191d'); rr(c, 1450, 520, 96, 52, 6); c.fillStyle = '#1c2228'; c.fill(); circle(c, 1452, 548, 30, '#101418'); circle(c, 1452, 548, 16, '#2a3540');
  q(c, 1470, 600, 12, 130, '#15191d'); q(c, 1500, 600, 12, 130, '#15191d'); q(c, 1440, 720, 100, 10, '#15191d');
  figure(c, 1418, 830, 300, '#0d1218', { stride: 0.06, arm: 0.12 });
  // reporters from behind in the foreground
  for (const r of [[180, 890, 330], [420, 900, 360], [650, 880, 320], [1010, 905, 350], [1220, 885, 300]]) {
    const rx = r[0], ry = r[1];
    rr(c, rx - 54, ry - 180, 108, 170, 16); c.fillStyle = '#1a2027'; c.fill();
    circle(c, rx, ry - 232, 40, '#0b1016'); rr(c, rx - 74, ry - 196, 148, 110, 40); c.fillStyle = '#0b1016'; c.fill();
  }
  q(c, 0, 0, 1600, 900, rg(c, 880, 250, 60, 880, 300, 720, [[0, 'rgba(210,220,225,0.14)'], [1, 'rgba(210,220,225,0)']]));
  vig(c, 1600, 900, 0.5); grain(c, rnd, 1600, 900, 650, 0.05, 0.10);
}
function sCouncil(c, rnd) {
  q(c, 0, 0, 1600, 900, '#1a1a1d');
  q(c, 0, 0, 1600, 520, lg(c, 0, 0, 0, 520, [[0, '#3a3229'], [1, '#221d18']]));
  // tall windows with pale daylight and soft shafts
  for (let i = 0; i < 5; i++) {
    const wx = 110 + i * 290, ww = 170, wy = 60, wh = 330;
    q(c, wx - 10, wy - 10, ww + 20, wh + 20, '#4a3d30');
    q(c, wx, wy, ww, wh, lg(c, 0, wy, 0, wy + wh, [[0, '#b9c4c6'], [0.6, '#8fa1a8'], [1, '#67787f']]));
    q(c, wx + ww / 2 - 4, wy, 8, wh, '#4a3d30'); q(c, wx, wy + wh * 0.45, ww, 8, '#4a3d30');
    poly(c, [[wx, wy + wh], [wx + ww, wy + wh], [wx + ww + 150, 900], [wx - 60, 900]], lg(c, wx, wy, wx + ww, wy + wh + 300, [[0, 'rgba(220,225,210,0.16)'], [1, 'rgba(220,225,210,0)']]));
  }
  q(c, 0, 430, 1600, 90, '#3a2c20'); q(c, 0, 430, 1600, 6, 'rgba(235,200,150,0.2)');
  for (const cx of [60, 1540]) { q(c, cx - 34, 0, 68, 560, '#4a3c30'); q(c, cx - 44, 540, 88, 24, '#5a4a3a'); }
  circle(c, 800, 190, 74, 'rgba(20,18,16,0.55)'); c.strokeStyle = 'rgba(190,160,110,0.4)'; c.lineWidth = 6; c.beginPath(); c.arc(800, 190, 58, 0, TAU); c.stroke();
  // tiered benches with seated members (back silhouettes)
  const rows = [[560, 1.0, '#5b4632'], [668, 1.12, '#4c3a2a'], [790, 1.26, '#3e3024']];
  for (let r = 0; r < rows.length; r++) {
    const ry = rows[r][0], sc = rows[r][1], col = rows[r][2];
    q(c, 0, ry, 1600, 30 * sc, col); q(c, 0, ry, 1600, 5, 'rgba(240,205,150,0.20)'); q(c, 0, ry + 30 * sc, 1600, 46 * sc, '#241c15');
    const n = 7 + r;
    for (let i = 0; i < n; i++) {
      const mx = 130 + (i + 0.5) * (1340 / n) + (rnd() - 0.5) * 26;
      rr(c, mx - 26 * sc, ry - 22 * sc, 52 * sc, 46 * sc, 8); c.fillStyle = '#1d1a18'; c.fill();
      rr(c, mx - 34 * sc, ry - 86 * sc, 68 * sc, 82 * sc, 22 * sc); c.fillStyle = '#14161a'; c.fill();
      circle(c, mx, ry - 98 * sc, 19 * sc, '#17191d');
      if (rnd() < 0.5) ell(c, mx, ry - 112 * sc, 22 * sc, 11 * sc, '#23262b');
      q(c, mx + 26 * sc, ry + 2, 30 * sc, 4 * sc, '#c9c4b6'); line(c, mx + 30 * sc, ry, mx + 34 * sc, ry - 22 * sc, '#17191d', 3 * sc);
      q(c, mx - 52 * sc, ry - 6 * sc, 16 * sc, 18 * sc, 'rgba(200,220,225,0.35)');
    }
  }
  q(c, 742, 560, 116, 200, '#5a4532'); q(c, 742, 560, 116, 8, 'rgba(240,205,150,0.25)'); circle(c, 800, 660, 34, 'rgba(200,170,110,0.5)');
  q(c, 0, 0, 1600, 900, rg(c, 800, 140, 40, 800, 300, 760, [[0, 'rgba(250,235,200,0.15)'], [1, 'rgba(250,235,200,0)']]));
  vig(c, 1600, 900, 0.52); grain(c, rnd, 1600, 900, 650, 0.05, 0.10);
}

/* ════════════════════════════════════════════════════════════════════
   PHASE 2 — CONTAINMENT & INVESTIGATION (Watch / developing story)
   ════════════════════════════════════════════════════════════════════ */
function drawCruiser(c, x, y, sc, lights) {
  // side view, facing right; y = ground line; lightbar at roof
  const L = 330 * sc, bodyTop = y - 74 * sc;
  ell(c, x + L * 0.5, y + 4 * sc, L * 0.54, 14 * sc, 'rgba(0,0,0,0.4)');
  // lower body
  rr(c, x, bodyTop, L, 70 * sc, 12 * sc); c.fillStyle = '#e4e2dc'; c.fill();
  q(c, x + 4 * sc, bodyTop + 22 * sc, L - 8 * sc, 46 * sc, '#15181c');
  // cabin
  c.fillStyle = '#e4e2dc'; c.beginPath(); c.moveTo(x + 62 * sc, bodyTop + 4 * sc); c.lineTo(x + 104 * sc, bodyTop - 46 * sc); c.lineTo(x + 232 * sc, bodyTop - 46 * sc); c.lineTo(x + 272 * sc, bodyTop + 4 * sc); c.closePath(); c.fill();
  q(c, x + 102 * sc, bodyTop - 38 * sc, 48 * sc, 34 * sc, '#1c2a36'); q(c, x + 158 * sc, bodyTop - 38 * sc, 48 * sc, 34 * sc, '#1c2a36');
  q(c, x + 212 * sc, bodyTop - 38 * sc, 40 * sc, 34 * sc, '#18242e');
  // door line, wheel arches, wheels
  line(c, x + 150 * sc, bodyTop + 2 * sc, x + 150 * sc, y - 6 * sc, 'rgba(0,0,0,0.4)', 3 * sc);
  circle(c, x + 76 * sc, y - 4 * sc, 38 * sc, '#0e1114'); circle(c, x + 256 * sc, y - 4 * sc, 38 * sc, '#0e1114');
  circle(c, x + 76 * sc, y - 4 * sc, 18 * sc, '#6a737b'); circle(c, x + 256 * sc, y - 4 * sc, 18 * sc, '#6a737b');
  circle(c, x + 76 * sc, y - 4 * sc, 6 * sc, '#1b1f23'); circle(c, x + 256 * sc, y - 4 * sc, 6 * sc, '#1b1f23');
  // push bar + headlight
  rr(c, x + L - 8 * sc, bodyTop + 30 * sc, 14 * sc, 40 * sc, 4 * sc); c.fillStyle = '#101316'; c.fill();
  q(c, x + L - 18 * sc, bodyTop + 20 * sc, 18 * sc, 12 * sc, '#f4e9be');
  poly(c, [[x + L - 6 * sc, bodyTop + 26 * sc], [x + L + 220 * sc, bodyTop - 30 * sc], [x + L + 260 * sc, bodyTop + 110 * sc], [x + L - 6 * sc, bodyTop + 40 * sc]], lg(c, x + L, 0, x + L + 250 * sc, 0, [[0, 'rgba(250,236,190,0.30)'], [1, 'rgba(250,236,190,0)']]));
  // lightbar
  const by = bodyTop - 54 * sc, bw = 92 * sc, bx = x + 120 * sc;
  rr(c, bx, by, bw, 16 * sc, 5 * sc); c.fillStyle = '#1a1e23'; c.fill();
  q(c, bx + 4 * sc, by - 3 * sc, bw * 0.44, 14 * sc, lights && lights[0] ? '#ff3b30' : '#7a1c1a');
  q(c, bx + bw * 0.5, by - 3 * sc, bw * 0.44, 14 * sc, lights && lights[1] ? '#2f7dff' : '#152a55');
  if (lights && lights[0]) {
    q(c, x - 200 * sc, by - 200 * sc, 420 * sc, 430 * sc, rg(c, bx + bw * 0.22, by + 4 * sc, 4 * sc, bx + bw * 0.22, by + 4 * sc, 250 * sc, [[0, 'rgba(255,70,55,0.55)'], [0.4, 'rgba(255,50,40,0.16)'], [1, 'rgba(255,50,40,0)']]));
    q(c, bx - 2 * sc, by - 2 * sc, bw * 0.46, 12 * sc, '#ffd2cc');
  }
  if (lights && lights[1]) {
    q(c, x + 10 * sc, by - 210 * sc, 500 * sc, 450 * sc, rg(c, bx + bw * 0.72, by + 4 * sc, 4 * sc, bx + bw * 0.72, by + 4 * sc, 260 * sc, [[0, 'rgba(70,130,255,0.50)'], [0.4, 'rgba(50,100,255,0.15)'], [1, 'rgba(50,100,255,0)']]));
    q(c, bx + bw * 0.5, by - 2 * sc, bw * 0.46, 12 * sc, '#cfe0ff');
  }
  // roof number panel + side stripe
  q(c, bx + 18 * sc, bodyTop - 72 * sc, 10 * sc, 18 * sc, '#1a1e23');
  q(c, x + 10 * sc, bodyTop + 2 * sc, L - 20 * sc, 10 * sc, '#1c3d66');
}
function drawHorse(c, x, y, sc) { // sawhorse barricade, y = ground
  const w = 250 * sc, h = 74 * sc;
  line(c, x, y, x + 22 * sc, y - h, '#8c8f92', 10 * sc); line(c, x + w, y, x + w - 22 * sc, y - h, '#8c8f92', 10 * sc);
  rr(c, x - 8 * sc, y - h - 12 * sc, w + 16 * sc, 20 * sc, 4 * sc); c.fillStyle = '#d9d7cf'; c.fill();
  for (let i = 0; i < 6; i++) poly(c, [[x + 6 * sc + i * 44 * sc, y - h - 12 * sc], [x + 26 * sc + i * 44 * sc, y - h - 12 * sc], [x + 18 * sc + i * 44 * sc, y - h + 8 * sc], [x - 2 * sc + i * 44 * sc, y - h + 8 * sc]], '#c23a2c');
  rr(c, x + 30 * sc, y - 38 * sc, w - 60 * sc, 10 * sc, 3); c.fillStyle = '#f1c232'; c.fill();
  ell(c, x + 30 * sc, y - 33 * sc, 16 * sc, 16 * sc, '#f1c232'); ell(c, x + w - 30 * sc, y - 33 * sc, 16 * sc, 16 * sc, '#f1c232');
}
function drawHazmat(c, x, gy, h, col, o) {
  o = o || {};
  const w = h * 0.24;
  const stride = (o.stride == null ? 0.14 : o.stride) * h;
  c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = h * 0.105;
  c.beginPath(); c.moveTo(x, gy - h * 0.44); c.lineTo(x - stride * 0.6, gy); c.stroke();
  c.beginPath(); c.moveTo(x, gy - h * 0.44); c.lineTo(x + stride * 0.6, gy); c.stroke();
  c.fillStyle = col; rr(c, x - w * 0.58, gy - h * 0.82, w * 1.16, h * 0.44, w * 0.34); c.fill();
  c.lineWidth = h * 0.088;
  c.beginPath(); c.moveTo(x - w * 0.5, gy - h * 0.76); c.lineTo(x - w * 0.9, gy - h * (0.48 - (o.arm || 0) * 0.3)); c.stroke();
  c.beginPath(); c.moveTo(x + w * 0.5, gy - h * 0.76); c.lineTo(x + w * 0.9, gy - h * 0.44); c.stroke();
  if (o.hood) {
    // sealed hood: yellow fabric with a dark round visor facing the walking direction
    const d = o.dir || 1;
    circle(c, x, gy - h * 0.925, h * 0.135, col);
    ell(c, x + d * h * 0.035, gy - h * 0.93, h * 0.088, h * 0.072, o.hood);
    ell(c, x + d * h * 0.02, gy - h * 0.955, h * 0.034, h * 0.016, 'rgba(225,240,245,0.35)', -0.3 * d);
    q(c, x - h * 0.06, gy - h * 0.84, h * 0.12, h * 0.03, 'rgba(20,26,30,0.55)');
  } else circle(c, x, gy - h * 0.92, h * 0.105, col);
  // reflective stripes
  q(c, x - w * 0.5, gy - h * 0.6, w, h * 0.035, 'rgba(230,240,230,0.55)'); q(c, x - w * 0.44, gy - h * 0.76, w * 0.88, h * 0.03, 'rgba(230,240,230,0.45)');
  if (o.tank) { rr(c, x + w * 0.5, gy - h * 0.72, w * 0.5, h * 0.2, 6); c.fillStyle = '#8b9094'; c.fill(); }
}
function sCruisers(c, rnd) {
  // dusk highway, two cruisers parked across at an angle closing the road
  q(c, 0, 0, 1600, 470, lg(c, 0, 0, 0, 470, [[0, '#1e2a3e'], [0.55, '#3b4660'], [0.85, '#7a5f68'], [1, '#a06c5a']]));
  for (let i = 0; i < 26; i++) {
    const w = 44 + rnd() * 60, h = 40 + rnd() * 110, x = i * 64 - 10, y = 440 - h;
    q(c, x, y, w, h, 'rgba(22,30,44,0.85)');
    if (rnd() < 0.5) q(c, x + 10, y + 12, 6, 8, 'rgba(250,220,150,0.5)');
  }
  poly(c, [[0, 420], [400, 360], [820, 400], [1240, 350], [1600, 386], [1600, 470], [0, 470]], '#1b2230');
  q(c, 0, 462, 1600, 438, lg(c, 0, 462, 0, 900, [[0, '#30363e'], [0.4, '#252b33'], [1, '#151a20']]));
  // converging lanes and shoulder lines
  for (const ln of [[-120, 340, 2500, 230], [420, 620, 1180, 640], [660, 660, 940, 660]]) {
    poly(c, [[ln[0], 900], [ln[2], 900], [ln[3] - 6, ln[1]], [ln[3] + 6, ln[1]]], 'rgba(225,220,200,0.30)');
  }
  q(c, 0, 462, 1600, 10, '#5c646c');
  // stalled traffic far left (dark shapes) + cones
  drawCar(c, 40, 560, 150, 0.8, 1, rnd); drawCar(c, 30, 640, 190, 1.0, 1, rnd);
  for (const k of [[560, 560, 0.7], [640, 590, 0.8], [740, 630, 0.92], [870, 680, 1.06], [1030, 740, 1.2]]) {
    const cx = k[0], cy = k[1], sc = k[2];
    poly(c, [[cx - 9 * sc, cy], [cx + 9 * sc, cy], [cx + 3 * sc, cy - 46 * sc], [cx - 3 * sc, cy - 46 * sc]], '#e0662a');
    q(c, cx - 5 * sc, cy - 32 * sc, 10 * sc, 9 * sc, '#eeeeea'); ell(c, cx, cy, 20 * sc, 5 * sc, 'rgba(0,0,0,0.4)');
  }
  // wet-road light pools under the cruisers
  q(c, 260, 520, 600, 260, rg(c, 520, 700, 10, 520, 700, 300, [[0, 'rgba(255,70,52,0.26)'], [1, 'rgba(255,70,52,0)']]));
  drawCruiser(c, 300, 742, 1.05, [true, false]);
  drawCruiser(c, 880, 668, 0.86, [false, true]);
  drawHorse(c, 640, 790, 1.2); drawHorse(c, 180, 862, 1.35);
  // officers in hi-vis vests directing traffic
  for (const o of [[1190, 790, 250], [1330, 838, 286], [700, 742, 210]]) {
    figure(c, o[0], o[1], o[2], '#10161d', { stride: 0.13, arm: 0.5, hat: true });
    q(c, o[0] - o[2] * 0.045, o[1] - o[2] * 0.78, o[2] * 0.09, o[2] * 0.26, 'rgba(215,230,70,0.9)');
    q(c, o[0] - o[2] * 0.045, o[1] - o[2] * 0.64, o[2] * 0.09, o[2] * 0.035, 'rgba(235,240,235,0.8)');
    ell(c, o[0] + o[2] * 0.11, o[1] - o[2] * 0.52, o[2] * 0.05, o[2] * 0.035, 'rgba(255,230,150,0.9)');
  }
  ell(c, 1100, 760, 120, 30, 'rgba(230,230,230,0.06)'); ell(c, 760, 720, 90, 22, 'rgba(230,230,230,0.05)');
  vig(c, 1600, 900, 0.5); grain(c, rnd, 1600, 900, 800, 0.06, 0.12);
}
function sRoadblock(c, rnd) {
  // night roadblock: barriers, patrol SUV, guard truck, floodlight, rain
  q(c, 0, 0, 1600, 560, lg(c, 0, 0, 0, 560, [[0, '#070c14'], [0.7, '#0e1622'], [1, '#152030']]));
  for (let i = 0; i < 18; i++) { const w = 50 + rnd() * 70, h = 60 + rnd() * 150, x = i * 92, y = 480 - h; q(c, x, y, w, h, '#0a111b'); }
  for (const b of [[130, 380], [420, 330], [900, 350], [1180, 300]]) { circle(c, b[0], b[1], 55, 'rgba(230,200,140,0.07)'); q(c, b[0] - 3, b[1] - 10, 6, 14, 'rgba(245,220,160,0.6)'); }
  q(c, 0, 520, 1600, 380, lg(c, 0, 520, 0, 900, [[0, '#1a222c'], [0.5, '#141b24'], [1, '#0b1017']]));
  q(c, 0, 520, 1600, 6, 'rgba(140,160,180,0.22)');
  // floodlight tower on the right, aimed left across the road
  const fx = 1300, fy = 760;
  q(c, fx - 4, fy - 380, 8, 380, '#2a3138'); line(c, fx, fy, fx - 90, fy, '#2a3138', 6); line(c, fx, fy, fx + 90, fy, '#2a3138', 6);
  q(c, fx - 60, fy - 430, 120, 58, '#1c2228'); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) q(c, fx - 52 + i * 36, fy - 424 + j * 26, 30, 20, '#fff3d2');
  poly(c, [[fx - 40, fy - 420], [fx - 40, fy - 382], [180, 900], [560, 900]], lg(c, fx, fy - 400, 400, 820, [[0, 'rgba(255,240,200,0.30)'], [0.6, 'rgba(255,236,190,0.10)'], [1, 'rgba(255,236,190,0)']]));
  ell(c, 420, 760, 360, 90, 'rgba(255,240,200,0.10)');
  // patrol SUV (rear 3/4, left) and guard truck (right)
  const suv = (x, y, sc) => {
    ell(c, x, y + 4 * sc, 210 * sc, 22 * sc, 'rgba(0,0,0,0.5)');
    rr(c, x - 170 * sc, y - 150 * sc, 340 * sc, 140 * sc, 18 * sc); c.fillStyle = '#20272f'; c.fill();
    rr(c, x - 140 * sc, y - 200 * sc, 280 * sc, 80 * sc, 22 * sc); c.fillStyle = '#e0dfd9'; c.fill();
    q(c, x - 110 * sc, y - 188 * sc, 220 * sc, 50 * sc, '#101920');
    q(c, x - 20 * sc, y - 150 * sc, 40 * sc, 8 * sc, '#2f7dff'); q(c, x - 90 * sc, y - 40 * sc, 180 * sc, 14 * sc, '#15181c');
    circle(c, x - 150 * sc, y - 14 * sc, 34 * sc, '#0c0f12'); circle(c, x + 150 * sc, y - 14 * sc, 34 * sc, '#0c0f12');
    q(c, x - 160 * sc, y - 110 * sc, 26 * sc, 12 * sc, '#e04a3a'); q(c, x + 134 * sc, y - 110 * sc, 26 * sc, 12 * sc, '#e04a3a');
    q(c, x - 128 * sc, y - 208 * sc, 60 * sc, 14 * sc, '#ff3b30'); q(c, x + 60 * sc, y - 208 * sc, 60 * sc, 14 * sc, '#2f7dff');
  };
  // light pools first, then the vehicle on top so the body stays crisp
  q(c, 40, 330, 600, 460, rg(c, 242, 512, 6, 242, 512, 280, [[0, 'rgba(255,70,55,0.5)'], [1, 'rgba(255,70,55,0)']]));
  q(c, 90, 300, 600, 500, rg(c, 430, 512, 6, 430, 512, 280, [[0, 'rgba(70,130,255,0.45)'], [1, 'rgba(70,130,255,0)']]));
  suv(340, 720, 1.0);
  // box truck with amber beacon
  const tx = 1180, ty = 760;
  ell(c, tx, ty + 8, 250, 26, 'rgba(0,0,0,0.5)');
  rr(c, tx - 210, ty - 250, 330, 236, 10); c.fillStyle = '#3c454d'; c.fill(); q(c, tx - 196, ty - 236, 302, 20, 'rgba(255,255,255,0.07)');
  rr(c, tx + 120, ty - 190, 100, 176, 14); c.fillStyle = '#4a545c'; c.fill(); q(c, tx + 148, ty - 168, 62, 54, '#16212b');
  circle(c, tx - 140, ty - 10, 38, '#0c0f12'); circle(c, tx + 170, ty - 10, 38, '#0c0f12');
  q(c, tx + 20, ty - 268, 60, 18, '#ffb52e'); q(c, tx - 120, ty - 460, 400, 500, rg(c, tx + 50, ty - 260, 8, tx + 50, ty - 260, 240, [[0, 'rgba(255,180,50,0.42)'], [1, 'rgba(255,180,50,0)']]));
  // jersey barriers across the foreground
  for (let i = 0; i < 6; i++) {
    const bx = -40 + i * 290, by = 742 + (i % 2) * 6;
    poly(c, [[bx, by + 110], [bx + 28, by], [bx + 246, by], [bx + 274, by + 110]], '#8d9296');
    poly(c, [[bx + 28, by], [bx + 246, by], [bx + 232, by + 26], [bx + 42, by + 26]], '#a9aeb1');
    q(c, bx + 70, by + 40, 62, 22, '#c9a43a'); q(c, bx + 150, by + 40, 62, 22, '#1c2024');
  }
  // guards + cordon tape
  for (const g of [[560, 720, 250], [860, 716, 240], [700, 792, 280]]) {
    figure(c, g[0], g[1], g[2], '#0c1218', { stride: 0.16, arm: 0.42, hat: true });
    q(c, g[0] + g[2] * 0.02, g[1] - g[2] * 0.72, g[2] * 0.07, g[2] * 0.3, 'rgba(60,74,88,0.9)');
  }
  c.strokeStyle = 'rgba(238,196,48,0.9)'; c.lineWidth = 16; c.beginPath(); c.moveTo(-20, 840); c.quadraticCurveTo(400, 790, 760, 852); c.quadraticCurveTo(1120, 900, 1620, 826); c.stroke();
  c.fillStyle = '#121418'; c.font = 'bold 15px sans-serif'; for (let i = 0; i < 18; i++) { const tx2 = 40 + i * 90, ty2 = 836 - Math.abs(Math.sin(i * 0.7)) * 30; q(c, tx2, ty2 - 10, 46, 15, '#121418'); }
  for (let i = 0; i < 150; i++) { const rx = rnd() * 1600, ry = rnd() * 900; line(c, rx, ry, rx - 8, ry + 34, 'rgba(210,225,240,0.13)', 2); }
  vig(c, 1600, 900, 0.55); grain(c, rnd, 1600, 900, 900, 0.06, 0.13);
}
function sBiolab(c, rnd) {
  // POV inside a high-containment lab: glass partition, PPE scientist, vials, monitor
  q(c, 0, 0, 1600, 900, '#0b1318');
  q(c, 0, 0, 1060, 900, lg(c, 0, 0, 0, 900, [[0, '#dfe8e6'], [0.5, '#b9c9cb'], [1, '#7d9298']]));
  q(c, 0, 640, 1060, 260, lg(c, 0, 640, 0, 900, [[0, '#566a72'], [1, '#2a3940']]));
  // ceiling light panels
  q(c, 120, 0, 260, 26, 'rgba(255,255,255,0.85)'); q(c, 610, 0, 260, 26, 'rgba(255,255,255,0.85)');
  // back wall: biosafety cabinet, warning placard, shelving
  q(c, 60, 150, 330, 380, '#93a4a8'); q(c, 84, 180, 282, 250, '#1c2a33'); q(c, 84, 180, 282, 10, 'rgba(255,255,255,0.25)'); q(c, 104, 210, 120, 8, 'rgba(160,220,230,0.4)'); q(c, 104, 228, 190, 6, 'rgba(160,220,230,0.25)');
  q(c, 60, 480, 330, 70, '#7c8d92'); for (let i = 0; i < 4; i++) q(c, 84 + i * 74, 496, 56, 40, '#2c3a42');
  poly(c, [[430, 196], [520, 196], [520, 286], [475, 316], [430, 286]], '#d8b133'); poly(c, [[440, 206], [510, 206], [510, 280], [475, 304], [440, 280]], '#181a1c');
  circle(c, 475, 246, 15, '#d8b133'); q(c, 470, 232, 10, 28, '#181a1c'); circle(c, 475, 244, 5, '#d8b133');
  // wall shelving with supply boxes
  q(c, 560, 120, 420, 12, '#7f9298'); q(c, 560, 260, 420, 12, '#7f9298');
  for (let i = 0; i < 7; i++) { q(c, 576 + i * 58, 68 + (i % 3) * 6, 46, 52 - (i % 3) * 6, i % 2 ? '#9fb4bd' : '#c7d2cf'); q(c, 582 + i * 58, 84 + (i % 3) * 6, 34, 8, 'rgba(40,60,70,0.4)'); }
  for (let i = 0; i < 5; i++) { q(c, 580 + i * 78, 210 + (i % 2) * 8, 62, 50 - (i % 2) * 8, i % 2 ? '#b9c4bb' : '#8aa2ad'); q(c, 592 + i * 78, 226 + (i % 2) * 8, 38, 7, 'rgba(40,60,70,0.4)'); }
  // scientist in PPE (seen three-quarter from the side/back, dark visor hides the face)
  const sx = 760, gy = 760;
  ell(c, sx, gy + 6, 130, 24, 'rgba(0,0,0,0.3)');
  c.fillStyle = '#d5e2df';
  c.beginPath(); c.moveTo(sx - 96, gy - 250); c.quadraticCurveTo(sx - 104, gy - 390, sx - 52, gy - 430); c.lineTo(sx + 56, gy - 430); c.quadraticCurveTo(sx + 112, gy - 388, sx + 104, gy - 250); c.quadraticCurveTo(sx + 20, gy - 224, sx - 96, gy - 250); c.closePath(); c.fill();
  c.fillStyle = 'rgba(90,120,128,0.35)'; c.beginPath(); c.moveTo(sx + 20, gy - 432); c.lineTo(sx + 56, gy - 430); c.quadraticCurveTo(sx + 112, gy - 388, sx + 104, gy - 250); c.lineTo(sx + 40, gy - 232); c.closePath(); c.fill();
  // legs (coverall)
  c.lineCap = 'round'; c.strokeStyle = '#c3d2cf'; c.lineWidth = 62;
  c.beginPath(); c.moveTo(sx - 36, gy - 262); c.lineTo(sx - 50, gy); c.stroke(); c.beginPath(); c.moveTo(sx + 36, gy - 262); c.lineTo(sx + 54, gy); c.stroke();
  ell(c, sx - 60, gy - 4, 44, 16, '#2b3438'); ell(c, sx + 66, gy - 4, 44, 16, '#2b3438');
  // hood + visor with hooded brow and face mask shape (no eyes)
  circle(c, sx - 10, gy - 486, 70, '#dbe6e3');
  ell(c, sx - 26, gy - 484, 48, 34, '#16232b', -0.08);
  c.fillStyle = 'rgba(190,225,235,0.18)'; ell(c, sx - 44, gy - 498, 20, 9, 'rgba(210,235,240,0.25)', -0.4);
  rr(c, sx - 46, gy - 448, 46, 26, 8); c.fillStyle = '#b9c9c6'; c.fill();
  // arm raised holding a pipette over the bench
  c.strokeStyle = '#d5e2df'; c.lineWidth = 54; c.lineCap = 'round';
  c.beginPath(); c.moveTo(sx - 70, gy - 390); c.lineTo(sx - 160, gy - 320); c.lineTo(sx - 236, gy - 372); c.stroke();
  ell(c, sx - 250, gy - 384, 26, 22, '#2d6fa0');
  line(c, sx - 266, gy - 392, sx - 296, gy - 436, '#e8eef0', 7); line(c, sx - 296, gy - 436, sx - 310, gy - 452, '#9fb0b8', 3);
  // glass partition with reflections and mullions
  q(c, 0, 0, 1060, 12, '#51656d'); q(c, 1046, 0, 14, 900, '#51656d'); q(c, 540, 0, 12, 900, '#3c4f57');
  poly(c, [[80, 0], [300, 0], [140, 900], [0, 900], [0, 560]], lg(c, 80, 0, 160, 900, [[0, 'rgba(255,255,255,0.16)'], [0.5, 'rgba(255,255,255,0.05)'], [1, 'rgba(255,255,255,0)']]));
  poly(c, [[760, 0], [830, 0], [640, 900], [560, 900]], 'rgba(255,255,255,0.07)');
  q(c, 0, 0, 1060, 900, 'rgba(120,170,180,0.06)');
  // monitor wall on the right: trace + counts + vial rack foreground
  q(c, 1060, 0, 540, 900, '#0d161c'); q(c, 1060, 0, 540, 640, lg(c, 0, 0, 540, 640, [[0, '#18262f'], [1, '#0d171e']]));
  q(c, 1100, 70, 460, 250, '#08141a'); q(c, 1100, 70, 460, 250, rg(c, 1330, 190, 20, 1330, 190, 300, [[0, 'rgba(60,140,150,0.25)'], [1, 'rgba(60,140,150,0)']]));
  q(c, 1100, 70, 460, 4, 'rgba(150,220,230,0.35)');
  for (let gx = 1120; gx < 1550; gx += 40) q(c, gx, 84, 2, 222, 'rgba(120,190,200,0.08)'); for (let gy2 = 96; gy2 < 316; gy2 += 36) q(c, 1104, gy2, 452, 2, 'rgba(120,190,200,0.08)');
  c.strokeStyle = '#7fd6c2'; c.lineWidth = 4; c.beginPath();
  let py = 190; for (let x = 1110; x < 1550; x += 6) { py += (rnd() - 0.5) * 16 + Math.sin(x * 0.05) * 6 - (py - 200) * 0.08; if (x === 1110) c.moveTo(x, py); else c.lineTo(x, py); } c.stroke();
  c.strokeStyle = 'rgba(230,190,90,0.8)'; c.lineWidth = 3; c.beginPath(); py = 260; for (let x = 1110; x < 1550; x += 6) { py += (rnd() - 0.5) * 8 - (py - 262) * 0.1; if (x === 1110) c.moveTo(x, py); else c.lineTo(x, py); } c.stroke();
  for (let i = 0; i < 4; i++) q(c, 1100 + i * 118, 346, 100, 70, '#0b1a21'); for (let i = 0; i < 3; i++) q(c, 1116 + i * 118, 364, 60 + (i % 2) * 16, 10, 'rgba(140,210,215,0.45)'); for (let i = 0; i < 3; i++) q(c, 1116 + i * 118, 386, 38, 8, 'rgba(140,210,215,0.28)');
  // foreground vial racks and petri dishes on the bench (out of focus shapes)
  q(c, 1060, 640, 540, 260, lg(c, 0, 640, 0, 900, [[0, '#2c3a40'], [1, '#11191e']]));
  for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) {
    const vx = 1110 + i * 62 + r * 16, vy = 700 + r * 60;
    rr(c, vx, vy, 26, 74, 8); c.fillStyle = 'rgba(170,205,215,0.32)'; c.fill(); q(c, vx + 3, vy + 26, 20, 44, 'rgba(160,90,110,0.75)'); rr(c, vx - 3, vy - 10, 32, 14, 4); c.fillStyle = '#9fb2ba'; c.fill();
  }
  for (let i = 0; i < 3; i++) { ell(c, 560 + i * 120, 830, 64, 22, 'rgba(190,215,220,0.25)'); ell(c, 560 + i * 120, 828, 40, 13, 'rgba(150,80,90,0.5)'); }
  vig(c, 1600, 900, 0.46); grain(c, rnd, 1600, 900, 700, 0.05, 0.08);
}
function sHazmat(c, rnd) {
  // night street: cordoned off, floodlit, suits moving through, stretcher under a sheet
  q(c, 0, 0, 1600, 560, lg(c, 0, 0, 0, 560, [[0, '#05090f'], [0.65, '#0c141d'], [1, '#16212c']]));
  for (let i = 0; i < 16; i++) { const w = 60 + rnd() * 80, h = 80 + rnd() * 190, x = i * 104, y = 480 - h; q(c, x, y, w, h, '#080f17'); if (rnd() < 0.45) q(c, x + 14, y + 18 + rnd() * 40, 10, 12, 'rgba(240,215,150,0.35)'); }
  q(c, 0, 512, 1600, 388, lg(c, 0, 512, 0, 900, [[0, '#1c2630'], [0.45, '#141c25'], [1, '#0a0f15']])); q(c, 0, 512, 1600, 5, 'rgba(130,160,190,0.2)');
  // box truck with amber beacon on the left
  const tx = 210, ty = 640;
  ell(c, tx, ty + 6, 230, 26, 'rgba(0,0,0,0.5)'); rr(c, tx - 190, ty - 220, 290, 200, 10); c.fillStyle = '#3a434b'; c.fill(); rr(c, tx + 100, ty - 170, 92, 150, 14); c.fillStyle = '#48525a'; c.fill(); q(c, tx + 126, ty - 150, 54, 46, '#14202a');
  circle(c, tx - 124, ty - 10, 34, '#0b0e11'); circle(c, tx + 150, ty - 10, 34, '#0b0e11'); q(c, tx + 10, ty - 236, 54, 16, '#ffb52e');
  q(c, tx - 120, ty - 400, 360, 440, rg(c, tx + 38, ty - 228, 8, tx + 38, ty - 228, 220, [[0, 'rgba(255,180,50,0.40)'], [1, 'rgba(255,180,50,0)']]));
  // floodlight tower on the right
  const fx = 1320, fy = 700; q(c, fx - 4, fy - 420, 8, 420, '#252d35'); line(c, fx, fy, fx - 100, fy, '#252d35', 6); line(c, fx, fy, fx + 100, fy, '#252d35', 6);
  q(c, fx - 66, fy - 474, 132, 60, '#191f25'); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) q(c, fx - 58 + i * 40, fy - 468 + j * 27, 32, 21, '#fff4d6');
  poly(c, [[fx - 30, fy - 462], [fx - 6, fy - 462], [500, 900], [60, 900]], lg(c, fx, fy - 460, 400, 860, [[0, 'rgba(255,244,214,0.26)'], [0.55, 'rgba(255,240,205,0.09)'], [1, 'rgba(255,240,205,0)']]));
  ell(c, 620, 770, 520, 110, 'rgba(255,242,214,0.10)');
  // mist
  ell(c, 700, 640, 560, 90, 'rgba(190,210,225,0.08)'); ell(c, 1100, 700, 420, 70, 'rgba(190,210,225,0.07)');
  // stretcher with a white sheet body, mid-left on the lit ground
  const bx = 640, by = 760;
  ell(c, bx + 4, by + 30, 230, 28, 'rgba(0,0,0,0.45)');
  q(c, bx - 180, by - 22, 360, 14, '#6c757c'); line(c, bx - 150, by - 8, bx - 170, by + 30, '#3a4249', 8); line(c, bx + 150, by - 8, bx + 176, by + 30, '#3a4249', 8); circle(c, bx - 170, by + 34, 14, '#111518'); circle(c, bx + 176, by + 34, 14, '#111518');
  c.beginPath(); c.moveTo(bx - 176, by - 20); c.quadraticCurveTo(bx - 150, by - 86, bx - 50, by - 72); c.quadraticCurveTo(bx + 40, by - 96, bx + 110, by - 60); c.quadraticCurveTo(bx + 168, by - 66, bx + 180, by - 22); c.closePath(); c.fillStyle = '#d4d6d0'; c.fill();
  c.fillStyle = 'rgba(70,90,110,0.30)'; c.beginPath(); c.moveTo(bx - 20, by - 88); c.quadraticCurveTo(bx + 60, by - 90, bx + 110, by - 60); c.quadraticCurveTo(bx + 168, by - 66, bx + 180, by - 22); c.lineTo(bx + 40, by - 20); c.closePath(); c.fill();
  poly(c, [[bx - 112, by - 74], [bx - 78, by - 84], [bx - 84, by - 20], [bx - 118, by - 20]], '#c9a43a');
  // hazmat figures: two at the stretcher, one carrying a tank, one further back
  drawHazmat(c, 1040, 800, 300, '#d2c84a', { hood: '#151d24', stride: 0.14, arm: 0.3, tank: true, dir: -1 });
  drawHazmat(c, 1180, 760, 250, '#c9bf3f', { hood: '#151d24', stride: 0.18, arm: 0.42, tank: true, dir: -1 });
  drawHazmat(c, 470, 712, 230, '#b9b23a', { hood: '#151d24', stride: 0.1, arm: 0.2, dir: 1 });
  drawHazmat(c, 300, 668, 190, '#a8a335', { hood: '#151d24', stride: 0.16, arm: 0.3, dir: 1 });
  // cones and yellow cordon tape foreground
  for (const k of [[760, 840, 1.3], [1010, 868, 1.4], [1320, 850, 1.3], [140, 860, 1.35]]) { const cx = k[0], cy = k[1], sc = k[2]; poly(c, [[cx - 12 * sc, cy], [cx + 12 * sc, cy], [cx + 4 * sc, cy - 56 * sc], [cx - 4 * sc, cy - 56 * sc]], '#e0662a'); q(c, cx - 7 * sc, cy - 40 * sc, 14 * sc, 10 * sc, '#eeeeea'); ell(c, cx, cy, 26 * sc, 6 * sc, 'rgba(0,0,0,0.45)'); }
  c.strokeStyle = '#e8c22e'; c.lineWidth = 20; c.beginPath(); c.moveTo(-20, 800); c.quadraticCurveTo(300, 866, 640, 892); c.stroke();
  c.beginPath(); c.moveTo(960, 890); c.quadraticCurveTo(1260, 880, 1620, 790); c.stroke();
  q(c, 60, 806, 86, 22, '#15181c'); q(c, 420, 870, 86, 22, '#15181c'); q(c, 1040, 896, 86, 22, '#15181c'); q(c, 1420, 842, 86, 22, '#15181c');
  for (let i = 0; i < 110; i++) { const rx = rnd() * 1600, ry = rnd() * 900; line(c, rx, ry, rx - 7, ry + 30, 'rgba(210,225,240,0.10)', 2); }
  vig(c, 1600, 900, 0.58); grain(c, rnd, 1600, 900, 900, 0.06, 0.13);
}

/* ════════════════════════════════════════════════════════════════════
   PHASE 3 — FULL COLLAPSE & CHAOS (Emergency / tier 3+)
   ════════════════════════════════════════════════════════════════════ */
function drawAPC(c, x, y, sc, col, lit) { // side view, facing right, y = ground
  const L = 470 * sc;
  ell(c, x + L * 0.5, y + 4 * sc, L * 0.54, 16 * sc, 'rgba(0,0,0,0.55)');
  // tracks
  rr(c, x + 10 * sc, y - 46 * sc, L - 20 * sc, 46 * sc, 23 * sc); c.fillStyle = '#121518'; c.fill();
  for (let i = 0; i < 6; i++) { circle(c, x + (58 + i * 70) * sc, y - 22 * sc, 16 * sc, '#262b30'); circle(c, x + (58 + i * 70) * sc, y - 22 * sc, 6 * sc, '#121518'); }
  // hull, sloped front
  c.fillStyle = col; c.beginPath(); c.moveTo(x + 16 * sc, y - 44 * sc); c.lineTo(x + 20 * sc, y - 120 * sc); c.lineTo(x + 360 * sc, y - 126 * sc); c.lineTo(x + L - 6 * sc, y - 92 * sc); c.lineTo(x + L - 6 * sc, y - 44 * sc); c.closePath(); c.fill();
  q(c, x + 20 * sc, y - 120 * sc, 340 * sc, 6 * sc, 'rgba(255,255,255,0.12)'); q(c, x + 16 * sc, y - 62 * sc, L - 22 * sc, 8 * sc, 'rgba(0,0,0,0.28)');
  // turret + barrel
  c.fillStyle = col; c.beginPath(); c.moveTo(x + 190 * sc, y - 126 * sc); c.lineTo(x + 204 * sc, y - 172 * sc); c.lineTo(x + 300 * sc, y - 172 * sc); c.lineTo(x + 318 * sc, y - 126 * sc); c.closePath(); c.fill();
  q(c, x + 300 * sc, y - 162 * sc, 170 * sc, 12 * sc, '#2a3036'); q(c, x + 452 * sc, y - 168 * sc, 24 * sc, 24 * sc, '#1c2126');
  q(c, x + 150 * sc, y - 110 * sc, 34 * sc, 14 * sc, '#0e1318'); q(c, x + 330 * sc, y - 112 * sc, 44 * sc, 14 * sc, '#0e1318');
  if (lit) {
    // muzzle flash + tracer streak
    const mx = x + 478 * sc, my = y - 156 * sc;
    q(c, mx - 120, my - 180, 800 * sc, 380 * sc, rg(c, mx, my, 4, mx + 200 * sc, my, 640 * sc, [[0, 'rgba(255,220,140,0.55)'], [0.4, 'rgba(255,170,70,0.16)'], [1, 'rgba(255,150,60,0)']]));
    poly(c, [[mx - 6 * sc, my - 10 * sc], [mx + 74 * sc, my - 40 * sc], [mx + 40 * sc, my - 2 * sc], [mx + 96 * sc, my + 20 * sc], [mx + 22 * sc, my + 14 * sc], [mx - 6 * sc, my + 10 * sc]], '#ffe2a0');
    poly(c, [[mx + 10 * sc, my - 4 * sc], [mx + 50 * sc, my - 18 * sc], [mx + 34 * sc, my + 2 * sc]], '#fff7e0');
    line(c, mx + 40 * sc, my - 12 * sc, mx + 600 * sc, my - 190 * sc, 'rgba(255,214,130,0.45)', 5 * sc); line(c, mx + 40 * sc, my + 4 * sc, mx + 520 * sc, my - 60 * sc, 'rgba(255,214,130,0.32)', 4 * sc);
    q(c, x - 200 * sc, y - 420 * sc, 900 * sc, 520 * sc, rg(c, mx, my, 10, mx, my, 360 * sc, [[0, 'rgba(255,190,90,0.24)'], [1, 'rgba(255,170,70,0)']]));
  }
}
function drawShooter(c, x, gy, h, dir, flash) { // crouched soldier silhouette aiming a rifle, dir = 1 right / -1 left
  const col = '#0a0e13';
  c.save(); c.translate(x, gy); c.scale(dir, 1);
  c.fillStyle = col; c.strokeStyle = col; c.lineCap = 'round';
  // legs (kneeling)
  c.lineWidth = h * 0.105; c.beginPath(); c.moveTo(-h * 0.02, -h * 0.34); c.lineTo(-h * 0.2, -h * 0.02); c.lineTo(-h * 0.3, 0); c.stroke();
  c.beginPath(); c.moveTo(h * 0.02, -h * 0.34); c.lineTo(h * 0.16, -h * 0.02); c.lineTo(h * 0.02, 0); c.stroke();
  // torso leaning forward
  c.beginPath(); c.moveTo(-h * 0.16, -h * 0.3); c.quadraticCurveTo(-h * 0.2, -h * 0.62, -h * 0.04, -h * 0.72); c.lineTo(h * 0.12, -h * 0.68); c.quadraticCurveTo(h * 0.14, -h * 0.5, h * 0.12, -h * 0.3); c.closePath(); c.fill();
  // helmet
  circle(c, h * 0.05, -h * 0.79, h * 0.085, col); ell(c, h * 0.08, -h * 0.81, h * 0.11, h * 0.058, col);
  // arms + rifle (level, aimed)
  c.lineWidth = h * 0.058; c.beginPath(); c.moveTo(h * 0.06, -h * 0.62); c.lineTo(h * 0.28, -h * 0.56); c.stroke();
  c.beginPath(); c.moveTo(-h * 0.02, -h * 0.56); c.lineTo(h * 0.44, -h * 0.58); c.stroke();
  q(c, h * 0.14, -h * 0.62, h * 0.56, h * 0.035, '#05080b'); q(c, h * 0.36, -h * 0.585, h * 0.06, h * 0.1, '#05080b'); rr(c, h * 0.2, -h * 0.68, h * 0.1, h * 0.05, 4); c.fillStyle = '#05080b'; c.fill();
  if (flash) {
    const mx = h * 0.74, my = -h * 0.6;
    poly(c, [[mx - 2, my - 7], [mx + h * 0.17, my - h * 0.085], [mx + h * 0.09, my - 1], [mx + h * 0.2, my + h * 0.045], [mx + h * 0.05, my + 5], [mx - 2, my + 7]], '#ffe0a0');
    poly(c, [[mx, my - 3], [mx + h * 0.09, my - 4], [mx + h * 0.07, my + 1], [mx, my + 3]], '#fff8e6');
    line(c, mx + h * 0.1, my, mx + h * 1.9, my - h * 0.16, 'rgba(255,214,130,0.42)', Math.max(2, h * 0.014));
  }
  c.restore();
}
function drawHeli(c, x, y, sc, flip) { // y = body centre
  c.save(); c.translate(x, y); c.scale(flip ? -sc : sc, sc);
  const col = '#0a0e13';
  rr(c, -90, -22, 150, 50, 24); c.fillStyle = col; c.fill();
  poly(c, [[-70, -12], [-40, -44], [40, -44], [70, -12]], col); q(c, 46, -16, 26, 20, '#1c2a35');
  poly(c, [[50, -14], [170, -8], [170, 6], [60, 18]], col); poly(c, [[150, -8], [178, -44], [188, -44], [176, 4]], col);
  q(c, -74, 26, 130, 7, col); line(c, -50, 33, -60, 44, col, 5); line(c, 36, 33, 44, 44, col, 5);
  q(c, -40, 44, 120, 5, col);
  line(c, 0, -44, 0, -58, col, 6); line(c, -150, -58, 150, -58, col, 5); line(c, 0, -52, -120, -54, col, 3); line(c, 0, -52, 120, -54, col, 3);
  c.restore();
  // searchlight cone pointing down-forward
  const d = flip ? -1 : 1;
  poly(c, [[x + d * 50 * sc, y + 8 * sc], [x + d * 50 * sc, y + 24 * sc], [x + d * 420 * sc, y + 420 * sc], [x + d * 160 * sc, y + 420 * sc]], lg(c, x + d * 60 * sc, y + 20 * sc, x + d * 300 * sc, y + 400 * sc, [[0, 'rgba(255,245,210,0.30)'], [0.6, 'rgba(255,240,200,0.10)'], [1, 'rgba(255,240,200,0)']]));
  circle(c, x + d * 52 * sc, y + 14 * sc, 9 * sc, 'rgba(255,248,225,0.9)');
}
function sMilitary(c, rnd) {
  // ruined skyline at dusk, orange smoke, APCs, sandbags, soldiers firing in smoke
  q(c, 0, 0, 1600, 620, lg(c, 0, 0, 0, 620, [[0, '#120f14'], [0.45, '#3a1c1a'], [0.78, '#8a3a20'], [1, '#c4652a']]));
  for (let i = 0; i < 22; i++) {
    const w = 56 + rnd() * 70, h = 90 + rnd() * 280, x = i * 76 - 20, y = 560 - h;
    q(c, x, y, w, h + 60, '#120d10');
    if (rnd() < 0.5) { poly(c, [[x, y], [x + w * 0.5, y - 26], [x + w * 0.7, y + 4], [x + w, y - 8], [x + w, y], [x, y]], '#120d10'); }
    for (let k = 0; k < 5; k++) if (rnd() < 0.35) q(c, x + 8 + rnd() * (w - 22), y + 16 + rnd() * (h - 30), 9, 12, rnd() < 0.4 ? 'rgba(255,150,60,0.55)' : 'rgba(255,190,110,0.16)');
  }
  q(c, 0, 560, 1600, 340, lg(c, 0, 560, 0, 900, [[0, '#2c2322'], [0.4, '#1d1819'], [1, '#0c0b0e']])); q(c, 0, 560, 1600, 6, 'rgba(255,160,90,0.18)');
  // smoke columns and fire glow at horizon
  for (let i = 0; i < 9; i++) { const sx = 150 + i * 170 + rnd() * 60; ell(c, sx, 400 - rnd() * 160, 110 + rnd() * 90, 60 + rnd() * 50, 'rgba(22,16,16,0.62)'); ell(c, sx + 30, 250 - rnd() * 120, 130 + rnd() * 100, 70 + rnd() * 50, 'rgba(26,18,18,0.45)'); }
  q(c, 0, 430, 1600, 220, lg(c, 0, 430, 0, 650, [[0, 'rgba(255,120,40,0)'], [0.6, 'rgba(255,130,50,0.22)'], [1, 'rgba(255,120,40,0)']]));
  // far APC silhouette
  drawAPC(c, 1090, 612, 0.78, '#161213', false);
  // orange signal smoke mid-ground
  ell(c, 620, 560, 150, 80, 'rgba(230,120,50,0.30)'); ell(c, 760, 520, 130, 70, 'rgba(230,130,60,0.22)'); ell(c, 520, 500, 110, 56, 'rgba(210,110,50,0.16)');
  // sandbag wall in the foreground-left
  for (let r = 0; r < 3; r++) for (let i = 0; i < 8 - r; i++) {
    const bx = 40 + i * 78 + r * 38, by = 742 - r * 44;
    ell(c, bx + 36, by, 44, 25, '#3b332a'); ell(c, bx + 36, by - 5, 40, 20, '#4d4236'); q(c, bx + 10, by - 2, 54, 5, 'rgba(0,0,0,0.25)');
  }
  // APCs main
  drawAPC(c, 900, 774, 1.0, '#1d2226', true);
  drawAPC(c, -40, 700, 0.62, '#15181b', false);
  // muzzle flashes from soldiers on the right behind the sandbags + pointing soldier
  drawShooter(c, 520, 852, 300, 1, true, rnd);
  drawShooter(c, 720, 840, 270, 1, true, rnd);
  drawShooter(c, 1290, 830, 280, -1, true, rnd);
  figure(c, 1480, 858, 310, '#090c10', { stride: 0.16, arm: 0.7, hat: true });
  // tracers crossing in smoke
  for (let i = 0; i < 6; i++) { const tx = 480 + rnd() * 700, ty = 420 + rnd() * 160; line(c, tx, ty, tx + 160 + rnd() * 140, ty - 60 - rnd() * 50, 'rgba(255,210,120,' + (0.22 + rnd() * 0.3) + ')', 3); }
  ell(c, 560, 640, 360, 120, 'rgba(30,22,20,0.36)'); ell(c, 1100, 700, 300, 90, 'rgba(24,18,18,0.35)');
  q(c, 0, 0, 1600, 900, rg(c, 900, 300, 100, 800, 400, 900, [[0, 'rgba(255,140,60,0.12)'], [1, 'rgba(255,140,60,0)']]));
  vig(c, 1600, 900, 0.58); grain(c, rnd, 1600, 900, 1100, 0.07, 0.15);
}
function sRiot(c, rnd) {
  // dusk burning street: dense crowd, overturned burning car, thick smoke over dark skyline
  q(c, 0, 0, 1600, 520, lg(c, 0, 0, 0, 520, [[0, '#100c10'], [0.5, '#3a1f1c'], [0.85, '#7e3a22'], [1, '#b8552a']]));
  for (let i = 0; i < 18; i++) { const w = 60 + rnd() * 70, h = 80 + rnd() * 240, x = i * 92, y = 470 - h; q(c, x, y, w, h + 50, '#120d10'); if (rnd() < 0.6) q(c, x + 12 + rnd() * (w - 30), y + 16 + rnd() * (h - 30), 8, 10, 'rgba(255,160,70,0.5)'); }
  // smoke plume rising and leaning right
  for (let i = 0; i < 14; i++) { const t = i / 13; ell(c, 560 + t * 300 + rnd() * 40, 420 - t * 400, 80 + t * 150, 50 + t * 70, 'rgba(16,12,13,' + (0.78 - t * 0.34).toFixed(2) + ')'); }
  ellipseSoft(c, 480, 470, 220, 100, 'rgba(255,130,50,0.25)');
  q(c, 0, 470, 1600, 430, lg(c, 0, 470, 0, 900, [[0, '#2a1f1e'], [0.35, '#1b1516'], [1, '#0c0a0c']])); q(c, 0, 470, 1600, 6, 'rgba(255,150,80,0.22)');
  // burning overturned car (wheels up) right-of-centre with flames
  const cx = 1010, cy = 640;
  ellipseSoft(c, cx, cy + 60, 240, 44, 'rgba(255,130,40,0.30)');
  rr(c, cx - 190, cy - 46, 390, 86, 16); c.fillStyle = '#161a1e'; c.fill();
  rr(c, cx - 130, cy + 36, 260, 58, 20); c.fillStyle = '#0f1317'; c.fill();
  circle(c, cx - 150, cy - 56, 40, '#090c0f'); circle(c, cx + 130, cy - 56, 40, '#090c0f'); circle(c, cx - 150, cy - 56, 16, '#2e353b'); circle(c, cx + 130, cy - 56, 16, '#2e353b');
  q(c, cx - 50, cy - 20, 120, 22, '#0b0f12');
  for (let i = 0; i < 5; i++) flame(c, cx - 130 + i * 68 + rnd() * 20, cy - 30, 86 + rnd() * 40, 120 + rnd() * 90, rnd, (rnd() - 0.4) * 0.3);
  // smaller distant fire left
  for (let i = 0; i < 3; i++) flame(c, 250 + i * 40, 560, 70, 90 + rnd() * 50, rnd, 0.1);
  // dense crowd silhouettes: far rows small, near rows larger, a few arms raised
  for (let row = 0; row < 5; row++) {
    const gy = 600 + row * 58, h = 84 + row * 46, n = 22 - row * 2, col = row < 2 ? 'rgba(16,12,14,0.86)' : '#0a080b';
    for (let i = 0; i < n; i++) {
      const px = 40 + i * (1520 / n) + (rnd() - 0.5) * 60 + (row % 2) * 20;
      if (px > 820 && px < 1220 && row < 3) continue;
      figure(c, px, gy, h * (0.9 + rnd() * 0.2), col, { stride: 0.1 + rnd() * 0.1, arm: rnd() < 0.3 ? 1.1 : 0.25 + rnd() * 0.4 });
    }
  }
  // embers
  for (let i = 0; i < 130; i++) { const ex = rnd() * 1600, ey = rnd() * 800, er = 1 + rnd() * 2.6; q(c, ex, ey, er, er, rnd() < 0.5 ? 'rgba(255,170,80,0.8)' : 'rgba(255,210,140,0.6)'); }
  q(c, 0, 0, 1600, 900, rg(c, 900, 560, 60, 860, 520, 760, [[0, 'rgba(255,130,50,0.24)'], [1, 'rgba(255,130,50,0)']]));
  vig(c, 1600, 900, 0.56); grain(c, rnd, 1600, 900, 1100, 0.07, 0.15);
}
function ellipseSoft(c, x, y, rx, ry, col) { ell(c, x, y, rx, ry, col); }

function sFirestorm(c, rnd) {
  // night city burning: dark red sky, smoke columns, burning skyline, two helicopters in fire-lit haze
  q(c, 0, 0, 1600, 680, lg(c, 0, 0, 0, 680, [[0, '#0c0709'], [0.4, '#2a1010'], [0.75, '#6e1f15'], [1, '#b8441e']]));
  // smoke columns
  for (let i = 0; i < 10; i++) {
    const sx = 120 + i * 150 + rnd() * 50;
    for (let k = 0; k < 5; k++) { const t = k / 4; ell(c, sx + t * 140 + rnd() * 30, 520 - t * 440, 70 + t * 130, 46 + t * 70, 'rgba(14,10,11,' + (0.72 - t * 0.34).toFixed(2) + ')'); }
  }
  // skyline
  for (let i = 0; i < 24; i++) {
    const w = 50 + rnd() * 70, h = 110 + rnd() * 300, x = i * 70 - 16, y = 560 - h;
    q(c, x, y, w, h + 60, '#120b0d');
    if (rnd() < 0.5) { poly(c, [[x, y], [x + w * 0.5, y - 22], [x + w * 0.72, y + 4], [x + w, y - 6], [x + w, y], [x, y]], '#120b0d'); }
    for (let k = 0; k < 7; k++) if (rnd() < 0.45) q(c, x + 8 + rnd() * (w - 20), y + 14 + rnd() * (h - 24), 9, 12, rnd() < 0.5 ? 'rgba(255,140,50,0.62)' : 'rgba(255,180,90,0.18)');
  }
  // horizon glow + ground
  q(c, 0, 420, 1600, 280, lg(c, 0, 420, 0, 700, [[0, 'rgba(255,110,36,0)'], [0.55, 'rgba(255,120,42,0.34)'], [1, 'rgba(255,100,30,0)']]));
  q(c, 0, 600, 1600, 300, lg(c, 0, 600, 0, 900, [[0, '#2a1614'], [0.35, '#17100f'], [1, '#09080a']]));
  ell(c, 380, 640, 300, 150, rg(c, 380, 560, 10, 380, 620, 320, [[0, 'rgba(255,140,50,0.42)'], [1, 'rgba(255,110,40,0)']]));
  ell(c, 1200, 650, 320, 150, rg(c, 1200, 580, 10, 1200, 640, 340, [[0, 'rgba(255,130,46,0.36)'], [1, 'rgba(255,110,40,0)']]));
  // rooftop + street flames along the skyline
  for (let i = 0; i < 14; i++) { const fx = 80 + i * 112 + rnd() * 30, fy = 540 - rnd() * 90 - (i % 3) * 30; flame(c, fx, fy, 60 + rnd() * 36, 80 + rnd() * 80, rnd, (rnd() - 0.4) * 0.35); }
  for (let i = 0; i < 9; i++) flame(c, 80 + i * 176 + rnd() * 40, 730 + rnd() * 60, 80 + rnd() * 40, 96 + rnd() * 70, rnd, (rnd() - 0.4) * 0.3);
  // distant building silhouettes on the ground
  for (let i = 0; i < 9; i++) { const bx = 20 + i * 186 + rnd() * 40, bh = 80 + rnd() * 120; q(c, bx, 720 - bh, 120 + rnd() * 40, bh, '#0a0709'); for (let k = 0; k < 5; k++) if (rnd() < 0.5) q(c, bx + 10 + rnd() * 90, 720 - bh + 12 + rnd() * (bh - 24), 9, 12, 'rgba(255,150,60,0.5)'); }
  // helicopters crossing the haze
  drawHeli(c, 520, 220, 1.15, false);
  drawHeli(c, 1150, 330, 0.78, true);
  // embers on the wind
  for (let i = 0; i < 170; i++) { const ex = rnd() * 1600, ey = rnd() * 880, er = 1 + rnd() * 2.8; q(c, ex, ey, er, er, rnd() < 0.5 ? 'rgba(255,170,80,0.82)' : 'rgba(255,212,140,0.62)'); }
  q(c, 0, 0, 1600, 900, rg(c, 800, 600, 80, 800, 560, 860, [[0, 'rgba(255,110,40,0.16)'], [1, 'rgba(255,110,40,0)']]));
  vig(c, 1600, 900, 0.58); grain(c, rnd, 1600, 900, 1100, 0.06, 0.14);
}
function drawTruck(c, x, y, sc) { // armoured box truck side, facing right
  const L = 430 * sc; ell(c, x + L / 2, y + 4 * sc, L * 0.54, 14 * sc, 'rgba(0,0,0,0.55)');
  rr(c, x, y - 190 * sc, L * 0.68, 180 * sc, 8 * sc); c.fillStyle = '#232a30'; c.fill();
  c.fillStyle = '#2b333a'; c.beginPath(); c.moveTo(x + L * 0.66, y - 50 * sc); c.lineTo(x + L * 0.66, y - 170 * sc); c.lineTo(x + L * 0.84, y - 170 * sc); c.lineTo(x + L, y - 110 * sc); c.lineTo(x + L, y - 50 * sc); c.closePath(); c.fill();
  q(c, x + L * 0.84, y - 156 * sc, L * 0.11, 40 * sc, '#101a22'); q(c, x + 16 * sc, y - 180 * sc, L * 0.62, 6 * sc, 'rgba(255,255,255,0.10)');
  q(c, x + 24 * sc, y - 130 * sc, L * 0.5, 10 * sc, 'rgba(0,0,0,0.3)');
  circle(c, x + 82 * sc, y - 4 * sc, 40 * sc, '#0b0e11'); circle(c, x + L * 0.8, y - 4 * sc, 40 * sc, '#0b0e11'); circle(c, x + 82 * sc, y - 4 * sc, 16 * sc, '#4d565d'); circle(c, x + L * 0.8, y - 4 * sc, 16 * sc, '#4d565d');
  q(c, x + L - 14 * sc, y - 96 * sc, 18 * sc, 14 * sc, '#f2e6bc');
  poly(c, [[x + L, y - 92 * sc], [x + L + 220 * sc, y - 150 * sc], [x + L + 240 * sc, y - 10 * sc], [x + L, y - 70 * sc]], lg(c, x + L, 0, x + L + 230 * sc, 0, [[0, 'rgba(250,232,180,0.32)'], [1, 'rgba(250,232,180,0)']]));
  q(c, x + L * 0.6, y - 210 * sc, 26 * sc, 16 * sc, '#ffb52e');
}
function drawJeep(c, x, y, sc, col, dir) { // military light vehicle rear-ish side, dir = facing direction
  const L = 250 * sc; c.save(); if (dir < 0) { c.translate(x + L, 0); c.scale(-1, 1); c.translate(-x, 0); }
  ell(c, x + L / 2, y + 4 * sc, L * 0.54, 12 * sc, 'rgba(0,0,0,0.5)');
  rr(c, x, y - 86 * sc, L, 82 * sc, 8 * sc); c.fillStyle = col; c.fill();
  rr(c, x + 26 * sc, y - 140 * sc, L * 0.62, 60 * sc, 8 * sc); c.fillStyle = col; c.fill(); q(c, x + 40 * sc, y - 132 * sc, L * 0.5, 40 * sc, '#0f161c');
  q(c, x + L * 0.66, y - 132 * sc, 12 * sc, 58 * sc, col); q(c, x + 10 * sc, y - 92 * sc, L - 20 * sc, 8 * sc, 'rgba(0,0,0,0.28)');
  circle(c, x + 50 * sc, y - 4 * sc, 30 * sc, '#0b0e11'); circle(c, x + L - 52 * sc, y - 4 * sc, 30 * sc, '#0b0e11'); circle(c, x + 50 * sc, y - 4 * sc, 12 * sc, '#4d565d'); circle(c, x + L - 52 * sc, y - 4 * sc, 12 * sc, '#4d565d');
  q(c, x + L - 16 * sc, y - 76 * sc, 16 * sc, 14 * sc, '#f2e6bc'); q(c, x + 6 * sc, y - 70 * sc, 12 * sc, 10 * sc, '#d8402e');
  c.restore();
}
function sConvoy(c, rnd) {
  // night highway leaving a burning city: armoured column with lights, tail of a civilian bus
  q(c, 0, 0, 1600, 560, lg(c, 0, 0, 0, 560, [[0, '#08080c'], [0.5, '#1c1014'], [0.82, '#5a2218'], [1, '#a34a20']]));
  // burning city glow on the horizon behind the convoy
  for (let i = 0; i < 12; i++) { const bx = 40 + i * 134 + rnd() * 30, bh = 90 + rnd() * 180; q(c, bx, 470 - bh, 90 + rnd() * 40, bh + 40, '#120b0d'); }
  for (let i = 0; i < 8; i++) { const fx = 70 + i * 196 + rnd() * 40; flame(c, fx, 470, 66 + rnd() * 30, 70 + rnd() * 60, rnd, 0.12); }
  for (let i = 0; i < 7; i++) { const sx = 160 + i * 210; for (let k = 0; k < 4; k++) { const t = k / 3; ell(c, sx + t * 90, 430 - t * 300, 70 + t * 90, 44 + t * 54, 'rgba(14,10,11,' + (0.7 - t * 0.36).toFixed(2) + ')'); } }
  q(c, 0, 500, 1600, 400, lg(c, 0, 500, 0, 900, [[0, '#24262b'], [0.4, '#191b20'], [1, '#0c0d11']])); q(c, 0, 500, 1600, 6, 'rgba(255,150,80,0.26)');
  // road lane dashes + shoulder
  for (let i = 0; i < 9; i++) { const t = i / 8, y = 560 + t * t * 300, w = 60 + t * 150; q(c, 800 - w / 2, y, w, 8 + t * 12, 'rgba(230,220,190,0.34)'); }
  q(c, 0, 548, 1600, 8, 'rgba(225,215,185,0.28)');
  // light pools + vehicles
  ell(c, 640, 742, 320, 50, rg(c, 640, 720, 10, 640, 740, 330, [[0, 'rgba(255,190,90,0.30)'], [1, 'rgba(255,170,70,0)']]));
  drawTruck(c, 360, 760, 1.08);
  // bus rear (civilian evacuation bus) in the middle
  const bx = 900, by = 742, bw = 250, bh = 220;
  ell(c, bx + bw / 2, by + 8, bw * 0.56, 20, 'rgba(0,0,0,0.5)');
  rr(c, bx, by - bh, bw, bh, 14); c.fillStyle = '#b9b6a6'; c.fill(); q(c, bx + 8, by - bh + 34, bw - 16, 36, '#31597a');
  q(c, bx + 22, by - bh + 12, bw - 44, 58, '#16232b'); rr(c, bx + 30, by - 52, 54, 22, 4); c.fillStyle = '#e04a3a'; c.fill(); rr(c, bx + bw - 84, by - 52, 54, 22, 4); c.fill();
  q(c, bx + 20, by - 40, 50, 16, '#f4e9be'); q(c, bx + bw - 70, by - 40, 50, 16, '#f4e9be');
  circle(c, bx + 36, by - 2, 24, '#0b0e11'); circle(c, bx + bw - 36, by - 2, 24, '#0b0e11');
  q(c, bx + bw / 2 - 3, by - bh - 22, 6, 22, '#22272c'); q(c, bx + bw / 2 - 26, by - bh - 30, 52, 12, '#ffb52e');
  ell(c, bx + bw / 2, by - bh - 40, 150, 120, rg(c, bx + bw / 2, by - bh - 30, 6, bx + bw / 2, by - bh - 30, 150, [[0, 'rgba(255,180,50,0.4)'], [1, 'rgba(255,180,50,0)']]));
  drawJeep(c, 1250, 792, 1.0, '#222a26', 1); drawJeep(c, 1420, 720, 0.62, '#1d2422', 1);
  // soldier with amber light wand directing the column
  figure(c, 158, 850, 320, '#090c10', { stride: 0.16, arm: 0.85, hat: true });
  line(c, 208, 650, 250, 590, '#17191c', 10); ell(c, 254, 584, 22, 12, 'rgba(255,180,50,0.95)', 0.3);
  ell(c, 254, 584, 130, 110, rg(c, 254, 584, 6, 254, 584, 130, [[0, 'rgba(255,180,50,0.5)'], [1, 'rgba(255,180,50,0)']]));
  // embers + smoke over the road
  ell(c, 500, 800, 420, 70, 'rgba(24,18,18,0.34)'); ell(c, 1180, 780, 360, 60, 'rgba(24,18,18,0.3)');
  for (let i = 0; i < 120; i++) { const ex = rnd() * 1600, ey = rnd() * 860, er = 1 + rnd() * 2.6; q(c, ex, ey, er, er, rnd() < 0.5 ? 'rgba(255,170,80,0.8)' : 'rgba(255,210,140,0.6)'); }
  vig(c, 1600, 900, 0.56); grain(c, rnd, 1600, 900, 1100, 0.06, 0.14);
}
function sCarrierLost(c, rnd) {
  // analog static / frame drop when a sector goes dark (90% infection blackout)
  q(c, 0, 0, 1600, 900, '#14171a');
  // half-visible ghost of a city street under the noise
  for (let i = 0; i < 16; i++) { const w = 60 + rnd() * 70, h = 120 + rnd() * 300, x = i * 102, y = 640 - h; q(c, x, y, w, h, 'rgba(40,44,48,0.5)'); }
  q(c, 0, 620, 1600, 280, 'rgba(26,29,32,0.6)');
  // horizontal noise bands stretched wide (VHS tearing)
  for (let y = 0; y < 900; y += 5) {
    const v = Math.floor(rnd() * 60) + 20;
    q(c, 0, y, 1600, 5, 'rgba(' + v + ',' + (v + 2) + ',' + (v + 5) + ',' + (0.35 + rnd() * 0.45).toFixed(2) + ')');
  }
  for (let i = 0; i < 24; i++) {
    const y = rnd() * 900, h = 6 + rnd() * 34, x = rnd() * 500 - 100, w = 300 + rnd() * 1300;
    q(c, x, y, w, h, rnd() < 0.5 ? 'rgba(215,220,222,' + (0.12 + rnd() * 0.18).toFixed(2) + ')' : 'rgba(6,8,10,' + (0.4 + rnd() * 0.35).toFixed(2) + ')');
  }
  // torn frame slices shifted sideways
  for (let i = 0; i < 5; i++) {
    const sy = 120 + i * 150 + rnd() * 40, sh = 24 + rnd() * 40, dx = (rnd() - 0.5) * 120;
    c.drawImage(c.canvas, 0, sy, 1600, sh, dx, sy, 1600, sh);
    q(c, dx < 0 ? 1600 + dx : 0, sy, Math.abs(dx), sh, '#0b0d0f');
    q(c, 0, sy, 1600, 3, 'rgba(240,240,235,0.35)'); q(c, 0, sy + sh - 3, 1600, 3, 'rgba(0,0,0,0.6)');
  }
  // muted colour bars
  const bars = ['#8c8c84', '#8c8c44', '#448c8c', '#448c44', '#8c448c', '#8c4444', '#44448c'];
  for (let i = 0; i < 7; i++) q(c, 1120 + i * 64, 44, 56, 96, bars[i]);
  for (let i = 0; i < 7; i++) q(c, 1120 + i * 64, 148, 56, 40, 'rgba(16,18,22,0.9)');
  // sync roll bar drifting across
  q(c, 0, 640, 1600, 70, 'rgba(6,7,9,0.82)'); q(c, 0, 634, 1600, 8, 'rgba(240,240,235,0.18)');
  // sparse bright speckles
  for (let i = 0; i < 1300; i++) { const sx = rnd() * 1600, sy = rnd() * 900; q(c, sx, sy, 2 + rnd() * 4, 2, rnd() < 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)'); }
  vig(c, 1600, 900, 0.6);
}

function sGridDark(c, rnd) {
  // blacked-out substation at night. One light source: the red beacon on the gantry, upper right of centre.
  const BX = 1204, BY = 158;
  q(c, 0, 0, 1600, 640, lg(c, 0, 0, 0, 640, [[0, '#07090b'], [0.6, '#0b1015'], [1, '#172029']]));
  // low overcast bank
  for (let i = 0; i < 7; i++) ell(c, 140 + i * 240 + rnd() * 60, 120 + rnd() * 80, 230 + rnd() * 90, 40 + rnd() * 24, 'rgba(17,24,30,0.55)');
  // dead blocks, left half, no lit windows
  for (let i = 0; i < 8; i++) {
    const w = 76 + rnd() * 54, h = 150 + rnd() * 230, x = 8 + i * 92, y = 560 - h;
    q(c, x, y, w, h + 60, i % 2 ? '#0b1015' : '#0d1319');
    q(c, x, y, w, 4, 'rgba(150,58,46,0.22)'); // beacon rim on roof edges
    const cols = 4, rows = 6, gx = (w - 22) / cols;
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) q(c, x + 11 + k * gx, y + 16 + r * 24, 8, 11, 'rgba(8,11,15,0.92)');
  }
  // roof tank + antenna on the tallest block
  q(c, 318, 150, 64, 50, '#090e13'); poly(c, [[314, 150], [350, 124], [386, 150]], '#090e13');
  line(c, 350, 124, 350, 76, '#090e13', 4); line(c, 332, 90, 368, 90, '#090e13', 3);
  // ground plane
  q(c, 0, 560, 1600, 340, lg(c, 0, 560, 0, 900, [[0, '#141a20'], [0.35, '#0c1116'], [1, '#07090b']]));
  // high-voltage lines sagging in from the left to the gantry
  for (let k = 0; k < 3; k++) {
    const y0 = 40 + k * 26;
    c.strokeStyle = '#05080a'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-20, y0); c.quadraticCurveTo(430, 330 + k * 20, 896, 208 + k * 14); c.stroke();
    c.beginPath(); c.moveTo(896, 208 + k * 14); c.quadraticCurveTo(1150, 300 + k * 18, 1394, 208 + k * 14); c.stroke();
  }
  // two gantry frames: legs, beams, braces — dark silhouette with a beacon-lit top edge
  const frame = (x) => {
    line(c, x, 566, x, 200, '#070a0e', 11); line(c, x + 64, 566, x + 64, 200, '#070a0e', 11);
    line(c, x - 6, 208, x + 70, 208, '#070a0e', 8); line(c, x - 6, 330, x + 70, 330, '#070a0e', 6);
    line(c, x, 330, x + 64, 208, '#070a0e', 4); line(c, x + 64, 330, x, 208, '#070a0e', 4);
    line(c, x - 6, 206, x + 70, 206, 'rgba(150,58,46,0.35)', 2);
  };
  frame(834); frame(1330);
  // cross beam between frames + insulator strings (same size, same spacing)
  line(c, 828, 208, 1400, 208, '#070a0e', 8); line(c, 828, 206, 1400, 206, 'rgba(150,58,46,0.28)', 2);
  for (let k = 0; k < 6; k++) { const ix = 920 + k * 84; line(c, ix, 208, ix, 236, '#0a0d11', 3); ell(c, ix, 244, 7, 9, '#0d1217'); }
  // transformer tanks (three, equal size and spacing) with cooling fins and bushings
  for (let k = 0; k < 3; k++) {
    const tx = 1030 + k * 116, ty = 470;
    q(c, tx, ty, 92, 96, '#0a0e13'); q(c, tx, ty, 92, 4, 'rgba(150,58,46,0.30)');
    for (let f = 0; f < 6; f++) q(c, tx + 8 + f * 14, ty + 14, 5, 66, '#06080b');
    for (let b = 0; b < 3; b++) { const bx = tx + 16 + b * 26; line(c, bx, ty, bx, ty - 26, '#080b0f', 4); ell(c, bx, ty - 31, 7, 9, '#0c1015'); }
  }
  // chain-link fence across the foreground, fixed post spacing
  line(c, 0, 706, 1600, 690, 'rgba(8,11,14,0.9)', 5);
  line(c, 0, 782, 1600, 760, 'rgba(8,11,14,0.9)', 4);
  for (let px = 20; px <= 1600; px += 58) { const yy = 706 - (px / 1600) * 16; line(c, px, yy - 22, px, yy + 86, '#070a0d', 5); }
  c.strokeStyle = 'rgba(10,14,18,0.55)'; c.lineWidth = 1;
  for (let px = -60; px < 1600; px += 26) {
    c.beginPath(); c.moveTo(px, 706 - (px / 1600) * 16); c.lineTo(px + 110, 780); c.stroke();
    c.beginPath(); c.moveTo(px + 110, 704 - (px / 1600) * 16); c.lineTo(px, 780); c.stroke();
  }
  // lone guard at the fence, back view, in silhouette
  figure(c, 560, 800, 196, '#04070a', { stride: 0.06, arm: 0.12, hat: true });
  // fallen cable drum + slack cable, bottom left
  ell(c, 190, 838, 66, 46, '#0a0e12'); ell(c, 190, 838, 34, 22, '#131a20'); circle(c, 190, 838, 10, '#06090c');
  c.strokeStyle = '#06090c'; c.lineWidth = 6; c.beginPath(); c.moveTo(240, 850); c.quadraticCurveTo(420, 830, 520, 884); c.stroke();
  // beacon: the single red lamp on the gantry + its pool of light on metal, roofs and wet ground
  q(c, 740, 0, 860, 650, rg(c, BX, BY, 4, BX, BY, 520, [[0, 'rgba(214,74,58,0.34)'], [0.32, 'rgba(150,52,44,0.15)'], [1, 'rgba(143,42,36,0)']]));
  line(c, BX, 208, BX, 162, '#070a0e', 5); q(c, BX - 10, 152, 20, 12, '#0d1217');
  circle(c, BX, BY, 11, '#8f2a24'); circle(c, BX, BY, 6, '#d8584a'); circle(c, BX, BY, 2.4, '#ffd9c4');
  // wet ground reflection
  ell(c, BX - 14, 812, 110, 26, 'rgba(143,42,36,0.16)'); ell(c, BX - 22, 812, 36, 9, 'rgba(216,88,74,0.22)');
  vig(c, 1600, 900, 0.62); grain(c, rnd, 1600, 900, 1100, 0.05, 0.15);
}
function sFieldUnit(c, rnd) {
  // unverified field footage at night: hand-held tilt, one street lamp, a soldier firing across the road.
  c.save();
  c.translate(800, 450); c.rotate(-0.022); c.scale(1.06, 1.06); c.translate(-800, -450);
  // night sky + smoke drift
  q(c, 0, 0, 1600, 640, lg(c, 0, 0, 0, 640, [[0, '#070a0e'], [0.55, '#0d141b'], [1, '#1b232b']]));
  for (let i = 0; i < 6; i++) ell(c, 200 + i * 250 + rnd() * 60, 150 + rnd() * 90, 250 + rnd() * 80, 52 + rnd() * 28, 'rgba(18,24,30,0.5)');
  // row houses left, dark windows, flat roofs
  for (let i = 0; i < 5; i++) {
    const w = 128 + (i % 2) * 24, h = 230 + (i % 3) * 46, x = -20 + i * 136, y = 590 - h;
    q(c, x, y, w, h + 40, i % 2 ? '#0b1016' : '#0e141b');
    if (x + w > 360) q(c, x, y, w, 4, 'rgba(226,178,90,0.16)');
    for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) q(c, x + 22 + k * 54, y + 26 + r * 62, 28, 34, '#070a0e');
    q(c, x + 46, y + h - 78, 34, 118, '#090c11'); // door
  }
  // far block on the right, mostly dark with one lit window
  q(c, 1230, 250, 380, 380, '#0b1016');
  for (let r = 0; r < 5; r++) for (let k = 0; k < 6; k++) q(c, 1252 + k * 58, 276 + r * 62, 28, 34, r === 3 && k === 4 ? 'rgba(226,178,90,0.34)' : '#070a0e');
  // road surface + kerb + lane dashes
  q(c, 0, 600, 1600, 300, lg(c, 0, 600, 0, 900, [[0, '#1a2027'], [0.4, '#12171d'], [1, '#0a0d11']]));
  line(c, 0, 600, 1600, 600, 'rgba(160,150,120,0.22)', 5);
  for (let i = 0; i < 6; i++) q(c, 80 + i * 280, 640 + (i % 2) * 8, 110, 12, 'rgba(205,196,164,0.22)');
  // single key light: sodium street lamp, left of centre
  const LX = 585, LY = 246;
  line(c, 528, 620, 528, 250, '#080b0e', 10); line(c, 528, 252, 590, 246, '#080b0e', 7);
  poly(c, [[566, 250], [610, 244], [622, 262], [574, 270]], '#0d1217');
  q(c, 400, 250, 400, 430, rg(c, LX, LY + 4, 6, LX, LY + 14, 380, [[0, 'rgba(240,196,110,0.42)'], [0.45, 'rgba(226,178,90,0.14)'], [1, 'rgba(226,178,90,0)']]));
  ell(c, 700, 690, 380, 96, rg(c, 700, 690, 10, 700, 690, 380, [[0, 'rgba(236,192,104,0.26)'], [1, 'rgba(226,178,90,0)']]));
  ell(c, LX, LY + 4, 15, 9, 'rgba(255,236,186,0.95)');
  // parked car under the lamp, lamp-lit along its roof and shoulder
  const carX = 150, carY = 646;
  ell(c, carX + 150, carY + 30, 190, 26, 'rgba(0,0,0,0.55)');
  rr(c, carX, carY - 44, 300, 66, 16); c.fillStyle = '#121a21'; c.fill();
  rr(c, carX + 52, carY - 86, 170, 52, 14); c.fillStyle = '#0f161c'; c.fill();
  q(c, carX + 64, carY - 78, 64, 36, '#1d2a33'); q(c, carX + 138, carY - 78, 70, 36, '#1b2730');
  q(c, carX + 8, carY - 48, 284, 4, 'rgba(236,192,104,0.32)');
  circle(c, carX + 64, carY + 22, 27, '#080b0e'); circle(c, carX + 238, carY + 22, 27, '#080b0e');
  circle(c, carX + 64, carY + 22, 10, '#2e3840'); circle(c, carX + 238, carY + 22, 10, '#2e3840');
  q(c, carX + 286, carY - 30, 12, 10, '#5c2620');
  // the infected: three hunched silhouettes crossing the road from the left
  figure(c, 220, 744, 196, '#070a0d', { stride: 0.2, arm: 0.95 });
  figure(c, 372, 762, 214, '#06090c', { stride: 0.24, arm: 1.05 });
  figure(c, 566, 738, 188, '#070a0d', { stride: 0.18, arm: 1.0 });
  // the soldier: kneeling, aiming left, one muzzle flash (the single bright event in the frame)
  drawShooter(c, 1070, 850, 330, -1, false, rnd);
  // muzzle flash in the rotated frame + tracer toward the lead infected
  const mx = 826, my = 654;
  poly(c, [[mx + 4, my - 8], [mx - 58, my - 30], [mx - 26, my - 2], [mx - 74, my + 20], [mx - 16, my + 12], [mx + 4, my + 9]], '#ffe2a0');
  poly(c, [[mx - 2, my - 3], [mx - 36, my - 13], [mx - 20, my + 1]], '#fff7e0');
  line(c, mx - 20, my + 2, mx - 250, my + 34, 'rgba(255,214,130,0.45)', 4);
  q(c, mx - 260, my - 170, 380, 300, rg(c, mx, my, 6, mx, my, 250, [[0, 'rgba(255,190,90,0.26)'], [1, 'rgba(255,170,70,0)']]));
  // muzzle smoke drifting right on the wind
  for (let i = 0; i < 6; i++) ell(c, 790 - i * 40 + rnd() * 22, 646 - i * 15 + rnd() * 12, 36 + i * 16, 22 + i * 9, 'rgba(150,140,120,' + (0.15 - i * 0.02).toFixed(3) + ')');
  // impact spray off the lead infected (small, muted, fanned away from the muzzle)
  for (let i = 0; i < 10; i++) ell(c, 560 - rnd() * 64, 630 + rnd() * 30, 3 + rnd() * 6, 2 + rnd() * 4, 'rgba(143,42,36,' + (0.45 + rnd() * 0.3).toFixed(2) + ')');
  // brass casing mid-air near the ejection port
  ell(c, 992, 588, 7, 3, 'rgba(226,190,110,0.9)', 0.5);
  // foreground kerb + bin bags lower right
  poly(c, [[1240, 900], [1260, 790], [1600, 780], [1600, 900]], '#080b0e');
  ell(c, 1400, 812, 58, 42, '#070a0c'); ell(c, 1466, 826, 44, 32, '#090c0f'); ell(c, 1342, 836, 38, 28, '#090c0f');
  // smoke column rising behind the right block
  for (let i = 0; i < 6; i++) { const t = i / 5; ell(c, 1420 + t * 60 + rnd() * 20, 300 - t * 260, 70 + t * 80, 44 + t * 48, 'rgba(14,18,22,' + (0.55 - t * 0.28).toFixed(2) + ')'); }
  c.restore();
  // handheld camera finish: heavier grain + soft vignette
  vig(c, 1600, 900, 0.66); grain(c, rnd, 1600, 900, 1500, 0.07, 0.17);
}

/* ════════════════════════════════════════════════════════════════════
   REGISTRY + PUBLIC DRAW ENTRY POINTS
   ════════════════════════════════════════════════════════════════════ */
const SHOTS = {
  traffic: sTraffic, radar: sRadar, port: sPort, press: sPress, council: sCouncil,
  cruisers: sCruisers, roadblock: sRoadblock, biolab: sBiolab, hazmat: sHazmat,
  military: sMilitary, riot: sRiot, firestorm: sFirestorm, convoy: sConvoy,
  carrier_lost: sCarrierLost, grid_dark: sGridDark, field_unit: sFieldUnit
};
const BROLL_PHASES = {
  1: ['traffic', 'radar', 'port', 'press', 'council'],
  2: ['cruisers', 'roadblock', 'biolab', 'hazmat', 'grid_dark'],
  3: ['military', 'riot', 'firestorm', 'convoy', 'field_unit']
};
const BROLL_META = {
  traffic: 'MORNING COMMUTE', radar: 'WEATHER RADAR', port: 'PORT OPERATIONS', press: 'PRESS BRIEFING', council: 'CITY COUNCIL',
  cruisers: 'HIGHWAY CLOSURES', roadblock: 'ROADBLOCKS', biolab: 'BIO-LAB SAMPLES', hazmat: 'HAZMAT SWEEP',
  military: 'STREET PERIMETER', riot: 'UNREST', firestorm: 'CITY FIRES', convoy: 'EVACUATION COLUMN', carrier_lost: 'CARRIER LOST',
  grid_dark: 'GRID BLACKOUT', field_unit: 'FIELD FOOTAGE // UNVERIFIED'
};

function sizeCanvas(canvas, capPx) {
  const cw = Math.max(1, canvas.clientWidth || 640), ch = Math.max(1, canvas.clientHeight || 360);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = Math.round(cw * dpr), h = Math.round(ch * dpr);
  const px = w * h;
  if (px > capPx) { const k = Math.sqrt(capPx / px); w = Math.round(w * k); h = Math.round(h * k); }
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  return { w, h };
}

// Studio: cover-fit. Wide canvases centre the 16:9 stage; narrow (portrait) canvases keep the
// anchor (design point 1155,246) near 72% width / 42% height, clamped so the stage still fills.
// The static studio is cached per pixel size + tier; each call blits the cache and draws only
// the anchor's mouth (opts.mouth 0..1), so lip-sync animation stays cheap.
const studioCache = new Map();
function drawStudio(canvas, tier, opts) {
  if (!canvas) return;
  const { w, h } = sizeCanvas(canvas, 2200000);
  const T = tier >= 3 ? 3 : Math.max(0, tier | 0);
  const rawMouth = opts && typeof opts.mouth === 'number' ? opts.mouth : 0;
  const mouth = Math.max(0, Math.min(1, isFinite(rawMouth) ? rawMouth : 0));
  const s = Math.max(w / DW, h / DH);
  const sw = DW * s, sh = DH * s;
  let ox, oy;
  if (w / h >= 1.45) { ox = (w - sw) / 2; oy = (h - sh) / 2; }
  else {
    const ax = 1155 * s, ay = 250 * s;
    ox = Math.min(0, Math.max(w - sw, w * 0.72 - ax));
    oy = Math.min(0, Math.max(h - sh, h * 0.42 - ay));
  }
  const key = w + 'x' + h + ':' + T;
  let base = studioCache.get(key);
  if (!base) {
    base = document.createElement('canvas');
    base.width = w; base.height = h;
    const bc = base.getContext('2d');
    if (!bc) return;
    bc.setTransform(s, 0, 0, s, ox, oy);
    studioScene(bc, T);
    if (studioCache.size >= 4) studioCache.clear();
    studioCache.set(key, base);
  }
  const c = canvas.getContext('2d');
  if (!c) return;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, w, h);
  c.drawImage(base, 0, 0);
  c.setTransform(s, 0, 0, s, ox, oy);
  anchorMouth(c, 1155, 246, mouth);
  c.setTransform(1, 0, 0, 1, 0, 0);
}

/* ── AI B-ROLL STILLS ────────────────────────────────────────────────
   Field footage on the news monitor is AI-generated art in ./ai/news_<key>.webp (radar and
   carrier_lost stay code-drawn). Stills load on the first B-roll draw and are cached; while
   a still is in flight the code-drawn shot paints, then the still takes over. */
const NEWS_IMG = Object.create(null);
let newsAsked = false;
const brollState = { canvas: null, key: '', t0: 0, lastTime: 0 };

function reducedMotion() {
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (err) { return false; }
}
function loadNewsImages() {
  if (newsAsked) return;
  newsAsked = true;
  for (const key of Object.keys(BROLL_META)) {
    if (key === 'radar' || key === 'carrier_lost') continue;
    const im = new Image();
    im.decoding = 'async';
    im.addEventListener('load', () => {
      // If this shot is on screen right now, replace the fallback frame at once.
      if (brollState.key === key && brollState.canvas && brollState.canvas.isConnected) {
        paintBroll(brollState.canvas, key, brollState.lastTime);
      }
    });
    im.src = './ai/news_' + key + '.webp';
    NEWS_IMG[key] = im;
  }
}
function imgReady(img) { return !!(img && img.complete && img.naturalWidth > 0); }

// Cover-fit one still into the 1600×900 stage with a slow handheld push-in and pan, then add
// a live-feed finish: soft vignette, a faint rolling scan band and a little moving grain.
function drawStill(c, img, key, lt) {
  const h = hashStr(key);
  const still = reducedMotion();
  const q = still ? 0.4 : Math.min(1, Math.max(0, lt) / 7.5);
  const zoom = 1.035 + 0.05 * q;
  const dirX = (h & 1) ? 1 : -1, dirY = (h & 4) ? 1 : -1;
  const panX = 0.012 * q * dirX + ((h % 7) - 3) * 0.0015;
  const panY = 0.008 * q * dirY + (((h >> 3) % 5) - 2) * 0.0015;
  const s = Math.max(DW / img.naturalWidth, DH / img.naturalHeight) * zoom;
  const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
  const x = (DW - dw) * (0.5 + panX);
  const y = (DH - dh) * (0.5 + panY);
  c.drawImage(img, x, y, dw, dh);
  c.fillStyle = 'rgba(4,8,12,0.10)'; c.fillRect(0, 0, DW, DH);
  if (!still) {
    const by = ((lt * 0.14) % 1) * DH;
    c.fillStyle = lg(c, 0, by - 70, 0, by + 70, [[0, 'rgba(255,255,255,0)'], [0.5, 'rgba(200,230,255,0.035)'], [1, 'rgba(255,255,255,0)']]);
    c.fillRect(0, by - 70, DW, 140);
  }
  vig(c, DW, DH, 0.5);
  const rnd = mulberry(h + (still ? 13 : (Math.floor(lt * 10) | 0) * 7919));
  grain(c, rnd, DW, DH, still ? 260 : 420, 0.04, 0.10);
}

function paintBroll(canvas, key, timeMs) {
  const shot = key === 'carrier_lost' ? sCarrierLost : SHOTS[key] || sCarrierLost;
  const { w, h } = sizeCanvas(canvas, key === 'carrier_lost' ? 800000 : 1150000);
  const c = canvas.getContext('2d');
  if (!c) return;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, w, h);
  const s = Math.max(w / DW, h / DH);
  const ox = (w - DW * s) / 2, oy = (h - DH * s) / 2;
  c.setTransform(s, 0, 0, s, ox, oy);
  c.save();
  const nowMs = typeof timeMs === 'number' && isFinite(timeMs) ? timeMs : performance.now();
  const still = key === 'carrier_lost' ? null : NEWS_IMG[key];
  if (imgReady(still)) drawStill(c, still, key, Math.max(0, (nowMs - brollState.t0) / 1000));
  else shot(c, mulberry(hashStr(key) + (key === 'carrier_lost' ? 977 : 13)));
  c.restore();
  c.setTransform(1, 0, 0, 1, 0, 0);
}

// B-roll: cover-fit the 16:9 shot into the monitor frame. AI stills drift slowly on the
// monitor (timeMs from the caller); radar, CARRIER LOST and still-loading shots are code-drawn.
function drawBroll(canvas, shotKey, timeMs) {
  if (!canvas) return;
  const key = SHOTS[shotKey] ? shotKey : 'carrier_lost';
  const nowMs = typeof timeMs === 'number' && isFinite(timeMs) ? timeMs : performance.now();
  if (brollState.canvas !== canvas || brollState.key !== key) {
    brollState.canvas = canvas; brollState.key = key; brollState.t0 = nowMs;
  }
  brollState.lastTime = nowMs;
  loadNewsImages();
  paintBroll(canvas, key, nowMs);
}

export { drawStudio, drawBroll, BROLL_PHASES, BROLL_META, SHOTS };
