// GLOBAL C2 // ADMIN // OVERRIDE — PIN-gated debug drawer.
// Access code: 070417. The PIN pad and drawer mount DOM and listeners only while open.
// Admin actions run from click handlers and short timers, never from requestAnimationFrame.

import { Game, clamp, pad2, formatClock } from './engine.js?v=bc36';
import * as Nation from './nation.js?v=bc36';
import * as Mil from './military.js?v=bc36';

const PIN = '070417';
const PIN_LEN = 6;
const MAX_FAILS = 3;
const LOCKOUT_MS = 3000;
const TAP_COUNT = 5;
const TAP_WINDOW_MS = 2600;
const R0_PRESETS = [1.0, 1.6, 2.5, 4.0, 6.0];

const STAGE_LABEL = { 1: '[NORMAL BROADCAST]', 2: '[AMBER ADVISORY]', 3: '[NATIONAL EMERGENCY // DEFCON 1]' };
const STAGE_STATION = { 1: 'GLOBAL NEWS DESK // STUDIO FEED', 2: 'AMBER ADVISORY // EMERGENCY DESK', 3: 'NATIONAL EMERGENCY // DEFCON 1' };

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const setText = (el, txt) => { if (el && el.textContent !== txt) el.textContent = txt; };
const fmtMoney = v => {
  const n = Math.max(0, Number(v) || 0);
  if (n >= 1000) return '$' + (n / 1000).toFixed(2) + 'B';
  if (n >= 100) return '$' + Math.round(n) + 'M';
  return '$' + n.toFixed(1) + 'M';
};
const fmtSigned = v => (v >= 0 ? '+' : '-') + fmtMoney(Math.abs(v));

async function copyText(txt) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(txt);
      return true;
    }
  } catch (err) { /* fall through to legacy copy */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = txt;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (err) {
    return false;
  }
}

