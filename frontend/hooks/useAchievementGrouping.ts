import { useCallback, useDeferredValue, useMemo } from 'react';
import { standardViewSettings } from '../achievementViewState';
import { AchievementGroupSummary, getAchievementGroupSummary } from '../components/achievementGroupSummary';
import { AchievementData, AchievementGroupData, GroupBy, SortBy, ViewSettings } from '../components/types';
import { useAchievementStore, useAchievementView } from '../stores';
import { getAchievementTagGroups } from '../utils/achievementTagGroups';
import { AchievementDataHook } from './useAchievementData';

interface ProcessedGroup {
  readonly group: AchievementGroupData;
  readonly groupAchievements: AchievementData[];
  readonly isCompleted: boolean;
  readonly key: string;
  readonly navigationKey: string;
  readonly summary: AchievementGroupSummary;
  readonly totalPoints: number;
}

export interface DisplayedGroup extends ProcessedGroup {
  readonly isExpanded: boolean;
}

interface AchievementGrouping {
  setGroupExpanded(key: string, expanded: boolean): void;
  toggleAllGroups(): void;
  readonly allGroupsExpanded: boolean;
  readonly groupBy: GroupBy;
  readonly groups: readonly DisplayedGroup[];
  readonly hasTags: boolean;
  readonly navigationKeys: readonly string[];
}

function sortAchievements(achievements: AchievementData[], sortBy: SortBy, reverse: boolean): AchievementData[] {
  if (sortBy === SortBy.Default) return achievements;

  return achievements.sort((a, b) => {
    switch (sortBy) {
      case SortBy.SteamHunters:
        return reverse ? a.localPercentage - b.localPercentage : b.localPercentage - a.localPercentage;
      case SortBy.Steam:
        return reverse ? a.steamPercentage - b.steamPercentage : b.steamPercentage - a.steamPercentage;
      case SortBy.Name:
        return reverse ? b.name.localeCompare(a.name) : a.name.localeCompare(b.name);
      case SortBy.Date:
        return reverse
          ? (a.unlockedDate?.getTime() ?? Infinity) - (b.unlockedDate?.getTime() ?? Infinity)
          : (b.unlockedDate?.getTime() ?? 0) - (a.unlockedDate?.getTime() ?? 0);
      default:
        return 0;
    }
  });
}

function getGroupedAchievements(
  achievements: AchievementData[],
  groups: AchievementGroupData[],
  groupBy: GroupBy,
): AchievementGroupData[] {
  const baseHeader = { bannerUrl: groups[0]?.bannerUrl, releaseDate: groups[0]?.releaseDate };

  switch (groupBy) {
    case GroupBy.DLCAndUpdate:
      return groups;
    case GroupBy.Nothing:
      return [{ ...baseHeader, achievementApiNames: achievements.map((a) => a.apiName) }];
    case GroupBy.Tags:
      return getAchievementTagGroups(achievements).map((group) => ({ bannerUrl: baseHeader.bannerUrl, ...group }));
    case GroupBy.Unlocked:
      return [
        {
          ...baseHeader,
          name: 'Achieved',
          achievementApiNames: achievements.filter((a) => a.unlocked).map((a) => a.apiName),
        },
        {
          ...baseHeader,
          name: 'Unachieved',
          achievementApiNames: achievements.filter((a) => !a.unlocked).map((a) => a.apiName),
        },
      ];
    case GroupBy.DLC: {
      const baseGroups = groups.filter((g) => g.dlcAppId === undefined);
      const dlcGroups = groups.filter((g) => g.dlcAppId !== undefined);

      return [
        {
          ...baseHeader,
          name: baseGroups[0]?.name,
          achievementApiNames: baseGroups.flatMap((group) => group.achievementApiNames),
        },
        ...dlcGroups,
      ];
    }
    default:
      return [];
  }
}

