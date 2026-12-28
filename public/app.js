// GLOBAL C2 // UI, telemetry, inspectors, console panels and event wiring

import { PATHOGEN_UPGRADES, C2_TECH, C2_BRANCHES, SQUAD_RANKS, ARMORY_GEAR } from './data.js?v=bc36';
import {
  Game, buildNetwork, HOURS_PER_SEC, COSTS,
  RECON_RADIUS_KM, FOB_UPKEEP, FIN_LOCK_PENALTY, FINANCIAL_HUBS,
  HQ_RELOCATE_COST, HQ_INFECTION_ALERT, HQ_REVOLT_GRACE_H, AIR_TYPES, AIR_ORDER, MUTATIONS,
  MORALE_REVOLT, MARTIAL_MORALE_DRAIN,
  VACCINE_COOLDOWN_H,
  JET_KILL_RATE, BOMBER_KILL_RATE, ORBITAL_KILL_RATE,
  formatCount, formatFunds, formatExact, pctText, formatClock, formatLat, formatLon,
  formatDuration, pad2, clamp,
  HQ_RING_KM, SWEEP_H, ARK_FLIGHT_COST, ARK_FLIGHT_MIN_H, ARK_FLIGHT_MAX_H,
  GRANT_COST, GRANT_COOLDOWN_H, RECRUIT_COST, SAMPLE_CURE_BASE, BIO_LAB_MAX, BIO_LAB_COST, BIO_LAB_SAMPLES,
  evaluateCollapseState, COLLAPSE_THRESHOLDS,
  evaluateZoomAudioMix, zoomBandFor, ZOOM_AUDIO_BANDS
} from './engine.js?v=bc36';
import { MapView } from './mapview.js?v=bc36';
import * as Skin from './gore.js?v=bc36';
import { mountZombie } from './zombie.js?v=bc36';
import * as StatsView from './statsview.js?v=bc36';
import * as Nation from './nation.js?v=bc36';
import * as AI from './ai.js?v=bc36';
import * as HqView from './hqview.js?v=bc36';
import * as Mil from './military.js?v=bc36';
import * as MilView from './milview.js?v=bc36';
import { Cctv, classifyFeedStage, FEED_STAGES } from './cctv.js?v=bc36';
import { Intro, readIntroPref, writeIntroPref, readIntroSeen, markIntroSeen } from './intro.js?v=old1';
import * as Bcast from './broadcast.js?v=news1';
import { createAdmin } from './admin.js?v=bc36';
import * as News from './news.js?v=bc36';
import * as WIRE from './wire.js?v=bc36';
import { MenuStage } from './menu.js?v=ai1';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const setText = (el, txt) => { if (el && el.textContent !== txt) el.textContent = txt; };
const fmtLatShort = lat => `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? 'N' : 'S'}`;
const fmtLonShort = lon => { const l = ((lon + 540) % 360) - 180; return `${Math.abs(l).toFixed(1)}°${l >= 0 ? 'E' : 'W'}`; };

const els = {};
const ui = {
  activeTab: 'map',
  unreadLogs: 0,
  commsDirty: true,
  agentsDirty: true,
  lastAgentsHtml: '',
  lastCommsHtml: '',
  lastLogRenderedSeq: 0,
  actionSig: '',
  statusChipsHtml: '',
  lastPromptSync: 0,
  lastCoordSync: 0,
  lastInspectorSync: 0,
  lastCctvText: 0, lastInspSide: 0, inspSideSig: '', inspTab: 'feed', cctvAngle: 0,
  lastMilSync: 0, lastTickerSeq: 0,
  lastLabSync: 0,
  lastAgentsSync: 0,
  lastCommsSync: 0,
  lastHeatSync: 0,
  lastRole: 'standby',
  lastLabFootHtml: '',
  lastAlertsHtml: '',
  lastAlertH: 0,
  lastAlertSync: 0,
  lastStatsHtml: '',
  lastStatsSync: 0,
  lastTopbarSync: 0,
  lastMutSig: '',
  lastDaySig: '',
  lastJcaSig: '',
  airMode: null,
  hqMoveMode: false,
  toastTimer: null,
  selectedFaction: null,
  transitionActive: false,
  introEncore: false,
  transitionTimer: null,
  transitionFadeTimer: null,
  lastAlertTransitionAt: 0,
  lastSaveAt: 0,
  lastTickerSig: '',
  lastTickerSync: 0,
  lastTechSig: '',
  seenAlerts: new Set(),
  pendingNationRole: null,
  broadcastOpen: false,
  broadcastPrevSpeed: 0,
  lastBroadcastId: 0,
  lastBroadcastSync: 0,
  lastHqSync: 0,
  lastBannerSig: '',
  saveTimer: null,
  audioTestTimer: null,
  collapsePref: 'auto',
  collapseStreak: 0,
  collapseSince: 0,
  collapseReason: '',
  collapseTestTimer: null,
  collapseTestRunning: false,
  collapseTestOwned: false,
  introPref: 'first',
  introSeen: false,
  introActive: false
};

const UPGRADE_ICONS = {
  spore: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.2" fill="none" stroke="currentColor" stroke-width="1.2"/><circle cx="10" cy="10" r="2" fill="currentColor"/><path d="M10 1.5v2.3M10 16.2v2.3M1.5 10h2.3M16.2 10h2.3" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
  vector: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="4.5" cy="15" r="2" fill="currentColor"/><circle cx="15.5" cy="5" r="2" fill="currentColor"/><circle cx="15" cy="15.5" r="1.6" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M6 13.6 14 6.2M6.5 15h6.7" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
  stealth: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.2 16.2 4.6v5c0 3.8-2.6 6.6-6.2 8.2-3.6-1.6-6.2-4.4-6.2-8.2v-5Z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M5.5 14.5 14.5 5.5" fill="none" stroke="currentColor" stroke-width="1.2"/><circle cx="10" cy="9.5" r="2" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>',
  necrosis: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.5" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="m10 3.5-1.6 4.2 3.2 1.8-2.4 2.4 1.8 4.6" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M4.2 7.5 8.4 7.7M11.6 11.9l4.1-.7" fill="none" stroke="currentColor" stroke-width="1"/></svg>',
  airlift: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 12.5 18 4l-3 12.5-4.2-5L2 12.5Z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path d="m10.8 11.5 4-5" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>',
  fobScreen: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="8" width="8.5" height="7" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M2.5 10.7h8.5M12.5 13.2l2.2-2.2 2.2 2.2M14.7 11V4.4" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
  mrna: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 2.5c0 4 9 4 9 7.5s-9 3.5-9 7.5M14.5 2.5c0 4-9 4-9 7.5s9 3.5 9 7.5M6.2 5.5h7.6M6.2 14.5h7.6M8.4 10h3.2" fill="none" stroke="currentColor" stroke-width="1.15"/></svg>',
  // ── C2 Director Tech Tree icons (3 branches x 4 tiers) ──
  pcr: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.4" cy="8.4" r="5" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="m12.2 12.2 4.9 4.9M6.4 8.4h4M8.4 6.4v4" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>',
  icu: '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="3" width="14" height="14" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M10 6.2v7.6M6.2 10h7.6" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
  mab: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 17v-5M10 12 5.4 5.4M10 12l4.6-6.6" fill="none" stroke="currentColor" stroke-width="1.25"/><circle cx="4.8" cy="4.8" r="1.7" fill="currentColor"/><circle cx="15.2" cy="4.8" r="1.7" fill="currentColor"/><circle cx="10" cy="17.2" r="1.5" fill="currentColor"/></svg>',
  mrnaGlobal: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 2.5c0 4 9 4 9 7.5s-9 3.5-9 7.5M14.5 2.5c0 4-9 4-9 7.5s9 3.5 9 7.5M6.2 5.5h7.6M6.2 14.5h7.6M8.4 10h3.2" fill="none" stroke="currentColor" stroke-width="1.15"/></svg>',
  walls: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 5.5h15v9h-15zM2.5 10h15M7.5 5.5V10M12.5 5.5V10M5.2 10v4.5M10 10v4.5M14.8 10v4.5" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>',
  guard: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.2 16.2 4.6v5c0 3.8-2.6 6.6-6.2 8.2-3.6-1.6-6.2-4.4-6.2-8.2v-5Z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="m6.4 9.4 3.6 3.4 3.6-3.4M6.4 12.4l3.6 2.4 3.6-2.4" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>',
  drones: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 12.5 18 4l-3 12.5-4.2-5L2 12.5Z" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path d="m10.8 11.5 4-5" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>',
  orbital: '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="4.2" fill="none" stroke="currentColor" stroke-width="1.2"/><ellipse cx="10" cy="10" rx="8.4" ry="3.2" transform="rotate(-28 10 10)" fill="none" stroke="currentColor" stroke-width="1.1"/><circle cx="16.4" cy="6.6" r="1.5" fill="currentColor"/></svg>',
  satRecon: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.4 9.2a7.4 7.4 0 0 0 7.4 7.4M3.4 9.2 10.6 2l6 6-7.2 7.2zM10 16.6l5.6 1.6" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>',
  stimulus: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6.5 10 3l7 3.5v7L10 17l-7-3.5zM3 6.5 10 10l7-3.5M10 10v7M6.5 4.8l7 3.6" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linejoin="round"/></svg>',
  industry: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 17V8.6l4 2.5V8.6l4 2.5V8.6l4 2.5V4.5h1.6V17zM5 13.5h2M9.5 13.5h2M14 9.5h1.5M5 15.6h2M9.5 15.6h2M14 12.6h1.5" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/></svg>',
  bunker: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 16.6h16M4.8 16.6v-4.3C4.8 8 7.1 4.8 10 4.8s5.2 3.2 5.2 7.5v4.3M8 16.6v-4.2h4v4.2" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M10 4.8V2.4" fill="none" stroke="currentColor" stroke-width="1.1"/></svg>'
};

const AGENT_ICONS = {
  pathogen: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 1.8 16.2 9 9 16.2 1.8 9Z" fill="#b63f42" stroke="#e7a09b" stroke-width="1"/><circle cx="9" cy="9" r="1.8" fill="#f3c8c4"/></svg>',
  gov: '<svg viewBox="0 0 18 18" aria-hidden="true"><rect x="2.5" y="4" width="13" height="10" fill="none" stroke="#b8cbd7" stroke-width="1.2"/><path d="M2.5 7.2h13M6 10.5h6" fill="none" stroke="#b8cbd7" stroke-width="1.1"/></svg>',
  who: '<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="6.8" fill="#3f9b74" stroke="#b9e2cd" stroke-width="1.1"/><path d="M9 5.4v7.2M5.4 9h7.2" fill="none" stroke="#eaf6f0" stroke-width="1.4"/></svg>',
  corp: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 2.4 16.3 15H1.7Z" fill="#cda63b" stroke="#f0da92" stroke-width="1"/></svg>',
  govs: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 2 15.5 4.4v4.4c0 3.3-2.4 5.9-6.5 7.2-4.1-1.3-6.5-3.9-6.5-7.2V4.4Z" fill="#4b5c70" stroke="#b8cbd7" stroke-width="1.1"/><path d="M9 5.4v6.6M6 7.6h6M6.6 10.8h4.8" fill="none" stroke="#e6eef4" stroke-width="1.1"/></svg>',
  air: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M1.8 11 16.2 3.4 13.6 15l-3.7-4.5L1.8 11Z" fill="#3e6e8c" stroke="#b8d8ec" stroke-width="1" stroke-linejoin="round"/><path d="m9.9 10.5 3.5-4.6" fill="none" stroke="#e6f3fb" stroke-width="1"/></svg>',
  squad: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 1.8 15.6 4.3v4.6c0 3.4-2.5 6-6.6 7.3-4.1-1.3-6.6-3.9-6.6-7.3V4.3Z" fill="#4b5c70" stroke="#b8cbd7" stroke-width="1.1"/><circle cx="9" cy="7.4" r="2" fill="#e6eef4"/><path d="M5.6 12.6c.7-1.7 2-2.6 3.4-2.6s2.7.9 3.4 2.6" fill="none" stroke="#e6eef4" stroke-width="1.1"/></svg>'
};

const ARMORY_ICONS = {
  rifle: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 8.6h11.6l2.2-1.4h2.2v2.2H2zM6.5 10.5l-1 3h2l1-3M10.5 10.5l1 2.4h1.6l-.8-2.4" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/></svg>',
  shotgun: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 9h14.4v1.9H2zM2 10.9h5.2l1.2 2.6H2zM12 10.9l1.2 2h1.8l-.7-2" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/></svg>',
  hmg: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 8.4h13v2H2.5zM15.5 8h2.3v2.8h-2.3M8 10.4v3.4M5 13.8h6M2.5 10.4 1 12.4M11 7.4V5h3v2.4" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/></svg>',
  sniper: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M1.4 9.2h17.2v1.4H1.4zM6.6 10.6l-.8 2.8h1.8l.8-2.8M12.6 7.2h4.2v2h-4.2zM8.6 7.4l2.4-2.2 2.4 2.2" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/></svg>',
  armor: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.2 16 4.6v4.6c0 3.6-2.4 6.2-6 7.8-3.6-1.6-6-4.2-6-7.8V4.6Z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M7 6.4h6v3.2c0 1.8-1.1 3.1-3 4-1.9-.9-3-2.2-3-4Z" fill="none" stroke="currentColor" stroke-width="1"/></svg>'
};

function cacheEls() {
  els.app = $('#app');
  els.mapShell = $('#mapShell');
  els.map = $('#map');
  els.mapHud = $('.map-hud');
  els.roleBadge = $('#roleBadge');
  els.jcaRow = $('#jcaRow');
  els.jcaVal = $('#jcaVal');
  els.roleCurrent = $('#roleCurrent');
  els.btnNewMatch = $('#btnNewMatch');
  els.btnPlayPathogen = $('#btnPlayPathogen');
  els.btnPlayC2 = $('#btnPlayC2');
  els.teleInfectedLabel = $('#teleInfectedLabel');
  els.telePop = $('#telePop');
  els.dockDay = $('#dockDay');
  els.btnDaySpeed = $('#btnDaySpeed');
  els.btnBioAlert = $('#btnBioAlert');
  els.btnInitiate = $('#btnInitiate');
  els.titleHint = $('#titleHint');
  els.titleCanvas = $('#titleCanvas');
  els.titleArt = $('#titleArt');
  els.nationSelect = $('#nationSelect');
  els.nationList = $('#nationList');
  els.nationKicker = $('#nationKicker');
  els.nationSub = $('#nationSub');
  els.nationCount = $('#nationCount');
  els.btnNationClose = $('#btnNationClose');
  els.btnNationRandom = $('#btnNationRandom');
  els.broadcastOverlay = $('#broadcastOverlay');
  els.broadcastBanner = $('#broadcastBanner');
  els.bcDay = $('#bcDay');
  els.bcHeadline = $('#bcHeadline');
  els.bcStationText = $('#bcStationText');
  els.bcAnchor = $('#bcAnchor');
  els.bcAnchorName = $('#bcAnchorName');
  els.bcAnchorMeta = $('#bcAnchorMeta');
  els.bcNext = $('#bcNext');
  els.bcBroll = $('#bcBroll');
  els.bcMonitor = $('#bcMonitor');
  els.bcEyebrow = $('#bcEyebrow');
  els.bcLiveTag = $('#bcLiveTag');
  els.bcTierChip = $('#bcTierChip');
  els.bcThreatTxt = $('#bcThreatTxt');
  els.bcKicker = $('#bcKicker');
  els.bcTickerBadge = $('#bcTickerBadge');
  els.bcTickerTrack = $('#bcTickerTrack');
  els.bcTickerA = $('#bcTickerA');
  els.bcTickerB = $('#bcTickerB');
  els.bcFeedTag = $('#bcFeedTag');
  els.bcFeedCode = $('#bcFeedCode');
  els.bcFeedLabel = $('#bcFeedLabel');
  els.bcCarrierLost = $('#bcCarrierLost');
  els.bcCarrierSub = $('#bcCarrierSub');
  els.btnBcSkip = $('#btnBcSkip');
  els.btnBcAck = $('#btnBcAck');
  els.btnBcHotspot = $('#btnBcHotspot');
  els.bcBannerThreat = $('#bcBannerThreat');
  els.bcBannerText = $('#bcBannerText');
  els.btnBannerOpen = $('#btnBannerOpen');
  els.btnBannerAck = $('#btnBannerAck');
  els.transitionOverlay = $('#transitionOverlay');
  els.transitionTip = $('#transitionTip');
  els.btnTitleScenarios = $('#btnTitleScenarios');
  els.btnTitleIntel = $('#btnTitleIntel');
  els.btnTitleAudio = $('#btnTitleAudio');
  els.titleAudioLabel = $('#titleAudioLabel');
  els.btnResumeOp = $('#btnResumeOp');
  els.resumeMeta = $('#resumeMeta');
  els.btnTitleBrief = $('#btnTitleBrief');
  els.btnTitleManual = $('#btnTitleManual');
  els.btnTitleSettings = $('#btnTitleSettings');
  els.btnTitleSec = $('#btnTitleSec');
  els.btnViewScene = $('#btnViewScene');
  els.btnShowHud = $('#btnShowHud');
  els.titleFeed = $('#briefingOverlay .mn-bug');
  els.titleFeedTag = $('#titleFeedTag');
  els.titleFeedCode = $('#titleFeedCode');
  els.titleClock = $('#titleClock');
  els.mnWireText = $('#mnWireText');
  els.titleModal = $('#titleModal');
  els.titleModalKicker = $('#titleModalKicker');
  els.titleModalHead = $('#titleModalHead');
  els.titleModalBody = $('#titleModalBody');
  els.btnTitleModalClose = $('#btnTitleModalClose');
  els.airPanel = $('#airPanel');
  els.airCmd = $('#airCmd');
  els.airBtns = $$('.air-btn');
  els.air = {
    helicopter: { btn: $('#airHelicopter'), count: $('#airHelicopterCount'), cd: $('#airHelicopterCd') },
    jet: { btn: $('#airJet'), count: $('#airJetCount'), cd: $('#airJetCd') },
    bomber: { btn: $('#airBomber'), count: $('#airBomberCount'), cd: $('#airBomberCd') }
  };
  els.alertStack = $('#alertStack');
  els.newsTicker = $('#newsTicker');
  els.collapseStamp = $('#collapseStamp');
  els.tickerLabel = $('#tickerLabel');
  els.tickerViewport = $('#tickerViewport');
  els.tickerTrack = $('#tickerTrack');
  els.teleDna = $('#teleDna');
  els.teleFunds = $('#teleFunds');
  els.teleInfected = $('#teleInfected');
  els.teleCure = $('#teleCure');
  els.teleClock = $('#teleClock');
  els.teleDiff = $('#teleDiff');
  els.dockDiff = $('#dockDiff');
  els.diffStrip = $('#diffStrip');
  els.diffSummary = $('#diffSummary');
  els.simStateText = $('#simStateText');
  els.simSpeedText = $('#simSpeedText');
  els.mapStatus = $('.map-status');
  els.devTag = $('#devTag');
  els.fieldPrompt = $('#fieldPrompt');
  els.fieldPromptText = $('#fieldPromptText');
  els.coordReadout = $('#coordReadout');
  els.toast = $('#toast');
  els.inspector = $('#inspector');
  els.tabSheet = $('#tabSheet');
  els.dockTabs = $$('.dock-tab');
  els.commsBadge = $('#commsBadge');
  els.briefingOverlay = $('#briefingOverlay');
  els.endOverlay = $('#endOverlay');
  els.endPanel = $('#endPanel');
  els.loaderOverlay = $('#loaderOverlay');
  els.loaderBox = $('.loader-box');
  els.loaderText = $('#loaderText');
  els.loaderStage = $('.loader-stage');
  els.loaderFoot = $('.loader-foot');
  els.loaderProgress = $('.loader-progress');
  els.loaderProgressLabel = $('#loaderProgressLabel');
  els.loaderProgressPct = $('#loaderProgressPct');
  els.loaderProgressFill = $('#loaderProgressFill');
  els.btnRetry = $('#btnRetry');
  els.btnPause = $('#btnPause');
  els.speedBtns = $$('[data-speed]');
  els.btnZoomIn = $('#btnZoomIn');
  els.btnZoomOut = $('#btnZoomOut');
  els.btnRecenter = $('#btnRecenter');
  els.btnSound = $('#btnSound');
  els.btnVol = $('#btnVol');
  els.btnAdmin = $('#btnAdmin');
  els.btnLegendToggle = $('#btnLegendToggle');
  els.legendPanel = $('#legendPanel');
  els.transitionHorror = $('#transitionHorror');
  els.loaderHorror = $('#loaderHorror');
}

/* ── COLLAPSIBLE MAP SYMBOLOGY [?] ───────────────────────────────── */

function setLegendOpen(open) {
  if (!els.legendPanel || !els.btnLegendToggle) return;
  els.legendPanel.hidden = !open;
  els.btnLegendToggle.setAttribute('aria-expanded', String(open));
  els.btnLegendToggle.setAttribute('aria-label', open ? 'Hide map symbology' : 'Show map symbology');
  els.btnLegendToggle.classList.toggle('is-open', open);
}

/* ── telemetry / HUD state ───────────────────────────────────────── */

function syncRoleUI() {
  const S = Game.state;
  if (!S) return;
  const role = S.role;
  const isP = role === 'pathogen';
  const isC = role === 'c2';
  ui.lastRole = role || 'standby';
  document.body.dataset.role = isC ? 'c2' : isP ? 'pathogen' : 'standby';
  // ZOMBIE faction (pathogen) gets the necrotic gore skin; C2 keeps gunmetal. Admin preview can force gore. Persists on change only.
  Skin.applyForRole(role || null);
  setText(els.roleCurrent, isP ? 'PATHOGEN' : isC ? 'C2 DIRECTOR' : 'STANDBY');
  if (els.roleBadge) els.roleBadge.title = role ? 'Role locked for this match' : 'Choose a side on the briefing screen';
  if (els.btnNewMatch) els.btnNewMatch.classList.toggle('is-armed', !!S.started);
}

function syncSpeedUI() {
  const S = Game.state;
  if (!S) return;
  let active = 1;
  if (S.started && !S.ended) active = S.speed === 0 ? 0 : S.speed;
  else if (S.ended) active = -1;
  for (const b of els.speedBtns) {
    const v = Number(b.dataset.speed);
    const on = v === active;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', String(on));
  }
  if (els.btnDaySpeed) {
    els.btnDaySpeed.classList.toggle('is-paused', active === 0);
    els.btnDaySpeed.classList.toggle('is-3x', active === 3);
    els.btnDaySpeed.classList.toggle('is-2x', active === 2);
    els.btnDaySpeed.classList.toggle('is-1x', active === 1);
    els.btnDaySpeed.classList.toggle('is-standby', !S.started);
    els.btnDaySpeed.classList.toggle('is-done', S.ended);
  }
}

function syncSoundUI() {
  const S = Game.state;
  const on = !S || S.soundOn !== false;
  els.btnSound.classList.toggle('is-muted', !on);
  els.btnSound.setAttribute('aria-pressed', String(on));
  els.btnSound.setAttribute('aria-label', on ? 'Mute synthesized audio' : 'Enable synthesized audio');
  els.btnSound.title = on ? 'Audio on (M)' : 'Audio muted (M)';
  if (els.btnVol) {
    const v = Math.round((Game.audio.volume || 0) * 100);
    setText(els.btnVol, `VOL ${v}`);
    els.btnVol.title = `Master volume ${v}% // click to cycle`;
    els.btnVol.setAttribute('aria-label', `Master volume ${v} percent. Click to cycle volume.`);
  }
  syncTitleAudioUI();
}

function syncTitleAudioUI() {
  const btn = els.btnTitleAudio;
  if (!btn) return;
  const S = Game.state;
  const on = !S || S.soundOn !== false;
  btn.classList.toggle('is-muted', !on);
  btn.setAttribute('aria-pressed', String(on));
  btn.setAttribute('aria-label', on ? 'Mute audio' : 'Enable audio');
  btn.title = on ? 'Audio on' : 'Audio muted';
  setText(els.titleAudioLabel, on ? 'AUDIO' : 'MUTED');
}

function syncDock() {
  for (const b of els.dockTabs) {
    const on = b.dataset.tab === ui.activeTab;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', String(on));
  }
}

function syncUnreadBadge() {
  if (!els.commsBadge) return;
  if (ui.unreadLogs > 0 && ui.activeTab !== 'comms') {
    els.commsBadge.hidden = false;
    els.commsBadge.textContent = ui.unreadLogs > 99 ? '99+' : String(ui.unreadLogs);
  } else {
    els.commsBadge.hidden = true;
  }
}

function syncTopbar() {
  const S = Game.state;
  if (!S) return;
  const isC2 = S.role === 'c2';
  setText(els.teleDna, String(Math.floor(S.dna)).padStart(3, '0'));
  // Treasury in compact millions/billions; live global population counts down as casualties accrue.
  const fv = Math.max(0, S.funds);
  setText(els.teleFunds, fv >= 1000 ? (fv / 1000).toFixed(2) + 'B' : fv >= 100 ? Math.round(fv) + 'M' : fv.toFixed(1) + 'M');
  if (els.telePop) {
    const livePop = Math.max(0, Math.round((S.totalPop - S.casualties) * 1e6));
    setText(els.telePop, livePop.toLocaleString('en-US'));
  }
  if (els.dockDay) setText(els.dockDay, String(S.day).padStart(2, '0'));
  // Difficulty tag rides in the top HUD bar beside the match clock and in the DAY plate.
  const dcfg = Nation.difficultyOf(S);
  const diffOn = !!S.started;
  if (els.teleDiff) {
    els.teleDiff.hidden = !diffOn;
    setText(els.teleDiff, dcfg.tag);
    if (els.teleDiff.dataset.tone !== dcfg.key) els.teleDiff.dataset.tone = dcfg.key;
    els.teleDiff.title = `DIFFICULTY // TIER ${dcfg.tier} ${dcfg.name} // ${dcfg.sub}`;
  }
  if (els.dockDiff) {
    els.dockDiff.hidden = !diffOn;
    setText(els.dockDiff, dcfg.tag);
    if (els.dockDiff.dataset.tone !== dcfg.key) els.dockDiff.dataset.tone = dcfg.key;
  }
  if (els.btnDaySpeed) {
    const daySig = `${S.day}|${S.speed}|${S.started ? 1 : 0}|${S.ended ? 1 : 0}`;
    if (daySig !== ui.lastDaySig) {
      ui.lastDaySig = daySig;
      const spTxt = !S.started ? 'STANDBY' : S.ended ? 'FINAL' : S.speed === 0 ? 'PAUSED' : `${S.speed}X`;
      els.btnDaySpeed.title = `DAY ${String(S.day).padStart(2, '0')} // SPEED ${spTxt} // CLICK TO CYCLE SPEED`;
      els.btnDaySpeed.setAttribute('aria-label', `Day ${S.day}, speed ${spTxt}. Click to cycle simulation speed.`);
    }
  }
  setText(els.teleInfectedLabel, isC2 ? 'CONFIRMED' : 'INFECTED');
  setText(els.teleInfected, formatCount((isC2 ? Game.confirmedInfected() : S.totalInfected) * 1e6));
  setText(els.teleCure, S.cure.toFixed(1) + '%');
  setText(els.teleClock, formatClock(S.simHours));
  syncAirUI(S);
  syncJcaMeter(S);

  const stateTxt = !S.started ? 'STANDBY' : S.ended ? 'COMPLETE' : S.speed === 0 ? 'PAUSED' : 'LIVE';
  const speedTxt = S.speed === 0 ? 'HOLD' : `${S.speed}X`;
  setText(els.simStateText, stateTxt);
  setText(els.simSpeedText, S.ended ? 'FINAL' : speedTxt);
  els.mapStatus.classList.toggle('is-standby', !S.started);
  els.mapStatus.classList.toggle('is-paused', S.started && !S.ended && S.speed === 0);
  els.mapStatus.classList.toggle('is-complete', S.ended);

  if (ui.lastRole !== (S.role || 'standby')) syncRoleUI();
}

function syncAirUI(S) {
  const isC2 = S.role === 'c2';
  if (els.airCmd) setText(els.airCmd, `CP ${String(Math.floor(S.commandPoints || 0)).padStart(3, '0')}`);
  if (els.airPanel) {
    els.airPanel.classList.toggle('is-c2', isC2);
    els.airPanel.classList.toggle('is-standby', !S.started);
    els.airPanel.classList.toggle('is-lost', !!S.hqLost);
    const hq = Game.hqCity();
    const arkTo = S.hqMove ? S.byId.get(S.hqMove.toId) : null;
    const hqTxt = S.hqLost ? 'HQ LOST // MIL -50%' : hq ? `HQ ${hq.name.toUpperCase()} // ${S.hqMove ? `ARK → ${arkTo ? arkTo.name.toUpperCase() : '--'} ETA ${Math.max(1, Math.ceil(S.hqMove.arriveH - S.simHours))}H` : Game.hqOperational() ? 'COMMS ONLINE' : 'COMMS DEGRADED'}` : 'HQ --';
    els.airPanel.title = `${hqTxt} // CP ${Math.floor(S.commandPoints || 0)} // AIR COOLDOWN ×${Game.airCooldownMult().toFixed(2)} // RADAR RING ${HQ_RING_KM} KM`;
  }
  for (const key of AIR_ORDER) {
    const def = AIR_TYPES[key];
    const st = Game.airState(key);
    const refs = els.air[key];
    if (!refs || !refs.btn) continue;
    setText(refs.count, `${st.ready}/${st.max}`);
    setText(refs.cd, st.ready === st.max ? '' : `${formatDuration(st.nextH)} CD`);
    refs.btn.classList.toggle('is-empty', st.ready <= 0);
    refs.btn.classList.toggle('is-armed', ui.airMode === key);
    refs.btn.setAttribute('aria-pressed', String(ui.airMode === key));
    const usable = isC2 && S.started && !S.ended && st.ready > 0;
    if (refs.btn.disabled === usable) refs.btn.disabled = !usable;
    refs.btn.title = `${def.name} ${st.ready}/${st.max}${st.ready < st.max ? ` // NEXT ${formatDuration(st.nextH)}` : ''} // ${def.desc}${isC2 ? '' : ' // C2 AI FLEET'}`;
  }
}

/* ── JOINT COMMAND ALIGNMENT top-bar meter: selected nation stance, else dominant global stance ── */
function jcaView(S) {
  const sel = S.selectedCity;
  if (sel) {
    const j = AI.jcaOf(S, sel.country);
    return { state: j.state, label: j.label, dark: j.dark, score: j.score, scope: sel.country.toUpperCase(), nation: true, counts: null };
  }
  const A = S.aiNations && S.aiNations.countries ? S.aiNations.countries : null;
  const counts = { INTEGRATED: 0, AUTONOMOUS: 0, ISOLATED: 0 };
  let n = 0;
  if (A) for (const k of Object.keys(A)) { const j = AI.jcaOf(S, k); counts[j.state]++; n++; }
  if (!n) return { state: 'AUTONOMOUS', label: 'AUTONOMOUS', dark: false, score: 50, scope: 'GLOBAL', nation: false, counts };
  let state = 'AUTONOMOUS';
  if (counts.INTEGRATED > counts.AUTONOMOUS && counts.INTEGRATED >= counts.ISOLATED) state = 'INTEGRATED';
  else if (counts.ISOLATED > counts.AUTONOMOUS && counts.ISOLATED > counts.INTEGRATED) state = 'ISOLATED';
  return { state, label: state, dark: false, score: 0, scope: 'GLOBAL', nation: false, counts };
}

function syncJcaMeter(S) {
  if (!els.jcaRow) return;
  const v = jcaView(S);
  const seg = v.state === 'INTEGRATED' ? 2 : v.state === 'AUTONOMOUS' ? 1 : 0;
  const sig = `${v.state}|${v.label}|${v.scope}|${v.dark ? 1 : 0}|${v.nation && S.selectedCity ? S.selectedCity.id : ''}|${S.role}|${v.counts ? v.counts.INTEGRATED + '/' + v.counts.AUTONOMOUS + '/' + v.counts.ISOLATED : ''}`;
  if (sig === ui.lastJcaSig) return;
  ui.lastJcaSig = sig;
  const segs = $$('.loy-seg', els.jcaRow);
  segs.forEach((el, i) => {
    el.classList.toggle('is-off', i !== seg);
    el.classList.toggle('is-cur', i === seg);
  });
  els.jcaRow.dataset.standing = v.state === 'INTEGRATED' ? 'LOYAL' : v.state === 'AUTONOMOUS' ? 'NEUTRAL' : 'HOSTILE';
  els.jcaRow.dataset.jca = v.state;
  els.jcaRow.classList.toggle('is-c2', S.role === 'c2');
  if (els.jcaVal) setText(els.jcaVal, v.dark ? 'ISOLATED / DARK' : v.label);
  const tip = v.nation
    ? `${v.scope} // JOINT COMMAND ALIGNMENT ${v.label}${v.dark ? ' // COMMS BLACKOUT // BLIND OPS ONLY' : ''} // INTEGRATED: FULL ACCESS // AUTONOMOUS: AID OK, OVERFLIGHT BEFORE HEAVY TROOPS // ISOLATED: BORDERS SEALED, ZERO ENTRY`
    : `GLOBAL JCA // INTEGRATED ${v.counts.INTEGRATED} // AUTONOMOUS ${v.counts.AUTONOMOUS} // ISOLATED ${v.counts.ISOLATED} // CLICK A CITY FOR ITS NATION'S STANCE`;
  if (els.jcaRow.title !== tip) { els.jcaRow.title = tip; els.jcaRow.setAttribute('aria-label', tip); }
}

function buildAlerts() {
  const S = Game.state;
  if (!S || !S.started || S.ended) return [];
  const items = [];
  const hq = Game.hqCity();
  if (S.role === 'c2' && Game.hqAlertActive() && hq) {
    const reason = Game.hqAlertReason();
    const canAfford = S.funds >= HQ_RELOCATE_COST;
    const sub = reason === 'INFECTION'
      ? `INFECTION >${Math.round(HQ_INFECTION_ALERT * 100)}% // RELOCATE HQ`
      : reason === 'REVOLT' ? `CITY IN REVOLT // RELOCATE WITHIN ${HQ_REVOLT_GRACE_H}H` : 'HQ CITY COLLAPSED';
    items.push(`<div class="alert-item" data-kind="hq" role="alert">
      <span class="alert-mark" aria-hidden="true"></span>
      <span class="alert-text"><b>MAIN HQ ALERT // ${esc(hq.name.toUpperCase())}</b><span>${esc(sub)}</span></span>
      <button class="alert-action" type="button" data-alert-action="relocate-hq" ${canAfford ? '' : 'disabled'}>RELOCATE HQ $${HQ_RELOCATE_COST}M</button>
    </div>`);
  }
  // Emergency aid requests from regional governors: Approve (funds → order) or Deny.
  if (S.role === 'c2' && Array.isArray(S.aidRequests)) {
    for (const r of S.aidRequests) {
      const can = S.funds >= r.amount;
      const remainH = Math.max(0, Math.ceil(r.expiresH - S.simHours));
      items.push(`<div class="alert-item" data-kind="aid" role="alert">
        <span class="alert-mark" aria-hidden="true"></span>
        <span class="alert-text"><b>EMERGENCY AID REQUEST // ${esc(r.cityLabel)}</b><span>${esc(r.gov)} // $${r.amount}M RELIEF // ${remainH}H WINDOW</span></span>
        <span class="aid-btns">
          <button class="alert-action alert-action-aid" type="button" data-alert-action="aid-approve" data-aid-id="${r.id}" ${can ? '' : 'disabled'}>APPROVE $${r.amount}M</button>
          <button class="alert-action alert-action-deny" type="button" data-alert-action="aid-deny" data-aid-id="${r.id}">DENY</button>
        </span>
      </div>`);
    }
  }
  const pnow = performance.now();
  S.alerts = S.alerts.filter(a => a.persistent || pnow < a.expiresAt);
  for (const a of S.alerts) {
    items.push(`<div class="alert-item" data-kind="${esc(a.kind)}">
      <span class="alert-mark" aria-hidden="true"></span>
      <span class="alert-text">${esc(a.text)}</span>
      <button class="alert-dismiss" type="button" data-alert-dismiss="${a.id}" aria-label="Dismiss alert">&times;</button>
    </div>`);
  }
  return items;
}

