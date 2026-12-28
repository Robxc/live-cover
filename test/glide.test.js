import assert from "node:assert/strict";
import { test } from "node:test";
import { isTall, layOver } from "../studio/device.js";
import { glide, glideLength, travel } from "../studio/glide.js";
import { buildPage } from "../studio/page.js";

test("a tall picture rests, glides to the end, rests and starts again", () => {
  assert.deepEqual([0, 1.5, 6.25, 11, glideLength - 0.01, glideLength].map(glide), [0, 0, 0.5, 1, 1, 0]);
  assert.ok(glide(2) < 0.01, "it starts slowly");
});

test("only pictures taller than the screen move, and very long ones stop in time", () => {
  assert.equal(travel(1.6, 1.6), 0);
  assert.equal(travel(1.5, 1.6), 0);
  assert.equal(travel(0.8, 1.6), 1);
  assert.equal(travel(0.05, 1.6), 10 / 3);
});

test("a full page from a computer is not a phone picture", () => {
  assert.equal(isTall({ width: 1280, height: 6000, desktop: true }), false);
  assert.equal(isTall({ width: 390, height: 4000 }), true);
});

test("the moving picture lands on the corners of the screen", () => {
  const corners = [[110.88, 74.15], [727.22, 89.87], [809.48, 1469.24], [177.67, 1511.29]];
  const style = layOver({ width: 896, ratio: 0.46154, corners });
  const read = (pattern) => style.match(pattern).slice(1).map(Number);
  const [w, h] = read(/width:([\d.]+)cqw;height:([\d.]+)cqw/);
  const [tx, ty] = read(/translate\(([-\d.]+)cqw,([-\d.]+)cqw/);
  const [deep] = read(/perspective\(([\d.]+)cqw/);
  const m = style.match(/matrix3d\((.*)\)/)[1].split(",").map(Number);
  [[0, 0], [w, 0], [w, h], [0, h]].forEach(([x, y], index) => {
    const near = 1 - (m[2] * x + m[6] * y) / deep;
    const at = [(m[0] * x + m[4] * y) / near + tx, (m[1] * x + m[5] * y) / near + ty].map((value) => (value * 896) / 100);
    at.forEach((value, side) => assert.ok(Math.abs(value - corners[index][side]) < 0.5, `${at} is not ${corners[index]}`));
  });
});

test("a finished page with moving screens can be paused, even when the page itself holds still", () => {
  const picture = { src: "", width: 1280, height: 6000, desktop: true, alt: 'A "page"', moving: { src: "data:image/webp;base64,AA", width: 1280, height: 3467, ratio: 1.6, further: 3.333, frame: null, style: "" } };
  const project = { title: "A", tagline: "", about: "", highlights: [], pictures: [picture], icon: null, tools: [], languages: [], links: [], live: "", facts: [], look: "light", accent: "#1f7a6d" };
  const page = buildPage(project, "", { finished: true });
  assert.match(page, /id="scroll"/);
  assert.match(page, /<body>/);
  assert.match(page, /aria-label="A &#34;page&#34;"/);
  assert.match(page, /--end:-76\.9\d+%/);
  assert.match(buildPage(project, "", { scroll: true }), /<body data-scroll>/);
  assert.doesNotMatch(buildPage(project), /<script/);
});

test("the mark for moving screens is not used by anything else on the page", () => {
  const project = { title: "A", tagline: "", about: "", highlights: [], pictures: [], icon: null, tools: [], languages: [], links: [{ url: "https://a.b", label: "Open" }], live: "", facts: [], look: "light", accent: "#1f7a6d" };
  assert.deepEqual(buildPage(project).match(/\.playing\b[^{]*/g), [".playing .moves .glass img"]);
});
