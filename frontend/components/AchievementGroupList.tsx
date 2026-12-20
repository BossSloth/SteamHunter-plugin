import React, { JSX, RefObject } from 'react';
import { AchievementGroupTarget } from '../hooks/useAchievementGroupNavigation';
import { DisplayedGroup } from '../hooks/useAchievementGrouping';
import { FriendAchievementComparison } from '../hooks/useFriendAchievementComparison';
import { AchievementGroup } from './AchievementGroup';
import { SteamGameInfo } from './types';

interface AchievementGroupListProps {
  onExpandChange(key: string, expanded: boolean): void;
  registerTarget(key: string, target: AchievementGroupTarget | null): void;
  readonly comparison?: FriendAchievementComparison;
  readonly gameInfo: SteamGameInfo;
  readonly groups: readonly DisplayedGroup[];
  readonly listRef: RefObject<HTMLDivElement | null>;
}

export const AchievementGroupList = React.memo(
  ({
    comparison,
    gameInfo,
    groups,
    listRef,
    onExpandChange,
    registerTarget,
  }: AchievementGroupListProps): JSX.Element => {
    return (
      <div className="achievement-groups" ref={listRef}>
        {groups.map(({ group, groupAchievements, totalPoints, key, navigationKey, isExpanded, summary }) => (
          <AchievementGroup
            key={key}
            groupInfo={group}
            achievements={groupAchievements}
            comparison={comparison}
            totalPoints={totalPoints}
            isExpanded={isExpanded}
            gameInfo={gameInfo}
            navigationKey={navigationKey}
            summary={summary}
            registerTarget={registerTarget}
            onExpandChange={(expanded) => {
              onExpandChange(navigationKey, expanded);
            }}
          />
        ))}
      </div>
    );
  },
);

AchievementGroupList.displayName = 'AchievementGroupList';