function syncAlerts(force = false) {
  if (!els.alertStack) return;
  const items = buildAlerts();
  const html = items.join('');
  if (force || html !== ui.lastAlertsHtml) {
    els.alertStack.innerHTML = html;
    ui.lastAlertsHtml = html;
  }
  const has = items.length > 0;
  if (els.btnBioAlert) {
    els.btnBioAlert.classList.toggle('is-hot', has);
    els.btnBioAlert.title = has ? `BIOHAZARD ALERT // ${items.length} ACTIVE // OPEN COMMS CENTER` : 'BIOHAZARD ALERT FEED // OPEN COMMS CENTER';
  }
  watchMajorAlerts();
  els.mapHud.classList.toggle('has-alert', has);
  if (has) {
    const h = Math.round(els.alertStack.getBoundingClientRect().height);
    if (h && h !== ui.lastAlertH) {
      ui.lastAlertH = h;
      els.mapHud.style.setProperty('--alert-h', `${h}px`);
    }
  } else if (ui.lastAlertH || els.mapHud.classList.contains('has-alert')) {
    ui.lastAlertH = 0;
    els.mapHud.style.setProperty('--alert-h', '0px');
  }
}

/* ── WORLD NEWS TICKER ───────────────────────────────────────────── */

const TICKER_TAG = { EPI: 'OUTBREAK', C2: 'C2 COMMAND', GOV: 'GOVERNMENT', WHO: 'WHO/CDC', MED: 'MEDICAL', AIR: 'AIR WING', ECO: 'ECONOMY', LAB: 'R&D', CORP: 'BIOCORP' };

function syncTicker(force = false) {
  if (!els.newsTicker || !els.tickerTrack) return;
  const S = Game.state;
  const show = !!S && !!S.started;
  if (els.newsTicker.hidden === show) els.newsTicker.hidden = !show;
  if (!show) return;
  const live = S.newsEngine && S.newsEngine.live ? S.newsEngine.live : null;
  const tier = live ? clamp(Math.round(live.tier), 0, 3) : 0;
  els.newsTicker.dataset.tier = String(tier);
  const items = Array.isArray(S.news) ? S.news.slice(0, 12) : [];
  const sig = `${tier}|${items.length}|${items[0] ? items[0].seq : 0}|${S.newsSeq || 0}|${Math.floor((S.simHours || 0) / 3)}`;
  if (!force && sig === ui.lastTickerSig) return;
  ui.lastTickerSig = sig;
  // Tiered chimes are fired inside News.tick (sim clock) so headlines never need per-tick audio here.
  ui.lastTickerSeq = items[0] ? items[0].seq : 0;
  if (!items.length) {
    els.tickerTrack.innerHTML = `<div class="ticker-group"><span class="ticker-empty">${esc(live ? live.code + ' // ' + live.reason : 'GNN-7 WIRE DESK STANDBY // AWAITING FIRST DISPATCH')}</span></div>`;
    els.tickerTrack.style.setProperty('--ticker-dur', '40s');
    return;
  }
  // Two ambient wire lines (weather / market / grid / desk copy) close every ticker loop.
  const wireItems = WIRE.wireDeskItems(S, 2);
  const wireHtml = wireItems.map(it => `<span class="ticker-item ticker-wire"><span class="ticker-tag" data-tag="${esc(it.lane)}">${esc(it.lane)}</span><span class="ticker-text">${esc(it.text)}</span></span>`).join('');
  const one = items.map(n => `<button class="ticker-item" type="button" data-tier="${n.tier == null ? 0 : clamp(Math.round(n.tier), 0, 3)}" data-ticker-city="${n.cityId ? esc(n.cityId) : ''}" title="OPEN DISPATCH${n.cityId ? ' // FOCUS CITY' : ' // OPEN COMMS'}">
      <span class="ticker-tag" data-tag="${esc(n.code || TICKER_TAG[n.tag] || n.tag)}">${esc(n.code || TICKER_TAG[n.tag] || n.tag)}</span>
      <span class="ticker-text">${esc(n.text)}</span>
      <span class="ticker-time num">${esc(n.time || '')}</span>
    </button>`).join('') + wireHtml;
  els.tickerTrack.innerHTML = `<div class="ticker-group">${one}</div><div class="ticker-group" aria-hidden="true">${one}</div>`;
  const chars = items.reduce((a, n) => a + n.text.length + 24, 0) + wireItems.reduce((a, it) => a + it.text.length + 20, 0);
  els.tickerTrack.style.setProperty('--ticker-dur', clamp(chars * 0.17, 26, 95).toFixed(1) + 's');
}

function afterAidAction(res) {
  const S = Game.state;
  if (res.ok) { if (res.message) showToast(res.message, res.kind || 'c'); }
  else if (res.message) { showToast(res.message, 'warn'); Game.audio.alarm(0.5); }
  MapView.updateCountryHeat();
  ui.agentsDirty = true;
  ui.commsDirty = true;
  ui.lastAgentsHtml = '';
  syncTopbar();
  if (S && S.selectedCity) syncInspectorValues();
  syncAlerts(true);
  if (res.ok) {
    writeSavedOp();
    syncTicker();
    if (ui.activeTab === 'stats' && els.tabSheet.classList.contains('is-open')) syncStats(true);
  }
  if (ui.activeTab === 'agents' && els.tabSheet.classList.contains('is-open')) syncAgents(true);
}

function syncFieldPrompt() {
  const S = Game.state;
  let show = false, text = '';
  if (MapView.ready && S && S.started && !S.ended) {
    if (ui.hqMoveMode) {
      show = true;
      text = 'COMMAND ARK RELOCATION // SELECT DESTINATION CITY // TAP MAIN HQ AGAIN OR ESC TO CANCEL';
    } else if (ui.airMode) {
      const def = AIR_TYPES[ui.airMode];
      show = true;
      text = `AIR TASKING // ${def.name} ARMED // SELECT TARGET CITY // TAP ${def.short} AGAIN TO CANCEL`;
    } else if (!S.selectedCity) {
      if (S.role === 'pathogen' && !S.hadOutbreak) {
        show = true;
        text = 'TAP A CITY MARKER TO RELEASE PATIENT ZERO';
      } else if (S.role === 'c2' && !Game.hasConfirmedOutbreak()) {
        const N = S.nation;
        show = true;
        text = `PRE-CRISIS // ${N ? N.short + ' SEAT' : 'WATCH'} // ARM NOW`;
      }
    }
  }
  setText(els.fieldPromptText, text);
  els.fieldPrompt.classList.toggle('is-hidden', !show);
  if (els.newsTicker) {
    els.newsTicker.classList.toggle('has-prompt', show);
    const started = !!(S && S.started);
    if (els.newsTicker.hidden === started) els.newsTicker.hidden = !started;
  }
  ui.lastPromptSync = performance.now();
}

function syncCoordReadout() {
  const ll = MapView.centerLatLon();
  if (!ll) return;
  setText(els.coordReadout, `LAT ${fmtLatShort(ll[0])} LON ${fmtLonShort(ll[1])} // Z ${MapView.cam.zoom.toFixed(2)} // ${zoomBandFor(MapView.cam.zoom)}`);
  ui.lastCoordSync = performance.now();
}

function showToast(text, kind = 'c') {
  if (!text) return;
  els.toast.textContent = text;
  els.toast.dataset.kind = kind;
  els.toast.classList.add('is-show');
  els.mapHud.classList.add('has-toast');
  clearTimeout(ui.toastTimer);
  ui.toastTimer = setTimeout(() => {
    els.toast.classList.remove('is-show');
    els.mapHud.classList.remove('has-toast');
  }, 2200);
}

function hideToast() {
  clearTimeout(ui.toastTimer);
  els.toast.classList.remove('is-show');
  els.mapHud.classList.remove('has-toast');
}

/* ── sheets: inspector + tabs ────────────────────────────────────── */

function closeTabSheet() {
  els.tabSheet.classList.remove('is-open');
  els.tabSheet.setAttribute('aria-hidden', 'true');
  MilView.sync();
}

function closeInspector() {
  const S = Game.state;
  const wasOpen = els.inspector.classList.contains('is-open');
  Cctv.detach();
  els.inspector.classList.remove('is-open');
  els.inspector.setAttribute('aria-hidden', 'true');
  MilView.sync();
  if (S && S.selectedCity) {
    S.selectedCity = null;
    MapView.updateCountryHeat();
  }
  if (wasOpen) syncFieldPrompt();
}

function setTab(tab) {
  const S = Game.state;
  if (!S) return;
  if (tab === 'map') {
    ui.activeTab = 'map';
    els.tabSheet.classList.remove('sheet--deck', 'sheet--ops');
    HqView.reset();
    closeTabSheet();
    closeInspector();
    syncDock();
    syncFieldPrompt();
    syncUnreadBadge();
    return;
  }
  if (ui.airMode) cancelAirMode();
  ui.activeTab = tab;
  els.tabSheet.classList.toggle('sheet--deck', tab === 'stats');
  els.tabSheet.classList.toggle('sheet--ops', HqView.isHqTab(tab));
  closeInspector();
  renderTab(tab);
  els.tabSheet.classList.add('is-open');
  els.tabSheet.setAttribute('aria-hidden', 'false');
  MilView.sync();
  if (tab === 'comms') {
    ui.unreadLogs = 0;
    syncUnreadBadge();
    ui.commsDirty = true;
    syncComms();
  }
  syncDock();
  syncFieldPrompt();
  syncUnreadBadge();
}

function openInspector(city, opts = {}) {
  const S = Game.state;
  if (!S || !city) return;
  if (ui.activeTab !== 'map') {
    closeTabSheet();
    ui.activeTab = 'map';
    syncDock();
    syncUnreadBadge();
  }
  if (ui.airMode) cancelAirMode();
  if (ui.hqMoveMode) ui.hqMoveMode = false;
  S.selectedCity = city;
  renderInspector();
  els.inspector.classList.add('is-open');
  els.inspector.setAttribute('aria-hidden', 'false');
  MapView.updateCountryHeat();
  syncFieldPrompt();
  ui.lastInspectorSync = 0;
  applyInspectorTab();

  const desktop = MapView.W >= 900;
  const sheetH = desktop ? 0 : els.inspector.offsetHeight;
  const sheetW = desktop ? els.inspector.offsetWidth + 28 : 0;
  const zMin = desktop ? 1.58 : 2.02;
  const desiredX = desktop ? Math.max(120, (MapView.W - sheetW) / 2) : MapView.W / 2;
  const desiredY = desktop ? MapView.H / 2 : Math.max(96, (MapView.H - sheetH) * 0.5 + 2);

  if (opts.focus) {
    MapView.panToCity(city, { zoom: Math.max(MapView.cam.tzoom, zMin), screenX: desiredX, screenY: desiredY });
  } else {
    const pt = MapView.cityScreen(city);
    const obscured = desktop
      ? pt.x > MapView.W - sheetW - 18 || pt.y > MapView.H - 42 || pt.x < 36
      : pt.y > MapView.H - sheetH - 30 || pt.x < 22 || pt.x > MapView.W - 22;
    if (obscured) {
      MapView.panToCity(city, { zoom: Math.max(MapView.cam.tzoom, zMin), screenX: desiredX, screenY: desiredY });
    }
  }
}

function primaryStatus(c) {
  const S = Game.state;
  if (S && S.role === 'c2' && !Game.isCityVisible(c)) {
    return c.reconUntil > S.simHours
      ? { text: 'RECON SWEEP ACTIVE', tone: 'blue' }
      : { text: 'NO CONFIRMED CASES', tone: 'muted' };
  }
  const prev = c.infected / c.pop;
  if (c.collapsed) return { text: 'STATE COLLAPSED', tone: 'red' };
  if (c.revolt) return { text: 'CIVIL REVOLT // HOSTILE', tone: 'red' };
  if (prev > 0.005) return { text: c.bastion ? 'LAST BASTION // OUTBREAK' : c.borderLocked ? 'LOCKDOWN // OUTBREAK' : 'ACTIVE OUTBREAK', tone: 'red' };
  if (c.infected > 1e-9) return { text: 'EARLY CLUSTER', tone: 'amber' };
  if (c.bastion) return { text: 'LAST BASTION CITADEL', tone: 'blue' };
  if (S && S.role === 'c2' && S.hqMove && S.hqMove.toId === c.id) return { text: 'ARK DESTINATION // INBOUND', tone: 'gold' };
  if (S && S.hqCityId === c.id && !S.hqLost) return { text: S.hqMove ? 'MAIN COMMAND HQ // ARK AIRBORNE' : 'MAIN COMMAND HQ', tone: 'gold' };
  if (c.martialLaw) return { text: 'MARTIAL LAW', tone: 'amber' };
  if (c.lab && !c.labOnline) return { text: 'BIOCORP OFFLINE', tone: 'amber' };
  if (c.fob) return { text: 'FOB PROTECTED', tone: 'blue' };
  if (c.labOnline) return { text: 'BIOCORP HUB', tone: 'green' };
  return { text: 'NO ACTIVE CASES', tone: 'muted' };
}

function buildStatusChips(c) {
  const S = Game.state;
  const visible = Game.isCityVisible(c);
  const commsRec = Game.commsOf(c.country);
  const recon = commsRec.state === 'BLACKOUT' && commsRec.reconUntilH > S.simHours;
  const dark = commsRec.state === 'BLACKOUT' && !recon;
  const frozen = dark && commsRec.lastKnown && commsRec.lastKnown.cities ? commsRec.lastKnown.cities[c.id] : null;
  const st = dark ? { text: 'NO SIGNAL', tone: 'muted' } : primaryStatus(c);
  let html = `<span class="status-chip" data-tone="${st.tone}">${st.text}</span>`;
  if (commsRec.state === 'BLACKOUT') {
    html += `<span class="status-chip" data-tone="red">COMMS LOST</span>`;
    html += `<span class="status-chip" data-tone="muted">${esc(Game.commsPingText(c.country))}</span>`;
    if (recon) html += `<span class="status-chip" data-tone="blue">RECON OVERFLIGHT // LIVE ~${Math.max(1, Math.ceil((commsRec.reconUntilH - S.simHours) * 2.5))}S</span>`;
  }
  const panic = dark ? null : Math.round(Game.panicFor(c.country));
  const morale = Math.round(dark ? (frozen ? frozen.morale || 0 : 0) : c.morale);
  const moraleTone = dark ? 'muted' : c.revolt || morale < 25 ? 'red' : morale < 45 ? 'amber' : 'muted';
  html += `<span class="status-chip" data-tone="${moraleTone}">MORALE ${dark ? '~' : ''}${morale}%${dark ? ' // STALE' : ''}</span>`;
  html += dark ? `<span class="status-chip" data-tone="muted">DEF NO SIGNAL</span>` : `<span class="status-chip" data-tone="blue">DEF ${Math.round(Game.defensePower(c))}</span>`;
  if (c.martialLaw) html += `<span class="status-chip" data-tone="amber">MARTIAL LAW</span>`;
  if (c.revolt && !dark) html += `<span class="status-chip" data-tone="red">ORDER HOSTILE</span>`;
  if (c.bastion) html += `<span class="status-chip" data-tone="blue">LAST BASTION</span>`;
  if (S.hqCityId === c.id && !S.hqLost) html += `<span class="status-chip" data-tone="gold">MAIN HQ</span>`;
  if (S.hqCityId === c.id && S.hqLost) html += `<span class="status-chip" data-tone="red">HQ LOST</span>`;
  if (S.role === 'c2') {
    if (S.hqMove) {
      const to = S.byId.get(S.hqMove.toId);
      html += `<span class="status-chip" data-tone="gold">ARK IN FLIGHT → ${esc(to ? to.name.toUpperCase() : '--')} ${Math.max(1, Math.ceil(S.hqMove.arriveH - S.simHours))}H</span>`;
    } else if (S.hqCityId !== c.id && Game.hqCovers(c)) {
      html += `<span class="status-chip" data-tone="blue">HQ RADAR COVER</span>`;
    }
    if (S.squadMission && S.squadMission.cityId === c.id) {
      const ms = S.squadMission;
      const phase = S.simHours < ms.arriveH ? 'EN ROUTE' : S.simHours < ms.arriveH + SWEEP_H ? 'ON TARGET' : 'EXTRACTING';
      html += `<span class="status-chip" data-tone="gold">SQUAD SWEEP // ${phase} // ${Math.max(1, Math.ceil(ms.returnH - S.simHours))}H</span>`;
    }
  }
  html += dark ? `<span class="status-chip" data-tone="muted">PANIC -- // STALE</span>` : `<span class="status-chip" data-tone="${panic >= 40 ? 'amber' : 'muted'}">PANIC ${panic}%</span>`;
  if (S.role === 'c2' && !dark && c.reconUntil > S.simHours) {
    html += `<span class="status-chip" data-tone="blue">RECON WINDOW ${Math.max(1, Math.ceil(c.reconUntil - S.simHours))}H</span>`;
  }
  if (c.borderLocked) {
    html += `<span class="status-chip" data-tone="${c.lockSource === 'C2' ? 'blue' : 'amber'}">BORDER LOCKED // ${c.lockSource || 'GOV'}</span>`;
  }
  if (S.role === 'c2') {
    if (S.simHours < c.surgeUntil) html += `<span class="status-chip" data-tone="green">FIELD HOSPITAL ${Math.max(1, Math.ceil(c.surgeUntil - S.simHours))}H</span>`;
    if (S.simHours < c.sterileUntil) html += `<span class="status-chip" data-tone="blue">ZONE STERILIZED ${Math.max(1, Math.ceil(c.sterileUntil - S.simHours))}H</span>`;
    if (c.evac) html += `<span class="status-chip" data-tone="green">SAFE ZONE EVAC</span>`;
    if (S.simHours < c.vaccineUntil) html += `<span class="status-chip" data-tone="muted">VACCINE BOOSTER ${Math.max(1, Math.ceil(c.vaccineUntil - S.simHours))}H</span>`;
  }
  const whoHere = visible ? S.who.filter(u => u.status === 'ACTIVE' && u.target === c.id).length : 0;
  if (whoHere > 0) html += `<span class="status-chip" data-tone="green">WHO ON SITE${whoHere > 1 ? ' ×' + whoHere : ''}</span>`;
  if (c.lab && !c.labOnline && !c.collapsed) html += `<span class="status-chip" data-tone="amber">BIOCORP OFFLINE</span>`;
  return html;
}

function buildInspectorActions(c) {
  const S = Game.state;
  if (S.role === 'pathogen') {
    const indexAvailable = S.totalInfectionsEver <= 1e-9 && S.totalInfected <= 1e-9 && c.infected <= 1e-9;
    const sporeOk = Math.floor(S.dna) >= COSTS.spore;
    const breachOk = c.borderLocked && Math.floor(S.dna) >= COSTS.breach;
    const html = `
      <button class="btn btn-pathogen btn-full" type="button" data-action="patient-zero" ${indexAvailable ? '' : 'disabled'}>
        <span class="btn-main"><span>${indexAvailable ? 'RELEASE PATIENT ZERO' : 'INDEX CASE ESTABLISHED'}</span><span class="btn-sub">${indexAvailable ? 'FREE SEED // OPEN CITY' : 'SPORE SEED REQUIRED'}</span></span>
        <span class="btn-cost">${indexAvailable ? '0 DNA' : 'LOCKED'}</span>
      </button>
      <div class="action-row">
        <button class="btn btn-pathogen" type="button" data-action="seed-spore" ${sporeOk ? '' : 'disabled'}>
          <span class="btn-main"><span>SEED SPORE</span></span><span class="btn-cost">8 DNA</span>
        </button>
        <button class="btn btn-pathogen" type="button" data-action="breach" ${breachOk ? '' : 'disabled'}>
          <span class="btn-main"><span>${c.borderLocked ? 'BREACH BORDER' : 'BORDER OPEN'}</span></span><span class="btn-cost">${c.borderLocked ? '10 DNA' : '--'}</span>
        </button>
      </div>`;
    return { html, sig: `p|${indexAvailable}|${sporeOk}|${breachOk}|${c.borderLocked}` };
  }

  const visible = Game.isCityVisible(c);
  const up = S.upgrades;
  const isHQ = S.hqCityId === c.id && !S.hqLost;
  const hqAlert = isHQ && Game.hqAlertActive();
  const hqReason = hqAlert ? Game.hqAlertReason() : null;
  // Consent gate: C2 commands only the home seat. Foreign orders need relations at the consent threshold or a coalition seat.
  const consent = Nation.consentOf(S, c.country);
  const commsRec = Game.commsOf(c.country);
  const commsDown = commsRec.state === 'BLACKOUT';
  const consentOk = consent.ok && !commsDown;
  const consentSub = commsDown ? 'ACTION BLOCKED // NO LOCAL COMMS // ' : `CONSENT NEEDED // REL ${Math.round(consent.rel)}/${consent.need} // `;
  // Build the agency summary once per inspector render (used by the surge label and the change signature).
  const agSum = Nation.agencySummary(S);
  const surgeGrowthPct = Math.round((1 - 0.30 * (1 - Math.min(2, agSum.triage) * 0.12)) * 100);
  const coolRemain = 30 - (S.simHours - c.lastStrike);
  const cooling = c.lastStrike > -900 && coolRemain > 0;
  const hasInf = visible && c.infected > 1e-6;
  const strikeRate = clamp(0.75 + (up.drones ? 0.10 : 0), 0.05, 0.92);
  const strikePct = Math.round(strikeRate * 100);
  const canStrike = hasInf && !cooling && !c.revolt && !c.collapsed && S.funds >= COSTS.strike && consentOk;
  const strikeLabel = !hasInf ? 'NO CONFIRMED TARGET' : cooling ? 'STRIKE COOLDOWN' : !consentOk ? 'STRIKE LOCKED // NEED CONSENT' : 'CBRN CONTAINMENT STRIKE';
  const strikeSub = !hasInf
    ? (visible ? 'NO INFECTED CASES' : 'FOG OF WAR // RUN RECON SWEEP')
    : cooling ? `${Math.max(1, Math.ceil(coolRemain))}H TO NEXT STRIKE`
      : !consentOk ? `${consentSub}RAISE RELATIONS` : `-${strikePct}% INF // -35 STABILITY // 5D OUTRAGE`;
  const strikeCost = (!hasInf || cooling || c.revolt || c.collapsed || !consentOk) ? '--' : '$' + COSTS.strike + 'M';

  // FIELD HOSPITAL / ANTIVIRAL SURGE — available in every city inspector.
  const surgeActive = S.simHours < c.surgeUntil;
  const surgeOk = consentOk && !c.collapsed && !c.revolt && !surgeActive && S.funds >= COSTS.surge;
  const surgeLabel = !consentOk ? 'FIELD HOSPITAL LOCKED // CONSENT' : surgeActive ? 'FIELD HOSPITAL ACTIVE' : 'FIELD HOSPITAL / ANTIVIRAL SURGE';
  const surgeSub = !consentOk
    ? `${consentSub}RAISE RELATIONS`
    : surgeActive
      ? `${formatDuration(c.surgeUntil - S.simHours)} LEFT // GROWTH -70% // STEADY CURE`
      : `GROWTH -${surgeGrowthPct}% // CURES INFECTED OVER 5 DAYS`;
  const surgeCost = (surgeActive || !consentOk) ? '--' : '$' + COSTS.surge + 'M';

  // DEPLOY STIMULUS / RATION DROP ($25M).
  const stimulusCool = S.simHours < c.stimulusUntil;
  const stimulusOk = consentOk && !c.collapsed && !stimulusCool && S.funds >= COSTS.stimulus && (c.revolt || c.morale < 99.5);
  const stimulusLabel = !consentOk ? 'STIMULUS LOCKED // CONSENT' : stimulusCool ? 'STIMULUS EN ROUTE' : 'DEPLOY STIMULUS / RATION DROP';
  const stimulusSub = !consentOk
    ? `${consentSub}RAISE RELATIONS`
    : stimulusCool
      ? `${formatDuration(c.stimulusUntil - S.simHours)} TO NEXT DROP`
      : 'MORALE +20 // ORDER RESTORE // STOPS RIOTS';
  const stimulusCost = stimulusCool ? '--' : '$' + COSTS.stimulus + 'M';

  // MANDATORY EVACUATION / SAFE ZONE.
  const evacOk = consentOk && !c.collapsed && !c.revolt;
  const evacLabel = !consentOk ? 'EVAC LOCKED // CONSENT' : c.evac ? 'STAND DOWN EVACUATION' : 'MANDATORY EVACUATION / SAFE ZONE';
  const evacSub = !consentOk ? `${consentSub}RAISE RELATIONS` : c.evac ? 'SAFE ZONES ACTIVE // CASUALTIES -30% // GDP -15%' : 'SHELTER HEALTHY CIVILIANS // CASUALTIES -30% // CURE DATA +';

  // FOB deploy / decommission — JCA gate: the country must stand INTEGRATED before a permanent FOB can be built.
  const jcaNow = AI.jcaOf(S, c.country);
  const jcaOk = jcaNow.state === 'INTEGRATED';
  const fobOk = c.fob ? (!c.revolt && consentOk) : (!c.revolt && jcaOk && consentOk && S.funds >= COSTS.fob);
  const fobLabel = c.revolt ? 'NO AUTHORITY' : commsDown ? 'FOB LOCKED // NO LOCAL COMMS' : !consentOk ? 'FOB LOCKED // NEED CONSENT' : c.fob ? 'DECOMMISSION FOB' : !jcaOk ? `FOB LOCKED // JCA ${jcaNow.label}` : 'DEPLOY FOB';
  const fobSub = c.revolt ? 'HOSTILE CITY' : commsDown ? 'COMMS BLACKOUT // BLIND OPS ONLY' : !consentOk ? `${consentSub}RAISE RELATIONS` : c.fob ? `SAVE $${FOB_UPKEEP}M/D UPKEEP // RELEASE GARRISON` : !jcaOk
    ? `${c.country.toUpperCase()} // NEED INTEGRATED // USE UPLINK OR AIRLIFT`
    : `UPKEEP $${FOB_UPKEEP}M/D // FIELD CLINIC + QUARANTINE`;
  const fobCost = c.fob ? '--' : '$' + COSTS.fob + 'M';

  // DIPLOMATIC GRANT ($30M): diplomatic envoy that lifts JCA toward INTEGRATED.
  const grantCool = S.simHours < c.grantUntil;
  const grantOk = !c.collapsed && !commsDown && !grantCool && S.funds >= GRANT_COST;
  const grantLabel = commsDown ? 'GRANT LOCKED // NO LOCAL COMMS' : grantCool ? 'DIPLOMATIC GRANT SENT' : 'DIPLOMATIC GRANT';
  const grantSub = grantCool
    ? `${formatDuration(c.grantUntil - S.simHours)} TO NEXT GRANT`
    : c.collapsed ? 'NO GOVERNMENT AUTHORITY'
    : commsDown ? 'COMMS BLACKOUT // BLIND OPS ONLY'
    : `JCA + // ${c.country.toUpperCase()} // MORALE +6`;
  const grantCost = grantCool ? '--' : '$' + GRANT_COST + 'M';

  // COMMAND ARK relocation: timed flight, fuel cost, radar rings + air cover shift on arrival.
  const arkMoving = !!S.hqMove;
  const arkTo = arkMoving ? S.byId.get(S.hqMove.toId) : null;
  const arkFrom = arkMoving ? S.byId.get(S.hqMove.fromId) : null;
  const arkEtaH = arkMoving ? Math.max(1, Math.ceil(S.hqMove.arriveH - S.simHours)) : 0;
  const hq = Game.hqCity();
  const arkHours = hq && !isHQ ? Game.arkFlightHours(hq, c) : 0;
  const arkOk = !S.hqLost && !arkMoving && S.funds >= ARK_FLIGHT_COST && (isHQ || (!c.collapsed && !c.revolt && consentOk));
  const arkLabel = arkMoving ? 'COMMAND ARK IN FLIGHT' : 'RELOCATE ARK / HQ';
  const arkSub = arkMoving
    ? `→ ${arkTo ? arkTo.name.toUpperCase() : '--'} // ETA ${arkEtaH}H // FROM ${arkFrom ? arkFrom.name.toUpperCase() : '--'} // RADAR RINGS IN TRANSIT`
    : isHQ
      ? (ui.hqMoveMode ? 'SELECT DESTINATION CITY ON MAP // TAP HERE OR ESC TO CANCEL' : `SELECT DESTINATION CITY // FLIGHT ${ARK_FLIGHT_MIN_H}–${ARK_FLIGHT_MAX_H}H // RADAR RINGS SHIFT`)
      : c.collapsed ? 'NO SAFE HARBOR // CITY COLLAPSED'
      : c.revolt ? 'NO SAFE HARBOR // CITY IN REVOLT'
      : !consentOk ? `${consentSub}ARK NEEDS CONSENT`
      : `FLY MAIN HQ → ${c.name.toUpperCase()} // ${arkHours.toFixed(1)}H // RADAR COVER + FASTER AIR CD`;
  const arkCost = arkMoving ? '--' : '$' + ARK_FLIGHT_COST + 'M';

  const reconCdH = Game.reconCooldownH();
  const reconRemain = reconCdH - (S.simHours - S.lastRecon);
  const reconCooling = S.lastRecon > -900 && reconRemain > 0;
  const canRecon = !reconCooling && S.funds >= COSTS.recon;
  const reconLabel = reconCooling ? 'RECON COOLDOWN' : 'RECON SWEEP';
  const reconSub = reconCooling ? `${Math.ceil(reconRemain)}H TO NEXT SWEEP` : `WHO/CDC SCAN // ${RECON_RADIUS_KM} KM`;
  const reconCost = reconCooling ? '--' : '$' + COSTS.recon + 'M';

  // IMPOSE CURFEW / MARTIAL LAW: local transmission -65%, militia defense x2, gradual daily morale cost.
  const martialOk = consentOk && !c.collapsed && !c.revolt;
  const martialLabel = !consentOk ? 'CURFEW LOCKED // CONSENT' : c.martialLaw ? 'LIFT CURFEW / MARTIAL LAW' : 'IMPOSE CURFEW / MARTIAL LAW';
  const martialSub = !consentOk ? `${consentSub}RAISE RELATIONS` : c.martialLaw ? 'SPREAD -65% // DEF ×2 // DRAIN ACTIVE' : `SPREAD -65% // DEF ×2 // MORALE -${MARTIAL_MORALE_DRAIN}%/D`;
  const martialTitle = `LOCAL TRANSMISSION -65% // MILITIA DEFENSE ×2 // MORALE -${MARTIAL_MORALE_DRAIN}% PER DAY`;

  const airHtml = AIR_ORDER.map(key => {
    const def = AIR_TYPES[key];
    const st = Game.airState(key);
    const usable = st.ready > 0 && consentOk && (key === 'helicopter' || (hasInf && !c.collapsed));
    const label = key === 'helicopter' ? 'HELI' : key === 'jet' ? 'JET' : 'BOMBER';
    const effect = key === 'helicopter' ? (hasInf && !c.collapsed ? 'GROUND SWEEP + SAMPLES' : '+15 MORALE') : key === 'jet' ? `-${Math.round(JET_KILL_RATE * 100)}% INF` : `-${Math.round(BOMBER_KILL_RATE * 100)}% INF // STERILIZE`;
    const sub = !consentOk ? 'CONSENT NEEDED' : st.ready > 0 ? effect : `${formatDuration(st.nextH)} CD`;
    return `<button class="btn btn-c2 air-act" type="button" data-action="air-${key}" ${usable ? '' : 'disabled'} title="${esc(def.name)} // ${esc(def.desc)}"><span class="btn-main"><span>${label} ${st.ready}/${st.max}</span><span class="btn-sub">${sub}</span></span></button>`;
  }).join('');

  const isHub = FINANCIAL_HUBS.includes(c.id);
  const borderCost = c.borderLocked ? COSTS.open : COSTS.lock;
  const borderOk = consentOk && !c.collapsed && !c.revolt && S.funds >= borderCost;
  const borderLabel = c.collapsed ? 'NO AUTHORITY' : c.revolt ? 'HOSTILE CITY' : !consentOk ? 'BORDER ORDER LOCKED' : c.borderLocked ? 'LIFT LOCKDOWN' : 'LOCK BORDERS';
  const borderSub = c.collapsed ? 'NO GOVERNMENT' : c.revolt ? 'NO AUTHORITY' : !consentOk ? `${consentSub}RAISE RELATIONS` : c.borderLocked
    ? (c.lockSource === 'GOVERNOR' ? 'OVERRIDE GOVERNOR LOCK // RESTORE FLOWS' : c.lockSource === 'GOV' ? 'OVERRIDE GOVT LOCK // RESTORE FLOWS' : 'REOPEN // RESTORE TAX REVENUE')
    : (isHub ? `FIN HUB // -$${FIN_LOCK_PENALTY}M/D` : 'EARLY LOCKDOWN');
  const borderCostTxt = borderOk ? (borderCost > 0 ? '$' + borderCost + 'M' : 'FREE') : '--';

  // Medical T3: Monoclonal Antibody Rollout unlocks DEPLOY VACCINE DOSE.
  const hasMab = !!up.mab;
  const vaccineCool = S.simHours < c.vaccineUntil;
  const vaccineOk = hasMab && hasInf && consentOk && !c.collapsed && !vaccineCool && Nation.cureReady(S);
  const vaccineSub = !consentOk ? `${consentSub}FOREIGN ORDER LOCKED`
    : !Nation.cureReady(S) ? `LOCKED // ${Nation.cureGateReason(S)}`
      : vaccineCool ? `${formatDuration(c.vaccineUntil - S.simHours)} BOOSTER WINDOW`
        : 'WIPE OUT 50% OF ACTIVE CASES // ANY CITY';

  // Military T4: Orbital CBRN Cleanse Grid unlocks low-collateral precision sterilization.
  const hasOrbital = !!up.orbital;
  const orbitalCool = S.simHours < S.orbitalReadyH;
  const orbitalOk = hasOrbital && hasInf && consentOk && !c.collapsed && !orbitalCool && S.funds >= COSTS.orbital;
  const orbitalSub = !consentOk ? `${consentSub}FOREIGN ORDER LOCKED`
    : orbitalCool ? `GRID RECHARGING // ${formatDuration(S.orbitalReadyH - S.simHours)}`
      : `-${Math.round(ORBITAL_KILL_RATE * 100)}% CASES // LOW COLLATERAL // ZONE STERILIZED 96H`;
  const orbitalCost = orbitalCool ? '--' : '$' + COSTS.orbital + 'M';

  const techRow = (hasMab || hasOrbital) ? `
    <div class="action-row">
      ${hasMab ? `<button class="btn btn-c2 btn-med" type="button" data-action="vaccine" ${vaccineOk ? '' : 'disabled'} title="MONOCLONAL ANTIBODY ROLLOUT // WIPE OUT 50% OF ACTIVE CASES // ${VACCINE_COOLDOWN_H}H PER-CITY BOOSTER WINDOW">
        <span class="btn-main"><span>DEPLOY VACCINE DOSE</span><span class="btn-sub">${vaccineSub}</span></span><span class="btn-cost">50%</span>
      </button>` : ''}
      ${hasOrbital ? `<button class="btn btn-c2 btn-orbital" type="button" data-action="orbital" ${orbitalOk ? '' : 'disabled'} title="ORBITAL CBRN CLEANSE GRID // PRECISION STERILIZATION // NO CIVILIAN DEATHS // NO OUTRAGE">
        <span class="btn-main"><span>ORBITAL CLEANSE</span><span class="btn-sub">${orbitalSub}</span></span><span class="btn-cost">${orbitalCost}</span>
      </button>` : ''}
    </div>` : '';

  const relocateOk = hqAlert && S.funds >= HQ_RELOCATE_COST;
  const hqHtml = hqAlert ? `
    <button class="btn btn-c2 btn-full btn-alert" type="button" data-action="relocate-hq" ${relocateOk ? '' : 'disabled'}>
      <span class="btn-main"><span>RELOCATE HQ</span><span class="btn-sub">${esc(hqReason)} // SAFEST HUB // COMMAND CONTINUITY</span></span>
      <span class="btn-cost">$${HQ_RELOCATE_COST}M</span>
    </button>` : '';

  // ── JCA QUICK-ACTION STRIP: exactly 3 stamped radio commands (blind ops while comms are down) ──
  const aiSt = S.aiNations && S.aiNations.countries ? S.aiNations.countries[c.country] : null;
  const cordonSealed = !!(aiSt && ((aiSt.posture && (aiSt.posture.border === 'SEALED' || aiSt.posture.curfew)) || aiSt.jca === 'ISOLATED' || (aiSt.sealed && aiSt.sealed.length) || (aiSt.martial && aiSt.martial.length)));
  const isHomeSeat = !!(S.nation && S.nation.key === c.country);
  const canUplink = !isHomeSeat && !commsDown && !!(S.coalition && (S.coalition.clout || 0) >= 4);
  const airliftCd = !!(aiSt && S.simHours < (aiSt.airliftUntil == null ? -99 : aiSt.airliftUntil));
  const canAirlift = !airliftCd && S.funds >= 15;
  const canCordon = !isHomeSeat && !commsDown;
  const jcaBtns = commsDown
    ? `<button class="jca-btn" type="button" data-action="jca-airlift" ${canAirlift ? '' : 'disabled'} title="BLIND RESUPPLY // $15M // AIR DROP FUEL, AMMO & MED KITS // NO COMMS NEEDED"><b>[BLIND RESUPPLY]</b><i>${airliftCd ? 'WINDOW CLOSED' : 'AIR DROP // NO COMMS NEEDED'}</i></button>
       <button class="jca-btn" type="button" data-action="jca-recon" ${S.funds >= COSTS.recon ? '' : 'disabled'} title="RECON OVERFLIGHT // $${COSTS.recon}M // LIVE TELEMETRY ~10S // COMMS STAY DARK"><b>[RECON OVERFLIGHT]</b><i>LIVE TELEMETRY ~10S</i></button>
       <button class="jca-btn jca-btn-risk" type="button" data-action="jca-strike" ${(S.funds >= COSTS.strike && !c.collapsed) ? '' : 'disabled'} title="CONTAINMENT AIR STRIKE // $${COSTS.strike}M // SCORCHED-EARTH // BLIND // NO LOCAL COMMS"><b>[CONTAINMENT STRIKE]</b><i>SCORCHED-EARTH // BLIND</i></button>`
    : `<button class="jca-btn" type="button" data-action="jca-uplink" ${canUplink ? '' : 'disabled'} title="UPLINK // REQUEST AIRSPACE & RADAR SHARING // 4 CLOUT // PUSHES JCA TOWARD INTEGRATED"><b>[UPLINK]</b><i>${isHomeSeat ? 'HOME SEAT // DIRECT LINK' : 'AIRSPACE / RADAR SHARING'}</i></button>
       <button class="jca-btn" type="button" data-action="jca-airlift" ${canAirlift ? '' : 'disabled'} title="AIRLIFT // $15M // DROP FUEL, AMMO & MED KITS // KEEPS AUTONOMOUS NATIONS FIGHTING"><b>[AIRLIFT]</b><i>${airliftCd ? 'WINDOW CLOSED' : 'FUEL // AMMO // MED KITS'}</i></button>
       <button class="jca-btn ${cordonSealed ? 'is-active' : ''}" type="button" data-action="jca-cordon" ${canCordon ? '' : 'disabled'} title="STAND DOWN / LOCK // FORCE LOCAL CORDON OR WITHDRAW JOINT ASSETS"><b>[${cordonSealed ? 'STAND DOWN' : 'LOCK'}]</b><i>${cordonSealed ? 'LIFT CORDON // WITHDRAW' : 'SEAL BORDERS WITH WIRE'}</i></button>`;
  const jcaStrip = `<div class="jca-strip" data-jca="${jcaNow.state}" data-dark="${jcaNow.dark ? 1 : 0}">
      <div class="jca-head"><span class="jca-code">JCA // ${esc(jcaNow.label)}</span><span class="jca-sub">${jcaNow.dark ? 'COMMS BLACKOUT // BLIND OPS ONLY' : jcaNow.home ? 'HOME SEAT // FULL ACCESS' : jcaNow.state === 'INTEGRATED' ? 'COALITION // FULL ACCESS' : jcaNow.state === 'AUTONOMOUS' ? 'SOVEREIGN // AID OK // OVERFLIGHT BEFORE HEAVY TROOPS' : 'SHOOT-ON-SIGHT // ZERO FOREIGN ENTRY'}</span></div>
      <div class="jca-btns">${jcaBtns}</div>
    </div>`;
  const consentHtml = consentOk ? '' : commsDown
    ? `<div class="insp-consent-lock num jca-blocked"><b>[ACTION BLOCKED // NO LOCAL COMMS]</b> ${esc(c.country.toUpperCase())} // GRID & TELEMETRY OFFLINE // STANDARD ORDERS DISABLED // USE BLIND RESUPPLY · RECON OVERFLIGHT · CONTAINMENT STRIKE</div>`
    : `<div class="insp-consent-lock num"><b>[${consent.jca === 'ISOLATED' ? 'NATION ISOLATED' : 'FOREIGN ORDER LOCKED'}]</b> ${esc(c.country.toUpperCase())} JCA ${consent.jca} // YOU COMMAND ONLY ${esc(S.nation.short)} // AIRLIFT FOR AID · UPLINK FOR AIRSPACE${consent.jca === 'AUTONOMOUS' ? ' · JOINT OP NEEDS UPLINK' : ''}</div>`;
  const html = `
    ${jcaStrip}
    ${consentHtml}
    <button class="btn btn-c2 btn-full" type="button" data-action="strike" ${canStrike ? '' : 'disabled'}>
      <span class="btn-main"><span>${strikeLabel}</span><span class="btn-sub">${strikeSub}</span></span>
      <span class="btn-cost">${strikeCost}</span>
    </button>
    <button class="btn btn-c2 btn-full btn-med" type="button" data-action="surge" ${surgeOk ? '' : 'disabled'} title="FIELD HOSPITAL / ANTIVIRAL SURGE // CUTS INFECTION GROWTH 70% // STEADY CURE OVER 5 DAYS">
      <span class="btn-main"><span>${surgeLabel}</span><span class="btn-sub">${surgeSub}</span></span>
      <span class="btn-cost">${surgeCost}</span>
    </button>
    <div class="action-row">
      <button class="btn btn-c2 btn-gov" type="button" data-action="stimulus" ${stimulusOk ? '' : 'disabled'} title="DEPLOY STIMULUS / RATION DROP // +20 MORALE // RESTORES ORDER // PREVENTS RIOTS">
        <span class="btn-main"><span>${stimulusLabel}</span><span class="btn-sub">${stimulusSub}</span></span><span class="btn-cost">${stimulusCost}</span>
      </button>
      <button class="btn btn-c2 btn-gov" type="button" data-action="evac" ${evacOk ? '' : 'disabled'} title="MANDATORY EVACUATION / SAFE ZONE // HEALTHY CITIZENS TO FORTIFIED QUARANTINE ZONES">
        <span class="btn-main"><span>${evacLabel}</span><span class="btn-sub">${evacSub}</span></span><span class="btn-cost">${c.evac ? 'ON' : '--'}</span>
      </button>
    </div>
    ${techRow}
    <div class="action-row">
      <button class="btn btn-c2" type="button" data-action="martial" ${martialOk ? '' : 'disabled'} title="${martialTitle}">
        <span class="btn-main"><span>${martialLabel}</span><span class="btn-sub">${c.revolt ? 'ORDER COLLAPSED' : martialSub}</span></span>
      </button>
      <button class="btn btn-c2" type="button" data-action="border" ${borderOk ? '' : 'disabled'}>
        <span class="btn-main"><span>${borderLabel}</span><span class="btn-sub">${borderSub}</span></span><span class="btn-cost">${borderCostTxt}</span>
      </button>
    </div>
    <div class="action-row">
      <button class="btn btn-c2" type="button" data-action="fob" ${fobOk ? '' : 'disabled'}>
        <span class="btn-main"><span>${fobLabel}</span><span class="btn-sub">${fobSub}</span></span><span class="btn-cost">${fobCost}</span>
      </button>
      <button class="btn btn-c2" type="button" data-action="recon" ${canRecon ? '' : 'disabled'}>
        <span class="btn-main"><span>${reconLabel}</span><span class="btn-sub">${reconSub}</span></span>
        <span class="btn-cost">${reconCost}</span>
      </button>
    </div>
    <div class="air-action-row" role="group" aria-label="Air wing sorties on this city">${airHtml}</div>
    ${hqHtml}
    <button class="btn btn-c2 btn-full btn-grant" type="button" data-action="grant" ${grantOk ? '' : 'disabled'} title="DIPLOMATIC GRANT // $${GRANT_COST}M // LIFTS JCA TOWARD INTEGRATED // MORALE +6 // ${GRANT_COOLDOWN_H}H COOLDOWN">
      <span class="btn-main"><span>${grantLabel}</span><span class="btn-sub">${grantSub}</span></span>
      <span class="btn-cost">${grantCost}</span>
    </button>
    <button class="btn btn-c2 btn-full btn-ark ${isHQ && ui.hqMoveMode ? 'is-armed' : ''}" type="button" data-action="ark-move" ${arkOk ? '' : 'disabled'} title="COMMAND ARK // RELOCATE MAIN HQ // TIMED FLIGHT + FUEL COST // RADAR RINGS SHIFT WITH THE ARK">
      <span class="btn-main"><span>${arkLabel}</span><span class="btn-sub">${arkSub}</span></span>
      <span class="btn-cost">${arkCost}</span>
    </button>`;
  const tick = h => Math.max(1, Math.ceil(h - S.simHours));
  const sig = `c|${visible}|${hasInf}|${strikeLabel}|${canStrike}|${cooling}|${strikePct}|${surgeOk}|${surgeActive}|${surgeActive ? tick(c.surgeUntil) : 0}|${stimulusOk}|${stimulusCool}|${stimulusCool ? tick(c.stimulusUntil) : 0}|${evacOk}|${c.evac}|${fobOk}|${c.fob}|${c.revolt}|${borderOk}|${c.borderLocked}|${c.lockSource}|${c.collapsed}|${martialOk}|${c.martialLaw}|${canRecon}|${reconCooling}|${AIR_ORDER.map(k => Game.airState(k).ready).join('')}|${hasMab}|${vaccineOk}|${vaccineCool ? tick(c.vaccineUntil) : 0}|${hasOrbital}|${orbitalOk}|${orbitalCool ? tick(S.orbitalReadyH) : 0}|${hqAlert}|${relocateOk}|${jcaNow.state}|${jcaNow.label}|${jcaNow.dark ? 1 : 0}|${commsDown ? 1 : 0}|${cordonSealed ? 1 : 0}|${canUplink ? 1 : 0}|${canAirlift ? 1 : 0}|${airliftCd ? 1 : 0}|${canCordon ? 1 : 0}|${grantOk}|${grantCool ? tick(c.grantUntil) : 0}|${arkMoving}|${arkMoving ? tick(S.hqMove.arriveH) : 0}|${arkOk}|${isHQ && ui.hqMoveMode}|${S.hqCityId}|${Game.hqCovers(c) ? 1 : 0}|${S.squadMission ? S.squadMission.cityId : ''}|${consentOk ? 1 : 0}|${Math.round(consent.rel)}|${consent.need}|${Nation.cureReady(S) ? 1 : 0}|${agSum.triage}|${agSum.coldchain}`;
  return { html, sig };
}

