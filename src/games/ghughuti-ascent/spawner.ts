import {
  EAGLE_START_METERS,
  LOGICAL_WIDTH,
  MAX_STEP_GAP,
  METERS_PER_PIXEL,
  MIN_STEP_GAP,
  PLATFORM_HEIGHT,
  PLATFORM_WIDTH,
} from './constants';
import type {
  CollectibleEntity,
  EagleEntity,
  PlatformEntity,
  PlatformKind,
} from './types';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export class VerticalSpawner {
  private nextId = 1;
  private highestSolidY = 0;
  private lastSolidX = LOGICAL_WIDTH / 2 - PLATFORM_WIDTH / 2;
  private stepsSinceGarland = 0;
  private stepsSinceEagle = 0;

  public reset(): void {
    this.nextId = 1;
    this.highestSolidY = 0;
    this.lastSolidX = LOGICAL_WIDTH / 2 - PLATFORM_WIDTH / 2;
    this.stepsSinceGarland = 0;
    this.stepsSinceEagle = 0;
  }

  public shiftWorld(dy: number): void {
    this.highestSolidY += dy;
  }

  public seedInitialSteps(
    logicalHeight: number,
    platforms: PlatformEntity[],
    collectibles: CollectibleEntity[],
  ): void {
    this.reset();

    const startY = logicalHeight - 36;
    const startX = LOGICAL_WIDTH / 2 - PLATFORM_WIDTH / 2;

    // Wide welcoming starting Chaukhat plinth + two flanking stones
    platforms.push(this.createPlatform('stone', startX - 10, startY, PLATFORM_WIDTH + 20, 0));
    platforms.push(this.createPlatform('stone', 26, startY - 10, PLATFORM_WIDTH, 0));
    platforms.push(
      this.createPlatform(
        'stone',
        LOGICAL_WIDTH - 26 - PLATFORM_WIDTH,
        startY - 10,
        PLATFORM_WIDTH,
        0,
      ),
    );

    this.highestSolidY = startY;
    this.lastSolidX = startX;

    this.fillUpTo(-140, 0, platforms, [], collectibles);
  }

  public fillUpTo(
    topLimitY: number,
    currentAltitudeMeters: number,
    platforms: PlatformEntity[],
    eagles: EagleEntity[],
    collectibles: CollectibleEntity[],
  ): void {
    while (this.highestSolidY > topLimitY) {
      this.spawnNextStep(
        currentAltitudeMeters,
        platforms,
        eagles,
        collectibles,
      );
    }
  }

  private createPlatform(
    kind: PlatformKind,
    x: number,
    y: number,
    width: number,
    vx: number,
  ): PlatformEntity {
    return {
      id: this.nextId++,
      kind,
      x,
      y,
      width,
      height: PLATFORM_HEIGHT,
      vx,
      broken: false,
      breakTimer: 0,
      springTimer: 0,
    };
  }

  private spawnNextStep(
    baseAltitudeMeters: number,
    platforms: PlatformEntity[],
    eagles: EagleEntity[],
    collectibles: CollectibleEntity[],
  ): void {
    const projectedMeters =
      baseAltitudeMeters + Math.max(0, 200 - this.highestSolidY) * METERS_PER_PIXEL;
    const difficulty = Math.min(1, projectedMeters / 950);

    const gap =
      MIN_STEP_GAP +
      Math.random() * (Math.min(MAX_STEP_GAP, 58 + difficulty * 24) - MIN_STEP_GAP);
    const nextY = this.highestSolidY - gap;

    // Pick guaranteed-solid platform type (never crumble as the sole step!)
    let kind: PlatformKind = 'stone';
    const roll = Math.random();
    if (roll < 0.12) {
      kind = 'spring';
    } else if (projectedMeters > 80 && roll < 0.25 + difficulty * 0.28) {
      kind = 'moving';
    }

    const width =
      kind === 'spring'
        ? PLATFORM_WIDTH + 4
        : Math.max(44, Math.round(PLATFORM_WIDTH - difficulty * 10));

    // Place within comfortable horizontal reach (accounting for screen wrap-around too)
    const maxShift = 132;
    let nextX = this.lastSolidX + (Math.random() - 0.5) * 2 * maxShift;
    if (nextX < 10) nextX = LOGICAL_WIDTH - width - 16 - Math.random() * 48;
    if (nextX + width > LOGICAL_WIDTH - 10) nextX = 16 + Math.random() * 48;
    nextX = clamp(nextX, 12, LOGICAL_WIDTH - width - 12);

    const moveSpeed =
      kind === 'moving'
        ? (Math.random() < 0.5 ? -1 : 1) * (42 + difficulty * 55)
        : 0;

    platforms.push(this.createPlatform(kind, nextX, nextY, width, moveSpeed));
    this.highestSolidY = nextY;
    this.lastSolidX = nextX;
    this.stepsSinceGarland++;
    this.stepsSinceEagle++;

    // Optional dry Deodar branch (crumble) as an alternate stepping stone
    if (projectedMeters > 45 && Math.random() < 0.34 + difficulty * 0.16) {
      const altX =
        nextX > LOGICAL_WIDTH / 2
          ? clamp(nextX - 110 - Math.random() * 40, 14, LOGICAL_WIDTH - width - 14)
          : clamp(nextX + 110 + Math.random() * 40, 14, LOGICAL_WIDTH - width - 14);
      const altY = nextY + (Math.random() - 0.5) * 20;
      platforms.push(this.createPlatform('crumble', altX, altY, 50, 0));
    }

    // Collectibles: Wild Kafals or rare Ghughute Garland rocket boost
    if (this.stepsSinceGarland > 18 && Math.random() < 0.22) {
      this.stepsSinceGarland = 0;
      collectibles.push({
        id: this.nextId++,
        kind: 'garland',
        x: nextX + width / 2 - 8,
        y: nextY - 22,
        size: 16,
        collected: false,
        bobPhase: Math.random() * Math.PI * 2,
      });
    } else if (Math.random() < 0.42) {
      collectibles.push({
        id: this.nextId++,
        kind: 'kafal',
        x: nextX + width / 2 - 6,
        y: nextY - 20 - Math.random() * 14,
        size: 12,
        collected: false,
        bobPhase: (nextX * 0.07) % (Math.PI * 2),
      });
    }

    // Swooping Mountain Eagle hazard starting at 200m+
    if (
      projectedMeters >= EAGLE_START_METERS &&
      this.stepsSinceEagle >= 6 &&
      Math.random() < 0.26 + difficulty * 0.2
    ) {
      this.stepsSinceEagle = 0;
      const fromLeft = Math.random() < 0.5;
      eagles.push({
        id: this.nextId++,
        x: fromLeft ? -26 : LOGICAL_WIDTH + 6,
        y: nextY - 26,
        width: 24,
        height: 14,
        vx: (fromLeft ? 1 : -1) * (54 + difficulty * 46),
        wingPhase: Math.random() * Math.PI * 2,
        stomped: false,
      });
    }
  }
}
