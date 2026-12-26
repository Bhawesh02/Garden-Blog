import { test } from "node:test";
import assert from "node:assert/strict";
import { read, write, slug } from "../src/assets/js/post-file.js";

test("a post survives being saved and opened", () => {
  const post = { title: 'Mum\'s "best" chutney: green', section: "recipes-from-the-farm", date: "2026-12-26", summary: "Line\nbreak # ok", draft: true, body: "Hello\n\n---\n\n{{ not code }}" };
  assert.deepEqual(read(write(post)), post);
});
test("saving removes the sample note and empty fields", () => assert.doesNotMatch(write({ title: "a", sample: true, cover: "", body: "b" }), /sample|cover/));
test("file names are plain", () => { assert.equal(slug("  Crème & Curry-leaf!  "), "creme-curry-leaf"); assert.equal(slug("पालक"), ""); });
