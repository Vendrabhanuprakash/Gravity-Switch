# Gravity Switch — Mobile UX & Performance QA Report

**Project:** Gravity Switch — Escape the Impossible  
**Studio:** VBP Games  
**Target Platform:** Playgama (Mobile & Desktop Web)  
**Scope:** Mobile controls, responsive framing, control customization, adaptive Canvas 2D performance, visibility/audio lifecycle, compile parity restoration.  
**Constraints Preserved:** Fixed 60 Hz physics simulation, all 20 existing levels (87 crystals), scoring rules, instant auto-retry, desktop keyboard controls, zero `localStorage`/`sessionStorage` usage, zero new mechanics, zero external dependencies or ad/SDK changes.

---

## 1. Summary of Changes

### Restore Compile & Progression Parity
- **`src/App.tsx`**: Added missing `gravityCharges: null`, `maxGravityCharges: null`, and `emptyChargeAt: 0` fields to `INITIAL_HUD` so TypeScript compiles cleanly with existing `HudSnapshot`.
- **`src/game/types.ts`**: Synced `TOTAL_LEVELS` back to `20` to match the 20 levels present in `src/game/levels.ts`, preventing progression/unlock or "Next Level" from pointing past Level 20. (No new mechanics or levels were added.)

### Mobile Controls (`src/components/GameplayHud.tsx`, `src/game/mobile.ts`, `src/index.css`)
- **Two-Thumb Layout**: Bottom-left `LEFT` and `RIGHT` buttons; bottom-right `FLIP GRAVITY` button (swapped cleanly when **Left-Handed Layout** is enabled).
- **Independent Multi-Touch Pointer Tracking**: Extracted `PointerInputTracker` managing independent `Set<number>` pointer IDs for `left`, `right`, **and `flip`**. Simultaneous movement + gravity flipping works with zero input conflicts.
- **Pointer Capture & Stuck-Input Protection**: Applied `setPointerCapture`, `onPointerUp`, `onPointerCancel`, `onLostPointerCapture`, and `onContextMenu` suppression to all three thumb controls. Added automatic input release on `blur`, `orientationchange`, and `visibilitychange`.
- **Scoped `touch-action` Discipline**: Removed global `touch-none` from the root container in `src/App.tsx`; applied `.touch-control` (`touch-action: none; -webkit-touch-callout: none; user-select: none`) strictly to the `<canvas>` and gameplay thumb buttons, while adding `.menu-scroll` (`touch-action: pan-y`) to scrollable menus (`LevelSelectScreen`, `SettingsScreen`, overlays, Main Menu).
- **Accessible Touch Targets**: Top bar `Sound`, `Restart`, and `Pause` buttons upgraded to `48×48 CSS px` when touch controls are shown (`md:w-10 md:h-10` on desktop). Bottom thumb buttons enforce `>= 48px` movement and `>= 54px` flip minimums across all presets (up to `80×80` / `88×88` where space permits).
- **Immediate Pressed Feedback**: `pressed` visual state (`aria-pressed`, scale settle, border/glow boost in `<= 75ms`) driven directly by active pointer tracking.

### Control Customization (`src/components/SettingsScreen.tsx`, `src/game/saveAdapter.ts`, `src/game/types.ts`)
- **Touch Controls**: `Auto` / `Always` / `Hidden` (feature-detected via `supportsTouchInput()` using `'ontouchstart' in window`, `navigator.maxTouchPoints`, `pointer: coarse`, and `hover: none` — no user-agent sniffing).
- **Control Size**: `Compact` / `Standard` / `Large`.
- **Control Opacity**: Slider `40%`–`100%` (default `85%`), clamped during save sanitization.
- **Left-Handed Layout**: `Standard` / `Swapped` (moves `FLIP GRAVITY` to the left thumb).
- **Vibration Feedback**: Feature-detected via `supportsVibration()` (`typeof navigator.vibrate === 'function'`). Triggers subtle haptics on flip (`12ms`), hit (`28ms`), and victory (`[16, 40, 24]`). Cleanly disables with `"Unavailable / Not supported on this browser"` when unsupported.
- Desktop keyboard controls (`A`/`D`/Arrows, `Space`/`W`/`Up`, `R`, `P`/`Esc`, `M`) remain fully intact.

