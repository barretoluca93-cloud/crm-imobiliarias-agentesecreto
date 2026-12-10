import { z } from "zod";

export const brokerInputSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome do corretor.").max(200),
  phone: z.string().trim().max(60).default(""),
  creci: z.string().trim().max(60).default(""),
  job_title: z.enum(["Corretor", "Gestor"]).default("Corretor"),
  active: z.boolean().default(true),
  auto_assign: z.boolean().default(true),
});

export type BrokerInput = z.infer<typeof brokerInputSchema>;

export function emptyBrokerInput(): BrokerInput {
  return { name: "", phone: "", creci: "", job_title: "Corretor", active: true, auto_assign: true };
}
