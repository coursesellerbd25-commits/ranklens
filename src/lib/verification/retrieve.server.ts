/**
 * Server-only retrieval for submitted business sources. Network access goes
 * through the guarded fetcher (SSRF-safe). Only public website pages are read;
 * Google, Facebook and LinkedIn pages are never scraped — their links are
 * format-checked and short links are expanded to read the place name.
 */

import { guardedFetch, resolveShortLink } from "@/lib/site-audit/fetcher.server";
import { contactPageCandidates, emptyFacts, extractWebsiteFacts } from "./extract";
import { classifySourceUrl, placeNameFromGoogleUrl, type ClassifiedSource } from "./sources";
import type { SourceResult } from "./assess";
import { auditFacebook } from "@/lib/social-audit/platforms/facebook.server";
import { auditYouTube } from "@/lib/social-audit/platforms/youtube.server";

const GOOGLE_DESTINATION = (url: URL) => /(^|\.)google\.[a-z.]{2,8}$/.test(url.hostname);
const FACEBOOK_DESTINATION = (url: URL) => /(^|\.)facebook\.com$/.test(url.hostname);

async function retrieveWebsite(source: ClassifiedSource, submittedUrl: string): Promise<SourceResult> {
  const base: Omit<SourceResult, "retrievalStatus" | "httpStatus" | "errorMessage" | "facts" | "finalUrl"> = {
    type: "website",
    submittedUrl,
    normalizedUrl: source.normalizedUrl,
    retrievalMethod: "public_website_fetch",
    identifier: source.identifier,
    placeName: null,
    pagesRead: [],
  };
  const page = await guardedFetch(source.normalizedUrl, { timeoutMs: 15000, maxBytes: 1_500_000 });
  if (!page.ok) {
    return {
      ...base,
      finalUrl: null,
      retrievalStatus: page.kind === "blocked_host" || page.kind === "invalid_url" ? "blocked" : "unreachable",
      httpStatus: page.status ?? null,
      errorMessage: page.userMessage,
      facts: null,
    };
  }
  const facts = extractWebsiteFacts(page.body, page.finalUrl, emptyFacts());
  const pagesRead = [page.finalUrl];
  // Contact details often live on a contact/about page — read up to two of them.
  if (facts.phones.length === 0 || facts.addresses.length === 0 || facts.emails.length === 0) {
    for (const extra of contactPageCandidates(page.body, page.finalUrl)) {
      const sub = await guardedFetch(extra, { timeoutMs: 8000, maxBytes: 800_000 });
      if (sub.ok) {
        extractWebsiteFacts(sub.body, sub.finalUrl, facts);
        pagesRead.push(sub.finalUrl);
      }
    }
  }
  return { ...base, finalUrl: page.finalUrl, retrievalStatus: "retrieved", httpStatus: page.status, errorMessage: null, facts, pagesRead };
}

async function retrieveLinkOnly(source: ClassifiedSource, submittedUrl: string): Promise<SourceResult> {
  const result: SourceResult = {
    type: source.type,
    submittedUrl,
    normalizedUrl: source.normalizedUrl,
    finalUrl: null,
    retrievalStatus: "url_checked",
    retrievalMethod: "url_pattern",
    httpStatus: null,
    errorMessage: null,
    identifier: source.type === "facebook" || source.type === "linkedin" ? source.identifier : null,
    placeName: source.type === "google_maps" || source.type === "google_business_profile" ? placeNameFromGoogleUrl(source.normalizedUrl) : null,
    facts: null,
    pagesRead: [],
  };
  if (!source.isShortLink) return result;

  const stop = source.type === "facebook" ? FACEBOOK_DESTINATION : GOOGLE_DESTINATION;
  const expanded = await resolveShortLink(source.normalizedUrl, stop);
  if (!expanded.ok) {
    return { ...result, retrievalStatus: "unreachable", httpStatus: expanded.status ?? null, errorMessage: expanded.kind === "http_404" ? "This short link doesn't lead to a listing any more." : expanded.userMessage };
  }
  const reclassified = classifySourceUrl(expanded.finalUrl);
  const finalUrl = expanded.finalUrl;
  if (source.type === "facebook") {
    return {
      ...result,
      finalUrl,
      retrievalMethod: "redirect_resolution",
      identifier: reclassified.ok && reclassified.type === "facebook" ? reclassified.identifier : result.identifier,
    };
  }
  if (!GOOGLE_DESTINATION(new URL(finalUrl))) {
    return { ...result, retrievalStatus: "unreachable", errorMessage: "This short link doesn't lead to a Google listing." };
  }
  return { ...result, finalUrl, retrievalMethod: "redirect_resolution", placeName: placeNameFromGoogleUrl(finalUrl) };
}

