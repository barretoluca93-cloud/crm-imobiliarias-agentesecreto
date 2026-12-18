import { describe, expect, it } from "vitest";
import {
  conversationFilters,
  conversationPatchSchema,
  conversationPermissions,
  conversationSchema,
} from "@/lib/agent-conversations";
import { buildOpenApiDocument, conversationJsonSchema } from "@/lib/openapi";

const lead = "b0000000-0000-4000-8000-000000000001";
const minimal = {
  lead_id: lead,
  agent_name: "Agente Secreto",
  occurred_at: "2026-12-18T10:30:00-03:00",
  conversation: "Cliente: Oi\nAgente: Olá!",
};

describe("Conversas do agente", () => {
  it("aceita o mínimo e preenche os padrões", () => {
    expect(conversationSchema.parse(minimal)).toMatchObject({
      external_id: null,
      channel: "",
      status: "Pendente",
      initial_sentiment: "Não informado",
      final_sentiment: "Não informado",
    });
  });
  it("recusa campos desconhecidos, status inválido e data sem fuso", () => {
    expect(conversationSchema.safeParse({ ...minimal, extra: 1 }).success).toBe(false);
    expect(conversationSchema.safeParse({ ...minimal, status: "Fechada" }).success).toBe(false);
    expect(
      conversationSchema.safeParse({ ...minimal, occurred_at: "2026-12-18T10:30:00" }).success,
    ).toBe(false);
  });
  it("exige ao menos uma alteração no PATCH", () => {
    expect(conversationPatchSchema.safeParse({}).success).toBe(false);
    expect(conversationPatchSchema.parse({ status: "Resolvida" })).toEqual({ status: "Resolvida" });
  });
  it("não apaga resumo, dicas e canal ao alterar só o status", () => {
    const patch = conversationPatchSchema.parse({ status: "Encaminhada" });
    for (const key of [
      "summary",
      "channel",
      "improvement_tips",
      "resolution",
      "external_id",
      "initial_sentiment",
    ])
      expect(patch).not.toHaveProperty(key);
    expect(conversationPatchSchema.safeParse({ status: "Fechada" }).success).toBe(false);
    expect(conversationPatchSchema.safeParse({ extra: 1 }).success).toBe(false);
  });
  it("limita a página da API a 100 conversas e valida datas", () => {
    expect(conversationFilters.parse({})).toMatchObject({ limit: 25, offset: 0, search: "" });
    expect(conversationFilters.safeParse({ limit: "101" }).success).toBe(false);
    expect(conversationFilters.safeParse({ from: "18/12/2026" }).success).toBe(false);
  });
  it("só o Proprietário exclui; leitor não edita", () => {
    expect(conversationPermissions("owner")).toEqual({
      canRead: true,
      canEdit: true,
      canDelete: true,
    });
    expect(conversationPermissions("editor")).toEqual({
      canRead: true,
      canEdit: true,
      canDelete: false,
    });
    expect(conversationPermissions("viewer")).toEqual({
      canRead: true,
      canEdit: false,
      canDelete: false,
    });
    expect(conversationPermissions(null).canRead).toBe(false);
  });
});

describe("Documentação OpenAPI das conversas", () => {
  const doc = buildOpenApiDocument("https://exemplo.test/api/public/v1");
  const paths = doc.paths as Record<string, Record<string, unknown>>;
  it("descreve coleção e registro com os métodos implementados", () => {
    expect(Object.keys(paths["/conversas"]!)).toEqual(expect.arrayContaining(["get", "post"]));
    expect(Object.keys(paths["/conversas/{id}"]!)).toEqual(
      expect.arrayContaining(["get", "patch", "delete"]),
    );
  });
  it("usa o mesmo esquema da validação, com os campos obrigatórios", () => {
    const schema = conversationJsonSchema();
    expect(schema.required.sort()).toEqual([
      "agent_name",
      "conversation",
      "lead_id",
      "occurred_at",
    ]);
    expect(Object.keys(schema.properties).sort()).toEqual(
      Object.keys(conversationSchema.shape).sort(),
    );
    expect(JSON.stringify(schema)).not.toContain('"pattern"');
  });
  it("mantém os demais recursos documentados", () => {
    expect(paths["/leads"]).toBeDefined();
    expect(paths["/imoveis/{id}"]).toBeDefined();
    expect(doc.servers[0]!.url).toBe("https://exemplo.test/api/public/v1");
  });
});
