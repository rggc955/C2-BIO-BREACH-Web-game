// GLOBAL C2 // static scenario data

export const CITY_DEFS = [
  // North America
  ['new-york', 'New York', 'United States of America', 'NORTH AMERICA', 40.7128, -74.006, 18.8],
  ['los-angeles', 'Los Angeles', 'United States of America', 'NORTH AMERICA', 34.0522, -118.2437, 12.5],
  ['chicago', 'Chicago', 'United States of America', 'NORTH AMERICA', 41.8781, -87.6298, 8.9],
  ['toronto', 'Toronto', 'Canada', 'NORTH AMERICA', 43.6532, -79.3832, 6.4],
  ['mexico-city', 'Mexico City', 'Mexico', 'NORTH AMERICA', 19.4326, -99.1332, 22.3],
  ['miami', 'Miami', 'United States of America', 'NORTH AMERICA', 25.7617, -80.1918, 6.1],
  ['houston', 'Houston', 'United States of America', 'NORTH AMERICA', 29.7604, -95.3698, 7.1],
  ['vancouver', 'Vancouver', 'Canada', 'NORTH AMERICA', 49.2827, -123.1207, 2.6],
  ['san-francisco', 'San Francisco', 'United States of America', 'NORTH AMERICA', 37.7749, -122.4194, 4.6],
  ['washington', 'Washington', 'United States of America', 'NORTH AMERICA', 38.9072, -77.0369, 5.4],
  ['atlanta', 'Atlanta', 'United States of America', 'NORTH AMERICA', 33.749, -84.388, 6.1],
  ['honolulu', 'Honolulu', 'United States of America', 'NORTH AMERICA', 21.3069, -157.8583, 1.0],
  ['anchorage', 'Anchorage', 'United States of America', 'NORTH AMERICA', 61.2181, -149.9003, 0.4],
  // South America
  ['bogota', 'Bogota', 'Colombia', 'SOUTH AMERICA', 4.711, -74.0721, 11.3],
  ['lima', 'Lima', 'Peru', 'SOUTH AMERICA', -12.0464, -77.0428, 10.7],
  ['sao-paulo', 'Sao Paulo', 'Brazil', 'SOUTH AMERICA', -23.5505, -46.6333, 22.4],
  ['rio-de-janeiro', 'Rio de Janeiro', 'Brazil', 'SOUTH AMERICA', -22.9068, -43.1729, 13.6],
  ['buenos-aires', 'Buenos Aires', 'Argentina', 'SOUTH AMERICA', -34.6037, -58.3816, 15.4],
  ['santiago', 'Santiago', 'Chile', 'SOUTH AMERICA', -33.4489, -70.6693, 6.8],
  ['caracas', 'Caracas', 'Venezuela', 'SOUTH AMERICA', 10.4806, -66.9036, 5.0],
  // Europe
  ['london', 'London', 'United Kingdom', 'EUROPE', 51.5072, -0.1276, 14.8],
  ['paris', 'Paris', 'France', 'EUROPE', 48.8566, 2.3522, 14.5],
  ['berlin', 'Berlin', 'Germany', 'EUROPE', 52.52, 13.405, 4.7],
  ['madrid', 'Madrid', 'Spain', 'EUROPE', 40.4168, -3.7038, 6.7],
  ['rome', 'Rome', 'Italy', 'EUROPE', 41.9028, 12.4964, 4.3],
  ['moscow', 'Moscow', 'Russia', 'EUROPE', 55.7558, 37.6173, 12.6],
  ['istanbul', 'Istanbul', 'Turkey', 'EUROPE', 41.0082, 28.9784, 15.8],
  ['amsterdam', 'Amsterdam', 'Netherlands', 'EUROPE', 52.3676, 4.9041, 2.5],
  ['brussels', 'Brussels', 'Belgium', 'EUROPE', 50.8503, 4.3517, 2.1],
  ['stockholm', 'Stockholm', 'Sweden', 'EUROPE', 59.3293, 18.0686, 2.4],
  ['warsaw', 'Warsaw', 'Poland', 'EUROPE', 52.2297, 21.0122, 3.1],
  ['kyiv', 'Kyiv', 'Ukraine', 'EUROPE', 50.4501, 30.5234, 3.0],
  ['zurich', 'Zurich', 'Switzerland', 'EUROPE', 47.3769, 8.5417, 1.4],
  ['lisbon', 'Lisbon', 'Portugal', 'EUROPE', 38.7223, -9.1393, 2.9],
  ['athens', 'Athens', 'Greece', 'EUROPE', 37.9838, 23.7275, 3.6],
  ['geneva', 'Geneva', 'Switzerland', 'EUROPE', 46.2044, 6.1432, 2.1],
  ['reykjavik', 'Reykjavik', 'Iceland', 'EUROPE', 64.1466, -21.9426, 0.2],
  // Africa
  ['cairo', 'Cairo', 'Egypt', 'AFRICA', 30.0444, 31.2357, 21.3],
  ['lagos', 'Lagos', 'Nigeria', 'AFRICA', 6.5244, 3.3792, 15.9],
  ['nairobi', 'Nairobi', 'Kenya', 'AFRICA', -1.2921, 36.8219, 5.1],
  ['johannesburg', 'Johannesburg', 'South Africa', 'AFRICA', -26.2041, 28.0473, 6.2],
  ['cape-town', 'Cape Town', 'South Africa', 'AFRICA', -33.9249, 18.4241, 4.7],
  ['casablanca', 'Casablanca', 'Morocco', 'AFRICA', 33.5731, -7.5898, 3.8],
  ['addis-ababa', 'Addis Ababa', 'Ethiopia', 'AFRICA', 8.9806, 38.7578, 5.2],
  ['kinshasa', 'Kinshasa', 'Dem. Rep. Congo', 'AFRICA', -4.4419, 15.2663, 15.6],
  ['algiers', 'Algiers', 'Algeria', 'AFRICA', 36.7538, 3.0588, 3.9],
  ['dakar', 'Dakar', 'Senegal', 'AFRICA', 14.7167, -17.4467, 3.3],
  // Asia
  ['tokyo', 'Tokyo', 'Japan', 'ASIA', 35.6895, 139.6917, 37.4],
  ['osaka', 'Osaka', 'Japan', 'ASIA', 34.6937, 135.5023, 19.0],
  ['seoul', 'Seoul', 'South Korea', 'ASIA', 37.5665, 126.978, 25.5],
  ['beijing', 'Beijing', 'China', 'ASIA', 39.9042, 116.4074, 21.9],
  ['shanghai', 'Shanghai', 'China', 'ASIA', 31.2304, 121.4737, 28.5],
  ['hong-kong', 'Hong Kong', 'China', 'ASIA', 22.3193, 114.1694, 7.5],
  ['guangzhou', 'Guangzhou', 'China', 'ASIA', 23.1291, 113.2644, 14.5],
  ['shenzhen', 'Shenzhen', 'China', 'ASIA', 22.5431, 114.0579, 12.6],
  ['chengdu', 'Chengdu', 'China', 'ASIA', 30.5728, 104.0665, 16.0],
  ['delhi', 'Delhi', 'India', 'ASIA', 28.6139, 77.209, 32.9],
  ['mumbai', 'Mumbai', 'India', 'ASIA', 19.076, 72.8777, 21.3],
  ['bengaluru', 'Bengaluru', 'India', 'ASIA', 12.9716, 77.5946, 13.6],
  ['kolkata', 'Kolkata', 'India', 'ASIA', 22.5726, 88.3639, 15.3],
  ['karachi', 'Karachi', 'Pakistan', 'ASIA', 24.8607, 67.0011, 17.2],
  ['dhaka', 'Dhaka', 'Bangladesh', 'ASIA', 23.8103, 90.4125, 23.2],
  ['bangkok', 'Bangkok', 'Thailand', 'ASIA', 13.7563, 100.5018, 11.2],
  ['hanoi', 'Hanoi', 'Vietnam', 'ASIA', 21.0278, 105.8342, 8.4],
  ['ho-chi-minh', 'Ho Chi Minh City', 'Vietnam', 'ASIA', 10.8231, 106.6297, 9.3],
  ['singapore', 'Singapore', 'Singapore', 'ASIA', 1.3521, 103.8198, 6.0],
  ['jakarta', 'Jakarta', 'Indonesia', 'ASIA', -6.2088, 106.8456, 11.2],
  ['manila', 'Manila', 'Philippines', 'ASIA', 14.5995, 120.9842, 14.4],
  ['kuala-lumpur', 'Kuala Lumpur', 'Malaysia', 'ASIA', 3.139, 101.6869, 8.6],
  ['taipei', 'Taipei', 'Taiwan', 'ASIA', 25.033, 121.5654, 7.4],
  ['tehran', 'Tehran', 'Iran', 'MIDDLE EAST', 35.6892, 51.389, 9.5],
  ['baghdad', 'Baghdad', 'Iraq', 'MIDDLE EAST', 33.3152, 44.3661, 7.5],
  ['riyadh', 'Riyadh', 'Saudi Arabia', 'MIDDLE EAST', 24.7136, 46.6753, 7.7],
  ['dubai', 'Dubai', 'United Arab Emirates', 'MIDDLE EAST', 25.2048, 55.2708, 3.6],
  ['tel-aviv', 'Tel Aviv', 'Israel', 'MIDDLE EAST', 32.0853, 34.7818, 4.2],
  ['almaty', 'Almaty', 'Kazakhstan', 'ASIA', 43.2551, 76.8897, 2.1],
  ['novosibirsk', 'Novosibirsk', 'Russia', 'ASIA', 55.0302, 82.9204, 1.6],
  ['vladivostok', 'Vladivostok', 'Russia', 'ASIA', 43.1155, 131.8869, 0.6],
  // Oceania
  ['sydney', 'Sydney', 'Australia', 'OCEANIA', -33.8688, 151.2093, 5.3],
  ['melbourne', 'Melbourne', 'Australia', 'OCEANIA', -37.8136, 144.9631, 5.2],
  ['brisbane', 'Brisbane', 'Australia', 'OCEANIA', -27.4698, 153.0251, 2.6],
  ['perth', 'Perth', 'Australia', 'OCEANIA', -31.9505, 115.8605, 2.2],
  ['auckland', 'Auckland', 'New Zealand', 'OCEANIA', -36.8485, 174.7633, 1.7]
];

