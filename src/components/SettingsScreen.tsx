import { useState } from 'react';
import { ArrowLeft, Check, Lock, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { ROBOT_SKINS, RobotSkinId } from '../game/content';
import { supportsVibration } from '../game/mobile';
import { ControlSize, GameSettings, TouchControlMode } from '../game/types';
import { RobotLogo } from './RobotLogo';

interface SettingsScreenProps {
  settings: GameSettings;
  selectedSkin: RobotSkinId;
  unlockedSkins: RobotSkinId[];
  adapterLabel: string;
  isPersistent: boolean;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onSelectSkin: (skinId: RobotSkinId) => void;
  onResetProgress: () => void;
  onOpenEditor?: () => void;
  onBack: () => void;
}

const TOUCH_MODES: Array<{ id: TouchControlMode; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'always', label: 'Always' },
  { id: 'hidden', label: 'Hidden' },
];

const CONTROL_SIZES: Array<{ id: ControlSize; label: string }> = [
  { id: 'compact', label: 'Compact' },
  { id: 'standard', label: 'Standard' },
  { id: 'large', label: 'Large' },
];

export function SettingsScreen({
  settings,
  selectedSkin,
  unlockedSkins,
  adapterLabel,
  isPersistent,
  onUpdate,
  onSelectSkin,
  onResetProgress,
  onOpenEditor,
  onBack,
}: SettingsScreenProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const vibrationSupported = supportsVibration();

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#070d1b]/94 backdrop-blur-md safe-pt safe-pb safe-px">
      <div className="w-full max-w-xl mx-auto flex items-center justify-between gap-4 py-2.5 border-b border-slate-800/80">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900/90 border border-slate-700/80 text-slate-200 text-sm font-medium hover:bg-slate-800 hover:border-cyan-500/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <h2 className="font-display text-xl font-bold text-slate-100">Settings</h2>
        <div className="w-20" aria-hidden="true" />
      </div>

      <div className="flex-1 overflow-y-auto game-scroll menu-scroll py-4">
        <div className="w-full max-w-xl mx-auto space-y-6 pb-4">
          {/* Audio section */}
          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-cyan-300">Audio</h3>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-800/70">
              <div>
                <div className="text-sm font-medium text-slate-100">Sound Effects</div>
                <div className="text-xs text-slate-400">Synthesized Web Audio effects</div>
              </div>
              <button
                onClick={() => onUpdate({ soundEnabled: !settings.soundEnabled })}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  settings.soundEnabled
                    ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {settings.soundEnabled ? (
                  <>
                    <Volume2 className="w-4 h-4" /> On
                  </>
                ) : (
                  <>
                    <VolumeX className="w-4 h-4" /> Muted
                  </>
                )}
              </button>
            </div>

            <div className="space-y-2 py-1">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Effects Volume</span>
                <span className="font-mono-num">{Math.round(settings.volume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(settings.volume * 100)}
                onChange={(e) => onUpdate({ volume: Number(e.target.value) / 100 })}
                aria-label="Effects volume"
                className="w-full accent-cyan-400 h-2 bg-slate-800 rounded-lg cursor-pointer"
              />
            </div>
          </section>

          {/* Controls & Visuals section */}
          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-violet-300">Controls & Display</h3>

            <div className="flex items-center justify-between flex-wrap gap-3 py-2 border-b border-slate-800/70">
              <div>
                <div className="text-sm font-medium text-slate-100">Touch Controls</div>
                <div className="text-xs text-slate-400">On-screen buttons for mobile play</div>
              </div>
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
                {TOUCH_MODES.map((m) => (
                  <button
                    type="button"
                    key={m.id}
                    onClick={() => onUpdate({ touchControls: m.id })}
                    className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      settings.touchControls === m.id
                        ? 'bg-violet-500/25 text-violet-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between flex-wrap gap-3 py-2 border-b border-slate-800/70">
              <div>
                <div className="text-sm font-medium text-slate-100">Control Size</div>
                <div className="text-xs text-slate-400">Thumb button size on screen</div>
              </div>
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">
                {CONTROL_SIZES.map((sz) => (
                  <button
                    type="button"
                    key={sz.id}
                    onClick={() => onUpdate({ controlSize: sz.id })}
                    className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      settings.controlSize === sz.id
                        ? 'bg-cyan-500/25 text-cyan-100'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sz.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 py-2 border-b border-slate-800/70">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Control Opacity</span>
                <span className="font-mono-num">{Math.round(settings.controlOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={40}
                max={100}
                step={5}
                value={Math.round(settings.controlOpacity * 100)}
                onChange={(e) => onUpdate({ controlOpacity: Number(e.target.value) / 100 })}
                aria-label="Touch control opacity"
                className="w-full accent-violet-400 h-2 bg-slate-800 rounded-lg cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-800/70">
              <div>
                <div className="text-sm font-medium text-slate-100">Left-Handed Layout</div>
                <div className="text-xs text-slate-400">Put Flip Gravity on the left thumb</div>
              </div>
              <button
                type="button"
                onClick={() => onUpdate({ leftHanded: !settings.leftHanded })}
                className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  settings.leftHanded
                    ? 'bg-violet-500/20 border-violet-400/50 text-violet-100'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {settings.leftHanded ? 'Swapped' : 'Standard'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-800/70">
              <div>
                <div className="text-sm font-medium text-slate-100">Vibration Feedback</div>
                <div className="text-xs text-slate-400">
                  {vibrationSupported
                    ? 'Subtle haptics on flips and hits'
                    : 'Not supported on this browser'}
                </div>
              </div>
              <button
                type="button"
                disabled={!vibrationSupported}
                onClick={() => onUpdate({ vibrationEnabled: !settings.vibrationEnabled })}
                className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  !vibrationSupported
                    ? 'bg-slate-900/50 border-slate-800 text-slate-500 cursor-not-allowed'
                    : settings.vibrationEnabled
                    ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200 cursor-pointer'
                    : 'bg-slate-900 border-slate-700 text-slate-400 cursor-pointer'
                }`}
              >
                {!vibrationSupported ? 'Unavailable' : settings.vibrationEnabled ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-800/70">
              <div>
                <div className="text-sm font-medium text-slate-100">Screen Shake</div>
                <div className="text-xs text-slate-400">Subtle camera shake on impacts</div>
              </div>
              <button
                onClick={() => onUpdate({ screenShake: !settings.screenShake })}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  settings.screenShake
                    ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {settings.screenShake ? 'Enabled' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-800/70">
              <div>
                <div className="text-sm font-medium text-slate-100">Instant Auto-Retry</div>
                <div className="text-xs text-slate-400">Respawn automatically in ~0.36s after a hit</div>
              </div>
              <button
                onClick={() => onUpdate({ autoRetry: !settings.autoRetry })}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  settings.autoRetry
                    ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {settings.autoRetry ? 'On' : 'Manual'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-800/70">
              <div>
                <div className="text-sm font-medium text-slate-100">In-Game Hints</div>
                <div className="text-xs text-slate-400">Show subtle tip markers in early rooms</div>
              </div>
              <button
                onClick={() => onUpdate({ showHints: !settings.showHints })}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  settings.showHints
                    ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {settings.showHints ? 'Shown' : 'Hidden'}
              </button>
            </div>
          </section>

          {/* Accessibility & Assist section */}
          <section className="space-y-4">
            <h3 className="text-sm font-semibold text-emerald-300">Accessibility & Assist</h3>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-800/70">
              <div>
                <div className="text-sm font-medium text-slate-100">Reduced Motion</div>
                <div className="text-xs text-slate-400">Calms pulses, particles, and screen shake</div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdate({
                    reducedMotion: !settings.reducedMotion,
                    screenShake: settings.reducedMotion ? settings.screenShake : false,
                  })
                }
                className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  settings.reducedMotion
                    ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {settings.reducedMotion ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-slate-800/70">
              <div>
                <div className="text-sm font-medium text-slate-100">Relaxed Timing (Assist)</div>
                <div className="text-xs text-slate-400">
                  Slows moving hazards & beams to 78% speed. Progress unlocks normally; records are tracked separately from standard bests.
                </div>
              </div>
              <button
                type="button"
                onClick={() => onUpdate({ assistMode: !settings.assistMode })}
                className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  settings.assistMode
                    ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {settings.assistMode ? 'On' : 'Standard'}
              </button>
            </div>
          </section>

          {/* Milestone Cosmetic Robot Skins */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-amber-300">Robot Skins</h3>
            <p className="text-xs text-slate-400">
              Cosmetic shells unlocked by clearing levels, collecting crystals, and earning stars.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {ROBOT_SKINS.map((skin) => {
                const isUnlocked = unlockedSkins.includes(skin.id);
                const isSelected = selectedSkin === skin.id;
                return (
                  <button
                    key={skin.id}
                    type="button"
                    disabled={!isUnlocked}
                    onClick={() => isUnlocked && onSelectSkin(skin.id)}
                    aria-pressed={isSelected}
                    className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
                      isSelected
                        ? 'bg-cyan-500/12 border-cyan-400/70 text-slate-100 cursor-pointer'
                        : isUnlocked
                        ? 'bg-slate-900/85 border-slate-700/80 hover:border-cyan-500/50 text-slate-200 cursor-pointer'
                        : 'bg-slate-950/60 border-slate-800/70 text-slate-500 opacity-65 cursor-not-allowed'
                    }`}
                  >
                    <div className="shrink-0">
                      <RobotLogo size={38} skin={skin.id} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold truncate">{skin.name}</span>
                        {isSelected ? (
                          <Check className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                        ) : !isUnlocked ? (
                          <Lock className="w-3 h-3 text-slate-500 shrink-0" />
                        ) : null}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {isUnlocked ? (isSelected ? 'Equipped' : 'Tap to equip') : skin.unlockLabel}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Save Adapter Info & Reset */}
          <section className="space-y-3 pt-1">
            <h3 className="text-sm font-semibold text-slate-300">Progress Storage</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Active adapter: <span className="text-slate-200 font-medium">{adapterLabel}</span>.{' '}
              {isPersistent
                ? 'Progress syncs via the registered platform bridge.'
                : 'Progress is kept in memory for this session only and does not write to browser localStorage.'}
            </p>

            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 border border-rose-500/35 text-rose-300 text-xs font-semibold hover:bg-rose-950/50 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Session Progress
              </button>
            ) : (
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-xs text-rose-300">Clear all unlocked levels & scores?</span>
                <button
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500 transition-colors cursor-pointer"
                >
                  Confirm Reset
                </button>
                <button
                  onClick={() => setConfirmReset(false)}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-medium hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </section>

          {onOpenEditor && (
            <section className="space-y-2 pt-2 border-t border-slate-800/80">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-300">Developer Tools</h3>
                  <p className="text-xs text-slate-400">Open the JSON chamber editor and play-test custom layouts.</p>
                </div>
                <button
                  type="button"
                  onClick={onOpenEditor}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-cyan-300 text-xs font-semibold hover:border-cyan-400/60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Chamber Editor
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
