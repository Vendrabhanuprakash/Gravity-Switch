import { useCallback, useEffect, useRef, useState } from 'react';
import { Diamond, Grid, Play, Settings, Star, Volume2, VolumeX } from 'lucide-react';
import { ChamberEditor } from './components/ChamberEditor';
import { GameplayHud } from './components/GameplayHud';
import { LevelSelectScreen } from './components/LevelSelectScreen';
import { GameOverOverlay, LevelCompleteOverlay, PauseOverlay } from './components/Overlays';
import { GravityWordmark, RobotLogo } from './components/RobotLogo';
import { SettingsScreen } from './components/SettingsScreen';
import { soundEngine } from './game/audio';
import { getSectorForLevel, getTipForLevel, RobotSkinId, SECTOR_LOGS } from './game/content';
import { GravitySwitchEngine } from './game/engine';
import { LEVELS } from './game/levels';
import { getViewportMetrics, supportsTouchInput } from './game/mobile';
import {
  initPlaygamaBridge,
  reportPlaygamaGameReady,
  sendPlaygamaAnalytics,
  sendPlaygamaLifecycle,
  showPlaygamaInterstitialAtBreak,
  showPlaygamaRewarded,
} from './game/playgamaAdapter';
import { calculateLevelScore, createDefaultSaveData, progressionStore } from './game/saveAdapter';
import {
  GameScreen,
  GameSettings,
  HazardCause,
  HudSnapshot,
  LevelDef,
  LevelResult,
  SaveData,
  TOTAL_LEVELS,
} from './game/types';

function readViewportSize(): { width: number; height: number } {
  if (typeof window === 'undefined') return { width: 1280, height: 720 };
  const vv = window.visualViewport;
  return {
    width: Math.max(1, Math.round(vv?.width ?? window.innerWidth)),
    height: Math.max(1, Math.round(vv?.height ?? window.innerHeight)),
  };
}

