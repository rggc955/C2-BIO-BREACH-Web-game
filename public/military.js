// GLOBAL C2 // military logistics layer: states, bases, branch training, vehicle manufacturing,
// convoys and garrisons. Pure logic, called from nation.js (install / normalize / onTick / actions).
// All ticks run inside the fixed simulation interval (Game._simulateStep -> Nation.onTick -> Mil.tick).

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;

/* ── catalogs ─────────────────────────────────────────────────────── */

export const FACILITY_ORDER = ['police', 'armory', 'airbase'];

export const FACILITIES = {
  police: {
    key: 'police', code: 'PD', name: 'POLICE PRECINCT / PD STATION', short: 'PD STATION',
    cost: 45, hours: 8, upkeep: 1.2, troopSlots: 8, vehicleBays: 4,
    desc: 'Holds Beat Police, Riot Police and SWAT squads plus police vehicles. Cheap, fast to build, first to fall in a riot.'
  },
  armory: {
    key: 'armory', code: 'NG', name: 'NATIONAL GUARD ARMORY / MILITARY BASE', short: 'NG ARMORY',
    cost: 95, hours: 16, upkeep: 3.0, troopSlots: 12, vehicleBays: 6,
    desc: 'Holds National Guard, CBRN engineers, mechanized infantry and armor, plus troop trucks, IFVs and tanks.'
  },
  airbase: {
    key: 'airbase', code: 'AB', name: 'AIR BASE / HELIPAD COMPLEX', short: 'AIR BASE',
    cost: 180, hours: 28, upkeep: 6.0, troopSlots: 6, vehicleBays: 4,
    desc: 'Holds air crews, transport helicopters, C-130 airlift, tactical jets and heavy bombers. Required for long-range airlift.'
  }
};

// Branch catalog. `key` matches S.forces.units so existing national effects keep working.
export const TROOPS = [
  { key: 'police', code: 'BP', name: 'BEAT POLICE', short: 'BEAT POLICE', facility: 'police', men: 8, cost: 25, hours: 6, max: 8,
    role: 'LOCAL POLICE / PD', desc: 'Patrols, stops looting and small protests, keeps morale high.',
    benefit: 'UNREST -2/SQUAD // LOW UPKEEP // FAST STREET RESPONSE', weakness: 'OVERWHELMED BY RIOTS OR INFECTED CLUSTERS' },
  { key: 'riot', code: 'RP', name: 'RIOT POLICE', short: 'RIOT POLICE', facility: 'police', men: 10, cost: 40, hours: 8, max: 6,
    role: 'RIOT POLICE / CROWD CONTROL', desc: 'Shields, tear gas and water cannon. Built for rioting cities, minimal morale backlash.',
    benefit: 'UNREST -5/SQUAD // MINIMAL CASUALTIES // LOW MORALE BACKLASH', weakness: 'WEAK AGAINST HORDES // NEEDS ARMORED VANS' },
  { key: 'swat', code: 'SW', name: 'SWAT / TACTICAL', short: 'SWAT', facility: 'police', men: 4, cost: 55, hours: 10, max: 5,
    role: 'SWAT / PRECISION CONTAINMENT', desc: 'Fast surgical neutralization of small infected cells and hostile barricades.',
    benefit: 'INFECTION GROWTH -4%/SQUAD // FAST RESPONSE', weakness: 'TOO SMALL TO HOLD A DISTRICT ALONE' },
  { key: 'guard', code: 'NG', name: 'NATIONAL GUARD', short: 'NATL GUARD', facility: 'armory', men: 30, cost: 85, hours: 16, max: 6,
    role: 'NATIONAL GUARD / HEAVY CONTAINMENT', desc: 'Stops hordes, enforces curfews, guards grids and deploys abroad.',
    benefit: 'DEFENSE +6%/SQUAD // GRID SABOTAGE -16%/SQUAD // AIRLIFT CAPABLE', weakness: 'HIGH FUEL + UPKEEP // MORALE FRICTION IN CIVIL RIOTS' },
  { key: 'cbrn', code: 'CB', name: 'CBRN / FIELD ENGINEERS', short: 'CBRN', facility: 'armory', men: 12, cost: 70, hours: 14, max: 4,
    role: 'FIELD ENGINEERS / CBRN', desc: 'Decontaminates water, repairs lines and clears hazards.',
    benefit: 'REPAIR CREWS +35%/SQUAD // GRID RESTORATION', weakness: 'LIMITED COMBAT POWER' },
  { key: 'mech', code: 'MI', name: 'MECHANIZED INFANTRY', short: 'MECH INF', facility: 'armory', men: 40, cost: 160, hours: 24, max: 5,
    role: 'MECHANIZED / MRAP', desc: 'MRAP-borne infantry that sweeps heavily infected districts.',
    benefit: 'INFECTION GROWTH -7%/SQUAD // DEFENSE +5%/SQUAD', weakness: 'HIGH FUEL BURN' },
  { key: 'tank', code: 'TK', name: 'ARMOR / MAIN BATTLE TANKS', short: 'ARMOR', facility: 'armory', men: 55, cost: 240, hours: 32, max: 4,
    role: 'ARMOR / HORDE SUPPRESSION', desc: 'Crushes horde waves and holds open corridors at high fuel cost.',
    benefit: 'FLAT DEFENSE +9/SQUAD // COLLATERAL STABILITY DRAIN', weakness: 'HEAVY FUEL + COLLATERAL DAMAGE' },
  { key: 'drone', code: 'DR', name: 'RECON DRONE CREW', short: 'DRONE CREW', facility: 'airbase', men: 6, cost: 120, hours: 12, max: 4,
    role: 'AIR FORCE / RECON', desc: 'Reveals grid and horde conditions instantly.',
    benefit: 'REPORT THRESHOLD -12%/SQUAD // AIR STRIKE +5%', weakness: 'EXTREME MAINTENANCE COST' },
  { key: 'jet', code: 'JT', name: 'TACTICAL JET WING', short: 'JET WING', facility: 'airbase', men: 8, cost: 180, hours: 20, max: 3,
    role: 'AIR FORCE / STRIKE', desc: 'Precision strikes that cut off horde waves.',
    benefit: 'JET KILL RATE +6%/SQUAD // STRIKE SORTIES', weakness: 'EXTREME FUEL // AIRSTRIKE DAMAGES GRIDS + TRUST' },
  { key: 'bomber', code: 'BM', name: 'HEAVY BOMBER WING', short: 'BOMBER', facility: 'airbase', men: 14, cost: 320, hours: 28, max: 2,
    role: 'AIR FORCE / STRATEGIC', desc: 'Breaks overrun megacities at catastrophic collateral cost.',
    benefit: 'BOMBER KILL RATE +8%/SQUAD', weakness: 'EXTREME FUEL // HEAVY GRID AND DIPLOMATIC DAMAGE' }
];

export const TROOP_ORDER = TROOPS.map(t => t.key);
export const troopDef = key => TROOPS.find(t => t.key === key) || null;

