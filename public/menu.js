// GLOBAL C2 // V3.0.0 — MENU STAGE: situation-wall renderer.
// Owns the main feed (#mnFeed) and the small threat board (#mnBoard) on the menu wall.
// All scenery is code-drawn in menuart1.js / menuart2.js. This module only schedules,
// sizes, crossfades and composites the scenes, and paints the tactical board beside the feed.
import { MENU_SCENES_1 } from './menuart1.js?v=bc36';
import { MENU_SCENES_2 } from './menuart2.js?v=bc36';

const TAU = Math.PI * 2;
const BG = '#05090b';
const HOLD_S = 7.5;            // each feed scene holds this long (s)
const FADE_S = 0.45;           // crossfade between scenes (s)
const FADE_REDUCED_S = 0.12;   // short fade when the OS asks for reduced motion
const FEED_FRAME_MS = 30;      // feed paints at ~30 fps
const BOARD_FRAME_MS = 46;     // board paints at ~20 fps
const FEED_MAX_SIDE = 1600;    // internal pixel budget for the feed canvas
const FEED_MAX_AREA = 2400000;
const BOARD_MAX_SIDE = 800;    // internal pixel budget for the board canvas
const SIZE_POLL_MS = 600;      // safety re-measure in case a ResizeObserver event is missed

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function smooth(p) { p = clamp(p, 0, 1); return p * p * (3 - 2 * p); }
function wrapIndex(n, len) { return len > 0 ? ((n % len) + len) % len : 0; }

/* ── THREAT BOARD: compact dot-matrix world map ───────────────────────
   24 rows (north to south) x 48 columns (west to east). Each row is a list of
   inclusive [from, to] column runs of land. It only has to read as continents
   at thumbnail size. Four palette colours: smoke to pale-slate for land, plus
   amber, ember and blood for the hot pips. */
const MAP_COLS = 48;
const LAND_ROWS = [
  [],                                                     // 0  (far north)
  [[18, 20], [31, 35]],                                   // 1  Greenland tip, Siberia islands
  [[5, 13], [17, 20], [28, 29], [32, 34], [38, 42]],      // 2  N. Canada, Greenland, N. Russia
  [[2, 13], [17, 20], [24, 25], [27, 45]],                // 3  Alaska + Canada, Greenland, Scandinavia, Siberia
  [[1, 3], [4, 14], [21, 21], [23, 26], [27, 46]],        // 4  N. America, UK, Europe, Russia
  [[4, 14], [21, 22], [23, 28], [29, 45]],                // 5  N. America, W. Europe, Asia
  [[5, 14], [22, 28], [29, 32], [36, 43]],                // 6  USA, S. Europe, Mid-East, E. Asia
  [[6, 14], [21, 27], [28, 31], [33, 41], [43, 44]],      // 7  USA, Med, Mid-East, China, Japan
  [[8, 14], [22, 30], [29, 32], [33, 41]],                // 8  Mexico, N. Africa, Mid-East, India/China
  [[10, 13], [22, 31], [29, 31], [34, 36], [38, 41]],     // 9  C. America, Sahara, Arabia, India, SE Asia
  [[12, 14], [22, 31], [34, 35], [38, 42]],               // 10 Sahel, India, SE Asia
  [[13, 14], [15, 18], [23, 31], [38, 42]],               // 11 C. America, N. S. America, Africa, SE Asia
  [[15, 19], [24, 30], [38, 44]],                         // 12 S. America, Africa, Indonesia
  [[15, 20], [24, 30], [39, 44]],                         // 13 S. America, Africa, Indonesia
  [[15, 20], [25, 29], [40, 46]],                         // 14 S. America, Africa, Australia
  [[16, 19], [25, 28], [40, 46]],                         // 15 S. America, Africa, Australia
  [[16, 19], [26, 28], [41, 45]],                         // 16 S. America, S. Africa, Australia
  [[16, 18], [46, 47]],                                   // 17 S. America, New Zealand
  [[16, 17]],                                             // 18
  [[16, 16]],                                             // 19
  [[20, 36]],                                             // 20 (thin southern shelf, mostly off-frame)
  [], [], []
];
const MAP_ROWS = LAND_ROWS.length;
const LAND_GRID = LAND_ROWS.map((runs) => {
  const row = new Uint8Array(MAP_COLS);
  for (const [a, b] of runs) for (let c = Math.max(0, a); c <= Math.min(MAP_COLS - 1, b); c++) row[c] = 1;
  return row;
});
function landAt(row, col) {
  if (row < 0 || row >= MAP_ROWS || col < 0 || col >= MAP_COLS) return 0;
  return LAND_GRID[row][col];
}

