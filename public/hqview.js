// GLOBAL C2 // HQ console views: FORCES, ECONOMY / AGENCIES, GRIDS, COALITION.
// Nested sticky mini-tabs + Requisition Inspector dock with hold-to-confirm authorization.
// Renders stamped gunmetal panels inside #tabSheet and routes orders to Nation.action() / Mil.*.
// All builds, deliveries and audio cues run on the simulation tick; this module is DOM + input only.

import { Game } from './engine.js?v=bc36';
import * as Nation from './nation.js?v=bc36';
import * as Mil from './military.js?v=bc36';

const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const r0 = v => Math.round(v);
const r1 = v => Math.round(v * 10) / 10;
const r2f = v => Math.round(v * 100) / 100;

const hooks = {
  flash: () => {},
  afterAction: () => {},
  onNav: () => {},
  onCity: () => {},
  onPolicyCommit: () => {},
  onClose: null
};

export function configure(h) {
  Object.assign(hooks, h || {});
}

const audio = () => (Game && Game.audio) || null;
function play(cue) {
  try { const a = audio(); if (a && typeof a[cue] === 'function') a[cue](); } catch (err) { /* audio must never block an order */ }
}

function moneyM(v) {
  const a = Math.abs(v);
  if (a >= 1000) return '$' + (v / 1000).toFixed(2) + 'B';
  return '$' + Math.round(v) + 'M';
}
function meter(pct, tone = 'ok') {
  return `<span class="hq-meter" data-tone="${tone}"><i style="width:${clamp(Math.round(pct), 0, 100)}%"></i></span>`;
}
function pips(level, max) {
  let h = '';
  for (let i = 0; i < max; i++) h += `<i class="${i < level ? 'on' : ''}"></i>`;
  return `<span class="hq-pips" aria-hidden="true">${h}</span>`;
}
function rowKpi(label, value, sub = '', tone = '') {
  return `<div class="hq-kpi"${tone ? ` data-tone="${tone}"` : ''}><span class="k">${label}</span><b class="v num">${value}</b>${sub ? `<span class="s num">${sub}</span>` : ''}</div>`;
}
function secHead(code, title, right = '') {
  return `<div class="hq-sec-head"><span class="hq-sec-code">${code}</span><h4>${title}</h4>${right ? `<span class="hq-sec-right num">${right}</span>` : ''}</div>`;
}
function pctOf(startH, doneH, now) {
  return clamp(((now - startH) / Math.max(0.01, doneH - startH)) * 100, 0, 100);
}

/* ── tab + mini-tab layout ───────────────────────────────────────── */

const TABS = {
  forces: {
    kicker: 'MILITARY LOGISTICS // PROCUREMENT & DEPLOYMENT', title: 'FORCES', def: 'bases',
    subs: [
      { id: 'bases', label: 'BASES & SITES' },
      { id: 'troops', label: 'TROOPS' },
      { id: 'vehicles', label: 'VEHICLES' },
      { id: 'convoys', label: 'CONVOYS' }
    ]
  },
  economy: {
    kicker: 'NATIONAL ECONOMY // AGENCIES & PROCUREMENT', title: 'ECONOMY / AGENCIES', def: 'ledger',
    subs: [
      { id: 'charters', label: 'CHARTERS' },
      { id: 'hardware', label: 'HARDWARE' },
      { id: 'staff', label: 'STAFF' },
      { id: 'ledger', label: 'LEDGER' }
    ]
  },
  grids: {
    kicker: 'LIFELINE INFRASTRUCTURE // POWER & WATER', title: 'GRIDS', def: 'power',
    subs: [
      { id: 'power', label: 'POWER' },
      { id: 'water', label: 'WATER' },
      { id: 'repairs', label: 'REPAIRS' }
    ]
  },
  coalition: {
    kicker: 'DIPLOMACY & GLOBAL AGENCIES', title: 'COALITION', def: 'members',
    subs: [
      { id: 'members', label: 'MEMBERS' },
      { id: 'diplomacy', label: 'DIPLOMACY' }
    ]
  }
};

const mem = {
  sub: {},          // tab -> mini-tab id
  scroll: {},       // "tab:sub" -> scrollTop
  rail: {},         // tab -> mini-tab rail scrollLeft
  sel: { stateId: null, troopFilter: 'ALL', vehFilter: 'ALL' },
  req: null,        // current requisition selection
  receipt: null     // last REQ LOGGED / REJECTED stamp
};

let currentTab = null;
let lastSig = '';
let lastHost = null;
let lastStateRef = null;
let reqSeq = 0;
let receiptTimer = 0;

function scheduleReceiptCleanup(ts) {
  if (receiptTimer) clearTimeout(receiptTimer);
  receiptTimer = setTimeout(() => {
    receiptTimer = 0;
    if (mem.receipt && mem.receipt.ts === ts && performance.now() - ts >= 2800) {
      mem.receipt = null;
      paintDock();
    }
  }, 3100);
}

function checkStateRef() {
  const S = Game.state;
  if (S !== lastStateRef) {
    lastStateRef = S;
    mem.sub = {};
    mem.scroll = {};
    mem.sel = { stateId: null, troopFilter: 'ALL', vehFilter: 'ALL' };
    mem.req = null;
    mem.receipt = null;
  }
}
function curSub(tab) {
  const cfg = TABS[tab];
  if (!cfg) return '';
  const s = mem.sub[tab];
  return cfg.subs.some(x => x.id === s) ? s : cfg.def;
}
function statesOf(S) {
  return S.military && S.military.states ? Object.values(S.military.states) : [];
}
function currentState(S) {
  const list = statesOf(S);
  if (!list.length) return null;
  let st = list.find(x => x.id === mem.sel.stateId);
  if (!st) {
    st = Mil.stateOfCity(S, S.nation.seatCityId) || list[0];
    mem.sel.stateId = st.id;
  }
  return st;
}
function curStateId(S) { const st = currentState(S); return st ? st.id : ''; }

function agencyById(S, id) {
  return Nation.allAgencies(S).find(a => a.id === id) || null;
}
function pendingCount(ag, itemKey) {
  return (ag.deliveries || []).filter(d => d.item === itemKey).length;
}
function aidRequestCount(S) {
  const A = S.aiNations;
  if (!A || !A.countries) return 0;
  let n = 0;
  for (const k of Object.keys(A.countries)) if (A.countries[k] && A.countries[k].aid) n++;
  return n;
}

/* ── requisition rows + queue slots ──────────────────────────────── */

function isSel(key) { return !!(mem.req && mem.req.key === key); }

function reqRow({ key, code, name, meta, chip, tone = 'steel', bar = null, disabled = false }) {
  return `<button type="button" class="pr-row" data-req="${esc(key)}" data-sel="${isSel(key) ? 1 : 0}" data-tone="${tone}" ${disabled ? 'disabled' : ''}>
    <span class="pr-code num">${esc(code)}</span>
    <span class="pr-main"><span class="pr-name">${esc(name)}</span><span class="pr-meta num">${esc(meta)}</span>${bar != null ? `<span class="pr-bar"><i style="width:${clamp(Math.round(bar), 0, 100)}%"></i></span>` : ''}</span>
    <span class="pr-chip num">${esc(chip || 'REQ')}</span>
  </button>`;
}

function infoRow({ code, name, meta, chip, tone = 'steel', bar = null }) {
  return `<div class="pr-row pr-row-static" data-tone="${tone}">
    <span class="pr-code num">${esc(code)}</span>
    <span class="pr-main"><span class="pr-name">${esc(name)}</span><span class="pr-meta num">${esc(meta)}</span>${bar != null ? `<span class="pr-bar"><i style="width:${clamp(Math.round(bar), 0, 100)}%"></i></span>` : ''}</span>
    <span class="pr-chip num">${esc(chip || '')}</span>
  </div>`;
}

function slotRow(name, meta, pct, eta, tone = 'steel') {
  return `<div class="pr-slot" data-tone="${tone}">
    <div class="pr-slot-top"><b class="pr-slot-name">${esc(name)}</b><span class="pr-slot-eta num">${esc(eta)}</span></div>
    <span class="pr-slot-meta num">${esc(meta)}</span>
    <span class="pr-bar"><i style="width:${clamp(Math.round(pct), 0, 100)}%"></i></span>
  </div>`;
}

function grpHtml(title, right = '') {
  return `<div class="pr-grp-h"><span>${title}</span>${right ? `<em class="num">${right}</em>` : ''}</div>`;
}
function noteHtml(text, tone = '') {
  return `<p class="pr-note num"${tone ? ` data-tone="${tone}"` : ''}>${text}</p>`;
}
function filterRowHtml(group, options, value) {
  return `<div class="pr-filters" role="group">${options.map(([v, label]) => `<button type="button" class="pr-chipbtn num" data-hq-filter="${group}" data-value="${esc(v)}" data-on="${v === value ? 1 : 0}" aria-pressed="${v === value}">${esc(label)}</button>`).join('')}</div>`;
}
function stateSelectHtml(S) {
  const list = statesOf(S);
  const cur = currentState(S);
  return `<label class="pr-pickwrap"><span>STATE / PROVINCE</span><select class="hq-select" data-hq-pick="state" aria-label="Select state">${list.map(st => `<option value="${esc(st.id)}"${cur && cur.id === st.id ? ' selected' : ''}>${esc(st.name.toUpperCase())} // ${esc(st.code || '')}</option>`).join('')}</select></label>`;
}
function selHTML(field, label, options, value, cls = '') {
  return `<label class="req-selwrap ${cls}"><span>${esc(label)}</span><select class="hq-select req-sel" data-req-sel="${field}" aria-label="${esc(label)}">${options.map(o => `<option value="${esc(o[0])}"${String(o[0]) === String(value) ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label>`;
}

/* ── queue state / badges / active queue strip ───────────────────── */

function queueState(S) {
  const M = S.military || {};
  const orders = M.orders || [];
  const by = {
    base: orders.filter(o => o.kind === 'facility' || o.kind === 'repair').length,
    troop: orders.filter(o => o.kind === 'troop').length,
    vehicle: orders.filter(o => o.kind === 'vehicle').length
  };
  const convoys = (M.convoys || []).length;
  const diplo = (M.diplo || []).length;
  let deliveries = 0;
  for (const ag of Nation.allAgencies(S)) if (ag.chartered) deliveries += (ag.deliveries || []).length;
  return { by, deliveries, convoys, diplo, totalQ: orders.length + deliveries, totalT: convoys + diplo };
}

function repairTickets(S) {
  const p = S.grids.power, w = S.grids.water, out = [];
  if (p.blackout || p.damage > 0.5 || p.stability < 70) {
    out.push({ key: 'g:repair:power', code: 'PWR', name: p.blackout ? 'BLACKOUT // EMERGENCY POWER REPAIR' : 'POWER GRID DAMAGE // LINE CREW', meta: `STABILITY ${r0(p.stability)}% // DAMAGE ${r0(p.damage)} MW // $${Nation.GRID_REPAIR_COST}M`, chip: 'REPAIR', tone: p.blackout ? 'bad' : 'warn' });
  }
  if (w.crisis || w.damage > 0.5 || w.pressure < 78) {
    out.push({ key: 'g:repair:water', code: 'WTR', name: w.crisis ? 'WATER GRID FAILING // EMERGENCY REPAIR' : 'WATER MAIN DAMAGE // LINE CREW', meta: `PRESSURE ${r0(w.pressure)}% // DAMAGE ${r0(w.damage)} ML/D // $${Nation.GRID_REPAIR_COST}M`, chip: 'REPAIR', tone: w.crisis ? 'bad' : 'warn' });
  }
  if ((w.contamination || 0) > 15) {
    out.push({ key: 'g:chlorinate:water', code: 'CHL', name: 'RESERVOIR CONTAMINATION // CHLORINATION RUN', meta: `CONTAMINATION ${r0(w.contamination)}% // -28% PER RUN // $${Nation.CHLORINATE_COST}M`, chip: 'CHLORINATE', tone: w.contamination > 35 ? 'bad' : 'warn' });
  }
  if ((p.crews || 1) < 3) out.push({ key: 'g:crews:power', code: 'CRW', name: 'POWER REPAIR CREWS BELOW ESTABLISHMENT', meta: `CREWS ${p.crews || 1}/3 // $${Nation.GRID_CREW_COST}M // +35% RESTORATION`, chip: 'HIRE', tone: 'steel' });
  if ((w.crews || 1) < 3) out.push({ key: 'g:crews:water', code: 'CRW', name: 'WATER REPAIR CREWS BELOW ESTABLISHMENT', meta: `CREWS ${w.crews || 1}/3 // $${Nation.GRID_CREW_COST}M // +35% RESTORATION`, chip: 'HIRE', tone: 'steel' });
  if ((p.harden || 0) < 3) out.push({ key: 'g:harden:power', code: 'HRD', name: 'POWER NODE FORTIFICATION INCOMPLETE', meta: `TIER ${p.harden || 0}/3 // NEXT $${Nation.GRID_HARDEN_COST.power[clamp(p.harden || 0, 0, 2)]}M // SABOTAGE RESISTANCE`, chip: 'HARDEN', tone: 'steel' });
  if ((w.harden || 0) < 3) out.push({ key: 'g:harden:water', code: 'HRD', name: 'WATER NODE FORTIFICATION INCOMPLETE', meta: `TIER ${w.harden || 0}/3 // NEXT $${Nation.GRID_HARDEN_COST.water[clamp(w.harden || 0, 0, 2)]}M // SABOTAGE RESISTANCE`, chip: 'HARDEN', tone: 'steel' });
  return out;
}

function badgesOf(S, tab) {
  const qs = queueState(S);
  const b = {};
  if (tab === 'forces') {
    if (qs.by.base) b.bases = `QUEUE ${qs.by.base}`;
    if (qs.by.troop) b.troops = `QUEUE ${qs.by.troop}`;
    if (qs.by.vehicle) b.vehicles = `QUEUE ${qs.by.vehicle}`;
    if (qs.convoys) b.convoys = `TRANSIT ${qs.convoys}`;
  } else if (tab === 'economy') {
    if (qs.deliveries) b.hardware = `QUEUE ${qs.deliveries}`;
  } else if (tab === 'grids') {
    const t = repairTickets(S).length;
    if (t) b.repairs = `TICKETS ${t}`;
  } else if (tab === 'coalition') {
    const n = aidRequestCount(S);
    if (n) b.diplomacy = `AID ${n}`;
  }
  return b;
}

function stripJump(tab, qs) {
  if (tab === 'forces') {
    if (qs.by.troop) return 'troops';
    if (qs.by.vehicle) return 'vehicles';
    if (qs.by.base) return 'bases';
    return qs.convoys ? 'convoys' : '';
  }
  if (tab === 'economy') return qs.deliveries ? 'hardware' : '';
  if (tab === 'grids') return 'repairs';
  if (tab === 'coalition') return 'diplomacy';
  return '';
}

function qstripHTML(S, tab) {
  const qs = queueState(S);
  if (!qs.totalQ && !qs.totalT) return '';
  const M = S.military || {};
  const parts = [];
  if (qs.totalQ) {
    parts.push(`<span class="hq-qstrip-k num">QUEUE [${qs.totalQ}]</span>`);
    let shown = 0;
    for (const o of (M.orders || [])) {
      if (shown >= 3) break;
      parts.push(`<span class="hq-qstrip-i num">${esc(o.name)} ${Math.round(pctOf(o.startH, o.doneH, S.simHours))}%</span>`);
      shown++;
    }
    for (const ag of Nation.allAgencies(S)) {
      if (shown >= 3) break;
      for (const d of (ag.deliveries || [])) {
        if (shown >= 3) break;
        const it = Nation.PROCUREMENT_ITEMS.find(x => x.key === d.item);
        const hrs = it ? it.hours : 8;
        parts.push(`<span class="hq-qstrip-i num">${esc(Nation.agencyShort(ag))} ${esc(it ? it.short : d.item)} ${Math.round(clamp((1 - (d.arriveH - S.simHours) / Math.max(0.01, hrs)) * 100, 0, 100))}%</span>`);
        shown++;
      }
    }
  }
  if (qs.totalT) {
    parts.push(`<span class="hq-qstrip-k num">TRANSIT [${qs.totalT}]</span>`);
    for (const cv of (M.convoys || []).slice(0, 2)) {
      const c = S.byId ? S.byId.get(cv.toCityId) : null;
      parts.push(`<span class="hq-qstrip-i num">${esc(cv.mode)} &gt; ${esc((c ? c.name : cv.toCityId).toUpperCase())} ETA ${esc(Mil.etaText(Math.max(0, cv.arriveH - S.simHours)))}</span>`);
    }
    const dn = (M.diplo || []).length;
    if (dn) parts.push(`<span class="hq-qstrip-i num">${dn} ENVOY${dn === 1 ? '' : 'S'} EN ROUTE</span>`);
  }
  const jump = stripJump(tab, qs);
  return jump
    ? `<button type="button" class="hq-qstrip" data-hq-sub="${esc(jump)}" aria-label="Open active queue">${parts.join('')}</button>`
    : `<div class="hq-qstrip">${parts.join('')}</div>`;
}

function subtabsHTML(S, tab) {
  const cfg = TABS[tab];
  const cur = curSub(tab);
  const badges = badgesOf(S, tab);
  const items = cfg.subs.map(sb => `<button type="button" class="hq-subtab" role="tab" data-hq-sub="${sb.id}" data-on="${sb.id === cur ? 1 : 0}" aria-selected="${sb.id === cur}"><span>${esc(sb.label)}</span>${badges[sb.id] ? `<i class="hq-sub-badge num">${esc(badges[sb.id])}</i>` : ''}</button>`).join('');
  return `<div class="hq-subtabs" role="tablist" aria-label="${esc(cfg.title)} sections">${items}</div>`;
}

function barHTML(tab, S) {
  const cfg = TABS[tab];
  const N = S.nation;
  const p = S.grids.power, w = S.grids.water;
  const right = tab === 'economy' ? `TREASURY ${moneyM(S.funds)} // CLOUT ${r0(S.coalition.clout)}`
    : tab === 'grids' ? `PWR ${p.blackout ? 'BLACKOUT' : r0(p.stability) + '%'} // WTR ${w.crisis ? 'FAILING' : r0(w.pressure) + '%'}`
      : tab === 'coalition' ? `CLOUT ${r0(S.coalition.clout)}/${r0(S.coalition.cloutMax || N.clout)} // ${S.coalition.members.length} MEMBERS`
        : `TREASURY ${moneyM(S.funds)} // ${S.forces.readiness}`;
  return `<div class="hq-bar"><div class="hq-bar-t"><span class="hq-kicker">${cfg.kicker}</span><h3>${esc(cfg.title)} <em>// ${esc(N.name.toUpperCase())}</em></h3></div><span class="hq-bar-meta num">${right}</span><button class="hq-close" type="button" data-hq-close aria-label="Close console" title="Close">✕</button></div>`;
}

/* ── FORCES // mini-tab bodies ───────────────────────────────────── */

