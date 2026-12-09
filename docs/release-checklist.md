# Listing Studio v1.0.0-beta.1 release evidence

**Verdict: Beta candidate — live Gemini acceptance remains BLOCKED.** On 8 December 2026 the owner explicitly authorized a beta prerelease with experimental, unverified Gemini integration and no additional paid inference. Stable v1.0.0 remains gated on successful live provider acceptance.

## Before and after

| Verified upgrade baseline | v1.0.0 candidate |
| --- | --- |
| [Desktop, original workspace](assets/studio-before.webp) | [Desktop, new workspace](assets/studio-after.webp) |
| Seven cards on one long page and a wide-screen navigation sidebar. | One active station with persistent navigation on desktop, tablet and mobile. |
| One appearance and an in-memory project. | Dark, light or system appearance, a fictional demo and explicit browser-local drafts. |
| One initial JavaScript bundle, 992.76 kB minified and 268.69 kB gzip. | Initial JavaScript around 444 kB minified and 133 kB gzip. Three.js is loaded separately on larger screens when motion is enabled. |

Both captures are from running production builds at 1440 px. The baseline source was commit [768b307](https://github.com/harryin09-labs/Listing-Studio-For-Real-Estate-Brokers/commit/768b307f24cfdfd9cbd6f5995d0771038c7aa251). The baseline frozen install, TypeScript, build and app/health boot passed.

## Technical and visual checks

| Check | Evidence |
| --- | --- |
| Dependencies and production runtime | Bun 1.4.5 frozen install, Node.js 24 TypeScript/build and six regression tests. Build emits a size warning for the optional Three.js chunk. |
| Protected configuration | API key read server-side, `.env` ignored, no Gemini key from Vite config, no matching Gemini/GitHub tokens or private-key headers found in the checked Git history. |
| Dependency security | Bun production audit reported zero known vulnerabilities in the graph it checked. |
| No-key and invalid-input paths | Production route tests cover health, demo assets, invalid payloads and missing-key errors for generate, analyze and refine. Chromium also exercised the generation error and template recovery. |
| End-to-end workflow | Chromium exercised all seven stations, including synthetic inputs, invalid image handling, photo comparison, copy template, PNG, imported narration and a synthetic-microphone recording, timeline scrubbing, playback, video export, ZIP and draft recovery. |
| Export inspection | Chromium generated a 1080 × 1920 H.264/AAC MP4 and a ZIP containing the reel, PNG, copy/script, WAV and four adjusted JPEGs. Narration was generated locally for the fictional example and marked in the reel. |
| Other browser coverage | Firefox 148 verified the demo, reel preview, PNG, ZIP and 1080 × 1920 VP8/Opus WebM export. The WebM lacks a container duration field. Its encoded timestamps confirmed approximately 16.6 seconds of video. Safari/WebKit remains outside this verification run. |
| Responsive and accessibility checks | Chromium at 1440, 768 and 390 px. Verified no page-level horizontal overflow in tested views, focus transfer after navigation, native guide dismissal with Escape, visible keyboard focus, timeline keyboard control, system appearance persistence and reduced-motion mode. |
| Repository presentation | About description and ten topics updated. The custom GitHub social preview is active. The image served by GitHub matches the [1280 × 640 repository artwork](assets/social-preview.png) byte for byte. |
| Provider verification | Live lookup and token counting passed. The browser’s photo and generation operations reached Gemini 3.8 Flash, which returned HTTP 503. See [live acceptance](#live-gemini-acceptance). |
| Release and licensing | MIT licensing was authorized by the owner on 8 December 2026; copyright (c) 2026 Harpreet Singh Lab (HSL). The dependency review identified separate license and notice obligations for any redistributed dependencies. JSZip offers an MIT licensing option. The source release excludes installed dependencies and built bundles. The official tag, published asset verification and post-merge CI follow approval and merge. |

[Screenshots and demos](../README.md#demo-and-samples) · [Sample export ZIP](samples/example-listing-kit.zip) · [CI](https://github.com/harryin09-labs/Listing-Studio-For-Real-Estate-Brokers/actions/workflows/ci.yml) · [Pull request](https://github.com/harryin09-labs/Listing-Studio-For-Real-Estate-Brokers/pull/1)

## Live Gemini acceptance

On 8 December 2026, the owner confirmed the existing Tier 1 Prepay configuration. The production app ran on loopback with its existing `GEMINI_API_KEY` and default `gemini-3.8-flash` model. Every accepted provider request used that credential and Google's HTTPS endpoint. The API key authenticated model access and token counting. The Cloud project ID could not be independently inspected without Google Cloud IAM access.

| Browser operation | Inference attempts | Provider result | Input tokens from unbilled preflight |
| --- | ---: | --- | ---: |
| Photo analysis with four fictional demonstration photos | 2 | HTTP 503 both times. The app returned its recoverable error. | 9,292 |
| Listing kit from the fictional property's facts | 3 | HTTP 503 capacity response on all three attempts, including the final Station 3 closure check. The app emitted its error event. | 3,279 |
| Refine generated kit | 0 | Requires a successfully generated kit. | 0 |
| **Total** | **5** | **0 successful outputs** | **12,571** |

Five token-count requests succeeded. The final browser check explicitly required the live generation endpoint and a completed kit event. Gemini returned HTTP 503 and there was no completed kit event. Gemini returned no generation usage metadata or generated content, so output structure and claim accuracy remain unverified. The estimated billable cost is **USD 0.00** under Google's treatment of HTTP 5xx responses. Token-count preflights and output caps limited the cumulative worst-case reservation to **USD 0.09391** before the attempts, below the USD 0.10 cap. This is an API estimate. [Gemini billing](https://ai.google.dev/gemini-api/docs/billing#faq) · [Model pricing](https://ai.google.dev/gemini-api/docs/pricing)

## Future improvements

- Run the supported export workflow in Safari/WebKit.
- Extend keyboard and screen-reader coverage into a comprehensive accessibility audit.
- Time a representative broker workflow with and without Listing Studio to replace the illustrative ROI figures.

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
- [x] Owner approved v1.0.0-beta.1 prerelease with explicit Gemini limitation and no further paid inference (8 December 2026).
- [ ] Beta: verify exact candidate CI, merge, verify post-merge CI, tag, publish as prerelease and verify assets. Do not publish stable v1.0.0.
