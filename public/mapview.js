// GLOBAL C2 // tactical canvas map: Natural Earth projection, vector geography,
// routes, agents, labels, camera inertia and pointer input.

import * as d3 from './vendor/d3-geo.js?v=bc36';
import * as topojson from './vendor/topojson-client.js?v=bc36';
import { Game, clamp, smoothstep, HQ_RING_KM, HQ_RING_AIR_MULT, SWEEP_H } from './engine.js?v=bc36';

// Bundled local module first (works offline, no network fetch), CDN as a last-resort fallback.
const GEO_URLS = [
  './geo/countries-50m.json',
  './geo/countries-110m.json',
  'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json',
  'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json'
];
// Topographic relief texture. Hypsometric bands, climate tints, contour lines and the
// continental shelf are baked into two world-space PNGs (small-screen and desktop weights).
// Frames blit the decoded image with one drawImage call: no canvas-path relief work at boot or runtime.
const RELIEF_BASE = '#2b3a2b';
// Placement in raw Natural Earth unit coordinates (screen point = translate + scale * unit).
const RELIEF_TEX = {
  sm: { src: './geo/relief-sm.png?v=1', x: -2.9325, y: -1.60862, w: 5.86501, h: 2.85923 },
  lg: { src: './geo/relief-lg.png?v=1', x: -2.77195, y: -1.44806, w: 5.5439, h: 2.53811 }
};
const FONT = '"IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';
const TAU = Math.PI * 2;
const MIN_ZOOM = 0.85;
// Deep tactical zoom: Global C2 -> Regional Sector -> Close-In Country/District. The camera center stays clamped by _clampCenter at every level, so it can never leave the map.
const MAX_ZOOM = 16;
const ZOOM_BANDS = { regional: 3.2, closeIn: 6.8 };
const EXCLUDE = new Set(['Antarctica', 'Fr. S. Antarctic Lands']);
const COL_BORDER = [22, 38, 34];
const COL_BORDER_HOT = [176, 52, 44];


function mixRgb(a, b, t) {
  const k = clamp(t, 0, 1);
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * k)},${Math.round(a[1] + (b[1] - a[1]) * k)},${Math.round(a[2] + (b[2] - a[2]) * k)})`;
}

function quadPoint(ax, ay, cx, cy, bx, by, t) {
  const u = 1 - t;
  return [u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by];
}

function rectsOverlap(a, b, pad = 0) {
  return a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;
}

function _mHash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function _fmtPing(h) {
  if (typeof h !== 'number' || !isFinite(h)) return 'LAST PING // --:--';
  const pad = n => (n < 10 ? '0' + n : '' + n);
  return `LAST PING // D${pad(Math.floor(h / 24) + 1)} ${pad(Math.floor(h % 24))}:${pad(Math.floor((h % 1) * 60))}`;
}

// Small NATO-style unit token (air / armor / infantry / heli): dark plate, muted JCA-colored glyph.
function _natoTok(ctx, x, y, kind, col) {
  const r = col[0], g = col[1], b = col[2];
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(7, 10, 11, 0.86)'; ctx.fillRect(-6, -4.5, 12, 9);
  ctx.strokeStyle = `rgba(${r},${g},${b},0.9)`; ctx.lineWidth = 1; ctx.strokeRect(-5.5, -4, 11, 8);
  ctx.beginPath();
  if (kind === 'inf') { ctx.moveTo(-5, -4); ctx.lineTo(5, 4); ctx.moveTo(5, -4); ctx.lineTo(-5, 4); }
  else if (kind === 'armor') { ctx.ellipse(0, 0, 4, 2.2, 0, 0, TAU); }
  else if (kind === 'air') { ctx.moveTo(-4.5, 2.6); ctx.lineTo(0, -3); ctx.lineTo(4.5, 2.6); ctx.moveTo(-2, 0.8); ctx.lineTo(2, 0.8); }
  else { ctx.moveTo(-4.5, -2.8); ctx.lineTo(4.5, -2.8); ctx.moveTo(0, -2.8); ctx.lineTo(0, 2.8); ctx.moveTo(-3.5, 2.8); ctx.lineTo(3.5, 2.8); }
  ctx.strokeStyle = `rgba(${r},${g},${b},0.95)`; ctx.lineWidth = 1.1; ctx.stroke();
  ctx.restore();
}