function basesHTML(S) {
  const st = currentState(S);
  if (!st) return noteHtml('MILITARY COMMAND OFFLINE');
  const stName = st.name.toUpperCase();
  const cap = Mil.stateCapacity(S, st);
  const orders = S.military.orders || [];
  const stageT = Mil.TROOP_ORDER.reduce((a, k) => a + (st.staged.troops[k] || 0), 0);
  const stageV = Mil.VEHICLE_ORDER.reduce((a, k) => a + (st.staged.vehicles[k] || 0), 0);
  const rows = Mil.FACILITY_ORDER.map(type => {
    const def = Mil.FACILITIES[type];
    const built = st.facilities[type];
    const busy = orders.find(o => o.kind === 'facility' && o.stateId === st.id && o.key === type);
    const repairing = orders.find(o => o.kind === 'repair' && o.stateId === st.id && o.key === type);
    let out = '';
    if (built && built.hp > 0) {
      const tone = built.hp < 50 ? 'bad' : built.hp < 80 ? 'warn' : 'ok';
      out += infoRow({ code: def.code, name: def.name, meta: `INTEGRITY ${r0(built.hp)}% // ${def.troopSlots} TROOP SLOTS · ${def.vehicleBays} BAYS // UPKEEP $${def.upkeep.toFixed(1)}M/D`, chip: built.hp >= 99.5 ? 'ONLINE' : 'DAMAGED', tone, bar: built.hp });
      if (built.hp < 99.5) {
        const q = Mil.repairQuote(built.hp);
        if (repairing) out += slotRow(`REPAIR // ${def.short}`, `${stName} // CREW ON SITE`, pctOf(repairing.startH, repairing.doneH, S.simHours), `ETA ${Mil.etaText(Math.max(0, repairing.doneH - S.simHours))}`, 'warn');
        else out += reqRow({ key: `f:rept:${type}`, code: 'RPR', name: `REPAIR ${def.short}`, meta: `INTEGRITY ${r0(built.hp)}% → 100% // $${q.cost}M // ${q.hours}H`, chip: 'REPAIR', tone: S.funds < q.cost ? 'warn' : 'steel' });
      }
    }
    if (busy) out += slotRow(`CONSTRUCTION // ${def.short}`, `${stName} // -$${def.cost}M COMMITTED`, pctOf(busy.startH, busy.doneH, S.simHours), `ETA ${Mil.etaText(Math.max(0, busy.doneH - S.simHours))}`, 'info');
    else if (!built) out += reqRow({ key: `f:base:${type}`, code: def.code, name: def.name, meta: `$${def.cost}M // ${def.hours}H // +${def.troopSlots} TROOP SLOTS · +${def.vehicleBays} BAYS`, chip: 'BUILD', tone: S.funds < def.cost ? 'warn' : 'steel' });
    return out;
  }).join('');
  return `
  <div class="hq-kpis hq-kpis-4">
    ${rowKpi('TREASURY', moneyM(S.funds), 'REQUISITIONS DRAW FROM HERE', S.funds < 45 ? 'warn' : 'info')}
    ${rowKpi('STATE CAPACITY', `${cap.usedSlots}/${cap.slots}`, `${stName} // BAYS ${cap.usedBays}/${cap.bays}`, cap.usedSlots >= cap.slots ? 'warn' : 'steel')}
    ${rowKpi('STAGED FORCES', `${stageT} SQ`, `${stageV} VEHICLES READY AT BASE`, 'steel')}
    ${rowKpi('FACILITY UPKEEP', `$${r1(Mil.facilityUpkeep(S))}M/D`, `${Mil.summary(S).bases} BASES NATIONWIDE`, 'warn')}
  </div>
  ${stateSelectHtml(S)}
  <section class="hq-sec">
    ${secHead('01', 'BASES &amp; SITES // CONSTRUCTION · INTEGRITY · REPAIR', stName)}
    <div class="pr-list">${rows}</div>
    <p class="pr-note num">TAP A ROW TO LOAD IT INTO THE REQUISITION DOCK // HOLD TO AUTHORIZE. Riots, collapse and heavy infection damage bases by day; calm days restore +3% integrity.</p>
  </section>`;
}

function troopGroupOf(key) {
  const def = Mil.troopDef(key);
  if (!def) return 'AIR';
  if (def.facility === 'police') return key === 'riot' ? 'RIOT' : key === 'swat' ? 'SWAT' : 'PD';
  return def.facility === 'armory' ? 'GUARD' : 'AIR';
}

function troopsHTML(S) {
  const st = currentState(S);
  if (!st) return noteHtml('MILITARY COMMAND OFFLINE');
  const stName = st.name.toUpperCase();
  const orders = S.military.orders || [];
  const filter = mem.sel.troopFilter || 'ALL';
  const filters = [['ALL', 'ALL'], ['PD', 'PD'], ['RIOT', 'RIOT'], ['SWAT', 'SWAT'], ['GUARD', 'GUARD'], ['AIR', 'AIR']];
  const list = Mil.TROOPS.filter(t => filter === 'ALL' || troopGroupOf(t.key) === filter);
  const rows = list.map(def => {
    const built = st.facilities[def.facility];
    const owned = S.forces.units[def.key] || 0;
    const pend = orders.filter(o => o.kind === 'troop' && o.key === def.key).length;
    const staged = st.staged.troops[def.key] || 0;
    const maxed = owned + pend >= def.max;
    const ready = !!(built && built.hp > 0);
    return reqRow({
      key: `f:troop:${def.key}`, code: def.code, name: def.name,
      meta: `${def.men}K MEN // $${def.cost}M // ${def.hours}H // STAGED ${staged} // NAT ${owned}/${def.max}${pend ? ` (+${pend})` : ''}`,
      chip: maxed ? 'MAX' : pend ? 'QUEUE' : ready ? 'TRAIN' : 'NO BASE',
      tone: !ready ? 'warn' : maxed ? 'ok' : 'steel'
    });
  }).join('');
  const qOrders = orders.filter(o => o.kind === 'troop');
  const qRows = qOrders.map(o => {
    const s = Mil.stateOf(S, o.stateId);
    const def = Mil.troopDef(o.key);
    return slotRow(`${def ? def.name : o.name} ×${o.qty || 1}`, `${s ? s.name.toUpperCase() : o.stateId} // TRAINING`, pctOf(o.startH, o.doneH, S.simHours), `ETA ${Mil.etaText(Math.max(0, o.doneH - S.simHours))}`, 'info');
  }).join('');
  const natTotal = Mil.TROOP_ORDER.reduce((a, k) => a + (S.forces.units[k] || 0), 0);
  return `
  <div class="hq-kpis hq-kpis-4">
    ${rowKpi('MANPOWER', r0(S.forces.manpower) + 'K', 'RECRUITS // POOL GROWS WITH POPULATION', S.forces.manpower < 20 ? 'warn' : 'steel')}
    ${rowKpi('FORMATIONS', String(natTotal), `UPKEEP ${moneyM(S.forces.upkeep)}/D`, 'steel')}
    ${rowKpi('TRAINING QUEUE', String(qOrders.length), 'QUEUE [ACTIVE ORDERS]', qOrders.length ? 'info' : 'steel')}
    ${rowKpi('READINESS', S.forces.readiness, S.forces.stalled ? 'FORCES STALLED' : `FUEL ${r0(S.nation.fuelStock)} // EQUIP ${r0(S.nation.equipmentStock)}`, S.forces.stalled ? 'bad' : 'ok')}
  </div>
  ${stateSelectHtml(S)}
  ${filterRowHtml('troop', filters, filter)}
  <section class="hq-sec">
    ${secHead('01', 'BRANCH BARRACKS // TRAIN &amp; STAGE', `${stName} // ${list.length} BRANCHES`)}
    <div class="pr-list">${rows || noteHtml('NO BRANCH IN THIS FILTER')}</div>
    <p class="pr-note num">PD STATION HOLDS BEAT POLICE, RIOT POLICE &amp; SWAT. NG ARMORY HOLDS GUARD, CBRN, MECH INF &amp; ARMOR. AIR BASE HOLDS DRONE, JET &amp; BOMBER WINGS.</p>
  </section>
  <section class="hq-sec">
    ${secHead('02', 'TRAINING QUEUE', qOrders.length ? `QUEUE [${qOrders.length}]` : 'CLEAR')}
    <div class="pr-list">${qRows || noteHtml('NO TRAINING IN PROGRESS // SELECT A BRANCH AND HOLD TO AUTHORIZE')}</div>
  </section>`;
}

const VEH_GROUPS = [
  ['PATROL/RIOT', 'POLICE MOTOR POOL', ['cruiser', 'riot_van', 'bearcat']],
  ['TRUCKS/IFV', 'ARMORY MOTOR POOL', ['truck', 'mrap']],
  ['ARMOR', 'ARMORED SQUADRON', ['mbt']],
  ['AIRLIFT/JETS', 'AIR WING HANGAR', ['helo', 'c130', 'jetv', 'bomberv']]
];

function vehiclesHTML(S) {
  const st = currentState(S);
  if (!st) return noteHtml('MILITARY COMMAND OFFLINE');
  const stName = st.name.toUpperCase();
  const orders = S.military.orders || [];
  const filter = mem.sel.vehFilter || 'ALL';
  const filters = [['ALL', 'ALL'], ...VEH_GROUPS.map(g => [g[0], g[0]])];
  const qOrders = orders.filter(o => o.kind === 'vehicle');
  const groups = VEH_GROUPS.filter(g => filter === 'ALL' || g[0] === filter).map(([gname, sub, keys]) => {
    const rows = keys.map(k => {
      const def = Mil.vehicleDef(k);
      if (!def) return '';
      const built = st.facilities[def.facility];
      const staged = st.staged.vehicles[k] || 0;
      const pend = qOrders.filter(o => o.key === k).length;
      const ready = !!(built && built.hp > 0);
      const extra = def.seats > 0 ? `${def.seats} SEATS` : (k === 'jetv' || k === 'bomberv' ? 'STRIKE SORTIE' : 'AIRFRAME');
      return reqRow({
        key: `f:veh:${k}`, code: def.code, name: def.name,
        meta: `$${def.cost}M // ${def.hours}H // ${extra} // ${def.speedKmH} KM/H // STAGED ${staged}${pend ? ` (+${pend})` : ''}`,
        chip: !ready ? 'NO BASE' : pend ? 'QUEUE' : 'BUILD',
        tone: !ready ? 'warn' : 'steel'
      });
    }).join('');
    return `<section class="hq-sec">${secHead(def_code(gname), esc(sub) + ' // ' + esc(gname), `${stName}`)}<div class="pr-list">${rows}</div></section>`;
  }).join('');
  const qRows = qOrders.map(o => {
    const s = Mil.stateOf(S, o.stateId);
    const def = Mil.vehicleDef(o.key);
    return slotRow(`${def ? def.name : o.name} ×${o.qty || 1}`, `${s ? s.name.toUpperCase() : o.stateId} // MANUFACTURING`, pctOf(o.startH, o.doneH, S.simHours), `ETA ${Mil.etaText(Math.max(0, o.doneH - S.simHours))}`, 'info');
  }).join('');
  const stageV = Mil.VEHICLE_ORDER.reduce((a, k) => a + (st.staged.vehicles[k] || 0), 0);
  return `
  <div class="hq-kpis hq-kpis-4">
    ${rowKpi('TREASURY', moneyM(S.funds), 'MANUFACTURING ORDERS', S.funds < 20 ? 'warn' : 'info')}
    ${rowKpi('MOTOR POOL', `${stageV} VEH`, `${stName} STAGED`, 'steel')}
    ${rowKpi('BUILD QUEUE', String(qOrders.length), 'QUEUE [ACTIVE ORDERS]', qOrders.length ? 'info' : 'steel')}
    ${rowKpi('FUEL STOCK', r0(S.nation.fuelStock), `BURN ${r1(S.forces.fuelUse)}/D`, 'steel')}
  </div>
  ${stateSelectHtml(S)}
  ${filterRowHtml('veh', filters, filter)}
  ${groups}
  <section class="hq-sec">
    ${secHead('MQ', 'MANUFACTURING QUEUE', qOrders.length ? `QUEUE [${qOrders.length}]` : 'CLEAR')}
    <div class="pr-list">${qRows || noteHtml('NO VEHICLE BUILD IN PROGRESS')}</div>
  </section>`;
}
function def_code(name) { return esc(String(name).split('/')[0].slice(0, 3)); }

function convoysHTML(S) {
  const st = currentState(S);
  if (!st) return noteHtml('MILITARY COMMAND OFFLINE');
  const stName = st.name.toUpperCase();
  const convoys = S.military.convoys || [];
  const convoyRows = convoys.map(cv => {
    const rem = Math.max(0, cv.arriveH - S.simHours);
    const pct = pctOf(cv.departH, cv.arriveH, S.simHours);
    const to = S.byId ? S.byId.get(cv.toCityId) : null;
    const vSum = (cv.vehicles || []).reduce((a, v) => a + v.count, 0);
    return reqRow({
      key: `f:abort:${cv.id}`, code: cv.mode === 'AIRLIFT' ? 'AIR' : 'CV', name: cv.label,
      meta: `${Math.round(pct)}% // ETA ${Mil.etaText(rem)} // ${cv.personnel} TROOPS · ${vSum} VEH // FUEL ${cv.fuel} // > ${(to ? to.name : cv.toCityId).toUpperCase()}`,
      chip: 'RECALL', tone: 'info', bar: pct
    });
  }).join('');
  const stagedTroops = Mil.TROOP_ORDER.filter(k => (st.staged.troops[k] || 0) > 0).map(k => `${Mil.troopDef(k).short} ×${st.staged.troops[k]}`).join(' · ');
  const stagedVeh = Mil.VEHICLE_ORDER.filter(k => (st.staged.vehicles[k] || 0) > 0).map(k => `${Mil.vehicleDef(k).short} ×${st.staged.vehicles[k]}`).join(' · ');
  const transitTroops = convoys.reduce((a, c) => a + (c.personnel || 0), 0);
  const planMeta = (stagedTroops || 'NO TROOPS STAGED') + (stagedVeh ? ` // ${stagedVeh}` : '');
  return `
  <div class="hq-kpis hq-kpis-4">
    ${rowKpi('IN TRANSIT', String(convoys.length), `TRANSIT [${convoys.length}]`, convoys.length ? 'info' : 'steel')}
    ${rowKpi('PERSONNEL EN ROUTE', String(transitTroops), 'CONVOYS + AIRLIFTS', 'steel')}
    ${rowKpi('FUEL STOCK', r0(S.nation.fuelStock), `BURN ${r1(S.forces.fuelUse)}/D`, 'steel')}
    ${rowKpi('STAGED AT BASE', `${Mil.TROOP_ORDER.reduce((a, k) => a + (st.staged.troops[k] || 0), 0)} SQ`, stName, 'steel')}
  </div>
  ${stateSelectHtml(S)}
  <section class="hq-sec">
    ${secHead('01', 'ACTIVE TRANSIT ROUTES // TRACK · RECALL', convoys.length ? `TRANSIT [${convoys.length}]` : 'CLEAR')}
    <div class="pr-list">${convoyRows || noteHtml('NO CONVOY OR AIRLIFT IN TRANSIT // PLAN A DISPATCH FROM THIS BASE')}</div>
    <p class="pr-note num">TAP A ROUTE TO LOAD ITS RECALL INTO THE REQUISITION DOCK. STAGED TROOPS AND VEHICLES RETURN TO THE ORIGIN BASE; FUEL IS NOT RECOVERED.</p>
  </section>
  <section class="hq-sec">
    ${secHead('02', 'PLAN DISPATCH // LOAD CAPACITY · ROUTE · FUEL', stName)}
    <div class="pr-list">
      ${reqRow({ key: 'f:convoy', code: 'CV', name: 'PLAN NEW DISPATCH // CONVOY OR AIRLIFT', meta: `STAGED: ${stagedTroops || 'NONE'}${stagedVeh ? ' // ' + stagedVeh : ''}`, chip: 'PLAN', tone: 'steel' })}
    </div>
    <p class="pr-note num">STAGED TROOPS: ${esc(stagedTroops || 'NONE')}<br>STAGED VEHICLES: ${esc(stagedVeh || 'NONE')}</p>
  </section>`;
}

/* ── ECONOMY / AGENCIES // mini-tab bodies ───────────────────────── */

