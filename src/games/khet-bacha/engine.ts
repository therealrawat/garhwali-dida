import { sfx } from '../../shared/audio';
import type { DidaAnimState } from '../../shared/dida/sprite';
import { getSelectedCharacter, updateBestWave } from '../../shared/storage';
import type {
  GameCallbacks,
  GameSessionController,
} from '../../shared/types';
import {
  CHAPPAL_HITSTOP_SEC,
  CHAPPAL_SPEED,
  CROP_PATCH_XS,
  DIDA_MOVE_SPEED,
  DIDA_WALL_MARGIN,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MAX_CROP_HEARTS,
  PATCHES_PER_ROW,
  PEBBLE_SPEED,
  RAGE_MAX,
  RAGE_ON_BOAR_SHOO,
  RAGE_ON_HIT,
  RAGE_ON_SHOO,
  SCORE_CHAPPAL_BONUS,
  SCORE_HIT,
  SCORE_SHOO_BOAR,
  SCORE_SHOO_COW,
  SCORE_SHOO_MONKEY,
  SCORE_WAVE_CLEAR_BASE,
  TAP_TARGET_RADIUS,
  TERRACE_COUNT,
  THROW_COOLDOWN_SEC,
  getSceneLayout,
  type SceneLayout,
} from './constants';
import { khetBachaAssets } from './assets';
import { renderKhetBacha } from './renderer';
import { getInvaderHeight, getInvaderY } from './sprites';
import type {
  CropKind,
  CropPatch,
  FloatingText,
  Invader,
  InvaderKind,
  Particle,
  Projectile,
  ScheduledSpawn,
  ShoutBubble,
} from './types';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

const ROW_CROP_KINDS: readonly CropKind[] = ['mandua', 'saag', 'veg', 'jhangora'];
const ROW_KHET_NAMES = ['Mandua', 'Lai saag', 'Veg', 'Jhangora'] as const;
const SHOUT_WORDS = ['Hat', 'Aee', 'Chal', 'Bhag'] as const;

export class KhetBachaEngine implements GameSessionController {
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
  private resizeObserver: ResizeObserver | null = null;

  // Dida on the puista wall
  private didaX = LOGICAL_WIDTH / 2;
  private didaTargetX = LOGICAL_WIDTH / 2;
  private didaFlipX = false;
  private didaMoving = false;
  private dandaSwingTimer = 0;
  private didaHurtTimer = 0;
  private didaCheerTimer = 0;
  private throwCooldown = 0;

  // Keyboard aim cursor
  private aimRow = 0;
  private showAimCursor = false;

  // Progression & resources
  private score = 0;
  private kafalsCollected = 0;
  private wave = 1;
  private highestWaveCleared = 0;
  private cropHearts = MAX_CROP_HEARTS;
  private ruinedRow: number | null = null;
  private rage = 0;
  private shooCount = 0;
  private lastHudScore = -1;
  private lastHudKafals = -1;
  private lastHudWave = -1;

  // Wave & timers
  private nextEntityId = 1;
  private spawnQueue: ScheduledSpawn[] = [];
  private waveElapsed = 0;
  private waveBannerTimer = 0;
  private waveBannerText = '';
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private chappalHighlightRow: number | null = null;
  private chappalHighlightTimer = 0;

  // Audio cooldowns (ms) to prevent overlapping SFX spam
  private lastShoutSfxMs = -1000;
  private lastMunchSfxMs = -1000;
  private lastAnimalSfxMs = -1000;
  private lastSlapSfxMs = -1000;
  private lastKafalSfxMs = -1000;

  // Entities
  private crops: CropPatch[] = [];
  private invaders: Invader[] = [];
  private projectiles: Projectile[] = [];
  private shouts: ShoutBubble[] = [];
  private particles: Particle[] = [];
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
    this.syncViewportSize();
    this.ctx.imageSmoothingEnabled = false;
    khetBachaAssets.ensureLoaded();

