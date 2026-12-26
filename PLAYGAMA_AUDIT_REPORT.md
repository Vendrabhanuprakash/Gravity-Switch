# Playgama SDK Integration Audit — Gravity Switch — Escape the Impossible

**Studio:** VBP Games  
**Package Version:** `2.0.0` (100 levels, 10 chapters, 327 crystals, 300 max stars)  
**Installed SDK:** `@playgama/bridge@2.5.3`  
**Latest Official npm Release:** `2.5.3` (verified via `npm view @playgama/bridge version` — up to date, no upgrade required)  
**Verification Basis:** Direct inspection of installed `@playgama/bridge@2.5.3` TypeScript declarations (`.d.ts`) and bundled `dist/playgama-bridge.js` runtime (no Playgama MCP server is connected in this environment).

---

## 12-Item Audit Checklist

| # | Area | Status | Findings & Action Taken |
| :-: | :--- | :---: | :--- |
| 1 | **SDK initialization & failure handling** | **PASS (FIXED)** | Verified `@playgama/bridge@2.5.3`. Uses official `bridge.initialize()`, safe fallback to standalone/local storage if unavailable or rejected, and module-scoped listener refs to avoid stale closures. |
| 2 | **Required platform lifecycle events** | **PASS (FIXED)** | Uses official `PLATFORM_MESSAGE` constants. Added missing `level_paused` and `level_resumed` lifecycle emissions on pause, resume, and visibility hide (guarded against custom Chamber Editor test runs). |
| 3 | **Game-ready event timing** | **PASS (FIXED)** | Reports `bridge.setGameLoadingProgress(50)` post-init (before save hydration) and `100` alongside `PLATFORM_MESSAGE.GAME_READY` once initial UI is ready. |
| 4 | **Gameplay start & stop events** | **PASS (FIXED)** | Fixed missing `gameplay_stopped` emission on manual `onGameOver` and visibility hide; guarded editor test plays (`testingCustomRef`). |
| 5 | **Platform language handling** | **PARTIAL (FIXED)** | `bridge.platform.language` is sanitized with an ISO language regex and applied to `document.documentElement.lang`. **Note:** In-game UI copy remains English-only (no full localization table exists yet). |
| 6 | **Persistent storage & save restoration** | **PASS (FIXED)** | Wired optional `flush?()` through `SaveAdapter` / `ExternalBridgeStorage` / `ProgressionStore` calling official `bridge.storage.flush()`. Flushes immediately after completions, skin changes, resets, `visibilitychange`/`hidden`, and `pagehide` so saves are not lost inside Bridge's 5s batch queue (`STORAGE_FLUSH_INTERVAL_MS = 5000`). |
| 7 | **Platform pause, audio & visibility events** | **PASS (FIXED)** | Subscribed to `EVENT_NAME.VISIBILITY_STATE_CHANGED` (`HIDDEN` / `VISIBLE`) alongside pause and audio mute listeners; guarded `soundEngine.resume()` against host mute, user mute, and active ads. |
| 8 | **Interstitial & rewarded ad lifecycle** | **PASS (STATIC)** | Verified against `@playgama/bridge@2.5.3` `AdvertisementModule.d.ts` and `preloadOnStart: false` in `public/playgama-bridge-config.json`. Actual ad callbacks still require Playgama Sandbox testing. |
| 9 | **Mobile safe-area & touch compatibility** | **PASS (FIXED)** | Subscribed to `EVENT_NAME.SCREEN_SIZE_CHANGED` and `EVENT_NAME.ORIENTATION_STATE_CHANGED` to sync official `bridge.device.safeArea` insets to CSS variables (`--bridge-safe-top/bottom/left/right`), combined via `max(..., env(safe-area-inset-*), var(--bridge-safe-*, 0px))` in `src/index.css`. |
| 10 | **Official anonymous gameplay analytics** | **PASS (CONFIG)** | `sendAnalyticsEvents: true` is enabled in `public/playgama-bridge-config.json`. Bridge v2.5.3 automatically suppresses analytics beacons on `localhost`, `127.0.0.1`, and `file://`. |
| 11 | **Required Bridge configuration** | **PASS** | `public/playgama-bridge-config.json` uses schema `https://bridge.playgama.com/v1/stable/schema.json`, `platforms: {}`, `interstitial.preloadOnStart: false`, `rewarded.preloadOnStart: false`, `payments: []`, `leaderboards: []`, `sendAnalyticsEvents: true`. `index.html` and `metadata.json` descriptions updated from 20 → 100 levels. |
| 12 | **Production build & packaging** | **PASS** | `tsc --noEmit`, `vite build`, `verify-mobile.ts`, and `verify-release.ts` (6/6) all pass. Clean archive `Gravity_Switch_V1.0_Playgama.zip` rebuilt: **326,610 bytes**, **6 files**, `index.html` at root, `testzip() === None`, `assets/aistudio/*` excluded. |

---

## Automated Verification Output
- `compile_applet` (Vite build check): **PASS**
- `lint_applet` (`tsc --noEmit`): **PASS** (0 errors)
- `npm run build`: **PASS** (`dist/index.html` 1.23 kB, `playgama-bridge.js` 413.25 kB, CSS 49.43 kB, JS 737.46 kB)
- `npx tsx scripts/verify-mobile.ts`: **PASS** (7 viewports, multi-touch pointer tracker, adaptive quality hysteresis, settings/parity)
- `npx tsx scripts/verify-release.ts`: **PASS (6/6)** (including `GAME_VERSION === '2.0.0'`, `flush()` forwarding/error safety, `level_paused`/`level_resumed`/`flushPlaygamaStorage()` standalone checks, 100-level `dist/index.html` description, and Bridge config schema/preload assertions)
- `Gravity_Switch_V1.0_Playgama.zip`: **PASS** (326,610 bytes, 6 entries, `testzip() === None`)

---

## Honest Limitations & Required Sandbox Checks Before Upload
1. **No Playgama MCP Server:** Official SDK verification used `@playgama/bridge@2.5.3` `.d.ts` declarations and bundled runtime source directly rather than a live MCP endpoint.
2. **No Browser / Device Runtime in Container:** Physical iOS/Android safe-area insets, live audio resume behavior, and Playwright screenshots were not executed here.
3. **English-Only UI Copy:** `document.documentElement.lang` is synced from `bridge.platform.language`, but translated UI strings are not implemented.
4. **Playgama Sandbox QA Required:** Upload `Gravity_Switch_V1.0_Playgama.zip` to the Playgama Sandbox to confirm cloud save persistence/flushing, pause/visibility/audio host events, interstitial breaks (never on L1–L3), and rewarded hint ads before submitting.
