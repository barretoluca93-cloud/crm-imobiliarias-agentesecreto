import { z } from "zod";

const BUSINESS_MESSAGES = new Set([
  "Identificador obrigatório.",
  "As etapas devem ser únicas e incluir as etapas distintas de ganho e perda.",
  "O término deve ser após o início.",
  "O fim da meta deve ser após o início.",
]);

export function classifyOperationApiError(error: unknown): { status: number; message: string } {
  if (error instanceof z.ZodError || error instanceof SyntaxError) return { status: 400, message: "Dados inválidos" };
  const message = error instanceof Error ? error.message : "";
  if (message === "Registro não encontrado.") return { status: 404, message };
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  if (code === "23505") return { status: 409, message: message || "Este registro já existe." };
  if (["23503", "23514", "P0001"].includes(code) || BUSINESS_MESSAGES.has(message) || message === "Identificador obrigatório.") {
    return { status: 400, message: message || "Dados inválidos" };
  }
  return { status: 500, message: "Não foi possível processar a requisição. Tente novamente." };
}