/** Read the public channel profile using the existing server-side YouTube API. */
async function retrieveYouTube(source: ClassifiedSource, submittedUrl: string): Promise<SourceResult> {
  const base: SourceResult = {
    type: "youtube", submittedUrl, normalizedUrl: source.normalizedUrl,
    finalUrl: null, retrievalStatus: "unreachable", retrievalMethod: "official_api",
    httpStatus: null, errorMessage: null, identifier: source.identifier,
    placeName: null, facts: null, pagesRead: [],
  };
  try {
    const result = await auditYouTube({
      platform: "youtube", submittedUrl, url: source.normalizedUrl,
      identifier: source.identifier,
    }, {});
    if (!result.profile || !["retrieved", "partially_retrieved"].includes(result.retrievalStatus)) {
      return { ...base, errorMessage: result.errorMessage ?? "YouTube did not return channel information." };
    }
    const profile = result.profile;
    const pageUrl = result.finalUrl ?? source.normalizedUrl;
    const facts = emptyFacts();
    if (profile.name) facts.names.push({ value: profile.name, method: "official_api", pageUrl, detail: "YouTube channel title" });
    if (profile.description) facts.descriptions.push({ value: profile.description.slice(0, 750), method: "official_api", pageUrl, detail: "YouTube channel description" });
    if (profile.category) facts.categories.push({ value: profile.category, method: "official_api", pageUrl, detail: "YouTube channel category" });
    if (profile.email) facts.emails.push({ value: profile.email, method: "official_api", pageUrl, detail: "YouTube channel email" });
    return { ...base, finalUrl: pageUrl, retrievalStatus: "retrieved", facts, pagesRead: [pageUrl] };
  } catch {
    // Do not expose API keys or raw provider errors in saved reports.
    return { ...base, errorMessage: "YouTube API retrieval failed. Check the server API key, API access and channel URL." };
  }
}

/** Read only the profile metadata returned by the existing Meta integration. */
async function retrieveFacebook(source: ClassifiedSource, submittedUrl: string): Promise<SourceResult> {
  const base: SourceResult = {
    type: "facebook", submittedUrl, normalizedUrl: source.normalizedUrl,
    finalUrl: null, retrievalStatus: "unreachable", retrievalMethod: "official_api",
    httpStatus: null, errorMessage: null, identifier: source.identifier,
    placeName: null, facts: null, pagesRead: [],
  };
  if (!source.identifier || source.isShortLink) {
    return { ...base, errorMessage: "Submit the direct Facebook Page URL with a page username or ID." };
  }
  try {
    const result = await auditFacebook({
      platform: "facebook", submittedUrl, url: source.normalizedUrl,
      identifier: source.identifier, username: source.identifier,
    }, {});
    if (!result.profile || !["retrieved", "partially_retrieved"].includes(result.retrievalStatus)) {
      return { ...base, errorMessage: "Meta did not return usable Page information." };
    }
    const profile = result.profile;
    const pageUrl = result.finalUrl ?? source.normalizedUrl;
    const facts = emptyFacts();
    if (profile.name) facts.names.push({ value: profile.name, method: "official_api", pageUrl, detail: "Facebook Page name" });
    if (profile.description) facts.descriptions.push({ value: profile.description.slice(0, 750), method: "official_api", pageUrl, detail: "Facebook Page about" });
    if (profile.category) facts.categories.push({ value: profile.category, method: "official_api", pageUrl, detail: "Facebook Page category" });
    return { ...base, finalUrl: pageUrl, retrievalStatus: "retrieved", facts, pagesRead: [pageUrl] };
  } catch (error) {
    // Only expose known, sanitized messages; never save raw provider errors or tokens.
    const message = error instanceof Error ? error.message : "";
    const safe = ["The Facebook access token is invalid or expired.",
      "Facebook denied access to this Page. Check your Meta app permissions and Page access.",
      "Facebook could not find the requested Page or one or more requested fields are unavailable.",
      "Facebook API rate limit reached. Try again later.", "Facebook API request timed out.",
      "Could not connect to Facebook Graph API.", "Facebook returned incomplete Page information.",
      "Facebook Graph API returned an invalid response.",
      "Facebook audit is not configured. Add FACEBOOK_ACCESS_TOKEN to your server environment."];
    return { ...base, errorMessage: safe.includes(message) ? message : "Facebook API retrieval failed. Check Meta access and server configuration." };
  }
}

export async function retrieveSources(sources: Array<{ source: ClassifiedSource; submittedUrl: string }>): Promise<SourceResult[]> {
  return Promise.all(sources.map(({ source, submittedUrl }) => {
    if (source.type === "website") return retrieveWebsite(source, submittedUrl);
    if (source.type === "youtube") return retrieveYouTube(source, submittedUrl);
    if (source.type === "facebook") return retrieveFacebook(source, submittedUrl);
    return retrieveLinkOnly(source, submittedUrl);
  }));
}
