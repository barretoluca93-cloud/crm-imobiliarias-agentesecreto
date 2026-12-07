import { createFileRoute } from "@tanstack/react-router";
async function handle(request: Request, resource: string, id: string) { const { operationApi } = await import('@/lib/operations-api.server'); return operationApi(request, resource, id); }
export const Route = createFileRoute('/api/public/v1/$resource/$id')({ server: { handlers: {
  OPTIONS: async () => { const { apiOptionsResponse } = await import('@/lib/api-auth.server'); return apiOptionsResponse(); },
  GET: ({ request, params }) => handle(request, params.resource, params.id),
  PATCH: ({ request, params }) => handle(request, params.resource, params.id),
  PUT: ({ request, params }) => handle(request, params.resource, params.id),
  DELETE: ({ request, params }) => handle(request, params.resource, params.id),
} } });