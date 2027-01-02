import { deviceOf, drawable, isTall, part, scene } from "./device.js";
import { glide, glideLength } from "./glide.js";
import { textOn } from "./theme.js";
import { withLength as mp4Length } from "./mp4.js";
import { withLength as webmLength } from "./webm.js";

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
export const drawCover = async (project) => (await openCover(project)).canvas;

/**
 * The same cover, with `paint` to redraw it as its screens move. It has none when nothing moves.
 * A project marked `fine` is drawn from the best copy of its device, for covers people take away.
 */
export async function openCover(project) {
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
      ctx.drawImage(await drawable(icon), edge, y - size * 0.76 - mark, 140, 140);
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
  if (!shown) return { canvas };
  const image = shown.canvas;
  const [w, h] = [image.naturalWidth ?? image.width, image.naturalHeight ?? image.height];
  if (shown.kind !== "picture") {
    // Devices run off the bottom edge, with their screens in full view.
    const room = 1000 - (top - 40);
    // Something that stands on the ground is shown whole.
    const wide = shown.kind === "computer" ? Math.min(1230, (room - 40) / shown.low) : Math.min(1500, w * 0.9, shown.kind === "standing" ? (room * w) / h : Infinity);
    return moved(canvas, shown, () => ctx.drawImage(image, (1600 - wide) / 2, top - 40, wide, (wide * h) / w));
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
  return moved(canvas, shown, () => ctx.drawImage(image, x, at, wide, high));
}

const nameOf = ({ pictures: [lead], wide, upright }) => (lead.cutout ? "" : isTall(lead) ? upright : wide);
/** The project's lead picture on one device, with nothing behind it. */
export const onDevice = (project, scale) => part(project.pictures[0], nameOf(project), project.glides, project.fine, scale);

/**
 * Only the device with the project on it, large, on the cover's colour. This is for pages that already have
 * words of their own. Without a device it is the plain screen, to put in a frame you already have.
 */
export async function openScreen(project) {
  const { pictures: [lead], fine, look, accent } = project;
  const name = nameOf(project);
  // Upright devices fill more of the picture, so they are drawn at full size.
  const shown = await onDevice(project, fine && isTall(lead) ? 1 : undefined);
  const image = shown.canvas;
  const [w, h] = [image.naturalWidth ?? image.width, image.naturalHeight ?? image.height];
  const even = (size) => Math.round(size / 2) * 2;
  const size = !name ? { width: even(Math.min(w, 1600)), height: even((Math.min(w, 1600) * h) / w) } : isTall(lead) ? { width: 1080, height: 1440 } : coverSize;
  const canvas = Object.assign(document.createElement("canvas"), size);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = name || lead.cutout ? grounds[look](accent)[0] : "#fff";
  ctx.fillRect(0, 0, size.width, size.height);
  if (!name) return moved(canvas, shown, () => ctx.drawImage(image, 0, 0, size.width, size.height));
  // The device is centred, not the picture of it, which also holds its shadow.
  const { width, body } = await deviceOf(name);
  const [left, top, right, bottom] = body.map((value) => (value / width) * w);
  const scale = Math.min((size.width * 0.84) / (right - left), (size.height * 0.84) / (bottom - top));
  const [x, y] = [size.width / 2 - ((left + right) / 2) * scale, size.height / 2 - ((top + bottom) / 2) * scale];
  return moved(canvas, shown, () => ctx.drawImage(image, x, y, w * scale, h * scale));
}

function moved(canvas, shown, lay) {
  if (!shown.paint) {
    lay();
    return { canvas };
  }
  const ctx = canvas.getContext("2d");
  const under = Object.assign(document.createElement("canvas"), { width: canvas.width, height: canvas.height });
  under.getContext("2d").drawImage(canvas, 0, 0);
  const paint = (share) => {
    shown.paint(share);
    ctx.drawImage(under, 0, 0);
    lay();
  };
  paint(0);
  return { canvas, paint };
}

/** What a film is saved as here: MP4 where the browser can, which is Chrome, Edge and Safari. */
export const filmName = () => (globalThis.MediaRecorder?.isTypeSupported("video/mp4;codecs=avc1.640028") ? "MP4" : "video");

/** Films one round of a moving cover, in real time. */
export async function filmCover(cover) {
  const types = ["video/mp4;codecs=avc1.640028", "video/webm;codecs=vp9", "video/webm", "video/mp4"].filter((name) => MediaRecorder.isTypeSupported(name));
  for (const type of types) {
    const film = await record(cover, type).catch(() => null);
    if (film) return film;
  }
  throw new Error("This browser cannot film");
}

async function record({ canvas, paint }, type) {
  const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 5_000_000 });
  const parts = [];
  recorder.addEventListener("dataavailable", ({ data }) => data.size && parts.push(data));
  const finished = new Promise((done, fail) => {
    recorder.addEventListener("stop", done);
    recorder.addEventListener("error", ({ error }) => fail(error));
  });
  paint(0);
  recorder.start(500);
  const began = performance.now();
  await new Promise((done) => {
    const step = () => {
      const seconds = (performance.now() - began) / 1000;
      if (seconds >= glideLength) return done();
      paint(glide(seconds));
      requestAnimationFrame(step);
    };
    step();
  });
  recorder.stop();
  await finished;
  // Some browsers say they can film in a format, then give nothing back.
  if (parts.reduce((sum, { size }) => sum + size, 0) < 10_000) return null;
  const film = new Blob(parts, { type: type.split(";")[0] });
  const mp4 = film.type === "video/mp4";
  const bytes = new Uint8Array(await film.arrayBuffer());
  return { file: new Blob([(mp4 ? mp4Length : webmLength)(bytes)], { type: film.type }), ending: mp4 ? ".mp4" : ".webm" };
}
