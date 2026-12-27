import { Spinner } from '@steambrew/client';
import React, { JSX, useEffect, useState } from 'react';
import { getAchievementView } from '../achievementViewState';
import { useAchievementData } from '../hooks/useAchievementData';
import { useFriendAchievementComparison } from '../hooks/useFriendAchievementComparison';
import { AchievementViewContext, useAchievementStore } from '../stores';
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
  const [view] = useState(() => getAchievementView(appId, useAchievementStore.getState().savedDefaults));
  const data = useAchievementData(appId);
  const comparison = useFriendAchievementComparison(appId, compareTo);
  const { silentReload } = data;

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
        <AchievementViewContext value={view}>
          <Styles />
          <AchievementContent data={data} appId={appId} comparison={comparison} />
        </AchievementViewContext>
      )}
    </div>
  );
}
