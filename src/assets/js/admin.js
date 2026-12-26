import MarkdownIt from "./markdown-it.mjs";
import { github, key } from "./github.js";
import { read, write, slug } from "./post-file.js";

const $ = (s) => document.querySelector(s);
const root = $("#admin"), config = JSON.parse(root.dataset.config), git = github(config);
const views = ["#connect", "#list", "#edit"].map($), form = $("#edit"), status = $("#status"), body = form.elements.body;
const md = new MarkdownIt({ html: false, linkify: true, typographer: true });
const base = new URL("../", location.href).pathname; // the site's own folder, e.g. /Garden-Blog/
const DRAFT = "garden-blog-unsaved";

let posts = [], current = null, photos = new Map(), dirty = false;

const say = (text, bad = false) => { status.textContent = text; status.classList.toggle("bad", bad); };
const show = (id) => { for (const v of views) v.hidden = `#${v.id}` !== id; scrollTo(0, 0); };
const busy = async (text, work) => {
  const buttons = [...root.querySelectorAll("button")].filter((b) => !b.disabled);
  buttons.forEach((b) => (b.disabled = true));
  say(text);
  try { return await work(); }
  catch (e) { say(e.message, true); if (e.status === 401) { key.clear(); show("#connect"); } return false; }
  finally { buttons.forEach((b) => (b.disabled = false)); }
};

/* Connect */
$("#key-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const f = new FormData(event.target);
  key.set($("#key").value.trim(), f.has("stay"));
  busy("Connecting…", async () => {
    try { await git.check(); } catch (e) { key.clear(); throw e; }
    event.target.reset();
    await list();
    say("Connected.");
    return true;
  });
});
$("#leave").addEventListener("click", () => { key.clear(); posts = []; show("#connect"); say("Disconnected. The key is gone from this browser."); });

/* List */
async function list() {
  posts = (await git.posts()).map((p) => ({ ...read(p.text), file: p.file })).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  drawList();
  show("#list");
}
function drawList() {
  $("#posts").replaceChildren(...posts.map((p) => {
    const li = document.createElement("li"), b = document.createElement("button"), t = document.createElement("strong"), s = document.createElement("span");
    b.type = "button";
    t.textContent = p.title;
    s.textContent = [form.elements.section.querySelector(`[value="${CSS.escape(p.section)}"]`)?.textContent, p.date, p.draft && "Draft", p.sample && "Sample"].filter(Boolean).join(", ");
    b.append(t, s);
    b.addEventListener("click", () => open(p));
    li.append(b);
    return li;
  }));
}

