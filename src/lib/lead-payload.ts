import type { CrmLeadColumn, CrmLeadRow } from "@/lib/crm-constants";
import type { LeadFormValues } from "@/components/LeadFormDialog";

/**
 * Converte os valores do formulário de lead no payload aceito por createLeadFn/updateLeadFn.
 * Com `original`, deixa de fora os contatos que não mudaram: um dado antigo fora do
 * padrão não pode impedir a edição dos outros campos.
 */
export function buildLeadPayload(values: LeadFormValues, leadColumns: readonly CrmLeadColumn[], original?: CrmLeadRow | null) {
  const customFields: Record<string, string | number | null> = {};
  for (const col of leadColumns) {
    const raw = (values.custom_fields[col.column_key] ?? "").trim();
    if (raw === "") {
      customFields[col.column_key] = null;
    } else if (col.data_type === "number") {
      const num = Number(raw.replace(",", "."));
      if (!Number.isFinite(num)) throw new Error(`Valor numérico inválido em "${col.label}".`);
      customFields[col.column_key] = num;
    } else {
      customFields[col.column_key] = raw;
    }
  }
  const payload = {
    ...values,
    ultimo_contato: values.ultimo_contato || null,
    data_proxima_acao: values.data_proxima_acao || null,
    data_visita: values.data_visita || null,
    valor_proposta: values.valor_proposta ? Number(values.valor_proposta) : null,
    ...(leadColumns.length > 0 ? { custom_fields: customFields } : {}),
  };
  if (!original) return payload;
  const patch: Omit<typeof payload, "nome" | "whatsapp" | "email"> & Partial<Pick<typeof payload, "nome" | "whatsapp" | "email">> = payload;
  for (const key of ["nome", "whatsapp", "email"] as const) {
    if (patch[key] === original[key]) delete patch[key];
  }
  return patch;
}
