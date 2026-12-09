# Toolkit

The full toolkit is about 220 scripts. The ones that are tied to the product (its pages, its API
names, its customers) are described here but not published. The reusable ones are in `toolkit/`.

## Published in `toolkit/`

| File | What it does |
|---|---|
| `cdp.ps1` | Minimal Chrome DevTools Protocol client. Navigates with an init script, runs JavaScript, sets file inputs, and captures screenshots at a fixed 1902x1080 viewport. `-UrlMatch` picks the tab. |
| `guard.js` | Write guard. Patches `fetch` and `XMLHttpRequest` so every non-GET request is blocked and logged in `window.__kbBlocked`. Injected before page scripts, so the session cannot change data. |
| `guard-allow.js` | Optional allow list for read-only POST lookups (search, list, filter) that the screens need. Anything matching a write word stays blocked. Load it before `guard.js`. |
| `watchdog.js` | If clean-up observers fire more than 300 times in two seconds (two scripts rewriting the same text back and forth), it disconnects them and records what was changing. |
| `make-gif.ps1`, `GifMaker.cs` | Builds one annotated GIF from a JSON spec: full-size frame, red rounded highlight box with a numbered badge, cursor with a click halo, and a caption bar with the step number and text. |
| `build-gifs.ps1` | Builds every GIF in an article's `screenshots/gifs.json`. `-Only` rebuilds one, `-Preview` also saves each frame as PNG. |
| `style-body.ps1` | Turns `body-src.html` (plain tags) into `body.html` with the house inline spacing the help desk editor keeps. |
| `resolve-links.ps1` | Fills `{{GROUP:slug}}` cross-link placeholders from a local `link-map.json`; unknown ones point to the category page until the target is published. |
| `link-audit.js` | Runs in a signed-in help desk tab. Walks every category, folder and article through the API and reports anchors with no target, links to drafts or missing articles, links that fell back to category pages, and leftover placeholders. |

## Described, not published

| Group | Count | What it does |
|---|---|---|
| Session start scripts | 5 | One per product area: reload with the guard and watchdog, load an example business, open the page, run that area's clean-up. |
| Screen clean-up | about 40 | Display-only DOM rewrites: test names to realistic ones, prices to $, dates, avatars, product photos, chart legends, empty states. Each uses a `MutationObserver` so the fix survives re-renders. |
| Example-business profiles | about 60 | Name, staff, customers, services and prices for one business, so every article has its own consistent example. |
| Capture helpers | about 30 | Click, type, scroll, pick dates, open menus and dialogs, force hover states for the frame being captured. |
| Help desk scripts | about 15 | Create drafts, upload GIFs and swap in hosted URLs, update bodies and meta fields (Save only); publish one article and confirm the public page; unpublish replaced articles; make folders public; fix links in one article. |
| Article helpers | about 10 | Local preview styled like the help center, README generation, moving packages between folders, table formatting. |
