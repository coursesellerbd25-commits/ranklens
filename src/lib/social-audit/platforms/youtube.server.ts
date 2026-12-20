
/**
 * RankLens YouTube Channel Audit
 *
 * Uses the official YouTube Data API v3.
 *
 * Supported channel URL formats:
 * - youtube.com/@handle
 * - youtube.com/channel/CHANNEL_ID
 * - youtube.com/user/LEGACY_USERNAME
 *
 * Custom /c/ URLs are not resolved in this version.
 *
 * Required environment variable:
 * - YOUTUBE_API_KEY
 *
 * Public channel data does not require channel-owner OAuth.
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

const YOUTUBE_API_BASE =
  "https://www.googleapis.com/youtube/v3";

const REQUEST_TIMEOUT_MS = 12_000;
const RECENT_VIDEO_LIMIT = 6;

function getApiKey(): string {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim();

  if (!apiKey) {
    throw new Error(
      "YouTube audit is not configured. Add YOUTUBE_API_KEY to your server environment.",
    );
  }

  return apiKey;
}

/* -------------------------------------------------------------------------- */
/* API response types                                                          */
/* -------------------------------------------------------------------------- */

interface YouTubeThumbnail {
  url?: string;
  width?: number;
  height?: number;
}

interface YouTubeSnippet {
  title?: string;
  description?: string;
  customUrl?: string;
  publishedAt?: string;
  country?: string;
  thumbnails?: {
    default?: YouTubeThumbnail;
    medium?: YouTubeThumbnail;
    high?: YouTubeThumbnail;
    standard?: YouTubeThumbnail;
    maxres?: YouTubeThumbnail;
  };
}

interface YouTubeStatistics {
  viewCount?: string;
  subscriberCount?: string;
  hiddenSubscriberCount?: boolean;
  videoCount?: string;
}

interface YouTubeChannel {
  id?: string;
  snippet?: YouTubeSnippet;
  statistics?: YouTubeStatistics;
  contentDetails?: {
    relatedPlaylists?: {
      uploads?: string;
    };
  };
}

interface YouTubeChannelListResponse {
  items?: YouTubeChannel[];
}

interface YouTubePlaylistItem {
  snippet?: {
    title?: string;
    description?: string;
    publishedAt?: string;
    resourceId?: {
      videoId?: string;
    };
  };
}

interface YouTubePlaylistItemsResponse {
  items?: YouTubePlaylistItem[];
}

interface YouTubeVideo {
  id?: string;
  snippet?: {
    title?: string;
    description?: string;
    publishedAt?: string;
    thumbnails?: {
      default?: YouTubeThumbnail;
      medium?: YouTubeThumbnail;
      high?: YouTubeThumbnail;
    };
  };
  statistics?: {
    viewCount?: string;
    likeCount?: string;
    commentCount?: string;
  };
  contentDetails?: {
    duration?: string;
  };
}

interface YouTubeVideosResponse {
  items?: YouTubeVideo[];
}

interface YouTubeApiErrorResponse {
  error?: {
    code?: number;
    message?: string;
    errors?: Array<{
      domain?: string;
      reason?: string;
      message?: string;
    }>;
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
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return null;
  }

  const parsed = Number(value);

  if (
    !Number.isSafeInteger(parsed) ||
    parsed < 0
  ) {
    return null;
  }

  return parsed;
}

function getThumbnailUrl(
  thumbnails?: YouTubeSnippet["thumbnails"],
): string | null {
  const candidates = [
    thumbnails?.maxres?.url,
    thumbnails?.standard?.url,
    thumbnails?.high?.url,
    thumbnails?.medium?.url,
    thumbnails?.default?.url,
  ];

  for (const candidate of candidates) {
    if (!candidate) {
      continue;
    }

    try {
      const url = new URL(candidate);

      if (url.protocol === "https:") {
        return url.toString();
      }
    } catch {
      // Try the next thumbnail.
    }
  }

  return null;
}

