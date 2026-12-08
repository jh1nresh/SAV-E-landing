// Sakuga Progress: a loading bar with a storm cloud riding the leading edge.
// The cloud grows as the bar fills and drags back when it surges; wisps tear off it and speed lines trail it. Pebbles lift off a ground
// line as the edge passes over them, and ゴゴゴゴ rumbles once it is under way. At 100 a burst goes off behind the bar with ドン!, a check
// lands above it, and two small clouds are left on the ground.
//
// One file, no dependencies. Load it with a script tag and use <sakuga-progress label="Loading"></sakuga-progress>,
// then call el.set(n) with progress from 0 to 1. It fires sakuga:done once when the bar reaches the end.
// With the demo attribute it plays a load by itself, on a loop.
(() => {
function component(fx) {
const { Spring, clamp, lerp, rnd, at, esc, persist, blob, shape, puff, lines, ticks, burst, shards, sfx } = fx;
const LOBES = [[0, -0.95, 1], [0.78, -0.55, 0.74], [-0.72, -0.78, 0.72], [0.36, -1.7, 0.7], [-0.4, -1.62, 0.62], [1.1, -1.32, 0.52], [-1.18, -0.28, 0.52], [0.62, 0.3, 0.5], [-0.86, 0.5, 0.52], [-1.5, 0.82, 0.38], [-2.05, 1.0, 0.24], [0.16, 0.72, 0.4]];

class SakugaProgress extends fx.Base {
  static observedAttributes = ['value', 'label'];
  static css = `
    :host { display: block; width: var(--sk-progress-width, 280px); max-width: 100%; }
    .prog { position: relative; padding-top: 70px; }
    :host([demo]) .prog { cursor: pointer; }
    .bar { position: relative; height: 12px; border: 1px solid var(--sk-line, rgba(30,29,27,0.14)); border-radius: 9999px; background: var(--sk-track, #efece6); overflow: hidden; }
    .bar i { position: relative; display: block; height: 100%; width: calc(var(--v, 0) * 100%); background: var(--sk-fill); border-radius: 9999px; }
    .pct { display: table; margin: 16px auto 0; padding: 3px 12px 4px; border: 1px solid var(--sk-line, rgba(30,29,27,0.14)); border-radius: 9999px; background: var(--sk-card); font: 600 13px/1.2 "Avenir Next", "PingFang TC", "Noto Sans TC", system-ui, sans-serif; font-variant-numeric: tabular-nums; letter-spacing: -.01em; white-space: nowrap; will-change: transform; }
    :host([compact]) .prog { padding-top: 0; }
    :host([compact]) .bar { height: .55rem; border-width: 1px; }
    :host([compact]) :is(.pct, .bar i)::before, :host([compact]) .bar i::after, :host([compact]) .pct { display: none; }`;
  get value() { return this.goal; }
  get done() { return !!this.doneAt; }
  attributeChangedCallback(name, _, v) { if (!this.box) return; if (name === 'value') this.set(v === null ? 0 : +v); else this.box.setAttribute('aria-label', v || 'Loading'); }
  render() { return `<div class="prog" role="progressbar" part="progress" aria-label="${esc(this.getAttribute('label') || 'Loading')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><div class="bar" part="bar"><i></i></div><span class="pct" part="label">0%</span></div>`; }
  // progress from 0 to 1. The bar eases toward it, so a jump still gets ridden. instant goes straight there.
  set(n, instant) {
    n = clamp(+n || 0); if (this.doneAt && n >= 1) return;
    if (n < this.p - 0.001 || instant) { if (n < this.p) this.clear(); this.p = n; }
    this.goal = n;
  }
  reset() { this.clear(); this.p = 0; this.goal = 0; }
  clear() { this.doneAt = 0; this.said = false; }
  setup() {
    this.box = this.$('.prog'); this.bar = this.$('.bar'); this.pct = this.$('.pct'); this.back = this.backLayer();
    this.p = 0; this.goal = clamp(+this.getAttribute('value') || 0); this.doneAt = 0; this.said = false; this.t = 0; this.acc = 0; this.spd = 0; this.lastPct = ''; this.vis = false;
    this.lobes = LOBES.map(([x, y, r], i) => ({ x, y, r, ph: rnd(6.28), w: rnd(1.4, 2.6), i }));
    this.peb = [0.14, 0.31, 0.5, 0.69, 0.87].map((u) => ({ u, s: rnd(3.4, 5.6), ph: rnd(6.28), rot: rnd(-0.5, 0.5), lift: new Spring(0, 70, 7), pts: [[-1, 0.4], [-0.5, -0.8], [0.5, -1], [1, 0.1], [0.3, 0.9]].map(([x, y]) => [x * rnd(0.8, 1.2), y * rnd(0.8, 1.2)]) }));
    this.size = new Spring(0, 90, 13); this.lag = new Spring(0, 120, 16); this.ck = new Spring(0, 260, 13); this.tag = new Spring(1, 500, 13); this.rest = new Spring(0, 160, 14);
    this.box.addEventListener('click', () => { if (this.hasAttribute('demo')) this.reset(); });
  }
  connectedCallback() { super.connectedCallback(); if (this.ready && !this.layer && !this.hasAttribute('compact')) this.layer = persist((k, tt, dt) => this.paint(tt, dt)); }
  disconnectedCallback() { super.disconnectedCallback(); if (this.layer) { this.layer.dead = true; this.layer = null; } }
  // the ground, the pebbles, the cloud and the check: drawn every frame on the effects layer
  paint(tt, dt) {
    if (!this.vis) return; const g = fx.g, P = fx.P, b = at(this.bar), L = b.x - b.w / 2, R = b.x + b.w / 2, p = this.p, done = this.doneAt, lead = L + 4 + (b.w - 8) * p, cy = b.y, gy = cy + b.h / 2 + 30;
    const reach = clamp(p * 1.25 + (done ? 1 : 0)), gx1 = lerp(L + 10, R - 10, reach);   // the ground draws itself out under the fill
    if (reach > 0.02) { g.strokeStyle = P.line; g.lineWidth = 1.4; g.beginPath(); g.moveTo(L + 10, gy); g.lineTo(gx1, gy); for (let x = L + 26; x < gx1 - 6; x += 37) { g.moveTo(x, gy); g.lineTo(x + 3, gy - 4); g.moveTo(x + 5, gy); g.lineTo(x + 6.5, gy - 2.5); } g.stroke(); }
    for (const q of this.peb) {   // a pebble lifts when the edge goes over it and drops when the load is done
      const px = L + b.w * q.u; q.lift.to = !done && lead > px - 16 ? 1 : 0; const up = q.lift.step(dt); if (reach < q.u - 0.04 && up < 0.01) continue;
      const y = gy - q.s * 0.7 - up * (7 + q.s * 1.5) + Math.sin(tt * 3 + q.ph) * 2 * up, path = new Path2D();
      g.save(); g.translate(px, y); g.rotate(q.rot + up * Math.sin(tt * 2 + q.ph) * 0.5); q.pts.forEach(([x, yy], n) => path[n ? 'lineTo' : 'moveTo'](x * q.s, yy * q.s)); path.closePath(); shape(path, 1.1, q.s * 0.5); g.restore();
      if (up > 0.15 && up < 0.9 && q.lift.v > 0.6) { g.save(); g.strokeStyle = P.accent; g.lineWidth = 2.4; g.beginPath(); for (const a of [-1.9, -1.57, -1.24]) { g.moveTo(px + Math.cos(a) * (q.s + 5), y + Math.sin(a) * (q.s + 5)); g.lineTo(px + Math.cos(a) * (q.s + 11), y + Math.sin(a) * (q.s + 11)); } g.stroke(); g.restore(); }
    }
    this.rest.to = done ? 1 : 0; const rs = Math.max(0, this.rest.step(dt));   // the two small clouds left on the ground when it is over
    if (rs > 0.02) for (const [x, d] of [[L + 34, -1], [R - 40, 1]]) { blob([[x, gy - 9 * rs, 8 * rs], [x + 8 * d, gy - 6 * rs, 6 * rs], [x - 6 * d, gy - 5 * rs, 5.5 * rs], [x + 2 * d, gy - 15 * rs, 5.5 * rs]].map(([cx, cyy, r], n) => [cx, cyy, r * (1 + Math.sin(tt * 3 + n) * 0.06)]), 1.3, true, { lx: 1, arcs: true }); g.strokeStyle = P.line; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x + d * 18, gy - 6); g.lineTo(x + d * 25, gy - 6); g.moveTo(x + d * 19, gy - 1.5); g.lineTo(x + d * 23, gy - 1.5); g.stroke(); }
    this.size.to = done || p < 0.015 ? 0 : 10 + 25 * Math.sqrt(p); this.lag.to = this.spd; const S = Math.max(0, this.size.step(dt)), drag = this.lag.step(dt);   // the cloud
    if (S > 0.6) blob(this.lobes.map((l) => { const boil = 1 + 0.16 * Math.sin(tt * l.w + l.ph), roll = 0.82 + 0.22 * Math.sin(tt * 2.6 - l.i * 0.9);   // lobes swell in turn, so it reads as rolling forward
      return [lead + 3 + (l.x + Math.cos(tt * l.w * 0.7 + l.ph) * 0.1 - drag * 1.6 * Math.max(0, -l.y) * 0.5) * S, cy - 3 + (l.y + Math.sin(tt * l.w * 0.7 + l.ph) * 0.1) * S, l.r * S * boil * roll]; }), 1.6, true, { lx: 1, arcs: true, deep: 1.7 });
    this.ck.to = done ? 1 : 0; const c = Math.max(0, this.ck.step(dt));   // the check
    if (c > 0.02) { const x = b.x + 4, y = cy - b.h / 2 - 56; g.save(); g.translate(x, y); g.rotate((1 - c) * -0.5); g.scale(c, c);
      g.save(); g.strokeStyle = P.accent; g.lineWidth = 9; g.lineJoin = 'miter'; g.lineCap = 'butt'; g.beginPath(); g.moveTo(-28, 2); g.lineTo(-8, 22); g.lineTo(30, -26); g.stroke();
      g.lineCap = 'round'; g.lineWidth = 4; g.beginPath(); for (const [a, d] of [[-2.6, 58], [-2.95, 60], [-0.35, 56], [-0.1, 60]]) { g.moveTo(Math.cos(a) * d, Math.sin(a) * d * 0.7); g.lineTo(Math.cos(a) * (d + 13), Math.sin(a) * (d + 13) * 0.7); } g.stroke(); g.restore();
      const s = 15 * (0.9 + 0.1 * Math.sin(tt * 5)), q = s * 0.14, sp = new Path2D(); g.translate(74, 28); sp.moveTo(0, -s); sp.quadraticCurveTo(q, -q, s * 0.75, 0); sp.quadraticCurveTo(q, q, 0, s); sp.quadraticCurveTo(-q, q, -s * 0.75, 0); sp.quadraticCurveTo(-q, -q, 0, -s); g.fillStyle = P.fill; g.fill(sp); g.strokeStyle = P.ink; g.lineWidth = 2.4; g.stroke(sp); g.restore(); }
  }
  frame(dt) {
    this.t += dt; const r = this.box.getBoundingClientRect(); this.vis = r.bottom > -80 && r.top < innerHeight + 80;
    const demo = this.hasAttribute('demo');
    if (demo && !this.doneAt) this.goal = Math.min(1, this.goal + dt * (0.14 + 0.115 * Math.sin(this.t * 2.1) + 0.07 * Math.sin(this.t * 4.7)));   // it loads in surges, not at one speed
    const was = this.p; if (!this.doneAt && this.p < this.goal) this.p = Math.min(this.goal, this.p + dt * clamp((this.goal - this.p) * 3, 0.12, 0.9));
    if (this.hasAttribute('compact')) {
      if (fx.calm) this.p = this.goal;
      const p = this.p;
      if (!fx.calm && this.vis && p > was) {
        this.acc += dt;
        if (this.acc >= .11 || p === 1) {
          this.acc = 0;
          const { x, y } = at(this.bar, p, 0);
          puff(x - 1, y, { size: 4, n: 2, vx: -16, vy: -13, life: .28 });
          if (p === 1) ticks(x, y - 3, { r: 5, len: 8, n: 3, life: .38 });
        }
      }
      if (!this.doneAt && p === 1) { this.doneAt = this.t; this.emit('sakuga:done'); }
      this.box.style.setProperty('--v', p);
      this.box.setAttribute('aria-valuenow', String(Math.round(p * 100)));
      return;
    }
    this.spd = lerp(this.spd, dt > 0 ? (this.p - was) / dt : 0, Math.min(1, dt * 8));
    const b = at(this.bar), L = b.x - b.w / 2, lead = L + 4 + (b.w - 8) * this.p, top = b.y - b.h / 2, p = this.p, spd = this.spd;
    if (!this.doneAt && this.vis) {
      if (p > 0.06 && spd > 0.02) { this.acc += dt * (4 + spd * 60);   // wisps torn off the back of the cloud, and the lines of its speed
        while (this.acc > 1) { this.acc -= 1; const S = 10 + 25 * Math.sqrt(p);
          if (Math.random() < 0.5) puff(lead - S * rnd(0.9, 1.6), top - S * rnd(0.1, 0.9), { size: rnd(3, 5.5) + p * 3, n: 2, vx: -rnd(40, 90), vy: rnd(-12, 4), life: rnd(0.4, 0.7) });
          else lines(lead - S * 1.4, top - S * rnd(0.2, 1.3), { n: 1, dir: Math.PI, len: 30 + spd * 160, spread: 3, life: 0.3 });
          if (Math.random() < 0.16) ticks(lead + S * 1.1, top - S * 1.5, { dir: -0.7, n: 3, r: 4, len: 8, life: 0.35 }); } }
      if (!this.said && p > 0.3 && p < 0.9) { this.said = true; sfx('gogo', b.x - 34, top - 66, { size: 150, rot: -0.1, life: 2.9 }); ticks(b.x + 52, top - 84, { dir: -0.5, n: 2, r: 4, len: 10, life: 0.6 }); ticks(L + 8, top - 40, { dir: Math.PI + 0.3, n: 2, r: 4, len: 10, life: 0.6 }); }
    }
    if (!this.doneAt && p >= 1) {   // the end: a burst behind the bar, ドン!, clouds all round
      this.doneAt = this.t; const R = b.x + b.w / 2;
      if (this.vis) { burst(R - 74, b.y, { r: 92, spikes: 15, life: 0.5, layer: this.back }); burst(R - 60, b.y, { r: 40, life: 0.3 }); shards(R - 60, b.y, { n: 11, speed: 270, size: 7, life: 0.9, arc: 6.28 });
        for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + rnd(0.5); puff(R - 70 + Math.cos(a) * 70, b.y + Math.sin(a) * 34, { size: rnd(8, 13), n: 4, vx: Math.cos(a) * 46, vy: Math.sin(a) * 30 - 8, life: rnd(0.6, 1) }); }
        sfx('don', b.x - 26, top - 62, { size: 170, rot: -0.12, life: 1.05 }); }
      this.tag.x = 1.5; this.emit('sakuga:done');
    } else if (demo && this.doneAt && this.t - this.doneAt > 3.6) this.reset();
    const n = this.doneAt ? 100 : Math.floor(p * 100), key = this.doneAt ? (this.getAttribute('done-label') || 'Complete ✓') : n + '%';
    if (key !== this.lastPct) { this.lastPct = key; this.pct.textContent = key; if (n % 5 === 0 && !this.doneAt) this.tag.x = 1.1; }
    this.pct.style.transform = `scale(${this.tag.step(dt)})`;
    this.box.style.setProperty('--v', p); this.box.setAttribute('aria-valuenow', n);
  }
}
fx.define('sakuga-progress', SakugaProgress);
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