/* Write */
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
function open(post) {
  current = post ?? { date: today(), body: "" };
  photos = new Map();
  for (const name of ["title", "section", "summary", "time", "serves", "coverAlt", "date", "body"]) form.elements[name].value = current[name] ?? (name === "section" ? "kitchen-garden" : "");
  form.dataset.cover = current.cover ?? "";
  form.querySelector("h1").textContent = post ? "Edit post" : "Write a post";
  $("#remove").hidden = !post;
  $("#preview").replaceChildren();
  form.querySelector("details").open = false;
  dirty = false;
  fields(); say(""); show("#edit");
}
function fields() {
  $("#recipe").hidden = form.elements.section.value !== "recipes-from-the-farm";
  const cover = form.dataset.cover, view = $("#cover-view");
  view.hidden = $("#cover-off").hidden = $("#alt-row").hidden = !cover;
  if (cover) view.src = photos.get(cover)?.url ?? base + cover.replace(/^\//, "");
}
const values = () => {
  const f = Object.fromEntries(new FormData(form));
  const recipe = f.section === "recipes-from-the-farm";
  return { ...current, ...f, file: undefined, time: recipe ? f.time : "", serves: recipe ? f.serves : "", cover: form.dataset.cover, coverAlt: form.dataset.cover ? f.coverAlt : "" };
};
const keep = () => { dirty = true; try { sessionStorage.setItem(DRAFT, JSON.stringify({ ...values(), file: current.file })); } catch {} };
const settle = () => { dirty = false; sessionStorage.removeItem(DRAFT); };
form.addEventListener("input", () => { fields(); keep(); });
addEventListener("beforeunload", (e) => { if (dirty) e.preventDefault(); });
$("#new").addEventListener("click", () => open());
$("#back").addEventListener("click", () => { if (!dirty || confirm("Leave without saving? Your changes will be lost.")) { settle(); say(""); show("#list"); } });

const preview = () => {
  const box = $("#preview");
  box.innerHTML = md.render(body.value); // raw HTML is off, so this is only what Markdown makes
  for (const img of box.querySelectorAll("img")) { const src = img.getAttribute("src"); if (src.startsWith("/")) img.src = photos.get(src)?.url ?? base + src.slice(1); }
};
form.querySelector("details").addEventListener("toggle", (e) => e.target.open && preview());
body.addEventListener("input", () => form.querySelector("details").open && preview());

const insert = (text, from = body.selectionStart, to = body.selectionEnd, select) => {
  body.focus();
  body.setRangeText(text, from, to, "end");
  if (select) body.setSelectionRange(from + select[0], from + select[1]);
  body.dispatchEvent(new Event("input", { bubbles: true }));
};
const TOOLS = {
  heading: () => lines((l) => `## ${l || "Heading"}`),
  list: () => lines((l) => `- ${l}`),
  steps: () => lines((l, i) => `${i + 1}. ${l}`),
  bold: () => { const t = picked() || "bold"; insert(`**${t}**`, undefined, undefined, [2, 2 + t.length]); },
  link: () => { const t = picked() || "link text"; insert(`[${t}](https://)`, undefined, undefined, [t.length + 3, t.length + 11]); },
};
const picked = () => body.value.slice(body.selectionStart, body.selectionEnd);
const lines = (fn) => {
  const from = body.value.lastIndexOf("\n", body.selectionStart - 1) + 1, end = body.value.indexOf("\n", body.selectionEnd), to = end < 0 ? body.value.length : end;
  insert(body.value.slice(from, to).split("\n").map(fn).join("\n"), from, to);
};
form.querySelector(".tools").addEventListener("click", (e) => TOOLS[e.target.dataset.tool]?.());

/* Photos are made smaller here, before they leave the phone. This also drops the location stored in them. */
async function shrink(file) {
  let bitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Error("This photo cannot be read here. Try a JPG or PNG."); }
  const k = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height)), c = document.createElement("canvas");
  c.width = Math.round(bitmap.width * k); c.height = Math.round(bitmap.height * k);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bitmap, 0, 0, c.width, c.height);
  const url = c.toDataURL("image/jpeg", 0.82);
  const path = `/uploads/${today()}-${slug(file.name.replace(/\.\w+$/, "")) || "photo"}-${crypto.randomUUID().slice(0, 6)}.jpg`;
  photos.set(path, { url, base64: url.split(",")[1] });
  return path;
}
const pick = (input, then) => input.addEventListener("change", () => {
  const file = input.files[0];
  input.value = "";
  if (file) busy("Making the photo smaller…", async () => { then(await shrink(file)); say("Photo added. It uploads when you save."); });
});
pick($("#cover"), (path) => { form.dataset.cover = path; fields(); keep(); });
pick($("#inline-photo"), (path) => insert(`\n\n![What the photo shows](${path})\n\n`));
$("#cover-off").addEventListener("click", () => { form.dataset.cover = ""; fields(); keep(); });

/* Save */
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const draft = event.submitter?.value === "draft", post = { ...values(), draft };
  delete post.file; delete post.sample;
  let file = current.file;
  if (!file) {
    const name = slug(post.title) || `post-${post.date}`;
    for (let i = 1; !file || posts.some((p) => p.file === file); i++) file = `${name}${i > 1 ? `-${i}` : ""}.md`;
  }
  const text = write(post), used = [...photos].filter(([path]) => text.includes(path));
  busy(draft ? "Saving the draft…" : "Publishing…", async () => {
    await git.save([{ path: `src/posts/${file}`, text }, ...used.map(([path, p]) => ({ path: `src${path}`, base64: p.base64 }))], `${draft ? "Draft" : "Publish"}: ${post.title}`);
    settle();
    posts = [{ ...post, file }, ...posts.filter((p) => p.file !== file)].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    drawList(); show("#list");
    say(draft ? "Draft saved." : "Saved to GitHub. It appears on the blog when GitHub finishes building the site.");
  });
});
$("#remove").addEventListener("click", () => { $("#sure-text").textContent = `“${current.title}” will leave the blog when the site is rebuilt.`; $("#sure").showModal(); });
$("#sure").addEventListener("close", () => {
  if ($("#sure").returnValue !== "yes") return;
  const { file, title } = current;
  busy("Deleting…", async () => {
    await git.save([{ path: `src/posts/${file}`, remove: true }], `Delete: ${title}`);
    settle();
    posts = posts.filter((p) => p.file !== file);
    drawList(); show("#list"); say("Deleted. It leaves the blog when GitHub finishes building the site.");
  });
});

/* Start. Unsaved text comes back after an accidental reload; photos have to be chosen again. */
const start = async () => {
  if (!key.get()) return show("#connect");
  await busy("Loading your posts…", async () => {
    await list(); say("");
    const saved = JSON.parse(sessionStorage.getItem(DRAFT) ?? "null");
    if (saved) { const { file, ...rest } = saved; open(rest); current.file = file; $("#remove").hidden = !file; dirty = true; say("Your unsaved text is back. Choose new photos again."); }
    return true;
  }) !== false || (views.every((v) => v.hidden) && show("#connect"));
};
start();
