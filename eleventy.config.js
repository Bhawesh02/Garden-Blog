import { HtmlBasePlugin } from "@11ty/eleventy";
import { build } from "esbuild";
import MarkdownIt from "markdown-it";
import sections from "./src/_data/sections.json" with { type: "json" };

export default function (config) {
  config.addPlugin(HtmlBasePlugin);
  config.addPassthroughCopy({ "src/assets": "assets", "src/uploads": "uploads" });
  config.addPassthroughCopy({ "node_modules/markdown-it/dist/browser/markdown-it.esm.min.mjs": "assets/js/markdown-it.mjs" });
  config.addPassthroughCopy({ "src/static": "/" });

  // The 3D plant is one file, loaded only when a device can use it.
  config.on("eleventy.after", () => build({ entryPoints: ["src/three/plant3d.js"], bundle: true, minify: true, format: "esm", target: "es2022", legalComments: "eof", outfile: "_site/assets/js/plant3d.js" }));
  config.addWatchTarget("src/three/");

  // Posts are plain Markdown: raw HTML and template code in them stay plain text.
  config.setLibrary("md", new MarkdownIt({ html: false, linkify: true, typographer: true }));

  // Drafts show on your own machine and never reach the built site.
  config.addPreprocessor("drafts", "md", (data) => (data.draft && process.env.ELEVENTY_RUN_MODE === "build" ? false : undefined));

  const newest = (a, b) => b.date - a.date || a.data.title.localeCompare(b.data.title);
  config.addCollection("guides", (api) => api.getFilteredByTag("post").sort(newest));

  config.addFilter("inSection", (posts, slug) => posts.filter((p) => p.data.section === slug));
  config.addFilter("outside", (posts, slug) => posts.filter((p) => p.data.section !== slug));
  config.addFilter("sectionOf", (slug) => sections.find((s) => s.slug === slug));
  config.addFilter("nextSection", (slug) => sections[(sections.findIndex((s) => s.slug === slug) + 1) % sections.length]);
  config.addFilter("stageIndex", (slug) => sections.findIndex((s) => s.slug === slug));
  config.addFilter("without", (posts, url) => posts.filter((p) => p.url !== url));
  config.addFilter("take", (list, n) => list.slice(0, n));
  config.addFilter("day", (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }));
  config.addFilter("iso", (d) => new Date(d).toISOString().slice(0, 10));
  config.addFilter("json", (v) => JSON.stringify(v).replace(/</g, "\\u003c"));

  return {
    dir: { input: "src", output: "_site" },
    pathPrefix: process.env.PATH_PREFIX ?? "/Garden-Blog/",
    markdownTemplateEngine: false,
    htmlTemplateEngine: "njk",
  };
}
