import { Button, Dropdown, Focusable, SingleDropdownOption, TextField, Toggle } from '@steambrew/client';
import React, { JSX, useMemo } from 'react';
import { FaGear } from 'react-icons/fa6';
import { dateFormatter, numberFormatter, SteamLocale } from 'shared';
import { standardViewSettings } from '../achievementViewState';
import { useAchievementStore, useAchievementView } from '../stores';
import { clearAppCache, getCacheDate } from '../utils/cache';
import { ErrorDisplay } from './ErrorDisplay';
import { Tooltip } from './Tooltip';
import { AchievementData, GroupBy, SortBy, SteamGameInfo } from './types';

interface HeaderProps {
  onCacheCleared(): void;
  onExpandAllClick(): void;
  onPreferencesClick(): void;
  readonly achievements: readonly AchievementData[];
  readonly allGroupsExpanded: boolean;
  readonly appId: string;
  readonly gameInfo: SteamGameInfo;
  readonly groupBy: GroupBy;
  readonly hasTags: boolean;
}

// eslint-disable-next-line max-lines-per-function
export function Header({
  achievements,
  onExpandAllClick,
  allGroupsExpanded,
  onCacheCleared,
  onPreferencesClick,
  appId,
  gameInfo,
  groupBy,
  hasTags,
}: HeaderProps): JSX.Element {
  const viewSettings = useAchievementView((state) => state);
  const settings = useAchievementStore();
  const hasCustomDefaults = settings.savedDefaults !== null;

  function handleDefaultSettings(): void {
    settings.saveAsDefault({ ...viewSettings, groupBy });
  }

  function handleResetDefaults(): void {
    settings.clearDefaults();
    viewSettings.setViewSettings(standardViewSettings);
    viewSettings.setSearchQuery('');
  }

  return (
    <Focusable className="achievements-header">
      <div className="css-error">
        <ErrorDisplay errors={[new Error('CSS not injected, page will look broken, please report!')]} />
      </div>

      {/* Top row: Search, actions, preferences */}
      <Focusable className="header-top-row">
        <div className="search-container">
          <TextField
            value={viewSettings.searchQuery}
            onChange={(e) => {
              viewSettings.setSearchQuery(e.target.value);
            }}
            // @ts-expect-error placeholder does exist
            placeholder="Search achievements..."
          />
        </div>

        <Focusable className="header-actions">
          <Button onClick={onExpandAllClick}>{allGroupsExpanded ? 'Collapse All' : 'Expand All'}</Button>

          <Tooltip toolTipContent={<CacheTooltipContent appId={appId} />}>
            <Button
              onClick={() => {
                clearAppCache(appId);
                onCacheCleared();
              }}
            >
              Clear Cache
            </Button>
          </Tooltip>

          <Tooltip
            toolTipContent={
              hasCustomDefaults ? (
                <span>Reset saved default settings to standard default values</span>
              ) : (
                <span>Save current settings as default</span>
              )
            }
          >
            <Button onClick={hasCustomDefaults ? handleResetDefaults : handleDefaultSettings}>
              {hasCustomDefaults ? 'Clear Defaults' : 'Save Defaults'}
            </Button>
          </Tooltip>

          {/* Preferences button placeholder */}
          <Tooltip toolTipContent={<span>Preferences</span>}>
            <Button className="preferences-btn" onClick={onPreferencesClick}>
              <FaGear />
            </Button>
          </Tooltip>
        </Focusable>
      </Focusable>

      {/* Bottom row: Filters and toggles */}
      <Focusable className="header-bottom-row">
        <Focusable className="filter-group">
          <div className="filter-control">
            <span>{numberFormatter.format(achievements.length)} achievements grouped by</span>
            <div className="dropdown-container" style={{ minWidth: '125px' }}>
              <Dropdown
                rgOptions={Object.values(GroupBy)
                  .filter((group) => hasTags || group !== GroupBy.Tags)
                  .map((group) => ({ label: group, data: group }))}
                selectedOption={groupBy}
                onChange={(value: SingleDropdownOption) => {
                  viewSettings.setViewSettings({ groupBy: value.data as GroupBy });
                }}
                contextMenuPositionOptions={{ bMatchWidth: false }}
              />
            </div>
          </div>
          <div className="filter-control">
            <span>sorted by</span>
            <div className="dropdown-container" style={{ minWidth: '88px' }}>
              <Dropdown
                rgOptions={Object.values(SortBy).map((option) => ({ label: option, data: option }))}
                selectedOption={viewSettings.sortBy}
                onChange={(value: SingleDropdownOption) => {
                  viewSettings.setViewSettings({ sortBy: value.data as SortBy });
                }}
                contextMenuPositionOptions={{ bMatchWidth: false }}
              />
            </div>
          </div>
        </Focusable>

        <Focusable className="toggle-group">
          <div
            className="toggle-item"
            onClick={() => {
              viewSettings.setViewSettings({ reverse: !viewSettings.reverse });
            }}
          >
            <Toggle
              value={viewSettings.reverse}
              onChange={(value) => {
                viewSettings.setViewSettings({ reverse: value });
              }}
            />
            <span>Reverse</span>
          </div>
          <div
            className="toggle-item"
            onClick={() => {
              viewSettings.setViewSettings({ showUnlocked: !viewSettings.showUnlocked });
            }}
          >
            <Toggle
              value={viewSettings.showUnlocked}
              onChange={(value) => {
                viewSettings.setViewSettings({ showUnlocked: value });
              }}
            />
            <span>Show Unlocked</span>
          </div>
        </Focusable>
      </Focusable>
      {settings.showCompletionStats && (
        <CompletionStats
          achievements={achievements}
          gameInfo={gameInfo}
          hideHidden={settings.hideHidden}
          showPoints={settings.showPoints}
        />
      )}
    </Focusable>
  );
}

