// GLOBAL C2 // national command layer: slow-burn escalation, economy builder, power & water grids,
// global coalition & agencies, 4-tier forces, daily emergency broadcast.
// Pure logic. The engine passes itself (G) so this module imports no engine symbols.

import { CITY_DEFS } from './data.js?v=bc36';
import * as Mil from './military.js?v=bc36';
import * as AI from './ai.js?v=bc36';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const r2 = v => Math.round(v * 100) / 100;
const sum = arr => arr.reduce((a, b) => a + b, 0);

export const READINESS = ['ADVISORY', 'ELEVATED', 'SEVERE', 'BIO-CRITICAL', 'EXTINCTION EVENT'];
export const PHASE_NAMES = ['PHASE I // QUIET COUNTDOWN', 'PHASE II // DOMESTIC CLUSTERS', 'PHASE III // REGIONAL COLLAPSE', 'PHASE IV // GLOBAL THEATER WAR'];
export const PHASE_SPANS = ['DAYS 01-05', 'DAYS 06-14', 'DAYS 15-30', 'DAY 31+'];
export const PHASE_GROWTH = [0.70, 0.90, 1.00, 1.05];

/* ── difficulty tiers: one static rule set read inside the existing sim tick ── */

const pad2 = n => (n < 10 ? '0' + n : '' + n);

export const DIFFICULTY_ORDER = ['standby', 'standard', 'severe', 'blackout', 'nohope'];
export const DEFAULT_DIFFICULTY = 'standard';

// Every tier is a flat set of multipliers. No render work, no extra loops: the sim reads these values in place.
export const DIFFICULTY_CONFIG = {
  standby: {
    key: 'standby', tier: 1, name: 'STANDBY', sub: 'STORY / SANDBOX', tag: '[STANDBY]', ironman: false,
    blurb: 'Slow burn. Days 01-08 stay quiet. Income runs hot, the coalition wants in, and riots fade fast.',
    r0: 0.70, mutation: 0.65, preCrisisDays: 8, seedDays: [3, 6], jump: 0.75,
    swanRate: 0.5, swanBias: {}, hubs: 0.55, hubMax: 1, hubMult: 0.85, ghosts: 0.6, ghostMinDay: 6, ghostMax: 2, day1Spill: false,
    gdp: 1.25, gridDemand: 0.90, interest: 0.70, inflation: 0.80, supplyCascade: 0.85,
    sabotage: 0.60, waterContam: 0.60, damage: 0.80, nuclearRisk: 0.5,
    blackoutThresh: 0.92, stabFloor: 36, waterThresh: 0.88, pressFloor: 52, blackoutUnrest: 0.75,
    unrest: 0.70, riotDecay: 1.60, collapse: 0.80, lockdownPanic: 1.25, lockdownInf: 1.10, riotFloor: 0,
    foreignReport: 0.70, homeReport: 0.45, invite: 1.30, inviteBonus: 0.15, inviteNeed: 0.75, shareRel: 0, consentRel: 35,
    trustDrift: 0.50, defection: 0.55, exitAt: 20, hoard: 1.15, trustBase: 0,
    upkeep: 0.80, fuelDrain: 0.80, fuelProd: 1.10, equipUse: 0.85, equipProd: 1.10,
    squadRisk: 0.75, squadKill: 0.75, strikeMorale: 0.70, manpower: 1.50, manCost: 0.85, kiaMorale: 2, recruitCost: 0.80
  },
  standard: {
    key: 'standard', tier: 2, name: 'STANDARD', sub: 'INTENDED BALANCE', tag: '[STD]', ironman: false,
    blurb: 'Intended balance. Days 01-05 stay quiet, then the outbreak escalates into Phase II and III on its own.',
    r0: 1.00, mutation: 1.00, preCrisisDays: 5, seedDays: [2, 4], jump: 1.00,
    swanRate: 1, swanBias: {}, hubs: 1, hubMax: 2, hubMult: 1, ghosts: 1, ghostMinDay: 6, ghostMax: 3, day1Spill: false,
    gdp: 1.00, gridDemand: 1.00, interest: 1.00, inflation: 1.00, supplyCascade: 1.00,
    sabotage: 1.00, waterContam: 1.00, damage: 1.00, nuclearRisk: 1.00,
    blackoutThresh: 0.98, stabFloor: 42, waterThresh: 0.94, pressFloor: 58, blackoutUnrest: 1.00,
    unrest: 1.00, riotDecay: 1.00, collapse: 1.00, lockdownPanic: 1.00, lockdownInf: 1.00, riotFloor: 0,
    foreignReport: 1.00, homeReport: 1.00, invite: 1.00, inviteBonus: 0, inviteNeed: 1.00, shareRel: 55, consentRel: 55,
    trustDrift: 1.00, defection: 1.00, exitAt: 35, hoard: 1.00, trustBase: 0,
    upkeep: 1.00, fuelDrain: 1.00, fuelProd: 1.00, equipUse: 1.00, equipProd: 1.00,
    squadRisk: 1.00, squadKill: 1.00, strikeMorale: 1.00, manpower: 1.00, manCost: 1.00, kiaMorale: 3, recruitCost: 1.00
  },
  severe: {
    key: 'severe', tier: 3, name: 'SEVERE', sub: 'HARD', tag: '[SEVERE]', ironman: false,
    blurb: 'Aggressive strain. Faster mutations, earlier border jumps, less tax income, heavier grid load and stubborn foreign governments.',
    r0: 1.25, mutation: 1.30, preCrisisDays: 5, seedDays: [2, 4], jump: 1.30,
    swanRate: 1.25, swanBias: { airborne: 0.4, vaccineEscape: 0.3 }, hubs: 1.2, hubMax: 2, hubMult: 1, ghosts: 1.2, ghostMinDay: 6, ghostMax: 3, day1Spill: false,
    gdp: 0.85, gridDemand: 1.20, interest: 1.20, inflation: 1.15, supplyCascade: 1.15,
    sabotage: 1.25, waterContam: 1.20, damage: 1.10, nuclearRisk: 1.3,
    blackoutThresh: 1.00, stabFloor: 45, waterThresh: 0.98, pressFloor: 61, blackoutUnrest: 1.30,
    unrest: 1.25, riotDecay: 0.85, collapse: 1.15, lockdownPanic: 0.95, lockdownInf: 0.95, riotFloor: 0,
    foreignReport: 1.40, homeReport: 1.25, invite: 0.72, inviteBonus: -0.05, inviteNeed: 1.10, shareRel: 60, consentRel: 60,
    trustDrift: 1.15, defection: 1.2, exitAt: 40, hoard: 0.88, trustBase: 3,
    upkeep: 1.20, fuelDrain: 1.20, fuelProd: 0.95, equipUse: 1.05, equipProd: 0.95,
    squadRisk: 1.30, squadKill: 1.15, strikeMorale: 1.15, manpower: 0.90, manCost: 1.05, kiaMorale: 4, recruitCost: 1.10
  },
  blackout: {
    key: 'blackout', tier: 4, name: 'BLACKOUT', sub: 'BRUTAL / REALISTIC COLLAPSE', tag: '[BLACKOUT]', ironman: false,
    blurb: 'Realistic collapse. Black-swan mutations come often, grids are sabotaged during riots, and governments flip to martial law or fail early.',
    r0: 1.50, mutation: 1.60, preCrisisDays: 5, seedDays: [2, 4], jump: 1.45,
    swanRate: 2.0, swanBias: { airborne: 2.4, vaccineEscape: 2.4, coldchain: 2.4, neuro: 0.15 }, hubs: 1.5, hubMax: 3, hubMult: 1.1, ghosts: 1.4, ghostMinDay: 5, ghostMax: 3, day1Spill: false,
    gdp: 0.70, gridDemand: 1.25, interest: 1.50, inflation: 1.35, supplyCascade: 1.40,
    sabotage: 1.80, waterContam: 1.80, damage: 1.20, nuclearRisk: 1.7,
    blackoutThresh: 1.02, stabFloor: 48, waterThresh: 1.00, pressFloor: 63, blackoutUnrest: 1.60,
    unrest: 1.50, riotDecay: 0.70, collapse: 1.30, lockdownPanic: 0.75, lockdownInf: 0.75, riotFloor: 0,
    foreignReport: 1.70, homeReport: 1.40, invite: 0.55, inviteBonus: -0.08, inviteNeed: 1.20, shareRel: 64, consentRel: 64,
    trustDrift: 1.35, defection: 1.6, exitAt: 45, hoard: 0.72, trustBase: 8,
    upkeep: 1.35, fuelDrain: 1.35, fuelProd: 0.85, equipUse: 1.25, equipProd: 0.80,
    squadRisk: 1.45, squadKill: 1.25, strikeMorale: 1.50, manpower: 0.70, manCost: 1.15, kiaMorale: 5.5, recruitCost: 1.30
  },
  nohope: {
    key: 'nohope', tier: 5, name: 'NO HOPE', sub: 'IRONMAN / EXTINCTION', tag: '[NO HOPE]', ironman: true,
    blurb: 'Extinction protocol. Day 01 hides foreign spillover. Foreign ministries withhold data, grids fail when undefended, riots explode below 80% power or water. Ironman: one save slot, wiped at end.',
    r0: 1.85, mutation: 2.00, preCrisisDays: 5, seedDays: [3, 4], jump: 1.60,
    swanRate: 1.6, swanBias: { airborne: 1.0, vaccineEscape: 0.8, coldchain: 0.8 }, hubs: 2.0, hubMax: 3, hubMult: 1.2, ghosts: 2.0, ghostMinDay: 2, ghostMax: 4, day1Spill: true,
    gdp: 0.55, gridDemand: 1.30, interest: 1.80, inflation: 1.50, supplyCascade: 1.70,
    sabotage: 2.00, waterContam: 2.00, damage: 1.30, nuclearRisk: 2.6,
    blackoutThresh: 1.04, stabFloor: 52, waterThresh: 1.02, pressFloor: 66, blackoutUnrest: 1.80,
    unrest: 1.80, riotDecay: 0.50, collapse: 1.50, lockdownPanic: 0.65, lockdownInf: 0.65, riotFloor: 80,
    foreignReport: 2.40, homeReport: 1.40, invite: 0.40, inviteBonus: -0.10, inviteNeed: 1.35, shareRel: 68, consentRel: 68,
    trustDrift: 1.60, defection: 2.2, exitAt: 50, hoard: 0.45, trustBase: 14,
    upkeep: 1.50, fuelDrain: 1.50, fuelProd: 0.75, equipUse: 1.35, equipProd: 0.70,
    squadRisk: 1.60, squadKill: 1.40, strikeMorale: 1.80, manpower: 0.45, manCost: 1.30, kiaMorale: 8, recruitCost: 1.60
  }
};

export function normalizeDifficulty(key) {
  return typeof key === 'string' && DIFFICULTY_CONFIG[key] ? key : DEFAULT_DIFFICULTY;
}

// Accepts a state object (reads S.difficulty) or a tier key.
export function difficultyOf(S) {
  if (S && typeof S === 'object') return DIFFICULTY_CONFIG[normalizeDifficulty(S.difficulty)];
  return DIFFICULTY_CONFIG[normalizeDifficulty(S)];
}

export function phaseOfDay(day, S) {
  const d = Math.max(1, day || 1);
  const p1 = difficultyOf(S).preCrisisDays;
  if (d <= p1) return 1;
  if (d <= p1 + 9) return 2;
  if (d <= p1 + 25) return 3;
  return 4;
}

export function phaseSpanOf(S, phase) {
  const p1 = difficultyOf(S).preCrisisDays;
  if (phase <= 1) return `DAYS 01-${pad2(p1)}`;
  if (phase === 2) return `DAYS ${pad2(p1 + 1)}-${pad2(p1 + 9)}`;
  if (phase === 3) return `DAYS ${pad2(p1 + 10)}-${pad2(p1 + 25)}`;
  return `DAY ${pad2(p1 + 26)}+`;
}

export function threatOf(S) {
  if (!S) return READINESS[0];
  const phase = phaseOfDay(S.day || 1, S);
  const gp = (S.totalInfected || 0) / Math.max(0.001, S.totalPop || 1);
  const cc = (S.collapsedCountries && S.collapsedCountries.size ? S.collapsedCountries.size : 0) / Math.max(1, S.countryCount || 1);
  let idx = phase - 1;
  if (gp > 0.002) idx = Math.max(idx, 1);
  if (gp > 0.012 || cc > 0.08) idx = Math.max(idx, 2);
  if (gp > 0.05 || cc > 0.18) idx = Math.max(idx, 3);
  if (gp > 0.22 || cc > 0.34) idx = 4;
  return READINESS[clamp(idx, 0, 4)];
}

/* ── playable nations (home seat baselines) ──────────────────────── */

