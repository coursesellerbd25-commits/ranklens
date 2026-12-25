import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/gsc-connect")({
  component: GSCConnect,
});

function GSCConnect() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function connectGoogle() {
    setLoading(true);
    setError("");

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        throw new Error("Please log in to RankLens first.");
      }

      const response = await fetch(
        "/api/google/search-console/connect",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.authorizationUrl) {
        throw new Error(
          data.error || "Could not connect Google."
        );
      }

      window.location.assign(data.authorizationUrl);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong."
      );
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-xl p-8">
      <div className="rounded-xl border p-6 space-y-4">
        <h1 className="text-2xl font-bold">
          Google Search Console
        </h1>

        <p className="text-muted-foreground">
          Connect your Google account to import search
          performance data into RankLens.
        </p>

        <button
          onClick={connectGoogle}
          disabled={loading}
          className="rounded-lg bg-blue-600 px-5 py-3
                     text-white disabled:opacity-50"
        >
          {loading
            ? "Connecting..."
            : "Connect Google Search Console"}
        </button>

        {error && (
          <p className="text-red-500">{error}</p>
        )}
      </div>
    </main>
  );
}