// Hot pips: [x, y] as fractions of the map area, tone colour, ignition time (s) inside a 14 s wave.
const PIP_AMBER = '#d79a36';
const PIP_EMBER = '#c9582a';
const PIP_BLOOD = '#d75a3c';
const PIPS = [
  { x: 0.53, y: 0.235, col: PIP_AMBER, hot: '#ffd98a', ti: 0.4 },  // Europe
  { x: 0.24, y: 0.315, col: PIP_AMBER, hot: '#ffd98a', ti: 1.2 },  // US east
  { x: 0.82, y: 0.325, col: PIP_AMBER, hot: '#ffd98a', ti: 2.0 },  // China east
  { x: 0.14, y: 0.315, col: PIP_EMBER, hot: '#ffb07a', ti: 2.8 },  // US west
  { x: 0.74, y: 0.405, col: PIP_EMBER, hot: '#ffb07a', ti: 3.6 },  // India
  { x: 0.26, y: 0.405, col: PIP_EMBER, hot: '#ffb07a', ti: 4.4 },  // Mexico
  { x: 0.55, y: 0.565, col: PIP_EMBER, hot: '#ffb07a', ti: 5.2 },  // Central Africa
  { x: 0.365, y: 0.565, col: PIP_BLOOD, hot: '#ff9d84', ti: 6.0 }, // Brazil
  { x: 0.84, y: 0.475, col: PIP_BLOOD, hot: '#ff9d84', ti: 6.8 },  // SE Asia
  { x: 0.906, y: 0.315, col: PIP_BLOOD, hot: '#ff9d84', ti: 7.6 }, // Japan
  { x: 0.90, y: 0.645, col: PIP_BLOOD, hot: '#ff9d84', ti: 8.4 }   // Australia east
];
const PIP_CYCLE = 14;

