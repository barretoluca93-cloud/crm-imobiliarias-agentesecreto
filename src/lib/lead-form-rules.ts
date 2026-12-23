import { FIELD_MESSAGES, emailField, isRealDate, normalizeWhatsapp } from "@/lib/field-rules";
import type { LeadFormValues } from "@/components/LeadFormDialog";

export type LeadFormTab = "contato" | "funil" | "historico";
export type LeadFormErrors = Partial<Record<keyof LeadFormValues, string>>;

export const LEAD_ERROR_TABS: Partial<Record<keyof LeadFormValues, LeadFormTab>> = {
  nome: "contato",
  whatsapp: "contato",
  email: "contato",
  data_entrada: "contato",
  ultimo_contato: "funil",
  data_visita: "funil",
  motivo_perda_pausa: "funil",
  valor_proposta: "historico",
};

/**
 * Exigências do formulário. Em lead já cadastrado, só vale para o que foi
 * alterado, para que um dado antigo não impeça as outras edições.
 */
export function leadFormErrors(
  form: LeadFormValues,
  initial: LeadFormValues | null,
  context: { today: string; lostStage: string },
): LeadFormErrors {
  const errors: LeadFormErrors = {};
  const changed = (key: keyof LeadFormValues) => !initial || form[key] !== initial[key];

  if (!form.nome.trim()) errors.nome = "Informe o nome do lead.";
  else if (changed("nome") && (form.nome.match(/\p{L}/gu) ?? []).length < 2)
    errors.nome = "O nome precisa ter pelo menos duas letras.";

  if (changed("whatsapp") && normalizeWhatsapp(form.whatsapp) === null)
    errors.whatsapp = FIELD_MESSAGES.phone;
  if (changed("email") && !emailField.safeParse(form.email).success)
    errors.email = FIELD_MESSAGES.email;
  if (!initial && !form.whatsapp.trim() && !form.email.trim())
    errors.whatsapp = "Informe o WhatsApp ou o e-mail do lead.";

  if (changed("data_entrada")) {
    if (!isRealDate(form.data_entrada)) errors.data_entrada = "Informe a data de entrada.";
    else if (form.data_entrada > context.today)
      errors.data_entrada = "A data de entrada não pode ser futura.";
  }
  if (changed("ultimo_contato") && form.ultimo_contato > context.today)
    errors.ultimo_contato = "O último contato não pode ser futuro.";
  if (
    (changed("visita_agendada") || changed("data_visita")) &&
    form.visita_agendada === "Sim" &&
    !form.data_visita
  )
    errors.data_visita = "Informe a data da visita agendada.";
  if (form.etapa_funil === context.lostStage && !form.motivo_perda_pausa.trim())
    errors.motivo_perda_pausa = "Informe o motivo da perda.";
  if (Number(form.valor_proposta) < 0)
    errors.valor_proposta = "O valor da proposta não pode ser negativo.";
  return errors;
}
