import { AchievementData, AchievementGroupData, ApiName } from '../components/types';

export function getAchievementTagGroups(
  achievements: readonly Pick<AchievementData, 'apiName' | 'tags'>[],
): AchievementGroupData[] {
  const groupsByTag = new Map<number, { name: string; achievementApiNames: Set<ApiName> }>();
  const untagged: ApiName[] = [];

  for (const { apiName, tags = [] } of achievements) {
    if (tags.length === 0) untagged.push(apiName);

    for (const { tagId, displayName } of tags) {
      const group = groupsByTag.get(tagId) ?? { name: displayName, achievementApiNames: new Set<ApiName>() };
      group.achievementApiNames.add(apiName);
      groupsByTag.set(tagId, group);
    }
  }

  if (groupsByTag.size === 0) return [];

  const groups: AchievementGroupData[] = [...groupsByTag]
    .sort(([, a], [, b]) => a.name.localeCompare(b.name))
    .map(([tagId, { name, achievementApiNames }]) => ({ tagId, name, achievementApiNames: [...achievementApiNames] }));
  if (untagged.length > 0) groups.push({ name: 'Untagged', achievementApiNames: untagged });

  return groups;
}
