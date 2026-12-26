import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Diamond,
  Pause,
  RotateCcw,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PointerInputTracker, ViewportMetrics } from '../game/mobile';
import { HudSnapshot } from '../game/types';

interface GameplayHudProps {
  hud: HudSnapshot;
  soundEnabled: boolean;
  showTouchControls: boolean;
  controlOpacity: number;
  leftHanded: boolean;
  viewport: ViewportMetrics;
  retryNotice: string | null;
  assistMode: boolean;
  sectorLog: string | null;
  contextHint: string | null;
  canWatchHintAd?: boolean;
  onWatchHintAd?: () => void;
  onToggleSound: () => void;
  onRestart: () => void;
  onPause: () => void;
  onMoveStart: (dir: 'left' | 'right') => void;
  onMoveEnd: (dir: 'left' | 'right') => void;
  onFlip: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec * 10) % 10);
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}.${tenths}` : `${s}.${tenths}s`;
}

export function GameplayHud({
  hud,
  soundEnabled,
  showTouchControls,
  controlOpacity,
  leftHanded,
  viewport,
  retryNotice,
  assistMode,
  sectorLog,
  contextHint,
  canWatchHintAd,
  onWatchHintAd,
  onToggleSound,
  onRestart,
  onPause,
  onMoveStart,
  onMoveEnd,
  onFlip,
}: GameplayHudProps) {
  const nextDir = hud.gravity === 1 ? 'up' : 'down';
  const trackerRef = useRef<PointerInputTracker>(new PointerInputTracker());
  const [pressed, setPressed] = useState<{ left: boolean; right: boolean; flip: boolean }>({
    left: false,
    right: false,
    flip: false,
  });
  const [rotateDismissed, setRotateDismissed] = useState(false);
  const [dismissedHintKey, setDismissedHintKey] = useState<string | null>(null);
  const [dismissedLog, setDismissedLog] = useState<string | null>(null);
  const hintKey = contextHint ? `${hud.levelId}:${contextHint}` : null;
  const visibleHint = hintKey && dismissedHintKey !== hintKey ? contextHint : null;
  const visibleSectorLog = sectorLog && dismissedLog !== sectorLog ? sectorLog : null;

  const releaseAllPointers = useCallback(() => {
    const res = trackerRef.current.releaseAll();
    if (res.leftReleased) onMoveEnd('left');
    if (res.rightReleased) onMoveEnd('right');
    setPressed((prev) =>
      prev.left || prev.right || prev.flip ? { left: false, right: false, flip: false } : prev
    );
  }, [onMoveEnd]);

  // Clear active touch pointers on focus loss, tab hide, or orientation switch
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) releaseAllPointers();
    };
    window.addEventListener('blur', releaseAllPointers);
    window.addEventListener('orientationchange', releaseAllPointers);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', releaseAllPointers);
      window.removeEventListener('orientationchange', releaseAllPointers);
      document.removeEventListener('visibilitychange', onVisibility);
      releaseAllPointers();
    };
  }, [releaseAllPointers]);

  const handleControlDown = (
    control: 'left' | 'right' | 'flip',
    pointerId: number,
    el: HTMLButtonElement
  ) => {
    try {
      el.setPointerCapture(pointerId);
    } catch {
      // Safe fallback when synthetic pointer capture is unavailable
    }
    const becameActive = trackerRef.current.press(control, pointerId);
    if (becameActive) {
      setPressed((prev) => (prev[control] ? prev : { ...prev, [control]: true }));
      if (control === 'flip') {
        onFlip();
      } else {
        onMoveStart(control);
      }
    }
  };

  const handleControlUp = (control: 'left' | 'right' | 'flip', pointerId: number) => {
    const becameIdle = trackerRef.current.release(control, pointerId);
    if (becameIdle) {
      setPressed((prev) => (!prev[control] ? prev : { ...prev, [control]: false }));
      if (control !== 'flip') {
        onMoveEnd(control);
      }
    }
  };

  const { moveBtnSize, flipBtnSize, btnGap, isShortLandscape, shouldSuggestRotate } = viewport;
  const moveIconSize = Math.round(moveBtnSize * 0.44);
  const flipIconSize = Math.round(flipBtnSize * 0.36);

  const movementGroup = (
    <div
      className="pointer-events-auto flex items-center"
      style={{ gap: `${btnGap}px` }}
    >
      <button
        type="button"
        aria-label="Move left"
        aria-pressed={pressed.left}
        onPointerDown={(e) => {
          e.preventDefault();
          handleControlDown('left', e.pointerId, e.currentTarget);
        }}
        onPointerUp={(e) => {
          e.preventDefault();
          handleControlUp('left', e.pointerId);
        }}
        onPointerCancel={(e) => handleControlUp('left', e.pointerId)}
        onLostPointerCapture={(e) => handleControlUp('left', e.pointerId)}
        onContextMenu={(e) => e.preventDefault()}
        style={{ width: `${moveBtnSize}px`, height: `${moveBtnSize}px` }}
        className={`touch-control rounded-2xl border-2 backdrop-blur-sm flex items-center justify-center cursor-pointer transition-transform duration-75 ${
          pressed.left
            ? 'bg-cyan-500/45 border-cyan-200 text-white scale-[0.93] shadow-[0_0_22px_rgba(34,211,238,0.5)]'
            : 'bg-slate-900/72 border-slate-500/70 text-slate-100'
        }`}
      >
        <ArrowLeft style={{ width: `${moveIconSize}px`, height: `${moveIconSize}px` }} />
      </button>

      <button
        type="button"
        aria-label="Move right"
        aria-pressed={pressed.right}
        onPointerDown={(e) => {
          e.preventDefault();
          handleControlDown('right', e.pointerId, e.currentTarget);
        }}
        onPointerUp={(e) => {
          e.preventDefault();
          handleControlUp('right', e.pointerId);
        }}
        onPointerCancel={(e) => handleControlUp('right', e.pointerId)}
        onLostPointerCapture={(e) => handleControlUp('right', e.pointerId)}
        onContextMenu={(e) => e.preventDefault()}
        style={{ width: `${moveBtnSize}px`, height: `${moveBtnSize}px` }}
        className={`touch-control rounded-2xl border-2 backdrop-blur-sm flex items-center justify-center cursor-pointer transition-transform duration-75 ${
          pressed.right
            ? 'bg-cyan-500/45 border-cyan-200 text-white scale-[0.93] shadow-[0_0_22px_rgba(34,211,238,0.5)]'
            : 'bg-slate-900/72 border-slate-500/70 text-slate-100'
        }`}
      >
        <ArrowRight style={{ width: `${moveIconSize}px`, height: `${moveIconSize}px` }} />
      </button>
    </div>
  );

  const flipButton = (
    <button
      type="button"
      aria-label={`Switch gravity ${nextDir}`}
      aria-pressed={pressed.flip}
      onPointerDown={(e) => {
        e.preventDefault();
        handleControlDown('flip', e.pointerId, e.currentTarget);
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        handleControlUp('flip', e.pointerId);
      }}
      onPointerCancel={(e) => handleControlUp('flip', e.pointerId)}
      onLostPointerCapture={(e) => handleControlUp('flip', e.pointerId)}
      onContextMenu={(e) => e.preventDefault()}
      style={{ width: `${flipBtnSize}px`, height: `${flipBtnSize}px` }}
      className={`pointer-events-auto touch-control rounded-full border-2 backdrop-blur-sm flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-transform duration-75 ${
        pressed.flip ? 'scale-[0.92]' : ''
      } ${
        hud.canFlip
          ? nextDir === 'up'
            ? pressed.flip
              ? 'bg-violet-500/70 border-white text-white shadow-[0_0_28px_rgba(167,139,250,0.65)]'
              : 'bg-violet-600/48 border-violet-300 text-violet-50 shadow-[0_0_20px_rgba(167,139,250,0.35)]'
            : pressed.flip
            ? 'bg-cyan-500/70 border-white text-white shadow-[0_0_28px_rgba(34,211,238,0.65)]'
            : 'bg-cyan-600/48 border-cyan-300 text-cyan-50 shadow-[0_0_20px_rgba(34,211,238,0.35)]'
          : 'bg-slate-900/68 border-slate-600/70 text-slate-400'
      }`}
    >
      {nextDir === 'up' ? (
        <ArrowUp style={{ width: `${flipIconSize}px`, height: `${flipIconSize}px` }} />
      ) : (
        <ArrowDown style={{ width: `${flipIconSize}px`, height: `${flipIconSize}px` }} />
      )}
      <span className="text-[10px] font-bold tracking-wider uppercase leading-none">
        Flip
      </span>
    </button>
  );

  // 44px touch targets on phones, 36px on larger touch screens; compact 32px desktop buttons tuck inside the top wall
  const topBtnClass = showTouchControls
    ? 'w-11 h-11 md:w-9 md:h-9'
    : 'w-8 h-8';

  return (
    <>
      {/* Minimal top HUD bar anchored edge-to-edge so the arena fills maximum viewport */}
      <div className="fixed top-0 left-0 right-0 z-10 pointer-events-none safe-pt safe-px">
        <div className="w-full flex items-center justify-between gap-2">
          {/* Left: Level + Crystal Counter + Timer + Gravity Readout */}
          <div className="pointer-events-auto flex items-center gap-2 sm:gap-2.5 px-2.5 py-1 rounded-lg bg-[#070d1b]/82 backdrop-blur-sm border border-slate-700/70 text-[11px] sm:text-xs min-h-[32px]">
            <span className="font-display font-bold text-slate-100 whitespace-nowrap">
              L{String(hud.levelId).padStart(2, '0')}
              <span className="hidden md:inline font-medium text-slate-300"> · {hud.levelName}</span>
            </span>

            <span className="text-slate-700" aria-hidden="true">|</span>

            <span className="inline-flex items-center gap-1 font-mono-num font-semibold text-cyan-300 whitespace-nowrap">
              <Diamond className="w-3.5 h-3.5 text-cyan-400" />
              {hud.crystalsCollected}/{hud.totalCrystals}
            </span>

            <span className="hidden sm:inline text-slate-700" aria-hidden="true">|</span>

            <span className="hidden sm:inline font-mono-num text-slate-300 whitespace-nowrap">
              {formatTime(hud.elapsed)}
            </span>

            <span className="text-slate-700" aria-hidden="true">|</span>

            <span
              className="inline-flex items-center gap-0.5 font-mono-num text-[11px] font-semibold text-slate-200 whitespace-nowrap"
              title="Current gravity direction"
            >
              {hud.gravity === 1 ? (
                <ArrowDown className="w-3.5 h-3.5 text-cyan-300" />
              ) : (
                <ArrowUp className="w-3.5 h-3.5 text-violet-300" />
              )}
              {hud.gravity === 1 ? 'DOWN' : 'UP'}
            </span>

            {hud.gravityCharges !== null && hud.maxGravityCharges !== null && (
              <>
                <span className="text-slate-700" aria-hidden="true">|</span>
                <span
                  className={`inline-flex items-center gap-0.5 font-mono-num text-[11px] font-bold whitespace-nowrap ${
                    hud.gravityCharges === 0
                      ? 'text-rose-400'
                      : 'text-emerald-300'
                  }`}
                  title="Remaining gravity flips"
                >
                  <span className="inline-flex items-center gap-[2px] mr-0.5">
                    {Array.from({ length: Math.min(8, hud.maxGravityCharges) }).map((_, i) => (
                      <span
                        key={i}
                        className={`w-1.5 h-3 rounded-[1px] ${
                          i < hud.gravityCharges!
                            ? 'bg-emerald-400'
                            : 'bg-slate-700'
                        }`}
                      />
                    ))}
                  </span>
                  {hud.gravityCharges}/{hud.maxGravityCharges}
                </span>
              </>
            )}

            {hud.checkpointActive && (
              <>
                <span className="text-slate-700" aria-hidden="true">|</span>
                <span
                  className="text-[10px] font-bold tracking-wider uppercase text-emerald-300 whitespace-nowrap"
                  title="Checkpoint active"
                >
                  CP
                </span>
              </>
            )}

            {assistMode && (
              <>
                <span className="text-slate-700" aria-hidden="true">|</span>
                <span
                  className="text-[10px] font-semibold tracking-wider uppercase text-emerald-300 whitespace-nowrap"
                  title="Relaxed hazard timing active"
                >
                  Assist
                </span>
              </>
            )}
          </div>

          {/* Right: Optional Hint (only if rewarded supported), Sound, Quick Restart, Pause (44px phone / 32px desktop) */}
          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            {canWatchHintAd && !visibleHint && onWatchHintAd && (
              <button
                type="button"
                onClick={onWatchHintAd}
                aria-label="Watch ad for hint"
                title="Watch optional ad to show tip"
                className="min-h-[40px] h-10 sm:h-10 px-2.5 inline-flex items-center justify-center rounded-lg bg-amber-500/18 backdrop-blur-sm border border-amber-400/50 text-amber-200 text-xs font-semibold hover:bg-amber-500/28 transition-colors cursor-pointer whitespace-nowrap"
              >
                Hint · Ad
              </button>
            )}
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
              className={`${topBtnClass} inline-flex items-center justify-center rounded-lg bg-[#070d1b]/84 backdrop-blur-sm border border-slate-800/80 text-slate-200 active:scale-95 hover:border-cyan-400/50 transition-all cursor-pointer`}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" /> : <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />}
            </button>
            <button
              type="button"
              onClick={onRestart}
              aria-label="Restart level"
              title="Restart (R)"
              className={`${topBtnClass} inline-flex items-center justify-center rounded-lg bg-[#070d1b]/84 backdrop-blur-sm border border-slate-800/80 text-slate-200 active:scale-95 hover:border-cyan-400/50 transition-all cursor-pointer`}
            >
              <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <button
              type="button"
              onClick={onPause}
              aria-label="Pause game"
              title="Pause (P / Esc)"
              className={`${topBtnClass} inline-flex items-center justify-center rounded-lg bg-[#070d1b]/84 backdrop-blur-sm border border-slate-800/80 text-slate-200 active:scale-95 hover:border-violet-400/50 transition-all cursor-pointer`}
            >
              <Pause className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* Non-blocking auto-retry feedback toast */}
        {retryNotice && (
          <div className="mt-1.5 flex justify-center">
            <div className="px-3 py-1 rounded-md bg-rose-950/90 border border-rose-400/45 text-xs font-medium text-rose-100 backdrop-blur-sm">
              {retryNotice}
            </div>
          </div>
        )}

        {/* Brief sector narrative log on sector openers */}
        {visibleSectorLog && !retryNotice && (
          <div className="pointer-events-auto mt-1.5 flex justify-center">
            <div className="max-w-md flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#070d1b]/90 border border-cyan-500/35 text-xs text-cyan-100 backdrop-blur-sm">
              <span>{visibleSectorLog}</span>
              <button
                type="button"
                onClick={() => setDismissedLog(sectorLog)}
                aria-label="Dismiss sector log"
                className="w-6 h-6 inline-flex items-center justify-center text-slate-400 hover:text-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Contextual recovery hint after repeated failures (3+) */}
        {visibleHint && (
          <div className="pointer-events-auto mt-1.5 flex justify-center">
            <div className="max-w-md flex items-center justify-between gap-2.5 px-3 py-1.5 rounded-lg bg-slate-900/92 border border-amber-400/40 text-xs text-amber-100 backdrop-blur-sm">
              <span>
                <strong className="font-semibold text-amber-300 mr-1.5">Tip:</strong>
                {visibleHint}
              </span>
              <button
                type="button"
                onClick={() => setDismissedHintKey(hintKey)}
                aria-label="Dismiss hint"
                className="w-7 h-7 inline-flex items-center justify-center text-slate-400 hover:text-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Non-blocking rotate-device recommendation on narrow portrait phones */}
        {shouldSuggestRotate && !rotateDismissed && (
          <div className="pointer-events-auto mt-1.5 max-w-xs mx-auto flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-slate-900/92 border border-cyan-500/40 text-xs text-cyan-100 backdrop-blur-sm">
            <span className="inline-flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-cyan-300 rotate-90 shrink-0" />
              Rotate to landscape for the best view
            </span>
            <button
              type="button"
              onClick={() => setRotateDismissed(true)}
              aria-label="Dismiss rotate hint"
              className="w-7 h-7 inline-flex items-center justify-center text-slate-400 hover:text-slate-100 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Bottom two-thumb mobile touch controls */}
      {showTouchControls && (
        <div
          className="fixed bottom-0 left-0 right-0 z-10 pointer-events-none safe-pb safe-px"
          style={{ opacity: controlOpacity }}
        >
          <div
            className={`w-full flex items-end justify-between ${
              isShortLandscape ? 'pb-1' : 'pb-2.5 sm:pb-3.5'
            }`}
          >
            {leftHanded ? (
              <>
                {flipButton}
                {movementGroup}
              </>
            ) : (
              <>
                {movementGroup}
                {flipButton}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
