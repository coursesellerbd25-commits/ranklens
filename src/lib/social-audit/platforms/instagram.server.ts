
/**
 * RankLens Instagram Audit
 *
 * Uses Meta Graph API Business Discovery.
 *
 * Supported targets:
 * - Public Instagram Business accounts
 * - Public Instagram Creator accounts
 *
 * Requirements:
 * - INSTAGRAM_ACCESS_TOKEN
 * - INSTAGRAM_BUSINESS_ACCOUNT_ID
 *
 * Server-side only.
 */

import type {
  NormalizedSocialLink,
  SocialAuditContext,
  SocialFinding,
  SocialPlatformResult,
  SocialProfileData,
  SocialPost,
  SocialContentSummary,
} from "../types";

import {
  calculateSocialPlatformScore,
  createScoredSocialFinding,
} from "../scoring";

/* -------------------------------------------------------------------------- */
/* Configuration                                                              */
/* -------------------------------------------------------------------------- */

const DEFAULT_GRAPH_API_VERSION = "v27.0";
const REQUEST_TIMEOUT_MS = 12_000;
const RECENT_POST_LIMIT = 6;

function getGraphApiVersion(): string {
  const version =
    process.env.META_GRAPH_API_VERSION?.trim() ||
    DEFAULT_GRAPH_API_VERSION;

  if (!/^v\d+\.\d+$/.test(version)) {
    throw new Error("META_GRAPH_API_VERSION has an invalid format.");
  }

  return version;
}

function getInstagramConfiguration() {
  const accessToken =
    process.env.INSTAGRAM_ACCESS_TOKEN?.trim() ||
    process.env.META_ACCESS_TOKEN?.trim();

  const instagramAccountId =
    process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID?.trim();

  if (!accessToken) {
    throw new Error(
      "Instagram audit is not configured. Add INSTAGRAM_ACCESS_TOKEN to your server environment.",
    );
  }

  if (
    !instagramAccountId ||
    !/^\d+$/.test(instagramAccountId)
  ) {
    throw new Error(
      "Instagram audit requires a valid INSTAGRAM_BUSINESS_ACCOUNT_ID.",
    );
  }

  return {
    accessToken,
    instagramAccountId,
    apiVersion: getGraphApiVersion(),
  };
}

/* -------------------------------------------------------------------------- */
/* API response types                                                          */
/* -------------------------------------------------------------------------- */

interface InstagramMedia {
  id?: string;
  caption?: string;
  media_type?: string;
  permalink?: string;
  timestamp?: string;
  like_count?: number;
  comments_count?: number;
}

interface InstagramBusinessDiscovery {
  id?: string;
  username?: string;
  name?: string;
  biography?: string;
  website?: string;
  followers_count?: number;
  follows_count?: number;
  media_count?: number;
  profile_picture_url?: string;
  media?: {
    data?: InstagramMedia[];
  };
}

interface InstagramApiResponse {
  business_discovery?: InstagramBusinessDiscovery;
}

interface InstagramApiErrorResponse {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
  };
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function cleanString(
  value: unknown,
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const cleaned = value.trim();

  return cleaned.length > 0 ? cleaned : null;
}

function cleanCount(
  value: unknown,
): number | null {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < 0
  ) {
    return null;
  }

  return Math.floor(value);
}

function cleanImageUrl(
  value: string | null,
): string | null {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);

    if (url.protocol !== "https:") {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}