export function createAdmin(bridge) {
  let unlocked = false;      // session unlock stays until [LOCK] or reload
  let applied = false;       // true while admin cheats/overrides are active → HUD tag
  let fails = 0;
  let lockUntil = 0;
  let buf = '';
  let busy = false;
  let mode = null;           // 'pin' | 'drawer' | null
  let root = null;
  let checkTimer = null;
  let flashTimer = null;
  let lockTimer = null;
  let liveTimer = null;
  let confirmArm = null;
  let cityId = null;
  let stateId = null;
  let cityAuto = true;
  let stateAuto = true;
  let snapText = '';
  let taps = 0;
  let tapAt = 0;

  /* ── mount / unmount ─────────────────────────────────────────────── */

  function teardown() {
    if (checkTimer) { clearTimeout(checkTimer); checkTimer = null; }
    if (flashTimer) { clearTimeout(flashTimer); flashTimer = null; }
    if (lockTimer) { clearInterval(lockTimer); lockTimer = null; }
    if (liveTimer) { clearInterval(liveTimer); liveTimer = null; }
    if (confirmArm) { clearTimeout(confirmArm.timer); confirmArm = null; }
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null;
    mode = null;
    buf = '';
    busy = false;
    fails = 0;
    lockUntil = 0;
  }

  function mount(className, html) {
    teardown();
    root = document.createElement('div');
    root.className = 'adm-root ' + className;
    root.innerHTML = html;
    document.body.appendChild(root);
    return root;
  }

  /* ── PIN keypad ──────────────────────────────────────────────────── */

  function openPin() {
    mount('adm-pin-root', `
      <div class="adm-plate adm-pin" role="dialog" aria-modal="true" aria-labelledby="admPinTitle">
        <i class="adm-riv" data-c="tl" aria-hidden="true"></i><i class="adm-riv" data-c="tr" aria-hidden="true"></i>
        <i class="adm-riv" data-c="bl" aria-hidden="true"></i><i class="adm-riv" data-c="br" aria-hidden="true"></i>
        <div class="adm-head">
          <div class="adm-head-txt">
            <span class="adm-kicker">SEC // ACCESS CONTROL</span>
            <h2 id="admPinTitle" class="adm-title">ADMIN CLEARANCE</h2>
          </div>
          <button class="adm-x" type="button" data-adm="pin-close" aria-label="Close PIN pad" title="Close">X</button>
        </div>
        <div class="adm-slots" id="admSlots" role="group" aria-label="Six digit access code">
          ${'<span class="adm-slot is-empty">_</span>'.repeat(PIN_LEN)}
        </div>
        <div class="adm-pin-status" id="admPinStatus" role="status" aria-live="polite">ENTER 6-DIGIT ACCESS CODE</div>
        <div class="adm-keys" role="group" aria-label="PIN keypad">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button class="adm-key" type="button" data-pin="${n}">${n}</button>`).join('')}
          <button class="adm-key is-fn" type="button" data-pin="clr">CLR</button>
          <button class="adm-key" type="button" data-pin="0">0</button>
          <button class="adm-key is-fn" type="button" data-pin="del">DEL</button>
        </div>
        <div class="adm-pin-foot">RESTRICTED HARDWARE // KEYPAD INPUT ONLY</div>
      </div>`);
    mode = 'pin';
    root.addEventListener('click', onPinClick);
  }

  function renderSlots() {
    if (!root) return;
    root.querySelectorAll('.adm-slot').forEach((el, i) => {
      const on = i < buf.length;
      el.classList.toggle('is-empty', !on);
      el.classList.toggle('is-on', on);
      el.textContent = on ? '•' : '_';
    });
  }

  function setPinStatus(text, tone = '') {
    const el = root && root.querySelector('#admPinStatus');
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('is-bad', tone === 'bad');
    el.classList.toggle('is-ok', tone === 'ok');
    el.classList.toggle('is-lock', tone === 'lock');
  }

  function onPinClick(e) {
    const close = e.target.closest('[data-adm="pin-close"]');
    if (close) { teardown(); return; }
    if (e.target === root) { teardown(); return; }
    const key = e.target.closest('[data-pin]');
    if (!key || key.disabled) return;
    pressPin(key.dataset.pin);
  }

  function pressPin(kind) {
    if (mode !== 'pin' || busy || Date.now() < lockUntil) return;
    Game.audio.click();
    if (kind === 'clr') { buf = ''; setPinStatus('ENTER 6-DIGIT ACCESS CODE'); renderSlots(); return; }
    if (kind === 'del') { buf = buf.slice(0, -1); setPinStatus('ENTER 6-DIGIT ACCESS CODE'); renderSlots(); return; }
    if (!/^[0-9]$/.test(kind) || buf.length >= PIN_LEN) return;
    buf += kind;
    renderSlots();
    if (buf.length === PIN_LEN) {
      busy = true;
      checkTimer = setTimeout(checkPin, 110);
    }
  }

  function checkPin() {
    checkTimer = null;
    if (mode !== 'pin' || !root) return;
    if (buf === PIN) {
      setPinStatus('ACCESS GRANTED', 'ok');
      const plate = root.querySelector('.adm-plate');
      if (plate) plate.classList.add('is-granted');
      Game.audio.confirm();
      checkTimer = setTimeout(() => {
        checkTimer = null;
        unlocked = true;
        busy = false;
        try {
          openDrawer();
        } catch (err) {
          // Never trap the operator on the PIN plate: fall back to the keypad with a reason.
          unlocked = false;
          openPin();
          setPinStatus('DRAWER ERROR // ' + String(err && err.message ? err.message : err).toUpperCase().slice(0, 44), 'bad');
        }
      }, 260);
      return;
    }
    fails++;
    buf = '';
    busy = false;
    renderSlots();
    setPinStatus('INVALID CODE', 'bad');
    const plate = root.querySelector('.adm-plate');
    if (plate) {
      plate.classList.remove('is-shake');
      void plate.offsetWidth;
      plate.classList.add('is-shake');
    }
    flashTimer = setTimeout(() => {
      flashTimer = null;
      if (plate) plate.classList.remove('is-shake');
      if (mode !== 'pin' || !root) return;
      if (fails >= MAX_FAILS) startLockout();
      else {
        const left = MAX_FAILS - fails;
        setPinStatus(`ENTER 6-DIGIT ACCESS CODE // ${left} ${left === 1 ? 'TRY' : 'TRIES'} LEFT`);
      }
    }, 460);
  }

  function startLockout() {
    lockUntil = Date.now() + LOCKOUT_MS;
    busy = true;
    if (root) root.querySelectorAll('.adm-key').forEach(b => { b.disabled = true; });
    setPinStatus(`LOCKED // RETRY ${(LOCKOUT_MS / 1000).toFixed(1)}S`, 'lock');
    if (lockTimer) clearInterval(lockTimer);
    lockTimer = setInterval(() => {
      const left = lockUntil - Date.now();
      if (left <= 0) {
        clearInterval(lockTimer);
        lockTimer = null;
        lockUntil = 0;
        fails = 0;
        busy = false;
        if (mode === 'pin' && root) {
          root.querySelectorAll('.adm-key').forEach(b => { b.disabled = false; });
          setPinStatus('ENTER 6-DIGIT ACCESS CODE');
        }
        return;
      }
      setPinStatus(`LOCKED // RETRY ${(left / 1000).toFixed(1)}S`, 'lock');
    }, 100);
  }

  /* ── drawer ──────────────────────────────────────────────────────── */

  function isLive() {
    const S = Game.state;
    return !!(S && S.started && !S.ended);
  }

  function homeStatesOf(S) {
    const M = Mil.ensure(S);
    if (!M) return [];
    return Object.values(M.states).filter(st => st.country === S.nation.key);
  }

  function resolveStateId(S) {
    const states = homeStatesOf(S);
    if (!states.length) return null;
    if (stateId && states.some(st => st.id === stateId)) return stateId;
    const city = cityId && S.byId ? S.byId.get(cityId) : null;
    const fromCity = city ? states.find(st => st.cities.includes(city.id)) : null;
    if (fromCity) return fromCity.id;
    const fromHq = states.find(st => st.cities.includes(S.hqCityId));
    return (fromHq || states[0]).id;
  }

  function drawerMarkup(S) {
    const live = isLive();
    const cities = live ? S.cities.slice().sort((a, b) => a.name.localeCompare(b.name)) : [];
    const states = live ? homeStatesOf(S) : [];
    const cityOpts = cities.length
      ? cities.map(c => `<option value="${esc(c.id)}"${c.id === cityId ? ' selected' : ''}>${esc(c.name.toUpperCase())} // ${esc(String(c.country).toUpperCase())}</option>`).join('')
      : '<option value="">--</option>';
    const stateOpts = states.length
      ? states.map(st => `<option value="${esc(st.id)}"${st.id === stateId ? ' selected' : ''}>${esc(String(st.name).toUpperCase())}</option>`).join('')
      : '<option value="">--</option>';
    const r0Btns = R0_PRESETS.map(v => `<button class="adm-btn" type="button" data-adm="r0" data-arg="${v}" data-live>R0 ${v.toFixed(1)}</button>`).join('');
    return `
      <div class="adm-backdrop" data-adm="close" aria-hidden="true"></div>
      <aside class="adm-drawer" role="dialog" aria-modal="true" aria-labelledby="admDrawerTitle">
        <header class="adm-dhead">
          <i class="adm-riv" data-c="tl" aria-hidden="true"></i><i class="adm-riv" data-c="tr" aria-hidden="true"></i>
          <div class="adm-head-txt">
            <span class="adm-kicker">GLOBAL C2 // DEV CHANNEL</span>
            <h2 id="admDrawerTitle" class="adm-title">ADMIN // OVERRIDE</h2>
          </div>
          <div class="adm-dhead-btns">
            <button class="adm-lock" type="button" data-adm="lock" title="Lock and re-arm the PIN pad">[LOCK]</button>
            <button class="adm-x" type="button" data-adm="close" aria-label="Close admin drawer" title="Close">X</button>
          </div>
        </header>
        <div class="adm-readout" id="admReadout">
          <span>DAY <b id="admRdDay">--</b></span>
          <span>FUNDS <b id="admRdFunds">--</b></span>
          <span>R0 <b id="admRdR0">--</b></span>
          <span>CURE <b id="admRdCure">--</b></span>
          <span>PWR <b id="admRdPwr">--</b></span>
          <span>WTR <b id="admRdWtr">--</b></span>
        </div>
        <div class="adm-note" id="admNote"${live ? ' hidden' : ''}>NO ACTIVE MATCH // START OR RESUME AN OPERATION TO USE SIM CONTROLS</div>
        <div class="adm-body" id="admBody">
          <section class="adm-sec">
            <h3 class="adm-sec-head"><span class="adm-sec-no">01</span>SIM &amp; CLOCK<span class="adm-sec-meta" id="admMetaClock"></span></h3>
            <div class="adm-grid adm-grid-4">
              <button class="adm-btn" type="button" data-adm="speed" data-arg="0" data-live>PAUSE</button>
              <button class="adm-btn" type="button" data-adm="speed" data-arg="1" data-live>1X</button>
              <button class="adm-btn" type="button" data-adm="speed" data-arg="2" data-live>2X</button>
              <button class="adm-btn" type="button" data-adm="speed" data-arg="3" data-live>3X</button>
            </div>
            <div class="adm-grid adm-grid-2">
              <button class="adm-btn" type="button" data-adm="advance" data-arg="24" data-live data-tone="amber">+1 DAY</button>
              <button class="adm-btn" type="button" data-adm="advance" data-arg="168" data-live data-tone="amber">+7 DAYS</button>
            </div>
            <div class="adm-grid adm-grid-3">
              <button class="adm-btn" type="button" data-adm="stage" data-arg="1" data-live data-tone="amber">STAGE 1</button>
              <button class="adm-btn" type="button" data-adm="stage" data-arg="2" data-live data-tone="amber">STAGE 2</button>
              <button class="adm-btn" type="button" data-adm="stage" data-arg="3" data-live data-tone="amber">STAGE 3</button>
            </div>
            <div class="adm-grid adm-grid-2">
              <button class="adm-btn" type="button" data-adm="eas">EAS CHIME</button>
              <button class="adm-btn" type="button" data-adm="siren">SIREN TEST</button>
            </div>
            <div class="adm-grid adm-grid-1">
              <button class="adm-btn" type="button" data-adm="collapsetest" data-tone="amber">TEST COLLAPSE THEME</button>
            </div>
          </section>

          <section class="adm-sec">
            <h3 class="adm-sec-head"><span class="adm-sec-no">02</span>ECONOMY &amp; GRIDS<span class="adm-sec-meta" id="admMetaEcon"></span></h3>
            <div class="adm-grid adm-grid-2">
              <button class="adm-btn" type="button" data-adm="funds" data-arg="100" data-live data-tone="amber">+$100M</button>
              <button class="adm-btn" type="button" data-adm="funds" data-arg="1000" data-live data-tone="amber">+$1B</button>
            </div>
            <div class="adm-grid adm-grid-3">
              <button class="adm-btn" type="button" data-adm="power" data-arg="0" data-live>POWER 0%</button>
              <button class="adm-btn" type="button" data-adm="power" data-arg="50" data-live>POWER 50%</button>
              <button class="adm-btn" type="button" data-adm="power" data-arg="100" data-live>POWER 100%</button>
              <button class="adm-btn" type="button" data-adm="water" data-arg="0" data-live>WATER 0%</button>
              <button class="adm-btn" type="button" data-adm="water" data-arg="50" data-live>WATER 50%</button>
              <button class="adm-btn" type="button" data-adm="water" data-arg="100" data-live>WATER 100%</button>
            </div>
            <div class="adm-grid adm-grid-1">
              <button class="adm-btn" type="button" data-adm="debt" data-live data-tone="amber">CLEAR DEBT // UPKEEP SPIKE</button>
            </div>
          </section>

          <section class="adm-sec">
            <h3 class="adm-sec-head"><span class="adm-sec-no">03</span>OUTBREAK &amp; BIO<span class="adm-sec-meta" id="admMetaBio"></span></h3>
            <label class="adm-field"><span class="adm-field-lab">TARGET CITY</span>
              <select class="adm-select" id="admCitySel" data-live${live ? '' : ' disabled'} aria-label="Target city">${cityOpts}</select>
            </label>
            <div class="adm-grid adm-grid-2">
              <button class="adm-btn" type="button" data-adm="spawn" data-live data-tone="red">SPAWN CLUSTER 3%</button>
              <button class="adm-btn" type="button" data-adm="clear" data-live>CLEAR CLUSTER</button>
            </div>
            <div class="adm-sub">R0 GROWTH LOCK</div>
            <div class="adm-grid adm-grid-3">
              ${r0Btns}
              <button class="adm-btn" type="button" data-adm="r0" data-arg="auto" data-live data-tone="amber">R0 AUTO</button>
            </div>
            <div class="adm-grid adm-grid-3">
              <button class="adm-btn" type="button" data-adm="cure" data-arg="-5" data-live>CURE -5%</button>
              <button class="adm-btn" type="button" data-adm="cure" data-arg="5" data-live>CURE +5%</button>
              <button class="adm-btn" type="button" data-adm="cure" data-arg="25" data-live>CURE +25%</button>
            </div>
            <div class="adm-grid adm-grid-1">
              <button class="adm-btn" type="button" data-adm="mutate" data-live data-tone="amber">FORCE MUTATION CHECK</button>
            </div>
          </section>

          <section class="adm-sec">
            <h3 class="adm-sec-head"><span class="adm-sec-no">04</span>FORCES &amp; AGENCIES<span class="adm-sec-meta" id="admMetaForce"></span></h3>
            <div class="adm-grid adm-grid-2">
              <button class="adm-btn" type="button" data-adm="charter" data-arg="cdc" data-live>CHARTER CDC</button>
              <button class="adm-btn" type="button" data-adm="charter" data-arg="who" data-live>CHARTER WHO</button>
            </div>
            <label class="adm-field"><span class="adm-field-lab">TARGET STATE</span>
              <select class="adm-select" id="admStateSel" data-live${live ? '' : ' disabled'} aria-label="Target state">${stateOpts}</select>
            </label>
            <div class="adm-grid adm-grid-2">
              <button class="adm-btn" type="button" data-adm="manpower" data-live>+1000K MANPOWER</button>
              <button class="adm-btn" type="button" data-adm="vehicles" data-live>+2 ALL VEHICLES</button>
              <button class="adm-btn" type="button" data-adm="bases" data-live data-tone="amber">+ALL BASES</button>
              <button class="adm-btn" type="button" data-adm="queues" data-live>CLEAR QUEUES</button>
            </div>
          </section>

          <section class="adm-sec">
            <h3 class="adm-sec-head"><span class="adm-sec-no">05</span>TELEMETRY &amp; SAVE<span class="adm-sec-meta" id="admMetaSave"></span></h3>
            <div class="adm-grid adm-grid-2">
              <button class="adm-btn" type="button" data-adm="snapshot" data-live>DUMP STATS</button>
              <button class="adm-btn" type="button" data-adm="copy" data-live>COPY STATS</button>
              <button class="adm-btn" type="button" data-adm="save" data-live>FORCE SAVE</button>
              <button class="adm-btn" type="button" data-adm="wipesave" data-live data-tone="red">WIPE SAVE</button>
            </div>
            <div class="adm-grid adm-grid-1">
              <button class="adm-btn" type="button" data-adm="reset" data-live data-tone="red">RESET MATCH // NEW OPERATION</button>
            </div>
            <pre class="adm-out" id="admOut" hidden></pre>
          </section>

          <section class="adm-sec">
            <h3 class="adm-sec-head"><span class="adm-sec-no">06</span>FIELD CHEATS // FUN<span class="adm-sec-meta">NO UNDO</span></h3>
            <div class="adm-grid adm-grid-2">
              <button class="adm-btn" type="button" data-adm="spill" data-live data-tone="red">GLOBAL SPILL // 2%</button>
              <button class="adm-btn" type="button" data-adm="sterilize" data-live>STERILIZE WORLD</button>
              <button class="adm-btn" type="button" data-adm="airwing" data-live data-tone="amber">AIR WING READY</button>
              <button class="adm-btn" type="button" data-adm="calm" data-live>CALM CITIES</button>
            </div>
          </section>

          <section class="adm-sec">
            <h3 class="adm-sec-head"><span class="adm-sec-no">07</span>UI SKIN // PREVIEW<span class="adm-sec-meta">FACTION ZOMBIE</span></h3>
            <div class="adm-grid adm-grid-1">
              <button class="adm-btn" type="button" id="admGore" data-adm="gorepreview" data-tone="red">GORE SKIN PREVIEW // OFF</button>
            </div>
          </section>
        </div>
        <div class="adm-status" id="admStatus" role="status" aria-live="polite">CLEARANCE ACCEPTED // SESSION OVERRIDE READY</div>
      </aside>`;
  }

  function openDrawer() {
    if (!unlocked) { openPin(); return; }
    const S = Game.state;
    cityId = (S && S.selectedCity && S.selectedCity.id) || (S && S.hqCityId) || (S && S.cities && S.cities[0] ? S.cities[0].id : null);
    cityAuto = !(S && S.selectedCity);
    stateAuto = true;
    stateId = S && S.nation ? resolveStateId(S) : null;
    confirmArm = null;
    mount('adm-drawer-root', drawerMarkup(S));
    mode = 'drawer';
    root.addEventListener('click', onDrawerClick);
    root.addEventListener('change', onDrawerChange);
    syncReadout(true);
    liveTimer = setInterval(() => { if (mode === 'drawer') syncReadout(); }, 500);
  }

  function setStatus(text, tone = 'ok') {
    const el = root && root.querySelector('#admStatus');
    if (!el) return;
    el.textContent = text;
    el.dataset.tone = tone;
  }

  function apply() {
    if (applied) return;
    applied = true;
    if (bridge.setTag) bridge.setTag(true);
  }

  function afterMutate() {
    if (bridge.afterMutate) bridge.afterMutate();
    if (mode === 'drawer') syncReadout(true);
  }

  function onDrawerClick(e) {
    const btn = e.target.closest('[data-adm]');
    if (!btn) return;
    const act = btn.dataset.adm;
    if (act === 'close') { teardown(); return; }
    if (act === 'lock') { lock(); return; }
    if (btn.disabled) return;
    if (act === 'wipesave' || act === 'reset') {
      if (!armConfirm(act, btn)) return;
      if (act === 'wipesave') { runWipeSave(); return; }
      runResetMatch();
      return;
    }
    disarmConfirm();
    runAction(act, btn.dataset.arg, btn);
  }

  function onDrawerChange(e) {
    const id = e.target && e.target.id;
    if (id === 'admCitySel') {
      cityId = e.target.value || cityId;
      cityAuto = false;
      const S = Game.state;
      const city = S && S.byId && cityId ? S.byId.get(cityId) : null;
      if (city && S.nation && city.country === S.nation.key) {
        const st = homeStatesOf(S).find(x => x.cities.includes(city.id));
        if (st) {
          stateId = st.id;
          stateAuto = true;
          const sel = root && root.querySelector('#admStateSel');
          if (sel) sel.value = stateId;
        }
      }
      syncReadout(true);
      return;
    }
    if (id === 'admStateSel') {
      stateId = e.target.value || stateId;
      stateAuto = false;
      syncReadout(true);
    }
  }

  function armConfirm(act, btn) {
    const now = performance.now();
    if (confirmArm && confirmArm.act === act && now < confirmArm.until) {
      clearTimeout(confirmArm.timer);
      confirmArm = null;
      btn.classList.remove('is-armed');
      return true;
    }
    disarmConfirm();
    btn.classList.add('is-armed');
    confirmArm = {
      act,
      until: now + 2800,
      timer: setTimeout(() => { disarmConfirm(); }, 2800)
    };
    setStatus(act === 'reset' ? 'PRESS AGAIN TO CONFIRM // RESET MATCH' : 'PRESS AGAIN TO CONFIRM // WIPE SAVE', 'warn');
    return false;
  }

  function disarmConfirm() {
    if (!confirmArm) return;
    const old = confirmArm.act;
    clearTimeout(confirmArm.timer);
    confirmArm = null;
    if (root) {
      const b = root.querySelector(`[data-adm="${old}"]`);
      if (b) b.classList.remove('is-armed');
    }
  }

  /* ── actions ─────────────────────────────────────────────────────── */

  function runAction(act, arg, btn) {
    const S = Game.state;
    const live = isLive();
    const needLive = () => {
      if (live) return true;
      setStatus('NO ACTIVE MATCH', 'warn');
      return false;
    };
    switch (act) {
      /* SIM & CLOCK */
      case 'speed': {
        if (!needLive()) return;
        Game.setSpeed(Number(arg));
        afterMutate();
        setStatus(arg === '0' ? 'SIMULATION PAUSED' : `SIMULATION SPEED // ${arg}X`);
        return;
      }
      case 'advance': {
        if (!needLive()) return;
        const hours = Number(arg) || 24;
        Game.simulate(hours);
        apply();
        afterMutate();
        const done = Game.state;
        setStatus(`CLOCK ADVANCED +${Math.round(hours / 24)}D // DAY ${pad2(done.day)} ${formatClock(done.simHours)}${done.ended ? ' // MATCH ENDED' : ''}`, 'warn');
        return;
      }
      case 'stage': {
        if (!needLive()) return;
        const n = arg === '3' ? 3 : arg === '2' ? 2 : 1;
        apply();
        teardown();
        if (bridge.playStage) bridge.playStage(n);
        return;
      }
      case 'eas': {
        if (!Game.audio.enabled) { setStatus('AUDIO MUTED // UNMUTE IN MAP CONTROLS', 'warn'); return; }
        Game.audio.unlock();
        Game.audio.eas(3);
        setStatus('EAS CHIME FIRED // MASTER BUS');
        return;
      }
      case 'siren': {
        if (!Game.audio.enabled) { setStatus('AUDIO MUTED // UNMUTE IN MAP CONTROLS', 'warn'); return; }
        Game.audio.unlock();
        Game.audio.stageCue(3);
        setStatus('KLAXON SIREN FIRED // STAGE 3 CUE');
        return;
      }
      case 'collapsetest': {
        const on = !!(bridge.collapseTest && bridge.collapseTest());
        setStatus(on ? 'COLLAPSE THEME // TEST PLAYBACK' : 'COLLAPSE THEME // TEST STOPPED', on ? 'ok' : 'warn');
        return;
      }
      case 'gorepreview': {
        const on = !!(bridge.toggleGorePreview && bridge.toggleGorePreview());
        syncReadout(true);
        setStatus(on ? 'GORE SKIN PREVIEW // ON // ALL FACTIONS' : 'GORE SKIN PREVIEW // OFF // FACTION AUTO', on ? 'ok' : 'warn');
        return;
      }

      /* ECONOMY & GRIDS */
      case 'funds': {
        if (!needLive()) return;
        const add = Number(arg) || 100;
        S.funds = Math.round((S.funds + add) * 100) / 100;
        apply();
        afterMutate();
        setStatus(`TREASURY +${fmtMoney(add)} // NOW ${fmtMoney(S.funds)}`);
        return;
      }
      case 'power': {
        if (!needLive() || !S.grids) return;
        const v = Number(arg);
        const p = S.grids.power;
        p.stability = v;
        if (v >= 100) p.damage = 0;
        if (v <= 0) p.damage = Math.max(p.damage || 0, p.capacityMW || 0);
        Nation.refreshGrids(S);
        p.blackout = v <= 0 || p.effectiveMW < p.demandMW || v < 36;
        Nation.refreshFx(S);
        apply();
        afterMutate();
        setStatus(`POWER GRID SET // STABILITY ${v}%${p.blackout ? ' // BLACKOUT' : ''}`, v <= 0 ? 'warn' : 'ok');
        return;
      }
      case 'water': {
        if (!needLive() || !S.grids) return;
        const v = Number(arg);
        const w = S.grids.water;
        w.pressure = v;
        w.contamination = v <= 0 ? Math.max(w.contamination || 0, 72) : v === 50 ? 22 : 6;
        if (v >= 100) w.damage = 0;
        if (v <= 0) w.damage = Math.max(w.damage || 0, w.capacityML || 0);
        Nation.refreshGrids(S);
        w.crisis = v <= 0 || w.effectiveML < w.demandML || w.contamination > 58 || w.pressure < Nation.difficultyOf(S).pressFloor;
        Nation.refreshFx(S);
        apply();
        afterMutate();
        setStatus(`WATER GRID SET // PRESSURE ${v}% // CONTAMINATION ${Math.round(w.contamination)}%${w.crisis ? ' // CRISIS' : ''}`, v <= 0 ? 'warn' : 'ok');
        return;
      }
      case 'debt': {
        if (!needLive() || !S.nation) return;
        const N = S.nation;
        N.debt = 0;
        N.debtInterest = 0;
        N.deficitDays = 0;
        N.autoBorrow = false;
        N.creditRating = 'AAA';
        N.inflation = Math.min(N.inflation || 0, 2.5);
        apply();
        afterMutate();
        setStatus('DEBT CLEARED // RATING AAA // INFLATION RESET', 'ok');
        return;
      }

      /* OUTBREAK & BIO */
      case 'spawn': {
        if (!needLive()) return;
        const c = cityId && S.byId ? S.byId.get(cityId) : null;
        if (!c) { setStatus('SELECT A TARGET CITY', 'warn'); return; }
        const amount = Math.max(c.pop * 0.03, 0.0004);
        Game.seedCity(c, amount, { sonar: false });
        c.reported = true;
        Game.recomputeTotals();
        Game._recordTelemetry(true);
        apply();
        afterMutate();
        setStatus(`CLUSTER SPAWNED // ${c.name.toUpperCase()} // ${Math.round(amount * 1e6)} CASES`, 'warn');
        return;
      }
      case 'clear': {
        if (!needLive()) return;
        const c = cityId && S.byId ? S.byId.get(cityId) : null;
        if (!c) { setStatus('SELECT A TARGET CITY', 'warn'); return; }
        c.infected = 0;
        c.hadCases = false;
        Game.recomputeTotals();
        Game._recordTelemetry(true);
        apply();
        afterMutate();
        setStatus(`CLUSTER CLEARED // ${c.name.toUpperCase()} // CASES 0`, 'ok');
        return;
      }
      case 'r0': {
        if (!needLive()) return;
        if (arg === 'auto') {
          Game.adminR0 = null;
          afterMutate();
          setStatus('R0 LOCK RELEASED // NATURAL GROWTH');
          return;
        }
        const v = Number(arg);
        Game.adminR0 = v;
        S.r0 = v;
        S.peakR0 = Math.max(S.peakR0 || 0, v);
        apply();
        afterMutate();
        setStatus(`R0 LOCKED // ${v.toFixed(1)} // GROWTH OVERRIDDEN`, 'warn');
        return;
      }
      case 'cure': {
        if (!needLive()) return;
        const d = Number(arg) || 0;
        S.cure = clamp(Math.round((S.cure + d) * 10) / 10, 0, 99);
        apply();
        afterMutate();
        setStatus(`CURE PROGRAM SET // ${S.cure.toFixed(1)}%`, 'ok');
        return;
      }
      case 'mutate': {
        if (!needLive()) return;
        const before = S.mutationLevel || 0;
        // Drop the DNA / day gates so the roll happens now, then the normal schedule resumes.
        S.nextMutationDay = 0;
        S.nextMutationDna = 0;
        Game._checkMutation(S.day || 1);
        const after = S.mutationLevel || 0;
        apply();
        afterMutate();
        setStatus(after > before ? `MUTATION ROLLED // STRAIN LEVEL ${after}` : 'STRAIN AT MAX // NO MUTATION LEFT', after > before ? 'warn' : 'ok');
        return;
      }

      /* FORCES & AGENCIES */
      case 'charter': {
        if (!needLive() || !S.coalition) return;
        const key = arg === 'who' ? 'who' : 'cdc';
        const ag = S.coalition.agencies && S.coalition.agencies[key];
        if (!ag) { setStatus('AGENCY RECORD MISSING', 'warn'); return; }
        if (ag.chartered) { setStatus(`${key.toUpperCase()} ALREADY CHARTERED`, 'warn'); return; }
        ag.chartered = true;
        ag.foundedDay = S.day;
        Game.addLog('GOV', `ADMIN OVERRIDE // ${key.toUpperCase()} CHARTERED // HQ FOUNDED IN ${S.nation.capital}`);
        apply();
        afterMutate();
        setStatus(`${key.toUpperCase()} CHARTERED // HQ FOUNDED // READY FOR STAFF`, 'ok');
        return;
      }
      case 'manpower': {
        if (!needLive() || !S.forces) return;
        S.forces.manpower = Math.round((S.forces.manpower || 0) + 1000);
        apply();
        afterMutate();
        setStatus(`MANPOWER GRANTED // +1000K // POOL ${Math.round(S.forces.manpower)}K`, 'ok');
        return;
      }
      case 'vehicles': {
        if (!needLive()) return;
        const st = targetState(S);
        if (!st) { setStatus('NO TARGET STATE', 'warn'); return; }
        for (const k of Mil.VEHICLE_ORDER) st.staged.vehicles[k] = (st.staged.vehicles[k] || 0) + 2;
        apply();
        afterMutate();
        setStatus(`VEHICLES GRANTED // ${String(st.name).toUpperCase()} // +2 OF EACH TYPE`, 'ok');
        return;
      }
      case 'bases': {
        if (!needLive()) return;
        const st = targetState(S);
        if (!st) { setStatus('NO TARGET STATE', 'warn'); return; }
        for (const t of Mil.FACILITY_ORDER) st.facilities[t] = { builtH: Math.round(S.simHours * 100) / 100, hp: 100 };
        apply();
        afterMutate();
        setStatus(`BASES GRANTED // ${String(st.name).toUpperCase()} // POLICE + ARMORY + AIRBASE`, 'ok');
        return;
      }
      case 'queues': {
        if (!needLive()) return;
        const M = Mil.ensure(S);
        if (!M) return;
        const n = M.orders.length + M.convoys.length + (M.diplo ? M.diplo.length : 0);
        M.orders = [];
        M.convoys = [];
        if (Array.isArray(M.diplo)) M.diplo = [];
        apply();
        afterMutate();
        setStatus(`QUEUES CLEARED // ${n} ORDERS / CONVOYS / ENVOYS DROPPED`, 'ok');
        return;
      }

      /* TELEMETRY & SAVE */
      case 'snapshot': {
        if (!needLive()) return;
        dumpSnapshot();
        return;
      }
      case 'copy': {
        if (!needLive()) return;
        if (!snapText) dumpSnapshot(true);
        if (!snapText) { setStatus('NO SNAPSHOT TO COPY', 'warn'); return; }
        copyText(snapText).then(ok => {
          if (mode === 'drawer' && root) setStatus(ok ? 'STATS SNAPSHOT COPIED TO CLIPBOARD' : 'COPY BLOCKED // SELECT TEXT BELOW', ok ? 'ok' : 'warn');
        });
        return;
      }
      case 'save': {
        if (!needLive()) return;
        const ok = bridge.saveNow ? bridge.saveNow() : false;
        setStatus(ok ? 'SAVE WRITTEN // LOCALSTORAGE' : 'SAVE FAILED // NO ACTIVE MATCH', ok ? 'ok' : 'warn');
        afterMutate();
        return;
      }

      /* FIELD CHEATS // FUN */
      case 'spill': {
        if (!needLive()) return;
        let n = 0;
        for (const c of S.cities) {
          if (c.infected >= c.pop) continue;
          Game.seedCity(c, Math.max(c.pop * 0.02, 0.0004), { sonar: false });
          c.reported = true;
          n++;
        }
        Game.recomputeTotals();
        Game._recordTelemetry(true);
        apply();
        afterMutate();
        setStatus(`GLOBAL SPILL // 2% SEEDED IN ${n} CITIES`, 'warn');
        return;
      }
      case 'sterilize': {
        if (!needLive()) return;
        let n = 0;
        for (const c of S.cities) {
          if (c.infected > 4e-6) n++;
          c.infected = 0;
          c.hadCases = false;
        }
        Game.recomputeTotals();
        Game._recordTelemetry(true);
        apply();
        afterMutate();
        setStatus(`WORLD STERILIZED // ${n} CITIES ZEROED`, 'warn');
        return;
      }
      case 'airwing': {
        if (!needLive() || !S.air) return;
        S.air.helicopter = [-999, -999, -999];
        S.air.jet = [-999, -999];
        S.air.bomber = [-999];
        S.commandPoints = (S.commandPoints || 0) + 30;
        apply();
        afterMutate();
        setStatus('AIR WING READY // COOLDOWNS CLEARED // CP +30', 'ok');
        return;
      }
      case 'calm': {
        if (!needLive()) return;
        for (const c of S.cities) {
          c.revolt = false;
          c.morale = 100;
        }
        if (S.panic) for (const k of Object.keys(S.panic)) S.panic[k] = 0;
        S.globalPanic = 0;
        S.outrageUntil = -1;
        apply();
        afterMutate();
        setStatus('CITIES CALMED // REVOLTS OFF // MORALE 100 // PANIC 0', 'ok');
        return;
      }
      default:
        setStatus('UNKNOWN ADMIN ACTION', 'warn');
    }
  }

  function targetState(S) {
    const states = homeStatesOf(S);
    if (!states.length) return null;
    return states.find(st => st.id === stateId) || states.find(st => st.id === resolveStateId(S)) || states[0];
  }

  function dumpSnapshot(silent = false) {
    const S = Game.state;
    const frame = Game.logSnapshot();
    const txt = frame ? Game.snapshotText(frame) : '';
    snapText = txt || '';
    const out = root && root.querySelector('#admOut');
    if (out) {
      out.textContent = snapText;
      out.hidden = !snapText;
      if (!silent && snapText) out.scrollTop = 0;
    }
    if (!silent) setStatus(frame ? `STATS SNAPSHOT #${frame.id} DUMPED // DAY ${pad2(frame.day)}` : 'SNAPSHOT FAILED', frame ? 'ok' : 'warn');
    if (frame) syncReadout(true);
  }

  function runWipeSave() {
    if (bridge.wipeSave) bridge.wipeSave();
    setStatus('SAVE WIPED // LOCALSTORAGE CLEAR', 'warn');
    disarmConfirm();
  }

  function runResetMatch() {
    disarmConfirm();
    resetSession();
    if (bridge.resetMatch) bridge.resetMatch();
  }

  /* ── readout + button states (short timer only while the drawer is open) ── */

  function syncReadout(force = false) {
    if (mode !== 'drawer' || !root) return;
    const S = Game.state;
    const live = isLive();
    const q = sel => root.querySelector(sel);
    const note = q('#admNote');
    if (note) note.hidden = live;
    root.querySelectorAll('[data-live]').forEach(b => {
      const dis = !live;
      if (b.disabled !== dis) b.disabled = dis;
    });
    // Gore skin preview toggle works in every state (no live match needed).
    const goreBtn = q('#admGore');
    if (goreBtn) {
      const gon = !!(bridge.gorePreview && bridge.gorePreview());
      goreBtn.classList.toggle('is-on', gon);
      goreBtn.dataset.on = gon ? '1' : '0';
      setText(goreBtn, gon ? 'GORE SKIN PREVIEW // ON' : 'GORE SKIN PREVIEW // OFF');
    }
    if (!S || !S.nation || !S.grids) return;

    setText(q('#admRdDay'), live ? formatClock(S.simHours) : '--');
    setText(q('#admRdFunds'), live ? fmtMoney(S.funds) : '--');
    setText(q('#admRdR0'), live ? (Game.adminR0 != null ? Game.adminR0.toFixed(1) + ' LOCK' : (S.r0 || 1).toFixed(2)) : '--');
    setText(q('#admRdCure'), live ? S.cure.toFixed(1) + '%' : '--');
    setText(q('#admRdPwr'), Math.round(S.grids.power.stability) + '%');
    setText(q('#admRdWtr'), Math.round(S.grids.water.pressure) + '%');

    const setOn = (sel, on) => {
      const el = q(sel);
      if (!el) return;
      const v = on ? '1' : '0';
      if (el.dataset.on !== v) el.dataset.on = v;
      el.classList.toggle('is-on', !!on);
    };
    if (live) {
      for (const b of root.querySelectorAll('[data-adm="speed"]')) setOn(`[data-adm="speed"][data-arg="${b.dataset.arg}"]`, S.speed === Number(b.dataset.arg));
      for (const b of root.querySelectorAll('[data-adm="power"]')) setOn(`[data-adm="power"][data-arg="${b.dataset.arg}"]`, Math.round(S.grids.power.stability) === Number(b.dataset.arg));
      for (const b of root.querySelectorAll('[data-adm="water"]')) setOn(`[data-adm="water"][data-arg="${b.dataset.arg}"]`, Math.round(S.grids.water.pressure) === Number(b.dataset.arg));
    }
    for (const b of root.querySelectorAll('[data-adm="r0"]')) {
      const arg = b.dataset.arg;
      const on = arg === 'auto' ? Game.adminR0 == null : Game.adminR0 != null && Math.abs(Game.adminR0 - Number(arg)) < 0.001;
      setOn(`[data-adm="r0"][data-arg="${arg}"]`, live && on);
    }

    let states = [];
    if (live) {
      const curCity = cityId ? S.byId.get(cityId) : null;
      if (cityAuto && (!curCity || curCity.country !== S.nation.key)) {
        cityId = (S.selectedCity && S.selectedCity.id) || S.hqCityId || (S.cities[0] ? S.cities[0].id : null);
        cityAuto = !S.selectedCity;
      }
      states = homeStatesOf(S);
      if (!stateAuto && !states.some(x => x.id === stateId)) stateAuto = true;
      stateId = stateAuto ? resolveStateId(S) : stateId;
      const citySel0 = q('#admCitySel');
      if (citySel0 && citySel0.dataset.built !== '1') {
        const cities = S.cities.slice().sort((a, b) => a.name.localeCompare(b.name));
        citySel0.innerHTML = cities.map(c => `<option value="${esc(c.id)}">${esc(c.name.toUpperCase())} // ${esc(String(c.country).toUpperCase())}</option>`).join('');
        citySel0.dataset.built = '1';
      }
      const stateSel0 = q('#admStateSel');
      if (stateSel0 && stateSel0.dataset.built !== '1') {
        stateSel0.innerHTML = states.map(x => `<option value="${esc(x.id)}">${esc(String(x.name).toUpperCase())}</option>`).join('');
        stateSel0.dataset.built = '1';
      }
      if (citySel0 && cityId && citySel0.value !== cityId) citySel0.value = cityId;
      if (stateSel0 && stateId && stateSel0.value !== stateId) stateSel0.value = stateId;
    }

    const st = live ? targetState(S) : null;
    const city = live && cityId && S.byId ? S.byId.get(cityId) : null;
    const N = S.nation;
    setText(q('#admMetaClock'), live ? `${S.speed === 0 ? 'PAUSED' : S.speed + 'X'} // ${formatClock(S.simHours)}` : 'INACTIVE');
    setText(q('#admMetaEcon'), live ? `DEBT ${fmtMoney(N.debt)} // NET ${fmtSigned(N.net || 0)}/D` : 'INACTIVE');
    setText(q('#admMetaBio'), live ? `${city ? city.name.toUpperCase() : 'NO CITY'} // CURE ${S.cure.toFixed(1)}%` : 'INACTIVE');
    const cdcOn = !!(S.coalition && S.coalition.agencies && S.coalition.agencies.cdc && S.coalition.agencies.cdc.chartered);
    const whoOn = !!(S.coalition && S.coalition.agencies && S.coalition.agencies.who && S.coalition.agencies.who.chartered);
    setText(q('#admMetaForce'), live ? `CDC ${cdcOn ? 'ON' : 'OFF'} // WHO ${whoOn ? 'ON' : 'OFF'} // ${st ? String(st.name).toUpperCase() : '--'}` : 'INACTIVE');
    setText(q('#admMetaSave'), live ? `LOCALSTORAGE // SNAPSHOTS ${Array.isArray(S.snapshots) ? S.snapshots.length : 0}` : 'INACTIVE');

    const out = q('#admOut');
    if (out) {
      out.hidden = !snapText;
      if (snapText && out.textContent !== snapText) out.textContent = snapText;
    }
  }

  /* ── session control ─────────────────────────────────────────────── */

  function lock() {
    unlocked = false;
    applied = false;
    Game.adminR0 = null;
    if (bridge.setTag) bridge.setTag(false);
    openPin();
  }

  function resetSession() {
    applied = false;
    Game.adminR0 = null;
    if (bridge.setTag) bridge.setTag(false);
    snapText = '';
    cityId = null;
    stateId = null;
    teardown();
  }

  function bindTrigger(el) {
    if (!el) return;
    el.addEventListener('click', () => {
      const now = performance.now();
      if (now - tapAt > TAP_WINDOW_MS) taps = 0;
      tapAt = now;
      taps++;
      if (taps < TAP_COUNT) return;
      taps = 0;
      if (unlocked) openDrawer();
      else openPin();
    });
  }

  // Called first from the app keydown listener; returns true when the admin UI consumes the key.
  function handleKeyDown(e) {
    if (!mode) return false;
    if (mode === 'drawer') {
      if (e.key === 'Escape') { e.preventDefault(); teardown(); return true; }
      return false;
    }
    if (mode === 'pin') {
      if (e.key === 'Tab') return false;
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      if (e.key === 'Escape') { e.preventDefault(); teardown(); return true; }
      if (e.key === 'Backspace') { e.preventDefault(); pressPin('del'); return true; }
      if (e.key === 'Delete') { e.preventDefault(); pressPin('clr'); return true; }
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); pressPin(e.key); return true; }
      if (e.key === 'Enter' || e.key.length === 1) { e.preventDefault(); return true; }
      return false;
    }
    return false;
  }

  function isOpen() { return !!mode; }

  // Single toggle for the in-game ADMIN button: close when open, else drawer when unlocked, pin when locked.
  function toggle() {
    if (mode) { teardown(); return null; }
    if (unlocked) openDrawer();
    else openPin();
    return mode;
  }

  return {
    bindTrigger,
    openPin,
    openDrawer,
    toggle,
    isOpen,
    handleKeyDown,
    resetSession,
    lock,
    teardown,
    isUnlocked: () => unlocked,
    isApplied: () => applied
  };
}
