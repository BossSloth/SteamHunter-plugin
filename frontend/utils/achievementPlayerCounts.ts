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

function inferGroupQualifiedCount(percentages: readonly number[], maxPlayers: number): number | undefined {
  // Distinct fractions with denominators up to maxPlayers must be distinguishable at API precision.
  if (2 * ratioTolerance * maxPlayers ** 2 >= 1) return undefined;

  let commonDenominator = 1;
  let informativeRatios = 0;
  for (const percentage of percentages) {
    const denominator = getRatioDenominator(percentage, maxPlayers);
    if (denominator === undefined) return undefined;
    if (denominator === 1) continue;

    informativeRatios++;
    commonDenominator = (commonDenominator / greatestCommonDivisor(commonDenominator, denominator)) * denominator;
    if (commonDenominator > maxPlayers) return undefined;
  }

  // Any multiple also fits the ratios. Use the count only if no other multiple fits in the base-game pool.
  return informativeRatios >= 2 && commonDenominator > maxPlayers / 2 ? commonDenominator : undefined;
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

  for (const { achievementApiNames } of releaseGroups) {
    const percentages = achievementApiNames.map((name) => percentagesByName.get(name)).filter((p) => p !== undefined);
    const qualifiedCount = inferGroupQualifiedCount(percentages, baseQualifiedCount);
    for (const name of achievementApiNames) {
      qualifiedByName.set(name, qualifiedCount);
    }
  }

  return qualifiedByName;
}
