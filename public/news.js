// GLOBAL C2 // ADAPTIVE NEWS & BROADCAST ENGINE
// One evaluator — evaluateNewsState(sim) — decides the tier, the exact trigger reason, every headline,
// every ticker dispatch and every audio cue. Headlines are generated from live telemetry only, never
// from the calendar: a quiet run stays on T0:CALM no matter how many days pass.
// All evaluation runs on the decoupled simulation tick (Game._simulateStep -> News.tick) or from a
// direct action handler (start / admin override). Nothing here touches requestAnimationFrame or localStorage.

import { READINESS, PHASE_NAMES, phaseSpanOf, difficultyOf, computeFx } from './nation.js?v=bc36';
import { NETWORK, NETWORK_LONG, ANCHOR_NAME, ANCHOR_SIGN_OFF, WIRE_SERVICE, stationCodeFor, weatherBrief, sitrepLine, nextOnTeaser, correspondentFor } from './wire.js?v=bc36';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const num = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
const pad2 = n => (n < 10 ? '0' + n : '' + n);

const ENGINE_V = 2;
const EVAL_STEP_H = 0.5;                 // evaluate at most twice per in-game hour
const HOLD_DOWN_H = 2;                   // recovery must hold this long before the tier steps down one level
const RING_MAX = 12;                     // recent-dispatch ring buffer (dedupe window)
export const CHIME_GUARD_MS = 30000;     // soft ticker chime guard (real time)
export const TIER_AUDIO_COOLDOWN_MS = [0, 0, 120000, 120000]; // per-tier bulletin voice cooldown (real time)
export const TIER_AUDIO_COOLDOWN_H = [0, 0, 6, 6];            // per-tier bulletin voice cooldown (in-game hours)
const TIER_DISPATCH_H = [12, 8, 6, 4];   // periodic state dispatch cadence per tier (in-game hours)

export const NEWS_TIERS = [
  { id: 0, key: 'CALM', code: 'T0:CALM', name: 'CALM / NORMAL', stage: 1, stageLabel: '[NORMAL BROADCAST]', station: 'GNN-7 // STUDIO FEED', threat: 'ADVISORY', tone: 'calm', voice: 'studio' },
  { id: 1, key: 'WATCH', code: 'T1:WATCH', name: 'WATCH / CONCERN', stage: 1, stageLabel: '[ADVISORY // WATCH]', station: 'GNN-7 // WATCH DESK', threat: 'ELEVATED', tone: 'watch', voice: 'advisory' },
  { id: 2, key: 'EAS', code: 'T2:EAS', name: 'AMBER / EAS BULLETIN', stage: 2, stageLabel: '[AMBER ADVISORY]', station: 'GNN-7 // EMERGENCY DESK', threat: 'SEVERE', tone: 'amber', voice: 'eas_bulletin' },
  { id: 3, key: 'CRIT', code: 'T3:CRIT', name: 'EMERGENCY / OVERRUN', stage: 3, stageLabel: '[NATIONAL EMERGENCY // DEFCON 1]', station: 'GNN-7 // EMERGENCY RELAY', threat: 'BIO-CRITICAL', tone: 'crit', voice: 'siren_bulletin' }
];

/* ── small formatters (self-contained: news.js never imports engine.js) ── */

