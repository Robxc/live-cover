// Turns drawings into files. Making a finished file takes a while, so the preview gets a quick copy, and the
// files people take away are made at full quality in the background, or when they are asked for.

const make = (canvas, type, quality) => new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("The picture could not be made"))), type, quality));

const read = (blob) => new Promise((done, fail) => {
  const reader = new FileReader();
  reader.onload = () => done(reader.result);
  reader.onerror = () => fail(reader.error);
  reader.readAsDataURL(blob);
});

/** Does the work the first time it is asked for, and remembers the answer. A failure is forgotten, so it can be tried again. */
export function once(work) {
  let answer = null;
  return () => (answer ??= work().catch((error) => {
    answer = null;
    throw error;
  }));
}

/** A finished drawing. `clear` ones can be seen through. */
export const drawn = (canvas, quality, clear = false) => ({
  pixels: canvas,
  quick: once(async () => URL.createObjectURL(await make(canvas, clear ? "image/png" : "image/jpeg", 0.92))),
  file: once(async () => read(await make(canvas, "image/webp", quality))),
});

/** A picture that is already a good file, so it is used as it is. */
export const asItIs = (blob, pixels) => ({ pixels, quick: once(async () => URL.createObjectURL(blob)), file: once(() => read(blob)) });

/** The address of a picture: the quick copy, or the finished file. Kept previews only have the finished one. */
export const addressOf = async (picture, finished = false) => (await (finished ? picture.file : picture.quick)?.()) ?? picture.src;

let count = 0;
/** Tells pictures apart. Copies of a picture keep its number. */
export const idOf = (picture) => (picture.id ??= ++count);
