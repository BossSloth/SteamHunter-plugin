import { AchievementData, AchievementGroupData } from './types';

export interface AchievementGroupSummary {
  readonly count: number;
  readonly fullCompleted: boolean;
  readonly isDlc: boolean;
  readonly isUnownedDlc: boolean;
  readonly progressPercentage: number;
  readonly qualifiedPlayerCount?: number;
  readonly releaseDate?: string;
  readonly title: string;
  readonly unlockedCount: number;
}

export function getAchievementGroupSummary(
  group: AchievementGroupData,
  achievements: readonly AchievementData[],
  gameName: string,
  title = group.name,
  allGroupAchievements = achievements,
): AchievementGroupSummary {
  const { dlcAppName, name, dlcAppId, releaseDate } = group;
  const isDlc = dlcAppId !== undefined;
  const titlePrefix = dlcAppName ?? gameName;
  const titleSuffix = dlcAppName === undefined ? title : name;
  const count = achievements.length;
  const unlockedCount = achievements.reduce((total, achievement) => total + Number(achievement.unlocked), 0);
  const qualifiedPlayerCount = allGroupAchievements[0]?.totalPlayers;

  return {
    count,
    fullCompleted: count > 0 && unlockedCount === count,
    isDlc,
    isUnownedDlc: isDlc && group.isUnownedDlc === true,
    progressPercentage: count > 0 ? (unlockedCount / count) * 100 : 0,
    qualifiedPlayerCount: allGroupAchievements.every(({ totalPlayers }) => totalPlayers === qualifiedPlayerCount)
      ? qualifiedPlayerCount
      : undefined,
    releaseDate: releaseDate?.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }),
    title: titleSuffix === undefined ? titlePrefix : `${titlePrefix} \u2014 ${titleSuffix}`,
    unlockedCount,
  };
}
