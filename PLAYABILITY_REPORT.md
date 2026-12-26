# PLAYABILITY_REPORT.md

**Project:** Gravity Switch — Escape the Impossible  
**Studio:** VBP Games  
**Target Platform:** Playgama (Zero additional budget, no backend, no `localStorage`)  
**Audit Date:** 2026-12-25  

---

## 1. Executive Summary

This QA and playability audit verified the existing 20-level HTML5 Canvas game without rebuilding or migrating the engine.

- **Automated Geometry & Bounds Validation:** 20 / 20 levels passed with **0 overlap/OOB defects** (2 defects were found and fixed in an earlier pass: L12 barrier `l12-b2` height overlap and L13 crusher `l13-fh3` platform clip).
- **Automated 60 Hz Physics Topology BFS (Crystal Reachability):** **87 / 87 crystals** physically reached across all 20 levels; 18 / 20 reached the exit before hitting the 45,000-node FIFO cap (L09 and L20 saturated due to time-dimension branching on moving platforms).
- **Automated 60 Hz Best-First / A\* Solver (All Active Dynamic Hazards):** **20 / 20 levels solved to the Exit** with full moving platforms, spikes, timed lasers, energy barriers, and falling crushers active.
- **Scoring & Progression Unit Checks:** Passed all assertions (score breakdown, 1–3 star calculation, sequential unlocking, replay idempotency, best score/time retention, Level 20 cap, reset preserving settings).
- **Manual Human Playthrough:** **0 / 20 manually playtested** inside a live browser or physical mobile device during this CLI-driven audit. See Section 7 for remaining manual QA items.

---

## 2. All 20 Levels — Validation Table

| Level | Name | Sector | Crystals | Par (s) | Solver Clear (s) | Dynamic Solver (Exit + All Hazards) | Topology BFS (All Crystals) | Manual Play |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| L01 | First Flip | I · Orientation | 3 | 10 | 3.8s | Simulation-Tested (Solved, 121 nodes) | Simulation-Tested (3/3) | Unverified |
| L02 | Dual Deck | I · Orientation | 3 | 12 | 5.4s | Simulation-Tested (Solved, 155 nodes) | Simulation-Tested (3/3) | Unverified |
| L03 | Step Shift | I · Orientation | 4 | 14 | 4.4s | Simulation-Tested (Solved, 86 nodes) | Simulation-Tested (4/4) | Unverified |
| L04 | Iron Teeth | II · Hazards | 3 | 14 | 4.1s | Simulation-Tested (Solved, 57 nodes) | Simulation-Tested (3/3) | Unverified |
| L05 | Sawtooth Hall | II · Hazards | 4 | 17 | 5.0s | Simulation-Tested (Solved, 52 nodes) | Simulation-Tested (4/4) | Unverified |
| L06 | Needle Pass | II · Hazards | 4 | 18 | 5.5s | Simulation-Tested (Solved, 47 nodes) | Simulation-Tested (4/4) | Unverified |
| L07 | Pulse Beam | III · Lasers & Lifts | 3 | 18 | 4.8s | Simulation-Tested (Solved, 156 nodes) | Simulation-Tested (3/3) | Unverified |
| L08 | Carrier Track | III · Lasers & Lifts | 4 | 20 | 6.5s | Simulation-Tested (Solved, 729 nodes) | Simulation-Tested (4/4) | Unverified |
| L09 | Vertical Lift | III · Lasers & Lifts | 4 | 22 | 5.8s | Simulation-Tested (Solved, 4,692 nodes) | Crystals 4/4 (FIFO capped before exit) | Unverified |
| L10 | Crossfire Lab | III · Lasers & Lifts | 5 | 24 | 5.0s | Simulation-Tested (Solved, 290 nodes) | Simulation-Tested (5/5) | Unverified |
| L11 | Drop Hammer | IV · Containment | 4 | 22 | 4.5s | Simulation-Tested (Solved, 102 nodes) | Simulation-Tested (4/4) | Unverified |
| L12 | Phase Gate | IV · Containment | 4 | 22 | 8.5s | Simulation-Tested (Solved, 2,356 nodes) | Simulation-Tested (4/4) | Unverified |
| L13 | Piston Vault | IV · Containment | 5 | 25 | 4.2s | Simulation-Tested (Solved, 38 nodes) | Simulation-Tested (5/5) | Unverified |
| L14 | Transit Array | IV · Containment | 5 | 26 | 4.6s | Simulation-Tested (Solved, 58 nodes) | Simulation-Tested (5/5) | Unverified |
| L15 | Mirror Chamber | IV · Containment | 5 | 26 | 5.3s | Simulation-Tested (Solved, 374 nodes) | Simulation-Tested (5/5) | Unverified |
| L16 | Relay Run | V · Escape Protocol | 5 | 28 | 3.7s | Simulation-Tested (Solved, 47 nodes) | Simulation-Tested (5/5) | Unverified |
| L17 | Heavy Sector | V · Escape Protocol | 5 | 28 | 6.2s | Simulation-Tested (Solved, 550 nodes) | Simulation-Tested (5/5) | Unverified |
| L18 | Orbital Lift | V · Escape Protocol | 5 | 30 | 5.3s | Simulation-Tested (Solved, 456 nodes) | Simulation-Tested (5/5) | Unverified |
| L19 | Core Lockdown | V · Escape Protocol | 6 | 32 | 6.0s | Simulation-Tested (Solved, 1,235 nodes) | Simulation-Tested (6/6) | Unverified |
| L20 | Apex Escape | V · Escape Protocol | 6 | 36 | 6.5s | Simulation-Tested (Solved, 478 nodes) | Crystals 6/6 (FIFO capped before exit) | Unverified |

