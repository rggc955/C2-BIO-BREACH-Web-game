// GLOBAL C2 // GLOBAL TELEMETRY DECK — war-room STATS view.
// Tabbed KPI strip + native canvas charts + hotspot tap-to-locate + snapshot dossier.

import { Game, MUTATIONS, formatCount, pad2 } from './engine.js?v=bc36';
import { TelemetryChart, PAL, fmtAxis } from './charts.js?v=bc36';
import * as Nation from './nation.js?v=bc36';

const TABS = [
  { key: 'overview', label: 'OVERVIEW' },
  { key: 'epi', label: 'EPIDEMIOLOGY' },
  { key: 'hotspots', label: 'HOTSPOTS' },
  { key: 'econ', label: 'ECONOMY & C2' },
  { key: 'mut', label: 'MUTATIONS' }
];

const SHORT_REGION = {
  'NORTH AMERICA': 'N. AMERICA', 'LATAM': 'LATAM', 'EUROPE': 'EUROPE', 'MENA': 'MENA',
  'SUB-SAHARAN AFRICA': 'SUB-SAHARAN', 'SOUTH/EAST ASIA': 'S/EAST ASIA', 'OCEANIA': 'OCEANIA'
};
const VEC_LABELS = ['AIR', 'SEA', 'LAND', 'FOMITE', 'REFUGEE'];
const FALLBACK_SAMPLE = { h: 6, d: 1, inf: 0, conf: 0, rec: 0, cure: 0, r0: 1, hlt: 1, q: 0, dec: 0, mia: 0, mor: 50, cui: 50, gross: 0, lock: 0, upkeep: 0, net: 0, funds: 0, vec: [0.3, 0.2, 0.15, 0.32, 0.03], mut: 0, swan: '' };

const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const fmtH = h => pad2(((Math.round(h) % 24) + 24) % 24) + ':00';
const timeTag = s => `D${pad2(s.d)} ${fmtH(s.h)}Z`;
const setText = (el, txt) => { if (el && el.textContent !== txt) el.textContent = txt; };

let host = null;
let root = null;
let ctx = null;
let active = 'overview';
let activeCharts = [];
let pane = null;
let swipe = null;
const sigs = {};

const charts = {
  dual: new TelemetryChart('dual'),
  stack: new TelemetryChart('stack'),
  bars: new TelemetryChart('bars'),
  econ: new TelemetryChart('econ'),
  radar: new TelemetryChart('radar'),
  timeline: new TelemetryChart('timeline')
};

const LEG_DUAL = [
  { key: 'inf', label: 'INFECTED', color: PAL.crimson },
  { key: 'conf', label: 'CONFIRMED', color: PAL.ember },
  { key: 'rec', label: 'REC / REMOVED', color: PAL.slate },
  { key: 'cure', label: 'CURE %', color: PAL.emerald },
  { key: 'r0', label: 'R0', color: PAL.gold }
];
const LEG_STACK = [
  { key: 'hlt', label: 'HEALTHY', color: '#3f9e8a', fill: '#234b45', edge: '#4dc9a0' },
  { key: 'q', label: 'QUARANTINED', color: '#5c85a0', fill: '#31495a', edge: '#8799a5' },
  { key: 'inf', label: 'INFECTED', color: PAL.crimson, fill: '#b5443c', edge: '#e0564c' },
  { key: 'dec', label: 'DECEASED', color: '#9c5145', fill: '#6e3a35', edge: '#cf7446' },
  { key: 'mia', label: 'UNACCOUNTED / MIA', color: PAL.amber, fill: '#8a6a2e', edge: '#e2aa45' }
];
const LEG_ECON = [
  { key: 'gross', label: 'GDP INFLOW', color: PAL.emerald },
  { key: 'lock', label: 'LOCKDOWN LOSS', color: PAL.crimson },
  { key: 'upkeep', label: 'MIL UPKEEP', color: PAL.slate },
  { key: 'net', label: 'NET TREASURY', color: PAL.amber }
];
const LEG_BARS = [
  { key: 'inf', label: 'INFECTION %', color: PAL.crimson },
  { key: 'lock', label: 'LOCKDOWN', color: PAL.amber },
  { key: 'mor', label: 'MORALE', color: PAL.emerald },
  { key: 'fob', label: 'FOB COVER', color: PAL.steel }
];

/* ── chart configs ─────────────────────────────────────────────── */

function historyOf(S) {
  const hist = (S.history && S.history.length) ? S.history : [FALLBACK_SAMPLE];
  return hist;
}

