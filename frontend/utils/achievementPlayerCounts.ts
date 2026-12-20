import { AchievementGroupData, ApiName, SteamHuntersAchievement } from '../components/types';

const ratioTolerance = 4 * Number.EPSILON;

function getRatioDenominator(percentage: number, maxPlayers: number): number | undefined {
  const ratio = percentage / 100;
  if (!Number.isFinite(ratio) || ratio < 0 || ratio > 1) return undefined;

  // Continued fractions recover the reduced denominator without scanning every possible player count.
  let remainder = ratio;
  let denominator = 0;
  let previous = 1;
  while (Number.isFinite(remainder)) {
    const whole = Math.floor(remainder);
    const next = whole * denominator + previous;
    if (next > maxPlayers) return undefined;
    if (Math.abs(ratio - Math.round(ratio * next) / next) <= ratioTolerance) return next;
    previous = denominator;
    denominator = next;
    remainder = 1 / (remainder - whole);
  }

  return undefined;
}

function greatestCommonDivisor(a: number, b: number): number {
  while (b !== 0) {
    const remainder = a % b;
    a = b;
    b = remainder;
  }

  return a;
}

interface QualifiedCountRange {
  denominator: number;
  groupIndex: number;
  lower: number;
  upper: number;
}

function getGroupDenominator(percentages: readonly number[], maxPlayers: number): number | undefined {
  // Distinct fractions with denominators up to maxPlayers must be distinguishable at API precision.
  if (2 * ratioTolerance * maxPlayers ** 2 >= 1) return undefined;

  let commonDenominator = 1;
  for (const percentage of percentages) {
    const denominator = getRatioDenominator(percentage, maxPlayers);
    if (denominator === undefined) return undefined;
    if (denominator === 1) continue;

    commonDenominator = (commonDenominator / greatestCommonDivisor(commonDenominator, denominator)) * denominator;
    if (commonDenominator > maxPlayers) return undefined;
  }

  return commonDenominator;
}

function alignLower(lower: number, denominator: number): number {
  return Math.ceil(lower / denominator) * denominator;
}

function alignUpper(upper: number, denominator: number): number {
  return Math.floor(upper / denominator) * denominator;
}

function getDirectQualifiedCounts(
  ranges: readonly QualifiedCountRange[],
  groupCount: number,
  maxPlayers: number,
): (number | undefined)[] {
  const qualifiedCounts: (number | undefined)[] = Array.from({ length: groupCount });
  for (const { denominator, groupIndex } of ranges) {
    if (denominator * 2 > maxPlayers) qualifiedCounts[groupIndex] = denominator;
  }

  return qualifiedCounts;
}

function propagateQualifiedCountRanges(ranges: QualifiedCountRange[]): boolean {
  let changed = true;
  while (changed) {
    changed = false;

    for (const range of ranges) {
      const lower = alignLower(range.lower, range.denominator);
      const upper = alignUpper(range.upper, range.denominator);
      if (lower > upper) {
        return false;
      }
      if (lower !== range.lower || upper !== range.upper) {
        range.lower = lower;
        range.upper = upper;
        changed = true;
      }
    }

    for (let index = 1; index < ranges.length; index++) {
      const current = ranges[index];
      const previous = ranges[index - 1];
      if (current === undefined || previous === undefined) continue;

      const upper = Math.min(current.upper, previous.upper);
      if (upper !== current.upper) {
        current.upper = upper;
        changed = true;
      }
    }

    for (let index = ranges.length - 2; index >= 0; index--) {
      const current = ranges[index];
      const next = ranges[index + 1];
      if (current === undefined || next === undefined) continue;

      const lower = Math.max(current.lower, next.lower);
      if (lower !== current.lower) {
        current.lower = lower;
        changed = true;
      }
    }
  }

  return true;
}

function inferGroupQualifiedCounts(allPercentages: readonly (readonly number[])[], maxPlayers: number): (number | undefined)[] {
  const ranges: QualifiedCountRange[] = [];
  for (const [groupIndex, percentages] of allPercentages.entries()) {
    const denominator = getGroupDenominator(percentages, maxPlayers);
    if (denominator !== undefined) ranges.push({ denominator, groupIndex, lower: 1, upper: maxPlayers });
  }

  if (!propagateQualifiedCountRanges(ranges)) return getDirectQualifiedCounts(ranges, allPercentages.length, maxPlayers);

  const qualifiedCounts: (number | undefined)[] = Array.from({ length: allPercentages.length });
  for (const { groupIndex, lower, upper } of ranges) {
    if (lower === upper) qualifiedCounts[groupIndex] = lower;
  }

  return qualifiedCounts;
}

export function getQualifiedPlayersByAchievement(
  achievements: readonly SteamHuntersAchievement[],
  releaseGroups: readonly AchievementGroupData[],
  baseQualifiedCount?: number,
): Map<ApiName, number | undefined> {
  if (baseQualifiedCount === undefined || !Number.isSafeInteger(baseQualifiedCount) || baseQualifiedCount < 1) {
    return new Map();
  }

  const percentagesByName = new Map(
    achievements.map((achievement) => [achievement.apiName, achievement.localPercentage]),
  );
  const qualifiedByName = new Map<ApiName, number | undefined>(
    achievements.map(({ apiName }) => [apiName, baseQualifiedCount]),
  );

  const groupPercentages = releaseGroups.map(({ achievementApiNames }) =>
    achievementApiNames.map((name) => percentagesByName.get(name)).filter((p) => p !== undefined),
  );
  const qualifiedCounts = inferGroupQualifiedCounts(groupPercentages, baseQualifiedCount);

  for (const [index, { achievementApiNames }] of releaseGroups.entries()) {
    for (const name of achievementApiNames) {
      qualifiedByName.set(name, qualifiedCounts[index]);
    }
  }

  return qualifiedByName;
}
