
import { createFileRoute } from "@tanstack/react-router";
import { createHash } from "node:crypto";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  buildGoogleAnalyticsAuthorizationUrl,
  generateOAuthState,
} from "@/lib/google-analytics/oauth.server";

export const Route = createFileRoute(
  "/api/google/analytics/connect"
)({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          // 1. Authenticate the RankLens user
          const authHeader = request.headers.get("Authorization");

          if (!authHeader?.startsWith("Bearer ")) {
            return Response.json(
              { error: "Authentication required." },
              { status: 401 }
            );
          }

          const token = authHeader.slice(7);

          const {
            data: { user },
            error: authError,
          } = await supabaseAdmin.auth.getUser(token);

          if (authError || !user) {
            return Response.json(
              { error: "Invalid session." },
              { status: 401 }
            );
          }

          // 2. Generate a cryptographically secure OAuth state
          const state = generateOAuthState();

          // Store only the SHA-256 hash, never the raw state
          const stateHash = createHash("sha256")
            .update(state)
            .digest("hex");

          // 3. Store the state for 10 minutes
          const expiresAt = new Date(
            Date.now() + 10 * 60 * 1000
          ).toISOString();

          const { error: insertError } = await supabaseAdmin
            .from("google_oauth_states")
            .insert({
              state_hash: stateHash,
              user_id: user.id,
              expires_at: expiresAt,
            });

          if (insertError) {
            console.error(
              "GA4 OAuth state creation failed:",
              insertError
            );

            return Response.json(
              { error: "Could not start Google Analytics connection." },
              { status: 500 }
            );
          }

          // 4. Build Google's authorization URL
          const authorizationUrl =
            buildGoogleAnalyticsAuthorizationUrl(state);

          return Response.json({
            success: true,
            authorizationUrl,
          });
        } catch (error) {
          console.error("GA4 connect error:", error);

          return Response.json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : "Google Analytics connection failed.",
            },
            { status: 500 }
          );
        }
      },
    },
  },
});
