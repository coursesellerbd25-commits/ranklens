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
      // ==========================================
      // GET: Retrieve available GA4 properties
      // ==========================================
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
                  "Please reconnect Google Analytics to refresh your connection.",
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
                "Content-Type":
                  "application/x-www-form-urlencoded",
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
            return Response.json(
              {
                error:
                  "Could not refresh your Google access token. Please reconnect Google Analytics.",
              },
              { status: 401 }
            );
          }

          const expiresAt = new Date(
            Date.now() +
              Number(tokenData.expires_in || 3600) * 1000
          ).toISOString();

          const { error: updateError } = await supabaseAdmin
            .from("google_analytics_connections")
            .update({
              access_token_encrypted: encryptToken(
                tokenData.access_token
              ),
              token_expires_at: expiresAt,
              updated_at: new Date().toISOString(),
            })
            .eq("id", connection.id)
            .eq("user_id", user.id);

          if (updateError) {
            throw updateError;
          }

          const properties: {
            propertyId: string;
            displayName: string;
            account: string;
          }[] = [];

          let pageToken = "";

          do {
            const url = new URL(
              "https://analyticsadmin.googleapis.com/v1beta/accountSummaries"
            );

            url.searchParams.set("pageSize", "200");

            if (pageToken) {
              url.searchParams.set("pageToken", pageToken);
            }

            const propertiesResponse = await fetch(url, {
              headers: {
                Authorization: `Bearer ${tokenData.access_token}`,
              },
            });

            const propertiesData = await propertiesResponse.json();

            if (!propertiesResponse.ok) {
              return Response.json(
                {
                  error:
                    propertiesData.error?.message ||
                    "Could not retrieve Google Analytics properties.",
                },
                { status: propertiesResponse.status }
              );
            }

            for (const account of propertiesData.accountSummaries || []) {
              for (const property of account.propertySummaries || []) {
                properties.push({
                  propertyId: property.property,
                  displayName: property.displayName,
                  account: account.displayName,
                });
              }
            }

            pageToken = propertiesData.nextPageToken || "";
          } while (pageToken);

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
          console.error("GA4 properties GET error:", error);

          return Response.json(
            {
              error: "Could not load Google Analytics properties.",
            },
            { status: 500 }
          );
        }
      },

      // ==========================================
      // POST: Save selected GA4 property
      // ==========================================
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

          const body = await request.json().catch(() => null);

          const propertyId = body?.propertyId;

          if (
            typeof propertyId !== "string" ||
            !/^properties\/\d+$/.test(propertyId)
          ) {
            return Response.json(
              { error: "Invalid GA4 property ID." },
              { status: 400 }
            );
          }

          const { data: connection, error: connectionError } =
            await supabaseAdmin
              .from("google_analytics_connections")
              .select("id, refresh_token_encrypted")
              .eq("user_id", user.id)
              .maybeSingle();

          if (connectionError) {
            throw connectionError;
          }

          if (!connection) {
            return Response.json(
              {
                error: "Google Analytics is not connected.",
              },
              { status: 404 }
            );
          }

          if (!connection.refresh_token_encrypted) {
            return Response.json(
              {
                error: "Please reconnect Google Analytics.",
              },
              { status: 400 }
            );
          }

          const { clientId, clientSecret } =
            getGoogleAnalyticsOAuthConfig();

          const refreshToken = decryptRefreshToken(
            connection.refresh_token_encrypted
          );

          const tokenResponse = await fetch(
            "https://oauth2.googleapis.com/token",
            {
              method: "POST",
              headers: {
                "Content-Type":
                  "application/x-www-form-urlencoded",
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
            return Response.json(
              {
                error: "Please reconnect Google Analytics.",
              },
              { status: 401 }
            );
          }

          // Verify that the Google account can access
          // the selected property.
          const propertyResponse = await fetch(
            `https://analyticsadmin.googleapis.com/v1beta/${propertyId}`,
            {
              headers: {
                Authorization: `Bearer ${tokenData.access_token}`,
              },
            }
          );

          const propertyData = await propertyResponse.json();

          if (!propertyResponse.ok) {
            return Response.json(
              {
                error:
                  "This Google account cannot access the selected property.",
              },
              { status: 403 }
            );
          }

          const { error: saveError } = await supabaseAdmin
            .from("google_analytics_connections")
            .update({
              property_id: propertyData.name,
              property_name: propertyData.displayName,
              access_token_encrypted: encryptToken(
                tokenData.access_token
              ),
              token_expires_at: new Date(
                Date.now() +
                  Number(tokenData.expires_in || 3600) * 1000
              ).toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq("id", connection.id)
            .eq("user_id", user.id);

          if (saveError) {
            throw saveError;
          }

          return Response.json({
            success: true,
            message: "GA4 property saved successfully.",
            selectedProperty: {
              propertyId: propertyData.name,
              propertyName: propertyData.displayName,
            },
          });
        } catch (error) {
          console.error("GA4 property save error:", error);

          return Response.json(
            {
              error: "Could not save the selected GA4 property.",
            },
            { status: 500 }
          );
        }
      },
    },
  },
});