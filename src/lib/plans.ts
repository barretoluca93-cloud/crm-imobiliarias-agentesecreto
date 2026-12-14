export type PlanId = "recruta" | "agente" | "comando";
export type PaidPlanId = "agente" | "comando";
/** Monthly price charged by card subscription, in BRL. */
export const PLAN_PRICES_BRL: Record<PaidPlanId, number> = { agente: 97, comando: 297 };

export type PlanResource = "workspaces" | "leads" | "users";

export type PlanDefinition = {
  id: PlanId;
  name: string;
  tag: string;
  price: string;
  summary: string;
  limits: Record<PlanResource, number | null>;
  reports: "none" | "basic" | "advanced";
  aiAssistant: "none" | "standard" | "extended";
  features: string[];
};

export const PLANS: PlanDefinition[] = [
  {
    id: "recruta", name: "Recruta", tag: "Grátis", price: "R$ 0", summary: "Para testar e sentir o valor do CRM.",
    limits: { workspaces: 1, leads: 50, users: 2 }, reports: "none", aiAssistant: "none",
    features: ["1 empreendimento", "Até 50 leads ativos", "2 usuários", "Funil básico de leads", "API REST limitada"],
  },
  {
    id: "agente", name: "Agente", tag: "Mais escolhido", price: "R$ 97/mês", summary: "Para quem já vende e precisa de equipe.",
    limits: { workspaces: 3, leads: 1000, users: 5 }, reports: "basic", aiAssistant: "standard",
    features: ["Até 3 empreendimentos", "Até 1.000 leads", "Até 5 usuários", "Funil completo, histórico e exportação", "API com limite mensal", "Relatórios básicos", "Assistente IA com funis personalizados", "Assistente consulta seus leads e funis"],
  },
  {
    id: "comando", name: "Comando", tag: "Operação completa", price: "R$ 297/mês", summary: "Para operações grandes e integradas.",
    limits: { workspaces: null, leads: null, users: null }, reports: "advanced", aiAssistant: "extended",
    features: ["Empreendimentos e leads ilimitados", "Equipes ilimitadas, com permissões", "API REST ilimitada", "Integração com agente de IA (WhatsApp)", "Relatórios avançados", "Assistente IA com uso ampliado", "Assistente com acesso amplo ao CRM", "Suporte prioritário"],
  },
];

export function getPlan(id: string | null | undefined): PlanDefinition {
  return PLANS.find((plan) => plan.id === id) ?? PLANS[0]!;
}

export function canUseReports(id: string | null | undefined) {
  return getPlan(id).reports !== "none";
}

export function canUseAiAssistant(id: string | null | undefined) {
  return getPlan(id).aiAssistant !== "none";
}

const RESOURCE_TEXT: Record<PlanResource, string> = {
  workspaces: "empreendimentos",
  leads: "leads ativos",
  users: "usuários",
};

/** Translates the database plan-limit error into a message for the user, or null. */
export function planLimitMessage(raw: string | null | undefined): string | null {
  const match = /PLAN_LIMIT:(workspaces|leads|users):(\d+)/.exec(raw ?? "");
  if (!match) return null;
  const resource = match[1] as PlanResource;
  return `Seu plano permite até ${Number(match[2]).toLocaleString("pt-BR")} ${RESOURCE_TEXT[resource]}. Fale com o Agente Secreto para mudar de plano.`;
}