const INSP_TABS = [
  { key: 'feed', label: 'LIVE FEED' },
  { key: 'infra', label: 'INFRASTRUCTURE' },
  { key: 'garrison', label: 'GARRISON & TRANSIT' },
  { key: 'govt', label: 'LOCAL GOVT' }
];
const CCT_ANGLES = ['SKYLINE', 'STREET', 'PLAZA'];

function miniBar(pct, tone = 'ok') {
  return `<span class="insp-mini-bar" data-tone="${tone}"><i style="width:${clamp(pct, 0, 100).toFixed(1)}%"></i></span>`;
}

function feedMetrics(c) {
  const S = Game.state;
  const visible = Game.isCityVisible(c);
  const inf = visible ? clamp(c.infected / Math.max(0.001, c.pop), 0, 1) : 0;
  const morale = clamp(c.morale, 0, 100), stab = clamp(c.stability, 0, 100);
  const p = S.grids ? S.grids.power : null;
  const w = S.grids ? S.grids.water : null;
  const pwr = clamp(p ? p.stability : 100, 0, 100);
  const wtr = clamp(w ? w.pressure : 100, 0, 100);
  const blackout = !!(p && (p.blackout || p.stability < 55));
  const collapsed = !!c.collapsed;
  const outbreak = !collapsed && (inf > 0.004 || (c.infected > 1e-9 && visible));
  const riot = !collapsed && (c.revolt || morale < 34 || stab < 36 || (morale < 46 && stab < 50));
  const unrest = Math.round(clamp((100 - morale) + (c.revolt ? 25 : 0) + (100 - stab) * 0.35, 0, 100));
  let troops = 0, vehicles = 0, airTroops = 0;
  const g = S.military && S.military.garrison ? S.military.garrison[c.id] : null;
  if (g) {
    for (const k of Mil.TROOP_ORDER) { const n = (g.troops && g.troops[k]) || 0; troops += n; if (k === 'drone' || k === 'jet' || k === 'bomber') airTroops += n; }
    for (const k of Mil.VEHICLE_ORDER) vehicles += (g.vehicles && g.vehicles[k]) || 0;
  }
  let airReady = 0;
  try { if (S.air) for (const k of ['helicopter', 'jet', 'bomber']) airReady += Game.airState(k).ready || 0; } catch (err) { /* ignore */ }
  const airspace = S.role === 'c2' && (airTroops > 0 || (airReady > 0 && (c.country === S.nation.key || troops + vehicles > 0)))
    ? (inf > 0.12 || collapsed ? 'FRIENDLY CAP // STRIKE' : 'FRIENDLY PATROL')
    : (inf > 0.12 || collapsed ? 'HOSTILE // NO CAP' : 'CLEAR');
  // Stage comes from the sim-tick cache (Cctv.sampleStages); readout text and tone follow it.
  const rec = Cctv.stageOf(c);
  const mode = rec ? rec.tone : (collapsed ? 'collapse' : (riot || outbreak) ? 'alert' : blackout ? 'blackout' : 'stable');
  return { visible, inf, morale, stab, pwr, wtr, blackout, collapsed, outbreak, riot, unrest, troops, vehicles, airspace, mode, stage: rec ? rec.stage : 1, stageKey: rec ? rec.key : 'NORMAL', stageLabel: rec ? rec.label : 'STAGE 1 // NORMAL', stamp: rec ? rec.stamp : 'SIGNAL: OK // CIVILIAN' };
}

function syncCctvReadouts(c, force = false) {
  const now = performance.now();
  if (!force && now - ui.lastCctvText < 320) return;
  ui.lastCctvText = now;
  const m = feedMetrics(c);
  const rec = Game.commsOf(c.country);
  const dead = rec.state === 'BLACKOUT' && !(rec.reconUntilH > Game.state.simHours);
  const set = (sel, txt) => { const el = $(sel, els.inspector); if (el && el.textContent !== txt) el.textContent = txt; };
  set('.js-cctv-pop', `${c.pop.toFixed(2)}M`);
  set('.js-cctv-inf', dead ? 'NO SIGNAL' : m.visible ? pctText(c.infected / c.pop) : 'UNCONFIRMED');
  set('.js-cctv-unrest', dead ? 'NO SIGNAL' : `${m.unrest}%`);
  set('.js-cctv-pwr', dead ? 'NO SIGNAL' : `${Math.round(m.pwr)}%${m.blackout ? ' // BLACKOUT' : ''}`);
  set('.js-cctv-wtr', dead ? 'NO SIGNAL' : `${Math.round(m.wtr)}%`);
  set('.js-cctv-units', dead ? 'NO SIGNAL' : m.troops + m.vehicles > 0 ? `${m.troops + m.vehicles} // ${m.troops} SQ` : 'NONE');
  set('.js-cctv-air', dead ? 'NO SIGNAL' : m.airspace);
  // Stage strip: cached record from the sim-tick classifier (never computed in rAF).
  set('.js-cctv-stages', m.stageLabel);
  set('.js-cctv-stamp', m.stamp);
  const strip = $('.cctv-stage', els.inspector);
  if (strip && strip.dataset.stage !== String(m.stage)) strip.dataset.stage = String(m.stage);
  const readout = $('.cctv-readout', els.inspector);
  if (readout && readout.dataset.tone !== m.mode) readout.dataset.tone = m.mode;
}

function inspInfraHTML(c) {
  const S = Game.state;
  const p = S.grids.power, w = S.grids.water;
  const st = Mil.stateOfCity(S, c.id);
  const facs = st ? Mil.FACILITY_ORDER.filter(t => st.facilities[t]).map(t => {
    const f = st.facilities[t], d = Mil.FACILITIES[t];
    const tone = f.hp < 50 ? 'bad' : f.hp < 80 ? 'warn' : 'ok';
    return `<div class="insp-fac-row" data-tone="${tone}"><span class="insp-fac-code">${d.code}</span><div class="insp-fac-main"><b>${esc(d.short)}</b><span class="num">INTEGRITY ${Math.round(f.hp)}% // ${d.troopSlots} TROOP SLOTS / ${d.vehicleBays} BAYS</span>${miniBar(f.hp, tone)}</div></div>`;
  }).join('') : '';
  const infPct = clamp((c.infected / c.pop) * 100, 0, 100);
  const rows = [
    ['POWER GRID', `${Math.round(p.stability)}% // ${Math.round(p.effectiveMW || 0)}/${Math.round(p.demandMW || 0)} MW${p.blackout ? ' // BLACKOUT' : ''}`, p.stability, p.blackout ? 'bad' : p.stability < 70 ? 'warn' : 'ok'],
    ['WATER GRID', `${Math.round(w.pressure)}% // ${Math.round(w.effectiveML || 0)}/${Math.round(w.demandML || 0)} ML/D${w.crisis ? ' // CRISIS' : ''}`, w.pressure, w.crisis ? 'bad' : w.pressure < 70 ? 'warn' : 'ok'],
    ['WATER CONTAMINATION', `${Math.round(w.contamination || 0)}%`, 100 - (w.contamination || 0), (w.contamination || 0) > 35 ? 'bad' : (w.contamination || 0) > 18 ? 'warn' : 'ok'],
    ['CITY STABILITY', `${Math.round(c.stability)}%`, c.stability, c.collapsed || c.stability < 30 ? 'bad' : c.stability < 60 ? 'warn' : 'ok'],
    ['CIVIL MORALE', `${Math.round(c.morale)}%`, c.morale, c.revolt || c.morale < 30 ? 'bad' : c.morale < 50 ? 'warn' : 'ok'],
    ['HOSPITAL LOAD', `${pctText(c.infected / c.pop)} INFECTED // ${c.lab && !c.labOnline ? 'BIOCORP OFFLINE' : c.lab ? 'BIOCORP ONLINE' : 'NO BIOCORP HUB'}`, 100 - infPct, infPct > 10 ? 'bad' : infPct > 1 ? 'warn' : 'ok']
  ].map(([k, v, pct, tone]) => `<div class="insp-inf-row" data-tone="${tone}"><div class="insp-inf-top"><span>${k}</span><b class="num">${esc(v)}</b></div>${miniBar(pct, tone)}</div>`).join('');
  const pos = AI.postureOf(S, c.country);
  const posHTML = pos ? `<div class="insp-sec insp-ai"><div class="insp-sec-head"><span>NATION AI // ${pos.isPlayer ? 'CO-OP CONTROLLER' : 'AUTONOMOUS CONTROLLER'}</span><span class="num">${pos.isPlayer ? 'YOUR COMMAND' : `${pos.bases} BASES // ${pos.squads} SQUADS`}</span></div>${pos.lines.map(l => {
    const i = l.indexOf(':');
    const k = i > 0 ? l.slice(0, i) : 'STATUS';
    const v = i > 0 ? l.slice(i + 1).trim() : l;
    const tone = /CRISIS|UNARMED/.test(v) ? 'bad' : /SEALED|RATIONING|AID REQUESTED|CURFEW|MARTIAL|ACTIVE DEFENCE/.test(v) ? 'warn' : 'ok';
    return `<div class="insp-inf-row" data-tone="${tone}"><div class="insp-inf-top"><span>${esc(k)}</span><b class="num">${esc(v)}</b></div></div>`;
  }).join('')}${pos.lastDecision ? `<div class="insp-empty">${esc(pos.lastDecision)}</div>` : ''}</div>` : '';
  return `<div class="insp-sec"><div class="insp-sec-head"><span>LIFELINE GRIDS</span><span class="num">${S.nation ? esc(S.nation.short) : ''} NATIONAL GRID</span></div>${rows}</div>
    <div class="insp-sec"><div class="insp-sec-head"><span>STATE FACILITIES // ${esc(st ? st.name.toUpperCase() : '--')}</span><span class="num">${st ? st.cities.length + ' CITIES IN STATE' : ''}</span></div>${facs || '<div class="insp-empty">NO MILITARY FACILITY IN THIS STATE // OPEN MILITARY COMMAND TO BUILD A PD STATION, ARMORY OR AIR BASE</div>'}</div>
    ${posHTML}`;
}

function inspGarrisonHTML(c) {
  const S = Game.state;
  const g = S.military ? Mil.garrisonOf(S, c.id) : { troops: {}, vehicles: {} };
  const tRows = Mil.TROOP_ORDER.filter(k => (g.troops[k] || 0) > 0).map(k => {
    const d = Mil.troopDef(k);
    return `<div class="insp-gar-row"><span class="insp-gar-code">${d.code}</span><div class="insp-gar-main"><b>${esc(d.name)} ×${g.troops[k]}</b><span class="num">${esc(d.role)} // + ${esc(d.benefit)}</span></div></div>`;
  }).join('');
  const vRows = Mil.VEHICLE_ORDER.filter(k => (g.vehicles[k] || 0) > 0).map(k => {
    const d = Mil.vehicleDef(k);
    return `<div class="insp-gar-row"><span class="insp-gar-code">${d.code}</span><div class="insp-gar-main"><b>${esc(d.name)} ×${g.vehicles[k]}</b><span class="num">${d.seats > 0 ? d.seats + ' SEATS // ' : ''}${d.speedKmH} KM/H</span></div></div>`;
  }).join('');
  const inbound = (S.military ? S.military.convoys.filter(x => x.toCityId === c.id) : []).map(cv => {
    const p = clamp((S.simHours - cv.departH) / Math.max(0.001, cv.arriveH - cv.departH), 0, 1);
    return `<div class="insp-convoy-row"><div class="insp-inf-top"><span>${esc(cv.mode)} INBOUND // ${cv.personnel} TROOPS</span><b class="num">ETA ${Mil.etaText(Math.max(0, cv.arriveH - S.simHours))}</b></div>${miniBar(p * 100, 'amber')}</div>`;
  }).join('');
  const st = Mil.stateOfCity(S, c.id);
  return `<div class="insp-sec"><div class="insp-sec-head"><span>GARRISON ON STATION</span><span class="num">${st ? esc(st.name.toUpperCase()) : ''}</span></div>${tRows || '<div class="insp-empty">NO GARRISON ON STATION // TRAIN SQUADS, BUILD VEHICLES AND DISPATCH A CONVOY FROM MILITARY COMMAND</div>'}${vRows}</div>
    <div class="insp-sec"><div class="insp-sec-head"><span>INBOUND TRANSIT</span><span class="num">${inbound ? 'EN ROUTE' : 'CLEAR'}</span></div>${inbound || '<div class="insp-empty">NO CONVOY OR AIRLIFT INBOUND // CONVOYS MOVE ON THE TACTICAL MAP AND ARRIVE HERE</div>'}</div>
    ${S.role === 'c2' ? '<button class="insp-mil-btn" type="button" data-open-mil>OPEN MILITARY COMMAND // STATES · BASES · TROOPS · VEHICLES</button>' : ''}`;
}

function sideSig(c) {
  const S = Game.state;
  const p = S.grids.power, w = S.grids.water;
  const st = Mil.stateOfCity(S, c.id);
  const g = S.military && S.military.garrison ? S.military.garrison[c.id] : null;
  const gs = g ? Mil.TROOP_ORDER.map(k => (g.troops && g.troops[k]) || 0).join('.') + '|' + Mil.VEHICLE_ORDER.map(k => (g.vehicles && g.vehicles[k]) || 0).join('.') : '';
  const inbound = S.military ? S.military.convoys.filter(x => x.toCityId === c.id).map(x => x.id + ':' + Math.round((x.arriveH - S.simHours) * 10)).join(',') : '';
  const fac = st ? Mil.FACILITY_ORDER.map(t => st.facilities[t] ? Math.round(st.facilities[t].hp / 5) : '-').join('') : '';
  const pos = S.aiNations ? AI.postureOf(S, c.country) : null;
  const posSig = pos ? pos.lines.join('|') + '|' + pos.bases + '|' + pos.squads + '|' + pos.lastDecision : '';
  return [Math.round(p.stability), p.blackout ? 1 : 0, Math.round(p.damage || 0), Math.round(w.pressure), w.crisis ? 1 : 0, Math.round(w.contamination || 0), Math.round(c.stability), Math.round(c.morale), infBucket(c), st ? st.id : '', fac, gs, inbound, c.collapsed ? 1 : 0, posSig].join('~');
}
function infBucket(c) { return Math.min(99, Math.round((c.infected / Math.max(0.001, c.pop)) * 100)); }

function syncInspSidePanes(c, force = false) {
  const sig = sideSig(c);
  if (!force && sig === ui.inspSideSig) return;
  ui.inspSideSig = sig;
  const infra = $('.js-insp-infra', els.inspector);
  if (infra) infra.innerHTML = inspInfraHTML(c);
  const gar = $('.js-insp-garrison', els.inspector);
  if (gar) gar.innerHTML = inspGarrisonHTML(c);
}

function applyInspectorTab() {
  const S = Game.state;
  const c = S && S.selectedCity;
  const open = els.inspector && els.inspector.classList.contains('is-open');
  MilView.sync();
  if (!c || !open) { Cctv.stop(); return; }
  if (ui.inspTab !== 'feed') { Cctv.stop(); return; }
  const cv = $('.cctv-canvas', els.inspector);
  if (cv) Cctv.attach(cv, c, ui.cctvAngle);
  else Cctv.stop();
  syncCctvReadouts(c, true);
}

function setInspTab(tab) {
  const S = Game.state;
  const c = S && S.selectedCity;
  if (!c || !INSP_TABS.some(t => t.key === tab)) return;
  ui.inspTab = tab;
  for (const b of $$('.insp-tab', els.inspector)) {
    const on = b.dataset.inspTab === tab;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  }
  for (const p of $$('.insp-pane', els.inspector)) p.classList.toggle('is-active', p.dataset.pane === tab);
  applyInspectorTab();
  if (tab === 'infra' || tab === 'garrison') syncInspSidePanes(c, true);
}

function renderInspector() {
  const S = Game.state;
  const c = S && S.selectedCity;
  if (!c) return;
  const act = buildInspectorActions(c);
  ui.actionSig = act.sig;
  ui.statusChipsHtml = buildStatusChips(c);
  if (!INSP_TABS.some(t => t.key === ui.inspTab)) ui.inspTab = 'feed';
  const tab = ui.inspTab;
  ui.inspSideSig = '';
  els.inspector.innerHTML = `
    <div class="insp-head">
      <div>
        <div class="insp-kicker">${esc(c.region)} // ${esc(c.country.toUpperCase())}</div>
        <h2>${esc(c.name.toUpperCase())}</h2>
        <div class="insp-coords num">LAT ${formatLat(c.lat)} // LON ${formatLon(c.lon)}</div>
      </div>
      <button class="icon-btn" type="button" data-action="close" aria-label="Close city inspector" title="Close (Esc)">
        <svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>
      </button>
    </div>
    <div class="insp-tabs" role="tablist" aria-label="City panel sections">
      ${INSP_TABS.map(t => `<button class="insp-tab ${t.key === tab ? 'is-active' : ''}" type="button" role="tab" aria-selected="${t.key === tab}" data-insp-tab="${t.key}">[${t.label}]</button>`).join('')}
    </div>
    <div class="insp-pane insp-pane-feed ${tab === 'feed' ? 'is-active' : ''}" data-pane="feed">
      <div class="cctv-bezel">
        <canvas class="cctv-canvas" aria-label="Live city CCTV feed"></canvas>
        <div class="cctv-scan" aria-hidden="true"></div>
        <div class="cctv-stage" data-stage="1">
          <span class="cctv-stage-id js-cctv-stages">STAGE 1 // NORMAL</span>
          <b class="cctv-stage-stamp js-cctv-stamp">SIGNAL: OK // CIVILIAN</b>
        </div>
        <div class="cctv-readout" data-tone="stable">
          <span>POP <b class="num js-cctv-pop">--</b></span>
          <span>INF% <b class="num js-cctv-inf">--</b></span>
          <span>UNREST% <b class="num js-cctv-unrest">--</b></span>
          <span>PWR% <b class="num js-cctv-pwr">--</b></span>
          <span>WTR% <b class="num js-cctv-wtr">--</b></span>
          <span>UNITS <b class="num js-cctv-units">--</b></span>
          <span class="cctv-readout-air">AIRSPACE <b class="num js-cctv-air">--</b></span>
        </div>
      </div>
      <div class="cctv-controls">
        <span class="cctv-ctrl-label">CAMERA ANGLE</span>
        ${CCT_ANGLES.map((n, i) => `<button class="cctv-ang ${i === ui.cctvAngle ? 'is-active' : ''}" type="button" data-cctv-angle="${i}">CAM-0${i + 1} // ${n}</button>`).join('')}
      </div>
      <p class="cctv-note">LIVE FEED // MUNICIPAL CCTV RELAY // ONLY RENDERS WHILE THIS TAB IS OPEN</p>
      <div class="insp-wire">
        <div class="insp-wire-head"><span>FIELD WIRE // GNN-7 WEATHER DESK</span><span class="num js-wire-station">----</span></div>
        <div class="insp-wire-metar num js-wire-metar">METAR ----</div>
        <div class="insp-wire-line js-wire-line">STATION REPORT --</div>
      </div>
    </div>
    <div class="insp-pane insp-pane-infra ${tab === 'infra' ? 'is-active' : ''}" data-pane="infra"><div class="js-insp-infra"></div></div>
    <div class="insp-pane insp-pane-garrison ${tab === 'garrison' ? 'is-active' : ''}" data-pane="garrison"><div class="js-insp-garrison"></div></div>
    <div class="insp-pane insp-pane-govt ${tab === 'govt' ? 'is-active' : ''}" data-pane="govt">
      <div class="insp-status-row js-status-row">${ui.statusChipsHtml}</div>
      <div class="insp-load">
        <div class="load-head"><span>INFECTION LOAD</span><b class="num js-load-pct">--</b></div>
        <div class="bar"><i class="js-load-bar"></i></div>
      </div>
      <div class="stat-grid">
        <div class="stat"><span class="stat-label">POPULATION</span><span class="stat-value num">${c.pop.toFixed(2)}M</span></div>
        <div class="stat"><span class="stat-label">INFECTED</span><span class="stat-value num tone-red js-insp-infected">0</span></div>
        <div class="stat"><span class="stat-label">STABILITY</span><span class="stat-value num js-insp-stability">--</span><div class="mini-bar js-stab-bar"><i class="js-stab-fill"></i></div></div>
        <div class="stat"><span class="stat-label">MORALE</span><span class="stat-value num js-insp-morale">--</span><div class="mini-bar js-morale-bar"><i class="js-morale-fill"></i></div></div>
        <div class="stat"><span class="stat-label">DEFENSE POWER</span><span class="stat-value num js-insp-defense">--</span></div>
        <div class="stat"><span class="stat-label">JCA</span><span class="stat-value js-insp-jca">AUTONOMOUS</span></div>
        <div class="stat"><span class="stat-label">BORDERS</span><span class="stat-value js-insp-border">OPEN</span></div>
        <div class="stat"><span class="stat-label">FOB STATUS</span><span class="stat-value js-insp-fob">NONE</span></div>
        <div class="stat"><span class="stat-label">LAB STATUS</span><span class="stat-value js-insp-lab">NONE</span></div>
      </div>
      <div class="insp-actions js-insp-actions">${act.html}</div>
    </div>`;
  syncInspectorValues();
}

function syncInspectorValues(forceActions = false) {
  const S = Game.state;
  const c = S && S.selectedCity;
  if (!c || !els.inspector.classList.contains('is-open')) return;
  // Field wire block: station code, METAR-shaped report and a plain weather brief for this city.
  const wireSt = $('.js-wire-station', els.inspector);
  if (wireSt) {
    const h = S.simHours || 0;
    if (wireSt._h === undefined || Math.abs(h - wireSt._h) >= 0.1 || wireSt._city !== c.id) {
      wireSt._h = h; wireSt._city = c.id;
      setText(wireSt, WIRE.stationCodeFor(c));
      const wMet = $('.js-wire-metar', els.inspector), wLine = $('.js-wire-line', els.inspector);
      if (wMet) setText(wMet, WIRE.metarFor(c, h));
      if (wLine) setText(wLine, WIRE.weatherBrief(c, h));
    }
  }
  const visible = Game.isCityVisible(c);
  const commsRec = Game.commsOf(c.country);
  const commsDown = commsRec.state === 'BLACKOUT';
  const commsRecon = commsDown && commsRec.reconUntilH > S.simHours;
  const dark = commsDown && !commsRecon;
  const frozen = dark && commsRec.lastKnown && commsRec.lastKnown.cities ? commsRec.lastKnown.cities[c.id] : null;
  const shownInf = dark ? (frozen ? frozen.infected || 0 : 0) : visible ? c.infected : 0;
  const prev = clamp(shownInf / c.pop, 0, 1);

  const loadPct = $('.js-load-pct', els.inspector);
  const loadBar = $('.js-load-bar', els.inspector);
  if (loadPct) setText(loadPct, dark ? 'NO SIGNAL' : visible ? pctText(c.infected / c.pop) : 'UNCONFIRMED');
  if (loadBar) loadBar.style.width = (dark ? 0 : visible ? Math.min(1, prev) * 100 : 0).toFixed(1) + '%';

  const infEl = $('.js-insp-infected', els.inspector);
  if (infEl) {
    const html = dark
      ? (frozen ? `${formatExact((frozen.infected || 0) * 1e6)}<small>LAST KNOWN // NO SIGNAL</small>` : 'NO SIGNAL<small>COMMS LOST</small>')
      : visible
        ? `${formatExact(c.infected * 1e6)}<small>${pctText(c.infected / c.pop)}</small>`
        : '--<small>FOG OF WAR</small>';
    if (infEl.innerHTML !== html) infEl.innerHTML = html;
  }

  const stabEl = $('.js-insp-stability', els.inspector);
  const stabBar = $('.js-stab-bar', els.inspector);
  const stabFill = $('.js-stab-fill', els.inspector);
  const st = dark ? (frozen ? Math.max(0, frozen.stability || 0) : 0) : Math.max(0, c.stability);
  if (stabEl) {
    setText(stabEl, dark ? (frozen ? `~${Math.round(st)}%` : 'NO SIGNAL') : `${Math.round(st)}%`);
    stabEl.className = `stat-value num js-insp-stability ${dark ? 'tone-muted' : c.collapsed || st < 30 ? 'tone-red' : st < 60 ? 'tone-amber' : ''}`;
  }
  if (stabBar) {
    stabBar.classList.toggle('is-low', st < 60 && st >= 30);
    stabBar.classList.toggle('is-crit', c.collapsed || st < 30);
  }
  if (stabFill) {
    stabFill.style.width = `${st.toFixed(1)}%`;
    stabFill.style.background = c.collapsed || st < 30 ? '#b64a4d' : st < 60 ? '#c7904a' : '#7d9bae';
  }

  const moraleEl = $('.js-insp-morale', els.inspector);
  const moraleFill = $('.js-morale-fill', els.inspector);
  const mo = dark ? (frozen ? Math.max(0, Math.min(100, frozen.morale || 0)) : 0) : Math.max(0, Math.min(100, c.morale));
  if (moraleEl) {
    setText(moraleEl, dark ? (frozen ? `~${Math.round(mo)}%` : 'NO SIGNAL') : `${Math.round(mo)}%`);
    moraleEl.className = `stat-value num js-insp-morale ${dark ? 'tone-muted' : c.revolt || mo < MORALE_REVOLT ? 'tone-red' : mo < 45 ? 'tone-amber' : ''}`;
  }
  if (moraleFill) {
    moraleFill.style.width = `${mo.toFixed(1)}%`;
    moraleFill.style.background = c.revolt || mo < MORALE_REVOLT ? '#b64a4d' : mo < 45 ? '#c7904a' : '#7fb6a0';
  }

  const defEl = $('.js-insp-defense', els.inspector);
  if (defEl) {
    const dp = dark ? 0 : Game.defensePower(c);
    setText(defEl, dark ? 'NO SIGNAL' : `${Math.round(dp)}`);
    defEl.className = `stat-value num js-insp-defense ${dark ? 'tone-muted' : c.revolt || dp < 20 ? 'tone-red' : c.bastion || c.martialLaw || dp >= 45 ? 'tone-blue' : ''}`;
  }

  const jcaEl = $('.js-insp-jca', els.inspector);
  if (jcaEl) {
    const j = AI.jcaOf(S, c.country);
    setText(jcaEl, j.label);
    jcaEl.className = `stat-value js-insp-jca ${j.state === 'INTEGRATED' ? 'tone-green' : j.state === 'AUTONOMOUS' ? 'tone-amber' : 'tone-red'}`;
    const tip = `${c.country.toUpperCase()} JOINT COMMAND ALIGNMENT ${j.label} // ${j.dark ? 'COMMS BLACKOUT // BLIND OPS ONLY' : j.state === 'INTEGRATED' ? 'FULL ACCESS' : j.state === 'AUTONOMOUS' ? 'AID OK // HEAVY TROOPS NEED UPLINK' : 'HARD-SEALED // ZERO ENTRY'}`;
    if (jcaEl.title !== tip) jcaEl.title = tip;
  }

  const borderEl = $('.js-insp-border', els.inspector);
  if (borderEl) {
    let txt = 'OPEN', cls = 'tone-green';
    if (c.collapsed) { txt = 'NO AUTHORITY'; cls = 'tone-red'; }
    else if (c.borderLocked) { txt = `LOCKED·${c.lockSource === 'C2' ? 'C2' : c.lockSource === 'GOVERNOR' ? 'GOVR' : 'GOV'}`; cls = c.lockSource === 'C2' ? 'tone-blue' : 'tone-amber'; }
    setText(borderEl, txt);
    borderEl.className = `stat-value js-insp-border ${cls}`;
  }

  const fobEl = $('.js-insp-fob', els.inspector);
  if (fobEl) {
    const fobJca = S.role === 'c2' && !commsDown && AI.jcaOf(S, c.country).state === 'INTEGRATED';
    const fobTxt = c.fob ? 'ACTIVE' : S.role !== 'c2' || c.collapsed || c.revolt ? 'NONE' : commsDown ? 'NO COMMS' : fobJca ? 'AUTHORIZED' : 'LOCKED';
    setText(fobEl, fobTxt);
    fobEl.className = `stat-value js-insp-fob ${c.fob ? 'tone-blue' : fobTxt === 'AUTHORIZED' ? 'tone-green' : fobTxt === 'LOCKED' ? 'tone-amber' : 'tone-muted'}`;
  }

  const labEl = $('.js-insp-lab', els.inspector);
  if (labEl) {
    let txt = 'NONE', cls = 'tone-muted';
    if (c.lab) { txt = c.labOnline ? 'ONLINE' : 'OFFLINE'; cls = c.labOnline ? 'tone-green' : 'tone-amber'; }
    setText(labEl, txt);
    labEl.className = `stat-value js-insp-lab ${cls}`;
  }

  const chips = buildStatusChips(c);
  if (chips !== ui.statusChipsHtml) {
    const row = $('.js-status-row', els.inspector);
    if (row) row.innerHTML = chips;
    ui.statusChipsHtml = chips;
  }

  const act = buildInspectorActions(c);
  if (forceActions || act.sig !== ui.actionSig) {
    const box = $('.js-insp-actions', els.inspector);
    if (box) box.innerHTML = act.html;
    ui.actionSig = act.sig;
  }
  const nowMs = performance.now();
  if (nowMs - ui.lastCctvText > 320) {
    if (ui.inspTab === 'feed') syncCctvReadouts(c);
    if (nowMs - ui.lastInspSide > 700) { syncInspSidePanes(c); ui.lastInspSide = nowMs; }
  }
}

