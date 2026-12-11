import { describe, expect, it } from "vitest";
import { z } from "zod";
import { classifyOperationApiError } from "@/lib/api-errors";

 describe("Classificação de erros da API comercial", () => {
  it("responde 400 para dados inválidos", () => {
    const result = z.string().safeParse(123);
    expect(classifyOperationApiError(result.error)).toEqual({ status: 400, message: "Dados inválidos" });
  });
  it("responde 404 quando o registro não existe", () => {
    expect(classifyOperationApiError(new Error("Registro não encontrado."))).toEqual({ status: 404, message: "Registro não encontrado." });
  });
  it("responde 409 para um registro duplicado", () => {
    expect(classifyOperationApiError(Object.assign(new Error('duplicate key violates crm_properties_workspace_id_code_key'), { code: "23505" }))).toEqual({ status: 409, message: "Este registro já existe." });
  });
  it("preserva regras comerciais rejeitadas pelo banco como 400", () => {
    expect(classifyOperationApiError(Object.assign(new Error("Informe o motivo da perda"), { code: "P0001" }))).toEqual({ status: 400, message: "Informe o motivo da perda" });
  });
  it("responde 500 sem expor detalhes de uma falha interna", () => {
    expect(classifyOperationApiError(new Error("detalhe interno"))).toEqual({ status: 500, message: "Não foi possível processar a requisição. Tente novamente." });
  });
  it("oculta nomes internos em erros de relacionamentos", () => {
    expect(classifyOperationApiError(Object.assign(new Error('violates foreign key constraint crm_properties_id_fkey'), { code: "23503" }))).toEqual({ status: 400, message: "Dados inválidos" });
  });
  it("não confia em mensagens arbitrárias de exceções do banco", () => {
    expect(classifyOperationApiError(Object.assign(new Error('internal relation public.crm_leads'), { code: "P0001" }))).toEqual({ status: 400, message: "Dados inválidos" });
  });
  it("explica a aprovação exclusiva de Proprietários para visitas", () => {
    const message = "Somente Proprietários podem registrar ou alterar visitas concluídas.";
    expect(classifyOperationApiError(Object.assign(new Error(message), { code: "42501" }))).toEqual({ status: 403, message });
  });
});
