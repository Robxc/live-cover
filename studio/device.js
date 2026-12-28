// Puts a picture on the screen of a laptop or phone that was modelled and lit in Blender.

const folder = new URL("../devices/", import.meta.url);

/** The phones to use, so a group turns inwards. */
export const phonesFor = (count) => [["phone"], ["phone-left", "phone-right"]][count - 1] ?? ["phone-left", "phone", "phone-right"];

/**
 * How a picture sits on a screen, as shares of the screen. Close shapes fill it. Long pages show
 * their top. Anything wider is shown whole, with its own edges carried on above and below.
 */
export function fitScreen(shape, screen) {
  if (shape <= screen * 1.15) {
    const width = Math.max(1, shape / screen);
    return { x: (1 - width) / 2, y: 0, width, height: (width * screen) / shape };
  }
  const height = screen / shape;
  return { x: 0, y: (1 - height) / 2, width: 1, height };
}

/** The 3×3 sum that turns a place in the photo into a place on the screen, from 0 to 1. */
export function flatten([[ax, ay], [bx, by], [cx, cy], [dx, dy]]) {
  const px = ax - bx + cx - dx;
  const py = ay - by + cy - dy;
  const ex = bx - cx, ey = by - cy, fx = dx - cx, fy = dy - cy;
  const under = ex * fy - fx * ey;
  const g = (px * fy - fx * py) / under;
  const h = (ex * py - px * ey) / under;
  const [a, b, c, d, e, f] = [bx - ax + g * bx, dx - ax + h * dx, ax, by - ay + g * by, dy - ay + h * dy, ay];
  return [e - f * h, c * h - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d];
}

const toLight = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const toByte = Uint8ClampedArray.from({ length: 4097 }, (_, i) => Math.round(255 * (i / 4096 <= 0.0031308 ? (i / 4096) * 12.92 : 1.055 * (i / 4096) ** (1 / 2.4) - 0.055)));

const surface = (width, height) => Object.assign(document.createElement("canvas"), { width: Math.round(width), height: Math.round(height) });
export async function openImage(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}
const pixels = (image, width, height) => {
  const ctx = surface(width, height).getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  return ctx.getImageData(0, 0, width, height);
};

const opened = new Map();
function openDevice(name) {
  if (!opened.has(name)) {
    const load = async () => {
      const list = await fetch(new URL("devices.json", folder)).then((response) => response.json());
      const spec = list[name];
      const [photo, screen] = await Promise.all([openImage(new URL(`${name}.webp`, folder).href), openImage(new URL(`${name}-screen.webp`, folder).href)]);
      return { ...spec, photo: pixels(photo, spec.width, spec.height), screen: pixels(screen, spec.width, spec.height).data };
    };
    // A failed load is forgotten, so it can be tried again.
    opened.set(name, load().catch((error) => { opened.delete(name); throw error; }));
  }
  return opened.get(name);
}

