// GLOBAL C2 // COLD OPEN — "THE LAST NORMAL MORNING" (AI STILLS EDITION)
// A 37.4-second film in one visual language, cut to the Last Stand score.
// 0.0–30.4: AI-generated stills (./ai/intro_*.webp) move from a normal morning to the collapse and the
//            night-street shot. Slow camera moves, the fade-in and the fade to black are painted on the 2D canvas.
// 30.4–30.7: a held black beat, then (from 30.7) the GLOBAL C2 end card: the AI amber night street
//            (intro_title.webp) under a hazard-tape HTML/CSS lockup with feed bars.
// Every word is HTML built inside #introOverlay. The canvas draws pictures only.
// The film starts the Last Stand score low and climbs to full level at the cut to black (Game.audio.coldOpenCrescendo).
// A finished film with holdScore leaves the score on air for the lobby (onDone receives holdScore);
// a skipped film fades it out.
import { Game, clamp } from './engine.js?v=bc36';
import { CITY_DEFS } from './data.js?v=bc36';

const INTRO_TIMING = Object.freeze({
  DAWN: 0, PLATFORM: 3.8, HOSPITAL: 7.0, NEWSDESK: 10.2, MAP: 13.4, CONVOY: 17.2, BARRICADE: 19.6, CHECKPOINT: 22.0, LONE: 23.2,
  KILL: 24.4, IMPACT: 26.1, BLACK: 30.4, TITLE: 30.7, TITLE_FULL: 31.5, FADE: 36.3, END: 37.4
});

const PREF_KEY = 'gc2.intro.pref';
const SEEN_KEY = 'gc2.intro.seen';
const AI_DIR = './ai/';

export function readIntroPref() {
  try { const v = localStorage.getItem(PREF_KEY); return v === 'always' || v === 'off' ? v : 'first'; } catch (err) { return 'first'; }
}
export function writeIntroPref(v) {
  const val = v === 'always' || v === 'off' ? v : 'first';
  try { localStorage.setItem(PREF_KEY, val); } catch (err) { /* storage blocked */ }
  return val;
}
export function readIntroSeen() {
  try { return localStorage.getItem(SEEN_KEY) === '1'; } catch (err) { return false; }
}
export function markIntroSeen() {
  try { localStorage.setItem(SEEN_KEY, '1'); } catch (err) { /* storage blocked */ }
}

/* ── shot table (absolute film seconds) + slow camera move per still ──
   kb = [z0, x0, y0, z1, x1, y1]. z > 1 leaves room to pan. */
const FILM = [
  { key: 'dawn_city', t0: 0, t1: 3.8, beat: 1, kb: [1.04, 0.01, 0.02, 1.12, 0.03, -0.02] },
  { key: 'platform', t0: 3.8, t1: 7.0, beat: 1, kb: [1.12, -0.03, 0.02, 1.06, 0.02, -0.01] },
  { key: 'hospital', t0: 7.0, t1: 10.2, beat: 1, kb: [1.06, 0.02, 0.01, 1.13, -0.02, -0.02] },
  { key: 'newsdesk', t0: 10.2, t1: 13.4, beat: 2, kb: [1.10, -0.03, 0.0, 1.06, 0.03, 0.0] },
  { key: 'map_table', t0: 13.4, t1: 17.2, beat: 2, kb: [1.05, 0.02, -0.02, 1.12, -0.03, 0.02] },
  { key: 'convoy', t0: 17.2, t1: 19.6, beat: 3, kb: [1.08, -0.03, 0.02, 1.12, 0.02, 0.0] },
  { key: 'barricade', t0: 19.6, t1: 22.0, beat: 3, kb: [1.12, 0.03, 0.0, 1.07, -0.02, 0.01] },
  { key: 'checkpoint', t0: 22.0, t1: 23.2, beat: 3, kb: [1.06, 0.02, 0.0, 1.12, -0.02, 0.0] },
  { key: 'lone_street', t0: 23.2, t1: 24.4, beat: 3, kb: [1.04, 0.0, 0.02, 1.10, 0.0, -0.01] },
  { key: 'kill', t0: 24.4, t1: 30.4, beat: 4, kb: [1.06, 0.02, 0.0, 1.14, -0.02, -0.02] },
  { key: 'black', t0: 30.4, t1: 30.7, beat: 4 },
  { key: 'title', t0: 30.7, t1: 37.4, beat: 5, kb: [1.04, 0.0, 0.02, 1.10, 0.02, -0.02] }
];
const IMG_KEYS = ['dawn_city', 'platform', 'hospital', 'newsdesk', 'map_table', 'convoy', 'barricade', 'checkpoint', 'lone_street', 'kill', 'title'];
const IMG = Object.create(null);
let imagesAsked = false;
function loadIntroImages() {
  if (imagesAsked) return;
  imagesAsked = true;
  for (const key of IMG_KEYS) {
    const im = new Image();
    im.decoding = 'async';
    im.src = AI_DIR + 'intro_' + key + '.webp';
    IMG[key] = im;
  }
}

