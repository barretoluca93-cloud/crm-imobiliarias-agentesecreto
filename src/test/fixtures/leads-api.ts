import { DEFAULT_LISTS } from "@/lib/crm-constants";

/** Every editable field, deliberately nonempty so dropped fields fail the check. */
export function completeLeadPayload(relations: { property_id: string; broker_id: string; pipeline_id: string }) {
  return {
    ...relations,
    data_entrada: "2026-12-20", nome: "Lead descartável API", whatsapp: "11987654321", email: "lead@example.com",
    origem_lead: DEFAULT_LISTS.origem_lead[0], campanha_anuncio: "Campanha teste",
    interesse_principal: DEFAULT_LISTS.interesse_principal[0], tipo_unidade: DEFAULT_LISTS.tipo_unidade[0],
    finalidade: DEFAULT_LISTS.finalidade[0], faixa_renda: DEFAULT_LISTS.faixa_renda[0],
    forma_pagamento: DEFAULT_LISTS.forma_pagamento[0], possui_fgts: DEFAULT_LISTS.possui_fgts[0],
    prazo_compra: DEFAULT_LISTS.prazo_compra[0], etapa_funil: "Novo lead", temperatura: "Quente",
    ultimo_contato: "2026-12-21", proxima_acao: DEFAULT_LISTS.proxima_acao[0], data_proxima_acao: "2026-12-30",
    responsavel: "Corretor API teste", objecoes_duvidas: "Dúvida teste", necessidades_criterios: "Critério teste",
    historico: "Histórico teste", visita_agendada: "Sim", data_visita: "2026-12-30", proposta_enviada: "Sim",
    valor_proposta: 123456.78, motivo_perda_pausa: "Motivo teste",
    custom_fields: { profissao: "Engenheiro", andar_desejado: 8, data_preferida: "2026-12-30", preferencia: "Casa",
      resumo_da_conversa: "Resumo teste", sentimento_final: "Positivo", resolucao: "Resolvido", recomendacao: "Retomar contato" },
  };
}
