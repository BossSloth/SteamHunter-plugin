import { expect, test } from 'bun:test';
import { getQualifiedPlayersByAchievement } from '../frontend/utils/achievementPlayerCounts';
import { AchievementGroupData, Obtainability, SteamHuntersAchievement } from '../frontend/components/types';

function achievement(apiName: string, localPercentage: number): SteamHuntersAchievement {
  return {
    achievementId: 1,
    apiName,
    description: '',
    localPercentage,
    name: apiName,
    obtainability: Obtainability.Obtainable,
    points: 0,
    steamPercentage: 0,
    steamPoints: 0,
  };
}

function percentage(numerator: number, denominator: number): number {
  return (numerator / denominator) * 100;
}

function infer(
  achievements: readonly SteamHuntersAchievement[],
  releaseGroups: readonly AchievementGroupData[],
  baseQualifiedCount?: number,
): Map<string, number | undefined> {
  return getQualifiedPlayersByAchievement(achievements, releaseGroups, baseQualifiedCount);
}

test('returns an empty map when the base qualified count is invalid', () => {
  const rows = [achievement('base', 50)];
  const invalidCounts = [undefined, 0, -1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1];

  for (const baseQualifiedCount of invalidCounts) {
    expect(infer(rows, [], baseQualifiedCount).size).toBe(0);
  }
});

test('uses the base count for ungrouped achievements but not for ambiguous groups', () => {
  const rows = [achievement('base', 50), achievement('update', percentage(1, 40))];
  const result = infer(rows, [{ achievementApiNames: ['update'] }], 100);

  expect(result.get('base')).toBe(100);
  expect(result.get('update')).toBe(undefined);
});

test('infers a unique denominator from a single achievement', () => {
  const rows = [achievement('update', percentage(1, 60))];
  const result = infer(rows, [{ achievementApiNames: ['update'] }], 100);

  expect(result.get('update')).toBe(60);
});

test('combines achievement denominators with a least common multiple', () => {
  const rows = [achievement('first', percentage(1, 12)), achievement('second', percentage(1, 15))];
  const result = infer(rows, [{ achievementApiNames: ['first', 'second'] }], 100);

  expect(result.get('first')).toBe(60);
  expect(result.get('second')).toBe(60);
});

test('ignores zero and full percentages when an informative ratio is present', () => {
  const rows = [achievement('none', 0), achievement('all', 100), achievement('rare', percentage(1, 60))];
  const result = infer(rows, [{ achievementApiNames: ['none', 'all', 'rare'] }], 100);

  expect(result.get('none')).toBe(60);
  expect(result.get('all')).toBe(60);
  expect(result.get('rare')).toBe(60);
});

test('does not infer a count from only zero and full percentages', () => {
  const rows = [achievement('none', 0), achievement('all', 100)];
  const result = infer(rows, [{ achievementApiNames: ['none', 'all'] }], 100);

  expect(result.get('none')).toBe(undefined);
  expect(result.get('all')).toBe(undefined);
});

test('hides a group when several denominator multiples fit', () => {
  const cases: [denominator: number, baseQualifiedCount: number][] = [
    [40, 100],
    [71, 331],
    [289, 1602],
  ];

  for (const [denominator, baseQualifiedCount] of cases) {
    const rows = [achievement('update', percentage(1, denominator))];
    const result = infer(rows, [{ achievementApiNames: ['update'] }], baseQualifiedCount);

    expect(result.get('update')).toBe(undefined);
  }
});

test('uses a later exact pool to resolve an earlier ambiguous pool', () => {
  const rows = [achievement('earlier', percentage(1, 40)), achievement('later', percentage(1, 60))];
  const groups = [{ achievementApiNames: ['earlier'] }, { achievementApiNames: ['later'] }];
  const result = infer(rows, groups, 100);

  expect(result.get('earlier')).toBe(80);
  expect(result.get('later')).toBe(60);
});

test('uses an earlier exact pool to resolve a later ambiguous pool', () => {
  const rows = [achievement('earlier', percentage(1, 60)), achievement('later', percentage(1, 40))];
  const groups = [{ achievementApiNames: ['earlier'] }, { achievementApiNames: ['later'] }];
  const result = infer(rows, groups, 100);

  expect(result.get('earlier')).toBe(60);
  expect(result.get('later')).toBe(40);
});

test('propagates constraints through an uninformative middle group', () => {
  const rows = [achievement('first', percentage(1, 40)), achievement('middle', 0), achievement('last', percentage(1, 60))];
  const groups = [
    { achievementApiNames: ['first'] },
    { achievementApiNames: ['middle'] },
    { achievementApiNames: ['last'] },
  ];
  const result = infer(rows, groups, 100);

  expect(result.get('first')).toBe(80);
  expect(result.get('middle')).toBe(undefined);
  expect(result.get('last')).toBe(60);
});

test('keeps independently unique counts when release-order constraints conflict', () => {
  const rows = [achievement('earlier', percentage(1, 60)), achievement('later', percentage(1, 70))];
  const groups = [{ achievementApiNames: ['earlier'] }, { achievementApiNames: ['later'] }];
  const result = infer(rows, groups, 100);

  expect(result.get('earlier')).toBe(60);
  expect(result.get('later')).toBe(70);
});

test('ignores grouped API names that are missing from the achievement response', () => {
  const rows = [achievement('present', percentage(1, 60))];
  const result = infer(rows, [{ achievementApiNames: ['present', 'missing'] }], 100);

  expect(result.get('present')).toBe(60);
});

test('rejects invalid percentages', () => {
  for (const invalidPercentage of [Number.NaN, Number.POSITIVE_INFINITY, -0.1, 100.1]) {
    const rows = [achievement('update', invalidPercentage)];
    const result = infer(rows, [{ achievementApiNames: ['update'] }], 100);

    expect(result.get('update')).toBe(undefined);
  }
});

test('rejects inference when the player pool is too large for the API precision', () => {
  const rows = [achievement('update', percentage(1, 60))];
  const result = infer(rows, [{ achievementApiNames: ['update'] }], 2_000_000);

  expect(result.get('update')).toBe(undefined);
});

test('reproduces the Abiotic Factor release-order inference', () => {
  const scenarios: [apiName: string, numerator: number, denominator: number, expected: number][] = [
    ['community', 1763, 4482, 8964],
    ['crush-depth', 1, 8373, 8373],
    ['cult-of-canaan', 1126, 2669, 8007],
    ['christmas', 1, 7677, 7677],
    ['dark-energy', 1, 7310, 7310],
    ['cold-fusion', 1, 6214, 6214],
  ];
  const rows = scenarios.map(([apiName, numerator, denominator]) => achievement(apiName, percentage(numerator, denominator)));
  const groups = scenarios.map(([apiName]) => ({ achievementApiNames: [apiName] }));
  const result = infer(rows, groups, 9515);

  for (const [apiName, , , expected] of scenarios) {
    expect(result.get(apiName)).toBe(expected);
  }
});
