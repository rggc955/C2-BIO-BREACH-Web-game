// GLOBAL C2 // native canvas telemetry chart engine — war-room deck charts.
// Hairline 1px strokes, recessed slate plot wells, CRT gridlines, in-canvas readout strip.
// No chart library, no gradients, no glow, no floating tooltips.

export const PAL = {
  crimson: '#e0564c',
  crimsonDim: '#8c3c37',
  ember: '#cf7446',
  amber: '#e2aa45',
  gold: '#d49a32',
  emerald: '#4dc9a0',
  teal: '#3d97a4',
  steel: '#5f8fa6',
  slate: '#8799a5',
  slateDim: '#48565f',
  steelWell: '#0a0f14',
  text: '#cfdbe2',
  muted: '#73868f',
  amberRGBA: 'rgba(226,170,69,0.55)'
};
const FONT = '"IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';
const pad2 = n => String(n).padStart(2, '0');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function hexRGBA(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function niceMax(v) {
  if (!(v > 0)) return 1;
  const e = Math.pow(10, Math.floor(Math.log10(v)));
  const m = v / e;
  const n = m <= 1 ? 1 : m <= 1.5 ? 1.5 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 3 ? 3 : m <= 4 ? 4 : m <= 5 ? 5 : m <= 6 ? 6 : m <= 8 ? 8 : 10;
  return n * e;
}

export function fmtAxis(v) {
  const a = Math.abs(v);
  if (a >= 1000) return (v / 1000).toFixed(a >= 10000 ? 0 : 1) + 'K';
  if (a >= 100) return v.toFixed(0);
  if (a >= 10) return v.toFixed(1);
  if (a >= 1) return v.toFixed(1);
  if (a === 0) return '0';
  return v.toFixed(2);
}

export class TelemetryChart {
  constructor(kind) {
    this.kind = kind;
    this.canvas = null;
    this.ctx = null;
    this.cfg = null;
    this.hidden = new Set();
    this.idx = null;       // scrubbed sample / row index (sticky)
    this.follow = true;    // keep pinned to newest sample
    this.row = null;       // hover row (bars / radar)
    this.geom = null;
    this.scrubbing = false;
    this.hovering = false;
    this.w = 0;
    this.h = 0;
  }

  attach(canvas) {
    if (this.canvas === canvas) return;
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    if (!canvas) return;
    canvas.addEventListener('pointerdown', e => this._down(e));
    canvas.addEventListener('pointermove', e => this._move(e));
    canvas.addEventListener('pointerup', e => this._up(e));
    canvas.addEventListener('pointercancel', e => this._up(e));
    canvas.addEventListener('pointerleave', e => this._leave(e));
  }

  setData(cfg) {
    const first = !this.cfg;
    this.cfg = cfg;
    const n = cfg.xs ? cfg.xs.length : 0;
    if (first || this.idx == null || this.follow) this.idx = n ? n - 1 : null;
    else if (cfg.xs) this.idx = Math.min(this.idx, n - 1);
    this.render();
  }

  toggle(key) {
    if (this.hidden.has(key)) this.hidden.delete(key);
    else this.hidden.add(key);
    this.render();
    return !this.hidden.has(key);
  }

  legendItems() {
    return (this.cfg && this.cfg.legend) || [];
  }

  /* ── pointer scrubbing ─────────────────────────────────────────── */
  _local(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  _down(e) {
    if (!this.cfg) return;
    this.scrubbing = true;
    this.hovering = true;
    try { this.canvas.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    this._pointer(e);
  }
  _move(e) {
    if (!this.cfg) return;
    if (e.pointerType === 'mouse') { this.hovering = true; this._pointer(e); return; }
    if (this.scrubbing) this._pointer(e);
  }
  _up() { this.scrubbing = false; }
  _leave(e) {
    if (e && e.pointerType && e.pointerType !== 'mouse') return;
    this.hovering = false;
    this.row = null;
    if (this.kind === 'bars' || this.kind === 'radar') this.render();
  }
  _pointer(e) {
    const g = this.geom;
    if (!g) return;
    const { x, y } = this._local(e);
    const cfg = this.cfg;
    if (this.kind === 'bars') {
      if (y >= g.y0 - 3 && y <= g.y1 + 3) {
        const r = clamp(Math.floor((y - g.y0) / g.rowH), 0, cfg.rows.length - 1);
        this.row = r; this.idx = r;
      }
      this.render();
      return;
    }
    if (this.kind === 'radar') {
      const dx = x - g.cx, dy = y - g.cy;
      const d = Math.hypot(dx, dy);
      if (d <= g.R * 1.9) {
        const a = Math.atan2(dy, dx);
        let best = 0, bd = 9;
        for (let i = 0; i < 5; i++) {
          const ang = -Math.PI / 2 + i * Math.PI * 2 / 5;
          let diff = Math.abs(Math.atan2(Math.sin(a - ang), Math.cos(a - ang)));
          if (diff < bd) { bd = diff; best = i; }
        }
        this.row = best; this.idx = best;
      }
      this.render();
      return;
    }
    // time-based charts
    const xs = cfg.xs;
    if (!xs || !xs.length) return;
    const px = clamp(x, g.x0, g.x1);
    const hh = g.h0 + ((px - g.x0) / Math.max(1, g.x1 - g.x0)) * (g.h1 - g.h0);
    let bi = 0, bdist = Infinity;
    for (let i = 0; i < xs.length; i++) {
      const d = Math.abs(xs[i] - hh);
      if (d < bdist) { bdist = d; bi = i; }
    }
    this.idx = bi;
    this.follow = bi >= xs.length - 1;
    this.render();
  }

  /* ── low-level primitives ──────────────────────────────────────── */
  _well() {
    const { ctx, w, h } = this;
    ctx.fillStyle = PAL.steelWell;
    ctx.fillRect(0, 0, w, h);
    // hairline CRT raster
    ctx.strokeStyle = 'rgba(150,172,186,0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = 2.5; y < h; y += 4) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
    // recessed bevel
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
    ctx.strokeStyle = 'rgba(160,184,198,0.10)';
    ctx.beginPath(); ctx.moveTo(0.5, h - 1.5); ctx.lineTo(w - 0.5, h - 1.5); ctx.stroke();
  }

  _strip(parts) {
    const { ctx, w } = this;
    if (!parts || !parts.length) return;
    const hh = 13;
    ctx.save();
    ctx.fillStyle = 'rgba(5,8,11,0.94)';
    ctx.fillRect(2, 2, w - 4, hh);
    ctx.fillStyle = 'rgba(226,170,69,0.5)';
    ctx.fillRect(2, 2 + hh, w - 4, 1);
    ctx.font = `700 8px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    let x = 6;
    const ym = 2 + hh / 2 + 0.5;
    for (const p of parts) {
      const tw = ctx.measureText(p.t).width;
      if (x + tw > w - 5) break;
      ctx.fillStyle = p.c || PAL.text;
      ctx.fillText(p.t, x, ym);
      x += tw + 6;
    }
    ctx.restore();
  }

  _timeFrame(dims) {
    const { ctx, w, h, cfg } = this;
    const padL = dims.padL, padR = dims.padR;
    const padT = 19, padB = dims.padB == null ? 16 : dims.padB;
    const x0 = padL, x1 = w - padR, y0 = padT, y1 = h - padB;
    const xs = cfg.xs;
    const n = xs.length;
    const h0 = xs[0], h1 = Math.max(xs[n - 1], h0 + 6);
    const X = hh => x0 + ((hh - h0) / (h1 - h0)) * (x1 - x0);
    this.geom = { x0, x1, y0, y1, h0, h1, n };

    // vertical 6h hairlines + day markers
    const spanD = (h1 - h0) / 24;
    const dayStep = spanD > 22 ? 3 : spanD > 12 ? 2 : 1;
    ctx.lineWidth = 1;
    for (let t = Math.ceil(h0 / 6) * 6; t <= h1 + 0.001; t += 6) {
      const x = Math.round(X(t)) + 0.5;
      const isDay = Math.abs(t % 24) < 0.01;
      ctx.strokeStyle = isDay ? 'rgba(148,170,184,0.20)' : 'rgba(148,170,184,0.07)';
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
      ctx.strokeStyle = isDay ? 'rgba(148,170,184,0.42)' : 'rgba(148,170,184,0.18)';
      ctx.beginPath(); ctx.moveTo(x, y1); ctx.lineTo(x, y1 + (isDay ? 4 : 2)); ctx.stroke();
      if (isDay) {
        const d = Math.floor(t / 24) + 1;
        if (d >= 1 && (d - 1) % dayStep === 0 && x > x0 + 10 && x < x1 - 4) {
          ctx.font = `700 8px ${FONT}`;
          ctx.fillStyle = 'rgba(160,180,192,0.72)';
          ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
          ctx.fillText('D' + pad2(d), x, y1 + 12);
        }
      }
    }
    // frame hairlines
    ctx.strokeStyle = 'rgba(148,170,184,0.28)';
    ctx.beginPath(); ctx.moveTo(x0 + 0.5, y0 + 0.5); ctx.lineTo(x0 + 0.5, y1 + 0.5); ctx.lineTo(x1 + 0.5, y1 + 0.5); ctx.stroke();
    ctx.fillStyle = PAL.muted;
    return { x0, x1, y0, y1, h0, h1, X, n };
  }

  _yTicks(y0, y1, min, max, fmt, padL, color) {
    const { ctx } = this;
    ctx.font = `8px ${FONT}`;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let i = 0; i <= 4; i++) {
      const v = min + (max - min) * (i / 4);
      const y = Math.round(y1 - (i / 4) * (y1 - y0)) + 0.5;
      ctx.strokeStyle = i === 0 ? 'rgba(148,170,184,0.22)' : 'rgba(148,170,184,0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(padL + 0.5, y); ctx.lineTo(this.w - 2, y); ctx.stroke();
      ctx.fillStyle = color || 'rgba(150,170,182,0.75)';
      ctx.fillText(fmt(v), padL - 4, y);
    }
  }

  _crosshairX(x) {
    const { ctx, geom } = this;
    if (!geom) return;
    const px = Math.round(x) + 0.5;
    ctx.save();
    ctx.strokeStyle = PAL.amberRGBA;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px, geom.y0 + 0.5); ctx.lineTo(px, geom.y1 + 0.5); ctx.stroke();
    ctx.restore();
    return px;
  }

  _plotSeriesTime(f, opt) {
    const { ctx, cfg } = this;
    const vis = opt.series.filter(s => !this.hidden.has(s.key));
    const right = opt.right || null;
    // left scale
    let lmax = 0;
    for (const s of vis) {
      if (s.axis === 'right') continue;
      for (const smp of cfg.samples) { const v = s.get(smp); if (v > lmax) lmax = v; }
    }
    const minV = opt.minV || 0;
    const topL = opt.fixedLeft || niceMax(Math.max(lmax * 1.08, opt.minTop || 1));
    const YL = v => f.y1 - ((v - minV) / (topL - minV)) * (f.y1 - f.y0);
    const YR = v => f.y1 - ((v - 0) / (opt.rightMax || 100)) * (f.y1 - f.y0);
    const Y = (s, v) => s.axis === 'right' ? YR(v) : YL(v);
    f.YL = YL; f.YR = YR; f.topL = topL;

    // horizontal grid + left labels
    this._yTicks(f.y0, f.y1, minV, topL, opt.leftFmt || fmtAxis, f.x0);
    // right axis labels
    if (right) {
      ctx.font = `8px ${FONT}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = right.color || 'rgba(150,170,182,0.75)';
      for (let i = 0; i <= 4; i++) {
        const y = Math.round(f.y1 - (i / 4) * (f.y1 - f.y0)) + 0.5;
        ctx.fillText(right.fmt(i / 4), f.x1 + 4, y);
      }
      if (right.subLabels) {
        ctx.textAlign = 'right';
        ctx.fillStyle = right.subColor || PAL.gold;
        ctx.font = `8px ${FONT}`;
        for (const sl of right.subLabels) {
          const y = Math.round(f.y1 - (sl.v / (opt.rightMax || 100)) * (f.y1 - f.y0)) + 0.5;
          ctx.fillText(sl.t, f.x1 - 3, y);
        }
      }
    }
    // crop lines to the plot well
    ctx.save();
    ctx.beginPath();
    ctx.rect(f.x0, f.y0 - 1, f.x1 - f.x0, f.y1 - f.y0 + 2);
    ctx.clip();
    // optional zero threshold (economy burn marker)
    if (opt.zeroLine && minV < 0) {
      const zy = Math.round(YL(0)) + 0.5;
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = 'rgba(224,86,76,0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(f.x0, zy); ctx.lineTo(f.x1, zy); ctx.stroke();
      ctx.restore();
      ctx.font = `700 7.5px ${FONT}`;
      ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
      ctx.fillStyle = 'rgba(224,86,76,0.9)';
      ctx.fillText('BURN THRESHOLD $0/M', f.x1 - 4, zy - 2);
    }
    // series lines
    for (const s of vis) {
      ctx.beginPath();
      for (let i = 0; i < f.n; i++) {
        const smp = cfg.samples[i];
        const x = f.X(cfg.xs[i]);
        const y = Y(s, s.get(smp));
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width || 1;
      if (s.dash) ctx.setLineDash(s.dash); else ctx.setLineDash([]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    // crosshair + dots
    if (this.idx != null && this.idx >= 0 && this.idx < f.n) {
      const px = this._crosshairX(f.X(cfg.xs[this.idx]));
      for (const s of vis) {
        const smp = cfg.samples[this.idx];
        const y = Y(s, s.get(smp));
        ctx.fillStyle = PAL.steelWell;
        ctx.fillRect(px - 2.5, y - 2.5, 5, 5);
        ctx.fillStyle = s.color;
        ctx.fillRect(px - 1.5, y - 1.5, 3, 3);
      }
    }
    // captions (skipped when the readout strip occupies the top row)
    if (!(cfg.readout && this.idx != null)) {
      ctx.font = `700 7.5px ${FONT}`;
      ctx.textBaseline = 'alphabetic';
      if (opt.leftCap) { ctx.textAlign = 'left'; ctx.fillStyle = opt.leftCapColor || PAL.muted; ctx.fillText(opt.leftCap, 4, 12); }
      if (opt.rightCap) { ctx.textAlign = 'right'; ctx.fillStyle = opt.rightCapColor || PAL.muted; ctx.fillText(opt.rightCap, this.w - 4, 12); }
    }
    return { Y, YL, YR, topL, vis };
  }

  /* ── render dispatch ───────────────────────────────────────────── */
  render() {
    const c = this.canvas, ctx = this.ctx, cfg = this.cfg;
    if (!c || !ctx || !cfg) return;
    const rect = c.getBoundingClientRect();
    const w = Math.round(rect.width), h = Math.round(rect.height);
    if (w < 24 || h < 24) return; // panel hidden
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (c.width !== bw || c.height !== bh) { c.width = bw; c.height = bh; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    this.w = w; this.h = h;
    this._well();
    if (cfg.kind === 'dual' || cfg.kind === 'econ') this._renderLines();
    else if (cfg.kind === 'stack') this._renderStack();
    else if (cfg.kind === 'bars') this._renderBars();
    else if (cfg.kind === 'radar') this._renderRadar();
    else if (cfg.kind === 'timeline') this._renderTimeline();
  }

  /* ── 1. dual-axis trajectory (also economy) ───────────────────── */
  _renderLines() {
    const cfg = this.cfg;
    const f = this._timeFrame({ padL: 36, padR: cfg.padR == null ? 38 : cfg.padR });
    const opt = {
      series: cfg.series,
      right: cfg.right,
      rightMax: cfg.rightMax,
      minV: cfg.minV || 0,
      zeroLine: !!cfg.zeroLine,
      fixedLeft: cfg.fixedLeft,
      minTop: cfg.minTop,
      leftFmt: cfg.leftFmt,
      leftCap: cfg.leftCap,
      rightCap: cfg.rightCap,
      leftCapColor: cfg.leftCapColor,
      rightCapColor: cfg.rightCapColor
    };
    if (cfg.minV < 0) {
      // negative-capable axis for burn-rate chart
      const res = this._renderNegLines(f, opt);
      if (res && cfg.readout && this.idx != null) this._strip(cfg.readout(this.idx));
      return;
    }
    this._plotSeriesTime(f, opt);
    if (cfg.readout && this.idx != null) this._strip(cfg.readout(this.idx));
  }

  _renderNegLines(f, opt) {
    const { ctx, cfg } = this;
    const vis = opt.series.filter(s => !this.hidden.has(s.key));
    let lo = 0, hi = 0;
    for (const s of vis) for (const smp of cfg.samples) { const v = s.get(smp); if (v < lo) lo = v; if (v > hi) hi = v; }
    const top = niceMax(Math.max(hi * 1.08, 1));
    const bot = lo < 0 ? -niceMax(Math.abs(lo) * 1.08) : 0;
    const YL = v => f.y1 - ((v - bot) / (top - bot)) * (f.y1 - f.y0);
    f.YL = YL; f.topL = top;
    const ticks = 4;
    ctx.font = `8px ${FONT}`;
    for (let i = 0; i <= ticks; i++) {
      const v = bot + (top - bot) * (i / ticks);
      const y = Math.round(YL(v)) + 0.5;
      ctx.strokeStyle = i === 0 ? 'rgba(148,170,184,0.22)' : 'rgba(148,170,184,0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(f.x0 + 0.5, y); ctx.lineTo(f.x1, y); ctx.stroke();
      ctx.fillStyle = 'rgba(150,170,182,0.75)';
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText((v > 0 ? '+' : '') + fmtAxis(v), f.x0 - 4, y);
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(f.x0, f.y0 - 1, f.x1 - f.x0, f.y1 - f.y0 + 2); ctx.clip();
    // zero / collapse threshold line
    const zy = Math.round(YL(0)) + 0.5;
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = 'rgba(224,86,76,0.78)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(f.x0, zy); ctx.lineTo(f.x1, zy); ctx.stroke();
    ctx.restore();
    ctx.font = `700 7.5px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(224,86,76,0.92)';
    ctx.fillText('COLLAPSE THRESHOLD $0/M', f.x1 - 4, zy - 2);
    for (const s of vis) {
      ctx.beginPath();
      for (let i = 0; i < f.n; i++) {
        const x = f.X(cfg.xs[i]), y = YL(s.get(cfg.samples[i]));
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = s.color; ctx.lineWidth = s.width || 1; ctx.lineJoin = 'round';
      if (s.dash) ctx.setLineDash(s.dash); else ctx.setLineDash([]);
      ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
    if (this.idx != null && this.idx >= 0 && this.idx < f.n) {
      const px = this._crosshairX(f.X(cfg.xs[this.idx]));
      for (const s of vis) {
        const y = YL(s.get(cfg.samples[this.idx]));
        ctx.fillStyle = PAL.steelWell; ctx.fillRect(px - 2.5, y - 2.5, 5, 5);
        ctx.fillStyle = s.color; ctx.fillRect(px - 1.5, y - 1.5, 3, 3);
      }
    }
    if (!(cfg.readout && this.idx != null)) {
      ctx.font = `700 7.5px ${FONT}`; ctx.textBaseline = 'alphabetic';
      if (opt.leftCap) { ctx.textAlign = 'left'; ctx.fillStyle = opt.leftCapColor || PAL.muted; ctx.fillText(opt.leftCap, 4, 12); }
      if (opt.rightCap) { ctx.textAlign = 'right'; ctx.fillStyle = opt.rightCapColor || PAL.muted; ctx.fillText(opt.rightCap, this.w - 4, 12); }
    }
    return true;
  }

  /* ── 2. stacked population / collapse area ─────────────────────── */
  _renderStack() {
    const { ctx, cfg } = this;
    const f = this._timeFrame({ padL: 34, padR: 10 });
    const bands = cfg.series.filter(s => !this.hidden.has(s.key));
    const Y = v => f.y1 - clamp(v, 0, 1) * (f.y1 - f.y0);
    f.YL = Y;
    this._yTicks(f.y0, f.y1, 0, 100, v => v.toFixed(0) + '%', f.x0);
    ctx.save();
    ctx.beginPath(); ctx.rect(f.x0, f.y0, f.x1 - f.x0, f.y1 - f.y0); ctx.clip();
    // cumulative stack per sample, bottom -> top
    const totals = new Array(f.n).fill(0);
    for (const b of bands) {
      ctx.beginPath();
      for (let i = 0; i < f.n; i++) {
        const v = cfg.get(b, cfg.samples[i]);
        totals[i] += v;
        const x = f.X(cfg.xs[i]);
        const y = Y(totals[i]);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let i = f.n - 1; i >= 0; i--) {
        const x = f.X(cfg.xs[i]);
        const y = Y(totals[i] - cfg.get(b, cfg.samples[i]));
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = b.color;
      ctx.fill();
      // 1px top edge + dark separator
      ctx.strokeStyle = 'rgba(6,10,14,0.85)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < f.n; i++) {
        const x = f.X(cfg.xs[i]), y = Math.round(Y(totals[i])) + 0.5;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = hexRGBA(b.edge || '#ffffff', 0.34);
      ctx.stroke();
    }
    ctx.restore();
    if (this.idx != null && this.idx >= 0 && this.idx < f.n) this._crosshairX(f.X(cfg.xs[this.idx]));
    if (!(cfg.readout && this.idx != null)) {
      ctx.font = `700 7.5px ${FONT}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = PAL.muted;
      ctx.fillText('% OF GLOBAL POPULATION', 4, 12);
    }
    if (cfg.readout && this.idx != null) this._strip(cfg.readout(this.idx));
  }

  /* ── 3. regional threat matrix (grouped horizontal bars) ───────── */
  _renderBars() {
    const { ctx, cfg, w, h } = this;
    const padL = 84, padR = 40, padT = 15, padB = 15;
    const x0 = padL, x1 = w - padR, y0 = padT, y1 = h - padB;
    const n = cfg.rows.length;
    const rowH = (y1 - y0) / n;
    this.geom = { x0, x1, y0, y1, rowH, n };
    const metrics = cfg.metrics;
    const vis = metrics.filter(m => !this.hidden.has(m.key));
    // auto denominator for infection bars so small regional shares stay readable
    let infMax = 0;
    for (const r of cfg.rows) infMax = Math.max(infMax, r.inf || 0);
    const infDen = Math.max(1.5, niceMax(infMax * 1.25));
    const denomOf = m => m.key === 'inf' ? infDen : (m.max || 100);
    // vertical grid 0..100
    ctx.font = `7.5px ${FONT}`;
    for (let i = 0; i <= 4; i++) {
      const x = Math.round(x0 + (i / 4) * (x1 - x0)) + 0.5;
      ctx.strokeStyle = 'rgba(148,170,184,0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
      ctx.fillStyle = 'rgba(150,170,182,0.6)';
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(String(i * 25), x, y1 + 10);
    }
    ctx.strokeStyle = 'rgba(148,170,184,0.28)';
    ctx.beginPath(); ctx.moveTo(x0 + 0.5, y0 + 0.5); ctx.lineTo(x0 + 0.5, y1 + 0.5); ctx.lineTo(x1 + 0.5, y1 + 0.5); ctx.stroke();
    const barH = n >= 7 ? 4 : 5;
    const gap = (rowH - 4 - 2 - barH * 4) / 3;
    const step = barH + gap;
    for (let r = 0; r < n; r++) {
      const row = cfg.rows[r];
      const ry = y0 + r * rowH;
      if (r === this.row) {
        ctx.fillStyle = 'rgba(226,170,69,0.07)';
        ctx.fillRect(x0 + 1, ry, x1 - x0 - 1, rowH);
        ctx.strokeStyle = 'rgba(226,170,69,0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x0 + 1, ry + 0.5); ctx.lineTo(x0 + 1, ry + rowH - 0.5); ctx.stroke();
      }
      if (r > 0) {
        ctx.strokeStyle = 'rgba(148,170,184,0.08)';
        ctx.beginPath(); ctx.moveTo(2, Math.round(ry) + 0.5); ctx.lineTo(x1, Math.round(ry) + 0.5); ctx.stroke();
      }
      // region label
      ctx.font = `700 8px ${FONT}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = r === this.row ? PAL.text : 'rgba(168,188,200,0.86)';
      ctx.fillText(row.short || row.key, 4, ry + rowH / 2 - 3);
      ctx.font = `7.5px ${FONT}`;
      ctx.fillStyle = 'rgba(118,138,150,0.85)';
      const sub = row.sub || '';
      if (sub) ctx.fillText(sub, 4, ry + rowH / 2 + 6);
      // metric tracks
      for (let mi = 0; mi < metrics.length; mi++) {
        const m = metrics[mi];
        const by = ry + 4 + mi * step;
        const den = denomOf(m);
        const frac = clamp((row[m.key] || 0) / den, 0, 1);
        if (!this.hidden.has(m.key)) {
          ctx.fillStyle = 'rgba(160,184,198,0.07)';
          ctx.fillRect(x0 + 1, by, x1 - x0 - 1, barH);
          ctx.fillStyle = m.color;
          const bw = Math.max(row[m.key] > 0 ? 1 : 0, frac * (x1 - x0 - 1));
          ctx.fillRect(x0 + 1, by, bw, barH);
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(x0 + 1, by + barH - 1, bw, 1);
        }
      }
      // infection % value column
      ctx.font = `700 8.5px ${FONT}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const infV = row.inf || 0;
      ctx.fillStyle = infV >= 5 ? PAL.crimson : infV >= 0.5 ? PAL.amber : PAL.slate;
      ctx.fillText((infV >= 10 ? infV.toFixed(0) : infV >= 1 ? infV.toFixed(1) : infV.toFixed(2)) + '%', x1 + 4, ry + rowH / 2);
    }
    if (!(cfg.readout && this.row != null)) {
      ctx.font = `700 7.5px ${FONT}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = PAL.muted;
      ctx.fillText('THREAT MATRIX // 0-100', 4, 10);
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(224,86,76,0.85)';
      ctx.fillText('INF', w - 4, 10);
    }
    if (cfg.readout && this.row != null) this._strip(cfg.readout(this.row));
  }

  /* ── 4. vector radar ───────────────────────────────────────────── */
  _renderRadar() {
    const { ctx, cfg, w, h } = this;
    const cx = w / 2, cy = h / 2 + 5;
    const R = Math.max(24, Math.min(w * 0.27, (h - 52) / 2));
    this.geom = { cx, cy, R };
    const axes = cfg.axes; // [{label, value, color}]
    const N = axes.length;
    const pt = (i, f) => {
      const a = -Math.PI / 2 + i * Math.PI * 2 / N;
      return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f];
    };
    // rings
    ctx.lineWidth = 1;
    for (const f of [0.25, 0.5, 0.75, 1]) {
      ctx.beginPath();
      for (let i = 0; i < N; i++) { const [x, y] = pt(i, f); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.closePath();
      ctx.strokeStyle = f === 1 ? 'rgba(148,170,184,0.32)' : 'rgba(148,170,184,0.12)';
      ctx.stroke();
    }
    // spokes
    for (let i = 0; i < N; i++) {
      const [x, y] = pt(i, 1);
      ctx.strokeStyle = 'rgba(148,170,184,0.16)';
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
    }
    // value polygon (sqrt radius scaling keeps small vector shares legible; labels show true %)
    const rf = i => Math.sqrt(clamp(axes[i].value, 0, 1));
    ctx.beginPath();
    for (let i = 0; i < N; i++) { const [x, y] = pt(i, rf(i)); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.closePath();
    ctx.fillStyle = 'rgba(224,86,76,0.17)';
    ctx.fill();
    ctx.strokeStyle = PAL.crimson; ctx.lineWidth = 1.2; ctx.stroke();
    // vertices + labels
    ctx.font = `700 8px ${FONT}`;
    for (let i = 0; i < N; i++) {
      const [x, y] = pt(i, rf(i));
      ctx.fillStyle = PAL.steelWell; ctx.fillRect(x - 2.5, y - 2.5, 5, 5);
      ctx.fillStyle = this.row === i ? PAL.amber : PAL.crimson;
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      const [lx, ly] = pt(i, 1.32);
      ctx.textAlign = Math.abs(lx - cx) < 8 ? 'center' : lx > cx ? 'left' : 'right';
      ctx.textBaseline = ly > cy + 6 ? 'top' : ly < cy - 6 ? 'bottom' : 'middle';
      ctx.fillStyle = this.row === i ? PAL.amber : 'rgba(176,196,208,0.9)';
      ctx.fillText(axes[i].label, lx, ly);
      ctx.font = `7.5px ${FONT}`;
      ctx.fillStyle = this.row === i ? PAL.amber : 'rgba(130,150,163,0.9)';
      const vy = ly > cy + 6 ? ly - 9 : ly + 10;
      ctx.fillText((axes[i].value * 100).toFixed(axes[i].value > 0 && axes[i].value < 0.01 ? 1 : 0) + '%', lx, vy);
      ctx.font = `700 8px ${FONT}`;
    }
    if (!(cfg.readout && (this.row != null || this.idx != null))) {
      ctx.font = `700 7.5px ${FONT}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = PAL.muted;
      ctx.fillText('VECTOR SHARE // SPREAD EVENTS', 4, 11);
    }
    if ((this.row != null || this.idx != null) && cfg.readout) this._strip(cfg.readout(this.row != null ? this.row : this.idx));
  }

  /* ── 5. mutation severity timeline ─────────────────────────────── */
  _renderTimeline() {
    const { ctx, cfg } = this;
    const f = this._timeFrame({ padL: 30, padR: 10 });
    const maxT = 8;
    const Y = v => f.y1 - clamp(v, 0, maxT) / maxT * (f.y1 - f.y0);
    f.YL = Y;
    // severity grid 0..8 step 2
    ctx.font = `8px ${FONT}`;
    for (let i = 0; i <= 4; i++) {
      const v = i * 2;
      const y = Math.round(Y(v)) + 0.5;
      ctx.strokeStyle = i === 0 ? 'rgba(148,170,184,0.22)' : 'rgba(148,170,184,0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(f.x0 + 0.5, y); ctx.lineTo(f.x1, y); ctx.stroke();
      ctx.fillStyle = 'rgba(150,170,182,0.75)';
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText('T' + v, f.x0 - 4, y);
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(f.x0, f.y0, f.x1 - f.x0, f.y1 - f.y0); ctx.clip();
    // black-swan severity spikes
    for (const sp of cfg.spikes || []) {
      if (sp.h < f.h0 || sp.h > f.h1) continue;
      const x = Math.round(f.X(sp.h)) + 0.5;
      ctx.strokeStyle = 'rgba(224,86,76,0.62)';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath(); ctx.moveTo(x, f.y0 + 1); ctx.lineTo(x, f.y1); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = PAL.crimson;
      ctx.beginPath(); ctx.moveTo(x, f.y0 + 1); ctx.lineTo(x - 3, f.y0 + 6); ctx.lineTo(x + 3, f.y0 + 6); ctx.closePath(); ctx.fill();
    }
    // step line of mutation tier
    ctx.beginPath();
    let prevY = null;
    for (let i = 0; i < f.n; i++) {
      const x = f.X(cfg.xs[i]);
      const y = Y(cfg.getTier(cfg.samples[i]));
      if (i === 0) { ctx.moveTo(x, y); prevY = y; continue; }
      ctx.lineTo(x, prevY); ctx.lineTo(x, y); prevY = y;
    }
    ctx.strokeStyle = PAL.amber; ctx.lineWidth = 1.4; ctx.lineJoin = 'miter'; ctx.stroke();
    // faint area under the step line
    ctx.lineTo(f.X(cfg.xs[f.n - 1]), f.y1); ctx.lineTo(f.X(cfg.xs[0]), f.y1); ctx.closePath();
    ctx.fillStyle = 'rgba(226,170,69,0.10)'; ctx.fill();
    ctx.restore();
    if (this.idx != null && this.idx >= 0 && this.idx < f.n) {
      const px = this._crosshairX(f.X(cfg.xs[this.idx]));
      const y = Y(cfg.getTier(cfg.samples[this.idx]));
      ctx.fillStyle = PAL.steelWell; ctx.fillRect(px - 2.5, y - 2.5, 5, 5);
      ctx.fillStyle = PAL.amber; ctx.fillRect(px - 1.5, y - 1.5, 3, 3);
    }
    if (!(cfg.readout && this.idx != null)) {
      ctx.font = `700 7.5px ${FONT}`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = PAL.muted;
      ctx.fillText('MUTATION TIER / SWAN SPIKES', 4, 11);
    }
    if (cfg.readout && this.idx != null) this._strip(cfg.readout(this.idx));
  }
}
