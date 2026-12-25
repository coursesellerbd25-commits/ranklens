import { createFileRoute } from "@tanstack/react-router";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { decryptToken } from "@/lib/google-search-console/token-encryption.server";

export const Route = createFileRoute(
  "/api/google/search-console/properties"
)({
  server: {
    handlers: {
      GET: async ({ request }) => {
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

          const { data: connection, error } = await supabaseAdmin
            .from("google_search_console_connections")
            .select("encrypted_refresh_token")
            .eq("user_id", user.id)
            .maybeSingle();

          if (error || !connection) {
            return Response.json(
              { error: "Google Search Console is not connected." },
              { status: 404 }
            );
          }

          const clientId = process.env.GOOGLE_GSC_CLIENT_ID;
          const clientSecret = process.env.GOOGLE_GSC_CLIENT_SECRET;

          if (!clientId || !clientSecret) {
            return Response.json(
              { error: "Google OAuth configuration is missing." },
              { status: 500 }
            );
          }

          const refreshToken = decryptToken(
            connection.encrypted_refresh_token
          );

          // Obtain a fresh Google access token
          const tokenResponse = await fetch(
            "https://oauth2.googleapis.com/token",
            {
              method: "POST",
              headers: {
                "Content-Type": "application/x-www-form-urlencoded",
              },
              body: new URLSearchParams({
                client_id: clientId,
                client_secret: clientSecret,
                refresh_token: refreshToken,
                grant_type: "refresh_token",
              }),
            }
          );

          if (!tokenResponse.ok) {
            return Response.json(
              { error: "Google connection expired. Please reconnect." },
              { status: 401 }
            );
          }

          const tokens = await tokenResponse.json();

          if (!tokens.access_token) {
            return Response.json(
              { error: "Google access token unavailable." },
              { status: 502 }
            );
          }

          // Retrieve Search Console properties
          const response = await fetch(
            "https://www.googleapis.com/webmasters/v3/sites",
            {
              headers: {
                Authorization: `Bearer ${tokens.access_token}`,
              },
              cache: "no-store",
            }
          );

          if (!response.ok) {
            return Response.json(
              { error: "Could not retrieve Search Console properties." },
              { status: 502 }
            );
          }

          const data = await response.json();

          return Response.json(
            {
              success: true,
              properties: data.siteEntry ?? [],
            },
            {
              headers: { "Cache-Control": "no-store" },
            }
          );
        } catch {
          return Response.json(
            { error: "Failed to retrieve Google properties." },
            { status: 500 }
          );
        }
      },
    },
  },
});