**Totals:** 20 levels · 87 crystals · All 20 exits solved under full dynamic hazard simulation · All 87 crystals reached in topology BFS.

> **Important honesty note:** The dynamic A\* solver (`scripts/verify-levels.ts`) proves exit reachability with exact 60 Hz physics and active timed lasers, barriers, crushers, spikes, and moving platforms. It does **not** force collection of all optional crystals along the *same* single continuous run, nor does it substitute for human playtesting.

---

## 3. Defects Found & Fixes Implemented

| # | Severity | Defect | File(s) | Fix Applied |
| :--- | :--- | :--- | :--- | :--- |
| 1 | High | **Non-deterministic hazard phase on retry:** `loadLevelInternal()` reset `elapsed`, crystals, player, and crushers, but did **not** reset `this.time = 0`, leaving moving platforms, lasers, and barriers at arbitrary prior phases after Retry/Restart. | `src/game/engine.ts` | Reset `this.time = 0` inside `loadLevelInternal()` when `!isDemo` so every start/retry begins from the exact initial deterministic state. |
| 2 | Medium | **Scoring preview mismatch:** HUD `scorePreview` used `Math.max(0, (parTime - elapsed) * 20)` uncapped and omitted the `+400` all-crystals bonus, while completion scoring used `Math.min(500, Math.round((parTime - elapsed) * 28))` plus `+400`. | `src/game/saveAdapter.ts`, `src/game/engine.ts`, `src/App.tsx` | Extracted a shared pure `calculateLevelScore()` helper used by both HUD preview and level completion awards. |
| 3 | Medium | **Tight Level 18 opening spike margin:** Floor spikes started at `x: 160` while spawn occupied `x: 88..118`, leaving only `42px` of floor reaction space. | `src/game/levels.ts` | Shifted the L18 spike row to `x: 188` (32 spikes instead of 33), creating `70px` of safe opening clearance while keeping the rest of the level unchanged. |
| 4 | Medium | **Multi-touch pointer release edge case:** Simultaneous left/right/flip touches or OS `pointercancel`/`lostpointercapture` events could drop an active direction if another pointer interacted with the same pad. | `src/components/GameplayHud.tsx` | Added per-button `Set<number>` active pointer ID tracking, `try/catch` around `setPointerCapture`, and `onLostPointerCapture` cleanup. |
| 5 | Medium | **Narrow portrait phone visibility:** On portrait phones (`width < height && width < 640`), the 16:9 `1280×720` arena letterboxes to a compact height with no orientation guidance. | `src/components/GameplayHud.tsx`, `src/App.tsx` | Added a clean, dismissible, non-blocking **"Rotate to landscape for the best view"** hint during gameplay on narrow portrait phones. |
| 6 | Low | **Death-delay retry responsiveness & splash wait:** Pressing `Space` during the brief `0.42s` death animation waited until the Game Over overlay appeared; splash screen held for `1250ms`. | `src/game/engine.ts`, `src/App.tsx` | Allowed `triggerFlip()` / `Space` to trigger immediate `retryLevel()` right after the `55ms` hitstop expires, and shortened splash auto-advance to `850ms` (tap/Space still skips immediately). |
| 7 | Low *(prior pass)* | L12 barrier `l12-b2` overlapped wall top by 36px; L13 crusher `l13-fh3` clipped a platform corner by 20px; invalid Tailwind `xs:` class hid timer label. | `src/game/levels.ts`, `src/components/GameplayHud.tsx` | Fixed heights/positions and switched `xs:` to `sm:`. |