    this.resetWorld();
    this.bindInputListeners();
    this.emitHud(true);
    this.startLoop();
  }

  private getTargetLogicalHeight(): number {
    const target = this.canvas.parentElement ?? this.canvas;
    const rect = target.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      const aspect = rect.height / rect.width;
      return Math.max(580, Math.min(760, Math.round(LOGICAL_WIDTH * aspect)));
    }
    return LOGICAL_HEIGHT;
  }

  private syncViewportSize(): void {
    const nextHeight = this.getTargetLogicalHeight();
    this.logicalHeight = nextHeight;
    if (this.canvas.height !== nextHeight) {
      this.canvas.height = nextHeight;
      this.ctx.imageSmoothingEnabled = false;
    }
  }

  private onResize = (): void => {
    this.syncViewportSize();
  };

  private resetWorld(): void {
    this.didaX = LOGICAL_WIDTH / 2;
    this.didaTargetX = LOGICAL_WIDTH / 2;
    this.didaFlipX = false;
    this.didaMoving = false;
    this.dandaSwingTimer = 0;
    this.didaHurtTimer = 0;
    this.didaCheerTimer = 0;
    this.throwCooldown = 0;
    this.aimRow = 0;
    this.showAimCursor = false;

    this.score = 0;
    this.kafalsCollected = 0;
    this.wave = 1;
    this.highestWaveCleared = 0;
    this.cropHearts = MAX_CROP_HEARTS;
    this.ruinedRow = null;
    this.rage = 0;
    this.shooCount = 0;

    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.waveBannerTimer = 0;
    this.waveBannerText = '';
    this.chappalHighlightRow = null;
    this.chappalHighlightTimer = 0;

    this.invaders = [];
    this.projectiles = [];
    this.shouts = [];
    this.particles = [];
    this.floatingTexts = [];
    this.buildCrops();
    this.buildWaveQueue(1);
  }

  private buildCrops(): void {
    this.crops = [];
    for (let row = 0; row < TERRACE_COUNT; row++) {
      const kind = ROW_CROP_KINDS[row];
      for (let col = 0; col < PATCHES_PER_ROW; col++) {
        this.crops.push({
          id: this.nextEntityId++,
          row,
          col,
          x: CROP_PATCH_XS[col],
          kind,
          variant: (row + col) % 2,
          hp: 2,
          maxHp: 2,
          shakeTimer: 0,
          regrowFlashTimer: 0,
        });
      }
    }
  }

  private buildWaveQueue(waveNum: number): void {
    this.spawnQueue = [];
    this.waveElapsed = 0;

    const totalCount = Math.min(22, 6 + waveNum * 2);
    const baseInterval = Math.max(0.68, 1.85 - waveNum * 0.14);
    let t = 0.45;

    for (let i = 0; i < totalCount; i++) {
      const roll = Math.random();
      let kind: InvaderKind = 'cow';
      if (waveNum === 1) {
        kind = i >= totalCount - 2 || roll > 0.72 ? 'monkey' : 'cow';
      } else if (waveNum === 2) {
        kind = roll < 0.46 ? 'cow' : roll < 0.85 ? 'monkey' : 'boar';
      } else {
        if (roll < 0.34) kind = 'cow';
        else if (roll < 0.68) kind = 'monkey';
        else kind = 'boar';
      }

      const row = Math.floor(Math.random() * TERRACE_COUNT);
      const side: 'left' | 'right' = Math.random() < 0.5 ? 'left' : 'right';
      this.spawnQueue.push({ delaySec: t, kind, row, side });

      // Occasional double-spawn pressure in later waves
      const jitter = (Math.random() - 0.35) * 0.45;
      t += Math.max(0.42, baseInterval + jitter);
    }

    this.waveBannerText = `Wave ${waveNum}`;
    this.waveBannerTimer = 1.4;
  }

  private spawnInvader(kind: InvaderKind, row: number, side: 'left' | 'right'): void {
    const dir: 1 | -1 = side === 'left' ? 1 : -1;
    const x = side === 'left' ? -14 : LOGICAL_WIDTH + 14;
    const speedScale = 1 + Math.min(0.55, (this.wave - 1) * 0.075);

    if (kind === 'cow') {
      const hp = this.wave >= 3 && Math.random() < 0.55 ? 3 : 2;
      this.invaders.push({
        id: this.nextEntityId++,
        kind: 'cow',
        row,
        fromRow: row,
        toRow: row,
        hopProgress: 0,
        hopDuration: 0,
        hopCooldown: 99,
        x,
        dir,
        speed: (22 + Math.random() * 8) * speedScale,
        hp,
        maxHp: hp,
        behavior: 'enter',
        targetPatchId: null,
        munchTimer: 0,
        munchDuration: Math.max(1.05, 1.45 - (this.wave - 1) * 0.05),
        warnTimer: 0,
        hitFlashTimer: 0,
        stunTimer: 0,
        carryingLoot: false,
        animSeed: Math.random() * 10,
      });
    } else if (kind === 'monkey') {
      const hp = this.wave >= 5 && Math.random() < 0.35 ? 2 : 1;
      this.invaders.push({
        id: this.nextEntityId++,
        kind: 'monkey',
        row,
        fromRow: row,
        toRow: row,
        hopProgress: 0,
        hopDuration: 0,
        hopCooldown: 0.9 + Math.random() * 1.1,
        x,
        dir,
        speed: (48 + Math.random() * 14) * speedScale,
        hp,
        maxHp: hp,
        behavior: 'enter',
        targetPatchId: null,
        munchTimer: 0,
        munchDuration: Math.max(0.75, 1.0 - (this.wave - 1) * 0.03),
        warnTimer: 0,
        hitFlashTimer: 0,
        stunTimer: 0,
        carryingLoot: false,
        animSeed: Math.random() * 10,
      });
    } else {
      // Wild Boar: snorts at edge, then charges low and fast!
      this.invaders.push({
        id: this.nextEntityId++,
        kind: 'boar',
        row,
        fromRow: row,
        toRow: row,
        hopProgress: 0,
        hopDuration: 0,
        hopCooldown: 99,
        x: side === 'left' ? 14 : LOGICAL_WIDTH - 14,
        dir,
        speed: (72 + Math.random() * 16) * speedScale,
        hp: 2,
        maxHp: 2,
        behavior: 'charge-warn',
        targetPatchId: null,
        munchTimer: 0,
        munchDuration: 0.42,
        warnTimer: 0.65,
        hitFlashTimer: 0,
        stunTimer: 0,
        carryingLoot: false,
        animSeed: Math.random() * 10,
      });
      sfx.boarGrunt();
    }
  }

  public start(): void {
    if (this.status === 'playing') return;
    this.status = 'playing';
    sfx.start();
    this.emitHud(true);
  }

  public pause(): void {
    if (this.status === 'playing') {
      this.status = 'paused';
    }
  }

  public resume(): void {
    if (this.status === 'paused') {
      this.status = 'playing';
      this.lastTimestamp = performance.now();
    }
  }

  public restart(): void {
    this.resetWorld();
    this.status = 'playing';
    this.lastTimestamp = performance.now();
    sfx.start();
    this.emitHud(true);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.unbindInputListeners();
  }

  private canvasCoordsFromPointer(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return { x: LOGICAL_WIDTH / 2, y: this.logicalHeight / 2 };
    }
    const x = clamp(((e.clientX - rect.left) / rect.width) * LOGICAL_WIDTH, 0, LOGICAL_WIDTH);
    const y = clamp(
      ((e.clientY - rect.top) / rect.height) * this.logicalHeight,
      0,
      this.logicalHeight,
    );
    return { x, y };
  }

  private onPointerDown = (e: PointerEvent): void => {
    e.preventDefault();
    sfx.unlock();

    if (this.status === 'idle') {
      this.start();
      const { x, y } = this.canvasCoordsFromPointer(e);
      this.handleTap(x, y);
      return;
    }

    if (this.status !== 'playing') return;
    const { x, y } = this.canvasCoordsFromPointer(e);
    this.showAimCursor = false;
    this.handleTap(x, y);
  };

  private bindInputListeners(): void {
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('resize', this.onResize);

    if (typeof ResizeObserver !== 'undefined') {
      const target = this.canvas.parentElement ?? this.canvas;
      this.resizeObserver = new ResizeObserver(() => {
        this.syncViewportSize();
      });
      this.resizeObserver.observe(target);
    }
  }

  private unbindInputListeners(): void {
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('resize', this.onResize);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  public handleKeyDown = (e: KeyboardEvent): void => {
    if (this.status === 'idle') {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        sfx.unlock();
        this.start();
      }
      return;
    }
    if (this.status !== 'playing') return;

    this.showAimCursor = true;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      this.didaTargetX = clamp(
        this.didaTargetX - 28,
        DIDA_WALL_MARGIN,
        LOGICAL_WIDTH - DIDA_WALL_MARGIN,
      );
      this.didaFlipX = true;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      this.didaTargetX = clamp(
        this.didaTargetX + 28,
        DIDA_WALL_MARGIN,
        LOGICAL_WIDTH - DIDA_WALL_MARGIN,
      );
      this.didaFlipX = false;
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      this.aimRow = (this.aimRow + TERRACE_COUNT - 1) % TERRACE_COUNT;
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      this.aimRow = (this.aimRow + 1) % TERRACE_COUNT;
    } else if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      const layout = getSceneLayout(this.logicalHeight);
      const rowLayout = layout.rows[this.aimRow] ?? layout.rows[0];
      // Find closest invader in aimed row, or throw at cursor spot
      const rowTarget = this.findNearestInvader(this.didaTargetX, rowLayout.groundY - 8, 95);
      if (rowTarget) {
        this.throwPebbleAtInvader(rowTarget, layout);
      } else {
        this.throwPebbleAtPoint(this.didaTargetX, rowLayout.groundY - 8, layout);
      }
    } else if (e.code === 'KeyC' || e.code === 'KeyE' || e.code === 'ShiftLeft') {
      e.preventDefault();
      this.tryActivateChappal();
    }
  };

  private handleTap(tapX: number, tapY: number): void {
    const layout = getSceneLayout(this.logicalHeight);
    const btn = layout.chappalButton;

    // 1. Check Chappal Rage button tap
    if (
      tapX >= btn.x - 4 &&
      tapX <= btn.x + btn.w + 4 &&
      tapY >= btn.y - 4 &&
      tapY <= btn.y + btn.h + 4
    ) {
      this.tryActivateChappal();
      return;
    }

    // 2. Ignore taps inside the top HUD bar
    if (tapY < layout.hudHeight) return;

    if (this.throwCooldown > 0) return;

    // 3. Find tapped invader within generous mobile hit radius
    const hitRadius = TAP_TARGET_RADIUS + 8;
    const target = this.findNearestInvader(tapX, tapY, hitRadius);

    if (target) {
      this.throwPebbleAtInvader(target, layout);
    } else {
      // Throw toward tapped terrace spot so Dida still shouts & tosses responsively
      const clampedY = Math.max(layout.terracesTopY + 8, Math.min(layout.terracesBottomY - 6, tapY));
      this.throwPebbleAtPoint(tapX, clampedY, layout);
    }
  }

  private findNearestInvader(
    x: number,
    y: number,
    maxDist: number,
  ): Invader | null {
    const layout = getSceneLayout(this.logicalHeight);
    let best: Invader | null = null;
    let bestScore = Infinity;

    for (const inv of this.invaders) {
      if (inv.behavior === 'flee') continue;
      const iy = getInvaderY(inv, layout) + getInvaderHeight(inv.kind) * 0.5;
      const dx = inv.x - x;
      const dy = iy - y;
      const dist = Math.hypot(dx, dy);
      if (dist <= maxDist) {
        // Prioritize actively munching/charging threats when overlapping
        const threatBias = inv.behavior === 'munch' ? -6 : 0;
        const score = dist + threatBias;
        if (score < bestScore) {
          bestScore = score;
          best = inv;
        }
      }
    }

    return best;
  }

  private performDidaThrowPose(targetX: number, layout: SceneLayout, shoutWord?: string): void {
    this.didaTargetX = clamp(targetX, DIDA_WALL_MARGIN, LOGICAL_WIDTH - DIDA_WALL_MARGIN);
    this.didaFlipX = targetX < this.didaX;
    this.dandaSwingTimer = 0.2;
    this.throwCooldown = THROW_COOLDOWN_SEC;

    const word = shoutWord ?? SHOUT_WORDS[Math.floor(Math.random() * SHOUT_WORDS.length)];
    const shoutKind = word === 'Aee' ? 'aee' : 'hat';
    if (this.elapsedMs - this.lastShoutSfxMs >= 720) {
      this.lastShoutSfxMs = this.elapsedMs;
      sfx.didaShout(shoutKind);
    }
    sfx.pebbleToss();

    const didaTopY = layout.wallTopY - 64;
    this.shouts.push({
      id: this.nextEntityId++,
      x: clamp(this.didaX + (this.didaFlipX ? -18 : 16), 24, LOGICAL_WIDTH - 24),
      y: didaTopY - 4,
      text: word,
      accentColor: '#F4B41A',
      life: 0.55,
      maxLife: 0.55,
    });
  }

  private throwPebbleAtInvader(inv: Invader, layout: SceneLayout): void {
    this.performDidaThrowPose(inv.x, layout);
    const startX = this.didaX + (this.didaFlipX ? -10 : 10);
    const startY = layout.wallTopY - 36;
    const targetY = getInvaderY(inv, layout) + getInvaderHeight(inv.kind) * 0.5;
    const dist = Math.hypot(inv.x - startX, targetY - startY);
    const duration = clamp(dist / PEBBLE_SPEED, 0.08, 0.42);

    this.projectiles.push({
      id: this.nextEntityId++,
      kind: 'pebble',
      x: startX,
      y: startY,
      startX,
      startY,
      targetX: inv.x,
      targetY,
      targetInvaderId: inv.id,
      progress: 0,
      duration,
      row: inv.row,
      dir: inv.x >= startX ? 1 : -1,
      rotation: 0,
      hitIds: [],
    });
  }

  private throwPebbleAtPoint(targetX: number, targetY: number, layout: SceneLayout): void {
    this.performDidaThrowPose(targetX, layout);
    const startX = this.didaX + (this.didaFlipX ? -10 : 10);
    const startY = layout.wallTopY - 36;
    const dist = Math.hypot(targetX - startX, targetY - startY);
    const duration = clamp(dist / PEBBLE_SPEED, 0.08, 0.42);

    this.projectiles.push({
      id: this.nextEntityId++,
      kind: 'pebble',
      x: startX,
      y: startY,
      startX,
      startY,
      targetX,
      targetY,
      targetInvaderId: null,
      progress: 0,
      duration,
      row: 0,
      dir: targetX >= startX ? 1 : -1,
      rotation: 0,
      hitIds: [],
    });
  }

  private tryActivateChappal(): void {
    if (this.status !== 'playing' || this.rage < RAGE_MAX) return;

    const activeInvaders = this.invaders.filter((i) => i.behavior !== 'flee');
    if (activeInvaders.length === 0) {
      this.floatingTexts.push({
        x: LOGICAL_WIDTH / 2 - 42,
        y: this.logicalHeight - 54,
        text: 'No invaders',
        color: '#F4B41A',
        life: 0.7,
      });
      return;
    }

    // Select the terrace row with highest threat score
    const rowScores = [0, 0, 0, 0];
    for (const inv of activeInvaders) {
      let weight = 10;
      if (inv.behavior === 'munch') weight += 30;
      if (inv.kind === 'boar') weight += 18;
      if (inv.kind === 'monkey') weight += 12;
      if (inv.carryingLoot) weight += 24;
      rowScores[inv.row] += weight;
    }

    let targetRow = 0;
    let bestRowScore = -1;
    for (let r = 0; r < TERRACE_COUNT; r++) {
      if (rowScores[r] > bestRowScore) {
        bestRowScore = rowScores[r];
        targetRow = r;
      }
    }

    const layout = getSceneLayout(this.logicalHeight);
    const rowLayout = layout.rows[targetRow] ?? layout.rows[0];
    const rowCenterY = rowLayout.groundY - 16;

    this.rage = 0;
    this.chappalHighlightRow = targetRow;
    this.chappalHighlightTimer = 0.55;
    this.didaCheerTimer = 0.65;
    this.dandaSwingTimer = 0.25;
    this.didaFlipX = false;

    sfx.didaShout('chappal');
    sfx.chappalThrow();

    const didaTopY = layout.wallTopY - 64;
    this.shouts.push({
      id: this.nextEntityId++,
      x: clamp(this.didaX, 46, LOGICAL_WIDTH - 46),
      y: didaTopY - 6,
      text: 'Chappal',
      accentColor: '#D97706',
      life: 0.8,
      maxLife: 0.8,
    });

    const fromLeft = this.didaX <= LOGICAL_WIDTH / 2;
    const startX = fromLeft ? -12 : LOGICAL_WIDTH + 12;
    const endX = fromLeft ? LOGICAL_WIDTH + 18 : -18;
    const dir: 1 | -1 = fromLeft ? 1 : -1;

    this.projectiles.push({
      id: this.nextEntityId++,
      kind: 'chappal',
      x: startX,
      y: rowCenterY,
      startX,
      startY: rowCenterY,
      targetX: endX,
      targetY: rowCenterY,
      targetInvaderId: null,
      progress: 0,
      duration: Math.abs(endX - startX) / CHAPPAL_SPEED,
      row: targetRow,
      dir,
      rotation: 0,
      hitIds: [],
    });

    this.emitHud(true);
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(rawDt, 0.05);

      if (this.status === 'playing') {
        this.update(dt);
      } else if (this.status === 'idle') {
        this.elapsedMs += dt * 1000;
      }

      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    this.elapsedMs += dt * 1000;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      this.updateEffects(dt * 0.35);
      return;
    }

    this.throwCooldown = Math.max(0, this.throwCooldown - dt);
    this.dandaSwingTimer = Math.max(0, this.dandaSwingTimer - dt);
    this.didaHurtTimer = Math.max(0, this.didaHurtTimer - dt);
    this.didaCheerTimer = Math.max(0, this.didaCheerTimer - dt);
    this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    this.waveBannerTimer = Math.max(0, this.waveBannerTimer - dt);
    this.chappalHighlightTimer = Math.max(0, this.chappalHighlightTimer - dt);
    if (this.chappalHighlightTimer <= 0) {
      this.chappalHighlightRow = null;
    }

    // Smooth Dida patrol along puista stone wall
    const diffX = this.didaTargetX - this.didaX;
    if (Math.abs(diffX) > 2) {
      const step = Math.sign(diffX) * Math.min(Math.abs(diffX), DIDA_MOVE_SPEED * dt);
      this.didaX += step;
      this.didaMoving = true;
    } else {
      this.didaX = this.didaTargetX;
      this.didaMoving = false;
    }

    // Wave spawner
    this.waveElapsed += dt;
    while (
      this.spawnQueue.length > 0 &&
      this.spawnQueue[0].delaySec <= this.waveElapsed
    ) {
      const next = this.spawnQueue.shift();
      if (next) {
        this.spawnInvader(next.kind, next.row, next.side);
      }
    }

    this.updateCrops(dt);
    this.updateInvaders(dt);
    this.updateProjectiles(dt);
    this.updateEffects(dt);

    // Check wave completion
    const activeRemaining = this.invaders.some((i) => i.behavior !== 'flee');
    if (this.spawnQueue.length === 0 && !activeRemaining && this.status === 'playing') {
      this.advanceWave();
    }

    this.emitHud(false);
  }

  private updateCrops(dt: number): void {
    for (const crop of this.crops) {
      if (crop.shakeTimer > 0) crop.shakeTimer = Math.max(0, crop.shakeTimer - dt);
      if (crop.regrowFlashTimer > 0) {
        crop.regrowFlashTimer = Math.max(0, crop.regrowFlashTimer - dt);
      }
    }
  }

  private findClosestIntactCrop(row: number, x: number): CropPatch | null {
    let best: CropPatch | null = null;
    let bestDist = Infinity;
    for (const c of this.crops) {
      if (c.row === row && c.hp > 0) {
        const d = Math.abs(c.x - x);
        if (d < bestDist) {
          bestDist = d;
          best = c;
        }
      }
    }
    return best;
  }

  private findRowWithIntactCrops(preferredRow: number): number | null {
    let bestRow: number | null = null;
    let bestDelta = 99;
    for (let r = 0; r < TERRACE_COUNT; r++) {
      if (this.crops.some((c) => c.row === r && c.hp > 0)) {
        const delta = Math.abs(r - preferredRow);
        if (delta < bestDelta) {
          bestDelta = delta;
          bestRow = r;
        }
      }
    }
    return bestRow;
  }

  private updateInvaders(dt: number): void {
    const layout = getSceneLayout(this.logicalHeight);

    for (const inv of this.invaders) {
      if (inv.hitFlashTimer > 0) inv.hitFlashTimer = Math.max(0, inv.hitFlashTimer - dt);

      if (inv.behavior === 'flee') {
        inv.x += inv.dir * inv.speed * 1.9 * dt;
        continue;
      }

      if (inv.behavior === 'bolt') {
        inv.x += inv.dir * inv.speed * 1.45 * dt;
        if (inv.x < -18 || inv.x > LOGICAL_WIDTH + 18) {
          inv.carryingLoot = false;
          inv.behavior = 'flee';
        }
        continue;
      }

      if (inv.stunTimer > 0) {
        inv.stunTimer = Math.max(0, inv.stunTimer - dt);
        continue;
      }

      if (inv.behavior === 'charge-warn') {
        inv.warnTimer -= dt;
        if (inv.warnTimer <= 0) {
          inv.behavior = 'enter';
        }
        continue;
      }

      if (inv.behavior === 'hop') {
        inv.hopProgress += dt;
        inv.x += inv.dir * inv.speed * 0.72 * dt;
        if (inv.hopProgress >= inv.hopDuration) {
          inv.row = inv.toRow;
          inv.fromRow = inv.toRow;
          inv.behavior = 'enter';
          inv.hopCooldown = 1.1 + Math.random() * 1.2;
        }
        continue;
      }

      if (inv.behavior === 'munch') {
        const patch = this.crops.find((c) => c.id === inv.targetPatchId);
        if (!patch || patch.hp <= 0) {
          inv.behavior = 'enter';
          inv.targetPatchId = null;
          continue;
        }

        patch.shakeTimer = 0.1;
        inv.munchTimer += dt;
        if (inv.munchTimer >= inv.munchDuration) {
          inv.munchTimer = 0;
          this.damageCropPatch(patch, inv, layout);
        }
        continue;
      }

      // Behavior: 'enter' (moving toward an intact crop patch)
      if (inv.kind === 'monkey') {
        inv.hopCooldown -= dt;
        if (inv.hopCooldown <= 0 && inv.x > 28 && inv.x < LOGICAL_WIDTH - 28) {
          const candidates = [inv.row - 1, inv.row + 1].filter(
            (r) => r >= 0 && r < TERRACE_COUNT,
          );
          if (candidates.length > 0 && Math.random() < 0.75) {
            const nextRow = candidates[Math.floor(Math.random() * candidates.length)];
            inv.fromRow = inv.row;
            inv.toRow = nextRow;
            inv.hopProgress = 0;
            inv.hopDuration = 0.36;
            inv.behavior = 'hop';
            inv.targetPatchId = null;
            continue;
          }
          inv.hopCooldown = 1.0;
        }
      }

      let targetPatch = this.findClosestIntactCrop(inv.row, inv.x);
      if (!targetPatch) {
        const altRow = this.findRowWithIntactCrops(inv.row);
        if (altRow !== null && altRow !== inv.row) {
          if (inv.kind === 'monkey') {
            inv.fromRow = inv.row;
            inv.toRow = altRow;
            inv.hopProgress = 0;
            inv.hopDuration = 0.36;
            inv.behavior = 'hop';
            continue;
          }
          // Cow or boar moves to nearest row with crops when on screen
          if (inv.x > 18 && inv.x < LOGICAL_WIDTH - 18) {
            inv.row = altRow;
            inv.fromRow = altRow;
            inv.toRow = altRow;
            targetPatch = this.findClosestIntactCrop(inv.row, inv.x);
          }
        }
      }

      if (targetPatch) {
        const dx = targetPatch.x - inv.x;
        if (Math.abs(dx) <= 7) {
          inv.x = targetPatch.x;
          inv.targetPatchId = targetPatch.id;
          inv.behavior = 'munch';
          inv.munchTimer = 0;
          if (this.elapsedMs - this.lastMunchSfxMs >= 420) {
            this.lastMunchSfxMs = this.elapsedMs;
            sfx.cropMunch();
          }
          // Respective animal attack call when starting to raid a crop patch
          if (this.elapsedMs - this.lastAnimalSfxMs >= 320) {
            this.lastAnimalSfxMs = this.elapsedMs;
            if (inv.kind === 'cow') sfx.cowMoo();
            else if (inv.kind === 'monkey') sfx.monkeyScreech();
            else sfx.boarGrunt();
          }
          // Boar deals immediate ramming bite upon hitting a crop patch
          if (inv.kind === 'boar') {
            this.damageCropPatch(targetPatch, inv, layout);
          }
        } else {
          inv.dir = dx >= 0 ? 1 : -1;
          inv.x += inv.dir * inv.speed * dt;
        }
      } else {
        inv.x += inv.dir * inv.speed * dt;
      }

      // If an animal walks past the far side without finding crops, turn back
      if (inv.x < -28 && inv.dir === -1) inv.dir = 1;
      if (inv.x > LOGICAL_WIDTH + 28 && inv.dir === 1) inv.dir = -1;
    }

    this.invaders = this.invaders.filter(
      (i) => i.behavior !== 'flee' || (i.x > -42 && i.x < LOGICAL_WIDTH + 42),
    );
  }

  private getRowHealth(row: number): { totalHp: number; maxHp: number; intactCount: number } {
    let totalHp = 0;
    let maxHp = 0;
    let intactCount = 0;
    for (const c of this.crops) {
      if (c.row === row) {
        totalHp += c.hp;
        maxHp += c.maxHp;
        if (c.hp > 0) intactCount += 1;
      }
    }
    return { totalHp, maxHp, intactCount };
  }

  private syncCropHeartsFromRows(): void {
    let minRatio = 1;
    let ruined: number | null = null;
    for (let r = 0; r < TERRACE_COUNT; r++) {
      const { totalHp, maxHp, intactCount } = this.getRowHealth(r);
      if (intactCount === 0 || totalHp <= 0) {
        ruined = r;
        minRatio = 0;
        break;
      }
      if (maxHp > 0) {
        minRatio = Math.min(minRatio, totalHp / maxHp);
      }
    }

    const nextHearts =
      ruined !== null
        ? 0
        : Math.max(1, Math.ceil(minRatio * MAX_CROP_HEARTS));

    if (nextHearts < this.cropHearts) {
      this.didaHurtTimer = 0.55;
      this.shakeTimer = 0.28;
      sfx.hurt();
    }
    this.cropHearts = nextHearts;
    this.ruinedRow = ruined;
    this.emitHud(true);
  }

  private damageCropPatch(
    patch: CropPatch,
    inv: Invader,
    layout: SceneLayout,
  ): void {
    patch.hp = Math.max(0, patch.hp - 1);
    patch.shakeTimer = 0.25;
    if (this.elapsedMs - this.lastMunchSfxMs >= 320) {
      this.lastMunchSfxMs = this.elapsedMs;
      sfx.cropMunch();
    }

    const rowY = layout.rows[patch.row]?.groundY ?? 120;
    const bitColor =
      patch.kind === 'mandua'
        ? '#F4B41A'
        : patch.kind === 'veg'
          ? '#EA580C'
          : '#72B043';
    this.spawnParticles(patch.x, rowY - 8, 6, bitColor);

    if (patch.hp <= 0) {
      this.floatingTexts.push({
        x: clamp(patch.x - 24, 8, LOGICAL_WIDTH - 64),
        y: Math.max(44, rowY - 14),
        text: 'Patch ruined',
        color: '#E0243C',
        life: 0.75,
      });
    }

    this.syncCropHeartsFromRows();

    if (this.ruinedRow !== null) {
      this.floatingTexts.push({
        x: clamp(patch.x - 24, 8, LOGICAL_WIDTH - 68),
        y: Math.max(44, rowY - 26),
        text: 'Khet ruined',
        color: '#E0243C',
        life: 1.0,
      });
      this.triggerGameOver();
      return;
    }

    if (inv.kind === 'monkey') {
      // Monkey snatches loot and bolts for the edge!
      inv.carryingLoot = true;
      inv.behavior = 'bolt';
      inv.dir = inv.x < LOGICAL_WIDTH / 2 ? -1 : 1;
      if (this.elapsedMs - this.lastAnimalSfxMs >= 260) {
        this.lastAnimalSfxMs = this.elapsedMs;
        sfx.monkeyScreech();
      }
      this.floatingTexts.push({
        x: patch.x - 18,
        y: rowY - 22,
        text: 'Snatched',
        color: '#F4B41A',
        life: 0.65,
      });
      return;
    }

    if (patch.hp <= 0) {
      inv.behavior = 'enter';
      inv.targetPatchId = null;
    }
  }

  private updateProjectiles(dt: number): void {
    const layout = getSceneLayout(this.logicalHeight);
    const remaining: Projectile[] = [];

    for (const p of this.projectiles) {
      if (p.kind === 'pebble') {
        const target =
          p.targetInvaderId !== null
            ? this.invaders.find((i) => i.id === p.targetInvaderId && i.behavior !== 'flee')
            : undefined;
        if (target) {
          p.targetX = target.x;
          p.targetY = getInvaderY(target, layout) + getInvaderHeight(target.kind) * 0.5;
        }

        p.progress += dt / Math.max(0.01, p.duration);
        const t = Math.min(1, p.progress);
        const arcLift = Math.sin(t * Math.PI) * 20;
        p.x = p.startX + (p.targetX - p.startX) * t;
        p.y = p.startY + (p.targetY - p.startY) * t - arcLift;

        if (t >= 1) {
          // Hit target or anyone very close to landing spot
          const hitInv =
            target ??
            this.findNearestInvader(p.targetX, p.targetY, 18 * layout.spriteScale);
          if (hitInv) {
            this.hitInvader(hitInv, 1, false, layout);
          } else {
            sfx.pebbleDirt();
            this.spawnParticles(p.targetX, p.targetY, 4, '#A8A29E');
          }
          continue;
        }
        remaining.push(p);
      } else {
        // Spinning Plastic Chappal sweeping full row!
        p.progress += dt / Math.max(0.01, p.duration);
        p.rotation += dt * 22 * p.dir;
        const t = Math.min(1, p.progress);
        p.x = p.startX + (p.targetX - p.startX) * t;
        p.y = p.startY;

        // Trail dust behind chappal
        if (Math.random() < 0.7) {
          this.particles.push({
            x: p.x - p.dir * 8,
            y: p.y + (Math.random() - 0.5) * 8,
            vx: -p.dir * (20 + Math.random() * 35),
            vy: (Math.random() - 0.5) * 24,
            size: 2,
            color: Math.random() < 0.5 ? '#60A5FA' : '#F4B41A',
            life: 0.22,
            maxLife: 0.22,
            gravity: 0,
            kind: 'square',
          });
        }

        // Slap every invader on that row
        for (const inv of this.invaders) {
          if (inv.behavior === 'flee' || p.hitIds.includes(inv.id)) continue;
          const onRow = inv.row === p.row || inv.toRow === p.row;
          if (onRow && Math.abs(inv.x - p.x) <= 22) {
            p.hitIds.push(inv.id);
            this.hitInvader(inv, inv.hp, true, layout);
          }
        }

        if (t < 1) {
          remaining.push(p);
        }
      }
    }

    this.projectiles = remaining;
  }

  private hitInvader(
    inv: Invader,
    damage: number,
    fromChappal: boolean,
    layout: SceneLayout,
  ): void {
    inv.hp -= damage;
    inv.hitFlashTimer = 0.18;
    const invY = getInvaderY(inv, layout) + getInvaderHeight(inv.kind) * 0.45;

    if (fromChappal) {
      if (this.elapsedMs - this.lastSlapSfxMs >= 85) {
        this.lastSlapSfxMs = this.elapsedMs;
        sfx.chappalSlap();
      }
      this.hitstopTimer = CHAPPAL_HITSTOP_SEC;
      this.shakeTimer = 0.3;
      this.spawnStarBurst(inv.x, invY, 10);
    } else {
      sfx.pebbleHit();
      this.spawnParticles(inv.x, invY, 6, '#FFF6E5');
      this.score += SCORE_HIT;
      this.rage = Math.min(RAGE_MAX, this.rage + RAGE_ON_HIT);
    }

    // Knockback slightly toward edge if still standing
    if (inv.hp > 0) {
      if (this.elapsedMs - this.lastAnimalSfxMs >= 160) {
        this.lastAnimalSfxMs = this.elapsedMs;
        if (inv.kind === 'cow') sfx.cowHurt(0.045);
        else if (inv.kind === 'monkey') sfx.monkeyHurt(0.045);
        else sfx.boarHurt(0.045);
      }
      inv.stunTimer = 0.24;
      const edgePush = inv.x < LOGICAL_WIDTH / 2 ? -10 : 10;
      inv.x = clamp(inv.x + edgePush, 6, LOGICAL_WIDTH - 6);
      this.floatingTexts.push({
        x: inv.x - 10,
        y: invY - 10,
        text: `${SCORE_HIT}`,
        color: '#EFE9DE',
        life: 0.45,
      });
      this.emitHud(true);
      return;
    }

    // Shooed away!
    this.shooInvader(inv, fromChappal, invY);
  }

  private shooInvader(inv: Invader, fromChappal: boolean, invY: number): void {
    inv.behavior = 'flee';
    inv.dir = inv.x < LOGICAL_WIDTH / 2 ? -1 : 1;
    inv.munchTimer = 0;

    if (this.elapsedMs - this.lastAnimalSfxMs >= 200) {
      this.lastAnimalSfxMs = this.elapsedMs;
      const delay = fromChappal ? 0.04 : 0.055;
      if (inv.kind === 'cow') sfx.cowHurt(delay);
      else if (inv.kind === 'monkey') sfx.monkeyHurt(delay);
      else sfx.boarHurt(delay);
    }

    const baseScore =
      inv.kind === 'cow'
        ? SCORE_SHOO_COW
        : inv.kind === 'monkey'
          ? SCORE_SHOO_MONKEY
          : SCORE_SHOO_BOAR;
    const totalBonus = baseScore + (fromChappal ? SCORE_CHAPPAL_BONUS : 0);
    this.score += totalBonus;
    this.shooCount += 1;

    if (!fromChappal) {
      const rageGain = inv.kind === 'boar' ? RAGE_ON_BOAR_SHOO : RAGE_ON_SHOO;
      this.rage = Math.min(RAGE_MAX, this.rage + rageGain);
    }

    // Recover stolen kafal & restore snatched crop, or drop bonus kafal on shoo milestones
    if (inv.carryingLoot) {
      inv.carryingLoot = false;
      if (inv.targetPatchId !== null) {
        const stolenPatch = this.crops.find((c) => c.id === inv.targetPatchId);
        if (stolenPatch && stolenPatch.hp < stolenPatch.maxHp) {
          stolenPatch.hp += 1;
          stolenPatch.regrowFlashTimer = 0.5;
          this.syncCropHeartsFromRows();
        }
      }
      this.awardKafals(2, inv.x, invY - 12);
    } else if (inv.kind === 'monkey' || this.shooCount % 3 === 0) {
      this.awardKafals(1, inv.x, invY - 12);
    }

    this.floatingTexts.push({
      x: clamp(inv.x - 14, 6, LOGICAL_WIDTH - 44),
      y: invY - 4,
      text: `+${totalBonus}`,
      color: fromChappal ? '#60A5FA' : '#F4B41A',
      life: 0.7,
    });
    this.emitHud(true);
  }

  private awardKafals(amount: number, x: number, y: number): void {
    this.kafalsCollected += amount;
    this.callbacks.onKafalCollect?.(amount);
    if (this.elapsedMs - this.lastKafalSfxMs >= 180) {
      this.lastKafalSfxMs = this.elapsedMs;
      sfx.kafal();
    }
    this.floatingTexts.push({
      x: clamp(x - 18, 6, LOGICAL_WIDTH - 56),
      y: Math.max(40, y),
      text: `+${amount} kafal`,
      color: '#FF758F',
      life: 0.85,
    });
  }

  private advanceWave(): void {
    this.highestWaveCleared = Math.max(this.highestWaveCleared, this.wave);
    updateBestWave('khet-bacha', this.highestWaveCleared);

    const waveBonus = SCORE_WAVE_CLEAR_BASE + this.wave * 35;
    this.score += waveBonus;
    this.didaCheerTimer = 1.0;
    sfx.waveClear();

    // Mend one damaged (or regrow one ruined) crop patch between waves
    const damaged =
      this.crops.find((c) => c.hp > 0 && c.hp < c.maxHp) ??
      this.crops.find((c) => c.hp === 0);
    if (damaged) {
      damaged.hp = Math.min(damaged.maxHp, damaged.hp + 1);
      damaged.regrowFlashTimer = 0.9;
      this.syncCropHeartsFromRows();
    }

    this.awardKafals(3, LOGICAL_WIDTH / 2, this.logicalHeight * 0.42);
    this.wave += 1;
    this.buildWaveQueue(this.wave);
    this.waveBannerText = `Wave ${this.wave - 1} clear · +${waveBonus}`;
    this.waveBannerTimer = 1.6;
    this.emitHud(true);
  }

  private updateEffects(dt: number): void {
    for (const s of this.shouts) {
      s.y -= 10 * dt;
      s.life -= dt;
    }
    this.shouts = this.shouts.filter((s) => s.life > 0);

    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const ft of this.floatingTexts) {
      ft.y -= 20 * dt;
      ft.life -= dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);
  }

  private spawnParticles(x: number, y: number, count: number, color: string): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 95,
        vy: -30 - Math.random() * 65,
        size: Math.random() < 0.5 ? 2 : 3,
        color,
        life: 0.28 + Math.random() * 0.2,
        maxLife: 0.48,
        gravity: 220,
        kind: 'square',
      });
    }
  }

  private spawnStarBurst(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.35;
      const spd = 55 + Math.random() * 75;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 20,
        size: 3,
        color: i % 2 === 0 ? '#F4B41A' : '#FFF6E5',
        life: 0.36 + Math.random() * 0.16,
        maxLife: 0.52,
        gravity: 140,
        kind: i % 3 === 0 ? 'star' : 'square',
      });
    }
  }

  private emitHud(force: boolean): void {
    if (
      !force &&
      this.score === this.lastHudScore &&
      this.kafalsCollected === this.lastHudKafals &&
      this.wave === this.lastHudWave
    ) {
      return;
    }
    this.lastHudScore = this.score;
    this.lastHudKafals = this.kafalsCollected;
    this.lastHudWave = this.wave;
    this.bestScore = Math.max(this.bestScore, this.score);

    this.callbacks.onHudUpdate({
      score: this.score,
      kafals: this.kafalsCollected,
      bestScore: this.bestScore,
      distance: this.wave,
      speedMultiplier: Number((1 + (this.wave - 1) * 0.1).toFixed(1)),
    });
  }

  private triggerGameOver(): void {
    this.status = 'gameover';
    sfx.gameOver(0.22);

    const bestWave = updateBestWave('khet-bacha', this.highestWaveCleared);
    const isNewHighScore = this.score > this.initialBestScore;
    this.bestScore = Math.max(this.bestScore, this.score);
    this.initialBestScore = this.bestScore;

    const ruinedLabel =
      this.ruinedRow !== null ? `${ROW_KHET_NAMES[this.ruinedRow]} khet ruined · ` : '';

    this.emitHud(true);
    this.callbacks.onGameOver({
      score: this.score,
      kafals: this.kafalsCollected,
      isNewHighScore,
      distance: this.wave,
      badgeText: `Wave ${this.wave}`,
      summary: `${ruinedLabel}Reached Wave ${this.wave} · Shooed ${this.shooCount} invaders · Best cleared: Wave ${bestWave}.`,
    });
  }

  private getDidaAnimState(): DidaAnimState {
    if (this.status === 'gameover' || this.didaHurtTimer > 0) return 'hurt';
    if (this.didaCheerTimer > 0) return 'jump';
    if (this.didaMoving) return 'run';
    return 'idle';
  }

  private render(): void {
    const shakeMag = this.shakeTimer > 0 ? 4.5 * (this.shakeTimer / 0.3) : 0;
    const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    renderKhetBacha(this.ctx, {
      timeMs: this.elapsedMs,
      logicalHeight: this.logicalHeight,
      score: this.score,
      wave: this.wave,
      cropHearts: this.cropHearts,
      rage: this.rage,
      didaX: this.didaX,
      didaFlipX: this.didaFlipX,
      didaState: this.getDidaAnimState(),
      didaFlash:
        this.didaHurtTimer > 0 && Math.floor(this.elapsedMs / 75) % 2 === 0,
      character: getSelectedCharacter(),
      dandaSwingTimer: this.dandaSwingTimer,
      crops: this.crops,
      invaders: this.invaders,
      projectiles: this.projectiles,
      shouts: this.shouts,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      shakeX,
      shakeY,
      waveBannerTimer: this.waveBannerTimer,
      waveBannerText: this.waveBannerText,
      chappalHighlightRow: this.chappalHighlightRow,
      aimRow: this.aimRow,
      showAimCursor: this.showAimCursor,
      isIdlePrompt: this.status === 'idle',
    });
  }
}
