import { useEffect, useState } from 'react';
import { EResult } from 'steam-types/types/SteamClient/shared';

const okResult: number = EResult.OK;

export interface FriendAchievementComparison {
  readonly availableFriends: number;
  readonly unlockedByAchievement: ReadonlyMap<string, number>;
}

async function loadComparison(appId: string, compareTo: readonly string[]): Promise<FriendAchievementComparison> {
  const results = await Promise.allSettled(
    compareTo.map(async (steamId) => {
      const response = await SteamClient.Apps.GetFriendAchievementsForApp(appId, steamId);

      return response.result === okResult ? response.data.rgAchievements : undefined;
    }),
  );
  const unlockedByAchievement = new Map<string, number>();
  let availableFriends = 0;

  for (const result of results) {
    if (result.status !== 'fulfilled' || result.value === undefined) continue;

    availableFriends += 1;
    for (const achievement of result.value) {
      if (achievement.bAchieved) {
        unlockedByAchievement.set(achievement.strID, (unlockedByAchievement.get(achievement.strID) ?? 0) + 1);
      }
    }
  }

  return { availableFriends, unlockedByAchievement };
}

export function useFriendAchievementComparison(
  appId: string,
  compareTo: readonly string[],
): FriendAchievementComparison | undefined {
  const [loaded, setLoaded] = useState<{
    readonly appId: string;
    readonly compareTo: readonly string[];
    readonly comparison: FriendAchievementComparison;
  }>();

  useEffect(() => {
    if (compareTo.length === 0) return undefined;

    let active = true;
    loadComparison(appId, compareTo)
      .then((comparison) => {
        if (active) setLoaded({ appId, compareTo, comparison });
      })
      .catch((error: unknown) => {
        console.warn('Failed to compare friend achievements:', error);
      });

    return (): void => {
      active = false;
    };
  }, [appId, compareTo]);

  return loaded?.appId === appId && loaded.compareTo === compareTo ? loaded.comparison : undefined;
}
