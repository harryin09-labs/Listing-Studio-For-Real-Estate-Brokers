<div align="center">
  <img src="docs/assets/banner.svg" alt="Listing Studio by Harpreet Singh Lab" width="100%">

# Listing Studio

**Turn property photos and verified facts into vertical walkthrough reels, branded price cards and downloadable listing kits.**

A marketing workspace for real estate brokers, agents and property marketing teams.

**v1.0.0-beta.1 — verified local/template workflow. Gemini integration is experimental and live inference remains unverified (HTTP 503). No API key is required for the local demo.**

[![CI](https://github.com/harryin09-labs/Listing-Studio-For-Real-Estate-Brokers/actions/workflows/ci.yml/badge.svg)](https://github.com/harryin09-labs/Listing-Studio-For-Real-Estate-Brokers/actions/workflows/ci.yml)
[![React](https://img.shields.io/badge/React-19-133A3D?logo=react&logoColor=F5EFE3)](#technology)
[![Gemini](https://img.shields.io/badge/Gemini-experimental-133A3D?logo=googlegemini&logoColor=F5EFE3)](#technology)

[Demo & samples](#demo-and-samples) · [Quick start](#quick-start) · [Workflow](#workflow) · [Release evidence](docs/release-checklist.md)

<img src="docs/assets/studio-desktop.webp" alt="Listing Studio desktop reel editor with a vertical property preview, scene timeline and export controls" width="100%">
</div>

## One workspace for the listing

| | |
| --- | --- |
| **What it does** | Turns property photos and facts into listing copy, reel scripts, editable price cards and vertical walkthroughs you can package for download. |
| **Who it helps** | Brokers, property agents, marketing teams and independent professionals preparing residential listings, with defaults tailored to Indian real estate. |
| **The problem** | Producing a reel, a description and pricing graphics takes time brokers could spend with prospective buyers. |
| **Why it happens** | Photo editing, copywriting, graphic design and video production often happen in separate tools. |
| **How Listing Studio helps** | Seven guided stations reuse one fact sheet across local template drafts and optional experimental Gemini drafts, photo lighting, price cards, narration and reel editing. |
| **Practical benefit** | Prepare consistent material for portals, Instagram and WhatsApp, then hand off one package for review or publishing. |

## Potential value

**Illustrative estimate. This could save 70 minutes per listing and approximately 5 hours 50 minutes per week at five listings.**

| Metric | Example scenario |
| --- | ---: |
| Manual preparation vs. Listing Studio | 90 min vs. 20 min per listing |
| Time saved per working day | 70 min at one listing per day |
| Time saved per week | 5 hr 50 min at five listings |
| Production time reduction | 77.8% |
| Potential throughput | 4.5× per production hour, assuming the same effort per listing |
| Manual steps consolidated | 5 of 6 assumed tool transfers avoided if the six production jobs used six separate tools |
| Potential labor value | 1.17 × hourly labor cost per listing, before any provider or hosting costs |

This scenario assumes verified facts and photos are ready, one approval pass, and comparable finished copy, graphics and reel. It excludes photography, revisions and publishing. The six jobs are photo prep, copywriting, graphics, narration, video and packaging. The transfer estimate models tool handoffs and does not count individual clicks. No customer time or cost benchmark has been collected.

## Use cases

| Use case | Benefit |
| --- | --- |
| Residential listings | Turn a home’s photo set and fact sheet into a consistent set of listing assets. |
| Luxury promotion | Give high-end homes a coordinated visual treatment with editable colors, photo layouts and a matching end card. |
| Social walkthrough reels | Arrange room photos into a vertical walkthrough with editable scene timing, captions and movement. |
| Instagram marketing | Pair a vertical reel with a draft caption and hashtags for manual posting. |
| WhatsApp promotion | Share the photo, price card or reel alongside concise property copy and an approved contact number. |
| Property portals | Start a portal description from the same fact sheet used for graphics and video. |
| Branded price cards | Build a shareable 1080 × 1920 pricing graphic with editable highlights, a call to action and photo backgrounds. |
| AI-assisted narration | Start with a template script or optional experimental Gemini-assisted script and record it or import an externally generated voice track. |
| Agency workflows | Give a reviewer the copy, graphics and available media in one handoff package. |
| Downloadable marketing kits | Bundle the price card, copy and any exported reel or narration into a ZIP. |

## Before and after

| Traditional workflow | With Listing Studio |
| --- | --- |
| Switch between production tools | Follow seven stations in one workspace |
| Rewrite property details by channel | Draft portal, Instagram and WhatsApp copy from shared inputs |
| Prepare photos in a separate editor | Compare originals with locally adjusted photos |
| Build pricing graphics from scratch | Customize a reusable vertical price card |
| Assemble video in a separate editor | Edit scenes and export from the browser |
| Collect files by hand | Download an organized ZIP and optional reel-photo bundle |

## Workflow

1. **Start with a listing.** Enter verified property facts, upload photos and select three to eight images for the walkthrough.
2. **Work in the browser.** The React workspace runs photo and media tools locally. Express handles optional requests to Gemini.
3. **Draft and edit.** Generate listing copy and a reel script with Gemini or a local template, then fine-tune lighting, the price card, narration and scenes.
4. **Download the kit.** Export a ZIP with copy, script, a price card and selected photos, plus the video and narration when available.

| Station | What you can do |
| --- | --- |
| Home facts | Record price, location, property details and the approved contact number. |
| Photos | Arrange the walkthrough and compare original and adjusted lighting. |
| Listing kit | Draft copy, FAQ and a reel script with Gemini or the local template. |
| Price card | Customize the vertical graphic and download it as PNG. |
| Voice | Record, upload or use captions only. Label synthetic audio when used. |
| Reel studio | Scrub scenes, edit motion and timing, and export MP4 or WebM where supported. |
| Download | Export a ZIP, individual assets or selected photos and review the pre-post checklist. |

## Demo and samples

Run the app and select **Load demo** to try a fictional apartment without a Gemini key. The sample kit uses the local template. The property images are synthetic and every screenshot below comes from the running application.

<p align="center">
  <img src="docs/assets/studio-tablet.webp" alt="Listing Studio photos workspace on a tablet with lighting comparison open" width="58%">
  <img src="docs/assets/studio-mobile.webp" alt="Listing Studio price card workspace on a mobile screen" width="31%">
</p>

[Short walkthrough demo](docs/assets/studio-demo.gif) · [Sample price card](docs/samples/price-card.png) · [Sample copy and script](docs/samples/listing-kit-copy-and-script.txt) · [Example kit ZIP](docs/samples/example-listing-kit.zip)

## December 2026 — upgraded Canvas prototype

The upgraded Gemini Canvas prototype (screenshots supplied by the maintainer on 9 December 2026) extends the seven-station workflow with the following visible features. These are **prototype observations, not claims that the released React application contains the same implementation**.

| Upgrade | Observed capability |
| --- | --- |
| Broker branding | Collapsible brand profile, branding toggle and profile editor entry point. |
| Listing workspace | New Listing, My Listings, Save Now, More Actions and a last-saved indicator. |
| Smart validation | Readiness score, critical issues, warnings, recommendations, passed checks and review/report controls. |
| Asset freshness | Contact-change warning and targeted price card refresh. |
| Export quality control | Draft ZIP output, optional validation report, automatic checks and manual broker sign-off. |

See [Canvas upgrade preview and acceptance notes](docs/canvas-upgrade-preview.md) for evidence boundaries, screenshot inventory and remaining integration checks. The uploaded standalone implementation is now available at [Canvas edition](canvas-edition/listing_studio.html) (download and open in Chrome, or serve locally). It is a separate preview, not a replacement for the released React application. JavaScript syntax check passed on the uploaded file; browser acceptance remains pending. The standalone source has an empty API key and direct Gemini requests; do not embed a secret in public client code. Local template mode is the intended no-key workflow.

## Technology

<details>
<summary>Stack and technical roles</summary>

| Tool | Role |
| --- | --- |
| React | Renders the seven-station workspace and keeps the current listing in sync. |
| TypeScript | Defines contracts for property inputs, media, kits and exports. |
| Vite | Serves the frontend in development and builds the production bundle. |
| Google Gemini AI | Experimental integration intended to draft or refine copy and analyze selected thumbnails; live inference has not passed acceptance. |
| Google AI Studio | Provides Gemini key setup and an optional external workflow for generating speech to import. |
| Express.js | Serves the application and handles the AI endpoints. |
| Node.js | Runs the Express server and the automated regression tests. |
| Tailwind CSS | Styles the interface and its responsive layouts. |
| Three.js | Renders the optional desktop floor-plan hero. |
| HTML Canvas | Applies photo adjustments and draws price cards and reel frames. |
| Web Audio API | Decodes narration and mixes reel audio locally. |
| JSZip | Packages available media, text and graphics for download. |
| Lucide React | Supplies the workflow and control icons. |
| Motion | Animates interface elements with the existing component library. |
| Bun | Installs the locked dependency graph and runs project scripts. |
| GitHub Actions | Checks frozen install, TypeScript, production build and regression tests. |

</details>

```text
React workspace → Canvas / Web Audio / MediaRecorder / JSZip → local downloads
                → Express /api → Gemini (optional)
                → IndexedDB → draft on this browser
```

## Quick start

Install Node.js 24 LTS and Bun 1.4.5, then run:

```sh
git clone https://github.com/harryin09-labs/Listing-Studio-For-Real-Estate-Brokers.git
cd Listing-Studio-For-Real-Estate-Brokers
bun install --frozen-lockfile
bun run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Select **Load demo** to start with sample data. For AI features, copy [`.env.example`](.env.example) to `.env`, set your server-side `GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com/apikey), and restart. See [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) for provider costs.

```sh
bun run lint
bun run build
bun run test
bun run start
```

The production server serves the built frontend and API on loopback by default. Set `HOST` and `PORT` for a reverse proxy or container. For shared deployments, restrict access and control request volume before connecting a billable key. Use HTTPS for microphone access outside localhost.

## Privacy and responsible AI

- **Local** — Photo lighting, audio processing, rendering, downloads and explicitly saved drafts stay in the browser. Drafts contain property details and media. Use Reset workspace to clear them from a shared device.
- **Optional AI requests** — Photo analysis shares selected thumbnails. Kit generation and refinement share property facts, room notes and related kit context with Gemini. Property contact details can be included. Submit only data you have permission to share.
- **Before publishing** — Check generated claims against the original facts, confirm pricing, and label synthetic narration. Export format and audio behavior depend on the browser.

## Project status and contributions

The v1.0.0-beta.1 prerelease focuses on the local broker workflow. Hosted access controls and broader browser verification are follow-up work. See the [release evidence](docs/release-checklist.md) and [beta release notes](docs/releases/v1.0.0.md). The project is licensed under the [MIT License](LICENSE), with copyright held by Harpreet Singh Lab (HSL). Third-party dependencies retain their own licenses.

Built by [Harpreet Singh Lab](https://github.com/harryin09-labs). If you try the demo, [open an issue](https://github.com/harryin09-labs/Listing-Studio-For-Real-Estate-Brokers/issues/new) with the browser and station you tested, star the repository, or share the walkthrough with a broker. [Launch kit](docs/marketing/launch-kit.md)
