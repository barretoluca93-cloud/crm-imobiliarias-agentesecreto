import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { LeadFormDialog, type LeadFormValues } from "@/components/LeadFormDialog";
import type { CrmLeadRow } from "@/lib/crm-constants";
import { buildLeadPayload } from "@/lib/lead-payload";
import { leadInputSchema, toLeadInsert } from "@/lib/crm-schemas";

const lead = (over: Partial<CrmLeadRow> = {}) =>
  ({
    ...toLeadInsert("owner", leadInputSchema.parse({ nome: "Ana" })),
    id: "lead-1",
    code: "STJ-0001",
    ...over,
  }) as CrmLeadRow;

function open(current: CrmLeadRow | null = null) {
  const onSave = vi.fn((_values: LeadFormValues) => Promise.resolve());
  render(
    <LeadFormDialog
      open
      onOpenChange={() => {}}
      lead={current}
      listOptions={[]}
      leadColumns={[]}
      saving={false}
      onSave={onSave}
      existingLeads={[]}
      relations={{ properties: [], brokers: [], pipelines: [] }}
    />,
  );
  return onSave;
}
const type = (label: string, value: string) => {
  const input = screen.getByLabelText(label);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
  return input as HTMLInputElement;
};
const submit = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("Formulário de lead", () => {
  it("corrige nome e WhatsApp ao sair do campo e salva", async () => {
    const onSave = open();
    expect(type("Nome do lead *", "joão da silva").value).toBe("João da Silva");
    expect(type("WhatsApp", "+55 (11) 98765-4321").value).toBe("11987654321");
    submit("Cadastrar lead");
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    expect(onSave.mock.calls[0]?.[0]).toMatchObject({
      nome: "João da Silva",
      whatsapp: "11987654321",
    });
  });

  it("mostra o erro e não salva um WhatsApp sem DDD", () => {
    const onSave = open();
    type("Nome do lead *", "Ana");
    type("WhatsApp", "98765-4321");
    submit("Cadastrar lead");
    expect(screen.getByText(/com DDD/)).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("exige um contato no lead novo", () => {
    const onSave = open();
    type("Nome do lead *", "Ana");
    submit("Cadastrar lead");
    expect(screen.getByText("Informe o WhatsApp ou o e-mail do lead.")).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("leva até a aba do campo com erro", async () => {
    const onSave = open(lead({ valor_proposta: -5 }));
    submit("Salvar alterações");
    expect(await screen.findByText("O valor da proposta não pode ser negativo.")).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("não bloqueia a edição de lead antigo com telefone fora do padrão", async () => {
    const current = lead({ whatsapp: "8765-4321" });
    const onSave = open(current);
    submit("Salvar alterações");
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    const payload = buildLeadPayload(onSave.mock.calls[0]![0], [], current);
    expect(payload).not.toHaveProperty("whatsapp");
  });

  it("padroniza o telefone antigo que pode ser corrigido", async () => {
    const current = lead({ whatsapp: "(11) 98765-4321" });
    const onSave = open(current);
    submit("Salvar alterações");
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    expect(buildLeadPayload(onSave.mock.calls[0]![0], [], current)).toMatchObject({
      whatsapp: "11987654321",
    });
  });
});
