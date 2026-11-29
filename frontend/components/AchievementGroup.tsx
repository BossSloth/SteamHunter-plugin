import { findClass } from '@steambrew/client';
import React, { JSX, useMemo } from 'react';
import { FriendAchievementComparison } from '../hooks/useFriendAchievementComparison';
import { ControllerFocusable, SteamAchievementProgressBar, SteamLink } from '../SteamComponents';
import { useAchievementStore } from '../stores';
import { AchievementItem } from './AchievementItem';
import { AchievementIcon, PointsIcon } from './Icons';
import { AchievementData, AchievementGroupData, SteamGameInfo } from './types';

interface AchievementGroupProps {
  onExpandChange(isExpanded: boolean): void;

  readonly achievements: AchievementData[];
  readonly comparison?: FriendAchievementComparison;
  readonly gameInfo: SteamGameInfo;
  readonly groupInfo: AchievementGroupData;
  readonly isExpanded?: boolean;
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
    isExpanded = false,
    gameInfo,
    onExpandChange,
  }: AchievementGroupProps): JSX.Element => {
    const settings = useAchievementStore();

    const [expanded, setExpanded] = React.useState(isExpanded);

    React.useEffect(() => {
      // eslint-disable-next-line @eslint-react/set-state-in-effect -- Sync expand-all changes while retaining local preview toggles.
      setExpanded(isExpanded);
    }, [isExpanded]);

    function handleExpand(newExpanded: boolean): void {
      setExpanded(newExpanded);
      onExpandChange(newExpanded);
    }

    const { dlcAppId, dlcAppName, name } = groupInfo;
    const isUnownedDlc = dlcAppId !== undefined && groupInfo.isUnownedDlc === true;

    const groupTitle = useMemo(() => {
      if (dlcAppName !== undefined) {
        return name !== undefined ? `${dlcAppName} — ${name}` : dlcAppName;
      }

      return title !== undefined ? `${gameInfo.name} — ${title}` : gameInfo.name;
    }, [dlcAppName, name, title, gameInfo.name]);

    // Memoize progress calculations
    const { unlockedCount, progressPercentage, fullCompleted } = useMemo(() => {
      const unlocked = achievements.filter((a) => a.unlocked).length;

      return {
        unlockedCount: unlocked,
        progressPercentage: achievements.length > 0 ? (unlocked / achievements.length) * 100 : 0,
        fullCompleted: unlocked === achievements.length && achievements.length > 0,
      };
    }, [achievements]);

    return (
      <div
        className={`achievement-group${dlcAppId !== undefined ? ' achievement-group--dlc' : ''}${isUnownedDlc ? ' achievement-group--unowned' : ''}`}
      >
        <ControllerFocusable
          onClick={() => {
            handleExpand(!expanded);
          }}
          onOKActionDescription={expanded ? 'Collapse' : 'Expand'}
        >
          <div className="group-header">
            <div className="group-info">
              {groupInfo.bannerUrl !== undefined && (
                <img
                  src={groupInfo.bannerUrl}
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
                  {/* Date will be formatted like this: "1 Jan 2025" */}
                  {groupInfo.releaseDate && (
                    <span className="date">
                      {groupInfo.releaseDate.toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  )}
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
                      display: settings.showUnlocked && achievements.length > 0 ? 'flex' : 'none',
                    }}
                  >
                    {fullCompleted && <AchievementIcon />}
                    <div className="progress-text">
                      <span>{unlockedCount}</span>
                      <span>/</span>
                      <span>{achievements.length}</span>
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
                  {`${achievements.length} achievements${settings.showPoints ? ` worth ${totalPoints}` : ''}`}
                  {settings.showPoints && <PointsIcon />}
                </span>
                <span className="expand-button">{expanded ? '▼' : '▶'}</span>
              </div>
            </div>
          </div>
        </ControllerFocusable>
        {expanded && (
          <div className="group-content">
            {achievements.map((achievement) => (
              <AchievementItem key={achievement.apiName} achievement={achievement} comparison={comparison} />
            ))}
          </div>
        )}
      </div>
    );
  },
);
