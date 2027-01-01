// Live Cover: pictures a public website from top to bottom, so its cover can scroll through it,
// and reads the name and description the website gives itself.
// A Cloudflare Worker on the free plan, with a browser bound as BROWSER. Nothing is kept.

const origins = ["https://robxc.github.io", "http://localhost:4310"];
const perVisitor = 12;
const hour = 3_600_000;
// Counted in memory, so it is only a brake. The free plan's own daily limit is the wall.
const seen = new Map();

/** Only addresses anyone can open. What follows "?" can be private, so it is left off. */
export function publicSite(value) {
  try {
    const { protocol, hostname, username, password, port, origin, pathname } = new URL(value);
    const open = /^https?:$/.test(protocol) && !username && !password && !port && /\.[a-z][a-z\d-]+$/i.test(hostname) && !/(^|\.)(localhost|local|test|internal|lan|home|example|invalid)$/i.test(hostname);
    return open && value.length <= 300 ? origin + pathname : null;
  } catch {
    return null;
  }
}

function allowed(who, now = Date.now()) {
  const times = (seen.get(who) ?? []).filter((at) => at > now - hour);
  if (times.length >= perVisitor) return false;
  if (seen.size > 2000) seen.clear();
  seen.set(who, [...times, now]);
  return true;
}

/** The sizes a website can be pictured at, so each device shows the layout it would really get. */
export const sizes = {
  computer: { width: 1440, height: 900 },
  tablet: { width: 1180, height: 814, isMobile: true, hasTouch: true },
  "tablet-upright": { width: 820, height: 1189, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true },
  phone: { width: 390, height: 845, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};

// Walks down the page first, so pictures and sections that wait to be seen are there. Small screens make
// very long pages, and a cover only reaches the first five screens, so the rest is cut off to stay sharp.
export const walk = (size) =>
  `(async()=>{const s=document.scrollingElement,most=${size === "computer" ? 0 : sizes[size].height * 5};for(let y=0;y<Math.min(s.scrollHeight,5000);y+=600){scrollTo({top:y,behavior:'instant'});await new Promise(r=>setTimeout(r,120))}scrollTo({top:0,behavior:'instant'});if(most&&s.scrollHeight>most){document.documentElement.style.cssText+=';height:'+most+'px!important;overflow:hidden!important';document.body.style.cssText+=';position:relative!important;height:'+most+'px!important;min-height:0!important;overflow:clip!important'}})()`;

/** Whether a website lets other sites show it inside them, from the rules it sends. One that names this tool does. */
export function framable(headers) {
  const allowed = headers.get("content-security-policy")?.match(/frame-ancestors([^;,]*)/i)?.[1];
  if (allowed !== undefined) return /(^|\s)(\*|https:)(\s|$)/i.test(allowed) || allowed.includes("https://robxc.github.io");
  return !/deny|sameorigin/i.test(headers.get("x-frame-options") ?? "");
}
// Null when the website did not answer, because then nobody knows.
const ask = (url) => fetch(url, { signal: AbortSignal.timeout(8000) }).then((answer) => {
  void answer.body?.cancel();
  return answer.ok ? framable(answer.headers) : null;
}).catch(() => null);

const pick = (html, ...patterns) => patterns.map((pattern) => html.match(pattern)?.[1]?.trim()).find(Boolean)?.slice(0, 400) ?? "";
/** The website's own name and description, as written. */
export const describe = (html) => ({
  title: pick(html, /<title[^>]*>([^<]*)<\/title>/i),
  description: pick(html, /<meta[^>]+(?:name|property)="(?:og:)?description"[^>]+content="([^"]*)"/i, /<meta[^>]+content="([^"]*)"[^>]+(?:name|property)="(?:og:)?description"/i),
});

export default {
  async fetch(request, { BROWSER }) {
    const origin = request.headers.get("Origin");
    const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", Vary: "Origin" };
    if (origins.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
    const no = (words, status) => new Response(words, { status, headers });

    if (request.method !== "POST") return no("Use POST", 405);
    if (!origins.includes(origin)) return no("Not allowed", 403);
    const url = publicSite((await request.text()).slice(0, 400));
    if (!url) return no("Not a public website", 400);
    const size = new URL(request.url).searchParams.get("size") ?? "computer";
    if (!Object.hasOwn(sizes, size)) return no("Not a size", 400);
    if (!allowed(request.headers.get("CF-Connecting-IP") ?? "unknown")) return no("Try again later", 429);
    try {
      const frames = ask(url);
      const answer = await BROWSER.quickAction("snapshot", {
        url,
        viewport: sizes[size],
        gotoOptions: { waitUntil: "networkidle2", timeout: 25_000 },
        addScriptTag: [{ content: walk(size) }],
        waitForTimeout: 2500,
        bestAttempt: true,
        screenshotOptions: { fullPage: true, type: "webp", quality: 82 },
      });
      if (!answer.ok) return no("Could not be pictured", answer.status === 429 ? 429 : 502);
      const { result } = await answer.json();
      if (!/^[A-Za-z0-9+/]{100,}=*$/.test(result?.screenshot ?? "")) return no("Could not be pictured", 502);
      return Response.json({ ...describe(result.content ?? ""), size, frames: await frames, picture: `data:image/webp;base64,${result.screenshot}` }, { headers });
    } catch (error) {
      console.error(error);
      return no("Could not be pictured", 502);
    }
  },
};
