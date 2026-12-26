import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  Activity,
  BarChart3,
  ExternalLink,
  RefreshCw,
} from "lucide-react";

import {
  AppShell,
  EmptyState,
  StatCard,
} from "@/components/app/AppShell";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { supabase } from "@/integrations/supabase/client";

import type {
  GoogleAnalyticsProperty,
  GoogleAnalyticsReportResponse,
} from "@/lib/google-analytics/types";

// ==========================================
// Route configuration
// ==========================================

export const Route = createFileRoute(
  "/_authenticated/google-analytics"
)({
  head: () => ({
    meta: [
      { title: "Google Analytics — RankLens" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: GoogleAnalyticsPage,
});

// ==========================================
// Date and number formatting
// ==========================================

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function getDefaultDateRange() {
  const end = new Date();
  end.setUTCDate(end.getUTCDate() - 1);

  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 27);

  return {
    startDate: formatDate(start),
    endDate: formatDate(end),
  };
}

function formatNumber(value: number): string {
  return Number(value ?? 0).toLocaleString();
}

function formatPercentage(value: number): string {
  return `${(Number(value ?? 0) * 100).toFixed(2)}%`;
}

function formatDuration(value: number): string {
  const seconds = Math.max(
    0,
    Math.floor(Number(value ?? 0))
  );

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${minutes}m ${remainingSeconds}s`;
}

function formatChartDate(value: string): string {
  return value.slice(5);
}

// ==========================================
// Supabase authentication
// ==========================================

async function getSessionToken(): Promise<string> {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error || !session) {
    throw new Error(
      "Your RankLens session has expired. Please sign in again."
    );
  }

  return session.access_token;
}

// ==========================================
// GA4 API request helper
// ==========================================

async function requestGA4(
  endpoint: "connect" | "properties" | "reports",
  method: "GET" | "POST" = "GET",
  body?: Record<string, unknown>
) {
  const accessToken = await getSessionToken();

  const response = await fetch(
    `/api/google/analytics/${endpoint}`,
    {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(body
          ? { "Content-Type": "application/json" }
          : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    }
  );

  const result = await response.json();

  if (!response.ok || result.error) {
    throw new Error(
      result.error || "Google Analytics request failed."
    );
  }

  return result;
}

// ==========================================
// Google Analytics dashboard
// ==========================================

function GoogleAnalyticsPage() {
  const [defaultRange] = useState(getDefaultDateRange);

  const [properties, setProperties] = useState<
    GoogleAnalyticsProperty[]
  >([]);

  const [selectedProperty, setSelectedProperty] =
    useState("");

  const [report, setReport] =
    useState<GoogleAnalyticsReportResponse | null>(null);

  const [startDate, setStartDate] = useState(
    defaultRange.startDate
  );

  const [endDate, setEndDate] = useState(
    defaultRange.endDate
  );

  const [loadingProperties, setLoadingProperties] =
    useState(false);

  const [loadingReport, setLoadingReport] =
    useState(false);

  const [connecting, setConnecting] =
    useState(false);

  const [savingProperty, setSavingProperty] =
    useState(false);

  const [propertiesLoaded, setPropertiesLoaded] =
    useState(false);

  const [connected, setConnected] =
    useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // ==========================================
  // Load available properties
  // ==========================================

  async function loadProperties() {
    setLoadingProperties(true);
    setError("");
    setNotice("");
    setReport(null);

    try {
      const data = await requestGA4("properties");

      const availableProperties: GoogleAnalyticsProperty[] =
        data.properties ?? [];

      setConnected(true);
      setProperties(availableProperties);
      setPropertiesLoaded(true);

      const savedPropertyId =
        data.selectedProperty?.propertyId;

      const savedProperty = availableProperties.find(
        (property) =>
          property.propertyId === savedPropertyId
      );

      // Restore the property previously saved in Supabase.
      setSelectedProperty(
        savedProperty?.propertyId ?? ""
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load GA4 properties."
      );
    } finally {
      setLoadingProperties(false);
    }
  }

  // ==========================================
  // Save selected GA4 property
  // ==========================================

  async function saveSelectedProperty(
    propertyId: string
  ) {
    if (!propertyId) return;

    const previousProperty = selectedProperty;

    setSelectedProperty(propertyId);
    setSavingProperty(true);
    setError("");
    setNotice("");
    setReport(null);

    try {
      const data = await requestGA4(
        "properties",
        "POST",
        {
          propertyId,
        }
      );

      if (!data.selectedProperty?.propertyId) {
        throw new Error(
          "The server did not confirm the saved property."
        );
      }

      setSelectedProperty(
        data.selectedProperty.propertyId
      );

      setNotice(
        `GA4 property saved: ${
          data.selectedProperty.propertyName
        }`
      );
    } catch (err) {
      // Restore the previous selection if saving fails.
      setSelectedProperty(previousProperty);

      setError(
        err instanceof Error
          ? err.message
          : "Could not save the selected GA4 property."
      );
    } finally {
      setSavingProperty(false);
    }
  }

  // ==========================================
  // Connect Google account
  // ==========================================

  async function connectGoogle() {
    setConnecting(true);
    setError("");
    setNotice("");

    try {
      const data = await requestGA4(
        "connect",
        "POST"
      );

      if (!data.authorizationUrl) {
        throw new Error(
          "Google did not return an authorization URL."
        );
      }

      window.location.assign(data.authorizationUrl);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not start Google Analytics connection."
      );

      setConnecting(false);
    }
  }

  // ==========================================
  // Generate GA4 report
  // ==========================================

  async function loadReport() {
    if (!selectedProperty) {
      setError("Select a GA4 property first.");
      return;
    }

    if (!startDate || !endDate || startDate > endDate) {
      setError("Select a valid reporting date range.");
      return;
    }

    setLoadingReport(true);
    setError("");
    setNotice("");
    setReport(null);

    try {
      const data = await requestGA4(
        "reports",
        "POST",
        {
          propertyId: selectedProperty,
          startDate,
          endDate,
        }
      );

      setReport(data as GoogleAnalyticsReportResponse);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not retrieve GA4 reports."
      );
    } finally {
      setLoadingReport(false);
    }
  }

  // ==========================================
  // Handle OAuth callback and restore connection
  // ==========================================

  useEffect(() => {
    const params = new URLSearchParams(
      window.location.search
    );

    const status = params.get("ga4");

    // Automatically load properties on page opening.
    if (!status) {
      void loadProperties();
      return;
    }

    if (status === "connected") {
      void loadProperties().then(() => {
        setNotice(
          "Google Analytics connected successfully."
        );
      });
    } else {
      const messages: Record<string, string> = {
        error:
          "Google Analytics connection failed.",

        missing_parameters:
          "Google did not return the required authorization details.",

        invalid_state:
          "The Google authorization session expired or was already used. Please reconnect.",

        token_exchange_failed:
          "Google could not complete the authorization. Please try again.",

        refresh_token_missing:
          "Google did not provide a refresh token. Please reconnect and grant access.",

        save_failed:
          "Google was connected, but RankLens could not save the connection.",
      };

      setError(
        messages[status] ||
          "Something went wrong during Google Analytics connection."
      );
    }

    // Remove OAuth callback parameters from the URL.
    window.history.replaceState(
      {},
      document.title,
      window.location.pathname
    );
  }, []);

  // ==========================================
  // Combined loading state
  // ==========================================

  const busy =
    loadingProperties ||
    loadingReport ||
    connecting ||
    savingProperty;

  // ==========================================
  // Dashboard UI
  // ==========================================

  return (
    <AppShell
      title="Google Analytics 4"
      description="Understand website traffic, user engagement, and acquisition channels."
      actions={
        <Button
          variant="outline"
          size="sm"
          onClick={loadProperties}
          disabled={busy}
        >
          <RefreshCw
            className={`mr-2 h-4 w-4 ${
              loadingProperties ? "animate-spin" : ""
            }`}
          />
          Refresh
        </Button>
      }
    >
      <div className="space-y-6">

        {/* =====================================
            Google Analytics connection
        ===================================== */}

        <Card>
          <CardContent className="flex flex-col justify-between gap-4 p-5 md:flex-row md:items-center">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-primary/10 p-3">
                <Activity className="h-6 w-6 text-primary" />
              </div>

              <div>
                <h2 className="font-semibold">
                  Website analytics
                </h2>

                <p className="text-sm text-muted-foreground">
                  Connect your Google account to retrieve
                  real GA4 property data.
                </p>

                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge variant="outline">
                    Google Analytics 4 integration
                  </Badge>

                  {connected && (
                    <Badge variant="secondary">
                      Connected
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            <Button
              variant="outline"
              onClick={connectGoogle}
              disabled={busy}
            >
              {connecting
                ? "Connecting..."
                : connected
                  ? "Reconnect Google account"
                  : "Connect Google account"}

              <ExternalLink className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>

        {/* =====================================
            Success notification
        ===================================== */}

        {notice && (
          <div
            role="status"
            className="rounded-lg border border-green-500/30 bg-green-500/5 p-4 text-sm text-green-700 dark:text-green-400"
          >
            {notice}
          </div>
        )}

        {/* =====================================
            Error notification
        ===================================== */}

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
          >
            {error}
          </div>
        )}

        {/* =====================================
            GA4 property selection
        ===================================== */}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              GA4 property
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row">
              <select
                value={selectedProperty}
                onChange={(event) => {
                  void saveSelectedProperty(
                    event.target.value
                  );
                }}
                disabled={busy || !properties.length}
                className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="" disabled>
                  {loadingProperties
                    ? "Loading GA4 properties..."
                    : "Select a GA4 property"}
                </option>

                {properties.map((property) => (
                  <option
                    key={property.propertyId}
                    value={property.propertyId}
                  >
                    {property.displayName}
                    {" — "}
                    {property.propertyId}
                  </option>
                ))}
              </select>

              <Button
                variant="outline"
                onClick={loadProperties}
                disabled={busy}
              >
                {loadingProperties
                  ? "Loading..."
                  : "Load properties"}
              </Button>
            </div>

            {savingProperty && (
              <p className="text-sm text-muted-foreground">
                Saving selected property...
              </p>
            )}

            {selectedProperty && !savingProperty && (
              <p className="text-sm text-muted-foreground">
                Your selected property is saved automatically.
              </p>
            )}

            {!selectedProperty &&
              properties.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  Select a property to save it and generate
                  analytics reports.
                </p>
              )}
          </CardContent>
        </Card>

        {/* =====================================
            No properties found
        ===================================== */}

        {propertiesLoaded &&
          properties.length === 0 && (
            <EmptyState
              title="No GA4 properties found"
              description="Make sure your Google account has access to a Google Analytics 4 property."
              action={
                <Button
                  variant="outline"
                  onClick={() =>
                    window.open(
                      "https://analytics.google.com/",
                      "_blank",
                      "noopener,noreferrer"
                    )
                  }
                >
                  Open Google Analytics
                  <ExternalLink className="ml-2 h-4 w-4" />
                </Button>
              }
            />
          )}

        {/* =====================================
            Report date range
        ===================================== */}

        {properties.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Report date range
              </CardTitle>
            </CardHeader>

            <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="flex-1 space-y-2">
                <label
                  htmlFor="ga4-start-date"
                  className="text-sm font-medium"
                >
                  Start date
                </label>

                <input
                  id="ga4-start-date"
                  type="date"
                  value={startDate}
                  max={endDate}
                  onChange={(event) => {
                    setStartDate(event.target.value);
                    setReport(null);
                  }}
                  disabled={busy}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                />
              </div>

              <div className="flex-1 space-y-2">
                <label
                  htmlFor="ga4-end-date"
                  className="text-sm font-medium"
                >
                  End date
                </label>

                <input
                  id="ga4-end-date"
                  type="date"
                  value={endDate}
                  min={startDate}
                  max={formatDate(new Date())}
                  onChange={(event) => {
                    setEndDate(event.target.value);
                    setReport(null);
                  }}
                  disabled={busy}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                />
              </div>

              <Button
                onClick={loadReport}
                disabled={!selectedProperty || busy}
              >
                {loadingReport
                  ? "Loading report..."
                  : "Generate report"}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* =====================================
            Initial empty state
        ===================================== */}

        {!propertiesLoaded &&
          !loadingProperties &&
          !report && (
            <EmptyState
              title="Connect your analytics data"
              description="Load your Google Analytics properties to start viewing website traffic, engagement, and acquisition reports."
              action={
                <Button
                  onClick={loadProperties}
                  disabled={busy}
                >
                  Load GA4 properties
                </Button>
              }
            />
          )}

        {/* =====================================
            Analytics report
        ===================================== */}

        {report && (
          <>
            {/* Report heading */}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold">
                  Analytics overview
                </h2>

                <p className="text-sm text-muted-foreground">
                  {properties.find(
                    (property) =>
                      property.propertyId === selectedProperty
                  )?.displayName ?? selectedProperty}
                </p>
              </div>

              <Badge variant="secondary">
                {report.dateRange.startDate}
                {" – "}
                {report.dateRange.endDate}
              </Badge>
            </div>

            {/* Primary metrics */}

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Total users"
                value={formatNumber(
                  report.overview.totalUsers
                )}
                hint="Unique users"
              />

              <StatCard
                label="Sessions"
                value={formatNumber(
                  report.overview.sessions
                )}
                hint="Website sessions"
              />

              <StatCard
                label="Page views"
                value={formatNumber(
                  report.overview.pageViews
                )}
                hint="Total page views"
              />

              <StatCard
                label="Conversions"
                value={formatNumber(
                  report.overview.conversions
                )}
                hint="Recorded conversions"
              />
            </div>

            {/* Engagement metrics */}

            <div className="grid gap-4 sm:grid-cols-2">
              <StatCard
                label="Engagement rate"
                value={formatPercentage(
                  report.overview.engagementRate
                )}
                hint="Percentage of engaged sessions"
              />

              <StatCard
                label="Bounce rate"
                value={formatPercentage(
                  report.overview.bounceRate
                )}
                hint="Percentage of non-engaged sessions"
              />

              <StatCard
                label="Average session duration"
                value={formatDuration(
                  report.overview.averageSessionDuration
                )}
                hint="Average time per session"
              />

              <StatCard
                label="Reporting period"
                value={`${report.dailyTraffic.length} days`}
                hint="Days with returned traffic data"
              />
            </div>

            {/* =================================
                Daily traffic chart
            ================================= */}

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">
                  Daily website traffic
                </CardTitle>

                <BarChart3 className="h-5 w-5 text-muted-foreground" />
              </CardHeader>

              <CardContent>
                {report.dailyTraffic.length ? (
                  <div className="h-80 w-full">
                    <ResponsiveContainer
                      width="100%"
                      height="100%"
                    >
                      <LineChart
                        data={report.dailyTraffic}
                        margin={{
                          top: 10,
                          right: 12,
                          left: 0,
                          bottom: 5,
                        }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                        />

                        <XAxis
                          dataKey="date"
                          tick={{ fontSize: 11 }}
                          tickFormatter={formatChartDate}
                          minTickGap={24}
                        />

                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 11 }}
                          width={45}
                        />

                        <Tooltip
                          labelFormatter={(value) =>
                            `Date: ${value}`
                          }
                          formatter={(value, name) => [
                            formatNumber(Number(value)),
                            name,
                          ]}
                        />

                        <Line
                          type="monotone"
                          dataKey="users"
                          name="Users"
                          stroke="#2563eb"
                          strokeWidth={2}
                          dot={false}
                        />

                        <Line
                          type="monotone"
                          dataKey="sessions"
                          name="Sessions"
                          stroke="#16a34a"
                          strokeWidth={2}
                          dot={false}
                        />

                        <Line
                          type="monotone"
                          dataKey="pageViews"
                          name="Page views"
                          stroke="#d97706"
                          strokeWidth={2}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="py-12 text-center text-sm text-muted-foreground">
                    No daily traffic data is available for
                    this period.
                  </p>
                )}
              </CardContent>
            </Card>

            {/* =================================
                Top pages and acquisition
            ================================= */}

            <div className="grid gap-6 xl:grid-cols-2">

              {/* Top pages */}

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Top pages
                  </CardTitle>
                </CardHeader>

                <CardContent>
                  {report.topPages.length ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b text-left text-muted-foreground">
                            <th className="p-3 font-medium">
                              Page path
                            </th>

                            <th className="p-3 font-medium">
                              Views
                            </th>

                            <th className="p-3 font-medium">
                              Users
                            </th>
                          </tr>
                        </thead>

                        <tbody>
                          {report.topPages.map(
                            (page, index) => (
                              <tr
                                key={`${page.pagePath}-${index}`}
                                className="border-b last:border-0"
                              >
                                <td className="max-w-xs break-all p-3 font-medium">
                                  {page.pagePath}
                                </td>

                                <td className="p-3 tabular-nums">
                                  {formatNumber(
                                    page.pageViews
                                  )}
                                </td>

                                <td className="p-3 tabular-nums">
                                  {formatNumber(
                                    page.users
                                  )}
                                </td>
                              </tr>
                            )
                          )}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="py-8 text-sm text-muted-foreground">
                      No page data available.
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Traffic acquisition channels */}

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    Traffic acquisition channels
                  </CardTitle>
                </CardHeader>

                <CardContent>
                  {report.channels.length ? (
                    <div className="space-y-4">
                      {report.channels.map((channel) => {
                        const totalSessions =
                          report.channels.reduce(
                            (sum, item) =>
                              sum + item.sessions,
                            0
                          );

                        const percentage =
                          totalSessions > 0
                            ? (channel.sessions /
                                totalSessions) *
                              100
                            : 0;

                        return (
                          <div
                            key={channel.channel}
                            className="space-y-2"
                          >
                            <div className="flex items-center justify-between gap-3 text-sm">
                              <span className="font-medium">
                                {channel.channel}
                              </span>

                              <span className="text-muted-foreground tabular-nums">
                                {formatNumber(
                                  channel.sessions
                                )}{" "}
                                sessions
                              </span>
                            </div>

                            <div className="h-2 overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full bg-primary"
                                style={{
                                  width: `${percentage}%`,
                                }}
                              />
                            </div>

                            <p className="text-xs text-muted-foreground">
                              {formatNumber(channel.users)} users
                              {" · "}
                              {percentage.toFixed(1)}% of sessions
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="py-8 text-sm text-muted-foreground">
                      No acquisition channel data available.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Reporting disclaimer */}

            <p className="text-xs text-muted-foreground">
              Data is retrieved directly from your connected
              Google Analytics 4 property. Google reporting
              thresholds, processing delays, and property
              configuration may affect the available metrics.
            </p>
          </>
        )}
      </div>
    </AppShell>
  );
}