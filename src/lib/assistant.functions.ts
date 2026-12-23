import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assistantRequestSchema } from "@/lib/assistant";

export const askAssistantFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => assistantRequestSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { answerAssistant, AssistantError } = await import("@/lib/assistant.server");
    try {
      return { reply: await answerAssistant(context.supabase, data.workspaceId, data.messages) };
    } catch (err) {
      throw new Error(
        err instanceof AssistantError
          ? err.message
          : "O assistente não respondeu agora. Tente novamente.",
      );
    }
  });
