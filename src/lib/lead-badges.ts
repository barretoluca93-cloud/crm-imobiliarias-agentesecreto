import type { FollowUpAlert } from "@/lib/crm-constants";

export function alertBadgeClass(alert: FollowUpAlert): string {
  if (alert === "AÇÃO ATRASADA") return "crm-badge-danger";
  if (alert === "RETOMAR CONTATO") return "crm-badge-warn";
  return "crm-badge-ok";
}

export function tempBadgeClass(temp: string): string {
  if (temp === "Quente") return "crm-badge-danger";
  if (temp === "Morno") return "crm-badge-warn";
  return "crm-badge-cold";
}
