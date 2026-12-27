import { Button, Focusable, Toggle } from '@steambrew/client';
import { initHltbInjection } from 'hltb/HltbInjection';
import React, { JSX, useState } from 'react';
import { ControllerFocusable } from 'SteamComponents';
import { useAchievementStore } from '../stores';
import { AchievementGroup } from './AchievementGroup';
import { AchievementData, AchievementGroupData, GlobalPreferences, Obtainability } from './types';

interface PreferencesPopupProps {
  onClose(): void;
  readonly groupInfo: AchievementGroupData;
  readonly sourceAchievements: readonly AchievementData[];
}

const PREVIEW_GRIND_TAG = { tagId: 14, displayName: 'Grind', description: 'This achievement requires grinding.' };

const PREVIEW_ACHIEVEMENT: AchievementData = {
  achievementId: 2,
  apiName: 'preview_achievement',
  name: 'Preview Achievement',
  description: 'This is a preview of how an achievement with everything will look with your current preferences.',
  points: 60,
  localPercentage: 8.5,
  steamPercentage: 24.0,
  steamPoints: 10,
  strImage:
    'https://community.cloudflare.steamstatic.com/public/images/apps/570/7735399589d813735f448e89f6680a656a81180b.jpg',
  unlocked: true,
  obtainability: Obtainability.ConditionallyObtainable,
  estimatedUnlockCount: 850,
  totalPlayers: 10000,
  tags: [PREVIEW_GRIND_TAG],
  isHidden: false,
  unlockedDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
};

const SECOND_PREVIEW_ACHIEVEMENT: AchievementData = {
  achievementId: 1,
  apiName: 'second_preview_achievement',
  name: 'Another Preview Achievement',
  description:
    'This is a preview of how an achievement with everything will look with your current preferences. This achievement is hidden and has an extra long description that should wrap to multiple lines.',
  points: 100,
  localPercentage: 12.5,
  steamPercentage: 11.0,
  steamPoints: 10,
  strImage:
    'https://community.cloudflare.steamstatic.com/public/images/apps/570/7735399589d813735f448e89f6680a656a81180b.jpg',
  unlocked: false,
  obtainability: Obtainability.Unobtainable,
  estimatedUnlockCount: 1250,
  totalPlayers: 10000,
  tags: [
    { tagId: 1, displayName: 'Missable', description: 'This achievement can be missed in a playthrough.' },
    PREVIEW_GRIND_TAG,
  ],
  isHidden: true,
};

const PREVIEW_GROUP = {
  achievementApiNames: ['preview_achievement'],
  name: 'Preview Group',
};

const PREVIEW_GAME_INFO = {
  appId: 12345,
  name: 'Preview Game',
  playersQualifiedCount: 10000,
};

interface CacheDurationSelectorProps {
  onChange(days: number): void;
  readonly value: number;
}

function CacheDurationSelector({ value, onChange }: CacheDurationSelectorProps): JSX.Element {
  return (
    <div className="preference-item">
      <div className="preference-info">
        <div className="preference-label">Cache duration</div>
        <div className="preference-description">
          How long achievement data is stored locally (in days). Games updated in Steam within the past week are cached
          for at most one day.
        </div>
      </div>
      <input
        className="cache-duration-input"
        type="number"
        min={1}
        max={3650}
        value={value}
        onChange={(e) => {
          onChange(Math.max(1, parseInt(e.target.value) || 1));
        }}
      />
    </div>
  );
}

interface PreferenceItemProps {
  onChange(value: boolean): void;
  readonly description: string;
  readonly label: string;
  readonly value: boolean;
}

function PreferenceItem({ description, label, onChange, value }: PreferenceItemProps): JSX.Element {
  return (
    <ControllerFocusable
      className="preference-item"
      onClick={() => {
        onChange(!value);
      }}
    >
      <div className="preference-info">
        <div className="preference-label">{label}</div>
        <div className="preference-description">{description}</div>
      </div>
      <Toggle value={value} onChange={onChange} />
    </ControllerFocusable>
  );
}

function getRandomImage(images: readonly string[]): string {
  return images[Math.floor(Math.random() * images.length)] ?? '';
}

