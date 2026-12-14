type AuditRow = Record<string, unknown>;

export const AUDIT_ENTITY_LABELS: Record<string, string> = {
  crm_leads: "Lead", crm_properties: "Imóvel", crm_brokers: "Corretor", crm_pipelines: "Funil", crm_activities: "Atividade",
  crm_proposals: "Proposta", crm_goals: "Meta", crm_consents: "Consentimento", crm_privacy_requests: "Solicitação LGPD",
  crm_workspaces: "Configuração do empreendimento", crm_lead_columns: "Coluna de leads", crm_list_options: "Opção de lista",
  crm_context_items: "Contexto", crm_workspace_members: "Usuário e acesso", crm_api_keys: "Chave de API", crm_webhook_endpoints: "Integração",
};

export function auditEntityLabel(entity: unknown): string {
  return AUDIT_ENTITY_LABELS[String(entity)] ?? String(entity);
}

export function auditOperationLabel(op: unknown): string {
  return op === "INSERT" ? "Cadastro" : op === "DELETE" ? "Exclusão" : "Alteração";
}

/** Who made the change: person name/e-mail, with the API key when it came through the API. */
export function auditActorLabel(event: AuditRow): string {
  const person = typeof event["actor_label"] === "string" && event["actor_label"] ? event["actor_label"] : null;
  if (event["source"] === "api") return `API${event["api_key_name"] ? ` (chave "${String(event["api_key_name"])}")` : ""}${person ? ` · ${person}` : ""}`;
  if (person) return person;
  return event["actor_user_id"] ? "Usuário removido" : "Sistema / automação";
}

export function auditRecordTitle(event: AuditRow): string {
  const data = (event["after_data"] ?? event["before_data"]) as Record<string, unknown> | null;
  if (!data || typeof data !== "object") return "—";
  for (const key of ["nome", "title", "name", "label", "company_name", "email", "field_key"]) {
    const v = data[key];
    if (typeof v === "string" && v.trim()) return v;
  }
  return "—";
}
