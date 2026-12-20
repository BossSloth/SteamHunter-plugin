import { Spinner } from '@steambrew/client';
import React, { JSX, useEffect, useLayoutEffect, useState } from 'react';
import { useAchievementData } from '../hooks/useAchievementData';
import { useFriendAchievementComparison } from '../hooks/useFriendAchievementComparison';
import { useAchievementStore } from '../stores';
import { AchievementContent } from './AchievementContent';
import { ErrorBoundary } from './ErrorBoundary';
import { ErrorDisplay } from './ErrorDisplay';
import { Styles } from './Styles';

interface AchievementPageProps {
  readonly appId: string;
  readonly compareTo: readonly string[];
}

export function AchievementPage({ appId, compareTo }: AchievementPageProps): JSX.Element {
  return (
    <ErrorBoundary>
      <AchievementPageContent key={appId} appId={appId} compareTo={compareTo} />
    </ErrorBoundary>
  );
}

function AchievementPageContent({ appId, compareTo }: AchievementPageProps): JSX.Element {
  const [searchQuery, setSearchQuery] = useState('');
  const data = useAchievementData(appId);
  const comparison = useFriendAchievementComparison(appId, compareTo);
  const { silentReload } = data;
  const resetToDefault = useAchievementStore((s) => s.resetToDefault);

  useLayoutEffect(() => {
    resetToDefault();
  }, [appId, resetToDefault]);

  useEffect(() => {
    const achievementSubscriber = SteamClient.GameSessions.RegisterForAchievementNotification(() => {
      silentReload();
    });

    return (): void => {
      achievementSubscriber.unregister();
    };
  }, [silentReload]);

  if (data.errors.length > 0) {
    return <ErrorDisplay errors={data.errors} />;
  }

  return (
    <div className="steam-hunters-achievements-page">
      {data.loading ? (
        <Spinner className="steam-hunters-spinner" />
      ) : (
        <>
          <Styles />
          <AchievementContent
            data={data}
            onSearchChange={setSearchQuery}
            appId={appId}
            comparison={comparison}
            searchQuery={searchQuery}
          />
        </>
      )}
    </div>
  );
}
