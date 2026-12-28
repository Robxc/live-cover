import assert from "node:assert/strict";
import { test } from "node:test";
import worker, { clean, network } from "../cloudflare/worker.js";
import { createD1 } from "./d1.js";

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const secret = "k".repeat(40);
const preview = (n, more) => ({ id: id(n), secret, title: `T${n}`, kind: "website", tagline: "x", url: "https://a.b/", cover: "data:image/webp;base64,AAAA", ...more });

function setup() {
  const DB = createD1();
  const send = (action, body, { ip = "1.1.1.1", origin = "https://robxc.github.io", method = "POST" } = {}) =>
    worker.fetch(new Request(`https://x.workers.dev/${action}`, { method, headers: { ...(origin && { Origin: origin }), "CF-Connecting-IP": ip }, body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body ?? {})) : undefined }), { DB });
  const ask = async (...values) => (await send(...values)).json();
  return { DB, send, ask, titles: async () => (await ask("recent")).map(({ title }) => title) };
}

test("a creator shares, updates and takes down, and nobody else can", async () => {
  const { ask, titles } = setup();
  assert.equal(await ask("share", preview(1)), "shared");
  assert.equal(await ask("share", preview(1, { title: "Hacked", secret: "x".repeat(40) })), "invalid");
  assert.deepEqual(await titles(), ["T1"]);
  assert.equal(await ask("share", preview(1, { title: "New" })), "shared");
  assert.deepEqual(await titles(), ["New"]);
  assert.equal(await ask("unshare", { id: id(1), secret: "x".repeat(40) }), false);
  assert.equal(await ask("unshare", { id: id(1), secret }), true);
  assert.deepEqual(await titles(), []);
});

test("only small pictures, short words and secure links are accepted", () => {
  assert.ok(clean(preview(1)));
  assert.ok(clean(preview(1, { url: "" })));
  assert.equal(clean(preview(1, { title: "a\u202eb\nc" })).title, "a b c");
  for (const bad of [{ title: "" }, { title: "a".repeat(81) }, { title: null }, { title: { a: 1 } }, { url: "javascript:alert(1)" }, { url: "http://a.b" }, { url: "https://me:pw@a.b" }, { url: null }, { url: `https://a.b/${"a".repeat(300)}` }, { cover: "https://track.er/a.webp" }, { cover: "data:image/svg+xml;base64,AAAA" }, { cover: `data:image/webp;base64,${"A".repeat(90_000)}` }, { id: "1" }, { secret: "short" }, { tagline: "a".repeat(161) }]) assert.equal(clean(preview(1, bad)), null, JSON.stringify(bad).slice(0, 60));
  assert.ok(!clean(preview(1, { url: 'https://a.b/"><x' })).url.includes('"'));
});

test("each visitor can share ten times a day, and everyone two hundred", async () => {
  const { DB, ask } = setup();
  assert.equal(await ask("share", preview(99, { title: "" })), "invalid");
  for (let n = 1; n <= 10; n += 1) assert.equal(await ask("share", preview(n)), "shared");
  assert.equal(await ask("share", preview(11)), "limit");
  assert.equal(await ask("share", preview(11), { ip: "2.2.2.2" }), "shared");
  DB.sqlite.exec("UPDATE shares SET at = at - 90000000");
  assert.equal(await ask("share", preview(12)), "shared");
  for (let n = 0; n < 199; n += 1) DB.sqlite.prepare("INSERT INTO shares VALUES (?, ?)").run(`v${n}`, Date.now());
  assert.equal(await ask("share", preview(13), { ip: "3.3.3.3" }), "limit");
});

test("three different visitors hide a preview, and sharing or removing it does not bring it back", async () => {
  const { ask, titles } = setup();
  await ask("share", preview(1));
  for (let n = 0; n < 5; n += 1) await ask("report", { id: id(1) }, { ip: "5.5.5.5" });
  await ask("report", { id: id(1) }, { ip: "6.6.6.6" });
  assert.deepEqual(await titles(), ["T1"]);
  await ask("report", { id: id(1) }, { ip: "7.7.7.7" });
  assert.deepEqual(await titles(), []);
  assert.equal(await ask("unshare", { id: id(1), secret }), true);
  assert.equal(await ask("share", preview(1)), "shared");
  assert.deepEqual(await titles(), []);
  assert.equal(await ask("report", { id: id(2) }), true);
});

test("the oldest make room, so space stays small", async () => {
  const { DB, ask } = setup();
  for (let n = 1; n <= 95; n += 1) {
    assert.equal(await ask("share", preview(n), { ip: `9.9.${n}.1` }), "shared");
    DB.sqlite.prepare("UPDATE previews SET shared_at = ?, hidden = ? WHERE id = ?").run(n, n <= 30 ? 1 : 0, id(n));
  }
  await ask("share", preview(96), { ip: "8.8.8.8" });
  const count = (hidden) => DB.sqlite.prepare("SELECT count(*) AS n FROM previews WHERE hidden = ?").get(hidden).n;
  assert.deepEqual([count(0), count(1)], [60, 20]);
  const shown = await ask("recent");
  assert.equal(shown.length, 6);
  assert.deepEqual(Object.keys(shown[0]), ["id", "title", "kind", "tagline", "url", "cover"]);
  assert.equal(DB.sqlite.prepare("SELECT count(*) AS n FROM shares WHERE visitor LIKE '%.%'").get().n, 0);
});

test("other sites, methods and oversized requests are refused", async () => {
  const { send } = setup();
  const status = async (...values) => (await send(...values)).status;
  assert.equal(await status("recent", {}, { origin: "https://evil.example" }), 403);
  assert.equal(await status("recent", {}, { origin: "" }), 403);
  assert.equal(await status("recent", null, { method: "GET" }), 405);
  assert.equal(await status("constructor"), 404);
  assert.equal(await status("share", "{"), 400);
  assert.equal(await status("share", "null"), 400);
  assert.equal(await status("share", " ".repeat(100_001)), 413);
  assert.equal((await send("recent")).headers.get("Access-Control-Allow-Origin"), "https://robxc.github.io");
});

test("a block of long addresses counts as one visitor", () => {
  assert.equal(network("2001:db8:1:2:aaaa::1"), network("2001:0DB8:0001:0002:bbbb:cccc:dddd:eeee"));
  assert.notEqual(network("2001:db8:1:2::1"), network("2001:db8:1:3::1"));
  assert.equal(network("::1"), "0:0:0:0");
  assert.equal(network("1.2.3.4"), "1.2.3.4");
});