/* ── LAB / R&D ───────────────────────────────────────────────────── */

function buildLabFootHTML() {
  const S = Game.state;
  if (!S) return '';
  const isP = S.role === 'pathogen';
  if (isP) {
    return `<b>DNA</b> LOG-SCALED YIELD +${(S.lastDnaGain || 0).toFixed(1)} TODAY // <b>STEALTH</b> SLOWS CURE + ENABLES SMUGGLING // <b>NECROSIS</b> RAISES VISIBILITY + CURE FUNDING`;
  }
  const e = Game.economySnapshot();
  const outrage = S.simHours < S.outrageUntil
    ? `<div class="lab-alert"><b>GLOBAL OUTRAGE</b> CURE RATE -50% // ${formatDuration(S.outrageUntil - S.simHours)} LEFT</div>`
    : '';
  const quaran = e.lockedFin > 0 ? ` (${e.lockedFinNames.join(', ')})` : '';
  return `${outrage}<div><b>GDP</b> +$${e.gross.toFixed(1)}M/D // <b>MIL UPKEEP</b> -$${e.upkeep.toFixed(0)}M/D // <b>FIN PENALTY</b> -$${e.marketLoss.toFixed(0)}M/D${quaran} // <b>NET</b> ${e.net >= 0 ? '+' : '-'}$${Math.abs(e.net).toFixed(1)}M/D</div><div class="lab-econ-sub">GDP LOST $${e.gdpLost.toFixed(1)}M/D // REVOLTS ${e.revolts} // COLLAPSED ${e.collapsed}</div>`;
}

function buildMutationBlockHTML() {
  const S = Game.state;
  if (!S) return '';
  const known = Game.mutationVisible();
  const rows = known ? MUTATIONS.map(m => {
    const lvl = S.mutations[m.key] || 0;
    let pips = '';
    for (let i = 0; i < m.max; i++) pips += `<i class="pip ${i < lvl ? 'is-on' : ''}"></i>`;
    return `<div class="mutation-row ${lvl > 0 ? 'is-on' : ''}">
      <div class="mutation-main"><span class="mutation-name">${esc(m.name)}</span><span class="mutation-desc">${esc(m.desc)}</span></div>
      <div class="mutation-side"><span class="mutation-pips" aria-hidden="true">${pips}</span><span class="mutation-lvl num">T${lvl}/${m.max}</span></div>
    </div>`;
  }).join('') : '<div class="mutation-locked">STRAIN UNCONFIRMED // MUTATION DATA LOCKED BY FOG OF WAR</div>';
  return `<div class="mutation-block">
    <div class="mutation-head"><span>STRAIN MUTATIONS // PATHOGEN EVOLUTION</span><span class="num">LVL ${known ? S.mutationLevel : '??'}/8</span></div>
    ${rows}
  </div>`;
}

/* ── C2 DIRECTOR TECH TREE ───────────────────────────────────────── */

function techState(def) {
  const S = Game.state;
  if ((S.upgrades[def.key] || 0) >= 1) return 'owned';
  if (def.requires && !(S.upgrades[def.requires] >= 1)) return 'locked';
  return S.funds >= def.cost ? 'avail' : 'poor';
}

function armoryState(def) {
  const S = Game.state;
  const lvl = (S.armory && S.armory[def.key]) || 0;
  if (lvl >= def.max) return 'owned';
  return S.funds >= def.costs[lvl] ? 'avail' : 'poor';
}

function techSig() {
  const S = Game.state;
  return C2_TECH.map(t => `${t.key}:${techState(t)}`).join('|')
    + '|arm:' + ARMORY_GEAR.map(g => `${g.key}:${(S.armory && S.armory[g.key]) || 0}:${armoryState(g)}`).join(',')
    + '|bl:' + (S.bioLab || 0) + ':' + (S.samples || 0);
}

/* ── SUPPLY & RESEARCH bottom block: Squad Armory + Bio-Sample Lab ── */
function buildArmoryHTML() {
  const S = Game.state;
  const arm = S.armory || {};
  const samples = S.samples || 0;
  const gearRows = ARMORY_GEAR.map(g => {
    const lvl = arm[g.key] || 0;
    const maxed = lvl >= g.max;
    const cost = maxed ? null : g.costs[lvl];
    const afford = !maxed && S.funds >= cost;
    let pips = '';
    for (let i = 0; i < g.max; i++) pips += `<i class="pip ${i < lvl ? 'is-on' : ''}"></i>`;
    const slot = g.slot === 'all' ? 'ALL OPERATORS' : g.slot.toUpperCase();
    return `<button class="upgrade-row arm-row" type="button" data-armory="${g.key}" ${maxed || !afford ? 'disabled' : ''} title="${esc(g.name)} // ${esc(g.desc)} // ${maxed ? 'MAX TIER' : '$' + cost + 'M'}">
      <span class="upg-icon arm-icon" data-gear="${g.key}">${ARMORY_ICONS[g.key] || ''}</span>
      <span class="upg-main">
        <span class="upg-name">${esc(g.name)} <em class="arm-slot">${esc(slot)}</em></span>
        <span class="upg-desc">${esc(g.desc)}</span>
        <span class="upg-pips" aria-hidden="true">${pips}</span>
      </span>
      <span class="upg-buy ${maxed ? 'is-max' : ''}">
        <span class="upg-cost">${maxed ? 'MAX TIER' : '$' + cost + 'M'}</span>
        <span class="upg-lvl">MK ${lvl + 1}/${g.max + 1}</span>
      </span>
    </button>`;
  }).join('');
  const lab = S.bioLab || 0;
  const labMax = lab >= BIO_LAB_MAX;
  const canAnalyze = samples >= 1;
  const canLib = !labMax && samples >= BIO_LAB_SAMPLES && S.funds >= BIO_LAB_COST;
  const boost = (SAMPLE_CURE_BASE + 0.6 * lab).toFixed(1);
  return `<section class="armory-block" aria-label="Squad armory and bio-sample lab">
    <div class="armory-head">
      <span class="armory-kicker">GROUND FORCES // SQUAD ARMORY</span>
      <span class="num armory-res">LIVE SAMPLES <b class="js-sample-count">${samples}</b> // FUNDS ${formatFunds(S.funds)}</span>
    </div>
    <div class="armory-grid">${gearRows}</div>
    <div class="biolab-sub">
      <div class="biolab-head">
        <span class="armory-kicker">BIO-SAMPLE LAB // CURE ACCELERATION</span>
        <span class="num">GENOME LIBRARY T${lab}/${BIO_LAB_MAX} // CURE SPEED +${lab * 12}%</span>
      </div>
      <div class="biolab-actions">
        <button class="btn btn-c2 btn-biolab" type="button" data-biolab="analyze" ${canAnalyze ? '' : 'disabled'} title="SEQUENCE 1 LIVE STRAIN SAMPLE // INSTANT CURE +${boost}% (GROWS WITH GENOME LIBRARY)">
          <span class="btn-main"><span>ANALYZE SAMPLE</span><span class="btn-sub">INSTANT CURE +${boost}% // 1 LIVE SAMPLE</span></span><span class="btn-cost">1 SAMPLE</span>
        </button>
        <button class="btn btn-c2 btn-biolab" type="button" data-biolab="library" ${canLib ? '' : 'disabled'} title="UPGRADE GENOME LIBRARY // +12% CURE RESEARCH SPEED PER TIER // COSTS $${BIO_LAB_COST}M + ${BIO_LAB_SAMPLES} SAMPLES">
          <span class="btn-main"><span>${labMax ? 'GENOME LIBRARY MAXED' : 'GENOME LIBRARY T' + (lab + 1)}</span><span class="btn-sub">${labMax ? 'MAX TIER // +36% CURE SPEED' : 'CURE RESEARCH SPEED +12% // NEED ' + BIO_LAB_SAMPLES + ' LIVE SAMPLES'}</span></span><span class="btn-cost">${labMax ? '--' : '$' + BIO_LAB_COST + 'M + 2'}</span>
        </button>
      </div>
    </div>
  </section>`;
}

function renderC2TechHTML() {
  const S = Game.state;
  const branches = C2_BRANCHES.map(b => {
    const nodes = C2_TECH.filter(t => t.branch === b.key).sort((a, z) => a.tier - z.tier);
    const owned = nodes.filter(t => (S.upgrades[t.key] || 0) >= 1).length;
    const parts = [];
    nodes.forEach((t, i) => {
      if (i > 0) {
        const prev = nodes[i - 1];
        const on = (S.upgrades[prev.key] || 0) >= 1;
        parts.push(`<span class="tech-link ${on ? 'is-on' : ''}" aria-hidden="true"></span>`);
      }
      const st = techState(t);
      const stateTxt = st === 'owned' ? 'ONLINE' : st === 'locked' ? 'LOCKED' : `$${t.cost}M`;
      const prevName = t.requires ? ((C2_TECH.find(x => x.key === t.requires) || {}).name || t.requires) : '';
      const title = st === 'locked' ? `${t.name} // REQUIRES ${prevName}` : `${t.name} // ${t.desc} // $${t.cost}M`;
      parts.push(`<button class="tech-node is-${st}" type="button" data-upgrade="${t.key}" data-res="funds" data-cost="${st === 'owned' ? '' : t.cost}" data-state="${st}" ${st === 'avail' ? '' : 'disabled'} title="${esc(title)}" aria-label="${esc(t.name)} tier ${t.tier} ${stateTxt}">
        <span class="tech-node-top"><span class="tech-tier num">T${t.tier}</span><span class="tech-icon" aria-hidden="true">${UPGRADE_ICONS[t.key] || ''}</span><span class="tech-state">${stateTxt}</span></span>
        <span class="tech-name">${esc(t.name)}</span>
        <span class="tech-desc">${esc(t.desc)}</span>
      </button>`);
    });
    return `<section class="tech-branch" data-branch="${b.key}" style="--branch-accent:${b.accent}" aria-label="${esc(b.name)}">
      <div class="tech-branch-head"><span class="tech-branch-code num">${b.code}</span><span class="tech-branch-name">${esc(b.name)}</span><span class="tech-branch-prog num">${owned}/${nodes.length}</span></div>
      <div class="tech-track">${parts.join('')}</div>
    </section>`;
  }).join('');
  return `<div class="tech-tree" role="group" aria-label="C2 Director tech tree">${branches}</div>
    <div class="tech-hint">RESEARCH NODES LEFT TO RIGHT // EACH TIER UNLOCKS THE NEXT // SELECT AN AVAILABLE NODE TO DEPLOY</div>`;
}

function renderLab() {
  const S = Game.state;
  if (!S) return;
  const isP = S.role === 'pathogen';
  const defs = PATHOGEN_UPGRADES;
  const rows = isP ? defs.map(def => {
    const lvl = S.upgrades[def.key];
    const maxed = lvl >= def.max;
    const cost = maxed ? null : def.costs[lvl];
    const afford = maxed || (isP ? Math.floor(S.dna) >= cost : S.funds >= cost);
    let pips = '';
    for (let i = 0; i < def.max; i++) pips += `<i class="pip ${i < lvl ? 'is-on' : ''}"></i>`;
    const costTxt = maxed ? 'MAX TIER' : isP ? `${cost} DNA` : `$${cost}M`;
    return `
      <button class="upgrade-row" type="button" data-upgrade="${def.key}" data-res="${isP ? 'dna' : 'funds'}" data-cost="${maxed ? '' : cost}" data-role="${isP ? 'pathogen' : 'c2'}" ${maxed || !afford ? 'disabled' : ''}>
        <span class="upg-icon">${UPGRADE_ICONS[def.key]}</span>
        <span class="upg-main">
          <span class="upg-name">${esc(def.name)}</span>
          <span class="upg-desc">${esc(def.desc)}</span>
          <span class="upg-pips" aria-hidden="true">${pips}</span>
        </span>
        <span class="upg-buy ${maxed ? 'is-max' : ''}">
          <span class="upg-cost">${costTxt}</span>
          <span class="upg-lvl">TIER ${lvl}/${def.max}</span>
        </span>
      </button>`;
  }).join('') : renderC2TechHTML();

  const prevScroll = $('.panel-scroll', els.tabSheet);
  const keepTop = prevScroll ? prevScroll.scrollTop : 0;
  els.tabSheet.innerHTML = `
    <div class="panel-head">
      <div>
        <span class="kicker">${isP ? 'STRAIN LAB // DNA UPGRADES' : 'C2 RESEARCH // STRATEGIC TECH TREE'}</span>
        <h3>${isP ? 'PATHOGEN R&amp;D' : 'C2 TECH TREE'}</h3>
      </div>
      <div class="head-meta">
        <span>${isP ? 'DNA POINTS' : 'AVAILABLE FUNDS'}</span>
        <span class="res-val num ${isP ? 'res-dna' : 'res-funds'}">${isP ? `${Math.floor(S.dna)} DNA` : formatFunds(S.funds)}</span>
      </div>
    </div>
    <div class="panel-scroll">${rows}${buildMutationBlockHTML()}${isP ? '' : buildArmoryHTML()}</div>
    <div class="lab-foot js-lab-foot">${buildLabFootHTML()}</div>`;
  const nextScroll = $('.panel-scroll', els.tabSheet);
  if (nextScroll) nextScroll.scrollTop = keepTop;
  ui.lastLabFootHtml = buildLabFootHTML();
  ui.lastMutSig = `${S.role}|${S.mutationLevel}|${Game.mutationVisible() ? 1 : 0}|${MUTATIONS.map(m => S.mutations[m.key]).join('')}`;
  ui.lastTechSig = techSig();
  ui.lastLabSync = 0;
}

function syncLabLive() {
  const S = Game.state;
  if (!S || ui.activeTab !== 'lab') return;
  const mutSig = `${S.role}|${S.mutationLevel}|${Game.mutationVisible() ? 1 : 0}|${MUTATIONS.map(m => S.mutations[m.key]).join('')}`;
  if (mutSig !== ui.lastMutSig) { renderLab(); return; }
  if (S.role === 'c2' && techSig() !== ui.lastTechSig) { renderLab(); return; }
  const isP = S.role === 'pathogen';
  const headRes = $('.res-val', els.tabSheet);
  if (headRes) setText(headRes, isP ? `${Math.floor(S.dna)} DNA` : formatFunds(S.funds));
  for (const btn of $$('.upgrade-row', els.tabSheet)) {
    const cost = btn.dataset.cost;
    if (!cost) continue;
    const afford = btn.dataset.res === 'dna' ? Math.floor(S.dna) >= Number(cost) : S.funds >= Number(cost);
    if (btn.disabled === afford) btn.disabled = !afford;
  }
  const footEl = $('.js-lab-foot', els.tabSheet);
  if (footEl) {
    const footHtml = buildLabFootHTML();
    if (footHtml !== ui.lastLabFootHtml) {
      footEl.innerHTML = footHtml;
      ui.lastLabFootHtml = footHtml;
    }
  }
  ui.lastLabSync = performance.now();
}

function handleUpgrade(key) {
  const res = Game.actionUpgrade(key);
  if (!res.ok) {
    if (res.message) showToast(res.message, 'warn');
    return;
  }
  showToast(res.message, res.kind || 'c');
  renderLab();
  syncTopbar();
  MapView.updateCountryHeat();
  ui.commsDirty = true;
  writeSavedOp();
  syncTicker();
  if (ui.activeTab === 'stats' && els.tabSheet.classList.contains('is-open')) syncStats(true);
}

/* ── AGENTS ──────────────────────────────────────────────────────── */

function buildGovernorCardHTML() {
  const S = Game.state;
  const govs = Array.isArray(S.governors) ? S.governors : [];
  const reqs = Array.isArray(S.aidRequests) ? S.aidRequests : [];
  const barricades = S.cities.filter(c => c.borderLocked && c.lockSource === 'GOVERNOR').length;
  const aidRows = reqs.map(r => {
    const remainH = Math.max(0, Math.ceil(r.expiresH - S.simHours));
    const can = S.funds >= r.amount;
    return `<div class="aid-row" data-aid-id="${r.id}">
      <div class="aid-main">
        <span class="aid-title">EMERGENCY AID REQUEST // ${esc(r.cityLabel)}</span>
        <span class="aid-sub">${esc(r.gov)} // $${r.amount}M RELIEF // ${remainH}H WINDOW // APPROVE: FUNDS → ORDER // DENY: UNREST</span>
      </div>
      <div class="aid-btns">
        <button class="btn btn-c2 btn-aid" type="button" data-aid-action="approve" data-aid-id="${r.id}" ${can ? '' : 'disabled'}>APPROVE $${r.amount}M</button>
        <button class="btn btn-c2 btn-aid btn-aid-deny" type="button" data-aid-action="deny" data-aid-id="${r.id}">DENY</button>
      </div>
    </div>`;
  }).join('');
  const govRows = govs.map(g => {
    const active = S.cities.find(c => c.region === g.region && c.borderLocked && c.lockSource === 'GOVERNOR');
    const pending = reqs.some(r => r.region === g.region);
    const stat = active ? `BARRICADE // ${active.name.toUpperCase()}` : pending ? 'AID REQUEST PENDING' : 'ENFORCING LOCAL ORDER';
    return `<div class="gov-row">
      <span class="gov-region">${esc(g.region)}</span>
      <span class="gov-name">${esc(g.name)}</span>
      <span class="gov-stat num ${active ? 'tone-amber' : pending ? 'tone-blue' : ''}">${esc(stat)}</span>
    </div>`;
  }).join('');
  return `<article class="agent-card agent-govs">
    <div class="agent-top">
      <span class="agent-icon">${AGENT_ICONS.govs}</span>
      <div class="agent-titles"><h4>REGIONAL GOVERNORS</h4><p>AGENT 05 // AUTONOMOUS BARRICADES + EMERGENCY AID</p></div>
      <span class="agent-state ${reqs.length ? 'tone-yellow' : barricades ? 'tone-amber' : 'tone-blue'}">${reqs.length ? reqs.length + ' AID REQUEST' + (reqs.length > 1 ? 'S' : '') : barricades ? barricades + ' BARRICADE' + (barricades > 1 ? 'S' : '') : 'AUTONOMOUS'}</span>
    </div>
    ${aidRows ? `<div class="aid-list">${aidRows}</div>` : '<div class="aid-empty">NO PENDING EMERGENCY AID REQUESTS // APPROVE OR DENY REQUESTS AS THEY ARRIVE</div>'}
    <div class="gov-list">${govRows}</div>
  </article>`;
}

function buildAirWingCardHTML() {
  const S = Game.state;
  const hq = Game.hqCity();
  const arkTo = S.hqMove ? S.byId.get(S.hqMove.toId) : null;
  const arkFrom = S.hqMove ? S.byId.get(S.hqMove.fromId) : null;
  const arkTxt = S.hqMove
    ? `ARK IN FLIGHT // ${arkFrom ? arkFrom.name.toUpperCase() : '--'} → ${arkTo ? arkTo.name.toUpperCase() : '--'} // ETA ${Math.max(1, Math.ceil(S.hqMove.arriveH - S.simHours))}H`
    : hq ? `ARK DOCKED // ${hq.name.toUpperCase()} // RADAR RING ${HQ_RING_KM} KM` : 'ARK --';
  const rows = AIR_ORDER.map(key => {
    const def = AIR_TYPES[key];
    const st = Game.airState(key);
    let pips = '';
    for (let i = 0; i < st.max; i++) pips += `<i class="pip ${i < st.ready ? 'is-on' : ''}"></i>`;
    const stateTxt = st.ready <= 0 ? `REARMING // ${formatDuration(st.nextH)}` : st.ready < st.max ? `PARTIAL // NEXT ${formatDuration(st.nextH)}` : `READY // COOLDOWN ${formatDuration(Game.airCooldownH(key))}`;
    return `<div class="air-wing-row ${st.ready <= 0 ? 'is-empty' : ''}" title="${esc(def.name)} // ${esc(def.desc)}">
      <span class="aw-code num">${esc(def.short)}</span>
      <span class="aw-main"><span class="aw-name">${esc(def.name)}</span><span class="aw-state">${esc(stateTxt)}</span></span>
      <span class="aw-side"><span class="mutation-pips" aria-hidden="true">${pips}</span><span class="aw-count num">${st.ready}/${st.max}</span></span>
    </div>`;
  }).join('');
  return `<article class="agent-card agent-airwing">
    <div class="agent-top">
      <span class="agent-icon">${AGENT_ICONS.air}</span>
      <div class="agent-titles"><h4>AIR WING STATUS</h4><p>${esc(arkTxt)}</p></div>
      <span class="agent-state ${S.hqMove ? 'tone-yellow' : S.hqLost ? 'tone-red' : 'tone-blue'}">${S.hqLost ? 'HQ LOST' : S.hqMove ? 'ARK IN FLIGHT' : `CP ${String(Math.floor(S.commandPoints || 0)).padStart(3, '0')}`}</span>
    </div>
    <div class="air-wing-list">${rows}</div>
  </article>`;
}

function rankName(m) { return SQUAD_RANKS[clamp(m.rank || 0, 0, SQUAD_RANKS.length - 1)]; }

function squadWeaponLabel(m) {
  const g = ARMORY_GEAR.find(x => x.key === m.weapon);
  const lvl = (Game.state.armory && Game.state.armory[m.weapon]) || 0;
  return `${g ? g.name : String(m.weapon || 'WEAPON').toUpperCase()} MK ${lvl + 1}`;
}

function buildSquadCardHTML() {
  const S = Game.state;
  const squad = Array.isArray(S.squad) ? S.squad : [];
  const kia = squad.filter(m => m.status === 'KIA');
  const active = squad.filter(m => m.status === 'ACTIVE');
  const ms = S.squadMission;
  const msCity = ms ? S.byId.get(ms.cityId) : null;
  const glyphs = { rifleman: 'R', medic: '+', gunner: 'H', sniper: 'S' };
  const rows = squad.map(m => {
    const hp = Math.round(Math.max(0, Math.min(100, m.hp || 0)));
    const mo = Math.round(Math.max(0, Math.min(100, m.morale || 0)));
    const dead = m.status === 'KIA';
    const hurt = m.status === 'WOUNDED';
    const stateTxt = dead ? 'KIA // PERMADEATH' : hurt ? `WOUNDED // ${Math.max(1, Math.ceil(m.woundedUntil - S.simHours))}H` : 'ACTIVE // READY';
    const tone = dead ? 'red' : hurt ? 'amber' : 'green';
    return `<div class="squad-row ${dead ? 'is-kia' : hurt ? 'is-wounded' : ''}">
      <span class="sq-glyph" aria-hidden="true">${glyphs[m.slot] || 'R'}</span>
      <div class="sq-main">
        <div class="sq-line"><span class="sq-name">${esc(m.name)}</span><span class="sq-rank num">${esc(rankName(m))}</span></div>
        <div class="sq-role">${esc(m.role)} // ${esc(squadWeaponLabel(m))} // ${m.missions || 0} OPS</div>
        <div class="sq-bars">
          <span class="sq-bar"><span>HP</span><span class="mini-bar"><i style="width:${hp}%"></i></span><b class="num">${hp}</b></span>
          <span class="sq-bar"><span>MOR</span><span class="mini-bar"><i style="width:${mo}%"></i></span><b class="num">${mo}</b></span>
        </div>
      </div>
      <span class="sq-state tone-${tone}">${esc(stateTxt)}</span>
    </div>`;
  }).join('');
  let missionHtml = '';
  if (ms && msCity) {
    const prog = clamp((S.simHours - ms.departH) / Math.max(0.01, ms.returnH - ms.departH), 0, 1);
    const phase = S.simHours < ms.arriveH ? 'EN ROUTE // AIRLIFT' : S.simHours < ms.arriveH + SWEEP_H ? 'ON TARGET // GROUND SWEEP' : 'EXTRACTING // SAMPLES ABOARD';
    missionHtml = `<div class="squad-mission">
      <div class="sq-ms-head"><span>SQUAD DEPLOYED // ${esc(msCity.name.toUpperCase())}</span><span class="num">ETA ${Math.max(1, Math.ceil(ms.returnH - S.simHours))}H</span></div>
      <div class="bar"><i style="width:${(prog * 100).toFixed(1)}%"></i></div>
      <div class="sq-ms-sub"><span>${phase}</span><span class="num">CASUALTY RISK ${Math.round(ms.risk * 100)}%</span></div>
    </div>`;
  }
  const recruit = kia.length ? `<button class="btn btn-c2 btn-full sq-recruit" type="button" data-squad-action="recruit" ${S.funds >= RECRUIT_COST * kia.length ? '' : 'disabled'} title="RECRUIT REPLACEMENTS // PERMADEATH // FRESH OPERATORS START AT RECRUIT RANK">
      <span class="btn-main"><span>RECRUIT REPLACEMENT${kia.length > 1 ? 'S' : ''} (${kia.length})</span><span class="btn-sub">FILL KIA SLOTS // PERMADEATH // BACK TO ACTIVE DUTY</span></span>
      <span class="btn-cost">$${RECRUIT_COST * kia.length}M</span>
    </button>` : '';
  return `<article class="agent-card agent-squad">
    <div class="agent-top">
      <span class="agent-icon">${AGENT_ICONS.squad}</span>
      <div class="agent-titles"><h4>GROUND SQUAD // STRIKE TEAM</h4><p>4-OPERATOR TEAM // HELI GROUND SWEEP + VIP EXTRACT</p></div>
      <span class="agent-state ${ms ? 'tone-yellow' : kia.length ? 'tone-red' : 'tone-green'}">${ms ? 'ON MISSION' : kia.length ? `${kia.length} KIA` : `READY ${active.length}/4`}</span>
    </div>
    <div class="agent-metrics">
      <div class="agent-metric"><span>LIVE SAMPLES</span><b class="num">${S.samples || 0}</b></div>
      <div class="agent-metric"><span>BIO-SAMPLE LAB</span><b class="num">T${S.bioLab || 0}/${BIO_LAB_MAX}</b></div>
      <div class="agent-metric"><span>FIELD OPS</span><b class="num">${S.stats.squadOps || 0}<small> // KIA ${S.stats.kia || 0}</small></b></div>
    </div>
    ${missionHtml}
    <div class="squad-list">${rows}</div>
    ${recruit}
  </article>`;
}

function buildAgentsHTML() {
  const S = Game.state;
  const up = S.upgrades;
  const openRoutes = Game.routes.filter(r => !r.a.borderLocked && !r.b.borderLocked);
  let activeVectors = 0;
  let estNew = 0;
  for (const r of openRoutes) {
    const aVis = Game.isCityVisible(r.a), bVis = Game.isCityVisible(r.b);
    const pa = aVis ? r.a.infected / r.a.pop : 0, pb = bVis ? r.b.infected / r.b.pop : 0;
    if ((pa > 0.008 && r.b.pop - r.b.infected > r.b.pop * 0.02) || (pb > 0.008 && r.a.pop - r.a.infected > r.a.pop * 0.02)) activeVectors++;
  }
  for (const c of S.cities) {
    if (c.infected <= 0 || !Game.isCityVisible(c)) continue;
    const prev = c.infected / c.pop;
    estNew += Game.growthMult(c, 0) * c.infected * Math.max(0, 1 - prev);
  }
  const growth = 0.86 * (1 + 0.20 * up.vector) * (1 + 0.15 * ((S.mutations && S.mutations.sprint) || 0));
  const locked = S.cities.filter(c => c.borderLocked).length;
  const avgStab = S.cities.reduce((a, c) => a + c.stability, 0) / S.cities.length;
  const onlineLabs = S.cities.filter(c => c.labOnline).length;
  const totalLabs = S.cities.filter(c => c.lab).length;
  const gov = Game.governmentStatusCounts();
  const labGdp = S.cities.filter(c => c.lab).reduce((a, c) => a + Game.cityGDP(c), 0);
  const avgMorale = Game.globalMorale();
  const deployed = S.who.filter(u => u.status === 'ACTIVE' || u.status === 'EN_ROUTE').length;
  const confirmed = S.role === 'c2' ? Game.confirmedInfected() : S.totalInfected;
  const confirmedOutbreak = Game.hasConfirmedOutbreak();

  const pState = S.role === 'c2' && !confirmedOutbreak
    ? { t: 'UNCONFIRMED', c: '' }
    : confirmed <= 1e-9
      ? { t: 'DORMANT', c: '' }
      : activeVectors === 0 ? { t: 'LOCKED OUT', c: 'tone-blue' } : { t: 'ACTIVE', c: 'tone-red' };

  const unitRows = S.who.map(u => {
    let stateLabel, targetLabel = '--', targetId = '', showBar = false, progress = 0;
    if (u.status === 'EN_ROUTE' || u.status === 'RETURN') {
      const to = S.byId.get(u.target);
      targetLabel = to ? to.name.toUpperCase() : '--';
      targetId = to ? to.id : '';
      stateLabel = u.status === 'RETURN' ? 'RETURN // STANDBY' : 'EN ROUTE // AIRLIFT';
      showBar = true;
      progress = clamp((S.simHours - u.departH) / Math.max(0.01, u.arriveH - u.departH), 0, 1);
    } else if (u.status === 'ACTIVE') {
      const c = S.byId.get(u.target);
      stateLabel = 'ON SITE // SUPPRESSING';
      targetLabel = c ? c.name.toUpperCase() : '--';
      targetId = c ? c.id : '';
    } else {
      const c = S.byId.get(u.location || u.home);
      stateLabel = 'STANDBY';
      targetLabel = c ? c.name.toUpperCase() : '--';
      targetId = c ? c.id : '';
    }
    return `
      <button class="unit-row" type="button" data-focus-city="${targetId}" ${targetId ? '' : 'disabled'} aria-label="${u.id} ${stateLabel} ${targetLabel}">
        <span class="unit-id">${u.id}</span>
        <span class="unit-status">
          <span class="unit-state">${stateLabel}</span>
          ${showBar ? `<span class="unit-progress"><i style="width:${(progress * 100).toFixed(0)}%"></i></span>` : ''}
        </span>
        <span class="unit-target">${esc(targetLabel)}</span>
      </button>`;
  }).join('');

  const hubs = S.cities.filter(c => c.lab).map(c =>
    `<span class="lab-hub ${c.labOnline ? '' : 'is-off'}">${esc(c.name.toUpperCase())}</span>`
  ).join('');

  const showGovs = S.role === 'c2';
  const agentCount = showGovs ? 7 : 4;
  return `
    <div class="panel-head">
      <div>
        <span class="kicker">AUTONOMOUS LAYER // TICK ENGINE</span>
        <h3>DUTY ROSTER <em>(${agentCount})</em></h3>
      </div>
      <span class="head-meta">LIVE FEED // ${agentCount} ACTIVE</span>
    </div>
    <div class="panel-scroll">
      ${showGovs ? buildAirWingCardHTML() + buildSquadCardHTML() : ''}
      <article class="agent-card">
        <div class="agent-top">
          <span class="agent-icon">${AGENT_ICONS.pathogen}</span>
          <div class="agent-titles"><h4>PATHOGEN STRAIN</h4><p>AGENT 01 // VECTOR ENGINE</p></div>
          <span class="agent-state ${pState.c}">${pState.t}</span>
        </div>
        <div class="agent-metrics">
          <div class="agent-metric"><span>GROWTH RATE</span><b class="num">×${growth.toFixed(2)}</b></div>
          <div class="agent-metric"><span>OPEN VECTORS</span><b class="num">${activeVectors}/${openRoutes.length}</b></div>
          <div class="agent-metric"><span>CASES / DAY</span><b class="num">${formatCount(estNew * 1e6)}</b></div>
        </div>
      </article>

      <article class="agent-card">
        <div class="agent-top">
          <span class="agent-icon">${AGENT_ICONS.gov}</span>
          <div class="agent-titles"><h4>NATIONAL GOVERNMENTS</h4><p>AGENT 02 // STABILITY WATCH</p></div>
          <span class="agent-state ${gov.revolting > 0 ? 'tone-red' : locked > 0 ? 'tone-blue' : ''}">${gov.revolting > 0 ? gov.revolting + ' REVOLT' : locked > 0 ? locked + ' LOCKED' : 'WATCH'}</span>
        </div>
        <div class="agent-metrics">
          <div class="agent-metric"><span>AVG MORALE</span><b class="num">${Math.round(avgMorale)}%</b></div>
          <div class="agent-metric"><span>AVG STABILITY</span><b class="num">${avgStab.toFixed(1)}%</b></div>
          <div class="agent-metric"><span>COLLAPSED</span><b class="num">${S.collapsedCountries.size}<small>/${S.countryCount}</small></b></div>
        </div>
      </article>

      ${showGovs ? buildGovernorCardHTML() : ''}

      <article class="agent-card">
        <div class="agent-top">
          <span class="agent-icon">${AGENT_ICONS.who}</span>
          <div class="agent-titles"><h4>WHO / CDC RAPID RESPONSE</h4><p>AGENT 03 // 3 MOBILE TEAMS</p></div>
          <span class="agent-state ${deployed > 0 ? 'tone-green' : ''}">${deployed > 0 ? deployed + ' DEPLOYED' : 'STANDBY'}</span>
        </div>
        <div class="unit-list">${unitRows}</div>
      </article>

      <article class="agent-card">
        <div class="agent-top">
          <span class="agent-icon">${AGENT_ICONS.corp}</span>
          <div class="agent-titles"><h4>BIOCORP LABS</h4><p>AGENT 04 // PRIVATE CONTAINMENT</p></div>
          <span class="agent-state ${onlineLabs > 0 ? 'tone-yellow' : ''}">${onlineLabs}/${totalLabs} ONLINE</span>
        </div>
        <div class="agent-metrics">
          <div class="agent-metric"><span>GDP OUTPUT</span><b class="num">+$${labGdp.toFixed(0)}M/D</b></div>
          <div class="agent-metric"><span>LOCAL SUPPRESS</span><b class="num">${onlineLabs} ACTIVE</b></div>
          <div class="agent-metric"><span>RESEARCH</span><b class="num">+${(onlineLabs * 2).toFixed(1)}%</b></div>
        </div>
        <div class="lab-hubs">${hubs}</div>
      </article>
    </div>`;
}

