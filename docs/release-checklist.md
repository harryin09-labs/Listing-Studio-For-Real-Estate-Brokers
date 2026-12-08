# Listing Studio v1.0.0 release evidence

**Verdict: PASS WITH FINDINGS.** The local workflow is suitable for review. A provider-backed Gemini generation run and final release verification remain open. MIT licensing and conditional launch authorization were approved by the owner on 8 December 2026.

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
| Provider verification | Live model lookup and token counting passed for Gemini 3.8 Flash. Live generation, photo analysis, refinements and provider-side retries still need an approved inference run. The checks made no billable requests. [Gemini billing](https://ai.google.dev/gemini-api/docs/billing#faq) |
| Release and licensing | MIT licensing was authorized by the owner on 8 December 2026; copyright (c) 2026 Harpreet Singh Lab (HSL). The dependency review identified separate license and notice obligations for any redistributed dependencies. JSZip offers an MIT licensing option. The source release excludes installed dependencies and built bundles. The official tag, published asset verification and post-merge CI follow approval and merge. |

[Screenshots and demos](../README.md#demo-and-samples) · [Sample export ZIP](samples/example-listing-kit.zip) · [CI](https://github.com/harryin09-labs/Listing-Studio-For-Real-Estate-Brokers/actions/workflows/ci.yml) · [Pull request](https://github.com/harryin09-labs/Listing-Studio-For-Real-Estate-Brokers/pull/1)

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
- [ ] Run provider-backed acceptance checks using an approved Gemini configuration.
- [x] Verify the active repository social preview against the original artwork.
- [x] Obtain conditional owner approval (8 December 2026).
- [ ] After remaining blocking gates pass, merge, tag, publish, verify asset downloads and confirm post-merge CI.
