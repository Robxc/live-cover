import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { test } from "node:test";
import { phonesFor, screens } from "../studio/device.js";

const devices = JSON.parse(await readFile(new URL("../devices/devices.json", import.meta.url)));

test("every screen on offer has its photo, its mask, its small picture and a place for the project", async () => {
  for (const [name, { upright }] of Object.entries(screens)) {
    await access(new URL(`../devices/thumb-${name}.webp`, import.meta.url));
    for (const one of upright ? [1, 2, 3].flatMap((count) => phonesFor(count, name)) : [name]) {
      for (const file of [`${one}.webp`, `${one}-screen.webp`]) await access(new URL(`../devices/${file}`, import.meta.url));
      const { width, height, ratio, round, corners } = devices[one];
      assert.ok(round >= 0 && round < 0.2, one);
      assert.equal(ratio < 1, Boolean(upright), one);
      assert.ok(corners.every(([x, y]) => x > 0 && x < width && y > 0 && y < height), one);
    }
  }
});

test("phones in a group turn inwards, and anything else is repeated", () => {
  assert.deepEqual(phonesFor(1, "slab"), ["slab"]);
  assert.deepEqual(phonesFor(2, "slab"), ["slab-left", "slab-right"]);
  assert.deepEqual(phonesFor(3), ["phone-left", "phone", "phone-right"]);
  assert.deepEqual(phonesFor(2, "street"), ["street", "street"]);
});
