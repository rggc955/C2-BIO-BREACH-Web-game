// GLOBAL C2 // right-hand MILITARY COMMAND drawer: states, bases, branch training, vehicle manufacturing,
// convoys and diplomatic envoys. Renders into #milDrawer and routes orders through Nation.action().

import { Game } from './engine.js?v=bc36';
import * as Nation from './nation.js?v=bc36';
import * as Mil from './military.js?v=bc36';

const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const r0 = v => Math.round(v);
const money = v => (Math.abs(v) >= 1000 ? '$' + (v / 1000).toFixed(2) + 'B' : '$' + Math.round(v) + 'M');

const hooks = { flash: () => {}, afterAction: () => {}, onCity: () => {} };
export function configure(h) { Object.assign(hooks, h || {}); }

let drawer = null;
let pull = null;
let backdrop = null;
let downPt = null;
let openState = false;
let tab = 'states';
let selState = '';
let form = { branch: '', qty: 1, target: '' };
let lastSig = '';
// Touch / scroll stability. Never swap the drawer DOM while a finger is down, a tap is still resolving,
// or the list is coasting from a swipe: iOS Safari cancels a live swipe (and can snap it back to the top)
// when the scrolled node is replaced under the finger, and taps are lost if a button is swapped before click.
let lastTouchAt = -1e9;
let lastScrollAt = -1e9;
let touchDown = false;
let pendingSync = false;
let flushTimer = 0;
let touchX = null;
let touchY = null;
const INTERACT_HOLD_MS = 420;

export function isOpen() { return openState; }

export function init() {
  drawer = document.getElementById('milDrawer');
  pull = document.getElementById('milPullTab');
  backdrop = document.getElementById('milBackdrop');
  if (pull) {
    pull.addEventListener('click', () => toggle());
  }
  if (backdrop) {
    // Tap-outside to dismiss. A drag that starts on the backdrop (map drag) does not close the drawer.
    backdrop.addEventListener('pointerdown', e => { downPt = { x: e.clientX, y: e.clientY }; });
    backdrop.addEventListener('click', e => {
      if (downPt && (Math.abs(e.clientX - downPt.x) > 8 || Math.abs(e.clientY - downPt.y) > 8)) { downPt = null; return; }
      downPt = null;
      close();
    });
  }
  // Escape always dismisses the military drawer, even if focus is outside it.
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && openState) { e.preventDefault(); close(); }
  });
  if (drawer) {
    drawer.addEventListener('click', onClick);
    drawer.addEventListener('change', onChange);
    drawer.addEventListener('input', onChange);
    drawer.addEventListener('touchstart', onTouchStart, { passive: true });
    drawer.addEventListener('touchmove', onTouchMove, { passive: false });
    drawer.addEventListener('touchend', onInteractEnd, { passive: true });
    drawer.addEventListener('touchcancel', onInteractEnd, { passive: true });
    drawer.addEventListener('pointerdown', onPointerDown, { passive: true });
    drawer.addEventListener('pointerup', onInteractEnd, { passive: true });
    drawer.addEventListener('pointercancel', onInteractEnd, { passive: true });
    drawer.addEventListener('scroll', onDrawerScroll, { capture: true, passive: true });
  }
  // Release tracking lives on window so a finger or mouse button lifted outside the drawer never sticks.
  ['touchend', 'touchcancel', 'pointerup', 'pointercancel'].forEach(ev => window.addEventListener(ev, onInteractEnd, { capture: true, passive: true }));
  window.addEventListener('blur', () => { touchDown = false; touchX = null; touchY = null; if (pendingSync) scheduleFlush(); });
  window.addEventListener('resize', fitDrawer);
  window.addEventListener('orientationchange', () => setTimeout(fitDrawer, 120));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fitDrawer);
  fitDrawer();
  syncBackdrop();
  syncPull();
}

// Keeps the drawer strictly between the topbar and the bottom dock on every viewport
// (dynamic Safari toolbars, safe areas, rotation).
function fitDrawer() {
  if (!drawer) return;
  const topbar = document.querySelector('.topbar');
  const dock = document.querySelector('.dock');
  if (!topbar || !dock) return;
  const tb = topbar.getBoundingClientRect(), dk = dock.getBoundingClientRect();
  const top = Math.max(0, Math.round(tb.bottom));
  const bottom = Math.max(top + 160, Math.round(dk.top));
  drawer.style.top = top + 'px';
  drawer.style.height = (bottom - top) + 'px';
  drawer.style.maxHeight = (bottom - top) + 'px';
}

function syncBackdrop() {
  if (backdrop) backdrop.hidden = !openState;
}

export function reset() {
  openState = false;
  tab = 'states';
  selState = '';
  form = { branch: '', qty: 1, target: '' };
  lastSig = '';
  clearPending();
  touchDown = false;
  touchX = null; touchY = null;
  if (drawer) {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    drawer.innerHTML = '';
    drawer.style.top = '';
    drawer.style.height = '';
    drawer.style.maxHeight = '';
  }
  syncBackdrop();
  syncPull();
}

