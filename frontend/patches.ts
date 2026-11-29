import { AchievementGroupData } from 'components/types';
import { getGroups } from 'GetData';
import { AchievementGroup, AchievementSchema, GroupAchievement, UserAchievements, UserGroup } from 'steam-types';

const groupPromises = new Map<string, Promise<AchievementGroupData[] | null>>();

async function getGroupsPromise(appId: string): Promise<AchievementGroupData[] | null> {
  if (groupPromises.has(appId)) {
    // oxlint-disable-next-line typescript/no-non-null-assertion
    return groupPromises.get(appId)!;
  }

  const promise = getGroups(appId);
  groupPromises.set(appId, promise);

  return promise;
}

/** @ffi */
export async function patchAchievementSchema(schema: AchievementSchema): Promise<AchievementSchema | undefined> {
  if (schema.groups.length > 1) {
    schema = flattenAchievementSchema(schema);
  }
  // return schema; // For now if the game already has groups, don't modify it
  // }

  const hunterGroups = await getGroupsPromise(schema.appid.toString());
  if (!hunterGroups) return schema;

  const baseGameAchievements = schema.groups[0]?.achievements ?? [];
  const groups: AchievementGroup[] = [];

  let id = 1;

  for (const group of hunterGroups) {
    const achievements: GroupAchievement[] = [];

    for (const apiName of group.achievementApiNames) {
      const achievementIndex = baseGameAchievements.findIndex((a) => a.api_name === apiName);
      if (achievementIndex !== -1) {
        // oxlint-disable-next-line typescript/no-non-null-assertion
        achievements.push(baseGameAchievements.splice(achievementIndex, 1)[0]!);
      }
    }

    const groupId = id++;

    achievements.forEach((achievement) => {
      achievement.groupid = groupId;
    });

    groups.push({
      achievements,
      archived: false,
      developeronly: false,
      dlcappid: group.dlcAppId ?? 0,
      id: groupId,
      ispublic: true,
      name: group.dlcAppName ?? group.name ?? '',
      order: 0,
    });
  }

  schema.groups = [
    {
      achievements: baseGameAchievements,
      archived: false,
      developeronly: false,
      dlcappid: 0,
      id: 0,
      ispublic: true,
      name: '',
      order: 0,
    },
    ...groups,
  ];

  return schema;
  // const firstGroupAchievements: GroupAchievement[] = [];
  // const secondGroupAchievements: GroupAchievement[] = [];

  // schema.groups[0]?.achievements.forEach((achievement) => {
  //   if (achievement.internal_key > 530) {
  //     secondGroupAchievements.push(achievement);
  //   } else {
  //     firstGroupAchievements.push(achievement);
  //   }
  // });

  // return {
  //   ...schema,
  //   groups: [
  //     {
  //       // oxlint-disable-next-line typescript/no-non-null-assertion
  //       ...schema.groups[0]!,
  //       achievements: firstGroupAchievements,
  //     },
  //     {
  //       id: 1,
  //       name: 'My custom set name',
  //       archived: false,
  //       ispublic: true,
  //       developeronly: false,
  //       dlcappid: 1607890,
  //       order: 0,
  //       achievements: secondGroupAchievements,
  //     },
  //   ],
  // };
}

/** @ffi */
export async function patchUserAchievements(data: UserAchievements): Promise<UserAchievements> {
  // oxlint-disable-next-line typescript/no-unnecessary-condition -- Steam initializes the cache and CM interface separately.
  const viewerSteamId = window.appAchievementProgressCache?.CMInterface?.steamid.ConvertTo64BitString();
  if (!viewerSteamId || data.steamid !== viewerSteamId) return data;

  const hunterGroups = await getGroupsPromise(data.appid.toString());
  if (!hunterGroups) return data;

  // if (Object.keys(data.groups).length > 1) return data; // For now if the game already has groups, don't modify it
  if (Object.keys(data.groups).length > 1) {
    data = flattenUserAchievements(data);
  }

  const ownedDlcAppIds = (await appDetailsStore.RequestAppDetails(data.appid)).vecDLC.map((dlc) => dlc.unAppID);

  const steamAchievements = await SteamClient.Apps.GetMyAchievementsForApp(data.appid.toString()).then(
    (res) => res.data.rgAchievements,
  );

  const groups: Record<number, UserGroup> = {};

  for (const [index, group] of hunterGroups.entries()) {
    const allAchievements = [];

    for (const apiName of group.achievementApiNames) {
      const achievementIndex = steamAchievements.findIndex((achievement) => achievement.strID === apiName);
      if (achievementIndex !== -1) {
        // oxlint-disable-next-line typescript/no-non-null-assertion
        allAchievements.push(steamAchievements.splice(achievementIndex, 1)[0]!);
      }
    }

    const completedAchievements = allAchievements.filter((achievement) => achievement.bAchieved).length;
    const mostRecentUnlock = allAchievements.reduce((max, achievement) => Math.max(max, achievement.rtUnlocked), 0);
    const isCompleted = completedAchievements === allAchievements.length;

    groups[index + 1] = {
      completed_achievements: completedAchievements,
      groupid: index + 1,
      is_achievable: group.dlcAppId !== undefined ? ownedDlcAppIds.includes(group.dlcAppId) : true,
      is_completed: isCompleted,
      time_completed: isCompleted ? mostRecentUnlock : undefined,
    };
  }

  const baseCompletedAchievements = steamAchievements.filter((achievement) => achievement.bAchieved).length;
  const baseMostRecentUnlock = steamAchievements.reduce((max, achievement) => Math.max(max, achievement.rtUnlocked), 0);
  const baseIsCompleted = baseCompletedAchievements === steamAchievements.length;

  data.groups = {
    0: {
      completed_achievements: baseCompletedAchievements,
      groupid: 0,
      is_achievable: true,
      is_completed: baseIsCompleted,
      time_completed: baseIsCompleted ? baseMostRecentUnlock : undefined,
    },
    ...groups,
  };

  return data;
}

function flattenAchievementSchema(schema: AchievementSchema): AchievementSchema {
  const achievements = schema.groups.flatMap((group) => group.achievements);

  return {
    ...schema,
    groups: [
      {
        achievements,
        archived: false,
        developeronly: false,
        dlcappid: 0,
        id: 0,
        ispublic: true,
        name: '',
        order: 0,
      },
    ],
  };
}

function flattenUserAchievements(data: UserAchievements): UserAchievements {
  const allAchievements = Object.values(data.achievements);
  const completedAchievements = allAchievements.filter((achievement) => achievement.unlocked === true).length;
  const mostRecentUnlock = allAchievements.reduce((max, achievement) => Math.max(max, achievement.unlock_time ?? 0), 0);
  const isCompleted = allAchievements.length > 0 && completedAchievements === allAchievements.length;

  return {
    ...data,
    groups: {
      0: {
        completed_achievements: completedAchievements,
        groupid: 0,
        is_achievable: true,
        is_completed: isCompleted,
        time_completed: isCompleted ? mostRecentUnlock : undefined,
      },
    },
  };
}
