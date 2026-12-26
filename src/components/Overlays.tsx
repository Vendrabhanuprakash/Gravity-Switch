import { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Diamond,
  Grid,
  Home,
  Play,
  RotateCcw,
  Settings,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getRobotSkin } from '../game/content';
import { HazardCause, LevelResult, TOTAL_LEVELS } from '../game/types';

interface PauseOverlayProps {
  levelId: number;
  levelName: string;
  soundEnabled: boolean;
  onResume: () => void;
  onRestart: () => void;
  onLevels: () => void;
  onSettings: () => void;
  onToggleSound: () => void;
  onMenu: () => void;
}

export function PauseOverlay({
  levelId,
  levelName,
  soundEnabled,
  onResume,
  onRestart,
  onLevels,
  onSettings,
  onToggleSound,
  onMenu,
}: PauseOverlayProps) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-2.5 sm:p-4 safe-pt safe-pb safe-px bg-[#050914]/82 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl bg-[#0c1528]/96 border border-slate-700/80 p-3.5 sm:p-5 space-y-3 shadow-2xl">
        <div className="text-center space-y-0.5">
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-100">Paused</h2>
          <p className="text-xs text-slate-400">
            Level {levelId} · {levelName}
          </p>
        </div>

        <div className="space-y-2">
          <button
            onClick={onResume}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Resume
          </button>

          <button
            onClick={onRestart}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-800 border border-slate-700 text-slate-100 font-medium text-sm hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Restart Level
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={onLevels}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900 border border-slate-700/80 text-slate-200 text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Grid className="w-3.5 h-3.5" />
              Levels
            </button>
            <button
              onClick={onSettings}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900 border border-slate-700/80 text-slate-200 text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              Settings
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={onToggleSound}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900 border border-slate-700/80 text-slate-200 text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {soundEnabled ? 'Sound On' : 'Muted'}
            </button>
            <button
              onClick={onMenu}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900 border border-slate-700/80 text-slate-200 text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              Main Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface CampaignSummary {
  totalStars: number;
  maxStars: number;
  totalCrystals: number;
  maxCrystals: number;
  clearedCount: number;
  totalLevels: number;
  flawlessCount: number;
  completionPct: number;
  totalScore: number;
}

interface LevelCompleteOverlayProps {
  result: LevelResult;
  campaignSummary?: CampaignSummary;
  onNext: () => void;
  onReplay: () => void;
  onLevels: () => void;
}

export function LevelCompleteOverlay({
  result,
  campaignSummary,
  onNext,
  onReplay,
  onLevels,
}: LevelCompleteOverlayProps) {
  const isFinal = result.levelId >= TOTAL_LEVELS;
  const [showBreakdown, setShowBreakdown] = useState(false);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-2.5 sm:p-4 safe-pt safe-pb safe-px bg-[#050914]/82 backdrop-blur-sm">
      <div className="w-full max-w-[490px] sm:max-w-[520px] rounded-2xl bg-[#0c1528]/96 border border-cyan-500/40 p-3.5 sm:p-5 shadow-2xl">
        {/* Header row: compact title + stars */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2.5 border-b border-slate-800/80">
          <div className="min-w-0 text-center sm:text-left">
            <p className="text-[11px] font-semibold tracking-wider uppercase text-emerald-300 leading-tight">
              {isFinal ? 'Escape Shuttle Reached · Complex Cleared' : `Level ${result.levelId} Complete`}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-50 leading-tight truncate">
              {isFinal ? `NOVA-7 Escaped · ${TOTAL_LEVELS} Chambers` : result.levelName}
            </h2>
          </div>

          <div
            className="flex items-center justify-center gap-1.5 shrink-0"
            aria-label={`${result.starsEarned} of 3 stars earned`}
          >
            {[1, 2, 3].map((s) => {
              const earned = s <= result.starsEarned;
              return (
                <Star
                  key={s}
                  className={`w-7 h-7 sm:w-8 sm:h-8 transition-transform ${
                    earned
                      ? 'text-amber-400 fill-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.45)]'
                      : 'text-slate-700'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Compact two-column essential stats grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 py-2.5">
          <div className="rounded-lg bg-slate-950/65 border border-slate-800/80 px-2.5 py-1.5">
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Crystals
            </div>
            <div className="mt-0.5 inline-flex items-center gap-1 font-mono-num text-sm font-bold text-cyan-300">
              <Diamond className="w-3.5 h-3.5 shrink-0" />
              {result.crystalsCollected}/{result.totalCrystals}
            </div>
          </div>

          <div className="rounded-lg bg-slate-950/65 border border-slate-800/80 px-2.5 py-1.5">
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Clear Time
            </div>
            <div className="mt-0.5 font-mono-num text-sm font-bold text-slate-100">
              {result.elapsed.toFixed(1)}s
              {result.isNewBestTime && (
                <span className="ml-1 text-[10px] font-sans font-semibold text-emerald-300">Best</span>
              )}
            </div>
          </div>

          <div className="rounded-lg bg-slate-950/65 border border-slate-800/80 px-2.5 py-1.5">
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Retries
            </div>
            <div
              className={`mt-0.5 font-mono-num text-sm font-bold ${
                result.deathsThisRun === 0 ? 'text-emerald-300' : 'text-slate-200'
              }`}
            >
              {result.deathsThisRun === 0 ? '0 · Flawless' : result.deathsThisRun}
            </div>
          </div>

          <div className="rounded-lg bg-slate-950/65 border border-cyan-500/30 px-2.5 py-1.5">
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Total Score
            </div>
            <div className="mt-0.5 font-mono-num text-sm font-bold text-slate-50">
              {result.score.toLocaleString()}
              {result.isNewBestScore && (
                <span className="ml-1 text-[10px] font-sans font-semibold text-amber-300">New</span>
              )}
            </div>
          </div>
        </div>

        {/* Optional concise status notes (assist / new skin) */}
        {(result.assisted || (result.newlyUnlockedSkins && result.newlyUnlockedSkins.length > 0)) && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 pb-2 text-[11px]">
            {result.assisted && (
              <span className="text-emerald-300 font-medium">
                Assist Mode run (tracked separately)
              </span>
            )}
            {result.newlyUnlockedSkins && result.newlyUnlockedSkins.length > 0 && (
              <span className="text-amber-200 font-medium">
                New skin: {result.newlyUnlockedSkins.map((id) => getRobotSkin(id).name).join(', ')}
              </span>
            )}
          </div>
        )}

        {/* Final campaign summary (Level 20 only, compact single band) */}
        {isFinal && campaignSummary && (
          <div className="mb-2.5 rounded-lg bg-emerald-500/10 border border-emerald-400/35 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
            <span className="font-sans font-semibold text-emerald-300">
              Escaped · {campaignSummary.completionPct}% cleared
            </span>
            <span className="text-slate-200">
              {campaignSummary.totalStars}/{campaignSummary.maxStars}★ · {campaignSummary.totalCrystals}/{campaignSummary.maxCrystals}◆ · {campaignSummary.flawlessCount} flawless · {campaignSummary.totalScore.toLocaleString()} pts
            </span>
          </div>
        )}

        {/* Expandable detailed score breakdown (collapsed by default to prevent overflow) */}
        <div className="mb-2.5">
          <button
            type="button"
            onClick={() => setShowBreakdown((v) => !v)}
            aria-expanded={showBreakdown}
            className="w-full flex items-center justify-between px-2.5 py-1 rounded-md text-[11px] font-medium text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition-colors cursor-pointer"
          >
            <span>
              {result.crystalsCollected < result.totalCrystals
                ? `Score breakdown · ${result.totalCrystals - result.crystalsCollected} crystal missed for 3★`
                : 'Score breakdown · All crystals collected'}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${showBreakdown ? 'rotate-180' : ''}`}
            />
          </button>

          {showBreakdown && (
            <div className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1 rounded-lg bg-slate-950/60 border border-slate-800/80 px-3 py-2 text-[11px] font-mono-num">
              <div className="flex justify-between text-slate-300">
                <span className="font-sans text-slate-400">Base</span>
                <span>+{result.scoreBreakdown.base}</span>
              </div>
              <div className="flex justify-between text-cyan-300">
                <span className="font-sans text-slate-400">Crystals</span>
                <span>+{result.scoreBreakdown.crystals}</span>
              </div>
              <div className="flex justify-between text-emerald-300">
                <span className="font-sans text-slate-400">Speed</span>
                <span>+{result.scoreBreakdown.speed}</span>
              </div>
              <div className="flex justify-between text-emerald-300">
                <span className="font-sans text-slate-400">Flawless</span>
                <span>+{result.scoreBreakdown.noDeath}</span>
              </div>
              <div className="flex justify-between text-amber-300 col-span-2 pt-1 border-t border-slate-800/70">
                <span className="font-sans text-slate-400">All-Crystal Bonus</span>
                <span>+{result.scoreBreakdown.perfect}</span>
              </div>
            </div>
          )}
        </div>

        {/* Action row: Next Level obvious primary CTA + compact Replay & Levels */}
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2">
          {!isFinal ? (
            <button
              type="button"
              autoFocus
              onClick={onNext}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl bg-cyan-400 text-slate-950 font-display font-bold text-sm hover:bg-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.28)] transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              Next Level
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              autoFocus
              onClick={onLevels}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl bg-emerald-400 text-slate-950 font-display font-bold text-sm hover:bg-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.28)] transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              <Grid className="w-4 h-4" />
              All Levels
            </button>
          )}

          <div className="grid grid-cols-2 sm:contents gap-2">
            <button
              type="button"
              onClick={onReplay}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl bg-slate-800 border border-slate-700 text-slate-100 text-xs font-semibold hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Replay
            </button>
            <button
              type="button"
              onClick={onLevels}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl bg-slate-900 border border-slate-700/80 text-slate-200 text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Grid className="w-3.5 h-3.5" />
              Levels
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface GameOverOverlayProps {
  levelId: number;
  levelName: string;
  cause: HazardCause;
  crystalsCollected: number;
  totalCrystals: number;
  onRetry: () => void;
  onLevels: () => void;
  onMenu: () => void;
}

const CAUSE_LABEL: Record<HazardCause, string> = {
  spikes: 'Caught by plasma spikes',
  laser: 'Intercepted by laser barrier',
  crusher: 'Crushed by falling block',
  barrier: 'Hit active energy barrier',
  bounds: 'Lost outside containment',
};

export function GameOverOverlay({
  levelId,
  levelName,
  cause,
  crystalsCollected,
  totalCrystals,
  onRetry,
  onLevels,
  onMenu,
}: GameOverOverlayProps) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-2.5 sm:p-4 safe-pt safe-pb safe-px bg-[#050914]/82 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl bg-[#0c1528]/96 border border-rose-500/35 p-3.5 sm:p-5 space-y-3 shadow-2xl">
        <div className="text-center space-y-0.5">
          <p className="text-xs font-semibold text-rose-300">
            Level {levelId} · {levelName}
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-100">Try Again</h2>
          <p className="text-xs sm:text-sm text-slate-400">{CAUSE_LABEL[cause]}</p>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-slate-300 font-mono-num">
          <Diamond className="w-3.5 h-3.5 text-cyan-400" />
          <span>
            {crystalsCollected} / {totalCrystals} crystals collected
          </span>
        </div>

        <div className="space-y-2">
          <button
            onClick={onRetry}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-cyan-500 text-slate-950 font-semibold text-sm hover:bg-cyan-400 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Retry Now
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={onLevels}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900 border border-slate-700/80 text-slate-200 text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Grid className="w-3.5 h-3.5" />
              Levels
            </button>
            <button
              onClick={onMenu}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-900 border border-slate-700/80 text-slate-200 text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              Main Menu
            </button>
          </div>

          <p className="text-[11px] text-center text-slate-500">
            Press Space or R for instant restart
          </p>
        </div>
      </div>
    </div>
  );
}
