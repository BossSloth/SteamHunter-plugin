import { Button, GamepadButton } from '@steambrew/client';
import React, { JSX, useLayoutEffect, useRef } from 'react';
import { numberFormatter, percentageFormatter } from 'shared';
import { ControllerFocusable } from '../SteamComponents';
import { Tooltip } from './Tooltip';
import { AchievementGroupSummary } from './achievementGroupSummary';

export interface AchievementGroupRailItem {
  readonly navigationKey: string;
  readonly summary: AchievementGroupSummary;
  readonly totalPoints: number;
}

interface AchievementGroupRailProps {
  onJump(key: string, button?: GamepadButton): void;
  readonly currentKey?: string;
  readonly groups: readonly AchievementGroupRailItem[];
  readonly showPoints: boolean;
  readonly showUnlocked: boolean;
}

function revealMarker(marker: Element | null): void {
  if (marker === null) return;
  const rail = marker.closest('.achievement-group-rail');
  if (rail === null) return;
  const railTop = rail.getBoundingClientRect().top + rail.clientTop;
  const { top, bottom } = marker.getBoundingClientRect();
  const below = bottom - railTop - rail.clientHeight;
  const above = top - railTop;
  const delta = above < 0 ? above : Math.max(below, 0);
  if (delta !== 0) rail.scrollBy({ top: delta, behavior: 'instant' });
}

function getMarkerKind(summary: AchievementGroupSummary): 'dlc' | 'unowned' | undefined {
  if (summary.isUnownedDlc) return 'unowned';

  return summary.isDlc ? 'dlc' : undefined;
}

function GroupTooltip({
  summary,
  totalPoints,
  showPoints,
  showUnlocked,
}: Pick<AchievementGroupRailProps, 'showPoints' | 'showUnlocked'> & {
  readonly summary: AchievementGroupSummary;
  readonly totalPoints: number;
}): JSX.Element {
  const { count, isDlc, isUnownedDlc, progressPercentage, releaseDate, title, unlockedCount } = summary;

  return (
    <div className="steam-hunters-group-tooltip">
      <strong>{isDlc ? `DLC: ${title}` : title}</strong>
      {releaseDate !== undefined && <span className="steam-hunters-group-tooltip-date">{releaseDate}</span>}
      <span>
        {numberFormatter.format(count)} {count === 1 ? 'achievement' : 'achievements'}
        {showPoints && ` worth ${numberFormatter.format(totalPoints)} points`}
      </span>
      {isUnownedDlc ? (
        <span>Available in Steam Store</span>
      ) : (
        showUnlocked
        && count > 0 && (
          <span>
            {numberFormatter.format(unlockedCount)}/{numberFormatter.format(count)} unlocked (
            {percentageFormatter.format(progressPercentage / 100)})
          </span>
        )
      )}
    </div>
  );
}

export function AchievementGroupRail({
  currentKey,
  groups,
  onJump,
  showPoints,
  showUnlocked,
}: AchievementGroupRailProps): JSX.Element {
  const railRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const current = railRef.current?.querySelector('[aria-current="location"]');
    revealMarker(current ?? null);
  }, [currentKey]);

  return (
    <nav className="achievement-group-rail" aria-label="Jump to achievement group" ref={railRef}>
      <ControllerFocusable className="achievement-group-rail-items" focusable={false} flow-children="column">
        {groups.map(({ navigationKey, summary, totalPoints }) => (
          <Tooltip
            key={navigationKey}
            delayMs={0}
            direction="left"
            portalToBody
            showTooltipOnKeyboardFocus
            toolTipContent={
              <GroupTooltip
                showPoints={showPoints}
                showUnlocked={showUnlocked}
                summary={summary}
                totalPoints={totalPoints}
              />
            }
          >
            <Button
              aria-current={currentKey === navigationKey ? 'location' : undefined}
              aria-label={`Jump to ${summary.isDlc ? 'DLC: ' : ''}${summary.title}`}
              className="achievement-group-rail-marker"
              data-group-kind={getMarkerKind(summary)}
              type="button"
              onClick={() => {
                onJump(navigationKey);
              }}
              onFocus={(event) => {
                revealMarker(event.currentTarget);
              }}
              onGamepadFocus={(event) => {
                const view = railRef.current?.ownerDocument.defaultView ?? undefined;
                if (view !== undefined && event.currentTarget instanceof view.Element) {
                  revealMarker(event.currentTarget);
                }
              }}
              onOKActionDescription="Jump to group"
              onOKButton={() => {
                onJump(navigationKey, GamepadButton.OK);
              }}
            >
              <span aria-hidden="true" />
            </Button>
          </Tooltip>
        ))}
      </ControllerFocusable>
    </nav>
  );
}