// Escalation stamps over the collapse shots: [start, end, text].
const STAMPS = [
  [14.4, 17.05, 'CONTAINMENT FAILING'],
  [17.6, 19.5, 'BORDERS CLOSING'],
  [20.1, 21.9, 'CITIES GOING DARK'],
  [22.3, 23.15, 'STAY INDOORS']
];

/* ── deterministic helpers ────────────────────────────────────────── */
function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function winFade(t, a, b, fin, fout) {
  if (t < a || t > b) return 0;
  const i = clamp((t - a) / Math.max(0.001, fin), 0, 1);
  const o = clamp((b - t) / Math.max(0.001, fout), 0, 1);
  return Math.min(i, o);
}
function easeOut3(x) { const c = clamp(x, 0, 1); return 1 - Math.pow(1 - c, 3); }
function reducedMotion() {
  try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (err) { return false; }
}
function shotAt(t) {
  for (let i = FILM.length - 1; i >= 0; i--) if (t >= FILM[i].t0) return FILM[i];
  return FILM[0];
}
function drawCover(ctx, img, W, H, zoom, ox, oy) {
  if (!img || !img.naturalWidth) return;
  const s = Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom;
  const dw = img.naturalWidth * s, dh = img.naturalHeight * s;
  const x = (W - dw) * (0.5 + ox * 0.5);
  const y = (H - dh) * (0.5 + oy * 0.5);
  ctx.drawImage(img, x, y, dw, dh);
}
function kbAt(kb, p, reduced) {
  if (!kb) return { z: 1.04, x: 0, y: 0 };
  if (reduced) return { z: (kb[0] + kb[3]) * 0.5, x: 0, y: 0 };
  const c = clamp(p, 0, 1);
  const q = c * c * (3 - 2 * c);
  return { z: kb[0] + (kb[3] - kb[0]) * q, x: kb[1] + (kb[4] - kb[1]) * q, y: kb[2] + (kb[5] - kb[2]) * q };
}

// Pick the region/hub shown in the captions and headlines. With a live run context (ALWAYS mode / replay)
// the run's Patient Zero region is used; otherwise a seeded region is drawn from CITY_DEFS.
function pickContext(context, seed) {
  const r = mulberry(seed >>> 0);
  const map = new Map();
  for (const d of CITY_DEFS) { if (!map.has(d[3])) map.set(d[3], []); map.get(d[3]).push([d[1], d[2]]); }
  const regions = [...map.keys()];
  const region = context && context.region && map.has(context.region) ? context.region : regions[Math.floor(r() * regions.length)];
  let hub = context && context.hub ? context.hub : null;
  let country = context && context.country ? context.country : null;
  const pool = map.get(region) || map.get(regions[0]);
  if (!hub) { const p = pool[Math.floor(r() * pool.length)]; hub = p[0]; country = country || p[1]; }
  if (!country) country = (pool.find(p => p[0] === hub) || pool[0])[1];
  let rb = regions[(regions.indexOf(region) + 1 + Math.floor(r() * (regions.length - 1))) % regions.length];
  if (rb === region) rb = regions[(regions.indexOf(region) + 1) % regions.length];
  const poolB = map.get(rb) || pool;
  const pickB = poolB[Math.floor(r() * poolB.length)];
  return { region: String(region).toUpperCase(), hub: String(hub).toUpperCase(), country: String(country).toUpperCase(), regionB: String(rb).toUpperCase(), hubB: String(pickB[0]).toUpperCase() };
}

