// Chrome films MP4s in small pieces, and writes the length of the first piece, or none, as the length of
// the film. Chrome sees past that, but Firefox and Windows do not. This writes the real length there.
// The pictures are not touched, and a file it does not fully understand comes back as it was.

const inside = new Set(["moov", "trak", "mdia", "mvex", "moof", "traf"]);

function measure(view) {
  const tracks = new Map(), usual = new Map();
  let film, track, piece;
  // Where a header keeps its units in a second and its length, which take more room in version 1.
  const header = (body, units, length) => {
    const long = view.getUint8(body) === 1;
    const at = body + length + (long ? 8 : 0);
    return { at, long, units: view.getUint32(body + units + (long ? 8 : 0)), length: long ? Number(view.getBigUint64(at)) : view.getUint32(at) };
  };
  const look = (from, to) => {
    for (let at = from; at < to; ) {
      const size = at + 8 <= to ? view.getUint32(at) : 0;
      // A size of 1 or 0 stands for a very large or an open box, which these films do not have.
      if (size < 8 || at + size > to) throw new Error("not a film");
      const name = String.fromCharCode(...[4, 5, 6, 7].map((i) => view.getUint8(at + i)));
      const body = at + 8;
      if (name === "trak") track = { end: 0 };
      if (name === "traf") piece = {};
      if (inside.has(name)) look(body, at + size);
      else if (name === "mvhd") film = header(body, 12, 16);
      else if (name === "tkhd") {
        track.shown = header(body, 12, 20);
        tracks.set(track.shown.units, track); // Here it is the track's number.
      } else if (name === "mdhd") track.media = header(body, 12, 16);
      else if (name === "trex") usual.set(view.getUint32(body + 4), view.getUint32(body + 12));
      else if (name === "tfhd") {
        const flags = view.getUint32(body);
        piece.track = tracks.get(view.getUint32(body + 4));
        piece.each = flags & 8 ? view.getUint32(body + 8 + (flags & 1 ? 8 : 0) + (flags & 2 ? 4 : 0)) : usual.get(view.getUint32(body + 4));
      } else if (name === "tfdt") piece.time = view.getUint8(body) === 1 ? Number(view.getBigUint64(body + 4)) : view.getUint32(body + 4);
      else if (name === "trun") {
        const flags = view.getUint32(body);
        const wide = 4 * [0x100, 0x200, 0x400, 0x800].filter((flag) => flags & flag).length;
        let next = body + 8 + (flags & 1 ? 4 : 0) + (flags & 4 ? 4 : 0);
        for (let left = view.getUint32(body + 4); left > 0; left--, next += wide) piece.time += flags & 0x100 ? view.getUint32(next) : piece.each;
        piece.track.end = Math.max(piece.track.end, piece.time);
      }
      at += size;
    }
  };
  look(0, view.byteLength);
  const all = [...tracks.values()];
  const seconds = Math.max(...all.map(({ end, media }) => end / media.units));
  if (!(seconds > 0 && seconds < 86_400)) return [];
  return [[film, seconds * film.units], ...all.flatMap(({ shown, media, end }) => [[shown, (end / media.units) * film.units], [media, end]])].filter(([place, real]) => place.length < Math.round(real));
}

/** The same film, saying how long it is. */
export function withLength(bytes) {
  let short = [];
  try {
    short = measure(new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength));
  } catch {
    // Left as it was.
  }
  if (!short.length) return bytes;
  const film = bytes.slice();
  const view = new DataView(film.buffer);
  for (const [{ at, long }, length] of short) {
    if (long) view.setBigUint64(at, BigInt(Math.round(length)));
    else view.setUint32(at, Math.round(length));
  }
  return film;
}