export const NATIONS = {
  'United States of America': {
    short: 'USA', seat: 'new-york', capital: 'WASHINGTON D.C.', region: 'NORTH AMERICA',
    blurb: 'Deep treasury, global air wing, polarized public.',
    treasury: 680, gdp: 920, industry: 88, health: 78, corruption: 20, trust: 62, clout: 94,
    powerM: 1.16, waterM: 1.12, tax: 22, rate: 4.5, baseGrowth: 2.1
  },
  'United Kingdom': {
    short: 'UK', seat: 'london', capital: 'LONDON', region: 'EUROPE',
    blurb: 'Strong health service, high diplomatic reach, thin grid reserve.',
    treasury: 260, gdp: 310, industry: 74, health: 86, corruption: 16, trust: 66, clout: 84,
    powerM: 1.10, waterM: 1.10, tax: 24, rate: 4.0, baseGrowth: 1.4
  },
  'Germany': {
    short: 'GER', seat: 'berlin', capital: 'BERLIN', region: 'EUROPE',
    blurb: 'Industrial machine, disciplined treasury, low corruption.',
    treasury: 250, gdp: 340, industry: 92, health: 82, corruption: 14, trust: 68, clout: 78,
    powerM: 1.12, waterM: 1.10, tax: 26, rate: 3.5, baseGrowth: 1.2
  },
  'France': {
    short: 'FRA', seat: 'paris', capital: 'PARIS', region: 'EUROPE',
    blurb: 'Nuclear grid surplus, centralised state, street unrest risk.',
    treasury: 220, gdp: 280, industry: 82, health: 88, corruption: 20, trust: 60, clout: 80,
    powerM: 1.32, waterM: 1.08, tax: 27, rate: 3.5, baseGrowth: 1.3
  },
  'Japan': {
    short: 'JPN', seat: 'tokyo', capital: 'TOKYO', region: 'ASIA',
    blurb: 'High-tech industry, excellent hospitals, imported fuel exposure.',
    treasury: 340, gdp: 420, industry: 90, health: 88, corruption: 15, trust: 70, clout: 80,
    powerM: 1.05, waterM: 1.08, tax: 23, rate: 2.0, baseGrowth: 1.0
  },
  'Brazil': {
    short: 'BRA', seat: 'sao-paulo', capital: 'BRASILIA', region: 'SOUTH AMERICA',
    blurb: 'Large population, uneven grid, heavy corruption drag.',
    treasury: 130, gdp: 190, industry: 62, health: 60, corruption: 48, trust: 42, clout: 54,
    powerM: 1.08, waterM: 1.04, tax: 25, rate: 9.5, baseGrowth: 1.8
  },
  'Nigeria': {
    short: 'NGA', seat: 'lagos', capital: 'ABUJA', region: 'AFRICA',
    blurb: 'Fast growth, fragile power and water, low trust. Hard mode.',
    treasury: 38, gdp: 62, industry: 40, health: 34, corruption: 62, trust: 34, clout: 38,
    powerM: 0.86, waterM: 0.80, tax: 18, rate: 11.0, baseGrowth: 2.6
  },
  'India': {
    short: 'IND', seat: 'delhi', capital: 'NEW DELHI', region: 'ASIA',
    blurb: 'Huge urban base, strong growth, stressed water and hospitals.',
    treasury: 180, gdp: 360, industry: 68, health: 48, corruption: 46, trust: 52, clout: 62,
    powerM: 0.90, waterM: 0.86, tax: 24, rate: 6.0, baseGrowth: 2.8
  },
  'South Korea': {
    short: 'KOR', seat: 'seoul', capital: 'SEOUL', region: 'ASIA',
    blurb: 'Dense capital, advanced industry and testing capacity.',
    treasury: 150, gdp: 210, industry: 90, health: 84, corruption: 22, trust: 58, clout: 64,
    powerM: 1.08, waterM: 1.10, tax: 22, rate: 3.0, baseGrowth: 1.8
  },
  'Australia': {
    short: 'AUS', seat: 'sydney', capital: 'CANBERRA', region: 'OCEANIA',
    blurb: 'Island buffer, strong reserves, small industrial base.',
    treasury: 160, gdp: 170, industry: 70, health: 84, corruption: 14, trust: 70, clout: 66,
    powerM: 1.14, waterM: 1.10, tax: 25, rate: 3.5, baseGrowth: 1.6
  },
  'Canada': {
    short: 'CAN', seat: 'toronto', capital: 'OTTAWA', region: 'NORTH AMERICA',
    blurb: 'Surplus power and water, solid health service, modest military.',
    treasury: 190, gdp: 210, industry: 76, health: 86, corruption: 12, trust: 70, clout: 68,
    powerM: 1.26, waterM: 1.20, tax: 25, rate: 3.5, baseGrowth: 1.5
  },
  'Italy': {
    short: 'ITA', seat: 'rome', capital: 'ROME', region: 'EUROPE',
    blurb: 'Aging population, high public debt culture, strong diagnostics.',
    treasury: 140, gdp: 220, industry: 70, health: 76, corruption: 34, trust: 48, clout: 56,
    powerM: 1.04, waterM: 1.02, tax: 28, rate: 3.5, baseGrowth: 0.9
  },
  'China': {
    short: 'CHN', seat: 'beijing', capital: 'BEIJING', region: 'ASIA',
    blurb: 'Massive treasury and industry, low trust, rigid information control.',
    treasury: 620, gdp: 980, industry: 94, health: 66, corruption: 38, trust: 50, clout: 86,
    powerM: 1.14, waterM: 1.06, tax: 25, rate: 3.0, baseGrowth: 2.2
  },
  'Mexico': {
    short: 'MEX', seat: 'mexico-city', capital: 'MEXICO CITY', region: 'NORTH AMERICA',
    blurb: 'Large young population, uneven grids, heavy corruption drag.',
    treasury: 95, gdp: 150, industry: 66, health: 58, corruption: 52, trust: 40, clout: 50,
    powerM: 1.00, waterM: 0.94, tax: 22, rate: 8.5, baseGrowth: 2.0
  },
  'Spain': {
    short: 'ESP', seat: 'madrid', capital: 'MADRID', region: 'EUROPE',
    blurb: 'Strong health service, tourism-heavy economy, high unemployment.',
    treasury: 120, gdp: 175, industry: 72, health: 84, corruption: 22, trust: 58, clout: 62,
    powerM: 1.08, waterM: 1.00, tax: 24, rate: 3.5, baseGrowth: 1.3
  },
  'Poland': {
    short: 'POL', seat: 'warsaw', capital: 'WARSAW', region: 'EUROPE',
    blurb: 'Fast-growing industry, hard border stance, modest treasury.',
    treasury: 110, gdp: 160, industry: 78, health: 74, corruption: 26, trust: 58, clout: 58,
    powerM: 1.06, waterM: 1.02, tax: 22, rate: 4.5, baseGrowth: 2.0
  },
  'Sweden': {
    short: 'SWE', seat: 'stockholm', capital: 'STOCKHOLM', region: 'EUROPE',
    blurb: 'High trust, strong grids and hospitals, small military.',
    treasury: 105, gdp: 140, industry: 80, health: 90, corruption: 8, trust: 78, clout: 62,
    powerM: 1.24, waterM: 1.18, tax: 28, rate: 2.5, baseGrowth: 1.2
  },
  'Ukraine': {
    short: 'UKR', seat: 'kyiv', capital: 'KYIV', region: 'EUROPE',
    blurb: 'Battle-hardened reservists, damaged grid, strained treasury.',
    treasury: 55, gdp: 85, industry: 64, health: 56, corruption: 44, trust: 50, clout: 48,
    powerM: 0.92, waterM: 0.90, tax: 22, rate: 12.0, baseGrowth: 1.2
  },
  'Indonesia': {
    short: 'IDN', seat: 'jakarta', capital: 'JAKARTA', region: 'ASIA',
    blurb: 'Huge island population, dense capital, uneven grid reach.',
    treasury: 90, gdp: 170, industry: 62, health: 52, corruption: 44, trust: 50, clout: 54,
    powerM: 0.94, waterM: 0.88, tax: 21, rate: 6.5, baseGrowth: 2.4
  },
  'Singapore': {
    short: 'SGP', seat: 'singapore', capital: 'SINGAPORE', region: 'ASIA',
    blurb: 'Tiny territory, extreme density, world-class healthcare and port revenue.',
    treasury: 180, gdp: 260, industry: 90, health: 92, corruption: 6, trust: 74, clout: 72,
    powerM: 1.16, waterM: 1.20, tax: 20, rate: 2.5, baseGrowth: 1.8
  },
  'Philippines': {
    short: 'PHL', seat: 'manila', capital: 'MANILA', region: 'ASIA',
    blurb: 'Dense capital, storm-battered grids, low trust in institutions.',
    treasury: 62, gdp: 110, industry: 52, health: 50, corruption: 50, trust: 44, clout: 48,
    powerM: 0.90, waterM: 0.86, tax: 22, rate: 7.0, baseGrowth: 2.0
  },
  'Turkey': {
    short: 'TUR', seat: 'istanbul', capital: 'ANKARA', region: 'MIDDLE EAST',
    blurb: 'Bridge between continents, large army, inflation pressure.',
    treasury: 115, gdp: 185, industry: 74, health: 68, corruption: 38, trust: 48, clout: 62,
    powerM: 1.02, waterM: 0.96, tax: 24, rate: 8.0, baseGrowth: 1.9
  },
  'Saudi Arabia': {
    short: 'SAU', seat: 'riyadh', capital: 'RIYADH', region: 'MIDDLE EAST',
    blurb: 'Deep reserves, harsh climate, water dependence, strong air force.',
    treasury: 240, gdp: 300, industry: 70, health: 70, corruption: 30, trust: 52, clout: 72,
    powerM: 1.22, waterM: 0.82, tax: 14, rate: 4.0, baseGrowth: 1.6
  },
  'Egypt': {
    short: 'EGY', seat: 'cairo', capital: 'CAIRO', region: 'AFRICA',
    blurb: 'Huge Nile metropolis, stressed water and hospitals, strong central state.',
    treasury: 70, gdp: 120, industry: 58, health: 54, corruption: 48, trust: 42, clout: 56,
    powerM: 0.96, waterM: 0.84, tax: 20, rate: 10.0, baseGrowth: 2.1
  },
  'Israel': {
    short: 'ISR', seat: 'tel-aviv', capital: 'JERUSALEM', region: 'MIDDLE EAST',
    blurb: 'Top-tier healthcare and tech, small territory, permanent alert.',
    treasury: 130, gdp: 180, industry: 86, health: 88, corruption: 14, trust: 60, clout: 64,
    powerM: 1.08, waterM: 1.04, tax: 24, rate: 3.5, baseGrowth: 1.6
  },
  'South Africa': {
    short: 'ZAF', seat: 'johannesburg', capital: 'PRETORIA', region: 'AFRICA',
    blurb: 'Industrial heavyweight, deep inequality, unreliable power grid.',
    treasury: 80, gdp: 130, industry: 68, health: 56, corruption: 46, trust: 40, clout: 54,
    powerM: 0.86, waterM: 0.88, tax: 25, rate: 9.5, baseGrowth: 1.4
  },
  'Kenya': {
    short: 'KEN', seat: 'nairobi', capital: 'NAIROBI', region: 'AFRICA',
    blurb: 'Regional logistics hub, fast growth, thin health capacity.',
    treasury: 48, gdp: 78, industry: 48, health: 46, corruption: 42, trust: 46, clout: 44,
    powerM: 0.88, waterM: 0.82, tax: 22, rate: 10.0, baseGrowth: 2.3
  },
  'Argentina': {
    short: 'ARG', seat: 'buenos-aires', capital: 'BUENOS AIRES', region: 'SOUTH AMERICA',
    blurb: 'Strong agriculture and health, chronic inflation and debt.',
    treasury: 72, gdp: 135, industry: 66, health: 72, corruption: 40, trust: 40, clout: 54,
    powerM: 1.06, waterM: 1.02, tax: 26, rate: 11.0, baseGrowth: 1.3
  },
  'Colombia': {
    short: 'COL', seat: 'bogota', capital: 'BOGOTA', region: 'SOUTH AMERICA',
    blurb: 'Resilient institutions, rugged terrain, uneven grid and security.',
    treasury: 68, gdp: 115, industry: 58, health: 64, corruption: 44, trust: 44, clout: 50,
    powerM: 1.02, waterM: 1.00, tax: 24, rate: 9.0, baseGrowth: 1.7
  }
};

export const NATION_ORDER = [
  'United States of America', 'Canada', 'Mexico',
  'United Kingdom', 'Germany', 'France', 'Italy', 'Spain', 'Poland', 'Sweden', 'Ukraine',
  'Japan', 'South Korea', 'China', 'India', 'Australia', 'Indonesia', 'Singapore', 'Philippines',
  'Turkey', 'Saudi Arabia', 'Egypt', 'Israel',
  'Nigeria', 'South Africa', 'Kenya',
  'Brazil', 'Argentina', 'Colombia'
];

const CITY_POP = new Map();
for (const d of CITY_DEFS) CITY_POP.set(d[0], d[6]);

export function popOfCountry(country) {
  let p = 0;
  for (const d of CITY_DEFS) if (d[2] === country) p += d[6];
  return p;
}

export function demandOf(pop) {
  return { mw: Math.round(pop * 8.5 + 30), ml: Math.round(pop * 2.6 + 8) };
}

// Catalog rows for the home-seat selector. Demand reflects the selected difficulty's peak-grid multiplier.
export function nationCatalog(diffKey) {
  const cfg = difficultyOf(diffKey == null ? DEFAULT_DIFFICULTY : diffKey);
  return NATION_ORDER.map(key => {
    const n = NATIONS[key];
    const pop = popOfCountry(key);
    const d = demandOf(pop);
    return {
      key, ...n, pop,
      demandMW: Math.round(d.mw * cfg.gridDemand), capMW: Math.round(d.mw * n.powerM),
      demandML: Math.round(d.ml * cfg.gridDemand), capML: Math.round(d.ml * n.waterM),
      cities: CITY_DEFS.filter(c => c[2] === key).length
    };
  });
}

export function cityCountOf(S, key) {
  return S && Array.isArray(S.cities) ? S.cities.filter(c => c.country === key).length : 0;
}

function defaultNationKey(S) {
  const hq = S && S.hqCityId ? CITY_DEFS.find(d => d[0] === S.hqCityId) : null;
  if (hq && NATIONS[hq[2]]) return hq[2];
  return 'United States of America';
}

/* ── static catalogs ─────────────────────────────────────────────── */

export const SECTORS = [
  { key: 'agri', name: 'AGRICULTURE & FOOD RESERVES', short: 'AGRI', desc: 'Keeps food reserve stocked. Empty reserves mean famine riots and a black market.' },
  { key: 'energy', name: 'ENERGY & FUEL REFINING', short: 'ENERGY', desc: 'Refines fuel for the armed forces. Low fuel stalls armor, air and convoys.' },
  { key: 'mfg', name: 'MANUFACTURING & DEFENSE INDUSTRY', short: 'MFG', desc: 'Builds equipment for the army and ICU beds for hospitals. Stops during blackouts.' },
  { key: 'logistics', name: 'LOGISTICS & TRADE PORTS', short: 'LOGISTICS', desc: 'Export revenue and supply chain repair. Closing borders and ports breaks it.' },
  { key: 'biotech', name: 'BIOTECH & R&D', short: 'BIOTECH', desc: 'Speeds cure synthesis (+6% per level) and hospital capacity.' }
];

export const POWER_PLANTS = [
  { key: 'thermal', name: 'FOSSIL / THERMAL PLANT', add: 60, unit: 'MW', cost: 85, max: 6, desc: 'Large output, fuel-hungry baseload.' },
  { key: 'hydro', name: 'HYDRO / RENEWABLE FARM', add: 40, unit: 'MW', cost: 120, max: 5, desc: 'Clean baseload, modest output.' },
  { key: 'nuclear', name: 'NUCLEAR REACTOR', add: 180, unit: 'MW', cost: 320, max: 3, desc: 'Huge output. Catastrophic risk if the site is overrun.' },
  { key: 'diesel', name: 'BACKUP DIESEL GENERATORS', add: 14, unit: 'MW', cost: 28, max: 6, desc: 'Hospital and bunker backup power. Fast to stand up.' }
];

export const WATER_PLANTS = [
  { key: 'treatment', name: 'WATER TREATMENT PLANT', add: 18, unit: 'ML/d', cost: 75, max: 6, desc: 'Core clean water capacity.' },
  { key: 'desal', name: 'DESALINATION / RESERVOIRS', add: 24, unit: 'ML/d', cost: 120, max: 4, desc: 'Drought-proof reserve capacity.' },
  { key: 'pipeline', name: 'DISTRIBUTION PIPELINES', add: 12, unit: 'ML/d', cost: 55, max: 5, desc: 'Cut pressure loss across districts.' },
  { key: 'chlorination', name: 'EMERGENCY CHLORINATION', add: 8, unit: 'ML/d', cost: 32, max: 5, desc: 'Filtration stations. Cuts contamination risk.' }
];

export const UNIT_TIERS = [
  { tier: 1, name: 'TIER 1 // LOCAL LAW ENFORCEMENT', sub: 'DAYS 1+ // LOW COST // LOW COLLATERAL' },
  { tier: 2, name: 'TIER 2 // DOMESTIC MOBILIZATION', sub: 'ESCALATION // GUARD, CURFEW, CBRN' },
  { tier: 3, name: 'TIER 3 // CONVENTIONAL MILITARY & ARMOR', sub: 'MAJOR OUTBREAKS // HEAVY CASUALTY RISK REDUCTION' },
  { tier: 4, name: 'TIER 4 // STRATEGIC AIR POWER & TOTAL WAR', sub: 'LATE GAME // DRONES, AIR WING, CONTINUITY OF GOVERNMENT' }
];

export const UNITS = [
  { key: 'police', tier: 1, code: 'BP', name: 'BEAT POLICE / PATROL UNITS', cost: 25, men: 8, upkeep: 1.2, fuel: 0, equip: 0.2, max: 8, desc: 'Basic street presence. Unrest -2 per unit. No lethal escalation.' },
  { key: 'riot', tier: 1, code: 'RP', name: 'RIOT POLICE', cost: 40, men: 10, upkeep: 2.0, fuel: 0.2, equip: 0.4, max: 6, desc: 'Shields, tear gas, water cannons. Unrest -5 per unit. Breaks early looting.' },
  { key: 'swat', tier: 1, code: 'SW', name: 'LOCAL SWAT TEAMS', cost: 55, men: 4, upkeep: 2.5, fuel: 0.4, equip: 0.6, max: 5, desc: 'Neutralise isolated clusters and barricades. Home infection growth -4% per unit.' },
  { key: 'guard', tier: 2, code: 'NG', name: 'NATIONAL GUARD / RESERVES', cost: 85, men: 30, upkeep: 5.0, fuel: 1.6, equip: 1.0, max: 6, desc: 'Curfews, checkpoints, substation security. Grid sabotage -16% per unit. Defense +6%.' },
  { key: 'cbrn', tier: 2, code: 'CB', name: 'FIELD ENGINEERING & CBRN UNITS', cost: 70, men: 12, upkeep: 3.5, fuel: 1.2, equip: 1.2, max: 4, desc: 'Decontaminates water and restores lines. Repair crews work +35% per unit.' },
  { key: 'mech', tier: 3, code: 'MI', name: 'MECHANIZED INFANTRY & MRAPs', cost: 160, men: 40, upkeep: 9.0, fuel: 3.2, equip: 2.4, max: 5, desc: 'Sweeps heavily infected districts. Home infection growth -7% per unit.' },
  { key: 'tank', tier: 3, code: 'TK', name: 'MAIN BATTLE TANKS & ARTILLERY', cost: 240, men: 55, upkeep: 14.0, fuel: 5.5, equip: 4.0, max: 4, desc: 'Crushes horde waves in home cities. Collateral: stability drain during outbreaks.' },
  { key: 'drone', tier: 4, code: 'DR', name: 'RECON DRONES', cost: 120, men: 6, upkeep: 4.0, fuel: 1.6, equip: 1.6, max: 4, desc: 'Wide-area surveillance. Report threshold -12% per unit. Air strikes +5%.' },
  { key: 'jet', tier: 4, code: 'JT', name: 'TACTICAL JETS (AIR WING 2/2)', cost: 180, men: 8, upkeep: 6.0, fuel: 2.4, equip: 2.2, max: 3, desc: 'Adds strike sortie capacity. Jet kill rate +6% per unit.' },
  { key: 'bomber', tier: 4, code: 'BM', name: 'HEAVY BOMBERS (AIR WING 1/1)', cost: 320, men: 14, upkeep: 11.0, fuel: 4.5, equip: 3.5, max: 2, desc: 'Thermobaric sorties. Bomber kill rate +8% per unit. Catastrophic collateral.' }
];

export const MANDATES = {
  biodef: { key: 'biodef', name: 'GLOBAL BIO-DEFENSE PACT', short: 'BIO-DEFENSE', desc: '+8% defense vs infection in home cities per tier.' },
  vaccine: { key: 'vaccine', name: 'RAPID VACCINE CONSORTIUM', short: 'VACCINE CONSORTIUM', desc: '+10% cure velocity per tier.' },
  border: { key: 'border', name: 'INTERNATIONAL BORDER AUTHORITY', short: 'BORDER AUTHORITY', desc: '-18% cross-border jump hazard into the home seat per tier.' },
  relief: { key: 'relief', name: 'HUMANITARIAN RELIEF CORPS', short: 'RELIEF CORPS', desc: 'Unrest -4 per tier, home morale recovers faster.' },
  reserve: { key: 'reserve', name: 'STRATEGIC RESERVE AUTHORITY', short: 'RESERVE AUTHORITY', desc: '+1.6 fuel and +1.6 equipment stock per day per tier.' }
};

export const AGENCY_FOUND_COST = 150;
export const AGENCY_FOUND_CLOUT = 15;
export const BOND_AMOUNT = 250;

/* ── agencies: charter → procure → staff (replaces the old CDC/WHO upgrade buttons) ── */

export const AGENCY_CATALOG = {
  cdc: {
    key: 'cdc', name: 'CDC // DOMESTIC DISEASE CONTROL', short: 'CDC', desks: 4, foundCost: 140, foundClout: 12, upkeep: 8,
    desc: 'Domestic testing, contact tracing and hospital surge. Charter the HQ, equip it, then staff it: empty desks produce almost nothing.'
  },
  who: {
    key: 'who', name: 'WHO // WORLD HEALTH ORGANIZATION', short: 'WHO', desks: 5, foundCost: 180, foundClout: 16, upkeep: 10,
    desc: 'Global data sharing, lab network and medical teams. Charter the HQ, equip it, then staff it: empty desks produce almost nothing.'
  }
};

