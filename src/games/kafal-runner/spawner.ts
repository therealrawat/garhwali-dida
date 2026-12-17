import { LOGICAL_WIDTH } from './constants';

export type ObstacleKind = 'boulder' | 'bush' | 'log' | 'crow';

export interface Obstacle {
  id: number;
  kind: ObstacleKind;
  x: number;
  y: number;
  width: number;
  height: number;
  hitboxInsetX: number;
  hitboxInsetY: number;
  bobPhase: number;
}

export interface Platform {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface KafalItem {
  id: number;
  x: number;
  y: number;
  size: number;
  golden: boolean;
  collected: boolean;
  bobPhase: number;
}

export class PatternSpawner {
  private nextId = 1;
  private nextSpawnX = LOGICAL_WIDTH + 60;
  private patternIndex = 0;

  public reset(): void {
    this.nextId = 1;
    this.nextSpawnX = LOGICAL_WIDTH + 40;
    this.patternIndex = 0;
  }

  public update(
    speed: number,
    distanceMeters: number,
    groundY: number,
    obstacles: Obstacle[],
    platforms: Platform[],
    kafals: KafalItem[],
  ): void {
    // Shift spawn cursor backwards in world space as everything scrolls left
    // Instead, we check rightmost spawned edge or maintain cursor relative to screen right
    while (this.nextSpawnX < LOGICAL_WIDTH + 180) {
      this.spawnNextPattern(speed, distanceMeters, groundY, obstacles, platforms, kafals);
    }
  }

  public advanceWorld(dx: number): void {
    this.nextSpawnX -= dx;
  }

  private createObstacle(
    kind: ObstacleKind,
    x: number,
    groundY: number,
    customY?: number,
  ): Obstacle {
    const id = this.nextId++;
    switch (kind) {
      case 'boulder':
        return {
          id,
          kind,
          x,
          y: customY ?? groundY - 18,
          width: 22,
          height: 18,
          hitboxInsetX: 4,
          hitboxInsetY: 4,
          bobPhase: 0,
        };
      case 'bush':
        return {
          id,
          kind,
          x,
          y: customY ?? groundY - 20,
          width: 24,
          height: 20,
          hitboxInsetX: 5,
          hitboxInsetY: 5,
          bobPhase: 0,
        };
      case 'log':
        return {
          id,
          kind,
          x,
          y: customY ?? groundY - 15,
          width: 28,
          height: 15,
          hitboxInsetX: 4,
          hitboxInsetY: 3,
          bobPhase: 0,
        };
      case 'crow':
        return {
          id,
          kind,
          x,
          y: customY ?? groundY - 46,
          width: 22,
          height: 14,
          hitboxInsetX: 4,
          hitboxInsetY: 3,
          bobPhase: Math.random() * Math.PI * 2,
        };
    }
  }

  private createKafal(x: number, y: number, golden = false): KafalItem {
    return {
      id: this.nextId++,
      x,
      y,
      size: golden ? 14 : 12,
      golden,
      collected: false,
      bobPhase: (x * 0.08) % (Math.PI * 2),
    };
  }

