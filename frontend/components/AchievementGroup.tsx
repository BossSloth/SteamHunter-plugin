import { findClass } from '@steambrew/client';
import React, { JSX, useCallback, useMemo, useRef } from 'react';
import { AchievementGroupTarget } from '../hooks/useAchievementGroupNavigation';
import { FriendAchievementComparison } from '../hooks/useFriendAchievementComparison';
import { ControllerFocusable, ControllerNavHandle, SteamAchievementProgressBar, SteamLink } from '../SteamComponents';
import { useAchievementDisplaySettings, useAchievementStore } from '../stores';
import { AchievementItem } from './AchievementItem';
import { AchievementIcon, PointsIcon } from './Icons';
import { AchievementGroupSummary, getAchievementGroupSummary } from './achievementGroupSummary';
import { AchievementData, AchievementGroupData, SteamGameInfo } from './types';

interface AchievementGroupProps {
  onExpandChange(isExpanded: boolean): void;
  registerTarget?(key: string, target: AchievementGroupTarget | null): void;

  readonly achievements: AchievementData[];
  readonly comparison?: FriendAchievementComparison;
  readonly gameInfo: SteamGameInfo;
  readonly groupInfo: AchievementGroupData;
  readonly isExpanded: boolean;
  readonly navigationKey?: string;
  readonly summary?: AchievementGroupSummary;
  readonly title?: string;
  readonly totalPoints: number;
}

export const AchievementGroup = React.memo(
  // oxlint-disable-next-line max-lines-per-function
  ({
    groupInfo,
    title,
    achievements,
    comparison,
    totalPoints,
    isExpanded,
    gameInfo,
    onExpandChange,
    navigationKey,
    registerTarget,
    summary,
  }: AchievementGroupProps): JSX.Element => {
    const display = useAchievementDisplaySettings();
    const showUnlocked = useAchievementStore((settings) => settings.showUnlocked);
    const { bannerUrl, dlcAppId } = groupInfo;
    const navRef = useRef<ControllerNavHandle>(null);
    const skipFocusScrollRef = useRef(false);

    const { count, title: groupTitle, isUnownedDlc, fullCompleted, progressPercentage, releaseDate, unlockedCount } =
      useMemo(
        () => summary ?? getAchievementGroupSummary(groupInfo, achievements, gameInfo.name, title),
        [summary, groupInfo, achievements, gameInfo.name, title],
      );

    const registerHeader = useCallback((element: HTMLDivElement | null) => {
      if (navigationKey === undefined) return;
      registerTarget?.(navigationKey, element === null ? null : {
        element,
        takeFocus(button): void {
          skipFocusScrollRef.current = true;
          try {
            navRef.current?.TakeFocus(button);
          } finally {
            skipFocusScrollRef.current = false;
          }
        },
      });
    }, [navigationKey, registerTarget]);

    const rows = useMemo(() => {
      if (!isExpanded) return null;

      return (
        <div className="group-content">
          {achievements.map((achievement) => (
            <AchievementItem key={achievement.apiName} achievement={achievement} comparison={comparison} display={display} />
          ))}
        </div>
      );
    }, [achievements, comparison, display, isExpanded]);

    return (
      <div
        className={`achievement-group${dlcAppId !== undefined ? ' achievement-group--dlc' : ''}${isUnownedDlc ? ' achievement-group--unowned' : ''}`}
      >
        <ControllerFocusable
          navRef={navigationKey === undefined ? undefined : navRef}
          fnScrollIntoViewHandler={navigationKey === undefined ? undefined : () => skipFocusScrollRef.current}
          onClick={() => {
            onExpandChange(!isExpanded);
          }}
          onOKActionDescription={isExpanded ? 'Collapse' : 'Expand'}
        >
          <div ref={navigationKey === undefined ? undefined : registerHeader} className="group-header">
            <div className="group-info">
              {bannerUrl !== undefined && (
                <img
                  src={bannerUrl}
                  alt={groupTitle}
                  className="group-image"
                  onClick={(e) => {
                    SteamClient.System.OpenInSystemBrowser(
                      `https://steamhunters.com/apps/${gameInfo.appId}/achievements`,
                    );
                    e.stopPropagation();
                  }}
                  loading="lazy"
                  decoding="async"
                />
              )}
              <div className="group-title">
                <div className="group-title-row">
                  <span className="group-title-text">
                    {dlcAppId !== undefined ? (
                      <>
                        <span className="dlc-label">DLC:</span> {groupTitle}
                      </>
                    ) : (
                      groupTitle
                    )}
                  </span>
                  {releaseDate !== undefined && <span className="date">{releaseDate}</span>}
                </div>
                {isUnownedDlc ? (
                  <SteamLink
                    className="dlc-store-link"
                    href={`https://store.steampowered.com/app/${dlcAppId}/`}
                    onClick={(event) => {
                      event.stopPropagation();
                    }}
                  >
                    Available in Steam Store
                  </SteamLink>
                ) : (
                  <div
                    className={`progress-container ${fullCompleted ? 'progress-complete' : ''}`}
                    style={{
                      display: showUnlocked && count > 0 ? 'flex' : 'none',
                    }}
                  >
                    {fullCompleted && <AchievementIcon />}
                    <div className="progress-text">
                      <span>{unlockedCount}</span>
                      <span>/</span>
                      <span>{count}</span>
                      <span>{` (${progressPercentage.toFixed(1)}%)`}</span>
                    </div>
                    <SteamAchievementProgressBar
                      percent={progressPercentage}
                      dlc={dlcAppId !== undefined}
                      className={findClass('GroupProgressBar') ?? undefined}
                    />
                  </div>
                )}
              </div>
            </div>
            <div className="group-right">
              <div className="group-stats">
                <span>
                  {`${count} achievements${display.showPoints ? ` worth ${totalPoints}` : ''}`}
                  {display.showPoints && <PointsIcon />}
                </span>
                <span className="expand-button">{isExpanded ? '▼' : '▶'}</span>
              </div>
            </div>
          </div>
        </ControllerFocusable>
        {rows}
      </div>
    );
  },
);