function syncAgents(force = false) {
  const S = Game.state;
  if (!S || ui.activeTab !== 'agents') return;
  const oldScroll = $('.panel-scroll', els.tabSheet);
  const st = oldScroll ? oldScroll.scrollTop : 0;
  const html = buildAgentsHTML();
  if (!force && html === ui.lastAgentsHtml) { ui.lastAgentsSync = performance.now(); return; }
  els.tabSheet.innerHTML = html;
  const sc = $('.panel-scroll', els.tabSheet);
  if (sc) sc.scrollTop = st;
  ui.lastAgentsHtml = html;
  ui.agentsDirty = false;
  ui.lastAgentsSync = performance.now();
}

/* ── STATISTICS / TELEMETRY DECK ─────────────────────────────────── */

function syncStats(force = false) {
  const S = Game.state;
  if (!S || ui.activeTab !== 'stats') return;
  StatsView.mount(els.tabSheet, {
    onLocate: city => { Game.audio.select(); openInspector(city, { focus: true }); },
    onToast: (msg, kind) => showToast(msg, kind || 'c'),
    onSave: () => writeSavedOp()
  });
  StatsView.update(force);
  ui.lastStatsSync = performance.now();
}

/* ── COMMS LOG ───────────────────────────────────────────────────── */

function buildCommsHTML() {
  const S = Game.state;
  const entries = S.logs.map(l => {
    const fresh = ui.lastLogRenderedSeq > 0 && l.seq > ui.lastLogRenderedSeq;
    return `<div class="log-entry ${fresh ? 'is-fresh' : ''}"><span class="log-time num">${esc(l.time)}Z</span><span class="log-tag tag-${esc(l.tag)}">${esc(l.tag)}</span><span class="log-msg">${esc(l.text)}</span></div>`;
  }).join('');
  const wires = WIRE.wireDeskItems(S, 3).map(it => `<div class="sitrep-wire-row"><span class="sitrep-lane" data-lane="${esc(it.lane)}">${esc(it.lane)}</span><span class="sitrep-wire-txt">${esc(it.text)}</span></div>`).join('');
  return `
    <div class="panel-head">
      <div>
        <span class="kicker">SECURE CHANNEL 07 // GLOBAL FEED</span>
        <h3>COMMS LOG <em>// LIVE</em></h3>
      </div>
      <span class="head-meta">EVENTS <span class="num" style="color:#c7d6df">${S.logs.length}</span></span>
    </div>
    <div class="panel-scroll">
      <div class="sitrep-plate">
        <div class="sitrep-head"><span>JOINT BIO-THREAT DIRECTORATE // SITREP</span><span class="num">${esc(WIRE.NETWORK)} DESK</span></div>
        <div class="sitrep-line num">${esc(WIRE.sitrepLine(S))}</div>
        <div class="sitrep-wire">${wires}</div>
      </div>
      <div class="log-list">${entries || '<div class="log-empty">NO TRAFFIC // CHANNEL QUIET</div>'}</div>
    </div>`;
}

function syncComms(force = false) {
  const S = Game.state;
  if (!S || ui.activeTab !== 'comms') return;
  const oldScroll = $('.panel-scroll', els.tabSheet);
  const st = oldScroll ? oldScroll.scrollTop : 0;
  const html = buildCommsHTML();
  if (!force && html === ui.lastCommsHtml) {
    ui.lastLogRenderedSeq = S.logSeq;
    ui.commsDirty = false;
    ui.lastCommsSync = performance.now();
    return;
  }
  els.tabSheet.innerHTML = html;
  const sc = $('.panel-scroll', els.tabSheet);
  if (sc) sc.scrollTop = st;
  ui.lastCommsHtml = html;
  ui.lastLogRenderedSeq = S.logSeq;
  ui.commsDirty = false;
  ui.lastCommsSync = performance.now();
}

function renderTab(tab) {
  if (tab === 'lab') renderLab();
  else if (tab === 'agents') syncAgents(true);
  else if (tab === 'stats') syncStats(true);
  else if (tab === 'comms') {
    ui.lastCommsHtml = '';
    syncComms(true);
  } else if (HqView.isHqTab(tab)) {
    HqView.reset();
    HqView.render(els.tabSheet, tab);
  }
}

/* ── ACTIONS + ROLE ──────────────────────────────────────────────── */

function cancelAirMode() {
  if (!ui.airMode) return;
  ui.airMode = null;
  const S = Game.state;
  if (S) syncAirUI(S);
  syncFieldPrompt();
}

function cancelHqMoveMode(quiet = false) {
  if (!ui.hqMoveMode) return;
  ui.hqMoveMode = false;
  const S = Game.state;
  if (S && S.selectedCity) syncInspectorValues(true);
  syncFieldPrompt();
  if (!quiet) showToast('ARK RELOCATION CANCELLED', 'c');
}

function flashResult(res) {
  if (res.ok) { if (res.message) showToast(res.message, res.kind || 'c'); }
  else if (res.message) { showToast(res.message, 'warn'); Game.audio.alarm(0.5); }
}

function handleSquadAction(action) {
  if (action !== 'recruit') return;
  const res = Game.actionRecruit();
  flashResult(res);
  if (!res.ok) return;
  ui.agentsDirty = true; ui.commsDirty = true; ui.lastAgentsHtml = '';
  syncTopbar();
  MapView.updateCountryHeat();
  writeSavedOp();
  syncTicker();
  if (ui.activeTab === 'stats' && els.tabSheet.classList.contains('is-open')) syncStats(true);
  if (ui.activeTab === 'agents' && els.tabSheet.classList.contains('is-open')) syncAgents(true);
}

function handleArmory(key) {
  const res = Game.actionArmory(key);
  flashResult(res);
  if (!res.ok) return;
  ui.commsDirty = true;
  syncTopbar();
  MapView.updateCountryHeat();
  renderLab();
  writeSavedOp();
  syncTicker();
  if (ui.activeTab === 'stats' && els.tabSheet.classList.contains('is-open')) syncStats(true);
}

function handleBioLab(kind) {
  const res = Game.actionBioLab(kind);
  flashResult(res);
  if (!res.ok) return;
  ui.commsDirty = true; ui.agentsDirty = true;
  syncTopbar();
  MapView.updateCountryHeat();
  const S = Game.state;
  if (S && S.selectedCity) syncInspectorValues();
  renderLab();
  writeSavedOp();
  syncTicker();
  if (ui.activeTab === 'stats' && els.tabSheet.classList.contains('is-open')) syncStats(true);
}

function handleAirMode(key) {
  const S = Game.state;
  if (!S || !S.started || S.ended) return;
  if (S.role !== 'c2') {
    showToast('AIR WING UNDER C2 COMMAND', 'warn');
    return;
  }
  const st = Game.airState(key);
  if (st.ready <= 0) {
    showToast(`${AIR_TYPES[key].name} // REARMING`, 'warn');
    Game.audio.alarm(0.4);
    return;
  }
  if (ui.airMode === key) {
    cancelAirMode();
    showToast('AIR TASKING CANCELLED', 'c');
    return;
  }
  if (ui.airMode) cancelAirMode();
  if (ui.hqMoveMode) cancelHqMoveMode(true);
  ui.airMode = key;
  showToast(`${AIR_TYPES[key].name} ARMED // SELECT TARGET CITY`, 'c');
  Game.audio.select();
  syncAirUI(S);
  syncFieldPrompt();
}

function doAction(action, city) {
  const S = Game.state;
  if (!S || !city || S.ended) return { ok: false };
  let res = { ok: false };
  if (action === 'patient-zero') res = Game.actionPatientZero(city);
  else if (action === 'seed-spore') res = Game.actionSeedSpore(city);
  else if (action === 'breach') res = Game.actionBreach(city);
  else if (action === 'fob') res = Game.actionFob(city);
  else if (action === 'border') res = Game.actionBorder(city);
  else if (action === 'strike') res = Game.actionStrike(city);
  else if (action === 'recon') res = Game.actionRecon(city);
  else if (action === 'martial') res = Game.actionMartial(city);
  else if (action === 'surge') res = Game.actionSurge(city);
  else if (action === 'stimulus') res = Game.actionStimulus(city);
  else if (action === 'evac') res = Game.actionEvac(city);
  else if (action === 'vaccine') res = Game.actionVaccine(city);
  else if (action === 'orbital') res = Game.actionOrbital(city);
  else if (action === 'relocate-hq') res = Game.actionRelocateHq();
  else if (action === 'grant') res = Game.actionDiplomaticGrant(city);
  else if (action === 'jca-uplink') res = Game.actionUplink(city);
  else if (action === 'jca-airlift') res = Game.actionJcaAirlift(city);
  else if (action === 'jca-cordon') res = Game.actionJcaCordon(city);
  else if (action === 'jca-recon') res = Game.actionReconOverflight(city);
  else if (action === 'jca-strike') res = Game.actionContainmentStrike(city);
  else if (action === 'ark-move') {
    if (S.role === 'c2' && !S.hqLost && S.hqCityId === city.id && !S.hqMove) {
      ui.hqMoveMode = !ui.hqMoveMode;
      if (ui.hqMoveMode && ui.airMode) cancelAirMode();
      showToast(ui.hqMoveMode ? 'COMMAND ARK RELOCATION // SELECT DESTINATION CITY ON MAP' : 'ARK RELOCATION CANCELLED', 'c');
      if (ui.hqMoveMode) Game.audio.select();
      syncFieldPrompt();
      syncTopbar();
      if (S.selectedCity === city) syncInspectorValues(true);
      return { ok: ui.hqMoveMode };
    }
    res = Game.actionMoveHq(city);
    if (ui.hqMoveMode) ui.hqMoveMode = false;
  }
  else if (action.startsWith('air-')) res = Game.actionAir(action.slice(4), city);

  if (res.ok) {
    if (res.message) showToast(res.message, res.kind || 'c');
  } else if (res.message) {
    showToast(res.message, 'warn');
    Game.audio.alarm(0.5);
  }
  MapView.updateCountryHeat();
  ui.agentsDirty = true;
  ui.commsDirty = true;
  syncTopbar();
  if (S.selectedCity === city) syncInspectorValues();
  syncAlerts();
  syncFieldPrompt();
  if (res.ok) {
    // Major action: persist immediately, refresh ticker + STATS so feedback is instant.
    writeSavedOp();
    syncTicker();
    if (ui.activeTab === 'stats' && els.tabSheet.classList.contains('is-open')) syncStats(true);
    ui.lastCommsHtml = '';
  }
  return res;
}

function toggleSound() {
  const S = Game.state;
  const on = !(S && S.soundOn !== false);
  if (S) S.soundOn = on;
  if (on) Game.audio.unlock();
  Game.setSound(on);
  if (on) ensureCollapseThemeAudio();
  syncSoundUI();
  showToast(on ? 'AUDIO ONLINE' : 'AUDIO MUTED', on ? 'c' : 'warn');
}

/* ── DARK HORROR TRANSITION + TITLE FACTION SELECT ───────────────── */

const START_TIP = '“GOOD RELATIONS WITH A COUNTRY ALLOWS YOU TO FORTIFY THEM WITH AN FOB.”';
const ALERT_TIPS = {
  hq: 'RELOCATE THE MAIN HQ BEFORE THE CITY FALLS, OR LOSE HALF YOUR MILITARY POWER.',
  bastion: 'WHEN MOST CITIES FALL, THE LAST BASTION PROTOCOL FORTIFIES THREE STABLE HUBS.',
  mutation: 'MUTATING PATHOGENS ADAPT. CURE RESEARCH MUST KEEP PACE.'
};

function showTransition(tip, opts = {}) {
  const ov = els.transitionOverlay;
  if (!ov) { if (opts.onDone) opts.onDone(); return; }
  const duration = opts.duration == null ? 1500 : opts.duration;
  clearTimeout(ui.transitionTimer);
  clearTimeout(ui.transitionFadeTimer);
  setText(els.transitionTip, tip || START_TIP);
  ov.hidden = false;
  ov.classList.remove('is-out');
  const inner = $('.transition-inner', ov);
  if (inner) {
    inner.style.animation = 'none';
    void inner.offsetWidth;
    inner.style.animation = '';
  }
  ui.transitionActive = true;
  stopRenderLoops();
  ui.transitionTimer = setTimeout(() => {
    ov.classList.add('is-out');
    ui.transitionFadeTimer = setTimeout(() => {
      ov.hidden = true;
      ov.classList.remove('is-out');
      ui.transitionActive = false;
      syncRenderLoops();
      if (opts.onDone) opts.onDone();
    }, 170);
  }, duration);
}

function hideTransition() {
  clearTimeout(ui.transitionTimer);
  clearTimeout(ui.transitionFadeTimer);
  if (els.transitionOverlay) {
    els.transitionOverlay.hidden = true;
    els.transitionOverlay.classList.remove('is-out');
  }
  ui.transitionActive = false;
  syncRenderLoops();
}

// Major global alerts can flash the dark horror transition with a matching tip.
// Emergency alerts pull 2X / 3X back to the slow-burn 1X clock so the player can read and react.
const MAJOR_ALERT_KINDS = new Set(['hq', 'revolt', 'bastion', 'mutation', 'escalation']);
// Full-screen skull transitions are for rare beats only. Revolts arrive in waves across many cities,
// so they stay in the alert stack and speed drop but never take over the screen. Other alert kinds
// share a 30 s cooldown so the skull never reloads back-to-back.
const SKULL_ALERT_KINDS = new Set(['hq', 'bastion', 'mutation']);
const SKULL_ALERT_COOLDOWN_MS = 30000;

function watchMajorAlerts() {
  const S = Game.state;
  if (!S || !S.started || S.ended) return;
  if (els.briefingOverlay && !els.briefingOverlay.hidden) return;
  const now = performance.now();
  for (const a of S.alerts) {
    if (ui.seenAlerts.has(a.id)) continue;
    ui.seenAlerts.add(a.id);
    if (MAJOR_ALERT_KINDS.has(a.kind) && S.speed > 1) {
      Game.setSpeed(1);
      syncSpeedUI();
      syncTopbar();
      showToast('EMERGENCY ALERT // SPEED DROPPED TO 1X', 'warn');
    }
    if (!SKULL_ALERT_KINDS.has(a.kind)) continue;
    const tip = ALERT_TIPS[a.kind];
    if (!tip) continue;
    if (ui.transitionActive || now - ui.lastAlertTransitionAt < SKULL_ALERT_COOLDOWN_MS) continue;
    ui.lastAlertTransitionAt = now;
    showTransition(tip);
  }
}

function selectFaction(role) {
  const S = Game.state;
  if (S && S.started) return;
  ui.selectedFaction = role;
  const selP = role === 'pathogen';
  const selC = role === 'c2';
  for (const [btn, on] of [[els.btnPlayPathogen, selP], [els.btnPlayC2, selC]]) {
    if (!btn) continue;
    btn.classList.toggle('is-selected', on);
    btn.setAttribute('aria-pressed', String(on));
  }
  if (els.btnInitiate) els.btnInitiate.disabled = !(selP || selC);
  if (els.titleHint) {
    els.titleHint.classList.toggle('is-ready', !!(selP || selC));
    els.titleHint.dataset.faction = role || '';
    els.titleHint.textContent = selP
      ? 'PATHOGEN STRAIN ARMED // INITIATE TO RELEASE'
      : selC ? 'C2 DIRECTOR ARMED // INITIATE TO DEPLOY'
        : 'SELECT A FACTION';
  }
}

function resetFactionSelect() {
  ui.selectedFaction = null;
  for (const btn of [els.btnPlayPathogen, els.btnPlayC2]) {
    if (!btn) continue;
    btn.classList.remove('is-selected');
    btn.setAttribute('aria-pressed', 'false');
  }
  if (els.btnInitiate) els.btnInitiate.disabled = true;
  if (els.titleHint) {
    els.titleHint.classList.remove('is-ready');
    els.titleHint.dataset.faction = '';
    els.titleHint.textContent = 'SELECT A FACTION';
  }
  showTitleWire();
}

/* ── GNN-7 WIRE DESK ON THE MENU HINT LINE ───────────────────────── */

// No saved op: the desk still has copy. With a saved op the lines come from its real state
// (station weather for its cities, treasury, grid, wire desk) so the menu reacts to the last run.
const TITLE_WIRE_FALLBACK = [
  { lane: 'WEATHER', text: 'WEATHER DESK // METAR REPORTS AT THE TOP OF EACH HOUR' },
  { lane: 'MARKET', text: 'THE LEDGER // TREASURY WATCH EACH EVENING AT 18:00Z' },
  { lane: 'WIRE', text: 'MERIDIAN WIRE // COPY REPRINTED WITH PERMISSION' },
  { lane: 'DESK', text: 'THE LINE // HOSPITAL ADMISSIONS IN FIVE CAPITALS, WEEKDAYS' },
  { lane: 'DESK', text: 'CORRECTIONS // CLARIFICATIONS ON THE WIRE' }
];
let titleWireIdx = 0;
let titleWireTimer = 0;

function showTitleWire() {
  if (!els.mnWireText) return;
  const S = Game.state;
  if (S && S.started) return;
  const saved = readSavedOp();
  const pool = saved && saved.state ? WIRE.wireDeskItems(saved.state, 8) : TITLE_WIRE_FALLBACK;
  const list = pool && pool.length ? pool : TITLE_WIRE_FALLBACK;
  const it = list[titleWireIdx % list.length];
  titleWireIdx++;
  els.mnWireText.textContent = String(it.text || '').includes('//') ? it.text : `${it.lane} // ${it.text}`;
  els.mnWireText.classList.remove('is-swap');
  void els.mnWireText.offsetWidth;
  els.mnWireText.classList.add('is-swap');
}

function startTitleWire() {
  if (titleWireTimer) return;
  showTitleWire();
  titleWireTimer = setInterval(() => {
    try { if (MenuStage.visible()) showTitleWire(); } catch (err) { /* menu only */ }
  }, 6500);
}

// The feed tag and the feed code follow the scene on the wall. MenuStage calls this on every cut.
function onMenuScene(info) {
  if (!info) return;
  const n = pad2(info.index);
  const tag = String(info.tag || 'LIVE').toUpperCase();
  setText(els.titleFeedTag, 'LIVE FEED ' + n + ' // ' + tag);
}

/* ── TITLE DOSSIERS + SAVED OPS ──────────────────────────────────── */

const SAVE_KEY = 'gc2.op.save.v1';
const BCAST_PREF_KEY = 'gc2.pref.broadcast';
const DIFF_PREF_KEY = 'gc2.pref.difficulty';
function readBroadcastPref() {
  try { return localStorage.getItem(BCAST_PREF_KEY) === 'compact' ? 'compact' : 'full'; } catch (err) { return 'full'; }
}
function writeBroadcastPref(mode) {
  try { localStorage.setItem(BCAST_PREF_KEY, mode === 'compact' ? 'compact' : 'full'); } catch (err) { /* ignore */ }
}
const BULLETIN_PREF_KEY = 'gc2.pref.bulletins';
function bulletinPrefOn() {
  try { return localStorage.getItem(BULLETIN_PREF_KEY) !== 'off'; } catch (err) { return true; }
}
function writeBulletinPref(on) {
  try { localStorage.setItem(BULLETIN_PREF_KEY, on ? 'on' : 'off'); } catch (err) { /* ignore */ }
}
function readDiffPref() {
  try { return Nation.normalizeDifficulty(localStorage.getItem(DIFF_PREF_KEY)); } catch (err) { return Nation.DEFAULT_DIFFICULTY; }
}
function writeDiffPref(key) {
  try { localStorage.setItem(DIFF_PREF_KEY, Nation.normalizeDifficulty(key)); } catch (err) { /* ignore */ }
}
const VOLUME_PREF_KEY = 'gc2.pref.volume';
const VOLUME_STEPS = [0.3, 0.55, 0.7, 1];
function readVolumePref() {
  try { const v = parseFloat(localStorage.getItem(VOLUME_PREF_KEY)); return isFinite(v) ? clamp(v, 0, 1) : 0.7; } catch (err) { return 0.7; }
}
function writeVolumePref(v) { try { localStorage.setItem(VOLUME_PREF_KEY, String(v)); } catch (err) { /* ignore */ } }
function cycleVolume() {
  const cur = Game.audio.volume || 0.7;
  let next = VOLUME_STEPS.find(v => v > cur + 0.001);
  if (next == null) next = VOLUME_STEPS[0];
  Game.audio.setVolume(next);
  writeVolumePref(next);
  const S = Game.state;
  if (S && S.soundOn === false) { S.soundOn = true; Game.setSound(true); }
  Game.audio.unlock();
  ensureCollapseThemeAudio();
  syncSoundUI();
  showToast(`MASTER VOLUME // ${Math.round(next * 100)}%`, 'c');
  return next;
}

/* ── POST-COLLAPSE THEME // DETECTION, LATCH, DUCKING, UI ────────── */

const COLLAPSE_THEME_PREF_KEY = 'gc2.pref.collapsetheme';
const COLLAPSE_SUSTAIN_MS = 6000;
const COLLAPSE_MIN_TICKS = 2;

function normalizeCollapseThemePref(v) { return v === 'on' || v === 'off' ? v : 'auto'; }
function readCollapseThemePref() {
  try { return normalizeCollapseThemePref(localStorage.getItem(COLLAPSE_THEME_PREF_KEY)); } catch (err) { return 'auto'; }
}
function writeCollapseThemePref(v) {
  const mode = normalizeCollapseThemePref(v);
  ui.collapsePref = mode;
  try { localStorage.setItem(COLLAPSE_THEME_PREF_KEY, mode); } catch (err) { /* ignore */ }
  return mode;
}

// Subtle HUD stamp mirrors the live collapse bus (off while loading, muted or faded out).
function syncCollapseStamp() {
  // The cold open borrows the collapse voice for the "Last Stand" score; keep the HUD stamp off while it plays
  // and while a finished intro keeps that score running in the lobby (introEncore).
  const on = !ui.introActive && !ui.introEncore && !!(Game.audio && typeof Game.audio.collapseActive === 'function' && Game.audio.collapseActive());
  if (els.collapseStamp) {
    if (els.collapseStamp.hidden === on) els.collapseStamp.hidden = !on;
    els.collapseStamp.setAttribute('aria-hidden', on ? 'false' : 'true');
    els.collapseStamp.dataset.reason = on ? (ui.collapseTestRunning ? 'test' : (ui.collapseReason || 'collapse')) : '';
  }
  document.body.classList.toggle('has-collapse-score', on);
}

function refreshCollapseTestButtons() {
  const label = ui.collapseTestRunning ? 'PLAYING // STOP TEST' : '[TEST]';
  if (els.titleModalBody) {
    const b = $('[data-title-action="test-collapse"]', els.titleModalBody);
    if (b) b.textContent = label;
  }
  const ab = document.querySelector('[data-adm="collapsetest"]');
  if (ab) ab.textContent = ui.collapseTestRunning ? 'STOP COLLAPSE THEME' : 'TEST COLLAPSE THEME';
}

// Plays collapse_theme through the shared AudioContext, master gain and limiter for device checks.
// Never touches the per-run latch. Plays the full track on loop until STOP TEST is tapped again,
// Settings closes, or another test starts. If a latched run theme is already on air, the test
// rides that single voice and leaves it running.
function runCollapseThemeTest() {
  if (ui.collapseTestRunning) { stopCollapseThemeTest(); return; }
  stopAudioTest();
  const S = Game.state;
  if (S && S.soundOn === false) { S.soundOn = true; Game.setSound(true); syncSoundUI(); }
  Game.audio.unlock();
  ui.collapseTestOwned = !Game.audio.collapseActive();
  ui.collapseTestRunning = true;
  ui.collapseTestTimer = null;
  Game.audio.startCollapseTheme({ fade: 1.2 });
  refreshCollapseTestButtons();
  syncCollapseStamp();
}

function stopCollapseThemeTest(resetBtn = true) {
  if (!ui.collapseTestRunning && !ui.collapseTestTimer) return;
  ui.collapseTestRunning = false;
  if (ui.collapseTestTimer) { clearTimeout(ui.collapseTestTimer); ui.collapseTestTimer = null; }
  if (ui.collapseTestOwned) {
    ui.collapseTestOwned = false;
    Game.audio.stopCollapseTheme(0.7);
  }
  if (resetBtn) refreshCollapseTestButtons();
  syncCollapseStamp();
}

// One-shot latch per run: S.hasTriggeredCollapseTheme flips true once and stays latched until reset.
function confirmCollapseTheme(reason = 'global') {
  const S = Game.state;
  if (!S || !S.started || S.hasTriggeredCollapseTheme) return false;
  S.hasTriggeredCollapseTheme = true;
  ui.collapseReason = reason || 'collapse';
  if (ui.collapseTestRunning && ui.collapseTestOwned) ui.collapseTestOwned = false; // adopt the test voice, never duplicate
  // Muted runs still hand the theme to the audio engine: it holds the request and starts on unmute.
  if ((ui.collapsePref || 'auto') !== 'off') Game.audio.startCollapseTheme({ fade: 2.5 });
  syncCollapseStamp();
  return true;
}

// Self-heal: if the run is latched but the voice is not on air (mute/unmute, iOS context resume, late decode), start it.
function ensureCollapseThemeAudio() {
  const S = Game.state;
  if (!S || !S.started || !S.hasTriggeredCollapseTheme) return;
  if ((ui.collapsePref || 'auto') === 'off' || S.soundOn === false) return;
  if (ui.collapseTestRunning) return;
  if (Game.audio.collapseActive() || Game.audio.collapseWanted) return;
  Game.audio.startCollapseTheme({ fade: 1.6 });
  syncCollapseStamp();
}

// Fade out + clear the latch (New Match, load/rewind, Admin stabilize). Keeps the current state object.
function resetCollapseTheme() {
  const S = Game.state;
  ui.introEncore = false;
  if (S) S.hasTriggeredCollapseTheme = false;
  ui.collapseStreak = 0;
  ui.collapseSince = 0;
  ui.collapseReason = '';
  if (ui.collapseTestRunning || ui.collapseTestTimer) {
    ui.collapseTestRunning = false;
    ui.collapseTestOwned = false;
    if (ui.collapseTestTimer) { clearTimeout(ui.collapseTestTimer); ui.collapseTestTimer = null; }
    refreshCollapseTestButtons();
  }
  Game.audio.stopCollapseTheme(1.4);
  syncCollapseStamp();
}

// Decoupled sim-clock detector. AUTO fires only after COLLAPSE_MIN_TICKS consecutive sim ticks
// and at least COLLAPSE_SUSTAIN_MS, so brief spikes never false-fire. Endgame fires at once.
function evaluateCollapseAudio(force = false) {
  const S = Game.state;
  if (!S || !S.started) return;
  const ev = evaluateCollapseState(S);
  if (!ev.collapse) {
    ui.collapseStreak = 0;
    ui.collapseSince = 0;
    // Recovery: the state stabilized (cure, calm, sterilize, grids restored) -> fade out and clear the latch.
    // A manual ON override is not a collapse latch, so it keeps playing until the run ends or the mode changes.
    if (S.hasTriggeredCollapseTheme && ui.collapseReason !== 'pref-on') resetCollapseTheme();
    return;
  }
  const now = performance.now();
  if (ui.collapseStreak === 0) ui.collapseSince = now;
  ui.collapseStreak++;
  const sustained = ui.collapseStreak >= COLLAPSE_MIN_TICKS && (now - ui.collapseSince) >= COLLAPSE_SUSTAIN_MS;
  if (ev.reasons.endgame || force || sustained) confirmCollapseTheme(ev.reason || 'global');
  ensureCollapseThemeAudio();
}

// Preference change mid-run: stop the old voice, re-arm detection, then honor the new mode.
function applyCollapseThemePref() {
  const S = Game.state;
  resetCollapseTheme();
  if (!S || !S.started) {
    // Lobby: if a held intro score was just cut (preference change), fall back to the lobby track.
    if (!ui.introActive && els.briefingOverlay && !els.briefingOverlay.hidden) {
      try { Game.audio.startTitleMusic({ fade: 1.2 }); } catch (err) { /* ignore */ }
      try { Game.audio.startMenuNews({ fade: 1.2 }); } catch (err) { /* ignore */ }
    }
    return;
  }
  const pref = ui.collapsePref || 'auto';
  if (pref === 'on') { confirmCollapseTheme(S.ended ? 'aftermath' : 'pref-on'); return; }
  if (pref === 'auto') evaluateCollapseAudio();
}

function cycleCollapseThemePref() {
  const cur = ui.collapsePref || 'auto';
  const next = cur === 'auto' ? 'on' : cur === 'on' ? 'off' : 'auto';
  writeCollapseThemePref(next);
  applyCollapseThemePref();
  showToast(`COLLAPSE THEME // ${next.toUpperCase()}`, 'c');
  return next;
}

// Cold open replay (Settings / Intel): plays the intro over the menu. A finished replay keeps the Last Stand score
// going in the lobby (no lobby track); a skipped replay restores the lobby music + title scene after.
function replayIntro() {
  if (!Intro.available() || ui.introActive) return;
  closeTitleModal();
  const S = Game.state;
  const variant = S && S.role === 'pathogen' ? 'pathogen' : 'steel';
  let context = null;
  if (S && S.patientZero) context = { region: S.patientZero.region, hub: S.patientZero.name, country: S.patientZero.country };
  Game.audio.stopTitleMusic(0.25);
  try { Game.audio.stopMenuNews(0.25); } catch (err) { /* ignore */ }
  // A held score from the last intro restarts from the top with this replay.
  if (ui.introEncore) {
    ui.introEncore = false;
    try { Game.audio.stopCollapseTheme(0.1); } catch (err) { /* ignore */ }
  }
  const inMenu = !!(els.briefingOverlay && !els.briefingOverlay.hidden);
  MenuStage.stop();
  ui.introActive = true;
  Intro.play({
    variant, context, holdScore: inMenu,
    onDone: (info) => {
      ui.introActive = false;
      markIntroSeen(); ui.introSeen = true;
      const menu = !!(els.briefingOverlay && !els.briefingOverlay.hidden);
      const hold = menu && !!(info && info.holdScore);
      if (menu) ui.introEncore = hold;
      syncCollapseStamp();
      if (menu) {
        MenuStage.start();
        if (!hold) Game.audio.startTitleMusic({ fade: 1.4 });
        try { Game.audio.startMenuNews({ fade: 1.8 }); } catch (err) { /* ignore */ }
      }
      syncRenderLoops();
    }
  });
  syncRenderLoops();
}