  private spawnNextPattern(
    speed: number,
    distanceMeters: number,
    groundY: number,
    obstacles: Obstacle[],
    platforms: Platform[],
    kafals: KafalItem[],
  ): void {
    const x = Math.max(LOGICAL_WIDTH + 24, this.nextSpawnX);
    const difficulty = Math.min(1, distanceMeters / 900);
    const reactionGap = 135 + speed * 0.34;

    // Pick curated pattern
    const pool =
      distanceMeters < 80
        ? [0, 1, 2]
        : distanceMeters < 220
          ? [0, 1, 2, 3, 4]
          : [0, 1, 2, 3, 4, 5, 6];

    const pick = pool[(this.patternIndex + Math.floor(Math.random() * pool.length)) % pool.length];
    this.patternIndex++;

    let patternWidth = 60;

    switch (pick) {
      case 0: {
        // Single stone or thorn bush with graceful kafal jump arc
        const kind: ObstacleKind = Math.random() < 0.5 ? 'boulder' : 'bush';
        obstacles.push(this.createObstacle(kind, x, groundY));
        kafals.push(
          this.createKafal(x - 16, groundY - 38),
          this.createKafal(x + 4, groundY - 56, Math.random() < 0.16),
          this.createKafal(x + 24, groundY - 38),
        );
        patternWidth = 48;
        break;
      }

      case 1: {
        // Safe Kafal berry trail on the path (rewarding rhythm)
        const count = 4 + (Math.random() < 0.4 ? 1 : 0);
        for (let i = 0; i < count; i++) {
          const arcY = groundY - 22 - Math.sin((i / (count - 1)) * Math.PI) * 26;
          kafals.push(this.createKafal(x + i * 24, arcY, i === Math.floor(count / 2) && Math.random() < 0.25));
        }
        patternWidth = count * 24;
        break;
      }

      case 2: {
        // Deodar log + spaced boulder double hop
        obstacles.push(this.createObstacle('log', x, groundY));
        kafals.push(this.createKafal(x + 8, groundY - 50));
        const secondOffset = 128 + difficulty * 18;
        obstacles.push(this.createObstacle('boulder', x + secondOffset, groundY));
        kafals.push(this.createKafal(x + secondOffset + 5, groundY - 52));
        patternWidth = secondOffset + 34;
        break;
      }

      case 3: {
        // Elevated wooden machan bridge with Kafal row on top & optional bush beneath
        const platWidth = 76;
        const platY = groundY - 46;
        platforms.push({
          id: this.nextId++,
          x,
          y: platY,
          width: platWidth,
          height: 10,
        });
        kafals.push(
          this.createKafal(x + 12, platY - 20),
          this.createKafal(x + 32, platY - 20, Math.random() < 0.35),
          this.createKafal(x + 52, platY - 20),
        );
        if (Math.random() < 0.65) {
          obstacles.push(this.createObstacle('bush', x + 26, groundY));
        }
        patternWidth = platWidth + 24;
        break;
      }

      case 4: {
        // Swooping mountain crow (high enough to run under, or jump-collect golden kafal above)
        const highCrow = Math.random() < 0.55;
        if (highCrow) {
          obstacles.push(this.createObstacle('crow', x, groundY, groundY - 56));
          // Safe ground kafals underneath!
          kafals.push(
            this.createKafal(x - 10, groundY - 18),
            this.createKafal(x + 14, groundY - 18),
          );
        } else {
          // Low crow to jump over
          obstacles.push(this.createObstacle('crow', x, groundY, groundY - 28));
          kafals.push(this.createKafal(x + 5, groundY - 62, true));
        }
        patternWidth = 44;
        break;
      }

      case 5: {
        // Two-tier machan staircase with a golden berry reward
        platforms.push({
          id: this.nextId++,
          x,
          y: groundY - 44,
          width: 56,
          height: 10,
        });
        platforms.push({
          id: this.nextId++,
          x: x + 84,
          y: groundY - 76,
          width: 60,
          height: 10,
        });
        obstacles.push(this.createObstacle('boulder', x + 76, groundY));
        kafals.push(
          this.createKafal(x + 22, groundY - 64),
          this.createKafal(x + 106, groundY - 96, true),
        );
        patternWidth = 156;
        break;
      }

      case 6:
      default: {
        // Bush + log rhythm combo
        obstacles.push(this.createObstacle('bush', x, groundY));
        kafals.push(this.createKafal(x + 6, groundY - 54));
        const gap2 = 135;
        obstacles.push(this.createObstacle('log', x + gap2, groundY));
        kafals.push(
          this.createKafal(x + gap2 + 6, groundY - 52),
          this.createKafal(x + gap2 + 28, groundY - 38),
        );
        patternWidth = gap2 + 44;
        break;
      }
    }

    const jitter = Math.random() * 52;
    this.nextSpawnX = x + patternWidth + reactionGap * (1 - difficulty * 0.14) + jitter;
  }
}
