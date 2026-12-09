# n8n workflow: Help Center Article Pipeline (Human-Approved)

`help-center-article-pipeline.json` is the importable workflow (n8n: **Workflows > Import from File**).
`help-center-article-pipeline.sdk.ts` is the same workflow as n8n Workflow SDK source, easier to read and diff.

## What it does

| Stage | Nodes | What happens |
|---|---|---|
| Intake | Article Request Form, Log Raw Request, Pipeline Settings, Normalize Request | A form takes the title, module, help center folder, example business, scope and the ids of articles it replaces. The raw request is logged to a tracker sheet, the title is put in Title Case and a slug is built. |
| Capture & GIFs | Run Capture Toolkit | Calls a small HTTP wrapper on the capture machine that runs the toolkit: guarded browser session, clean-up, screenshots, `build-gifs.ps1`, GIF upload. It returns each GIF's hosted URL and alt text. |
| Draft & check | Draft Article in House Format, Article Writer Model, House-Format Check, Passes House Format? | An LLM (OpenRouter) writes the body in the house format using the GIFs. A Code node runs the same structural rules as `scripts/check-articles.ps1`; failures are logged and stop there. |
| Help desk draft & review | Create Help Desk Draft, Add to Review Queue, Wait for Editor Approval, Approved? | The body is saved as a draft (status 1) with its meta title and description. The tracker gets the draft link and an approval form link; the run waits until an editor approves or asks for changes. |
| Publish & retire | Publish Article, Replaces Older Articles?, List Replaced Articles, Unpublish Replaced Article, Collect Unpublished, List Folder Articles | On approval the article is published (status 2) and every article it replaces is set back to draft: unpublished, not deleted. |
| Link audit & tracker | Audit Links, Update Tracker | Links in the new article that point to a retired article or a draft are flagged, and the tracker row is updated with the public URL and the audit result. |

Nothing goes live without the approval step.

## Setup

1. Import the JSON.
2. **Pipeline Settings:** set the help desk base URL, the capture runner URL and the public article base URL.
3. **Credentials:**
   - Google Sheets (OAuth2) for the tracker: a spreadsheet with sheets named `Requests` and `Tracker`.
   - OpenRouter for the writer model.
   - Help desk API key as HTTP Basic Auth (the key as user name, `X` as password).
   - Capture runner token as a templated custom auth header.
4. Run the form once in test mode with a sample request.
