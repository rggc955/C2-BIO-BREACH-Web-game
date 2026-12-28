// GLOBAL C2 // autonomous nation "brain": one lightweight controller per country.
// Runs ONLY inside the decoupled simulation tick (Nation.onTick <- Game._simulateStep), never in rAF.
// Each country thinks on its own staggered timer (≈2 s of real time at 1× speed) using its own
// treasury, manpower, fuel and district telemetry, so there are no frame spikes.

import { CITY_DEFS } from './data.js?v=bc36';
import * as Mil from './military.js?v=bc36';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const r2 = v => Math.round(v * 100) / 100;
const r1 = v => Math.round(v * 10) / 10;

// At 1× speed HOURS_PER_SEC = 0.40, so 0.9 sim-hours ≈ 2.25 s of real time.
export const AI_THINK_H = 0.9;
export const AI_THINK_SEC = AI_THINK_H / 0.40;

/* ── Coalition Posture / Alignment Protocol (JCA) + comms blackout ── */
// A nation sits in one of three stances: INTEGRATED (full access), AUTONOMOUS (guarded, aid allowed),
// ISOLATED (hard-sealed, shoot-on-sight). A 90% infection load cuts comms (BLACKOUT) -> ISOLATED / DARK
// until infection falls to <= 75% and the power grid is restored.
export const RECON_REVEAL_H = 4;          // ≈10 s of real time at 1X (0.40 sim-h/s)
export const COMMS_BLACKOUT_IN = 0.90;
export const COMMS_RECOVER_OUT = 0.75;
export const JCA_INTEGRATED_AT = 72;
export const JCA_ISOLATED_AT = 28;
const JCA_KEYS = ['ISOLATED', 'AUTONOMOUS', 'INTEGRATED'];

function pad2(n) { return n < 10 ? '0' + n : '' + n; }
export function fmtPingHour(simHours) {
  if (typeof simHours !== 'number' || !isFinite(simHours)) return 'D01 00:00';
  return `D${pad2(Math.floor(simHours / 24) + 1)} ${pad2(Math.floor(simHours % 24))}:${pad2(Math.floor((simHours % 1) * 60))}`;
}
function ensureComms(S) {
  if (!S.comms || typeof S.comms !== 'object') S.comms = {};
  return S.comms;
}
function pushCommsNews(S, text, tone) {
  if (!Array.isArray(S.news)) S.news = [];
  if (S.news.some(n => n && n.text === text)) return false;
  S.newsSeq = (S.newsSeq || 0) + 1;
  S.news.unshift({ seq: S.newsSeq, tag: 'NEWS', tier: 3, code: 'T3:CRIT', tone: tone || 'crit', text, time: fmtPingHour(S.simHours), cityId: null });
  if (S.news.length > 16) S.news.length = 16;
  return true;
}
function baseRelation(S, key) {
  const C = S.coalition;
  if (!C) return 45;
  const m = (C.members || []).find(x => x.country === key);
  if (m) return m.relation;
  if (C.relations && typeof C.relations[key] === 'number') return C.relations[key];
  return 46;
}
export function jcaOf(S, country) {
  const A = S && S.aiNations;
  const st = A && A.countries ? A.countries[country] : null;
  const rec = S && S.comms ? S.comms[country] : null;
  const dark = !!(rec && rec.state === 'BLACKOUT');
  const home = !!(S && S.nation && S.nation.key === country);
  let state = st && st.jca ? st.jca : 'AUTONOMOUS';
  if (dark) state = 'ISOLATED';
  else if (home) state = 'INTEGRATED';
  const label = dark ? 'ISOLATED / DARK' : state;
  return {
    key: country, state, dark, home, label,
    score: st && typeof st.jcaScore === 'number' ? st.jcaScore : 50,
    tone: state === 'INTEGRATED' ? 'ok' : state === 'AUTONOMOUS' ? 'warn' : 'bad',
    sealed: !!(st && st.posture && (st.posture.border === 'SEALED' || st.posture.curfew || st.posture.martial))
  };
}
export function jcaState(S, country) { return jcaOf(S, country).state; }
export function nudgeJca(S, country, delta) {
  const A = S && S.aiNations;
  const st = A && A.countries ? A.countries[country] : null;
  if (!st) return null;
  const rec = S.comms && S.comms[country];
  if (rec && rec.state === 'BLACKOUT') return jcaOf(S, country);
  const before = st.jca;
  st.jcaScore = r2(clamp((typeof st.jcaScore === 'number' ? st.jcaScore : 50) + delta, 0, 100));
  const isPlayer = !!(S.nation && S.nation.key === country);
  let state = st.jcaScore >= JCA_INTEGRATED_AT ? 'INTEGRATED' : st.jcaScore <= JCA_ISOLATED_AT ? 'ISOLATED' : 'AUTONOMOUS';
  if (isPlayer) state = 'INTEGRATED';
  if (state !== st.jca) { st.jca = state; st.jcaSinceH = S.simHours; }
  if (st.jca !== before && st.decisions) {
    st.lastDecision = `JOINT COMMAND ALIGNMENT // ${country.toUpperCase()} // ${st.jca}`;
    st.decisions.unshift({ h: Math.round(S.simHours), d: S.day || 1, text: st.lastDecision });
    if (st.decisions.length > 8) st.decisions.length = 8;
  }
  return jcaOf(S, country);
}

const CITY_REGION = new Map(CITY_DEFS.map(d => [d[0], d[3]]));
const DEFAULT_REGION = new Map(CITY_DEFS.map(d => [d[2], d[3]]));

// Broad buckets used for the uniform outbreak draw (Americas, Europe, Africa, MENA, East/Southeast Asia, Oceania).
export const REGION_BUCKET = {
  'NORTH AMERICA': 'AMERICAS', 'SOUTH AMERICA': 'AMERICAS', 'EUROPE': 'EUROPE', 'AFRICA': 'AFRICA',
  'MIDDLE EAST': 'MENA', 'ASIA': 'EAST/SOUTHEAST ASIA', 'OCEANIA': 'OCEANIA'
};
export const BUCKET_ORDER = ['AMERICAS', 'EUROPE', 'AFRICA', 'MENA', 'EAST/SOUTHEAST ASIA', 'OCEANIA'];

export function regionOfCity(id) { return CITY_REGION.get(id) || 'EUROPE'; }
export function bucketOfCity(id) { return REGION_BUCKET[regionOfCity(id)] || 'EUROPE'; }
export function regionOfCountry(S, country) {
  const c = S && S.cities ? S.cities.find(x => x.country === country) : null;
  return (c && CITY_REGION.get(c.id)) || DEFAULT_REGION.get(country) || 'EUROPE';
}

function haversineKm(a, b) {
  if (!a || !b) return 99999;
  const R = 6371, toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat), dLon = toRad(b.lon - a.lon);
  const s1 = Math.sin(dLat / 2), s2 = Math.sin(dLon / 2);
  const h = s1 * s1 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * s2 * s2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

const SQUAD_KEYS = ['police', 'riot', 'guard', 'mech'];
const VEHICLE_KEYS = ['transport', 'ifv', 'armor', 'airlift'];
const SQUAD_DEF = {
  police: { cost: 25, hours: 6, name: 'BEAT POLICE' },
  riot: { cost: 40, hours: 8, name: 'RIOT POLICE' },
  guard: { cost: 85, hours: 16, name: 'NATIONAL GUARD' },
  mech: { cost: 160, hours: 24, name: 'MECHANIZED INFANTRY' }
};
const VEH_DEF = {
  transport: { cost: 38, hours: 10, name: 'TRANSPORT TRUCKS' },
  ifv: { cost: 65, hours: 16, name: 'MRAP / IFV' },
  armor: { cost: 110, hours: 24, name: 'MAIN BATTLE TANKS' },
  airlift: { cost: 150, hours: 30, name: 'C-130 AIRLIFT' }
};