const completionPercentFormatter = new Intl.NumberFormat(SteamLocale, { style: 'percent', maximumFractionDigits: 2 });
const MISSABLE_TAG_ID = 1;

function formatCompletionTime(minutes?: number): string | undefined {
  if (minutes === undefined || !Number.isFinite(minutes)) return undefined;

  const hours = Math.floor(minutes / 60);
  const time = `${numberFormatter.format(minutes % 60)}m`;

  return hours > 0 ? `${numberFormatter.format(hours)}h ${time}` : time;
}

function CompletionStats({
  achievements,
  gameInfo,
  hideHidden,
  showPoints,
}: {
  readonly achievements: readonly AchievementData[];
  readonly gameInfo: SteamGameInfo;
  readonly hideHidden: boolean;
  readonly showPoints: boolean;
}): JSX.Element | null {
  const missableAchievements = useMemo(
    () =>
      achievements.filter(
        (achievement) => achievement.tagIds?.includes(MISSABLE_TAG_ID) === true && !achievement.unlocked,
      ),
    [achievements],
  );
  const { playersPerfectedCount, playersQualifiedCount } = gameInfo;
  let perfected: string | undefined;
  if (playersPerfectedCount !== undefined) {
    perfected = numberFormatter.format(playersPerfectedCount);
    if (playersQualifiedCount !== undefined && playersQualifiedCount > 0) {
      perfected += ` (${completionPercentFormatter.format(playersPerfectedCount / playersQualifiedCount)})`;
    }
  }

  const stats = [
    ['Median to 100%', formatCompletionTime(gameInfo.medianCompletionTime)],
    ['Fastest to 100%', formatCompletionTime(gameInfo.fastestCompletionTime)],
    ['Players perfected', perfected],
    ['Base game completed', gameInfo.playersBaseGameCompletedCount],
    ['Qualified base-game players', playersQualifiedCount],
    ['Total points', showPoints ? gameInfo.points : undefined],
    [
      'Unobtainable achievements',
      gameInfo.unobtainableAchievementCount !== 0 ? gameInfo.unobtainableAchievementCount : undefined,
    ],
  ] as const;
  const availableStats = stats.filter(([, value]) => value !== undefined);
  if (availableStats.length === 0 && missableAchievements.length === 0) return null;

  return (
    <section className="completion-stats">
      <dl>
        {availableStats.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{typeof value === 'number' ? numberFormatter.format(value) : value}</dd>
          </div>
        ))}
        {missableAchievements.length > 0 && (
          <div>
            <dt>Missable achievements</dt>
            <dd>
              <Tooltip
                portalToBody
                showTooltipOnKeyboardFocus
                toolTipContent={
                  <ul className="steam-hunters-missable-list">
                    {missableAchievements.map((achievement) => (
                      <li key={achievement.apiName}>
                        {hideHidden && achievement.isHidden && !achievement.unlocked
                          ? 'Hidden Achievement'
                          : achievement.name}
                      </li>
                    ))}
                  </ul>
                }
              >
                <span className="missable-count" tabIndex={0}>
                  {numberFormatter.format(missableAchievements.length)}
                </span>
              </Tooltip>
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}

function CacheTooltipContent({ appId }: { readonly appId: string }): JSX.Element {
  const cacheDate = getCacheDate(appId);

  return (
    <span>
      Last cache update
      <br />
      {cacheDate ? dateFormatter.format(cacheDate) : 'Never'}
      <br />
      <br />
      Clears the SteamHunters cache for this game.
      <br />
      Use this if achievement data seems outdated or incorrect.
    </span>
  );
}
