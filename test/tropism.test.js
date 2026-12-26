import { test } from "node:test";
import assert from "node:assert/strict";
import { grow } from "../src/assets/js/tropism.js";
import { cover, shapes } from "../src/assets/js/covers.js";

const base = { seed: 4127, width: 390, height: 780, lines: 180, origin: { x: 200, y: 560 }, clear: [{ x: 0, y: 80, w: 370, h: 330 }] };
test("the same seed gives the same drawing", () => assert.deepEqual(grow(base), grow(base)));
test("another seed gives another drawing", () => assert.notDeepEqual(grow(base).lines, grow({ ...base, seed: 4128 }).lines));
test("no line enters the headline area", () => {
  const r = base.clear[0];
  for (let seed = 1; seed <= 60; seed++) for (const l of grow({ ...base, seed }).lines)
    for (let i = 0; i < l.pts.length; i += 2)
      assert.ok(!(l.pts[i] > r.x && l.pts[i] < r.x + r.w && l.pts[i + 1] > r.y && l.pts[i + 1] < r.y + r.h), `seed ${seed}`);
});
test("line count is respected", () => { for (const lines of [40, 120, 240]) assert.ok(grow({ ...base, lines }).count <= lines); });
test("every stage has a cover", () => { for (const stage of Object.keys(shapes)) assert.match(cover({ slug: "x", stage, ground: "#ffffff", shape: "#000000" }), /stroke-width/); });
