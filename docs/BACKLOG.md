# Backlog

Ideas accepted but not built yet. The public, votable roadmap lives on the
[project page](https://attv.uk/projects/usrhelper.html); this file is the
in-repo record of what was agreed and why, so the reasoning is not lost between
sessions.

## Release queue

Manual handoff through v0.59.0 shipped. The API pilots below require authorization and test tenants.

- v0.60.0 Conditional Zendesk requester API pilot
- v0.61.0 Conditional Zendesk attachment pilot

## Approved after v0.55.0

See the [research and release criteria](ROADMAP.md) for the approved v0.56.0–v0.61.0 sequence. Direct delivery remains conditional.

- **Jira Service Management Cloud** — open the configured request form, copy reviewed values by field and link the issue key to a local report. Check form requirements before offering email.
- **Freshdesk** — prepare a reviewed message for a confirmed support mailbox or use the customer portal. Keep file selection explicit and record the ticket number after confirmation.
- **Shared follow-up** — reopen the correct project ticket and prepare a retest update. Direct Jira and Freshdesk API delivery needs a separate authorization decision.

## Requested connector

### Send a reviewed report to Zendesk Support

**Requested on 22 December 2026.** First connector candidate from a product, privacy and QA discussion. Schedule separately after v0.55.0. The manual releases use local settings. No live customer account or API delivery has been tested.

- **Choice.** [Zendesk Requests API](https://developer.zendesk.com/api-reference/ticketing/tickets/ticket-requests/) is designed for requesters and lists the requests:write scope. [Jira Service Management](https://developer.atlassian.com/cloud/jira/service-desk/rest/api-group-request/) would also need service desks, request types and per-type field mapping. [Freshdesk](https://developers.freshdesk.com/api/) documents API key access. Start with one provider to keep setup and support manageable.
- **Feasibility first.** On an authorized test tenant verify the ordinary requester role, required forms, [PKCE](https://developer.zendesk.com/documentation/authentication/oauth-pkce/), redirect handling and [global OAuth client approval](https://developer.zendesk.com/documentation/marketplace/building-a-marketplace-app/set-up-a-global-oauth-client/) before public distribution. Never ship a client secret or collect an agent password. If direct authorization is unavailable, offer a reviewed text copy and open the portal. Label that path as manual submission.
- **First delivery.** Opt in per project. Validate the HTTPS tenant and show the signed-in account, destination, editable subject and exact reviewed text. Send only on a separate explicit action. Do not send from imported profiles or on Save. Keep tokens out of profile files, sync, history and logs. Provide disconnect, retain offline export and review optional permissions and privacy disclosures before release.
- **One request per attempt.** Lock duplicate clicks, retain local attempt state across restarts and save the returned ticket ID to the local reference field on confirmation. For an unknown outcome show how to check the portal and associate an existing ticket. Never retry creation automatically.
- **Later attachments.** [Uploads can precede association with a request](https://developer.zendesk.com/documentation/ticketing/managing-tickets/adding-ticket-attachments-with-the-api/). Require a separate file selection and approval before any upload. Show final names, sizes, visibility and rendered content. Never send editable drafts. Retry only failed attachments on a confirmed ticket.
- **Accept when** a synthetic test covers cancellation, tenant change, expired authorization, forbidden access, missing required fields, double click, offline restart, lost response and attachment failure. Verify exactly one ticket, no excluded notes or reporter data, and zero external requests before explicit connection or submission.

## Under review

- [Validation for v0.50.1 through v0.55.0](ROADMAP-v0.50-v0.55.md).
- [Validation for v0.45.1 through v0.50.0](ROADMAP-v0.45-v0.50.md).
- [Validation for v0.40.1 through v0.45.0](ROADMAP-v0.40-v0.45.md).
- [Pilot validation for v0.35.1 through v0.40.0](ROADMAP-v0.35-v0.40.md).
- [Previous roadmap validation](ROADMAP-v0.30-v0.35.md) with reporters and recipients.

- **User validation.** Check [annotation readability](TESTING.md#annotation-readability-check), [pasting into real ticket and chat apps](TESTING.md#screenshot-sharing) and [guided reports](TESTING.md#guided-reports).

## Shipped

- **Reopen linked tickets and prepare retest updates** in v0.59.0.
- **Prepare a Freshdesk support email** in v0.58.0.
- **Map reviewed values to Jira Service Management Cloud forms** in v0.57.0.
- **Prepare a ticket from a reviewed report** in v0.56.0.
- **Add optional project questions to reports** in v0.55.0.
- **Compare a retest with its original report** in v0.54.0.
- **Keep ticket references in local history** in v0.53.0.
- **Find saved reports by affected build** in v0.52.0.
- **Choose which details to copy or print** in v0.51.0.
- **Keep local playback details out of printouts** in v0.50.2.
- **Exclude covered sticky notes from shared reports** in v0.50.1.
- **Print a reviewed report or save it as PDF** in v0.50.0.
- **Finish a report for completed recording clips** in v0.49.0.
- **Annotate a paused video frame** in v0.48.0.
- **Play clips without recording markers** in v0.47.0.
- **Check attachment sizes before sharing** in v0.46.0.
- **Warn when full-page capture stops early** in v0.45.2.
- **Check report compatibility before downloading** in v0.45.1.
- **Jump to recording markers in a local WebM** in v0.45.0.
- **Fill in a guided bug report** in v0.44.0.
- **Compare two rendered screenshots** in v0.43.0.
- **Choose default privacy exclusions per project** in v0.42.0.
- **Read a screenshot ZIP offline** in v0.41.0.
- **Keep the ZIP format for additional copies** in v0.40.4.
- **Keep attachment names in long emails** in v0.40.3.
- **Read compatible reports across app updates** in v0.40.2.
- **Keep local answers when a project changes** in v0.40.1.
- **Package reviewed screenshots in one ZIP** in v0.40.0.
- **Open a saved report offline** in v0.39.0.
- **Assign optional capture shortcuts** in v0.38.0.
- **Zoom and pan while editing** in v0.37.0.
- **Find local drafts by project and label** in v0.36.0.
- **Share a saved screenshot without duplicate downloads** in v0.35.3.
- **Protect concurrent draft edits** in v0.35.2.
- **Verify recipients before opening email** in v0.35.1.
- **Optional report fields per project** in v0.35.0.
- **Pair before and after screenshots** in v0.34.0.
- **Mark moments in a recording** in v0.33.0.
- **Annotate a local or pasted image** in v0.32.0.
- **Save editable screenshot drafts locally** in v0.31.0.
- **Prevent overlapping recording saves** in v0.30.3.
- **Retry incomplete screenshot reports without copying the image again** in v0.30.2.
- **Warn before losing report edits** in v0.30.1.
- **Search and manage report history** in v0.30.0.
- **Mute narration during recording** in v0.29.0.
- **Edit labels and sticky notes in place** in v0.28.0.
- **Delayed visible screenshots** in v0.27.0.
- **Per-report privacy controls** in v0.26.0.
- **Attachment checklist** in v0.25.0.
- **Protect settings across tabs** in v0.24.2.
- **Keep screenshots on the original page** in v0.24.1.
- **Record shared tab audio** in v0.24.0.
- **Space numbered markers evenly** in v0.23.0.
- **Select and align multiple annotations** in v0.22.0.
- **Microphone status and video-only capture while permission is pending** in v0.21.0.
- **Clips without a report** in v0.20.0.
- **Screenshot discard and optional cleanup** in v0.19.0.
- **Optional alignment guides** in v0.18.0.
- **Project bug report templates** in v0.17.0.
- **Opaque redaction, preview, URL filtering and PNG copying** in v0.16.0.
- **Project annotation styles, fonts and line presets** in v0.15.0.
- **Clip finalization, recipient review and privacy fixes** in v0.14.1. See the [verification results](QA-v0.14.0.md).
- **Copy the report to the clipboard as Markdown** — shipped in v0.10.0. For
  teams who take bug reports in a tracker rather than by email, where the tester
  otherwise retypes what the extension already collected — and drops the browser
  version and CPU architecture first, the very fields `lib/environment.ts` exists
  to get right. One format (GitHub-flavoured Markdown), no per-profile switch,
  and no clipboard permission: `navigator.clipboard.writeText()` needs none from
  an extension page that holds focus.
- **Project profiles — export / import as JSON** — shipped in v0.9.0. The import
  shows the recipients for confirmation before storing anything, because a file
  from an untrusted source could otherwise redirect finished reports; every
  field from the file is validated and clamped before it reaches storage.