export const LAB_HUBS = ['san-francisco', 'london', 'zurich', 'singapore', 'tokyo', 'sao-paulo'];
export const WHO_BASES = ['atlanta', 'geneva', 'nairobi'];

export const TIER0 = new Set([
  'new-york', 'los-angeles', 'mexico-city', 'sao-paulo', 'buenos-aires',
  'london', 'paris', 'istanbul', 'moscow', 'cairo', 'lagos', 'kinshasa',
  'beijing', 'shanghai', 'tokyo', 'seoul', 'delhi', 'mumbai', 'dhaka',
  'karachi', 'jakarta', 'manila', 'bangkok', 'hong-kong'
]);

export const PATHOGEN_UPGRADES = [
  { key: 'spore', name: 'SPORE DURATION', desc: 'TRANSIT SURVIVAL +13%', max: 4, costs: [10, 16, 26, 38] },
  { key: 'vector', name: 'VECTOR MULTIPLICATION', desc: 'LOCAL SPREAD +20%', max: 4, costs: [12, 18, 28, 42] },
  { key: 'stealth', name: 'ANTIGEN STEALTH', desc: 'CURE RESISTANCE +8%', max: 4, costs: [14, 22, 34, 50] },
  { key: 'necrosis', name: 'HEMORRHAGIC NECROSIS', desc: 'STABILITY DAMAGE +22%', max: 4, costs: [16, 24, 38, 56] }
];

