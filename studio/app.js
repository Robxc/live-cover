import { createAutoScroll } from "./autoscroll.js";
import { createPicker } from "./colour.js";
import { drawCover } from "./cover.js";
import { isTall, mounted, phonesFor, scene } from "./device.js";
import { fromEntry, fromHandle, fromList } from "./folder.js";
import { ReadError, readGitHub } from "./github.js";
import { buildPage, embedCode, safeUrl, when } from "./page.js";
import { createPanels } from "./panels.js";
import { preparePicture } from "./pictures.js";
import { parseRepo } from "./read.js";
import { allRecent, dropRecent, keepRecent, plain, readFields } from "./recent.js";
import { isMine, listShared, report, share, unshare } from "./shared.js";
import { sectionHtml, sectionProps, sectionReact } from "./section.js";
import { createTheme } from "./theme.js";

const $ = (selector) => document.querySelector(selector);
const panel = $("#panel");
const field = panel.elements;
const frame = $("#preview");
const autoScroll = createAutoScroll(frame, $(".view"), $("#scroll"));
const status = $("#status");
const startStatus = $("#start-status");
const mostShown = 7;

createTheme();
const picker = createPicker($("#picker"), "#1f7a6d");
let project = null;
let pictures = [];
let icon = null;
let ownColour = false;

const lines = (text) => text.split("\n").map((line) => line.trim()).filter(Boolean);
const capital = (text) => text[0].toUpperCase() + text.slice(1);

// The page's own typeface travels inside the file, so it looks the same everywhere.
const typeface = fetch("fonts/archivo.woff2")
  .then((response) => response.blob())
  .then((blob) => new Promise((done) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result.replace(/^data:[^;]*/, "data:font/woff2"));
    reader.readAsDataURL(blob);
  }))
  .catch(() => "");

function links() {
  const site = { url: field.site.value, label: field.kind.value === "game" ? "Play it" : "Open the website" };
  const store = { url: field.store.value, label: field.store.value === project.store?.url ? project.store.label : "Get the app" };
  const code = { url: field.code.value, label: "See the code" };
  return (/app|game/.test(field.kind.value) ? [store, site, code] : [site, store, code]).filter(({ url }) => safeUrl(url));
}

function current() {
  const colour = field.colour.value;
  return {
    title: field.title.value.trim() || "Untitled project",
    tagline: field.tagline.value.trim(),
    about: field.about.value,
    highlights: lines(field.highlights.value),
    pictures: pictures.filter(({ shown }) => shown),
    icon: field.icon.checked ? icon : null,
    laptop: field.laptop.checked,
    phones: field.phones.checked,
    tools: field.tools.value.split(",").map((tool) => tool.trim()).filter(Boolean),
    languages: field.languages.checked ? project.languages : [],
    links: links(),
    live: field.live.checked ? field.site.value : "",
    facts: [
      { label: "Kind", value: field.kind.value === "project" ? "" : capital(field.kind.value) },
      { label: "Made by", value: field.owner.value.trim() },
      { label: "Licence", value: project.licence },
      { label: "Last updated", value: when(project.updated) },
    ],
    look: field.look.value,
    accent: colour === "custom" ? picker.hex : colour,
  };
}

/** Puts the pictures on their devices, which the page needs before it is built. */
async function dressed() {
  const now = current();
  const lead = now.pictures[0];
  const tall = now.pictures.filter(isTall);
  const inLead = lead && isTall(lead) ? phonesFor(Math.min(3, tall.length)) : [];
  now.pictures = await Promise.all(
    now.pictures.map(async (picture) => {
      const name = isTall(picture) ? now.phones && !picture.cutout && (inLead[tall.indexOf(picture)] ?? "phone") : picture === lead && now.laptop && "laptop";
      if (!name) return picture;
      const { src, width, height } = await mounted(picture, name);
      return { ...picture, mounted: { src, width, height } };
    }),
  );
  return now;
}

const fileName = () => field.title.value.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "project";

