import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Lightbulb,
  RefreshCw,
  Search,
  Target,
  TrendingUp,
  AlertCircle,
  Globe,
  Loader2,
} from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { supabase } from "@/integrations/supabase/client";

import { analyzeOpportunities } from "@/lib/seo-opportunities/analyze";

import type {
  SearchMetric,
  SeoOpportunity,
  OpportunityPriority,
  OpportunityType,
} from "@/lib/seo-opportunities/types";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute(
  "/_authenticated/seo-opportunities"
)({
  component: SeoOpportunitiesPage,
});

type Property = {
  siteUrl: string;
  permissionLevel: string;
};

type PerformanceResponse = {
  success: boolean;
  siteUrl: string;
  dateRange: {
    startDate: string;
    endDate: string;
  };
  opportunityQueries: SearchMetric[];
  opportunityPages: SearchMetric[];
  error?: string;
};

type Analysis = ReturnType<typeof analyzeOpportunities>;

const EMPTY_ANALYSIS: Analysis = {
  opportunities: [],
  summary: {
    total: 0,
    high: 0,
    medium: 0,
    low: 0,
  },
};

const TYPE_LABELS: Record<OpportunityType, string> = {
  low_ctr: "Low CTR",
  ranking: "Ranking opportunity",
  quick_win: "Quick win",
  content_expansion: "Content expansion",
  underperforming_page: "Underperforming page",
};

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function getLatestDate(): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - 3);
  return formatDate(date);
}

function getStartDate(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - 3 - (days - 1));
  return formatDate(date);
}

function formatNumber(value: number): string {
  return value.toLocaleString();
}

function formatCtr(value: number): string {
  return `${(value * 100).toFixed(2)}%`;
}

function priorityClass(priority: OpportunityPriority): string {
  switch (priority) {
    case "high":
      return "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300";

    case "medium":
      return "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300";

    default:
      return "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300";
  }
}

async function getAccessToken(): Promise<string> {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error || !session?.access_token) {
    throw new Error("Please log in to RankLens.");
  }

  return session.access_token;
}

