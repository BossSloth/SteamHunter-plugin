import { Spinner } from '@steambrew/client';
import React, { JSX, useDeferredValue, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { AchievementDataHook, useAchievementData } from '../hooks/useAchievementData';
import { FriendAchievementComparison, useFriendAchievementComparison } from '../hooks/useFriendAchievementComparison';
import { useAchievementStore } from '../stores';
import { AchievementGroup } from './AchievementGroup';
import { ErrorBoundary } from './ErrorBoundary';
import { ErrorDisplay } from './ErrorDisplay';
import { Header } from './Header';
import { PreferencesPopup } from './PreferencesPopup';
import { Styles } from './Styles';
import { AchievementData, AchievementGroupData, GroupBy, SortBy, ViewSettings } from './types';

interface AchievementPageProps {
  readonly appId: string;
  readonly compareTo: readonly string[];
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
  const baseBannerUrl = groups[0]?.bannerUrl;
  const baseReleaseDate = groups[0]?.releaseDate;

  switch (groupBy) {
    case GroupBy.DLCAndUpdate:
      return groups;
    case GroupBy.Nothing:
      return [
        {
          name: undefined,
          achievementApiNames: achievements.map((a) => a.apiName),
          bannerUrl: baseBannerUrl,
          releaseDate: baseReleaseDate,
        },
      ];
    case GroupBy.Unlocked:
      return [
        {
          name: 'Achieved',
          achievementApiNames: achievements.filter((a) => a.unlocked).map((a) => a.apiName),
          bannerUrl: baseBannerUrl,
          releaseDate: baseReleaseDate,
        },
        {
          name: 'Unachieved',
          achievementApiNames: achievements.filter((a) => !a.unlocked).map((a) => a.apiName),
          bannerUrl: baseBannerUrl,
          releaseDate: baseReleaseDate,
        },
      ];
    case GroupBy.DLC: {
      const baseAchievements = groups.filter((g) => g.dlcAppId === undefined);
      const dlcAchievements = groups.filter((g) => g.dlcAppId !== undefined);

      return [
        {
          name: baseAchievements[0]?.name,
          achievementApiNames: baseAchievements.flatMap((a) => a.achievementApiNames),
          bannerUrl: baseBannerUrl,
          releaseDate: baseReleaseDate,
        },
        ...dlcAchievements,
      ];
    }
    default:
      return [];
  }
}

export interface ProcessedGroup {
  group: AchievementGroupData;
  groupAchievements: AchievementData[];
  key: string;
  totalPoints: number;
}

interface AchievementContentProps {
  onCacheCleared(): void;
  onSearchChange(query: string): void;
  readonly appId: string;
  readonly comparison?: FriendAchievementComparison;
  readonly data: AchievementDataHook;
  readonly searchQuery: string;
}

function useAchievementGrouping(
  data: AchievementDataHook,
  viewSettings: ViewSettings,
  searchQuery: string,
): ProcessedGroup[] {
  const { groupBy, sortBy, reverse, showUnlocked } = viewSettings;

  const sortedGroups = useMemo(() => {
    const byApiName = new Map(data.achievements.map((achievement) => [achievement.apiName, achievement]));

    return getGroupedAchievements(data.achievements, data.groups, groupBy).map((group, index) => {
      const achievements = group.achievementApiNames.map((name) => byApiName.get(name)).filter((a) => a !== undefined);

      return {
        group,
        // Keep the base/DLC rows mounted when switching between grouping modes that share them.
        key: groupBy === GroupBy.Unlocked ? `unlocked:${index}` : `source:${Math.max(0, data.groups.indexOf(group))}`,
        achievements: sortAchievements(achievements, sortBy, reverse),
      };
    });
  }, [data.achievements, data.groups, groupBy, sortBy, reverse]);

  return useMemo(() => {
    const query = searchQuery.toLowerCase();

    return sortedGroups.map(({ group, key, achievements }) => {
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
                  || (achievement.tags !== undefined
                    && Object.keys(achievement.tags).some((tag) => tag.toLowerCase().includes(query)))),
            );
      const totalPoints = groupAchievements.reduce((sum, a) => sum + a.points, 0);

      return { group, groupAchievements, key, totalPoints };
    });
  }, [sortedGroups, showUnlocked, searchQuery]);
}