/** The section's picture: the devices on a clear background, at a size that suits a web page. */
async function sectionPicture() {
  const shown = await scene(current());
  if (!shown) return null;
  const image = shown.canvas;
  const [w, h] = [image.naturalWidth ?? image.width, image.naturalHeight ?? image.height];
  const scale = Math.min(1, 1400 / w);
  const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(w * scale), height: Math.round(h * scale) });
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}
async function section(source) {
  const canvas = await sectionPicture();
  const image = canvas && { src: source ?? canvas.toDataURL("image/webp", 0.88), width: canvas.width, height: canvas.height, alt: current().pictures[0].alt || `${current().title} on screen` };
  return sectionProps(current(), image, field.layout.value);
}
async function showSection(turn) {
  const [html, font] = [sectionHtml(await section()), await typeface];
  if (turn !== showTurn) return;
  shownOnce = false;
  // Links do nothing here, so a click cannot replace the preview.
  frame.srcdoc = `<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'"><style>@font-face{font-family:Archivo;src:url(${font});font-weight:100 900;font-stretch:62% 125%}body{margin:0;display:grid;align-content:center;justify-items:stretch;min-height:100vh;background:#fff;font:400 17px/1.6 Archivo,sans-serif}.pv-card{width:calc(100% - 40px);margin-inline:auto}a{pointer-events:none}</style><title>Section</title>${html}</html>`;
}

// Only the parts that changed are swapped, so the preview does not jump or reload a live site.
let shownOnce = false;
let showTurn = 0;
async function show() {
  const turn = ++showTurn;
  if (device() === "cover") return showCover();
  if (device() === "section") return showSection(turn);
  const page = buildPage(await dressed(), await typeface);
  if (turn !== showTurn) return;
  const old = frame.contentDocument;
  if (!shownOnce || !old?.querySelector("main")) {
    frame.srcdoc = page;
    shownOnce = true;
    return;
  }
  const next = new DOMParser().parseFromString(page, "text/html");
  const swap = (from, to) => {
    const before = [...from.children];
    const after = [...to.children];
    after.forEach((part, index) => {
      if (!before[index]) from.append(part);
      else if (!before[index].isEqualNode(part)) before[index].replaceWith(part);
    });
    before.slice(after.length).forEach((part) => part.remove());
  };
  old.title = next.title;
  old.querySelector("style:last-of-type").textContent = next.querySelector("style:last-of-type").textContent;
  swap(old.querySelector("main"), next.querySelector("main"));
  swap(old.querySelector("header"), next.querySelector("header"));
  swap(old.querySelector("footer"), next.querySelector("footer"));
}
let coverTurn = 0;
async function showCover() {
  const turn = ++coverTurn;
  const canvas = await drawCover(current());
  if (turn === coverTurn) $("#cover").src = canvas.toDataURL("image/webp", 0.9);
}
let waiting = 0;
function refresh() {
  clearTimeout(waiting);
  waiting = setTimeout(show, 120);
  keepSoon();
}

// The preview is laid out at a real computer or phone width, then scaled to fit.
const device = () => document.querySelector('[name="device"]:checked').value;
function fit() {
  for (const part of document.querySelectorAll("[data-for]")) part.hidden = part.dataset.for !== (/\d/.test(device()) ? "page" : device());
  autoScroll.show(/\d/.test(device()));
  $("#cover").hidden = device() !== "cover";
  frame.hidden = device() === "cover";
  if (frame.hidden) return;
  const view = $(".view");
  const width = Number(device()) || 1280;
  const scale = Math.min(1, view.clientWidth / width);
  if (!scale) return;
  const wide = width === 1280 ? Math.max(width, view.clientWidth) : width;
  frame.style.width = `${wide}px`;
  frame.style.height = `${view.clientHeight / scale}px`;
  frame.style.transform = `scale(${scale}) translateX(-50%)`;
}
$(".devices").addEventListener("change", () => {
  fit();
  void show();
  status.textContent = { cover: "A picture for a portfolio card or a post.", section: "A block for a website you already have. Links work once it is on your site." }[device()] ?? "";
});

