
import { randomBytes } from "node:crypto";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";

export const GA4_SCOPE =
  "https://www.googleapis.com/auth/analytics.readonly";

export function getGoogleAnalyticsOAuthConfig() {
  const clientId = process.env.GOOGLE_GSC_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_GSC_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_GA4_REDIRECT_URI;

  if (!clientId || !clientSecret || !redirectUri) {
    throw new Error(
      "Google Analytics OAuth configuration is missing."
    );
  }

  return { clientId, clientSecret, redirectUri };
}

export function generateOAuthState(): string {
  return randomBytes(32).toString("hex");
}

export function buildGoogleAnalyticsAuthorizationUrl(
  state: string
): string {
  const { clientId, redirectUri } =
    getGoogleAnalyticsOAuthConfig();

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GA4_SCOPE,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });

  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}
