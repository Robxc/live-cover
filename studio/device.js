// Puts a picture on the screen of a laptop or phone that was modelled and lit in Blender.

import { asItIs, drawn, once } from "./files.js";
import { travel } from "./glide.js";

const folder = new URL("../devices/", import.meta.url);

/** Everything a project can be shown on. Upright ones suit phone screens. The rest suit computer screens. */
export const screens = {
  laptop: { label: "Laptop" },
  "laptop-dark": { label: "Dark laptop" },
  monitor: { label: "Monitor" },
  tablet: { label: "Tablet" },
  "tablet-upright": { label: "Tablet, upright", upright: true },
  phone: { label: "Phone", upright: true },
  slab: { label: "Android phone", upright: true },
  "old-computer": { label: "1980s computer" },
  "old-tv": { label: "1970s TV" },
  billboard: { label: "Billboard" },
  street: { label: "Street screen", upright: true },
  banner: { label: "Roll-up banner", upright: true },
};

/** The size a website is pictured at for a device. See cloudflare/pictures.js. */
export const sizeFor = (name) => (/^tablet/.test(name) ? name : screens[name]?.upright ? "phone" : "computer");

/** One name for each picture. Phones in a group turn inwards. */
export function phonesFor(count, name = "phone") {
  if (name !== "phone" && name !== "slab") return Array(count).fill(name);
  return [[""], ["-left", "-right"]][count - 1]?.map((side) => name + side) ?? [`${name}-left`, name, `${name}-right`];
}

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

/** The sums that turn a place on the screen, from 0 to 1, into a place in the photo. */
function tilt([[ax, ay], [bx, by], [cx, cy], [dx, dy]]) {
  const px = ax - bx + cx - dx;
  const py = ay - by + cy - dy;
  const ex = bx - cx, ey = by - cy, fx = dx - cx, fy = dy - cy;
  const under = ex * fy - fx * ey;
  const g = (px * fy - fx * py) / under;
  const h = (ex * py - px * ey) / under;
  return [bx - ax + g * bx, dx - ax + h * dx, ax, by - ay + g * by, dy - ay + h * dy, ay, g, h];
}

/** The 3×3 sum that turns a place in the photo into a place on the screen, from 0 to 1. */
export function flatten(corners) {
  const [a, b, c, d, e, f, g, h] = tilt(corners);
  return [e - f * h, c * h - b, b * f - c * e, f * g - d, a - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d];
}

/**
 * The style that lays a flat box over the screen at any size. Only its lengths depend on the
 * size, and those are shares of the photo's width.
 */