### Responsive Gameplay & Safe Areas (`src/game/mobile.ts`, `src/game/engine.ts`, `src/App.tsx`, `src/index.css`, `src/components/Overlays.tsx`, `src/components/LevelSelectScreen.tsx`)
- Added `getViewportMetrics()` computing responsive button dimensions and safe arena insets (`top`, `bottom`, `left`, `right`) so the full `1280×720` room remains uncropped across phones, tablets, desktops, and embedded iframes.
- Wired `window.visualViewport` resize + `orientationchange` (with 60ms settle refresh) + `h-dvh-safe` (`height: 100%; height: 100dvh`) for dynamic mobile address bars.
- Added `.safe-pt`, `.safe-pb`, `.safe-pl`, `.safe-pr`, `.safe-px` helpers respecting `env(safe-area-inset-*)` notches.
- Main menu scales cleanly for short landscape phones (`height <= 460px`), and `Pause`, `LevelComplete`, `GameOver`, `Settings`, and `LevelSelect` screens all support smooth vertical scrolling (`overflow-y-auto menu-scroll`).
- Non-blocking, dismissible rotate-device hint appears on narrow portrait viewports (`isPortrait && width < 600` or tiny viewports); fullscreen and orientation lock are never forced.

### Mobile Performance (`src/game/mobile.ts`, `src/game/renderer.ts`, `src/game/engine.ts`, `src/game/audio.ts`)
- **Adaptive Quality Tracker (`AdaptiveQualityTracker`)**: Monitors rolling EMA frame time with 45-frame warmup and hysteresis (never changes physics, collisions, scoring, or hazard timing):
  - `high`: DPR cap `1.75`, 42 dust motes, 160 max particles, 7 trail nodes, animated glows.
  - `medium`: DPR cap `1.25`, 20 dust motes, 96 max particles, 4 trail nodes, animated glows.
  - `low`: DPR cap `1.0`, 0 dust motes, 48 max particles, 0 trail nodes, simplified glows (all gameplay silhouettes, spikes, lasers, crushers, barriers, crystals, exit, and robot stay sharp).
- **Canvas 2D Caching**:
  - Baked static outer vignette into `bgCanvas` (eliminates per-frame radial gradient allocation).
  - Cached static level platforms into `platformCanvas` keyed by `level.id` (animated `hintArrow` chevrons draw separately when enabled).
  - Pre-baked reusable offscreen glow sprites (`crystalGlowSprite`, `portalGlowSprite`, `robotHaloCyanSprite`, `robotHaloVioletSprite`), removing per-frame `createRadialGradient` calls during gameplay.
- **DPR & Resize Allocation Guard**: `engine.resize()` only reallocates the backing canvas buffer when CSS size or capped DPR actually changes.
- **Zero-Allocation Hot Path**: Reuses `baseSolidsScratch`, `solidSolidsScratch`, and `ySolidsScratch` arrays instead of allocating new arrays on every fixed step.
- **Visibility Lifecycle**: `document.hidden` calls `soundEngine.suspend()` and `engine.setVisibilityPaused(true)`, cancelling `requestAnimationFrame` cleanly to stop background CPU/battery draw, and auto-pauses active play. Resuming restarts cleanly with duplicate-loop protection (`rafId !== null`).
- **Reduced React Re-Renders**: `engine.pushHud()` throttles timer ticks to `0.1s` and deduplicates snapshots via a shallow key guard before invoking React `setHud`.

---

## 2. Verification & Test Results

> **Important Distinction:** All checks below were executed via **TypeScript compilation, Vite production build, and automated Node/math/60 Hz simulation scripts**. **No physical iOS/Android phones or headless Chromium screenshots were run in this environment**, so real-device touch ergonomics, Safari/Chrome safe-area notch insets, Web Audio unlock timing, and GPU frame rates remain **unverified on physical hardware**.

### Automated Checks Executed

| Check | Command | Result |
| :--- | :--- | :--- |
| TypeScript check | `tsc --noEmit` (`lint_applet`) | **PASS** (0 errors) |
| Production build | `compile_applet` (Vite build) | **PASS** (`dist` total size: `827K`) |
| Level solvability regression | `npx tsx scripts/verify-levels.ts` | **PASS** (`20/20` levels solved at 60 Hz with all active hazards) |
| Mobile unit & viewport math suite | `npx tsx scripts/verify-mobile.ts` | **PASS** (all assertions passed) |
| Storage compliance audit | `grep -rnIE 'localStorage\|sessionStorage' src/` | **PASS** (0 runtime calls; comments/UI copy only) |

