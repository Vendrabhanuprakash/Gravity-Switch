import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Diamond,
  Lock,
  Play,
  Star,
} from 'lucide-react';
import {
  CHAPTER_META,
  getChapterForLevel,
  getDailyChallengeInfo,
} from '../game/content';
import { LEVELS } from '../game/levels';
import { SaveData } from '../game/types';

interface LevelSelectScreenProps {
  save: SaveData;
  onSelectLevel: (levelId: number) => void;
  onBack: () => void;
  onDenied: () => void;
}

export function LevelSelectScreen({
  save,
  onSelectLevel,
  onBack,
  onDenied,
}: LevelSelectScreenProps) {
  const nextChapter = getChapterForLevel(save.unlockedLevel);
  const [selectedChapter, setSelectedChapter] = useState<number>(nextChapter.index);

  const chapterMeta = CHAPTER_META.find((c) => c.index === selectedChapter) ?? CHAPTER_META[0];

  const chapterLevels = useMemo(
    () => LEVELS.filter((l) => l.id >= chapterMeta.minLevel && l.id <= chapterMeta.maxLevel),
    [chapterMeta.minLevel, chapterMeta.maxLevel]
  );

  const totalStars = Object.values(save.levels).reduce((sum, p) => sum + p.stars, 0);
  const totalCrystals = Object.values(save.levels).reduce((sum, p) => sum + p.bestCrystals, 0);
  const maxCrystals = useMemo(() => LEVELS.reduce((sum, l) => sum + l.crystals.length, 0), []);
  const clearedTotal = Object.values(save.levels).filter(
    (p) => p.completed || p.assistedCompleted
  ).length;
  const flawlessTotal = Object.values(save.levels).filter((p) => p.flawless).length;
  const completionPct = Math.round((clearedTotal / LEVELS.length) * 100);
  const daily = useMemo(() => getDailyChallengeInfo(new Date(), LEVELS.length), []);
  const dailyLevel = LEVELS[daily.levelId - 1] ?? LEVELS[0];
  const dailyUnlocked = daily.levelId <= save.unlockedLevel;

  const chapterStats = useMemo(() => {
    return CHAPTER_META.map((ch) => {
      const levels = LEVELS.filter((l) => l.id >= ch.minLevel && l.id <= ch.maxLevel);
      let cleared = 0;
      let stars = 0;
      let crystals = 0;
      const maxChCrystals = levels.reduce((sum, l) => sum + l.crystals.length, 0);
      for (const lvl of levels) {
        const p = save.levels[lvl.id];
        if (p?.completed || p?.assistedCompleted) cleared += 1;
        stars += p?.stars ?? 0;
        crystals += p?.bestCrystals ?? 0;
      }
      const unlocked = ch.minLevel <= save.unlockedLevel;
      return {
        ...ch,
        cleared,
        total: levels.length,
        stars,
        maxStars: levels.length * 3,
        crystals,
        maxChCrystals,
        unlocked,
      };
    });
  }, [save.levels, save.unlockedLevel]);

  return (
    <div className="fixed inset-0 z-20 flex flex-col bg-[#070d1b]/95 backdrop-blur-md safe-pt safe-pb safe-px">
      {/* Header */}
      <div className="w-full max-w-6xl mx-auto flex items-center justify-between gap-2.5 py-2 border-b border-slate-800/80 shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900/90 border border-slate-700/80 text-slate-200 text-xs sm:text-sm font-medium hover:bg-slate-800 hover:border-cyan-500/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <div className="min-w-0 text-center">
          <h2 className="font-display text-base sm:text-xl font-bold tracking-tight text-slate-100 leading-tight truncate">
            Helix Complex · Campaign Map
          </h2>
          <div className="text-[11px] text-slate-400 font-mono-num hidden sm:block">
            {clearedTotal}/{LEVELS.length} cleared ({completionPct}%)
            {flawlessTotal > 0 ? ` · ${flawlessTotal} flawless` : ''}
            {` · Score ${save.totalScore.toLocaleString()}`}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm text-slate-300 font-mono-num whitespace-nowrap shrink-0">
          <span className="inline-flex items-center gap-1">
            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            {totalStars}/{LEVELS.length * 3}
          </span>
          <span className="text-slate-600 hidden sm:inline" aria-hidden="true">·</span>
          <span className="hidden sm:inline-flex items-center gap-1">
            <Diamond className="w-3.5 h-3.5 text-cyan-400" />
            {totalCrystals}/{maxCrystals}
          </span>
        </div>
      </div>

      {/* Quick Action Bar: Continue + Daily + Overall Progress */}
      <div className="w-full max-w-6xl mx-auto flex items-center justify-between flex-wrap gap-2 py-2 shrink-0">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => onSelectLevel(save.unlockedLevel)}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-400 text-slate-950 font-display font-bold text-xs hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Continue L{String(save.unlockedLevel).padStart(2, '0')}
          </button>

          <button
            type="button"
            onClick={() => onSelectLevel(daily.levelId)}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/15 border border-violet-400/45 text-violet-200 text-xs font-semibold hover:bg-violet-500/25 transition-colors cursor-pointer whitespace-nowrap"
            title={`Daily Room (${daily.dateKey}): L${String(daily.levelId).padStart(2, '0')} ${dailyLevel.name}`}
          >
            <Calendar className="w-3.5 h-3.5" />
            Daily: L{String(daily.levelId).padStart(2, '0')}
            {!dailyUnlocked ? ' (Practice)' : ''}
          </button>
        </div>

        <div className="flex items-center gap-2 min-w-[160px] flex-1 max-w-xs">
          <div className="h-2 flex-1 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 via-teal-400 to-violet-400 transition-all"
              style={{ width: `${Math.max(2, completionPct)}%` }}
            />
          </div>
          <span className="text-[11px] font-mono-num text-slate-300 whitespace-nowrap">
            {completionPct}%
          </span>
        </div>
      </div>

      {/* Scrollable Campaign Body: 10 Chapter Cards + Selected Chapter 10-Level Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto game-scroll menu-scroll pb-6">
        <div className="w-full max-w-6xl mx-auto space-y-3">
          {/* 10 Chapter Selector Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {chapterStats.map((ch) => {
              const isSelected = ch.index === selectedChapter;
              const isNext = ch.index === nextChapter.index;
              return (
                <button
                  key={ch.key}
                  type="button"
                  onClick={() => setSelectedChapter(ch.index)}
                  style={{
                    borderColor: isSelected ? ch.accent : undefined,
                  }}
                  className={`relative flex flex-col justify-between p-2.5 rounded-xl border text-left transition-all cursor-pointer min-h-[76px] ${
                    isSelected
                      ? 'bg-slate-800/95 shadow-lg'
                      : ch.unlocked
                      ? 'bg-slate-900/80 border-slate-800 hover:border-slate-600'
                      : 'bg-slate-950/60 border-slate-800/60 opacity-65 hover:opacity-90'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="text-[10px] font-bold tracking-wider uppercase"
                      style={{ color: ch.accent }}
                    >
                      Ch {ch.roman}
                    </span>
                    {!ch.unlocked ? (
                      <Lock className="w-3 h-3 text-slate-500" />
                    ) : ch.cleared === ch.total ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : isNext ? (
                      <span className="text-[9px] font-bold uppercase tracking-wider text-cyan-300">
                        Next
                      </span>
                    ) : null}
                  </div>

                  <div className="text-xs font-bold text-slate-100 truncate mt-0.5">
                    {ch.shortName}
                  </div>

                  <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-400 mt-1">
                    <span>{ch.cleared}/{ch.total}</span>
                    <span className="inline-flex items-center gap-0.5">
                      <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400" />
                      {ch.stars}/{ch.maxStars}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Chapter Detail Banner */}
          <div
            className="rounded-xl bg-slate-900/85 border border-slate-800 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
            style={{ borderLeftWidth: '4px', borderLeftColor: chapterMeta.accent }}
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{ color: chapterMeta.accent }}
                >
                  Chapter {chapterMeta.roman}
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="font-display text-sm sm:text-base font-bold text-slate-100">
                  {chapterMeta.name}
                </span>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                  {chapterMeta.mechanicTag}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">{chapterMeta.summary}</p>
            </div>
            <div className="text-xs font-mono-num text-slate-300 whitespace-nowrap shrink-0">
              Levels {chapterMeta.minLevel}–{chapterMeta.maxLevel}
            </div>
          </div>

          {/* Selected Chapter 10-Level Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {chapterLevels.map((lvl) => {
              const unlocked = lvl.id <= save.unlockedLevel;
              const prog = save.levels[lvl.id];
              const stars = prog?.stars ?? 0;
              const bestCrystals = prog?.bestCrystals ?? 0;

              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => {
                    if (unlocked) {
                      onSelectLevel(lvl.id);
                    } else {
                      onDenied();
                    }
                  }}
                  aria-label={
                    unlocked
                      ? `Level ${lvl.id}: ${lvl.name}, ${stars} stars`
                      : `Level ${lvl.id}: Locked`
                  }
                  className={`group relative flex flex-col justify-between p-3 rounded-xl border text-left transition-all min-h-[112px] ${
                    unlocked
                      ? prog?.completed
                        ? 'bg-slate-900/90 border-cyan-500/40 hover:border-cyan-400 hover:bg-slate-800/90 cursor-pointer'
                        : 'bg-slate-900/85 border-slate-700/80 hover:border-violet-400 hover:bg-slate-800/90 cursor-pointer'
                      : 'bg-slate-950/60 border-slate-800/60 opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-display text-xl font-bold leading-none font-mono-num text-slate-100">
                      {String(lvl.id).padStart(2, '0')}
                    </span>
                    {!unlocked ? (
                      <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    ) : (
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= stars
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-1.5 min-w-0">
                    <div className="text-xs sm:text-sm font-semibold text-slate-100 truncate">
                      {lvl.name}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1 font-mono-num">
                      <span className="inline-flex items-center gap-1">
                        <Diamond className="w-3 h-3 text-cyan-400/90" />
                        {bestCrystals}/{lvl.crystals.length}
                      </span>
                      {prog?.bestScore ? (
                        <span className={prog.flawless ? 'text-emerald-300' : 'text-slate-300'}>
                          {prog.bestScore}
                        </span>
                      ) : prog?.assistedCompleted ? (
                        <span className="inline-flex items-center gap-0.5 text-emerald-300 font-sans font-medium">
                          <Check className="w-3 h-3" />
                          Assist
                        </span>
                      ) : (
                        <span>{unlocked ? (lvl.id === 100 ? 'Finale' : 'Ready') : 'Locked'}</span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