function buildDualCfg(S) {
  const hist = historyOf(S);
  const series = [
    { key: 'inf', label: 'INFECTED (ACTIVE)', short: 'INF', color: PAL.crimson, width: 1.6, get: s => s.inf * 100, fmt: v => (v >= 10 ? v.toFixed(1) : v >= 1 ? v.toFixed(2) : v.toFixed(3)) + '%' },
    { key: 'conf', label: 'CONFIRMED', short: 'CONF', color: PAL.ember, get: s => s.conf * 100, fmt: v => (v >= 10 ? v.toFixed(1) : v.toFixed(2)) + '%' },
    { key: 'rec', label: 'RECOVERED / REMOVED', short: 'REM', color: PAL.slate, get: s => s.rec * 100, fmt: v => v.toFixed(2) + '%' },
    { key: 'cure', label: 'CURE %', short: 'CURE', color: PAL.emerald, width: 1.4, axis: 'right', get: s => s.cure, fmt: v => v.toFixed(1) + '%' },
    { key: 'r0', label: 'R0 (EFFECTIVE)', short: 'R0', color: PAL.gold, dash: [3, 3], axis: 'right', get: s => (s.r0 || 1) * 12.5, fmt: (v, s) => 'R0 ' + (s.r0 || 1).toFixed(2) }
  ];
  return {
    kind: 'dual', xs: hist.map(s => s.h), samples: hist, series,
    right: {
      color: 'rgba(77,201,160,0.9)', fmt: f => String(Math.round(f * 100)),
      subLabels: [{ v: 25, t: 'R2' }, { v: 50, t: 'R4' }, { v: 75, t: 'R6' }, { v: 100, t: 'R8' }], subColor: PAL.gold
    },
    rightMax: 100, minV: 0, minTop: 1,
    leftFmt: v => (v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toFixed(2)) + '%',
    leftCap: '% POP', rightCap: 'CURE % / R0', rightCapColor: 'rgba(77,201,160,0.9)', leftCapColor: PAL.muted,
    legend: LEG_DUAL,
    readout: idx => {
      const s = hist[idx];
      if (!s) return [];
      const parts = [{ t: timeTag(s), c: PAL.amber }];
      for (const se of series) {
        if (charts.dual.hidden.has(se.key)) continue;
        parts.push({ t: se.short + ' ' + se.fmt(se.get(s), s), c: se.key === 'r0' ? PAL.crimson : se.color });
      }
      return parts;
    }
  };
}

function buildStackCfg(S) {
  const hist = historyOf(S);
  return {
    kind: 'stack', xs: hist.map(s => s.h), samples: hist, series: LEG_STACK,
    get: (b, s) => s[b.key] || 0,
    legend: LEG_STACK,
    readout: idx => {
      const s = hist[idx];
      if (!s) return [];
      const parts = [{ t: timeTag(s), c: PAL.amber }];
      for (const b of LEG_STACK) {
        if (charts.stack.hidden.has(b.key)) continue;
        parts.push({ t: b.key.toUpperCase() + ' ' + ((s[b.key] || 0) * 100).toFixed(2) + '%', c: b.edge });
      }
      return parts;
    }
  };
}

function buildBarsCfg(S) {
  const rs = Game.regionStats();
  const rows = rs.map(r => ({
    key: r.key, short: SHORT_REGION[r.key] || r.key,
    inf: r.infPct, lock: r.lockShare, mor: r.morale, fob: r.fobShare, raw: r
  }));
  return {
    kind: 'bars', rows,
    metrics: [
      { key: 'inf', key2: 'inf', color: PAL.crimson },
      { key: 'lock', color: PAL.amber },
      { key: 'mor', color: PAL.emerald },
      { key: 'fob', color: PAL.steel }
    ],
    legend: LEG_BARS,
    readout: r => {
      const row = rows[r];
      if (!row) return [];
      return [
        { t: row.key + ' //', c: PAL.amber },
        { t: 'INF ' + row.inf.toFixed(2) + '%', c: PAL.crimson },
        { t: 'LOCK ' + row.lock.toFixed(0) + '%', c: PAL.amber },
        { t: 'MOR ' + row.mor.toFixed(0) + '%', c: PAL.emerald },
        { t: 'FOB ' + row.fob.toFixed(0) + '%', c: PAL.steel }
      ];
    }
  };
}

function buildEconCfg(S) {
  const hist = historyOf(S);
  const series = [
    { key: 'gross', label: 'DAILY GDP INFLOW', short: 'GDP', color: PAL.emerald, width: 1.4, get: s => s.gross || 0, fmt: v => '$' + fmtAxis(v) + 'M' },
    { key: 'lock', label: 'LOCKDOWN REVENUE LOSS', short: 'LOCK', color: PAL.crimson, get: s => s.lock || 0, fmt: v => '-$' + fmtAxis(v) + 'M' },
    { key: 'upkeep', label: 'MILITARY UPKEEP', short: 'UPK', color: PAL.slate, get: s => s.upkeep || 0, fmt: v => '$' + fmtAxis(v) + 'M' },
    { key: 'net', label: 'NET TREASURY DELTA', short: 'NET', color: PAL.amber, width: 1.6, get: s => s.net || 0, fmt: v => (v >= 0 ? '+$' : '-$') + fmtAxis(Math.abs(v)) + 'M' }
  ];
  return {
    kind: 'econ', xs: hist.map(s => s.h), samples: hist, series, minV: -1,
    leftFmt: v => (v > 0 ? '+$' : v < 0 ? '-$' : '$') + fmtAxis(Math.abs(v)),
    leftCap: '$M / DAY', leftCapColor: PAL.muted, rightCap: 'BURN RATE', rightCapColor: PAL.crimson,
    legend: LEG_ECON,
    readout: idx => {
      const s = hist[idx];
      if (!s) return [];
      const parts = [{ t: timeTag(s), c: PAL.amber }];
      for (const se of series) {
        if (charts.econ.hidden.has(se.key)) continue;
        parts.push({ t: se.short + ' ' + se.fmt(se.get(s), s), c: se.color });
      }
      parts.push({ t: 'TREASURY $' + (s.funds || 0).toFixed(1) + 'M', c: PAL.steel });
      return parts;
    }
  };
}