/* ── state ───────────────────────────────────────────────────────── */

function newCountry(S, key, idx, cs) {
  const sb = (Mil.START_BASES && Mil.START_BASES[key]) || {};
  const bases = { police: (sb.police || []).length, armory: (sb.armory || []).length, airbase: (sb.airbase || []).length };
  const region = regionOfCountry(S, key);
  const seat = cs.slice().sort((a, b) => b.pop - a.pop)[0];
  const pop = cs.reduce((a, c) => a + c.pop, 0);
  const near = [];
  for (const c of S.cities) {
    if (c.country === key) continue;
    if (haversineKm(seat, c) <= 1600) near.push(c.id);
  }
  near.length = Math.min(near.length, 16);
  const periodH = AI_THINK_H * (0.86 + ((idx * 7) % 5) * 0.07);
  return {
    key, region, bucket: REGION_BUCKET[region] || 'EUROPE', seat: seat ? seat.id : null, cityIds: cs.map(c => c.id), near,
    nextThinkH: AI_THINK_H * (((idx * 0.381966) % 1) * 0.98 + 0.01),
    periodH,
    treasury: r2(45 + pop * 2.2), income: 0, upkeep: 0, manpower: Math.round(20 + pop * 6), fuel: 70, fuelProd: 0, fuelUse: 0,
    budget: { power: 0.2, water: 0.2, health: 0.2, defence: 0.25, fuel: 0.15 },
    bases, squads: { police: 0, riot: 0, guard: 0, mech: 0 }, vehicles: { transport: 0, ifv: 0, armor: 0, airlift: 0 },
    production: [], garrisons: {}, militia: 0,
    threat: 0, nearThreat: 0, unrest: 0, hot: 0, riots: 0, collapsed: 0,
    posture: { border: 'OPEN', grid: 'STABLE', defence: 'GARRISON READY', curfew: false, martial: false, airspace: 'OPEN' },
    sealed: [], martial: [], aid: null, rationing: false,
    lastDecision: 'CONTROLLER ONLINE', decisions: [], ticks: 0, built: 0,
    jca: null, jcaScore: 50, jcaSinceH: 0, jcaDark: false, dark: false,
    airOps: [], heliOps: [], groundOps: [], assets: { perimeter: {}, hospital: {}, fob: {} },
    uplinkUntil: -99, airliftUntil: -99, cordonUntil: -99, reconCdUntil: -99, forceCordonUntil: -99,
    _lastAirH: -99, _lastHeliH: -99, _lastGroundH: -99, _lastEngH: -99, _lastMobLogH: -99,
    _lastLogH: -99, _lastRiotLogH: -99, _lastBorderH: -99
  };
}

export function ensure(S) {
  if (!S || !Array.isArray(S.cities)) return null;
  let A = S.aiNations;
  if (!A || !A.countries) {
    A = { countries: {}, order: [], thinkH: AI_THINK_H };
    S.aiNations = A;
  }
  const byCountry = new Map();
  for (const c of S.cities) {
    if (!byCountry.has(c.country)) byCountry.set(c.country, []);
    byCountry.get(c.country).push(c);
  }
  let added = false;
  const keys = [...byCountry.keys()].sort();
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    let st = A.countries[key];
    if (!st) {
      st = newCountry(S, key, i, byCountry.get(key));
      A.countries[key] = st;
      added = true;
    }
    // Backfill fields for older saves.
    if (!st.squads) st.squads = { police: 0, riot: 0, guard: 0, mech: 0 };
    if (!st.vehicles) st.vehicles = { transport: 0, ifv: 0, armor: 0, airlift: 0 };
    if (!st.bases) st.bases = { police: 0, armory: 0, airbase: 0 };
    if (!Array.isArray(st.production)) st.production = [];
    if (!st.garrisons) st.garrisons = {};
    if (!st.posture) st.posture = { border: 'OPEN', grid: 'STABLE', defence: 'GARRISON READY', curfew: false, martial: false, airspace: 'OPEN' };
    if (!Array.isArray(st.sealed)) st.sealed = [];
    if (!Array.isArray(st.martial)) st.martial = [];
    if (!Array.isArray(st.decisions)) st.decisions = [];
    if (!Array.isArray(st.airOps)) st.airOps = [];
    if (!Array.isArray(st.heliOps)) st.heliOps = [];
    if (!Array.isArray(st.groundOps)) st.groundOps = [];
    if (!st.assets || typeof st.assets !== 'object') st.assets = { perimeter: {}, hospital: {}, fob: {} };
    if (!st.assets.perimeter) st.assets.perimeter = {};
    if (!st.assets.hospital) st.assets.hospital = {};
    if (!st.assets.fob) st.assets.fob = {};
    if (typeof st.jcaScore !== 'number') st.jcaScore = 50;
    if (st.jca !== 'INTEGRATED' && st.jca !== 'AUTONOMOUS' && st.jca !== 'ISOLATED') st.jca = null;
    if (typeof st.jcaSinceH !== 'number') st.jcaSinceH = S.simHours;
    if (st.jcaDark == null) st.jcaDark = false;
    if (st.dark == null) st.dark = false;
    if (typeof st.uplinkUntil !== 'number') st.uplinkUntil = -99;
    if (typeof st.airliftUntil !== 'number') st.airliftUntil = -99;
    if (typeof st.cordonUntil !== 'number') st.cordonUntil = -99;
    if (typeof st.reconCdUntil !== 'number') st.reconCdUntil = -99;
    if (typeof st.forceCordonUntil !== 'number') st.forceCordonUntil = -99;
    if (typeof st._lastAirH !== 'number') st._lastAirH = -99;
    if (typeof st._lastHeliH !== 'number') st._lastHeliH = -99;
    if (typeof st._lastGroundH !== 'number') st._lastGroundH = -99;
    if (typeof st._lastEngH !== 'number') st._lastEngH = -99;
    if (typeof st._lastMobLogH !== 'number') st._lastMobLogH = -99;
    ensureComms(S);
    if (!S.comms[key]) S.comms[key] = { state: 'ONLINE', sinceH: null, lastPingH: null, lastKnown: null, reconUntilH: -1, lastReconH: -99 };
    if (typeof st.nextThinkH !== 'number' || st.nextThinkH < S.simHours - 48) st.nextThinkH = S.simHours + AI_THINK_H * (((i * 0.381966) % 1) * 0.98 + 0.01);
    if (!Array.isArray(st.cityIds) || !Array.isArray(st.near)) {
      const fresh = newCountry(S, key, i, byCountry.get(key));
      st.cityIds = fresh.cityIds; st.near = fresh.near; st.seat = fresh.seat;
    }
  }
  if (added || A.order.length !== keys.length) A.order = keys;
  return A;
}

export function onStart(G, S) {
  const A = ensure(S);
  if (!A) return;
  for (let i = 0; i < A.order.length; i++) {
    const st = A.countries[A.order[i]];
    st.nextThinkH = S.simHours + AI_THINK_H * (((i * 0.381966) % 1) * 0.98 + 0.01);
  }
  if (G && G.addLog) G.addLog('SYS', `AUTONOMOUS NATION AI ONLINE // ${A.order.length} CONTROLLERS // STAGGERED ${AI_THINK_SEC.toFixed(1)}S THINK CYCLE`);
}