export const PROCUREMENT_ITEMS = [
  { key: 'labs', name: 'DIAGNOSTIC LABS & PCR SEQUENCERS', short: 'PCR LABS', cost: 45, hours: 12, max: 2,
    desc: 'Unlocks strain ID and accurate case counts. Cuts underreporting; agency output rises per installed unit.' },
  { key: 'bsl', name: 'BSL-3 / BSL-4 CONTAINMENT SUITE', short: 'BSL SUITE', cost: 95, hours: 24, max: 2, critical: true,
    desc: 'Required before Cure / Vaccine research can start. Each suite raises Cure synthesis speed.' },
  { key: 'triage', name: 'IMAGING & TRIAGE EQUIPMENT', short: 'TRIAGE', cost: 60, hours: 10, max: 2,
    desc: 'Portable digital radiography, ventilators, ICU beds, negative-pressure pods. Raises hospital surge capacity.' },
  { key: 'coldchain', name: 'COLD-CHAIN FREEZERS & BIO-TRANSPORT VANS', short: 'COLD CHAIN', cost: 50, hours: 8, max: 2,
    desc: 'Prevents sample spoilage and speeds field pickups. Raises sample yield and live-strain analysis return.' },
  { key: 'ppe', name: 'FIELD TEST KITS & PPE STOCKPILE', short: 'PPE / KITS', cost: 12, hours: 2, max: 6, consumable: true,
    desc: 'Consumable lot (+1). Drawn down during active outbreaks. Empty stock caps field efficiency at 60%.' }
];

export const STAFF_ROLES = {
  viro: { key: 'viro', name: 'VIROLOGIST / EPIDEMIOLOGIST', short: 'VIROLOGIST', desc: 'Outbreak modeling and R0 tracking.', tag: 'R0 TRACKING' },
  lab: { key: 'lab', name: 'LAB TECHNICIAN / BIO-ENGINEER', short: 'LAB TECH', desc: 'Drives Cure % synthesis speed while a BSL suite is online.', tag: 'CURE SYNTHESIS' },
  medic: { key: 'medic', name: 'FIELD MEDIC / LOGISTICS OFFICER', short: 'FIELD MEDIC', desc: 'Improves hospital surge capacity and foreign WHO deployments.', tag: 'SURGE / WHO' }
};

export const STAFF_TIERS = {
  1: { tier: 1, name: 'JUNIOR', short: 'JR', skill: 1, bonus: 18, salary: 2.0 },
  2: { tier: 2, name: 'SENIOR', short: 'SR', skill: 2, bonus: 38, salary: 3.6 },
  3: { tier: 3, name: 'LEAD DIRECTOR', short: 'LEAD', skill: 3, bonus: 70, salary: 6.0 }
};
export const STAFF_ROLE_ORDER = ['viro', 'lab', 'medic'];
export const POACH_FEE_MULT = 1.35;
export const AGENCY_UPKEEP_CUSTOM = 6;
export const TALENT_POOL_SIZE = 6;

const STAFF_FIRST = ['MIRA', 'OWEN', 'PRIYA', 'KAEL', 'NADIA', 'TOMAS', 'INGRID', 'DIEGO', 'AMARA', 'HARUTO', 'LENA', 'RASHID', 'SOFIA', 'ELIAS', 'YARA', 'MARCUS', 'ANIKA', 'JONAS', 'TALIA', 'VIKRAM'];
const STAFF_LAST = ['OKONKWO', 'HALVORSEN', 'RAY', 'MERCER', 'KOWALSKI', 'IBARRA', 'LINDQVIST', 'SATO', 'VENTER', 'NAZARI', 'DUMONT', 'ARORA', 'CAMPOS', 'BRENNER', 'MORALES', 'CHEN', 'ADEYEMI', 'VOSS', 'KAPOOR', 'TREMBLAY'];

export const GRID_HARDEN_COST = { power: [70, 115, 165], water: [55, 95, 140] };
export const GRID_CREW_COST = 55;
export const GRID_REPAIR_COST = 25;
export const CHLORINATE_COST = 20;

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

/* ── state creation / normalization ──────────────────────────────── */

function initGrids(S, N) {
  const pd = demandOf(N.pop);
  return {
    power: {
      thermal: 0, hydro: 0, nuclear: 0, diesel: 0,
      harden: 0, crews: 1, stability: 92, damage: 0, blackout: false, blackoutDays: 0,
      baseMW: Math.round(pd.mw * N.powerM), demandMW: pd.mw, capacityMW: Math.round(pd.mw * N.powerM), lastHitDay: -99
    },
    water: {
      treatment: 0, desal: 0, pipeline: 0, chlorination: 0,
      harden: 0, crews: 1, pressure: 94, contamination: 8, damage: 0, crisis: false, crisisDays: 0,
      baseML: Math.round(pd.ml * N.waterM), demandML: pd.ml, capacityML: Math.round(pd.ml * N.waterM), lastHitDay: -99
    }
  };
}

function initAgency(key, extra = {}) {
  const cat = key ? AGENCY_CATALOG[key] : null;
  return {
    id: key, key, chartered: false, foundedDay: null, mandate: null,
    name: cat ? cat.name : '', short: cat ? cat.short : (key || ''),
    desks: cat ? cat.desks : 4, upkeep: cat ? cat.upkeep : AGENCY_UPKEEP_CUSTOM,
    items: { labs: 0, bsl: 0, triage: 0, coldchain: 0, ppe: 0 },
    stock: { ppe: 0 }, deliveries: [], staff: [],
    ...extra
  };
}

function normalizeAgency(a, fallback = null) {
  if (!a || typeof a !== 'object') return fallback;
  if (!a.items || typeof a.items !== 'object') a.items = {};
  for (const it of PROCUREMENT_ITEMS) if (typeof a.items[it.key] !== 'number') a.items[it.key] = 0;
  if (!a.stock || typeof a.stock !== 'object') a.stock = {};
  if (typeof a.stock.ppe !== 'number') a.stock.ppe = 0;
  if (!Array.isArray(a.deliveries)) a.deliveries = [];
  if (!Array.isArray(a.staff)) a.staff = [];
  if (typeof a.desks !== 'number') a.desks = AGENCY_CATALOG[a.id] ? AGENCY_CATALOG[a.id].desks : 4;
  if (typeof a.upkeep !== 'number') a.upkeep = AGENCY_CATALOG[a.id] ? AGENCY_CATALOG[a.id].upkeep : AGENCY_UPKEEP_CUSTOM;
  if (typeof a.chartered !== 'boolean') a.chartered = false;
  return a;
}

function makeCandidate(C, role, tier) {
  const t = STAFF_TIERS[tier] || STAFF_TIERS[1];
  C.talentSeq = (C.talentSeq || 0) + 1;
  const name = `${STAFF_FIRST[Math.floor(Math.random() * STAFF_FIRST.length)]} ${STAFF_LAST[Math.floor(Math.random() * STAFF_LAST.length)]}`;
  return { id: `CAND-${C.talentSeq}`, name, role, tier: t.tier, skill: t.skill, salary: t.salary, bonus: t.bonus };
}

function fillPool(C) {
  if (!Array.isArray(C.talentPool)) C.talentPool = [];
  while (C.talentPool.length < TALENT_POOL_SIZE) {
    const role = STAFF_ROLE_ORDER[Math.floor(Math.random() * STAFF_ROLE_ORDER.length)];
    const roll = Math.random();
    C.talentPool.push(makeCandidate(C, role, roll < 0.45 ? 1 : roll < 0.82 ? 2 : 3));
  }
}

function initCoalition(S, N) {
  const C = {
    cdc: 0, who: 0, // legacy pre-procurement levels; the sim no longer reads them
    agencies: { cdc: initAgency('cdc'), who: initAgency('who') },
    custom: [], talentPool: [], talentSeq: 0, staffSeq: 0,
    members: [],
    relations: {},
    clout: Math.round(N.clout * 0.6),
    cloutMax: N.clout,
    lastIntel: {},
    founded: 0
  };
  fillPool(C);
  return C;
}

export function install(G, S, nationKey) {
  S.difficulty = normalizeDifficulty(S.difficulty);
  const key = NATIONS[nationKey] ? nationKey : defaultNationKey(S);
  const n = NATIONS[key];
  const pop = popOfCountry(key);
  const homeCityIds = CITY_DEFS.filter(d => d[2] === key).map(d => d[0]);
  S.nation = {
    key, name: key, short: n.short, seat: n.seat, capital: n.capital, region: n.region,
    seatCityId: n.seat, homeCityIds, pop, powerM: n.powerM, waterM: n.waterM,
    industry: n.industry, health: n.health, corruption: n.corruption, trust: n.trust, clout: n.clout,
    taxRate: n.tax, interestRate: n.rate, baseGrowth: n.baseGrowth,
    gdpBase: n.gdp, gdpIndex: 1, gdp: n.gdp, growth: 0,
    inflation: 2.0, unemployment: 5.2,
    debt: 0, creditRating: 'AA',
    supplyIntegrity: 88, blackMarket: 8,
    foodReserve: 62, fuelStock: 55, equipmentStock: 55,
    sectors: { agri: 2, energy: 2, mfg: 2, logistics: 2, biotech: 1 },
    taxRevenue: 0, exports: 0, contributions: 0, municipal: 0,
    sectorSpend: 0, agencySpend: 0, forcesUpkeep: 0, debtInterest: 0,
    totalIncome: 0, totalExpenses: 0, net: 0,
    autoBorrow: false, deficitDays: 0, fx: null
  };
  S.grids = initGrids(S, S.nation);
  S.coalition = initCoalition(S, S.nation);
  S.forces = {
    units: { police: 0, riot: 0, swat: 0, guard: 0, cbrn: 0, mech: 0, tank: 0, drone: 0, jet: 0, bomber: 0 },
    manpower: Math.max(160, Math.round(pop * 12)),
    readiness: 'READY', stalled: false,
    upkeep: 0, fuelUse: 0, equipUse: 0, fuelProd: 0, equipProd: 0,
    lastStallLog: ''
  };
  S.military = Mil.init(S);
  S.escalation = {
    phase: 1, readiness: 'ADVISORY', broadcast: null,
    lastBroadcastSeq: S.logSeq || 0,
    seeded: {}, firstCaseDay: null,
    prev: null, firstSabotage: false
  };
  if (!S.settings || typeof S.settings !== 'object') S.settings = {};
  if (S.settings.broadcast !== 'compact') S.settings.broadcast = 'full';
  S.hqCityId = S.nation.seatCityId;
  S.funds = n.treasury;
  refreshFx(S);
  refreshGrids(S);
  refreshForces(S);
  return S.nation;
}

export function normalize(S) {
  if (!S) return S;
  S.difficulty = normalizeDifficulty(S.difficulty);
  if (!S.settings || typeof S.settings !== 'object') S.settings = {};
  if (S.settings.broadcast !== 'compact') S.settings.broadcast = 'full';
  if (!S.nation || !NATIONS[S.nation.key]) {
    const keepFunds = typeof S.funds === 'number' && S.started ? S.funds : null;
    const key = defaultNationKey(S);
    installPlaceholder(S, key);
    if (keepFunds != null) S.funds = keepFunds;
  }
  const N = S.nation;
  if (!N.fx) refreshFx(S);
  if (!S.grids) S.grids = initGrids(S, N);
  for (const g of ['power', 'water']) {
    if (!S.grids[g]) S.grids[g] = initGrids(S, N)[g];
    const G2 = S.grids[g];
    for (const k of ['thermal', 'hydro', 'nuclear', 'diesel', 'treatment', 'desal', 'pipeline', 'chlorination']) {
      if (typeof G2[k] !== 'number') G2[k] = 0;
    }
    for (const k of ['harden', 'damage', 'blackoutDays', 'crisisDays', 'lastHitDay']) if (typeof G2[k] !== 'number') G2[k] = k === 'lastHitDay' ? -99 : 0;
    if (typeof G2.crews !== 'number') G2.crews = 1;
    if (typeof G2.stability !== 'number' && g === 'power') G2.stability = 92;
    if (typeof G2.pressure !== 'number' && g === 'water') G2.pressure = 94;
    if (typeof G2.contamination !== 'number' && g === 'water') G2.contamination = 8;
    if (typeof G2.blackout !== 'boolean' && g === 'power') G2.blackout = false;
    if (typeof G2.crisis !== 'boolean' && g === 'water') G2.crisis = false;
  }
  if (!S.coalition) S.coalition = initCoalition(S, N);
  const C = S.coalition;
  for (const k of ['cdc', 'who']) if (typeof C[k] !== 'number') C[k] = 0;
  if (!C.agencies || typeof C.agencies !== 'object') C.agencies = {};
  C.agencies.cdc = normalizeAgency(C.agencies.cdc, initAgency('cdc'));
  C.agencies.who = normalizeAgency(C.agencies.who, initAgency('who'));
  for (const k of ['custom', 'members']) if (!Array.isArray(C[k])) C[k] = [];
  // Old custom charters stored { id, mandate, name, level, foundedDay }; migrate them to full agency records.
  C.custom = C.custom.filter(a => a && typeof a === 'object').map(a => {
    const m = MANDATES[a.mandate];
    if (typeof a.chartered !== 'boolean') {
      const lvl = clamp(Math.round(a.level || 1), 1, 3);
      const migrated = initAgency(null, {
        id: a.id || `AG-${a.mandate}`, key: a.mandate, mandate: a.mandate, name: a.name || (m ? m.name : 'AGENCY'), short: m ? m.short : a.mandate,
        chartered: true, foundedDay: a.foundedDay || S.day || 1, upkeep: AGENCY_UPKEEP_CUSTOM,
        items: { labs: 1, bsl: lvl, triage: 1, coldchain: 0, ppe: 0 }, stock: { ppe: 2 }
      });
      return normalizeAgency(migrated, migrated);
    }
    return normalizeAgency(a, initAgency(null, { id: a.id, key: a.mandate, mandate: a.mandate, name: a.name, short: m ? m.short : a.mandate, chartered: true }));
  });
  for (const k of ['relations', 'lastIntel']) if (!C[k] || typeof C[k] !== 'object') C[k] = {};
  if (typeof C.clout !== 'number') C.clout = Math.round(N.clout * 0.6);
  if (typeof C.cloutMax !== 'number') C.cloutMax = N.clout;
  if (typeof C.founded !== 'number') C.founded = 0;
  if (typeof C.talentSeq !== 'number') C.talentSeq = 0;
  if (typeof C.staffSeq !== 'number') C.staffSeq = 0;
  fillPool(C);
  if (!S.forces) {
    S.forces = {
      units: { police: 0, riot: 0, swat: 0, guard: 0, cbrn: 0, mech: 0, tank: 0, drone: 0, jet: 0, bomber: 0 },
      manpower: Math.max(160, Math.round(N.pop * 12)), readiness: 'READY', stalled: false,
      upkeep: 0, fuelUse: 0, equipUse: 0, fuelProd: 0, equipProd: 0, lastStallLog: ''
    };
  }
  if (!S.forces.units) S.forces.units = {};
  for (const u of UNITS) if (typeof S.forces.units[u.key] !== 'number') S.forces.units[u.key] = 0;
  if (typeof S.forces.manpower !== 'number') S.forces.manpower = Math.max(160, Math.round(N.pop * 12));
  if (typeof S.forces.upkeep !== 'number') S.forces.upkeep = 0;
  if (typeof S.forces.fuelUse !== 'number') S.forces.fuelUse = 0;
  if (typeof S.forces.equipUse !== 'number') S.forces.equipUse = 0;
  S.military = Mil.ensure(S);
  if (!S.escalation) S.escalation = { phase: 1, readiness: 'ADVISORY', broadcast: null, lastBroadcastSeq: S.logSeq || 0, seeded: {}, firstCaseDay: null, prev: null, firstSabotage: false };
  const E = S.escalation;
  if (!E.seeded) E.seeded = {};
  if (typeof E.lastBroadcastSeq !== 'number') E.lastBroadcastSeq = S.logSeq || 0;
  if (typeof E.firstSabotage !== 'boolean') E.firstSabotage = false;
  refreshFx(S);
  refreshGrids(S);
  refreshForces(S);
  return S;
}

function installPlaceholder(S, key) {
  const saved = S.funds;
  const savedHq = S.hqCityId;
  S.funds = 0;
  const n = NATIONS[key];
  const pop = popOfCountry(key);
  S.nation = {
    key, name: key, short: n.short, seat: n.seat, capital: n.capital, region: n.region,
    seatCityId: n.seat, homeCityIds: CITY_DEFS.filter(d => d[2] === key).map(d => d[0]), pop, powerM: n.powerM, waterM: n.waterM,
    industry: n.industry, health: n.health, corruption: n.corruption, trust: n.trust, clout: n.clout,
    taxRate: n.tax, interestRate: n.rate, baseGrowth: n.baseGrowth,
    gdpBase: n.gdp, gdpIndex: 1, gdp: n.gdp, growth: 0,
    inflation: 2.0, unemployment: 5.2, debt: 0, creditRating: 'AA',
    supplyIntegrity: 88, blackMarket: 8, foodReserve: 62, fuelStock: 55, equipmentStock: 55,
    sectors: { agri: 2, energy: 2, mfg: 2, logistics: 2, biotech: 1 },
    taxRevenue: 0, exports: 0, contributions: 0, municipal: 0,
    sectorSpend: 0, agencySpend: 0, forcesUpkeep: 0, debtInterest: 0,
    totalIncome: 0, totalExpenses: 0, net: 0, autoBorrow: false, deficitDays: 0, fx: null
  };
  S.funds = saved;
  if (savedHq) S.hqCityId = savedHq;
}

