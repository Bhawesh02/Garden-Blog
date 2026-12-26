// Tropism: lines grow from one seed. Shoots lean to the light, roots lean to the ground,
// and every tip stops before it crowds a neighbour. Pure functions: same input, same drawing.
// Used by the hero, the art studio and (at build time) the post covers.

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}

function valueNoise(seed) {
  const r = rng(seed ^ 0x9e3779b9);
  const table = Float32Array.from({ length: 4096 }, () => r() * 2 - 1);
  const at = (x, y) => table[((y & 63) << 6) | (x & 63)];
  const ease = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), u = ease(x - xi), v = ease(y - yi);
    const top = at(xi, yi) * (1 - u) + at(xi + 1, yi) * u;
    const low = at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u;
    return top * (1 - v) + low * v;
  };
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * clear:  [{x, y, w, h}] areas no line may enter (the headline lives here)
 * inside: optional (x, y) => boolean outline to grow within
 */
export function grow({ seed, width, height, lines = 160, origin, clear = [], inside, spacing, step = 4, stems = 9, bend = 1 }) {
  const rand = rng(seed), noise = valueNoise(seed);
  const gap = spacing ?? Math.max(7, Math.sqrt((width * height) / lines) * 0.17);
  const o = origin ?? { x: width * 0.5, y: height * 0.7 };
  const cols = Math.ceil(width / gap) + 2;
  const grid = new Map();
  const cell = (x, y) => (Math.floor(y / gap) + 1) * cols + Math.floor(x / gap) + 1;
  const put = (x, y, id, k) => {
    const c = cell(x, y);
    (grid.get(c) ?? grid.set(c, []).get(c)).push(x, y, id, k);
  };
  const blocked = (x, y, line) => {
    if (x < -gap || y < -gap || x > width + gap || y > height + gap) return true;
    if (inside && !inside(x, y)) return true;
    for (const r of clear) if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) return true;
    // A new line may touch its own family until it has had room to leave.
    const base = cell(x, y), young = line.x0 !== undefined && Math.hypot(x - line.x0, y - line.y0) < (line.gen ? gap * 1.7 : (gap * stems) / 5);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const list = grid.get(base + j * cols + i);
      if (!list) continue;
      for (let n = 0; n < list.length; n += 4) {
        const id = list[n + 2];
        if (id === line.id || (young && (id === line.parent || lineage(line, id) || (line.gen === 0 && all[id].start < 40)))) continue;
        const dx = list[n] - x, dy = list[n + 1] - y;
        if (dx * dx + dy * dy < gap * gap * 0.72) return true;
      }
    }
    return false;
  };
  const all = [];
  const lineage = (line, id) => all[id].parent === line.parent;
  const spawn = (x, y, a, parent, gen, start, shoot) => {
    const line = { id: all.length, parent, gen, start, shoot, pts: [x, y], a, x, y, x0: x, y0: y, side: rand() < 0.5 ? -1 : 1, next: (gap / step) * (2.5 + rand() * 5), alive: true };
    all.push(line);
    return line;
  };

  const turn0 = rand() * Math.PI * 2;
  for (let i = 0; i < Math.min(stems, lines); i++) {
    const a = turn0 + ((i + (rand() - 0.5) * 0.5) / stems) * Math.PI * 2;
    spawn(o.x, o.y, a, -1, 0, 0, Math.sin(a) < 0);
  }

  let tick = 0, idle = 0;
  const f = 2.6 / Math.min(width, height), margin = gap * 5;
  while (tick < 2400 && idle < 60) {
    tick++;
    const tips = all.filter((l) => l.alive);
    for (const l of tips) {
      let turn = noise(l.x * f * 2 + 11, l.y * f * 2 + 7) * 0.085 * bend + noise(l.x * f * 7, l.y * f * 7) * 0.03 * bend;
      const pull = l.shoot ? -Math.PI / 2 : Math.PI / 2;
      turn += wrap(pull - l.a) * 0.006;
      for (const r of clear) {
        const nx = Math.max(r.x, Math.min(l.x, r.x + r.w)), ny = Math.max(r.y, Math.min(l.y, r.y + r.h));
        const dx = l.x - nx, dy = l.y - ny, d = Math.hypot(dx, dy);
        if (d < margin && d > 0) turn += wrap(Math.atan2(dy, dx) - l.a) * 0.13 * (1 - d / margin);
      }
      l.a += turn;
      const x = l.x + Math.cos(l.a) * step, y = l.y + Math.sin(l.a) * step;
      if (blocked(x, y, l)) { l.alive = false; continue; }
      l.x = x; l.y = y;
      l.pts.push(x, y);
      put(x, y, l.id, l.pts.length / 2);
      if (--l.next <= 0 && all.length < lines && l.gen < 7) {
        l.next = (gap / step) * (3 + rand() * 6);
        l.side *= -1;
        spawn(x, y, l.a + l.side * (0.5 + rand() * 0.4), l.id, l.gen + 1, tick, l.shoot);
      }
    }
    // Late growth: bare stretches of old lines sprout until the chosen count is reached.
    if (all.length < lines && tips.length < 10) {
      let added = 0;
      for (let t = 0; t < 40 && all.length < lines && added < 4; t++) {
        const host = all[Math.floor(rand() * all.length)], n = host.pts.length / 2;
        if (n < 5) continue;
        const k = 2 + Math.floor(rand() * (n - 3)), px = host.pts[k * 2], py = host.pts[k * 2 + 1];
        const a = Math.atan2(host.pts[k * 2 + 1] - host.pts[k * 2 - 1], host.pts[k * 2] - host.pts[k * 2 - 2]) + (rand() < 0.5 ? -1 : 1) * (0.7 + rand() * 0.5);
        if (blocked(px + Math.cos(a) * gap * 1.15, py + Math.sin(a) * gap * 1.15, { id: -2, parent: host.id, gen: 1 })) continue;
        spawn(px, py, a, host.id, host.gen + 1, tick, host.shoot);
        added++;
      }
      idle = added ? 0 : idle + 1;
    } else if (!tips.length) break;
  }
  const kept = all.filter((l) => l.pts.length >= 6);
  return { lines: kept, ticks: Math.max(1, ...kept.map((l) => l.start + l.pts.length / 2)), gap, origin: o, count: all.length };
}

