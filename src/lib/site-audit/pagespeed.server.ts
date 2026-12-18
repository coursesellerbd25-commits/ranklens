
/**
 * Google PageSpeed Insights API client (server-only).
 * Runs mobile and desktop Lighthouse analysis.
 * Results are cached in the psi_cache table for 3 hours.
 */

import { cacheKeyForUrl } from "./url-guard";
import type {
  PsiOpportunity,
  PsiStrategyResult,
  PsiSummary,
  PsiMetricValue,
} from "./types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";

const PSI_ENDPOINT =
  "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";

const CACHE_TTL_MS = 3 * 60 * 60 * 1000;

const PSI_CATEGORIES = [
  "performance",
  "accessibility",
  "best-practices",
  "seo",
] as const;

interface LighthouseAudit {
  id?: string;
  title?: string;
  score?: number | null;
  numericValue?: number | null;
  displayValue?: string | null;
  details?: { type?: string };
}

interface LighthouseResponse {
  categories?: {
    performance?: { score?: number | null };
    accessibility?: { score?: number | null };
    "best-practices"?: { score?: number | null };
    seo?: { score?: number | null };
  };
  audits?: Record<string, LighthouseAudit>;
}

interface PsiApiResponse {
  error?: {
    code?: number;
    message?: string;
    status?: string;
    errors?: Array<{ message?: string; reason?: string }>;
  };
  lighthouseResult?: LighthouseResponse;
}

function unavailableResult(
  strategy: "mobile" | "desktop",
  error: string,
): PsiStrategyResult {
  return {
    strategy,
    available: false,
    performanceScore: null,
    metrics: {},
    opportunities: [],
    error,
  };
}

async function psiRequest(
  url: string,
  strategy: "mobile" | "desktop",
): Promise<PsiStrategyResult> {
  const apiKey = process.env["PAGESPEED_API_KEY"]?.trim();

  if (!apiKey) {
    console.error("[PageSpeed] PAGESPEED_API_KEY is missing.");

    return unavailableResult(
      strategy,
      "PageSpeed API key is missing. Check PAGESPEED_API_KEY in your deployment environment.",
    );
  }

  const params = new URLSearchParams({
    url,
    strategy,
    key: apiKey,
  });

  // Request all four Lighthouse categories.
  for (const category of PSI_CATEGORIES) {
    params.append("category", category);
  }

  try {
    console.log("[PageSpeed] Starting analysis:", {
      strategy,
      hostname: new URL(url).hostname,
      apiKeyExists: true,
    });

    const response = await fetch(
      `${PSI_ENDPOINT}?${params.toString()}`,
      {
        signal: AbortSignal.timeout(50_000),
        headers: {
          Accept: "application/json",
        },
      },
    );

    const responseText = await response.text();

    let body: PsiApiResponse | null = null;

    try {
      body = JSON.parse(responseText) as PsiApiResponse;
    } catch {
      // Google did not return valid JSON.
    }

    if (!response.ok) {
      const googleMessage =
        body?.error?.message ??
        body?.error?.errors?.[0]?.message ??
        responseText.slice(0, 500) ??
        "Unknown Google API error.";

      console.error("[PageSpeed] Google API request failed:", {
        strategy,
        status: response.status,
        statusText: response.statusText,
        message: googleMessage,
      });

      if (response.status === 403) {
        return unavailableResult(
          strategy,
          `Google PageSpeed access denied (403): ${googleMessage}. Check API enablement, key restrictions and project permissions.`,
        );
      }

      if (response.status === 400) {
        return unavailableResult(
          strategy,
          `Google PageSpeed rejected the request (400): ${googleMessage}`,
        );
      }

      if (response.status === 429) {
        return unavailableResult(
          strategy,
          `Google PageSpeed quota or rate limit exceeded (429): ${googleMessage}`,
        );
      }

      return unavailableResult(
        strategy,
        `Google PageSpeed returned HTTP ${response.status}: ${googleMessage}`,
      );
    }

    if (!body) {
      console.error("[PageSpeed] Google returned invalid JSON.");

      return unavailableResult(
        strategy,
        "Google PageSpeed returned an invalid response.",
      );
    }

    if (body.error) {
      const message =
        body.error.message ?? "Google PageSpeed returned an API error.";

      console.error("[PageSpeed] API error:", {
        strategy,
        message,
        code: body.error.code,
        status: body.error.status,
      });

      return unavailableResult(strategy, message);
    }

    const lighthouse = body.lighthouseResult;

    if (!lighthouse) {
      console.error("[PageSpeed] Missing lighthouseResult:", {
        strategy,
        hostname: new URL(url).hostname,
      });

      return unavailableResult(
        strategy,
        "Google returned no Lighthouse results for this website.",
      );
    }

    const rawScore =
      lighthouse.categories?.performance?.score ?? null;

    const audits = lighthouse.audits ?? {};

    const metric = (
      id: string,
      unit: string,
    ): PsiMetricValue => {
      const audit = audits[id];

      return {
        value:
          typeof audit?.numericValue === "number"
            ? audit.numericValue
            : null,
        display: audit?.displayValue ?? null,
        score:
          typeof audit?.score === "number"
            ? audit.score
            : null,
        unit,
      };
    };

    const opportunities: PsiOpportunity[] = Object.values(audits)
      .filter(
        (audit) =>
          audit.details?.type === "opportunity" &&
          typeof audit.numericValue === "number" &&
          audit.numericValue > 0,
      )
      .sort(
        (a, b) =>
          (b.numericValue ?? 0) - (a.numericValue ?? 0),
      )
      .slice(0, 8)
      .map((audit) => ({
        id: audit.id ?? "",
        title: audit.title ?? audit.id ?? "",
        displayValue: audit.displayValue ?? null,
      }));

    const result: PsiStrategyResult = {
      strategy,
      available: true,
      performanceScore:
        typeof rawScore === "number" ? rawScore : null,
      metrics: {
        lcp: metric("largest-contentful-paint", "ms"),
        cls: metric("cumulative-layout-shift", "unitless"),
        inp: metric("interaction-to-next-paint", "ms"),
        fcp: metric("first-contentful-paint", "ms"),
        si: metric("speed-index", "ms"),
      },
      opportunities,
    };

    console.log("[PageSpeed] Analysis completed:", {
      strategy,
      hostname: new URL(url).hostname,
      performanceScore:
        result.performanceScore === null
          ? null
          : Math.round(result.performanceScore * 100),
      metricCount: Object.keys(result.metrics).length,
      opportunityCount: result.opportunities.length,
      additionalCategories: {
        accessibility:
          lighthouse.categories?.accessibility?.score ?? null,
        bestPractices:
          lighthouse.categories?.["best-practices"]?.score ?? null,
        seo: lighthouse.categories?.seo?.score ?? null,
      },
    });

    return result;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : String(error);

    console.error("[PageSpeed] Request failed:", {
      strategy,
      hostname: new URL(url).hostname,
      error: message,
    });

    return unavailableResult(
      strategy,
      /timeout|abort/i.test(message)
        ? "Google PageSpeed analysis timed out. Try again later."
        : `PageSpeed request failed: ${message}`,
    );
  }
}

