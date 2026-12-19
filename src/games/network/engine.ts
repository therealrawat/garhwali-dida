import { loadGameAssets } from '../../shared/assetLoader';
import { sfx } from '../../shared/audio';
import { ParallaxSceneryPool } from '../../shared/runnerScenery';
import { getSelectedCharacter } from '../../shared/storage';
import type { GameCallbacks, GameSessionController } from '../../shared/types';
import {
  BATTERY_DRAIN_IDLE,
  BATTERY_DRAIN_RAISED,
  BATTERY_FUMBLE_PENALTY,
  COURTYARD_Y_BASE,
  CROW_BASE_SPEED,
  CROW_WARN_SEC,
  DIDA_HEIGHT,
  DIDA_WALK_SPEED,
  DOWNLOAD_RATE_2_BARS,
  DOWNLOAD_RATE_3_BARS,
  FUMBLE_DURATION_SEC,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MILESTONE_PERCENTS,
  POPUP_BATTERY_DEAD,
  POPUP_CROW_DODGE,
  POPUP_CROW_HITS,
  POPUP_GOOD_SIGNAL,
  POPUP_ONE_BAR,
  POPUP_SIGNAL_DROPPED,
  POPUP_TASK_COMPLETE,
  POPUP_WIND_SHIFT,
  ROOF_MAX_X,
  ROOF_MIN_X,
  ROOF_Y_BASE,
  SIGNAL_CORE_RADIUS,
  SIGNAL_EDGE_RADIUS,
  SIGNAL_RADIUS,
} from './constants';
import {
  publishNetworkHud,
  registerNetworkControls,
  resetNetworkHud,
} from './hudBridge';
import { renderNetwork } from './renderer';
import type {
  CrowHazard,
  NetworkParticle,
  NetworkPhase,
  NetworkRenderState,
  SignalRing,
  SmokePuff,
  SpeechBubble,
  WindStreak,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export class NetworkEngine implements GameSessionController {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: GameCallbacks;
  private initialBestScore: number;
  private bestScore: number;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedMs = 0;
  private logicalHeight = LOGICAL_HEIGHT;
  private roofY = ROOF_Y_BASE;
  private courtyardY = COURTYARD_Y_BASE;
  private resizeObserver: ResizeObserver | null = null;

  private phase: NetworkPhase = 'idle';
  private winDelayTimer = 0;
  private score = 0;
  private kafalsEarned = 0;
  private crowsDodged = 0;
  private lastHudScore = -1;
  private lastHudPct = -1;
  private lastHudKafals = -1;

  // Player state (spawns clear of the clothesline on the right half of the terrace)
  private didaX = 166;
  private didaFacing: 1 | -1 = 1;
  private didaMoving = false;
  private targetWalkX: number | null = null;
  private keyLeft = false;
  private keyRight = false;
  private keyRaise = false;
  private uiLeft = false;
  private uiRight = false;
  private uiRaise = false;
  private fumbleTimer = 0;
  private wasArmRaised = false;
  private footstepTimer = 0.05;
  private footstepAlt = false;

  // Signal hunt state
  private signalBubbleX = 294;
  private signalBubbleY = ROOF_Y_BASE - 52;
  private signalBars: 0 | 1 | 2 | 3 = 0;
  private prevSignalBars: 0 | 1 | 2 | 3 = 0;
  private signalHintGlow = 0;
  private downloadPct = 0;
  private batteryPct = 100;
  private lowBatteryWarned = false;
  private nextMilestoneIdx = 0;
  private ringEmitTimer = 0;
  private signalPingTimer = 0;
  private oneBarShownForSpot = false;
  private goodSignalShownForSpot = false;

  // Wind & atmosphere
  private windStrength = 0.35; // -1..+1
  private targetWindStrength = 0.35;
  private windShiftTimer = 4.5;
  private cloudShadowAlpha = 0;
  private smokeTimer = 0.3;
  private shakeTimer = 0;

  // Entities
  private crows: CrowHazard[] = [];
  private nextCrowId = 1;
  private crowSpawnTimer = 4.2;
  private signalRings: SignalRing[] = [];
  private speechBubble: SpeechBubble | null = null;
  private particles: NetworkParticle[] = [];
  private windStreaks: WindStreak[] = [];
  private smokePuffs: SmokePuff[] = [];
  private scenery = new ParallaxSceneryPool(LOGICAL_WIDTH);

  // Cached HTML overlay diff key so React only updates on discrete changes
  private lastOverlayKey = '';

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: GameCallbacks,
    initialBestScore: number,
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.callbacks = callbacks;
    this.initialBestScore = initialBestScore;
    this.bestScore = initialBestScore;

    this.canvas.width = LOGICAL_WIDTH;
    this.syncViewportSize();
    this.ctx.imageSmoothingEnabled = false;

    registerNetworkControls({
      start: () => this.start(),
      setMoveLeft: (active) => {
        this.uiLeft = active;
        if (active) this.targetWalkX = null;
      },
      setMoveRight: (active) => {
        this.uiRight = active;
        if (active) this.targetWalkX = null;
      },
      setArmRaised: (active) => {
        this.uiRaise = active;
      },
    });

    this.seedWindStreaks();
    this.bindInputListeners();
    this.emitHud(true);
    this.publishOverlay(true);
    this.startLoop();
    void loadGameAssets('network');
  }

  private getTargetLogicalHeight(): number {
    const target = this.canvas.parentElement ?? this.canvas;
    const rect = target.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const aspect = rect.height / rect.width;
      return Math.max(220, Math.min(480, Math.round(LOGICAL_WIDTH * aspect)));
    }
    return LOGICAL_HEIGHT;
  }

  private syncViewportSize(): void {
    const nextHeight = this.getTargetLogicalHeight();
    this.logicalHeight = nextHeight;
    this.courtyardY = nextHeight - 38;
    this.roofY = this.courtyardY - 50;
    this.signalBubbleY = this.roofY - 52;

    if (this.canvas.height !== nextHeight) {
      this.canvas.height = nextHeight;
    }
    this.ctx.imageSmoothingEnabled = false;
  }

  private seedWindStreaks(): void {
    this.windStreaks = [];
    for (let i = 0; i < 8; i++) {
      this.windStreaks.push({
        x: Math.random() * LOGICAL_WIDTH,
        y: 34 + Math.random() * (this.roofY - 40),
        len: 8 + Math.random() * 14,
        speedMul: 0.7 + Math.random() * 0.8,
        alpha: 0.14 + Math.random() * 0.2,
      });
    }
  }

  private getCanvasLogicalPoint(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { x: LOGICAL_WIDTH / 2, y: this.roofY };
    }
    return {
      x: ((clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
      y: ((clientY - rect.top) / rect.height) * this.logicalHeight,
    };
  }

  private onPointerDown = (e: PointerEvent): void => {
    e.preventDefault();
    sfx.unlock();

    if (this.phase === 'idle') {
      this.start();
      return;
    }
    if (this.phase !== 'playing') return;

    const pt = this.getCanvasLogicalPoint(e.clientX, e.clientY);
    // Tapping anywhere on the rooftop terrace walks Dida/Dadi to that spot
    this.targetWalkX = clamp(pt.x, ROOF_MIN_X, ROOF_MAX_X);
  };

  private bindInputListeners(): void {
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    if (typeof ResizeObserver !== 'undefined') {
      const target = this.canvas.parentElement ?? this.canvas;
      this.resizeObserver = new ResizeObserver(() => {
        this.syncViewportSize();
      });
      this.resizeObserver.observe(target);
    }
  }

  public handleKeyDown(e: KeyboardEvent): void {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      this.keyLeft = true;
      this.targetWalkX = null;
      if (this.phase === 'idle') this.start();
      return;
    }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      this.keyRight = true;
      this.targetWalkX = null;
      if (this.phase === 'idle') this.start();
      return;
    }
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      sfx.unlock();
      if (this.phase === 'idle') {
        this.start();
      } else {
        this.keyRaise = true;
      }
    }
  }

  public handleKeyUp(e: KeyboardEvent): void {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      this.keyLeft = false;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      this.keyRight = false;
    } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      this.keyRaise = false;
    }
  }

  public start(): void {
    if (this.phase === 'idle') {
      this.phase = 'playing';
      sfx.start();
      this.showSpeech('छत का कोणा मा जाओ...', 'amber', 1.8);
      this.publishOverlay(true);
    }
  }

  public pause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.keyLeft = false;
      this.keyRight = false;
      this.keyRaise = false;
      this.uiLeft = false;
      this.uiRight = false;
      this.uiRaise = false;
      this.publishOverlay(true);
    }
  }

  public resume(): void {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastTimestamp = performance.now();
      this.publishOverlay(true);
    }
  }

  public restart(): void {
    this.resetWorld();
    this.phase = 'playing';
    this.emitHud(true);
    this.publishOverlay(true);
    sfx.start();
  }

  public destroy(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    registerNetworkControls(null);
    resetNetworkHud();
  }

  private resetWorld(): void {
    this.winDelayTimer = 0;
    this.score = 0;
    this.kafalsEarned = 0;
    this.crowsDodged = 0;

    this.didaX = 166;
    this.didaFacing = 1;
    this.didaMoving = false;
    this.targetWalkX = null;
    this.keyLeft = false;
    this.keyRight = false;
    this.keyRaise = false;
    this.uiLeft = false;
    this.uiRight = false;
    this.uiRaise = false;
    this.fumbleTimer = 0;
    this.wasArmRaised = false;

    this.signalBubbleX = this.pickFarBubbleX(this.didaX);
    this.signalBubbleY = this.roofY - 52;
    this.signalBars = 0;
    this.prevSignalBars = 0;
    this.signalHintGlow = 0;
    this.downloadPct = 0;
    this.batteryPct = 100;
    this.lowBatteryWarned = false;
    this.nextMilestoneIdx = 0;
    this.ringEmitTimer = 0;
    this.signalPingTimer = 0;
    this.oneBarShownForSpot = false;
    this.goodSignalShownForSpot = false;

    this.windStrength = 0.35;
    this.targetWindStrength = 0.35;
    this.windShiftTimer = 4.2;
    this.cloudShadowAlpha = 0;
    this.shakeTimer = 0;

    this.crows = [];
    this.crowSpawnTimer = 3.8;
    this.signalRings = [];
    this.speechBubble = null;
    this.particles = [];
    this.smokePuffs = [];
    this.scenery.reset(LOGICAL_WIDTH);
    this.seedWindStreaks();
  }

  private pickFarBubbleX(avoidX: number): number {
    const min = ROOF_MIN_X + 20;
    const max = ROOF_MAX_X - 20;
    let candidate = randRange(min, max);
    for (let i = 0; i < 8; i++) {
      if (Math.abs(candidate - avoidX) >= 72) return candidate;
      candidate = randRange(min, max);
    }
    return avoidX < (min + max) / 2 ? max - 12 : min + 12;
  }

  private isArmRaised(): boolean {
    return (this.keyRaise || this.uiRaise) && this.fumbleTimer <= 0;
  }

  private getPhoneTip(): { x: number; y: number } {
    return {
      x: this.didaX + this.didaFacing * 11,
      y: this.roofY - DIDA_HEIGHT - 14,
    };
  }

  private showSpeech(
    text: string,
    accent: SpeechBubble['accent'],
    duration = 1.65,
  ): void {
    this.speechBubble = {
      text,
      x: this.didaX + this.didaFacing * 10,
      y: this.roofY - DIDA_HEIGHT - 22,
      timer: duration,
      maxTimer: duration,
      accent,
    };
  }

  private emitRing(x: number, y: number, color: string, maxRadius: number): void {
    this.signalRings.push({
      x,
      y,
      radius: 5,
      maxRadius,
      alpha: 0.9,
      color,
    });
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    speedMin = 24,
    speedMax = 68,
    gravity = 140,
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = randRange(speedMin, speedMax);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 16,
        size: 1 + Math.floor(Math.random() * 2),
        color,
        life: randRange(0.28, 0.56),
        maxLife: 0.56,
        gravity,
      });
    }
  }

  private awardKafals(amount: number): void {
    this.kafalsEarned += amount;
    this.callbacks.onKafalCollect?.(amount);
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      if (this.phase === 'playing') {
        this.elapsedMs += dt * 1000;
        this.updateAtmosphere(dt);
        this.updatePlaying(dt);
      } else if (this.phase === 'win') {
        this.elapsedMs += dt * 1000;
        this.updateAtmosphere(dt);
        this.updateParticlesAndRings(dt);
        this.winDelayTimer -= dt;
        if (this.winDelayTimer <= 0) {
          this.finalizeWin();
        }
      } else if (this.phase === 'idle' || this.phase === 'gameover') {
        this.elapsedMs += dt * 1000;
        this.updateAtmosphere(dt);
        this.updateParticlesAndRings(dt);
        if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      }

      this.render();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private updateAtmosphere(dt: number): void {
    this.scenery.update(dt, 14 + Math.abs(this.windStrength) * 18, LOGICAL_WIDTH);

    // Smooth wind gusts
    this.windShiftTimer -= dt;
    if (this.windShiftTimer <= 0) {
      const prevSign = Math.sign(this.targetWindStrength);
      this.targetWindStrength = randRange(-1, 1);
      if (Math.abs(this.targetWindStrength) < 0.25) {
        this.targetWindStrength = this.targetWindStrength >= 0 ? 0.45 : -0.45;
      }
      this.windShiftTimer = randRange(3.6, 6.2);
      if (this.phase === 'playing' && Math.sign(this.targetWindStrength) !== prevSign && Math.abs(this.targetWindStrength) > 0.72) {
        this.showSpeech(POPUP_WIND_SHIFT, 'cream', 1.15);
      }
    }
    this.windStrength += (this.targetWindStrength - this.windStrength) * Math.min(1, dt * 1.6);

    // Wind streaks moving across dusk sky
    for (const ws of this.windStreaks) {
      ws.x += this.windStrength * 92 * ws.speedMul * dt;
      if (ws.x > LOGICAL_WIDTH + 20) ws.x = -18;
      if (ws.x < -20) ws.x = LOGICAL_WIDTH + 18;
    }

    // Chimney smoke puffs drifting with the wind (aligned to updated 108px house chimney)
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = randRange(0.28, 0.48);
      this.smokePuffs.push({
        x: 132 + randRange(-2, 2),
        y: this.courtyardY - 98,
        vx: this.windStrength * 20,
        vy: -12 - Math.random() * 6,
        size: 4 + Math.random() * 2,
        alpha: 0.42,
        life: 2.2,
        maxLife: 2.2,
      });
    }
    for (const puff of this.smokePuffs) {
      puff.x += puff.vx * dt;
      puff.y += puff.vy * dt;
      puff.size += dt * 2.5;
      puff.life -= dt;
    }
    this.smokePuffs = this.smokePuffs.filter((p) => p.life > 0);

    // Fade cloud relocation shadow
    if (this.cloudShadowAlpha > 0) {
      this.cloudShadowAlpha = Math.max(0, this.cloudShadowAlpha - dt * 0.85);
    }

    // Speech bubble update
    if (this.speechBubble) {
      this.speechBubble.x = this.didaX + this.didaFacing * 10;
      this.speechBubble.timer -= dt;
      if (this.speechBubble.timer <= 0) {
        this.speechBubble = null;
      }
    }
  }

  private updateParticlesAndRings(dt: number): void {
    for (const ring of this.signalRings) {
      ring.radius += 34 * dt;
      ring.alpha = Math.max(0, 1 - ring.radius / ring.maxRadius);
    }
    this.signalRings = this.signalRings.filter((r) => r.radius < r.maxRadius);

    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  private updatePlaying(dt: number): void {
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.fumbleTimer > 0) this.fumbleTimer = Math.max(0, this.fumbleTimer - dt);

    // 1. Horizontal rooftop movement
    const leftHeld = this.keyLeft || this.uiLeft;
    const rightHeld = this.keyRight || this.uiRight;
    const dir = (rightHeld ? 1 : 0) - (leftHeld ? 1 : 0);

    if (dir !== 0) {
      this.didaX = clamp(this.didaX + dir * DIDA_WALK_SPEED * dt, ROOF_MIN_X, ROOF_MAX_X);
      this.didaFacing = dir > 0 ? 1 : -1;
      this.didaMoving = true;
    } else if (this.targetWalkX !== null) {
      const diff = this.targetWalkX - this.didaX;
      const step = DIDA_WALK_SPEED * dt;
      if (Math.abs(diff) <= step) {
        this.didaX = this.targetWalkX;
        this.targetWalkX = null;
        this.didaMoving = false;
      } else {
        const s = diff > 0 ? 1 : -1;
        this.didaX += s * step;
        this.didaFacing = s;
        this.didaMoving = true;
      }
    } else {
      this.didaMoving = false;
    }

    if (this.didaMoving) {
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = 0.24;
        sfx.footstepTrail(this.footstepAlt);
        this.footstepAlt = !this.footstepAlt;
      }
    }

    // 2. Arm raise sound edge
    const armRaised = this.isArmRaised();
    if (armRaised && !this.wasArmRaised) {
      sfx.armRaise();
    }
    this.wasArmRaised = armRaised;

    // 3. Signal bubble drifts gently with mountain wind gusts
    this.signalBubbleX += this.windStrength * 14 * dt;
    if (this.signalBubbleX < ROOF_MIN_X + 16) {
      this.signalBubbleX = ROOF_MIN_X + 16;
      this.targetWindStrength = Math.abs(this.targetWindStrength);
    } else if (this.signalBubbleX > ROOF_MAX_X - 16) {
      this.signalBubbleX = ROOF_MAX_X - 16;
      this.targetWindStrength = -Math.abs(this.targetWindStrength);
    }
    this.signalBubbleY = this.roofY - 52;

    // 4. Calculate signal strength (0..3 bars)
    const tip = this.getPhoneTip();
    const dist = Math.abs(tip.x - this.signalBubbleX);
    let bars: 0 | 1 | 2 | 3 = 0;

    if (!armRaised) {
      // Walking without raising phone pulses between 0 and 1 bar
      const pulseHz = dist <= SIGNAL_RADIUS ? 2.2 : dist <= SIGNAL_EDGE_RADIUS ? 1.1 : 0.65;
      bars = Math.sin(this.elapsedMs * 0.001 * Math.PI * 2 * pulseHz) > (dist <= SIGNAL_RADIUS ? -0.15 : 0.42) ? 1 : 0;
      this.signalHintGlow = Math.max(0, this.signalHintGlow - dt * 2.5);
    } else {
      if (dist <= SIGNAL_CORE_RADIUS) {
        bars = 3;
      } else if (dist <= SIGNAL_RADIUS) {
        bars = 2;
      } else if (dist <= SIGNAL_EDGE_RADIUS) {
        bars = 1;
      } else {
        bars = 0;
      }
      const targetGlow = bars >= 3 ? 1 : bars === 2 ? 0.65 : bars === 1 ? 0.25 : 0;
      this.signalHintGlow += (targetGlow - this.signalHintGlow) * Math.min(1, dt * 4);
    }

    this.signalBars = bars;

    // Trigger speech bubbles & pings on signal transitions
    if (armRaised && bars === 1 && !this.oneBarShownForSpot && this.prevSignalBars === 0) {
      this.oneBarShownForSpot = true;
      this.showSpeech(POPUP_ONE_BAR, 'amber', 1.45);
      sfx.signalPing(1);
    } else if (armRaised && bars >= 2 && !this.goodSignalShownForSpot) {
      this.goodSignalShownForSpot = true;
      this.showSpeech(POPUP_GOOD_SIGNAL, 'green', 1.6);
      sfx.signalPing(bars);
    }
    this.prevSignalBars = bars;

    // 5. Signal rings, pings, download progress & battery drain
    if (armRaised) {
      this.batteryPct = Math.max(0, this.batteryPct - BATTERY_DRAIN_RAISED * dt);

      if (bars >= 2) {
        const rate = bars === 3 ? DOWNLOAD_RATE_3_BARS : DOWNLOAD_RATE_2_BARS;
        this.downloadPct = Math.min(100, this.downloadPct + rate * dt);
        this.score += (bars === 3 ? 42 : 24) * dt;

        this.ringEmitTimer -= dt;
        if (this.ringEmitTimer <= 0) {
          this.ringEmitTimer = bars === 3 ? 0.28 : 0.42;
          this.emitRing(tip.x, tip.y, bars === 3 ? '#86FFAB' : '#5BE07C', bars === 3 ? 34 : 26);
        }

        this.signalPingTimer -= dt;
        if (this.signalPingTimer <= 0) {
          this.signalPingTimer = bars === 3 ? 0.65 : 0.95;
          sfx.signalPing(bars);
        }
      } else if (bars === 1) {
        this.ringEmitTimer -= dt;
        if (this.ringEmitTimer <= 0) {
          this.ringEmitTimer = 0.72;
          this.emitRing(tip.x, tip.y, '#F4C44E', 18);
        }
      }
    } else {
      this.batteryPct = Math.max(0, this.batteryPct - BATTERY_DRAIN_IDLE * dt);
    }

    if (!this.lowBatteryWarned && this.batteryPct <= 22 && this.batteryPct > 0) {
      this.lowBatteryWarned = true;
      sfx.batteryLow();
      this.showSpeech('बैटरी कम च!', 'red', 1.5);
    }

    // 6. Check 25% / 50% / 75% Download Milestone Relocations
    if (
      this.nextMilestoneIdx < MILESTONE_PERCENTS.length &&
      this.downloadPct >= MILESTONE_PERCENTS[this.nextMilestoneIdx]
    ) {
      this.nextMilestoneIdx += 1;
      this.relocateSignalBubble();
    }

    // 7. Win check (100% download!)
    if (this.downloadPct >= 100) {
      this.phase = 'win';
      this.winDelayTimer = 1.1;
      const batteryBonus = Math.round(this.batteryPct * 12);
      const dodgeBonus = this.crowsDodged * 50;
      this.score += 500 + batteryBonus + dodgeBonus;
      this.awardKafals(5);
      sfx.downloadComplete();
      this.emitRing(tip.x, tip.y, '#86FFAB', 56);
      this.spawnBurst(tip.x, tip.y, 14, '#7CFF9F', 30, 88, 60);
      this.showSpeech(POPUP_TASK_COMPLETE, 'green', 2.4);
      this.emitHud(true);
      return;
    }

    // 8. Loss check (Battery 0%)
    if (this.batteryPct <= 0) {
      this.triggerLoss(POPUP_BATTERY_DEAD, 'The phone battery died before the file finished uploading.');
      return;
    }

    // 9. Crow / Kawwa Hazards
    this.updateCrows(dt, armRaised, tip);

    // 10. Particles & Rings
    this.updateParticlesAndRings(dt);
    this.emitHud(false);
  }

  private relocateSignalBubble(): void {
    this.signalBubbleX = this.pickFarBubbleX(this.signalBubbleX);
    this.cloudShadowAlpha = 0.9;
    this.oneBarShownForSpot = false;
    this.goodSignalShownForSpot = false;
    this.score += 150;
    this.awardKafals(1);
    sfx.signalLost();
    this.showSpeech(POPUP_SIGNAL_DROPPED, 'amber', 2.0);
  }

  private updateCrows(
    dt: number,
    armRaised: boolean,
    tip: { x: number; y: number },
  ): void {
    const stageSpeedBoost = 1 + this.nextMilestoneIdx * 0.14;
    this.crowSpawnTimer -= dt;
    if (this.crowSpawnTimer <= 0 && this.crows.length < 2) {
      const fromLeft = Math.random() < 0.5;
      const dir: 1 | -1 = fromLeft ? 1 : -1;
      const targetY = this.roofY - DIDA_HEIGHT - 12;
      this.crows.push({
        id: this.nextCrowId++,
        dir,
        x: fromLeft ? -24 : LOGICAL_WIDTH + 24,
        y: targetY - 26,
        startY: targetY - 26,
        targetX: this.didaX + randRange(-14, 14),
        targetY,
        speed: CROW_BASE_SPEED * stageSpeedBoost + Math.random() * 24,
        phase: 'warning',
        warnTimer: Math.max(0.55, CROW_WARN_SEC - this.nextMilestoneIdx * 0.08),
        hitChecked: false,
        dodgedAwarded: false,
      });
      sfx.crowWarning();
      this.crowSpawnTimer = Math.max(2.6, 5.2 - this.nextMilestoneIdx * 0.75) + Math.random() * 1.6;
    }

    for (const crow of this.crows) {
      if (crow.phase === 'warning') {
        crow.warnTimer -= dt;
        if (crow.warnTimer <= 0) {
          crow.phase = 'swooping';
        }
        continue;
      }

      crow.x += crow.dir * crow.speed * dt;
      // Gentle swooping U-curve dipping right past Dida's outstretched hand
      const distX = crow.x - crow.targetX;
      const curve = Math.min(1, Math.abs(distX) / 140);
      crow.y = crow.targetY - curve * curve * 34;

      if (!crow.hitChecked && Math.abs(crow.x - this.didaX) < 20) {
        if (armRaised && Math.hypot(crow.x - tip.x, crow.y - tip.y) < 24) {
          // Crow smacks the outstretched phone!
          crow.hitChecked = true;
          crow.phase = 'leaving';
          this.fumbleTimer = FUMBLE_DURATION_SEC;
          this.batteryPct = Math.max(0, this.batteryPct - BATTERY_FUMBLE_PENALTY);
          this.signalBars = 0;
          this.shakeTimer = 0.24;
          sfx.crowHit();
          this.spawnBurst(tip.x, tip.y, 10, '#232833', 28, 72, 110);
          this.spawnBurst(tip.x, tip.y, 4, '#EFE9DE', 20, 48, 80);
          const msg = POPUP_CROW_HITS[Math.floor(Math.random() * POPUP_CROW_HITS.length)];
          this.showSpeech(msg, 'red', 1.55);
        } else if (
          !crow.dodgedAwarded &&
          ((crow.dir === 1 && crow.x > this.didaX + 16) ||
            (crow.dir === -1 && crow.x < this.didaX - 16))
        ) {
          crow.dodgedAwarded = true;
          this.crowsDodged += 1;
          this.score += 100;
          if (Math.random() < 0.45 && (!this.speechBubble || this.speechBubble.timer < 0.3)) {
            this.showSpeech(POPUP_CROW_DODGE, 'green', 1.15);
          }
        }
      }
    }

    this.crows = this.crows.filter((c) => c.x > -48 && c.x < LOGICAL_WIDTH + 48);
  }

  private finalizeWin(): void {
    this.phase = 'gameover';
    const finalScore = Math.floor(this.score);
    const isNewHighScore = finalScore > this.initialBestScore;
    this.bestScore = Math.max(this.bestScore, finalScore);
    this.initialBestScore = this.bestScore;
    this.emitHud(true);

    this.callbacks.onGameOver({
      score: finalScore,
      kafals: this.kafalsEarned,
      isNewHighScore,
      distance: 100,
      badgeText: '100% uploaded',
      summary: `${POPUP_TASK_COMPLETE} Sent at ${Math.ceil(this.batteryPct)}% battery · ${this.crowsDodged} crow${this.crowsDodged === 1 ? '' : 's'} dodged.`,
    });
  }

  private triggerLoss(popupText: string, summary: string): void {
    this.phase = 'gameover';
    this.shakeTimer = 0.22;
    this.showSpeech(popupText, 'red', 2.4);
    sfx.gameOver(0.15);

    const finalScore = Math.floor(this.score);
    const pct = Math.floor(this.downloadPct);
    const isNewHighScore = finalScore > this.initialBestScore;
    this.bestScore = Math.max(this.bestScore, finalScore);
    this.initialBestScore = this.bestScore;
    this.emitHud(true);

    this.callbacks.onGameOver({
      score: finalScore,
      kafals: this.kafalsEarned,
      isNewHighScore,
      distance: pct,
      badgeText: `${pct}% Downloaded`,
      summary,
    });
  }

  private emitHud(force: boolean): void {
    const roundedScore = Math.floor(this.score);
    const pct = Math.floor(this.downloadPct);
    if (
      !force &&
      roundedScore === this.lastHudScore &&
      pct === this.lastHudPct &&
      this.kafalsEarned === this.lastHudKafals
    ) {
      return;
    }
    this.lastHudScore = roundedScore;
    this.lastHudPct = pct;
    this.lastHudKafals = this.kafalsEarned;
    this.bestScore = Math.max(this.bestScore, roundedScore);

    this.callbacks.onHudUpdate({
      score: roundedScore,
      kafals: this.kafalsEarned,
      bestScore: this.bestScore,
      distance: pct,
      speedMultiplier: Number((1 + this.nextMilestoneIdx * 0.2).toFixed(1)),
    });
  }

  private publishOverlay(force = false): void {
    const dlInt = Math.max(0, Math.min(100, Math.floor(this.downloadPct)));
    const batInt = Math.max(0, Math.min(100, Math.ceil(this.batteryPct)));
    const armRaised = this.isArmRaised();
    const fumbled = this.fumbleTimer > 0;
    const speechAnchorY = armRaised ? this.roofY - DIDA_HEIGHT - 38 : this.roofY - DIDA_HEIGHT - 22;
    const speech = this.speechBubble
      ? {
          text: this.speechBubble.text,
          xPct: Math.round(((this.speechBubble.x / LOGICAL_WIDTH) * 100) * 10) / 10,
          yPct: Math.round(((speechAnchorY / this.logicalHeight) * 100) * 10) / 10,
          accent: this.speechBubble.accent,
        }
      : null;

    const key = `${this.phase}|${this.signalBars}|${dlInt}|${batInt}|${armRaised ? 1 : 0}|${fumbled ? 1 : 0}|${speech ? `${speech.text}:${Math.round(speech.xPct)}:${speech.accent}` : ''}`;
    if (!force && key === this.lastOverlayKey) return;
    this.lastOverlayKey = key;

    publishNetworkHud({
      phase: this.phase,
      stage: 1,
      signalBars: this.signalBars,
      downloadPct: dlInt,
      batteryPct: batInt,
      armRaised,
      fumbled,
      speech,
    });
  }

  private render(): void {
    this.publishOverlay(false);
    const shakeMag = this.shakeTimer > 0 ? 3 * (this.shakeTimer / 0.24) : 0;
    const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    const state: NetworkRenderState = {
      timeMs: this.elapsedMs,
      logicalHeight: this.logicalHeight,
      roofY: this.roofY,
      courtyardY: this.courtyardY,
      phase: this.phase,
      character: getSelectedCharacter(),
      didaX: this.didaX,
      didaFacing: this.didaFacing,
      didaMoving: this.didaMoving,
      armRaised: this.isArmRaised(),
      fumbleTimer: this.fumbleTimer,
      signalBars: this.signalBars,
      signalBubbleX: this.signalBubbleX,
      signalBubbleY: this.signalBubbleY,
      signalHintGlow: this.signalHintGlow,
      downloadPct: this.downloadPct,
      batteryPct: this.batteryPct,
      score: this.score,
      stage: 1,
      windStrength: this.windStrength,
      cloudShadowAlpha: this.cloudShadowAlpha,
      crows: this.crows,
      signalRings: this.signalRings,
      speechBubble: this.speechBubble,
      particles: this.particles,
      windStreaks: this.windStreaks,
      smokePuffs: this.smokePuffs,
      sceneryClouds: this.scenery.clouds,
      shakeX,
      shakeY,
    };

    renderNetwork(this.ctx, state);
  }
}