function syncPull() {
  if (!pull) return;
  const S = Game.state;
  const show = !!(S && S.started && !S.ended && S.role === 'c2');
  pull.hidden = !show;
  pull.classList.toggle('is-open', openState);
  const insp = document.getElementById('inspector');
  const sheet = document.getElementById('tabSheet');
  const covered = !!((insp && insp.classList.contains('is-open')) || (sheet && sheet.classList.contains('is-open')));
  pull.classList.toggle('is-covered', covered);
  pull.setAttribute('aria-expanded', openState ? 'true' : 'false');
  if (show && S.military) {
    const q = S.military.orders.length + S.military.convoys.length;
    pull.classList.toggle('has-activity', q > 0);
  }
}

export function open() {
  const S = Game.state;
  if (!S || !S.started || S.ended || S.role !== 'c2') return;
  Mil.ensure(S);
  openState = true;
  clearPending();
  touchDown = false;
  touchX = null; touchY = null;
  if (drawer) {
    fitDrawer();
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    if (!selState || !S.military.states[selState]) {
      const seat = Mil.stateOfCity(S, S.nation.seatCityId);
      const withBase = Object.values(S.military.states).find(st => st.country === S.nation.key && (st.facilities.police || st.facilities.armory || st.facilities.airbase));
      selState = (withBase || seat || Object.values(S.military.states)[0] || {}).id || '';
      form.target = '';
      form.branch = '';
    }
    render(true);
  }
  syncBackdrop();
  syncPull();
}

export function close() {
  openState = false;
  if (drawer) {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
  }
  syncBackdrop();
  syncPull();
}

export function toggle() { if (openState) close(); else open(); }

export function sync() {
  syncPull();
  if (!openState || !drawer) return;
  const S = Game.state;
  if (!S || !S.started || S.ended) { if (pull) pull.hidden = true; return; }
  const sig = sigOf(S);
  if (sig === lastSig) { pendingSync = false; return; }
  const ae = document.activeElement;
  if (ae && drawer.contains(ae) && (ae.tagName === 'SELECT' || ae.tagName === 'INPUT')) { pendingSync = true; scheduleFlush(); return; }
  if (isInteracting(performance.now())) { pendingSync = true; scheduleFlush(); return; }
  pendingSync = false;
  render(false);
}

function isInteracting(now) {
  return touchDown || (now - lastTouchAt) < INTERACT_HOLD_MS || (now - lastScrollAt) < INTERACT_HOLD_MS;
}

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = 0;
    if (pendingSync) sync();
  }, INTERACT_HOLD_MS + 40);
}

function clearPending() {
  pendingSync = false;
  if (flushTimer) { clearTimeout(flushTimer); flushTimer = 0; }
}

/* ── rendering ────────────────────────────────────────────────────── */

function sigOf(S) {
  const M = S.military;
  if (!M) return '';
  const st = Mil.stateOf(S, selState);
  const own = st ? st.staged : null;
  const g = M.convoys.map(c => `${c.id}:${Math.floor(progress(c, S.simHours) * 50)}`).join(',');
  const o = M.orders.map(x => `${x.id}:${Math.floor(progress(x, S.simHours) * 50)}`).join(',');
  const d = M.diplo.map(x => `${x.id}:${Math.floor(progress(x, S.simHours) * 20)}`).join(',');
  const gar = Object.entries(M.garrison).map(([k, v]) => `${k}:${Mil.TROOP_ORDER.reduce((a, t) => a + (v.troops[t] || 0), 0)}`).join(',');
  const fac = Object.values(M.states).map(x => `${x.id}:${['police', 'armory', 'airbase'].map(t => x.facilities[t] ? Math.round(x.facilities[t].hp / 10) : '-').join('')}`).join(';');
  return [Math.round(S.funds / 3), Math.round(S.forces.manpower / 4), selState, tab, form.branch, form.qty, form.target,
    own ? Mil.TROOP_ORDER.map(k => own.troops[k]).join('.') + '|' + Mil.VEHICLE_ORDER.map(k => own.vehicles[k]).join('.') : '',
    g, o, d, gar, fac].join('~');
}

function progress(o, h) {
  const a = o.startH != null ? o.startH : o.departH;
  const b = o.doneH != null ? o.doneH : o.arriveH;
  const span = Math.max(0.001, (b || 0) - (a || 0));
  return clamp(((h || 0) - (a || 0)) / span, 0, 1);
}

function bar(pct, tone = 'ok') {
  return `<span class="mil-bar" data-tone="${tone}"><i style="width:${(clamp(pct, 0, 1) * 100).toFixed(1)}%"></i></span>`;
}

function kpi(label, value, sub = '', tone = '') {
  return `<div class="mil-kpi"${tone ? ` data-tone="${tone}"` : ''}><span class="k">${label}</span><b class="v num">${value}</b>${sub ? `<span class="s num">${sub}</span>` : ''}</div>`;
}