function OpportunityCard({
  item,
}: {
  item: SeoOpportunity;
}) {
  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="outline">
            {TYPE_LABELS[item.type]}
          </Badge>

          <Badge className={priorityClass(item.priority)}>
            {item.priority.toUpperCase()} PRIORITY
          </Badge>
        </div>

        <CardTitle className="break-words text-lg">
          {item.target}
        </CardTitle>

        <p className="text-sm text-muted-foreground">
          {item.targetType === "keyword" ? "Keyword" : "Page URL"}
        </p>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Clicks</p>
            <p className="text-lg font-semibold">
              {formatNumber(item.clicks)}
            </p>
          </div>

          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Impressions</p>
            <p className="text-lg font-semibold">
              {formatNumber(item.impressions)}
            </p>
          </div>

          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">CTR</p>
            <p className="text-lg font-semibold">
              {formatCtr(item.ctr)}
            </p>
          </div>

          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Position</p>
            <p className="text-lg font-semibold">
              {item.position.toFixed(1)}
            </p>
          </div>
        </div>

        <div>
          <h4 className="mb-1 font-semibold">
            Why this opportunity?
          </h4>

          <p className="text-sm text-muted-foreground">
            {item.reason}
          </p>
        </div>

        <div className="rounded-lg border bg-muted/40 p-4">
          <div className="mb-2 flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-amber-500" />

            <h4 className="font-semibold">
              Recommended action
            </h4>
          </div>

          <p className="text-sm">
            {item.recommendation}
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">
              Opportunity score
            </span>

            <span className="font-semibold">
              {item.score}/100
            </span>
          </div>

          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${item.score}%` }}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SeoOpportunitiesPage() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [siteUrl, setSiteUrl] = useState("");

  const [days, setDays] = useState("28");
  const [startDate, setStartDate] = useState(getStartDate(28));
  const [endDate, setEndDate] = useState(getLatestDate());

  const [priority, setPriority] = useState("all");
  const [targetType, setTargetType] = useState("all");
  const [opportunityType, setOpportunityType] = useState("all");
  const [search, setSearch] = useState("");

  const [analysis, setAnalysis] =
    useState<Analysis>(EMPTY_ANALYSIS);

  const [loadingProperties, setLoadingProperties] = useState(true);
  const [loading, setLoading] = useState(false);
  const [hasAnalyzed, setHasAnalyzed] = useState(false);
  const [error, setError] = useState("");

  // Load connected Google Search Console properties
  useEffect(() => {
    let active = true;

    async function loadProperties() {
      try {
        const token = await getAccessToken();

        const response = await fetch(
          "/api/google/search-console/properties",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error ?? "Failed to load properties."
          );
        }

        const list: Property[] =
          data.properties ?? data.siteEntry ?? [];

        if (!active) return;

        setProperties(list);

        if (list.length > 0) {
          setSiteUrl(list[0].siteUrl);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load properties."
          );
        }
      } finally {
        if (active) setLoadingProperties(false);
      }
    }

    void loadProperties();

    return () => {
      active = false;
    };
  }, []);

  function changeDateRange(value: string) {
    setDays(value);

    if (value !== "custom") {
      setStartDate(getStartDate(Number(value)));
      setEndDate(getLatestDate());
    }

    setHasAnalyzed(false);
    setAnalysis(EMPTY_ANALYSIS);
  }

  async function runAnalysis() {
    if (!siteUrl) {
      setError("Select a Search Console property.");
      return;
    }

    if (!startDate || !endDate || startDate > endDate) {
      setError("Please select a valid date range.");
      return;
    }

    setLoading(true);
    setError("");
    setHasAnalyzed(false);
    setAnalysis(EMPTY_ANALYSIS);

    try {
      const token = await getAccessToken();

      const response = await fetch(
        "/api/google/search-console/performance",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            siteUrl,
            startDate,
            endDate,
          }),
        }
      );

      const data: PerformanceResponse = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.error ?? "Failed to analyze Search Console data."
        );
      }

      const result = analyzeOpportunities(
        data.opportunityQueries ?? [],
        data.opportunityPages ?? []
      );

      setAnalysis(result);
      setHasAnalyzed(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "SEO opportunity analysis failed."
      );
    } finally {
      setLoading(false);
    }
  }

  const filteredOpportunities = analysis.opportunities.filter(
    (item) => {
      const matchesPriority =
        priority === "all" || item.priority === priority;

      const matchesTarget =
        targetType === "all" || item.targetType === targetType;

      const matchesType =
        opportunityType === "all" || item.type === opportunityType;

      const matchesSearch = item.target
        .toLowerCase()
        .includes(search.toLowerCase());

      return (
        matchesPriority &&
        matchesTarget &&
        matchesType &&
        matchesSearch
      );
    }
  );

  return (
  <AppShell
    title="SEO Opportunities"
    description="Discover actionable SEO improvements using Google Search Console data."
  >
    <div className="space-y-6 p-4 md:p-6">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Lightbulb className="h-7 w-7 text-primary" />

            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">
              SEO Opportunities
            </h1>
          </div>

          <p className="mt-2 text-muted-foreground">
            Discover actionable SEO improvements using real
            Google Search Console data.
          </p>
        </div>
      </div>

      {/* Property and date selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Globe className="h-5 w-5" />
            Analysis settings
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">
                Search Console property
              </label>

              <Select
                value={siteUrl}
                disabled={loadingProperties || loading}
                onValueChange={(value) => {
                  setSiteUrl(value);
                  setHasAnalyzed(false);
                  setAnalysis(EMPTY_ANALYSIS);
                }}
              >
                <SelectTrigger>
                  <SelectValue
                    placeholder={
                      loadingProperties
                        ? "Loading properties..."
                        : "Select a property"
                    }
                  />
                </SelectTrigger>

                <SelectContent>
                  {properties.map((property) => (
                    <SelectItem
                      key={property.siteUrl}
                      value={property.siteUrl}
                    >
                      {property.siteUrl}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">
                Date range
              </label>

              <Select
                value={days}
                disabled={loading}
                onValueChange={changeDateRange}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="7">Last 7 days</SelectItem>
                  <SelectItem value="28">Last 28 days</SelectItem>
                  <SelectItem value="90">Last 90 days</SelectItem>
                  <SelectItem value="180">Last 180 days</SelectItem>
                  <SelectItem value="custom">Custom range</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {days === "custom" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="text-sm font-medium">
                  Start date
                </label>

                <Input
                  type="date"
                  value={startDate}
                  max={endDate}
                  disabled={loading}
                  onChange={(event) => {
                    setStartDate(event.target.value);
                    setHasAnalyzed(false);
                    setAnalysis(EMPTY_ANALYSIS);
                  }}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">
                  End date
                </label>

                <Input
                  type="date"
                  value={endDate}
                  min={startDate}
                  max={getLatestDate()}
                  disabled={loading}
                  onChange={(event) => {
                    setEndDate(event.target.value);
                    setHasAnalyzed(false);
                    setAnalysis(EMPTY_ANALYSIS);
                  }}
                />
              </div>
            </div>
          )}

          <p className="text-sm text-muted-foreground">
            Analysis period: {startDate} — {endDate}
          </p>

          <Button
            onClick={runAnalysis}
            disabled={!siteUrl || loading || loadingProperties}
          >
            {loading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="mr-2 h-4 w-4" />
            )}

            {loading ? "Analyzing..." : "Analyze opportunities"}
          </Button>
        </CardContent>
      </Card>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          <AlertCircle className="h-5 w-5 shrink-0" />
          {error}
        </div>
      )}

      {/* No connected properties */}
      {!loadingProperties && properties.length === 0 && !error && (
        <Card>
          <CardContent className="p-6 text-center">
            <Globe className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />

            <p className="font-medium">
              No Search Console properties found.
            </p>

            <p className="mt-2 text-sm text-muted-foreground">
              Connect Google Search Console first.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Analysis results */}
      {hasAnalyzed && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4">
                <div className="mb-2 flex items-center gap-2 text-muted-foreground">
                  <Lightbulb className="h-4 w-4" />
                  <span className="text-sm">Total</span>
                </div>

                <p className="text-3xl font-bold">
                  {analysis.summary.total}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="mb-2 flex items-center gap-2 text-red-600">
                  <Target className="h-4 w-4" />
                  <span className="text-sm">High priority</span>
                </div>

                <p className="text-3xl font-bold text-red-600">
                  {analysis.summary.high}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="mb-2 flex items-center gap-2 text-amber-600">
                  <TrendingUp className="h-4 w-4" />
                  <span className="text-sm">Medium priority</span>
                </div>

                <p className="text-3xl font-bold text-amber-600">
                  {analysis.summary.medium}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="mb-2 flex items-center gap-2 text-blue-600">
                  <Search className="h-4 w-4" />
                  <span className="text-sm">Low priority</span>
                </div>

                <p className="text-3xl font-bold text-blue-600">
                  {analysis.summary.low}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Filters */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                Filter opportunities
              </CardTitle>
            </CardHeader>

            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Input
                  placeholder="Search keyword or URL..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />

                <Select
                  value={priority}
                  onValueChange={setPriority}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Priority" />
                  </SelectTrigger>

                  <SelectContent>
                    <SelectItem value="all">All priorities</SelectItem>
                    <SelectItem value="high">High priority</SelectItem>
                    <SelectItem value="medium">Medium priority</SelectItem>
                    <SelectItem value="low">Low priority</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={targetType}
                  onValueChange={setTargetType}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Target" />
                  </SelectTrigger>

                  <SelectContent>
                    <SelectItem value="all">All targets</SelectItem>
                    <SelectItem value="keyword">Keywords</SelectItem>
                    <SelectItem value="page">Pages</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={opportunityType}
                  onValueChange={setOpportunityType}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Opportunity type" />
                  </SelectTrigger>

                  <SelectContent>
                    <SelectItem value="all">All types</SelectItem>
                    <SelectItem value="low_ctr">Low CTR</SelectItem>
                    <SelectItem value="quick_win">Quick wins</SelectItem>
                    <SelectItem value="content_expansion">
                      Content expansion
                    </SelectItem>
                    <SelectItem value="underperforming_page">
                      Underperforming pages
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {/* Opportunity cards */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">
                Recommended opportunities
              </h2>

              <span className="text-sm text-muted-foreground">
                {filteredOpportunities.length} results
              </span>
            </div>

            {filteredOpportunities.length === 0 ? (
              <Card>
                <CardContent className="p-6 text-center text-muted-foreground">
                  No opportunities match the current analysis or filters.
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4 xl:grid-cols-2">
                {filteredOpportunities.map((item) => (
                  <OpportunityCard
                    key={item.id}
                    item={item}
                  />
                ))}
              </div>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            Recommendations are based on rule-based analysis of up to
            1,000 queries and 1,000 pages returned by Google. Scores
            are prioritization estimates, not guaranteed ranking gains.
          </p>
        </>
      )}
    </div>
    </AppShell>
  );
}