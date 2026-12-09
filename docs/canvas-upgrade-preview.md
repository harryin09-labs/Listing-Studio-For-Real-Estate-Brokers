# Listing Studio — December 2026 Canvas upgrade preview

**Status:** Maintainer-supplied prototype screenshots reviewed on 9 December 2026. Standalone source committed at `canvas-edition/listing_studio.html`. Integration into the released React/TypeScript application is pending.

## Outcome

Create branded property marketing assets, retain listing work and catch inconsistencies before sharing.

## Observed upgrades

- Broker Brand Profile panel with configuration status, Apply My Branding and Edit Profile.
- Listing workspace with New Listing, My Listings, Save Now, More Actions and saved timestamp.
- Readiness score (89/100 in supplied example), issue severity counters, Review Issues and Validation Report.
- Stale asset warning following contact change; Refresh Price Card action.
- Draft export status, optional validation report in ZIP, automated quality checks and manual sign-off.
- Existing seven stations remain visible, including offline template generation, price card preview, No Voice mode, reel editing and download controls.

## Screenshot inventory

Ten authentic Canvas captures supplied by the maintainer (not captures of the released React application):

| Capture | View |
| --- | --- |
| 01 | Workspace, readiness summary and broker branding |
| 02 | Home facts |
| 03 | Photo upload and enhancement |
| 04 | Additional photo selection |
| 05 | Ordered reel photographs |
| 06 | Template kit and reel plan |
| 07 | Price card |
| 08 | Voice mode and reel timeline |
| 09 | Reel preview and scene editor |
| 10 | Draft ZIP and pre-sharing quality checks |

Image files are pending upload. Review contact details and permission to publish property photos before adding public screenshots.

## Acceptance notes

- A saved indicator is visible; browser reopen, multi-listing isolation and backup restoration remain unverified.
- Branding controls are visible; branded PNG/video exports remain unverified because the profile is not configured in the supplied capture.
- The sample has 100% workflow completion but one critical issue and a draft verdict. Distinguish completion from readiness.
- The opening scene uses a bathroom photo; consider a stronger hero image.
- The opening price at playback time zero is zero as shown; verify animation reaches the exact listed price.
- The script exceeds its editorial word target.
- Contact-change stale asset warning remains visible; verify refreshing and re-exporting resolves all applicable issues.
- Dedicated WhatsApp link/QR workflow is not demonstrated.
- Live Gemini inference is not established by these template-mode captures.

## Integration gate

Executable Canvas source received; the GitHub blob matches the original upload except for a trailing newline. Node.js inline JavaScript syntax check passed; seven station sections confirmed. Chromium navigation to both file:// and localhost was blocked by ERR_BLOCKED_BY_ADMINISTRATOR in the review environment. Browser acceptance has not passed. Compare with the current React implementation, port or package only verified functionality, preserve existing tests and API security, use approved/redacted screenshots, and run build, lint, regression and browser acceptance checks before merging or issuing a new release.

## Release-blocking source review findings (9 December 2026)

- The stale-voice and stale-reel navigation buttons call `clearStaleTarget` before regeneration or re-export. Navigation alone must not clear freshness flags. Regression test required before release.
- `validateKitStructure` currently checks only a subset of required structure; invalid page objects and field types require negative acceptance tests.
- Standalone Gemini API key is empty; do not embed secrets in public client code. Live provider acceptance remains unverified.
- Original screenshots still require binary upload and public-use review (contact information and third-party watermarks).

No new release is claimed by this documentation update.
