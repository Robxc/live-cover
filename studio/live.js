// What the page in screen/ may show: a secure public website, on a device it knows.
import { screens, sizeFor } from "./device.js";
import { canPicture } from "./site.js";

const widths = { computer: 1440, tablet: 1180, "tablet-upright": 820, phone: 390 };

/** The device, the website and how wide the website is laid out. Null when the address is not usable. */
export function viewOf(query) {
  const [on, site] = [query.get("on") || "laptop", query.get("site") ?? ""];
  if (!Object.hasOwn(screens, on) || !site.startsWith("https://") || !canPicture(site)) return null;
  // Old screens are small, so a whole computer page on them could not be read.
  return { on, site: new URL(site).href, width: /^old-/.test(on) ? 1024 : widths[sizeFor(on)] };
}
