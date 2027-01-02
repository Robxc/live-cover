// What the picture service does on a page before it takes the picture, as text, because it runs there.
// It walks down first, so pictures and sections that wait to be seen are there. Some websites show a
// section only while it is on screen, or hold one still while the visitor scrolls. In one tall picture
// those would leave empty space, so each part is kept as it looked in view and that space is closed.
// Pop-ups and cookie notices are only hidden: nothing is pressed, so nothing is agreed to.
import { sizes } from "./sizes.js";

/** How long the page gets for all of it, in milliseconds. */
export const settle = 5000;

// Small screens make very long pages, and a cover only reaches the first five screens, so the rest is
// cut off to stay sharp. No browser can save a WebP picture taller than 16,383 pixels, so the longest
// pages from a computer are cut off just before that.
export const tallest = (size) => (size === "computer" ? 16_000 : sizes[size].height * 5);

export const walk = (size) => `(async () => {
  const most = ${tallest(size)};
  const page = document.scrollingElement, high = innerHeight, best = new Map(), began = performance.now();
  const rest = (time) => new Promise((done) => setTimeout(done, time));
  const go = (top) => scrollTo({ top, behavior: "instant" });
  const look = (style) => ({ opacity: style.opacity, visibility: style.visibility, transform: style.transform, translate: style.translate, scale: style.scale, rotate: style.rotate, filter: style.filter, "clip-path": style.clipPath });
  // How each part looks when it is most visible, and then nearest the middle of the screen.
  const note = (first) => {
    for (const part of document.body.querySelectorAll("*")) {
      const kept = best.get(part);
      if (kept === null) continue;
      const box = part.getBoundingClientRect();
      if (!box.width || !box.height || box.bottom <= 0 || box.top >= high || box.right <= 0 || box.left >= innerWidth) continue;
      const middle = (box.top + box.bottom) / 2;
      // The first screen is pictured from the top, so it is right as it is.
      if (first) { if (middle < high) best.set(part, null); continue; }
      const style = getComputedStyle(part);
      const seen = style.visibility === "hidden" ? 0 : Number(style.opacity), off = Math.abs(middle - high / 2);
      if (!kept || seen > kept.seen + 0.01 || (seen > kept.seen - 0.01 && off < kept.off - 1)) best.set(part, { seen, off, look: look(style) });
    }
  };
  const covers = ({ width, height }) => width >= innerWidth * 0.9 && height >= high * 0.9;
  // Some websites scroll a tall page inside a frame that is fixed to the screen.
  const inside = (part) => covers(part.getBoundingClientRect()) && [...part.children].find((child) => child.offsetHeight > high * 1.5);
  // What opens over a page on its own: a dialog, a see-through sheet across it, or a cookie notice.
  const dialogs = 'dialog,[aria-modal="true"],[role="dialog"],[role="alertdialog"]';
  const clear = () => {
    const front = document.elementsFromPoint(innerWidth / 2, high / 2)[0];
    let hidden = 0;
    for (const part of document.body.querySelectorAll("*")) {
      const style = getComputedStyle(part);
      if (style.position !== "fixed" && !part.matches("dialog[open]")) continue;
      const box = part.getBoundingClientRect();
      if (!box.width || !box.height || style.visibility === "hidden" || inside(part) || part.querySelector("main")) continue;
      const colour = style.backgroundColor, clearly = colour.startsWith("rgba(") && !colour.endsWith(", 0)");
      const sheet = covers(box) && part.contains(front) && Number(style.zIndex) > 0 && (clearly || style.backdropFilter !== "none");
      const words = part.innerText ?? "";
      const notice = words.length < 3000 && /cookie|consent|gdpr/i.test(words) && part.querySelector("button,a,[role=button]") && !part.matches("nav,header") && !part.querySelector("nav");
      if (!part.matches(dialogs) && ![...part.querySelectorAll(dialogs)].some((one) => one.offsetHeight) && !sheet && !notice) continue;
      part.style.setProperty("display", "none", "important");
      hidden += 1;
    }
    // A pop-up often stops the page behind it from scrolling.
    if (hidden) for (const part of [document.documentElement, document.body]) {
      const style = getComputedStyle(part);
      if (style.overflowY === "hidden") part.style.setProperty("overflow-y", "visible", "important");
      if (style.position === "fixed") part.style.setProperty("position", "static", "important");
    }
  };
  clear();
  note(true);
  const step = Math.round(high * 0.4);
  for (let top = 0; top < Math.min(page.scrollHeight, 5000) && performance.now() - began < 3000; top += step) {
    go(top);
    await rest(90);
    if (top) note();
  }
  go(0);
  await rest(350);
  clear();
  for (const part of document.body.querySelectorAll("*")) {
    const inner = getComputedStyle(part).position === "fixed" && inside(part);
    if (!inner) continue;
    part.style.cssText += ";position:relative!important;inset:auto!important;height:auto!important;overflow:clip!important";
    inner.style.cssText += ";transform:none!important";
  }
  // Bars that float over the page belong to one moment of scrolling, not to a place on it.
  const floats = (part) => { for (; part; part = part.parentElement) if (getComputedStyle(part).position === "fixed") return true; return false; };
  const rules = [];
  let count = 0;
  for (const [part, kept] of best) {
    if (!kept || !part.isConnected) continue;
    const now = look(getComputedStyle(part));
    // Only what has gone again is brought back. Everything else is right as the website left it.
    if (kept.seen - (now.visibility === "hidden" ? 0 : Number(now.opacity)) < 0.05 || floats(part)) continue;
    const changed = Object.keys(now).filter((name) => now[name] !== kept.look[name]);
    part.setAttribute("data-live-cover", ++count);
    rules.push('[data-live-cover="' + count + '"]{transition:none!important;' + changed.map((name) => name + ":" + kept.look[name] + "!important").join(";") + "}");
  }
  // Made this way, a website's own rules about styles do not turn it away.
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(rules.join(""));
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  // A section held still sits in a much taller box, whose empty rest is only there to scroll through.
  const empty = (part) => {
    const style = getComputedStyle(part);
    return !part.innerText?.trim() && !part.matches("img,video,canvas,svg,iframe,input") && !part.querySelector("img,video,canvas,svg,iframe,input") && style.backgroundImage === "none" && style.backgroundColor.endsWith(", 0)") && style.borderTopWidth === "0px";
  };
  for (const part of document.body.querySelectorAll("*")) {
    if (part.matches(".pin-spacer")) part.style.setProperty("padding-bottom", "0", "important");
    if (getComputedStyle(part).position !== "sticky") continue;
    const box = part.parentElement, before = box.offsetHeight, need = part.offsetHeight;
    if (need < high * 0.5 || before < need + high * 0.3) continue;
    const was = box.style.cssText;
    box.style.cssText += ";height:auto!important;min-height:0!important";
    if (box.offsetHeight < need) box.style.cssText = was;
    else for (const other of box.children) if (other !== part && other.offsetHeight && empty(other)) other.style.setProperty("display", "none", "important");
  }
  if (page.scrollHeight > most) {
    document.documentElement.style.cssText += ";height:" + most + "px!important;overflow:hidden!important";
    document.body.style.cssText += ";position:relative!important;height:" + most + "px!important;min-height:0!important;overflow:clip!important";
  }
})()`;
