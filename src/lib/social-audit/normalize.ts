
/**
 * Social URL normalization and validation for RankLens.
 *
 * Responsibilities:
 * - Identify supported social platforms.
 * - Validate submitted URLs.
 * - Normalize common URL formats.
 * - Extract usernames, handles and channel identifiers.
 * - Reject unsupported or potentially misleading URLs.
 *
 * No network requests are performed in this module.
 */

import {
  SOCIAL_PLATFORMS,
  type NormalizedSocialLink,
  type NormalizedSocialLinksResult,
  type SocialLinkValidationError,
  type SocialPlatform,
} from "./types";

/* -------------------------------------------------------------------------- */
/* Constants                                                                  */
/* -------------------------------------------------------------------------- */

const PLATFORM_HOSTS: Record<SocialPlatform, string[]> = {
  facebook: [
    "facebook.com",
    "www.facebook.com",
    "m.facebook.com",
    "fb.com",
    "www.fb.com",
  ],
  instagram: [
    "instagram.com",
    "www.instagram.com",
  ],
  linkedin: [
    "linkedin.com",
    "www.linkedin.com",
  ],
  youtube: [
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "youtu.be",
    "www.youtu.be",
  ],
};

const TRACKING_PARAMETERS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "fbclid",
  "gclid",
  "igsh",
  "si",
  "feature",
];

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function cleanInput(value: string): string {
  return value.trim();
}

function addProtocol(value: string): string {
  if (/^https?:\/\//i.test(value)) {
    return value;
  }

  return `https://${value}`;
}

function isValidHostname(hostname: string): boolean {
  if (
    hostname.length > 253 ||
    hostname.includes("..") ||
    hostname.startsWith(".") ||
    hostname.endsWith(".")
  ) {
    return false;
  }

  const labels = hostname.split(".");

  if (labels.length < 2) {
    return false;
  }

  return labels.every(
    (label) =>
      label.length > 0 &&
      label.length <= 63 &&
      /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label),
  );
}

function getPlatformFromHostname(
  hostname: string,
): SocialPlatform | null {
  const normalizedHost = hostname.toLowerCase().replace(/^www\./, "");

  for (const platform of SOCIAL_PLATFORMS) {
    const hosts = PLATFORM_HOSTS[platform].map((host) =>
      host.replace(/^www\./, ""),
    );

    if (hosts.includes(normalizedHost)) {
      return platform;
    }
  }

  return null;
}

function removeTrackingParameters(url: URL): void {
  for (const parameter of TRACKING_PARAMETERS) {
    url.searchParams.delete(parameter);
  }

  // Remove other common tracking parameters.
  for (const key of [...url.searchParams.keys()]) {
    if (
      key.toLowerCase().startsWith("utm_") ||
      key.toLowerCase().startsWith("ref_")
    ) {
      url.searchParams.delete(key);
    }
  }
}

function normalizeHostname(url: URL): void {
  const hostname = url.hostname.toLowerCase();

  // Use canonical HTTPS hostnames.
  if (
    hostname === "m.facebook.com" ||
    hostname === "fb.com" ||
    hostname === "www.fb.com"
  ) {
    url.hostname = "www.facebook.com";
  } else if (
    hostname === "www.instagram.com"
  ) {
    url.hostname = "www.instagram.com";
  } else if (
    hostname === "linkedin.com"
  ) {
    url.hostname = "www.linkedin.com";
  } else if (
    hostname === "m.youtube.com"
  ) {
    url.hostname = "www.youtube.com";
  } else if (
    hostname === "youtu.be" ||
    hostname === "www.youtu.be"
  ) {
    // Preserve the short YouTube hostname.
    url.hostname = "youtu.be";
  }
}

function extractPathSegments(url: URL): string[] {
  return url.pathname
    .split("/")
    .filter(Boolean)
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    });
}

/* -------------------------------------------------------------------------- */
/* Platform-specific identifier extraction                                   */
/* -------------------------------------------------------------------------- */

interface ExtractedIdentity {
  identifier: string | null;
  username: string | null;
  error?: string;
}

