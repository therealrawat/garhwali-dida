import { loadSaveState, setMutedPreference } from './storage';

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private rainBuffer: AudioBuffer | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainDesired = false;
  private rainStopTimer: number | null = null;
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
        this.stopRainNodesImmediate();
        void this.ctx.suspend().catch(() => {});
      } else if (!muted && this.ctx.state === 'suspended') {
        void this.ctx.resume().then(() => this.syncRainAmbience()).catch(() => {});
      } else if (!muted) {
        this.syncRainAmbience();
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
      void ctx
        .resume()
        .then(() => {
          this.syncRainAmbience();
        })
        .catch(() => {});
    } else {
      this.syncRainAmbience();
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

  private playFilteredTone(
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    type: OscillatorType,
    filterType: BiquadFilterType,
    filterFreqStart: number,
    filterFreqEnd: number,
    volume: number,
    delaySec = 0,
    attackSec = 0.012,
    q = 1.2,
  ): void {
    if (this.muted) return;
    const ctx = this.getOrCreateContext();
    if (!ctx || !this.masterGain) return;

    const run = () => {
      if (this.muted || !this.masterGain || ctx.state !== 'running') return;
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, freqEnd),
          now + durationSec,
        );
      }

      filter.type = filterType;
      filter.Q.setValueAtTime(q, now);
      filter.frequency.setValueAtTime(Math.max(40, filterFreqStart), now);
      if (filterFreqEnd !== filterFreqStart) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(40, filterFreqEnd),
          now + durationSec,
        );
      }

      const atk = Math.min(attackSec, durationSec * 0.35);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + atk);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.onended = () => {
        osc.disconnect();
        filter.disconnect();
        gain.disconnect();
      };

      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    };

    if (ctx.state === 'running') {
      run();
    } else {
      void ctx
        .resume()
        .then(run)
        .catch(() => {});
    }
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

  private getRainBuffer(ctx: AudioContext): AudioBuffer {
    if (this.rainBuffer && this.rainBuffer.sampleRate === ctx.sampleRate) {
      return this.rainBuffer;
    }
    const duration = 3.0;
    const len = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Pink-ish noise bed for warm, natural monsoon rain instead of harsh white static
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.14) * 0.55;
    }

    // Scatter soft raindrop patter impulses (stone courtyard & slate eaves feel)
    const dropCount = 190;
    for (let d = 0; d < dropCount; d++) {
      const start = Math.floor(Math.random() * (len - 320));
      const amp = 0.14 + Math.random() * 0.24;
      const decay = 40 + Math.floor(Math.random() * 140);
      for (let j = 0; j < decay && start + j < len; j++) {
        const env = Math.exp(-j / (decay * 0.28));
        data[start + j] += (Math.random() * 2 - 1) * amp * env;
      }
    }

    // Crossfade loop seam so the 3s loop repeats invisibly
    const fadeLen = Math.min(2048, Math.floor(len * 0.08));
    for (let i = 0; i < fadeLen; i++) {
      const t = i / fadeLen;
      data[len - fadeLen + i] =
        data[len - fadeLen + i] * (1 - t) + data[i] * t;
    }

    this.rainBuffer = buffer;
    return buffer;
  }

  private stopRainNodesImmediate(): void {
    if (this.rainStopTimer !== null) {
      window.clearTimeout(this.rainStopTimer);
      this.rainStopTimer = null;
    }
    if (this.rainSource) {
      try {
        this.rainSource.stop();
      } catch {
        // Ignore if already stopped
      }
      this.rainSource.disconnect();
      this.rainSource = null;
    }
    if (this.rainGain) {
      this.rainGain.disconnect();
      this.rainGain = null;
    }
  }

  private syncRainAmbience(): void {
    if (this.muted || !this.rainDesired) {
      if (!this.ctx || !this.rainGain) return;
      const now = this.ctx.currentTime;
      this.rainGain.gain.cancelScheduledValues(now);
      this.rainGain.gain.setTargetAtTime(0.0001, now, 0.16);
      if (this.rainStopTimer === null) {
        this.rainStopTimer = window.setTimeout(() => {
          this.rainStopTimer = null;
          if (!this.rainDesired || this.muted) {
            this.stopRainNodesImmediate();
          }
        }, 700);
      }
      return;
    }

    const ctx = this.getOrCreateContext();
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;

    if (this.rainStopTimer !== null) {
      window.clearTimeout(this.rainStopTimer);
      this.rainStopTimer = null;
    }

    if (!this.rainSource || !this.rainGain) {
      const src = ctx.createBufferSource();
      src.buffer = this.getRainBuffer(ctx);
      src.loop = true;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(280, ctx.currentTime);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2150, ctx.currentTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);

      src.connect(hp);
      hp.connect(lp);
      lp.connect(gain);
      gain.connect(this.masterGain);
      src.start(ctx.currentTime);

      this.rainSource = src;
      this.rainGain = gain;
    }

    const now = ctx.currentTime;
    this.rainGain.gain.cancelScheduledValues(now);
    this.rainGain.gain.setTargetAtTime(0.115, now, 0.15);
  }

  public setRainAmbience(active: boolean): void {
    this.rainDesired = active;
    this.syncRainAmbience();
  }

  public footstepTrail(alt = false): void {
    // Grounded earthen trail step: soft grit scuff + subtle heel thump
    this.playNoise(0.044, alt ? 1160 : 980, 'bandpass', 0.048, 0);
    this.playTone(alt ? 142 : 126, 72, 0.038, 'triangle', 0.044, 0);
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
      // Short breathy "Hat" vocal puff in warm baritone register
      this.playNoise(0.045, 1150, 'bandpass', 0.042, 0);
      this.playFilteredTone(215, 155, 0.09, 'sawtooth', 'bandpass', 900, 620, 0.048, 0.006, 0.01, 2.2);
    } else if (kind === 'aee') {
      // Warm rising-falling Pahadi "Aee" call
      this.playNoise(0.04, 1050, 'bandpass', 0.032, 0);
      this.playFilteredTone(205, 275, 0.08, 'triangle', 'lowpass', 950, 1200, 0.055, 0, 0.015);
      this.playFilteredTone(275, 225, 0.09, 'triangle', 'lowpass', 1100, 820, 0.045, 0.075, 0.01);
    } else {
      // Bold chappal battle call
      this.playNoise(0.055, 1300, 'bandpass', 0.048, 0);
      this.playFilteredTone(220, 310, 0.12, 'sawtooth', 'lowpass', 950, 1350, 0.055, 0, 0.012);
    }
  }

  public pebbleToss(): void {
    this.playNoise(0.038, 2200, 'bandpass', 0.024, 0);
    this.playTone(340, 560, 0.042, 'sine', 0.026, 0);
  }

  public pebbleHit(): void {
    // Solid stone-on-hide impact: sharp crack transient + heavy blunt thud + scatter tail
    this.playNoise(0.022, 2600, 'bandpass', 0.14, 0);
    this.playTone(620, 140, 0.026, 'square', 0.06, 0);
    this.playFilteredTone(215, 52, 0.115, 'triangle', 'lowpass', 920, 190, 0.16, 0, 0.003);
    this.playTone(118, 42, 0.125, 'sine', 0.145, 0.004);
    this.playNoise(0.065, 1120, 'bandpass', 0.088, 0.015);
  }

  public pebbleDirt(): void {
    // Soft muted thud when hitting empty soil
    this.playNoise(0.032, 520, 'lowpass', 0.024, 0);
  }

  public cowMoo(): void {
    // Warm low-passed formant cow moo
    this.playFilteredTone(136, 152, 0.16, 'sawtooth', 'lowpass', 420, 480, 0.055, 0, 0.035, 1.8);
    this.playFilteredTone(152, 112, 0.24, 'sawtooth', 'lowpass', 460, 260, 0.055, 0.15, 0.015, 1.6);
    this.playFilteredTone(76, 58, 0.36, 'triangle', 'lowpass', 240, 180, 0.04, 0.01, 0.03);
  }

  public monkeyScreech(): void {
    // Quick playful macaque chatter (no harsh square lasers)
    this.playFilteredTone(520, 760, 0.055, 'triangle', 'bandpass', 1100, 1450, 0.042, 0, 0.008, 1.5);
    this.playFilteredTone(660, 470, 0.06, 'triangle', 'bandpass', 1200, 900, 0.038, 0.06, 0.008, 1.5);
    this.playFilteredTone(580, 820, 0.055, 'sine', 'bandpass', 1250, 1500, 0.036, 0.125, 0.008, 1.2);
  }

  public boarGrunt(delaySec = 0): void {
    // Short deep raspy boar snort & grunt
    this.playFilteredTone(96, 58, 0.13, 'sawtooth', 'lowpass', 360, 210, 0.065, delaySec, 0.012, 1.4);
    this.playNoise(0.065, 620, 'bandpass', 0.048, delaySec + 0.02);
    this.playFilteredTone(86, 54, 0.09, 'sawtooth', 'lowpass', 310, 190, 0.045, delaySec + 0.1, 0.01);
  }

  public cropMunch(): void {
    // Crisp leafy crunch + tiny nibble pop
    this.playNoise(0.042, 1350, 'bandpass', 0.034, 0);
    this.playNoise(0.04, 1700, 'bandpass', 0.03, 0.065);
    this.playTone(190, 125, 0.038, 'triangle', 0.026, 0.015);
  }

  public chappalThrow(): void {
    // Spinning slipper whoosh across the terrace
    this.playNoise(0.14, 1450, 'bandpass', 0.045, 0);
    this.playFilteredTone(230, 420, 0.11, 'triangle', 'lowpass', 900, 1400, 0.045, 0, 0.015);
    this.playNoise(0.09, 1750, 'bandpass', 0.035, 0.11);
  }

  public chappalSlap(): void {
    // Punchy rubber chappal slap + deep thump
    this.playNoise(0.075, 2100, 'bandpass', 0.085, 0);
    this.playFilteredTone(240, 62, 0.12, 'triangle', 'lowpass', 750, 220, 0.09, 0, 0.004);
    this.playTone(523.25, 659.25, 0.07, 'triangle', 0.04, 0.025);
  }

  public bucketSet(): void {
    // Setting an empty brass bucket down on stone courtyard: dull thud + hollow brass clang
    this.playFilteredTone(155, 68, 0.09, 'triangle', 'lowpass', 480, 180, 0.11, 0, 0.004);
    this.playTone(430, 415, 0.14, 'triangle', 0.06, 0.008);
    this.playTone(860, 842, 0.11, 'sine', 0.04, 0.012);
    this.playNoise(0.032, 1450, 'bandpass', 0.055, 0);
  }

  public bucketTap(): void {
    // Quick hollow tap on an empty brass bucket
    this.playTone(510, 488, 0.085, 'triangle', 0.048, 0);
    this.playNoise(0.02, 1850, 'bandpass', 0.035, 0);
  }

  public bucketSplash(): void {
    // Brass bucket tip + heavy water pour/splash onto stone
    this.playTone(470, 520, 0.055, 'triangle', 0.042, 0);
    this.playNoise(0.16, 1350, 'bandpass', 0.085, 0.015);
    this.playNoise(0.2, 2250, 'highpass', 0.048, 0.05);
    this.playNoise(0.12, 720, 'lowpass', 0.065, 0.04);
    this.playFilteredTone(320, 540, 0.085, 'sine', 'bandpass', 900, 1500, 0.035, 0.06);
  }

  public lanternTrim(): void {
    // Brass latch/switch snap + match-wick strike + warm kerosene flare
    this.playNoise(0.018, 3200, 'highpass', 0.088, 0);
    this.playTone(1240, 480, 0.024, 'triangle', 0.055, 0);
    this.playNoise(0.085, 2400, 'bandpass', 0.075, 0.028);
    this.playNoise(0.24, 680, 'lowpass', 0.095, 0.065);
    this.playFilteredTone(185, 118, 0.19, 'triangle', 'lowpass', 520, 260, 0.052, 0.07, 0.016);
  }

  public phoneChime(): void {
    // Gentle distant mobile ringtone pulse between seasons
    this.playTone(587.33, 587.33, 0.09, 'sine', 0.045, 0);
    this.playTone(783.99, 783.99, 0.11, 'sine', 0.045, 0.1);
  }
}

export const sfx = new RetroAudioEngine();
