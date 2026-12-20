
/**
 * Main server-side orchestrator for RankLens Social Presence Audits.
 *
 * Responsibilities:
 * 1. Normalize and validate submitted social media URLs.
 * 2. Dispatch each URL to its platform-specific auditor.
 * 3. Handle platform failures independently.
 * 4. Combine all results into one unified report.
 *
 * This module must only be imported by server-side code.
 */

import type {
  SocialAuditInput,
  SocialAuditReport,
  SocialAuditContext,
  SocialPlatformResult,
} from "./types";

import { normalizeSocialLinks } from "./normalize";

import { auditFacebook } from "./platforms/facebook.server";
import { auditInstagram } from "./platforms/instagram.server";
import { auditLinkedIn } from "./platforms/linkedin.server";
import { auditYouTube } from "./platforms/youtube.server";

import {
  buildSocialAuditReport,
  createPlatformFailureResult,
} from "./report.server";

/**
 * Dispatches a normalized social link to its appropriate platform auditor.
 */
async function runPlatformAudit(
  link: Parameters<typeof auditFacebook>[0],
  context: SocialAuditContext,
): Promise<SocialPlatformResult> {
  try {
    switch (link.platform) {
      case "facebook":
        return await auditFacebook(link, context);

      case "instagram":
        return await auditInstagram(link, context);

      case "linkedin":
        return await auditLinkedIn(link, context);

      case "youtube":
        return await auditYouTube(link, context);

      default: {
        // Protect against unsupported platforms at runtime.
        throw new Error("Unsupported social media platform.");
      }
    }
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "An unexpected platform audit error occurred.";

    console.error("[Social Audit] Platform audit failed:", {
      platform: link.platform,
      url: link.url,
      message,
    });

    return createPlatformFailureResult(link, message);
  }
}

/**
 * Runs a complete Social Presence Audit.
 *
 * @param input Social URLs and optional business information.
 * @returns A unified report containing platform results and findings.
 */
export async function runSocialAudit(
  input: SocialAuditInput,
): Promise<SocialAuditReport> {
  const startedAt = Date.now();

  const businessName = input.businessName?.trim() || undefined;

  const context: SocialAuditContext = {
    businessName,
  };

  // Step 1: Validate and normalize submitted URLs.
  const normalized = normalizeSocialLinks(input.links);

  // Step 2: Run all valid platform audits independently.
  const platformResults = await Promise.all(
    normalized.links.map((link) => runPlatformAudit(link, context)),
  );

  // Step 3: Build the final unified report.
  const durationMs = Date.now() - startedAt;

  return buildSocialAuditReport({
    businessName,
    platformResults,
    validationErrors: normalized.errors,
    durationMs,
  });
}

/**
 * Convenience export for running an audit with individual URLs.
 */
export async function auditSocialPresence(
  links: SocialAuditInput["links"],
  businessName?: string,
): Promise<SocialAuditReport> {
  return runSocialAudit({
    links,
    businessName,
  });
}
