import React, { JSX, useState } from 'react';
import { AchievementDataHook } from '../hooks/useAchievementData';
import { useAchievementGroupBumpers } from '../hooks/useAchievementGroupBumpers';
import { useAchievementGrouping } from '../hooks/useAchievementGrouping';
import { useAchievementGroupNavigation } from '../hooks/useAchievementGroupNavigation';
import { FriendAchievementComparison } from '../hooks/useFriendAchievementComparison';
import { ControllerFocusable } from '../SteamComponents';
import { useAchievementStore } from '../stores';
import { AchievementGroupList } from './AchievementGroupList';
import { AchievementGroupRail } from './AchievementGroupRail';
import { Header } from './Header';
import { PreferencesPopup } from './PreferencesPopup';

interface AchievementContentProps {
  onSearchChange(query: string): void;
  readonly appId: string;
  readonly comparison?: FriendAchievementComparison;
  readonly data: AchievementDataHook;
  readonly searchQuery: string;
}

export function AchievementContent({
  onSearchChange,
  data,
  appId,
  comparison,
  searchQuery,
}: AchievementContentProps): JSX.Element {
  const viewSettings = useAchievementStore();
  const [showPreferences, setShowPreferences] = useState(false);
  const { allGroupsExpanded, groups, navigationKeys, setGroupExpanded, toggleAllGroups } = useAchievementGrouping(
    data,
    viewSettings,
    searchQuery,
  );
  const previewGroup = groups[0];
  const preferencesOpen = showPreferences && previewGroup !== undefined;
  const navigation = useAchievementGroupNavigation(navigationKeys, preferencesOpen);
  const bumpers = useAchievementGroupBumpers(navigation, navigationKeys, preferencesOpen);

  return (
    <>
      <ControllerFocusable
        {...bumpers}
        childFocusDisabled={preferencesOpen}
        focusable={false}
        flow-children="geometric"
      >
        <div className="achievement-group-layout" ref={navigation.panelRef} inert={preferencesOpen}>
          {groups.length > 1 && (
            <AchievementGroupRail
              currentKey={navigation.currentKey}
              groups={groups}
              onJump={navigation.jumpTo}
              showPoints={viewSettings.showPoints}
              showUnlocked={viewSettings.showUnlocked}
            />
          )}
          <div className="achievement-group-main">
            <Header
              achievementCount={data.achievements.length}
              onExpandAllClick={toggleAllGroups}
              allGroupsExpanded={allGroupsExpanded}
              onCacheCleared={data.reload}
              onPreferencesClick={() => {
                setShowPreferences(true);
              }}
              appId={appId}
              gameInfo={data.gameInfo}
              searchQuery={searchQuery}
              onSearchChange={onSearchChange}
            />
            <AchievementGroupList
              comparison={comparison}
              gameInfo={data.gameInfo}
              groups={groups}
              listRef={navigation.listRef}
              onExpandChange={setGroupExpanded}
              registerTarget={navigation.registerTarget}
            />
          </div>
        </div>
      </ControllerFocusable>
      {preferencesOpen && (
        <PreferencesPopup
          onClose={() => {
            setShowPreferences(false);
          }}
          groupInfo={previewGroup.group}
          sourceAchievements={previewGroup.groupAchievements}
        />
      )}
    </>
  );
}
