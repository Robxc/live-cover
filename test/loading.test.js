import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

const at = (path) => new URL(`../${path}`, import.meta.url);
const text = (path) => readFileSync(at(path), "utf8");
const page = text("index.html");

test("the page asks for all of its code at once", () => {
  const found = new Set();
  const follow = (file) => {
    for (const [, next] of text(`studio/${file}`).matchAll(/^import .* from "\.\/([\w-]+\.js)";/gm)) {
      if (found.has(next)) continue;
      found.add(next);
      follow(next);
    }
  };
  follow("app.js");
  const listed = [...page.matchAll(/<link rel="modulepreload" href="studio\/([\w-]+\.js)">/g)].map(([, file]) => file);
  assert.deepEqual(listed.toSorted(), [...found].toSorted());
});

test("every picture the page names is there", () => {
  const files = [...page.matchAll(/(?:samples|devices|fonts)\/[\w-]+\.\w+/g)].map(([file]) => file);
  assert.ok(files.length > 8);
  for (const file of files) assert.ok(existsSync(at(file)), file);
});

test("every device has its frame, and samples name real devices", () => {
  const devices = JSON.parse(text("devices/devices.json"));
  for (const name of Object.keys(devices)) assert.ok(existsSync(at(`devices/${name}-frame.webp`)), `${name}: open devices/frames.html to make it`);
  for (const sample of Object.values(JSON.parse(text("samples/samples.json")))) for (const name of sample.screens ?? []) assert.ok(devices[name], name);
});
