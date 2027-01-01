import {
  AchievementGroupData,
  AchievementTag,
  RequestAchievementGroupsResponse,
  SteamGameInfo,
  SteamHuntersAchievement,
} from './components/types';
import { AppCache, getCachedData, setCachedData } from './utils/cache';

interface ResponseError {
  error?: string;
}

type ApiResponse<T> = T & ResponseError;

const API = {
  groups: async ({ appId, includeMultiplayerGroup }: { appId: string; includeMultiplayerGroup: boolean }) =>
    backend.RequestAchievementGroups(appId, includeMultiplayerGroup),
  achievements: async ({ appId }: { appId: string }) => backend.RequestAchievements(appId),
  tags: async () => backend.RequestAchievementTags(),
  gameInfo: async ({ appId }: { appId: string }) => backend.RequestSteamGameInfo(appId),
  dlcGameInfo: async ({ appIds }: { appIds: string }) => backend.RequestDlcGameInfo(appIds),
};

let tagsRequest: Promise<AchievementTag[]> | undefined;

function handleTimeoutError(error: string, context: string): never {
  if (error.includes('timed out')) {
    throw new Error(`Timed out getting ${context}. Check if website is up. ${error}`);
  }
  throw new Error(error);
}

async function fetchResponse<T>(request: () => Promise<unknown>, context: string): Promise<T> {
  const responseStr = await request();
  let response: ApiResponse<T> | null;
  try {
    // Millennium decodes a JSON string returned by Lua before it reaches the frontend.
    response = (typeof responseStr === 'string' ? JSON.parse(responseStr) : responseStr) as ApiResponse<T> | null;
  } catch (error) {
    throw new Error(`Failed to parse ${context} response: ${String(error)}\n${responseStr}`, { cause: error });
  }

  if (!response) {
    throw new Error(`Invalid ${context} response: ${JSON.stringify(response)}`);
  }

  if (response.error !== undefined) {
    handleTimeoutError(response.error, context);
  }

  return response;
}

async function fetchAndCache<T>(appId: string, request: () => Promise<unknown>, cacheKey: keyof AppCache): Promise<T> {
  const cachedData = getCachedData<T>(appId, cacheKey);
  if (cachedData !== null) {
    return cachedData;
  }

  const response = await fetchResponse<T>(request, cacheKey);
  setCachedData(appId, cacheKey, response);

  return response;
}

export async function getGroups(appId: string, includeMultiplayerGroup = false): Promise<AchievementGroupData[]> {
  const cacheKey = includeMultiplayerGroup ? 'groupsWithMultiplayer' : 'groups';
  const response = await fetchAndCache<RequestAchievementGroupsResponse>(
    appId,
    async () => API.groups({ appId, includeMultiplayerGroup }),
    cacheKey,
  );

  return response.groups;
}

export async function getAchievements(appId: string): Promise<SteamHuntersAchievement[]> {
  return fetchAndCache<SteamHuntersAchievement[]>(appId, async () => API.achievements({ appId }), 'achievements');
}

export async function getAchievementTags(): Promise<AchievementTag[]> {
  tagsRequest ??= fetchResponse<AchievementTag[]>(API.tags, 'achievement tags').catch((error: unknown) => {
    tagsRequest = undefined;
    throw error;
  });

  return tagsRequest;
}

export async function getSteamGameInfo(appId: string): Promise<SteamGameInfo> {
  return fetchAndCache<SteamGameInfo>(appId, async () => API.gameInfo({ appId }), 'gameInfo');
}

export async function getDlcGameInfo(appId: string, dlcAppIds: readonly number[]): Promise<SteamGameInfo[]> {
  const appIds = dlcAppIds.join(',');

  return fetchAndCache<SteamGameInfo[]>(appId, async () => API.dlcGameInfo({ appIds }), 'dlcGameInfo');
}
