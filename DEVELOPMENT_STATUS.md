# Development Status — Gravity Switch (100-Level Campaign v2.0)

**Studio:** VBP Games  
**Protagonist:** NOVA-7  
**Setting:** Helix Research Complex  
**Target Platform:** Playgama (HTML5 Browser Release)  
**Engine:** Custom HTML5 Canvas 2D + TypeScript + React UI overlay (zero external game engine, zero remote fonts)

---

## Research Principles Applied (`Gravity_Switch_100_Research_Bookmarks_a16d7275.md`)
- **Forgiveness & Game Feel:** Coyote time (`0.13s`), flip input buffering (`0.14s`), snappy ~360ms auto-retry, squash/stretch anticipation, and micro-hitstop.
- **Teaching Through Play:** Progressive mechanic introduction across 10 chapters (`Core Flipping → Hazards & Lifts → Gravity Batteries → Polarity Gates → Crates & Doors → Gravity Zones → Paired Portals → Momentum Mix → Emergency Trial → Final Mastery`).
- **Environmental Storytelling:** Ten distinct cached architectural backdrops, themed steel platform palettes, and concise chapter-opener logs.
- **Automated Verification:** Deterministic 60Hz simulation reusing the shared `src/game/mechanics.ts` runtime to verify all 100 chambers before packaging.
- **Mobile Accessibility & Adaptive Performance:** Multi-touch Pointer Events (`Left`, `Right`, `Flip` 3-button model), left-handed mode, reduced motion, assist mode (78% hazard speed with separate record tracking), DPR cap, and adaptive quality tiers (`high`/`medium`/`low`).
- **Ethical Publishing:** Zero loot boxes, zero forced ads during tutorial levels 1–3, official `@playgama/bridge` v2.5.3 standalone degradation.

---

## Completed Scope
- **100 Playable Levels across 10 Chapters** (`LEVELS.length === 100`, `300` max stars, `327` energy crystals). Levels 1–20 retain original IDs and geometry verbatim with v2 metadata attached.
- **10 Distinct Procedural Environments** cached in offscreen Canvas 2D layers: `lab`, `reactor`, `power`, `polarity`, `assembly`, `foundry`, `quantum`, `orbital`, `containment`, `core`.
- **Full Mechanic Suite:** Gravity flipping, moving platforms, plasma spikes, pulsing lasers, drop/rise crushers, timed energy barriers, gravity batteries & recharge nodes, polarity gates, gravity crates + pressure switches + mechanical doors, localized gravity zones (`up`/`down`/`low`), paired portals with anti-loop cooldown (`0.55s`), and mid-chamber checkpoints.
- **Save v2 Migration (`SAVE_VERSION = 2`):** Preserves existing v1 20-level saves (`gravity_switch_save_v1`), unlocks Level 21 immediately if Level 20 was cleared, keeps Daily Room practice clears from skipping sequential campaign progress, and supports 6 milestone cosmetic skins (`NOVA-7 Standard`, `Solar Runner`, `Cobalt Scout`, `Reactor Guard`, `Foundry Prime`, `Singularity Core`).
- **10-Chapter Campaign Map (`LevelSelectScreen.tsx`):** Shows overall `%` cleared, `/300` stars, `/327` crystals, flawless count, quick **Continue** & **Daily Challenge** buttons, and per-chapter 10-level grids.
- **Developer Chamber Editor (`ChamberEditor.tsx`):** Accessible via Settings → Developer Tools → Chamber Editor. Supports placement of platforms, spikes, crystals, gravity zones, paired portals, crates, switches, doors, polarity gates, recharge stations, checkpoints, spawn/exit, loading any campaign level (1–100), JSON import/export, and live Test Play via `engine.startCustomLevel()`.
- **Level 100 Finale (`Escape Shuttle`):** Dedicated finale overlay summary inside `LevelCompleteOverlay`.

---

## Honest Verification Limitations
- **No Headless Browser / Playwright Binary:** This build container does not include Chromium or Playwright, so automated screenshot capture and live WebGL/Canvas frame-rate profiling on physical mobile hardware were **not** executed.
- **Verified Automatically:** TypeScript strict check (`tsc --noEmit`), Vite production build (`dist/`), 100/100 structural geometry checks, 100/100 60Hz simulation solvability checks (`scripts/verify-levels.ts`), responsive viewport math & multi-touch pointer unit tests (`scripts/verify-mobile.ts`), and release/save-migration/Playgama-adapter checks (`scripts/verify-release.ts`).
- **Recommended Manual QA Before Store Upload:** Play-test Level 1, 21, 31, 41, 46, 51, 61, 71, 85, and 100 on a real mobile browser (both landscape & portrait) and verify Playgama Sandbox cloud save, rewarded hint ad, and interstitial breaks.
