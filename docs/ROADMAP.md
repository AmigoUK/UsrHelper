# UsrHelper roadmap after v0.55.0

22 December 2026 · **Approved · shipped through v0.59.0** · [Baseline](https://github.com/AmigoUK/UsrHelper/releases/tag/v0.55.0) · [Previous roadmap](ROADMAP-v0.50-v0.55.md) · [Backlog](BACKLOG.md)

## Recommendation

Add **Jira Service Management Cloud** first and **Freshdesk** second alongside the requested **Zendesk Support** integration. A deployment tester can open the right Jira request form, report the affected build and later link a retest. A customer who already writes to a Freshdesk support address can keep using their own mailbox. Zendesk remains the first candidate for direct submission by an ordinary requester.

This ranking reflects workflow fit and implementation constraints. We have no usage survey, tenant credentials, live delivery tests or vendor approvals. The public voting page has not changed. Scope covers Jira Service Management Cloud, excluding Jira Data Center, and Freshdesk, excluding Freshservice.

## Evidence and product decisions

| Provider | What the vendor documents | What to offer first |
|---|---|---|
| Zendesk Support | The [Requests API](https://developer.zendesk.com/api-reference/ticketing/tickets/ticket-requests/) supports end users and documents `requests:write`. Verify [PKCE](https://developer.zendesk.com/documentation/authentication/oauth-pkce/) and [global client registration](https://developer.zendesk.com/documentation/marketplace/building-a-marketplace-app/set-up-a-global-oauth-client/) for independent installations. | Reviewed text and portal access. Pilot direct creation without a bundled secret only after authorization works for the target requester role. |
| Jira Service Management Cloud | [Customer requests](https://developer.atlassian.com/cloud/jira/service-desk/rest/api-group-request/) depend on the service desk, request type and fields. The [email channel](https://support.atlassian.com/jira-service-management-cloud/docs/choose-suitable-request-type-for-connected-email-accounts/) requires visible Summary and Description and no additional required fields. The documented [OAuth exchange](https://developer.atlassian.com/cloud/jira/platform/oauth-2-3lo-apps/) requires a client secret. | Open the project's exact request form and copy reviewed field values individually. Use email only for a confirmed compatible request type. Defer direct API use until a suitable authorization model is approved. |
| Freshdesk | [Support mailboxes](https://support.freshdesk.com/support/solutions/articles/50000009268) and the [customer portal](https://support.freshdesk.com/support/solutions/articles/37540-using-the-customer-support-portal) provide customer channels. The documented [API key](https://support.freshdesk.com/support/solutions/articles/215517) belongs to a verified agent and follows that agent's role. [Ticket creation with attachments](https://developers.freshdesk.com/api/) uses multipart data. | Prepare a message for the configured mailbox or open the portal. Never ask a customer for an agent key. Evaluate a customer-controlled integration separately if teams need automatic IDs. |

The current [history UI](../entrypoints/popup/HistoryList.tsx) already supports a local ticket reference and a summary email. The [reader](../lib/reader.ts) already filters fields. Reuse both. A summary in history cannot reconstruct every reviewed field. Ask the user to open the original export if full details are needed.

## Approved releases

Each release has an independently testable outcome. Versions are planning slots. Move a blocked API milestone out of the queue and continue with independent work. Do not label manual handoff as automatic submission.

| Version | Deliverable | Acceptance test | Effort |
|---|---|---|---|
| 0.56.0 | Project destination and reviewed handoff for Zendesk, Jira and Freshdesk. Show the exact destination, subject and plain text. Separate Copy and Open portal actions. | Offline export still works. Saving, importing, previewing or changing a profile makes no network request. Changing the destination invalidates the preview. Test Polish and English. | M |
| 0.57.0 | Jira Cloud request form preset. Configure a form URL and explicit mapping of summary, description, build and optional questions. Copy each value and record the issue key manually. | Two projects with different required fields open the correct forms. Missing mappings stay visible. An incompatible email form leads to the portal. No form scraping or automatic submission. | M |
| 0.58.0 | Freshdesk mailbox and portal preset. Show one confirmed recipient, an editable subject, a checklist of reviewed files and a copy fallback for long messages. | Test a custom support domain, missing mail handler, long Unicode body and missing file. No inherited CC. Opening mail shows “Draft opened” only when appropriate. Let the requester enter the returned ID manually. | S |
| 0.59.0 | Link a ticket to its provider and project. Reopen a validated portal link and prepare a retest update for an existing ticket. | The same number in two tenants stays distinct. Preserve legacy free-text references. Switching projects, deleting an entry or evicting it cannot redirect an update. A retest never silently creates a new ticket. | M |
| 0.60.0 | Conditional Zendesk direct submission pilot, reviewed text only. Show signed-in requester, tenant and required form fields. Save a confirmed ID and link. | Pass the authorization and delivery checks below on a test tenant. If blocked, retain the manual path and defer this version. | L |
| 0.61.0 | Conditional attachments pilot for confirmed Zendesk tickets. Start with an explicitly selected, reviewed PNG. | Verify visibility, actual name, size and pixels. Handle upload success followed by association failure without recreating the ticket. Defer WebM, ZIP and raw diagnostic JSON. | L |

## Release gates

1. **Keep the current trust boundary for manual actions.** Store destinations per project on the device. Imported profiles cannot activate a destination. Validate HTTPS URLs, show the host and reject credentials in URLs. Never append report contents to portal URLs. Keep the original offline workflow and current browser permissions for manual actions. Explain that opening a portal contacts the provider and copying writes to the clipboard.
2. **Check what leaves the device.** Use the final reviewed output. Seed a hidden sticky note, excluded reporter, private URL, console error and archived answer. Inspect the clipboard, email draft and actual test request for each marker. Show free text and filenames for review. Make no automatic uploads.
3. **Prove authorization before direct delivery.** Start a feasibility check during 0.56.0. Test sign-in, cancellation, wrong tenant, expiry, revocation and disconnect with an ordinary requester. Never embed a secret or put tokens in sync, logs, history or profile exports. Any new intermediary service requires a separate architecture and privacy decision. Update [privacy disclosures](../PRIVACY.md), listing, permissions and [Chrome disclosure review](https://developer.chrome.com/docs/webstore/program-policies/disclosure-requirements) before a network-enabled release.
4. **Verify delivery.** Keep manual, pending, confirmed and unknown outcomes distinct. Test double clicks, browser restart, missing fields, access denial, rate limits, offline failure and a lost success response. Reconcile an uncertain attempt in the portal before allowing another creation. Never infer success from a copied message, an opened tab or a mail handler. For [Zendesk uploads](https://developer.zendesk.com/documentation/ticketing/managing-tickets/adding-ticket-attachments-with-the-api/) obtain approval before transferring bytes.
5. **Validate demand.** Invite five reporters and two recipients across the candidate systems. Compare current Save + Copy with the new route using synthetic reports. Measure completion time, missed attachments, wrong destinations, duplicates and requests for clarification. Aim for at least four reporters finishing unaided, both recipients finding the correct build and zero unintended disclosures or duplicates. Require at least one real test configuration for each advertised provider. Record results before prioritizing direct Jira or Freshdesk delivery.

Run [release tests](TESTING.md#automated) for every shipped version, including an upgrade from 0.55.0. Use mocked network responses in routine tests and authorized test tenants for final delivery checks. Update both guides, the bilingual changelog and store notes. No production tickets are needed for research.

## Pilot readiness after manual handoff

The first four releases cover manual preparation. The direct delivery milestones remain deferred. There is no authorized test tenant or registered client available for this release. Public form addresses used for routing checks confer no permission to submit tickets.

- **0.60.0** needs an authorized test subdomain, a test requester, a registered public OAuth client with a matching redirect URI, and a test form. Confirm global OAuth approval for distribution across Zendesk accounts. Record scope, sign-in, cancellation, expiry, duplicate prevention, lost response and disconnect results without recording credentials.
- **0.61.0** follows successful direct creation. Use a synthetic PNG and a disposable ticket with an agreed visibility policy. Record the outcome of upload cancellation, rejection, association failure and retry. Do not ship until the recipient verifies the final file and the ticket count stays at one.
