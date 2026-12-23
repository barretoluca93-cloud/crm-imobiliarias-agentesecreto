import { z } from "zod";
import { creciField, formatPersonName, phoneField } from "@/lib/field-rules";

export const brokerInputSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome do corretor.").max(200).transform(formatPersonName),
  phone: phoneField.default(""),
  creci: creciField.default(""),
  job_title: z.enum(["Corretor", "Gestor"]).default("Corretor"),
  active: z.boolean().default(true),
  auto_assign: z.boolean().default(true),
});

export type BrokerInput = z.infer<typeof brokerInputSchema>;

export function emptyBrokerInput(): BrokerInput {
  return { name: "", phone: "", creci: "", job_title: "Corretor", active: true, auto_assign: true };
}
