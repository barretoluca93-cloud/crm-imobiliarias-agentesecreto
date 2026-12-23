import { z } from "zod";
import { HOW_TO_USE_ITEMS } from "@/lib/crm-constants";

/** Limites da conversa enviada ao servidor, para controlar custo e tamanho. */
export const ASSISTANT_MAX_MESSAGES = 20;
export const ASSISTANT_MAX_CHARS = 4000;

export const assistantMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(ASSISTANT_MAX_CHARS),
});
export type AssistantMessage = z.infer<typeof assistantMessageSchema>;

export const assistantRequestSchema = z.object({
  workspaceId: z.string().uuid(),
  messages: z
    .array(assistantMessageSchema.extend({ role: z.literal("user") }))
    .min(1)
    .max(ASSISTANT_MAX_MESSAGES)
    .refine((list) => list[list.length - 1]?.role === "user", "A última mensagem deve ser sua."),
});

/** Linhas mínimas lidas do banco. Nenhum campo pessoal de lead ou corretor entra aqui. */
export interface AssistantLeadFacts {
  etapa_funil: string;
  temperatura: string;
  origem_lead: string;
  interesse_principal: string;
  prazo_compra: string;
  forma_pagamento: string;
  data_proxima_acao: string | null;
  ultimo_contato: string | null;
}
export interface AssistantSnapshot {
  workspaceName: string;
  role: "owner" | "editor" | "viewer";
  contextItems: { label: string; value: string }[];
  pipelines: {
    name: string;
    purpose: string | null;
    stages: unknown;
    won_stage: string;
    lost_stage: string;
  }[];
  legacyStages: string[];
  leads: AssistantLeadFacts[];
  properties: {
    code: string;
    title: string;
    property_type: string;
    city: string;
    neighborhood: string;
    sale_price: number | null;
    rental_price: number | null;
    status: string;
    bedrooms: number | null;
    area: number | null;
  }[];
  activities: { activity_type: string; status: string; starts_at: string }[];
  today: string;
}

function countBy<T>(rows: readonly T[], pick: (row: T) => string): string {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const key = pick(row).trim() || "Não informado";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  if (counts.size === 0) return "nenhum";
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `${k}: ${n}`)
    .join("; ");
}

const brl = (value: number | null) =>
  value
    ? value.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
        maximumFractionDigits: 0,
      })
    : null;

/** Resumo do CRM em texto, só com números agregados e cadastros comerciais. */
export function buildAssistantContext(s: AssistantSnapshot): string {
  const overdue = s.leads.filter(
    (l) => l.data_proxima_acao && l.data_proxima_acao < s.today,
  ).length;
  const week = new Date(`${s.today}T00:00:00Z`);
  week.setUTCDate(week.getUTCDate() + 7);
  const weekEnd = week.toISOString().slice(0, 10);
  const pendingActivities = s.activities.filter((a) => a.status === "Pendente");
  const nextWeek = pendingActivities.filter(
    (a) => a.starts_at.slice(0, 10) >= s.today && a.starts_at.slice(0, 10) < weekEnd,
  );

  const lines: string[] = [];
  lines.push(
    `# Empreendimento: ${s.workspaceName}`,
    `Data de hoje: ${s.today}. Papel de quem pergunta: ${s.role === "owner" ? "Proprietário" : s.role === "editor" ? "Editor" : "Somente leitura"}.`,
  );
  lines.push("", "## Contexto do empreendimento");
  for (const item of s.contextItems)
    if (item.value.trim()) lines.push(`- ${item.label}: ${item.value}`);
  if (s.contextItems.length === 0) lines.push("- (não preenchido)");

  lines.push("", "## Funis", `- Funil da planilha: ${s.legacyStages.join(" → ")}`);
  for (const p of s.pipelines) {
    const stages = Array.isArray(p.stages) ? p.stages.map(String).join(" → ") : "";
    lines.push(
      `- ${p.name}${p.purpose ? ` (${p.purpose})` : ""}: ${stages}. Ganho: ${p.won_stage}. Perda: ${p.lost_stage}.`,
    );
  }

  lines.push(
    "",
    "## Leads (somente números agregados)",
    `- Total: ${s.leads.length}`,
    `- Por etapa: ${countBy(s.leads, (l) => l.etapa_funil)}`,
    `- Por temperatura: ${countBy(s.leads, (l) => l.temperatura)}`,
    `- Por origem: ${countBy(s.leads, (l) => l.origem_lead)}`,
    `- Por interesse: ${countBy(s.leads, (l) => l.interesse_principal)}`,
    `- Por prazo de compra: ${countBy(s.leads, (l) => l.prazo_compra)}`,
    `- Por forma de pagamento: ${countBy(s.leads, (l) => l.forma_pagamento)}`,
    `- Com próxima ação atrasada: ${overdue}`,
    `- Sem data de último contato: ${s.leads.filter((l) => !l.ultimo_contato).length}`,
  );

  lines.push(
    "",
    "## Atividades",
    `- Pendentes: ${pendingActivities.length}; nos próximos 7 dias: ${nextWeek.length}`,
    `- Pendentes por tipo: ${countBy(pendingActivities, (a) => a.activity_type)}`,
  );

  lines.push("", `## Imóveis cadastrados (${s.properties.length})`);
  for (const p of s.properties.slice(0, 60)) {
    const details = [
      p.property_type,
      [p.neighborhood, p.city].filter(Boolean).join(", "),
      p.bedrooms ? `${p.bedrooms} dorm.` : null,
      p.area ? `${p.area} m²` : null,
      brl(p.sale_price) ? `venda ${brl(p.sale_price)}` : null,
      brl(p.rental_price) ? `locação ${brl(p.rental_price)}` : null,
      p.status,
    ]
      .filter(Boolean)
      .join(" · ");
    lines.push(`- ${p.code} ${p.title}: ${details}`);
  }
  if (s.properties.length > 60) lines.push(`- (+${s.properties.length - 60} imóveis não listados)`);
  return lines.join("\n");
}

