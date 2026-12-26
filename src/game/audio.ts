/**
 * Original procedural Web Audio API sound synthesizer.
 * Zero external audio assets; unlocks safely on first user gesture.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientActive = false;
  private enabled = true;
  private volume = 0.75;
  private lastLandAt = 0;
  private lastStepAt = 0;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume * 0.45;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && this.ambientActive && !this.ambientGain && this.masterGain) {
      this.initAmbientBed(ctx, this.masterGain);
    }
  }

  private initAmbientBed(ctx: AudioContext, out: GainNode): void {
    if (this.ambientGain) return;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;

    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.value = 55;

    const oscB = ctx.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.value = 82.41; // soft fifth drone

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    oscA.start();
    oscB.start();

    this.ambientGain = gain;
    if (this.ambientActive && this.enabled) {
      gain.gain.setTargetAtTime(0.08, ctx.currentTime, 0.35);
    }
  }

  public setAmbientActive(active: boolean): void {
    this.ambientActive = active;
    if (!this.ctx || !this.masterGain) return;
    if (active && this.enabled && !this.ambientGain) {
      this.initAmbientBed(this.ctx, this.masterGain);
      return;
    }
    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(
        active && this.enabled ? 0.08 : 0.0001,
        this.ctx.currentTime,
        0.25
      );
    }
  }

  public suspend(): void {
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  public resume(): void {
    if (this.enabled && this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(enabled ? this.volume * 0.45 : 0, this.ctx.currentTime, 0.02);
    }
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(
        enabled && this.ambientActive ? 0.08 : 0.0001,
        this.ctx.currentTime,
        0.2
      );
    }
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.45, this.ctx.currentTime, 0.02);
    }
  }

  private getOutput(): { ctx: AudioContext; out: GainNode } | null {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return null;
    return { ctx, out: this.masterGain };
  }

  /** Tactile futuristic UI click */
  public playButton(): void {
    const audio = this.getOutput();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.045);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /** Smooth polarity inversion sweep (pitch direction matches UP vs DOWN) */
  public playGravitySwitch(newGravity: 1 | -1): void {
    const audio = this.getOutput();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const goingUp = newGravity === -1;

    // Primary resonant synth sweep
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(goingUp ? 210 : 540, now);
    osc.frequency.exponentialRampToValueAtTime(goingUp ? 680 : 180, now + 0.16);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.36, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.24);

    // Secondary harmonic shimmer
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(goingUp ? 420 : 880, now);
    osc2.frequency.exponentialRampToValueAtTime(goingUp ? 1120 : 320, now + 0.14);

    gain2.gain.setValueAtTime(0.001, now);
    gain2.gain.linearRampToValueAtTime(0.14, now + 0.015);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc2.connect(gain2);
    gain2.connect(out);
    osc2.start(now);
    osc2.stop(now + 0.18);
  }

  /** Soft magnetic boot landing thud */
  public playLand(impactStrength = 0.5): void {
    const audio = this.getOutput();
    if (!audio) return;
    const nowMs = performance.now();
    if (nowMs - this.lastLandAt < 75) return;
    this.lastLandAt = nowMs;

    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const amp = Math.max(0.08, Math.min(0.28, impactStrength * 0.26));

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.075);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  /** Subtle footstep tick */
  public playStep(): void {
    const audio = this.getOutput();
    if (!audio) return;
    const nowMs = performance.now();
    if (nowMs - this.lastStepAt < 185) return;
    this.lastStepAt = nowMs;

    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180 + Math.random() * 40, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.03);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  /** Bright crystalline arpeggio scaled by combo/index */
  public playCrystal(index = 0): void {
    const audio = this.getOutput();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const rootNotes = [587.33, 659.25, 783.99, 880, 1046.5];
    const base = rootNotes[index % rootNotes.length];
    const freqs = [base, base * 1.25, base * 1.5];

    freqs.forEach((f, i) => {
      const start = now + i * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      osc.frequency.exponentialRampToValueAtTime(f * 1.03, start + 0.18);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.24 - i * 0.04, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);

      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  /** Heavy crusher slam */
  public playCrusherSlam(): void {
    const audio = this.getOutput();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.26, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  /** Failure electric zap + descending tone */
  public playFail(): void {
    const audio = this.getOutput();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.36);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.36);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.44);

    // Subtle high electric crackle
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(860, now);
    osc2.frequency.setValueAtTime(420, now + 0.05);
    osc2.frequency.setValueAtTime(190, now + 0.11);

    gain2.gain.setValueAtTime(0.001, now);
    gain2.gain.linearRampToValueAtTime(0.11, now + 0.01);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc2.connect(gain2);
    gain2.connect(out);
    osc2.start(now);
    osc2.stop(now + 0.2);
  }

  /** Uplifting portal victory chord fanfare */
  public playVictory(): void {
    const audio = this.getOutput();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const melody = [523.25, 659.25, 783.99, 1046.5];
    melody.forEach((freq, idx) => {
      const start = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === melody.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.28, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + (idx === melody.length - 1 ? 0.65 : 0.34));

      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + (idx === melody.length - 1 ? 0.68 : 0.36));
    });
  }

  /** Subtle error/locked feedback */
  public playDenied(): void {
    const audio = this.getOutput();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.setValueAtTime(145, now + 0.06);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 500;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** Warm rising energy refill tone */
  public playRecharge(): void {
    const audio = this.getOutput();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.18);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  /** Short muted low pulse when flipping with 0 battery charges */
  public playEmptyCharge(): void {
    const audio = this.getOutput();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    [0, 0.08].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, now + offset);
      osc.frequency.exponentialRampToValueAtTime(110, now + offset + 0.055);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.18, now + offset + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.065);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + offset);
      osc.stop(now + offset + 0.07);
    });
  }

  /** Crisp mechanical relay tone when a pressure switch toggles a door */
  public playSwitchToggle(active: boolean): void {
    const audio = this.getOutput();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(active ? 320 : 480, now);
    osc.frequency.exponentialRampToValueAtTime(active ? 640 : 280, now + 0.09);
    gain.gain.setValueAtTime(0.001, now + 0.002);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  /** Heavy muffled crate impact */
  public playCrateLand(): void {
    const audio = this.getOutput();
    if (!audio) return;
    const nowMs = performance.now();
    if (nowMs - this.lastLandAt < 90) return;
    this.lastLandAt = nowMs;

    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(112, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /** Quantum portal phase warp shimmer */
  public playPortal(): void {
    const audio = this.getOutput();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    [0, 0.05].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 280 : 620, now + offset);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 940 : 1280, now + offset + 0.16);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.22 - idx * 0.06, now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.22);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + offset);
      osc.stop(now + offset + 0.24);
    });
  }

  /** Subtle reassuring checkpoint activation chime */
  public playCheckpoint(): void {
    const audio = this.getOutput();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    [440, 659.25].forEach((f, idx) => {
      const start = now + idx * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.2, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.26);
      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.28);
    });
  }
}

export const soundEngine = new SoundEngine();