---

## 4. Difficulty Curve & Design Observations

- **Sector I (L01–L03):** Well-paced interactive onboarding with diegetic hints (`A/D`, `SPACE`, `Exit Portal`). New players pressing **Play** enter **Level 1** directly.
- **Sector II (L04–L06):** Clean introduction of floor, ceiling, and side spikes with generous landing pads.
- **Sector III (L07–L10):** Smoothly introduces pulsing lasers with visible telegraph beams/rings and moving shuttles/elevators. Note: **L09 Vertical Lift** required 4,692 A\* nodes because timing the elevator with horizontal lasers is a real puzzle step.
- **Sector IV (L11–L15):** Introduces falling crushers and timed energy barriers. **L12 Phase Gate** had the longest optimal solver clear time (`8.5s`) due to alternating barrier cycles.
- **Sector V (L16–L20):** **Speedrun / ceiling-skip observation:** Automated solver times for **L13 (`4.2s`)**, **L14 (`4.6s`)**, and **L16 (`3.7s`)** are notably faster than their par times (`25s`, `26s`, `28s`) because unspiked outer ceiling/floor segments permit fast skipping routes when not chasing optional crystals. This makes levels approachable for speedrunners and casual clears, though manual playtesting should confirm whether extra optional deterrence is desired for mastery feel. Do **not** alter level geometry blindly before human playtesting.

---

## 5. Physics Consistency Check

- **Fixed Timestep:** 60 Hz (`FIXED_DT = 1/60`, raw frame `dt` clamped to `<= 0.05s`) ensures identical physics and scoring regardless of 60 Hz / 120 Hz / 144 Hz display refresh rates.
- **Anti-Tunneling Math:**
  - Max vertical step displacement: `680 px/s ÷ 60 = 11.33 px` (strictly less than thinnest platform `24 px`, spike row `20–26 px`, and barrier `28 px`).
  - Max horizontal step displacement: `290 px/s ÷ 60 = 4.83 px` (strictly less than thinnest wall `36 px` and barrier `28 px`).
  - Lasers use axis-aligned segment-vs-AABB intersection so thin beams cannot be tunneled.
- **Coyote Time & Input Buffering:** `0.13s` coyote time + `0.14s` flip input buffer keep edge flips responsive.
- **Instant Retry:** `retryLevel()` executes synchronously in **< 16 ms** (single frame), clears held input flags, resets `time`, `elapsed`, `crystals`, `particles`, `shake`, `hitstop`, `deathDelayTimer`, and `flipBufferTimer`, and prevents duplicate death events via `if (this.player.dead) return;`.

