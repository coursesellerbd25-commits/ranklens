import { createFileRoute } from "@tanstack/react-router";
import { createHash } from "node:crypto";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  GA4_SCOPE,
  getGoogleAnalyticsOAuthConfig,
} from "@/lib/google-analytics/oauth.server";
import {
  encryptToken,
} from "@/lib/google-search-console/token-encryption.server";

function redirectWithStatus(request: Request, status: string) {
  const destination = new URL("/google-analytics", request.url);
  destination.searchParams.set("ga4", status);

  return Response.redirect(destination, 302);
}

export const Route = createFileRoute(
  "/api/google/analytics/callback"
)({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const url = new URL(request.url);
          const googleError = url.searchParams.get("error");

          if (googleError) {
            console.error("Google Analytics OAuth error:", googleError);
            return redirectWithStatus(request, "error");
          }

          const code = url.searchParams.get("code");
          const state = url.searchParams.get("state");

          if (!code || !state) {
            return redirectWithStatus(request, "missing_parameters");
          }

          const stateHash = createHash("sha256")
            .update(state)
            .digest("hex");

          const { data: stateRecord, error: stateError } =
            await supabaseAdmin
              .from("google_oauth_states")
              .select("id, user_id, expires_at, consumed_at")
              .eq("state_hash", stateHash)
              .maybeSingle();

          if (
            stateError ||
            !stateRecord ||
            stateRecord.consumed_at ||
            new Date(stateRecord.expires_at).getTime() <= Date.now()
          ) {
            return redirectWithStatus(request, "invalid_state");
          }

          // Consume the OAuth state exactly once.
          const { data: consumedState, error: consumeError } =
            await supabaseAdmin
              .from("google_oauth_states")
              .update({ consumed_at: new Date().toISOString() })
              .eq("id", stateRecord.id)
              .is("consumed_at", null)
              .select("id")
              .maybeSingle();

          if (consumeError || !consumedState) {
            return redirectWithStatus(request, "invalid_state");
          }

          const { clientId, clientSecret, redirectUri } =
            getGoogleAnalyticsOAuthConfig();

          // Preserve an existing refresh token if Google does not return
          // a new one during reconnection.
          const { data: existingConnection, error: existingError } =
            await supabaseAdmin
              .from("google_analytics_connections")
              .select("id, refresh_token_encrypted")
              .eq("user_id", stateRecord.user_id)
              .maybeSingle();

          if (existingError) {
            throw existingError;
          }

          const tokenResponse = await fetch(
            "https://oauth2.googleapis.com/token",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/x-www-form-urlencoded",
              },
              body: new URLSearchParams({
                code,
                client_id: clientId,
                client_secret: clientSecret,
                redirect_uri: redirectUri,
                grant_type: "authorization_code",
              }),
            }
          );

          const tokenData = await tokenResponse.json();

          if (!tokenResponse.ok || !tokenData.access_token) {
            console.error("GA4 token exchange failed:", tokenData);
            return redirectWithStatus(request, "token_exchange_failed");
          }

          const refreshToken =
            tokenData.refresh_token ||
            existingConnection?.refresh_token_encrypted;

          // A connection without a refresh token cannot reliably renew
          // access after the current access token expires.
          if (!refreshToken) {
            console.error(
              "Google did not return a refresh token for this GA4 connection."
            );
            return redirectWithStatus(request, "refresh_token_missing");
          }

          const now = new Date().toISOString();
          const expiresAt = new Date(
            Date.now() + Number(tokenData.expires_in || 3600) * 1000
          ).toISOString();

          const connectionValues = {
            access_token_encrypted: encryptToken(tokenData.access_token),
            refresh_token_encrypted: tokenData.refresh_token
              ? encryptToken(tokenData.refresh_token)
              : existingConnection?.refresh_token_encrypted,
            token_expires_at: expiresAt,
            scopes: tokenData.scope || GA4_SCOPE,
            updated_at: now,
          };

          let saveError;

          if (existingConnection) {
            const result = await supabaseAdmin
              .from("google_analytics_connections")
              .update(connectionValues)
              .eq("id", existingConnection.id);

            saveError = result.error;
          } else {
            const result = await supabaseAdmin
              .from("google_analytics_connections")
              .insert({
                user_id: stateRecord.user_id,
                google_email: null,
                ...connectionValues,
                connected_at: now,
              });

            saveError = result.error;
          }

          if (saveError) {
            console.error("GA4 connection save failed:", saveError);
            return redirectWithStatus(request, "save_failed");
          }

          return redirectWithStatus(request, "connected");
        } catch (error) {
          console.error("GA4 callback error:", error);
          return redirectWithStatus(request, "error");
        }
      },
    },
  },
});