
/**
 * RankLens Social Audit Report Builder
 *
 * Responsibilities:
 * - Combine individual platform audit results.
 * - Calculate the overall social presence score.
 * - Aggregate findings and statistics.
 * - Create consistent results for failed platform audits.
 * - Generate the final report.
 */

import type {
  BuildSocialAuditReportInput,
  NormalizedSocialLink,
  SocialAuditReport,
  SocialAuditStatus,
  SocialCheckStatus,
  SocialFinding,
  SocialPlatformResult,
} from "./types";

import {
  calculateOverallSocialScore,
  calculateSocialPlatformScore,
} from "./scoring";

/* -------------------------------------------------------------------------- */
/* Constants                                                                  */
/* -------------------------------------------------------------------------- */

const ENGINE_VERSION = "1.0.0";

const REPORT_DISCLAIMER =
  "RankLens Social Presence Audit evaluates publicly accessible information and available platform data. " +
  "Some metrics may be unavailable because of platform API permissions, privacy settings, or access restrictions. " +
  "An inaccessible metric is not evidence that the information or profile does not exist. " +
  "This report does not verify account ownership, guarantee platform accuracy, or replace manual verification.";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function countFindings(
  findings: SocialFinding[],
  status: SocialCheckStatus,
): number {
  return findings.filter(
    (finding) => finding.status === status,
  ).length;
}

function countCriticalFindings(
  findings: SocialFinding[],
): number {
  return findings.filter(
    (finding) =>
      finding.priority === "critical" &&
      finding.status === "fail",
  ).length;
}

function countWarnings(
  findings: SocialFinding[],
): number {
  return findings.filter(
    (finding) =>
      finding.status === "warn" ||
      finding.status === "not_tested",
  ).length;
}

function determinePlatformStatus(
  findings: SocialFinding[],
  retrievalStatus: SocialPlatformResult["retrievalStatus"],
): SocialAuditStatus {
  if (retrievalStatus === "unavailable" ||
      retrievalStatus === "not_attempted") {
    return "unavailable";
  }

  if (findings.length === 0) {
    return "partially_accessible";
  }

  const testedFindings = findings.filter(
    (finding) => finding.status !== "not_tested",
  );

  const untestedFindings = findings.filter(
    (finding) => finding.status === "not_tested",
  );

  if (
    testedFindings.length === 0 ||
    untestedFindings.length > 0 ||
    retrievalStatus === "partially_retrieved"
  ) {
    return "partially_accessible";
  }

  return "verified";
}

function createEmptyContent(): NonNullable<
  SocialPlatformResult["content"]
> {
  return {
    postsRetrieved: 0,
    recentPosts: [],
    latestPostAt: null,
    oldestPostAt: null,
    averageLikes: null,
    averageComments: null,
    averageViews: null,
    activityEvaluable: false,
  };
}

/* -------------------------------------------------------------------------- */
/* Failed platform result                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Create a safe fallback result when an individual platform
 * audit throws an exception.
 *
 * The platform failure does not stop other platforms from
 * being audited.
 */
export function createPlatformFailureResult(
  link: NormalizedSocialLink,
  message: string,
): SocialPlatformResult {
  return {
    platform: link.platform,
    submittedUrl: link.submittedUrl,
    normalizedUrl: link.url,
    finalUrl: null,

    status: "unavailable",
    retrievalStatus: "unavailable",
    retrievalMethod: "none",

    profile: null,
    content: createEmptyContent(),

    findings: [],

    score: {
      score: null,
      grade: null,
      earned: 0,
      possible: 0,
      categoryScores: [],
    },

    errorMessage: message,
    warnings: [
      "This platform could not be audited. Its score was excluded from the overall score.",
    ],

    retrievedAt: null,
    durationMs: 0,
  };
}

/* -------------------------------------------------------------------------- */
/* Platform result normalization                                              */
/* -------------------------------------------------------------------------- */

/**
 * Normalize the platform status using the available findings
 * and retrieval information.
 *
 * Platform implementations can explicitly set a more
 * restrictive status, but should not claim full verification
 * when information remains inaccessible.
 */
function normalizePlatformResult(
  result: SocialPlatformResult,
): SocialPlatformResult {
  const status = determinePlatformStatus(
    result.findings,
    result.retrievalStatus,
  );

  const score = calculateSocialPlatformScore(
    result.findings,
  );

  return {
    ...result,
    status,
    score,
    warnings: [...new Set(result.warnings)],
  };
}

/* -------------------------------------------------------------------------- */
/* Report statistics                                                          */
/* -------------------------------------------------------------------------- */

/**
 * Calculate the report's platform and finding statistics.
 */
function calculateReportStatistics(
  platforms: SocialPlatformResult[],
  findings: SocialFinding[],
) {
  return {
    platformCount: platforms.length,

    verifiedCount: platforms.filter(
      (platform) => platform.status === "verified",
    ).length,

    partiallyAccessibleCount: platforms.filter(
      (platform) => platform.status === "partially_accessible",
    ).length,

    unavailableCount: platforms.filter(
      (platform) => platform.status === "unavailable",
    ).length,

    invalidLinkCount: platforms.filter(
      (platform) => platform.status === "invalid_link",
    ).length,

    testedCount: findings.filter(
      (finding) => finding.status !== "not_tested",
    ).length,

    notTestedCount: countFindings(
      findings,
      "not_tested",
    ),

    criticalCount: countCriticalFindings(findings),

    warningCount: countWarnings(findings),
  };
}

/* -------------------------------------------------------------------------- */
/* Main report builder                                                        */
/* -------------------------------------------------------------------------- */

/**
 * Build a complete Social Presence Audit report.
 *
 * This function is called by index.server.ts after all
 * individual platform audits have completed.
 */
export function buildSocialAuditReport(
  input: BuildSocialAuditReportInput,
): SocialAuditReport {
  const platforms = input.platformResults.map(
    normalizePlatformResult,
  );

  const findings = platforms.flatMap(
    (platform) => platform.findings,
  );

  const overallScore = calculateOverallSocialScore(
    platforms.map((platform) => platform.score),
  );

  const statistics = calculateReportStatistics(
    platforms,
    findings,
  );

  return {
    businessName: input.businessName,

    overallScore: overallScore.score,
    grade: overallScore.grade,

    platforms,
    findings,

    ...statistics,

    validationErrors: input.validationErrors,

    durationMs: input.durationMs,

    generatedAt: new Date().toISOString(),

    disclaimer: REPORT_DISCLAIMER,

    engineVersion: ENGINE_VERSION,
  };
}
