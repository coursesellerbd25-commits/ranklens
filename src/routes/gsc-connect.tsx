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

function GSCConnect() {
  const [loading, setLoading] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");
  const [properties, setProperties] = useState<Property[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState("");

  async function getAccessToken() {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      throw new Error("Please log in to RankLens first.");
    }

    return session.access_token;
  }

  async function connectGoogle() {
    setConnecting(true);
    setError("");

    try {
      const token = await getAccessToken();

      const response = await fetch(
        "/api/google/search-console/connect",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.authorizationUrl) {
        throw new Error(data.error || "Could not connect Google.");
      }

      window.location.assign(data.authorizationUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection failed.");
      setConnecting(false);
    }
  }

  async function loadProperties() {
    setLoading(true);
    setError("");
    setLoaded(false);
    setProperties([]);
    setSelected("");

    try {
      const token = await getAccessToken();

      const response = await fetch(
        "/api/google/search-console/properties",
        {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not load properties.");
      }

      setProperties(data.properties ?? []);
      setLoaded(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load properties."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl p-8">
      <div className="space-y-4 rounded-xl border p-6">
        <h1 className="text-2xl font-bold">Google Search Console</h1>

        <p className="text-muted-foreground">
          Load the properties available to your connected Google account.
        </p>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={loadProperties}
            disabled={loading || connecting}
            className="rounded-lg bg-blue-600 px-5 py-3 text-white disabled:opacity-50"
          >
            {loading ? "Loading..." : "Load Properties"}
          </button>

          <button
            onClick={connectGoogle}
            disabled={loading || connecting}
            className="rounded-lg border px-5 py-3 disabled:opacity-50"
          >
            {connecting ? "Connecting..." : "Connect Google Account"}
          </button>
        </div>

        {error && <p className="text-red-500">{error}</p>}

        {loaded && properties.length === 0 && (
          <p>No Search Console properties were found for this account.</p>
        )}

        {properties.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">
              Available Properties ({properties.length})
            </h2>

            {properties.map((property) => (
              <button
                key={property.siteUrl}
                onClick={() => setSelected(property.siteUrl)}
                className={`block w-full rounded-lg border p-4 text-left ${
                  selected === property.siteUrl
                    ? "border-blue-600 bg-blue-50 text-blue-950"
                    : ""
                }`}
              >
                <span className="block font-medium">{property.siteUrl}</span>
                <span className="text-sm opacity-70">
                  {property.permissionLevel}
                </span>
              </button>
            ))}

            {selected && (
              <p className="text-sm">Selected: {selected}</p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}