// GLOBAL C2 // V3.1 — MENU STAGE: AI-picture situation wall.
// Owns the main feed (#mnFeed) and the small threat board (#mnBoard) on the menu wall.
// All scenery is AI-generated art in ./ai/ (menu_*.webp + menu_board.webp). This module only
// schedules the feed, sizes the canvases, crossfades and composites the stills with slow camera
// moves, and paints the threat board. Scene order, tags, cadence and the public API are unchanged.
//
// Scene order (rotates while the menu is open):
//   a_bridge → a_rooftop → a_pharmacy → a_ward → a_airport → b_harbour → b_subway → b_riot → b_lab → b_rural → b_tower → a_quarantine
// Timing: HOLD_S per scene, FADE_S crossfade (HOLD_S = 7.5 s; reduced motion = hard cut).
// Each scene on #mnFeed gets a slow camera move so the feed always drifts even on a still.

const BG = '#05090b';
const AI_DIR = './ai/';
const HOLD_S = 7.5;
const FADE_S = 0.45;
const FADE_REDUCED_S = 0.12;
const FEED_FRAME_MS = 30;      // ~33 fps for the big feed
const BOARD_FRAME_MS = 46;     // ~21 fps for the small board
const FEED_MAX_SIDE = 1600;    // backing-store caps (the feed never needs more than this)
const FEED_MAX_AREA = 2400000;
const BOARD_MAX_SIDE = 800;
const SIZE_POLL_MS = 600;
const SCENE_DEFS = [
  { key: 'a_bridge', tag: 'LOCKDOWN' },
  { key: 'a_rooftop', tag: 'CURFEW' },
  { key: 'a_pharmacy', tag: 'PANIC BUYING' },
  { key: 'a_ward', tag: 'TRIAGE' },
  { key: 'a_airport', tag: 'GROUNDED' },
  { key: 'b_harbour', tag: 'QUARANTINE' },
  { key: 'b_subway', tag: 'LAST TRAIN' },
  { key: 'b_riot', tag: 'CIVIL UNREST' },
  { key: 'b_lab', tag: 'BIOHAZARD' },
  { key: 'b_rural', tag: 'EVACUATION' },
  { key: 'b_tower', tag: 'BLACKOUT' },
  { key: 'a_quarantine', tag: 'QUARANTINE ZONE' }
];

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c); };
const wrapIndex = (n, len) => ((Math.round(Number(n) || 0) % len) + len) % len;

function sceneKb(index, p, reduced) {
  if (reduced) return { z: 1.06, x: 0, y: 0 };
  const q = smooth(clamp01(p));
  switch (index % 4) {
    case 0: return { z: 1.04 + 0.10 * q, x: 0.02 + 0.05 * q, y: -0.02 + 0.04 * q };
    case 1: return { z: 1.12 - 0.06 * q, x: -0.03 + 0.06 * q, y: 0.02 - 0.03 * q };
    case 2: return { z: 1.06 + 0.09 * q, x: -0.02 - 0.04 * q, y: 0.02 + 0.03 * q };
    default: return { z: 1.11 - 0.05 * q, x: 0.03 - 0.06 * q, y: -0.02 - 0.04 * q };
  }
}

// Cover-fit one image into W×H with zoom and a small pan offset (ox, oy in roughly -0.1..0.1).
function drawCover(ctx, img, W, H, zoom, ox, oy) {
  if (!img || !img.naturalWidth) return;
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom;
  const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
  const x = (W - dw) * (0.5 + ox);
  const y = (H - dh) * (0.5 + oy);
  ctx.drawImage(img, x, y, dw, dh);
}

