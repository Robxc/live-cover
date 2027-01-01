// Previews the person chose to keep. They stay in this browser and are never sent anywhere.
const most = 6;

const wait = (request) => new Promise((done, fail) => {
  request.onsuccess = () => done(request.result);
  request.onerror = () => fail(request.error);
});

let opening = null;
function open() {
  opening ??= new Promise((done, fail) => {
    const request = indexedDB.open("project-previewer", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("recent", { keyPath: "id" });
    request.onsuccess = () => done(request.result);
    request.onerror = () => fail(request.error);
  }).catch((error) => {
    opening = null;
    throw error;
  });
  return opening;
}
const store = async (mode) => (await open()).transaction("recent", mode).objectStore("recent");

/** Newest first. */
export async function allRecent() {
  return newest(await wait((await store("readonly")).getAll()));
}
export const newest = (list) => [...list].sort((a, b) => b.saved - a.saved);

/** Saves a preview, and lets go of the oldest ones past the limit. */
export async function keepRecent(entry) {
  await wait((await store("readwrite")).put(entry));
  for (const { id } of (await allRecent()).slice(most)) await dropRecent(id);
}
export const dropRecent = async (id) => wait((await store("readwrite")).delete(id));

/** What can be stored: the pictures themselves, without functions, drawings or the finished mockups. */
export const plain = (picture) => {
  if (!picture) return null;
  const { mounts, mounted, moves, moving, open: _, views, pixels, quick, file, id, ...rest } = picture;
  return rest;
};

/** The settings as they stand, by name. */
export function readFields(elements) {
  const values = {};
  for (const element of elements) {
    if (!element.name || ["file", "submit", "button"].includes(element.type) || element.name === "keep") continue;
    if (element.type === "checkbox") values[element.name] = element.checked;
    else if (element.type !== "radio") values[element.name] = element.value;
    else if (element.checked) values[element.name] = element.value;
  }
  return values;
}
