import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { FIELD_MESSAGES, emailField, formatPersonName, isRealDate, parseMoney, phoneField } from "@/lib/field-rules";
import { slugifyColumnKey, todayIsoDate, type CustomFieldsMap } from "@/lib/crm-constants";

type LeadInsertRow = Database["public"]["Tables"]["crm_leads"]["Insert"];
type LeadUpdateRow = Database["public"]["Tables"]["crm_leads"]["Update"];

const dateField = z.string().refine(isRealDate, FIELD_MESSAGES.date);

const optionalDate = z
  .union([dateField, z.literal(""), z.null()], { error: FIELD_MESSAGES.date })
  .optional()
  .transform((v) => (v === "" ? null : v));

const optionalMoney = z
  .union([z.number().nonnegative(), z.string(), z.null()], { error: FIELD_MESSAGES.money })
  .optional()
  .transform((v, ctx) => {
    if (v === undefined) return undefined;
    if (v === null || (typeof v === "string" && !v.trim())) return null;
    const n = typeof v === "number" ? Math.round(v * 100) / 100 : parseMoney(v);
    if (n === null) {
      ctx.addIssue({ code: "custom", message: FIELD_MESSAGES.money });
      return z.NEVER;
    }
    return n;
  });

export const customFieldsSchema = z
  .record(
    z.string().trim().min(1).max(64).regex(/^[a-z0-9_]+$/i, "Chave de coluna inválida"),
    z.union([z.string().max(2000), z.number().finite(), z.null()]),
  )
  .transform((record) => {
    const clean: CustomFieldsMap = {};
    for (const [k, v] of Object.entries(record)) {
      const key = k.toLowerCase();
      if (v === null || (typeof v === "string" && v.trim() === "")) {
        clean[key] = null;
      } else if (typeof v === "string") {
        clean[key] = v.trim();
      } else {
        clean[key] = v;
      }
    }
    return clean;
  });

export function normalizeCustomFields(raw: unknown): CustomFieldsMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: CustomFieldsMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "string" || typeof v === "number" || v === null) {
      out[k] = v;
    }
  }
  return out;
}

export function mergeCustomFields(existing: unknown, patch: CustomFieldsMap): CustomFieldsMap {
  const merged: CustomFieldsMap = { ...normalizeCustomFields(existing) };
  for (const [k, v] of Object.entries(patch)) {
    if (v === null || v === "") {
      delete merged[k];
    } else {
      merged[k] = v;
    }
  }
  return merged;
}

export const leadInputSchema = z.object({
  property_id: z.union([z.string().uuid(), z.literal(""), z.null()]).transform((v) => v || null).optional(),
  broker_id: z.union([z.string().uuid(), z.literal(""), z.null()]).transform((v) => v || null).optional(),
  pipeline_id: z.union([z.string().uuid(), z.literal(""), z.null()]).transform((v) => v || null).optional(),
  data_entrada: dateField.optional(),
  nome: z.string().trim().min(1, "Nome do lead é obrigatório").max(200).transform(formatPersonName),
  whatsapp: phoneField.optional().default(""),
  email: emailField.optional().default(""),
  origem_lead: z.string().trim().max(100).optional().default(""),
  campanha_anuncio: z.string().trim().max(200).optional().default(""),
  interesse_principal: z.string().trim().max(100).optional().default(""),
  tipo_unidade: z.string().trim().max(100).optional().default(""),
  finalidade: z.string().trim().max(100).optional().default(""),
  faixa_renda: z.string().trim().max(100).optional().default(""),
  forma_pagamento: z.string().trim().max(100).optional().default(""),
  possui_fgts: z.string().trim().max(60).optional().default(""),
  prazo_compra: z.string().trim().max(100).optional().default(""),
  etapa_funil: z.string().trim().max(120).optional().default("Novo lead"),
  temperatura: z.string().trim().max(60).optional().default("Morno"),
  ultimo_contato: optionalDate,
  proxima_acao: z.string().trim().max(150).optional().default(""),
  data_proxima_acao: optionalDate,
  responsavel: z.string().trim().max(120).optional().default(""),
  objecoes_duvidas: z.string().trim().max(2000).optional().default(""),
  necessidades_criterios: z.string().trim().max(2000).optional().default(""),
  historico: z.string().trim().max(10000).optional().default(""),
  visita_agendada: z.string().trim().max(40).optional().default("Não"),
  data_visita: optionalDate,
  proposta_enviada: z.string().trim().max(40).optional().default("Não"),
  valor_proposta: optionalMoney,
  motivo_perda_pausa: z.string().trim().max(1000).optional().default(""),
  custom_fields: customFieldsSchema.optional().default({}),
});

