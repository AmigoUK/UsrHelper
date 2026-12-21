# Explicit save, profile tabs, default profile, customer number per project — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Settings save only on an explicit **Save settings** click, and Chrome warns before the page closes with unsaved changes. Project profiles are tabs with one default profile. The popup picks the profile for each capture: the one matching the page's domain, otherwise the default. A profile can carry its own customer number.

**Architecture:** Pure logic lives in two new `lib/` modules with Vitest coverage:
- `lib/profiles.ts`: resolving a profile, auto-selecting one by URL, the reporter override, and the console domains;
- `lib/settingsDraft.ts`: dirty detection.

The options page edits a draft and writes it only on Save. The chosen profile id travels from the popup to the editor (on the `CaptureRecord`) and to the recorder (as a URL parameter). Settings are not written along the way.

**Tech Stack:** WXT 0.20, Preact 10, TypeScript strict, Vitest 4, Playwright 1.66 (`xvfb-run -a node scripts/e2e.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-21-explicit-save-profile-tabs-design.md`. The popup auto-select by domain, listed there as a proposal, was approved by the owner on 2026-12-21.

## Global Constraints

- **Storage compatibility:** `Settings.activeProfileId` keeps its name and storage key, and now means **the default profile**. There is no migration, and older versions on other synced devices keep working.
- `ProjectProfile.customerNo` is **optional** (`customerNo?: string`). Stored profiles without it count as empty.
- **Profile file:** stays `version: 1`, and `customerNo` is added to it. Limit it to 40 chars on parse.
- **Draft scope:** the language select stays immediate (`setLang`) and is outside the draft. Everything else on the options page goes into the draft, including the camera bubble corner (`cameraBubblePosition` in `chrome.storage.local`).
- **Popup:** it never writes settings any more.
- **Console scope:** the `console.error` wrapper's domain list = the union of all profiles' `domains`.
- **i18n:** every new string goes in both `lib/i18n/en.json` and `lib/i18n/pl.json`. Polish UI term: "profil", "domyślny".
- **Compliance docs:** PRIVACY.md and docs/STORE_LISTING.md must state the console-scope change. Permissions are unchanged.
- **Commits:** identity `-c user.name=AmigoUK -c user.email=lewandowski.tl@gmail.com`, trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Done gate for every task:**
  - `npx tsc --noEmit -p .` is clean;
  - `npx vitest run` is green;
  - from Task 4 on, `npm run build && xvfb-run -a node scripts/e2e.mjs` passes all checks.

## Review Focus

1. **A text field must not lose edits.** If someone types in a field and clicks Save straight away (the field never blurs), the typed value is saved. That rules out committing a field on `change` alone. Covered in Task 5 by the e2e check "typed value saved without blur".
2. **The chosen profile is deleted** while an editor or recorder tab still points at it. The report falls back to the default, with no crash and no empty recipients. Covered by the Task 1 test `resolveProfile falls back when the id is unknown`.
3. **Two profiles claim the same domain.** The first profile in list order wins, and the result is deterministic. Covered by the Task 1 test `profileForUrl picks the first matching profile`.
4. **The default profile is deleted in the tab strip.** The default moves to the first remaining profile. The last profile cannot be deleted. Covered by the Task 5 e2e check "deleting the default promotes the first".
5. **The page is reloaded or closed with unsaved changes.** Chrome shows the confirm. After Save, no confirm appears. Covered by the Task 5 e2e checks "beforeunload when dirty" and "no beforeunload after save".

---

### Task 1: Profile logic and the customer number field

**Files:**
- Create: `lib/profiles.ts`
- Test: `tests/profiles.test.ts`
- Modify: `lib/types.ts`, adding `customerNo?: string` to `ProjectProfile` with a doc comment.
- Modify: `lib/profileFile.ts`, so that `buildProfileFile` writes `customerNo: profile.customerNo ?? ''` and `parseProfileFile` reads it with `text(source.customerNo, 40).trim()`.
- Modify: `tests/profileFile.test.ts`

**Interfaces:**
- Produces, in `lib/profiles.ts`:
  - `resolveProfile(settings: Settings, id?: string | null): ProjectProfile`
    - the profile with `id` if it exists;
    - otherwise the default (`activeProfileId`);
    - otherwise `profiles[0]`.
  - `profileForUrl(settings: Settings, url: string | undefined): string`
    - the id of the first profile in list order for which `isDomainAllowed(hostname, profile.domains ?? [])` holds;
    - otherwise `activeProfileId`.
    - An unparsable or missing URL gives `activeProfileId`.
  - `reporterFor(reporter: ReporterInfo | undefined, profile: ProjectProfile): ReporterInfo | undefined`
    - returns a copy with `customerNo` replaced when `profile.customerNo?.trim()` is not empty;
    - otherwise returns `reporter` unchanged.
    - Returns `undefined` when `reporter` is undefined.
  - `consoleDomains(settings: Settings): string[]`: the concatenated `domains` of all profiles.

- [ ] **Step 1: Write the failing tests** in `tests/profiles.test.ts`. Use a fixture of three profiles:
  - `a`: domains `['app.a.com']`;
  - `b`: domains `['*.b.com']`, customerNo `'B-7'`;
  - `c`: domains `['app.a.com']`;
  - `activeProfileId: 'b'`.

  Tests:
  - `resolveProfile returns the profile with the id`: `resolveProfile(s, 'c').id === 'c'`.
  - `resolveProfile falls back when the id is unknown`: `resolveProfile(s, 'gone').id === 'b'`, and the same for `null` and `undefined`.
  - `resolveProfile falls back to the first profile when the default is gone`: with `activeProfileId: 'x'`, the result is `'a'`.
  - `profileForUrl picks the first matching profile`: `profileForUrl(s, 'https://app.a.com/x') === 'a'`. `c` matches too, but `a` comes first.
  - `profileForUrl matches wildcards`: `profileForUrl(s, 'https://x.b.com/') === 'b'`.
  - `profileForUrl falls back to the default`: `'https://other.org/'`, `undefined` and `'chrome://newtab/'` all give `'b'`.
  - `reporterFor overrides the customer number`: `reporterFor({customerNo:'G-1',…}, b).customerNo === 'B-7'`, and the other fields are unchanged.
  - `reporterFor keeps the general number when the profile has none`: for `a` the result `toBe` the same object.
  - `reporterFor ignores a blank override`: with `customerNo: '  '` the result keeps `'G-1'`.
  - `consoleDomains joins every profile's domains`: `['app.a.com','*.b.com','app.a.com']`.

  In `tests/profileFile.test.ts`, add:
  - `round-trips the customer number`: build, stringify, parse, then `profile.customerNo === 'B-7'`.
  - `limits the customer number to 40 chars`.
  - `a file without customerNo imports with an empty one`.

- [ ] **Step 2: Run the tests and verify they fail.** Run `npx vitest run tests/profiles.test.ts tests/profileFile.test.ts`. Expected: FAIL, because the module `../lib/profiles` is not found and `customerNo` is undefined.

- [ ] **Step 3: Implement** `lib/profiles.ts`, the `customerNo` type and the profile file changes as specified under Interfaces.

- [ ] **Step 4: Run the tests and verify they pass.** Run `npx vitest run`. Expected: all pass.

- [ ] **Step 5: Commit:** `feat(profiles): resolve, auto-select by domain, per-project customer number`.

---

### Task 2: Dirty detection

**Files:**
- Create: `lib/settingsDraft.ts`
- Test: `tests/settingsDraft.test.ts`

**Interfaces:**
- Produces:
  - `export interface OptionsState { settings: Settings; bubblePosition: BubblePosition }`: what the options page edits.
  - `isDirty(saved: OptionsState, draft: OptionsState): boolean`: a deep comparison by a stable serialisation, with object keys sorted. Key order must not count as a change.

- [ ] **Step 1: Write the failing tests:**
  - `equal states are clean`;
  - `a changed reporter field is dirty`;
  - `a changed bubble corner is dirty`;
  - `key order alone is not a change`: the same settings built with different key insertion order give `false`;
  - `an undefined customerNo equals a missing one`, using `JSON.stringify` semantics.

- [ ] **Step 2: Run and verify they fail.** Run `npx vitest run tests/settingsDraft.test.ts`. Expected: FAIL, module not found.

- [ ] **Step 3: Implement** `isDirty` with a recursive stable stringify that sorts object keys and keeps array order.

- [ ] **Step 4: Run and verify they pass.**

- [ ] **Step 5: Commit:** `feat(options): dirty detection for the settings draft`.

---

### Task 3: The chosen profile reaches the editor, the recorder and the console scope

**Files:**
- Modify: `lib/messages.ts`, where `BackgroundMessage` `capture` becomes `{ type: 'capture'; mode: CaptureMode; profileId?: string }`.
- Modify: `entrypoints/background.ts`
  - `handleCapture(mode, profileId)` stores `profileId` under the `chrome.storage.session` key `captureProfileId` **before** the region round trip.
  - `openEditor` reads it, puts it on the `CaptureRecord`, then removes the key.
- Modify: `lib/captureStore.ts`, adding `profileId?: string` to `CaptureRecord`.
- Modify: `entrypoints/editor/EditorApp.tsx`
  - The profile comes from `resolveProfile(settings, rec.profileId)`, not `getActiveProfile()`.
  - The metadata reporter comes from `reporterFor(settings.reporter, profile)`.
- Modify: `entrypoints/recorder/RecorderApp.tsx`
  - The profile comes from `resolveProfile(settings, new URLSearchParams(location.search).get('profile'))`.
  - The metadata reporter comes from `reporterFor(...)`.
- Modify: `entrypoints/consolescope.content.ts`, so that `allowed = isDomainAllowed(location.hostname, consoleDomains(await loadSettings()))`.
- Modify: `lib/storage.ts`, keeping `getActiveProfile` only if something still uses it. Otherwise delete it.

**Interfaces:**
- Consumes: `resolveProfile`, `reporterFor`, `consoleDomains` (Task 1).
- Produces:
  - the editor URL is unchanged (`editor.html?id=`), and the profile travels on the record;
  - the recorder URL is `recorder.html?profile=<id>`.

- [ ] **Step 1: Make the changes.** There is no new unit test: the logic is in Task 1, and the wiring is proven by the e2e checks in Task 4.
- [ ] **Step 2: Verify.** `npx tsc --noEmit -p .` is clean and `npx vitest run` is green. Then run `npm run build && xvfb-run -a node scripts/e2e.mjs`. All existing checks must pass: the popup does not pass a profile yet, so everything resolves to the default.
- [ ] **Step 3: Commit:** `feat(profiles): the capture's profile travels to the editor and recorder; console scope covers every profile`.

---

### Task 4: Popup with the default profile and auto-select by domain

**Files:**
- Modify: `entrypoints/popup/PopupApp.tsx`
  - The local state is `profileId`, initialised once settings and the active tab are known, as `profileForUrl(settings, tab.url)`.
  - The select changes only that state. `switchProfile` and `saveSettings` are removed.
  - `capture(mode)` sends `{ type: 'capture', mode, profileId }`.
  - `startRecording` opens `recorder.html?profile=${encodeURIComponent(profileId)}`.
  - The select shows when `profiles.length > 1`, above the capture buttons (where it already is).
- Modify: `scripts/e2e.mjs` to add checks.

**Interfaces:**
- Consumes: `profileForUrl` (Task 1), and `profileId` on `capture` (Task 3).

- [ ] **Step 1: Add the e2e checks** in a new section placed **before** "6. Profile export / import". It adds a second profile through `chrome.storage.sync` from the service worker:
  - name `Second`, domains `['localhost']`, emailTo `['second@example.com']`, customerNo `'P-2'`;
  - the default stays the first profile.

  Then:
  - `Popup preselects the profile whose domain matches the page`: open `popup.html` in a tab while `http://localhost:${PORT}/` is the last-focused active tab. Assert that the select's value is the `Second` id. If the extension-tab popup cannot see the site as active, call `profileForUrl` through `sw.evaluate` on the site's URL instead, and note that in the check name.
  - `Popup preselects the default on other pages`: the same check from `http://127.0.0.1:${PORT}/short.html`.
  - `A capture with the Second profile reports to its recipients and customer number`:
    - trigger `sw.evaluate(() => chrome.runtime.sendMessage(...))`, or click the popup's visible-capture button with `Second` selected;
    - save in the editor;
    - the saved JSON has `reporter.customerNo === 'P-2'`;
    - the mailto or markdown contains `second@example.com`, whichever the existing tests already read.
  - `Choosing a profile in the popup does not change the default`: the stored `activeProfileId` is unchanged.

  Remove the `Second` profile afterwards, so the import section's counts hold.
- [ ] **Step 2: Run and verify the new checks fail** against the Task 3 build. Run `npm run build && xvfb-run -a node scripts/e2e.mjs`.
- [ ] **Step 3: Implement the popup changes.**
- [ ] **Step 4: Run and verify all checks pass.**
- [ ] **Step 5: Commit:** `feat(popup): profile per capture, preselected by the page's domain`.

---

### Task 5: Options page with draft, Save buttons, unload warning, profile tabs and customer number

**Files:**
- Create: `components/ListField.tsx`
  - A text input for comma-separated lists.
  - It keeps its own text state, so typing a comma or a half-written address is never re-rendered away.
  - On every `onInput` it calls `onChange(parse(text))`.
  - It resyncs its text from `value` only when its `key` changes. The caller keys it by profile id.
- Modify: `entrypoints/options/OptionsApp.tsx`.
- Modify: `lib/i18n/en.json`, `lib/i18n/pl.json`.
- Modify: `scripts/e2e.mjs`, `scripts/make-docs-shots.mjs`.

**Interfaces:**
- Consumes: `isDirty`, `OptionsState` (Task 2); `defaultProfile`, `saveSettings`, `loadSettings`.
- Behaviour:
  - **State.** `saved: OptionsState` and `draft: OptionsState` are both loaded at mount: the settings, plus the `parsePosition` of `cameraBubblePosition`. Every control edits `draft`. Text inputs use `onInput`, not `onChange`, so the draft and the Save button follow every keystroke.
  - **Save buttons.**
    - There are two **Save settings** buttons: one under the `h1`, and one above the footer.
    - Both have `class="primary"` and `disabled={!isDirty(saved, draft)}`.
    - On click:
      1. `await saveSettings(draft.settings)`;
      2. `await chrome.storage.local.set({ cameraBubblePosition: draft.bubblePosition })`;
      3. `setSaved(draft)`;
      4. show the existing toast `options.saved`.
  - **Unload warning.** A `beforeunload` listener calls `e.preventDefault(); e.returnValue = ''` while dirty. Register it in an effect that depends on dirtiness.
  - **Bubble position changed elsewhere.** The `chrome.storage.onChanged` listener for `cameraBubblePosition` (dragging on a page) updates `saved.bubblePosition`. It also updates `draft.bubblePosition` when the draft's corner was not edited, that is when it equals the old saved value.
  - **Profile tabs.**
    - A `div role="tablist"` holds:
      - one `button role="tab"` per profile, labelled `name`, with ` ★` appended when it is the default;
      - then a `+` tab with the title `options.profiles.add`;
      - then the import file control.
    - Local state `tabId` selects the panel and starts at the default.
    - Adding a profile:
      - creates `defaultProfile(newId())` named `Profile N`;
      - selects its tab;
      - does **not** change the default.
    - The panel shows:
      - all existing profile fields;
      - a new field `options.profiles.customerNo`, with the hint `options.profiles.customerNoHint`;
      - **Set as default** (`options.profiles.makeDefault`), disabled on the default;
      - **Export**, which exports the draft profile;
      - **Delete profile**.
    - Delete is disabled when only one profile is left. Deleting the default makes `profiles[0]` of the rest the default. The selected tab moves to the default.
    - The old "Active" radio is removed.
  - **Import.** Confirming the preview adds the profile to the **draft**, selects its tab and does not change the default. The confirm button keeps its text key but gets new copy: EN `Add this profile`, PL `Dodaj ten profil`. Update `options.profiles.importPreview` to "This file will be added as a new profile:" / "Ten plik zostanie dodany jako nowy profil:".
  - **List fields.** `emailTo`, `emailCc` and `domains` use `ListField`, parsing with `emailList` and `parseDomainList`.
- New i18n keys:

  | Key | EN | PL |
  |---|---|---|
  | `options.save` | Save settings | Zapisz ustawienia |
  | `options.profiles.default` | Default | Domyślny |
  | `options.profiles.makeDefault` | Set as default | Ustaw jako domyślny |
  | `options.profiles.customerNo` | Customer no. for this project | Nr klienta w tym projekcie |
  | `options.profiles.customerNoHint` | Used in reports for this project instead of the customer no. above. Leave empty to use that one. | W raportach tego projektu zastępuje nr klienta podany wyżej. Zostaw puste, by używać tamtego. |
  | `options.profiles.defaultHint` | The popup picks the profile whose project domains match the page, otherwise the default. | Popup wybiera profil, którego domeny pasują do strony, a w pozostałych przypadkach domyślny. |

  Remove `options.profiles.active`.

- [ ] **Step 1: Update the e2e scripts for explicit save and add the checks.**
  - In `scripts/e2e.mjs`, `setField` keeps `fill` and stops dispatching `change`.
  - Add `const saveOptions = async () => { await options.locator('button:has-text("Save settings")').first().click(); await waitFor(...stored settings reflect...) }`. Call it after the initial field block and after `Project domains`.
  - New checks:
    - `Save buttons are disabled while nothing changed`: both buttons (count 2) are disabled right after load.
    - `Editing a field enables Save and stores nothing yet`: after `fill('Company', …)`, the button is enabled and `chrome.storage.sync` still has the old company.
    - `typed value saved without blur`: `fill` the Company field, then click Save immediately; the stored company equals the typed value.
    - `beforeunload when dirty`: register `options.once('dialog', d => { seen = d.type(); d.dismiss(); })` after a `fill`, then `options.reload()` (catch the error) and assert `seen === 'beforeunload'`. Accept the dialog afterwards.
    - `no beforeunload after save`: save, reload, and no dialog appears.
    - `tabs: add selects the new tab and keeps the default`: click `+`; the tab count goes up by one, the new tab has `aria-selected="true"`, and after Save the stored `activeProfileId` is unchanged.
    - `deleting the default promotes the first`: set the new tab as default, save, delete it, save; the stored `activeProfileId === profiles[0].id` and 1 profile is left.
  - Adapt the import section: the button text is `Add this profile`, the stored state is asserted only after Save, and `activeProfileId` is **unchanged** after import, replacing the old "selects it" assertion.
  - In `scripts/make-docs-shots.mjs`, remove the `change` dispatch and click Save after the field block, before `settings.png`.
- [ ] **Step 2: Run and verify the new checks fail.** Run `npm run build && xvfb-run -a node scripts/e2e.mjs`.
- [ ] **Step 3: Implement** `ListField`, the draft, the Save buttons, the unload guard, the tabs, the customer number field and the i18n changes.
- [ ] **Step 4: Run and verify everything passes.** Run `npx tsc --noEmit -p .`, `npx vitest run`, `npm run build && xvfb-run -a node scripts/e2e.mjs` and `xvfb-run -a node scripts/e2e-tabcapture.mjs`.
- [ ] **Step 5: Commit:** `feat(options): explicit save with unload warning; profile tabs with a default; customer no. per project`.

---

### Task 6: Documentation, compliance text and screenshots

**Files:**
- Modify: `PRIVACY.md`. Where console capture is limited to "domains configured in your project profile", say that it covers the domains of **any** of your project profiles. It is still empty by default.
- Modify: `docs/STORE_LISTING.md`
  - Add `**Decision (2026-12-21, v0.14.0):**`: the console wrapper scope is the union of all profiles' domains, because the profile is now chosen per capture, after page load. There is no new permission and no new data leaving the machine.
  - Update "Last validated" to v0.14.0.
- Modify: `README.md`, with a settings bullet covering explicit save, profile tabs, the default profile with auto-select by domain, and the customer no. per project.
- Modify: `docs/manual/USER_GUIDE.en.md`, `docs/manual/USER_GUIDE.pl.md`
  - In the settings section: the Save button and unload warning, tabs, default ★, the customer no. per project, and "every change saves automatically" replaced with the Save button text.
  - In the popup section: profile choice per capture, preselected by domain.
- Modify: `CHANGELOG.md`, in `## [Unreleased]` under Added / Changed.
- Regenerate: `npm run build && xvfb-run -a node scripts/make-docs-shots.mjs && node scripts/make-docs-html.mjs && node scripts/make-docs-pdf.mjs && node scripts/make-store-shots.mjs`.

- [ ] **Step 1: Write the doc changes.**
- [ ] **Step 2: Regenerate and look at** `docs/manual/images/settings.png`, `settings-recording.png`, `popup.png` and `recorder-done.png`. "1 clip(s)" must still show, and the settings shot must show the Save button and the tab strip.
- [ ] **Step 3: Commit:** `docs: explicit save, profile tabs, default profile and per-project customer no.; current screenshots, guide and PDFs`.
