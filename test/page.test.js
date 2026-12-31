import { createHash } from "node:crypto";
import { pageScript, pageScriptHash } from "../studio/autoscroll.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { wrap } from "../studio/cover.js";
import { fitScreen, flatten } from "../studio/device.js";
import { inside, merge } from "../studio/github.js";
import { buildPage, safeUrl, embedCode } from "../studio/page.js";
import { rankColours } from "../studio/pictures.js";

const blank = { title: "Pocket Garden", tagline: "", about: "", highlights: [], pictures: [], icon: null, tools: [], languages: [], links: [], live: "", facts: [], look: "colour", accent: "#1f7a6d" };
const picture = (width, height) => ({ src: "data:image/webp;base64,AA", width, height, alt: "" });

test("nothing written in a project can become code", () => {
  const nasty = `"><script>alert(1)</script><img src=x onerror=alert(1)>`;
  const page = buildPage({ ...blank, title: nasty, tagline: nasty, about: nasty, highlights: [nasty], tools: [nasty], links: [{ url: "javascript:alert(1)", label: nasty }, { url: `https://a.b/${nasty}`, label: nasty }], live: "javascript:alert(1)", facts: [{ label: nasty, value: nasty }] });
  assert.doesNotMatch(page, /<script|<img src=x|javascript:/i);
  assert.match(page, /default-src 'none'/);
});

test("only web addresses are linked", () => {
  assert.equal(safeUrl("example.com/a"), "https://example.com/a");
  for (const bad of ["", "javascript:alert(1)", "data:text/html,x", "file:///c:/x", "hello"]) assert.equal(safeUrl(bad), "", bad);
});

test("empty parts leave no empty headings", () => {
  assert.doesNotMatch(buildPage(blank), /<h2>|<dl>|class="go"/);
});

test("up to three phones lead, and other screenshots follow", () => {
  const phone = { ...picture(400, 860), mounted: { src: "data:image/webp;base64,BB", width: 800, height: 1500 } };
  const app = buildPage({ ...blank, pictures: [1, 2, 3, 4].map(() => ({ ...phone })) });
  assert.match(app, /in phones/);
  assert.equal(app.split("<main>")[0].match(/class="device"/g).length, 3);
  assert.equal(app.split("<main>")[1].match(/class="device"/g).length, 1);
  assert.doesNotMatch(buildPage({ ...blank, pictures: [picture(1200, 800)] }), /in phones"/);
});

test("a flat screen is found again inside a tilted one", () => {
  const corners = [[110, 74], [727, 89], [809, 1469], [177, 1511]];
  const m = flatten(corners);
  const at = ([x, y]) => { const z = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / z, (m[3] * x + m[4] * y + m[5]) / z].map((n) => Math.round(n * 1e6) / 1e6 + 0); };
  assert.deepEqual(corners.map(at), [[0, 0], [1, 0], [1, 1], [0, 1]]);
});

test("pictures of any shape sit well on a screen", () => {
  assert.deepEqual(fitScreen(1.6, 1.6), { x: 0, y: 0, width: 1, height: 1 });
  assert.equal(fitScreen(0.5, 1.6).y, 0, "a long page shows its top");
  const wide = fitScreen(3.2, 1.6);
  assert.deepEqual([wide.y, wide.height], [0.25, 0.5]);
});

test("cover words wrap, and end in dots when there is no room", () => {
  const fits = (text) => text.length <= 10;
  assert.deepEqual(wrap("one two three four", fits, 3), ["one two", "three four"]);
  assert.deepEqual(wrap("one two three four", fits, 1), ["one two…"]);
  assert.deepEqual(wrap("", fits, 2), []);
});

test("README pictures are found from the README's own folder", () => {
  assert.equal(inside("docs", "../img/a%20b.png?raw=true"), "img/a b.png");
  assert.equal(inside("docs", "/img/a.png"), "img/a.png");
  assert.deepEqual(merge([{ key: "a.png" }], [{ path: "a.png" }, { path: "b.png" }], () => null).map(({ key }) => key), ["a.png", "b.png"]);
});

test("the strongest colour of a picture is found, and greys give none", () => {
  const pixels = (...colours) => Uint8ClampedArray.from(colours.flatMap(([rgb, times]) => Array(times).fill([...rgb, 255]).flat()));
  assert.equal(rankColours(pixels([[230, 40, 40], 100], [[40, 80, 220], 30], [[250, 250, 250], 900]))[0], "#e62828");
  assert.deepEqual(rankColours(pixels([[90, 90, 90], 500])), []);
});

test("the finished page scrolls, and allows only that one script", () => {
  const nasty = "<script>alert(1)</script>";
  const page = buildPage({ ...blank, title: nasty, about: nasty }, "", { scroll: true });
  assert.equal(page.match(/<script/g).length, 1);
  assert.ok(page.includes(`<script>${pageScript}</script>`));
  assert.ok(page.includes(`script-src '${pageScriptHash}'`));
  assert.equal(pageScriptHash, `sha256-${createHash("sha256").update(pageScript).digest("base64")}`);
});

test("the embed code links only to web addresses", () => {
  assert.match(embedCode("me.github.io/preview/", 'A "b"'), /^<iframe src="https:\/\/me\.github\.io\/preview\/" title="A &#34;b&#34;"/);
  for (const bad of ["", "javascript:alert(1)", "hello"]) assert.equal(embedCode(bad, "A"), "");
});

test("only the preview may show the quick copies of pictures", () => {
  assert.match(buildPage(blank, "", { preview: true }), /img-src data: blob:;/);
  assert.match(buildPage(blank, "", { finished: true }), /img-src data:;/);
});
