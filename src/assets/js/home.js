import { player } from "./tropism.js";
import { isLite, reduced as still } from "./quality.js";
import "./journey.js";


// Hero: the lines grow around the words, using their real place on the page.
const hero = document.querySelector(".hero"), canvas = document.querySelector("#hero-art"), words = document.querySelector(".hero-words"), pause = document.querySelector(".pause");
const art = player(canvas, { ground: "#26170f" }), chosen = JSON.parse(canvas.dataset.art);
let width = 0, visible = true, stopped = false;
const layout = (finished) => {
  const h = hero.getBoundingClientRect(), pad = 20;
  width = h.width;
  const stones = [...words.children, document.querySelector(".top")].map((el) => {
    const text = document.createRange();
    text.selectNodeContents(el); // the words themselves, not the empty space beside them
    const r = el.matches(".top") ? el.getBoundingClientRect() : text.getBoundingClientRect();
    return { x: r.left - h.left - pad, y: r.top - h.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 };
  });
  const [a, ...rest] = stones, head = rest.pop();
  const block = rest.reduce((m, r) => ({ x: Math.min(m.x, r.x), y: Math.min(m.y, r.y), w: Math.max(m.w, r.w), h: r.y + r.h - Math.min(m.y, r.y) }), a);
  const wide = h.width >= 800, low = Math.min(block.y + block.h, h.height - 120);
  art.set({
    seed: chosen.seed, speed: chosen.speed, colour: chosen.colour,
    lines: Math.round(chosen.lines * Math.min(1, 0.62 + h.width / 3600) * (isLite() ? 0.7 : 1)),
    width: h.width, height: h.height, clear: [block, head],
    origin: wide ? { x: h.width * 0.73, y: h.height * 0.6 } : { x: h.width * 0.56, y: (low + h.height) / 2 - 8 },
    scale: wide ? 1.15 : 0.95, reduced: still.matches, finished, lite: isLite(), dpr: Math.min(isLite() ? 1.25 : 2, devicePixelRatio || 1),
  });
  canvas.dataset.ready = "true";
};
const run = () => (visible && !stopped && !document.hidden && !still.matches ? art.play() : art.pause());
document.fonts.ready.then(() => { layout(false); run(); pause.hidden = still.matches; });
addEventListener("resize", () => { if (width && hero.clientWidth !== Math.round(width)) { art.pause(); layout(true); run(); } });
still.addEventListener("change", () => { art.pause(); layout(true); run(); pause.hidden = still.matches; });
document.addEventListener("visibilitychange", run);
new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (width) run(); }).observe(hero);
pause.addEventListener("click", () => {
  stopped = !stopped;
  pause.setAttribute("aria-pressed", stopped);
  pause.textContent = stopped ? "Play drawing" : "Pause drawing";
  run();
});

