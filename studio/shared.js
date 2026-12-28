// The public list of previews their creators chose to share. The key below is the public kind,
// made to be seen in a browser: the database only lets it call four checked functions.
const base = "https://mqkxdhfbkmkgsdkqgipw.supabase.co/rest/v1/rpc/";
const key = "sb_publishable_iWdCFG55tbiCyy6qtsKQhg_ts66Nnix";
const mineKey = "project-previewer-shared";

async function call(name, values = {}) {
  const response = await fetch(base + name, { method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: JSON.stringify(values), signal: AbortSignal.timeout(12_000) });
  if (!response.ok) throw new Error(String(response.status));
  return response.status === 204 ? null : response.json();
}

// The random key for each preview shared from this browser. It proves who may change or remove it.
function mine() {
  try {
    return JSON.parse(localStorage.getItem(mineKey)) ?? {};
  } catch {
    return {};
  }
}
const remember = (list) => localStorage.setItem(mineKey, JSON.stringify(list));
export const isMine = (id) => Object.hasOwn(mine(), id);

/** Other people wrote these, so anything unexpected is left out. */
export function checked(list) {
  return (Array.isArray(list) ? list : [])
    .filter(({ id, title, cover }) => /^[\da-f-]{36}$/.test(id) && typeof title === "string" && title && /^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(cover))
    .map(({ id, title, kind, tagline, url, cover }) => ({ id, title, kind: String(kind ?? ""), tagline: String(tagline ?? ""), url: /^https:\/\//.test(url) ? url : "", cover }));
}
export const listShared = async () => checked(await call("recent_previews"));

/** Returns "shared", "limit", "full" or "invalid". */
export async function share(id, { title, kind, tagline, url, cover }) {
  const list = mine();
  const secret = list[id] ?? crypto.randomUUID() + crypto.randomUUID();
  // Saved first, so a preview can always be taken down from here.
  remember({ ...list, [id]: secret });
  const answer = await call("share_preview", { p_id: id, p_secret: secret, p_title: title.slice(0, 80), p_kind: kind, p_tagline: tagline.slice(0, 160), p_url: url.length <= 300 && url.startsWith("https://") ? url : "", p_cover: cover });
  if (answer !== "shared" && !list[id]) remember(list);
  return answer;
}
export async function unshare(id) {
  const { [id]: secret, ...rest } = mine();
  if (secret) await call("unshare_preview", { p_id: id, p_secret: secret });
  remember(rest);
}
export const report = (id) => call("report_preview", { p_id: id });
