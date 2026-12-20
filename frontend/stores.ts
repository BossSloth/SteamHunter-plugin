import { create } from 'zustand';
import { createJSONStorage, persist, PersistOptions } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import { AchievementSettings, GlobalPreferences, GroupBy, SortBy, ViewSettings } from './components/types';

interface AchievementState extends AchievementSettings {
  clearDefaults(): void;
  hasCustomDefaults(): boolean;
  resetToDefault(): void;
  saveAsDefault(): void;
  setPreferences(preferences: Partial<GlobalPreferences>): void;
  setViewSettings(settings: Partial<ViewSettings>): void;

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
  showCompletionStats: true,
  showHltb: false,
  showHltbPlayerCount: false,
};

const standardDefaults: ViewSettings = {
  groupBy: GroupBy.DLCAndUpdate,
  reverse: false,
  showUnlocked: true,
  sortBy: SortBy.SteamHunters,
  preferencesOpen: false,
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
  onRehydrateStorage: () => (state) => {
    // Always reset to defaults on load to ensure ViewSettings aren't accidentally persisted
    // or left in an inconsistent state.
    state?.resetToDefault();
  },
};

export const useAchievementStore = create<AchievementState>()(
  persist(
    (set, get) => ({
      // Global Preferences
      ...defaultsGlobalPreferences,

      // Active View Settings
      ...standardDefaults,

      // Internal persistent state for defaults
      savedDefaults: null,

      setPreferences: (preferences: Partial<GlobalPreferences>): void => {
        set((state) => ({ ...state, ...preferences }));
      },

      setViewSettings: (settings: Partial<ViewSettings>): void => {
        set((state) => ({ ...state, ...settings }));
      },

      saveAsDefault: (): void => {
        const state = get();
        set({
          savedDefaults: {
            // View Settings Only (exclude Global Preferences)
            groupBy: state.groupBy,
            reverse: state.reverse,
            showUnlocked: state.showUnlocked,
            sortBy: state.sortBy,
          },
        } as Partial<AchievementState>);
      },

      resetToDefault: (): void => {
        const { savedDefaults } = get();
        // Always merge with standardDefaults to ensure all keys are present
        set({ ...standardDefaults, ...(savedDefaults ?? {}) } as Partial<AchievementState>);
      },

      clearDefaults: (): void => {
        set({ savedDefaults: null } as Partial<AchievementState>);
        // After clearing, we should reset active settings to standard defaults
        get().resetToDefault();
      },

      hasCustomDefaults: (): boolean => get().savedDefaults !== null,
    }),
    persistOptions,
  ),
);

export type AchievementDisplaySettings = typeof rowPreferenceDefaults;
const rowPreferenceKeys = Object.keys(rowPreferenceDefaults) as (keyof AchievementDisplaySettings)[];

export function useAchievementDisplaySettings(): AchievementDisplaySettings {
  return useAchievementStore(
    useShallow((settings): AchievementDisplaySettings => {
      return Object.fromEntries(rowPreferenceKeys.map((key) => [key, settings[key]])) as AchievementDisplaySettings;
    }),
  );
}
