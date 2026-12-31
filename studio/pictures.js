import { asItIs, drawn } from "./files.js";

/**
 * Opens a picture and redraws it at a sensible size, which also drops hidden details such as location.
 * The samples are `prepared` already, so they are used as they are.
 */
export async function preparePicture(blob, { longest = 1600, prepared = false } = {}) {
  const address = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = address;
    await image.decode();
    const width = image.naturalWidth || 1200;
    const height = image.naturalHeight || 800;
    // A picture of a whole page keeps its width, so its words stay sharp while it moves.
    const long = height / width > 2.4;
    const scale = prepared ? 1 : long ? Math.min(1, 1280 / width, 12000 / height) : Math.min(1, longest / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const { colours, clear } = lookAt(canvas);
    return { ...(prepared ? asItIs(blob, image) : drawn(canvas, 0.86, clear)), width: canvas.width, height: canvas.height, original: width, desktop: long && width >= 1280, cutout: cutOut(ctx, canvas), colours };
  } finally {
    URL.revokeObjectURL(address);
  }
}

// Clear corners mean the picture is already cut out, often with a phone drawn around it.
const cutOut = (ctx, { width, height }) => [[0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1]].every(([x, y]) => ctx.getImageData(x, y, 1, 1).data[3] < 40);

/** The strongest colours in a picture, to offer as the page's accent, and whether any of it can be seen through. */
function lookAt(canvas) {
  const tiny = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  tiny.canvas.width = tiny.canvas.height = 48;
  tiny.drawImage(canvas, 0, 0, 48, 48);
  const { data } = tiny.getImageData(0, 0, 48, 48);
  return { colours: rankColours(data), clear: data.some((value, at) => at % 4 === 3 && value < 255) };
}

/** Groups pixels by hue and returns up to three hex colours, strongest first. */
export function rankColours(data) {
  const groups = new Map();
  for (let at = 0; at < data.length; at += 4) {
    const [red, green, blue, alpha] = data.slice(at, at + 4);
    const high = Math.max(red, green, blue);
    const range = high - Math.min(red, green, blue);
    if (alpha < 200 || range < 60 || high < 70) continue;
    const turn = high === red ? (green - blue) / range : high === green ? (blue - red) / range + 2 : (red - green) / range + 4;
    const hue = Math.round(((turn * 60 + 360) % 360) / 24) % 15;
    const weight = (range / high) * (high / 255);
    const group = groups.get(hue) ?? { weight: 0, red: 0, green: 0, blue: 0 };
    group.weight += weight;
    group.red += red * weight;
    group.green += green * weight;
    group.blue += blue * weight;
    groups.set(hue, group);
  }
  return [...groups.values()]
    .sort((a, b) => b.weight - a.weight)
    .filter(({ weight }) => weight > 12)
    .slice(0, 3)
    .map(({ weight, ...sum }) => `#${["red", "green", "blue"].map((name) => Math.round(sum[name] / weight).toString(16).padStart(2, "0")).join("")}`);
}