// Vehicles. seats = personnel seats (1 squad = branch men in troops).
export const VEHICLES = [
  { key: 'cruiser', code: 'PC', name: 'POLICE CRUISER', short: 'CRUISER', facility: 'police', cost: 12, hours: 4, seats: 8, speedKmH: 90, fuelPer100: 0.6,
    desc: 'Fast street patrol car for Beat, Riot and SWAT squads.' },
  { key: 'riot_van', code: 'RV', name: 'RIOT VAN', short: 'RIOT VAN', facility: 'police', cost: 20, hours: 6, seats: 12, speedKmH: 80, fuelPer100: 0.9,
    desc: 'Protected riot transport with shield racks and water reserve.' },
  { key: 'bearcat', code: 'BC', name: 'ARMORED RIOT BEARCAT / WATER-CANNON', short: 'BEARCAT', facility: 'police', cost: 34, hours: 10, seats: 12, speedKmH: 75, fuelPer100: 1.2,
    desc: 'Armored crowd-control truck. Boosts riot suppression without lethal escalation.' },
  { key: 'truck', code: 'TT', name: 'TROOP TRANSPORT TRUCK (6x6)', short: 'TRANSPORT TRUCK', facility: 'armory', cost: 38, hours: 10, seats: 120, speedKmH: 70, fuelPer100: 2.0,
    desc: 'Moves a full National Guard company over highways.' },
  { key: 'mrap', code: 'MR', name: 'MRAP / INFANTRY FIGHTING VEHICLE', short: 'MRAP / IFV', facility: 'armory', cost: 65, hours: 16, seats: 60, speedKmH: 75, fuelPer100: 2.6,
    desc: 'Combat transport that protects troops inside heavily infected zones.' },
  { key: 'mbt', code: 'MB', name: 'MAIN BATTLE TANK', short: 'MBT', facility: 'armory', cost: 110, hours: 24, seats: 4, speedKmH: 55, fuelPer100: 4.2,
    desc: 'Heavy armor for horde suppression. High fuel and collateral.' },
  { key: 'helo', code: 'UH', name: 'TRANSPORT HELICOPTER (UH-60)', short: 'HELICOPTER', facility: 'airbase', cost: 95, hours: 20, seats: 24, speedKmH: 260, fuelPer100: 3.4, air: true,
    desc: 'Fast airlift over jammed or collapsed roads.' },
  { key: 'c130', code: 'C1', name: 'C-130 CARGO PLANE / HEAVY AIRLIFT', short: 'C-130 AIRLIFT', facility: 'airbase', cost: 150, hours: 30, seats: 180, speedKmH: 520, fuelPer100: 6.0, air: true, intl: true,
    desc: 'Required to deploy troops and armor internationally to other countries.' },
  { key: 'jetv', code: 'FJ', name: 'TACTICAL JET', short: 'TACTICAL JET', facility: 'airbase', cost: 130, hours: 22, seats: 0, speedKmH: 900, fuelPer100: 5.0, air: true,
    desc: 'Air Force strike and suppression wing airframe.' },
  { key: 'bomberv', code: 'HB', name: 'HEAVY BOMBER', short: 'HEAVY BOMBER', facility: 'airbase', cost: 220, hours: 36, seats: 0, speedKmH: 700, fuelPer100: 9.0, air: true,
    desc: 'Strategic bomber airframe for overrun megacities.' }
];

export const VEHICLE_ORDER = VEHICLES.map(v => v.key);
export const vehicleDef = key => VEHICLES.find(v => v.key === key) || null;

// Convoy vehicle selection priority for domestic and international moves.
const GROUND_PICK = ['truck', 'mrap', 'bearcat', 'riot_van', 'helo', 'cruiser', 'mbt', 'c130', 'jetv', 'bomberv'];
const INTL_PICK = ['c130'];

/* ── states / provinces ───────────────────────────────────────────── */

export const COUNTRY_STATES = {
  'United States of America': ['California', 'Texas', 'New York', 'Florida', 'Illinois', 'Washington', 'Georgia', 'Hawaii', 'Alaska'],
  'Canada': ['Ontario', 'British Columbia', 'Quebec', 'Alberta'],
  'Mexico': ['Mexico City', 'Jalisco', 'Nuevo Leon', 'Yucatan'],
  'United Kingdom': ['Greater London', 'South East', 'Midlands', 'Scotland', 'North West'],
  'Germany': ['Berlin', 'Bavaria', 'North Rhine-Westphalia', 'Hamburg', 'Saxony'],
  'France': ['Ile-de-France', 'Auvergne-Rhone-Alpes', 'Provence', 'Nouvelle-Aquitaine'],
  'Italy': ['Lazio', 'Lombardy', 'Campania', 'Piedmont'],
  'Spain': ['Madrid', 'Catalonia', 'Andalusia', 'Valencia'],
  'Poland': ['Mazovia', 'Silesia', 'Lesser Poland', 'Pomerania'],
  'Sweden': ['Stockholm', 'Vastra Gotaland', 'Skane'],
  'Ukraine': ['Kyiv', 'Lviv', 'Odesa', 'Kharkiv'],
  'Japan': ['Kanto', 'Kansai', 'Chubu', 'Kyushu'],
  'South Korea': ['Seoul Capital', 'Busan', 'Incheon', 'Gyeonggi'],
  'China': ['Beijing', 'Shanghai', 'Guangdong', 'Sichuan', 'Zhejiang', 'Hong Kong'],
  'India': ['Delhi NCR', 'Maharashtra', 'Karnataka', 'West Bengal'],
  'Australia': ['New South Wales', 'Victoria', 'Queensland', 'Western Australia'],
  'Indonesia': ['Jakarta', 'East Java', 'West Java', 'Bali'],
  'Singapore': ['Central', 'East', 'West', 'North'],
  'Philippines': ['Metro Manila', 'Cebu', 'Davao'],
  'Turkey': ['Istanbul', 'Ankara', 'Izmir', 'Marmara'],
  'Saudi Arabia': ['Riyadh', 'Mecca', 'Eastern Province'],
  'Egypt': ['Cairo', 'Alexandria', 'Giza', 'Suez'],
  'Israel': ['Tel Aviv', 'Jerusalem', 'Haifa'],
  'Nigeria': ['Lagos', 'Abuja FCT', 'Kano', 'Rivers'],
  'South Africa': ['Gauteng', 'Western Cape', 'KwaZulu-Natal'],
  'Kenya': ['Nairobi', 'Mombasa', 'Kisumu'],
  'Brazil': ['Sao Paulo', 'Rio de Janeiro', 'Minas Gerais', 'Bahia'],
  'Argentina': ['Buenos Aires', 'Cordoba', 'Santa Fe'],
  'Colombia': ['Bogota', 'Antioquia', 'Valle del Cauca']
};