function fmtClock(simHours) {
  const day = Math.floor(simHours / 24) + 1;
  const hour = Math.floor(simHours % 24);
  const minute = Math.floor((simHours % 1) * 60);
  return `D${pad2(day)} ${pad2(hour)}:${pad2(minute)}`;
}
function fmtCases(m) {
  const n = Math.max(0, m * 1e6);
  if (n < 1000) return String(Math.round(n));
  if (n < 1e6) return (n / 1e3).toFixed(n < 1e4 ? 1 : 0) + 'K';
  if (n < 1e9) return (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + 'M';
  return (n / 1e9).toFixed(2) + 'B';
}
function fmtPeople(n) { return fmtCases(Math.max(0, n) / 1e6); }
function money(v) {
  v = num(v, 0);
  const neg = v < 0, a = Math.abs(v);
  const s = a >= 1000 ? (a / 1000).toFixed(2) + 'B' : Math.round(a) + 'M';
  return (neg ? '-$' : '$') + s;
}
function moneySigned(v) {
  v = num(v, 0);
  const a = Math.abs(v);
  const s = a >= 1000 ? (a / 1000).toFixed(2) + 'B' : Math.round(a) + 'M';
  return (v < 0 ? '-$' : '+$') + s;
}
const pct = (v, d = 2) => (Math.abs(v) < 1e-9 ? '0.00' : v.toFixed(v >= 10 ? 1 : d)) + '%';
const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
const tie = (G, S) => (S.role === 'c2' ? (G && typeof G.confirmedInfected === 'function' ? G.confirmedInfected() : S.cities.reduce((a, c) => a + (c.reported ? c.infected : 0), 0)) : (S.totalInfected || 0));

function namesOf(arr, n = 2) {
  const list = arr.slice(0, n).map(c => String(c.name || c).toUpperCase());
  return list.join(' / ') + (arr.length > n ? ` +${arr.length - n}` : '');
}
function fillTokens(str, tok) {
  return String(str).replace(/\{(\w+)\}/g, (m, k) => (tok[k] != null ? tok[k] : m));
}
function unrestOf(G, S) {
  if (G && typeof G.civilUnrestIndex === 'function') return clamp(G.civilUnrestIndex(), 0, 100);
  let popAll = 0, revolting = 0, w = 0, mor = 0;
  for (const c of S.cities) { popAll += c.pop; w += c.pop; if (c.revolt) revolting += c.pop; mor += (c.collapsed ? 0 : Math.max(0, c.morale)) * c.pop; }
  const morale = w > 0 ? mor / w : 100;
  const sup = S.supply || { med: 100, food: 100, energy: 100 };
  const stress = Math.max(0, (72 - sup.food) * 0.09) + Math.max(0, (60 - sup.energy) * 0.08) + Math.max(0, (60 - sup.med) * 0.05);
  const relief = S.nation && S.nation.fx ? S.nation.fx.unrestCut || 0 : 0;
  return clamp((100 - morale) + (popAll > 0 ? (revolting / popAll) * 25 : 0) + stress - relief, 0, 100);
}

/* ── ring-buffer engine state (stored in S.newsEngine) ───────────── */

function freshEngine() {
  return {
    v: ENGINE_V, started: false, tier: 0, rawTier: 0, reason: '',
    lastEvalH: -999, lastDispatchH: -999, hold: null, rr: 0,
    ring: [], lastText: '', prev: null,
    cueMs: [0, 0, 0, 0], cueH: [-999, -999, -999, -999], chimeMs: 0,
    live: null, broadcastDay: 0
  };
}

export function normalize(S) {
  if (!S) return null;
  if (!Array.isArray(S.news)) S.news = [];
  // Legacy saves kept raw comms logs in the ticker. Only tier-coded dispatches belong in the news feed.
  S.news = S.news.filter(n => n && typeof n === 'object' && n.code && typeof n.tier === 'number').slice(0, 16);
  if (!S.settings || typeof S.settings !== 'object') S.settings = { broadcast: 'full' };
  if (S.settings.bulletinAudio == null) S.settings.bulletinAudio = true;
  let E = S.newsEngine;
  if (!E || typeof E !== 'object' || E.v !== ENGINE_V) { E = S.newsEngine = freshEngine(); return E; }
  if (!Array.isArray(E.cueMs) || E.cueMs.length < 4) E.cueMs = [0, 0, 0, 0];
  if (!Array.isArray(E.cueH) || E.cueH.length < 4) E.cueH = [-999, -999, -999, -999];
  if (!Array.isArray(E.ring)) E.ring = [];
  return E;
}

function ensureEngine(S) {
  let E = S && S.newsEngine;
  if (!E || E.v !== ENGINE_V) E = normalize(S) || freshEngine();
  return E;
}

export function bulletinAudioOn(S) {
  return !(S && S.settings && S.settings.bulletinAudio === false);
}

/* ── THE SINGLE EVALUATOR ────────────────────────────────────────────
   sim: the Game singleton (has .state + helper methods) or a raw state object.
   Reads live telemetry: inf, conf, unrest, pwrPct, wtrPct, r0, dead, threatLvl,
   active riots, active convoys and agency charters. Pure function. */

export function evaluateNewsState(sim) {
  const S = sim && sim.state ? sim.state : sim;
  const G = sim && sim.state ? sim : null;
  if (!S || !S.nation || !S.grids || !Array.isArray(S.cities) || !S.cities.length) return emptyEval();
  const N = S.nation;
  const totalPop = Math.max(0.001, num(S.totalPop, 1));
  const totalInf = Math.max(0, num(S.totalInfected, 0));
  const confInf = Math.max(0, num(tie(G, S), 0));
  const inf = totalInf / totalPop;
  const conf = confInf / totalPop;
  const infPct = inf * 100, confPct = conf * 100;
  const unrest = unrestOf(G, S);
  const p = S.grids.power || {}, w = S.grids.water || {};
  const pwrPct = clamp(num(p.stability, 100), 0, 100);
  const wtrPct = clamp(num(w.pressure, 100), 0, 100);
  const blackout = !!p.blackout;
  const waterCrisis = !!w.crisis;
  const deadM = Math.max(0, num(S.casualties, 0));         // millions of people
  const dead = Math.round(deadM * 1e6);                    // people
  const deadPct = deadM / totalPop * 100;
  const r0 = num(S.r0, 1);

  // 24H death delta from the telemetry ring buffer (pure read; no extra state).
  const hist = Array.isArray(S.history) ? S.history : [];
  let deadDelta = 0;
  if (hist.length) {
    const hNow = num(S.simHours, 0);
    let ref = null;
    for (let i = hist.length - 1; i >= 0; i--) { const x = hist[i]; if (x && x.h <= hNow - 23.5 && x.h >= hNow - 60 && typeof x.rec === 'number') { ref = x; break; } }
    if (!ref && hist[0] && typeof hist[0].rec === 'number' && hist[0].h < hNow - 2) ref = hist[0];
    if (ref) deadDelta = Math.max(0, Math.round((deadM - ref.rec * totalPop) * 1e6));
  }
  const deadDeltaPct = deadDelta / 1e6 / totalPop * 100;

  const isC2 = S.role === 'c2';
  const confirmedCities = [], unverifiedCities = [], homeConfirmed = [], riots = [], collapsed = [], martial = [];
  const confirmedCountrySet = new Set();
  for (const c of S.cities) {
    if (c.collapsed) { collapsed.push(c); continue; }
    if (c.revolt) riots.push(c);
    if (c.martialLaw) martial.push(c);
    if (c.infected > 4e-6) {
      if (!isC2 || c.reported) {
        confirmedCities.push(c);
        confirmedCountrySet.add(c.country);
        if (c.country === N.key) homeConfirmed.push(c);
      } else if (c.infected / Math.max(0.001, c.pop) >= 5e-4) {
        // Trace seeding stays T0:CALM until an unreported city shows a real cluster (>= 0.05% of its population).
        unverifiedCities.push(c);
      }
    }
  }
  confirmedCities.sort((a, b) => b.infected - a.infected);
  unverifiedCities.sort((a, b) => b.infected - a.infected);
  riots.sort((a, b) => b.pop - a.pop);
  collapsed.sort((a, b) => b.pop - a.pop);

  const seat = (S.byId && S.byId.get(N.seatCityId)) || S.cities.find(c => c.id === N.seatCityId) || { id: N.seatCityId || null, name: N.capital || 'CAPITAL', pop: 1, country: N.key };
  const homeCities = S.cities.filter(c => c.country === N.key && !c.collapsed);
  const collapsedRegions = S.collapsedCountries && typeof S.collapsedCountries.size === 'number' ? S.collapsedCountries.size : 0;
  const countryCount = Math.max(1, num(S.countryCount, Array.isArray(S.countries) && S.countries.length ? S.countries.length : 1));
  const ccFrac = collapsedRegions / countryCount;
  const topCity = confirmedCities[0] || null;
  const topUnverified = unverifiedCities[0] || null;
  const topRiot = riots[0] || null;
  const topCollapsed = collapsed[0] || null;
  const homeBreachCity = homeConfirmed.find(c => c.id === N.seatCityId) || homeConfirmed.find(c => c.infected / Math.max(0.001, c.pop) >= 0.01) || null;

  // Agency charters (CDC / WHO / custom mandate agencies).
  const C = S.coalition || {};
  const ag = C.agencies || {};
  const cdcChartered = !!(ag.cdc && ag.cdc.chartered);
  const whoChartered = !!(ag.who && ag.who.chartered);
  const customCharters = (C.custom || []).filter(a => a && a.chartered).length;
  const charterCount = (cdcChartered ? 1 : 0) + (whoChartered ? 1 : 0) + customCharters;
  const members = Array.isArray(C.members) ? C.members : [];
  const convoys = S.military && Array.isArray(S.military.convoys) ? S.military.convoys.length : 0;
  const closedPorts = S.supply ? num(S.supply.closedPorts, 0) : 0;

  // Live bio-threat level (0..4, same READINESS vocabulary as threatOf — without the calendar phase floor).
  let threatLvl = 0;
  if (conf >= 0.002) threatLvl = 1;
  if (conf >= 0.012 || ccFrac > 0.08) threatLvl = 2;
  if (conf >= 0.05 || ccFrac > 0.18) threatLvl = 3;
  if (conf >= 0.22 || ccFrac > 0.34) threatLvl = 4;

  // Bio gate for the uploaded phase clips: confirmed strain anomaly, NO HOPE protocol, or an admin test trigger.
  const mutLevel = num(S.mutationLevel, 0);
  const mutVisible = S.role !== 'c2' || !!S.hadReportedOutbreak;
  const anomaly = mutLevel > 0 && mutVisible;
  const nohope = S.difficulty === 'nohope';
  const bioGate = anomaly || nohope;
  const bioGateReason = anomaly ? 'CONFIRMED STRAIN ANOMALY' : nohope ? 'NO HOPE PROTOCOL' : 'BIO GATE LOCKED // STANDARD CONTAINMENT';

  let fx = N.fx || null;
  if (!fx) { try { fx = computeFx(S); } catch (err) { fx = {}; } }

  /* ── tier triggers ── */
  const R = [[], [], [], []];
  const addR = (t, s) => { if (s && !R[t].includes(s)) R[t].push(s); };
  const pwrLow = blackout || pwrPct < 60;
  const wtrLow = waterCrisis || wtrPct < 60;
  const deadSpike = deadDeltaPct >= 0.01;                         // >= 0.01% of world pop dead in 24H
  const nohopeBreach = nohope && !!homeBreachCity;
  const confirmedSpread = conf > 0 && (confPct >= 0.5 || confirmedCities.length >= 3 || confirmedCountrySet.size >= 2 || homeConfirmed.length >= 1);
  let confirmedSpreadText = '';
  if (confirmedSpread) {
    if (confPct >= 0.5) confirmedSpreadText = `CONFIRMED SPREAD // ${pct(confPct)} ACROSS ${confirmedCountrySet.size} COUNTRIES`;
    else if (homeConfirmed.length && confirmedCities.length === 1) confirmedSpreadText = `CONFIRMED DOMESTIC CASE // ${homeConfirmed[0].name.toUpperCase()}`;
    else confirmedSpreadText = `CONFIRMED SPREAD // ${(topCity ? topCity.name : 'CITY').toUpperCase()}${confirmedCities.length > 1 ? ' + ' + (confirmedCities.length - 1) + ' MORE CITIES' : ''}`;
  }

  // TIER 3 — EMERGENCY / OVERRUN
  if (collapsedRegions >= 2) addR(3, `MULTIPLE REGIONS COLLAPSED ×${collapsedRegions}`);
  if (collapsed.length >= 3) addR(3, `CASCADING COLLAPSE // ${collapsed.length} CITIES DOWN`);
  if (deadSpike) addR(3, `DEAD SPIKING // +${fmtPeople(deadDelta)} DEAD / 24H`);
  if (threatLvl >= 3) addR(3, `OVERRUN // CONFIRMED ${pct(confPct)}`);
  if (nohopeBreach) addR(3, `NO HOPE BREACH // ${String(homeBreachCity.name).toUpperCase()} LOST`);

  // TIER 2 — AMBER / EAS BULLETIN
  if (infPct >= 1) addR(2, `INFECTED SHARE ${pct(infPct)} // ABOVE 1%`);
  if (confirmedSpread) addR(2, confirmedSpreadText);
  if (riots.length) addR(2, `ACTIVE RIOTS ×${riots.length} // ${namesOf(riots)}`);
  if (pwrLow) addR(2, `MAJOR BLACKOUT // PWR ${Math.round(pwrPct)}%${blackout && pwrPct >= 60 && !waterCrisis ? ' // GRID SHORT' : ''}`);
  if (wtrLow) addR(2, `WATER DROP // WTR ${Math.round(wtrPct)}%${waterCrisis && wtrPct >= 60 ? ' // CONTAMINATION ' + Math.round(num(w.contamination, 0)) + '%' : ''}`);
  if (threatLvl >= 2) addR(2, `THREAT ELEVATED // ${READINESS[threatLvl]} // CONFIRMED ${pct(confPct)}`);
  if (unrest >= 55) addR(2, `CIVIL UNREST ${Math.round(unrest)}/100`);

  // TIER 1 — WATCH / CONCERN
  if (unverifiedCities.length) addR(1, `UNVERIFIED CLUSTERS ×${unverifiedCities.length} // ${namesOf(unverifiedCities)}`);
  if (infPct >= 0.05 && !unverifiedCities.length) addR(1, `INFECTED SHARE ${pct(infPct)} // ABOVE 0.05% // BELOW 1%`);
  if (conf > 0 && infPct < 1) addR(1, `EARLY CASES // CONFIRMED ${pct(confPct)} // ${(topCity ? topCity.name : seat.name).toUpperCase()}`);
  if (unrest >= 25) addR(1, `LOCAL UNREST ${Math.round(unrest)}/100`);
  if (pwrPct < 80 && !pwrLow) addR(1, `POWER DIP // ${Math.round(pwrPct)}%`);
  if (wtrPct < 80 && !wtrLow) addR(1, `WATER DIP // ${Math.round(wtrPct)}%`);

  const tier = R[3].length ? 3 : R[2].length ? 2 : R[1].length ? 1 : 0;
  const reason = tier === 0
    ? `QUIET RUN // CONF ${pct(confPct)} // INF ${pct(infPct)} // UNREST ${Math.round(unrest)} < 25 // PWR ${Math.round(pwrPct)}% >= 80% // WTR ${Math.round(wtrPct)}% >= 80%`
    : R[tier].slice(0, 2).join(' // ');
  const info = NEWS_TIERS[tier];
  const shownThreatLvl = Math.max(threatLvl, tier);

  return {
    tier, rawTier: tier, code: info.code, key: info.key, tierName: info.name, stage: info.stage, stageLabel: info.stageLabel,
    station: info.station, tone: info.tone, threat: READINESS[clamp(shownThreatLvl, 0, 4)], threatLvl,
    reason, reasons: R[tier].slice(),
    telemetry: {
      inf: +inf.toFixed(6), conf: +conf.toFixed(6), infPct: +infPct.toFixed(4), confPct: +confPct.toFixed(4),
      unrest: +unrest.toFixed(1), pwrPct: +pwrPct.toFixed(1), wtrPct: +wtrPct.toFixed(1), r0,
      dead, deadPct: +deadPct.toFixed(4), deadDelta, deadDeltaPct: +deadDeltaPct.toFixed(5),
      threatLvl, riots: riots.length, convoys,
      charters: { cdc: cdcChartered, who: whoChartered, custom: customCharters, count: charterCount, any: charterCount > 0 }
    },
    signals: {
      seat, topCity, topUnverified, topRiot, topCollapsed, homeBreachCity,
      confirmedCities, unverifiedCities, homeConfirmed, riots, collapsed, martial,
      homeCities, members, closedPorts,
      confirmedCountries: Array.from(confirmedCountrySet), collapsedCountries: collapsedRegions,
      cdcChartered, whoChartered, customCharters, charterCount, membersCount: members.length,
      mutLevel, anomaly, nohope, bioGate, bioGateReason, fx
    },
    flags: {
      pwrLow, wtrLow, pwrOk: !pwrLow && pwrPct >= 80, wtrOk: !wtrLow && wtrPct >= 80,
      pwrDip: !pwrLow && pwrPct < 80, wtrDip: !wtrLow && wtrPct < 80,
      blackout, waterCrisis, deadSpike, confirmedSpread, nohopeBreach, homeBreach: !!homeBreachCity,
      anomaly, nohope, bioGate, bioGateReason
    },
    audio: {
      tier, voice: info.voice, bulletin: bulletinAudioOn(S),
      bioGate: tier >= 2 ? bioGate : false, bioGateReason: tier >= 2 ? bioGateReason : ''
    }
  };
}

function emptyEval() {
  const info = NEWS_TIERS[0];
  return {
    tier: 0, rawTier: 0, code: info.code, key: info.key, tierName: info.name, stage: 1, stageLabel: info.stageLabel, station: info.station,
    tone: info.tone, threat: 'ADVISORY', threatLvl: 0, reason: 'STANDBY // NO ACTIVE TELEMETRY', reasons: [],
    telemetry: { inf: 0, conf: 0, infPct: 0, confPct: 0, unrest: 0, pwrPct: 100, wtrPct: 100, r0: 1, dead: 0, deadPct: 0, deadDelta: 0, deadDeltaPct: 0, threatLvl: 0, riots: 0, convoys: 0, charters: { cdc: false, who: false, custom: 0, count: 0, any: false } },
    signals: { seat: { id: null, name: 'CAPITAL' }, confirmedCities: [], unverifiedCities: [], homeConfirmed: [], riots: [], collapsed: [], martial: [], homeCities: [], members: [], closedPorts: 0, confirmedCountries: [], collapsedCountries: 0, cdcChartered: false, whoChartered: false, customCharters: 0, charterCount: 0, membersCount: 0, bioGate: false, bioGateReason: '' },
    flags: { pwrLow: false, wtrLow: false, pwrOk: true, wtrOk: true, pwrDip: false, wtrDip: false, blackout: false, waterCrisis: false, deadSpike: false, confirmedSpread: false, nohopeBreach: false, homeBreach: false, anomaly: false, nohope: false, bioGate: false, bioGateReason: '' },
    audio: { tier: 0, voice: 'studio', bulletin: true, bioGate: false, bioGateReason: '' }
  };
}

/* ── de-escalation: tier hysteresis + recovery snapshot ──────────── */

function stepTier(S, E, ev, opts = {}) {
  const force = !!opts.force;
  const raw = ev.tier;
  const prevTier = E.tier;
  if (!E.started || force) { E.tier = raw; E.hold = null; }
  else if (raw > E.tier) { E.tier = raw; E.hold = null; }
  else if (raw < E.tier) {
    if (!E.hold || E.hold.raw !== raw) E.hold = { raw, sinceH: S.simHours };
    if (S.simHours - E.hold.sinceH >= HOLD_DOWN_H) { E.tier = Math.max(raw, E.tier - 1); E.hold = null; }
  } else E.hold = null;
  E.rawTier = raw;
  return { changed: E.tier !== prevTier, dir: E.tier > prevTier ? 'up' : E.tier < prevTier ? 'down' : null, prevTier };
}

function effectiveReason(ev, tier, E) {
  if (tier === ev.tier) return ev.reason;
  if (tier > ev.tier) return ev.reason;
  return `RECOVERY HOLD // ${NEWS_TIERS[tier].code} // ${ev.reason}`;
}

function snapshotPrev(ev, S) {
  const t = ev.telemetry, f = ev.flags, sg = ev.signals;
  return {
    pwrOk: f.pwrOk, wtrOk: f.wtrOk, riots: sg.riots.length, martial: sg.martial.length,
    cdc: sg.cdcChartered, who: sg.whoChartered, custom: sg.customCharters,
    r0: t.r0, conf: t.conf, tier: ev.tier, h: num(S.simHours, 0)
  };
}

function liveSummary(E, ev, tier, reason, hours) {
  const t = ev.telemetry;
  return {
    tier, rawTier: ev.tier, code: NEWS_TIERS[tier].code, reason, threatLvl: ev.threatLvl,
    infPct: t.infPct, confPct: t.confPct, unrest: t.unrest, pwrPct: t.pwrPct, wtrPct: t.wtrPct,
    r0: t.r0, dead: t.dead, deadDelta: t.deadDelta, riots: t.riots, convoys: t.convoys,
    charters: t.charters.count, bioGate: ev.bioGate, bioGateReason: ev.bioGateReason, atH: +num(hours, 0)
  };
}

/* ── ticker dispatch pools (tier-gated language, no doom copy at T0/T1) ── */

const T0_BRIEF = [
  'Routine maintenance window scheduled for {seat} substations this week.',
  'Port authority reports cargo throughput at seasonal norms.',
  'Health ministry reviews lab staffing levels; no irregularities reported.',
  'Trade envoys open talks on medical supply tariffs in {capital}.',
  'Municipal bond auction draws steady demand in {capital}.',
  'Regional hospitals complete annual readiness drill.',
  'Grain reserves steady as harvest forecasts hold.',
  'Universities announce virology grant renewals.'
];
const T1_BRIEF = [
  'Hospital admissions tick up in {city}; clinics request more testing kits.',
  'Local protests over fuel prices in {city}; police add street units.',
  'Parliament debates contingency budget after fresh supply delays.',
  'Port handlers report cargo delays; freight rates firm.',
  'Regional clinics request lab staffing support as samples rise.',
  'City council reviews stockpile after a minor power dip in {city}.'
];
const T2_BRIEF = [
  'Amber bulletin: quarantine order in {city}; Riot Police deployed to outer districts.',
  'National Guard checkpoints ring {city}; fuel rationing begins at midnight.',
  'Hospitals in {city} report surge; triage tents raised outside municipal clinics.',
  'Curfew declared in {city} after clashes; transit suspended.',
  'Confirmed spread in {country}: residents told to shelter in place.'
];
const T3_BRIEF = [
  'Evacuation corridors open out of {city}; Air Force sorties cover the highway.',
  'Grid failure leaves {city} dark; civil breakdown spreads to neighboring districts.',
  'Air Force sorties run over {city} as evacuation convoys stall.',
  'Civil breakdown: public order lost in {country}; rescue convoys turn back.',
  'National emergency: mass evacuation under way; Air Force sorties hold the corridor.'
];

function tickerCandidates(G, S, ev, tier) {
  const N = S.nation;
  const t = ev.telemetry, sg = ev.signals, fx = sg.fx || {};
  const out = [];
  const push = (key, text, cityId, tone) => { if (text) out.push({ key, text: String(text).toUpperCase(), cityId: cityId || null, tone: tone || 'info' }); };
  const pwr = Math.round(t.pwrPct), wtr = Math.round(t.wtrPct);
  const seat = sg.seat || { id: null, name: N.capital || 'CAPITAL', country: N.key };
  const confInf = tie(G, S);
  const homeNames = sg.homeCities.length ? sg.homeCities.map(c => c.name) : [seat.name];
  const tok = {
    seat: String(seat.name || '').toUpperCase(), capital: String(N.capital || '').toUpperCase(), short: String(N.short || '').toUpperCase(),
    country: String(N.name || '').toUpperCase()
  };
  const dayIdx = Math.floor(num(S.day, 1)) + String(N.key || '').length;
  const pickCity = arr => arr[Math.abs(dayIdx + Math.floor(num(S.simHours, 0) / 8)) % arr.length];

  if (tier <= 0) {
    push('t0:markets', `ROUTINE MARKETS // TREASURY ${money(S.funds)} (${moneySigned(N.net || 0)} TODAY) // GDP ${money(N.gdp || 0)}/D // INFLATION ${num(N.inflation, 0).toFixed(1)}%`);
    push('t0:grid', `GRID MAINTENANCE ON SCHEDULE // POWER ${pwr}% // WATER ${wtr}% // NO OUTAGES REPORTED`);
    push('t0:ports', `PORT SCHEDULES NORMAL // ${sg.closedPorts ? sg.closedPorts + ' CLOSURES' : 'NO CLOSURES'} // SUPPLY ${Math.round(num(N.supplyIntegrity, 100))}% // ${t.convoys} CONVOY${t.convoys === 1 ? '' : 'S'} IN TRANSIT`);
    if (sg.cdcChartered) push('t0:agency:cdc', 'CDC ON STATION // FIELD EPI TEAMS REPORTING // CHARTER ACTIVE');
    else if (sg.whoChartered) push('t0:agency:who', 'WHO LIAISON ONLINE // GLOBAL DATA LINK ACTIVE // LAB SAMPLES LOGGED');
    else push('t0:agency', 'AGENCY CHARTERS PENDING // CDC AND WHO REMAIN OFFLINE // TREASURY AND CLOUT REVIEW');
    push('t0:lab', fx.cureGateOk
      ? `LAB STAFFING // CURE PROGRAM ${num(S.cure, 0).toFixed(1)}% // BSL SUITE STAFFED // TRIALS ON SCHEDULE`
      : `LAB STAFFING // CURE PROGRAM ${num(S.cure, 0).toFixed(1)}% // RESEARCH POSTS OPEN // BSL-3 STAFFING UNDER REVIEW`);
    const mem = sg.members || [];
    push('t0:diplo', mem.length
      ? `DIPLOMACY // ${mem.length} COALITION MEMBER${mem.length === 1 ? '' : 'S'} // ${String(mem[0].country).toUpperCase()} CONTRIBUTION ${money(mem[0].contrib || 0)}/D`
      : 'DIPLOMACY // ENVOYS TOUR REGIONAL CAPITALS // COALITION TALKS CONTINUE');
    if (t.convoys > 0) push('t0:convoys', `LOGISTICS // ${t.convoys} MILITARY CONVOY${t.convoys === 1 ? '' : 'S'} IN TRANSIT // ROUTES NOMINAL`);
    T0_BRIEF.forEach((s, i) => push('t0:brief:' + i, fillTokens(s, tok)));
  } else if (tier === 1) {
    sg.unverifiedCities.slice(0, 3).forEach(c => push('t1:unverified:' + c.id, `UNVERIFIED CLUSTER // ${String(c.name).toUpperCase()} // SAMPLES SENT TO LAB // CONFIRMATION PENDING`, c.id, 'warn'));
    if (t.conf > 0) {
      const c = sg.topCity || seat;
      push('t1:cases:' + c.id, `HOSPITAL ADMISSIONS UPTICK // ${String(c.name).toUpperCase()} // ${fmtCases(confInf)} CONFIRMED UNDER MONITORING`, c.id, 'warn');
    }
    if (t.unrest >= 25) { const c = sg.topCity || seat; push('t1:protest:' + c.id, `LOCAL PROTESTS // ${String(c.name).toUpperCase()} // POLICE DEPLOYMENTS RAISED // UNREST ${Math.round(t.unrest)}/100`, c.id, 'warn'); }
    if (t.pwrPct < 80 || t.wtrPct < 80) push('t1:supply', `SUPPLY DELAYS // POWER ${pwr}% // WATER ${wtr}% // MAINTENANCE CREWS ON STANDBY`, null, 'warn');
    push('t1:budget', `BUDGET DEBATE // TREASURY ${money(S.funds)} (${moneySigned(N.net || 0)} TODAY) // LAWMAKERS QUESTION EMERGENCY RESERVE`);
    if (t.convoys > 0) push('t1:convoys', `${t.convoys} MILITARY CONVOY${t.convoys === 1 ? '' : 'S'} REROUTED // SUPPLY DELAYS LOGGED // PD ESCORTS ASSIGNED`);
    T1_BRIEF.forEach((s, i) => push('t1:brief:' + i, fillTokens(s, { city: String(pickCity(homeNames)).toUpperCase(), country: tok.country })));
  } else if (tier === 2) {
    const tc = sg.topCity || sg.topRiot || seat;
    const cn = sg.confirmedCities.length;
    push('t2:spread', `CONFIRMED SPREAD // ${fmtCases(confInf)} CASES IN ${cn} CIT${cn === 1 ? 'Y' : 'IES'} // QUARANTINE ORDERS IN ${String(tc.name).toUpperCase()}`, tc.id, 'warn');
    push('t2:quarantine:' + tc.id, `QUARANTINE ORDER // ${String(tc.name).toUpperCase()} // SCHOOLS AND TRANSIT HUBS CLOSED // CONTACT TRACING UNDERWAY`, tc.id, 'warn');
    if (sg.topRiot) push('t2:riot:' + sg.topRiot.id, `RIOT POLICE + NATIONAL GUARD DISPATCHED // ${String(sg.topRiot.name).toUpperCase()} // CURFEW ENFORCED // ${sg.riots.length} ACTIVE RIOT${sg.riots.length === 1 ? '' : 'S'}`, sg.topRiot.id, 'bad');
    if (t.pwrPct < 60 || t.wtrPct < 60 || ev.flags.blackout || ev.flags.waterCrisis) push('t2:rationing', `FUEL RATIONING + ROLLING BLACKOUTS // POWER ${pwr}% // WATER ${wtr}% // GUARD ESCORTS ON SUPPLY CONVOYS`, null, 'bad');
    else push('t2:rationing', `FUEL RATIONING UNDER REVIEW // RESERVE ${Math.round(num(N.fuelStock, 0))}% // NATIONAL GUARD ON STANDBY`, null, 'warn');
    push('t2:readiness', `GLOBAL READINESS ${READINESS[Math.max(t.threatLvl, 2)]} // CONFIRMED ${pct(t.confPct)} // ${sg.membersCount} COALITION PARTNER${sg.membersCount === 1 ? '' : 'S'} ON ALERT`, null, 'warn');
    T2_BRIEF.forEach((s, i) => push('t2:brief:' + i, fillTokens(s, { city: String(tc.name).toUpperCase(), country: String(tc.country || N.name).toUpperCase() }), tc.id));
  } else {
    const tc = sg.topCollapsed || sg.topCity || seat;
    push('t3:breakdown', `CIVIL BREAKDOWN // ${sg.collapsed.length} CITIES COLLAPSED // ${sg.collapsedCountries} REGIONS DOWN // ${sg.riots.length} ACTIVE RIOT${sg.riots.length === 1 ? '' : 'S'}`, null, 'bad');
    if (t.dead > 0) push('t3:dead', `CASUALTY TOLL ${fmtPeople(t.dead)} DEAD // +${fmtPeople(t.deadDelta)} IN 24H`, null, 'bad');
    push('t3:evac:' + tc.id, `EVACUATION CORRIDORS OPEN // ${String(tc.name).toUpperCase()} // AIR FORCE SORTIES COVER THE ROUTE`, tc.id, 'bad');
    push('t3:air:' + tc.id, `AIR FORCE SORTIES // ${String(tc.name).toUpperCase()} OVERRUN ZONE TASKED // CP ${Math.round(num(S.commandPoints, 0))}`, tc.id, 'warn');
    if (ev.flags.pwrLow || ev.flags.wtrLow) push('t3:grid', `GRID FAILURE // POWER ${pwr}% // WATER ${wtr}% // ${sg.collapsed.length || 1} CITIES WITHOUT UTILITIES`, null, 'bad');
    T3_BRIEF.forEach((s, i) => push('t3:brief:' + i, fillTokens(s, { city: String(tc.name).toUpperCase(), country: String(tc.country || N.name).toUpperCase() }), tc.id));
  }
  return out;
}

/* ── dispatch emission + ring buffer ─────────────────────────────── */

function pickCandidate(E, cands) {
  const n = cands.length;
  if (!n) return null;
  const start = Math.abs(E.rr || 0) % n;
  let fallback = null, fallbackAge = -1;
  for (let k = 0; k < n; k++) {
    const c = cands[(start + k) % n];
    if (E.lastText && E.lastText === c.text) continue;
    const idx = E.ring.findIndex(r => r.key === c.key);
    if (idx === -1) { E.rr = (start + k + 1) % n; return c; }
    if (idx > fallbackAge) { fallbackAge = idx; fallback = c; }
  }
  if (fallback && fallback.text !== E.lastText) { E.rr = (start + 1) % n; return fallback; }
  return null;
}

function emitDispatch(S, E, tier, cand) {
  if (!cand || !cand.text) return false;
  const text = String(cand.text).toUpperCase();
  if (E.lastText && E.lastText === text) return false;
  const info = NEWS_TIERS[clamp(tier, 0, 3)];
  if (!Array.isArray(S.news)) S.news = [];
  const item = {
    seq: ++S.newsSeq, tag: 'NEWS', tier: info.id, code: info.code, tone: cand.tone || info.tone,
    text, time: fmtClock(num(S.simHours, 0)), cityId: cand.cityId || null
  };
  S.news.unshift(item);
  if (S.news.length > 16) S.news.length = 16;
  // Ring buffer of recently emitted keys: re-emitting an old key moves it to the front (never a consecutive repeat).
  if (cand.key) E.ring = (E.ring || []).filter(r => r.key !== cand.key);
  E.ring.unshift({ key: cand.key || ('t:' + item.seq), tier: info.id, text, h: num(S.simHours, 0) });
  if (E.ring.length > RING_MAX) E.ring.length = RING_MAX;
  E.lastText = text;
  E.lastDispatchH = num(S.simHours, 0);
  return true;
}

function tierChangeDispatch(S, E, prevTier, tier, dir, ev) {
  const info = NEWS_TIERS[tier];
  const key = `tier:${dir}:${tier}:${Math.floor(num(S.simHours, 0) * 2)}:${S.day}`;
  const why = ev.reasons && ev.reasons.length ? ev.reasons[0] : ev.reason;
  let text;
  if (dir === 'up') {
    if (tier >= 3) text = `NATIONAL EMERGENCY // ${info.code} // ${why}`;
    else if (tier === 2) text = `EAS BULLETIN ISSUED // ${info.code} // ${why}`;
    else text = `WATCH ISSUED // ${info.code} // ${why}`;
  } else {
    const prev = NEWS_TIERS[clamp(prevTier, 0, 3)];
    text = `ALERT DOWNGRADED // ${prev.code} > ${info.code} // CONDITIONS EASING`;
  }
  return emitDispatch(S, E, tier, { key, text, tone: dir === 'up' ? (tier >= 2 ? 'bad' : 'warn') : 'ok' });
}

function detectRecoveries(S, E, ev, prev) {
  const t = ev.telemetry, sg = ev.signals, out = [];
  const stamp = `${S.day}:${Math.floor(num(S.simHours, 0))}`;
  if (prev.pwrOk === false && ev.flags.pwrOk) out.push({ key: `rec:grid:${stamp}`, tone: 'ok', step: true, text: `GRID RESTORED // POWER ${Math.round(t.pwrPct)}% // STABILITY BACK ABOVE 80%` });
  if (prev.wtrOk === false && ev.flags.wtrOk) out.push({ key: `rec:water:${stamp}`, tone: 'ok', step: true, text: `WATER GRID RESTORED // PRESSURE ${Math.round(t.wtrPct)}% // CONTAMINATION ${Math.round(num(S.grids.water && S.grids.water.contamination, 0))}%` });
  if (prev.riots > 0 && sg.riots.length === 0) out.push({ key: `rec:curfew:${stamp}`, tone: 'ok', step: true, text: `CURFEW LIFTED // NO ACTIVE RIOTS // ${prev.riots} HOTSPOT${prev.riots === 1 ? '' : 'S'} CLEARED` });
  if (prev.martial > 0 && sg.martial.length === 0) out.push({ key: `rec:martial:${stamp}`, tone: 'ok', step: true, text: `CURFEW LIFTED // ALL ${prev.martial} MARTIAL-LAW ZONE${prev.martial === 1 ? '' : 'S'} REOPENED` });
  if (sg.cdcChartered && !prev.cdc) out.push({ key: `rec:cdc:${S.day}`, tone: 'ok', text: 'CDC CHARTERED // FIELD EPI TEAMS ON STATION // CONTAINMENT DESKS OPENING' });
  if (sg.whoChartered && !prev.who) out.push({ key: `rec:who:${S.day}`, tone: 'ok', text: 'WHO CHARTERED // GLOBAL LAB NETWORK LINKED // DATA SHARING ACTIVE' });
  if (sg.customCharters > prev.custom) out.push({ key: `rec:agency:${S.day}:${sg.customCharters}`, tone: 'ok', text: `AGENCY CHARTER SIGNED // ${sg.customCharters} FIELD MANDATE${sg.customCharters === 1 ? '' : 'S'} ONLINE` });
  if (t.conf > 0 && prev.r0 > 1.05 && t.r0 <= 1.0) out.push({ key: `rec:r0:${S.day}:${Math.floor(t.r0 * 10)}`, tone: 'ok', step: true, text: `CONTAINMENT HOLDING // R0 ${t.r0.toFixed(2)} // TRANSMISSION BELOW REPLACEMENT` });
  else if (t.conf > 0 && prev.r0 >= 1.15 && prev.r0 > 1.05 && t.r0 <= prev.r0 - 0.2) out.push({ key: `rec:r0d:${S.day}:${Math.floor(t.r0 * 10)}`, tone: 'ok', step: true, text: `CONTAINMENT HOLDING // R0 FALLING ${prev.r0.toFixed(2)} > ${t.r0.toFixed(2)}` });
  return out;
}

/* ── audio gates (the only place bulletin cues are allowed) ──────── */

export function gateBulletinAudio(G, tier, opts = {}) {
  const S = G && G.state ? G.state : null;
  const t = tier >= 3 ? 3 : tier === 2 ? 2 : tier;
  if (t < 2) return { ok: true, reason: 'BELOW BULLETIN TIER' };
  const E = ensureEngine(S);
  const admin = !!(opts.admin || opts.test || opts.force);
  if (admin) return { ok: true, reason: 'ADMIN TEST' }; // test triggers never consume the live cooldown
  if (!bulletinAudioOn(S)) return { ok: false, reason: 'BULLETIN AUDIO OFF' };
  const now = nowMs();
  const cdMs = TIER_AUDIO_COOLDOWN_MS[t] || 120000;
  const cdH = TIER_AUDIO_COOLDOWN_H[t] || 6;
  const lastMs = (E.cueMs && E.cueMs[t]) || 0;
  const lastH = E.cueH && typeof E.cueH[t] === 'number' ? E.cueH[t] : -999;
  if (!opts.ignoreCooldown) {
    if (lastMs && now - lastMs < cdMs) return { ok: false, reason: `COOLDOWN ${Math.ceil((cdMs - (now - lastMs)) / 1000)}S` };
    if (S && lastH > -900 && S.simHours >= lastH && S.simHours - lastH < cdH) return { ok: false, reason: `COOLDOWN ${Math.ceil(cdH - (S.simHours - lastH))}H` };
  }
  if (E.cueMs) E.cueMs[t] = now;
  if (E.cueH) E.cueH[t] = num(S && S.simHours, 0);
  return { ok: true, reason: 'ELIGIBLE' };
}

function fireBulletinCue(G, S, E, tier, now, opts = {}) {
  const A = G && G.audio;
  if (!A || tier < 2) return false;
  if (!bulletinAudioOn(S) && !opts.admin) return false;
  const gate = gateBulletinAudio(G, tier, { admin: !!opts.admin });
  if (!gate.ok) return false;
  try {
    if (typeof A.playNewsTier === 'function') A.playNewsTier(tier, { compact: true, bulletin: true, admin: !!opts.admin });
    else if (tier >= 3 && typeof A.siren_bulletin === 'function') A.siren_bulletin();
    else if (typeof A.eas_bulletin === 'function') A.eas_bulletin();
  } catch (err) { /* audio is optional */ }
  return true;
}

function tickerChime(G, S, E, tier, now, kind) {
  const A = G && G.audio;
  if (!A) return false;
  const soft = kind === 'soft';
  if (tier <= 0 && !soft) return false;                       // T0:CALM — muted ticker
  if (tier >= 2 && !soft && !bulletinAudioOn(S)) return false; // BULLETIN AUDIO OFF silences alert blips
  if (E.chimeMs && now - E.chimeMs < CHIME_GUARD_MS) return false;
  E.chimeMs = now;
  try { if (typeof A.newsChime === 'function') A.newsChime(soft ? 1 : tier); } catch (err) { /* ignore */ }
  return true;
}

/* ── the sim-tick entry point ─────────────────────────────────────── */

function runTick(G, S, E, ev, opts = {}) {
  const force = !!opts.force;
  const now = nowMs();
  if (!E.started) { E.started = true; E.tier = ev.tier; E.hold = null; }
  const step = stepTier(S, E, ev, { force });
  let emitted = 0;

  if (step.changed) {
    if (tierChangeDispatch(S, E, step.prevTier, E.tier, step.dir, ev)) {
      emitted++;
      if (step.dir === 'up') {
        if (E.tier >= 2) fireBulletinCue(G, S, E, E.tier, now, { admin: !!opts.admin });
        else tickerChime(G, S, E, E.tier, now, 'ticker');
      } else tickerChime(G, S, E, 1, now, 'soft');
    }
  }

  // Containment / recovery awareness: compare against the previous evaluation snapshot.
  let steppedByRecovery = false;
  const prev = E.prev;
  if (prev) {
    const rec = detectRecoveries(S, E, ev, prev);
    for (const r of rec) {
      if (emitted >= 2) break;
      if (emitDispatch(S, E, E.tier, r)) {
        emitted++;
        if (r.step && E.tier > ev.tier) {
          E.tier = force ? ev.tier : Math.max(ev.tier, E.tier - 1);
          E.hold = null;
          steppedByRecovery = true;
        }
      }
    }
    if (steppedByRecovery) tickerChime(G, S, E, 1, now, 'soft');
  }

  // Periodic state dispatch so the ticker always reflects the live tier.
  if (emitted === 0) {
    const intervalH = TIER_DISPATCH_H[clamp(E.tier, 0, 3)] || 8;
    const due = force || num(S.simHours, 0) - (E.lastDispatchH == null ? -999 : E.lastDispatchH) >= intervalH;
    if (due) {
      const cand = pickCandidate(E, tickerCandidates(G, S, ev, E.tier));
      if (cand && emitDispatch(S, E, E.tier, cand)) {
        emitted++;
        tickerChime(G, S, E, E.tier, now, 'ticker');
      }
    }
  }

  E.prev = snapshotPrev(ev, S);
  E.lastEvalH = num(S.simHours, 0);
  E.reason = effectiveReason(ev, E.tier, E);
  E.live = liveSummary(E, ev, E.tier, E.reason, S.simHours);
  return E.live;
}

// Called from Game._simulateStep (decoupled 100 ms sim clock), never from requestAnimationFrame.
export function tick(G, opts = {}) {
  const S = G && G.state;
  if (!S || !S.started || S.ended || !S.nation) return null;
  const E = ensureEngine(S);
  const force = !!opts.force;
  if (!force && num(S.simHours, 0) - (E.lastEvalH == null ? -999 : E.lastEvalH) < EVAL_STEP_H) return null;
  const ev = evaluateNewsState(G);
  return runTick(G, S, E, ev, opts);
}

export function onStart(G) {
  const S = G && G.state;
  if (!S) return;
  const E = normalize(S);
  E.started = true; E.tier = 0; E.rawTier = 0; E.hold = null; E.rr = 0;
  E.ring = []; E.lastText = ''; E.prev = null; E.reason = '';
  E.cueMs = [0, 0, 0, 0]; E.cueH = [-999, -999, -999, -999]; E.chimeMs = 0;
  E.lastEvalH = -999; E.lastDispatchH = -999; E.live = null; E.broadcastDay = 0;
  S.news = [];
  tick(G, { force: true });
}

export function onResume(G) {
  const S = G && G.state;
  if (!S) return;
  const E = normalize(S);
  E.started = true; E.hold = null; E.rr = 0; E.prev = null;
  E.cueMs = [0, 0, 0, 0]; E.cueH = [-999, -999, -999, -999]; E.chimeMs = 0;
  E.lastEvalH = -999; E.lastDispatchH = -999;
  E.ring = (S.news || []).slice(0, RING_MAX).map(n => ({ key: 'history:' + n.seq, tier: n.tier, text: n.text, h: num(S.simHours, 0) }));
  E.lastText = S.news && S.news[0] ? S.news[0].text : '';
  tick(G, { force: true });
}

/* ── daily broadcast (state-driven headline, items, tier header) ─── */

// Calm-tier desk leads: zero emergency language.
const T0_LEADS = ['CONTAINMENT LINES HOLDING', 'ROUTINE WATCH // NO ALERT', 'CITY DESKS TRACK A STEADY WEEK', 'PORTS ON TIME // GRID STABLE'];

function composeBroadcast(G, S, meta) {
  const tier = clamp(Math.round(meta.tier || 0), 0, 3);
  const info = NEWS_TIERS[tier];
  const ev = meta.ev;
  const t = ev.telemetry, sg = ev.signals, f = ev.flags;
  const N = S.nation;
  const items = [];
  const add = (tag, text, tone) => { if (text) items.push({ tag, text, tone: tone || 'info' }); };
  const pwr = Math.round(t.pwrPct), wtr = Math.round(t.wtrPct);
  const netTxt = moneySigned(N.net || 0);
  const gdpTxt = money(N.gdp || 0) + '/D';
  const mem = sg.members || [];
  const fx = sg.fx || {};
  const seat = sg.seat || { id: null, name: N.capital || 'CAPITAL', country: N.key };
  const day = Math.max(1, Math.round(meta.day || S.day || 1));
  const confInf = tie(G, S);
  const capClean = String(N.capital || 'CAPITAL').replace(/\.+$/, '');
  const tok = { seat: String(seat.name || '').toUpperCase(), capital: capClean.toUpperCase(), short: String(N.short || '').toUpperCase(), country: String(N.name || '').toUpperCase() };
  const homeNames = sg.homeCities.length ? sg.homeCities.map(c => c.name) : [seat.name];
  let hotspot = seat.id || null;

  if (tier === 0) {
    add('MARKETS', `Routine trading in ${capClean}. Treasury ${money(S.funds)} (${netTxt} today). GDP ${gdpTxt}; inflation ${num(N.inflation, 0).toFixed(1)}%.`, 'ok');
    add('GRID', `Grid maintenance on schedule. Power stable at ${pwr}%, water pressure ${wtr}%. No outages reported.`, 'ok');
    add('PORTS', `Port schedules on time. ${sg.closedPorts ? sg.closedPorts + ' closure(s) logged' : 'No closures'}; supply integrity ${Math.round(num(N.supplyIntegrity, 100))}%. ${t.convoys} military convoy${t.convoys === 1 ? '' : 's'} in transit.`, 'info');
    if (sg.charterCount > 0) {
      const names = [sg.cdcChartered ? 'CDC' : null, sg.whoChartered ? 'WHO' : null].filter(Boolean);
      if (sg.customCharters) names.push(`${sg.customCharters} field mandate${sg.customCharters === 1 ? '' : 's'}`);
      add('AGENCY', `Agency charters: ${names.join(' + ')} on station. Lab staffing review ${fx.cureGateOk ? 'complete; BSL suite staffed' : 'continues; research posts open'}.`, 'info');
    } else {
      add('AGENCY', `Agency charters pending: CDC and WHO remain offline pending Treasury and Clout approval. Lab staffing review continues; cure program ${num(S.cure, 0).toFixed(1)}%.`, 'info');
    }
    add('DIPLO', mem.length
      ? `Diplomacy: ${mem.length} coalition member${mem.length === 1 ? '' : 's'}. ${String(mem[0].country).toUpperCase()} wires ${money(mem[0].contrib || 0)}/day.`
      : 'Diplomacy: envoys tour regional capitals; coalition and trade talks continue on schedule.', 'info');
    add('BRIEF', fillTokens(T0_BRIEF[(day + String(N.key || '').length) % T0_BRIEF.length], tok), 'info');
  } else if (tier === 1) {
    const focal = sg.topCity || sg.unverifiedCities[0] || seat;
    hotspot = focal.id || seat.id || null;
    if (sg.unverifiedCities.length) add('WATCH', `Unverified clusters under sampling in ${namesOf(sg.unverifiedCities, 3)}. Lab confirmation pending; ${sg.unverifiedCities.length} city flagged.`, 'warn');
    else if (t.conf > 0) add('WATCH', `Hospital admissions uptick: ${fmtCases(confInf)} confirmed cases under monitoring in ${String(focal.name).toUpperCase()}. Clinics request more testing kits.`, 'warn');
    else add('WATCH', `Hospital admissions uptick under review in ${String(focal.name).toUpperCase()}. Clinics request more testing kits.`, 'warn');
    if (t.pwrPct < 80 || t.wtrPct < 80) add('SUPPLY', `Supply delays: power ${pwr}% and water ${wtr}% below nominal. Maintenance crews on standby.`, 'warn');
    else add('BUDGET', `Budget debate: treasury ${money(S.funds)} (${netTxt} today). Lawmakers question the emergency reserve.`, 'info');
    if (t.unrest >= 25) add('UNREST', `Local protests in ${String(focal.name).toUpperCase()}. Police deployments raised; city council opens a budget debate.`, 'warn');
    else if (t.convoys > 0) add('LOGISTICS', `${t.convoys} military convoy${t.convoys === 1 ? '' : 's'} rerouted around affected districts; supply delays logged.`, 'info');
    const brief = fillTokens(T1_BRIEF[(day + String(N.key || '').length) % T1_BRIEF.length], { city: String(homeNames[(day + String(N.key || '').length) % homeNames.length]).toUpperCase(), country: tok.country });
    add('BRIEF', brief, 'info');
  } else if (tier === 2) {
    const tc = sg.topCity || sg.topRiot || seat;
    hotspot = (sg.topRiot && !sg.topCity ? sg.topRiot.id : null) || tc.id || seat.id || null;
    if (t.conf > 0) add('SPREAD', `Confirmed spread: ${fmtCases(confInf)} cases across ${sg.confirmedCities.length} cit${sg.confirmedCities.length === 1 ? 'y' : 'ies'} in ${sg.confirmedCountries.length} countr${sg.confirmedCountries.length === 1 ? 'y' : 'ies'}. Quarantine order in ${String(tc.name).toUpperCase()}.`, 'warn');
    else add('ALERT', `Amber bulletin: ${ev.reasons[0] || ev.reason}. Emergency desk active.`, 'warn');
    if (sg.topRiot) add('RIOTS', `Riot Police and National Guard dispatched to ${String(sg.topRiot.name).toUpperCase()}. Curfew enforced; ${sg.riots.length} active riot${sg.riots.length === 1 ? '' : 's'}.`, 'bad');
    if (t.pwrPct < 60 || t.wtrPct < 60 || f.blackout || f.waterCrisis || (S.forces && S.forces.stalled)) add('RATIONS', `Fuel rationing and rolling blackouts: power ${pwr}%, water ${wtr}%. Guard escorts on supply convoys.`, 'bad');
    else add('RATIONS', `Fuel rationing under review; strategic reserve at ${Math.round(num(N.fuelStock, 0))}%. National Guard on standby.`, 'warn');
    add('ALERT', `Global readiness ${READINESS[Math.max(t.threatLvl, 2)]} (threat level ${Math.max(t.threatLvl, 2)}). ${sg.membersCount} coalition partner${sg.membersCount === 1 ? '' : 's'} on alert.`, 'warn');
    const brief = fillTokens(T2_BRIEF[(day + String(N.key || '').length) % T2_BRIEF.length], { city: String(tc.name).toUpperCase(), country: String(tc.country || N.name).toUpperCase() });
    add('BRIEF', brief, 'warn');
  } else {
    const tc = sg.topCollapsed || sg.topCity || seat;
    hotspot = tc.id || seat.id || null;
    add('BREAKDOWN', `Civil breakdown: ${sg.collapsed.length} cities collapsed and ${sg.collapsedCountries} regions down. ${sg.riots.length} active riot${sg.riots.length === 1 ? '' : 's'}.`, 'bad');
    add('EVAC', `Evacuation corridors open out of ${String(tc.name).toUpperCase()}. Air Force sorties cover the highway; civilians told to move at first light.`, 'bad');
    add('AIR', `Air Force sorties run over ${String(tc.name).toUpperCase()}; strike package tasked, command points ${Math.round(num(S.commandPoints, 0))}.`, 'warn');
    if (t.dead > 0) add('DEAD', `Casualty toll ${fmtPeople(t.dead)} dead (+${fmtPeople(t.deadDelta)} in 24H).`, 'bad');
    if (f.pwrLow || f.wtrLow) add('GRID', `Grid failure: power ${pwr}%, water ${wtr}%. Rolling outages across ${sg.collapsed.length || 1} districts.`, 'bad');
    else add('ALERT', `${ev.reasons[0] || 'National emergency in effect'}. Cabinet meets in emergency session.`, 'bad');
    const brief = fillTokens(T3_BRIEF[(day + String(N.key || '').length) % T3_BRIEF.length], { city: String(tc.name).toUpperCase(), country: String(tc.country || N.name).toUpperCase() });
    add('BRIEF', brief, 'bad');
  }

  const headline = items.length ? items[0].text : ev.reason;
  // News-desk copy: short punchy lead headline + ticker lines built from live telemetry.
  const up = s => String(s || '').toUpperCase();
  let lead = '';
  let ticker = [];
  if (tier === 0) {
    lead = (t.pwrPct < 92 || t.wtrPct < 92) ? 'GRID CREWS ON SCHEDULE // NO ALERTS' : T0_LEADS[(day + String(N.key || '').length) % T0_LEADS.length];
    ticker = [
      'EVAC // NO EVACUATION ORDERS ACTIVE',
      `AIR // ${t.convoys} MILITARY CONVOY${t.convoys === 1 ? '' : 'S'} IN TRANSIT`,
      'DEAD // NO CASUALTY REPORT FILED',
      `GRID // POWER ${pwr}% // WATER ${wtr}%`,
      `HOTSPOT // ${tok.capital} // ROUTINE DESK`
    ];
  } else if (tier === 1) {
    const city = up((sg.topCity || sg.unverifiedCities[0] || seat).name);
    lead = sg.unverifiedCities.length ? 'UNVERIFIED CLUSTERS UNDER SAMPLING'
      : t.unrest >= 25 ? 'PROTESTS GROW OVER EMERGENCY BUDGET'
      : 'HOSPITAL ADMISSIONS UPTICK UNDER REVIEW';
    if (t.pwrPct < 80 || t.wtrPct < 80) lead = 'SUPPLY DELAYS STRAIN THE CITY GRID';
    ticker = [
      `EVAC // NO ORDERS // ${city} CLINICS MONITORED`,
      `AIR // ${t.convoys} CONVOY${t.convoys === 1 ? '' : 'S'} REROUTED`,
      'DEAD // NO CONFIRMED TOLL REPORTED',
      `GRID // POWER ${pwr}% // WATER ${wtr}%`,
      `HOTSPOT // ${city} // WATCH DESK`
    ];
  } else if (tier === 2) {
    const city = up((sg.topRiot || sg.topCity || seat).name);
    lead = sg.topRiot ? 'RIOT POLICE DISPATCHED // CURFEW ENFORCED'
      : (t.conf > 0 ? 'QUARANTINE ZONES WIDEN AS CASES RISE' : 'DEVELOPING STORY // OFFICIALS BRIEF NATION');
    ticker = [
      `EVAC // PRECAUTIONARY MOVES IN ${city}`,
      'AIR // NATIONAL GUARD ON STANDBY',
      'DEAD // TOLL UNDER VERIFICATION',
      `GRID // POWER ${pwr}% // WATER ${wtr}%${f.blackout ? ' // BLACKOUT' : ''}`,
      `HOTSPOT // ${city} // CURFEW IN FORCE`
    ];
  } else {
    const tc3 = sg.topCollapsed || sg.topCity || seat;
    const city = up(tc3.name);
    const burning = sg.riots.length >= 2 || sg.collapsed.length >= 2;
    lead = sg.topRiot && burning ? 'MILITARY DEPLOYED AS CITIES BURN'
      : (f.pwrLow || f.wtrLow ? 'GRID FAILS AS EVACUATION CONTINUES' : 'CIVIL BREAKDOWN // EVAC CORRIDORS OPEN');
    ticker = [
      `EVAC // CORRIDORS OPEN OUT OF ${city}`,
      `AIR // SORTIES OVER ${city}`,
      t.dead > 0 ? `DEAD // ${fmtPeople(t.dead)} DEAD (+${fmtPeople(t.deadDelta)} IN 24H)` : 'DEAD // TOLL NOT YET CONFIRMED',
      `GRID // POWER ${pwr}% // WATER ${wtr}% // ROLLING OUTAGES`,
      `HOTSPOT // ${city} // EMERGENCY DESK`
    ];
  }
  const tickClean = ticker.map(s => String(s).replace(/\s+/g, ' ').trim().slice(0, 74).toUpperCase());
  const threatLvlShown = Math.max(t.threatLvl, tier);
  // GNN-7 desk layer: network identity, rundown, tease, correspondent and SITREP from the same facts as the ticker.
  const hotCity = hotspot && S.byId && typeof S.byId.get === 'function' ? S.byId.get(hotspot) : null;
  const hotName = up((hotCity && hotCity.name) || seat.name || 'CAPITAL');
  const hotStation = stationCodeFor(hotCity || hotName);
  const hotWx = weatherBrief(hotCity || hotName, num(S.simHours, 0));
  let rundown;
  if (tier === 0) {
    rundown = [
      `GRID // POWER ${pwr}% // WATER ${wtr}% // NO OUTAGES REPORTED`,
      `THE LEDGER // TREASURY ${money(S.funds)} (${netTxt} TODAY) // GDP ${gdpTxt}`,
      `WEATHER // ${hotName} ${hotStation} // ${hotWx}`
    ];
  } else if (tier === 1) {
    rundown = [
      `WATCH DESK // ${hotName} CLINICS REQUEST MORE TESTING KITS`,
      sg.unverifiedCities.length ? `THE LINE // ${sg.unverifiedCities.length} CIT${sg.unverifiedCities.length === 1 ? 'Y' : 'IES'} FLAGGED FOR SAMPLING` : 'THE LINE // HOSPITAL ADMISSIONS UNDER REVIEW',
      `THE LEDGER // TREASURY ${money(S.funds)} (${netTxt} TODAY)`
    ];
  } else if (tier === 2) {
    rundown = [
      `EMERGENCY DESK // ${hotName} // ${sg.topRiot ? 'CURFEW IN FORCE' : 'QUARANTINE ORDER IN FORCE'}`,
      t.conf > 0 ? `THE LINE // ${sg.confirmedCities.length} CITIES CONFIRMED // ${sg.confirmedCountries.length} COUNTRIES AFFECTED` : `THE LINE // ${sg.riots.length} ACTIVE RIOT${sg.riots.length === 1 ? '' : 'S'}`,
      'DISSENT // PROVINCIAL CLINICS DISPUTE THE OFFICIAL COUNT'
    ];
  } else {
    rundown = [
      `EMERGENCY RELAY // ${hotName} // EVACUATION CORRIDORS OPEN`,
      `THE LINE // ${sg.collapsed.length} CIT${sg.collapsed.length === 1 ? 'Y' : 'IES'} DARK // ${sg.collapsedCountries} REGION${sg.collapsedCountries === 1 ? '' : 'S'} DOWN`,
      t.dead > 0 ? `CASUALTY TOLL // ${fmtPeople(t.dead)} DEAD (+${fmtPeople(t.deadDelta)} IN 24H)` : 'DISSENT // MINISTRIES DISPUTE THE OFFICIAL COUNT'
    ];
  }
  const deskRundown = rundown.map(s => String(s).replace(/\s+/g, ' ').trim().slice(0, 78).toUpperCase());
  const tease = nextOnTeaser({ day, lead, tier }, tier);
  const corr = correspondentFor(day, hotName);
  return {
    id: meta.id, day, time: '06:00 UTC',
    threat: READINESS[clamp(threatLvlShown, 0, 4)], threatLvl: threatLvlShown,
    phase: (S.escalation && S.escalation.phase) || 1,
    phaseName: PHASE_NAMES[clamp(((S.escalation && S.escalation.phase) || 1) - 1, 0, 3)],
    phaseSpan: phaseSpanOf(S, (S.escalation && S.escalation.phase) || 1),
    diffTag: difficultyOf(S).tag,
    tier: info.id, tierCode: info.code, tierName: info.name, tierReason: meta.reason || ev.reason,
    stage: info.stage, stageLabel: info.stageLabel, station: info.station, homeBreach: !!f.homeBreach,
    headline, lead, ticker: tickClean, items, hotspotCityId: hotspot,
    network: NETWORK, networkLong: NETWORK_LONG, anchor: ANCHOR_NAME, anchorSignOff: ANCHOR_SIGN_OFF, wireService: WIRE_SERVICE,
    wireTag: `${WIRE_SERVICE} // ${info.code}`, rundown: deskRundown, nextTeaser: tease, correspondent: corr,
    sitrep: sitrepLine(S), weather: { station: hotStation, brief: hotWx },
    audio: { tier: info.id, bulletin: bulletinAudioOn(S), voice: info.voice, bioGate: tier >= 2 ? !!f.bioGate : false, bioGateReason: tier >= 2 ? f.bioGateReason : '' },
    pending: true, compact: !!(S.settings && S.settings.broadcast === 'compact'),
    ts: Date.now()
  };
}

export function buildDailyBroadcast(G, S, dayNumber, ctx = {}) {
  const E = ensureEngine(S);
  const ev = evaluateNewsState(G);
  runTick(G, S, E, ev, { rollover: true });   // hysteresis + ticker dispatch/cue for the rollover
  const tier = E.tier;
  const reason = effectiveReason(ev, tier, E);
  const b = composeBroadcast(G, S, { tier, ev, reason, day: dayNumber, id: dayNumber });
  S.broadcast = b;
  E.lastEvalH = num(S.simHours, 0);
  E.reason = reason;
  E.live = liveSummary(E, ev, tier, reason, S.simHours);
  E.broadcastDay = dayNumber;
  return b;
}

// Admin drawer test trigger: explicit override, bypasses tier gating and the bio gate for the manual stage.
export function buildAdminBroadcast(G, stageN) {
  const S = G && G.state;
  if (!S) return null;
  const stage = stageN === 3 ? 3 : stageN === 2 ? 2 : 1;
  const tier = stage === 3 ? 3 : stage === 2 ? 2 : 0;
  const info = NEWS_TIERS[tier];
  const ev = evaluateNewsState(G);
  const phase = (S.escalation && S.escalation.phase) || 1;
  const canClip = tier >= 2;
  const hq = S.hqCityId && S.byId ? S.byId.get(S.hqCityId) : null;
  const adminTicker = [
    'EVAC // MANUAL OVERRIDE ACTIVE',
    'AIR // FEED INJECTED FROM THE ADMIN CHANNEL',
    'DEAD // LIVE TELEMETRY UNCHANGED',
    `GRID // TIER ${info.code} // ${String(info.stageLabel).replace(/[\[\]]/g, '')}`,
    `HOTSPOT // ${String(hq ? hq.name : 'HQ').toUpperCase()} // ADMIN TEST`
  ].map(s => s.slice(0, 74).toUpperCase());
  return {
    id: `ADM-${stage}-${Date.now()}`, day: S.day, time: '06:00 UTC',
    threat: READINESS[clamp(Math.max(tier, ev.threatLvl), 0, 4)], threatLvl: Math.max(tier, ev.threatLvl),
    phase, phaseName: PHASE_NAMES[clamp(phase - 1, 0, 3)], phaseSpan: phaseSpanOf(S, phase), diffTag: difficultyOf(S).tag,
    tier, tierCode: info.code, tierName: info.name, tierReason: `ADMIN TEST TRIGGER // MANUAL STAGE ${stage} // ${info.code}`,
    stage: info.stage, stageLabel: info.stageLabel, station: info.station, homeBreach: !!ev.flags.homeBreach,
    headline: `OVERRIDE FEED // STAGE ${stage} BROADCAST INJECTED FROM THE ADMIN CHANNEL`,
    lead: `ADMIN FEED // STAGE ${stage} BROADCAST INJECTED`, ticker: adminTicker,
    items: [{ tag: 'OVERRIDE', text: `Admin test trigger. Tier ${info.code} (${info.name}) rendered from the admin drawer without touching live telemetry. Regular daily broadcasts resume on the next simulation day.${canClip ? ' Uploaded phase clip armed for this test.' : ''}`, tone: 'warn' }],
    hotspotCityId: S.hqCityId,
    network: NETWORK, networkLong: NETWORK_LONG, anchor: ANCHOR_NAME, anchorSignOff: ANCHOR_SIGN_OFF, wireService: WIRE_SERVICE,
    wireTag: `${WIRE_SERVICE} // ADMIN`, rundown: [
      `OVERRIDE // STAGE ${stage} INJECTED FROM THE ADMIN CHANNEL`,
      `GRID // TIER ${info.code} // ${String(info.stageLabel).replace(/[\[\]]/g, '')}`,
      nextOnTeaser({ day: S.day, lead: `ADMIN ${stage}`, tier }, tier)
    ],
    nextTeaser: nextOnTeaser({ day: S.day, lead: `ADMIN ${stage}`, tier }, tier),
    correspondent: { name: correspondentFor(S.day, 'STUDIO').name, place: 'ADMIN CHANNEL' },
    sitrep: sitrepLine(S), weather: { station: stationCodeFor(hq || 'HQ'), brief: weatherBrief(hq || 'HQ', num(S.simHours, 0)) },
    audio: { tier, bulletin: true, voice: info.voice, bioGate: canClip, bioGateReason: canClip ? 'ADMIN TEST TRIGGER' : '' },
    adminTest: true, pending: true, compact: false, ts: Date.now()
  };
}