export const MenuStage = {
  SCENES: [],
  PICS: [],
  cur: 0,
  curT: 0,
  onScene: null,
  started: false,
  debug: { frames: 0, feedDraws: 0, boardDraws: 0, lastFeedMs: 0, lastBoardMs: 0, lastError: '' },

  // internal state
  host: null, feed: null, board: null, intro: null, fctx: null, bctx: null,
  _inited: false, _ro: false, _watched: false, _resizeObs: null,
  _raf: 0, _lastTick: 0, _dtAcc: 0, _lastFeedDraw: 0, _lastSizeCheck: 0,
  _boardAcc: 0, _boardT: 0, _lastBoardDraw: 0,
  _sizeDirty: false, _fade: null, _fadeS: FADE_S, _reduced: false,
  _feedW: 0, _feedH: 0, _kx: 1, _ky: 1,
  _boardW: 0, _boardH: 0, _bkx: 1, _bky: 1,
  _bufA: null, _bufB: null, _bufActx: null, _bufBctx: null,

  _dpr() { return Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 3); },

  /* ── lifecycle ─────────────────────────────────────────────────── */

  init() {
    this.host = document.getElementById('briefingOverlay');
    this.feed = document.getElementById('mnFeed');
    this.board = document.getElementById('mnBoard');
    this.intro = document.getElementById('introOverlay');
    try { if (this.feed && !this.fctx) this.fctx = this.feed.getContext('2d'); } catch (err) { this.fctx = null; }
    try { if (this.board && !this.bctx) this.bctx = this.board.getContext('2d'); } catch (err) { this.bctx = null; }

    // Scene registry: set A then set B, fixed order. Skip anything without a draw function.
    const src = [
      ...(Array.isArray(MENU_SCENES_1) ? MENU_SCENES_1 : []),
      ...(Array.isArray(MENU_SCENES_2) ? MENU_SCENES_2 : [])
    ];
    const list = [];
    for (const s of src) {
      if (!s || typeof s.draw !== 'function') continue;
      const key = String(s.key || ('scene_' + list.length));
      list.push({ key, tag: (String(s.tag || '').toUpperCase() || 'LIVE'), draw: s.draw });
    }
    // Only replace the registry when we actually have scenes (keeps a re-init from blanking a good list).
    // Lead with the bridge checkpoint: the strongest first frame while the menu opens, then the rest in order.
    if (list.length) {
      const lead = list.findIndex((s) => s.key === 'a_bridge');
      this.SCENES = lead > 0 ? list.slice(lead).concat(list.slice(0, lead)) : list;
      this.PICS = this.SCENES.map((s) => s.key);
    }
    if (this.cur >= this.SCENES.length) this.cur = 0;
    this._inited = true;

    try { this._reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (err) { this._reduced = false; }
    this._fadeS = this._reduced ? FADE_REDUCED_S : FADE_S;

    // Size observers (bound once). ResizeObserver only marks the size dirty; the loop re-measures.
    if (!this._ro) {
      this._ro = true;
      try {
        if (typeof ResizeObserver === 'function') {
          this._resizeObs = new ResizeObserver(() => { this._sizeDirty = true; });
          if (this.feed) this._resizeObs.observe(this.feed);
          if (this.board) this._resizeObs.observe(this.board);
        }
      } catch (err) { this._resizeObs = null; }
    }

    const ok = !!(this.host && this.feed && this.board && this.SCENES.length);
    if (ok) {
      this._sizeFeed(true);
      this._sizeBoard(true);
      this._lastSizeCheck = performance.now();
      this._drawFeed();
      this._drawBoard();
    }
    return ok;
  },

  watch() {
    if (typeof document === 'undefined') return;
    if (!this._watched) {
      this._watched = true;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          if (this._raf) { try { cancelAnimationFrame(this._raf); } catch (err) { /* ignore */ } this._raf = 0; }
          this._lastTick = 0; this._dtAcc = 0; this._boardAcc = 0;
          return;
        }
        if (this.started && this.visible()) { this._sizeDirty = true; this._ensureLoop(); }
      });
      window.addEventListener('resize', () => { this._sizeDirty = true; });
      window.addEventListener('orientationchange', () => {
        setTimeout(() => { this._sizeDirty = true; if (this.started && this.visible()) this._ensureLoop(); }, 260);
      });
    }
    if (this.started && this.visible()) this._ensureLoop();
  },

  visible() {
    const host = this.host || document.getElementById('briefingOverlay');
    if (!host || host.hidden) return false;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false;
    const intro = this.intro || document.getElementById('introOverlay');
    if (intro && (!intro.hidden || intro.classList.contains('is-playing'))) return false;
    return true;
  },

  start() {
    if (!this._inited) this.init();
    this.started = true;
    this._dtAcc = 0; this._boardAcc = 0; this._lastTick = 0;
    this._emit();
    if (this.visible()) {
      this._sizeFeed(false);
      this._sizeBoard(false);
      this._drawFeed();
      this._drawBoard();
      this._lastFeedDraw = 0;     // first loop tick paints and starts the clock at once
      this._lastBoardDraw = 0;
      this._ensureLoop();
    }
    return true;
  },

  stop() {
    this.started = false;
    if (this._raf) { try { cancelAnimationFrame(this._raf); } catch (err) { /* ignore */ } this._raf = 0; }
    this._lastTick = 0; this._dtAcc = 0; this._boardAcc = 0;
  },

  refresh() {
    if (!this._inited) { if (!this.init()) return; }
    this._sizeDirty = false;
    this._sizeFeed(true);
    this._sizeBoard(true);
    this._drawFeed();
    this._drawBoard();
    const now = performance.now();
    this._lastFeedDraw = now;
    this._lastBoardDraw = now;
    this._lastSizeCheck = now;
    if (this.started && this.visible()) this._ensureLoop();
  },

  step(n) {
    if (!this._inited) this.init();
    const N = this.SCENES.length;
    if (!N) return;
    this.cur = wrapIndex(Math.round(Number(n) || 0), N);
    this.curT = 0;
    this._fade = null;
    if (this.visible()) {
      this._sizeFeed(false);
      this._drawFeed();
    }
    this._emit();
    if (this.started && this.visible()) { this._lastFeedDraw = 0; this._ensureLoop(); }
  },

  next() {
    const N = this.SCENES.length || 1;
    this.step((this.cur + 1) % N);
  },

  currentKey() {
    const s = this.SCENES[this.cur];
    return s ? s.key : '';
  },

  _ensureLoop() {
    if (this._raf || !this.started) return;
    this._lastTick = 0;
    this._raf = requestAnimationFrame((t) => this._tick(t));
  },

  _emit(idx) {
    const i = typeof idx === 'number' ? idx : this.cur;
    const s = this.SCENES[i];
    if (!s || typeof this.onScene !== 'function') return;
    try { this.onScene({ index: i + 1, key: s.key, tag: s.tag }); } catch (err) { /* a listener must never break the loop */ }
  },

  /* ── main feed ─────────────────────────────────────────────────── */

  _sizeFeed(force) {
    const cv = this.feed;
    if (!cv) return false;
    const r = cv.getBoundingClientRect();
    const W = r.width, H = r.height;
    if (!(W > 2 && H > 2)) { this._feedW = 0; this._feedH = 0; return false; }
    const dpr = Math.min(this._dpr(), 2);
    let k = dpr;
    const side = Math.max(W, H) * k;
    if (side > FEED_MAX_SIDE) k *= FEED_MAX_SIDE / side;
    const area = W * H * k * k;
    if (area > FEED_MAX_AREA) k *= Math.sqrt(FEED_MAX_AREA / area);
    const pw = Math.max(2, Math.round(W * k));
    const ph = Math.max(2, Math.round(H * k));
    const resized = pw !== cv.width || ph !== cv.height;
    this._feedW = W; this._feedH = H;
    this._kx = pw / W; this._ky = ph / H;
    if (resized) { cv.width = pw; cv.height = ph; }
    // Offscreen buffers for the crossfade (same internal pixel size as the feed canvas).
    if (!this._bufA) {
      this._bufA = document.createElement('canvas');
      this._bufActx = this._bufA.getContext('2d');
      this._bufB = document.createElement('canvas');
      this._bufBctx = this._bufB.getContext('2d');
    }
    if (this._bufA.width !== pw || this._bufA.height !== ph) { this._bufA.width = pw; this._bufA.height = ph; }
    if (this._bufB.width !== pw || this._bufB.height !== ph) { this._bufB.width = pw; this._bufB.height = ph; }
    return force || resized;
  },

  _safeDraw(scene, ctx, W, H, t, p) {
    let ok = true;
    try {
      ctx.save();
      scene.draw(ctx, W, H, t, p);
    } catch (err) {
      ok = false;
      this.debug.lastError = String((err && err.message) || err);
    }
    try { ctx.restore(); } catch (err) { /* ignore */ }
    if (!ok) {
      try { ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H); } catch (err) { /* ignore */ }
    }
    return ok;
  },

  _drawFeed() {
    if (!this._feedW || !this._feedH) return;
    const cv = this.feed;
    const ctx = this.fctx || (this.fctx = cv && cv.getContext ? cv.getContext('2d') : null);
    const N = this.SCENES.length;
    if (!ctx || !N) return;
    const W = this._feedW, H = this._feedH, kx = this._kx, ky = this._ky;
    const t0 = performance.now();
    if (this._fade) {
      const outS = this.SCENES[this.cur] || this.SCENES[0];
      const inS = this.SCENES[this._fade.to] || this.SCENES[0];
      const a = this._bufActx, b = this._bufBctx;
      if (a && b) {
        a.setTransform(kx, 0, 0, ky, 0, 0);
        a.fillStyle = BG; a.fillRect(0, 0, W, H);
        this._safeDraw(outS, a, W, H, Math.min(this.curT, HOLD_S), 1);
        b.setTransform(kx, 0, 0, ky, 0, 0);
        b.fillStyle = BG; b.fillRect(0, 0, W, H);
        this._safeDraw(inS, b, W, H, this._fade.elapsed, clamp(this._fade.elapsed / HOLD_S, 0, 1));
        const alpha = smooth(this._fade.elapsed / Math.max(0.04, this._fadeS));
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.drawImage(this._bufA, 0, 0);
        ctx.globalAlpha = alpha;
        ctx.drawImage(this._bufB, 0, 0);
        ctx.globalAlpha = 1;
        ctx.setTransform(kx, 0, 0, ky, 0, 0);
      } else {
        // no buffers available: hard cut
        ctx.setTransform(kx, 0, 0, ky, 0, 0);
        ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
        this._safeDraw(inS, ctx, W, H, this._fade.elapsed, clamp(this._fade.elapsed / HOLD_S, 0, 1));
      }
    } else {
      ctx.setTransform(kx, 0, 0, ky, 0, 0);
      ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
      this._safeDraw(this.SCENES[this.cur] || this.SCENES[0], ctx, W, H, this.curT, clamp(this.curT / HOLD_S, 0, 1));
    }
    this.debug.feedDraws++;
    this.debug.lastFeedMs = Math.round((performance.now() - t0) * 10) / 10;
  },

  _advance(dt) {
    const N = this.SCENES.length;
    if (!N) return;
    if (this._fade) {
      this._fade.elapsed += dt;
      if (this._fade.elapsed >= this._fadeS) {
        const carry = this._fade.elapsed;
        this.cur = this._fade.to;
        this.curT = carry;
        this._fade = null;
      }
      return;
    }
    this.curT += dt;
    if (this.curT >= HOLD_S) {
      const to = (this.cur + 1) % N;
      if (this._reduced || N < 2) {
        this.cur = to; this.curT = 0;
        this._emit();
      } else {
        this.curT = HOLD_S;
        this._fade = { to, elapsed: 0 };
        this._emit(to);   // the feed tag follows the incoming scene as it fades in
      }
    }
  },

  /* ── loop ──────────────────────────────────────────────────────── */

  _tick(now) {
    this._raf = 0;
    if (!this.started) { this._lastTick = 0; return; }
    if (!this.visible()) { this._lastTick = 0; this._dtAcc = 0; this._boardAcc = 0; return; }
    if (!this._lastTick) this._lastTick = now;
    let dt = (now - this._lastTick) / 1000;
    this._lastTick = now;
    if (!(dt > 0)) dt = 0;
    if (dt > 0.15) dt = 0.15;
    this._dtAcc += dt;
    this._boardAcc += dt;
    this.debug.frames++;

    // Re-measure on a dirty flag (ResizeObserver / resize) or every SIZE_POLL_MS.
    if (this._sizeDirty || now - this._lastSizeCheck > SIZE_POLL_MS) {
      this._sizeDirty = false;
      this._lastSizeCheck = now;
      this._sizeFeed(false);
      this._sizeBoard(false);
    }
    if (now - this._lastFeedDraw >= FEED_FRAME_MS - 1) {
      const step = this._dtAcc;
      this._dtAcc = 0;
      this._lastFeedDraw = now;
      this._advance(step);
      this._drawFeed();
    }
    if (this.bctx && now - this._lastBoardDraw >= BOARD_FRAME_MS - 1) {
      this._lastBoardDraw = now;
      this._boardT += this._boardAcc;
      this._boardAcc = 0;
      this._drawBoard();
    }
    this._raf = requestAnimationFrame((t) => this._tick(t));
  },

  /* ── threat board ──────────────────────────────────────────────── */

  _sizeBoard(force) {
    const cv = this.board;
    if (!cv) return false;
    const r = cv.getBoundingClientRect();
    const W = r.width, H = r.height;
    if (!(W > 2 && H > 2)) { this._boardW = 0; this._boardH = 0; return false; }
    let k = this._dpr();
    const side = Math.max(W, H) * k;
    if (side > BOARD_MAX_SIDE) k = BOARD_MAX_SIDE / Math.max(W, H);
    const pw = Math.max(2, Math.round(W * k));
    const ph = Math.max(2, Math.round(H * k));
    this._boardW = W; this._boardH = H;
    this._bkx = pw / W; this._bky = ph / H;
    if (pw !== cv.width || ph !== cv.height) { cv.width = pw; cv.height = ph; }
    if (!this.bctx) { try { this.bctx = cv.getContext('2d'); } catch (err) { this.bctx = null; } }
    return true;
  },

  _landGeo(W, H) {
    const key = Math.round(W) + 'x' + Math.round(H);
    const hit = landCache.get(key);
    if (hit) return hit;
    const mx = W * 0.035, my = H * 0.06, aw = W - mx * 2, ah = H * 0.86;
    const cw = aw / MAP_COLS, ch = ah / MAP_ROWS;
    const r = clamp(Math.min(cw, ch) * 0.46, 0.75, 2.6);
    const dots = [];
    for (let row = 0; row < MAP_ROWS; row++) {
      for (let col = 0; col < MAP_COLS; col++) {
        if (!LAND_GRID[row][col]) continue;
        const coast = !landAt(row, col - 1) || !landAt(row, col + 1) || !landAt(row - 1, col) || !landAt(row + 1, col);
        const h = (col * 7 + row * 13) % 5;
        const style = coast
          ? (h < 2 ? '#4d6873' : '#42606c')
          : (h < 2 ? '#3a4f5a' : h < 4 ? '#2f4049' : '#2c383f');
        const x = Math.round((mx + (col + 0.5) * cw - r / 2) * 10) / 10;
        const y = Math.round((my + (row + 0.5) * ch - r / 2) * 10) / 10;
        dots.push(x, y, style);
      }
    }
    const geo = { dots, r, mx, my, aw, ah };
    if (landCache.size > 16) landCache.clear();
    landCache.set(key, geo);
    return geo;
  },

  _drawBoard() {
    if (!this._boardW || !this._boardH || !this.bctx) return;
    const ctx = this.bctx, W = this._boardW, H = this._boardH;
    const t0 = performance.now();
    const t = this._boardT || 0;
    const geo = this._landGeo(W, H);
    ctx.setTransform(this._bkx, 0, 0, this._bky, 0, 0);

    // Backplate + dim grid.
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(140,180,190,0.065)';
    const gx = Math.max(4, Math.round(W / 8)), gy = Math.max(3, Math.round(H / 5));
    for (let x = gx; x < W; x += gx) ctx.fillRect(Math.round(x), 0, 1, H);
    for (let y = gy; y < H; y += gy) ctx.fillRect(0, Math.round(y), W, 1);

    // Radar sweep under the land dots (one moving wedge + two range rings).
    const cx = geo.mx + geo.aw * 0.5, cy = geo.my + geo.ah * 0.5;
    const R = Math.hypot(geo.aw, geo.ah) * 0.56;
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(140,190,180,0.07)';
    for (const f of [0.42, 0.78]) { ctx.beginPath(); ctx.arc(cx, cy, R * f, 0, TAU); ctx.stroke(); }
    const ang = this._reduced ? -0.6 : -0.9 + t * 0.7;
    const trail = 0.55;
    ctx.fillStyle = 'rgba(150,205,185,0.05)';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, ang - trail, ang); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(165,220,200,0.2)';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R); ctx.stroke();

    // Land dots.
    const dots = geo.dots;
    for (let i = 0; i < dots.length; i += 3) {
      ctx.fillStyle = dots[i + 2];
      ctx.fillRect(dots[i], dots[i + 1], geo.r, geo.r);
    }

    // Hot pips: ignite one by one in a 14 s wave, pulse, then fade for the next wave.
    const ct = ((t % PIP_CYCLE) + PIP_CYCLE) % PIP_CYCLE;
    const fadeEnd = this._reduced ? 0 : clamp((PIP_CYCLE - ct) / 1.4, 0, 1);
    const base0 = clamp(geo.r * 1.6, 1.3, 3.4);
    for (let i = 0; i < PIPS.length; i++) {
      const p = PIPS[i];
      const age = ct - p.ti;
      if (age < 0) continue;
      const grow = clamp(age / 0.55, 0, 1) * fadeEnd;
      if (grow <= 0.01) continue;
      const px = geo.mx + p.x * geo.aw, py = geo.my + p.y * geo.ah;
      const pulse = this._reduced ? 0.9 : 0.72 + 0.28 * Math.sin(t * 2.3 + i * 1.7);
      if (!this._reduced && age < 1.5) {
        const rp = clamp(age / 1.5, 0, 1);
        ctx.globalAlpha = (1 - rp) * 0.6 * fadeEnd;
        ctx.strokeStyle = p.col;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(px, py, base0 + rp * Math.max(7, base0 * 4.2), 0, TAU); ctx.stroke();
      }
      ctx.globalAlpha = grow * pulse;
      ctx.fillStyle = p.col;
      ctx.fillRect(px - base0, py - base0, base0 * 2, base0 * 2);
      ctx.globalAlpha = grow;
      ctx.fillStyle = p.hot;
      ctx.fillRect(px - base0 * 0.42, py - base0 * 0.42, base0 * 0.84, base0 * 0.84);
      ctx.globalAlpha = 1;
    }

    // Slow scan bar + frame.
    const sy = ((t * 0.11) % 1) * H;
    ctx.fillStyle = 'rgba(200,230,220,0.07)';
    ctx.fillRect(0, Math.round(sy), W, Math.max(1, H * 0.012));
    ctx.strokeStyle = 'rgba(140,180,190,0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, W - 1, H - 1);

    this.debug.boardDraws++;
    this.debug.lastBoardMs = Math.round((performance.now() - t0) * 10) / 10;
  }
};

// Land-dot geometry cache (kept at module scope so it survives re-init).
const landCache = new Map();
