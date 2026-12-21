# Explicit save, profile tabs, default profile, customer number per project (v0.14.0)

## User feedback

1. Settings that save themselves on every keystroke are annoying. Users want a
   **Save settings** button at the top and at the bottom of the page, enabled only
   when something really changed, and a warning before the page closes with unsaved
   changes.
2. Project profiles should be **tabs**. When there is more than one, the profile is
   chosen before the capture, and one profile is the default.
3. **The customer number can belong to a project.** A tester can have a different
   number in each project.

Decisions taken with the owner on 2026-12-21:

- **Profile choice:** a default profile plus a list in the popup.
- **Customer number:** a profile's number overrides the general one.
- **Export:** the number travels in the profile export.

## Design

### 1. Explicit save (options page)

- The page edits a **draft** copy of the settings. Nothing is written until **Save
  settings** is clicked. The button is at the top and at the bottom of the page.
- `dirty` = the draft differs from the last saved state (deep compare). Both buttons
  are disabled while `dirty` is false. After a save, the "Settings saved" toast
  shows.
- While `dirty`, a `beforeunload` handler asks Chrome to confirm closing.
  - Chrome shows its own fixed text ("Leave site? Changes you made may not be
    saved."). Pages can no longer supply their own message.
- **What the draft covers:**
  - Covered: reporter details, profiles (fields, add, delete, default), import (the
    confirmed profile is added to the draft), the toggles, and the camera bubble
    corner.
  - Not covered: the language. The language switch changes the page at once, so it
    stays immediate.
- **Export:** exports the profile as shown in its tab, so what you see is what the
  tester gets.

### 2. Profile tabs and the default profile

- **The profile section is a tab strip.**
  - There is one tab per profile, with a ★ on the default, plus a **+** tab that
    adds a profile.
  - The selected tab shows that profile's form, **Set as default**, **Export** and
    **Delete**.
  - **Import profile** sits next to the strip and opens the imported profile in a
    new tab.
- The stored `activeProfileId` keeps its name and now means **the default profile**.
  Keeping the name means no migration, and older versions on other synced devices
  keep working.
- **Popup:**
  - With more than one profile, the list shows at the top.
  - The popup starts at the first matching project domain or the default profile.
  - Picking another profile applies **to that capture or recording only**. The
    popup no longer writes the settings.
- **Handing the choice on:**
  - Captures: `capture` carries `profileId`, the background stores it on the
    `CaptureRecord`, and the editor loads that profile.
  - Recordings: the recorder opens as `recorder.html?profile=<id>`.
  - Both fall back to the default profile when the id is missing or deleted.
- **Console scope:** the console-error wrapper is installed on the domains of
  **any** profile, not only the default one. The profile is now chosen per capture,
  after the page has loaded. PRIVACY.md and STORE_LISTING.md get that sentence. It
  is still empty by default and still the user's own list.
- **Approved on 2026-12-21:** the popup preselects the profile whose domains
  match the current page, and otherwise the default.

### 3. Customer number per project

- `ProjectProfile.customerNo` is an optional string, empty by default. It is a field
  in the profile tab: "Customer no. for this project (overrides the one above)".
- `reporterFor(reporter, profile)` is a pure function in `lib/` with Vitest
  coverage. It returns the reporter with `customerNo` replaced by the profile's
  number when that is not empty. The editor and the recorder use it for the report
  file, the email and the copied report.
- `buildProfileFile` exports `customerNo`, and `parseProfileFile` reads it (length
  limited). The file stays at version 1: older versions ignore the unknown field.

## Tests

- Unit tests:
  - `reporterFor`;
  - profile file round trip with `customerNo`;
  - dirty detection;
  - the profile resolver (id → profile, falling back to the default).
- E2E:
  - nothing is saved until Save is clicked; both buttons are disabled when clean;
  - the `beforeunload` dialog appears when dirty;
  - tabs: add, set default, delete;
  - the popup choice reaches the editor's report;
  - the customer number override appears in the saved JSON.

## Out of scope

Reworking the general reporter section. It stays as it is: name, company,
AnyDesk, and the general customer number as the fallback.
