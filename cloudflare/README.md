# The shared list

Keeps the previews that creators choose to show to everyone. One Cloudflare Pages project and one D1 database, both named `project-previewer` (the tool's first name), on the free plan.

## Set it up

1. In Cloudflare, create a D1 database named `project-previewer`, and run [`schema.sql`](schema.sql) in its console once.
2. Copy [`worker.js`](worker.js) into an empty folder and name the copy `_worker.js`. Create a Pages project named `project-previewer` by uploading that folder.
3. In the project's **Settings > Bindings**, add the D1 database with the variable name `DB`. Then upload the folder again, because the binding only works after a new upload.
4. Put the project's address in `base` in [`studio/shared.js`](../studio/shared.js). To run the tool on another site, add that site to `origins` in `worker.js`.

## The website pictures

[`pictures.js`](pictures.js) pictures a public website from top to bottom with [Cloudflare's browser](https://developers.cloudflare.com/browser-run/). It is a separate Worker, `live-cover-pictures`, and keeps nothing.

1. In this folder, run `npx wrangler deploy` and sign in.
   Run it again after changing `pictures.js`.
2. Put the Worker's address in `service` in [`studio/site.js`](../studio/site.js). To run the tool on another site, add that site to `origins` in `pictures.js`.

Add `?size=` to picture a site as a `tablet`, `tablet-upright` or `phone` shows it. Without it, the picture is taken as on a computer. The answer also says whether the site may be shown inside other sites.

The free plan gives 10 minutes of browser time a day and one picture every 10 seconds, for everyone together. Websites with strict security rules need a browser of their own ([`strict.js`](strict.js)), which opens once every 20 seconds. Past that it stops until the next day, and nothing is charged. The tool then falls back to screenshots or words.

## Look after it

- **Space:** 60 previews on the list and 20 hidden ones are kept, about 7 MB at most. Older ones are removed automatically.
- **Limits:** 10 shares a day for each visitor, and 200 for everyone.
- **Hide a preview:** `UPDATE previews SET hidden = 1 WHERE title = '…'` in the database console.
- **Bring one back:** delete its rows from `reports`, then set `hidden` to `0`.
