# Project Previewer

**[Open the Project Previewer](https://robxc.github.io/project-previewer/)**

![Covers made with the Project Previewer: Fornax Suites on a laptop, Cabra Malawi on three phones, and the Mockup Maker on a laptop](samples/preview.webp)

Makes a preview page of your website or app that you can use in a portfolio or project gallery. Start from a GitHub link or a project folder, and download a page, a cover picture, or a section for a website you already have. Free, with no account. Folders are never uploaded, and no project code is run.

## What is a project preview?

A project preview is an interactive cover for your website or app. It scrolls by itself, taking visitors through the name, what it does, and pictures of it on a laptop or phones.

Visitors can take over at any time. They can scroll it themselves, open the links, and use the real website inside the preview if you turn that on and the site allows it.

It can be a page of its own, or sit inside a portfolio or project gallery. For places that only take an image, you can also download a still cover.

## Why does your project need one?

Many good projects are passed over because people can't tell what they are. A page of code or a bare link doesn't show much, and not everyone will install an app or read a long README to find out.

- **People see what you built straight away.** It moves through your project for them, so they don't need to run it, sign up or read code.
- **Everyone can follow it.** Clients and employers who don't write code can still understand your work.
- **Work that is hard to share can still be shown.** Phone apps, private projects and unfinished ideas can be shown through screenshots, without giving out the code.
- **Your projects look like they belong together.** Each one gets the same care, so your portfolio is easier to look through.
- **It saves time.** The tool finds the words, pictures and colours in your project, so you start with a finished layout and only change what you want.

It is useful for developers, designers, students, freelancers and teams, whether you have one project or twenty.

**Example:** you built a phone app for a class. Your portfolio only has a GitHub link, so visitors see a list of files. With a preview, they watch it scroll through the app's screens on phones, read one sentence about what it does, and can press a button to open it.

Only need a picture of a design on a laptop, poster, mug or sign? Use the [Mockup Maker](https://robxc.github.io/mockup-maker/).

## Use it

1. **Choose a project.** Paste a public GitHub link. For a private project, choose its folder.
2. **Check what it found.** Change the words, pictures, links and colour until they are right.
3. **Pick what to make.** Switch between a page, a cover and a section above the preview. The page scrolls by itself so you can see all of it. Scroll it yourself, or press **Pause scroll**, to stop it.
4. **Take it with you.** Download the page or cover, or copy the section's code.

Not sure what to expect? Open a sample from Robert's portfolio: [Fornax Suites](https://robxc.github.io/project-previewer/?sample=fornax-suites), [Cabra Malawi](https://robxc.github.io/project-previewer/?sample=cabra-malawi) or the [Mockup Maker](https://robxc.github.io/project-previewer/?sample=mockup-maker).

To link straight to a preview, add the project to the address: `?project=name/project`.

## What you can make

| | What it is | Where it goes |
| --- | --- | --- |
| **Page** | The interactive preview that scrolls by itself, as one HTML file with its pictures and typeface inside | Name it `index.html` and put it on any web host, such as GitHub Pages |
| **Cover** | A still picture, 1600 × 1000 PNG | A portfolio card or a post |
| **Section** | HTML, or a React component, in three layouts | A website you already have |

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
npx shadcn@latest add https://robxc.github.io/project-previewer/r/project-section.json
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
- A website can be shown live inside the page, but some sites do not allow it.
- GitHub lets each visitor look up about 15 projects an hour. Folders have no limit.
- From a folder, only the README, a few description files such as `package.json`, and pictures are opened. Files such as `.env` are never opened.
- The downloaded page scrolls by itself, with a pause button, and stops when someone scrolls it. It stays still for people who ask their device for less motion. Turn it off under **Links**.
- That scroll is the only script the page allows, so nothing written in a project can run.

## Mockups made in Blender

The laptop and phones are 3D models, lit and rendered in Blender with clear backgrounds and real shadows. The tool works out where the screen is in the render and adds your screenshot as light, so the glass still reflects a little.

More are coming. Want your own product or scene? You can [ask for a custom Blender image](https://robert-showcase.vercel.app/#contact), for a fee.

## Run it yourself

You need Node.js 21 or newer. There is nothing to install.

```sh
npm start
npm test
```

After changing the section design, run `npm run registry` to update the installable component.

## Credits

Designed and built by [Robert](https://robert-showcase.vercel.app). Uses the [Archivo](https://fonts.google.com/specimen/Archivo) typeface under the [Open Font License](fonts/OFL.txt). Room light and reflections come from [Poly Haven](https://polyhaven.com) (CC0).

The code has an [MIT licence](LICENSE). The sample websites, their photos and their logos belong to their owners.
