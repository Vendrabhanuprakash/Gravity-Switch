import bridge, {
  EVENT_NAME,
  INTERSTITIAL_STATE,
  PLATFORM_ID,
  PLATFORM_MESSAGE,
  REWARDED_STATE,
  VISIBILITY_STATE,
} from '@playgama/bridge';
import { createExternalBridgeAdapter, SaveAdapter } from './saveAdapter';

export const GAME_VERSION = '2.0.0';

export interface PlaygamaLifecycleHandlers {
  onPauseStateChanged?: (paused: boolean) => void;
  onAudioStateChanged?: (enabled: boolean) => void;
  onVisibilityStateChanged?: (hidden: boolean) => void;
  onAdStateChanged?: (adActive: boolean) => void;
}

export interface PlaygamaBridgeStatus {
  connected: boolean;
  sdkVersion: string;
  platformId: string;
  language: string;
  storageAvailable: boolean;
  rewardedSupported: boolean;
  interstitialSupported: boolean;
}

export type PlaygamaAnalyticsEvent =
  | 'tutorial_started'
  | 'tutorial_completed'
  | 'level_started'
  | 'level_completed'
  | 'level_failed'
  | 'level_restarted'
  | 'hint_used'
  | 'sector_completed'
  | 'campaign_completed';

const STANDALONE_STATUS: PlaygamaBridgeStatus = {
  connected: false,
  sdkVersion: '2.5.3',
  platformId: PLATFORM_ID.STANDALONE,
  language: 'en',
  storageAvailable: false,
  rewardedSupported: false,
  interstitialSupported: false,
};

let initialized = false;
let gameReadySent = false;
let listenersBound = false;
let adActive = false;
let activeRewardedCallback: (() => void) | null = null;
let activeRewardedGranted = false;
let activeRewardedDoneCallback: (() => void) | null = null;
let activePauseHandler: PlaygamaLifecycleHandlers['onPauseStateChanged'];
let activeAudioHandler: PlaygamaLifecycleHandlers['onAudioStateChanged'];
let activeVisibilityHandler: PlaygamaLifecycleHandlers['onVisibilityStateChanged'];
let activeAdHandler: PlaygamaLifecycleHandlers['onAdStateChanged'];
let lastStatus: PlaygamaBridgeStatus = { ...STANDALONE_STATUS };

function isBrowserEnv(): boolean {
  return typeof window !== 'undefined';
}

function setAdActive(next: boolean): void {
  if (adActive === next) return;
  adActive = next;
  activeAdHandler?.(next);
}

/**
 * Sync official bridge.device.safeArea insets to CSS variables so platforms
 * that report safe areas via JS SDK (rather than CSS env()) keep HUD/buttons clear.
 */
function syncBridgeSafeAreaVars(): void {
  if (!isBrowserEnv() || typeof document === 'undefined') return;
  try {
    const area = bridge.device?.safeArea;
    if (!area) return;
    const root = document.documentElement.style;
    const toPx = (v: unknown) =>
      typeof v === 'number' && Number.isFinite(v) && v >= 0 ? `${Math.round(v)}px` : '0px';
    root.setProperty('--bridge-safe-top', toPx(area.top));
    root.setProperty('--bridge-safe-bottom', toPx(area.bottom));
    root.setProperty('--bridge-safe-left', toPx(area.left));
    root.setProperty('--bridge-safe-right', toPx(area.right));
  } catch {
    // Non-fatal fallback to CSS env(safe-area-inset-*)
  }
}

/**
 * Initialize the official @playgama/bridge v2.5.3 SDK.
 * Safely degrades to standalone status when running outside a browser or when
 * initialization fails — never fabricates platform success.
 */
