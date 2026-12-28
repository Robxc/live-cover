import assert from "node:assert/strict";
import { test } from "node:test";
import { advance } from "../studio/autoscroll.js";

test("the preview goes down, rests, comes back and starts again", () => {
  let state = { y: 0, down: true, rest: 0 };
  const seen = [];
  for (let i = 0; i < 400; i += 1) {
    state = advance(state, 0.1, 1000, 130);
    assert.ok(state.y >= 0 && state.y <= 1000);
    if (state.rest === 1.6) seen.push(state.y);
  }
  assert.deepEqual(seen.slice(0, 3), [1000, 0, 1000]);
});

test("a page that fits does not move", () => {
  assert.equal(advance({ y: 50, down: true, rest: 0 }, 0.1, 0, 130).y, 0);
});
