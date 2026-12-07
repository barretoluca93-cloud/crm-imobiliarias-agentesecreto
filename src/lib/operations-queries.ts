import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { getOperationsFn, getLookupsFn, getInsightsDataFn, getAuditFn } from "@/lib/operations.functions";
import { resolveSelectedWorkspace, workspaceQueryOptions } from "@/lib/crm-queries";
import type { Resource } from "@/lib/operations";
export const operationOptions = (workspaceId: string, resource: Resource, page = 1, search = "", status?: string) => queryOptions({
  queryKey: ["crm", "operations", workspaceId, resource, page, search, status ?? ""],
  queryFn: () => getOperationsFn({ data: { workspaceId, resource, page, limit: 50, search, ...(status ? { status } : {}) } }),
});
export const lookupOptions = (workspaceId: string) => queryOptions({ queryKey: ["crm", "lookups", workspaceId], queryFn: () => getLookupsFn({ data: { workspaceId } }) });
export const insightsOptions = (workspaceId: string) => queryOptions({ queryKey: ["crm", "insights", workspaceId], queryFn: () => getInsightsDataFn({ data: { workspaceId } }) });
export const auditOptions = (workspaceId: string, recordId?: string, page = 1) => queryOptions({ queryKey: ["crm", "audit", workspaceId, recordId ?? "", page], queryFn: () => getAuditFn({ data: { workspaceId, page, ...(recordId ? { recordId } : {}) } }) });
export async function loadOperations(queryClient: QueryClient, resource: Resource) {
  const workspaceId = await resolveSelectedWorkspace(queryClient);
  if (!workspaceId) return;
  await Promise.all([queryClient.ensureQueryData(operationOptions(workspaceId, resource)), queryClient.ensureQueryData(lookupOptions(workspaceId))]);
}
export async function loadInsights(queryClient: QueryClient) {
  const workspaceId = await resolveSelectedWorkspace(queryClient);
  if (!workspaceId) return;
  await Promise.all([queryClient.ensureQueryData(workspaceQueryOptions(workspaceId)), queryClient.ensureQueryData(insightsOptions(workspaceId))]);
}