
/**
 * RankLens LinkedIn Company Page Audit
 *
 * Uses LinkedIn's official Organization Lookup API.
 *
 * Supported:
 * - LinkedIn Company Pages (/company/{vanityName})
 *
 * Not supported in this version:
 * - Personal profiles (/in/{username})
 * - Private organization analytics
 * - Unavailable organization posts and engagement data
 *
 * Required environment variables:
 * - LINKEDIN_ACCESS_TOKEN
 * - LINKEDIN_VERSION (optional; defaults to 202610)
 *
 * Server-side only.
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

const DEFAULT_LINKEDIN_VERSION = "202610";
const REQUEST_TIMEOUT_MS = 12_000;

function getLinkedInConfiguration() {
  const accessToken =
    process.env.LINKEDIN_ACCESS_TOKEN?.trim();

  const version =
    process.env.LINKEDIN_VERSION?.trim() ||
    DEFAULT_LINKEDIN_VERSION;

  if (!accessToken) {
    throw new Error(
      "LinkedIn audit is not configured. Add LINKEDIN_ACCESS_TOKEN to your server environment.",
    );
  }

  if (!/^\d{6}$/.test(version)) {
    throw new Error(
      "LINKEDIN_VERSION must use the YYYYMM format, for example 202610.",
    );
  }

  return {
    accessToken,
    version,
  };
}

/* -------------------------------------------------------------------------- */
/* API response types                                                          */
/* -------------------------------------------------------------------------- */

interface LinkedInOrganization {
  id?: number;
  name?: {
    localized?: Record<string, string>;
    preferredLocale?: {
      country?: string;
      language?: string;
    };
  };
  localizedName?: string;
  vanityName?: string;
  localizedWebsite?: string;
  primaryOrganizationType?: string;
  logoV2?: unknown;
  locations?: unknown[];
}

interface LinkedInApiError {
  status?: number;
  message?: string;
  serviceErrorCode?: number;
  code?: string;
}

interface LinkedInApiErrorResponse {
  status?: number;
  message?: string;
  serviceErrorCode?: number;
  code?: string;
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

function getLocalizedName(
  organization: LinkedInOrganization,
): string | null {
  const directName = cleanString(
    organization.localizedName,
  );

  if (directName) {
    return directName;
  }

  const localized = organization.name?.localized;

  if (!localized) {
    return null;
  }

  const preferredLocale =
    organization.name?.preferredLocale;

  if (preferredLocale?.language) {
    const preferredKey = preferredLocale.country
      ? `${preferredLocale.language}_${preferredLocale.country}`
      : preferredLocale.language;

    const preferredName = cleanString(
      localized[preferredKey],
    );

    if (preferredName) {
      return preferredName;
    }
  }

  const firstAvailableName = Object.values(
    localized,
  ).find(
    (value) =>
      typeof value === "string" &&
      value.trim().length > 0,
  );

  return cleanString(firstAvailableName);
}

/**
 * Extract an image URL only if LinkedIn returns a direct URL.
 *
 * Some LinkedIn logo fields contain asset URNs rather than
 * directly accessible image URLs. Those are not treated as
 * usable profile images.
 */
function findDirectImageUrl(
  value: unknown,
  depth = 0,
): string | null {
  if (depth > 6 || value === null || value === undefined) {
    return null;
  }

  if (typeof value === "string") {
    try {
      const url = new URL(value);

      if (url.protocol === "https:") {
        return url.toString();
      }
    } catch {
      // Not a URL. Continue safely.
    }

    return null;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findDirectImageUrl(
        item,
        depth + 1,
      );

      if (found) {
        return found;
      }
    }

    return null;
  }

  if (typeof value === "object") {
    const record = value as Record<string, unknown>;

    // Prefer known direct image URL fields.
    for (const key of [
      "url",
      "downloadUrl",
      "originalUrl",
    ]) {
      const candidate = record[key];

      if (typeof candidate === "string") {
        const found = findDirectImageUrl(
          candidate,
          depth + 1,
        );

        if (found) {
          return found;
        }
      }
    }

    for (const nestedValue of Object.values(record)) {
      const found = findDirectImageUrl(
        nestedValue,
        depth + 1,
      );

      if (found) {
        return found;
      }
    }
  }

  return null;
}

