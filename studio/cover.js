import { openImage, scene } from "./device.js";
import { textOn } from "./theme.js";

export const coverSize = { width: 1600, height: 1000 };

/** Splits words into lines that fit, ending with "…" when there is no room left. */
export function wrap(text, fits, most) {
  const lines = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && fits(longer)) lines[lines.length - 1] = longer;
    else if (!lines.length || lines.length < most) lines.push(word);
    else {
      let last = lines.at(-1);
      while (last.includes(" ") && !fits(`${last}…`)) last = last.slice(0, last.lastIndexOf(" "));
      lines[lines.length - 1] = `${last}…`;
      break;
    }
  }
  return lines;
}

const grounds = {
  colour: (accent) => [accent, textOn(accent)],
  light: () => ["#f1f3f4", "#16181a"],
  dark: () => ["#0f1113", "#f3f5f6"],
};

/**
 * Draws a cover picture for a portfolio card: the name, then the project's own screens.
 * A project with no pictures gets its name and description, large.
 */
export async function drawCover(project) {
  const { title, tagline, icon, look, accent } = project;
  const [shown] = await Promise.all([scene(project), document.fonts.load("850 100px Archivo")]);
  const canvas = Object.assign(document.createElement("canvas"), coverSize);
  const ctx = canvas.getContext("2d");
  const [ground, ink] = grounds[look](accent);
  const edge = 100;
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, 1600, 1000);
  ctx.textBaseline = "alphabetic";
  ctx.imageSmoothingQuality = "high";

  // Sets the name as large as its space allows.
  const [widest, most, largest] = shown ? [1400, 1, 120] : [1400, 3, 210];
  const face = (size) => `850 expanded ${size}px Archivo, sans-serif`;
  const width = (text) => ctx.measureText(text).width;
  let size = largest + 4;
  let lines;
  do {
    size -= 4;
    ctx.font = face(size);
    ctx.letterSpacing = `${-0.03 * size}px`;
    lines = wrap(title, (text) => width(text) <= widest, 9);
  } while (size > 52 && (lines.length > most || lines.some((line) => width(line) > widest)));
  lines = wrap(title, (text) => width(text) <= widest, most);

  ctx.fillStyle = ink;
  let y;
  if (shown) y = 84 + size * 0.76;
  else {
    const mark = icon ? 190 : 0;
    y = (1000 - (mark + lines.length * size + (tagline ? 190 : 0))) / 2 + mark + size * 0.76;
    if (icon) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(edge, y - size * 0.76 - mark, 140, 140, 32);
      ctx.clip();
      ctx.drawImage(await openImage(icon.src), edge, y - size * 0.76 - mark, 140, 140);
      ctx.restore();
    }
  }
  for (const line of lines) {
    ctx.fillText(line, edge, y);
    y += size;
  }
  y -= size;

  const small = shown ? 36 : 48;
  ctx.font = `450 ${small}px Archivo, sans-serif`;
  ctx.letterSpacing = "0px";
  y += shown ? 12 : 44;
  for (const line of wrap(tagline, (text) => width(text) <= (shown ? 1400 : 1200), shown ? 1 : 2)) {
    y += small * (line && shown ? 1.75 : 1.5);
    ctx.fillText(line, edge, y);
  }

  const top = Math.max(y + 64, 280);
  if (!shown) return canvas;
  const image = shown.canvas;
  const [w, h] = [image.naturalWidth ?? image.width, image.naturalHeight ?? image.height];
  if (shown.kind !== "picture") {
    // Devices run off the bottom edge, with their screens in full view.
    const wide = shown.kind === "laptop" ? 1230 : Math.min(1500, w * 0.72);
    ctx.drawImage(image, (1600 - wide) / 2, top - 40, wide, (wide * h) / w);
    return canvas;
  }
  // A small picture is kept near its own size, so it stays sharp.
  const wide = Math.min(1400, w * 1.6);
  const high = (wide * h) / w;
  const x = (1600 - wide) / 2;
  const at = high < 940 - top ? top + (940 - top - high) / 2 : top;
  const shape = () => {
    ctx.beginPath();
    ctx.roundRect(x, at, wide, high, 18);
  };
  ctx.save();
  ctx.shadowColor = "rgb(0 0 0 / 0.35)";
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = "#fff";
  shape();
  ctx.fill();
  ctx.restore();
  shape();
  ctx.clip();
  ctx.drawImage(image, x, at, wide, high);
  return canvas;
}
