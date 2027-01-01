import { pageScript, pageScriptHash } from "./autoscroll.js";
import { isTall } from "./device.js";
import { glideStyles } from "./glide.js";
import { textOn, visibleOn } from "./theme.js";

const escape = (text) => String(text ?? "").replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt(0)};`);

/** Only web addresses are ever linked. */
export function safeUrl(text) {
  try {
    const url = new URL(/^[a-z][\w+.-]*:/i.test(text) ? text : `https://${text}`);
    return /^https?:$/.test(url.protocol) && url.hostname.includes(".") ? url.href : "";
  } catch {
    return "";
  }
}

const link = (url, words, style = "") => {
  const address = safeUrl(url);
  return address ? `<a${style && ` class="${style}"`} href="${escape(address)}" target="_blank" rel="noopener">${escape(words)}</a>` : "";
};

/** Shows a page that is already online inside another site, so there is only one copy to update. */
export function embedCode(address, title) {
  const url = safeUrl(address);
  return url && `<iframe src="${escape(url)}" title="${escape(title)}" loading="lazy" style="display:block;width:100%;height:min(720px,85vh);border:0;border-radius:12px"></iframe>`;
}

const home = "https://robxc.github.io/live-cover/screen/";
/** The live website on a device, for any site. It needs nothing online but the website itself. */
export const screenQuery = (on, site) => `?${new URLSearchParams({ on, site })}`;
export function screenCode(on, site, title, { width, height }, upright) {
  const url = safeUrl(site);
  return url.startsWith("https:") ? `<iframe src="${escape(home + screenQuery(on, url))}" title="${escape(title)}, live" loading="lazy" style="display:block;width:100%;${upright ? "max-width:480px;margin-inline:auto;" : ""}aspect-ratio:${width}/${height};border:0;color-scheme:light"></iframe>` : "";
}

const image = (picture, extra = "") => `<img src="${picture.src}" width="${picture.width}" height="${picture.height}" alt="${escape(picture.alt)}"${extra}>`;
// "mounted" is the picture already on a device made in Blender.
const shot = (picture, extra) =>
  picture.moving ? movingShot(picture) :
  picture.mounted ? image({ ...picture.mounted, alt: picture.alt }, ` class="device" style="--shape:${(picture.mounted.width / picture.mounted.height).toFixed(3)}"${extra ?? ""}`) : image(picture, `${isTall(picture) ? ' class="tall"' : ""}${extra ?? ""}`);

// A tall picture moves behind the glass, and the device with a clear screen lies over it.
const movingShot = ({ alt, moving: { src, width, height, ratio, further, frame, style }, ...picture }) =>
  `<div class="moves${frame ? " device" : ""}${isTall(picture) ? " tall" : ""}" role="img" aria-label="${escape(alt)}" style="aspect-ratio:${frame ? `${frame.width}/${frame.height}` : ratio};${frame ? `--shape:${(frame.width / frame.height).toFixed(3)};` : ""}--end:-${((further / (1 + further)) * 100).toFixed(3)}%"><div class="glass" style="${style || "inset:0;border-radius:inherit"}"><img src="${src}" width="${width}" height="${height}" alt=""></div>${frame ? `<img src="${frame.src}" width="${frame.width}" height="${frame.height}" alt="">` : ""}</div>`;

const looks = {
  colour: (accent) => ({ hero: accent, onHero: textOn(accent), paper: "#ffffff", text: "#16181a", soft: "#52595e", line: "#d9dddf", button: textOn(accent), onButton: accent }),
  light: (accent) => ({ hero: "#f1f3f4", onHero: "#16181a", paper: "#ffffff", text: "#16181a", soft: "#52595e", line: "#d9dddf", button: accent, onButton: textOn(accent) }),
  dark: (accent) => ({ hero: "#0f1113", onHero: "#f3f5f6", paper: "#17191c", text: "#f3f5f6", soft: "#adb5ba", line: "#33383d", button: accent, onButton: textOn(accent) }),
};

