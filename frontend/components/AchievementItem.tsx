import React, { JSX, useEffect, useRef } from 'react';
import { SteamLocale } from 'shared';
import { FriendAchievementComparison } from '../hooks/useFriendAchievementComparison';
import { ControllerFocusable, SteamAchievementIcon, SteamIconCss } from '../SteamComponents';
import { AchievementDisplaySettings, useAchievementStore } from '../stores';
import { GuideIcon, PointsIcon, UsersIcon } from './Icons';
import { Tooltip, TooltipRef } from './Tooltip';
import { AchievementData, Obtainability, ObtainabilityNames, SortBy } from './types';

interface AchievementItemProps {
  readonly achievement: AchievementData;
  readonly comparison?: FriendAchievementComparison;
  readonly display: AchievementDisplaySettings;
}

const percentageFormatter = new Intl.NumberFormat(SteamLocale, {
  style: 'percent',
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const dateFormatter = new Intl.DateTimeFormat(SteamLocale, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  hourCycle: 'h23',
});

function getRarityClass(percentage: number): string {
  if (percentage < 5) return 'Legendary';
  if (percentage < 10) return 'Epic';
  if (percentage < 20) return 'Rare';
  if (percentage < 50) return 'Uncommon';

  return 'Common';
}

function AchievementDescription({
  isHidden,
  achievement,
}: {
  readonly isHidden: boolean;
  readonly achievement: AchievementData;
}): JSX.Element {
  if (isHidden) {
    return <p>Details for this achievement will be revealed once unlocked</p>;
  }

  return <p>{achievement.description !== '' ? achievement.description : 'This achievement has no description.'}</p>;
}

function AchievementExtraInfo({
  achievement,
  settings,
}: {
  readonly achievement: AchievementData;
  readonly settings: AchievementDisplaySettings;
}): JSX.Element | null {
  return (
    <div className="achievement-extra-info">
      {settings.showGuides && achievement.guideUrl !== undefined && (
        <a
          className="guide-link"
          href={achievement.guideUrl}
          onClick={(e) => {
            e.preventDefault();
            if (achievement.guideUrl !== undefined && achievement.guideUrl !== '') {
              SteamClient.System.OpenInSystemBrowser(achievement.guideUrl);
            }
          }}
        >
          <GuideIcon />
          Guide
        </a>
      )}
      {settings.showPlayerCount
        && achievement.completedCount !== undefined
        && achievement.totalPlayers !== undefined && (
          <span className="completed-count">
            <UsersIcon />
            {achievement.completedCount.toLocaleString()} / {achievement.totalPlayers.toLocaleString()}
          </span>
        )}
      {settings.showObtainability && achievement.obtainability !== Obtainability.Obtainable && (
        <span className={`obtainability ${Obtainability[achievement.obtainability]}`}>
          {ObtainabilityNames[achievement.obtainability]}
        </span>
      )}
      {settings.showTags
        && achievement.tags
        && Object.entries(achievement.tags).map(([tag, count]) => (
          <Tooltip
            toolTipContent={`${tag} (${count} vote${count === 1 ? '' : 's'})`}
            showTooltipOnControllerFocus={false}
            key={tag}
          >
            <span className="achievement-tag">{tag}</span>
          </Tooltip>
        ))}
    </div>
  );
}

function TooltipAchievementItem({
  achievement,
  showingSteamPercentage,
}: {
  readonly achievement: AchievementData;
  readonly showingSteamPercentage: boolean;
}): JSX.Element {
  const rarityClass = getRarityClass(achievement.localPercentage);
  const usedPercentage = showingSteamPercentage ? achievement.localPercentage : achievement.steamPercentage;

  return (
    <>
      <strong className={`steam-hunters-percentage ${rarityClass}`}>{rarityClass}</strong>
      <br />
      <span>
        {percentageFormatter.format(usedPercentage / 100)} on {showingSteamPercentage ? 'Steam Hunters' : 'Steam'}
      </span>
    </>
  );
}

function AchievementCardContent({
  achievement,
  glow,
  percentage,
}: {
  readonly achievement: AchievementData;
  readonly glow: boolean;
  readonly percentage: number;
}): JSX.Element {
  const { unlockedDate } = achievement;
  const rarityClass = getRarityClass(achievement.localPercentage);

  return (
    <>
      <div className="steam-hunters-achievement-tooltip-intro">
        <SteamAchievementIcon
          className="steam-hunters-achievement-tooltip-art"
          imgURL={achievement.strImage}
          glow={glow}
          alt=""
          hideNativeTooltip
          size={88}
        />
        <div>
          <strong>{achievement.name}</strong>
          <AchievementDescription achievement={achievement} isHidden={false} />
        </div>
      </div>
      <div className="steam-hunters-achievement-tooltip-details">
        {achievement.unlocked && (
          <div className="steam-hunters-achievement-tooltip-unlocked">
            Unlocked
            {unlockedDate && (
              <>
                {' '}
                <time dateTime={unlockedDate.toISOString()}>{dateFormatter.format(unlockedDate)}</time>
              </>
            )}
          </div>
        )}
        <div>
          <strong className={`steam-hunters-percentage ${rarityClass}`}>
            {percentageFormatter.format(percentage / 100)}
          </strong>{' '}
          of players have this achievement
        </div>
      </div>
    </>
  );
}

const iconStyle: SteamIconCss = { '--icon-size': '64px', borderRadius: '5px' };
const hiddenIconStyle: SteamIconCss = { ...iconStyle, filter: 'blur(5px)' };

function AchievementHoverIcon({
  achievement,
  glow,
  isHidden,
  percentage,
}: {
  readonly achievement: AchievementData;
  readonly glow: boolean;
  readonly isHidden: boolean;
  readonly percentage: number;
}): JSX.Element {
  const icon = (
    <SteamAchievementIcon
      alt={isHidden ? 'Hidden Achievement' : achievement.name}
      imgURL={achievement.strImage}
      glow={glow}
      hideNativeTooltip
      style={isHidden ? hiddenIconStyle : iconStyle}
    />
  );
  if (isHidden) return icon;

  return (
    <Tooltip
      variant="card"
      showTooltipOnControllerFocus={false}
      toolTipContent={<AchievementCardContent achievement={achievement} glow={glow} percentage={percentage} />}
    >
      {icon}
    </Tooltip>
  );
}

export const AchievementItem = React.memo(({ achievement, display: settings }: AchievementItemProps): JSX.Element => {
  const [revealed, setRevealed] = React.useState(false);
  const percentageTooltipRef = useRef<TooltipRef>(null);
  const showSteamPercentage = useAchievementStore((state) => state.sortBy === SortBy.Steam);

  const rarityClass = getRarityClass(achievement.localPercentage);
  const usedPercentage = showSteamPercentage ? achievement.steamPercentage : achievement.localPercentage;

  useEffect(() => {
    // eslint-disable-next-line @eslint-react/set-state-in-effect -- This hides manually revealed spoilers again when the preference changes and is a valid set use
    setRevealed(false);
  }, [settings.hideHidden]);

  const isHidden = !revealed && settings.hideHidden && achievement.isHidden && !achievement.unlocked;
  const glow = settings.showRareAchievementGlow && achievement.unlocked && achievement.localPercentage < 10;

  function handleReveal(): void {
    if (isHidden) {
      setRevealed(true);
    }
  }

  return (
    <ControllerFocusable
      onOKActionDescription={isHidden ? 'Reveal' : null}
      onClick={handleReveal}
      onGamepadFocus={() => {
        percentageTooltipRef.current?.show();
      }}
      onGamepadBlur={() => {
        percentageTooltipRef.current?.hide();
      }}
    >
      <div className="achievement-item">
        <div className="left">
          <AchievementHoverIcon achievement={achievement} glow={glow} isHidden={isHidden} percentage={usedPercentage} />
        </div>
        <div className="center">
          <div
            className={`achievement-progress ${achievement.unlocked ? 'unlocked' : 'locked'}`}
            style={{ width: `${usedPercentage}%` }}
          />
          <div className="achievement-content">
            <div className={`achievement-inner-content ${isHidden ? 'is-spoiler' : ''}`}>
              <h3>{isHidden ? 'Hidden Achievement' : achievement.name}</h3>
              <AchievementDescription isHidden={isHidden} achievement={achievement} />
              {!isHidden && <AchievementExtraInfo achievement={achievement} settings={settings} />}
            </div>
            {isHidden && (
              <div className="spoiler-overlay">
                <span>Click to show spoiler</span>
              </div>
            )}
          </div>
          <div className="right">
            <div className="achievement-stats">
              {settings.showPoints && (
                <span className="points">
                  {achievement.points.toLocaleString()}
                  <PointsIcon />
                </span>
              )}

              <Tooltip
                ref={percentageTooltipRef}
                toolTipContent={
                  <TooltipAchievementItem achievement={achievement} showingSteamPercentage={showSteamPercentage} />
                }
              >
                <span className={`steam-hunters-percentage ${rarityClass}`}>
                  {percentageFormatter.format(usedPercentage / 100)}
                </span>
              </Tooltip>
            </div>
            <div>
              {achievement.unlockedDate && (
                <span className="unlocked-date">{dateFormatter.format(achievement.unlockedDate)}</span>
              )}
            </div>
            {/* {comparison !== undefined && comparison.availableFriends > 0 && (
              <span>{`${comparison.unlockedByAchievement.get(achievement.apiName) ?? 0}/${comparison.availableFriends} friends unlocked`}</span>
            )} */}
            {/* TODO: Make this look good and work properly */}
          </div>
        </div>
      </div>
    </ControllerFocusable>
  );
});
