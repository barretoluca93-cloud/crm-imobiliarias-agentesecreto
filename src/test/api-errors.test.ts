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
    expect(classifyOperationApiError(Object.assign(new Error("Código já utilizado"), { code: "23505" }))).toEqual({ status: 409, message: "Código já utilizado" });
  });
  it("preserva regras comerciais rejeitadas pelo banco como 400", () => {
    expect(classifyOperationApiError(Object.assign(new Error("Informe o motivo da perda"), { code: "P0001" }))).toEqual({ status: 400, message: "Informe o motivo da perda" });
  });
  it("responde 500 sem expor detalhes de uma falha interna", () => {
    expect(classifyOperationApiError(new Error("detalhe interno"))).toEqual({ status: 500, message: "Não foi possível processar a requisição. Tente novamente." });
  });
});
