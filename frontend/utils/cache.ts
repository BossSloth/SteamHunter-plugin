/* eslint-disable @typescript-eslint/no-unnecessary-type-parameters */
/* eslint-disable @typescript-eslint/no-dynamic-delete */

import { useAchievementStore } from '../stores';

const CACHE_KEY = 'steamhunters_cache';
const DAY_IN_MS = 24 * 60 * 60 * 1000;
const RECENT_UPDATE_WINDOW_MS = 7 * DAY_IN_MS;

interface CacheEntry<T> {
  data: T;
  updatedAt?: number;
}

export interface AppCache {
  achievements?: CacheEntry<unknown>;
  dlcGameInfo?: CacheEntry<unknown>;
  gameInfo?: CacheEntry<unknown>;
  groups?: CacheEntry<unknown>;
  groupsWithMultiplayer?: CacheEntry<unknown>;
}

type CacheStore = Record<string, AppCache>;

function getStore(): CacheStore {
  const storeData = localStorage.getItem(CACHE_KEY);

  return storeData !== null ? (JSON.parse(storeData) as CacheStore) : {};
}

function setStore(store: CacheStore): void {
  localStorage.setItem(CACHE_KEY, JSON.stringify(store));
}

function hasExpired(appId: string, cachedAt: number): boolean {
  const now = Date.now();
  // oxlint-disable-next-line typescript/no-unnecessary-condition -- Steam initializes its details store separately.
  const gameUpdatedAt = (window.appDetailsStore?.GetAppDetails(Number(appId))?.rtLastUpdated ?? 0) * 1000;
  const configuredDays = useAchievementStore.getState().cacheDurationDays;

  if (gameUpdatedAt > 0 && gameUpdatedAt <= now) {
    if (gameUpdatedAt > cachedAt) return true;
    if (cachedAt - gameUpdatedAt <= RECENT_UPDATE_WINDOW_MS) {
      return now - cachedAt >= Math.min(configuredDays, 1) * DAY_IN_MS;
    }
  }

  return now - cachedAt >= configuredDays * DAY_IN_MS;
}

export function getCachedData<T>(appId: string, type: keyof AppCache): T | null {
  try {
    const store = getStore();
    const appCache = store[appId];
    if (!appCache) {
      return null;
    }

    const entry = appCache[type] as CacheEntry<T> | undefined;
    if (!entry) {
      return null;
    }

    // Old entries without a refresh time cannot be aged under the new policy.
    if (entry.updatedAt === undefined || hasExpired(appId, entry.updatedAt)) {
      delete appCache[type];
      if (Object.keys(appCache).length === 0) {
        delete store[appId];
      }
      setStore(store);

      return null;
    }

    return entry.data;
  } catch (error) {
    console.error('Error reading from cache:', error);

    return null;
  }
}

export function setCachedData(appId: string, type: keyof AppCache, data: unknown): void {
  try {
    const store = getStore();
    store[appId] ??= {};

    store[appId][type] = {
      data,
      updatedAt: Date.now(),
    };
    setStore(store);
  } catch (error) {
    console.error('Error writing to cache:', error);
  }
}

export function clearAppCache(appId: string): void {
  try {
    const store = getStore();
    delete store[appId];
    setStore(store);
  } catch (error) {
    console.error('Error clearing app cache:', error);
  }
}

export function getCacheDate(appId: string, type: keyof AppCache = 'achievements'): Date | null {
  try {
    const updatedAt = getStore()[appId]?.[type]?.updatedAt;

    return updatedAt === undefined ? null : new Date(updatedAt);
  } catch (error) {
    console.error('Error reading from cache:', error);

    return null;
  }
}