export function layOver({ width, ratio, corners, round = 0 }) {
  const [a, b, c, d, e, f, g, h] = tilt(corners.map(([x, y]) => [x / width, y / width]));
  const wide = Math.max(corners[1][0] - corners[0][0], corners[2][0] - corners[3][0]) / width;
  const high = wide / ratio;
  const deep = 2;
  const [gx, hy] = [g / wide, h / high];
  const n = (value) => Number(value.toFixed(5));
  const cqw = (value) => `${n(value * 100)}cqw`;
  const flat = [a / wide - c * gx, d / wide - f * gx, -deep * gx, 0, b / high - c * hy, e / high - f * hy, -deep * hy, 0, 0, 0, 1, 0, 0, 0, 0, 1].map(n);
  return `width:${cqw(wide)};height:${cqw(high)};border-radius:${cqw(round * wide)};transform:translate(${cqw(c)},${cqw(f)}) perspective(${cqw(deep)}) matrix3d(${flat})`;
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
/** What to draw a picture from. One from a kept preview is opened from its file. */
export const drawable = async (picture) => picture.pixels ?? openImage(picture.src);
export const sizeOf = (image) => [image.naturalWidth ?? image.width, image.naturalHeight ?? image.height];
const pixels = (image, width, height) => {
  const ctx = surface(width, height).getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  return ctx.getImageData(0, 0, width, height);
};

const fetched = async (file) => {
  const response = await fetch(new URL(file, folder));
  if (!response.ok) throw new Error(`${file} could not be opened`);
  return response;
};
const specs = once(async () => (await fetched("devices.json")).json());

/** A device's own measures. */
export const deviceOf = async (name) => (await specs())[name];

const opened = new Map();
function openDevice(name) {
  if (!opened.has(name)) {
    const load = async () => {
      const [list, photo, screen] = await Promise.all([specs(), openImage(new URL(`${name}.webp`, folder).href), openImage(new URL(`${name}-screen.webp`, folder).href)]);
      const spec = list[name];
      return { ...spec, photo: pixels(photo, spec.width, spec.height), screen: pixels(screen, spec.width, spec.height).data };
    };
    // A failed load is forgotten, so it can be tried again.
    opened.set(name, load().catch((error) => { opened.delete(name); throw error; }));
  }
  return opened.get(name);
}

/** Returns the device showing the picture, as a canvas with a clear background and a real shadow. */
async function mount(picture, name) {
  const [device, image] = await Promise.all([openDevice(name), drawable(picture)]);
  const [imageWidth, imageHeight] = sizeOf(image);
  const { width, height, ratio, corners, photo, screen } = device;
  const far = ([a, b], [c, d]) => Math.hypot(a - c, b - d);
  const W = Math.round(Math.max(far(corners[0], corners[1]), far(corners[3], corners[2])));
  const H = Math.round(W / ratio);

  const flat = surface(W, H).getContext("2d", { willReadFrequently: true });
  flat.imageSmoothingQuality = "high";
  const fit = fitScreen(imageWidth / imageHeight, ratio);
  const [x, y, w, h] = [fit.x * W, fit.y * H, fit.width * W, fit.height * H];
  flat.fillStyle = "#fff";
  flat.fillRect(0, 0, W, H);
  if (y > 0) {
    flat.drawImage(image, 0, 0, imageWidth, 1, x, 0, w, y + 1);
    flat.drawImage(image, 0, imageHeight - 1, imageWidth, 1, x, y + h - 1, w, H - y - h + 1);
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
  picture.mounts[name] ??= mount(picture, name).then((canvas) => ({ ...drawn(canvas, 0.88, true), width: canvas.width, height: canvas.height }));
  return picture.mounts[name];
}

/** A picture for a phone. A full-page picture of a website on a computer is tall too, but belongs on a laptop. */
export const isTall = ({ width, height, desktop }) => !desktop && height / width >= 1.6;
export const isLong = ({ width, height }) => height / width > 2.4;

/** The device with a clear screen, to lie over a picture that moves. What the glass reflects stays on it. */
const cuts = new Map();
export function cutOf(name) {
  if (!cuts.has(name)) {
    const cut = async () => {
      const { width, height, photo, screen } = await openDevice(name);
      const out = new ImageData(new Uint8ClampedArray(photo.data), width, height);
      for (let at = 0; at < out.data.length; at += 4) if (screen[at]) out.data[at + 3] *= 1 - (0.95 * screen[at]) / 255;
      const canvas = surface(width, height);
      canvas.getContext("2d").putImageData(out, 0, 0);
      return { ...drawn(canvas, 0.88, true), width, height };
    };
    cuts.set(name, cut().catch((error) => { cuts.delete(name); throw error; }));
  }
  return cuts.get(name);
}
/** The same, from a file made beforehand with devices/frames.html. Without that file it is cut out here. */
const frames = new Map();
function frameOf(name) {
  if (!frames.has(name)) {
    const load = async () => {
      const [list, blob] = await Promise.all([specs(), fetched(`${name}-frame.webp`).then((response) => response.blob())]);
      const image = await openImage(URL.createObjectURL(blob));
      return { ...asItIs(blob, image), width: list[name].width, height: list[name].height };
    };
    frames.set(name, load().catch(() => cutOf(name)).catch((error) => { frames.delete(name); throw error; }));
  }
  return frames.get(name);
}
/** Starts fetching devices that are about to be needed. */
export function expect(names = []) {
  for (const load of [specs, ...names.map((name) => () => frameOf(name))]) load().catch(() => {});
}

/**
 * A tall picture that moves through its screen, or null when it fits. With no device name it
 * moves inside a plain box of the same shape.
 */
export async function moving(picture, name) {
  const device = name && { ...(await specs())[name] };
  const phone = isTall(picture);
  const ratio = device ? device.ratio : phone ? 0.46154 : 1.6;
  const further = travel(picture.width / picture.height, ratio);
  if (!further || picture.cutout) return null;
  picture.moves ??= {};
  picture.moves[name || "plain"] ??= (async () => {
    const [image, frame] = await Promise.all([drawable(picture), device ? frameOf(name) : null]);
    const width = Math.min(phone && name !== "tablet-upright" ? 640 : 1280, picture.width);
    const strip = surface(width, (width / ratio) * (1 + further));
    const ctx = strip.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, width, (width * picture.height) / picture.width);
    // The glass behind it is white, so anything clear in the picture is too.
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, strip.width, strip.height);
    return { ...drawn(strip, 0.84), strip, ratio, further, frame, style: device ? layOver(device) : "", device };
  })();
  return picture.moves[name || "plain"];
}

// Moving devices are drawn near the size a cover shows them, which keeps the movement smooth.
const detail = 0.7;

