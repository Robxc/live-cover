import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSite, siteName } from "../studio/site.js";
import worker, { framable, publicSite } from "../cloudflare/pictures.js";
import { sizes } from "../cloudflare/sizes.js";
import { drive, strict } from "../cloudflare/strict.js";
import { settle, tallest, walk } from "../cloudflare/walk.js";
import { screens, sizeFor } from "../studio/device.js";

// The service also asks the website itself whether it may be shown inside others.
globalThis.fetch = async () => new Response("", { headers: { "x-frame-options": "DENY" } });

const send = (body, { ip = "1.1.1.1", origin = "https://robxc.github.io", method = "POST", size = "", answer = () => Response.json({ success: true, result: { screenshot: "A".repeat(200), content: '<title>Shop</title><meta name="description" content="Good beans">' } }) } = {}) => {
  const asked = [];
  const BROWSER = { quickAction: async (...call) => { asked.push(call); return answer(); } };
  return worker.fetch(new Request(`https://x.workers.dev/${size && `?size=${size}`}`, { method, headers: { ...(origin && { Origin: origin }), "CF-Connecting-IP": ip }, body: method === "POST" ? body : undefined }), { BROWSER }).then((response) => ({ response, asked }));
};

test("a public website is pictured whole, without what follows the question mark", async () => {
  const { response, asked } = await send("https://a.com/shop?token=1#x");
  assert.deepEqual(await response.json(), { title: "Shop", description: "Good beans", size: "computer", frames: false, picture: `data:image/webp;base64,${"A".repeat(200)}` });
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "https://robxc.github.io");
  assert.equal(asked[0][1].url, "https://a.com/shop");
  assert.equal(asked[0][1].screenshotOptions.fullPage, true);
});

test("each device gets a size the service knows, and unknown sizes are turned away", async () => {
  for (const name of Object.keys(screens)) assert.ok(sizes[sizeFor(name)], name);
  const { response, asked } = await send("https://a.com/", { ip: "4.4.4.4", size: "phone" });
  assert.equal((await response.json()).size, "phone");
  assert.deepEqual(asked[0][1].viewport, sizes.phone);
  assert.equal(asked[0][1].waitForTimeout, settle, "the page gets its time before the picture");
  for (const bad of ["huge", "constructor", "__proto__"]) assert.equal((await send("https://a.com/", { ip: "4.4.4.4", size: bad })).response.status, 400, bad);
  for (const size of Object.keys(sizes)) assert.doesNotThrow(() => new Function(walk(size)), size);
});

test("websites that turn away added scripts are known by their rules", () => {
  const says = (policy) => strict(new Headers(policy ? { "content-security-policy": policy } : {}));
  for (const open of ["", "frame-ancestors 'none'", "default-src 'self' https: 'unsafe-inline'", "default-src 'self'; script-src 'self' 'unsafe-inline'"]) assert.equal(says(open), false, open);
  for (const closed of ["default-src 'self'", "script-src 'self' 'sha256-abc='", "script-src 'unsafe-inline' 'nonce-abc'", "default-src 'unsafe-inline'; script-src-elem 'self'", "sandbox", "frame-ancestors *, script-src 'none'"]) assert.equal(says(closed), true, closed);
});

test("those websites are pictured by driving the browser, which is always closed again", async () => {
  const closed = [], asked = [], before = globalThis.fetch;
  globalThis.fetch = async () => new Response("", { headers: { "content-security-policy": "script-src 'self'" } });
  const BROWSER = {
    quickAction: () => assert.fail("a snapshot cannot do it"),
    script: async (...call) => { asked.push(call); return Response.json({ success: true, result: { screenshot: "A".repeat(200), content: "<title>Shop</title>" } }, { status: asked.length === 1 ? 200 : 429, headers: { "cf-browser-session-id": "s1" } }); },
    closeSession: async (id) => { closed.push(id); },
  };
  const go = () => worker.fetch(new Request("https://x.workers.dev/?size=phone", { method: "POST", headers: { Origin: "https://robxc.github.io", "CF-Connecting-IP": "5.5.5.5" }, body: 'https://a.com/"+alert(1)+"' }), { BROWSER });
  try {
    const first = await (await go()).json(), second = await go();
    assert.equal(first.title, "Shop");
    assert.equal(second.status, 429);
    assert.equal(second.headers.get("Retry-After"), "21");
    assert.deepEqual(closed, ["s1", "s1"]);
    assert.equal(asked[0][1].library, "puppeteer", "the plain connection drops too soon");
    assert.ok(asked[0][0].includes("https://a.com/%22+alert(1)+%22"), "an address stays an address");
  } finally { globalThis.fetch = before; }
  for (const size of Object.keys(sizes)) assert.doesNotThrow(() => new Function("return " + drive("https://a.com/", size)), size);
});