// Legacy AI C2 Director doctrines. Human C2 Directors research the C2_TECH tree below;
// the AI opposition keeps buying these so Pathogen-role balance stays intact.
export const C2_UPGRADES = [
  { key: 'airlift', name: 'WHO RAPID AIRLIFT', desc: 'RESPONSE SPEED +15%', max: 3, costs: [50, 80, 120] },
  { key: 'fobScreen', name: 'FOB SCREENING', desc: 'BORDER SCREENING +9%', max: 3, costs: [45, 75, 110] },
  { key: 'mrna', name: 'mRNA SYNTHESIS', desc: 'CURE RATE +35%', max: 4, costs: [45, 70, 100, 145] }
];

// Branch codes for the C2 Director tech tree UI.
export const C2_BRANCHES = [
  { key: 'med', code: 'B1', name: 'MEDICAL & CURE OPS', accent: '#63c7a0' },
  { key: 'mil', code: 'B2', name: 'MILITARY & CONTAINMENT', accent: '#e0a850' },
  { key: 'gov', code: 'B3', name: 'GOVERNMENT, INTEL & ECONOMY', accent: '#7fb6e0' }
];

// Full C2 Director Tech Tree: 3 branches x 4 tiers. Each node requires the previous tier in its branch.
export const C2_TECH = [
  // ── BRANCH 1 — MEDICAL & CURE OPS ──
  { key: 'pcr', branch: 'med', tier: 1, name: 'RAPID PCR & THERMAL SCREENING', desc: 'FOG OF WAR DETECTION THRESHOLD -50% // WHO RESPONDS AT 1%', cost: 60, requires: null },
  { key: 'icu', branch: 'med', tier: 2, name: 'MOBILE ICU & FIELD ANTIVIRALS', desc: 'PASSIVE INFECTED RECOVERY IN FOB CITIES ×2', cost: 90, requires: 'pcr' },
  { key: 'mab', branch: 'med', tier: 3, name: 'MONOCLONAL ANTIBODY ROLLOUT', desc: 'UNLOCKS DEPLOY VACCINE DOSE // WIPES OUT 50% OF CASES', cost: 140, requires: 'icu' },
  { key: 'mrnaGlobal', branch: 'med', tier: 4, name: 'GLOBAL mRNA MASS SYNTHESIS', desc: 'GLOBAL CURE % SPEED +120%', cost: 190, requires: 'mab' },
  // ── BRANCH 2 — MILITARY & CONTAINMENT ──
  { key: 'walls', branch: 'mil', tier: 1, name: 'REINFORCED PERIMETER WALLS', desc: 'FOB QUARANTINE STRENGTH ×2 AGAINST BORDER BREACHES', cost: 55, requires: null },
  { key: 'guard', branch: 'mil', tier: 2, name: 'NATIONAL GUARD MOBILIZATION', desc: 'CITIES AUTO-SUPPRESS INFECTION // MILITIA KILLS ×2', cost: 85, requires: 'walls' },
  { key: 'drones', branch: 'mil', tier: 3, name: 'PRECISION DRONE & JET SORTIES', desc: 'AIR FORCE COOLDOWNS -40% // STRIKE ACCURACY +10%', cost: 130, requires: 'guard' },
  { key: 'orbital', branch: 'mil', tier: 4, name: 'ORBITAL CBRN CLEANSE GRID', desc: 'UNLOCKS LOW-COLLATERAL PRECISION ORBITAL CLEANSE STRIKE', cost: 220, requires: 'drones' },
  // ── BRANCH 3 — GOVERNMENT, INTEL & ECONOMY ──
  { key: 'satRecon', branch: 'gov', tier: 1, name: 'SATELLITE RECON NETWORK', desc: 'REVEALS OUTBREAKS ACROSS ENTIRE CONTINENTS', cost: 65, requires: null },
  { key: 'stimulus', branch: 'gov', tier: 2, name: 'EMERGENCY STIMULUS & RATIONING', desc: 'MORALE LOSS FROM LOCKDOWNS AND CURFEWS -50%', cost: 90, requires: 'satRecon' },
  { key: 'industry', branch: 'gov', tier: 3, name: 'WARTIME INDUSTRIAL MOBILIZATION', desc: 'LOYAL CITY GDP FUNDING +45% // FOB UPKEEP -30%', cost: 140, requires: 'stimulus' },
  { key: 'bunker', branch: 'gov', tier: 4, name: 'CONTINUITY OF GOVERNMENT BUNKER', desc: 'MAIN HQ CANNOT FALL // LOYAL NATIONS NEVER COLLAPSE', cost: 180, requires: 'industry' }
];

