import { createFileRoute } from "@tanstack/react-router";
async function handle(request: Request, resource: string) { const { operationApi } = await import('@/lib/operations-api.server'); return operationApi(request, resource); }
export const Route = createFileRoute('/api/public/v1/$resource')({ server: { handlers: {
  OPTIONS: async () => { const { apiOptionsResponse } = await import('@/lib/api-auth.server'); return apiOptionsResponse(); },
  GET: ({ request, params }) => handle(request, params.resource),
  POST: ({ request, params }) => handle(request, params.resource),
} } });