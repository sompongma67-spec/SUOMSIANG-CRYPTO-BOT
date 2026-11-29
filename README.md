# SUOMSIANG CRYPTO BOT – GitHub Pages

Files: `index.html` (the whole app), `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png`.

## Publish
1. Create a repository, upload all 5 files to the **root** (same folder).
2. Settings › Pages › Source: *Deploy from a branch* › `main` / `(root)` › Save.
3. Open `https://<user>.github.io/<repo>/` (HTTPS is required for install + service worker).

## Install on a phone
- Android / Chrome: tap **⬇ Install** in the header, or menu ⋮ › Install app.
- iPhone / Safari: Share › Add to Home Screen.

## Notes
- Prices and token data are fetched live from the browser; the app does not work offline beyond the shell.
- Settings, paper-bot state and (optional) saved keys live in the browser's localStorage for the `<user>.github.io` origin. Other pages of the same GitHub account share that origin, so do not tick "remember keys" for exchange API keys on a shared github.io domain; use read-only keys or a custom domain.
- After updating the files, reload twice (or clear site data) so the service worker serves the new version.
