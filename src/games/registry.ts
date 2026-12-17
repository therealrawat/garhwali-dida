import type { GameModule } from '../shared/types';
import { aipanBreakerModule } from './aipan-breaker';
import { auliDownhillModule } from './auli-downhill';
import { bhagDidaModule } from './bhag-dida';
import { ghughutiAscentModule } from './ghughuti-ascent';
import { kafalRunnerModule } from './kafal-runner';

export const GAME_REGISTRY: GameModule[] = [
  kafalRunnerModule,
  auliDownhillModule,
  ghughutiAscentModule,
  aipanBreakerModule,
  bhagDidaModule,
];

export function getGameById(id: string): GameModule | undefined {
  return GAME_REGISTRY.find((g) => g.id === id);
}
