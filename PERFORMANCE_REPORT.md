# Performance Report — Gravity Switch (v2.0)

## Production Bundle Sizes (Measured via `npm run build` / Vite v8.4.6)
- `dist/index.html`: **1.19 kB** (`0.54 kB` gzip)
- `dist/assets/index-C-_Clu18.css`: **49.27 kB** (`8.76 kB` gzip)
- `dist/assets/index-CVFoP9ga.js`: **735.36 kB** (`202.93 kB` gzip) — contains all 100 levels, 10 architectural themes, Canvas 2D engine, Web Audio synth, Chamber Editor, and React UI.
- `dist/playgama-bridge.js`: **413.25 kB** (official Playgama Bridge v2.5.3 runtime, local/self-contained).
- **External Network Requests at Runtime:** **0** (zero Google Fonts, zero remote CDNs).

## Architecture Optimizations
- **Cached Offscreen Backdrop Layers:** Each of the 10 chapter environments renders its procedural architecture once into an offscreen canvas cache keyed by chapter and resized dimensions.
- **Cached Static Platform Geometry:** Solid steel bulkheads/platforms are pre-rendered to a cached layer per level (`id:uid:chapter:count`, bypassed for live custom editor test plays).
- **Zero Per-Frame GC Churn in Physics:** Reusable scratch arrays inside `GravitySwitchEngine` keep fixed 60Hz collision resolution allocation-free.
- **Adaptive Quality Tiers:** `AdaptiveQualityTracker` monitors frame times with warmup guard and hysteresis (`high` → `medium` → `low`), dynamically capping DPR (down to `1.0`) and reducing decorative dust particles on slower devices while preserving identical 60Hz physics determinism.
- **Visibility Pausing:** `rAF` loop and audio suspend cleanly when the tab or host platform hides the game.

## Measurement Honesty Note
Physical phone frame-rate testing (e.g., mid/low-end Android Chrome & iOS Safari) was **not** performed in this Linux container because no physical device or Chromium/Playwright binary is available. Verify sustained 60 FPS and thermal behavior on target mobile devices during Playgama QA review.
