// Talks to GitHub from the browser. The repository is the database: a save is a commit.
const API = "https://api.github.com";
const KEY = "garden-blog-key";

export const key = {
  get: () => sessionStorage.getItem(KEY) || localStorage.getItem(KEY),
  set: (value, stay) => { key.clear(); (stay ? localStorage : sessionStorage).setItem(KEY, value); },
  clear: () => { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); },
};

const REASONS = {
  401: "GitHub did not accept the key. It may have expired. Make a new one and connect again.",
  403: "This key is not allowed to do that. It needs “Contents: Read and write” for this repository.",
  404: "GitHub cannot find the repository or branch with this key. Check that the key covers this repository.",
  409: "The repository has no files yet. Push the site first.",
  422: "Something else changed at the same moment. Nothing was saved. Try again.",
};

export function github({ repo, branch }) {
  const call = async (path, body, method = body ? "POST" : "GET") => {
    let res;
    try {
      res = await fetch(API + path, { method, cache: "no-store", headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${key.get()}` }, body: body && JSON.stringify(body) });
    } catch { throw new Error("GitHub could not be reached. Check your connection. Your text is still here."); }
    if (!res.ok) throw Object.assign(new Error(REASONS[res.status] ?? `GitHub answered with error ${res.status}. Nothing was saved.`), { status: res.status });
    return res.json();
  };
  const at = `/repos/${repo}`;
  return {
    check: async () => {
      const r = await call(at);
      if (!r.permissions?.push) throw new Error(REASONS[403]);
    },
    posts: async () => {
      const [owner, name] = repo.split("/");
      const { data, errors } = await call("/graphql", {
        query: "query($owner:String!,$name:String!,$at:String!){repository(owner:$owner,name:$name){object(expression:$at){...on Tree{entries{name object{...on Blob{text}}}}}}}",
        variables: { owner, name, at: `${branch}:src/posts` },
      });
      if (errors) throw new Error("GitHub could not list the posts. Reload the page and try again.");
      return (data.repository?.object?.entries ?? []).filter((e) => e.name.endsWith(".md")).map((e) => ({ file: e.name, text: e.object.text }));
    },
    // files: [{ path, text } | { path, base64 } | { path, remove: true }]. All of them land in one commit.
    save: async (files, message) => {
      const head = (await call(`${at}/git/ref/heads/${branch}`)).object.sha;
      const base = (await call(`${at}/git/commits/${head}`)).tree.sha;
      const tree = [];
      for (const f of files) {
        const entry = { path: f.path, mode: "100644", type: "blob" };
        if (f.remove) entry.sha = null;
        else if (f.base64) entry.sha = (await call(`${at}/git/blobs`, { content: f.base64, encoding: "base64" })).sha;
        else entry.content = f.text;
        tree.push(entry);
      }
      const next = await call(`${at}/git/trees`, { base_tree: base, tree });
      const commit = await call(`${at}/git/commits`, { message, tree: next.sha, parents: [head] });
      await call(`${at}/git/refs/heads/${branch}`, { sha: commit.sha, force: false }, "PATCH");
    },
  };
}
