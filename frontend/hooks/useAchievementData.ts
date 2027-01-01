import { useCallback, useEffect, useState } from 'react';
import { getBannerImage } from '../shared';
import { AchievementData, AchievementGroupData, SteamGameInfo } from '../components/types';
import { getAchievements, getAchievementTags, getDlcGameInfo, getGroups, getSteamGameInfo } from '../GetData';
import { useAchievementStore } from '../stores';
import { getQualifiedPlayersByAchievement } from '../utils/achievementPlayerCounts';

export interface AchievementDataHook {
  reload(): void;
  silentReload(): void;
  achievements: AchievementData[];
  errors: Error[];
  gameInfo: SteamGameInfo;
  groups: AchievementGroupData[];
  loading: boolean;
}

function getReleaseDate(gameInfo?: SteamGameInfo): Date | undefined {
  const releaseDate = gameInfo?.latestSteamReleaseDate ?? gameInfo?.firstSteamReleaseDate;
  if (releaseDate === undefined) return undefined;

  const date = new Date(releaseDate);

  return Number.isNaN(date.getTime()) ? undefined : date;
}

async function getOwnedDlcAppIds(appId: number): Promise<Set<number> | undefined> {
  try {
    const { vecDLC } = await appDetailsStore.RequestAppDetails(appId);

    return new Set(vecDLC.map((dlc) => dlc.unAppID));
  } catch (error) {
    console.error('Failed to load owned DLC:', error);

    return undefined;
  }
}

async function enrichGroups(
  gameInfo: SteamGameInfo,
  baseGroup: AchievementGroupData,
  groups: AchievementGroupData[],
): Promise<AchievementGroupData[]> {
  const { appId } = gameInfo;
  const dlcAppIds = groups.map((group) => group.dlcAppId).filter((id) => id !== undefined);
  const [baseBanner, ownedDlcAppIds, dlcInfo] = await Promise.all([
    getBannerImage(appId),
    dlcAppIds.length === 0 ? undefined : getOwnedDlcAppIds(appId),
    dlcAppIds.length === 0
      ? []
      : getDlcGameInfo(String(appId), [...new Set(dlcAppIds)]).catch((error: unknown) => {
          console.warn('Failed to load SteamHunters DLC release dates:', error);

          return [];
        }),
  ]);
  const dlcByAppId = new Map(dlcInfo.map((dlc) => [dlc.appId, dlc]));

  return Promise.all(
    [baseGroup, ...groups].map(async (group) => {
      const { dlcAppId } = group;
      const dlc = dlcAppId === undefined ? undefined : dlcByAppId.get(dlcAppId);

      return {
        ...group,
        bannerUrl: await (dlcAppId === undefined ? baseBanner : getBannerImage(dlcAppId)),
        isUnownedDlc: dlcAppId !== undefined && ownedDlcAppIds?.has(dlcAppId) === false,
        releaseDate: getReleaseDate(group === baseGroup ? gameInfo : dlc),
      };
    }),
  );
}

export function useAchievementData(appId: string): AchievementDataHook {
  const includeMultiplayerGroup = useAchievementStore((state) => state.includeMultiplayerGroup);
  const [achievements, setAchievements] = useState<AchievementData[]>([]);
  const [groups, setGroups] = useState<AchievementGroupData[]>([]);
  const [gameInfo, setGameInfo] = useState({} as SteamGameInfo);
  const [errors, setErrors] = useState<Error[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadVersion, setLoadVersion] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadData(): Promise<void> {
      try {
        const releaseGroupsRequest = getGroups(appId);
        const [achievementsData, groupsData, releaseGroups, gameInfoData, tags, steamAchievements] = await Promise.all([
          getAchievements(appId),
          includeMultiplayerGroup ? getGroups(appId, true) : releaseGroupsRequest,
          releaseGroupsRequest,
          getSteamGameInfo(appId),
          getAchievementTags().catch((error: unknown) => {
            console.warn('Failed to load SteamHunters achievement tags:', error);

            return [];
          }),
          SteamClient.Apps.GetMyAchievementsForApp(appId).then((res) => res.data.rgAchievements),
        ]);

        const steamAchievementMap = new Map(steamAchievements.map((sa) => [sa.strID, sa]));
        const tagsById = new Map(tags.map((tag) => [tag.tagId, tag]));
        // The optional Multiplayer group changes display, not which player pool an achievement uses.
        const qualifiedByName = getQualifiedPlayersByAchievement(
          achievementsData,
          releaseGroups,
          gameInfoData.playersQualifiedCount,
        );

        const updatedAchievements = achievementsData.map((achievement) => {
          const steamAchievement = steamAchievementMap.get(achievement.apiName);
          const unlockedAt = steamAchievement?.rtUnlocked ?? 0;
          const totalPlayers = qualifiedByName.get(achievement.apiName);

          return {
            ...achievement,
            strImage: steamAchievement?.strImage ?? '',
            unlocked: steamAchievement?.bAchieved ?? false,
            name: steamAchievement?.strName ?? achievement.name,
            description: steamAchievement?.strDescription.trim() ?? achievement.description.trim(),
            unlockedDate: unlockedAt > 0 ? new Date(unlockedAt * 1000) : undefined,
            tags: achievement.tagIds?.map((id) => tagsById.get(id)).filter((tag) => tag !== undefined),
            estimatedUnlockCount:
              totalPlayers !== undefined && Number.isFinite(achievement.localPercentage)
                ? Math.round((achievement.localPercentage / 100) * totalPlayers)
                : undefined,
            totalPlayers,
            isHidden: steamAchievement?.bHidden ?? false,
          };
        });

        // Create base game group
        const allGroupAchievements = new Set(groupsData.flatMap((group) => group.achievementApiNames));

        const baseGameAchievements = achievementsData
          .filter((achievement) => !allGroupAchievements.has(achievement.apiName))
          .map((achievement) => achievement.apiName);

        const updatedGroups = await enrichGroups(
          gameInfoData,
          { achievementApiNames: baseGameAchievements },
          groupsData,
        );
        if (!active) return;

        setErrors([]);
        setAchievements(updatedAchievements);
        setGroups(updatedGroups);
        setGameInfo(gameInfoData);
      } catch (error) {
        console.error('Error loading achievement data:', error);
        if (active) setErrors((prev) => [...prev, error as Error]);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadData();

    return (): void => {
      active = false;
    };
  }, [appId, includeMultiplayerGroup, loadVersion]);

  const silentReload = useCallback(() => {
    setLoadVersion((version) => version + 1);
  }, []);

  const reload = useCallback(() => {
    setLoading(true);
    silentReload();
  }, [silentReload]);

  return { achievements, groups, gameInfo, errors, loading, reload, silentReload };
}
