// Project Previewer: pictures a public website from top to bottom, so its cover can scroll through it,
// and reads the name and description the website gives itself.
// A Cloudflare Worker on the free plan, with a browser bound as BROWSER. Nothing is kept.

const origins = ["https://robxc.github.io", "http://localhost:4310"];
const perVisitor = 6;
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

// Walks down the page first, so pictures and sections that wait to be seen are there.
const walk = "(async()=>{const s=document.scrollingElement;for(let y=0;y<Math.min(s.scrollHeight,5000);y+=600){scrollTo({top:y,behavior:'instant'});await new Promise(r=>setTimeout(r,120))}scrollTo({top:0,behavior:'instant'})})()";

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
    if (!allowed(request.headers.get("CF-Connecting-IP") ?? "unknown")) return no("Try again later", 429);
    try {
      const answer = await BROWSER.quickAction("snapshot", {
        url,
        viewport: { width: 1440, height: 900 },
        gotoOptions: { waitUntil: "networkidle2", timeout: 25_000 },
        addScriptTag: [{ content: walk }],
        waitForTimeout: 2500,
        bestAttempt: true,
        screenshotOptions: { fullPage: true, type: "webp", quality: 82 },
      });
      if (!answer.ok) return no("Could not be pictured", answer.status === 429 ? 429 : 502);
      const { result } = await answer.json();
      if (!/^[A-Za-z0-9+/]{100,}=*$/.test(result?.screenshot ?? "")) return no("Could not be pictured", 502);
      return Response.json({ ...describe(result.content ?? ""), picture: `data:image/webp;base64,${result.screenshot}` }, { headers });
    } catch (error) {
      console.error(error);
      return no("Could not be pictured", 502);
    }
  },
};
