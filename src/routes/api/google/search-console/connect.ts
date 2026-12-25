import { createFileRoute } from "@tanstack/react-router";
import { randomBytes, createHmac } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const Route = createFileRoute(
  "/api/google/search-console/connect"
)({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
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

          const clientId = process.env.GOOGLE_GSC_CLIENT_ID;
          const redirectUri = process.env.GOOGLE_GSC_REDIRECT_URI;
          const stateSecret = process.env.GOOGLE_GSC_STATE_SECRET;

          if (!clientId || !redirectUri || !stateSecret) {
            return Response.json(
              { error: "Google OAuth configuration is missing." },
              { status: 500 }
            );
          }

          // Generate a secure, random OAuth state
          const state = randomBytes(32).toString("hex");

          // Store only the hashed state
          const stateHash = createHmac("sha256", stateSecret)
            .update(state)
            .digest("hex");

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
            console.error("OAuth state creation failed");

            return Response.json(
              { error: "Could not start Google connection." },
              { status: 500 }
            );
          }

          const googleAuthUrl = new URL(
            "https://accounts.google.com/o/oauth2/v2/auth"
          );

          googleAuthUrl.searchParams.set("client_id", clientId);
          googleAuthUrl.searchParams.set("redirect_uri", redirectUri);
          googleAuthUrl.searchParams.set("response_type", "code");

          googleAuthUrl.searchParams.set(
            "scope",
            "https://www.googleapis.com/auth/webmasters.readonly"
          );

          googleAuthUrl.searchParams.set("access_type", "offline");
          googleAuthUrl.searchParams.set("prompt", "consent");
          googleAuthUrl.searchParams.set("state", state);

          return Response.json({
            authorizationUrl: googleAuthUrl.toString(),
          });
        } catch {
          return Response.json(
            { error: "Failed to start Google OAuth." },
            { status: 500 }
          );
        }
      },
    },
  },
});