function facilityCode(st, t) {
  const f = st.facilities[t];
  if (!f) return `<i class="mil-fac-chip" data-on="0" title="${esc(Mil.FACILITIES[t].short)} // NOT BUILT">${Mil.FACILITIES[t].code}</i>`;
  const dmg = f.hp < 60;
  return `<i class="mil-fac-chip" data-on="1"${dmg ? ' data-dmg="1"' : ''} title="${esc(Mil.FACILITIES[t].short)} // INTEGRITY ${Math.round(f.hp)}%">${Mil.FACILITIES[t].code}</i>`;
}

function targetsFor(S) {
  const N = S.nation;
  const own = [], foreign = [];
  for (const c of S.cities) (c.country === N.key ? own : foreign).push(c);
  own.sort((a, b) => (b.pop || 0) - (a.pop || 0));
  foreign.sort((a, b) => (b.pop || 0) - (a.pop || 0));
  return { own, foreign };
}

function stateOpsHTML(S) {
  const M = S.military, N = S.nation;
  const states = Object.values(M.states).filter(st => st.country === N.key);
  const st = Mil.stateOf(S, selState) || states[0];
  if (st && st.id !== selState) selState = st.id;
  const rows = states.map(x => {
    const troops = Mil.TROOP_ORDER.reduce((a, k) => a + (x.staged.troops[k] || 0), 0);
    const veh = Mil.VEHICLE_ORDER.reduce((a, k) => a + (x.staged.vehicles[k] || 0), 0);
    const building = M.orders.some(o => o.kind === 'facility' && o.stateId === x.id);
    return `<button class="mil-state ${x.id === selState ? 'is-sel' : ''}" type="button" data-mil-state="${esc(x.id)}">
      <span class="mil-state-top"><b>${esc(x.name.toUpperCase())}</b><span class="num">${x.cities.length} CITIES</span></span>
      <span class="mil-state-facs">${['police', 'armory', 'airbase'].map(t => facilityCode(x, t)).join('')}${building ? '<em class="num">BUILD</em>' : ''}</span>
      <span class="mil-state-meta num">STAGED T${troops} // V${veh}${x.cities.length ? ' // ' + esc(Mil.cityName(S, x.cities[0]).toUpperCase()) : ''}</span>
    </button>`;
  }).join('');

  if (!st) return `<div class="mil-empty">NO STATES AVAILABLE</div>`;
  const cap = Mil.stateCapacity(S, st);

  const facRows = Mil.FACILITY_ORDER.map(t => {
    const def = Mil.FACILITIES[t];
    const f = st.facilities[t];
    const order = M.orders.find(o => o.kind === 'facility' && o.stateId === st.id && o.key === t);
    if (f) {
      const pct = Math.round(f.hp);
      return `<div class="mil-fac" data-on="1" data-tone="${f.hp < 50 ? 'bad' : f.hp < 80 ? 'warn' : 'ok'}">
        <span class="mil-fac-code">${def.code}</span>
        <div class="mil-fac-main"><b>${esc(def.short)}</b><span class="mil-line num">INTEGRITY ${pct}% // ${def.troopSlots} TROOP SLOTS / ${def.vehicleBays} BAYS // UPKEEP ${money(def.upkeep)}/D</span>${bar(f.hp / 100, f.hp < 50 ? 'bad' : 'ok')}</div>
        <span class="mil-tag" data-tone="${f.hp < 50 ? 'bad' : 'ok'}">ONLINE</span>
      </div>`;
    }
    if (order) {
      const p = progress(order, S.simHours);
      return `<div class="mil-fac" data-on="0">
        <span class="mil-fac-code">${def.code}</span>
        <div class="mil-fac-main"><b>${esc(def.short)} // UNDER CONSTRUCTION</b><span class="mil-line num">${Math.round(p * 100)}% // ETA ${Mil.etaText(Math.max(0, order.doneH - S.simHours))} // -${money(order.cost)}</span>${bar(p, 'warn')}</div>
        <span class="mil-tag" data-tone="warn">BUILDING</span>
      </div>`;
    }
    const short = S.funds < def.cost;
    return `<div class="mil-fac" data-on="0">
      <span class="mil-fac-code">${def.code}</span>
      <div class="mil-fac-main"><b>${esc(def.name)}</b><span class="mil-line num">${def.troopSlots} TROOP SLOTS / ${def.vehicleBays} BAYS // UPKEEP ${money(def.upkeep)}/D</span><span class="mil-desc">${esc(def.desc)}</span></div>
      <button class="mil-btn ${short ? 'is-short' : 'mil-btn-amber'}" type="button" data-mil="facility" data-type="${t}" ${short ? 'disabled' : ''}>BUILD // ${money(def.cost)} // ${def.hours}H</button>
    </div>`;
  }).join('');

  const builtFac = t => st.facilities[t] && st.facilities[t].hp > 0;
  const troopRows = Mil.TROOPS.map(def => {
    const facOk = builtFac(def.facility);
    const staged = st.staged.troops[def.key] || 0;
    const pending = M.orders.filter(o => o.kind === 'troop' && o.key === def.key).length;
    const total = (S.forces.units[def.key] || 0) + pending;
    const maxed = total >= def.max;
    const short = S.funds < def.cost || S.forces.manpower < def.men;
    const fac = Mil.FACILITIES[def.facility];
    const btn = !facOk
      ? `<span class="mil-lock num">${fac.code} REQUIRED</span>`
      : maxed ? `<span class="mil-tag" data-tone="ok">MAX ${def.max}</span>`
        : `<button class="mil-btn ${short ? 'is-short' : 'mil-btn-green'}" type="button" data-mil="train" data-branch="${def.key}" ${short ? 'disabled' : ''}>TRAIN // ${money(def.cost)} // ${def.hours}H</button>`;
    return `<div class="mil-unit" data-tone="${staged ? 'ok' : 'steel'}">
      <span class="mil-unit-code">${def.code}</span>
      <div class="mil-unit-main">
        <div class="mil-unit-top"><b>${esc(def.name)}</b><span class="mil-unit-role num">${esc(def.role)}</span></div>
        <span class="mil-line num">${def.men} TROOPS/SQUAD // ${money(def.cost)} TRAINING // ${def.hours}H</span>
        <span class="mil-pros num">+ ${esc(def.benefit)}</span>
        <span class="mil-cons num">- ${esc(def.weakness)}</span>
      </div>
      <div class="mil-unit-side">
        <span class="mil-count num">${staged} STAGED</span>
        <span class="mil-count-sub num">${total}/${def.max} ACTIVE${pending ? ` // +${pending} TRAINING` : ''}</span>
        ${btn}
      </div>
    </div>`;
  }).join('');

  const vehRows = Mil.VEHICLES.map(def => {
    const facOk = builtFac(def.facility);
    const staged = st.staged.vehicles[def.key] || 0;
    const pending = M.orders.filter(o => o.kind === 'vehicle' && o.stateId === st.id && o.key === def.key).length;
    const short = S.funds < def.cost;
    const fac = Mil.FACILITIES[def.facility];
    const btn = !facOk
      ? `<span class="mil-lock num">${fac.code} REQUIRED</span>`
      : `<button class="mil-btn ${short ? 'is-short' : 'mil-btn-green'}" type="button" data-mil="vehicle" data-vehicle="${def.key}" ${short ? 'disabled' : ''}>BUILD // ${money(def.cost)} // ${def.hours}H</button>`;
    return `<div class="mil-unit mil-veh" data-tone="${staged ? 'ok' : 'steel'}">
      <span class="mil-unit-code">${def.code}</span>
      <div class="mil-unit-main">
        <div class="mil-unit-top"><b>${esc(def.name)}</b><span class="mil-unit-role num">${def.seats > 0 ? def.seats + ' SEATS' : 'STRIKE'}</span></div>
        <span class="mil-line num">${def.speedKmH} KM/H // FUEL ${def.fuelPer100}/100KM${def.intl ? ' // INTL AIRLIFT' : ''}${def.air ? ' // AIR' : ''}</span>
        <span class="mil-desc">${esc(def.desc)}</span>
      </div>
      <div class="mil-unit-side">
        <span class="mil-count num">${staged} READY</span>
        <span class="mil-count-sub num">${pending ? `+${pending} BUILDING` : 'IN MOTOR POOL'}</span>
        ${btn}
      </div>
    </div>`;
  }).join('');

  // Dispatch form
  const tg = targetsFor(S);
  if (!form.target || !S.byId.has(form.target)) form.target = S.nation.seatCityId;
  const targetCity = S.byId.get(form.target);
  const foreign = targetCity && targetCity.country !== N.key;
  const stagedBranches = Mil.TROOP_ORDER.filter(k => (st.staged.troops[k] || 0) > 0);
  if (!form.branch || !(st.staged.troops[form.branch] > 0)) form.branch = stagedBranches[0] || '';
  const maxQty = form.branch ? (st.staged.troops[form.branch] || 0) : 0;
  const qty = clamp(Math.floor(Number(form.qty) || 1), 1, Math.max(1, maxQty));
  let planLine = 'NO TROOPS STAGED // TRAIN A SQUAD ABOVE';
  let dispatchOk = false;
  const originId = Mil.dispatchOrigin(S, st, targetCity ? targetCity.id : '');
  const originCity = S.byId.get(originId);
  if (form.branch && targetCity) {
    const plan = Mil.planVehicles(st, form.branch, qty, foreign);
    const eta = Mil.transitHours(S, originCity, targetCity, plan.vehicles);
    planLine = `${qty} SQUAD${qty > 1 ? 'S' : ''} // ${plan.need} TROOPS // ${plan.ok ? `${plan.seats} SEATS LOADED` : `${plan.seats}/${plan.need} SEATS`} // ETA ${Mil.etaText(eta.hours)} // ${eta.distKm} KM${foreign ? ' // INTL AIRLIFT' : ''}`;
    dispatchOk = plan.ok;
  }
  const branchOpts = stagedBranches.map(k => {
    const d = Mil.troopDef(k);
    return `<option value="${k}" ${k === form.branch ? 'selected' : ''}>${esc(d.short)} // ${st.staged.troops[k]} STAGED // ${d.men} TROOPS/SQUAD</option>`;
  }).join('');
  const targetOpts = (arr, label) => arr.map(c => `<option value="${esc(c.id)}" ${c.id === form.target ? 'selected' : ''}>${esc(c.name.toUpperCase())} // ${esc(c.country.toUpperCase())}</option>`).join('');
  const dispatchBlock = `<div class="mil-dispatch">
    <div class="mil-sec-head"><span>STEP 4 // DISPATCH &amp; TRANSIT</span><span class="num">STAGED AT ${esc(Mil.cityName(S, originId).toUpperCase())}</span></div>
    <div class="mil-dispatch-grid">
      <label class="mil-field"><span>LOAD BRANCH</span>
        <select id="milBranch" class="mil-select" ${stagedBranches.length ? '' : 'disabled'}>${branchOpts || '<option value="">NO STAGED TROOPS</option>'}</select>
      </label>
      <label class="mil-field mil-field-qty"><span>SQUADS</span>
        <input id="milQty" class="mil-input num" type="number" min="1" max="${Math.max(1, maxQty)}" value="${qty}" ${stagedBranches.length ? '' : 'disabled'}>
      </label>
      <label class="mil-field mil-field-target"><span>TARGET CITY</span>
        <select id="milTarget" class="mil-select">
          <optgroup label="DOMESTIC">${targetOpts(tg.own)}</optgroup>
          <optgroup label="FOREIGN // C-130 REQUIRED">${targetOpts(tg.foreign)}</optgroup>
        </select>
      </label>
    </div>
    <div class="mil-plan num" data-tone="${dispatchOk ? 'ok' : 'warn'}">${esc(planLine)}</div>
    <button class="mil-btn mil-btn-dispatch" type="button" data-mil="dispatch" ${dispatchOk ? '' : 'disabled'}>DISPATCH CONVOY / SORTIE</button>
  </div>`;

  return `<div class="mil-states-layout">
    <div class="mil-state-list">${rows}</div>
    <div class="mil-state-detail">
      <div class="mil-detail-head">
        <div><span class="mil-kicker">SELECTED STATE / PROVINCE</span><h4>${esc(st.name.toUpperCase())} <em>// ${esc(N.short)}</em></h4></div>
        <span class="mil-cap num">SLOTS ${cap.usedSlots}/${cap.slots || 0} // BAYS ${cap.usedBays}/${cap.bays || 0}</span>
      </div>
      <div class="mil-sec-head"><span>STEP 1 // BASES &amp; FACILITIES</span><span class="num">UPKEEP ${money(Mil.facilityUpkeep(S))}/D</span></div>
      <div class="mil-facs">${facRows}</div>
      <div class="mil-sec-head"><span>STEP 2 // TRAIN TROOPS BY BRANCH</span><span class="num">MANPOWER ${r0(S.forces.manpower)}K</span></div>
      <div class="mil-units">${troopRows}</div>
      <div class="mil-sec-head"><span>STEP 3 // MANUFACTURE VEHICLES &amp; LOGISTICS</span><span class="num">FUEL STOCK ${r0(N.fuelStock)} // EQUIP ${r0(N.equipmentStock)}</span></div>
      <div class="mil-units">${vehRows}</div>
      ${dispatchBlock}
    </div>
  </div>`;
}

