// Project Previewer: keeps the public list of previews that their creators chose to share.
// Runs on Cloudflare Workers with a D1 database bound as DB. Set up with schema.sql.

const origins = ["https://robxc.github.io", "http://localhost:4310"];
const day = 86_400_000;
const limits = { perVisitor: 10, everyone: 200, listed: 60, hidden: 20, shown: 6, reports: 3, body: 100_000, cover: 90_000 };

const hash = async (text) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((part) => part.toString(16).padStart(2, "0")).join("");

/** One home or phone holds a whole block of long addresses, so only the block counts. */
export function network(address) {
  if (!address.includes(":")) return address;
  const [start, end] = address.split("::");
  const parts = start ? start.split(":") : [];
  if (end !== undefined) parts.push(...Array(Math.max(0, 8 - parts.length - (end ? end.split(":").length : 0))).fill("0"), ...(end ? end.split(":") : []));
  return parts.slice(0, 4).map((part) => part.replace(/^0+(?=.)/, "").toLowerCase()).join(":");
}

/** Addresses are only stored scrambled, with a key that never leaves the database. */
async function visitor(request, db) {
  const salt = await db.prepare("SELECT value FROM salt").first("value");
  return hash(salt + network(request.headers.get("CF-Connecting-IP") ?? "unknown"));
}

const line = (value, most) => {
  if (typeof value !== "string") return null;
  const text = value.replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim();
  return text.length <= most ? text : null;
};
const isId = (id) => typeof id === "string" && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/.test(id);
const isSecret = (secret) => typeof secret === "string" && secret.length >= 32 && secret.length <= 100;

function link(value) {
  if (value === "") return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.includes(".") && !url.username && !url.password && url.href.length <= 300 ? url.href : null;
  } catch {
    return null;
  }
}

/** Checks everything about a preview. Null when any part is not allowed. */
export function clean({ id, secret, title, kind, tagline, url, cover }) {
  const entry = { id, title: line(title, 80), kind: line(kind, 30), tagline: line(tagline, 160), url: link(url) };
  const picture = typeof cover === "string" && cover.length <= limits.cover && /^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(cover);
  return isId(id) && isSecret(secret) && entry.title && entry.kind !== null && entry.tagline !== null && entry.url !== null && picture ? { ...entry, cover } : null;
}

const actions = {
  async recent(_, db) {
    const { results } = await db.prepare("SELECT id, title, kind, tagline, url, cover FROM previews WHERE hidden = 0 ORDER BY shared_at DESC LIMIT ?").bind(limits.shown).all();
    return results;
  },

  /** Shares a preview, or updates one when the same key is given. A hidden one stays hidden. */
  async share(values, db, request) {
    const entry = clean(values);
    if (!entry) return "invalid";
    const [who, key, now] = [await visitor(request, db), await hash(values.secret), Date.now()];
    const owner = await db.prepare("SELECT secret FROM previews WHERE id = ?").bind(entry.id).first("secret");
    if (owner && owner !== key) return "invalid";
    const [, counted] = await db.batch([
      db.prepare("DELETE FROM shares WHERE at < ?").bind(now - day),
      db.prepare("INSERT INTO shares (visitor, at) SELECT ?1, ?2 WHERE (SELECT count(*) FROM shares WHERE visitor = ?1) < ?3 AND (SELECT count(*) FROM shares) < ?4").bind(who, now, limits.perVisitor, limits.everyone),
    ]);
    if (!counted.meta.changes) return "limit";
    // The oldest make room for the newest, so the list never grows past about 7 MB.
    const [saved] = await db.batch([
      db.prepare(`INSERT INTO previews (id, secret, title, kind, tagline, url, cover, shared_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (id) DO UPDATE SET title = excluded.title, kind = excluded.kind, tagline = excluded.tagline, url = excluded.url, cover = excluded.cover, shared_at = excluded.shared_at
        WHERE previews.secret = excluded.secret`).bind(entry.id, key, entry.title, entry.kind, entry.tagline, entry.url, entry.cover, now),
      ...[[0, limits.listed], [1, limits.hidden]].map(([hidden, most]) =>
        db.prepare("DELETE FROM previews WHERE id IN (SELECT id FROM previews WHERE hidden = ? ORDER BY shared_at DESC LIMIT -1 OFFSET ?)").bind(hidden, most)),
    ]);
    return saved.meta.changes ? "shared" : "invalid";
  },

  /** A reported preview is emptied but stays hidden, so removing it does not clear its reports. */
  async unshare({ id, secret }, db) {
    if (!isId(id) || !isSecret(secret)) return false;
    const key = await hash(secret);
    const [emptied, removed] = await db.batch([
      db.prepare("UPDATE previews SET title = '(removed)', kind = '', tagline = '', url = '', cover = '' WHERE id = ? AND secret = ? AND hidden = 1").bind(id, key),
      db.prepare("DELETE FROM previews WHERE id = ? AND secret = ? AND hidden = 0").bind(id, key),
    ]);
    return emptied.meta.changes + removed.meta.changes > 0;
  },

  /** Reports from different visitors hide a preview until the owner looks at it. */
  async report({ id }, db, request) {
    if (!isId(id)) return false;
    await db.batch([
      db.prepare("INSERT OR IGNORE INTO reports (preview, visitor) SELECT id, ? FROM previews WHERE id = ?").bind(await visitor(request, db), id),
      db.prepare("UPDATE previews SET hidden = 1 WHERE id = ?1 AND (SELECT count(*) FROM reports WHERE preview = ?1) >= ?2").bind(id, limits.reports),
    ]);
    return true;
  },
};

export default {
  async fetch(request, { DB }) {
    const origin = request.headers.get("Origin");
    const headers = { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", Vary: "Origin" };
    if (origins.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
    const answer = (value, status = 200) => new Response(JSON.stringify(value), { status, headers });

    const action = new URL(request.url).pathname.slice(1);
    if (!Object.hasOwn(actions, action)) return answer({ error: "Not found" }, 404);
    if (request.method !== "POST") return answer({ error: "Use POST" }, 405);
    if (!origins.includes(origin)) return answer({ error: "Not allowed" }, 403);
    if (Number(request.headers.get("Content-Length")) > limits.body) return answer({ error: "Too large" }, 413);
    try {
      const text = await request.text();
      if (text.length > limits.body) return answer({ error: "Too large" }, 413);
      let values;
      try {
        values = JSON.parse(text || "{}");
      } catch {
        return answer({ error: "Not valid" }, 400);
      }
      if (!values || typeof values !== "object") return answer({ error: "Not valid" }, 400);
      return answer(await actions[action](values, DB, request));
    } catch (error) {
      console.error(error);
      return answer({ error: "Try again later" }, 500);
    }
  },
};