### Simulated Responsive Viewport Matrix (`scripts/verify-mobile.ts` — `standard` control size)

| Viewport | Touch | Move / Flip | Scaled Arena (`w×h@x,y`) | Top Clearance | Bottom Clearance | Rotate Hint |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `360×640` (Compact portrait) | Yes | `62px` / `70px` | `360×203 @ 0,198` | `198px` | `240px` | Shown (dismissible) |
| `390×844` (Modern portrait) | Yes | `62px` / `70px` | `390×219 @ 0,291` | `291px` | `333px` | Shown (dismissible) |
| `412×915` (Large portrait) | Yes | `62px` / `70px` | `412×232 @ 0,321` | `321px` | `363px` | Shown (dismissible) |
| `640×360` (Compact landscape) | Yes | `58px` / `66px` | `533×300 @ 53,56` | `56px` | `4px` | Hidden (ok) |
| `844×390` (Modern landscape) | Yes | `58px` / `66px` | `587×330 @ 129,56` | `56px` | `4px` | Hidden (ok) |
| `1024×768` (Tablet touch) | Yes | `72px` / `80px` | `1024×576 @ 0,74` | `74px` | `118px` | Hidden (ok) |
| `1920×1080` (Desktop FHD) | No | Keyboard (`72`/`80` if forced) | `1810×1018 @ 55,54` | `54px` | `8px` | Hidden (ok) |

*Note:* All 3 control sizes (`compact`, `standard`, `large`) were verified across all 7 viewports for: `moveBtnSize >= 48px`, `flipBtnSize >= 54px`, zero arena cropping, horizontal fit within viewport width, and zero portrait HUD/control overlap.

### Multi-Touch, Adaptive Quality & Progression Assertions
- **`PointerInputTracker`**: Simultaneous `left` + `flip` verified; second finger on same button does not double-trigger; releasing one finger keeps control active until last pointer leaves; `releaseAll()` clears active inputs cleanly on blur/orientation change; unknown pointer IDs safely ignored.
- **`AdaptiveQualityTracker`**: 45-frame warmup prevents false startup downgrade; sustained slow frames (`32ms`) drop `high -> medium -> low` (DPR cap `1.0`, dust `0`); sustained fast frames (`16.6ms`) recover back to `high` (`4` total tier transitions).
- **Save Sanitization & Scoring**: `TOTAL_LEVELS === LEVELS.length === 20`; invalid `controlSize` falls back to `'standard'`; `controlOpacity` clamps to `[0.4, 1.0]`; 3-star, flawless (`+300`), and perfect crystal (`+400`) rules remain unchanged.

---

## 3. Known Issues & Unresolved Physical-Device QA Items

### Known Layout Trade-Offs (Simulated)
1. **`640×360` Compact Landscape Corner Overlap**: On narrow `640×360` landscape phones with `standard` controls, the `LEFT`/`RIGHT` button pair spans `126px` horizontally while the left letterbox gutter is `53px`. The right edge of the `RIGHT` button overlaps the lower-left spawn corner slightly (`~73px` translucent overlay). Users can lower **Control Opacity** (down to `40%`) or choose **Compact** (`52px`/`60px`) in Settings. Keeping full `top: 56px` preserves `48px` Pause/Restart targets and maximum puzzle legibility rather than shrinking the room excessively.
2. **Portrait Readability**: While the full `1280×720` room renders completely uncropped with zero button overlap on `360×640`, small spikes and crystal details appear compact at `0.28×` scale. The dismissible landscape recommendation guides players toward optimal readability.

### Requires Physical-Device / Live Browser Testing (Not Yet Verified)
- Real **iOS Safari** (iPhone SE, iPhone 14/15/16 Pro) & **Android Chrome** testing:
  - Dynamic Island / notch / home-indicator `env(safe-area-inset-*)` padding in both portrait and landscape.
  - Real `visualViewport` behavior with collapsing URL bars and embedded Playgama iframe boundaries.
  - Multi-thumb responsiveness (holding `LEFT`/`RIGHT` while rapidly tapping `FLIP`) across real touchscreens.
  - Web Audio unlock after first gesture and clean resume after phone lock / app switch / incoming call.
  - Measured GPU frame rate, battery impact, and adaptive quality tier transitions on low-end Android devices (e.g., 2–3 GB RAM phones).
  - Vibration API behavior on Android Chrome (expected unavailable on iOS Safari; UI displays `"Unavailable"`).