function chartersHTML(S) {
  const C = S.coalition, N = S.nation;
  const clout = r0(C.clout), cloutMax = r0(C.cloutMax || N.clout);
  const cdc = C.agencies.cdc, who = C.agencies.who;
  const all = Nation.allAgencies(S);
  const charteredN = all.filter(a => a.chartered).length;
  const agencyBlock = ag => {
    const snap = Nation.agencySnapshot(S, ag);
    const { m, meta } = snap;
    if (!ag.chartered) {
      const short = S.funds < meta.foundCost || C.clout < meta.foundClout;
      return reqRow({
        key: `e:charter:${ag.id}`, code: ag.id.toUpperCase().slice(0, 3), name: meta.name,
        meta: `$${meta.foundCost}M + ${meta.foundClout} CLT // UPKEEP $${meta.upkeep}M/D // ${meta.desks} DESKS // [UNCHARTERED / OFFLINE]`,
        chip: 'CHARTER', tone: short ? 'warn' : 'steel'
      });
    }
    const bn = m.bottlenecks.length ? m.bottlenecks.join(' · ') : 'ALL CRITICAL SYSTEMS ONLINE';
    return `<div class="pr-card" data-tone="${m.pct >= 80 ? 'ok' : m.pct >= 45 ? 'warn' : 'bad'}">
      <div class="pr-card-top"><b class="pr-card-name">${esc(snap.label)}</b><span class="num pr-card-val">OUTPUT ${m.pct}% // -$${(m.upkeep + m.salaries).toFixed(1)}M/D</span></div>
      <div class="pr-card-row">${meter(m.pct, m.pct >= 80 ? 'ok' : m.pct >= 45 ? 'warn' : 'bad')}<span class="num pr-card-meta">STAFF ${m.staffN}/${m.desks} // FOUNDED D${String(ag.foundedDay || S.day).padStart(2, '0')} // PENDING ${m.pending}</span></div>
      <span class="pr-card-bn num">${esc(bn)}</span>
    </div>`;
  };
  const builtIn = [cdc, who].map(agencyBlock).join('');
  const customs = C.custom.map(agencyBlock).join('');
  const mandateRows = Object.values(Nation.MANDATES).filter(m => !C.custom.some(x => x.mandate === m.key)).map(m => {
    const short = S.funds < Nation.AGENCY_FOUND_COST || C.clout < Nation.AGENCY_FOUND_CLOUT;
    return reqRow({
      key: `e:mandate:${m.key}`, code: 'NEW', name: m.name,
      meta: `$${Nation.AGENCY_FOUND_COST}M + ${Nation.AGENCY_FOUND_CLOUT} CLT // UPKEEP $${Nation.AGENCY_UPKEEP_CUSTOM}M/D // 4 DESKS // PLAYER CHARTER`,
      chip: 'FOUND', tone: short ? 'warn' : 'steel'
    });
  }).join('');
  return `
  <div class="hq-kpis hq-kpis-4">
    ${rowKpi('DIPLOMATIC CLOUT', clout + '/' + cloutMax, 'SPENT ON CHARTERS &amp; INVITES', 'info')}
    ${rowKpi('COALITION MEMBERS', String(C.members.length), `DUES +${moneyM(N.contributions)}/D`, C.members.length ? 'ok' : 'steel')}
    ${rowKpi('AGENCY UPKEEP', moneyM(N.agencySpend) + '/D', 'FACILITIES + STAFF SALARIES', 'steel')}
    ${rowKpi('OPERATIONAL AGENCIES', `${charteredN}/${all.length}`, `CDC ${cdc.chartered ? 'ON' : 'OFF'} // WHO ${who.chartered ? 'ON' : 'OFF'}`, charteredN ? 'ok' : 'warn')}
  </div>
  <section class="hq-sec">
    ${secHead('01', 'CHARTERS // CDC · WHO', 'BUILT-IN AGENCIES')}
    <div class="pr-list">${builtIn}</div>
  </section>
  <section class="hq-sec">
    ${secHead('02', 'CUSTOM MANDATES // PLAYER CHARTERS', `${moneyM(Nation.AGENCY_FOUND_COST)}M + ${Nation.AGENCY_FOUND_CLOUT} CLOUT`)}
    <div class="pr-list">${customs}${mandateRows}</div>
    ${!customs && !mandateRows ? noteHtml('ALL MANDATES CHARTERED') : ''}
    <p class="pr-note num">EVERY AGENCY STARTS [UNCHARTERED / OFFLINE]. CHARTER IT, THEN ORDER HARDWARE IN [HARDWARE] AND HIRE SPECIALISTS IN [STAFF].</p>
  </section>`;
}

const ITEM_CODE = { labs: 'LAB', bsl: 'BSL', triage: 'ICU', coldchain: 'CC', ppe: 'PPE' };
const ITEM_PV = {
  labs: ['CASE REPORTING ACCURACY UP', 'AGENCY OUTPUT +PER UNIT'],
  bsl: ['UNLOCKS CURE / VACCINE RESEARCH', 'CURE SYNTHESIS SPEED UP', 'CRITICAL SYSTEM'],
  triage: ['HOSPITAL SURGE CAPACITY UP', 'ICU / VENTILATOR CAPACITY'],
  coldchain: ['SAMPLE SPOILAGE PREVENTED', 'FIELD PICKUP SPEED UP'],
  ppe: ['PROTECTS FIELD EFFICIENCY', '1 LOT CONSUMED PER OUTBREAK DAY']
};

function hardwareHTML(S) {
  const chartered = Nation.allAgencies(S).filter(a => a.chartered);
  let delivN = 0, installed = 0, ppe = 0;
  for (const ag of chartered) {
    delivN += (ag.deliveries || []).length;
    installed += ['labs', 'bsl', 'triage', 'coldchain'].reduce((a, k) => a + (ag.items[k] || 0), 0);
    ppe += ag.stock.ppe || 0;
  }
  const blocks = chartered.map(ag => {
    const snap = Nation.agencySnapshot(S, ag);
    const { m } = snap;
    const rows = Nation.PROCUREMENT_ITEMS.map(it => {
      const pend = pendingCount(ag, it.key);
      const owned = it.consumable ? (ag.stock.ppe || 0) : (ag.items[it.key] || 0);
      const total = owned + pend;
      const maxed = total >= it.max;
      const ownedTxt = it.consumable ? `STOCK ${r2f(owned)}/${it.max} LOTS` : `INSTALLED ${owned}/${it.max}`;
      return reqRow({
        key: `e:hw:${ag.id}:${it.key}`, code: ITEM_CODE[it.key] || 'HW', name: it.name,
        meta: `${ownedTxt} // $${it.cost}M // ${it.hours}H${pend ? ` // ${pend} IN TRANSIT` : ''}`,
        chip: maxed ? (pend ? 'IN TRANSIT' : 'MAX') : 'ORDER',
        tone: owned <= 0 && it.critical ? 'bad' : maxed && !pend ? 'ok' : 'steel'
      });
    }).join('');
    const slots = (ag.deliveries || []).map(d => {
      const it = Nation.PROCUREMENT_ITEMS.find(x => x.key === d.item);
      const hrs = it ? it.hours : 8;
      const pct = clamp((1 - (d.arriveH - S.simHours) / Math.max(0.01, hrs)) * 100, 0, 100);
      return slotRow(`${Nation.agencyShort(ag)} // ${it ? it.short : d.item}`, `PROCUREMENT DELIVERY // -$${d.cost}M COMMITTED`, pct, `ETA ${Mil.etaText(Math.max(0, d.arriveH - S.simHours))}`, 'info');
    }).join('');
    return `<section class="hq-sec">
      ${secHead(snap.isCustom ? 'AG' : ag.id.toUpperCase(), esc(snap.label) + ' // PROCUREMENT MANIFEST', `OUTPUT ${m.pct}% // ${m.pending} IN TRANSIT`)}
      <div class="pr-list">${rows}</div>
      ${slots ? `<div class="pr-list pr-slots">${slots}</div>` : ''}
    </section>`;
  }).join('');
  return `
  <div class="hq-kpis hq-kpis-4">
    ${rowKpi('DELIVERIES IN TRANSIT', String(delivN), `QUEUE [${delivN}]`, delivN ? 'info' : 'steel')}
    ${rowKpi('HARDWARE INSTALLED', String(installed), 'LABS · BSL · TRIAGE · COLD CHAIN', 'steel')}
    ${rowKpi('PPE / KIT STOCK', r2f(ppe).toFixed(2) + ' LOTS', 'CONSUMABLE // FIELD EFFICIENCY', ppe <= 0.5 ? 'warn' : 'ok')}
    ${rowKpi('TREASURY', moneyM(S.funds), 'ORDERS DRAW FROM HERE', S.funds < 45 ? 'warn' : 'info')}
  </div>
  ${blocks || `<section class="hq-sec">${secHead('HW', 'HARDWARE MANIFEST', 'NO AGENCY')}${noteHtml('NO AGENCY CHARTERED // OPEN [CHARTERS] AND CHARTER CDC OR WHO TO ORDER LABS, BSL SUITES, ICU GEAR, COLD CHAIN AND PPE.')}</section>`}`;
}

function staffHTML(S) {
  const C = S.coalition;
  const chartered = Nation.allAgencies(S).filter(a => a.chartered);
  let desks = 0, filled = 0, payroll = 0;
  for (const ag of chartered) {
    const m = Nation.agencyMetrics(S, ag);
    desks += m.desks; filled += m.staffN; payroll += m.salaries;
  }
  const pool = C.talentPool || [];
  const assignBlocks = chartered.map(ag => {
    const snap = Nation.agencySnapshot(S, ag);
    const rows = (ag.staff || []).map(p => {
      const role = Nation.STAFF_ROLES[p.role];
      const tier = Nation.STAFF_TIERS[p.tier] || Nation.STAFF_TIERS[1];
      return reqRow({
        key: `e:staff:${ag.id}:${p.id}`, code: tier.short || 'ST', name: `${p.name} // ${role ? role.short : p.role}`,
        meta: `SKILL ${p.skill || 1}/3 // $${(p.salary || 0).toFixed(1)}M/D // ${role ? role.tag : ''}${p.poachedFrom ? ' // POACHED' : ''}`,
        chip: 'ORDERS', tone: 'steel'
      });
    }).join('');
    return `<div class="pr-grp-h"><span>${esc(Nation.agencyShort(ag).toUpperCase())} // ${esc(snap.label)}</span><em class="num">${(ag.staff || []).length}/${snap.m.desks} DESKS</em></div>${rows || noteHtml('EMPTY DESKS // NO PERSONNEL ASSIGNED // OUTPUT MINIMAL', 'warn')}`;
  }).join('');
  const poolRows = pool.map(c => {
    const role = Nation.STAFF_ROLES[c.role];
    const tier = Nation.STAFF_TIERS[c.tier] || Nation.STAFF_TIERS[1];
    return reqRow({
      key: `e:hire:${c.id}`, code: tier.short || 'CD', name: `${c.name} // ${role ? role.short : c.role}`,
      meta: `SKILL ${c.skill}/3 // BONUS $${c.bonus}M // SALARY $${(c.salary || 0).toFixed(1)}M/D // ${role ? role.tag : ''}`,
      chip: 'HIRE', tone: c.tier >= 3 ? 'ok' : 'steel'
    });
  }).join('');
  return `
  <div class="hq-kpis hq-kpis-4">
    ${rowKpi('DESKS FILLED', `${filled}/${desks}`, 'CHARTERED AGENCIES', filled < desks ? 'warn' : 'ok')}
    ${rowKpi('PAYROLL', `$${payroll.toFixed(1)}M/D`, 'ADDED TO AGENCY UPKEEP', 'warn')}
    ${rowKpi('TALENT POOL', String(pool.length), 'REFRESHES EVERY OTHER DAY', pool.length ? 'info' : 'steel')}
    ${rowKpi('TREASURY', moneyM(S.funds), `HIRING BUDGET`, S.funds < 20 ? 'warn' : 'info')}
  </div>
  <section class="hq-sec">
    ${secHead('01', 'ACTIVE ASSIGNMENTS // CONTRACTS · SALARIES', `${filled}/${desks} DESKS`)}
    <div class="pr-list">${assignBlocks || noteHtml('NO CHARTERED AGENCY // OPEN [CHARTERS] FIRST')}</div>
    <p class="pr-note num">TAP A SPECIALIST TO LOAD THE DESK ORDER INTO THE DOCK: DISMISS (FREES THE DESK) OR POACH TO ANOTHER AGENCY (FEE + 20% RETENTION RAISE).</p>
  </section>
  <section class="hq-sec">
    ${secHead('02', 'TALENT POOL // HEADHUNT · HIRE', `${cloutStr(S)} // ${pool.length} CANDIDATES`)}
    <div class="pr-list">${poolRows || noteHtml('TALENT POOL EMPTY // REFRESHES EVERY OTHER DAY')}</div>
    <p class="pr-note num">HIRING PAYS A ONE-TIME SIGNING BONUS AND ADDS A DAILY SALARY TO AGENCY UPKEEP. EMPTY DESKS CAP OUTPUT.</p>
  </section>`;
}
function cloutStr(S) { return `${r0(S.coalition.clout)} CLOUT`; }

function ledgerHTML(S) {
  const N = S.nation;
  const fx = N.fx || Nation.computeFx(S);
  const closedPorts = S.supply ? S.supply.closedPorts || 0 : 0;
  const revolts = S.cities.filter(c => c.revolt).length;
  const taxTone = N.taxRate > 40 ? 'bad' : N.taxRate > 28 ? 'warn' : 'ok';
  const stance = N.interestRate > N.inflation + 3 ? 'TIGHT // SLOWS GROWTH' : N.interestRate < N.inflation - 1 ? 'STIMULUS // FUELS INFLATION' : 'NEUTRAL // BALANCED';
  const gdpTxt = N.gdp >= 1000 ? '$' + (N.gdp / 1000).toFixed(2) + 'B' : '$' + r0(N.gdp) + 'M';
  const row = (k, v, cls = '') => `<div class="hq-led-row"><span>${k}</span><b class="num ${cls}">${v}</b></div>`;
  // First day: the budget has not settled yet. Show a projected ledger from current policy.
  const proj = !N.totalIncome && !N.totalExpenses;
  let B = { tax: N.taxRevenue, exp: N.exports, con: N.contributions, mun: N.municipal, sec: N.sectorSpend, ag: N.agencySpend, frc: N.forcesUpkeep, dbt: N.debtInterest, inc: N.totalIncome, out: N.totalExpenses, net: N.net };
  if (proj) {
    const dcfg = Nation.difficultyOf(S);
    const comp = Math.min(1, Math.max(0.42, 1 - N.corruption / 300 - N.blackMarket / 350 - (1 - N.trust / 100) * 0.15));
    const tax = N.gdp * (N.taxRate / 100) * comp * dcfg.gdp;
    const exp = (N.sectors.logistics || 0) * N.gdpBase * 0.014 * dcfg.gdp;
    const sec = Nation.SECTORS.reduce((a, d) => a + (N.sectors[d.key] || 0), 0) * N.gdpBase * 0.008;
    const ag = Nation.agencyUpkeepTotal(S);
    const frc = S.forces.upkeep || 0;
    const ratio = N.debt / Math.max(1, N.gdp * 30);
    const dbt = N.debt > 0 ? N.debt * (0.035 + Math.min(0.22, Math.max(0, ratio) * 0.25)) * dcfg.interest / 365 * 4.2 : 0;
    const inc = tax + exp;
    const out = sec + ag + frc + dbt;
    B = { tax, exp, con: 0, mun: 0, sec, ag, frc, dbt, inc, out, net: inc - out };
  }
  const netSign = B.net >= 0 ? '+' : '-';
  const netTxt = `${netSign}${moneyM(Math.abs(B.net))}/D`;

  const sectors = Nation.SECTORS.map(def => {
    const lvl = N.sectors[def.key] || 0;
    const spend = r1(lvl * N.gdpBase * 0.008);
    const eff = def.key === 'agri' ? `FOOD RESERVE ${r0(N.foodReserve)}%`
      : def.key === 'energy' ? `FUEL +${r1(lvl * 2.2)}/D`
        : def.key === 'mfg' ? `EQUIP +${r1(fx.blackout ? 0 : lvl * 2.0)}/D${fx.blackout ? ' // BLACKOUT' : ''}`
          : def.key === 'logistics' ? `EXPORTS ${moneyM(N.exports)}/D`
            : `CURE VELOCITY +${lvl * 6}%`;
    return `<div class="hq-sector" data-tone="${def.key === 'agri' && N.foodReserve < 32 ? 'bad' : 'steel'}">
      <div class="hq-sector-top">
        <span class="hq-sector-name">${esc(def.name)}</span>
        <span class="hq-sector-spend num">${spend > 0 ? '-' + moneyM(spend) + '/D' : 'UNFUNDED'}</span>
      </div>
      <p class="hq-desc">${esc(def.desc)}</p>
      <div class="hq-stepper">
        <button class="hq-btn hq-btn-sm" type="button" data-hq="sector" data-sector="${def.key}" data-delta="-1" ${lvl <= 0 ? 'disabled' : ''} aria-label="Cut ${esc(def.short)} funding">-</button>
        ${pips(lvl, 5)}
        <span class="hq-lvl num">LV ${lvl}/5</span>
        <button class="hq-btn hq-btn-sm" type="button" data-hq="sector" data-sector="${def.key}" data-delta="1" ${lvl >= 5 ? 'disabled' : ''} aria-label="Raise ${esc(def.short)} funding">+</button>
        <span class="hq-sector-eff num">${eff}</span>
      </div>
    </div>`;
  }).join('');

  return `
  <div class="hq-kpis hq-kpis-4">
    ${rowKpi('GDP', gdpTxt + '/D', `${N.growth >= 0 ? '+' : ''}${r1(N.growth)}%/D`, N.growth < 0 ? 'bad' : 'ok')}
    ${rowKpi('TREASURY', moneyM(S.funds), N.autoBorrow ? 'EMERGENCY CREDIT' : `NET ${netTxt}${proj ? ' PROJ' : ''}`, N.autoBorrow ? 'bad' : B.net >= 0 ? 'ok' : 'warn')}
    ${rowKpi('DEBT', moneyM(N.debt), `RATING ${N.creditRating}`, N.creditRating === 'D' || N.creditRating === 'CCC' ? 'bad' : 'steel')}
    ${rowKpi('INFLATION', r1(N.inflation) + '%', `BASE RATE ${N.interestRate.toFixed(1)}%`, N.inflation > 8 ? 'bad' : N.inflation > 4 ? 'warn' : 'ok')}
    ${rowKpi('UNEMPLOYMENT', r1(N.unemployment) + '%', `${r1(N.growth)}% GDP TREND`, N.unemployment > 12 ? 'bad' : N.unemployment > 7 ? 'warn' : 'ok')}
    ${rowKpi('SUPPLY CHAIN', r0(N.supplyIntegrity) + '%', `${revolts} REVOLTS // ${closedPorts} PORTS SHUT`, N.supplyIntegrity < 55 ? 'bad' : N.supplyIntegrity < 75 ? 'warn' : 'ok')}
    ${rowKpi('BLACK MARKET', r0(N.blackMarket), `FOOD RESERVE ${r0(N.foodReserve)}%`, N.blackMarket > 45 ? 'bad' : N.blackMarket > 25 ? 'warn' : 'ok')}
    ${rowKpi('AGENCY SPEND', moneyM(B.ag) + '/D', `${Nation.allAgencies(S).filter(a => a.chartered).length} AGENCIES CHARTERED`, 'steel')}
  </div>

  <section class="hq-sec">
    ${secHead('01', 'FISCAL &amp; MONETARY CONTROLS', `TREASURY ${moneyM(S.funds)}`)}
    <div class="hq-slider-row">
      <label class="hq-slider-label" for="hqTax"><span>TAX RATE</span><b id="hqTaxVal" class="num">${N.taxRate}%</b></label>
      <input id="hqTax" class="hq-slider" type="range" min="0" max="60" step="1" value="${N.taxRate}" aria-label="Tax rate percent">
      <div class="hq-slider-foot"><span>0%</span><span id="hqTaxNote" class="num" data-tone="${taxTone}">REVENUE ${moneyM(B.tax)}/D // ${N.taxRate > 30 ? 'HURTS GROWTH &amp; MORALE' : 'STABLE'}</span><span>60%</span></div>
    </div>
    <div class="hq-slider-row">
      <label class="hq-slider-label" for="hqRate"><span>INTEREST RATE</span><b id="hqRateVal" class="num">${N.interestRate.toFixed(1)}%</b></label>
      <input id="hqRate" class="hq-slider" type="range" min="0" max="15" step="0.5" value="${N.interestRate}" aria-label="Policy interest rate percent">
      <div class="hq-slider-foot"><span>0%</span><span id="hqRateNote" class="num">${stance}</span><span>15%</span></div>
    </div>
    <div class="hq-actions-row">
      <button class="hq-btn hq-btn-amber" type="button" data-hq="bond">ISSUE BOND // +$250M DEBT</button>
      <span class="hq-note num">DEBT SERVICE ${moneyM(N.debtInterest)}/D // RATING ${N.creditRating}</span>
    </div>
  </section>

  <section class="hq-sec">
    ${secHead('02', proj ? 'PROJECTED DAILY BUDGET LEDGER' : 'DAILY BUDGET LEDGER', `${proj ? 'PROJ ' : ''}NET ${netTxt}`)}
    <div class="hq-ledger">
      <div class="hq-led-col">
        ${row('TAX REVENUE', '+' + moneyM(B.tax), 'ok')}
        ${row('EXPORTS', '+' + moneyM(B.exp), 'ok')}
        ${row('COALITION DUES', '+' + moneyM(B.con), 'ok')}
        ${row('MUNICIPAL GDP', (B.mun >= 0 ? '+' : '-') + moneyM(Math.abs(B.mun)), B.mun >= 0 ? 'ok' : 'warn')}
        ${row('TOTAL INCOME', '+' + moneyM(B.inc), 'ok')}
      </div>
      <div class="hq-led-col">
        ${row('SECTOR PROGRAMS', '-' + moneyM(B.sec), 'warn')}
        ${row('AGENCY BUDGETS', '-' + moneyM(B.ag), 'warn')}
        ${row('FORCES UPKEEP', '-' + moneyM(B.frc), 'warn')}
        ${row('DEBT INTEREST', '-' + moneyM(B.dbt), 'warn')}
        ${row('TOTAL SPEND', '-' + moneyM(B.out), 'warn')}
      </div>
    </div>
    ${proj ? '<p class="hq-note num">PROJECTED FROM CURRENT POLICY // FIRST BUDGET SETTLES AT DAY 02 ROLLOVER</p>' : ''}
    ${N.autoBorrow ? '<p class="hq-warnline">DEFICIT FINANCING ACTIVE // TREASURY EMPTY // DEBT RISING</p>' : ''}
    ${fx.blackout ? '<p class="hq-warnline">ROLLING BLACKOUTS // MANUFACTURING HALTED // CURE VELOCITY -8%</p>' : ''}
    ${fx.waterCrisis ? '<p class="hq-warnline">WATER GRID FAILING // SECONDARY DISEASE // MASS PANIC // CURE VELOCITY -10%</p>' : ''}
  </section>

  <section class="hq-sec">
    ${secHead('03', 'SECTOR ALLOCATION &amp; SUPPLY CHAINS', `${Nation.SECTORS.reduce((a, d) => a + (N.sectors[d.key] || 0), 0)}/25 LEVELS`)}
    <div class="hq-sectors">${sectors}</div>
    <div class="hq-navrow">
      <button class="hq-btn hq-btn-ghost" type="button" data-hq-nav="lab">R&amp;D TECH TREE</button>
      <button class="hq-btn hq-btn-ghost" type="button" data-hq-nav="comms">ECONOMY WIRE LOG</button>
    </div>
  </section>`;
}

/* ── GRIDS // mini-tab bodies ────────────────────────────────────── */

function plantReqRows(S, gridKey) {
  const G2 = S.grids[gridKey];
  const list = gridKey === 'power' ? Nation.POWER_PLANTS : Nation.WATER_PLANTS;
  return list.map(def => {
    const count = G2[def.key] || 0;
    const maxed = count >= def.max;
    const cost = Math.round(def.cost * (1 + 0.22 * count));
    return reqRow({
      key: `g:plant:${gridKey}:${def.key}`, code: gridKey === 'power' ? 'GEN' : 'WTR', name: def.name,
      meta: `+${def.add} ${def.unit} EACH // BUILT ${count}/${def.max} // $${cost}M`,
      chip: maxed ? 'MAXED' : count ? 'BUILD +' : 'BUILD', tone: maxed ? 'ok' : S.funds < cost ? 'warn' : 'steel'
    });
  }).join('');
}