function cacheKey(url: string, strategy: string): string {
  return `psi:${strategy}:${url}`;
}

async function readCache(
  url: string,
  strategy: "mobile" | "desktop",
): Promise<PsiStrategyResult | null> {
  const { data, error } = await supabaseAdmin
    .from("psi_cache")
    .select("payload, fetched_at")
    .eq("cache_key", cacheKey(url, strategy))
    .maybeSingle();

  if (error) {
    console.error("[PageSpeed] Cache read failed:", error.message);
    return null;
  }

  if (!data) return null;

  const fetchedAt = new Date(data.fetched_at as string).getTime();

  if (
    Number.isNaN(fetchedAt) ||
    Date.now() - fetchedAt > CACHE_TTL_MS
  ) {
    return null;
  }

  return data.payload as unknown as PsiStrategyResult;
}

async function writeCache(
  url: string,
  result: PsiStrategyResult,
): Promise<void> {
  if (!result.available) return;

  const { error } = await supabaseAdmin
    .from("psi_cache")
    .upsert({
      cache_key: cacheKey(url, result.strategy),
      payload: result as unknown as Json,
      fetched_at: new Date().toISOString(),
    });

  if (error) {
    console.error("[PageSpeed] Cache write failed:", error.message);
  }
}

/**
 * Runs mobile and desktop PageSpeed analysis in parallel.
 * Reuses successful cached results for up to 3 hours.
 */
export async function getPsiSummary(
  rawUrl: string,
): Promise<PsiSummary> {
  const key = cacheKeyForUrl(new URL(rawUrl));

  const [mobile, desktop] = await Promise.all([
    readCache(key, "mobile"),
    readCache(key, "desktop"),
  ]);

  const needed: Array<"mobile" | "desktop"> = [];

  if (!mobile) needed.push("mobile");
  if (!desktop) needed.push("desktop");

  const fetched = await Promise.all(
    needed.map((strategy) => psiRequest(key, strategy)),
  );

  await Promise.all(
    fetched.map((result) => writeCache(key, result)),
  );

  const byStrategy = (
    strategy: "mobile" | "desktop",
    cached: PsiStrategyResult | null,
  ): PsiStrategyResult | undefined => {
    if (cached) return cached;

    return fetched.find(
      (result) => result.strategy === strategy,
    );
  };

  const mobileResult = byStrategy("mobile", mobile);
  const desktopResult = byStrategy("desktop", desktop);

  const errors = [
    mobileResult?.error,
    desktopResult?.error,
  ].filter(Boolean) as string[];

  const anyAvailable = Boolean(
    mobileResult?.available || desktopResult?.available,
  );

  return {
    available: anyAvailable,
    error: anyAvailable
      ? undefined
      : errors[0] ?? "PageSpeed Insights data unavailable.",
    mobile: mobileResult,
    desktop: desktopResult,
  };
}
