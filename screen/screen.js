// Shows a live website on one of the devices, for other sites to embed: ?on=laptop&site=https://example.com
import { layOver } from "../studio/device.js";
import { viewOf } from "../studio/live.js";

const main = document.querySelector("main");
const view = viewOf(new URLSearchParams(location.search));

if (!view) {
  main.append(Object.assign(document.createElement("p"), { textContent: "This screen needs the address of a website, starting with https://" }));
} else {
  const { on, site, width } = view;
  const device = (await (await fetch("../devices/devices.json")).json())[on];
  main.style.setProperty("--shape", device.width / device.height);
  const glass = Object.assign(document.createElement("div"), { className: "glass" });
  glass.style.cssText = layOver(device);
  const page = Object.assign(document.createElement("iframe"), { src: site, title: `${new URL(site).hostname}, live` });
  page.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-popups");
  page.style.width = `${width}px`;
  page.style.height = `${Math.round(width / device.ratio)}px`;
  glass.append(page);
  main.append(glass, Object.assign(new Image(device.width, device.height), { src: `../devices/${on}-frame.webp`, alt: "" }));
  // The website is laid out at the size the device would really have, then made smaller to fit the glass.
  new ResizeObserver(() => { page.style.transform = `scale(${glass.offsetWidth / width})`; }).observe(glass);
}