function getLinkedInErrorMessage(
  status: number,
  error: LinkedInApiErrorResponse | null,
): string {
  if (status === 401) {
    return "The LinkedIn access token is invalid or expired.";
  }

  if (status === 403) {
    return "LinkedIn denied access. Your developer app may not have the required Organization Lookup API permissions.";
  }

  if (status === 404) {
    return "LinkedIn could not find the requested organization.";
  }

  if (status === 429) {
    return "LinkedIn API rate limit reached. Try again later.";
  }

  return (
    cleanString(error?.message) ||
    `LinkedIn API request failed with status ${status}.`
  );
}

/* -------------------------------------------------------------------------- */
/* API request                                                                 */
/* -------------------------------------------------------------------------- */

async function fetchLinkedInOrganization(
  vanityName: string,
): Promise<LinkedInOrganization> {
  const {
    accessToken,
    version,
  } = getLinkedInConfiguration();

  if (
    !/^[a-zA-Z0-9._-]{1,100}$/.test(vanityName)
  ) {
    throw new Error(
      "Invalid LinkedIn company identifier.",
    );
  }

  const endpoint = new URL(
    "https://api.linkedin.com/rest/organizations",
  );

  endpoint.searchParams.set(
    "q",
    "vanityName",
  );

  endpoint.searchParams.set(
    "vanityName",
    vanityName,
  );

  let response: Response;

  try {
    response = await fetch(endpoint.toString(), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
        "LinkedIn-Version": version,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.name === "TimeoutError"
    ) {
      throw new Error("LinkedIn API request timed out.");
    }

    throw new Error(
      "Could not connect to LinkedIn API.",
    );
  }

  let data: unknown;

  try {
    data = await response.json();
  } catch {
    throw new Error(
      "LinkedIn API returned an invalid response.",
    );
  }

  if (!response.ok) {
    const apiError =
      data && typeof data === "object"
        ? data as LinkedInApiErrorResponse
        : null;

    throw new Error(
      getLinkedInErrorMessage(
        response.status,
        apiError,
      ),
    );
  }

  if (
    !data ||
    typeof data !== "object" ||
    !Array.isArray(
      (data as { elements?: unknown }).elements,
    )
  ) {
    throw new Error(
      "LinkedIn returned an unexpected organization lookup response.",
    );
  }

  const elements = (
    data as { elements: LinkedInOrganization[] }
  ).elements;

  const organization = elements[0];

  if (!organization?.id) {
    throw new Error(
      "LinkedIn returned no matching organization.",
    );
  }

  return organization;
}

/* -------------------------------------------------------------------------- */
/* Profile normalization                                                      */
/* -------------------------------------------------------------------------- */

function normalizeLinkedInProfile(
  organization: LinkedInOrganization,
  vanityName: string,
): SocialProfileData {
  const name = getLocalizedName(organization);

  return {
    name,

    username:
      cleanString(organization.vanityName) ||
      vanityName,

    description: null,

    category: cleanString(
      organization.primaryOrganizationType,
    ),

    profileImageUrl: findDirectImageUrl(
      organization.logoV2,
    ),

    coverImageUrl: null,

    websiteUrl: cleanWebsiteUrl(
      cleanString(organization.localizedWebsite),
    ),

    email: null,

    followersCount: null,

    followingCount: null,

    postsCount: null,

    isVerified: null,

    profileUrl: `https://www.linkedin.com/company/${encodeURIComponent(vanityName)}/`,
  };
}

/* -------------------------------------------------------------------------- */
/* Audit findings                                                              */
/* -------------------------------------------------------------------------- */

