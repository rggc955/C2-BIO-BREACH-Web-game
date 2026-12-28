// GLOBAL C2 // simulation engine, autonomous agents, AI opposition and synthesized audio

import {
  CITY_DEFS, LAB_HUBS, WHO_BASES, TIER0,
  PATHOGEN_UPGRADES, C2_UPGRADES, C2_TECH, GOVERNOR_DEFS, ROUTES_AIR, ROUTES_SEA,
  SQUAD_DEFS, SQUAD_RANKS, SQUAD_RANK_XP, ARMORY_GEAR
} from './data.js?v=bc36';
import * as Nation from './nation.js?v=bc36';
import * as News from './news.js?v=bc36';
import * as AI from './ai.js?v=bc36';

export const START_HOURS = 6;
// Slow-burn master clock: 0.40 in-game hours per real second = 60 s per in-game day at 1X (2.5 s per hour),
// 30 s per day at 2X and 20 s per day at 3X.
export const HOURS_PER_SEC = 0.40;
export const WIN_SHARE = 0.80;
export const COLLAPSE_WIN_SHARE = 0.60;
export const TRACKED_COUNTRIES = [...new Set(CITY_DEFS.map(d => d[2]))];
export const COLLAPSE_WIN_COUNT = Math.ceil(TRACKED_COUNTRIES.length * COLLAPSE_WIN_SHARE);
export const WORLD_POP = CITY_DEFS.reduce((sum, c) => sum + c[6], 0);
export const COSTS = { spore: 8, breach: 10, fob: 45, lock: 15, open: 0, strike: 65, recon: 8, surge: 35, stimulus: 25, orbital: 110 };

export const HOSPITAL_REPORT_PREV = 0.02;
export const LOCKDOWN_INFECTION = 0.35;
export const LOCKDOWN_PANIC = 40;
export const ERADICATION_CASES = 0.0004;
export const FOB_UPKEEP = 4;
/* ── containment balance + executive powers (C2 overhaul) ───────── */
export const PCR_REPORT_PREV = HOSPITAL_REPORT_PREV * 0.5;
export const SURGE_HOURS = 120;
export const SURGE_GROWTH_MULT = 0.30;
export const SURGE_HEAL_RATE = 0.50;
export const SURGE_HEAL_FLAT = 0.0012;
export const FOB_GROWTH_BASE = 0.45;
export const FOB_HEAL_RATE = 0.32;
export const FOB_HEAL_FLAT = 0.0020;
export const WHO_HEAL_RATE = 0.24;
export const WHO_HEAL_FLAT = 0.0012;
export const JET_KILL_RATE = 0.45;
export const BOMBER_KILL_RATE = 0.85;
export const ORBITAL_KILL_RATE = 0.92;
export const STERILE_HOURS = 72;
export const STERILE_GROWTH_MULT = 0.15;
export const BOUNTY_FUNDS = 40;
export const AID_AMOUNT = 20;
export const AID_INTERVAL_H = 40;
export const AID_TTL_H = 36;
export const VACCINE_COOLDOWN_H = 24;
export const ORBITAL_COOLDOWN_H = 24;
export const STIMULUS_COOLDOWN_H = 12;
export const FIN_LOCK_PENALTY = 6;
export const FINANCIAL_HUBS = ['new-york', 'london', 'tokyo', 'shanghai'];
export const STRIKE_REDUCTION = 0.75;
export const STRIKE_STABILITY_HIT = 35;
export const OUTRAGE_HOURS = 120;
export const OUTRAGE_CURE_MULT = 0.5;
export const RECON_RADIUS_KM = 3000;
export const RECON_COOLDOWN_H = 6;
export const AI_FOB_HUBS = ['dubai', 'singapore', 'london', 'atlanta'];
export const AI_FOB_CAP = 5;
const AI_CURE_RESERVE = 25;
const AI_UPGRADE_CAPS = { mrna: 2, fobScreen: 3, airlift: 2 };

/* ── command HQ, air wing, civil morale, economy, mutations ─────── */

export const HQ_DEFAULT = 'new-york';
export const HQ_RELOCATE_COST = 150;
export const HQ_INFECTION_ALERT = 0.75;
export const HQ_FALL_MULT = 0.5;
export const HQ_AIR_COOLDOWN_MULT = 0.75;
export const HQ_RECON_COOLDOWN_MULT = 0.75;
export const HQ_CP_PER_DAY = 3;
export const HQ_REVOLT_GRACE_H = 24;

/* ── WOTZ ground forces: command ark flight, squad, armory (JCA posture lives in ai.js) ── */
export const ARK_FLIGHT_COST = 60;
export const ARK_FLIGHT_SPEED = 1400;            // km per simulated hour
export const ARK_FLIGHT_MIN_H = 2, ARK_FLIGHT_MAX_H = 16;
export const HQ_RING_KM = 4800;                  // command-ark radar ring radius
export const HQ_RING_REPORT_MULT = 0.6;          // early-warning report threshold inside the ring
export const HQ_RING_AIR_MULT = 0.8;             // extra air cooldown cut for sorties inside the ring
export const BORDER_POSTURE_COST = 0;
export const GRANT_COST = 30, GRANT_COOLDOWN_H = 24;
export const SWEEP_H = 4;                        // time on target for a ground sweep
export const SWEEP_SPEED = 1100;                 // heli km per simulated hour (one way)
export const SWEEP_TRAVEL_MIN_H = 1.5, SWEEP_TRAVEL_MAX_H = 7;
export const SWEEP_CURE_MIN = 5, SWEEP_CURE_MAX = 8;
export const WOUND_RECOVER_H = 36;
export const RECRUIT_COST = 35;
export const SAMPLE_CURE_BASE = 3.2;
export const BIO_LAB_COST = 40, BIO_LAB_MAX = 3, BIO_LAB_SAMPLES = 2;

export const AIR_TYPES = {
  helicopter: { key: 'helicopter', name: 'HELICOPTERS', short: 'HELI', max: 3, cooldownH: 18, label: 'GROUND SWEEP / AIRLIFT', desc: 'INFECTED CITY: GROUND SWEEP + LIVE SAMPLES + VIP EXTRACT // CLEAN CITY: MORALE +15 + MEDICS 24H' },
  jet: { key: 'jet', name: 'STRIKE JETS', short: 'JET', max: 2, cooldownH: 24, label: 'PRECISION STRAFE', desc: '-45% INFECTED IMMEDIATELY // MINIMAL COLLATERAL' },
  bomber: { key: 'bomber', name: 'HEAVY BOMBER', short: 'BOMBER', max: 1, cooldownH: 48, label: 'THERMOBARIC STRIKE', desc: '-85% INFECTED // STERILIZES ZONE // SEVERE COLLATERAL' }
};
export const AIR_ORDER = ['helicopter', 'jet', 'bomber'];

export const MORALE_REVOLT = 25;
export const MORALE_RESTORE = 40;
export const MARTIAL_MORALE_DRAIN = 4;
export const MARTIAL_SPREAD_MULT = 0.35;
export const GDP_COEF = 0.064;
export const LOCKED_GDP_MULT = 0.30;
export const REFUGEE_THRESHOLD = 0.50;
export const BASTION_CITY_SHARE = 0.60;
export const BASTION_COUNT = 3;

export const MUTATIONS = [
  { key: 'sprint', name: 'SPRINTING HORDE', desc: 'LOCAL SPREAD +12% PER TIER', max: 2 },
  { key: 'hide', name: 'CALCIFIED HIDE', desc: 'STRIKE JETS -22% EFFECT PER TIER', max: 2 },
  { key: 'burst', name: 'SPORE BURST', desc: 'CHANCE TO JUMP CLOSED BORDERS', max: 2 },
  { key: 'frenzy', name: 'FRENZY', desc: 'MORALE DRAIN +28% PER TIER', max: 2 }
];
export const MUTATION_INTERVAL_DAYS = 5;

/* ── formatting helpers ─────────────────────────────────────────── */

export function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
export function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
export function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export function pad2(n) { return n < 10 ? '0' + n : '' + n; }

export function formatCount(persons) {
  const n = Math.max(0, persons);
  if (n <= 0) return '0';
  if (n < 1000) return String(Math.round(n));
  if (n < 1e6) return (n / 1e3).toFixed(n < 1e4 ? 2 : 1) + 'K';
  if (n < 1e9) {
    const m = n / 1e6;
    if (m < 10) return m.toFixed(2) + 'M';
    if (m < 100) return m.toFixed(1) + 'M';
    return Math.round(m) + 'M';
  }
  const b = n / 1e9;
  return (b < 10 ? b.toFixed(2) : b.toFixed(1)) + 'B';
}

export function formatFunds(v) {
  if (v >= 1000) return '$' + (v / 1000).toFixed(2) + 'B';
  return '$' + Math.floor(v) + 'M';
}

export function formatExact(persons) {
  return Math.round(Math.max(0, persons)).toLocaleString('en-US');
}

export function pctText(prev) {
  if (prev <= 0) return '0.0%';
  const p = prev * 100;
  if (p < 1) return p.toFixed(2) + '%';
  if (p < 10) return p.toFixed(1) + '%';
  return Math.round(p) + '%';
}

export function clockParts(simHours) {
  const day = Math.floor(simHours / 24) + 1;
  const hour = Math.floor(simHours % 24);
  const minute = Math.floor((simHours % 1) * 60);
  return { day, hour, minute };
}

export function formatClock(simHours) {
  const { day, hour, minute } = clockParts(simHours);
  return `D${pad2(day)} ${pad2(hour)}:${pad2(minute)}`;
}

export function formatDuration(hours) {
  const h = Math.max(0, Math.ceil(hours));
  const d = Math.floor(h / 24);
  const r = h % 24;
  return d > 0 ? `${d}D ${pad2(r)}H` : `${r}H`;
}

export function formatLat(lat) {
  return `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`;
}
export function formatLon(lon) {
  const l = ((lon + 540) % 360) - 180;
  return `${Math.abs(l).toFixed(2)}°${l >= 0 ? 'E' : 'W'}`;
}

export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function haversineKm(a, b) {
  const R = 6371;
  const toRad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toRad;
  const dLon = (b.lon - a.lon) * toRad;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLon / 2);
  const h = s1 * s1 + Math.cos(a.lat * toRad) * Math.cos(b.lat * toRad) * s2 * s2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/* ── synthesized audio (zero external files) ─────────────────────── */

/* ── POST-COLLAPSE AUDIO DETECTOR ────────────────────────────────────
   Pure read of the sim state. Returns collapse flags + reasons so the decoupled
   sim clock (app.js simTick) can confirm after a sustained window.
   Global  : majority of cities overrun/collapsed, 50% of countries collapsed, or
             global active infection / deaths past the critical threshold.
   Home    : C2 home seat collapsed or in martial-law failure, power or water grid
             below 25%, and at least one active overrun hotspot at home.
   Endgame : NO HOPE breach on the home front, or a pathogen win / aftermath. */
export const COLLAPSE_THRESHOLDS = {
  cityOverrun: 0.60,
  globalCityShare: 0.50,
  globalCountryShare: 0.50,
  globalActiveShare: 0.35,
  globalDeadShare: 0.12,
  homeGridFloor: 25,
  homeHotspotShare: 0.50
};

export function evaluateCollapseState(sim) {
  const S = sim && sim.state ? sim.state : sim;
  const out = { collapse: false, reason: '', reasons: { global: false, home: false, nohope: false, endgame: false }, metrics: {} };
  if (!S || !Array.isArray(S.cities) || !S.cities.length) return out;
  const T = COLLAPSE_THRESHOLDS;
  const cities = S.cities;
  const totalPop = Math.max(0.001, Number(S.totalPop) || 1);
  const isC2 = S.role === 'c2';
  const N = S.nation || null;
  const homeKey = N ? N.key : null;
  let collapsedCities = 0, overrunCities = 0, homeOverrun = 0, homeCollapsed = 0;
  for (const c of cities) {
    const share = c.pop > 0 ? (Number(c.infected) || 0) / c.pop : 0;
    const overrun = !!c.collapsed || share >= T.cityOverrun;
    if (c.collapsed) collapsedCities++;
    if (overrun) overrunCities++;
    if (homeKey && c.country === homeKey) {
      if (share >= T.homeHotspotShare) homeOverrun++;
      if (c.collapsed) homeCollapsed++;
    }
  }
  const cityCount = cities.length;
  const countryCount = Math.max(1, Number(S.countryCount) || (Array.isArray(S.countries) ? S.countries.length : 1));
  const collapsedCountries = S.collapsedCountries && typeof S.collapsedCountries.size === 'number' ? S.collapsedCountries.size : 0;
  const activeShare = Math.max(0, Number(S.totalInfected) || 0) / totalPop;
  const deadShare = Math.max(0, Number(S.casualties) || 0) / totalPop;
  const cityShare = overrunCities / cityCount;
  const ccShare = collapsedCountries / countryCount;

  const globalCollapse = cityShare >= T.globalCityShare || ccShare >= T.globalCountryShare || activeShare >= T.globalActiveShare || deadShare >= T.globalDeadShare;

  let homeMetrics = { homeOverrun, homeCollapsed, gridLow: false, homeBroken: false };
  let homeFall = false;
  let nohopeBreach = false;
  if (homeKey) {
    const grids = S.grids || {};
    const pwr = grids.power ? Number(grids.power.stability) : 100;
    const wtr = grids.water ? Number(grids.water.pressure) : 100;
    const gridLow = (isFinite(pwr) && pwr < T.homeGridFloor) || (isFinite(wtr) && wtr < T.homeGridFloor);
    const homeCities = cities.filter(c => c.country === homeKey);
    const seat = (S.byId && typeof S.byId.get === 'function' ? S.byId.get(N.seatCityId) : null) || homeCities.find(c => c.id === N.seatCityId) || null;
    const seatShare = seat && seat.pop > 0 ? (Number(seat.infected) || 0) / seat.pop : 0;
    const seatDown = !!seat && (!!seat.collapsed || !!seat.revolt || seatShare >= 0.85);
    let homeLost = false;
    try { homeLost = !!(Nation && typeof Nation.homeLost === 'function' && Nation.homeLost(S)); } catch (err) { homeLost = false; }
    const martialFail = homeCities.some(c => c.martialLaw && (c.revolt || (typeof c.morale === 'number' && c.morale < 25)));
    const homeBroken = homeLost || homeCollapsed > 0 || seatDown || martialFail;
    homeFall = isC2 && homeBroken && gridLow && homeOverrun > 0;
    nohopeBreach = S.difficulty === 'nohope' && (homeFall || homeCollapsed > 0 || homeOverrun > 0 || martialFail);
    homeMetrics = { homeOverrun, homeCollapsed, gridLow, homeBroken };
  }

  const pathogenWin = !!S.ended && S.winner === 'pathogen';
  const endgame = pathogenWin || nohopeBreach;
  out.reasons = { global: globalCollapse, home: homeFall, nohope: nohopeBreach, endgame };
  out.metrics = { cityShare, collapsedCities, overrunCities, ccShare, activeShare, deadShare, ...homeMetrics };
  out.collapse = globalCollapse || homeFall || endgame;
  out.reason = pathogenWin ? 'aftermath' : nohopeBreach ? 'nohope' : globalCollapse ? 'global' : homeFall ? 'home' : '';
  return out;
}

export class TacticalAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.limiter = null;
    this.musicTap = null; // analysis-only branch from master: title pictures change on the music's accents
    this._musicTapBuf = null;
    this.bcBus = null;
    this.enabled = true;
    this.volume = 0.7;
    this.unlocked = false;
    this.last = {};
    this.lastUi = 0;
    this.ambient = null;
    this.noiseBuf = null;
    this.bc = { active: false, stage: 0, timer: null, nextT: 0, file: null, baseGain: 0.8 };
    // Studio anchor voiceover (daily broadcast): one-shot clip on an analyser-tapped bus.
    this.anchorVoice = null;
    this._anchorWanted = null;
    // External sound files (sounds/manifest.json). A decoded file named like a cue
    // (alarm, sonar, ambient, ...) replaces that synthesized cue. Master mute/volume still apply.
    this.sounds = {};
    this._manifestLoaded = false;
    this._manifestLoading = null;
    this._fileAmbient = null;
    this._ambientOn = false;
    // Music beds: title_music (lobby loop) and the ambient file (in-run bed). Both yield to the collapse score.
    this._titleMusic = null;
    this._titleWanted = false;
    this._titleStarting = false;
    // Menu news bed: the uploaded news report loops quietly under the main menu (lobby), independent of the
    // lobby track and the collapse score. Own high-passed bus -> master; never feeds the music tap.
    this._menuNews = null;
    this._menuNewsWanted = false;
    this._menuNewsStarting = false;
    this._menuNewsHp = null;
    // Post-collapse score: dedicated music bus under master -> limiter. One voice only.
    this.collapseBus = null;
    this.collapseSrc = null;
    this.collapseWanted = false;
    this.collapsePending = false;
    this.collapseBase = 1.3; // source RMS is 0.085: 1.3 * manifest gain 0.85 lands just under the phase-2 news bed
    this.collapseDuck = 1;
    this._collapsePaused = false;
    this._collapsePendingFade = 2.5;
    this._collapseStartOffset = null; // seconds or function for the next collapse voice start (cold-open sync), read once
    this._collapseRestoreTimer = null;
    // Cold-open crescendo: optional function returning the seconds left for the Last Stand score to climb from
    // a low level to full level. Set by the intro; null outside the cold open.
    this._coldFadeFn = null;
    this._coldUntil = 0;
    this.onCollapseChange = null;
    // Cold-open news underscore: a quiet low-passed phase-2 voice on its own bus, independent of the news tier system.
    this.introNews = null;
    this.introNewsWanted = false;
    this.introNewsPending = false;
    this._introNewsDeadline = 0;
    this._introNewsOpts = null;
    // Ticker bulletin clip (compact cue): one-shot uploaded phase clip on the master bus.
    this.compactClip = null;
    this._compactClipTimer = null;
    // Reactive zoom foley (close-in country view). Three independent, stackable layers driven only by
    // evaluateZoomAudioMix() on the decoupled sim clock: groans, panic screams, gunfire. Short one-shots
    // with cooldown jitter scheduled on the audio clock; no loops, no rAF scheduling.
    this.zoomBus = null;
    this.zoomMix = null;
    this._zoomTimer = null;
    this._zoomNext = { groans: 0, screams: 0, shots: 0 };
    this._zoomDuck = 1;
    this.zoomStats = { groans: 0, screams: 0, shots: 0, ticks: 0 };
    const cueThrottle = { click: 22, sonar: 650, alarm: 1200, anomaly: 420, recon: 350, mutation: 700, smuggle: 800, market: 600, evac: 400, jet: 350, revolt: 500, newsBlip: 420, eas: 900 };
    const cues = ['click', 'select', 'sonar', 'alarm', 'confirm', 'lock', 'spore', 'breach', 'strike', 'radio', 'start', 'end', 'anomaly', 'recon', 'mutation', 'smuggle', 'outrage', 'market', 'evac', 'jet', 'bomber', 'revolt', 'newsBlip', 'eas', 'stageCue', 'newsChime', 'eas_bulletin', 'siren_bulletin'];
    for (const name of cues) {
      const synth = this[name];
      if (typeof synth !== 'function') continue;
      this[name] = (...args) => {
        if (this._cueFile(name, args[0], cueThrottle[name] || 0)) return;
        return synth.apply(this, args);
      };
    }
  }

  masterGain() { return Math.max(0.0001, 0.75 * clamp(this.volume, 0, 1)); }

  // Music level in the kick / bass / low-string band (0..1) at this instant, read from the master tap.
  // Returns 0 when audio is off, muted, blocked or silent, so callers can fall back to a timer.
  musicLevel() {
    const an = this.musicTap, buf = this._musicTapBuf;
    if (!an || !buf || !this.enabled || !this.ctx) return 0;
    try { an.getByteFrequencyData(buf); } catch (err) { return 0; }
    let a = 0, b = 0, c = 0;
    for (let i = 2; i < 8; i++) a += buf[i];       // ~90-370 Hz: kick and bass
    for (let i = 8; i < 16; i++) b += buf[i];      // ~370-750 Hz: low strings and body
    for (let i = 16; i < 28; i++) c += buf[i];     // ~750-1300 Hz: mid accents
    return (((a / 6) + (b / 8) + (c / 12)) / 3) / 255;
  }

  // One AudioContext for the whole app. Output chain: buses -> master (mute/volume) -> limiter -> speakers.
  _ensureCtx() {
    if (!this.ctx) {
      const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
      if (!AC) return null;
      try {
        this.ctx = new AC({ latencyHint: 'interactive' });
        this.master = this.ctx.createGain();
        this.master.gain.value = this.enabled ? this.masterGain() : 0.0001;
        const lim = this.ctx.createDynamicsCompressor();
        lim.threshold.value = -8;
        lim.knee.value = 6;
        lim.ratio.value = 16;
        lim.attack.value = 0.003;
        lim.release.value = 0.14;
        this.limiter = lim;
        this.master.connect(lim);
        lim.connect(this.ctx.destination);
        // Analysis-only tap (not wired to the speakers): only the lobby track and the Last Stand score feed
        // it, so the title backdrop changes pictures on musical accents, never on UI cue sounds.
        try {
          this.musicTap = this.ctx.createAnalyser();
          this.musicTap.fftSize = 1024;
          this.musicTap.smoothingTimeConstant = 0.25;
          this._musicTapBuf = new Uint8Array(this.musicTap.frequencyBinCount);
        } catch (err) { this.musicTap = null; this._musicTapBuf = null; }
        this.bcBus = this.ctx.createGain();
        this.bcBus.gain.value = 0.0001;
        this.bcBus.connect(this.master);
        this.collapseBus = this.ctx.createGain();
        this.collapseBus.gain.value = 0.0001;
        this.collapseBus.connect(this.master);
        if (this.musicTap) { try { this.collapseBus.connect(this.musicTap); } catch (err) { /* ignore */ } }
        this.zoomBus = this.ctx.createGain();
        this.zoomBus.gain.value = 0.0001;
        this.zoomBus.connect(this.master);
        try {
          // iOS Safari can interrupt the context; when it returns, finish a collapse score or music bed that is still due.
          this.ctx.onstatechange = () => {
            if (!this.ctx || this.ctx.state !== 'running' || !this.enabled) return;
            if (this.collapseWanted && !this.collapseSrc && this.sounds.collapse_theme) {
              this.startCollapseTheme({ fade: 1.2 });
              return;
            }
            if (this._titleWanted && !this._titleMusic && !this.collapseActive() && !this.collapseWanted) {
              this.loadExternal();
              this._startTitleVoice(1.5);
            }
            if (this._menuNewsWanted && !this._menuNews) {
              this.loadExternal();
              this._startMenuNewsVoice(1.5);
            }
          };
        } catch (err) { /* ignore */ }
      } catch (err) {
        this.ctx = null;
        return null;
      }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    // Lobby track: if its buffer is already decoded, start it. Loading is driven by unlock() / _externalReady().
    if (this._titleWanted && this.enabled && !this._titleMusic && !this._titleStarting && !this.collapseWanted && !this.collapseActive() && this.sounds.title_music) {
      this._startTitleVoice(1.5);
    }
    // Menu news bed is independent of the music scores: start it whenever it is wanted and decoded.
    if (this._menuNewsWanted && this.enabled && !this._menuNews && !this._menuNewsStarting && this.sounds.menu_news) {
      this._startMenuNewsVoice(1.5);
    }
    return this.ctx;
  }

  ensure() {
    if (!this.enabled) return null;
    return this._ensureCtx();
  }

  // iPhone Safari: create and resume the context inside the first user gesture and push one silent buffer.
  unlock() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    try { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch (err) { /* ignore */ }
    try {
      const src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, 1, 22050);
      src.connect(ctx.destination);
      src.start(0);
    } catch (err) { /* ignore */ }
    this.unlocked = true;
    this.loadExternal();
    // Cold-open news underscore requested while the context was suspended.
    if (this.introNewsWanted && this.enabled && !this.introNews && this.sounds.broadcast2) this._startIntroNewsVoice();
    // If a broadcast bed was requested while the context was suspended, make sure its scheduler is alive.
    if (this.bc.active && this.ctx && this.ctx.state === 'running' && !this.bc.timer && !this.bc.file) this.playNewsTier(this.bc.tier || 0, this.bc.opts || {});
    // Same for a collapse score that was requested while the context was suspended or interrupted.
    if (this.collapseWanted && this.enabled && !this.collapseSrc) this.startCollapseTheme({ fade: 1.5 });
    // Lobby track requested before the first gesture starts here.
    if (this._titleWanted && !this.collapseWanted && !this.collapseActive()) this._startTitleVoice(1.5);
    // Menu news bed requested before the first gesture starts here too.
    if (this._menuNewsWanted) this._startMenuNewsVoice(1.5);
  }

  setEnabled(v) {
    this.enabled = !!v;
    if (v) this._ensureCtx();
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(v ? this.masterGain() : 0.0001, t, 0.02);
    }
    if (!v) {
      this.stopBroadcastAudio();
      this.stopIntroNewsBed(0.05);
      this.zoomSilence();
      const collapseWasOn = !!(this.collapseSrc || this.collapsePending || this.collapseWanted);
      this.stopCollapseTheme(0.15);
      this._collapsePaused = collapseWasOn;
      if (this._fileAmbient) {
        try { this._fileAmbient.stop(0.05); } catch (err) { /* ignore */ }
        this._fileAmbient = null;
      }
      if (this._titleMusic) {
        try { this._titleMusic.stop(0.05); } catch (err) { /* ignore */ }
        this._titleMusic = null;
      }
      if (this._menuNews) {
        try { this._menuNews.stop(0.05); } catch (err) { /* ignore */ }
        this._menuNews = null;
      }
    } else {
      if (this._titleWanted) {
        this.loadExternal();
        this._startTitleVoice(1.2);
      }
      if (this._menuNewsWanted) {
        this.loadExternal();
        this._startMenuNewsVoice(1.2);
      }
      if (this._ambientOn) {
        this.loadExternal();
        this._startFileAmbient();
      }
      if (this._collapsePaused) {
        this._collapsePaused = false;
        this.startCollapseTheme({ fade: 1.2 });
      } else if (this.collapseWanted && !this.collapseSrc) {
        this.startCollapseTheme({ fade: 1.2 });
      }
    }
  }

  setVolume(v) {
    this.volume = clamp(typeof v === 'number' && isFinite(v) ? v : 0.7, 0, 1);
    if (this.ctx && this.master) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(this.enabled ? this.masterGain() : 0.0001, t, 0.02);
    }
  }

  _noiseBuffer(ctx) {
    if (!this.noiseBuf) {
      const len = Math.floor(ctx.sampleRate * 1.2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    return this.noiseBuf;
  }

  throttle(key, ms) {
    const now = performance.now();
    if (now - (this.last[key] || 0) < ms) return true;
    this.last[key] = now;
    return false;
  }

  tone({ freq = 440, end = freq, type = 'sine', dur = 0.1, gain = 0.05, delay = 0, attack = 0.004, filter = null, bus = null }) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (end !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + Math.min(attack, dur * 0.5));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = osc;
    if (filter) {
      const flt = ctx.createBiquadFilter();
      flt.type = filter.type || 'lowpass';
      flt.frequency.setValueAtTime(Math.max(30, filter.freq || 800), t0);
      node.connect(flt);
      node = flt;
    }
    node.connect(g);
    g.connect(bus || this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.06);
    osc.onended = () => { try { g.disconnect(); node.disconnect(); } catch (err) { /* ignore */ } };
  }

  noise({ dur = 0.3, gain = 0.05, delay = 0, type = 'lowpass', f0 = 800, f1 = 120, bus = null }) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(ctx);
    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.frequency.setValueAtTime(Math.max(30, f0), t0);
    flt.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(bus || this.master);
    const off = Math.random() * Math.max(0.01, 1.0 - (dur + 0.1));
    src.start(t0, off, dur + 0.08);
    src.stop(t0 + dur + 0.1);
    src.onended = () => { try { g.disconnect(); flt.disconnect(); } catch (err) { /* ignore */ } };
  }

  /* ── 3-stage broadcast audio: pre-built bus, lookahead scheduler, limiter-protected ── */

  _bcTone(opts, when) {
    const ctx = this.ctx;
    if (!ctx || !this.enabled || !this.bcBus) return;
    const { freq = 440, end = null, type = 'sine', dur = 0.3, gain = 0.08, attack = 0.01, hold = false, filterFreq = null, bus = null } = opts;
    const t0 = when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (end != null && end !== freq) {
      if (hold) osc.frequency.linearRampToValueAtTime(Math.max(20, end), t0 + dur);
      else osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
    }
    const a = Math.max(0.004, Math.min(attack, dur * 0.4));
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + a);
    g.gain.setValueAtTime(Math.max(0.0002, gain), t0 + Math.max(a + 0.005, dur * 0.62));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = osc;
    if (filterFreq) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(filterFreq, t0);
      node.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(bus || this.bcBus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
    osc.onended = () => { try { g.disconnect(); node.disconnect(); } catch (err) { /* ignore */ } };
  }

  _bcHat(when, dur = 0.028, gain = 0.011) {
    const ctx = this.ctx;
    if (!ctx || !this.enabled || !this.bcBus) return;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(ctx);
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 5200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.bcBus);
    src.start(when, Math.random() * 0.4, dur + 0.04);
    src.stop(when + dur + 0.06);
    src.onended = () => { try { g.disconnect(); f.disconnect(); } catch (err) { /* ignore */ } };
  }

  _bcClearTimer() {
    if (this.bc.timer) { clearInterval(this.bc.timer); this.bc.timer = null; }
  }

  _stopBcFile(fadeOut = 0.08) {
    const h = this.bc.file;
    this.bc.file = null;
    if (h) { try { h.stop(fadeOut); } catch (err) { /* ignore */ } }
  }

  /* ── ANCHOR VOICEOVER (daily broadcast studio anchor) ─────────────
     One decoded voice clip per broadcast on its own analyser-tapped gain bus. The news bed,
     ambience and collapse score duck under the voice and come back when it finishes or is cut.
     anchorVoiceLevel() exposes the current speech envelope (0..1) for canvas lip-sync. */
  anchorVoiceActive() { return !!this.anchorVoice; }

  anchorVoiceLevel() {
    const h = this.anchorVoice;
    if (!h || !h.analyser || !h.data || !this.enabled) return 0;
    try {
      let sum = 0, peak = 0;
      const n = h.data.length;
      if (h.float && typeof h.analyser.getFloatTimeDomainData === 'function') {
        h.analyser.getFloatTimeDomainData(h.data);
        for (let i = 0; i < n; i++) {
          const v = h.data[i]; sum += v * v;
          const a = v < 0 ? -v : v; if (a > peak) peak = a;
        }
      } else {
        h.analyser.getByteTimeDomainData(h.data);
        for (let i = 0; i < n; i++) {
          const v = (h.data[i] - 128) / 128; sum += v * v;
          const a = v < 0 ? -v : v; if (a > peak) peak = a;
        }
      }
      const rms = Math.sqrt(sum / Math.max(1, n));
      return Math.max(0, Math.min(1, rms * 3.4 + peak * 0.34));
    } catch (err) { return 0; }
  }

  // Scale the bed under the anchor voice (factor 1 = normal news-bed level).
  _anchorBedGain(factor, when) {
    if (!this.ctx || !this.bcBus || !this.bc.active) return;
    const base = typeof this.bc.baseGain === 'number' && this.bc.baseGain > 0 ? this.bc.baseGain : 0.8;
    const target = Math.max(0.0001, base * (factor == null ? 1 : factor));
    try {
      const t = when == null ? this.ctx.currentTime : when;
      this.bcBus.gain.cancelScheduledValues(t);
      this.bcBus.gain.setTargetAtTime(target, t, 0.07);
    } catch (err) { /* ignore */ }
  }

  _restoreAnchorDucks() {
    if (this.bc && this.bc.active) {
      this._anchorBedGain(1);
      this._duckAmbience(0.3);
      if (!this._voiceBus && !this.compactClip) this._setCollapseDuck(0.35);
    } else {
      this._duckAmbience(1);
      if (!this._voiceBus && !this.compactClip) this._setCollapseDuck(1);
    }
  }

  playAnchorVoice(name, opts = {}) {
    const wanted = name || 'anchor_fallback';
    this._anchorWanted = { name: wanted, opts };
    if (!this.enabled) { this._anchorWanted = null; return false; }
    const ctx = this._ensureCtx();
    if (!ctx) return false;
    try { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch (err) { /* ignore */ }
    this.loadExternal();
    const snd = this.sounds[wanted] || this.sounds.anchor_fallback;
    if (!snd || !snd.buffer) return true; // manifest still loading: _externalReady starts it
    this._anchorWanted = null;
    this.stopAnchorVoice(0.05);
    let bus = null, analyser = null, data = null, isFloat = false;
    try {
      bus = ctx.createGain();
      bus.gain.value = 1.45;
      let tail = bus;
      try {
        analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        analyser.smoothingTimeConstant = 0.55;
        if (typeof analyser.getFloatTimeDomainData === 'function') { isFloat = true; data = new Float32Array(analyser.fftSize); }
        else data = new Uint8Array(analyser.fftSize);
        bus.connect(analyser);
        tail = analyser;
      } catch (err) { analyser = null; data = null; }
      tail.connect(this.master);
      const src = ctx.createBufferSource();
      src.buffer = snd.buffer;
      src.loop = false;
      src.connect(bus);
      const h = { name: wanted, src, bus, analyser, data, float: isFloat };
      this.anchorVoice = h;
      // Duck the news bed, ambience and collapse score under the voice.
      this._anchorBedGain(0.30);
      this._duckAmbience(0.2);
      this._setCollapseDuck(0.22);
      const done = () => {
        if (this.anchorVoice !== h) return;
        this.anchorVoice = null;
        try { src.disconnect(); bus.disconnect(); if (analyser) analyser.disconnect(); } catch (err) { /* ignore */ }
        this._restoreAnchorDucks();
      };
      src.onended = done;
      src.start(ctx.currentTime + 0.03);
      return true;
    } catch (err) {
      try { if (bus) bus.disconnect(); if (analyser) analyser.disconnect(); } catch (err2) { /* ignore */ }
      this.anchorVoice = null;
      this._restoreAnchorDucks();
      return false;
    }
  }

  stopAnchorVoice(fade = 0.1) {
    this._anchorWanted = null;
    const h = this.anchorVoice;
    this.anchorVoice = null;
    if (!h) return;
    const ctx = this.ctx;
    const out = Math.max(0.03, typeof fade === 'number' && isFinite(fade) ? fade : 0.1);
    if (ctx) {
      try {
        const t = ctx.currentTime;
        const g = h.bus.gain;
        g.cancelScheduledValues(t);
        g.setValueAtTime(Math.max(0.0001, g.value), t);
        g.exponentialRampToValueAtTime(0.0001, t + out);
        try { h.src.onended = null; } catch (err) { /* ignore */ }
        h.src.stop(t + out + 0.04);
      } catch (err) { try { h.src.onended = null; h.src.stop(); } catch (err2) { /* ignore */ } }
      setTimeout(() => { try { h.src.disconnect(); h.bus.disconnect(); if (h.analyser) h.analyser.disconnect(); } catch (err) { /* ignore */ } }, (out + 0.12) * 1000);
    }
    this._restoreAnchorDucks();
  }

  // Lookahead scheduler (~200 ms UI-free timer). Schedules notes ahead on the audio clock, never in rAF.
  _bcStartScheduler(intervalMs, tick) {
    this._bcClearTimer();
    if (!this.ctx) return;
    this.bc.nextT = this.ctx.currentTime + 0.08;
    const step = () => {
      if (!this.bc.active || !this.ctx || !this.enabled) { this._bcClearTimer(); return; }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      const horizon = this.ctx.currentTime + 0.5;
      let guard = 0;
      while (this.bc.nextT < horizon && guard < 40) { tick(); guard++; }
    };
    step();
    this.bc.timer = setInterval(step, intervalMs);
  }

  stopBroadcastAudio() {
    this.stopAnchorVoice(0.08);
    this._bcClearTimer();
    this._stopBcFile(0.06);
    this._stopCompactClip(0.2);
    this.bc.active = false;
    this.bc.stage = 0;
    this.bc.tier = 0;
    this.bc.opts = null;
    if (this._voiceBus) {
      const v = this._voiceBus;
      this._voiceBus = null;
      try {
        const tv = this.ctx ? this.ctx.currentTime : 0;
        v.gain.cancelScheduledValues(tv);
        v.gain.setTargetAtTime(0.0001, tv, 0.03);
        setTimeout(() => { try { v.disconnect(); } catch (err) { /* ignore */ } }, 500);
      } catch (err) { /* ignore */ }
    }
    if (this.ctx && this.bcBus) {
      const t = this.ctx.currentTime;
      try {
        this.bcBus.gain.cancelScheduledValues(t);
        this.bcBus.gain.setTargetAtTime(0.0001, t, 0.05);
      } catch (err) { /* ignore */ }
    }
    this._duckAmbience(1);
    this._setCollapseDuck(1);
  }

  // Lower the ambience bed while a bulletin bed or voice is on air (1 = full level).
  _duckAmbience(factor = 1) {
    this._duck = factor;
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    try {
      if (this.ambient && this.ambient.g) this.ambient.g.gain.setTargetAtTime(0.028 * factor, t, 0.09);
      if (this._fileAmbient && this._fileAmbient.gain) {
        const base = this.sounds.ambient && typeof this.sounds.ambient.gain === 'number' ? this.sounds.ambient.gain : 1;
        this._fileAmbient.gain.gain.setTargetAtTime(Math.max(0.0001, base * factor), t, 0.09);
      }
    } catch (err) { /* ignore */ }
    // Zoom foley ducks under bulletin voices/EAS on the same factor.
    this._zoomDuck = factor;
    this._applyZoomGain(factor, 0.08);
  }

  /* ── REACTIVE ZOOM FOLEY (close-in country view) ──────────────────
     Three independent one-shot layers routed through zoomBus -> master -> limiter:
       groans  : zombie hordes        (infection density)
       screams : panic / riots        (unrest, panic, revolts)
       shots   : firefights           (engaged garrisons, AI squads, strikes)
     The mix comes from evaluateZoomAudioMix(camera, country) on the decoupled sim clock.
     Voices are scheduled ahead on the AUDIO clock with jittered cooldowns and gain/pitch
     variation — never a loop. Bus gain fades out on zoom-out, pause, mute or bulletin duck. */
  _zoomBaseGain(mix = this.zoomMix) {
    if (!mix || !mix.active || !this.enabled) return 0;
    const anyLayer = Math.max(mix.layers.zombies || 0, mix.layers.panic || 0, mix.layers.combat || 0);
    if (anyLayer < 0.05) return 0;
    return (0.26 + (mix.cacophony ? 0.1 : 0)) * (mix.zoomIn || 0) * (mix.duck == null ? 1 : mix.duck);
  }

  _applyZoomGain(duck = this._zoomDuck, tau = 0.1) {
    if (!this.ctx || !this.zoomBus) return;
    const base = this._zoomBaseGain();
    const target = Math.max(0.0001, base * (duck == null ? 1 : duck));
    try {
      const t = this.ctx.currentTime;
      this.zoomBus.gain.cancelScheduledValues(t);
      this.zoomBus.gain.setTargetAtTime(target, t, tau);
    } catch (err) { /* ignore */ }
  }

  zoomSilence() {
    this.zoomMix = null;
    this._stopZoomScheduler();
    if (this.ctx && this.zoomBus) {
      try {
        const t = this.ctx.currentTime;
        this.zoomBus.gain.cancelScheduledValues(t);
        this.zoomBus.gain.setTargetAtTime(0.0001, t, 0.05);
      } catch (err) { /* ignore */ }
    }
  }

  _stopZoomScheduler() {
    if (this._zoomTimer) { clearInterval(this._zoomTimer); this._zoomTimer = null; }
  }

  // Called from the decoupled sim clock (100 ms) with the mix from evaluateZoomAudioMix().
  applyZoomMix(mix) {
    this.zoomMix = mix || null;
    this._zoomDuck = this._duck == null ? 1 : this._duck;
    if (!mix || !mix.active || !this.enabled) {
      this._stopZoomScheduler();
      this._applyZoomGain(this._zoomDuck, 0.05);
      return;
    }
    const ctx = this.ensure();
    if (!ctx || !this.zoomBus) return;
    this._applyZoomGain(this._zoomDuck, 0.12);
    if (ctx.state !== 'running') return; // scheduler waits for the unlocked context
    if (!this._zoomTimer) {
      const t = ctx.currentTime + 0.06;
      this._zoomNext = { groans: t, screams: t + 0.25, shots: t + 0.5 };
      this._zoomTimer = setInterval(() => this._zoomSchedulerTick(), 180);
      this._zoomSchedulerTick();
    }
  }

  _zoomSchedulerTick() {
    const ctx = this.ctx;
    const mix = this.zoomMix;
    if (!ctx || !this.enabled || !mix || !mix.active || !this.zoomBus) { this._stopZoomScheduler(); return; }
    if (ctx.state !== 'running') return;
    const nowT = ctx.currentTime;
    const horizon = nowT + 0.7;
    const z = mix.zoomIn || 0;
    if (z < 0.04) { this._stopZoomScheduler(); return; }
    this.zoomStats.ticks++;
    const layers = mix.layers || {};
    const cfg = {
      groans: { lvl: clamp(layers.zombies || 0, 0, 1) * z, slow: 3000, fast: 620 },
      screams: { lvl: clamp(layers.panic || 0, 0, 1) * z, slow: 2800, fast: 700 },
      shots: { lvl: clamp(layers.combat || 0, 0, 1) * z, slow: 2400, fast: 400 }
    };
    const caco = !!mix.cacophony;
    for (const key of ['groans', 'screams', 'shots']) {
      const c = cfg[key];
      if (c.lvl < 0.06) { this._zoomNext[key] = Math.max(this._zoomNext[key], nowT + 0.1); continue; }
      if (this._zoomNext[key] < nowT - 0.5) this._zoomNext[key] = nowT + 0.04;
      let guard = 0;
      while (this._zoomNext[key] < horizon && guard < 4) {
        const when = Math.max(nowT + 0.02, this._zoomNext[key]);
        if (key === 'groans') this._zoomVoiceGroan(when, c.lvl);
        else if (key === 'screams') this._zoomVoiceScream(when, c.lvl);
        else this._zoomVoiceShot(when, c.lvl);
        this.zoomStats[key]++;
        const base = c.slow + (c.fast - c.slow) * Math.pow(c.lvl, 0.8);
        const jitter = 0.58 + Math.random() * 0.84;
        this._zoomNext[key] += (base * jitter * (caco ? 0.62 : 1)) / 1000;
        guard++;
      }
    }
  }

  _zoomPanner(ctx, pan) {
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -0.8, 0.8);
      return p;
    }
    return null;
  }

  _zoomVoiceGroan(when, lvl) {
    const ctx = this.ctx;
    if (!ctx || !this.zoomBus) return;
    const dur = 0.5 + Math.random() * 0.7;
    const f0 = 50 + Math.random() * 44;
    const gain = (0.1 + 0.22 * lvl) * (0.7 + Math.random() * 0.5);
    const osc = ctx.createOscillator();
    osc.type = Math.random() < 0.3 ? 'square' : 'sawtooth';
    osc.frequency.setValueAtTime(f0, when);
    osc.frequency.linearRampToValueAtTime(f0 * (0.7 + Math.random() * 0.16), when + dur * 0.55);
    osc.frequency.linearRampToValueAtTime(f0 * 0.62, when + dur);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 3.5 + Math.random() * 4.5;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 4 + Math.random() * 6;
    lfo.connect(lfoG); lfoG.connect(osc.frequency);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(240 + Math.random() * 240, when);
    bp.frequency.linearRampToValueAtTime(150 + Math.random() * 140, when + dur);
    bp.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0003, gain), when + 0.09);
    g.gain.setValueAtTime(Math.max(0.0003, gain * 0.82), when + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(bp); bp.connect(g);
    const panN = this._zoomPanner(ctx, (Math.random() - 0.5) * 1.5);
    if (panN) { g.connect(panN); panN.connect(this.zoomBus); } else g.connect(this.zoomBus);
    osc.start(when); lfo.start(when);
    osc.stop(when + dur + 0.05); lfo.stop(when + dur + 0.05);
    osc.onended = () => { try { g.disconnect(); bp.disconnect(); lfoG.disconnect(); if (panN) panN.disconnect(); } catch (err) { /* ignore */ } };
  }

  _zoomVoiceScream(when, lvl) {
    const ctx = this.ctx;
    if (!ctx || !this.zoomBus) return;
    const dur = 0.32 + Math.random() * 0.42;
    const f0 = 470 + Math.random() * 320;
    const gain = (0.045 + 0.075 * lvl) * (0.7 + Math.random() * 0.5);
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f0, when);
    osc.frequency.exponentialRampToValueAtTime(f0 * (1.18 + Math.random() * 0.22), when + dur * 0.35);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.82, when + dur);
    const vib = ctx.createOscillator();
    vib.frequency.value = 6 + Math.random() * 3.5;
    const vibG = ctx.createGain();
    vibG.gain.value = 14 + Math.random() * 16;
    vib.connect(vibG); vibG.connect(osc.frequency);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(900 + Math.random() * 380, when);
    bp.Q.value = 2.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0003, gain), when + 0.045);
    g.gain.setValueAtTime(Math.max(0.0003, gain), when + dur * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(bp); bp.connect(g);
    const panN = this._zoomPanner(ctx, (Math.random() - 0.5) * 1.6);
    if (panN) { g.connect(panN); panN.connect(this.zoomBus); } else g.connect(this.zoomBus);
    osc.start(when); vib.start(when);
    osc.stop(when + dur + 0.05); vib.stop(when + dur + 0.05);
    osc.onended = () => { try { g.disconnect(); bp.disconnect(); vibG.disconnect(); if (panN) panN.disconnect(); } catch (err) { /* ignore */ } };
    if (lvl > 0.35) {
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer(ctx);
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass'; nf.frequency.value = 620 + Math.random() * 260; nf.Q.value = 0.9;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, when);
      ng.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * 0.55), when + dur * 0.4);
      ng.gain.exponentialRampToValueAtTime(0.0001, when + dur * 1.15);
      src.connect(nf); nf.connect(ng); ng.connect(this.zoomBus);
      src.start(when, Math.random() * 0.3, dur * 1.2 + 0.08);
      src.stop(when + dur * 1.2 + 0.1);
      src.onended = () => { try { ng.disconnect(); nf.disconnect(); } catch (err) { /* ignore */ } };
    }
  }

  _zoomVoiceShot(when, lvl) {
    const ctx = this.ctx;
    if (!ctx || !this.zoomBus) return;
    const rounds = 1 + (Math.random() < 0.35 + 0.4 * lvl ? 1 : 0) + (Math.random() < 0.15 + 0.25 * lvl ? 1 : 0);
    let t = when;
    for (let i = 0; i < rounds; i++) {
      const dur = 0.055 + Math.random() * 0.045;
      const gain = (0.13 + 0.2 * lvl) * (0.72 + Math.random() * 0.5) * (i === 0 ? 1 : 0.78);
      const panN = this._zoomPanner(ctx, (Math.random() - 0.5) * 1.6);
      const out = ctx.createGain();
      out.gain.value = 1;
      if (panN) { out.connect(panN); panN.connect(this.zoomBus); } else out.connect(this.zoomBus);
      const src = ctx.createBufferSource();
      src.buffer = this._noiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = 700 + Math.random() * 500;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(5200 + Math.random() * 1800, t);
      lp.frequency.exponentialRampToValueAtTime(900, t + dur);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.exponentialRampToValueAtTime(Math.max(0.0003, gain), t + 0.004);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(hp); hp.connect(lp); lp.connect(ng); ng.connect(out);
      src.start(t, Math.random() * 0.8, dur + 0.06);
      src.stop(t + dur + 0.08);
      src.onended = () => { try { ng.disconnect(); hp.disconnect(); lp.disconnect(); } catch (err) { /* ignore */ } };
      const th = ctx.createOscillator();
      th.type = 'sine';
      th.frequency.setValueAtTime(165 + Math.random() * 40, t);
      th.frequency.exponentialRampToValueAtTime(52, t + 0.085);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.0001, t);
      tg.gain.exponentialRampToValueAtTime(Math.max(0.0003, gain * 0.62), t + 0.006);
      tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);
      th.connect(tg); tg.connect(out);
      th.start(t); th.stop(t + 0.12);
      th.onended = () => {
        try { th.disconnect(); tg.disconnect(); } catch (err) { /* ignore */ }
        if (i === rounds - 1) setTimeout(() => { try { out.disconnect(); if (panN) panN.disconnect(); } catch (err) { /* ignore */ } }, 900);
      };
      t += 0.045 + Math.random() * 0.055;
    }
  }

  /* ── POST-COLLAPSE THEME (collapse_theme) ─────────────────────────
     Dedicated music bus: collapseBus -> master -> limiter. Only one BufferSource
     can exist at a time, so rapid triggers never stack copies. Fade-in 2.5 s,
     ducked while a bulletin voice/bed is on air, faded out on reset/rewind. */
  collapseActive() {
    return !!(this.collapseSrc && this.collapseWanted);
  }

  _collapseLevel() {
    const snd = this.sounds.collapse_theme;
    const g = snd && typeof snd.gain === 'number' ? snd.gain : 1;
    return Math.max(0.0001, this.collapseBase * g);
  }

  _collapseNotify() {
    if (typeof this.onCollapseChange === 'function') {
      try { this.onCollapseChange(this.collapseActive()); } catch (err) { /* ignore */ }
    }
  }

  _collapseHold(param, t) {
    try {
      if (param && typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(t);
      else if (param) param.cancelScheduledValues(t);
    } catch (err) { try { if (param) param.cancelScheduledValues(t); } catch (err2) { /* ignore */ } }
  }

  /* ── COLD-OPEN CRESCENDO ──────────────────────────────────────────
     The cold open brings the Last Stand score in low and lets it climb to full
     level at the cut to black. `fn` returns the seconds left to climb. The request
     is kept, so a score that starts later (decode delay, first unlock tap, context
     resume) still climbs over the time it has left. */
  _coldRamp(g, t, target, dur) {
    // Piecewise curve: stays quiet at first, then pushes hard into the last third.
    const pts = [[0, 0.22], [0.3, 0.3], [0.62, 0.46], [0.85, 0.72], [1, 1]];
    g.setValueAtTime(Math.max(0.0001, target * pts[0][1]), t);
    for (let i = 1; i < pts.length; i++) g.linearRampToValueAtTime(Math.max(0.0001, target * pts[i][1]), t + dur * pts[i][0]);
  }

  coldOpenCrescendo(fn) {
    this._coldFadeFn = typeof fn === 'function' ? fn : null;
    if (!this._coldFadeFn || !this.ctx || !this.collapseBus || !this.collapseSrc || !this.collapseWanted) return false;
    let secs = 0;
    try { secs = Number(this._coldFadeFn()) || 0; } catch (err) { secs = 0; }
    secs = Math.max(0.3, secs);
    const t = this.ctx.currentTime;
    const end = t + secs;
    if (Math.abs(end - this._coldUntil) < 0.3) return true; // already climbing to the same point
    // Re-aim a climb that is already running (late start): hold the current level and finish over the time left.
    const target = Math.max(0.0001, this._collapseLevel() * this.collapseDuck);
    const g = this.collapseBus.gain;
    let cur = target * 0.22;
    try { cur = Math.max(0.0001, Math.min(target, g.value)); } catch (err) { /* ignore */ }
    const canHold = typeof g.cancelAndHoldAtTime === 'function';
    this._collapseHold(g, t);
    try {
      if (!canHold) g.setValueAtTime(cur, t);
      g.linearRampToValueAtTime(target, end);
      this._coldUntil = end;
    } catch (err) { /* ignore */ }
    return true;
  }

  endColdOpenCrescendo() {
    this._coldFadeFn = null;
    this._coldUntil = 0;
  }

  // Smooth duck (0.05..1). 1 = full level. Used under EAS/siren bulletins and broadcast beds.
  _setCollapseDuck(factor = 1) {
    const f = clamp(typeof factor === 'number' && isFinite(factor) ? factor : 1, 0.05, 1);
    this.collapseDuck = f;
    if (!this.ctx || !this.collapseBus || !this.collapseSrc) return;
    const t = this.ctx.currentTime;
    const target = Math.max(0.0001, this._collapseLevel() * f);
    const g = this.collapseBus.gain;
    this._collapseHold(g, t);
    try { g.setTargetAtTime(target, t, 0.22); } catch (err) { try { g.value = target; } catch (err2) { /* ignore */ } }
  }

  // Start (or keep) the single collapse voice. Idempotent: repeated calls never spawn a second copy.
  startCollapseTheme(opts = {}) {
    this.collapseWanted = true;
    if (opts.offset != null) this._collapseStartOffset = opts.offset;
    if (!this.enabled) { this._collapsePaused = true; return false; }
    // The collapse score takes over: fade out the lobby or in-run music bed until it stops.
    this._yieldBedsToCollapse();
    const ctx = this._ensureCtx();
    if (!ctx) return false;
    try { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch (err) { /* ignore */ }
    this.loadExternal();
    const snd = this.sounds.collapse_theme;
    const fade = Math.max(0.05, typeof opts.fade === 'number' ? opts.fade : (snd && snd.fade > 0 ? snd.fade : 2.5));
    this._collapsePendingFade = fade;
    if (this.collapseSrc) return true;
    // Wait for the buffer, and for a running context (autoplay lock): the start offset is read when sound really starts.
    if (!snd || !snd.buffer || ctx.state !== 'running') { this.collapsePending = true; return true; }
    this.collapsePending = false;
    if (!this.collapseBus) return false;
    try {
      const src = ctx.createBufferSource();
      src.buffer = snd.buffer;
      src.loop = snd.loop !== false;
      src.connect(this.collapseBus);
      const t = ctx.currentTime;
      const target = Math.max(0.0001, this._collapseLevel() * this.collapseDuck);
      const g = this.collapseBus.gain;
      let cold = 0;
      if (typeof this._coldFadeFn === 'function') { try { cold = Number(this._coldFadeFn()) || 0; } catch (err) { cold = 0; } }
      this._collapseHold(g, t);
      if (cold > 0.25) {
        // Cold open: come in low, then climb slowly to full level by the cut to black.
        this._coldRamp(g, t, target, cold);
        this._coldUntil = t + cold;
      } else {
        g.setValueAtTime(0.0001, t);
        g.linearRampToValueAtTime(target, t + fade);
        this._coldUntil = 0;
      }
      // Optional start offset (seconds or a function): lets a caller line the theme up with its own clock when
      // decoding or an unlock tap delayed the start. Read once, then released.
      const offSrc = this._collapseStartOffset;
      this._collapseStartOffset = null;
      let off = 0;
      try {
        const v = typeof offSrc === 'function' ? Number(offSrc()) : Number(offSrc || 0);
        if (isFinite(v) && v > 0.02) off = Math.min(v, Math.max(0, (snd.buffer.duration || 0) - 1));
      } catch (err) { off = 0; }
      if (off > 0) src.start(t, off); else src.start(t);
      this.collapseSrc = src;
      this._collapseNotify();
      return true;
    } catch (err) {
      return false;
    }
  }

  // Fade out the collapse voice and release its single slot. Safe to call repeatedly.
  stopCollapseTheme(fade = 1.2) {
    const had = !!this.collapseSrc || this.collapseWanted || this.collapsePending;
    this.collapseWanted = false;
    this.collapsePending = false;
    this._collapsePaused = false;
    this._collapseStartOffset = null;
    this._coldUntil = 0;
    const ctx = this.ctx;
    const src = this.collapseSrc;
    this.collapseSrc = null;
    if (this._collapseRestoreTimer) { clearTimeout(this._collapseRestoreTimer); this._collapseRestoreTimer = null; }
    if (ctx && this.collapseBus) {
      const out = Math.max(0.05, typeof fade === 'number' ? fade : 1.2);
      const t = ctx.currentTime;
      const g = this.collapseBus.gain;
      this._collapseHold(g, t);
      try { g.setTargetAtTime(0.0001, t, Math.max(0.04, out / 3)); } catch (err) { try { g.value = 0.0001; } catch (err2) { /* ignore */ } }
      if (src) { try { src.stop(t + out + 0.15); } catch (err) { /* ignore */ } }
    }
    if (src) {
      try { src.onended = () => { try { src.disconnect(); } catch (err) { /* ignore */ } }; } catch (err) { /* ignore */ }
    }
    if (had) this._collapseNotify();
    // Collapse score is off: bring back the lobby track or the in-run bed.
    this._resumeBeds();
  }

  /* ── COLD-OPEN NEWS UNDERSCORE (phase-2, very quiet) ───────────────
     One dedicated low-pass voice on its own gain bus: broadcast2 loops at a low
     level under the score, scheduled to begin after opts.delay seconds. It never
     uses bcBus or the news tier gates, so it cannot duck or replace the score. */
  startIntroNewsBed(opts = {}) {
    this.introNewsWanted = true;
    if (!this.enabled) return false;
    const ctx = this._ensureCtx();
    if (!ctx) return false;
    try { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch (err) { /* ignore */ }
    this.loadExternal();
    const delay = Math.max(0, typeof opts.delay === 'number' && isFinite(opts.delay) ? opts.delay : 5);
    const fade = Math.max(0.1, typeof opts.fadeIn === 'number' && isFinite(opts.fadeIn) ? opts.fadeIn : 1.8);
    const gain = clamp(typeof opts.gain === 'number' && isFinite(opts.gain) ? opts.gain : 0.11, 0, 1);
    const cutoff = Math.max(300, typeof opts.cutoff === 'number' && isFinite(opts.cutoff) ? opts.cutoff : 1500);
    this._introNewsOpts = { fade, gain, cutoff };
    this._introNewsDeadline = ctx.currentTime + delay;
    if (this.introNews) return true;
    if (!this.sounds.broadcast2 || !this.sounds.broadcast2.buffer) { this.introNewsPending = true; return true; }
    return this._startIntroNewsVoice();
  }

  _startIntroNewsVoice() {
    this.introNewsPending = false;
    if (!this.enabled || !this.introNewsWanted || this.introNews) return false;
    const ctx = this.ctx;
    const snd = this.sounds.broadcast2;
    if (!ctx || !snd || !snd.buffer) return false;
    const o = this._introNewsOpts || { fade: 1.8, gain: 0.11, cutoff: 1500 };
    try {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const t = ctx.currentTime;
      const wait = Math.max(0, (this._introNewsDeadline || 0) - t);
      const t0 = t + wait;
      const fade = wait > 0 ? o.fade : Math.min(o.fade, 0.9);
      const bus = ctx.createGain();
      bus.gain.setValueAtTime(0.0001, t);
      bus.gain.setValueAtTime(0.0001, t0);
      bus.gain.linearRampToValueAtTime(Math.max(0.0001, o.gain), t0 + fade);
      bus.connect(this.master);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = o.cutoff; lp.Q.value = 0.6;
      const src = ctx.createBufferSource();
      src.buffer = snd.buffer; src.loop = true;
      src.connect(lp); lp.connect(bus);
      src.start(t0);
      this.introNews = { src, bus, lp };
      return true;
    } catch (err) { return false; }
  }

  stopIntroNewsBed(fade = 0.8) {
    this.introNewsWanted = false;
    this.introNewsPending = false;
    const h = this.introNews;
    this.introNews = null;
    if (!h) return;
    const ctx = this.ctx;
    if (!ctx) return;
    const out = Math.max(0.05, typeof fade === 'number' && isFinite(fade) ? fade : 0.8);
    try {
      const t = ctx.currentTime;
      const g = h.bus.gain;
      try { if (typeof g.cancelAndHoldAtTime === 'function') g.cancelAndHoldAtTime(t); else g.cancelScheduledValues(t); } catch (err) { try { g.cancelScheduledValues(t); } catch (err2) { /* ignore */ } }
      try { g.setValueAtTime(Math.max(0.0001, g.value), t); } catch (err) { /* ignore */ }
      g.exponentialRampToValueAtTime(0.0001, t + out);
      h.src.stop(t + out + 0.06);
    } catch (err) { try { h.src.stop(); } catch (err2) { /* ignore */ } }
    try { h.src.onended = () => { try { h.src.disconnect(); h.lp.disconnect(); h.bus.disconnect(); } catch (err) { /* ignore */ } }; } catch (err) { /* ignore */ }
  }

  introNewsActive() { return !!(this.introNews && this.introNewsWanted); }

  // Single bulletin voice channel: fades any previous voice out before a new one speaks.
  _bcVoiceBus() {
    const ctx = this.ctx;
    if (!ctx) return null;
    const t = ctx.currentTime;
    const old = this._voiceBus;
    this._voiceBus = null;
    if (old) {
      try {
        old.gain.cancelScheduledValues(t);
        old.gain.setTargetAtTime(0.0001, t, 0.03);
        setTimeout(() => { try { old.disconnect(); } catch (err) { /* ignore */ } }, 700);
      } catch (err) { /* ignore */ }
    }
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.9, t);
    bus.connect(this.master);
    this._voiceBus = bus;
    this._setCollapseDuck(0.22);
    return bus;
  }

  _releaseVoice(bus, seconds) {
    setTimeout(() => {
      try {
        const ctx = this.ctx;
        if (ctx) { const t = ctx.currentTime; bus.gain.cancelScheduledValues(t); bus.gain.setTargetAtTime(0.0001, t, 0.04); }
      } catch (err) { /* ignore */ }
      setTimeout(() => { try { bus.disconnect(); } catch (err) { /* ignore */ } }, 420);
      if (this._voiceBus === bus) {
        this._voiceBus = null;
        if (!this.bc.active) { this._duckAmbience(1); if (!this.compactClip) this._setCollapseDuck(1); }
      }
    }, Math.max(200, seconds * 1000));
  }

  // One-shot uploaded phase clip for ticker bulletins (compact cue): single voice on the master bus.
  // Ducks the collapse score while it speaks and restores it when the clip ends or is cut.
  _stopCompactClip(fade = 0.2) {
    if (this._compactClipTimer) { clearTimeout(this._compactClipTimer); this._compactClipTimer = null; }
    const h = this.compactClip;
    this.compactClip = null;
    if (h) { try { h.stop(fade); } catch (err) { /* ignore */ } }
    if (!this._voiceBus) this._setCollapseDuck(1);
  }

  _playCompactClip(name) {
    const snd = this.sounds[name];
    if (!this.enabled || !snd || !snd.buffer) return false;
    this._stopCompactClip(0.12);
    const h = this.playExternal(name, { loop: false, gain: 0.85, fade: 0.12 });
    if (!h) return false;
    this.compactClip = h;
    this._setCollapseDuck(0.25);
    const durMs = (snd.buffer.duration > 0 ? snd.buffer.duration : 4) * 1000;
    const done = () => {
      if (this.compactClip !== h) return;
      if (this._compactClipTimer) { clearTimeout(this._compactClipTimer); this._compactClipTimer = null; }
      this.compactClip = null;
      if (!this._voiceBus && !(this.bc && this.bc.active)) this._setCollapseDuck(1);
    };
    this._compactClipTimer = setTimeout(done, durMs + 200);
    try { h.src.addEventListener('ended', done); } catch (err) { /* ignore */ }
    const prevStop = h.stop;
    h.stop = (f = 0.08) => { prevStop(f); done(); };
    return true;
  }

  // Adaptive tier playback. tier 0 = calm news, 1 = advisory news, 2 = amber/EAS, 3 = emergency.
  // NEWS AUDIO IS ALWAYS THE UPLOADED PHASE CLIPS (sounds/manifest.json: broadcast2 = phase-2, broadcast3 = phase-3):
  //   full bed  : T0/T1 -> phase-2 at half level, T2 -> phase-2, T3 -> phase-3 (looped under the broadcast overlay)
  //   compact   : T2 -> phase-2 one-shot, T3 -> phase-3 one-shot (replaces the old synth EAS/siren voices)
  // The synthesized beds/tones run ONLY as a fallback when the uploaded clips are missing or failed to decode.
  // opts: { compact, admin, force, bulletin, bioGate }
  playNewsTier(tier, opts = {}) {
    const t = tier >= 3 ? 3 : tier === 2 ? 2 : tier <= 0 ? 0 : 1;
    if (!this.enabled) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    try { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch (err) { /* ignore */ }
    const o = {
      compact: !!opts.compact, admin: !!opts.admin, force: !!opts.force,
      bulletin: opts.bulletin !== false,
      bioGate: !!(opts.bioGate || opts.admin || opts.force)
    };
    if (o.compact) {
      // Ticker bulletin cue: one-shot. Tier 0 silent, tier 1 soft chime. Tiers 2/3 play the uploaded phase clip;
      // synth EAS/siren voices are only a fallback when the clip is unavailable.
      if (t <= 0) return;
      if (t === 1 || !o.bulletin) { this.newsChime(1); return; }
      if (this._playCompactClip(t === 3 ? 'broadcast3' : 'broadcast2')) return;
      if (t === 3) this.siren_bulletin(); else this.eas_bulletin();
      return;
    }
    this._stopCompactClip(0.12);
    this._bcClearTimer();
    this._stopBcFile(0.05);
    this.bc.active = true;
    this.bc.stage = t;
    this.bc.tier = t;
    this.bc.opts = o;
    const lvl = t === 0 ? 0.72 : t === 1 ? 0.80 : t === 2 ? 0.86 : 0.90;
    this.bc.baseGain = lvl;
    try {
      const now = ctx.currentTime;
      this.bcBus.gain.cancelScheduledValues(now);
      this.bcBus.gain.setValueAtTime(Math.max(0.0001, this.bcBus.gain.value), now);
      this.bcBus.gain.exponentialRampToValueAtTime(lvl, now + 0.08);
    } catch (err) { this.bcBus.gain.value = lvl; }
    if (this.anchorVoice) this._anchorBedGain(0.30, ctx.currentTime + 0.1);
    // Uploaded phase clips always drive the news bed: T2 = phase-2, T3 = phase-3, T0/T1 = phase-2 at half level.
    const clipName = t >= 3 ? 'broadcast3' : 'broadcast2';
    const clip = this.sounds[clipName];
    if (clip && clip.buffer) this.bc.file = this.playExternal(clipName, { loop: true, gain: t <= 1 ? 0.5 : 1, bus: this.bcBus });
    if (!this.bc.file) {
      if (t === 0) this._bcCalmBed();
      else if (t === 1) this._bcAdvisoryBed();
      else if (t === 2) { if (o.bulletin) this._bcAmberBed(); else this._bcAdvisoryBed(); }
      else { if (o.bulletin) this._bcEmergencyBed(); else this._bcAdvisoryBed(); }
    }
    this._duckAmbience(0.3);
    this._setCollapseDuck(0.35); // collapse score sits under the full bulletin bed
  }

  // Legacy stage wrapper (1/2/3 = normal/amber/emergency). Test + legacy callers bypass the tier gate.
  playNewsStage(stage) {
    this.playNewsTier(stage === 3 ? 3 : stage === 2 ? 2 : 0, { admin: true, force: true, bulletin: true });
  }

  // Tier 2 bulletin voice: two-tone 853/960 Hz EAS attention signal. Single voice channel, ducks the ambience.
  eas_bulletin() {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const bus = this._bcVoiceBus();
    if (!bus) return;
    const t0 = ctx.currentTime + 0.06;
    for (let i = 0; i < 4; i++) {
      const f = i % 2 === 0 ? 853 : 960;
      this._bcTone({ freq: f, type: 'sine', dur: 0.30, gain: 0.20, attack: 0.018, bus }, t0 + i * 0.34);
      this._bcTone({ freq: f, type: 'triangle', dur: 0.30, gain: 0.05, attack: 0.018, bus }, t0 + i * 0.34);
    }
    this._bcTone({ freq: 110, type: 'triangle', dur: 1.5, gain: 0.03, attack: 0.12, bus }, t0);
    this._duckAmbience(0.35);
    this._releaseVoice(bus, 1.7);
  }

  // Tier 3 bulletin voice: klaxon siren sweep + rapid EAS triple burst. Single voice channel, ducks the ambience.
  siren_bulletin() {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const bus = this._bcVoiceBus();
    if (!bus) return;
    const t0 = ctx.currentTime + 0.06;
    this._bcTone({ freq: 470, end: 830, type: 'sawtooth', dur: 0.70, gain: 0.10, attack: 0.035, hold: true, filterFreq: 2500, bus }, t0);
    this._bcTone({ freq: 830, end: 470, type: 'sawtooth', dur: 0.70, gain: 0.10, attack: 0.035, hold: true, filterFreq: 2500, bus }, t0 + 0.80);
    for (let i = 0; i < 3; i++) {
      this._bcTone({ freq: 853, type: 'sine', dur: 0.16, gain: 0.19, attack: 0.006, bus }, t0 + 1.72 + i * 0.36);
      this._bcTone({ freq: 960, type: 'sine', dur: 0.16, gain: 0.19, attack: 0.006, bus }, t0 + 1.72 + i * 0.36 + 0.18);
    }
    this._duckAmbience(0.25);
    this._releaseVoice(bus, 3.0);
  }

  // Ticker chime: tier 1 = soft two-note chime, tier 2/3 = restrained alert tick. Tier 0 never reaches here.
  newsChime(tier) {
    if (!this.enabled) return;
    if (tier <= 0) return;
    const ctx = this.ensure();
    if (!ctx) return;
    if (tier === 1) {
      this.tone({ freq: 523.25, type: 'sine', dur: 0.16, gain: 0.03, attack: 0.012 });
      this.tone({ freq: 659.25, type: 'sine', dur: 0.22, gain: 0.028, attack: 0.012, delay: 0.16 });
    } else {
      const f = tier >= 3 ? 680 : 760;
      this.tone({ freq: f, type: 'triangle', dur: 0.09, gain: 0.034, attack: 0.006 });
      this.tone({ freq: f * 1.25, type: 'sine', dur: 0.11, gain: 0.026, delay: 0.10 });
    }
  }

  // Tier 0: quiet studio bed (slow warm pad + sparse soft bell, low gain). Never any EAS tone.
  _bcCalmBed() {
    const beat = 60 / 76;
    const step = beat / 2;
    const pad = [[146.83, 220.0, 277.18], [130.81, 196.0, 261.63], [164.81, 220.0, 329.63], [123.47, 185.0, 246.94]];
    const bell = [587.33, 659.25, 783.99, 659.25];
    let i = 0;
    const tick = () => {
      const t = this.bc.nextT;
      const k = i % 8;
      if (k === 0) {
        const ch = pad[(i >> 3) % pad.length];
        ch.forEach((f, j) => this._bcTone({ freq: f, type: 'triangle', dur: beat * 6.4, gain: j === 0 ? 0.055 : 0.03, attack: 0.6, filterFreq: 900 }, t));
        this._bcTone({ freq: ch[0] / 2, type: 'sine', dur: beat * 6.0, gain: 0.05, attack: 0.5 }, t);
      }
      if (k === 2 || k === 6) this._bcTone({ freq: bell[(i >> 1) % bell.length], type: 'sine', dur: 0.5, gain: 0.026, attack: 0.02 }, t);
      if (k % 2 === 0) this._bcHat(t, 0.02, 0.006);
      i++;
      this.bc.nextT += step;
    };
    this._bcStartScheduler(240, tick);
  }

  // Tier 1: subtle advisory bed (low pulse + restrained two-note motif). No EAS dual-tone.
  _bcAdvisoryBed() {
    const beat = 60 / 84;
    const step = beat / 2;
    const notes = [220, 261.63, 293.66, 261.63];
    let i = 0;
    const tick = () => {
      const t = this.bc.nextT;
      const k = i % 8;
      if (k === 0) {
        this._bcTone({ freq: 110, type: 'triangle', dur: beat * 4, gain: 0.055, attack: 0.08, filterFreq: 600 }, t);
        this._bcTone({ freq: 164.81, type: 'sine', dur: beat * 4, gain: 0.035, attack: 0.12 }, t);
      }
      if (k === 2) this._bcTone({ freq: notes[(i >> 3) % notes.length], type: 'triangle', dur: 0.32, gain: 0.04, attack: 0.02, filterFreq: 1600 }, t);
      if (k === 3) this._bcTone({ freq: notes[(i >> 3) % notes.length] * 1.5, type: 'triangle', dur: 0.36, gain: 0.032, attack: 0.02, filterFreq: 1800 }, t);
      if (k === 6) this._bcHat(t, 0.025, 0.01);
      i++;
      this.bc.nextT += step;
    };
    this._bcStartScheduler(220, tick);
  }

  // Stage 1: steady, upbeat-yet-serious cable news intro bed (116 BPM synth pulse, bass, kick, hats, pad).
  // Mixed loud enough to hear clearly on iPhone speakers: arp/bass gains raised and bus level pushed to 0.95.
  _bcNewsBed() {
    const beat = 60 / 116;
    const step = beat / 4;
    const arp = [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 392.0, 440.0, 293.66, 349.23, 440.0, 587.33, 523.25, 440.0, 392.0, 349.23];
    const bass = [73.42, 73.42, 87.31, 65.41];
    const pad = [146.83, 174.61, 196.0, 146.83];
    let i = 0;
    const tick = () => {
      const t = this.bc.nextT;
      const k = i % 16;
      if (k % 2 === 0) {
        this._bcTone({ freq: arp[k], type: 'triangle', dur: step * 1.75, gain: k % 4 === 0 ? 0.17 : 0.11, attack: 0.008, filterFreq: 4200 }, t);
        this._bcTone({ freq: arp[k] * 2, type: 'sine', dur: step * 1.2, gain: k % 4 === 0 ? 0.06 : 0.035, attack: 0.006 }, t);
      }
      if (k % 4 === 0) {
        this._bcTone({ freq: bass[(i >> 2) % 4], type: 'sine', dur: beat * 0.85, gain: 0.17, attack: 0.012 }, t);
        this._bcTone({ freq: 118, end: 46, type: 'sine', dur: 0.15, gain: 0.15, attack: 0.004 }, t);
        if (k === 0) {
          this._bcTone({ freq: 146.83, type: 'sine', dur: beat * 3.6, gain: 0.06, attack: 0.18 }, t);
          this._bcTone({ freq: pad[((i >> 4) % pad.length)], type: 'triangle', dur: beat * 3.2, gain: 0.055, attack: 0.22, filterFreq: 1400 }, t);
          this._bcTone({ freq: pad[((i >> 4) % pad.length)] * 1.5, type: 'triangle', dur: beat * 3.0, gain: 0.035, attack: 0.22, filterFreq: 1800 }, t);
        }
      }
      if (k % 4 === 2) this._bcHat(t, 0.03, 0.022);
      if (k % 8 === 5) this._bcTone({ freq: 220, end: 146.83, type: 'triangle', dur: 0.16, gain: 0.075, attack: 0.008, filterFreq: 1800 }, t);
      i++;
      this.bc.nextT += step;
    };
    this._bcStartScheduler(180, tick);
  }

  // Headline / world-news ticker blip (one-shot, throttled). Respects the master mute.
  newsBlip() {
    if (!this.enabled) return;
    if (this.throttle('newsblip', 420)) return;
    const ctx = this.ensure();
    if (!ctx) return;
    this.tone({ freq: 880, end: 1180, type: 'triangle', dur: 0.065, gain: 0.055, attack: 0.005 });
    this.tone({ freq: 1320, type: 'sine', dur: 0.055, gain: 0.035, delay: 0.07 });
    this.noise({ dur: 0.05, gain: 0.018, type: 'highpass', f0: 2600, f1: 1400 });
  }

  // Stage 2: Amber Alert / EAS attention signal. Alternating 853 Hz + 960 Hz dual-tone bursts, repeated.
  _bcAmberBed() {
    const step = 0.46;
    let i = 0;
    const tick = () => {
      const t = this.bc.nextT;
      const k = i % 8;
      if (k < 4) {
        const f = k % 2 === 0 ? 853 : 960;
        this._bcTone({ freq: f, type: 'sine', dur: 0.40, gain: 0.20, attack: 0.018 }, t);
        this._bcTone({ freq: f, type: 'triangle', dur: 0.40, gain: 0.045, attack: 0.018 }, t);
      }
      if (k === 0) this._bcTone({ freq: 110, type: 'triangle', dur: 1.78, gain: 0.022, attack: 0.12 }, t);
      i++;
      this.bc.nextT += step;
    };
    this._bcStartScheduler(200, tick);
  }

  // Stage 3: national emergency klaxon siren + rapid EAS triple-burst, repeating.
  _bcEmergencyBed() {
    const step = 0.18;
    const loop = 24;
    let i = 0;
    const tick = () => {
      const t = this.bc.nextT;
      const k = i % loop;
      if (k === 0) this._bcTone({ freq: 470, end: 830, type: 'sawtooth', dur: 0.70, gain: 0.10, attack: 0.035, hold: true, filterFreq: 2500 }, t);
      else if (k === 4) this._bcTone({ freq: 830, end: 470, type: 'sawtooth', dur: 0.70, gain: 0.10, attack: 0.035, hold: true, filterFreq: 2500 }, t);
      else if (k === 8 || k === 12 || k === 16) {
        this._bcTone({ freq: 853, type: 'sine', dur: 0.16, gain: 0.19, attack: 0.006 }, t);
        this._bcTone({ freq: 853, type: 'triangle', dur: 0.16, gain: 0.05, attack: 0.006 }, t);
        this._bcTone({ freq: 960, type: 'sine', dur: 0.16, gain: 0.19, attack: 0.006 }, t + 0.17);
        this._bcTone({ freq: 960, type: 'triangle', dur: 0.16, gain: 0.05, attack: 0.006 }, t + 0.17);
      }
      i++;
      this.bc.nextT += step;
    };
    this._bcStartScheduler(180, tick);
  }

  // Short one-shot cue for the compact broadcast banner (no looping bed; routes straight to master).
  stageCue(stage) {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    if (stage >= 3) {
      this.tone({ freq: 470, end: 830, type: 'sawtooth', dur: 0.42, gain: 0.075, attack: 0.03, filter: { type: 'lowpass', freq: 2500 } });
      for (let i = 0; i < 3; i++) {
        this.tone({ freq: 853, type: 'sine', dur: 0.13, gain: 0.16, attack: 0.006, delay: 0.46 + i * 0.30 });
        this.tone({ freq: 960, type: 'sine', dur: 0.13, gain: 0.16, attack: 0.006, delay: 0.61 + i * 0.30 });
      }
    } else if (stage === 2) {
      [853, 960, 853, 960].forEach((f, i) => this.tone({ freq: f, type: 'sine', dur: 0.28, gain: 0.17, attack: 0.015, delay: i * 0.32 }));
    } else {
      [440, 587.33, 523.25].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.20, gain: 0.07, attack: 0.012, delay: i * 0.14 }));
    }
  }

  // EAS / amber alert two-tone chime. level 0..4 raises urgency; respects the master mute.
  eas(level = 1) {
    if (!this.enabled) return;
    if (this.throttle('eas', 900)) return;
    const sets = [
      [660, 660, 0.22, 0.032],
      [853, 960, 0.26, 0.036],
      [853, 960, 0.26, 0.040],
      [960, 770, 0.30, 0.044],
      [620, 520, 0.34, 0.048]
    ];
    const s = sets[clamp(level, 0, 4)];
    const f1 = s[0], f2 = s[1], dur = s[2], gain = s[3];
    // Two short warning bursts separated by a low carrier hum.
    this.tone({ freq: f1, type: 'sine', dur, gain, attack: 0.05, filter: { type: 'lowpass', freq: 2400 } });
    this.tone({ freq: f2, type: 'sine', dur, gain, attack: 0.05, delay: dur + 0.06, filter: { type: 'lowpass', freq: 2400 } });
    this.tone({ freq: 55, type: 'triangle', dur: dur * 2 + 0.1, gain: 0.022, attack: 0.08, delay: 0.02 });
    this.noise({ dur: 0.28, gain: 0.012, type: 'bandpass', f0: 1400, f1: 900, delay: 0.02 });
  }

  /* ── external sound files ────────────────────────────────────────
     Optional sounds/manifest.json maps a cue name to a file in sounds/:
       { "alarm": { "src": ["alarm.m4a", "alarm.ogg"], "gain": 0.9 },
         "ambient": { "src": ["ambient.m4a"], "gain": 0.8 } }
     Source lists are tried in order. Files decode into AudioBuffers and play through
     this.master, so the master mute and volume control apply to them like any cue.
     Missing manifest or files are ignored: the synthesized cues stay in use. */

  loadExternal() {
    if (this._manifestLoaded) return Promise.resolve(true);
    if (this._manifestLoading) return this._manifestLoading;
    if (typeof fetch !== 'function') return Promise.resolve(false);
    const ctx = this._ensureCtx();
    if (!ctx) return Promise.resolve(false);
    this._manifestLoading = fetch('sounds/manifest.json', { cache: 'no-store' })
      .then((res) => {
        const type = res && res.headers ? (res.headers.get('content-type') || '') : '';
        if (!res || !res.ok || !/json/i.test(type)) return null;
        return res.json();
      })
      .then((man) => {
        if (!man || typeof man !== 'object') return true;
        const jobs = [];
        for (const name of Object.keys(man)) {
          if (name.charAt(0) === '_') continue;
          const raw = man[name];
          const entry = typeof raw === 'string' ? { src: [raw] } : raw;
          if (!entry || typeof entry !== 'object') continue;
          const list = Array.isArray(entry.src) ? entry.src : (entry.src ? [entry.src] : (entry.file ? [entry.file] : []));
          if (!list.length) continue;
          jobs.push(this._loadSoundFile(ctx, name, list, entry));
        }
        return Promise.all(jobs).then(() => { this._externalReady(); return true; });
      })
      .catch(() => true)
      .then((ok) => {
        this._manifestLoaded = true;
        this._manifestLoading = null;
        return ok;
      });
    return this._manifestLoading;
  }

  _loadSoundFile(ctx, name, list, entry) {
    const tryOne = (i) => {
      if (i >= list.length) return Promise.resolve(false);
      const file = String(list[i] || '').replace(/^\.?\/+/, '');
      if (!file) return tryOne(i + 1);
      return fetch('sounds/' + file)
        .then((res) => { if (!res || !res.ok) throw new Error('missing'); return res.arrayBuffer(); })
        .then((buf) => this._decode(ctx, buf))
        .then((audio) => {
          if (!audio || !audio.length) throw new Error('empty');
          this.sounds[name] = {
            buffer: audio,
            gain: typeof entry.gain === 'number' ? Math.max(0, entry.gain) : 1,
            loop: !!entry.loop,
            fade: typeof entry.fade === 'number' ? Math.max(0, entry.fade) : 0,
            file
          };
          return true;
        })
        .catch(() => tryOne(i + 1));
    };
    return tryOne(0);
  }

  _decode(ctx, data) {
    return new Promise((resolve, reject) => {
      let done = false;
      const ok = (buf) => { if (!done) { done = true; resolve(buf); } };
      const bad = (err) => { if (!done) { done = true; reject(err || new Error('decode')); } };
      try {
        const p = ctx.decodeAudioData(data, ok, bad);
        if (p && typeof p.then === 'function') p.then(ok, bad);
      } catch (err) { bad(err); }
    });
  }

  /* ── MUSIC BEDS (lobby track + in-run bed) ───────────────────────
     sounds.title_music (main_music.mp3) loops on the title screen.
     sounds.menu_news   (menu_news.mp3) is the news report that murmurs under the main menu.
     sounds.ambient     (game_music.mp3) is the in-run bed; it replaces the synth drone.
     Lobby track and in-run bed fade out when collapse_theme starts and return when it stops.
     The menu news bed is not yielded to the collapse score: it is the menu's own layer and keeps
     playing under a held Last Stand score until a run starts or the cold open plays. Master mute,
     master volume, limiter and bulletin ducking apply to all of them. */
  titleMusicActive() { return !!this._titleMusic; }

  _startTitleVoice(fade) {
    if (!this.enabled || this.collapseWanted || this.collapseActive()) return false;
    const snd = this.sounds.title_music;
    if (!snd || !snd.buffer) return false;
    if (this._titleMusic) return true;
    if (this._titleStarting) return false; // playExternal -> _ensureCtx must not re-enter this start
    const f = Math.max(0.05, typeof fade === 'number' ? fade : (snd.fade > 0 ? snd.fade : 1.5));
    this._titleStarting = true;
    let h = null;
    try { h = this.playExternal('title_music', { loop: true, fade: f }); } finally { this._titleStarting = false; }
    if (!h) return false;
    this._titleMusic = h;
    return true;
  }

  // Request the lobby track. Safe before the first gesture: it waits for unlock() or the first audio cue.
  startTitleMusic(opts = {}) {
    this._titleWanted = true;
    if (!this.enabled || this.collapseWanted || this.collapseActive()) return false;
    if (!this.unlocked && !this.ctx) return true;
    const ctx = this._ensureCtx();
    if (!ctx) return false;
    try { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch (err) { /* ignore */ }
    this.loadExternal();
    return this._startTitleVoice(opts.fade);
  }

  stopTitleMusic(fade = 0.7) {
    this._titleWanted = false;
    const h = this._titleMusic;
    this._titleMusic = null;
    if (h) { try { h.stop(Math.max(0.05, fade)); } catch (err) { /* ignore */ } }
  }

  /* ── MENU NEWS BED (menu_news.mp3) ───────────────────────────────
     Loops the uploaded news report quietly under the main menu. Own gain bus with a 110 Hz
     high-pass (keeps speech clear at low level, removes rumble) that feeds master -> limiter but
     NOT the music tap, so the title pictures keep switching on the music's accents only. */
  menuNewsActive() { return !!this._menuNews; }

  _startMenuNewsVoice(fade) {
    if (!this.enabled) return false;
    const snd = this.sounds.menu_news;
    if (!snd || !snd.buffer) return false;
    if (this._menuNews) return true;
    if (this._menuNewsStarting) return false; // playExternal -> _ensureCtx must not re-enter this start
    const f = Math.max(0.05, typeof fade === 'number' ? fade : (snd.fade > 0 ? snd.fade : 2));
    this._menuNewsStarting = true;
    let h = null;
    try {
      let bus = this.master;
      try {
        if (!this._menuNewsHp && this.ctx) {
          const hp = this.ctx.createBiquadFilter();
          hp.type = 'highpass'; hp.frequency.value = 110; hp.Q.value = 0.5;
          hp.connect(this.master);
          this._menuNewsHp = hp;
        }
        if (this._menuNewsHp) bus = this._menuNewsHp;
      } catch (err) { bus = this.master; }
      h = this.playExternal('menu_news', { loop: true, fade: f, bus });
    } finally { this._menuNewsStarting = false; }
    if (!h) return false;
    this._menuNews = h;
    return true;
  }

  // Request the menu news bed. Safe before the first gesture: it waits for unlock() or the first audio cue.
  startMenuNews(opts = {}) {
    this._menuNewsWanted = true;
    if (!this.enabled) return false;
    if (!this.unlocked && !this.ctx) return true;
    const ctx = this._ensureCtx();
    if (!ctx) return false;
    try { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch (err) { /* ignore */ }
    this.loadExternal();
    return this._startMenuNewsVoice(opts.fade);
  }

  stopMenuNews(fade = 0.7) {
    this._menuNewsWanted = false;
    const h = this._menuNews;
    this._menuNews = null;
    if (h) { try { h.stop(Math.max(0.05, fade)); } catch (err) { /* ignore */ } }
  }

  // Fade both music beds out while the collapse score is on air. Wanted flags stay set.
  _yieldBedsToCollapse() {
    if (this._titleMusic) {
      const h = this._titleMusic;
      this._titleMusic = null;
      try { h.stop(1.4); } catch (err) { /* ignore */ }
    }
    if (this._fileAmbient) {
      const h = this._fileAmbient;
      this._fileAmbient = null;
      try { h.stop(1.4); } catch (err) { /* ignore */ }
    }
    this._stopSynthAmbient();
  }

  // Restore the bed for the current screen after the collapse score stops (or was never on air).
  _resumeBeds() {
    if (!this.enabled || this.collapseWanted || this.collapseActive()) return;
    this.loadExternal();
    if (this._titleWanted && this._startTitleVoice(1.2)) return;
    if (this._ambientOn) {
      if (this._startFileAmbient()) return;
      if (!this.ambient && !this._fileAmbient) this.startAmbient();
    }
  }

  _externalReady() {
    // Cold-open news underscore (phase-2, very quiet) waits for its clip if the request came before decode.
    if (this.introNewsWanted && this.enabled && !this.introNews && this.sounds.broadcast2) this._startIntroNewsVoice();
    // A collapse theme requested before its buffer finished decoding starts now (single voice).
    if (this.collapseWanted && this.enabled && !this.collapseSrc && this.sounds.collapse_theme) {
      this.startCollapseTheme({ fade: typeof this._collapsePendingFade === 'number' ? this._collapsePendingFade : 2.5 });
      return;
    }
    // Lobby track and in-run bed start as soon as their files finish decoding.
    if (this._titleWanted && this.enabled && !this._titleMusic) this._startTitleVoice();
    // Menu news bed starts as soon as its report finishes decoding.
    if (this._menuNewsWanted && this.enabled && !this._menuNews) this._startMenuNewsVoice();
    // Anchor voiceover requested while the manifest was still decoding starts now.
    if (this._anchorWanted && this.enabled) {
      const w = this._anchorWanted;
      this._anchorWanted = null;
      const snd = this.sounds[w.name] || this.sounds.anchor_fallback;
      if (snd && snd.buffer) this.playAnchorVoice(w.name, w.opts);
    }
    // An "ambient" file that finishes loading after startAmbient() replaces the synth drone.
    if (this._ambientOn && this.enabled && !this._fileAmbient) this._startFileAmbient();
  }

  _startFileAmbient() {
    if (this.collapseWanted || this.collapseActive()) return false;
    const snd = this.sounds.ambient;
    if (!snd || !snd.buffer) return false;
    if (this._fileAmbient) return true;
    this._stopSynthAmbient();
    this._fileAmbient = this.playExternal('ambient', { loop: true, fade: snd.fade > 0 ? snd.fade : 1.2 });
    if (this._fileAmbient && typeof this._duck === 'number' && this._duck < 1) this._duckAmbience(this._duck);
    return !!this._fileAmbient;
  }

  // True when an external file handled the cue; false lets the synthesized version play.
  _cueFile(name, arg, throttleMs) {
    const snd = this.sounds[name];
    if (!this.enabled || !snd || !snd.buffer) return false;
    if (throttleMs && this.throttle(name, throttleMs)) return true;
    const gain = name === 'alarm' && typeof arg === 'number' && arg > 0 ? arg : 1;
    const h = this.playExternal(name, { loop: false, gain });
    if (h && (name === 'eas_bulletin' || name === 'siren_bulletin')) {
      // File-backed bulletin voice (if uploaded): duck the collapse score, restore when it ends or is cut.
      this._setCollapseDuck(0.22);
      const durMs = (snd.buffer.duration > 0 ? snd.buffer.duration : 2) * 1000;
      const restore = () => {
        if (this._collapseRestoreTimer) { clearTimeout(this._collapseRestoreTimer); this._collapseRestoreTimer = null; }
        if (!this._voiceBus) this._setCollapseDuck(1);
      };
      if (this._collapseRestoreTimer) clearTimeout(this._collapseRestoreTimer);
      this._collapseRestoreTimer = setTimeout(restore, durMs + 120);
      try { h.src.addEventListener('ended', restore); } catch (err) { /* ignore */ }
      const prevStop = h.stop;
      h.stop = (f = 0.08) => { restore(); prevStop(f); };
    }
    return !!h;
  }

  // Play a decoded external sound. Returns a handle { stop(fadeSec) } or null.
  playExternal(name, opts = {}) {
    const snd = this.sounds[name];
    if (!this.enabled || !snd || !snd.buffer) return null;
    const ctx = this._ensureCtx();
    if (!ctx) return null;
    try { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch (err) { /* ignore */ }
    const { loop = snd.loop, gain = 1, fade = 0, delay = 0, rate = 1, bus = null } = opts;
    const src = ctx.createBufferSource();
    src.buffer = snd.buffer;
    src.loop = !!loop;
    if (rate !== 1) src.playbackRate.value = rate;
    const g = ctx.createGain();
    const level = Math.max(0.0001, snd.gain * gain);
    const t0 = ctx.currentTime + Math.max(0, delay);
    g.gain.setValueAtTime(fade > 0 ? 0.0001 : level, t0);
    if (fade > 0) g.gain.linearRampToValueAtTime(level, t0 + fade);
    src.connect(g);
    g.connect(bus || this.master);
    // The lobby track also feeds the analysis tap, so menu pictures change on its accents.
    if (name === 'title_music' && this.musicTap) { try { g.connect(this.musicTap); } catch (err) { /* ignore */ } }
    src.start(t0);
    src.onended = () => { try { g.disconnect(); src.disconnect(); } catch (err) { /* ignore */ } };
    return {
      src,
      gain: g,
      stop: (fadeOut = 0.08) => {
        try {
          const t = ctx.currentTime;
          const cur = Math.max(0.0001, g.gain.value);
          const out = Math.max(0.02, fadeOut);
          g.gain.cancelScheduledValues(t);
          g.gain.setValueAtTime(cur, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + out);
          src.stop(t + out + 0.05);
        } catch (err) { try { src.stop(); } catch (err2) { /* ignore */ } }
      }
    };
  }

  // Named external sound for new effects that are not tied to a synthesized cue.
  sound(name, opts) {
    this.loadExternal();
    return this.playExternal(name, opts);
  }

  _stopSynthAmbient() {
    const ctx = this.ctx;
    const a = this.ambient;
    this.ambient = null;
    if (!ctx || !a) return;
    try {
      const t = ctx.currentTime;
      a.g.gain.cancelScheduledValues(t);
      a.g.gain.setTargetAtTime(0.0001, t, 0.25);
      const stopAt = t + 1.3;
      a.o1.stop(stopAt);
      a.o2.stop(stopAt);
      a.lfo.stop(stopAt);
    } catch (err) { /* ignore */ }
  }

  startAmbient() {
    this._ambientOn = true;
    this.loadExternal();
    const ctx = this.ensure();
    if (!ctx) return;
    if (this._startFileAmbient()) return;
    if (this.ambient) return;
    try {
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lp.type = 'lowpass';
      lp.frequency.value = 135;
      lp.Q.value = 0.7;
      o1.type = 'sine';
      o1.frequency.value = 43.65;
      o2.type = 'triangle';
      o2.frequency.value = 65.41;
      o2.detune.value = 5;
      lfo.type = 'sine';
      lfo.frequency.value = 0.065;
      lfoGain.gain.value = 0.008;
      g.gain.value = 0.0001;
      g.connect(this.master);
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);
      o1.connect(lp);
      o2.connect(lp);
      lp.connect(g);
      o1.start();
      o2.start();
      lfo.start();
      g.gain.setTargetAtTime(0.028, ctx.currentTime, 1.2);
      this.ambient = { g, o1, o2, lfo };
    } catch (err) {
      this.ambient = null;
    }
  }

  stopAmbient() {
    this._ambientOn = false;
    if (this._fileAmbient) {
      try { this._fileAmbient.stop(0.25); } catch (err) { /* ignore */ }
      this._fileAmbient = null;
    }
    this._stopSynthAmbient();
  }

  click() {
    if (!this.enabled) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = performance.now();
    if (now - this.lastUi < 22) return;
    this.lastUi = now;
    this.tone({ freq: 1650, end: 1050, type: 'triangle', dur: 0.028, gain: 0.022 });
    this.tone({ freq: 360, end: 300, type: 'sine', dur: 0.045, gain: 0.024 });
  }

  select() {
    this.tone({ freq: 720, end: 920, type: 'triangle', dur: 0.05, gain: 0.03 });
    this.tone({ freq: 310, type: 'sine', dur: 0.05, gain: 0.018 });
  }

  sonar() {
    if (this.throttle('sonar', 650)) return;
    this.tone({ freq: 960, end: 900, type: 'sine', dur: 0.5, gain: 0.06, attack: 0.008 });
    this.tone({ freq: 1920, end: 1880, type: 'sine', dur: 0.16, gain: 0.012 });
    this.tone({ freq: 960, end: 930, type: 'sine', dur: 0.42, gain: 0.022, delay: 0.25 });
  }

  alarm(scale = 1) {
    if (this.throttle('alarm', 1200)) return;
    const g = 0.046 * scale;
    this.tone({ freq: 112, end: 112, type: 'sawtooth', dur: 0.28, gain: g, attack: 0.02, filter: { type: 'lowpass', freq: 420 } });
    this.tone({ freq: 84, end: 84, type: 'square', dur: 0.3, gain: g * 0.6, attack: 0.02, delay: 0.02, filter: { type: 'lowpass', freq: 280 } });
    this.tone({ freq: 112, end: 104, type: 'sawtooth', dur: 0.36, gain: g, attack: 0.02, delay: 0.34, filter: { type: 'lowpass', freq: 420 } });
  }

  confirm() {
    this.tone({ freq: 520, type: 'sine', dur: 0.07, gain: 0.03 });
    this.tone({ freq: 780, type: 'sine', dur: 0.1, gain: 0.032, delay: 0.075 });
  }

  lock() {
    this.tone({ freq: 220, end: 130, type: 'square', dur: 0.07, gain: 0.024, filter: { type: 'lowpass', freq: 800 } });
    this.tone({ freq: 140, end: 95, type: 'triangle', dur: 0.12, gain: 0.04, delay: 0.06 });
  }

  // Tactile procurement cues: mechanical relay click, stamp thud, radio squelch, low ledger tick.
  relay() {
    if (this.throttle('relay', 160)) return;
    this.noise({ dur: 0.03, gain: 0.038, type: 'highpass', f0: 2800, f1: 1900 });
    this.tone({ freq: 1900, end: 540, type: 'square', dur: 0.028, gain: 0.02, filter: { type: 'bandpass', freq: 1250 } });
    this.tone({ freq: 150, end: 96, type: 'triangle', dur: 0.07, gain: 0.036, delay: 0.03 });
  }

  stamp() {
    if (this.throttle('stamp', 160)) return;
    this.noise({ dur: 0.085, gain: 0.07, type: 'lowpass', f0: 420, f1: 90 });
    this.tone({ freq: 92, end: 42, type: 'sine', dur: 0.16, gain: 0.105, attack: 0.003 });
    this.tone({ freq: 215, end: 125, type: 'triangle', dur: 0.045, gain: 0.038, delay: 0.004 });
  }

  authorize() {
    this.relay();
    this.tone({ freq: 520, type: 'sine', dur: 0.06, gain: 0.026, delay: 0.05 });
    this.stamp();
  }

  squelch() {
    if (this.throttle('squelch', 3500)) return;
    this.noise({ dur: 0.085, gain: 0.03, type: 'bandpass', f0: 2500, f1: 900 });
    this.noise({ dur: 0.05, gain: 0.02, type: 'bandpass', f0: 1200, f1: 2700, delay: 0.11 });
    this.tone({ freq: 1320, end: 880, type: 'sine', dur: 0.055, gain: 0.016, delay: 0.12 });
  }

  ledgerTick() {
    if (this.throttle('ledger', 700)) return;
    this.tone({ freq: 240, end: 178, type: 'triangle', dur: 0.05, gain: 0.036 });
    this.tone({ freq: 640, type: 'square', dur: 0.02, gain: 0.011, delay: 0.012, filter: { type: 'lowpass', freq: 1300 } });
    this.noise({ dur: 0.022, gain: 0.018, type: 'highpass', f0: 3200, f1: 2300, delay: 0.002 });
  }

  spore() {
    this.tone({ freq: 180, end: 420, type: 'sine', dur: 0.3, gain: 0.045 });
    this.noise({ dur: 0.18, gain: 0.025, type: 'bandpass', f0: 350, f1: 900 });
  }

  breach() {
    this.tone({ freq: 300, end: 88, type: 'sawtooth', dur: 0.32, gain: 0.04, filter: { type: 'lowpass', freq: 700 } });
    this.noise({ dur: 0.26, gain: 0.045, type: 'bandpass', f0: 1100, f1: 280 });
  }

  strike() {
    this.noise({ dur: 0.7, gain: 0.085, type: 'lowpass', f0: 950, f1: 70 });
    this.tone({ freq: 96, end: 30, type: 'sine', dur: 0.7, gain: 0.11, attack: 0.006 });
    this.noise({ dur: 0.35, gain: 0.035, type: 'highpass', f0: 1400, f1: 600, delay: 0.02 });
  }

  radio() {
    this.noise({ dur: 0.07, gain: 0.018, type: 'bandpass', f0: 1800, f1: 1200 });
    this.tone({ freq: 880, end: 1320, type: 'sine', dur: 0.09, gain: 0.025, delay: 0.05 });
  }

  start() {
    this.ensure();
    this.tone({ freq: 110, type: 'sawtooth', dur: 0.5, gain: 0.025, attack: 0.05, filter: { type: 'lowpass', freq: 500 } });
    this.tone({ freq: 440, end: 660, type: 'sine', dur: 0.16, gain: 0.04, delay: 0.12 });
    this.tone({ freq: 880, type: 'sine', dur: 0.22, gain: 0.035, delay: 0.28 });
  }

  end(win) {
    const notes = win ? [146.83, 174.61, 220, 293.66] : [220, 329.63, 440, 659.25];
    notes.forEach((f, i) => this.tone({ freq: f, type: 'sine', dur: 1.15, gain: 0.04, delay: i * 0.17, attack: 0.03 }));
    this.tone({ freq: win ? 73.42 : 110, type: 'triangle', dur: 1.5, gain: 0.055, attack: 0.04 });
  }

  anomaly() {
    if (this.throttle('anomaly', 420)) return;
    this.tone({ freq: 880, end: 880, type: 'triangle', dur: 0.09, gain: 0.04 });
    this.tone({ freq: 660, end: 660, type: 'triangle', dur: 0.1, gain: 0.036, delay: 0.11 });
    this.tone({ freq: 990, end: 990, type: 'sine', dur: 0.12, gain: 0.03, delay: 0.22 });
    this.noise({ dur: 0.12, gain: 0.02, type: 'highpass', f0: 1600, f1: 900, delay: 0.02 });
  }

  recon() {
    if (this.throttle('recon', 350)) return;
    this.tone({ freq: 520, end: 1180, type: 'sine', dur: 0.36, gain: 0.042, attack: 0.02 });
    this.tone({ freq: 1180, end: 1180, type: 'sine', dur: 0.14, gain: 0.028, delay: 0.38 });
    this.tone({ freq: 590, end: 590, type: 'sine', dur: 0.2, gain: 0.018, delay: 0.56 });
    this.noise({ dur: 0.38, gain: 0.02, type: 'bandpass', f0: 520, f1: 1900 });
  }

  mutation() {
    if (this.throttle('mutation', 700)) return;
    this.tone({ freq: 170, end: 68, type: 'sawtooth', dur: 0.3, gain: 0.04, filter: { type: 'lowpass', freq: 520 } });
    this.tone({ freq: 230, end: 345, type: 'triangle', dur: 0.24, gain: 0.032, delay: 0.12 });
    this.noise({ dur: 0.22, gain: 0.026, type: 'bandpass', f0: 380, f1: 1050, delay: 0.06 });
  }

  smuggle() {
    if (this.throttle('smuggle', 800)) return;
    this.tone({ freq: 250, end: 175, type: 'triangle', dur: 0.11, gain: 0.03 });
    this.tone({ freq: 210, end: 150, type: 'triangle', dur: 0.13, gain: 0.026, delay: 0.15 });
    this.noise({ dur: 0.16, gain: 0.016, type: 'lowpass', f0: 600, f1: 180, delay: 0.03 });
  }

  outrage() {
    this.tone({ freq: 70, end: 62, type: 'sawtooth', dur: 0.7, gain: 0.055, attack: 0.03, filter: { type: 'lowpass', freq: 240 } });
    this.tone({ freq: 74, end: 66, type: 'sawtooth', dur: 0.66, gain: 0.045, attack: 0.03, delay: 0.02, filter: { type: 'lowpass', freq: 260 } });
    this.noise({ dur: 0.5, gain: 0.035, type: 'lowpass', f0: 520, f1: 90, delay: 0.04 });
  }

  market() {
    if (this.throttle('market', 600)) return;
    this.tone({ freq: 760, end: 420, type: 'sine', dur: 0.1, gain: 0.03 });
    this.tone({ freq: 420, end: 280, type: 'triangle', dur: 0.16, gain: 0.028, delay: 0.11 });
  }

  evac() {
    if (this.throttle('evac', 400)) return;
    this.noise({ dur: 0.36, gain: 0.035, type: 'bandpass', f0: 420, f1: 780 });
    for (let i = 0; i < 5; i++) this.tone({ freq: 240 + i * 34, type: 'square', dur: 0.07, gain: 0.016, delay: i * 0.05, filter: { type: 'lowpass', freq: 900 } });
  }

  jet() {
    if (this.throttle('jet', 350)) return;
    this.noise({ dur: 0.34, gain: 0.05, type: 'highpass', f0: 1900, f1: 420 });
    this.tone({ freq: 1400, end: 260, type: 'sawtooth', dur: 0.3, gain: 0.028, filter: { type: 'lowpass', freq: 1600 } });
  }

  bomber() {
    this.noise({ dur: 0.95, gain: 0.095, type: 'lowpass', f0: 720, f1: 55 });
    this.tone({ freq: 82, end: 24, type: 'sine', dur: 0.9, gain: 0.13, attack: 0.008 });
    this.noise({ dur: 0.5, gain: 0.04, type: 'bandpass', f0: 1300, f1: 280, delay: 0.04 });
  }

  revolt() {
    if (this.throttle('revolt', 500)) return;
    this.tone({ freq: 190, end: 120, type: 'sawtooth', dur: 0.35, gain: 0.04, filter: { type: 'lowpass', freq: 620 } });
    this.noise({ dur: 0.42, gain: 0.045, type: 'bandpass', f0: 900, f1: 260, delay: 0.03 });
    this.tone({ freq: 148, end: 110, type: 'square', dur: 0.22, gain: 0.022, delay: 0.16, filter: { type: 'lowpass', freq: 500 } });
  }
}

/* ── war-room telemetry constants: region groups, port hubs, black swans ── */
export const REGION_GROUPS = ['NORTH AMERICA', 'LATAM', 'EUROPE', 'MENA', 'SUB-SAHARAN AFRICA', 'SOUTH/EAST ASIA', 'OCEANIA'];
const MENA_COUNTRIES = new Set(['Egypt', 'Morocco', 'Algeria', 'Tunisia', 'Libya', 'Israel', 'Iran', 'Iraq', 'Saudi Arabia', 'United Arab Emirates', 'Qatar', 'Kuwait', 'Jordan', 'Lebanon', 'Syria', 'Turkey', 'Yemen', 'Oman', 'Bahrain']);
export function regionGroupOf(c) {
  if (!c) return 'SOUTH/EAST ASIA';
  if (c.region === 'NORTH AMERICA') return 'NORTH AMERICA';
  if (c.region === 'SOUTH AMERICA') return 'LATAM';
  if (c.region === 'EUROPE') return 'EUROPE';
  if (c.region === 'OCEANIA') return 'OCEANIA';
  if (c.region === 'MIDDLE EAST') return 'MENA';
  if (c.region === 'AFRICA') return MENA_COUNTRIES.has(c.country) ? 'MENA' : 'SUB-SAHARAN AFRICA';
  return 'SOUTH/EAST ASIA';
}
const PORT_HUBS = ['new-york', 'los-angeles', 'mexico-city', 'sao-paulo', 'buenos-aires', 'london', 'amsterdam', 'istanbul', 'dubai', 'mumbai', 'singapore', 'hong-kong', 'shanghai', 'tokyo', 'seoul', 'sydney', 'johannesburg', 'lagos', 'cairo'];
const HUB_CITIES = ['london', 'new-york', 'dubai', 'singapore', 'hong-kong', 'tokyo', 'istanbul', 'cairo', 'lagos', 'sao-paulo', 'mexico-city', 'moscow', 'delhi', 'jakarta'];
export const BLACK_SWANS = [
  { key: 'airborne', name: 'AIRBORNE DRIFT', delta: 'TRANSIT VECTOR ODDS +35% // 72H', hours: 72 },
  { key: 'coldchain', name: 'COLD-CHAIN RESILIENCE', delta: 'FOB + SURGE HEAL -30% // CURE SPEED -20% // 72H', hours: 72 },
  { key: 'neuro', name: 'NEURO-PANIC SURGE', delta: 'GLOBAL MORALE -8 // PANIC +12', hours: 48 },
  { key: 'vaccineEscape', name: 'VACCINE ESCAPE', delta: 'VACCINE EFFICACY -50% // CURE SPEED -15% // 96H', hours: 96 }
];

/* ── transient effect presets ────────────────────────────────────── */

export const EFFECT_CFG = {
  seed: { duration: 900, r0: 8, r1: 58, color: '220,98,92', alpha: 0.85 },
  strike: { duration: 1280, r0: 10, r1: 112, color: '232,132,86', alpha: 0.95 },
  breach: { duration: 950, r0: 8, r1: 64, color: '218,168,92', alpha: 0.85 },
  fob: { duration: 900, r0: 8, r1: 50, color: '104,170,224', alpha: 0.8 },
  lock: { duration: 620, r0: 6, r1: 36, color: '130,170,198', alpha: 0.75 },
  who: { duration: 850, r0: 8, r1: 42, color: '100,194,152', alpha: 0.8 },
  lab: { duration: 800, r0: 8, r1: 38, color: '216,176,78', alpha: 0.8 },
  collapse: { duration: 1100, r0: 8, r1: 62, color: '190,110,104', alpha: 0.8 },
  jump: { duration: 720, r0: 4, r1: 34, color: '220,110,96', alpha: 0.75 },
  report: { duration: 1050, r0: 8, r1: 68, color: '118,170,208', alpha: 0.85 },
  recon: { duration: 1300, r0: 12, r1: 108, color: '108,176,226', alpha: 0.85 },
  smuggle: { duration: 820, r0: 6, r1: 46, color: '218,168,92', alpha: 0.8 },
  hq: { duration: 1300, r0: 10, r1: 84, color: '232,196,104', alpha: 0.9 },
  evac: { duration: 950, r0: 8, r1: 54, color: '126,206,176', alpha: 0.85 },
  jet: { duration: 760, r0: 8, r1: 52, color: '170,210,236', alpha: 0.9 },
  bomber: { duration: 1350, r0: 12, r1: 104, color: '244,146,88', alpha: 0.95 },
  revolt: { duration: 1150, r0: 8, r1: 68, color: '236,112,104', alpha: 0.9 },
  refugee: { duration: 980, r0: 6, r1: 44, color: '204,170,120', alpha: 0.75 },
  surge: { duration: 950, r0: 8, r1: 54, color: '112,214,168', alpha: 0.88 },
  orbital: { duration: 1400, r0: 8, r1: 96, color: '118,214,255', alpha: 0.96 },
  aid: { duration: 900, r0: 8, r1: 46, color: '232,196,104', alpha: 0.88 },
  bounty: { duration: 1100, r0: 8, r1: 64, color: '126,224,182', alpha: 0.92 },
  ping: { duration: 880, r0: 4, r1: 32, color: '150,224,238', alpha: 0.86 }
};

/* ── state factory + network ─────────────────────────────────────── */

export function tierFor(id, pop) {
  if (TIER0.has(id)) return 0;
  if (pop >= 8) return 1;
  if (pop >= 4) return 2;
  return 3;
}

export function buildNetwork(cities) {
  const byId = new Map(cities.map(c => [c.id, c]));
  const edges = new Map();
  let seq = 0;

  function add(aId, bId, type, auto = false) {
    if (aId === bId) return;
    const a = byId.get(aId);
    const b = byId.get(bId);
    if (!a || !b) return;
    if (Math.abs(a.lon - b.lon) > 180) return;
    const key = aId < bId ? `${aId}|${bId}` : `${bId}|${aId}`;
    if (edges.has(key)) return;
    const n = seq++;
    edges.set(key, {
      id: n, key, a, b, type, auto,
      distKm: haversineKm(a, b),
      phase: (n * 0.6180339) % 1,
      rate: 0.72 + ((n * 37) % 11) / 36,
      cp: [0, 0]
    });
  }

  ROUTES_AIR.forEach(([a, b]) => add(a, b, 'air'));
  ROUTES_SEA.forEach(([a, b]) => add(a, b, 'sea'));

  // Regional feeder corridors: nearest valid neighbor for each city.
  for (const c of cities) {
    let best = null;
    let bestD = 3300;
    for (const o of cities) {
      if (o === c) continue;
      if (Math.abs(o.lon - c.lon) > 180) continue;
      const d = haversineKm(c, o);
      if (d < bestD) { bestD = d; best = o; }
    }
    if (best) add(c.id, best.id, 'air', true);
  }
  return [...edges.values()];
}

function createInitialState() {
  const countries = [...new Set(CITY_DEFS.map(d => d[2]))];
  const panic = {};
  countries.forEach(name => { panic[name] = 0; });

  const cities = CITY_DEFS.map(([id, name, country, region, lat, lon, pop]) => {
    const lab = LAB_HUBS.includes(id);
    const baseStability = 88 + (hashStr(id) % 9);
    return {
      id, name, country, region, lat, lon, pop,
      tier: tierFor(id, pop),
      baseStability,
      stability: baseStability,
      infected: 0,
      borderLocked: false,
      lockSource: null,
      govtCooldownUntil: 0,
      fob: false,
      lab,
      labOnline: lab,
      collapsed: false,
      reported: false,
      reconUntil: -1,
      lastStrike: -999,
      strikeUntil: -1,
      morale: 84 + (hashStr(id + 'm') % 11),
      baseMorale: 84 + (hashStr(id + 'm') % 11),
      revolt: false,
      grantUntil: -1,
      martialLaw: false,
      bastion: false,
      medicUntil: -1,
      infraUntil: -1,
      lastRefugeeLogH: -999,
      basePos: [0, 0],
      hadCases: false,
      surgeUntil: -1,
      vaccineUntil: -1,
      stimulusUntil: -1,
      sterileUntil: -1,
      evac: false
    };
  });

  const upgrades = {};
  [...PATHOGEN_UPGRADES, ...C2_UPGRADES, ...C2_TECH].forEach(d => { upgrades[d.key] = 0; });
  const governors = GOVERNOR_DEFS.map((g, i) => ({
    region: g.region,
    name: g.name,
    barricades: 0,
    lastBarricadeH: -999,
    nextBarricadeH: START_HOURS + 4,
    nextAidH: START_HOURS + 12 + i * 5
  }));

  const who = WHO_BASES.map((home, i) => ({
    id: `RAPID-0${i + 1}`,
    home,
    location: home,
    from: home,
    target: null,
    status: 'STANDBY',
    departH: START_HOURS,
    arriveH: START_HOURS
  }));

  return {
    started: false,
    ended: false,
    winner: null,
    winReason: null,
    speed: 1,
    lastSpeed: 1,
    role: null,
    soundOn: true,
    // Post-collapse score one-shot latch (per run). Reset on New Match, load/rewind and Admin stabilize.
    hasTriggeredCollapseTheme: false,
    simHours: START_HOURS,
    runSeed: ((Math.floor(Math.random() * 0xffffffff) >>> 0) || 1),
    rngN: 0,
    patientZero: null,
    day: 1,
    dna: 16,
    funds: 260,
    dnaEarned: 0,
    fundsEarned: 0,
    lastDnaGain: 0,
    cure: 0,
    totalInfected: 0,
    totalPop: WORLD_POP,
    hadOutbreak: false,
    hadReportedOutbreak: false,
    totalInfectionsEver: 0,
    dailyNew: 0,
    peakDailyNew: 0,
    peakInfectedPct: 0,
    collapsedCountries: new Set(),
    countries,
    countryCount: countries.length,
    panic,
    globalPanic: 0,
    firstCity: null,
    upgrades,
    cities,
    byId: new Map(cities.map(c => [c.id, c])),
    logs: [],
    logSeq: 0,
    who,
    effects: [],
    floats: [],
    vectors: [],
    // War-room telemetry ring buffer + chaos mechanics.
    history: [],
    nextTelemetryH: START_HOURS + 6,
    r0: 1,
    peakR0: 1,
    supply: { med: 100, food: 100, energy: 100, closedPorts: 0, closedNames: [], flags: { medLag: false, ration: false, blackout: false } },
    nextSupplyH: START_HOURS + 2,
    hubs: [],
    hubNextH: START_HOURS + 16,
    swans: [],
    swanLog: [],
    swansSeen: {},
    swanNextH: START_HOURS + 30,
    modifiers: { airborneUntil: -1, coldchainUntil: -1, vaccineEscapeUntil: -1 },
    ghosts: { spawned: 0, resolved: 0 },
    nextGhostH: START_HOURS + 8,
    rogue: { breakthroughs: 0, smuggleRoutes: 0, disinfo: 0, disinfoUntil: -1, disinfoBoost: 0, lastBreakH: -999, lastSmuggleLogH: -999, nextDisinfoH: START_HOURS + 34 },
    tickVec: { air: 0, sea: 0, land: 0, local: 0, refugee: 0 },
    vecCum: { air: 0, sea: 0, land: 0, local: 0, refugee: 0 },
    vecEvents: { air: 0, sea: 0, land: 0, local: 0, refugee: 0 },
    opsLog: [],
    snapshots: [],
    snapSeq: 0,
    shake: null,
    outrageUntil: -1,
    lastRecon: -999,
    hqCityId: HQ_DEFAULT,
    hqMove: null,
    hqLost: false,
    hqRevoltSince: -1,
    hqAlertInfFor: null,
    commandPoints: 0,
    cpEarned: 0,
    air: {
      helicopter: [-999, -999, -999],
      jet: [-999, -999],
      bomber: [-999]
    },
    mutations: { sprint: 0, hide: 0, burst: 0, frenzy: 0 },
    mutationLevel: 0,
    nextMutationDay: 4,
    nextMutationDna: 45,
    bastionActive: false,
    bastionCities: [],
    governors,
    aidRequests: [],
    aidSeq: 0,
    // Ground squad (4 operators, permadeath), timed ground-sweep mission, samples + armory.
    squad: SQUAD_DEFS.map(d => ({
      ...d, name: d.callsigns[0], callsignIdx: 0, rank: 0, xp: 0, hp: 100, morale: 82,
      status: 'ACTIVE', woundedUntil: -1, missions: 0, kills: 0
    })),
    squadMission: null,
    samples: 0,
    armory: { rifle: 0, shotgun: 0, hmg: 0, sniper: 0, armor: 0 },
    bioLab: 0,
    news: [],
    newsSeq: 0,
    newsEngine: null,
    orbitalReadyH: -1,
    difficulty: 'standard',
    nation: null,
    grids: null,
    comms: {},
    coalition: null,
    forces: null,
    escalation: null,
    broadcast: null,
    settings: { broadcast: 'full' },
    alerts: [],
    alertSeq: 0,
    casualties: 0,
    civilianDeaths: 0,
    economy: { gross: 0, upkeep: 0, marketLoss: 0, net: 0, fobs: 0, lockedFin: 0, lockedFinNames: [], outrageH: 0, gdpLost: 0, gdpLocked: 0, revolts: 0, collapsed: 0 },
    ai: {
      c2: { nextThink: START_HOURS },
      pathogen: { nextThink: START_HOURS + 2, nextSeedH: START_HOURS + 36 },
      gov: { nextThink: START_HOURS + 2 }
    },
    stats: {
      lockdowns: 0, fobsBuilt: 0, strikes: 0, playerUpgrades: 0, aiUpgrades: 0,
      c2Locks: 0, recons: 0, anomalies: 0, aiSeeds: 0, aiStrikes: 0, aiFobs: 0,
      aiLocks: 0, collapses: 0, revolts: 0, refugeeWaves: 0, airSorties: 0,
      helis: 0, jets: 0, bombers: 0, martialLaw: 0, stimuli: 0, hqRelocations: 0, mutations: 0,
      defenseKills: 0, bounties: 0, vaccines: 0, surges: 0, evacs: 0, decommissions: 0,
      orbitalStrikes: 0, aidApproved: 0, aidDenied: 0, govBarricades: 0, eradicated: 0,
      squadOps: 0, sweepKills: 0, vipsEvacuated: 0, samplesCollected: 0, samplesAnalyzed: 0,
      kia: 0, wounded: 0, recruits: 0, grants: 0, arkFlights: 0,
      blackSwans: 0, superspreaders: 0, ghostClusters: 0, collateral: 0
    }
  };
}

/* ── game singleton ──────────────────────────────────────────────── */

export const Game = {
  state: null,
  routes: [],
  audio: new TacticalAudio(),
  news: News, // adaptive news & broadcast engine (news.js) — also reachable from nation.js via G.news
  adminR0: null, // admin drawer growth lock (null = natural growth)
  hooks: {
    onLog: () => {},
    onEnd: () => {}
  },
  _worldPop: WORLD_POP,

  initNewSimulation() {
    this.state = createInitialState();
    this.adminR0 = null;
    this.routes = buildNetwork(this.state.cities);
    this.hooks.onLog({ initial: true });
    this.addLog('SYS', `SIMULATION STANDBY // SELECT FACTION`);
    this.addLog('SYS', `${CITY_DEFS.length} CITIES // ${LAB_HUBS.length} BIOCORP LABS // ${WHO_BASES.length} RAPID TEAMS`);
    return this.state;
  },

  /* ── save compatibility + shared containment helpers ───────────── */

  normalizeLoadedState(S) {
    if (!S) return S;
    if (!S.upgrades) S.upgrades = {};
    for (const d of [...PATHOGEN_UPGRADES, ...C2_UPGRADES, ...C2_TECH]) {
      if (typeof S.upgrades[d.key] !== 'number') S.upgrades[d.key] = 0;
    }
    for (const c of S.cities || []) {
      if (typeof c.hadCases !== 'boolean') c.hadCases = c.infected > 4e-6;
      if (typeof c.surgeUntil !== 'number') c.surgeUntil = -1;
      if (typeof c.vaccineUntil !== 'number') c.vaccineUntil = -1;
      if (typeof c.stimulusUntil !== 'number') c.stimulusUntil = -1;
      if (typeof c.sterileUntil !== 'number') c.sterileUntil = -1;
      if (typeof c.evac !== 'boolean') c.evac = false;
      if (typeof c.grantUntil !== 'number') c.grantUntil = -1;
    }
    if (!S.comms || typeof S.comms !== 'object') S.comms = {};
    if (!('hqMove' in S)) S.hqMove = null;
    if (!S.armory || typeof S.armory !== 'object') S.armory = {};
    for (const g of ARMORY_GEAR) if (typeof S.armory[g.key] !== 'number') S.armory[g.key] = 0;
    if (typeof S.bioLab !== 'number') S.bioLab = 0;
    if (typeof S.samples !== 'number') S.samples = 0;
    if (!Array.isArray(S.squad) || S.squad.length !== SQUAD_DEFS.length) {
      const oldSquad = Array.isArray(S.squad) ? S.squad : [];
      S.squad = SQUAD_DEFS.map((d, i) => {
        const ex = oldSquad.find(m => m && m.slot === d.slot) || oldSquad[i];
        return {
          ...d, ...(ex || {}), id: d.id, slot: d.slot, role: d.role, weapon: d.weapon, callsigns: d.callsigns, desc: d.desc,
          name: (ex && ex.name) || d.callsigns[0], callsignIdx: (ex && ex.callsignIdx) || 0,
          rank: (ex && ex.rank) || 0, xp: (ex && ex.xp) || 0, hp: typeof (ex && ex.hp) === 'number' ? ex.hp : 100,
          morale: typeof (ex && ex.morale) === 'number' ? ex.morale : 82, status: (ex && ex.status) || 'ACTIVE',
          woundedUntil: (ex && typeof ex.woundedUntil === 'number') ? ex.woundedUntil : -1,
          missions: (ex && ex.missions) || 0, kills: (ex && ex.kills) || 0
        };
      });
    }
    if (!('squadMission' in S)) S.squadMission = null;
    if (!Array.isArray(S.aidRequests)) S.aidRequests = [];
    if (!Array.isArray(S.news)) S.news = [];
    if (!Array.isArray(S.floats)) S.floats = [];
    if (!Array.isArray(S.history)) S.history = [];
    if (typeof S.nextTelemetryH !== 'number') S.nextTelemetryH = (S.simHours || START_HOURS) + 6;
    if (typeof S.r0 !== 'number') S.r0 = 1;
    if (typeof S.peakR0 !== 'number') S.peakR0 = S.r0;
    if (!S.supply || typeof S.supply !== 'object') S.supply = { med: 100, food: 100, energy: 100, closedPorts: 0, closedNames: [], flags: { medLag: false, ration: false, blackout: false } };
    if (!S.supply.flags) S.supply.flags = { medLag: false, ration: false, blackout: false };
    if (typeof S.nextSupplyH !== 'number') S.nextSupplyH = (S.simHours || START_HOURS) + 2;
    if (!Array.isArray(S.hubs)) S.hubs = [];
    if (typeof S.hubNextH !== 'number') S.hubNextH = (S.simHours || START_HOURS) + 16;
    if (!Array.isArray(S.swans)) S.swans = [];
    if (!Array.isArray(S.swanLog)) S.swanLog = [];
    if (!S.swansSeen || typeof S.swansSeen !== 'object') S.swansSeen = {};
    if (typeof S.swanNextH !== 'number') S.swanNextH = (S.simHours || START_HOURS) + 30;
    if (!S.modifiers || typeof S.modifiers !== 'object') S.modifiers = { airborneUntil: -1, coldchainUntil: -1, vaccineEscapeUntil: -1 };
    if (!S.ghosts || typeof S.ghosts !== 'object') S.ghosts = { spawned: 0, resolved: 0 };
    if (typeof S.nextGhostH !== 'number') S.nextGhostH = (S.simHours || START_HOURS) + 8;
    if (!S.rogue || typeof S.rogue !== 'object') S.rogue = { breakthroughs: 0, smuggleRoutes: 0, disinfo: 0, disinfoUntil: -1, disinfoBoost: 0, lastBreakH: -999, lastSmuggleLogH: -999, nextDisinfoH: (S.simHours || START_HOURS) + 34 };
    if (typeof S.rogue.nextDisinfoH !== 'number') S.rogue.nextDisinfoH = (S.simHours || START_HOURS) + 34;
    if (!S.tickVec || typeof S.tickVec !== 'object') S.tickVec = { air: 0, sea: 0, land: 0, local: 0, refugee: 0 };
    if (!S.vecCum || typeof S.vecCum !== 'object') S.vecCum = { air: 0, sea: 0, land: 0, local: 0, refugee: 0 };
    if (!S.vecEvents || typeof S.vecEvents !== 'object') S.vecEvents = { air: 0, sea: 0, land: 0, local: 0, refugee: 0 };
    if (!Array.isArray(S.opsLog)) S.opsLog = [];
    if (!Array.isArray(S.snapshots)) S.snapshots = [];
    if (typeof S.snapSeq !== 'number') S.snapSeq = 0;
    for (const c of S.cities || []) { if (typeof c.ghostH !== 'number') c.ghostH = -1; }
    if (typeof S.newsSeq !== 'number') S.newsSeq = S.logSeq || 0;
    if (typeof S.aidSeq !== 'number') S.aidSeq = 0;
    if (typeof S.orbitalReadyH !== 'number') S.orbitalReadyH = -1;
    if (!S.ai) S.ai = {};
    if (!S.ai.gov) S.ai.gov = { nextThink: (S.simHours || START_HOURS) + 2 };
    const st = S.stats || (S.stats = {});
    for (const k of ['bounties', 'vaccines', 'surges', 'evacs', 'decommissions', 'orbitalStrikes', 'aidApproved', 'aidDenied', 'govBarricades', 'eradicated', 'squadOps', 'vipsEvacuated', 'samplesCollected', 'samplesAnalyzed', 'kia', 'wounded', 'recruits', 'grants', 'arkFlights', 'stimuli', 'blackSwans', 'superspreaders', 'ghostClusters', 'collateral']) {
      if (typeof st[k] !== 'number') st[k] = 0;
    }
    this._ensureGovernors(S);
    // National command layer: country, economy, grids, coalition, forces, escalation.
    Nation.normalize(S);
    // Adaptive news engine: drop legacy raw-log ticker items, restore tier state.
    News.normalize(S);
    // Older saves resume with a populated baseline so charts are scrubbable at once.
    if (!S.history.length && S.started && !S.ended) {
      const endH = S.simHours || START_HOURS;
      for (let i = 6; i >= 1; i--) S.history.push(this._telemetrySample(endH - i * 6, Math.max(1, S.day)));
      S.nextTelemetryH = endH + 6;
    }
    return S;
  },

  _ensureGovernors(S = this.state) {
    if (!S) return [];
    const cur = Array.isArray(S.governors) ? S.governors : [];
    const byRegion = new Map(cur.map(g => [g.region, g]));
    S.governors = GOVERNOR_DEFS.map((d, i) => {
      const ex = byRegion.get(d.region);
      if (ex) return { ...ex, name: ex.name || d.name };
      return {
        region: d.region, name: d.name, barricades: 0, lastBarricadeH: -999,
        nextBarricadeH: START_HOURS + 4, nextAidH: START_HOURS + 12 + i * 5
      };
    });
    return S.governors;
  },

  // Local infection growth multiplier per day. Shared by the simulator, WHO dispatch AI and the UI estimate.
  growthMult(c, whoCount = 0) {
    const S = this.state;
    if (!S || !c) return 0;
    const up = S.upgrades;
    const mut = S.mutations || {};
    // Admin R0 lock (admin.js): fixed growth rate matching the requested R0 (~1.6-day generation interval).
    if (typeof this.adminR0 === 'number' && Number.isFinite(this.adminR0)) return Math.log(clamp(this.adminR0, 0.2, 8)) / 1.6;
    let r = 0.86 * (1 + 0.20 * up.vector);
    if (mut.sprint) r *= 1 + 0.12 * mut.sprint;
    if (c.fob) r *= 1 - Math.min(0.72, FOB_GROWTH_BASE + 0.06 * (up.fobScreen || 0) + (up.walls ? 0.06 : 0));
    if (c.labOnline) r *= 0.90;
    if (c.collapsed) r *= 1.12;
    if (c.martialLaw) r *= MARTIAL_SPREAD_MULT;
    if (c.bastion) r *= 0.55;
    if (S.simHours < c.medicUntil) r *= 0.80;
    if (whoCount > 0) r *= Math.pow(0.86, whoCount);
    if (c.borderLocked) r *= 0.88;
    if (S.simHours < c.strikeUntil) r *= 0.60;
    if (S.simHours < c.sterileUntil) r *= STERILE_GROWTH_MULT;
    if (S.simHours < c.surgeUntil) r *= Nation.surgeGrowthMult(S);
    if (up.guard) r *= 0.88;
    if (c.evac) r *= 0.85;
    r *= Nation.growthFactor(S, c);
    return r;
  },

  // Called when a city with active cases is driven back to zero: C2 earns a containment bounty and a morale boost.
  _eradicateCity(c) {
    const S = this.state;
    if (!S || !c || !c.hadCases) return;
    c.hadCases = false;
    c.infected = 0;
    S.stats.eradicated = (S.stats.eradicated || 0) + 1;
    if (S.role !== 'c2') return;
    S.funds += BOUNTY_FUNDS;
    S.fundsEarned += BOUNTY_FUNDS;
    S.stats.bounties = (S.stats.bounties || 0) + 1;
    const nm = c.name.toUpperCase();
    if (c.collapsed) {
      this.addLog('C2', `CONTAINMENT BOUNTY // +$${BOUNTY_FUNDS}M // ZERO ACTIVE CASES`, {});
      return;
    }
    c.morale = Math.min(100, c.morale + 8);
    c.stability = Math.min(c.baseStability, c.stability + 4);
    if (c.reported) {
      this.addLog('C2', `CITY ERADICATED // ${nm} // CONTAINMENT BOUNTY +$${BOUNTY_FUNDS}M // MORALE +8`, { cityId: c.id });
      this.addAlert('bounty', `CITY ERADICATED // ${nm} // +$${BOUNTY_FUNDS}M CONTAINMENT BOUNTY`, { ttlMs: 9000 });
      this.addEffect(c.id, 'bounty');
    } else {
      // Early cluster eliminated below the reporting threshold: still pays the bounty, keeps fog of war intact.
      this.addLog('C2', `CLUSTER ERADICATED // CONTAINMENT BOUNTY +$${BOUNTY_FUNDS}M // MORALE BOOST`, {});
    }
    this.audio.confirm();
  },

  _sweepEradications() {
    const S = this.state;
    if (!S) return;
    for (const c of S.cities) {
      if (c.hadCases && c.infected <= 4e-6) this._eradicateCity(c);
    }
  },

  start(role = null, nationKey = null, diffKey = null) {
    const S = this.state;
    if (!S || S.started) return false;
    if (role === 'pathogen' || role === 'c2') S.role = role;
    if (S.role !== 'pathogen' && S.role !== 'c2') return false;
    S.difficulty = Nation.normalizeDifficulty(diffKey || S.difficulty);
    if (!S.nation) Nation.install(this, S, nationKey);
    S.started = true;
    S.speed = 1;
    S.lastSpeed = 1;
    const dcfg = Nation.difficultyOf(S);
    const isP = S.role === 'pathogen';
    this.addLog('SYS', `EXERCISE LIVE // ${isP ? 'PATHOGEN COMMAND' : 'C2 DIRECTORATE'} // ROLE LOCKED`);
    this.addLog('SYS', `SURVEILLANCE NET ONLINE // ${CITY_DEFS.length} CITIES`);
    this.addLog('SYS', `MAIN HQ ${this.hqCity() ? this.hqCity().name.toUpperCase() : '--'} // AIR WING 3 HELI / 2 JETS / 1 BOMBER // COMMAND POINTS +${HQ_CP_PER_DAY}/D`);
    if (isP) {
      this.addLog('SYS', `AI C2 DIRECTORATE ACTIVE // CHOKE POINTS: DUBAI / SINGAPORE / LONDON / ATLANTA`);
    } else {
      this.addLog('SYS', `AI PATHOGEN ACTIVE // PRE-CRISIS WATCH // NO CONFIRMED CASES`);
      this.addLog('SYS', `FOG OF WAR // REPORTS AT 2% // RECON READY`);
    }
    this.addLog('SYS', `DIFFICULTY // TIER ${dcfg.tier} ${dcfg.name} // ${dcfg.tag} // R0 ×${dcfg.r0.toFixed(2)} // MUTATION ×${dcfg.mutation.toFixed(2)}${dcfg.ironman ? ' // IRONMAN SINGLE SLOT' : ''}`);
    if (S.nation) {
      this.addLog('SYS', `HOME SEAT LOCKED // ${S.nation.name.toUpperCase()} // TREASURY $${Math.round(S.funds)}M // PHASE I // ${Nation.phaseSpanOf(S, 1)}`);
      if (!isP) this.addLog('SYS', `AGENCIES UNCHARTERED // CDC OFFLINE // WHO OFFLINE // CHARTER - PROCURE - STAFF IN COALITION TAB`);
      if (!isP) this.addLog('SYS', `DIPLOMATIC CONSENT // FOREIGN ORDERS LOCKED BELOW RELATION ${dcfg.consentRel || 55} // GRANT - AID - INTEL TO RAISE RELATIONS`);
    }
    if (!Array.isArray(S.history)) S.history = [];
    if (!S.history.length) {
      for (let i = 6; i >= 1; i--) S.history.push(this._telemetrySample(START_HOURS - i * 6, 1));
    }
    S.nextTelemetryH = START_HOURS + 6;
    // Day-01 patient zero: uniform seeded global hub draw (all regions, multi-cluster on NO HOPE).
    if (!isP) this._aiPathogenSeedInitial();
    // Nation AI controllers + difficulty start hooks: STANDBY dormant window, NO HOPE spillover.
    AI.onStart(this, S);
    Nation.onStart(this, S);
    // Adaptive news engine: fresh ring buffer, initial state-driven dispatch on T0:CALM until telemetry says otherwise.
    News.onStart(this);
    this.audio.start();
    this.audio.startAmbient();
    return true;
  },

  addLog(tag, text, opts = {}) {
    const S = this.state;
    if (!S) return;
    const entry = { seq: ++S.logSeq, tag, text, time: formatClock(S.simHours), simHours: S.simHours };
    S.logs.unshift(entry);
    if (S.logs.length > 140) S.logs.length = 140;
    // The world-news ticker is fed only by the adaptive news engine (news.js), never by raw comms logs.
    if (tag !== 'SYS') entry.cityId = opts.cityId || null;
    this.hooks.onLog(entry);
  },

  addEffect(cityId, type, extra = {}) {
    const S = this.state;
    const cfg = EFFECT_CFG[type];
    if (!cfg) return;
    S.effects.push({ cityId, type, start: performance.now(), ...cfg, ...extra });
  },

  // Floating combat-text popup drawn over a city on the tactical map (-$M, -infected, morale...).
  addFloat(cityId, text, opts = {}) {
    const S = this.state;
    if (!S || !cityId || !text) return;
    if (!Array.isArray(S.floats)) S.floats = [];
    S.floats.push({
      cityId,
      text: String(text),
      sub: opts.sub ? String(opts.sub) : '',
      color: opts.color || '232,196,104',
      rise: typeof opts.rise === 'number' ? opts.rise : 30,
      duration: typeof opts.duration === 'number' ? opts.duration : 1700,
      start: performance.now()
    });
    if (S.floats.length > 24) S.floats.splice(0, S.floats.length - 24);
  },

  /* ── after-action ops ledger ───────────────────────────────────── */
  _recordOp(kind, text, cityId = null) {
    const S = this.state;
    if (!S) return;
    if (!Array.isArray(S.opsLog)) S.opsLog = [];
    S.opsLog.unshift({ h: +S.simHours.toFixed(1), d: S.day, kind, text, cityId: cityId || null });
    if (S.opsLog.length > 60) S.opsLog.length = 60;
  },

  /* ── telemetry sampling + R0 + KPI ─────────────────────────────── */
  _telemetrySample(h, d) {
    const S = this.state;
    const totalPop = Math.max(0.001, S.totalPop);
    let quar = 0, collPop = 0, unconf = 0;
    for (const c of S.cities) {
      const known = S.role !== 'c2' || c.reported;
      if (!known) unconf += c.infected;
      if (c.collapsed) collPop += c.pop;
      else if (c.borderLocked || c.martialLaw || c.evac) quar += Math.max(0, c.pop - c.infected);
    }
    const infN = Math.max(0, S.totalInfected);
    const decN = Math.min(Math.max(0, S.casualties), Math.max(0, totalPop - infN));
    const qN = Math.min(quar, Math.max(0, totalPop - infN - decN));
    const miaRaw = S.role === 'c2' ? unconf : collPop;
    const miaN = Math.min(miaRaw, Math.max(0, totalPop - infN - decN - qN));
    const hltN = Math.max(0, totalPop - infN - decN - qN - miaN);
    let econ;
    try { econ = this.economySnapshot(); } catch (err) { econ = { gross: 0, gdpLocked: 0, marketLoss: 0, upkeep: 0, net: 0 }; }
    const tv = S.tickVec || { air: 0, sea: 0, land: 0, local: 0, refugee: 0 };
    const tvSum = tv.air + tv.sea + tv.land + tv.local + tv.refugee;
    const vec = tvSum > 1e-9
      ? [+(tv.air / tvSum).toFixed(3), +(tv.sea / tvSum).toFixed(3), +(tv.land / tvSum).toFixed(3), +(tv.local / tvSum).toFixed(3), +(tv.refugee / tvSum).toFixed(3)]
      : [0.3, 0.2, 0.15, 0.32, 0.03];
    const activeSwan = (S.swans || []).find(w => S.simHours < w.untilH);
    return {
      h: +h.toFixed(2), d: d,
      inf: +(infN / totalPop).toFixed(5),
      conf: +((S.role === 'c2' ? this.confirmedInfected() : infN) / totalPop).toFixed(5),
      rec: +(S.casualties / totalPop).toFixed(5),
      cure: +S.cure.toFixed(2),
      r0: +(S.r0 || 1).toFixed(2),
      hlt: +(hltN / totalPop).toFixed(4),
      q: +(qN / totalPop).toFixed(4),
      dec: +(decN / totalPop).toFixed(4),
      mia: +(miaN / totalPop).toFixed(4),
      mor: +this.globalMorale().toFixed(1),
      cui: +this.civilUnrestIndex().toFixed(1),
      gross: econ.gross, lock: +(econ.gdpLocked + econ.marketLoss).toFixed(2), upkeep: econ.upkeep, net: econ.net, funds: +S.funds.toFixed(1),
      vec, mut: S.mutationLevel || 0, swan: activeSwan ? activeSwan.key : ''
    };
  },

  _computeR0() {
    const S = this.state;
    if (!S) return 1;
    const hist = S.history || [];
    const cur = S.totalInfected || 0;
    if (cur <= 1e-7) return 1;
    const ref = hist.length >= 4 ? hist[hist.length - 4] : hist[0];
    if (!ref) return 1.6;
    const refInf = ref.inf * S.totalPop;
    if (refInf <= 1e-7) return 3.2;
    const dtD = Math.max(0.25, (S.simHours - ref.h) / 24);
    const g = Math.log(Math.max(1e-9, cur) / refInf) / dtD;
    return clamp(Math.exp(g * 1.6), 0.2, 8); // ~1.6-day generation interval
  },

  _recordTelemetry(force = false) {
    const S = this.state;
    if (!S || !S.started) return;
    if (!Array.isArray(S.history)) S.history = [];
    const last = S.history[S.history.length - 1];
    if (last && S.simHours <= last.h + 0.05) S.history.pop();
    else if (force && last && S.simHours - last.h < 0.5) S.history.pop();
    S.r0 = +this._computeR0().toFixed(2);
    S.peakR0 = Math.max(S.peakR0 || 0, S.r0);
    const smp = this._telemetrySample(S.simHours, S.day);
    smp.r0 = S.r0;
    S.history.push(smp);
    while (S.history.length > 96) S.history.shift();
    // One local-transmission event per sampling window that recorded local growth.
    if (S.vecEvents && S.tickVec && S.tickVec.local > 1e-12) S.vecEvents.local = (S.vecEvents.local || 0) + 1;
    S.tickVec = { air: 0, sea: 0, land: 0, local: 0, refugee: 0 };
  },

  telemetryKpis() {
    const S = this.state;
    if (!S) return { velocity: 0, doublingD: null, peakR0: 0, containment: 0, bounties: 0, r0: 1 };
    const h = Array.isArray(S.history) ? S.history : [];
    const last = h[h.length - 1] || null;
    const before = h.length > 1 ? h[h.length - 2] : null;
    const ref = h.length > 4 ? h[h.length - 5] : h[0] || null;
    let velocity = 0;
    if (last && before && last.h > before.h) velocity = ((last.inf - before.inf) * S.totalPop) / (last.h - before.h);
    else velocity = (S.dailyNew || 0) / 24;
    let doublingD = null;
    if (last && ref && last.h > ref.h && last.inf > ref.inf + 1e-7 && last.inf > 0) {
      const dtD = (last.h - ref.h) / 24;
      const g = Math.log(Math.max(1e-9, last.inf) / Math.max(1e-9, ref.inf)) / dtD;
      if (g > 0.001) doublingD = Math.LN2 / g;
    }
    const r0 = S.r0 || 1;
    const containment = clamp((1 - Math.max(0, r0 - 0.25) / 2.75) * 100, 0, 100);
    return { velocity, doublingD, peakR0: S.peakR0 || r0, containment, bounties: S.stats.bounties || 0, r0 };
  },

  // Vector share of transmission events (jumps, refugee seeds, local windows): [air, sea, land, fomite/local, refugee].
  vectorShares() {
    const S = this.state;
    const v = (S && S.vecEvents) || {};
    const a = +v.air || 0, s = +v.sea || 0, l = +v.land || 0, f = +v.local || 0, r = +v.refugee || 0;
    const t = a + s + l + f + r;
    if (t <= 1e-12) return [0.3, 0.2, 0.15, 0.32, 0.03];
    return [a / t, s / t, l / t, f / t, r / t];
  },

  /* ── supply chain cascade + superspreader hubs + ghost clusters ── */
  _updateSupply() {
    const S = this.state;
    if (!S) return;
    if (!S.supply) S.supply = { med: 100, food: 100, energy: 100, closedPorts: 0, closedNames: [], flags: { medLag: false, ration: false, blackout: false } };
    const sup = S.supply;
    if (!sup.flags) sup.flags = { medLag: false, ration: false, blackout: false };
    const closedNames = [];
    let lockedCount = 0, collapsedCount = 0;
    for (const c of S.cities) {
      if (c.collapsed) collapsedCount++;
      if (c.borderLocked) lockedCount++;
      if (PORT_HUBS.includes(c.id) && (c.collapsed || c.borderLocked || c.infected / c.pop > 0.3)) closedNames.push(c.name.toUpperCase());
    }
    const closed = closedNames.length;
    const sc = Nation.difficultyOf(S).supplyCascade;
    const nextMed = clamp(100 - (closed * 11 + collapsedCount * 2.4 + lockedCount * 0.6) * sc, 0, 100);
    const nextFood = clamp(100 - (closed * 8 + (S.globalPanic || 0) * 0.34 + lockedCount * 0.4) * sc, 0, 100);
    const nextEnergy = clamp(100 - (closed * 6.5 + lockedCount * 1.5 + collapsedCount * 2.8) * sc, 0, 100);
    sup.med = Math.round(sup.med + (nextMed - sup.med) * 0.35);
    sup.food = Math.round(sup.food + (nextFood - sup.food) * 0.35);
    sup.energy = Math.round(sup.energy + (nextEnergy - sup.energy) * 0.35);
    sup.closedPorts = closed;
    sup.closedNames = closedNames;
    if (closed > 0 && !sup._closureLogged) {
      sup._closureLogged = true;
      this.addLog('GOV', `PORT / AIR CLOSURE // ${closed} TRANSIT HUBS SHUT // ${closedNames.slice(0, 3).join(' / ')} // SUPPLY CASCADE RISK`, {});
    } else if (closed === 0) sup._closureLogged = false;
    if (!sup.flags.medLag && sup.med < 68) {
      sup.flags.medLag = true;
      this.addLog('GOV', `SUPPLY CASCADE // MEDICAL SUPPLY LAG // MED ${sup.med}% // ${closed} HUB${closed === 1 ? '' : 'S'} CLOSED`, {});
      this.addAlert('med', `MEDICAL SUPPLY LAG // ${sup.med}% // MORALE DRAIN RISING`, { ttlMs: 8000 });
      this._recordTelemetry(true);
    } else if (sup.flags.medLag && sup.med > 78) sup.flags.medLag = false;
    if (!sup.flags.ration && sup.food < 62) {
      sup.flags.ration = true;
      this.addLog('GOV', `SUPPLY CASCADE // FOOD / RATION STRESS // FOOD ${sup.food}% // UNREST +`, {});
      this.addAlert('aid', `RATION STRESS // FOOD ${sup.food}% // CIVIL UNREST RISING`, { ttlMs: 8000 });
      this._recordTelemetry(true);
    } else if (sup.flags.ration && sup.food > 74) sup.flags.ration = false;
    if (!sup.flags.blackout && sup.energy < 48) {
      sup.flags.blackout = true;
      this.addLog('GOV', `SUPPLY CASCADE // ENERGY BLACKOUT // GRID ${sup.energy}% // MORALE + UNREST HIT`, {});
      this.addAlert('med', `GRID BLACKOUT // ENERGY ${sup.energy}% // CIVIL UNREST RISING`, { ttlMs: 8000 });
      this._recordTelemetry(true);
    } else if (sup.flags.blackout && sup.energy > 62) sup.flags.blackout = false;
  },

  _updateHubs() {
    const S = this.state;
    if (!S) return;
    if (!Array.isArray(S.hubs)) S.hubs = [];
    S.hubs = S.hubs.filter(h => h.untilH > S.simHours);
    const cfg = Nation.difficultyOf(S);
    if (S.simHours < (S.hubNextH || 0)) return;
    S.hubNextH = S.simHours + (30 + Math.random() * 22) / cfg.hubs;
    if (S.hubs.length >= cfg.hubMax) return;
    const cand = S.cities
      .filter(c => !c.collapsed && !c.revolt && c.infected / c.pop >= 0.012 && c.pop >= 4 && (S.role !== 'c2' || c.reported) && !S.hubs.some(h => h.cityId === c.id))
      .map(c => ({ c, score: c.pop * (0.6 + c.infected / c.pop) * (HUB_CITIES.includes(c.id) ? 1.8 : 1) }))
      .sort((a, b) => b.score - a.score)[0];
    if (!cand) return;
    const c = cand.c;
    const mult = +((2.4 + Math.random() * 0.8) * cfg.hubMult).toFixed(1);
    S.hubs.push({ cityId: c.id, startH: S.simHours, untilH: S.simHours + 36, mult });
    S.stats.superspreaders = (S.stats.superspreaders || 0) + 1;
    this.addLog('EPI', `SUPERSPREADER HUB // ${c.name.toUpperCase()} // TRANSIT BOTTLENECK // OUTBOUND JUMP ODDS ×${mult} // 36H`, { cityId: c.id });
    this.addAlert('air', `SUPERSPREADER HUB // ${c.name.toUpperCase()} // OUTBOUND VECTORS ×${mult} // 36H`, { ttlMs: 9000 });
    this.addEffect(c.id, 'recon');
    this.addFloat(c.id, 'SUPERSPREADER', { sub: `OUTBOUND JUMP ODDS ×${mult} // 36H`, color: '236,112,104' });
    this.audio.alarm(0.5);
    this._recordTelemetry(true);
  },

  _updateGhosts() {
    const S = this.state;
    if (!S || S.role !== 'c2') return;
    // Slow-burn pre-crisis: the tier sets the first day hidden clusters can appear (STANDARD: Day 06).
    const cfg = Nation.difficultyOf(S);
    if ((S.day || 1) < cfg.ghostMinDay) return;
    if (S.simHours < (S.nextGhostH || 0)) return;
    S.nextGhostH = S.simHours + (13 + Math.random() * 9) / cfg.ghosts;
    if (!S.ghosts) S.ghosts = { spawned: 0, resolved: 0 };
    if (S.ghosts.spawned - S.ghosts.resolved >= cfg.ghostMax) return;
    const cands = S.cities.filter(c => !c.reported && !c.collapsed && c.infected > 1e-6 && c.infected / c.pop < 0.02 && !(c.ghostH > 0));
    if (!cands.length) return;
    const c = cands[Math.floor(Math.random() * cands.length)];
    const room = c.pop - c.infected;
    const addAmt = Math.min(room, c.pop * (0.0018 + Math.random() * 0.0022));
    if (addAmt <= 1e-6) return;
    c.infected += addAmt;
    c.hadCases = true;
    c.ghostH = S.simHours;
    S.dailyNew += addAmt;
    S.totalInfectionsEver += addAmt;
    S.hadOutbreak = true;
    S.ghosts.spawned++;
    this.addLog('SYS', `UNCONFIRMED CLUSTER SIGNATURE // FOG OF WAR // RUN RECON OR HELI SWEEP`);
  },

  _resolveGhost(c, via = 'RECON') {
    const S = this.state;
    if (!S || !c || !(c.ghostH > 0)) return false;
    c.ghostH = -1;
    if (!S.ghosts) S.ghosts = { spawned: 0, resolved: 0 };
    S.ghosts.resolved++;
    S.stats.ghostClusters = (S.stats.ghostClusters || 0) + 1;
    if (!c.reported) { c.reported = true; S.hadReportedOutbreak = true; }
    const cases = formatCount(c.infected * 1e6);
    this.addLog('EPI', `GHOST CLUSTER CONFIRMED // ${c.name.toUpperCase()} // ${cases} HIDDEN CASES EXPOSED BY ${via}`, { cityId: c.id });
    this.addAlert('med', `GHOST CLUSTER CONFIRMED // ${c.name.toUpperCase()} // ${cases} HIDDEN CASES`, { ttlMs: 8500 });
    this.addEffect(c.id, 'report');
    this.addFloat(c.id, 'GHOST CLUSTER', { sub: `${cases} HIDDEN CASES // ${via}`, color: '246,200,90' });
    this.audio.sonar();
    this._recordTelemetry(true);
    return true;
  },

  /* ── black-swan mutations + BioCorp / rogue actors ─────────────── */
  _applyBlackSwan(def) {
    const S = this.state;
    const h = S.simHours;
    if (!S.modifiers) S.modifiers = { airborneUntil: -1, coldchainUntil: -1, vaccineEscapeUntil: -1 };
    if (def.key === 'airborne') S.modifiers.airborneUntil = h + 72;
    else if (def.key === 'coldchain') S.modifiers.coldchainUntil = h + 72;
    else if (def.key === 'vaccineEscape') S.modifiers.vaccineEscapeUntil = h + 96;
    else if (def.key === 'neuro') {
      for (const c of S.cities) if (!c.collapsed) c.morale = Math.max(0, c.morale - 8);
      S.globalPanic = Math.min(100, (S.globalPanic || 0) + 12);
    }
    if (!Array.isArray(S.swans)) S.swans = [];
    S.swans.push({ key: def.key, name: def.name, startH: h, untilH: h + (def.hours || 72) });
    if (!Array.isArray(S.swanLog)) S.swanLog = [];
    S.swanLog.unshift({ key: def.key, name: def.name, delta: def.delta, h: +h.toFixed(1), d: S.day });
    if (S.swanLog.length > 12) S.swanLog.length = 12;
    if (!S.swansSeen) S.swansSeen = {};
    S.swansSeen[def.key] = (S.swansSeen[def.key] || 0) + 1;
    S.stats.blackSwans = (S.stats.blackSwans || 0) + 1;
    this.addLog('LAB', `BLACK-SWAN MUTATION // ${def.name} // ${def.delta}`, {});
    this.addAlert('mutation', `BLACK-SWAN MUTATION // ${def.name} // ${def.delta}`, { ttlMs: 12000 });
    this.audio.mutation();
    this.triggerShake(5, 0.34);
    this._recordTelemetry(true);
  },

  _updateBlackSwans() {
    const S = this.state;
    if (!S) return;
    S.swans = (S.swans || []).filter(w => w.untilH > S.simHours);
    if (!this.mutationVisible()) return;
    const cfg = Nation.difficultyOf(S);
    if (S.simHours < (S.swanNextH || 0)) return;
    S.swanNextH = S.simHours + (34 + Math.random() * 26) / cfg.swanRate;
    const pool = BLACK_SWANS.filter(d => (S.swansSeen[d.key] || 0) < 2);
    if (!pool.length) return;
    const fresh = pool.filter(d => !S.swansSeen[d.key]);
    // Biased tiers (BLACKOUT / NO HOPE) draw from the weighted pool even on first sight.
    const biased = cfg.swanBias && Object.keys(cfg.swanBias).length > 0;
    const pickPool = biased ? pool : (fresh.length ? fresh : pool);
    const wts = pickPool.map(d => Math.max(0.05, 1 + ((cfg.swanBias && cfg.swanBias[d.key]) || 0)));
    let roll = Math.random() * wts.reduce((a, b) => a + b, 0);
    let pick = pickPool[pickPool.length - 1];
    for (let i = 0; i < pickPool.length; i++) { roll -= wts[i]; if (roll <= 0) { pick = pickPool[i]; break; } }
    this._applyBlackSwan(pick);
  },

  _rogueDaily() {
    const S = this.state;
    const rg = S && S.rogue;
    if (!rg) return;
    const h = S.simHours;
    if (S.cities.some(c => c.labOnline) && h - (rg.lastBreakH == null ? -999 : rg.lastBreakH) >= 34 && Math.random() < 0.55) {
      rg.lastBreakH = h;
      rg.breakthroughs = (rg.breakthroughs || 0) + 1;
      const boost = +(1.2 + Math.random() * 1.6).toFixed(1);
      S.cure = Math.min(100, S.cure + boost);
      this.addLog('CORP', `BIOCORP BREAKTHROUGH // PRIVATE LAB SEQUENCING // CURE +${boost}%`, {});
      this._recordTelemetry(true);
    }
    if (S.role === 'c2' && S.hadReportedOutbreak && h >= (rg.nextDisinfoH || 0)) {
      rg.nextDisinfoH = h + 40 + Math.random() * 22;
      rg.disinfo = (rg.disinfo || 0) + 1;
      rg.disinfoUntil = h + 48;
      rg.disinfoBoost = Math.round(9 + Math.random() * 7);
      this.addLog('GOV', `DISINFORMATION CAMPAIGN // CIVIL UNREST +${rg.disinfoBoost} (ARTIFICIAL) // 48H`, {});
      this.addAlert('aid', `DISINFORMATION CAMPAIGN // UNREST INDEX INFLATED +${rg.disinfoBoost}`, { ttlMs: 8500 });
      this._recordTelemetry(true);
    }
  },

  /* ── regional threat matrix + snapshot dossier ─────────────────── */
  regionStats() {
    const S = this.state;
    if (!S) return [];
    const acc = new Map();
    for (const key of REGION_GROUPS) acc.set(key, { key, pop: 0, infected: 0, confirmed: 0, moraleW: 0, locked: 0, fob: 0, collapsed: 0 });
    for (const c of S.cities) {
      const a = acc.get(regionGroupOf(c));
      if (!a) continue;
      const vis = S.role !== 'c2' || c.reported;
      const inf = vis ? c.infected : 0;
      a.pop += c.pop;
      a.infected += inf;
      if (c.reported) a.confirmed += c.infected;
      if (!c.collapsed) a.moraleW += c.morale * c.pop;
      if (c.borderLocked || c.martialLaw) a.locked += c.pop;
      if (c.fob) a.fob += c.pop;
      if (c.collapsed) a.collapsed += c.pop;
    }
    return REGION_GROUPS.map(key => {
      const a = acc.get(key);
      const pop = Math.max(0.001, a.pop);
      return {
        key, name: key, pop: a.pop, infected: a.infected, confirmed: a.confirmed,
        infPct: (a.infected / pop) * 100, morale: a.moraleW / pop,
        lockShare: (a.locked / pop) * 100, fobShare: (a.fob / pop) * 100, collapsedShare: (a.collapsed / pop) * 100
      };
    });
  },

  logSnapshot() {
    const S = this.state;
    if (!S || !S.started) return null;
    S.snapSeq = (S.snapSeq || 0) + 1;
    const k = this.telemetryKpis();
    const frame = {
      id: S.snapSeq, at: new Date().toISOString(), day: S.day, h: +S.simHours.toFixed(1), role: S.role,
      difficulty: S.difficulty || 'standard', difficultyTag: Nation.difficultyOf(S).tag, difficultyName: Nation.difficultyOf(S).name, difficultyTier: Nation.difficultyOf(S).tier,
      r0: +(S.r0 || 1).toFixed(2), peakR0: +(S.peakR0 || 1).toFixed(2),
      infected: +(Math.max(0, S.totalInfected) / Math.max(0.001, S.totalPop)).toFixed(5),
      confirmed: +(this.confirmedInfected() / Math.max(0.001, S.totalPop)).toFixed(5), cure: +S.cure.toFixed(1),
      casualties: +(Math.max(0, S.casualties) / Math.max(0.001, S.totalPop)).toFixed(5), funds: +S.funds.toFixed(1), morale: +this.globalMorale().toFixed(1), unrest: +this.civilUnrestIndex().toFixed(1),
      kpis: { velocity: +k.velocity.toFixed(1), doublingD: k.doublingD == null ? null : +k.doublingD.toFixed(2), containment: +k.containment.toFixed(1), bounties: k.bounties },
      regions: this.regionStats().map(r => ({ key: r.key, infPct: +r.infPct.toFixed(2), morale: +r.morale.toFixed(1), lock: +r.lockShare.toFixed(1), fob: +r.fobShare.toFixed(1) })),
      supply: S.supply ? { med: S.supply.med, food: S.supply.food, energy: S.supply.energy, closedPorts: S.supply.closedPorts } : null,
      stats: { ...S.stats }, blackSwans: (S.swanLog || []).slice(0, 5), sample: (S.history || [])[S.history.length - 1] || null
    };
    if (!Array.isArray(S.snapshots)) S.snapshots = [];
    S.snapshots.unshift(frame);
    if (S.snapshots.length > 12) S.snapshots.length = 12;
    return frame;
  },

  snapshotText(f) {
    if (!f) return '';
    const pct = v => (v * 100).toFixed(2) + '%';
    const lines = [
      `GLOBAL C2 // TELEMETRY SNAPSHOT #${f.id} // ${f.at}`,
      `DAY ${String(f.day).padStart(2, '0')} // T+${f.h}H // ROLE ${f.role === 'c2' ? 'C2 DIRECTOR' : 'PATHOGEN STRAIN'}`,
      `DIFFICULTY // TIER ${f.difficultyTier || 2} ${f.difficultyName || 'STANDARD'} ${f.difficultyTag || '[STD]'}`,
      `INFECTED ${pct(f.infected)} // CONFIRMED ${pct(f.confirmed)} // CURE ${f.cure}% // R0 ${f.r0} (PEAK ${f.peakR0})`,
      `CASUALTIES ${pct(f.casualties)} // MORALE ${f.morale}% // UNREST ${f.unrest}% // FUNDS $${f.funds}M`,
      `KPI: VELOCITY ${f.kpis.velocity}/H // DOUBLING ${f.kpis.doublingD == null ? '--' : f.kpis.doublingD + 'D'} // CONTAINMENT ${f.kpis.containment}% // BOUNTIES ${f.kpis.bounties}`,
      `SUPPLY: MED ${f.supply ? f.supply.med : '--'}% // FOOD ${f.supply ? f.supply.food : '--'}% // ENERGY ${f.supply ? f.supply.energy : '--'}% // CLOSED PORTS ${f.supply ? f.supply.closedPorts : 0}`,
      `BLACK SWANS: ${f.blackSwans && f.blackSwans.length ? f.blackSwans.map(b => `${b.name} (D${b.d})`).join(', ') : 'NONE'}`,
      `REGIONS: ${(f.regions || []).map(r => `${r.key} ${r.infPct}% INF / ${r.morale}% MOR`).join(' | ')}`
    ];
    return lines.join('\n');
  },

  triggerShake(amp, duration) {
    const S = this.state;
    const now = performance.now();
    let current = 0;
    if (S.shake) {
      const k = (now - S.shake.start) / S.shake.duration;
      if (k < 1) current = S.shake.amp * (1 - k);
    }
    if (amp >= current) S.shake = { amp, duration, start: now };
  },

  seedCity(city, amount, opts = {}) {
    const S = this.state;
    const wasNewCountry = !S.cities.some(c => c.infected > 1e-9 && c.country === city.country);
    const remaining = Math.max(0, city.pop - city.infected);
    const add = Math.min(remaining, Math.max(0, amount));
    if (add <= 1e-9) return 0;
    city.infected += add;
    city.hadCases = true;
    S.dailyNew += add;
    S.hadOutbreak = true;
    S.totalInfectionsEver += add;
    if (!S.firstCity) S.firstCity = city.id;
    if (wasNewCountry && opts.sonar !== false) this.audio.sonar();
    return add;
  },

  recomputeTotals() {
    const S = this.state;
    let total = 0;
    for (const c of S.cities) {
      if (!Number.isFinite(c.infected) || c.infected < 4e-6) c.infected = 0;
      if (c.infected > c.pop) c.infected = c.pop;
      total += c.infected;
    }
    S.totalInfected = total;
    return total;
  },

  setSpeed(n) {
    const S = this.state;
    if (!S || S.ended) return;
    if (n === 0) {
      if (S.speed !== 0) {
        S.lastSpeed = S.speed || 1;
        S.speed = 0;
      }
    } else {
      const v = clamp(Math.round(n), 1, 3);
      S.speed = v;
      S.lastSpeed = v;
    }
  },

  togglePause() {
    const S = this.state;
    if (!S || !S.started || S.ended) return;
    this.setSpeed(S.speed === 0 ? (S.lastSpeed || 1) : 0);
  },

  setSound(on) {
    const S = this.state;
    if (S) S.soundOn = on;
    this.audio.setEnabled(on);
    if (on) this.audio.confirm();
  },

  /* ── fog of war + shared intel helpers ─────────────────────────── */

  isCityVisible(city) {
    const S = this.state;
    if (!S || !city) return false;
    // Comms blackout: a dark country emits no live telemetry. A recon overflight window (~10 s at 1X)
    // temporarily reveals live telemetry for the whole country without restoring comms.
    const rec = this.commsOf(city.country);
    if (rec.state === 'BLACKOUT') {
      if (rec.reconUntilH > S.simHours) return true;
      return false;
    }
    return S.role !== 'c2' || !!city.reported;
  },

  /* ── comms blackout helpers (state lives in S.comms, driven by AI.thinkCountry on the sim tick) ── */
  commsOf(country) {
    const S = this.state;
    const rec = S && S.comms ? S.comms[country] : null;
    return rec || { state: 'ONLINE', sinceH: null, lastPingH: null, lastKnown: null, reconUntilH: -1 };
  },

  commsBlackout(country) {
    return this.commsOf(country).state === 'BLACKOUT';
  },

  isCommsDark(country) {
    const rec = this.commsOf(country);
    if (rec.state !== 'BLACKOUT') return false;
    const S = this.state;
    return !(rec.reconUntilH > (S ? S.simHours : 0));
  },

  isCommsRecon(country) {
    const rec = this.commsOf(country);
    const S = this.state;
    return rec.state === 'BLACKOUT' && rec.reconUntilH > (S ? S.simHours : 0);
  },

  commsPingText(country) {
    const rec = this.commsOf(country);
    const h = rec.lastPingH;
    if (typeof h !== 'number' || !isFinite(h)) return 'LAST PING // --';
    const d = Math.floor(h / 24) + 1, hh = Math.floor(h % 24), mm = Math.floor((h % 1) * 60);
    return `LAST PING // D${String(d).padStart(2, '0')} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  },

  confirmedInfected() {
    const S = this.state;
    if (!S) return 0;
    if (S.role !== 'c2') return S.totalInfected;
    let total = 0;
    for (const c of S.cities) if (c.reported) total += c.infected;
    return total;
  },

  hasConfirmedOutbreak() {
    const S = this.state;
    if (!S) return false;
    if (S.role !== 'c2') return S.hadOutbreak;
    return S.cities.some(c => c.reported && c.infected > 4e-6);
  },

  panicFor(country) {
    const S = this.state;
    return S && S.panic ? (S.panic[country] || 0) : 0;
  },

  avgPanic() {
    const S = this.state;
    if (!S) return 0;
    let sum = 0;
    for (const name of S.countries) sum += S.panic[name] || 0;
    return S.countries.length ? sum / S.countries.length : 0;
  },

  cityGDP(c) {
    const S = this.state;
    if (!c || c.collapsed || c.revolt) return 0;
    let g = GDP_COEF * c.pop * (0.45 + 0.55 * clamp(c.stability / 100, 0, 1));
    if (c.labOnline) g *= 1.12;
    if (c.borderLocked) g *= LOCKED_GDP_MULT;
    if (c.martialLaw) g *= 0.82;
    if (c.evac) g *= 0.85;
    if (S && S.simHours < c.infraUntil) g *= 0.35;
    if (c.bastion) g *= 1.08;
    if (S && S.upgrades && S.upgrades.industry) g *= 1.45;
    return g;
  },

  economySnapshot() {
    const S = this.state;
    const empty = { gross: 0, upkeep: 0, marketLoss: 0, net: 0, fobs: 0, lockedFin: 0, lockedFinNames: [], outrageH: 0, gdpLost: 0, gdpLocked: 0, revolts: 0, collapsed: 0, labBonus: 0 };
    if (!S) return empty;
    const fobCount = S.cities.filter(c => c.fob).length;
    const lockedHubs = S.cities.filter(c => c.borderLocked && c.lockSource === 'C2' && FINANCIAL_HUBS.includes(c.id));
    let gross = 0, gdpLost = 0, gdpLocked = 0, revolts = 0, collapsed = 0, labBonus = 0;
    for (const c of S.cities) {
      const ideal = GDP_COEF * c.pop;
      if (c.collapsed) { collapsed++; gdpLost += ideal; continue; }
      if (c.revolt) { revolts++; gdpLost += ideal; continue; }
      const g = this.cityGDP(c);
      gross += g;
      if (c.labOnline) labBonus += g - g / 1.12;
      const cut = Math.max(0, ideal - g);
      if (c.borderLocked) gdpLocked += cut;
      else gdpLost += cut;
    }
    const upkeep = fobCount * FOB_UPKEEP * (S.upgrades.industry ? 0.7 : 1);
    const marketLoss = lockedHubs.length * FIN_LOCK_PENALTY;
    return {
      gross: +gross.toFixed(2),
      upkeep: +upkeep.toFixed(2),
      marketLoss: +marketLoss.toFixed(2),
      net: +(gross - upkeep - marketLoss).toFixed(2),
      fobs: fobCount,
      lockedFin: lockedHubs.length,
      lockedFinNames: lockedHubs.map(c => c.name.toUpperCase()),
      outrageH: Math.max(0, S.outrageUntil - S.simHours),
      gdpLost: +gdpLost.toFixed(2),
      gdpLocked: +gdpLocked.toFixed(2),
      revolts,
      collapsed,
      labBonus: +labBonus.toFixed(2)
    };
  },

  /* ── command HQ ────────────────────────────────────────────────── */

  hqCity() {
    const S = this.state;
    return S ? (S.byId.get(S.hqCityId) || null) : null;
  },

  hqOperational() {
    const S = this.state;
    if (!S || S.hqLost) return false;
    const h = this.hqCity();
    if (S.upgrades && S.upgrades.bunker) return !!h;
    return !!h && !h.collapsed && !h.revolt;
  },

  hqAlertReason() {
    const S = this.state;
    if (!S || S.hqLost) return null;
    if (S.upgrades && S.upgrades.bunker) return null;
    const h = this.hqCity();
    if (!h) return null;
    if (h.collapsed) return 'COLLAPSED';
    if (h.revolt) return 'REVOLT';
    if (h.infected / h.pop > HQ_INFECTION_ALERT) return 'INFECTION';
    return null;
  },

  hqAlertActive() { return !!this.hqAlertReason(); },

  militaryMult() { return this.state && this.state.hqLost ? HQ_FALL_MULT : 1; },

  airCooldownMult() {
    const S = this.state;
    if (!S) return 1;
    if (S.hqLost) return 1.25;
    return this.hqOperational() ? HQ_AIR_COOLDOWN_MULT : 1;
  },

  reconCooldownH() { return RECON_COOLDOWN_H * (this.hqOperational() ? HQ_RECON_COOLDOWN_MULT : 1); },

  arkFlightHours(from, to) {
    if (!from || !to) return ARK_FLIGHT_MIN_H;
    return clamp(haversineKm(from, to) / ARK_FLIGHT_SPEED, ARK_FLIGHT_MIN_H, ARK_FLIGHT_MAX_H);
  },

  // Command-ark radar ring: early-warning recon + faster air turnarounds inside HQ_RING_KM of the Main HQ.
  hqCovers(city) {
    const S = this.state;
    if (!S || !city || S.hqLost) return false;
    const hq = this.hqCity();
    if (!hq || !this.hqOperational()) return false;
    return haversineKm(hq, city) <= HQ_RING_KM;
  },

  _updateArkFlight() {
    const S = this.state;
    if (!S || !S.hqMove) return;
    const mv = S.hqMove;
    const to = S.byId.get(mv.toId);
    const fromName = (S.byId.get(mv.fromId) || {}).name || '--';
    if (!to || to.collapsed || to.revolt) {
      S.hqMove = null;
      this.addLog('C2', `COMMAND ARK DIVERTED // ${to ? to.name.toUpperCase() + ' UNSAFE' : 'TARGET LOST'} // HQ REMAINS ${fromName.toUpperCase()}`);
      this.addAlert('hq', `ARK FLIGHT ABORTED // ${to ? to.name.toUpperCase() + ' UNSAFE' : 'TARGET LOST'} // HQ REMAINS ${fromName.toUpperCase()}`, { ttlMs: 9000 });
      this.audio.alarm(0.7);
      return;
    }
    if (S.simHours < mv.arriveH) return;
    const oldHq = S.byId.get(S.hqCityId);
    S.hqCityId = to.id;
    S.hqMove = null;
    S.hqRevoltSince = -1;
    S.hqAlertInfFor = null;
    S.stats.hqRelocations++;
    S.stats.arkFlights = (S.stats.arkFlights || 0) + 1;
    to.morale = Math.min(100, to.morale + 8);
    S.alerts = S.alerts.filter(a => a.kind !== 'hq');
    this.addLog('C2', `COMMAND ARK ARRIVED // MAIN HQ ${oldHq ? oldHq.name.toUpperCase() : '--'} > ${to.name.toUpperCase()} // RADAR RINGS SHIFTED // AIR COOLDOWN ×${HQ_AIR_COOLDOWN_MULT}`, { cityId: to.id });
    this.addAlert('hq', `MAIN HQ RELOCATED // ${to.name.toUpperCase()} // COMMAND ARK ONLINE // RADAR COVER ACTIVE`, { ttlMs: 9000 });
    this.addEffect(to.id, 'hq');
    this.audio.confirm();
  },

  /* ── air wing readiness ────────────────────────────────────────── */

  airCooldownH(type) {
    const def = AIR_TYPES[type];
    if (!def) return 0;
    let h = def.cooldownH * this.airCooldownMult();
    if (this.state && this.state.upgrades.drones) h *= 0.6;
    return h;
  },

  airState(type) {
    const S = this.state;
    const def = AIR_TYPES[type];
    if (!S || !def) return { ready: 0, max: 0, nextH: 0, busy: 0, cooldownH: 0 };
    const arr = S.air[type] || [];
    let ready = 0, nextH = Infinity;
    for (const t of arr) {
      if (t <= S.simHours) ready++;
      else nextH = Math.min(nextH, t - S.simHours);
    }
    return {
      ready, max: def.max, busy: def.max - ready,
      nextH: ready === def.max ? 0 : Math.max(0, nextH),
      cooldownH: this.airCooldownH(type)
    };
  },

  airReadiness() {
    let ready = 0, max = 0;
    for (const t of AIR_ORDER) { const st = this.airState(t); ready += st.ready; max += st.max; }
    return { ready, max, pct: max ? (ready / max) * 100 : 0 };
  },

  /* ── alerts, morale, defense, mutations, telemetry ─────────────── */

  addAlert(kind, text, opts = {}) {
    const S = this.state;
    if (!S) return;
    const now = performance.now();
    const persistent = !!opts.persistent;
    const ttlMs = opts.ttlMs || 9000;
    const dup = S.alerts.find(a => a.kind === kind && a.text === text && (a.persistent || now < a.expiresAt));
    if (dup) return;
    S.alerts.unshift({ id: ++S.alertSeq, kind, text, persistent, created: now, expiresAt: persistent ? Infinity : now + ttlMs });
    if (S.alerts.length > 6) S.alerts.length = 6;
  },

  dismissAlert(id) {
    const S = this.state;
    if (!S) return;
    S.alerts = S.alerts.filter(a => a.id !== id);
  },

  mutationVisible() {
    const S = this.state;
    return !!S && (S.role !== 'c2' || S.hadReportedOutbreak);
  },

  defensePower(c) {
    const S = this.state;
    if (!S || !c || c.collapsed) return 0;
    let d = 12 + Math.sqrt(Math.max(0.1, c.pop)) * 4.2;
    if (c.fob) d += 20;
    if (c.bastion) d += 45;
    if (S.hqCityId === c.id && this.hqOperational()) d += 8;
    if (c.martialLaw) d *= 2;
    if (S.upgrades && S.upgrades.guard) d *= 1.2;
    d *= this.militaryMult();
    if (c.revolt) d *= 0.2;
    if (c.infected / c.pop > 0.6) d *= 0.65;
    d = (d + Nation.defenseFlatFor(S, c)) * Nation.defenseMultFor(S, c);
    return clamp(d, 0, 150);
  },

  globalMorale() {
    const S = this.state;
    if (!S) return 0;
    let w = 0, sum = 0;
    for (const c of S.cities) {
      const p = Math.max(0.05, c.pop);
      sum += (c.collapsed ? 0 : Math.max(0, c.morale)) * p;
      w += p;
    }
    return w > 0 ? sum / w : 0;
  },

  civilUnrestIndex() {
    const S = this.state;
    if (!S) return 0;
    let popAll = 0, revoltingPop = 0;
    for (const c of S.cities) { popAll += c.pop; if (c.revolt) revoltingPop += c.pop; }
    const sup = S.supply || { med: 100, food: 100, energy: 100 };
    const stress = (Math.max(0, (72 - sup.food) * 0.09) + Math.max(0, (60 - sup.energy) * 0.08) + Math.max(0, (60 - sup.med) * 0.05)) * Nation.difficultyOf(S).unrest;
    const base = clamp((100 - this.globalMorale()) + (popAll > 0 ? (revoltingPop / popAll) * 25 : 0) + stress, 0, 100);
    const rg = S.rogue;
    const fake = rg && S.simHours < rg.disinfoUntil ? (rg.disinfoBoost || 0) : 0;
    return clamp(base + fake - Nation.unrestRelief(S), 0, 100);
  },
  civilUnrestBase() {
    const S = this.state;
    if (!S) return 0;
    const rg = S.rogue;
    const fake = rg && S.simHours < rg.disinfoUntil ? (rg.disinfoBoost || 0) : 0;
    return clamp(this.civilUnrestIndex() - fake, 0, 100);
  },

  cureVelocity() {
    const S = this.state;
    if (!S) return 0;
    const up = S.upgrades;
    const total = S.totalInfected;
    const cureVisible = S.role !== 'c2' || S.hadReportedOutbreak;
    if (total <= 0 || !cureVisible) return 0;
    const onlineLabs = S.cities.filter(c => c.labOnline).length;
    const globalPrev = total / S.totalPop;
    const urgency = clamp(0.4 + globalPrev * 2.0 + ((S.globalPanic || 0) / 100) * 0.55, 0.4, 1.3);
    const outrage = S.simHours < S.outrageUntil ? OUTRAGE_CURE_MULT : 1;
    const evacCount = S.cities.filter(c => c.evac && !c.collapsed).length;
    return 1.4
      * (1 + 0.44 * up.mrna)
      * (1 + 1.20 * (up.mrnaGlobal ? 1 : 0))
      * (1 + 0.02 * onlineLabs)
      * (1 + 0.12 * (S.bioLab || 0))
      * (1 + Math.min(0.30, 0.05 * evacCount))
      * urgency
      * (1 - 0.08 * up.stealth)
      * (1 + 0.10 * up.necrosis)
      * outrage
      * (S.modifiers && S.simHours < S.modifiers.coldchainUntil ? 0.8 : 1)
      * (S.modifiers && S.simHours < S.modifiers.vaccineEscapeUntil ? 0.85 : 1)
      * Nation.cureFactor(S);
  },

  governmentStatusCounts() {
    const S = this.state;
    const out = { loyal: 0, martial: 0, revolting: 0, collapsed: 0 };
    if (!S) return out;
    for (const c of S.cities) {
      if (c.collapsed) out.collapsed++;
      else if (c.revolt) out.revolting++;
      else if (c.martialLaw) out.martial++;
      else out.loyal++;
    }
    return out;
  },

  militaryPowerIndex() {
    const S = this.state;
    if (!S) return 0;
    let sum = 0, w = 0;
    for (const c of S.cities) { const p = Math.max(0.05, c.pop); sum += this.defensePower(c) * p; w += p; }
    return clamp(w > 0 ? sum / w : 0, 0, 100);
  },

  _pathogenVisibility() {
    const S = this.state;
    const up = S.upgrades;
    return clamp(1 + 0.22 * up.necrosis - 0.10 * up.stealth, 0.5, 2.2);
  },

  _reportCity(c, mode = 'hospital') {
    const S = this.state;
    if (!S || S.role !== 'c2' || c.reported || c.infected <= 4e-6) return false;
    c.reported = true;
    S.hadReportedOutbreak = true;
    S.stats.anomalies++;
    if (c.ghostH > 0) {
      c.ghostH = -1;
      if (!S.ghosts) S.ghosts = { spawned: 0, resolved: 0 };
      S.ghosts.resolved++;
      S.stats.ghostClusters = (S.stats.ghostClusters || 0) + 1;
    }
    const cases = formatCount(c.infected * 1e6);
    const prev = c.infected / c.pop;
    if (mode === 'recon') {
      this.addLog('MED', `RECON CONTACT // ${c.name.toUpperCase()} // ${cases} CASES`, { cityId: c.id });
    } else if (mode === 'sat') {
      this.addLog('MED', `SATELLITE CONTACT // ${c.name.toUpperCase()} // ${cases} CASES // CONTINENT SWEEP`, { cityId: c.id });
    } else {
      this.addLog('MED', `HOSPITAL ANOMALY // ${c.name.toUpperCase()} // ${cases} CASES // ${(prev * 100).toFixed(1)}%`, { cityId: c.id });
    }
    S.effects.push({ cityId: c.id, type: 'report', start: performance.now(), ...EFFECT_CFG.report });
    this.audio.anomaly();
    return true;
  },

  /* ── autonomous agents ─────────────────────────────────────────── */

  _qualifiesForWho(c, retain = false) {
    const S = this.state;
    // Rapid PCR & Thermal Screening halves the detection threshold WHO teams respond to.
    const cut = S && S.upgrades && S.upgrades.pcr ? 0.5 : 1;
    // Once on site, teams stay until the city is nearly clear (0.06% prev) so treatment finishes the job.
    if (retain) return c.infected > 0.00005 && c.infected / c.pop >= 0.0006 * cut;
    return c.infected > 0.0012 * cut && c.infected / c.pop >= 0.012 * cut;
  },

  _launchWho(u, target, status) {
    const S = this.state;
    const from = S.byId.get(u.location || u.home) || target;
    const distKm = haversineKm(from, target);
    const airlift = S.upgrades.airlift || 0;
    const speed = 900 * (1 + 0.18 * airlift) * (S.upgrades.pcr ? 1.15 : 1) * Nation.whoSpeedMult(S);
    const travelH = clamp(distKm / speed, 1.0, Math.max(2.5, 12 - 1.5 * airlift));
    u.from = from.id;
    u.location = from.id;
    u.target = target.id;
    u.status = status;
    u.departH = S.simHours;
    u.arriveH = S.simHours + travelH;
    if (status === 'EN_ROUTE') {
      this.addLog('WHO', `RAPID AIRLIFT // ${u.id} > ${target.name.toUpperCase()}`, { cityId: target.id });
    } else {
      this.addLog('WHO', `TEAM RECALLED // ${u.id} > ${target.name.toUpperCase()}`, { cityId: target.id });
    }
  },

  _updateWhoAgents() {
    const S = this.state;
    const up = S.upgrades;
    const units = S.who;

    // Arrivals
    for (const u of units) {
      if ((u.status === 'EN_ROUTE' || u.status === 'RETURN') && S.simHours >= u.arriveH) {
        const c = S.byId.get(u.target);
        u.from = u.target;
        u.location = u.target;
        if (u.status === 'EN_ROUTE' && c) {
          if (this._qualifiesForWho(c)) {
            u.status = 'ACTIVE';
            this.addLog('WHO', `TEAM ON SITE // ${u.id} // ${c.name.toUpperCase()} // ACTIVE TREATMENT`, { cityId: c.id });
            this.addEffect(c.id, 'who');
            this.audio.radio();
          } else {
            u.status = 'STANDBY';
            u.target = null;
          }
        } else {
          u.status = 'STANDBY';
          u.target = null;
        }
      }
    }

    // Resolve targets that are now contained
    for (const u of units) {
      if (u.status !== 'ACTIVE') continue;
      const c = S.byId.get(u.target);
      if (!c || !this._qualifiesForWho(c, true)) {
        if (c) {
          this.addLog('WHO', `OUTBREAK SUPPRESSED // ${c.name.toUpperCase()} // ${u.id} // TEAM STANDING BY`, { cityId: c.id });
          this.addEffect(c.id, 'who');
          u.location = c.id;
        }
        u.status = 'STANDBY';
        u.target = null;
      }
    }

    // Dispatch idle teams to the highest-growth visible clusters.
    const assigned = new Set(
      units.filter(u => u.status === 'ACTIVE' || u.status === 'EN_ROUTE').map(u => u.target)
    );
    for (const u of units) {
      if (u.status !== 'STANDBY') continue;
      let best = null;
      let bestScore = 0;
      for (const c of S.cities) {
        if (!this._qualifiesForWho(c) || assigned.has(c.id) || !this.isCityVisible(c)) continue;
        const prev = c.infected / c.pop;
        let onsite = 0;
        for (const o of units) if (o.status === 'ACTIVE' && o.target === c.id) onsite++;
        const growth = this.growthMult(c, onsite) * c.infected * Math.max(0.04, 1 - prev);
        const score = growth * (1 + prev * 0.8);
        if (score > bestScore) { bestScore = score; best = c; }
      }
      if (best) {
        this._launchWho(u, best, 'EN_ROUTE');
        assigned.add(best.id);
      } else if (u.location !== u.home) {
        const home = S.byId.get(u.home);
        if (home) this._launchWho(u, home, 'RETURN');
      }
    }
  },

  /* ── AI Pathogen (player is C2 Director) ───────────────────────── */

  // Seeded RNG (mulberry32) driven by S.runSeed so a run's uniform draws are reproducible and logged.
  _seedRand() {
    const S = this.state;
    if (!S) return Math.random();
    if (typeof S.runSeed !== 'number') S.runSeed = ((Math.floor(Math.random() * 0xffffffff) >>> 0) || 1);
    // Mix the per-run seed into the RNG state once, so every match draws a different (but reproducible) sequence.
    if (!S.rngN) S.rngN = ((S.runSeed ^ 0x9E3779B9) >>> 0) || 1;
    S.rngN = (S.rngN + 0x6D2B79F5) >>> 0;
    let t = S.rngN;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  },

  // Day-01 outbreak seed for the C2 game: uniform draw across ALL global regions, then uniform hub inside
  // the region (never size-weighted, never a top-pop or South-Asia pool). NO HOPE adds hidden spillover clusters
  // in distinct regions. The draw is seeded from S.runSeed and logged.
  _aiPathogenSeedInitial() {
    const S = this.state;
    if (!S || S.role !== 'c2' || S.totalInfectionsEver > 1e-9) return null;
    const cfg = Nation.difficultyOf(S);
    const count = cfg.day1Spill ? 3 : 1;
    const draw = AI.drawGlobalSeed(S, () => this._seedRand(), { count });
    const primary = S.byId.get(draw.primary);
    const clusters = [];
    if (primary) {
      const add = this.seedCity(primary, Math.max(0.0012, primary.pop * 0.00009), { sonar: false });
      clusters.push({ cityId: primary.id, name: primary.name, country: primary.country, region: AI.regionOfCity(primary.id), bucket: AI.bucketOfCity(primary.id), role: 'INDEX', cases: add });
    }
    for (const id of draw.extras) {
      const c = S.byId.get(id);
      if (!c) continue;
      const add = this.seedCity(c, Math.max(0.0008, c.pop * 0.00012), { sonar: false });
      clusters.push({ cityId: c.id, name: c.name, country: c.country, region: AI.regionOfCity(c.id), bucket: AI.bucketOfCity(c.id), role: 'SPILLOVER', cases: add });
    }
    if (S.escalation && S.escalation.seeded) S.escalation.seeded.d1 = true;
    if (S.escalation && S.escalation.firstCaseDay == null) S.escalation.firstCaseDay = 1;
    S.patientZero = {
      cityId: draw.primary, name: primary ? primary.name : draw.primary, country: primary ? primary.country : '',
      region: primary ? AI.regionOfCity(primary.id) : '', bucket: primary ? AI.bucketOfCity(primary.id) : '',
      seed: S.runSeed, poolSize: draw.pool.length, regionCount: AI.BUCKET_ORDER.length, clusters
    };
    if (primary) {
      this.addLog('SYS', `DAY 01 OUTBREAK SEED // UNIFORM GLOBAL HUB DRAW // ${draw.pool.length} ELIGIBLE HUBS ACROSS ${AI.BUCKET_ORDER.length} REGIONS // RUN SEED ${S.runSeed} // NO POPULATION WEIGHTING`);
      this.addLog('EPI', `INDEX CASE // ${primary.name.toUpperCase()} // ${AI.regionOfCity(primary.id)} // ${Math.round(clusters[0].cases * 1e6)} SUSPECTED CASES // ORIGIN UNDER INVESTIGATION`, { cityId: primary.id });
      for (const x of clusters.slice(1)) {
        this.addLog('EPI', `UNVERIFIED CLUSTER // ${x.name.toUpperCase()} // ${x.region} // ${Math.round(x.cases * 1e6)} SUSPECTED CASES // HIDDEN SPILLOVER`, { cityId: x.cityId });
      }
    }
    return S.patientZero;
  },

  _aiPathogenBuy(key) {
    const S = this.state;
    const info = this.upgradeDef(key);
    if (!info || info.role !== 'pathogen') return false;
    const lvl = S.upgrades[key];
    if (lvl >= info.def.max) return false;
    const cost = info.def.costs[lvl];
    if (S.dna < cost) return false;
    S.dna -= cost;
    S.upgrades[key] = lvl + 1;
    S.stats.aiUpgrades++;
    if (S.hadReportedOutbreak) {
      this.addLog('LAB', `STRAIN MUTATION // ${info.def.name} T${lvl + 1}`);
      this.audio.mutation();
    }
    return true;
  },

  _aiPathogenSeed() {
    const S = this.state;
    if (S.role === 'c2' && (S.day || 1) < 6) return false;
    if (S.dna < COSTS.spore) return false;
    const up = S.upgrades;
    const whoOn = new Set(S.who.filter(u => u.status === 'ACTIVE' || u.status === 'EN_ROUTE').map(u => u.target));
    let best = null;
    let bestScore = 0;
    for (const c of S.cities) {
      const prev = c.infected / c.pop;
      if (prev > 0.5) continue;
      const instability = 1 - clamp(c.stability / 100, 0, 1);
      let score = Math.sqrt(c.pop) * (0.55 + instability * 1.5);
      if (c.fob) score *= 0.2; else score *= 1.2;
      if (whoOn.has(c.id)) score *= 0.45;
      if (c.labOnline) score *= 0.8;
      if (c.borderLocked) score *= 0.32;
      if (c.reconUntil > S.simHours) score *= 0.55;
      if (c.collapsed) score *= 1.3;
      score *= 1 / (1 + prev * 7);
      if (score > bestScore) { bestScore = score; best = c; }
    }
    if (!best) return false;
    S.dna -= COSTS.spore;
    const amount = Math.max(0.001, best.pop * (0.00007 + 0.000012 * up.vector) * (1 + 0.02 * up.spore));
    const add = this.seedCity(best, amount, { sonar: false });
    S.stats.aiSeeds++;
    if (this.isCityVisible(best)) {
      this.addLog('EPI', `STRAIN VECTOR // ${best.name.toUpperCase()} +${formatCount(add * 1e6)}`);
      this.addEffect(best.id, 'seed');
      this.audio.spore();
    }
    S.ai.pathogen.nextSeedH = S.simHours + 96 / Nation.jumpHazardMult(S);
    return true;
  },

  _aiPathogenThink() {
    const S = this.state;
    if (!S || S.ended || S.role !== 'c2') return;
    const up = S.upgrades;
    const infected = S.cities.filter(c => c.infected > 1e-6);
    const whoOn = new Set(S.who.filter(u => u.status === 'ACTIVE' || u.status === 'EN_ROUTE').map(u => u.target));
    const exposed = infected.some(c => whoOn.has(c.id)) || infected.some(c => c.borderLocked && c.infected / c.pop > 0.12);
    const stealthMaxed = up.stealth >= 4;
    const stealthCost = stealthMaxed ? Infinity : this.upgradeDef('stealth').def.costs[up.stealth];
    const reserve = (exposed && !stealthMaxed) ? stealthCost : 0;

    // Mutate resistance first when WHO teams or quarantines pressure the strain.
    if (exposed && !stealthMaxed) {
      if (this._aiPathogenBuy('stealth')) return;
    }

    // Spread into unstable, low-FOB regions when DNA allows.
    if (S.simHours >= S.ai.pathogen.nextSeedH && S.dna >= COSTS.spore + reserve) {
      if (this._aiPathogenSeed()) return;
    }

    const order = exposed ? ['stealth', 'vector', 'necrosis', 'spore'] : ['vector', 'necrosis', 'spore', 'stealth'];
    for (const key of order) {
      const info = this.upgradeDef(key);
      const lvl = up[key];
      if (lvl >= info.def.max) continue;
      const cost = info.def.costs[lvl];
      const keep = (key !== 'stealth' && !stealthMaxed) ? reserve : 0;
      if (S.dna >= cost + keep) {
        if (this._aiPathogenBuy(key)) return;
      }
    }

    if (S.simHours >= S.ai.pathogen.nextSeedH && S.dna >= COSTS.spore) {
      this._aiPathogenSeed();
    }
  },

  /* ── AI C2 Director (player is Pathogen) ───────────────────────── */

  _aiC2Fob(c) {
    const S = this.state;
    if (!c || c.fob || S.funds < COSTS.fob) return false;
    S.funds -= COSTS.fob;
    c.fob = true;
    S.stats.aiFobs++;
    if (!c.collapsed) c.stability = Math.min(c.baseStability, c.stability + 4);
    this.addLog('C2', `C2 AI FOB // ${c.name.toUpperCase()}`);
    this.addEffect(c.id, 'fob');
    this.audio.confirm();
    return true;
  },

  _aiC2Upgrade(key) {
    const S = this.state;
    const info = this.upgradeDef(key);
    if (!info || info.role !== 'c2') return false;
    const lvl = S.upgrades[key];
    if (lvl >= Math.min(AI_UPGRADE_CAPS[key] ?? info.def.max, info.def.max)) return false;
    const cost = info.def.costs[lvl];
    if (S.funds < cost) return false;
    S.funds -= cost;
    S.upgrades[key] = lvl + 1;
    S.stats.aiUpgrades++;
    this.addLog('C2', `C2 AI DOCTRINE // ${info.def.name} T${lvl + 1}`);
    this.audio.confirm();
    return true;
  },

  _aiC2Lock(c) {
    const S = this.state;
    if (!c || c.collapsed || c.borderLocked || S.funds < COSTS.lock) return false;
    S.funds -= COSTS.lock;
    c.borderLocked = true;
    c.lockSource = 'C2';
    c.govtCooldownUntil = 0;
    S.stats.aiLocks++;
    this.addLog('C2', `C2 AI LOCKDOWN // ${c.name.toUpperCase()}`);
    if (FINANCIAL_HUBS.includes(c.id)) {
      this.addLog('ECO', `MARKET LOSS // ${c.name.toUpperCase()} // -$${FIN_LOCK_PENALTY}M/D`);
    }
    this.addEffect(c.id, 'lock');
    this.audio.lock();
    return true;
  },

  _aiC2Strike(c) {
    const S = this.state;
    if (!c || c.collapsed || c.infected <= 1e-6 || S.funds < COSTS.strike) return false;
    S.funds -= COSTS.strike;
    const removed = c.infected * STRIKE_REDUCTION;
    c.infected = Math.max(0, c.infected - removed);
    if (c.infected < 4e-6) c.infected = 0;
    c.lastStrike = S.simHours;
    c.strikeUntil = S.simHours + 24;
    const sm = Nation.difficultyOf(S).strikeMorale;
    c.stability = Math.max(0, c.stability - STRIKE_STABILITY_HIT * Math.min(1.25, sm));
    c.morale = Math.max(0, c.morale - 18 * sm);
    S.casualties += removed + Math.min(Math.max(0, c.pop - c.infected), c.pop * 0.002);
    S.stats.aiStrikes++;
    S.outrageUntil = S.simHours + OUTRAGE_HOURS;
    this.addLog('C2', `C2 AI STRIKE // ${c.name.toUpperCase()} // -75% CASES`);
    this.addLog('GOV', `GLOBAL OUTRAGE // CURE RATE -50% // 5 DAYS`);
    this.addEffect(c.id, 'strike');
    this.audio.strike();
    this.audio.outrage();
    this.triggerShake(8, 0.45);
    return true;
  },

  _aiC2Think() {
    const S = this.state;
    if (!S || S.ended || S.role !== 'pathogen') return;

    // 1. Aviation choke points first: Dubai, Singapore, London, Atlanta.
    for (const id of AI_FOB_HUBS) {
      const c = S.byId.get(id);
      if (c && !c.fob && S.funds >= COSTS.fob) this._aiC2Fob(c);
    }

    // 2. Strike the most severe cluster if funds and outrage window allow.
    const strikeCand = S.cities
      .filter(c => !c.collapsed && c.id !== S.hqCityId && c.infected > 1e-6 && (S.simHours - c.lastStrike) >= 30)
      .sort((a, b) => (b.infected * b.infected / b.pop) - (a.infected * a.infected / a.pop))[0];
    if (strikeCand && strikeCand.infected / strikeCand.pop > 0.26 && S.funds >= COSTS.strike + 15 && S.simHours >= S.outrageUntil && S.totalInfected > 1.2 && strikeCand.stability > 45) {
      this._aiC2Strike(strikeCand);
    }

    // 2b. Emergency HQ relocation, air wing sorties and martial law.
    if (this.hqAlertActive() && S.funds >= HQ_RELOCATE_COST + 20) this._relocateHq('AI CONTINGENCY');
    if (this.airState('helicopter').ready > 0) {
      const cand = S.cities.filter(c => !c.collapsed && (c.revolt || c.morale < 54)).sort((a, b) => a.morale - b.morale)[0];
      if (cand) this._airSortie('helicopter', cand);
    }
    if (this.airState('jet').ready > 0) {
      const cand = S.cities
        .filter(c => !c.collapsed && c.infected > 1e-6 && c.infected / c.pop > 0.18 && (S.simHours - c.lastStrike) >= 12 && c.stability > 35)
        .sort((a, b) => b.infected - a.infected)[0];
      if (cand) this._airSortie('jet', cand);
    }
    if (this.airState('bomber').ready > 0) {
      const cand = S.cities
        .filter(c => !c.collapsed && c.id !== S.hqCityId && c.infected / c.pop > 0.55 && c.stability > 58 && c.morale > 64)
        .sort((a, b) => b.infected - a.infected)[0];
      if (cand) this._airSortie('bomber', cand);
    }
    // Lift martial law before it triggers a revolt; cap how many cities are under it.
    for (const c of S.cities) {
      if (c.martialLaw && (c.morale < 38 || c.infected / c.pop < 0.1)) this.actionMartial(c, true);
    }
    const martialCount = S.cities.filter(c => c.martialLaw).length;
    if (martialCount < 4) {
      const martialCand = S.cities
        .filter(c => !c.collapsed && !c.revolt && !c.martialLaw && c.id !== S.hqCityId && c.infected / c.pop > 0.3 && c.morale > 56 && c.stability > 40 && (!c.borderLocked || c.morale > 66))
        .sort((a, b) => (b.infected / b.pop) - (a.infected / a.pop))[0];
      if (martialCand) this.actionMartial(martialCand, true);
    }

    // Save for HQ relocation before any other discretionary spending (also when the HQ is clearly threatened).
    const hq = this.hqCity();
    const hqThreat = hq && !S.hqLost && (hq.infected / hq.pop > 0.08 || hq.morale < 62);
    if ((this.hqAlertActive() || hqThreat) && S.funds < HQ_RELOCATE_COST + 20) return;

    // 3. Research and response doctrine.
    for (const key of ['mrna', 'fobScreen', 'airlift']) {
      const info = this.upgradeDef(key);
      const lvl = S.upgrades[key];
      const cap = Math.min(AI_UPGRADE_CAPS[key] ?? info.def.max, info.def.max);
      if (lvl >= cap) continue;
      const cost = info.def.costs[lvl];
      if (S.funds >= cost + AI_CURE_RESERVE) { this._aiC2Upgrade(key); break; }
    }

    // 4. Limited FOB expansion to threatened hubs.
    const fobCount = S.cities.filter(c => c.fob).length;
    if (fobCount < AI_FOB_CAP && S.funds >= COSTS.fob + 35) {
      let best = null;
      let bestScore = 0;
      for (const c of S.cities) {
        if (c.fob || c.collapsed) continue;
        const prev = c.infected / c.pop;
        let score = Math.sqrt(c.pop) * (c.infected > 1e-6 ? 2.2 + prev * 10 : 0.45);
        if (c.labOnline) score *= 0.75;
        if (c.borderLocked) score *= 0.8;
        if (score > bestScore) { bestScore = score; best = c; }
      }
      if (best) this._aiC2Fob(best);
    }

    // 5. Manual C2 quarantines for severe clusters (capped so the economy and morale hold).
    const c2Locks = S.cities.filter(c => c.borderLocked && c.lockSource === 'C2').length;
    if (c2Locks < 8 && S.funds >= COSTS.lock + 20) {
      const cand = S.cities
        .filter(c => !c.collapsed && !c.revolt && c.id !== S.hqCityId && !c.borderLocked && c.infected > 0.5 && c.morale > 52 && (!c.martialLaw || c.morale > 70))
        .map(c => ({ c, prev: c.infected / c.pop }))
        .filter(o => o.prev > (FINANCIAL_HUBS.includes(o.c.id) ? 0.4 : 0.25))
        .sort((a, b) => b.prev - a.prev)[0];
      if (cand) this._aiC2Lock(cand.c);
    }
  },

  /* ── simulation step ───────────────────────────────────────────── */

  simulate(dtHours) {
    const S = this.state;
    if (!S || !S.started || S.ended || dtHours <= 0) return;
    const steps = Math.max(1, Math.ceil(dtHours / 0.2));
    const step = dtHours / steps;
    for (let i = 0; i < steps && !S.ended; i++) this._simulateStep(step);
  },

    _checkMutation(dayNumber) {
    const S = this.state;
    if (!S) return;
    if (dayNumber < S.nextMutationDay && S.dnaEarned < S.nextMutationDna) return;
    const def = MUTATIONS.find(m => S.mutations[m.key] < m.max);
    if (!def) return;
    const cfg = Nation.difficultyOf(S);
    S.mutations[def.key]++;
    S.mutationLevel = MUTATIONS.reduce((a, m) => a + S.mutations[m.key], 0);
    S.stats.mutations++;
    // Mutation rate: >1 shortens the mutation interval and lowers the DNA gate; <1 lengthens both.
    S.nextMutationDay = dayNumber + Math.max(1.5, MUTATION_INTERVAL_DAYS / cfg.mutation);
    S.nextMutationDna = S.dnaEarned + (70 + S.mutationLevel * 35) * cfg.mutation;
    const tier = S.mutations[def.key];
    if (this.mutationVisible()) {
      this.addLog('LAB', `STRAIN MUTATION // ${def.name} T${tier} // ${def.desc}`);
      this.addAlert('mutation', `ZOMBIE MUTATION // ${def.name} T${tier} // ${def.desc}`, { ttlMs: 9500 });
    } else {
      this.addLog('SYS', `UNCONFIRMED STRAIN ACTIVITY // R&D MONITORING`);
      this.addAlert('mutation', 'UNCONFIRMED STRAIN ACTIVITY // R&D MONITORING', { ttlMs: 7000 });
    }
    this.audio.mutation();
  },

  _processRefugeeWaves() {
    const S = this.state;
    if (!S) return;
    const up = S.upgrades;
    const cfg = Nation.difficultyOf(S);
    const waveCap = Math.round(14 * Math.min(1.4, Math.max(0.6, cfg.refugee)));
    const origins = S.cities.filter(c => c.infected / c.pop > REFUGEE_THRESHOLD && !c.collapsed);
    let wavesToday = 0;
    for (const o of origins) {
      const seen = new Set();
      const dests = [];
      for (const r of this.routes) {
        const other = r.a === o ? r.b : r.b === o ? r.a : null;
        if (!other || seen.has(other.id)) continue;
        if (other.borderLocked || other.collapsed) continue;
        if (other.infected / other.pop > REFUGEE_THRESHOLD) continue;
        if (other.pop - other.infected < other.pop * 0.05) continue;
        seen.add(other.id);
        dests.push({ city: other, route: r });
      }
      dests.sort((a, b) => a.route.distKm - b.route.distKm);
      for (const { city: host, route } of dests.slice(0, cfg.refugeeMax)) {
        if (wavesToday >= waveCap) break;
        host.morale = Math.max(0, host.morale - 4.5 * Math.max(0.8, cfg.unrest));
        host.stability = Math.max(0, host.stability - 1.0 * cfg.collapse);
        S.stats.refugeeWaves++;
        wavesToday++;
        let seeded = 0;
        if (Math.random() < Math.min(0.85, 0.35 * cfg.refugeeSeed)) {
          const room = host.pop - host.infected;
          if (room > host.pop * 0.03) {
            seeded = this.seedCity(host, Math.min(room, host.pop * (0.00007 + 0.000018 * up.vector) * cfg.refugeeSeed), { sonar: false });
            if (seeded > 0 && S.tickVec) S.tickVec.refugee += seeded;
            if (seeded > 0 && S.vecCum) S.vecCum.refugee += seeded;
            if (seeded > 0 && S.vecEvents) S.vecEvents.refugee = (S.vecEvents.refugee || 0) + 1;
          }
        }
        const known = S.role !== 'c2' || host.reported || o.reported;
        if (known) {
          const revealSeed = seeded > 0 && (S.role !== 'c2' || host.reported);
          this.addLog('GOV', `REFUGEE WAVE // ${o.name.toUpperCase()} > ${host.name.toUpperCase()} // MORALE -5${revealSeed ? ' // COVERT SEED' : ''}`);
          S.effects.push({ cityId: host.id, type: 'refugee', start: performance.now(), ...EFFECT_CFG.refugee });
          S.vectors.push({ route, fromId: o.id, toId: host.id, kind: 'refugee', start: performance.now(), duration: 1500, covert: false });
          if (revealSeed) this.audio.smuggle(); else this.audio.radio();
        }
      }
      if (wavesToday >= waveCap) break;
    }
  },

  _triggerRevolt(c) {
    const S = this.state;
    if (!S || !c || c.revolt || c.collapsed || c.bastion) return;
    // Continuity of Government Bunker protects Main HQ from falling to a revolt.
    if (S.upgrades && S.upgrades.bunker && S.hqCityId === c.id) { c.morale = MORALE_REVOLT + 1; return; }
    c.revolt = true;
    c.martialLaw = false;
    c.evac = false;
    const hadFob = c.fob;
    c.fob = false;
    const hadLock = c.borderLocked;
    c.borderLocked = false;
    c.lockSource = null;
    c.govtCooldownUntil = S.simHours + 48;
    S.stats.revolts++;
    this.addLog('GOV', `CIVIL REVOLT // ${c.name.toUpperCase()} // ${hadFob ? 'FOB DESTROYED // ' : ''}${hadLock ? 'BORDERS OPENED // ' : ''}ORDER HOSTILE`, { cityId: c.id });
    this.addAlert('revolt', `CIVIL REVOLT // ${c.name.toUpperCase()} // ORDER HOSTILE`, { ttlMs: 8500 });
    this.addEffect(c.id, 'revolt');
    this.audio.revolt();
    this.triggerShake(5, 0.32);
  },

  _restoreOrder(c) {
    const S = this.state;
    if (!S || !c || !c.revolt) return;
    c.revolt = false;
    c.stability = Math.max(c.stability, 28);
    this.addLog('GOV', `ORDER RESTORED // ${c.name.toUpperCase()} // CIVIL AUTHORITY BACK`, { cityId: c.id });
    this.addEffect(c.id, 'report');
    this.audio.confirm();
  },

  _loseHq(reason) {
    const S = this.state;
    if (!S || S.hqLost) return;
    if (S.upgrades && S.upgrades.bunker) return;
    const h = this.hqCity();
    S.hqLost = true;
    S.hqRevoltSince = -1;
    for (const c of S.cities) if (!c.collapsed) c.morale = Math.max(0, c.morale - 5);
    this.addLog('C2', `MAIN HQ LOST // ${h ? h.name.toUpperCase() : 'UNKNOWN'} // ${reason} // MILITARY EFFECTIVENESS -50%`);
    this.addAlert('hq', `MAIN HQ LOST // ${reason} // MILITARY EFFECTIVENESS -50%`, { ttlMs: 14000 });
    this.audio.alarm(0.9);
    this.triggerShake(8, 0.5);
  },

  _relocateHq(cause = 'C2 ORDER') {
    const S = this.state;
    const cur = this.hqCity();
    if (!cur) return { ok: false, message: 'NO HQ SITE', kind: 'warn' };
    if (S.funds < HQ_RELOCATE_COST) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
    const pick = (consentOnly) => {
      let b = null, bs = -Infinity;
      for (const c of S.cities) {
        if (c === cur || c.collapsed || c.revolt) continue;
        if (consentOnly && S.role === 'c2' && !Nation.consentOf(S, c.country).ok) continue;
        const prev = c.infected / c.pop;
        if (prev > 0.35) continue;
        const score = c.stability * 1.3 + c.morale * 0.8 + Math.sqrt(c.pop) * 4 - prev * 120 + (c.labOnline ? 4 : 0);
        if (score > bs) { bs = score; b = c; }
      }
      return b;
    };
    // Prefer home soil or a consenting member state; fall back only when no safe consented harbor exists.
    const best = pick(true) || pick(false);
    if (!best) return { ok: false, message: 'NO SAFE HQ SITE', kind: 'warn' };
    S.funds -= HQ_RELOCATE_COST;
    const oldName = cur.name.toUpperCase();
    S.hqCityId = best.id;
    S.hqRevoltSince = -1;
    S.hqAlertInfFor = null;
    S.stats.hqRelocations++;
    best.morale = Math.min(100, best.morale + 8);
    S.alerts = S.alerts.filter(a => a.kind !== 'hq');
    this.addLog('C2', `MAIN HQ RELOCATED // ${oldName} > ${best.name.toUpperCase()} // -$${HQ_RELOCATE_COST}M // ${cause}`);
    this.addAlert('hq', `MAIN HQ RELOCATED // ${best.name.toUpperCase()} // COMMAND ONLINE`, { ttlMs: 8000 });
    this.addEffect(best.id, 'hq');
    this.audio.confirm();
    return { ok: true, message: `MAIN HQ RELOCATED // ${best.name.toUpperCase()}`, kind: 'c' };
  },

  // Foreign soil orders: C2 commands only the home seat. Other countries need diplomatic consent (relations).
  _consentFor(city) {
    const S = this.state;
    if (!S || S.role !== 'c2' || !S.nation || !city) return null;
    // Comms blackout: no local comms means no standard orders (ground convoys, troop staging, UPLINK) — blind ops only.
    if (this.commsBlackout(city.country)) return { ok: false, message: 'ACTION BLOCKED // NO LOCAL COMMS', kind: 'warn' };
    const gate = Nation.consentOf(S, city.country);
    if (gate.ok) return null;
    if (gate.jca === 'ISOLATED') return { ok: false, message: `ACTION BLOCKED // ${city.country.toUpperCase()} ISOLATED // USE AIRLIFT OR UPLINK`, kind: 'warn' };
    return { ok: false, message: `DIPLOMATIC CONSENT REQUIRED // ${city.country.toUpperCase()} ${gate.jca} // USE UPLINK OR REQUEST JOINT OP`, kind: 'warn' };
  },

  actionRelocateHq() {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    if (S.hqLost) return { ok: false, message: 'MAIN HQ LOST', kind: 'warn' };
    if (!this.hqAlertActive()) return { ok: false, message: 'NO HQ RELOCATION REQUIRED', kind: 'warn' };
    if (S.funds < HQ_RELOCATE_COST) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
    const res = this._relocateHq('C2 ORDER');
    if (res.ok) this._afterAction();
    return res;
  },

  actionMoveHq(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    if (S.hqLost) return { ok: false, message: 'MAIN HQ LOST', kind: 'warn' };
    if (!city) return { ok: false, message: 'SELECT HQ DESTINATION', kind: 'warn' };
    { const block = this._consentFor(city); if (block) return block; }
    if (S.hqMove) return { ok: false, message: `ARK IN FLIGHT // ETA ${Math.max(1, Math.ceil(S.hqMove.arriveH - S.simHours))}H`, kind: 'warn' };
    const hq = this.hqCity();
    if (!hq) return { ok: false, message: 'NO HQ SITE', kind: 'warn' };
    if (city.id === S.hqCityId) return { ok: false, message: 'ARK ALREADY DOCKED AT HQ', kind: 'warn' };
    if (city.collapsed) return { ok: false, message: 'NO SAFE HARBOR // CITY COLLAPSED', kind: 'warn' };
    if (city.revolt) return { ok: false, message: 'NO SAFE HARBOR // CITY IN REVOLT', kind: 'warn' };
    if (S.funds < ARK_FLIGHT_COST) return { ok: false, message: `INSUFFICIENT FUEL FUNDS // $${ARK_FLIGHT_COST}M`, kind: 'warn' };
    S.funds -= ARK_FLIGHT_COST;
    const hours = this.arkFlightHours(hq, city);
    S.hqMove = { fromId: hq.id, toId: city.id, departH: S.simHours, arriveH: S.simHours + hours };
    this.addLog('C2', `COMMAND ARK AIRBORNE // ${hq.name.toUpperCase()} > ${city.name.toUpperCase()} // ETA ${hours.toFixed(1)}H // FUEL -$${ARK_FLIGHT_COST}M // RADAR RINGS IN TRANSIT`, { cityId: city.id });
    this.addAlert('hq', `COMMAND ARK IN FLIGHT // ${hq.name.toUpperCase()} > ${city.name.toUpperCase()} // ETA ${Math.ceil(hours)}H // -$${ARK_FLIGHT_COST}M`, { ttlMs: 8000 });
    this.addEffect(hq.id, 'hq');
    this.addFloat(city.id, `-$${ARK_FLIGHT_COST}M`, { sub: `COMMAND ARK AIRBORNE // ETA ${Math.ceil(hours)}H`, color: '232,196,104' });
    this.audio.confirm();
    return { ok: true, message: `COMMAND ARK AIRBORNE // ${city.name.toUpperCase()} // ETA ${Math.ceil(hours)}H // -$${ARK_FLIGHT_COST}M`, kind: 'c' };
  },

  actionDiplomaticGrant(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    if (!city || city.collapsed) return { ok: false, message: 'NO GOVERNMENT AUTHORITY', kind: 'warn' };
    if (this.commsBlackout(city.country)) return { ok: false, message: 'ACTION BLOCKED // NO LOCAL COMMS', kind: 'warn' };
    if (S.simHours < city.grantUntil) return { ok: false, message: `GRANT COOLDOWN // ${Math.ceil(city.grantUntil - S.simHours)}H`, kind: 'warn' };
    if (S.funds < GRANT_COST) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
    S.funds -= GRANT_COST;
    city.grantUntil = S.simHours + GRANT_COOLDOWN_H;
    city.morale = Math.min(100, city.morale + 6);
    city.stability = Math.min(city.baseStability, city.stability + 3);
    S.stats.grants = (S.stats.grants || 0) + 1;
    AI.onDiploAid(S, city.country, 'grant');
    const jca = AI.nudgeJca(S, city.country, 10);
    const lbl = jca ? jca.label : 'AUTONOMOUS';
    this.addLog('GOV', `DIPLOMATIC GRANT // ${city.name.toUpperCase()} // -$${GRANT_COST}M // JCA ${lbl}`, { cityId: city.id });
    this.addAlert('aid', `DIPLOMATIC GRANT // ${city.name.toUpperCase()} // JCA ${lbl}`, { ttlMs: 6500 });
    this.addEffect(city.id, 'aid');
    this.addFloat(city.id, `-$${GRANT_COST}M`, { sub: `DIPLOMATIC GRANT // JCA ${lbl}`, color: '232,196,104' });
    this.audio.confirm();
    return { ok: true, message: `DIPLOMATIC GRANT // ${city.name.toUpperCase()} // JCA ${lbl}`, kind: 'c' };
  },

  /* ── ground squad: heli ground sweep, samples, casualties, roster ── */

  _launchSweep(city) {
    const S = this.state;
    if (!S || S.squadMission || !city) return { ok: false };
    const active = S.squad.filter(m => m.status === 'ACTIVE');
    if (!active.length) return { ok: false };
    const hq = this.hqCity();
    const from = (hq && !S.hqLost) ? hq : city;
    const travelH = clamp(haversineKm(from, city) / SWEEP_SPEED, SWEEP_TRAVEL_MIN_H, SWEEP_TRAVEL_MAX_H);
    const departH = S.simHours;
    const prev = city.infected / city.pop;
    const risk = clamp(0.08 + prev * 1.15 + (city.revolt ? 0.22 : 0) + (city.collapsed ? 0.12 : 0), 0.06, 0.78);
    S.squadMission = { cityId: city.id, fromId: from.id, departH, arriveH: departH + travelH, returnH: departH + travelH * 2 + SWEEP_H, risk };
    S.stats.squadOps = (S.stats.squadOps || 0) + 1;
    this.addLog('AIR', `GROUND SWEEP TASKED // ${city.name.toUpperCase()} // ${active.length}-MAN STRIKE SQUAD ABOARD // ${travelH.toFixed(1)}H TO TARGET`, { cityId: city.id });
    this.addAlert('air', `GROUND SWEEP LAUNCHED // ${city.name.toUpperCase()} // VIP EXTRACT + LIVE SAMPLES // ETA ${Math.ceil(travelH * 2 + SWEEP_H)}H`, { ttlMs: 7000 });
    this._recordOp('sweep', `HELI GROUND SWEEP TASKED // ${city.name.toUpperCase()} // ${active.length}-MAN SQUAD`, city.id);
    if (city.ghostH > 0) this._resolveGhost(city, 'HELI SWEEP');
    return { ok: true, returnH: S.squadMission.returnH };
  },

  _completeSweep() {
    const S = this.state;
    const ms = S.squadMission;
    if (!ms) return;
    S.squadMission = null;
    const city = S.byId.get(ms.cityId);
    const arm = S.armory || {};
    const team = S.squad.filter(m => m.status === 'ACTIVE');
    const gearSum = (arm.rifle || 0) + (arm.shotgun || 0) + (arm.hmg || 0) + (arm.sniper || 0);
    if (city && !city.collapsed && team.length) {
      // 1. Clear local zombie clusters.
      const clearRate = clamp(0.16 + 0.025 * gearSum + 0.02 * (arm.rifle || 0), 0.1, 0.5);
      const removed = Math.min(city.infected, city.infected * clearRate + city.pop * 0.0004 * (1 + 0.1 * gearSum));
      if (removed > 0) {
        city.infected = Math.max(0, city.infected - removed);
        if (city.infected < 4e-6) city.infected = 0;
        city.hadCases = true;
        S.stats.sweepKills = (S.stats.sweepKills || 0) + removed;
      }
      // 2. Evacuate VIP scientists, retrieve live strain samples, instant cure boost (+5%..+8%).
      const sniper = team.some(m => m.slot === 'sniper');
      const samples = 1 + (sniper ? 1 : 0) + (Math.random() < 0.35 ? 1 : 0) + ((arm.sniper || 0) >= 2 ? 1 : 0) + Nation.sampleBonus(S);
      S.samples = (S.samples || 0) + samples;
      S.stats.samplesCollected = (S.stats.samplesCollected || 0) + samples;
      S.stats.vipsEvacuated = (S.stats.vipsEvacuated || 0) + 1;
      const cureBoost = (SWEEP_CURE_MIN + Math.random() * (SWEEP_CURE_MAX - SWEEP_CURE_MIN)) * Nation.sampleCureMult(S);
      S.cure = Math.min(100, S.cure + cureBoost);
      city.morale = Math.min(100, city.morale + 8);
      city.stability = Math.min(city.baseStability, city.stability + 4);
      // 3. Casualty risk in high-infection / revolting cities; armor and weapons cut the risk.
      const armorLvl = arm.armor || 0;
      const scfg = Nation.difficultyOf(S);
      const risk = clamp(ms.risk * scfg.squadRisk * (1 - 0.08 * armorLvl) * (1 - 0.03 * (gearSum / 4)), 0.02, 0.9);
      let hits = 0;
      if (Math.random() < risk) hits++;
      if (Math.random() < risk * 0.35 * Math.max(1, scfg.squadRisk * 0.85)) hits++;
      const lost = [], hurt = [];
      const pool = team.slice();
      for (let h = 0; h < hits && pool.length; h++) {
        const idx = Math.floor(Math.random() * pool.length);
        const m = pool.splice(idx, 1)[0];
        const killP = clamp((0.55 - 0.09 * armorLvl - (m.slot === 'gunner' ? 0.12 : 0) - 0.02 * (arm.hmg || 0)) * scfg.squadKill, 0.05, 0.92);
        if (Math.random() < killP) {
          m.status = 'KIA'; m.hp = 0; m.morale = 0;
          S.stats.kia = (S.stats.kia || 0) + 1;
          lost.push(m);
        } else {
          m.status = 'WOUNDED';
          m.hp = Math.round(28 + Math.random() * 30);
          m.woundedUntil = S.simHours + WOUND_RECOVER_H * Math.max(0.5, 1 - 0.12 * (arm.shotgun || 0));
          S.stats.wounded = (S.stats.wounded || 0) + 1;
          hurt.push(m);
        }
      }
      // 4. Experience + rank-up for survivors.
      for (const m of team) {
        if (m.status === 'KIA') continue;
        m.xp = (m.xp || 0) + 1;
        m.missions = (m.missions || 0) + 1;
        let rk = 0;
        for (let r = 0; r < SQUAD_RANK_XP.length; r++) if (m.xp >= SQUAD_RANK_XP[r]) rk = r;
        if (rk > (m.rank || 0)) this.addLog('AIR', `FIELD PROMOTION // ${m.name} // ${SQUAD_RANKS[rk]}`, { cityId: city.id });
        m.rank = rk;
        if (m.status === 'ACTIVE') m.morale = Math.min(100, (m.morale || 0) + 6);
      }
      const jcaLbl = (AI.jcaOf(S, city.country) || {}).label || 'AUTONOMOUS';
      this.addLog('AIR', `GROUND SWEEP COMPLETE // ${city.name.toUpperCase()} // CLUSTERS CLEARED // VIP SCIENTISTS EVAC // +${samples} LIVE SAMPLE${samples > 1 ? 'S' : ''} // CURE +${cureBoost.toFixed(1)}% // JCA ${jcaLbl}`, { cityId: city.id });
      for (const m of hurt) this.addLog('AIR', `OPERATOR WOUNDED // ${m.name} (${m.role}) // ${city.name.toUpperCase()} // ${Math.ceil(m.woundedUntil - S.simHours)}H RECOVERY`, { cityId: city.id });
      for (const m of lost) this.addLog('AIR', `OPERATOR KIA // ${m.name} (${m.role}) // ${city.name.toUpperCase()} RED-ZONE EXTRACTION // PERMADEATH`, { cityId: city.id });
      if (lost.length) {
        // Permanent losses hit national morale hard on higher tiers (NO HOPE: -8 per operator in every home city).
        const kiaPen = (scfg.kiaMorale || 3) * lost.length;
        const homeKey = S.nation ? S.nation.key : null;
        if (homeKey) {
          for (const hc of S.cities) {
            if (hc.country !== homeKey || hc.collapsed) continue;
            hc.morale = Math.max(0, hc.morale - kiaPen);
            hc.stability = Math.max(0, hc.stability - kiaPen * 0.25);
          }
        }
        this.addAlert('kia', `SQUAD CASUALTY // ${lost.length} KIA // NATIONAL MORALE -${Math.round(kiaPen)} // ${lost.map(m => m.name).join(', ')} // RECRUIT REPLACEMENT IN DUTY ROSTER`, { ttlMs: 12000 });
        this.audio.revolt();
      } else if (hurt.length) {
        this.addAlert('air', `SQUAD EXTRACTION // ${hurt.length} WOUNDED // ${city.name.toUpperCase()} // CURE +${cureBoost.toFixed(1)}%`, { ttlMs: 8000 });
      } else {
        this.addAlert('air', `SAMPLES SECURED // ${city.name.toUpperCase()} // CURE +${cureBoost.toFixed(1)}% // ${samples} LIVE SAMPLES`, { ttlMs: 8000 });
      }
      this.addEffect(city.id, 'bounty');
      this.addFloat(city.id, `CURE +${cureBoost.toFixed(1)}%`, {
        sub: `+${samples} SAMPLES // VIP EVAC${lost.length ? ` // ${lost.length} KIA` : hurt.length ? ` // ${hurt.length} WOUNDED` : ''}`,
        color: '126,224,182'
      });
      this._recordOp('sweep', `GROUND SWEEP COMPLETE // ${city.name.toUpperCase()} // CURE +${cureBoost.toFixed(1)}% // ${samples} SAMPLE${samples > 1 ? 'S' : ''}`, city.id);
      this._recordOp('vip', `VIP SCIENTISTS RESCUED // ${city.name.toUpperCase()} // +1`, city.id);
      this._recordOp('sample', `STRAIN SAMPLES EXTRACTED // ${city.name.toUpperCase()} // +${samples}`, city.id);
      for (const m of lost) this._recordOp('kia', `OPERATOR KIA // ${m.name} (${m.role}) // ${city.name.toUpperCase()}`, city.id);
      if (hurt.length) this._recordOp('wounded', `OPERATOR WOUNDED // ${hurt.length} // ${city.name.toUpperCase()}`, city.id);
      if (city.ghostH > 0) this._resolveGhost(city, 'GROUND SWEEP');
      this.audio.confirm();
    } else {
      this.addLog('AIR', `GROUND SWEEP ABORTED // TARGET LOST // SQUAD AIRLIFTED OUT`);
    }
    this._afterAction();
  },

  _updateSquad() {
    const S = this.state;
    if (!S || !Array.isArray(S.squad)) return;
    for (const m of S.squad) {
      if (m.status === 'WOUNDED' && S.simHours >= m.woundedUntil) {
        m.status = 'ACTIVE'; m.hp = 100; m.morale = Math.max(m.morale || 0, 62);
        this.addLog('AIR', `OPERATOR RECOVERED // ${m.name} (${m.role}) // RETURNED TO DUTY`);
      }
    }
    if (S.squadMission && S.simHours >= S.squadMission.returnH) this._completeSweep();
  },

  actionRecruit() {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    const dead = S.squad.filter(m => m.status === 'KIA');
    if (!dead.length) return { ok: false, message: 'SQUAD AT FULL STRENGTH', kind: 'warn' };
    const cost = Math.ceil(RECRUIT_COST * dead.length * Nation.difficultyOf(S).recruitCost);
    if (S.funds < cost) return { ok: false, message: `INSUFFICIENT FUNDS // $${cost}M`, kind: 'warn' };
    S.funds -= cost;
    let n = 0;
    for (const m of dead) {
      m.callsignIdx = ((m.callsignIdx || 0) + 1) % m.callsigns.length;
      m.name = m.callsigns[m.callsignIdx];
      m.status = 'ACTIVE'; m.hp = 100; m.morale = 76; m.rank = 0; m.xp = 0; m.missions = 0; m.woundedUntil = -1;
      n++;
    }
    S.stats.recruits = (S.stats.recruits || 0) + n;
    this.addLog('AIR', `SQUAD RECRUITS // ${n} REPLACEMENT${n > 1 ? 'S' : ''} ENLISTED // -$${cost}M // ${dead.map(m => m.name).join(' / ')}`);
    this.audio.confirm();
    return { ok: true, message: `${n} REPLACEMENT${n > 1 ? 'S' : ''} ENLISTED // -$${cost}M`, kind: 'c' };
  },

  actionArmory(key) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    const def = ARMORY_GEAR.find(g => g.key === key);
    if (!def) return { ok: false };
    const lvl = (S.armory && S.armory[key]) || 0;
    if (lvl >= def.max) return { ok: false, message: 'MAX TIER REACHED', kind: 'warn' };
    const cost = def.costs[lvl];
    if (S.funds < cost) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
    S.funds -= cost;
    S.armory[key] = lvl + 1;
    S.stats.playerUpgrades++;
    this.addLog('C2', `SQUAD ARMORY // ${def.name} MK ${lvl + 1} ONLINE // -$${cost}M // ${def.desc}`, {});
    this.audio.confirm();
    return { ok: true, message: `${def.name} MK ${lvl + 1} // ONLINE`, kind: 'c' };
  },

  actionBioLab(kind) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    if (kind === 'analyze') {
      if ((S.samples || 0) < 1) return { ok: false, message: 'NO LIVE SAMPLES // RUN HELICOPTER GROUND SWEEPS', kind: 'warn' };
      S.samples -= 1;
      const boost = SAMPLE_CURE_BASE + 0.6 * (S.bioLab || 0);
      S.cure = Math.min(100, S.cure + boost);
      S.stats.samplesAnalyzed = (S.stats.samplesAnalyzed || 0) + 1;
      this.addLog('LAB', `SAMPLE ANALYSIS // LIVE STRAIN SEQUENCED // CURE +${boost.toFixed(1)}% // ${S.samples} SAMPLE${S.samples === 1 ? '' : 'S'} LEFT`, {});
      this.audio.confirm();
      this._afterAction();
      return { ok: true, message: `SAMPLE ANALYZED // CURE +${boost.toFixed(1)}%`, kind: 'c' };
    }
    if (kind === 'library') {
      const tier = S.bioLab || 0;
      if (tier >= BIO_LAB_MAX) return { ok: false, message: 'GENOME LIBRARY MAXED', kind: 'warn' };
      if ((S.samples || 0) < BIO_LAB_SAMPLES) return { ok: false, message: `NEED ${BIO_LAB_SAMPLES} LIVE SAMPLES // RUN HELICOPTER GROUND SWEEPS`, kind: 'warn' };
      if (S.funds < BIO_LAB_COST) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
      S.samples -= BIO_LAB_SAMPLES;
      S.funds -= BIO_LAB_COST;
      S.bioLab = tier + 1;
      S.stats.playerUpgrades++;
      this.addLog('LAB', `BIO-SAMPLE LAB // GENOME LIBRARY T${tier + 1} ONLINE // -$${BIO_LAB_COST}M // ${BIO_LAB_SAMPLES} SAMPLES USED // CURE SPEED +12%`, {});
      this.audio.confirm();
      return { ok: true, message: `GENOME LIBRARY T${tier + 1} // CURE SPEED +12%`, kind: 'c' };
    }
    return { ok: false };
  },

  _updateHqStatus() {
    const S = this.state;
    if (!S || S.hqLost) return;
    if (S.upgrades && S.upgrades.bunker) return;
    const h = this.hqCity();
    if (!h) return;
    if (h.collapsed) { this._loseHq('COLLAPSED'); return; }
    if (h.revolt) {
      if (S.hqRevoltSince < 0) {
        S.hqRevoltSince = S.simHours;
        this.addLog('GOV', `MAIN HQ UNDER REVOLT // ${h.name.toUpperCase()} // RELOCATE WITHIN ${HQ_REVOLT_GRACE_H}H`);
        this.audio.alarm(0.8);
      } else if (S.simHours - S.hqRevoltSince >= HQ_REVOLT_GRACE_H) {
        this._loseHq('REVOLT');
        return;
      }
    } else {
      S.hqRevoltSince = -1;
    }
    if (!h.collapsed && !h.revolt && h.infected / h.pop > HQ_INFECTION_ALERT && S.hqAlertInfFor !== h.id) {
      S.hqAlertInfFor = h.id;
      this.addLog('GOV', `MAIN HQ COMPROMISED // ${h.name.toUpperCase()} // INFECTION >75% // RELOCATE HQ ($${HQ_RELOCATE_COST}M)`);
      this.audio.alarm(0.75);
    }
  },

  _triggerBastion() {
    const S = this.state;
    if (!S || S.bastionActive) return;
    const collapsed = S.cities.filter(c => c.collapsed).length;
    if (collapsed / S.cities.length <= BASTION_CITY_SHARE) return;
    const picks = S.cities
      .filter(c => !c.collapsed && !c.revolt)
      .map(c => ({ c, score: Math.sqrt(c.pop) * 10 + c.stability + c.morale * 1.2 - (c.infected / c.pop) * 80 + (c.fob ? 15 : 0) + (c.labOnline ? 5 : 0) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, BASTION_COUNT)
      .map(o => o.c);
    if (picks.length === 0) return;
    S.bastionActive = true;
    S.bastionCities = picks.map(c => c.id);
    for (const c of picks) {
      c.bastion = true;
      c.revolt = false;
      c.morale = Math.min(100, Math.max(c.morale, 72) + 15);
      c.stability = Math.min(c.baseStability, c.stability + 15);
      this.addEffect(c.id, 'hq');
    }
    const names = picks.map(c => c.name.toUpperCase()).join(' / ');
    this.addLog('GOV', `LAST BASTION PROTOCOL // ${names} // CITADELS FORTIFIED`);
    this.addAlert('bastion', `LAST BASTION PROTOCOL // ${names} FORTIFIED`, { ttlMs: 12000 });
    this.audio.alarm(0.7);
  },

  /* ── regional governors: autonomous barricades + emergency aid requests ── */

  _updateGovernors() {
    const S = this.state;
    if (!S || S.role !== 'c2') return;
    this._ensureGovernors();
    if (!S.ai.gov) S.ai.gov = { nextThink: START_HOURS + 2 };
    if (S.simHours < S.ai.gov.nextThink) return;
    S.ai.gov.nextThink = S.simHours + 1;

    // Expire unanswered aid requests: the governor's city loses a little morale.
    if (S.aidRequests.length) {
      const keep = [];
      for (const r of S.aidRequests) {
        if (S.simHours > r.expiresH) {
          const c = S.byId.get(r.cityId);
          if (c && !c.collapsed) { c.morale = Math.max(0, c.morale - 3); }
          this.addLog('GOV', `AID REQUEST EXPIRED // ${r.cityLabel} // LOCAL UNREST`, { cityId: r.cityId });
        } else keep.push(r);
      }
      S.aidRequests = keep;
    }

    // Lift governor barricades once the local outbreak is contained or order breaks down.
    for (const c of S.cities) {
      if (c.lockSource !== 'GOVERNOR') continue;
      const prev = c.infected / c.pop;
      if (c.collapsed || c.revolt || prev < 0.012 || prev >= 0.62) {
        c.borderLocked = false;
        c.lockSource = null;
        c.govtCooldownUntil = S.simHours + 12;
        this.addLog('GOV', `GOVERNOR BARRICADE LIFTED // ${c.name.toUpperCase()}`, { cityId: c.id });
      }
    }

    for (const g of S.governors) {
      // 1. Autonomous local barricade: one active per region when an outbreak crosses 3%.
      if (S.simHours >= g.nextBarricadeH) {
        const hasBarricade = S.cities.some(c => c.region === g.region && c.borderLocked && c.lockSource === 'GOVERNOR');
        if (hasBarricade) {
          g.nextBarricadeH = S.simHours + 4;
        } else {
          const cand = S.cities
            .filter(c => c.region === g.region && !c.collapsed && !c.revolt && !c.borderLocked && c.infected / c.pop > 0.03 && c.infected / c.pop < 0.55 && c.stability > 22 && c.morale > 38)
            .sort((a, b) => (b.infected / b.pop) - (a.infected / a.pop))[0];
          if (cand) {
            cand.borderLocked = true;
            cand.lockSource = 'GOVERNOR';
            cand.govtCooldownUntil = S.simHours + 30;
            g.barricades = (g.barricades || 0) + 1;
            g.lastBarricadeH = S.simHours;
            g.nextBarricadeH = S.simHours + 18;
            S.stats.govBarricades = (S.stats.govBarricades || 0) + 1;
            this.addLog('GOV', `GOVERNOR BARRICADE // ${cand.name.toUpperCase()} // ${g.name} // REGIONAL QUARANTINE`, { cityId: cand.id });
            this.addEffect(cand.id, 'lock');
            this.audio.lock();
          } else {
            g.nextBarricadeH = S.simHours + 4;
          }
        }
      }
      // 2. Emergency aid request when a city in the region carries a real outbreak.
      if (S.simHours >= (g.nextAidH || 0)) {
        const pending = Array.isArray(S.aidRequests) && S.aidRequests.some(r => r.region === g.region);
        if (pending || S.aidRequests.length >= 3) {
          g.nextAidH = S.simHours + 4;
          continue;
        }
        const cand = S.cities
          .filter(c => c.region === g.region && !c.collapsed && !c.revolt && c.infected > 4e-6 && c.infected / c.pop > 0.012)
          .sort((a, b) => (b.infected / b.pop) - (a.infected / a.pop))[0];
        if (!cand) { g.nextAidH = S.simHours + 4; continue; }
        const req = {
          id: ++S.aidSeq, region: g.region, gov: g.name, cityId: cand.id, cityLabel: cand.name.toUpperCase(),
          amount: AID_AMOUNT, createdH: S.simHours, expiresH: S.simHours + AID_TTL_H
        };
        S.aidRequests.unshift(req);
        g.nextAidH = S.simHours + AID_INTERVAL_H;
        this.addLog('GOV', `EMERGENCY AID REQUEST // ${req.cityLabel} // $${AID_AMOUNT}M // ${g.name} // AWAITING C2 ORDER`, { cityId: cand.id });
        this.audio.radio();
      }
    }
  },

  _handleNewDay(dayNumber) {
    const S = this.state;

    S.day = dayNumber;
    S.peakDailyNew = Math.max(S.peakDailyNew, S.dailyNew);

    // Logarithmic DNA yield: early ramp, flat late-game ceiling.
    const dnaGain = 6.0 * Math.log10(1 + S.dailyNew * 10) * (1 + 0.08 * S.upgrades.necrosis);
    S.dna += dnaGain;
    S.dnaEarned += dnaGain;
    S.lastDnaGain = dnaGain;
    S.dailyNew = 0;

    // HQ command points, air cooldown halo and global comms.
    if (this.hqOperational()) {
      S.commandPoints += HQ_CP_PER_DAY;
      S.cpEarned += HQ_CP_PER_DAY;
    }

    // Legacy city GDP snapshot feeds the war-room charts; the national budget settles in Nation.onNewDay.
    const econ = this.economySnapshot();
    S.economy = { ...econ };

    // Refugee waves from cities above 50% infection, then strain mutations.
    this._processRefugeeWaves();
    this._checkMutation(dayNumber);
    // War-room chaos mechanics: black-swan mutations, BioCorp / rogue actors, supply cascade.
    this._updateBlackSwans();
    this._updateSupply();
    this._rogueDaily();
    // National command layer: escalation phase, grid/water, economy, coalition, broadcast.
    Nation.onNewDay(this, dayNumber);

    if (dayNumber % 5 === 0) {
      this.addLog('SYS', `SITREP D${pad2(dayNumber)} // INF ${formatCount(S.totalInfected * 1e6)} // CURE ${S.cure.toFixed(1)}% // GDP $${econ.gross.toFixed(0)}M/D`);
    }
  },

  _updatePanicAndReports(dtDays) {
    const S = this.state;
    const total = this.recomputeTotals();
    const globalPrev = total / S.totalPop;
    const visibility = this._pathogenVisibility();
    const agg = new Map();
    for (const c of S.cities) {
      const known = S.role !== 'c2' || c.reported;
      const inf = known ? c.infected : 0;
      let a = agg.get(c.country);
      if (!a) { a = { pop: 0, inf: 0, maxPrev: 0, any: false, collapsed: false }; agg.set(c.country, a); }
      a.pop += c.pop;
      a.inf += inf;
      const prev = inf / c.pop;
      if (prev > a.maxPrev) a.maxPrev = prev;
      if (inf > 4e-6) a.any = true;
      if (c.collapsed) a.collapsed = true;
    }

    let weighted = 0;
    let wsum = 0;
    for (const name of S.countries) {
      const a = agg.get(name) || { pop: 1, inf: 0, maxPrev: 0, any: false, collapsed: false };
      const countryPrev = a.inf / Math.max(0.001, a.pop);
      const severity = Math.max(a.maxPrev, countryPrev);
      let target = 0;
      if (a.any || a.collapsed) {
        target = severity * 100 * (0.72 + 0.48 * visibility)
          + (a.maxPrev > 0.0015 ? 4 : 0)
          + globalPrev * 100 * 0.22
          + (a.collapsed ? 25 : 0);
        target = clamp(target, 0, 100);
      }
      const cur = S.panic[name] || 0;
      const rate = target > cur ? 0.55 : 0.15;
      const next = cur + (target - cur) * (1 - Math.exp(-rate * dtDays));
      S.panic[name] = clamp(next, 0, 100);
      weighted += S.panic[name] * Math.max(0.001, a.pop);
      wsum += Math.max(0.001, a.pop);
    }
    S.globalPanic = wsum > 0 ? weighted / wsum : 0;

    if (S.role === 'c2') {
      const up = S.upgrades;
      const baseReportPrev = up.pcr ? PCR_REPORT_PREV : HOSPITAL_REPORT_PREV;
      const hq = this.hqCity();
      const hqOk = hq && this.hqOperational();
      // Satellite Recon Network: one confirmed case exposes every infected city on that continent.
      const hotRegions = new Set();
      if (up.satRecon) for (const c of S.cities) if (c.reported && c.infected > 4e-6) hotRegions.add(c.region);
      for (const c of S.cities) {
        if (c.reported || c.infected <= 4e-6) continue;
        const prev = c.infected / c.pop;
        const inRing = hqOk && haversineKm(hq, c) <= HQ_RING_KM;
        const reportPrev = baseReportPrev * (inRing ? HQ_RING_REPORT_MULT : 1) * Nation.reportFactor(S, c);
        if (prev >= reportPrev) this._reportCity(c, inRing ? 'recon' : 'hospital');
        else if (c.reconUntil > S.simHours) this._reportCity(c, 'recon');
        else if (up.satRecon && hotRegions.has(c.region)) this._reportCity(c, 'sat');
      }
    }
  },

  _simulateStep(dtHours) {
    const S = this.state;
    const up = S.upgrades;
    const dtDays = dtHours / 24;
    const now = performance.now();
    const isC2Player = S.role === 'c2';

    const prevDayIndex = Math.floor((S.simHours + 1e-9) / 24);
    S.simHours += dtHours;
    const dayIndex = Math.floor((S.simHours + 1e-9) / 24);
    if (dayIndex > prevDayIndex) this._handleNewDay(dayIndex + 1);

    this._updateSquad();
    this._updateArkFlight();
    this._updateWhoAgents();
    // War-room chaos mechanics: supply cascade, superspreader hubs, ghost clusters, modifier expiry.
    if (S.simHours >= (S.nextSupplyH || 0)) { S.nextSupplyH = S.simHours + 2; this._updateSupply(); }
    if (S.hubs && S.hubs.length) S.hubs = S.hubs.filter(h => h.untilH > S.simHours);
    if (S.simHours >= (S.hubNextH || 0)) this._updateHubs();
    if (S.role === 'c2' && S.simHours >= (S.nextGhostH || 0)) this._updateGhosts();
    if (S.swans && S.swans.length) S.swans = S.swans.filter(w => w.untilH > S.simHours);
    if (!S.tickVec) S.tickVec = { air: 0, sea: 0, land: 0, local: 0, refugee: 0 };
    const whoActive = new Map();
    for (const u of S.who) {
      if (u.status === 'ACTIVE' && u.target) whoActive.set(u.target, (whoActive.get(u.target) || 0) + 1);
    }
    // National layer intra-day tick: blackout / water crisis morale, panic, secondary disease, unrest relief.
    Nation.onTick(this, dtDays);

    // 1. Local epidemic dynamics, city self-defense and militias
    const mut = S.mutations;
    let tickNew = 0;
    for (const c of S.cities) {
      if (c.infected > 4e-6) c.hadCases = true;
      if (c.infected <= 4e-6) {
        c.infected = 0;
        if (c.hadCases) this._eradicateCity(c);
        continue;
      }
      const prev = c.infected / c.pop;
      const wc = whoActive.get(c.id) || 0;
      const r = this.growthMult(c, wc);
      const evacMult = c.evac ? 0.7 : 1;

      const growth = r * c.infected * Math.max(0, 1 - prev) * dtDays;
      if (growth > 0) {
        c.infected += growth;
        tickNew += growth;
        S.dailyNew += growth;
        S.totalInfectionsEver += growth;
        S.hadOutbreak = true;
        S.tickVec.local += growth;
        if (S.vecCum) S.vecCum.local += growth;
      }
      if (c.labOnline) {
        const removed = c.infected * 0.025 * dtDays;
        c.infected -= removed;
        S.casualties += removed * evacMult;
      }
      // FOB field clinics actively heal the infected every tick (doubled by Mobile ICU & Field Antivirals).
      // AI C2 garrisons (Pathogen role) use the legacy recovery rate so the Pathogen campaign keeps its balance.
      if (c.fob) {
        const icu = up.icu ? 2 : 1;
        const fobScale = S.role === 'pathogen' ? 0.62 : 1;
        const cold = S.modifiers && S.simHours < S.modifiers.coldchainUntil ? 0.7 : 1;
        const removed = Math.min(c.infected, (c.infected * FOB_HEAL_RATE + c.pop * FOB_HEAL_FLAT) * icu * fobScale * cold * dtDays);
        c.infected -= removed;
        S.casualties += removed * evacMult;
      }
      // Field Hospital / Antiviral Surge: steady cure across its 5-day window alongside the -70% growth cut.
      if (S.simHours < c.surgeUntil) {
        const cold = S.modifiers && S.simHours < S.modifiers.coldchainUntil ? 0.7 : 1;
        const removed = Math.min(c.infected, (c.infected * SURGE_HEAL_RATE + c.pop * SURGE_HEAL_FLAT) * cold * Nation.surgeHealMult(S) * dtDays);
        c.infected -= removed;
        S.casualties += removed * evacMult;
      }
      // WHO/CDC rapid teams actively treat patients on site.
      if (wc > 0) {
        const response = (1 + 0.15 * (up.airlift || 0)) * (1 - 0.05 * up.stealth) * wc * (up.icu ? 1.15 : 1) * Nation.whoHealMult(S);
        const removed = Math.min(c.infected, (c.infected * WHO_HEAL_RATE + c.pop * WHO_HEAL_FLAT) * response * dtDays);
        c.infected -= removed;
        S.casualties += removed * evacMult;
      }
      if (S.cure > 2) {
        const kill = (S.cure / 100) * 2.1 * (1 - 0.08 * up.stealth);
        const removed = c.infected * kill * dtDays;
        c.infected -= removed;
        S.casualties += removed * evacMult;
      }
      // Cities fight back: population-based defense power, doubled by curfew/martial law and boosted by FOBs.
      // National Guard Mobilization doubles militia kill efficiency and keeps them fighting at any infection load.
      if (c.infected > 4e-6 && !c.revolt && !c.collapsed) {
        const prevNow = c.infected / c.pop;
        const def = this.defensePower(c);
        const eff = clamp(c.stability / 100, 0.2, 1) * clamp(c.morale / 100, 0.2, 1);
        let killRate = 0;
        if (prevNow <= 0.78 || up.guard) {
          const kg = up.guard ? 1.8 : 1;
          const load = up.guard ? Math.max(0.1, 1 - prevNow * 0.6) : 1 - prevNow * 0.85;
          killRate = (0.03 + (def / 100) * 0.13) * kg * load * eff;
        }
        const kills = Math.min(c.infected, c.infected * killRate * dtDays);
        if (kills > 0) {
          c.infected -= kills;
          S.casualties += kills * evacMult;
          S.stats.defenseKills += kills;
        }
      }
      if (!Number.isFinite(c.infected) || c.infected < 4e-6) c.infected = 0;
      if (c.infected > c.pop) c.infected = c.pop;
      // Eradication: active cases driven back to zero → containment bounty + morale boost.
      if (c.hadCases && c.infected <= 4e-6) this._eradicateCity(c);
    }

    // 2. Panic, national awareness and hospital reports
    this._updatePanicAndReports(dtDays);

    // 3. Transit vectors + covert carriers through locked borders
    for (const r of this.routes) {
      const pa = r.a.infected / r.a.pop;
      const pb = r.b.infected / r.b.pop;
      let origin, dest, op;
      if (pa >= pb) { origin = r.a; dest = r.b; op = pa; } else { origin = r.b; dest = r.a; op = pb; }
      if (op < 0.008 || origin.infected <= 1e-9) continue;
      const room = dest.pop - dest.infected;
      if (room < dest.pop * 0.03) continue;

      const lockedPath = r.a.borderLocked || r.b.borderLocked;
      let covert = false;
      let hazard;
      if (lockedPath) {
        const burstLvl = mut.burst || 0;
        if (up.stealth <= 0 && burstLvl <= 0) continue;
        covert = true;
        hazard = 0.055 * up.stealth * Math.pow(op, 0.55) * (1 + 0.10 * up.spore);
        if (burstLvl > 0) hazard += 0.020 * burstLvl * Math.pow(op, 0.55) * (1 + 0.05 * up.spore);
        if (r.type === 'sea') hazard *= 0.65;
        if (dest.fob && !dest.collapsed) hazard *= up.walls ? 0.2 : 0.4;
        if (dest.labOnline) hazard *= 0.85;
        if (whoActive.get(dest.id)) hazard *= 0.6;
      } else {
        hazard = 1.05 * Math.pow(op, 0.55) * (1 + 0.13 * up.spore) * (1 + 0.06 * up.vector);
        if (r.type === 'sea') hazard *= 0.62;
        if (dest.fob && !dest.collapsed) {
          // Reinforced Perimeter Walls doubles FOB quarantine strength against border breaches.
          const eff = clamp(0.42 * (up.walls ? 2 : 1) + 0.09 * (up.fobScreen || 0) - 0.05 * up.spore, 0.12, 0.9);
          hazard *= 1 - eff;
        }
        if (dest.labOnline) hazard *= 0.9;
        if (whoActive.get(dest.id)) hazard *= 0.6;
        if (isC2Player) {
          // AI Pathogen prefers unstable, low-FOB, unscanned destinations.
          hazard *= 1 + 0.35 * (1 - clamp(dest.stability / 100, 0, 1));
          if (!dest.fob) hazard *= 1.1;
          if (dest.collapsed) hazard *= 1.08;
          if (dest.reconUntil > S.simHours) hazard *= 0.8;
        }
      }
      const hub = (S.hubs || []).find(hb => hb.cityId === origin.id);
      if (hub) hazard *= hub.mult;
      if (S.modifiers && S.simHours < S.modifiers.airborneUntil) hazard *= 1.35;
      hazard *= Nation.jumpFactor(S, dest) * Nation.jumpHazardMult(S);
      if (hazard <= 0.0001) continue;

      const p = 1 - Math.exp(-hazard * dtDays);
      if (Math.random() >= p) continue;

      const seedAmt = covert
        ? Math.min(room, dest.pop * (0.00007 + 0.000018 * up.vector) * (1 + 0.04 * up.spore))
        : Math.min(room, dest.pop * (0.00018 + 0.000035 * up.vector) * (1 + 0.05 * up.spore));
      if (seedAmt <= 1e-6) continue;

      const isNewCountry = !S.cities.some(c => c.infected > 1e-9 && c.country === dest.country);
      dest.infected += seedAmt;
      tickNew += seedAmt;
      S.dailyNew += seedAmt;
      S.totalInfectionsEver += seedAmt;
      S.hadOutbreak = true;
      if (!S.firstCity) S.firstCity = origin.id;
      {
        const vk = r.type === 'sea' ? 'sea' : (r.type === 'air' && !r.auto ? 'air' : 'land');
        S.tickVec[vk] = (S.tickVec[vk] || 0) + seedAmt;
        if (S.vecCum) S.vecCum[vk] = (S.vecCum[vk] || 0) + seedAmt;
        if (S.vecEvents) S.vecEvents[vk] = (S.vecEvents[vk] || 0) + 1;
        if (covert) {
          if (!S.rogue) S.rogue = { breakthroughs: 0, smuggleRoutes: 0, disinfo: 0, disinfoUntil: -1, disinfoBoost: 0, lastBreakH: -999, lastSmuggleLogH: -999, nextDisinfoH: 0 };
          S.rogue.smuggleRoutes = (S.rogue.smuggleRoutes || 0) + 1;
          const sLog = S.role !== 'c2' || (dest.reported && origin.reported);
          if (sLog && S.simHours - (S.rogue.lastSmuggleLogH == null ? -999 : S.rogue.lastSmuggleLogH) >= 10) {
            S.rogue.lastSmuggleLogH = S.simHours;
            this.addLog('CORP', `BLACK-MARKET SMUGGLING ROUTE // ${origin.name.toUpperCase()} > ${dest.name.toUpperCase()} // COVERT CARRIER`, { cityId: dest.id });
          }
        }
      }

      const showEvent = !isC2Player || (dest.reported && origin.reported);
      if (showEvent) {
        const burstLabel = covert && up.stealth <= 0 ? 'SPORE BURST' : 'COVERT CARRIER';
        this.addLog('EPI', covert
          ? `${burstLabel} // ${origin.name.toUpperCase()} > ${dest.name.toUpperCase()}`
          : `TRANSIT VECTOR // ${origin.name.toUpperCase()} > ${dest.name.toUpperCase()}`);
        S.effects.push({ cityId: dest.id, type: covert ? 'smuggle' : 'jump', start: now, ...(covert ? EFFECT_CFG.smuggle : EFFECT_CFG.jump) });
        S.vectors.push({ route: r, fromId: origin.id, toId: dest.id, start: now, duration: covert ? 1200 : 1450, covert });
        if (covert) this.audio.smuggle();
        else if (isNewCountry) this.audio.sonar();
      }
    }

    // 4. Stability, government lockdowns, state collapse
    const dcfg = Nation.difficultyOf(S);
    const collapseEvents = [];
    for (const c of S.cities) {
      const prev = c.infected / c.pop;
      const panic = S.panic[c.country] || 0;
      if (!c.collapsed) {
        if (prev > 0.004) {
          let loss = prev * 6.1 * (1 + 0.18 * up.necrosis) * dcfg.collapse * dtDays;
          if (c.fob) loss *= 0.70;
          if (c.labOnline) loss *= 0.92;
          if (c.bastion) loss *= 0.55;
          c.stability -= loss;
        } else {
          c.stability = Math.min(c.baseStability, c.stability + (c.fob ? 1.8 : 1.4) * dtDays);
        }
        if (c.stability <= 0 && up.bunker && !c.revolt) {
          // Continuity of Government Bunker: loyal nations hold at the brink instead of collapsing.
          c.stability = 6;
        }
        if (c.stability <= 0) {
          c.stability = 0;
          c.collapsed = true;
          c.morale = 0;
          c.revolt = false;
          c.martialLaw = false;
          c.bastion = false;
          collapseEvents.push(c);
        }
      }
      if (!c.collapsed && c.lockSource !== 'C2' && c.lockSource !== 'GOVERNOR') {
        if (!c.borderLocked && prev > LOCKDOWN_INFECTION * dcfg.lockdownInf && prev < 0.58 && panic > LOCKDOWN_PANIC * dcfg.lockdownPanic + 15 * dcfg.lockdownPanic && c.morale >= 54 && c.stability > 20 && S.simHours >= c.govtCooldownUntil) {
          c.borderLocked = true;
          c.lockSource = 'GOV';
          S.stats.lockdowns++;
          this.addLog('GOV', `MARTIAL LOCKDOWN // ${c.name.toUpperCase()} // PANIC ${Math.round(panic)}%`);
          this.audio.alarm();
          this.addEffect(c.id, 'lock');
        } else if (c.borderLocked && c.lockSource === 'GOV' && (prev < 0.22 || prev >= 0.58 || panic < 26 || c.morale < 38)) {
          c.borderLocked = false;
          c.lockSource = null;
          this.addLog('GOV', `LOCKDOWN LIFTED // ${c.name.toUpperCase()}`);
        }
      }
    }
    for (const c of collapseEvents) {
      S.collapsedCountries.add(c.country);
      S.panic[c.country] = 100;
      S.stats.collapses++;
      this.addLog('GOV', `STATE COLLAPSE // ${c.name.toUpperCase()}`, { cityId: c.id });
      this.addEffect(c.id, 'collapse');
      this.audio.alarm(0.85);
      this.triggerShake(5.5, 0.38);
    }

    // 4b. Civil morale, revolts, HQ status, Last Bastion protocol
    for (const c of S.cities) {
      if (c.collapsed) { c.morale = 0; continue; }
      const prev = c.infected / c.pop;
      if (c.revolt) {
        if (c.morale >= MORALE_RESTORE && prev < 0.12) this._restoreOrder(c);
        else if (prev > 0.35) c.morale = Math.max(0, c.morale - 1.0 * dtDays);
        else if (prev < 0.22) c.morale = Math.min(MORALE_RESTORE, c.morale + 0.8 * dcfg.riotDecay * dtDays);
        continue;
      }
      let drain = 0;
      // Emergency Stimulus & Rationing halves morale loss from lockdowns and curfew/martial law.
      const mor = up.stimulus ? 0.5 : 1;
      if (prev > 0.002) drain += Math.min(7, prev * 7.5) * (1 + 0.28 * mut.frenzy) * dtDays;
      if (c.borderLocked) drain += 1.4 * mor * dtDays;
      if (c.martialLaw) drain += MARTIAL_MORALE_DRAIN * mor * dtDays;
      if (c.stability < 35) drain += 1.2 * dtDays;
      {
        const sup = S.supply || { med: 100, food: 100, energy: 100 };
        if (sup.food < 70) drain += (70 - sup.food) * 0.045 * dtDays;
        if (sup.med < 65) drain += (65 - sup.med) * 0.022 * dtDays;
      }
      const calm = prev < 0.015 && !c.borderLocked && !c.martialLaw && c.stability > 42;
      if (calm) c.morale = Math.min(c.baseMorale, c.morale + 2.8 * dcfg.riotDecay * dtDays);
      else c.morale = clamp(c.morale - drain * dcfg.unrest, 0, 100);
      if (c.bastion) c.morale = Math.max(30, c.morale);
      if (c.morale < MORALE_REVOLT) {
        if (c.bastion) c.morale = MORALE_REVOLT;
        else this._triggerRevolt(c);
      }
    }
    this._updateHqStatus();
    if (!S.bastionActive) this._triggerBastion();
    // Regional governors: autonomous barricades and emergency aid requests (C2 Director only).
    if (isC2Player) this._updateGovernors();

    // 5. Private BioCorp labs (local suppression and readiness)
    let onlineLabs = 0;
    for (const c of S.cities) {
      if (!c.lab) continue;
      if (c.collapsed) {
        if (c.labOnline) {
          c.labOnline = false;
          this.addLog('CORP', `BIOCORP LAB OFFLINE // ${c.name.toUpperCase()}`);
        }
      } else {
        const prev = c.infected / c.pop;
        if (c.labOnline && prev > 0.5) {
          c.labOnline = false;
          this.addLog('CORP', `BIOCORP LAB OFFLINE // ${c.name.toUpperCase()}`);
        } else if (!c.labOnline && prev < 0.28) {
          c.labOnline = true;
          this.addLog('CORP', `BIOCORP LAB RESTORED // ${c.name.toUpperCase()}`);
          this.addEffect(c.id, 'lab');
        }
      }
      if (c.labOnline) onlineLabs++;
    }

    // 6. Global cure research (outrage and fog aware)
    const total = this.recomputeTotals();
    const globalPrev = total / S.totalPop;
    S.peakInfectedPct = Math.max(S.peakInfectedPct, globalPrev * 100);
    const cureRate = this.cureVelocity();
    if (cureRate > 0) S.cure = Math.min(100, S.cure + cureRate * dtDays);

    // 7. AI opponent thinks every two simulated hours.
    if (S.role === 'pathogen') {
      if (S.simHours >= S.ai.c2.nextThink) {
        S.ai.c2.nextThink = S.simHours + 2;
        this._aiC2Think();
      }
    } else if (S.role === 'c2') {
      if (S.simHours >= S.ai.pathogen.nextThink) {
        S.ai.pathogen.nextThink = S.simHours + 2;
        this._aiPathogenThink();
      }
    }

    // 8. Telemetry ring buffer (every 6 in-game hours) + win / loss.
    if (S.simHours >= (S.nextTelemetryH || 0)) {
      S.nextTelemetryH = S.simHours + 6;
      this._recordTelemetry();
    }
    this.recomputeTotals();
    // 9. Adaptive news engine: tier evaluation, ticker dispatches, recovery steps and audio gates.
    News.tick(this);
    this._checkStepEnd();
  },

  _checkStepEnd() {
    const S = this.state;
    if (!S || S.ended) return true;
    if (S.totalInfected / S.totalPop >= WIN_SHARE) {
      this.endGame('pathogen', 'infection');
      return true;
    }
    if (S.collapsedCountries.size >= COLLAPSE_WIN_COUNT) {
      this.endGame('pathogen', 'collapse');
      return true;
    }
    if (S.cure >= 100) {
      S.cure = 100;
      this.endGame('c2', 'cure');
      return true;
    }
    if (S.hadOutbreak && S.totalInfected <= 1e-9) {
      // Every city must actually reach zero active cases (and pay its bounty) before eradication is declared.
      this._sweepEradications();
      for (const c of S.cities) c.infected = 0;
      S.totalInfected = 0;
      this.endGame('c2', 'eradicated');
      return true;
    }
    // Home seat loss: anarchy or full infection at the seat (or all home cities down) ends a C2 run,
    // unless the government relocated to a fortified bunker or the command ark.
    if (S.role === 'c2' && Nation.homeLost(S)) {
      this.endGame('pathogen', 'homeland');
      return true;
    }
    return false;
  },

  /* ── end-game scoring ──────────────────────────────────────────── */

  score(winner) {
    const S = this.state;
    const elapsed = Math.max(0.1, (S.simHours - START_HOURS) / 24);
    const peakPct = S.peakInfectedPct;
    const collapsed = S.collapsedCountries.size;
    const outbreak = Math.round(peakPct * 38);
    const collapse = collapsed * 140;
    const cure = Math.round(S.cure * 15);
    const tempo = winner === 'pathogen'
      ? Math.round(Math.max(0, 100 - elapsed) * 22)
      : Math.round(Math.max(0, 110 - elapsed) * 26);
    const victory = 1500;
    const containment = winner === 'c2' ? Math.round(Math.max(0, WIN_SHARE * 100 - peakPct) * 50) : 0;
    const total = victory + outbreak + collapse + cure + tempo + containment;
    let grade = 'C';
    if (winner === 'pathogen') {
      if (total >= 11000) grade = 'S';
      else if (total >= 9000) grade = 'A';
      else if (total >= 7200) grade = 'B';
    } else if (total >= 9000) grade = 'S';
    else if (total >= 7400) grade = 'A';
    else if (total >= 5600) grade = 'B';
    return { elapsed, peakPct, collapsed, outbreak, collapse, cure, tempo, containment, victory, total, grade };
  },

  endGame(winner, reason = null) {
    const S = this.state;
    if (S.ended) return;
    S.ended = true;
    S.winner = winner;
    S.winReason = reason || (winner === 'c2'
      ? (S.cure >= 100 ? 'cure' : 'eradicated')
      : (S.totalInfected / S.totalPop >= WIN_SHARE ? 'infection' : 'collapse'));
    S.speed = 0;
    S.peakDailyNew = Math.max(S.peakDailyNew, S.dailyNew);
    S.peakInfectedPct = Math.max(S.peakInfectedPct, (S.totalInfected / S.totalPop) * 100);
    if (winner === 'pathogen') {
      const why = S.winReason === 'homeland' ? 'HOME SEAT LOST' : S.winReason === 'collapse' ? 'GOVERNMENTS COLLAPSED' : '80% INFECTED';
      this.addLog('SYS', `SIMULATION COMPLETE // PATHOGEN VICTORY // ${why}`);
    } else {
      this.addLog('SYS', `SIMULATION COMPLETE // ${S.winReason === 'cure' ? 'CURE DEPLOYED' : 'OUTBREAK ERADICATED'}`);
    }
    this.audio.stopBroadcastAudio();
    this.audio.end(winner === 'pathogen');
    this.audio.stopAmbient();
    this.hooks.onEnd(winner);
  },

  _afterAction() {
    this.recomputeTotals();
    this._sweepEradications();
    this.recomputeTotals();
    if (!this.checkEnd()) this._recordTelemetry(true);
  },

  checkEnd() {
    const S = this.state;
    if (!S || !S.started || S.ended) return false;
    if (!S.hadOutbreak && S.totalInfectionsEver <= 1e-9) return false;
    return this._checkStepEnd();
  },

  /* ── role actions ──────────────────────────────────────────────── */

  upgradeDef(key) {
    const p = PATHOGEN_UPGRADES.find(d => d.key === key);
    if (p) return { def: p, role: 'pathogen' };
    const c = C2_UPGRADES.find(d => d.key === key);
    if (c) return { def: c, role: 'c2' };
    const t = C2_TECH.find(d => d.key === key);
    if (t) return { def: { ...t, max: 1, costs: [t.cost] }, role: 'c2', tech: true };
    return null;
  },

  actionPatientZero(city) {
    const S = this.state;
    if (!S || !S.started || S.ended || S.role !== 'pathogen') return { ok: false };
    if (S.totalInfectionsEver > 1e-9 || S.totalInfected > 1e-9 || city.infected > 1e-9) {
      return { ok: false, message: 'INDEX CASE ESTABLISHED', kind: 'warn' };
    }
    this.seedCity(city, 0.008, { sonar: false });
    this.addLog('EPI', `PATIENT ZERO // ${city.name.toUpperCase()}`);
    this.addEffect(city.id, 'seed');
    this.audio.spore();
    this.triggerShake(2.6, 0.22);
    this._afterAction();
    return { ok: true, message: `PATIENT ZERO // ${city.name.toUpperCase()}`, kind: 'p' };
  },

  actionSeedSpore(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'pathogen') return { ok: false, message: 'PATHOGEN ROLE REQUIRED', kind: 'warn' };
    if (Math.floor(S.dna) < COSTS.spore) return { ok: false, message: 'INSUFFICIENT DNA', kind: 'warn' };
    S.dna -= COSTS.spore;
    const amount = city.infected > 1e-9
      ? Math.max(0.002, city.pop * 0.00035)
      : Math.max(0.0016, city.pop * 0.00012);
    const add = this.seedCity(city, amount);
    this.addLog('EPI', `SPORE SEED // ${city.name.toUpperCase()} +${formatCount(add * 1e6)}`);
    this.addEffect(city.id, 'seed');
    this.audio.spore();
    this.triggerShake(2.2, 0.2);
    this._afterAction();
    return { ok: true, message: `SPORE SEED // ${city.name.toUpperCase()}`, kind: 'p' };
  },

  actionBreach(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'pathogen') return { ok: false, message: 'PATHOGEN ROLE REQUIRED', kind: 'warn' };
    if (!city.borderLocked) return { ok: false, message: 'BORDER ALREADY OPEN', kind: 'warn' };
    if (Math.floor(S.dna) < COSTS.breach) return { ok: false, message: 'INSUFFICIENT DNA', kind: 'warn' };
    S.dna -= COSTS.breach;
    const windowH = Math.round(40 + 8 * S.upgrades.spore);
    city.borderLocked = false;
    city.lockSource = null;
    city.govtCooldownUntil = S.simHours + windowH;
    const amount = Math.max(0.0022, city.pop * 0.0004);
    this.seedCity(city, amount);
    this.addLog('EPI', `BORDER BREACH // ${city.name.toUpperCase()} // ${windowH}H WINDOW`);
    this.addEffect(city.id, 'breach');
    this.audio.breach();
    this.triggerShake(3.6, 0.26);
    this._afterAction();
    return { ok: true, message: `BORDER BREACH // ${city.name.toUpperCase()}`, kind: 'p' };
  },

    actionUplink(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    if (!city || !S.countries.includes(city.country)) return { ok: false, message: 'INVALID NATION', kind: 'warn' };
    const country = city.country;
    if (this.commsBlackout(country)) return { ok: false, message: 'ACTION BLOCKED // NO LOCAL COMMS', kind: 'warn' };
    if (S.nation && country === S.nation.key) return { ok: false, message: 'HOME SEAT // DIRECT COMMAND LINK ALREADY ONLINE', kind: 'warn' };
    const A = S.aiNations && S.aiNations.countries;
    const st = A ? A[country] : null;
    if (st && S.simHours < (st.uplinkUntil == null ? -99 : st.uplinkUntil)) return { ok: false, message: `UPLINK WINDOW CLOSED // ${Math.ceil(st.uplinkUntil - S.simHours)}H`, kind: 'warn' };
    if (!S.coalition || (S.coalition.clout || 0) < 4) return { ok: false, message: 'INSUFFICIENT DIPLOMATIC CLOUT // NEED 4', kind: 'warn' };
    S.coalition.clout = Math.round((S.coalition.clout - 4) * 100) / 100;
    if (st) st.uplinkUntil = S.simHours + 6;
    const before = AI.jcaOf(S, country);
    const jca = AI.nudgeJca(S, country, 28) || before;
    this.addLog('GOV', `UPLINK // ${country.toUpperCase()} // AIRSPACE & RADAR SHARING REQUESTED // JCA ${jca.label}`, { cityId: city.id });
    this.addEffect(city.id, 'recon');
    this.addFloat(city.id, 'UPLINK', { sub: `JOINT COMMAND ALIGNMENT // ${jca.label}`, color: '130,198,176' });
    this.audio.recon();
    this._afterAction();
    return { ok: true, message: `UPLINK ACKNOWLEDGED // ${country.toUpperCase()} // JCA ${jca.label}${before.state !== jca.state ? '' : ' // RELATIONS HOLDING'}`, kind: 'c' };
  },

  // [AIRLIFT] online, or BLIND RESUPPLY DROP while the country is dark (no comms needed).
  actionJcaAirlift(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    if (!city || !S.countries.includes(city.country)) return { ok: false, message: 'INVALID NATION', kind: 'warn' };
    const country = city.country;
    const A = S.aiNations && S.aiNations.countries;
    const st = A ? A[country] : null;
    if (st && S.simHours < (st.airliftUntil == null ? -99 : st.airliftUntil)) return { ok: false, message: `AIRLIFT WINDOW CLOSED // ${Math.ceil(st.airliftUntil - S.simHours)}H`, kind: 'warn' };
    const COST_AIR = 15;
    if (S.funds < COST_AIR) return { ok: false, message: `INSUFFICIENT FUNDS // AIRLIFT $${COST_AIR}M`, kind: 'warn' };
    S.funds -= COST_AIR;
    const dark = this.commsBlackout(country);
    if (st) {
      st.airliftUntil = S.simHours + 4;
      st.treasury = Math.round(((st.treasury || 0) + 12) * 100) / 100;
      st.fuel = Math.min(100, Math.round(((st.fuel || 0) + 16) * 100) / 100);
      st.manpower = Math.round((st.manpower || 0) + 5);
    }
    if (!city.collapsed) {
      city.morale = Math.min(100, (city.morale || 0) + (dark ? 3 : 6));
      city.stability = Math.min(city.baseStability || 100, (city.stability || 0) + (dark ? 2 : 4));
    }
    S.stats.airlifts = (S.stats.airlifts || 0) + 1;
    this.addEffect(city.id, 'aid');
    this.audio.confirm();
    if (dark) {
      // Blind drop: supplies land, comms stay dead, JCA stays ISOLATED / DARK.
      this.addLog('AIR', `BLIND RESUPPLY // ${city.name.toUpperCase()} // NO LOCAL COMMS // CARGO DROPPED BY CHUTE`, { cityId: city.id });
      this.addFloat(city.id, `-$${COST_AIR}M`, { sub: 'BLIND RESUPPLY // NO LOCAL COMMS // FUEL + AMMO + MED KITS', color: '232,196,104' });
      this._afterAction();
      return { ok: true, message: `BLIND RESUPPLY DROP // ${country.toUpperCase()} // NO LOCAL COMMS // SUPPLIES DELIVERED`, kind: 'c' };
    }
    AI.onDiploAid(S, country, 'aid');
    const jca = AI.nudgeJca(S, country, 16) || AI.jcaOf(S, country);
    this.addLog('AIR', `AIRLIFT DELIVERED // ${city.name.toUpperCase()} // FUEL + AMMO + MED KITS // JCA ${jca.label}`, { cityId: city.id });
    this.addFloat(city.id, `-$${COST_AIR}M`, { sub: `AIRLIFT // FUEL + AMMO + MED KITS // JCA ${jca.label}`, color: '232,196,104' });
    this._afterAction();
    return { ok: true, message: `AIRLIFT DELIVERED // ${country.toUpperCase()} // FUEL + AMMO + MED KITS // JCA ${jca.label}`, kind: 'c' };
  },

  // [STAND DOWN / LOCK]: force a local cordon or withdraw joint assets.
  actionJcaCordon(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    if (!city || !S.countries.includes(city.country)) return { ok: false, message: 'INVALID NATION', kind: 'warn' };
    const country = city.country;
    if (this.commsBlackout(country)) return { ok: false, message: 'ACTION BLOCKED // NO LOCAL COMMS', kind: 'warn' };
    if (S.nation && country === S.nation.key) return { ok: false, message: 'HOME SEAT // USE CITY LOCKDOWN ORDERS', kind: 'warn' };
    const A = S.aiNations && S.aiNations.countries;
    const st = A ? A[country] : null;
    if (!st) return { ok: false, message: 'NATION NOT TRACKED', kind: 'warn' };
    const cs = [];
    for (const id of st.cityIds || []) { const c = S.byId.get(id); if (c) cs.push(c); }
    const sealed = (st.posture && (st.posture.border === 'SEALED' || st.posture.curfew)) || st.jca === 'ISOLATED' || (st.sealed && st.sealed.length > 0) || (st.martial && st.martial.length > 0);
    if (!sealed && S.simHours < (st.cordonUntil == null ? -99 : st.cordonUntil)) return { ok: false, message: `CORDON ORDER COOLDOWN // ${Math.ceil(st.cordonUntil - S.simHours)}H`, kind: 'warn' };
    st.cordonUntil = sealed ? -99 : S.simHours + 3;
    if (sealed) {
      // Withdraw joint assets and lift the AI cordon / martial locks.
      for (const c of cs) {
        if (c.collapsed) continue;
        if (c.borderLocked && c.lockSource === 'AI') { c.borderLocked = false; c.lockSource = null; c.govtCooldownUntil = S.simHours + 12; }
        if (c.martialLaw) c.martialLaw = false;
      }
      st.sealed = []; st.martial = []; st.aid = null; st.forceCordonUntil = -1;
      st.posture.border = 'OPEN'; st.posture.airspace = 'OPEN'; st.posture.curfew = false; st.posture.martial = false;
      AI.nudgeJca(S, country, 4);
      this.addLog('GOV', `STAND DOWN // ${country.toUpperCase()} // CORDON LIFTED // JOINT ASSETS WITHDRAWN`, { cityId: city.id });
      this.addAlert('gov', `STAND DOWN // ${country.toUpperCase()} // BORDERS REOPENED`, { ttlMs: 6500 });
      this.audio.lock();
      this._afterAction();
      return { ok: true, message: `STAND DOWN // ${country.toUpperCase()} // CORDON LIFTED // JOINT ASSETS WITHDRAWN`, kind: 'c' };
    }
    // Lock: force a hard local cordon (barbed-wire borders + city curfew).
    let n = 0;
    for (const c of cs) {
      if (c.collapsed || c.martialLaw) continue;
      if (!c.borderLocked) { c.borderLocked = true; c.lockSource = 'AI'; n++; }
      st.sealed.push(c.id);
    }
    st.sealed = [...new Set(st.sealed)];
    st.posture.border = 'SEALED'; st.posture.airspace = 'CLOSED'; st.posture.curfew = true;
    st.forceCordonUntil = S.simHours + 48;
    AI.nudgeJca(S, country, -4);
    this.addLog('GOV', `LOCK ORDER // ${country.toUpperCase()} // BORDERS SEALED WITH WIRE // ${n} CITIES UNDER CORDON`, { cityId: city.id });
    this.addAlert('gov', `LOCK ORDER // ${country.toUpperCase()} // BORDERS SEALED // CURFEW ACTIVE`, { ttlMs: 6500 });
    this.audio.lock();
    this._afterAction();
    return { ok: true, message: `LOCK ORDER // ${country.toUpperCase()} // BORDERS SEALED // ${n} CITIES UNDER CORDON`, kind: 'c' };
  },

  // Blind-op: short recon overflight window (~10 s at 1X) over a blacked-out country. Does not restore comms.
  actionReconOverflight(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    if (!city || !S.countries.includes(city.country)) return { ok: false, message: 'INVALID NATION', kind: 'warn' };
    const country = city.country;
    if (!this.commsBlackout(country)) return { ok: false, message: 'COUNTRY COMMS ONLINE // USE STANDARD RECON SWEEP', kind: 'warn' };
    const A = S.aiNations && S.aiNations.countries;
    const st = A ? A[country] : null;
    if (st && S.simHours < (st.reconCdUntil == null ? -99 : st.reconCdUntil)) return { ok: false, message: `OVERFLIGHT WINDOW CLOSED // ${Math.ceil(st.reconCdUntil - S.simHours)}H`, kind: 'warn' };
    if (S.funds < COSTS.recon) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
    S.funds -= COSTS.recon;
    const rec = S.comms[country];
    const revealH = (AI.RECON_REVEAL_H || 4);
    rec.reconUntilH = S.simHours + revealH;
    rec.lastReconH = S.simHours;
    if (st) st.reconCdUntil = S.simHours + 2;
    S.stats.recons = (S.stats.recons || 0) + 1;
    this.addLog('AIR', `RECON OVERFLIGHT // ${country.toUpperCase()} // LIVE TELEMETRY WINDOW ~10S // COMMS STILL DARK`, { cityId: city.id });
    this.addEffect(city.id, 'recon');
    this.addFloat(city.id, `-$${COSTS.recon}M`, { sub: 'RECON OVERFLIGHT // LIVE TELEMETRY ~10S // COMMS DARK', color: '108,176,226' });
    this.audio.recon();
    this._afterAction();
    return { ok: true, message: `RECON OVERFLIGHT // ${country.toUpperCase()} // LIVE TELEMETRY ~10S // COMMS STILL DARK`, kind: 'c' };
  },

  // Blind-op: scorched-earth / containment air strike on a blacked-out country. No local comms needed.
  actionContainmentStrike(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    if (!city) return { ok: false, message: 'NO TARGET', kind: 'warn' };
    if (!this.commsBlackout(city.country)) return { ok: false, message: 'BLIND STRIKE ONLY UNDER COMMS BLACKOUT', kind: 'warn' };
    if (city.collapsed) return { ok: false, message: 'SECTOR LOST // NO CONFIRMED TARGET', kind: 'warn' };
    if (S.simHours - (city.lastStrike == null ? -999 : city.lastStrike) < 30) return { ok: false, message: 'STRIKE COOLDOWN ACTIVE', kind: 'warn' };
    if (S.funds < COSTS.strike) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
    S.funds -= COSTS.strike;
    const rate = clamp(STRIKE_REDUCTION + (S.upgrades.drones ? 0.10 : 0) + 0.10, 0.05, 0.94);
    const pct = Math.round(rate * 100);
    const removed = (city.infected || 0) * rate;
    city.infected = Math.max(0, (city.infected || 0) - removed);
    if (city.infected < 4e-6) city.infected = 0;
    city.lastStrike = S.simHours;
    city.strikeUntil = S.simHours + 24;
    const sm = Nation.difficultyOf(S).strikeMorale;
    if (!city.collapsed) city.stability = Math.max(0, city.stability - STRIKE_STABILITY_HIT * Math.min(1.25, sm));
    city.morale = Math.max(0, (city.morale || 0) - 20 * sm);
    const collat = removed + Math.min(Math.max(0, city.pop - city.infected), city.pop * 0.003);
    S.casualties += collat;
    S.stats.strikes = (S.stats.strikes || 0) + 1;
    S.stats.collateral = +((S.stats.collateral || 0) + collat).toFixed(3);
    S.outrageUntil = S.simHours + OUTRAGE_HOURS;
    this.addLog('C2', `CONTAINMENT STRIKE // ${city.name.toUpperCase()} // -${pct}% CASES // BLIND // NO LOCAL COMMS`, { cityId: city.id });
    this.addEffect(city.id, 'strike');
    this.addFloat(city.id, `-${pct}% INF`, { sub: `CONTAINMENT STRIKE // BLIND // -$${COSTS.strike}M`, color: '232,132,86' });
    this._recordOp('strike', `CONTAINMENT STRIKE // ${city.name.toUpperCase()} // -${pct}% CASES // BLIND`, city.id);
    this.audio.strike();
    this.triggerShake(9, 0.5);
    this._afterAction();
    return { ok: true, message: `CONTAINMENT STRIKE // ${city.name.toUpperCase()} // -${pct}% CASES // BLIND`, kind: 'c' };
  },

  actionFob(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    { const block = this._consentFor(city); if (block) return block; }
    if (city.revolt) return { ok: false, message: 'HOSTILE CITY // FOB REJECTED', kind: 'warn' };
    // DECOMMISSION FOB: shut down an unneeded forward base to save its daily upkeep.
    if (city.fob) {
      city.fob = false;
      S.stats.decommissions = (S.stats.decommissions || 0) + 1;
      this.addLog('C2', `FOB DECOMMISSIONED // ${city.name.toUpperCase()} // UPKEEP SAVED $${FOB_UPKEEP}M/D`, { cityId: city.id });
      this.addEffect(city.id, 'fob');
      this.addFloat(city.id, 'FOB CLOSED', { sub: `UPKEEP SAVED +$${FOB_UPKEEP}M/D`, color: '104,170,224' });
      this.audio.confirm();
      this._afterAction();
      return { ok: true, message: `FOB DECOMMISSIONED // ${city.name.toUpperCase()} // +$${FOB_UPKEEP}M/D`, kind: 'c' };
    }
    const jcaInfo = AI.jcaOf(S, city.country);
    if (!city.fob && jcaInfo.state !== 'INTEGRATED') {
      return { ok: false, message: `FOB DENIED // ${city.country.toUpperCase()} JCA ${jcaInfo.label} // NEED INTEGRATED // USE UPLINK / AIRLIFT`, kind: 'warn' };
    }
    if (S.funds < COSTS.fob) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
    S.funds -= COSTS.fob;
    city.fob = true;
    S.stats.fobsBuilt++;

    if (!city.collapsed) city.stability = Math.min(city.baseStability, city.stability + 4);
    this.addLog('C2', `FOB DEPLOYED // ${city.name.toUpperCase()} // JCA ${jcaInfo.label} // FIELD CLINIC + QUARANTINE ACTIVE`, { cityId: city.id });
    this.addEffect(city.id, 'fob');
    this.addFloat(city.id, `-$${COSTS.fob}M`, { sub: 'FOB DEPLOYED // FIELD CLINIC + QUARANTINE', color: '104,170,224' });
    this.audio.confirm();
    this.triggerShake(1.8, 0.18);
    this._afterAction();
    return { ok: true, message: `FOB DEPLOYED // ${city.name.toUpperCase()}`, kind: 'c' };
  },

  actionBorder(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    { const block = this._consentFor(city); if (block) return block; }
    if (city.collapsed) return { ok: false, message: 'NO GOVERNMENT AUTHORITY', kind: 'warn' };
    if (city.revolt) return { ok: false, message: 'HOSTILE CITY // NO AUTHORITY', kind: 'warn' };
    if (!city.borderLocked) {
      if (S.funds < COSTS.lock) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
      S.funds -= COSTS.lock;
      city.borderLocked = true;
      city.lockSource = 'C2';
      city.govtCooldownUntil = 0;
      S.stats.c2Locks++;
      const fin = FINANCIAL_HUBS.includes(city.id);
      this.addLog('C2', `BORDER LOCKED // ${city.name.toUpperCase()} // C2 ORDER`, { cityId: city.id });
      if (fin) {
        this.addLog('ECO', `MARKET LOSS // ${city.name.toUpperCase()} // -$${FIN_LOCK_PENALTY}M/D`, { cityId: city.id });
        this.audio.market();
      }
      this.addEffect(city.id, 'lock');
      this.addFloat(city.id, `-$${COSTS.lock}M`, { sub: fin ? `BORDER LOCKED // -$${FIN_LOCK_PENALTY}M/D MARKET LOSS` : 'BORDER LOCKED // SPREAD SUPPRESSED', color: '130,170,198' });
      this.audio.lock();
      this._afterAction();
      return { ok: true, message: fin ? `BORDER LOCKED // ${city.name.toUpperCase()} // -$${FIN_LOCK_PENALTY}M/D` : `BORDER LOCKED // ${city.name.toUpperCase()}`, kind: 'c' };
    }
    // LIFT LOCKDOWN: reopening a cleared city is free and restores its tax revenue.
    if (COSTS.open > 0 && S.funds < COSTS.open) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
    if (COSTS.open > 0) S.funds -= COSTS.open;
    city.borderLocked = false;
    city.lockSource = null;
    city.govtCooldownUntil = S.simHours + 24;
    this.addLog('C2', `LOCKDOWN LIFTED // ${city.name.toUpperCase()} // C2 ORDER // TAX REVENUE RESTORED`, { cityId: city.id });
    this.addEffect(city.id, 'lock');
    this.addFloat(city.id, 'LOCKDOWN LIFTED', { sub: 'TAX REVENUE RESTORED', color: '130,198,176' });
    this.audio.lock();
    this._afterAction();
    return { ok: true, message: `LOCKDOWN LIFTED // ${city.name.toUpperCase()} // REVENUE RESTORED`, kind: 'c' };
  },

  actionStrike(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    { const block = this._consentFor(city); if (block) return block; }
    if (!this.isCityVisible(city)) return { ok: false, message: 'NO CONFIRMED TARGET', kind: 'warn' };
    if (city.infected <= 1e-6) return { ok: false, message: 'NO ACTIVE TARGET', kind: 'warn' };
    if (S.simHours - city.lastStrike < 30) return { ok: false, message: 'STRIKE COOLDOWN ACTIVE', kind: 'warn' };
    if (S.funds < COSTS.strike) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
    S.funds -= COSTS.strike;
    // Precision Drone & Jet Sorties raises strike accuracy (+10% elimination).
    const rate = clamp(STRIKE_REDUCTION + (S.upgrades.drones ? 0.10 : 0), 0.05, 0.92);
    const pct = Math.round(rate * 100);
    const removed = city.infected * rate;
    city.infected = Math.max(0, city.infected - removed);
    city.hadCases = city.hadCases || removed > 0;
    if (city.infected < 4e-6) city.infected = 0;
    city.lastStrike = S.simHours;
    city.strikeUntil = S.simHours + 24;
    const sm = Nation.difficultyOf(S).strikeMorale;
    if (!city.collapsed) city.stability = Math.max(0, city.stability - STRIKE_STABILITY_HIT * Math.min(1.25, sm));
    city.morale = Math.max(0, city.morale - 18 * sm);
    S.casualties += removed + Math.min(Math.max(0, city.pop - city.infected), city.pop * 0.002);
    S.stats.strikes++;
    S.outrageUntil = S.simHours + OUTRAGE_HOURS;
    this.addLog('C2', `CBRN STRIKE // ${city.name.toUpperCase()} // -${pct}% CASES`, { cityId: city.id });
    this.addLog('GOV', `GLOBAL OUTRAGE // CURE RATE -50% // 5 DAYS`);
    this.addEffect(city.id, 'strike');
    this.addFloat(city.id, `-${pct}% INF`, { sub: `CBRN STRIKE // -$${COSTS.strike}M // -${formatCount(removed * 1e6)} CASES`, color: '232,132,86' });
    S.stats.collateral = +((S.stats.collateral || 0) + removed + Math.min(Math.max(0, city.pop - city.infected), city.pop * 0.002)).toFixed(3);
    this._recordOp('strike', `CBRN STRIKE // ${city.name.toUpperCase()} // -${pct}% CASES // COLLATERAL ${formatCount(removed * 1e6)}`, city.id);
    this.audio.strike();
    this.audio.outrage();
    this.triggerShake(10, 0.55);
    this._afterAction();
    return { ok: true, message: `CBRN STRIKE CONFIRMED // ${city.name.toUpperCase()} // -${pct}%`, kind: 'c' };
  },

  actionRecon(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    if (S.simHours - S.lastRecon < this.reconCooldownH()) return { ok: false, message: 'RECON COOLDOWN ACTIVE', kind: 'warn' };
    if (S.funds < COSTS.recon) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
    S.funds -= COSTS.recon;
    S.lastRecon = S.simHours;
    S.stats.recons++;
    let anomalies = 0;
    for (const c of S.cities) {
      if (haversineKm(city, c) > RECON_RADIUS_KM) continue;
      c.reconUntil = S.simHours + 48;
      if (c.infected > 4e-6) {
        anomalies++;
        if (!c.reported) this._reportCity(c, 'recon');
      }
    }
    for (const c of S.cities) if (c.ghostH > 0 && haversineKm(city, c) <= RECON_RADIUS_KM) this._resolveGhost(c, 'RECON');
    this.addLog('C2', `RECON SWEEP // ${city.name.toUpperCase()} // ${anomalies} ANOMAL${anomalies === 1 ? 'Y' : 'IES'}`, { cityId: city.id });
    this.addEffect(city.id, 'recon');
    this.addFloat(city.id, `-$${COSTS.recon}M`, { sub: `RECON SWEEP // ${anomalies} ANOMAL${anomalies === 1 ? 'Y' : 'IES'}`, color: '108,176,226' });
    this.audio.recon();
    this._afterAction();
    return { ok: true, message: `RECON SWEEP // ${anomalies} ANOMAL${anomalies === 1 ? 'Y' : 'IES'}`, kind: 'c' };
  },

  /* ── executive powers: field hospital, stimulus, evacuation, vaccine, orbital, aid ── */

  actionSurge(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    { const block = this._consentFor(city); if (block) return block; }
    if (city.collapsed || city.revolt) return { ok: false, message: 'NO GOVERNMENT AUTHORITY', kind: 'warn' };
    if (S.simHours < city.surgeUntil) return { ok: false, message: `FIELD HOSPITAL ACTIVE // ${Math.ceil(city.surgeUntil - S.simHours)}H LEFT`, kind: 'warn' };
    if (S.funds < COSTS.surge) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
    S.funds -= COSTS.surge;
    city.surgeUntil = S.simHours + SURGE_HOURS;
    S.stats.surges = (S.stats.surges || 0) + 1;
    this.addLog('MED', `FIELD HOSPITAL / ANTIVIRAL SURGE // ${city.name.toUpperCase()} // GROWTH -70% // 5-DAY CURE`, { cityId: city.id });
    this.addAlert('med', `FIELD HOSPITAL ONLINE // ${city.name.toUpperCase()} // GROWTH -70% // 5 DAYS`, { ttlMs: 6500 });
    this.addEffect(city.id, 'surge');
    this.addFloat(city.id, `-$${COSTS.surge}M`, { sub: 'FIELD HOSPITAL // ANTIVIRAL SURGE 5D', color: '112,214,168' });
    this.audio.evac();
    this.audio.confirm();
    this._afterAction();
    return { ok: true, message: `FIELD HOSPITAL // ${city.name.toUpperCase()} // 5-DAY SURGE`, kind: 'c' };
  },

  actionStimulus(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    { const block = this._consentFor(city); if (block) return block; }
    if (city.collapsed) return { ok: false, message: 'NO GOVERNMENT AUTHORITY', kind: 'warn' };
    if (S.simHours < city.stimulusUntil) return { ok: false, message: `STIMULUS COOLDOWN // ${Math.ceil(city.stimulusUntil - S.simHours)}H`, kind: 'warn' };
    if (S.funds < COSTS.stimulus) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
    S.funds -= COSTS.stimulus;
    city.morale = Math.min(100, city.morale + 20);
    city.stability = Math.min(city.baseStability, city.stability + 6);
    city.stimulusUntil = S.simHours + STIMULUS_COOLDOWN_H;
    let restored = false;
    if (city.revolt && city.morale >= MORALE_RESTORE) { this._restoreOrder(city); restored = true; }
    else if (!city.revolt) { city.stability = Math.min(city.baseStability, city.stability + 2); }
    S.stats.stimuli = (S.stats.stimuli || 0) + 1;
    this.addLog('GOV', `STIMULUS / RATION DROP // ${city.name.toUpperCase()} // -$${COSTS.stimulus}M // MORALE +20${restored ? ' // ORDER RESTORED' : ''}`, { cityId: city.id });
    this.addAlert('aid', `STIMULUS DELIVERED // ${city.name.toUpperCase()} // MORALE +20${restored ? ' // ORDER RESTORED' : ''}`, { ttlMs: 6500 });
    this.addEffect(city.id, 'aid');
    this.addFloat(city.id, `-$${COSTS.stimulus}M`, { sub: `STIMULUS // MORALE +20${restored ? ' // ORDER RESTORED' : ''}`, color: '232,196,104' });
    this.audio.confirm();
    this._afterAction();
    return { ok: true, message: `STIMULUS DELIVERED // ${city.name.toUpperCase()} // MORALE +20${restored ? ' // ORDER RESTORED' : ''}`, kind: 'c' };
  },

  actionEvac(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    { const block = this._consentFor(city); if (block) return block; }
    if (city.collapsed || city.revolt) return { ok: false, message: 'NO GOVERNMENT AUTHORITY', kind: 'warn' };
    city.evac = !city.evac;
    if (city.evac) {
      S.stats.evacs = (S.stats.evacs || 0) + 1;
      this.addLog('GOV', `MANDATORY EVACUATION // ${city.name.toUpperCase()} // SAFE ZONES OPEN // CASUALTIES -30% // CURE DATA +`, { cityId: city.id });
      this.addAlert('evac', `SAFE ZONE ACTIVE // ${city.name.toUpperCase()} // CIVILIANS SHELTERED`, { ttlMs: 6500 });
      this.addEffect(city.id, 'evac');
      this.addFloat(city.id, 'EVAC ACTIVE', { sub: 'SAFE ZONES // CASUALTIES -30% // CURE DATA +', color: '126,206,176' });
      this.audio.evac();
      this._afterAction();
      return { ok: true, message: `MANDATORY EVACUATION // ${city.name.toUpperCase()} // SAFE ZONES OPEN`, kind: 'c' };
    }
    this.addLog('GOV', `EVACUATION STOOD DOWN // ${city.name.toUpperCase()} // RESIDENTS RETURNING`, { cityId: city.id });
    this.addEffect(city.id, 'evac');
    this.addFloat(city.id, 'EVAC STOOD DOWN', { sub: 'RESIDENTS RETURNING', color: '182,196,204' });
    this.audio.confirm();
    this._afterAction();
    return { ok: true, message: `EVACUATION STOOD DOWN // ${city.name.toUpperCase()}`, kind: 'c' };
  },

  actionVaccine(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    { const block = this._consentFor(city); if (block) return block; }
    if (!Nation.cureReady(S)) return { ok: false, message: `VACCINE PROGRAM LOCKED // ${Nation.cureGateReason(S)} // PROCURE BSL SUITE + LAB TECHNICIAN`, kind: 'warn' };
    if (!S.upgrades.mab) return { ok: false, message: 'MONOCLONAL ANTIBODY ROLLOUT REQUIRED', kind: 'warn' };
    if (!this.isCityVisible(city)) return { ok: false, message: 'NO CONFIRMED TARGET', kind: 'warn' };
    if (city.infected <= 1e-6) return { ok: false, message: 'NO ACTIVE CASES', kind: 'warn' };
    if (S.simHours < city.vaccineUntil) return { ok: false, message: `VACCINE BOOSTER WINDOW // ${Math.ceil(city.vaccineUntil - S.simHours)}H`, kind: 'warn' };
    const esc = S.modifiers && S.simHours < S.modifiers.vaccineEscapeUntil;
    const rate = esc ? 0.25 : 0.50;
    const pct = Math.round(rate * 100);
    const removed = city.infected * rate;
    city.infected = Math.max(0, city.infected - removed);
    city.hadCases = city.hadCases || removed > 0;
    if (city.infected < 4e-6) city.infected = 0;
    city.vaccineUntil = S.simHours + VACCINE_COOLDOWN_H;
    S.stats.vaccines = (S.stats.vaccines || 0) + 1;
    this.addLog('MED', `VACCINE DOSE DEPLOYED // ${city.name.toUpperCase()} // -${pct}% CASES (${formatCount(removed * 1e6)} DOSED)${esc ? ' // VACCINE ESCAPE' : ''}`, { cityId: city.id });
    this.addEffect(city.id, 'surge');
    this.addFloat(city.id, `-${pct}% INF`, { sub: `VACCINE DOSE // -${formatCount(removed * 1e6)} CASES${esc ? ' // VACCINE ESCAPE' : ''}`, color: '112,214,168' });
    this.audio.confirm();
    this._afterAction();
    return { ok: true, message: `VACCINE DOSE DEPLOYED // ${city.name.toUpperCase()} // -50% CASES`, kind: 'c' };
  },

  actionOrbital(city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    { const block = this._consentFor(city); if (block) return block; }
    if (!S.upgrades.orbital) return { ok: false, message: 'ORBITAL CBRN CLEANSE GRID REQUIRED', kind: 'warn' };
    if (!this.isCityVisible(city)) return { ok: false, message: 'NO CONFIRMED TARGET', kind: 'warn' };
    if (city.infected <= 1e-6) return { ok: false, message: 'NO ACTIVE TARGET', kind: 'warn' };
    if (S.simHours < S.orbitalReadyH) return { ok: false, message: `ORBITAL GRID RECHARGING // ${Math.ceil(S.orbitalReadyH - S.simHours)}H`, kind: 'warn' };
    if (S.funds < COSTS.orbital) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
    S.funds -= COSTS.orbital;
    const removed = city.infected * ORBITAL_KILL_RATE;
    city.infected = Math.max(0, city.infected - removed);
    city.hadCases = city.hadCases || removed > 0;
    if (city.infected < 4e-6) city.infected = 0;
    city.sterileUntil = S.simHours + 96;
    city.strikeUntil = S.simHours + 96;
    city.lastStrike = S.simHours;
    S.orbitalReadyH = S.simHours + ORBITAL_COOLDOWN_H;
    if (!city.collapsed) city.stability = Math.max(0, city.stability - 4); // low collateral: no civilian deaths, no outrage
    S.stats.orbitalStrikes = (S.stats.orbitalStrikes || 0) + 1;
    this.addLog('C2', `ORBITAL CBRN CLEANSE // ${city.name.toUpperCase()} // -${Math.round(ORBITAL_KILL_RATE * 100)}% CASES // ZONE STERILIZED 96H // LOW COLLATERAL`, { cityId: city.id });
    this.addAlert('orbital', `ORBITAL CLEANSE COMPLETE // ${city.name.toUpperCase()} // PRECISION STERILIZATION`, { ttlMs: 8000 });
    this.addEffect(city.id, 'orbital');
    this.addFloat(city.id, `-${Math.round(ORBITAL_KILL_RATE * 100)}% INF`, { sub: `ORBITAL CLEANSE // -$${COSTS.orbital}M // ZONE STERILE 96H`, color: '118,214,255' });
    this._recordOp('orbital', `ORBITAL CBRN CLEANSE // ${city.name.toUpperCase()} // -${Math.round(ORBITAL_KILL_RATE * 100)}% CASES`, city.id);
    this.audio.jet();
    this.audio.confirm();
    this.triggerShake(6, 0.4);
    this._afterAction();
    return { ok: true, message: `ORBITAL CLEANSE // ${city.name.toUpperCase()} // -${Math.round(ORBITAL_KILL_RATE * 100)}% // ZONE STERILIZED`, kind: 'c' };
  },

  actionAidRequest(id, approve) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    const idx = (S.aidRequests || []).findIndex(r => r.id === Number(id));
    if (idx < 0) return { ok: false, message: 'REQUEST CLOSED', kind: 'warn' };
    const req = S.aidRequests[idx];
    const c = S.byId.get(req.cityId);
    if (approve && S.funds < req.amount) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
    S.aidRequests.splice(idx, 1);
    if (approve) {
      S.funds -= req.amount;
      S.stats.aidApproved = (S.stats.aidApproved || 0) + 1;
      let restored = false;
      if (c && !c.collapsed) {
        c.morale = Math.min(100, c.morale + 18);
        c.stability = Math.min(c.baseStability, c.stability + 10);
        if (c.revolt && c.morale >= MORALE_RESTORE) { this._restoreOrder(c); restored = true; }
        else if (!c.revolt) { c.stability = Math.min(c.baseStability, c.stability + 2); }
        this.addLog('GOV', `AID APPROVED // ${req.cityLabel} // -$${req.amount}M // MORALE +18 // ORDER SECURED${restored ? ' // ORDER RESTORED' : ''}`, { cityId: req.cityId });
        this.addEffect(req.cityId, 'aid');
        this.addFloat(req.cityId, `-$${req.amount}M`, { sub: `AID APPROVED // MORALE +18${restored ? ' // ORDER RESTORED' : ''}`, color: '232,196,104' });
      } else {
        this.addLog('GOV', `AID APPROVED // ${req.cityLabel} // -$${req.amount}M`, {});
      }
      this.audio.confirm();
      this._afterAction();
      return { ok: true, message: `AID APPROVED // ${req.cityLabel} // -$${req.amount}M // MORALE +18`, kind: 'c' };
    }
    S.stats.aidDenied = (S.stats.aidDenied || 0) + 1;
    if (c && !c.collapsed) {
      c.morale = Math.max(0, c.morale - 6);
      if (!c.revolt) c.stability = Math.max(0, c.stability - 3);
      this.addLog('GOV', `AID DENIED // ${req.cityLabel} // LOCAL UNREST // MORALE -6`, { cityId: req.cityId });
      this.addEffect(req.cityId, 'lock');
      this.addFloat(req.cityId, 'AID DENIED', { sub: 'MORALE -6 // LOCAL UNREST', color: '236,112,104' });
    } else {
      this.addLog('GOV', `AID DENIED // ${req.cityLabel}`, {});
    }
    this.audio.alarm(0.45);
    this._afterAction();
    return { ok: true, message: `AID DENIED // ${req.cityLabel} // MORALE -6`, kind: 'warn' };
  },

  _airSortie(type, city) {
    const S = this.state;
    const def = AIR_TYPES[type];
    if (!S || !def || !city) return { ok: false };
    const st = this.airState(type);
    if (st.ready <= 0) return { ok: false, message: `${def.name} // REARMING`, kind: 'warn' };
    const idx = S.air[type].findIndex(t => t <= S.simHours);
    if (idx < 0) return { ok: false, message: `${def.name} // REARMING`, kind: 'warn' };
    if (type !== 'helicopter' && (!this.isCityVisible(city) || city.infected <= 1e-6)) {
      return { ok: false, message: 'NO CONFIRMED TARGET', kind: 'warn' };
    }
    const mult = this.militaryMult();
    // Command-ark radar cover cuts turnaround time for sorties inside the HQ ring.
    const inCover = this.hqCovers(city);
    S.air[type][idx] = S.simHours + this.airCooldownH(type) * (inCover ? HQ_RING_AIR_MULT : 1);
    S.stats.airSorties++;
    let msg = '';

    if (type === 'helicopter') {
      S.stats.helis++;
      if (city.ghostH > 0) this._resolveGhost(city, 'HELI SWEEP');
      const boost = Math.round(15 * mult);
      city.morale = Math.min(100, city.morale + boost);
      if (!city.collapsed) city.stability = Math.min(city.baseStability, city.stability + 4 * mult);
      city.medicUntil = S.simHours + 24;
      if (city.infected > 4e-6) {
        const removed = Math.min(city.infected, city.infected * 0.08 * mult);
        city.infected -= removed;
        city.hadCases = true;
      }
      if (city.infected < 4e-6) city.infected = 0;
      // Infected city: the heli also drops the 4-operator strike squad for a timed Ground Sweep & Sample Extraction.
      let sweepRes = null;
      if (city.infected > 4e-6) sweepRes = this._launchSweep(city);
      this.addLog('AIR', `HELICOPTER AIRLIFT // ${city.name.toUpperCase()} // EVAC + MEDICS // MORALE +${boost}${sweepRes && sweepRes.ok ? ' // GROUND SWEEP TASKED' : ''}`, { cityId: city.id });
      this.addEffect(city.id, 'evac');
      this.addFloat(city.id, `+${boost} MORALE`, {
        sub: sweepRes && sweepRes.ok ? `SQUAD DEPLOYED // GROUND SWEEP ETA ${Math.ceil(sweepRes.returnH - S.simHours)}H` : 'AIRLIFT // EVAC + MEDICS 24H',
        color: '126,206,176'
      });
      this._recordOp('heli', `HELICOPTER AIRLIFT // ${city.name.toUpperCase()} // MORALE +${boost}${sweepRes && sweepRes.ok ? ' // SQUAD DEPLOYED' : ''}`, city.id);
      this.audio.evac();
      msg = `AIRLIFT // ${city.name.toUpperCase()} // MORALE +${boost}`;
      if (sweepRes && sweepRes.ok) msg = `GROUND SWEEP // ${city.name.toUpperCase()} // SQUAD DEPLOYED // ETA ${Math.ceil(sweepRes.returnH - S.simHours)}H`;
    } else if (type === 'jet') {
      S.stats.jets++;
      // Strike Jets eliminate 45% of active local infected immediately (+10% with Precision Drone & Jet Sorties).
      const rate = clamp((JET_KILL_RATE * (1 - 0.22 * (S.mutations.hide || 0)) + (S.upgrades.drones ? 0.10 : 0)) * Nation.strikeFactor(S, 'jet'), 0.05, 0.78);
      const pct = Math.round(rate * 100);
      const removed = city.infected * rate;
      city.infected = Math.max(0, city.infected - removed);
      city.hadCases = city.hadCases || removed > 0;
      if (city.infected < 4e-6) city.infected = 0;
      S.casualties += removed;
      const collateral = S.upgrades.drones ? 0.5 : 1;
      const sm = Nation.difficultyOf(S).strikeMorale;
      city.morale = Math.max(0, city.morale - 2 * collateral * sm);
      if (!city.collapsed) city.stability = Math.max(0, city.stability - 2 * collateral * sm);
      this.addLog('AIR', `STRIKE JET // ${city.name.toUpperCase()} // -${pct}% CASES IMMEDIATE // PRECISION`, { cityId: city.id });
      this.addEffect(city.id, 'jet');
      this.addFloat(city.id, `-${pct}% INF`, { sub: `STRIKE JET // -${formatCount(removed * 1e6)} CASES`, color: '170,210,236' });
      S.stats.collateral = +((S.stats.collateral || 0) + removed).toFixed(3);
      this._recordOp('jet', `JET SORTIE // ${city.name.toUpperCase()} // -${pct}% CASES // PRECISION`, city.id);
      this.audio.jet();
      msg = `STRIKE JET // ${city.name.toUpperCase()} // -${pct}% CASES`;
    } else {
      S.stats.bombers++;
      // Heavy Bombers eliminate 85% of active local infected immediately and sterilize the zone.
      const rate = clamp((BOMBER_KILL_RATE + (S.upgrades.drones ? 0.05 : 0)) * Nation.strikeFactor(S, 'bomber'), 0.05, 0.97);
      const pct = Math.round(rate * 100);
      const removed = city.infected * rate;
      city.infected = Math.max(0, city.infected - removed);
      city.hadCases = city.hadCases || removed > 0;
      if (city.infected < 4e-6) city.infected = 0;
      S.casualties += removed;
      const civDead = Math.min(Math.max(0, city.pop - city.infected), city.pop * 0.008 * mult * (S.upgrades.drones ? 0.5 : 1));
      S.civilianDeaths += civDead;
      S.casualties += civDead;
      const sm = Nation.difficultyOf(S).strikeMorale;
      city.morale = Math.max(0, city.morale - 30 * sm);
      city.stability = Math.max(0, city.stability - 40 * Math.min(1.25, sm));
      city.infraUntil = S.simHours + 96;               // high GDP damage: output cut to 35% for 4 days
      city.strikeUntil = S.simHours + STERILE_HOURS;
      city.sterileUntil = S.simHours + STERILE_HOURS;  // zone sterilization: growth suppressed 85% for 72h
      // Heavy Bomber strikes harden the target nation (JCA nudge down).
      AI.nudgeJca(S, city.country, Math.round(-22 * sm));
      this.addLog('AIR', `HEAVY BOMBER // ${city.name.toUpperCase()} // -${pct}% CASES // ZONE STERILIZED 72H // INFRASTRUCTURE DAMAGED`, { cityId: city.id });
      this.addAlert('air', `THERMOBARIC STRIKE // ${city.name.toUpperCase()} // MORALE -30 // INFRASTRUCTURE HIT`, { ttlMs: 8000 });
      this.addEffect(city.id, 'bomber');
      this.addFloat(city.id, `-${pct}% INF`, { sub: `HEAVY BOMBER // -${formatCount(removed * 1e6)} CASES`, color: '244,146,88' });
      S.stats.collateral = +((S.stats.collateral || 0) + removed + civDead).toFixed(3);
      this._recordOp('bomber', `BOMBER SORTIE // ${city.name.toUpperCase()} // -${pct}% CASES // STERILE 72H // COLLATERAL ${formatCount((removed + civDead) * 1e6)}`, city.id);
      this.audio.bomber();
      this.triggerShake(13, 0.6);
      msg = `HEAVY BOMBER // ${city.name.toUpperCase()} // -${pct}% // ZONE STERILIZED // NATION HARDENED`;
    }
    return { ok: true, message: msg, kind: 'c' };
  },

  actionAir(type, city) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (S.role !== 'c2') return { ok: false, message: 'AIR WING UNDER C2 COMMAND', kind: 'warn' };
    if (!AIR_TYPES[type] || !city) return { ok: false };
    { const block = this._consentFor(city); if (block) return block; }
    if (city.collapsed && type !== 'helicopter') return { ok: false, message: 'NO CONFIRMED TARGET', kind: 'warn' };
    const res = this._airSortie(type, city);
    if (res.ok) this._afterAction();
    return res;
  },

  actionMartial(city, internal = false) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    if (!internal && S.role !== 'c2') return { ok: false, message: 'C2 ROLE REQUIRED', kind: 'warn' };
    if (!internal) { const block = this._consentFor(city); if (block) return block; }
    if (city.collapsed) return { ok: false, message: 'NO GOVERNMENT AUTHORITY', kind: 'warn' };
    if (city.revolt) return { ok: false, message: 'HOSTILE CITY // NO AUTHORITY', kind: 'warn' };
    city.martialLaw = !city.martialLaw;
    if (city.martialLaw) {
      city.stability = Math.min(city.baseStability, city.stability + 6);
      S.stats.martialLaw++;
      this.addLog('GOV', `CURFEW / MARTIAL LAW IMPOSED // ${city.name.toUpperCase()} // TRANSMISSION -65% // MILITIA DEF ×2 // MORALE -${MARTIAL_MORALE_DRAIN}%/DAY`, { cityId: city.id });
      this.addAlert('martial', `CURFEW IMPOSED // ${city.name.toUpperCase()} // TRANSMISSION -65% // MILITIA DEFENSE DOUBLED`, { ttlMs: 6500 });
      this.addEffect(city.id, 'lock');
      this.addFloat(city.id, 'CURFEW IMPOSED', { sub: 'SPREAD -65% // MILITIA DEF ×2', color: '130,170,198' });
      this.audio.lock();
      this._afterAction();
      return { ok: true, message: `CURFEW / MARTIAL LAW // ${city.name.toUpperCase()} // SPREAD -65%`, kind: 'c' };
    }
    this.addLog('GOV', `CURFEW / MARTIAL LAW LIFTED // ${city.name.toUpperCase()}`, { cityId: city.id });
    this.addEffect(city.id, 'lock');
    this.addFloat(city.id, 'CURFEW LIFTED', { sub: 'MORALE DRAIN STOPPED', color: '182,196,204' });
    this.audio.confirm();
    this._afterAction();
    return { ok: true, message: `CURFEW LIFTED // ${city.name.toUpperCase()}`, kind: 'c' };
  },

  actionUpgrade(key) {
    const S = this.state;
    if (!S || !S.started || S.ended) return { ok: false };
    const info = this.upgradeDef(key);
    if (!info) return { ok: false };
    const { def, role } = info;
    if (S.role !== role) return { ok: false, message: 'ROLE MISMATCH', kind: 'warn' };
    if (info.tech) {
      // C2 Director Tech Tree node: single tier, locked until the previous tier in its branch is online.
      const lvl = S.upgrades[key] || 0;
      if (lvl >= 1) return { ok: false, message: 'TECH ALREADY ONLINE', kind: 'warn' };
      if (def.requires && !(S.upgrades[def.requires] >= 1)) return { ok: false, message: 'PREREQUISITE TIER REQUIRED', kind: 'warn' };
      if (S.funds < def.cost) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
      S.funds -= def.cost;
      S.upgrades[key] = 1;
      S.stats.playerUpgrades++;
      this.addLog('C2', `TECH ONLINE // ${def.name} // ${def.desc}`, {});
      this.audio.confirm();
      return { ok: true, message: `${def.name} // ONLINE`, kind: 'c' };
    }
    if (role === 'c2') return { ok: false, message: 'DOCTRINE RETIRED // USE C2 TECH TREE', kind: 'warn' };
    const lvl = S.upgrades[key];
    if (lvl >= def.max) return { ok: false, message: 'MAX TIER REACHED', kind: 'warn' };
    const cost = def.costs[lvl];
    if (role === 'pathogen') {
      if (Math.floor(S.dna) < cost) return { ok: false, message: 'INSUFFICIENT DNA', kind: 'warn' };
      S.dna -= cost;
    } else {
      if (S.funds < cost) return { ok: false, message: 'INSUFFICIENT FUNDS', kind: 'warn' };
      S.funds -= cost;
    }
    S.upgrades[key] = lvl + 1;
    S.stats.playerUpgrades++;
    this.addLog(role === 'pathogen' ? 'LAB' : 'C2', `${role === 'pathogen' ? 'STRAIN EVOLVED' : 'DOCTRINE ONLINE'} // ${def.name} T${lvl + 1}`);
    this.audio.confirm();
    return { ok: true, message: `${def.name} // TIER ${lvl + 1}`, kind: role === 'pathogen' ? 'p' : 'c' };
  },

  /* ── debug + test helpers ──────────────────────────────────────── */

  debugAdvance(hours) {
    this.simulate(hours);
  }
};

/* ── REACTIVE ZOOM AUDIO MIX (pure function of live sim state) ─────
   camera : { zoom, cx, cy, W, H } (MapView.cam + viewport) or null
   country: optional country name to focus; when null the city nearest the camera center is used.
   Returns raw telemetry layer intensities (0..1) plus the zoom gate. Called ONLY from the
   decoupled 100 ms simulation clock in app.js — never from requestAnimationFrame. */
export const ZOOM_AUDIO_BANDS = { regional: 3.2, closeIn: 6.8 };

export function zoomBandFor(zoom) {
  return zoom >= ZOOM_AUDIO_BANDS.closeIn ? 'CLOSE-IN' : zoom >= ZOOM_AUDIO_BANDS.regional ? 'REGIONAL' : 'GLOBAL';
}

export function evaluateZoomAudioMix(camera, country) {
  const S = Game && Game.state;
  const zoom = camera && isFinite(camera.zoom) ? Number(camera.zoom) : 1;
  const band = zoomBandFor(zoom);
  const zoomIn = smoothstep(5.2, 8.4, zoom);
  const out = {
    zoom: +zoom.toFixed(2), band, country: null, active: false, zoomIn: +zoomIn.toFixed(3),
    layers: { zombies: 0, panic: 0, combat: 0 }, cacophony: false, paused: true, duck: 1,
    drivers: { infectedPct: 0, panic: 0, revolts: 0, troops: 0, aiSquads: 0, strikes: 0, hot: 0, martial: 0, locked: 0 }
  };
  if (!S || !S.started || S.ended) return out;
  out.paused = !(S.speed > 0);
  if (out.paused) return out;
  if (band !== 'CLOSE-IN' || zoomIn <= 0.03) return out;

  // Focus: explicit country, else the city nearest the camera center (within ~55% of the viewport).
  let focus = country || null;
  if (!focus && camera && isFinite(camera.cx) && isFinite(camera.cy) && Array.isArray(S.cities)) {
    const W = camera.W || 0, H = camera.H || 0;
    const maxD = Math.max(W, H, 360) * 0.55;
    let best = null, bestD = maxD;
    for (const c of S.cities) {
      if (!c.basePos) continue;
      const dx = (c.basePos[0] - camera.cx) * zoom, dy = (c.basePos[1] - camera.cy) * zoom;
      const d = Math.hypot(dx, dy);
      if (d < bestD) { bestD = d; best = c; }
    }
    focus = best ? best.country : null;
  }
  if (!focus) return out;
  out.country = focus;

  const cs = [];
  for (const c of S.cities) if (c.country === focus) cs.push(c);
  if (!cs.length) return out;

  let popVis = 0, inf = 0, stabSum = 0, nVis = 0, revolts = 0, hot = 0, martial = 0, locked = 0, troops = 0;
  for (const c of cs) {
    const vis = Game.isCityVisible(c);
    if (c.martialLaw || c.borderLocked) locked++;
    // Garrisons, border posture and staging are known to the commander even where city telemetry is still dark.
    const g = S.military && S.military.garrison ? S.military.garrison[c.id] : null;
    if (g && g.troops) { for (const k in g.troops) troops += g.troops[k] || 0; }
    if (g && g.vehicles) { for (const k in g.vehicles) troops += (g.vehicles[k] || 0) * 1.5; }
    if (!vis) continue;
    nVis++;
    popVis += c.pop || 0;
    inf += Math.max(0, c.infected || 0);
    stabSum += typeof c.stability === 'number' ? c.stability : 55;
    if (c.revolt) revolts++;
    if ((c.infected || 0) > 4e-6) hot++;
    if (c.martialLaw) martial++;
  }
  // Fog-of-war: C2 only hears telemetry from reported cities; the pathogen sees the whole host country.
  const infectedPct = popVis > 0.01 ? inf / popVis : 0;
  const panicCountry = typeof Game.panicFor === 'function' ? Game.panicFor(focus) : ((S.panic && S.panic[focus]) || 0);
  const aiSt = S.aiNations && S.aiNations.countries ? S.aiNations.countries[focus] : null;
  let aiSquads = 0;
  if (aiSt && aiSt.squads) for (const k in aiSt.squads) aiSquads += aiSt.squads[k] || 0;
  if (aiSt && aiSt.vehicles) for (const k in aiSt.vehicles) aiSquads += (aiSt.vehicles[k] || 0) * 1.5;

  // Player home-country formations: staged state troops also count as engagement potential.
  if (S.nation && focus === S.nation.key && S.military && S.military.states) {
    for (const sid in S.military.states) {
      const st = S.military.states[sid];
      if (!st || st.country !== S.nation.key || !st.staged) continue;
      if (st.staged.troops) for (const k in st.staged.troops) troops += (st.staged.troops[k] || 0) * 0.5;
      if (st.staged.vehicles) for (const k in st.staged.vehicles) troops += (st.staged.vehicles[k] || 0) * 0.6;
    }
  }
  // Recent fire missions / skirmish pings inside this country.
  let strikes = 0;
  if (Array.isArray(S.effects)) {
    for (const fx of S.effects) {
      if (!fx || !fx.cityId) continue;
      if (fx.type !== 'strike' && fx.type !== 'ping' && fx.type !== 'breach' && fx.type !== 'bomber') continue;
      const c = S.byId.get(fx.cityId);
      if (c && c.country === focus) strikes++;
    }
  }

  const unrestStab = nVis ? clamp((72 - stabSum / nVis) / 60, 0, 1) : 0;
  const revoltShare = nVis ? revolts / nVis : 0;
  // Power-curve ramp: faint groans from the first tenths of a percent infected, full horde at ~12% of the country.
  const zRamp = Math.pow(clamp((infectedPct - 0.001) / 0.11, 0, 1), 0.55);
  const zombies = clamp(zRamp * 0.88 + (aiSt ? (aiSt.threat || 0) * 0.12 : 0), 0, 1);
  const panicRaw = Math.max(panicCountry, unrestStab, revoltShare * 1.15, aiSt ? (aiSt.unrest || 0) : 0, strikes > 0 ? (strikes >= 2 ? 0.75 : 0.35) : 0);
  const panic = clamp(panicRaw * 0.92 + (revolts > 0 ? 0.08 : 0), 0, 1);
  const engaged = clamp(troops / 9, 0, 1) * 0.8 + clamp(aiSquads / 8, 0, 1) * 0.6 + (aiSt && aiSt.riots ? 0.18 : 0) + clamp(strikes / 2, 0, 1) * 0.3;
  // Firefights need both engaged units and a threat context (outbreak, unrest, riots or fire missions).
  const threatGate = clamp(0.25 + panic * 0.55 + zombies * 0.5 + (aiSt && aiSt.riots ? 0.3 : 0) + (strikes > 0 ? 0.3 : 0), 0, 1);
  const combat = clamp(engaged * threatGate, 0, 1);
  const cacophony = zombies > 0.5 && panic > 0.5 && combat > 0.5;

  out.layers.zombies = +zombies.toFixed(3);
  out.layers.panic = +panic.toFixed(3);
  out.layers.combat = +combat.toFixed(3);
  out.cacophony = cacophony;
  out.drivers = {
    infectedPct: +infectedPct.toFixed(5), panic: +clamp(panicCountry || 0, 0, 1).toFixed(3),
    revolts, troops: Math.round(troops), aiSquads: Math.round(aiSquads), strikes, hot, martial, locked
  };
  out.active = zoomIn > 0.04 && (zombies > 0.05 || panic > 0.06 || combat > 0.06);
  return out;
}
