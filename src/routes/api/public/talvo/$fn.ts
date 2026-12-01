import { createFileRoute } from "@tanstack/react-router";

// Each handler verifies the bearer session and workspace membership itself.
async function dispatch(fn: string, request: Request): Promise<Response> {
  if (fn === "talvo-api") return (await import("@/server/talvo/api")).handleTalvo_api(request);
  if (fn === "talvo-workspace") return (await import("@/server/talvo/workspace")).handleTalvo_workspace(request);
  if (fn === "talvo-media") return (await import("@/server/talvo/media")).handleTalvo_media(request);
  return Response.json({ data: null, error: "Not found" }, { status: 404 });
}

export const Route = createFileRoute("/api/public/talvo/$fn")({
  server: {
    handlers: {
      POST: ({ request, params }) => dispatch(params.fn, request),
      OPTIONS: ({ request, params }) => dispatch(params.fn, request),
    },
  },
});