function extractFacebookIdentity(url: URL): ExtractedIdentity {
  const segments = extractPathSegments(url);

  if (segments.length === 0) {
    return {
      identifier: null,
      username: null,
      error: "The Facebook URL does not contain a Page or profile identifier.",
    };
  }

  const first = segments[0];

  const reservedPaths = [
    "watch",
    "marketplace",
    "groups",
    "events",
    "gaming",
    "help",
    "login",
    "recover",
    "share",
    "photo",
    "photos",
    "stories",
    "reel",
    "reels",
    "permalink.php",
    "posts",
  ];

  if (reservedPaths.includes(first.toLowerCase())) {
    return {
      identifier: null,
      username: null,
      error: "This Facebook URL does not appear to identify a Page or public profile.",
    };
  }

  // Facebook profile.php?id=123456
  if (first.toLowerCase() === "profile.php") {
    const id = url.searchParams.get("id");

    if (!id || !/^\d+$/.test(id)) {
      return {
        identifier: null,
        username: null,
        error: "The Facebook profile URL is missing a valid profile ID.",
      };
    }

    return {
      identifier: id,
      username: null,
    };
  }

  // Facebook Page numeric URL: /pages/name/123456
  if (first.toLowerCase() === "pages") {
    const id = segments[2];

    if (!id || !/^\d+$/.test(id)) {
      return {
        identifier: null,
        username: null,
        error: "The Facebook Page URL does not contain a valid Page ID.",
      };
    }

    return {
      identifier: id,
      username: segments[1] ?? null,
    };
  }

  if (
    first.length > 100 ||
    !/^[a-z0-9._-]+$/i.test(first)
  ) {
    return {
      identifier: null,
      username: null,
      error: "The Facebook Page or profile identifier is invalid.",
    };
  }

  return {
    identifier: first,
    username: first,
  };
}

function extractInstagramIdentity(url: URL): ExtractedIdentity {
  const segments = extractPathSegments(url);

  if (segments.length === 0) {
    return {
      identifier: null,
      username: null,
      error: "The Instagram URL does not contain a username.",
    };
  }

  const first = segments[0];

  const reservedPaths = [
    "p",
    "reel",
    "reels",
    "stories",
    "explore",
    "accounts",
    "direct",
    "about",
    "developer",
    "legal",
    "web",
  ];

  if (reservedPaths.includes(first.toLowerCase())) {
    return {
      identifier: null,
      username: null,
      error: "Please submit an Instagram profile URL, not a post or navigation URL.",
    };
  }

  if (
    first.length > 30 ||
    !/^[a-z0-9._]+$/i.test(first)
  ) {
    return {
      identifier: null,
      username: null,
      error: "The Instagram username is invalid.",
    };
  }

  return {
    identifier: first.toLowerCase(),
    username: first,
  };
}

function extractLinkedInIdentity(url: URL): ExtractedIdentity {
  const segments = extractPathSegments(url);

  if (segments.length < 2) {
    return {
      identifier: null,
      username: null,
      error: "The LinkedIn URL must identify a company or personal profile.",
    };
  }

  const section = segments[0].toLowerCase();
  const identifier = segments[1];

  if (section === "company") {
    if (
      !/^[a-z0-9._-]+$/i.test(identifier) ||
      identifier.length > 100
    ) {
      return {
        identifier: null,
        username: null,
        error: "The LinkedIn company identifier is invalid.",
      };
    }

    return {
      identifier,
      username: identifier,
    };
  }

  if (section === "in") {
    if (
      !/^[a-z0-9._-]+$/i.test(identifier) ||
      identifier.length > 100
    ) {
      return {
        identifier: null,
        username: null,
        error: "The LinkedIn profile identifier is invalid.",
      };
    }

    return {
      identifier,
      username: identifier,
    };
  }

  if (section === "school") {
    return {
      identifier: null,
      username: null,
      error: "School pages are not supported by the current LinkedIn audit.",
    };
  }

  return {
    identifier: null,
    username: null,
    error: "Only LinkedIn company and personal profile URLs are currently supported.",
  };
}

function extractYouTubeIdentity(url: URL): ExtractedIdentity {
  const segments = extractPathSegments(url);

  // Short URL: https://youtu.be/VIDEO_ID
  if (url.hostname === "youtu.be") {
    return {
      identifier: null,
      username: null,
      error: "YouTube video links are not channel URLs. Submit a channel URL instead.",
    };
  }

  if (segments.length === 0) {
    return {
      identifier: null,
      username: null,
      error: "The YouTube URL does not identify a channel.",
    };
  }

  const first = segments[0];

  // Modern YouTube channel URL: /channel/CHANNEL_ID
  if (first.toLowerCase() === "channel") {
    const channelId = segments[1];

    if (!channelId || !/^UC[a-zA-Z0-9_-]{20,}$/.test(channelId)) {
      return {
        identifier: null,
        username: null,
        error: "The YouTube channel ID is invalid.",
      };
    }

    return {
      identifier: channelId,
      username: null,
    };
  }

  // YouTube handle URL: /@username
  if (first.startsWith("@")) {
    const handle = first.slice(1);

    if (
      !handle ||
      handle.length > 100 ||
      !/^[a-zA-Z0-9._-]+$/.test(handle)
    ) {
      return {
        identifier: null,
        username: null,
        error: "The YouTube channel handle is invalid.",
      };
    }

    return {
      identifier: handle,
      username: handle,
    };
  }

  // Legacy custom URL: /c/name or /user/name
  if (
    first.toLowerCase() === "c" ||
    first.toLowerCase() === "user"
  ) {
    const name = segments[1];

    if (!name || !/^[a-zA-Z0-9._-]+$/.test(name)) {
      return {
        identifier: null,
        username: null,
        error: "The YouTube custom channel URL is invalid.",
      };
    }

    return {
      identifier: name,
      username: name,
    };
  }

  const reservedPaths = [
    "watch",
    "shorts",
    "playlist",
    "feed",
    "results",
    "gaming",
    "live",
  ];

  if (reservedPaths.includes(first.toLowerCase())) {
    return {
      identifier: null,
      username: null,
      error: "This YouTube URL identifies content rather than a channel.",
    };
  }

  return {
    identifier: null,
    username: null,
    error: "Unsupported YouTube channel URL format.",
  };
}

