// Gives every project something to scroll through, made from what was found in it.
import { wrap } from "./cover.js";
import { drawable, fitScreen, isTall, sizeOf } from "./device.js";
import { drawn, idOf } from "./files.js";
import { travel } from "./glide.js";
import { textOn, visibleOn } from "./theme.js";

const sizes = { laptop: { width: 1280, height: 800, pad: 96, unit: 1 }, phone: { width: 640, height: 1387, pad: 52, unit: 0.86 } };
const most = 5;

const surface = (width, height) => Object.assign(document.createElement("canvas"), { width, height: Math.round(height) });

/** The project's own words, laid out as the sections of a page. */
function wordPages(project, size, hero) {
  const { title, tagline, about, highlights, tools, accent, icon, facts, links } = project;
  const { width, height, pad, unit } = size;
  const room = width - pad * 2;
  const pages = [];
  const page = (ground, ink) => {
    // Drawn tall, then cut to what it used, but never shorter than a screen.
    const canvas = surface(width, height * 2.5);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    let y = pad * 1.3;
    const write = (text, points, { weight = 400, stretch = "normal", line = 1.4, lines = 9, color = ink, gap = 0 } = {}) => {
      const px = Math.round(points * unit);
      ctx.font = `${weight} ${stretch} ${px}px Archivo, sans-serif`;
      ctx.letterSpacing = weight > 700 ? `${-0.02 * px}px` : "0px";
      ctx.fillStyle = color;
      ctx.textBaseline = "alphabetic";
      for (const part of wrap(text, (words) => ctx.measureText(words).width <= room, lines)) {
        ctx.fillText(part, pad, y + px * 0.8);
        y += px * line;
      }
      y += gap * unit;
    };
    const rule = (color) => { ctx.fillStyle = color; ctx.fillRect(pad, y, room, 3); y += 26 * unit; };
    const end = (least = height) => pages.push({ canvas, high: Math.min(canvas.height, Math.max(least, y + pad)) });
    return { ctx, write, rule, end, down: (by) => { y += by; }, get y() { return y; } };
  };

  if (hero) {
    const ink = textOn(accent);
    const first = page(accent, ink);
    if (hero.icon) {
      first.ctx.save();
      first.ctx.beginPath();
      first.ctx.roundRect(pad, first.y, 104, 104, 24);
      first.ctx.clip();
      first.ctx.drawImage(hero.icon, pad, first.y, 104, 104);
      first.ctx.restore();
      first.down(150);
    } else first.down(height * 0.12);
    const longest = Math.max(...title.split(/\s+/).map((word) => word.length), 7);
    first.write(title, Math.min(132, room / unit / (longest * 0.68)), { weight: 850, stretch: "expanded", line: 1.02, lines: 4, gap: 30 });
    first.write(tagline, 36, { lines: 4 });
    first.end();
  }
  if (highlights.length) {
    const what = page("#ffffff", "#16181a");
    what.write("What it does", 58, { weight: 850, stretch: "expanded", gap: 34 });
    for (const point of highlights.slice(0, 6)) {
      what.rule(visibleOn(accent, "#ffffff"));
      what.write(point, 30, { lines: 3, gap: 22 });
    }
    what.end();
  }
  const words = about.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean).slice(0, 3);
  if (words.length) {
    const more = page("#f1f3f4", "#16181a");
    more.write("About", 58, { weight: 850, stretch: "expanded", gap: 30 });
    for (const part of words) more.write(part, 30, { line: 1.5, lines: 8, gap: 26 });
    more.end();
  }
  const last = page("#111416", "#f3f5f6");
  if (tools.length) {
    last.write("Made with", 58, { weight: 850, stretch: "expanded", gap: 34 });
    last.write(tools.slice(0, 10).join(", "), 44, { weight: 650, lines: 5, gap: 30 });
  } else {
    last.write(title, 58, { weight: 850, stretch: "expanded", lines: 2, gap: 26 });
    for (const { label, value } of facts.filter(({ value }) => value)) last.write(`${label}: ${value}`, 32, { gap: 10 });
  }
  if (links[0]) last.write(links[0].url.replace(/^https?:\/\/(www\.)?|\/$/g, ""), 30, { lines: 1, color: "#adb5ba" });
  last.end();
  return pages;
}