export const CITY_STATE = {
  'new-york': 'New York', 'los-angeles': 'California', 'san-francisco': 'California', 'chicago': 'Illinois',
  'houston': 'Texas', 'miami': 'Florida', 'washington': 'Washington', 'atlanta': 'Georgia', 'honolulu': 'Hawaii', 'anchorage': 'Alaska',
  'toronto': 'Ontario', 'vancouver': 'British Columbia',
  'beijing': 'Beijing', 'shanghai': 'Shanghai', 'hong-kong': 'Hong Kong', 'guangzhou': 'Guangdong', 'shenzhen': 'Guangdong', 'chengdu': 'Sichuan',
  'delhi': 'Delhi NCR', 'mumbai': 'Maharashtra', 'bengaluru': 'Karnataka', 'kolkata': 'West Bengal',
  'tokyo': 'Kanto', 'osaka': 'Kansai',
  'sydney': 'New South Wales', 'melbourne': 'Victoria', 'brisbane': 'Queensland', 'perth': 'Western Australia',
  'sao-paulo': 'Sao Paulo', 'rio-de-janeiro': 'Rio de Janeiro',
  'johannesburg': 'Gauteng', 'cape-town': 'Western Cape',
  'london': 'Greater London', 'paris': 'Ile-de-France', 'berlin': 'Berlin', 'madrid': 'Madrid', 'rome': 'Lazio',
  'warsaw': 'Mazovia', 'stockholm': 'Stockholm', 'kyiv': 'Kyiv', 'seoul': 'Seoul Capital',
  'jakarta': 'Jakarta', 'singapore': 'Central', 'manila': 'Metro Manila', 'istanbul': 'Istanbul',
  'riyadh': 'Riyadh', 'cairo': 'Cairo', 'tel-aviv': 'Tel Aviv', 'lagos': 'Lagos', 'nairobi': 'Nairobi',
  'buenos-aires': 'Buenos Aires', 'bogota': 'Bogota', 'mexico-city': 'Mexico City'
};

// Starting bases per country (state names). Asymmetric by design.
export const START_BASES = {
  'United States of America': { police: ['New York', 'California'], armory: ['Texas', 'New York'], airbase: ['California', 'New York'] },
  'Canada': { police: ['Ontario'], armory: ['Ontario'], airbase: ['Ontario'] },
  'Mexico': { police: ['Mexico City'], armory: ['Mexico City'] },
  'United Kingdom': { police: ['Greater London'], armory: ['South East'], airbase: ['South East'] },
  'Germany': { police: ['Berlin'], armory: ['Bavaria'], airbase: ['Bavaria'] },
  'France': { police: ['Ile-de-France'], armory: ['Ile-de-France'], airbase: ['Ile-de-France'] },
  'Italy': { police: ['Lazio'], armory: ['Lombardy'] },
  'Spain': { police: ['Madrid'], armory: ['Madrid'] },
  'Poland': { police: ['Mazovia'], armory: ['Mazovia'] },
  'Sweden': { police: ['Stockholm'], armory: ['Stockholm'] },
  'Ukraine': { police: ['Kyiv'], armory: ['Kyiv'] },
  'Japan': { police: ['Kanto'], armory: ['Kanto'], airbase: ['Kanto'] },
  'South Korea': { police: ['Seoul Capital'], armory: ['Seoul Capital'], airbase: ['Seoul Capital'] },
  'China': { police: ['Beijing'], armory: ['Beijing'], airbase: ['Guangdong'] },
  'India': { police: ['Delhi NCR'], armory: ['Delhi NCR'], airbase: ['Maharashtra'] },
  'Australia': { police: ['New South Wales'], armory: ['New South Wales'], airbase: ['New South Wales'] },
  'Indonesia': { police: ['Jakarta'], armory: ['Jakarta'] },
  'Singapore': { police: ['Central'], armory: ['Central'], airbase: ['East'] },
  'Philippines': { police: ['Metro Manila'], armory: ['Metro Manila'] },
  'Turkey': { police: ['Istanbul'], armory: ['Ankara'], airbase: ['Ankara'] },
  'Saudi Arabia': { police: ['Riyadh'], armory: ['Riyadh'], airbase: ['Riyadh'] },
  'Egypt': { police: ['Cairo'], armory: ['Cairo'] },
  'Israel': { police: ['Tel Aviv'], armory: ['Tel Aviv'], airbase: ['Tel Aviv'] },
  'Nigeria': { police: ['Lagos'], armory: ['Abuja FCT'] },
  'South Africa': { police: ['Gauteng'], armory: ['Gauteng'] },
  'Kenya': { police: ['Nairobi'], armory: ['Nairobi'] },
  'Brazil': { police: ['Sao Paulo'], armory: ['Sao Paulo'], airbase: ['Rio de Janeiro'] },
  'Argentina': { police: ['Buenos Aires'], armory: ['Buenos Aires'] },
  'Colombia': { police: ['Bogota'], armory: ['Bogota'] }
};

const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function statesFor(country, short) {
  const names = COUNTRY_STATES[country] || [String(country || 'State').split(' ')[0]];
  const prefix = slug(short || country || 'st');
  return names.map(name => ({ id: `${prefix}-${slug(name)}`, name, country }));
}

export function stateIdByName(country, short, name) {
  const list = statesFor(country, short);
  const hit = list.find(s => s.name === name);
  return hit ? hit.id : (list[0] ? list[0].id : null);
}

function emptyTroops() {
  const o = {};
  for (const k of TROOP_ORDER) o[k] = 0;
  return o;
}
function emptyVehicles() {
  const o = {};
  for (const k of VEHICLE_ORDER) o[k] = 0;
  return o;
}

const CITY_INDEX = new Map();

function cityIdsForState(nationKey, state, isFirst, used) {
  const out = [];
  for (const [cid, stName] of Object.entries(CITY_STATE)) {
    if (stName !== state.name || used.has(cid)) continue;
    used.add(cid);
    out.push(cid);
  }
  return out;
}

function newState(S, st, isFirst, used) {
  const stObj = {
    id: st.id, name: st.name, country: st.country,
    cities: cityIdsForState(st.country, st, isFirst, used),
    facilities: { police: null, armory: null, airbase: null },
    staged: { troops: emptyTroops(), vehicles: emptyVehicles() }
  };
  if (isFirst && !stObj.cities.length) stObj.cities = [S.nation.seatCityId];
  return stObj;
}

/* ── init / ensure ────────────────────────────────────────────────── */

export function init(S) {
  const N = S && S.nation;
  if (!N) return null;
  const states = {};
  const used = new Set();
  const list = statesFor(N.key, N.short);
  list.forEach((st, i) => {
    const obj = newState(S, st, i === 0, used);
    states[obj.id] = obj;
  });
  // Unmapped home cities fall back onto the first state so every city has a garrison slot.
  for (const c of S.cities || []) {
    if (c.country !== N.key) continue;
    if (Object.values(states).some(st => st.cities.includes(c.id))) continue;
    const first = states[list[0].id];
    if (first && !first.cities.includes(c.id)) first.cities.push(c.id);
  }
  const mil = {
    states, orders: [], convoys: [], diplo: [], garrison: {},
    seq: 0, lastTickH: 0, basesSeeded: true
  };
  const start = START_BASES[N.key] || {};
  for (const type of FACILITY_ORDER) {
    for (const name of (start[type] || [])) {
      const id = stateIdByName(N.key, N.short, name);
      const st = id ? states[id] : null;
      if (!st || st.facilities[type]) continue;
      st.facilities[type] = { builtH: S.simHours || 6, hp: 100 };
    }
  }
  return mil;
}

