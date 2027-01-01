import { createAutoScroll } from "./autoscroll.js";
import { createPicker } from "./colour.js";
import { drawCover, filmCover, filmName, onDevice, openCover, openScreen } from "./cover.js";
import { deviceOf, expect, isLong, isTall, mounted, moving, phonesFor, scene, screens, sizeFor } from "./device.js";
import { addressOf, drawn, once } from "./files.js";
import { fromEntry, fromHandle, fromList } from "./folder.js";
import { wakeFront } from "./front.js";
import { ReadError, readGitHub } from "./github.js";
import { glide } from "./glide.js";
import { buildPage, embedCode, safeUrl, screenCode, screenQuery, when } from "./page.js";
import { createPanels } from "./panels.js";
import { preparePicture } from "./pictures.js";
import { parseRepo } from "./read.js";
import { allRecent, dropRecent, keepRecent, plain, readFields } from "./recent.js";
import { isMine, listShared, report, share, unshare } from "./shared.js";
import { withRoll } from "./roll.js";
import { canPicture, parseSite, pictureSite, readSite } from "./site.js";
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
// Until the person decides, the page itself holds still when its screens already move.
let ownScroll = false;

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
    ...shownOn(),
    glides: field.glides.checked,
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

// What the project is shown on. It follows the first picture until the person chooses.
let ownScreen = false;
const isUpright = () => Boolean(screens[field.screen.value]?.upright);
/** What computer pictures and phone pictures go on, and whether the choice stands upright. */
function shownOn() {
  const name = field.screen.value;
  if (name === "plain") return { wide: "", upright: "", standing: false };
  return isUpright() ? { wide: "laptop", upright: name, standing: true } : { wide: name, upright: "phone", standing: false };
}
const leader = () => pictures.find(({ shown }) => shown);
function matchScreen() {
  const lead = leader();
  if (lead) lead.own ??= Boolean(lead.desktop);
  const chosen = ownScreen && field.screen.value !== "plain";
  // Without a choice, a picture keeps the shape it came with.
  if (lead && !chosen) lead.desktop = lead.own;
  if (!ownScreen) field.screen.value = lead?.cutout ? "plain" : lead && isTall(lead) ? "phone" : "laptop";
  // A long picture can be shown either way, so it follows the choice.
  else if (lead && chosen && lead.height / lead.width >= 1.6 && !lead.cutout) lead.desktop = !isUpright();
  for (const choice of document.querySelectorAll('[name="quick"]')) choice.checked = choice.value === field.screen.value;
}

// The website at each size it has been pictured at, so going back to a screen is instant.
const shots = new Map();
const shotOf = (site, size) => `${size} ${site}`;
/** A website is pictured again for a phone or a tablet, which get a layout of their own. */
async function matchSite() {
  const lead = leader();
  const size = sizeFor(field.screen.value);
  if (!lead?.site || lead.size === size || field.screen.value === "plain") return;
  const turn = reading;
  const say = (words) => { if (turn === reading) status.textContent = words; };
  const [place, key] = [screens[field.screen.value].label.split(",")[0].toLowerCase(), shotOf(lead.site, size)];
  shots.set(shotOf(lead.site, lead.size), lead);
  if (!shots.has(key)) {
    say(`Opening the website at the size of a ${place}. This takes a few seconds…`);
    shots.set(key, openPicture({ open: lead.views?.[size] ?? (async () => (await pictureSite(lead.site, size)).picture), alt: lead.alt, desktop: !isUpright(), prepared: Boolean(lead.views?.[size]) }));
    // One that failed can be tried again after a minute, so editing meanwhile does not keep asking.
    void shots.get(key).then((picture) => { if (!picture) setTimeout(() => shots.delete(key), 60_000); });
  }
  const picture = await shots.get(key);
  // Another screen may have been chosen, or another project opened, while it was pictured.
  if (turn !== reading || size !== sizeFor(field.screen.value) || !pictures.includes(lead)) return;
  if (!picture) return say(`The website could not be pictured for a ${place} just now, so this shows its computer layout.`);
  const { site, views, order, alt, shown } = lead;
  pictures[pictures.indexOf(lead)] = { ...picture, site, views, order, alt, shown, size, own: !isUpright() };
  say(`This is how the website looks on a ${place}.`);
  showPictures();
  refresh();
}

/**
 * Puts the pictures on their devices, which the page needs before it is built. The preview uses quick
 * copies. A `finished` page gets the full-quality files.
 */
