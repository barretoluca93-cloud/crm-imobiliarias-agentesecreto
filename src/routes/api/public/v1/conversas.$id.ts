import { createFileRoute } from "@tanstack/react-router";
async function handle(request: Request, id: string) { const { agentConversationsApi } = await import("@/lib/agent-conversations-api.server"); return agentConversationsApi(request, id); }
export const Route = createFileRoute("/api/public/v1/conversas/$id")({ server: { handlers: {
  OPTIONS: async () => { const { apiOptionsResponse } = await import("@/lib/api-auth.server"); return apiOptionsResponse(); },
  GET: ({ request, params }) => handle(request, params.id), PATCH: ({ request, params }) => handle(request, params.id), DELETE: ({ request, params }) => handle(request, params.id),
} } });
