import { createFileRoute } from "@tanstack/react-router";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  getGoogleAnalyticsOAuthConfig,
} from "@/lib/google-analytics/oauth.server";
import {
  decryptToken,
  encryptToken,
} from "@/lib/google-search-console/token-encryption.server";

type ReportRow = {
  dimensionValues?: Array<{ value?: string }>;
  metricValues?: Array<{ value?: string }>;
};

function metricValue(row: ReportRow | undefined, index: number): number {
  return Number(row?.metricValues?.[index]?.value || 0);
}

function dimensionValue(row: ReportRow, index: number): string {
  return row.dimensionValues?.[index]?.value || "";
}

function formatDate(value: string): string {
  if (!/^\d{8}$/.test(value)) return value;

  return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
}

export const Route = createFileRoute(
  "/api/google/analytics/reports"
)({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          // 1. Authenticate the user.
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

          // 2. Validate the report request.
          const body = await request.json();

          const requestedPropertyId =
            typeof body.propertyId === "string"
              ? body.propertyId.trim()
              : "";

          const startDate =
            typeof body.startDate === "string"
              ? body.startDate.trim()
              : "";

          const endDate =
            typeof body.endDate === "string"
              ? body.endDate.trim()
              : "";

          if (
            !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
            !/^\d{4}-\d{2}-\d{2}$/.test(endDate) ||
            startDate > endDate
          ) {
            return Response.json(
              {
                error:
                  "Provide a valid startDate and endDate in YYYY-MM-DD format.",
              },
              { status: 400 }
            );
          }

          // 3. Load this user's GA4 connection.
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
              { error: "Google Analytics is not connected." },
              { status: 404 }
            );
          }

          if (!connection.refresh_token_encrypted) {
            return Response.json(
              {
                error:
                  "Your Google connection has no refresh token. Please reconnect Google Analytics.",
              },
              { status: 400 }
            );
          }

          if (!connection.property_id) {
            return Response.json(
              { error: "Select and save a GA4 property first." },
              { status: 400 }
            );
          }
          if (requestedPropertyId && requestedPropertyId !== connection.property_id) {
            return Response.json(
              { error: "Save the selected GA4 property before requesting a report." },
              { status: 400 }
            );
          }
          const propertyId = connection.property_id;

          // Accept either "123456789" or "properties/123456789".
          const normalizedPropertyId = propertyId.replace(
            /^properties\//,
            ""
          );

          if (!/^\d+$/.test(normalizedPropertyId)) {
            return Response.json(
              {
                error:
                  "A valid GA4 propertyId is required. Select a property first.",
              },
              { status: 400 }
            );
          }

          // 4. Refresh the Google access token.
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
            console.error("GA4 token refresh failed:", tokenData);

            return Response.json(
              {
                error:
                  "Could not refresh your Google access token. Please reconnect Google Analytics.",
              },
              { status: 401 }
            );
          }

          const { error: updateError } = await supabaseAdmin
            .from("google_analytics_connections")
            .update({
              access_token_encrypted: encryptToken(tokenData.access_token),
              token_expires_at: new Date(
                Date.now() +
                  Number(tokenData.expires_in || 3600) * 1000
              ).toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq("id", connection.id);

          if (updateError) {
            throw updateError;
          }

          // 5. Helper for Google Analytics Data API requests.
          const reportUrl =
            `https://analyticsdata.googleapis.com/v1beta/properties/` +
            `${normalizedPropertyId}:runReport`;

          async function runReport(
            reportBody: Record<string, unknown>
          ) {
            const response = await fetch(reportUrl, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${tokenData.access_token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify(reportBody),
            });

            const data = await response.json();

            if (!response.ok) {
              console.error("GA4 report request failed:", data);

              throw new Error(
                data.error?.message ||
                  "Google Analytics could not generate the report."
              );
            }

            return data;
          }

          const dateRanges = [
            {
              startDate,
              endDate,
            },
          ];

          // 6. Request the four report groups.
          const [overviewReport, dailyReport, pagesReport, channelsReport] =
            await Promise.all([
              runReport({
                dateRanges,
                metrics: [
                  { name: "totalUsers" },
                  { name: "sessions" },
                  { name: "screenPageViews" },
                  { name: "engagementRate" },
                  { name: "bounceRate" },
                  { name: "averageSessionDuration" },
                  { name: "conversions" },
                ],
              }),

              runReport({
                dateRanges,
                dimensions: [{ name: "date" }],
                metrics: [
                  { name: "totalUsers" },
                  { name: "sessions" },
                  { name: "screenPageViews" },
                ],
                orderBys: [
                  {
                    dimension: {
                      dimensionName: "date",
                    },
                  },
                ],
                limit: 1000,
              }),

              runReport({
                dateRanges,
                dimensions: [{ name: "pagePath" }],
                metrics: [
                  { name: "screenPageViews" },
                  { name: "totalUsers" },
                ],
                orderBys: [
                  {
                    metric: {
                      metricName: "screenPageViews",
                    },
                    desc: true,
                  },
                ],
                limit: 10,
              }),

              runReport({
                dateRanges,
                dimensions: [
                  { name: "sessionDefaultChannelGroup" },
                ],
                metrics: [
                  { name: "sessions" },
                  { name: "totalUsers" },
                ],
                orderBys: [
                  {
                    metric: {
                      metricName: "sessions",
                    },
                    desc: true,
                  },
                ],
                limit: 10,
              }),
            ]);

          // 7. Normalize the responses for the frontend.
          const overviewRow: ReportRow | undefined =
            overviewReport.rows?.[0];

          const dailyTraffic = (
            dailyReport.rows || []
          ).map((row: ReportRow) => ({
            date: formatDate(dimensionValue(row, 0)),
            users: metricValue(row, 0),
            sessions: metricValue(row, 1),
            pageViews: metricValue(row, 2),
          }));

          const topPages = (
            pagesReport.rows || []
          ).map((row: ReportRow) => ({
            pagePath: dimensionValue(row, 0),
            pageViews: metricValue(row, 0),
            users: metricValue(row, 1),
          }));

          const channels = (
            channelsReport.rows || []
          ).map((row: ReportRow) => ({
            channel: dimensionValue(row, 0),
            sessions: metricValue(row, 0),
            users: metricValue(row, 1),
          }));

          return Response.json({
            success: true,
            propertyId: `properties/${normalizedPropertyId}`,
            dateRange: {
              startDate,
              endDate,
            },
            overview: {
              totalUsers: metricValue(overviewRow, 0),
              sessions: metricValue(overviewRow, 1),
              pageViews: metricValue(overviewRow, 2),
              engagementRate: metricValue(overviewRow, 3),
              bounceRate: metricValue(overviewRow, 4),
              averageSessionDuration: metricValue(overviewRow, 5),
              conversions: metricValue(overviewRow, 6),
            },
            dailyTraffic,
            topPages,
            channels,
          });
        } catch (error) {
          console.error("GA4 reports error:", error);

          return Response.json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : "Could not load Google Analytics reports.",
            },
            { status: 500 }
          );
        }
      },
    },
  },
});