async function dressed(finished = false) {
  const now = { ...(await withRoll(current())) };
  const sourced = async (picture) => picture && { ...picture, src: await addressOf(picture, finished) };
  now.icon = await sourced(now.icon);
  const lead = now.pictures[0];
  const tall = now.pictures.filter(isTall);
  const inLead = lead && isTall(lead) ? phonesFor(Math.min(3, tall.length), now.upright) : [];
  now.pictures = await Promise.all(
    now.pictures.map(async (picture) => {
      const name = isTall(picture) ? now.upright && !picture.cutout && (inLead[tall.indexOf(picture)] ?? now.upright) : (picture === lead || isLong(picture)) && now.wide;
      const move = now.glides && (name || isLong(picture)) ? await moving(picture, name) : null;
      if (move) {
        const [strip, frame] = await Promise.all([sourced(move), sourced(move.frame)]);
        return { ...picture, moving: { ...strip, frame, width: move.strip.width, height: move.strip.height } };
      }
      return name ? { ...picture, mounted: await sourced(await mounted(picture, name)) } : sourced(picture);
    }),
  );
  return now;
}

// Once the person pauses, the finished files are made in the background, so a download is ready sooner.
let readying = 0;
function getReady() {
  clearTimeout(readying);
  readying = setTimeout(() => dressed(true).catch(() => {}), 1500);
}

const fileName = () => field.title.value.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "project";

