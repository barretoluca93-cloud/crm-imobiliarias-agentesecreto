import type { CrmLeadColumn } from "@/lib/crm-constants";
import type { LeadFormValues } from "@/components/LeadFormDialog";

/** Converte os valores do formulário de lead no payload aceito por createLeadFn/updateLeadFn. */
export function buildLeadPayload(values: LeadFormValues, leadColumns: readonly CrmLeadColumn[]) {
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
  return {
    ...values,
    ultimo_contato: values.ultimo_contato || null,
    data_proxima_acao: values.data_proxima_acao || null,
    data_visita: values.data_visita || null,
    valor_proposta: values.valor_proposta ? Number(values.valor_proposta) : null,
    ...(leadColumns.length > 0 ? { custom_fields: customFields } : {}),
  };
}
