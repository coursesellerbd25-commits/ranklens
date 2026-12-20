
/**
 * Social Audit Scoring Engine
 *
 * Responsibilities:
 * - Calculate scores from platform audit findings.
 * - Calculate category-level scores.
 * - Assign performance grades.
 * - Exclude not_tested checks from score calculations.
 *
 * Important:
 * A check that could not be evaluated must not reduce the score.
 */

import type {
  SocialCategoryScore,
  SocialFinding,
  SocialPlatformScore,
} from "./types";

/* -------------------------------------------------------------------------- */
/* Configuration                                                              */
/* -------------------------------------------------------------------------- */

/**
 * Grade thresholds.
 *
 * A: Excellent
 * B: Good
 * C: Average
 * D: Needs improvement
 * F: Poor
 */

const GRADE_THRESHOLDS = [
  { min: 90, grade: "A" },
  { min: 80, grade: "B" },
  { min: 70, grade: "C" },
  { min: 60, grade: "D" },
  { min: 0, grade: "F" },
] as const;

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export interface SocialScoringOptions {
  /**
   * Optional category order.
   * Categories not listed here are appended automatically.
   */
  categoryOrder?: string[];
}

/* -------------------------------------------------------------------------- */
/* Utility functions                                                          */
/* -------------------------------------------------------------------------- */

/**
 * Clamp a number between a minimum and maximum.
 */
function clamp(
  value: number,
  min: number,
  max: number,
): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Round a number to a fixed number of decimal places.
 */
function round(
  value: number,
  decimalPlaces = 2,
): number {
  const multiplier = 10 ** decimalPlaces;

  return Math.round(value * multiplier) / multiplier;
}

/**
 * Determine whether a finding can be included in scoring.
 *
 * not_tested findings are excluded because the audit engine
 * did not have enough evidence to evaluate them.
 */
function isScorableFinding(
  finding: SocialFinding,
): boolean {
  return (
    finding.status !== "not_tested" &&
    Number.isFinite(finding.weight) &&
    finding.weight > 0
  );
}

/**
 * Return the points earned by a finding.
 *
 * Points are bounded between zero and the finding's weight.
 * This prevents malformed values from inflating scores.
 */
function getEarnedPoints(
  finding: SocialFinding,
): number {
  return clamp(
    Number.isFinite(finding.pointsEarned)
      ? finding.pointsEarned
      : 0,
    0,
    finding.weight,
  );
}

/**
 * Determine the grade for a numeric score.
 */
export function getSocialGrade(
  score: number | null,
): string | null {
  if (
    score === null ||
    !Number.isFinite(score)
  ) {
    return null;
  }

  const normalizedScore = clamp(score, 0, 100);

  const matchedGrade = GRADE_THRESHOLDS.find(
    (threshold) => normalizedScore >= threshold.min,
  );

  return matchedGrade?.grade ?? "F";
}

/* -------------------------------------------------------------------------- */
/* Category scoring                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Calculate a score for each finding category.
 *
 * Formula:
 *
 * Category score =
 * (Total earned points / Total possible points) * 100
 *
 * not_tested findings are excluded.
 */
export function calculateSocialCategoryScores(
  findings: SocialFinding[],
  options: SocialScoringOptions = {},
): SocialCategoryScore[] {
  const categoryTotals = new Map<
    string,
    { earned: number; possible: number }
  >();

  for (const finding of findings) {
    if (!isScorableFinding(finding)) {
      continue;
    }

    const category = finding.category.trim() || "General";

    const current = categoryTotals.get(category) ?? {
      earned: 0,
      possible: 0,
    };

    current.earned += getEarnedPoints(finding);
    current.possible += finding.weight;

    categoryTotals.set(category, current);
  }

  const categories = [...categoryTotals.entries()].map(
    ([category, totals]) => ({
      category,
      earned: round(totals.earned),
      possible: round(totals.possible),
      score: round(
        totals.possible > 0
          ? (totals.earned / totals.possible) * 100
          : 0,
      ),
    }),
  );

  // Respect the requested category ordering when provided.
  if (options.categoryOrder?.length) {
    const order = new Map(
      options.categoryOrder.map((category, index) => [
        category,
        index,
      ]),
    );

    categories.sort((a, b) => {
      const aIndex = order.get(a.category) ?? Number.MAX_SAFE_INTEGER;
      const bIndex = order.get(b.category) ?? Number.MAX_SAFE_INTEGER;

      if (aIndex !== bIndex) {
        return aIndex - bIndex;
      }

      return a.category.localeCompare(b.category);
    });
  } else {
    categories.sort((a, b) =>
      a.category.localeCompare(b.category),
    );
  }

  return categories;
}

