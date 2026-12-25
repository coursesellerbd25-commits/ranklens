import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/gsc-connect")({
  component: GSCConnect,
});

type Property = {
  siteUrl: string;
  permissionLevel: string;
};

type Metrics = {
  clicks: number;
  impressions: number;
  ctr: number;
  position: number | null;
};

type Report = {
  siteUrl: string;
  dateRange: { startDate: string; endDate: string };
  summary: Metrics;
  topQueries: (Metrics & { query: string })[];
  topPages: (Metrics & { page: string })[];
  dailyPerformance: (Metrics & { date: string })[];
};

async function gscRequest(path: string, siteUrl?: string) {
  const { data, error } = await supabase.auth.getSession();

  if (error || !data.session) {
    throw new Error("Please log in to RankLens first.");
  }

  const response = await fetch(`/api/google/search-console/${path}`, {
    method: siteUrl ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${data.session.access_token}`,
      ...(siteUrl ? { "Content-Type": "application/json" } : {}),
    },
    body: siteUrl ? JSON.stringify({ siteUrl }) : undefined,
    cache: "no-store",
  });

  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.error || "Google request failed.");
  }

  return result;
}

function percent(value: number) {
  return `${(value * 100).toFixed(2)}%`;
}

function position(value: number | null) {
  return value == null ? "—" : value.toFixed(1);
}

function GSCConnect() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [selected, setSelected] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  async function loadProperties() {
    setBusy(true);
    setError("");
    setReport(null);
    setSelected("");
    setProperties([]);
    setLoaded(false);

    try {
      const data = await gscRequest("properties");
      setProperties(data.properties ?? []);
      setLoaded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load properties.");
    } finally {
      setBusy(false);
    }
  }

  async function loadPerformance() {
    if (!selected) return;

    setBusy(true);
    setError("");
    setReport(null);

    try {
      const data = await gscRequest("performance", selected);
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load performance.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <h1 className="text-2xl font-bold">Google Search Console</h1>

      <button
        onClick={loadProperties}
        disabled={busy}
        className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
      >
        {busy ? "Loading..." : "Load Properties"}
      </button>

      {error && <p role="alert" className="text-red-600">{error}</p>}

      {loaded && properties.length === 0 && (
        <p>No Search Console properties found.</p>
      )}

      {properties.length > 0 && (
        <div className="space-y-3 rounded-xl border p-4">
          <label htmlFor="gsc-property" className="block font-medium">
            Select a property
          </label>

          <select
            id="gsc-property"
            value={selected}
            disabled={busy}
            onChange={(event) => {
              setSelected(event.target.value);
              setReport(null);
              setError("");
            }}
            className="w-full rounded-lg border p-2"
          >
            <option value="">Choose a website</option>
            {properties.map((property) => (
              <option
                key={property.siteUrl}
                value={property.siteUrl}
                disabled={property.permissionLevel === "siteUnverifiedUser"}
              >
                {property.siteUrl} — {property.permissionLevel}
              </option>
            ))}
          </select>

          <button
            onClick={loadPerformance}
            disabled={!selected || busy}
            className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
          >
            {busy ? "Loading..." : "View Performance"}
          </button>
        </div>
      )}

      {report && (
        <section className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold">Search Performance</h2>
            <p className="text-sm">{report.siteUrl}</p>
            <p className="text-sm text-muted-foreground">
              {report.dateRange.startDate} to {report.dateRange.endDate}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["Clicks", report.summary.clicks.toLocaleString()],
              ["Impressions", report.summary.impressions.toLocaleString()],
              ["CTR", percent(report.summary.ctr)],
              ["Avg. position", position(report.summary.position)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border p-4">
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="text-2xl font-bold">{value}</p>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <h3 className="text-lg font-semibold">Top Search Queries</h3>
            {report.topQueries.length === 0 ? (
              <p>No query data for this period.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="p-2">Query</th>
                      <th className="p-2">Clicks</th>
                      <th className="p-2">Impressions</th>
                      <th className="p-2">CTR</th>
                      <th className="p-2">Position</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.topQueries.map((row) => (
                      <tr key={row.query} className="border-b">
                        <td className="p-2">{row.query}</td>
                        <td className="p-2">{row.clicks}</td>
                        <td className="p-2">{row.impressions}</td>
                        <td className="p-2">{percent(row.ctr)}</td>
                        <td className="p-2">{position(row.position)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-lg font-semibold">Top Pages</h3>
            {report.topPages.length === 0 ? (
              <p>No page data for this period.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="p-2">Page</th>
                      <th className="p-2">Clicks</th>
                      <th className="p-2">Impressions</th>
                      <th className="p-2">CTR</th>
                      <th className="p-2">Position</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.topPages.map((row) => (
                      <tr key={row.page} className="border-b">
                        <td className="break-all p-2">{row.page}</td>
                        <td className="p-2">{row.clicks}</td>
                        <td className="p-2">{row.impressions}</td>
                        <td className="p-2">{percent(row.ctr)}</td>
                        <td className="p-2">{position(row.position)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}