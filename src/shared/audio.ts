import { loadSaveState, setMutedPreference } from './storage';

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean;
  private gestureHooked = false;

  constructor() {
    this.muted = loadSaveState().muted;
    this.hookGlobalUnlock();
  }

  private hookGlobalUnlock(): void {
    if (typeof window === 'undefined' || this.gestureHooked) return;
    this.gestureHooked = true;

    const onFirstGesture = () => {
      if (!this.muted) {
        this.unlock();
      }
      if (this.ctx && this.ctx.state === 'running') {
        window.removeEventListener('pointerdown', onFirstGesture, true);
        window.removeEventListener('touchstart', onFirstGesture, true);
        window.removeEventListener('keydown', onFirstGesture, true);
      }
    };

    window.addEventListener('pointerdown', onFirstGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener('touchstart', onFirstGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener('keydown', onFirstGesture, {
      capture: true,
      passive: true,
    });

    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      } else if (!document.hidden && !this.muted && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    });
  }

  private getOrCreateContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    setMutedPreference(muted);
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setValueAtTime(muted ? 0 : 1, this.ctx.currentTime);
      if (muted && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      } else if (!muted && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.unlock();
      this.click();
    }
    return this.muted;
  }

  public unlock(): void {
    if (this.muted) return;
    const ctx = this.getOrCreateContext();
    if (!ctx) return;

    if (this.masterGain) {
      this.masterGain.gain.setValueAtTime(1, ctx.currentTime);
    }

    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    // Play a 1-sample silent buffer to unlock iOS/Android Safari Web Audio hardware
    try {
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    } catch {
      // Ignore if buffer playback is not needed/permitted
    }
  }

  private scheduleTone(
    ctx: AudioContext,
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec: number,
  ): void {
    if (this.muted || !this.masterGain) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, freqEnd),
        now + durationSec,
      );
    }

    const attack = Math.min(0.008, durationSec * 0.25);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };

    osc.start(now);
    osc.stop(now + durationSec + 0.015);
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType = 'square',
    volume = 0.08,
    delaySec = 0,
  ): void {
    if (this.muted) return;
    const ctx = this.getOrCreateContext();
    if (!ctx) return;

    if (ctx.state === 'running') {
      this.scheduleTone(
        ctx,
        freqStart,
        freqEnd,
        durationSec,
        type,
        volume,
        delaySec,
      );
      return;
    }

    // Resume first so scheduled timestamps use live currentTime instead of frozen 0
    void ctx
      .resume()
      .then(() => {
        if (!this.muted && ctx.state === 'running') {
          this.scheduleTone(
            ctx,
            freqStart,
            freqEnd,
            durationSec,
            type,
            volume,
            delaySec,
          );
        }
      })
      .catch(() => {});
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.4);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playNoise(
    durationSec: number,
    filterFreq: number,
    filterType: BiquadFilterType = 'bandpass',
    volume = 0.05,
    delaySec = 0,
  ): void {
    if (this.muted) return;
    const ctx = this.getOrCreateContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;

    const now = ctx.currentTime + delaySec;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.006, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };

    src.start(now);
    src.stop(now + durationSec + 0.015);
  }

  public click(): void {
    this.playTone(540, 720, 0.045, 'square', 0.05);
  }

  public jump(): void {
    this.playTone(280, 620, 0.12, 'square', 0.065);
  }

  public land(): void {
    this.playTone(140, 75, 0.05, 'triangle', 0.06);
  }

  public kafal(): void {
    this.playTone(784, 784, 0.055, 'square', 0.06, 0);
    this.playTone(1046.5, 1174.6, 0.09, 'square', 0.065, 0.05);
  }

  public goldenKafal(): void {
    const notes = [659.25, 783.99, 987.77, 1318.51];
    notes.forEach((freq, i) => {
      this.playTone(freq, freq, 0.08, 'square', 0.06, i * 0.048);
    });
  }

  public milestone(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.playTone(freq, freq, 0.09, 'triangle', 0.08, i * 0.065);
    });
  }

  public start(): void {
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((freq, i) => {
      this.playTone(freq, freq, 0.075, 'square', 0.06, i * 0.055);
    });
  }

  public hurt(): void {
    this.playTone(220, 65, 0.22, 'sawtooth', 0.09, 0);
    this.playTone(150, 50, 0.24, 'square', 0.06, 0.03);
  }

  public gameOver(delayOffsetSec = 0): void {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((freq, i) => {
      this.playTone(
        freq,
        freq * 0.96,
        0.14,
        'triangle',
        0.08,
        delayOffsetSec + i * 0.12,
      );
    });
  }

  public carve(): void {
    this.playTone(210, 150, 0.045, 'triangle', 0.032);
  }

  public gate(): void {
    this.playTone(587.33, 587.33, 0.055, 'square', 0.055, 0);
    this.playTone(880.0, 987.77, 0.08, 'square', 0.06, 0.05);
  }

  public chaiBoost(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, i) => {
      this.playTone(freq, freq * 1.02, 0.075, 'triangle', 0.07, i * 0.045);
    });
  }

  public rampLaunch(): void {
    this.playTone(240, 740, 0.16, 'triangle', 0.075);
  }

  public snowCrash(): void {
    this.playTone(170, 52, 0.2, 'sawtooth', 0.085, 0);
    this.playTone(110, 42, 0.24, 'triangle', 0.08, 0.02);
  }

  public hop(): void {
    this.playTone(330, 580, 0.085, 'triangle', 0.065);
  }

  public springBounce(): void {
    this.playTone(440, 880, 0.14, 'square', 0.055, 0);
    this.playTone(659.25, 1174.66, 0.16, 'triangle', 0.06, 0.05);
  }

  public crumble(): void {
    this.playTone(190, 95, 0.09, 'sawtooth', 0.06, 0);
    this.playTone(130, 65, 0.08, 'square', 0.045, 0.04);
  }

  public garlandBoost(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((freq, i) => {
      this.playTone(freq, freq * 1.04, 0.08, 'square', 0.055, i * 0.04);
    });
  }

  public eagleWhoosh(): void {
    this.playTone(520, 220, 0.12, 'triangle', 0.075, 0);
    this.playTone(392, 740, 0.1, 'square', 0.055, 0.05);
  }

  public paddleBounce(): void {
    this.playTone(260, 340, 0.05, 'triangle', 0.07);
  }

  public brickTap(pitchOffset = 0): void {
    const base = 440 + pitchOffset * 35;
    this.playTone(base, base * 1.12, 0.055, 'square', 0.05);
  }

  public ghantiChime(): void {
    this.playTone(1046.5, 1046.5, 0.14, 'triangle', 0.08, 0);
    this.playTone(1567.98, 1567.98, 0.18, 'triangle', 0.055, 0.03);
  }

  public multiballSplit(): void {
    const notes = [587.33, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.playTone(freq, freq * 1.04, 0.075, 'square', 0.055, i * 0.04);
    });
  }

  public powerUp(): void {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, i) => {
      this.playTone(freq, freq, 0.07, 'triangle', 0.065, i * 0.042);
    });
  }

  public waveClear(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, i) => {
      this.playTone(freq, freq, 0.11, 'square', 0.055, i * 0.065);
    });
  }

  public footstepKhet(): void {
    this.playTone(135, 85, 0.035, 'triangle', 0.035);
    this.playNoise(0.03, 900, 'lowpass', 0.025);
  }

  public footstepSnow(): void {
    this.playNoise(0.065, 2200, 'bandpass', 0.048);
  }

  public footstepWater(): void {
    this.playNoise(0.075, 1400, 'bandpass', 0.045);
    this.playTone(340, 560, 0.055, 'sine', 0.032, 0.01);
  }

  public footstepBush(): void {
    this.playNoise(0.085, 3100, 'highpass', 0.045);
  }

  public twigSnap(): void {
    this.playNoise(0.07, 1800, 'bandpass', 0.07);
    this.playTone(210, 90, 0.065, 'square', 0.055);
  }

  public springVault(): void {
    this.playTone(290, 720, 0.14, 'triangle', 0.07);
  }

  public heartbeat(): void {
    this.playTone(72, 46, 0.09, 'sine', 0.09, 0);
    this.playTone(68, 42, 0.11, 'sine', 0.075, 0.11);
  }

  public predatorGrowl(kind: 'bagh' | 'reekh' | 'masad'): void {
    if (kind === 'bagh') {
      this.playTone(150, 78, 0.22, 'sawtooth', 0.075, 0);
      this.playNoise(0.18, 850, 'bandpass', 0.05, 0.02);
    } else if (kind === 'reekh') {
      this.playTone(95, 52, 0.28, 'sawtooth', 0.09, 0);
      this.playTone(115, 62, 0.22, 'square', 0.05, 0.04);
    } else {
      // Eerie warbling wind-howl + descending Pahadi ghost chime
      this.playNoise(0.42, 620, 'bandpass', 0.065, 0);
      this.playTone(310, 215, 0.26, 'sine', 0.055, 0);
      this.playTone(215, 255, 0.16, 'sine', 0.045, 0.24);
      this.playTone(740, 523.25, 0.22, 'triangle', 0.04, 0.08);
    }
  }

  public ghostClaim(): void {
    this.playNoise(0.48, 920, 'bandpass', 0.08, 0);
    this.playTone(493.88, 246.94, 0.36, 'sine', 0.075, 0);
    this.playTone(659.25, 311.13, 0.34, 'triangle', 0.055, 0.08);
  }

  public slashImpact(): void {
    this.playNoise(0.14, 2400, 'highpass', 0.095, 0);
    this.playTone(260, 58, 0.22, 'sawtooth', 0.095, 0);
    this.playNoise(0.18, 1200, 'bandpass', 0.08, 0.1);
  }

  public didaShout(kind: 'hat' | 'aee' | 'chappal' = 'hat'): void {
    if (kind === 'hat') {
      // Crisp shouted "HAT!" puff
      this.playNoise(0.06, 1750, 'bandpass', 0.065, 0);
      this.playTone(390, 270, 0.085, 'triangle', 0.075, 0.008);
      this.playTone(580, 420, 0.065, 'square', 0.035, 0.012);
    } else if (kind === 'aee') {
      // Rising/falling Pahadi "AEE!" call
      this.playNoise(0.055, 1450, 'bandpass', 0.05, 0);
      this.playTone(310, 520, 0.07, 'triangle', 0.07, 0);
      this.playTone(520, 440, 0.08, 'triangle', 0.055, 0.06);
    } else {
      // Energetic chappal battle shout
      this.playNoise(0.075, 1900, 'bandpass', 0.07, 0);
      this.playTone(420, 660, 0.1, 'square', 0.06, 0);
      this.playTone(540, 780, 0.11, 'triangle', 0.065, 0.03);
    }
  }

  public pebbleToss(): void {
    this.playTone(420, 760, 0.055, 'triangle', 0.045, 0);
    this.playNoise(0.04, 2400, 'bandpass', 0.03, 0);
  }

  public pebbleHit(): void {
    this.playTone(880, 1240, 0.045, 'square', 0.055, 0);
    this.playTone(310, 190, 0.05, 'triangle', 0.05, 0.015);
  }

  public cowMoo(): void {
    this.playTone(145, 118, 0.18, 'sawtooth', 0.055, 0);
    this.playTone(118, 132, 0.14, 'triangle', 0.06, 0.14);
    this.playTone(132, 98, 0.16, 'sawtooth', 0.045, 0.26);
  }

  public monkeyScreech(): void {
    this.playTone(690, 1080, 0.06, 'square', 0.045, 0);
    this.playTone(960, 640, 0.065, 'square', 0.045, 0.055);
    this.playTone(760, 1180, 0.07, 'triangle', 0.05, 0.11);
  }

  public boarGrunt(): void {
    this.playTone(115, 62, 0.11, 'sawtooth', 0.07, 0);
    this.playNoise(0.08, 720, 'lowpass', 0.065, 0.01);
    this.playTone(96, 54, 0.1, 'square', 0.045, 0.09);
  }

  public cropMunch(): void {
    this.playNoise(0.065, 1600, 'bandpass', 0.055, 0);
    this.playTone(230, 145, 0.045, 'triangle', 0.04, 0.02);
    this.playNoise(0.055, 1900, 'bandpass', 0.045, 0.08);
  }

  public chappalThrow(): void {
    this.playNoise(0.14, 1800, 'bandpass', 0.06, 0);
    this.playTone(320, 640, 0.12, 'triangle', 0.06, 0);
    this.playTone(640, 380, 0.1, 'square', 0.04, 0.09);
  }

  public chappalSlap(): void {
    this.playNoise(0.11, 2800, 'highpass', 0.11, 0);
    this.playTone(290, 68, 0.14, 'sawtooth', 0.095, 0);
    this.playTone(784, 1174.6, 0.08, 'square', 0.05, 0.03);
  }
}

export const sfx = new RetroAudioEngine();