// Regional governors: autonomous executives who enforce local barricades and request emergency aid.
export const GOVERNOR_DEFS = [
  { region: 'NORTH AMERICA', name: 'GOV. M. CALLOWAY' },
  { region: 'SOUTH AMERICA', name: 'GOV. L. ORTEGA' },
  { region: 'EUROPE', name: 'GOV. A. LINDQVIST' },
  { region: 'AFRICA', name: 'GOV. K. MENSAH' },
  { region: 'ASIA', name: 'GOV. R. TANAKA' },
  { region: 'MIDDLE EAST', name: 'GOV. S. AL-RAHIM' },
  { region: 'OCEANIA', name: 'GOV. E. WHITLOCK' }
];

// Air corridors (city id pairs)
export const ROUTES_AIR = [
  // Transatlantic + Americas
  ['new-york', 'london'], ['new-york', 'paris'], ['new-york', 'los-angeles'], ['new-york', 'chicago'],
  ['new-york', 'toronto'], ['new-york', 'miami'], ['new-york', 'mexico-city'], ['new-york', 'sao-paulo'],
  ['new-york', 'reykjavik'], ['washington', 'london'], ['chicago', 'toronto'], ['chicago', 'los-angeles'],
  ['chicago', 'san-francisco'], ['chicago', 'houston'], ['chicago', 'vancouver'], ['los-angeles', 'san-francisco'],
  ['los-angeles', 'houston'], ['los-angeles', 'honolulu'], ['los-angeles', 'mexico-city'], ['los-angeles', 'vancouver'],
  ['san-francisco', 'honolulu'], ['san-francisco', 'vancouver'], ['san-francisco', 'tokyo'], ['honolulu', 'anchorage'],
  ['vancouver', 'anchorage'], ['houston', 'mexico-city'], ['houston', 'miami'], ['miami', 'mexico-city'],
  ['miami', 'bogota'], ['miami', 'caracas'], ['miami', 'sao-paulo'], ['miami', 'lima'],
  ['mexico-city', 'bogota'], ['mexico-city', 'lima'], ['bogota', 'caracas'], ['bogota', 'lima'],
  ['bogota', 'sao-paulo'], ['lima', 'santiago'], ['lima', 'buenos-aires'], ['lima', 'sao-paulo'],
  ['santiago', 'buenos-aires'], ['santiago', 'sao-paulo'], ['buenos-aires', 'sao-paulo'], ['buenos-aires', 'rio-de-janeiro'],
  ['sao-paulo', 'rio-de-janeiro'], ['sao-paulo', 'johannesburg'],
  // Europe
  ['london', 'paris'], ['london', 'berlin'], ['london', 'madrid'], ['london', 'rome'], ['london', 'amsterdam'],
  ['london', 'dubai'], ['london', 'lagos'], ['london', 'johannesburg'], ['london', 'singapore'], ['london', 'hong-kong'],
  ['london', 'toronto'], ['london', 'lisbon'], ['london', 'warsaw'], ['london', 'reykjavik'],
  ['paris', 'algiers'], ['paris', 'dakar'], ['paris', 'casablanca'], ['paris', 'berlin'], ['paris', 'rome'],
  ['paris', 'madrid'], ['paris', 'istanbul'], ['paris', 'sao-paulo'], ['paris', 'new-york'],
  ['madrid', 'sao-paulo'], ['madrid', 'buenos-aires'], ['madrid', 'casablanca'], ['madrid', 'lisbon'],
  ['lisbon', 'sao-paulo'], ['lisbon', 'dakar'], ['rome', 'cairo'], ['rome', 'athens'], ['rome', 'istanbul'],
  ['berlin', 'moscow'], ['berlin', 'istanbul'], ['berlin', 'stockholm'], ['berlin', 'warsaw'], ['berlin', 'zurich'],
  ['zurich', 'london'], ['zurich', 'new-york'], ['zurich', 'singapore'], ['zurich', 'dubai'], ['zurich', 'sao-paulo'],
  ['zurich', 'johannesburg'], ['amsterdam', 'new-york'], ['amsterdam', 'jakarta'], ['amsterdam', 'lagos'],
  ['brussels', 'kinshasa'], ['brussels', 'new-york'], ['stockholm', 'reykjavik'], ['stockholm', 'moscow'],
  ['warsaw', 'kyiv'], ['kyiv', 'istanbul'], ['athens', 'istanbul'], ['athens', 'cairo'],
  ['moscow', 'beijing'], ['moscow', 'almaty'], ['moscow', 'tehran'], ['moscow', 'delhi'], ['moscow', 'novosibirsk'],
  ['moscow', 'istanbul'], ['novosibirsk', 'vladivostok'], ['novosibirsk', 'almaty'],
  // Middle East + Africa
  ['istanbul', 'cairo'], ['istanbul', 'dubai'], ['istanbul', 'tehran'], ['istanbul', 'tel-aviv'],
  ['cairo', 'riyadh'], ['cairo', 'dubai'], ['cairo', 'nairobi'], ['cairo', 'lagos'], ['cairo', 'johannesburg'],
  ['cairo', 'baghdad'], ['casablanca', 'lagos'], ['casablanca', 'dakar'], ['casablanca', 'algiers'],
  ['dakar', 'lagos'], ['lagos', 'nairobi'], ['lagos', 'kinshasa'], ['lagos', 'johannesburg'],
  ['nairobi', 'johannesburg'], ['nairobi', 'dubai'], ['nairobi', 'mumbai'], ['nairobi', 'addis-ababa'], ['nairobi', 'kinshasa'],
  ['addis-ababa', 'dubai'], ['addis-ababa', 'johannesburg'], ['kinshasa', 'johannesburg'], ['johannesburg', 'cape-town'],
  ['johannesburg', 'dubai'], ['dubai', 'mumbai'], ['dubai', 'delhi'], ['dubai', 'karachi'], ['dubai', 'singapore'],
  ['dubai', 'hong-kong'], ['dubai', 'shanghai'], ['dubai', 'riyadh'], ['dubai', 'tehran'], ['dubai', 'baghdad'],
  ['riyadh', 'delhi'], ['riyadh', 'karachi'], ['tehran', 'delhi'], ['tehran', 'baghdad'], ['tehran', 'mumbai'],
  // South + East Asia
  ['delhi', 'mumbai'], ['delhi', 'bengaluru'], ['delhi', 'kolkata'], ['mumbai', 'bengaluru'], ['mumbai', 'singapore'],
  ['mumbai', 'bangkok'], ['mumbai', 'karachi'], ['kolkata', 'bangkok'], ['kolkata', 'dhaka'], ['dhaka', 'bangkok'],
  ['dhaka', 'singapore'], ['karachi', 'mumbai'],
  ['beijing', 'shanghai'], ['beijing', 'tokyo'], ['beijing', 'seoul'], ['beijing', 'hong-kong'], ['beijing', 'chengdu'],
  ['beijing', 'singapore'], ['shanghai', 'tokyo'], ['shanghai', 'seoul'], ['shanghai', 'hong-kong'], ['shanghai', 'taipei'],
  ['shanghai', 'singapore'], ['shanghai', 'chengdu'], ['guangzhou', 'hong-kong'], ['guangzhou', 'shenzhen'],
  ['guangzhou', 'shanghai'], ['guangzhou', 'chengdu'], ['hong-kong', 'tokyo'], ['hong-kong', 'singapore'],
  ['hong-kong', 'taipei'], ['hong-kong', 'manila'], ['hong-kong', 'sydney'], ['hong-kong', 'bangkok'],
  ['taipei', 'tokyo'], ['taipei', 'singapore'], ['taipei', 'manila'], ['seoul', 'tokyo'], ['seoul', 'singapore'],
  ['tokyo', 'singapore'], ['tokyo', 'sydney'], ['tokyo', 'osaka'], ['tokyo', 'san-francisco'], ['tokyo', 'bangkok'],
  ['osaka', 'seoul'], ['osaka', 'tokyo'], ['osaka', 'shanghai'], ['bangkok', 'singapore'], ['bangkok', 'hanoi'],
  ['bangkok', 'ho-chi-minh'], ['bangkok', 'jakarta'], ['bangkok', 'manila'], ['bangkok', 'kuala-lumpur'],
  ['hanoi', 'hong-kong'], ['hanoi', 'guangzhou'], ['ho-chi-minh', 'singapore'], ['ho-chi-minh', 'manila'],
  ['ho-chi-minh', 'jakarta'], ['singapore', 'jakarta'], ['singapore', 'sydney'], ['singapore', 'perth'],
  ['singapore', 'kuala-lumpur'], ['singapore', 'melbourne'], ['kuala-lumpur', 'jakarta'], ['jakarta', 'sydney'],
  ['jakarta', 'perth'], ['jakarta', 'manila'], ['manila', 'sydney'], ['manila', 'singapore'],
  // Oceania
  ['sydney', 'melbourne'], ['sydney', 'brisbane'], ['sydney', 'auckland'], ['sydney', 'perth'],
  ['melbourne', 'perth'], ['melbourne', 'auckland'], ['brisbane', 'auckland']
];

