export type AssetGameId =
  | 'khet-bacha'
  | 'kafal-runner'
  | 'bhag-dida'
  | 'auli-downhill'
  | 'palayan';

export const GAME_ASSET_MANIFESTS: Record<AssetGameId, readonly string[]> = {
  'khet-bacha': [
    '/assets/khet-bacha/bg.png',
    '/assets/khet-bacha/spritesheet..png',
  ],
  'kafal-runner': [
    '/assets/shared/bg-day-trail.png',
    '/assets/shared/sprites-dida-dadi.png',
    '/assets/shared/sprites-scenery.png',
    '/assets/shared/sprites-houses.png',
    '/assets/shared/sprites-temples.png',
    '/assets/shared/sprites-obstacles.png',
    '/assets/shared/sprites-trail-platforms.png',
  ],
  'bhag-dida': [
    '/assets/shared/bg-dusk-trail.png',
    '/assets/shared/sprites-dida-dadi.png',
    '/assets/shared/sprites-scenery.png',
    '/assets/shared/sprites-houses.png',
    '/assets/shared/sprites-temples.png',
    '/assets/shared/sprites-obstacles.png',
    '/assets/shared/sprites-predators.png',
    '/assets/shared/sprites-terrain-biomes.png',
    '/assets/shared/sprites-trail-platforms.png',
  ],
  'auli-downhill': [
    '/assets/auli-downhill/sprites-auli.png',
  ],
  palayan: [
    '/assets/palayan/sprites-palayan.png',
    '/assets/shared/sprites-dida-dadi.png',
    '/assets/shared/sprites-houses.png',
    '/assets/shared/sprites-temples.png',
    '/assets/shared/bg-day-trail.png',
    '/assets/shared/bg-dusk-trail.png',
    '/assets/shared/sprites-trail-platforms.png',
  ],
};

const imageCache = new Map<string, HTMLImageElement>();
const inFlightCache = new Map<string, Promise<HTMLImageElement | null>>();
const failedCache = new Set<string>();

function isAssetGameId(id: string): id is AssetGameId {
  return id in GAME_ASSET_MANIFESTS;
}

function loadSingleAsset(src: string): Promise<HTMLImageElement | null> {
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

export function getAsset(src: string): HTMLImageElement | undefined {
  return imageCache.get(src);
}

export function isAssetLoaded(src: string): boolean {
  return imageCache.has(src);
}