export function ensure(S) {
  if (!S || !S.nation) return null;
  const N = S.nation;
  let M = S.military;
  if (!M || !M.states || typeof M.states !== 'object' || !Object.keys(M.states).length) {
    M = init(S);
    S.military = M;
    return M;
  }
  const list = statesFor(N.key, N.short);
  list.forEach((st, i) => {
    if (!M.states[st.id]) {
      const used = new Set();
      for (const x of Object.values(M.states)) for (const cid of x.cities || []) used.add(cid);
      M.states[st.id] = newState(S, st, i === 0, used);
    }
  });
  for (const st of Object.values(M.states)) {
    if (!Array.isArray(st.cities)) st.cities = [];
    if (!st.facilities || typeof st.facilities !== 'object') st.facilities = { police: null, armory: null, airbase: null };
    for (const t of FACILITY_ORDER) {
      if (st.facilities[t] && typeof st.facilities[t] !== 'object') st.facilities[t] = null;
      if (st.facilities[t]) {
        if (typeof st.facilities[t].hp !== 'number') st.facilities[t].hp = 100;
        if (typeof st.facilities[t].builtH !== 'number') st.facilities[t].builtH = 0;
      }
    }
    if (!st.staged || typeof st.staged !== 'object') st.staged = { troops: emptyTroops(), vehicles: emptyVehicles() };
    if (!st.staged.troops) st.staged.troops = emptyTroops();
    if (!st.staged.vehicles) st.staged.vehicles = emptyVehicles();
    for (const k of TROOP_ORDER) if (typeof st.staged.troops[k] !== 'number') st.staged.troops[k] = 0;
    for (const k of VEHICLE_ORDER) if (typeof st.staged.vehicles[k] !== 'number') st.staged.vehicles[k] = 0;
  }
  if (!Array.isArray(M.orders)) M.orders = [];
  if (!Array.isArray(M.convoys)) M.convoys = [];
  if (!Array.isArray(M.diplo)) M.diplo = [];
  if (!M.garrison || typeof M.garrison !== 'object') M.garrison = {};
  if (typeof M.seq !== 'number') M.seq = 0;
  for (const g of Object.values(M.garrison)) {
    if (!g.troops) g.troops = emptyTroops();
    if (!g.vehicles) g.vehicles = emptyVehicles();
  }
  return M;
}

/* ── helpers ──────────────────────────────────────────────────────── */

export function stateOf(S, stateId) {
  const M = S && S.military;
  return M && M.states ? M.states[stateId] || null : null;
}

export function stateOfCity(S, cityId) {
  const M = S && S.military;
  if (!M || !M.states || !cityId) return null;
  for (const st of Object.values(M.states)) if (st.cities && st.cities.includes(cityId)) return st;
  return null;
}

export function originCityId(S, state) {
  if (!state) return S.nation ? S.nation.seatCityId : null;
  const own = (state.cities || []).find(id => S.byId && S.byId.has(id));
  return own || (S.nation ? S.nation.seatCityId : null);
}

export function cityName(S, id) {
  const c = S.byId ? S.byId.get(id) : null;
  return c ? c.name : '--';
}

function capacityOf(S, state) {
  let slots = 0, bays = 0;
  for (const t of FACILITY_ORDER) {
    const f = state.facilities[t];
    if (!f || f.hp <= 0) continue;
    slots += FACILITIES[t].troopSlots;
    bays += FACILITIES[t].vehicleBays;
  }
  return { slots, bays };
}

export function stateCapacity(S, state) {
  const cap = capacityOf(S, state);
  let usedSlots = 0, usedBays = 0, qSlots = 0, qBays = 0;
  for (const k of TROOP_ORDER) usedSlots += state.staged.troops[k] || 0;
  for (const k of VEHICLE_ORDER) usedBays += state.staged.vehicles[k] || 0;
  for (const o of (S.military ? S.military.orders : [])) {
    if (o.stateId !== state.id) continue;
    if (o.kind === 'troop') qSlots += o.qty || 1;
    else if (o.kind === 'vehicle') qBays += o.qty || 1;
  }
  return { slots: cap.slots, bays: cap.bays, usedSlots: usedSlots + qSlots, usedBays: usedBays + qBays };
}

export function facilityUpkeep(S) {
  const M = S && S.military;
  if (!M || !M.states) return 0;
  let sum = 0;
  for (const st of Object.values(M.states)) {
    for (const t of FACILITY_ORDER) {
      const f = st.facilities[t];
      if (f && f.hp > 0) sum += FACILITIES[t].upkeep;
    }
  }
  return r2(sum);
}

export function basesBuilt(S) {
  const M = S && S.military;
  if (!M || !M.states) return 0;
  let n = 0;
  for (const st of Object.values(M.states)) for (const t of FACILITY_ORDER) if (st.facilities[t] && st.facilities[t].hp > 0) n++;
  return n;
}

export function garrisonOf(S, cityId) {
  const M = S && S.military;
  if (!M) return { troops: emptyTroops(), vehicles: emptyVehicles() };
  if (!M.garrison[cityId]) M.garrison[cityId] = { troops: emptyTroops(), vehicles: emptyVehicles() };
  const g = M.garrison[cityId];
  if (!g.troops) g.troops = emptyTroops();
  if (!g.vehicles) g.vehicles = emptyVehicles();
  for (const k of TROOP_ORDER) if (typeof g.troops[k] !== 'number') g.troops[k] = 0;
  for (const k of VEHICLE_ORDER) if (typeof g.vehicles[k] !== 'number') g.vehicles[k] = 0;
  return g;
}

export function cityTroopCount(S, cityId) {
  const g = garrisonOf(S, cityId);
  return TROOP_ORDER.reduce((a, k) => a + (g.troops[k] || 0), 0);
}

export function cityVehicleCount(S, cityId) {
  const g = garrisonOf(S, cityId);
  return VEHICLE_ORDER.reduce((a, k) => a + (g.vehicles[k] || 0), 0);
}

export function garrisonDefense(S, cityId) {
  const g = garrisonOf(S, cityId);
  const t = g.troops, v = g.vehicles;
  let d = 0;
  d += (t.police || 0) * 1.5 + (t.riot || 0) * 2.5 + (t.swat || 0) * 3 + (t.guard || 0) * 6
    + (t.cbrn || 0) * 1.5 + (t.mech || 0) * 7 + (t.tank || 0) * 9;
  d += (v.bearcat || 0) * 2 + (v.mrap || 0) * 3 + (v.mbt || 0) * 6 + (v.truck || 0) * 0.5;
  return r2(d);
}