function queueHTML(S) {
  const M = S.military;
  const orders = M.orders.slice().sort((a, b) => a.doneH - b.doneH);
  const orderRows = orders.map(o => {
    const st = Mil.stateOf(S, o.stateId);
    const p = progress(o, S.simHours);
    const label = o.kind === 'facility' ? `BASE // ${o.name}` : o.kind === 'troop' ? `TRAINING // ${o.name}` : `MANUFACTURING // ${o.name}`;
    const tone = o.kind === 'facility' ? 'amber' : 'ok';
    return `<div class="mil-qrow" data-tone="${tone}">
      <div class="mil-qtop"><b>${esc(label)}</b><span class="num">${Math.round(p * 100)}% // ETA ${Mil.etaText(Math.max(0, o.doneH - S.simHours))}</span></div>
      <span class="mil-line num">STAGING ${esc(st ? st.name.toUpperCase() : '--')} // COST ${money(o.cost)} // ${o.kind === 'troop' ? `-${o.men}K MANPOWER` : o.kind === 'facility' ? 'CONSTRUCTION CREW' : 'MOTOR POOL'}</span>
      ${bar(p, tone)}
    </div>`;
  }).join('');
  const envoys = (M.diplo || []).map(d => {
    const p = progress(d, S.simHours);
    const label = Nation.DIPLO_LABEL[d.kind] || d.kind.toUpperCase();
    return `<div class="mil-qrow" data-tone="steel">
      <div class="mil-qtop"><b>ENVOY // ${esc(label)} &gt; ${esc(d.country.toUpperCase())}</b><span class="num">${Math.round(p * 100)}% // ENACT IN ${Mil.etaText(Math.max(0, d.doneH - S.simHours))}</span></div>
      <span class="mil-line num">ENVOY STATUS // IN TRANSIT // STAGE ${esc(S.nation.capital)} &gt; ${esc(d.country.toUpperCase())}</span>
      ${bar(p, 'steel')}
    </div>`;
  }).join('');
  const body = (orderRows + envoys) || '<div class="mil-empty">BUILD QUEUE EMPTY // NO BASES, SQUADS, VEHICLES OR ENVOYS IN PRODUCTION</div>';
  return `<div class="mil-pane">
    <div class="mil-sec-head"><span>BUILD / TRAINING / ENVOY QUEUE</span><span class="num">${orders.length} ORDERS // ${(M.diplo || []).length} ENVOYS</span></div>
    ${body}
  </div>`;
}