function button(words, label, act) {
  const made = Object.assign(document.createElement("button"), { type: "button", className: "button quiet", textContent: words });
  made.setAttribute("aria-label", label);
  made.addEventListener("click", act);
  return made;
}

function showPictures(focus) {
  const shown = pictures.filter((picture) => picture.shown).length;
  $("#picture-note").textContent = pictures.length
    ? `${shown} of ${pictures.length} on the page. The first one leads.`
    : /app|game/.test(field.kind.value)
      ? "No screenshots found. Add some from your phone or computer: they make the biggest difference."
      : "No pictures found. Add a screenshot to lead the page.";
  $("#pictures").replaceChildren(
    ...pictures.map((picture, index) => {
      const name = picture.alt || `picture ${index + 1}`;
      const item = document.createElement("li");
      item.classList.toggle("shown", picture.shown);
      item.append(
        Object.assign(new Image(), { src: picture.src, alt: "" }),
        button(picture.shown ? "Hide" : "Show", `${picture.shown ? "Hide" : "Show"} ${name}`, () => {
          picture.shown = !picture.shown;
          showPictures([index, 0]);
          refresh();
        }),
      );
      if (index)
        item.append(
          button("Put first", `Put ${name} first`, () => {
            pictures = [{ ...picture, shown: true, order: pictures[0].order - 1 }, ...pictures.filter((other) => other !== picture)];
            showPictures([0, 0]);
            refresh();
          }),
        );
      return item;
    }),
  );
  if (focus) $("#pictures").children[focus[0]]?.querySelectorAll("button")[focus[1]]?.focus();
}

function showColours() {
  const found = [icon, ...pictures.filter(({ shown }) => shown)].flatMap((picture) => picture?.colours ?? []);
  const language = project.languages.find(({ name }) => !["Other", "C"].includes(name))?.colour;
  const choices = [...new Set([project.accent, ...found, language, "#1f5eff", "#1f7a6d"].filter(Boolean))].slice(0, 5);
  $("#colours").innerHTML = choices
    .map((hex, index) => `<label class="swatch" style="--swatch:${hex}"><input type="radio" name="colour" value="${hex}" aria-label="Colour ${index + 1}"><i></i></label>`)
    .join("");
  field.colour.value = choices[0];
  ownColour = false;
}

function noteLive() {
  const site = safeUrl(field.site.value);
  field.live.disabled = !site;
  if (!site) field.live.checked = false;
  $("#live-note").textContent = field.live.checked ? "Some websites refuse to be shown inside another page. If the preview stays blank, turn this off." : "";
}

function fill(found) {
  project = found;
  for (const name of ["title", "tagline", "about", "site", "code", "kind", "owner"]) field[name].value = found[name] ?? "";
  field.highlights.value = found.highlights.join("\n");
  field.tools.value = found.tools.join(", ");
  field.store.value = found.store?.url ?? "";
  field.look.value = "colour";
  field.languages.checked = found.languages.length > 0;
  field.languages.disabled = !found.languages.length;
  $("#icon-row").hidden = !icon;
  field.icon.checked = Boolean(icon) && /app|game/.test(found.kind);
  // A website's screenshot belongs on a laptop. Banners and collages do not.
  field.laptop.checked = found.kind === "website" && Boolean(pictures[0]) && pictures[0].width / pictures[0].height > 1.25 && pictures[0].width / pictures[0].height < 2.1;
  field.phones.checked = true;
  // GitHub's own pages allow being shown inside others. Most other sites have to be tried.
  field.live.checked = /^https:\/\/[\w-]+\.github\.io\//.test(found.site);
  noteLive();
  showColours();
  showPictures();
}

