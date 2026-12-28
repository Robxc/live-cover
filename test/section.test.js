import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { componentSource, registryItem, sectionHtml, sectionProps, sectionReact } from "../studio/section.js";

const project = { title: "Pocket Garden", tagline: "Waters plants", highlights: ["a", "b", "c", "d", "e"], links: [{ url: "javascript:alert(1)", label: "x" }, { url: "example.com", label: "Open" }], look: "colour", accent: "#1f7a6d" };
const image = { src: "garden.webp", width: 10, height: 5, alt: "A phone" };

test("a section keeps to four points and safe links", () => {
  const props = sectionProps(project, image, "side");
  assert.equal(props.points.length, 4);
  assert.deepEqual(props.links, [{ url: "https://example.com/", label: "Open" }]);
});

test("copied code cannot be broken by a project's words", () => {
  const nasty = `"/><script>alert(1)</script>{}\``;
  const props = sectionProps({ ...project, title: nasty, tagline: nasty, highlights: [nasty] }, { ...image, alt: nasty }, "card");
  assert.doesNotMatch(sectionHtml(props), /<script/);
  assert.ok(sectionReact(props).includes(`title={${JSON.stringify(nasty)}}`));
});

test("a project with no picture still makes a section", () => {
  assert.doesNotMatch(sectionHtml(sectionProps(project, null, "centre")), /<img/);
  assert.doesNotMatch(sectionReact(sectionProps(project, null, "centre")), /image=/);
});

test("the installable component is up to date", () => {
  const read = (file) => readFileSync(new URL(`../r/${file}`, import.meta.url), "utf8").replaceAll("\r\n", "\n");
  assert.equal(read("project-section.tsx"), componentSource);
  assert.deepEqual(JSON.parse(read("project-section.json")), registryItem);
});
