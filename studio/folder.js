import { inside, merge, ReadError } from "./github.js";
import { compose, countLanguages, iconIn, isPrivate, isSkipped, pickManifests, picturesIn } from "./read.js";

const most = 6000;

// Walks a folder without going into the parts that hold other people's code.
async function walkHandle(folder, path = "", found = []) {
  for await (const [name, entry] of folder.entries()) {
    const full = path + name;
    if (isPrivate(full)) found.leftOut = true;
    if (isSkipped(full) || found.length >= most) continue;
    if (entry.kind === "directory") await walkHandle(entry, `${full}/`, found);
    else found.push({ path: full, get: () => entry.getFile() });
  }
  return found;
}

async function walkEntry(folder, path = "", found = []) {
  const reader = folder.createReader();
  for (let batch; (batch = await new Promise((done, fail) => reader.readEntries(done, fail))).length; )
    for (const entry of batch) {
      const full = path + entry.name;
      if (isPrivate(full)) found.leftOut = true;
      if (isSkipped(full) || found.length >= most) continue;
      if (entry.isDirectory) await walkEntry(entry, `${full}/`, found);
      else found.push({ path: full, get: () => new Promise((done, fail) => entry.file(done, fail)) });
    }
  return found;
}

export const fromHandle = async (handle) => read(handle.name, await walkHandle(handle));
export const fromEntry = async (entry) => read(entry.name, await walkEntry(entry));

/** For browsers without a folder dialog: the files of an `<input webkitdirectory>`. */
export function fromList(files) {
  const list = [...files].map((file) => ({ path: file.webkitRelativePath.split("/").slice(1).join("/"), get: async () => file }));
  const kept = list.filter(({ path }) => !isSkipped(path)).slice(0, most);
  kept.leftOut = list.some(({ path }) => isPrivate(path));
  return read(files[0]?.webkitRelativePath.split("/")[0] ?? "Project", kept);
}

/** Reads a folder on this device. Only its description files and pictures are opened. */
async function read(name, entries) {
  if (!entries.length) throw new ReadError("That folder has no files to read. Choose the project's main folder.");
  const sized = await Promise.all(
    entries.map(async (entry) => {
      const file = await entry.get().catch(() => null);
      return file && { ...entry, size: file.size, changed: file.lastModified };
    }),
  );
  const list = sized.filter(Boolean);
  const paths = list.map(({ path }) => path);
  const at = new Map(list.map((entry) => [entry.path, entry]));
  const wanted = pickManifests(paths);
  const files = Object.fromEntries(
    await Promise.all(Object.entries(wanted).map(async ([key, path]) => [key, at.get(path).size < 1e6 ? await (await at.get(path).get()).text() : ""])),
  );
  const found = compose({ fallbackName: name, paths, files, bytes: countLanguages(list), links: { code: "", owner: "", licence: "", updated: "" } });
  const open = (path) => () => (at.has(path) ? at.get(path).get() : Promise.reject(new Error("missing")));
  const folder = wanted.readme?.split("/").slice(0, -1).join("/") ?? "";
  const fromReadme = found.pictures.filter(({ src }) => !/^https?:/i.test(src)).map(({ src, alt }) => ({ key: inside(folder, src), alt, open: open(inside(folder, src)) }));
  const icon = iconIn(list);
  return { ...found, leftOut: Boolean(entries.leftOut), pictures: merge(fromReadme, picturesIn(list), open), icon: icon && { open: open(icon.path) } };
}