// A preview is kept only when the person asks. After that, every change is kept too.
let kept = null;
let shareId = null;
let keepWaiting;
function keepSoon() {
  clearTimeout(keepWaiting);
  if (kept) keepWaiting = setTimeout(keep, 900);
}
async function keep() {
  clearTimeout(keepWaiting);
  const id = kept;
  if (!id) return;
  const { title, accent } = current();
  const { pictures: _, icon: __, ...rest } = project;
  const entry = { id, shareId, saved: Date.now(), title, kind: field.kind.value, accent, ownColour, project: structuredClone(rest), pictures: pictures.map(plain), icon: plain(icon), fields: readFields(panel.elements) };
  try {
    entry.cover = (await smallCover(960)).toDataURL("image/webp", 0.85);
    // It may have been turned off, or another project opened, while the cover was drawn.
    if (kept !== id) return;
    await keepRecent(entry);
  } catch {
    if (kept !== id) return;
    kept = null;
    field.keep.checked = false;
    status.textContent = "This browser did not allow the preview to be kept. Download it instead.";
  }
}

async function smallCover(width) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height: width * 0.625 });
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(await drawCover(current()), 0, 0, canvas.width, canvas.height);
  return canvas;
}

const card = (entry) => [Object.assign(new Image(960, 600), { src: entry.cover, alt: "" }), Object.assign(document.createElement("b"), { textContent: entry.title }), Object.assign(document.createElement("span"), { textContent: capital(entry.kind || "project") })];

// Sharing with everyone is separate from keeping: it only happens when the creator approves it.
let canShare = false;
function showShare() {
  const shared = Boolean(shareId) && isMine(shareId);
  $("#share").hidden = !canShare || project?.sample;
  $("#share-now").textContent = shared ? "Update the shared one" : "Approve and share";
  $("#unshare").hidden = !shared;
}
async function showShared() {
  try {
    const list = await listShared();
    canShare = true;
    $("#shared").hidden = !list.length;
    $("#shared ul").replaceChildren(
      ...list.map((entry) => {
        const item = document.createElement("li");
        const link = entry.url && safeUrl(entry.url);
        const face = document.createElement(link ? "a" : "div");
        if (link) Object.assign(face, { href: link, target: "_blank", rel: "noopener noreferrer nofollow ugc", className: "card" });
        face.append(...card(entry));
        const own = isMine(entry.id);
        item.append(face, button(own ? "Take down" : "Report", `${own ? "Take down" : "Report"} ${entry.title}`, async () => {
          try {
            await (own ? unshare(entry.id) : report(entry.id));
            item.remove();
            $("#shared-status").textContent = own ? "Taken down." : "Thank you. It is hidden once a few people report it.";
            $("#shared-title").focus();
          } catch {
            $("#shared-status").textContent = "That did not work. Check your connection and try again.";
          }
        }));
        return item;
      }),
    );
  } catch {
    // Without the list, the tool works as before.
    $("#shared").hidden = true;
  }
  showShare();
}
$("#share-now").addEventListener("click", async ({ target }) => {
  target.disabled = true;
  const id = shareId ?? crypto.randomUUID();
  status.textContent = "Sharing…";
  try {
    const { title, tagline, links: found } = current();
    const canvas = await smallCover(640);
    let cover = canvas.toDataURL("image/webp", 0.75);
    if (cover.length > 90_000) cover = canvas.toDataURL("image/webp", 0.4);
    const answer = await share(id, { title, tagline, kind: field.kind.value, url: safeUrl(found[0]?.url ?? ""), cover });
    if (answer === "shared") {
      shareId = id;
      keepSoon();
    }
    status.textContent = { shared: "Shared. Everyone can see it on the front page now.", full: "The shared list is full for now. You can still keep this one on your own front page.", limit: "That is the most that can be shared today. Try again tomorrow." }[answer] ?? "It could not be shared. Try a shorter name, or another picture first.";
  } catch {
    status.textContent = "It could not be shared. Check your connection and try again.";
  }
  target.disabled = false;
  showShare();
});
$("#unshare").addEventListener("click", async () => {
  try {
    await unshare(shareId);
    status.textContent = "Taken down. Only you can see it now.";
    $("#share-now").focus();
  } catch {
    status.textContent = "It could not be taken down. Check your connection and try again.";
  }
  showShare();
});

