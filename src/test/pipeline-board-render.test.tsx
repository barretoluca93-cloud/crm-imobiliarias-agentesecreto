import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ updateLead: vi.fn() }));
vi.mock("@tanstack/react-start", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useServerFn: (fn: unknown) => (fn === "update" ? mocks.updateLead : vi.fn()),
}));
vi.mock("@/lib/crm.functions", () => ({
  updateLeadFn: "update",
  createLeadFn: "create",
  getWorkspaceDataFn: vi.fn(),
  getWorkspaceAccessFn: vi.fn(),
}));
vi.mock("@/components/WorkspaceProvider", () => ({
  useWorkspace: () => ({ workspaceId: "w1", workspace: { name: "SkyTower" } }),
}));
vi.mock("@/components/LeadFormDialog", () => ({ LeadFormDialog: (props: { newLeadPipelineId?: string }) => <output>{props.newLeadPipelineId ?? "planilha"}</output> }));

import { PipelineBoard } from "@/components/PipelineBoard";
import { workspaceQueryOptions } from "@/lib/crm-queries";

function lead(id: string, nome: string, etapa_funil: string) {
  return {
    id,
    seq_num: Number(id),
    code: `STJ-000${id}`,
    nome,
    etapa_funil,
    pipeline_id: null,
    motivo_perda_pausa: "",
    whatsapp: "",
    email: "",
    responsavel: "",
    temperatura: "Quente",
    proxima_acao: "",
    data_proxima_acao: null,
    ultimo_contato: null,
    custom_fields: {},
  };
}

function renderBoard(isOwner: boolean, pipelines: unknown[] = []) {
  const client = new QueryClient();
  client.setQueryData(workspaceQueryOptions("w1").queryKey, {
    access: { role: isOwner ? "owner" : "editor", canEdit: true, isOwner },
    leads: [lead("1", "Ana", "Novo lead"), lead("2", "Bruno", "Visita agendada")],
    listOptions: ["Novo lead", "Visita agendada", "Venda concluída", "Perdido"].map((label, i) => ({
      id: String(i),
      category: "etapa_funil",
      label,
      sort_order: i,
    })),
    contextItems: [],
    leadColumns: [],
    relations: { properties: [], brokers: [], pipelines },
  } as never);
  return render(
    <QueryClientProvider client={client}>
      <PipelineBoard />
    </QueryClientProvider>,
  );
}

function drop(card: string, column: string) {
  const dataTransfer = {
    data: {} as Record<string, string>,
    types: [] as string[],
    setData(t: string, v: string) {
      this.data[t] = v;
      this.types.push(t);
    },
    getData(t: string) {
      return this.data[t] ?? "";
    },
  };
  fireEvent.dragStart(screen.getByText(card).closest("article")!, { dataTransfer });
  const target = screen.getByRole("listitem", { name: new RegExp(`^${column},`) });
  fireEvent.dragOver(target, { dataTransfer });
  fireEvent.drop(target, { dataTransfer });
}

describe("PipelineBoard", () => {
  beforeEach(() => {
    mocks.updateLead.mockReset().mockResolvedValue({});
  });

  it("mostra uma coluna por etapa com seus leads", () => {
    renderBoard(true);
    expect(
      within(screen.getByRole("listitem", { name: /^Novo lead, 1 leads/ })).getByText("Ana"),
    ).toBeTruthy();
    expect(
      within(screen.getByRole("listitem", { name: /^Visita agendada, 1 leads/ })).getByText(
        "Bruno",
      ),
    ).toBeTruthy();
  });

  it("salva a nova etapa ao soltar o cartão", async () => {
    renderBoard(false);
    drop("Ana", "Visita agendada");
    await vi.waitFor(() =>
      expect(mocks.updateLead).toHaveBeenCalledWith({
        data: { workspaceId: "w1", id: "1", patch: { etapa_funil: "Visita agendada" } },
      }),
    );
  });

  it("move o lead para outro funil pelo cartão, começando na primeira etapa", async () => {
    renderBoard(true, [{ id: "f1", name: "Locação", stages: ["Contato", "Assinado"], won_stage: "Assinado", lost_stage: "Perdido" }]);
    expect(screen.getByRole("status").textContent).toBe("planilha");
    fireEvent.keyDown(screen.getByRole("button", { name: "Mover Ana para outra etapa" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Locação" }));
    await vi.waitFor(() =>
      expect(mocks.updateLead).toHaveBeenCalledWith({
        data: { workspaceId: "w1", id: "1", patch: { pipeline_id: "f1", etapa_funil: "Contato" } },
      }),
    );
  });

  it("marca a perda sem pedir motivo, com o texto que o banco exige", async () => {
    renderBoard(false);
    drop("Ana", "Perdido");
    await vi.waitFor(() =>
      expect(mocks.updateLead).toHaveBeenCalledWith({
        data: { workspaceId: "w1", id: "1", patch: { etapa_funil: "Perdido", motivo_perda_pausa: "Não informado" } },
      }),
    );
  });

  it("não deixa o Editor marcar a venda", async () => {
    renderBoard(false);
    drop("Ana", "Venda concluída");
    expect(mocks.updateLead).not.toHaveBeenCalled();
  });
});
