import { z } from "zod";
import { DEFINITIONS, type Resource } from "@/lib/operations";
import { leadInputSchema } from "@/lib/crm-schemas";
import { AUTOMATIC_LEAD_FIELDS } from "@/lib/lead-api-fields";
import { CONVERSATION_STATUSES, conversationSchema } from "@/lib/agent-conversations";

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

/** Fields the lead registration below describes by hand. */
const DESCRIBED_LEAD_FIELDS = new Set(["nome", "whatsapp", "email", "origem_lead", "etapa_funil", "motivo_perda_pausa"]);

const LEAD_FIELD_NOTES: Record<string, string> = {
  data_entrada: "AAAA-MM-DD. No cadastro, se omitida, vale o dia de hoje em Brasília",
  ultimo_contato: "AAAA-MM-DD; null limpa",
  data_proxima_acao: "AAAA-MM-DD; null limpa",
  data_visita: "AAAA-MM-DD; null limpa",
  broker_id: "Corretor vinculado: use o id de /corretores",
  property_id: "Imóvel de interesse: use o id de /imoveis",
  pipeline_id: "Funil do lead: use o id de /funis",
  custom_fields: "Colunas personalizadas, pela column_key de /colunas; null limpa a coluna",
};

/** Every field accepted when creating or changing a lead, taken from the validation itself. */
export function leadJsonProperties(): Record<string, object> {
  const { properties = {} } = withoutPatterns(
    z.toJSONSchema(leadInputSchema, { target: "openapi-3.0", io: "input" }),
  ) as { properties?: Record<string, object> };
  return Object.fromEntries(
    Object.entries(properties).map(([key, schema]) => [
      key,
      LEAD_FIELD_NOTES[key] ? { ...schema, description: LEAD_FIELD_NOTES[key] } : schema,
    ]),
  );
}

export function buildOpenApiDocument(serverUrl: string) {
  const leadFields = leadJsonProperties();
  const leadResponse = {
    type: "object",
    description: "Todos os dados do lead",
    properties: { ...leadFields, ...AUTOMATIC_LEAD_FIELDS },
  };
  const leadResult = (data: object) => ({ "application/json": { schema: { type: "object", properties: { data } } } });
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
      responses: {
        ...response,
        "200": {
          description: "Leads completos, com count, total, limit, offset e has_more",
          content: leadResult({ type: "array", items: leadResponse }),
        },
      },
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
                {
                  type: "object",
                  required: ["nome"],
                  properties: {
                    nome: { type: "string" },
                    whatsapp: { type: "string" },
                    email: { type: "string" },
                    origem_lead: { type: "string" },
                    pipeline_id: { type: "string", format: "uuid" },
                    property_id: { type: "string", format: "uuid" },
                    broker_id: { type: "string", format: "uuid" },
                    etapa_funil: { type: "string" },
                    motivo_perda_pausa: { type: "string" },
                    ...Object.fromEntries(
                      Object.entries(leadFields).filter(([key]) => !DESCRIBED_LEAD_FIELDS.has(key)),
                    ),
                  },
                },
                {
                  type: "array",
                  minItems: 1,
                  maxItems: 200,
                  items: { type: "object", required: ["nome"] },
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
    get: {
      summary: "Consultar todos os dados do lead por UUID ou código",
      security,
      responses: { ...response, "200": { description: "Lead completo", content: leadResult(leadResponse) } },
    },
    patch: {
      summary: "Atualizar etapa e dados do lead; motivo obrigatório para perda",
      security,
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              description: "Só os campos enviados são alterados",
              properties: {
                // Defaults only apply when creating a lead.
                ...Object.fromEntries(
                  Object.entries(leadFields).map(([key, schema]) => {
                    const { default: _default, ...rest } = schema as { default?: unknown };
                    return [key, rest];
                  }),
                ),
                append_historico: {
                  type: "string",
                  maxLength: 3000,
                  description: "Acrescenta uma linha ao histórico sem apagar o anterior",
                },
              },
            },
          },
        },
      },
      responses: response,
    },
    delete: { summary: "Excluir lead", security, responses: response },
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
