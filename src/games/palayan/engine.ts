import { loadGameAssets } from '../../shared/assetLoader';
import { sfx } from '../../shared/audio';
import { ParallaxSceneryPool } from '../../shared/runnerScenery';
import { getSelectedCharacter } from '../../shared/storage';
import type { GameCallbacks, GameSessionController } from '../../shared/types';
import {
  ACTION_COOLDOWN_SEC,
  DIDA_WALK_SPEED,
  EAVES_X,
  getInterludeCall,
  LANTERN_X,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MANDUA_X,
  SEASON_CONFIGS,
  STATION_TARGETS,
  THROW_ANIM_SEC,
} from './constants';
import { renderPalayan } from './renderer';
import type {
  BoarEntity,
  CourtyardParticle,
  FloatingCallout,
  PalayanPhase,
  PebbleEntity,
  RainDrop,
  StationIndex,
} from './types';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export class PalayanEngine implements GameSessionController {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: GameCallbacks;
  private initialBestScore: number;
  private bestScore: number;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedMs = 0;
  private logicalHeight = LOGICAL_HEIGHT;
  private groundY = 192;
  private resizeObserver: ResizeObserver | null = null;

  private phase: PalayanPhase = 'idle';
  private seasonIndex = 0; // 0..2 -> Season 1..3
  private seasonElapsedSec = 0;
  private interludeGraceTimer = 0;

  private score = 0;
  private kafalsEarned = 0;
  private boarsShooed = 0;
  private lastHudScore = -1;
  private lastHudKafals = -1;
  private lastHudSeason = -1;

  private didaX: number = STATION_TARGETS[1];
  private didaFacing: 1 | -1 = -1;
  private didaMoving = false;
  private targetWalkX: number | null = null;
  private pendingActionStation: StationIndex | null = null;
  private throwTimer = 0;
  private actionCooldown = 0;

  private keyLeft = false;
  private keyRight = false;

  private cropHealth = 100;
  private bucketPlaced = true;
  private bucketFill = 0;
  private lanternLight = 100;

  private rainActive = false;
  private rainTimer = 6.5;
  private boarTimer = 3.2;
  private nextBoarId = 1;
  private munchAudioCooldown = 0;
  private boarAttackAudioCooldown = 0;
  private footstepCooldown = 0.04;
  private footstepAlt = false;
  private shakeTimer = 0;

  private boars: BoarEntity[] = [];
  private pebbles: PebbleEntity[] = [];
  private rainDrops: RainDrop[] = [];
  private scenery = new ParallaxSceneryPool(LOGICAL_WIDTH);
  private particles: CourtyardParticle[] = [];
  private callouts: FloatingCallout[] = [];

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

    this.bindInputListeners();
    this.emitHud(true);
    this.startLoop();
    void loadGameAssets('palayan');
  }

  private getTargetLogicalHeight(): number {
    const target = this.canvas.parentElement ?? this.canvas;
    const rect = target.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const aspect = rect.height / rect.width;
      return Math.max(220, Math.min(680, Math.round(LOGICAL_WIDTH * aspect)));
    }
    return LOGICAL_HEIGHT;
  }

  private syncViewportSize(): void {
    const nextHeight = this.getTargetLogicalHeight();
    this.logicalHeight = nextHeight;
    this.groundY =
      nextHeight <= 260
        ? Math.round(nextHeight * 0.8)
        : Math.round(nextHeight * 0.72);

    if (this.canvas.height !== nextHeight) {
      this.canvas.height = nextHeight;
    }
    for (const boar of this.boars) {
      boar.y = this.groundY + 2;
    }
    this.ctx.imageSmoothingEnabled = false;
  }

  private getCanvasLogicalPoint(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { x: LOGICAL_WIDTH / 2, y: this.groundY };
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

    if (this.phase === 'interlude') {
      if (this.interludeGraceTimer <= 0) {
        this.advanceFromInterlude();
      }
      return;
    }

    if (this.phase !== 'playing') return;

    const pt = this.getCanvasLogicalPoint(e.clientX, e.clientY);

    // Check if tapping a boar directly
    const hitBoar = this.boars.find(
      (b) =>
        b.state !== 'fleeing' &&
        Math.abs(pt.x - b.x) < 28 &&
        Math.abs(pt.y - (b.y - 12)) < 28,
    );

    const chosenStation: StationIndex = hitBoar
      ? 0
      : pt.x < 118
        ? 0
        : pt.x < 246
          ? 1
          : 2;

    this.commandStation(chosenStation);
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
      this.pendingActionStation = null;
      if (this.phase === 'idle') this.start();
      return;
    }

    if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      this.keyRight = true;
      this.targetWalkX = null;
      this.pendingActionStation = null;
      if (this.phase === 'idle') this.start();
      return;
    }

    if (e.code === 'Digit1') {
      e.preventDefault();
      if (this.phase === 'idle') this.start();
      if (this.phase === 'playing') this.commandStation(0);
      return;
    }
    if (e.code === 'Digit2') {
      e.preventDefault();
      if (this.phase === 'idle') this.start();
      if (this.phase === 'playing') this.commandStation(1);
      return;
    }
    if (e.code === 'Digit3') {
      e.preventDefault();
      if (this.phase === 'idle') this.start();
      if (this.phase === 'playing') this.commandStation(2);
      return;
    }

    if (
      e.code === 'Space' ||
      e.code === 'Enter' ||
      e.code === 'ArrowUp' ||
      e.code === 'KeyW'
    ) {
      e.preventDefault();
      sfx.unlock();
      if (this.phase === 'idle') {
        this.start();
      } else if (this.phase === 'interlude') {
        if (this.interludeGraceTimer <= 0) {
          this.advanceFromInterlude();
        }
      } else if (this.phase === 'playing') {
        this.performStationAction(this.getNearestStation());
      }
    }
  }

  public handleKeyUp(e: KeyboardEvent): void {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      this.keyLeft = false;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      this.keyRight = false;
    }
  }

  public start(): void {
    if (this.phase === 'idle') {
      this.phase = 'playing';
      sfx.click();
    }
  }

  public pause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      sfx.setRainAmbience(false);
    }
  }

  public resume(): void {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastTimestamp = performance.now();
      sfx.setRainAmbience(this.rainActive);
    }
  }

  public restart(): void {
    this.resetWorld();
    this.phase = 'playing';
    this.emitHud(true);
  }

  public destroy(): void {
    sfx.setRainAmbience(false);
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  private resetWorld(): void {
    this.seasonIndex = 0;
    this.seasonElapsedSec = 0;
    this.interludeGraceTimer = 0;

    this.score = 0;
    this.kafalsEarned = 0;
    this.boarsShooed = 0;

    this.didaX = STATION_TARGETS[1];
    this.didaFacing = -1;
    this.didaMoving = false;
    this.targetWalkX = null;
    this.pendingActionStation = null;
    this.throwTimer = 0;
    this.actionCooldown = 0;
    this.keyLeft = false;
    this.keyRight = false;

    this.cropHealth = 100;
    this.bucketPlaced = true;
    this.bucketFill = 0;
    this.lanternLight = 100;

    const cfg = SEASON_CONFIGS[0];
    this.rainActive = false;
    sfx.setRainAmbience(false);
    this.rainTimer = randRange(cfg.rainIntervalMin, cfg.rainIntervalMax);
    this.boarTimer = 2.6;
    this.munchAudioCooldown = 0;
    this.boarAttackAudioCooldown = 0;
    this.footstepCooldown = 0.04;
    this.footstepAlt = false;
    this.shakeTimer = 0;

    this.boars = [];
    this.pebbles = [];
    this.rainDrops = [];
    this.scenery.reset(LOGICAL_WIDTH);
    this.particles = [];
    this.callouts = [];
  }

  private getNearestStation(): StationIndex {
    let best: StationIndex = 0;
    let bestDist = Infinity;
    for (let i = 0; i < STATION_TARGETS.length; i++) {
      const dist = Math.abs(this.didaX - STATION_TARGETS[i]);
      if (dist < bestDist) {
        bestDist = dist;
        best = i as StationIndex;
      }
    }
    return best;
  }

  private commandStation(station: StationIndex): void {
    const tx = STATION_TARGETS[station];
    if (Math.abs(this.didaX - tx) <= 18) {
      this.targetWalkX = null;
      this.pendingActionStation = null;
      this.performStationAction(station);
    } else {
      this.targetWalkX = tx;
      this.pendingActionStation = station;
    }
  }

  private performStationAction(station: StationIndex): void {
    if (this.actionCooldown > 0) return;
    this.actionCooldown = ACTION_COOLDOWN_SEC;

    if (station === 0) {
      // Terrace: Shoo approaching boars with throw-pebble animation
      const activeBoar = this.findTargetBoar();
      this.didaFacing = activeBoar && activeBoar.x > this.didaX ? 1 : -1;
      this.throwTimer = THROW_ANIM_SEC;
      sfx.didaShout(Math.random() < 0.5 ? 'hat' : 'aee');
      sfx.pebbleToss();

      if (activeBoar) {
        const startX = this.didaX + this.didaFacing * 10;
        const startY = this.groundY - 22;
        const targetX = activeBoar.x;
        const targetY = activeBoar.y - 12;
        const dx = targetX - startX;
        const dy = targetY - startY;
        const len = Math.max(1, Math.hypot(dx, dy));
        const speed = 260;

        this.pebbles.push({
          x: startX,
          y: startY,
          vx: (dx / len) * speed,
          vy: (dy / len) * speed,
          targetBoarId: activeBoar.id,
        });
        this.spawnCallout(this.didaX, this.groundY - 42, 'HAT!', '#FFF6E5');
      } else {
        this.cropHealth = Math.min(100, this.cropHealth + 3);
        this.spawnBurst(MANDUA_X, this.groundY - 12, 4, '#72B043');
        this.spawnCallout(MANDUA_X, this.groundY - 34, 'SAFE', '#72B043');
      }
      return;
    }

    if (station === 1) {
      // Eaves: Place or empty the brass bucket
      this.didaFacing = EAVES_X >= this.didaX ? 1 : -1;
      if (!this.bucketPlaced) {
        this.bucketPlaced = true;
        this.score += 15;
        sfx.bucketSet();
        this.spawnBurst(EAVES_X, this.groundY - 8, 5, '#D9A438');
        this.spawnCallout(EAVES_X, this.groundY - 32, 'BUCKET SET', '#D9A438');
      } else if (this.bucketFill >= 6) {
        const bonus = this.bucketFill >= 50 ? 25 : 15;
        if (this.bucketFill >= 55) {
          this.awardKafals(1);
        }
        this.bucketFill = 0;
        this.score += bonus;
        sfx.bucketSplash();
        this.spawnBurst(EAVES_X, this.groundY - 10, 8, '#7CC6FE');
        this.spawnCallout(EAVES_X, this.groundY - 34, `+${bonus}`, '#7CC6FE');
      } else {
        sfx.bucketTap();
        this.spawnCallout(EAVES_X, this.groundY - 30, 'CLEAR', '#ABA396');
      }
      return;
    }

    // Station 2: Doorstep Lantern — trim wick & refill kerosene warmth
    this.didaFacing = LANTERN_X >= this.didaX ? 1 : -1;
    const prev = this.lanternLight;
    this.lanternLight = Math.min(100, this.lanternLight + 38);
    if (this.lanternLight > prev + 1) {
      this.score += 15;
      sfx.lanternTrim();
      this.spawnBurst(LANTERN_X, this.groundY - 22, 7, '#F4B41A');
      this.spawnCallout(LANTERN_X, this.groundY - 38, 'LIT +', '#F4B41A');
    } else {
      sfx.click();
      this.spawnCallout(LANTERN_X, this.groundY - 36, 'BRIGHT', '#F4B41A');
    }
  }

  private findTargetBoar(): BoarEntity | undefined {
    const active = this.boars.filter((b) => b.state !== 'fleeing');
    if (active.length === 0) return undefined;
    active.sort(
      (a, b) => Math.abs(a.x - MANDUA_X) - Math.abs(b.x - MANDUA_X),
    );
    return active[0];
  }

  private awardKafals(amount: number): void {
    this.kafalsEarned += amount;
    this.callbacks.onKafalCollect?.(amount);
  }

  private spawnBurst(x: number, y: number, count: number, color: string): void {
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * Math.random();
      const speed = 28 + Math.random() * 58;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 20,
        vy: Math.sin(angle) * speed - 10,
        size: 2 + Math.floor(Math.random() * 2),
        color,
        life: 0.3 + Math.random() * 0.25,
        maxLife: 0.55,
      });
    }
  }

  private spawnCallout(x: number, y: number, text: string, color: string): void {
    this.callouts.push({
      x,
      y,
      text,
      color,
      life: 0.72,
      maxLife: 0.72,
    });
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      if (this.phase === 'playing') {
        this.elapsedMs += dt * 1000;
        this.scenery.update(dt, 28, LOGICAL_WIDTH);
        this.updatePlaying(dt);
      } else if (this.phase === 'idle' || this.phase === 'interlude') {
        this.elapsedMs += dt * 1000;
        this.scenery.update(dt, 20, LOGICAL_WIDTH);
        if (this.interludeGraceTimer > 0) {
          this.interludeGraceTimer = Math.max(0, this.interludeGraceTimer - dt);
        }
        this.updateParticles(dt);
      } else if (this.phase === 'gameover') {
        this.elapsedMs += dt * 1000;
        this.scenery.update(dt, 14, LOGICAL_WIDTH);
        this.updateParticles(dt);
        if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      }

      this.render();
      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  private updatePlaying(dt: number): void {
    const cfg = SEASON_CONFIGS[this.seasonIndex];
    this.seasonElapsedSec += dt;

    if (this.throwTimer > 0) this.throwTimer = Math.max(0, this.throwTimer - dt);
    if (this.actionCooldown > 0) this.actionCooldown = Math.max(0, this.actionCooldown - dt);
    if (this.munchAudioCooldown > 0) {
      this.munchAudioCooldown = Math.max(0, this.munchAudioCooldown - dt);
    }
    if (this.boarAttackAudioCooldown > 0) {
      this.boarAttackAudioCooldown = Math.max(0, this.boarAttackAudioCooldown - dt);
    }
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    // 1. Character movement (keyboard or tap-to-station auto-walk)
    const dirInput = (this.keyRight ? 1 : 0) - (this.keyLeft ? 1 : 0);
    if (dirInput !== 0) {
      this.didaX = clamp(
        this.didaX + dirInput * DIDA_WALK_SPEED * dt,
        42,
        LOGICAL_WIDTH - 42,
      );
      this.didaFacing = dirInput > 0 ? 1 : -1;
      this.didaMoving = true;
    } else if (this.targetWalkX !== null) {
      const diff = this.targetWalkX - this.didaX;
      const step = DIDA_WALK_SPEED * dt;
      if (Math.abs(diff) <= step) {
        this.didaX = this.targetWalkX;
        this.targetWalkX = null;
        this.didaMoving = false;
        if (this.pendingActionStation !== null) {
          const st = this.pendingActionStation;
          this.pendingActionStation = null;
          this.performStationAction(st);
        }
      } else {
        const sign = diff > 0 ? 1 : -1;
        this.didaX += sign * step;
        this.didaFacing = sign;
        this.didaMoving = true;
      }
    } else {
      this.didaMoving = false;
    }

    if (this.didaMoving) {
      this.footstepCooldown -= dt;
      if (this.footstepCooldown <= 0) {
        this.footstepCooldown = 0.21;
        sfx.footstepTrail(this.footstepAlt);
        this.footstepAlt = !this.footstepAlt;
      }
    } else {
      this.footstepCooldown = 0.04;
    }

    // 2. Boar spawns & updates
    this.boarTimer -= dt;
    if (this.boarTimer <= 0) {
      const fromRight = cfg.season === 3 && Math.random() < 0.28;
      this.boars.push({
        id: this.nextBoarId++,
        x: fromRight ? LOGICAL_WIDTH + 24 : -24,
        y: this.groundY + 2,
        dir: fromRight ? -1 : 1,
        speed: cfg.boarSpeed + Math.random() * 6,
        hp: cfg.boarHp,
        maxHp: cfg.boarHp,
        state: 'approaching',
        hitFlash: 0,
      });
      this.boarTimer = randRange(cfg.boarIntervalMin, cfg.boarIntervalMax);
    }

    for (const boar of this.boars) {
      if (boar.hitFlash > 0) boar.hitFlash = Math.max(0, boar.hitFlash - dt);
      if (boar.state === 'approaching') {
        boar.x += boar.dir * boar.speed * dt;
        if (Math.abs(boar.x - MANDUA_X) <= 18) {
          boar.state = 'eating';
          sfx.boarGrunt();
        }
      } else if (boar.state === 'eating') {
        this.cropHealth = Math.max(0, this.cropHealth - 9.2 * dt);
        if (this.munchAudioCooldown <= 0) {
          this.munchAudioCooldown = 0.45;
          sfx.cropMunch();
          this.spawnBurst(MANDUA_X, this.groundY - 12, 3, '#72B043');
        }
        if (this.boarAttackAudioCooldown <= 0) {
          this.boarAttackAudioCooldown = 2.4;
          sfx.boarGrunt();
        }
      } else {
        boar.x += boar.dir * (boar.speed * 2.4) * dt;
      }
    }
    this.boars = this.boars.filter(
      (b) => b.x > -64 && b.x < LOGICAL_WIDTH + 64,
    );

    // 3. Flying pebbles
    const remainingPebbles: PebbleEntity[] = [];
    for (const pebble of this.pebbles) {
      pebble.x += pebble.vx * dt;
      pebble.y += pebble.vy * dt;
      const target = this.boars.find(
        (b) => b.id === pebble.targetBoarId && b.state !== 'fleeing',
      );
      if (target && Math.hypot(pebble.x - target.x, pebble.y - (target.y - 12)) < 16) {
        target.hp -= 1;
        target.hitFlash = 0.14;
        sfx.pebbleHit();
        this.spawnBurst(target.x, target.y - 12, 6, '#EFE9DE');
        if (target.hp <= 0) {
          target.state = 'fleeing';
          target.dir = target.x < MANDUA_X ? -1 : 1;
          sfx.boarHurt(0.06);
          this.boarsShooed += 1;
          this.score += 30;
          if (this.boarsShooed % 2 === 0) {
            this.awardKafals(1);
          }
          this.spawnCallout(target.x, target.y - 28, '+30', '#F4B41A');
        } else {
          sfx.boarHurt(0.055);
          target.x -= target.dir * 16;
          this.score += 10;
        }
      } else if (pebble.x >= -10 && pebble.x <= LOGICAL_WIDTH + 10) {
        remainingPebbles.push(pebble);
      }
    }
    this.pebbles = remainingPebbles;

    // 4. Rain gusts & leaky eaves bucket
    this.rainTimer -= dt;
    if (this.rainTimer <= 0) {
      this.rainActive = !this.rainActive;
      sfx.setRainAmbience(this.rainActive);
      if (this.rainActive) {
        this.rainTimer = cfg.rainDurationSec;
        // Require placing bucket if rain begins while bucket is stowed in Season 2+
        if (cfg.season >= 2 && this.bucketFill < 5 && Math.random() < 0.65) {
          this.bucketPlaced = false;
        }
        this.spawnCallout(EAVES_X, this.groundY - 40, 'RAIN GUST', '#7CC6FE');
      } else {
        this.rainTimer = randRange(cfg.rainIntervalMin, cfg.rainIntervalMax);
      }
    }

    if (this.rainActive) {
      if (this.rainDrops.length < 28) {
        for (let i = 0; i < 3; i++) {
          this.rainDrops.push({
            x: Math.random() * LOGICAL_WIDTH,
            y: -8,
            speed: 220 + Math.random() * 80,
            len: 5 + Math.floor(Math.random() * 4),
          });
        }
      }

      if (this.bucketPlaced) {
        this.bucketFill += cfg.bucketFillRate * dt;
        if (this.bucketFill >= 100) {
          this.bucketFill = 64;
          this.lanternLight = Math.max(0, this.lanternLight - 9);
          this.shakeTimer = 0.16;
          sfx.bucketSplash();
          this.spawnBurst(EAVES_X, this.groundY - 6, 8, '#7CC6FE');
          this.spawnCallout(EAVES_X, this.groundY - 34, 'OVERFLOW!', '#E5484D');
        }
      } else {
        // Uncaught leak chills the courtyard warmth
        this.lanternLight = Math.max(0, this.lanternLight - 4.2 * dt);
      }
    }

    for (const drop of this.rainDrops) {
      drop.x -= 24 * dt;
      drop.y += drop.speed * dt;
    }
    this.rainDrops = this.rainDrops.filter((d) => d.y < this.groundY + 12);

    // 5. Doorstep lantern gradual dusk decay
    this.lanternLight = Math.max(0, this.lanternLight - cfg.lanternDrainPerSec * dt);

    // 6. Particles & callouts
    this.updateParticles(dt);

    // 7. Loss conditions
    if (this.cropHealth <= 0) {
      this.triggerGameOver(
        false,
        'Wild boars trampled the last mandua terrace.',
      );
      return;
    }

    if (this.lanternLight <= 0) {
      this.triggerGameOver(
        false,
        'The doorstep lantern dimmed out as dusk settled over the empty ridge.',
      );
      return;
    }

    // 8. Season progression
    if (this.seasonElapsedSec >= cfg.durationSec) {
      this.score += 100 * cfg.season;
      this.awardKafals(3);
      if (cfg.season < 3) {
        this.phase = 'interlude';
        this.interludeGraceTimer = 0.3;
        this.rainActive = false;
        sfx.setRainAmbience(false);
        this.rainDrops = [];
        this.boars = [];
        this.pebbles = [];
        sfx.phoneChime();
      } else {
        this.awardKafals(5);
        this.triggerGameOver(
          true,
          'Kept the mandua safe, the eaves dry, and the doorstep lantern lit through all 3 seasons.',
        );
        return;
      }
    }

    this.emitHud(false);
  }

  private advanceFromInterlude(): void {
    this.seasonIndex = Math.min(2, this.seasonIndex + 1);
    this.seasonElapsedSec = 0;
    const cfg = SEASON_CONFIGS[this.seasonIndex];
    this.rainActive = false;
    this.rainTimer = randRange(cfg.rainIntervalMin, cfg.rainIntervalMax);
    this.boarTimer = 2.4;
    this.cropHealth = Math.min(100, this.cropHealth + 18);
    this.lanternLight = Math.min(100, this.lanternLight + 20);
    this.phase = 'playing';
    sfx.click();
    this.emitHud(true);
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 150 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const c of this.callouts) {
      c.y -= 18 * dt;
      c.life -= dt;
    }
    this.callouts = this.callouts.filter((c) => c.life > 0);
  }

  private emitHud(force: boolean): void {
    const roundedScore = Math.floor(this.score);
    const seasonNum = SEASON_CONFIGS[this.seasonIndex].season;
    if (
      !force &&
      roundedScore === this.lastHudScore &&
      this.kafalsEarned === this.lastHudKafals &&
      seasonNum === this.lastHudSeason
    ) {
      return;
    }
    this.lastHudScore = roundedScore;
    this.lastHudKafals = this.kafalsEarned;
    this.lastHudSeason = seasonNum;
    this.bestScore = Math.max(this.bestScore, roundedScore);

    this.callbacks.onHudUpdate({
      score: roundedScore,
      kafals: this.kafalsEarned,
      bestScore: this.bestScore,
      distance: seasonNum,
      speedMultiplier: Number((1 + this.seasonIndex * 0.2).toFixed(1)),
    });
  }

  private triggerGameOver(survivedAll: boolean, summary: string): void {
    this.phase = 'gameover';
    sfx.setRainAmbience(false);
    if (survivedAll) {
      sfx.milestone();
    } else {
      this.shakeTimer = 0.24;
      sfx.gameOver(0.22);
    }

    const finalScore = Math.floor(this.score);
    const isNewHighScore = finalScore > this.initialBestScore;
    this.bestScore = Math.max(this.bestScore, finalScore);
    this.initialBestScore = this.bestScore;
    this.emitHud(true);

    this.callbacks.onGameOver({
      score: finalScore,
      kafals: this.kafalsEarned,
      isNewHighScore,
      distance: SEASON_CONFIGS[this.seasonIndex].season,
      badgeText: survivedAll
        ? '3 Seasons Survived'
        : `Season ${SEASON_CONFIGS[this.seasonIndex].season}`,
      summary,
    });
  }

  private render(): void {
    const cfg = SEASON_CONFIGS[this.seasonIndex];
    const seasonProgress = clamp(this.seasonElapsedSec / cfg.durationSec, 0, 1);
    const duskFactor =
      cfg.baseDusk + (cfg.maxDusk - cfg.baseDusk) * seasonProgress;

    const shakeMag = this.shakeTimer > 0 ? 3 * (this.shakeTimer / 0.24) : 0;
    const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    const character = getSelectedCharacter();

    renderPalayan(this.ctx, {
      timeMs: this.elapsedMs,
      logicalHeight: this.logicalHeight,
      groundY: this.groundY,
      phase: this.phase,
      character,
      season: cfg.season,
      seasonGarhwali: cfg.garhwaliName,
      seasonEnglish: cfg.englishName,
      seasonProgress,
      duskFactor,
      litNeighborWindows: cfg.litNeighborWindows,
      didaX: this.didaX,
      didaFacing: this.didaFacing,
      didaMoving: this.didaMoving,
      throwTimer: this.throwTimer,
      activeStation: this.getNearestStation(),
      cropHealth: this.cropHealth,
      rainActive: this.rainActive,
      bucketPlaced: this.bucketPlaced,
      bucketFill: this.bucketFill,
      lanternLight: this.lanternLight,
      boars: this.boars,
      pebbles: this.pebbles,
      rainDrops: this.rainDrops,
      sceneryClouds: this.scenery.clouds,
      particles: this.particles,
      callouts: this.callouts,
      shakeX,
      shakeY,
      interludeCard:
        this.phase === 'interlude' && (cfg.season === 1 || cfg.season === 2)
          ? getInterludeCall(cfg.season, character)
          : null,
    });
  }
}
