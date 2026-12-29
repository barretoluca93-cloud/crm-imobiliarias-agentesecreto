export type FollowUpAlert = "RETOMAR CONTATO" | "Em dia";

export type LeadColumnType = "text" | "number" | "date" | "select";

export type CustomFieldValue = string | number | null;
export type CustomFieldsMap = Record<string, CustomFieldValue>;

export interface CrmLeadColumn {
  id: string;
  column_key: string;
  label: string;
  data_type: LeadColumnType;
  selection_options?: string[];
  sort_order: number;
}

export function slugifyColumnKey(label: string): string {
  const normalized = label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);
  return normalized || "coluna";
}

export interface CrmLeadRow {
  id: string;
  owner_id: string;
  workspace_id: string | null;
  property_id?: string | null;
  broker_id?: string | null;
  pipeline_id?: string | null;
  first_contact_at?: string | null;
  closed_at?: string | null;
  seq_num: number;
  code: string | null;
  data_entrada: string;
  nome: string;
  whatsapp: string;
  email: string;
  origem_lead: string;
  campanha_anuncio: string;
  interesse_principal: string;
  tipo_unidade: string;
  finalidade: string;
  faixa_renda: string;
  forma_pagamento: string;
  possui_fgts: string;
  prazo_compra: string;
  etapa_funil: string;
  temperatura: string;
  ultimo_contato: string | null;
  proxima_acao: string;
  data_proxima_acao: string | null;
  responsavel: string;
  objecoes_duvidas: string;
  necessidades_criterios: string;
  historico: string;
  visita_agendada: string;
  data_visita: string | null;
  proposta_enviada: string;
  valor_proposta: number | null;
  motivo_perda_pausa: string;
  custom_fields: CustomFieldsMap;
  created_at: string;
  updated_at: string;
}

export interface EnrichedLead extends CrmLeadRow {
  dias_sem_contato: number | null;
  alerta_followup: FollowUpAlert;
}

/** Names of the lead fields people edit. The table and the edit form both read from here, so they always match. */
export const LEAD_FIELD_LABELS = {
  nome: "Nome do lead",
  data_entrada: "Data de entrada",
  ultimo_contato: "Último contato",
  whatsapp: "WhatsApp",
  email: "E-mail",
  origem_lead: "Origem",
  interesse_principal: "Interesse",
  broker_id: "Corretor",
  property_id: "Imóvel de interesse",
  tipo_unidade: "Tipo de unidade",
  faixa_renda: "Faixa de renda",
  forma_pagamento: "Forma de pagamento",
  prazo_compra: "Prazo",
  etapa_funil: "Etapa do funil",
  temperatura: "Temperatura",
  proxima_acao: "Próxima ação",
  objecoes_duvidas: "Objeções e dúvidas",
  necessidades_criterios: "Necessidades",
  historico: "Histórico",
  data_visita: "Visita",
  valor_proposta: "Proposta",
  motivo_perda_pausa: "Motivo da perda",
} as const;

export const LIST_CATEGORIES = [
  { key: "origem_lead", label: LEAD_FIELD_LABELS.origem_lead },
  { key: "interesse_principal", label: LEAD_FIELD_LABELS.interesse_principal },
  { key: "tipo_unidade", label: LEAD_FIELD_LABELS.tipo_unidade },
  { key: "faixa_renda", label: LEAD_FIELD_LABELS.faixa_renda },
  { key: "forma_pagamento", label: LEAD_FIELD_LABELS.forma_pagamento },
  { key: "prazo_compra", label: LEAD_FIELD_LABELS.prazo_compra },
  { key: "etapa_funil", label: LEAD_FIELD_LABELS.etapa_funil },
  { key: "temperatura", label: LEAD_FIELD_LABELS.temperatura },
  { key: "proxima_acao", label: LEAD_FIELD_LABELS.proxima_acao },
] as const;

export type ListCategoryKey = (typeof LIST_CATEGORIES)[number]["key"];

export const DEFAULT_LISTS: Record<ListCategoryKey, readonly string[]> = {
  origem_lead: ["WhatsApp", "Instagram", "Facebook", "Portal imobiliário", "Indicação", "Site", "Anúncio pago", "Outro"],
  interesse_principal: ["Morar", "Investir", "Conhecendo opções", "Ainda não definido"],
  tipo_unidade: ["Apartamento", "Casa", "Cobertura", "Studio", "Terreno", "Sala comercial", "Ainda não definido"],
  faixa_renda: ["Até R$ 5.000", "R$ 5.001 a R$ 8.000", "R$ 8.001 a R$ 10.000", "Acima de R$ 10.000", "Prefere não informar"],
  forma_pagamento: ["Financiamento", "Financiamento + FGTS", "Recursos próprios", "A combinar", "Ainda não definido"],
  prazo_compra: ["Imediato (até 30 dias)", "1 a 3 meses", "3 a 6 meses", "Mais de 6 meses", "Sem previsão"],
  etapa_funil: [
    "Novo lead",
    "Primeiro contato realizado",
    "Em qualificação",
    "Apresentação do empreendimento",
    "Visita agendada",
    "Visita realizada",
    "Proposta / negociação",
    "Venda concluída",
    "Perdido",
    "Em nutrição",
  ],
  temperatura: ["Quente", "Morno", "Frio"],
  proxima_acao: [
    "Enviar apresentação",
    "Enviar informações de unidade",
    "Responder dúvida",
    "Fazer follow-up",
    "Agendar visita",
    "Confirmar visita",
    "Realizar visita",
    "Enviar proposta",
    "Negociar",
    "Aguardar retorno",
    "Outro",
  ],
};

