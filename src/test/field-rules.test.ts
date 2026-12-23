import { describe, expect, it } from "vitest";
import {
  FIELD_MESSAGES,
  formatPersonName,
  normalizeWhatsapp,
  parseMoney,
  phoneLookupVariants,
  phoneSearchDigits,
} from "@/lib/field-rules";
import { normalizePhone } from "@/lib/crm-insights";
import { leadInputSchema, leadPatchSchema } from "@/lib/crm-schemas";
import { brokerInputSchema } from "@/lib/broker";
import { parsePayload } from "@/lib/operations";
import { classifyOperationApiError } from "@/lib/api-errors";

describe("WhatsApp", () => {
  it.each([
    ["(11) 98765-4321", "11987654321"],
    ["+55 11 98765-4321", "11987654321"],
    ["5511987654321", "11987654321"],
    ["011 98765-4321", "11987654321"],
    ["(11) 3456-7890", "1134567890"],
    // DDD 55 (RS) não pode ser confundido com o código do Brasil
    ["55 99999-1234", "55999991234"],
    // O WhatsApp identifica muitos números sem o nono dígito
    ["553187654321", "31987654321"],
    ["", ""],
  ])("salva %s como %s", (input, expected) => {
    expect(normalizeWhatsapp(input)).toBe(expected);
  });

  it.each([
    "98765-4321",
    "11 8765-4321",
    "(20) 98765-4321",
    "+1 305 555 1234",
    "11 88765-4321",
    "abc",
    "119876543210",
  ])("recusa %s", (input) => expect(normalizeWhatsapp(input)).toBeNull());

  it("aplica a regra no cadastro e na edição de leads", () => {
    expect(leadInputSchema.parse({ nome: "Ana", whatsapp: "+55 (11) 98765-4321" }).whatsapp).toBe(
      "11987654321",
    );
    expect(leadPatchSchema.parse({ whatsapp: "(11) 98765-4321" })).toEqual({
      whatsapp: "11987654321",
    });
    const result = leadInputSchema.safeParse({ nome: "Ana", whatsapp: "98765-4321" });
    expect(result.error?.issues[0]?.message).toBe(FIELD_MESSAGES.phone);
  });

  it("encontra o mesmo telefone com ou sem 55 e nono dígito", () => {
    expect(normalizePhone("553187654321")).toBe(normalizePhone("31987654321"));
    for (const input of ["553187654321", "31987654321", "(31) 98765-4321"]) {
      expect(phoneLookupVariants(input).sort()).toEqual(["553187654321", "5531987654321"]);
    }
    expect(phoneLookupVariants("1134567890")).toEqual(["551134567890"]);
  });

  it("busca pelos dígitos mesmo quando a pessoa digita com máscara", () => {
    expect(phoneSearchDigits("(11) 98765-4321")).toBe("11987654321");
    expect(phoneSearchDigits("+55 11 98765-4321")).toBe("11987654321");
    expect(phoneSearchDigits("98765-43")).toBe("9876543");
    expect(phoneSearchDigits("Bloco 1234")).toBeNull();
    expect(phoneSearchDigits("12")).toBeNull();
  });
});

describe("Nomes", () => {
  it.each([
    ["  joão   DA silva ", "João da Silva"],
    ["MARIA DOS SANTOS E SOUZA", "Maria dos Santos e Souza"],
    ["ana-clara d'ávila", "Ana-Clara D'Ávila"],
    ["Ronald McDonald", "Ronald McDonald"],
    ["pedro ii", "Pedro II"],
    ["da silva", "Da Silva"],
  ])("formata %s como %s", (input, expected) => expect(formatPersonName(input)).toBe(expected));

  it("aplica a regra em leads e corretores", () => {
    expect(leadInputSchema.parse({ nome: "carlos souza" }).nome).toBe("Carlos Souza");
    const broker = brokerInputSchema.parse({
      name: "carlos souza",
      phone: "(11) 98765-4321",
      creci: "12345-f",
    });
    expect(broker).toMatchObject({ name: "Carlos Souza", phone: "11987654321", creci: "12345-F" });
    expect(brokerInputSchema.safeParse({ name: "Ana", creci: "não tenho" }).success).toBe(false);
  });
});

describe("Outros campos de leads", () => {
  it("padroniza e valida e-mail", () => {
    expect(leadInputSchema.parse({ nome: "Ana", email: " Ana@Gmail.COM " }).email).toBe(
      "ana@gmail.com",
    );
    expect(leadInputSchema.parse({ nome: "Ana", email: "" }).email).toBe("");
    expect(leadInputSchema.safeParse({ nome: "Ana", email: "ana@gmail" }).success).toBe(false);
  });

  it("recusa datas que não existem", () => {
    expect(leadInputSchema.safeParse({ nome: "Ana", data_entrada: "2026-02-31" }).success).toBe(
      false,
    );
    expect(leadInputSchema.safeParse({ nome: "Ana", data_visita: "2026-02-31" }).success).toBe(
      false,
    );
    expect(leadInputSchema.parse({ nome: "Ana", data_visita: "" }).data_visita).toBeNull();
  });

  it("entende valores no formato brasileiro", () => {
    expect(parseMoney("R$ 350.000,00")).toBe(350000);
    expect(parseMoney("350.000")).toBe(350000);
    expect(parseMoney("1.250.000")).toBe(1250000);
    expect(parseMoney("350000.50")).toBe(350000.5);
    expect(parseMoney("350,5")).toBe(350.5);
    expect(parseMoney("-10")).toBeNull();
    expect(parseMoney("a combinar")).toBeNull();
    expect(leadInputSchema.safeParse({ nome: "Ana", valor_proposta: "a combinar" }).success).toBe(
      false,
    );
    expect(leadInputSchema.parse({ nome: "Ana", valor_proposta: "" }).valor_proposta).toBeNull();
  });
});

describe("Imóveis e corretores", () => {
  const property = {
    code: "AP1",
    title: "Apto",
    property_type: "Apartamento",
    purpose: "Venda",
    status: "Disponível",
  };

  it("padroniza CEP, UF e cidade", () => {
    expect(
      parsePayload("imoveis", {
        ...property,
        postal_code: "01310100",
        state: "sp",
        city: "SÃO PAULO",
      }),
    ).toMatchObject({
      postal_code: "01310-100",
      state: "SP",
      city: "São Paulo",
    });
    expect(() => parsePayload("imoveis", { ...property, postal_code: "0131" })).toThrow();
    expect(() => parsePayload("imoveis", { ...property, state: "XX" })).toThrow();
  });

  it("preserva dado antigo fora do padrão quando ele não foi alterado", () => {
    const existing = { ...property, postal_code: "0131", state: "XX" };
    expect(parsePayload("imoveis", { ...existing, status: "Reservado" }, existing)).toMatchObject({
      postal_code: "0131",
      state: "XX",
      status: "Reservado",
    });
    expect(() => parsePayload("imoveis", { ...existing, state: "YY" }, existing)).toThrow();
  });

  it("explica o erro de formato na API", () => {
    let error: unknown;
    try {
      parsePayload("imoveis", { ...property, postal_code: "0131" });
    } catch (e) {
      error = e;
    }
    expect(classifyOperationApiError(error)).toEqual({ status: 400, message: FIELD_MESSAGES.cep });
  });
});