const TITLE_DOSSIERS = {
  intel: {
    kicker: 'SIM-AEGIS DOSSIER // V3.0.0',
    head: 'INTEL BRIEF',
    html: () => `
      <section class="dossier-sec">
        <h3><span>00</span> COLD OPEN // THE LAST NORMAL MORNING</h3>
        <p class="dossier-lead">A 37-second film in one visual language: a cold dawn, a rail platform, a hospital doorway and a quiet news desk. Then the map lights up, the convoys roll, and a lone soldier fires one round in the dark. The Last Stand track carries the film and the shot lands on its hit. The score stays on air in the menu after a full play.</p>
        <button class="scenario-btn" type="button" data-title-action="intro-replay">[REPLAY INTRO]</button>
      </section>
      <section class="dossier-sec">
        <h3><span>01</span> WHAT'S NEW // V3.0.0</h3>
        <p class="dossier-lead">NEW FILM. NEW LOBBY. The old channel-flip montage and the old title screen are gone. The cold open is now one cinematic film and the menu is now a command-center situation wall built from flat panels, a live feed, a threat board and two order cards. Everything under the surface still runs the same game.</p>
        <ul class="dossier-list">
          <li><b>COLD OPEN // THE LAST NORMAL MORNING</b> Nine new code-drawn shots replace the old 46-scene montage: dawn city, rail platform, hospital doors, studio floor, map table, convoy, barricade, checkpoint, lone street. The soldier-and-zombie shot is rebuilt from scratch as a full-frame night scene: the muzzle flash lights the whole street, a smoking casing spins out, the body drops. No REC burn-in, no timecode. Just a small GNN-7 unit mark after the shot. The clean title card signs off with STAY AHEAD OF IT.</li>
          <li><b>SITUATION WALL // NEW MENU</b> The lobby is a control-room wall. A large live feed panel carries the GLOBAL C2 lockup and rotates through twelve new AI-generated scenes with crossfades. A live threat board runs beside it. The two factions are now large order cards with objectives and a SELECTED stamp. The GNN-7 wire runs under the feed. [VIEW FEED] clears the wall to show the art alone.</li>
          <li><b>GNN-7 NETWORK DESK</b> Every daily bulletin airs as GNN-7 with anchor Haley Voss, a nameplate, a next-programme teaser, a rundown, a wire SITREP, a desk weather line and a B-roll monitor. The monitor shows AI-generated field footage for the threat phase: a calm morning (commute, port, press room, council chamber), a developing crisis (highway closures, roadblocks, bio-lab, hazmat sweep, grid blackout) or an emergency (street perimeter, unrest, city fires, evacuation column, unverified field footage). Weather radar and the CARRIER LOST card stay code-drawn.</li>
          <li><b>FIELD WIRE &amp; MAP</b> City inspectors show a GNN-7 station code, a weather report and a brief. The comms tab opens with a SITREP and wire lines. The map has a day/night shade, escalation pings at 10% / 35% / 70% infection and shape markers for collapsed cities. Reduced-motion calms shake, sweeps and pings.</li>
          <li><b>HOME SEAT</b> Pick one of 29 governments across every region with asymmetric baselines: treasury, GDP, population, grid capacity, industry, hospitals, corruption, trust, diplomatic clout and starting bases. If your seat falls to anarchy or full infection, you lose unless the government reaches a fortified bunker or the command ark.</li>
          <li><b>LIVE CITY FEED &amp; MILITARY COMMAND</b> Tap any city for a procedural CCTV feed that reacts to infection, riots, blackouts and deployed troops, with INFRASTRUCTURE, GARRISON &amp; TRANSIT and LOCAL GOVT tabs. Feed states: NORMAL, RIOT / CURFEW, OUTBREAK, ENGAGEMENT (soldiers, tanks, jets and a bomber fighting the infected, with a live unit tally), rare QUARANTINE (martial law plus a severe 20%+ outbreak only) and FALLEN / DEAD SIGNAL. The right-hand MILITARY // C2 FORCES drawer runs the 4-step pipeline: build a base in a state, train branch squads, manufacture vehicles and dispatch convoys with real seat capacity, fuel burn, ETA and map transit. Diplomatic actions run on envoy enactment timers.</li>
          <li><b>3-STAGE EMERGENCY BROADCAST</b> Every new day triggers a CRT news feed shaped by the live threat level. Stage 1 is a muted slate-blue studio ticker with a light cable-news synth bed. Stage 2 adds a pulsing amber border, scanlines and an alternating 853/960 Hz two-tone EAS signal. Stage 3 is a crimson DEFCON 1 strobe frame with heavier CRT distortion, a klaxon siren and a rapid EAS triple-burst. Settings has FULL/COMPACT mode, master volume and [TEST AUDIO] to run all 3 stages on demand.</li>
          <li><b>DIFFICULTY TIERS</b> Five tiers on the country select screen: STANDBY, STANDARD, SEVERE, BLACKOUT and NO HOPE. Each tier is one static rule set for spread, mutations, income, grids, unrest, diplomacy and military costs. NO HOPE is Ironman: one save slot, hidden Day-01 spillover, and a slot wiped at match end.</li>
          <li><b>AGENCIES: CHARTER · PROCURE · STAFF</b> CDC, WHO and custom mandate agencies start [UNCHARTERED / OFFLINE]. Pay Treasury and Diplomatic Clout to charter each HQ, order real hardware from its Procurement Manifest (PCR labs, BSL-3/BSL-4 suites, imaging and triage gear, cold-chain freezers and bio-transport vans, field test kits and PPE lots) with delivery delays in hours, then headhunt, hire or poach named specialists from the Talent Pool. Empty desks or missing critical gear cap output and stamp a visible bottleneck.</li>
          <li><b>SLOW-BURN CLOCK</b> 1X runs 60 real seconds per in-game day (2.5 seconds per in-game hour). 2X is 30 seconds per day and 3X is 20 seconds per day; 2X and 3X drop back to 1X on major emergency alerts. Pause still lets you buy equipment, hire staff and plan grids.</li>
          <li><b>CONSENT &amp; RELATIONS</b> C2 commands only the selected home seat. Foreign orders (lockdowns, strikes, field hospitals, air sorties, FOBs, ark relocation) stay locked until that country grants consent at the relations threshold or joins the coalition. GRANT, AID and INTEL raise relations.</li>
          <li><b>ECONOMY / GRIDS / COALITION / FORCES</b> Tax and interest sliders, emergency bonds, five funded sectors, power and water plants, repair crews, chartered agencies, member nations and a four-tier mobilization tree from beat police to heavy bombers.</li>
          <li><b>C2 COMMAND OVERHAUL</b> FOB field clinics, WHO teams, 12-node C2 Tech Tree, governors, black-swan shocks, rogue actors, air wing, a clickable news ticker and the STATS war-room deck remain online under the new national layer.</li>
        </ul>
      </section>
      <section class="dossier-sec">
        <h3><span>02</span> OBJECTIVES</h3>
        <div class="dossier-cols">
          <div class="dossier-col dossier-col-p"><h4>PATHOGEN STRAIN</h4><p>Infect 80% of the urban network, or collapse 60% of national governments. Seed patient zero, breach borders, mutate, and outrun the cure.</p></div>
          <div class="dossier-col dossier-col-c"><h4>C2 DIRECTOR</h4><p>Push the cure to 100%, or eradicate every active transmission chain. Run the air wing, fortify cities with FOBs, lock borders and strike hot zones.</p></div>
        </div>
      </section>
      <section class="dossier-sec">
        <h3><span>03</span> RULES OF THE WAR ROOM</h3>
        <ul class="dossier-list">
          <li><b>FOB</b> Fortifies a city, suppresses spread and runs a field clinic that heals infected every tick. Costs $45M, with $4M daily upkeep. Decommission to save upkeep.</li>
          <li><b>FIELD HOSPITAL</b> $35M Antiviral Surge cuts local infection growth 70% for 5 days and steadily cures patients. Drive a city back to 0 cases to earn a +$40M containment bounty and morale boost.</li>
          <li><b>BORDER LOCK</b> Slows spread but cuts GDP and stability. Lift lockdown for free to restore tax revenue. A border breach reopens a locked country.</li>
          <li><b>CURFEW / MARTIAL LAW</b> Halts local transmission 65%, doubles militia defense, drains morale 4% per day.</li>
          <li><b>STIMULUS / EVAC</b> $25M stimulus restores +20 morale and order to stop riots. Evacuation shelters civilians: casualties -30%, cure data +, GDP -15%.</li>
          <li><b>STRIKE</b> CBRN strike removes 75% of a city's infected. Heavy collateral: stability drops and public outrage halves cure speed.</li>
          <li><b>TECH TREE</b> C2 Research is a 3-branch, 4-tier tree: Medical &amp; Cure Ops, Military &amp; Containment, Government, Intel &amp; Economy. Each tier unlocks the next.</li>
          <li><b>GOVERNORS</b> Regional governors impose local barricades and send Emergency Aid Requests. Approve to spend funds for morale and order; deny at a morale cost.</li>
          <li><b>WORLD NEWS</b> Click any headline in the bottom ticker to focus its city or open the comms log.</li>
          <li><b>MORALE</b> Cities under 25% morale revolt, flip hostile and tear down their FOB. Medics and FOBs restore morale.</li>
          <li><b>MUTATIONS</b> Every few days the pathogen adapts: Sprint, Hide, Burst, Frenzy. Each level raises DNA income and spread.</li>
          <li><b>MAIN HQ</b> The HQ earns command points for sorties. If its city falls you lose half your air power until you relocate.</li>
          <li><b>LAST BASTION</b> When 60% of cities have fallen, three stable hubs fortify as citadels.</li>
          <li><b>JOINT COMMAND ALIGNMENT (JCA)</b> Every nation holds one stance: INTEGRATED (full access: radar, airspace, air bases, auto-airlifts, FOBs), AUTONOMOUS (defends itself, takes humanitarian aid, needs UPLINK before heavy troops) or ISOLATED (borders sealed with wire, zero foreign entry). Tap a nation for the 3-command strip: UPLINK / AIRLIFT / STAND DOWN-LOCK.</li>
          <li><b>COMMS BLACKOUT</b> If a nation reaches 90% infection its grid and telemetry go dark: cities show NO SIGNAL, CCTV drops to CARRIER LOST, JCA falls to ISOLATED / DARK. Convoys, troop staging and UPLINK are blocked with ACTION BLOCKED // NO LOCAL COMMS until infection returns to 75% and the grid is restored. Blind ops only: BLIND RESUPPLY, RECON OVERFLIGHT (live telemetry ~10 s), CONTAINMENT STRIKE.</li>
        </ul>
      </section>
      <section class="dossier-sec">
        <h3><span>04</span> CONTROLS</h3>
        <ul class="dossier-list">
          <li><b>TAP CITY</b> Inspect and act on a city.</li>
          <li><b>SPACE</b> Hold or resume. <b>1 / 2 / 3</b> set speed. <b>+ / -</b> zoom. <b>R</b> recenter. <b>M</b> mute. <b>ESC</b> close.</li>
          <li><b>DAY PLATE</b> Cycles 1X, 2X, 3X and hold. Auto-save writes the operation every few seconds while the clock runs.</li>
        </ul>
      </section>`
  },
  manual: {
    kicker: 'FM-01 // FIELD MANUAL',
    head: 'FIELD MANUAL',
    html: () => `
      <section class="dossier-sec">
        <h3><span>01</span> MAP SYMBOLS</h3>
        <div class="dossier-grid">
          <div><b>RED DIAMOND</b><span>Pathogen / hostile city</span></div>
          <div><b>BLUE SQUARE</b><span>MIL FOB</span></div>
          <div><b>GREEN CROSS</b><span>WHO / CDC rapid team</span></div>
          <div><b>GOLD TRIANGLE</b><span>BioCorp lab hub</span></div>
          <div><b>GOLD SHIELD</b><span>Main HQ</span></div>
          <div><b>CYAN RING</b><span>Last Bastion citadel</span></div>
        </div>
        <div class="dossier-statusrow">
          <span><i class="ls-dot ls-hostile"></i>ISOLATED</span><span><i class="ls-dot ls-alert"></i>AUTONOMOUS</span><span><i class="ls-dot ls-loyal"></i>INTEGRATED</span>
        </div>
      </section>
      <section class="dossier-sec">
        <h3><span>02</span> CITY ACTIONS</h3>
        <ul class="dossier-list">
          <li><b>PATHOGEN</b> Patient Zero index case, Spore Seed, Border Breach.</li>
          <li><b>C2</b> CBRN Strike, Field Hospital / Antiviral Surge, Stimulus / Ration Drop, Evacuation / Safe Zone, Curfew / Martial Law, Lock Borders / Lift Lockdown, Deploy / Decommission FOB, Recon Sweep, Relocate HQ. Tech unlocks add Vaccine Dose and Orbital Cleanse.</li>
          <li><b>AIR WING</b> Helicopter: airlift, medics, morale +15. Jet: precision strike, -45% infected. Bomber: thermobaric strike, -85% infected, sterilizes the zone, heavy morale and GDP damage.</li>
        </ul>
      </section>
      <section class="dossier-sec">
        <h3><span>03</span> WAR ECONOMY &amp; NATIONAL COMMAND</h3>
        <ul class="dossier-list">
          <li><b>NATIONAL ECONOMY</b> The ECONOMY tab sets tax rate, interest rate and emergency bonds, and funds five sectors: agriculture, energy, manufacturing, logistics and biotech. Tax revenue and exports pay for sector programs, agency budgets, force upkeep and debt interest.</li>
          <li><b>GRIDS</b> The GRIDS tab builds thermal, hydro, nuclear and diesel capacity against peak demand, plus water treatment, desalination, pipelines and chlorination. Blackouts and contamination drain morale and feed unrest.</li>
          <li><b>FORCES</b> Units need recruits, daily upkeep, fuel from the energy sector and equipment from manufacturing. If reserves run dry, forces stall and readiness falls.</li>
          <li><b>DAILY BROADCAST</b> Press F or Escape to skip the broadcast. JUMP TO HOTSPOT opens the worst affected city at once.</li>
          <li><b>DIFFICULTY</b> Pick the tier on the country select screen. The active tag ([STD], [SEVERE], [NO HOPE]...) stays in the top bar and in every STATS snapshot. RESUME OP restores the saved tier.</li>
          <li><b>AGENCIES</b> CDC, WHO and custom agencies open in the COALITION tab. Charter the HQ, order equipment from the Procurement Manifest (deliveries arrive in in-game hours), then hire specialists from the Talent Pool or poach them from another agency. Cure research needs a BSL-3 suite and a lab technician in the same agency; PPE lots drain during outbreaks.</li>
          <li><b>CONSENT</b> You command only your selected home country. Foreign cities show [FOREIGN ORDER LOCKED] until relations reach the consent threshold or the country joins the coalition. Use GRANT, AID and INTEL in the COALITION tab, then invite them.</li>
          <li><b>CLOCK &amp; AUDIO</b> 1X is a slow-burn day (60 seconds), 2X 30 seconds, 3X 20 seconds. Major emergency alerts drop 2X / 3X to 1X. The lobby loops the main theme after the first tap. A live run plays the in-game music bed instead of the synth drone. When the collapse score starts, the music fades out and returns when the score stops. Headphones or speakers: Settings has master volume and [TEST AUDIO] for the 3 broadcast stages.</li>
          <li><b>GDP</b> National GDP pays daily income. Lockdowns and infected cities shrink it.</li>
          <li><b>DNA</b> Pathogens earn DNA from infection and mutations. Spend it on strain upgrades in Supply &amp; Research.</li>
          <li><b>UPKEEP</b> Every FOB costs $4M per day. Decommission unneeded FOBs or research Wartime Industrial Mobilization to cut upkeep 30% and raise integrated-city GDP 45%.</li>
        </ul>
      </section>`
  },
  scenarios: {
    kicker: 'SIM-AEGIS // EXERCISE LIST',
    head: 'SCENARIOS',
    html: () => `
      <section class="dossier-sec">
        <div class="scenario-row is-open">
          <div><b>SIM-AEGIS-01</b><span>STANDARD EXERCISE // 83 CITIES // DUAL ROLE</span></div>
          <button class="scenario-btn" type="button" data-title-action="deploy">DEPLOY</button>
        </div>
        <div class="scenario-row is-sealed">
          <div><b>SIM-AEGIS-02</b><span>ASYMMETRIC STRAIN // AIRBORNE VARIANT</span></div>
          <span class="scenario-sealed">SEALED</span>
        </div>
        <div class="scenario-row is-sealed">
          <div><b>SIM-AEGIS-03</b><span>OPERATION BLACK LOCK // TOTAL LOCKDOWN</span></div>
          <span class="scenario-sealed">SEALED</span>
        </div>
        <p class="dossier-lead">Sealed exercises are not part of this build. SIM-AEGIS-01 is the live simulation with every field system and rebalance rule online.</p>
      </section>`
  }
};

function settingsHtml() {
  const S = Game.state;
  const on = !S || S.soundOn !== false;
  const bcMode = readBroadcastPref();
  // Uses the save status cached on menu mount; no localStorage read when the modal opens.
  const saved = ui.saveInfo;
  const savedTxt = saved
    ? `DAY ${pad2(saved.day)} // ${saved.roleTxt === 'PATHOGEN' ? 'PATHOGEN STRAIN' : 'C2 DIRECTOR'} // ${saved.tag}`
    : 'NO SAVED OPERATION';
  const dcfg = Nation.difficultyOf(readDiffPref());
  const cPref = readCollapseThemePref();
  const ip = ui.introPref || 'first';
  let full = false;
  try { full = !!document.fullscreenElement; } catch (err) { full = false; }
  return `
    <section class="dossier-sec">
      <h3><span>01</span> AUDIO // MUSIC, BROADCAST &amp; ALARMS</h3>
      <div class="setting-row">
        <div><b>SYNTHESIZED AUDIO</b><span>Interface clicks, sonar pings, alarms and broadcast beds. The first tap unlocks the shared AudioContext and starts the lobby music. Lobby: main_music.mp3 with the quiet news report menu_news.mp3 underneath it (it keeps playing under the Last Stand score and stops when a run starts). Live run: game_music.mp3.</span></div>
        <button class="setting-btn ${on ? 'is-on' : 'is-off'}" type="button" data-title-action="audio">${on ? 'ON' : 'OFF'}</button>
      </div>
      <div class="setting-row">
        <div><b>MASTER VOLUME</b><span>Drives the HUD sound button and limiter-protected output. iPhone-speaker safe.</span></div>
        <button class="setting-btn" type="button" data-title-action="volume">${Math.round((Game.audio.volume || 0.7) * 100)}%</button>
      </div>
      <div class="setting-row">
        <div><b>BULLETIN AUDIO</b><span>Tier 2/3 EAS and siren bulletin voices. When OFF, bulletins fall back to the quiet advisory bed and the ticker stays silent.</span></div>
        <button class="setting-btn ${bulletinPrefOn() ? 'is-on' : 'is-off'}" type="button" data-title-action="bulletins">${bulletinPrefOn() ? 'ON' : 'OFF'}</button>
      </div>
      <div class="setting-row">
        <div><b>TEST AUDIO // 4 TIERS</b><span>Tier 0 quiet studio bed · Tier 1 advisory bed · Tier 2 EAS 853/960 Hz two-tone bursts · Tier 3 siren klaxon + EAS triple-burst. Admin test unlocks both uploaded phase clips.</span></div>
        <button class="setting-btn is-on" type="button" data-title-action="test-audio">[TEST AUDIO] RUN 4 TIERS</button>
      </div>
      <div class="setting-row">
        <div><b>COLLAPSE THEME</b><span>Bundled "Last Stand" score. AUTO: plays once per run when the world or your home seat collapses for a sustained window. ON: plays from match start. OFF: never plays. When it plays, the lobby track or in-game music fades out and returns when it stops; the lobby news report keeps playing quietly under it. The same track also scores the cold open intro.</span></div>
        <button class="setting-btn ${cPref === 'off' ? 'is-off' : 'is-on'}" type="button" data-title-action="collapse-theme">${cPref.toUpperCase()}</button>
      </div>
      <div class="setting-row">
        <div><b>TEST COLLAPSE THEME</b><span>collapse_theme via the shared AudioContext, master volume and limiter. Fades in and plays the full track on loop until you tap STOP TEST (or close Settings). Does not arm the one-shot latch.</span></div>
        <button class="setting-btn is-on" type="button" data-title-action="test-collapse">${ui.collapseTestRunning ? 'PLAYING // STOP TEST' : '[TEST]'}</button>
      </div>
    </section>
    <section class="dossier-sec">
      <h3><span>01B</span> COLD OPEN // THE LAST NORMAL MORNING</h3>
      <div class="setting-row">
        <div><b>COLD OPEN INTRO</b><span>A 37-second code-drawn film before the menu, scored by the Last Stand track (it keeps going in the menu after a full play, and fades out on skip). Nine shots move from a normal morning to the collapse, a night street, the soldier shot and a clean title card. FIRST LAUNCH: plays once on the first load. ALWAYS: also plays when you start a match, with that run's outbreak region. OFF: never plays on its own. Skip any time with [SKIP], Space, Enter or Escape.</span></div>
        <button class="setting-btn ${ip === 'off' ? 'is-off' : 'is-on'}" type="button" data-title-action="intro-pref">${ip === 'always' ? 'ALWAYS' : ip === 'off' ? 'OFF' : 'FIRST LAUNCH'}</button>
      </div>
      <div class="setting-row">
        <div><b>REPLAY INTRO</b><span>Plays the film now and returns to the menu. Uses the live run's region and title variant when a match is active.</span></div>
        <button class="setting-btn is-on" type="button" data-title-action="intro-replay">[REPLAY INTRO]</button>
      </div>
    </section>
    <section class="dossier-sec">
      <h3><span>02</span> SAVED OPERATION</h3>
      <div class="setting-row">
        <div><b>AUTOSAVE SLOT</b><span>${savedTxt}</span></div>
        <button class="setting-btn is-danger" type="button" data-title-action="clear-save" ${saved ? '' : 'disabled'}>ERASE</button>
      </div>
    </section>
    <section class="dossier-sec">
      <h3><span>02B</span> DAILY BROADCAST</h3>
      <div class="setting-row">
        <div><b>BROADCAST MODE</b><span>Full pauses on every new day. Compact shows a banner only.</span></div>
        <button class="setting-btn ${bcMode === 'compact' ? 'is-off' : 'is-on'}" type="button" data-title-action="broadcast">${bcMode === 'compact' ? 'COMPACT' : 'FULL'}</button>
      </div>
    </section>
    <section class="dossier-sec">
      <h3><span>02C</span> DIFFICULTY PROTOCOL</h3>
      <div class="setting-row">
        <div><b>NEXT MATCH TIER</b><span>${esc(dcfg.tag)} ${esc(dcfg.name)} // ${dcfg.ironman ? 'IRONMAN: one save slot, autosave on every action and day, slot wiped at match end.' : 'Saved per match. RESUME OP restores the tier stamped on the save.'}</span></div>
        <button class="setting-btn" type="button" data-title-action="difficulty">${esc(dcfg.name)}</button>
      </div>
    </section>
    <section class="dossier-sec">
      <h3><span>03</span> DISPLAY</h3>
      <div class="setting-row">
        <div><b>FULLSCREEN</b><span>Fill the screen with the war room.</span></div>
        <button class="setting-btn" type="button" data-title-action="fullscreen">${full ? 'EXIT' : 'ENTER'}</button>
      </div>
    </section>
    <div class="dossier-stamp">GLOBAL C2 // SIM-AEGIS ENGINE<br>V2.5.0 // BUILD 27.12.26</div>`;
}

// Dossier modal listeners: attached on open, removed again on close so nothing lingers
// on the window or the modal while the menu is idle.
function onTitleModalClick(e) {
  if (e.target === els.titleModal) { closeTitleModal(); return; }
  if (e.target.closest('#btnTitleModalClose')) { closeTitleModal(); return; }
  const act = e.target.closest('[data-title-action]');
  if (!act || act.disabled) return;
  const a = act.dataset.titleAction;
  if (a === 'deploy' || a === 'close') { closeTitleModal(); return; }
  if (a === 'audio') { toggleSound(); openTitleModal('settings'); return; }
  if (a === 'clear-save') { clearSavedOp(); openTitleModal('settings'); return; }
  if (a === 'broadcast') {
    const next = readBroadcastPref() === 'compact' ? 'full' : 'compact';
    writeBroadcastPref(next);
    if (Game.state) {
      if (!Game.state.settings) Game.state.settings = { broadcast: next };
      Game.state.settings.broadcast = next;
      if (Game.state.started) writeSavedOp();
    }
    openTitleModal('settings');
    return;
  }
  if (a === 'bulletins') {
    const next = !bulletinPrefOn();
    writeBulletinPref(next);
    if (Game.state) {
      if (!Game.state.settings) Game.state.settings = { broadcast: readBroadcastPref() };
      Game.state.settings.bulletinAudio = next;
      if (Game.state.started) {
        try { News.tick(Game, { force: true }); } catch (err) { /* ignore */ }
        writeSavedOp();
      }
    }
    openTitleModal('settings');
    return;
  }
  if (a === 'difficulty') {
    const order = Nation.DIFFICULTY_ORDER;
    const next = order[(order.indexOf(readDiffPref()) + 1) % order.length];
    writeDiffPref(next);
    openTitleModal('settings');
    return;
  }
  if (a === 'volume') {
    stopAudioTest(false);
    cycleVolume();
    openTitleModal('settings');
    return;
  }
  if (a === 'test-audio') { runAudioTest(); return; }
  if (a === 'collapse-theme') { cycleCollapseThemePref(); openTitleModal('settings'); return; }
  if (a === 'test-collapse') { runCollapseThemeTest(); return; }
  if (a === 'intro-pref') {
    const cur = ui.introPref || 'first';
    ui.introPref = writeIntroPref(cur === 'first' ? 'always' : cur === 'always' ? 'off' : 'first');
    openTitleModal('settings');
    return;
  }
  if (a === 'intro-replay') { replayIntro(); return; }
  if (a === 'fullscreen') {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
    } catch (err) { /* fullscreen may be blocked */ }
    openTitleModal('settings');
  }
}

function onTitleModalKeydown(e) {
  if (e.key === 'Escape') { e.preventDefault(); closeTitleModal(); }
}

function openTitleModal(kind) {
  if (!els.titleModal) return;
  stopAudioTest(false);
  stopCollapseThemeTest(false);
  const dossier = kind === 'settings'
    ? { kicker: 'SETTINGS // FIELD CONFIG', head: 'SETTINGS', html: settingsHtml }
    : TITLE_DOSSIERS[kind];
  if (!dossier) return;
  setText(els.titleModalKicker, dossier.kicker);
  setText(els.titleModalHead, dossier.head);
  els.titleModalBody.innerHTML = typeof dossier.html === 'function' ? dossier.html() : dossier.html;
  els.titleModal.hidden = false;
  els.titleModal.addEventListener('click', onTitleModalClick);
  window.addEventListener('keydown', onTitleModalKeydown);
  els.titleModalBody.scrollTop = 0;
}

function closeTitleModal() {
  stopAudioTest(false);
  stopCollapseThemeTest(false);
  if (!els.titleModal) return;
  els.titleModal.hidden = true;
  els.titleModal.removeEventListener('click', onTitleModalClick);
  window.removeEventListener('keydown', onTitleModalKeydown);
}

function readSavedOp() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    const s = data && data.state;
    if (!s || s.started !== true || s.ended) return null;
    if (s.role !== 'pathogen' && s.role !== 'c2') return null;
    if (!Array.isArray(s.cities) || s.cities.length !== 83) return null;
    if (!Array.isArray(s.collapsedCountries) || !s.upgrades || !s.stats || !s.air) return null;
    return data;
  } catch (err) {
    return null;
  }
}

function writeSavedOp() {
  const S = Game.state;
  if (!S || !S.started || S.ended || !MapView.ready) return;
  try {
    const snap = {
      ...S,
      selectedCity: null,
      collapsedCountries: [...S.collapsedCountries],
      byId: undefined,
      effects: [],
      floats: [],
      vectors: [],
      shake: null
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, savedAt: Date.now(), state: snap }));
  } catch (err) { /* storage blocked or full: autosave is optional */ }
}

// Debounced autosave for major player actions (HQ programs, policies, deployments).
function queueSave() {
  clearTimeout(ui.saveTimer);
  // IRONMAN: single slot, written at once on every major action (no debounce window to roll back through).
  const S = Game.state;
  if (S && S.started && !S.ended && Nation.difficultyOf(S).ironman) {
    ui.saveTimer = null;
    writeSavedOp();
    return;
  }
  ui.saveTimer = setTimeout(() => { ui.saveTimer = null; writeSavedOp(); }, 450);
}

function clearSavedOp() {
  try { localStorage.removeItem(SAVE_KEY); } catch (err) { /* ignore */ }
  ui.saveTag = null;
  ui.saveInfo = null;
  syncTitleSaveTag();
}

function hydrateSavedOp(data) {
  const s = data.state;
  const st = {
    ...s,
    selectedCity: null,
    byId: new Map(s.cities.map(c => [c.id, c])),
    collapsedCountries: new Set(Array.isArray(s.collapsedCountries) ? s.collapsedCountries : []),
    effects: Array.isArray(s.effects) ? s.effects : [],
    floats: [],
    vectors: Array.isArray(s.vectors) ? s.vectors : [],
    shake: null
  };
  // Backfill fields added by the C2 overhaul so older saves resume cleanly.
  Game.normalizeLoadedState(st);
  // Admin overrides never travel inside a save file.
  Game.adminR0 = null;
  return st;
}

// Save status for the menu is read from localStorage ONCE on mount (or when the player
// returns to the menu), then cached in ui.saveTag. It is never read in draw ticks.
function syncTitleSaveTag(refresh = false) {
  const btn = els.btnResumeOp;
  if (!btn) return;
  if (refresh || ui.saveTag === undefined) {
    const saved = readSavedOp();
    if (!saved) {
      ui.saveTag = null;
      ui.saveInfo = null;
    } else {
      const s = saved.state;
      const roleTxt = s.role === 'pathogen' ? 'PATHOGEN' : 'C2';
      const tag = Nation.difficultyOf(s).tag;
      ui.saveInfo = { day: s.day, roleTxt, tag };
      ui.saveTag = `DAY ${pad2(s.day)} // ${roleTxt} // ${tag}`;
    }
  }
  btn.hidden = !ui.saveTag;
  if (ui.saveTag) setText(els.resumeMeta, ui.saveTag);
}

// Swap-state UI reset shared by New Match and Resume Op.
function resetUiForStateSwap() {
  Admin.resetSession();
  StatsView.reset();
  HqView.reset();
  stopAudioTest(false);
  hideBroadcastUI(true);
  closeNationSelect(true);
  ui.broadcastPrevSpeed = 0;
  ui.lastBroadcastId = 0;
  ui.lastBannerSig = '';
  ui.pendingNationRole = null;
  els.tabSheet.classList.remove('sheet--deck', 'sheet--ops');
  ui.activeTab = 'map';
  ui.unreadLogs = 0;
  ui.commsDirty = true;
  ui.agentsDirty = true;
  ui.lastAgentsHtml = '';
  ui.lastCommsHtml = '';
  ui.lastLogRenderedSeq = 0;
  ui.actionSig = '';
  ui.statusChipsHtml = '';
  ui.lastLabFootHtml = '';
  ui.lastAlertsHtml = '';
  ui.lastAlertH = 0;
  ui.lastStatsHtml = '';
  ui.lastMutSig = '';
  ui.lastTechSig = '';
  ui.lastTickerSig = '';
  ui.lastTickerSeq = 0;
  ui.lastJcaSig = '';
  ui.lastSavedDay = -1;
  ui.airMode = null;
  ui.hqMoveMode = false;
  ui.inspTab = 'feed';
  ui.inspSideSig = '';
  ui.lastCctvText = 0;
  ui.lastInspSide = 0;
  Cctv.detach();
  MilView.reset();
  setLegendOpen(false);
  if (els.tickerTrack) els.tickerTrack.innerHTML = '';
  if (els.newsTicker) { els.newsTicker.hidden = true; els.newsTicker.classList.remove('has-prompt'); delete els.newsTicker.dataset.tier; }
  if (els.alertStack) els.alertStack.innerHTML = '';
  els.mapHud.classList.remove('has-alert');
  els.mapHud.style.setProperty('--alert-h', '0px');
  closeTabSheet();
  els.inspector.classList.remove('is-open');
  els.inspector.setAttribute('aria-hidden', 'true');
}

function resumeSavedOp() {
  stopRenderLoops();
  stateSwapping = true;
  Game.audio.stopTitleMusic(1.0);
  try { Game.audio.stopMenuNews(0.8); } catch (err) { /* ignore */ }
  resetCollapseTheme();
  const saved = readSavedOp();
  if (!saved) { stateSwapping = false; ui.saveTag = null; ui.saveInfo = null; syncTitleSaveTag(); return; }
  const old = Game.state;
  const soundOn = old ? old.soundOn !== false : true;
  Game.audio.stopAmbient();
  hideTransition();
  MenuStage.stop();
  closeTitleModal();
  ui.seenAlerts.clear();
  resetFactionSelect();
  els.endOverlay.hidden = true;
  els.endPanel.innerHTML = '';
  resetUiForStateSwap();
  stopRenderLoops();
  if (old) old.selectedCity = null;

  const S = hydrateSavedOp(saved);
  // Rewind / load: clear the one-shot latch so a saved operation re-arms cleanly.
  S.hasTriggeredCollapseTheme = false;
  if (!S.settings) S.settings = { broadcast: 'full' };
  S.settings.broadcast = readBroadcastPref();
  S.settings.bulletinAudio = bulletinPrefOn();
  S.soundOn = soundOn;
  Game.state = S;
  Game.routes = buildNetwork(S.cities);
  try { News.onResume(Game); } catch (err) { /* ignore */ }
  for (const a of S.alerts || []) ui.seenAlerts.add(a.id);
  MapView.assignPositions();
  MapView.resetCamera(false);
  MapView.updateCountryHeat();
  Game.audio.setEnabled(soundOn);
  Game.audio.start();
  Game.audio.startAmbient();
  setSceneView(false, { quiet: true });
  els.briefingOverlay.hidden = true;
  hideToast();
  MilView.reset();
  MilView.sync();
  syncRoleUI();
  syncSoundUI();
  syncDock();
  syncUnreadBadge();
  syncSpeedUI();
  syncTopbar();
  syncAlerts(true);
  syncFieldPrompt();
  ui.lastSaveAt = performance.now();
  const roleTxt = S.role === 'pathogen' ? 'PATHOGEN STRAIN' : 'C2 DIRECTOR';
  const dayTxt = String(S.day).padStart(2, '0');
  const dtag = Nation.difficultyOf(S).tag;
  showTransition(`OPERATION RESTORED // DAY ${dayTxt} // ${dtag} // ${roleTxt}`, {
    duration: 1200,
    onDone: () => {
      const cur = Game.state;
      if (cur === S && cur.started && !cur.ended) {
        showToast(`OP RESUMED // DAY ${String(cur.day).padStart(2, '0')} // ${dtag} // ${cur.speed === 0 ? 'HOLD' : cur.speed + 'X'}`, cur.role === 'pathogen' ? 'p' : 'c');
      }
    }
  });
  stateSwapping = false;
  syncRenderLoops();
}

/* ── NATION SELECT (NEW MATCH FLOW) ──────────────────────────────── */

function nationRowHTML(c) {
  const money = v => v >= 1000 ? '$' + (v / 1000).toFixed(2) + 'B' : '$' + Math.round(v) + 'M';
  const stat = (l, v, tone = '') => `<span class="nation-stat"${tone ? ` data-tone="${tone}"` : ''}><i>${l}</i><b class="num">${v}</b></span>`;
  const gridTone = c.capMW < c.demandMW ? 'bad' : c.capMW < c.demandMW * 1.1 ? 'warn' : 'ok';
  const waterTone = c.capML < c.demandML ? 'bad' : c.capML < c.demandML * 1.08 ? 'warn' : 'ok';
  return `<button class="nation-row" type="button" role="listitem" data-nation="${esc(c.key)}">
    <span class="nation-row-head">
      <span class="nation-short">${esc(c.short)}</span>
      <span class="nation-id"><b>${esc(c.key.toUpperCase())}</b><i>${esc(c.region)} // CAPITAL ${esc(c.capital)} // ${c.cities} CITIES // POP ${c.pop.toFixed(1)}M</i></span>
      <span class="nation-go">DEPLOY</span>
    </span>
    <span class="nation-blurb">${esc(c.blurb)}</span>
    <span class="nation-stats">
      ${stat('TREASURY', money(c.treasury))}
      ${stat('GDP', money(c.gdp) + '/D')}
      ${stat('POWER MW', `${c.capMW}/${c.demandMW}`, gridTone)}
      ${stat('WATER ML/D', `${c.capML}/${c.demandML}`, waterTone)}
      ${stat('INDUSTRY', c.industry)}
      ${stat('HEALTHCARE', c.health)}
      ${stat('CORRUPTION', c.corruption + '%', c.corruption > 40 ? 'bad' : c.corruption > 25 ? 'warn' : 'ok')}
      ${stat('PUBLIC TRUST', c.trust, c.trust < 45 ? 'bad' : '')}
      ${stat('CLOUT', c.clout)}
    </span>
    <span class="nation-foot num">TAX ${c.tax}% // BASE RATE ${c.rate.toFixed(1)}% // GROWTH TREND +${c.baseGrowth.toFixed(1)}%</span>
  </button>`;
}

/* ── DIFFICULTY SELECTOR (5 STAMPED THREAT-LEVEL PLATES) ─────────── */

function diffPlateHTML(c, activeKey) {
  const on = c.key === activeKey;
  const mult = (lbl, v) => `<span class="diff-mult"><i>${lbl}</i><b class="num">${v.toFixed(2)}×</b></span>`;
  const title = c.key === 'nohope' ? '[CLEARANCE: TERMINATION] // NO HOPE' : `TIER ${pad2(c.tier)} // ${c.name}`;
  return `<button class="diff-plate" type="button" role="radio" aria-checked="${on}" data-diff="${c.key}" data-tone="${c.key}" title="${esc(c.name)} // ${esc(c.sub)}">
    <span class="diff-rivet diff-rivet-a" aria-hidden="true"></span><span class="diff-rivet diff-rivet-b" aria-hidden="true"></span>
    <span class="diff-plate-top"><span class="diff-plate-code num">T${c.tier}</span><span class="diff-plate-name">${esc(title)}</span></span>
    <span class="diff-plate-sub">${esc(c.sub)}${on ? ' // ARMED' : ''}</span>
    <span class="diff-mults">${mult('R0', c.r0)}${mult('GDP', c.gdp)}${mult('GRIDS', c.gridDemand)}${mult('UNREST', c.unrest)}${mult('UPKEEP', c.upkeep)}</span>
  </button>`;
}

function renderNationList() {
  if (!els.nationList) return;
  const cat = Nation.nationCatalog(ui.diffDraft || readDiffPref());
  els.nationList.innerHTML = cat.map(nationRowHTML).join('');
}

function renderDiffUI() {
  const key = Nation.normalizeDifficulty(ui.diffDraft || readDiffPref());
  ui.diffDraft = key;
  const cfg = Nation.difficultyOf(key);
  if (els.diffStrip) {
    els.diffStrip.innerHTML = Nation.DIFFICULTY_ORDER.map(k => diffPlateHTML(Nation.DIFFICULTY_CONFIG[k], key)).join('');
  }
  if (els.diffSummary) {
    els.diffSummary.dataset.tone = cfg.key;
    els.diffSummary.innerHTML = `<b class="num">${esc(cfg.tag)}</b><span>${esc(cfg.blurb)}</span>`;
  }
  renderNationList();
}

function openNationSelect(role) {
  if (!els.nationSelect) { startGame(role, null); return; }
  ui.pendingNationRole = role;
  const isC2 = role === 'c2';
  setText(els.nationKicker, isC2 ? 'C2 DIRECTOR // SELECT HOME SEAT' : 'PATHOGEN STRAIN // SELECT ORIGIN NATION');
  setText(els.nationSub, isC2
    ? 'You lead the government of your chosen nation and command only that country. Foreign cities stay locked for executive orders until relations reach the consent threshold or they join your coalition. Every state starts from different ground: treasury, grid reserve, industry, hospitals and diplomatic clout. If the capital falls to anarchy or full infection, you lose unless the government relocates to a fortified bunker or the command ark.'
    : 'The outbreak begins in your chosen nation. Its government becomes your first opponent, with its own treasury, grid, industry and diplomatic weight. Weak states crack first; strong states mount a hard containment war.');
  ui.diffDraft = readDiffPref();
  renderDiffUI();
  if (els.nationCount) els.nationCount.textContent = `${Nation.NATION_ORDER.length} PLAYABLE GOVERNMENTS // RANDOM SELECT AVAILABLE`;
  els.nationSelect.hidden = false;
  stopRenderLoops();
  els.nationList.scrollTop = 0;
  if (els.diffStrip) els.diffStrip.scrollLeft = 0;
  if (els.titleHint) { els.titleHint.textContent = 'SELECT YOUR HOME SEAT'; els.titleHint.classList.remove('is-ready'); }
  Game.audio.select();
}

function closeNationSelect(quiet = false) {
  if (!ui.pendingNationRole) return;
  if (els.nationSelect) els.nationSelect.hidden = true;
  const role = ui.pendingNationRole;
  ui.pendingNationRole = null;
  if (!quiet && els.titleHint) {
    els.titleHint.textContent = role === 'pathogen' ? 'PATHOGEN STRAIN ARMED // INITIATE TO RELEASE' : 'C2 DIRECTOR ARMED // INITIATE TO DEPLOY';
    els.titleHint.classList.add('is-ready');
  }
  syncRenderLoops();
}

