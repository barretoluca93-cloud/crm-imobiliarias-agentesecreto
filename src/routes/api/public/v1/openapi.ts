import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute('/api/public/v1/openapi')({ server: { handlers: {
  OPTIONS: async () => { const { apiOptionsResponse } = await import('@/lib/api-auth.server'); return apiOptionsResponse(); },
  GET: async ({ request }) => {
    const { apiJson } = await import('@/lib/api-auth.server');
    const { buildOpenApiDocument } = await import('@/lib/openapi');
    return apiJson(buildOpenApiDocument(new URL('/api/public/v1', request.url).toString()));
  },
} } });