export const MenuStage = {
  SCENES: [], PICS: [], cur: 0, curT: 0, onScene: null, started: false,
  debug: { frames: 0, feedDraws: 0, boardDraws: 0, lastFeedMs: 0, lastBoardMs: 0, lastError: '' },
  host: null, feed: null, board: null, intro: null, fctx: null, bctx: null,
  _imgs: null, _boardImg: null,
  _inited: false, _ro: false, _watched: false, _resizeObs: null,
  _raf: 0, _lastTick: 0, _dtAcc: 0, _lastFeedDraw: 0, _lastSizeCheck: 0,
  _boardAcc: 0, _boardT: 0, _lastBoardDraw: 0,
  _sizeDirty: false, _fade: null, _fadeS: FADE_S, _reduced: false,
  _feedW: 0, _feedH: 0, _kx: 1, _ky: 1, _boardW: 0, _boardH: 0, _bkx: 1, _bky: 1,

  _dpr() { return Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 3); },

  _loadImages() {
    if (this._imgs) return;
    this._imgs = {};
    for (const s of SCENE_DEFS) {
      const im = new Image();
      im.decoding = 'async';
      im.src = AI_DIR + 'menu_' + s.key + '.webp';
      this._imgs[s.key] = im;
    }
    const b = new Image();
    b.decoding = 'async';
    b.src = AI_DIR + 'menu_board.webp';
    this._boardImg = b;
  },

  init() {
    this.host = document.getElementById('briefingOverlay');
    this.feed = document.getElementById('mnFeed');
    this.board = document.getElementById('mnBoard');
    this.intro = document.getElementById('introOverlay');
    this._loadImages();
    try { if (this.feed && !this.fctx) this.fctx = this.feed.getContext('2d'); } catch (err) { this.fctx = null; }
    try { if (this.board && !this.bctx) this.bctx = this.board.getContext('2d'); } catch (err) { this.bctx = null; }
    this.SCENES = SCENE_DEFS.map((s) => ({ key: s.key, tag: String(s.tag).toUpperCase() }));
    this.PICS = this.SCENES.map((s) => s.key);
    if (this.cur >= this.SCENES.length) this.cur = 0;
    this._inited = true;
    try { this._reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (err) { this._reduced = false; }
    this._fadeS = this._reduced ? FADE_REDUCED_S : FADE_S;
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
      const now = performance.now();
      this._sizeFeed(true);
      this._sizeBoard(true);
      this._lastSizeCheck = now;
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
      this._lastFeedDraw = 0;
      this._lastBoardDraw = 0;
      this._ensureLoop();
    }
    return true;
  },

  stop() {
    this.started = false;
    if (this._raf) { try { cancelAnimationFrame(this._raf); } catch (err) { /* ignore */ } }
    this._raf = 0; this._lastTick = 0;
  },

  refresh() {
    if (!this._inited) { if (!this.init()) return; }
    this._sizeDirty = false;
    this._sizeFeed(true);
    this._sizeBoard(true);
    this._drawFeed();
    this._drawBoard();
    const now = performance.now();
    this._lastFeedDraw = now; this._lastBoardDraw = now; this._lastSizeCheck = now;
    if (this.started && this.visible()) this._ensureLoop();
  },

  step(n) {
    if (!this._inited) this.init();
    const N = this.SCENES.length;
    if (!N) return;
    this.cur = wrapIndex(n, N);
    this.curT = 0;
    this._fade = null;
    if (this.visible()) { this._sizeFeed(false); this._drawFeed(); }
    this._emit();
    if (this.started && this.visible()) { this._lastFeedDraw = 0; this._ensureLoop(); }
  },

  next() { this.step(this.cur + 1); },
  currentKey() { const s = this.SCENES[this.cur]; return s ? s.key : ''; },

  _ensureLoop() {
    if (this._raf || !this.started) return;
    this._lastTick = 0;
    this._raf = requestAnimationFrame((t) => this._tick(t));
  },

  _emit(idx) {
    if (typeof this.onScene !== 'function') return;
    const i = typeof idx === 'number' ? idx : this.cur;
    const s = this.SCENES[i];
    if (!s) return;
    try { this.onScene({ index: i + 1, key: s.key, tag: String(s.tag).toUpperCase() }); } catch (err) { /* UI hook */ }
  },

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
    const pw = Math.max(2, Math.round(W * k)), ph = Math.max(2, Math.round(H * k));
    const resized = pw !== cv.width || ph !== cv.height;
    this._feedW = W; this._feedH = H; this._kx = pw / W; this._ky = ph / H;
    if (resized) { cv.width = pw; cv.height = ph; }
    return force || resized;
  },

  _sizeBoard(force) {
    const cv = this.board;
    if (!cv) return false;
    const r = cv.getBoundingClientRect();
    const W = r.width, H = r.height;
    if (!(W > 2 && H > 2)) { this._boardW = 0; this._boardH = 0; return false; }
    const dpr = this._dpr();
    let k = dpr;
    const side = Math.max(W, H) * k;
    if (side > BOARD_MAX_SIDE) k *= BOARD_MAX_SIDE / side;
    const pw = Math.max(2, Math.round(W * k)), ph = Math.max(2, Math.round(H * k));
    const resized = pw !== cv.width || ph !== cv.height;
    this._boardW = W; this._boardH = H; this._bkx = pw / W; this._bky = ph / H;
    if (resized) { cv.width = pw; cv.height = ph; }
    return force || resized;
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
        // Start the crossfade; report the cut now so the tag and feed code follow the incoming scene.
        this.curT = HOLD_S;
        this._fade = { to, elapsed: 0 };
        this._emit(to);
      }
    }
  },

  _drawScene(ctx, idx, clock, W, H) {
    const s = this.SCENES[idx];
    if (!s) return;
    const img = this._imgs && this._imgs[s.key];
    const p = clamp01(clock / (HOLD_S + FADE_S));
    const kb = sceneKb(idx, p, this._reduced);
    drawCover(ctx, img, W, H, kb.z, kb.x, kb.y);
  },

  _drawFeed() {
    const cv = this.feed;
    if (!cv || !this._feedW || !this._feedH) return;
    const ctx = this.fctx || (this.fctx = cv.getContext ? cv.getContext('2d') : null);
    const N = this.SCENES.length;
    if (!ctx || !N) return;
    const W = this._feedW, H = this._feedH;
    const t0 = performance.now();
    try {
      ctx.setTransform(this._kx, 0, 0, this._ky, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, W, H);
      if (this._fade) {
        const to = this._fade.to;
        this._drawScene(ctx, this.cur, Math.min(this.curT, HOLD_S), W, H);
        ctx.globalAlpha = smooth(this._fade.elapsed / Math.max(0.04, this._fadeS));
        this._drawScene(ctx, to, this._fade.elapsed, W, H);
        ctx.globalAlpha = 1;
      } else {
        this._drawScene(ctx, this.cur, Math.min(this.curT, HOLD_S), W, H);
      }
      this.debug.feedDraws++;
      this.debug.lastFeedMs = Math.round((performance.now() - t0) * 10) / 10;
    } catch (err) {
      this.debug.lastError = String((err && err.message) || err);
      try {
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
        ctx.fillStyle = BG; ctx.fillRect(0, 0, cv.width, cv.height);
      } catch (e2) { /* ignore */ }
    }
  },

  _drawBoard() {
    const cv = this.board;
    if (!cv || !this.bctx || !this._boardW || !this._boardH) return;
    const ctx = this.bctx;
    const W = this._boardW, H = this._boardH;
    const t0 = performance.now();
    try {
      ctx.setTransform(this._bkx, 0, 0, this._bky, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, W, H);
      drawCover(ctx, this._boardImg, W, H, 1.05, 0, 0);
      // Slow scan bar so the board reads as a live display.
      const sy = ((this._boardT * 0.13) % 1) * H;
      ctx.fillStyle = 'rgba(200,230,220,0.08)';
      ctx.fillRect(0, Math.round(sy), W, Math.max(1, H * 0.02));
      ctx.strokeStyle = 'rgba(140,180,190,0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, Math.max(0, W - 1), Math.max(0, H - 1));
      this.debug.boardDraws++;
      this.debug.lastBoardMs = Math.round((performance.now() - t0) * 10) / 10;
    } catch (err) {
      this.debug.lastError = String((err && err.message) || err);
      try {
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
        ctx.fillStyle = BG; ctx.fillRect(0, 0, cv.width, cv.height);
      } catch (e2) { /* ignore */ }
    }
  },

  _tick(now) {
    this._raf = 0;
    if (!this.started) { this._lastTick = 0; return; }
    if (!this.visible()) { this._lastTick = 0; this._dtAcc = 0; this._boardAcc = 0; return; }
    if (!this._lastTick) this._lastTick = now;
    let dt = (now - this._lastTick) / 1000;
    this._lastTick = now;
    if (!(dt > 0)) dt = 0;
    if (dt > 0.15) dt = 0.15;
    this._dtAcc += dt; this._boardAcc += dt;
    this.debug.frames++;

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
  }
};