/* ── DAILY EMERGENCY BROADCAST (FULL CRT FEED + COMPACT BANNER) ──── */

const THREAT_LEVEL = { 'ADVISORY': 0, 'ELEVATED': 1, 'SEVERE': 2, 'BIO-CRITICAL': 3, 'EXTINCTION EVENT': 4 };

function broadcastTierOf(b) {
  if (b && b.tier != null) return clamp(Math.round(b.tier), 0, 3);
  return clamp(Math.round(b && b.threatLvl != null ? b.threatLvl : 0), 0, 3);
}

/* ── LIVE TV NEWS DESK // studio anchor, 3-phase B-roll, lower thirds ── */

const BC_PHASE_BY_TIER = [1, 2, 2, 3];
const BC_PHASE = {
  1: { eyebrow: 'STORY OF THE DAY', kicker: 'NEWS', badge: "TODAY'S NEWS", cut: 3400, feed: 'FEED 01 // STUDIO' },
  2: { eyebrow: 'DEVELOPING STORY', kicker: 'WATCH', badge: "TODAY'S NEWS", cut: 2300, feed: 'FEED 02 // FIELD' },
  3: { eyebrow: 'SPECIAL REPORT // EMERGENCY', kicker: 'BREAKING NEWS // EMERGENCY BROADCAST', badge: 'BREAKING', cut: 1500, feed: 'FEED 03 // EMERGENCY' }
};
const bcast = { timer: null, phase: 1, n: 0, i: 0, shot: '', dark: [], token: 0 };

// Female anchor voiceovers: one clip per possible lead headline, plus a generic fallback.
const BC_ANCHOR_VOICE = {
  'GRID CREWS ON SCHEDULE // NO ALERTS': 'anchor_t0_grid',
  'CONTAINMENT LINES HOLDING': 'anchor_t0_contain',
  'ROUTINE WATCH // NO ALERT': 'anchor_t0_routine',
  'CITY DESKS TRACK A STEADY WEEK': 'anchor_t0_city',
  'PORTS ON TIME // GRID STABLE': 'anchor_t0_ports',
  'UNVERIFIED CLUSTERS UNDER SAMPLING': 'anchor_t1_unverified',
  'PROTESTS GROW OVER EMERGENCY BUDGET': 'anchor_t1_protests',
  'HOSPITAL ADMISSIONS UPTICK UNDER REVIEW': 'anchor_t1_hospital',
  'SUPPLY DELAYS STRAIN THE CITY GRID': 'anchor_t1_supply',
  'RIOT POLICE DISPATCHED // CURFEW ENFORCED': 'anchor_t2_riot',
  'QUARANTINE ZONES WIDEN AS CASES RISE': 'anchor_t2_quarantine',
  'DEVELOPING STORY // OFFICIALS BRIEF NATION': 'anchor_t2_developing',
  'MILITARY DEPLOYED AS CITIES BURN': 'anchor_t3_military',
  'GRID FAILS AS EVACUATION CONTINUES': 'anchor_t3_grid',
  'CIVIL BREAKDOWN // EVAC CORRIDORS OPEN': 'anchor_t3_breakdown'
};
const bcastAnim = { raf: 0, mouth: 0, tier: 0, lastDraw: 0, lastBroll: 0, idle: true };

function anchorVoiceKeyFor(b) {
  const lead = String((b && b.lead) || '').replace(/\s+/g, ' ').trim().toUpperCase();
  return BC_ANCHOR_VOICE[lead] || 'anchor_fallback';
}

function stopAnchorLoop() {
  if (bcastAnim.raf) { cancelAnimationFrame(bcastAnim.raf); bcastAnim.raf = 0; }
  bcastAnim.mouth = 0; bcastAnim.lastDraw = 0; bcastAnim.lastBroll = 0; bcastAnim.idle = true;
}

// Lip-sync loop while the full broadcast is open: reads the anchor voice envelope (~33 fps),
// smooths fast attack / slower release into 0..1, and redraws only the cached studio + mouth.
function startAnchorLoop(tier) {
  stopAnchorLoop();
  bcastAnim.tier = tier;
  bcastAnim.idle = false;
  const tick = (now) => {
    if (!ui.broadcastOpen) { bcastAnim.raf = 0; return; }
    bcastAnim.raf = requestAnimationFrame(tick);
    // B-roll monitor: AI stills get a slow handheld drift and repaint as soon as the still arrives (~9 fps).
    if (els.bcBroll && bcast.shot && now - (bcastAnim.lastBroll || 0) >= 110) {
      bcastAnim.lastBroll = now;
      Bcast.drawBroll(els.bcBroll, bcast.shot, now);
    }
    if (bcastAnim.lastDraw && now - bcastAnim.lastDraw < 28) return;
    bcastAnim.lastDraw = now;
    const audio = Game.audio;
    const playing = !!(audio && typeof audio.anchorVoiceActive === 'function' && audio.anchorVoiceActive());
    const lvl = playing && typeof audio.anchorVoiceLevel === 'function' ? audio.anchorVoiceLevel() : 0;
    const target = lvl < 0.055 ? 0 : Math.min(1, Math.pow(lvl, 0.8) * 1.15);
    const prev = bcastAnim.mouth;
    const next = prev + (target - prev) * (target > prev ? 0.62 : 0.28);
    bcastAnim.mouth = next < 0.025 && target === 0 ? 0 : next;
    if (!playing && bcastAnim.mouth === 0) {
      if (bcastAnim.idle) return;
      bcastAnim.idle = true;
    } else {
      bcastAnim.idle = false;
      if (Math.abs(bcastAnim.mouth - prev) < 0.002 && prev !== 0) return;
    }
    if (els.bcAnchor) Bcast.drawStudio(els.bcAnchor, bcastAnim.tier, { mouth: bcastAnim.mouth, time: now });
  };
  bcastAnim.raf = requestAnimationFrame(tick);
}

function bcastPhaseForTier(tier) { return BC_PHASE_BY_TIER[clamp(Math.round(tier || 0), 0, 3)]; }

// Sectors at 90%+ infection with comms down (the same BLACKOUT rule as CCTV): carrier lost.
function bcastLostSectors() {
  const S = Game.state;
  const out = [];
  if (!S) return out;
  const comms = S.comms || {};
  const cities = Array.isArray(S.cities) ? S.cities : [];
  for (const key of Object.keys(comms)) {
    const rec = comms[key];
    if (!(rec && rec.state === 'BLACKOUT' && !(rec.reconUntilH > (S.simHours || 0)))) continue;
    const city = cities.find(c => c && c.country === key);
    out.push(city ? String(city.name).toUpperCase() : String(key).replace(/_/g, ' ').toUpperCase());
  }
  if (!out.length) {
    const seen = new Set();
    for (const c of cities) {
      if (c && c.country && !seen.has(c.country) && c.pop > 0 && (c.infected || 0) / c.pop >= 0.9) { seen.add(c.country); out.push(String(c.name || c.country).toUpperCase()); }
    }
  }
  return out.slice(0, 4);
}

function stopBroll() {
  bcast.token++;
  if (bcast.timer) { clearTimeout(bcast.timer); bcast.timer = null; }
}

function stepBroll(tok) {
  if (tok !== bcast.token || !ui.broadcastOpen) return;
  const phase = bcast.phase;
  const list = Bcast.BROLL_PHASES[phase] || Bcast.BROLL_PHASES[1];
  const shot = phase === 3 && bcast.dark.length && bcast.n % 3 === 2 ? 'carrier_lost' : list[bcast.i++ % list.length];
  bcast.n++;
  bcast.shot = shot;
  if (els.bcBroll) Bcast.drawBroll(els.bcBroll, shot);
  const lost = shot === 'carrier_lost';
  if (els.bcMonitor) { els.bcMonitor.classList.toggle('is-lost', lost); els.bcMonitor.dataset.shot = shot; }
  if (els.bcCarrierLost) els.bcCarrierLost.hidden = !lost;
  if (lost) {
    const sec = bcast.dark[(bcast.n >> 1) % bcast.dark.length] || 'SECTOR';
    if (els.bcCarrierSub) setText(els.bcCarrierSub, `${sec} // SECTOR DARK // 90% INFECTED`);
    if (els.bcFeedLabel) setText(els.bcFeedLabel, 'CARRIER LOST');
    if (els.bcFeedTag) setText(els.bcFeedTag, 'SIGNAL LOST');
    if (els.bcFeedCode) setText(els.bcFeedCode, 'NO CARRIER');
  } else {
    if (els.bcFeedLabel) setText(els.bcFeedLabel, Bcast.BROLL_META[shot] || '');
    if (els.bcFeedTag) setText(els.bcFeedTag, BC_PHASE[phase].feed);
    if (els.bcFeedCode) setText(els.bcFeedCode, `B-ROLL // ${pad2(((bcast.i - 1) % list.length + list.length) % list.length + 1)}`);
  }
  bcast.timer = setTimeout(() => stepBroll(tok), lost ? 700 : BC_PHASE[phase].cut);
}

function startBroll(tier) {
  stopBroll();
  bcast.phase = bcastPhaseForTier(tier);
  bcast.n = 0; bcast.i = 0; bcast.shot = ''; bcast.dark = bcastLostSectors();
  stepBroll(bcast.token);
}

function layoutTicker() {
  const tr = els.bcTickerTrack, a = els.bcTickerA;
  if (!tr || !a || !ui.broadcastOpen) return;
  const w = a.getBoundingClientRect().width || 1;
  const dur = clamp(w / 62, 16, 70);
  tr.style.setProperty('--tv-tick-dur', dur.toFixed(2) + 's');
}

function redrawBroadcastCanvases() {
  if (!ui.broadcastOpen) return;
  const b = Game.state ? Game.state.broadcast : null;
  const tier = b ? broadcastTierOf(b) : 0;
  if (els.bcAnchor) Bcast.drawStudio(els.bcAnchor, tier, { mouth: bcastAnim.mouth });
  if (els.bcBroll && bcast.shot) Bcast.drawBroll(els.bcBroll, bcast.shot);
  layoutTicker();
}

function bcastHeadline(b, fallback) {
  let t = String(b.lead || b.headline || fallback || '').replace(/\s+/g, ' ').trim().toUpperCase();
  if (t.length > 84) t = t.slice(0, 83).trimEnd() + '…';
  return t;
}

function fillBroadcast(b) {
  const S = Game.state;
  if (!b) return;
  const tier = broadcastTierOf(b);
  const info = News.NEWS_TIERS[tier];
  const stage = b.stage === 3 ? 3 : b.stage === 2 ? 2 : 1;
  const station = b.station || info.station;
  const tierCode = b.tierCode || info.code;
  const phase = bcastPhaseForTier(tier);
  const ph = BC_PHASE[phase];
  const ov = els.broadcastOverlay;
  if (ov) { ov.dataset.phase = String(phase); ov.dataset.tier = String(tier); ov.dataset.stage = String(stage); }
  if (els.bcMonitor) els.bcMonitor.dataset.phase = String(phase);
  if (els.bcStationText) setText(els.bcStationText, station);
  setText(els.bcDay, `DAY ${pad2(b.day)} // ${b.time || '06:00 UTC'}`);
  setText(els.bcEyebrow, ph.eyebrow);
  setText(els.bcKicker, ph.kicker);
  setText(els.bcTickerBadge, ph.badge);
  if (els.bcLiveTag) setText(els.bcLiveTag, 'LIVE');
  if (els.bcTierChip) { setText(els.bcTierChip, tierCode); els.bcTierChip.dataset.tier = String(tier); }
  if (els.bcThreatTxt) setText(els.bcThreatTxt, `GLOBAL READINESS // ${b.threat || info.threat}`);
  if (els.bcHeadline) { setText(els.bcHeadline, bcastHeadline(b, info.threat)); els.bcHeadline.title = b.headline || ''; }
  const hot = b.hotspotCityId && S && S.byId ? S.byId.get(b.hotspotCityId) : null;
  if (els.btnBcHotspot) {
    els.btnBcHotspot.dataset.cityId = b.hotspotCityId || '';
    els.btnBcHotspot.textContent = hot ? `[JUMP TO HOTSPOT // ${hot.name.toUpperCase()}]` : '[JUMP TO HOTSPOT]';
  }
  if (els.btnBcSkip) els.btnBcSkip.textContent = '[SKIP]';
  if (els.btnBcAck) els.btnBcAck.textContent = '[ACKNOWLEDGE]';
  // Anchor plate + next-program teaser (GNN-7 network copy).
  if (els.bcAnchorName) setText(els.bcAnchorName, b.anchor || WIRE.ANCHOR_NAME);
  if (els.bcAnchorMeta) setText(els.bcAnchorMeta, `${b.network || WIRE.NETWORK} // ANCHOR // ${String(b.anchorSignOff || WIRE.ANCHOR_SIGN_OFF).toUpperCase()}`);
  if (els.bcNext) setText(els.bcNext, b.nextTeaser || WIRE.nextOnTeaser(b, tier));
  // scrolling ticker: short live lines, two identical halves, translateX(-50%) loop
  const lines = [];
  if (Array.isArray(b.ticker) && b.ticker.length) for (const it of b.ticker) lines.push(typeof it === 'string' ? it : `${it.tag} // ${it.text}`);
  else for (const it of (b.items || [])) lines.push(`${it.tag} // ${it.text}`);
  if (Array.isArray(b.rundown)) for (const it of b.rundown) lines.push(`RUNDOWN // ${it}`);
  if (b.weather && b.weather.brief) lines.push(`WEATHER // ${b.weather.station || ''} ${b.weather.brief}`);
  if (b.sitrep) lines.push(String(b.sitrep));
  if (hot) lines.push(`HOTSPOT // ${String(hot.name).toUpperCase()}`);
  const tick = lines.map(s => String(s).replace(/\s+/g, ' ').trim().toUpperCase()).filter(Boolean).join('  ///  ') + '  ///  ';
  if (els.bcTickerA) els.bcTickerA.textContent = tick;
  if (els.bcTickerB) els.bcTickerB.textContent = tick;
  if (els.bcTickerTrack) { els.bcTickerTrack.style.animation = 'none'; void els.bcTickerTrack.offsetWidth; els.bcTickerTrack.style.animation = ''; }
  if (els.bcAnchor) Bcast.drawStudio(els.bcAnchor, tier, { mouth: bcastAnim.mouth });
  layoutTicker();
}

function showBroadcastFull(b) {
  const S = Game.state;
  if (!S || !S.started || S.ended || !b || !els.broadcastOverlay) return;
  hideBanner();
  ui.broadcastOpen = true;
  ui.lastBroadcastId = b.id;
  ui.broadcastPrevSpeed = S.speed;
  if (S.speed > 0) Game.setSpeed(0);
  stopBroll();
  stopAnchorLoop();
  // unhide first: canvas sizes and ticker width are measured from laid-out elements
  els.broadcastOverlay.hidden = false;
  fillBroadcast(b);
  els.broadcastOverlay.classList.remove('is-in');
  void els.broadcastOverlay.offsetWidth;
  els.broadcastOverlay.classList.add('is-in');
  stopRenderLoops();
  const tier = broadcastTierOf(b);
  startBroll(tier);
  layoutTicker();
  Game.audio.unlock();
  const a = b.audio || {};
  const admin = !!b.adminTest;
  // Tier 2/3 bulletins pass the cooldown + BULLETIN AUDIO gate; the user's voice/cue choice is respected.
  const gate = News.gateBulletinAudio(Game, tier, { admin, ignoreCooldown: !!(a.compactCued || a.admin) });
  const bulletin = gate.ok || admin;
  Game.audio.playNewsTier(tier, { bulletin, bioGate: admin ? true : !!a.bioGate, admin, force: admin });
  Game.audio.playAnchorVoice(anchorVoiceKeyFor(b));
  startAnchorLoop(tier);
  syncSpeedUI(); syncTopbar();
}

function hideBanner() {
  if (els.broadcastBanner && !els.broadcastBanner.hidden) els.broadcastBanner.hidden = true;
  ui.lastBannerSig = '';
  document.body.classList.remove('has-banner');
}

function hideBroadcastUI(silent = false) {
  ui.broadcastOpen = false;
  stopBroll();
  stopAnchorLoop();
  if (els.broadcastOverlay) { els.broadcastOverlay.hidden = true; els.broadcastOverlay.classList.remove('is-in'); }
  if (els.bcMonitor) { els.bcMonitor.classList.remove('is-lost'); delete els.bcMonitor.dataset.shot; }
  if (els.bcCarrierLost) els.bcCarrierLost.hidden = true;
  bcast.shot = '';
  Game.audio.stopBroadcastAudio();
  hideBanner();
  if (!silent) ui.broadcastPrevSpeed = 0;
  syncRenderLoops();
}

function dismissBroadcast(jump = false) {
  const S = Game.state;
  const b = S && S.broadcast;
  const prev = ui.broadcastPrevSpeed || 0;
  const wasOpen = ui.broadcastOpen;
  hideBroadcastUI(true);
  ui.broadcastPrevSpeed = 0;
  if (S) {
    if (S.broadcast) { S.broadcast.pending = false; S.broadcast = null; }
    if (wasOpen && prev > 0 && S.started && !S.ended && S.speed === 0) Game.setSpeed(prev);
  }
  if (jump && b && b.hotspotCityId) {
    const city = S && S.byId ? S.byId.get(b.hotspotCityId) : null;
    if (city) openInspector(city, { focus: true });
    else showToast('NO HOTSPOT TRACKED', 'c');
  }
  syncSpeedUI(); syncTopbar();
  if (S && S.started && !S.ended) queueSave();
}

function ackCompactBroadcast() {
  const S = Game.state;
  if (!S) return;
  if (S.broadcast) { S.broadcast.pending = false; S.broadcast = null; }
  hideBanner();
  if (S.started && !S.ended) queueSave();
}

// Runs from the throttled live UI loop: opens the daily feed in Full or Compact mode.
function checkBroadcast() {
  const S = Game.state;
  if (!S || !S.started || S.ended || ui.transitionActive) { if (els.broadcastBanner && !els.broadcastBanner.hidden) hideBanner(); return; }
  const b = S.broadcast;
  if (ui.broadcastOpen) return;
  if (!b || !b.pending) { if (els.broadcastBanner && !els.broadcastBanner.hidden) hideBanner(); return; }
  if (b.id === ui.lastBroadcastId) return;
  const compact = S.settings && S.settings.broadcast === 'compact';
  if (!compact) { showBroadcastFull(b); return; }
  const tier = broadcastTierOf(b);
  const sig = `${b.id}|${tier}|${b.tierCode || b.threat}`;
  if (sig === ui.lastBannerSig) return;
  ui.lastBannerSig = sig;
  const lvl = b.threatLvl != null ? b.threatLvl : (THREAT_LEVEL[b.threat] ?? tier);
  const stage = b.stage === 3 ? 3 : b.stage === 2 ? 2 : 1;
  const code = b.tierCode || News.NEWS_TIERS[tier].code;
  setText(els.bcBannerThreat, code);
  if (els.bcBannerText) els.bcBannerText.textContent = `${code} // DAY ${pad2(b.day)} // ${b.lead || b.headline || ''}`;
  if (els.broadcastBanner) {
    els.broadcastBanner.hidden = false;
    els.broadcastBanner.dataset.level = String(lvl);
    els.broadcastBanner.dataset.stage = String(stage);
    els.broadcastBanner.dataset.tier = String(tier);
  }
  document.body.classList.add('has-banner');
  Game.audio.unlock();
  const a = b.audio || {};
  const admin = !!b.adminTest;
  const gate = News.gateBulletinAudio(Game, tier, { admin });
  // Compact banner cue: uploaded phase clip unless BULLETIN AUDIO is switched off (then a soft chime).
  const bulletin = admin || News.bulletinAudioOn(S);
  if (tier >= 2 && gate.ok) a.compactCued = true;
  Game.audio.playNewsTier(tier, { compact: true, bulletin, bioGate: admin ? true : !!a.bioGate, admin, force: admin });
}

/* ── [TEST AUDIO] // play all 3 broadcast stages from Settings ───── */

function stopAudioTest(resetBtn = true) {
  if (!ui.audioTestTimer) return;
  clearTimeout(ui.audioTestTimer);
  ui.audioTestTimer = null;
  Game.audio.stopBroadcastAudio();
  if (resetBtn && els.titleModalBody) {
    const b = $('[data-title-action="test-audio"]', els.titleModalBody);
    if (b) b.textContent = '[TEST AUDIO] RUN 4 TIERS';
  }
}

function runAudioTest() {
  if (ui.audioTestTimer) { stopAudioTest(); return; }
  stopCollapseThemeTest(false);
  const S = Game.state;
  if (S && S.soundOn === false) { S.soundOn = true; Game.setSound(true); syncSoundUI(); }
  Game.audio.unlock();
  const seq = [0, 1, 2, 3];
  let i = 0;
  const btn = () => (els.titleModalBody ? $('[data-title-action="test-audio"]', els.titleModalBody) : null);
  const play = () => {
    if (i >= seq.length) {
      ui.audioTestTimer = null;
      Game.audio.stopBroadcastAudio();
      const b = btn();
      if (b) b.textContent = '[TEST AUDIO] RUN 4 TIERS';
      return;
    }
    const tier = seq[i++];
    // Explicit test trigger: bypasses tier gating and arms the uploaded phase clips for tiers 2 and 3.
    Game.audio.playNewsTier(tier, { admin: true, force: true, bulletin: true, bioGate: tier >= 2 });
    const b = btn();
    if (b) b.textContent = `PLAYING T${tier} // ${i}/4 // STOP`;
    ui.audioTestTimer = setTimeout(play, tier >= 2 ? 3200 : 2600);
  };
  play();
}

/* ── ADMIN // OVERRIDE (PIN 070417) ──────────────────────────────── */

function setDevTag(on) {
  if (els.devTag) {
    if (els.devTag.hidden === !!on) els.devTag.hidden = !on;
    els.devTag.setAttribute('aria-hidden', on ? 'false' : 'true');
  }
  document.body.classList.toggle('has-admin-override', !!on);
  syncAdminButton();
}

// In-game ADMIN button: amber while the session is unlocked, opens the PIN pad or the drawer.
function syncAdminButton() {
  const b = els.btnAdmin;
  if (!b) return;
  const unlocked = Admin.isUnlocked();
  const open = Admin.isOpen ? Admin.isOpen() : false;
  b.classList.toggle('is-on', unlocked);
  b.setAttribute('aria-pressed', String(open));
  b.title = unlocked ? 'Admin override // open control drawer' : 'Admin override // enter access PIN';
}

function toggleAdminMenu() {
  Admin.toggle();
  syncAdminButton();
}

// Force-renders a broadcast stage from the admin drawer without touching the escalation clock.
function playAdminStage(n) {
  const S = Game.state;
  if (!S || !S.started || S.ended) { showToast('NO ACTIVE MATCH', 'warn'); return; }
  const b = News.buildAdminBroadcast(Game, n);
  if (!b) { showToast('NO ACTIVE MATCH', 'warn'); return; }
  S.broadcast = b;
  showBroadcastFull(b);
}

const Admin = createAdmin({
  setTag: setDevTag,
  playStage: playAdminStage,
  gorePreview: () => Skin.previewOn(),
  toggleGorePreview: () => {
    const on = Skin.togglePreview();
    Skin.applyForRole(Game.state ? Game.state.role : null);
    return on;
  },
  collapseTest: () => { runCollapseThemeTest(); return ui.collapseTestRunning; },
  saveNow: () => {
    const S = Game.state;
    if (!S || !S.started || S.ended) return false;
    writeSavedOp();
    return !!readSavedOp();
  },
  wipeSave: () => { clearSavedOp(); },
  resetMatch: () => { openNewMatch(); },
  afterMutate: () => {
    // Admin mutations can change telemetry directly: re-evaluate the news tier on the sim clock, then repaint.
    try { News.tick(Game, { force: true }); } catch (err) { /* ignore */ }
    // Admin override: stabilizing/resetting clears the latch; forcing collapse conditions can arm it at once.
    try { evaluateCollapseAudio(true); } catch (err) { /* ignore */ }
    syncTopbar();
    syncSpeedUI();
    MapView.updateCountryHeat();
    syncAlerts(true);
    syncTicker(true);
    MilView.sync();
    ui.agentsDirty = true;
    ui.commsDirty = true;
    const S = Game.state;
    if (S && S.selectedCity && els.inspector.classList.contains('is-open')) syncInspectorValues(true);
    if (S && S.started && !S.ended) queueSave();
  }
});

/* ── PROCEDURAL HARDWARE TEXTURES ────────────────────────────────── */

// Canvas-generated grain + brushed-metal streak data URLs, exposed as CSS vars.
function installTextures() {
  try {
    const grain = document.createElement('canvas');
    grain.width = 128; grain.height = 128;
    const g = grain.getContext('2d');
    const img = g.createImageData(128, 128);
    for (let i = 0; i < 128 * 128; i++) {
      const v = Math.random();
      const o = i * 4;
      if (v > 0.5) {
        img.data[o] = 255; img.data[o + 1] = 244; img.data[o + 2] = 224;
        img.data[o + 3] = Math.round((v - 0.5) * 2 * 34);
      } else {
        img.data[o] = 0; img.data[o + 1] = 0; img.data[o + 2] = 0;
        img.data[o + 3] = Math.round((0.5 - v) * 2 * 66);
      }
    }
    g.putImageData(img, 0, 0);
    for (let i = 0; i < 10; i++) {
      g.strokeStyle = `rgba(255, 238, 210, ${(0.03 + Math.random() * 0.05).toFixed(3)})`;
      g.lineWidth = 1;
      const x = Math.random() * 128, y = Math.random() * 128, a = Math.random() * Math.PI, l = 6 + Math.random() * 26;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      g.stroke();
    }
    document.documentElement.style.setProperty('--tex-grain', `url("${grain.toDataURL('image/png')}")`);

    const metal = document.createElement('canvas');
    metal.width = 256; metal.height = 128;
    const m = metal.getContext('2d');
    for (let i = 0; i < 360; i++) {
      const y = Math.random() * 128, x = Math.random() * 256, len = 20 + Math.random() * 150;
      const bright = Math.random() > 0.5;
      m.strokeStyle = bright
        ? `rgba(255, 242, 220, ${(0.015 + Math.random() * 0.045).toFixed(3)})`
        : `rgba(0, 0, 0, ${(0.03 + Math.random() * 0.08).toFixed(3)})`;
      m.lineWidth = Math.random() < 0.85 ? 1 : 1.8;
      m.beginPath();
      m.moveTo(x, y);
      m.lineTo(x + len, y + (Math.random() - 0.5) * 2);
      m.stroke();
    }
    for (let i = 0; i < 160; i++) {
      m.fillStyle = `rgba(0, 0, 0, ${(0.08 + Math.random() * 0.14).toFixed(3)})`;
      m.fillRect(Math.random() * 256, Math.random() * 128, 1 + Math.random(), 1 + Math.random());
    }
    document.documentElement.style.setProperty('--tex-metal', `url("${metal.toDataURL('image/png')}")`);
  } catch (err) { /* decorative only */ }
}

/* ── END SCREEN ──────────────────────────────────────────────────── */

function showEndScreen(winner) {
  const S = Game.state;
  if (!S) return;
  hideBroadcastUI(true);
  ui.broadcastPrevSpeed = 0;
  clearSavedOp();
  const sc = Game.score(winner);
  const collapsedCities = S.cities.filter(c => c.collapsed).length;
  const peakRate = formatCount(S.peakDailyNew * 1e6);
  const zeroCity = S.firstCity ? (S.byId.get(S.firstCity) ? S.byId.get(S.firstCity).name.toUpperCase() : '--') : '--';
  const isCollapse = winner === 'pathogen' && S.winReason === 'collapse';
  const isHomeland = winner === 'pathogen' && S.winReason === 'homeland';
  const seatName = S.nation ? S.nation.name.toUpperCase() : 'HOME SEAT';
  const title = winner === 'pathogen'
    ? (isHomeland ? 'HOME SEAT LOST' : isCollapse ? 'GOVERNMENTS COLLAPSED' : 'PATHOGEN VICTORY')
    : S.cure >= 100 ? 'CONTAINMENT SUCCESS' : 'OUTBREAK ERADICATED';
  const desc = winner === 'pathogen'
    ? (isHomeland
      ? `${seatName} has fallen to anarchy or full infection. The seat of government is lost.`
      : isCollapse
        ? '60% of national governments have collapsed. C2 containment failed.'
        : '80% of the urban network is infected. C2 containment failed.')
    : S.cure >= 100
      ? 'mRNA cure reached full deployment. Outbreak neutralized.'
      : 'All active transmission chains terminated.';
  const breakdown = `OUTBREAK ${sc.outbreak} + COLLAPSE ${sc.collapse} + CURE ${sc.cure} + TEMPO ${sc.tempo} + ${winner === 'c2' ? `CONTAIN ${sc.containment} + ` : ''}VICTORY ${sc.victory}`;
  const fp = WIRE.frontPageHeadline(S, winner, sc);

  els.endPanel.dataset.winner = winner;
  els.endPanel.innerHTML = `
    <span class="corner tl" aria-hidden="true"></span><span class="corner tr" aria-hidden="true"></span>
    <span class="corner bl" aria-hidden="true"></span><span class="corner br" aria-hidden="true"></span>
    <div class="end-top"><span>AFTER-ACTION REPORT // SIM-AEGIS-01</span><span class="num">FINAL</span></div>
    <div class="end-head">
      <div class="end-kicker">${winner === 'pathogen' ? 'PATHOGEN OPERATIONAL WIN' : 'C2 CONTAINMENT WIN'} // VICTORY +${sc.victory.toLocaleString('en-US')}</div>
      <h2 id="endTitle">${title}</h2>
      <p>${desc}</p>
    </div>
    <div class="end-frontpage">
      <div class="end-fp-kicker">${esc(fp.kicker)}</div>
      <div class="end-fp-head">${esc(fp.headline)}</div>
      <div class="end-fp-sub">${esc(fp.subhead)}</div>
      <div class="end-fp-sign">${esc(WIRE.NETWORK)} // ${esc(String(fp.signOff || WIRE.ANCHOR_SIGN_OFF).toUpperCase())}</div>
    </div>
    <div class="end-score">
      <div>
        <div class="end-score-label">FINAL SCORE // ${winner.toUpperCase()} WIN</div>
        <div class="end-score-val num" title="${esc(breakdown)}">${sc.total.toLocaleString('en-US')}</div>
      </div>
      <span class="end-grade">RATING ${sc.grade}</span>
    </div>
    <div class="end-stats">
      <div class="end-stat"><span>DAYS ELAPSED</span><b class="num">${sc.elapsed.toFixed(1)}</b></div>
      <div class="end-stat"><span>PEAK INFECTION RATE</span><b class="num">${peakRate}<small>/DAY</small></b></div>
      <div class="end-stat"><span>COUNTRIES COLLAPSED</span><b class="num">${sc.collapsed}<small>/ ${S.countryCount}</small></b></div>
      <div class="end-stat"><span>PEAK INFECTED</span><b class="num">${sc.peakPct.toFixed(1)}%</b></div>
      <div class="end-stat"><span>CURE PROGRESS</span><b class="num">${S.cure.toFixed(1)}%</b></div>
      <div class="end-stat"><span>CITIES COLLAPSED</span><b class="num">${collapsedCities}<small>/ ${S.cities.length}</small></b></div>
    </div>
    <div class="end-meta">
      <span>DIFFICULTY // <b>${esc(Nation.difficultyOf(S).tag)}</b></span>
      <span>PATIENT ZERO // <b>${esc(zeroCity)}</b></span>
      <span>UPGRADES // <b class="num">${S.stats.playerUpgrades}</b></span>
      <span>${S.role === 'pathogen' ? 'AI ' : ''}STRIKES // <b class="num">${S.role === 'c2' ? S.stats.strikes : S.stats.aiStrikes}</b></span>
      <span>${S.role === 'pathogen' ? 'AI ' : ''}FOBs // <b class="num">${S.role === 'c2' ? S.stats.fobsBuilt : S.stats.aiFobs}</b></span>
      <span>LOCKDOWNS // <b class="num">${S.stats.lockdowns + (S.role === 'c2' ? S.stats.c2Locks : S.stats.aiLocks)}</b></span>
    </div>
    <div class="end-actions">
      <button id="btnRestart" class="btn btn-primary" type="button">
        <span>NEW MATCH</span>
        <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M14.6 6.2A6 6 0 1 0 15 11M14.6 2.5v3.8h-3.8" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="square"/></svg>
      </button>
    </div>`;

  els.endOverlay.hidden = false;
  stopRenderLoops();
  // Collapse score: pathogen victory keeps the theme into the aftermath; C2 victory fades it out.
  if (winner === 'pathogen') confirmCollapseTheme(S.winReason === 'homeland' ? 'homeland' : S.winReason === 'collapse' ? 'collapse' : 'aftermath');
  else resetCollapseTheme();
  hideToast();
  syncSpeedUI();
  syncTopbar();
  syncUnreadBadge();
}

/* ── START + RESET ───────────────────────────────────────────────── */

function startGame(role, nationKey = null, diffKey = null) {
  const S = Game.state;
  if (!S || S.started) return;
  Game.audio.stopTitleMusic(1.0);
  try { Game.audio.stopMenuNews(0.8); } catch (err) { /* ignore */ }
  resetCollapseTheme();
  const dKey = Nation.normalizeDifficulty(diffKey || ui.diffDraft || readDiffPref());
  if (!Game.start(role, nationKey, dKey)) {
    Game.audio.startTitleMusic({ fade: 1.2 });
    try { Game.audio.startMenuNews({ fade: 1.2 }); } catch (err) { /* ignore */ }
    return;
  }
  writeDiffPref(dKey);
  if (S.settings) { S.settings.broadcast = readBroadcastPref(); S.settings.bulletinAudio = bulletinPrefOn(); }
  closeNationSelect(true);
  hideBroadcastUI(true);
  ui.broadcastPrevSpeed = 0;
  ui.lastBroadcastId = 0;
  setSceneView(false, { quiet: true });
  els.briefingOverlay.hidden = true;
  MenuStage.stop();
  ui.seenAlerts.clear();
  syncRoleUI();
  syncSoundUI();
  syncSpeedUI();
  syncTopbar();
  syncAlerts(true);
  syncFieldPrompt();
  syncTicker(true);
  if (ui.activeTab === 'lab') renderLab();
  MapView.updateCountryHeat();
  MilView.sync();
  clearSavedOp();
  // IRONMAN: the single slot is live at once, so a refresh restores this exact run (no pre-drop reroll window).
  if (Nation.difficultyOf(S).ironman) { ui.lastSavedDay = S.day; writeSavedOp(); }
  const N = S.nation;
  const dcfg = Nation.difficultyOf(S);
  const toast = role === 'pathogen'
    ? `EXERCISE LIVE // ${N ? N.name.toUpperCase() + ' ORIGIN' : 'RELEASE PATIENT ZERO'} // ${dcfg.tag}`
    : `C2 COMMAND LIVE // ${N ? N.short + ' // PHASE I PRE-CRISIS' : 'OUTBREAK UNCONFIRMED'} // ${dcfg.tag}`;
  const afterIntroStart = () => {
    if (Game.state === S && S.started && !S.ended) {
      Game.audio.startAmbient();
      showTransition(START_TIP, {
        duration: 1500,
        onDone: () => {
          if (Game.state === S && S.started && !S.ended) showToast(toast, role === 'pathogen' ? 'p' : 'c');
        }
      });
    }
    syncRenderLoops();
  };
  // COLD OPEN: ALWAYS replays the intro on match start and injects this run's Patient Zero region.
  if (ui.introPref === 'always' && !ui.introActive && Intro.available()) {
    Game.audio.stopAmbient();
    ui.introActive = true;
    const pz = S.patientZero;
    const hq = role === 'pathogen' ? Game.hqCity() : null;
    const context = pz ? { region: pz.region, hub: pz.name, country: pz.country }
      : (hq && S.nation ? { region: AI.regionOfCity(hq.id), hub: hq.name, country: S.nation.name } : null);
    Intro.play({
      variant: role === 'pathogen' ? 'pathogen' : 'steel',
      context,
      onDone: () => { ui.introActive = false; syncCollapseStamp(); markIntroSeen(); ui.introSeen = true; afterIntroStart(); }
    });
  } else {
    afterIntroStart();
  }
  syncRenderLoops();
}