const kept = new Map();
/** One tall picture from a project's screens, or from its words where there are not enough. */
async function join(pictures, project, kind) {
  const { title, tagline, about, highlights, tools, accent, icon, facts, links } = project;
  const wordy = pictures.length < 2;
  const key = JSON.stringify([kind, pictures.map(idOf), wordy && [title, tagline, about, highlights, tools, accent, icon && idOf(icon), facts, links]]);
  if (!kept.has(key)) {
    const make = async () => {
      const size = sizes[kind];
      const { width, height } = size;
      await Promise.all([400, 650, 850].map((weight) => document.fonts.load(`${weight} 40px Archivo`)));
      const pages = await Promise.all(
        pictures.slice(0, most).map(async (picture) => {
          const image = await drawable(picture);
          const [imageWidth, imageHeight] = sizeOf(image);
          const fit = fitScreen(imageWidth / imageHeight, width / height);
          const high = Math.max(height, Math.min(height * 1.25, fit.height * height));
          const canvas = surface(width, high);
          const ctx = canvas.getContext("2d");
          ctx.imageSmoothingQuality = "high";
          const [x, y, w, h] = [fit.x * width, Math.max(0, fit.y * height), fit.width * width, fit.height * height];
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, width, high);
          if (y > 0) {
            // A wide picture is shown whole, with its own edges carried on.
            ctx.drawImage(image, 0, 0, imageWidth, 1, x, 0, w, y + 1);
            ctx.drawImage(image, 0, imageHeight - 1, imageWidth, 1, x, y + h - 1, w, high - y - h + 1);
          }
          ctx.drawImage(image, x, y, w, h);
          return { canvas, high };
        }),
      );
      if (wordy) pages.push(...wordPages(project, size, !pictures.length && { icon: icon && (await drawable(icon)) }));
      const whole = surface(width, pages.reduce((sum, { high }) => sum + Math.round(high), 0));
      const ctx = whole.getContext("2d");
      let y = 0;
      for (const { canvas, high } of pages) {
        ctx.drawImage(canvas, 0, 0, width, Math.round(high), 0, y, width, Math.round(high));
        y += Math.round(high);
      }
      return { ...drawn(whole, 0.88), width: whole.width, height: whole.height, desktop: kind === "laptop", cutout: false, mounts: {}, moves: {} };
    };
    // Words change with every letter typed, so only a few are remembered.
    if (kept.size > 11) kept.delete(kept.keys().next().value);
    kept.set(key, make().catch((error) => { kept.delete(key); throw error; }));
  }
  return kept.get(key);
}

/**
 * Swaps the lead pictures for ones that scroll. A picture that is already tall enough is left as it is,
 * and so is one that is cut out or not on a device.
 */
export async function withRoll(project) {
  const { pictures, wide: computer, upright, standing, glides, title } = project;
  const lead = pictures[0];
  // Computer screens on something upright are always joined, because one alone would leave it nearly empty.
  if (!glides && !(standing && lead && !isTall(lead))) return project;
  const tall = pictures.filter((picture) => isTall(picture) && !picture.cutout);
  if (!lead) return computer || upright ? { ...project, pictures: [{ ...(await join([], project, standing ? "phone" : "laptop")), alt: `${title}, page by page` }] } : project;
  if (!isTall(lead)) {
    if (!(standing ? upright : computer) || lead.cutout || (!standing && travel(lead.width / lead.height, 1.6))) return project;
    const wide = pictures.filter((picture) => !isTall(picture) && !picture.cutout && picture.height / picture.width < 1.6);
    return { ...project, pictures: [{ ...(await join(wide, project, "laptop")), alt: lead.alt, desktop: !standing }, ...pictures.slice(1)] };
  }
  if (!upright) return project;
  const leads = pictures.filter(isTall).slice(0, 3);
  const flat = tall.filter((picture) => !travel(picture.width / picture.height, 0.46154));
  const rolled = new Map(
    await Promise.all(
      leads.filter((picture) => flat.includes(picture)).map(async (picture) => {
        // Each phone starts on its own screen and carries on with the next ones.
        const from = flat.indexOf(picture);
        return [picture, { ...(await join([...flat.slice(from), ...flat.slice(0, from)], project, "phone")), alt: picture.alt }];
      }),
    ),
  );
  return { ...project, pictures: pictures.map((picture) => rolled.get(picture) ?? picture) };
}
