import { queryOptions } from "@tanstack/react-query";
import { getWorkspaceAccessFn, getWorkspaceDataFn, listApiKeysFn } from "@/lib/crm.functions";
import { getWorkspaceUsersFn } from "@/lib/users.functions";
import { DEFAULT_LISTS, LIST_CATEGORIES, type ListCategoryKey } from "@/lib/crm-constants";

export const accessQueryOptions = queryOptions({
  queryKey: ["crm", "access"],
  queryFn: () => getWorkspaceAccessFn(),
});

export const usersQueryOptions = queryOptions({
  queryKey: ["crm", "users"],
  queryFn: () => getWorkspaceUsersFn(),
});

export const workspaceQueryOptions = queryOptions({
  queryKey: ["crm", "workspace"],
  queryFn: () => getWorkspaceDataFn(),
});

export const apiKeysQueryOptions = queryOptions({
  queryKey: ["crm", "api-keys"],
  queryFn: () => listApiKeysFn(),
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