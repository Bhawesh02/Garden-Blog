import { player } from "./tropism.js";
import { github, key } from "./github.js";

const root = document.querySelector("#studio"), form = document.querySelector("#controls"), f = form.elements, status = document.querySelector("#status");
const canvas = document.querySelector("#art"), view = canvas.parentElement, words = view.querySelector(".studio-words"), hold = document.querySelector("#hold");
const first = JSON.parse(root.dataset.art), art = player(canvas, { ground: "#26170f" }), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let now = { ...first }, held = false;

const setup = (w, h, clear, finished) => ({
  ...now, width: w, height: h, clear, finished, reduced: still,
  origin: w >= 560 ? { x: w * 0.66, y: h * 0.62 } : { x: w * 0.56, y: h * 0.72 },
  scale: w > 800 ? 1.15 : 0.95,
});
const draw = (finished = false) => {
  const box = view.getBoundingClientRect(), r = words.getBoundingClientRect(), pad = 20;
  const clear = f.words.checked ? [{ x: r.left - box.left - pad, y: r.top - box.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 }] : [];
  art.pause();
  art.set(setup(box.width, box.height, clear, finished));
  if (!held) art.play();
};
const show = () => {
  f.seed.value = now.seed; f.speed.value = now.speed; f.lines.value = now.lines; f.colour.value = now.colour;
  f.speedOut.value = `${now.speed}×`; f.linesOut.value = now.lines; f.colourOut.value = now.colour;
};
form.addEventListener("input", (e) => {
  const n = e.target.name;
  if (n === "seed") { const v = Math.round(+f.seed.value); if (!(v >= 1 && v <= 999999)) return; now.seed = v; }
  if (n === "speed") { now.speed = +f.speed.value; art.tune({ speed: now.speed }); show(); return; }
  if (n === "lines") now.lines = +f.lines.value;
  if (n === "colour") now.colour = f.colour.value;
  if (n === "words") words.hidden = false, words.style.visibility = f.words.checked ? "" : "hidden";
  if (n !== "seed") show();
  draw(n === "lines" || n === "colour");
});
form.addEventListener("click", (e) => {
  const s = e.target.closest("[data-seed]")?.dataset.seed;
  if (!s) return;
  now.seed = s === "random" ? 1 + Math.floor(Math.random() * 999999) : s.startsWith("=") ? +s.slice(1) : Math.min(999999, Math.max(1, now.seed + +s));
  show(); draw();
});
document.querySelector("#again").addEventListener("click", () => draw());
document.querySelector("#reset").addEventListener("click", () => { now = { ...first }; show(); draw(); });
hold.hidden = still;
hold.addEventListener("click", () => { held = !held; hold.textContent = held ? "Play" : "Pause"; held ? art.pause() : art.play(); });

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = JSON.stringify(now, null, 2) + "\n";
  if (!key.get()) {
    try { await navigator.clipboard.writeText(text); status.textContent = "Not connected to GitHub, so nothing was saved. The settings are copied: paste them into src/_data/hero.json, or connect in the admin page first."; }
    catch { status.textContent = `Not connected to GitHub, so nothing was saved. Connect in the admin page first, or note seed ${now.seed}.`; }
    return;
  }
  status.textContent = "Saving…";
  try {
    await github(JSON.parse(root.dataset.config)).save([{ path: "src/_data/hero.json", text }], `Hero drawing: seed ${now.seed}`);
    status.textContent = `Seed ${now.seed} is saved. It appears on the blog when GitHub finishes building the site.`;
  } catch (err) { status.textContent = err.message; }
});

const seeds = document.querySelector("#seeds");
for (const seed of [first.seed, 12, 88, 305, 1947, 2610, 7031, 9120]) {
  const b = document.createElement("button"), c = document.createElement("canvas");
  b.type = "button"; b.dataset.seed = `=${seed}`; b.append(c, String(seed)); b.setAttribute("aria-label", `Seed ${seed}`);
  seeds.append(b);
  const p = player(c, { ground: "#26170f" });
  p.set({ ...first, seed, lines: 220, width: 160, height: 110, finished: true, reduced: true, spacing: 6, scale: 0.6, origin: { x: 92, y: 66 } });
}
let w = 0;
new ResizeObserver(() => { if (view.clientWidth !== w) { w = view.clientWidth; draw(true); } }).observe(view);
document.addEventListener("visibilitychange", () => (document.hidden || held ? art.pause() : art.play()));
document.fonts.ready.then(() => { show(); draw(); });
