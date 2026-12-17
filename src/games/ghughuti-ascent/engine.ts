import { sfx } from '../../shared/audio';
import type { DidaAnimState } from '../../shared/dida/sprite';
import type {
  GameCallbacks,
  GameSessionController,
} from '../../shared/types';
import {
  BOUNCE_VELOCITY,
  DIDA_HEIGHT,
  DIDA_HITBOX,
  DIDA_WIDTH,
  DRAG_FOLLOW_GAIN,
  EAGLE_STOMP_SCORE,
  GARLAND_DURATION_SEC,
  GARLAND_ROCKET_VELOCITY,
  GARLAND_SCORE,
  GRAVITY,
  KAFAL_SCORE,
  KEYBOARD_STEER_ACCEL,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MAX_FALL_SPEED,
  MAX_STEER_VX,
  METERS_PER_PIXEL,
  MILESTONE_METERS,
  SPRING_SCORE,
  SPRING_VELOCITY,
  STEER_FRICTION,
  STOMP_VELOCITY,
} from './constants';
import { renderGhughutiAscent } from './renderer';
import { VerticalSpawner } from './spawner';
import type {
  AscentParticle,
  CollectibleEntity,
  EagleEntity,
  FloatingText,
  PlatformEntity,
} from './types';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export class GhughutiAscentEngine implements GameSessionController {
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

  // Player state
  private didaX = LOGICAL_WIDTH / 2 - DIDA_WIDTH / 2;
  private didaY = LOGICAL_HEIGHT - 36 - DIDA_HEIGHT;
  private didaVy = 0;
  private steerVx = 0;
  private facingLeft = false;
  private keyLeft = false;
  private keyRight = false;
  private pointerTargetX: number | null = null;
  private activePointerId: number | null = null;

  // Boost / Hurt / Resize
  private garlandTimer = 0;
  private hurtTimer = 0;
  private shakeTimer = 0;
  private resizeObserver: ResizeObserver | null = null;

  // Progression
  private altitudePx = 0;
  private altitudeMeters = 0;
  private nextMilestone = MILESTONE_METERS;
  private kafalsCollected = 0;
  private bonusScore = 0;
  private eaglesStomped = 0;
  private lastHudScore = -1;
  private lastHudKafals = -1;

  // Entities
  private spawner = new VerticalSpawner();
  private platforms: PlatformEntity[] = [];
  private eagles: EagleEntity[] = [];
  private collectibles: CollectibleEntity[] = [];
  private particles: AscentParticle[] = [];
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
    this.seedScene();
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
    const prevHeight = this.logicalHeight;
    const nextHeight = this.getTargetLogicalHeight();
    const deltaY = nextHeight - prevHeight;

    this.logicalHeight = nextHeight;

    if (this.canvas.height !== nextHeight) {
      this.canvas.height = nextHeight;
      this.ctx.imageSmoothingEnabled = false;
    }

    if (shiftEntities && deltaY !== 0) {
      this.didaY += deltaY;
      this.spawner.shiftWorld(deltaY);
      for (const p of this.platforms) p.y += deltaY;
      for (const e of this.eagles) e.y += deltaY;
      for (const c of this.collectibles) c.y += deltaY;
      for (const pt of this.particles) pt.y += deltaY;
      for (const ft of this.floatingTexts) ft.y += deltaY;
      this.spawner.fillUpTo(
        -140,
        this.altitudeMeters,
        this.platforms,
        this.eagles,
        this.collectibles,
      );
    }
  }

  private onResize = (): void => {
    this.syncViewportSize(true);
  };

  private canvasXFromEvent(e: PointerEvent): number {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return LOGICAL_WIDTH / 2;
    const rel = (e.clientX - rect.left) / rect.width;
    return clamp(rel * LOGICAL_WIDTH, 0, LOGICAL_WIDTH);
  }

  private onPointerDown = (e: PointerEvent): void => {
    e.preventDefault();
    sfx.unlock();
    this.activePointerId = e.pointerId;
    this.pointerTargetX = this.canvasXFromEvent(e);

    if (this.status === 'idle') {
      this.start();
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.status !== 'playing') return;
    if (e.pointerType === 'mouse' || this.activePointerId === e.pointerId) {
      this.pointerTargetX = this.canvasXFromEvent(e);
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.activePointerId === e.pointerId) {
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
    } else if (e.code === 'Space' && this.status === 'idle') {
      e.preventDefault();
      sfx.unlock();
      this.start();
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
    this.didaVy = BOUNCE_VELOCITY;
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

  private seedScene(): void {
    this.platforms = [];
    this.eagles = [];
    this.collectibles = [];
    this.spawner.seedInitialSteps(
      this.logicalHeight,
      this.platforms,
      this.collectibles,
    );
    this.didaX = LOGICAL_WIDTH / 2 - DIDA_WIDTH / 2;
    this.didaY = this.logicalHeight - 36 - DIDA_HEIGHT;
  }

  private resetWorld(): void {
    this.syncViewportSize(false);
    this.seedScene();
    this.didaVy = 0;
    this.steerVx = 0;
    this.facingLeft = false;
    this.pointerTargetX = null;

    this.garlandTimer = 0;
    this.hurtTimer = 0;
    this.shakeTimer = 0;

    this.altitudePx = 0;
    this.altitudeMeters = 0;
    this.nextMilestone = MILESTONE_METERS;
    this.kafalsCollected = 0;
    this.bonusScore = 0;
    this.eaglesStomped = 0;
    this.lastHudScore = -1;
    this.lastHudKafals = -1;

    this.particles = [];
    this.floatingTexts = [];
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
        this.updateParticles(dt);
        if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);
      }

      this.render();
      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  private shortestWrappedDelta(fromX: number, toX: number): number {
    let diff = toX - fromX;
    if (diff > LOGICAL_WIDTH / 2) diff -= LOGICAL_WIDTH;
    if (diff < -LOGICAL_WIDTH / 2) diff += LOGICAL_WIDTH;
    return diff;
  }

  private updatePlaying(dt: number): void {
    // 1. Horizontal steering & seamless screen wrap
    const dirInput = (this.keyRight ? 1 : 0) - (this.keyLeft ? 1 : 0);
    if (dirInput !== 0) {
      this.steerVx = clamp(
        this.steerVx + dirInput * KEYBOARD_STEER_ACCEL * dt,
        -MAX_STEER_VX,
        MAX_STEER_VX,
      );
    } else if (this.pointerTargetX !== null) {
      const currentCenter = this.didaX + DIDA_WIDTH / 2;
      const diff = this.shortestWrappedDelta(currentCenter, this.pointerTargetX);
      this.steerVx = clamp(diff * DRAG_FOLLOW_GAIN, -MAX_STEER_VX, MAX_STEER_VX);
    } else {
      this.steerVx *= Math.exp(-STEER_FRICTION * dt);
      if (Math.abs(this.steerVx) < 4) this.steerVx = 0;
    }

    if (this.steerVx < -12) this.facingLeft = true;
    else if (this.steerVx > 12) this.facingLeft = false;

    this.didaX += this.steerVx * dt;
    const centerX = this.didaX + DIDA_WIDTH / 2;
    if (centerX < 0) this.didaX += LOGICAL_WIDTH;
    else if (centerX > LOGICAL_WIDTH) this.didaX -= LOGICAL_WIDTH;

    // 2. Vertical movement & Ghughute Garland Rocket Boost
    const prevBottom = this.didaY + DIDA_HEIGHT;
    if (this.garlandTimer > 0) {
      this.garlandTimer = Math.max(0, this.garlandTimer - dt);
      this.didaVy = GARLAND_ROCKET_VELOCITY;
      if (Math.random() < 0.7) {
        this.spawnParticles(this.didaX + 16, this.didaY + 38, 1, '#F4B41A');
      }
    } else {
      this.didaVy = Math.min(MAX_FALL_SPEED, this.didaVy + GRAVITY * dt);
    }

    this.didaY += this.didaVy * dt;

    // 3. Moving, crumbling & spring platform updates
    for (const plat of this.platforms) {
      if (plat.kind === 'moving') {
        plat.x += plat.vx * dt;
        if (plat.x < 10) {
          plat.x = 10;
          plat.vx = Math.abs(plat.vx);
        } else if (plat.x + plat.width > LOGICAL_WIDTH - 10) {
          plat.x = LOGICAL_WIDTH - 10 - plat.width;
          plat.vx = -Math.abs(plat.vx);
        }
      }
      if (plat.broken) {
        plat.breakTimer += dt;
        plat.y += 140 * plat.breakTimer * dt;
      }
      if (plat.springTimer > 0) {
        plat.springTimer = Math.max(0, plat.springTimer - dt);
      }
    }

    // 4. Platform landing check (only while falling and not boosting)
    if (this.didaVy >= 0 && this.garlandTimer <= 0) {
      const currBottom = this.didaY + DIDA_HEIGHT;
      const footLeftBase = this.didaX + DIDA_HITBOX.offsetX;
      const footRightBase = footLeftBase + DIDA_HITBOX.width;

      for (const plat of this.platforms) {
        if (plat.broken) continue;
        const onVerticalWindow =
          prevBottom <= plat.y + 6 && currBottom >= plat.y;
        if (!onVerticalWindow) continue;

        // Check horizontal overlap including wrapped screen edges
        const overlaps =
          (footRightBase > plat.x && footLeftBase < plat.x + plat.width) ||
          (footRightBase - LOGICAL_WIDTH > plat.x &&
            footLeftBase - LOGICAL_WIDTH < plat.x + plat.width) ||
          (footRightBase + LOGICAL_WIDTH > plat.x &&
            footLeftBase + LOGICAL_WIDTH < plat.x + plat.width);

        if (overlaps) {
          this.didaY = plat.y - DIDA_HEIGHT;
          if (plat.kind === 'spring') {
            this.didaVy = SPRING_VELOCITY;
            plat.springTimer = 0.35;
            this.bonusScore += SPRING_SCORE;
            sfx.springBounce();
            this.spawnParticles(plat.x + plat.width / 2, plat.y, 10, '#F4B41A');
            this.floatingTexts.push({
              x: plat.x + plat.width / 2 - 12,
              y: plat.y - 8,
              text: `+${SPRING_SCORE}`,
              color: '#F4B41A',
              life: 0.65,
            });
          } else if (plat.kind === 'crumble') {
            this.didaVy = BOUNCE_VELOCITY;
            plat.broken = true;
            sfx.crumble();
            this.spawnParticles(plat.x + plat.width / 2, plat.y + 4, 8, '#8C6D46');
          } else {
            this.didaVy = BOUNCE_VELOCITY;
            sfx.hop();
            this.spawnParticles(this.didaX + 16, plat.y, 4, '#EFE9DE');
          }
          break;
        }
      }
    }

    // 5. One-way upward camera tracking when Dida climbs above 40% height
    const cameraThreshold = this.logicalHeight * 0.4;
    if (this.didaY < cameraThreshold) {
      const scrollDy = cameraThreshold - this.didaY;
      this.didaY = cameraThreshold;
      this.altitudePx += scrollDy;
      this.altitudeMeters = Math.floor(this.altitudePx * METERS_PER_PIXEL);

      this.spawner.shiftWorld(scrollDy);
      for (const p of this.platforms) p.y += scrollDy;
      for (const e of this.eagles) e.y += scrollDy;
      for (const c of this.collectibles) c.y += scrollDy;
      for (const pt of this.particles) pt.y += scrollDy;
      for (const ft of this.floatingTexts) ft.y += scrollDy;

      this.spawner.fillUpTo(
        -140,
        this.altitudeMeters,
        this.platforms,
        this.eagles,
        this.collectibles,
      );

      if (this.altitudeMeters >= this.nextMilestone) {
        this.floatingTexts.push({
          x: LOGICAL_WIDTH / 2 - 26,
          y: Math.round(this.logicalHeight * 0.3),
          text: `${this.nextMilestone}m`,
          color: '#F4B41A',
          life: 1.0,
        });
        this.nextMilestone += MILESTONE_METERS;
        sfx.milestone();
      }
    }

    // 6. Collectibles (Wild Kafals & Ghughute Garland)
    const playerBox = {
      x: this.didaX + DIDA_HITBOX.offsetX,
      y: this.didaY + DIDA_HITBOX.offsetY,
      w: DIDA_HITBOX.width,
      h: DIDA_HITBOX.height,
    };

    for (const item of this.collectibles) {
      if (item.collected) continue;
      const hit =
        playerBox.x < item.x + item.size &&
        playerBox.x + playerBox.w > item.x &&
        playerBox.y < item.y + item.size &&
        playerBox.y + playerBox.h > item.y;

      if (hit) {
        item.collected = true;
        if (item.kind === 'kafal') {
          this.kafalsCollected += 1;
          this.bonusScore += KAFAL_SCORE;
          this.callbacks.onKafalCollect?.(1);
          sfx.kafal();
          this.spawnParticles(item.x + 6, item.y + 6, 7, '#FF758F');
          this.floatingTexts.push({
            x: item.x,
            y: item.y - 6,
            text: '+1',
            color: '#FF8596',
            life: 0.6,
          });
        } else {
          this.garlandTimer = GARLAND_DURATION_SEC;
          this.bonusScore += GARLAND_SCORE;
          sfx.garlandBoost();
          this.spawnParticles(item.x + 8, item.y + 8, 12, '#F4B41A');
          this.floatingTexts.push({
            x: item.x - 16,
            y: item.y - 8,
            text: 'GHUGHUTE',
            color: '#F4B41A',
            life: 0.9,
          });
        }
      }
    }

    // 7. Swooping Mountain Eagles
    for (const eagle of this.eagles) {
      if (eagle.stomped) continue;
      eagle.x += eagle.vx * dt;
      if (eagle.x < -34) eagle.x = LOGICAL_WIDTH + 10;
      else if (eagle.x > LOGICAL_WIDTH + 34) eagle.x = -28;

      const ex = eagle.x + 3;
      const ey = eagle.y + 2;
      const ew = eagle.width - 6;
      const eh = eagle.height - 4;

      const hit =
        playerBox.x < ex + ew &&
        playerBox.x + playerBox.w > ex &&
        playerBox.y < ey + eh &&
        playerBox.y + playerBox.h > ey;

      if (hit) {
        const isStomp =
          this.garlandTimer > 0 ||
          (this.didaVy > 0 && prevBottom <= eagle.y + eagle.height * 0.72);

        if (isStomp) {
          eagle.stomped = true;
          this.eaglesStomped++;
          if (this.garlandTimer <= 0) {
            this.didaVy = STOMP_VELOCITY;
          }
          this.bonusScore += EAGLE_STOMP_SCORE;
          sfx.eagleWhoosh();
          this.spawnParticles(eagle.x + 12, eagle.y + 7, 10, '#EFE9DE');
          this.floatingTexts.push({
            x: eagle.x,
            y: eagle.y - 8,
            text: `+${EAGLE_STOMP_SCORE}`,
            color: '#F4B41A',
            life: 0.75,
          });
        } else {
          this.triggerGameOver('Clipped a swooping mountain eagle.');
          return;
        }
      }
    }

    // 8. Fall below bottom check
    if (this.didaY > this.logicalHeight + 12) {
      this.triggerGameOver('Tumbled down into the valley mist.');
      return;
    }

    // 9. Prune off-screen bottom entities
    const bottomLimit = this.logicalHeight + 56;
    this.platforms = this.platforms.filter((p) => p.y < bottomLimit);
    this.eagles = this.eagles.filter((e) => !e.stomped && e.y < bottomLimit);
    this.collectibles = this.collectibles.filter(
      (c) => !c.collected && c.y < bottomLimit,
    );

    this.updateParticles(dt);
    this.emitHud(false);
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 280 * dt;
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
        vx: (Math.random() - 0.5) * 110,
        vy: -30 - Math.random() * 80,
        size: Math.random() < 0.5 ? 2 : 3,
        color,
        life: 0.32 + Math.random() * 0.24,
      });
    }
  }

  private currentScore(): number {
    return this.altitudeMeters * 2 + this.bonusScore;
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
      distance: this.altitudeMeters,
      speedMultiplier: this.garlandTimer > 0 ? 2.0 : 1.0,
    });
  }

  private triggerGameOver(reason: string): void {
    this.status = 'gameover';
    this.hurtTimer = 0.5;
    this.shakeTimer = 0.28;
    sfx.hurt();
    sfx.gameOver(0.24);
    this.spawnParticles(this.didaX + 16, this.didaY + 20, 14, '#FFF6E5');

    const finalScore = this.currentScore();
    const isNewHighScore = finalScore > this.initialBestScore;
    this.bestScore = Math.max(this.bestScore, finalScore);
    this.initialBestScore = this.bestScore;

    this.emitHud(true);
    this.callbacks.onGameOver({
      score: finalScore,
      kafals: this.kafalsCollected,
      isNewHighScore,
      distance: this.altitudeMeters,
      summary: `${reason} Climbed ${this.altitudeMeters} m (${this.eaglesStomped} eagles stomped).`,
    });
  }

  private getDidaAnimState(): DidaAnimState {
    if (this.status === 'gameover') return 'hurt';
    if (this.status === 'idle') return 'idle';
    return this.didaVy < 0 ? 'climb-up' : 'climb-fall';
  }

  private render(): void {
    const shakeMag = this.shakeTimer > 0 ? 4 * (this.shakeTimer / 0.28) : 0;
    const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    renderGhughutiAscent(this.ctx, {
      timeMs: this.elapsedMs,
      logicalHeight: this.logicalHeight,
      altitudePx: this.altitudePx,
      altitudeMeters: this.altitudeMeters,
      didaX: this.didaX,
      didaY: this.didaY,
      didaFlipX: this.facingLeft,
      didaState: this.getDidaAnimState(),
      didaFlash: this.hurtTimer > 0 && Math.floor(this.elapsedMs / 75) % 2 === 0,
      garlandActive: this.garlandTimer > 0,
      garlandRatio: this.garlandTimer / GARLAND_DURATION_SEC,
      platforms: this.platforms,
      eagles: this.eagles,
      collectibles: this.collectibles,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      shakeX,
      shakeY,
      isIdlePrompt: this.status === 'idle',
    });
  }
}