function getYouTubeErrorMessage(
  responseStatus: number,
  data: YouTubeApiErrorResponse | null,
): string {
  const reason = data?.error?.errors?.[0]?.reason;

  if (
    reason === "quotaExceeded" ||
    reason === "dailyLimitExceeded"
  ) {
    return "YouTube Data API quota exceeded. Try again after your quota resets.";
  }

  if (
    reason === "keyInvalid" ||
    reason === "accessNotConfigured"
  ) {
    return "The YouTube API key is invalid or YouTube Data API v3 is not enabled for its Google Cloud project.";
  }

  if (responseStatus === 403) {
    return "YouTube denied the API request. Check your API key restrictions and quota.";
  }

  if (responseStatus === 404) {
    return "The requested YouTube resource could not be found.";
  }

  if (responseStatus === 429) {
    return "YouTube API rate limit reached. Try again later.";
  }

  return (
    cleanString(data?.error?.message) ||
    `YouTube API request failed with status ${responseStatus}.`
  );
}

/* -------------------------------------------------------------------------- */
/* Generic API request                                                         */
/* -------------------------------------------------------------------------- */

async function youtubeRequest<T>(
  resource: string,
  params: Record<string, string>,
): Promise<T> {
  const apiKey = getApiKey();

  const endpoint = new URL(
    `${YOUTUBE_API_BASE}/${resource}`,
  );

  for (const [key, value] of Object.entries(params)) {
    endpoint.searchParams.set(key, value);
  }

  endpoint.searchParams.set("key", apiKey);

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
      throw new Error("YouTube API request timed out.");
    }

    throw new Error(
      "Could not connect to YouTube Data API.",
    );
  }

  let data: unknown;

  try {
    data = await response.json();
  } catch {
    throw new Error(
      "YouTube API returned an invalid response.",
    );
  }

  if (!response.ok) {
    const apiError =
      data && typeof data === "object"
        ? data as YouTubeApiErrorResponse
        : null;

    throw new Error(
      getYouTubeErrorMessage(
        response.status,
        apiError,
      ),
    );
  }

  return data as T;
}

/* -------------------------------------------------------------------------- */
/* Channel identification                                                      */
/* -------------------------------------------------------------------------- */

type YouTubeChannelLookup =
  | { type: "id"; value: string }
  | { type: "handle"; value: string }
  | { type: "username"; value: string };

function getChannelLookup(
  link: NormalizedSocialLink,
): YouTubeChannelLookup {
  const url = new URL(link.url);

  const segments = url.pathname
    .split("/")
    .filter(Boolean);

  const firstSegment = segments[0] ?? "";

  // /channel/UC...
  if (firstSegment.toLowerCase() === "channel") {
    if (!link.identifier.startsWith("UC")) {
      throw new Error(
        "Invalid YouTube channel ID.",
      );
    }

    return {
      type: "id",
      value: link.identifier,
    };
  }

  // /@handle
  if (firstSegment.startsWith("@")) {
    return {
      type: "handle",
      value: `@${link.identifier}`,
    };
  }

  // /user/legacyUsername
  if (firstSegment.toLowerCase() === "user") {
    return {
      type: "username",
      value: link.identifier,
    };
  }

  // /c/customName cannot be reliably resolved with channels.list.
  if (firstSegment.toLowerCase() === "c") {
    throw new Error(
      "Legacy YouTube /c/ custom URLs cannot be resolved by this version of the Data API integration. Submit a channel ID or @handle URL instead.",
    );
  }

  throw new Error(
    "Unsupported YouTube channel URL. Submit a channel ID, @handle or legacy /user/ URL.",
  );
}

/* -------------------------------------------------------------------------- */
/* Channel retrieval                                                           */
/* -------------------------------------------------------------------------- */

async function fetchYouTubeChannel(
  lookup: YouTubeChannelLookup,
): Promise<YouTubeChannel> {
  const params: Record<string, string> = {
    part: "snippet,statistics,contentDetails",
  };

  switch (lookup.type) {
    case "id":
      params.id = lookup.value;
      break;

    case "handle":
      params.forHandle = lookup.value;
      break;

    case "username":
      params.forUsername = lookup.value;
      break;
  }

  const response =
    await youtubeRequest<YouTubeChannelListResponse>(
      "channels",
      params,
    );

  const channel = response.items?.[0];

  if (!channel?.id) {
    throw new Error(
      "YouTube did not return a matching channel. Check the submitted URL.",
    );
  }

  return channel;
}

/* -------------------------------------------------------------------------- */
/* Recent upload retrieval                                                     */
/* -------------------------------------------------------------------------- */

