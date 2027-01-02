// Some websites only run scripts they know, so the steps in walk.js cannot be added to their pages.
// For those, this drives the browser itself, whose own steps are not part of the page. It gives the
// same answer as a snapshot. The free plan opens such a browser once every 20 seconds, so it is kept
// for the websites that need it.
import { sizes } from "./sizes.js";
import { tallest, walk } from "./walk.js";

/** Whether a website's rules, from the headers it sends, turn away a script added to its page. */
export function strict(headers) {
  return (headers.get("content-security-policy") ?? "").split(",").some((policy) => {
    const rules = new Map(policy.split(";").map((rule) => rule.trim().toLowerCase().split(/\s+/)).map(([name, ...sources]) => [name, sources]));
    const sources = rules.get("script-src-elem") ?? rules.get("script-src") ?? rules.get("default-src");
    // A browser ignores 'unsafe-inline' beside a nonce or a hash.
    return rules.has("sandbox") || (!!sources && (!sources.includes("'unsafe-inline'") || sources.some((source) => /^'(nonce-|sha\d|strict-dynamic)/.test(source))));
  });
}

/**
 * What the browser does, as text, because it runs beside the browser and not here. It needs Cloudflare's
 * Puppeteer runner, which keeps its connection open. The plain one drops it after about 3 seconds.
 */
export function drive(url, size) {
  const { width, height, deviceScaleFactor = 1, isMobile: mobile = false, hasTouch: enabled = false } = sizes[size];
  return `async ({ page }) => {
  const browser = await page.createCDPSession();
  const send = (...command) => browser.send(...command);
  const within = (time, work) => Promise.race([work, new Promise((done) => setTimeout(done, time))]);
  const run = (expression, time) => within(time, send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }));
  const calm = new Set();
  let told = () => {};
  browser.on("Page.lifecycleEvent", ({ name, loaderId }) => { if (name === "networkAlmostIdle") { calm.add(loaderId); told(); } });
  await send("Page.enable");
  await send("Page.setLifecycleEventsEnabled", { enabled: true });
  await send("Page.setBypassCSP", { enabled: true }).catch(() => {});
  await send("Emulation.setDeviceMetricsOverride", ${JSON.stringify({ width, height, deviceScaleFactor, mobile })});
  await send("Emulation.setTouchEmulationEnabled", ${JSON.stringify({ enabled })});
  const { loaderId, errorText } = await send("Page.navigate", { url: ${JSON.stringify(url)} });
  if (errorText) return {};
  await within(25000, new Promise((done) => { told = () => { if (calm.has(loaderId)) done(); }; told(); }));
  await run(${JSON.stringify(walk(size))}, 9000);
  await new Promise((done) => setTimeout(done, 300));
  const head = await run("document.head.outerHTML", 3000);
  const { cssContentSize } = await send("Page.getLayoutMetrics");
  const clip = { x: 0, y: 0, width: ${width}, height: Math.min(Math.ceil(cssContentSize.height), ${tallest(size)}), scale: 1 };
  const { data } = await send("Page.captureScreenshot", { format: "webp", quality: 82, captureBeyondViewport: true, clip });
  return { screenshot: data, content: head?.result?.value ?? "" };
}`;
}