/* ── per-country brain ───────────────────────────────────────────── */

// Routine AI decisions are throttled to one comms line per ~2 s of real time so the player's log stays readable;
// major events (borders, martial law, counter-offensives, aid requests) always pass force=true.
let lastLogH = -999;
function logDec(G, S, st, text, tag = 'GOV', force = false) {
  st.lastDecision = text;
  st.decisions.unshift({ h: Math.round(S.simHours), d: S.day || 1, text });
  if (st.decisions.length > 8) st.decisions.length = 8;
  if (!force && S.simHours - lastLogH < 0.85) return;
  lastLogH = S.simHours;
  if (G && G.addLog) G.addLog(tag, text, {});
}

function pushProd(G, S, st, item) {
  st.production.push({ kind: item.kind, key: item.key, name: item.name, cost: item.cost, startH: S.simHours, doneH: r2(S.simHours + item.hours) });
  st.treasury = r2(Math.max(0, st.treasury - item.cost));
}

function spendable(st) { return st.treasury; }

function thinkCountry(G, S, st, h) {
  const isPlayer = !!(S.nation && st.key === S.nation.key);
  const cs = [];
  for (const id of st.cityIds) { const c = S.byId ? S.byId.get(id) : null; if (c) cs.push(c); }
  if (!cs.length) return;
  st.ticks++;

  /* 1. District telemetry: infections, unrest, grid stress, neighbouring threat. */
  let pop = 0, worst = 0, hot = 0, riots = 0, collapsed = 0, stabSum = 0, alive = 0;
  for (const c of cs) {
    pop += c.pop || 0;
    if (c.collapsed) { collapsed++; continue; }
    alive++;
    const sh = (c.infected || 0) / Math.max(0.01, c.pop);
    if (sh > worst) worst = sh;
    if (sh > 0.02) hot++;
    if (c.revolt) riots++;
    stabSum += c.stability || 0;
  }
  alive = Math.max(1, alive);
  const unrest = clamp((100 - stabSum / alive) / 100 + (riots ? 0.15 : 0), 0, 1);
  let nearThreat = 0;
  for (const nid of st.near) {
    const c = S.byId ? S.byId.get(nid) : null;
    if (!c || c.collapsed) continue;
    const sh = (c.infected || 0) / Math.max(0.01, c.pop);
    if (sh > nearThreat) nearThreat = sh;
  }
  st.threat = r2(worst); st.nearThreat = r2(nearThreat); st.unrest = r2(unrest); st.hot = hot; st.riots = riots; st.collapsed = collapsed;

  /* 2. Treasury / manpower / fuel (AI countries run their own books; the player's nation is co-op). */
  const N = S.nation;
  if (isPlayer) {
    st.treasury = r2(S.funds || 0);
    st.income = r2((N && N.totalIncome) || 0);
    st.upkeep = r2((N && N.totalExpenses) || 0);
    st.manpower = Math.round(S.forces && S.forces.manpower || 0);
    st.fuel = Math.round((N && N.fuelStock) || 0);
    st.squads = { police: (S.forces.units.police || 0), riot: (S.forces.units.riot || 0), guard: (S.forces.units.guard || 0), mech: (S.forces.units.mech || 0) };
    const M = S.military;
    if (M && M.states) {
      let b = { police: 0, armory: 0, airbase: 0 };
      for (const x of Object.values(M.states)) if (x.country === st.key) for (const t of ['police', 'armory', 'airbase']) if (x.facilities[t] && x.facilities[t].hp > 0) b[t]++;
      st.bases = b;
    }
  } else {
    const dtDays = (st.periodH || AI_THINK_H) / 24;
    const calm = 1 - Math.min(0.72, unrest * 0.55 + worst * 2.4 + collapsed * 0.2);
    const sqN = SQUAD_KEYS.reduce((a, k) => a + (st.squads[k] || 0), 0);
    const vN = VEHICLE_KEYS.reduce((a, k) => a + (st.vehicles[k] || 0), 0);
    const income = (6 + pop * 0.95) * (0.5 + 0.5 * calm);
    const upkeep = st.bases.police * 1.2 + st.bases.armory * 3 + st.bases.airbase * 6 + sqN * 1.5 + vN * 0.8;
    st.income = r2(income); st.upkeep = r2(upkeep);
    st.treasury = r2(clamp(st.treasury + (income - upkeep) * dtDays, 0, 2500));
    st.manpower = Math.round(clamp(st.manpower + (2 + pop * 0.5) * dtDays, 0, 999));
    st.fuelProd = r2(5 + pop * 0.12);
    st.fuelUse = r2(sqN * 0.35 + vN * 0.3);
    st.rationing = (st.fuel < 24 || (st.fuelUse > st.fuelProd && st.fuel < 45)) && st.threat < 0.3;
    st.fuel = r2(clamp(st.fuel + (st.fuelProd - st.fuelUse * (st.rationing ? 0.55 : 1)) * dtDays, 0, 100));
  }

  /* 3. Budget rebalance: power/water crews, hospitals, defence, fuel. */
  const need = {
    power: 0.6 + unrest * 1.4 + worst * 3,
    water: 0.6 + unrest * 1.2 + worst * 2,
    health: 1.2 + hot * 0.9 + worst * 8,
    defence: 0.8 + unrest * 1.6 + worst * 10 + (riots ? 1.5 : 0),
    fuel: st.rationing ? 2 : 0.7
  };
  const needSum = Object.values(need).reduce((a, b) => a + b, 0) || 1;
  for (const k of Object.keys(need)) st.budget[k] = r2(need[k] / needSum);

  /* 4. Power & water posture: prioritize hospitals/substations, ration during shortages. */
  const grid = (collapsed > 0 || worst > 0.15 || st.rationing && worst > 0.06) ? 'CRISIS' : (worst > 0.012 || nearThreat > 0.008 || unrest > 0.3 ? 'RATIONING' : 'STABLE');
  const gridChanged = st.posture.grid !== grid;
  st.posture.grid = grid;
  if (gridChanged && !isPlayer) {
    const txt = grid === 'STABLE' ? `${st.key.toUpperCase()} GRID STABLE // NORMAL ALLOCATION`
      : grid === 'RATIONING' ? `${st.key.toUpperCase()} GRID RATIONING // HOSPITALS & SUBSTATIONS PRIORITIZED`
        : `${st.key.toUpperCase()} GRID CRISIS // EMERGENCY LOAD SHEDDING`;
    logDec(G, S, st, `NATION AI // ${txt}`);
  }
  if (!isPlayer) {
    // Local crews work the districts every think: stable grids restore services, rationing holds the line.
    for (const c of cs) {
      if (c.collapsed) continue;
      if (grid === 'STABLE') {
        c.stability = Math.min(c.baseStability || 100, (c.stability || 0) + 0.32);
        c.morale = Math.min(c.baseMorale || 100, (c.morale || 0) + 0.1);
      } else if (grid === 'RATIONING') {
        c.stability = Math.min(c.baseStability || 100, (c.stability || 0) + 0.06);
      } else {
        c.stability = Math.max(0, (c.stability || 0) - 0.08);
      }
    }
  }

  /* 4b. Comms blackout: national infection >= 90% cuts telemetry. A sustained BLACKOUT holds until
     infection falls to <= 75% AND the power grid is restored. Runs only on this decoupled AI tick. */
  const comms = ensureComms(S);
  let crec = comms[st.key];
  if (!crec) crec = comms[st.key] = { state: 'ONLINE', sinceH: null, lastPingH: null, lastKnown: null, reconUntilH: -1, lastReconH: -99 };
  let cInf = 0, cStab = 0, cAlive = 0;
  for (const c of cs) { cInf += Math.max(0, c.infected || 0); if (!c.collapsed) { cStab += c.stability || 0; cAlive++; } }
  const infRate = pop > 0 ? cInf / pop : 0;
  const pGrid = S.grids ? S.grids.power : null;
  // Grid restored: real power grid healthy for the player seat; an AI nation's grid is back when no city has
  // collapsed and fuel stock is above the emergency blackout floor (rationing / load shedding).
  const gridOk = isPlayer ? !!(!pGrid || (!pGrid.blackout && pGrid.stability >= 55)) : (collapsed === 0 && !(st.fuel < 12));
  let commsEvent = null;
  if (crec.state !== 'BLACKOUT' && infRate >= COMMS_BLACKOUT_IN) {
    crec.state = 'BLACKOUT'; crec.sinceH = h; crec.lastPingH = h; crec.reconUntilH = -1;
    const cities = {};
    for (const c of cs) cities[c.id] = { infected: c.infected || 0, stability: c.stability || 0, morale: c.morale || 0, collapsed: !!c.collapsed };
    crec.lastKnown = { rate: Math.min(1, infRate), infected: cInf, pop, stability: cAlive ? cStab / cAlive : 0, cities };
    commsEvent = 'LOST';
  } else if (crec.state === 'BLACKOUT' && infRate <= COMMS_RECOVER_OUT && gridOk) {
    crec.state = 'ONLINE'; crec.sinceH = null; crec.lastPingH = null; crec.lastKnown = null; crec.reconUntilH = -1;
    commsEvent = 'RESTORED';
  } else if (crec.state === 'BLACKOUT' && crec.lastKnown) {
    // Sustained blackout: keep the last-known snapshot frozen (never refreshed while dark).
    crec.lastKnown.rate = crec.lastKnown.rate;
  }
  st.dark = crec.state === 'BLACKOUT';
  if (commsEvent === 'LOST') {
    st.aid = null;
    st.airOps = []; st.heliOps = []; st.groundOps = [];
    st.jcaScore = Math.min(typeof st.jcaScore === 'number' ? st.jcaScore : 50, 20);
    logDec(G, S, st, `COMMS LOST // ${st.key.toUpperCase()} // GRID & TELEMETRY OFFLINE`, 'GOV', true);
    pushCommsNews(S, `COMMS LOST // ${st.key.toUpperCase()} // GRID & TELEMETRY OFFLINE`, 'crit');
    if (G.addAlert) G.addAlert('gov', `COMMS BLACKOUT // ${st.key.toUpperCase()} // 90% INFECTED // GRID & TELEMETRY OFFLINE`, { ttlMs: 9500 });
  } else if (commsEvent === 'RESTORED') {
    st.jcaScore = Math.max(typeof st.jcaScore === 'number' ? st.jcaScore : 42, 42);
    logDec(G, S, st, `COMMS RESTORED // ${st.key.toUpperCase()} // GRID ONLINE // TELEMETRY BACK`, 'GOV', true);
    pushCommsNews(S, `COMMS RESTORED // ${st.key.toUpperCase()} // TELEMETRY ONLINE`, 'ok');
    if (G.addAlert) G.addAlert('gov', `COMMS RESTORED // ${st.key.toUpperCase()} // GRID & TELEMETRY ONLINE`, { ttlMs: 7500 });
  }

  /* 4c. Joint Command Alignment: 3-state posture derived from threat, relations, aid and player actions. */
  {
    const prevJca = st.jca;
    let score = typeof st.jcaScore === 'number' ? st.jcaScore : 50;
    if (st.dark) score = Math.min(score, 20);
    else if (isPlayer) score = 100 + (score - score);
    else {
      const rel = baseRelation(S, st.key);
      const member = !!(S.coalition && S.coalition.members && S.coalition.members.some(m => m.country === st.key));
      if (member) score += (100 - score) * 0.22;
      else score += (rel - score) * 0.05;
      if (st.aid) score += 1.2;
      if (worst > 0.45 || collapsed > 0) score -= 1.4;
      else if (worst > 0.2) score -= 0.4;
    }
    score = clamp(score, 0, 100);
    const state = st.dark || score <= JCA_ISOLATED_AT ? 'ISOLATED' : score >= JCA_INTEGRATED_AT ? 'INTEGRATED' : 'AUTONOMOUS';
    st.jcaScore = r2(score);
    st.jcaDark = !!st.dark;
    if (st.jca !== state) {
      st.jca = state; st.jcaSinceH = h;
      if (!isPlayer && prevJca && prevJca !== state) {
        if (!st.dark) logDec(G, S, st, `JOINT COMMAND ALIGNMENT // ${st.key.toUpperCase()} // ${state}`, 'GOV', true);
        if (G.addAlert && state !== 'ISOLATED') G.addAlert('gov', `JCA ${state} // ${st.key.toUpperCase()}${state === 'AUTONOMOUS' ? ' // REQUEST OVERFLIGHT BEFORE HEAVY TROOPS' : ' // FULL COALITION ACCESS'}`, { ttlMs: 6500 });
      }
    }
  }

  /* 5. Border & airspace control (AI countries only: the player keeps command of their own borders). */
  if (!isPlayer) {
    const hardSealed = !!(st.dark || st.jca === 'ISOLATED');
    const forcedCordon = h < (st.forceCordonUntil == null ? -99 : st.forceCordonUntil);
    const wantSeal = hardSealed || forcedCordon || worst > 0.008 || nearThreat > 0.01 || (unrest > 0.45 && nearThreat > 0.004) || worst > 0.004 && unrest > 0.25;
    const lift = !hardSealed && !forcedCordon && worst < 0.003 && nearThreat < 0.003 && unrest < 0.4;
    if (wantSeal && st.posture.border !== 'SEALED') {
      let n = 0;
      for (const c of cs) {
        if (c.collapsed || c.borderLocked || c.martialLaw) continue;
        c.borderLocked = true; c.lockSource = 'AI'; st.sealed.push(c.id); n++;
      }
      if (n > 0) {
        st.posture.border = 'SEALED'; st.posture.airspace = 'CLOSED';
        if (h - st._lastBorderH > 8) {
          st._lastBorderH = h;
          logDec(G, S, st, `NATION AI // ${st.key.toUpperCase()} // LAND & SEA BORDERS SEALED // AIRSPACE CLOSED // ${n} CITIES`, 'GOV', true);
          if (G.addAlert) G.addAlert('gov', `BORDER SEALED // ${st.key.toUpperCase()} // AI AUTONOMOUS CONTROL`, { ttlMs: 6500 });
        }
      }
    } else if (lift && (st.posture.border === 'SEALED' || st.sealed.length)) {
      let n = 0;
      for (const id of st.sealed) {
        const c = S.byId.get(id);
        if (c && c.borderLocked && c.lockSource === 'AI' && !c.martialLaw) { c.borderLocked = false; c.lockSource = null; c.govtCooldownUntil = S.simHours + 12; n++; }
      }
      st.sealed = st.sealed.filter(id => { const c = S.byId.get(id); return c && c.borderLocked && c.lockSource === 'AI'; });
      if (st.posture.border === 'SEALED') {
        st.posture.border = 'OPEN'; st.posture.airspace = 'OPEN';
        logDec(G, S, st, `NATION AI // ${st.key.toUpperCase()} // BORDERS REOPENED // THREAT RECEDING${n ? ` // ${n} CITIES` : ''}`);
      }
    }
    // Curfew / quarantine when unrest or infections cross thresholds.
    const curfew = (worst > 0.03 || nearThreat > 0.03 || unrest > 0.34) && wantSeal;
    if (curfew !== st.posture.curfew) {
      st.posture.curfew = curfew;
      if (curfew && h - st._lastBorderH > 6) logDec(G, S, st, `NATION AI // ${st.key.toUpperCase()} // CURFEW & QUARANTINE IMPOSED`);
    }
    // MARTIAL LAW: only when a city is overrun or rioting inside an active hot zone.
    const martialTargets = cs.filter(c => !c.collapsed && !c.martialLaw && !c.revolt && c.morale > 40 && c.stability > 18 && ((c.infected || 0) / Math.max(0.01, c.pop) > 0.16 || (c.revolt && nearThreat > 0.03)))
      .sort((a, b) => (b.infected / b.pop) - (a.infected / a.pop)).slice(0, 2);
    if ((worst > 0.16 || (riots > 0 && (worst > 0.06 || nearThreat > 0.08))) && st.posture.martial !== true || martialTargets.length && worst > 0.16) {
      for (const c of martialTargets) {
        if (st.martial.length >= 3) break;
        c.martialLaw = true; st.martial.push(c.id);
        logDec(G, S, st, `NATION AI // ${c.name.toUpperCase()} // MARTIAL LAW DECLARED // ${st.key.toUpperCase()}`, 'GOV', true);
      }
      if (st.martial.length) st.posture.martial = true;
    }
    // Lift martial law before it backfires.
    st.martial = st.martial.filter(id => {
      const c = S.byId.get(id);
      if (!c || c.collapsed) return false;
      const sh = (c.infected || 0) / Math.max(0.01, c.pop);
      if (sh < 0.035 || (c.morale || 0) < 34) { if (c.martialLaw) c.martialLaw = false; return false; }
      return true;
    });
    if (st.posture.martial && !st.martial.length) st.posture.martial = false;
    if (curfew && !isPlayer) { for (const c of cs) if (!c.collapsed && c.stability < 60) c.stability = Math.min(100, c.stability + 0.05); }
  } else {
    // Player nation: posture mirrors the player's own orders.
    const locked = cs.filter(c => c.borderLocked || c.martialLaw).length;
    st.posture.border = locked === 0 ? 'OPEN' : locked >= cs.length / 2 ? 'SEALED' : 'PARTIAL';
    st.posture.airspace = st.posture.border === 'SEALED' ? 'CLOSED' : 'OPEN';
    st.posture.curfew = locked > 0;
    st.posture.martial = cs.some(c => c.martialLaw);
  }

  /* 6. Force generation: bases, squads and vehicles from its OWN treasury. */
  if (!isPlayer) {
    // 6a. Complete production.
    for (let i = st.production.length - 1; i >= 0; i--) {
      const o = st.production[i];
      if (h + 1e-9 < o.doneH) continue;
      st.production.splice(i, 1);
      if (o.kind === 'base') { st.bases[o.key] = (st.bases[o.key] || 0) + 1; st.built++; logDec(G, S, st, `NATION AI // ${st.key.toUpperCase()} // ${o.name} ONLINE // LOCAL FORCES CAN NOW STAGE HERE`); }
      else if (o.kind === 'squad') { st.squads[o.key] = (st.squads[o.key] || 0) + 1; st.built++; }
      else if (o.kind === 'vehicle') { st.vehicles[o.key] = (st.vehicles[o.key] || 0) + 1; st.built++; }
    }
    // 6b. Bases as threat grows.
    const wantBase = {
      police: pop > 6 ? (unrest > 0.3 || nearThreat > 0.02 ? 2 : 1) : 1,
      armory: (worst > 0.012 || nearThreat > 0.015 || pop > 16) ? (worst > 0.08 ? 2 : 1) : 0,
      airbase: (worst > 0.07 || pop > 30) ? 1 : 0
    };
    for (const t of ['armory', 'police', 'airbase']) {
      const have = (st.bases[t] || 0) + st.production.filter(o => o.kind === 'base' && o.key === t).length;
      if (have >= wantBase[t]) continue;
      const def = Mil.FACILITIES[t];
      if (!def || spendable(st) < def.cost * 1.15) continue;
      pushProd(G, S, st, { kind: 'base', key: t, name: def.short, cost: def.cost, hours: def.hours });
      logDec(G, S, st, `NATION AI // ${st.key.toUpperCase()} // REQ ${def.short} UNDER CONSTRUCTION // $${def.cost}M // ETA ${def.hours}H`);
      break;
    }
    // 6c. Squads based on threat & unrest (one purchase per think keeps the economy honest).
    const wantSq = {
      police: clamp(Math.round(0.4 + unrest * 3 + pop / 45), 0, 3),
      riot: clamp(Math.round(riots * 1.2 + unrest * 2.2), 0, 2),
      guard: clamp(Math.round(worst * 26 + nearThreat * 8), 0, 3),
      mech: worst > 0.16 ? 1 : 0
    };
    for (const k of ['guard', 'riot', 'police', 'mech']) {
      const have = (st.squads[k] || 0) + st.production.filter(o => o.kind === 'squad' && o.key === k).length;
      if (have >= wantSq[k]) continue;
      if (k !== 'mech' && (st.bases[k === 'guard' || k === 'mech' ? 'armory' : 'police'] || 0) <= 0) continue;
      const def = SQUAD_DEF[k];
      if (!def || spendable(st) < def.cost * 1.4 || st.manpower < (k === 'guard' ? 20 : 6)) continue;
      pushProd(G, S, st, { kind: 'squad', key: k, name: def.name, cost: def.cost, hours: def.hours });
      st.manpower = Math.max(0, st.manpower - (k === 'guard' ? 20 : 6));
      break;
    }
    // 6d. Vehicles for mobility, riot control and coalition airlift.
    const wantVeh = {
      transport: (st.squads.guard || 0) > 0 ? 1 : 0,
      ifv: worst > 0.05 ? 1 : 0,
      armor: worst > 0.16 ? 1 : 0,
      airlift: (st.aid || worst > 0.2) ? 1 : 0
    };
    for (const k of ['transport', 'ifv', 'armor', 'airlift']) {
      const have = (st.vehicles[k] || 0) + st.production.filter(o => o.kind === 'vehicle' && o.key === k).length;
      if (have >= wantVeh[k] || spendable(st) < VEH_DEF[k].cost * 1.6) continue;
      if (k === 'airlift' && (st.bases.airbase || 0) <= 0) continue;
      pushProd(G, S, st, { kind: 'vehicle', key: k, name: VEH_DEF[k].name, cost: VEH_DEF[k].cost, hours: VEH_DEF[k].hours });
      break;
    }
  }

  /* 6e. Autonomous mobilization: air sorties, rotary ops, ground columns, engineering works.
     Everything is paid from this nation's own treasury / fuel / manpower and only runs while comms are up. */
  if (!isPlayer && !st.dark) {
    const nAssets = m => Object.keys(m || {}).length;
    // Resolve completed air sorties.
    for (let i = st.airOps.length - 1; i >= 0; i--) {
      const op = st.airOps[i];
      if (h + 1e-9 < op.endH) continue;
      st.airOps.splice(i, 1);
      const tgt = S.byId.get(op.toId);
      if (!tgt || tgt.collapsed) continue;
      if (op.kind === 'jet') { tgt.infected = Math.max(0, (tgt.infected || 0) * 0.94); tgt.stability = Math.min(tgt.baseStability || 100, (tgt.stability || 0) + 2); if (G.addEffect) G.addEffect(tgt.id, 'jet'); }
      else if (op.kind === 'bomber') { tgt.infected = Math.max(0, (tgt.infected || 0) * 0.88); tgt.stability = Math.max(0, (tgt.stability || 0) - 1.5); if (G.addEffect) G.addEffect(tgt.id, 'bomber'); }
      else { tgt.morale = Math.min(tgt.baseMorale || 100, (tgt.morale || 0) + 5); tgt.stability = Math.min(tgt.baseStability || 100, (tgt.stability || 0) + 4); if (G.addEffect) G.addEffect(tgt.id, 'aid'); }
      if (h - st._lastMobLogH > 3.5) {
        st._lastMobLogH = h;
        const nm = tgt.name.toUpperCase();
        const txt = op.kind === 'cargo' ? `AIR OPS // ${st.key.toUpperCase()} C-130 AIRLIFT // ${nm} // SUPPLIES & TROOPS DELIVERED` : op.kind === 'bomber' ? `AIR OPS // ${st.key.toUpperCase()} BOMBER STRIKE // ${nm}` : `AIR OPS // ${st.key.toUpperCase()} FIGHTER SORTIE // ${nm}`;
        logDec(G, S, st, txt, 'GOV');
      }
    }
    // Resolve rotary ops.
    for (let i = st.heliOps.length - 1; i >= 0; i--) {
      const op = st.heliOps[i];
      if (h + 1e-9 < op.endH) continue;
      st.heliOps.splice(i, 1);
      const tgt = S.byId.get(op.toId);
      if (!tgt || tgt.collapsed) continue;
      if (op.role === 'attack') { tgt.infected = Math.max(0, (tgt.infected || 0) * 0.975); tgt.stability = Math.min(tgt.baseStability || 100, (tgt.stability || 0) + 2); }
      else if (op.role === 'medevac') { tgt.infected = Math.max(0, (tgt.infected || 0) * 0.985); tgt.morale = Math.min(tgt.baseMorale || 100, (tgt.morale || 0) + 3); }
      else {
        tgt.stability = Math.min(tgt.baseStability || 100, (tgt.stability || 0) + 2);
        if (tgt.revolt && Math.random() < 0.35) { tgt.revolt = false; tgt.revoltDays = 0; tgt.stability = Math.min(100, (tgt.stability || 0) + 8); }
      }
    }
    // Resolve ground columns.
    for (let i = st.groundOps.length - 1; i >= 0; i--) {
      const op = st.groundOps[i];
      if (h + 1e-9 < op.endH) continue;
      st.groundOps.splice(i, 1);
      const tgt = S.byId.get(op.toId);
      if (!tgt || tgt.collapsed) continue;
      const punch = op.unit === 'armor' ? 0.035 : op.unit === 'guard' ? 0.022 : op.unit === 'riot' ? 0.008 : 0.012;
      tgt.infected = Math.max(0, (tgt.infected || 0) * (1 - punch));
      tgt.stability = Math.min(tgt.baseStability || 100, (tgt.stability || 0) + (op.unit === 'riot' ? 5 : 2));
      tgt.morale = Math.min(tgt.baseMorale || 100, (tgt.morale || 0) + 1);
      if (tgt.revolt && op.unit !== 'infantry' && Math.random() < (op.unit === 'armor' ? 0.5 : 0.38)) {
        tgt.revolt = false; tgt.revoltDays = 0; tgt.stability = Math.min(100, (tgt.stability || 0) + 10);
        if (h - st._lastMobLogH > 3.5) { st._lastMobLogH = h; logDec(G, S, st, `GROUND OPS // ${st.key.toUpperCase()} ${op.unit.toUpperCase()} COLUMN // ${tgt.name.toUpperCase()} // RIOT SUPPRESSED`, 'GOV'); }
      }
    }
    // Launch new operations (throttled + capped so the sim stays cheap).
    const ranked = cs.filter(c => !c.collapsed).sort((a, b) => (
      ((b.infected || 0) / Math.max(0.01, b.pop)) * 14 + ((100 - (b.stability || 0)) / 100) * 3 + (b.revolt ? 2.5 : 0) + (b.id === st.seat ? 0.9 : 0)
    ) - (
      ((a.infected || 0) / Math.max(0.01, a.pop)) * 14 + ((100 - (a.stability || 0)) / 100) * 3 + (a.revolt ? 2.5 : 0) + (a.id === st.seat ? 0.9 : 0)
    ));
    const hotCity = ranked[0] || null;
    const airbase = cs.find(c => !c.collapsed && c.id === st.seat) || cs.find(c => !c.collapsed) || null;
    const threatOn = worst > 0.008 || nearThreat > 0.012 || riots > 0 || st.aid;
    // Air sorties: jets, bomber strikes, C-130 cargo airlifts.
    if (threatOn && airbase && hotCity && st.airOps.length < 3 && h - st._lastAirH > 0.62 && st.fuel >= 5 && st.treasury >= 8 && ((st.bases && st.bases.airbase) > 0 || (st.vehicles && st.vehicles.airlift) > 0)) {
      const sh = (hotCity.infected || 0) / Math.max(0.01, hotCity.pop);
      let kind = null, cost = 0, fuel = 0;
      if (st.aid && !st.airOps.some(o => o.kind === 'cargo') && (hot >= 1 || worst > 0.05)) { kind = 'cargo'; cost = 5; fuel = 4; }
      else if (sh > 0.3 && threatOn && st.vehicles.armor > 0) { kind = 'bomber'; cost = 11; fuel = 6; }
      else if (sh > 0.03 || hotCity.revolt) { kind = 'jet'; cost = 7; fuel = 4; }
      if (kind && spendable(st) >= cost && st.fuel >= fuel) {
        st.treasury = r2(Math.max(0, st.treasury - cost)); st.fuel = r2(Math.max(0, st.fuel - fuel)); st._lastAirH = h;
        st.airOps.push({ kind, fromId: airbase.id, toId: hotCity.id, startH: h, endH: r2(h + 0.85 + Math.random() * 0.5) });
        if (h - st._lastMobLogH > 3.5) { st._lastMobLogH = h; logDec(G, S, st, `AIR OPS // ${st.key.toUpperCase()} LAUNCH ${kind === 'cargo' ? 'C-130 AIRLIFT' : kind === 'bomber' ? 'BOMBER STRIKE' : 'FIGHTER SORTIE'} // ${airbase.name.toUpperCase()} -> ${hotCity.name.toUpperCase()}`, 'GOV'); }
      }
    }
    // Rotary ops: patrol, medevac, attack helicopters.
    if (threatOn && airbase && st.heliOps.length < 3 && h - st._lastHeliH > 0.55 && st.fuel >= 2 && st.treasury >= 4 && ((st.squads && (st.squads.guard || st.squads.riot || st.squads.police)) > 0 || (st.bases && st.bases.army > 0))) {
      const tgt = ranked.find(c => c.revolt) || ranked.find(c => (c.infected || 0) / Math.max(0.01, c.pop) > 0.015) || hotCity;
      if (tgt) {
        const tsh = (tgt.infected || 0) / Math.max(0.01, tgt.pop);
        const role = tsh > 0.08 ? 'attack' : (tgt.revolt || st.unrest > 0.42) ? 'patrol' : 'medevac';
        if (spendable(st) >= 4) {
          st.treasury = r2(Math.max(0, st.treasury - 4)); st.fuel = r2(Math.max(0, st.fuel - 2)); st._lastHeliH = h;
          st.heliOps.push({ role, fromId: airbase.id, toId: tgt.id, startH: h, endH: r2(h + 1.5 + Math.random() * 0.9) });
        }
      }
    }
    // Ground mobilization: armored columns, national guard, riot police, infantry columns.
    if (threatOn && hotCity && st.groundOps.length < 4 && h - st._lastGroundH > 0.5 && st.fuel >= 2 && st.treasury >= 5) {
      const tgt = ranked.find(c => c.revolt) || ranked.find(c => (c.infected || 0) / Math.max(0.01, c.pop) > 0.015) || hotCity;
      const from = cs.find(c => !c.collapsed && c.id !== tgt.id && c.id === st.seat) || cs.find(c => !c.collapsed && c.id !== tgt.id) || null;
      if (tgt && from) {
        let unit = 'infantry';
        const hasGuard = (st.squads.guard || 0) + (st.squads.mech || 0) > 0;
        const hasRiot = (st.squads.riot || 0) > 0;
        if ((st.vehicles.armor || 0) > 0 && worst > 0.1 && !tgt.revolt) unit = 'armor';
        else if (tgt.revolt && hasRiot) unit = 'riot';
        else if (hasGuard) unit = 'guard';
        st.treasury = r2(Math.max(0, st.treasury - 5)); st.fuel = r2(Math.max(0, st.fuel - 2)); st._lastGroundH = h;
        st.groundOps.push({ unit, fromId: from.id, toId: tgt.id, startH: h, endH: r2(h + 1.1 + Math.random() * 0.9) });
        if (h - st._lastMobLogH > 3.5) { st._lastMobLogH = h; logDec(G, S, st, `GROUND OPS // ${st.key.toUpperCase()} ${unit.toUpperCase()} COLUMN MOBILIZED // ${from.name.toUpperCase()} -> ${tgt.name.toUpperCase()}`, 'GOV'); }
      }
    }
    // Engineering & lockdown: field hospitals, defensive perimeters, staging FOBs on the map.
    if (h - st._lastEngH > 1.4 && spendable(st) >= 9) {
      const hotUn = cs.filter(c => !c.collapsed).sort((a, b) => ((b.infected || 0) / Math.max(0.01, b.pop)) - ((a.infected || 0) / Math.max(0.01, a.pop)));
      const hCity = hotUn[0] || null;
      const tsh = hCity ? (hCity.infected || 0) / Math.max(0.01, hCity.pop) : 0;
      let built = false;
      if (hCity && tsh > 0.22 && !st.assets.hospital[hCity.id] && nAssets(st.assets.hospital) < 2 && spendable(st) >= 22) {
        st.treasury = r2(Math.max(0, st.treasury - 22)); st.assets.hospital[hCity.id] = h; st._lastEngH = h; built = true;
        hCity.surgeUntil = Math.max(hCity.surgeUntil || -1, h + 48);
        logDec(G, S, st, `ENGINEERING // ${st.key.toUpperCase()} FIELD HOSPITAL DEPLOYED // ${hCity.name.toUpperCase()}`, 'GOV', true);
      } else if (hCity && tsh > 0.5 && !st.assets.fob[hCity.id] && nAssets(st.assets.fob) < 1 && spendable(st) >= 40) {
        st.treasury = r2(Math.max(0, st.treasury - 40)); st.assets.fob[hCity.id] = h; st._lastEngH = h; built = true;
        logDec(G, S, st, `ENGINEERING // ${st.key.toUpperCase()} STAGING FOB ESTABLISHED // ${hCity.name.toUpperCase()}`, 'GOV', true);
      } else {
        const pTgt = (riots || worst > 0.06) ? hotUn.find(c => (c.revolt || ((c.infected || 0) / Math.max(0.01, c.pop)) > 0.05 || c.borderLocked)) : null;
        if (pTgt && !st.assets.perimeter[pTgt.id] && nAssets(st.assets.perimeter) < 3 && spendable(st) >= 9) {
          st.treasury = r2(Math.max(0, st.treasury - 9)); st.assets.perimeter[pTgt.id] = h; st._lastEngH = h; built = true;
          pTgt.stability = Math.min(pTgt.baseStability || 100, (pTgt.stability || 0) + 3);
          logDec(G, S, st, `ENGINEERING // ${st.key.toUpperCase()} DEFENSIVE PERIMETER BUILT // ${pTgt.name.toUpperCase()}`, 'GOV');
        }
      }
      if (built && h - st._lastMobLogH > 3.5) st._lastMobLogH = h;
    }
  }

  /* 7. Active counter-offensives: assign garrisons to riots and hot clusters. */
  if (!isPlayer) {
    const avail = SQUAD_KEYS.reduce((a, k) => a + (st.squads[k] || 0), 0);
    const score = c => ((c.infected || 0) / Math.max(0.01, c.pop)) * 14 + ((100 - (c.stability || 0)) / 100) * 3 + (c.morale < 45 ? 1.5 : 0) + (c.id === st.seat ? 0.9 : 0) + (c.revolt ? 2.5 : 0);
    const ranked = cs.filter(c => !c.collapsed).sort((a, b) => score(b) - score(a));
    const gar = {};
    let left = avail;
    const vehN = (st.vehicles.ifv || 0) + (st.vehicles.armor || 0) * 2 + (st.vehicles.transport || 0) * 0.5;
    for (let i = 0; i < ranked.length && left > 0; i++) {
      const c = ranked[i];
      const sc = score(c);
      if (i > 0 && sc < 1.2) break;
      const n = i === 0 ? Math.min(left, Math.max(1, Math.ceil(left * 0.5))) : 1;
      gar[c.id] = { squads: n, vehicles: i === 0 ? vehN : 0 };
      left -= n;
    }
    st.garrisons = gar;
    // Riot suppression / counter-offensive pushes.
    for (const c of cs) {
      const g = gar[c.id];
      if (!g || c.collapsed) continue;
      const sh = (c.infected || 0) / Math.max(0.01, c.pop);
      const force = g.squads + g.vehicles * 0.5;
      if (c.revolt && force >= 1.5 && Math.random() < 0.12 * force) {
        c.revolt = false; c.revoltDays = 0;
        c.stability = Math.min(100, (c.stability || 0) + 12);
        c.morale = Math.min(c.baseMorale || 100, (c.morale || 0) + 7);
        if (h - st._lastRiotLogH > 5) {
          st._lastRiotLogH = h;
          logDec(G, S, st, `COUNTER-OFFENSIVE // ${c.name.toUpperCase()} // RIOT SUPPRESSED BY ${st.key.toUpperCase()} GARRISON // ${g.squads} SQUADS`, 'GOV', true);
        }
      }
      // Hot-zone sweeps: local troops cut active cases between district passes.
      if (sh > 0.01 && force > 0) {
        c.infected = Math.max(0, (c.infected || 0) - (c.infected || 0) * Math.min(0.06, 0.018 * force) * 24 * ((st.periodH || AI_THINK_H) / 24));
      }
    }
    const troopsSum = avail + vehN;
    st.posture.defence = (avail > 0 && (st.threat > 0.008 || st.nearThreat > 0.01 || st.riots > 0)) ? 'ACTIVE DEFENCE' : (troopsSum > 0 ? 'GARRISON READY' : 'UNARMED');
  } else {
    st.posture.defence = 'ACTIVE DEFENCE'; // player forces are handled by Military Command; AI never overrides them
    st.garrisons = {};
  }

  /* 8. Coalition aid requests when overwhelmed; clears when the situation stabilises. */
  if (!isPlayer) {
    // A blacked-out nation has no comms: automated aid requests are silenced.
    const overwhelmed = !st.dark && ((worst > 0.22 || collapsed > 0) || (hot >= 2 && worst > 0.12) || (riots >= 2 && worst > 0.06));
    if (overwhelmed && !st.aid) {
      st.aid = { sinceH: r1(h), level: worst > 0.4 || collapsed > 0 ? 2 : 1 };
      logDec(G, S, st, `COALITION AID REQUESTED // ${st.key.toUpperCase()} // ${collapsed > 0 ? 'CITY LOST' : Math.round(worst * 100) + '% INFECTED'} // FOB / AIRLIFT CONSENT GRANTED`, 'GOV', true);
      if (G.addAlert) G.addAlert('aid', `COALITION AID REQUESTED // ${st.key.toUpperCase()} // FOBs & AIRLIFT AUTHORIZED`, { ttlMs: 9000 });
      if (G.addEffect && st.seat) G.addEffect(st.seat, 'aid');
    } else if (st.aid && worst < 0.05 && collapsed === 0) {
      st.aid = null;
      logDec(G, S, st, `COALITION AID CLOSED // ${st.key.toUpperCase()} // OUTBREAK UNDER CONTROL`, 'GOV', true);
    }
  } else {
    st.aid = null;
  }
}

export function tick(G, S) {
  const A = ensure(S);
  if (!A) return;
  const h = S.simHours;
  // Staggered budget: at most two controllers think per sim tick, so colliding timers never spike a frame.
  let budget = 2;
  for (let i = 0; i < A.order.length && budget > 0; i++) {
    const st = A.countries[A.order[i]];
    if (!st || h + 1e-9 < st.nextThinkH) continue;
    st.nextThinkH = h + (st.periodH || AI_THINK_H);
    budget--;
    try { thinkCountry(G, S, st, h); } catch (err) { /* one controller never stops the simulation */ }
  }
}

/* ── integration + UI queries ────────────────────────────────────── */

// Added to Nation.defenseFlatFor / defenseMultFor: AI garrisons stack on top of the player's units and FOBs.
export function defenseFor(S, c) {
  if (!c) return { flat: 0, mult: 1 };
  const A = S && S.aiNations;
  const st = A && A.countries ? A.countries[c.country] : null;
  if (!st) return { flat: 0, mult: 1 };
  const g = (st.garrisons && st.garrisons[c.id]) || null;
  const A2 = st.assets || {};
  const perim = !!(A2.perimeter && A2.perimeter[c.id]);
  const fob = !!(A2.fob && A2.fob[c.id]);
  const flat = (g ? g.squads * 4.5 + g.vehicles * 2 : 0) + (perim ? 6 : 0) + (fob ? 9 : 0);
  const mult = 1 + Math.min(0.34, (g ? g.squads * 0.022 : 0) + (perim ? 0.03 : 0) + (fob ? 0.05 : 0));
  if (flat <= 0 && mult <= 1) return { flat: 0, mult: 1 };
  return { flat: r2(flat), mult };
}

// Called by Nation.action('diplo') when the player sends aid/grant or invites a nation that asked for help.
export function onDiploAid(S, country, kind) {
  const A = S && S.aiNations;
  const st = A && A.countries ? A.countries[country] : null;
  if (!st) return false;
  if (st.aid && (kind === 'aid' || kind === 'grant')) {
    st.lastDecision = `COALITION AID RECEIVED FROM ${S.nation ? S.nation.short : 'C2'} // GARRISONS RESUPPLIED`;
    st.aid = null;
    return true;
  }
  return false;
}

// Posture readout for the country inspector / dossier.
export function postureOf(S, country) {
  const A = ensure(S);
  const st = A && A.countries ? A.countries[country] : null;
  if (!st) return null;
  const isPlayer = !!(S.nation && country === S.nation.key);
  const st2 = A.countries[country];
  const ai = isPlayer ? 'CO-OP' : 'AUTONOMOUS';
  const border = st2.posture.border || 'OPEN';
  const grid = st2.posture.grid || 'STABLE';
  const defence = st2.posture.defence || 'GARRISON READY';
  const lines = [
    `AI: ${ai}`,
    `BORDER: ${border}${st2.posture.airspace === 'CLOSED' ? ' // AIRSPACE CLOSED' : ''}`,
    `GRID: ${grid}${st2.posture.curfew ? ' // CURFEW' : ''}${st2.posture.martial ? ' // MARTIAL LAW' : ''}`,
    `${defence === 'ACTIVE DEFENCE' ? 'ACTIVE DEFENCE' : defence}${st2.aid ? ' // AID REQUESTED' : ''}`
  ];
  return {
    key: country, ai, border, grid, defence, curfew: !!st2.posture.curfew, martial: !!st2.posture.martial, aid: st2.aid || null,
    threat: st2.threat || 0, nearThreat: st2.nearThreat || 0, treasury: st2.treasury || 0,
    squads: SQUAD_KEYS.reduce((a, k) => a + (st2.squads[k] || 0), 0),
    bases: ['police', 'armory', 'airbase'].reduce((a, k) => a + (st2.bases[k] || 0), 0),
    lastDecision: st2.lastDecision || '', lines, isPlayer
  };
}

export function postureLine(S, country) {
  const p = postureOf(S, country);
  if (!p) return '';
  return p.lines.join(' // ');
}

// Uniform global hub draw for outbreak seeds. Returns { primary, extras, pool } where every entry is a city id.
// Uses the supplied rng() in [0,1). Pool = every city with pop >= 4M across all regions (never weighted by size).
export function drawGlobalSeed(S, rng, opts = {}) {
  const pool = S.cities.filter(c => c.pop >= 4).map(c => c.id).sort();
  const fallback = S.cities.map(c => c.id).sort();
  const all = (pool.length >= 12 ? pool : fallback);
  const buckets = new Map();
  for (const id of all) {
    const c = S.byId.get(id);
    const b = bucketOfCity(id);
    if (!buckets.has(b)) buckets.set(b, []);
    buckets.get(b).push(id);
  }
  const bucketKeys = [...buckets.keys()].sort();
  const pickFrom = arr => arr[Math.floor(rng() * arr.length) % arr.length];
  // Region first (uniform across regions), then a uniform hub inside that region: no region and no hub size dominates.
  const primaryBucket = bucketKeys[Math.floor(rng() * bucketKeys.length) % bucketKeys.length];
  const primary = pickFrom(buckets.get(primaryBucket));
  const n = Math.max(1, opts.count || 1);
  const extras = [];
  if (n > 1) {
    const otherBuckets = bucketKeys.filter(b => b !== primaryBucket);
    // Fisher-Yates shuffle with the same seeded RNG, then take one hub from each of the next regions.
    for (let i = otherBuckets.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = otherBuckets[i]; otherBuckets[i] = otherBuckets[j]; otherBuckets[j] = t; }
    for (const b of otherBuckets) {
      if (extras.length >= n - 1) break;
      extras.push(pickFrom(buckets.get(b)));
    }
  }
  return { primary, extras, pool: all };
}