/* ── derived values / cached effects ─────────────────────────────── */

/* ── agency lookups + derived output (used by computeFx and the HQ console) ── */

export function allAgencies(S) {
  const C = S && S.coalition;
  if (!C) return [];
  const out = [];
  if (C.agencies) { if (C.agencies.cdc) out.push(C.agencies.cdc); if (C.agencies.who) out.push(C.agencies.who); }
  for (const a of C.custom || []) out.push(a);
  return out;
}

export function agencyOf(S, id) {
  const C = S && S.coalition;
  if (!C) return null;
  if (id === 'cdc' || id === 'who') return C.agencies ? C.agencies[id] || null : null;
  return (C.custom || []).find(a => a.id === id) || null;
}

export function agencyShort(ag) {
  if (!ag) return '';
  const m = ag.mandate ? MANDATES[ag.mandate] : null;
  return m ? m.short : (ag.short || String(ag.id || '').toUpperCase());
}

function agencyOutbreakActive(S) {
  if (!S || !S.cities) return false;
  const key = S.nation ? S.nation.key : null;
  for (const c of S.cities) {
    if (c.collapsed) continue;
    const mine = c.country === key;
    const allied = !mine && S.coalition && S.coalition.members.some(m => m.country === c.country);
    if (!mine && !allied) continue;
    if (c.infected > 4e-6) return true;
  }
  return false;
}

export function agencyMetrics(S, ag) {
  const base = {
    chartered: false, power: 0, pct: 0, staffN: 0, desks: ag ? ag.desks || 4 : 0, staffSkill: 0, staffFactor: 0, equipFactor: 0,
    roleSkill: { viro: 0, lab: 0, medic: 0 }, roleOut: { viro: 0, lab: 0, medic: 0 },
    labs: 0, bsl: 0, triage: 0, coldchain: 0, ppeStock: 0, ppeEmpty: false, outbreak: false,
    bottlenecks: [], pending: 0, upkeep: 0, salaries: 0, tier: 0
  };
  if (!ag || !ag.chartered) return base;
  const items = ag.items || {};
  const labs = Math.min(2, items.labs || 0), bsl = Math.min(2, items.bsl || 0), triage = Math.min(2, items.triage || 0), coldchain = Math.min(2, items.coldchain || 0);
  const ppeStock = (ag.stock && ag.stock.ppe) || 0;
  const roleSkill = { viro: 0, lab: 0, medic: 0 };
  let staffSkill = 0, salaries = 0;
  for (const p of ag.staff || []) {
    const sk = p.skill || 1;
    staffSkill += sk;
    salaries += p.salary || 0;
    if (roleSkill[p.role] != null) roleSkill[p.role] += sk;
  }
  const staffN = (ag.staff || []).length;
  const desks = Math.max(1, ag.desks || 4);
  const outbreak = agencyOutbreakActive(S);
  const ppeEmpty = ppeStock <= 0 && outbreak;
  // Empty desks: near-zero output no matter how much hardware sits in the building.
  const staffFactor = staffSkill <= 0 ? 0.05 : clamp(staffSkill / (desks * 1.2), 0.15, 1.25);
  const equipFactor = clamp(0.40 + 0.12 * (labs + bsl + triage + coldchain), 0.40, 1.30);
  let power = staffFactor * equipFactor;
  if (ppeEmpty) power = Math.min(power, 0.60);
  power = clamp(power, 0, 1.25);
  const bottlenecks = [];
  if (staffN <= 0) bottlenecks.push('NO PERSONNEL ASSIGNED');
  if (bsl <= 0) bottlenecks.push('NO BSL-3 SUITE');
  if (labs <= 0) bottlenecks.push('NO DIAGNOSTIC LABS');
  if (ppeEmpty) bottlenecks.push('PPE STOCKPILE EMPTY');
  if (staffN > 0 && staffN < desks) bottlenecks.push(`${desks - staffN} DESK${desks - staffN === 1 ? '' : 'S'} EMPTY`);
  return {
    ...base, chartered: true, power, pct: Math.round(power * 100), staffN, desks, staffSkill, staffFactor, equipFactor, roleSkill,
    roleOut: { viro: roleSkill.viro * power / 6, lab: roleSkill.lab * power / 6, medic: roleSkill.medic * power / 6 },
    labs, bsl, triage, coldchain, ppeStock, ppeEmpty, outbreak, bottlenecks, pending: (ag.deliveries || []).length,
    upkeep: ag.upkeep || AGENCY_UPKEEP_CUSTOM, salaries, tier: power >= 0.85 ? 3 : power >= 0.55 ? 2 : power >= 0.20 ? 1 : 0
  };
}

export function agencySnapshot(S, ag) {
  const cat = ag && AGENCY_CATALOG[ag.id] ? AGENCY_CATALOG[ag.id] : null;
  const mand = ag && ag.mandate ? MANDATES[ag.mandate] : null;
  const isCustom = !!(ag && ag.mandate);
  const meta = isCustom
    ? { name: mand ? mand.name : ag.name, short: mand ? mand.short : ag.short, desc: mand ? mand.desc : '', foundCost: AGENCY_FOUND_COST, foundClout: AGENCY_FOUND_CLOUT, upkeep: ag.upkeep || AGENCY_UPKEEP_CUSTOM, desks: ag.desks || 4 }
    : { name: cat ? cat.name : ag.name, short: cat ? cat.short : ag.short, desc: cat ? cat.desc : '', foundCost: cat ? cat.foundCost : AGENCY_FOUND_COST, foundClout: cat ? cat.foundClout : AGENCY_FOUND_CLOUT, upkeep: cat ? cat.upkeep : AGENCY_UPKEEP_CUSTOM, desks: cat ? cat.desks : (ag.desks || 4) };
  return { ag, m: agencyMetrics(S, ag), meta, isCustom, label: meta.name, short: meta.short };
}

export function agencyUpkeepTotal(S) {
  let total = 0;
  for (const ag of allAgencies(S)) {
    if (!ag.chartered) continue;
    total += (ag.upkeep || AGENCY_UPKEEP_CUSTOM) + (ag.staff || []).reduce((a, p) => a + (p.salary || 0), 0);
  }
  return r2(total);
}

// Aggregate agency output read by computeFx (no recursion: reads cities + agencies only).
export function agencySummary(S) {
  const out = {
    cdcPower: 0, whoPower: 0, viro: 0, lab: 0, medic: 0, labs: 0, bsl: 0, triage: 0, coldchain: 0, ppeEmpty: false,
    cureGate: { ok: false, reason: 'NO BSL-3 SUITE' }, mandate: {}, anyChartered: false
  };
  const C = S && S.coalition;
  if (!C) return out;
  let labStaffed = false;
  for (const ag of allAgencies(S)) {
    const m = agencyMetrics(S, ag);
    if (!m.chartered) continue;
    out.anyChartered = true;
    if (ag.id === 'cdc') out.cdcPower += m.power;
    else if (ag.id === 'who') out.whoPower += m.power;
    if (ag.mandate) out.mandate[ag.mandate] = Math.max(out.mandate[ag.mandate] || 0, m.tier);
    out.labs = Math.max(out.labs, m.labs); out.bsl = Math.max(out.bsl, m.bsl);
    out.triage = Math.max(out.triage, m.triage); out.coldchain = Math.max(out.coldchain, m.coldchain);
    if (m.ppeEmpty) out.ppeEmpty = true;
    if (m.staffN > 0) {
      out.viro += m.roleOut.viro; out.lab += m.roleOut.lab; out.medic += m.roleOut.medic;
      // Cure gate needs the BSL suite and a lab specialist in the SAME agency.
      if (m.bsl >= 1 && (ag.staff || []).some(p => p.role === 'lab')) labStaffed = true;
    }
  }
  out.cdcPower = clamp(out.cdcPower, 0, 1.3); out.whoPower = clamp(out.whoPower, 0, 1.3);
  out.viro = clamp(out.viro, 0, 1.5); out.lab = clamp(out.lab, 0, 1.5); out.medic = clamp(out.medic, 0, 1.5);
  out.cureGate = out.bsl <= 0
    ? { ok: false, reason: 'NO BSL-3 SUITE' }
    : (!labStaffed ? { ok: false, reason: 'NO LAB TECHNICIAN STAFFED' } : { ok: true, reason: '' });
  return out;
}

/* ── consent: you command only your home seat; foreign orders need relations ── */

export function tierOf(S, mandate) {
  const c = S && S.coalition && Array.isArray(S.coalition.custom) ? S.coalition.custom.find(x => x.mandate === mandate) : null;
  if (!c || !c.chartered) return 0;
  return agencyMetrics(S, c).tier;
}

export function memberOf(S, country) {
  return !!(S && S.coalition && S.coalition.members.some(m => m.country === country));
}

export function relationOf(S, country) {
  const C = S && S.coalition;
  if (!C) return 45;
  const m = C.members.find(x => x.country === country);
  if (m) return m.relation;
  if (typeof C.relations[country] === 'number') return C.relations[country];
  return 42 + (hashStr(country) % 14) - difficultyOf(S).trustBase;
}

export function consentOf(S, country) {
  const N = S && S.nation;
  if (!N) return { home: false, member: false, rel: 0, need: 0, ok: true };
  const home = country === N.key;
  const member = memberOf(S, country);
  const cfg = difficultyOf(S);
  const phase = (S.escalation && S.escalation.phase) || phaseOfDay(S.day || 1, S);
  const need = Math.round((cfg.consentRel || 55) * (phase >= 3 ? 0.9 : 1));
  const rel = member ? 100 : relationOf(S, country);
  // A nation that requested coalition aid grants consent for foreign orders until the crisis stabilises.
  const aiSt = S.aiNations && S.aiNations.countries && S.aiNations.countries[country] ? S.aiNations.countries[country] : null;
  const aidReq = !!(aiSt && aiSt.aid);
  // Joint Command Alignment posture replaces the old per-country loyalty stat.
  const crec = S.comms && S.comms[country];
  const dark = !!(crec && crec.state === 'BLACKOUT');
  const jca = dark ? 'ISOLATED' : home ? 'INTEGRATED' : (aiSt && aiSt.jca ? aiSt.jca : 'AUTONOMOUS');
  // INTEGRATED: full coalition access. AUTONOMOUS: humanitarian/CDC aid allowed (aidReq or AMBER), heavy orders need UPLINK.
  // ISOLATED / DARK: zero foreign entry (only blind airlift / overflight / containment strike, handled as separate orders).
  const integrated = member || jca === 'INTEGRATED';
  const ok = home || integrated || (!dark && jca !== 'ISOLATED' && (rel >= need || aidReq));
  return { home, member, rel, need, ok, aid: aidReq, jca, dark };
}

export function refreshGrids(S) {
  const N = S && S.nation, G2 = S && S.grids;
  if (!N || !G2) return;
  const p = G2.power, w = G2.water;
  const pd = demandOf(N.pop);
  const dMul = difficultyOf(S).gridDemand;
  p.demandMW = Math.round(pd.mw * dMul);
  p.capacityMW = Math.max(0, Math.round(p.baseMW + p.thermal * 60 + p.hydro * 40 + p.nuclear * 180 + p.diesel * 14));
  p.rawMW = p.capacityMW;
  p.effectiveMW = Math.max(0, p.capacityMW - (p.damage || 0));
  p.reservePct = Math.round((p.capacityMW / Math.max(1, p.demandMW) - 1) * 100);
  w.capacityML = Math.max(0, Math.round(w.baseML + w.treatment * 18 + w.desal * 24 + w.pipeline * 12 + w.chlorination * 8));
  w.rawML = w.capacityML;
  w.effectiveML = Math.max(0, w.capacityML - (w.damage || 0));
  w.demandML = Math.round(pd.ml * dMul);
  w.reservePct = Math.round((w.capacityML / Math.max(1, w.demandML) - 1) * 100);
}

export function refreshForces(S) {
  const F = S && S.forces;
  if (!F) return;
  const cfg = difficultyOf(S);
  let upkeep = 0, fuelUse = 0, equipUse = 0;
  for (const u of UNITS) {
    const n = F.units[u.key] || 0;
    if (!n) continue;
    upkeep += n * u.upkeep * cfg.upkeep;
    fuelUse += n * u.fuel * cfg.fuelDrain;
    equipUse += n * u.equip * cfg.equipUse;
  }
  F.upkeep = r2(upkeep);
  F.fuelUse = r2(fuelUse);
  F.equipUse = r2(equipUse);
  F.fuelProd = r2(((S.nation.sectors.energy || 0) * 2.2 + tierOf(S, 'reserve') * 1.6) * cfg.fuelProd);
  F.equipProd = r2(((S.grids.power.blackout ? 0 : (S.nation.sectors.mfg || 0) * 2.0) + tierOf(S, 'reserve') * 1.6) * cfg.equipProd);
}

export function computeFx(S) {
  const N = S && S.nation;
  if (!N) return null;
  const F = S.forces || { units: {}, stalled: false };
  const U = F.units || {};
  const redirect = F.stalled ? 0.35 : 1;
  const hp = S.grids ? S.grids.power : { harden: 0, blackout: false };
  const hw = S.grids ? S.grids.water : { crisis: false };
  const ag = agencySummary(S);
  const human = S.role === 'c2';
  // Procurement + staffing output. The AI-run directorate (pathogen campaign) uses a fixed baseline.
  const cdcPower = human ? ag.cdcPower : 0.40;
  const whoPower = human ? ag.whoPower : 0.40;
  const viro = human ? ag.viro : 0.25;
  const labSkill = human ? ag.lab : 0.25;
  const medic = human ? ag.medic : 0.20;
  const labsOn = !human || ag.labs > 0;
  const bslOn = !human || ag.bsl > 0;
  const triage = human ? Math.min(2, ag.triage) : 1;
  const coldchain = human ? Math.min(2, ag.coldchain) : 1;
  const ppeEmpty = human && ag.ppeEmpty;
  const cureGateOk = human ? ag.cureGate.ok : true;
  const mnd = ag.mandate || {};
  const biodef = mnd.biodef || 0;
  const vaccine = mnd.vaccine || 0;
  const border = mnd.border || 0;
  const relief = mnd.relief || 0;
  const m = {
    phaseMult: PHASE_GROWTH[clamp(phaseOfDay(S.day || 1, S) - 1, 0, 3)],
    growthHome: clamp(1 - ((U.swat || 0) * 0.04 + (U.mech || 0) * 0.07 + (U.tank || 0) * 0.035) * redirect - cdcPower * 0.07 - viro * 0.04, 0.30, 1.12),
    growthMember: clamp(1 - whoPower * 0.04, 0.7, 1),
    defenseMult: (1 + (U.guard || 0) * 0.06 + (U.mech || 0) * 0.05 + biodef * 0.08 + triage * 0.01) * (F.stalled ? 0.55 : 1),
    defenseFlat: (U.tank || 0) * 9 + (U.swat || 0) * 2,
    unrestCut: clamp((U.police || 0) * 2 + (U.riot || 0) * 5 + (U.guard || 0) * 2 + relief * 4, 0, 34),
    sabotageMult: clamp(1 - (U.guard || 0) * 0.16 - (hp.harden || 0) * 0.22, 0.12, 1),
    repairMult: 1 + (U.cbrn || 0) * 0.35,
    reportHome: clamp(1 - (U.drone || 0) * 0.12 - cdcPower * 0.10 * (labsOn ? 1 : 0.35) - viro * 0.05, 0.25, 1),
    reportGlobal: clamp(1 - whoPower * 0.08 * (labsOn ? 1 : 0.35) - viro * 0.03, 0.45, 1),
    cureMult: Math.max(0.5, 1 + (N.sectors.biotech || 0) * 0.06 + vaccine * 0.10 + whoPower * 0.07 + labSkill * 0.09
      + (bslOn ? (human ? 0.03 + ag.bsl * 0.025 : 0.03) : 0) + coldchain * 0.02
      + (hw.crisis ? -0.10 : 0) + (hp.blackout ? -0.08 : 0) - (ppeEmpty ? 0.10 : 0)),
    jetMult: 1 + (U.jet || 0) * 0.06,
    bomberMult: 1 + (U.bomber || 0) * 0.08,
    borderMult: clamp(1 - border * 0.18, 0.2, 1),
    tankCount: U.tank || 0,
    cdc: cdcPower, who: whoPower, cdcPower, whoPower, viro, labSkill, medic,
    biodef, vaccine, border, relief,
    labsOn, bslOn, strainId: labsOn && cdcPower > 0.15, cureGateOk, cureGateReason: human ? ag.cureGate.reason : '',
    triage, coldchain, ppeEmpty,
    surgeGrowthMult: clamp(0.30 * (1 - triage * 0.12), 0.18, 0.30),
    surgeHealMult: 1 + triage * 0.10,
    whoHealMult: 1 + medic * 0.08 + triage * 0.04,
    whoSpeedMult: 1 + medic * 0.10,
    sampleBonus: human ? coldchain : 0,
    sampleCureMult: 1 + coldchain * 0.15,
    stalled: !!F.stalled,
    blackout: !!hp.blackout,
    waterCrisis: !!hw.crisis
  };
  return m;
}

