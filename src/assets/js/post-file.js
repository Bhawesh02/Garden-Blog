// A post is a Markdown file with a short block of settings on top.
const ORDER = ["title", "section", "date", "summary", "cover", "coverAlt", "time", "serves", "draft"];

export function write(post) {
  const extra = Object.keys(post).filter((k) => !ORDER.includes(k) && k !== "body" && k !== "sample");
  const lines = [...ORDER, ...extra].filter((k) => post[k] !== undefined && post[k] !== "" && post[k] !== false).map((k) => `${k}: ${JSON.stringify(post[k])}`);
  return `---\n${lines.join("\n")}\n---\n\n${post.body.trim()}\n`;
}

export function read(text) {
  const [, top = "", body = text] = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/) ?? [];
  const post = { body: body.trim() };
  for (const line of top.split(/\r?\n/)) {
    const m = line.match(/^(\w+):\s*(.*)$/);
    if (!m) continue;
    try { post[m[1]] = JSON.parse(m[2]); } catch { post[m[1]] = m[2]; }
  }
  return post;
}

export const slug = (title) =>
  title.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70).replace(/-$/, "");