function buildRadarCfg(S) {
  // Cumulative match vector mix (air / sea / land / fomite-local / refugee).
  const vec = Game.vectorShares();
  const axes = VEC_LABELS.map((label, i) => ({ label, value: vec[i] || 0 }));
  return {
    kind: 'radar', axes,
    readout: idx => {
      const a = axes[idx];
      if (!a) return [];
      return [{ t: `VECTOR ${a.label} // ${(a.value * 100).toFixed(a.value > 0 && a.value < 0.01 ? 2 : 1)}% OF SPREAD EVENTS`, c: PAL.crimson }];
    }
  };
}

function buildTimelineCfg(S) {
  const hist = historyOf(S);
  const spikes = (S.swanLog || []).map(w => ({ h: w.h, name: w.name }));
  return {
    kind: 'timeline', xs: hist.map(s => s.h), samples: hist, spikes,
    getTier: s => Math.max(0, Math.min(8, s.mut || 0)),
    readout: idx => {
      const s = hist[idx];
      if (!s) return [];
      const parts = [{ t: timeTag(s), c: PAL.amber }, { t: 'MUTATION TIER ' + (s.mut || 0) + '/8', c: PAL.gold }];
      const near = spikes.find(sp => Math.abs(sp.h - s.h) < 0.75);
      if (near) parts.push({ t: 'SWAN ' + near.name, c: PAL.crimson });
      else if (s.swan) {
        const sw = (S.swanLog || []).find(w => w.key === s.swan);
        if (sw) parts.push({ t: 'SWAN ' + sw.name, c: PAL.crimson });
      }
      return parts;
    }
  };
}

function refreshChart(key) {
  const S = Game.state;
  if (!S) return;
  const ch = charts[key];
  if (!ch) return;
  if (key === 'dual') ch.setData(buildDualCfg(S));
  else if (key === 'stack') ch.setData(buildStackCfg(S));
  else if (key === 'bars') ch.setData(buildBarsCfg(S));
  else if (key === 'econ') ch.setData(buildEconCfg(S));
  else if (key === 'radar') ch.setData(buildRadarCfg(S));
  else if (key === 'timeline') ch.setData(buildTimelineCfg(S));
}

/* ── DOM builders ──────────────────────────────────────────────── */

function cardHTML(chartKey, title, sub, height, legend) {
  const ch = charts[chartKey];
  const legendHTML = legend && legend.length
    ? `<div class="wc-legend" data-legend-for="${chartKey}">${legend.map(l => `<button type="button" class="wc-leg ${ch.hidden.has(l.key) ? 'is-off' : ''}" data-legend-toggle="${l.key}" data-legend-chart="${chartKey}" aria-pressed="${!ch.hidden.has(l.key)}"><i style="background:${l.color}"></i>${esc(l.label)}</button>`).join('')}</div>`
    : '';
  return `<section class="wc-card">
    <div class="wc-head"><h5>${title}</h5><span class="wc-sub">${sub}</span></div>
    <div class="wc-well"><canvas class="wc-canvas" data-chart="${chartKey}" style="height:${height}px" aria-label="${esc(title.replace(/&amp;/g, '&'))}"></canvas></div>
    ${legendHTML}
  </section>`;
}

function shellHTML() {
  const kpi = (key, label) => `<div class="kpi" data-tone="slate"><span class="kpi-l">${label}</span><b class="kpi-v" data-kpi="${key}">--</b></div>`;
  return `<div class="deck-root">
    <div class="panel-head deck-head">
      <div class="deck-title">
        <span class="kicker">GLOBAL TELEMETRY // WAR ROOM DECK</span>
        <h3>GLOBAL TELEMETRY DECK</h3>
      </div>
      <div class="deck-head-right">
        <button class="deck-btn" type="button" data-snapshot>LOG SNAPSHOT</button>
        <span class="deck-stamp num" data-h-stamp>D01 // 06:00Z</span>
      </div>
    </div>
    <div class="deck-kpis">
      ${kpi('velocity', 'VELOCITY')}${kpi('doubling', 'DOUBLING')}${kpi('peakr0', 'PEAK R0')}${kpi('contain', 'CONTAINMENT')}${kpi('bounties', 'BOUNTIES')}
    </div>
    <nav class="deck-subtabs" role="tablist" aria-label="Telemetry sections">
      ${TABS.map(t => `<button type="button" class="deck-tab" role="tab" data-stats-tab="${t.key}" aria-selected="false">${t.label}</button>`).join('')}
    </nav>
    <div class="panel-scroll deck-scroll" data-deck-scroll>
      <div class="deck-pane" data-deck-pane></div>
    </div>
  </div>`;
}