export function surgeGrowthMult(S) {
  const N = S && S.nation;
  return N ? (N.fx || computeFx(S)).surgeGrowthMult : 0.30;
}
export function surgeHealMult(S) {
  const N = S && S.nation;
  return N ? (N.fx || computeFx(S)).surgeHealMult : 1;
}
export function whoHealMult(S) {
  const N = S && S.nation;
  return N ? (N.fx || computeFx(S)).whoHealMult : 1;
}
export function whoSpeedMult(S) {
  const N = S && S.nation;
  return N ? (N.fx || computeFx(S)).whoSpeedMult : 1;
}
export function sampleBonus(S) {
  const N = S && S.nation;
  return N ? (N.fx || computeFx(S)).sampleBonus : 0;
}
export function sampleCureMult(S) {
  const N = S && S.nation;
  return N ? (N.fx || computeFx(S)).sampleCureMult : 1;
}
export function cureReady(S) {
  const N = S && S.nation;
  if (!N) return false;
  if (S.role !== 'c2') return true;
  return !!(N.fx || computeFx(S)).cureGateOk;
}
export function cureGateReason(S) {
  const N = S && S.nation;
  if (!N) return 'NO AGENCY';
  return (N.fx || computeFx(S)).cureGateReason || '';
}

export function refreshFx(S) {
  if (!S || !S.nation) return null;
  S.nation.fx = computeFx(S);
  return S.nation.fx;
}

/* ── engine modifier hooks (called from engine.js) ───────────────── */

export function growthFactor(S, c) {
  const N = S && S.nation;
  if (!N) return 1;
  const fx = N.fx || computeFx(S);
  // Central R0 multiplier for the active difficulty tier.
  let m = fx.phaseMult * difficultyOf(S).r0;
  if (c && c.country === N.key) {
    m *= fx.growthHome;
    if (fx.blackout) m *= 1.05;
  } else if (c && memberOf(S, c.country)) {
    m *= fx.growthMember;
  }
  return m;
}

export function defenseMultFor(S, c) {
  const N = S && S.nation;
  if (!N) return 1;
  const fx = N.fx || computeFx(S);
  const ai = AI.defenseFor(S, c);
  return (c && c.country === N.key ? fx.defenseMult : 1) * (c ? Mil.garrisonMult(S, c.id) : 1) * ai.mult;
}

export function defenseFlatFor(S, c) {
  const N = S && S.nation;
  if (!N) return 0;
  const fx = N.fx || computeFx(S);
  return (c && c.country === N.key ? fx.defenseFlat : 0) + (c ? Mil.garrisonDefense(S, c.id) : 0) + AI.defenseFor(S, c).flat;
}

export function cureFactor(S) {
  const N = S && S.nation;
  if (!N) return 1;
  const fx = N.fx || computeFx(S);
  // C2 cure research cannot start without an installed BSL suite and a staffed lab technician.
  if (S.role === 'c2' && !fx.cureGateOk) return 0;
  return fx.cureMult;
}

export function reportFactor(S, c) {
  const N = S && S.nation;
  if (!N) return 1;
  const fx = N.fx || computeFx(S);
  const cfg = difficultyOf(S);
  // Asymptomatic delay / underreporting: >1 raises the report threshold, <1 detects earlier.
  if (c && c.country === N.key) return fx.reportGlobal * fx.reportHome * cfg.homeReport;
  const base = fx.reportGlobal * cfg.foreignReport;
  if (!c) return base;
  // Coalition members share honest data. Non-members withhold case counts until relations earn consent.
  if (memberOf(S, c.country)) return fx.reportGlobal * 0.90;
  return consentOf(S, c.country).ok ? base : base * 3.5;
}

export function jumpHazardMult(S) {
  return difficultyOf(S).jump;
}

export function jumpFactor(S, dest) {
  const N = S && S.nation;
  if (!N || !dest || dest.country !== N.key) return 1;
  return (N.fx || computeFx(S)).borderMult;
}

export function strikeFactor(S, type) {
  const N = S && S.nation;
  if (!N) return 1;
  const fx = N.fx || computeFx(S);
  if (type === 'jet') return fx.jetMult;
  if (type === 'bomber') return fx.bomberMult;
  return 1;
}

export function unrestRelief(S) {
  const N = S && S.nation;
  if (!N) return 0;
  return (N.fx || computeFx(S)).unrestCut;
}

// C2 loses the run when the home seat falls to anarchy or full infection,
// unless the government relocated to a fortified bunker or the command ark left the seat.
export function homeLost(S) {
  const N = S && S.nation;
  if (!N || !S.cities) return false;
  const seat = S.byId ? S.byId.get(N.seatCityId) : S.cities.find(c => c.id === N.seatCityId);
  const home = S.cities.filter(c => c.country === N.key);
  if (!home.length) return false;
  const down = c => c && (c.collapsed || c.revolt || c.infected / c.pop >= 0.985);
  const seatDown = down(seat);
  const allDown = home.every(down);
  if (!(seatDown || allDown)) return false;
  const bunker = !!(S.upgrades && S.upgrades.bunker);
  const relocated = S.hqCityId && S.hqCityId !== N.seatCityId && !S.hqLost;
  return !(bunker || relocated);
}

export function homeInfectedShare(S) {
  const N = S && S.nation;
  if (!N || !S.cities) return 0;
  let inf = 0, pop = 0;
  for (const c of S.cities) if (c.country === N.key) { inf += c.infected; pop += c.pop; }
  return pop > 0 ? inf / pop : 0;
}

export function creditRatingFor(debt, gdp) {
  const ratio = debt / Math.max(1, (gdp || 1) * 30);
  if (ratio < 0.05) return 'AAA';
  if (ratio < 0.12) return 'AA';
  if (ratio < 0.25) return 'A';
  if (ratio < 0.5) return 'BBB';
  if (ratio < 0.9) return 'BB';
  if (ratio < 1.5) return 'B';
  if (ratio < 2.5) return 'CCC';
  return 'D';
}

/* ── agency deliveries, PPE drawdown, sample cold chain, talent pool ── */

function processAgencyDeliveries(G, S) {
  const C = S.coalition;
  if (!C) return;
  for (const ag of allAgencies(S)) {
    if (!ag.deliveries || !ag.deliveries.length) continue;
    for (let i = ag.deliveries.length - 1; i >= 0; i--) {
      const d = ag.deliveries[i];
      if (S.simHours < d.arriveH) continue;
      ag.deliveries.splice(i, 1);
      const item = PROCUREMENT_ITEMS.find(x => x.key === d.item);
      if (!item) continue;
      if (item.consumable) ag.stock.ppe = r2((ag.stock.ppe || 0) + 1);
      else ag.items[item.key] = Math.min(item.max, (ag.items[item.key] || 0) + 1);
      refreshFx(S);
      G.addLog('GOV', `PROCUREMENT DELIVERED // ${agencyShort(ag)} // ${item.short} ${item.consumable ? 'STOCK +1 LOT' : 'INSTALLED'}`, {});
      if (G.addAlert) G.addAlert('aid', `PROCUREMENT DELIVERED // ${agencyShort(ag)} // ${item.short}`, { ttlMs: 6000 });
      if (G.audio && G.audio.ledgerTick) G.audio.ledgerTick();
    }
  }
}

function processAgencyDay(G, S, dayNumber) {
  const C = S.coalition;
  if (!C) return;
  processAgencyDeliveries(G, S);
  const outbreak = agencyOutbreakActive(S);
  // Field test kits and PPE are consumed while an outbreak burns at home or in member states.
  for (const ag of allAgencies(S)) {
    if (!ag.chartered) continue;
    if (outbreak && (ag.stock.ppe || 0) > 0) {
      const draw = 0.25 + (S.grids && S.grids.water && S.grids.water.crisis ? 0.15 : 0);
      ag.stock.ppe = Math.max(0, r2(ag.stock.ppe - draw));
      if (ag.stock.ppe <= 0 && dayNumber - (ag._ppeWarnDay == null ? -99 : ag._ppeWarnDay) >= 3) {
        ag._ppeWarnDay = dayNumber;
        G.addLog('GOV', `PPE STOCKPILE EMPTY // ${agencyShort(ag)} // FIELD EFFICIENCY CAPPED 60% // ORDER FIELD TEST KITS & PPE`, {});
        if (G.addAlert) G.addAlert('med', `PPE STOCKPILE EMPTY // ${agencyShort(ag)} // RESUPPLY FROM PROCUREMENT MANIFEST`, { ttlMs: 8500 });
      }
    }
  }
  // Live strain samples spoil without a cold-chain freezer online.
  if (S.role === 'c2' && (S.samples || 0) > 0) {
    const fx = S.nation.fx || computeFx(S);
    if (!(fx.coldchain > 0) && dayNumber % 2 === 0) {
      S.samples = Math.max(0, S.samples - 1);
      G.addLog('LAB', `SAMPLE SPOILAGE // NO COLD-CHAIN FREEZER ONLINE // 1 LIVE SAMPLE LOST`, {});
    }
  }
  // Talent pool: refill open seats, rotate two candidates every other day.
  if (!Array.isArray(C.talentPool)) C.talentPool = [];
  fillPool(C);
  if (dayNumber % 2 === 0) {
    C.talentPool.splice(0, Math.min(2, C.talentPool.length));
    fillPool(C);
  }
}

/* ── intra-day tick (cheap; called from Game._simulateStep) ──────── */

export function onTick(G, dtDays) {
  const S = G && G.state;
  if (!S || !S.nation || !S.started || S.ended || dtDays <= 0) return;
  processAgencyDeliveries(G, S);
  processDiplo(G, S);
  Mil.tick(G, S, { refresh: () => { refreshForces(S); refreshFx(S); } });
  AI.tick(G, S);
  const N = S.nation;
  const fx = N.fx || computeFx(S);
  const cfg = difficultyOf(S);
  const bo = fx.blackout, wc = fx.waterCrisis;
  const foodLow = N.foodReserve < 32;
  const key = N.key;
  const gp = S.grids ? S.grids.power : null;
  const gw = S.grids ? S.grids.water : null;
  // Tier 5 riot floor: power or water below 80% lights the streets fast.
  let gridRiot = 0;
  if (cfg.riotFloor > 0 && gp && gw) {
    const pCov = (gp.effectiveMW || 0) / Math.max(1, gp.demandMW || 1);
    const wCov = (gw.effectiveML || 0) / Math.max(1, gw.demandML || 1);
    const pLow = pCov < cfg.riotFloor / 100 || (gp.stability || 0) < cfg.riotFloor;
    const wLow = wCov < cfg.riotFloor / 100 || (gw.pressure || 0) < cfg.riotFloor;
    if (pLow || wLow) gridRiot = 1 + Math.max(0, cfg.riotFloor / 100 - Math.min(pCov, wCov)) * 3;
  }
  for (const c of S.cities) {
    if (c.country !== key || c.collapsed || c.revolt) continue;
    if (bo) {
      c.morale = Math.max(0, c.morale - 1.1 * cfg.unrest * dtDays);
      c.stability = Math.max(0, c.stability - 0.5 * cfg.blackoutUnrest * dtDays);
    }
    if (wc) {
      c.morale = Math.max(0, c.morale - 1.5 * cfg.unrest * dtDays);
      c.stability = Math.max(0, c.stability - 0.85 * cfg.blackoutUnrest * dtDays);
    }
    if (foodLow) c.morale = Math.max(0, c.morale - 0.9 * cfg.unrest * dtDays);
    if (gridRiot > 0) {
      c.morale = Math.max(0, c.morale - 2.4 * cfg.unrest * gridRiot * dtDays);
      c.stability = Math.max(0, c.stability - 1.1 * gridRiot * dtDays);
    }
    if (!bo && fx.unrestCut > 0) {
      c.morale = Math.min(c.baseMorale || 100, c.morale + Math.min(0.5, fx.unrestCut * 0.045) * cfg.riotDecay * dtDays);
    }
    if (fx.relief > 0 && !bo && !wc) {
      c.morale = Math.min(c.baseMorale || 100, c.morale + 0.12 * fx.relief * cfg.riotDecay * dtDays);
    }
    if (fx.tankCount > 0 && c.infected > 1e-6) {
      c.stability = Math.max(0, c.stability - 0.18 * fx.tankCount * cfg.strikeMorale * dtDays);
    }
  }
  if (bo || wc) {
    const add = (bo ? 0.8 : 0) + (wc ? 1.2 : 0);
    if (S.panic && S.panic[N.key] != null) S.panic[N.key] = clamp(S.panic[N.key] + add * dtDays, 0, 100);
    if (wc) {
      // Secondary disease and mass panic: contaminated water kills the vulnerable.
      S.casualties += N.pop * 0.000012 * cfg.unrest * dtDays;
      if (Math.random() < 0.02 * dtDays * 24) {
        // occasional low-level unrest bump from water riots
        for (const c of S.cities) {
          if (c.country === N.key && !c.collapsed && !c.revolt) c.stability = Math.max(0, c.stability - 0.25 * cfg.unrest);
        }
      }
    }
  }
}

/* ── match start hooks (called from Game.start) ──────────────────── */

export function onStart(G, S) {
  const N = S && S.nation, D = S && S.escalation;
  if (!N || !D) return;
  const cfg = difficultyOf(S);
  // STANDBY: keep the strain dormant through the long pre-crisis window.
  if (cfg.mutation < 1 && !S.mutations.any) {
    S.nextMutationDay = Math.max(S.nextMutationDay || 4, cfg.preCrisisDays + 1);
    S.nextMutationDna = Math.max(S.nextMutationDna || 45, 45 * cfg.mutation);
  }
  // NO HOPE: Day 01 already carries hidden foreign spillover (one cluster per distinct region, uniform draw).
  if (cfg.day1Spill && !D.seeded.d1) {
    D.seeded.d1 = true;
    const rng = () => (G._seedRand ? G._seedRand() : Math.random());
    const buckets = new Map();
    for (const c of S.cities) {
      if (c.country === N.key || c.pop < 4 || c.collapsed || c.infected > 1e-6) continue;
      const b = AI.bucketOfCity(c.id);
      if (!buckets.has(b)) buckets.set(b, []);
      buckets.get(b).push(c);
    }
    const keys = [...buckets.keys()].sort();
    for (let i = 0; i < 2 && keys.length; i++) {
      // Shuffle remaining regions with the seeded RNG, then draw one hub uniformly inside the region.
      const bi = Math.floor(rng() * keys.length) % keys.length;
      const b = keys.splice(bi, 1)[0];
      const arr = buckets.get(b);
      const c = arr[Math.floor(rng() * arr.length) % arr.length];
      const add = G.seedCity(c, Math.max(0.0008, c.pop * 0.00012), { sonar: false });
      if (D.firstCaseDay == null) D.firstCaseDay = 1;
      G.addLog('EPI', `UNVERIFIED CLUSTER // ${c.name.toUpperCase()} // ${b} // ${Math.round(add * 1e6)} SUSPECTED CASES // SAMPLES SENT TO WHO LAB`, { cityId: c.id });
    }
  }
}

/* ── daily settlement ────────────────────────────────────────────── */

export function onNewDay(G, dayNumber) {
  const S = G && G.state;
  if (!S || !S.nation) return;
  const N = S.nation, D = S.escalation || (S.escalation = { phase: 1, readiness: 'ADVISORY', broadcast: null, lastBroadcastSeq: S.logSeq || 0, seeded: {}, prev: null });
  const prevSnap = D.prev || null;
  const prevPhase = D.phase || 1;
  const prevThreat = D.readiness || 'ADVISORY';
  const prevSeq = D.lastBroadcastSeq || 0;
  const cfg = difficultyOf(S);
  processAgencyDay(G, S, dayNumber);
  Mil.dayTick(G, S, dayNumber);

  const home = S.cities.filter(c => c.country === N.key);
  const homePop = Math.max(0.001, sum(home.map(c => c.pop)));
  const homeInfPrev = sum(home.map(c => c.infected)) / homePop;
  let lockedCount = 0, collapsedCount = 0, revoltsCount = 0, closedPorts = S.supply ? S.supply.closedPorts || 0 : 0;
  for (const c of S.cities) {
    if (c.collapsed) collapsedCount++;
    if (c.borderLocked) lockedCount++;
    if (c.revolt) revoltsCount++;
  }
  const globalPrev = (S.totalInfected || 0) / Math.max(0.001, S.totalPop || 1);

  /* 1. escalation phase + slow-burn seeding */
  const phase = phaseOfDay(dayNumber, S);
  D.phase = phase;
  if (phase > prevPhase) {
    G.addLog('SYS', `ESCALATION // ${PHASE_NAMES[phase - 1]} // READINESS ${threatOf(S)}`);
    if (G.addAlert) G.addAlert('escalation', `ESCALATION // ${PHASE_NAMES[phase - 1]} // ${phaseSpanOf(S, phase)}`, { ttlMs: 9000 });
  }
  if (S.role === 'c2') {
    slowBurnSeed(G, S, dayNumber);
    // AI pathogen activation on the first day after the pre-crisis window.
    if (dayNumber === cfg.preCrisisDays + 1 && S.ai && S.ai.pathogen) S.ai.pathogen.nextSeedH = Math.min(S.ai.pathogen.nextSeedH || 0, S.simHours + 10);
  }

  /* 2. forces stocks / upkeep (needed by budget) */
  const F = S.forces;
  refreshForces(S);
  const U = F.units;
  N.fuelStock = clamp(N.fuelStock + F.fuelProd - F.fuelUse, 0, 100);
  N.equipmentStock = clamp(N.equipmentStock + F.equipProd - F.equipUse, 0, 100);
  const stallFuel = F.fuelUse > 0.01 && N.fuelStock <= 0.6 && F.fuelProd < F.fuelUse;
  const stallEquip = F.equipUse > 0.01 && N.equipmentStock <= 0.6 && F.equipProd < F.equipUse;
  const wasStalled = F.stalled;
  F.stalled = stallFuel || stallEquip;
  F.readiness = F.stalled ? 'STALLED' : 'READY';
  if (F.stalled && !wasStalled) {
    G.addLog('GOV', `FORCES STALLED // ${stallFuel ? 'NO FUEL' : 'NO EQUIPMENT'} // FUND ENERGY & MANUFACTURING SECTORS`);
    if (G.addAlert) G.addAlert('med', `MILITARY STALLED // ${stallFuel ? 'FUEL RESERVE EMPTY' : 'EQUIPMENT RESERVE EMPTY'} // READINESS FALLING`, { ttlMs: 9000 });
  } else if (!F.stalled && wasStalled) {
    G.addLog('GOV', `FORCES RESUPPLIED // READINESS RESTORED`);
  }
  F.manpower += Math.max(2, Math.round((N.pop * 0.35 + 3) * cfg.manpower));

  /* 3. grids daily update */
  updateGrids(G, S, dayNumber, { homeInfPrev, globalPrev, lockedCount, collapsedCount, revoltsCount });

  /* 4. economy */
  updateEconomy(G, S, dayNumber, { homeInfPrev, globalPrev, lockedCount, collapsedCount, revoltsCount, closedPorts });

  /* 5. coalition / diplomacy drift */
  updateCoalition(G, S, dayNumber, { globalPrev, collapsedCount });

  /* 6. refresh fx with new day state */
  refreshGrids(S);
  refreshForces(S);
  refreshFx(S);

  /* 7. escalation threat + broadcast */
  D.readiness = threatOf(S);
  if (D.readiness !== prevThreat) {
    G.addLog('SYS', `GLOBAL READINESS // ${D.readiness}`);
    if (G.addAlert) G.addAlert('escalation', `GLOBAL READINESS // ${D.readiness}`, { ttlMs: 8000 });
  }
  // Daily broadcast: built by the adaptive news engine (news.js) from live telemetry only.
  if (G.news && typeof G.news.buildDailyBroadcast === 'function') {
    G.news.buildDailyBroadcast(G, S, dayNumber, { prevSnap, prevSeq, prevThreat, homeInfPrev, lockedCount, collapsedCount, revoltsCount });
  } else {
    S.broadcast = null;
  }
  D.prev = {
    inf: S.totalInfected || 0,
    conf: S.role === 'c2' ? G.confirmedInfected() : (S.totalInfected || 0),
    collapsed: S.collapsedCountries ? S.collapsedCountries.size : 0,
    funds: S.funds, debt: N.debt, gdp: N.gdp, day: dayNumber
  };
  refreshFx(S);
}

