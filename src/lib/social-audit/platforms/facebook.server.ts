
/**
 * RankLens Facebook Page Audit
 *
 * Uses Meta Graph API to retrieve Facebook Page information.
 *
 * This module:
 * - Resolves a submitted Page username or ID.
 * - Retrieves accessible Page metadata.
 * - Evaluates profile completeness.
 * - Produces structured audit findings.
 *
 * Server-side only. Never import this module into browser code.
 */

import type {
  NormalizedSocialLink,
  SocialAuditContext,
  SocialFinding,
  SocialPlatformResult,
  SocialProfileData,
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

function getGraphApiVersion(): string {
  const version =
    process.env.META_GRAPH_API_VERSION?.trim() ||
    DEFAULT_GRAPH_API_VERSION;

  if (!/^v\d+\.\d+$/.test(version)) {
    throw new Error("META_GRAPH_API_VERSION has an invalid format.");
  }

  return version;
}

function getAccessToken(): string {
  const token =
    process.env.FACEBOOK_ACCESS_TOKEN?.trim() ||
    process.env.META_ACCESS_TOKEN?.trim();

  if (!token) {
    throw new Error(
      "Facebook audit is not configured. Add FACEBOOK_ACCESS_TOKEN to your server environment.",
    );
  }

  return token;
}

/* -------------------------------------------------------------------------- */
/* API response types                                                          */
/* -------------------------------------------------------------------------- */

interface FacebookPicture {
  data?: {
    url?: string;
    is_silhouette?: boolean;
  };
}

interface FacebookCover {
  source?: string;
}

interface FacebookPageResponse {
  id?: string;
  name?: string;
  about?: string;
  category?: string;
  website?: string;
  link?: string;
  fan_count?: number;
  followers_count?: number;
  picture?: FacebookPicture;
  cover?: FacebookCover;
}

interface FacebookApiError {
  message?: string;
  type?: string;
  code?: number;
  error_subcode?: number;
}

interface FacebookApiErrorResponse {
  error?: FacebookApiError;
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

function getFacebookProfileImage(
  picture?: FacebookPicture,
): string | null {
  if (picture?.data?.is_silhouette) {
    return null;
  }

  return cleanString(picture?.data?.url);
}

function getFacebookCoverImage(
  cover?: FacebookCover,
): string | null {
  return cleanString(cover?.source);
}

function getFacebookErrorMessage(
  error: FacebookApiError | undefined,
): string {
  if (!error) {
    return "Facebook Graph API returned an unexpected response.";
  }

  // Avoid returning raw tokens or request URLs in error messages.
  switch (error.code) {
    case 190:
      return "The Facebook access token is invalid or expired.";

    case 10:
    case 200:
      return "Facebook denied access to this Page. Check your Meta app permissions and Page access.";

    case 100:
      return "Facebook could not find the requested Page or one or more requested fields are unavailable.";

    case 4:
    case 17:
    case 32:
      return "Facebook API rate limit reached. Try again later.";

    default:
      return "Facebook Graph API request failed. Check Meta app access and permissions.";
  }
}

function isValidExternalImageUrl(
  value: string | null,
): string | null {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value);

    if (
      url.protocol !== "https:" &&
      url.protocol !== "http:"
    ) {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}

function isValidWebsiteUrl(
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
      url.protocol !== "https:" &&
      url.protocol !== "http:"
    ) {
      return null;
    }

    if (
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

/* -------------------------------------------------------------------------- */
/* Meta Graph API                                                             */
/* -------------------------------------------------------------------------- */

async function fetchFacebookPage(
  identifier: string,
): Promise<FacebookPageResponse> {
  const accessToken = getAccessToken();
  const apiVersion = getGraphApiVersion();

  const endpoint = new URL(
    `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(identifier)}`,
  );

  endpoint.searchParams.set(
    "fields",
    [
      "id",
      "name",
      "about",
      "category",
      "website",
      "link",
      "fan_count",
      "picture",
      "cover",
    ].join(","),
  );

  endpoint.searchParams.set(
    "access_token",
    accessToken,
  );

  let response: Response;

  try {
    response = await fetch(endpoint.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.name === "TimeoutError"
    ) {
      throw new Error("Facebook API request timed out.");
    }

    throw new Error(
      "Could not connect to Facebook Graph API.",
    );
  }

  let data:
    | FacebookPageResponse
    | FacebookApiErrorResponse;

  try {
    data = await response.json() as
      | FacebookPageResponse
      | FacebookApiErrorResponse;
  } catch {
    throw new Error(
      "Facebook Graph API returned an invalid response.",
    );
  }

  if (!response.ok || "error" in data) {
    const apiError =
      "error" in data ? data.error : undefined;

    throw new Error(
      getFacebookErrorMessage(apiError),
    );
  }

  const page = data as FacebookPageResponse;

  if (!page.id || !page.name) {
    throw new Error(
      "Facebook returned incomplete Page information.",
    );
  }

  return page;
}

/* -------------------------------------------------------------------------- */
/* Profile normalization                                                      */
/* -------------------------------------------------------------------------- */

function normalizeFacebookProfile(
  page: FacebookPageResponse,
  link: NormalizedSocialLink,
): SocialProfileData {
  const username = link.username;

  return {
    name: cleanString(page.name),

    username,

    description: cleanString(page.about),

    category: cleanString(page.category),

    profileImageUrl: isValidExternalImageUrl(
      getFacebookProfileImage(page.picture),
    ),

    coverImageUrl: isValidExternalImageUrl(
      getFacebookCoverImage(page.cover),
    ),

    websiteUrl: isValidWebsiteUrl(
      cleanString(page.website),
    ),

    email: null,

    followersCount: cleanCount(
      page.followers_count,
    ),

    followingCount: null,

    postsCount: null,

    isVerified: null,

    profileUrl: cleanString(page.link) ||
      link.url,
  };
}

/* -------------------------------------------------------------------------- */
/* Audit findings                                                             */
/* -------------------------------------------------------------------------- */

function buildFacebookFindings(
  profile: SocialProfileData,
): SocialFinding[] {
  const findings: SocialFinding[] = [];

  // 1. Page accessibility.
  findings.push(
    createScoredSocialFinding({
      checkKey: "facebook_page_accessible",
      category: "Profile Accessibility",
      label: "Facebook Page accessible",
      status: "pass",
      priority: "critical",
      weight: 15,
      observed: "Facebook Page information was retrieved successfully.",
      evidence: {
        pageName: profile.name,
        profileUrl: profile.profileUrl,
      },
      explanation:
        "RankLens successfully retrieved information about this Facebook Page through Meta Graph API.",
      recommendation:
        "Keep the Page public and maintain accurate business information.",
    }),
  );

  // 2. Page name.
  findings.push(
    createScoredSocialFinding({
      checkKey: "facebook_page_name",
      category: "Profile Quality",
      label: "Page name",
      status: profile.name ? "pass" : "fail",
      priority: "high",
      weight: 10,
      observed: profile.name
        ? `Page name: ${profile.name}`
        : "No Page name was returned.",
      evidence: {
        name: profile.name,
      },
      explanation: profile.name
        ? "The Facebook Page has a readable name."
        : "A Page name could not be confirmed.",
      recommendation:
        "Use your official business or brand name consistently.",
    }),
  );

  // 3. Page description.
  findings.push(
    createScoredSocialFinding({
      checkKey: "facebook_page_description",
      category: "Profile Quality",
      label: "Business description",
      status: profile.description ? "pass" : "warn",
      priority: "medium",
      weight: 10,
      observed: profile.description
        ? profile.description
        : "No Page description was returned.",
      evidence: {
        description: profile.description,
      },
      explanation: profile.description
        ? "The Page has an available description."
        : "The Page description appears to be missing or unavailable.",
      recommendation:
        "Add a clear business description explaining what the company offers.",
    }),
  );

  // 4. Category.
  findings.push(
    createScoredSocialFinding({
      checkKey: "facebook_page_category",
      category: "Profile Quality",
      label: "Business category",
      status: profile.category ? "pass" : "warn",
      priority: "medium",
      weight: 10,
      observed: profile.category
        ? `Category: ${profile.category}`
        : "No Page category was returned.",
      evidence: {
        category: profile.category,
      },
      explanation: profile.category
        ? "A Facebook Page category is available."
        : "A Page category could not be confirmed.",
      recommendation:
        "Choose the category that most accurately represents the business.",
    }),
  );

  // 5. Profile image.
  findings.push(
    createScoredSocialFinding({
      checkKey: "facebook_profile_image",
      category: "Visual Branding",
      label: "Profile image",
      status: profile.profileImageUrl ? "pass" : "warn",
      priority: "medium",
      weight: 10,
      observed: profile.profileImageUrl
        ? "A Facebook profile image is available."
        : "No usable profile image was returned.",
      evidence: {
        profileImageUrl: profile.profileImageUrl,
      },
      explanation: profile.profileImageUrl
        ? "The Page has a visible profile image."
        : "The Page profile image could not be confirmed.",
      recommendation:
        "Use a clear, recognizable business logo or brand image.",
    }),
  );

  // 6. Cover image.
  findings.push(
    createScoredSocialFinding({
      checkKey: "facebook_cover_image",
      category: "Visual Branding",
      label: "Cover image",
      status: profile.coverImageUrl ? "pass" : "warn",
      priority: "low",
      weight: 5,
      observed: profile.coverImageUrl
        ? "A Facebook cover image is available."
        : "No cover image was returned.",
      evidence: {
        coverImageUrl: profile.coverImageUrl,
      },
      explanation: profile.coverImageUrl
        ? "The Page has an available cover image."
        : "A cover image could not be confirmed.",
      recommendation:
        "Add a professional cover image that communicates the business offering.",
    }),
  );

  // 7. Website.
  findings.push(
    createScoredSocialFinding({
      checkKey: "facebook_website",
      category: "Business Information",
      label: "Business website",
      status: profile.websiteUrl ? "pass" : "warn",
      priority: "high",
      weight: 10,
      observed: profile.websiteUrl
        ? `Website: ${profile.websiteUrl}`
        : "No business website was returned.",
      evidence: {
        websiteUrl: profile.websiteUrl,
      },
      explanation: profile.websiteUrl
        ? "A business website is linked from the Facebook Page."
        : "No usable website URL was returned.",
      recommendation:
        "Add the official business website to the Facebook Page.",
    }),
  );

  return findings;
}

/* -------------------------------------------------------------------------- */
/* Main Facebook audit                                                        */
/* -------------------------------------------------------------------------- */

export async function auditFacebook(
  link: NormalizedSocialLink,
  _context: SocialAuditContext,
): Promise<SocialPlatformResult> {
  const startedAt = Date.now();

  if (link.platform !== "facebook") {
    throw new Error(
      "Invalid platform passed to Facebook auditor.",
    );
  }

  const page = await fetchFacebookPage(
    link.identifier ?? "",
  );

  const profile = normalizeFacebookProfile(
    page,
    link,
  );

  const findings = buildFacebookFindings(
    profile,
  );

  const score = calculateSocialPlatformScore(
    findings,
  );

  const warnings = [
    "Follower counts, post activity and engagement metrics are not included unless separately accessible through approved Meta permissions.",
    "This audit does not verify Facebook Page ownership.",
  ];

  return {
    platform: "facebook",

    submittedUrl: link.submittedUrl,

    normalizedUrl: link.url,

    finalUrl: profile.profileUrl,

    status: "verified",

    retrievalStatus: "retrieved",

    retrievalMethod: "official_api",

    profile,

    // Feed access is a separate capability and is not assumed.
    content: null,

    findings,

    score,

    errorMessage: null,

    warnings,

    retrievedAt: new Date().toISOString(),

    durationMs: Date.now() - startedAt,
  };
}