/** Stroke width for a line at point k: thick near the seed, fine at the tip. */
export function girth(line, k, scale = 1) {
  const n = line.pts.length / 2, base = [3.4, 2.3, 1.7, 1.35][line.gen] ?? 1.1;
  return Math.max(0.7, base * scale * (1 - 0.62 * (k / n)));
}

/** Mix two #rrggbb colours. */
export function mix(a, b, t) {
  const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return "#" + [0, 1, 2].map((i) => Math.round(p(a, i) * (1 - t) + p(b, i) * t).toString(16).padStart(2, "0")).join("");
}
export const tint = (line, colour, ground) => mix(colour, ground, Math.min(0.62, (line.shoot ? 0 : 0.2) + line.gen * 0.09));

/** Runs one drawing on a canvas. Used by the hero and the studio, so they always match. */
export function player(canvas, { ground }) {
  const ctx = canvas.getContext("2d"), still = document.createElement("canvas"), sctx = still.getContext("2d");
  let art, opt, late = 0, tick = 0, clock = 0, last = 0, raf = 0, playing = false, W = 0, H = 0;
  const upTo = (to) => {
    sctx.lineCap = "round";
    for (const l of art.lines) {
      const n = l.pts.length / 2, a = Math.max(1, Math.floor(tick - l.start)), b = Math.min(n - 1, Math.floor(to - l.start));
      if (b < a) continue;
      sctx.strokeStyle = tint(l, opt.colour, ground);
      for (let k = a; k <= b; k++) {
        sctx.lineWidth = girth(l, k, opt.scale);
        sctx.beginPath();
        sctx.moveTo(l.pts[k * 2 - 2], l.pts[k * 2 - 1]);
        sctx.lineTo(l.pts[k * 2], l.pts[k * 2 + 1]);
        sctx.stroke();
      }
    }
    tick = to;
  };
  const paint = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(still, 0, 0);
    ctx.setTransform(opt.dpr, 0, 0, opt.dpr, 0, 0);
    if (tick >= art.ticks && !opt.reduced && !opt.lite) { // sap: small drops travel from the seed outwards
      ctx.fillStyle = mix(opt.colour, "#ffffff", 0.55);
      for (const l of art.lines) {
        const n = l.pts.length / 2;
        if (n < 14) continue;
        const k = Math.floor((clock * 22 + ((l.id * 97) % 260)) % 260);
        if (k >= n) continue;
        ctx.beginPath();
        ctx.arc(l.pts[k * 2], l.pts[k * 2 + 1], girth(l, k, opt.scale) * 0.95, 0, 7);
        ctx.fill();
      }
    }
    ctx.fillStyle = opt.colour;
    ctx.beginPath();
    ctx.ellipse(art.origin.x, art.origin.y, 7 * opt.scale, 10 * opt.scale, 0.5, 0, 7);
    ctx.fill();
  };
  const frame = (t) => {
    raf = playing ? requestAnimationFrame(frame) : 0;
    const dt = Math.min(0.05, (t - last) / 1000);
    if (dt < 0.03) return;
    // A phone that cannot keep up gets the finished drawing at once, never a half-grown one.
    late = t - last > 60 && t - last < 400 ? late + 1 : Math.max(0, late - 0.5);
    if (late > 8) opt.lite = true;
    last = t;
    clock += dt * opt.speed;
    if (tick < art.ticks) upTo(Math.min(art.ticks, tick + dt * 70 * opt.speed));
    if (opt.lite && late > 8) upTo(art.ticks);
    paint();
    if (opt.lite && tick >= art.ticks) { playing = false; cancelAnimationFrame(raf); }
  };
  const api = {
    set(options) {
      opt = { speed: 1, scale: 1, reduced: false, dpr: Math.min(2, devicePixelRatio || 1), ...options };
      W = opt.width; H = opt.height;
      for (const c of [canvas, still]) { c.width = Math.round(W * opt.dpr); c.height = Math.round(H * opt.dpr); }
      sctx.setTransform(opt.dpr, 0, 0, opt.dpr, 0, 0);
      art = grow(opt);
      tick = 0; clock = 0; late = 0;
      if (opt.reduced || opt.finished) upTo(art.ticks);
      paint();
      return art;
    },
    tune(options) { Object.assign(opt, options); },
    play() { if (!playing && !opt.reduced && !(opt.lite && tick >= art.ticks)) { playing = true; last = performance.now(); raf = requestAnimationFrame(frame); } },
    pause() { playing = false; cancelAnimationFrame(raf); },
    finish() { upTo(art.ticks); paint(); },
    get playing() { return playing; },
  };
  return api;
}
