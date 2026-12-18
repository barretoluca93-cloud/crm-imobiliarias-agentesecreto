import { createFileRoute } from "@tanstack/react-router";
async function handle(request: Request) { const { agentConversationsApi } = await import("@/lib/agent-conversations-api.server"); return agentConversationsApi(request); }
export const Route = createFileRoute("/api/public/v1/conversas")({ server: { handlers: {
  OPTIONS: async () => { const { apiOptionsResponse } = await import("@/lib/api-auth.server"); return apiOptionsResponse(); },
  GET: ({ request }) => handle(request), POST: ({ request }) => handle(request),
} } });