async function showRecent() {
  const list = await allRecent().catch(() => []);
  $("#recent").hidden = !list.length;
  $("#recent ul").replaceChildren(
    ...list.map((entry) => {
      const item = document.createElement("li");
      const opener = Object.assign(document.createElement("button"), { type: "button" });
      opener.append(...card(entry));
      opener.addEventListener("click", () => openRecent(entry));
      item.append(opener, button("Remove", `Remove ${entry.title}`, async () => {
        await dropRecent(entry.id);
        await showRecent();
        $($("#recent").hidden ? "#address" : "#recent-title").focus();
      }));
      return item;
    }),
  );
}

function openRecent(entry) {
  reading += 1;
  startStatus.textContent = "";
  $("#find").removeAttribute("aria-busy");
  icon = entry.icon;
  pictures = entry.pictures.map((picture) => ({ ...picture }));
  shownOnce = false;
  document.body.classList.remove("starting");
  autoScroll.restart();
  fill(entry.project);
  for (const [name, value] of Object.entries(entry.fields)) {
    if (!field[name] || name === "colour") continue;
    if (typeof value === "boolean") field[name].checked = value;
    else field[name].value = value;
  }
  field.colour.value = entry.fields.colour ?? "custom";
  if (field.colour.value !== entry.accent) {
    field.colour.value = "custom";
    picker.set(entry.accent);
  }
  ownColour = entry.ownColour;
  noteLive();
  showPictures();
  kept = entry.id;
  shareId = entry.shareId ?? null;
  showShare();
  field.keep.checked = true;
  fit();
  status.textContent = "Changes are kept on your front page.";
  void show();
}

async function openPicture({ open, alt = "" }) {
  try {
    return { ...(await preparePicture(await open())), alt };
  } catch {
    return null;
  }
}

/** Puts a picture that arrived late in its place, without disturbing what the person is doing. */
function placePicture(picture) {
  const at = pictures.findIndex(({ order }) => order > picture.order);
  const place = at < 0 ? pictures.length : at;
  const list = $("#pictures");
  const row = [...list.children].findIndex((item) => item.contains(document.activeElement));
  const column = row < 0 ? 0 : [...list.children[row].querySelectorAll("button")].indexOf(document.activeElement);
  pictures.splice(place, 0, { ...picture, shown: pictures.filter(({ shown }) => shown).length < mostShown });
  if (place === 0 && !ownColour) showColours();
  showPictures(row < 0 ? undefined : [row >= place ? row + 1 : row, column]);
  refresh();
}

function sayFound(left, missed) {
  const count = pictures.length ? ` with ${pictures.length} ${pictures.length === 1 ? "picture" : "pictures"}` : "";
  status.textContent = left
    ? `Found a ${project.kind}. Opening its pictures, ${left} to go…`
    : `Found a ${project.kind}${count}. ${missed ? `${missed} could not be opened, so add ${missed === 1 ? "it" : "them"} yourself if needed.` : "Everything can be edited."}`;
}

