import assert from "node:assert/strict";
import { test } from "node:test";
import { screens } from "../studio/device.js";
import { viewOf } from "../studio/live.js";
import { screenCode } from "../studio/page.js";

const view = (words) => viewOf(new URLSearchParams(words));

test("a live screen takes a secure public website and a device it knows", () => {
  assert.deepEqual(view("on=phone&site=https://a.com/b?c=1"), { on: "phone", site: "https://a.com/b?c=1", width: 390 });
  assert.equal(view("site=https://a.com").on, "laptop");
  for (const name of Object.keys(screens)) assert.ok(view(`on=${name}&site=https://a.com`).width > 300, name);
  for (const bad of ["", "on=laptop", "on=laptop&site=http://a.com", "on=laptop&site=https://localhost", "on=laptop&site=javascript:alert(1)", "on=toString&site=https://a.com", "on=laptop&site=https://192.168.0.1"]) assert.equal(view(bad), null, bad);
});

test("the embed code opens that screen, and cannot be broken out of", () => {
  const code = screenCode("laptop", "https://a.com/?b=1&c=2", '"><script>', { width: 20, height: 10 });
  const address = code.match(/src="([^"]*)"/)[1].replace(/&#(\d+);/g, (_, mark) => String.fromCharCode(mark));
  assert.equal(viewOf(new URL(address).searchParams).site, "https://a.com/?b=1&c=2");
  assert.ok(!code.includes("<script>") && code.includes("aspect-ratio:20/10"));
  assert.equal(screenCode("laptop", "http://a.com", "A", { width: 2, height: 1 }), "");
});
