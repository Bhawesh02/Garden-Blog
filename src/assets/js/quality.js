// Decides how much motion a device gets. Start from hints, then trust measured frames.
const root = document.documentElement, KEY = "garden-blog-lite", net = navigator.connection;
export const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const asked = new URLSearchParams(location.search).get("motion"); // ?motion=lite or ?motion=full, for testing
const remembered = () => { try { return sessionStorage.getItem(KEY) === "1"; } catch { return false; } };

export const isLite = () => root.classList.contains("lite");
export function goLite(reason) {
  if (isLite()) return;
  root.classList.add("lite");
  root.dataset.lite = reason;
  try { if (reason !== "asked") sessionStorage.setItem(KEY, "1"); } catch {}
  dispatchEvent(new Event("lite"));
}
if (asked === "lite") goLite("asked");
else if (asked !== "full") {
  if (remembered()) goLite("remembered");
  else if (navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2) goLite("small device");
}
/** 3D costs a download of about 140 KB and some battery, so ask for a bit more. */
export const allows3d = () => !isLite() && !reduced.matches && !net?.saveData && !/2g|3g/.test(net?.effectiveType ?? "");

/** Feed it the gap between frames. Calls slow() once most of a window of frames was late. */
export function frameWatch(slow, { limit = 34, size = 40 } = {}) {
  let n = 0, late = 0;
  return (gap) => {
    if (gap > 400) { n = late = 0; return; } // came back from another tab
    n++; if (gap > limit) late++;
    if (late > size * 0.5) { n = late = 0; slow(); } else if (n >= size) n = late = 0;
  };
}
