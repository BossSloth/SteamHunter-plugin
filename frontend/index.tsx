import { definePlugin, IconsModule, Toggle } from '@steambrew/client';
import React, { type ReactNode, useState } from 'react';
import { SettingsContent } from 'SettingsContent';
import { AchievementPage } from './components/AchievementPage';
import { initHltbInjection } from './hltb/HltbInjection';

export default definePlugin(async () => {
  await App.WaitForServicesInitialized();

  initHltbInjection();

  const { Settings } = IconsModule as {
    readonly Settings: React.ComponentType;
  };

  return {
    title: 'Achievement Groups',
    icon: <Settings />,
    content: <SettingsContent />,
  };
});

/** @ffi */
export { patchAchievementSchema, patchUserAchievements } from './patches';

interface SteamHunterAchievementViewProps {
  readonly appid: number;
  readonly compareTo: readonly string[];
  readonly isOverlayPinned: boolean;
  readonly nativeContent: ReactNode;
}

/** @ffi */
export function SteamHunterAchievementView({
  appid,
  compareTo,
  isOverlayPinned,
  nativeContent,
}: SteamHunterAchievementViewProps): ReactNode {
  const [showSteam, setShowSteam] = useState(false);

  return (
    <>
      {!isOverlayPinned && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginLeft: 'auto',
            height: '0',
            position: 'relative',
            top: '0px',
            transition: 'top 0.3s ease',
          }}
        >
          <Toggle
            value={showSteam}
            onChange={(value: boolean) => {
              setShowSteam(value);
            }}
          />
          Show Steam view
        </div>
      )}
      {showSteam ? nativeContent : (
        <AchievementPage appId={String(appid)} compareTo={compareTo} isOverlayPinned={isOverlayPinned} />
      )}
    </>
  );
}
