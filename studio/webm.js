// Browsers film without saying how long the film is: Firefox writes a length of zero and Chrome
// writes none. Players then show a wrong time until the whole file has loaded. This fills it in.
// The pictures are not touched, and a file it does not fully understand comes back as it was.

const ids = { segment: 0x18538067, seek: 0x114d9b74, cues: 0x1c53bb6b, info: 0x1549a966, scale: 0x2ad7b1, length: 0x4489, cluster: 0x1f43b675, time: 0xe7, group: 0xa0, block: 0xa1, simple: 0xa3 };
const inside = new Set([ids.segment, ids.cluster, ids.group]);

const whole = (bytes, at, size) => bytes.subarray(at, at + size).reduce((sum, byte) => sum * 256 + byte, 0);

// One part's id, where its contents start and their size, which is -1 when it was left open.
function read(bytes, at) {
  const long = Math.clz32(bytes[at]) - 23;
  const sizeAt = at + long;
  const wide = Math.clz32(bytes[sizeAt]) - 23;
  if (!(long <= 4 && wide <= 8 && sizeAt + wide <= bytes.length)) throw new Error("not a film");
  const most = 2 ** (7 * wide) - 1;
  let size = bytes[sizeAt] & (0xff >> wide);
  for (let i = 1; i < wide; i++) size = size * 256 + bytes[sizeAt + i];
  return { id: whole(bytes, at, long), sizeAt, start: sizeAt + wide, size: size >= most ? -1 : size };
}

function measure(bytes, view) {
  const times = [];
  let info, empty, fixed = false, cluster = 0;
  for (let at = 0; at < bytes.length; ) {
    const part = read(bytes, at);
    // Adding bytes would make an index, or a size for the whole film, wrong.
    if (part.size > 0 && [ids.seek, ids.cues, ids.segment].includes(part.id)) fixed = true;
    if (inside.has(part.id)) {
      at = part.start;
      continue;
    }
    const end = part.start + part.size;
    if (part.size < 0 || end > bytes.length) return null;
    if (part.id === ids.info) {
      info = part;
      for (let inner = part.start; inner < end; ) {
        const field = read(bytes, inner);
        if (field.size < 0) return null;
        if (field.id === ids.length) {
          if (field.size === 8 ? view.getFloat64(field.start) : field.size !== 4 || view.getFloat32(field.start)) return null;
          empty = field;
        }
        inner = field.start + field.size;
      }
    } else if (part.id === ids.time) cluster = whole(bytes, part.start, part.size);
    else if (part.id === ids.simple || part.id === ids.block) times.push(cluster + view.getInt16(part.start + Math.clz32(bytes[part.start]) - 23));
    at = end;
  }
  if (!info || times.length < 2 || (fixed && !empty)) return null;
  times.sort((a, b) => a - b);
  const last = times.at(-1);
  return { info, empty, length: last + (last - times[0]) / (times.length - 1) };
}

/** The same film, saying how long it is. */
export function withLength(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let found = null;
  try {
    found = measure(bytes, view);
  } catch {
    // Left as it was.
  }
  if (!found) return bytes;
  const { info, empty, length } = found;
  if (empty) {
    const film = bytes.slice();
    const at = new DataView(film.buffer);
    if (empty.size === 8) at.setFloat64(empty.start, length);
    else at.setFloat32(empty.start, length);
    return film;
  }
  const film = new Uint8Array(bytes.length + 8 - (info.start - info.sizeAt) + 11);
  const at = new DataView(film.buffer);
  const end = info.start + info.size;
  film.set(bytes.subarray(0, info.sizeAt));
  at.setBigUint64(info.sizeAt, BigInt(info.size + 11) | (1n << 56n));
  film.set(bytes.subarray(info.start, end), info.sizeAt + 8);
  const field = info.sizeAt + 8 + info.size;
  film.set([0x44, 0x89, 0x88], field);
  at.setFloat64(field + 3, length);
  film.set(bytes.subarray(end), field + 11);
  return film;
}
