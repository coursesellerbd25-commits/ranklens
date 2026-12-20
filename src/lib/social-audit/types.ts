
/**
 * Shared TypeScript types for RankLens Social Presence Audit.
 *
 * This file contains data contracts only.
 * It has no browser APIs, network requests or server dependencies.
 */

/* -------------------------------------------------------------------------- */
/* Platforms                                                                  */
/* -------------------------------------------------------------------------- */

export const SOCIAL_PLATFORMS = [
  "facebook",
  "instagram",
  "linkedin",
  "youtube",
] as const;

export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

/* -------------------------------------------------------------------------- */
/* Audit statuses                                                             */
/* -------------------------------------------------------------------------- */

/**
 * verified:
 *   RankLens successfully identified the submitted profile.
 *
 * partially_accessible:
 *   Some information was retrieved, but other information was restricted.
 *
 * unavailable:
 *   The platform could not provide usable profile information.
 *
 * invalid_link:
 *   The submitted URL is invalid or doesn't identify the expected platform.
 */
export type SocialAuditStatus =
  | "verified"
  | "partially_accessible"
  | "unavailable"
  | "invalid_link";

export type SocialCheckStatus =
  | "pass"
  | "warn"
  | "fail"
  | "not_tested";

export type SocialPriority =
  | "critical"
  | "high"
  | "medium"
  | "low";

/* -------------------------------------------------------------------------- */
/* Audit input                                                                */
/* -------------------------------------------------------------------------- */

/**
 * URLs submitted by the user.
 *
 * Example:
 * {
 *   businessName: "Example Business",
 *   links: [
 *     "https://www.facebook.com/example",
 *     "https://www.instagram.com/example"
 *   ]
 * }
 */
export interface SocialAuditInput {
  links: string[];
  businessName?: string;
}

/**
 * Optional business context shared with platform auditors.
 */
export interface SocialAuditContext {
  businessName?: string;
}

/* -------------------------------------------------------------------------- */
/* Normalized social links                                                    */
/* -------------------------------------------------------------------------- */

/**
 * A URL after platform identification and normalization.
 */
export interface NormalizedSocialLink {
  platform: SocialPlatform;
  submittedUrl: string;
  url: string;
  identifier: string | null;
  username?: string | null;
}

/**
 * URL validation errors are reported separately.
 *
 * An invalid URL must not prevent other valid platform links
 * from being audited.
 */
export interface SocialLinkValidationError {
  submittedUrl: string;
  message: string;
  platform?: SocialPlatform | null;
}

export interface NormalizedSocialLinksResult {
  links: NormalizedSocialLink[];
  errors: SocialLinkValidationError[];
}

/* -------------------------------------------------------------------------- */
/* Profile information                                                        */
/* -------------------------------------------------------------------------- */

/**
 * Publicly retrievable profile information.
 *
 * Every field is optional or nullable because each platform exposes
 * different information and API permissions vary.
 */
export interface SocialProfileData {
  name: string | null;
  username: string | null;
  description: string | null;
  category: string | null;

  profileImageUrl: string | null;
  coverImageUrl: string | null;

  websiteUrl: string | null;
  email: string | null;

  followersCount: number | null;
  followingCount: number | null;
  postsCount: number | null;

  isVerified: boolean | null;
  profileUrl: string | null;
}

/* -------------------------------------------------------------------------- */
/* Public content information                                                 */
/* -------------------------------------------------------------------------- */

export interface SocialPost {
  id: string | null;
  text: string | null;
  url: string | null;
  publishedAt: string | null;
  type: string | null;

  likesCount: number | null;
  commentsCount: number | null;
  viewsCount: number | null;
}

export interface SocialContentSummary {
  postsRetrieved: number;
  recentPosts: SocialPost[];

  latestPostAt: string | null;
  oldestPostAt: string | null;

  averageLikes: number | null;
  averageComments: number | null;
  averageViews: number | null;

  /**
   * Indicates whether the platform actually provided enough
   * content data to evaluate activity.
   */
  activityEvaluable: boolean;
}

/* -------------------------------------------------------------------------- */
/* Findings                                                                   */
/* -------------------------------------------------------------------------- */

export interface SocialFinding {
  checkKey: string;
  category: string;
  label: string;

  status: SocialCheckStatus;
  priority: SocialPriority;

  weight: number;
  pointsEarned: number;

  observed: string;
  evidence: Record<string, unknown>;

  explanation: string;
  recommendation: string;

  /**
   * True when the result requires manual confirmation.
   */
  manualVerification?: boolean;
}

/* -------------------------------------------------------------------------- */
/* Scores                                                                     */
/* -------------------------------------------------------------------------- */

export interface SocialCategoryScore {
  category: string;
  earned: number;
  possible: number;
  score: number;
}

/**
 * Scores are calculated only from checks with usable evidence.
 * An unavailable platform must not receive an invented score.
 */
export interface SocialPlatformScore {
  score: number | null;
  grade: string | null;

  earned: number;
  possible: number;

  categoryScores: SocialCategoryScore[];
}

/* -------------------------------------------------------------------------- */
/* Individual platform result                                                 */
/* -------------------------------------------------------------------------- */

export interface SocialPlatformResult {
  platform: SocialPlatform;

  submittedUrl: string;
  normalizedUrl: string;
  finalUrl: string | null;

  status: SocialAuditStatus;

  /**
   * Whether the platform supplied usable profile information.
   */
  retrievalStatus:
    | "retrieved"
    | "partially_retrieved"
    | "unavailable"
    | "not_attempted";

  retrievalMethod:
    | "official_api"
    | "public_metadata"
    | "url_validation"
    | "none";

  profile: SocialProfileData | null;
  content: SocialContentSummary | null;

  findings: SocialFinding[];

  score: SocialPlatformScore;

  errorMessage: string | null;
  warnings: string[];

  retrievedAt: string | null;
  durationMs: number;
}

/* -------------------------------------------------------------------------- */
/* Unified report                                                             */
/* -------------------------------------------------------------------------- */

export interface SocialAuditReport {
  businessName?: string;

  overallScore: number | null;
  grade: string | null;

  platforms: SocialPlatformResult[];

  findings: SocialFinding[];

  platformCount: number;
  verifiedCount: number;
  partiallyAccessibleCount: number;
  unavailableCount: number;
  invalidLinkCount: number;

  testedCount: number;
  notTestedCount: number;

  criticalCount: number;
  warningCount: number;

  validationErrors: SocialLinkValidationError[];

  durationMs: number;
  generatedAt: string;

  /**
   * Explains that this report measures accessible public information,
   * not guaranteed social reach, engagement or search rankings.
   */
  disclaimer: string;

  engineVersion: string;
}

/* -------------------------------------------------------------------------- */
/* Report builder input                                                       */
/* -------------------------------------------------------------------------- */

export interface BuildSocialAuditReportInput {
  businessName?: string;

  platformResults: SocialPlatformResult[];

  validationErrors: SocialLinkValidationError[];

  durationMs: number;
}
