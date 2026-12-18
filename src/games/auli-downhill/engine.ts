import { sfx } from '../../shared/audio';
import { loadGameAssets } from '../../shared/assetLoader';
import type { DidaAnimState } from '../../shared/dida/sprite';
import { getSelectedCharacter } from '../../shared/storage';
import type {
  GameCallbacks,
  GameSessionController,
} from '../../shared/types';
import {
  BASE_SPEED,
  CHAI_DURATION_SEC,
  CHAI_SCORE,
  CHAI_SPEED_MULT,
  DIDA_HEIGHT,
  DIDA_HITBOX,
  DIDA_WIDTH,
  DIDA_Y_LANDSCAPE,
  DRAG_FOLLOW_GAIN,
  GATE_BONUS_SCORE,
  KAFAL_SCORE,
  KEYBOARD_STEER_ACCEL,
  LEOPARD_START_METERS,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MAX_SPEED,
  MAX_STEER_VX,
  METERS_PER_PIXEL,
  MILESTONE_METERS,
  RAMP_AIR_DURATION_SEC,
  RAMP_FLIP_SCORE,
  RAMP_PEAK_HEIGHT,
  SIDE_MARGIN,
  SPEED_ACCEL_PER_SEC,
  STEER_FRICTION,
} from './constants';
import { renderAuliDownhill } from './renderer';
import { DownhillSpawner } from './spawner';
import type {
  BoulderEntity,
  CollectibleEntity,
  FloatingText,
  RampEntity,
  SkiTrackPoint,
  SlalomGateEntity,
  SnowFlake,
  SnowLeopardState,
  SnowParticle,
  TreeEntity,
} from './types';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export class AuliDownhillEngine implements GameSessionController {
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
  private didaY = DIDA_Y_LANDSCAPE;

  // Player state
  private didaX = LOGICAL_WIDTH / 2 - DIDA_WIDTH / 2;
  private steerVx = 0;
  private keyLeft = false;
  private keyRight = false;
  private pointerTargetX: number | null = null;
  private activePointerId: number | null = null;
  private lastCarveDir = 0;
  private carveSoundCooldown = 0;
  private leopardGrowlCooldown = 0;

  // Powerups / Airborne / Hurt
  private airTimer = 0;
  private chaiTimer = 0;
  private hurtTimer = 0;
  private shakeTimer = 0;
  private resizeObserver: ResizeObserver | null = null;

  // World & progression
  private speed = BASE_SPEED;
  private scrollDistancePx = 0;
  private distanceMeters = 0;
  private nextMilestone = MILESTONE_METERS;
  private kafalsCollected = 0;
  private gatesCleared = 0;
  private bonusScore = 0;
  private lastHudScore = -1;
  private lastHudKafals = -1;

  // Entities
  private spawner = new DownhillSpawner();
  private trees: TreeEntity[] = [];
  private boulders: BoulderEntity[] = [];
  private gates: SlalomGateEntity[] = [];
  private ramps: RampEntity[] = [];
  private collectibles: CollectibleEntity[] = [];
  private tracks: SkiTrackPoint[] = [];
  private trackEmitDist = 0;
  private snowFlakes: SnowFlake[] = [];
  private particles: SnowParticle[] = [];
  private floatingTexts: FloatingText[] = [];
  private leopard: SnowLeopardState = {
    active: false,
    x: LOGICAL_WIDTH / 2 - 12,
    y: -28,
    targetX: LOGICAL_WIDTH / 2 - 12,
    stridePhase: 0,
  };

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
    this.initSnowFlakes();
    this.ctx.imageSmoothingEnabled = false;

    this.bindInputListeners();
    this.emitHud(true);
    this.startLoop();
    void loadGameAssets('auli-downhill');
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

  private syncViewportSize(shiftEntities = true): void {
    const prevHeight = this.logicalHeight;
    const nextHeight = this.getTargetLogicalHeight();
    const nextDidaY = Math.round(clamp(nextHeight * 0.25, 48, 210));
    const deltaY = nextDidaY - this.didaY;

    this.logicalHeight = nextHeight;
    this.didaY = nextDidaY;

    if (this.canvas.height !== nextHeight) {
      this.canvas.height = nextHeight;
      this.ctx.imageSmoothingEnabled = false;
    }

    if (shiftEntities && deltaY !== 0) {
      for (const tr of this.tracks) tr.y += deltaY;
      for (const t of this.trees) t.y += deltaY;
      for (const b of this.boulders) b.y += deltaY;
      for (const g of this.gates) g.y += deltaY;
      for (const r of this.ramps) r.y += deltaY;
      for (const c of this.collectibles) c.y += deltaY;
      for (const p of this.particles) p.y += deltaY;
      for (const ft of this.floatingTexts) ft.y += deltaY;
      if (this.leopard.active) this.leopard.y += deltaY;
    }

    if (Math.abs(nextHeight - prevHeight) > 20 && this.snowFlakes.length > 0) {
      for (const flake of this.snowFlakes) {
        flake.y = Math.random() * nextHeight;
      }
    }
  }

  private onResize = (): void => {
    this.syncViewportSize(true);
  };

  private initSnowFlakes(): void {
    this.snowFlakes = Array.from({ length: 28 }, () => ({
      x: Math.random() * LOGICAL_WIDTH,
      y: Math.random() * this.logicalHeight,
      speedY: 16 + Math.random() * 24,
      driftX: (Math.random() - 0.5) * 14,
      size: Math.random() < 0.7 ? 1 : 2,
    }));
  }

  private canvasXFromEvent(e: PointerEvent): number {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0) return LOGICAL_WIDTH / 2;
    const rel = (e.clientX - rect.left) / rect.width;
    return clamp(rel * LOGICAL_WIDTH, SIDE_MARGIN, LOGICAL_WIDTH - SIDE_MARGIN);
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
    // Touch drag requires active pointer; mouse movement steers smoothly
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

  private resetWorld(): void {
    this.syncViewportSize(false);
    this.didaX = LOGICAL_WIDTH / 2 - DIDA_WIDTH / 2;
    this.steerVx = 0;
    this.pointerTargetX = null;
    this.lastCarveDir = 0;
    this.carveSoundCooldown = 0;
    this.leopardGrowlCooldown = 0;

    this.airTimer = 0;
    this.chaiTimer = 0;
    this.hurtTimer = 0;
    this.shakeTimer = 0;

    this.speed = BASE_SPEED;
    this.scrollDistancePx = 0;
    this.distanceMeters = 0;
    this.nextMilestone = MILESTONE_METERS;
    this.kafalsCollected = 0;
    this.gatesCleared = 0;
    this.bonusScore = 0;
    this.lastHudScore = -1;
    this.lastHudKafals = -1;

    this.spawner.reset();
    this.trees = [];
    this.boulders = [];
    this.gates = [];
    this.ramps = [];
    this.collectibles = [];
    this.tracks = [];
    this.trackEmitDist = 0;
    this.particles = [];
    this.floatingTexts = [];
    this.leopard = {
      active: false,
      x: LOGICAL_WIDTH / 2 - 12,
      y: -28,
      targetX: LOGICAL_WIDTH / 2 - 12,
      stridePhase: 0,
    };
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      if (this.status === 'playing') {
        this.elapsedMs += dt * 1000;
        this.updateSnowFlakes(dt);
        this.updatePlaying(dt);
      } else if (this.status === 'idle') {
        this.elapsedMs += dt * 1000;
        this.updateSnowFlakes(dt);
      } else if (this.status === 'gameover') {
        this.elapsedMs += dt * 1000;
        this.updateSnowFlakes(dt);
        this.updateParticles(dt);
        if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);
      }

      this.render();
      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  private updateSnowFlakes(dt: number): void {
    for (const flake of this.snowFlakes) {
      flake.x += flake.driftX * dt;
      flake.y += flake.speedY * dt;
      if (flake.y > this.logicalHeight) {
        flake.y = -2;
        flake.x = Math.random() * LOGICAL_WIDTH;
      }
      if (flake.x < 0) flake.x += LOGICAL_WIDTH;
      if (flake.x > LOGICAL_WIDTH) flake.x -= LOGICAL_WIDTH;
    }
  }

  private updatePlaying(dt: number): void {
    // 1. Speed progression + Chai Warmth Boost
    this.speed = Math.min(MAX_SPEED, this.speed + SPEED_ACCEL_PER_SEC * dt);
    if (this.chaiTimer > 0) {
      this.chaiTimer = Math.max(0, this.chaiTimer - dt);
    }
    if (this.airTimer > 0) {
      this.airTimer = Math.max(0, this.airTimer - dt);
    }
    if (this.carveSoundCooldown > 0) {
      this.carveSoundCooldown = Math.max(0, this.carveSoundCooldown - dt);
    }
    if (this.leopardGrowlCooldown > 0) {
      this.leopardGrowlCooldown = Math.max(0, this.leopardGrowlCooldown - dt);
    }

    const activeSpeed =
      this.speed * (this.chaiTimer > 0 ? CHAI_SPEED_MULT : 1);
    const dy = activeSpeed * dt;

    this.scrollDistancePx += dy;
    this.distanceMeters = Math.floor(this.scrollDistancePx * METERS_PER_PIXEL);

    if (this.distanceMeters >= this.nextMilestone) {
      this.floatingTexts.push({
        x: LOGICAL_WIDTH / 2 - 24,
        y: Math.round(this.logicalHeight * 0.42),
        text: `${this.nextMilestone}m`,
        color: '#9E2A2B',
        life: 1.0,
      });
      this.nextMilestone += MILESTONE_METERS;
      sfx.milestone();
    }

    // 2. Horizontal carving physics (keyboard or touch/mouse follow)
    const dirInput = (this.keyRight ? 1 : 0) - (this.keyLeft ? 1 : 0);
    if (dirInput !== 0) {
      this.steerVx = clamp(
        this.steerVx + dirInput * KEYBOARD_STEER_ACCEL * dt,
        -MAX_STEER_VX,
        MAX_STEER_VX,
      );
    } else if (this.pointerTargetX !== null) {
      const targetLeft = this.pointerTargetX - DIDA_WIDTH / 2;
      const diff = targetLeft - this.didaX;
      this.steerVx = clamp(diff * DRAG_FOLLOW_GAIN, -MAX_STEER_VX, MAX_STEER_VX);
    } else {
      const decay = Math.exp(-STEER_FRICTION * dt);
      this.steerVx *= decay;
      if (Math.abs(this.steerVx) < 4) this.steerVx = 0;
    }

    this.didaX = clamp(
      this.didaX + this.steerVx * dt,
      SIDE_MARGIN,
      LOGICAL_WIDTH - SIDE_MARGIN - DIDA_WIDTH,
    );

    // Subtle snow spray & carve whoosh when carving sharply on snow
    const carveDir = Math.abs(this.steerVx) > 55 ? Math.sign(this.steerVx) : 0;
    if (
      carveDir !== 0 &&
      carveDir !== this.lastCarveDir &&
      this.airTimer <= 0 &&
      this.carveSoundCooldown <= 0
    ) {
      sfx.carve();
      this.carveSoundCooldown = 0.22;
      this.spawnSnowBurst(this.didaX + 16, this.didaY + 36, 4, '#DCE8F7');
    }
    this.lastCarveDir = carveDir;

    // 3. Emit twin ski tracks when grounded
    this.trackEmitDist += dy;
    for (const tr of this.tracks) {
      tr.y -= dy;
      tr.alpha = Math.max(0, tr.alpha - dt * 0.45);
    }
    if (this.airTimer <= 0 && this.trackEmitDist >= 6) {
      this.trackEmitDist = 0;
      this.tracks.push({
        x: this.didaX + DIDA_WIDTH / 2,
        y: this.didaY + DIDA_HEIGHT - 3,
        lean: clamp(this.steerVx / MAX_STEER_VX, -1, 1),
        alpha: 0.72,
      });
    }
    this.tracks = this.tracks.filter((t) => t.y > -12 && t.alpha > 0.04);

    // 4. Spawn & scroll downhill world
    this.spawner.advance(
      dy,
      this.distanceMeters,
      this.logicalHeight + 36,
      this.trees,
      this.boulders,
      this.gates,
      this.ramps,
      this.collectibles,
    );

    const playerBox = {
      x: this.didaX + DIDA_HITBOX.offsetX,
      y: this.didaY + DIDA_HITBOX.offsetY,
      w: DIDA_HITBOX.width,
      h: DIDA_HITBOX.height,
    };

    const isAirborne = this.airTimer > 0;
    const hasWarmthImmunity = this.chaiTimer > 0;

    // Ramps
    for (const ramp of this.ramps) {
      ramp.y -= dy;
      if (!ramp.triggered && !isAirborne) {
        const hitRamp =
          playerBox.x < ramp.x + ramp.width &&
          playerBox.x + playerBox.w > ramp.x &&
          playerBox.y < ramp.y + ramp.height &&
          playerBox.y + playerBox.h > ramp.y;

        if (hitRamp) {
          ramp.triggered = true;
          this.airTimer = RAMP_AIR_DURATION_SEC;
          this.bonusScore += RAMP_FLIP_SCORE;
          sfx.rampLaunch();
          this.pushLeopardBack(40);
          this.spawnSnowBurst(this.didaX + 16, this.didaY + 34, 8, '#FFF6E5');
          this.floatingTexts.push({
            x: this.didaX - 2,
            y: this.didaY - 6,
            text: `+${RAMP_FLIP_SCORE}`,
            color: '#9E2A2B',
            life: 0.75,
          });
        }
      }
    }

    // Slalom gates
    for (const gate of this.gates) {
      gate.y -= dy;
      if (gate.status === 'pending' && gate.y <= this.didaY + 30) {
        const centerX = this.didaX + DIDA_WIDTH / 2;
        if (centerX >= gate.x + 2 && centerX <= gate.x + gate.gapWidth - 2) {
          gate.status = 'passed';
          this.gatesCleared++;
          this.bonusScore += GATE_BONUS_SCORE;
          sfx.gate();
          this.pushLeopardBack(10);
          this.floatingTexts.push({
            x: centerX - 18,
            y: this.didaY - 4,
            text: `+${GATE_BONUS_SCORE}`,
            color: '#2D5E40',
            life: 0.7,
          });
        } else {
          gate.status = 'missed';
        }
      }
    }

    // Collectibles (Wild Kafals & Hot Pahadi Chai)
    for (const item of this.collectibles) {
      item.y -= dy;
      if (!item.collected) {
        const hit =
          playerBox.x - 3 < item.x + item.size &&
          playerBox.x + playerBox.w + 3 > item.x &&
          playerBox.y - 4 < item.y + item.size &&
          playerBox.y + playerBox.h + 4 > item.y;

        if (hit) {
          item.collected = true;
          if (item.kind === 'kafal') {
            this.kafalsCollected += 1;
            this.bonusScore += KAFAL_SCORE;
            this.callbacks.onKafalCollect?.(1);
            sfx.kafal();
            this.spawnSnowBurst(item.x + 6, item.y + 6, 6, '#E0243C');
            this.floatingTexts.push({
              x: item.x,
              y: item.y - 4,
              text: '+1',
              color: '#E0243C',
              life: 0.6,
            });
          } else {
            this.chaiTimer = CHAI_DURATION_SEC;
            this.bonusScore += CHAI_SCORE;
            sfx.chaiBoost();
            this.pushLeopardBack(55);
            this.spawnSnowBurst(item.x + 7, item.y + 7, 10, '#F4B41A');
            this.floatingTexts.push({
              x: item.x - 10,
              y: item.y - 6,
              text: 'CHAI BOOST',
              color: '#9E2A2B',
              life: 0.9,
            });
          }
        }
      }
    }

    // Trees collision (skipped while airborne off ramp; safely knocked aside during Chai Boost)
    for (const tree of this.trees) {
      tree.y -= dy;
      if (isAirborne || tree.bumped) continue;
      const tx = tree.x + tree.hitboxX;
      const ty = tree.y + tree.hitboxY;
      const hit =
        playerBox.x < tx + tree.hitboxW &&
        playerBox.x + playerBox.w > tx &&
        playerBox.y < ty + tree.hitboxH &&
        playerBox.y + playerBox.h > ty;

      if (hit) {
        if (hasWarmthImmunity) {
          tree.bumped = true;
          sfx.woodBump(0.65);
          this.spawnSnowBurst(tx + 4, ty + 4, 8, '#F4F8FF');
        } else {
          this.triggerGameOver('Crashed into a snow-draped deodar pine.', 'wood');
          return;
        }
      }
    }

    // Boulders & Stumps collision
    for (const b of this.boulders) {
      b.y -= dy;
      if (isAirborne || b.bumped) continue;
      const bx = b.x + b.hitboxInsetX;
      const by = b.y + b.hitboxInsetY;
      const bw = b.width - b.hitboxInsetX * 2;
      const bh = b.height - b.hitboxInsetY * 2;

      const hit =
        playerBox.x < bx + bw &&
        playerBox.x + playerBox.w > bx &&
        playerBox.y < by + bh &&
        playerBox.y + playerBox.h > by;

      if (hit) {
        if (hasWarmthImmunity) {
          b.bumped = true;
          if (b.kind === 'boulder') {
            sfx.stoneCrash(0.6);
          } else {
            sfx.woodBump(0.6);
          }
          this.spawnSnowBurst(bx + bw / 2, by + bh / 2, 7, '#F4F8FF');
        } else {
          this.triggerGameOver(
            b.kind === 'boulder'
              ? 'Clipped a snow-covered boulder on the slope.'
              : 'Tripped over a buried timber stump.',
            b.kind === 'boulder' ? 'stone' : 'wood',
          );
          return;
        }
      }
    }

    // 5. Himalayan Snow Leopard Chase after 800m
    if (this.distanceMeters >= LEOPARD_START_METERS) {
      if (!this.leopard.active) {
        this.leopard.active = true;
        this.leopard.x = this.didaX + 4;
        this.leopard.y = -26;
        this.floatingTexts.push({
          x: LOGICAL_WIDTH / 2 - 48,
          y: 38,
          text: 'LEOPARD CHASE',
          color: '#9E2A2B',
          life: 1.2,
        });
        sfx.predatorGrowl('bagh');
      } else {
        this.leopard.targetX = this.didaX + 4;
        this.leopard.x += (this.leopard.targetX - this.leopard.x) * Math.min(1, dt * 3.5);
        // Creeps closer slowly unless Dida hits ramps, chai, or gates
        const creepSpeed = 6.5 + Math.min(6, (this.distanceMeters - LEOPARD_START_METERS) * 0.008);
        const chaiPushback = this.chaiTimer > 0 ? 18 : 0;
        this.leopard.y = clamp(
          this.leopard.y + (creepSpeed - chaiPushback) * dt,
          -18,
          this.didaY,
        );

        // Warning snarl when the snow leopard closes in right behind Dida
        if (this.leopard.y >= this.didaY - 54 && this.leopardGrowlCooldown <= 0) {
          sfx.predatorGrowl('bagh');
          this.leopardGrowlCooldown = 2.8;
        }

        if (
          this.airTimer <= 0 &&
          this.leopard.y >= this.didaY - 8 &&
          Math.abs(this.leopard.x - this.didaX) < 22
        ) {
          this.triggerGameOver('Caught by the Himalayan snow leopard.', 'leopard');
          return;
        }
      }
    }

    // Prune scrolled entities
    this.trees = this.trees.filter((t) => t.y + t.height > -20);
    this.boulders = this.boulders.filter((b) => b.y + b.height > -20);
    this.gates = this.gates.filter((g) => g.y > -24);
    this.ramps = this.ramps.filter((r) => r.y + r.height > -20);
    this.collectibles = this.collectibles.filter(
      (c) => !c.collected && c.y + c.size > -20,
    );

    this.updateParticles(dt);
    this.emitHud(false);
  }

  private pushLeopardBack(amount: number): void {
    if (!this.leopard.active) return;
    this.leopard.y = Math.max(-22, this.leopard.y - amount);
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const ft of this.floatingTexts) {
      ft.y -= 24 * dt;
      ft.life -= dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);
  }

  private spawnSnowBurst(
    x: number,
    y: number,
    count: number,
    color: string,
  ): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 95,
        vy: -25 - Math.random() * 65,
        size: Math.random() < 0.5 ? 2 : 3,
        color,
        life: 0.35 + Math.random() * 0.25,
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

    const activeSpeed =
      this.speed * (this.chaiTimer > 0 ? CHAI_SPEED_MULT : 1);

    this.callbacks.onHudUpdate({
      score,
      kafals: this.kafalsCollected,
      bestScore: this.bestScore,
      distance: this.distanceMeters,
      speedMultiplier: Number((activeSpeed / BASE_SPEED).toFixed(1)),
    });
  }

  private triggerGameOver(
    reason: string,
    cause: 'snow' | 'stone' | 'wood' | 'leopard' = 'snow',
  ): void {
    this.status = 'gameover';
    this.hurtTimer = 0.5;
    this.shakeTimer = 0.28;
    if (cause === 'stone') {
      sfx.stoneCrash();
      sfx.snowCrash();
    } else if (cause === 'wood') {
      sfx.woodBump();
      sfx.snowCrash();
    } else if (cause === 'leopard') {
      sfx.predatorGrowl('bagh');
      sfx.slashImpact();
    } else {
      sfx.snowCrash();
    }
    sfx.gameOver(0.24);
    this.spawnSnowBurst(this.didaX + 16, this.didaY + 24, 16, '#FFF6E5');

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
      summary: `${reason} Skied ${this.distanceMeters} m (${this.gatesCleared} gates).`,
    });
  }

  private getDidaAnimState(): DidaAnimState {
    if (this.status === 'gameover') return 'hurt';
    if (this.airTimer > 0) return 'jump';
    if (this.steerVx < -32) return 'ski-left';
    if (this.steerVx > 32) return 'ski-right';
    return 'ski';
  }

  private getJumpHeight(): number {
    if (this.airTimer <= 0) return 0;
    const t = 1 - this.airTimer / RAMP_AIR_DURATION_SEC;
    return Math.sin(t * Math.PI) * RAMP_PEAK_HEIGHT;
  }

  private render(): void {
    const shakeMag = this.shakeTimer > 0 ? 4 * (this.shakeTimer / 0.28) : 0;
    const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    renderAuliDownhill(this.ctx, {
      timeMs: this.elapsedMs,
      logicalHeight: this.logicalHeight,
      scrollDistancePx: this.scrollDistancePx,
      didaX: this.didaX,
      didaY: this.didaY,
      jumpHeight: this.getJumpHeight(),
      didaState: this.getDidaAnimState(),
      didaFlash: this.hurtTimer > 0 && Math.floor(this.elapsedMs / 75) % 2 === 0,
      chaiActive: this.chaiTimer > 0,
      chaiRatio: this.chaiTimer / CHAI_DURATION_SEC,
      tracks: this.tracks,
      trees: this.trees,
      boulders: this.boulders,
      gates: this.gates,
      ramps: this.ramps,
      collectibles: this.collectibles,
      snowFlakes: this.snowFlakes,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      leopard: this.leopard,
      shakeX,
      shakeY,
      isIdlePrompt: this.status === 'idle',
      character: getSelectedCharacter(),
    });
  }
}
