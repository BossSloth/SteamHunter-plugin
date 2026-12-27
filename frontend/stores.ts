import { createContext, use } from 'react';
import { create, useStore } from 'zustand';
import { createJSONStorage, persist, PersistOptions } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import { AchievementView, AchievementViewState } from './achievementViewState';
import { GlobalPreferences, ViewSettings } from './components/types';

interface AchievementState extends GlobalPreferences {
  clearDefaults(): void;
  saveAsDefault(settings: ViewSettings): void;
  setPreferences(preferences: Partial<GlobalPreferences>): void;

  // Internal persistent state for defaults
  savedDefaults: ViewSettings | null;
}

const rowPreferenceDefaults = {
  hideHidden: false,
  showGuides: true,
  showObtainability: true,
  showPlayerCount: true,
  showPoints: true,
  showRareAchievementGlow: true,
  showTags: true,
};

const defaultsGlobalPreferences: GlobalPreferences = {
  ...rowPreferenceDefaults,
  cacheDurationDays: 30,
  includeMultiplayerGroup: false,
  moveCompletedGroupsToBottom: false,
  showCompletionStats: true,
  showHltb: false,
  showHltbPlayerCount: false,
};

const persistOptions: PersistOptions<AchievementState> = {
  name: 'steamhunter-settings',
  version: 2,
  storage: createJSONStorage(() => localStorage),
  migrate: (persistedState, version) => {
    const state = persistedState as AchievementState;
    if (version === 1 && state.cacheDurationDays === 90) {
      return { ...state, cacheDurationDays: defaultsGlobalPreferences.cacheDurationDays };
    }

    return state;
  },
  partialize: (state) => {
    // Dynamically make it from the GlobalPreferences interface
    const globalPrefs: Partial<GlobalPreferences> = {};
    for (const key of Object.keys(defaultsGlobalPreferences)) {
      globalPrefs[key as keyof GlobalPreferences] = state[key as keyof GlobalPreferences] as never;
    }

    const persisted = {
      ...globalPrefs,
      // Persist savedDefaults
      savedDefaults: state.savedDefaults,
    };

    return persisted as AchievementState;
  },
};

export const useAchievementStore = create<AchievementState>()(
  persist(
    (set) => ({
      // Global Preferences
      ...defaultsGlobalPreferences,

      // Internal persistent state for defaults
      savedDefaults: null,

      setPreferences: (preferences: Partial<GlobalPreferences>): void => {
        set((state) => ({ ...state, ...preferences }));
      },

      saveAsDefault: ({ groupBy, reverse, showUnlocked, sortBy }): void => {
        set({
          savedDefaults: { groupBy, reverse, showUnlocked, sortBy },
        });
      },

      clearDefaults: (): void => {
        set({ savedDefaults: null });
      },
    }),
    persistOptions,
  ),
);

export const AchievementViewContext = createContext<AchievementView | null>(null);
AchievementViewContext.displayName = 'AchievementViewContext';

export function useAchievementView<T>(selector: (state: AchievementViewState) => T): T {
  const view = use(AchievementViewContext);
  if (view === null) throw new Error('Achievement view is unavailable');

  return useStore(view, selector);
}

export type AchievementDisplaySettings = typeof rowPreferenceDefaults;
const rowPreferenceKeys = Object.keys(rowPreferenceDefaults) as (keyof AchievementDisplaySettings)[];

export function useAchievementDisplaySettings(): AchievementDisplaySettings {
  return useAchievementStore(
    useShallow((settings): AchievementDisplaySettings => {
      return Object.fromEntries(rowPreferenceKeys.map((key) => [key, settings[key]])) as AchievementDisplaySettings;
    }),
  );
}