function buildTimeline(context = null, seed = 1) {
  const C = pickContext(context, seed);
  const shots = FILM.map((s, i) => ({ t0: s.t0, t1: s.t1, dur: Math.round((s.t1 - s.t0) * 1000) / 1000, key: s.key, beat: s.beat, seed: (seed + i * 131) >>> 0 }));
  return { shots, context: C, total: INTRO_TIMING.END };
}

/* ── intro controller ──────────────────────────────────────────────── */
export const Intro = {
  dom: null, ctx: null, canvas: null, W: 0, H: 0, scale: 1,
  playing: false, t: 0, total: INTRO_TIMING.END, raf: 0, lastNow: 0,
  shots: [], ctxInfo: null, onDone: null, variant: 'steel', context: null, seed: 1,
  audioWant: false, audioOn: false, _score: false, _holdScore: false,
  _newsAsked: false, _newsStopped: false, _bound: false, _hintOn: false, _reduced: false,
  _holdClock: false, _shot: '', _resizeT: 0, _c: {},

  init() {
    if (this._bound) return true;
    const overlay = document.getElementById('introOverlay');
    if (!overlay) return false;
    loadIntroImages();
    overlay.classList.add('i2-overlay');
    overlay.innerHTML = [
      '<canvas class="i2-canvas" aria-hidden="true"></canvas>',
      '<div class="i2-vig" aria-hidden="true"></div>',
      '<div class="i2-bug" aria-hidden="true"><i></i><span>GNN-7</span></div>',
      '<div class="i2-cap" aria-hidden="true"><span class="i2-cap-kick"></span><span class="i2-cap-main"></span></div>',
      '<div class="i2-news" aria-hidden="true"><span class="i2-news-chip">GNN-7</span><span class="i2-news-head"></span></div>',
      '<div class="i2-stamp" aria-hidden="true"></div>',
      '<div class="i2-unit" aria-hidden="true"><span class="i2-unit-net">GNN-7</span><span class="i2-unit-sep">//</span><span>FIELD UNIT 3</span></div>',
      '<div class="i2-title" data-variant="steel" hidden aria-hidden="true">',
        '<div class="i2-end-top">',
          '<span class="i2-end-live"><i aria-hidden="true"></i><b>LIVE</b><span>EMERGENCY FEED <em>//</em> CAM-04</span></span>',
          '<span class="i2-end-nope"><b>NO HOPE</b><span><em>//</em> 22:41 UTC</span></span>',
        '</div>',
        '<div class="i2-title-in">',
          '<span class="i2-end-tape i2-end-tape-top" aria-hidden="true"></span>',
          '<div class="i2-end-lock">',
            '<span class="i2-end-word">GLOBAL C2</span>',
            '<span class="i2-end-route" aria-hidden="true"><span class="i2-end-rule"></span><span class="i2-end-dot"></span></span>',
            '<span class="i2-end-sub">BIO-THREAT SIMULATOR</span>',
          '</div>',
          '<span class="i2-end-tape i2-end-tape-bot" aria-hidden="true"></span>',
        '</div>',
        '<div class="i2-end-bot"><span>DAY 01 <em>//</em> 22:41 UTC <em>//</em> SECTOR OVERRUN <em>//</em> <b>[NO HOPE]</b></span></div>',
      '</div>',
      '<button class="i2-audio" type="button" hidden>TAP FOR SOUND</button>',
      '<button class="i2-skip" type="button">[ SKIP ]</button>'
    ].join('');
    const q = (sel) => overlay.querySelector(sel);
    const canvas = q('.i2-canvas');
    let ctx = null;
    try { ctx = canvas.getContext('2d', { alpha: false }); } catch (err) { ctx = null; }
    if (!ctx) return false;
    this.canvas = canvas;
    this.ctx = ctx;
    this.dom = {
      overlay, canvas,
      vig: q('.i2-vig'),
      bug: q('.i2-bug'),
      cap: q('.i2-cap'), capKick: q('.i2-cap-kick'), capMain: q('.i2-cap-main'),
      news: q('.i2-news'), newsHead: q('.i2-news-head'),
      stamp: q('.i2-stamp'),
      unit: q('.i2-unit'),
      title: q('.i2-title'), titleIn: q('.i2-title-in'),
      endTop: q('.i2-end-top'), endBot: q('.i2-end-bot'),
      endTapeTop: q('.i2-end-tape-top'), endTapeBot: q('.i2-end-tape-bot'),
      endWord: q('.i2-end-word'), endRule: q('.i2-end-rule'), endDot: q('.i2-end-dot'), endSub: q('.i2-end-sub'),
      skip: q('.i2-skip'), audioHint: q('.i2-audio')
    };
    const d = this.dom;
    d.title.style.opacity = '0';
    d.title.hidden = true;

    d.skip.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); this.skip(); });
    d.audioHint.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); this._unlockAudio(); });
    overlay.addEventListener('pointerdown', () => {
      if (!this.playing) return;
      this._unlockAudio();
    }, { passive: true });
    window.addEventListener('keydown', (e) => {
      if (!this.playing || e.repeat) return;
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.skip(); }
    }, true);
    window.addEventListener('resize', () => {
      clearTimeout(this._resizeT);
      this._resizeT = setTimeout(() => {
        if (!this.available()) return;
        this._resize();
        if (this.playing) this._paint(this.t);
      }, 120);
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.playing) this.skip(); });
    // Keep the keydown capture handler from leaking into the game when the film is idle: it returns early.
    this._bound = true;
    return true;
  },

  available() { return !!(this.dom && this.ctx); },
  isActive() { return !!this.playing; },

  _resize() {
    const d = this.dom; if (!d) return;
    const W = Math.max(2, Math.round(window.innerWidth || d.overlay.clientWidth || 2));
    const H = Math.max(2, Math.round(window.innerHeight || d.overlay.clientHeight || 2));
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (d.canvas.width !== pw) d.canvas.width = pw;
    if (d.canvas.height !== ph) d.canvas.height = ph;
    this.W = W; this.H = H; this.scale = dpr;
  },

  /* ── audio ──────────────────────────────────────────────────────── */
  _syncAudioHint() {
    const d = this.dom; if (!d) return;
    let want = false;
    try {
      const A = Game.audio;
      want = !!(this.playing && !this.audioOn && this.t < INTRO_TIMING.BLACK - 0.15 && A && A.enabled !== false && (A.volume || 0.7) > 0);
    } catch (err) { want = false; }
    if (this._hintOn !== want) { this._hintOn = want; d.audioHint.hidden = !want; }
  },

  _unlockAudio() {
    if (!this.playing) return;
    this.audioWant = true;
    let A = null;
    try { A = Game.audio; } catch (err) { A = null; }
    if (!A) return;
    try { if (A.unlocked && A.ctx && A.ctx.state === 'running') { this._audioStart(); return; } A.unlock(); } catch (err) { /* ignore */ }
    if (!this.audioOn) {
      const ctx = A.ctx;
      if (ctx && ctx.state !== 'running' && ctx.resume) {
        try {
          const pr = ctx.resume();
          if (pr && pr.then) pr.then(() => { if (this.playing && !this.audioOn) this._audioStart(); }).catch(() => {});
        } catch (err) { /* ignore */ }
      }
    }
    this._audioStart();
  },

  _audioStart() {
    if (this.audioOn || !this.playing || !this.audioWant) return false;
    let A = null;
    try { A = Game.audio; } catch (err) { A = null; }
    if (!A) return false;
    let ctx = A.ctx;
    if (!ctx || !A.unlocked || ctx.state !== 'running') {
      try { A.unlock(); } catch (err) { /* ignore */ }
      ctx = A.ctx;
    }
    if (!ctx || ctx.state !== 'running' || A.enabled === false || (A.volume || 0.7) <= 0 || !A.master) { this._syncAudioHint(); return false; }
    const t = this.t;
    if (t >= INTRO_TIMING.BLACK - 0.15) { this._syncAudioHint(); return false; }
    this.audioOn = true;
    // The Last Stand score climbs slowly to full level at the cut to black. If it starts late (decode time or a
    // late unlock tap), the crescendo and the start offset use the film clock so the hit at 26.1 s stays on the shot.
    try { if (typeof A.coldOpenCrescendo === 'function') A.coldOpenCrescendo(() => Math.max(0.3, INTRO_TIMING.BLACK - this._scoreOffset())); } catch (err) { /* ignore */ }
    // Quiet news desk bed under the morning → newsroom section, stopping as the film cuts to the kill shot.
    if (!this._newsAsked && t < INTRO_TIMING.KILL - 0.3) {
      try {
        if (typeof A.startIntroNewsBed === 'function') {
          this._newsAsked = true;
          const late = t >= INTRO_TIMING.NEWSDESK;
          A.startIntroNewsBed({ delay: Math.max(0, INTRO_TIMING.NEWSDESK - t), fadeIn: late ? 0.8 : 1.8, gain: 0.11, cutoff: 1500 });
        }
      } catch (err) { /* ignore */ }
    }
    this._syncAudioHint();
    return true;
  },

  // Film clock right now, clamped to the cut to black. The score reads this when it starts late.
  _scoreOffset() {
    if (!this.playing) return 0;
    const el = this.t + (this._holdClock ? 0 : Math.max(0, (performance.now() - this.lastNow) / 1000));
    return clamp(el, 0, INTRO_TIMING.BLACK);
  },

  /* ── play / skip / finish ───────────────────────────────────────── */
  play(opts = {}) {
    if (!this.init()) return false;
    if (this.playing) this._finish(true);
    this.onDone = typeof opts.onDone === 'function' ? opts.onDone : null;
    this.variant = opts.variant === 'pathogen' ? 'pathogen' : 'steel';
    this.context = opts.context || null;
    this._holdScore = opts.holdScore === true;
    this.seed = ((Date.now() & 0xffffffff) ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
    const tl = buildTimeline(this.context, this.seed);
    this.shots = tl.shots; this.ctxInfo = tl.context;
    this.total = INTRO_TIMING.END;
    this.t = 0; this.raf = 0; this.lastNow = performance.now();
    this.audioOn = false; this.audioWant = false; this._score = false; this._hintOn = false;
    this._newsAsked = false; this._newsStopped = false;
    this._holdClock = false; this._shot = ''; this._c = {};
    this._reduced = reducedMotion();
    const d = this.dom;
    d.overlay.hidden = false;
    d.overlay.setAttribute('aria-hidden', 'false');
    d.overlay.style.opacity = '1';
    d.overlay.classList.add('is-playing');
    d.overlay.dataset.variant = this.variant;
    d.overlay.dataset.shot = '';
    d.title.hidden = true;
    d.title.style.opacity = '0';
    d.audioHint.hidden = true;
    d.bug.style.opacity = '0';
    d.cap.style.opacity = '0';
    d.news.style.opacity = '0';
    d.stamp.style.opacity = '0';
    d.unit.style.opacity = '0';
    d.skip.style.opacity = '0';
    d.skip.style.pointerEvents = 'none';
    d.skip.tabIndex = -1;
    this._c = { capKick: undefined, capMain: undefined, plain: undefined, newsHead: undefined, stamp: undefined };
    this._resize();
    this.playing = true;
    this._paint(0);
    // Score: the bundled "Last Stand" track owns the film when no run theme is already on air.
    try {
      const A = Game.audio;
      if (A && typeof A.startCollapseTheme === 'function' && !(A.collapseWanted || A.collapseActive())) {
        this._score = true;
        try { if (typeof A.coldOpenCrescendo === 'function') A.coldOpenCrescendo(() => Math.max(0.3, INTRO_TIMING.BLACK - this._scoreOffset())); } catch (err) { /* ignore */ }
        A.startCollapseTheme({ fade: 1.2, offset: () => this._scoreOffset() });
      }
    } catch (err) { this._score = false; }
    this.audioWant = true;
    this._audioStart();
    this._syncAudioHint();
    this.raf = requestAnimationFrame(() => this._frame());
    return true;
  },

  skip() { this._finish(true); },

  // QA helper: jump to a film time. freeze (default true) holds the clock there until resumeClock() or skip().
  seek(sec, freeze = true) {
    if (!this.available()) return 0;
    this.t = clamp(Number(sec) || 0, 0, INTRO_TIMING.END - 0.01);
    this.lastNow = performance.now();
    this._holdClock = freeze !== false;
    if (this.playing) this._paint(this.t);
    return this.t;
  },
  resumeClock() { this._holdClock = false; this.lastNow = performance.now(); },

  _finish(skipped) {
    if (!this.playing) return;
    this.playing = false;
    if (this.raf) { try { cancelAnimationFrame(this.raf); } catch (err) { /* ignore */ } this.raf = 0; }
    let A = null;
    try { A = Game.audio; } catch (err) { A = null; }
    try { if (A && typeof A.endColdOpenCrescendo === 'function') A.endColdOpenCrescendo(); } catch (err) { /* ignore */ }
    try { if (A && typeof A.stopIntroNewsBed === 'function') A.stopIntroNewsBed(0.45); } catch (err) { /* ignore */ }
    let holdScore = false;
    if (this._score) {
      this._score = false;
      if (!skipped && this._holdScore) {
        // Finished film: keep the Last Stand score on air for the lobby (the caller receives holdScore).
        holdScore = true;
      } else {
        // Skipped film: fade the score out; the caller starts the lobby music or the in-run bed in onDone.
        try { if (A && typeof A.stopCollapseTheme === 'function') A.stopCollapseTheme(1.3); } catch (err) { /* ignore */ }
      }
    }
    this._holdScore = false;
    this.holdStart = 0;
    this.audioOn = false; this.audioWant = false; this._hintOn = false; this._holdClock = false;
    const d = this.dom;
    if (d) {
      d.overlay.classList.remove('is-playing');
      d.overlay.hidden = true;
      d.overlay.setAttribute('aria-hidden', 'true');
      d.overlay.style.opacity = '1';
      d.overlay.dataset.shot = '';
      d.title.hidden = true;
      d.audioHint.hidden = true;
      d.skip.style.pointerEvents = 'none';
      d.skip.tabIndex = -1;
    }
    const cb = this.onDone; this.onDone = null;
    if (cb) { try { cb({ skipped: !!skipped, holdScore }); } catch (err) { /* ignore */ } }
  },

  /* ── frame loop ─────────────────────────────────────────────────── */
  _frame() {
    this.raf = 0;
    if (!this.playing) return;
    try { this._tick(performance.now()); } catch (err) { /* a single bad frame must never stop the film or its handoff */ }
    if (this.playing && !this.raf) this.raf = requestAnimationFrame(() => this._frame());
  },

  _tick(wall) {
    if (!this.playing) return;
    const dt = Math.max(0, wall - this.lastNow);
    this.lastNow = wall;
    if (!this._holdClock) {
      this.t = Math.min(this.total, this.t + dt / 1000);
      // Cut to the kill shot: let the quiet news bed fade out under the black street.
      if (!this._newsStopped && this.t >= INTRO_TIMING.KILL - 0.05) {
        this._newsStopped = true;
        try { if (Game.audio && typeof Game.audio.stopIntroNewsBed === 'function') Game.audio.stopIntroNewsBed(1.0); } catch (err) { /* ignore */ }
      }
      if (this.t >= this.total) { this._paint(this.total); this._finish(false); return; }
    }
    this._paint(this.t);
  },

  /* ── painting: canvas + HTML text layers ────────────────────────── */
  _paint(t) {
    const d = this.dom, ctx = this.ctx;
    if (!d || !ctx) return;
    const W = this.W, H = this.H;
    if (W < 2 || H < 2) return;
    const C = this.ctxInfo || { region: 'NORTH AMERICA', hub: 'NEW YORK' };
    const shot = shotAt(t);
    const key = shot.key;
    if (this._shot !== key) { this._shot = key; d.overlay.dataset.shot = key; }

    // Canvas picture: AI still with a slow camera move (ctx is scaled so 1 unit = 1 CSS pixel).
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#05080a';
    ctx.fillRect(0, 0, W, H);
    if (key !== 'black') {
      const local = Math.max(0, t - shot.t0);
      const p = clamp(local / Math.max(0.001, shot.t1 - shot.t0), 0, 1);
      const kb = kbAt(shot.kb, p, this._reduced);
      try {
        drawCover(ctx, IMG[key], W, H, kb.z, kb.x, kb.y);
        if (key === 'title') { ctx.fillStyle = 'rgba(3, 5, 7, 0.22)'; ctx.fillRect(0, 0, W, H); }
        if (key === 'kill' && t > INTRO_TIMING.BLACK - 0.55) {
          ctx.fillStyle = 'rgba(5, 8, 10, ' + clamp((t - (INTRO_TIMING.BLACK - 0.55)) / 0.55, 0, 1).toFixed(3) + ')';
          ctx.fillRect(0, 0, W, H);
        }
        if (t < 0.55) {
          ctx.fillStyle = 'rgba(5, 8, 10, ' + (1 - clamp(t / 0.55, 0, 1)).toFixed(3) + ')';
          ctx.fillRect(0, 0, W, H);
        }
      } catch (err) { /* keep the dark frame */ }
    }

    // Master fade out at the end of the film: fade the picture to black and keep the overlay opaque,
    // so the game HUD behind it never shows through the end card.
    const fadeOut = t >= INTRO_TIMING.FADE ? clamp(1 - (t - INTRO_TIMING.FADE) / Math.max(0.001, INTRO_TIMING.END - INTRO_TIMING.FADE), 0, 1) : 1;
    if (fadeOut < 1) { ctx.fillStyle = 'rgba(5,8,10,' + (1 - fadeOut).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
    if (d.overlay.style.opacity !== '1') d.overlay.style.opacity = '1';

    // Top-left network bug: GNN-7 only, from the first dawn shot to the cut to the kill shot.
    d.bug.style.opacity = winFade(t, 0.42, INTRO_TIMING.KILL - 0.14, 0.45, 0.18).toFixed(3);

    // Unit mark after the shot: GNN-7 // FIELD UNIT 3 (the only text in the kill shot, 27.9 → 29.95).
    const unitOp = winFade(t, 27.9, 29.95, 0.3, 0.3);
    d.unit.style.opacity = unitOp.toFixed(3);
    d.unit.style.transform = 'translate3d(0,' + ((1 - clamp((t - 27.9) / 0.3, 0, 1)) * 5).toFixed(1) + 'px,0)';

    // Bottom-left captions (morning act).
    let capOp = 0, kick = '', main = '';
    if (t >= 0.6 && t < 3.62) {
      kick = '06:12 UTC // ' + C.region;
      main = 'A NORMAL MORNING';
      capOp = winFade(t, 0.6, 3.58, 0.4, 0.22);
    } else if (t >= 3.88 && t < 6.95) {
      main = 'COMMUTERS // ' + C.hub + ' CENTRAL';
      capOp = winFade(t, 3.88, 6.85, 0.25, 0.22);
    } else if (t >= 7.08 && t < 10.1) {
      main = C.hub + ' GENERAL // TRIAGE';
      capOp = winFade(t, 7.08, 9.98, 0.25, 0.22);
    }
    if (capOp > 0.001) {
      const plain = !kick;
      if (this._c.plain !== plain) { this._c.plain = plain; d.cap.classList.toggle('is-plain', plain); }
      if (this._c.capKick !== kick) { this._c.capKick = kick; d.capKick.textContent = kick; d.capKick.hidden = !kick; }
      if (this._c.capMain !== main) { this._c.capMain = main; d.capMain.textContent = main; }
    }
    d.cap.style.opacity = capOp.toFixed(3);

    // News desk stack (10.25 → 13.32): three headlines flip in turn.
    let newsOp = 0, head = '', headOp = 0;
    if (t >= 10.25 && t < 13.34) {
      newsOp = winFade(t, 10.25, 13.32, 0.25, 0.2);
      const lines = [
        [10.4, 11.4, C.hub + ' HOSPITAL REPORTS UNEXPLAINED CLUSTER'],
        [11.4, 12.4, 'OFFICIALS URGE CALM IN ' + C.region],
        [12.4, 13.32, 'HEALTH AGENCY CALLS EMERGENCY MEETING']
      ];
      for (let i = 0; i < lines.length; i++) {
        const a = lines[i][0], b = lines[i][1];
        if (t >= a && t < b) {
          head = lines[i][2];
          headOp = Math.min(clamp((t - a) / 0.14, 0, 1), clamp((b - t) / 0.14, 0, 1));
          break;
        }
      }
    }
    if (head && this._c.newsHead !== head) { this._c.newsHead = head; d.newsHead.textContent = head; }
    d.news.style.opacity = newsOp.toFixed(3);
    d.newsHead.style.opacity = headOp.toFixed(3);

    // Hard escalation stamps over the collapse act.
    let stOp = 0, stTxt = '', stIn = 1;
    for (let i = 0; i < STAMPS.length; i++) {
      const s = STAMPS[i];
      if (t >= s[0] && t < s[1]) {
        stOp = winFade(t, s[0], s[1], 0.12, 0.16);
        stTxt = s[2];
        stIn = clamp((t - s[0]) / 0.2, 0, 1);
        break;
      }
    }
    if (stOp > 0.001 && this._c.stamp !== stTxt) { this._c.stamp = stTxt; d.stamp.textContent = stTxt; }
    d.stamp.style.opacity = stOp.toFixed(3);
    d.stamp.style.transform = 'translate3d(0,' + ((1 - stIn) * 14).toFixed(1) + 'px,0)';

    // Skip button: appears after the first beat, leaves at the fade.
    const skipOp = Math.min(clamp((t - 0.3) / 0.3, 0, 1), clamp((INTRO_TIMING.TITLE - 0.2 - t) / 0.35, 0, 1));
    d.skip.style.opacity = skipOp.toFixed(3);
    const canSkip = skipOp > 0.4;
    d.skip.style.pointerEvents = canSkip ? 'auto' : 'none';
    const tabIdx = canSkip ? 0 : -1;
    if (d.skip.tabIndex !== tabIdx) d.skip.tabIndex = tabIdx;

    // End card: hazard-tape GLOBAL C2 lockup over the amber night street (TITLE → END).
    if (t >= INTRO_TIMING.TITLE) {
      if (d.title.hidden) {
        d.title.hidden = false;
        d.title.dataset.variant = this.variant;
      }
      const tt = t - INTRO_TIMING.TITLE;
      const rm = this._reduced;
      const eo = (x) => (rm ? 1 : easeOut3(x));
      const px = (x) => (rm ? 0 : x);
      d.title.style.opacity = (clamp(tt / 0.16, 0, 1) * fadeOut).toFixed(3);
      // feed bars
      d.endTop.style.opacity = clamp(tt / 0.3, 0, 1).toFixed(3);
      d.endTop.style.transform = 'translate3d(0,' + (-(1 - eo(tt / 0.36)) * px(6)).toFixed(1) + 'px,0)';
      const botIn = clamp((tt - 0.92) / 0.32, 0, 1);
      d.endBot.style.opacity = botIn.toFixed(3);
      d.endBot.style.transform = 'translate3d(0,' + ((1 - eo((tt - 0.92) / 0.4)) * px(6)).toFixed(1) + 'px,0)';
      // hazard tapes grow from the centre
      d.endTapeTop.style.transform = 'scaleX(' + eo((tt - 0.1) / 0.42).toFixed(3) + ')';
      d.endTapeBot.style.transform = 'scaleX(' + eo((tt - 0.74) / 0.42).toFixed(3) + ')';
      // wordmark
      const wIn = eo((tt - 0.18) / 0.44);
      d.endWord.style.opacity = clamp((tt - 0.18) / 0.22, 0, 1).toFixed(3);
      d.endWord.style.transform = 'translate3d(0,' + ((1 - wIn) * px(10)).toFixed(1) + 'px,0) scale(' + (1.06 - 0.06 * wIn).toFixed(4) + ')';
      // route line draws from the left, then the dot lands
      d.endRule.style.transform = 'scaleX(' + eo((tt - 0.46) / 0.36).toFixed(3) + ')';
      const dotIn = clamp((tt - 0.66) / 0.2, 0, 1);
      d.endDot.style.opacity = dotIn.toFixed(3);
      d.endDot.style.transform = 'scale(' + (rm ? 1 : (0.3 + 0.7 * easeOut3(dotIn))).toFixed(3) + ')';
      // subtitle
      d.endSub.style.opacity = clamp((tt - 0.62) / 0.26, 0, 1).toFixed(3);
      d.endSub.style.transform = 'translate3d(0,' + ((1 - eo((tt - 0.62) / 0.34)) * px(6)).toFixed(1) + 'px,0)';
    } else if (!d.title.hidden) {
      d.title.hidden = true;
    }

    this._syncAudioHint();
  }
};