const achievementPreferences: { key: keyof GlobalPreferences; label: string; description: string }[] = [
  { key: 'showPoints', label: 'Show points', description: 'Display the point value for each achievement and group.' },
  {
    key: 'showTags',
    label: 'Show tags',
    description: 'Display SteamHunters tags such as Missable and Grind. You can also search by tag.',
  },
  {
    key: 'showObtainability',
    label: 'Show obtainability',
    description: 'Show if an achievement is broken, conditionally obtainable, or unobtainable.',
  },
  {
    key: 'showPlayerCount',
    label: 'Show player count',
    description: 'Show qualified player counts for groups and estimated unlock counts for achievements.',
  },
  // {
  //   key: 'showGuides',
  //   label: 'Show guides',
  //   description: 'Display guide links when the SteamHunters API provides them.',
  // },
  {
    key: 'showCompletionStats',
    label: 'Show completion stats',
    description: 'Display SteamHunters completion times and player counts above the achievement groups.',
  },
  {
    key: 'includeMultiplayerGroup',
    label: 'Show Multiplayer group',
    description: 'Separate eligible base-game multiplayer achievements when grouping by DLC & update.',
  },
  {
    key: 'moveCompletedGroupsToBottom',
    label: 'Move completed groups to the bottom',
    description: 'Put groups with all achievements unlocked last and collapse them by default.',
  },
  {
    key: 'hideHidden',
    label: 'Hide hidden achievements',
    description:
      "Hides the name and description of hidden achievements until clicked (like Steam's spoiler protection).",
  },
  {
    key: 'showRareAchievementGlow',
    label: 'Show rare achievement glow',
    description: 'Highlight unlocked achievements earned by fewer than 10% of players.',
  },
];

export function PreferencesPopup({ onClose, groupInfo, sourceAchievements }: PreferencesPopupProps): JSX.Element {
  const settings = useAchievementStore();
  const { setPreferences } = settings;
  const [previewExpanded, setPreviewExpanded] = useState(true);

  const [previewAchievements] = useState<AchievementData[]>(() => {
    const images = sourceAchievements.map((achievement) => achievement.strImage);

    return [
      { ...PREVIEW_ACHIEVEMENT, strImage: getRandomImage(images) },
      { ...SECOND_PREVIEW_ACHIEVEMENT, strImage: getRandomImage(images) },
    ];
  });

  return (
    <Focusable className="preferences-overlay" onClick={onClose}>
      <Focusable
        className="preferences-popup"
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        <div className="preferences-header">
          <h2>Preferences</h2>
          <Button onClick={onClose}>Close</Button>
        </div>

        <div className="preferences-list">
          {achievementPreferences.map(({ key, label, description }) => (
            <PreferenceItem
              key={key}
              label={label}
              description={description}
              value={settings[key] as boolean}
              onChange={(val) => {
                setPreferences({ [key]: val });
              }}
            />
          ))}

          <hr />

          <CacheDurationSelector
            value={settings.cacheDurationDays}
            onChange={(days) => {
              setPreferences({ cacheDurationDays: days });
            }}
          />

          <hr />

          <PreferenceItem
            label="Show HLTB data"
            description="HLTB data has temporarily been added to this plugin. This toggles if it will be displayed in the game details section. It has nothing to do with the achievements."
            value={settings.showHltb}
            onChange={(val) => {
              setPreferences({ showHltb: val });
              if (val) {
                initHltbInjection();
              }
            }}
          />

          <PreferenceItem
            label="Show playercount in game details"
            description="HLTB playercount data has temporarily been added to this plugin. This toggles if it will be displayed in the game details section. It has nothing to do with the achievements."
            value={settings.showHltbPlayerCount}
            onChange={(val) => {
              setPreferences({ showHltbPlayerCount: val });
              if (val) {
                initHltbInjection();
              }
            }}
          />
        </div>

        <div className="preferences-preview">
          <h3 className="preview-text">Preview</h3>
          <div className="preview-window">
            <AchievementGroup
              groupInfo={groupInfo}
              title={PREVIEW_GROUP.name}
              achievements={previewAchievements}
              totalPoints={previewAchievements.reduce((acc, achievement) => acc + achievement.points, 0)}
              isExpanded={previewExpanded}
              gameInfo={PREVIEW_GAME_INFO}
              onExpandChange={setPreviewExpanded}
            />
          </div>
        </div>
      </Focusable>
    </Focusable>
  );
}