let reading = 0;
async function start(read, words) {
  const turn = ++reading;
  startStatus.className = "";
  startStatus.textContent = words;
  $("#find").setAttribute("aria-busy", "true");
  try {
    const found = await read();
    startStatus.textContent = found.pictures.length ? "Opening its pictures…" : words;
    let left = found.pictures.length;
    let missed = 0;
    let opened = false;
    const early = [];
    const loads = found.pictures.map(async (source, order) => {
      const picture = await openPicture(source);
      if (turn !== reading) return;
      left -= 1;
      if (!picture) missed += 1;
      // Anything this small is an icon or a button, not a screenshot.
      else if (picture.original >= 240) {
        if (opened) placePicture({ ...picture, order });
        else early.push({ ...picture, order });
      }
      if (opened) sayFound(left, missed);
    });
    // The lead picture and icon set the look, so they get a head start. The rest arrive while you work.
    const headStart = new Promise((done) => setTimeout(done, 6000));
    const ownIcon = found.icon ? openPicture(found.icon) : null;
    await Promise.race([Promise.all([loads[0], ownIcon]), headStart]);
    if (turn !== reading) return;
    icon = await Promise.race([ownIcon, headStart]) ?? null;
    if (turn !== reading) return;
    opened = true;
    pictures = early.sort((a, b) => a.order - b.order).map((picture, index) => ({ ...picture, shown: index < mostShown }));
    shownOnce = false;
    kept = null;
    field.keep.checked = false;
    document.body.classList.remove("starting");
    autoScroll.restart();
    fill(found);
    shareId = null;
    showShare();
    fit();
    sayFound(left, missed);
    startStatus.textContent = "";
    await show();
    // On a phone this would bring up the keyboard and hide the preview.
    if (matchMedia("(hover: hover)").matches) field.title.focus({ preventScroll: true });
  } catch (error) {
    if (turn !== reading) return;
    startStatus.className = "problem";
    startStatus.textContent = error instanceof ReadError ? error.message : "That project could not be read. Try choosing its folder.";
  } finally {
    if (turn === reading) $("#find").removeAttribute("aria-busy");
  }
}

$("#find").addEventListener("submit", (event) => {
  event.preventDefault();
  const repo = parseRepo($("#address").value);
  if (repo) return void start(() => readGitHub(repo), `Reading ${repo.repo}…`);
  startStatus.className = "problem";
  startStatus.textContent = "That is not a GitHub project link. It should look like github.com/name/project.";
  $("#address").focus();
});
$("#folder").addEventListener("click", async (event) => {
  if (!window.showDirectoryPicker) return;
  event.preventDefault();
  const folder = await showDirectoryPicker().catch(() => null);
  if (folder) void start(() => fromHandle(folder), `Reading ${folder.name}…`);
});
$("#folder").addEventListener("change", ({ target }) => {
  const files = [...target.files];
  target.value = "";
  if (files.length) void start(() => fromList(files), "Reading the folder…");
});
$("#again").addEventListener("click", async () => {
  reading += 1;
  await keep();
  kept = null;
  await showRecent();
  void showShared();
  document.body.classList.add("starting");
  $("#address").select();
});

async function addPictures(files) {
  const list = [...files].slice(0, 12);
  if (!list.length) return;
  const turn = reading;
  const added = (await Promise.all(list.map((file) => openPicture({ open: async () => file })))).filter(Boolean);
  if (turn !== reading) return;
  const first = !pictures.some(({ shown }) => shown);
  const last = Math.max(100, ...pictures.map(({ order }) => order));
  pictures.push(...added.map((picture, index) => ({ ...picture, shown: true, order: last + index + 1 })));
  const failed = list.length - added.length;
  status.textContent = [added.length && `${added.length} ${added.length === 1 ? "picture" : "pictures"} added.`, failed && `${failed} could not be opened. Try PNG, JPG or WebP.`].filter(Boolean).join(" ");
  showPictures();
  if (first && !ownColour) showColours();
  refresh();
}
$("#files").addEventListener("change", async ({ target }) => {
  await addPictures(target.files);
  target.value = "";
});

panel.addEventListener("submit", (event) => event.preventDefault());
panel.addEventListener("input", (event) => {
  if (event.target.type === "file" || event.target.id === "embed-address") return;
  if (event.target.name === "keep") {
    const id = kept;
    kept = event.target.checked ? crypto.randomUUID?.() ?? String(Date.now()) : null;
    status.textContent = kept ? "Kept on your front page. Changes are kept too." : "Taken off your front page.";
    if (kept) void keep();
    else if (id) void dropRecent(id);
    return;
  }
  autoScroll.stop();
  if (event.target.name === "colour" || event.target.closest("#picker")) ownColour = true;
  if (event.target.name === "kind") showPictures();
  if (["site", "live"].includes(event.target.name)) noteLive();
  refresh();
});

