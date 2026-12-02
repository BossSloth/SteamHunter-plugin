import { useCallback, useEffect, useState } from 'react';
import { getBannerImage } from 'shared';
import { AchievementData, AchievementGroupData, ScrapedUpdate, SteamGameInfo } from '../components/types';
import { getAchievements, getGroups, getScrapedDetails, getSteamGameInfo } from '../GetData';

export interface AchievementDataHook {
  reload(): void;
  silentReload(): void;
  achievements: AchievementData[];
  errors: Error[];
  gameInfo: SteamGameInfo;
  groups: AchievementGroupData[];
  loading: boolean;
}

async function enrichGroups(
  appId: number,
  groups: AchievementGroupData[],
  updates?: ScrapedUpdate[],
): Promise<AchievementGroupData[]> {
  let ownedDlcAppIds: Set<number> | undefined;
  if (groups.some((group) => group.dlcAppId !== undefined)) {
    try {
      const { vecDLC } = await appDetailsStore.RequestAppDetails(appId);
      ownedDlcAppIds = new Set(vecDLC.map((dlc) => dlc.unAppID));
    } catch (error) {
      console.error('Failed to load owned DLC:', error);
    }
  }

  const baseBanner = getBannerImage(appId);

  return Promise.all(groups.map(async (group, index) => {
    const releaseDate = updates?.[index]?.displayReleaseDate;

    return {
      ...group,
      bannerUrl: await (group.dlcAppId === undefined ? baseBanner : getBannerImage(group.dlcAppId)),
      isUnownedDlc: group.dlcAppId !== undefined && ownedDlcAppIds?.has(group.dlcAppId) === false,
      releaseDate: releaseDate !== undefined ? new Date(releaseDate) : undefined,
    };
  }));
}

export function useAchievementData(appId: string): AchievementDataHook {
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
        // prettier-ignore
        const [
          achievementsData,
          groupsData,
          gameInfoData,
          scrapedData,
          steamAchievements,
        ] = await Promise.all([
          getAchievements(appId),
          getGroups(appId),
          getSteamGameInfo(appId),
          getScrapedDetails(appId).catch((error: unknown) => {
            console.error('Failed to load scraped details:', error);

            return null;
          }),
          SteamClient.Apps.GetMyAchievementsForApp(appId).then(res => res.data.rgAchievements),
        ]);
        // Validate data
        if (!groupsData) throw new Error('Failed to load groups');
        if (!achievementsData) throw new Error('Failed to load achievements');
        if (!gameInfoData) throw new Error('Failed to load game info');

        const steamAchievementMap = new Map(steamAchievements.map((sa) => [sa.strID, sa]));
        const scrapedAchievementMap = scrapedData?.achievements ?? {};

        // Update achievements with Steam and Scraped data
        const updatedAchievements = achievementsData.map((achievement) => {
          const steamAchievement = steamAchievementMap.get(achievement.apiName);
          const scrapedAchievement = scrapedAchievementMap[achievement.apiName] ?? null;

          return {
            ...achievement,
            strImage: steamAchievement?.strImage ?? '',
            unlocked: steamAchievement?.bAchieved ?? false,
            name: steamAchievement?.strName ?? achievement.name,
            description: steamAchievement?.strDescription.trim() ?? achievement.description.trim(),
            unlockedDate:
              steamAchievement?.rtUnlocked !== 0 ? new Date((steamAchievement?.rtUnlocked ?? 0) * 1000) : undefined,
            guideUrl: scrapedAchievement?.guideUrl,
            tags: scrapedAchievement?.tags,
            completedCount: scrapedAchievement?.completedCount,
            totalPlayers: scrapedAchievement?.totalPlayers,
            isHidden: steamAchievement?.bHidden ?? false,
          };
        });

        // Create base game group
        const allGroupAchievements = new Set(groupsData.flatMap((group) => group.achievementApiNames));

        const baseGameAchievements = achievementsData
          .filter((achievement) => !allGroupAchievements.has(achievement.apiName))
          .map((achievement) => achievement.apiName);

        const updatedGroups = await enrichGroups(
          Number(appId),
          [{ achievementApiNames: baseGameAchievements }, ...groupsData],
          scrapedData?.updates,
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
  }, [appId, loadVersion]);

  const silentReload = useCallback(() => {
    setLoadVersion((version) => version + 1);
  }, []);

  const reload = useCallback(() => {
    setLoading(true);
    silentReload();
  }, [silentReload]);

  return { achievements, groups, gameInfo, errors, loading, reload, silentReload };
}
