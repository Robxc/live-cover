// Pictures a whole public website from top to bottom. Only the website's address is sent, never
// anything from a folder.

// The tool's own service, kept in cloudflare/pictures.js. While this is empty, Microlink's free one stands in.
const own = "";

/** Addresses only the owner can open are never sent. */
export function canPicture(address) {
  try {
    const { protocol, hostname, username, port } = new URL(address);
    return /^https?:$/.test(protocol) && !username && !port && /\.[a-z][a-z\d-]+$/i.test(hostname) && !/(^|\.)(localhost|local|test|internal|lan|home|example|invalid)$/i.test(hostname);
  } catch {
    return false;
  }
}

export async function pictureSite(address) {
  if (!canPicture(address)) throw new Error("not public");
  const { origin, pathname } = new URL(address);
  // Anything after "?" or "#" can hold private values, so it is left off.
  if (own) {
    const answer = await fetch(own, { method: "POST", body: origin + pathname, signal: AbortSignal.timeout(60_000), referrerPolicy: "no-referrer" });
    if (!answer.ok) throw new Error(answer.status === 429 ? "limit" : "failed");
    return answer.blob();
  }
  const query = new URLSearchParams({ url: origin + pathname, screenshot: "true", "screenshot.fullPage": "true", meta: "false", "viewport.width": "1440", "viewport.height": "900", "viewport.deviceScaleFactor": "1" });
  const response = await fetch(`https://api.microlink.io/?${query}`, { signal: AbortSignal.timeout(60_000), referrerPolicy: "no-referrer" });
  if (!response.ok) throw new Error(response.status === 429 ? "limit" : "failed");
  const found = new URL((await response.json()).data.screenshot.url);
  if (found.protocol !== "https:" || !/(^|\.)microlink\.io$/.test(found.hostname)) throw new Error("failed");
  const picture = await fetch(found, { signal: AbortSignal.timeout(60_000), referrerPolicy: "no-referrer" });
  if (!picture.ok) throw new Error("failed");
  return picture.blob();
}
