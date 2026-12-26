// Scroll position is the plant's age. The flat plant is always there; the 3D one takes over when the device can carry it.
import { allows3d, frameWatch, isLite } from "./quality.js";

const journey = document.querySelector(".journey"), stage = journey.querySelector(".stage"), steps = [...journey.querySelectorAll(".step")];
let queued = false, target = 0, name = "seed", written = -1, plant = null, visible = false, raf = 0;

const age = () => {
  queued = false;
  const mid = innerHeight * 0.62, tops = steps.map((s) => s.getBoundingClientRect().top);
  const i = Math.max(0, tops.findLastIndex((t) => t <= mid));
  const end = tops[i + 1] ?? steps.at(-1).getBoundingClientRect().bottom;
  target = Math.min(1, (i + Math.max(0, Math.min(1, (mid - tops[i]) / (end - tops[i]))) * 0.98) / 6);
  if (steps[i].dataset.stage !== name || written < 0) journey.dataset.stage = name = steps[i].dataset.stage;
  if (!plant && Math.abs(target - written) > (isLite() ? 0.01 : 0.002)) stage.style.setProperty("--g", (written = target).toFixed(3));
};
const ask = () => { if (!queued) { queued = true; requestAnimationFrame(age); } };
addEventListener("scroll", ask, { passive: true });
addEventListener("resize", ask);
age();

let shown = 0, last = 0, clock = 0, dpr = 1, drawn = 0;
const fit = () => { const r = stage.getBoundingClientRect(); if (plant && r.width && r.height) plant.size(Math.round(r.width), Math.round(r.height), dpr); };
const slow = () => { // first a softer picture, then the flat plant
  if (dpr > 1) { dpr = 1; fit(); } else flat("slow frames");
};
const watch = frameWatch(slow);
const frame = (now) => {
  if (!plant) return;
  raf = visible && !document.hidden ? requestAnimationFrame(frame) : 0;
  const gap = now - last;
  last = now;
  watch(gap);
  if (!plant) return; // it just handed over to the flat plant
  const dt = Math.min(0.05, gap / 1000);
  clock += dt;
  if (gap > 400) shown = target; // back from a pause: show the truth at once
  shown += (target - shown) * (1 - Math.exp(-dt * 8));
  if (Math.abs(target - shown) < 0.0004 && now - drawn < 30) return; // resting: 30 frames a second is plenty
  drawn = now;
  plant.draw(shown, name, clock, dt);
};
const wake = () => { if (plant && visible && !document.hidden && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };

function flat(reason) {
  if (!plant) return;
  cancelAnimationFrame(raf); raf = 0;
  const old = plant, canvas = stage.querySelector("canvas");
  plant = null; written = -1;
  stage.classList.remove("deep");
  stage.dataset.plant = `flat: ${reason}`;
  age();
  canvas.remove();
  try { old.dispose(); } catch {}
}
addEventListener("lite", () => flat("light mode"));

let asked = false;
async function deepen() {
  if (asked || !allows3d()) return;
  asked = true;
  try {
    const { createPlant } = await import("./plant3d.js");
    if (!allows3d()) return;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const made = createPlant(canvas, { onLost: () => flat("graphics lost") });
    stage.append(canvas);
    plant = made; shown = target; dpr = Math.min(1.75, devicePixelRatio || 1);
    fit();
    plant.draw(shown, name, 0, 0); // the first picture is ready before the swap
    stage.classList.add("deep");
    stage.dataset.plant = "3d";
    window.__plant = () => plant?.info();
    wake();
  } catch { stage.querySelector("canvas")?.remove(); plant = null; stage.dataset.plant = "flat: no 3D here"; }
}
new ResizeObserver(fit).observe(stage);
document.addEventListener("visibilitychange", wake);
new IntersectionObserver(([e]) => { visible = e.isIntersecting; journey.classList.toggle("away", !visible); wake(); }).observe(journey);
const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); deepen(); } }, { rootMargin: "120% 0px" });
document.fonts.ready.then(() => (window.requestIdleCallback ?? setTimeout)(() => near.observe(journey), { timeout: 1500 }));