function transitHTML(S) {
  const M = S.military;
  const convoyRows = M.convoys.map(cv => {
    const p = progress(cv, S.simHours);
    const from = Mil.cityName(S, cv.fromCityId), to = Mil.cityName(S, cv.toCityId);
    const vtxt = (cv.vehicles || []).map(v => `${v.count}× ${Mil.vehicleDef(v.key) ? Mil.vehicleDef(v.key).short : v.key}`).join(' + ');
    return `<div class="mil-qrow" data-tone="${cv.foreign ? 'amber' : 'ok'}">
      <div class="mil-qtop"><b>${esc(cv.mode)} // ${esc(from.toUpperCase())} &gt; ${esc(to.toUpperCase())}</b><span class="num">${Math.round(p * 100)}% // ETA ${Mil.etaText(Math.max(0, cv.arriveH - S.simHours))}</span></div>
      <span class="mil-line num">${esc(cv.label)} // ${cv.personnel} TROOPS // ${esc(vtxt)} // ${cv.distKm} KM // FUEL ${cv.fuel}</span>
      ${bar(p, cv.foreign ? 'amber' : 'ok')}
    </div>`;
  }).join('');

  const gRows = Object.entries(M.garrison).filter(([, g]) =>
    Mil.TROOP_ORDER.some(k => (g.troops[k] || 0) > 0) || Mil.VEHICLE_ORDER.some(k => (g.vehicles[k] || 0) > 0)
  ).map(([cid, g]) => {
    const tTxt = Mil.TROOP_ORDER.filter(k => (g.troops[k] || 0) > 0).map(k => `${Mil.troopDef(k).short} ×${g.troops[k]}`).join(' // ');
    const vTxt = Mil.VEHICLE_ORDER.filter(k => (g.vehicles[k] || 0) > 0).map(k => `${Mil.vehicleDef(k).short} ×${g.vehicles[k]}`).join(' // ');
    const city = S.byId.get(cid);
    return `<button class="mil-garrison" type="button" data-mil-goto="${esc(cid)}">
      <span class="mil-garrison-top"><b>${esc(city ? city.name.toUpperCase() : cid.toUpperCase())}</b><span class="num">${city ? esc(city.country.toUpperCase()) : ''} // OPEN CITY FEED</span></span>
      <span class="mil-line num">TROOPS // ${esc(tTxt || 'NONE')}${vTxt ? ` // VEHICLES // ${esc(vTxt)}` : ''}</span>
    </button>`;
  }).join('');

  const envoys = (M.diplo || []).map(d => {
    const p = progress(d, S.simHours);
    return `<div class="mil-qrow" data-tone="steel">
      <div class="mil-qtop"><b>ENVOY ${esc((Nation.DIPLO_LABEL[d.kind] || d.kind).toUpperCase())} &gt; ${esc(d.country.toUpperCase())}</b><span class="num">ENACT IN ${Mil.etaText(Math.max(0, d.doneH - S.simHours))}</span></div>
      <span class="mil-line num">STATUS // IN TRANSIT // ${Math.round(p * 100)}% COMPLETE</span>
      ${bar(p, 'steel')}
    </div>`;
  }).join('');

  return `<div class="mil-pane">
    <div class="mil-sec-head"><span>ACTIVE CONVOYS &amp; AIRLIFT</span><span class="num">${M.convoys.length} EN ROUTE</span></div>
    ${convoyRows || '<div class="mil-empty">NO CONVOYS EN ROUTE // STAGE TROOPS + VEHICLES IN A STATE AND DISPATCH</div>'}
    <div class="mil-sec-head"><span>DIPLOMATIC ENVOYS</span><span class="num">${(M.diplo || []).length} IN TRANSIT</span></div>
    ${envoys || '<div class="mil-empty">NO ENVOYS IN TRANSIT // GRANT, AID, INTEL AND INVITES RUN ON ENACTMENT TIMERS</div>'}
    <div class="mil-sec-head"><span>DEPLOYED GARRISONS</span><span class="num">ON STATION</span></div>
    ${gRows || '<div class="mil-empty">NO GARRISONS ON STATION // ARRIVED CONVOYS APPEAR HERE AND IN THE CITY LIVE FEED</div>'}
  </div>`;
}

// resetScroll: true only for a fresh open or a tab switch. Every other render (world updates, state
// select, build/train/vehicle/dispatch orders) keeps the list exactly where the player left it.
function render(resetScroll = false) {
  if (!drawer) return;
  const S = Game.state;
  if (!S || !S.nation || !S.military) return;
  const N = S.nation, F = S.forces;
  const M = Mil.ensure(S);
  const sum = Mil.summary(S);
  const activeTab = tab;
  const body = activeTab === 'states' ? stateOpsHTML(S) : activeTab === 'queue' ? queueHTML(S) : transitHTML(S);
  const scrollEl = drawer.querySelector('.mil-scroll');
  const stateEl = drawer.querySelector('.mil-state-list');
  const prevScroll = scrollEl ? { top: scrollEl.scrollTop, stateTop: stateEl ? stateEl.scrollTop : 0, stateLeft: stateEl ? stateEl.scrollLeft : 0 } : null;
  drawer.innerHTML = `
    <button class="mil-collapse" type="button" data-mil-close aria-label="Collapse military command drawer" title="Collapse drawer (Esc)">
      <span class="mil-collapse-glyph" aria-hidden="true">|&lt;</span>
      <span class="mil-collapse-text">COLLAPSE // FORCES</span>
    </button>
    <div class="mil-head">
      <div class="mil-head-main">
        <span class="mil-kicker">MILITARY // C2 FORCES</span>
        <h3>${esc(N.name.toUpperCase())} <em class="num">// ${esc(N.short)}</em></h3>
      </div>
      <button class="mil-close" type="button" data-mil-close aria-label="Close military command drawer" title="Close (Esc)">
        <svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>
        <span>CLOSE</span>
      </button>
    </div>
    <div class="mil-kpis">
      ${kpi('MANPOWER', r0(F.manpower) + 'K', 'RECRUIT POOL', F.manpower < 30 ? 'warn' : 'steel')}
      ${kpi('TREASURY', money(S.funds), `UPKEEP ${money(sum.upkeep + (F.upkeep || 0))}/D`, S.funds < 40 ? 'warn' : 'info')}
      ${kpi('BASES BUILT', String(sum.bases), `${sum.states.filter(x => x.state.country === N.key).length} STATES`, 'steel')}
      ${kpi('AVAILABLE TROOPS', String(sum.stagedTroops), `SQUADS STAGED // ${sum.deployedTroops} DEPLOYED`, sum.stagedTroops ? 'ok' : 'steel')}
      ${kpi('AVAILABLE VEHICLES', String(sum.stagedVehicles), `READY // ${sum.deployedVehicles} ON STATION`, sum.stagedVehicles ? 'ok' : 'steel')}
      ${kpi('IN TRANSIT', String(sum.convoys), `${sum.orders} IN QUEUE // ${sum.convoyTroops} TROOPS`, sum.convoys ? 'warn' : 'steel')}
    </div>
    <div class="mil-status num" data-stalled="${F.stalled ? '1' : '0'}">
      <span>READINESS <b>${esc(F.readiness)}</b></span>
      <span>FUEL <b>${r0(N.fuelStock)}</b> // BURN ${(F.fuelUse || 0).toFixed(1)}/D</span>
      <span>EQUIP <b>${r0(N.equipmentStock)}</b> // BURN ${(F.equipUse || 0).toFixed(1)}/D</span>
    </div>
    <div class="mil-tabs" role="tablist" aria-label="Military command sections">
      <button class="mil-tab ${activeTab === 'states' ? 'is-active' : ''}" type="button" data-mil-tab="states" role="tab" aria-selected="${activeTab === 'states'}">STATE OPS</button>
      <button class="mil-tab ${activeTab === 'queue' ? 'is-active' : ''}" type="button" data-mil-tab="queue" role="tab" aria-selected="${activeTab === 'queue'}">QUEUE <i class="num">${sum.orders + (M.diplo || []).length}</i></button>
      <button class="mil-tab ${activeTab === 'transit' ? 'is-active' : ''}" type="button" data-mil-tab="transit" role="tab" aria-selected="${activeTab === 'transit'}">TRANSIT <i class="num">${sum.convoys}</i></button>
    </div>
    <div class="mil-scroll">${body}</div>`;
  if (!resetScroll && prevScroll) {
    const sc = drawer.querySelector('.mil-scroll');
    if (sc) sc.scrollTop = prevScroll.top;
    const sl = drawer.querySelector('.mil-state-list');
    if (sl) { sl.scrollTop = prevScroll.stateTop; sl.scrollLeft = prevScroll.stateLeft; }
  }
  lastSig = sigOf(S);
}

/* ── events ───────────────────────────────────────────────────────── */

function onClick(e) {
  const S = Game.state;
  if (!S || !S.military) return;
  if (e.target.closest('[data-mil-close]')) { close(); return; }
  const tabBtn = e.target.closest('[data-mil-tab]');
  if (tabBtn) { tab = tabBtn.dataset.milTab; form = { ...form }; render(true); return; }
  const stBtn = e.target.closest('[data-mil-state]');
  if (stBtn) {
    const fromStrip = !!stBtn.closest('.mil-state-list');
    selState = stBtn.dataset.milState;
    form.target = '';
    form.branch = '';
    render(false);
    if (fromStrip) {
      // Mobile state strip scrolls sideways only: slide the tapped state into the strip without
      // moving the outer build list (scrollIntoView would jump the whole drawer back to the top).
      // Runs after render, so measure the fresh nodes (the tapped button is now detached).
      const strip = drawer.querySelector('.mil-state-list');
      const sel = drawer.querySelector(`[data-mil-state="${selState}"]`);
      if (strip && sel && strip.scrollWidth > strip.clientWidth + 1) {
        const sr = strip.getBoundingClientRect(), br = sel.getBoundingClientRect();
        if (br.left < sr.left) strip.scrollLeft -= (sr.left - br.left) + 6;
        else if (br.right > sr.right) strip.scrollLeft += (br.right - sr.right) + 6;
      }
    }
    return;
  }
  const goto = e.target.closest('[data-mil-goto]');
  if (goto) { hooks.onCity(goto.dataset.milGoto); return; }
  const btn = e.target.closest('[data-mil]');
  if (!btn || btn.disabled) return;
  const kind = btn.dataset.mil;
  let res = null;
  if (kind === 'facility') res = Nation.action(Game, 'mil_facility', { state: selState, type: btn.dataset.type });
  else if (kind === 'train') res = Nation.action(Game, 'mil_train', { state: selState, branch: btn.dataset.branch });
  else if (kind === 'vehicle') res = Nation.action(Game, 'mil_vehicle', { state: selState, vehicle: btn.dataset.vehicle });
  else if (kind === 'dispatch') {
    const targetEl = drawer.querySelector('#milTarget');
    const branchEl = drawer.querySelector('#milBranch');
    const qtyEl = drawer.querySelector('#milQty');
    if (targetEl) form.target = targetEl.value;
    if (branchEl) form.branch = branchEl.value;
    if (qtyEl) form.qty = Number(qtyEl.value);
    res = Nation.action(Game, 'mil_dispatch', { state: selState, city: form.target, branch: form.branch, qty: Math.floor(Number(form.qty) || 1) });
    if (res && res.ok) form.qty = 1;
  }
  if (res) {
    hooks.flash(res);
    if (res.ok) {
      lastSig = '';
      hooks.afterAction(res, 'mil_' + kind);
      render(false);
    }
  }
}

/* ── touch + scroll handling (iOS Safari) ─────────────────────────── */

function onTouchStart(e) {
  lastTouchAt = performance.now();
  touchDown = true;
  const t = e.touches && e.touches[0];
  if (t) { touchX = t.clientX; touchY = t.clientY; }
}

function onPointerDown(e) {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  lastTouchAt = performance.now();
  touchDown = true;
}

function onInteractEnd() {
  lastTouchAt = performance.now();
  touchDown = false;
  touchX = null;
  touchY = null;
  if (pendingSync) scheduleFlush();
}

function onDrawerScroll() {
  if (!openState) return;
  lastScrollAt = performance.now();
  if (pendingSync) scheduleFlush();
}

// Native scrolling stays untouched inside the list; only edge drags are stopped, so iOS never starts
// the rubber-band bounce or Safari's pull-to-refresh (a page reload) from inside the drawer.
function onTouchMove(e) {
  lastTouchAt = performance.now();
  if (!openState || !e.touches || e.touches.length !== 1) return;
  const p = e.touches[0];
  if (touchX == null || touchY == null) { touchX = p.clientX; touchY = p.clientY; return; }
  const dx = p.clientX - touchX, dy = p.clientY - touchY;
  touchX = p.clientX; touchY = p.clientY;
  const t = e.target;
  if (!t || !t.closest) return;
  if (t.closest('select, input, textarea')) return;
  const strip = t.closest('.mil-state-list');
  if (strip) {
    const canX = strip.scrollWidth > strip.clientWidth + 1;
    if (canX && Math.abs(dx) >= Math.abs(dy)) return; // sideways swipe along the state strip
    if (e.cancelable) e.preventDefault();
    return;
  }
  const sc = t.closest('.mil-scroll');
  if (sc) {
    if (sc.scrollHeight <= sc.clientHeight + 1) { if (e.cancelable) e.preventDefault(); return; }
    const atTop = sc.scrollTop <= 0;
    const atBottom = sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 1;
    if ((atTop && dy > 0) || (atBottom && dy < 0)) { if (e.cancelable) e.preventDefault(); }
    return;
  }
  // Header, KPI strip, tabs and other fixed parts: a drag there must never reach the page.
  if (e.cancelable) e.preventDefault();
}

function onChange(e) {
  const t = e.target;
  if (!t || !drawer || !drawer.contains(t)) return;
  if (t.id === 'milTarget') form.target = t.value;
  else if (t.id === 'milBranch') { form.branch = t.value; form.qty = 1; }
  else if (t.id === 'milQty') form.qty = clamp(Math.floor(Number(t.value) || 1), 1, 999);
  else return;
  if (t.id !== 'milQty' || e.type === 'change') {
    lastSig = '';
    render(false);
  }
}