export function garrisonMult(S, cityId) {
  const g = garrisonOf(S, cityId);
  const t = g.troops;
  return 1 + Math.min(0.35, (t.riot || 0) * 0.02 + (t.swat || 0) * 0.025 + (t.guard || 0) * 0.03 + (t.mech || 0) * 0.03);
}

export function inTransitFor(S, cityId) {
  const M = S && S.military;
  if (!M) return { troops: 0, inbound: [] };
  const inbound = M.convoys.filter(c => c.toCityId === cityId);
  return { troops: inbound.reduce((a, c) => a + (c.personnel || 0), 0), inbound };
}

/* ── distance / ETA ───────────────────────────────────────────────── */

function haversineKm(a, b) {
  if (!a || !b || !S_isLatLon(a) || !S_isLatLon(b)) return 600;
  const R = 6371;
  const toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLon / 2);
  const h = s1 * s1 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * s2 * s2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
function S_isLatLon(p) { return typeof p.lat === 'number' && typeof p.lon === 'number'; }

export function transitHours(S, fromCity, toCity, vehicles) {
  const dist = haversineKm(fromCity, toCity);
  let speed = 999;
  let air = false;
  for (const v of vehicles) {
    const d = vehicleDef(v.key);
    if (!d) continue;
    speed = Math.min(speed, d.speedKmH);
    if (d.air) air = true;
  }
  if (speed === 999) speed = 70;
  const foreign = fromCity && toCity && fromCity.country !== toCity.country;
  let h = dist / speed;
  if (air) h = Math.max(1.5, h + 1.0);
  else h = Math.max(0.8, h);
  if (foreign) h = Math.max(6, h + 2.0);
  return { distKm: Math.round(dist), hours: r1(clamp(h, 0.8, 144)), air };
}

/* ── queue actions ────────────────────────────────────────────────── */

function nextId(S) {
  S.military.seq = (S.military.seq || 0) + 1;
  return S.military.seq;
}

export function pendingOrders(S, kind, stateId) {
  return S.military.orders.filter(o => o.kind === kind && (!stateId || o.stateId === stateId));
}

export function queueFacility(G, S, stateId, type) {
  const M = ensure(S);
  const N = S.nation;
  const st = stateOf(S, stateId);
  const def = FACILITIES[type];
  if (!def) return { ok: false, message: 'UNKNOWN FACILITY TYPE' };
  if (!st || st.country !== N.key) return { ok: false, message: 'STATE NOT IN YOUR COUNTRY' };
  if (st.facilities[type]) return { ok: false, message: `${def.short} ALREADY BUILT IN ${st.name.toUpperCase()}` };
  if (M.orders.some(o => o.kind === 'facility' && o.stateId === stateId && o.key === type)) return { ok: false, message: `${def.short} ALREADY UNDER CONSTRUCTION IN ${st.name.toUpperCase()}` };
  if (S.funds < def.cost) return { ok: false, message: `INSUFFICIENT FUNDS // NEED $${def.cost}M` };
  S.funds = r2(S.funds - def.cost);
  const startH = S.simHours;
  const order = {
    id: nextId(S), kind: 'facility', stateId, key: type, qty: 1, cost: def.cost,
    startH, doneH: r2(startH + def.hours), name: def.name
  };
  M.orders.push(order);
  if (G.addLog) G.addLog('GOV', `BASE CONSTRUCTION STARTED // ${def.name} // ${st.name.toUpperCase()} // -$${def.cost}M // READY IN ${def.hours}H`, {});
  if (G.addAlert) G.addAlert('gov', `CONSTRUCTION QUEUE // ${def.short} IN ${st.name.toUpperCase()} // ETA ${def.hours}H`, { ttlMs: 6000 });
  return { ok: true, message: `${def.short} CONSTRUCTION QUEUED // ${st.name.toUpperCase()} // -$${def.cost}M // ETA ${def.hours}H`, kind: 'c' };
}

// Field repair quote for a damaged base: cost and hours scale with missing integrity.
export function repairQuote(hp) {
  const miss = Math.max(0, 100 - (hp || 0));
  return { cost: Math.max(10, Math.ceil(miss * 0.35)), hours: Math.max(2, Math.ceil(miss * 0.12)) };
}

export function queueRepair(G, S, stateId, type) {
  const M = ensure(S);
  const N = S.nation;
  const st = stateOf(S, stateId);
  const def = FACILITIES[type];
  if (!def) return { ok: false, message: 'UNKNOWN FACILITY TYPE' };
  if (!st || st.country !== N.key) return { ok: false, message: 'STATE NOT IN YOUR COUNTRY' };
  const f = st.facilities[type];
  if (!f || f.hp <= 0) return { ok: false, message: `${def.short} NOT STANDING IN ${st.name.toUpperCase()} // BUILD NEW` };
  if (f.hp >= 99.5) return { ok: false, message: `${def.short} AT FULL INTEGRITY` };
  if (M.orders.some(o => o.kind === 'repair' && o.stateId === stateId && o.key === type)) return { ok: false, message: `REPAIR CREW ALREADY DISPATCHED // ${def.short} // ${st.name.toUpperCase()}` };
  const q = repairQuote(f.hp);
  if (S.funds < q.cost) return { ok: false, message: `INSUFFICIENT FUNDS // NEED $${q.cost}M` };
  S.funds = r2(S.funds - q.cost);
  M.orders.push({
    id: nextId(S), kind: 'repair', stateId, key: type, qty: 1, cost: q.cost,
    startH: S.simHours, doneH: r2(S.simHours + q.hours), name: `REPAIR ${def.short}`
  });
  if (G.addLog) G.addLog('GOV', `REPAIR CREW DISPATCHED // ${def.short} // ${st.name.toUpperCase()} // -$${q.cost}M // READY IN ${q.hours}H`, {});
  if (G.addAlert) G.addAlert('gov', `REPAIR ORDER // ${def.short} IN ${st.name.toUpperCase()} // ETA ${q.hours}H`, { ttlMs: 6000 });
  return { ok: true, message: `${def.short} REPAIR QUEUED // ${st.name.toUpperCase()} // -$${q.cost}M // ETA ${q.hours}H`, kind: 'c' };
}

export function facilityForBranch(S, branch) {
  const def = troopDef(branch);
  if (!def || !S.military) return null;
  const list = Object.values(S.military.states).filter(st => st.country === S.nation.key && st.facilities[def.facility] && st.facilities[def.facility].hp > 0);
  if (!list.length) return null;
  // Prefer the seat state, then the state with the fewest staged squads.
  const seatState = stateOfCity(S, S.nation.seatCityId);
  if (seatState && list.includes(seatState)) return { state: seatState, def };
  list.sort((a, b) => {
    const ua = TROOP_ORDER.reduce((x, k) => x + (a.staged.troops[k] || 0), 0);
    const ub = TROOP_ORDER.reduce((x, k) => x + (b.staged.troops[k] || 0), 0);
    return ua - ub;
  });
  return { state: list[0], def };
}

