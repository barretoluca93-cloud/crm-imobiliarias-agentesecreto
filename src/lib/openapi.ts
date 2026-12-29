import { z } from "zod";
import { DEFINITIONS, type Resource } from "@/lib/operations";
import { CONVERSATION_STATUSES, conversationSchema } from "@/lib/agent-conversations";
import { leadInputSchema } from "@/lib/crm-schemas";

/** Enumerate the same editable fields the API validates, including dynamic columns. */
export function leadJsonSchema() {
  const dates = new Set(["data_entrada", "ultimo_contato", "data_proxima_acao", "data_visita"]);
  // Still accepted so existing automations keep working, but no CRM screen shows them.
  const hidden = new Set(["campanha_anuncio", "finalidade", "possui_fgts", "data_proxima_acao", "property_id", "tipo_unidade", "faixa_renda", "forma_pagamento", "prazo_compra", "objecoes_duvidas", "necessidades_criterios"]);
  const relations = new Set(["property_id", "broker_id", "pipeline_id"]);
  const properties = Object.fromEntries(Object.keys(leadInputSchema.shape).map((key) => [key,
    key === "custom_fields" ? {
      type: "object",
      description: "Valores das colunas manuais, pela column_key devolvida por GET /colunas. Não envie o rótulo na raiz. Em PUT/PATCH, chaves omitidas são preservadas e null ou texto vazio limpa a célula. Seleções exigem uma opção cadastrada.",
      additionalProperties: { oneOf: [{ type: "string" }, { type: "number" }], nullable: true },
      example: { profissao: "Engenheiro", andar_desejado: 8 },
    } : key === "valor_proposta" ? {
      oneOf: [{ type: "number", minimum: 0 }, { type: "string" }], nullable: true,
    } : {
      type: "string",
      ...(dates.has(key) ? { format: "date", nullable: key !== "data_entrada" } : {}),
      ...(relations.has(key) ? { format: "uuid", nullable: true } : {}),
      ...(hidden.has(key) ? { deprecated: true, description: "Aceito por compatibilidade; não aparece mais nas telas do CRM." } : {}),
    },
  ]));
  return { type: "object", properties, required: ["nome"] };
}

// Format checks (uuid, date-time) already describe these fields; the long
// regular expressions zod emits alongside them only make the document noisy.
function withoutPatterns(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutPatterns);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => key !== "pattern")
      .map(([key, v]) => [key, withoutPatterns(v)]),
  );
}

export function conversationJsonSchema() {
  return withoutPatterns(
    z.toJSONSchema(conversationSchema, { target: "openapi-3.0", io: "input" }),
  ) as {
    type: "object";
    properties: Record<string, unknown>;
    required: string[];
    additionalProperties: false;
  };
}

