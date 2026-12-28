import assert from "node:assert/strict";
import { test } from "node:test";
import { newest, plain, readFields } from "../studio/recent.js";

test("only what can be stored is kept", () => {
  assert.deepEqual(plain({ src: "a", alt: "b", mounts: {}, mounted: {}, open() {} }), { src: "a", alt: "b" });
  assert.equal(plain(null), null);
});
test("settings are read by name, without files or the choice to keep", () => {
  const fields = [{ name: "title", type: "text", value: "A" }, { name: "live", type: "checkbox", checked: false, value: "on" }, { name: "look", type: "radio", value: "dark", checked: true }, { name: "look", type: "radio", value: "light", checked: false }, { name: "keep", type: "checkbox", checked: true }, { name: "", type: "text", value: "x" }, { name: "f", type: "file", value: "x" }];
  assert.deepEqual(readFields(fields), { title: "A", live: false, look: "dark" });
});
test("the newest preview comes first", () => assert.deepEqual(newest([{ saved: 1 }, { saved: 3 }, { saved: 2 }]).map(({ saved }) => saved), [3, 2, 1]));
