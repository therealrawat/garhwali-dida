import { sfx } from '../../shared/audio';
import type { DidaAnimState } from '../../shared/dida/sprite';
import { runnerAssets } from '../../shared/runnerAssets';
import { ParallaxSceneryPool } from '../../shared/runnerScenery';
import { getSelectedCharacter, updateBhagDidaStats } from '../../shared/storage';
import type {
  GameCallbacks,
  GameSessionController,
} from '../../shared/types';
import {
  BASE_SPEED,
  CHAI_DURATION_SEC,
  CHAI_SCORE,
  CHAI_SPEED_MULT,
  CHASE_GAP_MAX,
  CHASE_GAP_MIN,
  CHASE_GAP_START,
  COYOTE_TIME_SEC,
  DIDA_HEIGHT,
  DIDA_HITBOX,
  DIDA_X,
  FAST_FALL_MULT,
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
  PREDATOR_SEGMENT_METERS,
  SPEED_ACCEL_PER_SEC,
  SPRING_VAULT_VELOCITY,
  STUMBLE_DURATION_SEC,
  STUMBLE_SPEED_MULT,
  TAKEDOWN_DURATION_SEC,
  TERRAIN_SEGMENT_METERS,
  VAULT_SCORE,
} from './constants';
import { PREDATOR_META, PREDATOR_SEQUENCE } from './predators';
import { renderBhagDida } from './renderer';
import {
  playTerrainFootstep,
  TERRAIN_CONFIGS,
  TERRAIN_SEQUENCE,
} from './terrains';
import type {
  CollectibleItem,
  FloatingText,
  InteractiveObstacle,
  PixelParticle,
  PredatorType,
  TerrainType,
} from './types';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export class BhagDidaEngine implements GameSessionController {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: GameCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedMs = 0;

  private status: 'idle' | 'playing' | 'paused' | 'takedown' | 'gameover' = 'idle';
  private initialBestScore: number;
  private bestScore: number;
  private logicalHeight = LOGICAL_HEIGHT;
  private groundY = LOGICAL_HEIGHT - GROUND_OFFSET_FROM_BOTTOM;

  // Player state
  private didaY = this.groundY - DIDA_HEIGHT;
  private didaVy = 0;
  private onGround = true;
  private onSteppingStone = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private fastFall = false;
  private footstepTimer = 0;
  private stumbleTimer = 0;
  private scratchFlashTimer = 0;
  private chaiTimer = 0;

  // Chase & Biome progression
  private speed = BASE_SPEED;
  private scrollDistancePx = 0;
  private distanceMeters = 0;
  private nextMilestone = MILESTONE_METERS;
  private terrain: TerrainType = 'khet';
  private predator: PredatorType = 'bagh';
  private chaseGap = CHASE_GAP_START;
  private heartbeatTimer = 0;
  private closeGrowlTimer = 0;
  private takedownTimer = 0;
  private predatorEncounters: Record<string, number> = { bagh: 1 };

  // Scoring
  private kafalsCollected = 0;
  private bonusScore = 0;
  private lastHudScore = -1;
  private lastHudKafals = -1;

  // Spawning & Entities
  private nextEntityId = 1;
  private nextSpawnX = LOGICAL_WIDTH + 60;
  private patternIndex = 0;
  private scenery = new ParallaxSceneryPool(LOGICAL_WIDTH);
  private obstacles: InteractiveObstacle[] = [];
  private collectibles: CollectibleItem[] = [];
  private particles: PixelParticle[] = [];
  private floatingTexts: FloatingText[] = [];

  // Screen shake, input & resize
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
    void runnerAssets.ensureGameLoaded('bhag-dida');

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
      for (const c of this.collectibles) c.y += deltaY;
      for (const p of this.particles) p.y += deltaY;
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
      const cfg = TERRAIN_CONFIGS[this.terrain];
      const jumpMult = this.onSteppingStone ? 1.0 : cfg.jumpMult;
      this.didaVy = JUMP_VELOCITY * jumpMult;
      this.onGround = false;
      this.onSteppingStone = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.fastFall = false;
      sfx.jump();
      this.spawnParticles(
        DIDA_X + 14,
        this.didaY + DIDA_HEIGHT,
        5,
        cfg.particleColor,
      );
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
    this.onSteppingStone = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.fastFall = false;
    this.footstepTimer = 0;
    this.stumbleTimer = 0;
    this.scratchFlashTimer = 0;
    this.chaiTimer = 0;

    this.speed = BASE_SPEED;
    this.scrollDistancePx = 0;
    this.distanceMeters = 0;
    this.nextMilestone = MILESTONE_METERS;
    this.terrain = 'khet';
    this.predator = 'bagh';
    this.chaseGap = CHASE_GAP_START;
    this.heartbeatTimer = 0;
    this.closeGrowlTimer = 0;
    this.takedownTimer = 0;
    this.predatorEncounters = { bagh: 1 };

    this.kafalsCollected = 0;
    this.bonusScore = 0;
    this.lastHudScore = -1;
    this.lastHudKafals = -1;

    this.nextEntityId = 1;
    this.nextSpawnX = LOGICAL_WIDTH + 40;
    this.patternIndex = 0;
    this.scenery.reset(LOGICAL_WIDTH);
    this.obstacles = [];
    this.collectibles = [];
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
        this.scrollDistancePx += 36 * dt;
        this.scenery.update(dt, 36, LOGICAL_WIDTH);
      } else if (this.status === 'takedown') {
        this.elapsedMs += dt * 1000;
        this.updateTakedown(dt);
      } else if (this.status === 'gameover') {
        this.elapsedMs += dt * 1000;
        this.updateParticles(dt);
        if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      }

      this.render();
      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  private updatePlaying(dt: number): void {
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
    if (this.scratchFlashTimer > 0) {
      this.scratchFlashTimer = Math.max(0, this.scratchFlashTimer - dt);
    }
    if (this.chaiTimer > 0) this.chaiTimer = Math.max(0, this.chaiTimer - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
    if (this.coyoteTimer > 0) this.coyoteTimer -= dt;

    // 1. Speed progression modified by Terrain, Chai Sprint, and Stumble
    this.speed = Math.min(MAX_SPEED, this.speed + SPEED_ACCEL_PER_SEC * dt);
    const terrainCfg = TERRAIN_CONFIGS[this.terrain];
    const terrainSpeedMult = this.onSteppingStone ? 1.0 : terrainCfg.speedMult;
    const stumbleMult = this.stumbleTimer > 0 ? STUMBLE_SPEED_MULT : 1.0;
    const chaiMult = this.chaiTimer > 0 ? CHAI_SPEED_MULT : 1.0;

    const effectiveSpeed = this.speed * terrainSpeedMult * stumbleMult * chaiMult;
    const dx = effectiveSpeed * dt;

    this.scrollDistancePx += dx;
    this.scenery.update(dt, effectiveSpeed, LOGICAL_WIDTH);
    this.distanceMeters = Math.floor(this.scrollDistancePx * METERS_PER_PIXEL);

    if (this.distanceMeters >= this.nextMilestone) {
      this.floatingTexts.push({
        x: LOGICAL_WIDTH / 2 - 28,
        y: Math.round(this.groundY * 0.34),
        text: `${this.nextMilestone}m`,
        color: '#F4B41A',
        life: 1.0,
      });
      this.nextMilestone += MILESTONE_METERS;
      sfx.milestone();
    }

    // 2. Dynamic Terrain & Predator Rotation
    const nextTerrainIdx =
      Math.floor(this.distanceMeters / TERRAIN_SEGMENT_METERS) % TERRAIN_SEQUENCE.length;
    const nextTerrain = TERRAIN_SEQUENCE[nextTerrainIdx];
    if (nextTerrain !== this.terrain) {
      this.terrain = nextTerrain;
      this.floatingTexts.push({
        x: LOGICAL_WIDTH / 2 - 48,
        y: Math.round(this.groundY * 0.28),
        text: TERRAIN_CONFIGS[nextTerrain].label,
        color: '#EFE9DE',
        life: 1.2,
      });
    }

    const nextPredIdx =
      Math.floor(this.distanceMeters / PREDATOR_SEGMENT_METERS) % PREDATOR_SEQUENCE.length;
    const nextPredator = PREDATOR_SEQUENCE[nextPredIdx];
    if (nextPredator !== this.predator) {
      this.predator = nextPredator;
      this.predatorEncounters[nextPredator] =
        (this.predatorEncounters[nextPredator] ?? 0) + 1;
      // Brief fresh lunge spacing when new predator joins
      this.chaseGap = Math.max(this.chaseGap, 78);
      sfx.predatorGrowl(nextPredator);
      this.floatingTexts.push({
        x: 18,
        y: this.groundY - 52,
        text: `${PREDATOR_META[nextPredator].name} JOINS CHASE`,
        color: PREDATOR_META[nextPredator].accentColor,
        life: 1.25,
      });
    }

    // 3. Chase gap pressure & recovery
    const predMeta = PREDATOR_META[this.predator];
    const masadSurge =
      this.predator === 'masad' && Math.floor(this.elapsedMs / 1800) % 3 === 0
        ? 5.5
        : 0;
    if (this.chaiTimer > 0) {
      this.chaseGap = Math.min(CHASE_GAP_MAX, this.chaseGap + 68 * dt);
    } else if (this.stumbleTimer > 0) {
      this.chaseGap -= 16 * dt;
    } else if (this.terrain === 'water' && this.onGround && !this.onSteppingStone) {
      this.chaseGap -= (predMeta.speedPressure + 6) * dt;
    } else {
      // Smooth clean running gradually recovers gap slightly or maintains tension
      const netDelta =
        this.onGround && !this.onSteppingStone && this.terrain === 'khet'
          ? 2.2 - predMeta.speedPressure * 0.35
          : -predMeta.speedPressure * 0.45 - masadSurge;
      this.chaseGap = clamp(this.chaseGap + netDelta * dt, CHASE_GAP_MIN, CHASE_GAP_MAX);
    }

    // Proximity heartbeat & menacing close-range attack growl
    if (this.chaseGap < 44) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        sfx.heartbeat();
        this.heartbeatTimer = 0.55;
      }
      if (this.chaseGap < 38) {
        this.closeGrowlTimer -= dt;
        if (this.closeGrowlTimer <= 0) {
          sfx.predatorGrowl(this.predator);
          this.closeGrowlTimer = 2.6;
        }
      }
    } else if (this.closeGrowlTimer > 0) {
      this.closeGrowlTimer = Math.max(0, this.closeGrowlTimer - dt);
    }

    if (this.chaseGap <= 0) {
      this.beginTakedown();
      return;
    }

    // 4. Player Vertical Physics & Interactive Platforms
    const prevBottom = this.didaY + DIDA_HEIGHT;
    const gravMult = this.fastFall ? FAST_FALL_MULT : 1;
    this.didaVy = Math.min(MAX_FALL_SPEED, this.didaVy + GRAVITY * gravMult * dt);
    this.didaY += this.didaVy * dt;

    let landedThisFrame = false;
    const wasOnGround = this.onGround;
    this.onGround = false;
    this.onSteppingStone = false;

    const footLeft = DIDA_X + DIDA_HITBOX.offsetX;
    const footRight = footLeft + DIDA_HITBOX.width;
    const currBottom = this.didaY + DIDA_HEIGHT;

    for (const obs of this.obstacles) {
      if (obs.kind === 'rolling-stone') {
        obs.x += (obs.vx - dx / Math.max(dt, 0.001)) * dt;
        obs.vy += 680 * dt;
        obs.y += obs.vy * dt;
        if (obs.y + obs.height >= this.groundY) {
          obs.y = this.groundY - obs.height;
          obs.vy = -195;
        }
      } else {
        obs.x -= dx;
      }

      // Stepping stones & spring boughs act as solid top landings
      if (
        (obs.kind === 'stepping-stone' || obs.kind === 'spring-bough') &&
        this.didaVy >= 0 &&
        footRight > obs.x + 2 &&
        footLeft < obs.x + obs.width - 2 &&
        prevBottom <= obs.y + 6 &&
        currBottom >= obs.y
      ) {
        if (obs.kind === 'spring-bough') {
          this.didaY = obs.y - DIDA_HEIGHT;
          this.didaVy = SPRING_VAULT_VELOCITY;
          this.onGround = false;
          this.onSteppingStone = false;
          this.chaseGap = Math.min(CHASE_GAP_MAX, this.chaseGap + 16);
          this.bonusScore += VAULT_SCORE;
          sfx.springVault();
          this.spawnParticles(obs.x + obs.width / 2, obs.y, 7, '#72B043');
          this.floatingTexts.push({
            x: DIDA_X,
            y: this.didaY - 8,
            text: `VAULT +${VAULT_SCORE}`,
            color: '#72B043',
            life: 0.65,
          });
        } else {
          this.didaY = obs.y - DIDA_HEIGHT;
          this.didaVy = 0;
          this.onGround = true;
          this.onSteppingStone = true;
          landedThisFrame = !wasOnGround;
          if (!obs.triggered) {
            obs.triggered = true;
            this.chaseGap = Math.min(CHASE_GAP_MAX, this.chaseGap + 6);
          }
        }
      }
    }

    // Ground collision
    if (this.didaY + DIDA_HEIGHT >= this.groundY) {
      this.didaY = this.groundY - DIDA_HEIGHT;
      this.didaVy = 0;
      this.onGround = true;
      landedThisFrame = !wasOnGround;
    }

    if (this.onGround) {
      this.coyoteTimer = COYOTE_TIME_SEC;
      if (landedThisFrame) {
        if (terrainCfg.slipperyLanding && !this.onSteppingStone) {
          this.stumbleTimer = Math.max(this.stumbleTimer, 0.14);
        }
        if (this.onSteppingStone) {
          sfx.stoneStep();
        } else {
          playTerrainFootstep(this.terrain);
        }
        this.spawnParticles(
          DIDA_X + 14,
          this.didaY + DIDA_HEIGHT,
          4,
          this.onSteppingStone ? '#D6DFEB' : terrainCfg.particleColor,
        );
      }

      // Terrain-specific rhythmic footsteps
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = this.chaiTimer > 0 ? 0.14 : 0.21;
        if (this.onSteppingStone) {
          sfx.stoneStep();
        } else {
          playTerrainFootstep(this.terrain);
          this.spawnParticles(
            DIDA_X + 10,
            this.didaY + DIDA_HEIGHT - 1,
            2,
            terrainCfg.particleColor,
          );
        }
      }

      this.tryExecuteJump();
    }

    // 5. Spawn Ahead
    this.nextSpawnX -= dx;
    while (this.nextSpawnX < LOGICAL_WIDTH + 180) {
      this.spawnNextPattern();
    }

    // 6. Obstacle & Reekh Smash Interactions
    const playerBox = {
      x: DIDA_X + DIDA_HITBOX.offsetX,
      y: this.didaY + DIDA_HITBOX.offsetY,
      w: DIDA_HITBOX.width,
      h: DIDA_HITBOX.height,
    };

    const predatorX = DIDA_X - this.chaseGap - 34;

    // Masad trails faint drifting ectoplasm mist behind itself while gliding
    if (this.predator === 'masad' && predatorX > -30 && Math.random() < 0.35) {
      this.particles.push({
        x: predatorX + 4 + Math.random() * 14,
        y: this.groundY - 14 - Math.random() * 20,
        vx: -24 - Math.random() * 25,
        vy: -8 - Math.random() * 14,
        size: 2,
        color: Math.random() < 0.6 ? '#A8DADC' : '#E6F4F8',
        life: 0.45 + Math.random() * 0.25,
        gravity: -16,
      });
    }

    for (const obs of this.obstacles) {
      // Reekh smashes right through wooden bushes/twigs behind Dida;
      // Masad floats/phases straight through obstacles without breaking or slowing.
      if (
        this.predator === 'reekh' &&
        !obs.smashedByPredator &&
        (obs.kind === 'twig' || obs.kind === 'thick-bush') &&
        obs.x <= predatorX + 30 &&
        obs.x + obs.width >= predatorX
      ) {
        obs.smashedByPredator = true;
        this.shakeTimer = Math.max(this.shakeTimer, 0.1);
        sfx.twigSnap();
        this.spawnParticles(obs.x + obs.width / 2, obs.y + 8, 8, '#7A4928');
      } else if (
        this.predator === 'masad' &&
        obs.x <= predatorX + 26 &&
        obs.x + obs.width >= predatorX &&
        Math.random() < 0.25
      ) {
        this.particles.push({
          x: obs.x + obs.width / 2,
          y: obs.y + obs.height / 2,
          vx: -18,
          vy: -16,
          size: 2,
          color: '#A8DADC',
          life: 0.3,
          gravity: -12,
        });
      }

      if (
        obs.triggered ||
        obs.smashedByPredator ||
        obs.kind === 'stepping-stone' ||
        obs.kind === 'spring-bough'
      ) {
        continue;
      }

      const ox = obs.x + obs.hitboxInsetX;
      const oy = obs.y + obs.hitboxInsetY;
      const ow = obs.width - obs.hitboxInsetX * 2;
      const oh = obs.height - obs.hitboxInsetY * 2;

      const hit =
        playerBox.x < ox + ow &&
        playerBox.x + playerBox.w > ox &&
        playerBox.y < oy + oh &&
        playerBox.y + playerBox.h > oy;

      if (hit) {
        obs.triggered = true;
        if (this.chaiTimer > 0) {
          // Chai sprint smashes obstacles cleanly without slowing down!
          obs.smashedByPredator = true;
          sfx.twigSnap();
          this.spawnParticles(ox + ow / 2, oy + oh / 2, 8, '#F4B41A');
          continue;
        }

        if (obs.kind === 'twig') {
          obs.smashedByPredator = true;
          this.stumbleTimer = 0.45;
          this.chaseGap = Math.max(0, this.chaseGap - 22);
          sfx.twigSnap();
          this.spawnParticles(ox + ow / 2, oy + oh / 2, 10, '#8C6D46');
          this.floatingTexts.push({
            x: DIDA_X - 4,
            y: this.didaY - 4,
            text: 'STUMBLE',
            color: '#F4B41A',
            life: 0.55,
          });
        } else if (obs.kind === 'thick-bush') {
          this.stumbleTimer = STUMBLE_DURATION_SEC;
          this.scratchFlashTimer = 0.28;
          this.chaseGap = Math.max(0, this.chaseGap - predMeta.stumblePenalty);
          sfx.footstepBush();
          sfx.hurt();
          this.shakeTimer = 0.16;
          this.spawnParticles(ox + ow / 2, oy + oh / 2, 10, '#E0243C');
          this.floatingTexts.push({
            x: DIDA_X - 4,
            y: this.didaY - 4,
            text: 'SNAGGED',
            color: '#FF8596',
            life: 0.6,
          });
        } else if (obs.kind === 'rolling-stone') {
          this.stumbleTimer = 0.65;
          this.scratchFlashTimer = 0.25;
          this.chaseGap = Math.max(0, this.chaseGap - (predMeta.stumblePenalty + 6));
          sfx.stoneCrash(0.95);
          this.shakeTimer = 0.22;
          this.spawnParticles(ox + ow / 2, oy + oh / 2, 10, '#9CA3AF');
        }

        if (this.chaseGap <= 0) {
          this.beginTakedown();
          return;
        }
      }
    }

    // 7. Collectibles (Wild Kafals & Hot Chai)
    for (const item of this.collectibles) {
      item.x -= dx;
      if (!item.collected) {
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
            this.chaseGap = Math.min(CHASE_GAP_MAX, this.chaseGap + 7);
            this.callbacks.onKafalCollect?.(1);
            sfx.kafal();
            this.spawnParticles(item.x + 6, item.y + 6, 6, '#FF758F');
            this.floatingTexts.push({
              x: item.x,
              y: item.y - 4,
              text: '+1',
              color: '#FF8596',
              life: 0.55,
            });
          } else {
            this.chaiTimer = CHAI_DURATION_SEC;
            this.bonusScore += CHAI_SCORE;
            this.chaseGap = CHASE_GAP_MAX;
            sfx.chaiBoost();
            this.spawnParticles(item.x + 7, item.y + 7, 12, '#F4B41A');
            this.floatingTexts.push({
              x: item.x - 10,
              y: item.y - 6,
              text: 'CHAI SPRINT',
              color: '#F4B41A',
              life: 0.85,
            });
          }
        }
      }
    }

    // Prune off-screen
    this.obstacles = this.obstacles.filter((o) => o.x + o.width > -60);
    this.collectibles = this.collectibles.filter(
      (c) => !c.collected && c.x + c.size > -30,
    );

    this.updateParticles(dt);
    this.emitHud(false);
  }

  private spawnNextPattern(): void {
    const x = Math.max(LOGICAL_WIDTH + 24, this.nextSpawnX);
    const difficulty = Math.min(1, this.distanceMeters / 900);
    const gapBase = 132 + this.speed * 0.32;
    const pIdx = this.patternIndex++;
    let widthUsed = 48;

    if (this.terrain === 'water') {
      // Gadhera water sequence with dry stepping stones + occasional stones/kafals
      const stones = 2 + (pIdx % 2);
      for (let i = 0; i < stones; i++) {
        const sx = x + i * 74;
        this.obstacles.push({
          id: this.nextEntityId++,
          kind: 'stepping-stone',
          x: sx,
          y: this.groundY - 6,
          vx: 0,
          vy: 0,
          width: 38,
          height: 8,
          hitboxInsetX: 0,
          hitboxInsetY: 0,
          triggered: false,
          smashedByPredator: false,
          rotationPhase: 0,
        });
        this.collectibles.push({
          id: this.nextEntityId++,
          kind: 'kafal',
          x: sx + 12,
          y: this.groundY - 32,
          size: 12,
          collected: false,
          bobPhase: i * 0.8,
        });
      }
      widthUsed = stones * 74;
    } else if (pIdx % 5 === 2) {
      // Springy pine bough vault with high Kafal or Chai
      this.obstacles.push({
        id: this.nextEntityId++,
        kind: 'spring-bough',
        x,
        y: this.groundY - 14,
        vx: 0,
        vy: 0,
        width: 28,
        height: 14,
        hitboxInsetX: 2,
        hitboxInsetY: 2,
        triggered: false,
        smashedByPredator: false,
        rotationPhase: 0,
      });
      const isChai = pIdx % 10 === 7;
      this.collectibles.push({
        id: this.nextEntityId++,
        kind: isChai ? 'chai' : 'kafal',
        x: x + 36,
        y: this.groundY - 66,
        size: isChai ? 14 : 12,
        collected: false,
        bobPhase: 0,
      });
      widthUsed = 64;
    } else if (pIdx % 4 === 3 && this.distanceMeters > 80) {
      // Rolling stone dropping down from higher slope
      this.obstacles.push({
        id: this.nextEntityId++,
        kind: 'rolling-stone',
        x: x + 40,
        y: Math.max(24, this.groundY - 96),
        vx: -85 - difficulty * 45,
        vy: 0,
        width: 18,
        height: 18,
        hitboxInsetX: 3,
        hitboxInsetY: 3,
        triggered: false,
        smashedByPredator: false,
        rotationPhase: 0,
      });
      this.collectibles.push({
        id: this.nextEntityId++,
        kind: 'kafal',
        x,
        y: this.groundY - 24,
        size: 12,
        collected: false,
        bobPhase: 0,
      });
      widthUsed = 66;
    } else if (this.terrain === 'bush' || pIdx % 3 === 0) {
      // Thick Hisalu bush + breakable twig combo
      this.obstacles.push({
        id: this.nextEntityId++,
        kind: 'thick-bush',
        x,
        y: this.groundY - 20,
        vx: 0,
        vy: 0,
        width: 28,
        height: 20,
        hitboxInsetX: 5,
        hitboxInsetY: 5,
        triggered: false,
        smashedByPredator: false,
        rotationPhase: 0,
      });
      this.collectibles.push({
        id: this.nextEntityId++,
        kind: 'kafal',
        x: x + 8,
        y: this.groundY - 52,
        size: 12,
        collected: false,
        bobPhase: 0,
      });
      widthUsed = 42;
    } else {
      // Breakable dry twigs cluster
      this.obstacles.push({
        id: this.nextEntityId++,
        kind: 'twig',
        x,
        y: this.groundY - 14,
        vx: 0,
        vy: 0,
        width: 24,
        height: 14,
        hitboxInsetX: 4,
        hitboxInsetY: 3,
        triggered: false,
        smashedByPredator: false,
        rotationPhase: 0,
      });
      this.collectibles.push({
        id: this.nextEntityId++,
        kind: 'kafal',
        x: x + 6,
        y: this.groundY - 46,
        size: 12,
        collected: false,
        bobPhase: 0,
      });
      widthUsed = 36;
    }

    this.nextSpawnX = x + widthUsed + gapBase * (1 - difficulty * 0.14) + Math.random() * 44;
  }

  private beginTakedown(): void {
    this.status = 'takedown';
    this.takedownTimer = TAKEDOWN_DURATION_SEC;
    this.shakeTimer = this.predator === 'masad' ? 0.36 : 0.55;
    this.chaseGap = 0;

    sfx.predatorGrowl(this.predator);
    if (this.predator === 'masad') {
      sfx.ghostClaim();
    } else {
      sfx.slashImpact();
    }

    // Pale mist + dark crimson splatter for Masad; crimson pixel splatter for Bagh/Reekh
    const colors =
      this.predator === 'masad'
        ? ['#A8DADC', '#E6F4F8', '#9E2A2B', '#6E1214']
        : ['#9E2A2B', '#6E1214', '#E0243C'];
    for (let i = 0; i < 24; i++) {
      this.particles.push({
        x: DIDA_X + 12,
        y: this.didaY + 18,
        vx: (Math.random() - (this.predator === 'masad' ? 0.5 : 0.35)) * 145,
        vy: -55 - Math.random() * 95,
        size: Math.random() < 0.45 ? 2 : 3,
        color: colors[i % colors.length],
        life: 0.7 + Math.random() * 0.45,
        gravity: this.predator === 'masad' ? 140 : 340,
      });
    }
  }

  private updateTakedown(dt: number): void {
    this.takedownTimer = Math.max(0, this.takedownTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    this.updateParticles(dt);

    // Emit secondary flecks mid-takedown
    if (this.takedownTimer > 0.35 && Math.random() < 0.45) {
      const ghostColor = Math.random() < 0.55 ? '#A8DADC' : '#9E2A2B';
      const beastColor = Math.random() < 0.5 ? '#9E2A2B' : '#6E1214';
      this.particles.push({
        x: DIDA_X + 14 + (Math.random() - 0.5) * 14,
        y: this.didaY + 16 + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 110,
        vy: -35 - Math.random() * 65,
        size: 2,
        color: this.predator === 'masad' ? ghostColor : beastColor,
        life: 0.45,
        gravity: this.predator === 'masad' ? 80 : 320,
      });
    }

    if (this.takedownTimer <= 0) {
      this.finalizeGameOver();
    }
  }

  private finalizeGameOver(): void {
    this.status = 'gameover';
    this.shakeTimer = 0;
    sfx.gameOver(0.12);

    const { bestDistance } = updateBhagDidaStats(
      this.distanceMeters,
      this.predatorEncounters,
    );
    const finalScore = this.currentScore();
    const isNewHighScore = finalScore > this.initialBestScore;
    this.bestScore = Math.max(this.bestScore, finalScore);
    this.initialBestScore = this.bestScore;

    const meta = PREDATOR_META[this.predator];
    this.emitHud(true);
    this.callbacks.onGameOver({
      score: finalScore,
      kafals: this.kafalsCollected,
      isNewHighScore,
      distance: this.distanceMeters,
      badgeText: meta.badgeText,
      summary: `Ran ${this.distanceMeters} m (Best ${bestDistance} m) across ${TERRAIN_CONFIGS[this.terrain].label.toLowerCase()}.`,
    });
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const ft of this.floatingTexts) {
      ft.y -= 26 * dt;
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
        vx: (Math.random() - 0.5) * 105,
        vy: -35 - Math.random() * 80,
        size: Math.random() < 0.5 ? 2 : 3,
        color,
        life: 0.32 + Math.random() * 0.24,
        gravity: 300,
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

    const activeMult =
      this.speed / BASE_SPEED * (this.chaiTimer > 0 ? CHAI_SPEED_MULT : 1);

    this.callbacks.onHudUpdate({
      score,
      kafals: this.kafalsCollected,
      bestScore: this.bestScore,
      distance: this.distanceMeters,
      speedMultiplier: Number(activeMult.toFixed(1)),
    });
  }

  private getDidaAnimState(): DidaAnimState {
    if (this.status === 'gameover' || this.status === 'takedown') return 'hurt';
    if (this.status === 'idle') return 'idle';
    if (!this.onGround) return this.didaVy < 0 ? 'jump' : 'fall';
    if (this.stumbleTimer > 0) return 'stumble';
    return 'sprint';
  }

  private render(): void {
    const shakeMag = this.shakeTimer > 0 ? 4 * (this.shakeTimer / 0.35) : 0;
    const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    renderBhagDida(this.ctx, {
      timeMs: this.elapsedMs,
      logicalHeight: this.logicalHeight,
      groundY: this.groundY,
      scrollDistancePx: this.scrollDistancePx,
      distanceMeters: this.distanceMeters,
      terrain: this.terrain,
      predator: this.predator,
      chaseGap: this.chaseGap,
      didaX: DIDA_X,
      didaY: this.didaY,
      didaState: this.getDidaAnimState(),
      didaFlash: this.scratchFlashTimer > 0 && Math.floor(this.elapsedMs / 75) % 2 === 0,
      character: getSelectedCharacter(),
      scratchFlash: this.scratchFlashTimer > 0,
      chaiActive: this.chaiTimer > 0,
      chaiRatio: this.chaiTimer / CHAI_DURATION_SEC,
      takedownActive: this.status === 'takedown' || this.status === 'gameover',
      takedownProgress:
        this.status === 'gameover'
          ? 1
          : 1 - this.takedownTimer / TAKEDOWN_DURATION_SEC,
      obstacles: this.obstacles,
      collectibles: this.collectibles,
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
