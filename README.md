# Help Center Article Automation

How a SaaS help center was rebuilt with an automated article pipeline: screenshots captured from a
guarded browser session, annotated step GIFs built from a spec, articles written in one house format,
checked in CI, drafted and published through the help desk API, and link-audited after every change.

The product, the help desk account and the articles themselves are not in this repo. What is here is
the pipeline: an n8n workflow that runs it end to end, the reusable parts of the toolkit, the
house-format checker, and one made-up sample article that shows the output.

**How an article moves through the pipeline: [WORKFLOW.md](WORKFLOW.md)**

![Sample step GIF built by the toolkit](examples/how-to-invite-a-team-member/images/01-open-team-settings.gif)

## Results

| | |
|---|---|
| Articles written and published | 129, across 15 product modules |
| Animated step GIFs | 551, rebuilt from 127 `gifs.json` specs |
| Source screenshots | about 1,200 captures at 1902x1080 |
| Automation scripts | about 220 PowerShell, C# and browser JavaScript tools |
| Older articles | consolidated into the new ones and unpublished (not deleted), with links re-audited |

In one category alone, 21 overlapping pages (one per trigger and one per template, with outdated
menu paths) were replaced by 11 articles in the house format, each with its own example business,
step GIFs, a troubleshooting table and cross-links.

## What is automated

A person plans the article, writes the text and approves the result. The tools do the repetitive
parts and keep every article in the same format.

| Stage | What is automated | In this repo |
|---|---|---|
| **Capture session** | One command opens the product with a write guard (every save, send, pay or delete request is blocked before it leaves the browser), loads an example business and runs the display-only clean-up. A watchdog stops clean-up scripts that start fighting each other. | `toolkit/guard.js`, `toolkit/guard-allow.js`, `toolkit/watchdog.js` |
| **Screenshot clean-up** | About 40 scripts replace test data on screen with realistic example data (names, $ prices, dates, avatars, product photos) and keep doing it as the app re-renders. About 60 example-business profiles give each article its own business. | Described in [docs/toolkit.md](docs/toolkit.md); product-specific, not published |
| **Capture** | Chrome is driven through the DevTools protocol at a fixed 1902x1080 viewport: navigate, click, type, run clean-up, screenshot. | `toolkit/cdp.ps1` |
| **GIFs** | A `gifs.json` per article describes the frames, numbered highlight boxes, cursor and captions. One command rebuilds every GIF, so a UI change means re-capturing a frame, not redrawing. | `toolkit/build-gifs.ps1`, `toolkit/make-gif.ps1`, `toolkit/GifMaker.cs` |
| **Article body** | Plain HTML is turned into the house inline styles, and `{{GROUP:slug}}` cross-links are filled in once the target articles are published. | `toolkit/style-body.ps1`, `toolkit/resolve-links.ps1` |
| **Quality check** | Every pull request is checked against the house format: required sections, alt text, image files, anchors, placeholders, wording rules. | `scripts/check-articles.ps1`, `scripts/house-rules.json`, `.github/workflows/kb-check.yml` |
| **Help desk** | Drafts are created, GIFs uploaded and swapped for hosted URLs, title and meta fields set, all with **Save only**. Publishing, and unpublishing the articles a new one replaces, are separate deliberate steps. | n8n workflow below |
| **Link audit** | Every published article is scanned for anchors with no target, links to drafts or missing articles, and leftover placeholders. | `toolkit/link-audit.js` |

## The n8n workflow

[`n8n/help-center-article-pipeline.json`](n8n/help-center-article-pipeline.json) runs the whole
pipeline from a request form to a published, link-checked article, with a human approval gate
before anything goes live. See [n8n/README.md](n8n/README.md) for the node-by-node walkthrough and
setup.

```
Request form -> Log -> Normalize -> Capture & GIFs -> LLM draft -> House-format check
   -> Help desk draft -> Review queue -> Editor approval -> Publish -> Retire replaced -> Link audit -> Tracker
```

## Layout

```
n8n/                         the pipeline as an importable n8n workflow (+ the SDK source)
toolkit/                     capture, guard, GIF, styling, link tools
scripts/                     house-format checker and its rules
examples/<article-slug>/     one article package (made-up sample)
  README.md                  title, folder, meta description, status
  body-src.html              the article with plain tags
  body.html                  the body as it goes into the help desk editor
  images/                    step GIFs
  screenshots/gifs.json      GIF specs
docs/toolkit.md              every tool, including the product-specific ones not published here
WORKFLOW.md                  the eight-step process and how it is tracked in GitHub
```

## Quick start

Requires Windows PowerShell 5.1 or PowerShell 7 on Windows (the GIF builder uses System.Drawing).

```powershell
# Rebuild the sample GIFs from their spec
.\toolkit\build-gifs.ps1 -Dir examples\how-to-invite-a-team-member

# Re-style the sample body and check it against the house format
.\toolkit\style-body.ps1 -Dir examples\how-to-invite-a-team-member
.\scripts\check-articles.ps1
```
