import assert from "node:assert/strict";
import { test } from "node:test";
import { addressOf, idOf, once } from "../studio/files.js";
import { plain } from "../studio/recent.js";

test("work is done once, and again only after it failed", async () => {
  let turns = 0;
  const get = once(async () => {
    turns += 1;
    if (turns === 1) throw new Error("offline");
    return turns;
  });
  await assert.rejects(get());
  assert.equal(await get(), 2);
  assert.equal(await get(), 2);
});

test("the preview gets the quick copy, and downloads get the finished file", async () => {
  const picture = { quick: async () => "blob:quick", file: async () => "data:finished" };
  assert.equal(await addressOf(picture), "blob:quick");
  assert.equal(await addressOf(picture, true), "data:finished");
  assert.equal(await addressOf({ src: "data:kept" }), "data:kept");
  assert.equal(await addressOf({ src: "data:kept" }, true), "data:kept");
});

test("a kept picture holds its finished file and nothing that only works while the page is open", async () => {
  const picture = { quick: async () => "blob:quick", file: async () => "data:finished", pixels: {}, moves: {}, width: 10 };
  idOf(picture);
  assert.deepEqual(plain({ ...picture, src: await addressOf(picture, true) }), { src: "data:finished", width: 10 });
});

test("pictures keep their number when copied", () => {
  const [one, two] = [{}, {}];
  assert.notEqual(idOf(one), idOf(two));
  assert.equal(idOf({ ...one }), idOf(one));
});
