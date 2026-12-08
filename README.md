<div align="center">

<img src="docs/assets/banner.svg" alt="Listing Studio — AI real estate marketing workspace" width="100%" />

# Listing Studio

**From property photos to market-ready listing reels.**

[![React](https://img.shields.io/badge/React-19-133A3D?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-133A3D?logo=typescript)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-133A3D?logo=vite)](https://vite.dev/)
[![HSL](https://img.shields.io/badge/Harpreet_Singh_Lab-D4AF6A)](https://github.com/harryin09-labs)

[Workflow](#workflow) · [Quick start](#quick-start) · [Architecture](#architecture) · [Release readiness](docs/release-checklist.md)

</div>

## Overview

Listing Studio is a real-estate marketing workspace designed for Indian brokers. It combines property facts, photo preparation, AI-assisted listing copy, branded graphics, voiceover and browser-based reel editing in a guided workflow.

## Workflow

| Station | Purpose |
| --- | --- |
| 01 — Facts | Enter property details |
| 02 — Photos | Prepare property images and adjust lighting |
| 03 — Listing kit | Generate and review marketing copy |
| 04 — Price card | Customize branded pricing graphics |
| 05 — Voice | Prepare narration |
| 06 — Reel studio | Preview, edit and export the reel |
| 07 — Download | Package marketing assets and review the pre-post checklist |

The source includes portal copy, Instagram and WhatsApp copy, FAQs, fact-check information, price-card rendering and ZIP export. Output availability depends on the project inputs and browser capabilities.

## Quick start

Prerequisites: a Node.js version compatible with the pinned Vite dependency, Bun, and a Gemini API key for AI requests.

```sh
bun install --frozen-lockfile
```

Copy `.env.example` to `.env`, configure your own `GEMINI_API_KEY` and review `APP_URL`. Never commit credentials.

```sh
bun run dev
```

Open the local URL printed by the server (default port 3000).

| Command | Purpose |
| --- | --- |
| `bun run dev` | Start development server |
| `bun run lint` | TypeScript checks |
| `bun run build` | Build frontend |
| `bun run preview` | Preview frontend build; not the full API server |

## Architecture

```text
Browser (React + TypeScript)
  ├─ Seven workflow stations
  ├─ Canvas / Web Audio / Three.js
  └─ ZIP downloads
          │
          ▼
Express server → Gemini API
```

- `src/components/` — guided workflow and 3D hero
- `src/utils/` — photo, price-card, audio and reel rendering
- `server.ts` — API and application serving

## Responsible use

Use authorized property photos and verified facts. Review generated copy and pricing before publication; disclose AI narration where used. Do not submit sensitive data to external AI services without appropriate permission. Gemini usage may incur provider charges.

## Project status

Development project. Live deployment, browser compatibility and end-to-end exports must be verified before claiming a stable release. See the [release checklist](docs/release-checklist.md).

Built by [Harpreet Singh Lab](https://github.com/harryin09-labs).
