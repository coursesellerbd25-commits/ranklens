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
  BarChart3,
  CalendarDays,
  ExternalLink,
  RefreshCw,
  Search,
} from "lucide-react";

import { AppShell, EmptyState, StatCard } from "@/components/app/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/search-console")({
  head: () => ({
    meta: [
      { title: "Search Console — RankLens" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SearchConsolePage,
});

type Property = {
  siteUrl: string;
  permissionLevel: string;
};

type MetricRow = {
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

type Report = {
  success: boolean;
  siteUrl: string;
  dateRange: {
    startDate: string;
    endDate: string;
  };
  summary: Omit<MetricRow, "position"> & {
    position: number | null;
  };
  topQueries: (MetricRow & { query: string })[];
  topPages: (MetricRow & { page: string })[];
  dailyPerformance: (MetricRow & { date: string })[];
};

type DatePreset = "7" | "28" | "90" | "180" | "custom";

const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: "7", label: "Last 7 days" },
  { value: "28", label: "Last 28 days" },
  { value: "90", label: "Last 3 months" },
  { value: "180", label: "Last 6 months" },
  { value: "custom", label: "Custom range" },
];

// Match the backend's three-day data delay.
function getLatestDate(): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - 3);
  return date.toISOString().slice(0, 10);
}

function getPresetRange(days: number) {
  const endDate = new Date(`${getLatestDate()}T00:00:00Z`);
  const startDate = new Date(endDate);

  startDate.setUTCDate(startDate.getUTCDate() - (days - 1));

  return {
    startDate: startDate.toISOString().slice(0, 10),
    endDate: endDate.toISOString().slice(0, 10),
  };
}

async function getSessionToken() {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error || !session) {
    throw new Error(
      "Your RankLens session has expired. Please sign in again.",
    );
  }

  return session.access_token;
}

async function requestGSC(
  endpoint: "properties" | "performance",
  options?: {
    siteUrl: string;
    startDate: string;
    endDate: string;
  },
  signal?: AbortSignal,
) {
  const accessToken = await getSessionToken();

  const response = await fetch(
    `/api/google/search-console/${endpoint}`,
    {
      method: endpoint === "performance" ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(options ? { "Content-Type": "application/json" } : {}),
      },
      body: options ? JSON.stringify(options) : undefined,
      cache: "no-store",
      signal,
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(
      result.error || "Google Search Console request failed.",
    );
  }

  return result;
}

function formatNumber(value: number) {
  return Number(value ?? 0).toLocaleString();
}

function formatCTR(value: number) {
  return `${(Number(value ?? 0) * 100).toFixed(2)}%`;
}

function formatPosition(value: number | null | undefined) {
  return value == null ? "—" : Number(value).toFixed(1);
}