const leadPatchBaseSchema = leadInputSchema.partial().extend({
  append_historico: z.string().trim().min(1).max(3000).optional(),
});

// Zod defaults must not populate fields absent from a PATCH request.
export const leadPatchSchema = z.record(z.string(), z.unknown()).transform((raw, ctx) => {
  const parsed = leadPatchBaseSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) ctx.addIssue({ code: "custom", message: issue.message, path: issue.path });
    return z.NEVER;
  }
  const result = parsed.data;
  for (const key of Object.keys(result)) {
    if (!(key in raw)) delete result[key as keyof typeof result];
  }
  return result;
});

export const listOptionCreateSchema = z.object({
  category: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1, "Valor é obrigatório").max(140),
  sort_order: z.number().int().min(0).max(9999).optional(),
});

export const contextItemUpsertSchema = z.object({
  field_key: z.string().trim().min(1).max(80).regex(/^[a-z0-9_]+$/i, "Use letras, números ou _"),
  label: z.string().trim().min(1).max(140),
  value: z.string().trim().max(4000).default(""),
  sort_order: z.number().int().min(0).max(9999).optional(),
});

export const apiKeyCreateSchema = z.object({
  name: z.string().trim().min(1, "Informe um nome para a chave").max(120),
});

export const selectionOptionsSchema = z.array(z.string().trim().min(1).max(140)).max(100)
  .refine((options) => new Set(options).size === options.length, "Não repita opções.");

export const leadColumnCreateSchema = z
  .object({
    label: z.string().trim().min(1, "Informe o nome da coluna").max(80),
    column_key: z
      .string()
      .trim()
      .min(1)
      .max(60)
      .regex(/^[a-z0-9_]+$/i, "Use apenas letras, números e _")
      .optional(),
    data_type: z.enum(["text", "number", "date", "select"]).optional().default("text"),
    selection_options: selectionOptionsSchema.optional().default([]),
  })
  .refine((val) => val.data_type !== "select" || val.selection_options.length > 0, { message: "Adicione pelo menos uma opção.", path: ["selection_options"] })
  .transform((val) => ({
    label: val.label,
    column_key: (val.column_key ? val.column_key.toLowerCase() : slugifyColumnKey(val.label)),
    data_type: val.data_type,
    selection_options: val.selection_options,
  }));

export type LeadInput = z.infer<typeof leadInputSchema>;
export type LeadPatch = z.infer<typeof leadPatchSchema>;

export function toLeadInsert(ownerId: string, input: LeadInput): LeadInsertRow {
  const cleanCustom = mergeCustomFields({}, input.custom_fields);
  return {
    owner_id: ownerId,
    property_id: input.property_id ?? null,
    broker_id: input.broker_id ?? null,
    pipeline_id: input.pipeline_id ?? null,
    seq_num: 0,
    data_entrada: input.data_entrada ?? todayIsoDate(),
    nome: input.nome,
    whatsapp: input.whatsapp,
    email: input.email,
    origem_lead: input.origem_lead,
    campanha_anuncio: input.campanha_anuncio,
    interesse_principal: input.interesse_principal,
    tipo_unidade: input.tipo_unidade,
    finalidade: input.finalidade,
    faixa_renda: input.faixa_renda,
    forma_pagamento: input.forma_pagamento,
    possui_fgts: input.possui_fgts,
    prazo_compra: input.prazo_compra,
    etapa_funil: input.etapa_funil,
    temperatura: input.temperatura,
    ultimo_contato: input.ultimo_contato ?? null,
    proxima_acao: input.proxima_acao,
    data_proxima_acao: input.data_proxima_acao ?? null,
    responsavel: input.responsavel,
    objecoes_duvidas: input.objecoes_duvidas,
    necessidades_criterios: input.necessidades_criterios,
    historico: input.historico,
    visita_agendada: input.visita_agendada,
    data_visita: input.data_visita ?? null,
    proposta_enviada: input.proposta_enviada,
    valor_proposta: input.valor_proposta ?? null,
    motivo_perda_pausa: input.motivo_perda_pausa,
    custom_fields: cleanCustom,
  };
}