export function queueTroop(G, S, stateId, branch) {
  const M = ensure(S);
  const N = S.nation;
  const st = stateOf(S, stateId);
  const def = troopDef(branch);
  const F = S.forces;
  if (!def) return { ok: false, message: 'UNKNOWN BRANCH' };
  if (!st || st.country !== N.key) return { ok: false, message: 'STATE NOT IN YOUR COUNTRY' };
  const fac = FACILITIES[def.facility];
  const built = st.facilities[def.facility];
  if (!built || built.hp <= 0) return { ok: false, message: `${fac.short} REQUIRED // BUILD IT IN ${st.name.toUpperCase()} FIRST` };
  const pendingN = M.orders.filter(o => o.kind === 'troop' && o.key === branch).length;
  if ((F.units[branch] || 0) + pendingN >= def.max) return { ok: false, message: `${def.name} // FORMATION LIMIT REACHED (${def.max})` };
  const cap = stateCapacity(S, st);
  if (cap.usedSlots >= cap.slots) return { ok: false, message: `BARRACKS FULL // ${st.name.toUpperCase()} // ${cap.usedSlots}/${cap.slots} SLOTS` };
  const men = Math.ceil(def.men * (S.nation && S.difficulty ? 1 : 1));
  if (F.manpower < men) return { ok: false, message: `INSUFFICIENT MANPOWER // NEED ${men}K // HAVE ${Math.round(F.manpower)}K` };
  if (S.funds < def.cost) return { ok: false, message: `INSUFFICIENT FUNDS // NEED $${def.cost}M` };
  S.funds = r2(S.funds - def.cost);
  F.manpower = Math.round(F.manpower - men);
  M.orders.push({
    id: nextId(S), kind: 'troop', stateId, key: branch, qty: 1, cost: def.cost, men,
    startH: S.simHours, doneH: r2(S.simHours + def.hours), name: def.name
  });
  if (G.addLog) G.addLog('C2', `TRAINING QUEUE // ${def.name} // ${st.name.toUpperCase()} // -$${def.cost}M // -${men}K MANPOWER // READY IN ${def.hours}H`, {});
  return { ok: true, message: `${def.name} TRAINING STARTED // ${st.name.toUpperCase()} // ETA ${def.hours}H`, kind: 'c' };
}

export function queueVehicle(G, S, stateId, vkey) {
  const M = ensure(S);
  const N = S.nation;
  const st = stateOf(S, stateId);
  const def = vehicleDef(vkey);
  if (!def) return { ok: false, message: 'UNKNOWN VEHICLE' };
  if (!st || st.country !== N.key) return { ok: false, message: 'STATE NOT IN YOUR COUNTRY' };
  const fac = FACILITIES[def.facility];
  const built = st.facilities[def.facility];
  if (!built || built.hp <= 0) return { ok: false, message: `${fac.short} REQUIRED // BUILD IT IN ${st.name.toUpperCase()} FIRST` };
  const cap = stateCapacity(S, st);
  if (cap.usedBays >= cap.bays) return { ok: false, message: `HANGAR / MOTOR POOL FULL // ${st.name.toUpperCase()} // ${cap.usedBays}/${cap.bays} BAYS` };
  if (S.funds < def.cost) return { ok: false, message: `INSUFFICIENT FUNDS // NEED $${def.cost}M` };
  S.funds = r2(S.funds - def.cost);
  M.orders.push({
    id: nextId(S), kind: 'vehicle', stateId, key: vkey, qty: 1, cost: def.cost,
    startH: S.simHours, doneH: r2(S.simHours + def.hours), name: def.name
  });
  if (G.addLog) G.addLog('C2', `MANUFACTURING ORDER // ${def.name} // ${st.name.toUpperCase()} // -$${def.cost}M // READY IN ${def.hours}H`, {});
  return { ok: true, message: `${def.name} BUILD QUEUED // ${st.name.toUpperCase()} // ETA ${def.hours}H`, kind: 'c' };
}

/* ── dispatch ─────────────────────────────────────────────────────── */

// Staging city for a state: its first city, unless that is the target city (then another city in the state or the national seat).
export function dispatchOrigin(S, st, targetCityId) {
  let id = originCityId(S, st);
  if (id === targetCityId) {
    const alt = (st && st.cities ? st.cities : []).find(cid => cid !== targetCityId && S.byId && S.byId.has(cid));
    if (alt) id = alt;
    else if (S.nation && S.nation.seatCityId && S.nation.seatCityId !== targetCityId && S.byId && S.byId.has(S.nation.seatCityId)) id = S.nation.seatCityId;
  }
  return id;
}

export function planVehicles(st, branch, qty, foreign) {
  const def = troopDef(branch);
  const need = (def ? def.men : 8) * qty;
  const pick = foreign ? INTL_PICK : GROUND_PICK;
  const used = {};
  let seats = 0;
  for (const key of pick) {
    const vdef = vehicleDef(key);
    if (!vdef || vdef.seats <= 0) continue;
    let avail = st.staged.vehicles[key] || 0;
    while (avail > 0 && seats < need) {
      used[key] = (used[key] || 0) + 1;
      seats += vdef.seats;
      avail--;
    }
    if (seats >= need) break;
  }
  const list = Object.entries(used).map(([key, count]) => ({ key, count }));
  return { need, seats, vehicles: list, ok: seats >= need };
}

