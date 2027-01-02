# Live Cover

**[Open Live Cover](https://robxc.github.io/live-cover/)**

[![Tests](https://github.com/Robxc/live-cover/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/Robxc/live-cover/actions/workflows/tests.yml)

![Covers made with Live Cover: Fornax Suites on a laptop, Cabra Malawi on three phones, and the Mockup Maker on a laptop](samples/preview.webp)

Makes a cover of your website or app that scrolls by itself, for a portfolio or project gallery. Start from a GitHub link, a live website or a project folder, and download it on a laptop, tablet or phone as a video, or as a page, a cover or a section for a website you already have. Free, with no account. Folders are never uploaded, and no project code is run.

## What is Live Cover?

Live Cover is a free tool for creating interactive covers of your website or app. Your project appears on a laptop, tablet, phone, vintage TV, billboard or another screen. The cover scrolls from top to bottom, then starts again.

Visitors can take over at any time. They can pause it, scroll the page, open the links, and use the real website inside the preview if you turn that on and the site allows it.

It can be a page of its own, or sit inside a portfolio or project gallery. The same scrolling cover also comes as a short video, and as a still picture for places that only take an image.

## Why does your project need one?

Many good projects are passed over because people can't tell what they are. A page of code or a bare link doesn't show much, and not everyone will install an app or read a long README to find out.

- **People see what you built straight away.** The screen scrolls through your project for them, so they don't need to run it, sign up or read code.
- **Everyone can follow it.** Clients and employers who don't write code can still understand your work.
- **Work that is hard to share can still be shown.** Phone apps, private projects and unfinished ideas can be shown through screenshots, without giving out the code.
- **Your projects look like they belong together.** Each one gets the same care, so your portfolio is easier to look through.
- **It saves time.** The tool finds the words, pictures and colours in your project, so you start with a finished layout and only change what you want.

It is useful for developers, designers, students, freelancers and teams, whether you have one project or twenty.

**Example:** you built a phone app for a class. Your portfolio only has a GitHub link, so visitors see a list of files. With a preview, they watch it scroll through the app's screens on phones, read one sentence about what it does, and can press a button to open it.

Only need a picture of a design on a laptop, poster, mug or sign? Use the [Mockup Maker](https://robxc.github.io/mockup-maker/).

## Use it

1. **Choose a project.** Paste a public GitHub link, or the address of a live website. For a private project, choose its folder.
2. **Check what it found.** Change the words, pictures, links and colour until they are right. Under **Shown on**, pick the screen your project appears on.
3. **Pick what to make.** Switch between a screen, a page, a cover and a section above the preview. For a screen, choose **Laptop**, **Tablet** or **Phone** beside it. The screens scroll by themselves. Press **Pause scroll** to stop them.
4. **Take it with you.** Download the video, page or cover, or copy the code.

Not sure what to expect? Open a sample from Robert's portfolio: [Fornax Suites](https://robxc.github.io/live-cover/?sample=fornax-suites), [Cabra Malawi](https://robxc.github.io/live-cover/?sample=cabra-malawi) or the [Mockup Maker](https://robxc.github.io/live-cover/?sample=mockup-maker).

To link straight to a preview, add the project to the address: `?project=name/project` or `?project=yoursite.com`.

## What you can make

| | What it is | Where it goes |
| --- | --- | --- |
| **Screen** | Your project on one laptop, tablet or phone: a 12-second video, a still picture with a clear background, or the live website itself | Any page or project you want it in |
| **Page** | The interactive cover with its scrolling screens, then the details, as one HTML file with its pictures and typeface inside | Name it `index.html` and put it on any web host, such as GitHub Pages |
| **Cover** | A 12-second video that scrolls, or a still PNG, both 1600 × 1000 | A portfolio card or a post |
| **Section** | HTML, or a React component, in three layouts. Its picture is still | A website you already have |

### One project on a laptop, tablet and phone

Once a website has been pictured, choose **Screen**, then **Laptop**, **Tablet** or **Phone**. The website is pictured again at that size, so each one shows the layout its visitors would really see. Every other device is under **Shown on**.

Then choose how to use it:

- **Video:** an MP4 that works anywhere, even if the website goes offline. Browsers that can't make an MP4 save a WebM instead.
- **Live website:** an embed code that shows the real website on the device. Visitors can scroll and use it, and it is always up to date. It needs the website to stay online and to allow being shown inside other sites; the tool tells you when it doesn't.

### Where the scroll comes from

Every project gets a scrolling cover, and you don't have to prepare anything. The tool uses the first of these it finds:

1. **The website.** For a website link, or a public GitHub project with a website, it takes a picture of the whole site from top to bottom. For a folder, press **Picture my website**.
2. **Screenshots.** The project's pictures are joined into one scroll. A full-page screenshot you add works best.
3. **The project's own words.** With no pictures at all, its name, features and tools are laid out as pages.

An app or a private site can't be opened by the tool, so those use screenshots or words. Turn the scroll off under **Shown on**.

### Update once, everywhere

1. Choose **Download page** and put the file online, for example with GitHub Pages.
2. Open **Show it on other sites**, enter that address, and choose **Copy embed code**.
3. Paste the code into every site that should show the preview.

The sites all show the same online copy. Replace that file, keeping its address, and they all show the new version. Some hosts keep the old one for a few minutes; GitHub Pages takes up to about 10.

Copied sections and downloaded covers are separate copies, so they do not update by themselves.

### Add a section to your site

**HTML:** choose **Copy HTML** and paste it into your page. Choose **Save picture** and keep the file beside the page.

**React:** with [shadcn](https://ui.shadcn.com/docs/cli) set up, install the component once:

```sh
npx shadcn@latest add https://robxc.github.io/live-cover/r/project-section.json
```

Or copy [`project-section.tsx`](r/project-section.tsx) into `components`. It needs nothing else. Then choose **Copy React**, paste the code where you want the section, and put the picture in `public`.

Sections use your site's own typeface and adjust to the space they are given.

### Keep recent previews

Tick **Keep it on my front page** to keep a preview under **Your previews**, and open it later to carry on. It is off until you choose it. Up to six are kept, in your browser only: nobody else sees them, and clearing the browser's data removes them.

### Show it to everyone

Open **Show it to everyone** and choose **Approve and share** to put a preview under **Recent previews**, where every visitor sees it. Only its cover, name, short description, kind and link are sent. The newest six are shown.

Whoever shared a preview can update it or take it down from the same browser. Visitors can report one, and three reports hide it.

## What it finds

- **Name and description:** from the README and the project's own files.
- **Kind of project:** websites, phone and desktop apps, games, command-line tools and code libraries.
- **Pictures:** README images first, then screenshots in the project.
- **Links:** the website, app stores, downloads and code.
- **Tools, languages and colour.**

## Good to know

- An app cannot run inside a web page, so apps are shown through their screenshots.
- From a website link, the tool only has the site's name, description and picture. Add the rest yourself, or use the GitHub link.
- Websites that need a sign-in, or that turn away automatic visitors, can't be pictured.
- A website can be shown live inside the page, but some sites do not allow it.
- GitHub lets each visitor look up about 15 projects an hour. Folders have no limit.
- From a folder, only the README, a few description files such as `package.json`, and pictures are opened. Files that can hold secrets, such as `.env`, keys, logs and database copies, are dropped first and never opened.
- To picture a website, only its public address is sent, without anything after a `?`. It goes to our own small service ([`cloudflare/pictures.js`](cloudflare/pictures.js)), which keeps nothing.
- Pop-ups and cookie notices are hidden in the picture. Nothing in them is pressed or accepted. The live website itself still shows them.
- A very long page is pictured down to its first five screens on a tablet or phone.
- Everyone shares about 10 minutes of picture time a day. After that, covers use screenshots or words until the next day.
- Everything that moves has a pause button, and stays still for people who ask their device for less motion. To make the whole page scroll too, tick **Scroll the whole page by itself** under **Links**.
- Pages allow one script, for that movement, so nothing written in a project can run.

## Mockups made in Blender

![Projects on a vintage TV, a roll-up banner, a 1980s computer, a billboard, a dark laptop and a street screen](samples/screens.webp)

Every screen is a 3D model, lit and rendered in Blender with a clear background and a real shadow:

| Computers | Phones | Vintage | Outdoors and events |
| --- | --- | --- | --- |
| Laptop | Phone | 1980s computer | Billboard |
| Dark laptop | Android phone | 1970s TV | Street screen |
| Monitor | | | Roll-up banner |
| Tablet, on its side or upright | | | |

Phones, the street screen and the banner show up to three app screens side by side. Any website or app can go on any of them.
 The tool works out where the screen is in the render and adds your screenshot as light, so the glass still reflects a little.

Want your own product or scene? You can [ask for a custom Blender image](https://robert-showcase.vercel.app/#contact), for a fee.

## Run it yourself

Use Node.js 22 or 24 (both tested automatically). There is nothing to install.

```sh
git clone https://github.com/Robxc/live-cover.git
cd live-cover
npm start
```

Open [http://localhost:4310](http://localhost:4310) in your browser. The server must stay running while you use the local preview; press Ctrl+C to stop it.

To run the automated tests, open another terminal in the project folder:

```sh
npm test
```

GitHub Actions also runs these tests on pull requests and pushes to `main`, using both Node.js 22 and 24. See the [test workflow](https://github.com/Robxc/live-cover/actions/workflows/tests.yml) for results.

After changing the section design, run `npm run registry` to update the installable component.

After adding or changing a device, open [http://localhost:4310/devices/frames.html](http://localhost:4310/devices/frames.html) in Chrome and save its files in `devices`. They let a preview open without cutting the screen out each time.

## Credits

Designed and built by [Robert](https://robert-showcase.vercel.app). Uses the [Archivo](https://fonts.google.com/specimen/Archivo) typeface under the [Open Font License](fonts/OFL.txt). Room light and reflections come from [Poly Haven](https://polyhaven.com) (CC0).

The sample websites, their photos and their logos belong to their owners.

## Licence

Live Cover is free to use, also for paid work, under the [Live Cover Licence](LICENSE). In short:

- The pages, covers, videos and sections you make are yours. You can publish and sell them, with no credit needed.
- You can run a copy on your own computer and change it for yourself.
- You can't sell or share the tool, host a copy for others, or take the device pictures out to use in another product.

The [section component](#add-a-section-to-your-site) has its own [MIT licence](r/LICENSE), so you can use it in any project. Versions published before this licence was added stay under the MIT licence.

Want to do something else with it? [Ask me](https://robert-showcase.vercel.app/#contact).