function useProcessedGroups(
  data: AchievementDataHook,
  viewSettings: ViewSettings,
  searchQuery: string,
  moveCompletedGroupsToBottom: boolean,
): ProcessedGroup[] {
  const { groupBy, sortBy, reverse, showUnlocked } = viewSettings;
  const gameName = data.gameInfo.name;
  const deferredQuery = useDeferredValue(searchQuery);

  const sortedGroups = useMemo(() => {
    const byApiName = new Map(data.achievements.map((achievement) => [achievement.apiName, achievement]));
    const occurrences = new Map<string, number>();

    const groups = getGroupedAchievements(data.achievements, data.groups, groupBy).map((group, index) => {
      const achievements = group.achievementApiNames.map((name) => byApiName.get(name)).filter((a) => a !== undefined);
      // Inserting the Multiplayer group should not move another group's expansion state.
      const identity = JSON.stringify(group.tagId === undefined ? [group.dlcAppId, group.name] : ['tag', group.tagId]);
      const occurrence = occurrences.get(identity) ?? 0;
      occurrences.set(identity, occurrence + 1);
      const key = groupBy === GroupBy.Unlocked ? `unlocked:${index}` : `source:${identity}:${occurrence}`;
      // Search and visibility filters must not change whether the group is complete.
      const isCompleted =
        achievements.length > 0
        && achievements.length === group.achievementApiNames.length
        && achievements.every((achievement) => achievement.unlocked);

      return {
        group,
        isCompleted,
        key,
        navigationKey: `${groupBy}:${key}`,
        achievements: sortAchievements(achievements, sortBy, reverse),
      };
    });
    if (moveCompletedGroupsToBottom) groups.sort((a, b) => Number(a.isCompleted) - Number(b.isCompleted));

    return groups;
  }, [data.achievements, data.groups, groupBy, sortBy, reverse, moveCompletedGroupsToBottom]);

  return useMemo(() => {
    const query = deferredQuery.toLowerCase();

    return sortedGroups.map(({ group, isCompleted, key, navigationKey, achievements }) => {
      const matchesGroup = (group.name ?? '').toLowerCase().includes(query);
      const groupAchievements =
        matchesGroup && showUnlocked
          ? achievements
          : achievements.filter(
              (achievement) =>
                (showUnlocked || !achievement.unlocked)
                && (matchesGroup
                  || achievement.name.toLowerCase().includes(query)
                  || achievement.description.toLowerCase().includes(query)
                  || achievement.tags?.some((tag) => tag.displayName.toLowerCase().includes(query)) === true),
            );
      const totalPoints = groupAchievements.reduce((sum, a) => sum + a.points, 0);

      return {
        group,
        groupAchievements,
        isCompleted,
        key,
        navigationKey,
        summary: getAchievementGroupSummary(group, groupAchievements, gameName, group.name, achievements),
        totalPoints,
      };
    });
  }, [sortedGroups, showUnlocked, deferredQuery, gameName]);
}

export function useAchievementGrouping(data: AchievementDataHook): AchievementGrouping {
  const view = useAchievementView((state) => state);
  const moveCompletedGroupsToBottom = useAchievementStore((state) => state.moveCompletedGroupsToBottom);
  const { expansionOverrides, searchQuery, setExpansionOverrides } = view;
  const hasTags = data.achievements.some(({ tags }) => tags !== undefined && tags.length > 0);
  const groupBy = view.groupBy === GroupBy.Tags && !hasTags ? standardViewSettings.groupBy : view.groupBy;
  const processedGroups = useProcessedGroups(data, { ...view, groupBy }, searchQuery, moveCompletedGroupsToBottom);
  const navigationKeys = useMemo(() => processedGroups.map((group) => group.navigationKey), [processedGroups]);
  const groups = useMemo(
    (): DisplayedGroup[] =>
      processedGroups.map((group) => ({
        ...group,
        isExpanded:
          expansionOverrides.get(group.navigationKey)
          ?? (group.group.isUnownedDlc !== true && !(moveCompletedGroupsToBottom && group.isCompleted)),
      })),
    [processedGroups, expansionOverrides, moveCompletedGroupsToBottom],
  );
  const allGroupsExpanded = groups.every((group) => group.isExpanded);

  const setGroupExpanded = useCallback((key: string, expanded: boolean): void => {
    setExpansionOverrides((prev) => new Map(prev).set(key, expanded));
  }, [setExpansionOverrides]);

  function toggleAllGroups(): void {
    setExpansionOverrides((prev) => {
      const next = new Map(prev);
      for (const key of navigationKeys) {
        next.set(key, !allGroupsExpanded);
      }

      return next;
    });
  }

  return { allGroupsExpanded, groupBy, groups, hasTags, navigationKeys, setGroupExpanded, toggleAllGroups };
}
