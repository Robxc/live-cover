// Pictures a whole public website from top to bottom. Only the website's address is sent, never
// anything from a folder.

import { ReadError } from "./github.js";
import { plain, tidyName } from "./read.js";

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

/** Returns the picture, and the name and description the website gives itself. */
export async function pictureSite(address) {
  if (!canPicture(address)) throw new Error("not public");
  const { origin, pathname } = new URL(address);
  // Anything after "?" or "#" can hold private values, so it is left off.
  const site = origin + pathname;
  const get = async (url, options) => {
    const response = await fetch(url, { ...options, signal: AbortSignal.timeout(60_000), referrerPolicy: "no-referrer" });
    if (!response.ok) throw new Error(response.status === 429 ? "limit" : "failed");
    return response;
  };
  if (own) {
    const { title, description, picture } = await (await get(own, { method: "POST", body: site })).json();
    if (!/^data:image\/(webp|png|jpeg);base64,/.test(picture)) throw new Error("failed");
    return { title, description, picture: await (await fetch(picture)).blob() };
  }
  const query = new URLSearchParams({ url: site, screenshot: "true", "screenshot.fullPage": "true", meta: "true", "viewport.width": "1440", "viewport.height": "900", "viewport.deviceScaleFactor": "1" });
  const { data, statusCode } = await (await get(`https://api.microlink.io/?${query}`)).json();
  // The website's own "not found" page is not worth a picture.
  if (statusCode >= 400) throw new Error("failed");
  const found = new URL(data.screenshot.url);
  if (found.protocol !== "https:" || !/(^|\.)microlink\.io$/.test(found.hostname)) throw new Error("failed");
  return { title: data.title, description: data.description, picture: await (await get(found)).blob() };
}

/** A website's address, with or without "https://" in front. Empty when it is not one. */
export function parseSite(text) {
  const words = text.trim();
  if (!words || /\s/.test(words)) return "";
  const address = /^[a-z][\w+.-]*:\/\//i.test(words) ? words : `https://${words}`;
  return canPicture(address) ? new URL(address).href : "";
}

/** The name in front of a slogan, or the address when there is none short enough. */
export function siteName(title, address) {
  const name = plain(title ?? "").split(/\s+[-–—|·:•]\s+|:\s/)[0];
  return name && name.length <= 40 ? name : tidyName(new URL(address).hostname.replace(/^www\./, "").split(".")[0]);
}

/** Starts a project from nothing but its live website. */
export async function readSite(address) {
  let found;
  try {
    found = await pictureSite(address);
  } catch ({ message }) {
    throw new ReadError(message === "limit" ? "That is as many websites as can be pictured for now. Try again later, or use a GitHub link or a folder." : "That website could not be opened. Check the link. If it needs a sign-in, use a GitHub link or a folder instead.");
  }
  const title = siteName(found.title, address);
  return { kind: "website", title, tagline: plain(found.description ?? "").slice(0, 240), about: "", highlights: [], tools: [], languages: [], site: address, store: null, code: "", owner: "", licence: "", updated: "", icon: null, pictures: [{ alt: `The ${title} website`, desktop: true, open: async () => found.picture }] };
}
