import { Spinner } from '@steambrew/client';
import React, { JSX, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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

function filterAndSortAchievements(
  achievements: AchievementData[],
  settings: ViewSettings,
  groupName: string,
): AchievementData[] {
  const { sortBy, reverse, showUnlocked, searchQuery } = settings;

  return achievements
    .filter((achievement) => {
      // Filter by search query
      if (searchQuery !== undefined) {
        const query = searchQuery.toLowerCase();

        return (
          achievement.name.toLowerCase().includes(query)
          || achievement.description.toLowerCase().includes(query)
          || (achievement.tags !== undefined
            && Object.keys(achievement.tags).some((tag) => tag.toLowerCase().includes(query)))
          || groupName.toLowerCase().includes(query)
        );
      }

      return true;
    })
    .filter((achievement) => showUnlocked || !achievement.unlocked)
    .sort((a, b) => {
      switch (sortBy) {
        case SortBy.Default:
          return 0;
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
  // if (!groups || !achievements) return [];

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
  totalPoints: number;
}

interface AchievementContentProps {
  onCacheCleared(): void;
  readonly appId: string;
  readonly comparison?: FriendAchievementComparison;
  readonly data: AchievementDataHook;
}

function useAchievementGrouping(data: AchievementDataHook, viewSettings: ViewSettings): ProcessedGroup[] {
  const { groupBy } = viewSettings;

  const achievementMap = useMemo(() => {
    return new Map(data.achievements.map((a) => [a.apiName, a]));
  }, [data.achievements]);

  const groupedAchievements = useMemo(
    () => getGroupedAchievements(data.achievements, data.groups, groupBy),
    [data.achievements, data.groups, groupBy],
  );

  const getAchievementsForGroup = useCallback(
    (apiNames: string[]): AchievementData[] => {
      const result: AchievementData[] = [];
      for (const apiName of apiNames) {
        const achievement = achievementMap.get(apiName);
        if (achievement) {
          result.push(achievement);
        }
      }

      return result;
    },
    [achievementMap],
  );

  return useMemo(() => {
    return groupedAchievements.map((group) => {
      const groupAchievements = filterAndSortAchievements(
        getAchievementsForGroup(group.achievementApiNames),
        viewSettings,
        group.name ?? '',
      );
      const totalPoints = groupAchievements.reduce((sum, a) => sum + a.points, 0);

      return { group, groupAchievements, totalPoints };
    });
  }, [groupedAchievements, getAchievementsForGroup, viewSettings]);
}

const AchievementContent = React.memo(
  ({ onCacheCleared, data, appId, comparison }: AchievementContentProps): JSX.Element => {
    const settings = useAchievementStore();
    const [showPreferences, setShowPreferences] = useState(false);
    const processedGroups = useAchievementGrouping(data, settings);
    const [expansionOverrides, setExpansionOverrides] = useState(() => new Map<string, boolean>());
    const groups = processedGroups.map((processedGroup, index) => {
      const key = `${settings.groupBy}:${index}`;

      return {
        ...processedGroup,
        key,
        isExpanded: expansionOverrides.get(key) ?? processedGroup.group.isUnownedDlc !== true,
      };
    });
    const allGroupsExpanded = groups.every((group) => group.isExpanded);

    function handleGroupExpand(key: string, isExpanded: boolean): void {
      setExpansionOverrides((prev) => new Map(prev).set(key, isExpanded));
    }

    function handleExpandAllClick(): void {
      setExpansionOverrides((prev) => {
        const next = new Map(prev);
        for (const { key } of groups) {
          next.set(key, !allGroupsExpanded);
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
        />

        {showPreferences && (
          <PreferencesPopup
            onClose={() => {
              setShowPreferences(false);
            }}
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
            processedGroup={processedGroups[0]!}
          />
        )}

        <div className="achievement-groups">
          {groups.map(({ group, groupAchievements, totalPoints, key, isExpanded }) => (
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
                handleGroupExpand(key, expanded);
              }}
            />
          ))}
        </div>
      </>
    );
  },
);

export function AchievementPage({ appId, compareTo }: AchievementPageProps): JSX.Element {
  return (
    <ErrorBoundary>
      <AchievementPageContent appId={appId} compareTo={compareTo} />
    </ErrorBoundary>
  );
}

function AchievementPageContent({ appId, compareTo }: AchievementPageProps): JSX.Element {
  const data = useAchievementData(appId);
  const comparison = useFriendAchievementComparison(appId, compareTo);
  const { silentReload } = data;
  const resetToDefault = useAchievementStore((s) => s.resetToDefault);
  const domElementRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    resetToDefault();
  }, [appId, resetToDefault]);

  function handleCacheCleared(): void {
    data.reload();
  }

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
    <div className="steam-hunters-achievements-page" ref={domElementRef}>
      {data.loading ? (
        <Spinner className="steam-hunters-spinner" />
      ) : (
        <>
          <Styles />
          <AchievementContent data={data} onCacheCleared={handleCacheCleared} appId={appId} comparison={comparison} />
        </>
      )}
    </div>
  );
}