export function dispatch(G, S, stateId, targetCityId, branch, qtyRaw) {
  const M = ensure(S);
  const N = S.nation;
  const st = stateOf(S, stateId);
  const def = troopDef(branch);
  const qty = Math.max(1, Math.floor(Number(qtyRaw) || 0));
  if (!st) return { ok: false, message: 'SELECT A STATE FIRST' };
  if (!def) return { ok: false, message: 'SELECT A TROOP BRANCH TO LOAD' };
  const target = S.byId ? S.byId.get(targetCityId) : null;
  if (!target) return { ok: false, message: 'SELECT A TARGET CITY' };
  // Comms blackout: standard ground convoys and direct troop staging are blocked (blind ops only).
  if (G && typeof G.commsBlackout === 'function' && G.commsBlackout(target.country)) return { ok: false, message: 'ACTION BLOCKED // NO LOCAL COMMS' };
  const staged = st.staged.troops[branch] || 0;
  if (staged < qty) return { ok: false, message: `NOT ENOUGH STAGED // ${def.short} ${staged} AVAILABLE // ${qty} REQUESTED IN ${st.name.toUpperCase()}` };
  const foreign = target.country !== N.key;
  const plan = planVehicles(st, branch, qty, foreign);
  if (!plan.ok) {
    if (foreign && !(st.staged.vehicles.c130 > 0)) return { ok: false, message: 'INTERNATIONAL DEPLOYMENT REQUIRES C-130 HEAVY AIRLIFT AT THIS BASE' };
    return { ok: false, message: `NOT ENOUGH SEATS // NEED ${plan.need} TROOPS // HAVE ${plan.seats} // BUILD VEHICLES AT THIS BASE` };
  }
  const fromCityId = dispatchOrigin(S, st, target.id);
  const fromCity = S.byId.get(fromCityId) || target;
  const eta = transitHours(S, fromCity, target, plan.vehicles);
  // Fuel draw comes out of the national fuel stock.
  let fuelPer100 = 0;
  for (const v of plan.vehicles) { const vd = vehicleDef(v.key); if (vd) fuelPer100 += vd.fuelPer100 * v.count; }
  const fuel = Math.max(0.5, r2((eta.distKm / 100) * fuelPer100));
  if ((N.fuelStock || 0) < fuel * 0.25) return { ok: false, message: `INSUFFICIENT FUEL // NEED ${fuel} // REFINE FUEL IN THE ENERGY SECTOR` };
  N.fuelStock = Math.max(0, r2((N.fuelStock || 0) - fuel));
  // Deduct staged troops and vehicles.
  st.staged.troops[branch] = staged - qty;
  for (const v of plan.vehicles) st.staged.vehicles[v.key] = Math.max(0, (st.staged.vehicles[v.key] || 0) - v.count);
  const convoy = {
    id: nextId(S), fromStateId: stateId, fromCityId, toCityId: target.id,
    troops: { [branch]: qty }, vehicles: plan.vehicles, personnel: plan.need,
    branch, qty, departH: S.simHours, arriveH: r2(S.simHours + eta.hours),
    distKm: eta.distKm, fuel, mode: eta.air ? 'AIRLIFT' : 'CONVOY',
    foreign, label: `${def.short} ×${qty} // ${st.name.toUpperCase()} > ${target.name.toUpperCase()}`
  };
  M.convoys.push(convoy);
  S.stats.convoysDispatched = (S.stats.convoysDispatched || 0) + 1;
  if (G.addLog) G.addLog('C2', `${convoy.mode} DISPATCHED // ${convoy.label} // ${plan.vehicles.map(v => `${v.count}×${vehicleDef(v.key).short}`).join(' + ')} // ETA ${eta.hours}H // FUEL -${fuel}`, { cityId: target.id });
  if (G.addAlert) G.addAlert('convoy', `${convoy.mode} EN ROUTE // ${convoy.label} // ETA ${eta.hours}H`, { ttlMs: 7000 });
  // Tactile dispatch: radio squelch + map/CCTV ping when the convoy or airlift physically departs.
  if (G.audio && G.audio.squelch) G.audio.squelch();
  else if (G.audio && G.audio.radio) G.audio.radio();
  if (G.addEffect) G.addEffect(fromCityId, 'ping');
  return { ok: true, message: `${convoy.mode} DISPATCHED // ${convoy.label} // ETA ${eta.hours}H`, kind: 'c' };
}

// Recall a convoy in transit: staged troops and vehicles return to the origin base, fuel is not recovered.
export function abortConvoy(G, S, id) {
  const M = S && S.military;
  if (!M || !Array.isArray(M.convoys)) return { ok: false, message: 'NO CONVOYS IN TRANSIT' };
  const idx = M.convoys.findIndex(cv => String(cv.id) === String(id));
  if (idx < 0) return { ok: false, message: 'CONVOY NOT FOUND' };
  const cv = M.convoys.splice(idx, 1)[0];
  const st = stateOf(S, cv.fromStateId) || (M.states && M.states[0]) || null;
  if (st) {
    for (const [k, n] of Object.entries(cv.troops || {})) st.staged.troops[k] = (st.staged.troops[k] || 0) + n;
    for (const v of cv.vehicles || []) st.staged.vehicles[v.key] = (st.staged.vehicles[v.key] || 0) + v.count;
  }
  S.stats.convoysAborted = (S.stats.convoysAborted || 0) + 1;
  if (G.addLog) G.addLog('C2', `${cv.mode} RECALLED // ${cv.label} // TROOPS RETURNED TO ${st ? st.name.toUpperCase() : 'BASE'} // FUEL NOT RECOVERED`, {});
  if (G.addAlert) G.addAlert('convoy', `${cv.mode} RECALLED // ${cv.label}`, { ttlMs: 6000 });
  if (G.audio && G.audio.relay) G.audio.relay();
  return { ok: true, message: `${cv.mode} RECALLED // ${cv.label} // ASSETS RETURNED TO BASE`, kind: 'warn' };
}

/* ── ticks (fixed simulation interval) ───────────────────────────── */

export function tick(G, S, hooks = {}) {
  const M = S && S.military;
  if (!M || !S.started || S.ended) return;
  let changed = false;
  // 1. Orders: bases, training, vehicle manufacturing.
  for (let i = M.orders.length - 1; i >= 0; i--) {
    const o = M.orders[i];
    if (S.simHours + 1e-9 < o.doneH) continue;
    M.orders.splice(i, 1);
    const st = stateOf(S, o.stateId);
    if (!st) continue;
    changed = true;
    if (o.kind === 'facility') {
      st.facilities[o.key] = { builtH: r2(S.simHours), hp: 100 };
      S.stats.basesBuilt = (S.stats.basesBuilt || 0) + 1;
      const def = FACILITIES[o.key];
      if (G.addLog) G.addLog('GOV', `BASE ONLINE // ${def ? def.name : o.name} // ${st.name.toUpperCase()} // ${def ? def.troopSlots : 0} TROOP SLOTS / ${def ? def.vehicleBays : 0} VEHICLE BAYS`, {});
      if (G.addAlert) G.addAlert('gov', `BASE ONLINE // ${def ? def.short : o.name} // ${st.name.toUpperCase()}`, { ttlMs: 7000 });
      if (G.audio && G.audio.ledgerTick) G.audio.ledgerTick();
    } else if (o.kind === 'repair') {
      const f = st.facilities[o.key];
      if (f) f.hp = 100;
      S.stats.basesRepaired = (S.stats.basesRepaired || 0) + 1;
      const def = FACILITIES[o.key];
      if (G.addLog) G.addLog('C2', `BASE REPAIRED // ${def ? def.short : o.name} // ${st.name.toUpperCase()} // INTEGRITY 100%`, {});
      if (G.addAlert) G.addAlert('gov', `REPAIR COMPLETE // ${def ? def.short : o.name} // ${st.name.toUpperCase()} RESTORED`, { ttlMs: 6500 });
      if (G.audio && G.audio.ledgerTick) G.audio.ledgerTick();
    } else if (o.kind === 'troop') {
      st.staged.troops[o.key] = (st.staged.troops[o.key] || 0) + 1;
      S.forces.units[o.key] = (S.forces.units[o.key] || 0) + 1;
      S.stats.troopsTrained = (S.stats.troopsTrained || 0) + 1;
      const def = troopDef(o.key);
      if (G.addLog) G.addLog('C2', `TRAINING COMPLETE // ${def ? def.name : o.name} STAGED AT ${st.name.toUpperCase()} // READY FOR DISPATCH`, {});
      if (G.addAlert) G.addAlert('convoy', `TRAINING COMPLETE // ${def ? def.short : o.name} // ${st.name.toUpperCase()} READY`, { ttlMs: 6000 });
      if (G.audio && G.audio.ledgerTick) G.audio.ledgerTick();
    } else if (o.kind === 'vehicle') {
      st.staged.vehicles[o.key] = (st.staged.vehicles[o.key] || 0) + 1;
      S.stats.vehiclesBuilt = (S.stats.vehiclesBuilt || 0) + 1;
      const def = vehicleDef(o.key);
      if (G.addLog) G.addLog('C2', `VEHICLE DELIVERED // ${def ? def.name : o.name} // ${st.name.toUpperCase()} MOTOR POOL`, {});
      if (G.addAlert) G.addAlert('convoy', `VEHICLE READY // ${def ? def.short : o.name} // ${st.name.toUpperCase()}`, { ttlMs: 6000 });
      if (G.audio && G.audio.ledgerTick) G.audio.ledgerTick();
    }
  }
  // 2. Convoys / airlift arrivals.
  for (let i = M.convoys.length - 1; i >= 0; i--) {
    const cv = M.convoys[i];
    if (S.simHours + 1e-9 < cv.arriveH) continue;
    M.convoys.splice(i, 1);
    changed = true;
    const target = S.byId ? S.byId.get(cv.toCityId) : null;
    const g = garrisonOf(S, cv.toCityId);
    for (const [k, n] of Object.entries(cv.troops || {})) g.troops[k] = (g.troops[k] || 0) + n;
    for (const v of cv.vehicles || []) g.vehicles[v.key] = (g.vehicles[v.key] || 0) + v.count;
    S.stats.convoysArrived = (S.stats.convoysArrived || 0) + 1;
    const tName = target ? target.name.toUpperCase() : cv.toCityId.toUpperCase();
    if (G.addLog) G.addLog('C2', `${cv.mode} ARRIVED // ${cv.label} // ${cv.personnel} TROOPS + ${cv.vehicles.reduce((a, v) => a + v.count, 0)} VEHICLES ON STATION IN ${tName}`, { cityId: cv.toCityId });
    if (G.addAlert) G.addAlert('convoy', `${cv.mode} ARRIVED // ${tName} // GARRISON ON STATION`, { ttlMs: 8000 });
    if (G.audio && G.audio.confirm) G.audio.confirm();
    if (G.audio && G.audio.ledgerTick) G.audio.ledgerTick();
    if (G.addEffect) G.addEffect(cv.toCityId, 'ping');
  }
  if (changed && hooks.refresh) hooks.refresh();
}

