import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute(
  "/api/google/search-console/callback"
)({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);

        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        const error = url.searchParams.get("error");

        if (error) {
          return Response.json(
            { error: "Google authorization was denied." },
            { status: 400 }
          );
        }

        if (!code || !state) {
          return Response.json(
            { error: "Missing authorization code or state." },
            { status: 400 }
          );
        }

        return Response.json({
          message: "Google OAuth callback reached.",
        });
      },
    },
  },
});