async function fetchRecentUploads(
  uploadsPlaylistId: string,
): Promise<YouTubePlaylistItemsResponse> {
  return youtubeRequest<YouTubePlaylistItemsResponse>(
    "playlistItems",
    {
      part: "snippet",
      playlistId: uploadsPlaylistId,
      maxResults: String(RECENT_VIDEO_LIMIT),
    },
  );
}

async function fetchVideoStatistics(
  videoIds: string[],
): Promise<YouTubeVideosResponse> {
  if (videoIds.length === 0) {
    return { items: [] };
  }

  return youtubeRequest<YouTubeVideosResponse>(
    "videos",
    {
      part: "snippet,statistics,contentDetails",
      id: videoIds.join(","),
    },
  );
}

/* -------------------------------------------------------------------------- */
/* Profile normalization                                                      */
/* -------------------------------------------------------------------------- */

function normalizeYouTubeProfile(
  channel: YouTubeChannel,
): SocialProfileData {
  const snippet = channel.snippet;
  const statistics = channel.statistics;

  const hiddenSubscribers =
    statistics?.hiddenSubscriberCount === true;

  const subscriberCount = hiddenSubscribers
    ? null
    : cleanCount(statistics?.subscriberCount);

  const customUrl = cleanString(
    snippet?.customUrl,
  );

  const channelId = cleanString(channel.id);

  const profileUrl = customUrl
    ? `https://www.youtube.com/${customUrl.replace(/^\/+/, "")}`
    : channelId
      ? `https://www.youtube.com/channel/${channelId}`
      : null;

  return {
    name: cleanString(snippet?.title),

    username: customUrl,

    description: cleanString(
      snippet?.description,
    ),

    category: null,

    profileImageUrl: getThumbnailUrl(
      snippet?.thumbnails,
    ),

    coverImageUrl: null,

    websiteUrl: null,

    email: null,

    followersCount: subscriberCount,

    followingCount: null,

    postsCount: cleanCount(
      statistics?.videoCount,
    ),

    isVerified: null,

    profileUrl,
  };
}

/* -------------------------------------------------------------------------- */
/* Video normalization                                                        */
/* -------------------------------------------------------------------------- */

function normalizeYouTubeVideo(
  video: YouTubeVideo,
): SocialPost {
  const videoId = cleanString(video.id);

  return {
    id: videoId,

    text: cleanString(
      video.snippet?.title,
    ),

    url: videoId
      ? `https://www.youtube.com/watch?v=${videoId}`
      : null,

    publishedAt: cleanString(
      video.snippet?.publishedAt,
    ),

    type: "video",

    likesCount: cleanCount(
      video.statistics?.likeCount,
    ),

    commentsCount: cleanCount(
      video.statistics?.commentCount,
    ),

    viewsCount: cleanCount(
      video.statistics?.viewCount,
    ),
  };
}

/* -------------------------------------------------------------------------- */
/* Content summary                                                            */
/* -------------------------------------------------------------------------- */