const PANES = {
  overview: () => `<div class="deck-tabpane" data-pane="overview">
    ${cardHTML('dual', 'OUTBREAK &amp; CURE TRAJECTORY', 'DUAL AXIS // % POP · CURE % · R0', 168, LEG_DUAL)}
    <div class="deck-tiles">
      <div class="deck-tile"><span class="t-l">CIVIL ORDER</span><b class="t-v" data-ov-morale>--</b><span class="t-s" data-ov-unrest>--</span></div>
      <div class="deck-tile deck-tile--gauges"><span class="t-l">SUPPLY CHAIN</span>
        <div class="mini-g"><span>MED</span><div class="deck-gauge"><i data-g="med"></i></div></div>
        <div class="mini-g"><span>FOOD</span><div class="deck-gauge"><i data-g="food"></i></div></div>
        <div class="mini-g"><span>ENER</span><div class="deck-gauge"><i data-g="energy"></i></div></div>
        <span class="t-s" data-ov-ports>--</span>
      </div>
      <div class="deck-tile"><span class="t-l">OUTBREAK FLAGS</span><span class="t-s t-s--body" data-ov-flags>--</span></div>
    </div>
    <section class="wc-card">
      <div class="wc-head"><h5>SNAPSHOT DOSSIER</h5><span class="wc-sub" data-snap-count>0 LOGGED</span></div>
      <div class="snap-list" data-snap-list></div>
    </section>
  </div>`,
  epi: () => `<div class="deck-tabpane" data-pane="epi">
    ${cardHTML('stack', 'GLOBAL MORTALITY &amp; COLLAPSE', 'STACKED AREA // % OF GLOBAL POPULATION', 182, LEG_STACK)}
    <div class="deck-tiles deck-tiles--3">
      <div class="deck-tile"><span class="t-l">ACTIVE CASES</span><b class="t-v" data-ep-cases>--</b><span class="t-s" data-ep-cases-sub>--</span></div>
      <div class="deck-tile"><span class="t-l">R0 / PEAK</span><b class="t-v" data-ep-r0>--</b><span class="t-s" data-ep-r0-sub>--</span></div>
      <div class="deck-tile"><span class="t-l">GHOST CLUSTERS</span><b class="t-v" data-ep-ghosts>--</b><span class="t-s" data-ep-ghosts-sub>--</span></div>
    </div>
    <section class="wc-card">
      <div class="wc-head"><h5>SUPERSPREADER HUBS</h5><span class="wc-sub">OUTBOUND JUMP ODDS MULTIPLIER</span></div>
      <div class="deck-list" data-ep-hubs></div>
    </section>
  </div>`,
  hotspots: () => `<div class="deck-tabpane" data-pane="hotspots">
    ${cardHTML('bars', 'REGIONAL INFECTION &amp; THREAT MATRIX', 'INF · LOCKDOWN · MORALE · FOB', 212, LEG_BARS)}
    <section class="wc-card">
      <div class="wc-head"><h5>CITY HOTSPOTS</h5><span class="wc-sub">TAP A ROW TO LOCATE ON TACTICAL MAP</span></div>
      <div class="hs-list" data-hotspot-list></div>
    </section>
  </div>`,
  econ: () => `<div class="deck-tabpane" data-pane="econ">
    ${cardHTML('econ', 'ECONOMY VS BURN RATE', 'DAILY $M // COLLAPSE THRESHOLD $0/M', 178, LEG_ECON)}
    <section class="wc-card">
      <div class="wc-head"><h5>SUPPLY CHAIN CASCADE</h5><span class="wc-sub" data-ec-ports>--</span></div>
      <div class="deck-gauges">
        <div class="g-row"><span>MEDICAL SUPPLY</span><div class="deck-gauge"><i data-g="med"></i></div><b class="num" data-gv="med">--</b></div>
        <div class="g-row"><span>FOOD / RATION</span><div class="deck-gauge"><i data-g="food"></i></div><b class="num" data-gv="food">--</b></div>
        <div class="g-row"><span>ENERGY GRID</span><div class="deck-gauge"><i data-g="energy"></i></div><b class="num" data-gv="energy">--</b></div>
      </div>
    </section>
    <div class="deck-tiles deck-tiles--3">
      <div class="deck-tile"><span class="t-l">BIOCORP BREAKTHROUGHS</span><b class="t-v" data-ec-brk>0</b><span class="t-s">PRIVATE LAB CURE BUMPS</span></div>
      <div class="deck-tile"><span class="t-l">SMUGGLING ROUTES</span><b class="t-v" data-ec-smg>0</b><span class="t-s">COVERT VECTOR JUMPS</span></div>
      <div class="deck-tile"><span class="t-l">DISINFO CAMPAIGNS</span><b class="t-v" data-ec-dis>0</b><span class="t-s" data-ec-dis-sub>NO ACTIVE INFLATION</span></div>
    </div>
    <section class="wc-card">
      <div class="wc-head"><h5>AFTER-ACTION OPS LEDGER</h5><span class="wc-sub">CASUALTY &amp; SORTIE RECORD</span></div>
      <div class="ops-list" data-ec-ops></div>
    </section>
  </div>`,
  mut: () => `<div class="deck-tabpane" data-pane="mut">
    ${cardHTML('radar', 'VECTOR SHARE RADAR', 'AIR · SEA · LAND · FOMITE · REFUGEE // EVENTS', 188, null)}
    ${cardHTML('timeline', 'MUTATION SEVERITY TIMELINE', 'TIER TRACK + BLACK-SWAN SPIKES', 96, null)}
    <section class="wc-card">
      <div class="wc-head"><h5>BLACK-SWAN MUTATIONS</h5><span class="wc-sub">RARE HIGH-IMPACT EVENTS</span></div>
      <div class="deck-list" data-mut-swans></div>
    </section>
    <section class="wc-card">
      <div class="wc-head"><h5>EVOLUTIONARY BRANCHES</h5><span class="wc-sub" data-mut-lvl>--</span></div>
      <div class="muts" data-mut-branches></div>
    </section>
  </div>`
};

