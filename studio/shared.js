// The public list of previews their creators chose to share. It is kept by the small program in cloudflare/.
// While this is empty, sharing with everyone is switched off.
const base = "https://project-previewer.iamjohn-roberts12.workers.dev";
const mineKey = "project-previewer-shared";

async function call(action, values = {}) {
  if (!base) throw new Error("Sharing is switched off");
  // Sent as plain text, which saves the browser from asking permission first.
  const response = await fetch(`${base}/${action}`, { method: "POST", body: JSON.stringify(values), signal: AbortSignal.timeout(12_000) });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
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
export const listShared = async () => checked(await call("recent"));

/** Returns "shared", "limit" or "invalid". */
export async function share(id, { title, kind, tagline, url, cover }) {
  const list = mine();
  const secret = list[id] ?? crypto.randomUUID() + crypto.randomUUID();
  // Saved first, so a preview can always be taken down from here.
  remember({ ...list, [id]: secret });
  const answer = await call("share", { id, secret, title: title.slice(0, 80), kind, tagline: tagline.slice(0, 160), url: url.length <= 300 && url.startsWith("https://") ? url : "", cover });
  if (answer !== "shared" && !list[id]) remember(list);
  return answer;
}
export async function unshare(id) {
  const { [id]: secret, ...rest } = mine();
  if (secret) await call("unshare", { id, secret });
  remember(rest);
}
export const report = (id) => call("report", { id });