---

## 6. Storage & Playgama Readiness

- **No `localStorage` / `sessionStorage` writes** anywhere in `src/`.
- `src/game/saveAdapter.ts` isolates progression behind `SaveAdapter`, defaulting to `MemorySaveAdapter` (**temporary in-memory session storage only**) until a Playgama Bridge storage client is injected via `progressionStore.setAdapter(createExternalBridgeAdapter(...))`.
- Confirmed zero ads, zero fake SDK calls, and zero external analytics were added.
- Confirmed `totalScore` is always recomputed from per-level `bestScore` entries, preventing duplicate reward inflation on replay.

---

## 7. Performance Measurements & Unverified Items

### Measured Here (Node CPU / Bundle Only)
- **Production bundle size (`dist/assets/`):**
  - JS: `719 KB` uncompressed (`index-DAR8NeB0.js`)
  - CSS: `46 KB` uncompressed (`index-CjjWsw_Q.css`)
- **Node collision loop micro-benchmark:** `60,000` platform/spike AABB ticks executed in **`13.66 ms`** (`0.2277 ms` per 1,000 ticks). *(Note: CPU collision math only — does **not** measure Canvas 2D GPU fill/shadow cost.)*
- **Potential mobile optimization candidate (not yet measured on hardware):** `ctx.shadowBlur` calls in `drawMovingPlatform` and `drawRobot` inside `src/game/renderer.ts` can be costly on low-end mobile GPUs; only optimize if real device profiling shows drops below 30–60 FPS.

### Remaining Unverified Functionality (Requires Real Browser / Device QA)
- Live manual playthrough of all 20 levels end-to-end (including collecting all 87 crystals in single runs).
- Actual FPS measurements on low-end Android phones, iOS Safari, tablets, and desktop browsers.
- Web Audio API unlock timing and acoustic volume balance on physical iOS/Android speakers.
- Safe-area inset alignment and multi-touch thumb ergonomics on notched phones in both landscape and portrait orientations.

---

## 8. Exact Files Changed in This Audit

- `src/game/saveAdapter.ts` — Added exported `calculateLevelScore()` helper and `ScoreBreakdown` type.
- `src/game/engine.ts` — Reset `this.time = 0` on level load/retry, allowed immediate skip-wait retry via `triggerFlip()` after hitstop, reset `lastHudPush`, and wired `calculateLevelScore()`.
- `src/game/levels.ts` — Adjusted L18 opening spike row from `x: 160` (33) to `x: 188` (32) for safer spawn clearance.
- `src/components/GameplayHud.tsx` — Added multi-touch pointer ID tracking (`Set<number>`), `onLostPointerCapture` handling, and dismissible narrow-portrait orientation tip.
- `src/App.tsx` — Wired `calculateLevelScore()`, added `isPortraitPhone` resize/orientation state, and shortened splash delay from `1250ms` to `850ms`.
- `scripts/verify-levels.ts` — Added headless 60 Hz dynamic-hazard Best-First/A\* solver for repeatable regression checks.
- `PLAYABILITY_REPORT.md` — Created this verification report.

---

## 9. Actual Test & Build Results

- `npx tsx scripts/verify-levels.ts`: **Exit 0 — 20/20 levels solved with automated 60 Hz physics + ALL active hazards.**
- Scoring & `ProgressionStore` unit assertions (`npx tsx -e ...`): **Exit 0 — ALL PASSED** (score, stars, unlock, replay, idempotency, L20 cap, reset).
- `tsc --noEmit` (`lint_applet`): **Passed — 0 errors.**
- Production build (`compile_applet`): **Succeeded (`dist/assets/index-DAR8NeB0.js`, `dist/assets/index-CjjWsw_Q.css`).**