/* ── list renderers (rebuilt only when their signature changes) ── */

function snapListHTML(S) {
  const snaps = S.snapshots || [];
  if (!snaps.length) return `<div class="deck-empty">NO SNAPSHOTS LOGGED // PRESS LOG SNAPSHOT TO FREEZE A TELEMETRY FRAME</div>`;
  return snaps.map(f => `<div class="snap-row">
    <div class="snap-info"><b>#${pad2(f.id)} // D${pad2(f.day)} ${fmtH(f.h)}Z${f.difficultyTag ? ` // ${esc(f.difficultyTag)}` : ''}</b>
      <span>INF ${(f.infected * 100).toFixed(2)}% · CURE ${f.cure.toFixed(1)}% · R0 ${f.r0} · MOR ${Math.round(f.morale)}% · UNREST ${Math.round(f.unrest)}%</span></div>
    <div class="snap-btns"><button type="button" class="deck-mini" data-snap-copy="text" data-snap-id="${f.id}">COPY TEXT</button><button type="button" class="deck-mini" data-snap-copy="json" data-snap-id="${f.id}">JSON</button></div>
  </div>`).join('');
}

function hubsHTML(S) {
  const hubs = S.hubs || [];
  if (!hubs.length) return `<div class="deck-empty">NO ACTIVE SUPERSPREADER HUBS // TRANSIT VECTOR ODDS NOMINAL</div>`;
  return hubs.map(h => {
    const c = S.byId.get(h.cityId);
    if (!c) return '';
    const left = Math.max(0, h.untilH - S.simHours);
    return `<div class="deck-row deck-row--hub"><span class="dr-main">${esc(c.name.toUpperCase())}<small>${esc(c.country)} // ×${h.mult} OUTBOUND JUMP ODDS</small></span><span class="dr-val">${Math.ceil(left)}H</span></div>`;
  }).join('');
}

function hotspotListHTML(S) {
  const hubs = new Set((S.hubs || []).map(h => h.cityId));
  const list = S.cities.map(c => {
    const vis = S.role !== 'c2' || c.reported;
    const share = vis ? c.infected / c.pop : 0;
    const hub = hubs.has(c.id);
    const score = share * 100 + (hub ? 4 : 0) + (c.ghostH > 0 ? 2 : 0) + (c.collapsed ? 1 : 0);
    return { c, vis, share, hub, score };
  }).sort((a, b) => b.score - a.score || b.c.pop - a.c.pop);
  return list.map(({ c, vis, share, hub }) => {
    const tags = [];
    if (hub) tags.push('<i class="ht ht--red">HUB</i>');
    if (c.ghostH > 0) tags.push('<i class="ht ht--gold">GHOST</i>');
    if (c.fob) tags.push('<i class="ht ht--steel">FOB</i>');
    if (c.borderLocked || c.martialLaw) tags.push('<i class="ht ht--amber">LOCK</i>');
    if (c.collapsed) tags.push('<i class="ht ht--slate">DOWN</i>');
    else if (c.revolt) tags.push('<i class="ht ht--red">REVOLT</i>');
    const tone = !vis ? 'slate' : share >= 0.1 ? 'red' : share >= 0.01 ? 'amber' : share > 1e-6 ? 'green' : 'slate';
    const val = vis ? (share * 100 >= 10 ? (share * 100).toFixed(0) : (share * 100).toFixed(2)) + '%' : 'FOG';
    return `<button type="button" class="hs-row" data-hotspot-city="${c.id}">
      <span class="hs-name">${esc(c.name.toUpperCase())}<small>${esc(c.country)}${c.reported ? '' : ' // UNCONFIRMED'}</small></span>
      <span class="hs-val" data-tone="${tone}">${val}</span>
      <span class="hs-tags">${tags.join('')}</span>
      <span class="hs-go" aria-hidden="true">›</span>
    </button>`;
  }).join('');
}

function opsListHTML(S) {
  const ops = S.opsLog || [];
  if (!ops.length) return `<div class="deck-empty">NO FIELD OPERATIONS LOGGED // SORTIES, SWEEPS AND STRIKES APPEND HERE</div>`;
  return ops.slice(0, 18).map(o => `<div class="ops-row ops--${esc(o.kind)}"><span class="ops-time">D${pad2(o.d)} ${fmtH(o.h)}</span><span class="ops-kind">${esc(String(o.kind).toUpperCase())}</span><span class="ops-txt">${esc(o.text)}</span></div>`).join('');
}

function swansHTML(S) {
  const active = S.swans || [];
  const log = S.swanLog || [];
  const parts = [];
  for (const w of active) {
    parts.push(`<div class="deck-row deck-row--swan"><span class="dr-main">ACTIVE // ${esc(w.name)}<small>BLACK-SWAN MUTATION IN EFFECT</small></span><span class="dr-val">${Math.ceil(Math.max(0, w.untilH - S.simHours))}H</span></div>`);
  }
  for (const l of log) {
    parts.push(`<div class="deck-row deck-row--swanlog"><span class="dr-main">${esc(l.name)}<small>D${pad2(l.d)} ${fmtH(l.h)}Z // ${esc(l.delta)}</small></span><span class="dr-val dr-val--crim">Δ</span></div>`);
  }
  if (!parts.length) return `<div class="deck-empty">NO BLACK-SWAN EVENTS LOGGED // STRAIN WITHIN BASELINE PARAMETERS</div>`;
  return parts.join('');
}

function branchesHTML(S) {
  if (!Game.mutationVisible()) return `<div class="deck-empty">STRAIN UNCONFIRMED // MUTATION DATA LOCKED BY FOG OF WAR</div>`;
  return MUTATIONS.map(m => {
    const lvl = (S.mutations || {})[m.key] || 0;
    let pips = '';
    for (let i = 0; i < m.max; i++) pips += `<i class="deck-pip ${i < lvl ? 'is-on' : ''}"></i>`;
    return `<div class="mut-row ${lvl > 0 ? 'is-on' : ''}"><span class="mut-name">${esc(m.name)}<small>${esc(m.desc || '')}</small></span><span class="mut-pips" aria-hidden="true">${pips}</span><span class="mut-lvl num">T${lvl}/${m.max}</span></div>`;
  }).join('');
}

function citySig(S) {
  const hubs = new Set((S.hubs || []).map(h => h.cityId));
  let s = S.role;
  for (const c of S.cities) {
    s += '|' + c.id + (c.reported ? 'R' : '') + Math.round((c.infected / c.pop) * 200) + (c.collapsed ? 'C' : '') + (c.revolt ? 'V' : '') + (c.borderLocked ? 'B' : '') + (c.fob ? 'F' : '') + (c.ghostH > 0 ? 'G' : '') + (hubs.has(c.id) ? 'H' : '');
  }
  return s;
}

function renderLists(force) {
  const S = Game.state;
  if (!S || !root) return;
  const snapSig = (S.snapshots || []).map(f => f.id).join(',');
  if (force || snapSig !== sigs.snap) {
    sigs.snap = snapSig;
    const el = root.querySelector('[data-snap-list]');
    if (el) el.innerHTML = snapListHTML(S);
  }
  const hubSig = (S.hubs || []).map(h => h.cityId + ':' + Math.round(h.untilH)).join(',');
  if (force || hubSig !== sigs.hub) {
    sigs.hub = hubSig;
    const el = root.querySelector('[data-ep-hubs]');
    if (el) el.innerHTML = hubsHTML(S);
  }
  const hotSig = citySig(S);
  if (force || hotSig !== sigs.hot) {
    sigs.hot = hotSig;
    const el = root.querySelector('[data-hotspot-list]');
    if (el) el.innerHTML = hotspotListHTML(S);
  }
  const ops = S.opsLog || [];
  const opsSig = ops.length + '|' + (ops[0] ? ops[0].h + ops[0].text : '');
  if (force || opsSig !== sigs.ops) {
    sigs.ops = opsSig;
    const el = root.querySelector('[data-ec-ops]');
    if (el) el.innerHTML = opsListHTML(S);
  }
  const swanSig = (S.swans || []).map(w => w.key + Math.round(w.untilH)).join(',') + '|' + (S.swanLog || []).map(l => l.h + l.key).join(',');
  if (force || swanSig !== sigs.swan) {
    sigs.swan = swanSig;
    const el = root.querySelector('[data-mut-swans]');
    if (el) el.innerHTML = swansHTML(S);
  }
  const mutSig = Game.mutationVisible() ? Object.values(S.mutations || {}).join(',') : 'locked';
  if (force || mutSig !== sigs.mut) {
    sigs.mut = mutSig;
    const el = root.querySelector('[data-mut-branches]');
    if (el) el.innerHTML = branchesHTML(S);
  }
}

/* ── live value sync ───────────────────────────────────────────── */

function kpiSet(name, val, tone) {
  if (!root) return;
  const el = root.querySelector(`[data-kpi="${name}"]`);
  if (!el) return;
  setText(el, val);
  const cell = el.closest('.kpi');
  if (cell && cell.dataset.tone !== tone) cell.dataset.tone = tone;
}

function syncKpi() {
  const k = Game.telemetryKpis();
  const vel = k.velocity > 0 ? (k.velocity >= 100 ? k.velocity.toFixed(0) : k.velocity.toFixed(1)) : '0.0';
  kpiSet('velocity', vel + '/h', k.velocity > 0.05 ? 'red' : 'slate');
  const dbl = k.doublingD == null ? '--' : k.doublingD > 99 ? '>99d' : k.doublingD.toFixed(1) + 'd';
  kpiSet('doubling', dbl, k.doublingD == null ? 'slate' : k.doublingD < 2 ? 'red' : k.doublingD < 7 ? 'amber' : 'green');
  kpiSet('peakr0', k.peakR0.toFixed(2), k.peakR0 >= 1.5 ? 'red' : k.peakR0 > 1.02 ? 'amber' : 'green');
  kpiSet('contain', Math.round(k.containment) + '%', k.containment >= 60 ? 'green' : k.containment >= 30 ? 'amber' : 'red');
  kpiSet('bounties', pad2(k.bounties), k.bounties > 0 ? 'amber' : 'slate');
}

function applyGauges(S) {
  if (!root) return;
  const sup = S.supply || { med: 100, food: 100, energy: 100 };
  for (const key of ['med', 'food', 'energy']) {
    const v = Math.max(0, Math.min(100, sup[key] == null ? 100 : sup[key]));
    const tone = v >= 65 ? 'green' : v >= 45 ? 'amber' : 'red';
    for (const el of root.querySelectorAll(`[data-g="${key}"]`)) {
      el.style.width = v + '%';
      if (el.dataset.tone !== tone) el.dataset.tone = tone;
    }
    setText(root.querySelector(`[data-gv="${key}"]`), v + '%');
  }
}

function syncLive() {
  const S = Game.state;
  if (!S || !root) return;
  setText(root.querySelector('[data-h-stamp]'), `D${pad2(S.day)} // ${fmtH(S.simHours)}Z // ${Nation.difficultyOf(S).tag}`);
  syncKpi();
  applyGauges(S);
  if (active === 'overview') {
    const mood = Game.globalMorale();
    const cui = Game.civilUnrestIndex();
    const fake = Math.max(0, Math.round(cui - Game.civilUnrestBase()));
    setText(root.querySelector('[data-ov-morale]'), `MORALE ${Math.round(mood)}%`);
    setText(root.querySelector('[data-ov-unrest]'), `UNREST ${Math.round(cui)}%${fake > 0 ? ` (+${fake} ARTIFICIAL)` : ''}`);
    const ports = S.supply ? S.supply.closedPorts : 0;
    setText(root.querySelector('[data-ov-ports]'), ports ? `${ports} TRANSIT HUBS CLOSED` : 'TRANSIT HUBS OPEN');
    setText(root.querySelector('[data-ov-flags]'), `${Nation.difficultyOf(S).tag} // SUPERSPREADERS ${S.stats.superspreaders || 0} // GHOSTS ${S.stats.ghostClusters || 0} RESOLVED // BLACK SWANS ${S.stats.blackSwans || 0} // LOGISTICS BASES ${S.stats.basesBuilt || 0} // SQUADS ${S.stats.troopsTrained || 0} // VEHICLES ${S.stats.vehiclesBuilt || 0} // CONVOYS ${S.stats.convoysArrived || 0}/${S.stats.convoysDispatched || 0}`);
    setText(root.querySelector('[data-snap-count]'), `${(S.snapshots || []).length} LOGGED`);
  } else if (active === 'epi') {
    const k = Game.telemetryKpis();
    setText(root.querySelector('[data-ep-cases]'), formatCount(Math.max(0, S.totalInfected) * 1e6));
    setText(root.querySelector('[data-ep-cases-sub]'), `CONFIRMED ${formatCount(Game.confirmedInfected() * 1e6)} // REMOVED ${formatCount(Math.max(0, S.casualties) * 1e6)}`);
    setText(root.querySelector('[data-ep-r0]'), `R0 ${(S.r0 || 1).toFixed(2)}`);
    setText(root.querySelector('[data-ep-r0-sub]'), `PEAK ${(S.peakR0 || 1).toFixed(2)} // CONTAINMENT ${Math.round(k.containment)}%`);
    const g = S.ghosts || { spawned: 0, resolved: 0 };
    setText(root.querySelector('[data-ep-ghosts]'), `${g.resolved || 0} / ${g.spawned || 0}`);
    setText(root.querySelector('[data-ep-ghosts-sub]'), `${Math.max(0, (g.spawned || 0) - (g.resolved || 0))} UNRESOLVED // RECON OR HELI SWEEP`);
  } else if (active === 'econ') {
    const rg = S.rogue || {};
    setText(root.querySelector('[data-ec-brk]'), String(rg.breakthroughs || 0));
    setText(root.querySelector('[data-ec-smg]'), String(rg.smuggleRoutes || 0));
    setText(root.querySelector('[data-ec-dis]'), String(rg.disinfo || 0));
    const activeDis = rg.disinfoUntil > S.simHours ? (rg.disinfoBoost || 0) : 0;
    setText(root.querySelector('[data-ec-dis-sub]'), activeDis > 0 ? `UNREST +${activeDis} ARTIFICIAL // ACTIVE` : 'NO ACTIVE INFLATION');
    const ports = S.supply ? S.supply.closedPorts : 0;
    setText(root.querySelector('[data-ec-ports]'), ports ? `${ports} HUB${ports === 1 ? '' : 'S'} CLOSED // ${(S.supply.closedNames || []).slice(0, 3).join(' / ')}` : 'ALL TRANSIT HUBS OPEN');
  } else if (active === 'mut') {
    const known = Game.mutationVisible();
    setText(root.querySelector('[data-mut-lvl]'), known ? `MUTATION LEVEL ${S.mutationLevel || 0}/8` : 'STRAIN UNCONFIRMED // LOCKED');
  }
}

/* ── tabs / pane mounting ──────────────────────────────────────── */

function renderSubtabs() {
  if (!root) return;
  for (const b of root.querySelectorAll('[data-stats-tab]')) {
    const on = b.dataset.statsTab === active;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-selected', String(on));
  }
}

function renderPane() {
  const S = Game.state;
  if (!S || !root) return;
  const p = root.querySelector('[data-deck-pane]');
  if (!p) return;
  pane = p;
  activeCharts = [];
  for (const c of Object.values(charts)) c.attach(null);
  p.innerHTML = (PANES[active] || PANES.overview)();
  for (const el of p.querySelectorAll('canvas[data-chart]')) {
    const key = el.dataset.chart;
    const ch = charts[key];
    if (!ch) continue;
    ch.attach(el);
    activeCharts.push(key);
  }
  for (const key of activeCharts) refreshChart(key);
  renderLists(true);
  syncLive();
}

export function setStatsTab(key) {
  if (!TABS.some(t => t.key === key)) return;
  active = key;
  if (!root) return;
  renderSubtabs();
  renderPane();
  const sc = root.querySelector('[data-deck-scroll]');
  if (sc) sc.scrollTop = 0;
}

function bindSwipe() {
  if (!root || root.__swipeBound) return;
  root.__swipeBound = true;
  root.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    if (e.target.closest('.wc-canvas') || e.target.closest('.deck-subtabs') || e.target.closest('.hs-list') || e.target.closest('.ops-list')) return;
    swipe = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  root.addEventListener('pointerup', e => {
    if (!swipe) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y, dt = performance.now() - swipe.t;
    swipe = null;
    if (dt > 650 || Math.abs(dx) < 54 || Math.abs(dx) < Math.abs(dy) * 1.7) return;
    const i = TABS.findIndex(t => t.key === active);
    const ni = dx < 0 ? i + 1 : i - 1;
    if (ni >= 0 && ni < TABS.length) setStatsTab(TABS[ni].key);
  });
  root.addEventListener('pointercancel', () => { swipe = null; });
}

export function mount(el, context) {
  ctx = context || ctx || {};
  host = el;
  if (root && host.contains(root)) return;
  host.innerHTML = shellHTML();
  root = host.querySelector('.deck-root');
  host.classList.add('sheet--deck');
  sigs.snap = sigs.hub = sigs.hot = sigs.ops = sigs.swan = sigs.mut = '';
  bindSwipe();
  renderSubtabs();
  renderPane();
}

export function update() {
  const S = Game.state;
  if (!S || !root || !host || !host.contains(root)) return;
  if (!pane || !pane.isConnected) renderPane();
  syncLive();
  for (const key of activeCharts) refreshChart(key);
  renderLists(false);
}

export function reset() {
  if (host && host.classList) host.classList.remove('sheet--deck');
  root = null;
  pane = null;
  host = null;
  active = 'overview';
  activeCharts = [];
  sigs.snap = sigs.hub = sigs.hot = sigs.ops = sigs.swan = sigs.mut = '';
  for (const c of Object.values(charts)) {
    c.hidden.clear();
    c.follow = true;
    c.idx = null;
    c.row = null;
    c.attach(null);
    c.cfg = null;
  }
}

/* ── interactions ──────────────────────────────────────────────── */

async function copyText(txt) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(txt);
      return true;
    }
  } catch (err) { /* fall through to execCommand */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = txt;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:-1000px;left:-1000px;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, ta.value.length);
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (err) {
    return false;
  }
}