function slowBurnSeed(G, S, dayNumber) {
  const D = S.escalation;
  const N = S.nation;
  // Uniform regional draw: pick a region uniformly, then a hub uniformly inside it. Never size-weighted
  // or top-pop, so no region (and no South Asia bias) dominates the seed. seedB avoids seedA's region.
  const pickForeign = (used) => {
    let pool = S.cities.filter(c => c.country !== N.key && !used.includes(c.id) && c.pop >= 4 && c.infected <= 1e-6 && !c.collapsed);
    if (!pool.length) return null;
    const usedBuckets = new Set(used.map(id => AI.bucketOfCity(id)));
    const other = pool.filter(c => !usedBuckets.has(AI.bucketOfCity(c.id)));
    if (other.length) pool = other;
    const byB = new Map();
    for (const c of pool) { const b = AI.bucketOfCity(c.id); if (!byB.has(b)) byB.set(b, []); byB.get(b).push(c); }
    const bks = [...byB.keys()].sort();
    const rng = () => (G._seedRand ? G._seedRand() : Math.random());
    const arr = byB.get(bks[Math.floor(rng() * bks.length) % bks.length]);
    return arr[Math.floor(rng() * arr.length) % arr.length];
  };
  const cfg = difficultyOf(S);
  const seedA = cfg.seedDays[0], seedB = cfg.seedDays[1];
  const domesticDay = cfg.preCrisisDays + 1;
  if (dayNumber === seedA && !D.seeded.d2) {
    D.seeded.d2 = true;
    // Keep the first slow-burn cluster in a different region from the Day-01 patient zero when possible.
    const c = pickForeign([(S.patientZero && S.patientZero.cityId) || '']);
    if (c) {
      D.seeded.d2city = c.id;
      const add = G.seedCity(c, 0.0006, { sonar: false });
      if (D.firstCaseDay == null) D.firstCaseDay = dayNumber;
      G.addLog('EPI', `UNVERIFIED CLUSTER // ${c.name.toUpperCase()} // ${Math.round(add * 1e6)} SUSPECTED CASES // SAMPLES SENT TO WHO LAB`, { cityId: c.id });
    }
  }
  if (dayNumber === seedB && !D.seeded.d4) {
    D.seeded.d4 = true;
    const c = pickForeign([D.seeded.d2city || '']);
    if (c) {
      D.seeded.d2city = c.id;
      const add = G.seedCity(c, 0.0013, { sonar: false });
      G.addLog('EPI', `UNVERIFIED CLUSTER // ${c.name.toUpperCase()} // ${Math.round(add * 1e6)} SUSPECTED CASES // LOCAL CLINICS OVERWHELMED`, { cityId: c.id });
    }
  }
  if (dayNumber === domesticDay && !D.seeded.d6) {
    D.seeded.d6 = true;
    const pool = homeCitiesFor(S).filter(c => !c.collapsed);
    if (pool.length) {
      const seat = S.byId ? S.byId.get(N.seatCityId) : null;
      const c = pool.find(x => x.id !== (seat && seat.id)) || pool[0];
      const add = G.seedCity(c, Math.max(0.002, c.pop * 0.00035), { sonar: false });
      c.reported = true;
      if (D.firstCaseDay == null) D.firstCaseDay = dayNumber;
      G.addLog('EPI', `CONFIRMED DOMESTIC CLUSTER // ${c.name.toUpperCase()} // ${Math.round(add * 1e6)} CASES // QUARANTINE ZONE DECLARED`, { cityId: c.id });
      if (G.addAlert) G.addAlert('pathogen', `CONFIRMED DOMESTIC CLUSTER // ${c.name.toUpperCase()} // PHASE II BEGINS`, { ttlMs: 9500 });
    }
  }
}

function homeCitiesFor(S) {
  const N = S.nation;
  return S.cities.filter(c => c.country === N.key);
}

function updateGrids(G, S, dayNumber, ctx) {
  const N = S.nation, G2 = S.grids, fx = computeFx(S);
  const cfg = difficultyOf(S);
  const p = G2.power, w = G2.water;
  refreshGrids(S);

  // Power balance
  const pCov = p.capacityMW / Math.max(1, p.demandMW);
  let pTarget = pCov >= 1.12 ? 96 : pCov >= 1.0 ? 82 : Math.max(12, 82 - (1 - pCov) * 115);
  if (p.harden > 0) pTarget = Math.min(100, pTarget + p.harden * 2);
  p.stability = clamp(p.stability + (pTarget - p.stability) * 0.35, 0, 100);
  // Crews repair line damage (STANDBY maintenance bonus rides on cfg.damage < 1)
  const crewPower = (p.crews || 1) * 11 * fx.repairMult / cfg.damage;
  if (p.damage > 0) p.damage = Math.max(0, p.damage - crewPower * (p.crews >= 3 ? 1.4 : 1));
  // Sabotage / overload events (Phase II onward; tier multiplies the odds and the damage)
  const unrest = G.civilUnrestIndex ? G.civilUnrestIndex() : 30;
  if (dayNumber >= 8) {
    let chance = (0.05 + unrest / 520 + (dayNumber >= 15 ? 0.05 : 0)) * fx.sabotageMult * cfg.sabotage;
    if (Math.random() < chance) {
      const dmg = Math.round(p.demandMW * (0.16 + Math.random() * 0.16) * (1 - p.harden * 0.1) * cfg.damage);
      p.damage += dmg;
      p.stability = Math.max(0, p.stability - 12);
      p.lastHitDay = dayNumber;
      G.addLog('GOV', `SUBSTATION SABOTAGE // ${Math.round(dmg)} MW OFFLINE // REPAIR CREWS DISPATCHED`, {});
      if (G.addAlert) G.addAlert('med', `GRID SABOTAGE // ${Math.round(dmg)} MW OFFLINE // STABILITY FALLING`, { ttlMs: 8000 });
    }
  }
  // NO HOPE: undefended power plants fail under pressure.
  if (cfg.nuclearRisk >= 2 && p.harden === 0 && dayNumber >= 8) {
    const failChance = 0.09 * fx.sabotageMult * cfg.sabotage * (unrest / 60);
    if (Math.random() < failChance) {
      const dmg = Math.round(p.demandMW * (0.20 + Math.random() * 0.14) * cfg.damage);
      p.damage += dmg;
      p.stability = Math.max(0, p.stability - 18);
      w.contamination = clamp(w.contamination + 8, 0, 100);
      G.addLog('GOV', `POWER PLANT FAILURE // ${Math.round(dmg)} MW LOST // UNDEFENDED GRID // HARDEN NODES TO PREVENT`, {});
      if (G.addAlert) G.addAlert('med', `POWER PLANT FAILURE // ${Math.round(dmg)} MW LOST // BLACKOUT RISK`, { ttlMs: 9500 });
    }
  }
  // Nuclear meltdown risk when sites are overrun (tier multiplier; undefended sites burn hotter on NO HOPE)
  if (p.nuclear > 0 && dayNumber >= 12) {
    const undef = p.harden ? 0.5 : (cfg.nuclearRisk >= 2 ? 1.35 : 0.8);
    const risk = p.nuclear * 0.018 * cfg.nuclearRisk * (unrest / 100 + ctx.globalPrev * 2 + ctx.homeInfPrev * 2) * undef;
    if (Math.random() < risk) {
      const dmg = Math.round(p.capacityMW * 0.45);
      p.damage = Math.min(p.demandMW * 2.5, p.damage + dmg);
      p.stability = Math.max(0, p.stability - 30);
      w.contamination = clamp(w.contamination + 22, 0, 100);
      G.addLog('GOV', `NUCLEAR SITE OVERRUN // REACTOR SCRAMMED // ${dmg} MW LOST // RADIATION CLOUD RISING`, {});
      if (G.addAlert) G.addAlert('med', `NUCLEAR EMERGENCY // REACTOR OVERRUN // GRID AND WATER HIT`, { ttlMs: 11000 });
      if (p.damage >= p.capacityMW * 1.2) { p.stability = 0; w.crisis = true; p.irradiated = true; }
      N.inflation = clamp(N.inflation + 0.6 * cfg.inflation, 0, 30);
    }
  }
  refreshGrids(S);
  p.effectiveMW = Math.max(0, p.capacityMW - p.damage);
  const pBlackout = p.effectiveMW < p.demandMW * cfg.blackoutThresh || p.stability < cfg.stabFloor;
  const wasBlackout = p.blackout;
  p.blackout = pBlackout;
  if (pBlackout) {
    p.blackoutDays = (p.blackoutDays || 0) + 1;
    if (!wasBlackout) {
      G.addLog('GOV', `ROLLING BLACKOUTS // GRID SHORT ${Math.max(0, Math.round(p.demandMW - p.effectiveMW))} MW // HOSPITALS ON BACKUP DIESEL`, {});
      if (G.addAlert) G.addAlert('med', `ROLLING BLACKOUTS // GRID STABILITY ${Math.round(p.stability)}% // ICU & COMMS DEGRADED`, { ttlMs: 9000 });
    }
  } else if (wasBlackout) {
    G.addLog('GOV', `POWER RESTORED // GRID STABLE AT ${Math.round(p.stability)}%`, {});
  }

  // Water balance
  const wCov = w.capacityML / Math.max(1, w.demandML);
  let wTarget = wCov >= 1.1 ? 96 : wCov >= 1.0 ? 84 : Math.max(14, 84 - (1 - wCov) * 120);
  w.pressure = clamp(w.pressure + (wTarget - w.pressure) * 0.35, 0, 100);
  if (w.damage > 0) w.damage = Math.max(0, w.damage - (w.crews || 1) * 4 * fx.repairMult / cfg.damage);
  // Contamination dynamics
  const cTarget = clamp(
    6 + ctx.homeInfPrev * 90 + ctx.globalPrev * 18
    + Math.max(0, 2 - (w.treatment + w.chlorination)) * 5
    - w.chlorination * 4.5 - (U_fxRepair(fx)),
    2, 100);
  w.contamination = clamp(w.contamination + (cTarget - w.contamination) * 0.22 + (w.crisis ? 0.4 : 0), 0, 100);
  if (dayNumber >= 8) {
    let chance = (0.04 + unrest / 700 + (dayNumber >= 15 ? 0.03 : 0)) * (1 - w.harden * 0.22) * cfg.waterContam;
    if (Math.random() < chance) {
      const dmg = Math.round(w.demandML * (0.14 + Math.random() * 0.14) * (1 - w.harden * 0.1) * cfg.damage);
      w.damage += dmg;
      w.contamination = clamp(w.contamination + 16 * Math.min(1.4, cfg.waterContam), 0, 100);
      w.lastHitDay = dayNumber;
      G.addLog('GOV', `WATER MAIN SABOTAGE // ${Math.round(dmg)} ML/D LOST // RESERVOIR CONTAMINATION RISK RISING`, {});
    }
  }
  refreshGrids(S);
  w.effectiveML = Math.max(0, w.capacityML - w.damage);
  const wCrisis = w.effectiveML < w.demandML * cfg.waterThresh || w.contamination > 58 || w.pressure < cfg.pressFloor;
  const wasCrisis = w.crisis;
  w.crisis = wCrisis;
  if (wCrisis) {
    w.crisisDays = (w.crisisDays || 0) + 1;
    if (!wasCrisis) {
      G.addLog('GOV', `WATER GRID FAILING // PRESSURE ${Math.round(w.pressure)}% // CONTAMINATION ${Math.round(w.contamination)}% // SECONDARY DISEASE RISK`, {});
      if (G.addAlert) G.addAlert('med', `WATER CONTAMINATION // ${Math.round(w.contamination)}% // MASS PANIC RISING`, { ttlMs: 9000 });
    }
  } else if (wasCrisis) {
    G.addLog('GOV', `WATER GRID STABILISED // PRESSURE ${Math.round(w.pressure)}%`, {});
  }
}

function U_fxRepair(fx) {
  return (fx.biodef || 0) * 1.5;
}

