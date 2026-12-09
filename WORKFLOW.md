# Article Workflow

How a help center article goes from idea to published, and how the work is tracked in GitHub.

```
Plan -> Capture -> GIFs -> Write -> Check -> Draft -> Publish -> Links
(issue)  (guarded    (spec)  (body)  (CI)    (help    (help     (audit)
          session)                            desk)    desk)
```

## What is automated and what is not

| Step | Automated | Done by a person |
|---|---|---|
| 1. Plan | | Title, placement, sections, example business, articles to replace |
| 2. Capture | Guarded session, example data, clean-up, screenshots at 1902x1080 | Clicking through the flow, choosing the frames |
| 3. GIFs | Boxes, badges, cursor, captions and encoding from `gifs.json` | Writing `gifs.json` (where the boxes go, what each caption says) |
| 4. Write | House inline styles, cross-link placeholders filled in; in n8n, a first draft from an LLM | The article text, or editing the draft |
| 5. Check | House-format check locally and on every pull request | Fixing what it reports, judging warnings |
| 6. Draft | Draft creation, GIF upload, hosted URLs, title and meta fields (Save only) | Reviewing the draft |
| 7. Publish | Publishing, unpublishing replaced articles, confirming the public page | Deciding to publish |
| 8. Links | Audit of every published article | Choosing replacement links |

Nothing publishes on its own. Every help desk change stops at **Save** until a person approves, and
the capture session never saves anything in the product.

## Tracking in GitHub

| What | Where |
|---|---|
| One article or a batch | An issue from the **New or rewritten article** template; its checklist mirrors the steps below |
| The work | A branch per article or batch; commit the package folder, specs, GIFs and any tool changes |
| Review | A pull request; the **Help center article check** runs on the changed packages and must pass |
| Done | Merge once the article is live and the link audit is clean |

Refer to articles by title in issues, pull requests and commit messages, never by help desk id.

## 1. Plan

- Agree on the title, the help center category and folder, the sections, and which older articles it replaces.
- **Title Case:** small words (a, an, the, and, or, to, in, on, of, for, with) stay lowercase unless they come first.
- **Example business:** each article gets its own, used throughout its text and screenshots.
- **Placement:** each article goes in its own topic folder. Check the folder is public; gated folders redirect visitors to a login page.

## 2. Capture

Everything in the capture session is display-only.

1. Open the product in Chrome with remote debugging and load `toolkit/guard-allow.js` and `toolkit/guard.js` before any page script runs (`toolkit/cdp.ps1 -Navigate <url> -InitScript <file>`). Every write request is blocked; read-only lookups pass. Re-apply after every reload or sign-in.
2. Load the example business and run the clean-up scripts so the screen shows realistic data: $ prices, named people, no test data.
3. Capture each frame at 1902x1080: `toolkit/cdp.ps1 -Shot <article>/screenshots/<nn>-<name>.png`.

## 3. Build the GIFs

- Describe each GIF in `<article>/screenshots/gifs.json`: frames, step numbers, highlight boxes, cursor, caption, delay.
- Build them all: `toolkit/build-gifs.ps1 -Dir <article>`; one GIF: `-Only <name>`.
- One numbered-step GIF per task section, written to `<article>/images/`. The caption bar covers the bottom 96 px, so pad a frame when a button sits there.

## 4. Write

Write `body-src.html` with plain tags; `toolkit/style-body.ps1 -Dir <article>` produces `body.html` with the house inline styles.

House structure, in order:

1. One-line summary
2. **In this article**: anchor list (`p.fd-toc` + `ul`)
3. **Before you start**: who can do this, what you need, where to find it, then an **Example:** blockquote with named people and $ prices that the rest of the article reuses
4. Numbered H2 task sections: ordered steps, **bold UI labels**, one GIF with alt text listing its steps
5. H3 sub-cases ("If the invite email bounces")
6. Field tables: What to enter / What it does
7. **Common questions**: one H3 per question
8. **Troubleshooting**: Problem / Likely cause / What to do ("Why didn't..." articles skip this)
9. **Next steps**: links to related articles

Plain second person; example people are called by name, never he or she. Links to articles that are not
live yet use `{{GROUP:slug}}` placeholders, filled in later by `toolkit/resolve-links.ps1` from a local
`link-map.json` (see `link-map.example.json`).

Each package has a `README.md` with the **Title**, folder, **Meta description** and status.

## 5. Check

```powershell
.\scripts\check-articles.ps1                                        # every package
.\scripts\check-articles.ps1 -Path examples\how-to-invite-a-team-member
.\scripts\check-articles.ps1 -Strict                                # warnings fail too
```

| Errors (fail the check) | Warnings (look, then decide) |
|---|---|
| Missing section heading | Sections out of order, no Example blockquote |
| Image without alt text, or image file missing | Very short alt text |
| In-page link to a missing anchor, `#TODO` link | Gendered pronouns |
| Link to the help desk agent portal or a staging host | Non-dollar prices, test data, "click here" |
| Unresolved `{{GROUP:slug}}` placeholder | Title not in Title Case, no meta description |

Product-specific rules (retired feature names, banned hosts, off-topic examples) go in `scripts/house-rules.json`.

## 6. Draft

Create the draft through the help desk API, upload the GIFs, swap in the hosted URLs, and set the meta
title and meta description. Save only; never publish from this step.

## 7. Publish

Publish the article, unpublish the older articles it replaces (unpublish, not delete), and confirm the
public page loads. A gated folder can return 200 and still show a login page, so check the page title,
not just the status code.

## 8. Check links

Run `toolkit/link-audit.js` in a signed-in help desk tab after publishing **and after unpublishing**:
links to an unpublished article become links to a draft. Fix, re-run, then merge the pull request.