/* -------------------------------------------------------------------------- */
/* Single URL normalization                                                   */
/* -------------------------------------------------------------------------- */

function normalizeSingleSocialLink(
  submittedUrl: string,
): {
  link: NormalizedSocialLink | null;
  error: SocialLinkValidationError | null;
} {
  const original = cleanInput(submittedUrl);

  if (!original) {
    return {
      link: null,
      error: {
        submittedUrl,
        message: "The submitted URL is empty.",
      },
    };
  }

  if (original.length > 2048) {
    return {
      link: null,
      error: {
        submittedUrl: original,
        message: "The submitted URL is too long.",
      },
    };
  }

  let url: URL;

  try {
    url = new URL(addProtocol(original));
  } catch {
    return {
      link: null,
      error: {
        submittedUrl: original,
        message: "The submitted URL is not a valid URL.",
      },
    };
  }

  if (
    url.protocol !== "https:" &&
    url.protocol !== "http:"
  ) {
    return {
      link: null,
      error: {
        submittedUrl: original,
        message: "Only HTTP and HTTPS URLs are supported.",
      },
    };
  }

  if (
    url.username ||
    url.password ||
    !isValidHostname(url.hostname)
  ) {
    return {
      link: null,
      error: {
        submittedUrl: original,
        message: "The submitted URL contains an invalid hostname or credentials.",
      },
    };
  }

  const platform = getPlatformFromHostname(url.hostname);

  if (!platform) {
    return {
      link: null,
      error: {
        submittedUrl: original,
        message: "Unsupported social media platform. Supported platforms: Facebook, Instagram, LinkedIn and YouTube.",
      },
    };
  }

  // Normalize to HTTPS and remove tracking parameters.
  url.protocol = "https:";
  url.hash = "";

  normalizeHostname(url);
  removeTrackingParameters(url);

  let identity: ExtractedIdentity;

  switch (platform) {
    case "facebook":
      identity = extractFacebookIdentity(url);
      break;

    case "instagram":
      identity = extractInstagramIdentity(url);
      break;

    case "linkedin":
      identity = extractLinkedInIdentity(url);
      break;

    case "youtube":
      identity = extractYouTubeIdentity(url);
      break;
  }

  if (identity.error || !identity.identifier) {
    return {
      link: null,
      error: {
        submittedUrl: original,
        platform,
        message: identity.error ?? "Unable to identify the submitted social profile.",
      },
    };
  }

  // Preserve only the supported profile path.
  // Remove unrelated query parameters after identity extraction.
  url.search = "";

  const normalizedUrl = url.toString().replace(/\/+$/, "");

  return {
    link: {
      platform,
      submittedUrl: original,
      url: normalizedUrl,
      identifier: identity.identifier,
      username: identity.username,
    },
    error: null,
  };
}

/* -------------------------------------------------------------------------- */
/* Public API                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Normalize a collection of social URLs.
 *
 * Invalid URLs are returned as validation errors.
 * Valid URLs are returned separately so one invalid link
 * does not prevent the remaining links from being audited.
 */
export function normalizeSocialLinks(
  input: string[],
): NormalizedSocialLinksResult {
  const links: NormalizedSocialLink[] = [];
  const errors: SocialLinkValidationError[] = [];

  const seen = new Set<string>();

  for (const submittedUrl of input) {
    if (typeof submittedUrl !== "string") {
      errors.push({
        submittedUrl: String(submittedUrl),
        message: "Each social media URL must be a string.",
      });

      continue;
    }

    const result = normalizeSingleSocialLink(submittedUrl);

    if (result.error) {
      errors.push(result.error);
      continue;
    }

    if (!result.link) {
      continue;
    }

    const uniqueKey = `${result.link.platform}:${result.link.identifier.toLowerCase()}`;

    if (seen.has(uniqueKey)) {
      continue;
    }

    seen.add(uniqueKey);
    links.push(result.link);
  }

  return {
    links,
    errors,
  };
}
