import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

export const CONVERSATION_STATUSES = ["Pendente", "Resolvida", "Encaminhada"] as const;
export const conversationSchema = z.object({
  lead_id: z.string().uuid(),
  agent_name: z.string().trim().min(1).max(120),
  external_id: z.string().trim().min(1).max(200).nullable().default(null),
  occurred_at: z.string().datetime({ offset: true }),
  channel: z.string().trim().max(100).default(""),
  conversation: z.string().trim().min(1).max(100000),
  summary: z.string().trim().max(5000).default(""),
  initial_sentiment: z.string().trim().min(1).max(100).default("Não informado"),
  final_sentiment: z.string().trim().min(1).max(100).default("Não informado"),
  improvement_tips: z.string().trim().max(10000).default(""),
  resolution: z.string().trim().max(5000).default(""),
  status: z.enum(CONVERSATION_STATUSES).default("Pendente"),
}).strict();
export const conversationPatchSchema = conversationSchema.partial().refine((v) => Object.keys(v).length > 0, "Informe uma alteração.");
export const conversationFilters = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).max(10000000).default(0),
  search: z.string().max(200).default(""),
  status: z.enum(CONVERSATION_STATUSES).optional(),
  lead_id: z.string().uuid().optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
export type ConversationInput = z.infer<typeof conversationSchema>;
export type AgentConversation = Database["public"]["Tables"]["crm_agent_conversations"]["Row"];
export type ConversationSummary = Omit<AgentConversation, "conversation" | "improvement_tips" | "resolution">;
export function conversationPermissions(role: string | null) {
  return { canRead: ["owner", "editor", "viewer"].includes(role ?? ""), canEdit: role === "owner" || role === "editor", canDelete: role === "owner" };
}
