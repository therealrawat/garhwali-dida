export type AssetGameId =
  | 'khet-bacha'
  | 'kafal-runner'
  | 'bhag-dida'
  | 'auli-downhill'
  | 'palayan'
  | 'network';

const DEFAULT_ASSET_BASE_URL =
  'https://pub-afda1530811e4b0dbb5c85f805a3eadc.r2.dev/assets';
const rawBaseUrl = (import.meta.env.VITE_ASSET_BASE_URL ?? '').trim();
export const ASSET_BASE_URL = (rawBaseUrl || DEFAULT_ASSET_BASE_URL).replace(
  /\/+$/,
  '',
);

/**
 * Resolves a relative asset key (e.g. 'shared/bg-day-trail.webp') against
 * ASSET_BASE_URL (Cloudflare R2 public URL / custom domain), falling back
 * to local '/assets/...' when VITE_ASSET_BASE_URL is unset.
 */
export function assetUrl(key: string): string {
  if (/^https?:\/\//i.test(key)) return key;
  const clean = key.replace(/^\/+/, '').replace(/^assets\//, '');
  return ASSET_BASE_URL ? `${ASSET_BASE_URL}/${clean}` : `/assets/${clean}`;
}

export const ASSET_KEYS = {
  // Khet Bacha
  khetBg: 'khet-bacha/bg.webp',
  khetSheet: 'khet-bacha/spritesheet.webp',
  // Shared
  bgDayTrail: 'shared/bg-day-trail.webp',
  bgDuskTrail: 'shared/bg-dusk-trail.webp',
  spritesDidaDadi: 'shared/sprites-dida-dadi.webp',
  spritesScenery: 'shared/sprites-scenery.webp',
  spritesHouses: 'shared/sprites-houses.webp',
  spritesTemples: 'shared/sprites-temples.webp',
  spritesObstacles: 'shared/sprites-obstacles.webp',
  spritesPredators: 'shared/sprites-predators.webp',
  spritesTerrainBiomes: 'shared/sprites-terrain-biomes.webp',
  spritesTrailPlatforms: 'shared/sprites-trail-platforms.webp',
  // Auli Downhill
  spritesAuli: 'auli-downhill/sprites-auli.webp',
  // Palayan
  spritesPalayan: 'palayan/sprites-palayan.webp',
  // Net-Work
  spritesNetwork: 'network/sprites-network.webp',
  spritesDidaNetwork: 'network/dida_network.webp',
  spritesDadiNetwork: 'network/dadi_network.webp',
} as const;

export const GAME_ASSET_MANIFESTS: Record<AssetGameId, readonly string[]> = {
  'khet-bacha': [
    ASSET_KEYS.khetBg,
    ASSET_KEYS.khetSheet,
  ],
  'kafal-runner': [
    ASSET_KEYS.bgDayTrail,
    ASSET_KEYS.spritesDidaDadi,
    ASSET_KEYS.spritesScenery,
    ASSET_KEYS.spritesHouses,
    ASSET_KEYS.spritesTemples,
    ASSET_KEYS.spritesObstacles,
    ASSET_KEYS.spritesTrailPlatforms,
  ],
  'bhag-dida': [
    ASSET_KEYS.bgDuskTrail,
    ASSET_KEYS.spritesDidaDadi,
    ASSET_KEYS.spritesScenery,
    ASSET_KEYS.spritesHouses,
    ASSET_KEYS.spritesTemples,
    ASSET_KEYS.spritesObstacles,
    ASSET_KEYS.spritesPredators,
    ASSET_KEYS.spritesTerrainBiomes,
    ASSET_KEYS.spritesTrailPlatforms,
  ],
  'auli-downhill': [
    ASSET_KEYS.spritesAuli,
  ],
  palayan: [
    ASSET_KEYS.spritesPalayan,
    ASSET_KEYS.spritesDidaDadi,
    ASSET_KEYS.spritesScenery,
    ASSET_KEYS.spritesHouses,
    ASSET_KEYS.spritesTemples,
    ASSET_KEYS.bgDayTrail,
    ASSET_KEYS.bgDuskTrail,
    ASSET_KEYS.spritesTrailPlatforms,
  ],
  network: [
    ASSET_KEYS.spritesNetwork,
    ASSET_KEYS.spritesDidaNetwork,
    ASSET_KEYS.spritesDadiNetwork,
    ASSET_KEYS.bgDayTrail,
    ASSET_KEYS.bgDuskTrail,
    ASSET_KEYS.spritesDidaDadi,
    ASSET_KEYS.spritesHouses,
    ASSET_KEYS.spritesScenery,
    ASSET_KEYS.spritesTrailPlatforms,
  ],
};

const imageCache = new Map<string, HTMLImageElement>();
const inFlightCache = new Map<string, Promise<HTMLImageElement | null>>();
const failedCache = new Set<string>();

function isAssetGameId(id: string): id is AssetGameId {
  return id in GAME_ASSET_MANIFESTS;
}

function loadSingleAsset(key: string): Promise<HTMLImageElement | null> {
  const src = assetUrl(key);
  const cached = imageCache.get(src);
  if (cached) return Promise.resolve(cached);
  if (failedCache.has(src)) return Promise.resolve(null);

  const pending = inFlightCache.get(src);
  if (pending) return pending;

  if (typeof Image === 'undefined') {
    return Promise.resolve(null);
  }

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      inFlightCache.delete(src);
      if (ok && img.naturalWidth > 0 && img.naturalHeight > 0) {
        imageCache.set(src, img);
        resolve(img);
      } else {
        failedCache.add(src);
        resolve(null);
      }
    };

    img.onload = () => {
      if (typeof img.decode === 'function') {
        void img
          .decode()
          .then(() => finish(true))
          .catch(() => finish(img.naturalWidth > 0));
      } else {
        finish(true);
      }
    };

    img.onerror = () => finish(false);
    img.src = src;
  });

  inFlightCache.set(src, promise);
  return promise;
}

/**
 * Lazily preloads and decodes only the assets listed for a specific game ID.
 * Shared URLs are cached across games so they are never fetched twice.
 */
export async function loadGameAssets(
  gameId: string,
  onProgress?: (loaded: number, total: number) => void,
): Promise<Record<string, HTMLImageElement>> {
  const manifest = isAssetGameId(gameId) ? GAME_ASSET_MANIFESTS[gameId] : [];
  const total = manifest.length;

  if (total === 0) {
    onProgress?.(1, 1);
    return {};
  }

  let loaded = 0;
  onProgress?.(0, total);

  const entries: Record<string, HTMLImageElement> = {};
  await Promise.all(
    manifest.map(async (src) => {
      const img = await loadSingleAsset(src);
      loaded += 1;
      onProgress?.(loaded, total);
      if (img) {
        entries[src] = img;
      }
    }),
  );

  return entries;
}

export function getAsset(key: string): HTMLImageElement | undefined {
  return imageCache.get(assetUrl(key));
}

export function isAssetLoaded(key: string): boolean {
  return imageCache.has(assetUrl(key));
}
