import { createFileRoute } from "@tanstack/react-router";
import { createHmac } from "node:crypto";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { encryptToken } from "@/lib/google-search-console/token-encryption.server";

export const Route = createFileRoute(
  "/api/google/search-console/callback"
)({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const url = new URL(request.url);

          const code = url.searchParams.get("code");
          const state = url.searchParams.get("state");
          const error = url.searchParams.get("error");

          if (error) {
            return Response.json(
              { error: "Google authorization was denied." },
              { status: 400 }
            );
          }

          if (!code || !state) {
            return Response.json(
              { error: "Missing authorization code or state." },
              { status: 400 }
            );
          }

          const clientId = process.env.GOOGLE_GSC_CLIENT_ID;
          const clientSecret = process.env.GOOGLE_GSC_CLIENT_SECRET;
          const redirectUri = process.env.GOOGLE_GSC_REDIRECT_URI;
          const stateSecret = process.env.GOOGLE_GSC_STATE_SECRET;

          if (!clientId || !clientSecret || !redirectUri || !stateSecret) {
            return Response.json(
              { error: "Google OAuth configuration is missing." },
              { status: 500 }
            );
          }

          // Verify the temporary OAuth state
          const stateHash = createHmac("sha256", stateSecret)
            .update(state)
            .digest("hex");

          const now = new Date().toISOString();

          const { data: stateRecord, error: stateError } =
            await supabaseAdmin
              .from("google_oauth_states")
              .update({ consumed_at: now })
              .eq("state_hash", stateHash)
              .is("consumed_at", null)
              .gt("expires_at", now)
              .select("user_id")
              .maybeSingle();

          if (stateError || !stateRecord) {
            return Response.json(
              { error: "Invalid or expired OAuth state." },
              { status: 400 }
            );
          }

          // Exchange authorization code for Google tokens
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

          if (!tokenResponse.ok) {
            return Response.json(
              { error: "Google token exchange failed." },
              { status: 502 }
            );
          }

          const tokens = await tokenResponse.json();

          if (!tokens.access_token || !tokens.refresh_token) {
            return Response.json(
              { error: "Google did not return the required tokens. Please reconnect." },
              { status: 400 }
            );
          }

          // Encrypt credentials before saving
          const encryptedAccessToken = encryptToken(tokens.access_token);
          const encryptedRefreshToken = encryptToken(tokens.refresh_token);

          const expiresAt = new Date(
            Date.now() + Number(tokens.expires_in ?? 3600) * 1000
          ).toISOString();

          const { error: saveError } = await supabaseAdmin
            .from("google_search_console_connections")
            .upsert(
              {
                user_id: stateRecord.user_id,
                encrypted_access_token: encryptedAccessToken,
                encrypted_refresh_token: encryptedRefreshToken,
                token_expires_at: expiresAt,
                scopes: String(tokens.scope ?? "").split(" ").filter(Boolean),
                connected_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              },
              { onConflict: "user_id" }
            );

          if (saveError) {
            return Response.json(
              { error: "Could not save Google connection." },
              { status: 500 }
            );
          }

          return Response.json({
            success: true,
            message: "Google Search Console connected successfully.",
          });
        } catch {
          return Response.json(
            { error: "Google OAuth callback failed." },
            { status: 500 }
          );
        }
      },
    },
  },
});