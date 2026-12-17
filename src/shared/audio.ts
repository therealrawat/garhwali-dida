import { loadSaveState, setMutedPreference } from './storage';

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean;

  constructor() {
    this.muted = loadSaveState().muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    setMutedPreference(muted);
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.click();
    }
    return this.muted;
  }

  public unlock(): void {
    this.ensureContext();
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType = 'square',
    volume = 0.08,
    delaySec = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.01);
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

  public gameOver(): void {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((freq, i) => {
      this.playTone(freq, freq * 0.96, 0.14, 'triangle', 0.08, i * 0.12);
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
}

export const sfx = new RetroAudioEngine();