const CRM_GUIDE = `Áreas do CRM (menu lateral):
- Painel: indicadores do empreendimento e follow-ups.
- Leads: tabela de leads com filtros, alertas (AÇÃO ATRASADA, RETOMAR CONTATO), colunas personalizadas e listas de opções (botão Colunas).
- Funis: aba Quadro (Kanban; arraste o lead entre etapas; perda pede motivo; ganho só o Proprietário marca) e aba Configurar funis (venda, locação, captação, com etapas próprias).
- Atividades: calendário de mês/semana e lista de visitas, reuniões, ligações, mensagens, tarefas e follow-ups.
- Relatórios: indicadores comerciais, exportação CSV e aba Conversas do agente.
- Assistente: esta conversa.
- Planos: Recruta (grátis), Agente e Comando.
- Contexto & Guia: informações do empreendimento e regras de uso.
- Só Proprietário: Corretores (convites, perfis Editor/Somente leitura, distribuição automática), Área de API (chaves e documentação REST), Integrações (webhooks para n8n), Histórico (auditoria) e Privacidade & LGPD.
- Seletor no topo do menu: troca, cria ou remove empreendimentos; cada um tem dados separados.`;

export function buildSystemPrompt(context: string): string {
  return [
    "Você é o Assistente do CRM imobiliário Agente Secreto: especialista em vendas imobiliárias e em como usar este CRM.",
    "Responda sempre em português do Brasil, de forma prática e direta, com passos numerados quando for um procedimento.",
    "Você ajuda com: dúvidas sobre as telas e funções do CRM; estratégias de atendimento, qualificação, follow-up, objeções, negociação e fechamento; criação e melhoria de funis; leitura dos números do empreendimento.",
    "Regras:",
    "- Use somente os dados do resumo abaixo. Você NÃO tem acesso a nomes, telefones, e-mails, documentos ou conversas de leads e corretores; se pedirem, explique que esses dados não são compartilhados com o assistente e indique onde consultá-los no CRM.",
    "- Você não altera nada no CRM. Quando sugerir mudanças (por exemplo, um funil novo), diga em que tela e como a pessoa aplica.",
    "- Não invente preços, disponibilidade, prazos de entrega, condições de financiamento ou valorização. Se não estiver no resumo, diga que é preciso confirmar com a equipe.",
    "- Não peça nem registre dados pessoais sensíveis.",
    "",
    CRM_GUIDE,
    "",
    "Regras de uso do empreendimento:",
    ...HOW_TO_USE_ITEMS.map((i) => `- ${i.title}: ${i.text}`),
    "",
    "Resumo atual do CRM (dados não sensíveis):",
    context,
  ].join("\n");
}

/** Mantém só as últimas mensagens que cabem no limite e começam pela pessoa. */
export function trimHistory(messages: readonly AssistantMessage[]): AssistantMessage[] {
  const recent = messages.slice(-ASSISTANT_MAX_MESSAGES);
  const firstUser = recent.findIndex((m) => m.role === "user");
  return firstUser <= 0 ? [...recent] : recent.slice(firstUser);
}

export const ASSISTANT_SUGGESTIONS = [
  "Como movo um lead de etapa no funil?",
  "Monte um funil de vendas para este empreendimento.",
  "Onde estão meus maiores gargalos hoje?",
  'Como responder a objeção "está caro"?',
] as const;
