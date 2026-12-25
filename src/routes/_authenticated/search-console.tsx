
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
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
  ExternalLink,
  Globe,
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
  summary: MetricRow;
  topQueries: (MetricRow & { query: string })[];
  topPages: (MetricRow & { page: string })[];
  dailyPerformance: (MetricRow & { date: string })[];
};

async function getSessionToken() {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error || !session) {
    throw new Error("Your RankLens session has expired. Please sign in again.");
  }

  return session.access_token;
}

async function requestGSC(
  endpoint: "properties" | "performance",
  siteUrl?: string,
) {
  const accessToken = await getSessionToken();

  const response = await fetch(
    `/api/google/search-console/${endpoint}`,
    {
      method: siteUrl ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(siteUrl ? { "Content-Type": "application/json" } : {}),
      },
      body: siteUrl ? JSON.stringify({ siteUrl }) : undefined,
      cache: "no-store",
    },
  );

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.error || "Google Search Console request failed.");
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
  const [error, setError] = useState("");
  const [propertiesLoaded, setPropertiesLoaded] = useState(false);

  async function loadProperties() {
    setLoadingProperties(true);
    setError("");
    setReport(null);

    try {
      const data = await requestGSC("properties");

      setProperties(data.properties ?? []);
      setPropertiesLoaded(true);

      if (data.properties?.length) {
        const ownerProperty = data.properties.find(
          (property: Property) =>
            property.permissionLevel === "siteOwner",
        );

        const availableProperty = ownerProperty ?? data.properties[0];

        setSelectedProperty(availableProperty.siteUrl);
      } else {
        setSelectedProperty("");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load properties.",
      );
    } finally {
      setLoadingProperties(false);
    }
  }

  async function loadReport() {
    if (!selectedProperty) return;

    setLoadingReport(true);
    setError("");
    setReport(null);

    try {
      const data = await requestGSC("performance", selectedProperty);
      setReport(data as Report);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not retrieve Search Console data.",
      );
    } finally {
      setLoadingReport(false);
    }
  }

  async function connectGoogle() {
    setConnecting(true);
    setError("");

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
        throw new Error(data.error || "Could not start Google connection.");
      }

      window.location.assign(data.authorizationUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Google connection failed.",
      );
      setConnecting(false);
    }
  }

  const busy = loadingProperties || loadingReport || connecting;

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
              Connect Google account
              <ExternalLink className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
          >
            {error}
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Website property</CardTitle>
          </CardHeader>

          <CardContent className="flex flex-col gap-3 sm:flex-row">
            <select
              value={selectedProperty}
              onChange={(event) => {
                setSelectedProperty(event.target.value);
                setReport(null);
                setError("");
              }}
              disabled={busy || !properties.length}
              className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">
                {propertiesLoaded
                  ? "No property selected"
                  : "Load your Search Console properties"}
              </option>

              {properties.map((property) => (
                <option
                  key={property.siteUrl}
                  value={property.siteUrl}
                  disabled={
                    property.permissionLevel === "siteUnverifiedUser"
                  }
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

            <Button
              onClick={loadReport}
              disabled={!selectedProperty || busy}
            >
              {loadingReport ? "Loading..." : "View performance"}
            </Button>
          </CardContent>
        </Card>

        {!propertiesLoaded && !report && (
          <EmptyState
            title="Connect your search data"
            description="Load your Google Search Console properties to start viewing clicks, impressions, search queries and page performance."
            action={
              <Button onClick={loadProperties} disabled={busy}>
                {loadingProperties ? "Loading..." : "Load properties"}
              </Button>
            }
          />
        )}

        {propertiesLoaded && properties.length === 0 && (
          <EmptyState
            title="No Search Console properties found"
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

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-base">
                  Organic clicks over time
                </CardTitle>
                <BarChart3 className="h-5 w-5 text-muted-foreground" />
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
                          allowDecimals={false}
                          tick={{ fontSize: 11 }}
                          width={40}
                        />

                        <Tooltip
                          labelFormatter={(value) => `Date: ${value}`}
                          formatter={(value) => [
                            formatNumber(Number(value)),
                            "Clicks",
                          ]}
                        />

                        <Line
                          type="monotone"
                          dataKey="clicks"
                          name="Clicks"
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
                    No daily click data is available for this period yet.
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
              Metrics are supplied by Google and are not estimates from RankLens.
            </p>
          </>
        )}
      </div>
    </AppShell>
  );
}
