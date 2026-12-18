import { LOGICAL_WIDTH, SIDE_MARGIN } from './constants';
import type {
  BoulderEntity,
  CollectibleEntity,
  HazardKind,
  RampEntity,
  SlalomGateEntity,
  TreeEntity,
  TreeKind,
} from './types';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export class DownhillSpawner {
  private nextId = 1;
  private distanceToNextRow = 50;
  private safeLaneX = LOGICAL_WIDTH / 2;
  private patternCount = 0;

  public reset(): void {
    this.nextId = 1;
    this.distanceToNextRow = 48;
    this.safeLaneX = LOGICAL_WIDTH / 2;
    this.patternCount = 0;
  }

  public advance(
    dy: number,
    distanceMeters: number,
    spawnY: number,
    trees: TreeEntity[],
    boulders: BoulderEntity[],
    gates: SlalomGateEntity[],
    ramps: RampEntity[],
    collectibles: CollectibleEntity[],
  ): void {
    this.distanceToNextRow -= dy;
    if (this.distanceToNextRow <= 0) {
      this.spawnPattern(
        distanceMeters,
        spawnY,
        trees,
        boulders,
        gates,
        ramps,
        collectibles,
      );
    }
  }

  private createTree(kind: TreeKind, x: number, y: number): TreeEntity {
    const id = this.nextId++;
    if (kind === 'deodar') {
      return {
        id,
        kind,
        x,
        y,
        width: 26,
        height: 36,
        hitboxX: 8,
        hitboxY: 22,
        hitboxW: 10,
        hitboxH: 11,
        bumped: false,
      };
    }
    return {
      id,
      kind,
      x,
      y,
      width: 20,
      height: 26,
      hitboxX: 6,
      hitboxY: 16,
      hitboxW: 8,
      hitboxH: 8,
      bumped: false,
    };
  }

  private createBoulder(kind: HazardKind, x: number, y: number): BoulderEntity {
    const id = this.nextId++;
    if (kind === 'boulder') {
      return {
        id,
        kind,
        x,
        y,
        width: 22,
        height: 16,
        hitboxInsetX: 2,
        hitboxInsetY: 2,
        bumped: false,
      };
    }
    return {
      id,
      kind,
      x,
      y,
      width: 18,
      height: 14,
      hitboxInsetX: 3,
      hitboxInsetY: 3,
      bumped: false,
    };
  }

  private createCollectible(
    kind: 'kafal' | 'chai',
    x: number,
    y: number,
  ): CollectibleEntity {
    return {
      id: this.nextId++,
      kind,
      x,
      y,
      size: kind === 'chai' ? 14 : 12,
      collected: false,
      bobPhase: (x * 0.09) % (Math.PI * 2),
    };
  }

  private isNearSafeLane(x: number, width: number, corridorHalfWidth = 34): boolean {
    const center = x + width / 2;
    return Math.abs(center - this.safeLaneX) < corridorHalfWidth + width / 2;
  }

  private spawnPattern(
    distanceMeters: number,
    spawnY: number,
    trees: TreeEntity[],
    boulders: BoulderEntity[],
    gates: SlalomGateEntity[],
    ramps: RampEntity[],
    collectibles: CollectibleEntity[],
  ): void {
    const difficulty = Math.min(1, distanceMeters / 900);
    // Shift safe corridor smoothly so every downhill line stays carveable
    const deltaX = (Math.random() - 0.5) * 116;
    this.safeLaneX = clamp(
      this.safeLaneX + deltaX,
      SIDE_MARGIN + 38,
      LOGICAL_WIDTH - SIDE_MARGIN - 38,
    );

    const patternIdx = this.patternCount++;
    const roll = Math.random();

    if (patternIdx % 4 === 1) {
      // Slalom gate pattern framed by pines outside the gate posts
      const gapWidth = 60;
      const gateLeft = clamp(
        this.safeLaneX - gapWidth / 2,
        SIDE_MARGIN + 22,
        LOGICAL_WIDTH - SIDE_MARGIN - gapWidth - 22,
      );
      gates.push({
        id: this.nextId++,
        x: gateLeft,
        y: spawnY,
        gapWidth,
        status: 'pending',
      });

      // Pine guardians flanking outer sides of gate
      if (gateLeft > SIDE_MARGIN + 34) {
        trees.push(this.createTree('deodar', gateLeft - 36, spawnY - 8));
      }
      if (gateLeft + gapWidth + 36 < LOGICAL_WIDTH - SIDE_MARGIN) {
        trees.push(this.createTree('deodar', gateLeft + gapWidth + 12, spawnY - 8));
      }

      if (Math.random() < 0.7) {
        collectibles.push(
          this.createCollectible('kafal', gateLeft + gapWidth / 2 - 6, spawnY + 14),
        );
      }

      this.distanceToNextRow = 84 - difficulty * 16;
      return;
    }

    if (patternIdx % 5 === 3) {
      // Wooden jump ramp with air kafal + small hazard right after ramp
      const rampX = clamp(
        this.safeLaneX - 17,
        SIDE_MARGIN + 28,
        LOGICAL_WIDTH - SIDE_MARGIN - 62,
      );
      ramps.push({
        id: this.nextId++,
        x: rampX,
        y: spawnY,
        width: 34,
        height: 18,
        triggered: false,
      });

      collectibles.push(
        this.createCollectible('kafal', rampX + 11, spawnY + 34),
      );
      // Small boulder/sapling cleanly jumpable after the ramp
      boulders.push(
        this.createBoulder(Math.random() < 0.5 ? 'boulder' : 'stump', rampX + 6, spawnY + 56),
      );

      // Outer border pines leaving wide side exits too
      if (rampX > 76) {
        trees.push(this.createTree('sapling', 24, spawnY + 10));
      }
      if (rampX + 34 < LOGICAL_WIDTH - 76) {
        trees.push(this.createTree('sapling', LOGICAL_WIDTH - 46, spawnY + 10));
      }

      this.distanceToNextRow = 96 - difficulty * 16;
      return;
    }

    if (patternIdx > 2 && patternIdx % 7 === 0) {
      // Hot Pahadi Chai cup on a brave side-line
      const chaiSide = this.safeLaneX > LOGICAL_WIDTH / 2 ? -56 : 56;
      const chaiX = clamp(
        this.safeLaneX + chaiSide,
        SIDE_MARGIN + 18,
        LOGICAL_WIDTH - SIDE_MARGIN - 32,
      );
      collectibles.push(this.createCollectible('chai', chaiX, spawnY + 6));
    }

    // Standard pine glade + boulder chicane (never blocks safeLaneX!)
    const treeCount = 2 + Math.floor(difficulty * 2.5) + (roll < 0.4 ? 1 : 0);
    const placedXs: number[] = [];

    for (let i = 0; i < treeCount; i++) {
      const candidateX =
        SIDE_MARGIN + Math.random() * (LOGICAL_WIDTH - SIDE_MARGIN * 2 - 26);
      if (this.isNearSafeLane(candidateX, 26, 36)) continue;
      if (placedXs.some((px) => Math.abs(px - candidateX) < 30)) continue;

      placedXs.push(candidateX);
      const kind: TreeKind = Math.random() < 0.68 ? 'deodar' : 'sapling';
      trees.push(
        this.createTree(kind, candidateX, spawnY + Math.random() * 24),
      );
    }

    // Optional boulder/stump outside safe corridor
    if (Math.random() < 0.55 + difficulty * 0.25) {
      const bx =
        SIDE_MARGIN + Math.random() * (LOGICAL_WIDTH - SIDE_MARGIN * 2 - 22);
      if (
        !this.isNearSafeLane(bx, 22, 32) &&
        !placedXs.some((px) => Math.abs(px - bx) < 28)
      ) {
        boulders.push(
          this.createBoulder(
            Math.random() < 0.6 ? 'boulder' : 'stump',
            bx,
            spawnY + 8 + Math.random() * 18,
          ),
        );
      }
    }

    // Wild Kafal berries along an inviting carving line near safeLaneX
    if (Math.random() < 0.65) {
      const berryCount = Math.random() < 0.35 ? 2 : 1;
      for (let b = 0; b < berryCount; b++) {
        const kx = clamp(
          this.safeLaneX - 6 + (b === 1 ? (Math.random() < 0.5 ? -22 : 22) : 0),
          SIDE_MARGIN + 10,
          LOGICAL_WIDTH - SIDE_MARGIN - 22,
        );
        collectibles.push(
          this.createCollectible('kafal', kx, spawnY + 4 + b * 20),
        );
      }
    }

    this.distanceToNextRow = Math.max(48, 76 - difficulty * 22 + Math.random() * 14);
  }
}
