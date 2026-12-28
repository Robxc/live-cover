# Project Previewer

**[Open the Project Previewer](https://robxc.github.io/project-previewer/)**

![Covers made with the Project Previewer: a plant app on three phones, a website on a laptop, and a tool with no pictures](samples/preview.webp)

Turns a GitHub link or a project folder into a designed preview page, a cover picture, or a section for a website you already have. Free, with no account. Folders are never uploaded, and no project code is run.

## Use it

1. **Choose a project.** Paste a public GitHub link. For a private project, choose its folder.
2. **Check what it found.** Change the words, pictures, links and colour until they are right.
3. **Pick what to make.** Switch between a page, a cover and a section above the preview.
4. **Take it with you.** Download the page or cover, or copy the section's code.

Not sure what to expect? Open a sample: [a website](https://robxc.github.io/project-previewer/?sample=mockup-maker), [a phone app](https://robxc.github.io/project-previewer/?sample=garden) or [a tool with no pictures](https://robxc.github.io/project-previewer/?sample=photo-sorter). The app and the tool are made up.

To link straight to a preview, add the project to the address: `?project=name/project`.

## What you can make

| | What it is | Where it goes |
| --- | --- | --- |
| **Page** | One HTML file with its pictures and typeface inside | Name it `index.html` and put it on any web host, such as GitHub Pages |
| **Cover** | A 1600 × 1000 PNG | A portfolio card or a post |
| **Section** | HTML, or a React component, in three layouts | A website you already have |

### Add a section to your site

**HTML:** choose **Copy HTML** and paste it into your page. Choose **Save picture** and keep the file beside the page.

**React:** with [shadcn](https://ui.shadcn.com/docs/cli) set up, install the component once:

```sh
npx shadcn@latest add https://robxc.github.io/project-previewer/r/project-section.json
```

Or copy [`project-section.tsx`](r/project-section.tsx) into `components`. It needs nothing else. Then choose **Copy React**, paste the code where you want the section, and put the picture in `public`.

Sections use your site's own typeface and adjust to the space they are given.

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
- The page holds no scripts, and its own rules forbid them, so nothing written in a project can run.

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

[MIT licence](LICENSE).