test("no picture is taller than a WebP can be", () => {
  for (const [size, { deviceScaleFactor = 1 }] of Object.entries(sizes)) assert.ok(tallest(size) * deviceScaleFactor <= 16_383, size);
});

test("a website's own rules say whether it may be shown inside others", () => {
  const says = (headers) => framable(new Headers(headers));
  assert.ok(says({}));
  assert.ok(says({ "content-security-policy": "default-src 'self'; frame-ancestors *" }));
  assert.ok(says({ "content-security-policy": "frame-ancestors 'self' https://robxc.github.io" }));
  assert.ok(says({ "content-security-policy": "frame-ancestors https:", "x-frame-options": "DENY" }));
  for (const no of [{ "x-frame-options": "DENY" }, { "x-frame-options": "SameOrigin" }, { "content-security-policy": "frame-ancestors 'none'" }, { "content-security-policy": "frame-ancestors 'self' https://a.com" }]) assert.equal(says(no), false, JSON.stringify(no));
});

test("private addresses, other sites and other methods are turned away before a browser opens", async () => {
  for (const bad of ["", "hello", "http://localhost/", "http://10.0.0.1/", "http://[::1]/", "https://me:x@a.com/", "https://a.com:8080/", "file:///etc/passwd", "http://box.internal/"]) assert.equal(publicSite(bad), null, bad);
  for (const [body, more, status] of [["http://127.0.0.1/", {}, 400], ["https://a.com/", { origin: "https://b.com" }, 403], ["https://a.com/", { origin: "" }, 403], ["", { method: "GET" }, 405]]) {
    const { response, asked } = await send(body, more);
    assert.equal(response.status, status);
    assert.equal(asked.length, 0);
  }
});

test("one visitor cannot use it all, and a failure gives no picture", async () => {
  const codes = [];
  for (let i = 0; i < 13; i += 1) codes.push((await send("https://a.com/", { ip: "2.2.2.2" })).response.status);
  assert.deepEqual(codes, [...Array(12).fill(200), 429]);
  assert.equal((await send("https://a.com/", { ip: "3.3.3.3", answer: () => new Response("{}", { status: 429 }) })).response.status, 429);
  assert.equal((await send("https://a.com/", { ip: "3.3.3.3", answer: () => Response.json({ result: { screenshot: "<p>" } }) })).response.status, 502);
  assert.equal((await send("https://a.com/", { ip: "3.3.3.3", answer: () => { throw new Error("busy"); } })).response.status, 502);
});

test("a live website's address is understood however it is written", () => {
  assert.equal(parseSite("example.com"), "https://example.com/");
  assert.equal(parseSite(" https://www.shop.co.uk/a "), "https://www.shop.co.uk/a");
  for (const bad of ["", "hello", "two words.com", "localhost:3000", "192.168.0.1", "javascript:alert(1)", "ftp://a.com"]) assert.equal(parseSite(bad), "", bad);
});

test("a website's name comes from its title, without the slogan", () => {
  assert.equal(siteName("Corner Shop | Fresh beans daily", "https://a.com/"), "Corner Shop");
  assert.equal(siteName("Tom &amp; Jo", "https://a.com/"), "Tom & Jo");
  assert.equal(siteName("", "https://www.corner-shop.co.uk/"), "Corner Shop");
});