export const DEFAULT_CONTEXT_ITEMS: ReadonlyArray<{ field_key: string; label: string; value: string }> = [
  { field_key: "nome", label: "Nome", value: "SkyTower Jacaré" },
  { field_key: "endereco", label: "Endereço", value: "Rua Rio Grande do Sul, nº 69, bairro Jacaré" },
  { field_key: "slogan", label: "Slogan", value: "Viva esse horizonte" },
  { field_key: "posicionamento", label: "Posicionamento", value: "Lançamento imobiliário exclusivo no bairro Jacaré" },
  { field_key: "apartamentos_padrao", label: "Apartamentos padrão", value: "64 m²; 2 dormitórios, sendo 1 suíte; 1 vaga de garagem; varanda gourmet" },
  { field_key: "areas_comuns", label: "Áreas comuns / diferenciais", value: "Salão de festas; vista destacada; altura ou recuo diferenciado em relação aos edifícios vizinhos; conceito arquitetônico ligado ao horizonte" },
  { field_key: "exclusividade", label: "Exclusividade", value: "Material posiciona o SkyTower como único empreendimento com esse perfil no bairro Jacaré" },
  { field_key: "condicoes", label: "Condições mencionadas", value: "Condições especiais no lançamento; entrada facilitada; possibilidade de utilizar FGTS" },
  { field_key: "publico_alvo", label: "Público-alvo", value: "Classe média; renda familiar média estimada de aproximadamente R$ 8.000" },
  { field_key: "motivacoes", label: "Motivações citadas", value: "Segurança, bem-estar familiar, modernidade, praticidade, exclusividade, diferenciação e valorização pessoal" },
  { field_key: "canal_oficial", label: "Canal oficial", value: "WhatsApp" },
  { field_key: "atencao", label: "Atenção", value: "Não prometer disponibilidade, preço, valorização garantida, aprovação de crédito ou condições específicas sem confirmação atualizada da equipe." },
];

export const HOW_TO_USE_ITEMS: ReadonlyArray<{ title: string; text: string }> = [
  { title: "Objetivo", text: "Centralizar os interessados do empreendimento selecionado e organizar o atendimento comercial feito pelo agente de vendas." },
  { title: "Rotina do agente", text: "Ao receber um novo contato, cadastrar o lead em CRM - Leads. Atualizar o mesmo registro a cada nova interação; não criar duplicatas para o mesmo interessado." },
  { title: "Campos essenciais", text: "Preencher pelo menos: Data de entrada, Nome do lead, WhatsApp, Origem do lead, Interesse principal, Etapa do funil, Temperatura, Último contato e Próxima ação." },
  { title: "Follow-up", text: "Sempre registrar a data do último contato e a próxima ação. O alerta é automático: RETOMAR CONTATO se já se passaram 3 dias ou mais desde o último contato. Para compromissos com data, criar uma atividade na Agenda." },
  { title: "Histórico", text: "Acrescentar cada interação no campo Resumo da conversa / histórico com data, canal, assunto e resultado. Não apagar o histórico anterior." },
  { title: "Qualificação", text: "Registrar interesse, faixa de renda informada, forma de pagamento, prazo de compra, necessidades, dúvidas e objeções. Não presumir informações que o lead não forneceu." },
  { title: "Privacidade", text: "Solicitar e registrar somente dados necessários ao atendimento. Restringir o acesso à equipe autorizada. Evitar dados pessoais sensíveis e documentos." },
  { title: "Etapas", text: "Mover o lead pelo funil conforme o avanço real. Marcar Venda concluída somente após confirmação comercial; usar Perdido apenas quando houver desistência ou encerramento confirmado." },
  { title: "Automação", text: "As colunas ID (STJ-0001), Dias sem contato e Alerta de follow-up são calculadas automaticamente." },
  { title: "Limites do contexto", text: "O material fornecido não informa preço, tabela de unidades disponíveis, previsão de entrega, taxas ou condições detalhadas de financiamento. O agente deve consultar a equipe antes de responder esses pontos." },
];