function AchievementContent({
  onCacheCleared,
  onSearchChange,
  data,
  appId,
  comparison,
  searchQuery,
}: AchievementContentProps): JSX.Element {
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const viewSettings = useAchievementStore();
  const [showPreferences, setShowPreferences] = useState(false);
  const processedGroups = useAchievementGrouping(data, viewSettings, deferredSearchQuery);
  const [expansionOverrides, setExpansionOverrides] = useState(() => new Map<string, boolean>());
  const groups = processedGroups.map((processedGroup) => {
    const expansionKey = `${viewSettings.groupBy}:${processedGroup.key}`;

    return {
      ...processedGroup,
      expansionKey,
      isExpanded: expansionOverrides.get(expansionKey) ?? processedGroup.group.isUnownedDlc !== true,
    };
  });
  const allGroupsExpanded = groups.every((group) => group.isExpanded);
  const previewGroup = processedGroups[0];

  function handleExpandAllClick(): void {
    setExpansionOverrides((prev) => {
      const next = new Map(prev);
      for (const { expansionKey } of groups) {
        next.set(expansionKey, !allGroupsExpanded);
      }

      return next;
    });
  }

  return (
    <>
      <Header
        achievementCount={data.achievements.length}
        onExpandAllClick={handleExpandAllClick}
        allGroupsExpanded={allGroupsExpanded}
        onCacheCleared={onCacheCleared}
        onPreferencesClick={() => {
          setShowPreferences(true);
        }}
        appId={appId}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
      />

      {showPreferences && previewGroup !== undefined && (
        <PreferencesPopup
          onClose={() => {
            setShowPreferences(false);
          }}
          processedGroup={previewGroup}
        />
      )}

      <div className="achievement-groups">
        {groups.map(({ group, groupAchievements, totalPoints, key, expansionKey, isExpanded }) => (
          <AchievementGroup
            key={key}
            groupInfo={group}
            title={group.name}
            achievements={groupAchievements}
            comparison={comparison}
            totalPoints={totalPoints}
            isExpanded={isExpanded}
            gameInfo={data.gameInfo}
            onExpandChange={(expanded) => {
              setExpansionOverrides((prev) => new Map(prev).set(expansionKey, expanded));
            }}
          />
        ))}
      </div>
    </>
  );
}

export function AchievementPage({ appId, compareTo }: AchievementPageProps): JSX.Element {
  return (
    <ErrorBoundary>
      <AchievementPageContent key={appId} appId={appId} compareTo={compareTo} />
    </ErrorBoundary>
  );
}

function AchievementPageContent({ appId, compareTo }: AchievementPageProps): JSX.Element {
  const [searchQuery, setSearchQuery] = useState('');
  const data = useAchievementData(appId);
  const comparison = useFriendAchievementComparison(appId, compareTo);
  const { reload, silentReload } = data;
  const resetToDefault = useAchievementStore((s) => s.resetToDefault);

  useLayoutEffect(() => {
    resetToDefault();
  }, [appId, resetToDefault]);

  useEffect(() => {
    const achievementSubscriber = SteamClient.GameSessions.RegisterForAchievementNotification(() => {
      silentReload();
    });

    return (): void => {
      achievementSubscriber.unregister();
    };
  }, [silentReload]);

  if (data.errors.length > 0) {
    return <ErrorDisplay errors={data.errors} />;
  }

  return (
    <div className="steam-hunters-achievements-page">
      {data.loading ? (
        <Spinner className="steam-hunters-spinner" />
      ) : (
        <>
          <Styles />
          <AchievementContent
            data={data}
            onCacheCleared={reload}
            onSearchChange={setSearchQuery}
            appId={appId}
            comparison={comparison}
            searchQuery={searchQuery}
          />
        </>
      )}
    </div>
  );
}
