export type ApiName = string;

// https://steamhunters.com/api/Help/Api/GET-apps-appId-achievements
export interface SteamHuntersAchievement {
  achievementId: number;
  apiName: string;
  description: string;
  guideUrl?: string;
  localPercentage: number;
  name: string;
  obtainability: Obtainability;
  points: number;
  steamPercentage: number;
  steamPoints: number;
  tagIds?: number[];
}

export interface AchievementTag {
  description: string;
  displayName: string;
  tagId: number;
}

export interface AchievementData extends SteamHuntersAchievement {
  estimatedUnlockCount?: number;
  isHidden: boolean;
  strImage: string;
  tags?: AchievementTag[];
  totalPlayers?: number;
  unlocked: boolean;
  unlockedDate?: Date;
}

// https://steamhunters.com/api/Help/ResourceModel?modelName=Obtainability
export enum Obtainability {
  Obtainable,
  BrokenButObtainable,
  ConditionallyObtainable,
  Unobtainable,
}

export const ObtainabilityNames = {
  [Obtainability.Obtainable]: 'Obtainable',
  [Obtainability.BrokenButObtainable]: 'Broken but obtainable',
  [Obtainability.ConditionallyObtainable]: 'Conditionally obtainable',
  [Obtainability.Unobtainable]: 'Unobtainable',
} as const;

// https://steamhunters.com/api/Help/Api/GET-GetAchievementGroups-v1_appId_groupBy[0]_groupBy[1]_includeMultiplayerGroup
export interface AchievementGroupData {
  achievementApiNames: ApiName[];
  /** extra data added from steam */
  bannerUrl?: string;
  dlcAppId?: number;
  dlcAppName?: string;
  isUnownedDlc?: boolean;
  name?: string;
  releaseDate?: Date;
}

// https://steamhunters.com/api/Help/Api/GET-apps-appId
export interface SteamGameInfo {
  appId: number;
  fastestCompletionTime?: number;
  firstSteamReleaseDate?: string;
  latestSteamReleaseDate?: string;
  medianCompletionTime?: number;
  name: string;
  playersBaseGameCompletedCount?: number;
  playersPerfectedCount?: number;
  playersQualifiedCount?: number;
  points?: number;
  unobtainableAchievementCount?: number;
}

export enum SortBy {
  SteamHunters = 'SH%',
  Steam = 'Steam%',
  Name = 'Name',
  Date = 'Date',
  Default = 'Default',
}

export enum GroupBy {
  DLCAndUpdate = 'DLC & update',
  Nothing = 'Nothing',
  Unlocked = 'Unlocked',
  DLC = 'DLC',
}

export interface GlobalPreferences {
  cacheDurationDays: number;
  hideHidden: boolean;
  includeMultiplayerGroup: boolean;
  showCompletionStats: boolean;
  showGuides: boolean;
  /** Temporary setting until hltb data get's moved */
  showHltb: boolean;
  /** Temporary setting until hltb data get's moved */
  showHltbPlayerCount: boolean;
  showObtainability: boolean;
  showPlayerCount: boolean;
  showPoints: boolean;
  showRareAchievementGlow: boolean;
  showTags: boolean;
}

export interface ViewSettings {
  groupBy: GroupBy;
  preferencesOpen: boolean;
  reverse: boolean;
  showUnlocked: boolean;
  sortBy: SortBy;
}

export type AchievementSettings = GlobalPreferences & ViewSettings;

export interface RequestAchievementGroupsResponse {
  groups: AchievementGroupData[];
}
