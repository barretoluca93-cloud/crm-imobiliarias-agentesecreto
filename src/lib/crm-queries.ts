import { getMyProfileFn } from "@/lib/profile.functions";
import { getBillingStatusFn } from "@/lib/billing.functions";
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { getAccountPlanFn } from "@/lib/plans.functions";
import { getWorkspaceAccessFn, getWorkspaceDataFn, listApiKeysFn } from "@/lib/crm.functions";
import { getWorkspaceUsersFn } from "@/lib/users.functions";
import { listWorkspacesFn } from "@/lib/workspaces.functions";
import { resolveWorkspaceId } from "@/lib/workspace-selection";
import { DEFAULT_LISTS, LIST_CATEGORIES, type ListCategoryKey } from "@/lib/crm-constants";

export const workspacesQueryOptions = queryOptions({
  queryKey: ["crm", "workspaces"],
  queryFn: () => listWorkspacesFn(),
});

export async function resolveSelectedWorkspace(queryClient: QueryClient): Promise<string> {
  const workspaces = await queryClient.ensureQueryData(workspacesQueryOptions);
  return workspaces.length ? resolveWorkspaceId(workspaces) : "";
}

export async function loadSelectedWorkspace(queryClient: QueryClient): Promise<string> {
  const workspaceId = await resolveSelectedWorkspace(queryClient);
  if (workspaceId) await queryClient.ensureQueryData(workspaceQueryOptions(workspaceId));
  return workspaceId;
}

export const accessQueryOptions = (workspaceId: string) => queryOptions({
  queryKey: ["crm", "access", workspaceId],
  queryFn: () => getWorkspaceAccessFn({ data: { workspaceId } }),
});

export const usersQueryOptions = (workspaceId: string) => queryOptions({
  queryKey: ["crm", "users", workspaceId],
  queryFn: () => getWorkspaceUsersFn({ data: { workspaceId } }),
});

export const workspaceQueryOptions = (workspaceId: string) => queryOptions({
  queryKey: ["crm", "workspace", workspaceId],
  queryFn: () => getWorkspaceDataFn({ data: { workspaceId } }),
});

export const apiKeysQueryOptions = (workspaceId: string) => queryOptions({
  queryKey: ["crm", "api-keys", workspaceId],
  queryFn: () => listApiKeysFn({ data: { workspaceId } }),
});

export interface ListOptionRow {
  id: string;
  category: string;
  label: string;
  sort_order: number;
}

export function groupListOptions(rows: readonly ListOptionRow[]): Record<ListCategoryKey, ListOptionRow[]> {
  const grouped = {} as Record<ListCategoryKey, ListOptionRow[]>;
  for (const cat of LIST_CATEGORIES) {
    grouped[cat.key] = [];
  }
  for (const row of rows) {
    const key = row.category as ListCategoryKey;
    if (grouped[key]) {
      grouped[key].push(row);
    }
  }
  return grouped;
}

export function getOptionLabels(rows: readonly ListOptionRow[], category: ListCategoryKey): string[] {
  const filtered = rows.filter((r) => r.category === category).map((r) => r.label);
  return filtered.length > 0 ? filtered : [...DEFAULT_LISTS[category]];
}

export const billingStatusQueryOptions = (workspaceId: string) => queryOptions({
  queryKey: ["crm", "billing", workspaceId],
  queryFn: () => getBillingStatusFn({ data: { workspaceId } }),
});

export const accountPlanQueryOptions = (workspaceId: string) => queryOptions({
  queryKey: ["crm", "plan", workspaceId],
  queryFn: () => getAccountPlanFn({ data: { workspaceId } }),
});

export const myProfileQueryOptions = queryOptions({
  queryKey: ["crm", "profile"],
  queryFn: () => getMyProfileFn(),
});
