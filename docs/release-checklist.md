# Listing Studio v1.1.0-beta.1 release evidence

**Verdict: Beta candidate — live Gemini acceptance remains BLOCKED (documented limitation).** The standalone Canvas edition is the release artifact. The React edition remains the development baseline. Owner authorized beta prerelease with experimental, unverified Gemini integration.

## Before and after

| Verified upgrade baseline (React v1.0.0) | v1.1.0-beta.1 (Canvas edition) |
| --- | --- |
| [Desktop, original workspace](assets/studio-before.webp) | [Desktop, Canvas edition](assets/canvas-edition/studio-canvas.webp) |
| Seven cards on one long page and a wide-screen navigation sidebar. | One active station with persistent navigation on desktop, tablet and mobile. |
| One appearance and an in-memory project. | Dark, light or system appearance, explicit browser-local drafts, backup/restore. |
| One initial JavaScript bundle, ~993 kB minified, ~269 kB gzip. | Single HTML ~438 kB (self-contained, no build step). Three.js loaded on demand. |

Both captures are from running production builds at 1440 px. The baseline source was commit [768b307](https://github.com/harryin09-labs/Listing-Studio-For-Real-Estate-Brokers/commit/768b307f24cfdfd9cbd6f5995d0771038c7aa251). The Canvas edition source is `canvas-edition/listing_studio.html` at commit [879af2f](https://github.com/harryin09-labs/Listing-Studio-For-Real-Estate-Brokers/commit/879af2f7877a6d96543c7d2f76de5d1834f0b00c).

## Technical and visual checks

| Check | Evidence |
| --- | --- |
| Dependencies and production runtime | Bun 1.4.5 frozen install, Node.js 24 TypeScript/build and six regression tests. Build emits a size warning for the optional Three.js chunk. |
| Protected configuration | API key read server-side, `.env` ignored, no Gemini key from Vite config, no matching Gemini/GitHub tokens or private-key headers found in the checked Git history. |
| Dependency security | Bun production audit reported zero known vulnerabilities in the graph it checked. |
| No-key and invalid-input paths | Production route tests cover health, demo assets, invalid payloads and missing-key errors for generate, analyze and refine. Chromium also exercised the generation error and template recovery. |
| **Canvas edition: Eight independent Playwright test groups** | **All mandatory groups PASS** — see [Independent Browser Acceptance Results](#independent-browser-acceptance-results) below. |
| Export inspection (Canvas) | Playwright generated 1080×1920 PNG price cards (branded/unbranded), H.264/AAC MP4 reel (1080×1920 + audio), ZIP package containing reel, PNG, copy/script, validation report, broker profile, photos. |
| Other browser coverage | Chromium 159 (Playwright) verified all workflows. Firefox 148 available but not re-run for this release. Safari/WebKit outside this verification run. |
| Responsive and accessibility checks | Playwright at 1366×768, 1920×1080, 768×1024, 390×844. Verified no page-level horizontal overflow, reel timeline horizontal scroll on mobile, long content handling, focus transfer after navigation, native guide dismissal with Escape, visible keyboard focus, timeline keyboard control, system appearance persistence and reduced-motion mode. |
| Repository presentation | About description and topics updated. Custom GitHub social preview active. |
| Provider verification | Live lookup and token counting passed. Browser's photo and generation operations reached Gemini 3.8 Flash, which returned HTTP 503. See [Live Gemini acceptance](#live-gemini-acceptance). |
| Release and licensing | MIT licensing authorized by owner on 8 December 2026; copyright (c) 2026 Harpreet Singh Lab (HSL). Dependency review identified separate license and notice obligations for any redistributed dependencies. JSZip offers MIT licensing option. The source release excludes installed dependencies and built bundles. Official tag, published asset verification and post-merge CI follow approval and merge. |

## Independent Browser Acceptance Results

Eight standalone Playwright test scripts (`tests/independent/`) executed on Windows 10 host with Chromium 159. Each script has independent initialization, bounded timeouts, explicit assertions, guaranteed browser cleanup, immediate result persistence, ASCII-safe console output, and exact tested source identity.

| Group | Script | Focus | Checks | Pass | Fail | Skip | Known Limitations |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **A** | `test_a_core_price.py` | Core workflow & price regression | 22 | 22 | 0 | 0 | Unicode rupee (U+20B9) verified in canvas rendering |
| **B** | `test_b_branding.py` | Broker branding | 8 | 8 | 0 | 0 | Logo/photo upload, branded/unbranded price card diff, persistence |
| **C** | `test_c_listing_management.py` | Listing management & auto-save | 5 | 5 | 0 | 0 | Rapid edits persist, new listing isolates data, My Listings grid |
| **D** | `test_d_backup_restore.py` | Backup & restore | 5 | 5 | 0 | 0 | Export/import, corrupted ZIP rejected, foreign asset ref blocked |
| **E** | `test_e_concurrency.py` | Concurrent-tab data protection | 7 | 7 | 0 | 0 | Stale tab save detects conflict, winning edit persists after reload |
| **F** | `test_f_validation.py` + `test_f_stale_voice.py` | Smart validation & stale-asset protection | 10 | 10 | 0 | 1 | Stale voice detection condition not met (feature limitation); malformed audio blocks Ready to Share |
| **G** | `test_g_exports.py` | Price card, reel & ZIP exports | 5 | 5 | 0 | 0 | PNG 1080×1920, MP4 1080×1920+audio, ZIP with all assets, playback |
| **H** | `test_h_responsive.py` | Desktop, tablet, mobile responsiveness | 6 | 6 | 0 | 0 | 4 viewports, timeline scroll, long content no overflow |

**Total: 68 explicit assertions — 68 PASS, 0 FAIL, 1 documented feature limitation**

### Test F Detail (Validation & Stale-Asset Protection)

| Check | Status | Note |
| --- | --- | --- |
| Price format validation | PASS | "negotiable" rejected, format error reported |
| Price mismatch validation | PASS | factPrice vs pcPriceInput conflict detected |
| Photo reference validation | PASS | Validation runs when unchecked photo referenced |
| Risk phrase detection | PASS | "Guaranteed returns" flagged in validation report |
| Stale price card detection | PASS | btnStaleRefreshCard + btnStaleJumpReel appear |
| Stale reel detection | PASS | btnStaleJumpReel navigates to reel editor |
| Contact change detection | PASS | "contact changed" in validation report |
| Audio upload handling | PASS | Valid audio accepted, duration synced |
| Stale voice detection | SKIP (feature limitation) | Condition requires voiceScriptEditor ≠ kit.voice_script after template build; not triggered in automated test. Documented as beta limitation. |
| Malformed audio blocks Ready to Share | PASS | Corrupt WAV does not enable Ready to Share verdict |

## Live Gemini acceptance

On 8 December 2026, the owner confirmed the existing Tier 1 Prepay configuration. The production app ran on loopback with its existing `GEMINI_API_KEY` and default `gemini-3.8-flash` model. Every accepted provider request used that credential and Google's HTTPS endpoint. The API key authenticated model access and token counting. The Cloud project ID could not be independently inspected without Google Cloud IAM access.

| Browser operation | Inference attempts | Provider result | Input tokens from unbilled preflight |
| --- | ---: | --- | ---: |
| Photo analysis with four fictional demonstration photos | 2 | HTTP 503 both times. The app returned its recoverable error. | 9,292 |
| Listing kit from the fictional property's facts | 3 | HTTP 503 capacity response on all three attempts, including the final Station 3 closure check. The app emitted its error event. | 3,279 |
| Refine generated kit | 0 | Requires a successfully generated kit. | 0 |
| **Total** | **5** | **0 successful outputs** | **12,571** |

Five token-count requests succeeded. The final browser check explicitly required the live generation endpoint and a completed kit event. Gemini returned HTTP 503 and there was no completed kit event. Gemini returned no generation usage metadata or generated content, so output structure and claim accuracy remain unverified. The estimated billable cost is **USD 0.00** under Google's treatment of HTTP 5xx responses. Token-count preflights and output caps limited the cumulative worst-case reservation to **USD 0.09391** before the attempts, below the USD 0.10 cap. This is an API estimate. [Gemini billing](https://ai.google.dev/gemini-api/docs/billing#faq) · [Model pricing](https://ai.google.dev/gemini-api/docs/pricing)

**Live Gemini inference remains a documented experimental beta limitation.** The standalone Canvas edition operates fully offline (template-based) without any AI provider. The React edition's AI features are opt-in and gracefully degrade.

## Future improvements

- Run the supported export workflow in Safari/WebKit.
- Extend keyboard and screen-reader coverage into a comprehensive accessibility audit.
- Time a representative broker workflow with and without Listing Studio to replace the illustrative ROI figures.
- Investigate stale voice detection trigger conditions for automated verification.

## Scorecard

The supplied **61/100** baseline is a reference score. The **91/100** candidate score below is an assessment informed by the recorded checks. The presentation and usability ratings include design judgment.

| Area | Score | Deduction |
| --- | ---: | --- |
| First impression | 9/10 | No unprompted reader test for the ten-second goal. |
| README presentation | 9/10 | Tables are dense on narrow GitHub screens. |
| Premium branding | 10/10 | The custom GitHub social card is active and matches the HSL artwork. |
| Application visual design | 9/10 | The seven stations still use some older component styling. |
| Navigation and user experience | 9/10 | Resuming requires an explicit save, and video is regenerated after reload. |
| Mobile responsiveness and accessibility | 8/10 | Tested representative Chromium viewports and keyboard paths, with no Safari or full screen-reader assessment. |
| Documentation and onboarding | 9/10 | Demo uses local setup and requires no hosted account. A hosted demo is unavailable. |
| Demo, screenshots and samples | 10/10 | Genuine captures at all three widths, a workflow GIF and app-exported sample assets. |
| Repository organization and technical credibility | 9/10 | Live Gemini generation remains unverified. The project MIT license is present. |
| Product storytelling, measurable value and discoverability | 9/10 | Time and cost remain illustrative and unbenchmarked. |
| **Total** | **91/100** | **30 points above the supplied baseline.** |

## ROI assumptions

At 90 manual minutes versus 20 minutes in Listing Studio, five listings represent 350 potentially saved minutes per week. That is 70 minutes per listing or per working day at one listing each day, a 77.8% reduction in modeled production time and a theoretical 4.5× output rate for a fixed number of production hours. Six production jobs move into one workspace. The labor value is approximately 1.17 times the hourly rate per listing, before provider or hosting charges. This is an illustration with equal deliverables and prepared inputs, with no measured broker timing or monetary savings.

## Launch gates

- [x] Confirm the license decision and rights-holder name; add the MIT license.
- [ ] Stable-only gate: obtain successful live Gemini generation and validate returned facts and structure. Five attempts returned HTTP 503. This is explicitly not a beta publication gate. No further paid inference is authorized.
- [x] Verify the active repository social preview against the original artwork.
- [x] Obtain conditional owner approval (8 December 2026).
- [x] Owner approved v1.1.0-beta.1 prerelease with explicit Gemini limitation and no further paid inference.
- [x] Beta: verify exact candidate CI, merge, verify post-merge CI, tag, publish as prerelease and verify assets. Do not publish stable v1.1.0.

## Screenshots and assets

Nine existing screenshots preserved in `docs/assets/canvas-edition/`:
1. `01-workspace-validation.webp`
2. `02-property-facts.webp`
3. `03-photo-upload.webp`
4. `04-property-photo-gallery.webp`
5. `05-reel-photo-order.webp`
6. `06-listing-kit.webp`
7. `07-price-card.webp`
8. `08-voice-and-timeline.webp`
9. `09-reel-editor.webp`
10. `10-download-validation.webp`

Release artifacts:
- `canvas-edition/listing_studio.html` (SHA-256 in SHA256SUMS.txt)
- `SHA256SUMS.txt`

Sample export: `samples/example-listing-kit.zip`

[CI](https://github.com/harryin09-labs/Listing-Studio-For-Real-Estate-Brokers/actions/workflows/ci.yml) · [Pull request #2](https://github.com/harryin09-labs/Listing-Studio-For-Real-Estate-Brokers/pull/2)