function openNewMatch() {
  stopRenderLoops();
  stateSwapping = true;
  resetCollapseTheme();
  const old = Game.state;
  const soundOn = old ? old.soundOn !== false : true;
  // Abandoning a live operation keeps a resumable snapshot for the RESUME tag.
  if (old && old.started && !old.ended) writeSavedOp();
  Game.audio.stopAmbient();
  hideTransition();
  MenuStage.stop();
  closeTitleModal();
  ui.seenAlerts.clear();
  resetFactionSelect();
  els.endOverlay.hidden = true;
  els.endPanel.innerHTML = '';
  resetUiForStateSwap();
  stopRenderLoops();
  ui.lastBroadcastId = 0;
  // Clear old selection before swapping state.
  if (old) old.selectedCity = null;

  Game.initNewSimulation();
  const S = Game.state;
  S.soundOn = soundOn;
  Game.audio.setEnabled(soundOn);
  MapView.assignPositions();
  MapView.resetCamera(false);
  MapView.updateCountryHeat();
  syncRoleUI();
  syncSoundUI();
  syncDock();
  syncUnreadBadge();
  hideToast();
  syncSpeedUI();
  syncTopbar();
  syncAlerts(true);
  syncFieldPrompt();
  setSceneView(false, { quiet: true });
  els.briefingOverlay.hidden = false;
  syncTitleSaveTag(true);
  syncTitleAudioUI();
  MenuStage.start();
  Game.audio.startTitleMusic({ fade: 1.8 });
  try { Game.audio.startMenuNews({ fade: 1.8 }); } catch (err) { /* ignore */ }
  stateSwapping = false;
  syncRenderLoops();
}

/* ── SCENE VIEW // hide the menu HUD so the rotating art shows clean ─── */
function setSceneView(on, opts) {
  const host = els.briefingOverlay;
  if (!host) return;
  const next = !!on, o = opts || {};
  const changed = host.classList.contains('is-scene-view') !== next;
  host.classList.toggle('is-scene-view', next);
  if (els.btnViewScene) els.btnViewScene.setAttribute('aria-pressed', String(next));
  if (els.btnShowHud) els.btnShowHud.hidden = !next;
  if (!changed) return;
  if (next) {
    if (els.btnShowHud && o.focus !== false) { try { els.btnShowHud.focus({ preventScroll: true }); } catch (err) { /* ignore */ } }
  } else if (!o.quiet) {
    if (!host.hidden) MenuStage.refresh();
    if (els.btnViewScene && o.focus !== false) { try { els.btnViewScene.focus({ preventScroll: true }); } catch (err) { /* ignore */ } }
  }
}

/* ── MENU STAGE // the situation-wall renderer lives in menu.js (MenuStage) ── */

/* ── BOOT + LOOP ─────────────────────────────────────────────────── */

function showLoaderError(err) {
  clearInterval(ui.loaderTimer);
  els.loaderBox.classList.add('is-error');
  els.loaderText.textContent = `GEODATA LINK FAILED // ${err && err.message ? String(err.message).toUpperCase() : 'NETWORK ERROR'}`;
  if (els.loaderProgressLabel) els.loaderProgressLabel.textContent = 'UPLINK FAILED';
  if (els.loaderFoot) els.loaderFoot.classList.add('is-error');
  els.btnRetry.hidden = false;
}

/* ── LOADING SCREEN: rotating gameplay tips + asset progress ──────── */

const LOAD_TIPS = [
  'GOOD RELATIONS WITH A COUNTRY ALLOWS YOU TO FORTIFY THEM WITH AN FOB.',
  'RIOT POLICE CRUSH UNREST WITH LOW MORALE BACKLASH. BEAT POLICE ARE OVERWHELMED BY MAJOR RIOTS.',
  'INTERNATIONAL DEPLOYMENTS NEED A C-130 HEAVY AIRLIFT AT THE BASE THAT STAGES THE TROOPS.',
  'EVERY STATE NEEDS A FACILITY FIRST: PD STATION, GUARD ARMORY OR AIR BASE.',
  'DISPATCHED CONVOYS BURN FUEL AND SEATS. CHECK THE SEAT LOADOUT BEFORE YOU SEND THEM.',
  'A CITY BELOW 25% MORALE WILL REVOLT AND TEAR DOWN ITS FOB.',
  'LOCKDOWN SLOWS INFECTION BUT DRAINS MORALE. WATCH THE UNREST READOUT.',
  'TRAINED SQUADS STAY STAGED AT THEIR BASE UNTIL YOU PAIR THEM WITH VEHICLES AND DISPATCH.',
  'POWER GRID FAILURE BLACKS OUT CITY CAMERAS. HARDEN SUBSTATIONS BEFORE THE GRID DROPS.',
  'NATIONAL GUARD HOLDS HORDES AND GRIDS. TANKS ADD HEAVY FIREPOWER WITH A STABILITY COST.'
];

function pickLoadTip() {
  let n = 0;
  try { n = Number(localStorage.getItem('gc2.load.tip') || 0) || 0; } catch (err) { /* storage blocked */ }
  const i = ((n % LOAD_TIPS.length) + LOAD_TIPS.length) % LOAD_TIPS.length;
  try { localStorage.setItem('gc2.load.tip', String(i + 1)); } catch (err) { /* storage blocked */ }
  return LOAD_TIPS[i];
}

function setLoaderProgress(pct, label) {
  const v = clamp(Math.round(pct), 0, 100);
  ui.loaderPct = v;
  if (els.loaderProgressFill) els.loaderProgressFill.style.width = v + '%';
  if (els.loaderProgressPct) els.loaderProgressPct.textContent = String(v).padStart(2, '0') + '%';
  if (els.loaderProgress) els.loaderProgress.setAttribute('aria-valuenow', String(v));
  if (label && els.loaderProgressLabel) els.loaderProgressLabel.textContent = label;
}

function startLoaderTicker() {
  const marks = [9, 24, 42, 60, 76, 89];
  let i = 0;
  clearInterval(ui.loaderTimer);
  ui.loaderTimer = setInterval(() => {
    if (!els.loaderOverlay || els.loaderOverlay.hidden) { clearInterval(ui.loaderTimer); return; }
    if (i >= marks.length) return;
    setLoaderProgress(marks[i]);
    i++;
  }, 300);
}

function bindEvents() {
  // Any user gesture resumes the shared AudioContext (iPhone Safari requirement; also recovers after backgrounding).
  const unlockAudio = () => {
    try {
      const a = Game.audio;
      if (!a.ctx || a.ctx.state !== 'running' || !a.unlocked) a.unlock();
    } catch (err) { /* ignore */ }
  };
  ['pointerdown', 'touchstart', 'keydown', 'click'].forEach(ev => {
    window.addEventListener(ev, unlockAudio, { capture: true, passive: true });
  });
  // Synthesized UI clicks for every enabled button (capture also unlocks Web Audio).
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button');
    if (!b || b.disabled) return;
    if (Game.state && Game.state.soundOn === false) return;
    Game.audio.click();
  }, true);

  els.btnPlayPathogen.addEventListener('click', () => selectFaction('pathogen'));
  els.btnPlayC2.addEventListener('click', () => selectFaction('c2'));
  if (els.btnInitiate) els.btnInitiate.addEventListener('click', () => {
    if (ui.selectedFaction) openNationSelect(ui.selectedFaction);
  });
  if (els.btnDaySpeed) els.btnDaySpeed.addEventListener('click', () => {
    const S = Game.state;
    if (!S || !S.started || S.ended) return;
    if (S.speed === 0) Game.setSpeed(S.lastSpeed || 1);
    else if (S.speed === 1) Game.setSpeed(2);
    else if (S.speed === 2) Game.setSpeed(3);
    else Game.setSpeed(0);
    syncSpeedUI();
    syncTopbar();
  });
  if (els.btnBioAlert) els.btnBioAlert.addEventListener('click', () => {
    const S = Game.state;
    if (!S || !S.started) return;
    if (ui.activeTab === 'comms') { setTab('map'); return; }
    setTab('comms');
  });

  // Collapsible symbology legend: tiny [?] toggle in the corner, panel opens upward.
  if (els.btnLegendToggle) els.btnLegendToggle.addEventListener('click', e => {
    e.stopPropagation();
    setLegendOpen(els.legendPanel.hidden);
  });
  document.addEventListener('click', e => {
    if (!els.legendPanel || els.legendPanel.hidden) return;
    if (e.target.closest('#mapLegend')) return;
    setLegendOpen(false);
  });

  // World News Ticker: click a headline to focus its city or open the comms log.
  if (els.newsTicker) els.newsTicker.addEventListener('click', e => {
    const S = Game.state;
    if (!S || !S.started || S.ended) return;
    const item = e.target.closest('[data-ticker-city]');
    if (item) {
      const cid = item.dataset.tickerCity;
      const city = cid ? S.byId.get(cid) : null;
      Game.audio.radio();
      if (city) { Game.audio.select(); openInspector(city, { focus: true }); }
      else setTab('comms');
      return;
    }
    if (e.target.closest('#tickerLabel')) setTab('comms');
  });

  // Scene view: hide the HUD to inspect the art; tap anywhere, [SHOW HUD] or Esc brings it back.
  if (els.btnViewScene) els.btnViewScene.addEventListener('click', (e) => { e.stopPropagation(); setSceneView(true); });
  if (els.briefingOverlay) els.briefingOverlay.addEventListener('click', () => { if (els.briefingOverlay.classList.contains('is-scene-view')) setSceneView(false); });
  // Bottom utility rail + dossier modal.
  if (els.btnTitleScenarios) els.btnTitleScenarios.addEventListener('click', () => openTitleModal('scenarios'));
  if (els.btnTitleIntel) els.btnTitleIntel.addEventListener('click', () => openTitleModal('intel'));
  if (els.btnTitleAudio) els.btnTitleAudio.addEventListener('click', toggleSound);
  if (els.btnTitleBrief) els.btnTitleBrief.addEventListener('click', () => openTitleModal('intel'));
  if (els.btnTitleManual) els.btnTitleManual.addEventListener('click', () => openTitleModal('manual'));
  if (els.btnTitleSettings) els.btnTitleSettings.addEventListener('click', () => openTitleModal('settings'));
  if (els.btnTitleSec) Admin.bindTrigger(els.btnTitleSec);
  if (els.devTag) els.devTag.addEventListener('click', () => Admin.openDrawer());
  if (els.btnAdmin) els.btnAdmin.addEventListener('click', toggleAdminMenu);
  if (els.btnResumeOp) els.btnResumeOp.addEventListener('click', resumeSavedOp);
  // Dossier modal listeners are bound only while the modal is open (openTitleModal / closeTitleModal).
  if (els.nationList) els.nationList.addEventListener('click', e => {
    const row = e.target.closest('[data-nation]');
    if (!row || row.disabled) return;
    const role = ui.pendingNationRole;
    if (!role) return;
    startGame(role, row.dataset.nation);
  });
  if (els.diffStrip) els.diffStrip.addEventListener('click', e => {
    const b = e.target.closest('[data-diff]');
    if (!b || b.disabled) return;
    ui.diffDraft = Nation.normalizeDifficulty(b.dataset.diff);
    writeDiffPref(ui.diffDraft);
    renderDiffUI();
    Game.audio.select();
  });
  if (els.btnNationRandom) els.btnNationRandom.addEventListener('click', () => {
    const role = ui.pendingNationRole;
    if (!role) return;
    const cat = Nation.nationCatalog(ui.diffDraft || readDiffPref());
    startGame(role, cat[Math.floor(Math.random() * cat.length)].key);
  });
  if (els.btnNationClose) els.btnNationClose.addEventListener('click', () => closeNationSelect());
  if (els.btnBcAck) els.btnBcAck.addEventListener('click', () => dismissBroadcast(false));
  if (els.btnBcSkip) els.btnBcSkip.addEventListener('click', () => dismissBroadcast(false));
  if (els.btnBcHotspot) els.btnBcHotspot.addEventListener('click', () => dismissBroadcast(true));
  let bcResizeRaf = 0;
  window.addEventListener('resize', () => {
    if (!ui.broadcastOpen || bcResizeRaf) return;
    bcResizeRaf = requestAnimationFrame(() => { bcResizeRaf = 0; redrawBroadcastCanvases(); });
  });
  if (els.btnBannerOpen) els.btnBannerOpen.addEventListener('click', () => {
    const S = Game.state;
    if (S && S.broadcast) showBroadcastFull(S.broadcast);
  });
  if (els.btnBannerAck) els.btnBannerAck.addEventListener('click', () => ackCompactBroadcast());
  els.btnRetry.addEventListener('click', () => location.reload());
  els.btnNewMatch.addEventListener('click', openNewMatch);

  for (const b of els.airBtns) b.addEventListener('click', () => handleAirMode(b.dataset.air));

  els.alertStack.addEventListener('click', e => {
    const rel = e.target.closest('[data-alert-action="relocate-hq"]');
    if (rel) {
      if (rel.disabled) return;
      const res = Game.actionRelocateHq();
      if (res.ok) showToast(res.message, res.kind || 'c');
      else if (res.message) { showToast(res.message, 'warn'); Game.audio.alarm(0.5); }
      const S = Game.state;
      MapView.updateCountryHeat();
      ui.agentsDirty = true;
      ui.commsDirty = true;
      syncTopbar();
      if (S && S.selectedCity) syncInspectorValues();
      syncAlerts(true);
      return;
    }
    const aidBtn = e.target.closest('[data-alert-action="aid-approve"], [data-alert-action="aid-deny"]');
    if (aidBtn) {
      if (aidBtn.disabled) return;
      afterAidAction(Game.actionAidRequest(Number(aidBtn.dataset.aidId), aidBtn.dataset.alertAction === 'aid-approve'));
      return;
    }
    const dis = e.target.closest('[data-alert-dismiss]');
    if (dis) {
      Game.dismissAlert(Number(dis.dataset.alertDismiss));
      syncAlerts(true);
    }
  });

  for (const b of els.speedBtns) {
    b.addEventListener('click', () => {
      const S = Game.state;
      if (!S || !S.started || S.ended) return;
      const v = Number(b.dataset.speed);
      if (v === 0) Game.togglePause();
      else Game.setSpeed(v);
      syncSpeedUI();
      syncTopbar();
    });
  }

  els.btnZoomIn.addEventListener('click', () => MapView.zoomBy(1.4));
  els.btnZoomOut.addEventListener('click', () => MapView.zoomBy(1 / 1.4));
  els.btnRecenter.addEventListener('click', () => MapView.resetCamera(true));
  els.btnSound.addEventListener('click', toggleSound);
  if (els.btnVol) els.btnVol.addEventListener('click', () => { cycleVolume(); });

  for (const b of els.dockTabs) {
    b.addEventListener('click', () => setTab(b.dataset.tab));
  }

  els.inspector.addEventListener('click', e => {
    const tabBtn = e.target.closest('[data-insp-tab]');
    if (tabBtn) { setInspTab(tabBtn.dataset.inspTab); return; }
    const angBtn = e.target.closest('[data-cctv-angle]');
    if (angBtn) {
      ui.cctvAngle = clamp(Number(angBtn.dataset.cctvAngle) || 0, 0, CCT_ANGLES.length - 1);
      for (const b of $$('.cctv-ang', els.inspector)) b.classList.toggle('is-active', Number(b.dataset.cctvAngle) === ui.cctvAngle);
      Cctv.setAngle(ui.cctvAngle);
      return;
    }
    if (e.target.closest('[data-open-mil]')) { MilView.open(); return; }
    const btn = e.target.closest('[data-action]');
    if (!btn || btn.disabled) return;
    const action = btn.dataset.action;
    if (action === 'close') { closeInspector(); return; }
    const S = Game.state;
    if (S && S.selectedCity) doAction(action, S.selectedCity);
  });

  els.tabSheet.addEventListener('click', e => {
    if (HqView.isHqTab(ui.activeTab) && HqView.handleClick(e)) return;
    if (ui.activeTab === 'stats' && StatsView.handleClick(e)) return;
    const aidBtn = e.target.closest('[data-aid-action]');
    if (aidBtn) {
      if (aidBtn.disabled) return;
      afterAidAction(Game.actionAidRequest(Number(aidBtn.dataset.aidId), aidBtn.dataset.aidAction === 'approve'));
      return;
    }
    const sq = e.target.closest('[data-squad-action]');
    if (sq) {
      if (sq.disabled) return;
      handleSquadAction(sq.dataset.squadAction);
      return;
    }
    const arm = e.target.closest('[data-armory]');
    if (arm) {
      if (arm.disabled) return;
      handleArmory(arm.dataset.armory);
      return;
    }
    const bio = e.target.closest('[data-biolab]');
    if (bio) {
      if (bio.disabled) return;
      handleBioLab(bio.dataset.biolab);
      return;
    }
    const up = e.target.closest('[data-upgrade]');
    if (up) {
      if (up.disabled) return;
      handleUpgrade(up.dataset.upgrade);
      return;
    }
    const focus = e.target.closest('[data-focus-city]');
    if (focus && !focus.disabled) {
      const S = Game.state;
      const city = S && S.byId.get(focus.dataset.focusCity);
      if (city) {
        Game.audio.select();
        openInspector(city, { focus: true });
      }
    }
  });

  els.tabSheet.addEventListener('input', e => {
    if (HqView.isHqTab(ui.activeTab)) HqView.handleInput(e);
  });
  els.tabSheet.addEventListener('change', e => {
    if (HqView.isHqTab(ui.activeTab)) HqView.handleChange(e);
  });

  els.endPanel.addEventListener('click', e => {
    if (e.target.closest('#btnRestart')) openNewMatch();
  });

  window.addEventListener('keydown', e => {
    if (Admin.handleKeyDown(e)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const S = Game.state;
    if (!S) return;
    const key = e.key;
    if (e.defaultPrevented) return;
    const kt = e.target;
    const kInCtrl = !!(kt && kt.closest && kt.closest('input, select, textarea, button, [contenteditable="true"]'));
    if (key === 'Escape') {
      if (els.briefingOverlay && els.briefingOverlay.classList.contains('is-scene-view')) { setSceneView(false); return; }
      if (els.titleModal && !els.titleModal.hidden) { closeTitleModal(); return; }
      if (ui.broadcastOpen) { dismissBroadcast(false); return; }
      if (ui.pendingNationRole) { closeNationSelect(); return; }
      if (ui.hqMoveMode) { cancelHqMoveMode(); return; }
      if (ui.airMode) { cancelAirMode(); return; }
      if (els.inspector.classList.contains('is-open')) closeInspector();
      if (els.legendPanel && !els.legendPanel.hidden) setLegendOpen(false);
      return;
    }
    if (!S.started || S.ended) return;
    if (ui.broadcastOpen) return;
    // Do not steal keys (space = pause, digits = speed) while a form control or hold button has focus.
    if (kInCtrl) return;
    if (key === ' ') { e.preventDefault(); Game.togglePause(); syncSpeedUI(); syncTopbar(); }
    else if (key === '1') { Game.setSpeed(1); syncSpeedUI(); syncTopbar(); }
    else if (key === '2') { Game.setSpeed(2); syncSpeedUI(); syncTopbar(); }
    else if (key === '3') { Game.setSpeed(3); syncSpeedUI(); syncTopbar(); }
    else if (key === '+' || key === '=') MapView.zoomBy(1.35);
    else if (key === '-' || key === '_') MapView.zoomBy(1 / 1.35);
    else if (key === 'm' || key === 'M') toggleSound();
    else if (key === 'r' || key === 'R') MapView.resetCamera(true);
    else if (key === 'Escape' && els.legendPanel && !els.legendPanel.hidden) setLegendOpen(false);
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      lastFrame = performance.now();
      try { if (Game.audio.ctx && Game.audio.ctx.state === 'suspended') Game.audio.unlock(); } catch (err) { /* ignore */ }
      syncRenderLoops();
    } else {
      stopRenderLoops();
      if (Game.state && Game.state.started && !Game.state.ended) writeSavedOp();
    }
  });

  let resizeTimer = null;
  const scheduleResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      MapView.handleResize();
      if (Cctv.canvas) { Cctv.resize(true); Cctv.draw(performance.now()); }
    }, 70);
  };
  window.addEventListener('resize', scheduleResize);
  window.addEventListener('orientationchange', () => setTimeout(scheduleResize, 130));
}

let lastFrame = performance.now();

function updateLiveUI(now) {
  const S = Game.state;
  if (!S || !S.started || S.ended) return;

  if (now - ui.lastPromptSync > 170) syncFieldPrompt();
  if (now - ui.lastCoordSync > 160) syncCoordReadout();

  if (S.selectedCity && els.inspector.classList.contains('is-open') && now - ui.lastInspectorSync > 90) {
    syncInspectorValues();
    ui.lastInspectorSync = now;
  }
  if (now - ui.lastMilSync > 320) {
    MilView.sync();
    ui.lastMilSync = now;
  }
  if (ui.activeTab === 'lab' && els.tabSheet.classList.contains('is-open') && now - ui.lastLabSync > 140) {
    syncLabLive();
  }
  if (ui.activeTab === 'agents' && els.tabSheet.classList.contains('is-open') && now - ui.lastAgentsSync > 280) {
    syncAgents();
  }
  if (ui.activeTab === 'stats' && els.tabSheet.classList.contains('is-open') && now - ui.lastStatsSync > 420) {
    syncStats();
  }
  if (ui.activeTab === 'comms' && els.tabSheet.classList.contains('is-open') && ui.commsDirty && now - ui.lastCommsSync > 120) {
    syncComms();
  }
  if (now - ui.lastTickerSync > 420) {
    syncTicker();
    ui.lastTickerSync = now;
  }
  if (now - ui.lastAlertSync > 140) {
    syncAlerts();
    ui.lastAlertSync = now;
  }
  if (now - ui.lastHqSync > 380 && HqView.isHqTab(ui.activeTab) && els.tabSheet.classList.contains('is-open')) {
    HqView.sync();
    ui.lastHqSync = now;
  }
  if (now - ui.lastBroadcastSync > 220) {
    checkBroadcast();
    ui.lastBroadcastSync = now;
  }
}

// Decoupled simulation clock + render loop, both tied to the live tactical map.
// While the Main Menu, loader, nation select, transition, broadcast or end report
// covers the map, BOTH the fixed sim interval and the rAF paint loop are stopped:
// no economy/infection ticks, no camera math, no canvas paint and no HUD DOM churn.
const SIM_STEP_MS = 100;
let lastSimAt = performance.now();
let simAccumMs = 0;
let simTimer = 0;
let frameRaf = 0;
let frameRunning = false;
let stateSwapping = false; // true while openNewMatch/resumeSavedOp swaps state: keeps loops + pref-ON audio from re-arming on the old run

function gameplayViewActive() {
  const S = Game.state;
  if (stateSwapping) return false;
  if (ui.introActive) return false;
  if (!S || !S.started || S.ended) return false;
  if (!els.briefingOverlay || !els.briefingOverlay.hidden) return false;
  if (els.loaderOverlay && !els.loaderOverlay.hidden) return false;
  if (els.endOverlay && !els.endOverlay.hidden) return false;
  if (els.nationSelect && !els.nationSelect.hidden) return false;
  if (ui.transitionActive || ui.broadcastOpen) return false;
  return true;
}

// Reactive zoom foley: computes the single mix from live telemetry on the decoupled sim clock (never rAF).
function evaluateZoomAudio() {
  const S = Game.state;
  if (!S || !S.started || S.ended || !gameplayViewActive()) { Game.audio.applyZoomMix(null); return; }
  const cam = { zoom: MapView.cam.zoom, cx: MapView.cam.cx, cy: MapView.cam.cy, W: MapView.W, H: MapView.H };
  const sel = S.selectedCity && S.selectedCity.country && els.inspector && els.inspector.classList.contains('is-open') ? S.selectedCity.country : null;
  Game.audio.applyZoomMix(evaluateZoomAudioMix(cam, sel));
}

function simTick() {
  const now = performance.now();
  // Runs even while paused so the mix fades out immediately on pause or zoom-out.
  evaluateZoomAudio();
  // CCTV 5-stage classification: pure, throttled to the 100 ms sim clock (never inside rAF).
  Cctv.sampleStages(Game.state);
  let dt = now - lastSimAt;
  lastSimAt = now;
  if (dt < 0) dt = 0;
  if (dt > 600) dt = 600;
  const S = Game.state;
  if (!S || !S.started || S.ended || S.speed <= 0 || ui.transitionActive || ui.broadcastOpen) { simAccumMs = 0; return; }
  simAccumMs += dt;
  let guard = 0;
  while (simAccumMs >= SIM_STEP_MS && guard < 8) {
    simAccumMs -= SIM_STEP_MS;
    guard++;
    Game.simulate((SIM_STEP_MS / 1000) * HOURS_PER_SEC * S.speed);
    if (S.ended) break;
  }
  if (simAccumMs > SIM_STEP_MS * 8) simAccumMs = 0;
  // Post-collapse audio detector: runs on the decoupled sim clock only, never inside rAF.
  if (guard > 0) evaluateCollapseAudio();
}

function frame(now) {
  frameRaf = 0;
  if (!frameRunning) return;
  if (!gameplayViewActive()) { stopRenderLoops(); return; }
  const dtMs = Math.min(60, Math.max(0, now - lastFrame));
  lastFrame = now;
  const S = Game.state;
  if (MapView.ready && S) {
    MapView.updateCamera(dtMs);
    MapView.draw(now);
    if (now - ui.lastHeatSync > 110) {
      MapView.updateCountryHeat();
      ui.lastHeatSync = now;
    }
    if (now - ui.lastTopbarSync > 120) { syncTopbar(); ui.lastTopbarSync = now; }
    updateLiveUI(now);
    // Auto-save once per in-game day (day counter rollover). Action saves are debounced through queueSave().
    if (S.started && !S.ended && !ui.transitionActive && !ui.broadcastOpen && S.day !== ui.lastSavedDay) {
      ui.lastSavedDay = S.day;
      ui.lastSaveAt = now;
      writeSavedOp();
    }
  }
  frameRaf = requestAnimationFrame(frame);
}

function stopRenderLoops() {
  frameRunning = false;
  if (frameRaf) { cancelAnimationFrame(frameRaf); frameRaf = 0; }
  if (simTimer) { clearInterval(simTimer); simTimer = 0; }
  simAccumMs = 0;
  Cctv.stop();
  Game.audio.zoomSilence();
}

function syncRenderLoops() {
  if (document.hidden || !gameplayViewActive()) { stopRenderLoops(); return; }
  if (!frameRunning) {
    frameRunning = true;
    lastFrame = performance.now();
    frameRaf = requestAnimationFrame(frame);
  }
  if (!simTimer) {
    lastSimAt = performance.now();
    simAccumMs = 0;
    simTimer = setInterval(simTick, SIM_STEP_MS);
  }
  // COLLAPSE THEME: ON plays from the first live frame of every run; stamp mirrors the live bus.
  const CS = Game.state;
  if (CS && CS.started && (ui.collapsePref || 'auto') === 'on' && !CS.hasTriggeredCollapseTheme) confirmCollapseTheme('pref-on');
  ensureCollapseThemeAudio();
  syncCollapseStamp();
  // Resume the CCTV feed without resetting its scene if the inspector was showing it.
  if (Cctv.canvas && ui.inspTab === 'feed' && els.inspector && els.inspector.classList.contains('is-open') && Game.state && Game.state.selectedCity) {
    Cctv.start();
  }
}

async function boot() {
  cacheEls();
  installTextures();
  Intro.init();
  try { MenuStage.init(); MenuStage.onScene = onMenuScene; } catch (err) { /* menu stage */ }
  ui.introPref = readIntroPref();
  ui.introSeen = readIntroSeen();
  HqView.configure({
    flash: res => flashResult(res),
    afterAction: () => {
      syncTopbar();
      MapView.updateCountryHeat();
      syncTicker();
      syncAlerts();
      syncDock();
      const S = Game.state;
      if (S && S.selectedCity) syncInspectorValues();
      queueSave();
    },
    onNav: tab => setTab(tab),
    onCity: id => {
      const S = Game.state;
      const city = S && S.byId ? S.byId.get(id) : null;
      if (city) { Game.audio.select(); openInspector(city, { focus: true }); }
    },
    onPolicyCommit: () => { syncTopbar(); queueSave(); },
    onClose: () => closeTabSheet()
  });
  MilView.configure({
    flash: res => flashResult(res),
    afterAction: () => {
      syncTopbar();
      MapView.updateCountryHeat();
      syncTicker();
      syncAlerts();
      syncDock();
      const S = Game.state;
      if (S && S.selectedCity) syncInspectorValues();
      queueSave();
    },
    onCity: id => {
      const S = Game.state;
      const city = S && S.byId ? S.byId.get(id) : null;
      if (city) { Game.audio.select(); openInspector(city, { focus: true }); }
    }
  });
  // Loading screen: rotated gameplay tip + cached practical-FX zombie head painted once.
  if (els.loaderText) els.loaderText.textContent = `“${pickLoadTip()}”`;
  mountZombie(els.loaderHorror, els.transitionHorror);
  setLoaderProgress(4, 'LOADING ASSETS...');
  startLoaderTicker();

  MilView.init();
  MapView.init(els.map);

  // Engine hooks
  Game.hooks.onLog = () => {
    ui.commsDirty = true;
    ui.agentsDirty = true;
    const S = Game.state;
    if (!S || !S.started) return;
    if (ui.activeTab === 'comms' && els.tabSheet.classList.contains('is-open')) {
      ui.unreadLogs = 0;
    } else {
      ui.unreadLogs++;
    }
    syncUnreadBadge();
  };
  Game.hooks.onEnd = () => {
    showEndScreen(Game.state.winner);
  };

  Game.audio.setVolume(readVolumePref());
  ui.collapsePref = readCollapseThemePref();
  Game.audio.onCollapseChange = () => syncCollapseStamp();
  Game.initNewSimulation();
  bindEvents();
  // First gesture anywhere unlocks WebAudio so the lobby track can start (iOS Safari needs a gesture).
  window.addEventListener('pointerdown', () => { try { Game.audio.unlock(); } catch (err) { /* ignore */ } }, { once: true, capture: true, passive: true });
  // Flush a resumable snapshot when the tab is hidden or the page is dismissed.
  window.addEventListener('pagehide', () => writeSavedOp());

  // Initial UI state
  Skin.init();
  syncRoleUI();
  syncSoundUI();
  syncAdminButton();
  syncCollapseStamp();
  syncDock();
  syncSpeedUI();
  syncTopbar();
  syncUnreadBadge();
  syncTicker(true);
  MilView.sync();

  MapView.onCityTap = city => {
    const S = Game.state;
    if (!S || !S.started || S.ended) return;
    if (ui.hqMoveMode) {
      if (city.id === S.hqCityId && !S.hqMove) {
        cancelHqMoveMode();
        return;
      }
      const res = Game.actionMoveHq(city);
      if (res.ok) {
        ui.hqMoveMode = false;
        if (res.message) showToast(res.message, res.kind || 'c');
        MapView.updateCountryHeat();
        ui.agentsDirty = true;
        ui.commsDirty = true;
        syncTopbar();
        if (S.selectedCity) syncInspectorValues(true);
        syncAlerts(true);
        syncFieldPrompt();
        return;
      }
      if (res.message) { showToast(res.message, 'warn'); Game.audio.alarm(0.5); }
      return;
    }
    if (ui.airMode) {
      const mode = ui.airMode;
      const res = Game.actionAir(mode, city);
      if (res.ok) {
        ui.airMode = null;
        if (res.message) showToast(res.message, res.kind || 'c');
      } else if (res.message) {
        showToast(res.message, 'warn');
        Game.audio.alarm(0.5);
      }
      MapView.updateCountryHeat();
      ui.agentsDirty = true;
      ui.commsDirty = true;
      syncTopbar();
      if (S.selectedCity === city) syncInspectorValues();
      syncAlerts();
      syncFieldPrompt();
      return;
    }
    Game.audio.select();
    openInspector(city, { focus: false });
  };
  MapView.onEmptyTap = () => {
    const S = Game.state;
    if (!S || !S.started || S.ended) return;
    if (S.selectedCity) closeInspector();
    else if (ui.activeTab !== 'map') setTab('map');
  };

  try {
    await MapView.loadGeo();
  } catch (err) {
    showLoaderError(err);
    return;
  }

  // Label widths depend on the webfont; invalidate once fonts arrive.
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      const S = Game.state;
      if (S) S.cities.forEach(c => { c._tw = undefined; });
    }).catch(() => {});
  }

  if (window.ResizeObserver) {
    new ResizeObserver(() => {
      if (!MapView.ready) return;
      MapView.handleResize();
    }).observe(els.mapShell);
  }

  MapView.updateCountryHeat();
  MapView.draw(performance.now());
  clearInterval(ui.loaderTimer);
  setLoaderProgress(100, 'ASSETS READY');
  await new Promise(res => setTimeout(res, 260));
  els.loaderOverlay.hidden = true;
  const enterMenu = (keepScore = false) => {
    setSceneView(false, { quiet: true });
    els.briefingOverlay.hidden = false;
    resetFactionSelect();
    startTitleWire();
    syncTitleSaveTag(true);
    syncTitleAudioUI();
    MenuStage.start();
    // A completed cold open leaves the Last Stand score on air in the lobby instead of starting the lobby track.
    if (keepScore) ui.introEncore = true;
    else {
      ui.introEncore = false;
      try { Game.audio.startTitleMusic({ fade: 1.8 }); } catch (err) { /* lobby music is optional */ }
    }
    // Menu news bed: the news report murmurs under the main menu, under either menu score.
    try { Game.audio.startMenuNews({ fade: 2.0 }); } catch (err) { /* menu news is optional */ }
    syncRenderLoops();
  };
  // COLD OPEN: FIRST LAUNCH plays once (seen flag); ALWAYS plays on every load and every match start; OFF never auto-plays.
  const coldOpen = Intro.available() && (ui.introPref === 'always' || (ui.introPref === 'first' && !ui.introSeen));
  if (coldOpen) {
    els.briefingOverlay.hidden = true;
    ui.introActive = true;
    Intro.play({
      variant: 'steel', context: null, holdScore: true,
      onDone: (info) => { ui.introActive = false; markIntroSeen(); ui.introSeen = true; enterMenu(!!(info && info.holdScore)); syncCollapseStamp(); }
    });
  } else {
    enterMenu();
  }
  syncCoordReadout();
  syncAlerts(true);
  syncFieldPrompt();

  // Debug + test hook (no UI impact)
  window.__GC2 = {
    game: Game, map: MapView, ui, menuStage: MenuStage,
    openInspector, closeInspector, setTab, doAction, handleUpgrade, openNewMatch, restartSimulation: openNewMatch, startGame, showEndScreen,
    handleAirMode, cancelAirMode, syncAlerts, syncStats, selectFaction, showTransition,
    openTitleModal, closeTitleModal, resumeSavedOp, writeSavedOp, readSavedOp, clearSavedOp, syncTitleSaveTag,
    syncTicker, afterAidAction, setLegendOpen,
    handleSquadAction, handleArmory, handleBioLab, syncJcaMeter, jcaView, cancelHqMoveMode,
    HqView, Nation, AI, Mil, openNationSelect, closeNationSelect, showBroadcastFull, dismissBroadcast, ackCompactBroadcast,
    checkBroadcast, queueSave, hydrateSavedOp, renderDiffUI, diffPlateHTML, readDiffPref, writeDiffPref,
    runAudioTest, stopAudioTest, cycleVolume, MilView, setInspTab, News,
    evaluateNewsState: () => News.evaluateNewsState(Game),
    evaluateCollapseState: () => evaluateCollapseState(Game), collapseEval: evaluateCollapseState,
    COLLAPSE_THRESHOLDS,
    evaluateCollapseAudio, confirmCollapseTheme, resetCollapseTheme, runCollapseThemeTest, stopCollapseThemeTest,
    cycleCollapseThemePref, syncCollapseStamp, readCollapseThemePref,
    Skin, evaluateZoomAudioMix, zoomBandFor, ZOOM_AUDIO_BANDS, evaluateZoomAudio, Cctv, classifyFeedStage, FEED_STAGES,
    Intro, replayIntro, readIntroPref, writeIntroPref,
    Bcast, bcast, bcastAnim, redrawBroadcastCanvases, startBroll, stopBroll,
    MenuStage, setSceneView
  };

  try { MenuStage.watch(); } catch (err) { /* menu stage */ }
  syncRenderLoops();
}

boot().catch(err => {
  if (els.loaderBox) showLoaderError(err);
  console.error(err);
});