/** Returns the device showing the picture, as a canvas with a clear background and a real shadow. */
async function mount(picture, name) {
  const [device, image] = await Promise.all([openDevice(name), openImage(picture.src)]);
  const { width, height, ratio, corners, photo, screen } = device;
  const far = ([a, b], [c, d]) => Math.hypot(a - c, b - d);
  const W = Math.round(Math.max(far(corners[0], corners[1]), far(corners[3], corners[2])));
  const H = Math.round(W / ratio);

  const flat = surface(W, H).getContext("2d", { willReadFrequently: true });
  flat.imageSmoothingQuality = "high";
  const fit = fitScreen(image.naturalWidth / image.naturalHeight, ratio);
  const [x, y, w, h] = [fit.x * W, fit.y * H, fit.width * W, fit.height * H];
  flat.fillStyle = "#fff";
  flat.fillRect(0, 0, W, H);
  if (y > 0) {
    flat.drawImage(image, 0, 0, image.naturalWidth, 1, x, 0, w, y + 1);
    flat.drawImage(image, 0, image.naturalHeight - 1, image.naturalWidth, 1, x, y + h - 1, w, H - y - h + 1);
  }
  flat.drawImage(image, x, y, w, h);
  const art = flat.getImageData(0, 0, W, H).data;

  const canvas = surface(width, height);
  const ctx = canvas.getContext("2d");
  const out = new ImageData(new Uint8ClampedArray(photo.data), width, height);
  const m = flatten(corners);
  const xs = corners.map(([a]) => a), ys = corners.map(([, b]) => b);
  for (let row = Math.max(0, Math.floor(Math.min(...ys)) - 2); row < Math.min(height, Math.max(...ys) + 2); row += 1)
    for (let col = Math.max(0, Math.floor(Math.min(...xs)) - 2); col < Math.min(width, Math.max(...xs) + 2); col += 1) {
      const at = (row * width + col) * 4;
      const lit = screen[at] / 255;
      if (!lit) continue;
      const [cx, cy] = [col + 0.5, row + 0.5];
      const z = m[6] * cx + m[7] * cy + m[8];
      const u = Math.min(W - 1.001, Math.max(0, ((m[0] * cx + m[1] * cy + m[2]) / z) * W - 0.5));
      const v = Math.min(H - 1.001, Math.max(0, ((m[3] * cx + m[4] * cy + m[5]) / z) * H - 0.5));
      const [left, top] = [Math.floor(u), Math.floor(v)];
      const [s, t] = [u - left, v - top];
      const from = (top * W + left) * 4;
      for (let c = 0; c < 3; c += 1) {
        const light = (toLight[art[from + c]] * (1 - s) + toLight[art[from + 4 + c]] * s) * (1 - t) + (toLight[art[from + W * 4 + c]] * (1 - s) + toLight[art[from + W * 4 + 4 + c]] * s) * t;
        // The screen's own light, on top of a little of what the glass reflects.
        out.data[at + c] = toByte[Math.min(4096, Math.round((toLight[photo.data[at + c]] * (1 - 0.7 * lit) + light * lit * 0.98) * 4096))];
      }
    }
  ctx.putImageData(out, 0, 0);
  return canvas;
}

/** Like mount, but remembers the result with the picture. */
export function mounted(picture, name) {
  picture.mounts ??= {};
  picture.mounts[name] ??= mount(picture, name).then((canvas) => ({ canvas, src: canvas.toDataURL("image/webp", 0.88), width: canvas.width, height: canvas.height }));
  return picture.mounts[name];
}

export const isTall = ({ width, height }) => height / width >= 1.6;

/** The project's lead picture on its device, or up to three phones side by side. Null with no pictures. */
export async function scene({ pictures, laptop, phones }) {
  const lead = pictures[0];
  if (!lead) return null;
  if (!isTall(lead)) return laptop ? { kind: "laptop", canvas: (await mounted(lead, "laptop")).canvas } : { kind: "picture", canvas: await openImage(lead.src) };
  const shown = pictures.filter(isTall).slice(0, 3);
  const names = phonesFor(shown.length);
  const parts = await Promise.all(shown.map((picture, index) => (phones && !picture.cutout ? mounted(picture, names[index]).then(({ canvas }) => canvas) : openImage(picture.src))));
  const each = 800;
  const step = 700;
  const heights = parts.map((part) => ((part.naturalHeight ?? part.height) / (part.naturalWidth ?? part.width)) * each);
  const drop = parts.length === 3 ? 90 : 0;
  const canvas = surface(each + step * (parts.length - 1), Math.max(...heights) + drop);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  // The middle phone goes on last, so it lies in front.
  for (const index of parts.length === 3 ? [0, 2, 1] : parts.keys()) ctx.drawImage(parts[index], index * step, index === 1 ? drop : 0, each, heights[index]);
  return { kind: "phones", canvas };
}
