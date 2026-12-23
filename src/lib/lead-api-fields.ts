import type { Database } from "@/integrations/supabase/types";
import type { EnrichedLead } from "@/lib/crm-constants";
import type { LeadInput } from "@/lib/crm-schemas";

type LeadRow = Database["public"]["Tables"]["crm_leads"]["Row"];
type AutomaticLeadField = Exclude<keyof LeadRow | keyof EnrichedLead, keyof LeadInput>;

/**
 * Lead data the API returns but does not accept, because the CRM fills it in.
 * The type makes the build fail when a new lead field is neither here nor in leadInputSchema.
 */
export const AUTOMATIC_LEAD_FIELDS = {
  id: { type: "string", format: "uuid", description: "Identificador do lead" },
  code: { type: "string", nullable: true, description: "Código do lead, como STJ-0001" },
  seq_num: { type: "integer", description: "Número sequencial usado no código" },
  owner_id: { type: "string", format: "uuid", description: "Dono da conta" },
  workspace_id: { type: "string", format: "uuid", nullable: true, description: "Empreendimento da chave de API" },
  phone_normalized: { type: "string", nullable: true, description: "WhatsApp só com dígitos, usado na busca" },
  first_contact_at: { type: "string", format: "date-time", nullable: true, description: "Primeira vez que o lead saiu de Novo lead ou teve atividade concluída" },
  closed_at: { type: "string", format: "date-time", nullable: true, description: "Momento em que o lead entrou na etapa de venda ganha" },
  created_at: { type: "string", format: "date-time", description: "Criação do registro" },
  updated_at: { type: "string", format: "date-time", description: "Última alteração" },
  dias_sem_contato: { type: "integer", nullable: true, description: "Dias desde ultimo_contato" },
  alerta_followup: { type: "string", enum: ["AÇÃO ATRASADA", "RETOMAR CONTATO", "Em dia"], description: "Alerta de follow-up" },
} as const satisfies Record<AutomaticLeadField, object>;