export async function initPlaygamaBridge(
  handlers: PlaygamaLifecycleHandlers = {}
): Promise<{ status: PlaygamaBridgeStatus; saveAdapter: SaveAdapter | null }> {
  activePauseHandler = handlers.onPauseStateChanged;
  activeAudioHandler = handlers.onAudioStateChanged;
  activeVisibilityHandler = handlers.onVisibilityStateChanged;
  activeAdHandler = handlers.onAdStateChanged;

  if (!isBrowserEnv()) {
    lastStatus = { ...STANDALONE_STATUS };
    return { status: { ...lastStatus }, saveAdapter: null };
  }

  try {
    bridge.gameVersion = GAME_VERSION;
    if (!initialized) {
      await bridge.initialize();
      initialized = true;
      try {
        bridge.setGameLoadingProgress(50);
      } catch {
        // Optional loading progress notification
      }
    }

    if (!listenersBound) {
      listenersBound = true;

      bridge.platform.on(EVENT_NAME.PAUSE_STATE_CHANGED, (val: unknown) => {
        activePauseHandler?.(Boolean(val));
      });

      bridge.platform.on(EVENT_NAME.AUDIO_STATE_CHANGED, (val: unknown) => {
        activeAudioHandler?.(Boolean(val));
      });

      bridge.platform.on(EVENT_NAME.VISIBILITY_STATE_CHANGED, (state: unknown) => {
        activeVisibilityHandler?.(state === VISIBILITY_STATE.HIDDEN);
      });

      bridge.device.on(EVENT_NAME.SCREEN_SIZE_CHANGED, () => {
        syncBridgeSafeAreaVars();
      });

      bridge.device.on(EVENT_NAME.ORIENTATION_STATE_CHANGED, () => {
        syncBridgeSafeAreaVars();
      });

      bridge.advertisement.on(EVENT_NAME.INTERSTITIAL_STATE_CHANGED, (state: unknown) => {
        if (state === INTERSTITIAL_STATE.LOADING || state === INTERSTITIAL_STATE.OPENED) {
          setAdActive(true);
        } else if (state === INTERSTITIAL_STATE.CLOSED || state === INTERSTITIAL_STATE.FAILED) {
          setAdActive(false);
        }
      });

      bridge.advertisement.on(EVENT_NAME.REWARDED_STATE_CHANGED, (state: unknown) => {
        if (state === REWARDED_STATE.LOADING || state === REWARDED_STATE.OPENED) {
          setAdActive(true);
        } else if (state === REWARDED_STATE.REWARDED) {
          if (!activeRewardedGranted && activeRewardedCallback) {
            activeRewardedGranted = true;
            try {
              activeRewardedCallback();
            } catch {
              // Keep ad recovery deterministic even if consumer callback throws
            }
          }
        } else if (state === REWARDED_STATE.CLOSED || state === REWARDED_STATE.FAILED) {
          setAdActive(false);
          const done = activeRewardedDoneCallback;
          activeRewardedCallback = null;
          activeRewardedDoneCallback = null;
          activeRewardedGranted = false;
          done?.();
        }
      });
    }

    syncBridgeSafeAreaVars();

    const platformId = String(bridge.platform.id ?? PLATFORM_ID.STANDALONE);
    const rawLang = String(bridge.platform.language ?? 'en').trim();
    const language = /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,4})?$/.test(rawLang) ? rawLang : 'en';
    const isRealStorageHost =
      platformId !== PLATFORM_ID.STANDALONE &&
      typeof bridge.storage?.get === 'function' &&
      typeof bridge.storage?.set === 'function';

    const saveAdapter =
      typeof bridge.storage?.get === 'function' && typeof bridge.storage?.set === 'function'
        ? createExternalBridgeAdapter(
            {
              get: async (key) => {
                const value = await bridge.storage.get(key, false);
                if (typeof value === 'string') return value;
                if (value && typeof value === 'object') return JSON.stringify(value);
                return null;
              },
              set: (key, value) => bridge.storage.set(key, value),
              delete: (key) => bridge.storage.delete(key),
              flush: () => bridge.storage.flush(),
            },
            isRealStorageHost
              ? `Playgama Bridge (${platformId})`
              : 'Playgama Bridge (Local storage)'
          )
        : null;

    // Respect initial host audio/pause state if already set at startup
    if (bridge.platform.isPaused) {
      activePauseHandler?.(true);
    }
    if (bridge.platform.isAudioEnabled === false) {
      activeAudioHandler?.(false);
    }

    lastStatus = {
      connected: true,
      sdkVersion: bridge.version || '2.5.3',
      platformId,
      language,
      storageAvailable: Boolean(saveAdapter),
      rewardedSupported: Boolean(bridge.advertisement.isRewardedSupported),
      interstitialSupported: Boolean(bridge.advertisement.isInterstitialSupported),
    };

    return { status: { ...lastStatus }, saveAdapter };
  } catch {
    lastStatus = { ...STANDALONE_STATUS };
    return { status: { ...lastStatus }, saveAdapter: null };
  }
}

export function getPlaygamaStatus(): PlaygamaBridgeStatus {
  return { ...lastStatus };
}

export function reportPlaygamaGameReady(): void {
  if (!initialized || gameReadySent) return;
  try {
    bridge.setGameLoadingProgress(100);
    void bridge.platform.sendMessage(PLATFORM_MESSAGE.GAME_READY);
    gameReadySent = true;
  } catch {
    // Host bridge unavailable
  }
}

export function sendPlaygamaLifecycle(
  message:
    | 'gameplay_started'
    | 'gameplay_stopped'
    | 'level_started'
    | 'level_completed'
    | 'level_failed'
    | 'level_paused'
    | 'level_resumed',
  options?: { level?: number }
): void {
  if (!initialized) return;
  try {
    void bridge.platform.sendMessage(message, options);
  } catch {
    // Ignore transient host messaging failure
  }
}

export async function flushPlaygamaStorage(): Promise<void> {
  if (!initialized || typeof bridge.storage?.flush !== 'function') return;
  try {
    await bridge.storage.flush();
  } catch {
    // Ignore transient storage flush error
  }
}

/**
 * Forward anonymous flat gameplay events to official Playgama analytics.
 * Zero personal data, zero external trackers, zero errors when standalone.
 */
export function sendPlaygamaAnalytics(
  eventName: PlaygamaAnalyticsEvent,
  data?: Record<string, string | number | boolean>
): void {
  if (!initialized) return;
  try {
    bridge.analytics.send(eventName, data);
  } catch {
    // Analytics must never interrupt gameplay
  }
}

/**
 * Show an interstitial ONLY at natural breaks (e.g., after level completion, never during active play
 * or first-time tutorial). Playgama Bridge enforces platform pacing rules.
 */
export function showPlaygamaInterstitialAtBreak(): boolean {
  if (!initialized || adActive) return false;
  if (!bridge.advertisement.isInterstitialSupported) return false;
  try {
    bridge.advertisement.showInterstitial();
    return true;
  } catch {
    setAdActive(false);
    return false;
  }
}

/**
 * Voluntary rewarded ad helper for optional hints.
 * Grants reward strictly on verified REWARDED_STATE.REWARDED callback.
 */
export function showPlaygamaRewarded(
  onRewarded: () => void,
  onDone?: () => void
): boolean {
  if (!initialized || adActive) return false;
  if (!bridge.advertisement.isRewardedSupported) return false;
  try {
    activeRewardedCallback = onRewarded;
    activeRewardedDoneCallback = onDone ?? null;
    activeRewardedGranted = false;
    bridge.advertisement.showRewarded();
    return true;
  } catch {
    activeRewardedCallback = null;
    activeRewardedDoneCallback = null;
    activeRewardedGranted = false;
    setAdActive(false);
    return false;
  }
}