function buildLinkedInFindings(
  profile: SocialProfileData,
): SocialFinding[] {
  const findings: SocialFinding[] = [];

  // 1. Organization accessibility.
  findings.push(
    createScoredSocialFinding({
      checkKey: "linkedin_organization_accessible",
      category: "Profile Accessibility",
      label: "Company Page accessible",
      status: "pass",
      priority: "critical",
      weight: 15,
      observed:
        "LinkedIn Organization Lookup returned organization information.",
      evidence: {
        name: profile.name,
        profileUrl: profile.profileUrl,
      },
      explanation:
        "The submitted LinkedIn Company Page was found through the official Organization Lookup API.",
      recommendation:
        "Keep the Company Page active and maintain accurate organization information.",
    }),
  );

  // 2. Organization name.
  findings.push(
    createScoredSocialFinding({
      checkKey: "linkedin_organization_name",
      category: "Profile Quality",
      label: "Organization name",
      status: profile.name ? "pass" : "warn",
      priority: "high",
      weight: 15,
      observed: profile.name
        ? `Organization name: ${profile.name}`
        : "No organization name was returned.",
      evidence: {
        name: profile.name,
      },
      explanation: profile.name
        ? "A company name is available."
        : "The organization name could not be confirmed.",
      recommendation:
        "Use the official business name consistently across your online profiles.",
    }),
  );

  // 3. Company website.
  findings.push(
    createScoredSocialFinding({
      checkKey: "linkedin_organization_website",
      category: "Business Information",
      label: "Company website",
      status: profile.websiteUrl ? "pass" : "warn",
      priority: "high",
      weight: 15,
      observed: profile.websiteUrl
        ? `Website: ${profile.websiteUrl}`
        : "No usable company website was returned.",
      evidence: {
        websiteUrl: profile.websiteUrl,
      },
      explanation: profile.websiteUrl
        ? "A company website is linked to the organization."
        : "A company website could not be confirmed.",
      recommendation:
        "Add the official company website to the LinkedIn Page.",
    }),
  );

  // 4. Company logo.
  findings.push(
    createScoredSocialFinding({
      checkKey: "linkedin_organization_logo",
      category: "Visual Branding",
      label: "Company logo",
      status: profile.profileImageUrl ? "pass" : "warn",
      priority: "medium",
      weight: 10,
      observed: profile.profileImageUrl
        ? "A directly accessible company logo URL was returned."
        : "A directly accessible company logo URL was not returned.",
      evidence: {
        profileImageUrl: profile.profileImageUrl,
      },
      explanation: profile.profileImageUrl
        ? "The organization has a retrievable logo image."
        : "The API did not provide a directly accessible logo image. The logo may still exist.",
      recommendation:
        "Use a clear, high-quality company logo on the LinkedIn Page.",
    }),
  );

  // 5. Organization type.
  findings.push(
    createScoredSocialFinding({
      checkKey: "linkedin_organization_type",
      category: "Business Information",
      label: "Organization type",
      status: profile.category ? "pass" : "not_tested",
      priority: "low",
      weight: 5,
      observed: profile.category
        ? `Organization type: ${profile.category}`
        : "Organization type was not returned.",
      evidence: {
        organizationType: profile.category,
      },
      explanation:
        "Organization type can help describe the company structure.",
      recommendation:
        "Keep your LinkedIn organization information accurate and up to date.",
    }),
  );

  return findings;
}

/* -------------------------------------------------------------------------- */
/* Main LinkedIn audit                                                        */
/* -------------------------------------------------------------------------- */

export async function auditLinkedIn(
  link: NormalizedSocialLink,
  _context: SocialAuditContext,
): Promise<SocialPlatformResult> {
  const startedAt = Date.now();

  if (link.platform !== "linkedin") {
    throw new Error(
      "Invalid platform passed to LinkedIn auditor.",
    );
  }

  const pathSegments = new URL(link.url).pathname
    .split("/")
    .filter(Boolean);

  const section = pathSegments[0]?.toLowerCase();

  if (section !== "company") {
    throw new Error(
      "This LinkedIn auditor currently supports Company Pages only. Personal /in/ profiles require a separate API access implementation.",
    );
  }

  const vanityName = link.identifier;

  if (!vanityName) {
    throw new Error(
      "LinkedIn company identifier could not be determined.",
    );
  }

  const organization = await fetchLinkedInOrganization(
    vanityName,
  );

  const profile = normalizeLinkedInProfile(
    organization,
    vanityName,
  );

  const findings = buildLinkedInFindings(
    profile,
  );

  const score = calculateSocialPlatformScore(
    findings,
  );

  const warnings = [
    "LinkedIn Organization Lookup returns a limited set of fields for non-administered organizations.",
    "Follower counts, recent posts, engagement metrics and private analytics are not included in this initial implementation.",
    "A successful organization lookup does not verify ownership or administrative access.",
  ];

  const hasUntestedChecks = findings.some(
    (finding) => finding.status === "not_tested",
  );

  return {
    platform: "linkedin",

    submittedUrl: link.submittedUrl,

    normalizedUrl: link.url,

    finalUrl: profile.profileUrl,

    status: hasUntestedChecks
      ? "partially_accessible"
      : "verified",

    retrievalStatus: "retrieved",

    retrievalMethod: "official_api",

    profile,

    content: null,

    findings,

    score,

    errorMessage: null,

    warnings,

    retrievedAt: new Date().toISOString(),

    durationMs: Date.now() - startedAt,
  };
}
