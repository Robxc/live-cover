import assert from "node:assert/strict";
import { test } from "node:test";
import { withLength } from "../studio/webm.js";

const part = (id, body, open = false) => {
  const size = Buffer.alloc(8);
  size.writeBigUInt64BE(open ? 0x01ffffffffffffffn : BigInt(body.length) | (1n << 56n));
  return Buffer.concat([Buffer.from(id, "hex"), size, body]);
};
const block = (ms) => part("a3", Buffer.from([0x81, 0, ms, 0x80, 1, 2, 3]));
const cluster = (start) => part("1f43b675", Buffer.concat([part("e7", Buffer.from([start])), block(0), block(40)]), true);
const pictures = Buffer.concat([cluster(0), cluster(80)]);
const scale = part("2ad7b1", Buffer.from([0x0f, 0x42, 0x40]));
const film = ({ info = [], before = [], open = true } = {}) =>
  new Uint8Array(Buffer.concat([part("1a45dfa3", Buffer.from([0x42, 0x86, 0x81, 1])), part("18538067", Buffer.concat([...before, part("1549a966", Buffer.concat([scale, ...info])), pictures]), open)]));
const length = (bytes, size = 8) => {
  const at = Buffer.from(bytes).indexOf(Buffer.from([0x44, 0x89]));
  const start = bytes.length - pictures.length - size;
  assert.ok(at > 0 && at < start);
  return size === 8 ? Buffer.from(bytes).readDoubleBE(start) : Buffer.from(bytes).readFloatBE(start);
};
const end = (bytes) => Buffer.from(bytes.subarray(-pictures.length));

test("a film with a length of zero gets the real one, as Firefox needs", () => {
  for (const size of [8, 4]) {
    const before = film({ info: [part("4489", Buffer.alloc(size))], before: [part("114d9b74", Buffer.alloc(0))] });
    const after = withLength(before);
    assert.equal(length(after, size), 160); // The last picture starts at 120 and each one lasts 40.
    assert.equal(after.length, before.length);
    assert.deepEqual(end(after), pictures);
    assert.equal(withLength(after), after, "a second time changes nothing");
  }
});

test("a film with no length gets one, as Chrome needs", () => {
  const before = film();
  const after = withLength(before);
  assert.equal(length(after), 160);
  assert.equal(after.length, before.length + 11);
  assert.deepEqual(end(after), pictures);
});

test("a length can be filled in beside an index, but not added", () => {
  const index = part("114d9b74", Buffer.from([1, 2]));
  assert.equal(length(withLength(film({ info: [part("4489", Buffer.alloc(8))], before: [index] }))), 160);
  const indexed = film({ before: [index] });
  assert.equal(withLength(indexed), indexed);
  const sized = film({ open: false });
  assert.equal(withLength(sized), sized);
});

test("anything else comes back as it was", () => {
  for (const bytes of [new Uint8Array(), new TextEncoder().encode("not a film at all"), film().slice(0, -4)]) assert.equal(withLength(bytes), bytes);
});
