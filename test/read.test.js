import assert from "node:assert/strict";
import { fromList } from "../studio/folder.js";
import { canPicture } from "../studio/site.js";
import { test } from "node:test";
import { compose, countLanguages, iconIn, kindOf, parseRepo, picturesIn, pickManifests, plain, readReadme, shareLanguages, storeLink, tidyName, toolsOf } from "../studio/read.js";

test("GitHub addresses are read in every common form", () => {
  const same = { owner: "Robxc", repo: "mockup-maker" };
  for (const text of ["https://github.com/Robxc/mockup-maker", "github.com/Robxc/mockup-maker/", "git@github.com:Robxc/mockup-maker.git", " Robxc/mockup-maker ", "https://github.com/Robxc/mockup-maker/tree/main/studio?x=1#top"])
    assert.deepEqual(parseRepo(text), same, text);
  for (const text of ["", "hello", "https://gitlab.com/a/b", "https://github.com/Robxc", "a/.."]) assert.equal(parseRepo(text), null, text);
});

test("names are tidied", () => {
  assert.equal(tidyName("mockup-maker"), "Mockup Maker");
  assert.equal(tidyName("qr_attendance"), "QR Attendance");
  assert.equal(tidyName("StudentAttendance"), "Student Attendance");
});

test("a README gives its name, words, highlights and pictures, without badges or code", () => {
  const found = readReadme(`<div align="center"><h1>Pocket <b>Garden</b></h1>
<img src="docs/home.png" alt="Home screen"></div>

[![Build](https://img.shields.io/x.svg)](https://ci)

Pocket Garden reminds you to **water** your [plants](https://x.y) before they wilt.

\`\`\`sh
npm install # not a title
\`\`\`

## Features

- Works *offline*
- [x] Shares photos
  with friends

![Settings](./docs/settings.png "Settings")
Get it: https://play.google.com/store/apps/details?id=a.b.`);
  assert.equal(found.title, "Pocket Garden");
  assert.deepEqual(found.intro, ["Pocket Garden reminds you to water your plants before they wilt."]);
  assert.deepEqual(found.highlights, ["Works offline", "Shares photos with friends"]);
  assert.deepEqual(found.images.map(({ src }) => src), ["docs/home.png", "./docs/settings.png"]);
  assert.equal(storeLink(found.links).label, "Get it on Google Play");
});

test("notices and rows of links are not taken for a description", () => {
  const { intro } = readReadme("# A\n\n> [!NOTE]\n> x\n\n**Warning:** This project is no longer looked after by anyone.\n\n[Key Features](#a) • [How To Use](#b) • [Installation](#c)\n\nThe real description of the project is here.");
  assert.deepEqual(intro, ["The real description of the project is here."]);
});

test("libraries and desktop apps are told apart from websites", () => {
  assert.equal(kindOf(["package.json", "lodash.js", "perf/index.html"], { npm: '{"main":"lodash.js"}', html: "<title>x</title>" }), "code library");
  assert.equal(kindOf(["package.json", "server.js", "public/index.html"], { npm: '{"main":"server.js"}', html: "<title>x</title>" }), "website");
  assert.equal(kindOf(["package.json", "packages/app/forge.config.ts"], { npm: '{"devDependencies":{"vite":"1"}}' }), "desktop app");
  assert.equal(kindOf(["pyproject.toml"], { python: '[project]\nclassifiers = ["Topic :: Software Development :: Libraries"]\n[project.scripts]\nflask = "x"' }), "code library");
});

test("a title keeps the name and drops the slogan and version", () => {
  const title = (heading) => compose({ fallbackName: "x", paths: [], files: { readme: `# ${heading}` }, bytes: {} }).title;
  assert.equal(title("Pixelorama - pixelate your dreams!"), "Pixelorama");
  assert.equal(title("lodash v4.18.1"), "lodash");
  assert.equal(title("Spider-Man 2"), "Spider-Man 2");
});

test("words keep their underscores and lose their marks", () => {
  assert.equal(plain("Use `snake_case_name` and _this_ &amp; <b>that</b>"), "Use snake_case_name and this & that");
});

