import { compose, iconIn, isSkipped, pickManifests, picturesIn } from "./read.js";

/** A problem worth telling the person about in its own words. */
export class ReadError extends Error {}

// A picture that takes this long is left out.
// Four load at a time, so large ones do not hold each other up.
const waiting = [];
let busy = 0;
async function getPicture(address) {
  if (busy >= 4) await new Promise((go) => waiting.push(go));
  else busy += 1;
  try {
    const response = await fetch(address, { signal: AbortSignal.timeout(120_000) });
    if (!response.ok) throw new Error("missing");
    return await response.blob();
  } finally {
    // The next in line takes over this place.
    if (waiting.length) waiting.shift()();
    else busy -= 1;
  }
}

const encode = (path) => path.split("/").map(encodeURIComponent).join("/");

async function ask(path) {
  let response;
  try {
    response = await fetch(`https://api.github.com/${path}`, { headers: { Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new ReadError("GitHub could not be reached. Check your connection and try again.");
  }
  if (response.ok) return response.json();
  if (response.status === 404) throw new ReadError("That project was not found. Check the link. If it is private, choose its folder instead.");
  if (response.status === 403 || response.status === 429) {
    const reset = Number(response.headers.get("x-ratelimit-reset")) * 1000;
    const minutes = reset > Date.now() ? Math.ceil((reset - Date.now()) / 60_000) : 60;
    throw new ReadError(`GitHub allows about 15 projects an hour. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}, or choose a folder instead.`);
  }
  throw new ReadError("GitHub could not answer just now. Try again in a minute.");
}

/** Reads a public project from GitHub, without an account. */
export async function readGitHub({ owner, repo }) {
  const about = await ask(`repos/${owner}/${repo}`);
  const base = `repos/${about.full_name}`;
  const raw = (path) => `https://raw.githubusercontent.com/${about.full_name}/${encode(about.default_branch)}/${encode(path)}`;
  const [bytes, tree] = await Promise.all([
    ask(`${base}/languages`),
    // A project with no files yet has no tree.
    about.size ? ask(`${base}/git/trees/${encodeURIComponent(about.default_branch)}?recursive=1`) : { tree: [] },
  ]);
  const list = tree.tree.filter(({ type }) => type === "blob");
  const paths = list.map(({ path }) => path);
  const files = Object.fromEntries(
    await Promise.all(
      Object.entries(pickManifests(paths)).map(async ([name, path]) => [name, await fetch(raw(path), { signal: AbortSignal.timeout(20_000) }).then((r) => (r.ok ? r.text() : ""), () => "")]),
    ),
  );
  const found = compose({
    fallbackName: about.name,
    about,
    paths,
    files,
    bytes,
    links: { code: about.html_url, owner: about.owner.login, licence: about.license?.spdx_id === "NOASSERTION" ? "" : (about.license?.spdx_id ?? ""), updated: about.pushed_at },
  });

  // Apps are often handed out as files on a GitHub release.
  if (!found.store && /app|game/.test(found.kind)) {
    const [release] = await ask(`${base}/releases?per_page=1`).catch(() => []);
    if (release?.assets?.some(({ name }) => /\.(apk|aab|exe|msi|dmg|appimage|deb|zip)$/i.test(name))) found.store = { url: `${about.html_url}/releases`, label: "Download the app" };
  }

  const folder = pickManifests(paths).readme?.split("/").slice(0, -1).join("/") ?? "";
  const open = (path) => () => getPicture(raw(path));
  const fromReadme = found.pictures.map(({ src, alt }) => {
    if (/^https?:/i.test(src)) {
      const own = src.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/(?:blob|raw)\/(.+?)(?:\?.*)?$/);
      const address = own ? `https://raw.githubusercontent.com/${own[1]}/${own[2]}` : src;
      return { key: address, alt, open: () => getPicture(address) };
    }
    const path = inside(folder, src);
    return { key: path, alt, open: open(path) };
  });
  const icon = iconIn(list);
  // Some projects give their app store page as their website. One button is enough.
  if (found.site === found.store?.url) found.site = "";
  return { ...found, public: true, pictures: merge(fromReadme, picturesIn(list), open), icon: icon && { open: open(icon.path) } };
}

/** Follows a README's relative address from the README's own folder. */
export function inside(folder, src) {
  const address = decodeURIComponent(src.split(/[?#]/)[0]);
  const steps = address.startsWith("/") ? [] : folder.split("/").filter(Boolean);
  for (const step of address.split("/")) {
    if (step === "..") steps.pop();
    else if (step && step !== ".") steps.push(step);
  }
  return steps.join("/");
}

/** README pictures first, then the project's other good ones, without repeats. */
export function merge(fromReadme, others, open) {
  const all = [...fromReadme, ...others.map(({ path }) => ({ key: path, alt: "", open: open(path) }))];
  return all.filter(({ key }, index) => !isSkipped(key) && all.findIndex((other) => other.key === key) === index).slice(0, 12);
}