/* -------------------------------------------------------------------------- */
/* Platform scoring                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Calculate the complete score for one social platform.
 *
 * The result contains:
 * - Overall platform score.
 * - Letter grade.
 * - Total earned points.
 * - Total possible points.
 * - Category scores.
 *
 * If no checks could be evaluated, score and grade are null.
 */
export function calculateSocialPlatformScore(
  findings: SocialFinding[],
  options: SocialScoringOptions = {},
): SocialPlatformScore {
  const scorableFindings = findings.filter(
    isScorableFinding,
  );

  const earned = round(
    scorableFindings.reduce(
      (total, finding) =>
        total + getEarnedPoints(finding),
      0,
    ),
  );

  const possible = round(
    scorableFindings.reduce(
      (total, finding) =>
        total + finding.weight,
      0,
    ),
  );

  const score =
    possible > 0
      ? round((earned / possible) * 100)
      : null;

  return {
    score,
    grade: getSocialGrade(score),
    earned,
    possible,
    categoryScores: calculateSocialCategoryScores(
      findings,
      options,
    ),
  };
}

/* -------------------------------------------------------------------------- */
/* Finding helpers                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Convert a pass/warn/fail status into earned points.
 *
 * Suggested default scoring:
 *
 * pass       = 100% of available points
 * warn       = 50% of available points
 * fail       = 0% of available points
 * not_tested = excluded from scoring
 *
 * Individual platform auditors may override these points
 * when they have a more specific scoring rule.
 */
export function calculateFindingPoints(
  status: SocialFinding["status"],
  weight: number,
): number {
  if (
    !Number.isFinite(weight) ||
    weight <= 0
  ) {
    return 0;
  }

  switch (status) {
    case "pass":
      return weight;

    case "warn":
      return round(weight * 0.5);

    case "fail":
      return 0;

    case "not_tested":
      return 0;

    default:
      return 0;
  }
}

/**
 * Create a finding with points automatically assigned.
 *
 * Useful inside platform-specific audit modules.
 */
export function createScoredSocialFinding(
  finding: Omit<SocialFinding, "pointsEarned">,
): SocialFinding {
  return {
    ...finding,
    pointsEarned: calculateFindingPoints(
      finding.status,
      finding.weight,
    ),
  };
}

/**
 * Recalculate points for an existing collection of findings.
 *
 * This preserves each finding's other properties.
 */
export function recalculateSocialFindings(
  findings: SocialFinding[],
): SocialFinding[] {
  return findings.map((finding) => ({
    ...finding,
    pointsEarned: calculateFindingPoints(
      finding.status,
      finding.weight,
    ),
  }));
}

/* -------------------------------------------------------------------------- */
/* Overall scoring                                                            */
/* -------------------------------------------------------------------------- */

/**
 * Calculate a combined score from multiple platform scores.
 *
 * This uses weighted aggregation based on each platform's
 * evaluated possible points, rather than averaging platform
 * percentages equally.
 *
 * Platforms without evaluable checks are excluded.
 */
export function calculateOverallSocialScore(
  platformScores: SocialPlatformScore[],
): {
  score: number | null;
  grade: string | null;
  earned: number;
  possible: number;
} {
  const evaluatedScores = platformScores.filter(
    (platform) =>
      platform.possible > 0 &&
      Number.isFinite(platform.earned) &&
      Number.isFinite(platform.possible),
  );

  const earned = round(
    evaluatedScores.reduce(
      (total, platform) => total + platform.earned,
      0,
    ),
  );

  const possible = round(
    evaluatedScores.reduce(
      (total, platform) => total + platform.possible,
      0,
    ),
  );

  const score =
    possible > 0
      ? round((earned / possible) * 100)
      : null;

  return {
    score,
    grade: getSocialGrade(score),
    earned,
    possible,
  };
}