// Daily facility wear: riots, collapse and heavy infection damage or destroy bases in the state.
export function dayTick(G, S, dayNumber) {
  const M = ensure(S);
  if (!M) return;
  let changed = false;
  for (const st of Object.values(M.states)) {
    if (st.country !== S.nation.key) continue;
    let damage = 0, calm = true;
    for (const cid of st.cities || []) {
      const c = S.byId ? S.byId.get(cid) : null;
      if (!c) continue;
      if (c.collapsed) { damage += 35; calm = false; }
      else if (c.revolt) { damage += 14; calm = false; }
      else if (c.infected / c.pop > 0.25) { damage += 12; calm = false; }
      else if (c.infected / c.pop > 0.08) { damage += 4; calm = false; }
    }
    for (const t of FACILITY_ORDER) {
      const f = st.facilities[t];
      if (!f) continue;
      if (damage > 0) {
        const before = f.hp;
        f.hp = Math.max(0, f.hp - damage);
        if (f.hp <= 0) {
          st.facilities[t] = null;
          if (G.addLog) G.addLog('C2', `BASE OVERRUN // ${FACILITIES[t].name} LOST IN ${st.name.toUpperCase()} // REBUILD REQUIRED`, {});
          if (G.addAlert) G.addAlert('convoy', `BASE OVERRUN // ${FACILITIES[t].short} LOST IN ${st.name.toUpperCase()}`, { ttlMs: 9000 });
        } else if (before > f.hp) {
          if (G.addLog) G.addLog('C2', `BASE DAMAGED // ${FACILITIES[t].short} // ${st.name.toUpperCase()} // INTEGRITY ${Math.round(f.hp)}%`, {});
        }
        changed = true;
      } else if (calm && f.hp < 100) {
        f.hp = Math.min(100, f.hp + 3);
        changed = true;
      }
    }
  }
  if (changed) {
    // nothing else needed: upkeep recalculates in the daily budget using facilityUpkeep(S)
  }
}

/* ── summary for UI ───────────────────────────────────────────────── */

export function summary(S) {
  const M = ensure(S);
  const empty = {
    states: [], bases: 0, stagedTroops: 0, stagedVehicles: 0, deployedTroops: 0, deployedVehicles: 0,
    orders: 0, convoys: 0, convoyTroops: 0, upkeep: 0, slots: 0, usedSlots: 0, bays: 0, usedBays: 0
  };
  if (!M) return empty;
  let bases = 0, stagedTroops = 0, stagedVehicles = 0, slots = 0, usedSlots = 0, bays = 0, usedBays = 0;
  const states = [];
  for (const st of Object.values(M.states)) {
    for (const t of FACILITY_ORDER) {
      const f = st.facilities[t];
      if (f && f.hp > 0) { bases++; slots += FACILITIES[t].troopSlots; bays += FACILITIES[t].vehicleBays; }
    }
    let stTroops = 0, stVeh = 0;
    for (const k of TROOP_ORDER) stTroops += st.staged.troops[k] || 0;
    for (const k of VEHICLE_ORDER) stVeh += st.staged.vehicles[k] || 0;
    stagedTroops += stTroops; stagedVehicles += stVeh;
    states.push({ state: st, troops: stTroops, vehicles: stVeh });
  }
  const cap = M.orders.filter(o => o.kind === 'troop').length;
  const capV = M.orders.filter(o => o.kind === 'vehicle').length;
  const M2 = { ...empty };
  let deployedTroops = 0, deployedVehicles = 0;
  for (const g of Object.values(M.garrison)) {
    for (const k of TROOP_ORDER) deployedTroops += g.troops[k] || 0;
    for (const k of VEHICLE_ORDER) deployedVehicles += g.vehicles[k] || 0;
  }
  return {
    ...M2,
    states, bases,
    stagedTroops, stagedVehicles, deployedTroops, deployedVehicles,
    orders: M.orders.length, convoys: M.convoys.length,
    convoyTroops: M.convoys.reduce((a, c) => a + (c.personnel || 0), 0),
    upkeep: facilityUpkeep(S),
    slots, usedSlots: usedSlots + stagedTroops + cap, bays, usedBays: usedBays + stagedVehicles + capV
  };
}

export function etaText(hours) {
  const h = Math.max(0, hours);
  if (h >= 24) return `${Math.floor(h / 24)}D ${Math.round(h % 24)}H`;
  if (h >= 1) {
    let hh = Math.floor(h), mm = Math.round((h - hh) * 60);
    if (mm >= 60) { hh += 1; mm = 0; }
    if (hh >= 24) return '1D 0H';
    return `${hh}H ${mm}M`;
  }
  return `${Math.max(1, Math.round(h * 60))}M`;
}
