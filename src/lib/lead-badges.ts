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

/** Rótulo exibido do alerta (o valor salvo continua o mesmo). */
export function alertLabel(alert: FollowUpAlert): string {
  if (alert === "AÇÃO ATRASADA") return "Ação atrasada";
  if (alert === "RETOMAR CONTATO") return "Retomar contato";
  return alert;
}