function calculateAverage(
  values: Array<number | null>,
): number | null {
  const available = values.filter(
    (value): value is number =>
      value !== null &&
      Number.isFinite(value),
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

function buildYouTubeContentSummary(
  videos: YouTubeVideo[],
): SocialContentSummary {
  const recentPosts = videos.map(
    normalizeYouTubeVideo,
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

    averageViews: calculateAverage(
      recentPosts.map((post) => post.viewsCount),
    ),

    activityEvaluable: validDates.length > 0,
  };
}

/* -------------------------------------------------------------------------- */
/* Findings                                                                    */
/* -------------------------------------------------------------------------- */

function buildYouTubeFindings(
  profile: SocialProfileData,
  content: SocialContentSummary | null,
): SocialFinding[] {
  const findings: SocialFinding[] = [];

  // 1. Channel accessibility.
  findings.push(
    createScoredSocialFinding({
      checkKey: "youtube_channel_accessible",
      category: "Profile Accessibility",
      label: "YouTube channel accessible",
      status: "pass",
      priority: "critical",
      weight: 15,
      observed:
        "YouTube Data API successfully returned channel information.",
      evidence: {
        channelName: profile.name,
        profileUrl: profile.profileUrl,
      },
      explanation:
        "The submitted YouTube channel was successfully retrieved using the official Data API.",
      recommendation:
        "Keep the channel public and maintain accurate channel information.",
    }),
  );

  // 2. Channel name.
  findings.push(
    createScoredSocialFinding({
      checkKey: "youtube_channel_name",
      category: "Profile Quality",
      label: "Channel name",
      status: profile.name ? "pass" : "warn",
      priority: "high",
      weight: 10,
      observed: profile.name
        ? `Channel name: ${profile.name}`
        : "No channel name was returned.",
      evidence: {
        name: profile.name,
      },
      explanation: profile.name
        ? "The channel has an available name."
        : "The channel name could not be confirmed.",
      recommendation:
        "Use a recognizable brand or business name.",
    }),
  );

  // 3. Channel description.
  findings.push(
    createScoredSocialFinding({
      checkKey: "youtube_channel_description",
      category: "Profile Quality",
      label: "Channel description",
      status: profile.description ? "pass" : "warn",
      priority: "medium",
      weight: 10,
      observed: profile.description
        ? profile.description
        : "No channel description was returned.",
      evidence: {
        description: profile.description,
      },
      explanation: profile.description
        ? "The channel has a description."
        : "A channel description could not be confirmed.",
      recommendation:
        "Write a clear channel description explaining the business and its content.",
    }),
  );

  // 4. Channel profile image.
  findings.push(
    createScoredSocialFinding({
      checkKey: "youtube_channel_image",
      category: "Visual Branding",
      label: "Channel profile image",
      status: profile.profileImageUrl ? "pass" : "warn",
      priority: "medium",
      weight: 10,
      observed: profile.profileImageUrl
        ? "A channel profile image is available."
        : "No usable channel image was returned.",
      evidence: {
        profileImageUrl: profile.profileImageUrl,
      },
      explanation: profile.profileImageUrl
        ? "The channel has an available profile image."
        : "A profile image could not be confirmed.",
      recommendation:
        "Use a clear and recognizable brand image.",
    }),
  );

  // 5. Subscriber count.
  findings.push(
    createScoredSocialFinding({
      checkKey: "youtube_subscribers",
      category: "Audience",
      label: "Subscriber count",
      status: profile.followersCount !== null
        ? "pass"
        : "not_tested",
      priority: "medium",
      weight: 10,
      observed: profile.followersCount !== null
        ? `${profile.followersCount.toLocaleString()} subscribers`
        : "Subscriber count is unavailable or hidden.",
      evidence: {
        subscriberCount: profile.followersCount,
      },
      explanation:
        "Subscriber count provides a basic indication of channel audience size.",
      recommendation:
        "Monitor subscriber growth over time rather than relying on a single snapshot.",
    }),
  );

  // 6. Published video count.
  findings.push(
    createScoredSocialFinding({
      checkKey: "youtube_video_count",
      category: "Content Activity",
      label: "Published video count",
      status: profile.postsCount !== null
        ? "pass"
        : "not_tested",
      priority: "medium",
      weight: 10,
      observed: profile.postsCount !== null
        ? `${profile.postsCount.toLocaleString()} published videos`
        : "Published video count was unavailable.",
      evidence: {
        videoCount: profile.postsCount,
      },
      explanation:
        "The published video count indicates the amount of content on the channel.",
      recommendation:
        "Maintain a consistent publishing schedule that suits your audience.",
    }),
  );

  // 7. Recent uploads.
  findings.push(
    createScoredSocialFinding({
      checkKey: "youtube_recent_uploads",
      category: "Content Activity",
      label: "Recent uploads",
      status: content?.activityEvaluable
        ? "pass"
        : "not_tested",
      priority: "high",
      weight: 15,
      observed: content
        ? `${content.postsRetrieved} recent videos retrieved.`
        : "Recent uploads could not be retrieved.",
      evidence: {
        postsRetrieved: content?.postsRetrieved ?? null,
        latestPostAt: content?.latestPostAt ?? null,
      },
      explanation:
        "Recent upload dates help evaluate whether the channel is actively publishing.",
      recommendation:
        "Publish useful videos consistently and avoid long periods of inactivity.",
    }),
  );

  // 8. Recent video views.
  findings.push(
    createScoredSocialFinding({
      checkKey: "youtube_video_views",
      category: "Content Performance",
      label: "Recent video views",
      status: content?.averageViews !== null &&
        content?.averageViews !== undefined
        ? "pass"
        : "not_tested",
      priority: "medium",
      weight: 10,
      observed: content?.averageViews !== null &&
        content?.averageViews !== undefined
        ? `Average views across retrieved videos: ${Math.round(content.averageViews).toLocaleString()}`
        : "Recent video view statistics were unavailable.",
      evidence: {
        averageViews: content?.averageViews ?? null,
      },
      explanation:
        "Average views provide a basic indication of recent video reach.",
      recommendation:
        "Compare video views over time to understand which topics attract your audience.",
    }),
  );

  // 9. Recent video engagement.
  const hasEngagementData =
    content !== null &&
    (
      content.averageLikes !== null ||
      content.averageComments !== null
    );

  findings.push(
    createScoredSocialFinding({
      checkKey: "youtube_video_engagement",
      category: "Content Performance",
      label: "Recent video engagement",
      status: hasEngagementData
        ? "pass"
        : "not_tested",
      priority: "medium",
      weight: 10,
      observed: hasEngagementData
        ? `Average likes: ${content.averageLikes ?? "Unavailable"}; average comments: ${content.averageComments ?? "Unavailable"}.`
        : "Recent video engagement statistics were unavailable.",
      evidence: {
        averageLikes: content?.averageLikes ?? null,
        averageComments: content?.averageComments ?? null,
      },
      explanation:
        "Likes and comments provide a basic indication of audience interaction.",
      recommendation:
        "Create content that encourages meaningful viewer interaction.",
    }),
  );

  return findings;
}

/* -------------------------------------------------------------------------- */
/* Main YouTube audit                                                         */
/* -------------------------------------------------------------------------- */

export async function auditYouTube(
  link: NormalizedSocialLink,
  _context: SocialAuditContext,
): Promise<SocialPlatformResult> {
  const startedAt = Date.now();

  if (link.platform !== "youtube") {
    throw new Error(
      "Invalid platform passed to YouTube auditor.",
    );
  }

  // Step 1: Identify the channel.
  const lookup = getChannelLookup(link);

  // Step 2: Retrieve public channel information.
  const channel = await fetchYouTubeChannel(
    lookup,
  );

  // Step 3: Normalize channel profile.
  const profile = normalizeYouTubeProfile(
    channel,
  );

  // Step 4: Retrieve recent uploads independently.
  let content: SocialContentSummary | null = null;

  let retrievalStatus:
    SocialPlatformResult["retrievalStatus"] = "retrieved";

  const warnings: string[] = [];

  const uploadsPlaylistId = cleanString(
    channel.contentDetails?.relatedPlaylists?.uploads,
  );

  if (uploadsPlaylistId) {
    try {
      const uploads = await fetchRecentUploads(
        uploadsPlaylistId,
      );

      const videoIds = [
        ...new Set(
          (uploads.items ?? [])
            .map((item) =>
              cleanString(item.snippet?.resourceId?.videoId),
            )
            .filter((id): id is string => id !== null),
        ),
      ];

      const videoResponse = await fetchVideoStatistics(
        videoIds,
      );

      content = buildYouTubeContentSummary(
        videoResponse.items ?? [],
      );
    } catch (error) {
      retrievalStatus = "partially_retrieved";

      warnings.push(
        error instanceof Error
          ? `Channel profile retrieved, but recent video information could not be retrieved: ${error.message}`
          : "Channel profile retrieved, but recent video information could not be retrieved.",
      );
    }
  } else {
    retrievalStatus = "partially_retrieved";

    warnings.push(
      "YouTube did not return an uploads playlist for this channel.",
    );
  }

  if (profile.followersCount === null) {
    warnings.push(
      "Subscriber count is hidden or unavailable.",
    );
  }

  warnings.push(
    "Public YouTube statistics are snapshots and do not provide historical subscriber growth.",
  );

  warnings.push(
    "This audit does not verify channel ownership or access to private analytics.",
  );

  // Step 5: Build findings and calculate score.
  const findings = buildYouTubeFindings(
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
    platform: "youtube",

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

    content,

    findings,

    score,

    errorMessage: null,

    warnings,

    retrievedAt: new Date().toISOString(),

    durationMs: Date.now() - startedAt,
  };
}