export function toLeadUpdate(
  patch: LeadPatch,
  existingHistorico?: string,
  existingCustomFields?: unknown,
): LeadUpdateRow {
  const out: LeadUpdateRow = {};
  if (patch.property_id !== undefined) out.property_id = patch.property_id;
  if (patch.broker_id !== undefined) out.broker_id = patch.broker_id;
  if (patch.pipeline_id !== undefined) out.pipeline_id = patch.pipeline_id;
  if (patch.data_entrada !== undefined) out.data_entrada = patch.data_entrada;
  if (patch.nome !== undefined) out.nome = patch.nome;
  if (patch.whatsapp !== undefined) out.whatsapp = patch.whatsapp;
  if (patch.email !== undefined) out.email = patch.email;
  if (patch.origem_lead !== undefined) out.origem_lead = patch.origem_lead;
  if (patch.campanha_anuncio !== undefined) out.campanha_anuncio = patch.campanha_anuncio;
  if (patch.interesse_principal !== undefined) out.interesse_principal = patch.interesse_principal;
  if (patch.tipo_unidade !== undefined) out.tipo_unidade = patch.tipo_unidade;
  if (patch.finalidade !== undefined) out.finalidade = patch.finalidade;
  if (patch.faixa_renda !== undefined) out.faixa_renda = patch.faixa_renda;
  if (patch.forma_pagamento !== undefined) out.forma_pagamento = patch.forma_pagamento;
  if (patch.possui_fgts !== undefined) out.possui_fgts = patch.possui_fgts;
  if (patch.prazo_compra !== undefined) out.prazo_compra = patch.prazo_compra;
  if (patch.etapa_funil !== undefined) out.etapa_funil = patch.etapa_funil;
  if (patch.temperatura !== undefined) out.temperatura = patch.temperatura;
  if (patch.ultimo_contato !== undefined) out.ultimo_contato = patch.ultimo_contato;
  if (patch.proxima_acao !== undefined) out.proxima_acao = patch.proxima_acao;
  if (patch.data_proxima_acao !== undefined) out.data_proxima_acao = patch.data_proxima_acao;
  if (patch.responsavel !== undefined) out.responsavel = patch.responsavel;
  if (patch.objecoes_duvidas !== undefined) out.objecoes_duvidas = patch.objecoes_duvidas;
  if (patch.necessidades_criterios !== undefined) out.necessidades_criterios = patch.necessidades_criterios;
  if (patch.historico !== undefined) out.historico = patch.historico;
  if (patch.visita_agendada !== undefined) out.visita_agendada = patch.visita_agendada;
  if (patch.data_visita !== undefined) out.data_visita = patch.data_visita;
  if (patch.proposta_enviada !== undefined) out.proposta_enviada = patch.proposta_enviada;
  if (patch.valor_proposta !== undefined) out.valor_proposta = patch.valor_proposta;
  if (patch.motivo_perda_pausa !== undefined) out.motivo_perda_pausa = patch.motivo_perda_pausa;
  if (patch.custom_fields !== undefined) {
    out.custom_fields = mergeCustomFields(existingCustomFields, patch.custom_fields);
  }
  if (patch.append_historico) {
    const prev = (out.historico ?? existingHistorico ?? "").trim();
    out.historico = prev ? `${prev}\n${patch.append_historico}` : patch.append_historico;
  }
  return out;
}