const carriesFiles = (event) => event.dataTransfer?.types.includes("Files");
addEventListener("dragover", (event) => {
  if (!carriesFiles(event)) return;
  event.preventDefault();
  document.body.classList.add("dropping");
});
addEventListener("dragleave", (event) => {
  if (!event.relatedTarget) document.body.classList.remove("dropping");
});
addEventListener("drop", (event) => {
  if (!carriesFiles(event)) return;
  event.preventDefault();
  document.body.classList.remove("dropping");
  const entry = event.dataTransfer.items[0]?.webkitGetAsEntry?.();
  if (entry?.isDirectory) void start(() => fromEntry(entry), `Reading ${entry.name}…`);
  else if (!document.body.classList.contains("starting")) void addPictures(event.dataTransfer.files);
  else {
    startStatus.className = "problem";
    startStatus.textContent = "Drop the project's whole folder, not single files.";
  }
});

function save(file, ending) {
  const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: `${fileName()}${ending}` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
$("#download-cover").addEventListener("click", async () => {
  const canvas = await drawCover(current());
  save(await new Promise((done) => canvas.toBlob(done, "image/png")), "-cover.png");
  status.textContent = "Cover downloaded.";
});
$("#download").addEventListener("click", async () => {
  save(new Blob([buildPage(await dressed(), await typeface, { scroll: field.scrolls.checked })], { type: "text/html" }), "-preview.html");
  status.textContent = "Downloaded. Open the file to see the finished page.";
});

async function copy(text, said) {
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = said;
  } catch {
    status.textContent = "The browser did not allow copying. Allow the clipboard for this page and try again.";
  }
}
const pictureNote = () => (current().pictures.length ? ` Save the picture too, and keep it as ${fileName()}.webp.` : "");
$("#copy-embed").addEventListener("click", () => {
  const code = embedCode($("#embed-address").value.trim(), field.title.value);
  if (code) return copy(code, "Embed code copied. Paste it into each site.");
  status.textContent = "Add the web address where you put the page.";
  $("#embed-address").focus();
});
$("#copy-html").addEventListener("click", async () => copy(sectionHtml(await section(`${fileName()}.webp`)), `HTML copied. Paste it into your page.${pictureNote()}`));
$("#copy-react").addEventListener("click", async () => copy(sectionReact(await section(`/${fileName()}.webp`)), `React code copied. Install the component first.${pictureNote()}`));
$("#copy-install").addEventListener("click", () => copy($("#install-command").textContent, "Command copied. Run it in your project's folder."));
$("#section-picture").addEventListener("click", async () => {
  const canvas = await sectionPicture();
  if (!canvas) return void (status.textContent = "This project has no pictures, so the section uses words only.");
  save(await new Promise((done) => canvas.toBlob(done, "image/webp", 0.9)), ".webp");
  status.textContent = "Picture saved. Put it beside your page, or in React's public folder.";
});

async function readSample(id) {
  const all = await fetch("samples/samples.json").then((response) => response.json());
  const open = (file) => () => fetch(`samples/${file}`).then((response) => response.blob());
  const { pictures: list, icon: mark, ...rest } = all[id];
  return { ...rest, sample: true, pictures: list.map(({ file, alt }) => ({ alt, open: open(file) })), icon: mark ? { open: open(mark) } : null };
}
const openSample = (id) => start(() => readSample(id), "Opening the sample…");
for (const button of document.querySelectorAll("[data-sample]")) button.addEventListener("click", () => openSample(button.dataset.sample));

createPanels(fit);
void showRecent();
void showShared();

// A link such as ?project=name/project opens straight into a preview.
const sample = new URLSearchParams(location.search).get("sample");
if (["mockup-maker", "cabra-malawi", "fornax-suites"].includes(sample)) void openSample(sample);
const asked = parseRepo(new URLSearchParams(location.search).get("project") ?? "");
if (asked) {
  $("#address").value = `github.com/${asked.owner}/${asked.repo}`;
  void start(() => readGitHub(asked), `Reading ${asked.repo}…`);
}