function parseDateUtc(isoDate: string): number {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
}

/** The CRM operates on Brazilian business days: "today" follows America/Sao_Paulo, not UTC (UTC turns the day at 21h in Brasília). */
export const CRM_TIME_ZONE = "America/Sao_Paulo";
const isoDateFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: CRM_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

export function todayIsoDate(now = new Date()): string {
  return isoDateFormatter.format(now);
}

/** Calendar day (AAAA-MM-DD) of a date or timestamp in the CRM time zone. Plain dates are returned as they are. */
export function crmIsoDate(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const time = Date.parse(value);
  return Number.isFinite(time) ? isoDateFormatter.format(new Date(time)) : value.slice(0, 10);
}

/** Shows a stored date or timestamp as DD/MM/AAAA, on the CRM calendar day. */
export function formatCrmDate(value: string | null | undefined): string {
  return value ? crmIsoDate(value).split("-").reverse().join("/") : "—";
}

export function computeDaysWithoutContact(ultimoContato: string | null, referenceDate = todayIsoDate()): number | null {
  if (!ultimoContato) return null;
  const diffMs = parseDateUtc(referenceDate) - parseDateUtc(ultimoContato);
  return Math.floor(diffMs / 86_400_000);
}

/** Won/lost stages of the lead's own funnel; leads outside a funnel use the legacy spreadsheet stages. */
export type PipelineOutcomeStages = { id: string; won_stage: string; lost_stage: string };

export function leadOutcome(
  lead: Pick<CrmLeadRow, "etapa_funil"> & { pipeline_id?: string | null },
  pipelines: readonly PipelineOutcomeStages[] = [],
): "won" | "lost" | null {
  const pipeline = lead.pipeline_id ? pipelines.find((p) => p.id === lead.pipeline_id) : undefined;
  if (lead.etapa_funil === (pipeline?.won_stage ?? "Venda concluída")) return "won";
  if (lead.etapa_funil === (pipeline?.lost_stage ?? "Perdido")) return "lost";
  return null;
}

export function computeFollowUpAlert(
  lead: Pick<CrmLeadRow, "ultimo_contato" | "etapa_funil"> & { pipeline_id?: string | null },
  referenceDate = todayIsoDate(),
  pipelines: readonly PipelineOutcomeStages[] = [],
): FollowUpAlert {
  if (leadOutcome(lead, pipelines) !== null) return "Em dia";
  const days = computeDaysWithoutContact(lead.ultimo_contato, referenceDate);
  if (days !== null && days >= 3) {
    return "RETOMAR CONTATO";
  }
  return "Em dia";
}

export function enrichLead(lead: CrmLeadRow, referenceDate = todayIsoDate(), pipelines: readonly PipelineOutcomeStages[] = []): EnrichedLead {
  return {
    ...lead,
    dias_sem_contato: computeDaysWithoutContact(lead.ultimo_contato, referenceDate),
    alerta_followup: computeFollowUpAlert(lead, referenceDate, pipelines),
  };
}

export function computeDashboardMetrics(leads: readonly EnrichedLead[], funnelStages: readonly string[] = DEFAULT_LISTS.etapa_funil, pipelines: readonly PipelineOutcomeStages[] = []) {
  const byStage: Record<string, number> = {};
  for (const stage of funnelStages) byStage[stage] = 0;
  let quentes = 0;
  let visitasAgendadas = 0;
  let propostasEnviadas = 0;
  let vendasConcluidas = 0;
  let perdidos = 0;
  let retomarContato = 0;
  let valorTotalPropostas = 0;

  for (const lead of leads) {
    byStage[lead.etapa_funil] = (byStage[lead.etapa_funil] ?? 0) + 1;
    if (lead.temperatura === "Quente") quentes += 1;
    if (lead.visita_agendada === "Sim") visitasAgendadas += 1;
    if (lead.proposta_enviada === "Sim") propostasEnviadas += 1;
    const outcome = leadOutcome(lead, pipelines);
    if (outcome === "won") vendasConcluidas += 1;
    if (outcome === "lost") perdidos += 1;
    if (lead.alerta_followup === "RETOMAR CONTATO") retomarContato += 1;
    if (typeof lead.valor_proposta === "number" && Number.isFinite(lead.valor_proposta)) {
      valorTotalPropostas += lead.valor_proposta;
    }
  }

  return {
    total_leads: leads.length,
    leads_quentes: quentes,
    visitas_agendadas: visitasAgendadas,
    propostas_enviadas: propostasEnviadas,
    vendas_concluidas: vendasConcluidas,
    leads_perdidos: perdidos,
    retomar_contato: retomarContato,
    valor_total_propostas: valorTotalPropostas,
    por_etapa: Object.entries(byStage).map(([etapa, quantidade]) => ({ etapa, quantidade })),
  };
}