function powerHTML(S) {
  const p = S.grids.power, pd = p.demandMW;
  const pStab = r0(p.stability);
  const pTone = p.blackout ? 'bad' : p.effectiveMW < pd * 1.05 ? 'warn' : 'ok';
  const hLvl = clamp(p.harden || 0, 0, 2);
  const hCost = Nation.GRID_HARDEN_COST.power[hLvl];
  return `
  <section class="hq-sec hq-sec-power" data-state="${p.blackout ? 'bad' : pTone}">
    ${secHead('PWR', 'POWER GRID // MEGAWATTS', p.blackout ? 'ROLLING BLACKOUTS' : `STABLE ${pStab}%`)}
    <div class="hq-kpis hq-kpis-4">
      ${rowKpi('GENERATION', `${r0(p.effectiveMW)} MW`, `CAPACITY ${r0(p.capacityMW)} MW`, 'ok')}
      ${rowKpi('PEAK DEMAND', `${pd} MW`, `RESERVE ${p.reservePct >= 0 ? '+' : ''}${p.reservePct}%`, p.reservePct < 0 ? 'bad' : p.reservePct < 8 ? 'warn' : 'ok')}
      ${rowKpi('GRID STABILITY', pStab + '%', `DAMAGE ${r0(p.damage)} MW`, pStab < 42 ? 'bad' : pStab < 70 ? 'warn' : 'ok')}
      ${rowKpi('HARDENING', `TIER ${p.harden || 0}/3`, `CREWS ${p.crews || 1}/3`, 'steel')}
    </div>
    <div class="hq-barrow"><span>LOAD</span>${meter((pd / Math.max(1, Math.max(p.capacityMW, pd))) * 100, pTone)}<b class="num">${pd} / ${r0(p.capacityMW)} MW</b></div>
    ${p.blackout ? '<p class="hq-warnline">ROLLING BLACKOUTS // HOSPITALS ON BACKUP DIESEL // CCTV &amp; COMMS DARK // RIOTS SPIKING // MANUFACTURING HALTED</p>' : ''}
    <div class="pr-grp-h"><span>SUBSTATIONS &amp; GENERATION // BUILD</span><em class="num">TAP TO LOAD REQUISITION</em></div>
    <div class="pr-list">${plantReqRows(S, 'power')}</div>
    <div class="pr-grp-h"><span>GRID PROTECTION &amp; CREWS</span><em class="num">RATIONING RESUMES WHEN STABILITY RECOVERS</em></div>
    <div class="pr-list">
      ${reqRow({ key: 'g:harden:power', code: 'HRD', name: 'HARDEN POWER NODES', meta: `FORTIFICATION TIER ${p.harden || 0}/3 → ${Math.min(3, (p.harden || 0) + 1)}/3 // $${hCost}M // SABOTAGE RESISTANCE`, chip: (p.harden || 0) >= 3 ? 'MAXED' : 'HARDEN', tone: (p.harden || 0) >= 3 ? 'ok' : 'steel' })}
      ${reqRow({ key: 'g:crews:power', code: 'CRW', name: 'HIRE POWER REPAIR CREW', meta: `CREWS ${p.crews || 1}/3 → ${Math.min(3, (p.crews || 1) + 1)}/3 // $${Nation.GRID_CREW_COST}M // +35% RESTORATION`, chip: (p.crews || 1) >= 3 ? 'MAXED' : 'HIRE', tone: (p.crews || 1) >= 3 ? 'ok' : 'steel' })}
      ${reqRow({ key: 'g:repair:power', code: 'RPR', name: 'EMERGENCY POWER REPAIR', meta: `DAMAGE ${r0(p.damage)} MW // STABILITY +22% // $${Nation.GRID_REPAIR_COST}M`, chip: p.damage > 0.5 || p.blackout ? 'REPAIR' : 'NO DAMAGE', tone: p.blackout ? 'bad' : p.damage > 0.5 ? 'warn' : 'steel' })}
    </div>
  </section>`;
}

function waterHTML(S) {
  const w = S.grids.water, wd = w.demandML;
  const wPress = r0(w.pressure), wCont = r0(w.contamination);
  const wTone = w.crisis ? 'bad' : w.effectiveML < wd * 1.05 || wCont > 35 ? 'warn' : 'ok';
  const hLvl = clamp(w.harden || 0, 0, 2);
  const hCost = Nation.GRID_HARDEN_COST.water[hLvl];
  return `
  <section class="hq-sec hq-sec-water" data-state="${w.crisis ? 'bad' : wTone}">
    ${secHead('WTR', 'WATER GRID // MEGALITERS PER DAY', w.crisis ? 'GRID FAILING' : `PRESSURE ${wPress}%`)}
    <div class="hq-kpis hq-kpis-4">
      ${rowKpi('CLEAN SUPPLY', `${r0(w.effectiveML)} ML/D`, `CAPACITY ${r0(w.capacityML)} ML/D`, 'info')}
      ${rowKpi('PEAK DEMAND', `${wd} ML/D`, `RESERVE ${w.reservePct >= 0 ? '+' : ''}${w.reservePct}%`, w.reservePct < 0 ? 'bad' : w.reservePct < 6 ? 'warn' : 'ok')}
      ${rowKpi('CLEAN WATER PRESSURE', wPress + '%', `DAMAGE ${r0(w.damage)} ML/D`, wPress < 58 ? 'bad' : wPress < 78 ? 'warn' : 'ok')}
      ${rowKpi('CONTAMINATION RISK', wCont + '%', `CHLORINATION +${(w.chlorination || 0) * 4.5}% CLEAN`, wCont > 58 ? 'bad' : wCont > 35 ? 'warn' : 'ok')}
    </div>
    <div class="hq-barrow"><span>PRESSURE</span>${meter(wPress, wTone)}<b class="num">${wPress}% // CONT ${wCont}%</b></div>
    ${w.crisis ? '<p class="hq-warnline">WATER GRID FAILING // SECONDARY DISEASE // MASS PANIC // REFUGEES MOVING TO NEIGHBORING CITIES</p>' : ''}
    <div class="pr-grp-h"><span>WATER TREATMENT &amp; NODES // BUILD</span><em class="num">TAP TO LOAD REQUISITION</em></div>
    <div class="pr-list">${plantReqRows(S, 'water')}</div>
    <div class="pr-grp-h"><span>GRID PROTECTION &amp; CREWS</span><em class="num">RATIONING RESUMES WHEN PRESSURE RECOVERS</em></div>
    <div class="pr-list">
      ${reqRow({ key: 'g:harden:water', code: 'HRD', name: 'HARDEN WATER NODES', meta: `FORTIFICATION TIER ${w.harden || 0}/3 → ${Math.min(3, (w.harden || 0) + 1)}/3 // $${hCost}M // SABOTAGE RESISTANCE`, chip: (w.harden || 0) >= 3 ? 'MAXED' : 'HARDEN', tone: (w.harden || 0) >= 3 ? 'ok' : 'steel' })}
      ${reqRow({ key: 'g:crews:water', code: 'CRW', name: 'HIRE WATER REPAIR CREW', meta: `CREWS ${w.crews || 1}/3 → ${Math.min(3, (w.crews || 1) + 1)}/3 // $${Nation.GRID_CREW_COST}M // +35% RESTORATION`, chip: (w.crews || 1) >= 3 ? 'MAXED' : 'HIRE', tone: (w.crews || 1) >= 3 ? 'ok' : 'steel' })}
      ${reqRow({ key: 'g:repair:water', code: 'RPR', name: 'EMERGENCY WATER REPAIR', meta: `DAMAGE ${r0(w.damage)} ML/D // PRESSURE +20% · CONT -14% // $${Nation.GRID_REPAIR_COST}M`, chip: w.damage > 0.5 || w.crisis ? 'REPAIR' : 'NO DAMAGE', tone: w.crisis ? 'bad' : w.damage > 0.5 ? 'warn' : 'steel' })}
      ${reqRow({ key: 'g:chlorinate:water', code: 'CHL', name: 'EMERGENCY CHLORINATION RUN', meta: `CONTAMINATION ${wCont}% → ${Math.max(0, wCont - 28)}% // $${Nation.CHLORINATE_COST}M`, chip: wCont > 0 ? 'FLUSH' : 'CLEAN', tone: wCont > 35 ? 'bad' : 'steel' })}
    </div>
  </section>`;
}

function repairsHTML(S) {
  const p = S.grids.power, w = S.grids.water;
  const tickets = repairTickets(S);
  const ticketRows = tickets.map(t => reqRow({ key: t.key, code: t.code, name: t.name, meta: t.meta, chip: t.chip + ' ▸', tone: t.tone })).join('');
  return `
  <div class="hq-kpis hq-kpis-4">
    ${rowKpi('POWER GRID', `${r0(p.stability)}%`, `DAMAGE ${r0(p.damage)} MW // ${p.blackout ? 'BLACKOUT' : 'ONLINE'}`, p.blackout ? 'bad' : p.stability < 70 ? 'warn' : 'ok')}
    ${rowKpi('WATER GRID', `${r0(w.pressure)}%`, `DAMAGE ${r0(w.damage)} ML/D // CONT ${r0(w.contamination)}%`, w.crisis ? 'bad' : w.pressure < 78 ? 'warn' : 'ok')}
    ${rowKpi('REPAIR CREWS', `${p.crews || 1}/3 · ${w.crews || 1}/3`, 'POWER // WATER ESTABLISHMENT', (p.crews || 1) < 2 || (w.crews || 1) < 2 ? 'warn' : 'steel')}
    ${rowKpi('OPEN TICKETS', String(tickets.length), tickets.length ? 'OUTAGES &amp; SABOTAGE' : 'ALL GRIDS NOMINAL', tickets.length ? 'warn' : 'ok')}
  </div>
  <section class="hq-sec">
    ${secHead('01', 'OUTAGE &amp; REPAIR TICKETS // PRIORITY BOARD', tickets.length ? `TICKETS [${tickets.length}]` : 'CLEAR')}
    <div class="pr-list">${ticketRows || noteHtml('NO OPEN OUTAGE TICKETS // POWER AND WATER GRIDS WITHIN OPERATING LIMITS')}</div>
    <p class="pr-note num">EMERGENCY REPAIRS TRADE TREASURY FOR IMMEDIATE CAPACITY. CALM DAYS RESTORE +3% BASE INTEGRITY; SABOTAGE AND COLLAPSE DAMAGE GRIDS BY DAY.</p>
  </section>
  <section class="hq-sec">
    ${secHead('02', 'ALL GRID ORDERS // POWER · WATER', 'IMMEDIATE GRID SYNC')}
    <div class="pr-list">
      ${reqRow({ key: 'g:repair:power', code: 'PWR', name: 'EMERGENCY POWER REPAIR', meta: `STABILITY +22% // DAMAGE ×0.25 // $${Nation.GRID_REPAIR_COST}M`, chip: 'REPAIR', tone: 'steel' })}
      ${reqRow({ key: 'g:crews:power', code: 'CRW', name: 'HIRE POWER REPAIR CREW', meta: `CREWS ${p.crews || 1}/3 → ${Math.min(3, (p.crews || 1) + 1)}/3 // $${Nation.GRID_CREW_COST}M`, chip: 'HIRE', tone: 'steel' })}
      ${reqRow({ key: 'g:harden:power', code: 'HRD', name: 'HARDEN POWER NODES', meta: `TIER ${p.harden || 0}/3 → ${Math.min(3, (p.harden || 0) + 1)}/3 // $${Nation.GRID_HARDEN_COST.power[clamp(p.harden || 0, 0, 2)]}M`, chip: 'HARDEN', tone: 'steel' })}
      ${reqRow({ key: 'g:repair:water', code: 'WTR', name: 'EMERGENCY WATER REPAIR', meta: `PRESSURE +20% · CONT -14% · DAMAGE ×0.25 // $${Nation.GRID_REPAIR_COST}M`, chip: 'REPAIR', tone: 'steel' })}
      ${reqRow({ key: 'g:chlorinate:water', code: 'CHL', name: 'EMERGENCY CHLORINATION RUN', meta: `CONTAMINATION ${r0(w.contamination)}% → ${Math.max(0, r0(w.contamination) - 28)}% // $${Nation.CHLORINATE_COST}M`, chip: 'CHLORINATE', tone: 'steel' })}
      ${reqRow({ key: 'g:crews:water', code: 'CRW', name: 'HIRE WATER REPAIR CREW', meta: `CREWS ${w.crews || 1}/3 → ${Math.min(3, (w.crews || 1) + 1)}/3 // $${Nation.GRID_CREW_COST}M`, chip: 'HIRE', tone: 'steel' })}
      ${reqRow({ key: 'g:harden:water', code: 'HRD', name: 'HARDEN WATER NODES', meta: `TIER ${w.harden || 0}/3 → ${Math.min(3, (w.harden || 0) + 1)}/3 // $${Nation.GRID_HARDEN_COST.water[clamp(w.harden || 0, 0, 2)]}M`, chip: 'HARDEN', tone: 'steel' })}
    </div>
  </section>`;
}

/* ── COALITION // mini-tab bodies ────────────────────────────────── */

function coalitionKpis(S) {
  const C = S.coalition, N = S.nation;
  const all = Nation.allAgencies(S);
  const charteredN = all.filter(a => a.chartered).length;
  const cdc = C.agencies.cdc, who = C.agencies.who;
  return `<div class="hq-kpis hq-kpis-4">
    ${rowKpi('DIPLOMATIC CLOUT', r0(C.clout) + '/' + r0(C.cloutMax || N.clout), 'SPENT ON CHARTERS &amp; INVITES', 'info')}
    ${rowKpi('COALITION MEMBERS', String(C.members.length), `DUES +${moneyM(N.contributions)}/D`, C.members.length ? 'ok' : 'steel')}
    ${rowKpi('AID REQUESTS', String(aidRequestCount(S)), 'NATIONS REQUESTING COALITION AID', aidRequestCount(S) ? 'warn' : 'steel')}
    ${rowKpi('OPERATIONAL AGENCIES', `${charteredN}/${all.length}`, `CDC ${cdc.chartered ? 'ON' : 'OFF'} // WHO ${who.chartered ? 'ON' : 'OFF'}`, charteredN ? 'ok' : 'warn')}
  </div>`;
}

function membersHTML(S) {
  const C = S.coalition;
  const rows = C.members.length ? C.members.map(m => {
    const rel = r0(m.relation);
    return reqRow({
      key: `c:support:${m.country}`, code: 'MB', name: m.country.toUpperCase(),
      meta: `MEMBER SINCE D${String(m.since || 0).padStart(2, '0')} // +${moneyM(m.contrib)}/D DUES // REL ${rel}/100`,
      chip: 'SUPPORT', tone: rel < 40 ? 'bad' : rel < 60 ? 'warn' : 'ok', bar: rel
    });
  }).join('') : noteHtml('NO MEMBER NATIONS // RAISE RELATIONS IN [DIPLOMACY], THEN SEND AN INVITATION');
  return `${coalitionKpis(S)}
  <section class="hq-sec">
    ${secHead('01', 'COALITION MEMBER NATIONS', `${C.members.length} SIGNATORIES`)}
    <div class="pr-list">${rows}</div>
    <p class="pr-note num">MEMBERS PAY DAILY DUES, SHARE HONEST OUTBREAK DATA, AND OPEN THEIR SOIL TO YOUR FOBS AND TROOPS. TAP A MEMBER TO LOAD A SUPPORT PACKAGE INTO THE DOCK.</p>
  </section>`;
}