function MetricTable({
  title,
  rows,
  type,
}: {
  title: string;
  rows: (MetricRow & { query?: string; page?: string })[];
  type: "query" | "page";
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>

      <CardContent>
        {!rows.length ? (
          <p className="text-sm text-muted-foreground">
            No data available for this period.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="p-3 font-medium">
                    {type === "query" ? "Search query" : "Page"}
                  </th>
                  <th className="p-3 font-medium">Clicks</th>
                  <th className="p-3 font-medium">Impressions</th>
                  <th className="p-3 font-medium">CTR</th>
                  <th className="p-3 font-medium">Position</th>
                </tr>
              </thead>

              <tbody>
                {rows.map((row, index) => (
                  <tr
                    key={`${type}-${row.query ?? row.page}-${index}`}
                    className="border-b last:border-0"
                  >
                    <td className="max-w-xs break-all p-3 font-medium">
                      {type === "query" ? row.query : row.page}
                    </td>
                    <td className="p-3 tabular-nums">
                      {formatNumber(row.clicks)}
                    </td>
                    <td className="p-3 tabular-nums">
                      {formatNumber(row.impressions)}
                    </td>
                    <td className="p-3 tabular-nums">
                      {formatCTR(row.ctr)}
                    </td>
                    <td className="p-3 tabular-nums">
                      {formatPosition(row.position)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SearchConsolePage() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [selectedProperty, setSelectedProperty] = useState("");
  const [report, setReport] = useState<Report | null>(null);

  const [loadingProperties, setLoadingProperties] = useState(false);
  const [loadingReport, setLoadingReport] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [propertiesLoaded, setPropertiesLoaded] = useState(false);

  const [propertyError, setPropertyError] = useState("");
  const [reportError, setReportError] = useState("");
  const [connectionError, setConnectionError] = useState("");

  const [preset, setPreset] = useState<DatePreset>("28");

  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const [dateRange, setDateRange] = useState(() =>
    getPresetRange(28),
  );

  const [refreshKey, setRefreshKey] = useState(0);
  const [chartMetric, setChartMetric] = useState<
    "clicks" | "impressions" | "ctr" | "position"
  >("clicks");

  const latestDate = getLatestDate();

  // Automatically fetch a report when the property or range changes.
  useEffect(() => {
    if (!selectedProperty) {
      setReport(null);
      setLoadingReport(false);
      return;
    }

    const controller = new AbortController();

    async function fetchReport() {
      setLoadingReport(true);
      setReportError("");
      setReport(null);

      try {
        const data = await requestGSC(
          "performance",
          {
            siteUrl: selectedProperty,
            startDate: dateRange.startDate,
            endDate: dateRange.endDate,
          },
          controller.signal,
        );

        if (!controller.signal.aborted) {
          setReport(data as Report);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setReportError(
            err instanceof Error
              ? err.message
              : "Could not retrieve Search Console data.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingReport(false);
        }
      }
    }

    void fetchReport();

    return () => controller.abort();
  }, [
    selectedProperty,
    dateRange.startDate,
    dateRange.endDate,
    refreshKey,
  ]);

  async function loadProperties() {
    setLoadingProperties(true);
    setPropertyError("");

    try {
      const data = await requestGSC("properties");

      const available: Property[] = (data.properties ?? []).filter(
        (property: Property) =>
          property.permissionLevel !== "siteUnverifiedUser",
      );

      setProperties(available);
      setPropertiesLoaded(true);

      setSelectedProperty((current) => {
        if (available.some((property) => property.siteUrl === current)) {
          return current;
        }

        const owner = available.find(
          (property) => property.permissionLevel === "siteOwner",
        );

        return owner?.siteUrl ?? available[0]?.siteUrl ?? "";
      });

      setRefreshKey((key) => key + 1);
    } catch (err) {
      setPropertyError(
        err instanceof Error
          ? err.message
          : "Could not load properties.",
      );
    } finally {
      setLoadingProperties(false);
    }
  }

  function changePreset(value: DatePreset) {
    setPreset(value);
    setReportError("");

    if (value === "custom") {
      setCustomStart(dateRange.startDate);
      setCustomEnd(dateRange.endDate);
      return;
    }

    setDateRange(getPresetRange(Number(value)));
  }

  function applyCustomRange() {
    setReportError("");

    if (!customStart || !customEnd) {
      setReportError("Select both a start date and an end date.");
      return;
    }

    if (customStart > customEnd) {
      setReportError("Start date must be before or equal to end date.");
      return;
    }

    if (customEnd > latestDate) {
      setReportError(`End date cannot be later than ${latestDate}.`);
      return;
    }

    const days =
      (new Date(`${customEnd}T00:00:00Z`).getTime() -
        new Date(`${customStart}T00:00:00Z`).getTime()) /
        86400000 +
      1;

    if (days > 480) {
      setReportError("Date range cannot exceed 480 days.");
      return;
    }

    setDateRange({
      startDate: customStart,
      endDate: customEnd,
    });

    setRefreshKey((key) => key + 1);
  }

  async function connectGoogle() {
    setConnecting(true);
    setConnectionError("");

    try {
      const accessToken = await getSessionToken();

      const response = await fetch(
        "/api/google/search-console/connect",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );

      const data = await response.json();

      if (!response.ok || !data.authorizationUrl) {
        throw new Error(
          data.error || "Could not start Google connection.",
        );
      }

      window.location.assign(data.authorizationUrl);
    } catch (err) {
      setConnectionError(
        err instanceof Error
          ? err.message
          : "Google connection failed.",
      );
      setConnecting(false);
    }
  }

  const busy = loadingProperties || loadingReport || connecting;

  const metricLabels = {
    clicks: "Clicks",
    impressions: "Impressions",
    ctr: "CTR",
    position: "Average position",
  };

  return (
    <AppShell
      title="Google Search Console"
      description="Monitor organic search performance and discover SEO opportunities."
      actions={
        <Button
          variant="outline"
          size="sm"
          onClick={loadProperties}
          disabled={busy}
        >
          <RefreshCw className="mr-2 h-4 w-4" />
          Refresh
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Google connection */}
        <Card>
          <CardContent className="flex flex-col justify-between gap-4 p-5 md:flex-row md:items-center">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-primary/10 p-3">
                <Search className="h-6 w-6 text-primary" />
              </div>

              <div>
                <h2 className="font-semibold">Search performance</h2>
                <p className="text-sm text-muted-foreground">
                  Connect your Google account and select a verified website.
                </p>

                <div className="mt-2">
                  <Badge variant="outline">
                    Google Search Console integration
                  </Badge>
                </div>
              </div>
            </div>

            <Button
              variant="outline"
              onClick={connectGoogle}
              disabled={busy}
            >
              {connecting ? "Connecting..." : "Connect Google account"}
              <ExternalLink className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>

        {connectionError && (
          <p role="alert" className="text-sm text-destructive">
            {connectionError}
          </p>
        )}

        {propertyError && (
          <p role="alert" className="text-sm text-destructive">
            {propertyError}
          </p>
        )}

        {/* Website property */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Website property
            </CardTitle>
          </CardHeader>

          <CardContent className="flex flex-col gap-3 sm:flex-row">
            <select
              value={selectedProperty}
              onChange={(event) => {
                setSelectedProperty(event.target.value);
                setReportError("");
              }}
              disabled={loadingProperties || !properties.length}
              className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Select a website property</option>

              {properties.map((property) => (
                <option
                  key={property.siteUrl}
                  value={property.siteUrl}
                >
                  {property.siteUrl} ({property.permissionLevel})
                </option>
              ))}
            </select>

            <Button
              variant="outline"
              onClick={loadProperties}
              disabled={busy}
            >
              {loadingProperties ? "Loading..." : "Load properties"}
            </Button>
          </CardContent>
        </Card>

        {!propertiesLoaded && (
          <EmptyState
            title="Connect your search data"
            description="Load your Google Search Console properties to view search performance."
            action={
              <Button onClick={loadProperties} disabled={busy}>
                {loadingProperties ? "Loading..." : "Load properties"}
              </Button>
            }
          />
        )}

        {propertiesLoaded && properties.length === 0 && (
          <EmptyState
            title="No verified properties found"
            description="Add and verify a website in Google Search Console, then refresh your properties."
            action={
              <Button asChild variant="outline">
                <a
                  href="https://search.google.com/search-console"
                  target="_blank"
                  rel="noreferrer"
                >
                  Open Google Search Console
                  <ExternalLink className="ml-2 h-4 w-4" />
                </a>
              </Button>
            }
          />
        )}

        {/* Date range filters */}
        {selectedProperty && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarDays className="h-5 w-5" />
                Date range
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {DATE_PRESETS.map((item) => (
                  <Button
                    key={item.value}
                    size="sm"
                    variant={
                      preset === item.value ? "default" : "outline"
                    }
                    onClick={() => changePreset(item.value)}
                  >
                    {item.label}
                  </Button>
                ))}
              </div>

              {preset === "custom" && (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                  <label className="flex flex-col gap-1 text-sm">
                    Start date
                    <input
                      type="date"
                      value={customStart}
                      max={customEnd || latestDate}
                      onChange={(event) =>
                        setCustomStart(event.target.value)
                      }
                      className="h-10 rounded-md border border-input bg-background px-3"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-sm">
                    End date
                    <input
                      type="date"
                      value={customEnd}
                      min={customStart || undefined}
                      max={latestDate}
                      onChange={(event) =>
                        setCustomEnd(event.target.value)
                      }
                      className="h-10 rounded-md border border-input bg-background px-3"
                    />
                  </label>

                  <Button onClick={applyCustomRange}>
                    Apply range
                  </Button>
                </div>
              )}

              <p className="text-sm text-muted-foreground">
                Selected period: {dateRange.startDate} to{" "}
                {dateRange.endDate}
              </p>

              <p className="text-xs text-muted-foreground">
                The most recent 3 days are excluded to allow Google
                Search Console data to finalize.
              </p>
            </CardContent>
          </Card>
        )}

        {reportError && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
          >
            {reportError}
          </div>
        )}

        {loadingReport && (
          <Card>
            <CardContent className="flex items-center justify-center gap-2 p-8 text-sm text-muted-foreground">
              <RefreshCw className="h-4 w-4 animate-spin" />
              Loading search performance...
            </CardContent>
          </Card>
        )}

        {/* Performance report */}
        {report && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold">
                  Performance overview
                </h2>
                <p className="text-sm text-muted-foreground">
                  {report.siteUrl}
                </p>
              </div>

              <Badge variant="secondary">
                {report.dateRange.startDate} – {report.dateRange.endDate}
              </Badge>
            </div>

            {/* Summary metrics */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Total clicks"
                value={formatNumber(report.summary.clicks)}
                hint="Organic Google clicks"
              />

              <StatCard
                label="Impressions"
                value={formatNumber(report.summary.impressions)}
                hint="Search result appearances"
              />

              <StatCard
                label="Average CTR"
                value={formatCTR(report.summary.ctr)}
                hint="Clicks divided by impressions"
              />

              <StatCard
                label="Average position"
                value={formatPosition(report.summary.position)}
                hint="Average Google search position"
              />
            </div>

            {/* Interactive performance chart */}
            <Card>
              <CardHeader className="space-y-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">
                    Performance over time
                  </CardTitle>

                  <BarChart3 className="h-5 w-5 text-muted-foreground" />
                </div>

                <div className="flex flex-wrap gap-2">
                  {(
                    ["clicks", "impressions", "ctr", "position"] as const
                  ).map((metric) => (
                    <Button
                      key={metric}
                      size="sm"
                      variant={
                        chartMetric === metric ? "default" : "outline"
                      }
                      onClick={() => setChartMetric(metric)}
                    >
                      {metricLabels[metric]}
                    </Button>
                  ))}
                </div>
              </CardHeader>

              <CardContent>
                {report.dailyPerformance.length ? (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={report.dailyPerformance}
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
                          tickFormatter={(value: string) =>
                            value.slice(5)
                          }
                          minTickGap={24}
                        />

                        <YAxis
                          allowDecimals={
                            chartMetric === "ctr" ||
                            chartMetric === "position"
                          }
                          tick={{ fontSize: 11 }}
                          width={55}
                          tickFormatter={(value: number) =>
                            chartMetric === "ctr"
                              ? formatCTR(value)
                              : formatNumber(value)
                          }
                        />

                        <Tooltip
                          labelFormatter={(value) => `Date: ${value}`}
                          formatter={(value) => [
                            chartMetric === "ctr"
                              ? formatCTR(Number(value))
                              : chartMetric === "position"
                                ? formatPosition(Number(value))
                                : formatNumber(Number(value)),
                            metricLabels[chartMetric],
                          ]}
                        />

                        <Line
                          type="monotone"
                          dataKey={chartMetric}
                          name={metricLabels[chartMetric]}
                          stroke="hsl(var(--primary))"
                          strokeWidth={2.5}
                          dot={false}
                          activeDot={{ r: 5 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="py-12 text-center text-sm text-muted-foreground">
                    No daily data is available for this period.
                  </p>
                )}
              </CardContent>
            </Card>

            <MetricTable
              title="Top search queries"
              rows={report.topQueries}
              type="query"
            />

            <MetricTable
              title="Top-performing pages"
              rows={report.topPages}
              type="page"
            />

            <p className="text-xs text-muted-foreground">
              Search Console data may be delayed, anonymized or incomplete.
              Metrics are supplied by Google and are not estimates
              from RankLens.
            </p>
          </>
        )}
      </div>
    </AppShell>
  );
}