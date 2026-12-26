// Post covers: the same growth, held inside the shape of the stage the post belongs to.
import { grow, girth, hash, mix } from "./tropism.js";

const TAU = Math.PI * 2, N = 72;
const ring = (fn) => Array.from({ length: N }, (_, i) => fn((i / N) * TAU));
// Unit shapes around 0,0, about 1 tall either way.
// A curved pod: along the bend, wide near the stalk and thin at the tip
function side(t, s) {
  const a = 2.75 - t * 2.35, w = 0.3 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)), 0.75) * (1 - t * 0.55), r = 0.95 + s * w;
  return [Math.cos(a) * r + 0.02, Math.sin(a) * r * 0.95 - 0.62];
}
export const shapes = {
  seed: { pts: ring((t) => { const x = 0.6 * Math.sin(t) * (1 - 0.32 * Math.cos(t)), y = -0.92 * Math.cos(t); return [x * 0.9 + y * 0.38, y * 0.9 - x * 0.38]; }), from: [-0.3, 0.68] },
  water: { pts: ring((t) => [0.68 * Math.sin(t) * Math.pow(Math.sin(t / 2), 1.35), -0.98 * Math.cos(t)]), from: [0, 0.35] },
  sun: { pts: ring((t) => { const r = 0.78 + 0.13 * Math.cos(t * 12); return [r * Math.sin(t), -r * Math.cos(t)]; }), from: [0, 0] },
  light: { pts: [[-0.72, 0.92], [-0.72, -0.28], ...Array.from({ length: 25 }, (_, i) => [-0.72 * Math.cos((i / 24) * Math.PI), -0.28 - 0.66 * Math.sin((i / 24) * Math.PI)]), [0.72, 0.92]], from: [0, 0.86] },
  fertiliser: { pts: [...Array.from({ length: 41 }, (_, i) => { const x = -0.98 + (i / 40) * 1.96; return [x, 0.72 - 1.25 * Math.exp(-x * x * 3.4) - 0.05 * Math.sin(x * 23)]; }), [0.98, 0.84], [-0.98, 0.84]], from: [0, 0.76] },
  care: { pts: ring((t) => { const y = -Math.cos(t), w = 0.62 * Math.sin(t) * (1 - 0.3 * y * -1); return [w * 0.86 - y * 0.42, y * 0.88 + w * 0.42]; }), from: [-0.34, 0.76] },
  harvest: { pts: ring((t) => { const r = 0.84 + 0.018 * Math.cos(t * 6) - 0.13 * Math.pow(Math.max(0, Math.cos(t)), 8); return [r * 1.08 * Math.sin(t), -r * 0.92 * Math.cos(t) + 0.06]; }), from: [0, -0.62] },
  bowl: { pts: [...Array.from({ length: 31 }, (_, i) => { const a = (i / 30) * Math.PI; return [0.98 * Math.cos(a), -0.12 + 0.82 * Math.pow(Math.sin(a), 0.8)]; }), ...Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI; return [-0.86 * Math.cos(a), -0.12 - 0.36 * Math.sin(a) - 0.04 * Math.sin(a * 9)]; })], from: [0, 0.64] },
  chilli: { pts: [...Array.from({ length: 33 }, (_, i) => side(i / 32, 1)), ...Array.from({ length: 33 }, (_, i) => side(1 - i / 32, -1))], from: [-0.68, -0.01] },
};
// Recipes differ: the dish decides the shape.
const dish = (slug) => (/tomat/.test(slug) ? "harvest" : /chutney|chilli|pickle|achar/.test(slug) ? "chilli" : "bowl");

const within = (poly) => (x, y) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
};

export function cover({ slug, stage, ground, shape }) {
  const W = 480, H = 360, S = 150, def = shapes[stage === "harvest" ? dish(slug) : stage] ?? shapes.seed;
  const place = ([x, y]) => [W / 2 + x * S, H / 2 + y * S];
  const poly = def.pts.map(place), [ox, oy] = place(def.from);
  const art = grow({ seed: hash(slug), width: W, height: H, lines: 120, origin: { x: ox, y: oy }, inside: within(poly), spacing: 7.5, step: 4, stems: 8, bend: 0.8 });
  const n = (v) => +v.toFixed(1);
  const paths = art.lines.map((l) => {
    let d = `M${n(l.pts[0])} ${n(l.pts[1])}L`;
    for (let k = 2; k < l.pts.length; k += 4) d += `${n(l.pts[k])} ${n(l.pts[k + 1])} `;
    return `<path d="${d.trim()}" stroke-width="${n(girth(l, 2, 1.15))}" stroke="${mix(ground, shape, Math.min(0.5, l.gen * 0.12))}"/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${ground}"/><path d="M${poly.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z" fill="${shape}"/><g fill="none" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>`;
}