/** The section's picture: the devices on a clear background, at a size that suits a web page. */
async function sectionPicture(fine = false) {
  const shown = await scene({ ...(await withRoll(current())), fine });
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
async function section(src, drawnAlready) {
  const canvas = drawnAlready ?? (await sectionPicture());
  const image = canvas && { src, width: canvas.width, height: canvas.height, alt: current().pictures[0]?.alt || `${current().title} on screen` };
  return sectionProps(current(), image, field.layout.value);
}
let sectionShown = "";
async function showSection(turn) {
  const canvas = await sectionPicture();
  const picture = canvas ? await drawn(canvas, 0.88, true).quick() : "";
  const [html, font] = [sectionHtml(await section(picture, canvas)), await typeface];
  if (turn !== showTurn) return URL.revokeObjectURL(picture);
  URL.revokeObjectURL(sectionShown);
  sectionShown = picture;
  shownOnce = false;
  // Links do nothing here, so a click cannot replace the preview.
  frame.srcdoc = `<!doctype html><html lang="en"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src blob:; font-src data:; style-src 'unsafe-inline'"><style>@font-face{font-family:Archivo;src:url(${font});font-weight:100 900;font-stretch:62% 125%}body{margin:0;display:grid;align-content:center;justify-items:stretch;min-height:100vh;background:#fff;font:400 17px/1.6 Archivo,sans-serif}.pv-card{width:calc(100% - 40px);margin-inline:auto}a{pointer-events:none}</style><title>Section</title>${html}</html>`;
}

// Only the parts that changed are swapped, so the preview does not jump or reload a live site.
let shownOnce = false;
let showTurn = 0;
async function show() {
  const turn = ++showTurn;
  clearTimeout(readying);
  if (device() === "screen") return showScreen(turn);
  if (device() === "cover") return showCover();
  if (device() === "section") return showSection(turn);
  const now = await dressed();
  const page = buildPage(now, await typeface, { preview: true });
  if (turn !== showTurn) return;
  getReady();
  const screens = now.pictures.some((picture) => picture.moving);
  if (!ownScroll) field.scrolls.checked = !screens;
  autoScroll.show({ page: field.scrolls.checked, screens });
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
const showCover = () => play("cover", openCover, $("#film-cover"));
/** The project on one screen: a picture that scrolls, or the website itself. */
async function showScreen(turn) {
  if (field.shows.value === "video") return play("screen", openScreen, $("#film-screen"));
  coverTurn += 1;
  const address = `screen/${screenQuery(liveOn(), safeUrl(field.site.value))}`;
  if (turn !== showTurn || (frame.getAttribute("src") === address && !frame.hasAttribute("srcdoc"))) return;
  frame.removeAttribute("srcdoc");
  frame.src = address;
  shownOnce = false;
  autoScroll.show({ page: false, screens: false });
}
let coverTurn = 0;
async function play(kind, open, film) {
  const turn = ++coverTurn;
  const { canvas, paint } = await open(await withRoll(current()));
  const here = () => turn === coverTurn && device() === kind;
  if (!here()) return;
  const face = $("#cover");
  if (face.width !== canvas.width || face.height !== canvas.height) Object.assign(face, { width: canvas.width, height: canvas.height });
  const draw = () => face.getContext("2d").drawImage(canvas, 0, 0);
  draw();
  face.setAttribute("aria-label", `${kind === "cover" ? "Cover of " : ""}${current().title}${kind === "screen" ? " on its screen" : ""}`);
  film.hidden = !paint;
  autoScroll.show({ page: false, screens: Boolean(paint) });
  if (!paint) return;
  let seconds = 0;
  let last = performance.now();
  const step = (now) => {
    if (!here()) return;
    if (autoScroll.playing && !filming) {
      seconds += Math.min(0.1, (now - last) / 1000);
      paint(glide(seconds));
      draw();
    }
    last = now;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
let filming = false;
let waiting = 0;
function refresh() {
  clearTimeout(waiting);
  waiting = setTimeout(show, 120);
  keepSoon();
}

const device = () => document.querySelector('[name="device"]:checked').value;
// The website itself can go on any device. Without one chosen it goes on a laptop.
const liveOn = () => (field.screen.value === "plain" ? "laptop" : field.screen.value);
const isLive = () => device() === "screen" && field.shows.value === "live";
// The preview is laid out at a real computer or phone width, then scaled to fit.
function fit() {
  for (const part of document.querySelectorAll("[data-for]")) part.hidden = part.dataset.for !== device();
  if (device() === "section") autoScroll.show({ page: false, screens: false });
  noteScreen();
  $("#cover").hidden = isLive() || !["cover", "screen"].includes(device());
  frame.hidden = !$("#cover").hidden;
  frame.classList.toggle("bare", isLive());
  if (frame.hidden) return;
  const view = $(".view");
  const width = isLive() ? view.clientWidth : device() === "page" ? Number(document.querySelector('[name="width"]:checked').value) : 1280;
  const scale = Math.min(1, view.clientWidth / width);
  if (!scale) return;
  const wide = width === 1280 ? Math.max(width, view.clientWidth) : width;
  frame.style.width = `${wide}px`;
  frame.style.height = `${view.clientHeight / scale}px`;
  frame.style.transform = `scale(${scale}) translateX(-50%)`;
}
/** What the two kinds of screen are for, and why the live one may not be on offer. */
function noteScreen() {
  const live = isLive();
  const secure = safeUrl(field.site.value).startsWith("https:");
  const refused = framed === false;
  panel.querySelector('[name="shows"][value="live"]').disabled = !secure || refused;
  $("#screen-note").textContent = live
    ? "Shows the real website, so it is always up to date. It works for as long as the website is online."
    : refused ? "This website does not allow other sites to show it, so only the video is on offer." : secure ? "Use the video anywhere, or choose Live website to show the real thing." : "Use the video anywhere. To show the real website, add its address under Links.";
  for (const [part, off] of [["#copy-live", !live], ["#still-screen", live]]) $(part).hidden = off;
  if (live) $("#film-screen").hidden = true;
}
$(".choose").addEventListener("change", ({ target }) => {
  if (target.name === "quick") {
    field.screen.value = target.value;
    ownScreen = true;
    showPictures();
    keepSoon();
  }
  fit();
  void show();
  if (target.name === "quick") return;
  status.textContent = { screen: "Your project on one screen, to use in any page of your own.", cover: "A picture or a video for a portfolio card or a post.", section: "A block for a website you already have. Links work once it is on your site." }[device()] ?? "";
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
  matchScreen();
  void matchSite();
  const lead = leader();
  $("#pictures").replaceChildren(
    ...pictures.map((picture, index) => {
      const name = picture.alt || `picture ${index + 1}`;
      const item = document.createElement("li");
      const small = Object.assign(new Image(), { alt: "" });
      addressOf(picture).then((src) => { small.src = src; }, () => {});
      item.classList.toggle("shown", picture.shown);
      item.append(
        small,
        button(picture.shown ? "Hide" : "Show", `${picture.shown ? "Hide" : "Show"} ${name}`, () => {
          picture.shown = !picture.shown;
          showPictures([index, 0]);
          refresh();
        }),
      );
      // The first picture follows the device chosen above.
      if (picture !== lead && picture.height / picture.width >= 1.6 && !picture.cutout)
        item.append(
          button(picture.desktop ? "As a phone" : "As a computer", `Show ${name} as a ${picture.desktop ? "phone" : "computer"} screen`, (event) => {
            const place = [...item.querySelectorAll("button")].indexOf(event.currentTarget);
            picture.own = picture.desktop = !picture.desktop;
            showPictures([index, place]);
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
  if (!site.startsWith("https:") || framed === false) field.shows.value = "video";
  $("#from-site").disabled = !canPicture(site);
  $("#live-note").textContent = field.live.checked ? "Some websites refuse to be shown inside another page. If the preview stays blank, turn this off." : "";
}

// Whether the website lets other sites show it. Null while nobody knows.
let framed = null;
function fill(found) {
  project = found;
  framed = found.frames ?? null;
  shots.clear();
  field.shows.value = "video";
  for (const name of ["title", "tagline", "about", "site", "code", "kind", "owner"]) field[name].value = found[name] ?? "";
  field.highlights.value = found.highlights.join("\n");
  field.tools.value = found.tools.join(", ");
  field.store.value = found.store?.url ?? "";
  field.look.value = "colour";
  field.languages.checked = found.languages.length > 0;
  field.languages.disabled = !found.languages.length;
  $("#icon-row").hidden = !icon;
  field.icon.checked = Boolean(icon) && /app|game/.test(found.kind);
  field.glides.checked = true;
  ownScreen = false;
  ownScroll = false;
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
  const entry = { id, shareId, saved: Date.now(), title, kind: field.kind.value, accent, ownColour, ownScroll, ownScreen, project: structuredClone(rest), fields: readFields(panel.elements) };
  const [shownNow, iconNow] = [pictures, icon];
  try {
    const stored = async (picture) => picture && plain({ ...picture, src: await addressOf(picture, true) });
    [entry.icon, ...entry.pictures] = await Promise.all([iconNow, ...shownNow].map(stored));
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
  ctx.drawImage(await drawCover(await withRoll(current())), 0, 0, canvas.width, canvas.height);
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
    status.textContent = { shared: "Shared. Everyone can see it on the front page now.", limit: "That is the most that can be shared today. Try again tomorrow." }[answer] ?? "It could not be shared. Try a shorter name, or another picture first.";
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
  ownScroll = entry.ownScroll ?? false;
  ownScreen = entry.ownScreen ?? false;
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

async function openPicture({ open, alt = "", desktop, prepared, site, size, views }) {
  try {
    const picture = await preparePicture(await open(), { prepared });
    return { ...picture, alt, desktop: desktop ?? picture.desktop, ...(site && { site, size, views }) };
  } catch {
    return null;
  }
}

/** Puts a picture that arrived late in its place, without disturbing what the person is doing. */
function placePicture(picture, always = false) {
  const at = pictures.findIndex(({ order }) => order > picture.order);
  const place = at < 0 ? pictures.length : at;
  const list = $("#pictures");
  const row = [...list.children].findIndex((item) => item.contains(document.activeElement));
  const column = row < 0 ? 0 : [...list.children[row].querySelectorAll("button")].indexOf(document.activeElement);
  pictures.splice(place, 0, { ...picture, shown: always || pictures.filter(({ shown }) => shown).length < mostShown });
  if (place === 0 && !ownColour) showColours();
  showPictures(row < 0 ? undefined : [row >= place ? row + 1 : row, column]);
  refresh();
}

function sayFound(left, missed) {
  const count = pictures.length ? ` with ${pictures.length} ${pictures.length === 1 ? "picture" : "pictures"}` : "";
  status.textContent = left
    ? `Found a ${project.kind}. Opening its pictures, ${left} to go…`
    : `Found a ${project.kind}${count}. ${missed ? `${missed} could not be opened, so add ${missed === 1 ? "it" : "them"} yourself if needed.` : "Everything can be edited."}`;
  if (project.leftOut) status.textContent += " Private files such as .env were left out and never opened.";
}

/** Pictures the project's website, so its cover scrolls through the real thing. */
async function addSite(address, order) {
  const turn = reading;
  const say = (words) => { if (turn === reading) status.textContent = words; };
  $("#from-site").disabled = true;
  say("Taking a picture of the whole website. You can carry on meanwhile…");
  try {
    let frames = null;
    const picture = await openPicture({ open: async () => {
      const found = await pictureSite(address);
      frames = found.frames;
      return found.picture;
    }, alt: `The ${field.title.value.trim()} website` });
    if (turn !== reading) return;
    if (!picture) throw new Error("failed");
    framed = frames;
    noteLive();
    placePicture({ ...picture, desktop: true, site: address, size: "computer", order }, true);
    fit();
    say("The cover now scrolls through the website.");
  } catch {
    say(pictures.length ? "The website could not be pictured just now, so the cover scrolls through the project's own pictures." : "The website could not be pictured just now, so the cover scrolls through the project's own words.");
  } finally {
    if (turn === reading) noteLive();
  }
}
$("#from-site").addEventListener("click", () => {
  pictures = pictures.filter(({ site }) => !site);
  void addSite(safeUrl(field.site.value), Math.min(0, ...pictures.map(({ order }) => order)) - 1);
});

let reading = 0;
async function start(read, words) {
  const turn = ++reading;
  startStatus.className = "";
  startStatus.textContent = words;
  $("#find").setAttribute("aria-busy", "true");
  expect();
  try {
    const found = await read();
    if (turn === reading) expect(found.screens ?? (found.kind === "phone app" ? phonesFor(3) : ["laptop"]));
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
    const headStart = new Promise((done) => setTimeout(done, found.sample ? 30_000 : 6000));
    const ownIcon = found.icon ? openPicture(found.icon) : null;
    // A sample is opened whole, because all of its pictures arrive together.
    await Promise.race([Promise.all([...(found.sample ? loads : loads.slice(0, 1)), ownIcon]), headStart]);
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
    // A website link is mostly wanted on a screen, so that is what opens first.
    if (found.pictures[0]?.site && !found.sample) document.querySelector('[name="device"][value="screen"]').checked = true;
    fill(found);
    shareId = null;
    showShare();
    fit();
    sayFound(left, missed);
    startStatus.textContent = "";
    // The address of a public project is public too. A folder's is only used when its owner asks.
    const long = pictures.some((picture) => picture.desktop);
    if (found.public && !long && found.kind !== "phone app" && canPicture(safeUrl(found.site))) void addSite(safeUrl(found.site), -1);
    await show();
    // On a phone this would bring up the keyboard and hide the preview.
    if (matchMedia("(hover: hover)").matches) field.title.focus({ preventScroll: true });
  } catch (error) {
    if (turn !== reading) return;
    startStatus.className = "problem";
    startStatus.textContent = error instanceof ReadError ? error.message : "That project could not be read. Try choosing its folder.";
    if (!document.body.classList.contains("starting")) status.textContent = "The preview could not be drawn. Check your connection, then press New and try again.";
  } finally {
    if (turn === reading) $("#find").removeAttribute("aria-busy");
  }
}

/** Opens a GitHub project or a live website. False when the words are neither. */
function openLink(words) {
  const repo = parseRepo(words);
  const site = repo || /^(https?:\/\/)?(www\.)?github\.com(\/|$)/i.test(words.trim()) ? "" : parseSite(words);
  if (repo) void start(() => readGitHub(repo), `Reading ${repo.repo}…`);
  else if (site) void start(() => readSite(site), "Opening the website and picturing it from top to bottom. This takes a few seconds…");
  return Boolean(repo || site);
}
$("#find").addEventListener("submit", (event) => {
  event.preventDefault();
  if (openLink($("#address").value)) return;
  startStatus.className = "problem";
  startStatus.textContent = "That is not a link this can open. Use a GitHub project, such as github.com/name/project, or a website, such as yoursite.com.";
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
  if (event.target.name === "scrolls") {
    ownScroll = true;
    if (event.target.checked) autoScroll.restart();
  } else autoScroll.stop();
  if (event.target.name === "colour" || event.target.closest("#picker")) ownColour = true;
  if (event.target.name === "screen") ownScreen = true;
  if (["kind", "screen"].includes(event.target.name)) showPictures();
  if (event.target.name === "site") framed = null;
  if (["site", "live"].includes(event.target.name)) noteLive();
  if (["shows", "site", "screen"].includes(event.target.name)) fit();
  refresh();
});

$("#screens").innerHTML = [...Object.entries(screens), ["plain", { label: "No device" }]]
  .map(([name, { label }]) => `<label class="tile"><input type="radio" name="screen" value="${name}"><span>${name === "plain" ? "<i></i>" : `<img src="devices/thumb-${name}.webp" width="160" height="120" alt="" loading="lazy">`}${label}</span></label>`)
  .join("");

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
  const canvas = await drawCover({ ...(await withRoll(current())), fine: true });
  save(await new Promise((done) => canvas.toBlob(done, "image/png")), "-cover.png");
  status.textContent = "Cover downloaded.";
});
$("#film-cover").addEventListener("click", async ({ target }) => {
  target.disabled = filming = true;
  status.textContent = "Filming the cover. Keep this tab open for about 12 seconds…";
  try {
    const { file, ending } = await filmCover(await openCover({ ...(await withRoll(current())), fine: true }));
    save(file, `-cover${ending}`);
    status.textContent = "Moving cover downloaded. Use it where a site takes a video.";
  } catch {
    status.textContent = "This browser could not film the cover. Try Chrome or Edge, or download the still one.";
  }
  target.disabled = filming = false;
});
$("#film-screen").textContent = `Download ${filmName()}`;
$("#film-screen").addEventListener("click", async ({ target }) => {
  target.disabled = filming = true;
  status.textContent = "Filming the screen. Keep this tab open for about 12 seconds…";
  try {
    const { file, ending } = await filmCover(await openScreen({ ...(await withRoll(current())), fine: true }));
    save(file, `-${field.screen.value === "plain" ? "screen" : field.screen.value}${ending}`);
    status.textContent = "Video downloaded. It starts again smoothly when it is set to loop.";
  } catch {
    status.textContent = "This browser could not film the screen. Try Chrome or Edge, or download the picture.";
  }
  target.disabled = filming = false;
});
$("#still-screen").addEventListener("click", async () => {
  const { canvas } = await onDevice({ ...(await withRoll(current())), fine: true }, 1);
  const face = Object.assign(document.createElement("canvas"), { width: canvas.naturalWidth ?? canvas.width, height: canvas.naturalHeight ?? canvas.height });
  face.getContext("2d").drawImage(canvas, 0, 0);
  save(await new Promise((done) => face.toBlob(done, "image/png")), "-screen.png");
  status.textContent = "Picture downloaded, with a clear background.";
});
$("#copy-live").addEventListener("click", async () => {
  const on = liveOn();
  const code = screenCode(on, safeUrl(field.site.value), field.title.value, await deviceOf(on), screens[on].upright);
  if (code) await copy(code, "Embed code copied. Paste it into any page, and the live website shows there.");
});
$("#download").addEventListener("click", async ({ target }) => {
  target.disabled = true;
  status.textContent = "Making the page…";
  try {
    save(new Blob([buildPage(await dressed(true), await typeface, { scroll: field.scrolls.checked, finished: true })], { type: "text/html" }), "-preview.html");
    status.textContent = "Downloaded. Open the file to see the finished page.";
  } catch {
    status.textContent = "The page could not be made. Check your connection and try again.";
  }
  target.disabled = false;
});

async function copy(text, said) {
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = said;
  } catch {
    status.textContent = "The browser did not allow copying. Allow the clipboard for this page and try again.";
  }
}
const pictureNote = () => (current().pictures.length || field.screen.value !== "plain" ? ` Save the picture too, and keep it as ${fileName()}.webp.` : "");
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
  const canvas = await sectionPicture(true);
  if (!canvas) return void (status.textContent = "This project has no pictures, so the section uses words only.");
  save(await new Promise((done) => canvas.toBlob(done, "image/webp", 0.9)), ".webp");
  status.textContent = "Picture saved. Put it beside your page, or in React's public folder.";
});

const samples = once(async () => (await fetch("samples/samples.json")).json());
async function readSample(id) {
  const all = await samples();
  const open = (file) => () => fetch(`samples/${file}`).then((response) => response.blob());
  const { pictures: list, icon: mark, ...rest } = all[id];
  return { ...rest, sample: true, pictures: list.map(({ file, views, ...picture }) => ({ ...picture, open: open(file), prepared: true, views: views && Object.fromEntries(Object.entries(views).map(([size, name]) => [size, open(name)])) })), icon: mark ? { open: open(mark) } : null };
}
const openSample = (id) => start(() => readSample(id), "Opening the sample…");
for (const button of document.querySelectorAll("[data-sample]")) {
  button.addEventListener("click", () => openSample(button.dataset.sample));
  // The list is small, so it is fetched as soon as someone reaches for a sample.
  for (const name of ["pointerenter", "focus"]) button.addEventListener(name, () => samples().catch(() => {}), { once: true });
}

createPanels(fit);
wakeFront($("#start"), $("#still"));
void showRecent();
void showShared();

// A link such as ?project=name/project or ?project=yoursite.com opens straight into a preview.
const sample = new URLSearchParams(location.search).get("sample");
if (["mockup-maker", "cabra-malawi", "fornax-suites"].includes(sample)) void openSample(sample);
const asked = new URLSearchParams(location.search).get("project") ?? "";
if (asked && openLink(asked)) $("#address").value = asked;
