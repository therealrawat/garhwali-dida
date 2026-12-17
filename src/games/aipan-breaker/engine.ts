import { sfx } from '../../shared/audio';
import type { DidaAnimState } from '../../shared/dida/sprite';
import { updateBestWave } from '../../shared/storage';
import type {
  GameCallbacks,
  GameSessionController,
} from '../../shared/types';
import {
  BALL_RADIUS,
  BASE_BALL_SPEED,
  BISWAR_SCORE,
  DRAG_FOLLOW_GAIN,
  FIREBALL_DURATION_SEC,
  GERUA_SCORE,
  GHANTI_SCORE,
  INITIAL_LIVES,
  KAFAL_POWERUP_SCORE,
  KEYBOARD_PADDLE_SPEED,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MAX_BALL_SPEED,
  MAX_BALLS,
  MAX_SUBSTEP_PX,
  MIN_VERTICAL_RATIO,
  PADDLE_BOTTOM_OFFSET,
  PADDLE_HEIGHT,
  PADDLE_WIDTH,
  POWERUP_FALL_SPEED,
  POWERUP_SIZE,
  SPEED_BUMP_PER_WAVE,
  TOP_WALL_Y,
  WALL_MARGIN,
  WAVE_CLEAR_BONUS,
  WIDE_DURATION_SEC,
  WIDE_PADDLE_WIDTH,
} from './constants';
import { buildWaveBricks } from './patterns';
import { renderAipanBreaker } from './renderer';
import type {
  BallEntity,
  BreakerParticle,
  BrickEntity,
  FloatingText,
  PaddleState,
  PowerUpEntity,
  PowerUpKind,
  ShockwaveRing,
} from './types';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export class AipanBreakerEngine implements GameSessionController {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: GameCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedMs = 0;

  private status: 'idle' | 'playing' | 'paused' | 'gameover' = 'idle';
  private initialBestScore: number;
  private bestScore: number;
  private logicalHeight = LOGICAL_HEIGHT;

  // Paddle & input
  private paddle: PaddleState = {
    x: LOGICAL_WIDTH / 2 - PADDLE_WIDTH / 2,
    y: LOGICAL_HEIGHT - PADDLE_BOTTOM_OFFSET,
    width: PADDLE_WIDTH,
    height: PADDLE_HEIGHT,
  };
  private keyLeft = false;
  private keyRight = false;
  private pointerTargetX: number | null = null;
  private activePointerId: number | null = null;
  private pointerDownX = 0;
  private pointerMovedDist = 0;

  // Wave & progression
  private nextEntityId = 1;
  private wave = 1;
  private highestWaveCleared = 0;
  private patternName = 'CHOWKI DIAMOND';
  private lives = INITIAL_LIVES;
  private score = 0;
  private kafalsCollected = 0;
  private lastHudScore = -1;
  private lastHudKafals = -1;
  private brickCombo = 0;

  // Timers & resize
  private wideTimer = 0;
  private fireballTimer = 0;
  private didaCheerTimer = 0;
  private didaHurtTimer = 0;
  private shakeTimer = 0;
  private resizeObserver: ResizeObserver | null = null;

  // Entities
  private bricks: BrickEntity[] = [];
  private balls: BallEntity[] = [];
  private powerUps: PowerUpEntity[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private particles: BreakerParticle[] = [];
  private floatingTexts: FloatingText[] = [];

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
    this.syncViewportSize(false);
    this.loadWave(1, true);
    this.ctx.imageSmoothingEnabled = false;

    this.bindInputListeners();
    this.emitHud(true);
    this.startLoop();
  }

  private getTargetLogicalHeight(): number {
    const target = this.canvas.parentElement ?? this.canvas;
    const rect = target.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const aspect = rect.height / rect.width;
      return Math.max(200, Math.min(920, Math.round(LOGICAL_WIDTH * aspect)));
    }
    return LOGICAL_HEIGHT;
  }

  private syncViewportSize(shiftEntities: boolean): void {
    const nextHeight = this.getTargetLogicalHeight();
    this.logicalHeight = nextHeight;

    if (this.canvas.height !== nextHeight) {
      this.canvas.height = nextHeight;
      this.ctx.imageSmoothingEnabled = false;
    }

    const nextPaddleY = nextHeight - PADDLE_BOTTOM_OFFSET;
    const deltaY = nextPaddleY - this.paddle.y;
    this.paddle.y = nextPaddleY;

    if (shiftEntities && deltaY !== 0) {
      for (const ball of this.balls) {
        if (ball.docked) {
          ball.y = nextPaddleY - ball.radius - 0.5;
        }
      }
    }
  }

  private onResize = (): void => {
    this.syncViewportSize(true);
  };

  private canvasXFromEvent(e: PointerEvent): number {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return LOGICAL_WIDTH / 2;
    const rel = (e.clientX - rect.left) / rect.width;
    return clamp(rel * LOGICAL_WIDTH, WALL_MARGIN, LOGICAL_WIDTH - WALL_MARGIN);
  }

  private onPointerDown = (e: PointerEvent): void => {
    e.preventDefault();
    sfx.unlock();
    const x = this.canvasXFromEvent(e);
    this.activePointerId = e.pointerId;
    this.pointerTargetX = x;
    this.pointerDownX = x;
    this.pointerMovedDist = 0;

    if (this.status === 'idle') {
      this.start();
      this.launchDockedBalls();
      return;
    }

    if (this.status === 'playing' && e.pointerType === 'mouse') {
      this.launchDockedBalls();
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.status !== 'playing') return;
    if (e.pointerType === 'mouse' || this.activePointerId === e.pointerId) {
      const x = this.canvasXFromEvent(e);
      if (this.activePointerId === e.pointerId) {
        this.pointerMovedDist = Math.max(
          this.pointerMovedDist,
          Math.abs(x - this.pointerDownX),
        );
      }
      this.pointerTargetX = x;
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.activePointerId === e.pointerId) {
      // Touch tap (without large drag) launches docked ball cleanly
      if (
        this.status === 'playing' &&
        e.pointerType !== 'mouse' &&
        this.pointerMovedDist < 10
      ) {
        this.launchDockedBalls();
      }
      this.activePointerId = null;
      this.pointerTargetX = null;
    }
  };

  private bindInputListeners(): void {
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('resize', this.onResize);

    if (typeof ResizeObserver !== 'undefined') {
      const target = this.canvas.parentElement ?? this.canvas;
      this.resizeObserver = new ResizeObserver(() => {
        this.syncViewportSize(true);
      });
      this.resizeObserver.observe(target);
    }
  }

  private unbindInputListeners(): void {
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('resize', this.onResize);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  public handleKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      sfx.unlock();
      this.keyLeft = true;
      this.pointerTargetX = null;
      if (this.status === 'idle') this.start();
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      sfx.unlock();
      this.keyRight = true;
      this.pointerTargetX = null;
      if (this.status === 'idle') this.start();
    } else if (e.code === 'Space') {
      e.preventDefault();
      sfx.unlock();
      if (this.status === 'idle') {
        this.start();
        this.launchDockedBalls();
      } else if (this.status === 'playing') {
        this.launchDockedBalls();
      }
    }
  };

  public handleKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      this.keyLeft = false;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      this.keyRight = false;
    }
  };

  public start(): void {
    this.resetWorld();
    this.status = 'playing';
    sfx.start();
    this.emitHud(true);
  }

  public pause(): void {
    if (this.status === 'playing') {
      this.status = 'paused';
      this.shakeTimer = 0;
      this.keyLeft = false;
      this.keyRight = false;
      this.pointerTargetX = null;
      this.activePointerId = null;
    }
  }

  public resume(): void {
    if (this.status === 'paused') {
      this.status = 'playing';
      this.lastTimestamp = performance.now();
    }
  }

  public restart(): void {
    this.start();
  }

  public destroy(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.unbindInputListeners();
  }

  private getWaveBallSpeed(): number {
    return Math.min(
      MAX_BALL_SPEED,
      BASE_BALL_SPEED + (this.wave - 1) * SPEED_BUMP_PER_WAVE,
    );
  }

  private spawnDockedBall(): void {
    this.balls = [
      {
        id: this.nextEntityId++,
        x: this.paddle.x + this.paddle.width / 2,
        y: this.paddle.y - BALL_RADIUS - 0.5,
        vx: 0,
        vy: 0,
        radius: BALL_RADIUS,
        docked: true,
      },
    ];
  }

  private launchDockedBalls(): void {
    let launched = false;
    const speed = this.getWaveBallSpeed();
    for (const ball of this.balls) {
      if (ball.docked) {
        ball.docked = false;
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.45;
        ball.vx = Math.cos(angle) * speed;
        ball.vy = Math.sin(angle) * speed;
        launched = true;
      }
    }
    if (launched) {
      this.brickCombo = 0;
      sfx.paddleBounce();
    }
  }

  private loadWave(waveNumber: number, dockBall: boolean): void {
    this.wave = waveNumber;
    const { patternName, bricks } = buildWaveBricks(waveNumber);
    this.patternName = patternName;
    this.bricks = bricks;
    this.powerUps = [];
    this.brickCombo = 0;
    if (dockBall) {
      this.spawnDockedBall();
    }
  }

  private resetWorld(): void {
    this.syncViewportSize(false);
    this.paddle = {
      x: LOGICAL_WIDTH / 2 - PADDLE_WIDTH / 2,
      y: this.logicalHeight - PADDLE_BOTTOM_OFFSET,
      width: PADDLE_WIDTH,
      height: PADDLE_HEIGHT,
    };
    this.pointerTargetX = null;
    this.lives = INITIAL_LIVES;
    this.score = 0;
    this.kafalsCollected = 0;
    this.highestWaveCleared = 0;
    this.lastHudScore = -1;
    this.lastHudKafals = -1;

    this.wideTimer = 0;
    this.fireballTimer = 0;
    this.didaCheerTimer = 0;
    this.didaHurtTimer = 0;
    this.shakeTimer = 0;

    this.shockwaves = [];
    this.particles = [];
    this.floatingTexts = [];
    this.loadWave(1, true);
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      if (this.status === 'playing') {
        this.elapsedMs += dt * 1000;
        this.updatePlaying(dt);
      } else if (this.status === 'idle') {
        this.elapsedMs += dt * 1000;
      } else if (this.status === 'gameover') {
        this.elapsedMs += dt * 1000;
        this.updateEffects(dt);
        if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        if (this.didaHurtTimer > 0) this.didaHurtTimer = Math.max(0, this.didaHurtTimer - dt);
      }

      this.render();
      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  private updatePlaying(dt: number): void {
    // 1. Power-up & Dida timers
    if (this.wideTimer > 0) {
      this.wideTimer = Math.max(0, this.wideTimer - dt);
    }
    const targetWidth = this.wideTimer > 0 ? WIDE_PADDLE_WIDTH : PADDLE_WIDTH;
    if (this.paddle.width !== targetWidth) {
      const center = this.paddle.x + this.paddle.width / 2;
      this.paddle.width = targetWidth;
      this.paddle.x = center - targetWidth / 2;
    }

    if (this.fireballTimer > 0) {
      this.fireballTimer = Math.max(0, this.fireballTimer - dt);
    }
    if (this.didaCheerTimer > 0) {
      this.didaCheerTimer = Math.max(0, this.didaCheerTimer - dt);
    }
    if (this.didaHurtTimer > 0) {
      this.didaHurtTimer = Math.max(0, this.didaHurtTimer - dt);
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    // 2. Paddle steering
    const dir = (this.keyRight ? 1 : 0) - (this.keyLeft ? 1 : 0);
    if (dir !== 0) {
      this.paddle.x += dir * KEYBOARD_PADDLE_SPEED * dt;
    } else if (this.pointerTargetX !== null) {
      const targetLeft = this.pointerTargetX - this.paddle.width / 2;
      this.paddle.x += (targetLeft - this.paddle.x) * Math.min(1, dt * DRAG_FOLLOW_GAIN);
    }

    this.paddle.x = clamp(
      this.paddle.x,
      WALL_MARGIN + 2,
      LOGICAL_WIDTH - WALL_MARGIN - 2 - this.paddle.width,
    );

    // 3. Ball updates with sub-stepping
    for (const ball of this.balls) {
      if (ball.docked) {
        ball.x = this.paddle.x + this.paddle.width / 2;
        ball.y = this.paddle.y - ball.radius - 0.5;
        continue;
      }

      const speed = Math.hypot(ball.vx, ball.vy);
      const stepDist = speed * dt;
      const steps = Math.max(1, Math.ceil(stepDist / MAX_SUBSTEP_PX));
      const subDt = dt / steps;

      for (let s = 0; s < steps; s++) {
        this.stepBall(ball, subDt);
      }
    }

    // Prune balls that fell below bottom
    this.balls = this.balls.filter((b) => b.y - b.radius <= this.logicalHeight + 8);
    if (this.balls.length === 0) {
      this.handleLifeLost();
      if (this.status !== 'playing') return;
    }

    // 4. Falling Power-Ups & Paddle Collection
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const pu = this.powerUps[i];
      pu.y += pu.vy * dt;

      const hitPaddle =
        pu.x < this.paddle.x + this.paddle.width &&
        pu.x + pu.size > this.paddle.x &&
        pu.y < this.paddle.y + this.paddle.height &&
        pu.y + pu.size > this.paddle.y;

      if (hitPaddle) {
        this.applyPowerUp(pu);
        this.powerUps.splice(i, 1);
      } else if (pu.y > this.logicalHeight + 16) {
        this.powerUps.splice(i, 1);
      }
    }

    // 5. Brick flash timers & wave clear check
    for (const brick of this.bricks) {
      if (brick.hitFlashTimer > 0) {
        brick.hitFlashTimer = Math.max(0, brick.hitFlashTimer - dt);
      }
    }

    const remainingBreakable = this.bricks.some((b) => b.kind !== 'pathal');
    if (!remainingBreakable) {
      this.advanceWave();
    }

    this.updateEffects(dt);
    this.emitHud(false);
  }

  private normalizeBallVelocity(ball: BallEntity, targetSpeed: number): void {
    const mag = Math.hypot(ball.vx, ball.vy) || 1;
    let nx = ball.vx / mag;
    let ny = ball.vy / mag;

    // Enforce minimum vertical ratio so ball never bounces endlessly horizontally
    if (Math.abs(ny) < MIN_VERTICAL_RATIO) {
      const signY = ny < 0 ? -1 : 1;
      const signX = nx < 0 ? -1 : 1;
      ny = signY * MIN_VERTICAL_RATIO;
      nx = signX * Math.sqrt(1 - ny * ny);
    }

    ball.vx = nx * targetSpeed;
    ball.vy = ny * targetSpeed;
  }

  private stepBall(ball: BallEntity, subDt: number): void {
    ball.x += ball.vx * subDt;
    ball.y += ball.vy * subDt;

    const minX = WALL_MARGIN + ball.radius;
    const maxX = LOGICAL_WIDTH - WALL_MARGIN - ball.radius;
    const minY = TOP_WALL_Y + ball.radius;

    // Wall collisions
    if (ball.x <= minX) {
      ball.x = minX;
      ball.vx = Math.abs(ball.vx);
      this.normalizeBallVelocity(ball, Math.hypot(ball.vx, ball.vy));
      sfx.land();
    } else if (ball.x >= maxX) {
      ball.x = maxX;
      ball.vx = -Math.abs(ball.vx);
      this.normalizeBallVelocity(ball, Math.hypot(ball.vx, ball.vy));
      sfx.land();
    }

    if (ball.y <= minY) {
      ball.y = minY;
      ball.vy = Math.abs(ball.vy);
      this.normalizeBallVelocity(ball, Math.hypot(ball.vx, ball.vy));
      sfx.land();
    }

    // Paddle collision (only when moving downward)
    if (
      ball.vy > 0 &&
      ball.x + ball.radius >= this.paddle.x &&
      ball.x - ball.radius <= this.paddle.x + this.paddle.width &&
      ball.y + ball.radius >= this.paddle.y &&
      ball.y - ball.radius <= this.paddle.y + this.paddle.height
    ) {
      ball.y = this.paddle.y - ball.radius - 0.5;
      const paddleCenter = this.paddle.x + this.paddle.width / 2;
      const hitOffset = clamp(
        (ball.x - paddleCenter) / (this.paddle.width / 2),
        -1,
        1,
      );
      const speed = Math.max(
        this.getWaveBallSpeed(),
        Math.hypot(ball.vx, ball.vy),
      );
      const bounceAngle = -Math.PI / 2 + hitOffset * (Math.PI * 0.36);
      ball.vx = Math.cos(bounceAngle) * speed;
      ball.vy = Math.sin(bounceAngle) * speed;
      this.brickCombo = 0;

      if (Math.abs(hitOffset) > 0.72) {
        this.didaCheerTimer = 0.4;
      }
      sfx.paddleBounce();
      this.spawnParticles(ball.x, this.paddle.y, 4, '#EFE9DE');
      return;
    }

    // Brick collisions
    const fireball = this.fireballTimer > 0;
    for (let i = this.bricks.length - 1; i >= 0; i--) {
      const brick = this.bricks[i];
      const closestX = clamp(ball.x, brick.x, brick.x + brick.width);
      const closestY = clamp(ball.y, brick.y, brick.y + brick.height);
      const dx = ball.x - closestX;
      const dy = ball.y - closestY;

      if (dx * dx + dy * dy <= ball.radius * ball.radius) {
        // Reflect unless Buransh Fireball slices through breakable brick
        if (!fireball || brick.kind === 'pathal') {
          const overlapLeft = ball.x + ball.radius - brick.x;
          const overlapRight = brick.x + brick.width - (ball.x - ball.radius);
          const overlapTop = ball.y + ball.radius - brick.y;
          const overlapBottom = brick.y + brick.height - (ball.y - ball.radius);
          const minOverlapX = Math.min(overlapLeft, overlapRight);
          const minOverlapY = Math.min(overlapTop, overlapBottom);

          if (minOverlapX < minOverlapY) {
            ball.vx = -ball.vx;
            ball.x += overlapLeft < overlapRight ? -minOverlapX : minOverlapX;
          } else {
            ball.vy = -ball.vy;
            ball.y += overlapTop < overlapBottom ? -minOverlapY : minOverlapY;
          }
          this.normalizeBallVelocity(ball, Math.hypot(ball.vx, ball.vy));
        }

        this.handleBrickHit(i, fireball);
        if (!fireball) break;
      }
    }
  }

  private handleBrickHit(brickIndex: number, fireball: boolean): void {
    const brick = this.bricks[brickIndex];
    if (brick.kind === 'pathal') {
      brick.hitFlashTimer = 0.1;
      sfx.land();
      this.spawnParticles(
        brick.x + brick.width / 2,
        brick.y + brick.height / 2,
        3,
        '#9CA3AF',
      );
      return;
    }

    brick.hp -= fireball ? 2 : 1;
    brick.hitFlashTimer = 0.1;

    if (brick.hp > 0) {
      sfx.brickTap(0);
      this.spawnParticles(
        brick.x + brick.width / 2,
        brick.y + brick.height / 2,
        4,
        '#EFE9DE',
      );
      return;
    }

    // Brick shattered
    this.bricks.splice(brickIndex, 1);
    this.brickCombo = Math.min(8, this.brickCombo + 1);
    const cx = brick.x + brick.width / 2;
    const cy = brick.y + brick.height / 2;

    if (brick.kind === 'ghanti') {
      this.score += GHANTI_SCORE;
      this.didaCheerTimer = 0.55;
      sfx.ghantiChime();
      this.shockwaves.push({
        x: cx,
        y: cy,
        radius: 6,
        maxRadius: 36,
        life: 0.35,
        maxLife: 0.35,
      });
      this.spawnParticles(cx, cy, 10, '#F4B41A');
      this.floatingTexts.push({
        x: cx - 10,
        y: cy,
        text: `+${GHANTI_SCORE}`,
        color: '#F4B41A',
        life: 0.65,
      });
      this.spawnPowerUp(cx - POWERUP_SIZE / 2, cy, true);
    } else if (brick.kind === 'biswar') {
      this.score += BISWAR_SCORE;
      sfx.brickTap(this.brickCombo);
      this.spawnParticles(cx, cy, 7, '#EFE9DE');
      if (Math.random() < 0.28) {
        this.spawnPowerUp(cx - POWERUP_SIZE / 2, cy, false);
      }
    } else {
      this.score += GERUA_SCORE;
      sfx.brickTap(this.brickCombo);
      this.spawnParticles(cx, cy, 6, '#C94240');
      if (Math.random() < 0.18) {
        this.spawnPowerUp(cx - POWERUP_SIZE / 2, cy, false);
      }
    }
  }

  private spawnPowerUp(x: number, y: number, guaranteedRich: boolean): void {
    const clampedX = clamp(
      x,
      WALL_MARGIN + 4,
      LOGICAL_WIDTH - WALL_MARGIN - 4 - POWERUP_SIZE,
    );
    const roll = Math.random();
    let kind: PowerUpKind = 'kafal';

    if (guaranteedRich) {
      if (roll < 0.28) kind = 'kafal-burst';
      else if (roll < 0.56) kind = 'multiball';
      else if (roll < 0.8) kind = 'wide';
      else kind = 'fireball';
    } else {
      if (roll < 0.48) kind = 'kafal';
      else if (roll < 0.66) kind = 'wide';
      else if (roll < 0.84) kind = 'multiball';
      else if (roll < 0.94) kind = 'fireball';
      else kind = 'kafal-burst';
    }

    this.powerUps.push({
      id: this.nextEntityId++,
      kind,
      x: clampedX,
      y,
      size: POWERUP_SIZE,
      vy: POWERUP_FALL_SPEED,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private applyPowerUp(pu: PowerUpEntity): void {
    const cx = pu.x + pu.size / 2;
    const cy = pu.y;
    this.didaCheerTimer = 0.55;

    switch (pu.kind) {
      case 'kafal':
        this.kafalsCollected += 1;
        this.score += KAFAL_POWERUP_SCORE;
        this.callbacks.onKafalCollect?.(1);
        sfx.kafal();
        this.floatingTexts.push({
          x: cx - 6,
          y: cy - 6,
          text: '+1',
          color: '#FF8596',
          life: 0.6,
        });
        break;

      case 'kafal-burst':
        this.kafalsCollected += 3;
        this.score += KAFAL_POWERUP_SCORE * 3;
        this.callbacks.onKafalCollect?.(3);
        sfx.goldenKafal();
        this.floatingTexts.push({
          x: cx - 8,
          y: cy - 6,
          text: '+3',
          color: '#F4B41A',
          life: 0.75,
        });
        break;

      case 'multiball':
        this.splitMultiball();
        sfx.multiballSplit();
        this.floatingTexts.push({
          x: cx - 22,
          y: cy - 6,
          text: 'TRI-BELL',
          color: '#F4B41A',
          life: 0.8,
        });
        break;

      case 'wide':
        this.wideTimer = WIDE_DURATION_SEC;
        sfx.powerUp();
        this.floatingTexts.push({
          x: cx - 14,
          y: cy - 6,
          text: 'WIDE',
          color: '#EFE9DE',
          life: 0.8,
        });
        break;

      case 'fireball':
        this.fireballTimer = FIREBALL_DURATION_SEC;
        sfx.powerUp();
        this.floatingTexts.push({
          x: cx - 20,
          y: cy - 6,
          text: 'BURANSH',
          color: '#FF8596',
          life: 0.8,
        });
        break;
    }

    this.spawnParticles(cx, cy, 8, '#F4B41A');
  }

  private splitMultiball(): void {
    const source = this.balls.find((b) => !b.docked) ?? this.balls[0];
    if (!source) return;

    if (source.docked) {
      this.launchDockedBalls();
    }

    const speed = Math.max(
      this.getWaveBallSpeed(),
      Math.hypot(source.vx, source.vy),
    );
    const baseAngle = Math.atan2(source.vy, source.vx);
    const offsets = [-0.34, 0.34];

    for (const delta of offsets) {
      if (this.balls.length >= MAX_BALLS) break;
      const angle = baseAngle + delta;
      this.balls.push({
        id: this.nextEntityId++,
        x: source.x,
        y: source.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: BALL_RADIUS,
        docked: false,
      });
    }
  }

  private advanceWave(): void {
    this.highestWaveCleared = Math.max(this.highestWaveCleared, this.wave);
    updateBestWave('aipan-breaker', this.highestWaveCleared);
    this.score += WAVE_CLEAR_BONUS;
    this.didaCheerTimer = 1.0;
    sfx.waveClear();

    this.floatingTexts.push({
      x: LOGICAL_WIDTH / 2 - 44,
      y: Math.round(this.logicalHeight * 0.45),
      text: `WAVE ${this.wave} CLEAR`,
      color: '#F4B41A',
      life: 1.1,
    });

    this.loadWave(this.wave + 1, true);
  }

  private handleLifeLost(): void {
    this.lives -= 1;
    this.wideTimer = 0;
    this.fireballTimer = 0;
    this.powerUps = [];
    this.didaHurtTimer = 0.6;
    this.shakeTimer = 0.25;

    if (this.lives <= 0) {
      this.triggerGameOver();
      return;
    }

    sfx.hurt();
    this.spawnDockedBall();
    this.emitHud(true);
  }

  private updateEffects(dt: number): void {
    for (const sw of this.shockwaves) {
      sw.life -= dt;
      const progress = 1 - sw.life / sw.maxLife;
      sw.radius = 6 + (sw.maxRadius - 6) * progress;
    }
    this.shockwaves = this.shockwaves.filter((s) => s.life > 0);

    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const ft of this.floatingTexts) {
      ft.y -= 24 * dt;
      ft.life -= dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);
  }

  private spawnParticles(
    x: number,
    y: number,
    count: number,
    color: string,
  ): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 115,
        vy: -35 - Math.random() * 80,
        size: Math.random() < 0.5 ? 2 : 3,
        color,
        life: 0.3 + Math.random() * 0.22,
      });
    }
  }

  private emitHud(force: boolean): void {
    if (
      !force &&
      this.score === this.lastHudScore &&
      this.kafalsCollected === this.lastHudKafals
    ) {
      return;
    }
    this.lastHudScore = this.score;
    this.lastHudKafals = this.kafalsCollected;
    this.bestScore = Math.max(this.bestScore, this.score);

    this.callbacks.onHudUpdate({
      score: this.score,
      kafals: this.kafalsCollected,
      bestScore: this.bestScore,
      distance: this.wave,
      speedMultiplier: Number(
        (this.getWaveBallSpeed() / BASE_BALL_SPEED).toFixed(1),
      ),
    });
  }

  private triggerGameOver(): void {
    this.status = 'gameover';
    sfx.hurt();
    sfx.gameOver(0.24);

    const bestWave = updateBestWave('aipan-breaker', this.highestWaveCleared);
    const isNewHighScore = this.score > this.initialBestScore;
    this.bestScore = Math.max(this.bestScore, this.score);
    this.initialBestScore = this.bestScore;

    this.emitHud(true);
    this.callbacks.onGameOver({
      score: this.score,
      kafals: this.kafalsCollected,
      isNewHighScore,
      distance: this.wave,
      summary: `Reached Wave ${this.wave} (${this.patternName}) · Best cleared: ${bestWave}.`,
    });
  }

  private getDidaAnimState(): DidaAnimState {
    if (this.status === 'gameover' || this.didaHurtTimer > 0) return 'hurt';
    if (this.didaCheerTimer > 0) return 'jump';
    return 'idle';
  }

  private render(): void {
    const shakeMag = this.shakeTimer > 0 ? 4 * (this.shakeTimer / 0.25) : 0;
    const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    renderAipanBreaker(this.ctx, {
      timeMs: this.elapsedMs,
      logicalHeight: this.logicalHeight,
      wave: this.wave,
      patternName: this.patternName,
      lives: this.lives,
      paddle: this.paddle,
      balls: this.balls,
      bricks: this.bricks,
      powerUps: this.powerUps,
      shockwaves: this.shockwaves,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      wideTimer: this.wideTimer,
      fireballTimer: this.fireballTimer,
      didaState: this.getDidaAnimState(),
      didaFlash: this.didaHurtTimer > 0 && Math.floor(this.elapsedMs / 75) % 2 === 0,
      shakeX,
      shakeY,
      isIdlePrompt: this.status === 'idle',
      hasDockedBall: this.balls.some((b) => b.docked),
    });
  }
}
