// Works out what a project is from its files. Nothing here touches the network or the page.

const decode = (text) =>
  text.replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (_, name) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " })[name]);

/** Reads "https://github.com/owner/name", "git@github.com:owner/name.git" or "owner/name". */
export function parseRepo(text) {
  const match = text.trim().match(/^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/|git@github\.com:)?([a-z\d](?:[a-z\d-]*[a-z\d])?)\/([\w.-]+?)(?:\.git)?(?:[/?#].*)?$/i);
  return match && !/^\.+$/.test(match[2]) ? { owner: match[1], repo: match[2] } : null;
}

const small = { api: "API", app: "App", ui: "UI", cli: "CLI", ai: "AI", css: "CSS", html: "HTML", js: "JS", qr: "QR", sdk: "SDK", php: "PHP" };

/** "mockup-maker" becomes "Mockup Maker". */
export const tidyName = (name) =>
  name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .split(/[-_.\s]+/)
    .filter(Boolean)
    .map((word) => small[word.toLowerCase()] ?? word[0].toUpperCase() + word.slice(1))
    .join(" ");

/** Drops Markdown and HTML marks and keeps the words. */
export const plain = (text) =>
  decode(
    text
      .replace(/!\[[^\]]*\](\([^)]*\)|\[[^\]]*\])/g, "")
      .replace(/\[([^\]]*)\](\([^)]*\)|\[[^\]]*\])/g, "$1")
      .replace(/\[([^\[\]]{2,})\]/g, "$1")
      .replace(/<[^>]*>/g, "")
      .replace(/(\*\*|__|~~|`)/g, "")
      .replace(/(^|\W)[*_](\S(?:.*?\S)?)[*_](?=\W|$)/g, "$1$2")
      .replace(/:[a-z_]+:/g, ""),
  )
    .replace(/\s+/g, " ")
    .trim();

const badge = /shields\.io|badge|badgen|travis-ci|codecov|coveralls|circleci|contrib\.rocks|star-history|readme-stats|visitor|buymeacoffee|ko-fi|googleusercontent.*play|app[-_]?store.*\.svg/i;

/** Finds the name, opening words, highlights, pictures and links in a README. */
export function readReadme(source) {
  const text = source.replace(/\r\n/g, "\n").replace(/^---\n[\s\S]*?\n---\n/, "").replace(/<!--[\s\S]*?-->/g, "").replace(/^(```|~~~)[\s\S]*?^\1.*$/gm, "");
  const found = { title: "", intro: [], highlights: [], images: [], links: [] };

  for (const match of text.matchAll(/!\[([^\]]*)\]\(\s*<?([^\s)>]+)>?[^)]*\)|<img\b[^>]*>/gi)) {
    const pick = (name) => match[0].match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i"))?.[1] ?? "";
    const src = decode(match[2] ?? pick("src"));
    if (src && !badge.test(src)) found.images.push({ src, alt: plain(match[2] ? match[1] : pick("alt")) });
  }
  found.links = [...new Set([...text.matchAll(/https?:\/\/[^\s)"'<>\]]+/g)].map(([link]) => link.replace(/[.,;:]+$/, "")))];

  const blocks = text
    .replace(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi, (_, inner) => `\n\n# ${inner.replace(/\s+/g, " ")}\n\n`)
    .replace(/<h([2-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, level, inner) => `\n\n${"#".repeat(level)} ${inner.replace(/\s+/g, " ")}\n\n`)
    .replace(/<\/?(p|div|br|picture|center|table|tr|details|summary)\b[^>]*>/gi, "\n\n")
    .replace(/^(.+)\n=+$/gm, "\n# $1\n")
    .replace(/^(.+)\n-{3,}$/gm, "\n## $1\n")
    .replace(/^(#{1,6} .*)$/gm, "\n$1\n")
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);

  let heading = "";
  let sections = 0;
  for (const block of blocks) {
    const title = block.match(/^(#{1,6})\s+(.*?)\s*#*$/);
    if (title) {
      heading = plain(title[2]);
      if (title[1] === "#" && !found.title) found.title = heading;
      else sections += 1;
      continue;
    }
    if (/^([-*+]|\d+[.)])\s/.test(block)) {
      if (!found.highlights.length && /feature|highlight|what|includes?|why|can do/i.test(heading))
        found.highlights = block.split(/\n(?=(?:[-*+]|\d+[.)])\s)/).map((item) => plain(item.replace(/^([-*+]|\d+[.)])\s+(\[[ x]\]\s*)?/i, ""))).filter(Boolean).slice(0, 8);
      continue;
    }
    if (/^[>|]/.test(block)) continue;
    const words = plain(block);
    // Skips notices, and rows of links or badges, which leave hardly any words behind.
    const unlinked = plain(block.replace(/!?\[(?:[^\[\]]|\[[^\]]*\])*\]\([^)]*\)/g, "").replace(/<a\b[\s\S]*?<\/a>/gi, ""));
    if (/^\W*(warning|note|important|caution|deprecated|archived)\b/i.test(words)) continue;
    if (words.replace(/https?:\S+/g, "").length < 30 || /^[^a-z]*$/i.test(words) || unlinked.length < Math.max(15, words.length * 0.35)) continue;
    if (found.intro.length < 3 && (sections < 2 || !found.intro.length)) found.intro.push(words);
  }
  return found;
}

const skipped = /(^|\/)(node_modules|vendor|\.git|\.next|\.dart_tool|\.gradle|\.idea|\.venv|venv|__pycache__|Pods|target|coverage)(\/|$)/;
/** Files that can hold passwords, keys or people's data. They are dropped before anything is opened. */
const secret = /(^|\/)(\.env[^/]*|[^/]*\.env|\.(npmrc|netrc|pypirc|htpasswd|git-credentials|pgpass)|id_(rsa|dsa|ecdsa|ed25519)[^/]*|(service[-_]?account|credentials?|secrets?|google-services)[^/]*\.(json|ya?ml|toml|txt|ini|xml|php)|[^/]+\.(pem|key|p12|pfx|jks|keystore|ppk|sql|sqlite3?|db|dump|log|bak)|\.(aws|ssh|gnupg|vercel|netlify)(\/.*)?)$/i;
export const isPrivate = (path) => secret.test(path);
export const isSkipped = (path) => skipped.test(path) || isPrivate(path);

/** The files worth opening. Everything else, secrets above all, is left alone. */
const manifests = {
  readme: /(^|\/)readme(\.(md|markdown|txt))?$/i,
  npm: /(^|\/)package\.json$/,
  composer: /(^|\/)composer\.json$/,
  flutter: /(^|\/)pubspec\.yaml$/,
  expo: /(^|\/)app\.json$/,
  gradle: /(^|\/)app\/build\.gradle(\.kts)?$/,
  strings: /(^|\/)src\/main\/res\/values\/strings\.xml$/,
  python: /(^|\/)(requirements\.txt|pyproject\.toml)$/,
  cargo: /(^|\/)Cargo\.toml$/,
  html: /(^|\/)index\.html$/,
};

/** Picks the outermost file of each sort. */
export function pickManifests(paths) {
  const depth = (path) => path.split("/").length;
  return Object.fromEntries(
    Object.entries(manifests).flatMap(([name, pattern]) => {
      const [best] = paths.filter((path) => pattern.test(path) && !isSkipped(path)).sort((a, b) => depth(a) - depth(b) || a.length - b.length);
      return best && depth(best) <= (/gradle|strings/.test(name) ? 8 : 3) ? [[name, best]] : [];
    }),
  );
}

const json = (text) => {
  try {
    return JSON.parse(text ?? "") ?? {};
  } catch {
    return {};
  }
};

const known = {
  next: "Next.js", nuxt: "Nuxt", astro: "Astro", "@angular/core": "Angular", react: "React", vue: "Vue", svelte: "Svelte", expo: "Expo", "react-native": "React Native",
  electron: "Electron", "@tauri-apps/api": "Tauri", three: "Three.js", gsap: "GSAP", "framer-motion": "Framer Motion", motion: "Motion", phaser: "Phaser", tailwindcss: "Tailwind CSS", bootstrap: "Bootstrap",
  express: "Express", fastify: "Fastify", "@nestjs/core": "NestJS", "socket.io": "Socket.IO", "@supabase/supabase-js": "Supabase", firebase: "Firebase", prisma: "Prisma", "@prisma/client": "Prisma", mongoose: "MongoDB", d3: "D3", "chart.js": "Chart.js",
  vite: "Vite", webpack: "Webpack", typescript: "TypeScript", vitest: "Vitest", jest: "Jest", "@playwright/test": "Playwright",
  "laravel/framework": "Laravel", "livewire/livewire": "Livewire", "symfony/framework-bundle": "Symfony", "filament/filament": "Filament",
  flutter_bloc: "Bloc", provider: "Provider", riverpod: "Riverpod", flutter_riverpod: "Riverpod", firebase_core: "Firebase", supabase_flutter: "Supabase", get: "GetX",
  django: "Django", flask: "Flask", fastapi: "FastAPI", numpy: "NumPy", pandas: "Pandas", torch: "PyTorch", tensorflow: "TensorFlow", "opencv-python": "OpenCV", streamlit: "Streamlit", pygame: "Pygame", "scikit-learn": "scikit-learn",
  tokio: "Tokio", bevy: "Bevy", axum: "Axum", clap: "Clap",
};

const yamlValue = (text, name) => text?.match(new RegExp(`^${name}:[ \\t]*["']?([^"'\\n#]+)`, "m"))?.[1].trim() ?? "";
const tagValue = (html, pattern) => plain(html?.match(pattern)?.[1] ?? "");

const has = (paths, pattern) => paths.some((path) => pattern.test(path) && !isSkipped(path));

/** Names the kind of project, which decides how its page is worded and laid out. */
export function kindOf(paths, files = {}) {
  const npm = json(files.npm);
  const needs = { ...npm.dependencies, ...npm.devDependencies };
  if (files.flutter) return "phone app";
  if (needs["react-native"] || needs.expo || needs["@capacitor/core"]) return "phone app";
  if (has(paths, /(^|\/)ProjectSettings\/ProjectVersion\.txt$|\.uproject$|(^|\/)project\.godot$/) || needs.phaser || /pygame|bevy/i.test(`${files.python}${files.cargo}`)) return "game";
  if (needs.electron || needs["@tauri-apps/api"] || needs["@tauri-apps/cli"] || has(paths, /(^|\/)((MainWindow|App)\.xaml|forge\.config\.\w+|electron-builder\.\w+|tauri\.conf\.json|[^/]+\.(vbproj|iss))$/)) return "desktop app";
  if (has(paths, /(^|\/)AndroidManifest\.xml$/)) return "phone app";
  if (has(paths, /\.xcodeproj\//) && !files.npm) return "phone app";
  if (/Topic :: Software Development :: Libraries/.test(files.python ?? "")) return "code library";
  const framework = needs.next || needs.react || needs.vue || needs.svelte || needs.astro || needs["@angular/core"];
  // "main" is filled in for almost every project, so it only means a library when there is no page to open.
  if (npm.main && !npm.bin && !framework && !files.composer && !has(paths, /^((public|src|app|docs)\/)?index\.html$/)) return "code library";
  if (npm.bin || (files.cargo && has(paths, /(^|\/)src\/(main\.rs|bin\/)/)) || /^\s*\[(project\.scripts|\[bin)/m.test(`${files.python}\n${files.cargo}`)) return "command-line tool";
  if (files.html || files.composer || framework) return "website";
  if (npm.main || npm.exports || npm.module) return "code library";
  if (/streamlit|flask|django/i.test(files.python ?? "")) return "website";
  return "project";
}

/** Lists the main tools a project is built with, by name. */
export function toolsOf(paths, files = {}) {
  const npm = json(files.npm);
  const composer = json(files.composer);
  const names = new Set([...Object.keys(npm.dependencies ?? {}), ...Object.keys(npm.devDependencies ?? {}), ...Object.keys(composer.require ?? {})]);
  for (const [, name] of (files.flutter ?? "").matchAll(/^ {2}([a-z_]+):/gm)) names.add(name);
  for (const [, name] of (files.python ?? "").matchAll(/^\s*["']?([a-z][\w-]*)/gim)) names.add(name.toLowerCase());
  for (const [, name] of (files.cargo ?? "").matchAll(/^([a-z][\w-]*)\s*=/gm)) names.add(name);
  const tools = [
    files.flutter && "Flutter",
    has(paths, /(^|\/)ProjectSettings\/ProjectVersion\.txt$/) && "Unity",
    has(paths, /\.uproject$/) && "Unreal Engine",
    has(paths, /(^|\/)project\.godot$/) && "Godot",
    /compose/i.test(files.gradle ?? "") && "Jetpack Compose",
    ...Object.entries(known).map(([name, label]) => names.has(name) && label),
    has(paths, /(^|\/)Dockerfile$/) && "Docker",
  ];
  return [...new Set(tools.filter(Boolean))].slice(0, 10);
}

/** What the project's own files say about its name and purpose. */
export function describe(files = {}) {
  const npm = json(files.npm);
  const composer = json(files.composer);
  const expo = json(files.expo).expo ?? {};
  const android = plain(files.strings?.match(/<string name="app_name"[^>]*>([^<]*)</)?.[1] ?? "");
  const website = tagValue(files.html, /<title[^>]*>([\s\S]*?)<\/title>/i);
  const starter = /^(a new flutter project|vite \+|react app|create next app|laravel|the skeleton application|document$|web site created)/i;
  const first = (...options) => options.find((option) => option && !starter.test(option)) ?? "";
  return {
    name: first(expo.name, android, npm.productName, website.length <= 40 && website),
    description: first(
      npm.description,
      expo.description,
      yamlValue(files.flutter, "description"),
      composer.description,
      tagValue(files.html, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)/i),
      plain(files.cargo?.match(/^description\s*=\s*"([^"]+)/m)?.[1] ?? files.python?.match(/^description\s*=\s*"([^"]+)/m)?.[1] ?? ""),
    ),
    site: /^https?:/.test(npm.homepage ?? "") && !npm.homepage.includes("github.com") ? npm.homepage : "",
  };
}

const places = [
  [/^https:\/\/play\.google\.com\/store\/apps/, "Get it on Google Play"],
  [/^https:\/\/apps\.apple\.com\//, "Download on the App Store"],
  [/^https:\/\/(apps|www)\.microsoft\.com\/.*(store|detail)/, "Get it from Microsoft Store"],
  [/^https:\/\/store\.steampowered\.com\/app\//, "Get it on Steam"],
  [/^https:\/\/[\w-]+\.itch\.io\/./, "Play it on itch.io"],
  [/^https:\/\/f-droid\.org\/.*packages\//, "Get it on F-Droid"],
  [/^https:\/\/www\.npmjs\.com\/package\//, "Get it on npm"],
  [/^https:\/\/pypi\.org\/project\//, "Get it on PyPI"],
  [/\.(apk|exe|msi|dmg)$/i, "Download the app"],
];

/** Finds the place to get an app among a README's links. */
export function storeLink(links) {
  for (const [pattern, label] of places) {
    const url = links.find((link) => pattern.test(link));
    if (url) return { url, label };
  }
  return null;
}

const picture = /\.(png|jpe?g|webp|gif)$/i;
const showy = /screen-?_?shots?|preview|demo|mock-?ups?|showcase|banner|cover|hero|gallery|fastlane\/metadata.*images|ui[-_]/i;
const dull = /icon|logo|favicon|sprite|avatar|badge|mipmap|drawable|test|fixture|placeholder|texture|splash|launch|\.(xcassets|pco)\//i;

/** The most promising pictures among a project's files, best first. */
export const picturesIn = (files) =>
  files
    .filter(({ path, size }) => picture.test(path) && !isSkipped(path) && !dull.test(path) && (size ?? 1e5) > 8000 && (size ?? 0) < 12e6)
    .map((file) => ({ ...file, rank: (showy.test(file.path) ? 0 : 10) + file.path.split("/").length }))
    .filter(({ rank }) => rank < 16)
    .sort((a, b) => a.rank - b.rank || a.path.localeCompare(b.path, undefined, { numeric: true }))
    .slice(0, 10);

/** The app's own icon, at the largest size it comes in. */
export const iconIn = (files) =>
  [/mipmap-xxxhdpi\/ic_launcher\.(png|webp)$/, /AppIcon\.appiconset\/.*1024.*\.png$/, /(^|\/)web\/icons\/Icon-512\.png$/, /(^|\/)assets\/(images\/)?(app[-_]?)?icon\.png$/, /mipmap-xxhdpi\/ic_launcher\.(png|webp)$/, /(^|\/)(apple-touch-icon|logo)\.(png|svg|webp)$/]
    .map((pattern) => files.find(({ path }) => pattern.test(path) && !isSkipped(path)))
    .find(Boolean) ?? null;

const languages = {
  JavaScript: ["#f1e05a", "js jsx mjs cjs"], TypeScript: ["#3178c6", "ts tsx"], HTML: ["#e34c26", "html htm"], CSS: ["#663399", "css"], SCSS: ["#c6538c", "scss sass"], PHP: ["#4f5d95", "php"], Python: ["#3572a5", "py"],
  Java: ["#b07219", "java"], Kotlin: ["#a97bff", "kt kts"], Swift: ["#f05138", "swift"], Dart: ["#00b4ab", "dart"], "C#": ["#178600", "cs"], "C++": ["#f34b7d", "cpp cc hpp"], C: ["#555555", "c h"], Go: ["#00add8", "go"], Rust: ["#dea584", "rs"],
  Ruby: ["#701516", "rb"], Vue: ["#41b883", "vue"], Svelte: ["#ff3e00", "svelte"], Shell: ["#89e051", "sh"], Blade: ["#f7523f", ""], "Visual Basic .NET": ["#945db7", "vb"], Lua: ["#000080", "lua"], GDScript: ["#355570", "gd"],
};
const byEnding = Object.fromEntries(Object.entries(languages).flatMap(([name, [, endings]]) => endings.split(" ").filter(Boolean).map((ending) => [ending, name])));

/** Counts bytes per language from file names, the way GitHub's own bar does. */
export function countLanguages(files) {
  const bytes = {};
  for (const { path, size } of files) {
    const name = /\.blade\.php$/.test(path) ? "Blade" : byEnding[path.split(".").pop().toLowerCase()];
    if (name && !isSkipped(path) && !/(^|\/)(dist|build|public\/build)\/|\.min\./.test(path)) bytes[name] = (bytes[name] ?? 0) + size;
  }
  return bytes;
}

/** Turns bytes into shares, with anything too small to see gathered as "Other". */
export function shareLanguages(bytes) {
  const total = Object.values(bytes).reduce((sum, size) => sum + size, 0);
  if (!total) return [];
  const all = Object.entries(bytes).map(([name, size]) => ({ name, share: (size / total) * 100, colour: languages[name]?.[0] ?? "#8b949e" })).sort((a, b) => b.share - a.share);
  const main = all.filter(({ share }, index) => index < 5 && share >= 2);
  const rest = 100 - main.reduce((sum, { share }) => sum + share, 0);
  return rest >= 0.5 ? [...main, { name: "Other", share: rest, colour: "#8b949e" }] : main;
}

/** Joins what was found into the starting point for a page. */
export function compose({ fallbackName, about = {}, paths, files, bytes, links = {} }) {
  const readme = readReadme(files.readme ?? "");
  const own = describe(files);
  const sort = kindOf(paths, files);
  const kind = /^(website|project)$/.test(sort) && about.topics?.some((topic) => /(^|-)games?$/.test(topic)) ? "game" : sort;
  const store = storeLink(readme.links);
  // "Name - a slogan" and "Name v1.2.3" keep only the name.
  const heading = readme.title.split(/\s+[-–—|]\s+|:\s/)[0].replace(/\s+v?\d+(\.\d+)+\S*$/, "");
  const title = heading && heading.length <= 40 ? heading : own.name || tidyName(fallbackName);
  const sentence = readme.intro[0]?.match(/^.{20,150}?[.!?](?=\s|$)/)?.[0] ?? "";
  const tagline = plain(about.description || own.description || sentence);
  return {
    kind,
    title,
    tagline,
    about: readme.intro.filter((part) => part !== tagline).join("\n\n"),
    highlights: readme.highlights,
    pictures: readme.images,
    tools: toolsOf(paths, files),
    languages: shareLanguages(bytes),
    site: about.homepage || own.site || "",
    store,
    ...links,
  };
}