export const MapView = {
  canvas: null,
  ctx: null,
  W: 0,
  H: 0,
  DPR: 1,
  ready: false,
  projection: null,
  pathGen: null,
  features: [],
  landFeature: null,
  graticulePath: null,
  equatorPath: null,
  primePath: null,
  baseBox: { minX: 0, maxX: 1, minY: 0, maxY: 1 },
  edgeSamples: { lats: [], lons: [] },
  landPath: null,
  reliefTex: {},
  cam: { cx: 0, cy: 0, zoom: 1, tcx: 0, tcy: 0, tzoom: 1 },
  initial: { cx: 0, cy: 0, zoom: 1 },
  lastShakeX: 0,
  lastShakeY: 0,
  pointers: new Map(),
  drag: null,
  pinch: null,
  inertia: null,
  onCityTap: null,
  onEmptyTap: null,
  calm: false,
  _motionQuery: null,
  _esc: null,
  _pings: null,

  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    if (!this._motionQuery && typeof window !== 'undefined' && window.matchMedia) this._motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this._bindPointer();
  },

  async loadGeo() {
    let topo = null, lastErr = null;
    // Primary path: bundled Natural Earth 50m TopoJSON exported by a local ES module.
    try {
      const mod = await import('./geo/world.js');
      topo = mod.WORLD_50M || mod.default || null;
    } catch (err) { lastErr = err; }
    for (const url of (topo ? [] : GEO_URLS)) {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 9000) : null;
      try {
        const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        topo = await res.json();
        if (timer) clearTimeout(timer);
        break;
      } catch (err) { lastErr = err; if (timer) clearTimeout(timer); }
    }
    if (!topo) throw (lastErr || new Error('GEO FETCH FAILED'));
    const fc = topojson.feature(topo, topo.objects.countries);
    this.features = fc.features.filter(f => f.properties && !EXCLUDE.has(f.properties.name));
    this.landFeature = { type: 'FeatureCollection', features: this.features };
    this._measure();
    this._rebuildProjection({ preserve: false });
    this.ready = true;
  },

  _measure() {
    const shell = this.canvas.parentElement;
    const w = Math.max(1, shell.clientWidth);
    const h = Math.max(1, shell.clientHeight);
    this.W = w;
    this.H = h;
    this.DPR = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.DPR);
    this.canvas.height = Math.round(h * this.DPR);
    this._bgGrad = null; // ocean backdrop gradient is rebuilt only when the canvas size changes
  },

  handleResize() {
    if (!this.ready) { this._measure(); return; }
    const shell = this.canvas.parentElement;
    const w = Math.max(1, shell.clientWidth);
    const h = Math.max(1, shell.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (Math.abs(w - this.W) < 1 && Math.abs(h - this.H) < 1 && dpr === this.DPR) return;
    const oldProjection = this.projection;
    const oldCam = { ...this.cam };
    const oldInitialZoom = this.initial.zoom || oldCam.zoom;
    this._measure();
    this._rebuildProjection({ preserve: true, oldProjection, oldCam, oldInitialZoom });
  },

  _rebuildProjection({ preserve = false, oldProjection = null, oldCam = null, oldInitialZoom = 1 } = {}) {
    const W = this.W, H = this.H;
    const padX = W < 640 ? 12 : W < 1100 ? 24 : 36;
    const padY = 14;
    const proj = d3.geoNaturalEarth1().fitExtent([[padX, padY], [W - padX, H - padY]], this.landFeature);
    this.projection = proj;
    const pathGen = d3.geoPath(proj);
    this.pathGen = pathGen;

    const landPath = new Path2D();
    for (const f of this.features) {
      const d = pathGen(f) || '';
      f.__path = new Path2D(d);
      f.__color = null;
      f.__border = null;
      landPath.addPath(f.__path);
    }
    this.landPath = landPath;
    const bounds = pathGen.bounds(this.landFeature);
    this.baseBox = {
      minX: isFinite(bounds[0][0]) ? bounds[0][0] : 0,
      maxX: isFinite(bounds[1][0]) ? bounds[1][0] : W,
      minY: isFinite(bounds[0][1]) ? bounds[0][1] : 0,
      maxY: isFinite(bounds[1][1]) ? bounds[1][1] : H
    };

    const grat = d3.geoGraticule().step([15, 15])();
    this.graticulePath = new Path2D(pathGen(grat) || '');
    const eqCoords = [];
    for (let lon = -180; lon <= 180; lon += 2) eqCoords.push([lon, 0]);
    this.equatorPath = new Path2D(pathGen({ type: 'LineString', coordinates: eqCoords }) || '');
    const pmCoords = [];
    for (let lat = -80; lat <= 84; lat += 2) pmCoords.push([0, lat]);
    this.primePath = new Path2D(pathGen({ type: 'LineString', coordinates: pmCoords }) || '');

    // Sample graticule lines for faint edge degree labels.
    const lats = [];
    for (const lat of [-60, -30, 0, 30, 60]) {
      const pts = [];
      for (let lon = -180; lon <= 180; lon += 2) {
        const p = proj([lon, lat]);
        if (p && isFinite(p[0]) && isFinite(p[1])) pts.push(p);
      }
      lats.push({ label: lat === 0 ? '0°' : `${Math.abs(lat)}°${lat > 0 ? 'N' : 'S'}`, pts });
    }
    const lons = [];
    for (let lon = -150; lon <= 150; lon += 30) {
      const pts = [];
      for (let lat = -78; lat <= 84; lat += 2) {
        const p = proj([lon, lat]);
        if (p && isFinite(p[0]) && isFinite(p[1])) pts.push(p);
      }
      lons.push({ label: lon === 0 ? '0°' : `${Math.abs(lon)}°${lon > 0 ? 'E' : 'W'}`, pts });
    }
    this.edgeSamples = { lats, lons };

    // Initial view: mobile portrait starts closer on the Afro-Eurasian core.
    const initZoom = W < 640 ? 1.58 : W < 900 ? 1.34 : W < 1200 ? 1.12 : 1.04;
    const cLon = W < 640 ? 5 : 0;
    const cLat = 14;
    const center = proj([cLon, cLat]) || [(this.baseBox.minX + this.baseBox.maxX) / 2, (this.baseBox.minY + this.baseBox.maxY) / 2];
    const [ix, iy] = this._clampCenter(center[0], center[1], initZoom);
    this.initial = { cx: ix, cy: iy, zoom: initZoom };

    if (Game.state) this.assignPositions();

    if (preserve && oldProjection && oldCam) {
      let geo = null;
      try { geo = oldProjection.invert([oldCam.cx, oldCam.cy]); } catch (err) { geo = null; }
      if (geo && isFinite(geo[0]) && isFinite(geo[1])) {
        // Preserve zoom relative to the default view when the viewport changes.
        const baseRel = oldInitialZoom > 0.01 ? oldInitialZoom : oldCam.zoom;
        const rel = oldCam.zoom / baseRel;
        const relTarget = (oldCam.tzoom || oldCam.zoom) / baseRel;
        const z = clamp(initZoom * rel, MIN_ZOOM, MAX_ZOOM);
        const tz = clamp(initZoom * relTarget, MIN_ZOOM, MAX_ZOOM);
        const p = proj(geo) || center;
        const [nx, ny] = this._clampCenter(p[0], p[1], z);
        const [tx, ty] = this._clampCenter(p[0], p[1], tz);
        this.cam = { cx: nx, cy: ny, zoom: z, tcx: tx, tcy: ty, tzoom: tz };
      } else {
        this._snapInitial();
      }
    } else {
      this._snapInitial();
    }
    this.updateCountryHeat();
  },

  /* ── topographic relief texture ──────────────────────────────────── */

  _reliefTex(key) {
    let t = this.reliefTex[key];
    if (!t) {
      const m = RELIEF_TEX[key];
      const img = new Image();
      img.decoding = 'async';
      img.src = m.src;
      t = this.reliefTex[key] = { img, m };
    }
    return t;
  },

  _drawRelief(ctx) {
    const t = this._reliefTex(this.W < 900 ? 'sm' : 'lg');
    const img = t.img, m = t.m;
    if (img.complete && img.naturalWidth > 0) {
      const S = this.projection.scale(), T = this.projection.translate();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, T[0] + S * m.x, T[1] + S * m.y, S * m.w, S * m.h);
      return;
    }
    // Flat landmass for the first frames before the texture decodes.
    ctx.fillStyle = RELIEF_BASE;
    ctx.fill(this.landPath);
  },

  _snapInitial() {
    const i = this.initial;
    const [x, y] = this._clampCenter(i.cx, i.cy, i.zoom);
    this.cam = { cx: x, cy: y, zoom: i.zoom, tcx: x, tcy: y, tzoom: i.zoom };
  },

  _clampCenter(cx, cy, zoom) {
    const W = this.W, H = this.H, b = this.baseBox;
    const viewW = W / zoom, viewH = H / zoom;
    const mX = 70, mY = 64;
    const left = b.minX - mX, right = b.maxX + mX;
    const top = b.minY - mY, bottom = b.maxY + mY;
    const cxMin = left + viewW / 2, cxMax = right - viewW / 2;
    const cyMin = top + viewH / 2, cyMax = bottom - viewH / 2;
    return [
      cxMin > cxMax ? (left + right) / 2 : clamp(cx, cxMin, cxMax),
      cyMin > cyMax ? (top + bottom) / 2 : clamp(cy, cyMin, cyMax)
    ];
  },

  _clampActual() {
    const c = this.cam;
    const [x, y] = this._clampCenter(c.cx, c.cy, c.zoom);
    c.cx = x; c.cy = y;
  },

  _clampTarget() {
    const c = this.cam;
    c.tzoom = clamp(c.tzoom, MIN_ZOOM, MAX_ZOOM);
    const [x, y] = this._clampCenter(c.tcx, c.tcy, c.tzoom);
    c.tcx = x; c.tcy = y;
  },

  assignPositions() {
    if (!this.projection) return;
    const S = Game.state;
    if (!S) return;
    const fallback = [(this.baseBox.minX + this.baseBox.maxX) / 2, (this.baseBox.minY + this.baseBox.maxY) / 2];
    for (const c of S.cities) {
      const p = this.projection([c.lon, c.lat]);
      c.basePos = p && isFinite(p[0]) && isFinite(p[1]) ? [p[0], p[1]] : [fallback[0], fallback[1]];
      c._tw = undefined;
    }
    for (const r of Game.routes) r.cp = this.arcCtrl(r.a.basePos, r.b.basePos);
    // Top-15 megacities keep their labels at the default zoom; other hubs reveal on zoom-in.
    const ranked = S.cities.slice().sort((a, b) => b.pop - a.pop);
    for (let i = 0; i < ranked.length; i++) ranked[i].__mega = i < 15;
    this.updateCountryHeat();
  },

  arcCtrl(p1, p2) {
    let a = p1, b = p2;
    if (a[0] > b[0]) { a = p2; b = p1; }
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dy / dist, ny = -dx / dist;
    const bend = dist * clamp(0.14 + dist / 2800, 0.155, 0.36);
    return [(a[0] + b[0]) / 2 + nx * bend, (a[1] + b[1]) / 2 + ny * bend];
  },

  updateCountryHeat() {
    const S = Game.state;
    if (!S || !this.features.length) return;
    const agg = new Map();
    for (const c of S.cities) {
      const visible = Game.isCityVisible(c);
      const inf = visible ? c.infected : 0;
      let a = agg.get(c.country);
      if (!a) { a = { pop: 0, inf: 0, maxPrev: 0, any: false, collapsed: false }; agg.set(c.country, a); }
      a.pop += c.pop;
      a.inf += inf;
      const prev = inf / c.pop;
      if (prev > a.maxPrev) a.maxPrev = prev;
      if (inf > 4e-6) a.any = true;
      if (c.collapsed && visible) a.collapsed = true;
    }
    for (const f of this.features) {
      const a = agg.get(f.properties.name);
      let t = 0;
      if (a && a.any) {
        const avg = a.inf / Math.max(0.001, a.pop);
        t = clamp(Math.pow(avg, 0.58) * 1.15 + Math.pow(a.maxPrev, 0.7) * 0.12, 0.06, 1);
        if (a.collapsed) t = Math.min(1, Math.max(t, 0.5));
      }
      f.__t = t;
      f.__border = mixRgb(COL_BORDER, COL_BORDER_HOT, Math.min(1, t * 1.08));
    }
  },

  /* ── camera + input ──────────────────────────────────────────────── */

  resetCamera(animated = true) {
    const i = this.initial;
    const [x, y] = this._clampCenter(i.cx, i.cy, i.zoom);
    this.inertia = null;
    if (animated) {
      this.cam.tzoom = i.zoom;
      this.cam.tcx = x;
      this.cam.tcy = y;
    } else {
      this.cam = { cx: x, cy: y, zoom: i.zoom, tcx: x, tcy: y, tzoom: i.zoom };
    }
  },

  zoomBy(factor) {
    const z = clamp(this.cam.tzoom * factor, MIN_ZOOM, MAX_ZOOM);
    this.cam.tzoom = z;
    this._clampTarget();
  },

  zoomBand(zoom = this.cam.zoom) {
    return zoom >= ZOOM_BANDS.closeIn ? 'CLOSE-IN' : zoom >= ZOOM_BANDS.regional ? 'REGIONAL' : 'GLOBAL';
  },

  maxZoom() { return MAX_ZOOM; },

  panToCity(city, { zoom = null, screenX = null, screenY = null } = {}) {
    if (!city) return;
    const z = clamp(zoom == null ? Math.max(this.cam.tzoom, this.cam.zoom) : zoom, MIN_ZOOM, MAX_ZOOM);
    const dx = screenX == null ? this.W / 2 : screenX;
    const dy = screenY == null ? this.H / 2 : screenY;
    this.cam.tzoom = z;
    this.cam.tcx = city.basePos[0] - (dx - this.W / 2) / z;
    this.cam.tcy = city.basePos[1] - (dy - this.H / 2) / z;
    this._clampTarget();
  },

  zoomAtPoint(x, y, newZoom) {
    const c = this.cam;
    const z = clamp(newZoom, MIN_ZOOM, MAX_ZOOM);
    const bx = (x - this.W / 2) / c.zoom + c.cx;
    const by = (y - this.H / 2) / c.zoom + c.cy;
    c.zoom = z;
    c.cx = bx - (x - this.W / 2) / z;
    c.cy = by - (y - this.H / 2) / z;
    this._clampActual();
    c.tcx = c.cx; c.tcy = c.cy; c.tzoom = c.zoom;
    this.inertia = null;
  },

  updateCamera(dtMs) {
    const c = this.cam;
    const dt = Math.min(dtMs, 40);
    if (this.inertia && !this.drag && this.pointers.size === 0) {
      c.cx += this.inertia.vx * dt;
      c.cy += this.inertia.vy * dt;
      const damp = Math.exp(-dt * 0.0042);
      this.inertia.vx *= damp;
      this.inertia.vy *= damp;
      this._clampActual();
      c.tcx = c.cx; c.tcy = c.cy; c.tzoom = c.zoom;
      if (Math.hypot(this.inertia.vx, this.inertia.vy) < 0.004) this.inertia = null;
    } else if (!this.drag && this.pointers.size === 0) {
      const dz = c.tzoom - c.zoom, dx = c.tcx - c.cx, dy = c.tcy - c.cy;
      if (Math.abs(dz) > 0.0004 || Math.abs(dx) > 0.02 || Math.abs(dy) > 0.02) {
        const k = 1 - Math.exp(-dt * 0.012);
        c.zoom += dz * k;
        c.cx += dx * k;
        c.cy += dy * k;
        if (Math.abs(c.tzoom - c.zoom) < 0.0008) c.zoom = c.tzoom;
        if (Math.abs(c.tcx - c.cx) < 0.05) c.cx = c.tcx;
        if (Math.abs(c.tcy - c.cy) < 0.05) c.cy = c.tcy;
        this._clampActual();
      }
    }
  },

  cityScreen(city) {
    if (!city || !city.basePos) return { x: 0, y: 0 };
    return {
      x: (city.basePos[0] - this.cam.cx) * this.cam.zoom + this.W / 2 + this.lastShakeX,
      y: (city.basePos[1] - this.cam.cy) * this.cam.zoom + this.H / 2 + this.lastShakeY
    };
  },

  centerLatLon() {
    if (!this.projection) return null;
    const p = this.projection.invert([this.cam.cx, this.cam.cy]);
    if (!p || !isFinite(p[0]) || !isFinite(p[1])) return null;
    return [clamp(p[1], -85, 85), p[0]];
  },

  _local(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  },

  _screenToBase(x, y) {
    return [(x - this.W / 2) / this.cam.zoom + this.cam.cx, (y - this.H / 2) / this.cam.zoom + this.cam.cy];
  },

  hitTestCity(x, y) {
    const S = Game.state;
    if (!S) return null;
    const mobile = this.W < 700;
    const radius = mobile ? 23 : 17;
    let best = null, bestScore = 1e9;
    const cam = this.cam;
    for (const c of S.cities) {
      if (!c.basePos) continue;
      const sx = (c.basePos[0] - cam.cx) * cam.zoom + this.W / 2 + this.lastShakeX;
      const sy = (c.basePos[1] - cam.cy) * cam.zoom + this.H / 2 + this.lastShakeY;
      const d = Math.hypot(x - sx, y - sy);
      if (d > radius + (c.tier === 0 ? 3 : 0) + (c.infected > 1e-9 ? 2 : 0)) continue;
      const score = d - (c.tier === 0 ? 2 : 0) - (c.infected > 1e-9 ? 3 : 0);
      if (score < bestScore) { bestScore = score; best = c; }
    }
    return best;
  },

  _bindPointer() {
    const cv = this.canvas;

    cv.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      const p = this._local(e);
      this.pointers.set(e.pointerId, { x: p.x, y: p.y });
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      this.inertia = null;
      if (this.pointers.size === 1) {
        this.pinch = null;
        this.drag = {
          id: e.pointerId, lastX: p.x, lastY: p.y, startX: p.x, startY: p.y,
          startT: performance.now(), lastT: performance.now(), moved: false, vx: 0, vy: 0
        };
        cv.classList.add('is-dragging');
      } else if (this.pointers.size === 2) {
        this.drag = null;
        const pts = [...this.pointers.values()];
        const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        const dist = Math.max(10, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
        this.pinch = { dist, mid, bmid: this._screenToBase(mid.x, mid.y), startZoom: this.cam.zoom };
      }
    });

    cv.addEventListener('pointermove', e => {
      const ptr = this.pointers.get(e.pointerId);
      if (!ptr) {
        if (e.pointerType === 'mouse') {
          const p0 = this._local(e);
          cv.style.cursor = this.hitTestCity(p0.x, p0.y) ? 'pointer' : 'grab';
        }
        return;
      }
      const p = this._local(e);
      ptr.x = p.x; ptr.y = p.y;
      const c = this.cam;

      if (this.pointers.size >= 2 && this.pinch) {
        const pts = [...this.pointers.values()].slice(0, 2);
        const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        const dist = Math.max(10, Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y));
        const z = clamp(this.pinch.startZoom * (dist / this.pinch.dist), MIN_ZOOM, MAX_ZOOM);
        c.zoom = z;
        c.cx = this.pinch.bmid[0] - (mid.x - this.W / 2) / z;
        c.cy = this.pinch.bmid[1] - (mid.y - this.H / 2) / z;
        this._clampActual();
        c.tcx = c.cx; c.tcy = c.cy; c.tzoom = c.zoom;
        return;
      }

      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      const now = performance.now();
      const dx = p.x - d.lastX, dy = p.y - d.lastY;
      const dt = Math.max(1, now - d.lastT);
      if (!d.moved && Math.hypot(p.x - d.startX, p.y - d.startY) > 6) d.moved = true;
      if (d.moved) {
        c.cx -= dx / c.zoom;
        c.cy -= dy / c.zoom;
        this._clampActual();
        c.tcx = c.cx; c.tcy = c.cy; c.tzoom = c.zoom;
        const ivx = -(dx / c.zoom) / dt, ivy = -(dy / c.zoom) / dt;
        d.vx = d.vx * 0.6 + ivx * 0.4;
        d.vy = d.vy * 0.6 + ivy * 0.4;
      }
      d.lastX = p.x; d.lastY = p.y; d.lastT = now;
    });

    const finish = (e, cancelled) => {
      if (!this.pointers.has(e.pointerId)) return;
      const p = this._local(e);
      const countBefore = this.pointers.size;
      this.pointers.delete(e.pointerId);
      try { if (cv.hasPointerCapture(e.pointerId)) cv.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      if (countBefore >= 2 || this.pinch) {
        this.pinch = null;
        this.drag = null;
        cv.classList.remove('is-dragging');
        return;
      }
      const d = this.drag;
      this.drag = null;
      cv.classList.remove('is-dragging');
      if (!d || d.id !== e.pointerId) return;
      const now = performance.now();
      if (!d.moved && !cancelled && now - d.startT < 650) {
        this.inertia = null;
        const city = this.hitTestCity(p.x, p.y);
        if (city) { if (this.onCityTap) this.onCityTap(city); }
        else if (this.onEmptyTap) this.onEmptyTap();
      } else if (!cancelled && now - d.lastT < 90 && Math.hypot(d.vx, d.vy) > 0.035) {
        this.inertia = { vx: clamp(d.vx, -3.2, 3.2), vy: clamp(d.vy, -3.2, 3.2) };
      }
    };
    cv.addEventListener('pointerup', e => finish(e, false));
    cv.addEventListener('pointercancel', e => finish(e, true));
    cv.addEventListener('lostpointercapture', e => { if (this.pointers.has(e.pointerId)) finish(e, true); });

    cv.addEventListener('wheel', e => {
      e.preventDefault();
      const p = this._local(e);
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      this.zoomAtPoint(p.x, p.y, this.cam.zoom * Math.exp(-dy * 0.0012));
    }, { passive: false });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('dblclick', e => e.preventDefault());
  },

  /* ── drawing ─────────────────────────────────────────────────────── */

  draw(now) {
    if (!this.ready || !this.projection) return;
    const ctx = this.ctx;
    const S = Game.state;
    if (!S) return;
    const W = this.W, H = this.H, cam = this.cam, zoom = cam.zoom;
    // Reduced motion: one cached media query, read once per frame; helpers below use this.calm.
    if (!this._motionQuery && typeof window !== 'undefined' && window.matchMedia) this._motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const calm = this.calm = !!(this._motionQuery && this._motionQuery.matches);

    ctx.setTransform(this.DPR, 0, 0, this.DPR, 0, 0);
    ctx.globalAlpha = 1;

    // Deep teal-navy ocean base (terrain raster draws its own ocean over the map rect).
    // Cached per canvas size: no full-screen gradient allocation inside the rAF tick.
    if (!this._bgGrad) {
      const bg = ctx.createRadialGradient(W * 0.5, H * 0.46, Math.min(W, H) * 0.08, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
      bg.addColorStop(0, '#0d2a3c');
      bg.addColorStop(0.55, '#0a2131');
      bg.addColorStop(1, '#05131d');
      this._bgGrad = bg;
    }
    ctx.fillStyle = this._bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Micro-shake
    let shx = 0, shy = 0;
    if (S.shake) {
      const k = (now - S.shake.start) / S.shake.duration;
      if (k >= 1) S.shake = null;
      else {
        const amp = calm ? 0 : S.shake.amp * (1 - k) * (1 - k);
        shx = (Math.sin(now * 0.089) + Math.sin(now * 0.137) * 0.5) * amp;
        shy = (Math.cos(now * 0.101) + Math.sin(now * 0.073) * 0.5) * amp;
      }
    }
    this.lastShakeX = shx;
    this.lastShakeY = shy;

    // Vector geography layer
    ctx.save();
    ctx.translate(W / 2 + shx, H / 2 + shy);
    ctx.scale(zoom, zoom);
    ctx.translate(-cam.cx, -cam.cy);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Topographic relief texture (hypsometric bands, contour lines, shelf) blitted in world space
    this._drawRelief(ctx);

    ctx.lineWidth = 0.55 / zoom;
    ctx.strokeStyle = 'rgba(160, 208, 226, 0.07)';
    ctx.stroke(this.graticulePath);
    ctx.lineWidth = 0.7 / zoom;
    ctx.strokeStyle = 'rgba(176, 218, 232, 0.12)';
    ctx.stroke(this.equatorPath);
    ctx.stroke(this.primePath);

    // Cached offscreen patterns (built once per canvas): ash grain for dead sectors, hazard hatching.
    const pats = this._patterns(ctx);
    const commsS = S.comms || {};
    const isDarkC = name => { const r = commsS[name]; return !!(r && r.state === 'BLACKOUT' && !(r.reconUntilH > S.simHours)); };
    const aiC = S.aiNations && S.aiNations.countries ? S.aiNations.countries : null;
    const hazardNames = new Set();
    if (aiC) {
      for (const name of Object.keys(aiC)) {
        const st = aiC[name]; if (!st) continue;
        const r = commsS[name]; const blackout = !!(r && r.state === 'BLACKOUT');
        if (blackout) { if (isDarkC(name)) hazardNames.add(name); continue; }
        let hz = !!(st.posture && (st.posture.martial || st.posture.curfew)) || !!(st.assets && Object.keys(st.assets.perimeter || {}).length);
        if (!hz) for (const id of st.cityIds || []) { const c = S.byId.get(id); if (!c) continue; if (c.collapsed || c.borderLocked || c.martialLaw || (Game.isCityVisible(c) && (c.infected || 0) / Math.max(0.01, c.pop) >= 0.35)) { hz = true; break; } }
        if (hz) hazardNames.add(name);
      }
    }

    // Infection heat + dead-sector charcoal fill + hazard hatching (cached patterns, no per-frame blur).
    for (const f of this.features) {
      const name = f.properties.name;
      if (isDarkC(name)) {
        // Comms blackout: flat dead charcoal / ash tone with static ash grain and hazard hatching.
        ctx.fillStyle = '#1b1d1e';
        ctx.fill(f.__path);
        ctx.save();
        ctx.globalAlpha = 0.55; ctx.fillStyle = pats.ash; ctx.fill(f.__path);
        ctx.globalAlpha = 0.34; ctx.fillStyle = pats.hatch; ctx.fill(f.__path);
        ctx.restore();
        continue;
      }
      if (hazardNames.has(name)) {
        ctx.save(); ctx.globalAlpha = 0.26; ctx.fillStyle = pats.hatch; ctx.fill(f.__path); ctx.restore();
      }
      const t = f.__t || 0;
      if (t > 0.01) {
        ctx.fillStyle = `rgba(140, 22, 26, ${(Math.pow(t, 0.85) * 0.56).toFixed(3)})`;
        ctx.fill(f.__path);
      }
    }
    // Exact world-atlas country borders on top of the relief.
    ctx.lineWidth = 0.72 / zoom;
    for (const f of this.features) {
      ctx.strokeStyle = f.__border || '#16261f';
      ctx.stroke(f.__path);
    }
    // Barbed / razor-wire borders hugging the real country polygon (sealed, isolated or dark) — no rings.
    if (aiC) {
      for (const f of this.features) {
        const name = f.properties.name; const st = aiC[name]; if (!st) continue;
        const sealedAI = !!(st.posture && st.posture.border === 'SEALED');
        if (!(sealedAI || st.jca === 'ISOLATED' || isDarkC(name))) continue;
        ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
        ctx.lineWidth = 3.4 / zoom; ctx.strokeStyle = 'rgba(5, 8, 8, 0.85)'; ctx.stroke(f.__path);
        ctx.lineWidth = 1.5 / zoom; ctx.strokeStyle = 'rgba(236, 214, 158, 0.92)'; ctx.setLineDash([3.8 / zoom, 2.8 / zoom]); ctx.stroke(f.__path);
        ctx.lineWidth = 1.1 / zoom; ctx.strokeStyle = 'rgba(14, 16, 16, 0.9)'; ctx.setLineDash([1.3 / zoom, 4.4 / zoom]); ctx.lineDashOffset = 2.2 / zoom; ctx.stroke(f.__path);
        ctx.setLineDash([]); ctx.lineDashOffset = 0;
      }
      ctx.lineCap = 'round';
    }
    if (S.selectedCity) {
      const sf = this.features.find(f => f.properties.name === S.selectedCity.country);
      if (sf) {
        ctx.lineWidth = 2.4 / zoom;
        ctx.strokeStyle = 'rgba(6, 14, 16, 0.7)';
        ctx.stroke(sf.__path);
        ctx.lineWidth = 1.25 / zoom;
        ctx.strokeStyle = 'rgba(244, 250, 250, 0.92)';
        ctx.stroke(sf.__path);
      }
    }
    ctx.restore();

    const px = p => (p[0] - cam.cx) * zoom + W / 2 + shx;
    const py = p => (p[1] - cam.cy) * zoom + H / 2 + shy;

    // Sun-driven night side + twilight band from the sim clock: one soft shade under all markers and labels.
    this._drawNight(ctx, S, px, py);
    this._drawEdgeLabels(ctx, shx, shy);
    this._drawRadarSweep(ctx, S, now, px, py, zoom);

    const routeScr = [];
    for (const r of Game.routes) {
      const ax = px(r.a.basePos), ay = py(r.a.basePos);
      const bx = px(r.b.basePos), by = py(r.b.basePos);
      const cx = px(r.cp), cy = py(r.cp);
      const minX = Math.min(ax, bx, cx), maxX = Math.max(ax, bx, cx);
      const minY = Math.min(ay, by, cy), maxY = Math.max(ay, by, cy);
      if (maxX < -44 || minX > W + 44 || maxY < -44 || minY > H + 44) continue;
      routeScr.push({ r, ax, ay, cx, cy, bx, by, active: false });
    }
    this._drawRoutes(ctx, routeScr, S, now, zoom);
    const whoPos = this._drawWhoFlights(ctx, S, now, px, py, zoom);
    // Grounded defense layer: searchlight cones, checkpoint chevrons, NATO unit tokens.
    this._drawDefenseLayer(ctx, S, now, px, py, zoom);
    // Autonomous AI mobilization: jets, C-130 airlifts, helicopters, ground columns on real paths.
    this._drawAiOps(ctx, S, now, px, py, zoom);
    this._drawEffects(ctx, S, now, px, py, zoom);
    this._drawFloats(ctx, S, now, px, py, zoom);
    this._drawVectors(ctx, S, now, px, py);
    this._drawConvoys(ctx, S, now, px, py, zoom);
    this._drawHqArk(ctx, S, now, px, py, zoom);
    this._drawCloseIn(ctx, S, now, px, py, zoom);
    this._drawEscalation(ctx, S, now, px, py);
    this._drawCities(ctx, S, px, py, zoom);
    this._drawSpecialMarkers(ctx, S, now, px, py, zoom);
    this._drawWhoMarkers(ctx, whoPos);
    this._drawSelection(ctx, S, now, px, py);
    this._drawLabels(ctx, S, now, px, py, zoom);
    // Dead-sector stamps: COMMS LOST + frozen LAST PING over blacked-out countries.
    this._drawCommsStamps(ctx, S, now, px, py, zoom);

    if (S.effects.length && now - S.effects[0].start > 2000) S.effects = S.effects.filter(e => now - e.start < e.duration + 80);
    if (Array.isArray(S.floats) && S.floats.length && now - S.floats[0].start > 2200) S.floats = S.floats.filter(f => now - f.start < (f.duration || 1700) + 80);
    if (S.vectors.length && now - S.vectors[0].start > 2000) S.vectors = S.vectors.filter(v => now - v.start < v.duration + 80);
  },

  /* ── day/night shade + one-shot escalation pings ─────────────────── */

  // Split an unwrapped longitude interval (width <= 360) into ranges inside [-180, 180].
  _lonRanges(u0, u1) {
    const out = [];
    let a = u0, b = u1;
    while (a < -180) { a += 360; b += 360; }
    while (a >= 180) { a -= 360; b -= 360; }
    if (b <= 180) out.push([a, b]);
    else { out.push([a, 180]); if (b - 360 > -180) out.push([-180, b - 360]); }
    return out;
  },

  _fillLonBand(ctx, lon0, lon1, px, py, fill) {
    if (lon1 - lon0 < 0.01) return;
    ctx.beginPath();
    let first = true;
    for (let lat = -84; lat <= 84; lat += 4) {
      const q = this.projection([lon0, lat]);
      if (!q || !isFinite(q[0]) || !isFinite(q[1])) continue;
      const x = px(q), y = py(q);
      if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
    }
    for (let lat = 84; lat >= -84; lat -= 4) {
      const q = this.projection([lon1, lat]);
      if (!q || !isFinite(q[0]) || !isFinite(q[1])) continue;
      ctx.lineTo(px(q), py(q));
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  },

  // Night side of the globe for the current sim clock. The sun sits at 0 deg longitude at 12:00 UTC;
  // the night half starts at the dawn terminator (subsolar lon + 90) and runs 180 deg east.
  // Soft edges come from two flat alphas: full night plus a 9 deg twilight strip on the day side.
  _drawNight(ctx, S, px, py) {
    if (!this.projection || typeof S.simHours !== 'number' || !isFinite(S.simHours)) return;
    const hour = ((S.simHours % 24) + 24) % 24;
    const subLon = (12 - hour) * 15; // subsolar longitude in degrees
    const norm = l => ((l + 540) % 360) - 180;
    const start = norm(subLon + 90); // dawn terminator; night runs east from here
    ctx.save();
    for (const [a, b] of this._lonRanges(start, start + 180)) {
      this._fillLonBand(ctx, a, b, px, py, 'rgba(2, 6, 12, 0.20)');
    }
    for (const [a, b] of this._lonRanges(start - 9, start)) {
      this._fillLonBand(ctx, a, b, px, py, 'rgba(2, 6, 12, 0.10)');
    }
    for (const [a, b] of this._lonRanges(start + 180, start + 189)) {
      this._fillLonBand(ctx, a, b, px, py, 'rgba(2, 6, 12, 0.10)');
    }
    ctx.restore();
  },

  // One-shot pings when a city newly crosses 10% / 35% / 70% infection. Diamonds, not circles,
  // so they never read as the existing report/jump effect rings. State-bound: a new match (new S)
  // clears both the seen marks and live pings, so nothing leaks across runs.
  _drawEscalation(ctx, S, now, px, py) {
    const TH = [0.10, 0.35, 0.70];
    const DUR = 1500;
    if (!this._esc || this._esc.state !== S) this._esc = { state: S, seen: new Map() };
    const seen = this._esc.seen;
    const pings = this._pings || (this._pings = []);
    if (pings.length) {
      let w = 0;
      for (let i = 0; i < pings.length; i++) if (now - pings[i].start < DUR + 80) pings[w++] = pings[i];
      pings.length = w;
    }
    for (const c of S.cities) {
      if (!c || !c.basePos || !c.pop || c.pop <= 0) continue;
      const ratio = clamp((c.infected || 0) / c.pop, 0, 1);
      let mask = 0;
      for (let i = 0; i < 3; i++) if (ratio >= TH[i]) mask |= (1 << i);
      const prevMask = seen.get(c.id);
      if (prevMask === undefined) { seen.set(c.id, mask); continue; } // first look at this city: seed silently
      if (mask === prevMask) continue;
      seen.set(c.id, mask);
      const vis = Game.isCityVisible(c);
      if (!vis || this._isDark(S, c.country)) continue;
      let step = -1;
      for (let i = 2; i >= 0; i--) if ((mask & ~prevMask) & (1 << i)) { step = i; break; }
      if (step < 0) continue;
      if (pings.length >= 28) pings.shift();
      pings.push({ x0: c.basePos[0], y0: c.basePos[1], start: now, step });
    }
    if (!pings.length) return;
    const cols = ['246, 200, 96', '242, 142, 84', '238, 92, 80'];
    ctx.save();
    ctx.lineJoin = 'miter';
    for (const p of pings) {
      const k = clamp((now - p.start) / DUR, 0, 1);
      if (k >= 1) continue;
      const x = px([p.x0, p.y0]), y = py([p.x0, p.y0]);
      if (x < -50 || x > this.W + 50 || y < -50 || y > this.H + 50) continue;
      const col = cols[p.step];
      const r0 = 7.5 + p.step * 1.5;
      const r = this.calm ? r0 : r0 + (27 + p.step * 7) * (1 - Math.pow(1 - k, 3));
      const a = this.calm ? (1 - k) * 0.85 : Math.pow(1 - k, 1.6) * 0.95;
      const diamond = rr => { ctx.beginPath(); ctx.moveTo(x, y - rr); ctx.lineTo(x + rr, y); ctx.lineTo(x, y + rr); ctx.lineTo(x - rr, y); ctx.closePath(); };
      // Dark under-stroke keeps the ping readable on bright land, fire glow and heat fills.
      diamond(r);
      ctx.strokeStyle = `rgba(3, 7, 9, ${(0.6 * a).toFixed(3)})`;
      ctx.lineWidth = 3.4;
      ctx.stroke();
      diamond(r);
      ctx.strokeStyle = `rgba(${col}, ${a.toFixed(3)})`;
      ctx.lineWidth = p.step === 2 ? 1.7 : 1.3;
      ctx.stroke();
      if (p.step === 2) {
        diamond(r * 0.56);
        ctx.strokeStyle = `rgba(${col}, ${(a * 0.6).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    ctx.restore();
  },

  _drawEdgeLabels(ctx, shx, shy) {
    const cam = this.cam, zoom = cam.zoom, W = this.W, H = this.H;
    const maxD = 5 + zoom * 3.4;
    ctx.font = `500 7.5px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 1;

    // Latitude labels meet the left and right screen edges.
    for (const g of this.edgeSamples.lats) {
      for (const side of [0, 1]) {
        const edgeX = side === 0 ? 0 : W;
        let best = null, bestD = maxD;
        for (const p of g.pts) {
          const sx = (p[0] - cam.cx) * zoom + W / 2 + shx;
          const sy = (p[1] - cam.cy) * zoom + H / 2 + shy;
          if (sy < 54 || sy > H - 46) continue;
          const d = Math.abs(sx - edgeX);
          if (d < bestD) { bestD = d; best = sy; }
        }
        if (best == null) continue;
        const y = Math.round(best) + 0.5;
        const dir = side === 0 ? 1 : -1;
        ctx.strokeStyle = 'rgba(147,177,194,0.34)';
        ctx.beginPath(); ctx.moveTo(edgeX, y); ctx.lineTo(edgeX + dir * 5, y); ctx.stroke();
        ctx.fillStyle = 'rgba(152,181,198,0.5)';
        ctx.textAlign = side === 0 ? 'left' : 'right';
        ctx.fillText(g.label, edgeX + dir * 8, y);
      }
    }

    // Longitude labels meet the top screen edge.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const g of this.edgeSamples.lons) {
      let best = null, bestD = maxD;
      for (const p of g.pts) {
        const sx = (p[0] - cam.cx) * zoom + W / 2 + shx;
        const sy = (p[1] - cam.cy) * zoom + H / 2 + shy;
        if (sx < 16 || sx > W - 16 || sy > H - 52) continue;
        const d = Math.abs(sy);
        if (d < bestD) { bestD = d; best = sx; }
      }
      if (best == null) continue;
      const x = Math.round(best) + 0.5;
      ctx.strokeStyle = 'rgba(147,177,194,0.34)';
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 5); ctx.stroke();
      ctx.fillStyle = 'rgba(152,181,198,0.5)';
      ctx.fillText(g.label, x, 8);
    }
  },

  _drawRadarSweep(ctx, S, now, px, py, zoom) {
    const W = this.W, H = this.H;
    const hq = S && S.role === 'c2' && !S.hqLost && S.hqCityId ? S.byId.get(S.hqCityId) : null;
    const cx = hq && hq.basePos ? px(hq.basePos) : W * 0.5;
    const cy = hq && hq.basePos ? py(hq.basePos) : H * 0.5;
    const R = Math.hypot(W, H) * 0.62 * clamp(zoom, 0.85, 2.4);
    const ang = this.calm ? -0.7 : now * 0.00042 - 0.7;
    const slices = 26, span = 0.8, step = span / slices;
    for (let i = 0; i < slices; i++) {
      const a1 = ang - i * step, a2 = a1 - step * 1.03;
      const fade = 1 - i / slices;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R, a2, a1);
      ctx.closePath();
      ctx.fillStyle = `rgba(110, 210, 220, ${(0.032 * fade * fade).toFixed(4)})`;
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(150, 230, 240, 0.15)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120, 205, 220, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.55, 0, TAU);
    ctx.stroke();
  },

  _drawRoutes(ctx, routeScr, S, now, zoom) {
    ctx.lineCap = 'round';
    ctx.setLineDash([]);

    // Inactive corridors
    for (const s of routeScr) {
      const r = s.r;
      const open = !r.a.borderLocked && !r.b.borderLocked;
      const aVis = Game.isCityVisible(r.a), bVis = Game.isCityVisible(r.b);
      const pa = aVis ? r.a.infected / r.a.pop : 0, pb = bVis ? r.b.infected / r.b.pop : 0;
      const roomA = r.a.pop - r.a.infected, roomB = r.b.pop - r.b.infected;
      const active = open && (
        (pa > 0.008 && roomB > r.b.pop * 0.02) ||
        (pb > 0.008 && roomA > r.a.pop * 0.02)
      );
      s.active = active;
      s.pa = pa;
      s.pb = pb;
      if (active) continue;
      ctx.beginPath();
      ctx.moveTo(s.ax, s.ay);
      ctx.quadraticCurveTo(s.cx, s.cy, s.bx, s.by);
      if (r.type === 'sea') {
        ctx.setLineDash([2, 4]);
        ctx.strokeStyle = 'rgba(97,139,163,0.16)';
      } else {
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(88,128,153,0.125)';
      }
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Active infection corridors + animated tracer pulses
    for (const s of routeScr) {
      if (!s.active) continue;
      const r = s.r;
      const pa = s.pa, pb = s.pb;
      const aOrigin = pa >= pb;
      const op = Math.max(pa, pb);
      const ox = aOrigin ? s.ax : s.bx, oy = aOrigin ? s.ay : s.by;
      const dx = aOrigin ? s.bx : s.ax, dy = aOrigin ? s.by : s.ay;
      const strength = clamp(op * 1.8, 0.16, 0.62);

      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(s.cx, s.cy, dx, dy);
      ctx.setLineDash(r.type === 'sea' ? [4, 3] : []);
      ctx.strokeStyle = `rgba(198,78,74,${(strength * (r.type === 'sea' ? 0.8 : 0.68)).toFixed(3)})`;
      ctx.lineWidth = 0.95 + 0.45 * clamp(op * 2, 0, 1);
      ctx.stroke();
      ctx.setLineDash([]);

      const n = zoom < 1.1 ? 1 : (op > 0.22 ? 2 : 1);
      const speed = (0.06 + 0.1 * clamp(op, 0, 0.7)) * r.rate;
      for (let k = 0; k < n; k++) {
        const t = ((now / 1000) * speed + r.phase + k / n) % 1;
        for (let d = 2; d >= 0; d--) {
          const tt = t - d * 0.014;
          if (tt < 0 || tt > 1) continue;
          const q = quadPoint(ox, oy, s.cx, s.cy, dx, dy, tt);
          ctx.beginPath();
          ctx.arc(q[0], q[1], d === 0 ? 2.25 : 1.7 - d * 0.38, 0, TAU);
          ctx.fillStyle = d === 0 ? 'rgba(237,128,120,0.9)' : `rgba(214,92,86,${(0.45 - d * 0.12).toFixed(2)})`;
          ctx.fill();
        }
      }
    }
  },

  _drawWhoFlights(ctx, S, now, px, py, zoom) {
    const positions = [];
    ctx.lineCap = 'round';
    S.who.forEach((u, i) => {
      const pos = { x: 0, y: 0, ang: 0, enroute: false, active: false, standby: false, cityId: null, progress: 0 };
      if (u.status === 'EN_ROUTE' || u.status === 'RETURN') {
        const from = S.byId.get(u.from) || S.byId.get(u.home);
        const to = S.byId.get(u.target) || from;
        if (!from || !to) { positions.push(pos); return; }
        const cp = this.arcCtrl(from.basePos, to.basePos);
        const t = clamp((S.simHours - u.departH) / Math.max(0.01, u.arriveH - u.departH), 0, 1);
        const f = [px(from.basePos), py(from.basePos)];
        const d = [px(to.basePos), py(to.basePos)];
        const c = [px(cp), py(cp)];
        ctx.beginPath();
        ctx.moveTo(f[0], f[1]);
        ctx.quadraticCurveTo(c[0], c[1], d[0], d[1]);
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = u.status === 'RETURN' ? 'rgba(126,160,182,0.45)' : 'rgba(92,174,137,0.55)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.setLineDash([]);
        const q = quadPoint(f[0], f[1], c[0], c[1], d[0], d[1], t);
        const q2 = quadPoint(f[0], f[1], c[0], c[1], d[0], d[1], Math.min(1, t + 0.012));
        pos.x = q[0]; pos.y = q[1];
        pos.ang = Math.atan2(q2[1] - q[1], q2[0] - q[0]);
        pos.enroute = true;
        pos.progress = t;
      } else {
        const loc = S.byId.get(u.location || u.home) || S.byId.get(u.home);
        if (!loc) { positions.push(pos); return; }
        const sx = px(loc.basePos), sy = py(loc.basePos);
        if (u.status === 'ACTIVE') {
          const ang = now * 0.0005 + i * 2.094;
          pos.x = sx + Math.cos(ang) * 15;
          pos.y = sy + Math.sin(ang) * 15;
          pos.ang = ang + Math.PI / 2;
          pos.active = true;
          pos.cityId = loc.id;
        } else {
          pos.x = sx + 10;
          pos.y = sy + 10;
          pos.standby = true;
        }
      }
      positions.push(pos);
    });
    return positions;
  },

  _drawEffects(ctx, S, now, px, py, zoom) {
    const scale = 0.86 + 0.14 * clamp(zoom, 1, 3);
    for (const e of S.effects) {
      const p = (now - e.start) / e.duration;
      if (p < 0 || p >= 1) continue;
      // No AI-looking vector rings: border-lock pulses are deleted, and dead sectors emit no effects.
      if (e.type === 'lock') continue;
      const c = S.byId.get(e.cityId);
      if (!c) continue;
      if (this._isDark(S, c.country)) continue;
      const x = px(c.basePos), y = py(c.basePos);
      const ease = 1 - Math.pow(1 - p, 3);
      const rad = e.r0 + (e.r1 - e.r0) * ease * scale;
      const alpha = e.alpha * Math.pow(1 - p, 1.35);

      ctx.strokeStyle = `rgba(${e.color},${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.8 * (1 - p) + 0.5;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.stroke();

      if (p > 0.12) {
        const p2 = (p - 0.12) / 0.88;
        const rad2 = e.r0 + (e.r1 * 0.72 - e.r0) * (1 - Math.pow(1 - p2, 3)) * scale;
        const a2 = e.alpha * 0.55 * Math.pow(1 - p2, 1.4);
        ctx.strokeStyle = `rgba(${e.color},${a2.toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(x, y, rad2, 0, TAU); ctx.stroke();
      }

      if ((e.type === 'strike' || e.type === 'bomber') && p < 0.34) {
        const pf = 1 - p / 0.34;
        ctx.fillStyle = `rgba(255,131,78,${(0.06 * pf).toFixed(3)})`;
        ctx.fillRect(0, 0, this.W, this.H);
        ctx.fillStyle = `rgba(255,172,110,${(0.20 * pf).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(x, y, rad * 0.38, 0, TAU); ctx.fill();
        ctx.fillStyle = `rgba(255, 238, 206,${(0.34 * pf).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(x, y, Math.max(3, rad * 0.14), 0, TAU); ctx.fill();
        const rr = rad * 0.92;
        ctx.strokeStyle = `rgba(247,174,124,${(0.75 * pf).toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(x - rr, y); ctx.lineTo(x - rr * 0.72, y);
        ctx.moveTo(x + rr * 0.72, y); ctx.lineTo(x + rr, y);
        ctx.moveTo(x, y - rr); ctx.lineTo(x, y - rr * 0.72);
        ctx.moveTo(x, y + rr * 0.72); ctx.lineTo(x, y + rr);
        ctx.stroke();
      } else if (p < 0.32) {
        // Hit flash: bright core + tinted bloom so every strike reads on the map at once.
        const pf = 1 - p / 0.32;
        ctx.fillStyle = `rgba(${e.color},${(0.30 * pf).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(x, y, rad * 0.34 + 2, 0, TAU); ctx.fill();
        ctx.fillStyle = `rgba(255, 250, 238,${(0.26 * pf).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(x, y, Math.max(2, rad * 0.11), 0, TAU); ctx.fill();
      }
    }
  },

  _drawFloats(ctx, S, now, px, py, zoom) {
    const list = S.floats;
    if (!Array.isArray(list) || !list.length) return;
    const W = this.W, H = this.H;
    const fontMain = `700 10.5px ${FONT}`;
    const fontSub = `600 8px ${FONT}`;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      const dur = f.duration || 1700;
      const p = (now - f.start) / dur;
      if (p < 0 || p >= 1) continue;
      const c = S.byId.get(f.cityId);
      if (!c || !c.basePos) continue;
      // Stack simultaneous popups on the same city.
      let stack = 0;
      for (let j = 0; j < i; j++) {
        const g = list[j];
        if (g.cityId === f.cityId && now - g.start < (g.duration || 1700)) stack++;
      }
      const x = px(c.basePos);
      const y = py(c.basePos) - 20 - stack * 26;
      if (x < -90 || x > W + 90 || y < -50 || y > H + 50) continue;
      const ease = 1 - Math.pow(1 - p, 3);
      const yy = y - ease * (f.rise || 30);
      const alpha = p < 0.12 ? p / 0.12 : p > 0.68 ? Math.max(0, 1 - (p - 0.68) / 0.32) : 1;
      if (alpha <= 0.01) continue;
      const col = f.color || '232,196,104';
      ctx.font = f.sub ? fontMain : fontSub;
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = `rgba(3, 6, 8, ${(0.86 * alpha).toFixed(3)})`;
      ctx.strokeText(f.text, x, yy);
      ctx.fillStyle = `rgba(${col}, ${alpha.toFixed(3)})`;
      ctx.fillText(f.text, x, yy);
      if (f.sub) {
        ctx.font = fontSub;
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = `rgba(3, 6, 8, ${(0.86 * alpha).toFixed(3)})`;
        ctx.strokeText(f.sub, x, yy + 12);
        ctx.fillStyle = `rgba(226, 232, 236, ${(0.86 * alpha).toFixed(3)})`;
        ctx.fillText(f.sub, x, yy + 12);
      }
    }
    ctx.restore();
  },

  // Military convoys / airlift flying between cities, driven by S.military.convoys (sim hours, not rAF).
  _drawConvoys(ctx, S, now, px, py, zoom) {
    const M = S && S.military;
    if (!M || !Array.isArray(M.convoys) || !M.convoys.length) return;
    const FONT = 'IBM Plex Mono, monospace';
    for (const cv of M.convoys) {
      const from = S.byId.get(cv.fromCityId), to = S.byId.get(cv.toCityId);
      if (!from || !to) continue;
      const ax = px(from.basePos), ay = py(from.basePos), bx = px(to.basePos), by = py(to.basePos);
      const span = Math.max(0.001, cv.arriveH - cv.departH);
      const k = Math.max(0, Math.min(1, (S.simHours - cv.departH) / span));
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      const dx = bx - ax, dy = by - ay;
      const len = Math.hypot(dx, dy) || 1;
      const arc = Math.min(90, len * 0.22);
      const cx = mx - (dy / len) * arc, cy = my + (dx / len) * arc;
      const q = (t) => ({ x: (1 - t) * (1 - t) * ax + 2 * (1 - t) * t * cx + t * t * bx, y: (1 - t) * (1 - t) * ay + 2 * (1 - t) * t * cy + t * t * by });
      const col = cv.mode === 'AIRLIFT' ? 'rgba(240,196,92,0.95)' : 'rgba(150,222,196,0.95)';
      // route trace
      ctx.save();
      ctx.strokeStyle = cv.mode === 'AIRLIFT' ? 'rgba(240,196,92,0.42)' : 'rgba(150,222,196,0.38)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash(cv.mode === 'AIRLIFT' ? [5, 4] : [2, 3]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(cx, cy, bx, by);
      ctx.stroke();
      ctx.setLineDash([]);
      // moving marker
      const p = q(k);
      const p2 = q(Math.min(1, k + 0.02));
      const ang = Math.atan2(p2.y - p.y, p2.x - p.x);
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.fillStyle = cv.mode === 'AIRLIFT' ? '#f2c660' : '#9fe0c4';
      if (cv.mode === 'AIRLIFT') {
        ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-4, -4.4); ctx.lineTo(-1.5, 0); ctx.lineTo(-4, 4.4); ctx.closePath(); ctx.fill();
      } else {
        ctx.fillRect(-4.5, -2.8, 8, 5.6);
        ctx.fillStyle = 'rgba(8,14,18,0.85)'; ctx.fillRect(-1.5, -1.8, 3, 3.6);
      }
      ctx.rotate(-ang);
      // ETA tag
      if (zoom >= 1.15) {
        ctx.font = `600 8.5px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        const etaTxt = `ETA ${Math.max(0.1, cv.arriveH - S.simHours).toFixed(1)}H`;
        const tw = ctx.measureText(etaTxt).width;
        ctx.fillStyle = 'rgba(5,10,14,0.72)';
        ctx.fillRect(-tw / 2 - 4, -15, tw + 8, 11);
        ctx.fillStyle = col;
        ctx.fillText(etaTxt, 0, -5);
        ctx.textAlign = 'start';
      }
      ctx.restore();
    }
  },

  _drawVectors(ctx, S, now, px, py) {
    for (const v of S.vectors) {
      const p = (now - v.start) / v.duration;
      if (p < 0 || p >= 1) continue;
      const from = S.byId.get(v.fromId), to = S.byId.get(v.toId);
      if (!from || !to || !v.route) continue;
      if (!Game.isCityVisible(from) || !Game.isCityVisible(to)) continue;
      const f = [px(from.basePos), py(from.basePos)];
      const t = [px(to.basePos), py(to.basePos)];
      const c = [px(v.route.cp), py(v.route.cp)];
      const head = clamp(p, 0, 1);
      for (let k = 3; k >= 0; k--) {
        const tp = head - k * 0.024;
        if (tp < 0) continue;
        const q = quadPoint(f[0], f[1], c[0], c[1], t[0], t[1], tp);
        const a = (1 - p * 0.6) * (k === 0 ? 0.95 : 0.5 - k * 0.1);
        ctx.fillStyle = v.kind === 'refugee'
          ? `rgba(214,180,126,${a.toFixed(3)})`
          : v.covert ? `rgba(226,176,96,${a.toFixed(3)})` : `rgba(240,134,124,${a.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(q[0], q[1], k === 0 ? 2.8 : 2.2 - k * 0.35, 0, TAU); ctx.fill();
      }
    }
  },

  // Command-ark radar rings around the Main HQ, the in-flight ark vector and the squad ground-sweep marker.
  _drawHqArk(ctx, S, now, px, py, zoom) {
    if (S.role !== 'c2') return;
    const W = this.W, H = this.H;
    const hq = S.hqCityId ? S.byId.get(S.hqCityId) : null;
    const inFlight = !!S.hqMove;
    if (hq && !S.hqLost && this.projection) {
      const baseX = px(hq.basePos), baseY = py(hq.basePos);
      // Screen-space ring radius: project points HQ_RING_KM away on three bearings, keep the largest span.
      const R_KM = HQ_RING_KM;
      const dLat = R_KM / 111.32;
      const dLon = Math.min(179, R_KM / (111.32 * Math.max(0.25, Math.cos(hq.lat * Math.PI / 180))));
      let radPx = 0;
      for (const [lonO, latO] of [[hq.lon + dLon, hq.lat], [hq.lon - dLon, hq.lat], [hq.lon, Math.min(84, hq.lat + dLat)]]) {
        const q = this.projection([lonO, latO]);
        if (q && isFinite(q[0]) && isFinite(q[1])) radPx = Math.max(radPx, Math.hypot(q[0] - hq.basePos[0], q[1] - hq.basePos[1]));
      }
      const R = radPx * zoom;
      if (R > 8 && baseX > -R - 40 && baseX < W + R + 40 && baseY > -R - 40 && baseY < H + R + 40) {
        const dim = inFlight ? 0.55 : 1;
        ctx.save();
        ctx.lineCap = 'butt';
        const g = ctx.createRadialGradient(baseX, baseY, R * 0.05, baseX, baseY, R);
        g.addColorStop(0, `rgba(110, 210, 220, ${(0.075 * dim).toFixed(3)})`);
        g.addColorStop(0.6, `rgba(110, 210, 220, ${(0.028 * dim).toFixed(3)})`);
        g.addColorStop(1, 'rgba(110, 210, 220, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(baseX, baseY, R, 0, TAU); ctx.fill();
        // Outer early-warning ring + faint echo.
        ctx.strokeStyle = `rgba(110, 215, 228, ${(0.46 * dim).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(baseX, baseY, R, 0, TAU); ctx.stroke();
        ctx.strokeStyle = `rgba(110, 215, 228, ${(0.16 * dim).toFixed(2)})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(baseX, baseY, R + 7, 0, TAU); ctx.stroke();
        // Inner radar rings: dashed middle, dotted core.
        ctx.setLineDash([5, 5]);
        ctx.lineDashOffset = -now * 0.008;
        ctx.strokeStyle = `rgba(110, 215, 228, ${(0.3 * dim).toFixed(2)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(baseX, baseY, R * 0.66, 0, TAU); ctx.stroke();
        ctx.setLineDash([2, 4]);
        ctx.lineDashOffset = now * 0.006;
        ctx.strokeStyle = `rgba(110, 215, 228, ${(0.24 * dim).toFixed(2)})`;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(baseX, baseY, R * 0.33, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        // Slow radar sweep wedge.
        const ang = this.calm ? -0.7 : now * 0.00042 - 0.7;
        for (let i = 0; i < 10; i++) {
          const a1 = ang - i * 0.06, a2 = a1 - 0.062;
          ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.arc(baseX, baseY, R, a2, a1); ctx.closePath();
          ctx.fillStyle = `rgba(120, 220, 232, ${((1 - i / 10) * 0.04 * dim).toFixed(3)})`;
          ctx.fill();
        }
        ctx.strokeStyle = `rgba(150, 232, 242, ${(0.2 * dim).toFixed(2)})`;
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(baseX, baseY); ctx.lineTo(baseX + Math.cos(ang) * R, baseY + Math.sin(ang) * R); ctx.stroke();
        // Rotating bearing ticks on the outer ring.
        const rot = this.calm ? 0 : now * 0.00012;
        ctx.strokeStyle = `rgba(110, 215, 228, ${(0.5 * dim).toFixed(2)})`;
        ctx.lineWidth = 1.2;
        for (let k = 0; k < 12; k++) {
          const a = rot + k * Math.PI / 6;
          const ca = Math.cos(a), sa = Math.sin(a);
          const len = k % 3 === 0 ? 7 : 4;
          ctx.beginPath();
          ctx.moveTo(baseX + ca * (R - len), baseY + sa * (R - len));
          ctx.lineTo(baseX + ca * (R + 2), baseY + sa * (R + 2));
          ctx.stroke();
        }
        if (R > 70) {
          const lbl = `ARK RADAR // ${R_KM} KM // EARLY WARN + AIR CD ×${HQ_RING_AIR_MULT}`;
          ctx.font = `600 7.5px ${FONT}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillStyle = `rgba(8, 12, 14, ${(0.78 * dim).toFixed(2)})`;
          ctx.fillText(lbl, baseX + 0.8, baseY - R + 13.8);
          ctx.fillStyle = `rgba(150, 226, 238, ${(0.8 * dim).toFixed(2)})`;
          ctx.fillText(lbl, baseX, baseY - R + 13);
        }
        ctx.restore();
      }
    }

    // In-flight command ark: dashed flight arc, traversed path, moving ark glyph, target beacon.
    if (inFlight) {
      const mv = S.hqMove;
      const from = S.byId.get(mv.fromId), to = S.byId.get(mv.toId);
      if (from && to) {
        const a = from.basePos, b = to.basePos;
        const cp = this.arcCtrl(a, b);
        const t = clamp((S.simHours - mv.departH) / Math.max(0.01, mv.arriveH - mv.departH), 0, 1);
        const ax = px(a), ay = py(a), bx = px(b), by = py(b), cx = px(cp), cy = py(cp);
        const bez = u => [
          (1 - u) * (1 - u) * ax + 2 * (1 - u) * u * cx + u * u * bx,
          (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * cy + u * u * by
        ];
        const pulse = this.calm ? 0.5 : 0.5 + 0.5 * Math.sin(now * 0.008);
        ctx.save();
        ctx.setLineDash([6, 5]);
        ctx.lineDashOffset = -now * 0.012;
        ctx.strokeStyle = 'rgba(232, 196, 104, 0.5)';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(cx, cy, bx, by); ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(120, 222, 236, 0.85)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        const steps = Math.max(2, Math.round(t * 24));
        for (let i = 0; i <= steps; i++) {
          const p = bez((i / steps) * t);
          if (i === 0) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
        }
        ctx.stroke();
        const cur = bez(t);
        const head = Math.atan2(2 * (1 - t) * (cy - ay) + 2 * t * (by - cy), 2 * (1 - t) * (cx - ax) + 2 * t * (bx - cx));
        const glow = ctx.createRadialGradient(cur[0], cur[1], 1, cur[0], cur[1], 20);
        glow.addColorStop(0, `rgba(232, 196, 104, ${(0.45 + 0.2 * pulse).toFixed(3)})`);
        glow.addColorStop(1, 'rgba(232, 196, 104, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(cur[0], cur[1], 20, 0, TAU); ctx.fill();
        ctx.save();
        ctx.translate(cur[0], cur[1]);
        ctx.rotate(head);
        ctx.fillStyle = '#101a20';
        ctx.strokeStyle = '#f2d78a';
        ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -5.2); ctx.lineTo(-3, 0); ctx.lineTo(-6, 5.2); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#8fe6f2';
        ctx.beginPath(); ctx.arc(0, 0, 1.7, 0, TAU); ctx.fill();
        ctx.restore();
        // Destination beacon.
        ctx.strokeStyle = `rgba(232, 196, 104, ${(0.5 + 0.35 * pulse).toFixed(2)})`;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.arc(bx, by, 16 + pulse * 3, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(130, 228, 242, 0.7)';
        ctx.beginPath(); ctx.arc(bx, by, 22 + pulse * 2, 0, TAU); ctx.stroke();
        const eta = Math.max(1, Math.ceil(mv.arriveH - S.simHours));
        const lbl = `COMMAND ARK // ETA ${eta}H`;
        ctx.font = `600 7.5px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = 'rgba(8, 12, 14, 0.8)';
        ctx.fillText(lbl, bx + 0.8, by - 27.2);
        ctx.fillStyle = '#f2d78a';
        ctx.fillText(lbl, bx, by - 28);
        ctx.restore();
      }
    }

    // Squad ground-sweep op: progress ring + dashed halo around the target city.
    const ms = S.squadMission;
    if (ms) {
      const c = S.byId.get(ms.cityId);
      if (c) {
        const x = px(c.basePos), y = py(c.basePos);
        if (x > -40 && x < W + 40 && y > -40 && y < H + 40) {
          const prog = clamp((S.simHours - ms.departH) / Math.max(0.01, ms.returnH - ms.departH), 0, 1);
          const pulse = this.calm ? 0.5 : 0.5 + 0.5 * Math.sin(now * 0.007);
          ctx.save();
          ctx.strokeStyle = 'rgba(10, 14, 16, 0.7)';
          ctx.lineWidth = 3.2;
          ctx.beginPath(); ctx.arc(x, y, 17, 0, TAU); ctx.stroke();
          ctx.strokeStyle = 'rgba(232, 196, 104, 0.32)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(x, y, 17, 0, TAU); ctx.stroke();
          ctx.strokeStyle = `rgba(120, 228, 170, ${(0.8 + 0.2 * pulse).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(x, y, 17, -Math.PI / 2, -Math.PI / 2 + TAU * prog); ctx.stroke();
          ctx.strokeStyle = `rgba(232, 196, 104, ${(0.35 + 0.3 * pulse).toFixed(2)})`;
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 3]);
          ctx.beginPath(); ctx.arc(x, y, 23 + pulse * 2.5, 0, TAU); ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }
    }
  },

  /* ── grounded defense layer, AI mobilization and blackout stamps ──── */

  _patterns(ctx) {
    if (this._patCtx === ctx && this._pats) return this._pats;
    const mk = (w, h, fn) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d')); return cv; };
    const hatch = mk(8, 8, g => {
      g.clearRect(0, 0, 8, 8);
      g.strokeStyle = 'rgba(9, 11, 11, 0.62)'; g.lineWidth = 1.7;
      g.beginPath(); g.moveTo(-2, 10); g.lineTo(10, -2); g.moveTo(2, 12); g.lineTo(12, 2); g.stroke();
      g.strokeStyle = 'rgba(150, 142, 130, 0.10)'; g.lineWidth = 0.7;
      g.beginPath(); g.moveTo(-2, 6); g.lineTo(6, -2); g.moveTo(2, 8); g.lineTo(8, 2); g.stroke();
    });
    const ash = mk(64, 64, g => {
      const img = g.createImageData(64, 64); let s = 987654321;
      for (let i = 0; i < img.data.length; i += 4) {
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        const v = 24 + ((s >>> 24) % 44);
        img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v - 2; img.data[i + 3] = (s & 8) ? 30 : 10;
      }
      g.putImageData(img, 0, 0);
    });
    this._pats = { hatch: ctx.createPattern(hatch, 'repeat'), ash: ctx.createPattern(ash, 'repeat') };
    this._patCtx = ctx;
    return this._pats;
  },

  _isDark(S, country) {
    const r = S && S.comms ? S.comms[country] : null;
    return !!(r && r.state === 'BLACKOUT' && !(r.reconUntilH > S.simHours));
  },

  _isBlackout(S, country) {
    const r = S && S.comms ? S.comms[country] : null;
    return !!(r && r.state === 'BLACKOUT');
  },

  _drawDefenseLayer(ctx, S, now, px, py, zoom) {
    const W = this.W, H = this.H, t = now * 0.001;
    const aiC = S.aiNations && S.aiNations.countries ? S.aiNations.countries : null;
    if (!aiC) return;
    const colOf = state => state === 'INTEGRATED' ? [124, 186, 232] : state === 'ISOLATED' ? [202, 112, 98] : [226, 186, 104];
    let cones = 0, checkpoints = 0, tokens = 0;
    const drawCp = (x, y, ang) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      // Riveted checkpoint tick / jersey-barrier chevron.
      ctx.fillStyle = 'rgba(8,11,12,0.86)'; ctx.fillRect(-4.5, -2, 9, 4);
      ctx.strokeStyle = 'rgba(226,186,104,0.72)'; ctx.lineWidth = 0.8; ctx.strokeRect(-4.5, -2, 9, 4);
      ctx.strokeStyle = 'rgba(8,11,12,0.92)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-2, 1.4); ctx.lineTo(0, -1.4); ctx.lineTo(2, 1.4); ctx.stroke();
      ctx.restore();
    };
    for (const key of Object.keys(aiC)) {
      const st = aiC[key];
      if (!st || st.dark || this._isBlackout(S, key)) continue;
      const jca = st.jca || 'AUTONOMOUS';
      const col = colOf(jca);
      const sealed = !!(st.posture && (st.posture.border === 'SEALED' || st.posture.curfew));
      const A = st.assets || {};
      const cityList = [];
      for (const id of st.cityIds || []) { const c = S.byId.get(id); if (c) cityList.push(c); }
      for (const c of cityList) {
        const x = px(c.basePos), y = py(c.basePos);
        if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue;
        const fortified = (A.fob && A.fob[c.id]) || (A.hospital && A.hospital[c.id]) || (A.perimeter && A.perimeter[c.id]) || c.martialLaw || c.borderLocked || c.id === st.seat || c.fob;
        if (fortified && cones < 16) {
          cones++;
          const hsh = _mHash(c.id);
          const base = -1.05 + ((hsh % 200) / 200) * 2.1;
          const ang = base + Math.sin(t * 0.45 + (hsh % 7)) * 0.5;
          const len = (c.id === st.seat ? 30 : 23) + (zoom > 2 ? 5 : 0);
          const spread = 0.16;
          const gx = x + Math.cos(ang) * len, gy = y + Math.sin(ang) * len;
          const grd = ctx.createLinearGradient(x, y, gx, gy);
          grd.addColorStop(0, 'rgba(244, 234, 204, 0.15)');
          grd.addColorStop(1, 'rgba(244, 234, 204, 0)');
          ctx.fillStyle = grd;
          ctx.beginPath(); ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(ang - spread) * len, y + Math.sin(ang - spread) * len);
          ctx.lineTo(x + Math.cos(ang + spread) * len, y + Math.sin(ang + spread) * len);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(244, 234, 204, 0.13)'; ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang - spread) * len, y + Math.sin(ang - spread) * len);
          ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang + spread) * len, y + Math.sin(ang + spread) * len);
          ctx.stroke();
        }
        // Checkpoint ticks around perimeter works, staging FOBs and sealed city cordons.
        if (((A.perimeter && A.perimeter[c.id]) || (A.fob && A.fob[c.id]) || (sealed && (c.borderLocked || c.martialLaw))) && checkpoints < 26) {
          const n = 5, rad = 9.5 + Math.min(3, zoom);
          for (let k = 0; k < n; k++) {
            const a2 = (k / n) * TAU + (_mHash(c.id) % 10) * 0.1;
            drawCp(x + Math.cos(a2) * rad, y + Math.sin(a2) * rad, a2 + Math.PI / 2);
          }
          checkpoints++;
        }
      }
      // NATO-style unit tokens anchored at the hottest city (else seat): air, armor, infantry, heli.
      if (tokens < 30) {
        const seat = cityList.find(c => c.id === st.seat) || cityList[0];
        const hot = cityList.filter(c => !c.collapsed && (c.infected || 0) / Math.max(0.01, c.pop) > 0.05).sort((a, b) => (b.infected / b.pop) - (a.infected / a.pop))[0];
        const anchor = hot || seat;
        if (anchor) {
          const ax = px(anchor.basePos), ay = py(anchor.basePos);
          if (ax > -20 && ax < W + 20 && ay > -20 && ay < H + 20) {
            const kinds = [];
            if ((st.airOps && st.airOps.length) || (st.bases && st.bases.airbase > 0)) kinds.push('air');
            if (st.vehicles && (st.vehicles.armor > 0 || st.vehicles.ifv > 0)) kinds.push('armor');
            if (st.squads && (st.squads.guard > 0 || st.squads.police > 0 || st.squads.riot > 0) && (st.threat > 0.01 || st.riots > 0 || (st.garrisons && Object.keys(st.garrisons).length))) kinds.push('inf');
            if ((st.heliOps && st.heliOps.length) || (st.threat > 0.04 && st.squads && (st.squads.guard > 0 || st.squads.police > 0))) kinds.push('heli');
            let k = 0;
            for (const kind of kinds) {
              if (tokens >= 30) break;
              _natoTok(ctx, ax - 19 - k * 14, ay - 14, kind, col);
              tokens++; k++;
            }
          }
        }
      }
    }
  },

  _drawAiOps(ctx, S, now, px, py, zoom) {
    const W = this.W, H = this.H;
    const aiC = S.aiNations && S.aiNations.countries ? S.aiNations.countries : null;
    if (!aiC) return;
    const h = S.simHours, t = now * 0.001;
    const onScr = (x, y) => x > -40 && x < W + 40 && y > -40 && y < H + 40;
    const ptOf = (op) => {
      const from = S.byId.get(op.fromId), to = S.byId.get(op.toId);
      if (!from || !to) return null;
      const ax = px(from.basePos), ay = py(from.basePos), bx = px(to.basePos), by = py(to.basePos);
      const mx = (ax + bx) / 2, my = (ay + by) / 2, dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
      return { ax, ay, bx, by, cx: mx - (dy / L) * L * 0.16, cy: my + (dx / L) * L * 0.16 };
    };
    for (const key of Object.keys(aiC)) {
      const st = aiC[key];
      if (!st || st.dark) continue;
      const col = st.jca === 'INTEGRATED' ? [124, 186, 232] : st.jca === 'ISOLATED' ? [202, 112, 98] : [226, 186, 104];
      // Air sorties: jets, bomber strikes, C-130 cargo flights on geodesic-style arcs.
      for (const op of st.airOps || []) {
        const g = ptOf(op); if (!g || !onScr(g.ax, g.ay) && !onScr(g.bx, g.by)) continue;
        const k = clamp((h - op.startH) / Math.max(0.01, op.endH - op.startH), 0, 1);
        ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},0.20)`; ctx.lineWidth = 0.8; ctx.setLineDash([3, 4]);
        ctx.beginPath(); ctx.moveTo(g.ax, g.ay); ctx.quadraticCurveTo(g.cx, g.cy, g.bx, g.by); ctx.stroke(); ctx.setLineDash([]);
        const [x, y] = quadPoint(g.ax, g.ay, g.cx, g.cy, g.bx, g.by, k);
        const [x2, y2] = quadPoint(g.ax, g.ay, g.cx, g.cy, g.bx, g.by, Math.min(1, k + 0.02));
        const ang = Math.atan2(y2 - y, x2 - x) || Math.atan2(g.by - g.ay, g.bx - g.ax);
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        if (op.kind === 'cargo') {
          ctx.fillStyle = 'rgba(8,11,12,0.9)'; ctx.fillRect(-4.5, -2.6, 9, 5.2);
          ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},0.95)`; ctx.lineWidth = 1; ctx.strokeRect(-4.5, -2.6, 9, 5.2);
          ctx.beginPath(); ctx.moveTo(-1.5, -5.5); ctx.lineTo(2.5, -5.5); ctx.moveTo(0.5, -5.5); ctx.lineTo(0.5, -2.6); ctx.stroke();
        } else {
          const span = op.kind === 'bomber' ? 6.5 : 5;
          ctx.beginPath(); ctx.moveTo(6.5, 0); ctx.lineTo(-3, -span * 0.62); ctx.lineTo(-1.2, 0); ctx.lineTo(-3, span * 0.62); ctx.closePath();
          ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},0.92)`; ctx.fill();
          ctx.strokeStyle = 'rgba(6,9,10,0.9)'; ctx.lineWidth = 0.8; ctx.stroke();
        }
        ctx.restore();
      }
      // Rotary ops: patrol, medevac, attack helicopters working around target cities.
      for (let i = 0; i < (st.heliOps || []).length; i++) {
        const op = st.heliOps[i];
        const to = S.byId.get(op.toId), from = S.byId.get(op.fromId);
        if (!to) continue;
        const bx = px(to.basePos), by = py(to.basePos);
        if (!onScr(bx, by)) continue;
        const k = clamp((h - op.startH) / Math.max(0.01, op.endH - op.startH), 0, 1);
        if (from && k < 0.45) {
          const ax = px(from.basePos), ay = py(from.basePos);
          ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},0.16)`; ctx.lineWidth = 0.8; ctx.setLineDash([2, 4]);
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]);
        }
        const a = t * (op.role === 'attack' ? 1.3 : 0.85) * (i % 2 ? -1 : 1) + i * 2.1;
        const rad = 11 + Math.min(4, zoom * 1.3) + (op.role === 'patrol' ? 2 : 0);
        const hx = bx + Math.cos(a) * rad, hy = by + Math.sin(a) * rad;
        const rot = t * 16 + i;
        ctx.save(); ctx.translate(hx, hy);
        ctx.fillStyle = 'rgba(8,11,12,0.9)'; ctx.fillRect(-2.4, -2, 4.8, 4);
        ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},0.95)`; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(rot) * 5.6, Math.sin(rot) * 5.6); ctx.lineTo(-Math.cos(rot) * 5.6, -Math.sin(rot) * 5.6);
        ctx.moveTo(Math.cos(rot + 1.57) * 5.6, Math.sin(rot + 1.57) * 5.6); ctx.lineTo(-Math.cos(rot + 1.57) * 5.6, -Math.sin(rot + 1.57) * 5.6);
        ctx.stroke();
        if (op.role === 'attack') { ctx.fillStyle = 'rgba(206,96,84,0.9)'; ctx.fillRect(-1.2, 2.4, 2.4, 1.8); }
        else if (op.role === 'medevac') { ctx.fillStyle = 'rgba(124,196,160,0.95)'; ctx.fillRect(-0.7, 2.2, 1.4, 2.6); ctx.fillRect(-1.3, 2.8, 2.6, 1.4); }
        ctx.restore();
      }
      // Ground columns: armored / guard / riot / infantry convoys moving along curved road tracks.
      for (const op of st.groundOps || []) {
        const g = ptOf(op); if (!g || !onScr(g.ax, g.ay) && !onScr(g.bx, g.by)) continue;
        const k = clamp((h - op.startH) / Math.max(0.01, op.endH - op.startH), 0, 1);
        ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},0.20)`; ctx.lineWidth = 1.1; ctx.setLineDash([5, 3]);
        ctx.beginPath(); ctx.moveTo(g.ax, g.ay); ctx.quadraticCurveTo(g.cx, g.cy, g.bx, g.by); ctx.stroke(); ctx.setLineDash([]);
        for (let j = 3; j >= 0; j--) {
          const kk = k - j * 0.035; if (kk < 0) continue;
          const [x, y] = quadPoint(g.ax, g.ay, g.cx, g.cy, g.bx, g.by, Math.min(1, kk));
          const [x2, y2] = quadPoint(g.ax, g.ay, g.cx, g.cy, g.bx, g.by, Math.min(1, kk + 0.02));
          const ang = Math.atan2(y2 - y, x2 - x) || 0;
          ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
          ctx.fillStyle = 'rgba(8,11,12,0.92)'; ctx.fillRect(-4, -2.4, 8, 4.8);
          ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${j === 0 ? 0.95 : 0.5})`; ctx.lineWidth = 1; ctx.strokeRect(-4, -2.4, 8, 4.8);
          if (op.unit === 'armor') { ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${j === 0 ? 0.9 : 0.45})`; ctx.beginPath(); ctx.moveTo(-1.5, -2.4); ctx.lineTo(1.5, 2.4); ctx.stroke(); }
          ctx.restore();
        }
      }
    }
  },

  _drawCommsStamps(ctx, S, now, px, py, zoom) {
    const W = this.W, H = this.H, h = S.simHours;
    const comms = S.comms || {};
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    for (const country of Object.keys(comms)) {
      const rec = comms[country]; if (!rec || rec.state !== 'BLACKOUT') continue;
      let best = null, bx = 0, by = 0;
      for (const c of S.cities) {
        if (c.country !== country) continue;
        const x = px(c.basePos), y = py(c.basePos);
        if (x < 30 || x > W - 30 || y < 34 || y > H - 30) continue;
        if (!best || c.pop > best.pop) { best = c; bx = x; by = y; }
      }
      if (!best) continue;
      const recon = rec.reconUntilH > h;
      const l1 = `COMMS LOST // ${country.toUpperCase()}`;
      const l2 = recon ? 'RECON WINDOW // LIVE TELEMETRY' : `${_fmtPing(rec.lastPingH)} // NO SIGNAL`;
      const l3 = !recon && rec.lastKnown ? `LAST KNOWN // INF ${Math.round(clamp(rec.lastKnown.rate || 0, 0, 1) * 100)}% // STALE` : '';
      ctx.font = `700 8.5px ${FONT}`; const w1 = ctx.measureText(l1).width;
      ctx.font = `600 7.5px ${FONT}`; const w2 = ctx.measureText(l2).width, w3 = l3 ? ctx.measureText(l3).width : 0;
      const bw = Math.min(W - 16, Math.max(w1, w2, w3) + 16), bh = l3 ? 34 : 24;
      const x0 = clamp(bx - bw / 2, 6, Math.max(6, W - bw - 6)), y0 = clamp(by - 42 - bh, 6, Math.max(6, H - bh - 6));
      ctx.fillStyle = 'rgba(9, 10, 10, 0.82)'; ctx.fillRect(x0, y0, bw, bh);
      ctx.strokeStyle = recon ? 'rgba(124,186,232,0.72)' : 'rgba(196,112,94,0.72)'; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, bw - 1, bh - 1);
      ctx.fillStyle = recon ? '#b8d4ea' : '#dba392'; ctx.font = `700 8.5px ${FONT}`; ctx.fillText(l1, x0 + bw / 2, y0 + 9);
      ctx.fillStyle = 'rgba(214,204,188,0.88)'; ctx.font = `600 7.5px ${FONT}`; ctx.fillText(l2, x0 + bw / 2, y0 + (l3 ? 19 : 17));
      if (l3) { ctx.fillStyle = 'rgba(170,162,150,0.85)'; ctx.fillText(l3, x0 + bw / 2, y0 + 28); }
    }
    ctx.restore();
  },

  _drawFobBadge(ctx, bx, by, collapsed) {
    ctx.save();
    ctx.translate(bx, by);
    ctx.fillStyle = collapsed ? '#33556d' : '#3f9be6';
    ctx.strokeStyle = collapsed ? '#8ea9bd' : '#c4e8ff';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.rect(-5.5, -4, 11, 8); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(9,26,40,0.8)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-5.5, -1.2); ctx.lineTo(5.5, -1.2); ctx.stroke();
    ctx.fillStyle = '#0c2233';
    ctx.fillRect(-1, 1.2, 2, 2.8);
    ctx.restore();
  },

  _drawLabBadge(ctx, bx, by, online) {
    ctx.save();
    ctx.translate(bx, by);
    ctx.beginPath();
    ctx.moveTo(0, -5.8);
    ctx.lineTo(6, 4.6);
    ctx.lineTo(-6, 4.6);
    ctx.closePath();
    ctx.fillStyle = online ? '#cda63b' : '#464132';
    ctx.fill();
    ctx.strokeStyle = online ? '#f0da92' : '#8b805d';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (!online) {
      ctx.strokeStyle = '#241f18';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-3.8, 2.8); ctx.lineTo(3.8, -3.4); ctx.stroke();
    }
    ctx.restore();
  },

  // City dot status: hostile (red) > alert (yellow) > loyal/FOB (blue) > neutral (green).
  _cityStatus(c, vis, prev) {
    if (c.collapsed || c.revolt || (vis && prev >= 0.3)) return 'hostile';
    if (vis && c.infected > 4e-6) return 'alert';
    if (c.fob) return 'loyal';
    return 'neutral';
  },

  // Close-in district / country layer (fades in past Z 4.4, fully on at Z 7.8+):
  // ward nodes, containment frontlines, roadblocks at sealed hubs, and local garrison markers.
  _drawCloseIn(ctx, S, now, px, py, zoom) {
    const a = smoothstep(4.4, 7.8, zoom);
    if (a < 0.02) return;
    const W = this.W, H = this.H;
    const t = now * 0.001;
    const pad = 86;
    const FONT_D = `600 6.4px ${FONT}`;
    const hash = (s, span) => {
      let h = 2166136261;
      for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
      return (((h >>> 0) % 1000) / 1000) * (span || 1);
    };

    // Garrison strength per city: deployed garrisons + staged state formations; AI squads ride on each country's largest hub.
    const garr = new Map();
    const M = S.military;
    if (M) {
      if (M.garrison) {
        for (const cid of Object.keys(M.garrison)) {
          const g = M.garrison[cid];
          let n = 0;
          const tr = g && g.troops ? g.troops : {};
          const vh = g && g.vehicles ? g.vehicles : {};
          for (const k in tr) n += tr[k] || 0;
          for (const k in vh) n += (vh[k] || 0) * 2;
          if (n > 0) garr.set(cid, (garr.get(cid) || 0) + n);
        }
      }
      if (M.states && S.nation) {
        for (const sid of Object.keys(M.states)) {
          const st = M.states[sid];
          if (!st || st.country !== S.nation.key) continue;
          let n = 0;
          const tr = st.staged && st.staged.troops ? st.staged.troops : {};
          const vh = st.staged && st.staged.vehicles ? st.staged.vehicles : {};
          for (const k in tr) n += tr[k] || 0;
          for (const k in vh) n += (vh[k] || 0) * 2;
          if (n > 0 && st.cities && st.cities.length) garr.set(st.cities[0], (garr.get(st.cities[0]) || 0) + n);
        }
      }
    }
    const aiCap = new Map();
    if (S.aiNations && S.aiNations.countries) {
      for (const c of S.cities) {
        const st = S.aiNations.countries[c.country];
        if (!st || !st.squads) continue;
        let sq = 0;
        for (const k in st.squads) sq += st.squads[k] || 0;
        if (sq <= 0) continue;
        const cur = aiCap.get(c.country);
        if (!cur || c.pop > cur.pop) aiCap.set(c.country, { id: c.id, pop: c.pop, n: sq });
      }
    }

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    for (const c of S.cities) {
      const x = px(c.basePos), y = py(c.basePos);
      if (x < -pad || x > W + pad || y < -pad || y > H + pad) continue;
      // Dead sector: lights, ward lamps, district nodes and checkpoints are extinguished.
      if (this._isDark(S, c.country)) continue;
      const vis = Game.isCityVisible(c);
      const prev = vis ? clamp(c.infected / c.pop, 0, 1) : 0;
      const hot = vis && c.infected > 4e-6;
      const R = 14 + zoom * 1.25;
      const base = hash(c.id, Math.PI * 2);
      ctx.globalAlpha = a;

      // 01 // district block footprint (squared, riveted) + four ward nodes — no vector rings
      ctx.strokeStyle = 'rgba(212, 228, 222, 0.22)';
      ctx.lineWidth = 0.9;
      ctx.setLineDash([2, 4]);
      ctx.strokeRect(x - R * 0.86, y - R * 0.86, R * 1.72, R * 1.72);
      ctx.setLineDash([]);
      for (let i = 0; i < 4; i++) {
        const ang = base + i * (Math.PI / 2) + 0.36;
        const nx = x + Math.cos(ang) * R, ny = y + Math.sin(ang) * R;
        ctx.strokeStyle = 'rgba(204, 222, 216, 0.34)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(ang) * (R - 6), y + Math.sin(ang) * (R - 6));
        ctx.lineTo(nx, ny);
        ctx.stroke();
        ctx.fillStyle = 'rgba(6, 12, 14, 0.88)';
        ctx.strokeStyle = 'rgba(222, 236, 230, 0.74)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.rect(nx - 2.6, ny - 2.6, 5.2, 5.2); ctx.fill(); ctx.stroke();
        if (zoom >= 8.6) {
          ctx.font = FONT_D;
          ctx.fillStyle = 'rgba(214, 228, 222, 0.72)';
          ctx.fillText(`D-${String(i + 1).padStart(2, '0')}`, nx + 4.6, ny + 0.4);
        }
      }

      // 02 // active frontline stamp: static serrated square brackets + hazard ticks (no spinning rings)
      if (hot || c.revolt) {
        const fr = R * 1.22;
        const col = c.revolt ? '236, 112, 104' : '240, 150, 96';
        ctx.strokeStyle = `rgba(${col}, 0.78)`;
        ctx.lineWidth = 1.3;
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
        const cl = 7;
        ctx.beginPath();
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const cx0 = x + sx * fr, cy0 = y + sy * fr;
          ctx.moveTo(cx0 - sx * cl, cy0); ctx.lineTo(cx0, cy0); ctx.lineTo(cx0, cy0 - sy * cl);
        }
        ctx.stroke();
        // Static hazard serrations along the four sides (reads as wire tape, never animated).
        ctx.strokeStyle = `rgba(${col}, 0.55)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let side = 0; side < 4; side++) {
          for (let k = 1; k <= 4; k++) {
            const u = -fr + (k / 5) * fr * 2;
            if (side === 0) { ctx.moveTo(x + u - 2, y - fr - 3); ctx.lineTo(x + u + 2, y - fr + 2); }
            else if (side === 1) { ctx.moveTo(x + u - 2, y + fr - 2); ctx.lineTo(x + u + 2, y + fr + 3); }
            else if (side === 2) { ctx.moveTo(x - fr - 3, y + u - 2); ctx.lineTo(x - fr + 2, y + u + 2); }
            else { ctx.moveTo(x + fr - 2, y + u - 2); ctx.lineTo(x + fr + 3, y + u + 2); }
          }
        }
        ctx.stroke();
        if (zoom >= 8) {
          ctx.font = FONT_D;
          const label = c.revolt ? 'FRONTLINE // RIOT' : `FRONTLINE // ${(prev * 100).toFixed(prev < 0.1 ? 1 : 0)}%`;
          const tw = ctx.measureText(label).width;
          ctx.fillStyle = 'rgba(3, 7, 9, 0.82)';
          ctx.fillRect(x - tw / 2 - 3, y - fr - 19, tw + 6, 10);
          ctx.fillStyle = `rgba(${col}, 0.92)`;
          ctx.fillText(label, x - tw / 2, y - fr - 13.4);
        }
      }

      // 03 // roadblocks at sealed borders, martial-law hubs, or curfewed nations
      const aiSt = S.aiNations && S.aiNations.countries ? S.aiNations.countries[c.country] : null;
      const curfew = !!(aiSt && aiSt.posture && aiSt.posture.curfew && aiSt.posture.border !== 'OPEN');
      const sealed = !!(c.borderLocked || c.martialLaw || curfew);
      if (sealed) {
        const br = R * 0.6;
        for (let i = 0; i < 4; i++) {
          const ang = base + Math.PI / 4 + i * (Math.PI / 2);
          const bx = x + Math.cos(ang) * br, by = y + Math.sin(ang) * br;
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(ang + Math.PI / 2);
          ctx.strokeStyle = 'rgba(4, 8, 10, 0.92)';
          ctx.lineWidth = 4.4;
          ctx.beginPath(); ctx.moveTo(-5.4, 0); ctx.lineTo(5.4, 0); ctx.stroke();
          ctx.strokeStyle = c.martialLaw ? 'rgba(250, 214, 120, 0.94)' : 'rgba(240, 204, 146, 0.9)';
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(-5.4, 0); ctx.lineTo(5.4, 0); ctx.stroke();
          ctx.fillStyle = 'rgba(250, 226, 174, 0.92)';
          ctx.fillRect(-5.4, -3.4, 2.2, 6.8);
          ctx.fillRect(3.2, -3.4, 2.2, 6.8);
          ctx.restore();
        }
        if (zoom >= 10.4) {
          ctx.font = FONT_D;
          ctx.fillStyle = 'rgba(250, 222, 164, 0.86)';
          ctx.fillText('ROADBLOCK', x + R * 0.72, y + R * 0.9 + 4);
        }
      }

      // 04 // local garrison markers: stacked player formations + AI national squads
      const cap = aiCap.get(c.country);
      const gN = garr.get(c.id) || 0;
      const aN = cap && cap.id === c.id ? cap.n : 0;
      if (gN > 0 || aN > 0) {
        const gx = x + R * 0.78 + 4, gy = y - R * 0.78 - 4;
        let row = 0;
        const pennant = (n, fill, stroke, sub, tag) => {
          ctx.save();
          ctx.translate(gx, gy + row * 18);
          ctx.beginPath();
          ctx.moveTo(0, -5.6); ctx.lineTo(4.6, -4); ctx.lineTo(4.6, 0.6);
          ctx.quadraticCurveTo(4.6, 4.2, 0, 6.2);
          ctx.quadraticCurveTo(-4.6, 4.2, -4.6, 0.6); ctx.lineTo(-4.6, -4); ctx.closePath();
          ctx.fillStyle = 'rgba(4, 8, 10, 0.9)'; ctx.fill();
          ctx.beginPath();
          ctx.moveTo(0, -4.2); ctx.lineTo(3.3, -3); ctx.lineTo(3.3, 0.6);
          ctx.quadraticCurveTo(3.3, 3.2, 0, 4.8);
          ctx.quadraticCurveTo(-3.3, 3.2, -3.3, 0.6); ctx.lineTo(-3.3, -3); ctx.closePath();
          ctx.fillStyle = fill; ctx.fill();
          ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke();
          ctx.font = `700 7.6px ${FONT}`;
          const txt = `x${n}`;
          ctx.strokeStyle = 'rgba(2, 6, 8, 0.92)'; ctx.lineWidth = 2.6;
          ctx.strokeText(txt, 7, 0.6);
          ctx.fillStyle = sub; ctx.fillText(txt, 7, 0.6);
          if (zoom >= 9.2) {
            ctx.font = FONT_D;
            ctx.strokeStyle = 'rgba(2, 6, 8, 0.86)'; ctx.lineWidth = 2.2;
            ctx.strokeText(tag, 7, 7.8);
            ctx.fillStyle = sub; ctx.fillText(tag, 7, 7.8);
          }
          ctx.restore();
          row += 1;
        };
        if (gN > 0) pennant(gN, '#7a3a14', '#f2cf8a', 'rgba(250, 220, 160, 0.94)', 'GARRISON');
        if (aN > 0) pennant(aN, '#5a1518', '#e58a7c', 'rgba(244, 170, 152, 0.92)', 'AI FORCE');
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  },

  _drawCities(ctx, S, px, py, zoom) {
    const W = this.W, H = this.H;
    const list = [];
    for (const c of S.cities) {
      const x = px(c.basePos), y = py(c.basePos);
      if (x < -24 || x > W + 24 || y < -24 || y > H + 24) continue;
      const vis = Game.isCityVisible(c);
      const effInf = vis ? c.infected : 0;
      list.push({ c, x, y, vis, effInf, dark: this._isDark(S, c.country) });
    }
    list.sort((a, b) => {
      const la = (a.effInf > 4e-6 ? 1 : 0) + (a.c.collapsed ? 1 : 0);
      const lb = (b.effInf > 4e-6 ? 1 : 0) + (b.c.collapsed ? 1 : 0);
      return la - lb || a.y - b.y;
    });

    // C2 recon window: static square brackets on cities inside an active sweep (no rotating rings).
    if (S.role === 'c2') {
      ctx.save();
      ctx.strokeStyle = 'rgba(130, 196, 240, 0.62)';
      ctx.lineWidth = 1.1;
      ctx.setLineDash([]);
      for (const { c, x, y, dark } of list) {
        if (dark || c.reconUntil <= S.simHours) continue;
        const s = 8.5, l = 4;
        ctx.beginPath();
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const cx0 = x + sx * s, cy0 = y + sy * s;
          ctx.moveTo(cx0 - sx * l, cy0); ctx.lineTo(cx0, cy0); ctx.lineTo(cx0, cy0 - sy * l);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const { c, x, y, vis, effInf, dark } of list) {
      const prev = vis ? clamp(effInf / c.pop, 0, 1) : 0;
      const status = this._cityStatus(c, vis, prev);
      const tier = c.tier;
      const baseR = tier === 0 ? 2.9 : tier === 1 ? 2.5 : tier === 2 ? 2.1 : 1.8;
      if (dark) {
        // Comms blackout: city lights extinguished -> flat ash hollow marker, no badges, no glow.
        const s = 2.2;
        ctx.fillStyle = 'rgba(6, 8, 8, 0.78)'; ctx.fillRect(x - s - 1, y - s - 1, s * 2 + 2, s * 2 + 2);
        ctx.strokeStyle = 'rgba(168, 160, 148, 0.62)'; ctx.lineWidth = 1; ctx.strokeRect(x - s, y - s, s * 2, s * 2);
        continue;
      }

      if (status === 'hostile') {
        const r = 4.6 + Math.min(prev, 1) * 2.2;
        ctx.beginPath();
        ctx.arc(x, y, r + 0.9, 0, TAU);
        ctx.fillStyle = '#d84a40';
        ctx.fill();
        ctx.strokeStyle = '#ffb6aa';
        ctx.lineWidth = 1.15;
        ctx.stroke();
        ctx.beginPath();
        if (c.collapsed) {
          // Collapsed: square core + corner brackets, so "overrun" reads by shape as well as colour.
          const q = (r + 0.9) * 0.42;
          ctx.rect(x - q, y - q, q * 2, q * 2);
        } else {
          ctx.arc(x, y, (r + 0.9) * 0.4, 0, TAU);
        }
        ctx.fillStyle = '#3b0f12';
        ctx.fill();
        if (c.collapsed) {
          const fr = r + 4.6, arm = 3.4;
          for (let pass = 0; pass < 2; pass++) {
            ctx.strokeStyle = pass === 0 ? 'rgba(4, 8, 10, 0.82)' : 'rgba(255, 198, 178, 0.9)';
            ctx.lineWidth = pass === 0 ? 3 : 1.15;
            ctx.beginPath();
            for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
              const bx = x + sx * fr, by = y + sy * fr;
              ctx.moveTo(bx - sx * arm, by); ctx.lineTo(bx, by); ctx.lineTo(bx, by - sy * arm);
            }
            ctx.stroke();
          }
        }
      } else if (status === 'alert') {
        const hd = baseR + 2.1 + Math.sqrt(prev) * 2.0;
        ctx.beginPath();
        ctx.arc(x, y, hd * 0.82, 0, TAU);
        ctx.fillStyle = 'rgba(4, 10, 12, 0.55)';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x, y - hd); ctx.lineTo(x + hd, y); ctx.lineTo(x, y + hd); ctx.lineTo(x - hd, y);
        ctx.closePath();
        ctx.fillStyle = '#efc33c';
        ctx.fill();
        ctx.strokeStyle = '#fff3b0';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x, y - hd * 0.32); ctx.lineTo(x + hd * 0.32, y); ctx.lineTo(x, y + hd * 0.32); ctx.lineTo(x - hd * 0.32, y);
        ctx.closePath();
        ctx.fillStyle = '#4a3806';
        ctx.fill();
      } else if (status === 'loyal') {
        ctx.beginPath();
        ctx.arc(x, y, baseR + 1.7, 0, TAU);
        ctx.fillStyle = 'rgba(4, 10, 12, 0.6)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y, baseR + 0.9, 0, TAU);
        ctx.fillStyle = '#3f9be6';
        ctx.fill();
        ctx.strokeStyle = '#c8eaff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(150, 214, 252, 0.6)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(x, y, baseR + 3.6, 0, TAU);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, (baseR + 0.9) * 0.38, 0, TAU);
        ctx.fillStyle = '#eaf7ff';
        ctx.fill();
      } else {
        // neutral green
        if (tier <= 1) {
          ctx.strokeStyle = 'rgba(196, 240, 204, 0.38)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.arc(x, y, baseR + 3.2, 0, TAU);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(x, y, baseR + 1.2, 0, TAU);
        ctx.fillStyle = 'rgba(4, 10, 12, 0.62)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y, baseR, 0, TAU);
        ctx.fillStyle = '#4fae6e';
        ctx.fill();
        ctx.strokeStyle = '#c4f2d0';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
      if (c.fob) this._drawFobBadge(ctx, x - 12, y - 13, c.collapsed);
      if (c.lab) this._drawLabBadge(ctx, x + 12, y - 13.5, c.labOnline);
    }
  },

  _drawShield(ctx, x, y, fill, stroke, star, hq = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, -6.4); ctx.lineTo(5.4, -4.2); ctx.lineTo(5.4, 0.4); ctx.lineTo(2.9, 3.8); ctx.lineTo(0, 6); ctx.lineTo(-2.9, 3.8); ctx.lineTo(-5.4, 0.4); ctx.lineTo(-5.4, -4.2);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.05;
    ctx.stroke();
    if (hq) {
      ctx.fillStyle = star;
      ctx.beginPath();
      ctx.moveTo(0, -3.1); ctx.lineTo(0.8, -0.8); ctx.lineTo(2.8, 0); ctx.lineTo(0.8, 0.8);
      ctx.lineTo(0, 3.1); ctx.lineTo(-0.8, 0.8); ctx.lineTo(-2.8, 0); ctx.lineTo(-0.8, -0.8);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = star;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-2.2, 0); ctx.lineTo(2.2, 0);
      ctx.moveTo(0, -2.2); ctx.lineTo(0, 2.2);
      ctx.stroke();
    }
    ctx.restore();
  },

  _drawSpecialMarkers(ctx, S, now, px, py, zoom) {
    const W = this.W, H = this.H;
    const hq = S.hqCityId ? S.byId.get(S.hqCityId) : null;
    for (const c of S.cities) {
      if (!Game.isCityVisible(c)) continue;
      const x = px(c.basePos), y = py(c.basePos);
      if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue;
      if (c.revolt) {
        const pr = this.calm ? 0.5 : 0.5 + 0.5 * Math.sin(now * 0.006 + c.lat);
        ctx.save();
        ctx.strokeStyle = `rgba(236,112,104,${(0.55 + 0.35 * pr).toFixed(2)})`;
        ctx.lineWidth = 1.3;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.arc(x, y, 11.5 + pr * 2, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        ctx.translate(x, y + 19);
        ctx.fillStyle = '#3a1114';
        ctx.strokeStyle = '#f0958f';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, -5.5); ctx.lineTo(5.5, 0); ctx.lineTo(0, 5.5); ctx.lineTo(-5.5, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#ffd7d2';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-2.2, -2.2); ctx.lineTo(2.2, 2.2);
        ctx.moveTo(2.2, -2.2); ctx.lineTo(-2.2, 2.2);
        ctx.stroke();
        ctx.restore();
      }
      if (c.bastion) {
        const pr = this.calm ? 0.5 : 0.5 + 0.5 * Math.sin(now * 0.003 + c.lon);
        ctx.save();
        ctx.strokeStyle = 'rgba(126,206,220,0.72)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, y, 14.5, 0, TAU); ctx.stroke();
        ctx.setLineDash([3, 4]);
        ctx.strokeStyle = 'rgba(150,222,236,0.48)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(x, y, 17.5 + pr, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        this._drawShield(ctx, x, y + 19, '#2b6f83', '#a9e4f1', '#e8fbff');
      }
    }
    if (hq && !S.hqLost && (S.role !== 'c2' || Game.isCityVisible(hq) || hq.id === S.hqCityId)) {
      const x = px(hq.basePos), y = py(hq.basePos);
      if (x > -30 && x < W + 30 && y > -30 && y < H + 30) {
        const alert = Game.hqAlertActive();
        const pulse = this.calm ? 0.5 : 0.5 + 0.5 * Math.sin(now * 0.0045);
        const col = alert ? '236,120,96' : '232,196,104';
        ctx.save();
        // Soft beacon glow + one thin orbital ring. No bracket reticle around the city.
        const glow = ctx.createRadialGradient(x, y, 2, x, y, alert ? 24 : 19);
        glow.addColorStop(0, `rgba(${col},${(alert ? 0.36 + 0.2 * pulse : 0.24).toFixed(3)})`);
        glow.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(x, y, alert ? 24 : 19, 0, TAU); ctx.fill();
        ctx.strokeStyle = `rgba(${col},${(alert ? 0.5 + 0.3 * pulse : 0.4).toFixed(2)})`;
        ctx.lineWidth = 1.1;
        ctx.setLineDash(alert ? [3, 3] : []);
        ctx.beginPath(); ctx.arc(x, y, 10.5 + pulse * 1.1, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        this._drawHqStar(ctx, x, y - 15, alert ? '#ffe1d9' : '#fff4cf', `rgb(${col})`);
      }
    }
  },

  _drawHqStar(ctx, x, y, fill, stroke) {
    ctx.save();
    ctx.translate(x, y);
    // Stem down toward the city dot.
    ctx.strokeStyle = 'rgba(8, 12, 14, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(0, 9); ctx.stroke();
    ctx.strokeStyle = 'rgba(232, 196, 104, 0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(0, 9); ctx.stroke();
    const star = new Path2D();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 5.4 : 2.3;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const sx = Math.cos(a) * r, sy = Math.sin(a) * r;
      if (i === 0) star.moveTo(sx, sy); else star.lineTo(sx, sy);
    }
    star.closePath();
    ctx.fillStyle = 'rgba(6, 9, 11, 0.85)';
    ctx.save(); ctx.translate(0, 1.2); ctx.fill(star); ctx.restore();
    ctx.fillStyle = fill;
    ctx.fill(star);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke(star);
    ctx.restore();
  },

  _drawWhoMarkers(ctx, whoPos) {
    const tags = ['R1', 'R2', 'R3'];
    whoPos.forEach((p, i) => {
      if (!p.x && !p.y) return;
      if (p.enroute) {
        ctx.strokeStyle = 'rgba(164,222,193,0.85)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(p.ang) * 5, p.y + Math.sin(p.ang) * 5);
        ctx.lineTo(p.x + Math.cos(p.ang) * 10, p.y + Math.sin(p.ang) * 10);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(p.x, p.y, 6.2, 0, TAU);
      ctx.fillStyle = '#07100d'; ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, 5.1, 0, TAU);
      ctx.fillStyle = p.standby ? '#317d5e' : '#3f9b74'; ctx.fill();
      ctx.strokeStyle = '#b9e2cd'; ctx.lineWidth = 1.1; ctx.stroke();
      ctx.strokeStyle = '#eaf6f0'; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p.x - 2.6, p.y); ctx.lineTo(p.x + 2.6, p.y);
      ctx.moveTo(p.x, p.y - 2.6); ctx.lineTo(p.x, p.y + 2.6);
      ctx.stroke();
      ctx.font = `600 7px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(6,11,14,0.85)';
      ctx.fillText(tags[i], p.x + 7.4, p.y - 4.8);
      ctx.fillStyle = 'rgba(166,220,195,0.95)';
      ctx.fillText(tags[i], p.x + 7, p.y - 5.2);
    });
  },

  _drawSelection(ctx, S, now, px, py) {
    const c = S.selectedCity;
    if (!c) return;
    const x = px(c.basePos), y = py(c.basePos);
    const pulse = this.calm ? 0.5 : 0.5 + 0.5 * Math.sin(now * 0.0045);
    const r = 16 + pulse * 1.5;
    const arm = 6;
    // Dark under-stroke first, then the light bracket: stays legible over red markers and fire glow.
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass === 0 ? 'rgba(2, 6, 8, 0.78)' : 'rgba(234, 242, 246, 0.95)';
      ctx.lineWidth = pass === 0 ? 3.4 : 1.3;
      ctx.beginPath();
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          ctx.moveTo(x + sx * r, y + sy * r);
          ctx.lineTo(x + sx * r - sx * arm, y + sy * r);
          ctx.moveTo(x + sx * r, y + sy * r);
          ctx.lineTo(x + sx * r, y + sy * r - sy * arm);
        }
      }
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.calm ? 0 : now * 0.00025);
    ctx.setLineDash([3, 5]);
    ctx.strokeStyle = 'rgba(190,214,228,0.38)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, r + 4, 0, TAU); ctx.stroke();
    ctx.restore();
    ctx.setLineDash([]);
  },

  _drawLabels(ctx, S, now, px, py, zoom) {
    const W = this.W, H = this.H;
    const fontMega = `700 10px ${FONT}`;
    const fontSmall = `600 9px ${FONT}`;
    const fontPct = `600 8px ${FONT}`;
    const exclusions = [
      { x: 0, y: 0, w: Math.min(W, 250), h: 44 },
      { x: W - 110, y: 0, w: 110, h: 34 },
      { x: 0, y: H - 40, w: 36, h: 40 },
      { x: W - 200, y: H - 32, w: 200, h: 32 }
    ];
    const placed = [];
    const cands = [];
    // Strategic hubs hold their labels first when zoomed out (Z < 2.2).
    const HUBS = new Set([
      'london', 'new-york', 'lagos', 'cairo', 'delhi', 'tokyo',
      'paris', 'jakarta', 'kuala-lumpur', 'moscow', 'istanbul', 'beijing', 'shanghai',
      'mexico-city', 'sao-paulo', 'buenos-aires', 'los-angeles', 'chicago', 'toronto',
      'madrid', 'berlin', 'rome', 'seoul', 'mumbai', 'karachi', 'dhaka', 'bangkok',
      'manila', 'hong-kong', 'singapore', 'sydney', 'johannesburg', 'nairobi', 'dubai',
      'rio-de-janeiro', 'bogota', 'lima', 'washington'
    ]);
    const lowZoom = zoom < 2.2;

    for (const c of S.cities) {
      if (!c.basePos) continue;
      const visible = Game.isCityVisible(c);
      const dark = this._isDark(S, c.country);
      const effInf = visible ? c.infected : 0;
      const x = px(c.basePos), y = py(c.basePos);
      if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue;
      const selected = S.selectedCity === c;
      if (!selected && (x < 12 || x > W - 12)) continue;
      const prev = effInf / c.pop;
      const hot = effInf > 4e-6;
      const special = !!(c.revolt || c.collapsed || S.hqCityId === c.id || c.bastion);
      const mega = !!c.__mega;
      const hub = HUBS.has(c.id);
      if (dark && !selected && !mega && !special && !hub && c.tier > 1 && zoom < 1.9) continue;
      let alpha = 1;
      if (!selected && !hot && !special && !mega && !dark) {
        // Zoom-tiered reveal: only the top-15 megacities hold labels at the default zoom;
        // tier 0-3 regional hubs fade in as the camera zooms past default.
        const minZ = c.tier === 0 ? 1.32 : c.tier === 1 ? 1.62 : c.tier === 2 ? 1.98 : 2.4;
        alpha = smoothstep(minZ - 0.08, minZ + 0.14, zoom);
        if (alpha < 0.04) continue;
      }
      cands.push({ c, x, y, prev, selected, alpha, hot, mega, special, hub, dark });
    }

    cands.sort((a, b) => {
      const pri = q => (q.selected ? 1e7 : 0)
        + (q.dark ? 1.2e6 : 0)
        + (q.c.revolt || q.c.collapsed ? 3e6 : 0)
        + (S.hqCityId === q.c.id || q.c.bastion ? 2.2e6 : 0)
        + (q.hub ? (lowZoom ? 5.4e6 : 2.4e6) : 0)
        + (q.hot ? (lowZoom && !q.hub ? 7e5 : 1.6e6) + q.prev * 1e6 : 0)
        + (q.mega ? 6e5 : 0)
        + (60 - q.c.tier * 8) * 5000 + q.c.pop * 400 + q.alpha * 800;
      return pri(b) - pri(a);
    });

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';
    for (const q of cands) {
      const c = q.c;
      const name = c.name.toUpperCase();
      const pct = q.dark ? 'NO SIGNAL' : q.hot ? (q.prev < 0.1 ? (q.prev * 100).toFixed(1) + '%' : Math.round(q.prev * 100) + '%') : null;
      const status = q.dark ? 'neutral' : this._cityStatus(c, true, q.prev);
      const useMega = q.mega || q.special || q.selected;
      ctx.font = useMega ? fontMega : fontSmall;
      const tw = ctx.measureText(name).width;
      let pw = 0;
      if (pct) { ctx.font = fontPct; pw = ctx.measureText(pct).width; }
      const barW = 5;
      const w = barW + 3 + tw + (pct ? 4 + pw : 0);
      const h = 13;
      const fits = (bx, by, ignore) => {
        if (bx < 4 || bx + w > W - 4 || by < 6 || by + h > H - 6) return false;
        if (ignore) return true;
        const box = { x: bx - 1, y: by, w: w + 2, h };
        for (let i = 0; i < exclusions.length; i++) if (rectsOverlap(box, exclusions[i], 2)) return false;
        for (let i = 0; i < placed.length; i++) if (rectsOverlap(box, placed[i], 3)) return false;
        return true;
      };
      // Collision avoidance: adjacent slots (right, left, above, below) always.
      // At Z < 2.2 a secondary label that cannot fit an adjacent slot is dropped so hubs
      // stay clean; zoomed in, offset slots are allowed and get a leader line to the marker.
      const anchors = [
        { x: q.x + 8, y: q.y - h / 2, lead: false },
        { x: q.x - 8 - w, y: q.y - h / 2, lead: false },
        { x: q.x - w / 2, y: q.y - 17, lead: false },
        { x: q.x - w / 2, y: q.y + 5, lead: false }
      ];
      if (!lowZoom) {
        anchors.push(
          { x: q.x + 15, y: q.y - 27, lead: true },
          { x: q.x - w - 15, y: q.y - 27, lead: true },
          { x: q.x + 15, y: q.y + 16, lead: true },
          { x: q.x - w - 15, y: q.y + 16, lead: true },
          { x: q.x - w / 2, y: q.y - 37, lead: true },
          { x: q.x - w / 2, y: q.y + 25, lead: true },
          { x: q.x + 30, y: q.y - h / 2, lead: true },
          { x: q.x - w - 30, y: q.y - h / 2, lead: true }
        );
      }
      let ax = null, ay = null, lead = false;
      for (let i = 0; i < anchors.length; i++) {
        if (fits(anchors[i].x, anchors[i].y, q.selected)) {
          ax = anchors[i].x; ay = anchors[i].y; lead = anchors[i].lead; break;
        }
      }
      if (ax == null) {
        if (!q.selected) continue;
        ax = clamp(q.x + 8, 4, Math.max(4, W - 4 - w));
        ay = clamp(q.y - h / 2, 6, H - 6 - h);
      }
      placed.push({ x: ax - 1, y: ay, w: w + 2, h });
      const a = q.alpha;
      const col = q.dark ? [176, 168, 156]
        : status === 'hostile' ? [255, 138, 120]
          : status === 'alert' ? [246, 200, 90]
            : status === 'loyal' ? [140, 200, 244]
              : q.selected ? [228, 240, 248] : [214, 224, 210];
      if (lead) {
        // Clean offset leader line from the city marker to the nearest edge of the displaced label.
        const nx = clamp(q.x, ax, ax + w);
        const ny = clamp(q.y, ay, ay + h);
        const dx = nx - q.x, dy = ny - q.y;
        const dl = Math.hypot(dx, dy) || 1;
        if (dl > 11) {
          const sx = q.x + (dx / dl) * 6, sy = q.y + (dy / dl) * 6;
          ctx.strokeStyle = `rgba(2, 6, 8, ${(0.78 * a).toFixed(3)})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(nx, ny); ctx.stroke();
          ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${(0.64 * a).toFixed(3)})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(nx, ny); ctx.stroke();
          ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${(0.9 * a).toFixed(3)})`;
          ctx.beginPath(); ctx.arc(nx, ny, 1.5, 0, TAU); ctx.fill();
        }
      }
      const tx = ax + barW + 3;
      const ty = ay + h / 2 + 0.5;
      // Status tick + unboxed text with a dark halo: cartographic, not a UI chip.
      ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${(0.92 * a).toFixed(3)})`;
      ctx.fillRect(ax, ay + 3, 2.5, h - 6);
      ctx.strokeStyle = `rgba(2, 6, 8, ${(0.86 * a).toFixed(3)})`;
      ctx.lineWidth = 3;
      ctx.font = useMega ? fontMega : fontSmall;
      ctx.strokeText(name, tx, ty);
      ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${a.toFixed(3)})`;
      ctx.fillText(name, tx, ty);
      if (pct) {
        ctx.font = fontPct;
        const pxx = tx + tw + 4;
        ctx.strokeText(pct, pxx, ty);
        ctx.fillStyle = q.dark ? `rgba(190, 180, 166, ${a.toFixed(3)})` : status === 'hostile' ? `rgba(255, 170, 152, ${a.toFixed(3)})` : `rgba(250, 214, 120, ${a.toFixed(3)})`;
        ctx.fillText(pct, pxx, ty);
      }
      if (q.selected) {
        ctx.strokeStyle = `rgba(228, 240, 246, ${(0.62 * a).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ax, ay + h + 1.5);
        ctx.lineTo(ax + w, ay + h + 1.5);
        ctx.stroke();
      }
    }
  }
};