const INITIAL_HUD: HudSnapshot = {
  levelId: 1,
  levelName: LEVELS[0].name,
  sector: LEVELS[0].sector,
  crystalsCollected: 0,
  totalCrystals: LEVELS[0].crystals.length,
  elapsed: 0,
  deaths: 0,
  gravity: 1,
  canFlip: true,
  scorePreview: 500,
  gravityCharges: null,
  maxGravityCharges: null,
  emptyChargeAt: 0,
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GravitySwitchEngine | null>(null);
  const screenRef = useRef<GameScreen>('splash');
  const prevScreenBeforeSettings = useRef<GameScreen>('menu');

  const [screen, setScreen] = useState<GameScreen>('splash');
  const [save, setSave] = useState<SaveData>(() => createDefaultSaveData());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [lastResult, setLastResult] = useState<LevelResult | null>(null);
  const [customDraft, setCustomDraft] = useState<LevelDef | null>(null);
  const testingCustomRef = useRef<boolean>(false);
  const [failInfo, setFailInfo] = useState<{
    levelId: number;
    levelName: string;
    cause: HazardCause;
    crystalsCollected: number;
    totalCrystals: number;
  } | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => supportsTouchInput());
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>(() =>
    readViewportSize()
  );
  const [retryNotice, setRetryNotice] = useState<string | null>(null);
  const [sectorLog, setSectorLog] = useState<string | null>(null);
  const [rewardedSupported, setRewardedSupported] = useState<boolean>(false);
  const [rewardedHintLevel, setRewardedHintLevel] = useState<number | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const sectorLogTimerRef = useRef<number | null>(null);
  const assistModeRef = useRef<boolean>(false);
  const hostAudioMutedRef = useRef<boolean>(false);
  const adPausedGameRef = useRef<boolean>(false);
  const adActiveRef = useRef<boolean>(false);
  const userSoundEnabledRef = useRef<boolean>(true);
  const lastResultRef = useRef<LevelResult | null>(null);
  const hintLoggedLevelRef = useRef<number | null>(null);

  const adapterInfo = progressionStore.getAdapterInfo();

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    assistModeRef.current = save.settings.assistMode;
    userSoundEnabledRef.current = save.settings.soundEnabled;
  }, [save.settings.assistMode, save.settings.soundEnabled]);

  useEffect(() => {
    lastResultRef.current = lastResult;
  }, [lastResult]);

  // Initialize Playgama Bridge v2 (when hosted) + SaveAdapter store + splash auto-advance
  useEffect(() => {
    let active = true;

    const applyLoadedSave = (loaded: SaveData) => {
      if (!active) return;
      setSave(loaded);
      userSoundEnabledRef.current = loaded.settings.soundEnabled;
      assistModeRef.current = loaded.settings.assistMode;
      soundEngine.setEnabled(loaded.settings.soundEnabled && !hostAudioMutedRef.current);
      soundEngine.setVolume(loaded.settings.volume);
    };

    void initPlaygamaBridge({
      onPauseStateChanged: (paused) => {
        if (!active) return;
        if (paused) {
          soundEngine.suspend();
          engineRef.current?.setVisibilityPaused(true);
          if (screenRef.current === 'playing') {
            engineRef.current?.pause();
            setScreen('paused');
            sendPlaygamaLifecycle('gameplay_stopped');
          }
        } else if (!adActiveRef.current) {
          engineRef.current?.setVisibilityPaused(false);
          if (!hostAudioMutedRef.current && userSoundEnabledRef.current) {
            soundEngine.resume();
          }
        }
      },
      onAudioStateChanged: (enabled) => {
        hostAudioMutedRef.current = !enabled;
        if (!enabled) {
          soundEngine.setEnabled(false);
          soundEngine.suspend();
        } else if (!adActiveRef.current) {
          soundEngine.setEnabled(userSoundEnabledRef.current);
          if (userSoundEnabledRef.current) soundEngine.resume();
        }
      },
      onVisibilityStateChanged: (hidden) => {
        if (!active) return;
        if (hidden) {
          soundEngine.suspend();
          engineRef.current?.setVisibilityPaused(true);
          void progressionStore.flush();
          if (screenRef.current === 'playing') {
            engineRef.current?.pause();
            setScreen('paused');
            sendPlaygamaLifecycle('level_paused');
            sendPlaygamaLifecycle('gameplay_stopped');
          }
        } else if (!adActiveRef.current) {
          engineRef.current?.setVisibilityPaused(false);
          if (!hostAudioMutedRef.current && userSoundEnabledRef.current) {
            soundEngine.resume();
          }
        }
      },
      onAdStateChanged: (adActive) => {
        if (!active) return;
        adActiveRef.current = adActive;
        if (adActive) {
          soundEngine.suspend();
          engineRef.current?.setVisibilityPaused(true);
          if (screenRef.current === 'playing') {
            adPausedGameRef.current = true;
            engineRef.current?.pause();
            setScreen('paused');
            sendPlaygamaLifecycle('gameplay_stopped');
          }
        } else {
          engineRef.current?.setVisibilityPaused(false);
          if (!hostAudioMutedRef.current && userSoundEnabledRef.current) {
            soundEngine.resume();
          }
          if (adPausedGameRef.current && screenRef.current === 'paused') {
            adPausedGameRef.current = false;
            engineRef.current?.resume();
            setScreen('playing');
            sendPlaygamaLifecycle('gameplay_started');
          } else {
            adPausedGameRef.current = false;
          }
        }
      },
    }).then(async ({ status, saveAdapter }) => {
      if (active) {
        setRewardedSupported(status.rewardedSupported);
        if (status.language) {
          document.documentElement.lang = status.language;
        }
      }
      const loaded = saveAdapter
        ? await progressionStore.setAdapter(saveAdapter)
        : await progressionStore.init();
      applyLoadedSave(loaded);
      reportPlaygamaGameReady();
    });

    const timer = window.setTimeout(() => {
      setScreen((curr) => (curr === 'splash' ? 'menu' : curr));
    }, 850);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  // Initialize Canvas Engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GravitySwitchEngine(canvas, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onLevelComplete: ({ level, crystalsCollected, totalCrystals, elapsed, deaths }) => {
        if (testingCustomRef.current || level.uid === 'custom') {
          testingCustomRef.current = false;
          engineRef.current?.pause();
          setScreen('editor');
          return;
        }
        sendPlaygamaLifecycle('level_completed', { level: level.id });
        sendPlaygamaLifecycle('gameplay_stopped');
        sendPlaygamaAnalytics('level_completed', {
          level_id: level.id,
          elapsed_sec: Math.round(elapsed * 10) / 10,
          deaths,
          crystals: crystalsCollected,
          assisted: assistModeRef.current,
        });
        if (level.id === 3) {
          sendPlaygamaAnalytics('tutorial_completed', { level_id: 3 });
        }
        const sector = getSectorForLevel(level.id);
        if (level.id === sector.maxLevel) {
          sendPlaygamaAnalytics('sector_completed', { sector: sector.roman, level_id: level.id });
        }
        if (level.id >= TOTAL_LEVELS) {
          sendPlaygamaAnalytics('campaign_completed', { total_levels: TOTAL_LEVELS });
        }

        const assisted = assistModeRef.current;
        const calc = calculateLevelScore({
          crystalsCollected,
          totalCrystals,
          parTime: level.parTime,
          elapsed,
          deaths,
        });

        void progressionStore
          .recordCompletion({
            levelId: level.id,
            crystalsCollected,
            totalCrystals,
            elapsed,
            starsEarned: calc.stars,
            score: calc.total,
            deaths,
            assisted,
          })
          .then(({ data, isNewBestScore, isNewBestTime, unlockedNext, newlyUnlockedSkins }) => {
            setSave(data);
            setLastResult({
              levelId: level.id,
              levelName: level.name,
              completed: true,
              crystalsCollected,
              totalCrystals,
              elapsed,
              deathsThisRun: deaths,
              starsEarned: calc.stars,
              score: calc.total,
              scoreBreakdown: {
                base: calc.base,
                crystals: calc.crystals,
                speed: calc.speed,
                noDeath: calc.noDeath,
                perfect: calc.perfect,
              },
              isNewBestScore,
              isNewBestTime,
              unlockedNext,
              assisted,
              newlyUnlockedSkins,
            });
            setScreen('complete');
          });
      },
      onGameOver: ({ level, cause, crystalsCollected, totalCrystals }) => {
        if (!testingCustomRef.current && level.uid !== 'custom') {
          sendPlaygamaLifecycle('level_failed', { level: level.id });
          sendPlaygamaLifecycle('gameplay_stopped');
          sendPlaygamaAnalytics('level_failed', { level_id: level.id, cause });
        }
        setFailInfo({
          levelId: level.id,
          levelName: level.name,
          cause,
          crystalsCollected,
          totalCrystals,
        });
        setScreen('gameover');
      },
      onQuickRetry: ({ cause, deaths }) => {
        sendPlaygamaAnalytics('level_failed', { cause, retry_count: deaths });
        const shortCause: Record<HazardCause, string> = {
          spikes: 'Hit spikes',
          laser: 'Hit laser',
          crusher: 'Crushed',
          barrier: 'Hit barrier',
          bounds: 'Out of bounds',
        };
        setRetryNotice(`${shortCause[cause]} · Retry #${deaths}`);
        if (retryTimerRef.current !== null) {
          window.clearTimeout(retryTimerRef.current);
        }
        retryTimerRef.current = window.setTimeout(() => {
          setRetryNotice(null);
          retryTimerRef.current = null;
        }, 1050);
      },
    });

    engineRef.current = engine;
    engine.startLoop();

    const handleResize = () => {
      engine.resize();
      setIsTouchDevice(supportsTouchInput());
      setViewportSize(readViewportSize());
    };
    const handleOrientation = () => {
      engine.clearInputs();
      // Slight defer lets mobile browsers finish dynamic viewport height update
      window.setTimeout(handleResize, 60);
      handleResize();
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleOrientation);
    window.visualViewport?.addEventListener('resize', handleResize);

    // Pause simulation loop, flush pending cloud writes, & suspend audio during tab/app visibility changes
    const handleVisibility = () => {
      if (document.hidden) {
        soundEngine.suspend();
        engine.setVisibilityPaused(true);
        void progressionStore.flush();
        if (screenRef.current === 'playing') {
          engine.pause();
          setScreen('paused');
          sendPlaygamaLifecycle('level_paused');
          sendPlaygamaLifecycle('gameplay_stopped');
        }
      } else {
        engine.setVisibilityPaused(false);
        if (!hostAudioMutedRef.current && userSoundEnabledRef.current && !adActiveRef.current) {
          soundEngine.resume();
        }
        handleResize();
      }
    };
    const handlePageHide = () => {
      void progressionStore.flush();
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientation);
      window.visualViewport?.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
      }
      if (sectorLogTimerRef.current !== null) {
        window.clearTimeout(sectorLogTimerRef.current);
      }
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Sync display, accessibility, input mode, ambient audio, and skin settings into engine & audio
  useEffect(() => {
    soundEngine.setEnabled(save.settings.soundEnabled && !hostAudioMutedRef.current);
    soundEngine.setVolume(save.settings.volume);
    engineRef.current?.setScreenShake(save.settings.screenShake && !save.settings.reducedMotion);
    engineRef.current?.setReducedMotion(save.settings.reducedMotion);
    engineRef.current?.setAssistMode(save.settings.assistMode);
    engineRef.current?.setShowHints(save.settings.showHints);
    engineRef.current?.setAutoRetry(save.settings.autoRetry);
    engineRef.current?.setVibrationEnabled(save.settings.vibrationEnabled);
    engineRef.current?.setSkin(save.selectedSkin);
    engineRef.current?.setIsTouchDevice(isTouchDevice);
    document.documentElement.dataset.reducedMotion = save.settings.reducedMotion ? 'true' : 'false';
  }, [save.settings, save.selectedSkin, isTouchDevice]);

  useEffect(() => {
    soundEngine.setAmbientActive(screen === 'playing');
  }, [screen]);

  const startLevel = useCallback((levelId: number, fromNaturalBreak = false) => {
    testingCustomRef.current = false;
    soundEngine.unlock();
    soundEngine.playButton();
    // Never interrupt first-time tutorial (Levels 1-3) with interstitials
    if (fromNaturalBreak && levelId > 3) {
      showPlaygamaInterstitialAtBreak();
    }
    const clampedId = Math.max(1, Math.min(TOTAL_LEVELS, levelId));
    const lvl = LEVELS[clampedId - 1];
    void progressionStore.recordAttempt(clampedId, lvl.crystals.length).then(() => {
      setSave(progressionStore.getSnapshot());
    });
    engineRef.current?.startLevel(clampedId, true);
    setFailInfo(null);
    setLastResult(null);
    setRewardedHintLevel(null);
    hintLoggedLevelRef.current = null;
    setScreen('playing');
    sendPlaygamaLifecycle('level_started', { level: clampedId });
    sendPlaygamaLifecycle('gameplay_started');
    sendPlaygamaAnalytics('level_started', { level_id: clampedId });
    if (clampedId === 1) {
      sendPlaygamaAnalytics('tutorial_started', { level_id: 1 });
    }

    if (sectorLogTimerRef.current !== null) {
      window.clearTimeout(sectorLogTimerRef.current);
      sectorLogTimerRef.current = null;
    }
    const log = SECTOR_LOGS[clampedId] ?? null;
    setSectorLog(log);
    if (log) {
      sectorLogTimerRef.current = window.setTimeout(() => {
        setSectorLog(null);
        sectorLogTimerRef.current = null;
      }, 3800);
    }
  }, []);

  const retryCurrentLevel = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playButton();
    engineRef.current?.retryLevel();
    setFailInfo(null);
    setScreen('playing');
    sendPlaygamaLifecycle('gameplay_started');
    sendPlaygamaAnalytics('level_restarted', { level_id: hud.levelId });
  }, [hud.levelId]);

  const watchOptionalHintAd = useCallback(() => {
    const levelId = hud.levelId;
    showPlaygamaRewarded(() => {
      setRewardedHintLevel(levelId);
      sendPlaygamaAnalytics('hint_used', { level_id: levelId, source: 'rewarded_ad' });
    });
  }, [hud.levelId]);

  const pauseGame = useCallback(() => {
    if (screenRef.current !== 'playing') return;
    soundEngine.playButton();
    engineRef.current?.pause();
    setScreen('paused');
    if (!testingCustomRef.current) {
      sendPlaygamaLifecycle('level_paused');
      sendPlaygamaLifecycle('gameplay_stopped');
    }
  }, []);

  const resumeGame = useCallback(() => {
    soundEngine.playButton();
    engineRef.current?.resume();
    setScreen('playing');
    if (!testingCustomRef.current) {
      sendPlaygamaLifecycle('level_resumed');
      sendPlaygamaLifecycle('gameplay_started');
    }
  }, []);

  const goToMenu = useCallback(() => {
    soundEngine.playButton();
    engineRef.current?.startDemo();
    setScreen('menu');
    sendPlaygamaLifecycle('gameplay_stopped');
  }, []);

  const goToLevels = useCallback(() => {
    soundEngine.playButton();
    engineRef.current?.pause();
    if (testingCustomRef.current) {
      testingCustomRef.current = false;
      setScreen('editor');
      return;
    }
    setScreen('levels');
    sendPlaygamaLifecycle('gameplay_stopped');
  }, []);

  const openEditor = useCallback(() => {
    soundEngine.playButton();
    engineRef.current?.pause();
    setScreen('editor');
  }, []);

  const testCustomLevel = useCallback((lvl: LevelDef) => {
    soundEngine.unlock();
    soundEngine.playButton();
    setCustomDraft(lvl);
    testingCustomRef.current = true;
    engineRef.current?.startCustomLevel(lvl);
    setFailInfo(null);
    setLastResult(null);
    setScreen('playing');
  }, []);

  const openSettings = useCallback(() => {
    soundEngine.playButton();
    prevScreenBeforeSettings.current = screenRef.current;
    setScreen('settings');
  }, []);

  const closeSettings = useCallback(() => {
    soundEngine.playButton();
    const backTo = prevScreenBeforeSettings.current;
    setScreen(backTo === 'settings' ? 'menu' : backTo);
  }, []);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    void progressionStore.updateSettings(patch).then((nextSave) => {
      setSave(nextSave);
      if (patch.soundEnabled === true || (patch.volume !== undefined && nextSave.settings.soundEnabled)) {
        soundEngine.unlock();
        soundEngine.playButton();
      }
    });
  }, []);

  const toggleSound = useCallback(() => {
    const next = !save.settings.soundEnabled;
    updateSettings({ soundEnabled: next });
  }, [save.settings.soundEnabled, updateSettings]);

  const resetProgress = useCallback(() => {
    soundEngine.playButton();
    void progressionStore.resetProgress().then((nextSave) => {
      setSave(nextSave);
    });
  }, []);

  const selectSkin = useCallback((skinId: RobotSkinId) => {
    soundEngine.playButton();
    void progressionStore.selectSkin(skinId).then((nextSave) => {
      setSave(nextSave);
    });
  }, []);

  // Global keyboard listeners (desktop + hardware keyboards on tablets)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      const cur = screenRef.current;

      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
        e.preventDefault();
      }

      if (e.repeat && code === 'Space') return;

      if (cur === 'splash' && (code === 'Space' || code === 'Enter')) {
        soundEngine.unlock();
        setScreen('menu');
        return;
      }

      if (cur === 'menu' && (code === 'Space' || code === 'Enter')) {
        startLevel(save.unlockedLevel);
        return;
      }

      if (cur === 'gameover') {
        if (code === 'Space' || code === 'KeyR' || code === 'Enter') {
          retryCurrentLevel();
        } else if (code === 'Escape') {
          goToLevels();
        }
        return;
      }

      if (cur === 'complete') {
        if (code === 'Space' || code === 'Enter') {
          const res = lastResultRef.current;
          if (res && res.levelId < TOTAL_LEVELS) {
            startLevel(res.levelId + 1, true);
          } else {
            goToLevels();
          }
        } else if (code === 'KeyR') {
          retryCurrentLevel();
        }
        return;
      }

      if (cur === 'paused') {
        if (code === 'Escape' || code === 'KeyP') {
          resumeGame();
        } else if (code === 'KeyR') {
          retryCurrentLevel();
        }
        return;
      }

      if (cur !== 'playing') return;

      if (code === 'ArrowLeft' || code === 'KeyA') {
        engineRef.current?.setMoveInput('left', true);
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        engineRef.current?.setMoveInput('right', true);
      } else if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
        engineRef.current?.triggerFlip();
      } else if (code === 'KeyR') {
        retryCurrentLevel();
      } else if (code === 'Escape' || code === 'KeyP') {
        pauseGame();
      } else if (code === 'KeyM') {
        toggleSound();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        engineRef.current?.setMoveInput('left', false);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        engineRef.current?.setMoveInput('right', false);
      }
    };

    const onBlur = () => engineRef.current?.clearInputs();

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [goToLevels, lastResult, pauseGame, resumeGame, retryCurrentLevel, save.unlockedLevel, startLevel, toggleSound]);

  const showTouchControls =
    save.settings.touchControls === 'always'
      ? true
      : save.settings.touchControls === 'hidden'
      ? false
      : isTouchDevice;

  const viewportMetrics = getViewportMetrics(
    viewportSize.width,
    viewportSize.height,
    showTouchControls && screen === 'playing',
    save.settings.controlSize
  );

  // Keep canvas arena framed outside HUD & mobile thumb controls during play
  useEffect(() => {
    if (!engineRef.current) return;
    if (screen === 'playing') {
      engineRef.current.setViewportInsets(viewportMetrics.insets);
    } else {
      engineRef.current.setViewportInsets({ top: 0, bottom: 0, left: 0, right: 0 });
    }
  }, [
    screen,
    viewportMetrics.insets.top,
    viewportMetrics.insets.bottom,
    viewportMetrics.insets.left,
    viewportMetrics.insets.right,
  ]);

  const totalStars = Object.values(save.levels).reduce((sum, p) => sum + p.stars, 0);
  const totalCrystals = Object.values(save.levels).reduce((sum, p) => sum + p.bestCrystals, 0);
  const maxCrystals = LEVELS.reduce((sum, l) => sum + l.crystals.length, 0);
  const clearedCount = Object.values(save.levels).filter(
    (p) => p.completed || p.assistedCompleted
  ).length;
  const flawlessCount = Object.values(save.levels).filter((p) => p.flawless).length;
  const completionPct = Math.round((clearedCount / TOTAL_LEVELS) * 100);
  const contextHint =
    rewardedHintLevel === hud.levelId || (hud.deaths >= 3 && save.settings.showHints)
      ? getTipForLevel(hud.levelId, LEVELS[hud.levelId - 1]?.objective)
      : null;

  useEffect(() => {
    if (
      screen === 'playing' &&
      contextHint &&
      hintLoggedLevelRef.current !== hud.levelId &&
      rewardedHintLevel !== hud.levelId
    ) {
      hintLoggedLevelRef.current = hud.levelId;
      sendPlaygamaAnalytics('hint_used', { level_id: hud.levelId, source: 'auto_retry' });
    }
  }, [screen, contextHint, hud.levelId, rewardedHintLevel]);

  const isShortLandscape = viewportMetrics.isShortLandscape;

  return (
    <div
      className="relative w-full h-dvh-safe overflow-hidden bg-[#050914] select-none"
      onPointerDown={() => soundEngine.unlock()}
    >
      {/* Full-viewport adaptive HTML5 Canvas */}
      <canvas ref={canvasRef} className="block w-full h-full touch-control" />

      {/* SPLASH SCREEN */}
      {screen === 'splash' && (
        <button
          type="button"
          onClick={() => setScreen('menu')}
          className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#090e18]/96 cursor-pointer p-6"
        >
          <div className="animate-float-slow mb-3">
            <RobotLogo size={118} skin={save.selectedSkin} pose="hero" />
          </div>
          <GravityWordmark compact />
          <div className="mt-7 w-48 h-1.5 rounded-sm bg-slate-800 overflow-hidden">
            <div className="h-full w-full bg-gradient-to-r from-amber-400 via-cyan-300 to-violet-400 animate-boot-bar" />
          </div>
        </button>
      )}

      {/* MAIN MENU — integrated live diorama title composition */}
      {screen === 'menu' && (
        <div className="fixed inset-0 z-20 flex flex-col justify-between px-4 sm:px-8 safe-pt safe-pb bg-gradient-to-r from-[#070c16]/86 via-[#070c16]/52 to-[#070c16]/70 overflow-y-auto menu-scroll">
          {/* Quiet unboxed top corner readout & audio toggle */}
          <div className="w-full flex items-center justify-between shrink-0 pt-2">
            <div className="flex items-center gap-3 text-xs sm:text-sm font-mono-num text-amber-50/90">
              <span className="inline-flex items-center gap-1.5">
                <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                {totalStars}/{TOTAL_LEVELS * 3}
              </span>
              <span className="text-slate-600" aria-hidden="true">/</span>
              <span className="inline-flex items-center gap-1.5">
                <Diamond className="w-4 h-4 text-cyan-300" />
                {totalCrystals}/{maxCrystals}
              </span>
            </div>

            <button
              type="button"
              onClick={toggleSound}
              aria-label={save.settings.soundEnabled ? 'Mute sound' : 'Unmute sound'}
              className="min-h-[42px] inline-flex items-center gap-2 px-3 py-1.5 bg-slate-900/65 hover:bg-slate-800/85 border border-slate-600/60 text-slate-100 text-xs font-semibold tracking-wide uppercase transition-colors cursor-pointer whitespace-nowrap"
            >
              {save.settings.soundEnabled ? (
                <>
                  <Volume2 className="w-4 h-4 text-amber-300" />
                  <span className="hidden sm:inline">Sound</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4 text-slate-400" />
                  <span className="hidden sm:inline">Muted</span>
                </>
              )}
            </button>
          </div>

          {/* Center indie title lockup: custom wordmark + action stack paired with prominent NOVA-7 */}
          <div
            className={`w-full max-w-5xl mx-auto my-auto flex items-center justify-center gap-6 sm:gap-12 ${
              isShortLandscape ? 'flex-row py-1' : 'flex-col-reverse md:flex-row py-4'
            }`}
          >
            <div className={`flex flex-col ${isShortLandscape ? 'items-start' : 'items-center md:items-start'}`}>
              <GravityWordmark compact={isShortLandscape} />

              <div className={`w-full max-w-[300px] ${isShortLandscape ? 'mt-4 space-y-2' : 'mt-7 space-y-3'}`}>
                <button
                  type="button"
                  onClick={() => startLevel(save.unlockedLevel)}
                  className={`w-full inline-flex items-center justify-center gap-2.5 px-7 bg-amber-400 hover:bg-amber-300 text-stone-950 font-display font-black uppercase tracking-wider border-2 border-amber-200 shadow-[0_5px_0_#92400e,0_14px_30px_rgba(0,0,0,0.45)] active:translate-y-[2px] active:shadow-[0_3px_0_#92400e] transition-all cursor-pointer ${
                    isShortLandscape ? 'min-h-[48px] py-2 text-sm' : 'min-h-[56px] py-3.5 text-lg'
                  }`}
                >
                  <Play className="w-5 h-5 fill-current" />
                  {save.unlockedLevel > 1 ? `Play Level ${save.unlockedLevel}` : 'Play'}
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={goToLevels}
                    className="min-h-[46px] inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-900/82 hover:bg-slate-800 border border-slate-500/70 hover:border-amber-300/70 text-slate-100 text-xs sm:text-sm font-bold uppercase tracking-wider shadow-[0_3px_0_#0f172a] active:translate-y-[1px] transition-all cursor-pointer"
                  >
                    <Grid className="w-4 h-4 text-cyan-300" />
                    Levels
                  </button>
                  <button
                    type="button"
                    onClick={openSettings}
                    className="min-h-[46px] inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-900/82 hover:bg-slate-800 border border-slate-500/70 hover:border-amber-300/70 text-slate-100 text-xs sm:text-sm font-bold uppercase tracking-wider shadow-[0_3px_0_#0f172a] active:translate-y-[1px] transition-all cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-amber-300" />
                    Settings
                  </button>
                </div>
              </div>
            </div>

            {/* Large central NOVA-7 mascot showcase */}
            <div className="animate-float-slow shrink-0 drop-shadow-[0_18px_36px_rgba(0,0,0,0.65)]">
              <RobotLogo
                size={isShortLandscape ? 132 : 210}
                skin={save.selectedSkin}
                pose="hero"
              />
            </div>
          </div>

          {/* Minimal bottom control legend */}
          <div className="flex items-center justify-center gap-4 text-[11px] font-mono-num uppercase tracking-widest text-slate-400/90 pb-1.5 shrink-0">
            <span>A / D Move</span>
            <span className="text-slate-700">·</span>
            <span>Space Flip</span>
            <span className="hidden sm:inline text-slate-700">·</span>
            <span className="hidden sm:inline">{LEVELS.length} Chambers</span>
          </div>
        </div>
      )}

      {/* LEVEL SELECTION */}
      {screen === 'levels' && (
        <LevelSelectScreen
          save={save}
          onSelectLevel={startLevel}
          onBack={() => {
            soundEngine.playButton();
            engineRef.current?.startDemo();
            setScreen('menu');
          }}
          onDenied={() => soundEngine.playDenied()}
        />
      )}

      {/* ACTIVE GAMEPLAY HUD */}
      {screen === 'playing' && (
        <GameplayHud
          hud={hud}
          soundEnabled={save.settings.soundEnabled}
          showTouchControls={showTouchControls}
          controlOpacity={save.settings.controlOpacity}
          leftHanded={save.settings.leftHanded}
          viewport={viewportMetrics}
          retryNotice={retryNotice}
          assistMode={save.settings.assistMode}
          sectorLog={sectorLog}
          contextHint={contextHint}
          canWatchHintAd={rewardedSupported}
          onWatchHintAd={watchOptionalHintAd}
          onToggleSound={toggleSound}
          onRestart={retryCurrentLevel}
          onPause={pauseGame}
          onMoveStart={(dir) => engineRef.current?.setMoveInput(dir, true)}
          onMoveEnd={(dir) => engineRef.current?.setMoveInput(dir, false)}
          onFlip={() => engineRef.current?.triggerFlip()}
        />
      )}

      {/* PAUSE OVERLAY */}
      {screen === 'paused' && (
        <PauseOverlay
          levelId={hud.levelId}
          levelName={hud.levelName}
          soundEnabled={save.settings.soundEnabled}
          onResume={resumeGame}
          onRestart={retryCurrentLevel}
          onLevels={goToLevels}
          onSettings={openSettings}
          onToggleSound={toggleSound}
          onMenu={goToMenu}
        />
      )}

      {/* LEVEL COMPLETE OVERLAY */}
      {screen === 'complete' && lastResult && (
        <LevelCompleteOverlay
          result={lastResult}
          campaignSummary={{
            totalStars,
            maxStars: TOTAL_LEVELS * 3,
            totalCrystals,
            maxCrystals,
            clearedCount,
            totalLevels: TOTAL_LEVELS,
            flawlessCount,
            completionPct,
            totalScore: save.totalScore,
          }}
          skin={save.selectedSkin}
          reducedMotion={save.settings.reducedMotion}
          onNext={() => startLevel(lastResult.levelId + 1, true)}
          onReplay={() => startLevel(lastResult.levelId)}
          onLevels={goToLevels}
        />
      )}

      {/* GAME OVER / RETRY OVERLAY */}
      {screen === 'gameover' && failInfo && (
        <GameOverOverlay
          levelId={failInfo.levelId}
          levelName={failInfo.levelName}
          cause={failInfo.cause}
          crystalsCollected={failInfo.crystalsCollected}
          totalCrystals={failInfo.totalCrystals}
          onRetry={retryCurrentLevel}
          onLevels={goToLevels}
          onMenu={goToMenu}
        />
      )}

      {/* SETTINGS */}
      {screen === 'settings' && (
        <SettingsScreen
          settings={save.settings}
          selectedSkin={save.selectedSkin}
          unlockedSkins={save.unlockedSkins}
          adapterLabel={adapterInfo.label}
          isPersistent={adapterInfo.isPersistent}
          onUpdate={updateSettings}
          onSelectSkin={selectSkin}
          onResetProgress={resetProgress}
          onOpenEditor={openEditor}
          onBack={closeSettings}
        />
      )}

      {/* DEVELOPER CHAMBER EDITOR */}
      {screen === 'editor' && (
        <ChamberEditor
          initialLevel={customDraft}
          onTestPlay={testCustomLevel}
          onBack={goToMenu}
        />
      )}
    </div>
  );
}
