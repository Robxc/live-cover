// Pictures a whole public website from top to bottom. Only the website's address is sent, never
// anything from a folder.

import { ReadError } from "./github.js";
import { plain, tidyName } from "./read.js";

// The small program in cloudflare/pictures.js.
const service = "https://live-cover-pictures.iamjohn-roberts12.workers.dev";
// It takes one picture every 10 seconds, for everyone together, and says so when it needs longer.
const turn = 11;

/** Addresses only the owner can open are never sent. */
export function canPicture(address) {
  try {
    const { protocol, hostname, username, port } = new URL(address);
    return /^https?:$/.test(protocol) && !username && !port && /\.[a-z][a-z\d-]+$/i.test(hostname) && !/(^|\.)(localhost|local|test|internal|lan|home|example|invalid)$/i.test(hostname);
  } catch {
    return false;
  }
}

/**
 * Returns the picture, the name and description the website gives itself, and whether it lets other
 * sites show it. The size is one of those in cloudflare/pictures.js, for the device it will be shown on.
 */
export async function pictureSite(address, size = "computer") {
  if (!canPicture(address)) throw new Error("not public");
  const { origin, pathname } = new URL(address);
  // Anything after "?" or "#" can hold private values, so it is left off.
  const ask = () => fetch(`${service}?size=${size}`, { method: "POST", body: origin + pathname, signal: AbortSignal.timeout(60_000), referrerPolicy: "no-referrer" });
  let response = await ask();
  if (response.status === 429) {
    await new Promise((done) => setTimeout(done, 1000 * Math.min(Number(response.headers.get("Retry-After")) || turn, 30)));
    response = await ask();
  }
  if (!response.ok) throw new Error(response.status === 429 ? "limit" : "failed");
  const { title, description, picture, frames = null, size: got = "computer" } = await response.json();
  if (got !== size || !/^data:image\/(webp|png|jpeg);base64,/.test(picture)) throw new Error("failed");
  return { title, description, frames, picture: await (await fetch(picture)).blob() };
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
  return { kind: "website", title, tagline: plain(found.description ?? "").slice(0, 240), about: "", highlights: [], tools: [], languages: [], site: address, store: null, code: "", owner: "", licence: "", updated: "", icon: null, frames: found.frames, pictures: [{ site: address, size: "computer", alt: `The ${title} website`, desktop: true, open: async () => found.picture }] };
}