function diplomacyHTML(S) {
  const C = S.coalition, N = S.nation;
  const cfg = Nation.difficultyOf(S);
  const phase = (S.escalation && S.escalation.phase) || 1;
  const need = Math.round(((phase >= 3) ? 50 : 60) * cfg.inviteNeed);
  const consentNeed = Math.round((cfg.consentRel || 55) * (phase >= 3 ? 0.9 : 1));
  const others = S.countries.filter(c => c !== N.key && !C.members.some(m => m.country === c));
  const relMap = others.map(c => {
    const ai = S.aiNations && S.aiNations.countries ? S.aiNations.countries[c] : null;
    const gate = Nation.consentOf(S, c);
    return { c, rel: r0(Nation.relationOf(S, c)), gate, aid: !!(ai && ai.aid), jca: gate.dark ? 'ISOLATED / DARK' : (ai && ai.jca) || 'AUTONOMOUS' };
  }).sort((a, b) => (b.aid ? 1 : 0) - (a.aid ? 1 : 0) || b.rel - a.rel);
  const rows = relMap.map(({ c, rel, gate, aid, jca }) => reqRow({
    key: `c:diplo:${c}`, code: 'FG', name: c.toUpperCase(),
    meta: `JCA ${jca} // REL ${rel}/100 // CONSENT ${gate.dark ? 'NO LOCAL COMMS' : gate.ok ? 'GRANTED' : `LOCKED (NEED ${consentNeed})`}${aid ? ' // AID REQUESTED' : ''}`,
    chip: aid ? 'AID REQ' : gate.dark ? 'BLACKOUT' : 'NEGOTIATE', tone: aid ? 'warn' : gate.ok ? 'ok' : 'steel', bar: rel
  })).join('');
  return `${coalitionKpis(S)}
  <section class="hq-sec">
    ${secHead('01', 'FOREIGN DIPLOMACY // JCA POSTURE &amp; RECRUITMENT', `CONSENT REL ${consentNeed} // INVITE REL ${need}`)}
    <p class="pr-note num">JOINT COMMAND ALIGNMENT: INTEGRATED = FULL ACCESS (FULL COALITION SORTIES, FOBS, AUTO-AIRLIFTS). AUTONOMOUS = SELF-DEFENDING, TAKES AIRLIFT AID, NEEDS UPLINK BEFORE HEAVY TROOPS. ISOLATED = WIRE-SEALED, ZERO FOREIGN ENTRY. DARK = COMMS BLACKOUT, BLIND OPS ONLY. TAP A GOVERNMENT FOR GRANT / AID / INTEL / INVITE, OR USE THE CITY STRIP: UPLINK · AIRLIFT · STAND DOWN/LOCK.</p>
    <div class="pr-list">${rows || noteHtml('ALL NATIONS ARE COALITION MEMBERS')}</div>
    <div class="hq-navrow">
      <button class="hq-btn hq-btn-ghost" type="button" data-hq-nav="comms">DIPLOMATIC WIRE LOG</button>
    </div>
  </section>`;
}

/* ── requisition descriptors ─────────────────────────────────────── */

function troopDelta(branch, qty) {
  const u = (Nation.UNITS || []).find(x => x.key === branch);
  if (u) return { upkeep: (u.upkeep || 0) * qty, fuel: (u.fuel || 0) * qty, equip: (u.equip || 0) * qty };
  return { upkeep: 0.5 * qty, fuel: 0.3 * qty, equip: 0.2 * qty };
}

function reqForce(S, r, p) {
  const st = currentState(S);
  const M = S.military;
  if (!st || !M) return null;
  const stName = st.name.toUpperCase();
  const kind = p[1];
  const area = 'f';

  if (kind === 'base') {
    const type = p[2], def = Mil.FACILITIES[type];
    if (!def) return null;
    const built = st.facilities[type] || null;
    const busy = (M.orders || []).find(o => o.kind === 'facility' && o.stateId === st.id && o.key === type);
    const cap = Mil.stateCapacity(S, st);
    const bn = [];
    if (built) bn.push({ text: `ALREADY BUILT // ${def.short} STANDING IN ${stName}`, tone: 'bad' });
    if (busy) bn.push({ text: `UNDER CONSTRUCTION // ETA ${Mil.etaText(Math.max(0, busy.doneH - S.simHours))}`, tone: 'bad' });
    if (S.funds < def.cost) bn.push({ text: `INSUFFICIENT FUNDS // SHORT $${Math.max(0, Math.ceil(def.cost - S.funds))}M`, tone: 'bad' });
    return {
      area, act: 'mil_facility', kicker: `FORCES // BASES & SITES // ${stName}`, title: def.name, desc: def.desc,
      costs: [['TREASURY', `-$${def.cost}M`, 'warn']], eta: `${def.hours}H`,
      pv: [`TROOP SLOTS +${def.troopSlots}`, `VEHICLE BAYS +${def.vehicleBays}`, `STATE CAPACITY ${cap.usedSlots}/${cap.slots} SLOTS · ${cap.usedBays}/${cap.bays} BAYS`, `DAILY BURN +$${def.upkeep.toFixed(1)}M/D`, `BUILD ETA ${def.hours}H`],
      bn, enabled: !bn.some(x => x.tone === 'bad'),
      holdLabel: built ? 'ALREADY BUILT' : busy ? 'UNDER CONSTRUCTION' : `HOLD TO AUTHORIZE // BUILD $${def.cost}M`,
      run: (S2) => ({ res: Mil.queueFacility(Game, S2, st.id, type) }),
      receipt: () => `${def.short} // ${stName} // ETA ${def.hours}H`
    };
  }

  if (kind === 'rept') {
    const type = p[2], def = Mil.FACILITIES[type];
    if (!def) return null;
    const f = st.facilities[type];
    const bn = [];
    if (!f || f.hp <= 0) bn.push({ text: `MISSING: ${def.short} IN ${stName} // BUILD NEW`, tone: 'bad' });
    else if (f.hp >= 99.5) bn.push({ text: `${def.short} AT FULL INTEGRITY // NO REPAIR NEEDED`, tone: 'bad' });
    const repairing = (M.orders || []).find(o => o.kind === 'repair' && o.stateId === st.id && o.key === type);
    if (repairing) bn.push({ text: `REPAIR CREW ALREADY DISPATCHED // ETA ${Mil.etaText(Math.max(0, repairing.doneH - S.simHours))}`, tone: 'bad' });
    const q = Mil.repairQuote(f ? f.hp : 0);
    if (S.funds < q.cost) bn.push({ text: `INSUFFICIENT FUNDS // SHORT $${Math.max(0, Math.ceil(q.cost - S.funds))}M`, tone: 'bad' });
    return {
      area, act: 'mil_repair', kicker: `FORCES // BASES & SITES // ${stName}`, title: `REPAIR ${def.short}`, desc: `Restore ${def.name} to full integrity with a field repair crew. ${def.troopSlots} troop slots and ${def.vehicleBays} vehicle bays stay available while damaged; the base is lost if integrity reaches 0.`,
      costs: [['TREASURY', `-$${q.cost}M`, 'warn']], eta: `${q.hours}H`,
      pv: [`INTEGRITY ${f ? r0(f.hp) : 0}% → 100%`, `TROOP SLOTS RESTORED ${def.troopSlots}`, `VEHICLE BAYS RESTORED ${def.vehicleBays}`, `REPAIR ETA ${q.hours}H`, 'BARRACKS &amp; MOTOR POOL BACK TO FULL CAPACITY'],
      bn, enabled: !bn.some(x => x.tone === 'bad'),
      holdLabel: `HOLD TO AUTHORIZE // REPAIR $${q.cost}M`,
      run: (S2) => ({ res: Mil.queueRepair(Game, S2, st.id, type) }),
      receipt: () => `REPAIR ${def.short} // ${stName} // ETA ${q.hours}H`
    };
  }

  if (kind === 'troop') {
    const branch = p[2], def = Mil.troopDef(branch);
    if (!def) return null;
    const fac = Mil.FACILITIES[def.facility];
    const built = st.facilities[def.facility];
    const cap = Mil.stateCapacity(S, st);
    const owned = S.forces.units[branch] || 0;
    const pend = (M.orders || []).filter(o => o.kind === 'troop' && o.key === branch).length;
    const room = Math.max(0, def.max - owned - pend);
    const menCap = Math.max(1, Math.floor((S.forces.manpower || 0) / Math.max(1, def.men)));
    const afford = Math.max(1, Math.floor((S.funds || 0) / Math.max(1, def.cost)));
    const maxQty = Math.max(1, Math.min(5, room || 1, menCap, afford));
    const qty = clamp(Number(r.qty) || 1, 1, maxQty);
    const totalCost = def.cost * qty, totalMen = def.men * qty;
    const d = troopDelta(branch, qty);
    const bn = [];
    if (!built || built.hp <= 0) bn.push({ text: `MISSING: ${fac.short} IN ${stName}`, tone: 'bad' });
    if (room <= 0) bn.push({ text: `FORMATION LIMIT REACHED (${def.max}) // ${owned}${pend ? ' + ' + pend + ' TRAINING' : ''} ACTIVE`, tone: 'bad' });
    if (built && built.hp > 0 && cap.usedSlots >= cap.slots) bn.push({ text: `NO BARRACKS SLOTS // ${stName} ${cap.usedSlots}/${cap.slots}`, tone: 'bad' });
    if ((S.forces.manpower || 0) < totalMen) bn.push({ text: `MANPOWER SHORT // NEED ${totalMen}K // HAVE ${Math.round(S.forces.manpower || 0)}K`, tone: 'bad' });
    if (S.funds < totalCost) bn.push({ text: `INSUFFICIENT FUNDS // SHORT $${Math.max(0, Math.ceil(totalCost - S.funds))}M`, tone: 'bad' });
    if (S.forces.stalled) bn.push({ text: 'FORCES STALLED // READINESS FALLING // FUEL OR EQUIPMENT EMPTY', tone: 'warn' });
          const pv = [`STAGED ${def.short} +${qty} IN ${stName}`, ...String(def.benefit || '').split(' // ').filter(Boolean).slice(0, 2), `DAILY BURN +$${d.upkeep.toFixed(1)}M/D`, `FUEL +${d.fuel.toFixed(1)} · EQUIP +${d.equip.toFixed(1)}/D`, `TRAIN ETA ${def.hours}H`];
    return {
      area, act: 'mil_train', kicker: `FORCES // TROOPS // ${stName}`, title: def.name, desc: def.desc,
      costs: [['TREASURY', `-$${totalCost}M`, 'warn'], ['MANPOWER', `-${totalMen}K`, 'warn'], ['UPKEEP', `+$${d.upkeep.toFixed(1)}M/D`, 'warn']],
      eta: `${def.hours}H`, pv, bn, qty: { value: qty, max: maxQty, unit: 'SQUAD' },
      enabled: !bn.some(x => x.tone === 'bad'),
      holdLabel: `HOLD TO AUTHORIZE // TRAIN ×${qty} $${totalCost}M`,
      run: (S2) => {
        let made = 0, res = null;
        for (let i = 0; i < qty; i++) { res = Mil.queueTroop(Game, S2, st.id, branch); if (!res || !res.ok) break; made++; }
        return { res: made > 0 ? { ok: true, message: `${def.name} ×${made} TRAINING STARTED`, kind: 'c' } : (res || { ok: false, message: 'TRAINING ORDER FAILED' }), made };
      },
      receipt: (res, made) => `${def.short} ×${made || qty} // ${stName} // ETA ${def.hours}H // QUEUED`
    };
  }

  if (kind === 'veh') {
    const vkey = p[2], def = Mil.vehicleDef(vkey);
    if (!def) return null;
    const fac = Mil.FACILITIES[def.facility];
    const built = st.facilities[def.facility];
    const cap = Mil.stateCapacity(S, st);
    const staged = st.staged.vehicles[vkey] || 0;
    const pend = (M.orders || []).filter(o => o.kind === 'vehicle' && o.key === vkey).length;
    const afford = Math.max(1, Math.floor((S.funds || 0) / Math.max(1, def.cost)));
    const maxQty = Math.max(1, Math.min(3, afford));
    const qty = clamp(Number(r.qty) || 1, 1, maxQty);
    const totalCost = def.cost * qty;
    const bn = [];
    if (!built || built.hp <= 0) bn.push({ text: `MISSING: ${fac.short} IN ${stName}`, tone: 'bad' });
    if (built && built.hp > 0 && cap.usedBays >= cap.bays) bn.push({ text: `NO MOTOR POOL / HANGAR BAY // ${stName} ${cap.usedBays}/${cap.bays}`, tone: 'bad' });
    if (def.key === 'c130' && (!built || built.hp <= 0)) bn.push({ text: 'NO C-130 AIRLIFT WITHOUT AN AIR BASE', tone: 'warn' });
    if (S.funds < totalCost) bn.push({ text: `INSUFFICIENT FUNDS // SHORT $${Math.max(0, Math.ceil(totalCost - S.funds))}M`, tone: 'bad' });
    const seatTxt = def.seats > 0 ? `CONVOY SEATS +${def.seats * qty}` : (vkey === 'jetv' ? `STRIKE SORTIE AIRFRAME +${qty}` : vkey === 'bomberv' ? `HEAVY BOMBER AIRFRAME +${qty}` : `AIRFRAME +${qty}`);
    const pv = [`STAGED ${def.short} +${qty} // ${stName}`, seatTxt, `SPEED ${def.speedKmH} KM/H`, `FUEL ${def.fuelPer100} PER 100KM`, `BUILD ETA ${def.hours}H`];
    return {
      area, act: 'mil_vehicle', kicker: `FORCES // VEHICLES // ${stName}`, title: def.name, desc: def.desc,
      costs: [['TREASURY', `-$${totalCost}M`, 'warn'], ['MOTOR POOL', `+${qty} VEH`, 'ok']],
      eta: `${def.hours}H`, pv, bn, qty: { value: qty, max: maxQty, unit: 'UNIT' },
      enabled: !bn.some(x => x.tone === 'bad'),
      holdLabel: `HOLD TO AUTHORIZE // BUILD ×${qty} $${totalCost}M`,
      run: (S2) => {
        let made = 0, res = null;
        for (let i = 0; i < qty; i++) { res = Mil.queueVehicle(Game, S2, st.id, vkey); if (!res || !res.ok) break; made++; }
        return { res: made > 0 ? { ok: true, message: `${def.name} ×${made} BUILD QUEUED`, kind: 'c' } : (res || { ok: false, message: 'BUILD ORDER FAILED' }), made };
      },
      receipt: (res, made) => `${def.short} ×${made || qty} // ${stName} // ETA ${def.hours}H // QUEUED`
    };
  }

  if (kind === 'convoy') {
    const branches = Mil.TROOP_ORDER.filter(k => (st.staged.troops[k] || 0) > 0);
    const branch = (r.branch && (st.staged.troops[r.branch] || 0) > 0) ? r.branch : (branches[0] || Mil.TROOP_ORDER[0]);
    const def = Mil.troopDef(branch);
    if (!def) return null;
    const staged = st.staged.troops[branch] || 0;
    const cities = S.cities.filter(c => !c.collapsed);
    const mine = cities.filter(c => c.country === S.nation.key).sort((a, b) => (b.infected / b.pop) - (a.infected / a.pop));
    const foreignC = cities.filter(c => c.country !== S.nation.key).sort((a, b) => (b.infected / b.pop) - (a.infected / a.pop));
    const all = [...mine, ...foreignC];
    const picked = r.target && S.byId.get(r.target) && !S.byId.get(r.target).collapsed ? S.byId.get(r.target) : null;
    const target = picked || all[0] || null;
    const qtyMax = Math.max(1, Math.min(10, staged));
    const qty = clamp(Number(r.qty) || 1, 1, qtyMax);
    const bn = [];
    let plan = null, eta = null, fuel = 0, fromCity = null, isForeign = false;
    if (!target) bn.push({ text: 'NO TARGET CITY AVAILABLE', tone: 'bad' });
    if (!staged) bn.push({ text: `NO ${def.short} STAGED IN ${stName} // TRAIN SQUADS IN [TROOPS] FIRST`, tone: 'bad' });
    if (target && staged > 0) {
      isForeign = target.country !== S.nation.key;
      plan = Mil.planVehicles(st, branch, qty, isForeign);
      if (!plan.ok) {
        if (isForeign && !(st.staged.vehicles.c130 > 0)) bn.push({ text: 'MISSING: C-130 AIRLIFT AT THIS BASE // FOREIGN DEPLOYMENT', tone: 'bad' });
        else bn.push({ text: `NO TRANSPORT SEATS // NEED ${plan.need} TROOPS // HAVE ${plan.seats} // BUILD VEHICLES OR LOWER QTY`, tone: 'bad' });
      } else {
        const fromId = Mil.dispatchOrigin(S, st, target.id);
        fromCity = S.byId.get(fromId) || target;
        eta = Mil.transitHours(S, fromCity, target, plan.vehicles);
        let f100 = 0;
        for (const v of plan.vehicles) { const vd = Mil.vehicleDef(v.key); if (vd) f100 += vd.fuelPer100 * v.count; }
        fuel = Math.max(0.5, Math.round((eta.distKm / 100) * f100 * 100) / 100);
        if ((S.nation.fuelStock || 0) < fuel * 0.25) bn.push({ text: `INSUFFICIENT FUEL // NEED ${fuel} // REFINERY STOCK ${Math.round(S.nation.fuelStock || 0)}`, tone: 'bad' });
      }
    }
    const branchOpts = Mil.TROOP_ORDER.map(k => [k, `${Mil.troopDef(k).short} ×${st.staged.troops[k] || 0}`]);
    const targetOpts = all.map(c => [c.id, `${c.country === S.nation.key ? 'HOME' : (Nation.consentOf(S, c.country).ok ? 'FOREIGN // CONSENTED' : 'FOREIGN // NO CONSENT')} // ${c.name.toUpperCase()} // ${(c.infected / c.pop * 100).toFixed(1)}% INF`]);
    const pv = [];
    if (target && plan && plan.ok && eta && fromCity) {
      pv.push(`${eta.air ? 'AIRLIFT' : 'CONVOY'} ${fromCity.name.toUpperCase()} > ${target.name.toUpperCase()}`, `DISTANCE ${Math.round(eta.distKm)} KM`, `ETA ${Mil.etaText(eta.hours)}`, `GARRISON ${target.name.toUpperCase()} +${qty} ${def.short}`, `${isForeign ? 'FOREIGN DEPLOYMENT // ' : ''}TARGET INFECTED ${(target.infected / target.pop * 100).toFixed(1)}%`);
    } else pv.push('ROUTE NOT READY // RESOLVE BOTTLENECKS');
    pv.push(`TRANSPORT ${plan && plan.vehicles.length ? plan.vehicles.map(v => `${v.count}×${(Mil.vehicleDef(v.key) || {}).short || v.key}`).join(' + ') : '—'}`);
    const etaH = eta ? eta.hours : 0;
    return {
      area, act: 'mil_dispatch', kicker: `FORCES // CONVOYS // ${stName}`, title: 'PLAN DISPATCH // CONVOY OR AIRLIFT', desc: 'Pick a staged branch and target city. Seats come from vehicles staged at the origin base; fuel is drawn from the national stock.',
      costs: [['TREASURY', '$0M', 'ok'], ['FUEL', `-${fuel.toFixed(2)}`, 'warn'], ['TROOPS', `-${qty} SQUAD`, 'warn']],
      eta: etaH ? Mil.etaText(etaH) : '—', pv, bn,
      enabled: !bn.some(x => x.tone === 'bad') && !!target && !!eta,
      controls: `<label class="req-selwrap"><span>BRANCH</span><select class="hq-select req-sel" data-req-sel="branch" aria-label="Branch">${branchOpts.map(o => `<option value="${esc(o[0])}"${o[0] === branch ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label><label class="req-selwrap req-sel-wide"><span>TARGET CITY</span><select class="hq-select req-sel" data-req-sel="target" aria-label="Target city">${targetOpts.map(o => `<option value="${esc(o[0])}"${target && o[0] === target.id ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label>`,
      qty: { value: qty, max: qtyMax, unit: 'SQUAD' },
      holdLabel: `HOLD TO AUTHORIZE // DISPATCH ×${qty}`,
      run: (S2) => ({ res: Mil.dispatch(Game, S2, st.id, target ? target.id : '', branch, qty) }),
      receipt: () => `${eta && eta.air ? 'AIRLIFT' : 'CONVOY'} ${fromCity ? fromCity.name.toUpperCase() : ''} > ${target ? target.name.toUpperCase() : ''} // EN ROUTE`
    };
  }

  if (kind === 'abort') {
    const id = p[2];
    const cv = (M.convoys || []).find(x => String(x.id) === String(id));
    if (!cv) return null;
    const rem = Math.max(0, cv.arriveH - S.simHours);
    const pct = pctOf(cv.departH, cv.arriveH, S.simHours);
    const vSum = (cv.vehicles || []).reduce((a, v) => a + v.count, 0);
    return {
      area, act: 'mil_abort', kicker: `FORCES // CONVOYS // ${stName}`, title: `RECALL ${cv.mode} // ${cv.label}`, desc: 'Recall the convoy or airlift in transit. Staged troops and vehicles return to the origin base; fuel already spent is not recovered.',
      costs: [['TREASURY', '$0M', 'ok'], ['FUEL', `LOST -${cv.fuel}`, 'warn']],
      pv: [`TROOPS RETURNED +${cv.personnel}`, `${vSum} VEHICLES RETURNED`, `PROGRESS ${Math.round(pct)}% // ETA ${Mil.etaText(rem)}`, 'STORES RELEASED FROM TRANSIT'], bn: [], enabled: true,
      holdLabel: 'HOLD TO AUTHORIZE // RECALL CONVOY',
      run: (S2) => ({ res: Mil.abortConvoy(Game, S2, cv.id) }),
      receipt: () => `${cv.label} RECALLED // LOAD RETURNED TO BASE`
    };
  }
  return null;
}

function reqEco(S, r, p) {
  const kind = p[1];
  const area = 'e';

  if (kind === 'charter' || kind === 'mandate') {
    const isCharter = kind === 'charter';
    let ag = null, meta = null, mandateKey = null, agRef = null;
    if (isCharter) {
      agRef = p[2];
      ag = S.coalition.agencies[agRef];
      if (!ag) return null;
      meta = Nation.agencySnapshot(S, ag).meta;
    } else {
      mandateKey = p[2];
      const m = Nation.MANDATES[mandateKey];
      if (!m) return null;
      meta = { name: m.name, short: m.short, desc: m.desc, foundCost: Nation.AGENCY_FOUND_COST, foundClout: Nation.AGENCY_FOUND_CLOUT, upkeep: Nation.AGENCY_UPKEEP_CUSTOM, desks: 4 };
    }
    const bn = [];
    if (ag && ag.chartered) bn.push({ text: `${meta.short} ALREADY CHARTERED // OPERATIONAL`, tone: 'bad' });
    if (S.funds < meta.foundCost) bn.push({ text: `INSUFFICIENT FUNDS // SHORT $${Math.max(0, Math.ceil(meta.foundCost - S.funds))}M`, tone: 'bad' });
    if (S.coalition.clout < meta.foundClout) bn.push({ text: `INSUFFICIENT CLOUT // NEED ${meta.foundClout} // HAVE ${r0(S.coalition.clout)}`, tone: 'bad' });
    return {
      area, act: isCharter ? 'agency_charter' : 'agency_found', kicker: `ECONOMY / AGENCIES // CHARTERS // ${meta.short}`, title: meta.name, desc: meta.desc,
      costs: [['TREASURY', `-$${meta.foundCost}M`, 'warn'], ['CLOUT', `-${meta.foundClout}`, 'warn']], eta: 'INSTANT',
      pv: ['AGENCY HQ FOUNDED // ONLINE', `DESKS +${meta.desks}`, `DAILY BURN +$${meta.upkeep}M/D`, `UNLOCKS ${meta.short} HARDWARE IN [HARDWARE]`, `UNLOCKS ${meta.desks} DESKS IN [STAFF]`],
      bn, enabled: !bn.some(x => x.tone === 'bad'),
      holdLabel: `HOLD TO AUTHORIZE // CHARTER $${meta.foundCost}M`,
      run: (S2) => ({ res: Nation.action(Game, isCharter ? 'agency_charter' : 'agency_found', isCharter ? { agency: agRef } : { mandate: mandateKey }) }),
      receipt: () => `${meta.short} CHARTERED // HQ FOUNDED // NOW PROCURE & STAFF`
    };
  }

  if (kind === 'hw') {
    const agId = p[2], itemKey = p[3];
    const ag = agencyById(S, agId);
    const it = Nation.PROCUREMENT_ITEMS.find(x => x.key === itemKey);
    if (!ag || !it) return null;
    const snap = Nation.agencySnapshot(S, ag);
    const owned = it.consumable ? (ag.stock.ppe || 0) : (ag.items[it.key] || 0);
    const pend = pendingCount(ag, it.key);
    const maxed = owned + pend >= it.max;
    const bn = [];
    if (!ag.chartered) bn.push({ text: `MISSING: CHARTER ${snap.short} FIRST`, tone: 'bad' });
    if (maxed) bn.push({ text: it.consumable ? `PPE / KIT STOCK AT MAX (${it.max} LOTS)` : `${it.short} ALREADY INSTALLED (${it.max}/${it.max})`, tone: 'bad' });
    if (S.funds < it.cost) bn.push({ text: `INSUFFICIENT FUNDS // SHORT $${Math.max(0, Math.ceil(it.cost - S.funds))}M`, tone: 'bad' });
    const pv = [
      it.consumable ? `PPE / KIT LOTS ${r2f(owned)} → ${r2f(Math.min(it.max, owned + 1))}/${it.max}` : `${it.short} ${owned}/${it.max} → ${Math.min(it.max, owned + 1)}/${it.max}`,
      ...(ITEM_PV[it.key] || []),
      `DELIVERY ETA ${it.hours}H`,
      `AGENCY OUTPUT ${snap.m.pct}% // ${snap.m.bottlenecks.length ? snap.m.bottlenecks.length + ' BOTTLENECK(S) OPEN' : 'NO BOTTLENECKS'}`
    ];
    return {
      area, act: 'agency_order', kicker: `ECONOMY / AGENCIES // HARDWARE // ${snap.short}`, title: it.name, desc: it.desc,
      costs: [['TREASURY', `-$${it.cost}M`, 'warn']], eta: `${it.hours}H`, pv, bn,
      enabled: !bn.some(x => x.tone === 'bad'),
      holdLabel: `HOLD TO AUTHORIZE // ORDER $${it.cost}M`,
      run: (S2) => ({ res: Nation.action(Game, 'agency_order', { agency: ag.id, item: it.key }) }),
      receipt: () => `${Nation.agencyShort(ag)} // ${it.short} ORDERED // ETA ${it.hours}H`
    };
  }

  if (kind === 'staff') {
    const agId = p[2], staffId = p[3];
    const ag = agencyById(S, agId);
    if (!ag || !ag.chartered) return null;
    const person = (ag.staff || []).find(x => x.id === staffId);
    if (!person) return null;
    const role = Nation.STAFF_ROLES[person.role] || null;
    const tier = Nation.STAFF_TIERS[person.tier] || Nation.STAFF_TIERS[1];
    const snap = Nation.agencySnapshot(S, ag);
    const m = snap.m;
    const targets = Nation.allAgencies(S).filter(x => x !== ag && x.chartered && (x.staff || []).length < (x.desks || 4));
    const mode = r.mode === 'poach' && targets.length ? 'poach' : 'dismiss';
    const targetId = mode === 'poach' ? ((r.agency && targets.some(t => t.id === r.agency)) ? r.agency : targets[0].id) : null;
    const t = targetId ? targets.find(x => x.id === targetId) : null;
    let controls = selHTML('mode', 'DESK ORDER', [['dismiss', 'DISMISS FROM DESK'], ...(targets.length ? [['poach', 'POACH TO ANOTHER AGENCY']] : [])], mode);
    const costs = [], pv = [], bn = [];
    let fee = 0;
    if (mode === 'dismiss') {
      costs.push(['TREASURY', '$0M', 'ok']);
      pv.push(`DESK FREED +1 // ${Nation.agencyShort(ag).toUpperCase()} ${m.staffN}/${m.desks}`, `PAYROLL -$${(person.salary || 0).toFixed(1)}M/D`, `AGENCY OUTPUT ${m.pct}% → RECALCULATED`);
    } else {
      fee = Math.round((person.skill || 1) * 14 + (person.salary || 0) * 1.5);
      controls += selHTML('agency', 'POACH TARGET', targets.map(t2 => [t2.id, `${Nation.agencyShort(t2)} // ${(t2.staff || []).length}/${t2.desks || 4} DESKS`]), targetId);
      costs.push(['TREASURY', `-$${fee}M`, 'warn'], ['PAYROLL', `+$${((person.salary || 0) * 0.2).toFixed(1)}M/D`, 'warn']);
      pv.push(`MOVES TO ${t ? Nation.agencyShort(t).toUpperCase() : '--'}`, `RETENTION SALARY +20% → $${((person.salary || 0) * 1.2).toFixed(1)}M/D`, `DESK FREED AT ${Nation.agencyShort(ag).toUpperCase()}`, `SKILL ${person.skill || 1}/3 ${tier.name}`);
      if (!t) bn.push({ text: 'NO TARGET AGENCY WITH AN OPEN DESK', tone: 'bad' });
      if (S.funds < fee) bn.push({ text: `INSUFFICIENT FUNDS // SHORT $${Math.max(0, Math.ceil(fee - S.funds))}M`, tone: 'bad' });
    }
    return {
      area, act: mode === 'poach' ? 'agency_poach' : 'agency_dismiss', kicker: `ECONOMY / AGENCIES // STAFF // ${Nation.agencyShort(ag).toUpperCase()}`, title: `${person.name} // ${role ? role.short : person.role}`, desc: role ? role.desc : '',
      costs, eta: 'INSTANT', pv, bn, controls, enabled: !bn.some(x => x.tone === 'bad'),
      holdLabel: mode === 'poach' ? `HOLD TO AUTHORIZE // POACH $${fee}M` : 'HOLD TO AUTHORIZE // DISMISS FROM DESK',
      run: (S2) => ({ res: mode === 'poach' ? Nation.action(Game, 'agency_poach', { agency: targetId, from: ag.id, staff: person.id }) : Nation.action(Game, 'agency_dismiss', { agency: ag.id, staff: person.id }) }),
      receipt: () => mode === 'poach' ? `${person.name} POACHED > ${t ? Nation.agencyShort(t).toUpperCase() : ''}` : `${person.name} DISMISSED // DESK FREED`
    };
  }

  if (kind === 'hire') {
    const candId = p[2];
    const c = (S.coalition.talentPool || []).find(x => x.id === candId);
    if (!c) return null;
    const role = Nation.STAFF_ROLES[c.role] || null;
    const tier = Nation.STAFF_TIERS[c.tier] || Nation.STAFF_TIERS[1];
    const targets = Nation.allAgencies(S).filter(a => a.chartered && (a.staff || []).length < (a.desks || 4));
    const targetId = (r.agency && targets.some(t => t.id === r.agency)) ? r.agency : (targets[0] ? targets[0].id : null);
    const t = targetId ? targets.find(x => x.id === targetId) : null;
    const m = t ? Nation.agencyMetrics(S, t) : null;
    const bn = [];
    if (!t) bn.push({ text: 'NO OPEN DESK // CHARTER AN AGENCY IN [CHARTERS] OR FREE A DESK', tone: 'bad' });
    if (S.funds < (c.bonus || 0)) bn.push({ text: `INSUFFICIENT FUNDS // SHORT $${Math.max(0, Math.ceil((c.bonus || 0) - S.funds))}M`, tone: 'bad' });
    const pv = t
      ? [`DESK ${m.staffN}/${m.desks} → ${m.staffN + 1}/${m.desks} AT ${Nation.agencyShort(t).toUpperCase()}`, `AGENCY OUTPUT ${m.pct}% → RECALCULATED`, `PAYROLL +$${(c.salary || 0).toFixed(1)}M/D`, `SKILL ${c.skill}/3 // ${tier.name}`, role ? role.tag : ''].filter(Boolean)
      : ['TALENT POOL CANDIDATE'];
    return {
      area, act: 'agency_hire', kicker: `ECONOMY / AGENCIES // STAFF // HEADHUNT`, title: `${c.name} // ${role ? role.name : c.role}`, desc: role ? role.desc : '',
      costs: [['TREASURY', `-$${c.bonus}M`, 'warn'], ['PAYROLL', `+$${(c.salary || 0).toFixed(1)}M/D`, 'warn']], eta: 'INSTANT', pv, bn,
      controls: targets.length ? selHTML('agency', 'ASSIGN TO', targets.map(t2 => [t2.id, `${Nation.agencyShort(t2)} // ${(t2.staff || []).length}/${t2.desks || 4} DESKS`]), targetId) : '',
      enabled: !bn.some(x => x.tone === 'bad'),
      holdLabel: `HOLD TO AUTHORIZE // HIRE $${c.bonus}M`,
      run: (S2) => ({ res: Nation.action(Game, 'agency_hire', { agency: targetId, cand: c.id }) }),
      receipt: () => `${c.name} HIRED // ${t ? Nation.agencyShort(t).toUpperCase() : ''} // DESK FILLED`
    };
  }
  return null;
}

function reqGrid(S, r, p) {
  const kind = p[1];
  const area = 'g';
  const power = p[2] !== 'water';
  const gridKey = power ? 'power' : 'water';
  const gl = power ? 'POWER' : 'WATER';
  const G2 = S.grids[gridKey];
  const kpi = power ? { stab: r0(G2.stability), dmg: `${r0(G2.damage)} MW` } : { press: r0(G2.pressure), cont: r0(G2.contamination) };

  if (kind === 'plant') {
    const type = p[3];
    const list = power ? Nation.POWER_PLANTS : Nation.WATER_PLANTS;
    const def = list.find(x => x.key === type);
    if (!def) return null;
    const count = G2[def.key] || 0;
    const maxed = count >= def.max;
    const cost = Math.round(def.cost * (1 + 0.22 * count));
    const bn = [];
    if (maxed) bn.push({ text: `BUILD LIMIT REACHED // ${def.name} ${count}/${def.max}`, tone: 'bad' });
    if (S.funds < cost) bn.push({ text: `INSUFFICIENT FUNDS // SHORT $${Math.max(0, Math.ceil(cost - S.funds))}M`, tone: 'bad' });
    const before = power ? G2.capacityMW : G2.capacityML;
    const pv = power
      ? [`POWER CAPACITY ${r0(before)} → ${r0(before + def.add)} MW`, `GRID STABILITY +4%`, `PLANT COUNT ${count}/${def.max} → ${Math.min(def.max, count + 1)}/${def.max}`, 'GRID SYNC IMMEDIATE']
      : [`WATER CAPACITY ${r0(before)} → ${r0(before + def.add)} ML/D`, def.key === 'chlorination' ? `CONTAMINATION ${kpi.cont}% → ${Math.max(0, kpi.cont - 6)}%` : 'OUTPUT STREAM +ONLINE', `PLANT COUNT ${count}/${def.max} → ${Math.min(def.max, count + 1)}/${def.max}`, 'GRID SYNC IMMEDIATE'];
    return {
      area, act: 'grid_build', kicker: `GRIDS // ${gl} // SUBSTATIONS &amp; PLANTS`, title: def.name, desc: def.desc,
      costs: [['TREASURY', `-$${cost}M`, 'warn']], eta: 'IMMEDIATE', pv, bn,
      enabled: !bn.some(x => x.tone === 'bad'),
      holdLabel: maxed ? 'BUILD LIMIT REACHED' : `HOLD TO AUTHORIZE // BUILD $${cost}M`,
      run: (S2) => ({ res: Nation.action(Game, 'grid_build', { grid: gridKey, type: def.key }) }),
      receipt: () => `${def.name} ONLINE // -$${cost}M // ${gl} GRID SYNCED`
    };
  }

  if (kind === 'harden') {
    const lvl = G2.harden || 0;
    const cost = Nation.GRID_HARDEN_COST[gridKey][clamp(lvl, 0, 2)];
    const maxed = lvl >= 3;
    const bn = [];
    if (maxed) bn.push({ text: 'FORTIFICATION MAXED // TIER 3/3', tone: 'bad' });
    if (S.funds < cost) bn.push({ text: `INSUFFICIENT FUNDS // SHORT $${Math.max(0, Math.ceil(cost - S.funds))}M`, tone: 'bad' });
    return {
      area, act: 'grid_harden', kicker: `GRIDS // ${gl} // GRID PROTECTION`, title: `HARDEN ${gl} NODES // TIER ${Math.min(3, lvl + 1)}`, desc: 'Reinforce substations, pump houses and control nodes against sabotage and storm damage.',
      costs: [['TREASURY', `-$${cost}M`, 'warn']], eta: 'IMMEDIATE',
      pv: [`FORTIFICATION TIER ${lvl}/3 → ${Math.min(3, lvl + 1)}/3`, 'SABOTAGE RESISTANCE UP', 'STORM & OUTAGE LOSSES REDUCED'],
      bn, enabled: !bn.some(x => x.tone === 'bad'), holdLabel: maxed ? 'FORTIFICATION MAXED' : `HOLD TO AUTHORIZE // HARDEN $${cost}M`,
      run: (S2) => ({ res: Nation.action(Game, 'grid_harden', { grid: gridKey }) }),
      receipt: () => `${gl} NODES HARDENED // TIER ${Math.min(3, lvl + 1)}/3`
    };
  }

  if (kind === 'crews') {
    const crews = G2.crews || 1;
    const maxed = crews >= 3;
    const bn = [];
    if (maxed) bn.push({ text: 'REPAIR CREWS AT MAXIMUM (3)', tone: 'bad' });
    if (S.funds < Nation.GRID_CREW_COST) bn.push({ text: `INSUFFICIENT FUNDS // SHORT $${Math.max(0, Math.ceil(Nation.GRID_CREW_COST - S.funds))}M`, tone: 'bad' });
    return {
      area, act: 'grid_crews', kicker: `GRIDS // ${gl} // REPAIR CREWS`, title: `HIRE ${gl} REPAIR CREW`, desc: 'Standing line crews speed up daily restoration of damaged capacity and shorten outage recovery.',
      costs: [['TREASURY', `-$${Nation.GRID_CREW_COST}M`, 'warn']], eta: 'IMMEDIATE',
      pv: [`REPAIR CREWS ${crews}/3 → ${Math.min(3, crews + 1)}/3`, 'RESTORATION RATE +35%', `DAMAGE NOW ${power ? r0(G2.damage) + ' MW' : r0(G2.damage) + ' ML/D'}`],
      bn, enabled: !bn.some(x => x.tone === 'bad'), holdLabel: maxed ? 'CREWS AT MAX (3)' : `HOLD TO AUTHORIZE // HIRE $${Nation.GRID_CREW_COST}M`,
      run: (S2) => ({ res: Nation.action(Game, 'grid_crews', { grid: gridKey }) }),
      receipt: () => `${gl} REPAIR CREW HIRED // ${Math.min(3, crews + 1)}/3 ON ROLL`
    };
  }

  if (kind === 'repair') {
    const hasDamage = G2.damage > 0.5 || (power ? G2.blackout : G2.crisis);
    const bn = [];
    if (!hasDamage) bn.push({ text: 'NO GRID DAMAGE TO REPAIR', tone: 'bad' });
    if (S.funds < Nation.GRID_REPAIR_COST) bn.push({ text: `INSUFFICIENT FUNDS // SHORT $${Math.max(0, Math.ceil(Nation.GRID_REPAIR_COST - S.funds))}M`, tone: 'bad' });
    const pv = power
      ? [`GRID STABILITY ${kpi.stab}% → ${clamp(kpi.stab + 22, 0, 100)}%`, `DAMAGE ${r0(G2.damage)} MW → ${r0(G2.damage * 0.25)} MW`, 'BLACKOUT RISK CUT']
      : [`CLEAN PRESSURE ${kpi.press}% → ${clamp(kpi.press + 20, 0, 100)}%`, `CONTAMINATION ${kpi.cont}% → ${Math.max(0, kpi.cont - 14)}%`, `DAMAGE ${r0(G2.damage)} ML/D → ${r0(G2.damage * 0.25)} ML/D`];
    return {
      area, act: 'grid_repair', kicker: `GRIDS // REPAIRS // ${gl} OUTAGE`, title: `EMERGENCY ${gl} REPAIR`, desc: 'Dispatch an emergency repair crew to restore capacity and stability immediately.',
      costs: [['TREASURY', `-$${Nation.GRID_REPAIR_COST}M`, 'warn']], eta: 'IMMEDIATE', pv, bn,
      enabled: !bn.some(x => x.tone === 'bad'), holdLabel: hasDamage ? `HOLD TO AUTHORIZE // REPAIR $${Nation.GRID_REPAIR_COST}M` : 'NO GRID DAMAGE',
      run: (S2) => ({ res: Nation.action(Game, 'grid_repair', { grid: gridKey }) }),
      receipt: () => `${gl} GRID EMERGENCY REPAIR // CAPACITY RESTORED`
    };
  }

  if (kind === 'chlorinate') {
    const cont = r0(G2.contamination);
    const bn = [];
    if (cont <= 0) bn.push({ text: 'RESERVOIRS ALREADY CLEAN // 0% CONTAMINATION', tone: 'bad' });
    if (S.funds < Nation.CHLORINATE_COST) bn.push({ text: `INSUFFICIENT FUNDS // SHORT $${Math.max(0, Math.ceil(Nation.CHLORINATE_COST - S.funds))}M`, tone: 'bad' });
    return {
      area, act: 'grid_chlorinate', kicker: 'GRIDS // REPAIRS // WATER CONTAMINATION', title: 'EMERGENCY CHLORINATION RUN', desc: 'Flush the distribution network with a high-dose chlorine treatment to cut waterborne contamination risk.',
      costs: [['TREASURY', `-$${Nation.CHLORINATE_COST}M`, 'warn']], eta: 'IMMEDIATE',
      pv: [`CONTAMINATION ${cont}% → ${Math.max(0, cont - 28)}%`, `CLEAN WATER PRESSURE ${kpi.press}%`, 'SECONDARY DISEASE RISK CUT'],
      bn, enabled: !bn.some(x => x.tone === 'bad'), holdLabel: cont > 0 ? `HOLD TO AUTHORIZE // CHLORINATE $${Nation.CHLORINATE_COST}M` : 'RESERVOIRS CLEAN',
      run: (S2) => ({ res: Nation.action(Game, 'grid_chlorinate', { grid: 'water' }) }),
      receipt: () => `CHLORINATION RUN COMPLETE // CONTAMINATION -28%`
    };
  }
  return null;
}

function reqCoal(S, r, p) {
  const area = 'c';
  const kind = p[1];
  const country = p.slice(2).join(':');
  if (!country) return null;
  const name = country.toUpperCase();
  const C = S.coalition, N = S.nation;
  const pop = S.cities.filter(c => c.country === country).reduce((a, c) => a + c.pop, 0);
  const isMember = C.members.some(m => m.country === country);

  if (kind === 'support') {
    if (!isMember) return null;
    const m = C.members.find(x => x.country === country);
    const bn = [];
    if (S.funds < 25) bn.push({ text: `INSUFFICIENT FUNDS // SHORT $${Math.max(0, Math.ceil(25 - S.funds))}M`, tone: 'bad' });
    return {
      area, act: 'diplo', kicker: `COALITION // MEMBERS // ${name}`, title: `COALITION SUPPORT // ${name}`, desc: 'Fund a support package for a coalition partner: morale and relations rise, keeping the government in the pact.',
      costs: [['TREASURY', '-$25M', 'warn']], eta: `${Nation.DIPLO_HOURS.support}H`,
      pv: [`RELATION ${r0(m ? m.relation : 0)} → ${Math.min(100, r0((m ? m.relation : 0) + 16))}`, `MORALE +6 IN ${name}`, 'COALITION COHESION UP', `ENVOY ETA ${Nation.DIPLO_HOURS.support}H`],
      bn, enabled: !bn.some(x => x.tone === 'bad'), holdLabel: 'HOLD TO AUTHORIZE // SUPPORT $25M',
      run: (S2) => ({ res: Nation.action(Game, 'diplo', { country, kind: 'support' }) }),
      receipt: () => `SUPPORT PACKAGE TO ${name} // -$25M`
    };
  }

  if (kind === 'diplo') {
    if (isMember) return null;
    const cfg = Nation.difficultyOf(S);
    const phase = (S.escalation && S.escalation.phase) || 1;
    const needInvite = Math.round(((phase >= 3) ? 50 : 60) * cfg.inviteNeed);
    const consentNeed = Math.round((cfg.consentRel || 55) * (phase >= 3 ? 0.9 : 1));
    const rel = r0(Nation.relationOf(S, country));
    const gate = Nation.consentOf(S, country);
    const aiSt = S.aiNations && S.aiNations.countries ? S.aiNations.countries[country] : null;
    const aidReq = !!(aiSt && aiSt.aid);
    const actions = ['grant', 'aid', 'intel', 'invite'];
    const action = actions.includes(r.action) ? r.action : (aidReq ? 'aid' : 'grant');
    const weight = Math.round(3 + pop * 0.36);
    const costs = [], pv = [], bn = [];
    let etaH = Nation.DIPLO_HOURS[action] || 6;
    if (action === 'grant') {
      costs.push(['TREASURY', '-$40M', 'warn']);
      pv.push(`RELATION ${rel} → ${Math.min(100, rel + 18)}`, 'CONSENT & INVITE THRESHOLD CLOSER', `ENVOY ETA ${Nation.DIPLO_HOURS.grant}H`);
      if (S.funds < 40) bn.push({ text: `INSUFFICIENT FUNDS // SHORT $${Math.max(0, Math.ceil(40 - S.funds))}M`, tone: 'bad' });
    } else if (action === 'aid') {
      const hotN = S.cities.filter(c => c.country === country && c.infected > 4e-6 && !c.collapsed).length;
      const bump = 10 + (hotN ? 8 : 0);
      costs.push(['TREASURY', '-$30M', 'warn']);
      pv.push(`RELATION ${rel} → ${Math.min(100, rel + bump)}`, hotN ? '5% ACTIVE CASES TREATED IN TARGET' : 'NO REPORTED CASES // GOODWILL ONLY');
      if (aidReq) pv.push('AID REQUESTED // CONSENT GRANTED UNTIL STABLE');
      pv.push(`WHO AIRLIFT ETA ${Nation.DIPLO_HOURS.aid}H`);
      if (S.funds < 30) bn.push({ text: `INSUFFICIENT FUNDS // SHORT $${Math.max(0, Math.ceil(30 - S.funds))}M`, tone: 'bad' });
    } else if (action === 'intel') {
      costs.push(['TREASURY', '$0M', 'ok']);
      pv.push(`RELATION ${rel} → ${Math.min(100, rel + 6)}`, 'OUTBREAK DATA RELEASED', `COURIER ETA ${Nation.DIPLO_HOURS.intel}H`);
      if (C.lastIntel[country] === S.day) bn.push({ text: `INTEL SHARE ALREADY USED TODAY // NEXT AVAILABLE DAY ${S.day + 1}`, tone: 'bad' });
    } else {
      costs.push(['CLOUT', '-10', 'warn']);
      pv.push(`COALITION VOTE // NEED REL ${needInvite} (NOW ${rel})`, `IF ACCEPTED: DUES +$${weight}M/D`, 'IF ACCEPTED: OUTBREAK DATA SHARED', 'IF ACCEPTED: FOB & TROOP ACCESS', `ENVOY ETA ${Nation.DIPLO_HOURS.invite}H`);
      if (rel < needInvite) bn.push({ text: `RELATION BELOW INVITE THRESHOLD // NEED ${needInvite} // HAVE ${rel}`, tone: 'bad' });
      if (C.clout < 10) bn.push({ text: `INSUFFICIENT CLOUT // NEED 10 // HAVE ${r0(C.clout)}`, tone: 'bad' });
    }
    const labels = { grant: 'GRANT $40M', aid: 'AID $30M', intel: 'INTEL SHARE', invite: 'INVITE TO COALITION' };
    const titles = { grant: `DIPLOMATIC GRANT // ${name}`, aid: `MEDICAL AID AIRLIFT // ${name}`, intel: `INTELLIGENCE SHARE // ${name}`, invite: `COALITION INVITATION // ${name}` };
    const descs = {
      grant: 'Direct treasury grant delivered by envoy. Raises relations and moves the country toward consent and coalition membership.',
      aid: 'WHO medical aid airlift. Treats 5% of active cases in the target and raises relations; a nation that requested coalition aid grants consent while it stabilises.',
      intel: 'Share live outbreak intelligence. Releases foreign outbreak data and raises relations. One share per country per day.',
      invite: 'Invite the government to sign the global coalition pact. Members pay daily dues, share honest data and open their soil to your forces.'
    };
    return {
      area, act: 'diplo', kicker: `COALITION // DIPLOMACY // ${name}`, title: titles[action], desc: descs[action],
      costs, eta: `${etaH}H`, pv, bn,
      controls: selHTML('action', 'DIPLOMATIC INSTRUMENT', [['grant', labels.grant], ['aid', labels.aid + (aidReq ? ' // REQUESTED' : '')], ['intel', labels.intel], ['invite', labels.invite]], action),
      enabled: !bn.some(x => x.tone === 'bad'),
      holdLabel: action === 'intel' ? 'HOLD TO AUTHORIZE // INTEL SHARE' : action === 'invite' ? 'HOLD TO AUTHORIZE // SEND INVITATION' : action === 'aid' ? 'HOLD TO AUTHORIZE // AID $30M' : 'HOLD TO AUTHORIZE // GRANT $40M',
      run: (S2) => ({ res: Nation.action(Game, 'diplo', { country, kind: action }) }),
      receipt: () => `${labels[action]} > ${name} // ENVOY DISPATCHED`
    };
  }
  return null;
}

function buildReq(S, r) {
  if (!r || !r.key) return null;
  const p = String(r.key).split(':');
  let d = null;
  if (p[0] === 'f') d = reqForce(S, r, p);
  else if (p[0] === 'e') d = reqEco(S, r, p);
  else if (p[0] === 'g') d = reqGrid(S, r, p);
  else if (p[0] === 'c') d = reqCoal(S, r, p);
  if (d && !d.code) d.code = String(d.act || 'REQ').replace(/^(mil_|agency_|grid_|diplo)/, '').slice(0, 3).toUpperCase() || 'REQ';
  return d;
}

/* ── Requisition Dock (compact inspector) ────────────────────────── */

function dockHTML(S) {
  const d = buildReq(S, mem.req);
  const receiptOn = mem.receipt && performance.now() - mem.receipt.ts < 2900;
  if (!d) {
    // The requisition target can vanish after authorization (recall, hire, poach): keep the stamped receipt visible briefly.
    if (!receiptOn) return '';
    return `<div class="req-dock" data-req-key="receipt" data-state="receipt"><div class="req-body"><div class="req-receipt" data-tone="${mem.receipt.ok ? 'ok' : 'bad'}"><span>${esc(mem.receipt.text)}</span><em class="num">${esc(mem.receipt.sub || '')}</em></div></div></div>`;
  }
  const costs = (d.costs || []).map(([k, v, tone]) => `<span class="req-chip num" data-tone="${tone || 'warn'}">${esc(k)} <b>${esc(v)}</b></span>`).join('');
  const bn = (d.bn || []).filter(Boolean).map(x => `<div class="req-bnline num" data-tone="${x.tone || 'warn'}">${esc(x.text)}</div>`).join('');
  const pv = (d.pv || []).filter(Boolean).map(x => `<span class="req-pvchip num">${esc(x)}</span>`).join('');
  const qty = d.qty
    ? `<div class="req-qty"><span class="req-lbl num">QTY // ${esc(d.qty.unit || 'UNIT')}</span><button type="button" class="req-step num" data-req-qty="-1" ${d.qty.value <= 1 ? 'disabled' : ''} aria-label="Decrease quantity">−</button><b class="num">${d.qty.value}</b><button type="button" class="req-step num" data-req-qty="1" ${d.qty.value >= d.qty.max ? 'disabled' : ''} aria-label="Increase quantity">+</button><span class="req-lbl num">MAX ${d.qty.max}</span></div>`
    : '';
  const eta = d.eta ? `<span class="req-eta num">ETA ${esc(d.eta)}</span>` : '';
  return `<div class="req-dock" data-req-key="${esc(mem.req.key)}" data-state="${d.enabled ? 'ready' : 'blocked'}">
    <div class="req-head">
      <div class="req-head-t"><span class="req-kicker num">${esc(d.kicker)} // REQ ${esc(d.code || '--')}</span><b class="req-title">${esc(d.title)}</b></div>
      ${eta}
      <button class="req-close" type="button" data-req-close aria-label="Clear requisition" title="Clear">✕</button>
    </div>
    <div class="req-body">
      ${d.desc ? `<p class="req-desc">${esc(d.desc)}</p>` : ''}
      ${costs ? `<div class="req-costs">${costs}</div>` : ''}
      ${bn ? `<div class="req-bn">${bn}</div>` : ''}
      ${pv ? `<div class="req-pv">${pv}</div>` : ''}
      ${(d.controls || qty) ? `<div class="req-opts">${d.controls || ''}${qty}</div>` : ''}
      ${receiptOn ? `<div class="req-receipt" data-tone="${mem.receipt.ok ? 'ok' : 'bad'}"><span>${esc(mem.receipt.text)}</span><em class="num">${esc(mem.receipt.sub || '')}</em></div>` : ''}
    </div>
    <button class="req-hold" type="button" data-req-hold="1" ${d.enabled ? '' : 'disabled aria-disabled="true"'} aria-label="${esc(d.holdLabel)} — press and hold to authorize">
      <i class="req-hold-fill" aria-hidden="true"></i>
      <span class="req-hold-txt">${esc(d.holdLabel)}</span>
      <span class="req-hold-hint num">${d.enabled ? 'HOLD 0.6S' : 'LOCKED'}</span>
    </button>
  </div>`;
}

function paintDock() {
  if (!lastHost) return;
  const S = Game.state;
  const root = lastHost.querySelector('.hq-root');
  if (!root || !S) return;
  const old = root.querySelector('.req-dock');
  const html = dockHTML(S);
  if (!html) { if (old) old.remove(); lockShell(lastHost); return; }
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  const el = tmp.firstElementChild;
  if (el) { if (old) old.replaceWith(el); else root.appendChild(el); }
  lockShell(lastHost);
}

// The sheet lives inside .map-shell; browsers can scroll that hidden-overflow shell when a control inside
// the sheet receives focus, which clips the HQ header behind the top HUD. Keep the shell pinned at 0 while an HQ tab is open.
function lockShell(host) {
  const shell = host && host.closest ? host.closest('.map-shell') : null;
  if (!shell) return;
  if (shell.scrollTop) shell.scrollTop = 0;
  if (shell.scrollLeft) shell.scrollLeft = 0;
  if (!shell.__hqLocked) {
    shell.__hqLocked = true;
    shell.addEventListener('scroll', () => {
      if (currentTab && (shell.scrollTop || shell.scrollLeft)) { shell.scrollTop = 0; shell.scrollLeft = 0; }
    }, { passive: true });
  }
}

/* ── hold-to-confirm (press and hold ≈0.6 s) ─────────────────────── */

const HOLD_MS = 580;
let hold = { btn: null, timer: 0, sx: 0, sy: 0, pid: null, fired: false };

function cancelHold() {
  if (hold.timer) clearTimeout(hold.timer);
  if (hold.btn && hold.btn.classList) hold.btn.classList.remove('is-holding');
  hold = { btn: null, timer: 0, sx: 0, sy: 0, pid: null, fired: false };
}

function startHold(btn, x, y, pid) {
  if (!btn || btn.disabled) return;
  cancelHold();
  hold.btn = btn; hold.sx = x; hold.sy = y; hold.pid = pid != null ? pid : null;
  btn.classList.add('is-holding');
  hold.timer = setTimeout(() => {
    hold.timer = 0;
    if (!hold.btn) return;
    hold.fired = true;
    try { btn.classList.add('is-fired'); } catch (err) { /* element may be replaced */ }
    authorizeCurrent();
    hold = { btn: null, timer: 0, sx: 0, sy: 0, pid: null, fired: false };
  }, HOLD_MS);
}

function nextReqId(area) {
  const S = Game.state;
  const day = S ? String(S.day || 1).padStart(2, '0') : '01';
  reqSeq = (reqSeq + 1) % 1000;
  return `REQ-${(area || 'x').toUpperCase()}${day}-${String(reqSeq).padStart(3, '0')}`;
}

function authorizeCurrent() {
  const S = Game.state;
  if (!S || !S.nation || !mem.req) return;
  const d = buildReq(S, mem.req);
  if (!d) { cancelHold(); return; }
  if (!d.enabled) {
    play('lock');
    mem.receipt = { ok: false, text: 'REQ BLOCKED // RESOLVE BOTTLENECKS', sub: d.title, ts: performance.now() };
    paintDock();
    return;
  }
  let out = null;
  try { out = d.run(S); } catch (err) { out = { res: { ok: false, message: 'REQUISITION FAILED // UNEXPECTED ERROR', kind: 'warn' } }; }
  const res = out && out.res ? out.res : out;
  const made = out && out.made ? out.made : 0;
  const id = nextReqId(d.area);
  if (res && res.ok) {
    play('authorize');
    mem.receipt = { ok: true, id, text: `REQ LOGGED // ${id}`, sub: d.receipt ? d.receipt(res, made) : (res.message || d.title), ts: performance.now() };
    scheduleReceiptCleanup(mem.receipt.ts);
    if (hooks.afterAction) hooks.afterAction(res, d.act || 'req');
    forceRender();
  } else {
    play('lock');
    mem.receipt = { ok: false, text: `REQ REJECTED // ${(res && res.message) || 'UNKNOWN ERROR'}`, sub: d.title, ts: performance.now() };
    scheduleReceiptCleanup(mem.receipt.ts);
    if (hooks.flash) hooks.flash(res || { ok: false, message: 'REQUISITION REJECTED', kind: 'warn' });
    paintDock();
  }
}

/* ── render / live sync ──────────────────────────────────────────── */

const SUB_BODY = {
  forces: { bases: basesHTML, troops: troopsHTML, vehicles: vehiclesHTML, convoys: convoysHTML },
  economy: { charters: chartersHTML, hardware: hardwareHTML, staff: staffHTML, ledger: ledgerHTML },
  grids: { power: powerHTML, water: waterHTML, repairs: repairsHTML },
  coalition: { members: membersHTML, diplomacy: diplomacyHTML }
};
const RENDERERS = { economy: true, grids: true, coalition: true, forces: true };

function orderSig(S) {
  const M = S.military || {};
  const orders = (M.orders || []).map(o => `${o.kind}:${o.key}:${o.stateId}:${Math.floor(pctOf(o.startH, o.doneH, S.simHours) / 10)}`).join(',');
  const convoys = (M.convoys || []).map(c => `${c.id}:${c.toCityId}:${Math.floor(pctOf(c.departH, c.arriveH, S.simHours) / 10)}`).join(',');
  const diplo = (M.diplo || []).map(d => d.id).join(',');
  const dels = Nation.allAgencies(S).filter(a => a.chartered).map(a => `${a.id}:${(a.deliveries || []).map(d => d.item + ':' + Math.max(0, Math.ceil(d.arriveH - S.simHours))).join('+')}`).join(';');
  return [orders, convoys, diplo, dels].join('~');
}

function statesSig(S) {
  const list = statesOf(S);
  if (!list.length) return '';
  return list.map(st => st.id + ':' + Mil.TROOP_ORDER.map(k => st.staged.troops[k] || 0).join('.') + '|' + Mil.VEHICLE_ORDER.map(k => st.staged.vehicles[k] || 0).join('.') + '|' + Mil.FACILITY_ORDER.map(t => st.facilities[t] ? Math.round(st.facilities[t].hp / 5) : '-').join('')).join(';');
}

function reqSig() {
  const r = mem.req;
  if (!r) return '';
  return [r.key, r.qty || 1, r.action || '', r.mode || '', r.agency || '', r.branch || '', r.target || ''].join(',');
}

function sigOf(S, tab) {
  if (!S || !S.nation) return '';
  const N = S.nation, F = S.forces, G2 = S.grids, C = S.coalition;
  const fb = Math.floor(S.funds / 2);
  const common = [fb, Math.floor(S.simHours * 2), curSub(tab), orderSig(S), statesSig(S), curStateId(S), mem.sel.troopFilter, mem.sel.vehFilter, reqSig(), mem.receipt ? Math.round(mem.receipt.ts) : 0, aidRequestCount(S)].join('|');
  if (tab === 'forces') {
    return [common, F.stalled ? 1 : 0, F.readiness, r0(F.manpower / 5), r0(N.fuelStock), r0(N.equipmentStock), r1(F.fuelProd), r1(F.equipProd), r1(F.upkeep), ...Mil.TROOP_ORDER.map(k => F.units[k] || 0)].join('|');
  }
  if (tab === 'grids') {
    return [common, G2.power.thermal, G2.power.hydro, G2.power.nuclear, G2.power.diesel, G2.power.harden, G2.power.crews, r0(G2.power.stability), r0(G2.power.damage), G2.power.blackout ? 1 : 0, r0(G2.power.effectiveMW), r0(G2.power.capacityMW),
      G2.water.treatment, G2.water.desal, G2.water.pipeline, G2.water.chlorination, G2.water.harden, G2.water.crews, r0(G2.water.pressure), r0(G2.water.contamination), G2.water.crisis ? 1 : 0, r0(G2.water.effectiveML), r0(G2.water.capacityML), G2.water.demandML].join('|');
  }
  const phaseNow = Math.round((S.escalation && S.escalation.phase) || 0);
  const cfgNow = Nation.difficultyOf(S);
  const needNow = Math.round(((S.escalation && S.escalation.phase >= 3) ? 50 : 60) * cfgNow.inviteNeed);
  const agSig = Nation.allAgencies(S).map(a => `${a.id}:${a.chartered ? 1 : 0}:${a.items.labs || 0}${a.items.bsl || 0}${a.items.triage || 0}${a.items.coldchain || 0}:${r0((a.stock.ppe || 0) * 20)}:${(a.deliveries || []).length}:${(a.staff || []).map(p => p.id + p.role + (p.skill || 0) + (p.salary || 0)).join('+')}:${Nation.agencyMetrics(S, a).pct}`).join(';');
  const coalSig = [r0(C.clout), r0(C.cloutMax), phaseNow, needNow, Math.round((cfgNow.consentRel || 55) * ((S.escalation && S.escalation.phase >= 3) ? 0.9 : 1)), agSig,
    (C.talentPool || []).map(c => c.id + c.role + c.tier).join(','),
    C.custom.map(a => a.id + ':' + a.mandate + ':' + (a.foundedDay || '')).join(','),
    C.members.map(m => m.country + ':' + r0(m.relation)).join(','),
    S.countries.filter(c => c !== N.key && !C.members.some(m => m.country === c)).map(c => r0(Nation.relationOf(S, c))).join(',')].join('|');
  if (tab === 'economy') {
    return [common, coalSig, N.taxRate, N.interestRate, r1(N.gdp), r0(N.inflation * 2), r0(N.unemployment), r0(N.supplyIntegrity), r0(N.blackMarket), r0(N.foodReserve), N.creditRating, r0(N.net), r0(N.debtInterest), r0(N.gdpBase), ...Object.values(N.sectors), C.members.length, G2.power.blackout ? 1 : 0, G2.water.crisis ? 1 : 0, S.supply ? S.supply.closedPorts : 0, S.cities.filter(c => c.revolt).length].join('|');
  }
  if (tab === 'coalition') return [common, coalSig].join('|');
  return common;
}

export function isHqTab(tab) {
  return !!RENDERERS[tab];
}

function rootHTML(S, tab) {
  const sub = curSub(tab);
  const body = (SUB_BODY[tab] && SUB_BODY[tab][sub]) ? SUB_BODY[tab][sub](S) : '';
  return `<div class="hq-root hq-root-${tab}" data-sub="${sub}">${barHTML(tab, S)}${subtabsHTML(S, tab)}${qstripHTML(S, tab)}<div class="hq-scroll" data-hqtab="${tab}" data-hqsub="${sub}">${body}</div>${dockHTML(S)}</div>`;
}

function onScroll(e) {
  const sc = e.currentTarget;
  if (sc && sc.dataset && sc.dataset.hqtab) mem.scroll[sc.dataset.hqtab + ':' + sc.dataset.hqsub] = sc.scrollTop;
  lastScrollAt = performance.now();
}

function postRender(host, tab) {
  const S = Game.state;
  const sub = curSub(tab);
  const sc = host.querySelector('.hq-scroll');
  if (sc) {
    const k = tab + ':' + (sc.dataset.hqsub || sub);
    sc.scrollTop = mem.scroll[k] || 0;
    sc.addEventListener('scroll', onScroll, { passive: true });
  }
  const rail = host.querySelector('.hq-subtabs');
  if (rail) {
    rail.scrollLeft = mem.rail[tab] || 0;
    const on = rail.querySelector('[data-on="1"]');
    if (on) {
      const l = on.offsetLeft, r = l + on.offsetWidth;
      if (l < rail.scrollLeft) rail.scrollLeft = l;
      else if (r > rail.scrollLeft + rail.clientWidth) rail.scrollLeft = r - rail.clientWidth;
      mem.rail[tab] = rail.scrollLeft;
    }
    rail.addEventListener('scroll', () => { if (currentTab) mem.rail[currentTab] = rail.scrollLeft; }, { passive: true });
  }
  lockShell(host);
  if (S && S.nation) lastSig = sigOf(S, tab);
}

export function render(host, tab) {
  checkStateRef();
  const S = Game.state;
  if (!host || !RENDERERS[tab] || !S || !S.nation) return;
  cancelHold();
  currentTab = tab;
  lastHost = host;
  host.innerHTML = rootHTML(S, tab);
  postRender(host, tab);
}

export function sync(force = false) {
  if (!currentTab || !lastHost || !RENDERERS[currentTab]) return;
  checkStateRef();
  const S = Game.state;
  if (!S || !S.nation) return;
  if (!force) {
    const ae = document.activeElement;
    if (ae && ((ae.tagName === 'INPUT' && ae.type === 'range') || ae.tagName === 'SELECT')) return;
    if (isInteracting()) return;
  }
  const sig = sigOf(S, currentTab);
  if (!force && sig === lastSig) return;
  const sub = curSub(currentTab);
  const oldSc = lastHost.querySelector('.hq-scroll');
  if (oldSc && oldSc.dataset.hqsub === sub && currentTab) mem.scroll[currentTab + ':' + sub] = oldSc.scrollTop;
  const oldRail = lastHost.querySelector('.hq-subtabs');
  if (oldRail && currentTab) mem.rail[currentTab] = oldRail.scrollLeft;
  lastHost.innerHTML = rootHTML(S, currentTab);
  postRender(lastHost, currentTab);
}

export function reset() {
  cancelHold();
  currentTab = null;
  lastHost = null;
  lastSig = '';
}

function forceRender() {
  lastSig = '';
  sync(true);
}

/* ── input handlers ──────────────────────────────────────────────── */

let touchDown = false;
let lastTouchAt = 0;
let lastScrollAt = 0;
function isInteracting() {
  return touchDown || (performance.now() - Math.max(lastTouchAt, lastScrollAt) < 420);
}

function switchSub(S, sub) {
  const tab = currentTab;
  if (!tab || !TABS[tab] || !TABS[tab].subs.some(x => x.id === sub)) return;
  if (curSub(tab) === sub) return;
  play('select');
  cancelHold();
  const oldSc = lastHost ? lastHost.querySelector('.hq-scroll') : null;
  if (oldSc && oldSc.dataset.hqtab === tab) mem.scroll[tab + ':' + oldSc.dataset.hqsub] = oldSc.scrollTop;
  mem.sub[tab] = sub;
  mem.req = null;
  mem.receipt = null;
  forceRender();
}

export function handleClick(e) {
  const S = Game.state;
  if (!S || !S.nation) return false;
  const tg = e.target;
  if (!tg || !tg.closest) return false;
  // Hold-to-confirm buttons never authorize on a plain tap or click.
  if (tg.closest('[data-req-hold]')) return true;
  const closeBtn = tg.closest('[data-hq-close]');
  if (closeBtn) {
    play('click');
    cancelHold();
    if (typeof hooks.onClose === 'function') hooks.onClose();
    else hooks.onNav('map');
    return true;
  }
  const subBtn = tg.closest('[data-hq-sub]');
  if (subBtn) { switchSub(S, subBtn.dataset.hqSub); return true; }
  const filterBtn = tg.closest('[data-hq-filter]');
  if (filterBtn) {
    const grp = filterBtn.dataset.hqFilter;
    const val = filterBtn.dataset.value || 'ALL';
    if (grp === 'veh') mem.sel.vehFilter = val; else mem.sel.troopFilter = val;
    play('click');
    forceRender();
    return true;
  }
  const qtyBtn = tg.closest('[data-req-qty]');
  if (qtyBtn) {
    if (qtyBtn.disabled) return true;
    const d = buildReq(S, mem.req);
    if (!d || !d.qty) return true;
    const next = clamp((d.qty.value || 1) + Number(qtyBtn.dataset.reqQty), 1, Math.max(1, d.qty.max));
    mem.req.qty = next;
    mem.receipt = null;
    play('click');
    forceRender();
    return true;
  }
  const reqClose = tg.closest('[data-req-close]');
  if (reqClose) {
    cancelHold();
    mem.req = null;
    mem.receipt = null;
    play('click');
    forceRender();
    return true;
  }
  const reqBtn = tg.closest('[data-req]');
  if (reqBtn) {
    if (reqBtn.disabled) return true;
    const key = reqBtn.dataset.req;
    if (mem.req && mem.req.key === key) return true;
    cancelHold();
    mem.req = { key, qty: 1 };
    mem.receipt = null;
    play('select');
    forceRender();
    return true;
  }
  const nav = tg.closest('[data-hq-nav]');
  if (nav) {
    if (nav.disabled) return true;
    hooks.onNav(nav.dataset.hqNav);
    return true;
  }
  const cityBtn = tg.closest('[data-hq-city]');
  if (cityBtn) {
    hooks.onCity(cityBtn.dataset.hqCity);
    return true;
  }
  const btn = tg.closest('[data-hq]');
  if (!btn) return false;
  if (btn.disabled) return true;
  const act = btn.dataset.hq;
  let payload = {};
  if (act === 'sector') payload = { sector: btn.dataset.sector, delta: Number(btn.dataset.delta) };
  else if (act === 'bond') payload = {};
  const res = Nation.action(Game, act, payload);
  hooks.flash(res);
  if (res && res.ok) {
    lastSig = '';
    sync();
    hooks.afterAction(res, act);
  }
  return true;
}

export function handleInput(e) {
  const t = e.target;
  if (!t || t.tagName !== 'INPUT' || t.type !== 'range') return false;
  const S = Game.state;
  if (!S || !S.nation) return false;
  const N = S.nation;
  if (t.id === 'hqTax') {
    const v = clamp(Math.round(Number(t.value)), 0, 60);
    Nation.action(Game, 'policy', { taxRate: v });
    const out = document.getElementById('hqTaxVal');
    const note = document.getElementById('hqTaxNote');
    if (out) out.textContent = v + '%';
    if (note) {
      note.textContent = `REVENUE ${moneyM(N.taxRevenue)}/D // ${v > 30 ? 'HURTS GROWTH & MORALE' : 'STABLE'}`;
      note.dataset.tone = v > 40 ? 'bad' : v > 28 ? 'warn' : 'ok';
    }
    return true;
  }
  if (t.id === 'hqRate') {
    const v = clamp(Math.round(Number(t.value) * 2) / 2, 0, 15);
    Nation.action(Game, 'policy', { interestRate: v });
    const out = document.getElementById('hqRateVal');
    const note = document.getElementById('hqRateNote');
    if (out) out.textContent = v.toFixed(1) + '%';
    if (note) note.textContent = v > N.inflation + 3 ? 'TIGHT // SLOWS GROWTH' : v < N.inflation - 1 ? 'STIMULUS // FUELS INFLATION' : 'NEUTRAL // BALANCED';
    return true;
  }
  return false;
}

export function handleChange(e) {
  const t = e.target;
  if (!t) return false;
  if (t.tagName === 'SELECT') {
    touchDown = false; lastTouchAt = 0;
    if (t.dataset.reqSel) {
      if (!mem.req) return true;
      const field = t.dataset.reqSel;
      mem.req[field] = t.value;
      mem.req.qty = 1;
      mem.receipt = null;
      play('select');
      forceRender();
      const el = lastHost ? lastHost.querySelector(`[data-req-sel="${field}"]`) : null;
      if (el && typeof el.focus === 'function') { try { el.focus({ preventScroll: true }); } catch (err) { /* ignore */ } }
      return true;
    }
    if (t.dataset.hqPick === 'state') {
      mem.sel.stateId = t.value;
      mem.req = null;
      mem.receipt = null;
      play('select');
      forceRender();
      return true;
    }
    return false;
  }
  if (t.tagName === 'INPUT' && t.type === 'range') {
    if (t.id === 'hqTax' || t.id === 'hqRate') {
      hooks.onPolicyCommit();
      return true;
    }
  }
  return false;
}

/* ── window-level hold + touch listeners (installed once) ────────── */

if (typeof window !== 'undefined' && !window.__gc2HqHoldBound) {
  window.__gc2HqHoldBound = true;
  window.addEventListener('pointerdown', e => {
    const t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('.hq-root')) { touchDown = true; lastTouchAt = performance.now(); }
    const hb = t.closest('[data-req-hold]');
    if (hb && !hb.disabled) {
      startHold(hb, e.clientX, e.clientY, e.pointerId);
      if (e.pointerType === 'mouse') { try { e.preventDefault(); } catch (err) { /* ignore */ } }
    }
  }, true);
  window.addEventListener('pointermove', e => {
    if (!hold.btn) return;
    if (hold.pid != null && e.pointerId !== hold.pid) return;
    if (Math.abs(e.clientX - hold.sx) > 14 || Math.abs(e.clientY - hold.sy) > 14) cancelHold();
  }, true);
  const endPointer = e => {
    // Always release the sync deferral, even when the pointer is lifted outside the sheet.
    touchDown = false;
    lastTouchAt = performance.now();
    if (hold.btn) {
      if (hold.pid == null || e.pointerId == null || hold.pid === e.pointerId) cancelHold();
    }
  };
  window.addEventListener('pointerup', endPointer, true);
  window.addEventListener('pointercancel', e => { touchDown = false; lastTouchAt = performance.now(); cancelHold(); }, true);
  window.addEventListener('touchmove', e => {
    const t = e.target;
    if (t && t.closest && t.closest('.hq-root')) { lastTouchAt = performance.now(); }
  }, { capture: true, passive: true });
  window.addEventListener('keydown', e => {
    if (e.repeat) return;
    const t = e.target;
    if (!t || !t.closest) return;
    const hb = t.closest('[data-req-hold]');
    if (hb && !hb.disabled && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault();
      e.stopPropagation();
      startHold(hb, 0, 0, null);
    }
  }, true);
  window.addEventListener('keyup', e => {
    const t = e.target;
    if (!t || !t.closest) return;
    if (hold.btn && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); e.stopPropagation(); cancelHold(); touchDown = false; }
  }, true);
  window.addEventListener('blur', () => { touchDown = false; cancelHold(); });
}