/** Draws a strip onto a tilted screen with the graphics card. Null where that is not possible. */
let painter;
function openPainter() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram();
  const add = (kind, code) => { const shader = gl.createShader(kind); gl.shaderSource(shader, code); gl.compileShader(shader); gl.attachShader(program, shader); };
  add(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID%2,gl_VertexID/2);gl_Position=vec4(p*4.-1.,0,1);}");
  add(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;uniform mat3 flatten_;uniform vec4 look;uniform float high;uniform float fine;uniform sampler2D strip;out vec4 o;
void main(){vec3 q=flatten_*vec3(vec2(gl_FragCoord.x,high-gl_FragCoord.y)/fine,1);vec2 p=q.xy/q.z;
vec2 side=vec2(1.,1./look.w);vec2 away=max(abs((p-.5)*side)-side*.5+look.z,0.);
vec3 c=texture(strip,clamp(vec2(p.x,(p.y+look.x)*look.y),0.,1.)).rgb;
if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||length(away)>look.z&&look.z>0.)discard;o=vec4(c,1);}`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const at = (name) => gl.getUniformLocation(program, name);
  const [flat, look, high, fine] = [at("flatten_"), at("look"), at("high"), at("fine")];
  const textures = new WeakMap();
  return ({ strip, further, device }, share, scale) => {
    if (gl.isContextLost()) return null;
    const [width, height] = [Math.round(device.width * scale), Math.round(device.height * scale)];
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    gl.viewport(0, 0, width, height);
    if (!textures.has(strip)) {
      const texture = gl.createTexture();
      textures.set(strip, texture);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, strip);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    }
    gl.bindTexture(gl.TEXTURE_2D, textures.get(strip));
    gl.uniformMatrix3fv(flat, true, flatten(device.corners));
    gl.uniform4f(look, share * further, 1 / (1 + further), device.round, device.ratio);
    gl.uniform1f(high, height);
    gl.uniform1f(fine, scale);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return canvas;
  };
}

/** One picture on its device: a canvas, and how to redraw it when it moves. */
export async function part(picture, name, glides, fine, scale = detail) {
  const move = glides ? await moving(picture, name) : null;
  if (!move) return { canvas: name ? (await mounted(picture, name)).pixels : await drawable(picture) };
  if (!name) {
    const { strip, ratio, further } = move;
    const canvas = surface(strip.width, strip.width / ratio);
    const paint = (share) => canvas.getContext("2d").drawImage(strip, 0, -share * further * canvas.height);
    paint(0);
    return { canvas, paint };
  }
  painter ??= openPainter() ?? false;
  if (!painter) return { canvas: (await mounted(picture, name)).pixels };
  const { pixels: over } = fine ? await cutOf(name).catch(() => move.frame) : move.frame;
  const canvas = surface(move.frame.width * scale, move.frame.height * scale);
  const ctx = canvas.getContext("2d");
  const frame = surface(canvas.width, canvas.height);
  const cut = frame.getContext("2d");
  cut.imageSmoothingQuality = "high";
  cut.drawImage(over, 0, 0, frame.width, frame.height);
  const paint = (share) => {
    const glass = painter(move, share, scale);
    if (!glass) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(glass, 0, 0);
    ctx.drawImage(frame, 0, 0);
  };
  paint(0);
  return { canvas, paint };
}

/** The project's lead picture on its device, or up to three phones side by side. Null with no pictures. `paint` is there when it moves. */
export async function scene({ pictures, wide, upright, glides, fine }) {
  const lead = pictures[0];
  if (!lead) return null;
  if (!isTall(lead)) {
    if (!wide) return { kind: "picture", ...(await part(lead, "", glides, fine)) };
    const { width, corners } = (await specs())[wide];
    // How far down the screen ends, as a share of the width.
    return { kind: "computer", low: Math.max(...corners.map(([, y]) => y)) / width, ...(await part(lead, wide, glides, fine)) };
  }
  const shown = pictures.filter(isTall).slice(0, 3);
  const names = phonesFor(shown.length, upright);
  const parts = await Promise.all(shown.map((picture, index) => part(picture, upright && !picture.cutout && names[index], glides, fine)));
  const each = 640;
  const step = 560;
  const heights = parts.map(({ canvas: face }) => ((face.naturalHeight ?? face.height) / (face.naturalWidth ?? face.width)) * each);
  const drop = parts.length === 3 ? 72 : 0;
  const canvas = surface(each + step * (parts.length - 1), Math.max(...heights) + drop);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  const lay = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // The middle phone goes on last, so it lies in front.
    for (const index of parts.length === 3 ? [0, 2, 1] : parts.keys()) ctx.drawImage(parts[index].canvas, index * step, index === 1 ? drop : 0, each, heights[index]);
  };
  lay();
  const paint = (share) => {
    for (const { paint: draw } of parts) draw?.(share);
    lay();
  };
  return { kind: ["street", "banner"].includes(upright) ? "standing" : "phones", canvas, paint: parts.some((one) => one.paint) ? paint : undefined };
}
