import { createFileRoute } from "@tanstack/react-router";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  getGoogleAnalyticsOAuthConfig,
} from "@/lib/google-analytics/oauth.server";
import {
  decryptToken,
  encryptToken,
} from "@/lib/google-search-console/token-encryption.server";

export const Route = createFileRoute(
  "/api/google/analytics/properties"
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

          const { data: connection, error: connectionError } =
            await supabaseAdmin
              .from("google_analytics_connections")
              .select(
                "id, refresh_token_encrypted, property_id, property_name"
              )
              .eq("user_id", user.id)
              .maybeSingle();

          if (connectionError) {
            throw connectionError;
          }

          if (!connection) {
            return Response.json(
              {
                connected: false,
                error: "Google Analytics is not connected.",
              },
              { status: 404 }
            );
          }

          if (!connection.refresh_token_encrypted) {
            return Response.json(
              {
                connected: true,
                error:
                  "The Google connection has no refresh token. Please reconnect Google Analytics.",
              },
              { status: 400 }
            );
          }

          const { clientId, clientSecret } =
            getGoogleAnalyticsOAuthConfig();

          const refreshToken = decryptToken(
            connection.refresh_token_encrypted
          );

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

          const tokenData = await tokenResponse.json();

          if (!tokenResponse.ok || !tokenData.access_token) {
            console.error("GA4 access-token refresh failed:", tokenData);

            return Response.json(
              {
                error:
                  "Could not refresh your Google access token. Please reconnect Google Analytics.",
              },
              { status: 401 }
            );
          }

          const expiresAt = new Date(
            Date.now() + Number(tokenData.expires_in || 3600) * 1000
          ).toISOString();

          const { error: updateError } = await supabaseAdmin
            .from("google_analytics_connections")
            .update({
              access_token_encrypted: encryptToken(tokenData.access_token),
              token_expires_at: expiresAt,
              updated_at: new Date().toISOString(),
            })
            .eq("id", connection.id);

          if (updateError) {
            throw updateError;
          }

          const propertiesResponse = await fetch(
            "https://analyticsadmin.googleapis.com/v1beta/accountSummaries",
            {
              headers: {
                Authorization: `Bearer ${tokenData.access_token}`,
              },
            }
          );

          const propertiesData = await propertiesResponse.json();

          if (!propertiesResponse.ok) {
            console.error(
              "GA4 properties request failed:",
              propertiesData
            );

            return Response.json(
              {
                error:
                  propertiesData.error?.message ||
                  "Could not retrieve Google Analytics properties.",
              },
              { status: propertiesResponse.status }
            );
          }

          const properties = (
            propertiesData.accountSummaries || []
          ).flatMap((account: any) =>
            (account.propertySummaries || []).map((property: any) => ({
              propertyId: property.property,
              displayName: property.displayName,
              account: account.displayName,
            }))
          );

          return Response.json({
            connected: true,
            selectedProperty: connection.property_id
              ? {
                  propertyId: connection.property_id,
                  propertyName: connection.property_name,
                }
              : null,
            properties,
          });
        } catch (error) {
          console.error("GA4 properties error:", error);

          return Response.json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : "Could not load Google Analytics properties.",
            },
            { status: 500 }
          );
        }
      },
    },
  },
});