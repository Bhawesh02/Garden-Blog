// Opens the running site in headless Chrome as a phone with a 6x slower processor and scrolls the whole journey.
// Run `npm run dev` first, then: node test/slow-phone.mjs
import { spawn } from "node:child_process";
import { mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const chrome = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/google-chrome"].find((p) => p && existsSync(p));
const URL_ = process.env.URL_ ?? "http://localhost:8090/Garden-Blog/";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function run(label, port, { rate = 1, query = "", media = [], flags = [] }) {
  const proc = spawn(chrome, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), "slow-"))}`, "--no-first-run", ...flags, "about:blank"], { stdio: "ignore" });
  try {
    let tab;
    for (let i = 0; i < 50 && !tab; i++) { await wait(200); tab = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === "page")).catch(() => 0); }
    const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
    let id = 0; const open = new Map(), errors = [];
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { open.get(d.id)(d.result); } else if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); };
    const send = (method, params = {}) => new Promise((r) => { open.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
    await send("Runtime.enable"); await send("Page.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: 360, height: 740, deviceScaleFactor: 2, mobile: true });
    await send("Emulation.setEmulatedMedia", { features: media });
    await send("Emulation.setCPUThrottlingRate", { rate });
    await send("Page.navigate", { url: URL_ + query });
    await wait(4000);
    const expression = `(async()=>{document.documentElement.style.scrollBehavior='auto';const j=document.querySelector('.journey'),s=document.querySelector('.stage'),gaps=[],a=j.offsetTop,b=a+j.offsetHeight-innerHeight;let last=performance.now(),t0=last;
      await new Promise(done=>requestAnimationFrame(function f(n){gaps.push(n-last);last=n;const k=Math.min(1,(n-t0)/7000);scrollTo(0,a+(b-a)*k);k<1?requestAnimationFrame(f):done()}));await new Promise(r=>setTimeout(r,800));
      gaps.sort((x,y)=>x-y);const c=document.querySelector('#hero-art');return {plant:s.dataset.plant,lite:document.documentElement.dataset.lite??'no',frames:gaps.length,median:Math.round(gaps[gaps.length>>1]),p95:Math.round(gaps[Math.floor(gaps.length*.95)]),worst:Math.round(gaps.at(-1)),stage:j.dataset.stage,g:s.style.getPropertyValue('--g'),hero:c.dataset.ready}})()`;
    const { result } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    console.log(label.padEnd(26), JSON.stringify(result.value), errors.length ? errors : "no errors");
    ws.close();
  } finally { proc.kill(); }
}
await Promise.all([run("normal", 9331, {}), run("reduced motion", 9334, { media: [{ name: "prefers-reduced-motion", value: "reduce" }] })]);
await run("6x slower", 9332, { rate: 6 }); // timed alone, so the others cannot skew it
await run("6x slower, light mode", 9333, { rate: 6, query: "?motion=lite" });
