// GLOBAL C2 // GNN-7 NETWORK + MERIDIAN WIRE
// Pure, dependency-free copy layer: network identity, station weather (METAR-shaped),
// wire colour, SITREP lines, teasers, front-page headline and role promises.
// Deterministic: the same inputs always return the same copy. No DOM, no imports, no game state.

export const NETWORK = 'GNN-7';
export const NETWORK_LONG = 'GNN-7 // GLOBAL NEWS NETWORK';
export const ANCHOR_NAME = 'HALEY VOSS';
export const ANCHOR_SIGN_OFF = 'Stay ahead of it.';
export const WIRE_SERVICE = 'MERIDIAN WIRE';
export const LANES = Object.freeze({ WIRE: 'WIRE', GRID: 'GRID', MARKET: 'MARKET', WEATHER: 'WEATHER', DESK: 'DESK' });

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const num = (v, d = 0) => (typeof v === 'number' && isFinite(v) ? v : d);
const pad2 = n => (n < 10 ? '0' + n : '' + n);
const pad3 = n => (n < 10 ? '00' + n : n < 100 ? '0' + n : '' + n);

function hash32(str) {
  let h = 2166136261;
  const s = String(str);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pick(arr, idx) { return arr[((idx % arr.length) + arr.length) % arr.length]; }
function cityKey(city) {
  if (city == null) return 'global';
  if (typeof city === 'string') return city.trim().toLowerCase() || 'global';
  if (typeof city === 'object') {
    const raw = city.id != null ? city.id : city.name != null ? city.name : city.key != null ? city.key : 'global';
    return String(raw).trim().toLowerCase() || 'global';
  }
  return String(city).trim().toLowerCase() || 'global';
}
function cityName(city) {
  if (city && typeof city === 'object' && city.name) return String(city.name).toUpperCase();
  if (typeof city === 'string' && city.trim()) return city.trim().toUpperCase();
  return 'GNN-7 DESK';
}
function fmtCount(n) {
  const x = Math.abs(num(n, 0));
  if (x >= 1e9) return (x / 1e9).toFixed(x >= 1e10 ? 1 : 2) + 'B';
  if (x >= 1e6) return (x / 1e6).toFixed(x >= 1e7 ? 1 : 2) + 'M';
  if (x >= 1e3) return (x / 1e3).toFixed(x >= 1e4 ? 0 : 1) + 'K';
  return String(Math.round(x));
}
function money(v) {
  const x = num(v, 0), a = Math.abs(x);
  const s = a >= 1000 ? (a / 1000).toFixed(2) + 'B' : Math.round(a) + 'M';
  return (x < 0 ? '-$' : '$') + s;
}
function moneySigned(v) {
  const x = num(v, 0), a = Math.abs(x);
  const s = a >= 1000 ? (a / 1000).toFixed(2) + 'B' : Math.round(a) + 'M';
  return (x < 0 ? '-$' : '+$') + s;
}

/* ── station identity ─────────────────────────────────────────────── */

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O: avoids misreads on air
function leadLetter(name) {
  const s = String(name || 'K').toUpperCase().replace(/[^A-Z]/g, '');
  return s ? s[0] : 'K';
}
// Fictional 4-letter station code, stable for a city id. Not a real ICAO location indicator.
export function stationCodeFor(city) {
  const key = cityKey(city);
  const name = cityName(city);
  let x = hash32('gnn7:' + key);
  let out = leadLetter(name);
  for (let i = 0; i < 3; i++) {
    x = Math.imul(x ^ (x >>> 13), 0x5bd1e995) >>> 0;
    out += CODE_LETTERS[(x >>> (i * 7 + 5)) % CODE_LETTERS.length];
  }
  return out;
}

/* ── station weather (METAR-shaped, fictional values) ─────────────── */

const WX_TABLE = [
  { code: '', vis: '9999', w: 30 },
  { code: '-RA', vis: '8000', w: 12 },
  { code: 'RA', vis: '6000', w: 5 },
  { code: 'BR', vis: '5000', w: 8 },
  { code: 'FG', vis: '0400', w: 3 },
  { code: 'HZ', vis: '7000', w: 6 },
  { code: 'TSRA', vis: '4000', w: 3 }
];
const WX_WORD = { '': 'CLEAR', '-RA': 'LIGHT RAIN', 'RA': 'RAIN', 'BR': 'MIST', 'FG': 'FOG', 'HZ': 'HAZE', 'TSRA': 'THUNDERSTORMS' };

function weatherFor(city, simHours) {
  const h = Math.max(0, num(simHours, 0));
  const bucket = Math.floor(h / 3); // weather holds for 3 sim hours, then re-rolls
  const code = stationCodeFor(city);
  const r = rng(hash32('metar:' + code + '|' + bucket));
  const dayNum = (Math.floor(h / 24) % 28) + 1;
  const hour = Math.floor(h % 24);
  const minute = Math.floor(((h % 1) * 60) / 10) * 10;
  const time = pad2(dayNum) + pad2(hour) + pad2(minute) + 'Z';
  const dir = Math.floor(r() * 36) * 10;
  const spd = 2 + Math.floor(r() * 22);
  const gustKt = spd >= 15 ? spd + 5 + Math.floor(r() * 7) : 0;
  const wind = pad3(dir) + pad2(spd) + (gustKt ? 'G' + pad2(gustKt) : '') + 'KT';
  // Rough climate baseline from latitude and a 28-day swing. Flavour only, not real meteorology.
  const lat = clamp(num(city && city.lat, 20), -60, 65);
  const season = Math.sin(((dayNum / 28) * Math.PI * 2) + (lat < 0 ? Math.PI : 0));
  const baseTemp = 24 - Math.abs(lat) * 0.34 + season * (4 + Math.abs(lat) * 0.14) + (r() - 0.5) * 5;
  const temp = Math.round(baseTemp);
  const dew = temp - (2 + Math.floor(r() * 6));
  const roll = r() * 67;
  let acc = 0, wx = WX_TABLE[0];
  for (const w of WX_TABLE) { acc += w.w; if (roll < acc) { wx = w; break; } }
  if (wx.code === 'TSRA' && temp < 16) wx = WX_TABLE[1];
  const HEIGHTS = ['012', '018', '025', '035', '045', '060', '090'];
  const cover1 = pick(['SCT', 'BKN', 'BKN', 'OVC'], Math.floor(r() * 4));
  const base = pick(HEIGHTS, Math.floor(r() * HEIGHTS.length));
  const upper = pick(['045', '060', '090'], Math.floor(r() * 3));
  const clouds = `${cover1}${base} ${pick(['FEW', 'SCT'], Math.floor(r() * 2))}${upper}`;
  const qnh = 988 + Math.floor(r() * 42);
  const ff = n => (n < 0 ? 'M' + pad2(-n) : pad2(n));
  const metar = `METAR ${code} ${time} ${wind} ${wx.vis} ${wx.code ? wx.code + ' ' : ''}${clouds} ${ff(temp)}/${ff(dew)} Q${qnh}`;
  return { station: code, time, wind, dir, spd, gust: gustKt, vis: wx.vis, wx: wx.code, word: WX_WORD[wx.code] || 'CLEAR', clouds, temp, dew, qnh, metar };
}

function visKmText(vis) { return vis === '9999' ? '10+ KM' : (parseInt(vis, 10) / 1000).toFixed(1) + ' KM'; }

export function metarFor(city, simHours) {
  return weatherFor(city, simHours).metar;
}

// Short weather phrase for lower thirds and rundowns: "RAIN // 6.0 KM // WIND 240/12 KT // 9 C".
export function weatherBrief(city, simHours) {
  const w = weatherFor(city, simHours);
  return `${w.word} // VIS ${visKmText(w.vis)} // WIND ${pad3(w.dir)}/${pad2(w.spd)}${w.gust ? 'G' + pad2(w.gust) : ''} KT // ${w.temp} C`;
}

export function ambientWire(city, simHours) {
  const w = weatherFor(city, simHours);
  return `WEATHER // ${cityName(city)} ${w.station} // ${w.word} // VIS ${visKmText(w.vis)} // WIND ${pad3(w.dir)}/${pad2(w.spd)} KT // ${w.temp} C`;
}

export function ambientWireItem(city, simHours) {
  const w = weatherFor(city, simHours);
  return { lane: LANES.WEATHER, text: `${cityName(city)} ${w.station} // ${w.word} // VIS ${visKmText(w.vis)} // WIND ${pad3(w.dir)}/${pad2(w.spd)} KT // ${w.temp} C` };
}

/* ── wire desk rotation (weather, market, grid, evergreen copy) ───── */

const DESK_EVERGREENS = [
  'GNN-7 WEATHER DESK UPDATES AT THE TOP OF EACH HOUR',
  'MERIDIAN WIRE COPY REPRINTED WITH PERMISSION',
  'THE LEDGER: TREASURY WATCH EACH EVENING AT 18:00Z',
  'THE LINE: HOSPITAL ADMISSIONS IN FIVE CAPITALS, WEEKDAYS',
  'CORRECTIONS: GNN-7 PUBLISHES CLARIFICATIONS ON THE WIRE',
  'SHIPPING DESK: PORT MOVEMENTS LOGGED AT 06:00Z AND 18:00Z'
];

// Deterministic list of { lane, text } lines for a menu strip, side rail or ticker.
export function wireDeskItems(S, count = 8) {
  const st = S && typeof S === 'object' ? S : {};
  const day = Math.max(1, Math.round(num(st.day, 1)));
  const hours = num(st.simHours, 0);
  const out = [];
  const cities = Array.isArray(st.cities) ? st.cities.filter(c => c && c.name) : [];
  if (cities.length) {
    const start = hash32('wxd:' + day + '|' + Math.floor(hours)) % cities.length;
    for (let i = 0; i < Math.min(3, cities.length); i++) {
      const c = cities[(start + i * 19) % cities.length];
      out.push(ambientWireItem(c, hours));
    }
  } else {
    out.push({ lane: LANES.WEATHER, text: 'WEATHER DESK // NO STATION REPORTS ON FILE' });
  }
  const N = st.nation && typeof st.nation === 'object' ? st.nation : {};
  const funds = num(st.funds, NaN);
  if (isFinite(funds)) {
    const net = num(N.net, NaN);
    out.push({ lane: LANES.MARKET, text: `TREASURY ${money(funds)}${isFinite(net) ? ' // NET ' + moneySigned(net) + ' TODAY' : ''}` });
  }
  const cap = String(N.capital || 'CAPITAL').replace(/\.+$/, '').toUpperCase();
  out.push({ lane: LANES.MARKET, text: `${cap} EXCHANGE // INSURANCE PAPER SOFT ON OUTBREAK TALK` });
  const gp = st.grids && st.grids.power && typeof st.grids.power === 'object' ? st.grids.power : null;
  const gw = st.grids && st.grids.water && typeof st.grids.water === 'object' ? st.grids.water : null;
  const pwr = gp ? num(gp.stability, NaN) : NaN;
  const wtr = gw ? num(gw.pressure, NaN) : NaN;
  if (isFinite(pwr) || isFinite(wtr)) {
    out.push({ lane: LANES.GRID, text: `${isFinite(pwr) ? 'POWER ' + Math.round(pwr) + '%' : 'POWER --'} // ${isFinite(wtr) ? 'WATER ' + Math.round(wtr) + '%' : 'WATER --'} // GRID DESK${gp && gp.blackout ? ' // BLACKOUT' : ''}${gw && gw.crisis ? ' // WATER CRISIS' : ''}` });
  }
  const d0 = hash32('desk:' + day) % DESK_EVERGREENS.length;
  for (let i = 0; i < 3; i++) out.push({ lane: LANES.DESK, text: DESK_EVERGREENS[(d0 + i) % DESK_EVERGREENS.length] });
  const rot = hash32('rot:' + day) % out.length;
  const ordered = out.slice(rot).concat(out.slice(0, rot));
  const n = clamp(Math.round(num(count, 8)), 1, ordered.length);
  return ordered.slice(0, n);
}

export function wireDeskLines(S, count = 8) {
  return wireDeskItems(S, count).map(it => `${it.lane} // ${it.text}`);
}

/* ── SITREP + ons air copy ────────────────────────────────────────── */

// S.totalInfected / dailyNew are in millions of people (same units as engine state).
export function sitrepLine(S) {
  const st = S && typeof S === 'object' ? S : {};
  const day = Math.max(1, Math.round(num(st.day, 1)));
  const hours = Math.max(0, num(st.simHours, 0));
  const hour = Math.floor(hours % 24), minute = Math.floor((hours % 1) * 60);
  const cases = fmtCount(Math.max(0, num(st.totalInfected, 0)) * 1e6);
  const dailyNew = num(st.dailyNew, NaN);
  const trend = isFinite(dailyNew) ? ` (+${fmtCount(Math.max(0, dailyNew) * 1e6)}/24H)` : '';
  let cities = 0;
  const seen = new Set();
  if (Array.isArray(st.cities)) {
    for (const c of st.cities) {
      if (num(c && c.infected, 0) > 1e-6) { cities++; if (c.country) seen.add(c.country); }
    }
  }
  const tier = st.newsEngine && typeof st.newsEngine.tier === 'number' ? clamp(Math.round(st.newsEngine.tier), 0, 3) : 0;
  const codes = ['T0:CALM', 'T1:WATCH', 'T2:EAS', 'T3:CRIT'];
  return `SITREP ${pad3(day)} // ${pad2(hour)}:${pad2(minute)}Z // CASES ${cases}${trend} // CITIES ${cities} // COUNTRIES ${seen.size} // ${codes[tier]}`;
}

const TEASERS = {
  0: [
    'NEXT ON GNN-7 // THE LEDGER: TREASURY RUNS THE NUMBERS',
    'NEXT ON GNN-7 // WEATHER DESK AND THE MORNING GRID REPORT',
    'NEXT ON GNN-7 // THE LINE: HOSPITAL ADMISSIONS IN FIVE CAPITALS'
  ],
  1: [
    'NEXT ON GNN-7 // THE LINE: CLUSTERS UNDER SAMPLING',
    'NEXT ON GNN-7 // THE LEDGER: WHO PAYS FOR THE EMERGENCY RESERVE',
    'NEXT ON GNN-7 // WATCH DESK: WHAT THE CLINICS ARE NOT SAYING'
  ],
  2: [
    'NEXT ON GNN-7 // EMERGENCY RELAY: QUARANTINE LINES AT DAWN',
    'NEXT ON GNN-7 // THE LINE: CURFEW MAP, CITY BY CITY',
    'NEXT ON GNN-7 // THE LEDGER: RATION QUEUES AND THE RESERVE'
  ],
  3: [
    'NEXT ON GNN-7 // EMERGENCY RELAY: EVACUATION CORRIDORS',
    'NEXT ON GNN-7 // THE LINE: CITIES DARK, THE TOLL SO FAR',
    'NEXT ON GNN-7 // THE LEDGER: WHAT IS LEFT OF THE GRID'
  ]
};

export function nextOnTeaser(b, tier) {
  const t = clamp(Math.round(num(tier != null ? tier : b && b.tier, 0)), 0, 3);
  const pool = TEASERS[t] || TEASERS[0];
  const day = Math.max(1, Math.round(num(b && b.day, 1)));
  const lead = String((b && (b.lead || b.headline)) || '');
  return pool[(day + hash32(lead + '|' + t)) % pool.length];
}

/* ── names, end card, menu copy ───────────────────────────────────── */

const CORRESPONDENTS = ['JONAS REED', 'PRIYA NAIR', 'TOMAS KELLER', 'ADA OKONKWO', 'LENA HART', 'MARCUS VALE', 'SOFIA BRANDT', 'ELIAS TAN', 'NADIA KOVAC', 'OWEN MERCER'];

export function correspondentFor(day, place) {
  const d = Math.max(1, Math.round(num(day, 1)));
  const pl = String(place || 'STUDIO').replace(/\s+/g, ' ').trim().toUpperCase() || 'STUDIO';
  return { name: CORRESPONDENTS[(d + hash32('corr:' + pl)) % CORRESPONDENTS.length], place: pl };
}

// Cold, AP-style front page for the after-action screen. Reads S fields defensively.
export function frontPageHeadline(S, winner, score) {
  const st = S && typeof S === 'object' ? S : {};
  const sc = score && typeof score === 'object' ? score : {};
  const day = Math.max(1, Math.round(num(st.day, 1)));
  const collapsed = Array.isArray(st.cities)
    ? st.cities.filter(c => c && c.collapsed).length
    : Math.max(0, Math.round(num(sc.collapsed, 0)));
  const cure = num(st.cure, 0);
  const peak = num(sc.peakPct, 0);
  const grade = String(sc.grade || '');
  const reason = String(st.winReason || '');
  let headline, subhead;
  if (winner === 'c2') {
    headline = cure >= 100 ? 'CURE REACHES EVERY CAPITAL' : 'OUTBREAK ENDS';
    subhead = cure >= 100
      ? `mRNA drive finishes on day ${day}. ${collapsed} cities collapsed before the line held.`
      : `Transmission chains close on day ${day}. ${collapsed} cities collapsed; peak infection ${peak.toFixed(1)}%.`;
  } else if (reason === 'homeland') {
    headline = 'CAPITAL FALLS';
    subhead = `The seat of government is lost on day ${day}. ${collapsed} cities are dark.`;
  } else if (reason === 'collapse') {
    headline = 'GOVERNMENTS COLLAPSE';
    subhead = `Sixty per cent of national governments have fallen by day ${day}. ${collapsed} cities collapsed.`;
  } else {
    headline = 'CITIES DARK // OUTBREAK UNCONTAINED';
    subhead = `Infection passes four in five city residents by day ${day}. ${collapsed} cities collapsed.`;
  }
  return {
    kicker: `GNN-7 // FRONT PAGE // DAY ${pad2(day)}${grade ? ' // RATING ' + grade : ''}`,
    headline,
    subhead,
    signOff: ANCHOR_SIGN_OFF,
    score: num(sc.total, 0)
  };
}

export function rolePromise(role) {
  return role === 'pathogen'
    ? 'One strain. Seed quietly and evolve ahead of the cure.'
    : 'One desk. Find the cluster before it crosses a border.';
}