function styles({ look, accent, title }) {
  const c = looks[look](accent);
  // Long names get smaller type, and so do names with one very long word.
  const longest = Math.max(...title.split(/\s+/).map((word) => word.length), title.length / 2.2, 5);
  const size = Math.min(8.5, 70 / longest).toFixed(2);
  return `*{box-sizing:border-box}html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;background:${c.paper};color:${c.text};font:400 18px/1.6 Archivo,system-ui,sans-serif}
h1,h2,p,ul,dl,dd,figure{margin:0;padding:0}img{display:block;max-width:100%;height:auto}
::selection{background:${accent};color:${textOn(accent)}}a{color:inherit;text-underline-offset:.2em}
:focus-visible{outline:3px solid ${visibleOn(accent, c.paper)};outline-offset:3px}header :focus-visible{outline-color:${c.onHero}}
.in{width:min(1160px,100% - 40px);margin-inline:auto}
header{background:${c.hero};color:${c.onHero}}
.top{padding-block:clamp(48px,9vw,112px) clamp(36px,5vw,64px)}
.icon{width:88px;height:88px;margin-bottom:28px;border-radius:20px;object-fit:cover;box-shadow:0 0 0 1px rgb(255 255 255/.25),0 6px 20px rgb(0 0 0/.25)}
h1{max-width:14ch;font-size:clamp(2.4rem,${size}vw,6rem);font-weight:850;font-stretch:125%;line-height:1;letter-spacing:-.03em;overflow-wrap:break-word;text-wrap:balance}
.line{max-width:44ch;margin-top:24px;font-size:clamp(1.15rem,2.2vw,1.5rem);line-height:1.4;text-wrap:pretty}
.go{display:flex;flex-wrap:wrap;gap:12px;margin-top:32px}
.go a{display:inline-flex;align-items:center;min-height:52px;padding:0 24px;border:2px solid ${look === "colour" ? c.onHero : "currentColor"};border-radius:8px;font-weight:700;text-decoration:none}
.go a:first-child{border-color:${c.button};background:${c.button};color:${c.onButton}}.go a:hover{opacity:.84}
.lead{position:relative}.lead::after{content:"";position:absolute;inset:auto 0 0;height:38%;background:${c.paper}}
.lead .in{position:relative;z-index:1}.lead .in>*{width:100%;border-radius:12px;box-shadow:0 24px 60px rgb(0 0 0/.28)}
.lead .in:not(.phones)>:not(.device){background:${c.paper}}.lead .in:not(.phones)>.device{width:min(100%,1040px,var(--shape,2)*800px);margin-inline:auto;border-radius:0;box-shadow:none}
.phones{display:flex;align-items:flex-start;justify-content:center;gap:0}.phones:has(>.tall:not(.device)){gap:clamp(14px,3vw,40px)}
.phones>*,.lead .phones>*{flex:0 1 380px;width:33%;min-width:0;border-radius:0;box-shadow:none}.lead .phones>.tall:not(.device){flex-basis:290px;border-radius:18px;box-shadow:0 24px 60px rgb(0 0 0/.3)}
.phones>:nth-child(2):not(:last-child){z-index:1;margin-top:clamp(20px,5vw,64px)}
main>section{padding-block:clamp(48px,7vw,88px)}main>section+section{border-top:1px solid ${c.line}}
h2{margin-bottom:24px;font-size:clamp(1.5rem,3vw,2.1rem);font-weight:800;font-stretch:112%;line-height:1.15;letter-spacing:-.015em}
.about{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:40px clamp(40px,8vw,120px)}
.words{display:grid;gap:18px;max-width:64ch;font-size:1.12rem}
dl{display:grid;align-content:start;gap:16px}dt{color:${c.soft};font-size:.95rem}dd{font-weight:650}
.points{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px 48px;list-style:none}
.points li{padding-top:14px;border-top:3px solid ${visibleOn(accent, c.paper)}}
.shots{columns:2;column-gap:24px}.shots figure{break-inside:avoid;margin-bottom:24px}.shots.one{columns:1}
.shots figure>:is(img,.moves:not(.device)){width:100%;border:1px solid ${c.line};border-radius:10px}
.shots+.row{margin-top:24px}.row{display:flex;flex-wrap:wrap;justify-content:center;gap:20px}.row>*{flex:0 1 270px;min-width:0;align-self:flex-start}.row>.tall:not(.device){border-radius:16px}
figcaption{padding-top:8px;color:${c.soft};font-size:.95rem}
.live{width:100%;height:min(720px,80vh);border:1px solid ${c.line};border-radius:12px;background:#fff}
.tools{display:flex;flex-wrap:wrap;gap:4px 28px;font-size:1.3rem;font-weight:700;list-style:none}
.bar{display:flex;gap:3px;height:14px;margin-top:32px;overflow:hidden;border-radius:7px}.bar i{min-width:4px}
.key{display:flex;flex-wrap:wrap;gap:6px 24px;margin-top:14px;color:${c.soft};list-style:none}.key i{display:inline-block;width:11px;height:11px;margin-right:8px;border-radius:50%}
footer{padding-block:32px;border-top:1px solid ${c.line};color:${c.soft}}footer .in{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px 24px}
@media(max-width:720px){body{font-size:17px}.about{grid-template-columns:1fr}.shots{columns:1}.lead .phones{width:100%}.lead .phones>*{width:50%;flex-basis:50%}.phones>:nth-child(3){display:none}.phones>:nth-child(2):not(:last-child){margin-top:24px}.phones>:only-child{flex-basis:78%}.row{gap:12px}.row>*{flex:0 1 calc(50% - 6px)}.icon{width:68px;height:68px;border-radius:16px}}
${glideStyles}
#scroll{position:fixed;right:16px;bottom:16px;z-index:2;min-height:44px;padding:0 18px;border:1px solid rgb(255 255 255/.3);border-radius:8px;background:rgb(16 18 20/.88);color:#fff;font:700 15px Archivo,system-ui,sans-serif;cursor:pointer}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}@media print{#scroll{display:none}}`;
}

