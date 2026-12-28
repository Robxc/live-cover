import assert from "node:assert/strict";
import { test } from "node:test";
import worker, { publicSite } from "../cloudflare/pictures.js";

const send = (body, { ip = "1.1.1.1", origin = "https://robxc.github.io", method = "POST", answer = () => new Response("picture", { headers: { "Content-Type": "image/webp" } }) } = {}) => {
  const asked = [];
  const BROWSER = { quickAction: async (...call) => { asked.push(call); return answer(); } };
  return worker.fetch(new Request("https://x.workers.dev/", { method, headers: { ...(origin && { Origin: origin }), "CF-Connecting-IP": ip }, body: method === "POST" ? body : undefined }), { BROWSER }).then((response) => ({ response, asked }));
};

test("a public website is pictured whole, without what follows the question mark", async () => {
  const { response, asked } = await send("https://a.com/shop?token=1#x");
  assert.equal(response.headers.get("Content-Type"), "image/webp");
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "https://robxc.github.io");
  assert.equal(asked[0][1].url, "https://a.com/shop");
  assert.equal(asked[0][1].screenshotOptions.fullPage, true);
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
  for (let i = 0; i < 7; i += 1) codes.push((await send("https://a.com/", { ip: "2.2.2.2" })).response.status);
  assert.deepEqual(codes, [200, 200, 200, 200, 200, 200, 429]);
  assert.equal((await send("https://a.com/", { ip: "3.3.3.3", answer: () => new Response("{}", { status: 429 }) })).response.status, 429);
  assert.equal((await send("https://a.com/", { ip: "3.3.3.3", answer: () => new Response("<p>", { headers: { "Content-Type": "text/html" } }) })).response.status, 502);
  assert.equal((await send("https://a.com/", { ip: "3.3.3.3", answer: () => { throw new Error("busy"); } })).response.status, 502);
});