function cleanWebsiteUrl(
  value: string | null,
): string | null {
  if (!value) {
    return null;
  }

  try {
    const candidate = /^https?:\/\//i.test(value)
      ? value
      : `https://${value}`;

    const url = new URL(candidate);

    if (
      !["https:", "http:"].includes(url.protocol) ||
      !url.hostname.includes(".") ||
      url.username ||
      url.password
    ) {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}

function getInstagramErrorMessage(
  error: InstagramApiErrorResponse["error"],
): string {
  if (!error) {
    return "Instagram Graph API returned an unexpected response.";
  }

  switch (error.code) {
    case 190:
      return "The Instagram access token is invalid or expired.";

    case 10:
    case 200:
      return "Instagram denied access. Check your Meta app permissions and connected Instagram professional account.";

    case 100:
      return "Instagram could not find this account or one of the requested fields is unavailable.";

    case 4:
    case 17:
    case 32:
      return "Instagram API rate limit reached. Try again later.";

    default:
      return error.message ||
        "Instagram Graph API request failed.";
  }
}

/* -------------------------------------------------------------------------- */
/* Graph API request                                                           */
/* -------------------------------------------------------------------------- */

async function fetchBusinessDiscovery(
  username: string,
  fields: string,
): Promise<InstagramBusinessDiscovery> {
  const {
    accessToken,
    instagramAccountId,
    apiVersion,
  } = getInstagramConfiguration();

  // Never allow arbitrary input inside the Graph API field expression.
  if (!/^[a-zA-Z0-9._]+$/.test(username)) {
    throw new Error("Invalid Instagram username.");
  }

  const endpoint = new URL(
    `https://graph.facebook.com/${apiVersion}/${instagramAccountId}`,
  );

  const discoveryFields =
    `business_discovery.username(${username}){${fields}}`;

  endpoint.searchParams.set(
    "fields",
    discoveryFields,
  );

  let response: Response;

  try {
    response = await fetch(endpoint.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.name === "TimeoutError"
    ) {
      throw new Error("Instagram API request timed out.");
    }

    throw new Error(
      "Could not connect to Instagram Graph API.",
    );
  }

  let data:
    | InstagramApiResponse
    | InstagramApiErrorResponse;

  try {
    data = await response.json() as
      | InstagramApiResponse
      | InstagramApiErrorResponse;
  } catch {
    throw new Error(
      "Instagram Graph API returned an invalid response.",
    );
  }

  if (!response.ok || "error" in data) {
    throw new Error(
      getInstagramErrorMessage(
        "error" in data ? data.error : undefined,
      ),
    );
  }

  const profile = (
    data as InstagramApiResponse
  ).business_discovery;

  if (!profile?.id || !profile.username) {
    throw new Error(
      "Instagram returned no accessible Business Discovery profile.",
    );
  }

  return profile;
}

/* -------------------------------------------------------------------------- */
/* Profile normalization                                                      */
/* -------------------------------------------------------------------------- */

function normalizeInstagramProfile(
  data: InstagramBusinessDiscovery,
): SocialProfileData {
  return {
    name: cleanString(data.name),

    username: cleanString(data.username),

    description: cleanString(data.biography),

    category: null,

    profileImageUrl: cleanImageUrl(
      cleanString(data.profile_picture_url),
    ),

    coverImageUrl: null,

    websiteUrl: cleanWebsiteUrl(
      cleanString(data.website),
    ),

    email: null,

    followersCount: cleanCount(
      data.followers_count,
    ),

    followingCount: cleanCount(
      data.follows_count,
    ),

    postsCount: cleanCount(
      data.media_count,
    ),

    isVerified: null,

    profileUrl: data.username
      ? `https://www.instagram.com/${encodeURIComponent(data.username)}/`
      : null,
  };
}

/* -------------------------------------------------------------------------- */
/* Recent content normalization                                               */
/* -------------------------------------------------------------------------- */

function normalizeInstagramPost(
  media: InstagramMedia,
): SocialPost {
  return {
    id: cleanString(media.id),

    text: cleanString(media.caption),

    url: cleanString(media.permalink),

    publishedAt: cleanString(media.timestamp),

    type: cleanString(media.media_type),

    likesCount: cleanCount(media.like_count),

    commentsCount: cleanCount(media.comments_count),

    // Business Discovery does not provide a general video view count here.
    viewsCount: null,
  };
}

function calculateAverage(
  values: Array<number | null>,
): number | null {
  const available = values.filter(
    (value): value is number =>
      value !== null && Number.isFinite(value),
  );

  if (available.length === 0) {
    return null;
  }

  const total = available.reduce(
    (sum, value) => sum + value,
    0,
  );

  return Math.round(
    (total / available.length) * 100,
  ) / 100;
}

function buildInstagramContentSummary(
  media: InstagramMedia[],
): SocialContentSummary {
  const recentPosts = media.map(
    normalizeInstagramPost,
  );

  const validDates = recentPosts
    .map((post) => post.publishedAt)
    .filter((date): date is string => {
      return (
        date !== null &&
        Number.isFinite(Date.parse(date))
      );
    })
    .sort(
      (a, b) =>
        Date.parse(a) - Date.parse(b),
    );

  return {
    postsRetrieved: recentPosts.length,

    recentPosts,

    latestPostAt:
      validDates[validDates.length - 1] ?? null,

    oldestPostAt:
      validDates[0] ?? null,

    averageLikes: calculateAverage(
      recentPosts.map((post) => post.likesCount),
    ),

    averageComments: calculateAverage(
      recentPosts.map((post) => post.commentsCount),
    ),

    averageViews: null,

    activityEvaluable: validDates.length > 0,
  };
}

/* -------------------------------------------------------------------------- */
/* Findings                                                                    */
/* -------------------------------------------------------------------------- */

function buildInstagramFindings(
  profile: SocialProfileData,
  content: SocialContentSummary | null,
): SocialFinding[] {
  const findings: SocialFinding[] = [];

  findings.push(
    createScoredSocialFinding({
      checkKey: "instagram_profile_accessible",
      category: "Profile Accessibility",
      label: "Instagram profile accessible",
      status: "pass",
      priority: "critical",
      weight: 15,
      observed: "Instagram Business Discovery returned profile information.",
      evidence: {
        username: profile.username,
        profileUrl: profile.profileUrl,
      },
      explanation:
        "The submitted Instagram professional account was successfully retrieved through Meta Business Discovery.",
      recommendation:
        "Keep the profile public and maintain accurate business information.",
    }),
  );

  findings.push(
    createScoredSocialFinding({
      checkKey: "instagram_profile_name",
      category: "Profile Quality",
      label: "Display name",
      status: profile.name ? "pass" : "warn",
      priority: "medium",
      weight: 10,
      observed: profile.name
        ? `Display name: ${profile.name}`
        : "No display name was returned.",
      evidence: {
        name: profile.name,
      },
      explanation: profile.name
        ? "The Instagram profile has a display name."
        : "A display name could not be confirmed.",
      recommendation:
        "Use a recognizable business or brand name.",
    }),
  );

  findings.push(
    createScoredSocialFinding({
      checkKey: "instagram_biography",
      category: "Profile Quality",
      label: "Business biography",
      status: profile.description ? "pass" : "warn",
      priority: "high",
      weight: 10,
      observed: profile.description
        ? profile.description
        : "No biography was returned.",
      evidence: {
        biography: profile.description,
      },
      explanation: profile.description
        ? "The Instagram biography is available."
        : "The biography appears to be missing or unavailable.",
      recommendation:
        "Write a concise biography explaining the business and its main offering.",
    }),
  );

  findings.push(
    createScoredSocialFinding({
      checkKey: "instagram_website",
      category: "Business Information",
      label: "Website link",
      status: profile.websiteUrl ? "pass" : "warn",
      priority: "high",
      weight: 10,
      observed: profile.websiteUrl
        ? `Website: ${profile.websiteUrl}`
        : "No website link was returned.",
      evidence: {
        websiteUrl: profile.websiteUrl,
      },
      explanation: profile.websiteUrl
        ? "An external business website is linked."
        : "No usable website URL was returned.",
      recommendation:
        "Add the official business website to the Instagram profile.",
    }),
  );

  findings.push(
    createScoredSocialFinding({
      checkKey: "instagram_profile_image",
      category: "Visual Branding",
      label: "Profile image",
      status: profile.profileImageUrl ? "pass" : "warn",
      priority: "medium",
      weight: 10,
      observed: profile.profileImageUrl
        ? "A profile image is available."
        : "No usable profile image was returned.",
      evidence: {
        profileImageUrl: profile.profileImageUrl,
      },
      explanation: profile.profileImageUrl
        ? "The profile has an available image."
        : "A profile image could not be confirmed.",
      recommendation:
        "Use a clear and recognizable brand logo or profile image.",
    }),
  );

  // Followers.
  findings.push(
    createScoredSocialFinding({
      checkKey: "instagram_followers",
      category: "Audience",
      label: "Follower count",
      status: profile.followersCount !== null
        ? "pass"
        : "not_tested",
      priority: "medium",
      weight: 10,
      observed: profile.followersCount !== null
        ? `${profile.followersCount.toLocaleString()} followers`
        : "Follower count was not available.",
      evidence: {
        followersCount: profile.followersCount,
      },
      explanation:
        "Follower count provides a basic indication of audience size.",
      recommendation:
        "Monitor follower growth over time instead of judging performance from a single snapshot.",
    }),
  );

  // Published media count.
  findings.push(
    createScoredSocialFinding({
      checkKey: "instagram_media_count",
      category: "Content Activity",
      label: "Published content count",
      status: profile.postsCount !== null
        ? "pass"
        : "not_tested",
      priority: "medium",
      weight: 10,
      observed: profile.postsCount !== null
        ? `${profile.postsCount.toLocaleString()} published media items`
        : "Published media count was not available.",
      evidence: {
        mediaCount: profile.postsCount,
      },
      explanation:
        "The published media count provides a basic indication of profile content volume.",
      recommendation:
        "Maintain a consistent publishing strategy that fits your audience.",
    }),
  );

  // Recent content.
  findings.push(
    createScoredSocialFinding({
      checkKey: "instagram_recent_posts",
      category: "Content Activity",
      label: "Recent posts",
      status:
        content?.activityEvaluable
          ? "pass"
          : "not_tested",
      priority: "high",
      weight: 15,
      observed: content
        ? `${content.postsRetrieved} recent media items retrieved.`
        : "Recent media could not be retrieved.",
      evidence: {
        postsRetrieved: content?.postsRetrieved ?? null,
        latestPostAt: content?.latestPostAt ?? null,
      },
      explanation:
        "Recent post timestamps help evaluate whether the profile is actively publishing content.",
      recommendation:
        "Publish useful content consistently and avoid long periods of inactivity.",
    }),
  );

  return findings;
}

/* -------------------------------------------------------------------------- */
/* Empty content                                                              */
/* -------------------------------------------------------------------------- */

function createEmptyContent(): SocialContentSummary {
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
/* Main Instagram audit                                                       */
/* -------------------------------------------------------------------------- */

export async function auditInstagram(
  link: NormalizedSocialLink,
  _context: SocialAuditContext,
): Promise<SocialPlatformResult> {
  const startedAt = Date.now();

  if (link.platform !== "instagram") {
    throw new Error(
      "Invalid platform passed to Instagram auditor.",
    );
  }

  const username = link.username ?? link.identifier;

  if (!username) {
    throw new Error(
      "Instagram username could not be identified.",
    );
  }

  // Request core profile information first.
  const discovery = await fetchBusinessDiscovery(
    username,
    [
      "id",
      "username",
      "name",
      "biography",
      "website",
      "followers_count",
      "follows_count",
      "media_count",
      "profile_picture_url",
    ].join(","),
  );

  const profile = normalizeInstagramProfile(
    discovery,
  );

  // Retrieve recent media separately.
  // If this request fails, retain the profile audit.
  let content: SocialContentSummary | null = null;
  let retrievalStatus:
    SocialPlatformResult["retrievalStatus"] = "retrieved";

  const warnings: string[] = [];

  try {
    const mediaDiscovery = await fetchBusinessDiscovery(
      username,
      `media.limit(${RECENT_POST_LIMIT}){id,caption,media_type,permalink,timestamp,like_count,comments_count}`,
    );

    content = buildInstagramContentSummary(
      mediaDiscovery.media?.data ?? [],
    );
  } catch (error) {
    retrievalStatus = "partially_retrieved";

    warnings.push(
      error instanceof Error
        ? `Profile retrieved, but recent Instagram media could not be retrieved: ${error.message}`
        : "Profile retrieved, but recent Instagram media could not be retrieved.",
    );
  }

  if (profile.followersCount === null) {
    warnings.push(
      "Follower count was not returned by the API.",
    );
  }

  warnings.push(
    "Business Discovery supports eligible public Business and Creator accounts, not every Instagram profile.",
  );

  warnings.push(
    "This audit does not verify account ownership or measure private account insights.",
  );

  const findings = buildInstagramFindings(
    profile,
    content,
  );

  const score = calculateSocialPlatformScore(
    findings,
  );

  const hasUntestedChecks = findings.some(
    (finding) => finding.status === "not_tested",
  );

  return {
    platform: "instagram",

    submittedUrl: link.submittedUrl,

    normalizedUrl: link.url,

    finalUrl: profile.profileUrl,

    status:
      retrievalStatus === "partially_retrieved" ||
      hasUntestedChecks
        ? "partially_accessible"
        : "verified",

    retrievalStatus,

    retrievalMethod: "official_api",

    profile,

    content: content ?? createEmptyContent(),

    findings,

    score,

    errorMessage: null,

    warnings,

    retrievedAt: new Date().toISOString(),

    durationMs: Date.now() - startedAt,
  };
}
