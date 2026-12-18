import { sfx } from '../../shared/audio';
import type { DidaAnimState } from '../../shared/dida/sprite';
import { runnerAssets } from '../../shared/runnerAssets';
import { ParallaxSceneryPool } from '../../shared/runnerScenery';
import { getSelectedCharacter } from '../../shared/storage';
import type {
  GameCallbacks,
  GameSessionController,
} from '../../shared/types';
import {
  BASE_SPEED,
  COYOTE_TIME_SEC,
  DIDA_HEIGHT,
  DIDA_HITBOX,
  DIDA_WIDTH,
  DIDA_X,
  FAST_FALL_MULT,
  GOLDEN_KAFAL_SCORE,
  GRAVITY,
  GROUND_OFFSET_FROM_BOTTOM,
  JUMP_BUFFER_SEC,
  JUMP_CUT_MULT,
  JUMP_VELOCITY,
  KAFAL_SCORE,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MAX_FALL_SPEED,
  MAX_SPEED,
  METERS_PER_PIXEL,
  MILESTONE_METERS,
  SPEED_ACCEL_PER_SEC,
} from './constants';
import {
  type FloatingText,
  type Particle,
  renderKafalRunner,
} from './renderer';
import {
  type KafalItem,
  type Obstacle,
  PatternSpawner,
  type Platform,
} from './spawner';

export class KafalRunnerEngine implements GameSessionController {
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
  private groundY = LOGICAL_HEIGHT - GROUND_OFFSET_FROM_BOTTOM;

  // Player state
  private didaY = this.groundY - DIDA_HEIGHT;
  private didaVy = 0;
  private onGround = true;
  private onPlatform = false;
  private footstepTimer = 0.14;
  private footstepAlt = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private fastFall = false;
  private hurtTimer = 0;

  // World & progression
  private speed = BASE_SPEED;
  private scrollDistancePx = 0;
  private distanceMeters = 0;
  private nextMilestone = MILESTONE_METERS;
  private kafalsCollected = 0;
  private bonusScore = 0;
  private lastHudScore = -1;
  private lastHudKafals = -1;

  // Entities
  private spawner = new PatternSpawner();
  private scenery = new ParallaxSceneryPool(LOGICAL_WIDTH);
  private obstacles: Obstacle[] = [];
  private platforms: Platform[] = [];
  private kafals: KafalItem[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  // Screen shake & resize
  private shakeTimer = 0;
  private touchStartY: number | null = null;
  private resizeObserver: ResizeObserver | null = null;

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
    this.ctx.imageSmoothingEnabled = false;
    void runnerAssets.ensureGameLoaded('kafal-runner');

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
    const nextGroundY = Math.min(
      nextHeight - GROUND_OFFSET_FROM_BOTTOM,
      Math.round(nextHeight * 0.8),
    );
    const deltaY = nextGroundY - this.groundY;

    this.logicalHeight = nextHeight;
    this.groundY = nextGroundY;

    if (this.canvas.height !== nextHeight) {
      this.canvas.height = nextHeight;
      this.ctx.imageSmoothingEnabled = false;
    }

    if (shiftEntities && deltaY !== 0) {
      this.didaY += deltaY;
      for (const o of this.obstacles) o.y += deltaY;
      for (const p of this.platforms) p.y += deltaY;
      for (const k of this.kafals) k.y += deltaY;
      for (const pt of this.particles) pt.y += deltaY;
      for (const ft of this.floatingTexts) ft.y += deltaY;
    } else if (!shiftEntities) {
      this.didaY = this.groundY - DIDA_HEIGHT;
    }
  }

  private onResize = (): void => {
    this.syncViewportSize(true);
  };