const when = (date) => (date && !Number.isNaN(Date.parse(date)) ? new Date(date).toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : "");

/**
 * Builds the preview website as one HTML document. With `scroll` the page moves by itself. A
 * `finished` page also gets the script when only its screens move. It is the only script its rules allow. Nothing found in a project can run.
 * A `preview` may also show the quick copies of its pictures, which only exist while this site is open.
 */
export function buildPage(project, font = "", { scroll = false, finished = scroll, preview = false } = {}) {
  const { title, tagline, about, highlights, pictures, icon, tools, languages, links, live, facts } = project;
  const tall = pictures.filter(isTall);
  const wide = pictures.filter((picture) => !isTall(picture));
  // An app leads with up to three phones, anything else with its first picture.
  const phonesLead = pictures.length > 0 && isTall(pictures[0]);
  const lead = phonesLead ? tall.slice(0, 3) : pictures.slice(0, 1);
  const rest = { tall: tall.filter((p) => !lead.includes(p)), wide: wide.filter((p) => !lead.includes(p)) };
  const figure = (picture) => `<figure>${shot(picture, ' decoding="async"')}${picture.alt ? `<figcaption>${escape(picture.alt)}</figcaption>` : ""}</figure>`;
  const buttons = links.map(({ url, label }) => link(url, label)).join("");
  const details = facts.filter(({ value }) => value).map(({ label, value }) => `<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join("");
  const words = about.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean).map((part) => `<p>${escape(part)}</p>`).join("");
  const site = live ? safeUrl(live) : "";
  const runs = scroll || (finished && pictures.some(({ moving }) => moving));

  const sections = [
    (words || details) && `<section><div class="in about"><div class="words">${words || `<p>${escape(tagline || title)}</p>`}</div>${details && `<dl>${details}</dl>`}</div></section>`,
    highlights.length && `<section><div class="in"><h2>What it does</h2><ul class="points">${highlights.map((point) => `<li>${escape(point)}</li>`).join("")}</ul></div></section>`,
    site && `<section><div class="in"><h2>Try it here</h2><iframe class="live" src="${escape(site)}" title="${escape(title)}, live" loading="lazy" sandbox="allow-scripts allow-same-origin allow-forms allow-popups"></iframe></div></section>`,
    (rest.wide.length || rest.tall.length) &&
      `<section><div class="in"><h2>A closer look</h2>${rest.wide.length ? `<div class="shots${rest.wide.length === 1 ? " one" : ""}">${rest.wide.map(figure).join("")}</div>` : ""}${rest.tall.length ? `<div class="row">${rest.tall.map((p) => shot(p, ' decoding="async"')).join("")}</div>` : ""}</div></section>`,
    (tools.length || languages.length) &&
      `<section><div class="in"><h2>Made with</h2>${tools.length ? `<ul class="tools">${tools.map((tool) => `<li>${escape(tool)}</li>`).join("")}</ul>` : ""}${
        languages.length
          ? `<div class="bar" aria-hidden="true">${languages.map(({ share, colour }) => `<i style="flex:${share.toFixed(2)};background:${colour}"></i>`).join("")}</div><ul class="key">${languages.map(({ name, share, colour }) => `<li><i style="background:${colour}"></i>${escape(name)} ${share < 1 ? "under 1" : Math.round(share)}%</li>`).join("")}</ul>`
          : ""
      }</div></section>`,
  ].filter(Boolean);

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; ${runs ? `script-src '${pageScriptHash}'; ` : ""}img-src data:${preview ? " blob:" : ""}; font-src data:; style-src 'unsafe-inline'; frame-src https: http:; base-uri 'none'; form-action 'none'">
<title>${escape(title)}</title>
<meta name="description" content="${escape(tagline)}">
${icon ? `<link rel="icon" href="${icon.src}">` : ""}
<style>${font && `@font-face{font-family:Archivo;src:url(${font}) format("woff2");font-weight:100 900;font-stretch:62% 125%}`}</style>
<style>${styles(project)}</style>
</head>
<body${scroll ? " data-scroll" : ""}>
<header><div class="in top">${icon ? `<img class="icon" src="${icon.src}" width="${icon.width}" height="${icon.height}" alt="">` : ""}<h1>${escape(title)}</h1>${tagline ? `<p class="line">${escape(tagline)}</p>` : ""}${buttons && `<div class="go">${buttons}</div>`}</div>${
    lead.length ? `<div class="lead"><div class="in${phonesLead ? " phones" : ""}">${lead.map((p) => shot(p)).join("")}</div></div>` : ""
  }</header>
<main>${sections.join("\n")}</main>
<footer><div class="in"><span>${escape(title)}</span>${links[0] ? link(links[0].url, links[0].label) : ""}</div></footer>${runs ? `
<button id="scroll" type="button" hidden>Pause scroll</button>
<script>${pageScript}</script>` : ""}
</body>
</html>`;
}

export { when };