test("every sort of project is recognised", () => {
  const npm = (more) => ({ npm: JSON.stringify(more) });
  assert.equal(kindOf(["pubspec.yaml", "android/app/src/main/AndroidManifest.xml", "web/index.html"], { flutter: "name: a", html: "x" }), "phone app");
  assert.equal(kindOf(["app/src/main/AndroidManifest.xml"]), "phone app");
  assert.equal(kindOf(["A.xcodeproj/project.pbxproj"]), "phone app");
  assert.equal(kindOf(["App.js"], npm({ dependencies: { expo: "1", react: "1" } })), "phone app");
  assert.equal(kindOf(["main.js", "index.html"], { ...npm({ devDependencies: { electron: "1" } }), html: "x" }), "desktop app");
  assert.equal(kindOf(["ProjectSettings/ProjectVersion.txt"]), "game");
  assert.equal(kindOf(["cli.js"], npm({ bin: "cli.js" })), "command-line tool");
  assert.equal(kindOf(["index.js"], npm({ main: "index.js" })), "code library");
  assert.equal(kindOf(["artisan"], { composer: "{}" }), "website");
  assert.equal(kindOf(["notes.txt"]), "project");
});

test("tools are named, and broken files are ignored", () => {
  assert.deepEqual(toolsOf(["Dockerfile"], { npm: '{"dependencies":{"react":"1","left-pad":"1"},"devDependencies":{"vite":"1"}}' }), ["React", "Vite", "Docker"]);
  assert.deepEqual(toolsOf([], { flutter: "name: a\ndependencies:\n  flutter:\n    sdk: flutter\n  provider: ^6" }), ["Flutter", "Provider"]);
  assert.deepEqual(toolsOf([], { npm: "{oops" }), []);
});

test("only safe, outermost files are opened", () => {
  const picked = pickManifests(["node_modules/a/package.json", "web/package.json", "package.json", ".env", "README.md", "docs/README.md"]);
  assert.deepEqual(picked, { readme: "README.md", npm: "package.json" });
});

test("screenshots come before other pictures, and icons are kept apart", () => {
  const files = ["src/photo.png", "docs/screenshots/2.png", "docs/screenshots/1.png", "logo.png", "node_modules/x/screenshot.png", "app/src/main/res/mipmap-xxxhdpi/ic_launcher.png"].map((path) => ({ path, size: 50000 }));
  assert.deepEqual(picturesIn(files).map(({ path }) => path), ["docs/screenshots/1.png", "docs/screenshots/2.png", "src/photo.png"]);
  assert.match(iconIn(files).path, /ic_launcher/);
});

test("language shares add up to the whole", () => {
  const shares = shareLanguages(countLanguages([{ path: "a.dart", size: 900 }, { path: "b.css", size: 95 }, { path: "c.sh", size: 5 }, { path: "node_modules/x.js", size: 9999 }]));
  assert.deepEqual(shares.map(({ name }) => name), ["Dart", "CSS", "Other"]);
  assert.equal(Math.round(shares.reduce((sum, { share }) => sum + share, 0)), 100);
});

test("an app with almost nothing written about it still gets a page", () => {
  const page = compose({ fallbackName: "qr-attendance", paths: ["pubspec.yaml"], files: { flutter: "name: qr\ndescription: A new Flutter project." }, bytes: {} });
  assert.equal(page.title, "QR Attendance");
  assert.equal(page.tagline, "");
  assert.equal(page.kind, "phone app");
});

test("private files in a folder are never opened, not even to look at", async () => {
  const opened = [];
  const file = (path, text) => ({ webkitRelativePath: `shop/${path}`, name: path.split("/").pop(), lastModified: 0, get size() { opened.push(path); return text.length; }, async text() { opened.push(path); return text; } });
  const secrets = [".env", ".env.local", "backend/.env.production", "prod.env", "certs/site.key", "id_rsa", "config/credentials.json", "service-account.json", "backup.sql", "storage/logs/laravel.log", ".npmrc", ".aws/config"];
  const found = await fromList([file("README.md", "# Shop\n\nSells good coffee beans to people in the city.\n\n![Key](.env)"), file("index.html", "<title>Shop</title>"), ...secrets.map((path) => file(path, "PASSWORD=hunter2"))]);
  assert.deepEqual(opened.filter((path) => secrets.includes(path)), []);
  assert.equal(found.leftOut, true);
  assert.equal(found.title, "Shop");
  assert.doesNotMatch(JSON.stringify(found), /hunter2/);
  assert.deepEqual(found.pictures, []);
  assert.equal((await fromList([file("README.md", "# Shop")])).leftOut, false);
});

test("only public websites are pictured", () => {
  for (const good of ["https://example.com/", "http://shop.co.uk/a"]) assert.equal(canPicture(good), true, good);
  for (const bad of ["", "http://localhost/", "http://localhost:3000/", "http://192.168.1.4/", "http://[::1]/", "http://nas.local/", "https://me:pass@example.com/", "https://example.com:8443/", "ftp://example.com/"]) assert.equal(canPicture(bad), false, bad);
});