// Maritime corridors (shown dashed; slower vector hazard)
export const ROUTES_SEA = [
  ['new-york', 'lisbon'], ['casablanca', 'miami'], ['sao-paulo', 'lagos'], ['cape-town', 'buenos-aires'],
  ['dakar', 'sao-paulo'], ['lisbon', 'rio-de-janeiro'], ['shanghai', 'singapore'], ['shanghai', 'sydney'],
  ['cape-town', 'perth']
];

// ── WOTZ ground forces: 4-operator strike squad, armory gear, rank ladder ──
export const SQUAD_RANKS = ['RECRUIT', 'SPECIALIST', 'SERGEANT', 'VETERAN'];
export const SQUAD_RANK_XP = [0, 3, 7, 12]; // field ops completed
export const SQUAD_DEFS = [
  { id: 'SQ-1', slot: 'rifleman', role: 'RIFLEMAN', weapon: 'rifle', desc: 'BALANCED RIFLEMAN // CLUSTER CLEAR +', callsigns: ['CPL. R. VANCE', 'SGT. D. OKORO', 'SPC. M. HALVERSEN'] },
  { id: 'SQ-2', slot: 'medic', role: 'COMBAT MEDIC', weapon: 'shotgun', desc: 'WOUND RECOVERY + // KEEPS SQUAD IN THE FIELD', callsigns: ['SGT. A. MERCER', 'CPL. N. IBARRA', 'SPC. T. LINDHOLM'] },
  { id: 'SQ-3', slot: 'gunner', role: 'HEAVY GUNNER', weapon: 'hmg', desc: 'SUPPRESSES HORDES // SOAKS CASUALTY RISK', callsigns: ['CPL. J. KOWALSKI', 'SGT. B. ADEYEMI', 'SPC. L. BRENNAN'] },
  { id: 'SQ-4', slot: 'sniper', role: 'RECON SNIPER', weapon: 'sniper', desc: 'OVERWATCH // EXTRA LIVE SAMPLES + VIP EXTRACT', callsigns: ['CPL. E. SATO', 'SGT. V. MOREAU', 'SPC. K. ABERNATHY'] }
];
export const ARMORY_GEAR = [
  { key: 'rifle', name: 'ASSAULT RIFLE', slot: 'rifleman', desc: 'RIFLEMAN PRIMARY // CLUSTER CLEAR RATE + PER TIER', costs: [30, 55, 90], max: 3 },
  { key: 'shotgun', name: 'COMBAT SHOTGUN', slot: 'medic', desc: 'MEDIC PRIMARY // WOUND RECOVERY TIME -12%/TIER', costs: [30, 55, 90], max: 3 },
  { key: 'hmg', name: 'HEAVY MG', slot: 'gunner', desc: 'GUNNER PRIMARY // KIA RISK -4%/TIER', costs: [40, 70, 110], max: 3 },
  { key: 'sniper', name: 'SNIPER RIFLE', slot: 'sniper', desc: 'SNIPER PRIMARY // +1 LIVE SAMPLE PER SWEEP // MK 3+ +1 MORE', costs: [35, 65, 100], max: 3 },
  { key: 'armor', name: 'BALLISTIC ARMOR', slot: 'all', desc: 'SQUAD ARMOR // CASUALTY RISK -8%/TIER // KIA ODDS -9%/TIER', costs: [45, 80, 125], max: 3 }
];
