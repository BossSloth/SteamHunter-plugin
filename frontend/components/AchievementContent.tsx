import React, { JSX, useState } from 'react';
import { AchievementDataHook } from '../hooks/useAchievementData';
import { useAchievementGroupBumpers } from '../hooks/useAchievementGroupBumpers';
import { useAchievementGrouping } from '../hooks/useAchievementGrouping';
import { useAchievementGroupNavigation } from '../hooks/useAchievementGroupNavigation';
import { FriendAchievementComparison } from '../hooks/useFriendAchievementComparison';
import { ControllerFocusable } from '../SteamComponents';
import { useAchievementStore, useAchievementView } from '../stores';
import { AchievementGroupList } from './AchievementGroupList';
import { AchievementGroupRail } from './AchievementGroupRail';
import { Header } from './Header';
import { PreferencesPopup } from './PreferencesPopup';

interface AchievementContentProps {
  readonly appId: string;
  readonly comparison?: FriendAchievementComparison;
  readonly data: AchievementDataHook;
  readonly isOverlayPinned: boolean;
}

export function AchievementContent({ data, appId, comparison, isOverlayPinned }: AchievementContentProps): JSX.Element {
  const showUnlocked = useAchievementView((state) => state.showUnlocked);
  const scrollPosition = useAchievementView((state) => state.scrollPosition);
  const showPoints = useAchievementStore((state) => state.showPoints);
  const [showPreferences, setShowPreferences] = useState(false);
  const { allGroupsExpanded, groupBy, groups, hasTags, navigationKeys, setGroupExpanded, toggleAllGroups } =
    useAchievementGrouping(data);
  const previewGroup = groups[0];
  const preferencesOpen = !isOverlayPinned && showPreferences && previewGroup !== undefined;
  const navigation = useAchievementGroupNavigation(navigationKeys, preferencesOpen, scrollPosition);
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
              showPoints={showPoints}
              showUnlocked={showUnlocked}
            />
          )}
          <div className="achievement-group-main">
            {!isOverlayPinned && (
              <Header
                achievements={data.achievements}
                onExpandAllClick={toggleAllGroups}
                allGroupsExpanded={allGroupsExpanded}
                onCacheCleared={data.reload}
                onPreferencesClick={() => {
                  setShowPreferences(true);
                }}
                appId={appId}
                gameInfo={data.gameInfo}
                groupBy={groupBy}
                hasTags={hasTags}
              />
            )}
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
