import { planLimitMessage } from "@/lib/plans";
import { z } from "zod";
import { fieldRuleMessage } from "@/lib/field-rules";

const BUSINESS_MESSAGES = new Set([
  "Opções da coluna inválidas.",
  "Adicione pelo menos uma opção.",
  "Uma opção em uso não pode ser removida.",
  "Selecione uma opção cadastrada na coluna.",
  "Identificador obrigatório.",
  "As etapas devem ser únicas e incluir as etapas distintas de ganho e perda.",
  "O término deve ser após o início.",
  "O fim da meta deve ser após o início.",
  "Informe o motivo da perda",
  "Etapa inválida para este funil",
  "O relacionamento deve pertencer ao mesmo empreendimento",
  "Nenhum dado informado",
  "Cadastro inválido",
  "Operação inválida",
]);
const COMMERCIAL_PERMISSION_MESSAGES = new Set([
  "Somente Proprietários podem alterar valores de propostas ou vendas concluídas.",
  "Somente Proprietários podem registrar ou alterar visitas concluídas.",
  "Somente Proprietários podem criar ou excluir funis ou alterar a etapa de ganho.",
  "Somente Proprietários podem aprovar ou alterar propostas aprovadas.",
  "Somente Proprietários podem alterar o corretor responsável.",
]);

export function classifyOperationApiError(error: unknown): { status: number; message: string } {
  if (error instanceof z.ZodError || error instanceof SyntaxError) return { status: 400, message: fieldRuleMessage(error) ?? "Dados inválidos" };
  const message = error instanceof Error ? error.message : "";
  const planMessage = planLimitMessage(message);
  if (planMessage) return { status: 403, message: planMessage };
  if (message === "Registro não encontrado.") return { status: 404, message };
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  if (code === "23505") return { status: 409, message: "Este registro já existe." };
  if (["23503", "23514", "P0001"].includes(code) || BUSINESS_MESSAGES.has(message)) {
    return { status: 400, message: BUSINESS_MESSAGES.has(message) ? message : "Dados inválidos" };
  }
  if (code === "42501") return { status: 403, message: COMMERCIAL_PERMISSION_MESSAGES.has(message) ? message : "Sem permissão para alterar este cadastro." };
  return { status: 500, message: "Não foi possível processar a requisição. Tente novamente." };
}