function updateEconomy(G, S, dayNumber, ctx) {
  const N = S.nation, fx = computeFx(S);
  const cfg = difficultyOf(S);
  const sc = cfg.supplyCascade;
  const N_s = N.sectors;
  const pd = demandOf(N.pop);

  // Supply chain integrity (tier multiplier drives collapse cascades)
  const supplyTarget = clamp(
    100 - (ctx.closedPorts * 2.2 + ctx.lockedCount * 1.4 + ctx.revoltsCount * 4 + ctx.collapsedCount * 1.2
    + (fx.blackout ? 10 : 0) + (fx.waterCrisis ? 8 : 0) + ctx.homeInfPrev * 32 + (fx.stalled ? 5 : 0)) * sc
    - ((N_s.energy || 0) === 0 ? 6 : 0) + (N_s.logistics || 0) * 0.9,
    8, 100);
  N.supplyIntegrity = clamp(N.supplyIntegrity + (supplyTarget - N.supplyIntegrity) * 0.3, 5, 100);

  // GDP index: growth vs war damage
  const taxDrag = Math.max(0, N.taxRate - 25) * 0.0042 + Math.max(0, N.taxRate - 40) * 0.004;
  const stimulus = N.interestRate < N.inflation - 1.0;
  const tight = N.interestRate > N.inflation + 3.0;
  const war = ctx.homeInfPrev * 0.9 + ctx.lockedCount * 0.012 + ctx.revoltsCount * 0.03 + ctx.collapsedCount * 0.05
    + ctx.globalPrev * 0.5 + (fx.blackout ? 0.12 : 0) + (fx.waterCrisis ? 0.10 : 0) + (fx.stalled ? 0.04 : 0);
  const gPct = clamp(N.baseGrowth * 0.028 - taxDrag + (stimulus ? 0.035 : 0) - (tight ? 0.045 : 0) - war
    + Math.max(0, N.supplyIntegrity - 80) * 0.0008 - Math.max(0, N.inflation - 8) * 0.012, -1.1, 0.22);
  N.gdpIndex = Math.max(0.22, N.gdpIndex * (1 + gPct / 100));
  N.gdp = r2(N.gdpBase * N.gdpIndex);
  N.growth = r2(gPct);

  // Unemployment
  const unTarget = clamp(
    4.6 + (100 - N.supplyIntegrity) * 0.13 + ctx.closedPorts * 0.5 + ctx.lockedCount * 0.35
    + (fx.blackout ? 2.2 : 0) + (fx.stalled ? 1.4 : 0) - (N_s.logistics || 0) * 0.5 - (stimulus ? 1.2 : 0)
    + Math.max(0, N.taxRate - 35) * 0.06 + (fx.waterCrisis ? 0.9 : 0),
    2.2, 48);
  N.unemployment = clamp(N.unemployment + (unTarget - N.unemployment) * 0.25, 1.5, 55);

  // Inflation
  const debtRatio = N.debt / Math.max(1, N.gdp * 30);
  const infTarget = clamp(
    1.5 + Math.max(0, 2.4 - N.interestRate) * 0.55 + Math.max(0, N.taxRate - 30) * 0.02
    + debtRatio * 9 + (100 - N.supplyIntegrity) * 0.035 + (fx.blackout ? 0.45 : 0) + (fx.waterCrisis ? 0.35 : 0)
    - Math.max(0, N.interestRate - 3) * 0.24,
    0.2, 28);
  N.inflation = clamp(N.inflation + (infTarget * cfg.inflation - N.inflation) * 0.22, 0.2, 30);

  // Black market
  const bmTarget = clamp(
    (100 - N.supplyIntegrity) * 0.55 * sc + (N.foodReserve < 35 ? 14 : 0) + (fx.blackout ? 8 : 0) + (fx.waterCrisis ? 8 : 0)
    + Math.max(0, N.unemployment - 6) * 1.2 + Math.max(0, N.taxRate - 30) * 0.8
    - ((S.forces.units.police || 0) * 0.9 + (S.forces.units.riot || 0) * 1.4) + (fx.stalled ? 4 : 0),
    0, 100);
  N.blackMarket = clamp(N.blackMarket + (bmTarget - N.blackMarket) * 0.3, 0, 100);

  // Sector outputs
  N.foodReserve = clamp(N.foodReserve + (N_s.agri || 0) * 3.0 - 2.0 - ctx.homeInfPrev * 36 - ctx.globalPrev * 6, 0, 100);

  // Revenue
  const compliance = clamp(1 - N.corruption / 300 - N.blackMarket / 350 - (1 - N.trust / 100) * 0.15, 0.42, 1);
  // GDP income multiplier for the active tier (tax, exports and municipal GDP funding).
  N.taxRevenue = r2(N.gdp * (N.taxRate / 100) * compliance * cfg.gdp);
  const portFactor = clamp(1 - ctx.closedPorts * 0.06 - ctx.globalPrev * 0.8, 0.35, 1);
  N.exports = r2((N_s.logistics || 0) * N.gdpBase * 0.014 * portFactor * cfg.gdp);
  let contrib = 0;
  for (const m of S.coalition.members) contrib += m.contrib * clamp(0.55 + m.relation / 250, 0.4, 1.05) * cfg.hoard;
  N.contributions = r2(contrib);
  const econ = G.economySnapshot ? G.economySnapshot() : { net: 0 };
  N.municipal = r2((econ.net || 0) * cfg.gdp);

  // Expenses
  N.sectorSpend = r2(SECTORS.reduce((a, s) => a + (N_s[s.key] || 0), 0) * N.gdpBase * 0.008);
  N.agencySpend = agencyUpkeepTotal(S);
  N.facilitySpend = Mil.facilityUpkeep(S);
  N.forcesUpkeep = r2(S.forces.upkeep || 0);
  const annualRate = 0.035 + clamp(debtRatio * 0.25, 0, 0.22) + (N.creditRating === 'D' ? 0.08 : N.creditRating === 'CCC' ? 0.05 : 0);
  N.debtInterest = r2(N.debt > 0 ? N.debt * annualRate * cfg.interest / 365 * 4.2 : 0); // monthly-cycle servicing on the game clock
  N.totalIncome = r2(N.taxRevenue + N.exports + N.contributions + N.municipal);
  N.totalExpenses = r2(N.sectorSpend + N.agencySpend + N.facilitySpend + N.forcesUpkeep + N.debtInterest);
  N.net = r2(N.totalIncome - N.totalExpenses);

  S.funds = r2(Math.max(0, S.funds + N.net));
  N.autoBorrow = false;
  if (S.funds <= 0.01 && N.net < 0) {
    const need = Math.abs(N.net) + 20;
    N.debt = r2(N.debt + need);
    S.funds = 20;
    N.autoBorrow = true;
    if (!N._borrowLoggedDay || dayNumber - N._borrowLoggedDay >= 3) {
      N._borrowLoggedDay = dayNumber;
      G.addLog('ECO', `DEFICIT FINANCING // TREASURY EMPTY // EMERGENCY CREDIT +$${Math.round(need)}M ADDED TO DEBT`, {});
    }
  }
  for (const k of ['taxRevenue', 'exports', 'contributions', 'municipal', 'sectorSpend', 'agencySpend', 'facilitySpend', 'forcesUpkeep', 'debtInterest', 'totalIncome', 'totalExpenses', 'net']) {
    if (!Number.isFinite(N[k])) N[k] = 0;
  }
  const newRating = creditRatingFor(N.debt, N.gdp);
  if (newRating !== N.creditRating) {
    const worse = ['AAA', 'AA', 'A', 'BBB', 'BB', 'B', 'CCC', 'D'].indexOf(newRating) > ['AAA', 'AA', 'A', 'BBB', 'BB', 'B', 'CCC', 'D'].indexOf(N.creditRating);
    if (worse) G.addLog('ECO', `CREDIT DOWNGRADE // ${N.creditRating} > ${newRating} // BORROWING COSTS RISE`, {});
    else G.addLog('ECO', `CREDIT UPGRADE // ${N.creditRating} > ${newRating}`, {});
    N.creditRating = newRating;
  }
}

function updateCoalition(G, S, dayNumber, ctx) {
  const C = S.coalition, N = S.nation;
  const fx = computeFx(S);
  const cfg = difficultyOf(S);

  // Members: data sharing, contribution morale drift, neglect, defection pressure under collapse
  for (let i = C.members.length - 1; i >= 0; i--) {
    const m = C.members[i];
    const idle = dayNumber - (m.lastInteractDay || m.since || dayNumber);
    let drift = -0.9 * cfg.trustDrift * cfg.defection;
    if (idle > 4) drift -= (idle - 4) * 0.5 * cfg.defection;
    const countries = S.cities.filter(c => c.country === m.country);
    if (countries.some(c => c.collapsed)) drift -= 2.5 * cfg.defection;
    if (ctx.globalPrev > 0.03) drift -= 0.6 * cfg.defection;
    if (ctx.globalPrev > 0.01 && cfg.defection > 1.2) drift -= ctx.globalPrev * 100 * 0.35 * cfg.defection;
    m.relation = clamp(m.relation + drift, 0, 100);
    if (m.relation < cfg.exitAt) {
      C.members.splice(i, 1);
      C.relations[m.country] = Math.max(cfg.exitAt - 8, m.relation);
      G.addLog('GOV', `COALITION EXIT // ${m.country.toUpperCase()} LEAVES THE PACT // BORDERS CLOSING`, {});
      if (G.addAlert) G.addAlert('gov', `COALITION EXIT // ${m.country.toUpperCase()} // CONTRIBUTIONS AND DATA SHARING LOST`, { ttlMs: 9000 });
      continue;
    }
    // Honest outbreak data: members report once any case exists. Higher tiers gate this behind relation.
    if (S.role === 'c2' && (cfg.shareRel <= 0 || m.relation >= cfg.shareRel)) {
      for (const c of countries) if (c.infected > 4e-6 && !c.reported) c.reported = true;
    }
  }

  // Non-member relations drift toward baseline (low-trust tiers start lower)
  for (const country of S.countries) {
    if (country === N.key || C.members.some(m => m.country === country)) continue;
    const base = 42 + (hashStr(country) % 14) - cfg.trustBase;
    const cur = typeof C.relations[country] === 'number' ? C.relations[country] : base;
    C.relations[country] = clamp(cur + (base - cur) * 0.05, 0, 100);
  }

  // Consent: countries that accept C2 authority share outbreak data. Below the threshold they withhold it.
  if (S.role === 'c2') {
    for (const country of S.countries) {
      if (country === N.key || C.members.some(m => m.country === country)) continue;
      if (!consentOf(S, country).ok) continue;
      for (const c of S.cities) if (c.country === country && !c.reported && c.infected > 4e-6) c.reported = true;
    }
  }

  // Daily budgets are charged in updateEconomy; agency effects live in computeFx.
  C.cloutMax = clamp(Math.round(N.clout + C.members.length * 3 + C.custom.length * 2 - Math.floor(C.cloutSpent / 25)), 20, 100);
  C.clout = r2(clamp(C.clout + 1.4, 0, C.cloutMax));

  // Coalition data sharing also reveals member cities on tick (already handled on add).
  if (S.role === 'c2' && fx.cdcPower > 0 && fx.labsOn) {
    // CDC contact tracing occasionally flags a home cluster early.
    for (const c of S.cities) {
      if (c.country === N.key && !c.reported && c.infected / c.pop >= 0.004) c.reported = true;
    }
  }
}

/* ── diplomatic envoy queue (enactment timers; ticked inside the fixed sim interval) ── */

export const DIPLO_HOURS = { grant: 6, aid: 10, intel: 4, support: 8, invite: 12 };
export const DIPLO_LABEL = { grant: 'DIPLOMATIC GRANT', aid: 'MEDICAL AID AIRLIFT', intel: 'INTELLIGENCE SHARE', support: 'COALITION SUPPORT', invite: 'COALITION INVITATION' };

function applyDiplo(G, S, d) {
  const C = S.coalition, country = d.country;
  const m = C.members.find(x => x.country === country);
  const setRel = v => { if (m) m.relation = clamp(v, 0, 100); else C.relations[country] = clamp(v, 0, 100); };
  const rel = m ? m.relation : relationOf(S, country);
  const touch = () => { if (m) m.lastInteractDay = S.day; };
  const done = (logTag, logText, alertText) => {
    if (G.addLog) G.addLog(logTag, logText, {});
    if (G.addAlert) G.addAlert('gov', alertText, { ttlMs: 8000 });
  };
  if (d.kind === 'grant') {
    setRel(rel + 18); touch();
    AI.onDiploAid(S, country, 'grant');
    AI.nudgeJca(S, country, 12);
    done('GOV', `DIPLOMATIC GRANT ENACTED // $${d.amount}M DELIVERED TO ${country.toUpperCase()} // RELATION ${Math.round(clamp(rel + 18, 0, 100))}`, `GRANT ENACTED // ${country.toUpperCase()} // RELATION +18`);
  } else if (d.kind === 'aid') {
    const cities = S.cities.filter(c => c.country === country && c.infected > 4e-6 && !c.collapsed);
    for (const c of cities) { const k = c.infected * 0.05; c.infected -= k; S.casualties += k; }
    if (S.role === 'c2') for (const c of cities) c.reported = true;
    const bump = 10 + (cities.length ? 8 : 0);
    setRel(rel + bump); touch();
    AI.onDiploAid(S, country, 'aid');
    AI.nudgeJca(S, country, 10);
    done('WHO', `MEDICAL AID AIRLIFT LANDED // ${country.toUpperCase()} // RELATION +${bump}${cities.length ? ' // 5% CASES TREATED' : ''}`, `AID AIRLIFT LANDED // ${country.toUpperCase()} // RELATION +${bump}`);
  } else if (d.kind === 'intel') {
    setRel(rel + 6); touch();
    AI.nudgeJca(S, country, 6);
    for (const c of S.cities) if (c.country === country && c.infected > 4e-6) c.reported = true;
    done('GOV', `INTELLIGENCE SHARE ENACTED // ${country.toUpperCase()} // RELATION +6 // OUTBREAK DATA RELEASED`, `INTEL SHARE ENACTED // ${country.toUpperCase()} // RELATION +6`);
  } else if (d.kind === 'support' && m) {
    m.relation = clamp(m.relation + 16, 0, 100); m.lastInteractDay = S.day;
    AI.nudgeJca(S, country, 8);
    for (const c of S.cities) if (c.country === country && !c.collapsed && !c.revolt) c.morale = Math.min(100, c.morale + 6);
    done('GOV', `COALITION SUPPORT ENACTED // ${country.toUpperCase()} // RELATION +16 // MORALE +6`, `SUPPORT PACKAGE ENACTED // ${country.toUpperCase()} // RELATION +16`);
  } else if (d.kind === 'invite') {
    if (m) return;
    if (d.success) {
      C.members.push({ country, since: S.day, relation: d.rel, contrib: d.weight, lastInteractDay: S.day });
      delete C.relations[country];
      AI.nudgeJca(S, country, 25);
      if (S.role === 'c2') for (const c of S.cities) if (c.country === country && c.infected > 4e-6) c.reported = true;
      if (G.addLog) G.addLog('GOV', `COALITION EXPANDED // ${country.toUpperCase()} SIGNS THE PACT // +$${d.weight}M/DAY // OUTBREAK DATA SHARED`, {});
      if (G.addAlert) G.addAlert('gov', `${country.toUpperCase()} JOINS THE GLOBAL COALITION // +$${d.weight}M/DAY`, { ttlMs: 9500 });
    } else {
      C.relations[country] = clamp(rel + 4, 0, 100);
      if (G.addLog) G.addLog('GOV', `COALITION INVITATION DECLINED // ${country.toUpperCase()} // RELATION +4`, {});
      if (G.addAlert) G.addAlert('gov', `${country.toUpperCase()} DECLINES COALITION INVITATION // RELATION +4`, { ttlMs: 8000 });
    }
  }
  if (G.audio && G.audio.radio) G.audio.radio();
}

export function processDiplo(G, S) {
  const M = S && S.military;
  if (!M || !Array.isArray(M.diplo) || !M.diplo.length) return;
  for (let i = M.diplo.length - 1; i >= 0; i--) {
    if (S.simHours + 1e-9 < M.diplo[i].doneH) continue;
    applyDiplo(G, S, M.diplo.splice(i, 1)[0]);
  }
}

/* ── player actions ──────────────────────────────────────────────── */

function fail(message) { return { ok: false, message, kind: 'warn' }; }
function pass(G, S, message, kind = 'c', logTag = null, logText = null) {
  refreshFx(S);
  if (logTag && G && G.addLog) G.addLog(logTag, logText || message);
  return { ok: true, message, kind };
}