function doLogSnapshot() {
  const S = Game.state;
  if (!S || !S.started) return;
  const f = Game.logSnapshot();
  if (!f) return;
  if (ctx && ctx.onSave) ctx.onSave();
  sigs.snap = '';
  renderLists(false);
  syncLive();
  if (ctx && ctx.onToast) ctx.onToast(`TELEMETRY SNAPSHOT #${pad2(f.id)} LOGGED // D${pad2(f.day)} ${fmtH(f.h)}Z`, 'c');
  const btn = root && root.querySelector('[data-snapshot]');
  if (btn) {
    btn.classList.add('is-firing');
    setTimeout(() => btn.classList.remove('is-firing'), 480);
  }
}

async function doCopySnapshot(btn) {
  const S = Game.state;
  if (!S) return;
  const f = (S.snapshots || []).find(x => String(x.id) === String(btn.dataset.snapId));
  if (!f) return;
  const mode = btn.dataset.snapCopy;
  const txt = mode === 'json' ? JSON.stringify(f, null, 2) : Game.snapshotText(f);
  const ok = await copyText(txt);
  if (ctx && ctx.onToast) ctx.onToast(ok ? `SNAPSHOT #${pad2(f.id)} COPIED // ${mode === 'json' ? 'JSON FRAME' : 'TEXT SUMMARY'}` : 'COPY BLOCKED // CLIPBOARD UNAVAILABLE', ok ? 'c' : 'warn');
  if (ok) {
    const old = btn.textContent;
    btn.textContent = 'COPIED';
    btn.classList.add('is-ok');
    setTimeout(() => {
      if (btn.isConnected) { btn.textContent = old; btn.classList.remove('is-ok'); }
    }, 1200);
  }
}

export function handleClick(e) {
  const S = Game.state;
  if (!S || !root) return false;
  const tabBtn = e.target.closest('[data-stats-tab]');
  if (tabBtn) {
    setStatsTab(tabBtn.dataset.statsTab);
    return true;
  }
  const leg = e.target.closest('[data-legend-toggle]');
  if (leg) {
    const ch = charts[leg.dataset.legendChart];
    if (ch) {
      const on = ch.toggle(leg.dataset.legendToggle);
      leg.classList.toggle('is-off', !on);
      leg.setAttribute('aria-pressed', String(on));
    }
    return true;
  }
  const snap = e.target.closest('[data-snapshot]');
  if (snap) { doLogSnapshot(); return true; }
  const copyBtn = e.target.closest('[data-snap-copy]');
  if (copyBtn) { doCopySnapshot(copyBtn); return true; }
  const cityBtn = e.target.closest('[data-hotspot-city]');
  if (cityBtn) {
    const city = S.byId.get(cityBtn.dataset.hotspotCity);
    if (city && ctx && ctx.onLocate) ctx.onLocate(city);
    return true;
  }
  return false;
}
