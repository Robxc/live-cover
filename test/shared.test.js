import assert from "node:assert/strict";
import { test } from "node:test";
import { checked } from "../studio/shared.js";

const good = { id: "00000000-0000-4000-8000-000000000001", title: "A", kind: "website", tagline: "b", url: "https://a.b", cover: "data:image/webp;base64,AAAA" };

test("a shared preview may only hold a small picture and a safe link", () => {
  assert.deepEqual(checked([good]), [good]);
  assert.equal(checked([{ ...good, url: "javascript:alert(1)" }])[0].url, "");
  for (const bad of [{ cover: "https://track.er/a.webp" }, { cover: "data:image/svg+xml;base64,AAAA" }, { title: "" }, { title: 4 }, { id: "x" }]) assert.deepEqual(checked([{ ...good, ...bad }]), []);
  assert.deepEqual(checked({ message: "error" }), []);
});
