import assert from "node:assert/strict";
import { test } from "node:test";
import { withLength } from "../studio/mp4.js";

const box = (name, ...parts) => {
  const body = Buffer.concat(parts);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(body.length + 8);
  return Buffer.concat([size, Buffer.from(name), body]);
};
const numbers = (...list) => Buffer.concat(list.map((number) => { const four = Buffer.alloc(4); four.writeUInt32BE(number); return four; }));
const long = 0x01000000;
// Version 1 headers have more room, as Chrome writes them. Version 0 ones are shorter.
const start = (version, length = 0) => version
  ? box("moov", box("mvhd", numbers(long, 0, 0, 0, 0, 1000, 0, length)), box("trak", box("tkhd", numbers(long, 0, 0, 0, 0, 1, 0, 0, length)), box("mdia", box("mdhd", numbers(long, 0, 0, 0, 0, 30000, 0, length)))), box("mvex", box("trex", numbers(0, 1, 1, 1000, 0, 0))))
  : box("moov", box("mvhd", numbers(0, 0, 0, 1000, length)), box("trak", box("tkhd", numbers(0, 0, 0, 1, 0, length)), box("mdia", box("mdhd", numbers(0, 0, 0, 30000, length)))), box("mvex", box("trex", numbers(0, 1, 1, 1000, 0, 0))));
// Two pictures, with their own times or the usual one.
const piece = (at, own = true) => Buffer.concat([box("moof", box("traf", box("tfhd", numbers(0x20000, 1)), box("tfdt", numbers(0, at)), box("trun", own ? numbers(0x100, 2, 1000, 2000) : numbers(0, 2)))), box("mdat", Buffer.from("pictures"))]);
const film = (...parts) => new Uint8Array(Buffer.concat([box("ftyp", Buffer.from("isom")), ...parts]));

test("an MP4 in pieces gets its length in all three places, and nothing else changes", () => {
  for (const version of [0, 1]) {
    const before = film(start(version), piece(0), piece(3000));
    const after = withLength(before);
    const read = (name, at) => Buffer.from(after).readUInt32BE(Buffer.from(after).indexOf(name) + 4 + at);
    // 6000 of 30000 a second is a fifth of a second.
    assert.deepEqual([read("mvhd", version ? 28 : 16), read("tkhd", version ? 32 : 20), read("mdhd", version ? 28 : 16)], [200, 200, 6000]);
    assert.ok([...before].filter((byte, at) => byte !== after[at]).length <= 6);
    assert.equal(after.length, before.length);
    assert.equal(withLength(after), after, "a second time changes nothing");
  }
});

test("the length of the first piece is not taken for the length of the film, as Chrome writes it", () => {
  const after = Buffer.from(withLength(film(start(1, 7), piece(0))));
  assert.deepEqual([after.readUInt32BE(after.indexOf("mvhd") + 32), after.readUInt32BE(after.indexOf("mdhd") + 32)], [100, 3000]);
});

test("pictures without their own time use the usual one", () => {
  const after = Buffer.from(withLength(film(start(0), piece(0, false))));
  assert.equal(after.readUInt32BE(after.indexOf("mdhd") + 20), 2000);
});

test("anything else comes back as it was", () => {
  for (const bytes of [film(start(1, 90_000), piece(0)), film(start(0)), film(start(0), piece(0)).slice(0, -3), new Uint8Array(), new TextEncoder().encode("not a film at all")]) assert.equal(withLength(bytes), bytes);
});
