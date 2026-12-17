import { loadSaveState, setMutedPreference } from './storage';

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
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
}

export const sfx = new RetroAudioEngine();
