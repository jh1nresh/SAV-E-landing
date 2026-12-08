// Sakuga Tabs: the raised tab itself slides to the one you pick, stretching as it goes, and lands with wedges above it, a puff at the side
// it came from and speed lines behind it.
//
// Adapted from Sakuga VFX c3dabb173928a3ad2372183103caf2e6f50953d0 (MIT).
// In Savvy, <sakuga-tabs> contains ordinary navigation links.
(() => {
function component(fx) {
const { Spring, clamp, later, at, ticks, puff, lines } = fx;

// Savvy adaptation: the four destinations are hash links. Keep their browser
// navigation semantics and feed selection changes into Sakuga's original spring and landing effects.
class SakugaTabs extends fx.Base {
  static fromChildren = true;
  static css = `
    :host { display: block; min-width: 0; }
    .tabs { position: relative; isolation: isolate; display: grid; grid-template-columns: var(--workspace-tab-columns); border: var(--sk-bw, 1px) solid var(--sk-line, rgba(30,29,27,0.14)); border-radius: 9999px; background: var(--sk-card); box-shadow: var(--sk-sh, none); overflow: hidden; }
    .seams { position: absolute; inset: 0; display: grid; grid-template-columns: var(--workspace-tab-columns); overflow: hidden; border-radius: inherit; pointer-events: none; }
    .seams span + span { border-inline-start: 1px solid var(--sk-line, var(--line, rgba(30,29,27,0.14))); }
    .ind { position: absolute; top: 0; bottom: 0; left: 0; width: 0; border: 0; border-radius: 9999px; background: var(--sk-soft, rgba(30,29,27,0.08)); box-sizing: border-box; transform-origin: center left; pointer-events: none; }
  `;

  render() {
    const seams = '<span></span>'.repeat(this.querySelectorAll('a').length);
    return `<div class="tabs" part="tabs"><div class="seams" aria-hidden="true">${seams}</div><span class="ind" part="indicator" aria-hidden="true"></span><slot></slot></div>`;
  }

  connectedCallback() {
    super.connectedCallback();
    if (this.track) this.resize.observe(this.track);
  }

  disconnectedCallback() {
    this.resize?.disconnect();
    super.disconnectedCallback();
  }

  get selected() { return [...this.querySelectorAll('a')].findIndex(link => link.hasAttribute('aria-current')); }
  set selected(index) { this.go(index, true); }

  go(index, quiet) {
    const link = this.links?.[index];
    if (!link || (!quiet && index === this.selected)) return;
    this.links.forEach((item, i) => {
      if (i === index) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
    const bounds = link.getBoundingClientRect();
    this.railEdge = this.track.clientLeft;
    const inset = bounds.left - this.track.getBoundingClientRect().left - this.railEdge;
    const left = index === 0 ? -this.railEdge : inset;
    this.dir = Math.sign(left - this.sx.x) || 1;
    this.railWidth = this.track.clientWidth;
    this.sx.to = left;
    this.sw.to = index === this.links.length - 1
      ? this.railWidth + this.railEdge - left
      : bounds.width + inset - left;
    if (quiet || fx.calm) {
      this.snap();
    } else {
      this.raise(-1);
      this.pending = true;
    }
  }

  raise(index) {
    this.links.forEach((link, i) => link.toggleAttribute('data-raised', index === i));
  }

  snap() {
    for (const spring of [this.sx, this.sw, this.up]) {
      spring.x = spring.to;
      spring.v = 0;
    }
    this.pending = false;
    this.raise(this.selected);
  }

  setup() {
    this.ind = this.$('.ind');
    this.track = this.$('.tabs');
    this.links = [...this.querySelectorAll('a')];
    this.sx = new Spring(0, 320, 23);
    this.sw = new Spring(10, 320, 26);
    this.up = new Spring(0, 420, 13);
    this.pending = false;
    this.links.forEach((link, index) => link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      this.go(index, false);
    }));
    this.go(Math.max(0, this.selected), true);
    this.resize = new ResizeObserver(() => this.go(this.selected, true));
  }

  frame(dt) {
    if (fx.calm && (this.pending || this.up.x)) this.snap();
    const sx = this.sx;
    const x = sx.step(dt);
    const stretch = Math.min(34, Math.abs(sx.v) * 0.045);
    const start = x - (sx.v > 0 ? stretch : 0);
    const outerRight = this.railWidth + this.railEdge;
    const left = clamp(start, -this.railEdge, outerRight);
    const right = clamp(start + this.sw.step(dt) + stretch, left, outerRight);
    const u = this.up.step(dt);
    this.ind.style.transform = `translateX(${left}px) scaleY(${1 - u / 48})`;
    this.ind.style.width = right - left + 'px';
    if (this.pending && Math.abs(x - sx.to) < 3 && Math.abs(sx.v) < 75) {
      this.pending = false;
      const landed = this.selected;
      this.raise(landed);
      this.up.x = -3;
      const c = at(this.links[landed]), dir = this.dir;
      ticks(c.x, c.y - c.h / 2 - 8, { dir: -Math.PI / 2, n: 3, r: 3, len: 7, fan: 0.45, life: 0.24 });
      lines(c.x - dir * c.w / 2, c.y, { n: 2, dir: dir > 0 ? Math.PI : 0, len: 18, spread: 6, life: 0.2 });
    }
  }
}
fx.define('sakuga-tabs', SakugaTabs);
}

// >>> sakuga core (copied from core.js)
// Sakuga VFX core: Monochrome Ink springs and refined tactile effects, shared by every component.
// Each component file carries a copy of this between its core markers, so any one file works on its own. The first one loaded
// sets window.SakugaFX and the others use it.
(() => {
'use strict';
if (window.SakugaFX) return;
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const out = (t) => 1 - (1 - t) ** 3, inn = (t) => t * t * t, back = (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;

// A spring: gives controls a crisp, tactile settle instead of stopping dead.
class Spring {
  constructor(x = 0, k = 300, d = 20) { this.x = x; this.v = 0; this.to = x; this.k = k; this.d = d; }
  step(dt) { if (!(dt > 0)) return this.x; for (let n = Math.ceil(dt / 0.008), h = dt / n; n--;) { this.v += (-this.k * (this.x - this.to) - this.d * this.v) * h; this.x += this.v * h; } return this.x; }
}

// ───────── the monochrome ink palette ─────────
const LIGHT_P = { fill: '#faf9f4', shade: '#e5e2db', line: '#1e1d1b', accent: '#b8481f', ink: '#1e1d1b', sfx: ['#1e1d1b', '#faf9f4'] };
const DARK_P = { fill: '#141413', shade: '#2a2926', line: '#faf9f4', accent: '#d9693e', ink: '#faf9f4', sfx: ['#faf9f4', '#141413'] };
const palette = () => (document.documentElement.dataset.theme === 'dark' ? DARK_P : LIGHT_P);

const VARS_LIGHT = '--sk-card:#ffffff;--sk-ink:#1e1d1b;--sk-dim:#5f5b55;--sk-line:rgba(30,29,27,0.14);--sk-soft:rgba(30,29,27,0.08);--sk-pri:#1e1d1b;--sk-pri-ink:#faf9f4;--sk-acc:#b8481f;--sk-track:#e5e2db;--sk-r:12px;--sk-bw:1px;--sk-sh:0 8px 24px rgba(30,29,27,0.1);--sk-btn-sh:none;--sk-btn-line:rgba(30,29,27,0.14);--sk-alt-sh:none;--sk-alt-line:rgba(30,29,27,0.14);--sk-tick:var(--sk-ink);--sk-fill:var(--sk-pri);--sk-on-pri:#faf9f4;';
const VARS_DARK = '--sk-card:#141413;--sk-ink:#faf9f4;--sk-dim:#9e9b95;--sk-line:rgba(255,255,255,0.11);--sk-soft:rgba(255,255,255,0.08);--sk-pri:#faf9f4;--sk-pri-ink:#0a0a09;--sk-acc:#d9693e;--sk-track:#2a2926;--sk-sh:0 12px 28px rgba(0,0,0,0.45);--sk-btn-sh:none;--sk-btn-line:rgba(255,255,255,0.14);--sk-alt-sh:none;--sk-alt-line:rgba(255,255,255,0.11);--sk-tick:var(--sk-ink);--sk-fill:var(--sk-pri);--sk-on-pri:#0a0a09;';
// :where() keeps these at zero specificity, so a page's own :root variables win.
const pageCss = `:where(:root){${VARS_LIGHT}}:where(:root[data-theme="dark"]){${VARS_DARK}}
canvas.sakuga-fx{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483000}`;
document.head.append(Object.assign(document.createElement('style'), { textContent: pageCss }));

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let calm = reduce.matches; reduce.addEventListener?.('change', (e) => { calm = e.matches; });

// ───────── layers ─────────
let g = null, dpr = 1;
const front = { c: null, g: null, live: [], dirty: false }, layers = [front];
function ensureFront() {
  if (front.c || !document.body) return;
  front.c = Object.assign(document.createElement('canvas'), { className: 'sakuga-fx' }); front.c.setAttribute('aria-hidden', 'true');
  document.body.append(front.c); front.g = front.c.getContext('2d'); size();
}
function size() { dpr = Math.min(2.5, devicePixelRatio || 1); if (front.c) { front.c.width = innerWidth * dpr; front.c.height = innerHeight * dpr; } }
addEventListener('resize', size);
function backLayer(canvas) { const L = { c: canvas, g: canvas.getContext('2d'), live: [], dirty: false }; layers.push(L); return L; }
const add = (life, draw, L) => { const p = { t: 0, life, draw }; if (!calm) { L = L || front; if (L === front) ensureFront(); L.live.push(p); start(); } return p; };
const persist = (draw, layer) => add(Infinity, draw, layer);
function tick(dt) {
  for (const L of layers) {
    if (!L.c || (!L.live.length && !L.dirty)) continue;
    let ox = scrollX, oy = scrollY;
    if (L !== front) {
      if (!L.c.isConnected) { L.live = []; L.dirty = false; continue; }
      const r = L.c.getBoundingClientRect(), w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
      if (L.c.width !== w) L.c.width = w; if (L.c.height !== h) L.c.height = h; ox += r.left; oy += r.top;
    }
    g = L.g; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, L.c.width / dpr, L.c.height / dpr);
    g.translate(-ox, -oy); g.lineJoin = g.lineCap = 'round';
    L.live = L.live.filter((p) => !p.dead && (p.t += dt) < p.life);
    for (const p of L.live) { g.save(); p.draw(p.t / p.life, p.t, dt); g.restore(); }
    L.dirty = L.live.length > 0;
  }
}

// ───────── the clock ─────────
let now = 0, last = 0, running = false;
const frames = new Set(), timers = [];
const later = (ms, f) => { timers.push({ at: now + ms / 1000, f }); start(); };
function advance(dt) {
  now += dt;
  const due = timers.filter((q) => q.at <= now).sort((a, b) => a.at - b.at); if (due.length) for (const q of due) timers.splice(timers.indexOf(q), 1);
  for (const q of due) q.f();
  for (const f of frames) f(dt);
  tick(dt);
}
function loop(ms) {
  if (!running) return;
  const dt = clamp((ms - last) / 1000, 0, 0.034); last = ms;
  if (!api.paused) advance(dt);
  if (!frames.size && !timers.length && layers.every((L) => !L.live.length && !L.dirty)) { running = false; return; }
  requestAnimationFrame(loop);
}
function start() { if (running) return; running = true; last = performance.now(); requestAnimationFrame(loop); }

// ───────── refined monochrome ink effects ─────────
function blob(cs, lw = 1.2) {
  const P = palette();
  const u = new Path2D(); for (const [x, y, r] of cs) if (r > 0.3) { u.moveTo(x + r, y); u.arc(x, y, r, 0, TAU); }
  g.save(); g.globalAlpha = 0.22; g.fillStyle = P.shade; g.fill(u); g.strokeStyle = P.line; g.lineWidth = lw; g.stroke(u); g.restore();
}
function shape(path, lw = 1.2, _off = 0, fill) {
  const P = palette();
  g.save(); g.fillStyle = fill || P.fill; g.fill(path); g.strokeStyle = P.line; g.lineWidth = lw; g.stroke(path); g.restore();
}
// subtle monochrome ink mist dots
function puff(x, y, { n = 3, size = 5, vx = 0, vy = -12, life = 0.32, spread = 0.8 } = {}) {
  const count = Math.min(n, 3);
  const pts = Array.from({ length: count }, (_, i) => ({ a: (i / count) * TAU + rnd(0.5), d: rnd(0.4, 1) * size * spread, r: rnd(1.2, 2.2) }));
  add(Math.min(life, 0.36), (k) => {
    const P = palette(), e = out(k), alpha = (1 - k) * 0.26;
    if (alpha <= 0.01) return;
    g.save(); g.globalAlpha = alpha; g.fillStyle = P.line;
    for (const p of pts) {
      const px = x + vx * e * 0.35 + Math.cos(p.a) * p.d * (0.4 + e), py = y + vy * e * 0.35 + Math.sin(p.a) * p.d * (0.4 + e);
      g.beginPath(); g.arc(px, py, p.r * (1 - k * 0.4), 0, TAU); g.fill();
    }
    g.restore();
  });
}
// refined monochrome ink ripple + subtle vermilion stamp pulse dot
function burst(x, y, { r = 22, life = 0.3, layer } = {}) {
  const rad = Math.min(r, 34);
  add(Math.min(life, 0.36), (k) => {
    const P = palette(), e = out(k), fade = 1 - k;
    if (fade <= 0.01) return;
    // primary ink ripple
    g.save();
    g.globalAlpha = fade * 0.42;
    g.strokeStyle = P.line;
    g.lineWidth = Math.max(0.6, 1.8 * fade);
    g.beginPath(); g.arc(x, y, rad * (0.28 + e * 0.85), 0, TAU); g.stroke();
    // subtle vermilion ink-stamp center dot
    const dotFade = clamp(1 - k * 1.45);
    if (dotFade > 0.01) {
      g.globalAlpha = dotFade * 0.72;
      g.fillStyle = P.accent;
      g.beginPath(); g.arc(x, y, 2.6 * (0.6 + e * 0.6), 0, TAU); g.fill();
    }
    g.restore();
  }, layer);
}
// minimal fine monochrome ink flecks
function shards(x, y, { n = 4, speed = 90, size = 2.5, life = 0.34, dir = -Math.PI / 2, arc = TAU, grav = 160 } = {}) {
  const count = Math.min(n, 4);
  for (let i = 0; i < count; i++) {
    const a = dir + rnd(-arc, arc) / 2, v = Math.min(speed, 110) * rnd(0.45, 0.9), r0 = Math.min(size, 2.4) * rnd(0.7, 1);
    add(Math.min(life, 0.34) * rnd(0.75, 1), (k, t) => {
      const P = palette(), alpha = (1 - k) * 0.38;
      if (alpha <= 0.01) return;
      const px = x + Math.cos(a) * v * t, py = y + Math.sin(a) * v * t + grav * 0.35 * t * t;
      g.save(); g.globalAlpha = alpha; g.fillStyle = P.line;
      g.beginPath(); g.arc(px, py, r0 * (1 - k * 0.5), 0, TAU); g.fill(); g.restore();
    });
  }
}
// crisp monochrome ink ripple ring
function ring(x, y, { rx = 24, ry, life = 0.3, w = 1.6 } = {}) {
  const ryVal = ry ?? rx;
  add(Math.min(life, 0.38), (k) => {
    const P = palette(), s = out(k), alpha = (1 - k) * 0.45, lw = Math.max(0.6, Math.min(w, 2.2) * (1 - k * 0.65));
    if (alpha <= 0.01) return;
    g.save(); g.globalAlpha = alpha; g.strokeStyle = P.line; g.lineWidth = lw;
    g.beginPath(); g.ellipse(x, y, rx * (0.28 + s * 0.78), ryVal * (0.28 + s * 0.78), 0, 0, TAU); g.stroke();
    g.restore();
  });
}
function splash(x, y, { w = 22, life = 0.3 } = {}) {
  ring(x, y, { rx: w * 0.7, ry: w * 0.35, life, w: 1.5 });
}
function slash(x, y, { len = 48, ang = -0.5, life = 0.26, col } = {}) {
  add(life, (k) => {
    const P = palette(), head = out(clamp(k / 0.5)), tail = inn(clamp((k - 0.25) / 0.75));
    if (head - tail < 0.02) return;
    g.save(); g.globalAlpha = (1 - k) * 0.45; g.strokeStyle = col || P.line; g.lineWidth = 1.8 * (1 - k * 0.5);
    g.beginPath(); g.moveTo(x + Math.cos(ang) * len * (tail - 0.5), y + Math.sin(ang) * len * (tail - 0.5));
    g.lineTo(x + Math.cos(ang) * len * (head - 0.5), y + Math.sin(ang) * len * (head - 0.5)); g.stroke(); g.restore();
  });
}
// fine monochrome motion hairlines
function lines(x, y, { n = 3, dir = Math.PI, len = 24, spread = 12, life = 0.24 } = {}) {
  const count = Math.min(n, 4);
  for (let i = 0; i < count; i++) {
    const o = rnd(-spread, spread), l = Math.min(len, 30) * rnd(0.55, 1), d = rnd(0, 0.18);
    add(Math.min(life, 0.28), (k) => {
      const P = palette(), kk = clamp((k - d) / (1 - d)), a = out(kk), b = inn(kk);
      if (kk <= 0 || a - b < 0.02) return;
      const px = x - Math.sin(dir) * o, py = y + Math.cos(dir) * o;
      g.save(); g.globalAlpha = (1 - kk) * 0.38; g.strokeStyle = P.line; g.lineWidth = 1.25 * (1 - b * 0.6);
      g.beginPath(); g.moveTo(px + Math.cos(dir) * l * b, py + Math.sin(dir) * l * b);
      g.lineTo(px + Math.cos(dir) * l * (0.2 + a * 0.9), py + Math.sin(dir) * l * (0.2 + a * 0.9)); g.stroke(); g.restore();
    });
  }
}
// fine monochrome ink ticks (with optional subtle stamp accent on center tick)
function ticks(x, y, { n = 3, r = 8, len = 8, dir = -0.9, life = 0.26, fan = 0.4 } = {}) {
  const count = Math.min(n, 3);
  add(Math.min(life, 0.32), (k) => {
    const P = palette(), a = out(clamp(k / 0.5)), b = inn(clamp((k - 0.35) / 0.65)), alpha = (1 - k) * 0.52;
    if (alpha <= 0.01) return;
    g.save(); g.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const an = dir + (i - (count - 1) / 2) * fan, r0 = r + Math.min(len, 12) * b, r1 = r + Math.min(len, 12) * a;
      if (r1 - r0 < 0.8) continue;
      g.globalAlpha = alpha;
      g.strokeStyle = (count === 3 && i === 1) ? P.accent : P.line;
      g.lineWidth = 1.5 * (1 - k * 0.4);
      g.beginPath(); g.moveTo(x + Math.cos(an) * r0, y + Math.sin(an) * r0); g.lineTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1); g.stroke();
    }
    g.restore();
  });
}
function donut(x, y, { r = 14, vx = 8, vy = -14, life = 0.34 } = {}) {
  add(Math.min(life, 0.36), (k) => {
    const P = palette(), e = out(k), alpha = (1 - k) * 0.28;
    if (alpha <= 0.01) return;
    g.save(); g.globalAlpha = alpha; g.strokeStyle = P.line; g.lineWidth = 1.2;
    g.beginPath(); g.arc(x + vx * e * 0.4, y + vy * e * 0.4, Math.min(r, 18) * (0.4 + e * 0.6), 0, TAU); g.stroke(); g.restore();
  });
}
function wob(x, y, { dir = 1, r = 12, life = 0.28 } = {}) {
  add(Math.min(life, 0.3), (k) => {
    const P = palette(), alpha = (1 - k) * 0.35;
    if (alpha <= 0.01) return;
    g.save(); g.globalAlpha = alpha; g.strokeStyle = P.line; g.lineWidth = 1.3 * (1 - k * 0.5);
    g.beginPath(); const rr = r + out(k) * 5, c = dir > 0 ? 0 : Math.PI;
    g.arc(x - dir * r, y, rr, c - 0.38, c + 0.38); g.stroke(); g.restore();
  });
}
// refined monochrome stamp pulse dot + hairline glint
function kira(x, y, { r = 6, life = 0.3, col } = {}) {
  const rad = Math.min(r, 8);
  add(Math.min(life, 0.34), (k) => {
    const P = palette(), e = out(k), fade = 1 - k;
    if (fade <= 0.01) return;
    g.save(); g.translate(x, y);
    g.globalAlpha = fade * 0.55;
    g.fillStyle = (col && !/^#ff/i.test(col)) ? col : P.accent;
    g.beginPath(); g.arc(0, 0, 2.2 * (1 - k * 0.35), 0, TAU); g.fill();
    g.globalAlpha = fade * 0.36;
    g.strokeStyle = P.line; g.lineWidth = 1.1;
    g.beginPath(); g.arc(0, 0, rad * (0.35 + e * 0.9), 0, TAU); g.stroke();
    g.restore();
  });
}
// Comic lettering disabled in Monochrome Ink motion; kept as no-op for API compatibility.
function sfx() {}
const hollow = () => { const P = palette(); return { col: P.fill, edge: P.ink }; };
const dotted = () => { const P = palette(); return { dots: true, edge: P.ink }; };

// ───────── for components ─────────
const at = (el, fx = 0.5, fy = 0.5) => { const b = el.getBoundingClientRect(); return { x: b.left + scrollX + b.width * fx, y: b.top + scrollY + b.height * fy, w: b.width, h: b.height }; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function squashy(el, { low = 0.94, k = 520, d = 24, wide = 0.16 } = {}) {
  const s = new Spring(1, k, d), pop = new Spring(1, 360, 20), tilt = new Spring(0, 300, 18);
  el.addEventListener('pointerdown', () => { if (!el.disabled) s.to = Math.max(low, 0.92); });
  for (const e of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) el.addEventListener(e, () => { s.to = 1; });
  return { s, pop, tilt, step(dt) { const y = s.step(dt), p = pop.step(dt), r = tilt.step(dt), still = Math.abs(y - 1) < 0.001 && Math.abs(s.v) < 0.01 && Math.abs(p - 1) < 0.001 && Math.abs(r) < 0.02;
    el.style.transform = still ? '' : `rotate(${r}deg) scale(${(1 + (1 - y) * wide) * p}, ${y * p})`; } };
}
const BASE_CSS = `:host{display:inline-block;position:relative;isolation:isolate;vertical-align:middle;color:var(--sk-ink);font:500 15px/1.4 -apple-system,BlinkMacSystemFont,"Inter","Segoe UI",system-ui,sans-serif;-webkit-tap-highlight-color:transparent}
:host([hidden]){display:none}*{box-sizing:border-box}button,input{font:inherit;color:inherit;-webkit-tap-highlight-color:transparent}
:focus-visible{outline:2.5px solid var(--sk-acc);outline-offset:3px}.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
canvas.back{position:absolute;left:-160px;top:-160px;width:calc(100% + 320px);height:calc(100% + 320px);pointer-events:none;z-index:-1}`;
class Base extends HTMLElement {
  constructor() { super(); this.root = this.attachShadow({ mode: 'open', delegatesFocus: !!this.constructor.delegates }); if (this.constructor.formAssociated) this.internals = this.attachInternals(); }
  connectedCallback() {
    if (!this.ready && this.constructor.fromChildren && document.readyState === 'loading') { if (!this.waiting) { this.waiting = true; document.addEventListener('DOMContentLoaded', () => { this.waiting = false; if (this.isConnected) this.connectedCallback(); }, { once: true }); } return; }
    if (!this.ready) { this.ready = true; this.root.innerHTML = `<style>${BASE_CSS}${this.constructor.css || ''}</style>${this.render()}`; this.setup(); }
    this.tickFn ||= (dt) => this.frame(dt); frames.add(this.tickFn); start();
  }
  disconnectedCallback() { frames.delete(this.tickFn); }
  $(s) { return this.root.querySelector(s); }
  $$(s) { return [...this.root.querySelectorAll(s)]; }
  render() { return ''; } setup() {} frame() {}
  backLayer() { const c = document.createElement('canvas'); c.className = 'back'; c.setAttribute('aria-hidden', 'true'); this.root.prepend(c); return backLayer(c); }
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { bubbles: true, composed: true, detail })); }
}
const define = (tag, cls) => { if (!customElements.get(tag)) customElements.define(tag, cls); };

const api = window.SakugaFX = {
  version: 1, paused: false,
  get P() { return palette(); }, get calm() { return calm; }, get now() { return now; },
  TAU, clamp, lerp, rnd, Spring,
  advance, later, persist, blob, shape, get g() { return g; },
  puff, burst, shards, ring, splash, slash, lines, ticks, donut, wob, kira, sfx, hollow, dotted,
  at, esc, squashy, Base, define,
};
})();
// <<< sakuga core
component(window.SakugaFX);
})();