  private onPointerDown = (e: PointerEvent): void => {
    e.preventDefault();
    sfx.unlock();

    if (this.status === 'idle') {
      this.start();
      return;
    }
    if (this.status !== 'playing') return;

    this.touchStartY = e.clientY;
    this.pressJump();
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.status !== 'playing' || this.touchStartY === null) return;
    if (e.clientY - this.touchStartY > 28 && !this.onGround) {
      this.fastFall = true;
    }
  };

  private onPointerUp = (): void => {
    this.touchStartY = null;
    this.releaseJump();
    this.fastFall = false;
  };

  private bindInputListeners(): void {
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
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
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('resize', this.onResize);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  public handleKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      sfx.unlock();
      if (this.status === 'idle') {
        this.start();
        return;
      }
      if (this.status === 'playing') {
        this.pressJump();
      }
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      if (this.status === 'playing') {
        this.fastFall = true;
      }
    }
  };

  public handleKeyUp = (e: KeyboardEvent): void => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      this.releaseJump();
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      this.fastFall = false;
    }
  };

  private pressJump(): void {
    this.jumpBufferTimer = JUMP_BUFFER_SEC;
    this.tryExecuteJump();
  }

  private releaseJump(): void {
    if (this.didaVy < -120) {
      this.didaVy *= JUMP_CUT_MULT;
    }
  }

  private tryExecuteJump(): void {
    if (this.jumpBufferTimer > 0 && (this.onGround || this.coyoteTimer > 0)) {
      this.didaVy = JUMP_VELOCITY;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.fastFall = false;
      sfx.jump();
      this.spawnDust(DIDA_X + DIDA_WIDTH * 0.45, this.didaY + DIDA_HEIGHT, 6, '#D9CBB8');
    }
  }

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
      this.fastFall = false;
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

  private resetWorld(): void {
    this.syncViewportSize(false);
    this.didaY = this.groundY - DIDA_HEIGHT;
    this.didaVy = 0;
    this.onGround = true;
    this.onPlatform = false;
    this.footstepTimer = 0.14;
    this.footstepAlt = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.fastFall = false;
    this.hurtTimer = 0;

    this.speed = BASE_SPEED;
    this.scrollDistancePx = 0;
    this.distanceMeters = 0;
    this.nextMilestone = MILESTONE_METERS;
    this.kafalsCollected = 0;
    this.bonusScore = 0;
    this.lastHudScore = -1;
    this.lastHudKafals = -1;

    this.spawner.reset();
    this.scenery.reset(LOGICAL_WIDTH);
    this.obstacles = [];
    this.platforms = [];
    this.kafals = [];
    this.particles = [];
    this.floatingTexts = [];
    this.shakeTimer = 0;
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
        // Gentle scenic scroll in attract/idle mode
        this.scrollDistancePx += 36 * dt;
        this.scenery.update(dt, 36, LOGICAL_WIDTH);
      } else if (this.status === 'gameover') {
        this.elapsedMs += dt * 1000;
        this.updateParticles(dt);
        if (this.shakeTimer > 0) {
          this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        }
        if (this.hurtTimer > 0) {
          this.hurtTimer = Math.max(0, this.hurtTimer - dt);
        }
      }

      this.render();
      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  private updatePlaying(dt: number): void {
    // Speed ramp
    this.speed = Math.min(MAX_SPEED, this.speed + SPEED_ACCEL_PER_SEC * dt);
    const dx = this.speed * dt;
    this.scrollDistancePx += dx;
    this.scenery.update(dt, this.speed, LOGICAL_WIDTH);
    this.distanceMeters = Math.floor(this.scrollDistancePx * METERS_PER_PIXEL);

    if (this.distanceMeters >= this.nextMilestone) {
      this.floatingTexts.push({
        x: LOGICAL_WIDTH / 2 - 28,
        y: Math.round(this.groundY * 0.34),
        text: `${this.nextMilestone} m`,
        color: '#F4B41A',
        life: 1.1,
        maxLife: 1.1,
      });
      this.nextMilestone += MILESTONE_METERS;
      sfx.milestone();
    }

    // Timers
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
    if (this.coyoteTimer > 0) this.coyoteTimer -= dt;

    // Player vertical physics
    const prevBottom = this.didaY + DIDA_HEIGHT;
    const gravMult = this.fastFall ? FAST_FALL_MULT : 1;
    this.didaVy = Math.min(MAX_FALL_SPEED, this.didaVy + GRAVITY * gravMult * dt);
    this.didaY += this.didaVy * dt;

    let landedThisFrame = false;
    let landedOnPlatform = false;
    const wasOnGround = this.onGround;
    this.onGround = false;
    this.onPlatform = false;

    // Scroll platforms & check one-way top landings
    for (const plat of this.platforms) {
      plat.x -= dx;
      const footLeft = DIDA_X + DIDA_HITBOX.offsetX;
      const footRight = footLeft + DIDA_HITBOX.width;
      const currBottom = this.didaY + DIDA_HEIGHT;

      if (
        this.didaVy >= 0 &&
        footRight > plat.x + 2 &&
        footLeft < plat.x + plat.width - 2 &&
        prevBottom <= plat.y + 4 &&
        currBottom >= plat.y
      ) {
        this.didaY = plat.y - DIDA_HEIGHT;
        this.didaVy = 0;
        this.onGround = true;
        this.onPlatform = true;
        landedOnPlatform = true;
        landedThisFrame = !wasOnGround;
      }
    }

    // Ground collision
    if (this.didaY + DIDA_HEIGHT >= this.groundY) {
      this.didaY = this.groundY - DIDA_HEIGHT;
      this.didaVy = 0;
      this.onGround = true;
      this.onPlatform = false;
      landedOnPlatform = false;
      landedThisFrame = !wasOnGround;
    }

    if (this.onGround) {
      this.coyoteTimer = COYOTE_TIME_SEC;
      if (landedThisFrame) {
        if (landedOnPlatform) {
          sfx.woodLand();
        } else {
          sfx.land();
        }
        this.spawnDust(DIDA_X + DIDA_WIDTH * 0.45, this.didaY + DIDA_HEIGHT, 4, '#C6A885');
      }

      // Rhythmic trail footsteps (wood knock on machan bridges, earthy step on trail)
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        const paceScale = Math.max(0.65, Math.min(1.0, BASE_SPEED / Math.max(1, this.speed)));
        this.footstepTimer = 0.22 * paceScale;
        if (this.onPlatform) {
          sfx.woodLand();
        } else {
          sfx.footstepTrail(this.footstepAlt);
          this.footstepAlt = !this.footstepAlt;
        }
      }

      this.tryExecuteJump();
    }

    // Spawn & scroll world entities
    this.spawner.advanceWorld(dx);
    this.spawner.update(
      this.speed,
      this.distanceMeters,
      this.groundY,
      this.obstacles,
      this.platforms,
      this.kafals,
    );

    const playerBox = {
      x: DIDA_X + DIDA_HITBOX.offsetX,
      y: this.didaY + DIDA_HITBOX.offsetY,
      w: DIDA_HITBOX.width,
      h: DIDA_HITBOX.height,
    };

    // Scroll & collide Kafal berries
    for (const item of this.kafals) {
      item.x -= dx;
      if (!item.collected) {
        const hit =
          playerBox.x < item.x + item.size &&
          playerBox.x + playerBox.w > item.x &&
          playerBox.y < item.y + item.size &&
          playerBox.y + playerBox.h > item.y;

        if (hit) {
          item.collected = true;
          const amount = item.golden ? 3 : 1;
          const pts = item.golden ? GOLDEN_KAFAL_SCORE : KAFAL_SCORE;
          this.kafalsCollected += amount;
          this.bonusScore += pts;
          this.callbacks.onKafalCollect?.(amount);

          if (item.golden) {
            sfx.goldenKafal();
            this.spawnDust(item.x + 6, item.y + 6, 10, '#F4B41A');
            this.floatingTexts.push({
              x: item.x,
              y: item.y - 6,
              text: '+3',
              color: '#F4B41A',
              life: 0.7,
              maxLife: 0.7,
            });
          } else {
            sfx.kafal();
            this.spawnDust(item.x + 5, item.y + 5, 7, '#FF758F');
            this.floatingTexts.push({
              x: item.x,
              y: item.y - 4,
              text: '+1',
              color: '#FF8596',
              life: 0.55,
              maxLife: 0.55,
            });
          }
        }
      }
    }

    // Scroll & collide obstacles
    for (const obs of this.obstacles) {
      obs.x -= dx * (obs.kind === 'crow' ? 1.12 : 1);
      const ox = obs.x + obs.hitboxInsetX;
      const oy = obs.y + obs.hitboxInsetY;
      const ow = obs.width - obs.hitboxInsetX * 2;
      const oh = obs.height - obs.hitboxInsetY * 2;

      const collided =
        playerBox.x < ox + ow &&
        playerBox.x + playerBox.w > ox &&
        playerBox.y < oy + oh &&
        playerBox.y + playerBox.h > oy;

      if (collided) {
        this.triggerGameOver(obs.kind);
        return;
      }
    }

    // Prune off-screen entities
    this.obstacles = this.obstacles.filter((o) => o.x + o.width > -40);
    this.platforms = this.platforms.filter((p) => p.x + p.width > -40);
    this.kafals = this.kafals.filter((k) => !k.collected && k.x + k.size > -30);

    this.updateParticles(dt);
    this.emitHud(false);
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const ft of this.floatingTexts) {
      ft.y -= 28 * dt;
      ft.life -= dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);
  }

  private spawnDust(
    x: number,
    y: number,
    count: number,
    color: string,
  ): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 110,
        vy: -40 - Math.random() * 85,
        size: Math.random() < 0.5 ? 2 : 3,
        color,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
      });
    }
  }

  private currentScore(): number {
    return this.distanceMeters * 2 + this.bonusScore;
  }

  private emitHud(force: boolean): void {
    const score = this.currentScore();
    if (
      !force &&
      score === this.lastHudScore &&
      this.kafalsCollected === this.lastHudKafals
    ) {
      return;
    }
    this.lastHudScore = score;
    this.lastHudKafals = this.kafalsCollected;
    this.bestScore = Math.max(this.bestScore, score);

    this.callbacks.onHudUpdate({
      score,
      kafals: this.kafalsCollected,
      bestScore: this.bestScore,
      distance: this.distanceMeters,
      speedMultiplier: Number((this.speed / BASE_SPEED).toFixed(1)),
    });
  }

  private triggerGameOver(obstacleKind?: Obstacle['kind']): void {
    this.status = 'gameover';
    this.hurtTimer = 0.5;
    this.shakeTimer = 0.28;
    if (obstacleKind === 'boulder') {
      sfx.stoneCrash();
    } else if (obstacleKind === 'log') {
      sfx.woodBump();
    } else if (obstacleKind === 'bush') {
      sfx.footstepBush();
      sfx.hurt();
    } else if (obstacleKind === 'crow') {
      sfx.crowHit();
    } else {
      sfx.hurt();
    }
    sfx.gameOver(0.24);
    this.spawnDust(
      DIDA_X + DIDA_WIDTH * 0.5,
      this.didaY + DIDA_HEIGHT * 0.5,
      14,
      '#FFF6E5',
    );

    const finalScore = this.currentScore();
    const isNewHighScore = finalScore > this.initialBestScore;
    this.bestScore = Math.max(this.bestScore, finalScore);
    this.initialBestScore = this.bestScore;

    this.emitHud(true);
    this.callbacks.onGameOver({
      score: finalScore,
      kafals: this.kafalsCollected,
      isNewHighScore,
      distance: this.distanceMeters,
      summary: `Covered ${this.distanceMeters} m along the Himalayan ridge.`,
    });
  }

  private getDidaAnimState(): DidaAnimState {
    if (this.status === 'gameover') return 'hurt';
    if (this.status === 'idle') return 'idle';
    if (!this.onGround) {
      return this.didaVy < 0 ? 'jump' : 'fall';
    }
    return 'run';
  }

  private render(): void {
    const shakeMag = this.shakeTimer > 0 ? 4 * (this.shakeTimer / 0.28) : 0;
    const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    renderKafalRunner(this.ctx, {
      timeMs: this.elapsedMs,
      logicalHeight: this.logicalHeight,
      groundY: this.groundY,
      scrollDistancePx: this.scrollDistancePx,
      distanceMeters: this.distanceMeters,
      didaX: DIDA_X,
      didaY: this.didaY,
      didaState: this.getDidaAnimState(),
      didaFlash: this.hurtTimer > 0 && Math.floor(this.elapsedMs / 75) % 2 === 0,
      character: getSelectedCharacter(),
      obstacles: this.obstacles,
      platforms: this.platforms,
      kafals: this.kafals,
      sceneryClouds: this.scenery.clouds,
      sceneryProps: this.scenery.props,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      shakeX,
      shakeY,
      isIdlePrompt: this.status === 'idle',
    });
  }
}
