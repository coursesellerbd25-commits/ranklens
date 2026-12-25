import { createFileRoute } from "@tanstack/react-router";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { decryptToken } from "@/lib/google-search-console/token-encryption.server";

type SearchRow = {
  keys?: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

type SearchResponse = {
  rows?: SearchRow[];
};

export const Route = createFileRoute(
  "/api/google/search-console/performance"
)({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          // 1. Authenticate RankLens user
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

          // 2. Read selected property
          const body = await request.json().catch(() => null);
          const siteUrl = body?.siteUrl;

          if (typeof siteUrl !== "string" || !siteUrl.trim()) {
            return Response.json(
              { error: "Search Console property is required." },
              { status: 400 }
            );
          }

          // 3. Get encrypted Google credentials
          const { data: connection, error: connectionError } =
            await supabaseAdmin
              .from("google_search_console_connections")
              .select("encrypted_refresh_token")
              .eq("user_id", user.id)
              .maybeSingle();

          if (connectionError || !connection) {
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

          // 4. Decrypt refresh token
          const refreshToken = decryptToken(
            connection.encrypted_refresh_token
          );

          // 5. Generate fresh Google access token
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

          const googleHeaders = {
            Authorization: `Bearer ${tokens.access_token}`,
            "Content-Type": "application/json",
          };

          // 6. Verify property belongs to connected account
          const sitesResponse = await fetch(
            "https://www.googleapis.com/webmasters/v3/sites",
            {
              headers: googleHeaders,
              cache: "no-store",
            }
          );

          if (!sitesResponse.ok) {
            return Response.json(
              { error: "Could not verify property access." },
              { status: 502 }
            );
          }

          const sites = await sitesResponse.json();

          const property = (sites.siteEntry ?? []).find(
            (site: { siteUrl: string; permissionLevel: string }) =>
              site.siteUrl === siteUrl &&
              site.permissionLevel !== "siteUnverifiedUser"
          );

          if (!property) {
            return Response.json(
              { error: "Property is unavailable or unverified." },
              { status: 403 }
            );
          }

          // 7. Set date range
          // Last 28 days, excluding the most recent 3 days
          const endDate = new Date();
          endDate.setUTCDate(endDate.getUTCDate() - 3);

          const startDate = new Date(endDate);
          startDate.setUTCDate(startDate.getUTCDate() - 27);

          const start = startDate.toISOString().slice(0, 10);
          const end = endDate.toISOString().slice(0, 10);

          const endpoint =
            `https://www.googleapis.com/webmasters/v3/sites/` +
            `${encodeURIComponent(siteUrl)}/searchAnalytics/query`;

          // 8. Reusable Google query function
          async function querySearchAnalytics(
            dimensions: string[],
            rowLimit: number
          ): Promise<SearchRow[]> {
            const response = await fetch(endpoint, {
              method: "POST",
              headers: googleHeaders,
              cache: "no-store",
              body: JSON.stringify({
                startDate: start,
                endDate: end,
                dimensions,
                rowLimit,
                dataState: "final",
              }),
            });

            if (!response.ok) {
              throw new Error(
                `Search Analytics request failed (${response.status}).`
              );
            }

            const data: SearchResponse = await response.json();

            return data.rows ?? [];
          }

          // 9. Retrieve all performance datasets
          const [totals, queries, pages, daily] =
            await Promise.all([
              querySearchAnalytics([], 1),
              querySearchAnalytics(["query"], 10),
              querySearchAnalytics(["page"], 10),
              querySearchAnalytics(["date"], 28),
            ]);

          const summary = totals[0];

          // 10. Return performance report
          return Response.json(
            {
              success: true,

              siteUrl,

              dateRange: {
                startDate: start,
                endDate: end,
              },

              summary: {
                clicks: summary?.clicks ?? 0,
                impressions: summary?.impressions ?? 0,
                ctr: summary?.ctr ?? 0,
                position: summary?.position ?? null,
              },

              topQueries: queries.map((row) => ({
                query: row.keys?.[0] ?? "",
                clicks: row.clicks,
                impressions: row.impressions,
                ctr: row.ctr,
                position: row.position,
              })),

              topPages: pages.map((row) => ({
                page: row.keys?.[0] ?? "",
                clicks: row.clicks,
                impressions: row.impressions,
                ctr: row.ctr,
                position: row.position,
              })),

              dailyPerformance: daily.map((row) => ({
                date: row.keys?.[0] ?? "",
                clicks: row.clicks,
                impressions: row.impressions,
                ctr: row.ctr,
                position: row.position,
              })),
            },
            {
              headers: {
                "Cache-Control": "no-store",
              },
            }
          );
        } catch (error) {
          return Response.json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : "Failed to retrieve search performance.",
            },
            { status: 500 }
          );
        }
      },
    },
  },
});