export function action(G, key, payload = {}) {
  const S = G && G.state;
  if (!S || !S.nation) return fail('NATIONAL COMMAND OFFLINE');
  if (!S.started || S.ended) return fail('NO ACTIVE OPERATION');
  const N = S.nation;

  switch (key) {
    case 'policy': {
      if (typeof payload.taxRate === 'number' && isFinite(payload.taxRate)) {
        N.taxRate = clamp(Math.round(payload.taxRate), 0, 60);
      }
      if (typeof payload.interestRate === 'number' && isFinite(payload.interestRate)) {
        N.interestRate = clamp(Math.round(payload.interestRate * 2) / 2, 0, 15);
      }
      refreshFx(S);
      return { ok: true, silent: true, message: 'POLICY SET', kind: 'c' };
    }
    case 'bond': {
      S.funds = r2(S.funds + BOND_AMOUNT);
      N.debt = r2(N.debt + BOND_AMOUNT);
      N.inflation = clamp(N.inflation + 0.35 * difficultyOf(S).inflation, 0, 30);
      N.creditRating = creditRatingFor(N.debt, N.gdp);
      return pass(G, S, `EMERGENCY BOND ISSUED // +$${BOND_AMOUNT}M // DEBT $${Math.round(N.debt)}M // RATING ${N.creditRating}`, 'c',
        'ECO', `EMERGENCY BOND ISSUED // +$${BOND_AMOUNT}M // DEBT $${Math.round(N.debt)}M // RATING ${N.creditRating}`);
    }
    case 'sector': {
      const def = SECTORS.find(s => s.key === payload.sector);
      if (!def) return fail('UNKNOWN SECTOR');
      const cur = N.sectors[def.key] || 0;
      const next = clamp(cur + (payload.delta > 0 ? 1 : -1), 0, 5);
      if (next === cur) return fail(payload.delta > 0 ? `${def.short} AT MAX FUNDING` : `${def.short} ALREADY UNFUNDED`);
      N.sectors[def.key] = next;
      refreshForces(S);
      return pass(G, S, `${def.short} FUNDING LEVEL ${next}/5`, 'c',
        next > cur ? 'ECO' : null, `${def.name} ${next > cur ? 'FUNDED' : 'CUT'} // LEVEL ${next}/5`);
    }
    case 'grid_build': {
      const gridKey = payload.grid === 'water' ? 'water' : 'power';
      const list = gridKey === 'power' ? POWER_PLANTS : WATER_PLANTS;
      const def = list.find(p => p.key === payload.type);
      if (!def) return fail('UNKNOWN FACILITY');
      const G2 = S.grids[gridKey];
      const count = G2[def.key] || 0;
      if (count >= def.max) return fail(`${def.name} // BUILD LIMIT REACHED`);
      const cost = Math.round(def.cost * (1 + 0.22 * count));
      if (S.funds < cost) return fail(`INSUFFICIENT FUNDS // NEED $${cost}M`);
      S.funds = r2(S.funds - cost);
      G2[def.key] = count + 1;
      if (gridKey === 'power') G2.stability = clamp(G2.stability + 4, 0, 100);
      else if (def.key === 'chlorination') G2.contamination = clamp(G2.contamination - 6, 0, 100);
      refreshGrids(S);
      refreshForces(S);
      const addTxt = `+${def.add} ${def.unit}`;
      return pass(G, S, `${def.name} ONLINE // ${addTxt} // -$${cost}M`, 'c',
        'ECO', `${def.name} COMMISSIONED // +${def.add} ${def.unit} // -$${cost}M`);
    }
    case 'grid_harden': {
      const gridKey = payload.grid === 'water' ? 'water' : 'power';
      const G2 = S.grids[gridKey];
      const lvl = G2.harden || 0;
      if (lvl >= 3) return fail('FORTIFICATION MAXED');
      const cost = GRID_HARDEN_COST[gridKey][lvl];
      if (S.funds < cost) return fail(`INSUFFICIENT FUNDS // NEED $${cost}M`);
      S.funds = r2(S.funds - cost);
      G2.harden = lvl + 1;
      refreshFx(S);
      return pass(G, S, `${gridKey === 'power' ? 'POWER' : 'WATER'} NODES HARDENED // TIER ${lvl + 1}/3 // -$${cost}M`, 'c',
        'ECO', `${gridKey.toUpperCase()} GRID HARDENED // TIER ${lvl + 1}/3 // SABOTAGE RESISTANCE UP`);
    }
    case 'grid_repair': {
      const gridKey = payload.grid === 'water' ? 'water' : 'power';
      const G2 = S.grids[gridKey];
      const hasDamage = G2.damage > 0.5 || (gridKey === 'power' ? G2.blackout : G2.crisis);
      if (!hasDamage) return fail('NO GRID DAMAGE TO REPAIR');
      if (S.funds < GRID_REPAIR_COST) return fail(`INSUFFICIENT FUNDS // NEED $${GRID_REPAIR_COST}M`);
      S.funds = r2(S.funds - GRID_REPAIR_COST);
      G2.damage = Math.max(0, r2(G2.damage * 0.25));
      if (gridKey === 'power') G2.stability = clamp(G2.stability + 22, 0, 100);
      else { G2.pressure = clamp(G2.pressure + 20, 0, 100); G2.contamination = clamp(G2.contamination - 14, 0, 100); }
      refreshGrids(S);
      return pass(G, S, `EMERGENCY REPAIR CREW DISPATCHED // ${gridKey.toUpperCase()} GRID RESTORED // -$${GRID_REPAIR_COST}M`, 'c',
        'ECO', `EMERGENCY REPAIR // ${gridKey.toUpperCase()} GRID CAPACITY RESTORED // -$${GRID_REPAIR_COST}M`);
    }
    case 'grid_crews': {
      const gridKey = payload.grid === 'water' ? 'water' : 'power';
      const G2 = S.grids[gridKey];
      if ((G2.crews || 1) >= 3) return fail('REPAIR CREWS AT MAXIMUM (3)');
      if (S.funds < GRID_CREW_COST) return fail(`INSUFFICIENT FUNDS // NEED $${GRID_CREW_COST}M`);
      S.funds = r2(S.funds - GRID_CREW_COST);
      G2.crews = (G2.crews || 1) + 1;
      return pass(G, S, `REPAIR CREW HIRED // ${gridKey.toUpperCase()} GRID CREWS ${G2.crews}/3 // -$${GRID_CREW_COST}M`, 'c');
    }
    case 'grid_chlorinate': {
      const G2 = S.grids.water;
      if (S.funds < CHLORINATE_COST) return fail(`INSUFFICIENT FUNDS // NEED $${CHLORINATE_COST}M`);
      S.funds = r2(S.funds - CHLORINATE_COST);
      G2.contamination = clamp(G2.contamination - 28, 0, 100);
      return pass(G, S, `EMERGENCY CHLORINATION RUN // CONTAMINATION -28% // -$${CHLORINATE_COST}M`, 'c',
        'ECO', `EMERGENCY CHLORINATION // RESERVOIR CONTAMINATION CUT // -$${CHLORINATE_COST}M`);
    }
    case 'agency_charter': {
      const key2 = payload.agency === 'who' ? 'who' : payload.agency === 'cdc' ? 'cdc' : null;
      const cat = key2 ? AGENCY_CATALOG[key2] : null;
      if (!cat) return fail('UNKNOWN AGENCY');
      const C = S.coalition;
      const ag = C.agencies[key2];
      if (!ag) return fail('AGENCY RECORD MISSING');
      if (ag.chartered) return fail(`${cat.short} ALREADY CHARTERED`);
      if (S.funds < cat.foundCost) return fail(`INSUFFICIENT FUNDS // NEED $${cat.foundCost}M`);
      if (C.clout < cat.foundClout) return fail(`INSUFFICIENT DIPLOMATIC CLOUT // NEED ${cat.foundClout}`);
      S.funds = r2(S.funds - cat.foundCost);
      C.clout = r2(C.clout - cat.foundClout);
      C.cloutSpent = (C.cloutSpent || 0) + cat.foundClout;
      ag.chartered = true;
      ag.foundedDay = S.day;
      return pass(G, S, `${cat.short} CHARTERED // HQ FOUNDED // -$${cat.foundCost}M // -${cat.foundClout} CLOUT // NOW PROCURE & STAFF IT`, 'c',
        'GOV', `NEW AGENCY CHARTER // ${cat.name} // HQ FOUNDED IN ${N.capital} // FACILITY UPKEEP $${cat.upkeep}M/DAY`);
    }
    case 'agency_found': {
      const m = MANDATES[payload.mandate];
      if (!m) return fail('UNKNOWN MANDATE');
      const C = S.coalition;
      if (C.custom.some(x => x.mandate === m.key)) return fail(`${m.short} ALREADY CHARTERED`);
      if (S.funds < AGENCY_FOUND_COST) return fail(`INSUFFICIENT FUNDS // NEED $${AGENCY_FOUND_COST}M`);
      if (C.clout < AGENCY_FOUND_CLOUT) return fail(`INSUFFICIENT DIPLOMATIC CLOUT // NEED ${AGENCY_FOUND_CLOUT}`);
      S.funds = r2(S.funds - AGENCY_FOUND_COST);
      C.clout = r2(C.clout - AGENCY_FOUND_CLOUT);
      C.cloutSpent = (C.cloutSpent || 0) + AGENCY_FOUND_CLOUT;
      C.founded = (C.founded || 0) + 1;
      const id = `AG-${C.founded}`;
      const agency = initAgency(null, {
        id, key: id, mandate: m.key, name: m.name, short: m.short, chartered: true, foundedDay: S.day,
        upkeep: AGENCY_UPKEEP_CUSTOM, desks: 4
      });
      C.custom.push(agency);
      return pass(G, S, `${m.short} CHARTERED // MANDATE HQ FOUNDED // -$${AGENCY_FOUND_COST}M // -${AGENCY_FOUND_CLOUT} CLOUT // NOW PROCURE & STAFF IT`, 'c',
        'GOV', `NEW GLOBAL AGENCY // ${m.name} // CHARTER SIGNED IN ${N.capital}`);
    }
    case 'agency_order': {
      const ag = agencyOf(S, payload.agency);
      if (!ag) return fail('AGENCY NOT FOUND');
      if (!ag.chartered) return fail('AGENCY NOT CHARTERED // CHARTER THE HQ FIRST');
      const item = PROCUREMENT_ITEMS.find(i => i.key === payload.item);
      if (!item) return fail('UNKNOWN PROCUREMENT ITEM');
      const pending = (ag.deliveries || []).filter(d => d.item === item.key).length;
      const have = item.consumable ? ((ag.stock.ppe || 0) + pending) : ((ag.items[item.key] || 0) + pending);
      if (have >= item.max) return fail(item.consumable ? `${item.short} // STOCK AT MAX (${item.max} LOTS)` : `${item.short} // INSTALL LIMIT REACHED`);
      if (S.funds < item.cost) return fail(`INSUFFICIENT FUNDS // NEED $${item.cost}M`);
      S.funds = r2(S.funds - item.cost);
      if (!Array.isArray(ag.deliveries)) ag.deliveries = [];
      ag.deliveries.push({ item: item.key, arriveH: r2(S.simHours + item.hours), orderedDay: S.day, cost: item.cost });
      return pass(G, S, `${agencyShort(ag)} // ${item.short} ORDERED // -$${item.cost}M // DELIVERY IN ${item.hours}H`, 'c');
    }
    case 'agency_hire': {
      const C = S.coalition;
      const ag = agencyOf(S, payload.agency);
      if (!ag) return fail('AGENCY NOT FOUND');
      if (!ag.chartered) return fail('AGENCY NOT CHARTERED // CHARTER THE HQ FIRST');
      if (!Array.isArray(C.talentPool)) C.talentPool = [];
      const cand = C.talentPool.find(x => x.id === payload.cand);
      if (!cand) return fail('CANDIDATE NO LONGER AVAILABLE');
      if ((ag.staff || []).length >= (ag.desks || 4)) return fail(`${agencyShort(ag)} DESKS FULL // ${ag.desks || 4}/${ag.desks || 4} // POACH OR EXPAND ROSTER ELSEWHERE`);
      if (S.funds < cand.bonus) return fail(`INSUFFICIENT FUNDS // SIGNING BONUS $${cand.bonus}M`);
      const role = STAFF_ROLES[cand.role];
      S.funds = r2(S.funds - cand.bonus);
      C.staffSeq = (C.staffSeq || 0) + 1;
      const sp = { id: `SP-${C.staffSeq}`, name: cand.name, role: cand.role, tier: cand.tier, skill: cand.skill, salary: cand.salary, hiredDay: S.day };
      ag.staff.push(sp);
      C.talentPool = C.talentPool.filter(x => x.id !== cand.id);
      fillPool(C);
      return pass(G, S, `${cand.name} HIRED // ${role ? role.short : cand.role} ${STAFF_TIERS[cand.tier] ? STAFF_TIERS[cand.tier].short : ''} // ${agencyShort(ag)} // -$${cand.bonus}M BONUS // $${cand.salary}M/D`, 'c',
        'GOV', `PERSONNEL // ${cand.name} JOINS ${agencyShort(ag)} AS ${role ? role.name : cand.role} // SKILL ${cand.skill}`);
    }
    case 'agency_poach': {
      const to = agencyOf(S, payload.agency);
      const from = agencyOf(S, payload.from);
      if (!to || !from || to === from) return fail('INVALID POACH ORDER');
      if (!to.chartered) return fail('TARGET AGENCY NOT CHARTERED');
      const sp = (from.staff || []).find(p => p.id === payload.staff);
      if (!sp) return fail('SPECIALIST NOT FOUND');
      if ((to.staff || []).length >= (to.desks || 4)) return fail(`${agencyShort(to)} DESKS FULL // ${to.staff.length}/${to.desks || 4}`);
      const fee = Math.round(sp.skill * 14 + sp.salary * 1.5);
      if (S.funds < fee) return fail(`INSUFFICIENT FUNDS // POACH FEE $${fee}M`);
      S.funds = r2(S.funds - fee);
      from.staff = from.staff.filter(p => p.id !== sp.id);
      sp.salary = r2(sp.salary * 1.20);
      sp.poachedFrom = agencyShort(from);
      sp.hiredDay = S.day;
      to.staff.push(sp);
      return pass(G, S, `${sp.name} POACHED // ${agencyShort(from)} > ${agencyShort(to)} // -$${fee}M // SALARY $${sp.salary}M/D`, 'c',
        'GOV', `TALENT POACHED // ${sp.name} LEAVES ${agencyShort(from)} FOR ${agencyShort(to)} // RETENTION RAISE $${sp.salary}M/DAY`);
    }
    case 'agency_dismiss': {
      const ag = agencyOf(S, payload.agency);
      if (!ag) return fail('AGENCY NOT FOUND');
      const sp = (ag.staff || []).find(p => p.id === payload.staff);
      if (!sp) return fail('SPECIALIST NOT FOUND');
      ag.staff = ag.staff.filter(p => p.id !== sp.id);
      return pass(G, S, `${sp.name} DISMISSED // ${agencyShort(ag)} // SALARY SAVED $${sp.salary}M/D`, 'c');
    }
    case 'diplo': {
      const country = payload.country;
      const kind = payload.kind;
      if (!country || country === N.key) return fail('INVALID NATION');
      if (!S.countries.includes(country)) return fail('NATION NOT TRACKED');
      const commsRec = S.comms && S.comms[country];
      if (commsRec && commsRec.state === 'BLACKOUT') return fail('ACTION BLOCKED // NO LOCAL COMMS');
      const C = S.coalition;
      const popC = popOfCountry(country);
      const weight = Math.round(3 + popC * 0.36);
      const m = C.members.find(x => x.country === country);
      const rel = m ? m.relation : relationOf(S, country);
      const enqueue = (k, extra) => {
        S.military = Mil.ensure(S);
        const startH = S.simHours;
        const hours = DIPLO_HOURS[k] || 6;
        S.military.seq = (S.military.seq || 0) + 1;
        S.military.diplo.push({ id: S.military.seq, kind: k, country, startH, doneH: r2(startH + hours), hours, ...extra });
        return { hours };
      };

      if (kind === 'grant') {
        if (S.funds < 40) return fail('INSUFFICIENT FUNDS // NEED $40M');
        S.funds = r2(S.funds - 40);
        const t = enqueue('grant', { amount: 40 });
        return pass(G, S, `ENVOY DISPATCHED // DIPLOMATIC GRANT TO ${country.toUpperCase()} // -$40M // ENACTMENT IN ${t.hours}H`, 'c',
          'GOV', `DIPLOMATIC ENVOY DEPLOYED // $40M GRANT TO ${country.toUpperCase()} // ENACTMENT ETA ${t.hours}H`);
      }
      if (kind === 'aid') {
        if (S.funds < 30) return fail('INSUFFICIENT FUNDS // NEED $30M');
        S.funds = r2(S.funds - 30);
        const t = enqueue('aid', { amount: 30 });
        return pass(G, S, `AID AIRLIFT LAUNCHED // MEDICAL AID TO ${country.toUpperCase()} // -$30M // ENACTMENT IN ${t.hours}H`, 'c',
          'WHO', `MEDICAL AID AIRLIFT LAUNCHED // ${country.toUpperCase()} // ETA ${t.hours}H`);
      }
      if (kind === 'intel') {
        if (C.lastIntel[country] === S.day) return fail('INTEL SHARE ALREADY USED TODAY');
        C.lastIntel[country] = S.day;
        const t = enqueue('intel', {});
        return pass(G, S, `INTELLIGENCE COURIER SENT // ${country.toUpperCase()} // ENACTMENT IN ${t.hours}H`, 'c',
          'GOV', `INTELLIGENCE COURIER DEPLOYED // ${country.toUpperCase()} // ETA ${t.hours}H`);
      }
      if (kind === 'support' && m) {
        if (S.funds < 25) return fail('INSUFFICIENT FUNDS // NEED $25M');
        S.funds = r2(S.funds - 25);
        const t = enqueue('support', { amount: 25 });
        return pass(G, S, `SUPPORT CONVOY DISPATCHED // ${country.toUpperCase()} // -$25M // ENACTMENT IN ${t.hours}H`, 'c',
          'GOV', `COALITION SUPPORT CONVOY DEPLOYED // ${country.toUpperCase()} // ETA ${t.hours}H`);
      }
      if (kind === 'invite') {
        if (m) return fail(`${country.toUpperCase()} ALREADY IN THE COALITION`);
        const phase = S.escalation.phase || 1;
        const dcfg = difficultyOf(S);
        const need = Math.round((phase >= 3 ? 50 : 60) * dcfg.inviteNeed);
        if (rel < need) return fail(`RELATION TOO LOW // NEED ${need} // CURRENT ${Math.round(rel)}`);
        const cost = 10;
        if (C.clout < cost) return fail(`INSUFFICIENT DIPLOMATIC CLOUT // NEED ${cost}`);
        C.clout = r2(C.clout - cost);
        C.cloutSpent = (C.cloutSpent || 0) + cost;
        const chance = clamp((0.30 + rel / 220 + (C.cloutMax || N.clout) / 420 - weight / 90) * dcfg.invite + dcfg.inviteBonus, 0.05, 0.96);
        const success = Math.random() < chance;
        const t = enqueue('invite', { success, weight, rel });
        return pass(G, S, `COALITION ENVOY SENT // ${country.toUpperCase()} // AWAITING RESPONSE // ENACTMENT IN ${t.hours}H`, 'c',
          'GOV', `COALITION INVITATION DELIVERED TO ${country.toUpperCase()} // RESPONSE ETA ${t.hours}H`);
      }
      return fail('UNKNOWN DIPLOMATIC ACTION');
    }
    case 'mil_facility':
      return Mil.queueFacility(G, S, payload.state, payload.type);
    case 'mil_train':
      return Mil.queueTroop(G, S, payload.state, payload.branch);
    case 'mil_vehicle':
      return Mil.queueVehicle(G, S, payload.state, payload.vehicle);
    case 'mil_dispatch':
      return Mil.dispatch(G, S, payload.state, payload.city, payload.branch, payload.qty);
    case 'force_buy': {
      const def = UNITS.find(u => u.key === payload.unit);
      if (!def) return fail('UNKNOWN UNIT');
      const pick = Mil.facilityForBranch(S, def.key);
      if (!pick) {
        const need = Mil.troopDef(def.key);
        const fac = need ? Mil.FACILITIES[need.facility] : null;
        return fail(`${fac ? fac.short : 'BASE'} REQUIRED // BUILD A BASE IN THE MILITARY COMMAND DRAWER FIRST`);
      }
      return Mil.queueTroop(G, S, pick.state.id, def.key);
    }
    case 'settings_broadcast': {
      if (!S.settings) S.settings = {};
      S.settings.broadcast = S.settings.broadcast === 'compact' ? 'full' : 'compact';
      return { ok: true, message: `DAILY BROADCAST // ${S.settings.broadcast.toUpperCase()}`, kind: 'c' };
    }
    default:
      return fail('UNKNOWN NATIONAL ACTION');
  }
}

/* ── snapshot for UI ─────────────────────────────────────────────── */

export function snapshot(S) {
  if (!S || !S.nation) return null;
  const N = S.nation;
  const C = S.coalition;
  const F = S.forces;
  const p = S.grids.power, w = S.grids.water;
  const fx = N.fx || computeFx(S);
  const dcfg = difficultyOf(S);
  return {
    nation: N, grids: S.grids, coalition: C, forces: F, fx,
    difficulty: dcfg, consentRel: dcfg.consentRel || 55, agencies: allAgencies(S).map(a => agencySnapshot(S, a)),
    phase: phaseOfDay(S.day || 1, S), threat: threatOf(S),
    power: { ...p, stability: Math.round(p.stability), blackout: !!p.blackout },
    water: { ...w, pressure: Math.round(w.pressure), contamination: Math.round(w.contamination), crisis: !!w.crisis },
    rating: N.creditRating,
    clout: C.clout, cloutMax: Math.round(C.cloutMax || N.clout)
  };
}
