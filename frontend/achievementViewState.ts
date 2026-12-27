import { createStore, StoreApi } from 'zustand/vanilla';
import { GroupBy, SortBy, ViewSettings } from './components/types';
import { AchievementScrollPosition } from './utils/achievementScroll';

export const standardViewSettings: ViewSettings = {
  groupBy: GroupBy.DLCAndUpdate,
  reverse: false,
  showUnlocked: true,
  sortBy: SortBy.SteamHunters,
};

export interface AchievementViewState extends ViewSettings {
  setExpansionOverrides(update: (previous: ReadonlyMap<string, boolean>) => ReadonlyMap<string, boolean>): void;
  setSearchQuery(searchQuery: string): void;
  setViewSettings(settings: Partial<ViewSettings>): void;
  readonly expansionOverrides: ReadonlyMap<string, boolean>;
  readonly scrollPosition: AchievementScrollPosition;
  readonly searchQuery: string;
}

export type AchievementView = StoreApi<AchievementViewState>;

const gameViews = new Map<string, AchievementView>();

export function getAchievementView(appId: string, savedDefaults: ViewSettings | null): AchievementView {
  const existing = gameViews.get(appId);
  if (existing !== undefined) return existing;

  const view = createStore<AchievementViewState>((set) => ({
    ...standardViewSettings,
    ...savedDefaults,
    expansionOverrides: new Map(),
    scrollPosition: { top: 0 },
    searchQuery: '',
    setExpansionOverrides: (update): void => {
      set((state) => ({ expansionOverrides: update(state.expansionOverrides) }));
    },
    setSearchQuery: (searchQuery): void => {
      set({ searchQuery });
    },
    setViewSettings: (settings): void => {
      set(settings);
    },
  }));
  gameViews.set(appId, view);

  return view;
}