export function buildOpenApiDocument(serverUrl: string) {
  const paths: Record<string, unknown> = {};
  const security = [{ bearerAuth: [] }, { apiKey: [] }];
  const response = {
    "200": {
      description: "Resultado: data, count, total, limit, offset e has_more para coleções.",
    },
    "400": { description: "Dados inválidos" },
    "401": { description: "Chave ausente ou inválida" },
    "403": { description: "Chave desativada" },
    "404": { description: "Registro não encontrado" },
    "409": { description: "Conflito com um registro existente" },
    "500": { description: "Falha interna; tente novamente" },
  };
  for (const resource of Object.keys(DEFINITIONS) as Resource[]) {
    const definition = DEFINITIONS[resource];
    const properties = Object.fromEntries(
      definition.fields.map((f) => [
        f.key,
        f.type === "checkbox"
          ? { type: "boolean" }
          : f.type === "number"
            ? { type: "number", minimum: 0 }
            : f.type === "events" || f.type === "stages"
              ? { type: "array", items: { type: "string" } }
              : {
                  type: "string",
                  ...(f.type === "date"
                    ? { format: "date" }
                    : f.type === "datetime-local"
                      ? { format: "date-time" }
                      : {}),
                  ...(f.options ? { enum: f.options } : {}),
                  ...(f.lookup ? { format: "uuid", nullable: !f.required } : {}),
                },
      ]),
    );
    const schema = {
      type: "object",
      properties,
      required: definition.fields.filter((f) => f.required).map((f) => f.key),
    };
    const requestBody = { required: true, content: { "application/json": { schema } } };
    paths[`/${resource}`] = {
      get: {
        summary: `Consultar ${definition.title}`,
        security,
        parameters: ["limit", "offset", "search", "status"].map((name) => ({
          name,
          in: "query",
          schema: ["limit", "offset"].includes(name)
            ? {
                type: "integer",
                minimum: name === "limit" ? 1 : 0,
                ...(name === "limit" ? { maximum: 1000 } : {}),
              }
            : { type: "string" },
        })),
        responses: response,
      },
      post: {
        summary: `Cadastrar ${definition.singular}`,
        security,
        requestBody,
        responses: { ...response, "201": { description: "Registro criado" } },
      },
    };
    paths[`/${resource}/{id}`] = {
      parameters: [
        { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
      ],
      get: { summary: "Consultar registro", security, responses: response },
      patch: {
        summary: "Atualizar campos informados",
        security,
        requestBody: {
          ...requestBody,
          content: { "application/json": { schema: { ...schema, required: [] } } },
        },
        responses: response,
      },
      delete: { summary: "Excluir registro", security, responses: response },
    };
  }
  const lead = leadJsonSchema();
  const leadUpdate = {
    summary: "Atualizar campos informados do lead, incluindo custom_fields",
    description: "PUT e PATCH fazem atualização parcial: preservam campos omitidos. Campos automáticos (id, code, seq_num, datas de criação/atualização, phone_normalized, first_contact_at, closed_at, dias_sem_contato e alerta_followup) são somente leitura; owner_id e workspace_id são definidos pela chave. Motivo obrigatório para perda.",
    security,
    requestBody: { required: true, content: { "application/json": { schema: {
      ...lead, required: [], properties: { ...lead.properties, append_historico: { type: "string", maxLength: 3000, description: "Acrescenta texto ao histórico existente." } },
    } } } },
    responses: response,
  };
  paths["/leads"] = {
    get: {
      summary: "Consultar leads por telefone, etapa, imóvel, corretor ou funil",
      security,
      parameters: [
        "telefone",
        "search",
        "etapa",
        "temperatura",
        "broker_id",
        "property_id",
        "pipeline_id",
        "limit",
        "offset",
      ].map((name) => ({
        name,
        in: "query",
        schema: { type: ["limit", "offset"].includes(name) ? "integer" : "string" },
      })),
      responses: response,
    },
    post: {
      summary: "Cadastrar lead ou lote de até 200 leads",
      security,
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              oneOf: [
                lead,
                {
                  type: "array",
                  minItems: 1,
                  maxItems: 200,
                  items: lead,
                },
              ],
            },
          },
        },
      },
      responses: response,
    },
  };
  paths["/leads/{id}"] = {
    parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
    get: { summary: "Consultar por UUID ou código", security, responses: response },
    patch: leadUpdate,
    put: leadUpdate,
    delete: { summary: "Excluir lead", security, responses: response },
  };
  paths["/colunas"] = {
    get: { summary: "Consultar colunas manuais, suas chaves, tipos e opções", security,
      parameters: ["limit", "offset"].map((name) => ({ name, in: "query", schema: { type: "integer", minimum: name === "limit" ? 1 : 0, ...(name === "limit" ? { maximum: 1000, default: 100 } : { default: 0 }) } })), responses: response },
    post: { summary: "Criar coluna personalizada", security, requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["label"], properties: {
      label: { type: "string" }, column_key: { type: "string" }, data_type: { type: "string", enum: ["text", "number", "date", "select"] }, selection_options: { type: "array", items: { type: "string" } },
    } } } } }, responses: { ...response, "201": { description: "Coluna criada" } } },
    delete: { summary: "Excluir coluna manual", security, parameters: ["id", "column_key"].map((name) => ({ name, in: "query", schema: { type: "string" } })), responses: response },
  };
  for (const name of ["eventos", "duplicados"])
    paths[`/${name}`] = {
      get: {
        summary:
          name === "eventos"
            ? "Consultar eventos desde since"
            : "Consultar possíveis duplicados por telefone/e-mail",
        security,
        responses: response,
      },
    };

  const conversation = conversationJsonSchema();
  const planResponse = {
    ...response,
    "403": { description: "Chave desativada ou plano sem Relatórios (Agente ou Comando)" },
  };
  const conversationFilters = [
    {
      name: "limit",
      in: "query",
      schema: { type: "integer", minimum: 1, maximum: 100, default: 25 },
    },
    { name: "offset", in: "query", schema: { type: "integer", minimum: 0, default: 0 } },
    {
      name: "search",
      in: "query",
      description: "Busca em agent_name, summary e external_id",
      schema: { type: "string", maxLength: 200 },
    },
    { name: "status", in: "query", schema: { type: "string", enum: [...CONVERSATION_STATUSES] } },
    { name: "lead_id", in: "query", schema: { type: "string", format: "uuid" } },
    {
      name: "from",
      in: "query",
      description: "Data inicial (AAAA-MM-DD, horário de Brasília)",
      schema: { type: "string", format: "date" },
    },
    {
      name: "to",
      in: "query",
      description: "Data final (AAAA-MM-DD, horário de Brasília)",
      schema: { type: "string", format: "date" },
    },
  ];
  paths["/conversas"] = {
    get: {
      summary: "Consultar conversas do agente (sem o texto completo; use /conversas/{id}). Com formato=csv, devolve a planilha completa (até 10.000 linhas, ignorando limit e offset).",
      security,
      parameters: [...conversationFilters, { name: "formato", in: "query", description: "Use csv para baixar a planilha com todas as colunas, inclusive a conversa completa.", schema: { type: "string", enum: ["csv"] } }],
      responses: planResponse,
    },
    post: {
      summary: "Registrar conversa do agente com um lead; external_id evita duplicidade",
      security,
      requestBody: { required: true, content: { "application/json": { schema: conversation } } },
      responses: { ...planResponse, "201": { description: "Conversa registrada" } },
    },
  };
  paths["/conversas/{id}"] = {
    parameters: [
      { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
    ],
    get: { summary: "Consultar conversa completa", security, responses: planResponse },
    patch: {
      summary: "Atualizar campos informados da conversa",
      security,
      requestBody: {
        required: true,
        content: {
          "application/json": { schema: { ...conversation, required: [], minProperties: 1 } },
        },
      },
      responses: planResponse,
    },
    delete: {
      summary: "Excluir conversa; disponível mesmo após mudança de plano, para pedidos LGPD",
      security,
      responses: response,
    },
  };
  return {
    openapi: "3.0.3",
    info: {
      title: "API Agente Secreto CRM",
      version: "1.2",
      description:
        "Cada chave acessa somente seu empreendimento. Sem quota de requisições imposta pelo CRM; uso sujeito à capacidade e custos do Lovable Cloud. Consultas paginadas até 1000 registros. Arquivos privados são gerenciados pela aplicação autenticada.",
    },
    servers: [{ url: serverUrl }],
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer" },
        apiKey: { type: "apiKey", in: "header", name: "X-API-Key" },
      },
    },
    paths,
  };
}
